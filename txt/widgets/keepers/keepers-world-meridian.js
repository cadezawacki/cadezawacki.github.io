/* The world of "Midnight at the Meridian" (keepers-story-meridian.js): what is in the rooms of the
 * Hotel Meridian on its last night, and who its people are when nobody is asking about the clock. */
(function (root) {
  'use strict';

  // Everything here goes back to its place at seven o’clock with the rest of the evening (newEvening in the
  // story), and playing with any of it takes no time (the trigger n_oddments).

  var W = {
    implicit: false, hours: 12,

    // Snow at seven, a gap with stars in it while Miss Marchetti sings, more snow, and then none.
    weather: [
      { is: 'clear', if: 'ch>=6', temp: 'freezing', note: 'The snow has stopped for good.',
        sky: 'A hard blue morning, with the sun coming up over Corliss and every roof in it smoking.',
        night: 'A clear night at last, and so many stars that it looks like carelessness.',
        inside: 'The snow has stopped, and the panes have gone from black to blue.' },
      { is: 'clear', if: 'clock>=23:45', temp: 'freezing', note: 'The snow has stopped.',
        night: 'The snow has stopped. The sky has gone up a long way, and there are stars in it.',
        inside: 'Outside the glass, for once, nothing is coming down.' },
      { is: 'clear', if: 'clock>=20:50 clock<22:00', temp: 'freezing', note: 'The snow has left off, though not as if it meant it.',
        night: 'A hole has come in the snow clouds, about the size of the hill, and it is full of stars.',
        inside: 'The snow has left off for a while. You can see a few stars, and your own face, looking for them.' },
      { is: 'snow', temp: 'freezing', note: 'Three feet of it already, and more coming.',
        night: 'Snow, coming down past the lamps as if it had all night.',
        inside: 'Snow feathers down past the glass and heaps on the sill, on top of the snow that was there.' }
    ],

    rooms: {
      // ------------------------------------------------------------------ the ground floor
      lobby: {
        terrain: { like: 'hall', floor: 'tile', walls: 'plaster' },
        listen: 'the tall clock making up its mind once a second, and over it, a long way up, another one that made up its mind years ago',
        smell: 'floor wax, coal smoke, wet wool, and very faintly, sixty porters',
        things: {
          doormat: { cls: 'Fixture', name: 'doormat', also: 'mat, door mat', of: 'straw', size: [180, 90, 3], kg: 9, desc: [{ if: 'count:loops>=3', say: 'You know this doormat better than you know most people. It says MERIDIAN, and there is a bald place where you always land.' }, 'A bristly brown doormat that says MERIDIAN, with forty years of other people’s weather in it.'],
            under: { text: 'You turn up the corner. Under it is a penny that a train has been over: as long as your thumb, and as thin as a petal. Somebody small was very proud of that once.', reveals: 'flatpenny', again: 'Tile, and the ghost of the word MERIDIAN in clean dust.' } },
          flatpenny: { cls: 'Prop', name: 'flattened penny', also: 'penny, flat penny', of: 'copper', size: [5, 2, 0.1], kg: 0.003, hidden: true, tags: 'keepsake toy', desc: 'A penny that has been laid on a railroad track and waited for. You can still make out half a wreath.' },
          chandelier: { cls: 'Fixture', name: 'chandelier', also: 'crystals, crystal, chandelier like a fountain', of: 'crystal', size: [220, 220, 180], kg: 300, take: false, fixedText: 'It took eleven men and a mule to put it up there.', desc: 'Two thousand pieces of cut glass, falling from the ceiling and not arriving.', sound: 'Now and then two of the pieces touch, and it says something very small and expensive.' },
          compassrose: { cls: 'Fixture', name: 'compass rose', also: 'compass, rose, north, tiles, floor tiles, mosaic', of: 'tile', size: [400, 400, 2], kg: 900, take: false, fixedText: 'It is the floor.', desc: 'Thirty-two points in brown and cream tile. South is as good as new. North has been worn into a shallow dish, because North is where the elevator is.', verbs: { standon: 'You stand on North. You do not feel any more certain of anything.' } },
          loosetile: { cls: 'Fixture', name: 'loose tile', also: 'tile', of: 'tile', size: [15, 15, 2], kg: 0.6, take: false, fixedText: 'You lift it, and it leaves such a neat square hole that you put it back.', desc: 'One tile by the desk rocks when you step on it, and says “clock.” You would think that it was making fun of somebody.',
            under: { text: 'In the bed of dry cement under the tile there is a lead soldier, lying at attention. He must have been posted there when they laid the floor.', reveals: 'soldier', again: 'A square of dry cement with the shape of a very small man in it.' } },
          soldier: { cls: 'Prop', name: 'lead soldier', also: 'soldier, toy soldier', of: 'lead', size: [2, 1, 5], kg: 0.03, hidden: true, tags: 'toy keepsake', desc: 'A lead soldier in a blue coat, five centimeters tall, with most of his face gone. He has been guarding the front desk for forty years and has never let anybody past without their noticing.' },
          stairs: { is: 'stairs', name: 'main stairs', also: 'stairs, staircase, main staircase, banister, stair carpet', desc: 'The main stairs, wide enough for two crinolines and an argument. The carpet has been turned round, end for end, so that the worn part is where nobody goes now.' },
          gate: { is: 'gate', name: 'elevator gate', also: 'gate, brass gate, cage', of: 'brass', desc: 'A folding brass gate, polished every day at the height of one man’s hand and nowhere else.' },
          bell: { is: 'bell', name: 'brass bell', also: 'bell, desk bell, brass bell', desc: 'A brass bell with a button on top, for people who are in a hurry to be kept waiting.', verbs: { ring: [{ if: 'count:loops>=3', say: 'Ting. You look up to see who wants you. It gets you every time.' }, 'Ting. Nobody comes. It takes you a moment to work out that the person who should have come is you.'] } },
          pencil: { is: 'pencil', name: 'desk pencil', also: 'pencil', desc: [{ if: 'count:loops>=1', say: 'It is a new pencil, at seven. Your teeth marks are in it already. They match.' }, 'A new pencil, sharpened by somebody who disapproves of blunt ones.'] },
          ink: { is: 'inkwell', name: 'inkwell', also: 'ink, inkwell, desk pen', desc: 'Blue-black, and full to the shoulder. The pen is chained to it, like a dog that has a record.' },
          letterscales: { is: 'scales', name: 'letter scales', also: 'scales, postal scales', desc: 'Small brass scales for weighing the mail. The last three guests all wrote home in October to say how quiet it was.' },
          ebonyruler: { is: 'ruler', name: 'ebony ruler', also: 'ruler', of: 'wood', desc: 'A round black ruler, a foot long, for ruling lines in the hotel’s books. It has rolled off this desk so many times that it knows the way.' },
          mybag: { is: 'bag', name: 'your bag', also: 'bag, my bag, carpetbag, luggage', proper: true, desc: 'Everything that you own that you would mind losing: a clean shirt, a book you have not finished, and a sandwich. It weighs nothing at all at seven, and rather more by eleven.' },
          sandwich: { cls: 'Food', name: 'cheese sandwich', also: 'sandwich, cheese', of: 'bread', size: [12, 12, 4], kg: 0.2, in: 'mybag', tags: 'food', eat: [{ if: 'count:loops>=2', say: 'You eat your sandwich. You have eaten this same sandwich on every evening that you have been hungry, and it has never once been any smaller at seven. There are worse arrangements.' }, 'You eat your sandwich standing up, with your back to the photographs. It is the best sandwich you have ever had on a job, and it is the only one.'], desc: 'Cheese, and a pickle that has moved.' },
          umbrellas: { cls: 'Container', name: 'umbrella stand', also: 'umbrella rack', of: 'iron', size: [40, 40, 60], kg: 14, holds: 30, desc: 'An iron stand in the shape of a heron who has swallowed something. One umbrella has been in it since 1922.' },
          umbrella: { is: 'umbrella', name: 'old umbrella', also: 'umbrella', in: 'umbrellas', desc: 'A black umbrella with a duck’s head for a handle. The duck looks as if it had expected to be sent for.' },
          palm: { is: 'bush', name: 'potted palm', also: 'palm, plant, brass pot, pot', of: 'leaf', take: false, fixedText: 'It is taller than you are, and has been here longer.', desc: 'A palm in a brass pot, with its elbows out. It has been watered every Sunday since the opening, with whatever was left in the glasses, and seems to have made its peace with it.', behind: 'Behind the palm there is a chair nobody can see, and an ashtray, and a view of the whole lobby through leaves. Somebody used to like it here.' },
          postcards: { cls: 'Readable', name: 'rack of postcards', also: 'postcards, postcard, cards, rack of cards', many: true, of: 'card', size: [30, 30, 50], kg: 1.5, take: false, fixedText: 'You take one, and put it back. Who would you tell?', text: 'GREETINGS FROM THE HOTEL MERIDIAN. ONE HUNDRED ROOMS. ELECTRIC LIGHT. A CLOCK YOU CAN SEE FROM THE SEA.', desc: 'A wire rack of picture postcards, all alike: the hotel on its hill, colored by hand by somebody who had never seen snow and had made it slightly pink.' },
          birdcage: { cls: 'Furniture', name: 'luggage cart', also: 'cart, luggage cart, trolley, luggage trolley', of: 'brass', size: [120, 60, 180], kg: 30, desc: 'A brass cart like a birdcage, for carrying trunks. One wheel has always wanted to go to the lounge.', verbs: { push: 'You give it a push. It sets off quite willingly for the elevator, thinks better of it, and goes and stands by the lounge door.', climb: 'You are the night clerk. You look round, and there is nobody. You do not. You very nearly do.' } },
          abelscap: { cls: 'Fixture', name: 'Abel’s cap', proper: true, also: 'cap, burgundy cap', if: 'here:abel', of: 'wool', size: [28, 28, 12], kg: 0.2, take: false, fixedText: 'It has somebody in it.', desc: 'A burgundy cap with a patent peak. It sits a little to the left, like a picture that everybody has got used to.' },
          lostglove: { cls: 'Wearable', name: 'evening glove', also: 'glove, long glove', of: 'silk', size: [10, 45, 1], kg: 0.05, tags: 'clothes keepsake', desc: 'One long white evening glove, left hand. It has been buttoned up again by somebody, as if to keep the arm in.' },
          lostboot: { cls: 'Prop', name: 'child’s boot', also: 'boot, small boot, childs boot', of: 'leather', size: [7, 15, 12], kg: 0.25, tags: 'clothes keepsake', desc: 'A child’s boot with a very good knot in it. Somewhere there is a person of forty who can still remember hopping.' },
          lostteeth: { cls: 'Prop', name: 'lost teeth', also: 'teeth, false teeth, set of teeth', many: true, of: 'porcelain', size: [6, 5, 3], kg: 0.06, take: false, fixedText: 'You had rather not. They look as if they might have something to say about it.', desc: 'A set of teeth, upper, in a clean handkerchief. FOUND IN THE SECOND TENOR’S HAT, 1908.' },
          tubewhistle: { is: 'whistle', name: 'speaking-tube whistle', also: 'whistle, speaking tube', take: false, fixedText: 'It is on a little chain, so that it can go on being blown at.', desc: 'A brass whistle that stops up the end of the speaking tube. You blow down the tube, and three floors up it frightens somebody.', play: 'It says “wheep,” and a very long way off something says “wheep” back.' },
          saucer: { is: 'plate', name: 'empty saucer', also: 'saucer, milk, saucer of milk', of: 'porcelain', size: [15, 15, 3], kg: 0.2, desc: 'A saucer under the desk, licked so clean that you can read the maker’s name on it: PROPERTY OF THE HOTEL MERIDIAN. NOT FOR CATS.' },
          outside: { cls: 'View', name: 'night outside', also: 'hill, outside, snow, road, tower, clock tower', of: 'snow', size: [9999, 9999, 100], kg: 0, take: false, fixedText: 'It is coming in by itself, a little, under the doors.', desc: 'Through the glass of the front doors there is snow, and a hill under it, and somewhere on the hill a road.' },
          deskrug: { is: 'rug', name: 'rug on the desk', also: 'rug, blanket', if: 'n_named', of: 'wool', desc: 'A traveling rug, thrown down across your blotter by somebody who was running.' },
          glasstray: { cls: 'Fixture', name: 'glasses on the stairs', also: 'glasses, tray of glasses, champagne glasses', many: true, if: 'n_named', of: 'glass', size: [45, 45, 20], kg: 3, desc: 'Seven champagne glasses, on a tray, on the fourth stair. None of them is empty. Something more interesting must have happened.' }
        }
      },
      elevator: {
        terrain: { like: 'cabin', floor: 'wood', walls: 'wood', windows: false },
        owner: 'abel',
        listen: 'a cable ticking as it cools, and forty years of people not talking to one another',
        smell: 'brass polish, machine oil and peppermint',
        things: {
          mirrors: { is: 'mirror', name: 'elevator mirrors', also: 'mirror, mirrors, reflections, reflection', many: true, desc: 'A mirror on each side. There are eleven of you, going away in both directions, and the last one is not quite keeping up.' },
          gate: { is: 'gate', name: 'folding gate', also: 'gate, brass gate, cage', of: 'brass', desc: 'It folds like a fan. It will take a finger off if you talk while you are shutting it, which Abel tells everybody, once.' },
          foldingseat: { is: 'stool', name: 'folding seat', also: 'folding seat, abels seat, jump seat', bolted: true, fixedText: 'It is hinged to the wall. It goes up and down with him.', desc: 'A leather seat the size of a dinner plate, that folds down from the wall. It has been folded down for forty years.', under: { text: 'Underneath, stuck to the wood where only somebody lying on the floor would see it, there is a paper bag of peppermints.', reveals: 'peppermints', again: 'A patch of old gum, 1911 or thereabouts.' } },
          peppermints: { cls: 'Food', name: 'bag of peppermints', also: 'peppermints, peppermint, sweets, candy, mints', of: 'sugar', size: [8, 5, 10], kg: 0.1, hidden: true, owner: 'abel', tags: 'food sweet', eat: 'You take one. It is so strong that for a moment you can hear the snow.', desc: 'A paper bag of peppermints, twisted shut. They are for children who are frightened of elevators. There have not been any children since the summer, and it is still half full.' },
          carlamp: { is: 'lamp', name: 'little ceiling lamp', also: 'lamp, light, lampshade', take: false, fixedText: 'It is part of the car.', lit: true, desc: 'A lamp in a pink glass shade, chosen in 1889 because it is kind to people over forty.' },
          shelf: { is: 'shelf', name: 'little shelf', also: 'shelf', desc: 'A shelf at the height of a tall man’s elbow, just large enough for one book and one opinion.' },
          stringpencil: { is: 'pencil', name: 'pencil on a string', also: 'pencil, string, stub', take: false, fixedText: 'That is what the string is for.', desc: 'A stub of pencil on a string. The string is much newer than the shelf, and much older than the pencil.' },
          tissue: { cls: 'Fixture', name: 'tissue paper', also: 'tissue, wrapping, wrapping paper', of: 'paper', size: [30, 20, 5], kg: 0.02, if: 'at:mittens:elevator', desc: 'White tissue paper, folded in at the ends by somebody who saves tissue paper.' },
          plate: { cls: 'Readable', name: 'maker’s plate', also: 'plate, brass plate, makers plate, inspection card', of: 'brass', size: [20, 0.3, 12], kg: 0.3, take: false, fixedText: 'It is screwed down at all four corners.', text: 'LOAD: SIX PERSONS, OR FOUR AND THEIR FEELINGS.', desc: 'A small brass plate. It says LOAD: SIX PERSONS. Underneath, somebody has scratched, very neatly, with a pin: OR FOUR AND THEIR FEELINGS.' },
          violet: { cls: 'Prop', name: 'silk violet', also: 'violet, flower, vase, bud vase', of: 'silk', size: [4, 4, 14], kg: 0.05, owner: 'abel', tags: 'flower keepsake', desc: 'A silk violet in a glass tube, wired to the lamp bracket. It has been dusted so often that it has lost its edges.' }
        }
      },
      office: {
        terrain: { like: 'office', floor: 'wool', walls: 'wood' },
        owner: 'leonie',
        listen: 'a pen that has just been put down, and a stove having the last word',
        smell: 'ink, sealing wax and somebody’s father’s cigars',
        things: {
          leoniesdesk: { is: 'desk', name: 'Leonie’s desk', proper: true, also: 'desk, madames desk, leonies desk, owners desk', desc: 'Leonie Auberon’s desk. Everything on it is parallel to something else.' },
          desklamp: { is: 'lamp', name: 'green desk lamp', also: 'lamp, desk lamp, green lamp', lit: true, take: false, fixedText: 'You would be found, sooner or later, by following the light.', desc: 'A brass lamp with a green shade. It makes a neat round pool on the blotter, and everything outside of that is Leonie’s father.' },
          blotter: { is: 'blotter', name: 'desk blotter', also: 'blotter, blotting paper', take: false, fixedText: 'It is under her elbows, or it will be.', desc: 'A green blotter, and on it, backward, the same signature eleven times: the last payroll. She has a signature like a railing.' },
          pen: { is: 'pen', name: 'Leonie’s pen', proper: true, also: 'pen, fountain pen, steel pen', owner: 'leonie', desc: 'A steel pen with a cork grip. It has signed for every sheet, spoon and lump of coal in this building since 1907.' },
          inkbottle: { is: 'inkwell', name: 'bottle of ink', also: 'ink, ink bottle', desc: 'Black. She does not hold with blue-black. She says that a person should decide.' },
          stove: { is: 'stove', name: 'iron stove', also: 'stove, coal stove', desc: 'A small iron stove with an eagle on it. She lights it when somebody else is cold.' },
          scuttle: { fill: 'nine lumps of coal', cls: 'Container', name: 'coal scuttle', also: 'scuttle, coal, bucket of coal', of: 'copper', size: [40, 30, 35], kg: 9, holds: 12, desc: 'A copper scuttle with nine lumps of coal in it. You have the feeling that she knows that there are nine.' },
          calendar: { is: 'calendar', name: 'wall calendar', also: 'calendar', text: 'DECEMBER 1929. TUESDAY 31. In red pencil, very small: Lamp oil. Coal (owe). Sign.', desc: 'A coal merchant’s calendar with every day crossed off but one. In the last square she has written, in red pencil, very small: Lamp oil. Coal (owe). Sign.' },
          snowglobe: { cls: 'Prop', name: 'glass paperweight', also: 'paperweight, glass ball, snow globe, globe', of: 'glass', size: [9, 9, 9], kg: 0.6, owner: 'leonie', tags: 'keepsake toy', desc: 'A glass ball with a hotel in it, on a hill, about as big as a tooth. You shake it, and it snows on everybody.', verbs: { shake: [{ if: 'count:loops>=2', say: 'You shake it. The snow goes up, and stops, and comes down again on the same hotel. You put it back rather carefully.' }, 'You shake it. It snows on the very small hotel, and then it stops.'] } },
          spectacles: { cls: 'Prop', name: 'Leonie’s glasses', proper: true, also: 'glasses, spectacles, eyeglasses', many: true, of: 'steel', size: [14, 5, 4], kg: 0.03, owner: 'leonie', if: '!n_named', desc: 'Steel spectacles, folded. She does not wear them in front of people. She has told you so, by the way that she looks at you when you look at them.' },
          letterknife: { is: 'knife', name: 'letter knife', also: 'letter opener, paper knife, opener', of: 'bone', size: [22, 2, 0.5], kg: 0.05, desc: 'A bone letter knife with a ship cut on the handle. It opens letters and nothing else, and hardly those.' },
          visitorschair: { is: 'chair', name: 'visitor’s chair', also: 'chair, hard chair', desc: 'A hard chair, with the front legs cut half an inch shorter than the back ones. It was her father’s idea. Nobody has ever stayed in it for longer than nine minutes.' },
          safe: { fill: 'a duster', cls: 'Cabinet', name: 'small iron safe', also: 'safe, iron safe', of: 'iron', size: [50, 50, 60], kg: 250, open: true, holds: 40, desc: 'An iron safe, standing open. It has a duster in it. Mr. Thorne asked to see where the money was kept, and she showed him.' },
          door: { is: 'door', name: 'office door', also: 'door, glass door', of: 'glass', desc: 'It says PRIVATE. From in here it says ETAVIRP, which you have decided is a small town in the mountains.' }
        }
      },
      lounge: {
        terrain: { like: 'room', floor: 'wool', walls: 'wood' },
        listen: 'apple logs settling, and needles, when she is here; and when she is not, only the logs',
        smell: 'wood smoke, lavender and old upholstery',
        things: {
          armchairs: { cls: 'Fixture', name: 'dozen armchairs', also: 'armchairs, dozen armchairs, chairs', many: true, of: 'leather', size: [900, 90, 100], kg: 400, desc: 'A dozen of them, in twos and threes, still turned toward conversations. You find yourself walking round them so as not to interrupt.' },
          readinglamp: { is: 'lamp', name: 'reading lamp', also: 'lamp, floor lamp', lit: true, take: false, fixedText: 'It is Miss Lisle’s, by custom, which in this house is a kind of law.', desc: 'A tall lamp with a fringe. It lights the chair by the fire, and leaves the rest of the room to manage.' },
          lilacwool: { cls: 'Prop', name: 'ball of lilac', also: 'lilac wool, lilac ball, ball of lilac wool, ball of yarn, yarn', of: 'wool', size: [9, 9, 9], kg: 0.05, owner: 'lisle', tags: 'wool', desc: 'A ball of lilac wool. It rolls off the arm of the chair if anybody breathes, and somebody always picks it up for her.' },
          tongs: { cls: 'Tool', name: 'fire tongs', also: 'tongs, poker, fire irons, shovel', many: true, of: 'iron', size: [70, 10, 6], kg: 1.4, desc: 'A pair of iron tongs with claws like a bird’s. The brass knobs have been polished by a mitten.' },
          logs: { fill: 'apple logs', cls: 'Container', name: 'log basket', also: 'logs, apple logs, firewood, wood basket', of: 'wicker', size: [70, 45, 40], kg: 18, holds: 60, desc: 'Apple wood, from the old orchard behind the laundry. It burns slowly and smells of pudding. When it is gone it is gone.', behind: { text: 'Behind the log basket, up against the skirting board, there is a piece of a jigsaw puzzle.', reveals: 'jigpiece', again: 'Bark, and a mousehole with nobody at home.' } },
          jigsaw: { cls: 'Picture', name: 'jigsaw puzzle', also: 'jigsaw, puzzle, card table', of: 'wood', size: [60, 45, 1], kg: 1, take: false, fixedText: 'It would never survive the journey.', desc: [{ if: 'has:w_lounge_jigpiece', say: 'A jigsaw of the Hotel Meridian in the snow, on a card table, six hundred pieces, done, except for a hole in the middle of the clock. You have something in your pocket of just that shape. *Put jigsaw piece in jigsaw puzzle*.' }, 'A jigsaw of the Hotel Meridian in the snow, on a card table, six hundred pieces, done, except for a hole in the middle of the clock. Somebody has been looking for that piece since August.'],
            fits: { of: 'jigpiece', say: 'You press the last piece in with your thumb, and the two hands of the clock join up. It is eleven o’clock on the jigsaw, on a winter night, and there is somebody at home in nearly every window.', desc: 'A jigsaw of the Hotel Meridian in the snow, on a card table: six hundred pieces, and every one of them there. It is eleven o’clock in it, and it is in no hurry to be anything else.' },
            verbs: { fix: 'One piece short. It would have to be somewhere, wouldn’t it? They don’t evaporate.' } },
          jigpiece: { cls: 'Prop', name: 'jigsaw piece', also: 'piece, puzzle piece, missing piece', of: 'wood', size: [3, 3, 0.4], kg: 0.002, hidden: true, tags: 'toy keepsake', desc: 'A small wooden piece of a clock face, with the middle of both hands on it. All by itself it points at nothing in particular.' },
          courier: { is: 'newspaper', name: 'Corliss Courier', also: 'newspaper, courier, paper of today', desc: 'The Corliss Courier for today. It came up yesterday, on the last sledge.', text: 'THE CORLISS COURIER, December 31, 1929. MERIDIAN TO CLOSE AT MIDNIGHT. Town will miss its clock, says Mayor; will miss knowing what time it is, says everybody else. BANKS “SOUND,” SAY BANKS. SNOW. For sale: one sousaphone, one owner, good reason.' },
          novels: { is: 'bookcase', cls: 'Fixture', of: 'wood', size: [140, 30, 190], kg: 90, name: 'shelf of novels', also: 'novels, bookcase, books, bookshelf, novel, book', desc: 'Two hundred novels that guests have left behind. In every one of them the corner is turned down at the place where the stay came to an end.' },
          gramophone: { is: 'gramophone', name: 'gramophone', also: 'record player, phonograph, horn, record', desc: 'A gramophone with a horn like a morning glory. There is one record left. It is a talk on bookkeeping.', on: 'You wind it, and put the needle down. A man with a cold begins to explain double entry. You find it oddly restful, and take the needle off.' },
          walnuts: { cls: 'Food', name: 'bowl of walnuts', also: 'walnuts, nuts, walnut, nutcracker', many: true, of: 'wood', size: [24, 24, 10], kg: 0.8, tags: 'food', eat: 'You crack one, and eat it. In that quiet it is like a pistol shot. You put the nutcracker down.', desc: 'Walnuts, in a wooden bowl, with a nutcracker in the shape of a squirrel. You work the squirrel by the tail.' },
          pike: { cls: 'Fixture', name: 'stuffed pike', also: 'pike, fish, board, varnished board', of: 'fish', size: [110, 20, 45], kg: 12, take: false, fixedText: 'It is on a varnished board, and the board is on the wall, and it has been there for longer than the wallpaper.', desc: 'A stuffed pike with the face of somebody who has been asked to split the bill. LANDED BY J. AUBERON, 1894. AFTER A LONG ARGUMENT.' },
          loungedoors: { is: 'door', name: 'lounge doors', also: 'doors, both doors, door', many: true, desc: 'Two pairs of doors, one to the lobby and one to the bar, and one chair in the room from which you can watch them both. Somebody has moved that chair there. You can see the dents where it used to be.' }
        }
      },
      bar: {
        terrain: { like: 'bar', floor: 'wood', walls: 'wood' },
        listen: 'nothing, sixty feet of it',
        smell: 'lemon oil, cigar and spilled rye',
        things: {
          apron: { cls: 'Wearable', name: 'Dabney’s apron', proper: true, also: 'apron, dabneys apron, barmans apron, nail', of: 'linen', size: [70, 2, 90], kg: 0.3, desc: 'A long white apron on a nail. It has kept the shape of a stout man who leaned back.', verbs: { wear: 'You tie it on, and it goes round you twice. At once you want to ask somebody what is the matter.' } },
          honestcard: { cls: 'Readable', name: 'Dabney’s card', proper: true, also: 'card, sign, serve yourself, be honest', of: 'card', size: [20, 0.2, 12], kg: 0.02, text: 'SERVE YOURSELF. BE HONEST.', desc: 'It is leaning on the tumbler. It says SERVE YOURSELF. BE HONEST. There is a wet ring on it, and the ring goes round the word HONEST.' },
          cigarbox: { fill: 'two dollars, a button and an IOU', cls: 'Container', name: 'honesty box', also: 'cigar box, money box, coins, change', of: 'wood', size: [22, 14, 6], kg: 0.6, holds: 1.5, open: true, desc: 'A cigar box with a slot sawn in the lid. In it there are two dollars, a button, and an IOU from Dr. Stroud for the button.' },
          glasses: { cls: 'Fixture', name: 'clean glasses', also: 'glasses, glass, shelves, shelf of glasses', many: true, of: 'glass', size: [400, 30, 120], kg: 60, desc: 'Four hundred clean glasses, upside down, with the lamp in every one. He must have started on them the night before.' },
          barlamp: { is: 'lamp', name: 'bar lamp', also: 'lamp, light, lamps', lit: true, take: false, fixedText: 'It is screwed to the bar, on account of a wedding.', desc: 'A brass lamp in the shape of a lady holding up a lamp. She has been doing it for forty years, and has the shoulders.' },
          barclock: { is: 'clock', name: 'backward clock', also: 'clock, bar clock, clock over the bar', take: false, fixedText: 'It is wired to the great clock, through the wall.', desc: 'The clock over the bar has its numbers the wrong way round, so that people who have stopped turning their heads can read it in the mirror.' },
          rye: { cls: 'Drink', name: 'bottle of bad rye', also: 'rye, bottle, bad rye, whiskey, bottle of rye', of: 'spirits', size: [9, 9, 30], kg: 1.1, tags: 'spirits drink', drink: 'You try some. It tastes like the inside of a banjo. You see now why he left it.', desc: 'The good rye has gone with Dabney. He has been honest, and left the bad.' },
          olives: { cls: 'Food', name: 'dish of olives', also: 'olives, olive', many: true, of: 'fruit', size: [12, 12, 5], kg: 0.3, tags: 'food', eat: 'You have three olives, and call it supper.', desc: 'Green ones, in a glass dish. A toothpick stands in the middle of them like a flag on the moon.' },
          siphon: { cls: 'Drink', name: 'soda siphon', also: 'siphon, soda, seltzer, soda water', of: 'glass', size: [10, 10, 30], kg: 1.6, tags: 'drink', endless: true, drink: 'It goes up your nose.', desc: 'A blue glass siphon in a wire jacket, so that if it bursts it will do it quietly.', verbs: { squeeze: 'You give it a squeeze. It gets the clock, the lady with the lamp, and you, in that order.' } },
          shaker: { cls: 'Container', name: 'cocktail shaker', also: 'shaker, cocktail', of: 'silver', size: [9, 9, 25], kg: 0.5, holds: 0.7, desc: 'A shaker shaped like a lighthouse. It is only plate. If it had been silver it would not be here.', verbs: { shake: 'You shake it. There is nothing in it but noise, and sixty feet of bar give the noise back to you with interest.' } },
          icebucket: { fill: 'ice', is: 'bucket', name: 'ice bucket', also: 'ice, bucket', of: 'tin', desc: 'A tin bucket of ice, brought in from the windowsill. It is the one thing that they are not going to run out of.' }
        }
      },
      ballroom: {
        terrain: { like: 'hall', floor: 'wood', walls: 'plaster', windows: true },
        listen: 'your own feet, and then your own feet again, coming back from the far wall',
        smell: 'beeswax, candle smoke and gardenias',
        things: {
          stage: { cls: 'Fixture', name: 'stage', also: 'platform, footlights, stage steps', of: 'wood', size: [900, 500, 90], kg: 2000, desc: 'A stage, a yard high, with a shell behind it to throw the voice out. There is a trap in it, nailed down, from the time that they had a magician.' },
          curtain: { is: 'curtain', name: 'red curtain', also: 'curtain, stage curtain, drapes', of: 'velvet', desc: 'Red velvet, with M in gold at each corner. It weighs as much as a horse, and comes down about as gracefully.', behind: { text: 'Behind the curtain, on the ledge where the prompter used to sit, there is a tin horn with paper streamers on it.', reveals: 'tinhorn', again: 'A ledge, a cold radiator and a great many old cigarette ends, with lipstick on.' } },
          tinhorn: { cls: 'Instrument', name: 'tin horn', also: 'horn, party horn, streamers, noisemaker', of: 'tin', size: [6, 6, 22], kg: 0.05, hidden: true, tags: 'toy instrument', play: 'It makes a noise like a goose being told the truth.', desc: 'A tin horn with the paint coming off: HAPPY NEW YEAR 1911.' },
          stackedchairs: { cls: 'Fixture', name: 'stacked chairs', also: 'stack of chairs, sheet, dust sheet, chairs under the sheet', many: true, of: 'wood', size: [1200, 80, 200], kg: 900, desc: 'A hundred and ninety-four gilt chairs, stacked along the wall under a sheet. In this light they look like the audience for something else.' },
          waxedfloor: { cls: 'Fixture', name: 'waxed boards', also: 'dance floor, boards, wax, polish, lamps in the floor', of: 'wood', size: [3000, 2000, 5], kg: 9000, take: false, fixedText: 'It is holding up the ballroom.', desc: 'Forty years of beeswax. The lamps are in it, upside down, and so are you, standing on your own feet.', verbs: { dance: 'You take a run, and slide. You go a good deal farther than you had planned. It is the most fun that you have had in a borrowed jacket.' } },
          bastiensruler: { is: 'ruler', name: 'Bastien’s ruler', proper: true, also: 'ruler, bastiens ruler, wooden ruler', owner: 'bastien', desc: 'A boxwood ruler, with a small notch at the proper distance for a fork.' },
          eighthcandle: { is: 'candle', name: 'eighth candle', also: 'candle, candles, candlestick', desc: 'A white candle in a brass stick. It was put in front of an eighth chair, and then somebody counted.' },
          gardenias: { is: 'flowers', name: 'gardenias', also: 'gardenia, flowers, bowl of flowers', many: true, tags: 'flower', smell: 'gardenias, and under that the inside of a florist’s icebox', desc: 'Four white gardenias floating in a glass bowl on the piano. Nobody has said who sent them. Bastien is looking at the ceiling.' },
          menucard: { cls: 'Readable', name: 'menu', also: 'menu card, bill of fare', of: 'card', size: [12, 0.1, 20], kg: 0.02, tags: 'paper', text: 'Consommé. The turbot. The lamb, from the farm, while there is a farm. The pudding of 1912. Coffee. We regret nothing. B. CORVO.', desc: 'One menu, written out by hand, standing in a clothespin that has been silvered. At the bottom it says: We regret nothing. B. CORVO.' },
          greenshoe: { cls: 'Wearable', name: 'green shoe', also: 'shoe, ottilies shoe, dancing shoe, green shoes', of: 'silk', size: [8, 24, 12], kg: 0.2, owner: 'ottilie', tags: 'clothes', desc: 'One green satin shoe, on its side under the piano. She has the other. They have not been speaking.' },
          mirrorball: { cls: 'Fixture', name: 'mirror ball', also: 'ball of mirrors, glitter ball', of: 'glass', size: [60, 60, 60], kg: 20, take: false, fixedText: 'It is twenty feet up.', desc: 'A ball covered with little squares of looking glass, hung up for the New Year of 1921. One lamp on it, and there were stars all over the walls. Nobody has pointed a lamp at it since.' },
          dinnerglasses: { cls: 'Fixture', name: 'dinner glasses', also: 'glasses, glass, plates, plate, place settings, places, china', many: true, if: 'clock<20:05', of: 'glass', size: [600, 100, 22], kg: 12, desc: 'Seven glasses to a person, of seven shapes. One of them is on the table, and the other six are waiting at the side for their turn. You have worked out that you could play a tune on them, and Bastien Corvo, across the room, has seen you work it out.', verbs: { play: 'You wet a finger, and get one long clear note out of the smallest. Every other glass in the room says it back, very quietly.' } },
          serviette: { cls: 'Fixture', name: 'napkin swans', also: 'napkins, swans, swan, napkin', many: true, if: 'clock<20:05', of: 'linen', size: [20, 20, 20], kg: 0.4, desc: 'Seven napkins, folded into seven swans. The one at Miss Lisle’s place is looking over its shoulder.' }
        }
      },
      pantry: {
        terrain: { like: 'kitchen', floor: 'stone', walls: 'tile' },
        owner: 'bastien',
        listen: 'a tap that has been spoken to, and is trying',
        smell: 'silver polish, cold lamb and bay leaves',
        things: {
          icechest: { cls: 'Cabinet', name: 'ice chest', also: 'icebox, ice box, ice, chest', of: 'oak', size: [90, 60, 130], kg: 120, holds: 150, open: false, desc: 'An oak ice chest with zinc inside, and half of a lake in it, sawn into blocks.' },
          sink: { is: 'sink', name: 'stone sink', also: 'sink, tap, faucet', of: 'stone', desc: 'A sink cut from one stone. You could wash a sheep in it. Bastien has never said that nobody did.' },
          pantrylamp: { is: 'lamp', name: 'pantry lamp', also: 'lamp, light', lit: true, take: false, fixedText: 'He would notice the dark.', desc: 'An enamel lamp on a chain, pulled down low, so that nobody can say that they did not see the spot.' },
          kitchenchair: { is: 'chair', name: 'kitchen chair', also: 'chair, wooden chair', desc: 'A plain chair with a rush seat. It is for people who have had news.' },
          greengloves: { is: 'gloves', name: 'spare white gloves', also: 'gloves, white gloves, glove', many: true, of: 'cotton', owner: 'bastien', tags: 'clothes', desc: 'Two pairs of white cotton gloves, ironed flat. One thumb has been darned so well that you have to feel for it.' },
          polish: { is: 'tin', name: 'tin of silver polish', also: 'polish, silver polish, tin, rag', of: 'tin', desc: 'Pink paste and a rag. There is very little left in the house to use it on, and the tin is nearly empty.', smell: 'ammonia and roses' },
          pudding: { cls: 'Food', name: 'pudding of 1912', also: 'pudding, christmas pudding', of: 'cake', size: [22, 22, 14], kg: 2.5, if: 'clock<19:30', owner: 'bastien', tags: 'food cake', desc: 'It is as black as a hat, and tied up in a cloth, and it has been fed brandy once a year for seventeen years. You feel that it knows you are looking at it.', eat: 'You would not dare.' },
          cheese: { is: 'cheese', name: 'end of a cheese', also: 'cheese, heel of cheese', desc: 'The heel of a very good cheese under a glass bell. It is labeled, in Bastien’s hand: FOR THE CLERK, IF THIN.', eat: 'You are thin. You eat it. It is so good that you have to hold on to the sink.' },
          kitchenscales: { is: 'scales', name: 'kitchen scales', also: 'scales, weighing scales, weights', desc: 'Iron scales with a brass pan and a family of weights, from a grandfather down to a baby.' },
          copperpans: { is: 'pan', name: 'copper pans', also: 'pans, pan, saucepans, pots', many: true, take: false, fixedText: 'They hang in order of size. You would never get away with it.', of: 'copper', desc: 'Seventeen copper pans in order of size. You can see yourself in all of them, getting smaller.' },
          pantrydoor: { is: 'door', name: 'pantry door', also: 'door, swing door', desc: 'A swing door with a brass plate at the height of a foot, and another at the height of an elbow. Nobody who works here has ever touched it with a hand.' },
          saucer: { is: 'plate', name: 'saucer of milk', also: 'saucer, milk', of: 'porcelain', size: [15, 15, 3], kg: 0.3, desc: 'A saucer of milk on the floor by the door. Bastien says that it is for the mice.' },
          jam: { is: 'jar', name: 'the good jam', proper: true, also: 'jam, jar of jam, good jam', of: 'glass', desc: 'One jar, on a shelf by itself, with a lock on the shelf. Black cherry, 1922. You begin to understand what the key next to it is for.', take: false, fixedText: 'There is a lock on the shelf, and he has the key at his waist, between the cellar and your better nature.' },
          dryingcloths: { cls: 'Fixture', name: 'drying cloths', also: 'cloths, dish towels, towels', many: true, of: 'linen', size: [120, 4, 60], kg: 0.6, desc: 'Six linen cloths over a rail, each with a day of the week on it. Sunday has never been used.' }
        }
      },
      terrace: {
        terrain: { like: 'snowfield', floor: 'snow' },
        listen: 'the snow, which is the sound of nothing being said very carefully; and above you, the great clock, clearing its throat before each minute',
        smell: 'cold iron, coal smoke and snow',
        dig: { text: 'You dig down by the foot of the balustrade, and the shovel says “clink.” Bastien keeps his champagne out here, stuck in the drift to the neck. It is nine degrees below what is correct, and he will mind.', gives: 'champagne', bare: 'Snow, and under it some more snow that has been there longer.' },
        things: {
          deepsnow: { cls: 'Substance', name: 'deep snow', also: 'snow, drift, drifts, snowdrift', of: 'snow', size: [3000, 1500, 90], kg: 9999, desc: 'Three feet of it, with a crust that takes your weight for just long enough to surprise you.' },
          champagne: { cls: 'Drink', name: 'bottle of champagne', also: 'champagne, bottle, buried champagne', of: 'glass', size: [9, 9, 32], kg: 1.6, hidden: true, owner: 'bastien', tags: 'drink spirits', drink: 'You are on duty until six. You put your ear to it instead. It is very quiet, for something with so much to say.', desc: 'A bottle of champagne with a paper collar: 1911. RESERVED FOR SOMETHING.' },
          shovel: { is: 'spade', name: 'snow shovel', also: 'shovel, spade', desc: 'A wooden shovel with a tin lip, standing up to its knees by the front doors. It has given up, but it has not gone in.' },
          corlissview: { cls: 'View', name: 'Corliss', proper: true, also: 'corliss, town, lamps, lights, lamps of corliss, roofs, village', of: 'light', size: [9999, 9999, 100], kg: 0, take: false, fixedText: 'It is three miles off, and mostly downhill.', desc: [{ if: 'clock>=23:45', say: 'Every window in Corliss is lit. If you hold your breath you can hear them, three miles down, all beginning to be quiet at once.' }, 'Corliss, at the bottom of the hill: a spoonful of lights, a railroad that has stopped, and a harbor as flat and white as a plate.'] },
          road: { cls: 'View', name: 'road', also: 'road, drive, way down, hill, hillside, path', of: 'snow', size: [500, 9999, 10], kg: 0, desc: 'There is a smooth white place between two rows of trees. Somebody will come up it with a plow at six o’clock in the morning. It is always about to be six o’clock in the morning.' },
          irongallery: { cls: 'View', name: 'iron gallery', also: 'gallery, balcony, catwalk, clock gallery', of: 'iron', size: [1200, 100, 100], kg: 0, take: false, fixedText: 'It is forty feet up.', desc: 'An iron balcony under the chin of the clock, with a rail as thin as a pencil line. From down here you could cover it with one finger.' },
          lion: { cls: 'Fixture', name: 'stone lion', also: 'lion, lions, statue', of: 'stone', size: [70, 160, 110], kg: 1500, desc: 'A stone lion, up to the chin in snow, wearing a good deal more of it on his head. There is another one on the other side. They have never been introduced.', verbs: { pet: 'You brush the snow off his nose. He bears it.' } },
          snowman: { cls: 'Fixture', name: 'snowman', also: 'snow man, bellboy hat, pillbox hat', of: 'snow', size: [60, 60, 140], kg: 90, desc: 'A snowman in a pillbox hat, with an M on it, standing by the doors with one arm out. It was built by the last bellboy on his last day. He has gone to be a plumber, and it is still waiting for a tip.', verbs: { give: 'You put a coin in its hand. It is only polite.' } },
          sundial: { cls: 'Clock', name: 'sundial', also: 'sun dial', of: 'bronze', size: [45, 45, 100], kg: 80, take: false, stopped: 'nothing at all', fixedText: 'It is set in the flagstones.', desc: 'You brush it off with your sleeve. It says, round the edge: I COUNT ONLY THE BRIGHT ONES. It is the only clock in the hotel that is not wired to anything.' },
          outerdoors: { is: 'door', name: 'front doors', also: 'doors, door, glass doors', many: true, of: 'glass', desc: 'Two tall glass doors with a yellow lobby behind them. From out here it looks like the best place in the world.' },
          frontsteps: { is: 'stairs', name: 'front steps', also: 'steps, step', of: 'stone', desc: 'Five steps up to the front doors, dug out this morning, and filled in this afternoon.' }
        }
      },
      // ------------------------------------------------------------------ the third floor
      corridor: {
        terrain: { like: 'corridor', floor: 'wool', walls: 'paper', windows: true },
        listen: 'one lamp buzzing, somebody not coughing, and the tower ticking down through the ceiling',
        smell: 'starch, lavender and cold radiators',
        things: {
          carpet: { is: 'rug', name: 'brown carpet', also: 'carpet, runner', of: 'wool', size: [180, 4000, 1], kg: 200, bolted: true, fixedText: 'It is tacked down from one end to the other.', desc: 'Brown carpet with a border of clocks. They all say ten past ten, because that is how clocks look happiest.', under: 'It is tacked down, all four hundred feet of it, by somebody who had been told to.' },
          walllamps: { is: 'lamp', name: 'wall lamps', also: 'lamp, lamps, light, lights, one lamp in two', many: true, lit: true, take: false, fixedText: 'There are few enough of them as it is.', desc: 'One lamp in two is lit. It is Leonie Auberon’s economy. She has the other half of the bulbs in a hatbox, against better times.' },
          brassnumbers: { cls: 'Fixture', name: 'brass numbers', also: 'numbers, number, brass number, doors, ring, tags, tag, chambermaids ring', many: true, of: 'brass', size: [10, 1, 8], kg: 0.2, desc: 'Brass numbers on the doors, and the same numbers again on the chambermaid’s ring, on a nail by the closet. There is no 15: it went down the laundry chute in 1911. There is no 13 either. Where it ought to be there is a tag with folded sheets on it, which looks as if it had been told not to mention it.' },
          mainstairs: { is: 'stairs', name: 'main stairs', also: 'stairs, staircase, banister', desc: 'The main stairs, going down and round. The banister has been slid on, at one time or another, by everybody. It has that shine.', verbs: { sit: 'You look both ways, and sit on the banister. You go down one floor in four seconds, and walk back up it in forty.' } },
          gate: { is: 'gate', name: 'elevator gate', also: 'gate, brass gate, cage, elevator', of: 'brass', desc: 'The gate, and past it a brass cable going up into the dark and down into the dark, with a perfectly calm look about it.' },
          firebucket: { is: 'bucket', name: 'fire bucket', also: 'bucket, sand, red bucket', of: 'tin', desc: 'A red bucket marked FIRE, half full of sand and one-quarter full of cigar ends. In 1924 somebody put out a fire with it, and the hotel has never got over it.', found: { text: 'You put your hand in the sand, and find a china button, a cigar band, and an earring shaped like a small gold swallow.', reveals: 'swallow', again: 'Sand. It gets into the borrowed cuffs.' } },
          swallow: { cls: 'Prop', name: 'swallow earring', also: 'earring, gold earring, swallow, gold swallow', of: 'gold', size: [1.5, 0.5, 2], kg: 0.003, hidden: true, tags: 'keepsake jewel', desc: 'A gold swallow, no bigger than your fingernail. Somebody must have gone home from here with one ear cold.' },
          wallpaper: { cls: 'Fixture', name: 'striped wallpaper', also: 'wallpaper, paper, stripes', of: 'paper', size: [4000, 1, 280], kg: 60, desc: 'Cream and brown stripes. Down at the end, somebody of about three foot six has improved a yard of it with a crayon. Nobody has ever papered over that.' },
          tray21: { cls: 'Prop', name: 'forgotten shoes', also: 'shoes, pair of shoes, boots', many: true, of: 'leather', size: [22, 30, 12], kg: 0.9, tags: 'clothes', desc: 'A pair of gentleman’s shoes outside Room 20, put out to be cleaned in 1926. They have been cleaned every week since.' },
          window: { is: 'window', name: 'corridor window', also: 'window, sill, windowsill, glass', desc: 'A tall window at the end of the corridor, with frost ferns growing in from the corners.' },
          duster: { cls: 'Prop', name: 'feather duster', also: 'duster, feathers', of: 'feather', size: [12, 12, 60], kg: 0.15, desc: 'A feather duster in the angle of the closet door. Some ostrich went about cold for this.', verbs: { use: 'You dust the 4 of Room 14. Something on the other side of the door sneezes.' } }
        }
      },
      surgery: {
        terrain: { like: 'bedroom', floor: 'wood', walls: 'plaster', windows: true },
        owner: 'stroud',
        listen: 'a tap, a small steel tray settling, and a man counting under his breath, or the place where he usually is',
        smell: 'carbolic, peppermint and something sweetish under the peppermint',
        things: {
          couch: { is: 'sofa', name: 'leather couch', also: 'couch, sofa', of: 'leather', desc: 'A leather couch. It has heard about a great many hips. Somebody has left a list of them on it, in the doctor’s hand, with the fees crossed out.' },
          window: { is: 'window', name: 'surgery window', also: 'window, sill, curtains', desc: 'A window with a view of the laundry chimney, which patients find that they can talk to.' },
          eyechart: { cls: 'Readable', name: 'eye chart', also: 'chart, letters', of: 'card', size: [40, 0.2, 80], kg: 0.2, take: false, fixedText: 'It hangs from two brass brackets, and the brackets are screwed to the wall.', text: 'E. A T. M O R E. S O U P A N D W O R R Y L E S S.', desc: 'An eye chart. You read it from the top, and by the fourth line you see that it says EAT MORE SOUP AND WORRY LESS.' },
          doctorscales: { is: 'scales', name: 'weighing machine', also: 'scales, doctors scales, scale, pan, brass weight', of: 'iron', size: [60, 25, 45], kg: 12, take: false, fixedText: 'It is screwed to its shelf. Patients have tried to talk to it in private.', desc: 'A weighing machine out of the kitchen, with a pan and a sliding brass weight. The doctor weighs people on it one foot at a time. Somebody has set it to be eleven pounds kind.' },
          mints: { cls: 'Food', name: 'jar of humbugs', also: 'humbugs, humbug, sweets, jar, candy', of: 'sugar', size: [12, 12, 18], kg: 0.7, tags: 'food sweet', eat: 'You have one. It takes up most of a cheek, and all of a quarter of an hour.', desc: 'Peppermint humbugs in an apothecary’s jar. The label says, in Latin, AS REQUIRED.' },
          hammer: { cls: 'Tool', name: 'reflex hammer', also: 'hammer, little hammer, knee hammer', of: 'rubber', size: [18, 5, 2], kg: 0.1, desc: 'A small rubber hammer for finding out if people’s knees are still speaking to them.', verbs: { use: 'You sit on the couch and tap your own knee. Your foot goes up by itself. It is nice to know that somebody is paying attention.' } },
          thermometer: { is: 'thermometer', name: 'glass thermometer', also: 'thermometer', desc: 'A glass thermometer in a tumbler of something violet.' },
          blackbag: { is: 'bag', name: 'black bag', also: 'bag, doctors bag, medical bag', owner: 'stroud', desc: 'A doctor’s black bag, with P.S. on it in gold, and the scratched-out place where it used to say something else.' },
          stethoscope: { cls: 'Tool', name: 'stethoscope', also: 'ear tubes', of: 'rubber', size: [25, 8, 5], kg: 0.2, in: 'blackbag', owner: 'stroud', tags: 'tool', desc: 'A stethoscope, mended with tape. He warms the end of it in his hand for a good while before he lets it touch anybody.', verbs: { use: 'You listen to your own heart. It is going a little faster than the clock.', wear: 'You hang it round your neck. At once you feel that somebody ought to give up something.' } },
          blanket: { cls: 'Prop', name: 'gray blanket', also: 'blanket, army blanket', of: 'wool', size: [60, 40, 15], kg: 2, desc: 'A gray army blanket, folded square, with the corners turned in the way that they teach you. It must have come a long way.' },
          cobweb: { cls: 'Creature', name: 'spider', also: 'cobweb, web', of: 'silk', size: [1, 1, 0.5], kg: 0.001, desc: 'A small spider has a web between the Colonel’s ribs. It is the only patient who has done well this winter.', pet: 'It goes behind the breastbone, and waits for you to be somebody else.' }
        }
      },
      room12: {
        terrain: { like: 'bedroom', floor: 'wool', walls: 'paper', windows: true },
        owner: 'lisle',
        listen: 'nothing whatever. Even the lamp is minding its own business',
        smell: 'lavender, violet soap, and hot glue',
        things: {
          bedlamp: { is: 'lamp', name: 'bedside lamp', also: 'lamp, light, lilac lamp', lit: true, take: false, fixedText: 'It is there to be seen under the door.', desc: 'A lamp in a lilac shade, lit, and turned toward the door.' },
          timetable: { is: 'book', name: 'railroad timetable', also: 'timetable, book, railroad guide, book on the pillow', of: 'paper', desc: 'The winter timetable. One page has been read a good deal more than the others.', text: 'WINTER SERVICE. CORLISS TO THE COAST, daily, 7:10. (Will not run in the event of snow.) Somebody has put a very small pencil cross by the word WILL.' },
          wornchair: { is: 'armchair', name: 'worn armchair', also: 'worn chair, chair', desc: 'The arms are worn on the inside, and the seat has hardly been sat back in at all. Whoever uses it sits on the edge.' },
          lilacpaper: { cls: 'Fixture', name: 'lilac wallpaper', also: 'wallpaper, lilac paper, walls paper, stripes, roll, roll of paper, sprigs', of: 'paper', size: [1600, 1, 280], kg: 20, desc: 'Lilac stripes, all the way round. If you look for long enough at the corner by the window, you can find the place where they do not meet. There is a roll of the old paper behind the trunk, with lilac sprigs on it, very small. Somebody could not bring herself to throw it out.' },
          carpetlilac: { is: 'rug', name: 'bedside rug', also: 'rug', of: 'wool', desc: 'A round lilac rug. Everything in here has been asked to match.', under: 'A clean floor. She does not sweep things under rugs. It would be the first place that anybody looked.' },
          soap: { cls: 'Prop', name: 'cake of violet soap', also: 'soap, violet soap, washstand, penhallows violet', of: 'wax', size: [8, 5, 3], kg: 0.1, smell: 'violets, very loudly', tags: 'soap', desc: 'Penhallow’s Violet. It is still in its paper, with twenty-three others just like it. She has been given a box every Christmas, and washes with carbolic.' },
          shepherdess: { cls: 'Prop', name: 'china shepherdess', also: 'shepherdess, figurine, china figure', of: 'porcelain', size: [8, 7, 18], kg: 0.3, owner: 'lisle', desc: 'A china shepherdess on the mantel, turned with her face to the wall. You turn her round. She has been mended, so neatly that you would never know, unless you had wondered why she was turned round.' },
          paperknife: { is: 'knife', name: 'paper knife', also: 'knife, thin knife', of: 'steel', size: [16, 1, 0.1], kg: 0.02, owner: 'lisle', desc: 'A paper knife, ground down until it is hardly there. You could post it under a door. You could take the back off a promise with it.' },
          lavender: { is: 'plate', name: 'saucer of lavender', also: 'lavender, saucer, dried lavender', of: 'porcelain', size: [12, 12, 3], kg: 0.1, smell: 'lavender, working very hard', desc: 'Dried lavender in a saucer. It has been put just where it would have to be if there were something to cover up.' },
          furs: { cls: 'Wearable', name: 'Mrs. Penhallow’s furs', proper: true, also: 'furs, fur, fur coat, hat, hat with a veil, veil, dark glasses', many: true, if: 'n_trunk', of: 'fur', size: [80, 40, 20], kg: 4, owner: 'lisle', tags: 'clothes', desc: 'Sable, and a hat with a veil as thick as a curtain, and a pair of dark glasses, folded. You would not need to be anybody in particular to go inside all that. You would not even need to be well.', verbs: { wear: 'You get as far as one sleeve. It is very cold in there, and you come out again.' } },
          roomdoor: { is: 'door', name: 'bedroom door', also: 'door, door of room 12, door 12', desc: 'From this side you can see that the bottom edge has been planed, by about the thickness of a letter.' },
          silverframe: { is: 'photograph', name: 'photograph of an old lady', also: 'photograph, picture, silver frame', take: false, fixedText: 'It is standing exactly in its own square of no dust.', desc: 'An old lady in furs, looking at the camera as if it had asked her for money. Across the corner, in violet ink: To Lisle. A. Penhallow. She has not even put “Miss.”' },
          novelshelf: { cls: 'Fixture', name: 'row of novels', also: 'novels, row of books, books, novel', many: true, of: 'paper', size: [90, 15, 22], kg: 8, desc: 'Forty novels in the order in which they were read aloud. In each of them a lilac ribbon marks the page where the companion turns out to have been somebody all along.' },
          window: { is: 'window', name: 'lilac-curtained window', also: 'window, curtains, curtain, sill, snow', desc: 'Lilac curtains, tied back tonight, so that the snow can look in. By day they are kept shut: there is a line on the carpet where the sun has never been.' },
          saltsbottle: { is: 'bottle', name: 'bottle of smelling salts', also: 'smelling salts, salts, bottle', of: 'glass', size: [3, 3, 8], kg: 0.1, smell: 'being slapped by an aunt', desc: 'A green bottle of smelling salts. It is full to the stopper. She has never needed them herself.' }
        }
      },
      // ------------------------------------------------------------------ the tower
      works: {
        terrain: { like: 'tower', floor: 'wood', walls: 'brick' },
        owner: 'abel',
        listen: 'one tooth, and then the next tooth. When you stop noticing it, it is your own heart that seems to be late',
        smell: 'clock oil, cold brick and carbide',
        things: {
          stairhead: { is: 'stairs', name: 'tower stair', also: 'stair, stairs, steps', desc: 'A narrow stair, turning down to the third floor. The handrail has been waxed, so that it runs under your hand like something alive.' },
          glassdoor: { is: 'door', name: 'little glass door', also: 'glass door, door, little door', of: 'glass', desc: 'A narrow door, all small panes, beside the dial. On the other side of it there is mostly air.' },
          coathook: { cls: 'Fixture', name: 'coat hook', also: 'hook, coat peg', of: 'brass', size: [6, 8, 14], kg: 0.2, desc: 'A brass hook, screwed into the brick at the height of a tall man’s shoulder. There is a burgundy thread on it.' },
          beam: { cls: 'Fixture', name: 'roof beam', also: 'beam, beams, rafters', of: 'oak', size: [900, 30, 30], kg: 700, desc: 'An oak beam, over the clock case, as thick as a person. It came out of a ship, and when the wind is up it forgets that it has stopped being one.' },
          weights: { cls: 'Fixture', name: 'iron weights', also: 'weights, counterweights, chains, chain, cable', many: true, of: 'iron', size: [40, 40, 120], kg: 600, desc: 'Three iron weights on chains, going down through a hole in the floor to where the hotel is. Tonight they are nearly at the bottom.', verbs: { push: 'You lean on one of them. It leans back.' } },
          spares: { fill: 'brass gear teeth', cls: 'Container', name: 'box of spare teeth', also: 'spares, spare teeth, box of teeth, spare parts, cogs, cog, gear', of: 'wood', size: [25, 18, 10], kg: 2.5, holds: 3, desc: 'A cigar box of brass gear teeth, filed by hand, all the same to a hair. It is labeled TEETH. You wonder if somebody has ever sent this up to the dentist.' },
          tape: { is: 'tape measure', name: 'brass tape measure', also: 'tape measure, tape, measure', owner: 'abel', desc: 'A brass tape measure as round as a watch. It goes back into its case with a snap, and you never do see it do it.' },
          flask: { cls: 'Drink', name: 'flask of coffee', also: 'flask, coffee, cold coffee, vacuum flask', of: 'coffee', size: [9, 9, 28], kg: 0.9, owner: 'abel', tags: 'drink coffee', drink: 'It is cold, and as sweet as a christening. It has been made that way for so long that he has stopped tasting it.', desc: 'A dented vacuum flask with coffee in the bottom. He brings it up at ten and forgets it by eleven.' },
          nest: { cls: 'Fixture', name: 'swifts’ nest', also: 'nest, swifts nest, birds nest', of: 'feather', size: [14, 14, 6], kg: 0.05, desc: 'A swifts’ nest, glued up under the beam. They will be in Africa. In May they come back to within a day of it, and nobody winds them.' },
          stoolworks: { is: 'stool', name: 'three-legged stool', also: 'stool', desc: 'A three-legged stool, for the only kind of floor that a clock tower has.', under: { text: 'Under the seat, in pencil, in a careful young hand: A.F., 1889. AND L., WHO IS NOT ALLOWED UP HERE.', again: 'A.F., 1889. AND L., WHO IS NOT ALLOWED UP HERE. The pencil has been gone over, more than once, to keep it from fading.' } },
          bulbbox: { fill: 'electric bulbs, in straw', cls: 'Container', name: 'crate of bulbs', also: 'spare bulbs, bulb, box of bulbs', of: 'card', size: [40, 30, 25], kg: 2, holds: 8, desc: 'Two dozen electric bulbs in straw, each in its own paper collar, like choirboys. He changes them all on the first of the month, whether they want it or not.' },
          straw: { cls: 'Prop', name: 'packing straw', also: 'straw', of: 'straw', size: [30, 30, 10], kg: 0.1, desc: 'A handful of packing straw. It gets into everything. You have found some in your shoe on evenings when you had not been up here yet.' }
        }
      },
      gallery: {
        terrain: { like: 'bridge', floor: 'iron' },
        listen: 'the big hand moving. You had not known that it made a noise. It is like somebody very large turning a page',
        smell: 'iron, snow and the smoke of four hundred chimneys',
        things: {
          grating: { cls: 'Fixture', name: 'iron grating', also: 'grating, grate, floor of the gallery, walkway', of: 'iron', size: [1200, 90, 4], kg: 800, desc: 'You can see down through it. You wish that you had not found that out.' },
          bigdial: { cls: 'Fixture', name: 'great dial', also: 'dial, clock, clock face, great clock, glass, numbers, roman numerals, six, figure six', of: 'glass', size: [2000, 10, 2000], kg: 4000, bolted: true, take: false, fixedText: 'It is twenty feet across.', sound: [{ if: 'clock>=21:20 clock<21:35 !al_lisle !n_plan', say: 'It has stopped humming. You had not known how much of the evening was that hum.' }, 'It hums, all on one low note, like somebody who is thinking of something else.'], verbs: { feel: [{ if: 'n_light|n_named', say: 'You put your hand flat on ten to eight, and the light comes through it, red between the fingers.' }, { if: 'clock>=21:20 clock<21:35 !al_lisle !n_plan', say: 'You put your hand flat on ten to eight. It is as cold as a pond.' }, 'You put your hand flat on ten to eight. The glass is warm, from the bulbs, and it trembles a very little, once a second.'] }, desc: [{ if: 'n_light|n_named', say: 'It is so bright that you can see the bones in your hand.' }, { if: 'clock>=21:20 clock<21:35 !al_lisle !n_plan', say: 'Twenty feet of dark glass, as cold as a pond.' }, 'Twenty feet of milk-white glass, lit from inside, with a hum to it. From here you can only ever read a piece of the time.'] },
          hands: { cls: 'View', name: 'iron hands', also: 'hands, hand of the clock, minute hand, hour hand, big hand', many: true, of: 'iron', size: [900, 5, 60], kg: 0, take: false, fixedText: 'It is you who would be carried off.', desc: 'Two iron hands, as long as rowboats. There is a rivet at the tip of the big one, and somebody has painted a ladybug round it.' },
          icicles: { cls: 'Prop', name: 'icicles', also: 'icicle, ice', many: true, of: 'ice', size: [4, 4, 40], kg: 0.3, desc: 'A row of icicles along the bottom of the VI, like a comb. You could snap one off, and then you would be a person holding an icicle.', eat: 'It tastes of clock.' },
          owl: { cls: 'Creature', name: 'small owl', also: 'owl, bird', of: 'feather', size: [18, 18, 24], kg: 0.3, desc: 'A small brown owl is sitting under the four with its eyes shut, where it is warm from the bulbs. It opens one of them. It has the look of somebody who has a room here.', pet: 'It lets you put one finger on the top of its head. There is hardly any owl in there. It is all feathers and disapproval.' },
          lanternhook: { cls: 'Fixture', name: 'lantern hook', also: 'hook, iron hook', of: 'iron', size: [5, 10, 12], kg: 0.3, desc: 'An iron hook in the wall beside the door, for hanging up a lantern while you blow on your fingers.' },
          glassdoor: { is: 'door', name: 'little glass door', also: 'glass door, door, little door', of: 'glass', desc: 'The way back in. The handle has been wrapped with string, for the good of people’s fingers.' },
          terracebelow: { cls: 'View', name: 'terrace, far below', also: 'terrace, ground, drop, flagstones, below', of: 'stone', size: [3000, 1500, 0], kg: 0, take: false, fixedText: 'There is a way of getting there from here. You would sooner use the stairs.', desc: 'Forty feet down there is a white oblong with two lions on it, about as big as a place mat.' },
          notches: { cls: 'Fixture', name: 'row of notches', also: 'notches, scratches, marks', many: true, of: 'iron', size: [40, 1, 3], kg: 0.1, desc: 'On the frame of the dial, at elbow height, somebody has filed a row of small neat notches, one for every New Year: twenty of them, and a space, and nineteen.' }
        }
      }
    },

    people: {
      abel: {
        role: 'the elevator man',
        attitude: 1,
        likes: 'toy keepsake sweet coffee tool',
        dislikes: 'spirits',
        smell: 'brass polish, clock oil and peppermint',
        height: 'a head taller than you, and he has never stooped for anybody but children',
        self: 'Abel says that he came for a week, to hang the doors, and that he is still waiting for somebody to tell him they are straight.',
        weather: 'Abel says that it is snowing up, down and sideways, but that inside it is mostly up and down.',
        knows: {
          leonie: [
            { if: 'count:wound>=6', say: 'Abel looks at you politely. He says that he is sorry, he is not very good with names. Is she a guest?' },
            { if: 'count:wound>=4', say: 'Abel says that he believes there is a lady in the office. She put his cap straight this evening. It seemed a kind thing to do for somebody that you had only just met.' },
            { if: 'count:wound>=2', say: 'Abel says that Madame is very fair. He looks for something else to say about her, and turns out his pockets for it, so to speak, and there it isn’t.' },
            'Abel says that Madame is Madame. He says it as other people say north.'
          ],
          lisle: 'Abel says that Miss Lisle is no trouble at all. She has the best manners of anybody he takes up. She always thanks the elevator.',
          thorne: 'Abel says that Mr. Thorne asked him how fast it goes. He told him: as fast as it needs to, sir.',
          bastien: 'Abel says that Mr. Corvo and he have not agreed about the right way to fold a cloth since 1911, and that it has been a great comfort to them both.',
          stroud: 'Abel says that the doctor is a gentleman. He says it a little too quickly, like a man shutting a gate behind a dog.',
          ottilie: 'Abel says that the young lady has a nice way of getting into an elevator. Chin first. He has seen that before somewhere.'
        },
        gift: {
          w_elevator_peppermints: { say: 'Abel looks in the bag, and holds it out to you. One each, he says. They are for the frightened ones. He does not say which of you he means.', att: 12 },
          w_elevator_violet: { say: 'Abel wires it back where it was, with great care, and says that it was looking for some water, he expects.', att: 4, keep: false },
          w_lobby_soldier: { say: 'Abel holds the lead soldier up to the lamp. He says that he laid that floor himself, on his knees, with a boy to fetch the tiles, and that he told that boy there would be nothing under it but cement.', att: 15 },
          w_lobby_flatpenny: { say: 'Abel turns it over on his palm. There used to be a train every hour, he says, and a boy for every penny.', att: 10 },
          w_works_flask: { say: 'Abel says so that is where it got to. He shakes it, and hears that it is cold, and drinks it anyway.', att: 8 },
          w_corridor_swallow: { say: 'Abel writes it down in tonight’s log, under Lost. Then he looks in the log for 1924, in his head, and says that it was a young lady from the second floor, and that she cried.', att: 10 }
        },
        react: { thank: 'Abel touches his cap. It moves about a quarter of an inch, and it is worth having.', compliment: 'Abel looks over his shoulder, to see who you are talking to.', hug: 'Abel stands quite still for it, with his arms at his sides, like a man having his coat brushed.' },
        topics: {
          arrival: { label: 'How he came here', nouns: 'how he came, first job, carpenter, doors, 1889, opening, opening night', say: 'Abel says that he was a carpenter. They needed two hundred doors hung by New Year’s Eve, and he hung them. Then the man who was to work the elevator took one look at it and went home to his mother.' },
          fastest: { label: 'The fastest he ever went', nouns: 'fastest, speed, fast, race', say: 'Abel says eleven seconds, one to three, in 1903, with a gentleman whose wife was coming up by the stairs.' },
          stuck: { label: 'Has it ever stuck?', nouns: 'stuck, stick, breakdown, between floors, broken', say: 'Abel says that it stuck once, in the summer of 1914, between two and three, with an ambassador on each side. He has often thought that if he had left it a bit longer, they might have come to something.' },
          uniform: { label: 'His uniform', nouns: 'uniform, burgundy, buttons, cap, coat', say: 'Abel says that this is the third one. The first was cut for him, and the second was cut for somebody larger, and this one he cut himself.' },
          sleep: { label: 'His forty winks', nouns: 'sleep, nap, forty winks, tired, asleep', say: 'Abel says that he does not sleep. He shuts his eyes at eleven, so that the bulbs can have a rest from him.' },
          after: { label: 'What he will do tomorrow', nouns: 'tomorrow, afterward, retire, retirement, future, plans, sister', secret: 1, deflect: 'Abel says that there is a cable that wants looking at, and looks at it.', say: 'Abel says that he has a sister, in a house with only a ground floor. He has been to see it. He says that he stood in the hall for a while, waiting for something to go up.' }
        }
      },
      leonie: {
        role: 'the owner',
        attitude: 0,
        likes: 'keepsake flower book',
        dislikes: 'spirits smoking',
        smell: 'ink, starch and cold air',
        height: 'a head shorter than you, and you would not care to have to prove it',
        self: 'Leonie says that she is the owner of a hotel until midnight, and that after that she is a small woman with two trunks. She would rather be asked about the hotel.',
        weather: 'Leonie says that it may snow as much as it likes. It is not going to get a rise out of her.',
        knows: {
          abel: [{ if: 'count:wound>=3', say: 'Leonie says that he looked at her this evening as you look at a very good photograph. She says that he is tired. She says that he is sixty-three. She straightens something that is already straight.' }, 'Leonie says that he has worked for her for forty years, and that he has never once let her touch the lever.'],
          lisle: 'Leonie says that Amity Lisle is an old lady with nobody, and that one does what one can. She says it with the voice of a person who has done it every day for twenty years, and had lavender on her sleeves.',
          thorne: 'Leonie says that he has offered her a fair price, and that she holds it against him.',
          bastien: 'Leonie says that he is the best maître d’ on this coast, and that he lies to her about the spoons. She has let him. A man must have something.',
          stroud: 'Leonie says that she has known better doctors, and none that people were so glad to see.',
          ottilie: 'Leonie says that the girl has a voice, and stands properly. She says that she cannot think why she engaged her. It was a very bad letter, and it had a blot on it.'
        },
        gift: {
          w_lobby_flatpenny: { say: 'Leonie looks at the flattened penny for some time. She had a drawer full of those, she says. Her father had the drawer cleared.', att: 12 },
          w_ballroom_gardenias: { say: 'Leonie says that Bastien Corvo is a fool. She puts them in water herself.', att: 12 },
          w_lounge_jigpiece: { say: 'Leonie takes the middle of the clock, and goes and puts it in, and comes back. She says nothing at all about it. She looks as if she had been given a week off.', att: 15, fits: 'w_lounge_jigsaw' },
          w_office_spectacles: { say: 'Leonie says that they are not hers. She puts them in her pocket.', att: 2 },
          w_pantry_cheese: { say: 'Leonie says that you are to eat that yourself, where she can see you.', att: 4, keep: false },
          w_bar_rye: { say: 'Leonie looks at the bottle, and then at you, and then at the bottle. She says that she had thought better of one of you.', att: -6, keep: false }
        },
        react: { thank: 'Leonie says that there is no need for that. She says it to the photographs.', compliment: 'Leonie says that you may take that out to the terrace and leave it there.', hug: 'Leonie Auberon stands it for about as long as it takes to count three, and pats you once on the back, as if you were a horse that had tried.' },
        topics: {
          opening: { label: 'Opening night', nouns: 'opening, opening night, 1889, sixty porters, first night', say: 'Leonie says that she was twenty-one. She stood on a chair and told sixty porters where to stand. There was one of them who was not a porter at all. He had come about the doors.' },
          coal: { label: 'What it costs to keep going', nouns: 'coal, money, debt, bills, cost, bank, owe', say: 'Leonie says that it takes eleven tons of coal a month to keep a hundred rooms from freezing, whether there is anybody in them or not. She says that people are much the same.' },
          rules: { label: 'The rules of the house', nouns: 'rules, rule, regulations, orders, how to run a hotel', say: 'Leonie says that there are three. The guest is not always right, but is always a guest. Nobody is to be made to feel that they have come to the wrong door. And nothing is to be carried without a tray.' },
          sea: { label: 'The sea', nouns: 'sea, seaside, ocean, water, boarding house, where will you go', secret: 1, deflect: 'Leonie says that she has not the least idea what you are talking about, and looks at the blotter.', say: 'Leonie says that she has seen the sea every morning for forty years from the third floor, and that she would like to find out if it is wet.' },
          portrait: { label: 'Her father’s portrait', nouns: 'portrait, oil painting, likeness, painting', say: 'Leonie says that it is a very good likeness. He never listened to her in that one either.' }
        }
      },
      lisle: {
        role: 'the lady in Room 12',
        attitude: 1,
        likes: 'wool flower soap sweet cake',
        dislikes: 'tool',
        smell: 'lavender, violet soap and warm wool',
        height: 'up to your shoulder, with the ribbon',
        self: 'Miss Lisle says that there is nothing to tell, dear. She read aloud to somebody for twelve years, and then she stopped. She asks if you are warm enough.',
        weather: 'Miss Lisle says that it is lovely to look at from indoors. She has seen forty winters here, she says, and thinks, and says that she means thirty-two.',
        knows: {
          abel: 'Miss Lisle says that Mr. Finch is a treasure. She has never known anybody to remember things so exactly. She says it over again, more slowly: so exactly.',
          leonie: 'Miss Lisle says that Leonie has been very good to her, and that it must be a great weight on a person, being good to people.',
          thorne: 'Miss Lisle says that he has lovely shoes. He nearly trod on her this morning, and begged the pardon of the chair.',
          bastien: 'Miss Lisle says that Mr. Corvo has such trouble with his spoons. She has never said a word.',
          stroud: 'Miss Lisle says that the poor doctor has a tummy, dear. That is what she calls it.',
          ottilie: 'Miss Lisle says that she has a sweet voice. She must have got it from somebody. She wonders who.'
        },
        gift: {
          w_lounge_lilacwool: { say: 'Miss Lisle says thank you, dear, is it on the floor again? She has let you pick it up for her four times this evening, and she has watched you do it each time.', att: 4 },
          w_room12_shepherdess: { say: 'Miss Lisle takes the shepherdess out of your hand quite gently. She does not ask how you came to have it. She says that you must have such interesting evenings, dear.', att: -8 },
          w_room12_timetable: { say: 'Miss Lisle says that somebody must have left it in her room by mistake. She does not say who, or how you knew which room.', att: -6 },
          w_elevator_peppermints: { say: 'Miss Lisle takes two, and gives you one of them, as if it had been hers to give.', att: 6 }
        },
        react: { thank: 'Miss Lisle says that it was nothing, dear. She seems to be adding it to something.', compliment: 'Miss Lisle says that you are a wicked young thing, and touches one of her curls to make sure of it.', hug: 'She smells of lavender, and there is hardly anything of her; and then for a second you feel her arm across your back, and there is a good deal.' },
        topics: {
          novels: { label: 'What she used to read aloud', nouns: 'novels, reading, read aloud, books, stories', say: 'Miss Lisle says that she has read four hundred novels out loud, and that in all that time only one person in any of them ever asked the companion what she thought.' },
          patience: { label: 'How she passes the time', nouns: 'patience, time, evenings, pastime, bored, games', say: 'Miss Lisle says that she watches people, dear. It is quite free, and nobody minds, if one is old. They will say anything over your head.' },
          sixty: { label: 'How old she is', nouns: 'age, old, how old, birthday, eighty', say: 'Miss Lisle says eighty, dear, or thereabouts, and that a gentleman would not have asked. She does not seem to mind it. She seems to be waiting to see what you do with the number.' },
          recipe: { label: 'Her cough syrup', nouns: 'cough, syrup, remedy, recipe, cold', say: 'Miss Lisle says honey, thyme, and a very little of something from the doctor’s cabinet. She has never told him. He has never missed it.' }
        }
      },
      thorne: {
        role: 'the man who is buying the hotel',
        attitude: -1,
        likes: 'smoking spirits watch silver',
        dislikes: 'flower toy',
        smell: 'expensive soap and an unlit cigar',
        height: 'about your height, and twice as much of it',
        self: 'Mr. Thorne says Lucian Thorne. He says it as if you were going to write it on something large.',
        weather: 'Mr. Thorne says snow. He says that he has a man for that.',
        knows: {
          abel: 'Mr. Thorne says good man. Slow machine.',
          leonie: 'Mr. Thorne starts to say something about sentiment, and gets as far as the first syllable, and puts his cigar in it.',
          lisle: 'Mr. Thorne says furniture. Comes with the building. Then he looks at the lounge door, and says that she told him his fortune, in October, and that she was out by one day.',
          bastien: 'Mr. Thorne says that he offered him a restaurant. Forty tables. The man asked him who would be sitting at them.',
          stroud: 'Mr. Thorne says that he asked the doctor for something to make him sleep. The doctor said, “Would you like to be woken up?” He has been thinking about it since.',
          ottilie: 'Mr. Thorne says can’t say. Doesn’t go to music. Heard her through a wall. He pats his empty pocket. Good wall, he says.'
        },
        gift: {
          w_bar_rye: { say: 'Mr. Thorne reads the label, and laughs for the first time this evening. It sounds as if it hurt. He says that he used to own this company.', att: 8 },
          w_lounge_courier: { say: 'Mr. Thorne turns straight to the page with the numbers. Then he folds it up very small, and asks you if you would burn that.', att: 2 },
          w_lobby_soldier: { say: 'Mr. Thorne stands the lead soldier on the bar, and then he turns it round, so that it faces the door. He had the whole regiment, he says. Sold it. Eleven years old. Good price.', att: 15 },
          w_works_tape: { say: 'Mr. Thorne pulls out three feet of tape, and lets it go. He does it again. He says that he will need that. You say that it is Mr. Finch’s. He gives it back.', att: 0, keep: false }
        },
        react: { thank: 'Mr. Thorne looks for the catch.', compliment: 'Mr. Thorne asks you what you are selling.', hug: 'Mr. Thorne asks you, over your shoulder, if there is a camera.' },
        topics: {
          hotels: { label: 'The other forty hotels', nouns: 'hotels, forty hotels, properties, business', say: 'Mr. Thorne says forty. Garages now, mostly. One is a cinema. He says that he has never slept in any of them.' },
          cigar: { label: 'Why he never lights it', nouns: 'cigar, smoke, matches, light it, unlit', say: 'Mr. Thorne says doctor’s orders. Then he says that it isn’t that. There is only the one left out of the box, and the box was from before.' },
          father: { label: 'What his father did', nouns: 'his father, family, childhood, where he comes from', secret: 1, deflect: 'Mr. Thorne says next question.', say: 'Mr. Thorne says bellboy. Hotel like this one. Ran all day. Ran home. He used to bring the boy a roll in his hat.' }
        }
      },
      bastien: {
        role: 'the maître d’',
        attitude: 0,
        likes: 'silver food flower cloth',
        dislikes: 'tin',
        smell: 'bay rum, beeswax and hot butter',
        height: 'a little taller than you, or it is the way that he is hung up',
        self: 'Bastien says that he was born in a tent, in a circus, and that a hotel is only a circus where the audience has brought its own nightclothes.',
        weather: 'Bastien says that it is excellent weather for champagne, and for nothing else that has ever been thought of.',
        knows: {
          abel: 'Bastien says that Finch folds a cloth in thirds. In thirds! He says that he would give him a kidney, but that he would not let him fold it.',
          leonie: 'Bastien says that he has served two kings and a man who had bought Chile. He has been frightened of one person in his life, and she comes up to here.',
          lisle: 'Bastien says that Mademoiselle Lisle eats like a sparrow, and that he has seen what a sparrow can do to a cherry tree.',
          thorne: 'Bastien says that Monsieur puts his elbow on the cloth. He has said what he has to say about Monsieur.',
          stroud: 'Bastien says that the doctor takes his ice without a glass. One does not ask. One fills the bucket.',
          ottilie: 'Bastien says that the little one ate the soup, the fish, the lamb, two of the puddings, and a roll for her pocket. He says that he has not been so happy since the war.'
        },
        gift: {
          w_ballroom_eighthcandle: { say: 'Bastien takes the candle from you, and puts it back in the middle of the table, where it belongs to nobody in particular.', att: 6 },
          w_pantry_polish: { say: 'Bastien looks into the tin. There is enough for three trays, he says. It is as if the tin knew.', att: 6 },
          w_terrace_champagne: { say: 'Bastien holds the bottle to his cheek, as you would with a child who might have a temperature. Correct, he says. You would never guess that he was moved.', att: 14 },
          w_corridor_tray21: { say: 'Bastien looks at the shoes. He says that Monsieur in Room 20 will come back for those. One must believe something.', att: 4, keep: false }
        },
        react: { thank: 'Bastien inclines his head by exactly the amount that you are owed.', compliment: 'Bastien says that you are quite right.', hug: 'Bastien permits it. Then he takes something off your lapel, between finger and thumb.' },
        topics: {
          circus: { label: 'The circus', nouns: 'circus, tent, acrobat, childhood, his mother, his father', say: 'Bastien says that his mother stood on a horse, and his father stood on his mother. He was to have stood on his father. He has always preferred the floor.' },
          king: { label: 'The two kings', nouns: 'king, kings, royalty, famous guests', say: 'Bastien says that one of them tipped, and the other one cried, and that he has forgotten which was the better king.' },
          pudding: { label: 'The pudding of 1912', nouns: '1912, pudding of 1912, old pudding, christmas pudding, dessert', say: 'Bastien says that it was made for a wedding that did not take place. He has fed it every year. He says that you cannot stop halfway with a thing like that.' },
          plates: { label: 'How to carry four plates', nouns: 'plates, carry, four plates, waiting, how to carry', say: 'Bastien says that you do not carry four plates. You carry one plate, and are extremely calm about the others.' }
        }
      },
      stroud: {
        role: 'the hotel doctor',
        attitude: 1,
        likes: 'sweet book drink coffee',
        dislikes: 'knife',
        smell: 'peppermint, over carbolic, over something else',
        height: 'your height, when he remembers to stand up',
        self: 'Dr. Stroud says that he is quite the least interesting thing in the house, and asks after your feet.',
        weather: 'Dr. Stroud says that nobody can get up the hill tonight, which means that nobody can be sent down it. He finds it restful.',
        knows: {
          abel: 'Dr. Stroud says that he is as sound as a bell. He says it, and then he looks into his cup. Only that he asked him the other day what that lady’s name was, and which lady do you think it was?',
          leonie: 'Dr. Stroud says that she has the constitution of a banister. He has only once seen her sit down.',
          lisle: 'Dr. Stroud says that there is nothing the matter with Miss Lisle but birthdays. He gives her hip a look every month. It is a remarkable hip.',
          thorne: 'Dr. Stroud says that he prescribed him a week in the country. “This is the country,” the man said, and bought it.',
          bastien: 'Dr. Stroud says that Corvo is living on coffee and other people’s leavings, and has never had a day’s illness, and that it is a slap in the face to medicine.',
          ottilie: 'Dr. Stroud says that he heard her practicing. He says that he had to go and stand in the linen closet for a bit.'
        },
        gift: {
          w_surgery_mints: { say: 'Dr. Stroud says that you have prescribed well, and takes three.', att: 8 },
          w_lounge_walnuts: { say: 'Dr. Stroud holds out his hand for a walnut, and sees it shake, and says that perhaps you would crack it.', att: 8 },
          w_bar_rye: { say: 'Dr. Stroud looks at the bottle as if it were somebody that he used to know. He says thank you, no. It was never that one.', att: 4, keep: false },
          w_surgery_blanket: { say: 'Dr. Stroud turns the blanket over until he finds a corner, and rubs it with his thumb. He says that it has been to more places than he has, and was more use in most of them.', att: 10 }
        },
        react: { thank: 'Dr. Stroud looks quite startled, and says not at all, not at all.', compliment: 'Dr. Stroud says that you should have your eyes seen to, and that he knows a man.', hug: 'He pats your back in a circle, as one does with babies. He is very good at it.' },
        topics: {
          colonel: { label: 'The Colonel', nouns: 'colonel, skeleton, bones, homburg', say: 'Dr. Stroud says that the Colonel came with the room. He consults him. He says that you would be surprised how often a case comes down to: what would the Colonel do?' },
          soup: { label: 'His best advice', nouns: 'advice, soup, best advice, prescription', say: 'Dr. Stroud says soup. In nine cases out of ten it is soup, and in the tenth it is somebody to have the soup with.' },
          worst: { label: 'The worst thing he has treated', nouns: 'worst, worst case, injury, accident, patients', say: 'Dr. Stroud says that a tenor once swallowed a collar stud on a high C. They could hear it for days.' },
          paid: { label: 'What they pay him', nouns: 'pay, paid, fee, fees, money', secret: 1, deflect: 'Dr. Stroud says enough, enough, and turns down his cuff.', say: 'Dr. Stroud says that he has a room and his dinner. He put it to her himself, in 1920. He said that he did not think that he was worth any more than that. She said, “We shall see,” and never mentioned it again.' }
        }
      },
      ottilie: {
        role: 'the singer',
        attitude: 1,
        likes: 'flower food sweet toy keepsake instrument',
        dislikes: 'smoking',
        smell: 'gardenias, greasepaint and toast',
        height: 'a little shorter than you, with one shoe on',
        self: 'Ottilie says thirty-one, mezzo, own teeth. Then she says that she is sorry, she always says that. It is what they ask you at the agency.',
        weather: 'Ottilie says that she came up on the last sledge, sitting on the mail. She says that if the road is shut, she cannot very well be asked to leave.',
        knows: {
          abel: 'Ottilie says that he asked her which floor, and she said, “Where does one go to be brave?” and he thought about it and said, “Three, miss.”',
          leonie: 'Ottilie starts three sentences about Madame, and does not get to the end of any of them. She plays a wrong note with her elbow.',
          lisle: 'Ottilie says that the old lady in purple told her she had an interesting nose. She has been trying to see it ever since.',
          thorne: 'Ottilie says that he did not come to the rehearsal, and that he did not come to it so loudly that she had to stop.',
          bastien: 'Ottilie says that he has given her four dinners today. Every time that she says “I couldn’t,” he looks as if he were going to be shot.',
          stroud: 'Ottilie says that he told her to breathe from lower down. She has been singing for eleven years, and he is the first person to be right.'
        },
        gift: {
          w_ballroom_greenshoe: { say: 'Ottilie says that you have saved her life, and hops, with one hand on your head.', att: 14 },
          w_ballroom_tinhorn: { say: 'Ottilie blows it. It makes a noise like a goose being told the truth. She says that it is B flat, and that she has worked with worse.', att: 12 },
          w_corridor_swallow: { say: 'Ottilie holds it up beside her ear and looks at herself in the piano lid. She says that somebody must have cried about that. She puts it on the music stand, where it can see.', att: 12 },
          w_ballroom_gardenias: { say: 'Ottilie says that they are hers already, she thinks. There was no card. She has been round everybody in the house, she says, and looked at their hands.', att: 6, keep: false },
          w_office_snowglobe: { say: 'Ottilie shakes it, and it snows. She holds it on the flat of her hand until it has quite finished. Then she gives it back to you, as if it might have gone off.', att: 8, keep: false }
        },
        react: { thank: 'Ottilie says any time, and then she says that she means it, and then that she had better stop talking.', compliment: 'Ottilie goes pink from the neck up, like a thermometer.', hug: 'She hugs you back, hard, as if you had been away. Then she says that she does not know why she did that.' },
        topics: {
          road: { label: 'Life on the road', nouns: 'road, touring, trains, agency, boarding houses, work', say: 'Ottilie says that she has sung on a pier, on a ferry, on a roof, and at the opening of a drain. The drain had the best acoustics.' },
          nerves: { label: 'Whether she gets nervous', nouns: 'nerves, nervous, stage fright, frightened', say: 'Ottilie says that she is always sick beforehand. Tonight she has started early.' },
          mother: { label: 'Concetta’s best part', nouns: 'best part, parts, costume hamper, hamper, nun, smuggler, wave', if: 'clue:concetta', say: 'Ottilie says the nun. Concetta Marchetti had one line in it, and the line was “No.” She got a round of applause for it every night for eleven years.' },
          squeak: { label: 'The squeak', nouns: 'squeak, squeaking, squeaky pedal, e flat', say: 'Ottilie says that it squeaks in E flat, going down, and in E, coming up. She has moved one of the songs to suit it.' }
        }
      }
    },

    // ------------------------------------------------------------------ the story’s own things: what they are made of
    items: {
      watch: { of: 'steel', size: [4, 4, 1], kg: 0.06, gives: 'time' },
      clockkey: { is: 'key', of: 'brass', size: [3, 1, 7], kg: 0.03 },
      program: { of: 'card', size: [10, 0.1, 16], kg: 0.01 },
      hatpin: { of: 'steel', size: [20, 1, 1], kg: 0.01 },
      sherry: { is: 'glass', of: 'glass', size: [18, 18, 14], kg: 0.35, tags: 'drink' },
      fork: { is: 'fork' },
      jakey: { is: 'key', of: 'brass', size: [3, 1, 7], kg: 0.03 },
      hollow: { of: 'card', size: [12, 0.1, 12], kg: 0.01 },
      paperbaby: { of: 'card', size: [6, 0.1, 8], kg: 0.003 },
      silhouette: { of: 'card', size: [12, 0.1, 12], kg: 0.013, tags: 'keepsake' },
      minnownote: { is: 'paper' },
      archiveletter: { is: 'paper' },
      certificate: { is: 'paper' },
      settlement: { is: 'paper', size: [21, 1, 33], kg: 0.15 },
      scrap: { of: 'leather', size: [5, 0.3, 4], kg: 0.003 },
      redwool: { of: 'wool', size: [15, 0.2, 0.2], kg: 0.001 },
      wrench: { of: 'steel', size: [60, 12, 4], kg: 4.2 },
      cabinetkey: { is: 'key', of: 'steel', size: [2, 0.5, 4], kg: 0.01 },
      log1909: { is: 'ledger', of: 'leather', size: [20, 3, 30], kg: 1.1 },
      pawntickets: { of: 'paper', size: [8, 2, 5], kg: 0.02 },
      trays: { of: 'silver', size: [31, 31, 4], kg: 2.4, tags: 'silver' },
      dancecard: { of: 'card', size: [6, 0.4, 9], kg: 0.01, tags: 'keepsake' },
      ownnote: { is: 'paper' },
      lantern: { is: 'lantern', of: 'brass', size: [16, 16, 32], kg: 1.8 },
      oilcan: { of: 'brass', size: [8, 20, 14], kg: 0.3 },
      mittens: { is: 'gloves', of: 'wool', size: [12, 5, 24], kg: 0.15 },
      tickets: { of: 'card', size: [12, 0.2, 6], kg: 0.01 }
    },
    features: {
      switchboard: { cls: 'Machine', of: 'wood', size: [70, 40, 130], kg: 60 },
      desk: { is: 'counter' }, telephone: { is: 'telephone' },
      bellboard: { cls: 'Fixture', of: 'oak', size: [80, 8, 60], kg: 14 },
      keyrack: { cls: 'Fixture', of: 'oak', size: [100, 6, 70], kg: 12 },
      lobbyclock: { cls: 'Fixture', of: 'oak', size: [50, 30, 220], kg: 90 },
      photos: { cls: 'Fixture', of: 'glass', size: [400, 2, 120], kg: 40 },
      photo1910: { cls: 'Fixture', of: 'glass', size: [30, 2, 24], kg: 0.8 },
      lostbox: { is: 'box', of: 'wood' },
      stool: { is: 'stool' }, register: { is: 'ledger', size: [40, 8, 50], kg: 7 }, noon: { is: 'cat' }, frontdoors: { is: 'door', of: 'glass' },
      logbook: { is: 'ledger' }, lever: { cls: 'Fixture', of: 'brass', size: [6, 6, 24], kg: 3 }, keyhook: { cls: 'Fixture', of: 'brass', size: [4, 5, 6], kg: 0.1 }, bench: { is: 'bench', of: 'velvet' },
      drawer: { cls: 'Cabinet', of: 'oak', size: [40, 50, 12], kg: 6 }, contract: { is: 'paper' }, julius: { is: 'painting' }, lettertray: { cls: 'Fixture', of: 'wire', size: [26, 36, 8], kg: 0.5 },
      mutoscope: { cls: 'Machine', of: 'iron', size: [45, 50, 150], kg: 110 }, fireplace: { is: 'fireplace' }, lislechair: { is: 'armchair' }, knitbag: { cls: 'Fixture', of: 'wool', size: [50, 30, 35], kg: 6 }, armchair: { is: 'armchair' },
      carafe: { cls: 'Fixture', of: 'crystal', size: [14, 14, 30], kg: 1.6 }, drawings: { cls: 'Fixture', of: 'paper', size: [90, 10, 10], kg: 0.8 }, barmirror: { is: 'mirror' }, barstool: { is: 'stool' },
      piano: { is: 'piano' }, pedal: { cls: 'Fixture', of: 'brass', size: [5, 12, 3], kg: 0.8 }, chairs: { cls: 'Fixture', of: 'wood', size: [500, 60, 90], kg: 24 }, table: { is: 'table', size: [600, 120, 75], kg: 120 },
      silver: { cls: 'Cabinet', of: 'oak', size: [200, 50, 180], kg: 150 }, caddy: { is: 'tin' }, wagesbook: { is: 'ledger' },
      dial: { cls: 'View', of: 'glass', size: [2000, 10, 2000], kg: 0 }, telescope: { cls: 'Fixture', of: 'brass', size: [30, 90, 140], kg: 40 }, balustrade: { is: 'railing', of: 'stone' },
      closet: { cls: 'Cabinet', of: 'wood', size: [120, 60, 210], kg: 80 }, door12: { is: 'door' }, leoniedoor: { is: 'door' }, room14: { is: 'door' }, rope: { cls: 'Fixture', of: 'velvet', size: [140, 4, 4], kg: 1.5 },
      diploma: { is: 'painting', of: 'glass' }, files: { cls: 'Cabinet', of: 'oak', size: [300, 40, 220], kg: 260 }, medicine: { cls: 'Cabinet', of: 'iron', size: [60, 30, 90], kg: 25 }, skeleton: { cls: 'Fixture', of: 'bone', size: [40, 30, 170], kg: 9 },
      canestand: { cls: 'Fixture', of: 'porcelain', size: [22, 22, 95], kg: 5 }, trunk: { cls: 'Fixture', of: 'tin', size: [90, 50, 45], kg: 28 }, kettle: { cls: 'Fixture', of: 'copper', size: [16, 12, 20], kg: 0.8 }, bed: { is: 'bed' }, sheetchair: { is: 'armchair' },
      clockcase: { cls: 'Fixture', of: 'oak', size: [110, 60, 260], kg: 300 }, casenail: { cls: 'Fixture', of: 'iron', size: [0.4, 5, 0.4], kg: 0.01 }, cabinet: { cls: 'Cabinet', of: 'oak', size: [140, 35, 200], kg: 180 }, book1899: { is: 'ledger' },
      toolboard: { cls: 'Fixture', of: 'pine', size: [200, 10, 120], kg: 35 }, lamp: { cls: 'Fixture', of: 'brass', size: [20, 20, 40], kg: 4 }, cloth: { cls: 'Fixture', of: 'linen', size: [60, 80, 1], kg: 0.1 }, clothwait: { cls: 'Fixture', of: 'linen', size: [60, 80, 1], kg: 0.1 },
      dialback: { cls: 'Fixture', of: 'glass', size: [2000, 10, 2000], kg: 3000 }, wheel: { cls: 'Fixture', of: 'brass', size: [220, 20, 220], kg: 900 }, crate: { cls: 'Fixture', of: 'pine', size: [70, 70, 60], kg: 14 },
      rail: { is: 'railing' }, prints: { is: 'footprints' }, lights: { cls: 'View', of: 'light', size: [9999, 9999, 100], kg: 0 }
    },

    // What everybody at the Meridian can be asked about, though it is nobody's topic: the town, the
    // old doctor, the other elevator man, a street with a pawnshop in it.
    lore: {
      corliss: { nouns: 'corliss, town, the town, down the hill',
        by: {
          abel: 'Abel says that you can see all of it from the top, a lamp to a house. He has never known them to put one out before midnight, on this night of the year.',
          leonie: 'Leonie says that Corliss sets its supper by her clock and complains of the strike, and that one gets used to being relied on by people who would sooner have a whistle.',
          lisle: 'Miss Lisle says that it is a dear little town. She goes down for wool, in the cab. She says that they have such short memories down there.',
          thorne: 'Mr. Thorne says four thousand people and one hill. Somebody should have sold it to them years ago.',
          bastien: 'Bastien says that on Saturdays they used to come up in their good shoes, and leave the shoes at the door, and dance in their stockings, so as not to mark his floor. He would have waited on them for nothing. He says that lately he very nearly has.',
          stroud: 'Dr. Stroud says that they send up for him when the young man is out. He tells them to keep warm and drink soup, and they send him a chicken.',
          ottilie: 'Ottilie says that she saw it for about a minute, backward, from the top of a mail sack. It had a bandstand with snow on it, like a cake under a cloth.'
        } },
      newyear: { nouns: 'new year, new years, new years eve, new years day, midnight',
        by: {
          abel: 'Abel says that it comes every year. You could set your watch by it.',
          leonie: 'Leonie says that this will make forty-one of them. One opened the house and one is going to shut it, and in all the rest she was too busy to wish anybody anything.',
          lisle: 'Miss Lisle says that they all go out in the snow to see it in, and that she always feels so much better once it has struck.',
          thorne: 'Mr. Thorne says that he has a pen in his pocket. Ask him at one minute past.',
          bastien: 'Bastien says that at midnight there used to be three hundred corks, one after another, and that it was like a battle in which everybody wins.',
          stroud: 'Dr. Stroud says that he always resolves to give it up. He is generally sober when he says it.',
          ottilie: 'Ottilie says that she is always working. She has sung in eleven different years, and could not tell you what one of them looked like.'
        } },
      fair: { nouns: 'fair, corliss fair, the fair, man with the scissors',
        by: {
          abel: 'Abel says that it was every June, on the green, and that there was a man there who would cut you out in paper while you stood. He did Abel once, in his cap. Abel says that it was a very good likeness of the cap.',
          leonie: [
            { if: 'n_told|al_leonie', say: 'Leonie says that it was very hot, and that the child took hold of the man’s scissors, and that he had to finish her with his other hand.' },
            'Leonie says that she has not been to the Fair since 1899. It was very hot.'
          ],
          lisle: 'Miss Lisle says that it was so dusty. One came home quite gray.',
          thorne: 'Mr. Thorne says that he never saw the point of a fair. It is all gone by Monday.',
          bastien: 'Bastien says that one fair is much like another, seen from underneath the wagon.',
          stroud: 'Dr. Stroud says sunstroke and candy apples. It is the busiest week of his year.',
          ottilie: 'Ottilie says that she likes a fair. She can never win anything, and she always comes home with a goldfish.'
        } },
      minnow: { nouns: 'minnow',
        by: {
          abel: 'Abel says that he has heard that said. It would have been in the car. He says that he hears the middle of most things.',
          leonie: 'Leonie looks at you for about as long as it takes a clock to strike. One of her hands has gone to her locket. Then she says that it is a small fish, and that you have a desk to mind.',
          lisle: 'Miss Lisle says that it is a very little fish. One uses them to catch bigger ones.',
          thorne: 'Mr. Thorne says that he does not do small fish.',
          bastien: 'Bastien says by the hundred, fried, with lemon. It is not a dish, it is a pastime.',
          stroud: 'Dr. Stroud says a small chap, quick, can’t keep still. He says that he has had patients like it.',
          ottilie: 'Ottilie says that it is a fish, isn’t it? She has stopped smiling to say so.'
        } },
      loomis: { nouns: 'loomis, dr loomis, doctor loomis, old doctor',
        by: {
          abel: 'Abel says that Dr. Loomis took the elevator for one floor or for three. He used to say that stairs were for patients.',
          leonie: 'Leonie says that he played a very good hand of whist, and had beautiful handwriting. She believes that those were his qualifications.',
          lisle: 'Miss Lisle says that he was such a gentleman. He never asked a question that would keep until the morning.',
          thorne: 'Mr. Thorne says who?',
          bastien: 'Bastien says that he and Dr. Loomis overlapped by one cheese. The doctor took it with him.',
          stroud: 'Dr. Stroud says two before him. He has the man’s files, the man’s chair and the man’s skeleton. He says that he had a lovely hand.',
          ottilie: 'Ottilie says that she has only just met the doctor they have now.'
        } },
      rafferty: { nouns: 'rafferty, other elevator man',
        say: 'The name means nothing here. Abel would know it, or one of his books would.',
        by: {
          abel: 'Abel says that he had the other half of the week, in the old days. A good lad. He never had much of a feeling for up.',
          leonie: 'Leonie says that he had a great deal of red hair, and was always falling off something.',
          lisle: 'Miss Lisle says the other elevator man? A clumsy boy. He did miss a very good ball.'
        } },
      harbor: { nouns: 'harbor, city, the city',
        by: {
          abel: 'Abel says that they have elevators there with young women to run them, in white gloves, and that he is told they do not say good evening.',
          leonie: 'Leonie says that she went to Harbor once, to buy the carpet, and that the two of them came home on the same train.',
          lisle: 'Miss Lisle says that they lived there, before they came here. Mrs. Penhallow did not care for the neighbors.',
          thorne: 'Mr. Thorne says that it is where the money is. He looks at the door, as if the money might have followed him up.',
          bastien: 'Bastien says that he was two years in Harbor, in a house with gold on the ceiling and nothing at all on the plate.',
          stroud: 'Dr. Stroud says that he was there for a time. He says that it is an easy place to leave quickly.',
          ottilie: 'Ottilie says that she has sung in four theaters in Harbor, and that three of them are garages now.'
        } },
      waterstreet: { nouns: 'water street, street, pawnshop, pawn shop, pawnbroker',
        by: {
          abel: 'Abel says that it is down by the water. He never had any call to go there, and he hopes that nobody else has had.',
          leonie: 'Leonie says that it is not a street one goes to, and asks you who has been going to it.',
          lisle: 'Miss Lisle says that it is such a sad little street. All those watches.',
          thorne: 'Mr. Thorne says three brass balls, and a man with no heart. He says it with respect.',
          bastien: [
            { if: 'clue:pawn|caught:bastien_silver', say: 'Bastien says that they have put them in the window, with a card. He has walked past, on the other side. He says that they looked at him.' },
            'Bastien says that it is a street, my friend, and that it is wet, and that there is nothing else to say about it.'
          ],
          stroud: 'Dr. Stroud says that he bought his stethoscope there. The man threw in the bag.',
          ottilie: 'Ottilie says that every town has one, and that it is always called Water Street.'
        } },
      tillinghast: { nouns: 'tillinghast, mr tillinghast, lawyer, rider b, rider, clause',
        say: 'That is a question for Mr. Thorne. You are told so quite firmly.',
        by: {
          leonie: 'Leonie says that Mr. Thorne has a lawyer, and that she has a pen, and that we shall see.',
          thorne: 'Mr. Thorne says that that is paper, and that paper is for after midnight. He would like to know who has been talking to you about paper.'
        } },
      penhallow: { nouns: 'penhallow, mrs penhallow, augusta, augusta penhallow',
        by: {
          abel: 'Abel says Room 12, that was. Furs, and a wheeled chair. It will all be in the book.',
          leonie: 'Leonie says that she had Room 12 for twelve years, and never once said that the soup was hot. She says that one was sorry, all the same.',
          lisle: 'Miss Lisle says that she was very particular.',
          thorne: 'Mr. Thorne says that he has only met her in writing. She comes with the building. Or her companion does.',
          bastien: 'Bastien says that she was before him, by a year, and that they still spoke of her furs.',
          stroud: 'Dr. Stroud says that he never had the pleasure. She will be in the files. Everybody is, in the end.',
          ottilie: 'Ottilie says that she does not know the name, and asks if it is somebody that she ought to have sung for.'
        } },
      julius: { nouns: 'julius, julius auberon, mr auberon, old mr auberon, madames father, portrait',
        by: {
          abel: 'Abel says that he built the clock, and then he built the rest to go round it. He gave Abel the key to it himself. “Finch,” he said, “don’t be late.”',
          leonie: 'Leonie says that he is in the office, on the wall, and that you may form your own opinion.',
          lisle: 'Miss Lisle says that he was a hard man. He never forgave a thing that he could write down.',
          thorne: 'Mr. Thorne says that he never met the man. He has met his ceilings. They cost a fortune to heat.',
          bastien: 'Bastien says only in oils. He takes in the coffee, and the old gentleman looks at the cup.',
          stroud: 'Dr. Stroud says that he knows him from the portrait. He has sat under it while the bill was gone into. It took her side.',
          ottilie: 'Ottilie says the old man in the frame, in the office? She has only seen him through the door. She says that he has a chin on him.'
        } },
      crash: { nouns: 'crash, bank, the bank, october, stocks, stock market',
        by: {
          abel: 'Abel says that he keeps his in a sock. He could not tell you, just now, which one.',
          leonie: 'Leonie says that it was a Tuesday, and that the telephone rang all afternoon, and that after that it did not ring.',
          lisle: 'Miss Lisle says that she never trusted a bank. She has hers by the quarter.',
          thorne: 'Mr. Thorne says that everybody lost. The trick was to lose somebody else’s.',
          bastien: 'Bastien says that one does not speak of the bank at table.',
          stroud: 'Dr. Stroud says that he had eleven dollars in it. He supposes that he still has them, in a manner of speaking.',
          ottilie: 'Ottilie says that the agency paid her last month with a check on it. She has kept it. It is very pretty.'
        } },
      dabney: { nouns: 'dabney, barman, bartender',
        by: {
          abel: 'Abel says that he took him down at noon, with one small bag and one heavy one.',
          leonie: 'Leonie says that he had the good manners to go while there was still a road, and that she has counted the rye.',
          lisle: 'Miss Lisle says that he never once got her glass right. Two fingers, she always said, and he had such large ones.',
          thorne: 'Mr. Thorne says that he walked out at noon with a case of rye. The only man in the place with a plan.',
          bastien: 'Bastien says that he poured like a man putting out a fire, but that he was kind to the glasses.',
          stroud: 'Dr. Stroud says that Dabney was the better doctor. He saw more people.',
          ottilie: 'Ottilie says that he gave her a ginger ale last night, and would not take a nickel for it.'
        } },
      concetta: { nouns: 'concetta, concetta marchetti, opera, chorus',
        say: 'Nobody here will own to the name. Ottilie Marchetti would know it.',
        by: {
          abel: 'Abel says that the opera came one June, and had the whole of the second floor, and sang on the stairs. They never used the elevator. It had no echo.',
          lisle: 'Miss Lisle says that they were a noisy lot, the opera people. They would walk about in the middle of the night. One saw all sorts of things carried up and down.'
        } },
      archive: { nouns: 'archive, city archive, archives, archivist, halsey, miss halsey, logbooks, elevator books',
        say: 'Somebody is coming for the old elevator books, you are told, when there is a road. Nobody can think who would want to read them.',
        by: {
          abel: 'Abel says that they want his books, all forty of them, and that there is a cabinet up in the works that is going to look very odd without them.',
          lisle: 'Miss Lisle says such a lot of old paper. She cannot think that anybody will want it.'
        } },
      sheriff: { nouns: 'sheriff, police, law, the law',
        say: 'There is a sheriff in Corliss, you are told. There is no road between you and him until the morning.' },
      road: { nouns: 'road, the road, plow, snowplow, cab, sledge, train, station',
        say: 'Nobody is going up or down that hill tonight, you are told. The plow comes at six, if the plow can find it.',
        by: { abel: 'Abel says that there is no road. There is a place where it was.' } },
      pearl: { nouns: 'pearl, exchange, corliss exchange, telephone exchange',
        say: 'That is the voice at the Corliss Exchange, you are told. Nobody here has ever seen her.',
        by: {
          abel: 'Abel says that she has had that cold since they put the telephone in.',
          leonie: 'Leonie says that Pearl knows everything in this county, and repeats only half of it.'
        } },
      noon: { nouns: 'noon, cat, the cat, black cat',
        say: 'There is a cat. Everybody will tell you so, except Bastien.',
        by: { bastien: 'Bastien says that there is no cat.' } },
      ambry: { nouns: 'ambry, the ambry, brass plate, plate on the clock, maker, makers',
        say: 'It says that on the clock, you are told. Nobody can tell you who they were.',
        by: { abel: 'Abel says that it is on the plate, and that he has oiled round it for forty years. They never sent a bill, that he can remember.' } },
      michaelmas: { nouns: 'michaelmas',
        say: 'The end of September, you are told. After that you are on your own.',
        by: { leonie: 'Leonie says the end of September. Rents, geese and bad news.' } }
    },
    notNames: 'Tight, Christian',
    eggs: [
      { say: ['ring for ice', 'ice', 'get ice', 'fetch ice'], text: 'There is ice on the inside of the windows. You could offer him that.' },
      { say: ['check in', 'sign in', 'sign the register', 'check into the hotel'], text: 'You sign yourself in. The rate is twelve dollars a night, and for once it goes the other way.' },
      { say: ['check out', 'check out of the hotel'], if: 'count:loops>=2', text: 'You write “checked out” next to your name, in ink. At seven o’clock it will not be there. You have tried that before.' },
      { say: ['check out', 'check out of the hotel'], text: 'You look at the snow going past the doors. There is nowhere to check out to.' },
      { say: ['which floor', 'going up', 'going down', 'third floor please', 'up please'], if: 'here:abel', text: 'Abel says up or down, it is all one to him, but that it is as well to know.' },
      { say: ['quit', 'resign', 'quit the job', 'i quit', 'ask for a raise'], text: 'You have been paid in advance. You do feel that somebody at the agency had thought about that.' },
      { say: ['happy new year', 'wish everybody a happy new year', 'say happy new year'], if: 'clock<23:50', text: 'It is not, yet. You have been rather hoping that it might be, one of these evenings.' },
      { say: ['auld lang syne', 'sing auld lang syne'], text: 'You get as far as “should old acquaintance,” and find that you would sooner not go on.' },
      { say: ['midnight', 'stop the clock', 'stop time', 'stop the evening'], if: 'ch<5', text: 'You would not know where to take hold of it.' },
      { say: ['set the clock back', 'set back the clock', 'turn back time', 'turn back the clock'], if: 'clue:tally', text: 'Somebody has been. It has two hundred and some chalk marks to show for it.' },
      { say: ['set the clock back', 'set back the clock', 'turn back time', 'turn back the clock'], text: 'If only. You would have a word with yourself about this job.' },
      { say: ['twelve', 'count to twelve', 'count twelve'], text: 'You count to twelve, under your breath. It takes longer than you would think. You could get a good deal done in twelve, if you knew what.' },
      { say: ['groundhog', 'deja vu', 'déjà vu', 'have i been here before'], if: 'count:loops>=1', text: 'You have a feeling that you have had this feeling before. You have. It was at about this time.' },
      { say: ['deja vu', 'déjà vu', 'have i been here before'], text: 'You could not possibly have. And yet you put your hand out for the light switch, and it is there.' },
      { say: ['put four plates on my arm', 'carry four plates', 'juggle the plates'], text: 'You carry one plate, and are extremely calm about the others. There are no others. It is good practice.' },
      { say: ['look under the clock', 'stand under the clock', 'meet under the clock'], if: 'in:lobby', text: 'You stand under the clock for a minute. It is what one does. Nobody comes, but you see how a person could go on thinking that they might.' },
      { say: ['call the agency', 'ring the agency', 'telephone the agency'], text: 'You ask Pearl for the agency. She lets it ring for a long time. She says that it does ring very nicely.' },
      { say: ['pay the honesty box', 'be honest', 'put money in the honesty box'], if: 'in:bar', text: 'You put a dime in the box, for nothing in particular. You feel a good deal better, and would recommend it.' },
      { say: ['tip my hat', 'tip your hat', 'doff my hat'], text: 'You haven’t got one. You give the air a civil sort of push, about where the brim would be.' },
      { say: ['straighten my tie', 'straighten my jacket', 'stand up straight', 'straighten the jacket'], text: 'You stand up straight. Somewhere in the building, you are certain, Leonie Auberon has felt it.' },
      { say: ['practice my handwriting', 'look at my handwriting', 'write my name'], text: 'You write your name on the back of your hand. You take a good look at the g, and then you remember that there isn’t one in it.' },
      { say: ['order dinner', 'room service', 'order room service'], text: 'You are the room service.' },
      { say: ['do not disturb', 'hang up the do not disturb sign'], text: 'It is a beautiful idea. There is no sign large enough.' },
      { say: ['feed the cat', 'feed noon', 'give milk to the cat', 'give the cat milk'], text: 'Bastien says that there is no cat. He has just been out to give it some milk.' },
      { say: ['throw a snowball', 'make a snowball', 'snowball'], if: 'in:terrace', text: 'You make one, and look round for somebody to throw it at. You hit the lion on the ear. He will tell the other one, if they are ever introduced.' },
      { say: ['make a snow angel', 'snow angel'], if: 'in:terrace', text: 'You lie down, and wave your arms and legs, and get up. It is a very good one. By seven it will have got up too, and gone.' }
    ]
  };

  root.__KeepersWorlds = root.__KeepersWorlds || {};
  root.__KeepersWorlds.meridian = W;
  if (typeof module !== 'undefined' && module.exports) module.exports = W;
})(typeof window !== 'undefined' ? window : globalThis);
