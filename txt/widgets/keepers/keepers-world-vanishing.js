/* The world of "The Vanishing Act" (keepers-story-vanishing.js): what is in its rooms, and who its people are. */
(function (root) {
  'use strict';

  var W = {
    implicit: false, hours: 12,

    // One wet Saturday night, rain from the first page to the last; a gray, dripping Sunday morning after it.
    weather: [
      { is: 'overcast', if: 'ch>=6', temp: 'cold',
        sky: 'It has stopped raining. The sky is the color of a slate that somebody has wiped with a sleeve, and every gutter in London is still talking.',
        night: 'It has stopped raining. There is a gray line over the roofs, and every gutter in London is still talking.',
        inside: 'Wet roofs, wet chimneys, and a gray light coming up behind them.',
        note: 'It has stopped raining.' },
      { is: 'rain', temp: 'cold',
        sky: 'Rain, coming straight down, as it has since Thursday.',
        night: 'Rain, coming down Candlewick Street in the gaslight like something being unloaded.',
        inside: 'Rain on black glass, with a gas lamp dissolving in it.' }
    ],

    rooms: {
      // ------------------------------------------------------------ front of house
      stalls: {
        terrain: { like: 'hall', floor: 'wood', walls: 'plaster', over: 'plaster' },
        things: {
          plush: { name: 'red plush seats', also: 'seats, seat backs, empty seats, rows, plush', cls: 'Seat', of: 'velvet', size: [50, 60, 90], kg: 9, many: true, take: false,
            fixedText: 'They are bolted to the floor in rows, nine hundred of them, and have been since 1890.',
            desc: [{ if: 'ch=0', say: 'Nine hundred red plush seats, bald along the arms, with four hundred and eleven people in them. The rest have tipped themselves up and are minding their own business.' }, 'Nine hundred red plush seats, bald along the arms. They tip up by themselves when nobody is in them, so that an empty house looks as if it were politely standing.'],
            smell: 'oranges, wet wool and twenty-two years of Saturdays',
            under: { text: 'You go along a row on your hands and knees. Peanut shells, orange peel, a hat check for a hat that must have gone home without its owner, and, up against an iron leg, a sixpence.', reveals: 'sixpence', again: 'Peanut shells and orange peel. The sixpence was the best of it.' } },
          sixpence: { is: 'coin', name: 'silver sixpence', also: 'sixpence, coin', of: 'silver', kg: 0.003, hidden: true, desc: 'A sixpence with the old Queen on it, worn so thin that she has nearly got away.' },
          aisle_steps: { is: 'stairs', name: 'aisle steps', also: 'steps, stairs, stair, flight of steps', of: 'oak', size: [140, 300, 60], kg: 200, take: false,
            desc: 'Shallow oak steps going down between the rows, with no brass left on their edges. Mr. Crisp says that it is wear. It is very even wear.' },
          carpet: { is: 'rug', name: 'aisle carpet', also: 'carpet, footprint, footprints, wet footprint', size: [140, 2200, 1], kg: 80, take: false,
            desc: 'It was all red once. Down the middle, where the public walks, it has gone the color of old brick, and at the edges, where the public does not, it is still 1890.',
            under: { text: 'Newspaper, laid for warmth. The old Queen is still alive in it, and not amused.', again: 'Newspaper, and the old Queen.' } },
          red_rope: { is: 'rope', name: 'red rope', also: 'rope, velvet rope', of: 'velvet', size: [180, 4, 4], kg: 1.2, if: 'ch>=3', take: false,
            fixedText: 'You hung it there so that nobody would walk through. It can stay where it is.',
            desc: 'The red velvet rope out of the foyer, hooked across the end of the front row. It has spent twenty-two years keeping people in line, and this is the first time that it has been needed.' },
          gas_brackets: { name: 'gas brackets', also: 'brackets, bracket, gas, gaslights, gas lights, tap, taps, gas taps, shades', cls: 'Fixture', of: 'brass', size: [14, 28, 34], kg: 2, many: true,
            fixedText: 'They are on the end of the gas, and the gas is on the end of Miss Stagg.',
            desc: [{ if: 'ch=0', say: 'Thirty brass brackets round the walls, each with a glass shade like a tulip, turned down to a blue bead while the act is on.' }, { if: 'ch<3', say: 'Thirty brass brackets round the walls, and every one of them out. The iron did that on its way past.' }, { if: 'ch=3', say: 'Thirty brass brackets round the walls, and two of them alight, on the end of Mr. Cole’s length of rubber hose.' }, { if: 'ch=4', say: 'Thirty brass brackets round the walls, all alight. The house has not had such a good look at itself for years, and does not seem to be enjoying it.' }, 'Thirty brass brackets round the walls, turned down to a blue bead, as they would be for the act.'],
            verbs: { turn: 'It turns, and nothing comes of it. The gas for the house is worked from the prompt corner.', switchon: 'The gas for the house is worked from the prompt corner. There is nothing out here to turn but your head.' } },
          fire_notice: { name: 'fire notice', also: 'notice, sign, no naked flame', cls: 'Readable', of: 'tin', size: [40, 1, 25], kg: 0.6, bolted: true, fixedText: 'It is screwed to the door, and it has been right for twenty-two years.',
            text: 'NO NAKED FLAME.', desc: 'White enamel with red letters: NO NAKED FLAME. In a building lit by gas it is more of a hope than a rule.' },
          round_windows: { is: 'window', name: 'round windows', also: 'window, windows, round window, porthole', size: [30, 2, 30], kg: 2, many: true, take: false,
            desc: 'One round window in each of the two doors, at the height of a man’s face.', view: 'Through them you can see the foyer: tiles, gaslight, and the tops of the stairs.', opens: 'They do not open. They were put in so that people should stop being hit by the doors.' },
          stage_view: { name: 'lit stage', also: 'stage, cabinet, black box, box, people in tights, six people in tights, tights', cls: 'View', of: 'light', size: [1200, 900, 800], kg: 9999, if: 'ch=0|iron_up',
            desc: [{ if: 'ch=0', say: 'Six people in tights, standing on one another in time to the music. It looks impossible, and it is harder than it looks.' }, 'A lit room where there was a wall, with the Cabinet in the middle of it, black outside, gold inside, its doors open. From back here it looks like something that you could trust.'] },
          arch: { name: 'gilt arch', also: 'arch, proscenium, grapes, lyres', cls: 'Fixture', of: 'gold', size: [1200, 100, 900], kg: 9999, desc: 'Forty feet of gilt plaster, all grapes and lyres. The gold is real as far up as the front row can see, and after that it is paint.' },
          pit_chairs: { is: 'chair', name: 'bandsmen’s chairs', also: 'chairs, chair, fourteen chairs, fiddle’s chair', many: true, take: false, if: 'ch!=1', fixedText: 'There are fourteen of them, and each one belongs to a man with opinions about it.',
            desc: 'Fourteen bentwood chairs, four feet below the level of the floor. One has a cushion on it, embroidered TROMBONE by somebody who loved him.' },
          pit_piano: { is: 'piano', name: 'pit piano', also: 'piano, upright, keys, keyboard', take: false, if: 'ch!=1',
            desc: [{ if: 'ch>=5', say: 'An upright with its front taken off, to make it louder. Mr. Bellweather has hung his coat on the end of it.' }, 'An upright with its front taken off, to make it louder. Somebody has written the names of the notes on the keys in pencil, and got two of them wrong.'],
            play: [{ if: 'ch=0', say: 'There is a pianist attached to it at present, and he is busy.' }, { if: 'ch>=5', say: 'Mr. Bellweather moves along the bench to make room for you, and goes on without you.' }, 'You play four bars of something, very softly. It sounds enormous. You stop.'] },
          kettledrum: { name: 'kettledrum', also: 'drum, kettle drum, baize cloth', cls: 'Instrument', of: 'copper', size: [70, 70, 80], kg: 35, if: 'ch!=1', take: false, fixedText: 'It weighs as much as a schoolboy, and it is somebody’s living.',
            desc: 'A copper kettledrum under a green baize cloth, like a parrot put to bed.', play: 'You lift a corner of the baize and tap once with a knuckle. The sound goes all the way up to the gallery, finds nobody in, and comes back.' },
          cornet_case: { name: 'cornet case', also: 'case, black case', cls: 'Container', of: 'leather', size: [38, 16, 18], kg: 1.4, lid: 1, holds: 9, if: 'ch!=1', desc: 'A small black case, worn gray at the corners, with a strap where the handle used to be.' },
          cornet: { name: 'cornet', cls: 'Instrument', of: 'brass', size: [31, 13, 15], kg: 1.1, in: 'cornet_case', tags: 'music', desc: 'A cornet with a dent in the bell. It plays the Marigold in and it plays the Marigold out, and in between it goes round to the Hare.', play: 'You get one note out of it. Somewhere in Candlewick Street, a horse answers.' },
          lozenges: { name: 'tin of cough lozenges', also: 'lozenges, lozenge, cough lozenges, tin', cls: 'Food', of: 'sugar', size: [8, 6, 2], kg: 0.08, portions: 6, tags: 'sweet', if: 'ch!=1',
            text: 'FOR THE MAN IN THE GALLERY.', desc: 'A flat tin of cough lozenges on the conductor’s stand, with a label on it in Mr. Dovey’s hand: FOR THE MAN IN THE GALLERY.', emptyDesc: 'A flat tin with a label on it, FOR THE MAN IN THE GALLERY, and nothing in it. He will have to manage.', taste: 'Licorice, tar, and something that opens a door at the back of your nose' },
          stave_ruler: { is: 'ruler', name: 'brass ruler', also: 'ruler, rule', of: 'brass', kg: 0.12, if: 'ch!=1', desc: 'A brass ruler, twelve inches, left on a music stand. The copyist rules his staves with it, and the trombone has been known to conduct with it.' },
          blue_pencil: { is: 'pencil', name: 'blue pencil', also: 'pencil, pencils', if: 'ch!=1', desc: 'A stub of blue pencil. It has been chewed by a man under pressure.' },
          postcard: { name: 'unposted postcard', also: 'postcard, stamp, halfpenny stamp', cls: 'Readable', of: 'card', size: [14, 9, 0.1], kg: 0.005, if: 'ch!=1',
            text: 'DEAR FLORRIE, Wet again. Band in good voice except the trombone, who has been left some money by an aunt and is above himself. They had me cut eight bars on Thursday, and nobody will tell me why. Home by the milk train. Yr. affec. brother, A. DOVEY.', desc: 'A picture postcard of the Albert Memorial, written, stamped, and forgotten on the conductor’s stand.' },
          gold_pencil: { name: 'gold pencil', cls: 'Prop', of: 'gold', size: [12, 1, 1], kg: 0.03, if: 'clue:pockets !brill_met', take: false, fixedText: 'You laid it out on the arm of the seat yourself, and a sergeant is going to want to count.', desc: 'A propelling pencil, gold, with a Z on it. He signed everything with it but checks.' },
          cigar_case: { name: 'silver cigar case', also: 'cigar case, cigars', cls: 'Prop', of: 'silver', size: [14, 9, 2], kg: 0.18, if: 'clue:pockets !brill_met', take: false, fixedText: 'It is his, and it stays with him until somebody signs for it.', desc: 'Silver, with a crest that he chose himself, and five cigars of a kind that he did not offer round.' }
        }
      },

      foyer: {
        terrain: { like: 'hall', floor: 'tile', walls: 'plaster', over: 'plaster' },
        things: {
          tiles: { name: 'black and white tiles', also: 'tiles, mud, wet mud, umbrella drips, drips', cls: 'Fixture', of: 'tile', size: [900, 700, 2], kg: 2000, many: true,
            desc: [{ if: 'ch=0', say: 'Black and white tiles, under a good deal of Candlewick Street.' }, 'Black and white tiles, with the night’s mud ground into them by four hundred pairs of feet, all pointing home.'] },
          foyer_stairs: { is: 'stairs', name: 'foyer stairs', also: 'stairs, staircase, banister, marble steps', of: 'marble', size: [220, 400, 380], kg: 3000, desc: 'Nine marble steps, and then, round the corner, where the public has stopped looking, wood.' },
          bo_window: { is: 'window', name: 'box-office window', also: 'window, shutter, wooden shutter, grille, little window', size: [60, 6, 70], desc: 'A window with a wooden shutter let down over it, and a little shelf under that, for the money to go in by and the change, if you are quick, to come out.', view: 'Through a crack in the shutter you can see a stool, a gas jet and a rack of ticket stubs.', opens: 'It opens from the other side. The other side is through the door next to it.' },
          rope_posts: { name: 'brass posts', also: 'posts, post, rope, red rope, line', cls: 'Fixture', of: 'brass', size: [28, 28, 95], kg: 12, many: true, fixedText: 'They have lead in their feet. It took two men to stand them there.',
            desc: [{ if: 'ch<3', say: 'Two brass posts and a red velvet rope, to put the public in a line. The public generally stands on the other side of it.' }, 'Two brass posts with nothing between them. The rope has gone into the stalls, where it is wanted more.'] },
          chain: { name: 'door chain', also: 'chain, padlock, key, lock, handles', cls: 'Fixture', of: 'iron', size: [120, 4, 4], kg: 3, if: 'ch>=1 ch<=3', fixedText: 'It is padlocked, and Mr. Crisp has the key.',
            desc: 'An iron chain through both handles, with a padlock on it. The key is in Mr. Crisp’s vest pocket. He keeps touching it, to see whether it is still there.', verbs: { pull: 'It rattles. Across the road, three people look up all at once.', shake: 'It rattles. Across the road, three people look up all at once.' } },
          outside: { name: 'three people across the road', also: 'three people, people, road, across the road', article: '', cls: 'View', of: 'cloth', size: [120, 120, 180], kg: 200, many: true, if: 'ch>=1 ch<=3', desc: 'Two women and a man, on the other side of the road, under one umbrella. They paid to see him come back, and they are giving him every chance.' },
          cape: { name: 'policeman’s cape', also: 'cape, wet cape', cls: 'Wearable', of: 'oilskin', size: [70, 12, 90], kg: 2, if: 'ch=4', take: false, fixedText: 'It belongs to the Metropolitan Police, and if you were found in it, so would you.', desc: 'A policeman’s cape, hung over the end of the cloakroom counter to drip. It has made a small lake, and the lake has got as far as the program table.' },
          pea_jug: { name: 'white jug', also: 'jug, jug of peas, peas, dried peas', cls: 'Container', of: 'ceramic', size: [14, 14, 20], kg: 0.9, if: 'ch>=1', owner: 'dot',
            desc: [{ if: 'clue:dot_count', say: 'A white jug with a chip in its lip, a third full of dried peas. There is one for everybody who went home.' }, 'A white jug with a chip in its lip, standing by the street doors, a third full of dried peas. It is Dot’s. It is not for soup.'],
            verbs: { count: [{ if: 'clue:dot_count', say: 'She has done it twice. You take her word for it, and your hand out of the jug.' }, 'You get as far as sixty and lose your place. They are Dot’s peas. It would be quicker to ask Dot.'], shake: 'It sounds like a very small audience.', eat: 'You bite on one. It wins.' } },
          oranges: { name: 'basket of oranges', also: 'oranges, orange, orange basket', cls: 'Food', of: 'fruit', size: [30, 30, 20], kg: 2.2, portions: 5, owner: 'dot', tags: 'fruit', desc: 'What is left of Dot’s oranges, a penny each, in a basket with a clean cloth. The gallery had the rest, and threw some of them back.', emptyDesc: 'A basket with a clean cloth in it and a smell of oranges.', taste: 'Cold, and sharp, and a long way from home' },
          showcard: { name: 'Dot’s showcard', proper: true, also: 'showcard, card, capitals, cabinet, photograph, photographs', cls: 'Readable', of: 'card', size: [30, 1, 22], kg: 0.05, text: 'SEE HIM VANISH IN YOUR OWN HOME. 1d.', desc: 'A card in Dot’s best capitals, with a photograph of the Cabinet pinned to it, and a smaller line along the bottom: NO MONEY BACK IF HE DOES NOT.' },
          stamps: { is: 'stamp', name: 'halfpenny stamps', also: 'stamps, stamp, sheet of stamps', many: true, desc: 'A sheet of green halfpenny stamps, for people who want to post a program home. Four have gone. One of the four is on the biscuit tin, having changed its mind.' },
          evening_paper: { is: 'newspaper', name: 'evening newspaper', also: 'newspaper, evening paper, paper', text: 'SATURDAY, NOVEMBER 9, 1912. The Lord Mayor’s Show: a wet procession. War in the Balkans: the Turks fall back. America chooses a professor. And under AMUSEMENTS, four lines from the bottom: MARIGOLD, Candlewick Street. The Great Zephyrin, and full company. Second house at 8.', desc: 'Tonight’s paper, left on the stairs by somebody who had finished with it.' },
          bag_scarf: { is: 'scarf', name: 'gray scarf', also: 'scarf', if: 'ch>=1', owner: 'marguerite', desc: 'A gray knitted scarf, laid over the bag as you would lay a cloth over a birdcage.' },
          spectacles: { name: 'lost spectacles', also: 'spectacles, pair of spectacles, two pairs of spectacles', cls: 'Wearable', of: 'wire', size: [14, 4, 4], kg: 0.03, many: true, gives: 'magnify', text: 'FOUND, ROW G, WHITSUN.', desc: 'The stronger of the two pairs, in steel, with a tag on them: FOUND, ROW G, WHITSUN. Through them the foyer is very large, and leans.' },
          tin_soldier: { name: 'tin soldier', also: 'soldier', cls: 'Prop', of: 'tin', size: [2, 2, 6], kg: 0.03, tags: 'toy', desc: 'A tin soldier with no rifle. He is still holding it.' },
          fern: { name: 'potted fern', also: 'fern, pot, fronds', cls: 'Plant', of: 'leaf', size: [70, 70, 95], kg: 15, take: false, fixedText: 'It is as heavy as it is sad.', desc: 'A fern in a brass pot. It has been dying since the Coronation, and it does it beautifully.',
            found: { text: 'You part the fronds. Somebody has stood a rolled program in the pot, to prop the fern up. It is printed on silk, and it is not one of Dot’s.', reveals: 'first_program', again: 'Fern, all the way down.' } },
          first_program: { name: 'first-night program', also: 'silk program, rolled program, old program', cls: 'Readable', of: 'silk', size: [16, 24, 0.2], kg: 0.04, hidden: true, tags: 'keepsake book', text: 'MARIGOLD THEATER OF VARIETIES, late Messrs. Dunnett, Drapers. GRAND OPENING, Friday, December 26, 1890. Proprietor and Manager, Mr. BARNABY CRISP. Carriages at 11.', desc: 'A program printed on cream silk, for the first night the Marigold was ever open. There is a thumbprint on it in what looks like champagne.' },
          doormat: { is: 'rug', name: 'coconut mat', also: 'mat, doormat', of: 'rope', size: [120, 70, 3], kg: 4, desc: 'A coconut mat with MARIGOLD woven into it. The public has walked it down to MAR GO.', under: { text: 'You turn back a corner. A penny, flat on the tile, with a heel mark on the King.', reveals: 'lost_penny', again: 'Tile, and a clean round place.' } },
          lost_penny: { is: 'coin', name: 'trodden penny', also: 'penny, coin', hidden: true, desc: 'A penny with a heel mark across the King. He looks as if he had been told something.' },
          gas_globes: { name: 'gas globes', also: 'gas, globes, globe, lamp, tap, taps, gaslight', cls: 'Fixture', of: 'glass', size: [25, 25, 60], kg: 3, many: true, desc: 'Six white gas globes on a brass stalk, like a bunch of onions. Two have been turned off at the tap, for economy, on the side away from the door.' },
          strip_bill: { name: 'strip bill', also: 'brambles, aerial brambles, strip', cls: 'Readable', of: 'paper', size: [25, 0.1, 76], kg: 0.02, bolted: true, fixedText: 'It is pasted to the wall, over the one before it, over the one before that.', text: 'THE AERIAL BRAMBLES. SIX OF THEM. NO NET.', desc: 'A long thin bill pasted up beside the doors: THE AERIAL BRAMBLES. SIX OF THEM. NO NET. Under it, in pencil, somebody has written NO SENSE.' }
        }
      },

      box_office: {
        terrain: { like: 'office', floor: 'wood', walls: 'wood', over: 'plaster' },
        things: {
          stool: { is: 'stool', name: 'tall stool', also: 'stool, cushion', size: [36, 36, 72], kg: 4, take: false, fixedText: 'There is not room in here to pick up a stool and go on standing.', desc: 'A tall stool with a flat cushion on it, turned a little toward the wall, so that a person can put one foot up on the pipe.' },
          scarf: { is: 'scarf', name: 'blue scarf', also: 'scarf, nail', desc: 'A blue wool scarf on a nail, darned at one end in very nearly the right blue. It has been on nails in Leeds, Hull, York and Goole, and it has seen worse than this one.' },
          ticket_window: { is: 'window', name: 'ticket window', also: 'window, shutter, wooden shutter, grille, panel', size: [60, 6, 70], desc: 'The window onto the foyer, with its wooden shutter down, and a shelf under it worn pale by twenty-two years of other people’s money.', view: 'Through a crack in the shutter you can see tiles, a fern, and the weighing machine, ticking.', opens: 'You push the shutter up. The foyer looks in. You let it down again.' },
          ink: { is: 'inkwell', name: 'bottle of ink', also: 'ink, ink bottle, inkwell', desc: 'Violet copying ink, in a bottle that stands in a saucer that stands on a slate. Somebody here has been careful, since an accident.' },
          pen: { is: 'pen', name: 'steel pen', also: 'pen, nib', desc: 'A steel pen with a crossed nib. It writes two lines at once, which is no use to an honest cashier.' },
          pencil: { is: 'pencil', name: 'copying pencil', also: 'pencil', desc: 'A copying pencil. Lick it and your tongue goes violet, and everybody in the building knows what you have been doing.', taste: 'Violet. Not the flower' },
          ledger: { is: 'ledger', name: 'returns ledger', also: 'ledger, returns book, account book', text: 'Tues., Nov. 5, £14 2s. Weds., Nov. 6, £12 10s. Thurs., Nov. 7, matinee and evening, £19 1s. Fri., Nov. 8, £13 15s. Sat., Nov. 9, £11 9s. And under each day, in the same place every time, a small neat 9 for the band.', desc: 'A tall green ledger, in Mr. Crisp’s hand. The figures get smaller as the year goes on, and so does the writing.' },
          cash_box: { name: 'black cash box', also: 'cash box, box', cls: 'Container', of: 'tin', size: [30, 20, 10], kg: 2.4, lid: 1, holds: 4, locked: 'ch>=9', lockedText: 'It is locked, and Mr. Crisp has the key to it, and you know to the penny what is inside. It does not take long to know.', desc: 'A black tin cash box with a slot in the lid. When you shake it, it does not make as much noise as you would like.', take: false, fixedText: 'You signed for it on Tuesday. It stays where you can see it.' },
          tube_shelf: { is: 'shelf', name: 'narrow shelf', also: 'shelf', size: [30, 12, 2], kg: 0.6, take: false, fixedText: 'It is screwed to the wall, under the tube.', desc: 'A shelf the width of a hand, under the mouth of the tube, worn into a hollow by change for a guinea.' },
          wall_cupboard: { is: 'cupboard', name: 'wall cupboard', also: 'cupboard, press', size: [50, 25, 60], kg: 12, holds: 40, desc: 'A cupboard inside a cupboard. The Marigold used to be a draper’s, and drapers cannot leave a wall alone.' },
          string_ball: { is: 'string', name: 'ball of string', also: 'string, twine', in: 'wall_cupboard', desc: 'A ball of string made of other pieces of string. Whoever made it never threw away a knot.' },
          sponge: { name: 'damp sponge', also: 'sponge', cls: 'Prop', of: 'stuff', size: [9, 7, 4], kg: 0.05, in: 'wall_cupboard', desc: 'A sponge in a dish, for stamps and thumbs.' },
          reading_glass: { is: 'magnifying glass', name: 'reading glass', also: 'lens, magnifier, magnifying glass', desc: 'A reading glass with a bone handle. A gentleman left it at the window on Wednesday, came back for his umbrella, and did not see it.' },
          humbugs: { name: 'bag of humbugs', also: 'humbugs, humbug', cls: 'Food', of: 'sugar', size: [9, 7, 4], kg: 0.15, portions: 5, tags: 'sweet', desc: 'Striped humbugs in a paper bag. The damp has got at them, and they are on their way to being one large humbug.', emptyDesc: 'A paper bag, a little sticky, with nothing in it.', taste: 'Peppermint and burned sugar, and a corner of the bag' },
          half_door: { is: 'door', name: 'half door', also: 'door, doorway', size: [70, 4, 110], kg: 14, desc: 'A half door with a ledge on it, so that the person inside can see over, and cannot get out in a hurry.' },
          gas_jet: { name: 'gas jet', also: 'tap, gas, gaslight, burner, tin shade', cls: 'Fixture', of: 'brass', size: [8, 20, 25], kg: 0.8, desc: 'One gas jet with a tin shade and a tap that has to be held just so. It makes a noise like somebody about to speak.' }
        }
      },

      stalls_bar: {
        terrain: { like: 'bar', floor: 'wood', walls: 'plaster', over: 'plaster' },
        things: {
          zinc: { is: 'counter', name: 'zinc counter', also: 'counter, zinc, nine feet of zinc', of: 'tin', size: [275, 60, 105], kg: 95, take: false, desc: 'Nine feet of zinc, wiped in circles. If you get your eye down level with it, you can see where everybody puts his elbow.',
            under: { text: 'You put your head under the counter. Empties, a mousetrap, a barman’s apron, and a yellowback novel, face down to keep the place.', reveals: 'yellowback', again: 'Empties, a mousetrap, an apron.' } },
          yellowback: { is: 'book', name: 'yellowback novel', also: 'novel, yellowback, book', hidden: true, text: 'THE HOUSE WITH NO STAIRS. Two shillings. The barman has got as far as page 212, where Lady Constance hears the footsteps overhead.', desc: 'A novel in yellow boards with a lady on the front of it, holding a candle and looking at something behind you.' },
          drying_glasses: { name: 'drying tumblers', also: 'glasses, tumblers, tumbler', is: 'glass', many: true, take: false, fixedText: 'There are sixty of them, and he counts.', desc: 'Sixty glasses, upside down on a cloth, in rows. One has a gold rim. The barman says that it came with the building.' },
          tables: { is: 'table', name: 'marble tables', also: 'tables, table', of: 'marble', size: [60, 60, 72], kg: 34, many: true, take: false, desc: 'Round marble tables on iron legs, with rings on them, from people who left in a hurry when the bell went.' },
          chairs: { is: 'chair', name: 'bentwood chairs', also: 'chairs, chair', many: true, take: false, fixedText: 'The barman stacked them, and he has his own way of doing it.', desc: [{ if: 'ch=0', say: 'Bentwood chairs, full of wet coats and one asleep uncle.' }, 'Bentwood chairs, up on the tables with their legs in the air, like cattle in a bad dream.'] },
          wallpaper: { name: 'green wallpaper', also: 'wallpaper, leaves, paper', cls: 'Fixture', of: 'paper', size: [600, 1, 300], kg: 8, desc: 'Dark green, with darker leaves all over it, gone brown at the top, where the smoke lives. Somebody took a great deal of trouble to make the leaves meet.' },
          area_window: { is: 'window', name: 'area window', also: 'window, area', size: [90, 8, 60], desc: 'A window onto the area, which is to say onto a wall, a drain, and the feet of Candlewick Street.', view: 'Through it: rain bouncing on a drain, and no feet.' },
          drinkers: { name: 'barman', also: 'eight people, drinkers', cls: 'View', of: 'cloth', size: [60, 40, 175], kg: 90, if: 'ch=0', desc: 'He is drawing stout as if it owed him money. He has not looked up, because if he looks up he will have to serve somebody.' },
          port: { name: 'bottle of port', also: 'port, bottle', cls: 'Drink', of: 'wine', size: [8, 8, 28], kg: 1.2, portions: 4, tags: 'drink', desc: 'Port, at fourpence, in a bottle with a different port’s label on it.', emptyDesc: 'An empty bottle, with a label on it for something better.', taste: 'Sweet, brown, and a little like a library' },
          arrowroot: { is: 'biscuit', name: 'arrowroot biscuits', also: 'biscuits, biscuit, jar of biscuits', many: true, size: [12, 12, 14], kg: 0.3, portions: 4, desc: 'Thin arrowroot biscuits in a glass jar, for ladies who have had a shock and gentlemen who have had no supper.', emptyDesc: 'A glass jar with crumbs in it.', taste: 'Like eating a clean handkerchief' },
          corkscrew: { name: 'corkscrew', cls: 'Tool', of: 'steel', size: [9, 3, 12], kg: 0.1, desc: 'A corkscrew with a boxwood handle, bent by a man who would not be told.' },
          cloves: { name: 'saucer of cloves', also: 'cloves, clove, saucer', cls: 'Food', of: 'wood', size: [12, 12, 3], kg: 0.15, portions: 9, desc: 'A saucer of cloves, to be chewed by gentlemen before they go home to their wives.', emptyDesc: 'A saucer that smells of Christmas and guilt.', smell: 'Christmas, and guilt', taste: 'Hot, then numb, then hot again' },
          bar_matches: { is: 'matches', name: 'bar matches', also: 'match, matches, matchbox, box of matches', desc: 'A box of matches in a brass stand on the counter, chained to it, and the chain has been cut.' },
          menu: { name: 'bar menu', also: 'menu', cls: 'Readable', of: 'card', size: [12, 0.1, 20], kg: 0.01, text: 'Stout 3d. Bitter 2d. Port 4d. Sandwich, ham, 3d. Sandwich, other, 2d.', desc: 'A menu, printed on one side. The backs get used for all sorts of things.' },
          tray: { name: 'tin tray', also: 'tray', cls: 'Prop', of: 'tin', size: [40, 30, 2], kg: 0.5, desc: 'A round-cornered tin tray with the Coronation on it, and a ring exactly over the King.' },
          brambles_card: { is: 'photograph', name: 'photograph of the Brambles', also: 'brambles, aerial brambles, photograph', desc: 'Six people in tights, in a triangle, stuck into the frame of the mirror. Everybody is smiling but the one at the bottom.', back: '“To Fred, for the ham. Yours ever, the one at the bottom.”' },
          bar_gas: { name: 'gas bracket', also: 'gas, tap, bead', cls: 'Fixture', of: 'brass', size: [14, 28, 34], kg: 2, desc: [{ if: 'ch=0', say: 'A gas bracket with a pink glass shade, which makes everybody look well.' }, 'A gas bracket with a pink glass shade, turned down to a bead. It is on the bar’s own pipe, and has nothing to do with the iron.'] }
        }
      },

      circle: {
        terrain: { like: 'hall', floor: 'wood', walls: 'plaster', over: 'plaster' },
        things: {
          circle_seats: { name: 'circle seats', also: 'seats, rows, row, curved rows, four curved rows, plush', cls: 'Seat', of: 'velvet', size: [50, 60, 90], kg: 9, many: true, take: false, fixedText: 'They are bolted down, in curves, by somebody who enjoyed it.',
            desc: 'Four curved rows of red plush, less bald than the stalls. The people who sit up here have paid for elbow room, and use it.',
            under: { text: 'You feel along under the seats of the second row. A program, a hatpin guard, half a biscuit, and a playing card, face up.', reveals: 'lost_card', again: 'A program, and half a biscuit.' } },
          lost_card: { name: 'seven of hearts', also: 'playing card, lost card, card', cls: 'Prop', of: 'card', size: [6, 9, 0.1], kg: 0.002, hidden: true, tags: 'game cards', desc: 'The seven of hearts, with a crease across one corner where a thumb has been teaching it something. It must have come a long way, to be up here.' },
          brass_rail: { is: 'railing', name: 'brass rail', also: 'rail, railing', of: 'brass', size: [1800, 5, 80], kg: 140, desc: 'It runs the whole curve of the circle, and it is polished in patches the size of forearms.' },
          house_view: { name: 'view over the rail', also: 'view, stalls, stage, line, line of light, sight lines, lines, small bright box, box, cabinet, front row, hat', cls: 'View', of: 'air', size: [3000, 3000, 1500], kg: 9999,
            desc: [{ if: 'ch=0', say: 'From up here you can see the tops of four hundred heads, and one silk hat.' }, { if: 'ch=1', say: 'Nothing, for a long way down, and then a thin line of light with nobody standing in it.' }, { if: 'ch=2', say: 'A long white cone of light, with dust going round in it, and at the end of the cone a man in the front row with a hat over his face.' }, { if: 'ch=3', say: 'The stalls, in the light of two gas brackets out of thirty. They look like something at the bottom of a pond.' }, 'You can see the whole of the stage from here, right to the back, and the top of the Cabinet, and the tops of everybody’s heads. It is a view that people are always meaning to do something about.'] },
          falling_dust: { is: 'dust', name: 'falling dust', also: 'dust, rain of dust', desc: 'It comes down off the chandelier a grain at a time, all night, and in the morning somebody sweeps it up and says the word that they always say.' },
          dust_sheets: { name: 'folded dust sheets', also: 'dust sheets, sheets', cls: 'Prop', of: 'cotton', size: [60, 45, 40], kg: 9, many: true, take: false, fixedText: 'They go over the circle on Sundays. You would only have to bring them back.', desc: [{ if: 'ch>=3', say: 'A pile of white dust sheets at the end of the back row, for the seats on Sundays. The top one has gone downstairs.' }, 'A pile of white dust sheets at the end of the back row, for the seats on Sundays.'] },
          dot_shoes: { is: 'boots', name: 'Dot’s shoes', proper: true, also: 'shoes, button shoes', size: [16, 22, 10], kg: 0.5, if: 'ch>=5', owner: 'dot', desc: 'Two small black button shoes, side by side under a seat, as if somebody had risen straight up out of them.' },
          coin_holder: { name: 'coin-slot holder', also: 'holder, slot, clip', cls: 'Fixture', of: 'brass', size: [14, 8, 14], kg: 0.6, desc: 'A brass clip on the back of a seat, with a slot for sixpence. PLEASE RETURN THE GLASSES. There is one on every seat in the front row, and most of the public did not return the glasses.' },
          paper_dart: { name: 'paper dart', also: 'dart', cls: 'Prop', of: 'paper', size: [12, 20, 4], kg: 0.004, tags: 'toy', text: 'On one wing, in pencil: ROTTEN. On the other, in a different pencil: I LIKED HIM.', desc: 'A dart folded out of a program, that came down from the gallery and did not get as far as the stage.', verbs: { throw: 'It goes out over the rail in a long, clean curve, thinks about it, turns, and comes back.' } },
          stage_boxes: { name: 'stage boxes', also: 'boxes, royal box, gilt chairs', cls: 'View', of: 'gold', size: [300, 200, 500], kg: 900, many: true, desc: 'Two boxes a side, with gilt chairs and no view of anything but each other. They have been sold twice this year, both times to a man who sells corsets.' },
          circle_gas: { name: 'gas bracket', also: 'gas, tap, taps, brackets', cls: 'Fixture', of: 'brass', size: [14, 28, 34], kg: 2, desc: 'A brass bracket with a glass shade like a tulip. Somebody has scratched a face on the shade, and somebody else has given it a mustache.' }
        }
      },

      office: {
        terrain: { like: 'office', floor: 'wood', walls: 'plaster', over: 'plaster' },
        owner: 'barnaby',
        things: {
          cold_fire: { is: 'fireplace', name: 'cold fire', also: 'fire, fireplace, grate, hearth, ash, ashes', cold: true, size: [70, 40, 80], kg: 90, desc: 'A fire that went out at eight, in a grate no bigger than a hat. It is laid with one piece of coal more than he can afford, and he has written that down.' },
          scuttle: { fill: 'four lumps of coal', name: 'coal scuttle', also: 'scuttle, coal', cls: 'Container', of: 'copper', size: [35, 28, 30], kg: 2.5, holds: 10, desc: 'A copper scuttle with four lumps of coal in it. They have been counted. There are chalk marks.' },
          street_window: { is: 'window', name: 'office window', also: 'window, window pane', desc: 'A tall window over the front doors, with MANAGER on it in gold, backward from in here.', opens: 'You put it up an inch. Rain, gas and a wet horse. You put it down.' },
          inkwell: { is: 'inkwell', name: 'dry inkwell', also: 'inkwell, ink', desc: 'An inkwell with a dry blue crust in it, as if the sea had gone out.' },
          letter_scale: { is: 'scales', name: 'letter scale', also: 'brass scale, letter scales, postal scale', size: [14, 9, 18], kg: 0.8, many: false, desc: 'A little brass scale for weighing letters, with a set of weights like doll’s house milk pans. It is honest to a quarter of an ounce, and it is the only thing on that desk that you could say that of.' },
          cold_tea: { is: 'tea', name: 'cold cup of tea', also: 'cup of tea, cup, tea, saucer', kg: 0.3, desc: 'Cold tea, with a skin on it, in a cup that says A PRESENT FROM MARGATE.', taste: 'Cold, stewed and sorry for itself' },
          manager_chair: { is: 'chair', name: 'Mr. Crisp’s chair', proper: true, also: 'chair, leather chair, red chair, armchair', of: 'leather', size: [60, 60, 100], kg: 16, take: false, fixedText: 'It is the only comfortable thing in the room, and he needs one.', desc: 'A red leather chair on casters, split along the front and mended with gaffer’s twine. It has a dent in it the shape of twenty-two years.' },
          office_door: { is: 'door', name: 'office door', also: 'door', desc: 'A door with a pane of frosted glass and a hook on the back, for a hat.' },
          hat_stand: { name: 'bamboo hat stand', also: 'hat stand, stand', cls: 'Fixture', of: 'wood', size: [45, 45, 180], kg: 6, desc: 'A bamboo hat stand with an umbrella in it and no hat. There has not been a hat on it for three years.' },
          wall_paper: { name: 'brown wallpaper', also: 'wallpaper, paper', cls: 'Fixture', of: 'paper', size: [400, 1, 260], kg: 6, desc: 'You can see it only between the frames. It was green, going by the bit behind the door.' },
          framed_penny: { name: 'framed penny', also: 'penny, first penny, coin', cls: 'Picture', of: 'copper', size: [12, 2, 12], kg: 0.2, take: false, owner: 'barnaby', fixedText: 'It is the only money in this building that nobody is owed. Leave it.', text: 'THE FIRST PENNY TAKEN AT THE MARIGOLD. Boxing Night, 1890.', desc: 'One penny, in a black frame, under glass. THE FIRST PENNY TAKEN AT THE MARIGOLD.', back: 'On the back, in pencil: “It was a bad one.”' },
          peppermints: { name: 'bag of peppermints', also: 'peppermints, peppermint, mints', cls: 'Food', of: 'sugar', size: [9, 7, 4], kg: 0.12, portions: 6, tags: 'sweet', owner: 'barnaby', desc: 'A paper bag of peppermints on the mantelpiece, for giving to Dot when he has shouted at her. It is nearly full. He does not shout much.', emptyDesc: 'A paper bag, and one hard white crumb.', taste: 'Cold all the way up the back of your nose' },
          mantel_matches: { is: 'matches', name: 'box of matches', also: 'match, matches, matchbox', desc: 'Matches, on the mantelpiece, beside a gas bill.' },
          old_paper: { is: 'newspaper', name: 'folded Era', also: 'newspaper, era, theater paper', text: 'THE ERA. Wanted, for Panto: Second Fairy, must fly. Wanted, Bass for quartet, sober. FOR SALE, going concern: a line that somebody has ringed in pencil, and then rubbed out, and then ringed again.', desc: 'The theater people’s newspaper, a week old, folded open at the small advertisements.' },
          desk_pencil: { is: 'pencil', name: 'red pencil', also: 'pencil', desc: 'The red pencil that he receipts the band with. It has hardly been sharpened since August.' },
          office_gas: { name: 'gas mantle', also: 'gas, tap, gaslight, mantle, lamp', cls: 'Fixture', of: 'brass', size: [12, 25, 30], kg: 1.2, desc: 'A gas mantle with a tap on a chain. It makes the photographs look as if they were just about to say something.' }
        }
      },

      // ------------------------------------------------------------ backstage
      stage: {
        terrain: { like: 'hall', floor: 'pine', walls: 'brick', over: 'wood' },
        things: {
          boards: { name: 'sloping boards', also: 'boards, slope, rake, chalk marks', cls: 'Fixture', of: 'pine', size: [1200, 900, 5], kg: 6000, many: true, fixedText: 'You would have to take up the stage.', desc: [{ if: 'ch>=5', say: 'Swept, and chalked with a small white cross wherever somebody was standing at twenty to ten.' }, 'They slope down toward the front, half an inch in every foot, so that the public can see everybody’s shoes. After a week you stop noticing. Then you go home, and your own floor feels wrong.'] },
          work_lamp: { is: 'lamp', name: 'work lamp', also: 'lamp, lamp stand, tap', lit: true, of: 'iron', size: [40, 40, 210], kg: 13, take: false, fixedText: 'It is on the end of a gas hose, and it is holding back rather a lot of dark.', desc: 'A naked gas flame in a wire cage, on an iron pole with a tap halfway up it. It is what a stage has when it is not pretending.' },
          broom: { name: 'stage broom', also: 'broom, brush', cls: 'Tool', of: 'wood', size: [60, 12, 150], kg: 1.6, desc: 'A wide soft broom, lying where somebody dropped it when they heard that there was a dead man in the front row, or that the Hare was still open.', if: 'ch>=1' },
          flats: { name: 'painted flats', also: 'flats, flat, set, braces, brace, stage braces', cls: 'Fixture', of: 'canvas', size: [180, 5, 540], kg: 28, many: true, fixedText: 'They are braced, and screwed, and somebody would hear.', desc: 'Canvas on wooden frames, each held up behind by a hooked wooden brace with a weight on its foot. From the front it is a conservatory. From here it is laundry.' },
          iron_dog: { name: 'iron dog', also: 'dog, staple, timber dog', cls: 'Tool', of: 'iron', size: [22, 2, 7], kg: 0.8, desc: 'An iron staple as long as your hand, for holding two timbers together. It is called a dog, because it bites and does not let go.', verbs: { pet: 'Good dog.', feed: 'It has eaten.' } },
          dark_house: { name: 'house beyond', also: 'house, bowl, dark bowl, empty seats, seats, nine hundred seats, chairs, rail, brass rail, front row', cls: 'View', of: 'air', size: [3000, 3000, 1500], kg: 9999,
            desc: [{ if: 'ch=0', say: 'From here you cannot see the public. You can only hear it breathing, and smell the oranges.' }, { if: 'iron_up', say: 'Nine hundred empty seats, going back into the dark and up. They all face this way. You would think that they would get used to it.' }, 'There is an iron wall in front of it. Through the gap at the bottom you can see a brass rail, the backs of some chairs, and the first row of seats.'] },
          wings: { name: 'lit corner in the wings', also: 'wings, corner, phonograph, ledge', cls: 'View', of: 'light', size: [200, 200, 300], kg: 9999, if: 'ch>=1', desc: 'Off to the left, a green lamp, a tall stand with a book on it, and a phonograph with its back to the company.' },
          trapeze: { name: 'Brambles’ trapeze', also: 'trapeze, brambles, aerial brambles, aerial, rig', cls: 'Fixture', of: 'wood', size: [70, 5, 400], kg: 9, desc: 'Two ropes and a bar, tied up out of the way with a bow. There is resin on the bar, and somebody’s teeth marks.', fixedText: 'It is tied off forty feet up. That is rather the point of it.' },
          resin_box: { fill: 'crushed resin', name: 'resin box', also: 'resin, rosin, tray of resin', cls: 'Container', of: 'pine', size: [40, 30, 8], kg: 1.5, holds: 5, desc: 'A shallow box of crushed resin, for treading in before you stand on your brother’s head.', smell: 'pine trees, a long way off' },
          nickel_watch: { is: 'pocket watch', name: 'nickel watch', also: 'watch', of: 'steel', take: false, fixedText: 'It hangs there so that a turn can look over and see how long it has been. It has saved lives. Leave it.', desc: 'A nickel watch on a nail in the wall, just out of sight of the front, so that a turn can look over and see that it has been on for quite long enough.' },
          wax_bouquet: { name: 'wax bouquet', also: 'bouquet, flowers, wax flowers', cls: 'Prop', of: 'wax', size: [20, 20, 30], kg: 0.6, tags: 'pretty flower', desc: 'Lilies, in wax, for handing up to somebody at the end. It has been handed up to everybody the Marigold ever had. There is a thumbprint in every petal.' },
          lucky_horseshoe: { name: 'horseshoe', also: 'lucky horseshoe, shoe', cls: 'Fixture', of: 'iron', size: [13, 2, 14], kg: 0.6, fixedText: 'It is nailed up, the right way, with the luck in. Nobody backstage would let you get as far as the second nail.', desc: 'A horseshoe over the way on. The nail holes are bright. Everybody touches it going past, including the people who say that they do not.', verbs: { feel: 'You touch it, going past. Everybody does.' } }
        }
      },

      prompt: {
        terrain: { like: 'room', floor: 'wood', walls: 'brick', over: 'wood' },
        owner: 'harriet',
        things: {
          sm_desk: { is: 'desk', name: 'stage manager’s desk', also: 'desk, her desk', size: [80, 50, 100], kg: 26, take: false, desc: 'A tall narrow desk that you stand at. The top of it has been scrubbed until the grain stands up, and nothing on it is crooked.' },
          green_lamp: { is: 'lamp', name: 'green lamp', also: 'lamp, shade, green shade, lamp with a green shade, burn', lit: true, take: false, fixedText: 'It is the only light that this building is run by.', desc: 'A brass lamp with a green shade, tilted so that it shines on a page and on nobody’s face. There is a burn in the shade the shape of Ireland.' },
          canvas_flat: { name: 'canvas flat', also: 'flat, canvas, set, penciled notes, notes', cls: 'Fixture', of: 'canvas', size: [120, 4, 300], kg: 14, fixedText: 'It is hinged to the wall. It has been folded back already, as far as it goes.',
            desc: [{ if: 'ch=0', say: 'A canvas flat, right at your elbow, painted on the other side as a rose garden. On this side it is a wall, and you are on the wrong side of it.' }, 'A canvas flat, folded back against the bricks. On the back of it are four days of penciled notes, very small, in the hand of somebody who learned the show by standing here and not asking.'] },
          masked_man: { name: 'masked man', also: 'man, cloak, black cloak, mask, half-mask, white gloves, gloves, silk hat', cls: 'View', of: 'cloth', size: [60, 40, 180], kg: 80, if: 'ch=0', desc: 'He has gone by already. All you have of him is the hem of a cloak, going round the end of a flat, and a thread of lavender water.' },
          slice: { name: 'slice of stage', also: 'stage, cabinet', cls: 'View', of: 'light', size: [180, 900, 600], kg: 9999, desc: [{ if: 'ch=0', say: 'Six feet of stage, as far as the marigold cloth. Whoever runs a show sees the whole of it through a slot about this wide.' }, 'Six feet of stage, as far as the left-hand door of the Cabinet. Whoever runs a show sees the whole of it through a slot about this wide.'] },
          lavender: { name: 'lavender water', also: 'lavender, scent, thread of lavender water', cls: 'Substance', of: 'air', size: [30, 30, 30], kg: 0.001, desc: 'Not much of it: about as much as you would get off a handkerchief. Clean, and a little old-fashioned, like a drawer.' },
          water_glass: { name: 'glass of water', also: 'glass, water, tumbler', cls: 'Drink', of: 'water', size: [7, 7, 11], kg: 0.4, desc: 'A glass of water with a saucer on top of it, to keep out the whitewash. It is changed at every interval, whether or not anybody has drunk it.', taste: 'Cold and clean, and faintly of brass' },
          sm_shelf: { is: 'shelf', name: 'bracket shelf', also: 'shelf', take: false, fixedText: 'It is holding up a phonograph.', if: 'ch>=1', desc: 'A wooden shelf on two iron brackets, with a green baize pad on it, so that nothing will buzz.' },
          stuffed_dove: { name: 'stuffed dove', also: 'dove, bird', cls: 'Prop', of: 'feather', size: [28, 12, 12], kg: 0.15, if: 'clue:basket', tags: 'toy', desc: 'A dove with a wire through it, and one glass eye that is a shirt button. From the gallery it is very lifelike. From here it looks as if it had received bad news.' },
          paper_flowers: { name: 'paper flowers', also: 'flowers, bunch of paper flowers, paper bunch', cls: 'Prop', of: 'paper', size: [6, 6, 40], kg: 0.06, many: true, if: 'clue:basket', tags: 'flower pretty toy', desc: 'A bunch of paper roses on a spring. It goes up a sleeve the size of a cigar and comes down again the size of a cabbage.' },
          canes: { name: 'three canes', also: 'canes, cane', article: '', cls: 'Prop', of: 'wood', size: [90, 5, 5], kg: 1, many: true, if: 'clue:basket', desc: 'One is a cane. One is a cane that turns into two silk handkerchiefs. One is a cane that is supposed to.' },
          tin_pistol: { name: 'tin pistol', also: 'pistol, gun', cls: 'Prop', of: 'tin', size: [20, 3, 12], kg: 0.3, if: 'clue:basket', tags: 'toy', desc: 'A tin pistol with a cork in the end of it, on a string.', verbs: { pull: 'You pull the trigger. The cork comes out, with a pop, as far as its string, and hangs there looking embarrassed.', blow: 'You blow across the end of it, narrowing your eyes. Nobody saw.' } },
          black_ruler: { is: 'ruler', name: 'ebony ruler', also: 'ruler, rule', if: 'ch>=1', desc: 'A black ebony ruler, laid square to the edge of the desk.' },
          hard_pencil: { is: 'pencil', name: 'desk pencil', also: 'pencil', if: 'ch>=1', desc: 'A pencil on a loop of tape, sharpened with a knife. There are five more in a jar behind it, all the same length.' },
          press: { is: 'cupboard', name: 'narrow cupboard', also: 'cupboard, press, presses', size: [40, 30, 120], kg: 18, holds: 90, if: 'ch>=1', desc: 'A narrow cupboard with a red cross on the door. In a theater that covers burns, faints, buttons, and cake.' },
          seed_cake: { is: 'cake', name: 'seed cake', also: 'cake, slice of cake, seedcake', kg: 0.8, portions: 4, in: 'press', if: 'ch>=1', desc: 'Miss Stagg’s seed cake, in a clean napkin, cut into slices of exactly the same size. Mr. Cole says that it is responsible for his weight.', emptyDesc: 'A clean napkin, folded in four, with a few caraway seeds in the crease.', taste: 'Butter and caraway, and somebody taking trouble' },
          button_jar: { is: 'jar', name: 'jar of buttons', also: 'jar, buttons, button jar', in: 'press', if: 'ch>=1', desc: 'Shirt, boot, pearl, brass, and one glass eye. She can match anything that comes off anybody.' },
          smelling_salts: { name: 'bottle of smelling salts', also: 'smelling salts, salts', cls: 'Prop', of: 'glass', size: [4, 3, 8], kg: 0.09, in: 'press', if: 'ch>=1', desc: 'A green ribbed bottle with a glass stopper. It is kept for ladies in the stalls, and used on tenors.', smell: 'the inside of your own head, being opened with a chisel' }
        }
      },

      dock: {
        terrain: { like: 'barn', floor: 'stone', walls: 'brick', over: 'wood' },
        things: {
          scenery: { name: 'stacked scenery', also: 'scenery, flats, flat, books, painted street, street', cls: 'Fixture', of: 'canvas', size: [600, 200, 560], kg: 900, fixedText: 'It took six men and a good deal of language to put it there.',
            desc: 'Twenty-odd flats, stacked on edge. The one at the front is a street, in Italy, or in the opinion of somebody who had been told about Italy.', behind: { text: 'You squeeze in behind the last flat. It is signed all over the back, in paint, by everybody who ever had a hand in it, and somebody has drawn a pig.', again: 'Names, in paint, and the pig.' } },
          palace: { name: 'painted palace', also: 'palace, throne room, versailles', cls: 'Picture', of: 'canvas', size: [500, 4, 540], kg: 40, take: false, fixedText: 'You cannot take a palace. It has been tried.', desc: 'A palace, with eleven windows and light coming in at each of them from a different direction.', back: 'On the back, in chalk: “KING’S SIDE. NOT YOU, BERT.”' },
          two_woods: { name: 'two painted woods', article: '', also: 'woods, wood, two woods, trees', cls: 'Picture', of: 'canvas', size: [500, 8, 540], kg: 60, many: true, take: false, fixedText: 'They come as a pair, and neither will go anywhere without a crew.', desc: 'WOOD 1 is for getting lost in and WOOD 2 is for being found. They are the same wood. Somebody has painted an owl on one of them.' },
          moon_garden: { name: 'painted garden', also: 'garden, moon', cls: 'Picture', of: 'canvas', size: [500, 4, 540], kg: 40, take: false, fixedText: 'It would not go through the door without the moon coming off.', desc: 'A garden by moonlight, with the moon in front of a tree. It has been pointed out to the painter, who said that it was a very low moon.' },
          throne: { name: 'gilt throne', also: 'throne', cls: 'Seat', of: 'wood', size: [75, 75, 140], kg: 14, desc: 'A gilt throne with a lion on each arm. One of the lions is a poodle, by a different hand. The seat is broken, and has been mended with a piece of a tea chest.' },
          cow_head: { name: 'pantomime cow’s head', also: 'cow, cow’s head, pantomime cow', cls: 'Wearable', of: 'cloth', size: [55, 70, 50], kg: 2.4, tags: 'toy', desc: 'The front end of a pantomime cow. It has long eyelashes and a very sincere expression.', smell: 'the last three men who were in it' },
          doves: { name: 'sleeping doves', also: 'doves, dove, birds, white doves, esmeralda, octavia', cls: 'Creature', of: 'feather', size: [28, 60, 16], kg: 1.2, many: true, if: 'ch>=1', desc: 'Four white doves, in a row along the top of a painted palace, asleep, with their heads put away. One of them opens an eye and looks at you. That will be the one that bites.', pet: 'Three of them allow it. The fourth takes a small piece out of your thumb, and goes back to sleep.', sound: 'They are making the noise that doves make when they are thinking of nothing at all.' },
          dove_seed: { name: 'bag of dove seed', also: 'seed, dove seed, bird seed, corn', cls: 'Food', of: 'straw', size: [12, 8, 16], kg: 0.4, portions: 8, tags: 'seed', desc: 'Corn and millet, in a brown paper bag marked ARTISTES ONLY.', emptyDesc: 'A brown paper bag, marked ARTISTES ONLY.', taste: 'Like chewing a hedge' },
          feather: { name: 'white feather', also: 'feather', cls: 'Prop', of: 'feather', size: [8, 2, 0.5], kg: 0.001, if: 'clue:dove_case', desc: 'One small white feather. It was the only thing in that hamper that you would call evidence.' },
          paint_shelf: { is: 'shelf', name: 'paint shelf', also: 'shelf, jars', size: [220, 30, 4], kg: 9, take: false, fixedText: 'It is a scaffold plank, and it is holding up a hundredweight of ocher.', desc: 'A plank on brackets, with jam jars of dry color along it: Prussian blue, rose pink, and nine different mistakes at brown.' },
          dock_lantern: { is: 'lantern', name: 'tin lantern', also: 'lantern, stable lantern, lamp', of: 'tin', desc: 'A tin stable lantern with a horn window in it. It belongs to the carrier, and so does the smell of horse.' },
          coal_hammer: { name: 'mallet', also: 'hammer', cls: 'Tool', of: 'wood', size: [14, 9, 30], kg: 1, desc: 'A beech mallet for knocking the wedges out from under scenery. It has been painted, at one end, to look like a carrot.' },
          cold_draft: { name: 'cold brick', also: 'bricks, brick, brick walls', cls: 'Fixture', of: 'brick', size: [600, 20, 700], kg: 9999, desc: 'It has been whitewashed so many times that the corners have gone round. Everybody who comes in here takes some of it away with them.' }
        }
      },

      fly_floor: {
        terrain: { like: 'attic', floor: 'wood', walls: 'brick', over: 'wood' },
        things: {
          plank_gallery: { name: 'plank gallery', also: 'planks, plank, gallery', cls: 'Fixture', of: 'pine', size: [150, 1200, 5], kg: 500, desc: 'Four planks wide, and polished down the middle two by a man who never uses the outside ones.' },
          fly_ladder: { is: 'ladder', name: 'fly ladder', also: 'ladder, ladders, rungs', of: 'iron', size: [45, 8, 860], kg: 60, take: false, fixedText: 'It is bolted to the wall. You are glad.', desc: 'Thirty-two iron rungs, straight up the wall. The eleventh one turns in your hand. Everybody tells you so afterward.' },
          grid: { name: 'dark grid', also: 'grid, beams, pulleys, roof', cls: 'View', of: 'wood', size: [1200, 900, 40], kg: 9999, desc: 'Beams, and pulleys, and beyond the pulleys the slates. Every rope in the building goes up there and thinks better of it.' },
          lit_square: { name: 'drop to the stage', also: 'drop, stage, lit square, square, house, view, people', cls: 'View', of: 'light', size: [900, 900, 850], kg: 9999, desc: [{ if: 'ch<4', say: 'Twenty-eight feet of nothing, with a stage at the bottom of it the size of a tablecloth. It pulls, a little, at the backs of your eyes.' }, 'Twenty-eight feet down there is a lit square, and people walking about on it with their shadows folded up underneath them.'] },
          roof_vent: { is: 'window', name: 'roof vent', also: 'vent, skylight, window', size: [60, 10, 60], desc: 'A square iron vent in the slates, with a rope to it. A little rain comes in and falls all the way to the stage, and nobody has ever been able to work out where it lands.', view: 'Up there: rain, coming at you out of nothing.', opens: 'It is open. It has not been shut since somebody lost the end of the rope.' },
          old_boots: { is: 'boots', name: 'old boots', also: 'boots, boot', owner: 'ignatius', desc: 'A pair of black boots with the toes cut out of them. They are for August.' },
          cole_cap: { is: 'hat', name: 'cloth cap', also: 'cap, hat', if: 'ch<3', owner: 'ignatius', desc: 'A cloth cap on a nail, with a stub of blue chalk in the lining, in case the one behind his ear should be taken ill.' },
          split_pins: { is: 'box', name: 'cigar box of split pins', also: 'box, cigar box, split pins', of: 'wood', size: [22, 14, 7], kg: 0.9, holds: 2, desc: 'A cigar box, sorted into compartments with bits of cigar box. Split pins, washers, and one cigar.' },
          turnip_watch: { is: 'pocket watch', name: 'steel turnip watch', also: 'watch, turnip watch', of: 'steel', size: [6, 6, 2], kg: 0.18, stopped: 'four minutes past three', owner: 'ignatius', desc: 'A big steel watch on a nail, with a dent in it and its glass gone, stopped at four minutes past three. The sandbag that did for Mr. Cole’s left ear did for this on the same afternoon.' },
          oilcan: { name: 'oilcan', also: 'oil can, oil', cls: 'Tool', of: 'tin', size: [12, 12, 22], kg: 0.6, desc: 'A tin oilcan with a spout as long as a heron’s. It is full, and there is not a drip on it.', verbs: { use: 'You put one drop on the nearest thing with a hinge. Somewhere below, you feel, a man has nodded.' } },
          hemp_coil: { is: 'rope', name: 'spare coil', also: 'coil, rope, spare rope, coil of rope', size: [45, 45, 14], kg: 6, desc: 'Sixty feet of new hemp in a coil, with its end whipped in blue twine. It is as stiff as a relative.' },
          bosun_whistle: { is: 'whistle', name: 'bosun’s whistle', also: 'whistle, pipe', of: 'silver', kg: 0.04, desc: 'A sailor’s whistle on a nail, with a bit of tape tied through it so that nobody can play it by accident.',
            play: 'You get it as far as your lips, and remember where you are. The first flymen were sailors. To a sailor a whistle is an order, and up here the order is generally to let go of something.' },
          cut_names: { name: 'cut names', also: 'names, carved names, initials, carving', cls: 'Readable', of: 'wood', size: [90, 1, 40], kg: 9, many: true, bolted: true, fixedText: 'They are part of the wall.', text: 'T. BUNCE 1891. J. BUNCE HIS BROTHER 1891. OLD BUNCE THEIR FATHER 1904. I. COLE, and no date, as if he did not expect to need one.', desc: 'Names, cut into the post by the ladder with a great many different knives.' }
        }
      },

      dressing_room: {
        terrain: { like: 'room', floor: 'wood', walls: 'plaster', over: 'plaster' },
        things: {
          bulb_mirror: { is: 'mirror', name: 'ringed mirror', also: 'mirror, bulbs, bulb, dead bulbs, lights, looking glass', size: [90, 8, 110], kg: 16, take: false, desc: 'A big square mirror ringed with electric bulbs, the only ones in the Marigold. Four of them are dead, two at the top and one at each side. He never asked for new ones. He thought that it was kinder.' },
          star_door: { is: 'door', name: 'door with a star', also: 'door, star', desc: 'The only door backstage with a star on it. He painted it himself. It has six points, because he lost count.' },
          room_stairs: { is: 'stairs', name: 'dressing-room stairs', also: 'stairs, stair, steps', size: [80, 300, 260], desc: 'Fourteen steps between you and the prompt corner, with a smear of number 9 along the banister.' },
          court_window: { is: 'window', name: 'court window', also: 'window', desc: 'A sash window with a wedge of folded program in it, to stop it rattling.', view: 'Pump Court, forty feet down: one lamp, a wet wall, and a line of somebody’s sheets that nobody has taken in.', opens: 'You put it up. Rain, soot, and somebody’s kippers. It is forty feet to the ground, with nothing on the way but a drainpipe that you would not hang a sock on. You put it down.' },
          kettle: { is: 'kettle', name: 'copper kettle', also: 'kettle, gas ring, ring', desc: [{ if: 'ch=0', say: 'A copper kettle on a gas ring, talking to itself.' }, 'A copper kettle on a gas ring, going cold. He was the only turn on the bill who was allowed one.'] },
          basin: { is: 'sink', name: 'china basin', also: 'basin, sink, tap, dripping tap, washbasin', desc: 'A china basin with roses in the bottom of it and a tap that drips twice a minute. Somebody has hung a sponge under it on a string, to take the edge off the noise.' },
          towel: { name: 'folded towel', also: 'towel, white towel', cls: 'Prop', of: 'cotton', size: [60, 20, 3], kg: 0.3, desc: 'A white towel, folded in three, with its edges level.' },
          star_chair: { is: 'stool', name: 'padded stool', also: 'stool, chair, seat', size: [45, 45, 55], kg: 6, take: false, fixedText: 'It belongs in front of the mirror, and so does whoever has the room.', desc: 'A round stool in front of the mirror, padded in red plush, and gone bald in the middle.' },
          wall_cabinet: { is: 'cupboard', name: 'medicine cabinet', also: 'cabinet, little cabinet', size: [35, 14, 45], kg: 5, holds: 14, desc: 'A little white cabinet on the wall, with his initial on it.' },
          hair_oil: { name: 'bottle of hair oil', also: 'hair oil, oil, bottle', cls: 'Prop', of: 'glass', size: [6, 6, 17], kg: 0.35, in: 'wall_cabinet', desc: 'Macassar oil, by the pint. It is also what he put on his wrists, for getting out of things.', smell: 'coconuts and self-regard' },
          pastilles: { name: 'tin of throat pastilles', also: 'pastilles, throat pastilles, tin', cls: 'Food', of: 'sugar', size: [7, 5, 2], kg: 0.05, portions: 6, in: 'wall_cabinet', tags: 'sweet', desc: 'Blackcurrant pastilles, for a voice that had not sung in public since the old Queen.', emptyDesc: 'A flat tin with a purple smell.', taste: 'Blackcurrant, and then chest' },
          bouquet: { is: 'flowers', name: 'hothouse flowers', also: 'flowers, bouquet, card, chrysanthemums', size: [35, 35, 55], kg: 1.4, take: false, fixedText: 'They are for him. Everything in here is for him.', text: 'TO THE GREAT ZEPHYRIN, from An Admirer.', desc: 'White chrysanthemums, the expensive kind, with a card: TO THE GREAT ZEPHYRIN, from An Admirer. The admirer has the same handwriting as the Great Zephyrin.',
            found: { text: 'You lift the flowers out of the vase to smell them. There is a song sheet folded round the stalks, to keep them upright.', reveals: 'song_sheet', again: 'Chrysanthemums, and a vase.' } },
          song_sheet: { name: 'song sheet', also: 'song, sheet music, ballad', cls: 'Readable', of: 'paper', size: [25, 33, 0.2], kg: 0.03, hidden: true, tags: 'music', text: '“The Miller’s Daughter,” a Ballad, as sung by Mr. NORBERT GLADWELL, Baritone, at the Winter Gardens, 1899. “Encored nightly” has been added in ink.', desc: 'A ballad, with a photograph on the cover of a young man with a great deal of hair and nothing up his sleeve yet.' },
          tape_measure: { is: 'tape measure', name: 'dressmaker’s tape', also: 'tape, tape measure, measuring tape', desc: 'A dressmaker’s tape on a hook behind the door. Somebody has inked a mark on it at forty-four inches and written LET OUT.' }
        }
      },

      stage_door: {
        terrain: { like: 'corridor', floor: 'stone', walls: 'brick', over: 'plaster' },
        owner: 'plum',
        things: {
          glass_door: { is: 'door', name: 'glass door', also: 'door, glass, street door, brick passage, passage', desc: [{ if: 'ch>=4', say: 'A glass door onto Pump Court, propped open with a boot scraper, letting in the weather.' }, 'A glass door onto Pump Court, with STAGE DOOR on it backward, and the rain going past it sideways.'] },
          cubbyhole: { name: 'cubbyhole', also: 'hatch, sentry box, box, ledge', cls: 'Fixture', of: 'wood', size: [110, 90, 220], kg: 120, desc: 'Four feet by three, with a hatch in front and a shelf at the back. Mr. Plum has been in it for twenty-two years, and has had it papered.' },
          basket_chair: { is: 'armchair', name: 'plush armchair', also: 'armchair, chair, green chair, cushion', of: 'velvet', size: [80, 80, 95], kg: 22, take: false, fixedText: 'It would be like taking the shell off something.', desc: 'A green plush armchair that was in a farce once. It has taken the shape of Mr. Plum since, and when he gets up it goes on being him.' },
          caddy: { is: 'tin', name: 'tea caddy', also: 'caddy, tin, tea leaves', of: 'tin', size: [10, 10, 14], kg: 0.4, desc: 'A tin tea caddy with the Relief of Mafeking on it. It holds a quarter of a pound, and Mr. Plum can hear anybody take the lid off it from as far away as the dock.', smell: 'strong tea' },
          mugs: { is: 'mug', name: 'enamel mugs', also: 'mugs, mug', of: 'steel', many: true, desc: 'Two white enamel mugs, chipped blue. One says I.C. on the bottom in blue chalk.' },
          cat_saucer: { is: 'plate', name: 'cat’s saucer', also: 'saucer, dish, milk', size: [14, 14, 2], kg: 0.15, desc: 'A saucer with a gold line round it and a little milk. It is much the best piece of china on the premises.' },
          flat_cap: { is: 'hat', name: 'flat cap', also: 'cap', if: 'here:plum', take: false, fixedText: 'He is using it.', desc: 'A flat cap, in a check that has given up. He wears it indoors, so as to have something to take off to people.' },
          round_ruler: { is: 'ruler', name: 'round ruler', also: 'ruler', desc: 'A round black ruler, for ruling columns, and for pointing at people who have not signed in.' },
          string_pencil: { is: 'pencil', name: 'pencil on a string', also: 'pencil, string', take: false, if: 'here:plum', fixedText: 'It is tied on. So was the last one.', desc: 'An inch and a half of pencil on a yard of string. The other end of the string is Mr. Plum.' },
          carpet_bag: { is: 'bag', name: 'carpet bag', also: 'bag, suitcase, luggage', of: 'wool', size: [45, 20, 36], kg: 1.2, text: 'PROF. MARVO AND LITTLE JIM. THIS SIDE UP.', desc: 'A carpet bag that was left behind by a ventriloquist in 1908. There is nobody in it. Mr. Plum looked at once.' },
          duck_umbrella: { is: 'umbrella', name: 'green umbrella', also: 'umbrella, duck’s head', desc: 'A green cotton umbrella with a duck’s head for a handle. Mr. Plum found it in 1899, and has been expecting somebody.' },
          dominoes: { name: 'box of dominoes', also: 'dominoes, domino, double six', cls: 'Prop', of: 'bone', size: [18, 7, 5], kg: 0.35, many: true, tags: 'game', desc: 'Twenty-eight dominoes in a sliding box. The double six is warm, and has cat on it.' },
          plum_cards: { name: 'picture postcard', also: 'postcard, card', cls: 'Picture', of: 'card', size: [14, 9, 0.1], kg: 0.005, desc: 'The pier at Llandudno, colored by hand, by somebody in a hurry to get to the sea.', back: '“Dear Mr. P., Nobody here says duck. With love from all six of the Dancing Dollies.”' },
          young_constable: { name: 'wet constable', also: 'constable, policeman, police constable', cls: 'View', of: 'cloth', size: [60, 40, 188], kg: 80, if: 'ch=4', desc: 'A very young constable, getting wet with great correctness. He has been told not to move. A yard to the left it is dry, but nobody has said anything about a yard to the left.' }
        }
      },

      trap_room: {
        terrain: { like: 'cellar', floor: 'stone', walls: 'stone', over: 'wood' },
        things: {
          oak_posts: { name: 'oak posts', also: 'posts, post, four posts, oak post', cls: 'Fixture', of: 'oak', size: [30, 30, 210], kg: 180, many: true, fixedText: 'They are holding up the theater.', desc: 'Four oak posts, as thick as a stout alderman, holding up everything that the Marigold has ever put on.',
            behind: { text: 'You feel round behind the posts. Cobweb, a nail, and something round and soft: a juggling ball, red leather, that must have come down through the trap one night and been given up for lost.', reveals: 'juggling_ball', again: 'Cobweb, and a nail.' } },
          juggling_ball: { name: 'red leather ball', also: 'juggling ball, ball', cls: 'Prop', of: 'leather', size: [7, 7, 7], kg: 0.12, hidden: true, tags: 'toy', desc: 'A red leather juggling ball, a little flat on one side. Somebody has been doing it with two ever since.', verbs: { throw: 'You throw it up and catch it. It is no use with one.', squeeze: 'It gives, and sighs, and comes slowly back.' } },
          pulley: { name: 'iron pulley', also: 'pulley, line, hemp line, rope, ropes', cls: 'Fixture', of: 'iron', size: [40, 12, 40], kg: 18, desc: 'A grooved iron wheel under the roof, with a hemp line going over it. It has been greased so often that it has gone quiet all the way through.' },
          under_boards: { name: 'boards overhead', also: 'boards, trapdoor, square of dark, crack of light, crack, cabinet, piano, pit piano, phonograph', cls: 'View', of: 'pine', size: [1200, 900, 5], kg: 6000, many: true, desc: 'The underside of the stage, a hand’s breadth over your head. You can hear everything that happens on it, and after a while you know who everybody is by their feet.' },
          lone_boot: { is: 'boots', name: 'forgotten boot', also: 'boot', many: false, size: [10, 29, 24], kg: 0.8, desc: 'One left boot, size seven, laced and tied. Nobody has ever come back for it, and nobody has ever been seen going home in the other one.' },
          bramble_bar: { name: 'spare trapeze', also: 'brambles, aerial brambles, trapeze', cls: 'Fixture', of: 'wood', size: [70, 5, 40], kg: 3, desc: 'A spare trapeze, hung on a post by its ropes. THE BRAMBLES is burned into the bar, and under it Mr. Cole has chalked NOT A CLOTHES RAIL.' },
          straw_mattress: { is: 'bed', name: 'straw mattress', also: 'mattress, bed, straw', of: 'straw', size: [180, 80, 12], kg: 9, take: false, fixedText: 'It is wedged in behind the guide frame, where it has been since the brake was new.', desc: 'A straw mattress, stood on end behind the lift. It was for people to land on, before Mr. Cole. There is a dent in the middle, and the dent has a date.' },
          tin_cup: { name: 'tin cup', also: 'cup, saucer, tea, cup of tea, tea table', cls: 'Drink', of: 'tea', size: [9, 9, 8], kg: 0.3, desc: 'A tin cup of cold tea on a ledge by the lift, with a slate over it to keep out the whitewash. Two sugars, by the look of the bottom.', taste: 'Cold, black, and sweet enough to stand up' },
          tea_chest: { name: 'tea chest', also: 'table, chest, crate', cls: 'Container', of: 'wood', size: [50, 40, 60], kg: 5, holds: 100, desc: 'A tea chest turned upside down, to be a table. It has a candlestick on it, and a cloth, if you count sacking.' },
          candlestick: { is: 'candle', name: 'candle end', also: 'candle, candlestick', kg: 0.2, desc: 'An inch of candle in an enamel stick. NO NAKED FLAME does not count down here, on account of nobody ever having come down here to say so.' },
          tackle: { name: 'set of pulley blocks', also: 'set, sets, blocks, block and tackle', cls: 'Prop', of: 'wood', size: [30, 20, 20], kg: 5, desc: 'Three wooden blocks and forty feet of cord, in a tangle so tidy that somebody must have meant it.' },
          fire_tap: { is: 'tap', name: 'fire tap', also: 'tap, red wheel', size: [15, 20, 20], kg: 4, bolted: true, fixedText: 'It is built into the wall, and so is the river, or it sounds like it.', desc: 'A brass fire tap in the wall, with a wheel painted red.', verbs: { turn: 'It turns, and somewhere behind the stone something clears its throat. You turn it back.', open: 'It turns, and somewhere behind the stone something clears its throat. You turn it back.' } },
          besom: { name: 'besom', also: 'broom', cls: 'Tool', of: 'wood', size: [30, 30, 140], kg: 1.4, desc: 'A birch broom, standing on its handle, as it ought, so that the twigs keep their shape. The floor in front of it has been swept every night for twenty-two years.' },
          hung_lamp: { is: 'lantern', name: 'hanging lamp', also: 'lamp, hung lamp', if: 'ch>=5', lit: true, take: false, fixedText: 'It is hanging where it will do some good.', desc: 'An oil lamp on a hook over the brake. Mr. Cole has trimmed it, wiped it, and stood back to look at it.' }
        }
      },

      workshop: {
        terrain: { like: 'workshop', floor: 'stone', walls: 'brick', over: 'wood' },
        owner: 'ignatius',
        things: {
          oak_bench: { is: 'workbench', name: 'long bench', also: 'bench, workbench', of: 'oak', size: [300, 75, 88], kg: 110, take: false, desc: 'Three inches of oak, with a vise at each end. There is not a mark on it that was not measured first.' },
          glue_pot: { fill: 'glue', name: 'glue pot', also: 'pot, glue, hot glue', cls: 'Container', of: 'iron', size: [16, 16, 16], kg: 2.2, holds: 1, desc: 'A pot inside a pot, with glue in one and hot water in the other. It was lit in 1890, and as far as anybody knows it has not been out since.', smell: 'horses, in the end', feel: 'too hot to argue with' },
          jemmy: { name: 'jemmy', also: 'crowbar, pry bar', cls: 'Tool', of: 'steel', size: [45, 4, 3], kg: 1.8, desc: 'A short steel jemmy, lying on the bench, with JEMMY chalked on the wood beside it, so that it should not feel out of place.' },
          cole_chair: { is: 'chair', name: 'Mr. Cole’s chair', proper: true, also: 'chair, wooden chair', take: false, fixedText: 'It has four marks on the floor to stand on, and it is standing on them.', desc: 'A wooden chair that he made himself. It does not creak. It has never been known to.' },
          wall_clock: { is: 'clock', name: 'clock among the tools', also: 'clock, wall clock', take: false, fixedText: 'It has an outline of its own to go back to, and he would notice before you had got it off the nail.', desc: 'It hangs between the tenon saws and the spokeshaves, with its shape painted behind it, like everything else.' },
          shavings: { name: 'wood shavings', also: 'shavings, sawdust, curls', cls: 'Substance', of: 'pine', size: [40, 40, 5], kg: 0.4, many: true, desc: 'A few long pale curls of pine under the vise. They will be gone by the morning. He sweeps up after himself as other men say their prayers.' },
          plank_door: { is: 'door', name: 'plank door', also: 'door', desc: 'A plank door with a latch, and on the inside of it, in blue chalk, three words: HAVE YOU LOOKED.' },
          cellar_stairs: { is: 'stairs', name: 'cellar stairs', also: 'stairs, stair, steps', desc: 'Eleven wooden stairs, going up to the prompt corner. He has marked the one that you have to miss.' },
          carpenter_pencil: { is: 'pencil', name: 'carpenter’s pencil', also: 'pencil, flat pencil', desc: 'A flat red pencil, cut square, so that it cannot roll off anything.' },
          folding_rule: { is: 'ruler', name: 'folding rule', also: 'rule, ruler, boxwood rule', size: [23, 3, 2], kg: 0.09, desc: 'A two-foot boxwood rule with brass hinges. The first three inches have been worn off by his thumb, and he allows for it.' },
          loupe: { is: 'magnifying glass', name: 'watchmaker’s loupe', also: 'loupe, lens, eyeglass', size: [3, 3, 3], kg: 0.02, desc: 'A watchmaker’s eyeglass in black horn. Screw it into your eye and everything else goes away.' },
          chalk_box: { name: 'box of blue chalk', also: 'chalk, blue chalk, box, chalks', cls: 'Prop', of: 'plaster', size: [16, 10, 4], kg: 0.5, gives: 'write', desc: 'A dozen sticks of blue chalk in sawdust. He does everything in blue. It does not show from the front.' },
          clothes_peg_lady: { name: 'little working model', also: 'model, clothes-peg lady, little lady, tiny chair', cls: 'Prop', of: 'wood', size: [18, 14, 16], kg: 0.6, tags: 'toy clockwork', desc: 'A stage the size of a brick, with a chair on it, and a lady on the chair made out of a clothes peg. There is a small brass lever at the side.',
            verbs: { push: 'You press the lever with one finger. There is a click no louder than a beetle. The chair is there, and the lady is not. You press it again, and she is.', pull: 'You press the lever with one finger. There is a click no louder than a beetle. The chair is there, and the lady is not. You press it again, and she is.', play: 'You press the lever with one finger. There is a click no louder than a beetle. The chair is there, and the lady is not. You press it again, and she is.' } },
          sandwich_tin: { is: 'tin', name: 'sandwich tin', also: 'tin, lunch tin', size: [18, 12, 7], kg: 0.3, owner: 'ignatius', desc: 'A flat tin with I.C. scratched on the lid, and its outline on the bench.' },
          cheese_sandwich: { name: 'cheese sandwich', also: 'sandwich, cheese, bread', cls: 'Food', of: 'cheese', size: [11, 11, 4], kg: 0.18, in: 'sandwich_tin', tags: 'food', desc: 'Cheese, cut to the size of the bread, or bread cut to the size of the cheese.', taste: 'Sharp, dry, and exactly square' },
          dust_cloth: { name: 'gray cloth', also: 'cloth', cls: 'Prop', of: 'canvas', size: [60, 40, 10], kg: 3, if: 'ch=0', take: false, fixedText: 'It is over the crate at the moment. It has been on and off all day.', desc: 'A gray canvas cloth, half on the crate and half off it, as if two people had been arguing over it. There is only one person here.' },
          leather_apron: { name: 'leather apron', also: 'apron', cls: 'Wearable', of: 'leather', size: [60, 5, 95], kg: 1.3, owner: 'ignatius', desc: 'A leather apron with a pocket for every tool, and every tool’s name inked over its pocket.' }
        }
      }
    },

    // ---------------------------------------------------------------- the company
    people: {
      dot: {
        role: 'the program girl', attitude: 1, likes: 'sweet toy music book game', dislikes: 'tobacco spirits ledger',
        smell: 'oranges, printer’s ink and peppermint', height: 'four feet ten, or six feet on her crate',
        self: 'Dot says that she is fourteen, that she can add up faster than Mr. Crisp, and that programs are only what she is doing until somebody lets her call the cues.',
        weather: 'Dot says that wet people buy more oranges and fewer programs. She does not know why. She has asked a good many of them.',
        knows: {
          cosmo: 'Dot says that he found a dove in her ear once, and that it was the best thing that happened in the whole of last year. He did not charge her.',
          barnaby: 'Dot says that he shouts, and then he gives you a peppermint, and that if you stand still you can sometimes get the peppermint without the shouting.',
          brill: [{ if: '!brill_met', say: 'Dot says that she has never met a sergeant, but that she has an uncle who has met several.' }, 'Dot says that he wiped his feet. She had not expected that.'],
          harriet: 'Dot says that Miss Stagg lets her stand in the corner with her on Mondays, if she does not breathe.',
          marguerite: 'Dot says that Marguerite can put her foot behind her ear, and that she gives Dot half her supper, and that it is always the bigger half.',
          ignatius: 'Dot says that he made her a crate to stand on. He did not say that it was for her. He put it down by the round window and walked off. It has got her name on the bottom, where only the floor can see it.',
          plum: 'Dot says that he is the only person who says good morning in the evening, because for him it is. She feeds the cat for him. He thinks that he does it himself.'
        },
        gift: {
          clothes_peg_lady: { say: 'Dot presses the lever eleven times. She says nothing at all. You have to ask her twice whether she is all right.', att: 20 },
          tin_soldier: { say: 'Dot looks at him for some time. She says that he has been in that tray since before she came, and that nobody is going to come for him now. She stands him on the window ledge, on guard, facing the doors.', att: 15 },
          peppermints: { say: 'Dot takes one, and gives you back the bag. She says that they are for when he has shouted, and he has not.', att: 5, keep: false },
          juggling_ball: { say: 'Dot throws it up and catches it, and then she puts it away in her tunic, next to the peas, and asks you if there are two more.', att: 12 },
          '*': { say: 'Dot says thank you, and turns it over to see how it was made.', att: 4 }
        },
        react: { thank: 'Dot goes pink, and counts something.', compliment: 'Dot says, “Don’t be a goose,” and stands up very straight.', hug: 'Dot puts up with it, and then hangs on for a second longer than you were going to.' },
        topics: {
          calling: { label: 'Calling the cues', nouns: 'calling the cues, calling, cue, cues, corner, ambition', badge: true, say: 'Dot says that it is only knowing what comes next, and saying so in time. She does it under her breath every night, at the round window. She is never more than half a second out.' },
          orange_sellers: { label: 'Oranges', nouns: 'oranges, orange, peel, basket', say: 'Dot says that the gallery eats them, the circle looks at them, and the stalls ask how much. You can tell where anybody sits by what they do to an orange.' },
          mother: { label: 'Her mother', nouns: 'mother, washing, laundry, sheets', say: 'Dot says that you can tell the whole truth about a house from its sheets. She says that her mother has never told her any of it.' },
          the_gallery: { label: 'The gallery', nouns: 'gallery, fourpence, gods', say: 'Dot says that fourpence is a lot of money if you have only got sixpence, so they listen properly. She used to be up there herself. She came down for the money.' },
          the_peas: { label: 'The jug of peas', nouns: 'peas, dried peas, jug, counting out', if: 'clue:dot_count', say: 'Dot says that beans were too big and rice got under her nails.' },
          reading: { label: 'What she is reading', nouns: 'book, reading, novel', secret: 1, deflect: 'Dot says that she does not have time to read, and moves her tray in front of something.', say: 'Dot shows you. It is a book on electricity, out of the free library, with a pea to mark the place. She says that gas is finished, and that Mr. Cole knows it, and that nobody has liked to say so in front of him.' }
        }
      },

      cosmo: {
        role: 'the card and dove man', attitude: 0, likes: 'cards game drink bird feather seed toy', dislikes: 'ledger water',
        smell: 'port, oranges and dove', height: 'six feet, and he uses all of it',
        self: 'Mr. Bellweather says that he was born in Wolverhampton, over a gas fitter’s, and that he has been doing his best about it ever since.',
        weather: 'Mr. Bellweather says that it rained when he topped the Alexandra, and that they stood in it, twice nightly, all the way round the corner. He does not know what the public is made of now.',
        knows: {
          dot: 'Mr. Bellweather says that the child has the best pair of eyes in the house, and that he has had to change two tricks on account of them.',
          barnaby: 'Mr. Bellweather says that you cannot stay angry with Crisp. He owes you money, and he comes and tells you so, every Friday, with his eyes full. It is worse than being paid.',
          brill: [{ if: '!brill_met', say: 'Mr. Bellweather says that he has nothing against policemen. They clap late, but they do clap.' }, 'Mr. Bellweather says that he has offered the sergeant a card, a dove and an alibi, and that the sergeant took the alibi. No sense of theater.'],
          harriet: 'Mr. Bellweather says that he has worked with forty stage managers and been frightened of one. She knows where his fourth dove is before the dove does.',
          marguerite: 'Mr. Bellweather says that anybody can come out of a box. It takes an artist to stand next to one.',
          ignatius: 'Mr. Bellweather says that Cole has built the finest things that other men ever took a bow for.',
          plum: 'Mr. Bellweather says that Plum has let him in at that door drunk and sober, and has only ever remarked on the sober.'
        },
        gift: {
          lost_card: { say: 'Mr. Bellweather takes the seven of hearts, turns it over, and finds the crease with his thumb without looking for it. He says that she left him in the middle of the second house on Tuesday, and he had wondered where she had got to.', att: 20 },
          port: { say: 'Mr. Bellweather reads the label, and then he smells the cork, and then he says that it is the thought. He keeps the bottle.', att: 15 },
          dove_seed: { say: 'Mr. Bellweather is very nearly moved. He says that people bring him drinks. Nobody ever thinks of the girls.', att: 18 },
          juggling_ball: { say: 'Mr. Bellweather closes his hand on it, and opens his hand, and it is not there. He says thank you.', att: 8 },
          feather: { say: 'Mr. Bellweather says that it is one of Octavia’s, and puts it in his buttonhole.', att: 8 },
          '*': { say: 'Mr. Bellweather makes it disappear. It seems to be his way of saying thank you.', att: 3 }
        },
        react: { thank: 'Mr. Bellweather waves a hand, and there is a paper rose in it.', compliment: 'Mr. Bellweather bows. It begins at the neck, and goes on for some time.', laugh: 'Mr. Bellweather waits for you to finish, with his head on one side, like a man listening for the end of the applause.' },
        topics: {
          alexandra: { label: 'The Alexandra', nouns: 'alexandra, 1904, topping the bill, era, photograph', badge: true, say: 'Mr. Bellweather says two weeks, in 1904, in letters as long as your arm. He still has the page out of the Era. It has been folded so often that in the photograph he comes apart at the knees.' },
          voice_port: { label: 'Port', nouns: 'port, drink, drinking, hare', say: 'Mr. Bellweather says that he drinks it for his voice. You point out that he hardly uses his voice. He says that it must be working.' },
          card_tricks: { label: 'Cards', nouns: 'cards, card tricks, sleight of hand, pack', say: 'Mr. Bellweather says that the whole of the art is in the other hand. He looks at your left hand as he says it, so you look at it too, and when you look up again he is holding your pencil.' },
          the_brother: { label: 'Who taught him', nouns: 'brother, taught, learned, first trick, boyhood, wolverhampton', secret: 1, deflect: 'Mr. Bellweather says that he was born knowing it.', say: 'Mr. Bellweather says that his brother taught him, with a trouser button, in the bed that they shared. His brother stayed in the gas fitting. He says that of the two of them, the better pair of hands is in Dudley, mending somebody’s meter.' },
          the_biter: { label: 'The one that bites', nouns: 'bites, biting dove, understudy, thumb', say: 'Mr. Bellweather shows you his thumb. He says that she has the makings of a critic.' }
        }
      },

      barnaby: {
        role: 'the owner and manager', attitude: 0, likes: 'keepsake picture sweet hat', dislikes: 'paper ledger envelope card',
        smell: 'cigars, vinegar and worry', height: 'broader than he is tall, or he looks it, sitting down',
        self: 'Mr. Crisp says that he was in corsets before this, in a wholesale way. He says that it is much the same business. You promise the public a shape.',
        weather: 'Mr. Crisp says that it is coming through over Row M, and that he has had the bucket painted to match.',
        knows: {
          dot: 'Mr. Crisp says that the girl is worth three of anybody else, and costs him four shillings a week, and that he is ashamed of the four shillings.',
          cosmo: 'Mr. Crisp says that Bellweather has been leaving him since 1909, and that so far he has got as far as the Hare.',
          brill: [{ if: '!brill_met', say: 'Mr. Crisp says that he has sent for a policeman, and that he hopes it will be one who likes the theater.' }, 'Mr. Crisp says that the sergeant has called him “sir” eleven times, and that it has not once sounded like a compliment.'],
          harriet: 'Mr. Crisp says that if Miss Stagg went, the building would stay up for about a day and a half, out of habit.',
          marguerite: 'Mr. Crisp says that she is a good girl, and never late, and has never asked him for anything. He stops there, and looks at his hands.',
          ignatius: 'Mr. Crisp says that Cole has not asked him for a raise since the Jubilee, and that it has begun to prey on his mind.',
          plum: 'Mr. Crisp says that Plum came with the door. He has never quite liked to ask which of the two he is paying.'
        },
        gift: {
          first_program: { say: 'Mr. Crisp holds it by the edges. He says that there were eleven hundred in that night, standing on one another, and that the champagne was real. He reads it all the way down, moving his lips, and puts it in his inside pocket, on the side where other men keep money.', att: 25 },
          cole_cap: { say: 'Mr. Crisp looks into the crown of it, as if there might be a rabbit. He says that he gave up hats. He says that it is Cole’s. He tries it on, though, when he thinks that you have turned round.', att: 6, keep: false },
          humbugs: { say: 'Mr. Crisp says that he ought not to, and takes two, and gives you back the bag as if it had been a kindness on his part.', att: 8, keep: false },
          '*': { say: 'Mr. Crisp says that you should not have, and puts it on the pile, and then takes it off the pile again, on account of what the pile is.', att: 3 }
        },
        react: { thank: 'Mr. Crisp looks behind him, to see who it is that you are thanking.', compliment: 'Mr. Crisp says that you are very good, and does up a button that was done up.' },
        topics: {
          the_hat: { label: 'Why he has no hat', nouns: 'hat, hats, bald, bare head, hat stand', badge: true, say: 'Mr. Crisp says that he used to be known for his hats. He pawned the last one three years ago, to pay a contortionist. He says that it was the right thing to do, and that his head has been cold ever since.' },
          the_fish: { label: 'The sweepstake', nouns: 'sweepstake, fish, supper, second saturday, weighing', say: 'Mr. Crisp says that whoever has put on most since the last time buys the fish, and that he has bought it for two years running. You would expect a man to get thinner with worry. It is not so.' },
          the_offer: { label: 'The Syndicate', nouns: 'syndicate, offer, selling, pull it down, offices', if: 'clue:bills', secret: 1, deflect: 'Mr. Crisp says that it was only a letter, and that people write letters.', say: 'Mr. Crisp says that they want the ground. They would put up offices, with a marigold carved over the door, out of respect. He has the paper, and he has the pen, and every week he thinks that he will just see Saturday out.' },
          the_benefit: { label: 'The Dancing Dollies’ benefit', nouns: 'benefit, dollies, dancing dollies, charity', say: 'Mr. Crisp says that he gave them a benefit when their season fell through, and wept all through it, and that it rained, and he lost eleven pounds. He would do it again tomorrow. He says that that is what is the matter with him.' },
          corsets: { label: 'Corsets', nouns: 'corsets, corset, before this, trade', say: 'Mr. Crisp says that nobody ever stood up and cheered for a corset. That was all it was. He went to a first night, with a customer, in 1888, and he could not go back.' }
        }
      },

      brill: {
        role: 'the sergeant from D Division', attitude: 0, likes: 'food tea tool', dislikes: 'spirits gold silver',
        smell: 'wet serge, carbolic and tallow', height: 'five feet nine, and most of it boots',
        self: 'The sergeant says nineteen years in D Division. He says that it is very like the stage. You stand about in the wet, in a hat, waiting for somebody to come out.',
        weather: 'The sergeant says that it was raining at the tallow warehouse, too, and that he had been glad of it there.',
        knows: {
          dot: 'The sergeant says that he has had bishops in the witness box who were not as good as that girl.',
          cosmo: 'The sergeant says that Mr. Bellweather gave him a great deal of evidence, and that nearly all of it was about 1904.',
          barnaby: 'The sergeant says that Mr. Crisp has told him the truth four times, and that each time it has been a bit bigger.',
          harriet: 'The sergeant says that Miss Stagg had the gas up, the names written out, and a chair put for him, before he had his cape off.',
          marguerite: 'The sergeant says that the young lady is frightened, and that so would he be, in spangles, at this time of night.',
          ignatius: 'The sergeant says that Mr. Cole answered every question that he was asked, and mentioned every one that he was not.',
          plum: 'The sergeant says that he would sooner have that man’s book than a drawer full of fingerprints.'
        },
        gift: {
          seed_cake: { say: 'The sergeant says that he is not allowed to accept anything while on duty, and eats it standing up, facing the wall.', att: 14 },
          cheese_sandwich: { say: 'The sergeant says that he is not allowed to accept anything while on duty. He asks you what is in it. He says that he had better make sure.', att: 12 },
          arrowroot: { say: 'The sergeant takes one, and puts one in his helmet for the constable.', att: 10 },
          '*': { say: 'The sergeant turns it over, asks you where you found it, and gives it back with great courtesy.', att: 0, keep: false }
        },
        react: { thank: 'The sergeant says that it is no trouble, and writes down the time.', compliment: 'The sergeant says that people generally say that just before he asks them something.' },
        topics: {
          his_notebook: { label: 'His notebook', nouns: 'notebook, writing it down, notes, pencil', badge: true, say: 'The sergeant says that he writes down everything, and then crosses out whatever he was hoping. What is left is generally about a page.' },
          the_stairs: { label: 'The woman on the gallery stairs', nouns: 'gallery stairs, woman, fell, pushed, 1903', say: 'The sergeant says that she would not say who had pushed her. She asked him how the songs had gone. He sang her a bit of one, on the stretcher. He would be obliged if you did not repeat that.' },
          the_inspector: { label: 'The inspector', nouns: 'inspector, eight oclock, superior', say: 'The sergeant says that the inspector will be here at eight with a clean collar on, and that it would be a kindness to everybody to have something to tell him.' },
          the_tallow: { label: 'The tallow warehouse', nouns: 'tallow, warehouse, other case, earlier tonight', say: 'The sergeant says that a tallow warehouse burns for a good long time, and that he does not expect to fancy chips before the spring.' },
          mrs_brill: { label: 'Mrs. Brill', nouns: 'wife, mrs brill, home, family, saturdays', secret: 1, deflect: 'The sergeant says that he is asking the questions.', say: 'The sergeant says that he had two tickets for this very show, last winter, and that he was called out to a horse in the canal. Mrs. Brill came by herself. She has never told him how the man got out. She says that he can pay, like anybody else.' }
        }
      },

      harriet: {
        role: 'the stage manager', attitude: 0, likes: 'cloth silk book tool string keepsake', dislikes: 'spirits tobacco',
        smell: 'lavender water and pencil', height: 'about your own height, and straighter',
        self: 'Miss Stagg says that she is the person who says “go.” She says that it is surprising how few people want to be.',
        weather: 'Miss Stagg says that the roof leaks on Row M in a north wind and on the trombone in a south, and that she has moved the trombone.',
        knows: {
          dot: 'Miss Stagg says that Dot will be better at it than she is, and that it would be as well if nobody told her so before she is sixteen.',
          cosmo: 'Miss Stagg says that Mr. Bellweather is never late, seldom sober, and never wrong about a card.',
          barnaby: 'Miss Stagg says that Mr. Crisp has a kind heart and no head for figures, and that the two together are expensive.',
          brill: 'Miss Stagg says that the sergeant has a great deal to get through, and that people should let him.',
          marguerite: 'Miss Stagg says that Marguerite is cold, and that somebody ought to see that she has a proper coat.',
          ignatius: 'Miss Stagg says that if Mr. Cole tells you that a thing is ready, you may stand on it.',
          plum: 'Miss Stagg says that Mr. Plum has not missed a night since she came. She sends him down a slice of cake on Saturdays. She irons the napkin.'
        },
        gift: {
          string_ball: { say: 'Miss Stagg says that somebody has gone to a great deal of trouble not to waste anything. She undoes one of the knots, looks at it, and does it up again better.', att: 14 },
          tape_measure: { say: 'Miss Stagg measures the desk with it, to see whether it is honest, and nods, and hangs it round her neck.', att: 10 },
          oranges: { say: 'Miss Stagg thanks you, and takes the peel off in one piece, and gives half of the orange to whoever is nearest.', att: 8 },
          '*': { say: 'Miss Stagg thanks you, finds a place for it, and puts it there. It looks at once as if it had never been anywhere else.', att: 4 }
        },
        react: { thank: 'Miss Stagg says that it is no trouble.', compliment: 'Miss Stagg says that you are kind, and looks round to see whether anything wants straightening.', hug: 'Miss Stagg allows it, for about as long as it takes to count three.' },
        topics: {
          mending: { label: 'Mending', nouns: 'mending, sewing, darning, silk, thread, green silk', badge: true, say: 'Miss Stagg says that most things can be mended, if you do them the same night. She says that green shows less than you would think.' },
          going_up: { label: 'What a stage manager does', nouns: 'job, work, stage management, calling, go', say: 'Miss Stagg says that everybody on a stage is waiting for somebody to say “now.” It is only that. The difficulty is in knowing when it is now.' },
          baking: { label: 'Seed cake', nouns: 'cake, seed cake, caraway, baking', say: 'Miss Stagg says half a pound of everything and a spoonful of caraway, and that you must not open the oven to look.' },
          ireland: { label: 'The burn in the lampshade', nouns: 'lamp, lampshade, burn, ireland, green lamp', say: 'Miss Stagg says that an Irish tenor leaned on it. He always maintained that it was deliberate.' },
          luck: { label: 'Superstitions', nouns: 'superstition, superstitions, luck, whistling, macbeth, horseshoe', say: 'Miss Stagg says that she does not believe in any of them, and that she would be obliged if you did not whistle.' }
        }
      },

      marguerite: {
        role: 'the girl in the act', attitude: 0, likes: 'warm wool cloth flower sweet fruit pretty', dislikes: 'water iron',
        smell: 'violet cachous and cold cream', height: 'an inch shorter than her shoes',
        self: 'Marguerite says that on the bill she is from Paris, and in Mr. Plum’s book she is from Bradford, and that he pronounces them both the same.',
        weather: 'Marguerite says that she does not care for the noise that it makes in the gutters.',
        knows: {
          dot: 'Marguerite says that Dot is the only one who asks how a thing is done, and then does not tell anybody.',
          cosmo: 'Marguerite says that Mr. Bellweather always holds the door for her, and that now and then there is a dove behind it.',
          barnaby: 'Marguerite says that Mr. Crisp calls her “my dear” because he cannot spell her, and that he went scarlet when she found out.',
          brill: [{ if: '!brill_met', say: 'Marguerite says that she has never spoken to a policeman. She asks you whether they shout.' }, 'Marguerite says that he has big hands and a quiet voice, and that he asked if she was warm enough before he asked her anything else.'],
          harriet: 'Marguerite says that this is Miss Stagg’s shawl. Nobody made anything of it. It was on the back of the chair, that was all, with her name pinned to it.',
          ignatius: 'Marguerite says that there is a rough place on the stage, and that Mr. Cole puts a bit of oilcloth down over it for her, every night, and takes it up after. He thinks that she has not noticed.',
          plum: 'Marguerite says that Mr. Plum calls her “duck,” and that it is the only name she has here that she did not have to practice.'
        },
        gift: {
          seed_cake: { say: 'Marguerite says that she could not possibly. Then she does, the whole of it, with her back to you, and folds up the napkin.', att: 20 },
          cheese_sandwich: { say: 'Marguerite looks at it as if it might be a trick. She eats it in eleven bites. You think that she had been counting on not having any supper.', att: 16 },
          oranges: { say: 'Marguerite holds one in both hands for a while, for the smell, and puts it by for later.', att: 10 },
          bouquet: { say: 'Marguerite reads the card, and very nearly laughs.', att: 4, keep: false },
          wax_bouquet: { say: 'Marguerite says that she has carried that for three years, and that this is the first time anybody has given it to her.', att: 12 },
          '*': { say: 'Marguerite says thank you as if there might be a catch in it, and looks for the catch, and there is not one.', att: 5 }
        },
        react: { thank: 'Marguerite smiles the one from the act, and then the other one.', hug: 'Marguerite stands quite stiff, and then does not.', compliment: 'Marguerite looks at the floor, to see whether it was meant for the floor.' },
        topics: {
          smiling: { label: 'Smiling', nouns: 'smile, smiling, spangles, face, act', badge: true, say: 'Marguerite says that you do it with the back teeth. If you do it with the front ones, they can see from the gallery that you are counting.' },
          the_splits: { label: 'The splits', nouns: 'splits, dancing, chorus, training', say: 'Marguerite says that it only hurts for the first year. Then one day your legs forget to mind, and you cannot remember what the fuss was about.' },
          the_letter: { label: 'The letter from Scarborough', nouns: 'scarborough, letter, other work', if: 'clue:marguerite_fear', say: 'Marguerite says that she wrote to five theaters. That was the kind one. It said that they were sorry.' },
          the_canal: { label: 'Water', nouns: 'water, canal, swimming, sea, seaside', if: 'clue:marguerite_fear', secret: 1, deflect: 'Marguerite says that she does not care for the seaside, and asks you whether it is still raining.', say: 'Marguerite says that when she was six she went into the canal after a hoop, and that a man got her out by the hair. She says that people always ask what it was like. It was quiet. That was what she did not like about it.' },
          pretending: { label: 'What she would rather do', nouns: 'wish, rather, dream, hope, shop', secret: 1, deflect: 'Marguerite says that she has not thought about it, much too quickly.', say: 'Marguerite says a hat shop. A small one, with a bell on the door. You would hear people before you saw them, and they would all have come in on purpose.' }
        }
      },

      ignatius: {
        role: 'the machinist', attitude: 0, likes: 'tool wood brass iron cake game', dislikes: 'paper whistle music',
        smell: 'linseed oil, hemp and chalk', height: 'not as tall as he was before he stooped, and he has worked out by how much',
        self: 'Mr. Cole says that he makes things. He thinks about it. He says that that is about it.',
        weather: 'Mr. Cole says that hemp shortens in the wet, and that he has let out twenty lines by an inch and a half. That is the weather, as far as he is concerned.',
        knows: {
          dot: 'Mr. Cole says that she handed him the right spanner once without being asked. It was in March. He has thought about it since.',
          cosmo: 'Mr. Cole says that there is a dove in his grid. He does not say whose. He looks at you until you have understood.',
          barnaby: 'Mr. Cole says that Mr. Crisp has been told. He does not say what about. It appears to be everything.',
          brill: [{ if: '!brill_met', say: 'Mr. Cole says that he has nothing to say to a policeman, and that the policeman will be welcome to it.' }, 'Mr. Cole says that the sergeant asked him to explain the lift, and then listened. He says that it put him right off his stroke.'],
          harriet: 'Mr. Cole says that she puts things back.',
          marguerite: 'Mr. Cole says that she says thank you to the lift. He says that it runs better for her. He would not say so to anybody but you.',
          plum: 'Mr. Cole says that Plum cheats at dominoes. He says it without heat. He says that it is how you can tell he is awake.'
        },
        gift: {
          seed_cake: { say: 'Mr. Cole cuts it exactly in half with his rule, and looks for the smaller half to keep for himself, and there is not one.', att: 16 },
          iron_dog: { say: 'Mr. Cole says that it is off the third brace, and goes and puts it back. He comes all the way down again to thank you.', att: 14 },
          oilcan: { say: 'Mr. Cole takes the oilcan, feels the weight of it, and works out how much you have used.', att: 4 },
          dominoes: { say: 'Mr. Cole counts them. He says that there are twenty-eight, as if that were a surprise.', att: 6, keep: false },
          '*': { say: 'Mr. Cole turns it over, and looks along the wall for a shape that it would fit. There is not one. He says thank you, and you can see him deciding to paint one.', att: 5 }
        },
        react: { thank: 'Mr. Cole feels behind his ear, to see whether the chalk is still there.', compliment: 'Mr. Cole says that it is only oak.', listen: 'Mr. Cole turns his good side to you, and waits.' },
        topics: {
          his_ear: { label: 'His left ear', nouns: 'ear, deaf, sandbag, 1897, hearing', badge: true, say: 'Mr. Cole brings his other side round and asks you to say it again. He says that it was a sandbag, in 1897. It took a chip out of the angel on its way past. He says that the angel had the worst of it.' },
          the_chalk: { label: 'Blue chalk', nouns: 'chalk, blue chalk, blue', say: 'Mr. Cole says that white shows from the front, and red looks like an accident. That leaves blue.' },
          the_outlines: { label: 'The painted shapes', nouns: 'outlines, shapes, painted shapes, tool wall, tools', say: 'Mr. Cole says that a tool that has not got a place is only being lost slowly.' },
          coffins: { label: 'Who taught him', nouns: 'taught, apprentice, learned, trade, deptford', say: 'Mr. Cole says a coffin maker, in Deptford. He says that it is a good training. Nobody ever brings one back, so you have to be hard on yourself.' },
          two_sugars: { label: 'Two sugars', nouns: 'sugar, sugars, tea, cup', say: 'Mr. Cole says that it is two. He has been told that it is one. It is two.' },
          at_night: { label: 'How he sleeps', nouns: 'sleep, sleeping, nights, three in the morning', secret: 1, deflect: 'Mr. Cole says that he sleeps.', say: 'Mr. Cole says that he gets up, most nights, at about three, and comes in and looks at things. He looks at each one until he is sure of it. Then he looks at it again.' }
        }
      },

      plum: {
        role: 'the stage doorkeeper', attitude: 1, likes: 'sweet food toy keepsake wool game', dislikes: 'spirits iron',
        smell: 'kerosene, cat and strong tea', height: 'exactly as tall as his hatch',
        self: 'Mr. Plum says that he is seventy, or near it, and that he has seen everybody come in at that door, and most of them go out.',
        weather: 'Mr. Plum says that it is lovely weather for you, duck.',
        knows: {
          dot: 'Mr. Plum says that he remembers her being carried in here in a washing basket, along with the sheets. She was about the size of a loaf.',
          cosmo: 'Mr. Plum says that Mr. Bellweather is a gentleman. He has had four pounds off Mr. Plum, one way and another, since 1903, and every single time he has asked after the cat first.',
          barnaby: 'Mr. Plum says that the governor had hair when he came, duck, and a hat to put on it.',
          brill: [{ if: '!brill_met', say: 'Mr. Plum says that a policeman has to sign in like anybody else.' }, 'Mr. Plum says that the sergeant signed the book. In full, with the time. Mr. Plum has come right round to the police.'],
          harriet: 'Mr. Plum says that Miss Stagg sends him down a slice of her cake every Saturday, in a napkin, and that he has never known which he likes better, the cake or the napkin.',
          marguerite: 'Mr. Plum says that she comes in with her head down and goes out with her head down, and that somebody ought to tell that girl what she looks like in between.',
          ignatius: 'Mr. Plum says that Mr. Cole has been working up to telling him something since about 1891, and that there is no hurry.'
        },
        gift: {
          seed_cake: { say: 'Mr. Plum says that he has had his slice, duck, and has another, so as not to hurt its feelings.', att: 14 },
          tin_soldier: { say: 'Mr. Plum stands him on the hatch, next to the book, and tells him that he will have to sign in.', att: 14 },
          humbugs: { say: 'Mr. Plum says “Ooh,” and gives one to the cat. The cat gives it back.', att: 10 },
          bag_scarf: { say: 'Mr. Plum says that that is Miss Marguerite’s, duck, and hangs it on a nail with her name on.', att: 4 },
          '*': { say: 'Mr. Plum says “Ooh,” and writes it down in the book, under Parcels, with the time.', att: 5 }
        },
        react: { thank: 'Mr. Plum says not to mention it, duck, and mentions it to the cat.', compliment: 'Mr. Plum says “Get along,” and goes along himself, a little way, in his slippers, and comes back.', hug: 'Mr. Plum is very like a cushion.' },
        topics: {
          slippers: { label: 'His slippers', nouns: 'slippers, carpet slippers, feet, shoes', badge: true, say: 'Mr. Plum says that he has not had a shoe on since the old King’s funeral, duck, and that he slipped them off for the second half of that.' },
          duck_handle: { label: 'The green umbrella', nouns: 'umbrella, green umbrella, duck’s head', say: 'Mr. Plum says that it was left here in 1899, and that somebody will be back for it. On wet nights he takes it home with him, and he brings it in again in the morning, so that it will be here.' },
          johnnies: { label: 'Gentlemen with flowers', nouns: 'johnnies, gentlemen, flowers, admirers, callers', say: 'Mr. Plum says that they come to the door with flowers, duck, and he tells them that she has gone, and they give him the flowers. His rooms are a picture in the summer.' },
          tea_making: { label: 'How he makes tea', nouns: 'tea, kettle, stove, soot', say: 'Mr. Plum says that the secret is in the soot. A clean kettle makes a nervous cup of tea.' },
          before: { label: 'What he did before', nouns: 'before, young, sailor, soldier, past', secret: 1, deflect: 'Mr. Plum says that he has always been here, duck, and looks at you to see if you will leave it at that.', say: 'Mr. Plum says that he was on the halls himself, one season, as the back legs of a horse. He says that he had a very good front legs, by the name of Percy, and that when Percy went he did not care to break in another.' }
        }
      }
    },

    // how each of them talks: over things borrowed, dropped, swapped and asked for
    traits: {
      dot: { hobbies: 'counting; standing where she is not supposed to', vices: 'dried peas', favorites: 'sweet toy book', notice: 0.9, theft: 'laughs', generous: 1,
        say: { heavy: ['Bend your knees. That’s what the Brambles say, and look at them.', 'You want Mr. Cole for that.'], careful: ['Mind! That’s got to last till Christmas.', 'Don’t drop it. I’ll only have to write a tag for it.'], fav: 'Oh, I like that. I’ve always liked that one.', mine: ['That’s mine, that is.', 'Oi. That’s mine.'], kin: ['You’d better put that back. They notice.', 'That isn’t yours, and it isn’t lost, either.'],
          host: ['That lives there.', 'If you move it I’ll have to count everything again.'], lend: ['Go on, then. I’ll put you down for it.', 'Bring it back, or it’s lost property.'], laugh: 'I saw that. Do it again.', look: ['What’s that? Can I hold it?', 'Ooh. Where’d you get that?'], talk: ['Go on. I’m listening. I can count at the same time.', 'All right, but quick, I’ve got the doors.'], joke: ['That’s older than the building.', 'Ha! I’m telling Mr. Plum that one.'],
          flatter: 'Don’t be a goose.', wise: ['I’m fourteen. I’m not daft.', 'You’re up to something. I don’t mind. What is it?'], yes: ['All right.', 'You can have it.'], no: ['No. Sorry.', 'Can’t. I’d catch it.'], notMine: 'It’s not mine to give you.', any: 'You can have any of that. It’s only sweepings.', never: 'No. Not that.', deal: ['Done. Shake.', 'All right, that’s fair.'], noDeal: ['You must think I came up the river on a biscuit.', 'No fear.'],
          free: 'You don’t have to swap. Just have it.', more: ['And the rest.', 'It’s not enough, is it? Be honest.'], cant: 'I can’t take that. What would my mother say?', dunno: 'I don’t know. I could find out.', nobody: 'It’s nobody’s. I wrote a tag for it and nobody came.', mineIs: 'That’s mine.', why: 'Why?' } },

      cosmo: { hobbies: 'cards; being asked', vices: 'port', favorites: 'cards bird drink', notice: 0.9, theft: 'laughs', generous: 1,
        say: { heavy: ['Never lift anything that can be made to vanish, dear heart.', 'I should help, but I have to think of the hands.'], careful: ['Gently, dear heart. It might be loaded.', 'By the edges. Always by the edges.'], fav: 'Ah. Now, that has something. I could do four minutes with that.', mine: ['That is mine, dear heart, and you did it very badly.', 'My own property, I think. I felt it go.'], kin: ['I should put that back. I say so as an expert.', 'Somebody will miss that. They always miss the wrong thing first.'],
          host: ['Leave it there. I have a use for it in the second half.', 'Not that one. It is holding something up.'], lend: ['Take it. If it comes back as something else, I shall quite understand.', 'By all means. It has only two settings.'], laugh: 'Oh, clumsy. But what nerve! Do it again, and look at my face this time.', look: ['Hold it up. No, higher. Now look away from it.', 'What have we here? Nothing up your sleeve?'], talk: ['Pull up a seat. Any seat. Not that one.', 'Dear heart, I thought that nobody would ever ask.'], joke: ['I was there when they buried that one.', 'I shall steal it, of course.'],
          flatter: 'Go on. I shall tell you when to stop.', wise: ['Misdirection, dear heart, is my living.', 'You looked at the thing you wanted. Never look at the thing you want.'], yes: ['With my compliments.', 'It is yours. It was in your pocket already. Look.'], no: ['I regret it extremely.', 'No, dear heart. One must keep something back for the encore.'], notMine: 'Alas, it is not mine. Very little is.', any: 'Help yourself. I never saw a thing.', never: 'No. That goes in the box with me.',
          deal: ['Done, and shake hands on it. Now count your fingers.', 'Handsome. Done.'], noDeal: ['I have been robbed by experts, dear heart.', 'You flatter it.'], free: 'Between artists? Put it away.', more: ['A little more, to dress it.', 'And what goes with it?'], cant: 'I could not. Well. No. I could not.', dunno: 'I have not the faintest idea, and I have been told that I hide it well.', nobody: 'It belongs to nobody, like all the best material.', mineIs: 'Mine, dear heart. Every shabby inch.', why: 'Why do you ask? I like to know my cue.' } },

      barnaby: { hobbies: 'the theater', vices: 'the theater', favorites: 'keepsake picture', notice: 0.5, theft: 'minds', generous: 2,
        say: { heavy: ['Let somebody help you with that. I’m not insured.', 'Mind your back! I’ve had to pay for backs.'], careful: ['Careful! That’s the only one we’ve got.', 'Gently, gently. It’s older than the lease.'], fav: 'Oh, now, that takes me back.', mine: ['I say! That’s mine.', 'I think you’ll find that that’s mine. There isn’t much that is.'], kin: ['That belongs to one of the company.', 'I should put that back, if I were you. They’ve little enough.'],
          host: ['I’d sooner that stayed where it was, just for now.', 'Leave that. I know it’s a mess. I know where the mess is.'], lend: ['Borrow it, borrow it. Everybody else has.', 'Of course you may. What’s mine is the bank’s.'], laugh: 'Oh! Ha. Yes. Very good. Where is it, though?', look: ['What’s that? It isn’t a bill?', 'Is that ours? Is it paid for?'], talk: ['Sit down, sit down. Not on that.', 'I can give you five minutes. I can give you all night, if it comes to that.'], joke: ['Ha! We could use that. Can you do it in tights?', 'I had that one in here in ’94. It lost money.'],
          flatter: 'You’re very good. You don’t have to be. I’m afraid I can’t put your wages up.', wise: ['I may be a fool, but I’ve been one for a long time.', 'Now, now.'], yes: ['Take it. Take it.', 'My dear, with pleasure.'], no: ['I can’t. I wish I could.', 'Not that. I’m so sorry.'], notMine: 'I’d give it you, but it isn’t mine. Nor’s the chair.', any: 'Nobody will mind. I certainly shan’t.', never: 'No. No, not that one. Not if they come with a van.',
          deal: ['Done! And I’ve had the best of it, I’m ashamed to say.', 'That’s very fair. That’s more than fair.'], noDeal: ['I can’t, you know. I really can’t.', 'It wouldn’t be right. I mean that it wouldn’t be right for me.'], free: 'No, no, put it away. I couldn’t take anything off you.', more: ['Could you stretch to a little more? No, forget that I asked.', 'It’s just a shade light.'], cant: 'I couldn’t accept it. I’d only have to sell it.', dunno: 'I don’t know. I ought to. It’s my theater.', nobody: 'I don’t believe it’s anybody’s. I don’t believe it’s even on the insurance.', mineIs: 'That’s mine. For the present.', why: 'Why, what have you heard?' } },

      brill: { hobbies: 'crossing things out', vices: 'chips', favorites: 'food tea', notice: 1, theft: 'fierce', generous: 0,
        say: { heavy: ['I’d leave that where it is, for more reasons than one.', 'You’ll do yourself a mischief.'], careful: ['Steady. That might be evidence.', 'By the edges, if you’ve got to touch it.'], fav: 'My old dad had one of those.', mine: ['That’s mine, and I’ve got the number of it.', 'I’ll have that back. Thank you.'], kin: ['That’s somebody’s property, that is.', 'I’m going to look out of the door, and when I turn round that’ll be back where it was.'],
          host: ['Leave that where it is, please.', 'Nothing walks out of here tonight. That includes that.'], lend: ['I’ll want it back, and I’ll want to know where it’s been.', 'You can have the loan of it.'], laugh: 'I saw that. I’m choosing not to have.', look: ['What have you got there?', 'And where did you come by that?'], talk: ['Go on. I’ve got till eight o’clock.', 'I’m listening. I do it for a living.'], joke: ['I’ll put that in the report.', 'Very good. You were saying.'],
          flatter: 'I’ve been told that by a man who was halfway out of a window.', wise: ['I’ve got four boys at home. Try again.', 'I’ve been distracted by professionals.'], yes: ['Go on, then.', 'I don’t see why not.'], no: ['No.', 'I’d sooner you didn’t.'], notMine: 'It’s not mine to give away.', any: 'No concern of the police.', never: 'Not that. I signed for it.', deal: ['Fair enough.', 'Done. I’ll make a note of it.'], noDeal: ['I don’t think so.', 'That’d look very odd in court.'],
          free: 'I can’t take anything for it. Just have it.', more: ['It’s a bit light, that.', 'What else?'], cant: 'I’m not allowed to. It’s kindly meant, I can see that.', dunno: 'I don’t know. I will by eight.', nobody: 'Nobody’s claimed it.', mineIs: 'That’s mine.', why: 'And why would you want to know that?' } },

      harriet: { hobbies: 'mending', vices: 'staying late', favorites: 'silk cloth tool book', notice: 1, theft: 'minds', generous: 2,
        say: { heavy: ['Two people for that, please.', 'Put it down, and I will find you a trolley.'], careful: ['Both hands, please.', 'Slowly. There is no hurry about it at all.'], fav: 'I have always been fond of that. It does what it was made for.', mine: ['That is mine. You may borrow it, if you ask.', 'I think that you have my property there.'], kin: ['That belongs to one of the company. They will want it on Monday.', 'Put that back, please. In the same place, if you would.'],
          host: ['That has a mark on the shelf that it stands on.', 'I shall want that at the half. Leave it, please.'], lend: ['Of course. Bring it back when you have done.', 'Take it. I have written it down.'], laugh: 'I saw that. I shall say that I did not.', look: ['Let me see. Hold it to the light.', 'Where did that come from?'], talk: ['Yes. I can listen and do this.', 'Go on.'], joke: ['Yes. That is quite funny.', 'You had better not tell that to the band.'],
          flatter: 'That is kind of you. Is there something that you want mending?', wise: ['I have had twenty-two acrobats in here at once. I do notice.', 'I can see you, you know.'], yes: ['Yes. Have it.', 'You are welcome to it.'], no: ['No. I am sorry.', 'I would rather keep that.'], notMine: 'It is not mine, or you should have it.', any: 'That is nobody’s trouble.', never: 'No. That stays with me.', deal: ['That seems fair.', 'Very well.'], noDeal: ['I do not think so. Thank you.', 'No. You would be the loser by it.'],
          free: 'You do not need to give me anything for it.', more: ['It does not quite balance.', 'A little more, I think.'], cant: 'I cannot take that from you. You will want it.', dunno: 'I do not know. I do not often have to say so.', nobody: 'It is nobody’s. I should give it a home.', mineIs: 'That is mine.', why: 'Why do you ask?' } },

      marguerite: { hobbies: 'the splits', vices: 'saying that she is not hungry', favorites: 'warm flower sweet', notice: 0.6, theft: 'laughs', generous: 1,
        say: { heavy: ['Oh, do be careful. Shall I take an end?', 'That looks heavier than me.'], careful: ['Mind. It might be sharp.', 'Oh, don’t drop it.'], fav: 'That’s pretty. I’ve always thought that was pretty.', mine: ['I think that’s mine. It doesn’t matter.', 'That’s mine. Sorry.'], kin: ['That’s somebody’s. They’d be upset.', 'Won’t they miss it?'],
          host: ['I think that’s meant to stay there.', 'I shouldn’t move it, if I were you. He always knew.'], lend: ['Of course. I wasn’t using it.', 'Do. I don’t mind if you’re a long time.'], laugh: 'Oh! I didn’t see a thing.', look: ['Is that yours? It’s nice.', 'What is it?'], talk: ['Me? What about?', 'All right. If you want to.'], joke: ['Oh, that’s awful. Tell me another.', 'I’m laughing. This is how I do it.'],
          flatter: 'You don’t have to say that.', wise: ['I stand next to a magician every night. I do know when I’m being made to look at the wrong thing.', 'You’ve got somebody’s sleeve in your voice.'], yes: ['Have it. Please.', 'Yes, all right.'], no: ['I’d rather not. Is that all right?', 'No. Sorry.'], notMine: 'It’s not mine. None of it’s mine, really.', any: 'Nobody’ll mind.', never: 'Not that. I need it.', deal: ['All right. Thank you.', 'That’s fair, isn’t it?'], noDeal: ['I don’t think I’d better.', 'No, thank you.'],
          free: 'You don’t have to give me anything.', more: ['Is that all? I don’t mean to be rude.', 'Could there be a bit more?'], cant: 'Oh, I couldn’t. It’s too much.', dunno: 'I don’t know. Nobody tells me.', nobody: 'It’s nobody’s, I don’t think. Poor thing.', mineIs: 'That’s mine.', why: 'Why? Have I done something?' } },

      ignatius: { hobbies: 'putting things back', vices: 'the second sugar', favorites: 'tool brass wood', notice: 0.95, theft: 'fierce', generous: 0,
        say: { heavy: ['Legs. Not back.', 'What’s it weigh? No. Guess first.'], careful: ['Not by that end.', 'Don’t bang it.'], fav: 'That’s been made properly.', mine: ['Mine.', 'That’s got a place. It isn’t your hand.'], kin: ['Not yours.', 'Put it back.'], host: ['Leave it.', 'There’s an outline waiting for that.'], lend: ['Clean it after.', 'Back where it was. Exactly where it was.'], laugh: 'Hm.', look: ['What’s that off?', 'Give it here.'], talk: ['Other side. That one doesn’t work.', 'Go on.'], joke: ['Hm.', 'I heard you. I heard you with the bad one.'],
          flatter: 'It’s only oak.', wise: ['I’m deaf. I’m not blind.', 'I can see your other hand.'], yes: ['Take it.', 'Aye.'], no: ['No.', 'Using it.'], notMine: 'Not mine.', any: 'Doesn’t matter.', never: 'No. Not that.', deal: ['Aye. Done.', 'That’s level.'], noDeal: ['That’s not level.', 'No.'], free: 'Don’t want anything for it.', more: ['Light, that end.', 'Bit more.'], cant: 'What’d I do with it? No. You keep it.', dunno: 'Couldn’t say.', nobody: 'Nobody’s. It wants a home.', mineIs: 'Mine.', why: 'Why?' } },

      plum: { hobbies: 'the cat; the book', vices: 'one more cup', favorites: 'food sweet keepsake game', notice: 0.7, theft: 'laughs', generous: 2,
        say: { heavy: ['You’ll do yourself a mischief, duck. Get Mr. Cole.', 'Sit down after that. I’ll put the kettle on.'], careful: ['Mind the cat.', 'Gently, duck. It’s got further to go than you have.'], fav: 'Oh, I am fond of that.', mine: ['That’s mine, duck.', 'You’ve got hold of something of mine there, duck.'], kin: ['Now, that’s not yours, duck. I’ve got it written down.', 'They’ll be back for that. They always come back.'], host: ['You leave that there, duck. It’s got used to it.', 'That stops here. The book stops here, the cat stops here, and that stops here.'],
          lend: ['Have a lend of it. I’ll put you in the book.', 'Course you can, duck. Sign here.'], laugh: 'Oh, you are a caution. Put it back, duck.', look: ['What have you got there, duck?', 'Bring it in the light. Oh, that’s nice.'], talk: ['Come in out of the wet and tell me.', 'I’ve got all night, duck. It’s what I’ve got most of.'], joke: ['I had that off a ventriloquist, duck, in 1896. It was better from him. His lips didn’t move.', 'Get along with you.'], flatter: 'You want something. No, I like it. Go on.', wise: ['Forty years I’ve been watching people walk past me trying to look natural, duck.', 'The cat saw that. I’m only telling you.'],
          yes: ['Course you can, duck.', 'You have it.'], no: ['Not that, duck.', 'I’d never hear the end of it.'], notMine: 'It’s not mine to give, duck. I only mind it.', any: 'You help yourself.', never: 'No, duck. That goes home with me.', deal: ['Done, duck. I’ll write it down.', 'That’s fair. Shake hands. Mind my tea.'], noDeal: ['I don’t think so, duck.', 'You’ve been talking to Mr. Bellweather.'], free: 'Put that away and have it, duck.', more: ['Bit more in the pan, duck.', 'You’re nearly there.'], cant: 'Oh, I couldn’t, duck. Where’d I put it?', dunno: 'That I don’t know. It’ll be in the book.', nobody: 'Nobody’s, duck. I’ve had it in the book three years.', mineIs: 'That’s mine, duck.', why: 'What do you want to know that for, duck?' } }
    },

    // ---------------------------------------------------------------- the story’s own things
    items: {
      program: { of: 'paper', size: [14, 0.1, 22], kg: 0.01 }, house_plan: { of: 'card', size: [30, 0.2, 42], kg: 0.06 }, knife: { is: 'knife', kg: 0.09 }, hand_lamp: { is: 'lantern' },
      cue_sheet: { of: 'paper', size: [21, 0.1, 30], kg: 0.005 }, flipbook: { of: 'paper', size: [7, 1.5, 5], kg: 0.04 }, old_bill: { of: 'paper', size: [25, 0.1, 76], kg: 0.03 },
      hat_pin: { of: 'steel', size: [22, 1, 1], kg: 0.01 }, pinion: { of: 'brass', size: [4, 4, 1], kg: 0.09, also: 'little gear, twelve teeth, teeth' }, door_page: { of: 'paper', size: [24, 0.1, 34], kg: 0.005 },
      band_part: { of: 'paper', size: [25, 0.2, 32], kg: 0.03 }, cards6: { of: 'card', size: [6, 0.4, 9], kg: 0.01 }, cloak_ticket: { of: 'card', size: [4, 0.1, 6], kg: 0.002 },
      overcoat: { is: 'coat', kg: 2.4, also: 'velvet collar, collar, pocket, pockets' }, props_hat: { of: 'silk', size: [30, 26, 4], kg: 0.3 }, own_hat: { of: 'silk', size: [30, 26, 16], kg: 0.35 },
      white_glove: { of: 'leather', size: [9, 1, 24], kg: 0.02 }, cylinder: { of: 'wax', size: [6, 6, 11], kg: 0.11 }, sampler: { of: 'linen', size: [24, 0.2, 30], kg: 0.05 },
      lily_page: { of: 'paper', size: [24, 0.1, 34], kg: 0.005 }, drawing: { of: 'paper', size: [38, 0.1, 50], kg: 0.02 }, inquest: { of: 'paper', size: [20, 0.1, 26], kg: 0.006 },
      monday_proof: { of: 'paper', size: [25, 0.1, 76], kg: 0.02 }, receipt: { of: 'paper', size: [13, 0.1, 20], kg: 0.003 }, cabinet_sketch: { of: 'paper', size: [11, 0.1, 17], kg: 0.003 },
      weight7: { of: 'brass', size: [10, 10, 9], kg: 3.18 }, spare_cloak: { of: 'silk', size: [70, 10, 130], kg: 1.1 }, spare_mask: { of: 'silk', size: [18, 6, 9], kg: 0.03 },
      shilling: { of: 'silver', size: [2.3, 2.3, 0.5], kg: 0.006 }, tank_cutting: { of: 'paper', size: [8, 0.1, 16], kg: 0.001 }, opera_glasses: { is: 'binoculars', size: [10, 5, 7], kg: 0.25 },
      chalk_stick: { of: 'plaster', size: [8, 1, 1], kg: 0.01 }, lily_photo: { of: 'card', size: [40, 0.4, 30], kg: 0.2 }, old_receipt: { of: 'paper', size: [20, 0.1, 25], kg: 0.004 }, own_card: { of: 'card', size: [6, 0.1, 9], kg: 0.002 }
    },
    features: {
      // front of house
      seat_a13: { of: 'velvet', size: [55, 60, 95], kg: 60, also: 'line, line in the carpet, square, patent leather shoes, shoe, knees, legs, hands, signet ring, ring, evening gloves, white evening gloves, pockets, reserved, arm of the seat' },
      house_doors: { of: 'wood', size: [180, 6, 230], kg: 90 },
      pit: { of: 'wood', size: [900, 300, 120], kg: 9999, also: 'mr dovey, conductor, fourteen musicians, musicians' },
      grating: { of: 'iron', size: [55, 55, 4], kg: 24, also: 'stone, draft, coins, square black hole' },
      iron_front: { of: 'iron', size: [1000, 12, 800], kg: 3000, also: 'boots, somebodys boots, two inches of light, line of light, wall of iron, liver salts' },
      cherub: { of: 'plaster', size: [90, 60, 110], kg: 120, also: 'wing, wings, gilt garland' },
      weighing_machine: { of: 'iron', size: [55, 60, 175], kg: 140, also: 'tin box, footplate, ink, violet ink, penny slot, needle, big dial' },
      cloakroom: { of: 'wood', size: [260, 60, 100], kg: 90, also: 'girl who has put her feet up, cloakroom girl, forty pegs' },
      marguerite_bag: { of: 'straw', size: [30, 12, 24], kg: 0.6, also: 'comb, cachous, tin of cachous, tram ticket, letter, letter from scarborough, clasp' },
      poster_frame: { of: 'wood', size: [90, 5, 140], kg: 11 },
      lost_box: { of: 'wood', size: [60, 40, 12], kg: 5, also: 'false teeth, set of false teeth, set, single gloves, tags, paper tags' },
      program_table: { of: 'wood', size: [110, 55, 76], kg: 12, also: 'cloth, stacks of programs' },
      street_doors: { of: 'glass', size: [220, 6, 240], kg: 110, also: 'push plates, plate, plates, umbrellas, candlewick street, rain, weather' },
      ticket_rack: { of: 'brass', size: [80, 12, 60], kg: 7, also: 'boxes, rows of pegs, nights stubs' },
      letter_rack: { of: 'wood', size: [50, 20, 60], kg: 4, also: 'dust, knot, band parts, quotation, gas mantles, proof' },
      railway_a: { of: 'brass', size: [14, 14, 60], kg: 12, also: 'counters, counter, drapers, wind, mouth of the railway' },
      stamp_clock: { of: 'brass', size: [22, 26, 30], kg: 6, also: 'prints, print' },
      bar_door: { of: 'wood', size: [65, 5, 170], kg: 22, also: 'steps, stone steps, four steps, stone' },
      till: { of: 'brass', size: [40, 40, 35], kg: 18, also: 'silver, copper, bent shilling, bent bob, shilling, wells' },
      buckets: { of: 'tin', size: [30, 30, 30], kg: 3, also: 'shelf, smoke, cigar, cigar end, thread of smoke' },
      bar_mirror: { of: 'glass', size: [240, 3, 90], kg: 30, also: 'doorway, lettering, clear strip' },
      limelight: { of: 'iron', size: [45, 60, 160], kg: 32, also: 'pipe, gas pipe, tap, taps, burn, stub of lime, shutter, housing, hole in the wall, hole, stone, lime boy, boy' },
      chandelier: { of: 'brass', size: [260, 260, 340], kg: 700, also: 'burns, match, pear, forty eight burners, tiers' },
      gallery_stairs: { of: 'stone', size: [110, 600, 900], kg: 9999, also: 'board, not this way' },
      office_safe: { of: 'iron', size: [55, 50, 75], kg: 260, also: 'key, little key, lease, insurance policy, policy, bags, canvas bags, six bags, sheet, sheet of office paper, buff folder' },
      rolltop: { of: 'oak', size: [130, 75, 115], kg: 70, also: 'letter from the syndicate, syndicate letter, letter, ring of tea, three towers' },
      photographs: { of: 'wood', size: [35, 2, 28], kg: 0.9, also: 'pale square, clean square, front row, mount' },
      tube_office: { of: 'brass', size: [10, 12, 10], kg: 1.4, also: 'plate, enamel plate, kettle' },
      // backstage
      cabinet: { of: 'wood', size: [110, 110, 215], kg: 115, also: 'line, gold line, worn place, casters, catch, two mirrors, silvered panels, lamps in the brackets' },
      iron_back: { of: 'iron', size: [1000, 12, 800], kg: 3000, also: 'plate, riveted plate, letter box, dent, clean dent, patent leather shoes, shoes, brass weight' },
      drop: { of: 'canvas', size: [1000, 1, 700], kg: 70 },
      cue_board: { of: 'wood', size: [70, 8, 30], kg: 4, also: 'seven switches, seven jewels, third switch, third socket, socket, red bead' },
      phonograph: { is: 'gramophone', size: [45, 60, 60], kg: 9, also: 'piano, spindle, voice, black cotton, cotton, speed screw' },
      prompt_book: { of: 'paper', size: [30, 38, 14], kg: 5, also: 'page, pages, sheet, line, cabinet page, columns, book stand, tall stand, pencil marks' },
      basket: { of: 'wicker', size: [95, 60, 60], kg: 11, also: 'change, small change, list, ticks, lid, 41, forty one, hairpin, long brown hairpin' },
      workbox: { of: 'tin', size: [24, 16, 5], kg: 0.4, also: 'cards, cards of silk, three cards of silk, thimble, piece of linen, linen, tin with a bird on it' },
      gas_table: { of: 'slate', size: [90, 12, 70], kg: 40, also: 'pipe, pipes, tap, valve, house tap' },
      tube_prompt: { of: 'brass', size: [10, 12, 10], kg: 1.4, also: 'plate, office plate' },
      hamper: { of: 'wicker', size: [80, 50, 50], kg: 14, also: 'bags, dove bags, tray, bell, pack, pack of cards, cards, notebook, pencil, name plate' },
      paint_frame: { of: 'wood', size: [300, 60, 90], kg: 80, also: 'bucket, water, gray water, sack, six long brushes, long brushes' },
      dock_doors: { of: 'wood', size: [360, 10, 370], kg: 400, also: 'pink paper, frame' },
      winch: { of: 'iron', size: [140, 90, 120], kg: 480, also: 'pegs, peg, empty peg, tag, bolts, two bolts, bedplate, pawl, loose wheels, brake' },
      pin_rail: { of: 'oak', size: [500, 20, 100], kg: 130, also: 'labels, chalk, blue chalk, cleat marked iron' },
      sandbag: { of: 'canvas', size: [28, 28, 55], kg: 14, also: 'seam, twine' },
      trunk: { is: 'chest', of: 'leather', size: [110, 60, 65], kg: 38, also: 'small boat, boat, key, watch chain, watch, watches, lid, lining, brass corners' },
      wig_block: { of: 'wood', size: [20, 20, 34], kg: 1.6, also: 'dust, ink, band, clothes brush, brush' },
      greasepaint: { of: 'wax', size: [12, 2, 2], kg: 0.05, also: 'cap, line, stub, number 5, number 9, number five, number nine, paper wrappers, powder puff' },
      door_book: { is: 'ledger', size: [30, 42, 6], kg: 3, also: 'page, pages, line, lines, ruled lines, columns, column, spine, tonights page' },
      key_board: { of: 'wood', size: [80, 3, 60], kg: 5, also: 'crate, tank, empty nails, three empty nails' },
      parcel_shelf: { of: 'wood', size: [120, 40, 4], kg: 8, also: 'big tabby, bellows cat, tube, brass tube' },
      stove: { is: 'stove', of: 'iron', size: [32, 32, 45], kg: 7, also: 'fire, soot' },
      lift: { of: 'wood', size: [80, 80, 12], kg: 24, also: 'platform of elm, tea table, square hole' },
      weight_bar: { of: 'iron', size: [40, 40, 70], kg: 83, also: '182, brass, iron cage' },
      brake: { of: 'iron', size: [9, 14, 95], kg: 16, also: 'grip, wooden grip, shoe, leather shoe, shiny patch' },
      weight_box: { of: 'oak', size: [70, 40, 16], kg: 80, also: 'baize, green baize, slot, empty slot, fifty sixes, seven' },
      trolley: { of: 'wood', size: [120, 60, 25], kg: 22, also: 'dust, whitewash, iron wheels, clean place' },
      passage: { of: 'brick', size: [130, 2400, 190], kg: 9999, also: 'stone, stones, steps, four steps, door, little door, gap, grating, square of gray light' },
      seat_lift: { of: 'iron', size: [30, 30, 260], kg: 210, also: 'grease, makers plate, plate, long handle, underside' },
      crate: { is: 'crate', size: [210, 90, 110], kg: 190, also: 'water tank, water, chocks, clamps, letters, four wheels, catch' },
      label: { of: 'card', size: [12, 0.1, 6], kg: 0.004, also: 'green silk, silk, reef knot, knot' },
      tool_wall: { of: 'wood', size: [320, 4, 200], kg: 60, also: 'outline, gap, long handle, shapes, a13' },
      drawings: { of: 'paper', size: [70, 0.2, 50], kg: 0.3, also: 'cabinet, aerial suspension, aerial, vanishing lady, vanishing patron, pinholes, rusty pinholes, clean square, layers, tea' },
      mirror_panel: { of: 'glass', size: [90, 3, 190], kg: 31, also: 'window, teaspoon, blanket, half silvered glass' }
    },

    // ---------------------------------------------------------------- places and people named in passing
    lore: {
      candlewick: { nouns: 'candlewick street, the street, street', say: 'You are told that it is a street, with a theater on it, and that it is wet.',
        by: {
          dot: 'Dot says that it has four public houses, a pawnbroker, and a shop that sells nothing but string. She has counted the lamps. There are thirty-one, and one of them is only for show.',
          cosmo: 'Mr. Bellweather says that he has played better streets, and that he has been asked to leave most of them.',
          barnaby: 'Mr. Crisp says that when he came there was gas on one side of it only, and that he stood on the dark side with a marigold in his coat, and looked up at the place, and that was that.',
          brill: 'The sergeant says that on a Saturday it takes four constables and a barrow.',
          harriet: 'Miss Stagg says that she sees very little of it. She comes in by the court.',
          marguerite: 'Marguerite says that there is a hat shop on the corner. She does not say anything else about it.',
          ignatius: 'Mr. Cole says that it slopes. An inch in every yard. He says that nobody ever mentions it.',
          plum: 'Mr. Plum says that it is a very nice street, duck, for them that like the front.' } },
      pump_court: { nouns: 'pump court, the court, court', say: 'You are told that it is the yard behind the theater, and that the pump has not worked since anybody can remember.',
        by: {
          dot: 'Dot says that it is seven doors, a pump and a line of washing, and that most of the washing is her mother’s, in the sense of the work.',
          barnaby: 'Mr. Crisp says that it is only the court at the back, and that a man there buys and sells, and that one has to have somebody. He asks if you have eaten.',
          plum: 'Mr. Plum says that he has lived in it for forty years, duck, and that the pump never worked, but it was company.',
          harriet: 'Miss Stagg says that it wants a lamp at the far end. She has written about it.',
          brill: 'The sergeant says that he has put a man on it, and that the man is getting very wet.' } },
      syndicate: { nouns: 'syndicate, candlewick street syndicate, buyers', say: 'Nobody backstage says that word. They say “them,” and look at the ceiling, as if it might be listening.',
        by: {
          barnaby: [{ if: 'clue:bills', say: 'Mr. Crisp says that it is four gentlemen in Holborn with one clean collar between them, and that they have been very patient.' }, 'Mr. Crisp says that it is nothing, only some gentlemen, and moves a bill from one tower to another.'],
          cosmo: 'Mr. Bellweather says that they are the only people in London who ever wanted this theater more than he did, and that they want it lying down.' } },
      alexandra: { nouns: 'alexandra, the alexandra', say: 'You are told that it is a proper theater, with a carpet.',
        by: {
          harriet: 'Miss Stagg says that it was a treat. They sat in the gallery, and shared a bag of cherries, and came home on the tram.',
          barnaby: 'Mr. Crisp says that it has fourteen hundred seats and electric light, and he says it the way another man might mention a brother in the Church.' } },
      hare: { nouns: 'hare, the hare, pub, public house', say: 'You are told that it is over the road, and that it is open, and that it is a pity.',
        by: {
          cosmo: 'Mr. Bellweather says that it is a very fair house. They have a chair with his name on it. It is on the underneath, in chalk, with a sum of money.',
          plum: 'Mr. Plum says that he has not set foot in it since they did away with the settle, duck.',
          brill: 'The sergeant says that he has been in it a good many times, and never once sat down.' } },
      era: { nouns: 'era, the era, theater paper', say: 'You are told that it is the profession’s newspaper, and that everybody reads the back page first.',
        by: { cosmo: 'Mr. Bellweather says that a man is not dead until he has stopped looking for his name in the Era.' } },
      dollies: { nouns: 'dollies, dancing dollies, the dollies, dancing girls', say: 'There are six of them, you are told, and they have gone home, all on the one tram, singing.',
        by: {
          harriet: 'Miss Stagg says six good girls, and twelve good shoes, and that she would sooner have them than any tenor in England.',
          marguerite: 'Marguerite says that they are kind, one at a time. She says that it is when there are six of them that they laugh.',
          plum: 'Mr. Plum says that they call him “uncle,” duck, all six at once, like a peal of bells.' } },
      brambles: { nouns: 'brambles, aerial brambles, acrobats, the brambles', say: 'You are told that there are six of them, that the one at the top is six years old, and that the one at the bottom has a bad back.',
        by: { ignatius: 'Mr. Cole says that he checks their ropes. Then they check them. Then he checks them.', cosmo: 'Mr. Bellweather says that he does not care for an act that depends on nobody sneezing.' } },
      freddo: { nouns: 'freddo, little freddo, comic singer', say: 'You are told that Little Freddo is six feet three, that he sings about his wife, and that he has never had one.' },
      dovey: { nouns: 'dovey, mr dovey, conductor, bandmaster', say: 'Mr. Dovey conducts the band, you are told, and he went for the milk train the moment that he had put his stick down.',
        by: { harriet: 'Miss Stagg says that Mr. Dovey watches her light, and not the stage. It is the only way to do it.' } },
      doves: { nouns: 'esmeralda, octavia, doves, understudies', say: 'You are told that they are Mr. Bellweather’s, and that you should count your fingers.',
        by: {
          cosmo: 'Mr. Bellweather says that Esmeralda has the talent and Octavia has the looks, and that the other two are waiting for somebody to break a wing.',
          ignatius: 'Mr. Cole looks up at his grid, and says a word that he has plainly said to it before.',
          plum: 'Mr. Plum says that Bellows has never laid a paw on one. He sat and thought about it for the whole of 1908.' } },
      margate: { nouns: 'margate, seaside', say: 'You are told that Margate is all very well.',
        by: { barnaby: 'Mr. Crisp says that he had an engagement there, for the second half of a week. He says that it is a funny thing to lie awake over, half a week in Margate.' } },
      phoenix: { nouns: 'phoenix, insurance office', say: 'You are told that it is an insurance office, and that they have never been known to laugh.',
        by: { barnaby: 'Mr. Crisp says that they sent a very young man, who counted the fire buckets. He did not look in them. Mr. Crisp seems to wish that he had not said that.' } },
      peckham: { nouns: 'peckham', say: 'You are told that people do come from there.',
        by: { cosmo: 'Mr. Bellweather says that there is nothing wrong with Peckham. He says that there was a good deal wrong with somebody saying that he came from Alexandria.' } },
      bradford: { nouns: 'bradford', say: 'You are told that it is in the North, and that it is wool.',
        by: {
          marguerite: 'Marguerite says that it is all hills, and that you can hear the looms through the soles of your feet. She says that she used to stand in the yard and dance to them.',
          brill: 'The sergeant says that he has a cousin there. He says that they do not go in for this sort of thing. They have not the time.' } },
      leeds: { nouns: 'leeds, wool merchant', say: 'You are told that somebody was sick in Leeds, or on somebody from Leeds. Accounts differ.',
        by: {
          barnaby: 'Mr. Crisp says that he was a wool merchant, in a new coat, and that he was perfectly well when he sat down.',
          ignatius: 'Mr. Cole says that the machine worked. It was the gentleman that did not.' } },
      patron: { nouns: 'vanishing patron, trick seat, patron', say: 'You are told that it was a trick with a seat, a good while ago, and that it was not a success with the seat’s customers.',
        by: {
          ignatius: 'Mr. Cole says that it was the smoothest thing he ever built. Nine feet, and you could have stood an egg on the man’s hat.',
          barnaby: 'Mr. Crisp says that it cost him sixty pounds and a wool merchant.' } },
      birmingham: { nouns: 'birmingham', say: 'You are told that it is where things are made, by people who do not make a fuss about it.',
        by: { ignatius: 'Mr. Cole says that there is good brass comes out of Birmingham, and that that box did not.' } },
      hull: { nouns: 'hull', say: 'You are told that Hull is a long way off, and that it smells of fish, and that the audiences are better than you would think.' },
      york: { nouns: 'york, goole, doncaster, scarborough', say: 'You are told that it is one of those places that one plays.',
        by: { cosmo: 'Mr. Bellweather says that there are towns where they applaud, and towns where they put on their coats, and that in Yorkshire you can get both in the one evening.' } },
      london: { nouns: 'london, england, town', say: 'You are told that it is all out there somewhere, in the rain.',
        by: {
          cosmo: 'Mr. Bellweather waves a hand at the wall, with London behind it. He says that it has been very good to other people.',
          brill: 'The sergeant says that it is six hundred and ninety square miles, and that tonight he would sooner be in any of the others.' } },
      d_division: { nouns: 'd division, division, the station, police station, scotland yard', say: 'You are told that they come when they are sent for, and that on a Saturday you had better send early.',
        by: { brill: 'The sergeant says that it is two hundred and six men, one bicycle and a stove. He says that you should see them round the stove.' } },
      royalty: { nouns: 'king, the king, prince of wales, prince, queen, coronation', say: 'You are told that no King has ever been in the Marigold, though a man came once who had his hat.',
        by: {
          dot: 'Dot says that she has got a mug with him on it. He has a very small face, for a king. She thinks that it was the mug.',
          plum: 'Mr. Plum says that if the Prince of Wales came to that door, duck, he would be given the pencil like anybody else, and shown where to put the time.',
          barnaby: 'Mr. Crisp says that on Coronation night they lit the chandelier. He says that he stood at the back and did the sum, and did not care.' } },
      the_cabinet: { nouns: 'cabinet, the cabinet, black box, magic box, trick', say: 'You are told that it is a very good box, and to keep your fingers out of the hinges.',
        by: {
          dot: 'Dot says that she has watched it a hundred and nineteen times. She knows when everything happens. She does not know how, and she says that she would rather you did not tell her, and then that she would rather you did.',
          barnaby: 'Mr. Crisp says that it is the only thing in the building that ever paid its own fare.',
          brill: 'The sergeant says that he has walked round it twice and got in it once, and that he does not like it.',
          plum: 'Mr. Plum says that it came in by his door, duck, in five pieces, and that he put it in the book.' } },
      lily: { nouns: 'lily, lily lamont, lamont, lily stagg',
        say: [{ if: 'clue:lily_bill|clue:inquest|clue:lily_truth', say: 'That name goes across a room here like a draft. You are told that it was a long time ago, and nobody says what was.' }, 'You are told that there have been a good many Lilys, in twenty-two years, and asked which.'],
        by: {
          harriet: [{ if: 'clue:harriet_sister', say: 'Miss Stagg says that she sang while she washed up. Very badly. She says that it is the house being quiet that one does not get used to.' }, { if: 'clue:lily_bill', say: 'Miss Stagg says that it is a name on an old bill. She squares up some papers that were square.' }, 'Miss Stagg says that she has known more than one, and asks whether you want anything from the cupboard.'],
          plum: [{ if: 'clue:lily_bill', say: 'Mr. Plum looks at the cat for some time. He says that she always wiped her feet, duck.' }, 'Mr. Plum says that he has had eleven Lilys through that door, duck, and that it is a name that goes with the profession.'] } },
      marvells: { nouns: 'marvells, the marvells, marvell, two hands one mind', say: 'You are told that it was a very good act, and that nobody knows what became of it. You do not say anything.',
        by: {
          cosmo: 'Mr. Bellweather says that he saw them three times and paid for two. He says that he never caught either of them looking at the other. That was how he knew.',
          harriet: 'Miss Stagg says that they were the best that she ever saw, and that she has seen most of them from the side, where it does not flatter.',
          dot: 'Dot says that Mr. Bellweather does them, with two forks, when he has had a glass. She says that it is quite moving, for forks.' } },
      dorothy: { nouns: 'dorothy', say: 'You are told that there is nobody here of that name, or nobody who would own up to it.',
        by: { dot: 'Dot says that it is only what she was christened. Nobody uses it but her mother, and only when something has been broken.' } },
      harry: { nouns: 'harry', say: 'You are told that there was a Harry once in the trombones.',
        by: { harriet: 'Miss Stagg says that nobody else has ever been allowed to call her that. She does not say it unkindly.' } },
      bellweather_himself: { nouns: 'bellweather, great bellweather, cosmo bellweather', say: 'You are told that he will tell you himself.',
        by: { cosmo: 'Mr. Bellweather says that you have the honor. He turns slightly, so that you have it from the better side.' } },
      stagg_herself: { nouns: 'harriet stagg, miss stagg, stagg', say: 'You are told that you had better ask her, and that she will know what you want before you do.',
        by: {
          harriet: 'Miss Stagg says that she is standing in front of you, and asks what it is that you need.',
          cosmo: 'Mr. Bellweather says that he has worked with forty stage managers and been frightened of one. She knows where his fourth dove is before the dove does.' } }
    },
    // capitalized, but nobody and nowhere
    notNames: 'Two Hands, One Mind',

    // ---------------------------------------------------------------- oddities
    eggs: [
      { say: ['macbeth', 'say macbeth', 'quote macbeth', 'the scottish play'], if: 'here:cosmo|here:harriet|here:plum|here:barnaby', text: 'Everything in the room stops. You are asked, quite quietly, to go outside, turn round three times, spit, and knock to be let back in. You do it. It is quicker than arguing.' },
      { say: ['macbeth', 'say macbeth', 'quote macbeth', 'the scottish play'], text: 'You say it under your breath. Somewhere overhead, something small and metal falls a long way and lands. You do not say it again.' },
      { say: ['break a leg', 'say break a leg', 'good luck', 'wish everybody luck'], text: 'Nobody backstage says good luck. You say the other thing. Your ankle, or somebody’s, sends its regards.' },
      { say: ['encore', 'shout encore', 'call encore'], text: [{ if: 'act_done', say: 'Not that one. Not ever again.' }, 'One small echo comes back from the gallery, which has always been easily pleased.'] },
      { say: ['boo', 'heckle', 'heckle the act', 'boo the act'], text: [{ if: 'ch=0', say: 'You are staff. You boo inwardly.' }, 'You try a boo, softly, for the sake of the building. It seems to cheer it up.'] },
      { say: ['pick a card', 'pick a card any card', 'think of a card'], if: 'here:cosmo', text: 'You have thought of the seven of hearts. Mr. Bellweather tells you so, without looking up, in the voice of a man reading a gas meter.' },
      { say: ['pick a card', 'pick a card any card', 'think of a card'], text: 'You think of one. Nobody guesses it. It is astonishing how often that happens to everybody else.' },
      { say: ['saw a lady in half', 'saw the lady in half', 'saw marguerite in half'], text: 'That is York, a different year, and somebody else’s act. The lady was two ladies. They did not speak.' },
      { say: ['shout fire', 'yell fire', 'cry fire'], text: 'There is one word that you do not say in a theater, and it is that one. You put it back where you found it.' },
      { say: ['count the seats', 'count seats'], text: 'Nine hundred, and one of them goes down farther than the others.', if: 'clue:crank' },
      { say: ['count the seats', 'count seats'], text: 'Nine hundred. It says so over the door, and it is one of the few figures on the premises that nobody has had to add up twice.' },
      { say: ['look behind you', 'its behind you', 'it is behind you', 'behind you'], text: 'You look. Oh no it is not.' },
      { say: ['oh yes it is', 'oh no it isnt', 'oh no it is not'], text: 'Not before Boxing Day, if you please.' },
      { say: ['the show must go on', 'show must go on'], text: 'Must it? People say so. They are generally people who have already been paid.' },
      { say: ['telephone the police', 'call the police', 'ring the police', 'phone the police'], text: [{ if: 'ch<4', say: 'The nearest telephone is in the Hare, and the street doors are locked. A boy has been sent to run. It is a wet night, and he is a small boy.' }, 'They are here. They have got their boots on your tiles.'] },
      { say: ['call the hare', 'go to the hare', 'go to the pub', 'have a pint'], text: 'The Hare is across Candlewick Street with all its lamps lit. You can very nearly smell it. Later.' },
      { say: ['take a bow', 'curtsy', 'curtsey'], text: [{ if: 'act_done', say: 'You have taken it. It was a good one.' }, 'You take a small one, for practice. The ankle allows it.'] },
      { say: ['ask for a refund', 'refund', 'demand a refund'], text: 'It says on the back of the ticket that the management may alter the program without notice. It did.' },
      { say: ['read the stars', 'look at the stars'], text: 'There are none tonight, unless you count the one on the dressing-room door, and that has six points.' },
      { say: ['who wrote this', 'who is the author', 'author author', 'author'], text: 'A voice in the gallery takes it up. Nobody comes on. They never do, if they have any sense.' },
      { say: ['open sesame', 'hey presto', 'presto', 'alakazam'], text: 'Nothing happens, with a certain style.' },
      { say: ['vanish', 'disappear', 'vanish into thin air'], text: [{ if: 'isA', say: 'You know how it is done. That is the trouble with it.' }, 'You have only ever made other people do that.'] },
      { say: ['saw a hole in the floor', 'cut a hole in the stage'], text: 'There is one already. It has a lid.' },
      { say: ['pay the band', 'pay the wages', 'pay everybody'], text: 'You think about it, as Mr. Crisp does, every Friday, for about as long.' },
      { say: ['tell the truth', 'confess'], text: 'You open your mouth, and somebody goes past, and you shut it again. It keeps. That is the worst thing about it.' },
      { say: ['spell marguerite', 'spell her name'], text: 'M, A, R, G, U, and then you look at the bill. She does the same, she says.' },
      { say: ['curtain', 'curtain up', 'curtain down', 'ring down the curtain'], text: [{ if: 'iron_up', say: 'It is up. It can stay up.' }, { if: 'ch>=1', say: 'It is two inches short of being down, and that is the whole trouble.' }, 'Not until half past ten.'] },
      { say: ['half time', 'interval', 'ices', 'buy an ice'], text: 'The interval was at ten to nine. People have been asking each other about it ever since.' }
    ]
  };

  root.__KeepersWorlds = root.__KeepersWorlds || {};
  root.__KeepersWorlds.vanishing = W;
  if (typeof module !== 'undefined' && module.exports) module.exports = W;
})(typeof window !== 'undefined' ? window : globalThis);
