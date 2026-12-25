/* The world of "Eleven Carriages to Morning" (keepers-story-aurelia.js): what is in its rooms, and who its people are. */
(function (root) {
  'use strict';
  var W = {
    implicit: false,

    // Sleet out of Corvane, up the mountain and all night at Fellgate; a cold, clearing dawn at Gull Halt.
    weathers: {
      sleet: { label: 'Sleet', sky: 'Sleet out of a low gray sky, coming in sideways and not quite making up its mind to be snow.', night: 'Sleet out of the dark, lit only where it crosses a lamp.', air: 'raw, and full of wet needles', sound: 'sleet ticking on iron and glass', smell: 'wet coal smoke and cold iron', inside: 'Sleet runs down the glass in gray threads, and the lamps double themselves in it.', temp: 'freezing', wet: 2, wind: 1 }
    },
    weather: [
      { is: 'clear', if: 'ch>=6', sky: 'A rinsed blue morning over the sea, with the gulls hung on it like washing.', note: 'The sleet is a night away already.', temp: 'cold' },
      { is: 'wind', if: 'ch=5', label: 'Clearing', sky: 'The cloud is breaking up over the sea, and the sky behind it is going from gray to pink at the edges.', night: 'Gray light coming up out of the sea, and a wind off it that smells of salt.', inside: 'Gray dawn light at the glass, and a gull going past sideways.', note: 'The wind comes straight off the sea, salt and cold.', temp: 'cold' },
      { is: 'sleet', if: 'ch>=3', note: 'Up here in the mountains the sleet is half snow; it lies on the top edges of things.', temp: 'freezing' },
      { is: 'sleet', if: 'ch=2', note: 'At Tallow it slants through the lamplight and hisses where it hits anything hot.' },
      'sleet'
    ],

    rooms: {
      // ------------------------------------------------------------ Corvane
      corvane_front: {
        terrain: 'platform',
        listen: 'the engine breathing steam, the sleet ticking on her boiler, and porters shouting numbers down the platform',
        smell: 'hot oil, coal smoke and wet stone',
        things: {
          green_engine: { name: 'green engine', also: 'engine, locomotive, boiler, her name, brass letters, fire', cls: 'Fixture', of: 'steel', size: [300, 2000, 420], kg: 90000, desc: 'The Aurelia: a long green engine with her name in brass letters along the boiler, sleet steaming off her where it lands. She looks ready, and a little offended to be kept waiting.', sound: 'She breathes: a long sigh at the safety valves, a tick of hot metal, and under it all the fire, talking to itself.', smell: 'hot oil and steam', feel: 'warm paintwork, beaded with melting sleet', fine: 'green paint laid on so many times the rivet heads have gone soft and round under it' },
          iron_steps: { name: 'iron steps', also: 'steps, cab steps, footsteps', cls: 'Fixture', of: 'iron', size: [60, 40, 120], kg: 60, many: true, desc: 'Three iron steps up into the cab, worn bright in the middle by forty-one years of boots.' },
          gas_lamp: { name: 'last gas lamp', also: 'gas lamp, lamppost, lamp post', cls: 'Fixture', of: 'iron', size: [40, 40, 350], kg: 120, desc: 'The last gas lamp on Platform One, hissing in a cage of sleet. Beyond it the platform runs out into the dark.', sound: 'It hisses steadily, the way gas lamps do, like someone keeping a secret badly.' },
          glass_roof: { name: 'glass roof', also: 'roof, station roof, canopy', cls: 'View', of: 'glass', size: [3000, 9000, 1200], kg: 50000, near: true, desc: 'The great glass roof of Corvane station, black with a hundred years of smoke, ending in a ragged edge of iron ribs just behind you. Out here, the sleet has the platform to itself.' },
          porters_rope: { name: 'porters’ rope', also: 'rope, barrier, rope barrier', cls: 'Fixture', of: 'rope', size: [600, 3, 3], kg: 3, desc: 'A rope slung between two luggage barrows across the middle of the platform. It is not much of a barrier. The porter beside it is.', fixedText: 'The porter at the rope looks at your hand on it, and then at you, until you take the hand away.' },
          luggage_barrow: { name: 'luggage barrow', also: 'barrow, platform barrow, trolley', cls: 'Furniture', of: 'wood', size: [80, 180, 70], kg: 45, desc: 'A long iron-wheeled platform barrow, its boards stamped CORVANE in faded paint. One end holds up the porters’ rope.', under: { text: 'You crouch and look under the barrow. Among the wet cinders lies a stiff little card: a platform ticket, sodden and still legible.', reveals: 'platform_ticket', again: 'Wet cinders, and the pale oblong where the ticket lay.' } },
          platform_ticket: { name: 'platform ticket', also: 'ticket stub, platform pass', cls: 'Readable', of: 'card', size: [6, 3, 0.1], kg: 0.002, hidden: true, desc: 'A penny platform ticket, soft with wet.', text: 'CORVANE — PLATFORM TICKET — ADMIT ONE — NOT VALID FOR TRAVEL. Punched today. Someone came to wave her off.' },
          milk_churns: { name: 'milk churns', also: 'churns, churn', cls: 'Container', of: 'steel', size: [35, 35, 75], kg: 18, many: true, take: false, holds: 40, lid: true, desc: 'Three empty milk churns waiting for a morning train that will run on the new road instead. Someone has chalked GONE on the lid of one.', fixedText: 'Empty or not, a milk churn is a two-handed job and nobody’s business but the dairy’s.', sound: 'You rap one. It booms, hollow as a drum.' },
          platform_sleet: { name: 'sleet', also: 'slush, wet', cls: 'Substance', of: 'snow', size: [500, 500, 1], kg: 5, desc: 'Gray sleet, blowing in under the end of the roof and turning to slush wherever a boot has been.' }
        }
      },
      corvane_rear: {
        terrain: 'platform',
        listen: 'the roof dripping onto the ballast, a trolley with one bad wheel, and far up the platform the engine breathing',
        smell: 'wet ballast, oil lamps and parcels string',
        things: {
          parcels_office: { name: 'parcels office', also: 'office, parcels window, hatch', cls: 'Fixture', of: 'brick', size: [400, 300, 300], kg: 9999, desc: 'A brick parcels office with a sliding hatch and a gas ring glowing behind it. A clerk inside is writing out the last waybills the Aurelia will ever carry, very slowly, as if that might help.', sound: 'Behind the hatch, a pen scratching, and a kettle starting to think about it.' },
          letter_balance: { name: 'letter balance', also: 'balance, scales, parcels scale, scale', is: 'scales', size: [24, 14, 20], kg: 1.6, desc: 'A brass letter balance on the parcels office ledge, for weighing packets before they go into the van. The pan is worn into a shallow dish.', fine: 'the ounce marks, worn nearly smooth below four and sharp as new above it' },
          dripping_roof: { name: 'dripping gutter', also: 'gutter, drip, drips, roof edge', cls: 'Fixture', of: 'iron', size: [900, 20, 20], kg: 200, desc: 'The end of the station roof, where the gutter has given up and lets the sleet-water fall in a long gray fringe onto the ballast.', sound: 'Drip. Drip-drip. Drip. The roof has been keeping this time for forty years.' },
          ballast: { name: 'ballast', also: 'stones, chippings, track bed', cls: 'Substance', of: 'gravel', size: [400, 900, 30], kg: 900, desc: 'Gray stone chippings between the rails, dark with drip from the roof.' },
          tail_board: { name: 'destination board', also: 'marrow board, board under the windows, sign', cls: 'Readable', of: 'wood', size: [200, 3, 25], kg: 6, take: false, desc: 'A long board under the windows of the last sleeping car, white letters on black.', text: 'MARROW HALT — SLIP COACH.', fixedText: 'It is screwed to the carriage side, and the carriage is going to the mountains.' },
          drawn_blinds: { name: 'drawn blinds', also: 'blinds, blind', cls: 'Fixture', of: 'cloth', size: [80, 1, 70], kg: 0.5, many: true, desc: 'Every blind in the slip coach drawn down, so its windows are dark green squares in a dark green side.' },
          van_lamp: { name: 'red tail lamp', also: 'tail lamp, red lamp', cls: 'Light', of: 'iron', size: [20, 20, 30], kg: 3, lit: true, take: false, desc: 'The red tail lamp hung on the back of the slip coach, the very last light of the Aurelia.', fixedText: 'The tail lamp is the guard’s business, and the law’s. It stays.' },
          lost_umbrella: { name: 'black umbrella', also: 'umbrella, brolly', is: 'umbrella', desc: 'A black umbrella leaning in the corner by the parcels office, its label torn off. Lost property, or simply given up on.', smell: 'wet silk and a station waiting room' },
          sack_trolley: { name: 'sack trolley', also: 'trolley, hand truck', cls: 'Furniture', of: 'iron', size: [50, 40, 120], kg: 20, desc: 'An iron sack trolley with two small wheels, one of which has been going wrong for years.', verbs: { push: 'You trundle it a yard. The bad wheel shrieks, and somewhere a pigeon gives up on sleep.' }, under: 'Nothing under the trolley but a curl of parcel string and the wet.' }
        }
      },

      // ------------------------------------------------------------ The front carriages
      footplate: {
        terrain: { like: 'workshop', floor: 'steel', walls: 'steel', over: 'steel', windows: true },
        owner: 'arvid',
        listen: 'the fire roaring through the firehole, the beat of the exhaust, and the injector singing',
        smell: 'hot oil, coal smoke and scorched tea',
        things: {
          firebox_door: { name: 'firebox door', also: 'firebox, firehole, fire, firedoor', cls: 'Fire', of: 'iron', size: [50, 10, 40], kg: 60, desc: 'The firebox door, glowing at its edges. When Anton swings it open the whole cab goes white-orange and your face tightens.', sound: 'The fire roars, sucks, and roars again with every beat of the engine.', verbs: { open: 'You reach for the handle. Anton gets there first, swings it open with the toe of his shovel, feeds the fire and has it shut before you have finished flinching.' } },
          regulator: { name: 'regulator', also: 'regulator handle, throttle', cls: 'Fixture', of: 'steel', size: [70, 8, 8], kg: 15, desc: 'The regulator handle, as long as your arm, polished by one hand for forty-one years. That hand is Arvid’s.', fixedText: 'It is bolted to the boiler, and guarded by Arvid.', verbs: { push: { text: 'You get as far as touching it. Arvid’s hand comes down on yours like a lid on a pan, and stays there until you take yours away.', att: 'arvid:-5' }, pull: { text: 'You get as far as touching it. Arvid’s hand comes down on yours like a lid on a pan, and stays there until you take yours away.', att: 'arvid:-5' }, turn: 'Not without killing Arvid first, and he is a big man.', use: 'Not without killing Arvid first, and he is a big man.' } },
          gauges: { name: 'gauges', also: 'pressure gauge, boiler gauge, dials, gauge', cls: 'Fixture', of: 'brass', size: [20, 8, 20], kg: 2, many: true, desc: 'A row of brass-rimmed gauges: boiler pressure sitting a needle’s width under the red line, vacuum for the brakes, steam heat for the train. Every one of them clean enough to shave in.', fine: 'a hair-fine scratch on the boiler gauge glass where somebody once tapped it with a ring' },
          gauge_glass: { name: 'water gauge', also: 'gauge glass, water glass, water level', cls: 'Fixture', of: 'glass', size: [5, 5, 30], kg: 1, desc: 'A thick glass tube on the boiler front, with the water level jumping in it like a live thing. Half a glass. Arvid looks at it more often than at anything else.' },
          cab_windows: { name: 'cab windows', also: 'windows, spectacle glass, spectacles, lookout glass', is: 'window', size: [30, 2, 30], kg: 3, many: true, desc: 'Two small round windows in the front of the cab, the spectacle glasses, and a side window on each side for leaning out of.', opens: 'You slide the side window back. The night comes in with a roar and the sleet with it; Arvid makes a noise in his mustache, and you slide it shut.' },
          window_ledge: { name: 'window ledge', also: 'ledge, cab side ledge', cls: 'Fixture', of: 'wood', size: [50, 12, 3], kg: 2, desc: 'A wooden ledge under the cab side window, rubbed smooth where Arvid’s forearms rest when he leans out.', behind: { text: 'You run your fingers along the gap behind the ledge and find a short clay pipe, cold, tucked where the draft cannot get it.', reveals: 'clay_pipe', again: 'Only the gap behind the ledge, and some old sand.' } },
          clay_pipe: { name: 'clay pipe', also: 'pipe, short pipe', is: 'pipe', of: 'clay', size: [12, 3, 4], kg: 0.04, owner: 'arvid', hidden: true, desc: 'A short clay pipe, its stem bitten down to a stub. Nobody smokes on the footplate. Nobody, it seems, except possibly the driver, at Gull Halt, while the tank fills.', smell: 'old shag and wet ash' },
          toolbox: { name: 'toolbox', also: 'tool box, crew box', is: 'chest', of: 'steel', size: [60, 30, 35], kg: 22, holds: 40, desc: 'A long steel toolbox bolted to the cab floor, scuffed bright where Anton sits on it between shovelfuls.' },
          oil_feeder: { name: 'oil feeder', also: 'oilcan, oil can, feeder', cls: 'Container', of: 'tin', size: [10, 10, 25], kg: 0.5, holds: 0.5, lid: true, in: 'toolbox', desc: 'A long-spouted oilcan for the motion, warm from lying in the cab.', smell: 'thick black engine oil' },
          spanners: { name: 'set of wrenches', also: 'wrenches, wrench, adjustable wrench, spanners, spanner', cls: 'Tool', of: 'steel', size: [30, 10, 4], kg: 1.4, article: 'a', in: 'toolbox', desc: 'A roll of wrenches, each one with A.L.Co. stamped on the handle. The biggest is Arvid’s own, and he would like it back where he left it.', owner: 'arvid' },
          drivers_perch: { name: 'driver’s perch', also: 'perch, tip-up seat, driver’s seat', cls: 'Seat', of: 'wood', size: [35, 30, 10], kg: 4, take: false, desc: 'A small wooden tip-up seat on the driver’s side. Arvid has not sat on it once tonight.', fixedText: 'It is hinged to the cab side.' },
          polishing_rag: { name: 'polishing rag', also: 'rag, cotton waste, cloth', cls: 'Prop', of: 'cotton', size: [30, 30, 2], kg: 0.05, desc: 'A wad of cotton waste, black on one side and shiny with metal polish on the other. The same rag, by the look of it, has been at that brass for years.', smell: 'metal polish, oil and coal', verbs: { clean: 'You give the nearest brass a rub with it.[[arvid| Arvid watches you do it, and does not stop you, which from Arvid is very nearly a compliment.| It comes up a little brighter, for a moment.]]' } },
          coal_dust: { name: 'coal dust', also: 'grit, dust', is: 'dust', of: 'soot', desc: 'Coal dust on everything, in a fine black grit that gets into your collar and stays there.' },
          tea_can: { forms: 'open', name: 'tea can', also: 'tea, billy can, can of tea, warming shelf', cls: 'Drink', of: 'tea', size: [12, 12, 16], kg: 0.9, owner: 'arvid', endless: true, desc: 'A blackened tea can keeping warm on the little shelf over the firehole, its lid on a wire. The tea in it has been stewing since Corvane and will outlast the line.', smell: 'tea, tar-strong, and hot tin', taste: 'tea that could take the paint off a tender, and very nearly warm enough to' },
          anton_scarf: { name: 'gray scarf', also: 'scarf, muffler, woolen scarf', is: 'scarf', owner: 'anton', desc: 'A gray woolen scarf hung over the reversing wheel to keep it out of the coal: Anton’s, knitted by someone who loves him and did not quite finish the fringe.' },
          spare_cap: { name: 'spare cap', also: 'cap, soft cap, greasy cap', is: 'hat', of: 'cloth', owner: 'arvid', desc: 'A spare soft cap hung on a peg by the gauges, greasier than the one on Arvid’s head, if that were possible. The peak has taken the exact shape of his thumb and finger.', smell: 'hair oil, coal smoke and forty winters' },
          watch_chain: { name: 'watch chain', also: 'watch, chain, arvid’s watch', cls: 'Fixture', of: 'brass', size: [30, 1, 1], kg: 0.05, desc: 'Arvid’s watch chain loops across the bib of his overalls, a watch at one end and a small key at the other. He looks at the watch the way other men cross themselves.', fixedText: 'It is attached to Arvid, and Arvid is attached to his locker.' },
          cab_steps: { name: 'cab steps', also: 'steps, iron steps, footsteps', cls: 'Fixture', of: 'iron', size: [60, 40, 120], kg: 60, many: true, desc: 'Iron steps going down the side of the cab to whatever is outside: a platform, ballast, or tonight’s weather.' },
          tender_door: { name: 'narrow door', also: 'tender door, corridor door, change door, change', cls: 'Door', of: 'steel', size: [55, 4, 170], kg: 40, desc: 'A narrow steel door at the back of the cab, into the corridor tender. The Aurelia’s tender has a passage along its side, so a fresh crew can come through and change places on the run without stopping.' },
          gulls_far: { name: 'gulls', also: 'gull, seagulls, birds', cls: 'View', of: 'feather', size: [30, 30, 30], kg: 1, many: true, desc: [{ if: 'at_gull', say: 'Gulls sitting along the arm of the water column, watching the engine like a row of inspectors.' }, 'No gulls up here; gulls keep to the coast, and the coast is a long night away.'] }
        }
      },
      tender: {
        terrain: { like: 'carriage', floor: 'steel', walls: 'steel', over: 'steel', windows: false },
        listen: 'the coal shifting and settling in the dark, water slopping in the tank under your feet, and the engine’s beat through the steel',
        smell: 'wet coal, cold steel and smoke',
        things: {
          caged_lamp: { name: 'caged lamp', also: 'cage, bulkhead lamp', cls: 'Light', of: 'iron', size: [15, 15, 20], kg: 2, lit: true, take: false, desc: 'A small lamp in a wire cage, screwed to the roof over the coal. It lights the cage beautifully and the coal hardly at all.', fixedText: 'It is screwed to the tender roof, cage and all.' },
          shovel_hooks: { name: 'two hooks', also: 'hooks, hook, shovel hooks', is: 'peg', of: 'iron', many: true, desc: 'Two iron hooks by the coal door, shaped to hold a shovel by its blade and its handle. Somebody has wrapped the lower one in sacking so the blade will not ring.' },
          side_passage: { name: 'side passage', also: 'passage, corridor, gangway, walkway', cls: 'Fixture', of: 'steel', size: [55, 600, 190], kg: 9999, desc: 'A passage hardly wider than your shoulders, steel on one side and the coal hatch on the other, with a handrail worn bright by forty-one years of crews squeezing through. You go along it sideways, like a crab with a timetable.' },
          tank_lid: { name: 'water tank filler', also: 'tank, water tank, filler, tank filler, filler lid', cls: 'Fixture', of: 'iron', size: [60, 60, 20], kg: 80, desc: 'The filler lid of the water tank, which takes up the whole bottom of the tender. You can hear the water moving under you on the curves.', sound: 'Water, a lot of it, sloshing in the dark under the steel like something large turning over in its sleep.', verbs: { open: 'It is dogged down tight. Only at the water stops does anyone open it, and then with a bar.' } },
          handrail: { name: 'handrail', also: 'rail, grab rail', is: 'railing', of: 'steel', size: [600, 5, 5], kg: 30, desc: 'A steel handrail along the passage, polished bright by hands and black everywhere else.', under: { text: 'You run your hand along the underside of the rail and something rustles: a twist of paper, jammed in the bracket.', reveals: 'boiled_sweet', again: 'Nothing else under the rail but grit.' } },
          boiled_sweet: { name: 'boiled sweets', also: 'sweet, sweets, candy, twist of paper, humbug, humbugs', many: true, cls: 'Food', of: 'sugar', size: [3, 2, 2], kg: 0.01, hidden: true, desc: 'Two striped humbugs in a twist of greaseproof paper, put by for a long grade by somebody who then forgot it.', taste: 'peppermint, and very faintly, coal', verbs: { eat: { text: 'You unwrap a humbug and tuck it in your cheek, and fold the paper round the other one for later. Peppermint, and very faintly, coal.', again: 'The other humbug is for a long grade. You are saving it.' } } },
          coal_grit: { name: 'coal grit', also: 'grit, slack, dust', is: 'dust', of: 'coal', desc: 'Black slack drifted along the bottom of the passage. It gets into your shoes and goes home with you.' }
        }
      },
      saloon: {
        terrain: { like: 'study', floor: 'wood', walls: 'oak', over: 'wood', windows: true },
        owner: 'hugo',
        listen: 'the little stove ticking, the rails close under the floor, and now and then a card being laid down',
        smell: 'good cigars, wet wool and hot varnish',
        things: {
          leather_armchairs: { name: 'two armchairs', also: 'armchairs, armchair, chair, chairs', is: 'armchair', of: 'leather', many: true, desc: 'Two deep leather armchairs, buttoned and worn to the color of strong tea. One has Hugo’s shape in it already.', found: { text: 'You run your hand down between the cushion and the arm of the nearer chair, and come up with a gold collar stud.', reveals: 'collar_stud', again: 'Crumbs and a lost hairpin of the chair’s own. Nothing else.' } },
          collar_stud: { name: 'collar stud', also: 'stud, gold stud', cls: 'Prop', of: 'gold', size: [1, 1, 1], kg: 0.002, owner: 'hugo', hidden: true, desc: 'A small gold collar stud, the sort a man loses once a week and spends ten minutes looking for.' },
          saloon_stove: { name: 'little stove', also: 'stove, cast-iron stove, saloon stove', is: 'stove', size: [40, 40, 60], kg: 70, desc: 'A neat little cast-iron stove in a tiled corner, ticking away with a good fire in it. Somebody here likes to be warm and can afford it.' },
          brass_rails: { name: 'brass rails', also: 'rails, rail, brass rail', is: 'railing', of: 'brass', size: [300, 4, 4], kg: 12, many: true, desc: 'Brass rails along the walls and round the stove, to hold on by when the saloon lurches. Someone polishes them who is not paid enough.' },
          fogged_windows: { name: 'fogged windows', also: 'windows, window, glass', is: 'window', many: true, desc: [{ if: 'solved:steam', say: 'The saloon’s windows, clearing now from the bottom up as the steam heat comes through.' }, 'The saloon’s windows, fogged gray on the inside. Somebody has drawn a small sad face in one with a finger.'] },
          cigar_box: { name: 'cigar box', also: 'box, humidor, cedar box', cls: 'Container', of: 'wood', size: [24, 15, 6], kg: 0.4, holds: 1.5, lid: true, owner: 'hugo', desc: 'A cedar cigar box with a gaudy label of palm trees and a lady in a hammock. It smells better than most rooms.', smell: 'cedar, and the best tobacco you have ever not smoked' },
          cigar: { name: 'cigar', also: 'cigars, havana', cls: 'Prop', of: 'tobacco', size: [15, 2, 2], kg: 0.01, in: 'cigar_box', owner: 'hugo', tags: 'smoking tobacco', desc: 'A fat brown cigar with a gold band. Hugo offers them to everyone and is visibly relieved when they say no.' },
          patience_cards: { name: 'patience cards', also: 'cards, playing cards, patience, game of patience', is: 'cards', owner: 'hugo', desc: 'A game of patience laid out on the little table, half finished. The red queen is on a black king, which is right, and the ace of clubs is under the knave, which is not.', fine: 'a tiny pencil tick on the back of every ace' },
          line_engraving: { name: 'engraving of the line', also: 'engraving, print, mountain line, line, picture', is: 'painting', of: 'paper', size: [45, 3, 30], kg: 1.5, take: false, desc: 'A framed steel engraving of the mountain line climbing out of Tallow: a viaduct on spider legs, a tunnel mouth like a black O, little firs with snow on them, and a tiny engine with a plume of smoke as tall as a church.', fixedText: 'It is screwed to the paneling, the way everything in a carriage is.', back: 'You cannot get at the back of it; it is screwed to the paneling.' },
          card_table: { name: 'card table', also: 'little table, side table', is: 'table', size: [60, 60, 70], kg: 9, desc: 'A small folding table covered in green baize, pulled up to the stove[[patience_cards|, with a game of patience on it]].' },
          decanter: { name: 'decanter', also: 'whisky, cut-glass decanter', cls: 'Drink', of: 'spirits', size: [12, 12, 25], kg: 1.4, owner: 'hugo', endless: true, desc: 'A cut-glass decanter of something brown and expensive, with a silver label round its neck that says, unhelpfully, WHISKY.', smell: 'peat smoke and honey', taste: 'smoke, honey and a long warm walk down to your boots' }
        }
      },
      baggage: {
        terrain: 'carriage',
        listen: 'the trunks creaking against their straps, and the wheels very loud through the bare floor',
        smell: 'cold iron, leather, straw and somebody’s cheese',
        things: {
          old_ash: { name: 'old ash', also: 'ash, cinders, ashes', cls: 'Substance', of: 'ash', size: [40, 30, 5], kg: 1, desc: 'Gray ash in the bottom of the cold stove, old and settled. Nobody has raked it out since the last cold night.' },
          coal_scuttle: { fill: 'a handful of kindling', name: 'coal scuttle', also: 'scuttle, coal bucket, kindling', cls: 'Container', of: 'tin', size: [30, 40, 35], kg: 4, holds: 15, desc: 'A tin scuttle beside the stove with a handful of kindling and no coal in it at all. Somebody meant to light the stove and was called away.' },
          spring_balance: { name: 'spring balance', also: 'balance, scales, hook balance', is: 'scales', of: 'brass', size: [6, 4, 30], kg: 0.6, desc: 'A brass spring balance hanging from a hook in the roof, for weighing parcels by their string. The pointer rests at nothing.', fine: 'pounds on one side, kilograms on the other, and a dent where somebody once hung a bicycle from it' },
          folding_rule: { forms: 'closed open', name: 'folding rule', also: 'rule, ruler, carpenter’s rule, yard rule', is: 'ruler', of: 'wood', size: [17, 3, 2], kg: 0.1, desc: 'A boxwood folding rule, two feet of it, with brass joints. A porter’s, left on a crate after he measured something to argue with.', fine: 'the eighths of an inch, very fine, and somebody’s initials scratched by the hinge: P.J.' },
          bicycle: { name: 'bicycle', also: 'bike, cycle, push-bike, gull halt tag', cls: 'Furniture', of: 'steel', size: [60, 170, 100], kg: 16, take: false, desc: 'A black bicycle with a basket on the front, tagged GULL HALT and leaning on the stack. It has been somebody’s only way home for years.', fixedText: 'It is tagged for Gull Halt, and roped into the stack.', verbs: { ring: 'You try the bell on its handlebar. Ting. In the baggage van it sounds very lonely.' }, behind: { text: 'You peer behind the bicycle’s back wheel. Caught in the spokes, a child’s red woolen mitten.', reveals: 'red_mitten', again: 'Nothing else in the spokes.' } },
          red_mitten: { name: 'red mitten', also: 'mitten, glove', cls: 'Wearable', of: 'wool', size: [10, 3, 18], kg: 0.03, hidden: true, desc: 'A small red mitten on a long string, the kind that goes through a child’s coat sleeves so it cannot be lost. It has been lost.' },
          mail_sack: { name: 'mail sack', also: 'sack, sack of mail', cls: 'Fixture', of: 'canvas', size: [50, 30, 80], kg: 14, desc: 'A sealed canvas mail sack labeled GULL HALT, sitting on the floor because it would not fit anywhere else.', fixedText: 'It is sealed, and it is the mail. Taking it would be a crime in every country you know of.' },
          lashing_rope: { name: 'lashing rope', also: 'rope, lashings, line, ropes', is: 'rope', take: false, desc: 'Lengths of tarred rope lashing the stack to the van’s side rings, knotted by somebody who meant it.', fixedText: 'It is holding up a great deal of other people’s luggage. You leave it to get on with it.' },
          egg_basket: { fill: 'eggs, in straw', name: 'egg basket', also: 'eggs, basket of eggs, ashby road tag', is: 'basket', take: false, desc: [{ if: 'ch>=2', say: 'A covered basket of eggs in straw, tagged ASHBY ROAD. Nobody put it off at Ashby Road, and the eggs are going to see the sea.' }, 'A covered basket of eggs packed in straw, tagged ASHBY ROAD, to go off first.'], fixedText: 'Somebody’s eggs, for Ashby Road. You leave them in their straw.', smell: 'straw and hen house' },
          brass_hook: { name: 'roof hook', also: 'hook, hooks', is: 'peg', of: 'brass', desc: 'A brass hook in the roof planking for the spring balance, and a scatter of empty ones beside it for lamps that are not there.' },
          van_windows: { name: 'slit windows', also: 'windows, window, slits', is: 'window', many: true, desc: 'Two narrow barred windows high up, so the porters can see to read the tags.' }
        }
      },
      sleeper_a: {
        terrain: 'carriage',
        listen: 'the wheels under the carpet, a berth door rattling on its catch, and somebody snoring in A6',
        smell: 'carpet, brass polish and clean linen',
        things: {
          green_carpet: { name: 'green carpet', also: 'carpet, runner', is: 'rug', size: [80, 2000, 1], kg: 40, desc: 'A long green carpet down the corridor, worn to the weave along the middle where forty-one years of passengers have walked it, steadying themselves.', under: { text: 'You lift the edge of the carpet by the end door. A tortoiseshell hairpin lies on the boards.', reveals: 'hairpin', again: 'Only boards, and a little dust.' } },
          hairpin: { name: 'hairpin', also: 'pin, tortoiseshell pin', cls: 'Prop', of: 'bone', size: [7, 1, 0.3], kg: 0.002, hidden: true, desc: 'A tortoiseshell hairpin, bent from being trodden on. Somebody went to dinner with one curl less than she intended.' },
          brass_rails: { name: 'brass rails', also: 'rails, rail, window rails', is: 'railing', of: 'brass', size: [2000, 4, 4], kg: 30, many: true, desc: 'Brass rails under the windows, for holding on to on the curves. You have already held on to them twice.' },
          corridor_windows: { name: 'corridor windows', also: 'windows, window', is: 'window', many: true, desc: 'Big corridor windows with their curtains tied back, black glass with your own lamp in it.' },
          berth_doors: { name: 'compartment doors', also: 'doors, berth doors, polished doors', is: 'door', many: true, desc: 'Eight polished doors along the corridor, each with its brass handle and enamel plate. Behind some of them, passengers are getting ready for dinner.' },
          enamel_plates: { name: 'enamel plates', also: 'plates, door plates, number plates', cls: 'Fixture', of: 'ceramic', size: [10, 0.5, 6], kg: 0.1, many: true, desc: 'A1 to A8, white letters on blue enamel, each with a fine gray film of forty years of smoke in the letters, and four brass screws gone dark with age.' },
          wall_lamps: { name: 'corridor lamps', also: 'wall lamps, sconces', cls: 'Light', of: 'brass', size: [12, 12, 20], kg: 1, many: true, lit: true, take: false, desc: 'Little brass lamps along the corridor wall, each with a frosted tulip of glass.', fixedText: 'They are screwed to the wall.' },
          fire_bucket: { name: 'fire bucket', also: 'bucket, sand bucket, pail', is: 'bucket', size: [25, 25, 28], kg: 7, desc: 'A red fire bucket on a bracket at the end of the corridor, full of sand, with FIRE painted on it in case of doubt.', fixedText: 'It sits on its bracket full of sand, and the rules say it stays there.', take: false },
          notice: { name: 'enamel notice', also: 'notice, sign, warning', cls: 'Readable', of: 'ceramic', size: [30, 1, 15], kg: 0.6, take: false, desc: 'A small enamel notice by the end door.', text: 'PASSENGERS ARE REQUESTED NOT TO LEAN OUT OF THE WINDOWS. — AURELIA LINE CO.' }
        }
      },
      a_berth: {
        terrain: { like: 'bedroom', floor: 'wood', walls: 'oak', over: 'wood' },
        listen: 'the wheels very close, a water jug chinking in its holder, and the blind tapping on the window frame',
        smell: 'clean linen, varnish and lavender soap',
        things: {
          narrow_bed: { name: 'narrow bed', also: 'bed, berth, bunk', is: 'bunk', desc: 'A narrow bed made up as tight as a drum, with a Company blanket folded across the foot and the sheet turned back exactly a hand’s width.', verbs: { sit: 'You sit on the edge of the bed. It is hard as a church pew and very clean.' } },
          pillow: { name: 'pillow', also: 'pillows', cls: 'Prop', of: 'linen', size: [50, 30, 12], kg: 0.6, desc: 'A pillow in a starched case, plumped hard and dented in the middle [[thank_card|by the thank-you card|where the thank-you card lay]].', under: { text: 'You lift the pillow. Underneath, waiting, a square of chocolate in gold paper with the Company sun on it.', reveals: 'chocolate', again: 'Only sheet under there now.' } },
          chocolate: { forms: 'unwrapped', name: 'chocolate', also: 'chocolate square, gold paper, sweet', cls: 'Food', of: 'sugar', size: [4, 4, 1], kg: 0.01, hidden: true, desc: 'A square of plain chocolate wrapped in gold paper, stamped with the Aurelia’s little sun. The Company’s last.', taste: 'dark chocolate, slightly bloomed, and very good', verbs: { eat: { text: 'You eat half the square and fold the gold paper round the rest. Dark chocolate, slightly bloomed, and very good.', again: 'The other half is for the small hours. You are being strong.' } } },
          thank_card: { name: 'pillow card', also: 'card, thank-you card, aurelia line card', cls: 'Readable', of: 'card', size: [10, 7, 0.1], kg: 0.005, desc: 'A small printed card left on the pillow.', text: 'THE AURELIA LINE THANKS YOU FOR FORTY-ONE YEARS OF CUSTOM.' },
          washbasin: { name: 'folding washbasin', also: 'washbasin, basin, sink', is: 'sink', desc: 'A washbasin that folds up into the wall on a hinge, with a nickel tap and a cake of lavender soap the size of a stamp.', verbs: { open: 'You fold the basin down. It locks with a click, ready for you to wash in. You fold it up again.', close: 'You fold the basin up into the wall. It disappears with a click.' } },
          coat_hook: { name: 'coat hook', also: 'hook', is: 'peg', of: 'brass', desc: 'A brass coat hook on the door. The train has been arranged around the expectation of your coat.' },
          berth_window: { name: 'berth window', also: 'window, blind', is: 'window', desc: 'A window with its blind half down, the rest of it black glass and your own face.', opens: 'You let the window down an inch. The night comes in, cold and smelling of smoke, and you put it up again.' },
          water_carafe: { name: 'water carafe', also: 'carafe, water, glass of water, water jug', cls: 'Drink', of: 'water', size: [10, 10, 22], kg: 0.9, endless: true, desc: 'A water carafe in a brass holder on the wall, with a tumbler upside down on its neck.', taste: 'cold water, tasting faintly of the tank it came from' },
          reading_lamp: { name: 'berth lamp', also: 'reading lamp, bed lamp', is: 'lamp', size: [10, 10, 18], kg: 0.6, lit: true, take: false, desc: 'A small reading lamp over the bed, under a pleated shade.', fixedText: 'It is wired to the wall.' }
        }
      },
      a_director: {
        terrain: { like: 'office', floor: 'wood', walls: 'oak', over: 'wood', windows: true },
        owner: 'viktor',
        listen: 'the wheels, a typewriter carriage-bell that someone has just touched, and papers stirring in the draft',
        smell: 'cigar smoke gone cold, typewriter oil and good wool',
        things: {
          office_chair: { name: 'swivel chair', also: 'chair, office chair', is: 'chair', size: [50, 50, 90], kg: 9, desc: 'A leather swivel chair bolted to a pillar so it will not roll away on the curves. It turns, though, and creaks while it does.', under: { text: 'You look under the swivel chair. A spent typewriter ribbon spool has rolled into the angle of the pillar.', reveals: 'ribbon_spool', again: 'Nothing more under the chair.' } },
          ribbon_spool: { name: 'ribbon spool', also: 'spool, typewriter ribbon, ribbon reel', cls: 'Prop', of: 'tin', size: [5, 5, 1.5], kg: 0.02, hidden: true, desc: 'A tin spool with a few inches of worn-out black and red ribbon on it, typed gray. Linnea goes through one a week.' },
          inkstand: { name: 'inkstand', also: 'inkwell, ink, inkpot', is: 'inkwell', of: 'brass', size: [14, 8, 6], kg: 0.5, owner: 'viktor', desc: 'A brass inkstand with two wells, blue-black and red, and a groove for a pen. The red well is nearly dry.' },
          fountain_pen: { forms: 'capped', name: 'fountain pen', also: 'pen', is: 'pen', of: 'gold', owner: 'viktor', desc: 'A heavy fountain pen with a gold nib[[inkstand|, lying in the groove of the inkstand]]. Its cap is engraved with the Company sun.', fine: 'the nib worn to a slant by forty years of one right hand' },
          paperweight: { name: 'paperweight', also: 'glass weight', is: 'paperweight', desc: 'A glass paperweight with a brass sun sunk in it, holding down a short pile of letters of thanks from the line’s oldest passengers.', fine: 'a single seed of air caught under the brass sun, like a star' },
          message_tube: { name: 'message tube', also: 'tube, speaking tube, brass tube, pipe', cls: 'Fixture', of: 'brass', size: [6, 6, 30], kg: 2, desc: 'The brass mouth of the train’s message tube, with a hinged cap, so the director’s office can send a note down the train in a tin cartridge.', sound: 'A faint hollow breathing comes out of it: every carriage of the Aurelia, all at once.' },
          wastepaper_basket: { fill: 'a pencil shaving', name: 'wastepaper basket', also: 'wastebasket, waste basket, bin', cls: 'Container', of: 'wicker', size: [28, 28, 32], kg: 0.8, holds: 20, take: false, desc: 'A wicker wastepaper basket, emptied tonight by somebody very tidy. Only a pencil shaving in the bottom.', fixedText: 'It is wired to the desk leg against the curves.' },
          office_window: { name: 'office window', also: 'window, curtains', is: 'window', desc: 'A wide window with green velvet curtains, tied back with a cord. Outside, the dark.' },
          brass_clock: { name: 'brass clock', also: 'clock, office clock, bulkhead clock', is: 'clock', of: 'brass', size: [18, 6, 18], kg: 1.5, take: false, desc: 'A brass bulkhead clock above the desk, railway time to the minute, wound every Monday by the director himself.' },
          feather_duster: { name: 'feather duster', also: 'duster, dust, feathers', cls: 'Prop', of: 'feather', size: [6, 6, 45], kg: 0.1, owner: 'linnea', desc: 'A feather duster on a nail by the door. Linnea dusts the office every morning before the director comes in: shelves, lamp, picture frame, all of it.', verbs: { clean: 'You flick the duster about. There is nothing much on the shelves to flick.' } },
          coat_hook: { name: 'coat hook', also: 'hook, peg', is: 'peg', of: 'brass', desc: 'A brass hook by the door, with the director’s gray overcoat hanging on it.' },
          hat_stand: { name: 'hat peg', also: 'hat, bowler, black bowler, hat peg', cls: 'Fixture', of: 'wool', size: [30, 30, 15], kg: 0.3, owner: 'viktor', desc: 'A peg by the door with the director’s own black bowler on it, the same shape exactly as the one in the photograph on the wall. The brim has been steamed and brushed until it shines.', fixedText: 'It is the director’s hat. You leave it on its peg.', verbs: { wear: 'You think about trying on the director’s bowler, and think better of it.' } }
        }
      },
      sleeper_b: {
        terrain: 'carriage',
        listen: 'the wheels, and from the empty compartments the small rattle of berths nobody is lying in',
        smell: 'starched linen, brass polish, and a trace of violet scent by B2',
        things: {
          green_carpet: { name: 'green carpet', also: 'carpet, runner', is: 'rug', size: [80, 2000, 1], kg: 40, desc: 'The same green carpet as car A, the same worn track down the middle.' },
          brass_rails: { name: 'brass rails', also: 'rails, rail', is: 'railing', of: 'brass', size: [2000, 4, 4], kg: 30, many: true, desc: 'Brass rails under the windows, warm where somebody has just let go of them.' },
          corridor_windows: { name: 'corridor windows', also: 'windows, window', is: 'window', many: true, desc: 'Corridor windows, black glass, with the curtains tied back.' },
          name_card: { name: 'name card', also: 'card, ruth’s card, frame, card frame', cls: 'Readable', of: 'card', size: [8, 5, 0.1], kg: 0.002, owner: 'ruth', take: false, desc: 'A card slipped into the little brass frame on the door of B2, written in an upright, old-fashioned hand.', text: 'Mrs. Ruth. B2. Facing forward, if you please.', fixedText: 'It belongs in its frame, and Ruth would notice.' },
          berth_doors: { name: 'compartment doors', also: 'doors, berth doors, open doors', is: 'door', many: true, desc: 'Doors B1 to B8. A few stand open on made-up berths with nobody in them: on the last run, half the train is ghosts.' },
          empty_berths: { name: 'empty berths', also: 'berths, made-up berths, beds, empty compartments', is: 'bunk', many: true, desc: 'Berths made up crisp and tight behind the open doors, sheets turned back for passengers who did not come. It is the saddest bedding you have ever seen.', found: { text: 'You look into the empty compartments one by one. In B5, on the rack, somebody has left a yellow-backed novel.', reveals: 'novel', again: 'Nothing else in the empty berths but clean sheets.' } },
          novel: { name: 'yellowback novel', also: 'novel, book, yellowback', is: 'book', hidden: true, desc: 'A cheap yellow-backed novel, THE SIGNALMAN’S DAUGHTER, with a railway ticket for a bookmark two-thirds of the way through.', text: 'You read a page. The signalman’s daughter is about to be rescued from the path of the night express by a man with a lantern and a mustache. The ticket marks the place where whoever was reading it got off.' },
          enamel_plates: { name: 'enamel plates', also: 'plates, door plates', cls: 'Fixture', of: 'ceramic', size: [10, 0.5, 6], kg: 0.1, many: true, desc: 'B1 to B8, white on blue, gray in the letters with forty years of smoke.' }
        }
      },
      kitchen: {
        terrain: { like: 'kitchen', floor: 'tile', walls: 'tile', over: 'wood', windows: true },
        owner: 'casimir',
        listen: 'pans swinging on their hooks, the range roaring, and a lid lifting and settling on something that wants attention',
        smell: 'onions, hot fat, stock and coal smoke',
        things: {
          coal_range: { name: 'coal range', also: 'range, oven, hob, cooker', is: 'stove', size: [100, 60, 85], kg: 300, desc: 'A black coal range the length of the galley, its top crowded with pans and its oven door hot enough to make you step back.', smell: 'roasting lamb, and coal' },
          copper_pans: { name: 'copper pans', also: 'pans, saucepans, copper', is: 'pan', of: 'copper', many: true, take: false, desc: 'Copper pans swinging on their hooks, each one catching the fire and throwing it about the galley.', fixedText: 'They are hung on their hooks and spoken for. Casimir would know, from the other end of the train.', sound: 'They chime against each other on the curves, softly, like a ship’s bell that has gone into catering.' },
          pan_hooks: { name: 'pan hooks', also: 'hooks, hook', is: 'peg', of: 'iron', many: true, desc: 'A rail of iron hooks along the galley ceiling, every one with a pan on it.' },
          sink: { name: 'galley sink', also: 'sink, basin', is: 'sink', size: [70, 45, 30], kg: 35, desc: 'A deep sink, stacked already with the first of the dinner’s dishes. Steam rises off it.' },
          brass_pump: { name: 'brass pump', also: 'pump, pump handle', cls: 'Fixture', of: 'brass', size: [10, 20, 40], kg: 5, desc: 'A brass hand pump over the sink, drawing water up from the tank under the floor.', verbs: { push: 'You work the handle. The pump gasps, coughs, and gives you a cold gush of water into the sink.', pull: 'You work the handle. The pump gasps, coughs, and gives you a cold gush of water into the sink.', use: 'You work the handle. The pump gasps, coughs, and gives you a cold gush of water into the sink.' } },
          kitchen_scales: { name: 'kitchen scales', also: 'scales, scale, weights', is: 'scales', size: [30, 18, 20], kg: 3.2, owner: 'casimir', desc: 'Brass kitchen scales with a stack of iron weights beside them, from two pounds down to a quarter ounce.', fine: 'the pan scoured silver by flour, and a tiny dent from a dropped weight' },
          bread_knife: { name: 'bread knife', also: 'knife, carving knife', is: 'knife', size: [3, 2, 32], kg: 0.2, owner: 'casimir', desc: 'A long bread knife with a wavy edge and a handle worn pale. Casimir’s; he keeps it where his hand falls on it without looking.' },
          stockpot: { name: 'stockpot', also: 'stock, consommé, soup', cls: 'Fixture', of: 'copper', size: [40, 40, 40], kg: 18, desc: 'A great copper stockpot simmering at the back of the range: the consommé, clear as tea and twice as serious.', smell: 'beef, onion, bay and a whole afternoon', fixedText: 'It holds about forty dinners and weighs about the same.' },
          sauce_boats: { name: 'sauce boats', also: 'sauce boat, boats, gravy boats, soup tureen, tureen', cls: 'Fixture', of: 'silver', size: [22, 10, 10], kg: 0.6, many: true, owner: 'casimir', desc: 'Silver sauce boats and a great lidded soup tureen engraved with the Company sun, set out in their rank ready for the lamb.', fixedText: 'They are the Company’s silver, and Casimir has counted them twice tonight already.' },
          dinner_plates: { name: 'dinner plates', also: 'plates, plate, china, crockery, stack of plates', cls: 'Fixture', of: 'porcelain', size: [27, 27, 30], kg: 12, many: true, desc: 'A warm stack of white dinner plates with a gold rim and a little gold sun in the middle, warming in a rack over the range.', fixedText: 'A stack of forty hot plates, and you have two hands. You leave them in their rack.' },
          galley_clock: { name: 'galley clock', also: 'clock, kitchen clock', is: 'clock', size: [20, 5, 20], kg: 1.2, take: false, desc: 'A round tin clock over the door, spotted with grease, three minutes fast so that dinner is never late.', behind: { text: 'You tip the clock forward on its nail. Tucked behind it, a card in faded ink: the recipe for the Aurelia pudding.', reveals: 'recipe_card', again: 'Nothing else behind the clock but the nail.' } },
          recipe_card: { name: 'recipe card', also: 'recipe, pudding recipe', cls: 'Readable', of: 'card', size: [12, 8, 0.1], kg: 0.004, hidden: true, owner: 'casimir', desc: 'A grease-spotted card in three generations of handwriting.', text: 'THE AURELIA PUDDING. Suet, flour, breadcrumbs, a pound of raisins, a pound of currants, peel, eggs, a glass of brandy, and patience. Steam four hours. Serve with custard and warn them. And below, in a different ink: Nobody has ever finished it. Do not take this as a challenge.' },
          bread_loaf: { name: 'loaf of bread', also: 'loaf, bread, crust', is: 'bread', owner: 'casimir', desc: 'A long loaf on the board, for the dinner rolls that ran out.', taste: 'good white bread, a little warm still', verbs: { eat: 'You tear off the heel of the loaf and eat it standing up, like a cook. Good bread, still a little warm.' } }
        }
      },
      dining: {
        terrain: { like: 'carriage', walls: 'oak' },
        listen: [{ if: 'ch>=3', say: 'low voices, the coffee urn muttering on the sideboard, and nobody laughing' }, 'cutlery, glasses, talk with the corners rubbed off, and the wheels underneath it all'],
        smell: [{ if: 'ch>=3', say: 'strong coffee, cold cigar smoke and wet coats' }, 'consommé, warm bread, starch and candle wax'],
        things: {
          tablecloths: { name: 'white tablecloths', also: 'tablecloths, cloths, linen', cls: 'Fixture', of: 'linen', size: [140, 80, 1], kg: 1, many: true, desc: 'White cloths, starched so stiff the creases stand up like little roofs, on every table.' },
          dining_tables: { name: 'dining tables', also: 'tables, table four, tables one to four', is: 'table', size: [90, 70, 75], kg: 25, many: true, desc: 'Four tables down each side of the car, each laid for four, each with its green-shaded lamp.', under: 'You look under the nearest table. A lot of polished shoes have been here; nothing has been left.' },
          place_settings: { name: 'place settings', also: 'cutlery, knives and forks, settings, glasses, wineglasses, plates, side plates', cls: 'Fixture', of: 'silver', size: [60, 30, 15], kg: 1.5, many: true, desc: 'Knives, forks and spoons in proper order, two glasses each, and a napkin folded into a sort of bishop’s hat.', fixedText: 'They are laid for dinner. Casimir has put each one exactly where it is.' },
          napkin: { name: 'folded napkin', also: 'napkin, serviette', cls: 'Prop', of: 'linen', size: [40, 40, 0.3], kg: 0.05, owner: 'casimir', desc: 'A white napkin folded into a bishop’s miter, crisp enough to cut yourself on.', verbs: { fold: 'You try to fold it back into a miter. It comes out looking like a hen.' } },
          candle_brackets: { name: 'candle brackets', also: 'brackets, sconces, candlesticks', cls: 'Fixture', of: 'brass', size: [10, 10, 15], kg: 0.4, many: true, desc: 'Two empty brass candle brackets that swing out from the front of the piano, from the days when the pianist played by candlelight.' },
          sideboard: { name: 'sideboard', also: 'buffet, cupboard', is: 'cupboard', of: 'oak', size: [120, 45, 90], kg: 60, desc: [{ if: 'ch>=3', say: 'The mahogany sideboard at the end of the car, with a coffee urn muttering on it and cups set out in a long row.' }, 'A mahogany sideboard at the end of the car, with a cut-glass decanter of water on it and its doors shut on the bottles.'], behind: { text: 'You look into the gap behind the sideboard. A glass marble has rolled there and stopped, swirled through with blue.', reveals: 'marble', again: 'Nothing else behind the sideboard but the rail it is bolted to.' } },
          marble: { name: 'glass marble', also: 'marble', cls: 'Prop', of: 'glass', size: [1.5, 1.5, 1.5], kg: 0.005, hidden: true, desc: 'A glass marble with a twist of blue in it, lost by some child on some other night and found by nobody until now.', fine: 'a twist of blue, and two little bubbles riding in it like passengers' },
          brandy: { name: 'brandy', also: 'bottle of brandy, cognac, bottle', cls: 'Drink', of: 'spirits', size: [8, 8, 30], kg: 1.2, in: 'sideboard', owner: 'casimir', endless: true, desc: 'A bottle of the Company’s brandy, three stars, for the pudding and for emergencies, which on the last run are the same thing.', taste: 'fire, then raisins, then the inside of a warm coat' },
          coffee_urn: { name: 'coffee urn', also: 'urn, coffee, cup of coffee', cls: 'Drink', of: 'coffee', size: [30, 30, 50], kg: 12, take: false, endless: true, desc: [{ if: 'ch>=3', say: 'A big nickel coffee urn going on the sideboard, with a row of cups beside it. Nobody has gone back to bed.' }, 'A big nickel coffee urn on the sideboard, polished and cold, waiting for the small hours.'], taste: 'coffee, strong and bitter and kind', fixedText: 'It is heavy, hot and the steward’s.' },
          snowdrops: { name: 'snowdrops', also: 'flowers, bud vase, vase', is: 'flowers', size: [6, 6, 15], kg: 0.15, desc: 'A little bud vase of snowdrops on the table nearest the piano, the first of the year, picked somewhere along the line this morning.', smell: 'cold green, and almost nothing', },
          dining_windows: { name: 'dining car windows', also: 'windows, window, big windows', is: 'window', many: true, desc: [{ if: 'finale', say: 'Big windows full of the sea, going from gray to silver.' }, 'Big dining-car windows, each with its little brass lamp reflected in it.'] },
          menu: { name: 'menu', also: 'bill of fare, menu card, aurelia line', cls: 'Readable', of: 'card', size: [15, 22, 0.1], kg: 0.01, desc: 'A printed menu with a black border, the Company sun at the top.', text: 'THE AURELIA — THE LAST DINNER. Consommé. Trout of the Tallow River, brown butter. Saddle of Mountain Lamb, red-currant jelly. The Aurelia Pudding. Coffee. — Steward: Casimir.' },
          dining_carpet: { name: 'red carpet', also: 'carpet, rug, aisle', is: 'rug', size: [100, 2000, 1], kg: 50, desc: 'A red Turkey carpet down the aisle, worn pink where forty years of waiters have walked the same line between the tables.' },
          camp_bed: { name: 'camp bed', also: 'bed, cot, folding bed', cls: 'Fixture', of: 'canvas', size: [180, 10, 70], kg: 9, desc: 'A canvas camp bed folded flat against the end wall, where a night waiter sleeps on an ordinary run. Nobody will use it tonight.', fixedText: 'It is strapped to the wall.' },
          service_bell: { name: 'service bell', also: 'bell, push bell, desk bell', cls: 'Fixture', of: 'brass', size: [8, 8, 6], kg: 0.3, desc: 'A little brass push bell on the steward’s stand, for summoning a waiter who is already on his way.', verbs: { ring: 'Ting. Somewhere down the car a waiter straightens his jacket.', push: 'Ting. Somewhere down the car a waiter straightens his jacket.' } },
          sea_view: { name: 'sea', also: 'the sea, view, ocean', cls: 'View', of: 'water', far: true, desc: [{ if: 'finale', say: 'The sea, outside every window on the left, gone from gray to silver while nobody was looking.' }, 'No sea yet. Only the black glass and the lamps reflected in it, and somewhere beyond the mountains, the morning.'] },
          gong_beater: { name: 'chamois beater', also: 'beater, striker, mallet', cls: 'Fixture', of: 'leather', size: [3, 3, 25], kg: 0.1, desc: 'The little chamois-headed beater that hangs on a cord beside the steward’s stand.', fixedText: 'It is tied to the gong stand by a cord, so nobody can run off with it.' }
        }
      },
      mail_van: {
        terrain: { like: 'carriage', windows: true },
        listen: 'the van’s boards drumming, mail sacks creaking on their hooks, and the wheels very loud with nobody to soak them up',
        smell: 'canvas, sealing wax, cold iron and envelopes',
        things: {
          pigeonholes: { name: 'pigeonholes', also: 'pigeon holes, sorting frame, cubbyholes', cls: 'Fixture', of: 'pine', size: [200, 30, 150], kg: 60, many: true, desc: 'A wall of pine pigeonholes labeled in faded stencil with every town on the line and a few that have not been on it for years.', found: { text: 'You run a hand along the pigeonholes. In one marked with a halt that closed in the war, a picture postcard lies forgotten.', reveals: 'postcard', again: 'Empty pigeonholes, and dust in the corners.' } },
          postcard: { name: 'picture postcard', also: 'postcard, card', cls: 'Readable', of: 'card', size: [14, 9, 0.1], kg: 0.004, hidden: true, desc: 'A colored postcard of Seaholm harbor, all blue water and red sails, never written on and never posted.', text: 'On the back, nothing at all: no stamp, no address, no message. Somebody meant to, and never did.' },
          mail_sacks: { name: 'mail sacks', also: 'sacks, sack, mailbags, bags of mail, gull halt sack, gull halt', cls: 'Fixture', of: 'canvas', size: [50, 30, 80], kg: 10, many: true, desc: 'Canvas mail sacks hung on iron hooks along the wall, tagged for Tallow, Fellgate, Gull Halt and Seaholm and sealed at the neck with lead.', fixedText: 'They are sealed, and they are the mail. You leave them on their hooks.' },
          sack_hooks: { name: 'iron hooks', also: 'hooks, hook, sack hooks', is: 'peg', of: 'iron', many: true, desc: 'Big iron hooks along the van wall, for hanging the mail sacks so they do not slide about.' },
          sorting_table: { name: 'sorting table', also: 'table, sorting bench', is: 'table', of: 'pine', size: [180, 60, 90], kg: 35, desc: 'A long pine sorting table with a raised lip round the edge to stop letters sliding off on the curves.', under: 'Under the sorting table: a ball of string gone astray once, now back where it belongs, and nothing else.' },
          stamp_float: { name: 'stamp tin', also: 'coins, coin, float, cash tin, stamps, postage', cls: 'Fixture', of: 'tin', size: [15, 10, 5], kg: 0.4, desc: 'A small tin chained to the sorting table: the postage float, a sheet of stamps and a few coins for change, all counted and written up on the lid in pencil.', fixedText: 'It is chained to the table, and it is the Post Office’s, which is worse than the Company’s.' },
          twine: { name: 'ball of twine', also: 'twine, string, ball of string', is: 'string', desc: 'A ball of hairy brown twine for tying bundles of letters, with an end hanging down from the table like a tail.' },
          side_door: { name: 'side door', also: 'sliding door, wide door, van door', cls: 'Door', of: 'wood', size: [180, 8, 200], kg: 120, desc: 'A wide sliding door in the van side, for loading the mail straight off the platform. It runs on a rail and booms when it shuts.' },
          high_windows: { name: 'high windows', also: 'windows, window, slits', is: 'window', many: true, desc: 'A few small windows high up under the roof, barred, for light and not for looking out of. There are almost none.' },
          postmark: { name: 'postmark stamper', also: 'stamper, hand stamp, postmark, ink pad', cls: 'Tool', of: 'wood', size: [5, 5, 10], kg: 0.2, gives: 'write', desc: 'A wooden-handled hand stamp for postmarking, and its ink pad in a tin. The date wheels are set to nobody’s date; they have not been used tonight.', verbs: { use: 'You thump the stamper on your hand. A smudged black ring with AURELIA L.P.O. round its edge. It will wear off by Seaholm, more or less.' } }
        }
      },
      sleeper_c: {
        terrain: 'carriage',
        listen: [{ if: 'ch>=3', say: 'doors opening and closing, low voices, and the sleet against the corridor windows' }, 'the wheels, the corridor lamps buzzing, and Greta’s kettle somewhere at the end'],
        smell: 'carpet, starch and tea',
        things: {
          green_carpet: { name: 'green carpet', also: 'carpet, runner', is: 'rug', size: [80, 2000, 1], kg: 40, desc: 'Green carpet down the corridor, the same as every sleeping car on the Aurelia.', under: 'You lift a corner of the carpet. Boards, dust, and a lost straight pin.' },
          brass_rails: { name: 'brass rails', also: 'rails, rail', is: 'railing', of: 'brass', size: [2000, 4, 4], kg: 30, many: true, desc: 'Brass rails under the windows, smooth from hands.' },
          corridor_windows: { name: 'corridor windows', also: 'windows, window', is: 'window', many: true, desc: 'Black corridor windows with the sleet streaking across them.' },
          smoke_vent: { name: 'smoke vent', also: 'vent, ventilator, smoke, roof vent', cls: 'Fixture', of: 'brass', size: [20, 20, 10], kg: 1.5, desc: 'A brass ventilator in the ceiling, meant to let forty years of cigar smoke out. It let most of it into the paintwork instead.' },
          berth_doors: { name: 'compartment doors', also: 'doors, berth doors', is: 'door', many: true, desc: [{ if: 'ch>=3', say: 'Doors C1 to C8, most of them standing open now, faces in some of them.' }, 'Doors C1 to C8, polished, every one shut.'] },
          tip_seats: { name: 'tip-up seats', also: 'seats, folding seats, corridor seats', is: 'bench', of: 'velvet', size: [40, 30, 45], kg: 6, many: true, take: false, desc: 'Little velvet seats that fold down from the corridor wall, for passengers who want to watch the dark go by without disturbing anyone.', fixedText: 'They are hinged to the wall.', behind: { text: 'Folded up behind one of the seats, somebody has tucked half a newspaper, its crossword started in pencil and abandoned at nine across.', reveals: 'crossword', again: 'Nothing else behind the seats.' } },
          crossword: { name: 'crossword', also: 'half a newspaper, crossword puzzle, puzzle', is: 'newspaper', hidden: true, desc: 'Half a folded newspaper, the crossword begun in a confident pencil and given up at nine across.', text: 'Nine across: “It goes on at night and stops at dawn (5).” Somebody has tried LAMPS and SLEEP and crossed them both out.', puzzle: 'crossword', puzzleText: 'You borrow the stub of pencil tucked into the fold, and start at nine across.', doneText: 'The crossword is finished now: a confident pencil, and then yours. Nine across: TRAIN.' },
          gratuity_box: { name: 'gratuity box', also: 'tip box, coin box, coin, coins, slot', cls: 'Fixture', of: 'tin', size: [12, 8, 15], kg: 0.6, verbs: { open: 'It is locked, and the key is Greta’s, and Greta has never once opened it in front of anyone.', shake: 'It chinks, about half full.' }, desc: 'A small tin box on the wall by the pantry end, with a slot for a coin and GRATUITIES painted on it in gold. It sounds, when the train lurches, about half full.', fixedText: 'It is screwed to the wall by the pantry door.' },
          corridor_lamps: { name: 'corridor lamps', also: 'wall lamps, sconces', cls: 'Light', of: 'brass', size: [12, 12, 20], kg: 1, many: true, lit: true, take: false, desc: [{ if: 'ch>=3', say: 'The corridor lamps turned up full, the way nobody ever wants them at three in the morning.' }, 'Little brass corridor lamps with frosted tulip shades, turned low.'], fixedText: 'They are wired to the wall.' }
        }
      },
      c7: {
        terrain: 'carriage',
        listen: 'sleet blowing in at the open window and spattering on the carpet, and the train standing very still',
        smell: 'wet air, cold soot and clean sheets',
        things: {
          lower_bed: { name: 'bed', also: 'lower bed, sheet, folded sheet, triangle', is: 'bed', size: [190, 70, 55], kg: 40, take: false, desc: 'The bed has not been slept in. The sheet is still folded back in Greta’s neat triangle, and the pillow is smooth as a plate.' },
          c7_pillow: { name: 'pillow', also: 'pillows', cls: 'Prop', of: 'linen', size: [50, 30, 12], kg: 0.6, take: false, desc: 'A smooth pillow with no dent in it. Nobody’s head has been here tonight.', fixedText: 'You leave it as it lies; somebody may need to see it so.', under: 'You lift the pillow. Nothing under it but the sheet, still crisp from the laundry.' },
          coat_hook: { name: 'coat hook', also: 'hook, empty hook', is: 'peg', of: 'brass', desc: 'A brass coat hook on the back of the door, with no coat on it.' },
          luggage_rack: { name: 'luggage rack', also: 'rack, case rack, net rack', cls: 'Fixture', of: 'brass', size: [90, 30, 10], kg: 5, desc: 'A brass and netting luggage rack over the window. No case in it. The netting still sags a little where something heavy sat.' },
          window_strap: { name: 'window strap', also: 'strap, leather strap', cls: 'Fixture', of: 'leather', size: [4, 1, 60], kg: 0.2, desc: 'The broad leather strap that raises and lowers the window, hanging loose and dark with wet.' },
          wet_carpet: { name: 'wet carpet', also: 'carpet, floor carpet', is: 'rug', size: [120, 180, 1], kg: 8, desc: 'The carpet under the window is soaked dark, with a little drift of sleet melting on it.', under: 'You turn back the wet edge of the carpet. The boards underneath are dry. Nothing else.' },
          washbasin: { name: 'folding washbasin', also: 'washbasin, basin', is: 'sink', desc: 'The washbasin is folded up into the wall, dry. The soap is still in its paper.' }
        }
      },
      c2: {
        terrain: { like: 'bedroom', floor: 'wood', walls: 'oak', over: 'wood' },
        listen: 'sleet on the window, the wheels close under the floor, and Greta’s kettle beginning to sing next door',
        smell: 'clean linen, varnish and lavender soap',
        things: {
          narrow_bed: { name: 'narrow bed', also: 'bed, berth, bunk', is: 'bunk', desc: 'A narrow bed made up as tight as a drum, the sheet turned back a hand’s width, a Company blanket folded at the foot.' },
          pillow: { name: 'pillow', also: 'pillows', cls: 'Prop', of: 'linen', size: [50, 30, 12], kg: 0.6, desc: 'A starched pillow[[thank_card| with the thank-you card propped against it]].', under: { text: 'You lift the pillow. Underneath, a square of chocolate in gold paper with the Company sun on it.', reveals: 'chocolate', again: 'Only sheet under there now.' } },
          chocolate: { forms: 'unwrapped', name: 'chocolate', also: 'chocolate square, gold paper, sweet', cls: 'Food', of: 'sugar', size: [4, 4, 1], kg: 0.01, hidden: true, desc: 'A square of plain chocolate wrapped in gold paper, stamped with the Aurelia’s little sun.', taste: 'dark chocolate, slightly bloomed, and very good', verbs: { eat: { text: 'You eat half the square and fold the gold paper round the rest. Dark chocolate, slightly bloomed, and very good.', again: 'The other half is for the small hours. You are being strong.' } } },
          thank_card: { name: 'pillow card', also: 'card, thank-you card, aurelia line card', cls: 'Readable', of: 'card', size: [10, 7, 0.1], kg: 0.005, desc: 'A small printed card left on the pillow.', text: 'THE AURELIA LINE THANKS YOU FOR FORTY-ONE YEARS OF CUSTOM.' },
          washbasin: { name: 'folding washbasin', also: 'washbasin, basin, sink', is: 'sink', desc: 'A washbasin that folds up into the wall, with a nickel tap and a tiny cake of lavender soap.', verbs: { open: 'You fold the basin down. It locks with a click. You fold it up again.', close: 'You fold the basin up into the wall. It disappears with a click.' } },
          coat_hook: { name: 'coat hook', also: 'hook', is: 'peg', of: 'brass', desc: 'A brass coat hook on the door.' },
          berth_window: { name: 'berth window', also: 'window, blind', is: 'window', desc: 'A window with its blind half down, sleet ticking on the black half.', opens: 'You let the window down an inch. Sleet comes in at once, delighted, and you put it up again.' },
          water_carafe: { name: 'water carafe', also: 'carafe, water, glass of water, water jug', cls: 'Drink', of: 'water', size: [10, 10, 22], kg: 0.9, endless: true, desc: 'A water carafe in a brass holder, a tumbler upside down on its neck.', taste: 'cold water, tasting faintly of the tank it came from' },
          reading_lamp: { name: 'berth lamp', also: 'reading lamp, bed lamp', is: 'lamp', size: [10, 10, 18], kg: 0.6, lit: true, take: false, desc: 'A small reading lamp over the bed, under a pleated shade.', fixedText: 'It is wired to the wall.' }
        }
      },
      pantry: {
        terrain: { like: 'kitchen', floor: 'wood', walls: 'wood', over: 'wood', windows: false },
        owner: 'greta',
        listen: 'the kettle on the spirit stove, ticking toward the boil, and the bell indicator’s little flags trembling in their windows',
        smell: 'tea, starch and methylated spirit',
        things: {
          spirit_stove: { name: 'spirit stove', also: 'stove, spirit lamp, burner', is: 'stove', of: 'brass', size: [20, 20, 15], kg: 1.5, desc: 'A little brass spirit stove with a blue flame you can hardly see, and Greta’s kettle on it.', smell: 'methylated spirit and hot brass' },
          kettle: { name: 'kettle', also: 'tea kettle', is: 'kettle', owner: 'greta', take: false, desc: 'A dented copper kettle on the spirit stove, never quite off the boil. Greta tells everyone to mind it, and everyone does.', fixedText: 'Greta’s kettle stays on Greta’s stove. Everyone on the train knows that.', sound: 'It ticks and mutters, working itself up to a song.' },
          cups: { name: 'shelf of cups', also: 'cups, teacups, cup, shelf, saucers', is: 'cup', many: true, take: false, desc: 'A shelf of white Company cups and saucers, each hung on its own hook by the handle so it will not jump off on the curves.', fixedText: 'They are hung on their hooks, sixteen of them, one for every door in cars C and D.' },
          folded_sheets: { name: 'folded sheets', also: 'sheets, linen, pile of sheets', cls: 'Prop', of: 'linen', size: [40, 30, 25], kg: 4, owner: 'greta', many: true, desc: 'A pile of folded sheets, starched, ironed, and squared off like a stack of letters.', smell: 'starch, hot iron and a cupboard', verbs: { fold: 'You refold the top sheet.[[greta| Greta takes it out of your hands without a word and refolds it properly.| Greta would have done it better, and will, when she sees it.]]' } },
          tea_caddy: { name: 'tea caddy', also: 'caddy, tea tin', is: 'tin', owner: 'greta', desc: 'A black tin caddy with a dragon on the lid, half full of strong black tea.', smell: 'tea, dry and smoky', behind: { text: 'You move the caddy. Propped against the wall behind it is a small photograph in a card mount.', reveals: 'greta_photo', again: 'Nothing else behind the caddy.' } },
          greta_photo: { name: 'small photograph', also: 'photograph, photo, picture, young man', is: 'photograph', owner: 'greta', dear: true, hidden: true, desc: 'A small brown photograph of a young man in a ganger’s jacket, leaning on a shovel beside a length of new track, very pleased with it.', back: 'On the back, in pencil: Josef, the Fellgate cutting, 1903.' },
          cup_of_tea: { name: 'cup of tea', also: 'tea, cuppa', is: 'tea', owner: 'greta', desc: 'A cup of tea Greta has poured and forgotten, still hot, very strong.', taste: 'tea, stewed and strong, with a great deal of sugar in it' },
          linen_cupboard: { name: 'linen cupboard', also: 'cupboard, shelves', cls: 'Cabinet', of: 'pine', size: [60, 40, 120], kg: 30, lid: true, desc: 'A tall pine linen cupboard, the pantry’s only furniture besides Greta, full of blankets folded with the edges all one way.', smell: 'starch, and lavender bags' },
          pantry_door: { name: 'pantry door', also: 'door', cls: 'Door', of: 'wood', size: [70, 5, 195], kg: 30, desc: 'A narrow door into the corridor, hooked open so Greta can hear the bells.' },
          serving_hatch: { name: 'serving hatch', also: 'hatch, window, little window', cls: 'Fixture', of: 'wood', size: [40, 5, 30], kg: 3, desc: 'A little sliding window in the pantry wall, for passing a tray through to the corridor without opening the door. It sticks.', verbs: { open: 'You slide the hatch open. The corridor looks in at you. You slide it shut.', close: 'It is already shut, more or less.' } },
          matches: { name: 'box of matches', also: 'matches, matchbox, match', is: 'matches', desc: 'A box of matches for the spirit stove, with a picture of a ship on it.' },
          sugar_bowl: { fill: 'lump sugar', name: 'sugar bowl', also: 'sugar, sugar lumps, bowl', is: 'bowl', of: 'porcelain', size: [10, 10, 7], kg: 0.3, owner: 'greta', desc: 'A sugar bowl of lump sugar with a pair of tongs hung on the side.', verbs: { eat: 'You take a lump of sugar, the way children do.[[greta| Greta sees, and says nothing, and moves the bowl out of your reach.| Nobody sees. It is very good sugar.]]' } }
        }
      },
      day_coach: {
        terrain: 'carriage',
        listen: 'the farmer snoring, the wheels under the plush, and someone at the far end trying to fold a newspaper',
        smell: 'apples, wet wool, plush and pipe smoke',
        things: {
          plush_seats: { name: 'plush seats', also: 'seats, seat, pairs of seats, plush', is: 'bench', of: 'velvet', size: [100, 50, 45], kg: 30, many: true, desc: 'Plush seats in pairs, worn shiny on the arms and faded to the color of old raspberries where the sun gets in.', found: { text: 'You search down the side of a seat and come up with a folded drawing in wax crayon.', reveals: 'drawing', again: 'Nothing else down the seats but crumbs and a hatpin.' } },
          drawing: { name: 'crayon drawing', also: 'drawing, picture, crayon picture', cls: 'Picture', of: 'paper', size: [20, 15, 0.1], kg: 0.005, hidden: true, desc: 'A drawing in wax crayon of a sea so blue it is nearly black, with a large yellow sun and a train going along the top of it.', back: 'On the back, in capitals: BY BERTIL, CLASS 3. THIS IS THE SEA. I HAVE NOT SEEN IT.' },
          seat_coats: { name: 'coats over seat backs', also: 'coats, overcoats, passengers’ coats', cls: 'Fixture', of: 'wool', size: [60, 12, 100], kg: 1.8, many: true, desc: 'A few coats hung over the seat backs, damp at the shoulders, their owners asleep inside the coats they kept.', fixedText: 'They belong to people asleep a seat or two away. You leave them be.' },
          farmer: { name: 'sleeping farmer', also: 'farmer, sleeper, snoring man, old farmer', cls: 'Fixture', of: 'wool', size: [60, 50, 120], kg: 85, desc: 'A farmer asleep across two seats with his hat over his face and his boots crossed, snoring in the same rhythm as the wheels. He has been doing it since Corvane.', sound: 'He snores in four-four time, and when the train goes over the points he does a little fill on the drums.', smell: 'sheep, wet tweed and pipe tobacco', fixedText: 'He is a whole farmer. You leave him where he is.', verbs: { shake: 'You shake his shoulder. He says, clearly, “Not the ewes, Martha,” and goes on snoring.', hug: 'You think better of it. He is a farmer, and asleep, and has not been introduced.', push: 'You give his shoulder a nudge. He shifts, sighs, and settles a little lower.', kick: 'You think about it, and about the size of his boots, and decide against.' } },
          apple_basket: { name: 'basket of apples', also: 'basket, apple basket', is: 'basket', desc: 'A wicker basket on the floor by the farmer’s feet, [[apples|piled with small red apples and smelling|smelling]] of a loft in October.', smell: 'apples, and a loft in October' },
          apples: { name: 'red apples', also: 'apples, apple', is: 'apple', of: 'fruit', many: true, in: 'apple_basket', kg: 0.4, desc: 'Small hard red apples, a little wrinkled from the winter, still sweet.', taste: 'sweet and sharp, and a little wrinkled', verbs: { eat: 'You eat one of the apples down to the core. Sweet, sharp and a little wrinkled. There are plenty more in the basket.' } },
          sign: { name: 'hand-lettered sign', also: 'sign, lettering, notice', cls: 'Readable', of: 'card', size: [60, 1, 20], kg: 0.3, take: false, desc: 'A sign over the door, hand-lettered on card in a careful, wavering hand and pinned up with drawing pins.', text: 'AURELIA, 1894 TO THE LAST FRIDAY.', fixedText: 'Somebody pinned it there with love and four drawing pins. It stays.' },
          coach_windows: { name: 'coach windows', also: 'windows, window', is: 'window', many: true, desc: 'Long windows, steamed at the edges from all the breathing.' },
          coach_door: { name: 'end door', also: 'door, coach door', cls: 'Door', of: 'wood', size: [75, 5, 195], kg: 35, desc: 'The door at the end of the coach, under the hand-lettered sign, with a brass handle worn bright.' },
          luggage_racks: { name: 'luggage racks', also: 'racks, rack, nets', cls: 'Fixture', of: 'brass', size: [300, 30, 10], kg: 15, many: true, desc: 'Brass and netting racks over the seats, sagging with cases, parcels and one goose in a basket that has decided to say nothing.' }
        }
      },
      lounge: {
        terrain: { like: 'carriage', walls: 'oak' },
        listen: 'pages turning, an armchair creaking, the sleet against the big windows',
        smell: 'velvet, newsprint and violet cachous',
        things: {
          velvet_armchairs: { name: 'rose armchairs', also: 'armchairs, armchair, chair, chairs, velvet armchairs', is: 'armchair', of: 'velvet', many: true, desc: 'Armchairs in faded rose velvet, deep enough to lose a small person in. One of them faces forward with great firmness.', found: { text: 'You run your hand down the side of the armchair that faces forward and find a gray kid glove, a lady’s, very small.', reveals: 'kid_glove', again: 'Only crumbs and a lost hairpin down there now.' } },
          kid_glove: { name: 'gray kid glove', also: 'glove, kid glove, lady’s glove', cls: 'Wearable', of: 'leather', size: [8, 2, 20], kg: 0.02, owner: 'ruth', hidden: true, desc: 'A small gray kid glove with three pearl buttons at the wrist, a lady’s, and an old one, beautifully mended.' },
          writing_table: { name: 'writing table', also: 'table, writing desk', is: 'table', of: 'oak', size: [90, 50, 75], kg: 22, desc: 'A small writing table with a brass gallery round its top, [[notepaper|Company notepaper in a rack|an empty notepaper rack]], and an inkstand screwed down against the curves.' },
          notepaper: { name: 'company notepaper', also: 'notepaper, writing paper, letter paper', is: 'paper', many: true, desc: 'Cream notepaper headed THE AURELIA — ON BOARD, with the little sun. Take what you like; after tonight it is only paper.', text: 'THE AURELIA — ON BOARD. And under it, nothing yet.' },
          reading_glass: { name: 'reading glass', also: 'magnifying glass, magnifier, lens, glass', is: 'magnifying glass', desc: 'A big round reading glass with a horn handle, left on the writing table for passengers who cannot read the small print in timetables. Which is everyone.' },
          newspaper_rack: { name: 'newspaper rack', also: 'rack, paper rack', cls: 'Fixture', of: 'oak', size: [50, 15, 60], kg: 6, desc: '[[newspapers|A rack of newspapers on poles, every one with the Aurelia on the front.|A rack of empty newspaper poles.]]' },
          newspapers: { name: 'newspapers', also: 'newspaper, papers, the news, end of the line, line', is: 'newspaper', many: true, desc: 'Today’s papers, all of them reporting the end of the line, and most of them with the same photograph of the Aurelia steaming over the Tallow viaduct in 1911.', text: 'THE AURELIA’S LAST NIGHT. FORTY-ONE YEARS OVER THE GRAY MOUNTAINS. “A ROAD BY SPRING,” SAYS THE MINISTER. And lower down, smaller: Company pensions to be settled at Seaholm, directors say.' },
          lounge_windows: { name: 'big windows', also: 'windows, window, reflection', is: 'window', many: true, desc: 'Big windows that show nothing tonight but your own reflection, and the sleet coming through it.' },
          lounge_gangway: { name: 'rear gangway door', also: 'gangway door, rear door', cls: 'Door', of: 'wood', size: [80, 6, 200], kg: 40, desc: [{ if: 'solved:nightlock', say: 'The gangway door at the rear end of the lounge, open onto the guard’s van.' }, 'The gangway door at the rear end of the lounge, into the guard’s van. Padlocked from the far side.'] },
          ashtray: { name: 'ashtray', also: 'ash tray', is: 'ashtray', of: 'brass', desc: 'A heavy brass ashtray on a weighted leather strap over the chair arm, so it rides the curves without spilling. It is clean.' }
        }
      },
      guard_van: {
        terrain: 'carriage',
        owner: 'moritz',
        listen: 'the brake gear clanking under the floor, the wind at the lookout, and the slip coach’s buffers nudging the van',
        smell: 'paraffin, cold tea and a hot stove',
        things: {
          high_stool: { name: 'high stool', also: 'stool, guard’s stool', is: 'stool', size: [35, 35, 75], kg: 4, take: false, desc: 'A tall wooden stool by the side lookout, its top polished by one guard after another. Moritz sits on it like a boy on a wall.', fixedText: 'It is bolted to the floor by the lookout.' },
          brake_wheel: { name: 'brake wheel', also: 'wheel, hand brake, brake', cls: 'Fixture', of: 'iron', size: [70, 10, 70], kg: 60, desc: 'An iron brake wheel as big as a cartwheel, on a column in the middle of the van, for screwing the brakes on by hand.', verbs: { turn: { text: 'You take hold of the brake wheel.[[moritz| Moritz says, very loudly, “Not at forty miles an hour!”, and you let go.| Then you think about forty miles an hour, and what a brake does to it, and you let go.]]', att: 'moritz:-3' }, push: 'It does not push. It turns, and you are not going to turn it.', pull: 'It does not pull. It turns, and you are not going to turn it.' } },
          guard_desk: { name: 'guard’s desk', also: 'desk, writing flap', is: 'desk', size: [80, 45, 80], kg: 25, desc: 'A sloping desk under a hooded lamp, with the guard’s journal and the slip log on it, side by side, as if they were not on speaking terms.' },
          flags: { name: 'red and green flags', also: 'flags, flag, red flag, green flag, flag rack, rack', cls: 'Prop', of: 'cloth', size: [45, 3, 3], kg: 0.3, many: true, owner: 'moritz', desc: 'A red flag and a green flag rolled on their sticks in a rack by the door, for by day. At night it is lamps.', pics: { wave: 'open_green' }, fx: { wave: 'flag' }, verbs: { wave: 'You unroll the green flag and wave it. Moritz goes pale. Nobody starts a train but the guard.' } },
          thermometer: { name: 'van thermometer', also: 'thermometer', is: 'thermometer', desc: 'A thermometer on a little brass plate by the door, so the guard can write the van’s temperature in his journal every hour, as the rule says.' },
          van_stove: { name: 'van stove', also: 'stove, pot stove, guard’s stove', is: 'stove', size: [40, 40, 70], kg: 80, desc: 'A small pot-bellied stove with a guard rail round it and a can of tea warming on top.' },
          ticket_punch: { name: 'ticket punch', also: 'punch, nippers', cls: 'Tool', of: 'steel', size: [3, 2, 14], kg: 0.15, owner: 'moritz', desc: 'A steel ticket punch with the Company sun cut in its jaws, so every hole it makes is a little sun.', verbs: { use: 'You squeeze the punch on nothing. It clicks, beautifully.', squeeze: 'You squeeze the punch on nothing. It clicks, beautifully.' } },
          lookout: { name: 'side lookout', also: 'ducket, lookout window, bay window', cls: 'Window', of: 'glass', size: [40, 30, 40], kg: 15, desc: 'The guard’s lookout: a little bay of glass that juts out from the van side, so the guard on his stool can see along the whole length of the train.' },
          fog_signals: { name: 'box of detonators', also: 'detonators, fog signals, tin, box, tin of detonators', cls: 'Container', of: 'tin', size: [15, 10, 6], kg: 0.8, holds: 0.5, lid: true, take: false, desc: 'A tin of fog signals, the little detonators a guard straps on the rail to warn a following train. The lid says HANDLE WITH CARE three times.', fixedText: 'You decide, on balance, to leave the tin of explosives where the guard put it.', verbs: { kick: 'You do not kick a tin of detonators. Not even a little.', throw: 'Absolutely not.', hit: 'Absolutely not.', shake: 'You lift it an inch and put it down again very gently.' } },
          coat_hook: { name: 'coat hook', also: 'hook, oilskin cape, cape', is: 'peg', of: 'iron', desc: 'An iron hook by the door with Moritz’s oilskin cape on it, still shedding sleet onto the floor.' },
          drying_line: { name: 'drying line', also: 'line, string line, gloves, woolen gloves', cls: 'Fixture', of: 'cotton', size: [150, 1, 1], kg: 0.1, owner: 'moritz', desc: 'A line strung above the stove with a pair of woolen gloves pegged on it, steaming gently.' },
          pinned_postcard: { name: 'pinned postcard', also: 'postcard, ashby road, ashby road postcard', cls: 'Picture', of: 'card', size: [14, 9, 0.1], kg: 0.004, owner: 'moritz', take: false, desc: 'A postcard of Ashby Road station in summer, all hanging baskets, pinned over the guard’s desk.', back: 'On the back: Thinking of you, see you Tuesday. A.', fixedText: 'It is pinned up where Moritz can see it from his stool.' },
          rule_book: { name: 'rule book', also: 'rules, company rules, book of rules, rulebook', cls: 'Readable', of: 'paper', size: [10, 15, 2], kg: 0.25, owner: 'moritz', desc: 'A fat little Company rule book, its corners rounded with handling, a pencil tucked in its spine.', text: 'You open it at random. Rule 141: The guard shall record the temperature of his van every hour. Rule 142: The guard shall not whistle while on duty, except with his whistle. Someone has underlined both.' },
          chess_set: { name: 'pocket chess set', also: 'chess set, chess, set, chessmen', cls: 'Prop', of: 'wood', size: [12, 12, 2], kg: 0.15, owner: 'moritz', desc: 'A folding pocket chess set with peg-in pieces, a game halfway through. Moritz plays against himself on the long grades and has been losing for an hour.', verbs: { play: 'You move a white knight. Somewhere, Moritz will be pleased; he has been stuck on that one since Corvane.' } },
          communication_bell: { name: 'communication bell', also: 'bell, alarm bell, cord bell', cls: 'Fixture', of: 'brass', size: [12, 8, 12], kg: 1, desc: 'A brass bell on the van wall, wired to the communication cord that runs the length of the train. If a passenger pulls the cord, this is what rings.', verbs: { ring: 'It only rings when the cord is pulled, and pulling the cord stops the train. You leave it be.' } },
          rear_rails: { name: 'rails behind', also: 'rails, track, the track', cls: 'View', of: 'steel', size: [150, 1000, 20], kg: 9999, desc: [{ if: 'slipped', say: 'The rails, through the rear glass, running away behind the train into the dark, shining wherever the tail lamp touches them.' }, 'Under the van floor, the rails sing. You can feel them through your boots more than see them.'] },
          spare_plates: { name: 'spare plates', also: 'plates, enamel plates, long tray', cls: 'Fixture', of: 'ceramic', size: [60, 25, 8], kg: 4, desc: [{ if: 'solved:locker', say: 'The long tray of spare enamel plates in the open stores locker, each in its slot. To go through them properly, you would go through the locker.' }, 'Whatever spare plates the van carries are shut in the stores locker.'], fixedText: 'They belong in the stores locker.' },
          mouth_organ: { name: 'mouth organ', also: 'harmonica, mouth harp', cls: 'Instrument', of: 'tin', size: [10, 3, 2], kg: 0.08, owner: 'moritz', hidden: true, desc: 'A little mouth organ with GLORIA on its cover plate, polished at the mouth end.', play: 'You blow a chord on it. It is a cheerful chord, and the van seems to like it.' }
        }
      },
      slip_coach: {
        terrain: 'carriage',
        listen: 'nothing at all but the wheels, and your own breathing, very loud',
        smell: 'starched sheets, cold radiators and floor polish',
        things: {
          green_carpet: { name: 'green carpet', also: 'carpet, runner', is: 'rug', size: [80, 2000, 1], kg: 40, desc: 'Green carpet down a dark corridor, brushed so clean it looks unwalked.' },
          brass_rails: { name: 'brass rails', also: 'rails, rail, brass', is: 'railing', of: 'brass', size: [2000, 4, 4], kg: 30, many: true, desc: 'The same brass rails as car C, cold to the touch: nobody has warmed them tonight.' },
          drawn_blinds: { name: 'drawn blinds', also: 'blinds, blind, windows, window', is: 'curtain', many: true, desc: 'Every blind in the coach is drawn down, so the corridor is a long green box with the lamps turned low.' },
          smoke_vent: { name: 'smoke vent', also: 'vent, ventilator, smoke, roof vent', cls: 'Fixture', of: 'brass', size: [20, 20, 10], kg: 1.5, desc: 'A brass ventilator in the ceiling, meant to let forty years of cigar smoke out. It let most of it into the paintwork instead.' },
          berth_doors: { name: 'compartment doors', also: 'doors, berth doors', is: 'door', many: true, desc: 'Doors D1 to D8, all shut, all polished, every one with a bed made up behind it for nobody.' },
          made_beds: { name: 'made-up beds', also: 'beds, berths, bunks', is: 'bunk', many: true, take: false, desc: 'Through the one door that stands ajar, a berth made up as crisp as any in car C, the sheet turned back, the pillow plumped. Greta makes every bed, even here.' },
          slip_wire: { name: 'slip wire', also: 'wire, cable', cls: 'Fixture', of: 'wire', size: [1, 1, 400], kg: 1, desc: 'A taut wire running forward from the slip hook, through a fairlead, to the lever in the guard’s van.', fixedText: 'It is part of the slip gear, and pulled tight.' },
          dim_lamps: { name: 'turned-down lamps', also: 'lamps, corridor lamps, sconces', cls: 'Light', of: 'brass', size: [12, 12, 20], kg: 1, many: true, lit: true, take: false, desc: 'The corridor lamps turned down to blue beads of light.', fixedText: 'They are wired to the wall.' }
        }
      },
      tallow_water: {
        terrain: 'yard',
        listen: 'sleet hissing on the hot boiler, water thundering into the tender, and the engine breathing',
        smell: 'hot oil, wet cinders, steam and coal smoke',
        things: {
          water_column: { name: 'water column', also: 'column, standpipe, water crane, arm', cls: 'Fixture', of: 'iron', size: [60, 60, 400], kg: 900, desc: 'A tall iron water column, its arm swung out over the tender, frost furred on the north side of it and the south side running wet.', verbs: { climb: 'There are rungs, but they are glazed with ice[[arvid|, and Arvid is watching]]. You stay on the ground.', turn: 'The valve wheel is at the foot of the column, and the fireman’s business. You leave it.' } },
          leather_hose: { name: 'leather hose', also: 'hose, bag, leather bag', cls: 'Fixture', of: 'leather', size: [30, 30, 250], kg: 25, desc: 'The fat leather hose hanging from the column’s arm into the tender’s tank, stiff with cold, dripping at every seam.', sound: 'Water roaring down it into the tank, a drum filling.' },
          fire_devil: { name: 'fire devil', also: 'devil, frost stove, brazier stove, fire basket', cls: 'Fire', of: 'iron', size: [40, 40, 60], kg: 20, desc: 'A little iron fire basket at the foot of the column, burning coal to keep the water from freezing in the pipe. Railwaymen call it a fire devil. It is the warmest thing for a hundred yards.', feel: 'blessed heat on your hands, and for a moment you are entirely happy' },
          hot_boiler: { name: 'hot boiler', also: 'boiler, engine, the engine, side of the engine', cls: 'View', of: 'steel', size: [300, 200, 300], kg: 9999, near: true, desc: 'The engine’s great green flank, so close you could touch it, the sleet landing on the boiler and going straight to steam.' },
          cab_window: { name: 'cab window', also: 'window, driver’s window, side window', cls: 'View', of: 'glass', size: [40, 5, 40], kg: 9999, near: true, desc: 'The little side window of the cab above you, where Arvid leans out to watch for signals, his face lit orange from below.' },
          puddle: { name: 'puddle', also: 'puddles, slush', cls: 'Substance', of: 'water', size: [150, 100, 3], kg: 40, desc: 'A wide gray puddle where the column always overflows, skinned with slush at the edges.', verbs: { kick: 'You kick the puddle. It goes everywhere, chiefly into your boot.' } },
          cinders: { name: 'cinders', also: 'ground, cinder path, ash', cls: 'Substance', of: 'ash', size: [300, 300, 5], kg: 500, desc: 'Wet black cinders underfoot, gritty and warm near the engine.' }
        }
      },
      tallow_siding: {
        terrain: 'tracks',
        listen: 'the yard engine panting, sleet on varnish, and someone’s lamp clinking as they walk',
        smell: 'wet varnish, cold iron and the yard engine’s smoke',
        things: {
          private_saloon: { name: 'varnished saloon', also: 'private saloon, varnish, saloon carriage, windows, saloon windows, curtained windows', cls: 'View', of: 'wood', size: [1800, 280, 400], kg: 9999, near: true, desc: [{ if: 'saloon_on', say: 'The private saloon is gone from the siding: coupled behind the tender now, its varnish shining in the platform lamps.' }, 'A private saloon, dark varnished teak with gilt lining, its windows curtained. Somebody keeps it very well. It looks like a cigar box that has been taught to travel.'] },
          main_line: { name: 'main line', also: 'line, running line', cls: 'View', of: 'steel', size: [150, 5000, 20], kg: 9999, near: true, desc: 'The main line beside the siding, its rails shining wet, running off into the dark.' },
          standing_water: { name: 'standing water', also: 'water, wet', cls: 'Substance', of: 'water', size: [200, 100, 3], kg: 30, desc: 'Sleet water standing between the ties in black pools.' },
          yard_engine: { name: 'yard engine', also: 'shunting engine, tank engine, shunter engine', cls: 'View', of: 'steel', size: [800, 260, 380], kg: 9999, near: true, desc: 'A small black tank engine with a stubby chimney, panting at the far end of the siding. Its driver leans out and smokes and waits to be told something.' },
          buffer_stop: { name: 'buffer stop', also: 'stop, stop block, end of the siding', cls: 'Fixture', of: 'wood', size: [300, 100, 120], kg: 2000, desc: 'A heavy timber buffer stop at the dead end of the siding, painted red once, now mostly gray.', found: { text: 'You poke about behind the buffer stop. Somebody has tucked an old long-spouted oil can in there, out of the weather.', reveals: 'oil_can', again: 'Only weeds behind the buffer stop now.' } },
          oil_can: { name: 'long-spouted oil can', also: 'oilcan, spouted can', cls: 'Tool', of: 'tin', size: [12, 12, 30], kg: 0.6, hidden: true, desc: 'A battered tin oil can with a long spout, a cork in the spout, an inch of oil sloshing in the bottom. Every yard in the world has one of these behind something.' },
          point_lever: { name: 'point lever', also: 'points, ground lever, switch lever', cls: 'Fixture', of: 'iron', size: [20, 60, 100], kg: 40, desc: 'An iron point lever at the siding’s mouth with a counterweight like a cannonball, padlocked in the box’s favor.', verbs: { pull: 'It is padlocked. Points are the signalman’s, not yours.', push: 'It is padlocked. Points are the signalman’s, not yours.' } },
          ties: { name: 'ties', also: 'sleepers, timbers, railroad ties', cls: 'Fixture', of: 'wood', size: [260, 25, 15], kg: 90, many: true, desc: 'Creosoted ties under the siding rails, slick with sleet, each one a little trap for an ankle in the dark.' },
          siding_ballast: { name: 'ballast', also: 'stones, gravel', cls: 'Substance', of: 'gravel', size: [300, 300, 30], kg: 900, desc: 'Sharp gray ballast between the ties, crunching underfoot.' }
        }
      },
      tallow_platform: {
        terrain: 'platform',
        listen: 'the platform lamps hissing, chestnuts popping, a porter’s barrow, and somewhere a train you can’t see sighing in the dark',
        smell: 'roasting chestnuts, wet coal smoke and gas',
        things: {
          glass_lamps: { name: 'glass lamps', also: 'lamps, gas lamps, platform lamps', cls: 'Light', of: 'glass', size: [30, 30, 50], kg: 4, many: true, lit: true, take: false, desc: 'Glass gas lamps on iron posts down the platform, hissing, every one with its own little blizzard going round it.', fixedText: 'They are on posts and full of gas.' },
          canopy: { name: 'canopy', also: 'roof, platform roof, iron canopy', cls: 'Fixture', of: 'iron', size: [3000, 800, 50], kg: 9999, desc: 'An iron canopy on fluted columns, its valance cut like lace, sleet ticking on its roof.' },
          platform_bench: { name: 'platform bench', also: 'bench, seat', is: 'bench', size: [180, 50, 45], kg: 50, desc: 'A long iron-and-slatted bench, wet, with TALLOW JUNCTION cast into each end.' },
          barrow: { name: 'porter’s barrow', also: 'barrow, trolley, luggage barrow', cls: 'Fixture', of: 'wood', size: [140, 60, 90], kg: 40, desc: 'A porter’s barrow with iron wheels, abandoned with three hat boxes on it, none of which seem to belong to anyone.', verbs: { push: 'You push the barrow a yard. A hat box falls off. You put it back.' } },
          main_lines: { name: 'lines', also: 'rails, tracks, mountain line, valley lines', cls: 'View', of: 'steel', size: [100, 5000, 20], kg: 9999, far: true, desc: 'Lines going off into the dark in four directions, shining where the lamps catch them. One of them climbs; that one is yours.' },
          refreshment_windows: { name: 'refreshment room windows', also: 'refreshment room, lit windows, steamy windows', cls: 'View', of: 'glass', near: true, size: [400, 10, 200], kg: 9999, desc: 'The refreshment room windows, gold and steamed, with silhouettes inside holding cups.' },
          roasting_pan: { name: 'roasting pan', also: 'pan, holed pan', cls: 'Fixture', of: 'iron', size: [40, 40, 8], kg: 3, desc: 'A black pan pierced with holes, chestnuts rattling and splitting in it over the coals.', fixedText: 'It is on the coals, and the chestnut seller is watching your hands.' },
          news_stand: { name: 'news stand', also: 'newspaper, newspapers, newsstand, bookstall', cls: 'Fixture', of: 'wood', size: [200, 80, 220], kg: 300, desc: 'A bookstall shuttered for the night, one last newspaper pegged to its board: THE AURELIA’S LAST NIGHT.' },
          chestnut_twist: { name: 'twist of chestnuts', also: 'twist, hot chestnuts, paper twist', cls: 'Food', of: 'fruit', size: [10, 10, 15], kg: 0.15, hidden: true, desc: 'A twist of newspaper full of hot chestnuts, split and smoking. The paper is tonight’s.', taste: 'hot, floury and sweet', smell: 'roasting chestnuts and newsprint', verbs: { eat: { text: 'You peel one and burn your fingers and eat it anyway. Hot, floury and sweet.', again: 'Another chestnut. You are going to smell of them all the way to Seaholm.' } } }
        }
      },
      tallow_rooms: {
        terrain: { like: 'room', floor: 'wood', walls: 'wood', over: 'plaster', windows: true },
        listen: 'cups on saucers, the urn rumbling, a dozen conversations all about the last train, and the telegraph clicking in its corner',
        smell: 'stewed tea, wet coats, coal smoke and currant buns',
        things: {
          counter: { name: 'long counter', also: 'counter, bar, marble counter', cls: 'Fixture', of: 'marble', size: [600, 60, 100], kg: 900, desc: 'A long marble counter, crumbs and saucers and rings of tea all the way along it, and a woman in a white apron behind it working like a stoker.' },
          tea_urn: { name: 'tea urn', also: 'urn, great urn, tea', cls: 'Drink', of: 'tea', size: [60, 60, 90], kg: 60, take: false, endless: true, desc: 'An urn the size of a boiler, polished nickel, with a tap that never stops. Tea comes out of it the color of a saddle.', taste: 'tea, very strong, very hot, and a little of the urn', fixedText: 'It weighs more than you and is full of boiling tea.' },
          buns: { name: 'currant buns', also: 'buns, bun, glass domes, domes, plates of buns', cls: 'Food', of: 'cake', size: [10, 10, 6], kg: 0.1, desc: 'Sticky currant buns heaped on plates under glass domes along the counter, glazed so shiny they look varnished.', taste: 'sugar, currants and soft yesterday bread', verbs: { eat: { text: 'You lift a dome, take a bun, and eat it in four bites. Sticky, sweet, with currants like little burned stars.', again: 'Another bun. Nobody is counting, or everybody is.' }, buy: 'You put a coin on the counter. The woman in the apron slides a bun across without looking up.' } },
          tables: { name: 'little tables', also: 'tables, table, marble tables', is: 'table', size: [70, 70, 75], kg: 20, many: true, desc: 'Little round marble tables, every one crowded with cups, elbows and people saying they remember the first Aurelia.' },
          chairs: { name: 'bentwood chairs', also: 'chairs, chair', is: 'chair', many: true, desc: 'Bentwood chairs, all taken, coats hung on their backs and dripping.' },
          forms_pad: { name: 'pad of forms', also: 'pad, forms, wire forms, blank forms', cls: 'Readable', of: 'paper', size: [15, 20, 1], kg: 0.1, take: false, desc: 'A pad of blank forms on a string beside the brass bars, for anyone who wants to send a wire.', text: 'POST OFFICE TELEGRAPHS, with lines for Handed In At, To and From, and a grid of ruled squares, one word to a square, at so much a square. Brevity is cheaper than wit.', fixedText: 'It is tied on with string.' },
          coat_stand: { name: 'coat stand', also: 'stand, hat stand, coat rack', cls: 'Fixture', of: 'wood', size: [50, 50, 190], kg: 12, desc: 'A coat stand by the door so overloaded with wet coats it looks like a bear in the rain.', found: { text: 'You go through the coats on the stand, quickly, the way one does not. In a pocket somebody has abandoned a paper twist of peppermints.', reveals: 'peppermints', again: 'Only damp coats on the stand now.' } },
          peppermints: { name: 'peppermints', also: 'mints, peppermint, twist of peppermints', cls: 'Food', of: 'sugar', size: [6, 6, 4], kg: 0.05, hidden: true, many: true, desc: 'White peppermints in a little twist of paper, slightly fluffy from a coat pocket.', taste: 'peppermint, strong enough to make your eyes water', verbs: { eat: { text: 'You eat a peppermint. Your eyes water. The night seems clearer.', again: 'Another peppermint. You can feel your sinuses applauding.' } } },
          steamy_windows: { name: 'steamy windows', also: 'windows, glass', is: 'window', many: true, desc: 'Windows steamed solid, with one hand-wiped porthole through which you can see the Aurelia’s dining car glowing on the platform.' }
        }
      },
      tallow_yard: {
        terrain: 'yard',
        listen: 'the shunter’s hammer ringing on wheels, sleet on puddles, and couplings clanking one by one away down the train',
        smell: 'wet cinders, oil, and coal smoke drifting back along the train',
        things: {
          yard_lamp: { name: 'yard lamp', also: 'lamp post, last yard lamp, lamp', cls: 'Light', of: 'iron', size: [30, 30, 400], kg: 200, lit: true, take: false, desc: 'A single yard lamp on a tall post, the last light before the dark, sleet whirling in it like moths.', fixedText: 'It is on top of a lamp post.' },
          ramp: { name: 'platform ramp', also: 'ramp, slope', cls: 'Fixture', of: 'stone', size: [300, 400, 100], kg: 9999, desc: 'The end of the platform sloping down into the yard, worn hollow in the middle by a hundred years of porters’ barrows.' },
          ground_frame: { name: 'ground frame', also: 'frame, yard levers, small levers', cls: 'Fixture', of: 'iron', size: [150, 60, 100], kg: 300, desc: 'A little ground frame of three short levers under a tin hood, for working the yard points. All three are locked.', verbs: { pull: 'Locked, all three, and not your yard.', push: 'Locked, all three, and not your yard.' } },
          tail_of_train: { name: 'tail of the train', also: 'tail, rear of the train, dark carriages', cls: 'View', of: 'steel', size: [500, 300, 400], kg: 9999, far: true, desc: 'Beyond the last lamp, the back end of the Aurelia standing in the dark: a shape, a red tail lamp, sleet.' },
          mountains: { name: 'mountains', also: 'mountain, the mountain, gray mountains', cls: 'View', of: 'stone', size: [9999, 9999, 3000], kg: 9999, far: true, many: true, desc: 'Somewhere up there in the dark, the mountains: you cannot see them, only feel the cold coming down off them, and the place where the stars stop.' },
          letter_boards: { name: 'letter boards', also: 'board, boards, enamel boards', cls: 'View', of: 'ceramic', size: [40, 2, 50], kg: 9999, far: true, many: true, desc: 'Little enamel boards beside the carriage doors, too far off down the dark train to read from here.' },
          yard_puddles: { name: 'puddles', also: 'puddle, slush', cls: 'Substance', of: 'water', size: [200, 200, 3], kg: 60, many: true, desc: 'Puddles all across the yard, black, with the lamp floating in each one.' },
          yard_cinders: { name: 'cinders', also: 'cinder path, ground', cls: 'Substance', of: 'ash', size: [300, 300, 5], kg: 500, desc: 'A cinder path along the train, crunching, wet.' }
        }
      },
      tallow_hut: {
        terrain: { like: 'workshop', floor: 'wood', walls: 'wood', over: 'wood', windows: true },
        listen: 'the stove roaring, the kettle muttering, and sleet on the tin roof',
        smell: 'hot iron, shag tobacco, wet oilskin and stewed tea',
        things: {
          hut_stove: { name: 'hut stove', also: 'stove, pot stove', is: 'stove', size: [40, 40, 80], kg: 60, desc: 'A pot-bellied stove glowing dull red at the waist, with a sock drying on its rail.', smell: 'hot iron and scorched wool' },
          kettle: { name: 'kettle', also: 'black kettle', is: 'kettle', size: [22, 22, 20], kg: 1.5, take: false, desc: 'A black kettle on the stove, always just about to.', fixedText: 'It is the shunter’s, and it is on the boil.' },
          calendar: { name: 'calendar of engines', also: 'calendar, engines, engine calendar', cls: 'Picture', of: 'paper', size: [30, 1, 45], kg: 0.2, take: false, desc: 'A Company calendar with a picture of an engine for every month. December is a big green express engine crossing a viaduct in a cloud of its own steam. Nobody has turned it to the new year, because there will not be one.', fixedText: 'It is nailed up, and it is somebody else’s December.', behind: { text: 'You lift the calendar from the wall. Tucked behind it, a photograph of a woman and three small children on a beach, all squinting at the sun.', reveals: 'family_photo', again: 'Nothing more behind the calendar.' } },
          family_photo: { name: 'beach photograph', also: 'photograph, photo, family photograph, beach photo', cls: 'Picture', of: 'paper', size: [12, 0.1, 9], kg: 0.01, hidden: true, desc: 'A photograph of a woman and three small children on a beach, squinting at the sun, the youngest holding a bucket upside down over the next youngest.', back: 'On the back, in pencil: Seaholm, Whitsun. All of us.' },
          chalk_box: { name: 'box of yellow chalk', also: 'chalk box, yellow chalk box, box', cls: 'Fixture', of: 'card', size: [12, 8, 4], kg: 0.3, desc: 'A cardboard box of fat yellow railway chalk on the windowsill, a few sticks worn to stubs.', fixedText: 'It is the shunter’s chalk, and he will want it at the next train.' },
          windowsill: { name: 'windowsill', also: 'sill, window, hut window', cls: 'Fixture', of: 'wood', size: [80, 15, 5], kg: 4, desc: 'A windowsill thick with old paint, its window looking out on the yard lamp and the sleet.' },
          storm_lantern: { name: 'storm lantern', also: 'lantern, hurricane lamp', is: 'lantern', lit: true, desc: 'A storm lantern hanging from a nail, turned low, for the walk to the privy.' },
          tape_measure: { name: 'tape measure', also: 'tape, measuring tape', is: 'tape measure', desc: 'A linen tape measure in a leather case, fifty feet, for gauging loads. The shunter’s, by the oily thumbprint on the case.' },
          enamel_mug: { name: 'enamel mug', also: 'mug, tin mug', is: 'mug', desc: 'A chipped white enamel mug with a brown ring inside that will never come out.' },
          mountains: { name: 'mountains', also: 'mountain, the mountain, gray mountains', cls: 'View', of: 'stone', size: [9999, 9999, 3000], kg: 9999, far: true, many: true, desc: 'Somewhere up there in the dark, the mountains: you cannot see them, only feel the cold coming down off them, and the place where the stars stop.' },
          tobacco_tin: { name: 'tobacco tin', also: 'tin, shag, tobacco, baccy tin', cls: 'Container', of: 'tin', size: [10, 7, 2.5], kg: 0.1, holds: 0.1, lid: true, desc: 'A flat tobacco tin of strong shag, half full, its lid printed with a sailor and rubbed nearly bare.', smell: 'strong shag tobacco, dark and sweet', tags: 'tobacco' }
        }
      },
      fellgate_front: {
        terrain: 'tracks',
        listen: 'wind in the telegraph wires, the engine simmering behind you, and sleet ticking on the carriage roofs all down the curve',
        smell: 'snow, coal smoke and frozen iron',
        things: {
          front_ballast: { name: 'ballast', also: 'stones, gravel', cls: 'Substance', of: 'gravel', size: [300, 300, 30], kg: 900, desc: 'Sharp ballast under a crust of sleet, crunching and sliding underfoot.' },
          telegraph_poles: { name: 'telegraph poles', also: 'poles, wires, telegraph wires', cls: 'View', of: 'wood', size: [30, 30, 700], kg: 9999, near: true, many: true, desc: 'Telegraph poles marching off beside the line, their wires singing in the wind, rimed white on the windward side.', sound: 'A long thin humming, like somebody far away holding one note.' },
          distant_signal: { name: 'distant signal', also: 'signal, semaphore, signal arm', cls: 'View', of: 'iron', size: [40, 40, 800], kg: 9999, far: true, desc: 'A semaphore signal far down the line, its lamp showing a small green eye through the sleet.' },
          snowdrift: { name: 'snowdrift', also: 'drift, snow', cls: 'Substance', of: 'snow', size: [200, 100, 50], kg: 100, desc: 'A drift banked against the lineside fence, wind-carved, its top edge sharp as paper.', verbs: { kick: 'You kick the drift. It comes apart in a white puff and blows straight into your face.' } },
          lineside_fence: { name: 'lineside fence', also: 'fence, posts', cls: 'Fixture', of: 'wood', size: [3000, 10, 120], kg: 9999, desc: 'A post-and-wire fence keeping the mountain out of the railway, or the other way round.' }
        }
      },
      fellgate_platform: {
        terrain: 'platform',
        listen: 'wind across the platform, the signal box windows rattling, and the train’s steam heating hissing between the cars',
        smell: 'snow, paraffin from the lamp hut, and steam',
        things: {
          platform_lamp: { name: 'platform lamp', also: 'lamp post, the one lamp', cls: 'Light', of: 'iron', size: [30, 30, 350], kg: 150, lit: true, take: false, desc: 'The one platform lamp, an oil lamp on a post, burning low and yellow, sleet ticking against its glass.', fixedText: 'It is on a post above your head.' },
          bench: { name: 'snowy bench', also: 'bench, seat', is: 'bench', size: [150, 45, 45], kg: 40, desc: 'A wooden bench with a cushion of snow on it that nobody has sat on all winter.', under: { text: 'You crouch and look under the bench. There, kept dry, lies a fat pinecone, tucked there by a child or a squirrel.', reveals: 'pinecone', again: 'Only dry boards under the bench now.' } },
          pinecone: { name: 'pinecone', also: 'pine cone, cone', cls: 'Prop', of: 'wood', size: [6, 6, 9], kg: 0.04, hidden: true, desc: 'A fat brown pinecone, dry and open, smelling of resin.', smell: 'resin and cold', tags: 'keepsake' },
          nameboard: { name: 'nameboard', also: 'fellgate sign, station name, nameplate', cls: 'Readable', of: 'wood', size: [250, 5, 60], kg: 30, take: false, desc: 'The station nameboard, white letters on dark blue, with a ridge of snow along its top edge.', text: 'FELLGATE.', fixedText: 'It is on two posts, and it is the station’s name.' },
          snow: { name: 'snow', also: 'platform snow, snowfall', cls: 'Substance', of: 'snow', size: [300, 300, 5], kg: 50, desc: 'A thin skin of snow on the platform, printed all over with your own footsteps and nobody else’s.', verbs: { throw: 'You make a snowball and lob it into the dark. It goes without a sound.' } },
          signal_box_view: { name: 'signal box', also: 'box, cabin, glass box', cls: 'View', of: 'wood', size: [600, 400, 800], kg: 9999, near: true, desc: 'The signal box on its stilts at the north end of the platform, its windows lit, the shapes of levers inside.' },
          side_door_view: { name: 'mail van door', also: 'door, side door, wide side door', cls: 'View', of: 'wood', size: [180, 8, 200], kg: 9999, near: true, desc: 'The mail van’s wide sliding side door, shut, its brass handle glinting under the lamp.' },
          platform_stones: { name: 'platform stones', also: 'stone, stones, flagstones, edge', cls: 'Fixture', of: 'stone', size: [300, 300, 20], kg: 9999, many: true, desc: 'Big gray stones, their white-painted edge just showing under the sleet.' },
          fire_buckets: { name: 'fire buckets', also: 'buckets, bucket, red buckets', cls: 'Fixture', of: 'iron', size: [30, 30, 30], kg: 8, many: true, desc: 'Three red fire buckets on hooks by the lamp hut, full of sand frozen into a block.', fixedText: 'They are hooked onto their rail, and frozen to it.' }
        }
      },
      fellgate_locking: {
        terrain: { like: 'room', floor: 'wood', walls: 'brick', over: 'wood', windows: false },
        listen: 'the rods ticking as they cool, the stove, and the wind trying the door',
        smell: 'iron, grease, coal and stove-warmed dust',
        things: {
          locking_rods: { name: 'locking rods', also: 'rods, cranks, iron, lever frame, interlocking', cls: 'Fixture', of: 'iron', size: [400, 100, 250], kg: 9999, many: true, desc: 'A forest of iron rods and cranks rising through the ceiling to the levers above, so that no signalman can ever set two trains at each other. Each has its brass number, greased and shining.', verbs: { push: 'You push a rod. It does not move; it is locked by the one beside it, which is locked by another. That is the whole idea.', pull: 'You pull a rod. It does not move; it is locked by the one beside it, which is locked by another. That is the whole idea.' } },
          locking_stove: { name: 'stove', also: 'small stove, iron stove', is: 'stove', size: [40, 40, 70], kg: 50, desc: 'A little iron stove keeping the locking room above freezing, so the grease stays soft.', behind: { text: 'You look behind the stove. On a nail, warming, hangs a pair of thick gray wool socks.', reveals: 'wool_socks', again: 'Only the nail behind the stove now.' } },
          wool_socks: { name: 'wool socks', also: 'socks, gray socks', cls: 'Wearable', of: 'wool', size: [25, 10, 3], kg: 0.15, hidden: true, many: true, desc: 'Thick gray wool socks, warm from the stove, darned at both heels in a different gray.', feel: 'warm, thick and scratchy' },
          locking_desk: { name: 'desk', also: 'signalman’s desk, wooden desk', is: 'desk', size: [100, 50, 80], kg: 30, desc: 'A plain wooden desk with a register, an inkpot and a chained book on it. Its top is scarred with forty years of cup rings.' },
          ladder_stair: { name: 'ladder-stair', also: 'stair, ladder, stairs, ladder stair', cls: 'Fixture', of: 'wood', size: [70, 200, 300], kg: 60, desc: 'A steep ladder-stair going up through a hatch into the box, its treads worn into dips.' },
          coal_bucket: { fill: 'coal, and a little shovel', name: 'coal bucket', also: 'bucket, scuttle', cls: 'Container', of: 'iron', size: [30, 30, 35], kg: 6, holds: 15, take: false, desc: 'A coal bucket by the stove, half full, with a little shovel in it.', fixedText: 'It is heavy and black and belongs by the stove.' },
          register: { name: 'train register', also: 'register, page, pages, ledger', cls: 'Readable', of: 'paper', size: [30, 40, 4], kg: 2, take: false, desc: 'A big train register open on the desk beside the chained book, a page a day, every train in and out in the signalman’s square hand.', text: 'Tonight’s page is nearly empty: the down goods at dusk, the light engine back, and then, in a hurry, Rock down in the cutting. Gone with the gang. T.', fixedText: 'It stays on the signalman’s desk.' },
          old_diagram: { name: 'old line diagram', also: 'diagram, line, track diagram', cls: 'Picture', of: 'paper', size: [100, 1, 40], kg: 0.3, take: false, desc: 'A faded track diagram on the wall, from before the box was enlarged: the line drawn as two black threads, the points as little ticks, FELLGATE in copperplate.', fixedText: 'It is pasted to the wall.' },
          the_box: { name: 'signal box', also: 'box, building, cabin', cls: 'Fixture', of: 'brick', size: [600, 400, 800], kg: 9999, desc: 'The box itself: brick below, where you are, and timber and glass above, where the levers are.' },
          grease_pot: { name: 'grease pot', also: 'grease, tallow pot', cls: 'Prop', of: 'tin', size: [10, 10, 10], kg: 0.6, desc: 'A tin pot of yellow grease with a brush stuck in it, for the rods.', feel: 'cold and slick' }
        }
      },
      fellgate_box: {
        terrain: { like: 'room', floor: 'wood', walls: 'glass', over: 'wood', windows: true },
        listen: 'the wind leaning on the glass, the stove ticking, the kettle, and the block instrument’s needle twitching',
        smell: 'hot stove, polish, and the kettle',
        things: {
          signal_levers: { name: 'signal levers', also: 'levers, lever, row of levers, frame', cls: 'Fixture', of: 'iron', size: [500, 50, 150], kg: 9999, many: true, desc: 'A row of tall levers, red for signals, black for points, blue for the locks, their handles polished bright where the signalman’s cloth goes round them.', verbs: { pull: 'You take hold of a lever. It does not move: the line is blocked, and the frame knows it. Besides, it is not your box.', push: 'They are all home in the frame, and locked. You leave them.' } },
          lever_cloth: { name: 'lever cloth', also: 'cloth, duster', cls: 'Prop', of: 'cloth', size: [30, 30, 0.5], kg: 0.05, desc: 'A rag folded square on the frame: a signalman never touches a lever with his bare hand, so the handles keep their shine.' },
          block_instrument: { name: 'block instrument', also: 'instrument, needle, block', cls: 'Fixture', of: 'wood', size: [25, 15, 40], kg: 5, desc: 'A mahogany block instrument with a little needle in a window: LINE BLOCKED, LINE CLEAR, TRAIN ON LINE. The needle trembles at LINE BLOCKED.' },
          box_stove: { name: 'stove', also: 'box stove, iron stove', is: 'stove', size: [40, 40, 70], kg: 50, desc: 'A small stove with a kettle on it, keeping the glass room just warm enough to keep the glass from frosting.' },
          kettle: { name: 'kettle', also: 'signalman’s kettle', is: 'kettle', size: [22, 22, 20], kg: 1.5, take: false, desc: 'The kettle on the stove, on, as promised.', fixedText: 'It is the signalman’s, and it is hot.' },
          mug_of_tea: { name: 'mug of tea', also: 'tea, mug', cls: 'Drink', of: 'tea', size: [9, 9, 10], kg: 0.4, desc: 'A big mug of strong tea someone has poured from the signalman’s kettle and forgotten in the excitement.', taste: 'strong tea, stewed black, and very welcome' },
          box_windows: { name: 'box windows', also: 'windows, window, glass', is: 'window', many: true, desc: 'Glass on three sides, rattling in the wind, and beyond it the long lit curve of the train standing in the snow.' },
          box_chair: { name: 'signalman’s chair', also: 'chair, armchair', is: 'chair', size: [55, 55, 95], kg: 9, desc: 'A Windsor chair with a cushion tied to it, pushed back from the frame.', under: { text: 'Under the cushion of the chair, sat flat, is a seed catalog with a corner turned down at the sweet peas.', reveals: 'seed_catalog', again: 'Only the cushion now.' } },
          seed_catalog: { name: 'seed catalog', also: 'catalog, seed catalogue, sweet peas', cls: 'Readable', of: 'paper', size: [15, 22, 0.5], kg: 0.1, hidden: true, desc: 'A seed catalog, thumbed to pieces, its pages ringed in pencil.', text: 'SWEET PEAS. Twelve kinds, each one circled, and beside them in pencil: next year. Then next year has been crossed out and written in again.' },
          line_diagram: { name: 'line diagram', also: 'diagram, line, track diagram', cls: 'Picture', of: 'paper', size: [120, 1, 40], kg: 0.3, take: false, desc: 'A track diagram above the frame: the line, the loop and the siding drawn in black, each signal numbered to its lever.', fixedText: 'It is screwed to the wall above the frame.' },
          cutting_view: { name: 'cutting', also: 'rock, fallen rock, the cutting, rockfall', cls: 'View', of: 'stone', size: [2000, 1000, 500], kg: 9999, far: true, desc: 'Away beyond the station, the black mouth of the cutting, and somewhere in it the fallen rock and lamps moving where the gang is working.' },
          window_shelf: { name: 'window shelf', also: 'shelf, ledge', cls: 'Fixture', of: 'wood', size: [100, 25, 3], kg: 4, desc: 'A shelf under the window, with the telegraph on one end and a row of spare lamp glasses on the other.' },
          tall_press: { name: 'tall press', also: 'press, cupboard', cls: 'Cabinet', of: 'pine', size: [70, 40, 190], kg: 40, lid: true, desc: 'A tall press in the corner, the old word for a cupboard, where the signalman keeps flags and his best coat.' },
          box_stairs: { name: 'stairs', also: 'stair, hatch', cls: 'Fixture', of: 'wood', size: [70, 200, 300], kg: 60, desc: 'The steep stair going down through the floor into the locking room.' }
        }
      },
      fellgate_lamp: {
        terrain: { like: 'workshop', floor: 'wood', walls: 'tin', over: 'tin', windows: false },
        listen: 'the wind drumming on the tin walls and the tiny stove popping',
        smell: 'paraffin, hot tin and wet wool',
        things: {
          shelves: { name: 'shelves', also: 'shelf, racks', cls: 'Fixture', of: 'wood', size: [200, 30, 180], kg: 40, many: true, desc: 'Slatted shelves floor to ceiling, ranked with signal lamps and spare red and green glasses.' },
          tiny_stove: { name: 'tiny stove', also: 'stove, little stove', is: 'stove', size: [25, 25, 40], kg: 15, desc: 'A tiny iron stove no bigger than a hatbox, red-hot and very pleased with itself.' },
          snow_shovel: { name: 'snow shovel', also: 'spade, shovel, broad shovel', is: 'spade', desc: 'A broad tin snow shovel for clearing the platform, its blade bent from use. It would dig, at a pinch.' },
          paraffin_drum: { name: 'paraffin drum', also: 'drum, barrel, paraffin', cls: 'Fixture', of: 'steel', size: [60, 60, 90], kg: 180, desc: 'A steel paraffin drum with a brass tap, stenciled DANGER and FELLGATE.', smell: 'paraffin, sharp enough to sting', behind: { text: 'You look behind the drum. A mouse looks back at you from a nest of cotton waste, decides you are nobody, and goes back to sleep.', reveals: 'mouse', again: 'The mouse is still asleep behind the drum.' } },
          mouse: { name: 'mouse', also: 'field mouse, little mouse', cls: 'Creature', of: 'flesh', size: [8, 3, 3], kg: 0.02, hidden: true, desc: 'A small brown field mouse curled up in a nest of cotton waste behind the drum, the warmest place in the hut.', pet: 'You touch the mouse with a fingertip. It allows it, as a great favor.' },
          trimming_scissors: { name: 'trimming scissors', also: 'scissors, wick scissors', is: 'scissors', desc: 'Small sharp scissors for trimming wicks, blackened at the points.' },
          haversack: { fill: 'crumbs', name: 'haversack', also: 'satchel bag, canvas haversack, rucksack', is: 'rucksack', of: 'canvas', desc: 'A canvas haversack hanging on a nail, empty but for crumbs: what the signalman carries his dinner in.', carry: [6, 12] },
          tin_walls: { name: 'tin walls', also: 'tin, tin hut, corrugated tin', cls: 'Fixture', of: 'tin', size: [300, 5, 220], kg: 200, many: true, desc: 'Corrugated tin walls, painted Company brown inside, drumming whenever the wind remembers them.' },
          lamp_glasses: { name: 'colored glasses', also: 'red glasses, green glasses, spare glasses', cls: 'Fixture', of: 'glass', size: [15, 15, 1], kg: 0.3, many: true, desc: 'Spare lamp glasses, red and green, stacked in a rack. Held to the light, they turn the hut into a church.' }
        }
      },
      fellgate_end: {
        terrain: 'tracks',
        listen: 'wind, sleet, and far up the curve the engine breathing',
        smell: 'snow and cold steam',
        things: {
          end_ballast: { name: 'ballast', also: 'stones, gravel', cls: 'Substance', of: 'gravel', size: [300, 300, 30], kg: 900, desc: 'Ballast under a thin crust of sleet, crunching.' },
          end_ramp: { name: 'end ramp', also: 'ramp, platform end', cls: 'Fixture', of: 'stone', size: [300, 300, 90], kg: 9999, desc: 'The end of the platform sloping down into ballast, a white-painted edge you can just see.' },
          tail_lamp: { name: 'tail lamp', also: 'red lamp, red tail lamp', cls: 'Light', of: 'iron', size: [25, 20, 35], kg: 4, lit: true, take: false, desc: 'The red tail lamp on the back of the guard’s van, glowing like a coal.', fixedText: 'It is bracketed to the van, and the train must carry it.' },
          end_poles: { name: 'telegraph poles', also: 'poles, wires', cls: 'View', of: 'wood', size: [30, 30, 700], kg: 9999, many: true, near: true, desc: 'Telegraph poles going away round the curve, their wires singing.' },
          end_snow: { name: 'snow', also: 'snowdrift, drift', cls: 'Substance', of: 'snow', size: [300, 300, 5], kg: 50, desc: 'Snow along the ballast, blown into ridges by the wind.' }
        }
      },
      gull_water: {
        terrain: 'yard',
        listen: 'gulls crying, the wind off the sea, and water thundering into the tender',
        smell: 'salt, wet sand and steam',
        things: {
          water_column: { name: 'water column', also: 'column, arm, water crane', cls: 'Fixture', of: 'iron', size: [60, 60, 400], kg: 900, desc: 'A rusty water column with gulls sitting all along its arm in a row, like passengers on a bench.' },
          canvas_hose: { name: 'canvas hose', also: 'hose', cls: 'Fixture', of: 'canvas', size: [30, 30, 250], kg: 20, desc: 'A canvas hose hanging from the column into the tender, salt-stained and patched.' },
          gulls: { name: 'gulls', also: 'gull, seagulls, birds', cls: 'Creature', of: 'feather', size: [40, 15, 25], kg: 1, many: true, desc: 'Gulls in a row on the column’s arm, white and gray and entirely unimpressed by trains.', sound: 'They laugh at you, all together.', pet: 'They let you get exactly one arm’s length away, and then not.' },
          stone_apron: { name: 'stone apron', also: 'apron, flagstones', cls: 'Fixture', of: 'stone', size: [400, 300, 10], kg: 9999, desc: 'A little apron of flagstones around the column, drifted with sand.' },
          dune_fence: { name: 'fence', also: 'sand fence, paling', cls: 'Fixture', of: 'wood', size: [3000, 5, 100], kg: 9999, desc: 'A paling fence to keep the dunes off the railway, half buried by them anyway.' },
          dunes: { name: 'dunes', also: 'sand dunes, sandhills', cls: 'View', of: 'sand', size: [3000, 1000, 600], kg: 9999, near: true, many: true, desc: 'Dunes in long pale waves, marram grass combed all one way by the wind.' },
          far_sea: { name: 'line of the sea', also: 'sea, gray line, distant sea', cls: 'View', of: 'seawater', size: [9999, 9999, 10], kg: 9999, far: true, desc: 'Beyond the dunes, a long gray line that is the sea. It does not look like much from here. It never does, until you are standing in it.' }
        }
      },
      gull_platform: {
        terrain: 'platform',
        listen: 'gulls, wind in the marram grass, and the sea grinding shingle beyond the dunes',
        smell: 'salt, sand and steam',
        things: {
          halt_lamp: { name: 'halt lamp', also: 'lamp, platform lamp', cls: 'Light', of: 'iron', size: [30, 30, 350], kg: 150, lit: true, take: false, desc: 'One lamp on a post, going pale as the dawn comes up behind it.', fixedText: 'It is on top of its post.' },
          halt_bench: { name: 'bench', also: 'seat, halt bench', is: 'bench', size: [150, 45, 45], kg: 40, desc: 'One bench, silvered by salt, with a little drift of sand along its seat.', under: { text: 'You look under the bench. A long gray gull feather has blown there and stuck.', reveals: 'gull_feather', again: 'Only sand under the bench now.' } },
          gull_feather: { name: 'gull feather', also: 'feather, gray feather', cls: 'Prop', of: 'feather', size: [2, 0.5, 25], kg: 0.002, hidden: true, desc: 'A long gray gull feather with a white tip, perfect.', tags: 'keepsake' },
          nameboard: { name: 'nameboard', also: 'halt sign, station name, sign', cls: 'Readable', of: 'wood', size: [200, 5, 50], kg: 25, take: false, desc: 'The halt’s nameboard, with a gull painted at one end by someone who had seen a lot of gulls.', text: 'GULL HALT.', fixedText: 'It is on posts, and it is the halt’s name.' },
          marram: { name: 'marram grass', also: 'grass, marram, path', cls: 'Plant', of: 'grass', size: [100, 100, 60], kg: 5, desc: 'Marram grass in stiff gray-green clumps, a narrow sand path through it toward the sea wall.', feel: 'stiff and sharp-edged' },
          sand: { name: 'drifted sand', also: 'sand', cls: 'Substance', of: 'sand', size: [300, 300, 3], kg: 40, desc: 'Sand drifted across the platform stones in pale ripples.' },
          station_bell: { name: 'station bell', also: 'bell, halt bell', is: 'bell', size: [15, 15, 18], kg: 3, take: false, desc: 'A small brass bell on a bracket by the platform, green with salt, for ringing a train away.', fixedText: 'It is bracketed to the wall.', verbs: { ring: 'You ring the bell once. Every gull on the column goes up, complaining, and comes down again.' } },
          station_road: { name: 'station road', also: 'road, sandy road', cls: 'View', of: 'sand', size: [400, 3000, 5], kg: 9999, near: true, desc: 'South, a sandy road coming down from the hills to the halt.' },
          sea_wall_view: { name: 'sea wall', also: 'wall, sea, the sea, low wall', cls: 'View', of: 'stone', size: [3000, 100, 120], kg: 9999, near: true, desc: 'Through the marram grass, a low sea wall, and beyond it the sea, getting lighter by the minute.' },
          halt_stones: { name: 'sandy stones', also: 'stone, stones, platform stones', cls: 'Fixture', of: 'stone', size: [300, 300, 20], kg: 9999, many: true, desc: 'Platform stones the color of sand, worn soft at the edges.' },
          dining_steps: { name: 'steps', also: 'dining car steps, carriage steps, door, dining car door', cls: 'Fixture', of: 'iron', size: [60, 40, 90], kg: 30, desc: 'Iron steps up to the dining car’s door, sand on every tread.' }
        }
      },
      gull_road: {
        terrain: 'road',
        listen: 'the truck’s engine ticking, gulls, and the old man stamping his feet',
        smell: 'salt, hot engine and wet wool',
        things: {
          sandy_road: { name: 'sandy road', also: 'road, station road', cls: 'Fixture', of: 'sand', size: [400, 3000, 5], kg: 9999, desc: 'A sandy road coming down out of the hills, with grass growing in the middle and fresh tire tracks along it.' },
          tire_tracks: { name: 'tire tracks', also: 'tracks, ruts, tire marks', cls: 'Fixture', of: 'sand', size: [20, 3000, 5], kg: 9999, many: true, desc: 'Fresh tire tracks in the sand, coming down from the hills, deep where the truck has hurried.' },
          stationmaster: { name: 'old stationmaster', also: 'stationmaster, old man, joachim, muffler', cls: 'Fixture', of: 'wool', size: [60, 40, 170], kg: 70, desc: 'The stationmaster from Marrow, a gray old man in a long muffler and a Company coat older than the line itself, stamping his feet against the cold and looking at the engine as if it were a horse he used to own.', fixedText: 'He is a whole stationmaster, and busy being cold.', verbs: { hug: 'You hug the old stationmaster. He is surprised, and pats your back twice, and says nothing, and is pleased.', push: 'You would not push a stationmaster.' } },
          thermos: { name: 'thermos', also: 'flask, thermos flask, vacuum flask', cls: 'Drink', of: 'coffee', size: [8, 8, 30], kg: 0.9, endless: true, take: false, desc: 'A dented thermos flask on the truck’s seat, full of coffee with a good deal of sugar in it. The old man waves at it: help yourself.', taste: 'hot, sweet coffee with something warmer in it', fixedText: 'It is the stationmaster’s, and it lives on the truck’s seat.' },
          blanket: { name: 'folded blanket', also: 'blanket, rug, truck blanket', cls: 'Wearable', of: 'wool', size: [40, 30, 15], kg: 1.5, desc: 'A thick plaid blanket, folded on the truck seat. Whoever came down from the hills was wrapped in it.', feel: 'heavy, warm and a bit horsey' },
          cab_door: { name: 'cab door', also: 'door, lettered door', cls: 'Fixture', of: 'steel', size: [80, 5, 100], kg: 25, desc: 'The little cab door, MARROW HALT lettered on it in white, a dent in it at knee height.' },
          hills: { name: 'hills', also: 'the hills, slopes', cls: 'View', of: 'grass', size: [9999, 9999, 500], kg: 9999, far: true, many: true, desc: 'Brown winter hills going up and back toward the mountains, the road a pale thread winding down them.' }
        }
      },
      gull_sea: {
        terrain: 'beach',
        listen: 'the sea grinding the shingle back and forth, gulls, and wind',
        smell: 'salt, seaweed and wet stone',
        dig: { text: 'You dig in the sand at the foot of the wall. Your spade turns up a whole, unbroken shell, ribbed and pink inside.', gives: 'shell', bare: 'You dig a while longer. Sand, and wet sand, and the sea coming to see what you are doing.' },
        things: {
          sea_wall: { name: 'sea wall', also: 'wall, low wall', cls: 'Fixture', of: 'stone', size: [3000, 100, 120], kg: 9999, desc: 'A low stone sea wall with a rounded top worn smooth by a hundred winters of people sitting on it.', verbs: { sit: 'You sit on the sea wall and look at the sea. It is the best seat on the whole line.' } },
          gulls: { name: 'gulls', also: 'gull, seagulls, birds', cls: 'Creature', of: 'feather', size: [40, 15, 25], kg: 1, many: true, desc: 'Gulls riding the wind over the shingle, hanging still, then sliding off sideways for no reason.', sound: 'Laughing, the way gulls do, at everything.' },
          driftwood: { name: 'driftwood', also: 'drift wood, log, bleached wood', cls: 'Fixture', of: 'wood', size: [150, 20, 20], kg: 12, desc: 'A long piece of driftwood bleached white as bone, wedged against the foot of the wall.', under: { text: 'You roll the driftwood over. In the damp sand beneath it lies a piece of sea glass, green and frosted.', reveals: 'sea_glass', again: 'Only wet sand under the driftwood now.' } },
          sea_glass: { name: 'sea glass', also: 'green glass, frosted glass', cls: 'Prop', of: 'glass', size: [3, 2, 0.6], kg: 0.01, hidden: true, desc: 'A piece of green sea glass, frosted and rounded by years in the surf, the kind of thing you put in a pocket and keep for fifty years.', tags: 'keepsake' },
          seaweed: { name: 'seaweed', also: 'weed, kelp, wrack', cls: 'Plant', of: 'leaf', size: [100, 50, 5], kg: 2, desc: 'A tangle of brown wrack along the tide line, popping when you step on it.', smell: 'iodine and the deep' },
          shell: { name: 'ribbed shell', also: 'shell, seashell, cockle', cls: 'Prop', of: 'shell', size: [5, 4, 2], kg: 0.02, hidden: true, desc: 'A ribbed cockle shell, cream outside and pink inside, whole.', tags: 'keepsake' },
          sky: { name: 'dawn sky', also: 'sky, dawn, sunrise', cls: 'View', of: 'air', size: [9999, 9999, 9999], kg: 0, far: true, desc: 'The sky going pink at its edges, then gold, the first morning of a world with no Aurelia in it.' }
        }
      }
    },

    // what they are like with things, for taking, asking and trading (keepers-world.js: Person)
    traits: {
      viktor: { hobbies: 'timetables; the opera, loudly', vices: 'cigars and plum brandy', favorites: 'cigar spirits', notice: 0.7, generous: 1 },
      ilse: { hobbies: 'reading; writing letters she never sends', vices: 'sugar lumps from the dining car', favorites: 'book keepsake', notice: 0.85 },
      arvid: { hobbies: 'engines; the gradient of every hill on the line', vices: 'strong tea and a pipe', favorites: 'tool tobacco', notice: 0.6 },
      anton: { hobbies: 'eating; shoveling coal; eating again', vices: 'cake from the dining car', favorites: 'cake food', notice: 0.5, theft: 'laughs', generous: 1 },
      linnea: { hobbies: 'shorthand; pressing flowers', vices: 'tidying other people’s papers', favorites: 'paper pen', notice: 0.9, theft: 'fierce' },
      casimir: { hobbies: 'folding napkins into swans; the wine list', vices: 'a glass from every bottle he opens', favorites: 'flower spirits', notice: 0.75 },
      moritz: { hobbies: 'his whistle; sweets for the children on board', vices: 'peppermints by the handful', favorites: 'sugar toy', notice: 0.65, generous: 1 },
      greta: { hobbies: 'pressed linen; knitting on the night shift', vices: 'tea in the corridor', favorites: 'linen wool', notice: 0.85 },
      ruth: { hobbies: 'feathers in hats; keeping every card she was ever sent', vices: 'sugared almonds', favorites: 'flower keepsake', notice: 0.7, generous: 2 },
      lotte: { hobbies: 'shells; picture postcards; teaching anyone who sits still', vices: 'marking other people’s spelling', favorites: 'shell picture', notice: 0.8, generous: 1 },
      hugo: { hobbies: 'cards, for money', vices: 'cigars, brandy and cards', favorites: 'cigar card', notice: 0.85, theft: 'fierce', generous: -2 }
    },
    people: {
      viktor: {
        role: 'the director',
        attitude: 1,
        likes: 'cigar spirits tobacco keepsake',
        dislikes: 'toy food',
        smell: 'bay rum, good wool and cigar smoke',
        height: 'half a head taller than you',
        self: '@viktor: I started with the Company at fourteen, filling inkwells in the Corvane office. I’ve never worked anywhere else, and never wanted to.',
        weather: '@viktor: The sleet will turn to snow over the summit and clear by the coast. I’ve been right about that for forty years.',
        knows: {
          ilse: '@viktor: Emmerich’s girl. She has her father’s eyes, and her father’s stubbornness. The counting house is lucky to have her.',
          arvid: '@viktor: Arvid is the best driver the Company ever had, and the rudest. On a mountain the two go together.',
          anton: '@viktor: Young Anton fires the way Arvid drives — as if the engine could hear him. I suppose the boy will find something after Seaholm. They all will.',
          linnea: '@viktor: Linnea runs my office, my diary and, on bad days, me. I’d be lost without her.\nHe says it as if he has said it many times.',
          casimir: '@viktor: Casimir is the finest steward on any line in the country. The Company has never once had to apologize for a dinner.',
          moritz: '@viktor: Moritz is a good boy. Keen. A guard’s son and a guard’s grandson, and keenness is the main thing in a guard.',
          greta: '@viktor: Greta has made the beds on the Aurelia since before I had an office of my own. I wouldn’t dare tell her how to fold a sheet.',
          ruth: '@viktor: The lady with the feather has ridden every last Friday for forty years. The Company once tried to give her a free pass, and she sent it back.',
          lotte: '@viktor: I don’t believe I’ve met the young schoolteacher. But I’m glad the day coach is full tonight.',
          hugo: '@viktor: The gentleman in the saloon was a late arrangement at Tallow. In wine, I gather. Or so he says.'
        },
        gift: {
          cigar: { say: 'Viktor rolls the cigar under his nose, smiles, and slips it into his breast pocket for later.\n@viktor: That’s very handsome of you. Thank you.', att: 12 },
          spirits: { say: 'Viktor raises an eyebrow at the bottle, and then his glass.\n@viktor: A last run calls for it.', att: 12 },
          '*': { say: 'Viktor thanks you with the smile he keeps for shareholders, and hands it back.', att: 0, keep: false }
        },
        react: { thank: 'Viktor inclines his head, as if thanks were something he heard every day and still valued.', hug: 'Viktor stiffens, then pats your shoulder twice, the way a director pats a shoulder.' },
        topics: {
          road: { label: 'The new road', nouns: 'road, motor road, passes, buses, lorries', say: '@viktor: There’ll be a motor road over the passes by spring, with buses twice a day. It’ll take four hours longer than the train, and nobody will mind, because it’s new.' },
          badge: { label: 'His badge', nouns: 'badge, sun, enamel badge, lapel, pin', say: 'Viktor touches the little golden sun on his lapel.\n@viktor: Every man who’s served twenty-five years has one. My father’s is in a drawer at home. I’ve never been able to wear both.' },
          bowler: { label: 'The bowler hat', nouns: 'bowler, hat, bowler hat', say: '@viktor: My father wore a bowler on the footplate. Every driver on the line thought it was the funniest thing they’d ever seen, and he wore it anyway. I wear one because he did.' },
          start: { label: 'How he started', nouns: 'start, started, office boy, inkwells, career, fourteen', say: '@viktor: I filled inkwells and ran messages in the Corvane office at fourteen, at four shillings a week. I still can’t pass an empty inkwell without wanting to fill it.' },
          fear: { label: 'What frightened him', nouns: 'fear, afraid, frightened, firebox, boy', secret: 2, deflect: 'Viktor laughs.\n@viktor: A director is never frightened, inspector. It’s in the articles of association.', say: 'Viktor’s voice drops.\n@viktor: I was meant to be a driver, like everyone else. At fifteen the firebox frightened me so badly I couldn’t hold the shovel. My father put me in the office instead, and never mentioned it again.' }
        }
      },
      ilse: {
        role: 'the young passenger from C7',
        attitude: 0,
        likes: 'book paper keepsake sugar',
        dislikes: 'spirits tobacco',
        smell: 'wet wool, ink and a little sleet',
        height: 'about your height',
        self: '@ilse: I’m a clerk at the Corvane counting house. I like columns of figures, because they can’t lie for long. I’d rather you asked me something else.',
        weather: '@ilse: My father could tell you the temperature by the sound of the rails. I never learned the trick.',
        knows: {
          viktor: '@ilse: The director was my father’s friend. I’ve known him all my life.\nShe stops there.',
          arvid: '@ilse: Arvid used to give me rides on the footplate when I was small, against every rule, and pretend he hadn’t.',
          anton: '@ilse: I don’t know the fireman. But he waved at me from the cab at Corvane, so I waved back.',
          linnea: '@ilse: The director’s secretary is very correct, and very kind, and keeps everything locked. I respect that.',
          casimir: '@ilse: The steward brought me a second helping of the pudding without being asked. I’ve never been so frightened of a dessert.',
          moritz: '@ilse: The young guard punched my ticket so carefully he went pink.',
          greta: '@ilse: The attendant showed me into my compartment at Corvane and asked how I took my tea. She wrote it down as if it mattered.',
          ruth: '@ilse: The old lady with the feather knew my father. She squeezed my hand at Corvane without saying why.',
          lotte: '@ilse: I shared chestnuts with the schoolteacher at Tallow. Lotte talked about the sea as if it were a person she was going to meet.',
          hugo: '@ilse: I’ve seen the man in the fedora. He looked at my satchel once too often.'
        },
        gift: {
          chocolate: { say: 'Ilse unwraps the gold paper and eats the chocolate in one go, like a child, and laughs at herself.', att: 12 },
          keepsake: { say: 'Ilse turns it over in her fingers and puts it carefully in her coat pocket.\n@ilse: I’ll keep it.', att: 12 },
          '*': { say: 'Ilse thanks you, puzzled, and gives it back.', att: 0, keep: false }
        },
        react: { thank: '@ilse: There’s nothing to thank me for.\nShe means it.' },
        topics: {
          beret: { label: 'Her beret', nouns: 'beret, green beret, hat', say: '@ilse: I bought this beret in Corvane with my first wages, because Papa said I looked like a pine tree in it. And I liked pine trees.' },
          sums: { label: 'Adding up', nouns: 'sums, adding, columns, arithmetic, figures in general, numbers', say: '@ilse: Columns of figures are like railway lines. They go where they’re laid. And if one of them goes somewhere it shouldn’t, somebody laid it that way.' },
          work: { label: 'The counting house', nouns: 'work, clerk, office, job, counting-house work', say: '@ilse: The counting house is fourteen clerks at high desks in a room with one window. I love it. Nobody believes me.' },
          joachim: { label: 'The stationmaster', nouns: 'joachim, stationmaster, old stationmaster', if: 'ch>=5', say: '@ilse: The stationmaster at Marrow gave me coffee from his thermos, and his own blanket for the truck, and drove down out of the hills as if the road owed him money.' },
          brave: { label: 'Whether she was afraid', nouns: 'afraid, fear, frightened, scared, brave', secret: 1, deflect: '@ilse: I’m never afraid of anything that adds up.\nShe changes the subject.', say: '@ilse: I nearly didn’t bring it. I sat on my bed in Corvane for an hour with my coat on. And then I thought of my father, and went.' }
        }
      },
      arvid: {
        role: 'the driver',
        attitude: 0,
        likes: 'tobacco tea food tool',
        dislikes: 'paper book',
        smell: 'hot oil, coal smoke and shag tobacco',
        height: 'shorter than you and twice as wide',
        self: '@arvid: I’ve driven the Aurelia over the mountain more times than I’ve eaten breakfast. Both’ll be over tomorrow.',
        weather: 'He eyes the sleet over the top of his mustache.\n@arvid: Rail’ll be greasy on the summit. I’ll need sand. I’ve got sand.',
        knows: {
          viktor: '@arvid: The director’s father was a real railwayman. The son wears his father’s hat very well.',
          ilse: '@arvid: Emmerich’s girl was riding my footplate before she could walk. Still talks like a column of figures, bless her.',
          anton: '@arvid: The boy’s the best fireman I ever trained. I’ve told him so exactly once, and I won’t be doing it again.',
          linnea: '@arvid: The secretary’s the only one in the head office who ever answered one of my letters.',
          casimir: '@arvid: The steward sends a can of soup up to the footplate on cold nights. I forgive him the bow tie.',
          moritz: '@arvid: Young Moritz is a good lad. He’ll make a guard once he stops blushing. Which may be never.',
          greta: '@arvid: Greta’s been on this train near as long as I have. And she’s a deal better at it.',
          ruth: '@arvid: The old lady with the feather’s waved at the engine at Corvane every last Friday for forty years. I wave back. It’s the rule.',
          lotte: '@arvid: Haven’t met the schoolteacher. But if she’s got a class at Ashby, they wave at the engine too, and I wave back.',
          hugo: '@arvid: The man in the saloon came on at Tallow with his collar up. I don’t trust a man who won’t get his collar wet.'
        },
        gift: {
          tobacco: { say: 'Arvid sniffs the tin, nods slowly, and puts it in his overalls without a word. From Arvid, that is a speech.', att: 20 },
          pipe: { say: 'Arvid looks at the pipe, then at you, and laughs out loud.\n@arvid: Been looking for that since Corvane.', att: 12 },
          food: { say: 'Arvid eats it standing at the regulator, eyes on the line, and nods his thanks.', att: 12, eat: true },
          '*': { say: '@arvid: No pockets for that.\nHe hands it back.', att: 0, keep: false }
        },
        react: { thank: 'Arvid grunts and keeps his eyes on the line.', hug: 'Arvid suffers it, and pats your back with a hand like a coal shovel.' },
        topics: {
          grade: { label: 'The grade', nouns: 'grade, gradient, climb, bank, summit, the mountain', say: '@arvid: The climb out of Tallow’s one in forty for eleven miles. I’ve never lost my feet on it. Tonight’d be a poor night to start.' },
          sand: { label: 'Sanding the rail', nouns: 'sand, sanders, sandbox, slipping, wheelslip', say: '@arvid: When the rail’s greasy you give her sand. When it’s very greasy you give her sand and a prayer. I’ve never needed the prayer.' },
          quarry: { label: 'The quarry line', nouns: 'quarry, quarry line, next job, after', say: '@arvid: There’s a little quarry line down the valley wants a driver and a fireman. I’ve got the boy’s name down already.\nHe says it the way other men talk about retiring to the sea.' },
          neckerchief: { label: 'His red neckerchief', nouns: 'neckerchief, red neckerchief, scarf, kerchief', say: '@arvid: The red neckerchief’s for stopping trains in an emergency, and wiping my face the rest of the time. It’s done more of the second.' },
          eyes: { label: 'His eyes', nouns: 'eyes, eyesight, sight, spectacles, distant signals', secret: 1, deflect: '@arvid: My eyes are as good as yours. Better.\nHe looks hard at the line.', say: 'Arvid’s voice goes low.\n@arvid: I can’t read a distant signal at night the way I used to. The boy calls them for me. Has done for two winters, and never said a word about it to anyone.' }
        }
      },
      anton: {
        role: 'the fireman',
        attitude: 1,
        likes: 'food sugar cake bread fruit',
        dislikes: 'book paper',
        smell: 'coal smoke, sweat and carbolic soap',
        height: 'a little taller than you, all of it elbows',
        self: '@anton: I started as an engine cleaner at fifteen, and I’ve been black to the elbows ever since. I like it.',
        weather: '@anton: Good firing weather, this. She draws better in the cold.',
        knows: {
          viktor: '@anton: The director’s a proper gentleman. Knows every man’s name on the line. And my mother’s.',
          ilse: '@anton: The young lady used to ride up front with Arvid when she was small. I’ve heard the story eleven times.',
          arvid: '@anton: Arvid taught me everything. He still tells me off for half of it.',
          linnea: '@anton: The director’s secretary once sent me a letter thanking me for the clean footplate. I keep it.',
          casimir: '@anton: The steward sends up soup and pretends he hasn’t. I pretend to believe him.',
          moritz: '@anton: Moritz is all right. We were at school together. He was the one who never got caught.',
          greta: '@anton: Greta told me off for coal on the carpet once, when I was sixteen. I’ve never set foot in car C since.',
          ruth: '@anton: The old lady with the feather gives me a peppermint at Seaholm every last Friday. Calls me young man.',
          lotte: '@anton: I saw the schoolteacher at Tallow, the one with the paper gull on her coat. She looked like someone going somewhere for the first time.',
          hugo: '@anton: The man in the saloon wanted his own steam heat and his own stove and his own everything. I gave him the steam heat.'
        },
        gift: {
          food: { say: 'Anton eats it in two bites with a black hand and grins at you with white teeth.', att: 12, eat: true },
          peppermints: { say: 'Anton laughs.\n@anton: The old lady with the feather’s been at you.\nHe pockets them.', att: 12 },
          '*': { say: '@anton: I’d only get coal on it.\nHe gives it back.', att: 0, keep: false }
        },
        react: { thank: 'Anton goes red under the coal dust.', hug: 'Anton laughs.\n@anton: You’ll be black for a week now.' },
        topics: {
          football: { label: 'Football', nouns: 'football, team, match, goals', say: '@anton: I keep goal for the Corvane shed on Sundays. A fireman makes a good keeper. He’s used to things coming at him hot.' },
          injector: { label: 'The injector', nouns: 'injector, water, boiler water, gauge glass, tank', say: '@anton: The injector puts water in the boiler against the steam, which is a sort of magic. If it ever fails on the mountain, you’ll hear me pray.' },
          cleaner: { label: 'Cleaning engines', nouns: 'cleaner, cleaning, engine cleaner, shed, started', say: '@anton: I cleaned engines for three years before they let me fire one. I still can’t pass a dirty dome without wanting to polish it.' },
          smudge: { label: 'The smudge on his face', nouns: 'smudge, face, cheek, cheekbone', say: 'Anton rubs his cheek and makes it much worse.\n@anton: That’s a fireman’s smudge. I wear it with pride.' },
          sweetheart: { label: 'His sweetheart', nouns: 'sweetheart, girl, girlfriend, courting', secret: 2, deflect: '@anton: Haven’t got one.\nHe goes red to the ears.', say: '@anton: There’s a girl at the Seaholm ticket office who sells me a platform ticket every last Friday, so I can stand and talk to her for nine minutes. I’ve never once used the ticket.' }
        }
      },
      linnea: {
        role: 'the director’s secretary',
        attitude: 0,
        likes: 'paper book pen flower',
        dislikes: 'food spirits',
        smell: 'carbon paper, lavender water and typewriter oil',
        height: 'just about your height',
        self: '@linnea: I have been the director’s secretary for eleven years. I type a hundred words a minute. I prefer not to talk about myself.',
        weather: '@linnea: I haven’t looked out of a window since Corvane. The weather is the driver’s business.',
        knows: {
          viktor: '@linnea: The director is a good employer. Punctual with wages, hopeless with keys.\nShe leaves it there.',
          ilse: '@linnea: The young clerk from the counting house is very able. The counting house sends the best figures in the Company, and Ilse adds most of them.',
          arvid: '@linnea: Arvid writes the head office a letter of complaint every month, in pencil. I answer every one.',
          anton: '@linnea: The fireman once had the cleanest footplate on the Company’s books. I wrote to tell him so.',
          casimir: '@linnea: The steward runs the dining car like a ship. I have never seen him sit down.',
          moritz: '@linnea: The young guard writes up his journal in the most beautiful hand on the line, and spells nothing correctly.',
          greta: '@linnea: Greta is the only member of staff the director is afraid of.',
          ruth: '@linnea: The old lady with the feather writes to the Company every year to say the train was on time, or wasn’t. I file every letter.',
          lotte: '@linnea: I haven’t met the schoolteacher.',
          hugo: '@linnea: The gentleman in the saloon was a late arrangement. I have his particulars on file. That is all I will say.'
        },
        gift: {
          novel: { say: 'Linnea reads the title, raises her eyebrows over her spectacles, and puts the novel in her bag rather quickly.', att: 12 },
          paper: { say: 'Linnea squares it up, neatly, and puts it away with her own papers.\n@linnea: I’ll thank you in shorthand. It’s the quickest way.', att: 12 },
          flower: { say: 'Linnea holds the flowers a moment and then puts them in a glass of water on the desk, very straight.', att: 12 },
          '*': { say: 'Linnea thanks you correctly and hands it back.', att: 0, keep: false }
        },
        react: { thank: '@linnea: Quite all right.\nShe makes a note of it.' },
        topics: {
          typewriter: { label: 'The typewriter', nouns: 'typewriter, typing, machine, imperial', say: '@linnea: It’s an Imperial, older than the line’s last engine. I could type on it in the dark. I did, once, for a bet.' },
          shorthand: { label: 'Shorthand', nouns: 'shorthand, notes, dictation, squiggles', say: '@linnea: I take the director’s letters in shorthand faster than he can think them. He finds it restful.' },
          spectacles: { label: 'Her spectacles', nouns: 'spectacles, glasses, round spectacles', say: 'Linnea takes her spectacles off and polishes them.\n@linnea: Without them the world is an impressionist painting. Very pretty, and no use at all.' },
          tube: { label: 'The message tube', nouns: 'tube, message tube, cartridge, messages', say: '@linnea: The message tube runs the whole length of the train. In eleven years nobody has sent anything down it except requests for more coffee.' },
          poems: { label: 'What she writes', nouns: 'poems, poetry, writing, verses', secret: 1, deflect: '@linnea: I write letters, inspector. All day. That is quite enough writing for anyone.', say: 'Linnea pauses.\n@linnea: I write poems on the backs of spoiled carbons. One about the Aurelia. It isn’t very good.\nShe does not offer to show you.' }
        }
      },
      casimir: {
        role: 'the steward',
        attitude: 1,
        likes: 'flower spirits food',
        dislikes: 'dust tool',
        smell: 'brilliantine, starch and the kitchen',
        height: 'a little shorter than you',
        self: '@casimir: Nineteen years I have been steward on the Aurelia, and I have never once served a cold plate. I do not intend to start on the last night.',
        weather: '@casimir: Weather is for passengers. In the dining car it is always seven o’clock in the evening, and the lamps are lit.',
        knows: {
          viktor: '@casimir: The director dines at table one, takes his coffee black, and tips at Christmas like a prince.',
          ilse: '@casimir: The young lady ate the whole of the pudding’s first slice! Nobody has done that since 1911.',
          arvid: '@casimir: Arvid is a savage who drinks soup from the can. I send it up every night anyway.',
          anton: '@casimir: The fireman is a growing boy, and fed accordingly.',
          linnea: '@casimir: The director’s secretary takes her tea without sugar and her compliments without comment.',
          moritz: '@casimir: The young guard eats like a bird and blushes like a cherry.',
          greta: '@casimir: Greta is the only person allowed in my kitchen without asking. Because she never asks.',
          ruth: '@casimir: The lady with the feather has had table one every last Friday for forty years. I would sooner give up my own right arm than her table.',
          lotte: '@casimir: The schoolteacher bought a cup of coffee in the day coach and nothing else. I sent her a slice of pudding anyway.',
          hugo: '@casimir: The gentleman in the saloon ordered a dozen oysters. On a mountain railway! In winter! And he was disappointed.'
        },
        gift: {
          flower: { say: 'Casimir takes the flowers as if they were a rare wine, and puts them in a vase on table one.', att: 12 },
          spirits: { say: 'Casimir sniffs, and considers.\n@casimir: This will go in the pudding. Everything good goes in the pudding.', att: 12 },
          '*': { say: '@casimir: I couldn’t possibly.\nHe hands it back with a little bow.', att: 0, keep: false }
        },
        react: { thank: 'Casimir bows from the waist, napkin and all.', hug: 'Casimir is startled, and then pleased, and then straightens his bow tie.' },
        topics: {
          pudding: { label: 'The Aurelia pudding', nouns: 'pudding, aurelia pudding, recipe, custard, dessert', say: '@casimir: The pudding takes four hours to steam and three generations to perfect. The recipe is kept somewhere I will not tell you, because it is the last secret the Company has.' },
          galley: { label: 'His galley', nouns: 'galley, range, oven, kitchen range', say: '@casimir: The range is older than I am. It burns a ton of coal a week and has never once let me down — which is more than I can say for the wiring.' },
          feet: { label: 'His feet', nouns: 'feet, shoes, standing, walking', say: '@casimir: A steward walks forty miles a night between the kitchen and table four. My feet have been to Seaholm and back more times than my head.' },
          waiters: { label: 'The waiters', nouns: 'waiters, staff, boys, waiter', say: '@casimir: I have three waiters, all nephews of somebody. I have trained them to walk on a moving train with a full tureen, which is the only thing that matters.' },
          grand: { label: 'Where he trained', nouns: 'trained, training, grand hotel, hotel, before the railway', secret: 2, deflect: '@casimir: I was born in a dining car.\nHe leaves it there.', say: '@casimir: I trained at the Grand at Seaholm. I was dismissed at nineteen for dropping a roast duck in the lap of a duchess, and the Company hired me the same afternoon, on the strength of the story.' }
        }
      },
      moritz: {
        role: 'the guard',
        attitude: 1,
        likes: 'sugar food toy instrument',
        dislikes: 'spirits tobacco',
        smell: 'paraffin, brass polish and peppermint',
        height: 'a head taller than you, and stooping about it',
        self: '@moritz: I’m the third guard in my family. My grandfather slipped the first slip coach on the line, and I’ve got the whistle to prove it.',
        weather: '@moritz: I write the weather in my journal every hour, by the rules. Tonight it’s been sleet nine times running.',
        knows: {
          viktor: '@moritz: The director knew my grandfather. He calls me by my first name — no other director ever has.',
          ilse: 'Moritz goes pink.\n@moritz: The young lady was very polite when I punched her ticket.',
          arvid: '@moritz: Arvid frightens me. A bit. The way a big dog does.',
          anton: '@moritz: Anton and I were at school together. He was always the one who got caught.',
          linnea: '@moritz: The director’s secretary corrects my spelling in the journal. In pencil. Very kindly.',
          casimir: '@moritz: The steward gives me the end of the pudding on Fridays, wrapped in a napkin.',
          greta: '@moritz: Greta knitted me a muffler when I started on the line. I still wear it on the mountain.',
          ruth: '@moritz: The old lady with the feather knows more about the timetable than I do. And tells me so.',
          lotte: '@moritz: The schoolteacher asked me which side the sea would be on. I told her the left. I hope that’s right.',
          hugo: '@moritz: The gentleman in the saloon tipped me a whole crown at Tallow, for nothing at all. I don’t know what to do with it.'
        },
        gift: {
          peppermints: { say: 'Moritz brightens, takes one, and then, after a struggle, another.', att: 12 },
          food: { say: 'Moritz eats it in tiny bites, very politely, and thanks you three times.', att: 12, eat: true },
          '*': { say: '@moritz: I’m not allowed to accept gratuities.\nHe gives it back, blushing.', att: 0, keep: false }
        },
        react: { thank: 'Moritz goes pink to the ears.', push: 'Moritz staggers, and looks at you as if you have broken one of the rules.' },
        topics: {
          brake: { label: 'The hand brake', nouns: 'brake, brake wheel, hand brake, wheel', say: '@moritz: The hand brake will hold the whole train on the grade if the vacuum fails — if you’ve got arms like Arvid’s. I’ve been practicing.' },
          rulebook: { label: 'The rule book', nouns: 'rule book, rules, rule, rulebook', say: '@moritz: I know all four hundred rules by heart, and I’ve only ever needed six of them.\nHe recites one for you. It is about lamps.' },
          chess: { label: 'His chess', nouns: 'chess, chess set, game, knight', say: '@moritz: I play chess against myself on the long grades. I’ve been losing for three years.' },
          uniform: { label: 'His uniform', nouns: 'uniform, tunic, cap, buttons, brass sun', say: '@moritz: The tunic was my father’s — let out twice and taken in once. The brass sun on the cap’s new, because the old one went in the river at Ashby.' },
          sweetheart: { label: 'The postcard', nouns: 'postcard, ashby road, see you tuesday, sweetheart', secret: 2, deflect: 'Moritz goes scarlet.\n@moritz: It’s just a postcard. From a friend.', say: 'Moritz goes scarlet.\n@moritz: It’s from Annelie, at the Ashby Road booking office. I’m going to ask her something on Tuesday. If I still have a job on Tuesday.' }
        }
      },
      greta: {
        role: 'the sleeping-car attendant',
        attitude: 0,
        likes: 'linen tea keepsake wool',
        dislikes: 'dust smoke',
        smell: 'starch, lavender and strong tea',
        height: 'a head shorter than you',
        self: '@greta: I’ve looked after cars C and D for thirty years. And in thirty years I have never once lost a passenger’s shoe.',
        weather: '@greta: Sleet means wet coats on my carpet. That’s all I have to say about the weather.',
        knows: {
          viktor: '@greta: The director was an office boy with ink on his cuffs when I started. I still think of him that way, now and then.',
          ilse: '@greta: A nice quiet girl. Tea at six, with lemon.',
          arvid: '@greta: Arvid has never once wiped his boots. I’ve given up.',
          anton: '@greta: The fireman tracked coal on my carpet when he was sixteen, and he’s been frightened of me ever since. Which is how I like it.',
          linnea: '@greta: The director’s secretary is the only person on this train who folds a newspaper properly.',
          casimir: '@greta: The steward’s a good soul. Works too hard, and cries at weddings.',
          moritz: '@greta: I knitted the guard a muffler when he started, and he still wears it. That’s the kind of boy he is.',
          ruth: '@greta: Ruth has had the same berth on the last Friday of every month since before the war. I make it up myself.',
          lotte: '@greta: The schoolteacher’s in the day coach, which is no concern of mine. But I sent her a blanket.',
          hugo: '@greta: The gentleman in the saloon isn’t in my cars, thank goodness.'
        },
        gift: {
          socks: { say: 'Greta inspects the darning at the heels, nods at it as one professional to another, and puts the socks in her apron pocket.', att: 12 },
          w_pantry_greta_photo: { say: 'Greta takes the photograph from you with both hands. She looks at it a long while, and puts it in her apron pocket, and touches your arm.', att: 20 },
          '*': { say: '@greta: No room for that in my pantry, dear.\nShe gives it back.', att: 0, keep: false }
        },
        react: { thank: '@greta: It’s my job.\nShe looks pleased about it anyway.', hug: 'Greta allows it, briefly, and then straightens her cap.' },
        topics: {
          starch: { label: 'Starching sheets', nouns: 'starch, sheets, linen, laundry, ironing', say: '@greta: A sheet should be stiff enough to stand up on its own and soft enough to sleep in. It takes thirty years to learn both at once.' },
          stove: { label: 'Her spirit stove', nouns: 'stove, spirit stove, kettle, methylated spirit', say: '@greta: That stove came with the car in 1894. It’s boiled, by my count, a hundred and eighty thousand kettles. Nobody lights it but me.' },
          years: { label: 'Thirty years', nouns: 'thirty years, years, service, how many years, career', say: '@greta: Thirty years is sixteen beds a night, both ways, three nights a week. And I’ve never been to Seaholm in daylight.' },
          cups: { label: 'Her cups', nouns: 'cups, teacups, sixteen cups, saucers', say: '@greta: One cup for every door in C and D. I know each one by its chips.' },
          josef: { label: 'The photograph', nouns: 'josef, husband, ganger, photograph, young man', secret: 1, deflect: '@greta: That’s nobody’s business.\nShe pours more tea than anyone needs.', say: '@greta: Josef laid the track through the Fellgate cutting the year before we married. Every time the train goes through it, I put my hand flat on the pantry wall.' }
        }
      },
      ruth: {
        role: 'the old lady with the feather',
        attitude: 1,
        likes: 'flower keepsake sugar card',
        dislikes: 'tobacco smoke',
        smell: 'violet cachous, face powder and good wool',
        height: 'a head shorter than you, and upright as a pin',
        self: '@ruth: I’m eighty. I’ve ridden every last Friday for forty years, and I have never yet been late for a train. Or early.',
        weather: '@ruth: It sleeted like this in 1903, and the train was nine minutes late, and I wrote to the Company about it.',
        knows: {
          viktor: '@ruth: I remember the director in short trousers, on his father’s footplate, frightened out of his wits and loving it.',
          ilse: '@ruth: I knew Ilse’s father. The girl has his chin, and his way of not letting go of things.',
          arvid: '@ruth: The driver waves to me at Corvane every last Friday. It’s the high point of my month. And possibly of his.',
          anton: '@ruth: The fireman is a nice boy who needs a peppermint and a wash.',
          linnea: '@ruth: The director’s secretary answers all my letters, beautifully typed, and never once agrees with me.',
          casimir: '@ruth: Casimir is the only steward who has ever kept my table for me without being told.',
          moritz: '@ruth: The young guard’s grandfather was a guard on this line. And a terrible flirt.',
          greta: '@ruth: Greta makes up my bed herself every last Friday, and pretends she doesn’t.',
          lotte: '@ruth: The young schoolteacher has never seen the sea! It’s the most exciting thing I’ve heard all year.',
          hugo: '@ruth: The man in the fedora has very good manners and very watchful eyes. I’ve met his sort before, my dear. At race meetings.'
        },
        gift: {
          flower: { say: 'Ruth takes the flowers in both hands and holds them to her face a moment.\n@ruth: Nobody has given me flowers on this train in forty years.', att: 20 },
          w_lounge_kid_glove: { say: 'Ruth gives a little cry and takes the glove.\n@ruth: I’d given it up for lost, somewhere in the mountains.', att: 20 },
          '*': { say: 'Ruth thanks you prettily.\n@ruth: But you must keep it, my dear. I have too many things already.', att: 0, keep: false }
        },
        react: { thank: 'Ruth inclines her head, feather and all.', hug: 'Ruth pats your cheek.\n@ruth: You’re a dear. And much too familiar.' },
        topics: {
          pearls: { label: 'Her pearls', nouns: 'pearls, necklace, string of pearls', say: 'Ruth touches her pearls.\n@ruth: They were a present, a long time ago. They’ve been on every one of my last Fridays.' },
          collar: { label: 'Her fur collar', nouns: 'fur collar, collar, fur, coat, plum coat', say: '@ruth: The coat is older than the director, and the collar is older than the coat, and both are perfectly good.' },
          cachous: { label: 'Violet cachous', nouns: 'cachous, violets, sweets, violet', say: '@ruth: Have a violet cachou, my dear.\nShe offers you one from a little silver box. It tastes like a flower would taste, if it had been to finishing school.' },
          seaholm: { label: 'Seaholm on a Saturday', nouns: 'saturday, promenade, seaholm saturday, hotel', say: '@ruth: I spend every last Saturday on the promenade at Seaholm, with a cup of chocolate and a bench and the sea, and then I take the train home. I’ve done it so long the bench has my shape.' },
          age: { label: 'Her real age', nouns: 'age, how old, eighty, birthday', secret: 2, deflect: '@ruth: A lady is the age she says she is. And that is eighty.', say: 'Ruth leans in.\n@ruth: I’m eighty-three. I’ve been eighty for three years. And if you tell anyone, I shall write to the Company about you.' }
        }
      },
      lotte: {
        role: 'the schoolteacher',
        attitude: 1,
        likes: 'keepsake shell paper picture fruit',
        dislikes: 'spirits tobacco',
        smell: 'chalk dust, wet wool and pencil shavings',
        height: 'about your height, with a pencil in her hair that adds an inch',
        self: '@lotte: I teach Class 3 at Ashby. Twenty-two children. And I’ve never been further from home than Tallow!',
        weather: '@lotte: The children asked me what weather the sea has. I told them I’d find out.',
        knows: {
          viktor: '@lotte: I don’t know the director. But the children’s fathers mostly work for him, one way or another.',
          ilse: '@lotte: Ilse is the first person I’ve met tonight who didn’t ask me why a schoolteacher would travel alone.',
          arvid: '@lotte: The children wave to the engine every afternoon when it passes the school, and the driver always waves back.',
          anton: '@lotte: I saw the fireman at Tallow. He had a smudge on his face that nobody had told him about. I didn’t tell him either.',
          linnea: '@lotte: The director’s secretary has the most beautiful handwriting! I saw it on a luggage label and wanted to show it to the class.',
          casimir: '@lotte: The steward sent me a slice of pudding in the day coach and wouldn’t take any money for it.',
          moritz: '@lotte: The guard told me the sea would be on the left. I’ve been sitting on the left ever since.',
          greta: '@lotte: An attendant I’ve never met sent me a blanket. I don’t know how to thank her.',
          ruth: '@lotte: The old lady with the feather has told me everything there is to know about the sea. None of it was helpful.',
          hugo: '@lotte: The man in the fedora looked at my paper gull as if it might be worth something.'
        },
        gift: {
          drawing: { say: 'Lotte takes the drawing and laughs out loud.\n@lotte: It’s Bertil’s! He must have tucked it in my bag.\nShe holds it to her chest a moment.', att: 20 },
          keepsake: { say: 'Lotte holds it up to the light.\n@lotte: This is going in the class museum, on the windowsill, with the bird’s egg and the Roman coin that isn’t.', att: 20 },
          '*': { say: '@lotte: Thank you! I’ll find a place for it.\nShe finds one, which is back in your hand.', att: 0, keep: false }
        },
        react: { thank: '@lotte: You’re very welcome.\nIt comes out in her teacher’s voice, and she laughs at herself.', hug: 'Lotte hugs you back, hard, the way children hug.' },
        topics: {
          gull: { label: 'Her paper gull', nouns: 'paper gull, gull, lapel, folded gull', say: '@lotte: A boy called Bertil folded the paper gull for me, and made me promise to show it the real ones.' },
          ashby: { label: 'Ashby', nouns: 'ashby, village, schoolhouse, home', say: '@lotte: Ashby is a mill, a chapel, a school and a railway halt. The train’s the most exciting thing that happens in it, twice a day.' },
          pencil: { label: 'The pencil in her hair', nouns: 'pencil, hair, knot, bun', say: 'Lotte pats the pencil in her hair.\n@lotte: I’ve lost four pencils this week, and found them all there.' },
          cardigan: { label: 'Her cardigan', nouns: 'cardigan, knitting, wool, hand-knitted', say: '@lotte: The whole of Class 3 knitted it, a row each. That’s why one sleeve is longer and the buttons are all different.' },
          swim: { label: 'Swimming', nouns: 'swim, swimming, drown, deep water', secret: 2, deflect: '@lotte: I’ll be quite all right, thank you.\nShe looks out of the window.', say: 'Lotte’s voice goes very quiet.\n@lotte: I can’t swim. I’m a little afraid of the sea. I haven’t told the children, and I never will.' }
        }
      },
      hugo: {
        role: 'the gentleman in the private saloon',
        attitude: -1,
        likes: 'cigar spirits card',
        dislikes: 'food toy',
        smell: 'cigar smoke, bay rum and a camel-hair coat',
        height: 'a little taller than you',
        self: '@hugo: I’m a man who travels. There is very little more to say about me than that. I would much rather hear about you.',
        weather: '@hugo: I’ve seen worse weather in better places.\nHe lights a cigar about it.',
        knows: {
          viktor: '@hugo: The director is a charming man who remembers everyone’s name. In my experience, such men are worth remembering too.',
          ilse: '@hugo: The young lady with the satchel holds it like a winning hand.',
          arvid: '@hugo: The driver looked at me at Tallow as if I were a cow on the line.',
          anton: '@hugo: The fireman joined up my steam heat without a word. I gave the boy a cigar, which he seemed to find funny.',
          linnea: '@hugo: The director’s secretary is the most dangerous person on this train. She reads everything.',
          casimir: '@hugo: The steward couldn’t find me an oyster, but he found me an excellent brandy, so I forgive the man.',
          moritz: '@hugo: The young guard is an honest boy. A rarer thing than you would think.',
          greta: '@hugo: I haven’t had the pleasure. I suspect I never will.',
          ruth: '@hugo: The old lady with the feather looks at me as if she has my number. She may well have.',
          lotte: '@hugo: The schoolteacher is the only person on this train who is actually enjoying herself. I envy her.'
        },
        gift: {
          cigar: { say: 'Hugo clips the cigar, lights it, and blows a perfect ring.\n@hugo: You have more taste than I gave you credit for.', att: 12 },
          spirits: { say: 'Hugo pours two fingers and lifts his glass to you.\n@hugo: To the last train.', att: 12 },
          '*': { say: 'Hugo looks at it, then at you, and hands it back with an amused little bow.', att: 0, keep: false }
        },
        react: { thank: 'Hugo waves a hand, as if thanks were small change.', hug: 'Hugo steps neatly aside, the way a man does who has been hugged by the wrong people before.' },
        topics: {
          cigars: { label: 'His cigars', nouns: 'cigars, cigar, havana, smoking', say: '@hugo: I smoke one cigar a day, and it is usually this one.\nHe offers you the box with the air of a man who knows you will say no.' },
          patience: { label: 'Patience', nouns: 'patience, solitaire, game of patience', say: '@hugo: Patience is the only card game where you cannot lose to anyone but yourself. Which is why I prefer it.' },
          tiepin: { label: 'His tie pin', nouns: 'tie pin, pearl, tiepin', say: '@hugo: The pearl is real. So is the pin. One should always wear one real thing, so that people believe the rest.' },
          travel: { label: 'Traveling', nouns: 'travel, traveling, trains, journeys, hotels', say: '@hugo: I’ve been on every great train in the country, and some of the small ones. The Aurelia has the best pudding and the worst heating of any of them.' },
          cheat: { label: 'How he plays patience', nouns: 'cheat, cheating, cheats', secret: 1, deflect: '@hugo: A gentleman never cheats at cards.\nHe smiles in a way that settles nothing.', say: 'Hugo owns up with real pleasure.\n@hugo: I cheat at patience every single time. And I have never once caught myself at it.' }
        }
      }
    },
    // what anyone aboard can be asked about (keepers-world.js: loreOf): the stations on the line, the
    // Company, the Aurelia herself, and the people who are not on the train
    lore: {
      aurelia: {
        nouns: 'aurelia, the aurelia, the train, train, the sleeper, night sleeper, the night sleeper, 3105, number 3105',
        say: '@{who}: The Aurelia’s the night sleeper over the Gray Mountains to the sea, and has been for forty-one years. Number 3105 on the cab side, eleven carriages behind her, and this is her last run.',
        by: {
          viktor: [{ if: 'confessed', say: '@viktor: My father’s train. She did everything right tonight. It was only her director who didn’t.' }, { if: 'ch>=3', say: '@viktor: Forty-one years without losing a passenger. And on her last night…\nHe doesn’t finish.' }, '@viktor: My father’s train, every mile of her. Forty-one years over the mountain, and I mean to see her into Seaholm in style.'],
          ilse: '@ilse: Papa drove her for twenty-six years. When I was small I thought she was a person, and a little bit my sister.',
          arvid: '@arvid: Three-one-oh-five. Built for this mountain and no other, and she’s got more sense than the men who sold her.',
          linnea: '@linnea: The Aurelia is the only thing the Company owns that anybody loves. I have typed her name some thousands of times. I find I shall miss typing it.',
          ruth: '@ruth: I’ve ridden her on the last Friday of every month for forty years. She has kept every appointment I ever made with her, which is more than most men manage.',
          lotte: '@lotte: The Aurelia goes past our school, and twenty-two children run to the window. And tonight I’m inside her! I keep forgetting to sit down.',
          hugo: '@hugo: A grand old lady with drafts in her petticoats. I’m glad to have ridden her before they put her down.'
        }
      },
      mountains: {
        nouns: 'gray mountains, the gray mountains, mountains, the mountains, mountain, the mountain, summit, the summit',
        say: '@{who}: The Gray Mountains: forty miles of climbing and cutting and tunnel between the valley and the sea, and snow on the tops till May. The Aurelia was built to cross them.',
        by: {
          viktor: '@viktor: My father went over the Gray Mountains on a mule with a surveyor’s level, and came back with a railway. That’s how the family tells it, anyway.',
          lotte: '@lotte: I’ve looked at the Gray Mountains from the schoolroom window every day of my life, and never once been over them. Tonight I’m going right through them!'
        }
      },
      waltz: {
        nouns: 'aurelia waltz, the aurelia waltz, waltz, the waltz',
        say: '@{who}: The old dining-car tune. There used to be a pianist who played it every night after the pudding. Nobody’s played it on this train in years.',
        by: {
          ruth: '@ruth: The Aurelia Waltz? Oh, my dear. Not yet. Ask me after dinner, when there’s a piano in the room.',
          casimir: '@casimir: The Aurelia Waltz was played in this car every night after the pudding, before my time. Ruth hums it at table one. I pretend not to hear, and then I hum it in the kitchen all night.'
        }
      },
      company: {
        nouns: 'company, the company, aurelia line company, the aurelia line company, aurelia line, the aurelia line, head office, the trustees, trustees',
        say: '@{who}: The Aurelia Line Company: the line, the trains, the head office at Corvane, and everybody who works them, until the sale goes through at Seaholm. The director’s father built it.',
        by: {
          viktor: [{ if: 'confessed', say: '@viktor: I’ve been the Company since I was fourteen. In the end I treated it as if it were mine. It never was. It was the men’s.' }, '@viktor: I’ve been the Company since I was fourteen, filling its inkwells. After tomorrow there won’t be one to be. I find I can’t imagine it.'],
          linnea: '@linnea: The Company is a board of trustees, a counting house, four hundred men and one train. After tomorrow it will be a file in a cabinet. I intend it to be a tidy one.',
          casimir: '@casimir: The Company has fed me for nineteen years, and I have fed the Company. On the whole I think I had the better of the bargain.',
          moritz: '@moritz: My grandfather, my father and me: three guards, all Company. You don’t think about it, any more than you think about the rails. And then it’s the last night.',
          ruth: '@ruth: I write to the Company once a year, and they write back, beautifully typed, and nothing whatever changes. It’s a most satisfactory arrangement.',
          hugo: [{ if: 'clue:hugo_papers', say: '@hugo: The Company declared two hundredweight in that box, and my underwriters believed it. Fine old firms are always believed. That is what makes them so expensive.' }, '@hugo: The Aurelia Line Company? A fine old firm, I’m told. One hears all sorts of things about fine old firms.']
        }
      },
      corvane: {
        nouns: 'corvane, corvane station, platform one, corvane office, corvane shed',
        say: '@{who}: Corvane’s the top of the line: Platform One under the big glass roof, the Company offices, the counting house and the engine sheds. Everything on the Aurelia starts there.',
        by: {
          viktor: '@viktor: I filled my first inkwell at Corvane. My office there has looked out at the same engine shed for forty-six years. I shall miss the view more than the office.',
          ilse: '@ilse: Corvane is home: a room over a baker’s, fourteen high desks, and the station at the end of the street. I can hear the Aurelia leave from my bed.',
          arvid: '@arvid: Corvane’s the shed, the coal stage, and the office that sends me letters. Forty-one years I’ve been pulling out of it at dusk.',
          anton: '@anton: Corvane shed’s where I cleaned engines three years, and where I keep goal on Sundays. The whole place smells of hot oil. Best smell there is.',
          linnea: '@linnea: Corvane is the head office: three floors, one lift that doesn’t, and the director’s door at the top of the stairs. I know where every paper in it is.',
          casimir: [{ if: 'clue:casimir_alibi', say: '@casimir: Corvane is where the man I owe keeps his office. I have walked the long way round it for a year.' }, '@casimir: Corvane sends the Aurelia her bread, her ice and her steward. I keep a room there, over a tailor’s, and I am hardly ever in it.'],
          moritz: '@moritz: Corvane’s where the guards sign on, at the little window by the parcels office. I’ve signed on there every night for five years. Tonight was the last time.',
          greta: '@greta: Corvane’s where I take the linen on clean and hand it in dirty. Thirty years, and the laundry still miscounts the pillowcases.',
          ruth: '@ruth: I live four streets from Corvane station, and I walk to it on the last Friday of every month, rain or shine. Cabs are for people who are late.',
          hugo: [{ if: 'clue:hugo_papers', say: '@hugo: The letter that brought me came from Corvane, from the counting house. I should have gone there and weighed that box myself, instead of waiting for it at Tallow.' }, '@hugo: Corvane? A fine old railway town, I’m told. I came up the valley myself, and joined at Tallow.']
        }
      },
      counting_house: {
        nouns: 'counting house, the counting house, corvane counting house, the corvane counting house, counting-house',
        say: '@{who}: The counting house is the Company’s money office at Corvane: fourteen clerks at high desks, the books, the wages, and the strongbox sealed there before it comes aboard.',
        by: {
          viktor: [{ if: 'confessed', say: '@viktor: I sealed the box there on the 8th, alone, after hours, with what was left in it. Fourteen clerks, and only one of them ever added it up.' }, '@viktor: Fourteen clerks at high desks, and not one of them has ever let a penny go astray. Emmerich’s girl is one of them, and the cleverest.'],
          linnea: [{ if: 'clue:linnea_letter', say: '@linnea: The director sealed the box there himself, on the 8th, after hours. I wrote it in the day book because he told me to. I have been thinking about that ever since.' }, '@linnea: The counting house keeps the books; I keep the letters. We are very polite to one another.'],
          hugo: [{ if: 'clue:hugo_papers', say: '@hugo: A clerk at the counting house wrote to my underwriters and signed with one initial. Brave of her. Braver than the rest of us.' }, '@hugo: Counting houses are not my line, inspector. Wine is my line.']
        }
      },
      tallow: {
        nouns: 'tallow, tallow junction, the junction, junction, tallow platform',
        say: '@{who}: Tallow Junction is where the mountain line leaves the valley: water, coal, a refreshment room, a man selling chestnuts, and thirty-five minutes in the sleet before the climb.',
        by: {
          viktor: '@viktor: Tallow always wants something. Water, coal, and tonight a private saloon for a gentleman from the city. Thirty-five minutes, if everyone’s quick.',
          ilse: [{ if: 'departed_tallow', say: '@ilse: I sat on a bench at Tallow with the schoolteacher and a bag of chestnuts, and watched the sleet come down through the lamps. Then the whistle went, and I walked back along the platform to find my carriage.' }, '@ilse: Papa used to buy me chestnuts on the platform at Tallow, from a man with a brazier. I wonder if he’s still there.'],
          arvid: '@arvid: Water, twelve ton of coal, and then one in forty for eleven miles. I like Tallow for what comes after it.',
          anton: [{ if: 'departed_tallow', say: '@anton: We coaled at Tallow, twelve tons, smooth as you like. I was up to my knees in the tender the whole stop.' }, '@anton: We coal at Tallow, twelve tons, and take water. Thirty-five minutes, and I spend thirty of them up to my knees in the tender.'],
          casimir: [{ if: 'clue:casimir_alibi', say: '@casimir: Tallow is where a man in a wet hat reminded me what I owe. I gave him my word, which he did not want, and went back to my soup.' }, '@casimir: Tallow sends us the trout for the second course, and takes in exchange the steward’s good temper. Thirty-five minutes of doors banging and passengers wanting cocoa.'],
          moritz: [{ if: 'clue:moritz_swap', say: '@moritz: Tallow is where I changed the plates. I keep going back over it, every screw.' }, '@moritz: Tallow’s a junction, so there’s shunting and lamps and the yard foreman shouting. It’s the one stop where I feel like a proper guard.'],
          ruth: '@ruth: Tallow Junction. Twelve minutes late in 1911, eight in 1922, and never once early. I get down and walk the platform, for my circulation.',
          lotte: [{ if: 'departed_tallow', say: '@lotte: Tallow was the furthest I’d ever been, until tonight. Everything since has been new. Even the sleet looks different.' }, '@lotte: Tallow’s the furthest I’ve ever been! We came on the school outing once, to see the engine works. Tonight I’m going right past it.'],
          hugo: '@hugo: Tallow is where I joined, by arrangement. A junction is a fine place to join a train: everybody is busy with somebody else.'
        }
      },
      tunnel: {
        nouns: 'long tunnel, the long tunnel, tunnel, the tunnel',
        say: [{ if: 'clue:ilse_story', say: '@{who}: The Long Tunnel. Nine minutes of dark and smoke under the summit, and nobody went out of any window in it after all.' }, { if: 'ch>=3', say: '@{who}: The Long Tunnel: nine minutes of dark under the summit, at a crawl while they mend the lining. They’re saying that’s where she went out of the window.' }, '@{who}: The Long Tunnel goes under the summit about midnight: nine minutes of dark and smoke. They’re mending the lining, so we crawl through it at ten miles an hour.'],
        by: {
          viktor: [{ if: 'confessed', say: '@viktor: I stood at the coal door in the dark, where my father used to stand and listen to the mountain, and I put the last of the money in the coal. I didn’t hear the mountain at all.' }, '@viktor: Nine minutes under the summit. My father rode the footplate through it on every run he took, so he could hear the mountain. I was eight the first time he took me.'],
          arvid: '@arvid: Nine minutes of dark and smoke at a walking pace, while they mend the lining. You can hear the mountain thinking about you.'
        }
      },
      seaholm: {
        nouns: 'seaholm, seaholm station, seaholm harbor, end of the line, the end of the line',
        say: '@{who}: Seaholm’s the end of the line: the harbor, the promenade and the big hotels, with the sea in front of all of it. Twenty-five past six, if the mountain lets us.',
        by: {
          viktor: [{ if: 'confessed', say: '@viktor: I meant to stand on the platform at Seaholm and shake the auditors’ hands. I shall still meet them. It will be a shorter conversation than I planned.' }, '@viktor: Seaholm at dawn: the trustees and the auditors on the platform, and everything settled in daylight. Then the Aurelia goes into the shed, and I go home.'],
          ilse: '@ilse: The auditors are waiting at Seaholm. I’d still like to get there. I’d like to put it into their hands myself.',
          arvid: [{ if: 'whistle_back', say: '@arvid: Seaholm. She’ll sing at Seaholm, in her own voice. Then they can do what they like.' }, '@arvid: Seaholm’s where they’ll cut her up and sell the brass by the pound. Twenty-five past six, on time, for the photographers.'],
          anton: [{ if: 'clue:anton_ship', say: '@anton: There’s a ship out of Seaholm at noon. I’ve got the ticket. I just haven’t got the words for Arvid yet.' }, '@anton: Seaholm’s the end of the line. I’ve never seen much of it but the coal stage and the ticket office.\nHe goes a little red, for no reason you can see.'],
          linnea: '@linnea: Seaholm is where the trustees and the auditors meet us at dawn. I have their names typed in triplicate, and their wives’ names, in case.',
          casimir: '@casimir: Seaholm is a town full of grand hotels where the soup is always cold and the waiters are always sorry. I have known it a long time.',
          moritz: '@moritz: Seaholm’s where the guard hands in his journal and his lamps. I’ve been practicing what I’ll say. It’s only “Aurelia, in,” but I want to say it right.',
          greta: '@greta: Seaholm’s where I strip sixteen beds and make them up again for the run home. Thirty years, and I’ve never once seen it in daylight. This time I suppose I shall.',
          lotte: '@lotte: Seaholm! I’ve only ever seen it on a postcard. The children want to know if the houses are made of shells. I’ve promised to look.',
          hugo: [{ if: 'clue:hugo_papers', say: '@hugo: At Seaholm the underwriters will want my report. I had rather hoped it would be a dull one.' }, '@hugo: Seaholm has a thirst, inspector, and I have the wines for it. And the sea, of course, if one cares for that sort of thing.']
        }
      },
      marrow: {
        nouns: 'marrow, marrow halt, the marrow board, marrow board',
        say: [{ if: 'clue:ilse_story', say: '@{who}: Marrow Halt, where the slip coach went with the young lady asleep in it. Thank God for old Joachim and his truck.' }, '@{who}: Marrow Halt is up past the tunnel: a platform, a lamp and a stationmaster. The slip coach comes off for it at half past one. Nobody’s booked there tonight.'],
        by: {
          viktor: [{ if: 'confessed', say: '@viktor: A quiet coach and a quiet halt. I told myself it was a kindness. It was only quiet.' }, { if: 'clue:ilse_story', say: '@viktor: Marrow. Thank God. Thank God she’s safe.\nHe says it twice, as if once might not hold.' }, '@viktor: Marrow Halt: a platform, a lamp and old Joachim, who has caught every slip coach for thirty years. We slip one there every night, whether anybody wants it or not. Tradition.'],
          ilse: '@ilse: Marrow Halt is a lamp in the dark, from the train. Papa used to say it was the loneliest platform on the line.'
        }
      },
      joachim: {
        nouns: 'joachim, old joachim, marrow stationmaster, the stationmaster at marrow',
        say: [{ if: 'clue:ilse_story', say: '@{who}: Old Joachim at Marrow found the young lady asleep in the slip coach and drove her down to Gull Halt himself. Thirty years at that halt, and that’s what he’ll be remembered for.' }, '@{who}: Old Joachim keeps Marrow Halt: a lamp, a platform and thirty years of catching slip coaches. I don’t believe he’s ever missed one.'],
        by: {
          moritz: [{ if: 'clue:ilse_story', say: '@moritz: Old Joachim found her. Asleep, safe, in D7. I could kiss him. I might.' }, '@moritz: Old Joachim’s caught every slip coach I ever slipped, and my father’s before me. He chocks the wheels and rings his bell, and he’s never once told me a slip was a good one.'],
          lotte: [{ if: 'clue:ilse_story', say: '@lotte: The old man with the truck, who brought Ilse down to the sea? I’d like to shake his hand. I’d like to tell the children about him.' }, '@lotte: I don’t think I’ve met him. Is he on the train? I’ve only met about half of it.'],
          hugo: [{ if: 'clue:ilse_story', say: '@hugo: The stationmaster who drove the young lady down out of the hills? I should like to buy that man a drink.' }, '@hugo: I don’t know the gentleman, inspector. I only joined this railway at Tallow.']
        }
      },
      fellgate: {
        nouns: 'fellgate, fellgate box, fellgate station, fellgate cutting, fellgate signal box',
        say: [{ if: 'ch>=3 ch<=4', say: '@{who}: Fellgate: a signal box on a long curve high in the mountains, one lamp, and us held at it till five. There are worse places to be stuck. Not many.' }, '@{who}: Fellgate is the signal box on the long curve past the summit, with a telegraph up and down the line. It’s always sleeting at Fellgate. It was sleeting the day they opened it.'],
        by: {
          ruth: [{ if: 'ruth_coin', say: '@ruth: Tobias’s box. I wave at it every time, coming and going, and I shall wave at it this morning, though there’s a stranger in it now.' }, '@ruth: Fellgate. A signal box on a curve, and a great deal of weather. I always wave at the box as we pass. Don’t ask me why, my dear. Not yet.'],
          greta: '@greta: Fellgate’s a cutting and a curve and a signal box, and it’s always sleeting. I know every yard of it.\nShe puts her hand flat on the pantry wall a moment, and doesn’t explain.',
          moritz: '@moritz: Fellgate box is past the summit, on the curve. Every train on the line is wired through it, and the signalman there has never once been asleep. He says.'
        }
      },
      gull_halt: {
        nouns: 'gull halt, gull halt station, the last halt, the water stop, last water stop',
        say: [{ if: 'ch>=5', say: '@{who}: Gull Halt, the last water stop before the sea. Smell that? Salt. We’re nearly there.' }, '@{who}: Gull Halt is the last water stop before the sea, at twenty to six. One platform, one lamp, and the first smell of salt.'],
        by: {
          ruth: '@ruth: Gull Halt is where you first smell the sea. Emmerich used to let his little girl ring the station bell there, both hands on the rope. I don’t suppose she remembers.',
          ilse: '@ilse: Papa used to let me ring the bell at Gull Halt. Both hands on the rope, and the gulls going up like paper.'
        }
      },
      ashby: {
        nouns: 'ashby, ashby road, ashby curve, ashby halt, ashby road station',
        say: '@{who}: Ashby’s a mill, a chapel, a school and a halt, down in the valley before the climb. Half the men on this line were born within a whistle of it.',
        by: {
          arvid: [{ if: 'arvid_whistle', say: '@arvid: My wife stood at our gate at Ashby every night we passed, with a lamp, listening for the chime. That’s all Ashby is to me now. A gate.' }, '@arvid: Ashby’s home. A mill, a chapel, and a gate by the line I still look at when we pass.\nHe doesn’t say anything more about it.'],
          anton: '@anton: My mother’s at Ashby, three doors from the chapel. Half the crews on this line come from Ashby. You can hear the engine go by in every kitchen.',
          casimir: '@casimir: The Ashby curve is the worst on the line for soup. In nineteen years I have lost eleven tureens and a bishop’s hat to it.'
        }
      },
      emmerich: {
        nouns: 'emmerich, papa',
        say: '@{who}: Emmerich? Ilse’s father. He drove the Aurelia twenty-six years, and he’s been gone ten. Arvid fired for him; Arvid’s the one to ask.',
        by: {
          viktor: '@viktor: Emmerich drove for my father, and then for me, twenty-six years on the Aurelia. The best driver this line ever had, and the most honest man I ever knew.',
          ilse: '@ilse: Papa drove the Aurelia twenty-six years, and paid into the fund with every mile. I keep thinking he’d have known what to do tonight.',
          arvid: '@arvid: Emmerich. Papa, the lass called him, riding up here on his knee. Best driver I ever fired for.',
          ruth: '@ruth: Emmerich was Ilse’s father, and her papa, and a lovely man. He drove the Kestrel before the Aurelia, and let his little girl ring the bell at Gull Halt.',
          lotte: [{ if: 'departed_tallow', say: '@lotte: Ilse’s father. She told me about him at Tallow, over the chestnuts: he drove the Aurelia, and let her ride up front.' }, '@lotte: I don’t know the name, I’m afraid. One of the drivers? Everybody on this train seems to belong to the railway except me.'],
          hugo: '@hugo: Before my time and off my line, inspector. Though I gather the young lady’s father was a driver here, and well thought of.'
        }
      },
      kestrel: {
        nouns: 'kestrel, the kestrel, number nine, the number nine, old number nine',
        say: '@{who}: The Kestrel was Emmerich’s old engine, the Number Nine, before he had the Aurelia. Arvid fired her; he’s the one to ask.',
        by: {
          arvid: '@arvid: The Number Nine. Green, with a brass bird on her dome, and Emmerich at her regulator. I fired her eleven years.',
          ruth: '@ruth: The Kestrel! The old Number Nine, green as a beetle, with a brass bird on her dome. Emmerich drove her before the Aurelia, and polished that bird on Sundays.',
          ilse: '@ilse: Papa’s first engine. Green, with a brass bird on her dome. He loved her more than was sensible, and he’d say so.',
          lotte: '@lotte: A kestrel’s a little hawk that hangs over the hedges at Ashby. Was there an engine called that? The children would love it.',
          hugo: '@hugo: An engine, I take it. I know wines, inspector, not engines.'
        }
      },
      tobias: {
        nouns: 'tobias',
        say: '@{who}: Tobias? Ask Ruth, the lady with the feather. She remembers everybody who ever worked this line.',
        by: {
          ruth: [{ if: 'ruth_coin', say: '@ruth: Tobias was the signalman at Fellgate, and the best dancer on the mountain. He’s been gone twenty years, and I still wave at his box.' }, '@ruth: Tobias? …Ask me again when somebody plays the Aurelia Waltz, my dear.']
        }
      },
      annelie: {
        nouns: 'annelie',
        say: '@{who}: Annelie? There’s a girl of that name in the booking office at Ashby Road, I believe. I couldn’t tell you more than that.',
        by: {
          moritz: 'Moritz goes scarlet.\n@moritz: Annelie sells tickets at Ashby Road, and she’s the only person who ever laughs at my jokes on purpose. Please don’t tell anybody. Not till Tuesday.',
          anton: '@anton: Annelie at Ashby Road? Moritz has been buying tickets he doesn’t need off her for a year. He thinks nobody’s noticed.',
          lotte: '@lotte: Annelie at the Ashby Road booking office? She sold me my ticket, and wished me a happy sea. She’s lovely.',
          hugo: '@hugo: The name means nothing to me. Though I should guess, from the way you ask, that it means a great deal to somebody.'
        }
      },
      bertil: {
        nouns: 'bertil',
        say: '@{who}: Bertil? Not a name I know. One of the schoolteacher’s class, perhaps; she talks about them all.',
        by: {
          lotte: '@lotte: Bertil is seven, and folds paper better than I do. He made my gull, and made me promise to show it the real ones. He draws trains on everything, mostly this one.'
        }
      }
    },
    // capitalized, but not a name: “the Roman coin that isn’t”
    notNames: 'Roman',
    items: {
      orders_a: { of: 'paper', size: [21, 30, 0.1], kg: 0.01 },
      orders_b: { of: 'paper', size: [21, 30, 0.1], kg: 0.01 },
      key_front: { of: 'steel', size: [12, 4, 1], kg: 0.12 },
      key_rear: { of: 'steel', size: [12, 4, 1], kg: 0.12 },
      lamp_a: { of: 'brass', size: [16, 16, 28], kg: 1.3 },
      lamp_b: { of: 'brass', size: [16, 16, 28], kg: 1.3 },
      box_key_d: { of: 'iron', size: [14, 3, 1], kg: 0.1 },
      box_key_g: { of: 'brass', size: [14, 3, 1], kg: 0.1 },
      ticket_scraps: { of: 'card', size: [4, 3, 0.1], kg: 0.004 },
      weigh_ticket: { of: 'card', size: [12, 6, 0.1], kg: 0.003 },
      ilse_copy: { of: 'paper', size: [10, 15, 0.4], kg: 0.005 },
      tea_chit: { of: 'paper', size: [6, 4, 0.1], kg: 0.001 },
      hugo_card: { of: 'card', size: [9, 5, 0.1], kg: 0.003 },
      reply_tape: { of: 'paper', size: [90, 1.5, 0.1], kg: 0.004 },
      money_bag: { of: 'canvas', size: [30, 20, 12], kg: 1.6 },
      ledger_page: { of: 'paper', size: [30, 40, 0.1], kg: 0.01 },
      old_coin: { of: 'silver', size: [2.5, 2.5, 0.2], kg: 0.008 },
      class_letter: { of: 'paper', size: [16, 11, 0.5], kg: 0.02 },
      sea_jar: { of: 'glass', size: [8, 8, 12], kg: 0.3 },
      sea_jar_full: { of: 'glass', size: [8, 8, 12], kg: 0.85 }
    },
    features: {
      cab_plate: { of: 'brass', size: [60, 2, 20], kg: 12 },
      cab_locker: { of: 'tin', size: [40, 25, 50], kg: 9 },
      whistle_seat: { of: 'brass', size: [8, 8, 12], kg: 1.5 },
      trunks: { of: 'leather', size: [90, 50, 50], kg: 22 },
      stove: { of: 'iron', size: [40, 40, 70], kg: 60 },
      saloon_door: { of: 'wood', size: [80, 6, 200], kg: 40 },
      hugo_folder: { of: 'leather', size: [35, 25, 3], kg: 0.6 },
      a_typewriter: { of: 'steel', size: [40, 35, 25], kg: 14 },
      photo: { of: 'paper', size: [30, 2, 40], kg: 1 },
      viktor_coat: { of: 'wool', size: [60, 10, 120], kg: 2.2 },
      silver: { of: 'silver', size: [100, 40, 120], kg: 60 },
      piano: { of: 'wood', size: [150, 60, 130], kg: 220 },
      table_lamps: { of: 'brass', size: [15, 15, 35], kg: 1.2 },
      place_cards: { of: 'card', size: [8, 5, 0.1], kg: 0.003 },
      gong: { of: 'brass', size: [40, 10, 60], kg: 6 },
      strongbox: { of: 'iron', size: [60, 40, 35], kg: 15, verbs: { weigh: 'It is bolted to the van floor. You could no more put it on a pair of scales than put the van on them.', boost: 'You get your fingers under the lip and heave. It is bolted to the floor, and stays there.', push: 'It is bolted to the floor. It does not even rock.', pull: 'It is bolted to the floor. It does not even rock.', shake: 'It is bolted to the floor. You shake yourself instead, slightly.' } },
      seals: { of: 'wax', size: [4, 4, 0.5], kg: 0.01 },
      manifest: { of: 'paper', size: [22, 33, 1], kg: 0.3 },
      door_plates: { of: 'ceramic', size: [10, 0.5, 6], kg: 0.1 },
      upper_berth: { of: 'wood', size: [190, 70, 15], kg: 30 },
      indicator: { of: 'brass', size: [60, 8, 40], kg: 8 },
      tea_tray: { of: 'wood', size: [60, 40, 5], kg: 2 },
      night_lock: { of: 'steel', size: [10, 4, 12], kg: 1 },
      slip_lever: { of: 'iron', size: [15, 30, 120], kg: 40 },
      slip_log: { of: 'paper', size: [25, 35, 5], kg: 1.5 },
      journal: { of: 'paper', size: [22, 30, 3], kg: 0.8 },
      stores_locker: { of: 'steel', size: [60, 40, 150], kg: 70 },
      rear_door: { of: 'wood', size: [80, 6, 200], kg: 40 },
      slip_hook: { of: 'iron', size: [40, 15, 30], kg: 35 },
      d_plates: { of: 'ceramic', size: [10, 0.5, 6], kg: 0.1 },
      running_sheet: { of: 'paper', size: [21, 30, 0.1], kg: 0.01 },
      drawbar: { of: 'iron', size: [60, 20, 20], kg: 90 },
      steam_hoses: { of: 'rubber', size: [80, 8, 8], kg: 8 },
      chestnuts: { of: 'iron', size: [90, 60, 100], kg: 60, verbs: { buy: { text: 'You hand over a coin. The chestnut seller tips a scoop of hot chestnuts into a twist of tonight’s newspaper and sets it on the edge of the cart for you, without a word.', reveals: 'chestnut_twist', again: 'You have bought your chestnuts. The seller nods at you, but his scoop stays in the pan.' } } },
      telegraph_window: { of: 'brass', size: [80, 10, 80], kg: 30 },
      blackboard: { of: 'wood', size: [120, 3, 90], kg: 12 },
      c_board: { of: 'ceramic', size: [40, 2, 50], kg: 3 },
      code_book: { of: 'paper', size: [15, 22, 4], kg: 0.6 },
      morse_card: { of: 'paper', size: [15, 22, 0.1], kg: 0.01 },
      telegraph_key: { of: 'brass', size: [15, 8, 6], kg: 0.8 },
      sounder: { of: 'brass', size: [15, 10, 10], kg: 1.2 },
      signal_note: { of: 'paper', size: [12, 8, 0.1], kg: 0.002 },
      oil_lamps: { of: 'tin', size: [20, 20, 30], kg: 2 },
      truck: { of: 'steel', size: [400, 170, 180], kg: 1500 }
    },
    eggs: [
      { say: ['all aboard', 'shout all aboard', 'call all aboard'], text: 'You call it down the corridor in your best guard’s voice. Somewhere, a door opens, a head looks out, decides you are not the guard, and goes back in.' },
      { say: ['tickets please', 'tickets', 'show ticket', 'show my ticket'], text: 'You are an inspector of the Aurelia Line. Your ticket is the badge on your coat, and nobody has ever asked to see it.' },
      { say: ['pull the communication cord', 'pull communication cord', 'pull the cord', 'pull emergency cord', 'pull the emergency cord', 'stop the train'], text: 'Your hand goes up to the communication cord and stays there. Five pounds penalty for improper use, says the little plate beside it, and the Aurelia has never once been stopped by a passenger in forty-one years. You put your hand down.' },
      { say: ['choo choo', 'toot toot', 'chuff chuff', 'woo woo'], text: 'You make the noise, under your breath. Underneath you, the Aurelia makes it properly.' },
      { say: ['mind the gap'], text: 'There is no gap on the Aurelia. There is a step, and a brass handrail, and a man in a cap to take your elbow.' },
      { say: ['hum', 'hum a tune', 'hum the waltz', 'whistle', 'whistle a tune', 'sing'], text: 'You hum something with a curve in it. The wheels pick up the beat and carry it a little way before they lose interest.' },
      { say: ['drive the train', 'take the controls', 'drive the engine'], text: 'Driving the Aurelia takes forty years and Arvid. You have neither, and Arvid would have something to say.' },
      { say: ['jump off the train', 'jump off', 'jump out of the window', 'jump from the train'], text: 'You look out at the dark going past at forty miles an hour, and think about it for exactly as long as it deserves.' },
      { say: ['eat the pudding', 'eat pudding', 'finish the pudding', 'order pudding'], text: 'You think of the Aurelia pudding, which nobody has ever finished, and feel a long, slow respect for it.' },
      { say: ['pay the bill', 'ask for the bill', 'call for the bill', 'tip the waiter', 'tip the steward'], text: 'You reach for coins. On the Aurelia’s last night, every waiter in the car is suddenly looking somewhere else.' },
      { say: ['listen to the wheels', 'listen to the train', 'listen to the rails'], text: 'Clickety-clack, clickety-clack, and under it the long low note of the whole train, the sound you will hear in your sleep for a week.' },
      { say: ['dance', 'waltz', 'dance a waltz'], text: 'You take a turn about the floor with nobody, one-two-three, and the train takes the curve with you.' },
      { say: ['buy a ticket', 'buy ticket', 'book a seat'], text: 'There will be no more tickets for the Aurelia after tonight. The booking office at Corvane has already taken down its sign.' },
      { say: ['rob the train', 'rob the company', 'steal the money', 'rob the strongbox'], text: 'You are the inspectors. That is rather the other side of the business.' },
      { say: ['goodbye aurelia', 'farewell aurelia', 'goodbye train', 'say goodbye'], text: 'You put your hand flat on the nearest brass rail, the way the old staff do, and say it quietly. The rail is warm.', if: 'ch>=5' },
      { say: ['count to eleven', 'count to twelve'], text: 'One, two, three, all the way up. Numbers are easy. It is carriages that are hard.' },
      { say: ['salute', 'salute the train', 'salute the engine'], text: 'You salute. A Company inspector’s salute is two fingers to the cap brim, and the Aurelia has earned it.' },
      { say: ['smoke', 'smoke a cigar', 'light a cigar', 'light a pipe'], text: 'You are on duty. Inspectors do not smoke on duty, not even on the last night, not even if the gentleman in the saloon offers.' },
      { say: ['look out of the window', 'look out the window', 'look outside', 'gaze out of the window'], text: 'You look out. Your own face looks back from the glass, and behind it, whatever this hour of the journey has to offer.' },
      { say: ['what time is it', 'check the time', 'what is the time'], text: 'Railway time is whatever the guard’s watch says, and the guard’s watch has never been wrong. Ask Moritz.' },
      { say: ['help me', 'i give up', 'i am lost'], text: 'An inspector is never lost. An inspector is merely between stations. Look about you, talk to the staff, and read everything.' }
    ]
  };
  root.__KeepersWorlds = root.__KeepersWorlds || {};
  root.__KeepersWorlds.aurelia = W;
  if (typeof module !== 'undefined' && module.exports) module.exports = W;
})(typeof window !== 'undefined' ? window : globalThis);
