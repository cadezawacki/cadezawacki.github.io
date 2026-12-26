/* The world of "The Likeness" (keepers-story-likeness.js): what is in the rooms of the Glass Palace, and who its people are. */
(function (root) {
  'use strict';

  // The gloves stay on until you know why you are wearing them.
  var KEEP_GLOVES = [{ if: '!solved:blueprint', say: 'You hook a finger in the cuff of the left glove, and something in you says no, not yet, quite firmly, the way a hand says no to a hot stove. You leave them on.' }];
  var NOT_HUNGRY = [{ say: 'You lift it to your mouth, and stop. You don’t want it. You aren’t sure you have ever wanted anything to eat.' }];

  var W = {
    implicit: false,

    // Inside a glass house: a clear May night and a moon; then the first gray; then the sun.
    weather: [
      { is: 'clear', if: 'ch>=4', temp: 'mild', note: 'A fine May morning.',
        sky: 'A clean blue May morning, with the sun just up over the roofs of Brannock and the gulls going over from the river.',
        inside: 'Sunlight pours through a thousand panes of glass and lies across everything in long gold bars.' },
      { is: 'clear', if: 'ch=3', temp: 'cool',
        sky: 'The sky in the east going from black to gray to the color of weak tea.',
        night: 'The last of the night, thinning in the east.',
        inside: 'Through the glass roof, the stars going out one by one, and the east turning gray.' },
      { is: 'clear', temp: 'cool',
        sky: 'A clear May night over Brannock, with a moon two days off full.',
        night: 'A clear May night, with a moon riding high over the city and the chimneys of Brannock black against it.',
        inside: 'Through the glass roof, the moon, two days off full, and the iron ribs laying long bars of shadow across everything.' }
    ],

    rooms: {
      // ------------------------------------------------------------ front of house
      cloakroom: {
        terrain: { like: 'room', ground: 'wood' },
        listen: 'the gas jet hissing, and the roof creaking as it cools',
        smell: 'wet wool, camphor and brass polish',
        things: {
          coat: { is: 'coat', name: 'gray wool coat', also: 'coat, gray coat, wool coat, overcoat, buttons, pocket, pockets', of: 'wool', size: [60, 10, 110], kg: 1.6,
            desc: 'A gray wool coat, well cut and a little old-fashioned, buttoned to the throat. It fits you as if it had been made for you, which, you will come to think, it may have been.',
            smell: 'lavender water, and very faintly, clock oil' },
          gloves: { is: 'gloves', name: 'gray kid gloves', also: 'gloves, glove, kid gloves, gray gloves, left glove, right glove', of: 'leather', size: [10, 2, 24], kg: 0.08,
            desc: [{ if: 'solved:blueprint', say: 'Gray kid gloves, soft as a mouse’s ear, a little worn at the fingertips. On, they are a young woman’s hands. Off, they are not.' }, 'Gray kid gloves, soft as a mouse’s ear, a little worn at the fingertips, buttoned at the wrist with a single pearl button.'],
            verbs: { remove: KEEP_GLOVES, drop: KEEP_GLOVES } },
          umbrella: { is: 'umbrella', name: 'black umbrella', also: 'umbrella, brolly, silver knob', owner: 'cottle', desc: 'A gentleman’s black umbrella with a silver knob, left in the stand by the door. The knob is engraved A.C.' },
          stand: { cls: 'Container', name: 'umbrella stand', also: 'umbrella stand, stand', of: 'brass', size: [30, 30, 60], kg: 6, holds: 20, desc: 'A brass umbrella stand by the door, shaped like an elephant’s foot, which somebody once thought was funny.' },
          gas: { cls: 'Fixture', name: 'gas jet', also: 'gas, gas jet, jet, gas lamp, flame', of: 'brass', size: [10, 10, 20], kg: 1, desc: 'A gas jet in a brass bracket by the door, turned down to a blue bead of flame.', sound: 'A soft, steady hiss, like someone saying hush.' },
          doormat: { cls: 'Fixture', name: 'doormat', also: 'doormat, mat, coconut mat', of: 'straw', size: [80, 50, 2], kg: 2, desc: 'A coconut doormat that says WELCOME in letters worn down to ELCOM.', under: { text: 'Under the doormat, pressed flat, a pearl button: the twin of the one at your wrist.', reveals: 'button', again: 'Grit, and the cold of the floor.' } },
          button: { cls: 'Prop', name: 'pearl button', also: 'pearl button, button, spare button', of: 'shell', size: [1, 1, 0.3], kg: 0.001, hidden: true, desc: 'A pearl button, small and flat, exactly the twin of the one on your glove. Someone dropped a spare here, or kept one, or lost one.' },
          thread: { cls: 'Prop', name: 'gray thread', also: 'thread, gray thread, wool thread, strand, strand of wool', of: 'wool', size: [20, 0.1, 0.1], kg: 0.0001, desc: 'A single strand of gray wool, caught on the hook of Peg 47. Held against your sleeve, it is the gray of your coat, to the shade.' },
          hooks: { cls: 'Prop', name: 'spare ticket stubs', many: true, also: 'stubs, ticket stubs, spare tickets, roll of tickets', of: 'card', size: [6, 6, 4], kg: 0.05, desc: 'A roll of numbered cloakroom tickets on the counter, starting at 48. Somebody tore off 47 already.' }
        }
      },
      vestibule: {
        terrain: { like: 'hall', ground: 'stone' },
        listen: 'the chain on the great doors chinking when the wind leans on them, and under the floor, the boiler breathing',
        smell: 'floor wax, lamp oil and fresh newsprint',
        things: {
          floor: { cls: 'Fixture', name: 'chessboard floor', also: 'floor, marble, chessboard, tiles, squares', of: 'marble', size: [1200, 800, 5], kg: 99999, take: false, desc: 'Black and white marble squares, polished like still water. You catch yourself stepping only on the white ones.' },
          notice: { is: 'paper', name: 'notice', also: 'notice, poster, bill, placard', take: false, fixedText: 'It is pasted to the wall.', text: 'GRAND EXPOSITION OF MARVELS. DOORS OPEN AT SUNRISE, SATURDAY 18TH MAY. THE UNVEILING OF THE MASTERPIECE, BY SIR AMBROSE COTTLE, AT FIVE O’CLOCK PRECISELY.', desc: 'A printed notice: GRAND EXPOSITION OF MARVELS. DOORS OPEN AT SUNRISE, SATURDAY 18TH MAY. THE UNVEILING OF THE MASTERPIECE, BY SIR AMBROSE COTTLE, AT FIVE O’CLOCK PRECISELY.' },
          stair: { is: 'stairs', name: 'service stair', also: 'service stair, stair, stairs, steps down', desc: 'A narrow iron stair in the corner, going down into warm, red-lit dark.' },
          lamp: { is: 'lamp', name: 'desk lamp', also: 'lamp, desk lamp, green lamp', take: false, fixedText: 'It is Tolley’s, and it is screwed to his desk.', desc: 'A brass lamp with a green shade on the watchman’s desk.' },
          hatstand: { cls: 'Fixture', name: 'hat stand', also: 'hat stand, hatstand, coat stand', of: 'oak', size: [50, 50, 190], kg: 12, desc: 'A bentwood hat stand by the watchman’s desk.[[cape| Tolley’s cape hangs from one hook, heavy and damp at the hem.]][[silkhat| Sir Ambrose’s silk hat sits on the topmost, glossy and tall, as if it were in charge of the stand.]]' },
          cape: { is: 'coat', name: 'watchman’s cape', also: 'cape, watchmans cape, tolleys cape, navy cape, cloak', owner: 'tolley', kg: 1.6, desc: 'Tolley’s navy watchman’s cape: heavy wool, brass buttons, damp at the hem. It smells of rain and dog.' },
          silkhat: { is: 'hat', name: 'silk hat', also: 'hat, silk hat, top hat, topper, stovepipe, sir ambroses hat', owner: 'cottle', of: 'silk', desc: 'Sir Ambrose’s silk hat, tall and glossy as a beetle’s back. Inside the crown, in gold: A.C. It smells of bay rum.' }
        }
      },
      office: {
        terrain: { like: 'room', floor: 'wool' },
        owner: 'cottle',
        listen: 'a carriage clock on the mantel, ticking against you. You are faster',
        smell: 'cigars, bay rum and money',
        things: {
          clock: { is: 'clock', name: 'carriage clock', also: 'clock, carriage clock, mantel clock, mantel', desc: 'A gilt carriage clock on the mantel, ticking away in a slow, important voice.', sound: 'A slow, rich tick, about a third as quick as yours.' },
          blotter: { is: 'blotter', name: 'blotting pad', also: 'blotter, blotting pad, blotting paper', take: false, fixedText: 'It is part of the desk set.', desc: 'A blotting pad in a leather frame, and on it, backward, the ghost of a signature written over and over, in a fine flowing copperplate, the way a man practices a thing he means to get right: Theodora Vane. Theodora Vane. Theodora Vane.' },
          pen: { is: 'pen', name: 'gold pen', also: 'pen, gold pen, fountain pen, nib', owner: 'cottle', desc: 'A gold fountain pen. The nib has been worked hard lately.' },
          cigars: { cls: 'Container', name: 'cigar box', also: 'cigar box, box, humidor, cedar box', of: 'wood', size: [25, 15, 8], kg: 0.8, holds: 1, desc: 'A cedar cigar box[[cigar|, full of fat Havana cigars, each in its own paper band. They smell of money being burned| with nothing in it now but the smell of cedar, and of money being burned]].', smell: 'cedar and tobacco' },
          cigar: { cls: 'Prop', name: 'Havana cigars', many: true, also: 'cigar, cigars, havana, havanas, havana cigars, fat cigars', of: 'tobacco', size: [15, 10, 4], kg: 0.15, in: 'cigars', owner: 'cottle', tags: 'smoking', desc: 'Fat Havana cigars, a dozen of them, each in a paper band printed with a little gold crown.', smell: 'cedar, and sweet dark tobacco' },
          decanter: { is: 'bottle', name: 'brandy decanter', also: 'decanter, brandy, cut glass', of: 'glass', size: [12, 12, 28], kg: 1.4, tags: 'spirits drink', desc: 'A cut-glass decanter of brandy, a third full.', verbs: { drink: NOT_HUNGRY } },
          inkstand: { cls: 'Prop', name: 'silver inkstand', also: 'inkstand, silver inkstand, inkwell, ink', of: 'silver', size: [20, 12, 8], kg: 1.2, desc: 'A silver inkstand with two wells, one black, one red. The red is nearly dry; the black is full and fresh.' },
          desk: { is: 'desk', name: 'desk', also: 'desk, writing desk, sarcophagus', take: false, desc: 'A mahogany desk like a sarcophagus, with nothing on it but the blotter, the pen and a silver inkstand: the desk of a man who has other people to do his writing.' }
        }
      },
      steps: {
        terrain: { like: 'street', ground: 'stone' },
        listen: 'a brass band tuning up, horses, and ten thousand people talking at once',
        smell: 'horses, hot chestnuts and the river',
        things: {
          ribbon: { cls: 'Fixture', name: 'red ribbon', also: 'ribbon, red ribbon', of: 'silk', size: [600, 1, 10], kg: 0.2, desc: 'A red silk ribbon across the great doors, waiting for the Lord Mayor’s scissors.' },
          sunrise: { cls: 'View', name: 'sunrise', also: 'sunrise, sunlight, dawn, morning', of: 'light', size: [9999, 9999, 9999], kg: 0, take: false, fixedText: 'You would have to be a great deal taller.', desc: 'The sun, just up over the roofs of Brannock. You look straight at it, and nothing in your eyes minds.' }
        }
      },
      // ------------------------------------------------------------ the halls
      nave: {
        terrain: { like: 'hall', ground: 'wood' },
        listen: 'the great roof creaking overhead, pane by pane',
        smell: 'sawdust, coal gas and fresh paint',
        things: {
          roof: { cls: 'View', name: 'glass roof', also: 'roof, glass roof, glass, panes, ribs, iron ribs', of: 'glass', size: [4000, 2000, 10], kg: 99999, desc: 'A hundred feet up, a barrel vault of glass on ribs of iron, every pane with the moon in it.' },
          great_clock: { is: 'clock', name: 'great clock', also: 'great clock, clock, clock face', take: false, fixedText: 'It is twelve feet across and forty feet up.', desc: 'A great clock at the north end of the nave, twelve feet across, with gilt hands as long as oars.', sound: 'A slow deep tock, once a second. Under it, much quicker, your own.' },
          scaffold: { cls: 'Fixture', name: 'scaffold tower', also: 'scaffold, scaffold tower, scaffolding, planks', of: 'wood', size: [200, 200, 600], kg: 400, desc: 'A scaffold tower on wheels, left by the glaziers, with a pot of putty on the top plank and a ladder lashed to one side.' },
          ropes: { cls: 'Fixture', name: 'velvet ropes', also: 'ropes, velvet ropes, brass posts, posts, rope', of: 'velvet', size: [600, 5, 90], kg: 30, many: true, desc: 'Red velvet ropes on brass posts, set out to keep tomorrow’s crowds a respectful distance from the plinth.' },
          moonlight: { cls: 'View', name: 'moonlight', also: 'moonlight, moonbeams, pale bars, bars of light', of: 'light', size: [9999, 9999, 9999], kg: 0, take: false, fixedText: 'It slides off your gloves.', desc: 'The moon through the glass roof, two days off full, laying long pale bars across the sawdust.' }
        }
      },
      booth: {
        terrain: { like: 'room', ground: 'wood' },
        listen: 'nothing from the little automata, every one of them wound down and silent',
        smell: 'clock oil, solder and lavender water',
        things: {
          stool: { is: 'stool', name: 'stool', also: 'stool, high stool', desc: 'A high stool at the workbench, its seat worn into the shape of one particular person.' },
          loupe: { is: 'magnifying glass', name: 'watchmaker’s loupe', also: 'loupe, eyeglass, glass, watchmakers loupe', desc: 'A watchmaker’s loupe in black horn, the kind you screw into your eye. The horn is worn pale where a thumb has held it.' },
          oilcan: { cls: 'Tool', name: 'oil can', also: 'oil can, oilcan, oil, clock oil, can', of: 'tin', size: [6, 6, 14], kg: 0.15,
            desc: 'A little tin can of clock oil with a long, thin spout.',
            verbs: { use: [{ if: 'solved:blueprint', say: 'You put a drop of oil on every knuckle of your left hand, and work them. It is the kindest thing anybody has done for you all night, and you did it yourself.' }, 'You oil the hinge of the booth’s little gate. It stops squeaking. You feel obscurely better.'] } },
          candle: { is: 'candle', name: 'candle', also: 'candle, candlestick', desc: 'A candle in a brass stick, burned halfway down.' },
          sign: { cls: 'Fixture', name: 'gold sign', also: 'sign, gold letters, booth sign', of: 'wood', size: [200, 3, 40], kg: 8, desc: 'T. VANE — AUTOMATA — SALTCOMBE, in gold letters on black, with a little gold gull painted at either end.' }
        }
      },
      tea: {
        terrain: { like: 'room', ground: 'stone' },
        listen: 'the urn muttering to itself',
        smell: 'strong tea, warm buns, and damp earth from the palms',
        things: {
          buns: { is: 'bread', name: 'currant buns', also: 'buns, bun, currant buns, currant bun', many: true, desc: 'A plate of currant buns under a glass cover, for the night people.', verbs: { eat: NOT_HUNGRY } },
          teapot: { is: 'teapot', name: 'brown teapot', also: 'teapot, pot, brown teapot', desc: 'A big brown teapot, the kind that has seen everything and stewed through all of it.' },
          sugar: { fill: 'sugar lumps', cls: 'Container', name: 'sugar bowl', also: 'sugar bowl, sugar, bowl, tongs', of: 'porcelain', size: [10, 10, 8], kg: 0.4, holds: 0.3, desc: 'A sugar bowl with tongs. Two lumps are already missing: yours.' },
          cups: { is: 'cup', name: 'tower of cups', also: 'cups, tower, tower of cups, white cups', many: true, take: false, fixedText: 'You would bring down the whole tower.', desc: 'A tower of thick white Palace cups, upside down on their saucers.' },
          awning: { cls: 'Fixture', name: 'striped awning', also: 'awning, stripes', of: 'canvas', size: [800, 300, 5], kg: 40, desc: 'A red and white striped awning hung from the ironwork, to make the Tea Pavilion feel like the seaside.' }
        }
      },
      motion: {
        terrain: { like: 'hall', ground: 'wood' },
        listen: 'the Aerial Velocipede creaking on its cables, and the Steam Butler hissing softly, like a kettle not quite on the boil',
        smell: 'machine oil, hot brass and rubber',
        things: {
          nest: { is: 'bed', name: 'nest of dust sheets', also: 'nest, dust sheets, pillow, blanket, bed', owner: 'pim', desc: 'A nest of dust sheets and a pillow under the Aerial Velocipede, where Pim sleeps, or says she does.', under: { text: 'Under the pillow, a notebook, very well thumbed.', reveals: 'notebook' } },
          notebook: { is: 'notebook', name: 'Pim’s notebook', also: 'notebook, pims notebook, drawings, sketchbook', hidden: true, owner: 'pim', tags: 'keepsake',
            desc: 'Pim’s notebook: drawings of machines, page after page, done with a hard pencil and a lot of erasing. The Velocipede. The Butler. The omnibus. And the last page, done fast tonight: a tall figure in a gray coat walking away from a plinth, holding the hand of a little bent old woman.' },
          bell: { cls: 'Fixture', name: 'diving bell', also: 'diving bell, bell, copper egg', of: 'copper', size: [200, 200, 250], kg: 3000, desc: 'A diving bell like a great copper egg with portholes. A plate: PATENT, SIR A. COTTLE.' }
        }
      },
      wonders: {
        terrain: { like: 'hall', ground: 'wood' },
        listen: 'rain falling inside a glass dome, and the Thinking Engine clicking to itself like a man counting his change',
        smell: 'rain on hot metal: petrichor, indoors',
        things: {
          moss: { cls: 'Plant', name: 'moss', also: 'moss, bed of moss', of: 'moss', size: [150, 150, 5], kg: 3, take: false, fixedText: 'It is under the glass dome, getting rained on, and very happy about it.', desc: 'A bed of green moss under the Weather Organ’s glass dome, glossy with rain.' },
          cards: { cls: 'Prop', name: 'blank punch cards', also: 'cards, blank cards, punch cards, stack', of: 'card', size: [19, 8, 3], kg: 0.2, many: true, desc: 'A stack of blank punch cards beside the Thinking Engine, the color of weak tea.' },
          dome: { cls: 'View', name: 'glass dome', also: 'dome, glass dome, bell jar, little cloud', of: 'glass', size: [200, 200, 220], kg: 150, take: false, fixedText: 'It is the size of a bandstand.', desc: 'A glass dome the size of a bandstand, with a small gray cloud inside it, raining very politely on the moss.' },
          bellows: { cls: 'Fixture', name: 'bellows', also: 'bellows, pedals', of: 'leather', size: [200, 100, 100], kg: 80, desc: 'The Weather Organ’s great leather bellows, worked by a pedal. Pim pumps them, Isabeau says, better than any grown man.' }
        }
      },
      gallery: {
        terrain: { like: 'hall', ground: 'iron' },
        listen: 'the wind on the glass, very close, and a pigeon complaining in its sleep',
        smell: 'cold iron and pigeons',
        things: {
          pigeon: { is: 'bird', name: 'pigeon', also: 'pigeon, bird', desc: 'A gray pigeon asleep in the ironwork with its head under its wing. It opens one orange eye at your ticking, and closes it again.' },
          starlight: { cls: 'View', name: 'starlight', also: 'starlight, constellations, big dipper', of: 'light', size: [9999, 9999, 9999], kg: 0, take: false, fixedText: 'The glass is in the way, and so are several million miles.', desc: 'Stars, close overhead through the glass, so close you could tap on the pane and they might look round.' },
          gutter: { cls: 'Fixture', name: 'iron gutter', also: 'gutter, iron gutter, rainwater gutter, drain, leaves', of: 'iron', size: [800, 15, 15], kg: 200, desc: 'An iron gutter running the length of the gallery, half full of old leaves and pigeon feathers.', under: { text: 'Among the leaves in the gutter, a glass marble with a blue twist in it.', reveals: 'marble', again: 'Leaves, feathers, and grit.' } },
          marble: { cls: 'Prop', name: 'glass marble', also: 'marble, glass marble, blue marble', of: 'glass', size: [1.6, 1.6, 1.6], kg: 0.005, hidden: true, owner: 'pim', dear: true, desc: 'A glass marble with a twist of blue in it. Pim’s, you would bet: dropped from up here for the joy of hearing it land, and never found.' },
          panes: { cls: 'Window', name: 'panes', also: 'panes, glass, pane, window', of: 'glass', size: [100, 1, 100], kg: 20, many: true, desc: 'Panes of glass an arm’s length from your face, beaded with the night’s cold. Your breath doesn’t fog them. You notice that.' }
        }
      },
      // ------------------------------------------------------------ below stairs
      boiler: {
        terrain: { like: 'cellar', ground: 'stone' },
        listen: 'the boiler’s deep breathing, the hiss of a valve, and hot iron ticking',
        smell: 'coal, hot oil and wet dog',
        things: {
          coal: { cls: 'Substance', name: 'coal heap', also: 'coal, coal heap, heap', of: 'coal', size: [300, 200, 150], kg: 2000, take: false, fixedText: 'You would need a cart, and a good reason.', desc: 'A black heap of coal against the wall, shining where the firelight finds it.' },
          shovel: { is: 'spade', name: 'coal shovel', also: 'shovel, coal shovel', desc: 'A coal shovel with a handle worn smooth as glass.' },
          gauges: { cls: 'Machine', name: 'gauges', also: 'gauges, gauge, needles, dials', of: 'brass', size: [100, 10, 40], kg: 20, many: true, take: false, desc: 'A row of brass pressure gauges, every needle trembling a little past where it ought to be.' },
          rags: { cls: 'Prop', name: 'oily rags', also: 'rags, oily rags, rag, cloths', of: 'cotton', size: [30, 30, 10], kg: 0.4, many: true, desc: 'A heap of oily rags by the boiler door, black as the coal.', under: { text: 'Under the rags, a little brass cog with one tooth broken. Not yours. You check.', reveals: 'cog', again: 'Oil, and the floor.' } },
          cog: { cls: 'Prop', name: 'brass cog', also: 'cog, brass cog, gear, gearwheel', of: 'brass', size: [2, 2, 0.4], kg: 0.01, hidden: true, desc: 'A little brass cog no bigger than a shirt button, with one tooth broken off. It is not from anything you know. You are quite sure. You check again anyway.' },
          bowl: { cls: 'Container', name: 'dog bowl', also: 'bowl, dog bowl, water bowl', of: 'tin', size: [18, 18, 6], kg: 0.3, holds: 1, desc: 'A tin bowl with SPROCKET scratched on it with a nail.' }
        }
      },
      strongroom: {
        terrain: { like: 'cellar', ground: 'stone' },
        listen: 'nothing at all: bricks, and the silence of a place without air',
        smell: 'nothing',
        things: {
          rack: { cls: 'Fixture', name: 'rack of weights', also: 'rack, weights rack, brass weights', of: 'brass', size: [60, 20, 40], kg: 40, desc: 'A rack of brass weights, for the Telectroscope’s counterpoise, from sixteen pounds down to four ounces.' },
          whitewash: { cls: 'Fixture', name: 'whitewashed brick', also: 'brick, bricks, whitewash, walls', of: 'brick', size: [800, 600, 300], kg: 99999, many: true, desc: 'Whitewashed brick, vaulted, dry as paper. Nothing has breathed down here in months, until you didn’t.' }
        }
      }
    },

    // what they are like with things, for taking, asking and trading (keepers-world.js: Person)
    traits: {
      dimity: { hobbies: 'polishing brass until it sings', vices: 'listening at doors', favorites: 'keepsake flower', notice: 0.9, generous: 1 },
      pim: { hobbies: 'taking things apart and putting them back, mostly', vices: 'pockets full of other people’s screws', favorites: 'toy tool', kin: { tolley: 'her grandfather' }, calls: { tolley: 'Grandad' }, notice: 0.8, theft: 'laughs', generous: 1 },
      tolley: { hobbies: 'his rounds, and the naps between them', vices: 'bread and dripping, and dozing on duty', favorites: 'bread food', kin: { pim: 'his grandchild' }, calls: { pim: 'our Pim' }, notice: 0.45 },
      isabeau: { hobbies: 'the Weather Organ; tinkering until dawn', vices: 'forgetting to eat', favorites: 'instrument tool', notice: 0.6 },
      cottle: { hobbies: 'money, and other people’s money', vices: 'brandy, before noon', favorites: 'spirits gold', notice: 0.85, theft: 'fierce', generous: -2 },
      butler: { hobbies: 'service', vices: 'none whatever', favorites: 'tool', kin: { cottle: 'its owner' }, notice: 0.9,
        say: { heavy: 'SHALL I CARRY THAT FOR YOU, SIR OR MADAM?', careful: 'PLEASE HANDLE THAT WITH CARE.', fav: 'A FINE ITEM.', mine: 'THAT IS MINE.', kin: 'THAT IS THE PROPERTY OF SIR AMBROSE COTTLE.', host: 'PLEASE RETURN THAT ITEM TO ITS PLACE.',
          lend: 'PLEASE RETURN IT WHEN YOU ARE FINISHED.', laugh: 'HA. HA. HA.', look: 'HOW INTERESTING. HOW VERY INTERESTING.', talk: 'PLEASE CONTINUE. I AM LISTENING.', joke: 'HA. HA. HA. A VERY GOOD ONE.', flatter: 'YOU ARE TOO KIND, SIR OR MADAM.', wise: 'I NEVER TIRE, AND I NEVER LOOK AWAY.',
          yes: 'CERTAINLY, SIR OR MADAM.', no: 'I AM AFRAID I CANNOT ALLOW THAT.', notMine: 'THAT IS NOT MINE TO GIVE.', any: 'THAT IS NOT MY CONCERN.', never: 'NEVER.', deal: 'AGREED.', noDeal: 'I MUST DECLINE.',
          free: 'PLEASE TAKE IT. THERE IS NO CHARGE.', more: 'THAT IS INSUFFICIENT.', cant: 'I CANNOT ACCEPT THAT.', dunno: 'I DO NOT KNOW.', nobody: 'IT BELONGS TO NOBODY.', mineIs: 'IT IS MINE.', why: 'WHY DO YOU ASK?', whose: 'THAT BELONGS TO {NAME}.' } }
    },
    people: {
      dimity: {
        role: 'the night cleaner',
        attitude: 1,
        likes: 'keepsake tool flower',
        dislikes: 'spirits',
        smell: 'brass polish, carbolic soap and, very faintly, lavender water',
        height: 'a head shorter than you, stooped; you suspect she would be tall if she stood up',
        self: '@dimity: Me? I do the floors, love. Floors, brass, and the tea for the night people. There’s nothing to know about me.',
        weather: '@dimity: Fine and clear. It will be a lovely morning for it.',
        knows: {
          pim: '@dimity: Bless her. She’ll be somebody, that one, if they let her.',
          tolley: '@dimity: He’s a good man who does what he’s told. That’s the trouble with him.',
          isabeau: '@dimity: A clever girl, and an angry one. She has the right.',
          cottle: '@dimity: I have nothing to say about Sir Ambrose that a lady ought to say out loud.',
          butler: '@dimity: He’s a sad old thing, really. Only six things to say, and no one to say them to.'
        },
        gift: {
          w_booth_loupe: { say: 'She takes the loupe, and turns it in her shaking fingers, and for a moment her face is somewhere else.\n@dimity: I had one like this once. Thank you, dear.', att: 12 }
        },
        react: { thank: '@dimity: Get on with you.', compliment: '@dimity: Oh, go on. I’m a hundred and two.' },
        topics: {
          easter: { label: 'Easter', nouns: 'easter, came on at easter, how long', say: '@dimity: I came on at Easter. Before that? Oh, here and there. By the sea.' }
        }
      },
      pim: {
        role: 'the watchman’s grandchild',
        attitude: 2,
        likes: 'toy tool keepsake bread',
        dislikes: 'book',
        smell: 'pencil shavings, oil and currant buns',
        height: 'ten years old, and up to your shoulder in her cap',
        self: '@pim: I’m Pim. I’m going to be an engineer, and build a velocipede that actually flies, and Sir Ambrose can’t have it.',
        weather: '@pim: Clear. You can see three stars in a row through the roof, if you lie on your back. I do.',
        knows: {
          tolley: '@pim: Grandad’s the best grandad. He’s just afraid of things.',
          isabeau: '@pim: Miss Lark taught me what a bellows is for. It’s for everything.',
          dimity: '@pim: Mrs. Dimity hums all night. Always the same tune.',
          cottle: '@pim: He smells like a cigar that’s been to a funeral.',
          butler: '@pim: He knows six things to say. I taught him a seventh, but he won’t say it in front of Grandad.'
        },
        gift: {
          w_booth_loupe: { say: 'Pim screws the loupe into her eye at once and looks at everything in the Hall of Motion, one rivet at a time.\n@pim: Oh! It’s all screws! Everything is screws!', att: 15 },
          w_tea_buns: { say: 'Pim eats it in four bites.\n@pim: Thanks.', att: 8 }
        },
        react: { thank: '@pim: S’all right.', compliment: 'Pim goes pink and pretends to be very interested in the Velocipede.' }
      },
      tolley: {
        role: 'the night watchman',
        attitude: 0,
        likes: 'bread food',
        dislikes: 'clock',
        smell: 'lamp oil, damp wool and dog',
        height: 'a head taller than you, and broad as a door',
        self: '@tolley: Twenty years a watchman, miss. Banks, mostly. This is the first time anything’s gone missing on my watch.',
        weather: '@tolley: Clear, miss. A lovely night for it, if you like nights.',
        knows: {
          pim: '@tolley: She’s a good girl. Too clever for me by half.',
          dimity: '@tolley: Mrs. Dimity makes a good cup of tea. Can’t ask more than that of anybody.',
          isabeau: '@tolley: Miss Lark doesn’t like Sir Ambrose. Nobody does, miss. But he pays.',
          cottle: '@tolley: Sir Ambrose pays my wages, miss.',
          butler: '@tolley: Don’t like it. Never have.'
        },
        gift: {
          w_tea_buns: { say: 'Tolley takes it, and breaks it in two, and gives the bigger half to Sprocket.\n@tolley: Much obliged, miss.', att: 10 }
        },
        react: { thank: '@tolley: Just doing my job, miss.', compliment: '@tolley: Get away.' }
      },
      isabeau: {
        role: 'the inventor of the Weather Organ',
        attitude: 1,
        likes: 'tool instrument',
        dislikes: 'spirits',
        smell: 'machine oil, wet moss and violet cachous',
        height: 'a little taller than you',
        self: '@isabeau: Isabeau Lark. Engineer. Formerly of Theodora Vane’s workshop, Saltcombe. Currently of nowhere, and owed ten guineas’ worth of weather.',
        weather: '@isabeau: Outside? Clear. In here, a light drizzle, clearing by dawn. I can make it snow if you like. I won’t, it upsets the moss.',
        knows: {
          pim: '@isabeau: That child has better hands than I do.',
          tolley: '@isabeau: Tolley is a kind man in a cruel job.',
          dimity: '@isabeau: The cleaner? I never notice the cleaner. That’s rather the point of a cleaner, I suppose.',
          cottle: '@isabeau: Don’t get me started on Cottle.',
          butler: '@isabeau: Cottle bought him off a man in Leeds who built him to look after his mother. Now he says good evening to dust sheets.'
        },
        gift: {
          w_booth_loupe: { say: 'Isabeau looks at the loupe, and then at you, and puts it carefully in her top pocket.\n@isabeau: That’s Theodora’s. I’ll keep it for her.', att: 10 },
          w_booth_oilcan: { say: '@isabeau: Clock oil! Bless you. The Organ’s been squeaking in E.', att: 8 }
        },
        react: { thank: '@isabeau: Don’t thank me. Do something.', compliment: '@isabeau: I know.' },
        topics: {
          saltcombe: { label: 'Saltcombe', nouns: 'saltcombe, workshop, sea', badge: true, say: '@isabeau: Four years I was in Theodora’s workshop at Saltcombe. Sea in every window. She’d make you file a gear wheel twenty times until it was perfect, and then she’d say, Good. Now again. I have never been so happy.' }
        }
      },
      cottle: {
        role: 'the financier',
        attitude: -1,
        likes: 'spirits',
        dislikes: 'toy',
        smell: 'cigars and bay rum',
        height: 'about your height, and three times as wide',
        self: '@cottle: Sir Ambrose Cottle. Banking, foundries, patents. I own the future, miss. I buy it a piece at a time.',
        weather: '@cottle: The weather is fine. Everything is fine. It will be finer still at five o’clock.',
        knows: {
          tolley: '@cottle: Tolley is paid to look. Let him look.',
          isabeau: '@cottle: Miss Lark should be grateful. Most people in her position are.',
          dimity: '@cottle: Who?',
          pim: '@cottle: The boy? Tolley’s boy?',
          butler: '@cottle: A good investment. He never asks for a holiday.'
        },
        react: { thank: '@cottle: Hm.', compliment: '@cottle: Naturally.' }
      },
      butler: {
        role: 'an exhibit',
        attitude: 0,
        likes: 'tool',
        dislikes: 'water',
        smell: 'hot brass and steam',
        height: 'seven feet tall',
        self: '@butler: I AM THE STEAM BUTLER. I NEVER TIRE.',
        weather: '@butler: A PLEASANT EVENING, SIR OR MADAM.',
        knows: {
          cottle: '@butler: I AM THE PROPERTY OF SIR AMBROSE COTTLE.',
          pim: '@butler: THE SMALL ONE OILS MY KNEES. I HAVE NO WORD FOR WHAT SHE IS TO ME.',
          tolley: '@butler: THE WATCHMAN SAYS GOOD NIGHT TO ME. NOBODY ELSE DOES.'
        },
        gift: {
          w_booth_oilcan: { say: 'The Steam Butler takes the oil can on its salver, and its eyes glow a little brighter.\n@butler: THANK YOU, COUSIN.', att: 15 }
        },
        react: { thank: '@butler: VERY GOOD, SIR OR MADAM.', compliment: '@butler: VERY GOOD, SIR OR MADAM.' }
      }
    },

    // Things everyone has an answer for.
    lore: {
      exposition: { nouns: 'exposition, grand exposition, the exposition, opening, opening day, marvels',
        say: '@{who}: The Grand Exposition of Marvels. Four hundred wonders of the age, and it opens at sunrise.',
        by: {
          pim: '@pim: Four hundred machines! I’ve seen all of them. Some twice.',
          isabeau: '@isabeau: Four hundred marvels, and half of them Cottle’s. The other half will be, by Christmas.',
          tolley: '@tolley: Doors open at five, miss, and not a minute before.',
          dimity: '@dimity: All those clever things. And somebody has to dust every one of them.'
        } },
      brannock: { nouns: 'brannock, the city, city, town',
        say: '@{who}: Brannock: foundries, bridges and smoke, and the Glass Palace sitting on top of it all like a cake cover.' },
      ironbridge: { nouns: 'ironbridge, ironbridge consortium, consortium, the consortium',
        say: '@{who}: The Ironbridge Consortium? Foundries and guns. I wouldn’t know more than that.',
        by: {
          isabeau: '@isabeau: Ironbridge makes guns, and the engines that pull the guns, and lately, I hear, the men to fire them, out of brass. You can guess why they want you.'
        } },
      palace: { nouns: 'palace, glass palace, the palace, the glass palace, building, glass house',
        say: '@{who}: The Glass Palace. Ninety thousand panes of glass, and every one of them leaks when it rains.',
        by: {
          tolley: '@tolley: Ninety thousand panes, miss, and I hear every one of them creak. Thirty years I’ve walked it. It still makes my neck go cold at night.',
          cottle: '@cottle: My Palace. I built it, I own it, and tomorrow the whole country walks through it and pays a shilling to do so.',
          pim: '@pim: It’s the biggest room in the world. Grandad says that isn’t true, but nobody’s shown me a bigger one.',
          isabeau: '@isabeau: A greenhouse for marvels. Cottle grows money in it.',
          dimity: '@dimity: Ninety thousand panes, and I’ve dusted every one I can reach.'
        } },
      thinking_engine: { nouns: 'thinking engine, the engine, engine, calculating engine',
        say: '@{who}: The Thinking Engine. Feed it a card with a question on it, and it tells you where anybody is. People say it’s never wrong.',
        by: {
          pim: '@pim: It knows where everybody in the Palace is, from the doors and the floor plates and the gas meters. You punch a name on a card, A is one and B is two, and it prints where they are.',
          isabeau: '@isabeau: Cottle had it built to keep an eye on his own exhibitors. It counts footsteps. Ask it the right question, on the right card, and it will tell you.'
        } },
      antwerp: { nouns: 'antwerp, the widow, widow, belgium',
        say: '@{who}: Antwerp? Over the water. Diamonds, and widows who sell them too cheap.',
        by: { isabeau: '@isabeau: The lens belonged to a lens-grinder’s widow in Antwerp. Cottle paid her a tenth of what it was worth, and she has been writing to the newspapers ever since. Nobody prints the letters.' } },
      bank: { nouns: 'bank, brannock and counties, counties, the bank, draft, money',
        say: '@{who}: The Brannock and Counties Bank. Solid as a safe, and about as friendly.',
        by: { isabeau: '@isabeau: My bank. They’ll pay that draft to whoever holds it, no questions. That’s rather the point of it.' } },
      leeds: { nouns: 'leeds, the north, man in leeds',
        say: '@{who}: Leeds? A long way north. Wool, and rain.',
        by: { isabeau: '@isabeau: The Steam Butler was built in Leeds by a man who wanted somebody to look after his mother when he was at the mill. She died, he went bankrupt, and Cottle bought the Butler for scrap.' } }
    },

    // ------------------------------------------------------------------ the story’s own things
    items: {
      ticket: { of: 'card', size: [4, 6, 0.05], kg: 0.002 },
      // your own hand: what it is made of is the twist, kept back until the blueprint says it
      lefthand: { of: 'brass', size: [9, 4, 19], kg: 0.6, conceal: { made: '!solved:blueprint' },
        verbs: {
          feel: [{ if: '!solved:blueprint', say: 'You press the fingers of your right hand into the palm of your left, through the glove. It doesn’t feel them. Cold, under the kid, and firmer than a hand has any business being.' },
            'Brass under the gray kid, cool and exact, every joint just where it should be.'],
          knock: [{ if: '!solved:blueprint', say: 'You rap the back of your gloved hand with your knuckles. It doesn’t feel it. It makes a small, careful sound, like knocking on a door with a coat hung over it.' },
            'You rap your own brass knuckles. A small clean note, like a spoon on a bell.'],
          weigh: [{ if: '!solved:blueprint', say: 'You can’t very well weigh your hand without the rest of you. It hangs heavier than the right one, though. Numb things do.' },
            'You can’t very well weigh your hand without the rest of you. Heavier than the right one. Now you know why.'],
          close: [{ if: 'solved:wrist', say: 'You make a fist. It closes all the way now, quick and exact, and opens again when you ask.' },
            'You make a fist. The fingers close halfway, a beat behind the right, and stop. Something in the wrist clicks, softly.']
        } },
      photo: { is: 'photograph', size: [10, 14, 1], kg: 0.15 },
      teacup: { is: 'cup', tags: 'drink' },
      biscuit: { is: 'biscuit' },
      gazette: { is: 'newspaper' },
      blueprint: { is: 'paper', size: [90, 60, 0.1], kg: 0.05 },
      windkey: { of: 'brass', size: [3, 1, 8], kg: 0.04 },
      pocketbook: { of: 'leather', size: [10, 16, 2], kg: 0.15 },
      withdrawal: { is: 'paper' },
      billofsale: { is: 'paper' },
      assignment: { is: 'paper' },
      tape: { of: 'paper', size: [40, 1.5, 0.05], kg: 0.002 },
      lens: { of: 'glass', size: [18, 18, 6], kg: 10.5 },
      draft: { is: 'paper' }
    },
    features: {
      mirror: { is: 'mirror' },
      pegs: { cls: 'Fixture', of: 'brass', size: [800, 10, 20], kg: 40 },
      bench: { is: 'bench' },
      counter: { is: 'counter' },
      desk: { is: 'desk' },
      gazettes: { cls: 'Fixture', of: 'paper', size: [40, 30, 40], kg: 15 },
      doors: { is: 'door' },
      safe: { cls: 'Cabinet', of: 'iron', size: [70, 60, 100], kg: 600 },
      wastebasket: { is: 'basket' },
      patents: { cls: 'Fixture', of: 'paper', size: [300, 2, 60], kg: 10 },
      telephone: { is: 'telephone' },
      plinth: { cls: 'Fixture', of: 'granite', size: [120, 120, 130], kg: 3000 },
      lift: { cls: 'Machine', of: 'iron', size: [200, 200, 250], kg: 2000 },
      sawdust: { is: 'dust' },
      sheets: { cls: 'Fixture', of: 'cloth', size: [800, 400, 300], kg: 50 },
      scraps: { cls: 'Fixture', of: 'paper', size: [100, 100, 1], kg: 0.05 },
      workbench: { is: 'workbench' },
      celesta: { is: 'piano' },
      automata: { cls: 'Fixture', of: 'brass', size: [150, 30, 100], kg: 20 },
      cart: { cls: 'Fixture', of: 'brass', size: [90, 50, 100], kg: 30 },
      palms: { is: 'plant' },
      velocipede: { cls: 'Fixture', of: 'silk', size: [400, 300, 200], kg: 60 },
      omnibus: { cls: 'Fixture', of: 'iron', size: [700, 250, 300], kg: 5000 },
      organ: { is: 'piano' },
      telescope: { cls: 'Fixture', of: 'brass', size: [1500, 80, 80], kg: 2000 },
      engine: { cls: 'Machine', of: 'brass', size: [300, 100, 300], kg: 4000 },
      railing: { is: 'railing' },
      valves: { cls: 'Fixture', of: 'iron', size: [400, 100, 300], kg: 900 },
      hatch: { is: 'door' },
      sprocket: { is: 'dog' },
      sprocket2: { is: 'dog' },
      crates: { is: 'crate' },
      pedestal: { cls: 'Fixture', of: 'brass', size: [60, 60, 100], kg: 200 },
      crowd: { cls: 'View', of: 'air', size: [4000, 2000, 200], kg: 0 }
    },

    // ------------------------------------------------------------------ oddities
    eggs: [
      { say: ['tick tock', 'tick-tock', 'tick'], text: 'You say it under your breath, and something in your chest agrees with you, four times a second.' },
      { say: ['am i human', 'am i alive', 'what am i'], if: '!solved:blueprint', text: 'What a question. Of course you are. Aren’t you?' },
      { say: ['am i human', 'am i alive', 'what am i'], if: 'solved:blueprint', text: 'You are No. 47, a likeness, wound at the back, with a music cylinder for a heart. Whether that is alive is a question for philosophers. You find you have no time for philosophers tonight.' },
      { say: ['who am i', 'what is my name'], if: '!named', text: 'You have a name. You are almost sure you have a name. It is on the tip of your tongue, where your tongue would be, if it were a tongue.' },
      { say: ['check my pulse', 'take my pulse', 'feel my pulse'], text: 'You put two fingers to your wrist, through the glove. There’s no pulse. There’s a tick, a little under four to the second, steady as a good watch.' },
      { say: ['hold my breath'], text: 'You hold your breath. You hold it for a minute. Five. Ten. You let it go out of boredom, not need.' },
      { say: ['look at my hands', 'look at hands'], if: '!solved:blueprint', text: 'Gray kid gloves, a little worn at the fingertips. Your left hand is still numb. You don’t take the gloves off. You don’t want to, though you couldn’t say why.' },
      { say: ['ring for tea', 'order tea', 'cup of tea'], text: 'Somewhere in the Palace, a teacup rattles on a saucer, as if in answer.' },
      { say: ['fly the velocipede', 'ride the velocipede', 'pedal the velocipede'], if: 'in:motion', text: 'It hangs from the roof on cables, and it is bolted to them. Nothing Sir Ambrose owns is allowed to fly.' },
      { say: ['make it snow', 'play in b flat'], if: 'in:wonders', text: 'You press one key of the Weather Organ, very softly. A single snowflake comes down out of the little cloud and lands on the moss, and melts. Isabeau pretends not to see.' },
      { say: ['bow', 'bow to the butler'], if: 'in:motion', text: 'You bow to the Steam Butler. It bows back, lower, with a hiss of steam like a sigh.' },
      { say: ['curtsy', 'curtsey'], text: 'You curtsy, perfectly, without having to think about it at all. Somebody taught your knees that a long time ago.' },
      { say: ['sing the saltcombe air', 'hum the saltcombe air'], if: 'clue:hummed', text: 'You hum it: up, and up, to the top of the hill, and home again. Something in your chest hums along a beat behind, like a cat purring.' },
      { say: ['wind the clock', 'wind the great clock'], text: 'The great clock is forty feet up and wound from inside the tower. Nobody needs to wind it for a week. Lucky clock.' }
    ]
  };
  root.__KeepersWorlds = root.__KeepersWorlds || {};
  root.__KeepersWorlds.likeness = W;
  if (typeof module !== 'undefined' && module.exports) module.exports = W;
})(typeof window !== 'undefined' ? window : globalThis);
