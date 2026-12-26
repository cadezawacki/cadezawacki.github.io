/* The world of "A Murder in Miniature" (keepers-story-nutshell.js): what is in its rooms, and who its people are. */
(function (root) {
  'use strict';

  var W = {
    implicit: false, hours: 12,

    // A clear, hard Sunday evening and night; an inch of snow before Monday’s class; dusk again.
    weather: [
      { is: 'clear', if: 'ch>=5', temp: 'freezing',
        sky: 'A green and rose sky going out behind the chapel, one star, and an inch of snow turning blue.',
        night: 'One star, and then a good many, and an inch of snow holding what is left of the light.',
        inside: 'Through the glass: an inch of snow, going blue, and the last of the light behind the chapel.' },
      { is: 'fair', if: 'ch=4', temp: 'freezing',
        sky: 'A white morning, with the sun coming and going, and now and then one flake, by itself, as if it had been left off the list.',
        night: 'Dark still, and very quiet, with a little snow in it.',
        inside: 'Snow light, as even as paper, with the sun coming and going in it.' },
      { is: 'clear', temp: 'freezing',
        sky: 'The end of a clear, cold afternoon, with the light going out of it from the edges.',
        night: 'A clear, hard, cold night, full of stars, with a paring of moon over the chapel.',
        inside: 'Black glass, and your own face in it, and past that a few hard stars.' }
    ],

    rooms: {
      // ------------------------------------------------------------ the top of the tower
      workshop: {
        terrain: { like: 'tower', floor: 'wood', walls: 'wood', over: 'wood', windows: true },
        listen: [{ if: 'scare_on !scare_lit', say: 'somebody else’s breathing, quite even' }, { if: 'ch=4', say: 'eleven people trying to be quiet in boots' }, 'a hum on one note from under the table, and the wind trying the corners of the roof'],
        smell: [{ if: 'ch>=5', say: 'coal smoke, wet coats and basswood' }, 'basswood, hide glue and cold iron'],
        things: {
          bench: { is: 'workbench', name: 'workbench', also: 'bench, long bench', of: 'pine', size: [420, 60, 84], kg: 95, take: false,
            fixedText: 'It was built up here, out of planks that came up through the window in 1919. It will go when the tower goes.',
            desc: [{ if: 'ch=0', say: 'You can see one end of it, by the light of the little house. The rest is somewhere over there, being long.' }, 'It runs the whole of the west wall, as scarred as a school desk and a good deal tidier. Everything on it lies square to the edge, in the order in which you would want it.'],
            feel: 'smooth in one place, about as wide as a small woman’s elbows', fine: 'cuts so fine that they look like grain',
            under: { text: 'Under the bench, on a nail where a hand would find it without looking, hangs a peppermint-striped paper bag of butterscotch, two-thirds gone. So she did have a vice.', reveals: 'butterscotch', again: 'A nail, and the smell of butterscotch.' } },
          butterscotch: { art: 'satchel', is: 'cake', name: 'bag of butterscotch', also: 'butterscotch, bag of butterscotch', portions: 4, of: 'sugar', size: [10, 6, 14], kg: 0.12, hidden: true, tags: 'food sweet',
            desc: 'A little paper bag with a few squares of butterscotch in it, stuck together in a companionable way.',
            emptyDesc: 'A little paper bag, with a shine on the inside where the butterscotch was.',
            taste: 'Burned sugar and butter. She always had one in her cheek on Mondays. You had thought it was disapproval' },
          stool: { art: 'nut_w_stool', if: 'ch>=1', is: 'stool', name: 'worn stool', also: 'stool, her stool, dish', size: [34, 34, 58], kg: 3,
            desc: 'A plain pine stool. The seat has been worn to a dish by one person sitting very still.',
            verbs: { sit: 'You sit down on it, the way you’d sit on the edge of somebody’s bed. It’s exactly the right height for the work, and exactly the wrong height for you.' } },
          rule: { if: 'ch>=1', is: 'ruler', name: 'steel rule', also: 'ruler, rule, scale rule', of: 'steel', size: [30, 3, 0.1], kg: 0.05,
            desc: 'A twelve-inch steel rule, marked off in sixty-fourths, and worn blank at the end where she started.',
            fine: 'a second row of marks, scratched in by hand between the first, for when a sixty-fourth was too coarse' },
          tweezers: { art: 'nut_w_tweezers', if: 'ch>=1', name: 'tweezers', also: 'her tweezers, pair of tweezers', cls: 'Prop', of: 'steel', many: true, size: [1, 1, 12], kg: 0.02, tags: 'tool instrument',
            desc: 'Watchmaker’s tweezers, with a bit of blue thread wound around the grip where it had started to bite.',
            feel: 'cold, and lighter than you’d think, and a perfect fit for a smaller hand' },
          red_pencil: { if: 'ch>=1', is: 'pencil', name: 'red pencil', also: 'pencil', desc: 'A red pencil, sharpened with a knife to a point you could mend a watch with. There are larkspurs in it, about four hundred, all used.' },
          ink: { if: 'ch>=1', is: 'inkwell', name: 'bottle of India ink', also: 'ink, india ink, ink bottle', of: 'glass', desc: 'A square bottle of India ink with a cork in it, and a pen laid across the top, wiped.' },
          pins: { art: 'nut_w_pins', if: 'ch>=1', name: 'pincushion', also: 'pins, pin, cushion of pins', cls: 'Prop', of: 'cloth', size: [7, 7, 4], kg: 0.05, tags: 'useful',
            desc: 'A pincushion in the shape of a tomato. The pins are in it in order of size.' },
          hand_lens: { if: 'ch>=1', is: 'magnifying glass', name: 'lens on an arm', also: 'big lens, jointed arm, lens on an arm, bench loupe, bench glass', of: 'glass', size: [14, 40, 40], kg: 2.4, take: false,
            fixedText: 'It’s clamped to the bench with three screws. She didn’t hold with things that wandered.',
            desc: 'A lens as big as a saucer on a jointed brass arm, screwed to the bench. You look through it at the back of your own hand, and wish you hadn’t.' },
          cord: { name: 'brown cord', also: 'cord, electric cord, plug', cls: 'Fixture', of: 'cloth', size: [2, 2, 900], kg: 3, take: false, bolted: true,
            fixedText: 'It’s stapled to the floorboards, and it’s what the little house lives on.',
            desc: 'A brown cloth-covered cord. It comes up through a hole by the hatch, runs along the baseboard, neatly stapled, and goes in under the table. Harlan Thrale never wired the upstairs, so Ezekiel ran her a line up from the pantry one Sunday, while Harlan was at church. It’s the only electricity above the ground floor, and it all goes to people two inches high.' },
          hummer: { name: 'black box', also: 'hum, humming, bell transformer', cls: 'Fixture', of: 'iron', size: [14, 10, 10], kg: 3, take: false, bolted: true,
            fixedText: 'It’s screwed to the underside of the table, and warm, and busy.',
            desc: 'A black iron box, screwed up under the table, with a hum in it. House current goes in at one end, and at the other end it comes out small enough for a lamp the size of a grain of wheat.',
            sound: 'One note, a little flat of B. After a while you stop hearing it. After a while longer you’d miss it.' },
          bits: { name: 'furniture in the little rooms', also: 'little things, bits of furniture, little curtains, curtains, little sofa, sofa, little ledgers, ledgers, pegs, little coats, little spoons, spoons, teaspoons, cot, little cot, trunk, little trunk, little bed, bed, coverlet, washstand, hanger, mantel, springs, candlesticks, candle, clock, little clock, little lamps, tea set, little tea set, little looking-glass, looking-glass, picture frame, little frame', cls: 'Fixture', of: 'wood', many: true, size: [8, 4, 4], kg: 0.01, take: false, bolted: true,
            fixedText: 'It’s where she put it, to a sixty-fourth of an inch. You get as far as holding out two fingers, and take them back.',
            desc: 'Put your eye level with any of it and it stops being small. The drawers open. The lids lift. There’s a hem on the curtains with the stitches to scale, which means that she must have made the needle first.',
            feel: 'like touching somebody’s eyelid', fine: 'more of the same, and more behind that, down as far as you care to go' },
          little_cupboard: { name: 'little cupboard', also: 'cupboard, jam jar, broken jam jar, pantry shelves', cls: 'Fixture', of: 'pine', size: [12, 5, 24], kg: 0.3, take: false,
            fixedText: 'It’s part of the pantry, and the pantry is glued down.',
            desc: 'Part of Study No. 1: a cupboard as tall as your hand, with doors that open, and eleven jars behind them, and a clean ring where the twelfth stood.' },
          cat_drawing: { if: 'ch>=1', is: 'paper', cls: 'Picture', name: 'drawing of a cat', also: 'cat, crayon cat, childs drawing, crayon drawing', of: 'paper', size: [20, 0.1, 26], kg: 0.01, tags: 'keepsake',
            desc: 'A cat in orange crayon, by somebody of about six, signed LOUISA. It has a great deal of tail. You count the legs, since you’ve been told to. Five.', back: '“You are right. I counted Tibby again and it is four. Thank you. Louisa.”' },
          crusts: { if: 'ch>=1', is: 'bread', name: 'bag of crusts', also: 'crusts, bread, bag, paper bag, sandwich', portions: 3, size: [14, 8, 16], kg: 0.1,
            desc: 'A paper bag with sandwich crusts in it. She ate the middles, and saved these for the sparrows, on Sundays, off the kitchen step.', emptyDesc: 'An empty paper bag, a little buttery. The sparrows will want to know.', taste: 'Four days old. The sparrows are welcome to them' },
          various: { if: 'ch>=1', is: 'jar', name: 'jar marked VARIOUS', also: 'various, various jar, jar marked various, odds and ends', holds: 0.6, size: [8, 8, 12], kg: 0.3,
            desc: 'It’s the only jar up here that sounds apologetic. Things that weren’t one of anything: she couldn’t file them, and she couldn’t throw them out.', text: 'VARIOUS. And under that, smaller: “(Sorry.)”' },
          coat_button: { name: 'brown coat button', also: 'coat button, my button, brown button, missing button', cls: 'Prop', of: 'bone', size: [2.4, 2.4, 0.4], kg: 0.004, in: 'various', tags: 'keepsake',
            desc: 'A brown coat button, with a bit of thread still in it. You look at it. You look down at your coat. She must have picked it up off the floor of this room in 1941, and she never said a word.',
            verbs: { wear: 'You hold it against the place. It’s yours, all right. You haven’t a needle; and you find you’d rather have it in your pocket.' } },
          half_marble: { name: 'half a marble', also: 'half marble, marble', cls: 'Prop', of: 'glass', size: [1.6, 1.6, 0.8], kg: 0.004, in: 'various', tags: 'toy', desc: 'Half a marble. There’s no knowing how you’d even do that.' },
          bent_key: { art: 'nut_w_pin', name: 'very bent pin', also: 'bent pin', cls: 'Prop', of: 'steel', size: [0.1, 0.1, 3], kg: 0.001, in: 'various', desc: 'A pin with a corner in it. She has kept it, you’d guess, as a warning to the others.' },
          bench_lamp: { is: 'lamp', name: 'bench lamp', also: 'lamp, oil lamp', if: 'ch>=1', lit: true, take: false, fixedText: 'You’ve carried it all over the house by the handle, and brought it back. Leave it here a minute. The dark’s bigger in this room.', size: [16, 16, 36], kg: 1.3,
            desc: 'A plain tin oil lamp with a wire handle. It lives on the bench, and this evening it’s been getting about.' },
          rafters: { if: 'ch>=1', name: 'roof beams', also: 'rafters, beams, roof beam', cls: 'Fixture', of: 'oak', many: true, size: [400, 20, 20], kg: 200, take: false, bolted: true, desc: 'Chestnut, pegged, and as black as a stove. It’s the one place up here that she never labeled.', fixedText: 'They’re holding the roof up.' },
          ladder_stair: { is: 'stairs', name: 'ladder-stair', also: 'stairs, stair, hatch, stair down', of: 'pine', desc: 'Half a stair and half a ladder. It comes up through a hatch in the floor, and it makes everybody arrive head first, looking surprised.', bolted: true },
          apple: { is: 'apple', name: 'trooper’s apple', also: 'apple', if: 'ch=4', take: false, fixedText: 'He’d give it to you like a shot. And then he’d have nothing to do with his hands.', desc: 'A very red apple, polished on somebody’s sleeve. It’s being held behind a back.' },
          hats: { is: 'hat', name: 'troopers’ hats', also: 'hats, hat', many: true, if: 'ch=4', take: false, fixedText: 'There’s a trooper on the inside edge of every one of them.', desc: 'Eleven stiff-brimmed hats, all under the same arm. They must practice.' },
          notebooks: { is: 'notebook', name: 'new notebooks', also: 'notebooks, notebook, new notebook', many: true, if: 'ch=4', take: false, fixedText: 'You know what it is to have your notebook taken off you by a detective. You leave them be.', desc: 'Eleven new notebooks, open at the first page. Ten of them are still clean.' },
          chairs_nora: { is: 'chair', name: 'chairs from downstairs', also: 'kitchen chairs, dining chairs', many: true, if: 'ch=4', take: false, fixedText: 'There’s a member of the household on every one of them.', desc: 'Nora has carried up what chairs there were. She has put a folded newspaper under the short leg of the one by the window.' },
          little_fire: { is: 'fireplace', name: 'little fire', also: 'fire, coals, flame', if: 'ch>=5', size: [20, 20, 20], kg: 30, desc: 'A small, steady, sensible fire. It’s what that stove was for.', bolted: true }
        }
      },

      // ------------------------------------------------------------ the larkspurs
      passage: {
        terrain: { like: 'corridor', floor: 'wood', walls: 'plaster', windows: false },
        listen: [{ if: 'room_open', say: 'a shut-up room getting used to the air' }, 'your own feet, and the lamp fluttering on its bracket, and then nothing, for forty feet'],
        smell: 'lamp oil, lavender and old wallpaper',
        things: {
          lamp: { is: 'lamp', name: 'lamp on the bracket', also: 'lamp, oil lamp, bracket, lamp bracket, wall lamp', lit: true, take: false, bolted: true, fixedText: 'It’s screwed to the wall. Harlan Thrale worked out what it cost to carry a lamp the length of this passage, and put one here instead.',
            desc: 'An oil lamp with a tin reflector behind it, on an iron bracket. The larkspurs nearest to it have gone brown at the edges, like toast.' },
          runner: { is: 'rug', name: 'red runner', also: 'carpet, runner, stair carpet', size: [80, 900, 1], kg: 14,
            desc: 'A long red runner. It’s worn down the middle, as you’d expect; and there’s a second path, much fainter, close in along the east wall, about as wide as one person’s bare feet.',
            under: 'Dust, and a flattened larkspur. Paper, of course.' },
          blue_door: { is: 'door', name: 'Blue Room door', also: 'white door, bedroom door', desc: 'A white paneled door, a little newer than its frame. The handle is cold and the hinges have been oiled, by somebody who’d rather not wake whoever’s asleep in there, or whoever’s asleep and out here.' },
          ladder_stair: { is: 'stairs', name: 'ladder-stair', also: 'stairs, stair, ladder, hatch, tower stair', of: 'pine', bolted: true, desc: 'It goes up through a hatch into the workshop. There’s a rope for a handrail, with a knot in it at the height of a small woman’s hand.' },
          tax_book: { is: 'book', name: 'book about taxation', also: 'book, taxation, tax book, bookmark', owner: 'everett', size: [16, 24, 5], kg: 1.1,
            desc: '“Principles of Municipal Taxation,” left on the end of the linen chest with a dance card for a bookmark. He’s on page eleven. It’s due back at the library in 1946.',
            text: '“The reader may ask, at this point, why the matter should be of interest.” In pencil, in the margin: “Yes.”' },
          sprig: { is: 'flowers', name: 'dead sprig', also: 'sprig, lavender, sprig of lavender', size: [2, 2, 14], kg: 0.005, desc: 'Lavender, once. It comes out of a pillowcase in the linen chest with most of its flowers in your hand.', smell: 'soap, summer and a very long time ago' },
          loose_paper: { art: 'nut_w_curl', name: 'curl of wallpaper', also: 'curl of paper, scrap of wallpaper, scrap', cls: 'Prop', of: 'paper', size: [9, 0.1, 6], kg: 0.002, if: 'solved:paper', desc: 'A curl of the larkspur paper, blue on one side and brown on the other, with nine years of paste gone to powder on the back.' },
          stamp_edge: { name: 'torn edge', also: 'fringe, torn paper, stamp', cls: 'Fixture', of: 'paper', size: [90, 0.1, 210], kg: 0.1, take: false, if: 'room_open', desc: 'Torn paper, all the way around the door, white and ragged. It looks as if somebody had put a stamp on the room and mailed it, a long time ago, and it had only now arrived.' },
          pillow_sentry: { art: 'nut_w_blanket', name: 'folded blanket', also: 'blanket, everetts blanket', cls: 'Prop', of: 'wool', size: [40, 50, 12], kg: 1.8, owner: 'everett', desc: 'A gray blanket, folded into a square, on the floor beside the Blue Room door. Somebody sits up here at night. By the state of the blanket, he doesn’t sit up all that long.' },
          chest_gap: { name: 'gap under the linen chest', also: 'under the chest, chest legs, gap', cls: 'Fixture', of: 'wood', size: [100, 40, 8], kg: 10, take: false, bolted: true, desc: 'Three inches of dark, between four turned feet. Nora’s broom goes in as far as a broom goes.',
            found: { text: 'You lie down on the runner and put your arm in up to the shoulder. Fluff; more fluff; and something small and cold and perfectly round, that has been there for thirty-five years at least.', reveals: 'marble', again: 'Fluff.' },
            under: { text: 'You lie down on the runner and put your arm in up to the shoulder. Fluff; more fluff; and something small and cold and perfectly round, that has been there for thirty-five years at least.', reveals: 'marble', again: 'Fluff.' } },
          marble: { name: 'blue marble', also: 'marble, glass marble', cls: 'Prop', of: 'glass', size: [1.8, 1.8, 1.8], kg: 0.006, hidden: true, tags: 'toy keepsake', desc: 'A blue glass marble with a twist of white in it. Somebody was sent to bed for this, once, and lay there listening to it roll.', fine: 'a chip the shape of a new moon', verbs: { throw: 'You let it go along the boards. It rolls the whole length of the passage, talking to itself, and comes to rest against the east wall. You fetch it back.' } },
          button_hook: { name: 'boot hook', also: 'hook, button hook, buttonhook', cls: 'Prop', of: 'steel', size: [1, 1, 18], kg: 0.03, desc: 'A buttonhook, hanging from the side of the linen chest on a loop of tape. Nobody has buttoned a boot in this house since 1920. Nobody has thrown out a buttonhook, either.' },
          jar_moth: { name: 'moth in a tumbler', also: 'moth, tumbler', cls: 'Creature', of: 'fur', size: [6, 6, 9], kg: 0.1, take: false, fixedText: 'It’s asleep, and somebody has gone to some trouble. Leave it.', desc: 'A brown moth under an upturned tumbler, on the lid of the linen chest, with a scrap of paper slid beneath it: “Asleep. Will put out in April. N.T.”', pet: 'It opens its wings, once, and shuts them again, like somebody checking the time.' }
        }
      },

      // ------------------------------------------------------------ the head of the stairs
      landing: {
        terrain: { like: 'stairwell', floor: 'wood', walls: 'plaster', windows: true },
        listen: [{ if: 'ch>=5', say: 'the tall clock, down there, going at it like somebody paid by the tick' }, 'the hall, a long way down, and nothing in it ticking'],
        smell: 'floor wax, wool and cold colored glass',
        things: {
          carpet: { is: 'rug', name: 'turkey carpet', also: 'carpet, rug, square of carpet', size: [280, 280, 1.5], kg: 22, desc: 'Red and blue and a good deal trodden on, with a border of things that might be camels. It was turned around in 1938, by the wear: the bald patch is at the wrong end.',
            fine: 'somebody’s patient darning, in four nearly right reds', under: 'Boards, waxed right up to the edge and no farther. Nora saves wax where nobody will see it, and tells people.' },
          stairs: { is: 'stairs', name: 'big stairs', also: 'stairs, staircase, thirteen stairs, stair', of: 'oak', bolted: true, desc: 'Thirteen of them, going down to the right, with a brass rod to each. The ninth one speaks. Everybody in the house knows to step over it, and nobody has ever mentioned it to a visitor.', sound: 'You put a foot on the ninth. It says something short.' },
          newel: { name: 'newel post', also: 'newel, post, knob', cls: 'Fixture', of: 'wood', size: [16, 16, 120], kg: 30, take: false, bolted: true, fixedText: 'It’s holding up the end of the rail.', desc: 'Mahogany, with a knob on it the size of a grapefruit, worn bright by everybody who ever swung around it in a hurry.', feel: 'like shaking hands with fifty years of people' },
          clock_top: { name: 'top of the tall clock', also: 'clock, tall clock, crown of the clock, dent, old dent', cls: 'View', of: 'wood', size: [60, 40, 10], kg: 100, desc: 'From up here it’s a flat black lid with some dust on it and an old dent. It’s not a side of itself that a clock expects to have looked at.' },
          stand_below: { name: 'umbrella stand, down there', also: 'umbrella stand, umbrella', cls: 'View', of: 'brass', size: [30, 30, 60], kg: 6, desc: 'Off to the left, at the foot of the stairs, a very long way from the clock.' },
          sconce: { is: 'lamp', name: 'sconce', also: 'lamp, wall lamp, wall sconce, oil lamp', lit: true, take: false, bolted: true, fixedText: 'It’s bolted to the wall, in case anybody should be tempted to read by it.', desc: 'A brass sconce with an oil lamp in it, turned down as low as it’ll go without being out.' },
          candlesticks: { is: 'candle', name: 'row of chamber candlesticks', also: 'candlesticks, candlestick, candles, chamber candlestick', many: true, of: 'tin', size: [12, 12, 10], kg: 0.2, desc: 'Tin candlesticks with loops for your finger, in a row on a shelf by the arch, for people to light themselves to bed with. Each has a name inked on the bottom. HARLAN is still in the row. He’d have liked to know that it hasn’t been used.' },
          plant_stand: { art: 'nut_w_table', is: 'table', name: 'plant stand', also: 'stand, flower stand', of: 'wicker', size: [35, 35, 80], kg: 2.5, desc: 'A wicker stand with a ring on the top where a pot used to be. It was a fern. It’s down in the garden room now, being dead with the others.',
            under: { text: 'You tip it up. Tucked into the wicker, where a hand might leave a thing while it looked for a key, there’s a dance program with a pencil on a silk string.', reveals: 'dance_card', again: 'Wicker.' } },
          dance_card: { is: 'paper', cls: 'Readable', name: 'dance program', also: 'dance card, dance program, little pencil', of: 'card', size: [6, 1, 9], kg: 0.01, hidden: true, tags: 'keepsake', desc: 'A folded card with a silk string and a pencil no longer than a match: “Alder Falls Volunteer Fire Company, Midsummer Ball, 1921.”', text: 'Twelve dances, with a line for a name beside each. On every line, in the same upright, exact small hand: “Sitting this one out. C.T.” Except the ninth. Beside the ninth it says “Oh, very well.”' },
          pew: { name: 'window seat', also: 'pew, seat, cushions', cls: 'Seat', of: 'oak', size: [120, 40, 45], kg: 30, take: false, fixedText: 'It’s built into the wall under the colored window.', desc: 'A narrow oak seat under the window, bought from the chapel when the chapel got new pews. Somebody has put a cushion on it, and two more in the corner. It’s still as comfortable as you’d suppose.', verbs: { sit: 'You sit. You feel an urge to be sorry for something, and it passes.' } },
          camel: { art: 'nut_w_camel', name: 'brass camel', also: 'camel, doorstop', cls: 'Prop', of: 'brass', size: [18, 8, 16], kg: 2.2, tags: 'toy keepsake', desc: 'A brass camel, holding the passage door open. It has been looking at the camels on the carpet for forty years and still can’t place them.' }
        }
      },

      // ------------------------------------------------------------ Philippa’s
      blueroom: {
        terrain: { like: 'bedroom', floor: 'wood', walls: 'plaster', windows: true },
        owner: 'philippa',
        listen: 'the bed, which has something to say about every move you make, and the ceiling, which hasn’t',
        smell: 'cold soot, cold cream and coffee',
        things: {
          bed: { is: 'bed', name: 'white iron bed', also: 'bed, iron bed, covers, bedclothes, mattress', of: 'iron', size: [140, 200, 110], kg: 60, desc: [{ if: 'ch>=5', say: 'A white iron bed, slept in, on purpose, by somebody lying down.' }, 'A white iron bed with its covers thrown back, as if she’d left in a hurry. Which she does, most nights, without noticing.'],
            under: { text: 'A pair of new slippers, side by side, and, pushed well back against the wall, a shoebox.', reveals: 'shoebox', again: 'The slippers, waiting to be thought of.' } },
          quilt: { art: 'nut_w_quilt', name: 'blue quilt', also: 'quilt, patchwork', cls: 'Prop', of: 'cotton', size: [60, 50, 20], kg: 2, owner: 'philippa', desc: 'A patchwork quilt in eleven blues. One of them is a green, and has been let stay.', feel: 'soft, and cold as a plate' },
          pillow: { art: 'nut_w_pillow', name: 'pillow', also: 'pillows', cls: 'Prop', of: 'cotton', size: [60, 40, 14], kg: 0.7, owner: 'philippa', desc: 'A pillow with hardly a dent in it.', smell: 'lavender, from being ironed with it' },
          slippers: { is: 'boots', name: 'pink slippers', also: 'slippers', many: true, of: 'wool', size: [22, 26, 8], kg: 0.2, owner: 'philippa', desc: 'Pink felt slippers, side by side, very new. Whoever goes out of that bed at night, it isn’t anybody who thinks of slippers.' },
          shoebox: { art: 'box', name: 'shoebox of timetables', also: 'shoebox, shoe box, timetables, timetable, railroad timetables', cls: 'Readable', of: 'card', size: [30, 18, 11], kg: 0.9, hidden: true, owner: 'philippa', desc: 'A shoebox with a pink ribbon around it, in a very good bow. “PLACES,” says the lid. There are eleven railroad timetables in it, and not one of them is from this continent. Certain trains have been underlined. They’re all night trains.', text: '“Oulu, dep. 22.40. Sleeping car.” Beside it, in pencil: “Ha!”',
            found: { text: 'You go through them, from Bergen to Vladivostok. Between Oslo and Oulu, there’s a postcard.', reveals: 'postcard', again: 'Trains, and trains, and trains.' },
            verbs: { open: { text: 'You undo the bow. (You’ll never get it as good again.) Timetables; and between Oslo and Oulu, a postcard.', reveals: 'postcard', again: 'Trains, and trains, and trains.' } } },
          postcard: { name: 'postcard of a harbor', also: 'postcard, helsinki', cls: 'Picture', of: 'card', size: [14, 0.1, 9], kg: 0.005, hidden: true, tags: 'keepsake', desc: 'A postcard: a white harbor, and a white church, and a sky that goes on being light. HELSINKI, it says, at midnight in June.', back: '“Dear E., I have got as far as the front gate. Do come. P.” It has a stamp on it. It was never mailed.' },
          bed_table: { art: 'nut_w_table', is: 'table', name: 'little bedside table', also: 'table, bedside table, night table', of: 'wood', size: [36, 36, 62], kg: 4, desc: 'A little table with three rings on it: one new, on the one side, and two very old ones on the other.' },
          coffee: { is: 'coffee', name: 'cold cup of coffee', also: 'coffee, cup, cup of coffee, cup of cold coffee', portions: 2, owner: 'philippa', desc: 'Nora’s coffee, black. There’s enough of it in there to keep a horse up.', emptyDesc: 'An empty cup, with a brown tide line.', taste: 'Strong enough to strip a door. It’s working already' },
          saucer: { is: 'plate', name: 'saucer', also: 'little saucer', size: [14, 14, 2], kg: 0.15, desc: 'A saucer, by the box of powders, where she puts the empty papers. She smooths them flat first. They’re pretty, she thinks, for what they are.' },
          basin: { fill: 'a little water, with ice on it', is: 'bowl', name: 'basin and pitcher', also: 'basin, pitcher, jug, soap', of: 'ceramic', size: [40, 40, 30], kg: 3.5, desc: 'A basin and pitcher with a blue rim, for a house with no pipes above the ground floor. (Pipes, Harlan used to say, were how it started.) The water in the pitcher has a skin of ice as thin as a watch glass.' },
          water: { name: 'water in the pitcher', also: 'water, ice', cls: 'Substance', of: 'water', size: [16, 16, 16], kg: 2, take: false, desc: 'Clean, and so cold that it looks heavier than water.', verbs: { drink: 'You take a mouthful out of your hand. It goes down like a nail.' } },
          mirror: { is: 'mirror', name: 'washstand mirror', also: 'mirror, looking-glass, looking glass', of: 'glass', size: [40, 3, 60], kg: 5, take: false, desc: 'A mirror in a gilt frame, spotted like a trout. You look as you’d expect. You could do with a comb.' },
          fan: { art: 'nut_w_fan', name: 'paper fan', also: 'fan, cobweb, web', cls: 'Prop', of: 'paper', size: [50, 4, 30], kg: 0.05, desc: 'A pleated paper fan, standing in the grate where a fire would go. A spider has taken the lease on it and joined two of the pleats together.' },
          coal_dust: { name: 'scatter of black dust', also: 'dust, black dust, trail, crumbs', cls: 'Substance', of: 'coal', size: [200, 30, 0.1], kg: 0.05, take: false, desc: 'A few black crumbs, and then a few more, in the direction of the door. Nora has seen them. They’re on her list, under “after Monday.”' },
          window: { is: 'window', name: 'bedroom window', also: 'window, sash', many: false, desc: 'One tall sash window, over the bed, with a brass catch, and a second catch above it that a sleeper wouldn’t think of.' },
          drapes: { is: 'curtain', name: 'white curtains', also: 'curtains, curtain, drapes', many: true, desc: 'White cotton, darned in white. You’d have to hold one of them up to the lamp to find the place.' },
          novel: { is: 'book', name: 'library book', also: 'book, novel, page', owner: 'philippa', desc: '“The Sleeper in the Lighthouse,” with a hairpin at page two hundred. She reads the end first, to make sure, and then goes back and is surprised all the same.', text: '“‘I put it to you,’ said the Inspector, ‘that you were never in Grimsby at all.’”' },
          wedding: { name: 'wedding picture', also: 'wedding, framed picture', cls: 'Picture', of: 'silver', size: [14, 2, 19], kg: 0.3, owner: 'philippa', desc: 'Everett, in a suit cut for his father, looking at Philippa as though she’d come out of a hat. Philippa is laughing at something to the left. 1941.', back: '“Ezekiel sneezed. P.”' }
        }
      },

      // ------------------------------------------------------------ the end room
      rosalind: {
        terrain: { like: 'bedroom', floor: 'wood', walls: 'plaster', windows: false },
        listen: [{ if: 'ch>=5', say: 'the wind on a window that hasn’t felt any since 1938' }, 'nothing at all. It’s the kind that has been saved up'],
        smell: 'dust, dry wood and, very faintly, oranges',
        things: {
          bed: { is: 'bed', name: 'brass bed', also: 'bed, green cover, bedspread, pillow', of: 'brass', size: [140, 200, 120], kg: 70, desc: 'A brass bed, made, with a green cover drawn up over the pillow. Under the dust there’s the dent where somebody sat to do up her shoes.',
            under: { text: 'Dust, as thick as felt; and in it, quite clean where it has rolled into the lee of a bed leg, a champagne cork with a dime pushed into a slit in the top.', reveals: 'cork', again: 'A clean line in the dust, where the cork had rolled.' } },
          cork: { art: 'nut_w_cork', name: 'cork with a dime in it', also: 'cork, champagne cork, dime', cls: 'Prop', of: 'cork', size: [3, 3, 4], kg: 0.01, hidden: true, tags: 'keepsake', desc: 'You do that for luck: cut a slit, and push in a coin, and keep it for as long as you keep whoever you drank it with. The dime says 1938.' },
          dust: { name: 'dust', also: 'footprints, my footprints, footprint, film of dust, bloom', cls: 'Substance', of: 'dust', size: [400, 400, 0.4], kg: 1, take: false, desc: [{ if: 'ch>=5', say: 'There’s a clean stripe to the window, exactly a broom wide, and after that it’s as it was. Nobody likes to be the one.' }, 'Nine years of it, as soft as flour, and one line of footprints. They’re yours.'], feel: 'like nothing, and then like felt' },
          doorway: { is: 'door', name: 'open doorway', also: 'door, doorway, door handle, handle, way to the stairs', of: 'wood', desc: 'A white paneled door, with a china knob on this side, and nothing on the other but a square hole and a flower.' },
          pen: { is: 'pen', name: 'dried pen', also: 'pen, nib, dried nib', of: 'wood', desc: 'A plain wooden pen with a steel nib. The ink dried on it in the middle of a thought.' },
          straw_hat: { is: 'hat', name: 'straw hat', also: 'hat, summer hat, green band', of: 'straw', size: [36, 36, 12], kg: 0.1, desc: 'A straw hat with a green band, hung on the bedpost, for some summer or other.', verbs: { wear: 'You get it as far as your own ears, and see it there in the wardrobe mirror, and take it off, and hang it up again as nearly as you can the way it was.' } },
          stocking: { name: 'mother’s teaspoons', also: 'teaspoons, spoons, stocking', cls: 'Prop', of: 'silver', many: true, size: [8, 4, 16], kg: 0.2, take: false, fixedText: 'They’re packed. They were going to Montreal. You put them back in the stocking.', desc: 'Six thin silver teaspoons in the toe of a stocking. She must have counted them as she took them. In this house you’d have to.' },
          orange: { name: 'thing that was an orange', also: 'orange, old orange', cls: 'Prop', of: 'fruit', size: [4, 4, 4], kg: 0.02, take: false, fixedText: 'You’ve an idea that it wouldn’t survive being picked up. You’ve an idea that you wouldn’t, either.', desc: 'Brown, and hard, and no bigger than a walnut. She packed it for the train.', smell: 'oranges. Still. You put it down rather quickly', verbs: { eat: 'No.' } },
          shoes: { is: 'boots', name: 'good shoes', also: 'shoes, green shoes, heels', many: true, of: 'leather', size: [20, 25, 10], kg: 0.6, take: false, fixedText: 'You leave them where she put them. They’re wrapped in a page of the Sentinel.', desc: 'Dancing shoes, resoled, wrapped in a newspaper that thinks there won’t be a war.' },
          cold_lamp: { is: 'lamp', name: 'empty lamp', also: 'lamp, oil lamp, burned out lamp', lit: false, desc: 'A little brass lamp, by the bed, with not a drop of oil in it. It wasn’t put out. It burned until there was nothing left to burn, all by itself in here, that Friday night, and nobody came to see to it.', verbs: { light: 'There’s nothing in it. There hasn’t been since the morning of the fifteenth.' } },
          grammar: { is: 'book', name: 'French grammar', also: 'book, french book, grammar', of: 'paper', size: [12, 18, 3], kg: 0.3, tags: 'book keepsake', desc: 'A school grammar, with R. THRALE, GRADE 8 crossed out on the flyleaf, and “Mme. ?” written in, and crossed out too, but not very hard.', text: '“Je voudrais une chambre avec un balcon.” I should like a room with a balcony. She has underlined it, and then underlined the balcony.' },
          larkspurs: { is: 'flowers', name: 'jar of brown stalks', also: 'larkspurs, dead larkspurs, stalks, flowers, jar', of: 'flower', size: [12, 12, 40], kg: 0.4, desc: 'Larkspurs, out of the bed under the window: the only ones on this floor that were ever alive. You breathe out too near, and there’s one fewer.' },
          wallpaper: { name: 'green wallpaper', also: 'wallpaper, paper, pink flowers', cls: 'Fixture', of: 'paper', size: [1200, 0.1, 270], kg: 6, take: false, bolted: true, fixedText: 'You’ve had enough of taking down wallpaper for one night.', desc: 'Faded green, with small pink flowers. It’s hung dead straight. You check.' },
          brush: { name: 'hairbrush', also: 'brush, red hairs, hairs', cls: 'Prop', of: 'silver', size: [7, 4, 22], kg: 0.25, take: false, fixedText: 'You turn it over, and lay it down again on its own outline.', desc: 'A silver-backed hairbrush, face up on the table by the bed. There are three red hairs in it, as bright as wire.' },
          paper_sheet: { name: 'packing list', also: 'list, sheet, sheet of paper', cls: 'Readable', of: 'paper', size: [12, 0.1, 18], kg: 0.005, desc: 'Half a sheet of paper, tucked in the strap of the trunk.', text: '“Boots. Warm things. NOT the brown. Mother’s spoons (count!). Orange for the train. Him. Tell H. Tell C. first? No. Tell C. from there, by wire, STOP, so that she can’t interrupt.”' },
          view: { name: 'view', also: 'lawn, pond, hill, best view, rail around the pond', cls: 'View', of: 'snow', size: [9999, 9999, 100], kg: 9999, if: 'ch>=5', desc: 'A white lawn, and a gray pond with a rail around it, and a hill, all going blue together. She had the best view in the house. For nine years, nobody’s had it.' }
        }
      },

      // ------------------------------------------------------------ the front hall
      hall: {
        terrain: { like: 'hall', floor: 'tile', walls: 'wood', over: 'plaster', windows: true },
        listen: [{ if: 'ch>=5', say: 'the tall clock, going' }, 'spoons, being counted, two doors away; and next to you, very loudly, a clock not ticking'],
        smell: 'damp wool, floor wax and, from the north, pie',
        things: {
          tiles: { name: 'black and white tiles', also: 'tiles, tile, black tile, white tile, checkers', cls: 'Fixture', of: 'tile', many: true, size: [30, 30, 2], kg: 4, take: false, bolted: true, fixedText: 'They’ve been down since 1894, and they’re staying down.', desc: 'Black, white, black, white, all the way to the kitchen. There’s one black too many. Harlan’s father got it free.', verbs: { jump: 'You go three squares on the black, and feel better, and look around to see who saw. Everybody.' } },
          stairs: { is: 'stairs', name: 'staircase', also: 'stairs, stair, big stairs, foot of the stairs', of: 'oak', bolted: true, desc: 'Thirteen stairs, going up to the landing, with a brass rod to each. Go up on the left side of the ninth.' },
          front_door: { is: 'door', name: 'front door', also: 'door, letter slot', of: 'oak', desc: 'Red on the outside and brown in here, where it’s only family. There’s a slot for the mail, with a basket hung under it, to spare the floor.' },
          hall_table: { is: 'table', name: 'hall table', also: 'table', of: 'wood', size: [90, 35, 78], kg: 14, desc: 'A small hard shiny table, where people put things down when they come in and then can’t think why.' },
          tray_pencil: { is: 'pencil', name: 'pencil on a string', also: 'pencil, string', take: false, fixedText: 'It’s on a string, and the string’s on a tack, and you know perfectly well whose idea that was.', desc: 'A stub of pencil on a string, so that callers can say what they called about.' },
          chandelier: { name: 'chandelier', also: 'lights, light bulbs, bulbs, electric light', cls: 'Fixture', of: 'brass', size: [80, 80, 70], kg: 16, take: false, bolted: true, fixedText: 'It’s eleven feet up, and Ezekiel hung it.', desc: 'Two arms, two bulbs. The electricity came in 1931, and Harlan did the arithmetic.' },
          mat: { is: 'rug', name: 'doormat', also: 'mat, door mat', of: 'straw', size: [80, 50, 3], kg: 2, desc: 'A coconut doormat, laid upside down, to save the good side.',
            under: { text: 'You turn back a corner of it. A penny: an old one, with an Indian’s head on it, stuck to the tile with thirty-five years of floor wax. It comes up with a click.', reveals: 'penny', again: 'A round clean place in the wax, one penny wide.' } },
          penny: { is: 'coin', name: 'Indian-head penny', also: 'penny, coin, cent, old penny', of: 'copper', size: [1.9, 1.9, 0.2], kg: 0.003, hidden: true, tags: 'keepsake', desc: 'An Indian-head penny, 1906. There’s a story in this family about a penny that Harlan Thrale dropped in the hall in 1912. He’d had half the floor up for it. He was still looking, the way another man might keep an eye out for a friend, in 1944.' },
          galoshes: { is: 'boots', name: 'small galoshes', also: 'galoshes, her galoshes, overshoes', many: true, of: 'rubber', size: [16, 22, 14], kg: 0.6, take: false, fixedText: 'You stand them side by side again. They’re very light.', desc: 'A pair of black galoshes, under the coats, about the size for a boy of ten. C.T., it says inside, in ink. Nobody’s moved them. Everybody has seen everybody else not move them.' },
          barometer: { is: 'barometer', name: 'barometer', also: 'weather glass', of: 'brass', size: [20, 6, 80], kg: 3, take: false, desc: 'A banjo barometer. It has said CHANGE since the first winter of the war, and the family has got used to feeling that it was only a matter of time.', verbs: { knock: 'You tap the glass. The needle thinks about it, and says CHANGE.' } },
          case_strap: { name: 'brass strap', also: 'strap, crack, side panel, mended place', cls: 'Fixture', of: 'brass', size: [30, 0.3, 4], kg: 0.3, take: false, bolted: true, fixedText: 'It’s all that’s holding that side of the clock together.', desc: 'A brass strap, screwed across a split in the side of the clock case. It’s a careful job. The four screw heads all point the same way.', fine: 'E.M., very small, and a date: Oct. 1938' },
          tag: { name: 'umbrella tag', also: 'tag, handle', cls: 'Readable', of: 'paper', size: [6, 0.1, 3], kg: 0.002, take: false, fixedText: 'It’s wired to the handle. Somebody meant it.', desc: 'A luggage tag, wired to the handle of the one umbrella.', text: '“THE umbrella.” And on the back, in a rounder hand: “Papa says it is to be brought back DRY.”' },
          kitchen_light: { is: 'window', name: 'pane in the kitchen door', also: 'pane, lit pane, glass', cls: 'Window', desc: 'A square of yellow glass in the kitchen door, about as high as your chin.', view: 'Through it, blurred: a white apron, going along a table, and stopping, and going back.' },
          mail_basket: { fill: 'one newspaper and nine letters', is: 'basket', name: 'mail basket', also: 'letter basket, mail, letters, sentinel, newspaper', of: 'wire', size: [30, 12, 22], kg: 0.4, take: false, holds: 6, open: true, fixedText: 'It’s hooked to the back of the front door.', desc: 'A wire basket under the slot. There’s the Alder Falls Sentinel for Saturday, still folded: MISS THRALE, 68, IN FALL AT HOME; and nine letters with black edges, which nobody has liked to slit.' }
        }
      },

      // ------------------------------------------------------------ the dining room
      dining: {
        terrain: { like: 'room', floor: 'wood', walls: 'plaster', windows: true },
        listen: [{ if: 'here:grieve', say: 'a teaspoon going around, and a peppermint paper being folded in half' }, 'fourteen places’ worth of nobody talking'],
        smell: [{ if: 'here:grieve', say: 'tea, peppermint and cold mutton' }, 'cold mutton and beeswax'],
        things: {
          candles: { is: 'candle', name: 'tall white candles', also: 'candles, candle, silver sticks, candlesticks', many: true, size: [8, 8, 45], kg: 0.9, desc: 'Two tall white candles, in silver sticks. They’ve never been lit, and they’ve gone the yellow of old piano keys, waiting. They stand up perfectly straight.', take: false, fixedText: 'You straighten the one you touched. It’s catching.',
            verbs: { light: 'Nobody has ever been allowed to light them. You’ve got the match halfway there before you find that “nobody” still seems to include you.' } },
          long_table: { is: 'table', name: 'long table', also: 'tablecloth, cloth, white cloth, dining table, end of the table', of: 'oak', size: [420, 120, 76], kg: 140, take: false, desc: 'A table for fourteen, under a white cloth that’s been darned in the shapes of what was spilled on it.',
            under: 'You lift the edge of the cloth and put your head under. The whole underside of the table is covered in sums. They’re in pencil, in a banker’s hand, one for each dinner: so much for the joint, so much for the coal, divided by those present. He must have done it during grace.' },
          chairs: { is: 'chair', name: 'dining chairs', also: 'chairs, chair, thirteen chairs', many: true, size: [48, 50, 100], kg: 6, take: false, fixedText: 'They go with the table. There’s one gone already.', desc: 'You count, because you’ve been taught to. A table for fourteen, and thirteen chairs.', verbs: { sit: 'You sit down in one, about halfway along, and for a second you’re certain that somebody is about to ask you what you did with the change.' } },
          sideboard_lamp: { is: 'lamp', name: 'electric lamp', also: 'lamp, sideboard lamp', lit: true, of: 'brass', size: [22, 22, 45], kg: 2.2, take: false, fixedText: 'It’s plugged in, and the cord is eleven inches long. Harlan bought cord by the inch.', desc: 'An electric lamp with a yellow silk shade, on the sideboard. It’s the only one in here. It does its best, and gives up about halfway along the table.' },
          teapot: { art: 'nut_w_teapot', is: 'teapot', name: 'brown teapot', also: 'teapot, pot of tea, pot', if: 'ch<=2', desc: 'A brown teapot in a knitted jacket. It’s the third since supper.' },
          tea: { is: 'tea', name: 'cup of tea', also: 'tea, cup, tea cup, teacup', if: 'ch<=2', portions: 3, desc: 'He has poured one for you without asking how you take it. You take it as it comes. It’s come rather strong.', emptyDesc: 'An empty cup, with a few leaves in the bottom, saying whatever they say.', taste: 'Hot, and strong, and faintly of peppermint. It’s very kind of him' },
          mint_dish: { is: 'bowl', name: 'peppermint dish', also: 'dish, glass dish, empty dish', of: 'glass', size: [12, 12, 5], kg: 0.25, desc: 'A cut-glass dish for peppermints. It gets filled up on a Saturday night. By Sunday at eight it looks like this.' },
          cruet: { art: 'nut_w_cruet', name: 'cruet', also: 'salt, pepper, mustard, vinegar, cruet stand', cls: 'Prop', of: 'silver', size: [18, 18, 24], kg: 0.9, desc: 'A silver cruet stand: salt, pepper, vinegar, mustard. The mustard spoon has a chain on it.' },
          decanter_glass: { art: 'nut_w_cover', name: 'silver dish cover', also: 'dome, cover, dish cover, silver cover, meat cover', cls: 'Prop', of: 'silver', size: [36, 26, 20], kg: 0.4, desc: 'A silver cover, to keep flies off the mutton. It’s November. There hasn’t been a fly in here since Labor Day, and they were never encouraged.' },
          mantelpiece: { is: 'fireplace', name: 'dining room fireplace', also: 'fireplace, mantel, mantelpiece, hearth, grate', cold: true, desc: 'A handsome white fireplace, with a handsome brass fender, and three sticks laid in it for show. The sticks have been dusted.' },
          nail: { name: 'picture nail', also: 'nail', cls: 'Fixture', of: 'iron', size: [0.5, 5, 0.5], kg: 0.02, take: false, bolted: true, fixedText: 'It’s a good four-inch nail, and it’s holding up most of that wall.', desc: 'One big square nail over the mantel. It was put there for something about as heavy as a good picture.' },
          wainscot: { name: 'wainscot', also: 'paneling, wainscoting', cls: 'Fixture', of: 'oak', size: [900, 3, 90], kg: 90, take: false, bolted: true, desc: 'Dark oak to the height of a chair back, and above it red damask paper that has seen a good many dinners and taken no pleasure in them.' },
          road: { name: 'road', also: 'the road', cls: 'View', of: 'gravel', size: [9999, 500, 1], kg: 9999, desc: 'The road goes by at the bottom of the hill. It’s from down there that the curtains are meant to be looked at.' },
          glazed_door: { is: 'door', name: 'glazed door', also: 'garden room door, door, glass door', of: 'glass', desc: 'A cream-colored door with one big pane in it, giving on the garden room. It sticks a little at the bottom, and then it doesn’t.' },
          bell_pull: { name: 'bell pull', also: 'tassel, bell rope', cls: 'Fixture', of: 'silk', size: [6, 2, 140], kg: 0.3, take: false, bolted: true, fixedText: 'It’s attached to eighty feet of wire and, at the other end, a bell, and, under the bell, Nora.', desc: 'A red silk bell pull with a tassel, for calling the kitchen.', verbs: { pull: 'You give it a pull. Far off, a bell jangles. “I’ve got two feet,” says Nora’s voice, from the kitchen, “and so have you.”' } }
        }
      },

      // ------------------------------------------------------------ the study
      study: {
        terrain: { like: 'study', floor: 'wood', walls: 'plaster', windows: false },
        owner: 'everett',
        listen: 'a clock on the mantelpiece, and somebody squaring off a pile of paper that was already square',
        smell: 'cold cigars, leather and pencil shavings',
        things: {
          mantel_clock: { is: 'clock', name: 'mantel clock', also: 'clock, mantelpiece clock', of: 'marble', size: [38, 16, 30], kg: 9, take: false, desc: 'Black marble, with brass pillars, like a very small bank. It’s the one clock in the house that has never been late, or stopped, or asked for anything.', sound: 'A dry, exact little tick, like somebody counting bills.' },
          fireplace: { is: 'fireplace', name: 'cold fireplace', also: 'fireplace, grate, mantel, mantelpiece, hearth, sticks', cold: true, desc: 'Three sticks, laid crosswise, and a sheet of the Sentinel. Harlan Thrale lit it on the first of December, whatever the weather was doing in November. Nobody has told the fireplace that he’s dead.' },
          coin_dish: { fill: 'a dollar and fourteen cents', is: 'bowl', name: 'saucer of change', also: 'change, coins, pennies, saucer', of: 'ceramic', size: [14, 14, 3], kg: 0.3, take: false, fixedText: 'You’ve been in this house for an hour, and already you know what would happen.', desc: 'A saucer of coins, sorted, with a slip of paper: “$1.14.” You count it. You can’t help it. It’s a dollar and fourteen cents.' },
          letter_scale: { art: 'scales', is: 'scales', name: 'letter scale', also: 'scale, scales, postal scale', of: 'brass', size: [18, 10, 14], kg: 0.9, owner: 'everett', desc: 'A little brass scale for letters, with weights down to a quarter of an ounce. Harlan weighed the ones that came in, too.' },
          stamp_box: { art: 'nut_w_stamps', is: 'box', name: 'stamp box', also: 'stamps, postage stamps', of: 'wood', holds: 0.4, size: [12, 8, 5], kg: 0.2, owner: 'everett', desc: 'A rosewood box for postage stamps, with a slip inside the lid that says how many there are.', text: '“3¢: 14. 1¢: 6. Airmail: 1 (dear).”' },
          airmail: { is: 'stamp', name: 'airmail stamp', also: 'air mail stamp, bridge stamp', of: 'paper', size: [4, 0.1, 2.5], kg: 0.001, in: 'stamp_box', tags: 'keepsake writing', desc: 'A twenty-five-cent airmail stamp, blue, with an airplane going over a bridge. That’s the rate for the other side of the world.' },
          adding_machine: { name: 'adding machine', also: 'machine, calculating machine', cls: 'Machine', of: 'iron', size: [30, 40, 26], kg: 16, take: false, fixedText: 'It weighs about what Harlan’s conversation did.', desc: 'A black adding machine, with a crank, and eight rows of keys worn down on the fives.', on: 'You press a few keys and pull the crank. Crunch. It prints a total on a strip of paper. It’s right. There’s a kind of comfort in it.', off: 'It’s off when you aren’t cranking it.' },
          chessboard: { art: 'nut_w_chess', is: 'chessboard', name: 'chessboard', also: 'chess, chess set, chessmen, pieces', owner: 'everett', desc: 'A game, about half played, on the corner of the desk. Everett has black. There’s a slip of paper under the edge of the board: “J.O. to move. (E.T. would respectfully draw J.O.’s attention to his queen.)”' },
          inkstand: { is: 'inkwell', name: 'inkstand', also: 'ink, pen tray, pens', of: 'oak', size: [28, 14, 8], kg: 1.4, take: false, fixedText: 'It leaves a mark, if you move it. He’d know.', desc: 'Black ink, red ink, two pens, all level. The red’s nearly gone.' },
          wastebasket: { fill: 'eleven balls of paper', art: 'nut_w_waste', is: 'basket', name: 'wastebasket', also: 'waste basket, trash, crumpled paper, wastepaper', of: 'wire', size: [28, 28, 34], kg: 0.6, open: true, desc: 'A wire wastebasket, with eleven balls of paper in it. You unfold one. “Dear Miss,” it says; and then it’s been crossed out, and it says “Dear”; and then he’s run out of the part that he was sure of.' },
          coffee: { is: 'coffee', name: 'forgotten cup of coffee', also: 'coffee, cup, cup of coffee', portions: 2, desc: 'Coffee, stone cold, with an exact ring under it. He’s moved it twice, and wiped the ring twice, and not drunk any.', emptyDesc: 'An empty cup, on its ring.', taste: 'Cold. It tastes of not having liked to ask for a hot one' },
          rug: { is: 'rug', name: 'study carpet', also: 'carpet, rug', size: [300, 240, 1], kg: 24, desc: 'A brown carpet with a border. There’s a worn place in front of the desk, two shoes wide, where people have stood to explain themselves.', under: 'Newspaper, laid flat, to save the carpet from the floor.' },
          sofa_gap: { name: 'sofa cushions', also: 'cushions, cushion, back of the sofa, gap behind the cushions, gap behind the sofa cushions, gap, behind the cushions', many: true, cls: 'Fixture', of: 'leather', size: [160, 60, 12], kg: 6, take: false, bolted: true, fixedText: 'They’re buttoned down. You could get a hand in behind them, though.', desc: 'Three flat cushions, buttoned down, and a gap behind them where you could lose a small caller.',
            behind: { text: 'You push your hand down the back. Horsehair. A collar stud. And a spoon.', reveals: 'hotel_spoon', again: 'Horsehair.' },
            found: { text: 'You push your hand down the back. Horsehair. A collar stud. And a spoon.', reveals: 'hotel_spoon', again: 'Horsehair.' },
            under: { text: 'You push your hand down the back. Horsehair. A collar stud. And a spoon.', reveals: 'hotel_spoon', again: 'Horsehair.' } },
          hotel_spoon: { art: 'nut_w_spoon', is: 'spoon', name: 'hotel spoon', also: 'silver plate spoon, stolen spoon', of: 'silver', size: [4, 2, 15], kg: 0.04, hidden: true, tags: 'keepsake', desc: 'A teaspoon. It isn’t one of Nora’s. There’s an inscription on the handle, and you have to read it twice before you’ll allow yourself to enjoy it.', text: '“PROPERTY OF THE HOTEL PALMERSTON, BOSTON.”', fine: 'the initials H.T., scratched on the back with a pin. He had put his name on it' },
          paper_knife: { is: 'knife', name: 'paper knife', also: 'letter opener, letter knife', of: 'brass', size: [2, 1, 20], kg: 0.06, owner: 'everett', desc: 'A brass paper knife, laid parallel to the blotter. It’s never had to cut anything harder than bad news.' },
          atlas: { is: 'book', name: 'atlas', also: 'big atlas, map book', size: [30, 42, 4], kg: 3.2, owner: 'everett', desc: 'An atlas, on the bottom shelf, among the ledgers, trying to look like one. It falls open at Finland. There are pencil marks around the edge, and a column of fares.' },
          guest_glass: { art: 'magnifier', name: 'magnifier on a ribbon', also: 'reading glass, ribbon', is: 'magnifying glass', of: 'glass', size: [7, 1.5, 15], kg: 0.12, owner: 'everett', desc: 'Harlan’s reading glass, on a black ribbon. He used it for the small print, in both senses: to read other people’s, and to check that his own was small enough.' }
        }
      },

      // ------------------------------------------------------------ the garden room
      garden: {
        terrain: { like: 'greenhouse', floor: 'tile', walls: 'glass', over: 'glass', windows: true },
        listen: 'dry ferns, when you walk past them; and through two doors, a long way off, spoons',
        smell: 'cold earth, wicker and frost',
        things: {
          panes: { is: 'window', name: 'panes', also: 'pane, black glass, windows, window, reflections, reflection', many: true, desc: 'Glass on three sides and overhead. At night it only looks inward. There are about forty of you in it, none of whom has slept.', view: [{ if: 'ch=4', say: 'White lawn, white hedge, and one line of footprints going to the pond and back. They’re Philippa’s. They stop, and think, and go around it.' }, 'Past yourself, by putting your hand up to the glass: a black lawn, a gray pond, and the rail that somebody has built around it.'] },
          round_table: { art: 'nut_w_table', is: 'table', name: 'little round table', also: 'table, wicker table', of: 'wicker', size: [50, 50, 60], kg: 4, desc: 'A wicker table, for putting a cup on. There’s a ring on it, from a coffee cup, that’s been scrubbed at.' },
          lamp: { is: 'lamp', name: 'garden room lamp', also: 'lamp, unlit lamp', lit: false, size: [18, 18, 42], kg: 1.6, take: false, fixedText: 'It’s been put out, and there’s somebody who’d rather it stayed put out. You leave it.', desc: 'A china lamp with roses on it, not lit. You could light it. In a room that’s all glass, that would mean that everybody on the lawn could see you, and you couldn’t see them.', verbs: { light: [{ if: 'here:grieve', say: 'You reach for it. “Would you mind not?” says Dr. Grieve. “One gets used to the dark.” So you leave it.' }, 'You turn it up. Forty of you leap out of the glass with your hands out. You turn it down again.'] } },
          watering_can: { art: 'nut_w_can', name: 'watering pot', also: 'watering can', cls: 'Prop', of: 'tin', size: [40, 18, 32], kg: 1.2, desc: 'A green watering can with a long spout. It’s dry. She knew when to stop.' },
          trowel: { is: 'spade', name: 'trowel', also: 'garden trowel', of: 'iron', size: [8, 4, 28], kg: 0.3, desc: 'A short iron trowel with C.T. burned into the handle. It would dig a hole for a bulb, or for anything of about that size.' },
          bulbs: { name: 'tray of bulbs', also: 'bulbs, tulips, tulip bulbs, tray', cls: 'Plant', of: 'vegetable', size: [40, 30, 8], kg: 1.5, desc: 'A tray of tulip bulbs in sawdust, each in its own compartment, like the figures in the box. A label: “NOT DEAD. THINKING. C.T.”', smell: 'onions, and some months from now' },
          catalog: { is: 'book', name: 'seed catalog', also: 'catalog, seeds, seedsmans catalog', of: 'paper', size: [18, 26, 1], kg: 0.15, desc: 'Last spring’s seed catalog, on the arm of the settee, with the back cover torn off along a ruler. You’ve got the back cover. It’s got your name on it, and it’s in your pocket.', text: '“LARKSPUR, GIANT IMPERIAL. Sow where they are to stand. They resent being moved.” Somebody has put a tick.' },
          settee: { is: 'sofa', name: 'wicker settee', also: 'settee, wicker furniture, wicker sofa', of: 'wicker', size: [130, 65, 85], kg: 14, desc: 'A wicker settee, facing the garden, like everything else in here but one.', verbs: { sit: 'You sit. It creaks, all along its length, like a ship. You wouldn’t choose it if you were trying to be quiet.' },
            found: { text: 'Down behind the cushion there’s a folded newspaper, with a crossword on it, done in ink, in two hands.', reveals: 'crossword', again: 'Wicker, and a dead bee.' } },
          crossword: { is: 'newspaper', name: 'finished crossword', also: 'crossword, folded newspaper', size: [20, 1, 26], kg: 0.05, hidden: true, tags: 'reading keepsake', desc: 'The Sentinel’s crossword, from a Saturday in September. A round, easy hand has done the long ones, and got two of them wrong. A small upright hand has put them right, and written the time beside each.', text: '“11 across: ‘Never late.’ (6)” The round hand has put DOCTOR. The upright hand has crossed it out, and put SUNSET.' },
          frost: { name: 'frost on the glass', also: 'frost, ferns of frost, frost ferns', cls: 'Substance', of: 'ice', size: [100, 0.1, 100], kg: 0.05, take: false, desc: 'Down in the corners of the panes the frost has started. It’s doing ferns. They’re much better than the real ones.', verbs: { blow: 'You breathe on it, and a fern goes back into the glass.' } },
          thread: { art: 'nut_w_sundial', name: 'sundial', also: 'sun dial, dial', cls: 'Prop', of: 'bronze', size: [22, 22, 14], kg: 6, desc: 'A bronze sundial, brought in for the winter, and set down on the tiles facing nowhere. “I COUNT ONLY THE BRIGHT HOURS,” it says. Somebody small has put a card against it: “That is how mistakes are made.”' },
          stage: { name: 'strip of passage', also: 'passage between, yard of passage, stage', cls: 'View', of: 'wood', size: [100, 300, 250], kg: 9999, desc: 'A yard or so of dark, between this glass and that one. If you’re in here, it isn’t there at all. If you’re in the kitchen, it’s a wall.' },
          kitchen_phone: { name: 'telephone, through the glass', also: 'telephone, phone, nora through the glass, spoons through the glass', cls: 'View', of: 'wood', size: [20, 15, 45], kg: 4, desc: 'On the far wall of the bright kitchen: a wooden box with a black horn, and a little book on a string, turning.' },
          bolt: { name: 'bolt', also: 'garden door bolt, door bolt', cls: 'Fixture', of: 'iron', size: [18, 3, 4], kg: 0.6, take: false, bolted: true, fixedText: 'It’s screwed to the door, and Ezekiel put in the screws.', desc: 'A black iron bolt, oiled. It makes no noise at all.' }
        }
      },

      // ------------------------------------------------------------ the kitchen
      kitchen: {
        terrain: { like: 'kitchen', floor: 'tile', walls: 'plaster', windows: true },
        owner: 'nora',
        listen: [{ if: 'ch>=5', say: 'cups, and the range, and somebody humming who’d deny it' }, 'the range ticking, and silver going down on wood, one at a time'],
        smell: [{ if: 'ch>=5', say: 'coffee, soap and bacon' }, 'apples, cinnamon, coal and silver polish'],
        things: {
          table: { is: 'table', name: 'scrubbed table', also: 'table, kitchen table', of: 'pine', size: [220, 90, 76], kg: 60, take: false, desc: 'A pine table, scrubbed until the knots stand up. There’s a drawer at the end, and the end by the window has a dent in it at the height of a child’s chin.' },
          drawer: { art: 'nut_w_drawer', is: 'drawer', name: 'table drawer', also: 'drawer, spoon drawer, silver drawer', of: 'pine', holds: 8, desc: 'A long shallow drawer, lined with green felt.' },
          string: { is: 'string', name: 'ball of string', also: 'string, ball of saved string, twine', in: 'drawer', desc: 'A ball of string as big as a turnip, made up of hundreds of shorter pieces, all with the same knot. That’ll be thirty-eight years’ worth.' },
          knife: { is: 'knife', name: 'paring knife', also: 'knife, kitchen knife', owner: 'nora', size: [2, 1.5, 18], kg: 0.06, desc: 'A paring knife, ground down to a sliver. It’s peeled every apple this house has had since the first war.' },
          scales: { is: 'scales', name: 'kitchen scales', also: 'scale, scales, weights', of: 'iron', size: [34, 18, 26], kg: 4.5, desc: 'Iron scales with a brass pan. Nora doesn’t need them, she says. They’re there so that she can prove it.' },
          caddy: { is: 'tin', name: 'tea caddy', also: 'caddy, tea tin, tea', take: false, holds: 1, lid: true, locked: 'ch>=5', lockedText: 'You lift it down and give it a shake. There’s tea in it, and there’s something in the tea. “I’ll thank you to leave that,” says Nora, without turning around; so you do.', fixedText: 'Nora takes it out of your hand, quite gently, and puts it back on the shelf.', of: 'tin', size: [12, 12, 18], kg: 0.6, desc: [{ if: 'ch>=5', say: 'A green tin, with TEA on it in large letters. There’s tea in it. There’s only tea in it, now.' }, 'A green tin, with TEA on it in large letters. There’s tea in it. When you tilt it, there’s something else in it as well.'] },
          kettle: { is: 'kettle', name: 'kettle', of: 'iron', size: [26, 22, 24], kg: 2.6, take: false, fixedText: 'It’s hot, it’s full, and it’s Nora’s.', desc: 'A gray kettle, never quite off the boil. It’s the only thing in the house that’s allowed to raise its voice.' },
          coffee: { is: 'coffee', name: 'pot of coffee', also: 'coffee, coffee pot', endless: true, take: false, fixedText: 'It stays on the range. You can have as much out of it as you like, but it stays on the range.', size: [16, 16, 24], kg: 1.6, desc: 'A blue enamel coffeepot. She’s kept it going since Thursday. By now it’s less a drink than a relation.', taste: 'Black, scalding, and older than some of your cases. You feel your hair take notice' },
          cups: { is: 'cup', name: 'cups', also: 'cup, china cups, blue cups', many: true, desc: [{ if: 'ch>=5', say: 'Eleven troopers’ worth. Nine of them stand on the draining board, steaming a little, and there are two that she hasn’t got to yet.' }, 'Blue and white cups, on hooks, in a row along the shelf. There’s one hook empty, and one cup with its handle glued, very well, by somebody who knew about glue.'] },
          draining_board: { is: 'sink', name: 'draining board', also: 'board, sink, stone sink, soap', desc: 'A stone sink, and a wooden draining board beside it with grooves worn in it like a washboard. The water comes out of a pump, and it comes out cold.' },
          apron_hook: { is: 'peg', name: 'apron hook', also: 'hook, noras apron, apron', of: 'iron', take: false, desc: [{ if: 'ch>=5', say: 'Nora’s white apron, on its hook. It’s stopped being starched, about the middle.' }, 'A hook on the back of the door, for the apron. There’s no apron on it. You can’t remember ever having seen one there.'] },
          garden_curtain: { is: 'curtain', name: 'little curtain', also: 'curtain, door curtain, glazed door', desc: [{ if: 'solved:whereabouts', say: 'A little checked curtain on the glazed door. It’s drawn. You don’t think that it’ll be opened again.' }, 'A little checked curtain, on the glazed door to the garden room. It’s open. It’s always open. It lets in the light.'] },
          window: { is: 'window', name: 'kitchen window', also: 'window, window end, sill', desc: 'A window over the sink, with a geranium on the sill that’s been told to pull itself together.' },
          geranium: { is: 'flowers', name: 'geranium', also: 'potted plant, red geranium', of: 'flower', size: [16, 16, 30], kg: 1.2, owner: 'nora', desc: 'A red geranium, in a lard can. It’s in flower. It wouldn’t dare not be.' },
          backdoor: { is: 'door', name: 'back door', also: 'door, yard door', desc: 'A green door. On the other side of it there’s a boot-scraper, and a horseshoe, the right way up, so that the luck won’t run out. On this side of it there’s Nora.' },
          cellar_steps: { is: 'stairs', name: 'cellar steps', also: 'steps, cellar door, hatch, steps down', of: 'wood', bolted: true, desc: 'Eleven wooden steps under a hatch, going down into a smell of coal and peaches. There’s a light at the bottom of them. There generally is.' },
          bread_box: { is: 'box', name: 'bread box', also: 'breadbox, bread bin', of: 'tin', lid: true, holds: 14, size: [44, 26, 24], kg: 2, take: false, owner: 'nora', fixedText: 'It stays where Nora can hear it being opened.', desc: 'A white tin box with BREAD on it, in case of doubt.', behind: { text: 'You move it an inch, to see behind it. There’s a packet of cards there, tied up in kitchen string.', reveals: 'cards', again: 'The wall, and a crumb.' } },
          loaf: { is: 'bread', name: 'loaf of bread', also: 'bread, loaf, crust', in: 'bread_box', portions: 5, owner: 'nora', desc: 'A white loaf with a black crust, about as heavy as a good dictionary.', emptyDesc: 'Crumbs.', taste: 'It’s the best bread you’ve ever eaten. You say so. “It’s bread,” says Nora' },
          doughnuts: { is: 'cake', name: 'doughnuts', also: 'doughnut, plate of doughnuts', in: 'bread_box', portions: 4, many: true, tags: 'food sweet', size: [18, 18, 8], kg: 0.4, desc: 'Four doughnuts, in a clean napkin. She makes them for the chief of police, and would die sooner than say so.', emptyDesc: 'A napkin, with sugar in the folds.', taste: 'Nutmeg, and lard, and sugar that gets up your nose' },
          cards: { is: 'paper', name: 'New Year’s cards', also: 'packet of cards, new years cards, valentines, string of cards', many: true, of: 'card', size: [10, 3, 14], kg: 0.2, hidden: true, owner: 'nora', take: false, fixedText: 'You square them up again, and tie the string in the same knot, and put them back exactly where they were.', desc: 'There are twenty-six of them, in order, in a packet gone soft at the corners. They’re plain white cards. Nothing’s printed on them. She has kept every one behind the bread, where she’d see the string of it every day of her life.', text: 'You read the top one, and then you wish you hadn’t; and then you’re glad. It’s in flat carpenter’s pencil. It says: “Well?”' },
          mint_jar: { art: 'bottle', name: 'peppermint sticks', also: 'peppermint stick, stick candy, candy jar, candy', cls: 'Food', of: 'sugar', many: true, portions: 6, size: [9, 9, 16], kg: 0.3, tags: 'food sweet', desc: 'A jar of peppermint sticks, by the door. Those are for children, and for the doctor.', emptyDesc: 'An empty candy jar. It’ll be noticed.', taste: 'Peppermint, so strong that you can feel where your ears join on' },
          apples: { is: 'apple', name: 'bowl of apples', also: 'apples, apple', many: true, portions: 5, size: [30, 30, 16], kg: 1.4, desc: 'Russets, brown and rough, and as ugly as potatoes. They keep till March.', emptyDesc: 'An empty bowl, and five cores you didn’t know what to do with.', taste: 'Sharp, and then sweet. It’s like biting October' },
          calendar: { is: 'calendar', name: 'feed store calendar', also: 'calendar, kitchen calendar', of: 'paper', desc: 'A calendar from the feed store, with a picture of a pig.', text: 'Every Wednesday: “Garden rm. floor.” Every Thursday: “Coal. Pie. Cora.” The first of January next is ringed already, and beside it, in very small writing: “Ham.”' },
          rolling_pin: { art: 'nut_w_pin2', name: 'rolling pin', also: 'pin', cls: 'Prop', of: 'wood', size: [44, 6, 6], kg: 1, owner: 'nora', desc: 'A maple rolling pin, as smooth as an egg.', tags: 'tool' },
          cat: { is: 'cat', name: 'gray cat', also: 'cat, exhibit', size: [44, 20, 26], kg: 4.6, take: false, fixedText: 'The cat goes limp, and pours itself out of your arms, and is back on the hearth before you’ve finished picking it up.', desc: 'A large gray cat, asleep in front of the range in the shape of a loaf. Its name is Exhibit. Miss Cornelia found it asleep in one of the models, and had it photographed, and only then asked it to leave.', pet: 'Exhibit opens one eye, reads your credentials, and allows it.', sound: 'A noise like a small boat, a long way out.' },
          stove_glow: { name: 'fire in the range', also: 'fire, coals, range door', cls: 'Fire', of: 'coal', size: [30, 30, 20], kg: 20, take: false, bolted: true, desc: 'Red, behind the bars, and breathing. You hold your hands out to it. You hadn’t noticed that they were cold; and then you can’t notice anything else.' }
        }
      },

      // ------------------------------------------------------------ the cellar
      cellar: {
        terrain: { like: 'cellar', floor: 'stone', walls: 'stone', over: 'wood' },
        owner: 'jude',
        listen: 'coal, settling, and Nora’s feet overhead: up the table, stop, down the table',
        smell: 'whitewash, coal and peaches, with something chemical under the door',
        things: {
          steps: { is: 'stairs', name: 'cellar steps', also: 'steps, stairs, wooden steps', of: 'wood', bolted: true, desc: 'Eleven wooden steps, up to the kitchen. The light falls down them like something spilled.' },
          dark_door: { is: 'door', name: 'darkroom door', also: 'door, plank door', desc: 'A plank door with felt nailed all around it. There’s a card on it at eye level, and a second card, lower down, at the eye level of a small woman in a hurry.', text: '“KNOCK.” And lower down: “Miss Thrale: KNOCK. J.O.”' },
          red_bulb: { is: 'lamp', name: 'red bulb', also: 'bulb, red light', of: 'glass', lit: true, take: false, bolted: true, fixedText: 'It’s wired to the lamp inside. It’s how you know to knock.', size: [6, 6, 12], kg: 0.1, desc: 'A red bulb over the darkroom door. When it’s lit, you knock. It’s nearly always lit. He likes to be knocked for.' },
          reading_lamp: { is: 'lamp', name: 'reading lamp', also: 'lamp, oil lamp', lit: true, owner: 'jude', size: [18, 18, 40], kg: 1.8, take: false, fixedText: 'It’s the only light he’s got to read by. You put it back where the book can see it.', desc: 'An oil lamp, on a small table at the head of the cot, turned down to exactly as much light as a page needs.' },
          tally: { name: 'coal tally', also: 'tally, coal marks, black marks, chalk marks, numbers on the wall, tower coal', cls: 'Readable', of: 'plaster', size: [60, 0.1, 80], kg: 1, take: false, bolted: true, fixedText: 'It’s on the wall. It’s in coal, and it’s Nora’s: it’ll outlast the wall.', desc: 'Nora’s tally, done with a lump of coal, in fives, all down the whitewash beside the coal bin. One line for every scuttle.', text: 'Every Thursday, two strokes: one for the tower, one for the Blue Room. She has drawn a neat box around last Thursday’s, and hasn’t written anything in it.' },
          nickel: { is: 'coin', name: 'nickel in the empty jar', also: 'nickel, empty jar, coin', of: 'steel', size: [2, 2, 0.2], kg: 0.005, take: false, fixedText: 'It’s paid for a jar of peaches. You leave it where it can go on doing that.', desc: 'A nickel, at the bottom of a clean jar. A quart of peaches is worth a good deal more, and he’ll have known that. She’ll have known that he knew. Neither of them has ever said a word about it.' },
          suitcase: { is: 'suitcase', lid: true, name: 'brown suitcase', also: 'suitcase, valise, labels, luggage labels', owner: 'jude', holds: 40, size: [66, 22, 42], kg: 3.5, take: false, locked: 'ch>=9', lockedText: 'It’s strapped, and it’s his. You sit back on your heels.', fixedText: 'It’s come four thousand miles without your help.', desc: 'A brown fiber suitcase with a strap around it, pushed under the cot so that only the end shows. The labels have been put on square to the edge.', text: '“ONITSHA. LAGOS. LIVERPOOL. NEW YORK. ALDER FALLS.” He has left a space after the last one.' },
          slide_rule: { is: 'ruler', name: 'slide rule', also: 'ruler', of: 'wood', owner: 'jude', size: [28, 4, 1], kg: 0.09, desc: 'A slide rule in a leather case, with J. A. OKAFOR on the flap in white ink. The cursor’s been left at the last thing that he worked out.' },
          paperbacks: { is: 'book', name: 'shelf of schoolbooks', also: 'schoolbooks, shelf, novel, dictionary', many: true, owner: 'jude', size: [60, 18, 24], kg: 7, take: false, fixedText: 'You leave them in their order. It’s by height, and then by how often he’s sorry he bought them.', desc: 'Chemistry, chemistry, a dictionary, “Great Expectations,” chemistry. The dictionary has a paper marker at the word “snow.”' },
          flashlight: { is: 'flashlight', name: 'flashlight', lit: false, size: [6, 6, 20], kg: 0.4, desc: 'A nickel-plated flashlight on a nail by the coal bin, for when the electricity remembers who put it in.' },
          sled: { art: 'nut_w_sled', name: 'old sled', also: 'sled, runners', cls: 'Prop', of: 'wood', size: [110, 40, 20], kg: 5, desc: 'A child’s sled, hung on the wall. “COMET,” it says, in red; and under that, in different paint, “(R.T.’s. E.T. MAY BORROW IT.)”',
            behind: { text: 'You swing it out from the wall. On the whitewash behind it, in crayon, at about the height of a seven-year-old, somebody has drawn a tall man with no legs.', again: 'The tall man with no legs. He’s got a watch.' } },
          washtub: { fill: 'half a bar of yellow soap', art: 'nut_w_tub', is: 'bucket', name: 'washtub', also: 'tub, wringer, clothesline', of: 'tin', holds: 60, size: [70, 70, 30], kg: 6, desc: 'A zinc tub with a wringer clamped to the side. There’s half a bar of yellow soap in it, dried and cracked like a riverbed.' },
          whitewash: { name: 'beams', also: 'whitewash, beam, joists', cls: 'Fixture', of: 'oak', many: true, size: [500, 25, 25], kg: 300, take: false, bolted: true, desc: 'Chestnut beams, nearly black. The walls get their whitewash every spring, and the beams never have. There’s a chalk line on one of them, just above your head, marked “J.O., MIND.”' },
          winter_coat: { is: 'coat', name: 'very large overcoat', also: 'overcoat, coat, winter coat', of: 'wool', owner: 'jude', size: [70, 14, 125], kg: 3.4, desc: 'An overcoat big enough for two of Jude Okafor, on a hanger on a pipe. The label inside says H. THRALE. Under it there’s a second one, sewn in by hand: “Now J. OKAFOR. He has more use for it. N.T.”' }
        }
      },

      // ------------------------------------------------------------ the darkroom
      darkroom: {
        terrain: { like: 'cellar', floor: 'stone', walls: 'stone', over: 'wood' },
        owner: 'jude',
        listen: 'a faucet, dripping on purpose, once a second, and a clock keeping it company',
        smell: 'vinegar, wet paper and something like struck matches',
        things: {
          red_lamp: { is: 'lamp', name: 'red lamp', also: 'lamp, safelight, red light', lit: true, take: false, bolted: true, fixedText: 'It’s screwed to the shelf, so that nobody can knock it over at the wrong moment.', size: [14, 14, 22], kg: 1, desc: 'A lamp with a ruby glass. By the light of it everybody’s face looks kind, and nobody’s looks well.',
            verbs: { extinguish: 'You put your hand to it, and see Jude Okafor not saying anything, and take your hand away.' } },
          timer: { name: 'darkroom clock', also: 'clock, timer', cls: 'Fixture', of: 'iron', size: [26, 8, 26], kg: 1.8, take: false, fixedText: 'It’s on the wall where he can see it from every tray.', desc: 'A big plain clock with one hand. It goes around once a minute. It has no opinion at all about hours.', sound: 'Tick, and a drip. Tick, and a drip. They’re very nearly together.' },
          bench: { is: 'table', name: 'zinc bench', also: 'bench, wet bench', of: 'tin', size: [260, 55, 88], kg: 50, take: false, desc: 'A bench covered in sheet zinc, folded at the corners as neatly as a hospital bed. Wet on the left, dry on the right, and a chalk line between.' },
          clothespins: { art: 'nut_w_peg', name: 'clothespins', also: 'clothespin, pegs', cls: 'Prop', of: 'wood', many: true, size: [1, 1, 8], kg: 0.05, desc: 'Wooden clothespins, clipped along the edge of the shelf, all facing the same way.' },
          cat_print: { name: 'print of the cat', also: 'cat, picture of the cat', cls: 'Picture', of: 'paper', size: [18, 0.1, 13], kg: 0.01, owner: 'jude', tags: 'keepsake', desc: 'A large gray cat, asleep in a dining room for fourteen, with its chin on the mutton. You could swear that it’s smiling.', back: '“EXHIBIT, in situ. 3 min. before breakfast. J.O.”' },
          trooper_hats: { name: 'rows of troopers', also: 'hats, hat, troopers, class pictures, rows', cls: 'Picture', of: 'paper', many: true, size: [24, 0.1, 18], kg: 0.1, take: false, fixedText: 'You leave them on the line. They’ve only just dried.', desc: 'The Monday classes, one to a print, in three rows, with their hats on their knees. In every one there’s somebody at the end who is looking at something off to the side. She’ll have been standing there.',
            behind: { text: 'There’s an old one behind the others, printed new from an old plate: eleven young men and women on the workshop steps. MON. CLASS, 1941.', reveals: 'class_picture', again: 'The brown wall, and a drip.' } },
          class_picture: { name: 'class picture of 1941', also: 'class picture, 1941, picture of the class', cls: 'Picture', of: 'paper', size: [24, 0.1, 18], kg: 0.01, hidden: true, tags: 'keepsake', desc: 'Your year. You know where to look: at the end of the back row, thin as a rake, in a coat with a button missing already. Everybody else is looking at the camera. You’re looking at Cornelia Thrale; and Cornelia Thrale, a small blur at the edge of the plate, is looking at you.', back: 'In her hand: “That one.”' },
          tongs: { art: 'nut_w_tongs', name: 'wooden tongs', also: 'tongs, pair of tongs', cls: 'Prop', of: 'wood', many: true, owner: 'jude', size: [2, 2, 22], kg: 0.04, tags: 'tool', desc: 'Three pairs of wooden tongs with rubber tips, marked 1, 2 and 3. They aren’t to be introduced to each other.' },
          enlarger: { name: 'enlarger', also: 'enlarging machine', cls: 'Machine', of: 'steel', size: [45, 50, 90], kg: 14, take: false, fixedText: 'It’s bolted down, and it’s been focused by somebody with better eyes than yours.', desc: 'A tall black enlarger, with its head bowed over the baseboard, under a flannel hood.', on: 'You find the switch. A square of white light falls on the baseboard, with nothing in it. Jude Okafor puts out one hand, without turning around, and turns it off again.', off: 'It’s off. It’s been off since Friday.' },
          funnel: { art: 'nut_w_funnel', name: 'glass funnel', also: 'funnel, filter paper', cls: 'Prop', of: 'glass', size: [14, 14, 18], kg: 0.2, desc: 'A glass funnel with a paper cone in it, on a ring stand, rinsed.' },
          cards_over: { name: 'cards over the trays', also: 'numbered cards, his cards, order over the trays', cls: 'Readable', of: 'card', many: true, size: [12, 0.1, 8], kg: 0.01, take: false, fixedText: 'They’re pinned up so that somebody could do this without him. You leave them up.', desc: 'Three cards, in a small upright hand, one pinned over each tray.', text: '“1. DEVELOPER. It appears.” “2. STOP. It stops.” “3. FIXER. It stays.” And by the switch at the door, underlined twice: “FIRST, THE LIGHT.”' },
          black_curtain: { is: 'curtain', name: 'black curtain', also: 'curtain, blackout cloth', of: 'wool', desc: 'Two thicknesses of blackout cloth, hung inside the door. Nora sewed it in the war, for the front parlor. It’s kept the light in, and it’s kept the light out. It doesn’t mind which.' },
          dish_thermometer: { art: 'nut_w_thermo', name: 'dairy thermometer', also: 'thermometer', cls: 'Prop', of: 'glass', size: [3, 3, 22], kg: 0.05, owner: 'jude', desc: 'A floating glass thermometer, meant for milk. It’s in the first tray, and it says sixty-eight degrees. He’d have been surprised if it hadn’t.' },
          towel: { art: 'nut_w_blanket', name: 'linen towel', also: 'towel', cls: 'Prop', of: 'linen', size: [40, 30, 3], kg: 0.2, desc: 'A linen towel, folded in three. One third’s for the left hand, one’s for the right, and nobody has ever found out what the other one is for.' },
          boxes: { is: 'box', name: 'box of photographic paper', also: 'yellow box, photographic paper, printing paper', holds: 2, take: false, fixedText: 'Not in the light, and not in a hurry. You leave it shut.', locked: 'ch>=9', lockedText: 'You’ve got your thumb under the lid when you remember what’s in it, and what light does. You take your thumb away.', desc: 'A yellow box, sealed. “OPEN ONLY IN DARKNESS,” it says, like something out of the Old Testament.' }
        }
      },

      // ------------------------------------------------------------ the shop
      shop: {
        terrain: { like: 'barn', floor: 'wood', walls: 'wood', over: 'wood', windows: true },
        owner: 'ezekiel',
        listen: [{ if: 'ch>=5', say: 'a broom, which this floor isn’t used to' }, 'a plane going the length of a board, and stopping, and going back'],
        smell: 'cut cherry, hide glue and pipe tobacco, the last of it from another century',
        things: {
          stove: { is: 'stove', name: 'shop stove', also: 'stove, iron stove, stovepipe', lit: true, desc: 'A square iron stove standing in a tray of sand, six feet from anything that could mind. It’s been fed on offcuts. It burns cherry, some days, better than the people in the house get.' },
          folding_rule: { is: 'ruler', name: 'folding rule', also: 'ruler, rule, carpenters rule', of: 'wood', owner: 'ezekiel', size: [18, 4, 2], kg: 0.12, desc: 'A boxwood folding rule, two feet long, with the first inch worn off. He knows about the inch. He adds it on.' },
          flat_pencil: { is: 'pencil', name: 'carpenter’s pencil', also: 'pencil, flat pencil, pencil line', owner: 'ezekiel', desc: 'A flat red pencil, sharpened with a chisel. He’s got one behind his ear, too. This one’s for when he forgets that.' },
          sawdust: { name: 'sawdust', also: 'shavings, wood shavings, scraps, offcuts, curl of wood', cls: 'Substance', of: 'wood', size: [300, 300, 2], kg: 3, take: false, desc: [{ if: 'ch>=4', say: 'There isn’t any. He’s swept. You don’t know where to look.' }, 'Red shavings, in curls as long as your arm, on a floor that’s springy with fifty years of them.'], smell: 'cherry, which is nothing like cherries', verbs: { kick: 'You kick up a drift of them. They come down again, taking their time.' } },
          saw: { art: 'nut_w_saw', is: 'knife', name: 'handsaw', also: 'saw, tenon saw', of: 'steel', owner: 'ezekiel', size: [66, 2, 14], kg: 0.8, desc: 'A handsaw with an applewood handle. It has worn to the shape of his hand, or the other way around.' },
          hammer: { name: 'hammer', also: 'mallet', cls: 'Prop', of: 'steel', owner: 'ezekiel', size: [12, 3, 32], kg: 0.6, tags: 'tool', desc: 'A hammer with a new head and a new handle. It was his grandfather’s.' },
          screws: { is: 'tin', name: 'tobacco tin', also: 'tin of screws, screws, tobacco', of: 'tin', holds: 0.3, size: [11, 8, 3], kg: 0.4, desc: 'A tobacco tin full of brass screws, sorted by size with bits of card. He gave up tobacco in 1924, and found that he’d a use for the tin.' },
          twine: { is: 'string', name: 'hank of twine', also: 'twine, string, loop, bit of string', size: [12, 6, 6], kg: 0.1, desc: 'Garden twine, green, for tying up larkspurs in October. It ties a very decent package, too.' },
          spade: { is: 'spade', name: 'garden spade', also: 'spade, shovel', owner: 'ezekiel', desc: 'A long-handled spade, wiped and oiled, hung up by its shoulders. It’s been used this week. It’s been cleaned since.' },
          lantern: { is: 'lantern', name: 'stable lantern', also: 'lantern', lit: false, desc: 'A tin stable lantern with one cracked pane. It’s the one that he takes down to the chapel. The crack throws a line across the path the whole way there and he steps over it.' },
          sawhorse: { art: 'nut_w_trestle', is: 'stool', name: 'sawhorse', also: 'horse to sit on, level sawhorse', size: [90, 40, 60], kg: 7, desc: 'A sawhorse, dead level. He’s put a folded sack on it, since you came in, and hasn’t said anything.', verbs: { sit: 'You sit down on it. It’s level, as he said. You hadn’t noticed how little else has been.' } },
          rocker: { is: 'chair', name: 'rocking chair', also: 'rocker, chair with no seat', size: [60, 80, 110], kg: 9, take: false, fixedText: 'It hasn’t got a seat, and it’s glued up. Leave it a while.', desc: 'A rocking chair, with clamps on its arms and no seat to it yet. There’s a paper tied to it: “Miss N. Teale. No hurry.” The paper’s dated 1931.' },
          clamp: { name: 'drawer front in a clamp', also: 'clamp, clamps, drawer front, drawer', cls: 'Prop', of: 'cherry', size: [50, 10, 20], kg: 2.5, take: false, fixedText: 'It’s setting. You of all people ought to know better than to touch it.', desc: 'A drawer front, in a clamp, with a line of glue along the joint, gone hard. It’s been ready to come out since Friday. He’s been busy.' },
          birdhouse: { art: 'nut_w_birdhouse', name: 'birdhouse', also: 'bird house, wren house', cls: 'Prop', of: 'pine', size: [24, 18, 38], kg: 1.6, owner: 'ezekiel', tags: 'keepsake', desc: 'Larkspur House, a foot high, with a round hole in the tower. It’s for wrens. Miss Cornelia told him that the scale was wrong. He told her that the wrens hadn’t mentioned it.' },
          collar: { art: 'nut_w_collar', name: 'horse collar', also: 'collar, harness', cls: 'Prop', of: 'leather', size: [50, 20, 65], kg: 6, desc: 'A horse collar, on a peg in the old stall. The leather’s been oiled. It’s twenty-five years since anybody wore it.' },
          stall_shelf: { name: 'manger', also: 'manger, feed box, hay', cls: 'Fixture', of: 'wood', size: [90, 45, 40], kg: 20, take: false, bolted: true, desc: 'An old oak manger, bitten along the edge by somebody bored.',
            found: { text: 'You feel around in the chaff at the bottom. Way down in the corner there’s a horse, an inch and a half high.', reveals: 'little_horse', again: 'Chaff, and toothmarks.' } },
          little_horse: { art: 'nut_w_horse', name: 'little wooden horse', also: 'wooden horse, tiny horse, carved horse', cls: 'Prop', of: 'basswood', size: [4, 1.2, 3.8], kg: 0.004, hidden: true, tags: 'toy keepsake', desc: 'A cart horse, in basswood, with one ear back. She has got the feather on the hooves. It would stand very nicely in a carriage house at half an inch to the foot, and somebody has put it, instead, where the real one was.', fine: 'D on the near hind hoof, in a hand that you know' },
          line_shirt: { is: 'coat', name: 'clean shirt on a hanger', also: 'clean shirt, necktie, jacket, hat, his good clothes', of: 'cotton', owner: 'ezekiel', take: false, fixedText: 'It’s for tomorrow, or Friday, or whichever comes first.', size: [50, 6, 80], kg: 0.6, desc: 'A white shirt, on a hanger on a nail, and a necktie rolled up in the pocket like a mouse. They’re for the chapel.' },
          boot: { is: 'boots', name: 'old boots', also: 'boot, boots, particular boot, treadle', many: true, owner: 'ezekiel', desc: 'A pair of boots by the lathe. The left one is worn hollow along the inside, and fits the treadle like a foot in a footprint.' },
          table_leaf: { fill: 'water, right up to the brim', name: 'water bucket', also: 'water, bucket, pail', cls: 'Container', of: 'tin', size: [30, 30, 28], kg: 8, holds: 10, take: false, fixedText: 'It stands by the stove. It’s stood by the stove since 1924.', desc: 'A bucket of water, full to the brim, right by the stove. There was a fire here once. He doesn’t talk about it. He just keeps the bucket full.' }
        }
      },

      // ------------------------------------------------------------ outdoors
      drive: {
        terrain: { like: 'yard', ground: 'gravel' },
        listen: [{ if: 'ch>=5', say: 'snow, making everything politer' }, { if: 'ch=4', say: 'a bus ticking as it cools, and a crow with something to say about it' }, 'the electric sign down the hill, buzzing between ODD and FELLOWS; and closer to, an engine turning over'],
        smell: 'frost, coal smoke and gravel',
        dig: { text: 'The top inch is iron. Under that it’s good black earth, and Ezekiel’s. You go down a foot between two bundles of tied-up sticks, and the blade rings on something.', gives: 'horseshoe', bare: 'Good black earth. The larkspurs would like it put back, so you put it back.' },
        things: {
          horseshoe: { art: 'nut_w_shoe', name: 'old horseshoe', also: 'horseshoe, shoe', cls: 'Prop', of: 'iron', size: [14, 2, 15], kg: 0.6, hidden: true, tags: 'keepsake', desc: 'A big old horseshoe, brown as a biscuit, and worn thin all along one side by somebody who dragged that foot. Ezekiel would know whose it was. He’d know which foot.' },
          porch: { name: 'porch', also: 'porch steps, porch post, front step', cls: 'Fixture', of: 'wood', size: [500, 250, 300], kg: 900, take: false, bolted: true, fixedText: 'It’s a porch.', desc: 'Four white posts and a flat roof, with room under it for two people to say good night to each other. Harlan put a bench in, and then took it out again.' },
          porch_lamp: { is: 'lamp', name: 'porch lamp', also: 'lamp, electric lamp, porch light', lit: true, take: false, bolted: true, fixedText: 'It’s an electric lamp, and it’s ten feet up.', size: [20, 20, 30], kg: 2, desc: 'An electric lamp on a bracket over the front door. Under it, on Sunday, waiting to be let in, you had time to count the screws. Four. One’s new.' },
          red_door: { is: 'door', name: 'red front door', also: 'front door, door, knocker', of: 'oak', desc: 'A red door with a brass knocker in the shape of a hand. The hand is holding a ball. You’d never thought about it before. It’s holding it quite tightly.' },
          hill: { name: 'hill', also: 'road down the hill, lane, road, roofs, alder falls, white roofs', cls: 'View', of: 'grass', size: [9999, 9999, 6000], kg: 9999, desc: [{ if: 'ch>=4', say: 'The hill goes down white between white walls, with one set of tracks in it, to about sixty roofs, each with a clean sheet on.' }, 'The road goes down the hill between two stone walls to about sixty roofs and the light of the electric sign. It’s the only road there is.'] },
          stone_wall: { is: 'wall', name: 'stone wall', also: 'wall, stone walls, gateposts, gatepost', of: 'stone', desc: 'A dry stone wall, waist high. There’s a gatepost at the end of it with a scrape of black paint on it, just at the height of a police Ford’s fender. Chief Pike says that it was like that when he got here.' },
          gravel: { name: 'gravel', also: 'stones, pebbles, tire marks, wheel marks, tracks, bus tracks', cls: 'Substance', of: 'gravel', size: [2000, 900, 8], kg: 9999, take: false, desc: [{ if: 'ch>=5', say: 'Gravel, under an inch of snow, with the marks of a county bus going all the way around it and out again. It had trouble with the turn.' }, 'Gray gravel, raked into lines on Saturdays, and driven over the rest of the week.'], verbs: { kick: 'You kick a stone. It goes off across the drive with a noise like a much bigger stone, and a curtain moves.' } },
          scraper: { name: 'boot scraper', also: 'iron scraper, bootscraper', cls: 'Fixture', of: 'iron', size: [30, 14, 22], kg: 9, take: false, bolted: true, fixedText: 'It’s set in a stone, and the stone’s set in the hill.', desc: 'An iron boot scraper in the shape of a dachshund, with a kind expression, and mud on its back.' },
          mailbox: { is: 'box', name: 'mailbox', also: 'mail box, letterbox, mail', of: 'tin', lid: true, holds: 12, size: [22, 48, 26], kg: 3, take: false, fixedText: 'It’s federal property. It’s also nailed to a post.', desc: 'A tin mailbox on a post, for whatever won’t go through the slot. THRALE, it says; and on a card tacked under it, in small upright capitals: “AND OTHERS.”' },
          old_student: { name: 'postcard from Ohio', also: 'postcard, ohio, card from ohio', cls: 'Readable', of: 'card', size: [14, 0.1, 9], kg: 0.005, in: 'mailbox', tags: 'keepsake', desc: 'A postcard of a courthouse, addressed to Miss Thrale, and mailed last Tuesday. It must have come on Saturday, and nobody could face the mailbox.', text: '“You were right about the window. It took me nine days. I’m sorry I said what I said in 1939. Yours, Dunning (third row, coughed).”' },
          windshield: { name: 'dashboard', also: 'windshield, dash, heater, glove compartment, steering wheel, back seat', cls: 'Fixture', of: 'steel', if: 'ch>=2 ch!=4', size: [140, 30, 40], kg: 20, take: false, bolted: true, fixedText: 'It’s bolted to the rest of the police.', desc: 'A dashboard with a heater going full blast, a glove compartment that doesn’t shut, a tin of cough drops, and a St. Christopher whom Mrs. Pike put there and who has been turned, politely, to face the road.' },
          scarf: { is: 'scarf', name: 'folded gray scarf', also: 'scarf, gray scarf, soft gray scarf', if: 'ch>=5', take: false, fixedText: 'You leave it. Somebody folded it, very small, and put it where it could be got at. It’s for somebody else to give back.', desc: 'A soft gray scarf, folded small, on the back seat. It smells of peppermint from here.', smell: 'peppermint' },
          bus: { is: 'boat', cls: 'Fixture', name: 'county bus', also: 'bus', of: 'steel', if: 'ch=4', size: [250, 900, 290], kg: 7000, take: false, bolted: true, fixedText: 'You’re late as it is.', desc: 'A blue bus with COUNTY on the side, in letters that somebody has laid out without measuring. The driver has a newspaper over his face.' },
          snow: { name: 'inch of snow', also: 'snow, snowball', cls: 'Substance', of: 'snow', if: 'ch>=4', size: [2000, 900, 2.5], kg: 9999, take: false, desc: 'One inch, exactly. You’ve put a finger in it.', verbs: { throw: 'You make a snowball, and look around for somebody who’d benefit. There’s only the boot scraper. It takes it well.', eat: 'You put some on your tongue. It tastes of cold, and chimney.', kick: 'You kick it. It’s an inch deep. You feel that it’s let you win.' } },
          sign: { name: 'electric sign', also: 'sign, red sign, red bulbs, letters', cls: 'View', of: 'glass', size: [600, 20, 60], kg: 90, desc: [{ if: 'ch=4', say: 'The sign’s off, by day. You can see that there were letters in the gap once: INDEPENDENT ORDER OF. They’d saved on the bulbs.' }, 'ODD, in red bulbs. Then a gap. Then FELLOWS. It’s been like that for so long that when they mended it, once, there were complaints.'] },
          basket: { art: 'nut_w_basket', is: 'basket', name: 'gardening basket', also: 'basket, trug', of: 'wicker', size: [44, 30, 26], kg: 0.7, desc: 'A split-willow basket, by the porch step, with a pair of very small gloves in it, and the string for the larkspurs.' },
          gloves: { is: 'gloves', name: 'very small gloves', also: 'gloves, gardening gloves', many: true, of: 'leather', in: 'basket', size: [8, 3, 18], kg: 0.05, take: true, desc: 'Leather gardening gloves, about your size when you were nine. There’s a hole in the right forefinger, where she pointed.' }
        }
      }
    },

    // ================================================================ PEOPLE
    people: {
      pike: {
        role: 'the chief of police', attitude: 1, likes: 'food sweet drink coffee cake bread', dislikes: 'writing paper',
        smell: 'wet wool, engine and cough drops', height: 'half a head taller than you, and twice as wide, and sorry about both',
        self: 'Walter Pike says that he’s the chief of police, and that you’d think he’d be used to it by now. He’s been in this town for fifty-seven years, and most of it still calls him Walter.',
        weather: [{ if: 'ch>=4', say: 'Chief Pike looks up, the way a man looks at a bill. It always waits till he’s washed the car, he says.' }, 'Chief Pike looks up, the way a man looks at a bill. He says that it’ll snow. It’s only waiting till he’s washed the car.'],
        knows: {
          grieve: [{ if: 'solved:th_murder', say: 'He starts to say something about Lionel, and it turns out to be something from the summer that Lionel was nine. There was a raft in it. He doesn’t finish.' }, 'He says that he and Lionel built a raft together, the summer that Lionel was nine. Lionel did the thinking, and he did the getting wet.'],
          nora: 'He says that Nora Teale is the only person in the county who has ever told him to wipe his feet in his own station.',
          ezekiel: 'He says that he’d take Ezekiel’s word for the time over the depot clock’s. He frowns at that, as though he’d just heard it.',
          everett: 'He says that Everett comes in once a year, on his own account, to ask if he owes the town anything.',
          philippa: 'He says that he’s driven Mrs. Everett home twice, at three in the morning, in her nightgown. She sat up front and called him Conductor.',
          jude: 'He turns the hat around, once, all the way. He says that he hasn’t talked to Jude Okafor as much as he should have. He says that it’s been going on two years.'
        },
        gift: {
          doughnuts: { say: 'Chief Pike looks at the doughnuts, and then at the house, and then at the doughnuts. “She made those?” he says. He turns to face the other way to eat one, as you might to read a letter.', att: 15 },
          class_picture: { say: 'He holds it out at arm’s length to get it in focus, and finds you, and grunts. “She never took one of us,” he says. “’Thirty-three. She said that we weren’t finished.” He gives it back by the edges.', att: 8, keep: false },
          coffee: { say: 'Chief Pike takes the cup in both hands, and holds it, and doesn’t drink it until you’ve looked somewhere else.', att: 8 },
          food: { say: 'He says that he couldn’t. Then he finds that he can.', att: 8 },
          '*': { say: 'Chief Pike says thank you, and looks for a pocket that isn’t full of certificates, and in the end he just holds it.', att: 3 }
        },
        react: { thank: 'Chief Pike says that it’s nothing. He says it to his hat.', compliment: 'Chief Pike goes a darker red, and looks behind him, in case you meant somebody else.', hug: 'It’s like hugging a wardrobe that’s been told some bad news. After a second, the wardrobe pats you on the back.', apologize: 'Chief Pike says that you’d have to get in line.' },
        topics: {
          dog: { label: 'The dog', nouns: 'dog, wet dog, his dog, a dog', secret: 1, deflect: 'He says that there isn’t a dog. He looks at the back seat, or at where a back seat would be, and changes the subject to tires.', say: 'There was one, he says. Sergeant. Up until April. A brown dog, not much of a dog, no nose at all. He used to ride in the back. Mrs. Pike has been after him to have the car cleaned; and he will, he says. He’s been meaning to.' },
          mrs: { label: 'His wife', nouns: 'mrs pike, his wife, wife, home', rules: [{ if: 'ch>=2', say: 'He says that he went to Mrs. Pike about this one, in the end. She put down her library book, and she said, “Walter, who told you it was ten?” He’d thought, for a second, that she was asking for the salt.' }, { say: 'He says that Mrs. Pike reads two murders a week, from the library, and guesses it by page sixty. He’s asked her not to tell him how. He hasn’t told her about this one. She’s put the book down, though, he says, and she’s looking at him.' }] },
          grace: { label: 'The one about lobsters', nouns: 'grace, lobsters, lobster, the grace, blessing', say: 'He looks around, and lowers his voice, and says it, all the way through, with his eyes shut. It’s short. It does have lobsters in it. It’s oddly beautiful, up until the butter.' },
          sentinel: { label: 'The Sentinel', nouns: 'sentinel, newspaper, the paper, alder falls sentinel, reporters', say: 'He says that it comes out Tuesdays and Saturdays, and that Mr. Alder who owns it has never knowingly printed anything that would upset a person who was in church. It’s a nice paper, he says. He used to think that that was the same thing as a good one.' },
          africa: { label: 'The atlas', nouns: 'atlas, the atlas, africa, nigeria, onitsha', say: 'Chief Pike says that he looked it up in the atlas at the library, after Jude Okafor came. It was a good deal bigger than he’d been led to believe. He says that he’d stood there with his hand on it, and his hand didn’t cover it.' },
          county: { label: 'The county', nouns: 'county, the county, coroner, insurance', say: 'He says that the county is a man named Alvin, at a desk, who wants it on his desk by nine, and hasn’t ever said what he does with it.' },
          cough: { label: 'The cough drops', nouns: 'cough drops, cough drop, cough', say: 'He says that he hasn’t got a cough. It’s only that in his line of work, people like it if you take your time about answering.' }
        }
      },

      grieve: {
        role: 'the doctor', attitude: 1, likes: 'food sweet book keepsake tea', dislikes: 'mud',
        smell: 'peppermint, carbolic soap and a cold car', height: 'a head taller than you, when he remembers to stand up',
        self: [{ if: 'solved:th_murder', say: 'Dr. Grieve says that you know more about him now than anybody living, and that he’s sorry you were put to the trouble.' }, 'Dr. Grieve says that there isn’t a great deal to know. A practice, a car, and one good overcoat. Eleven hundred and four babies, he says; and he brightens. He could tell you most of their names.'],
        weather: 'Dr. Grieve says that it’s chest weather. He says that about most weather.',
        knows: {
          pike: 'He says that Walter Pike is the most honest man he knows, and that it has never once made him happy.',
          nora: 'He says that Nora Teale hasn’t had a day’s illness in thirty-eight years. He believes that the illnesses are afraid of her. He is, a little.',
          ezekiel: 'He says that Ezekiel took out one of his own teeth in 1931, with a pair of pliers, and brought it around afterward to ask if he’d done it right. He had. It was a lovely job.',
          everett: 'He says that Everett was born with a cold, and has been apologizing for it ever since. He says it with great kindness.',
          philippa: 'He says that Philippa’s perfectly well. Some people’s feet are more awake than the rest of them, that’s all.',
          jude: 'He says that Jude Okafor is the best mind in the house and the worst dressed for it. He told Nora so, last winter, and a coat was found.'
        },
        gift: {
          mint_jar: { say: 'He thanks you as if you’d pulled him out of a river. He breaks the stick in two, and gives you the longer half.', att: 14 },
          crossword: { say: 'Dr. Grieve looks at the crossword for some time. “Sunset,” he says. “Well, I still maintain that mine was a perfectly good answer.” He folds it up and puts it away in his breast pocket, on the inside.', att: 10 },
          tea: { say: 'He takes the cup, and turns the handle to the right, and thanks you, and lets it go cold beside the other one.', att: 5 },
          '*': { say: 'Dr. Grieve says how very kind. He looks as though he means it. He looks around for somewhere to put it down where it won’t be forgotten.', att: 4 }
        },
        react: { thank: 'Dr. Grieve says not at all, not at all; and asks if you’re sleeping.', compliment: 'He smiles, and shakes his head, and moves his saucer.', hug: 'You feel him go quite still; and then a hand comes up, and holds the back of your coat, for about as long as it takes to feel a pulse.', apologize: 'He says that people are always apologizing to doctors. It’s the oddest thing. They apologize for bleeding.' },
        topics: {
          babies: { label: 'The babies', nouns: 'babies, baby, children, births', say: 'Eleven hundred and four, he says, and he lost nine, and he can tell you those names too. He does. It takes less than half a minute. It’s the only time that he hasn’t been moving something about on the table.' },
          war: { label: 'The soldiers', nouns: 'war, soldiers, army, stretcher', say: 'He was a stretcher-bearer in 1918, he says, before he was anything. You learn to walk so that whoever you’re carrying doesn’t know that you’re tired.' },
          bag: { label: 'The black bag', nouns: 'bag, black bag, doctors bag', say: 'It was his father’s. There’s a stethoscope in it, and a thermometer, and a clean towel, and a rag doll with a bandage on its head, for asking children where it hurts. The doll, he says, does most of the work.' },
          fellows: { label: 'The Benevolent supper', nouns: 'benevolent supper, benevolent, supper, odd fellows, odd fellows hall, the odd fellows, speech', say: 'He says that it was chicken. It’s chicken every year. Sixty policemen, and somebody has to stand up and tell them something improving while they digest. This year it was his turn.' },
          lionel: { label: 'The name Lionel', nouns: 'the name lionel, lionel, his name, first name', say: 'He says that it was his grandfather’s, and that nobody has ever once shortened it. People seem to feel that they ought to see it through.' },
          tea: { label: 'The tea', nouns: 'tea, teapot, cup', say: 'He says that it’s Nora’s tea, and that it has never yet lost a patient. He’s read that you oughtn’t to give it for shock. He’s never met anybody who’d read that and had a shock.' }
        }
      },

      nora: {
        role: 'the housekeeper', attitude: 1, likes: 'flower keepsake silver spoon fruit', dislikes: 'mud dust ash soot coal',
        smell: 'starch, cinnamon and silver polish', height: 'a head shorter than you, and in charge',
        self: 'Nora says that there’s nothing to say. She came here in 1909 to do the Easter cleaning, and it isn’t finished.',
        weather: 'Nora doesn’t look out. It’ll be whatever it likes, she says, and she’ll be washing the floor after it.',
        knows: {
          pike: 'Nora says that Walter Pike wipes his feet. There aren’t four men in the county she’d say it of.',
          grieve: [{ if: 'solved:th_murder', say: 'Nora folds a dishcloth in half, and in half again, and in half again. She says that he always sent the candy jar back washed.' }, 'Nora says that the doctor’s been very good to this house. She says that she’s been picking up after him on Mondays for nine years, and she’s never minded.'],
          ezekiel: 'Nora says that there’s sawdust in this house in places that Ezekiel Marsh has never been. She doesn’t say it as if she were complaining.',
          everett: 'Nora says that Mr. Everett ate his crusts, as a boy, without being asked, and she’s worried about him ever since.',
          philippa: 'Nora says that there’s always milk on the back of the range at three in the morning. She says it’s for the cat.',
          jude: 'Nora says that he folds his own sheets. She found that out the first week. She went and sat on the cellar steps for a minute, she says, and she couldn’t tell you why.'
        },
        gift: {
          hotel_spoon: { say: 'Nora turns the spoon over and reads the handle. Her face doesn’t move at all. Then it does. “He docked me a week’s pay for a spoon,” she says. “In 1922. One spoon.” She has to sit down. When you go, she’s holding it up to the light, and wiping her eyes with her apron, and she’s still laughing.', att: 25 },
          penny: { say: 'Nora looks at the penny in her palm. “I had that floor up,” she says. “On my knees. With a knife.” She thinks about it. Then she goes to the sink, and drops it down the drain, and dusts off her hands.', att: 15 },
          postcard: { say: 'She reads the front of it, and she reads the back, though she says she hasn’t. She props it up behind the tea tin, where Philippa’s sure to find it.', att: 8 },
          little_horse: { say: 'Nora holds it on the flat of her hand. She doesn’t have to ask whose it is. “He’ll say he never,” she says. It goes on the windowsill, by the geranium, facing in.', att: 15 },
          flower: { say: 'Nora says that somebody’ll have to find water for those now. She’s already found it.', att: 10 },
          '*': { say: 'Nora says you shouldn’t have. She looks it over, front and back, as she would a fish; and then she puts it up on the shelf with the good cups.', att: 5 }
        },
        react: { thank: 'Nora says that it’s what she’s paid for. It isn’t. You both know what she’s paid.', compliment: 'Nora says that you’re letting the heat out.', hug: 'Nora stands it for about two seconds, like a cat being weighed. Then she gives you one pat, between the shoulders, and tells you that your coat wants a button.', apologize: 'Nora says to never mind sorry, and to eat something.' },
        topics: {
          crust: { label: 'The crust', nouns: 'crust, recipe, pastry, pie crust, lard, how she makes it', say: 'Lard, she says, and ice water, and leave it alone. That’s the whole of it. People will not leave it alone. She looks at you quite hard. She says it’s true of most things.' },
          cat: { label: 'The cat', nouns: 'cat, exhibit, the cat, gray cat', say: 'Nora says that she doesn’t hold with cats. She says it with her foot out, so that the cat can put its chin on it.' },
          ham: { label: 'The New Year’s ham', nouns: 'new years ham, new years day, new year, ham, cards, january, proposal, why she says no', secret: 1, deflect: 'Nora asks if you’d like to be useful, and hands you a cloth.', say: 'She says that it’s a ham, that’s all; you’ve got to give a man something to eat, if he’s come across a yard in the snow to be told no. She says that he puts on a collar. She says that one year he was sick, and he didn’t come till the fourth, and she threw out the ham, and then she had to go out and buy another ham.' },
          fellows: { label: 'The Odd Fellows', nouns: 'odd fellows, odd fellows hall, fellows hall, fellows, benevolent supper', say: 'Nora says that she’s been in that hall once, for a wedding. She says that you could have planted beans in the corners.' },
          reverend: { label: 'The Reverend', nouns: 'reverend, reverend sayles, sayles, minister, parson', say: 'Nora says that he’s a good man, and that he always seems to be passing on the day there’s cake. He came by on the Friday. There wasn’t any cake. He came in all the same, and dried the dishes.' },
          boston: { label: 'Trips to Boston', nouns: 'trips to boston, boston, policemen, teaching policemen', say: 'Nora says that Miss Cornelia used to go down on the train for a week or ten days of an autumn, to teach policemen. She came home with a cold every time, and a list. They stopped sending for her, and then they started coming here.' },
          angel: { label: 'The Recording Angel', nouns: 'recording angel, angel', say: 'Nora says that she’s always pictured him with a pad and pencil and two cardigans. She doesn’t know what she’ll say if he’s any taller.' },
          string: { label: 'The ball of string', nouns: 'ball of string, saving string, string', say: 'It comes off packages, she says. You’d never know when you might want it. She’s wanted it twice.' }
        }
      },

      ezekiel: {
        role: 'the carpenter', attitude: 0, likes: 'tool wood pine oak iron toy', dislikes: 'paint tin',
        smell: 'cherry shavings, hide glue and pipe tobacco gone cold', height: 'as long as a plank, and about as wide',
        self: 'Ezekiel says that he’s a carpenter. He says it as another man might say that he’s six foot one. It’s not a matter of opinion.',
        weather: 'Ezekiel licks his thumb and lays it on a board. Dry, he says. He says that a joint will tell you well before the sky does.',
        knows: {
          pike: 'Ezekiel says that Walter Pike sat in that chair there and cried, on the Friday, for about a minute, and then asked him what he owed for the use of it.',
          grieve: [{ if: 'solved:th_murder', say: 'Ezekiel planes a whole length of board before he answers. He says that he made that man a crib once, for the ward. It was a good crib. He says that it’s still a good crib.' }, 'Ezekiel says that the doctor’s got good hands. He doesn’t say that about many people. He’s particular about hands.'],
          nora: 'Ezekiel says that she’s the only person he ever met who could hear if a drawer was shut right.',
          everett: 'Ezekiel says that he tried to teach Everett to use a chisel, in 1912. They stopped by agreement. There’s still a bit of blood on the bench, if you know where.',
          philippa: 'Ezekiel says that he’s found her in the stall, some mornings, asleep in the straw, with a blanket over her. He says that he doesn’t know who’d have put a blanket on her.',
          jude: 'Ezekiel says that he measures. He goes back to work; and after about a minute, he says that he measures twice.'
        },
        gift: {
          horseshoe: { say: 'Ezekiel turns it over, and finds the thin side with his thumb. “Near hind,” he says. “She always did drag it.” He looks around the shop for a place that’s good enough. In the end it goes in the bib of his apron, with the pipe.', att: 25 },
          little_horse: { say: 'He stands it on his palm and doesn’t say anything for a time. “She gave me that,” he says, “the winter Duchess went. I put it away someplace safe.” He sets it on the bench, by the glue, facing the stall.', att: 20 },
          dance_card: { say: 'He holds it a long way off to read it. He gets to the ninth. “Turkey in the Straw,” he says. “She said that I counted out loud.”', att: 12 },
          tool: { say: 'Ezekiel tries the weight of it, and the balance of it, and runs his thumb along the edge of it. Then he nods, and hangs it on a nail, where it looks as if it had always been.', att: 12 },
          '*': { say: 'Ezekiel turns it over to see how it’s made. He seems satisfied that somebody did.', att: 4 }
        },
        react: { thank: 'Ezekiel nods. You’ve known people make speeches that said less.', compliment: 'Ezekiel says that it’s only wood.', hug: 'He stands there with his arms out to the sides, on account of the glue. When you let go he looks down, to see if you’ve set.', apologize: 'Ezekiel says that there’s nothing so crooked it can’t be steamed.' },
        topics: {
          pipe: { label: 'The pipe', nouns: 'pipe, empty pipe, tobacco, smoking', say: 'He takes it out and looks into it. He put it down on that beam there, he says, in March of 1924, for just a second, to shake a man’s hand. It took eleven people and a well to put it out. He hasn’t lit it since. He’s never found out how to stop holding it.' },
          duchess: { label: 'Duchess', nouns: 'duchess, horse, the horse, mare, stall', badge: true, say: 'He says that she was a Morgan, or most of her was. She’d pull anything you asked her to, if you asked her. If you told her, she’d look at you. They bought the Ford in ’22, and he took her off her shoes, and she lived another four years in that stall, retired, and critical.' },
          rocker: { label: 'The rocking chair', nouns: 'rocking chair, rocker, chair with no seat, miss n teale', secret: 1, deflect: 'He finds that there’s something the matter with a clamp.', say: 'He says that it’s for Nora; and that it’s only waiting for its seat. It’s been waiting for that since 1931. A seat’s a morning’s work, he says. But then it’d be a finished chair, and he’d have to take it across the yard, and she’d have to say something about it.' },
          grange: { label: 'The Grange', nouns: 'grange, the grange, grange hall, harvest supper, chairs', say: 'It’s the farmers’ hall, he says, out past the depot. A hundred and forty folding chairs; he puts them out, and he puts them back. He says that there isn’t one of them that hasn’t had his thumb.' },
          reverend: { label: 'The Reverend Sayles', nouns: 'reverend, reverend sayles, sayles, minister, chapel', say: 'Ezekiel says that he’s got a good loud amen. He says that you want that, when you’re up a rope, so as to know where they’ve got to.' },
          boston: { label: 'The Boston train', nouns: 'boston train, boston, tuesday, train', say: 'He used to drive her to the depot for it. He says that she’d count the telegraph poles, out loud, all the way to the train, and tell him if there was one short. One year there was.' },
          birdhouse: { label: 'The birdhouse', nouns: 'birdhouse, wrens, bird house, scale', say: 'He says that Miss Cornelia did him a drawing for a better one. It had a landing in it. He says that you’d have had to teach the wrens to use the stairs.' }
        }
      },

      everett: {
        role: 'the nephew', attitude: 0, likes: 'book paper toy keepsake', dislikes: 'gold money',
        smell: 'ink, camphor and somebody else’s cigars', height: 'taller than you by a head, if he’d let you see it',
        self: 'Everett says that there’s really nothing to tell. He’s Harlan’s son. He says it as you might give an address.',
        weather: 'Everett goes to look out at the weather, and apologizes for it.',
        knows: {
          pike: 'Everett says that Chief Pike has always been very decent. He says that it makes one want to confess to something.',
          grieve: [{ if: 'solved:th_murder', say: 'Everett says that he paid him, every quarter, for two years, and wrote “garden” beside it. He says that he can’t stop thinking about the handwriting.' }, 'Everett says that the doctor sat up with him for three nights, the winter he had pneumonia, and lost to him at checkers, on purpose, eleven times.'],
          nora: 'Everett says that he’s forty-four years old, and he still hides the crusts in his napkin, for fear that she’ll think he doesn’t like them.',
          ezekiel: 'Everett says that Ezekiel once let him hit a nail. He says that it’s still in the bench. It goes in sideways.',
          philippa: 'Everett says “Philippa,” and stops there, as if he’d said a whole sentence. You can see that he thinks he has.',
          jude: 'Everett says that Jude Okafor beats him at chess, and is so polite about it that it takes a day or two to notice.'
        },
        gift: {
          marble: { say: 'Everett holds it up to the light, and shuts one eye. “I was nine,” he says. “I lay there and listened to it roll. I thought, that’s the only blue one there’ll ever be.” He puts it in his vest pocket, and all the rest of the evening you see him make sure of it.', att: 25 },
          penny: { say: 'He looks at it for a long time. He says that his father had the hall floor up for that. “I was sent to bed,” he says. “I hadn’t done anything. It was a general precaution.” He puts it in the saucer with the change, and then he takes the slip of paper and corrects it. $1.15.', att: 15 },
          hotel_spoon: { say: 'Everett reads the handle, and turns the color of the red ink. Then he makes a noise that you wouldn’t have thought he had in him. It’s a giggle. “He put his *name* on it,” he says.', att: 20 },
          postcard: { say: 'He reads it twice. “As far as the front gate,” he says. “I do wish she’d said.” He puts it in his breast pocket, and squares it.', att: 20 },
          '*': { say: 'Everett says oh, thank you, and oh dear, he hasn’t got anything for you. He looks about for something. You talk him out of the inkstand.', att: 5 }
        },
        react: { thank: 'Everett says, no, no, thank *you*; and there’s a danger for a moment that it’ll go on.', compliment: 'Everett looks at the portrait, as if to see whether it had heard.', hug: 'There’s a good deal of suit, and somewhere inside it, Everett, holding perfectly still, so as not to be any trouble.', apologize: 'Everett says that, no, it was his fault. You hadn’t said what it was.' },
        topics: {
          chess: { label: 'The chess game', nouns: 'chess, chessboard, game, the queen', say: 'He says that they play by note: one move in the morning and one at night. He says that Mr. Okafor will lose his queen on Tuesday if somebody doesn’t tell him, and so he’s told him. Twice.' },
          taxation: { label: 'The book about taxation', nouns: 'taxation, library book, book about taxation, tax book', say: 'He says that it’s for staying awake. He says that he may have misjudged it.' },
          flowers: { label: 'The flowers', nouns: 'flowers, grave, the fifteenth, churchyard', secret: 1, deflect: 'He says that it’s nothing; that he just goes by there sometimes.', say: 'White ones, he says, if they have them. He goes at noon, on the fifteenth of October, when everybody’s at lunch. There’ve always been some there before him. He had thought that it was Aunt Cornelia. He asked her, last year, and she said that she had thought it was him.' },
          eyeshade: { label: 'The eyeshade', nouns: 'eyeshade, green eyeshade, visor', say: 'It was issued to him by the bank, he says, in 1925. He puts a hand up to it, and seems surprised to find his forehead underneath.' }
        }
      },

      philippa: {
        role: 'Everett’s wife', attitude: 1, likes: 'toy flower book keepsake coffee sweet', dislikes: 'medicine',
        smell: 'coffee, cold cream and lamp oil', height: 'up to your chin, and never there for long',
        self: 'Philippa says that she’s two people, really, and that you’ve got the daytime one. She hears that the other’s very capable.',
        weather: 'Philippa says that it’s the kind of cold you can hear. She’d know, she says. She’s out in it more than most.',
        knows: {
          pike: 'Philippa says that Chief Pike once drove her home, she’s told, and that she tipped him a nickel.',
          grieve: [{ if: 'solved:th_murder', say: 'Philippa pulls the cardigan tight. She says that she keeps wanting to ask somebody about it, somebody sensible, and that it’s always him she thinks of.' }, 'Philippa says that he’s the only one who doesn’t whisper when she comes into a room.'],
          nora: 'Philippa says that Nora cuts her toast into fingers when there’s been a bad night, and has never once said why.',
          ezekiel: 'Philippa says that Ezekiel sanded the edge of every table in the house, the first winter that she was here. Nobody had asked him to. She’d had bruises, and then she didn’t.',
          everett: 'Philippa says that he proposed to her in a letter with a carbon copy. She’s got the carbon. She thinks it’s the more romantic of the two.',
          jude: 'Philippa says that Jude Okafor told her the whole of the benzene ring, in her sleep, in the rain, and that she dreamed about it for a week. She says that there was a snake.'
        },
        gift: {
          postcard: { say: 'Philippa takes the postcard, and goes pink. “Oh, no,” she says. “I never mail them. That’s the point of them.” She looks at it. “It’s got a stamp on it, though,” she says. “Hasn’t it.”', att: 12 },
          little_horse: { say: 'She makes it gallop up the quilt, and over the pillow, and stop. “She’s got one ear back,” says Philippa. “She’s listening for something.” It goes under the lamp, where she can see it.', att: 18 },
          coffee: { say: 'Philippa says that you’ve saved her life, and drinks it standing up, all in one go, like somebody putting out a fire.', att: 10 },
          straw_hat: { say: 'She turns it around by the brim, and doesn’t put it on. “I’ll keep it out of the sun for her,” she says.', att: 8 },
          jar_moth: { say: 'She looks in through the tumbler. “We’ve met,” she says.', att: 5, keep: false },
          '*': { say: 'Philippa says how lovely, and that nobody’s to tell her what it is until she’s guessed.', att: 7 }
        },
        react: { thank: 'Philippa says don’t be silly; and then she says, no, do. It’s nice.', compliment: 'She laughs, and looks at the floor to make sure of it, and it’s still there.', hug: 'She hugs you back at once, hard, with her cold feet on your shoes, and then says oh, sorry, she’d thought you might be going somewhere.', wake: 'She says that she’s awake! She’s awake. She checks, by pinching you.', apologize: 'Philippa says that if she can’t remember it, it doesn’t count. It’s been a great help to her, that rule.' },
        topics: {
          finland: { label: 'Trains to Finland', nouns: 'trains to finland, finland, helsinki, timetable, timetables, railroad timetable, trains, abroad', say: 'It’s light all night in the summer, she says. All of it, all night. She doesn’t see how anybody could sleepwalk there. You’d simply be out for a walk.' },
          book: { label: 'The library book', nouns: 'library book, book, novel, sleeper in the lighthouse, lighthouse', say: 'She tells you who did it. Then she claps both hands over her mouth. Then she tells you that it doesn’t matter, it’s quite obvious, it’s the one that everybody likes.', if: 'solved:th_murder' },
          novel: { label: 'The library book', nouns: 'library book, book, novel, sleeper in the lighthouse, lighthouse', say: 'It’s about a man in a lighthouse, she says, who’s found asleep, and isn’t. She’s read the end. She won’t tell you. She’s bursting to.', if: '!solved:th_murder' },
          milk: { label: 'Hot milk', nouns: 'hot milk, milk, three in the morning', say: 'She says that you wake up on a kitchen chair with a cat on your feet and a cup in your hand, and there’s Nora, with her back to you, polishing something. And neither of you says a word. It’s one of the nicest things that she knows.' }
        }
      },

      jude: {
        role: 'the photographer', attitude: 0, likes: 'book writing instrument coffee fruit', dislikes: 'mud dust',
        smell: 'soap, vinegar and starch', height: 'about your height, and a good deal straighter',
        self: 'Jude Okafor says that he’s a student of chemistry, that he makes photographs, and that he pays his rent on Fridays. He seems to feel that this covers it.',
        weather: 'Jude Okafor says that he has looked it up, and the word for this is “brisk.” He says that in his opinion the word is not doing its share.',
        knows: {
          pike: [{ if: 'ch>=5', say: 'Jude Okafor says that the Chief now understands fixer about as well as anybody could in twenty minutes. He says it kindly.' }, 'Jude Okafor says that Chief Pike has been very correct. He lines up the edge of a tray. He says that he knows the word from both sides.'],
          grieve: [{ if: 'solved:reel', say: 'He takes off his spectacles, and wipes them, and doesn’t put them back on for some time.' }, 'Jude Okafor says that the doctor asked him about his mother, by name. He’d only mentioned it once.'],
          nora: 'Jude Okafor says that there is a hot brick in his bed every night from November on, wrapped in flannel. He has thanked Miss Teale for it. She says that she doesn’t know what he’s talking about.',
          ezekiel: 'Jude Okafor says that he and Mr. Marsh once spent a whole Sunday afternoon in the shop without speaking. He says that he’d call it the best conversation he’s had in this country.',
          everett: 'Jude Okafor says that Mr. Thrale once knocked on the cellar door for ten minutes to ask if he was disturbing him.',
          philippa: 'Jude Okafor says that Mrs. Thrale is an excellent listener. He says that she was asleep at the time.'
        },
        gift: {
          airmail: { say: 'He takes the stamp by its edges, and looks at it, and goes on looking at it. “This is what it costs,” he says. “It’s exactly what it costs. How did you know?” He puts it inside the cover of the dictionary, at “snow.”', att: 25 },
          postcard: { say: 'He turns it over, and reads it, since you’ve given it to him; and gives it back. He says that he thinks that this one has already got an address.', att: 5, keep: false },
          coffee: { say: 'He thanks you, and holds the cup for the warmth, and drinks it when it’s cool enough to be safe near the trays.', att: 10 },
          apples: { say: 'He takes one, and polishes it on his sleeve, and says that at home they’re in the shop window, one at a time, in paper, like jewels. He eats it, core and all.', att: 10 },
          book: { say: 'He opens it from the back, to see if there’s an index; and he smiles.', att: 12 },
          '*': { say: 'Jude Okafor thanks you, and asks what he may give you in return, and won’t hear that it’s nothing. You get a paper clip.', att: 5 }
        },
        react: { thank: 'He bows, about an inch.', compliment: 'He says, “That’s kind,” and moves on to the next thing, and you see that he’s put it somewhere to look at later.', hug: 'He’s so surprised that he hugs you back; and then he steps away, and straightens his vest, and then yours.', apologize: 'He says that there’s no need; and then he says that he accepts it, since you’ve gone to the trouble.' },
        topics: {
          winter: { label: 'The winters', nouns: 'winter, winters, snow, cold, how the winters are treating him', say: 'He says that nobody had told him that it would be quiet. They’d told him it was cold, and white, and to buy boots. He went out to the end of the drive, that first morning, and stood in it, and he couldn’t hear anything at all; and he thought that he’d gone deaf, or been forgiven for something.' },
          apostrophes: { label: 'The apostrophes', nouns: 'apostrophes, apostrophe, corrections', say: 'He says that she’d send his labels back with a red ring around each one. He’d begun to put one in the wrong place, now and then, on a Thursday. She always found it. He says that it seemed to cheer her up.' },
          running: { label: 'Running for the bus', nouns: 'running, run, runs, six forty, bus stop', say: 'Eight minutes, he says, from the kitchen door to the bus stop, if you know where the ice is. He ran for his school. He doesn’t say how well, so you gather that it was very well.' },
          expectations: { label: 'The book by Dickens', nouns: 'book by dickens, great expectations, dickens, novel, reading', say: 'He says that he’s read it four times. The first time, he was sorry for Pip. He says that it’s Joe, now.' }
        }
      }
    },

    // ================================================================ THE STORY’S OWN THINGS
    items: {
      summons: { of: 'paper', size: [18, 0.1, 26], kg: 0.01 }, finishcard: { of: 'card', size: [12.7, 0.1, 7.6], kg: 0.004 },
      prints: { of: 'paper', size: [6, 1, 9], kg: 0.05 }, yourfigure: { of: 'basswood', size: [2, 1.5, 7], kg: 0.008 },
      loupe: { of: 'brass', size: [3, 3, 3], kg: 0.03 }, tinypick: { of: 'steel', size: [1, 1, 2], kg: 0.002 },
      instructions: { of: 'card', size: [12.7, 0.1, 7.6], kg: 0.004 }, rulebox: { of: 'tin', size: [14, 9, 9], kg: 0.2, also: 'cough drop tin' },
      effects: { of: 'paper', size: [16, 1, 24], kg: 0.03 }, tinychair: { of: 'basswood', size: [1.8, 1.8, 3.8], kg: 0.002 },
      report: { of: 'paper', size: [21, 0.1, 28], kg: 0.01 }, mintbow: { of: 'paper', size: [3, 1, 1.5], kg: 0.001 },
      photo38: { of: 'paper', size: [28, 0.2, 36], kg: 0.05 }, wirereceipt: { of: 'paper', size: [9, 0.1, 14], kg: 0.002 },
      collector: { of: 'paper', size: [18, 0.1, 24], kg: 0.01 }, callbook: { of: 'paper', size: [10, 0.1, 16], kg: 0.003 },
      powder: { of: 'paper', size: [6, 0.3, 3], kg: 0.001 }, lampglass: { of: 'glass', size: [1.6, 0.4, 3], kg: 0.002 },
      baluster: { of: 'wood', size: [4, 4, 58], kg: 0.6 }, tracing: { of: 'paper', size: [4, 4, 92], kg: 0.08 },
      brasskey: { of: 'brass', size: [3, 0.6, 9], kg: 0.05 }, tinynews: { of: 'paper', size: [2.5, 0.1, 3.5], kg: 0.001 },
      sampler: { of: 'linen', size: [34, 0.3, 38], kg: 0.08 }, rosring: { of: 'gold', size: [2, 2, 0.4], kg: 0.004 },
      rosletter: { of: 'paper', size: [14, 0.1, 20], kg: 0.004 }, cert38: { of: 'paper', size: [20, 0.1, 28], kg: 0.008 },
      ledgerpage: { of: 'paper', size: [22, 0.1, 34], kg: 0.01 }, bellbook: { of: 'paper', size: [9, 1, 14], kg: 0.06 },
      busticket: { of: 'paper', size: [4, 0.1, 8], kg: 0.001 }, program: { of: 'card', size: [11, 0.2, 18], kg: 0.01 },
      filmcan: { of: 'tin', size: [11, 11, 3], kg: 0.15 }, strip: { of: 'stuff', size: [3.5, 0.1, 180], kg: 0.02 },
      wednesday: { of: 'paper', size: [6, 0.1, 9], kg: 0.004 }, burntcard: { of: 'card', size: [5, 0.1, 4], kg: 0.001 },
      drfigure: { of: 'basswood', size: [2, 1.5, 7.6], kg: 0.008 }, twelfth: { of: 'paper', size: [0.4, 0.1, 0.6], kg: 0.001 }
    },
    features: {
      model: { of: 'basswood', size: [152, 62, 84], kg: 52 },
      steps: { of: 'oak', size: [48, 80, 130], kg: 19, also: 'handrail, treads, tread, bottom tread' },
      stove: { is: 'stove', cold: true, also: 'lions feet, notch' },
      gluepot: { of: 'iron', size: [16, 16, 14], kg: 2.4, also: 'wick, water jacket' },
      thermo: { of: 'glass', size: [10, 3, 34], kg: 0.4, also: 'magnet, magnet on a string, chart, tube' },
      pinboard: { of: 'cork', size: [90, 2, 60], kg: 3, also: 'seedsmans bill, bill, four pins' },
      camera: { of: 'steel', size: [60, 60, 140], kg: 9, also: 'strip of tape, tape, clockwork motor, motor, little door in the side' },
      watch: { of: 'silver', size: [5, 1.5, 6], kg: 0.09 }, secondchair: { of: 'wood', size: [46, 48, 98], kg: 6 },
      figurebox: { of: 'wood', size: [30, 20, 9], kg: 0.8, also: 'hollows, gray felt, brass catch' },
      m_landing: { also: 'broken pieces, gap in the rail, little rail, rail' }, m_shop: { also: 'skirt, little tower' }, m_cellar: { also: 'little book, little blanket' }, m_ros: { also: 'dent, little key, key, little green dress, green dress' }, m_study: { also: 'stamp' }, m_dining: { also: 'tiny photograph' },
      chest: { of: 'oak', size: [130, 48, 62], kg: 42, also: 'pile of sheets, fold, bed linen' }, eastwall: { of: 'paper', size: [1200, 1, 270], kg: 9999, also: 'picture, keyhole, door key, seam, door-shaped line, line, little lock, lock' },
      rail: { of: 'wood', size: [340, 9, 96], kg: 90 }, colorwindow: { of: 'glass', size: [90, 4, 170], kg: 40, also: 'beehive, yellow hive, thrift, figure of thrift' },
      bluelamp: { of: 'brass', size: [20, 20, 48], kg: 2.6, also: 'chip, rim' }, coalbox: { of: 'brass', size: [44, 30, 30], kg: 5, also: 'fire' },
      ribbon: { of: 'silk', size: [2.5, 0.1, 137], kg: 0.01, also: 'bow' }, powders: { of: 'card', size: [12, 8, 5], kg: 0.08, also: 'empty paper, chest' },
      trunk: { of: 'leather', size: [95, 52, 60], kg: 24, also: 'lid, summer things, winter things' }, dress: { of: 'silk', size: [48, 6, 118], kg: 0.6, also: 'wardrobe door, dress from the photograph' },
      samplerframe: { of: 'wood', size: [46, 40, 90], kg: 3, also: 'border, clean linen, cloth' }, calendar: { of: 'paper', size: [18, 2, 26], kg: 0.3, also: 'leaf, leaves, top leaf, little knot' },
      rosdesk: { of: 'wood', size: [80, 50, 76], kg: 15, also: 'clean oblong' }, shutters: { of: 'pine', size: [120, 4, 170], kg: 24, also: 'nails, ladder, windowsill, duster' },
      clock: { is: 'clock', of: 'oak', size: [52, 30, 218], kg: 60, stopped: 'a quarter to eleven' }, tray: { of: 'brass', size: [32, 20, 2], kg: 0.7, also: 'lady, orphans' },
      lookglass: { of: 'glass', size: [70, 4, 96], kg: 13, also: 'pale square, backing paper' }, place: { of: 'cloth', size: [50, 40, 12], kg: 1.4, also: 'dust, crease, wineglass' },
      sideboard: { of: 'oak', size: [170, 55, 96], kg: 85, also: 'cold mutton, water' }, curtains: { also: 'sash' },
      portrait: { of: 'cloth', size: [110, 6, 130], kg: 16, also: 'painter, gray mustache' }, needlepoint: { of: 'linen', size: [40, 2, 26], kg: 0.9, also: 'bees, border of bees' },
      hdesk: { is: 'desk', of: 'oak', size: [210, 110, 78], kg: 130, also: 'boston postmark, rowboat' }, ledgers: { of: 'leather', size: [400, 30, 260], kg: 600, also: 'shelf, gap in the row, page' }, sofa: { is: 'sofa', of: 'leather' },
      wicker: { is: 'armchair', of: 'wicker', size: [66, 66, 92], kg: 7 }, ferns: { of: 'leaf', size: [50, 50, 60], kg: 6, also: 'dead fern, moss' },
      telephone: { is: 'telephone', of: 'wood', size: [24, 18, 60], kg: 5, also: 'string, book on a string' }, spoons: { of: 'silver', size: [60, 40, 3], kg: 1.9, also: 'set' },
      pie: { of: 'bread', size: [26, 26, 7], kg: 1.2, also: 'pie crust, nick' }, range: { is: 'stove', of: 'iron', size: [160, 80, 90], kg: 320 }, kchair: { is: 'chair', also: 'seat' },
      keyring: { of: 'iron', size: [12, 2, 18], kg: 0.6, also: 'paper tag, tags' },
      coalbin: { of: 'coal', size: [260, 180, 120], kg: 1800, also: 'scuttle' }, cot: { is: 'bed', of: 'iron', size: [80, 190, 50], kg: 22, also: 'bus timetable, camera strap, page, line, children, six children, tallest boy, family, church' },
      viewer: { of: 'steel', size: [24, 18, 26], kg: 2.2, also: 'ground glass, picture' }, prints_line: { of: 'paper', size: [300, 0.1, 20], kg: 0.3, also: 'photographs, chair leg, egg, white bun, gray cardigan' },
      cans: { also: 'black tape, tape, label, gap' },
      longbox: { of: 'cherry', size: [158, 52, 42], kg: 34, also: 'lid, cover' }, rafters: { also: 'table leaves, sleigh runner, bundle' }, lathe: { of: 'iron', size: [170, 60, 120], kg: 180 },
      bellnail: { also: 'bell book, bell, cover' }, stall: { also: 'board' }, gluebench: { also: 'table' },
      housefront: { also: 'tower window, colored window' }, pikecar: { of: 'steel', size: [185, 490, 170], kg: 1500, also: 'star, hole, black ford' }, chapel: { also: 'belfry, square belfry' }
    },

    // ================================================================ ODDITIES
    eggs: [
      { say: ['look behind the portrait', 'look behind harlan', 'look behind portrait'], if: 'in:study', text: 'You tilt it out from the wall. On the back, in the painter’s hand: “Legs: $40. Declined.” And under that, quite small, in charcoal, a pair of legs, running.' },
      { say: ['where are harlans legs', 'legs', 'look at harlans legs', 'harlans legs'], text: 'Legs were extra.' },
      { say: ['count the spoons', 'count spoons'], if: 'in:kitchen ch<5', text: 'Forty-eight. You don’t say so out loud. She’d only have to start again.' },
      { say: ['count the stairs', 'count stairs'], if: 'in:hall|in:landing', text: 'Thirteen, going down. Thirteen, coming up. You try it once more, quickly, to catch it out.' },
      { say: ['count the corners', 'count corners'], text: 'Four. It’s nearly always four. She liked it that you checked.' },
      { say: ['count the jars', 'count jars'], if: 'in:workshop', text: 'You get to sixty, and find that you’ve been reading them instead.' },
      { say: ['ring the little doorbell', 'ring the doorbell', 'ring the little bell', 'knock on the little door'], if: 'in:workshop', text: 'There’s a bell beside the little front door. You press it, with the head of a pin. It makes a sound like a spoon touching a glass, in another house. Nobody comes. You’d been braced for that.' },
      { say: ['say excuse me', 'excuse me'], text: 'You say “Excuse me,” to nobody in particular. A long way off, somebody says it back.' },
      { say: ['finish it'], text: '“Finish it,” says the card. That’s all right for a card.' },
      { say: ['stand on it', 'youre standing on it', 'chief youre standing on it', 'look at my feet'], text: 'You look down, to see if you’re standing on it. You aren’t. You move anyway.' },
      { say: ['raise my hand', 'raise your hand', 'put up my hand', 'put my hand up'], text: 'You put up your hand. It’s the house: it does it to you. Nobody calls on you. After a while you take it down again and work it out for yourself; and that, now that you think about it, is how it always used to go.' },
      { say: ['look left to right', 'left to right', 'right to left'], text: 'Left to right; then top to bottom; then right to left, in case it has noticed you coming.' },
      { say: ['sleepwalk', 'walk in my sleep', 'close my eyes and walk'], text: 'You shut your eyes, put your hands out, and walk four steps. It’s a great deal harder than it looks. You say excuse me to a wall.' },
      { say: ['slide down the banister', 'slide down banister', 'slide down the rail', 'slide down rail'], if: 'in:landing', text: 'You look at the rail. You look over it, at the tall clock. You take the stairs.' },
      { say: ['say grace', 'say the grace', 'say a prayer'], text: '“For what we are about to receive,” you begin; and that’s as far as you get, because all that you can think of is lobsters.' },
      { say: ['say thrift', 'thrift'], text: 'You say it out loud. You feel, distinctly, a light go off in some other room.' },
      { say: ['say sorry to cornelia', 'apologize to cornelia', 'tell cornelia im sorry', 'say sorry im late', 'sorry im late'], text: 'You say it out loud. It’s quite a small thing, once it’s out. It would go in a matchbox. The house doesn’t say anything; but then she never did, right away. She’d let you hear it first.' },
      { say: ['ask the clock', 'ask the furniture', 'ask the chair', 'question the furniture', 'interview the furniture'], text: 'Furniture hasn’t learned how to lie. It hasn’t learned to speak up, either. You’ll have to go and look at it.' },
      { say: ['talk to the cat', 'question the cat', 'interview the cat', 'interrogate the cat'], if: 'in:kitchen', text: 'You put the whole of the case to Exhibit, from the beginning. Exhibit listens with its eyes shut. At the end of it, it gets up, turns around once, and lies down facing the other way. You’ve had worse from district attorneys.' },
      { say: ['shrink', 'get small', 'become small', 'go into the model', 'climb into the model', 'enter the model', 'get in the model'], if: 'in:workshop', text: 'You put your eye to the little hall, and shut the other one. For about a second and a half you’re standing in it, with your hat in your hand, and the coats smell of rain. Then you breathe, and a curtain moves on the second floor, and you’re enormous again.' },
      { say: ['turn off the lights', 'turn out the lights', 'put out the lights', 'turn off the model'], if: 'in:workshop !scare_on', text: 'You get as far as finding the switch. She has left them all on, for you. You leave them on.' },
      { say: ['play chess', 'move the queen', 'move queen', 'move his queen'], if: 'in:study', text: 'It isn’t your game. You do look at the queen, though. Oh, dear.' },
      { say: ['step on the ninth stair', 'stand on the ninth stair', 'ninth stair'], if: 'in:hall|in:landing', text: 'You step on it. It speaks. Three doors open, a crack, and three doors shut.' },
      { say: ['take notes', 'write that down', 'write it down'], text: 'You get out your notebook, and write it down, and put the time beside it. You look at the time. You look at a clock. You correct the time.' },
      { say: ['knock on the wall', 'knock on wall', 'tap the wall', 'tap on the wall'], if: 'in:passage !solved:paper', text: 'Solid. Solid. Solid. Solid; and then a yard or so that’s politer than the rest.' }
    ],

    notNames: 'Nov, Monday Mr, Handle, Room, So I’ve, She’d, Detective',

    // the two woods that everything here turns on
    materials: {
      basswood: { feel: 'smooth, pale and a little soft, like the inside of a wrist', smell: 'very little: a clean board, and a trace of glue', taste: 'It tastes of wood that is minding its own business', knock: 'a small, dry, polite sound' },
      cherry: { feel: 'like satin that has been told a secret', smell: 'cut cherry, which is nothing like cherries', taste: 'It’s bitter, and then, a good while later, it isn’t', knock: 'a short, sure, rather dark sound' }
    }
  };

  root.__KeepersWorlds = root.__KeepersWorlds || {};
  root.__KeepersWorlds.nutshell = W;
  if (typeof module !== 'undefined' && module.exports) module.exports = W;
})(typeof window !== 'undefined' ? window : globalThis);
