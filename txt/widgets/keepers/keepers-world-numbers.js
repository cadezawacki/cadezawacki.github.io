/* The world of "The Three O’Clock Voice" (keepers-story-numbers.js): what is in its rooms, and who its people are. */
(function (root) {
  'use strict';

  // Rune’s desk drawer sticks shut until the story opens it (the flag drawer_open); what is inside
  // answers to its name all along, but cannot be handled until then.
  var SHUT = [{ if: '!drawer_open', say: 'That is in Rune’s desk drawer, and the drawer is shut. (*open drawer*.)' }];
  var INDRAWER = { take: SHUT, feel: SHUT, smell: SHUT, taste: SHUT, weigh: SHUT, measure: SHUT, read: SHUT, count: SHUT, shake: SHUT, throw: SHUT, cut: SHUT, burn: SHUT, use: SHUT };

  var W = {
    implicit: false,

    // The sky, chapter by chapter: a low gray dusk; a windy first night; a gray Friday with the glass
    // falling; the storm; the clear, star-thick longest night; a long gray dawn without a sun.
    weather: [
      { is: 'clear', if: 'ch=4', temp: 'freezing', note: 'The storm has blown itself out.',
        sky: 'A hard clear sky, scoured clean by the storm.',
        night: 'A clear, enormous night, thick with stars, with the cold coming down out of it like something poured.',
        inside: 'Through the glass, stars, more of them than you have ever seen, and frost already starting at the corners.' },
      { is: 'storm', if: 'ch=3', temp: 'cold',
        sky: 'Black cloud going over at a run, lit white from inside, and the rain coming sideways off the sea.',
        night: 'A sky that shows itself only when the lightning does, and then shows far too much.',
        inside: 'The rain hits the glass in handfuls. Every few seconds the window goes white, and the room jumps.' },
      { is: 'overcast', if: 'ch=2', temp: 'cold',
        sky: 'A low gray lid on the island, sagging a little lower every hour. Out over the sea to the southwest it has gone the color of a bruise.',
        inside: 'Gray light, the color of dishwater, and getting no brighter.' },
      { is: 'wind', if: 'ch=1', temp: 'cold',
        night: 'A black night with the wind going through it. Cloud races over now and then and puts out the few stars.',
        inside: 'Black glass, and your own face in it, and behind your face the red lamps of the mast.' },
      { is: 'overcast', temp: 'cold',
        sky: 'A low gray sky, close enough to touch from the hill, with the light already draining out of it.',
        night: 'No moon, no stars: the dark, close overhead, and the mast’s red lamps hung in it.',
        inside: 'The light through the glass is gray and going.' }
    ],

    rooms: {
      // ------------------------------------------------------------ the shore
      jetty: {
        terrain: { like: 'jetty', ground: 'stone' },
        listen: 'water working at the stones, the Sula’s fenders creaking, gulls, and very high and thin from the hill, the wires',
        smell: 'salt, weed, diesel and fish',
        things: {
          ladder: { is: 'ladder', name: 'iron ladder', also: 'ladder, rungs', of: 'iron', size: [45, 10, 400], kg: 60, take: false, fixedText: 'It is set into the stone with iron pins as thick as your wrist.', desc: 'An iron ladder set into the face of the jetty, going down to the water. The rungs are worn bright on top and furred green below the tide line.', feel: 'cold iron, wet and gritty with salt', verbs: { climb: 'You go down three rungs, look at the water, and come back up. The Sula is not going anywhere, and nor are you.' } },
          bollard: { cls: 'Fixture', name: 'iron bollard', also: 'bollard, post, mooring post', of: 'iron', size: [30, 30, 60], kg: 120, desc: 'A squat iron bollard, its waist polished silver by a century of ropes. The Sula’s bow line is made fast round it in a hitch you could not undo with a crowbar.', verbs: { kick: 'You kick the bollard. It has been kicked by better, and by boats.', sit: 'You sit on the bollard a minute, out of the worst of the wind. It is very cold, and it was here first.' } },
          lines: { is: 'rope', name: 'mooring lines', also: 'lines, ropes, warps, bow line', many: true, take: false, fixedText: 'They are holding the Sula. You leave them to it.', desc: 'The Sula’s lines, doubled and stiff with salt, running from the bollard down to her bow and stern. They creak when she pulls.', sound: 'The lines creak, slacken and creak again as the Sula leans on them.' },
          fish_box: { is: 'crate', name: 'fish box', also: 'fish box, box, fishbox, crate', of: 'wood', size: [60, 40, 25], kg: 4, desc: 'A wooden fish box, empty, stenciled RASK in black, scaled and silvered inside with a lifetime of herring.', smell: 'fish, old and new together', under: { text: 'You tip up the fish box. Underneath, out of the wind, a stub of red crayon worn down to a nub.', reveals: 'crayon', again: 'Only wet stone, and a few silver scales.' } },
          crayon: { cls: 'Prop', name: 'red crayon', also: 'crayon, stub, red stub', of: 'wax', size: [3, 1, 1], kg: 0.005, hidden: true, tags: 'toy keepsake', desc: 'A stub of red wax crayon, worn down almost to nothing on one side, the way you would wear it coloring in small round things, one after another. Lamps, perhaps.', smell: 'wax and childhood', taste: 'wax and nothing, which is what children find out every time' },
          creel: { cls: 'Container', name: 'lobster creel', also: 'creel, lobster pot, pot, trap', of: 'wicker', size: [60, 40, 35], kg: 3, holds: 20, desc: 'A creel of tarred netting over bent hazel, with a broken door. Somebody means to mend it, and has meant to for some time.', smell: 'tar, weed and old bait' },
          gulls: { is: 'bird', name: 'gulls', also: 'gull, gulls, seagulls, herring gulls, birds', many: true, take: false, fixedText: 'They see your hand coming from a mile off.', desc: 'Herring gulls, a dozen of them, standing into the wind along the jetty wall with their eyes half shut, like old men at a bus stop. Every so often one of them complains.', sound: 'A long, insulted laugh, taken up one by one down the wall.', pet: 'You get within a yard. The gull looks at you with a yellow eye that has seen everything, and moves a yard further off.', verbs: { feed: 'You have nothing a gull wants except your fingers. They know it, and so do you.' } },
          salt: { cls: 'Substance', name: 'salt crust', also: 'salt, crust, rime', of: 'salt', size: [100, 100, 1], kg: 0.1, take: false, fixedText: 'It comes away on your fingers, and that is all of it that comes away.', desc: 'A white crust of salt on every stone above the tide line, thick as frost.', taste: 'salt, of course, and your mouth puckers' },
          track: { is: 'path', name: 'track', also: 'track, road up, village track', desc: 'A track of mud and crushed shell, climbing north from the jetty into the village.' },
          mast: { is: 'mast', also: 'mast, aerial, red lamps, antenna', desc: 'Up on the hill above the village, the mast: a gray lattice three hundred feet tall, with its red lamps already lit against the low sky.', far: 'gray steel lattice, guy wires fanned out like the ribs of an umbrella, and a red lamp at every joint' },
          stones: { cls: 'Fixture', name: 'jetty stones', also: 'stones, stone, jetty stones, quay stones', many: true, of: 'granite', size: [500, 400, 200], kg: 99999, desc: 'Great dressed blocks of granite, laid without mortar a hundred and fifty years ago and still exactly where they were put. The sea has rounded every edge it can reach.', sound: 'Water slaps in the gaps between the stones, and sucks, and slaps again.' },
          spray: { cls: 'Substance', name: 'spray', also: 'spray, sheets of spray, sheets', of: 'seawater', size: [300, 100, 200], kg: 0, take: false, fixedText: 'It goes through your fingers and down your neck.', desc: [{ if: 'ch=3', say: 'Spray coming over the end of the jetty in sheets, white, then gray, then gone, and the next one already on its way.' }, 'Spray off the end of the jetty when a bigger wave than most comes in, flung up and blown away in rags.'], taste: 'salt, and cold, and a little diesel' },
          net_store: { cls: 'Fixture', name: 'net store', also: 'net store, shed, store, door, padlock', of: 'wood', size: [300, 250, 250], kg: 2000, desc: 'A tarred wooden net store at the root of the jetty, its door padlocked with a padlock gone solid with rust. Whatever is kept in there, nobody has wanted it since before the war.', verbs: { open: 'The padlock has rusted into one piece with its hasp. The net store is keeping its own counsel.', knock: 'You knock on the tarred door. It answers with a dull, padded sound: nets, floor to roof, by the feel of it.' } },
          hill: { is: 'hill', also: 'hill, high ground, hilltop', desc: 'Behind the village the ground goes up to the high ground, brown and gray, with the mast planted on top of it like a pin in a map.' },
          windows: { cls: 'View', name: 'lit windows', also: 'windows, lit windows', many: true, of: 'glass', size: [200, 10, 60], kg: 99, desc: [{ if: 'ch=1|ch=4', say: 'Up the track, a few lit windows in the village: small, yellow and very far from anywhere.' }, 'Up the track, the small dark windows of the village, a curl of smoke above three of them.'] }
        }
      },

      village: {
        terrain: { like: 'street', ground: 'gravel' },
        listen: 'wind in the nets, a shutter somewhere, a dog that thinks better of it',
        smell: 'peat smoke, fish and the sea',
        things: {
          houses: { cls: 'Fixture', name: 'stone houses', also: 'houses, house, cottages', of: 'stone', size: [800, 600, 400], kg: 99999, desc: [{ if: 'ch=1|ch=4', say: 'Seven stone houses under turf roofs. Three lit windows; four black ones, the windows of houses nobody has lived in for years.' }, 'Seven low stone houses under turf roofs, hunched with their backs to the weather. Three have smoke at the chimney. The other four have nettles at the door and nobody inside.'] },
          windows: { cls: 'Fixture', name: 'lit windows', also: 'windows, window, lit windows', many: true, of: 'glass', size: [60, 10, 60], kg: 20, desc: [{ if: 'ch=1|ch=4', say: 'Three lit windows down the street, small and yellow. Behind each, if you stand still, a wireless murmuring.' }, 'Small deep windows, three of them with curtains, four with nothing but dark behind them.'] },
          roofs: { cls: 'Fixture', name: 'turf roofs', also: 'roof, roofs, turf, sod', many: true, of: 'grass', size: [800, 600, 50], kg: 9999, desc: 'Roofs of turf laid over birch bark, grassed over and weighted at the eaves with stones on ropes, against the wind.', smell: 'wet earth and grass' },
          chimneys: { cls: 'Fixture', name: 'chimneys', also: 'chimney, chimneys, smoke, peat smoke', many: true, of: 'stone', size: [60, 60, 120], kg: 2000, desc: 'Squat stone chimneys. Three of them let out a slow brown smoke that the wind lays flat across the roofs.', smell: 'peat smoke, sweet and brown, like a kitchen in a story' },
          street: { cls: 'Fixture', name: 'street', also: 'street, mud, crushed shell, shell', of: 'gravel', size: [2000, 400, 10], kg: 99999, desc: 'The one street of Skarth: mud and crushed shell, white where it is dry, gray where it is not, which is nearly everywhere.', feel: 'grit and broken shell, cold and wet' },
          track: { is: 'path', name: 'station track', also: 'track, station track, path, bog path', desc: 'Tracks lead out of the village every way there is: up northwest to the station, north onto the bog, northeast to the chapel, down to the lighthouse and the jetty. None of them is much more than a habit.' },
          shelf: { cls: 'Fixture', name: 'kitchen shelves', also: 'shelf, shelves, wireless, wireless sets', many: true, of: 'wood', size: [100, 20, 5], kg: 4, take: false, fixedText: 'They are in other people’s kitchens, behind other people’s glass.', desc: 'Through the lit windows, kitchen shelves, and on every one of them a wireless set, the way other villages keep a clock or a saint.' },
          twine: { is: 'string', name: 'hank of twine', also: 'twine, hank, netting twine', of: 'cotton', desc: 'A hank of tarred netting twine hung on a nail by one of the net poles, for mending. Every color of twine on the nets came off a hank like this one in the end.', smell: 'tar' },
          net_needle: { cls: 'Tool', name: 'netting needle', also: 'needle, net needle, shuttle', of: 'wood', size: [20, 3, 1], kg: 0.02, gives: 'tie', owner: 'halvard', tags: 'tool', desc: 'A flat wooden netting needle, loaded with twine, worn dark and silky by somebody’s fingers. It has been left in the nets halfway through a knot.' },
          barrel: { is: 'barrel', name: 'rain barrel', also: 'barrel, water butt, butt', of: 'oak', desc: 'A rain barrel under a gutter, full to the brim, with a skin of peat-brown water that shivers in the wind.', behind: { text: 'Wedged behind the rain barrel, out of the wind: a green glass net float, the size of a child’s head, in a cage of knotted cord.', reveals: 'float', again: 'Only the wall, and a snail.' } },
          float: { cls: 'Prop', name: 'glass float', also: 'float, net float, glass ball, ball', of: 'glass', size: [20, 20, 20], kg: 0.6, hidden: true, tags: 'keepsake toy', desc: 'A ball of green glass with one bubble trapped in it, caged in knotted cord. It held a net up once, a long way out. Hold it to the light and the whole street goes green and swimming.' },
          peat_stack: { cls: 'Fixture', name: 'peat stack', also: 'stack, peat, turves, peats', of: 'peat', size: [200, 100, 150], kg: 800, desc: 'A neat stack of cut turves against a gable end, built like a little house with a ridge to shed the rain. Enough to see a house through to spring.', smell: 'peat, sweet and old', verbs: { take: 'You take one turf off the top. Then, feeling watched, you put it back.' } },
          bench: { is: 'bench', name: 'stone bench', also: 'bench, seat', of: 'stone', size: [150, 40, 45], kg: 300, desc: 'A slab of stone on two others, against the wall of the nearest house, where people sit in summer. There is no summer on it now.' },
          mast: { is: 'mast', also: 'mast, aerial, red lamps', desc: 'On the hill above the village, the mast and its red lamps. From down here it looks near enough to touch and very much too tall.' },
          blue_door: { is: 'door', name: 'blue door', also: 'blue door, door, doors', of: 'wood', desc: 'Halvard Rask’s door, painted a blue that has had to stand up to a great deal of weather, with a horseshoe over it. The only painted door in the street.', verbs: { knock: 'You knock on the blue door. It is the kind of door that gets answered, sooner or later, by somebody in socks.' } }
        }
      },

      halvard: {
        terrain: { like: 'kitchen', floor: 'wood', walls: 'stone', over: 'wood' },
        owner: 'halvard',
        listen: 'the stove ticking, the wireless muttering, and the wind trying the blue door',
        smell: 'tar, wet wool, fish and wax crayons',
        things: {
          table: { is: 'table', name: 'scrubbed table', also: 'table, kitchen table', of: 'pine', desc: 'A heavy table scrubbed so often it has gone white and soft as driftwood, with a knife scar down the middle where fish have been gutted on it for forty years.' },
          small_chair: { is: 'chair', name: 'small chair', also: 'chair, small chair, chairs', of: 'pine', size: [35, 35, 70], kg: 3, desc: [{ if: 'tova_missing !tova_found', say: 'A small chair, pushed back from the table as if someone had got up from it very fast. A cushion on the seat to bring a child up to the table, fallen to the floor.' }, 'A small chair with a cushion on the seat to bring a child up to the table, and every rung of it colored in with crayon, one color to a rung.'] },
          crayons: { cls: 'Prop', name: 'crayons', also: 'crayons, crayon, tin of crayons', many: true, of: 'wax', size: [15, 9, 2], kg: 0.15, owner: 'tova', tags: 'toy', desc: [{ if: 'tova_missing !tova_found', say: 'Tova’s crayons, all over the floor, as if the tin had been swept off the table by an arm going past. Only the black one is missing.' }, 'A flat tin of wax crayons, every one worn to a stub. The black is shortest. The red is gone altogether; there is an empty groove where it should be.'], smell: 'wax, sweet and dusty' },
          pegs: { is: 'peg', name: 'coat pegs', also: 'pegs, peg, coat pegs, hook', many: true, of: 'wood', desc: [{ if: 'tova_missing !tova_found', say: 'Two pegs by the door. The high one [[souwester|holds Halvard’s sou’wester|is bare]]. The low one is empty: Tova’s coat is gone from it.' }, 'Two pegs by the door: a high one[[souwester| with Halvard’s sou’wester on it|, empty]], and a low one with a small yellow coat.'] },
          souwester: { is: 'hat', name: 'sou’wester', also: 'souwester, sou wester, hat, oilskin hat', of: 'oilskin', owner: 'halvard', desc: 'A sou’wester of yellow oilskin gone brown at the brim, with a strap to go under the chin. It has been rained on more than most roofs.', smell: 'linseed and the sea' },
          shelf: { is: 'shelf', name: 'shelf', also: 'shelf, kitchen shelf, caddy, tea caddy', of: 'pine', desc: 'A shelf over the stove, with the wireless on it, a tea caddy, a jar of buttons and a photograph turned to face the wall.', verbs: { turn: 'You leave the photograph facing the wall. Somebody turned it that way on purpose.' } },
          kettle: { is: 'kettle', also: 'kettle', desc: 'A black kettle pushed to the cool end of the stove, simmering under its breath.', sound: 'It ticks and sighs, and thinks about boiling.' },
          loaf: { is: 'bread', name: 'loaf', also: 'loaf, bread, bannock', owner: 'halvard', desc: 'A round flat loaf of barley bread on a board, with a heel cut off it.', smell: 'warm barley and the stove', verbs: { eat: [{ if: 'here:halvard', say: 'You break a corner off the heel.[[halvard| Halvard watches you eat it, says nothing, and cuts you a proper slice.| It is good bread, a day old and none the worse for it.]]' }, 'You break a corner off the heel and eat it. Barley, and salt, and the stove. There is plenty left.'] } },
          tar_pot: { fill: 'tar, and a stick', cls: 'Container', name: 'tar pot', also: 'tar pot, tar, pot', of: 'tin', size: [15, 15, 18], kg: 1.5, holds: 2, desc: 'A tin of Stockholm tar with a stick in it, for the nets, standing in a saucer by the door so it will not get on anything. It has got on everything.', smell: 'pine tar, black and sweet and strong enough to lean on' },
          door: { is: 'door', name: 'blue door', also: 'door, front door', of: 'wood', desc: 'The blue door, from the inside: bolted top and bottom, with a curtain over it against the draft, and a horseshoe nailed above it upside down, so the luck runs out onto whoever comes in.' },
          window: { is: 'window', also: 'window', desc: 'A small window over the table, the glass salted at the corners. Through it, up the hill, the mast.' },
          mast: { is: 'mast', also: 'mast, red lamps', desc: 'Through the window, the mast on the hill, the real one, which Tova has drawn more times than anyone has looked at it.' },
          gulls: { cls: 'View', name: 'gulls', also: 'gulls, gull, birds', many: true, of: 'feather', size: [100, 50, 50], kg: 3, desc: 'Through the window, gulls on the ridge of the next roof, hunched against the wind, watching the kitchen in case something comes out of it that they could eat.', sound: 'A gull on the roof says something long and offended, and another answers.' },
          blank_paper: { cls: 'Readable', name: 'blank paper', also: 'blank paper, paper, sheet, sheet of paper, pad of paper', of: 'paper', size: [30, 21, 1], kg: 0.15, owner: 'tova', tags: 'paper', desc: 'A stack of blank paper on the end of the table, the backs of old forms and the insides of sugar bags, flattened and squared up, waiting for the mast.', text: 'Nothing yet. Tomorrow, the mast.' },
          sea_chest: { is: 'chest', name: 'sea chest', also: 'chest, sea chest, trunk', of: 'oak', desc: 'A sea chest under the window, painted dark green, with rope handles and R. RASK cut into the lid. It serves as a bench, and has the dent in the paint to prove it.', found: { text: 'You lift the lid. Oilskins, folded; a spare jersey; and under them, face down, a framed wedding portrait.', reveals: 'portrait', again: 'Oilskins, the jersey, and the place where the portrait lay.' } },
          portrait: { is: 'photograph', name: 'wedding portrait', also: 'portrait, wedding portrait, frame', hidden: true, owner: 'halvard', tags: 'keepsake', desc: 'A wedding portrait in a heavy frame: Halvard, ten years younger and clean-shaven, in a suit that does not fit him, beside a fair woman in a mainland hat who is laughing at something out of the picture. Halvard is looking at her, not at the camera.', back: 'On the back, in a woman’s hand: H. & I., Ostra, 1964. The glass on the front is cracked straight across.' }
        }
      },

      light: {
        terrain: { like: 'kitchen', floor: 'stone', walls: 'plaster', over: 'wood' },
        owner: 'dagny',
        listen: 'the kitchen clock, the kettle, and above it all the slow grind of the lamp’s clockwork going round',
        smell: 'kerosene, strong tea and coal-tar soap',
        things: {
          rocking_chair: { is: 'chair', name: 'rocking chair', also: 'rocking chair, rocker, chair', of: 'oak', size: [60, 80, 100], kg: 9, owner: 'dagny', desc: 'A rocking chair with a patchwork cushion, set where it gets the stove and a view of the door. Its runners have worn two pale grooves in the flagstones.', verbs: { sit: 'You sit in the rocking chair and it rocks, once, by itself, as if somebody had just got up.[[dagny| Dagny raises an eyebrow, and you get up.| It is Dagny’s chair, and you get up again before she can find you in it.]]', push: 'You set the empty rocking chair going. It rocks a while, slower and slower, and stops facing the door.' } },
          barometer: { is: 'barometer', also: 'barometer, glass, needle', take: false, fixedText: 'It is screwed to the wall, and it is Dagny’s, and it has been tapped by one or other of the Holms every morning since 1948.', desc: [{ if: 'ch=3', say: 'A banjo barometer in a mahogany case, its glass gone cloudy from tapping. The needle is down past STORMY, further than you knew it went.' }, { if: 'ch=2', say: 'A banjo barometer in a mahogany case, its glass gone cloudy from tapping. The needle has fallen through CHANGE and is still going.' }, { if: 'ch>=4', say: 'A banjo barometer in a mahogany case, its glass gone cloudy from tapping. The needle is climbing back toward FAIR, as if embarrassed.' }, 'A banjo barometer in a mahogany case, its glass gone cloudy from so much tapping. The needle sits at CHANGE, which on Skarth is the same as saying nothing at all.'], verbs: { knock: 'You tap the glass. The needle trembles and moves a hair. Dagny, without looking, tells you which way.' }, behind: { text: 'You tip the barometer away from the wall on its nail. Tucked behind it, where it must have been for years, a slip of paper gone brown at the edges.', reveals: 'slip', again: 'Only whitewash, and a cleaner square where the case has hung.' } },
          slip: { cls: 'Readable', name: 'slip of paper', also: 'slip, slip of paper, scrap', of: 'paper', size: [10, 6, 0.01], kg: 0.001, hidden: true, owner: 'dagny', tags: 'keepsake paper', desc: 'A slip torn from a chandler’s order book, written in thick carpenter’s pencil, in capitals.', text: 'GONE AFTER THE BREKKE BOAT. KEEP THE KETTLE ON. L.' },
          window: { is: 'window', also: 'window, windowsill, sill', desc: 'A deep-set window over the sink, its sill wide enough to sit on, with the weather house standing on it. Through the glass, the jetty, and the sea.' },
          stair: { is: 'stairs', name: 'spiral stair', also: 'stair, stairs, spiral stair, steps', of: 'iron', desc: 'An iron spiral stair going up through a hole in the ceiling to the lantern, every tread worn bright in the middle.', verbs: { climb: 'Up is the way to the lantern. (*up*.)' } },
          tower: { cls: 'Fixture', name: 'light tower', also: 'tower, light tower, lighthouse', of: 'stone', size: [500, 500, 2000], kg: 999999, desc: 'The tower of Skarth Light goes up out of the back of the kitchen, whitewashed, eighty feet of it, the stair corkscrewing up inside. The kitchen is built against its foot like a boat drawn up against a rock.' },
          kitchen_clock: { is: 'clock', name: 'kitchen clock', also: 'clock, kitchen clock', take: false, fixedText: 'It is Dagny’s, and it is on the wall, and it is the only thing in the room that talks more than she does.', desc: 'A round kitchen clock with a loud tick, ten minutes fast. Dagny keeps it fast on purpose, she will tell you, so the lamp is never late.' },
          kettle: { is: 'kettle', also: 'kettle', desc: 'A big aluminum kettle on the stove, never quite off the boil.', sound: 'It mutters and rocks on the hot plate, thinking about it.' },
          teapot: { is: 'teapot', name: 'brown teapot', also: 'teapot, pot, brown teapot', desc: 'A big brown teapot in a knitted cozy the color of a pillar box. It has been on since six.', smell: 'tea, stewed dark as peat' },
          tea: { is: 'tea', name: 'stewed tea', also: 'tea, cup of tea, cup, stewed tea', tags: 'drink', desc: 'A cup of Dagny’s tea, poured without asking. It is stewed, as promised, and hot, as promised, and strong enough to stand a spoon in.', drink: 'You drink Dagny’s tea. It tastes of tannin and kindness, about equally.' },
          biscuits: { is: 'biscuit', name: 'ginger biscuits', also: 'biscuits, biscuit, ginger biscuits, biscuit tin, tin', many: true, tags: 'food', desc: 'Ginger biscuits in a tin with the old king on the lid. They are hard enough to drive nails and taste wonderful dunked.', verbs: { eat: 'You dunk a ginger biscuit in your tea and eat it. Hot, sweet, and gone. The tin is still nearly full.' } },
          sink: { is: 'sink', also: 'sink, basin', desc: 'A shallow stone sink with one brass tap[[soap|, and a cake of coal-tar soap in a dish on its edge|, and an empty soap dish on its edge]].' },
          soap: { cls: 'Prop', name: 'coal-tar soap', also: 'soap, coal tar soap, bar of soap', of: 'wax', size: [9, 5, 3], kg: 0.1, desc: 'A cake of dark orange coal-tar soap, worn to a curve by a great many hands, one of them for a great many years.', smell: 'coal tar, sharp and clean, like a hospital corridor or a schoolroom', taste: 'soap, which you regret at once, and for some time' },
          scales: { is: 'scales', name: 'kitchen scales', also: 'scales, kitchen scales, weighing scales', desc: 'Kitchen scales with a brass pan and a set of iron weights in a row, from four pounds down to a quarter ounce. Dagny bakes by weight. Leif, she would tell you, baked by guess, and it showed.' },
          gramophone: { is: 'gramophone', also: 'gramophone, record player, horn', owner: 'dagny', desc: 'A wind-up gramophone in a walnut case, with a small brass horn.[[records| On top of it, in their brown paper sleeves, a stack of three records.]]', verbs: { wind: 'You give the handle a few turns. The spring takes them up, ready.[[dagny| Dagny watches you, and says nothing, and you do not play anything.| But it is Dagny’s, and you do not play anything.]]', play: '[[dagny|You lift the arm, and Dagny says, quietly, that she would rather not, if it is all the same to you. It is all the same to you.|You lift the arm, and put it down again. Dagny keeps the records the way she keeps the photographs: dusted, and left alone. It does not seem right to play one without her.]]', switchon: '[[dagny|You lift the arm, and Dagny says, quietly, that she would rather not, if it is all the same to you. It is all the same to you.|You lift the arm, and put it down again. Dagny keeps the records the way she keeps the photographs: dusted, and left alone. It does not seem right to play one without her.]]' } },
          records: { cls: 'Prop', name: 'records', also: 'records, record, three records, sleeves', many: true, of: 'bakelite', size: [26, 26, 1], kg: 0.6, owner: 'dagny', desc: 'Three heavy shellac records in brown paper sleeves, labels faded: a soprano singing Solveig’s Song; a brass band playing Abide with Me; and a dance tune from 1938 called After the Dance, much played. Not Dagny’s, you would guess. Somebody brought them up the hill every Thursday.', text: 'Solveig’s Song. Abide with Me. After the Dance (fox-trot), 1938.' },
          umbrella: { is: 'umbrella', name: 'black umbrella', also: 'umbrella, brolly', desc: 'A big black umbrella in a stand by the door, with a whalebone handle and three broken ribs. On Skarth it is less an umbrella than a statement of faith.' },
          knitting: { fill: 'knitting', is: 'basket', name: 'knitting basket', also: 'knitting, knitting basket, basket, wool, needles', size: [35, 25, 25], kg: 0.9, holds: 15, owner: 'dagny', desc: 'A round basket of knitting by the rocking chair: gray wool, and a sweater half made on four needles, much too big for Dagny. You do not ask who it is for. She is probably not sure herself.', smell: 'lanolin and lavender' },
          pipe: { is: 'pipe', name: 'old pipe', also: 'pipe, old pipe, clay pipe', owner: 'dagny', tags: 'keepsake', desc: 'An old pipe on the shelf over the stove, its bowl still dark, laid in a saucer as if somebody might come in at any moment and want it. Nobody has smoked it since 1956.', smell: 'very old tobacco, almost gone' },
          lantern: { is: 'lantern', name: 'hurricane lantern', also: 'lantern, hurricane lantern, hurricane lamp', desc: 'A red hurricane lantern hanging by the door, filled and trimmed, for the walk down to the jetty in the dark.', smell: 'kerosene' }
        }
      },

      lantern: {
        terrain: { like: 'tower', walls: 'glass', over: 'brass', windows: true },
        owner: 'dagny',
        listen: 'the clockwork, the hiss of the mantle, and the wind trying every pane in turn',
        smell: 'hot brass and kerosene',
        things: {
          field_glasses: { is: 'binoculars', name: 'field glasses', also: 'field glasses, binoculars, glasses', owner: 'dagny', desc: 'A pair of naval field glasses in a scuffed leather case, on the floor by Dagny’s chair, where her hand can find them without looking.' },
          pencil: { is: 'pencil', also: 'pencil', owner: 'dagny', desc: 'A pencil sharpened down to three inches, lying on the ledger by Dagny’s chair. It has done a great deal of writing for its size.' },
          cushion: { cls: 'Prop', name: 'cushion', also: 'cushion', of: 'wool', size: [40, 40, 5], kg: 0.3, owner: 'dagny', desc: 'A knitted cushion on the hard chair, worn so thin you can see the cane of the seat through it. Thirty years of nights have sat on it.' },
          blanket: { cls: 'Wearable', name: 'tartan blanket', also: 'blanket, rug, tartan', of: 'wool', size: [150, 120, 1], kg: 1.2, owner: 'dagny', desc: 'A tartan blanket over the back of the hard chair, for the hours after midnight when the stove downstairs does not reach.' },
          chart: { cls: 'Readable', name: 'chart of Skarth', also: 'chart, map, island chart, chart of skarth', of: 'paper', size: [60, 45, 0.1], kg: 0.05, take: false, fixedText: 'It is pinned to the frame, and Dagny would want to know why.', desc: 'An old hydrographic chart of Skarth and its skerries, pinned to the lantern frame and brown with lamp smoke. Somebody has added the station mast and the dome in pencil, neatly, with dates.', text: 'SKARTH AND APPROACHES. Soundings in fathoms. The island like a bone, the skerries scattered southwest of it like teeth. At the north end: OLD HARBOR — BAR DRIES — DANGEROUS. In pencil, in a careful hand: MAST 1949. DOME 1970.', behind: { text: 'You lift a corner of the chart from the frame. Pinned behind it, flat and faded, a sprig of sea pink.', reveals: 'thrift', again: 'Only brass, and old pinholes.' } },
          thrift: { cls: 'Prop', name: 'sea pink', also: 'sea pink, thrift, flower', of: 'flower', size: [10, 3, 0.3], kg: 0.001, hidden: true, owner: 'dagny', tags: 'flower keepsake', desc: 'A sprig of sea pink, pressed flat behind the chart so long ago it has gone the color of tea. The kind that grows on the cliffs in June, if anywhere.' },
          pocket_watch: { is: 'pocket watch', also: 'watch, pocket watch, watches', owner: 'dagny', take: false, fixedText: 'It hangs on its nail. Dagny would sooner you took the lamp.', desc: 'A man’s silver pocket watch hanging from a nail on the lantern frame, where it can be seen from the chair. It is wound, and right to the minute, and it was not bought for Dagny.' },
          winding_handle: { cls: 'Fixture', name: 'winding handle', also: 'handle, winding handle, crank, weights', of: 'brass', size: [30, 5, 5], kg: 2, desc: 'A brass crank in the clockwork housing under the lamp, and below it, in a shaft down the middle of the tower, the weights on their chain that drive it all round.', verbs: { wind: 'You put your hand on the crank.[[dagny| Dagny says, without turning her head, that it is not time yet, and you take your hand away.| The light is Dagny’s to wind, and it is not time yet. You take your hand away.]]', turn: 'You put your hand on the crank.[[dagny| Dagny says, without turning her head, that it is not time yet, and you take your hand away.| The light is Dagny’s to wind, and it is not time yet. You take your hand away.]]' } },
          kerosene: { fill: 'kerosene', cls: 'Container', name: 'kerosene can', also: 'can, kerosene, paraffin, kerosene can, fuel can', of: 'tin', size: [25, 18, 35], kg: 16, holds: 18, desc: 'A square five-gallon can of kerosene with a brass spout, for the lamp. Dagny carries one of these up the stair every other day, which is worth thinking about.', smell: 'kerosene, sharp enough to sting' },
          candle: { is: 'candle', name: 'spare candle', also: 'candle, spare candle, candle stub', desc: 'A thick candle in a tin holder, with a box of matches beside it, for if the mantle ever fails. It never has.' },
          stair: { is: 'stairs', name: 'spiral stair', also: 'stair, stairs, spiral stair, top step', of: 'iron', desc: 'The head of the spiral stair, and its top step, which is older than both of you and cracked across.', verbs: { climb: 'Down is the way to the kitchen. (*down*.)' } },
          sea: { is: 'sea', also: 'sea, water', desc: 'Behind Dagny’s back, the sea, gray to the end of the world, with the beam going out over it and coming back with nothing.' },
          mast: { is: 'mast', also: 'mast, red lamps', desc: 'Inland, over the roofs of the village, the mast on its hill, and its red lamps one above another.', far: 'every joint of the lattice, and the red lamps, and a figure at its foot, perhaps, or a post' }
        }
      },

      // ------------------------------------------------------------ the station
      cottage: {
        terrain: 'cottage',
        listen: 'the wall clock, and nothing else; then the stove, if it is lit, ticking',
        smell: 'old pipe tobacco, kerosene, and the damp coming back into the stone',
        things: {
          // on the desk
          blotter: {
            is: 'blotter', name: 'green blotter', also: 'blotter, blotting paper',
            desc: 'A desk blotter of green blotting paper held at the corners in leather. Twelve years of signatures have ghosted onto it backward, one over another, until it is mostly a gray weather of reversed ink. Near the top, fresher than the rest, a line of backward writing.',
            text: 'Backward, in the square hand, so you have to work at it: THURS. — TEA AT THE LIGHT. WIND CLOCK. MATCHES. And under that, a hundred times over, fading to nothing at the bottom: R. Aske, R. Aske, R. Aske.',
            feel: 'soft, faintly furred blotting paper, dented where a pen has pressed', smell: 'old ink, and pipe smoke soaked in',
            fine: 'the backward line again, every letter square and careful, and in the gray mass underneath, a hundred signatures, each one exactly like the last',
            under: { text: 'You lift the blotter by one leather corner. Pressed flat underneath, a sprig of bell heather, gone brown, kept the way people keep things they were given and could not throw away.', reveals: 'heather', again: 'Only the bare wood of the desk, paler in a rectangle where the blotter has kept the light off it.' },
            verbs: { tear: 'It is Rune’s. You leave it whole.', fold: 'It is Rune’s. You leave it whole.', burn: 'It is Rune’s. You leave it whole.' }
          },
          heather: { cls: 'Prop', name: 'pressed heather', also: 'heather, sprig, bell heather, sprig of heather', of: 'flower', size: [8, 3, 0.3], kg: 0.001, hidden: true, tags: 'flower keepsake', desc: 'A sprig of bell heather pressed flat and brown, with a few bells still faintly purple if you hold it to the window. A child’s picking: torn off, not cut.', smell: 'dust, and very faintly, a hillside in August', feel: 'dry and brittle as a moth’s wing' },
          pipe_rack: { is: 'pipe rack', also: 'rack, pipe rack', of: 'oak', desc: 'A rack of dark oak for six pipes, [[pipes|with five in it|empty now]]. The sixth notch is empty, and polished pale by use: the pipe that lives there went out with its owner.', smell: 'cold pipe smoke, sweet and old', fine: 'the empty notch, worn smooth and pale by twelve years of a pipe going in and out of it' },
          pipes: { is: 'pipe', name: 'pipes', also: 'pipes, pipe, briar, briars, briar pipes', many: true, size: [14, 4, 5], kg: 0.25, tags: 'tobacco keepsake', desc: 'Five briar pipes, each with its bowl smoked black and its stem bitten to the same depth. By the look of them Rune smoked them in turn, one a day, like a man keeping a watch.', smell: 'cold tobacco and something like burnt sugar', taste: 'bitter ash and old tobacco, a very private taste' },
          tobacco_jar: { is: 'jar', name: 'tobacco jar', also: 'jar, tobacco, shag, tobacco jar', of: 'ceramic', holds: 0.5, tags: 'tobacco', desc: 'A brown stoneware jar with a cork-lined lid, half full of dark shag tobacco gone a little dry on top. A paper label in the square hand says ONE PIPE A DAY, and somebody, probably the same somebody, has added underneath in pencil: AT MOST.', smell: 'dark sweet tobacco, like raisins and leather' },
          photograph: {
            is: 'photograph', also: 'photograph, photo, snapshot, frame, picture frame',
            desc: 'A small photograph in a frame of black card, propped at the back of the desk: a woman in a headscarf and a boy of nine or ten in a cap too big for him, on a quay with a steamer behind them, both squinting into wind. Nobody you know. The boy has the square, careful look of somebody who will grow up to write very neatly.',
            back: 'On the back, in pencil, in a looping hand that is not his: Rune and Mother, Ostra quay, the day of the regatta. 1931.',
            fine: 'the boy’s boots, polished for the occasion, and his hand holding his mother’s coat by one button, as if she might blow away'
          },
          oil_lamp: { is: 'lamp', name: 'oil lamp', also: 'lamp, kerosene lamp, paraffin lamp, chimney', of: 'brass', desc: 'A brass kerosene lamp with a glass chimney, trimmed and filled, at the corner of the desk where its light would fall on the chessboard.', smell: 'kerosene' },
          reading_glass: { is: 'magnifying glass', name: 'reading glass', also: 'magnifying glass, magnifier, lens, glass', desc: 'A reading glass with a horn handle, for the small print of chess problems and Directorate circulars, which Rune seems to have thought of as much the same thing.' },
          rule: { is: 'ruler', name: 'boxwood rule', also: 'ruler, rule, twelve inch rule', desc: 'A twelve-inch boxwood rule stamped DIRECTORATE STORES, its numbers worn pale where a thumb has held it flat to draw a great many very straight lines.' },
          inkwell: { is: 'inkwell', also: 'inkwell, ink, ink bottle', desc: 'A square glass inkwell with a hinged brass lid. The ink has dried to a blue-black crust at the bottom. He wrote everything in pencil, by the look of the place, and kept the ink for signing.' },
          // in the drawer
          pencils: { is: 'pencil', name: 'pencils', also: 'pencils, pencil, pencil stubs', many: true, verbs: INDRAWER, desc: [{ if: '!drawer_open', say: 'Pencils, presumably, in the shut drawer. Rune does not seem the sort of man to keep them anywhere else.' }, 'Half a dozen pencils, every one sharpened with a knife to the same long point and every one worn to the same length, as if he wore them down together on purpose.'], fine: 'the knife cuts on the points, six neat facets each, the same on every pencil' },
          pipe_cleaners: { is: 'pipe cleaner', name: 'pipe cleaners', also: 'pipe cleaners, pipe cleaner, cleaners, dog', many: true, verbs: { take: SHUT, feel: SHUT, smell: SHUT, taste: SHUT, weigh: SHUT, measure: SHUT, count: SHUT, throw: SHUT, burn: SHUT, use: SHUT, fold: [{ if: '!drawer_open', say: 'That is in Rune’s desk drawer, and the drawer is shut. (*open drawer*.)' }, { say: 'You straighten the dog’s legs, think better of it, and bend them back.' }], play: [{ if: '!drawer_open', say: 'That is in Rune’s desk drawer, and the drawer is shut. (*open drawer*.)' }, { say: 'You walk the pipe-cleaner dog across the desk. It is a good dog. It sits when you tell it.' }] }, desc: [{ if: '!drawer_open', say: 'Somewhere in the shut drawer, if the drawer is like every other drawer a pipe smoker ever had.' }, 'A bundle of white pipe cleaners in a paper band, and one loose one, browned at the tip, that somebody has bent into the shape of a small, determined dog.'] },
          string: { is: 'string', name: 'ball of string', also: 'string, ball of string', forms: 'unwound', verbs: INDRAWER, desc: [{ if: '!drawer_open', say: 'If there is string, it is in the shut drawer.' }, 'A ball of hairy brown string wound tight and round, with the loose end tucked neatly under. A careful man’s string.'], smell: 'jute and the inside of a drawer' },
          clipping: { cls: 'Readable', name: 'newspaper clipping', also: 'clipping, cutting, problem, newspaper cutting', of: 'paper', size: [9, 12, 0.01], kg: 0.001, tags: 'paper keepsake', verbs: INDRAWER, desc: [{ if: '!drawer_open', say: 'Whatever it is, it is in the shut drawer.' }, 'A chess problem cut neatly out of a mainland paper, the edges trimmed square with scissors: a diagram with eight pieces on it, and a caption.'], text: [{ if: '!drawer_open', say: 'That is in Rune’s desk drawer, and the drawer is shut. (*open drawer*.)' }, 'WHITE TO PLAY AND MATE IN THREE. Under the diagram, in pencil, Rune has written a first move and crossed it out, written another and crossed that out too, and then, underlined twice, a third. In the margin: Too easy for the Father. He will have it in a minute.'] },
          // the rest of the room
          scrap: { cls: 'Readable', name: 'scrap of paper', also: 'scrap, scrap of paper', of: 'paper', size: [8, 4, 0.01], kg: 0.001, take: false, fixedText: 'It belongs under the board, with the game. You leave it there.', desc: 'A scrap of paper tucked under the edge of the chessboard, so that only its end shows.', text: 'In Rune’s square hand: E.L. to move. Take your time, Father.' },
          pillow: { cls: 'Prop', name: 'pillow', also: 'pillow, pillowcase', of: 'cloth', size: [60, 40, 12], kg: 0.6, desc: 'A flat pillow in a gray Directorate case, plumped once and then left alone.', smell: 'soap, and somebody else’s hair', under: 'Nothing. You checked the first time. You check again anyway.' },
          table: { is: 'table', name: 'table', also: 'table, kitchen table', of: 'pine', desc: 'A plain pine table scrubbed pale[[chair|, with one chair pushed in square to it|, with no chair at it now]]. One chair is all a man on his own needs, and all Rune kept.' },
          chair: { is: 'chair', name: 'chair', also: 'chair, kitchen chair', of: 'pine', desc: 'A plain wooden chair, pushed in neatly under the table, square to its edge.', verbs: { sit: 'You pull out Rune’s chair and sit. From here you would see the door, and the window, and the mast. He chose the place well.' } },
          window: { is: 'window', also: 'window, glass, windowpane', desc: 'A small deep window over the desk, set in two feet of stone, looking up the hill at the mast. The glass shivers in its putty at every gust.' },
          wall_clock: { is: 'clock', name: 'wall clock', also: 'clock, wall clock', take: false, fixedText: 'It is screwed to the wall, and it is the only company the house has had all week.', desc: 'A plain wall clock in a wooden case, ticking loudly in the quiet. It is an eight-day clock, and it has not run down yet.', verbs: { wind: 'You find the key on top of the case and give the clock a few turns. It is the least you can do for the house.' } },
          matches: { is: 'matches', name: 'matches', also: 'matches, matchbox, box of matches', desc: 'A box of ship’s matches[[shelf| on the shelf]] by the stove, BEACON brand, with a lighthouse on the label. Rune’s matches.' },
          shelf: { is: 'shelf', name: 'shelf', also: 'shelf, shelves', of: 'pine', desc: 'A shelf of rough pine over the table: a row of tins[[manuals|, a row of manuals]][[mug|, a tin mug upside down to keep the dust out]].' },
          tins: { cls: 'Food', name: 'tin of pilchards', also: 'tin, tins, pilchards, tinned fish', of: 'fish', size: [11, 7, 3], kg: 0.2, tags: 'food', desc: 'One of a row of tins[[shelf| on the shelf]], Directorate stores, stenciled PILCHARDS IN TOMATO. Twelve years of them, by the look of [[shelf|the shelf|the row]], one after another.', verbs: { eat: 'You open it with the key on its side and eat the pilchards cold, standing up, the way Rune must have done a thousand times. Another tin takes its place on the shelf; there are plenty.' } },
          mug: { is: 'mug', name: 'tin mug', also: 'mug, tin mug, cup', of: 'tin', desc: 'A white enamel mug chipped black at the rim, kept upside down[[shelf| on the shelf]]. On the side, worn almost away, a Directorate crest.' },
          manuals: { is: 'book', name: 'station manuals', also: 'manuals, manual, books, procedures', many: true, desc: 'Three gray Directorate manuals with their spines broken.', text: 'STATION PROCEDURES (REVISED 1968). The book falls open at the chapter on fire drill, which someone has read very often, and at a page on the care of diesel engines in cold weather, beside which someone has written in the margin: She prefers to be asked.' },
          creel: { fill: 'brown crumbs', is: 'basket', name: 'peat creel', also: 'creel, basket, peat basket, wicker basket', of: 'wicker', size: [35, 25, 40], kg: 1.2, holds: 25, carry: [6, 25], desc: 'A deep wicker creel for carrying peat, with a canvas strap to go over the shoulder. Empty but for brown crumbs. Rune’s, for the stove.', smell: 'peat and wicker' },
          mast: { is: 'mast', also: 'mast, aerial, red lamps', desc: 'Through the window, up the hill: the mast, its red lamps one above another into the cloud.' },
          track: { is: 'path', name: 'track', also: 'track, station track', desc: 'Through the door, the station track going down the hill to the village, two ruts and a strip of grass between.' },
          hill: { is: 'hill', also: 'hill, slope, hillside', desc: 'The hill going up from the cottage to the mast field: wet grass, a few gray stones, and the track worn into it by twelve years of the same man going up and down at the same hours.' }
        }
      },

      mast: {
        terrain: 'field',
        listen: 'the wires: one long note, going into your teeth',
        smell: 'wet grass, cold iron, and a faint struck smell of ozone',
        dig: { text: 'You turn a square of turf at the foot of the field. In the black earth under it, something glints: a cap badge, green with verdigris.', gives: 'badge', bare: 'You scrape at the turf with your fingers. It is tough as doormat. Something to dig with would get you further.' },
        things: {
          grass: { is: 'grass', name: 'wet grass', also: 'grass, wet grass, trodden grass', desc: 'Coarse wet grass, bent flat by the wind all one way. By the east anchor, round the iron hatch, it is trodden flatter, in a path.', smell: 'wet grass and cold' },
          hump: { cls: 'Fixture', name: 'concrete hump', also: 'hump, concrete hump, mound, concrete', of: 'concrete', size: [800, 600, 200], kg: 999999, desc: 'The roof of the bunker, a low hump of concrete under a skin of turf, with ventilators sticking out of it like snorkels. Warm air breathes out of them.', verbs: { climb: 'You stand on the hump. You are four feet taller and no wiser, and the wind is worse.' } },
          ladder: { is: 'ladder', name: 'caged ladder', also: 'ladder, cage, rungs, leg', of: 'steel', size: [50, 50, 9000], kg: 900, take: false, fixedText: 'It is bolted to the mast, all three hundred feet of it.', desc: 'A steel ladder going up the inside of one leg of the mast, inside a cage of hoops, up and up into the cloud until it is a thread.', verbs: { climb: 'You put a hand on the first rung, and it is humming. You take your hand away.' } },
          scorch: { cls: 'Fixture', name: 'scorch mark', also: 'scorch, scorch mark, burn', of: 'steel', size: [30, 10, 300], kg: 0, desc: [{ if: 'ch>=3', say: 'A fresh black scorch down one leg of the mast to the concrete, where the lightning came to ground. The paint has blistered off in a long stripe, and the steel underneath is blue.' }, 'Low on the east leg of the mast, an old scorch where lightning came down some other winter, painted over, showing through.'], smell: 'struck metal, like a match' },
          match: { cls: 'Prop', name: 'spent match', also: 'match, spent match', of: 'wood', size: [5, 0.3, 0.3], kg: 0.001, desc: 'A spent ship’s match in the grass by the bunker door, its head black. Somebody stood here in the wind and lit a pipe, and made a good job of it the first time.', smell: 'sulfur, just' },
          insulator: { cls: 'Prop', name: 'insulator', also: 'insulator, porcelain, egg insulator', of: 'porcelain', size: [10, 7, 7], kg: 0.5, desc: 'A brown porcelain egg insulator, the kind that breaks up the guy wires so the mast does not sing on every frequency at once. This one is cracked, and has been dropped by an anchor and left.', fine: 'a hairline crack all the way round, and the maker’s mark: a little crown' },
          badge: { cls: 'Prop', name: 'cap badge', also: 'badge, cap badge', of: 'brass', size: [4, 4, 1], kg: 0.02, hidden: true, tags: 'keepsake', desc: 'A brass cap badge, green with verdigris: a winged mast and a scroll, and on the scroll, DIRECTORATE — SIGNALS. Somebody lost it here long ago, putting the mast up perhaps.' },
          cottage: { cls: 'View', name: 'keeper’s cottage', also: 'keepers cottage, roof below', of: 'stone', size: [800, 600, 400], kg: 99999, desc: 'Down the slope to the south, the keeper’s cottage, small and square, with one window toward the mast.' },
          sea: { is: 'sea', also: 'sea, ocean', desc: 'From the hilltop the sea is all round, on every side at once, gray going to darker gray. You understand for the first time that Skarth is very small.' },
          stair: { cls: 'Fixture', name: 'bunker stair', also: 'stair, stairs, bunker stair', of: 'concrete', size: [100, 300, 300], kg: 99999, desc: [{ if: 'bunker_open', say: 'Through the open steel door, a concrete stair going down into green light and a steady hum.' }, 'Behind the shut steel door, a stair you can only guess at, going down into the hill.'] }
        }
      },

      bunker: {
        terrain: 'bunker',
        listen: 'the valves humming, the generator thudding below, and static, tiny, in the headphones',
        smell: 'hot dust on the valves, warm insulation and diesel',
        things: {
          plate: { is: 'plate', name: 'tin plate', also: 'plate, tin plate, plates', of: 'tin', size: [22, 22, 2], kg: 0.25, desc: 'A tin plate on top of a cabinet, with the crumbs of a ship’s biscuit on it and a knife laid across. Supper, a week ago.' },
          pencil: { is: 'pencil', name: 'pencil on a string', also: 'pencil, string', take: false, fixedText: 'It is tied to the desk. Station pencils go missing otherwise; it is in the manual.', desc: 'A pencil tied to the steel desk with a length of string, so it cannot wander. It has been sharpened down to the knot.' },
          microphone: { cls: 'Fixture', name: 'microphone', also: 'microphone, mike', of: 'steel', size: [8, 8, 25], kg: 1.5, desc: 'A heavy microphone on a stand beside the cabinets, under a cloth cover, for station announcements that are never made. There is dust on the cloth.', verbs: { use: 'You lift the cloth and look at it, and put the cloth back. The station does not speak in words.', switchon: 'There is no switch on it that you can find, only the key on the cabinet, and that is not yours to touch.' } },
          speaker: { cls: 'Fixture', name: 'speaker', also: 'speaker, loudspeaker, grille over the door', of: 'wood', size: [30, 15, 30], kg: 4, desc: 'A loudspeaker in a wooden box over the door, so that whoever is on duty can hear the station from anywhere in the hall. It hisses faintly, like a held breath.', sound: 'A faint hiss, steady, like someone breathing through their nose in the next room.' },
          stair: { is: 'stairs', name: 'concrete stair', also: 'stair, stairs, concrete stair, steps up', of: 'concrete', desc: 'The concrete stair going up to the steel door and the mast field, with an iron handrail painted the same hospital green.' },
          footprints: { is: 'footprints', also: 'footprints, prints, boot prints', desc: [{ if: 'log_gone', say: 'Black peat, drying gray at the edges, trodden in from the storm. The prints go from the door to the desk and back, and nowhere else.' }, 'Your own prints in the dust on the concrete, and older ones, all going between the door and the desk, and the desk and the stair down. Twelve years of the same few steps.'] },
          spares: { is: 'box', name: 'box of spares', also: 'spares, spare parts, box of spares, box, set, spare set', of: 'wood', size: [40, 30, 25], kg: 6, holds: 25, desc: 'A wooden box of spare valves, each in its own cardboard sleeve, nested in straw. Glass bottles of vacuum with the little cities of wire inside them.', fine: 'filaments, grids and plates in the nearest valve, like a tiny tower built by someone very patient' },
          flat_tins: { cls: 'Container', name: 'flat tins', also: 'tins, flat tins, cans', many: true, of: 'tin', size: [30, 30, 5], kg: 0.8, holds: 3, desc: 'A stack of flat round tins on a shelf, empty, the kind the reels come out in. Stenciled on their lids, a date for every week back to 1962.', text: 'STATION 4 — SCHED — and dates, week after week, twelve years of them, in the same stencil.' },
          swivel_chair: { is: 'chair', name: 'swivel chair', also: 'chair, swivel chair, operators chair', of: 'steel', size: [55, 55, 90], kg: 12, desc: 'A steel swivel chair with a cushion tied on, pulled up to the desk. It turns a little by itself when the hall is warm, the way swivel chairs do.', under: { text: 'You tip the swivel chair back. Stuck to the underside of the seat with tape, where a careful man keeps his small comforts: a paper twist of peppermints.', reveals: 'peppermints', again: 'Only the tape, and the springs.' } },
          peppermints: { cls: 'Food', name: 'peppermints', also: 'peppermints, mints, sweets, twist', many: true, of: 'sugar', size: [6, 3, 3], kg: 0.05, hidden: true, tags: 'food', desc: 'A paper twist of white peppermints, a little soft from the warmth of the valves. Three o’clock comes slowly, some nights.', verbs: { eat: 'You eat a peppermint. It is sharp and cold and goes straight up behind your eyes, and you feel, for a minute, much more awake than you want to be.' } },
          extinguisher: { cls: 'Fixture', name: 'fire extinguisher', also: 'extinguisher, fire extinguisher', of: 'steel', size: [18, 18, 60], kg: 14, desc: 'A red fire extinguisher on a bracket by the stair, its tag inspected and initialed every quarter for twelve years in the same square hand. The last date is September.' },
          kettle: { is: 'kettle', name: 'electric kettle', also: 'kettle, electric kettle', desc: 'An electric kettle on a tin tray in the corner, with a packet of tea and a mug beside it. A man can wait a long time for three o’clock.' },
          dust: { is: 'dust', also: 'dust', desc: 'A fine gray dust on everything the hand does not touch daily: the tops of the cabinets, [[flat_tins|the shelf of tins|the empty shelf]], the cloth over the microphone.' },
          hill: { cls: 'Fixture', name: 'hill', also: 'hill, rock', of: 'stone', size: [9999, 9999, 9999], kg: 999999, desc: 'All round you and over your head, beyond the concrete, the hill: forty feet of rock and turf between you and the weather. Down here you would not know there was any weather at all.' },
          feeder: { cls: 'Fixture', name: 'feeder', also: 'feeder, mast feed, mast, copper feeder', of: 'copper', size: [10, 10, 400], kg: 60, desc: 'A copper feeder as thick as your wrist going up out of the last cabinet and through the concrete toward the mast, wrapped in tarred cloth. Whatever she says goes up that.' }
        }
      },

      engine: {
        terrain: { like: 'bunker' },
        listen: 'the generator, felt more than heard, and the tick of hot metal',
        smell: 'diesel, hot oil and rags',
        things: {
          workbench: { cls: 'Furniture', name: 'workbench', size: [200, 70, 90], kg: 80, also: 'workbench, bench', of: 'oak', desc: 'A heavy workbench with a vise at one end, every tool on the wall above it hung inside its own painted outline. Not one outline is empty.', under: { text: 'Under the workbench, behind a can of grease: a calendar for 1962, rolled up and tied with string.', reveals: 'calendar', again: 'Only grease tins, and the dark.' } },
          calendar: { is: 'calendar', name: 'old calendar', also: 'calendar, old calendar, 1962', hidden: true, desc: 'A Directorate wall calendar for 1962, rolled and tied with string.', text: 'Every day of 1962 has been crossed off in the square hand, one neat stroke each, from a date in March to the end of December. The 1963 calendar, you suppose, was never put up. After the first year, there was no need to count.' },
          toolbox: { is: 'box', name: 'toolbox', also: 'toolbox, tool box, tools', of: 'steel', size: [50, 20, 20], kg: 8, holds: 15, desc: 'A steel toolbox, painted green, with RUNE stenciled on the lid in case anybody had ideas.' },
          tape_measure: { is: 'tape measure', also: 'tape measure, measuring tape, tape', in: 'toolbox', desc: 'A steel tape measure in a leather case, marked in feet and inches on one side and in meters on the other, for a man who had to talk to the mainland in both.' },
          spanner: { cls: 'Tool', name: 'spanner', also: 'spanner, wrench, adjustable spanner', of: 'steel', size: [30, 6, 2], kg: 0.6, in: 'toolbox', desc: 'A big adjustable spanner, its jaws polished by use, and RUNE scratched on the handle too.' },
          oil_can: { fill: 'oil', cls: 'Container', name: 'oil can', also: 'oil can, oilcan, can', of: 'tin', size: [12, 12, 20], kg: 0.7, holds: 0.5, desc: 'A long-spouted oil can, the kind you squeeze. The old lady, the manual says, likes a drop on her linkages every Sunday.', smell: 'machine oil' },
          rags: { cls: 'Prop', name: 'rags', also: 'rags, rag, cotton waste', many: true, of: 'cloth', size: [30, 30, 10], kg: 0.3, desc: 'A heap of oily rags and cotton waste in a bin by the bench, for wiping hands and the old lady.', smell: 'diesel and dirty cotton', verbs: { clean: 'You wipe your hands. Now the rag is cleaner and your hands are oilier. That is how rags work.' } },
          brass_plate: { cls: 'Readable', name: 'brass plate', also: 'brass plate, makers plate, plate', of: 'brass', size: [20, 1, 10], kg: 0.5, take: false, fixedText: 'It is riveted to the old lady’s flank.', desc: 'A brass maker’s plate riveted to the side of the generator, polished by somebody’s thumb.', text: 'KROGH & SONS, OSTRA. No. 4471. 1951. 60 kVA.' },
          bed: { cls: 'Fixture', name: 'concrete bed', also: 'concrete bed, plinth, bed', of: 'concrete', size: [400, 180, 40], kg: 99999, desc: 'The concrete plinth the generator is bolted down to, with a gutter round it for the oil. It shakes, very slightly, all the time, like a horse’s flank.' },
          hurricane_lamp: { is: 'lantern', name: 'hurricane lamp', also: 'hurricane lamp, lamp, lantern', desc: 'A hurricane lamp on a hook by the steps, filled and trimmed, for when the station lights fail. Rune planned for the dark.' },
          sight_glasses: { cls: 'Fixture', name: 'sight glasses', also: 'sight glasses, gauge, gauges', many: true, of: 'glass', size: [5, 5, 60], kg: 1, desc: 'Glass tubes up the side of each fuel tank, with the diesel standing pink in them, halfway.' },
          dust: { is: 'dust', also: 'dust, soot', desc: 'Black dust in the corners, diesel soot and concrete grit together, swept into neat lines along the walls by somebody who swept every Sunday.' },
          cables: { cls: 'Fixture', name: 'feeder cables', also: 'cables, feeder cables, feeders, mast', many: true, of: 'copper', size: [10, 10, 7300], kg: 400, desc: 'Fat feeder cables on brackets, coming down from the hall above and going away through the little iron door, eighty yards under the field to the foot of the mast.' },
          steps: { cls: 'Fixture', name: 'steps', also: 'steps, stair, stairs', many: true, of: 'concrete', size: [90, 300, 250], kg: 99999, desc: 'Concrete steps going up to the transmitter hall, with an iron rail, worn in the middle of every tread.' }
        }
      },

      // ------------------------------------------------------------ the moor
      bog: {
        terrain: { like: 'moor', ground: 'peat' },
        listen: 'nothing; a silence that comes up out of the ground',
        smell: 'peat, sweet and old and cold, like a cellar',
        dig: { text: 'You cut down into the bank by the path, well back from the water. A spade’s depth down, in the brown, a white thing: the bowl of a clay pipe, old as the cuttings.', gives: 'clay_pipe', bare: 'You scrape at the peat with your fingers. It is wet and cold and goes down forever. You would want the spade.' },
        things: {
          stacks: { cls: 'Fixture', name: 'turf stacks', also: 'stacks, turf stacks, peat stacks, drying turves', many: true, of: 'peat', size: [150, 80, 100], kg: 600, desc: 'Little stacks of cut turves set up on end to dry, leaning together in threes like people talking with their heads close.', smell: 'peat, sweet and brown' },
          turf: { cls: 'Prop', name: 'turf', also: 'turf, peat, sod, a turf', of: 'peat', size: [30, 12, 8], kg: 1.2, desc: 'One brick of cut peat, dark and fibrous and heavier than it looks, with roots in it that were alive when the old village was.', smell: 'the inside of the earth', verbs: { burn: 'Not here. In a stove it would burn slow and sweet for an hour.' } },
          spade: { is: 'spade', name: 'peat spade', also: 'spade, peat spade, tusker', size: [20, 4, 110], kg: 2.2, desc: 'A peat spade with a long narrow blade and a wing on one side, for cutting turves square. Somebody has left it standing in a bank, ready for spring.' },
          bog_cotton: { cls: 'Plant', name: 'bog cotton', also: 'bog cotton, cotton grass, cotton, tufts', of: 'grass', size: [10, 10, 30], kg: 0.01, desc: 'Tufts of bog cotton nodding on thin stalks, the white heads gone gray and ragged with winter.' },
          heather: { cls: 'Plant', name: 'heather', also: 'heather, ling', of: 'grass', size: [50, 50, 30], kg: 2, desc: 'Brown winter heather between the cuttings, wiry and low, with the wind combing it all one way.' },
          stones: { cls: 'Fixture', name: 'flat stones', also: 'stones, flat stones, stepping stones, path, path of stones', many: true, of: 'stone', size: [40, 40, 10], kg: 80, desc: 'Flat stones set into the bog one after another, the only safe way across. They show pale even at night. Off them, the ground looks exactly the same, and is not.', verbs: { count: 'You start to count the stones of the path, and lose count somewhere past two hundred, where the path bends and the dark comes in.' } },
          pools: { cls: 'Fixture', name: 'bog pools', also: 'pools, pool, bog pools, ink', many: true, of: 'water', size: [200, 100, 50], kg: 9999, desc: 'Small black pools between the cuttings, stained with peat until they are black as ink, so still they hold the sky like mirrors.', verbs: { drink: 'You cup some up. It is brown as tea in your palm, and smells of the bottom of the world. You let it go.' } },
          prints: { is: 'footprints', name: 'boot prints', also: 'prints, boot prints, drag mark, mark', many: true, desc: [{ if: 'body_found', say: 'Boot prints all round the edge of the old cutting, deep and filling with water, and the long smooth drag mark where you brought him out.' }, 'Old boot prints along the path, peat-filled, going both ways. Everybody on Skarth crosses the bog, and everybody sticks to the stones.'] },
          mast: { is: 'mast', also: 'mast, red lamps', desc: 'West, over the bog, the mast and its red lamps, hanging in the sky with nothing apparently holding them up.' },
          banks: { cls: 'Fixture', name: 'peat banks', also: 'banks, bank, peat banks, steps', many: true, of: 'peat', size: [500, 100, 150], kg: 99999, desc: 'The faces of the old peat banks, cut in steps where three hundred years of spades have gone down a turf at a time. The cut faces are black and smooth as chocolate, with roots in them like hair.' },
          dyke: { cls: 'Fixture', name: 'turf dyke', also: 'dyke, turf dyke, wall, old wall', of: 'peat', size: [3000, 80, 90], kg: 99999, desc: 'An old boundary wall of stacked turf, slumped and grassed over, running off across the bog toward nothing in particular. Somebody once owned one side of it.' },
          clay_pipe: { cls: 'Prop', name: 'clay pipe', also: 'clay pipe, pipe bowl, bowl', of: 'clay', size: [6, 3, 4], kg: 0.02, hidden: true, tags: 'keepsake', desc: 'The bowl of a white clay pipe, the stem snapped off short, stained brown by peat. Some turf-cutter dropped it two hundred years ago and swore, probably.' }
        }
      },

      dome: {
        terrain: { like: 'studio', floor: 'concrete', walls: 'plastic', over: 'plastic', windows: false },
        owner: 'edda',
        listen: 'the scanner overhead, a soft thrum and a click every time round, and a fan somewhere',
        smell: 'warm electronics, resin and coffee',
        things: {
          clock: { is: 'clock', name: 'wall clock', also: 'clock, wall clock', take: false, fixedText: 'It is screwed to a rib of the dome.', desc: 'An electric clock on one of the ribs, with a red sweep hand like the one in the bunker. Edda logs everything to the minute.' },
          ribs: { cls: 'Fixture', name: 'ribs', also: 'ribs, struts, frame, crown', many: true, of: 'steel', size: [1000, 1000, 800], kg: 9999, desc: 'The ribs of the dome going up and meeting in the dark of the crown, where the scanner turns. The skin between them is pale, and glows faintly with the light from outside.' },
          stool: { is: 'stool', name: 'stool', also: 'stool, high stool', owner: 'edda', desc: 'A tall stool at the console, its seat polished by four years of one person sitting very straight.', under: { text: 'You tip the stool. Folded under the rung, where somebody tucked it at the end of a long night: a crossword torn from a mainland paper.', reveals: 'crossword', again: 'Only the rung, and the concrete.' } },
          crossword: { cls: 'Readable', name: 'crossword', also: 'crossword, puzzle, newspaper', of: 'paper', size: [15, 15, 0.01], kg: 0.002, hidden: true, owner: 'edda', puzzle: 'crossword', desc: 'A crossword torn from a three-week-old mainland paper. Not one square filled in, and not one crossing-out.', text: 'Not a letter in the grid. But in the margin, in a small neat hand, a time: 11 min. Under it, smaller: Too easy.', puzzleText: 'You find a stub of grease pencil on the console and smooth the crossword flat.', doneText: 'The crossword, every square filled now, in your hand. It took you a good deal longer than eleven minutes.' },
          chamois: { cls: 'Prop', name: 'chamois', also: 'chamois, wiping cloth, leather', of: 'leather', size: [30, 30, 0.5], kg: 0.05, owner: 'edda', desc: 'A chamois leather for wiping the plotting board, gray with grease pencil.', smell: 'wax and old leather', verbs: { clean: 'You give the chamois a shake. A gray dust of old grease pencil comes off it, and the ghost of a great many wiped-out ships.' } },
          heater: { cls: 'Fixture', name: 'electric fire', also: 'heater, electric fire, fire, bars', of: 'steel', size: [40, 20, 50], kg: 5, desc: 'An electric fire with two bars glowing orange, aimed at [[stool|the stool|the console]]. It warms one side of you at a time.', feel: 'heat on your palm, too much of it, too close' },
          thermos: { cls: 'Drink', name: 'thermos flask', also: 'thermos, flask, thermos flask, coffee', of: 'coffee', size: [8, 8, 30], kg: 1, owner: 'edda', tags: 'drink coffee', desc: 'A tartan thermos flask of coffee, the cup screwed on top.', endless: true, drink: 'You pour a capful of Edda’s coffee and drink it. Black, no sugar, strong enough to put the radar back on line by itself.' },
          storm_charts: { cls: 'Readable', name: 'storm charts', also: 'charts, storm charts, synoptic charts', many: true, of: 'paper', size: [60, 40, 0.1], kg: 0.1, take: false, fixedText: 'They are pinned up, in order, and Edda would know.', desc: 'Synoptic charts pinned in a row along the curve of the wall, the isobars drawn in a fine hand: depressions coming in off the sea one after another like waves.', text: 'Fronts, isobars and little flags of wind, day after day. Last Saturday’s chart has the isobars crowded so close round Skarth they are almost one black line.' },
          cable: { cls: 'Fixture', name: 'power cable', also: 'cable, power cable, line, power line', of: 'rubber', size: [5, 800, 5], kg: 40, desc: 'A black power cable as thick as your thumb, snaking across the concrete from the main switch to the console, taped down where people walk.' },
          range_rings: { cls: 'Fixture', name: 'range rings', also: 'range rings, rings, range, bearings', many: true, of: 'glass', size: [150, 1, 120], kg: 0, desc: 'Range rings etched into the frosted glass of the plotting board, a circle every mile and a half out from Skarth, and the bearings ruled across them like the spokes of a wheel.' },
          pencil_string: { cls: 'Fixture', name: 'string', also: 'string, pencil string', of: 'cotton', size: [1, 1, 60], kg: 0.01, desc: 'A length of white string tied to the frame of the plotting board, with the grease pencil on the end of it. Edda does not trust a pencil that can wander off.' }
        }
      },

      weather: {
        terrain: { like: 'cottage', floor: 'wood', walls: 'wood', over: 'wood' },
        owner: 'edda',
        listen: 'the anemometer cups whirring on the roof, the barograph ticking, the stove muttering',
        smell: 'coffee, coal and wet wool',
        things: {
          mug: { fill: 'cold coffee', is: 'mug', also: 'mug, mug of coffee, cold coffee', owner: 'edda', desc: 'A mug of coffee on the desk, gone cold with a skin on it. Edda forgets it every time the hour comes round.' },
          pencils: { is: 'pencil', name: 'three pencils', also: 'pencils, pencil, three pencils', many: true, owner: 'edda', desc: 'Three pencils laid side by side on the desk, sharpened to identical points and lined up by length like organ pipes.' },
          coffee_pot: { cls: 'Drink', name: 'coffee pot', also: 'coffee pot, coffeepot, coffee, pot', of: 'coffee', size: [15, 15, 25], kg: 1.2, endless: true, owner: 'edda', tags: 'drink coffee', desc: 'An enamel coffee pot on the stove top, keeping hot. There is always coffee at the weather station; there has to be.', smell: 'coffee, boiled more than once', drink: 'You help yourself to Edda’s coffee. It has been boiled twice and is all the better for it, or at least all the stronger.' },
          thermometer: { is: 'thermometer', name: 'spare thermometer', also: 'thermometer, spare thermometer', owner: 'edda', desc: 'A spare mercury thermometer in a wooden case lined with green felt, for when the one in the louvered box breaks.' },
          lamp: { is: 'lamp', name: 'anglepoise lamp', also: 'lamp, anglepoise, anglepoise lamp', of: 'steel', desc: 'An anglepoise lamp clamped to the edge of the desk, bent low over the forms like somebody reading over your shoulder.', lit: true },
          camp_bed: { cls: 'Furniture', name: 'camp bed', verbs: { sit: 'You sit on the edge of the camp bed. The canvas gives and the frame creaks, and you get up again before Edda comes back and finds you there.', sleep: 'You lie down on the camp bed and shut your eyes. Through the wall, the anemometer cups go round and round. No good. You get up.' }, also: 'camp bed, cot, bed', of: 'canvas', size: [190, 70, 40], kg: 9, owner: 'edda', desc: 'A canvas camp bed against the far wall, the blanket folded square at the foot. It has not been slept in for long at a stretch, by the look of it, for four years.', under: { text: 'You crouch and look under the camp bed. Side by side in the dust, toes to the wall: a pair of black dancing shoes, with a strap and a little heel, never worn on Skarth.', reveals: 'shoes', again: 'Only dust, and the place where the shoes stood.' } },
          shoes: { cls: 'Wearable', name: 'dancing shoes', also: 'shoes, dancing shoes, heels', many: true, of: 'leather', size: [25, 9, 10], kg: 0.5, hidden: true, owner: 'edda', tags: 'keepsake', desc: 'Black leather dancing shoes with a strap and a little heel, the soles hardly scuffed. They were bought for a city, and a floor, and a band.' },
          ropes: { cls: 'Fixture', name: 'guy ropes', also: 'ropes, guy ropes, stilts', many: true, of: 'rope', size: [10, 10, 500], kg: 20, desc: 'Outside, the hut stands on stilts with ropes from its four corners down to iron pegs in the rock, so that the wind can lean on it without taking it.' },
          scuttle: { is: 'bucket', name: 'coal scuttle', also: 'scuttle, coal scuttle, coal', of: 'iron', desc: 'A coal scuttle by the stove, half full of shiny lumps of mainland coal. On Skarth, coal is a luxury; Edda burns it day and night.', smell: 'coal dust' },
          charts: { forms: 'open', cls: 'Readable', name: 'old charts', also: 'charts, old charts, chart, rolls, line, ink line', many: true, of: 'paper', size: [30, 10, 10], kg: 0.2, owner: 'edda', desc: 'A drawer-full of old barograph charts, rolled and labeled by the week.', text: 'Week after week of pressure, drawn as a slow ink line: hills and valleys, the shapes of four winters. Labeled in a small neat hand.' },
          window: { is: 'window', also: 'window', desc: 'A small window facing west, toward the dome, double-glazed against the wind, with a pair of binocular marks on the sill.' },
          door: { is: 'door', name: 'hut door', also: 'door, hut door', of: 'wood', desc: 'The hut door, with a heavy spring on it to slam it shut behind you before the wind can get in. The wind gets in anyway, every time, and goes straight for the barograph.' },
          path: { is: 'path', also: 'path, path down', desc: 'A path going down east from the hut toward the Drowned Harbor, rope handrail and all, steep and slick.' },
          rock: { is: 'rock', name: 'bare rock', also: 'rock, bare rock, high ground', size: [9999, 9999, 500], kg: 999999, desc: 'Outside, bare gray rock in every direction, scoured clean by the wind: the highest point of Skarth, with nothing growing on it and nothing to hold peat.' },
          sea: { is: 'sea', also: 'sea, ocean', desc: 'From up here the sea goes round three sides of the world, gray and wrinkled, with the white line of the bar to the east.' },
          cliffs: { cls: 'View', name: 'west cliffs', also: 'cliffs, cliff, west cliffs', many: true, of: 'stone', size: [2000, 100, 600], kg: 999999, desc: 'Away to the west the island ends in cliffs, gray and streaked white with birds, a long drop to a sea that never stops working at them.' },
          hearth: { cls: 'Fixture', name: 'hearthstone', also: 'hearth, hearthstone, cinders', of: 'stone', size: [80, 60, 5], kg: 150, desc: 'A slab of stone under the stove, swept clean, with a brush and shovel hung beside it.', found: { if: 'clue:charred', text: 'On the hearthstone, where you laid them out of the ash: the charred spine of a ledger, and a curl of burned leather strap.', reveals: ['spine', 'strap'], again: 'The spine and the strap, burned, on the swept stone. Nothing else came out of that stove.' } },
          spine: { cls: 'Prop', name: 'charred spine', also: 'spine, charred spine, ledger, ledger spine', of: 'ash', size: [30, 4, 2], kg: 0.05, hidden: true, desc: 'The spine of a ledger, burned black, with the last of its gold lettering: …MBER 1974. The rest of the book is ash in the stove.' },
          strap: { cls: 'Prop', name: 'satchel strap', also: 'strap, satchel strap, burned strap', of: 'leather', size: [20, 3, 1], kg: 0.02, hidden: true, desc: 'A curl of satchel strap, burned stiff and black, still holding the stitch holes where the buckle was.', smell: 'burned leather, sharp and sad' }
        }
      },

      harbor: {
        terrain: { like: 'shore', ground: 'gravel' },
        listen: 'the bar roaring softly, and the water lapping on drowned doorsteps',
        smell: 'weed, cold salt, and something older',
        things: {
          shingle: { cls: 'Substance', name: 'shingle', also: 'shingle, pebbles, gravel, beach', of: 'gravel', size: [1000, 300, 50], kg: 99999, desc: 'Gray shingle sloping into the water, rattling softly as each small wave goes out.', sound: 'Each wave going out drags the shingle with it, with a long hiss like breath through teeth.' },
          pebble: { cls: 'Prop', name: 'flat pebble', also: 'pebble, flat pebble, skimmer', of: 'stone', size: [6, 4, 1], kg: 0.06, desc: 'A flat gray pebble, worn as smooth as soap. A skimmer, if ever there was one.', verbs: { throw: 'You skim the pebble out over the bay. It skips four times and sinks, about where you would guess a doorstep lies.' } },
          slates: { cls: 'Prop', name: 'fallen slates', also: 'slates, slate, fallen slates', many: true, of: 'slate', size: [30, 20, 2], kg: 2, desc: 'Slates fallen from the harbor master’s roof, lying where they slid, furred with yellow lichen.', under: { text: 'You turn over one of the fallen slates. Underneath, pressed into the sand: a child’s marble of fired clay, from before anyone now alive.', reveals: 'marble', again: 'Only wet sand, and a startled sandhopper.' } },
          marble: { cls: 'Prop', name: 'clay marble', also: 'marble, clay marble', of: 'clay', size: [2, 2, 2], kg: 0.01, hidden: true, tags: 'toy keepsake', desc: 'A marble of unglazed clay, a little lopsided, with a blue stripe painted round it. Somebody played in the street of the old village with this, once.' },
          driftwood: { cls: 'Prop', name: 'driftwood', also: 'driftwood, plank, timber', of: 'wood', size: [90, 15, 5], kg: 2.5, desc: 'A length of driftwood, silver-gray and soft at the edges, with old nail holes in it. It might be from anywhere. It might be from here.' },
          weed: { cls: 'Substance', name: 'seaweed', also: 'seaweed, weed, wrack, kelp, tide line, tide, high water mark', of: 'leaf', size: [100, 50, 10], kg: 3, desc: 'A line of black wrack along the high-water mark, bladders and all.', smell: 'iodine and the low tide', verbs: { squeeze: 'You pop one of the bladders. It goes with a small wet sound, like a fish’s comment.' } },
          ring: { cls: 'Fixture', name: 'mooring ring', also: 'ring, mooring ring, iron ring', of: 'iron', size: [15, 3, 15], kg: 8, desc: 'An iron mooring ring set into a rock at the edge of the shingle, rusted almost through. Nothing has been made fast to it since 1881, by the look of it.' },
          shells: { cls: 'Prop', name: 'cockle shells', also: 'shells, shell, cockles, cockle shells', many: true, of: 'shell', size: [4, 4, 2], kg: 0.02, tags: 'keepsake', desc: 'A few cockle shells along the tide line, ribbed and white, one with a hole worn through it, for a string.' },
          harbor_wall: { cls: 'Fixture', name: 'harbor wall', also: 'harbor wall, wall, walls, breakwater, line of stones, line', of: 'stone', size: [3000, 300, 200], kg: 999999, desc: 'What is left of the old harbor wall: a line of tumbled stones going out from the shingle into the bay, and then under it, and then gone. At low water you can walk the first twenty yards of it. Nobody does.' },
          path: { is: 'path', also: 'path, path up', desc: 'The path climbing west from the shingle to the weather station, and another going south to the chapel ruin.' },
          wreck: { cls: 'Fixture', name: 'old boat', also: 'boat, old boat, wreck, hulk', of: 'oak', size: [600, 200, 120], kg: 900, desc: 'An old open boat hauled up above the tide line a long time ago and left: her planks sprung, her ribs showing gray through them like a starved animal’s. Grass grows in her.', verbs: { sit: 'You sit on the gunwale of the old boat. It creaks, and holds. Somebody built her well, whoever they were.' } },
          bell: { cls: 'View', name: 'chapel bell', also: 'bell, chapel bell, old bell', of: 'bronze', size: [50, 50, 50], kg: 200, desc: 'You look down into the green water for the bell Halvard spoke of. There is none. The chapel never had one. You go on looking anyway.', sound: 'Nothing but water on the drowned doorsteps. Nothing at all. You find you have been holding your breath.' }
        }
      },

      chapel: {
        terrain: { like: 'courtyard', ground: 'stone' },
        listen: 'wind over the walls with nothing to stop it, and the sea in the gaps',
        smell: 'wet stone, candle wax and old incense',
        things: {
          walls: { cls: 'Fixture', name: 'four walls', also: 'walls, wall, chapel walls, roof', many: true, of: 'stone', size: [1200, 700, 500], kg: 999999, desc: 'Four walls of gray stone without a roof, the tops of them grown with grass and thrift. Where the roof beams went, there are square holes, and birds in some of them.' },
          aisle: { cls: 'Substance', name: 'aisle', also: 'aisle, grass', of: 'grass', size: [200, 900, 10], kg: 999, desc: 'Grass growing up the aisle between the old flagstones, cropped short by the wind, worn to a path from the gap where the door was to the altar.' },
          candle_stub: { cls: 'Prop', name: 'candle stub', also: 'candle stub, candle, stub, wax', of: 'wax', size: [3, 3, 6], kg: 0.04, take: false, fixedText: 'It is Father Eskil’s. You leave it where it is.', desc: [{ if: 'body_found', say: 'The candle stub, moved from the altar into a jam jar at Rune’s head, burning low and steady out of the wind.' }, 'A stub of white candle on the altar stone, in a puddle of old wax, with the wick bent over. It has been lit a great many times and never allowed to burn down.'], smell: 'cold wax' },
          jam_jar: { is: 'jar', name: 'jam jar', also: 'jam jar, jar', take: false, fixedText: 'It is Father Eskil’s. You leave it where it is.', desc: [{ if: 'body_found', say: 'A jam jar with the candle in it, standing at Rune’s head, so that the wind cannot have the flame.' }, 'An empty jam jar on the sill of the east window. Somebody brought wildflowers in it, once, in summer.'] },
          font: { cls: 'Container', name: 'stone font', also: 'font, basin, stoup, stone font', of: 'stone', size: [50, 50, 90], kg: 200, holds: 30, desc: 'A stone font by the gap where the door was, brimming with rainwater, green at the bottom.', found: { text: 'You put your hand down into the cold water in the font. At the bottom, under the green, a coin.', reveals: 'coin', again: 'Only cold water, and your own hand, very white.' } },
          coin: { is: 'coin', name: 'old coin', also: 'coin, old coin', of: 'copper', hidden: true, tags: 'keepsake', desc: 'An old copper coin, green and smooth, the king on it worn to a ghost. Somebody wished on this font, a long time ago, when there was still a roof to wish under.' },
          gravestones: { cls: 'Fixture', name: 'gravestones', also: 'gravestones, graves, headstones, graveyard', many: true, of: 'stone', size: [60, 20, 80], kg: 300, desc: 'Outside the walls, a dozen gravestones leaning every way like teeth, the names gone to lichen. The newest is from 1880. After that, the island buried its people somewhere else, or did not get the chance.' },
          prayer_book: { is: 'book', name: 'breviary', also: 'breviary, prayer book, missal', owner: 'eskil', desc: 'A small black breviary on the seat of the chair, its pages swollen with damp, a ribbon marking the place.', text: 'It falls open where the ribbon is, at a psalm: They that go down to the sea in ships, that do business in great waters; these see the works of the Lord. Somebody has underlined it so often the page has gone through.' },
          flask: { cls: 'Drink', name: 'tin flask', also: 'flask, tin flask, tea, flask of tea', of: 'tea', size: [8, 8, 20], kg: 0.6, owner: 'eskil', tags: 'drink', desc: 'A dented tin flask of tea by the leg of the chair. Lukewarm, and much sugared.', endless: true, drink: 'You drink some of the priest’s tea. It is lukewarm, and very sweet, and you feel as if you have been forgiven for something small.' },
          path: { is: 'path', also: 'path, paths', desc: 'Paths going out from the gap where the door was: west onto the bog, southwest to the village, north to the Drowned Harbor. Only the last is much trodden.' },
          shards: { cls: 'Prop', name: 'old glass', also: 'glass, old glass, shards, shard', many: true, of: 'glass', size: [6, 4, 0.3], kg: 0.02, tags: 'keepsake', desc: 'A few shards of old window glass in the grass under the east window, green and full of bubbles, worn smooth at the edges by a century of weather. Hold one up and the sea goes green through it.' },
          boat_hook: { cls: 'Fixture', name: 'boat hook', also: 'boat hook, hook, pole', of: 'wood', size: [5, 5, 300], kg: 3, desc: [{ if: 'body_found', say: 'The boat hook you brought him up with, leaning against the wall where somebody set it down and could not bear to pick it up again. There is peat on the iron.' }, 'A long boat hook leaning against the inside of the wall, its iron rusty. Father Eskil uses it to pull the brambles off the gravestones.'] }
        }
      }
    },

    // ------------------------------------------------------------------ people
    // what they are like with things, for taking, asking and trading (keepers-world.js: Person)
    traits: {
      halvard: { hobbies: 'mending nets; reading the sky before anyone else can', vices: 'black pipe tobacco', favorites: 'rope fish', kin: { tova: 'his daughter' }, notice: 0.7 },
      tova: { hobbies: 'drawing with her crayons; collecting shells and glass', vices: 'staying up past her bedtime', favorites: 'toy shell', kin: { halvard: 'her father' }, calls: { halvard: 'Papa' }, notice: 0.9, generous: 1 },
      dagny: { hobbies: 'knitting; her gramophone records; watching for ships', vices: 'tea stewed black', favorites: 'tea keepsake', notice: 0.8, generous: 1 },
      eskil: { hobbies: 'reading; lighting candles for the lost', vices: 'ginger biscuits, more than is decent', favorites: 'book candle', notice: 0.6, theft: 'laughs', generous: 2 },
      edda: { hobbies: 'barometers; keeping the weather log to the minute', vices: 'coffee, too strong and too late', favorites: 'tool coffee', notice: 0.85, theft: 'fierce', generous: -1 },
      rune: { hobbies: 'the wireless; puzzles in the margins', vices: 'roll-ups, one after another', favorites: 'paper tobacco', notice: 0.5 }
    },
    people: {
      halvard: {
        role: 'the fisherman',
        attitude: 0,
        likes: 'tobacco rope fish bread tool',
        dislikes: 'book flower',
        smell: 'tar, diesel, wet wool and fish',
        height: 'a head taller than you, and half as wide again',
        self: '@halvard: Born on Skarth. Mean to die on it. In between, I fish. That’s the whole of Halvard, if you wanted it.',
        weather: 'Halvard looks at the sky the way other men read a newspaper.\n@halvard: It’ll do what it likes. It always has. And you’d better be indoors when it does.',
        knows: {
          tova: 'His whole face changes.\n@halvard: Tova’s my girl. Eight in October. Cleverer than me by a long way, which isn’t hard.',
          dagny: '@halvard: Dagny Holm pulled me out of the harbor by my collar when I was six. Never once let me forget it.',
          eskil: '@halvard: The priest’s a good man who sits in the rain. I’ve stopped asking why.',
          edda: '@halvard: The weather woman knows what the sky’ll do. Nothing at all about people.\nHe says it without heat.',
          rune: '@halvard: Rune Aske was a quiet man. Paid for his fish on the nail. There aren’t many of those.'
        },
        gift: {
          tobacco: { say: 'Halvard turns it over, smells it, and puts it inside his oilskins without a word. It is the most pleased you have seen him.', att: 12 },
          crayon: { say: 'Halvard looks at the red crayon and something in his face eases.\n@halvard: Tova’s. She’s had the house upside down for it.\nHe sets it on the table where she will find it.', att: 15 },
          bread: { say: 'Halvard takes it, and nods, and says nothing, which from Halvard is thanks.', att: 6 },
          book: { say: 'Halvard holds the book at arm’s length, like a fish he means to throw back.', att: -2, keep: false }
        },
        react: {
          thank: 'Halvard grunts. From Halvard, that is a speech.',
          compliment: 'Halvard looks at the horizon until the compliment has gone past.'
        },
        topics: {
          sula: { label: 'The Sula', nouns: 'sula, the sula, fishing, herring, fishing grounds', badge: true, say: '@halvard: The Sula was my father’s, and his brother’s before that. There’s more tar in her than wood by now. Tova painted the name on her bow when she was six. I hadn’t the heart to tell her it was crooked. Now I wouldn’t change it for money.' },
          wife: { label: 'Tova’s mother', nouns: 'wife, tovas mother, marriage, married, ingrid', secret: 1, deflect: 'Halvard looks at the horizon, though there is a wall in the way.', say: '@halvard: Ingrid, her name was. Came out from the mainland to teach a school that had four children in it. Then three. Then one. She stood Skarth for seven winters. That was more than anybody had a right to ask, and I didn’t ask for the eighth. She writes to Tova at Christmas.' },
          harbor: { label: 'The Drowned Harbor', nouns: 'drowned harbor, old harbor, old village, 1881, surge, eighteen eighty one', say: '@halvard: My great-grandmother was a girl of nine in the old village, in eighteen eighty-one. She was alive in the morning only because she’d been sent to the light with a basket of eggs, and the weather kept her there. Everybody else in her house went down. We’ve been careful about weather ever since.' },
          skerries: { label: 'The skerries', nouns: 'skerries, rocks, reef, reefs, federation, border', say: '@halvard: Line of black rocks to the southwest, the skerries. The border runs somewhere past them, in the water, where nobody can see it. Clear nights, you can see the Federation’s lights. A man with any sense doesn’t go out there at night.\nHe says it with a perfectly straight face.' },
          supply: { label: 'The supply boat', nouns: 'supply boat, supplies, post, mail, second of january', say: '@halvard: Supply boat comes every three weeks, weather allowing. Mostly the weather doesn’t allow. She brings coal, coffee, the post and the Directorate’s tins, and takes away whoever’s had enough. Nobody has, this year.' }
        }
      },

      tova: {
        role: 'Halvard’s daughter',
        attitude: 0,
        likes: 'toy keepsake flower shell glass',
        dislikes: 'fish',
        smell: 'wax crayons, wool and peat smoke',
        height: 'eight years old, and up to your chest',
        self: 'Tova considers the question.\n@tova: I’m eight. I draw. And I’m going to be an engineer, because Mr. Aske said so. That’s enough about me.',
        weather: 'Tova licks a finger and holds it up, the way her father does, and looks grave.\n@tova: It’s coming from the sea.\nIt always is.',
        knows: {
          halvard: '@tova: Papa’s the strongest man on Skarth. And the worst at drawing.',
          dagny: '@tova: Mrs. Holm gives me ginger biscuits. And she lets me look through the big glasses at the top of the light, if I hold them with both hands.',
          eskil: '@tova: Father Eskil is sad the way a dog is sad when it waits at a door. I drew him once with a hat on, to cheer him up. It didn’t work.',
          edda: '@tova: Miss Varn knows when it’s going to rain before the rain does. She gave me a proper pencil once, and told me not to waste it.',
          rune: '@tova: Mr. Aske is my friend.\nAnd that is all she will say about Mr. Aske, to anybody.'
        },
        gift: {
          crayon: { say: 'Tova takes the red crayon in both hands and looks at it as if it were a jewel.\n@tova: It’s my red. The one for the lamps. I had it on the doorstep the day you came and then it was just gone, and I’ve been doing the lamps in orange since, and it was wrong.\nShe puts it behind her other ear.', att: 20 },
          marble: { say: 'Tova holds the clay marble up to one eye and looks at you through it, which does not work, and is very satisfactory anyway.', att: 12 },
          float: { say: 'Tova takes the glass float in both arms and looks into it a long time.\n@tova: There’s a whole room in there. Green. With a window.', att: 12 },
          fish: { say: 'Tova looks at it with the deep weariness of a fisherman’s daughter, and gives it back.', att: -1, keep: false }
        },
        react: {
          thank: 'Tova nods, as if thanks were a kind of payment and she has counted it.',
          wave: 'Tova waves back, once, with her whole arm.'
        },
        topics: {
          crayons: { label: 'Her crayons', nouns: 'crayons, crayon, colors, red, red crayon', badge: true, say: 'Tova tells you about her crayons one at a time, in order.\n@tova: Black for the mast. Red for the lamps. Brown for the bog. Blue I hardly use, because the sea here isn’t blue, whatever the mainland thinks.\nHer face falls.\n@tova: I’ve lost my red. I had it on the doorstep the day you came, for the lamps, and then I didn’t. I’ve looked everywhere I’ve been. And some places I haven’t.' },
          gulls: { label: 'The gulls', nouns: 'gulls, gull, birds, seagulls', say: '@tova: The gulls on the jetty all have names.\nShe tells you three of them.\n@tova: The fattest one is called Father Eskil. You’re not to tell him.' },
          school: { label: 'School', nouns: 'school, lessons, reading, sums, teacher', say: '@tova: There isn’t any school on Skarth. Mrs. Holm does reading with me. Miss Varn did my sums once and was cross about it. And Mr. Aske played chess with me on Sundays and let me win, and then he stopped letting me, and I still won.' },
          mother: { label: 'Her mother', nouns: 'mother, mum, mummy, mom, mama, ingrid', secret: 1, deflect: 'Tova bends over her drawing and presses so hard the crayon squeaks.', say: '@tova: My mother lives in Ostra in a house with a bathroom. She writes at Christmas. I keep the letters in a tin and I don’t open them, because if I open them they’ll be finished.' },
          christmas: { label: 'The longest night', nouns: 'christmas, presents, solstice, shortest day, longest night', say: '@tova: On the longest night you put a candle in the window, so the drowned people can see their way home. And in the morning you’re not to look at the doorstep.\nShe tells you this the way other children tell you about reindeer.' },
          painting: { label: 'Painting the boat', nouns: 'boat name, painting, paint, the bow', say: '@tova: I painted the name on the Sula myself. The S is a little bit backward. Papa says, ‘That’s how boats like it.’' }
        }
      },

      dagny: {
        role: 'keeper of Skarth Light',
        attitude: 0,
        likes: 'tea flower keepsake book biscuit',
        dislikes: 'spirits',
        smell: 'coal-tar soap, kerosene and lavender',
        height: 'a head shorter than you, and a good deal straighter',
        self: '@dagny: I came out to Skarth in forty-eight to marry a lighthouse keeper, which surprised everybody, me most of all. And when he drowned I kept his light, which surprised nobody. The rest is in the log.',
        weather: 'Dagny taps the barometer without looking at it, and names where the needle will go.\n@dagny: Now watch it.\nIt goes there.',
        knows: {
          halvard: '@dagny: Halvard Rask is a good father and a bad liar. On Skarth, one of those is enough.',
          tova: '@dagny: That child sees too much, and draws it. I’d sooner she drew kittens.',
          eskil: '@dagny: Eskil Lunde married Leif and me in my own kitchen, in the rain. He’s been coming to tea on bad days ever since.',
          edda: '@dagny: Edda Varn is the cleverest person ever to set foot on Skarth. And the loneliest. The two often go together.',
          rune: '@dagny: Rune Aske came up for tea every Thursday for twelve years. I set out two cups this Thursday. From habit.'
        },
        gift: {
          flower: { say: 'Dagny puts it in an egg cup of water on the sill, though it is far past saving, and you see her decide to like you.', att: 12 },
          biscuit: { say: '@dagny: Those are my own biscuits. You’re a cheek.\nShe puts them back in the tin, looking pleased.', att: 2 },
          spirits: { say: 'Dagny looks at it, and then at you, over her spectacles.\n@dagny: I don’t keep spirits in the house. Leif did, and see where it got him. Nowhere. Which is where it gets everybody.', att: -3, keep: false }
        },
        react: {
          compliment: '@dagny: Flattery’s wasted on a woman of sixty-eight.\nShe looks pleased anyway.',
          thank: '@dagny: There’s nothing to thank me for.\nShe pours you more tea to prove it.'
        },
        topics: {
          records: { label: 'Rune’s records', nouns: 'records, gramophone, three records, music', badge: true, say: '@dagny: Rune played the same three records every Thursday for twelve years. Solveig’s Song. A brass band doing Abide with Me. And a fox-trot from nineteen thirty-eight that he never once explained. I know every scratch on them. I haven’t played them since the storm, and I don’t mean to, not until he comes up the hill and puts them on himself.' },
          barometer: { label: 'The barometer', nouns: 'barometer, the glass, pressure, tapping', say: '@dagny: It was a wedding present. Between us, Leif and I have tapped it so often the glass has gone cloudy. I don’t need to see the needle anymore. I know what it says by the sound the tap makes.' },
          coastguard: { label: 'The coastguard', nouns: 'coastguard, coast guard, rescue, lifeboat', say: '@dagny: The coastguard is a voice at Ostra, a hundred and forty miles off, that writes down what you tell it and thanks you. In thirty years they’ve come to Skarth once. For a whale. I call them anyway. Somebody ought to be told things.' },
          tea: { label: 'Tea', nouns: 'tea, stewed tea, teapot', say: '@dagny: Tea should be strong enough to trot a mouse on. Mine’s stewed because the pot’s been on since six. If you want it fresh, you’re welcome to come at six.' },
          nights: { label: 'Not sleeping', nouns: 'sleep, sleeping, insomnia, awake, nights', say: '@dagny: I sleep in the afternoons, in the rocking chair, an hour at a time, like a cat. At night somebody has to watch.\nShe does not say what for.' },
          courting: { label: 'How she met Leif', nouns: 'courting, courtship, how they met, wedding, bride, how you met', secret: 1, deflect: '@dagny: That’s a long story, and you’re a short acquaintance.', say: 'Dagny takes off her spectacles.\n@dagny: I kept the books at a chandler’s in Ostra. He came in for a lamp glass and stayed an hour arguing about the price. He came in every week for a year after, for things the light didn’t need. In the end I said I’d marry him if he’d stop buying lamp glasses, because the light couldn’t afford him.' }
        }
      },

      eskil: {
        role: 'the priest',
        attitude: 1,
        likes: 'book candle keepsake tea paper',
        dislikes: 'spirits',
        smell: 'old incense, wet wool and candle smoke',
        height: 'a head taller than you, though he stoops to make it less',
        self: '@eskil: I’m a priest without a parish and a believer without a belief. The island puts up with me the way it puts up with the chapel: because nobody can think what else to do with either.',
        weather: 'Father Eskil looks up at the sky with the expression of a man reading a letter from somebody he has quarreled with.\n@eskil: We aren’t on speaking terms, the sky and I.',
        knows: {
          halvard: '@eskil: Halvard Rask is a better man than he lets anybody see. And a worse liar than he thinks.',
          tova: '@eskil: Tova is the only person on Skarth who isn’t afraid of anything. It frightens me.',
          dagny: '@eskil: I married Dagny and Leif in her own kitchen, in the rain. Eight years later I buried an empty coffin for Leif. She has never once asked me to pray for her, for which I’m grateful.',
          edda: '@eskil: Miss Varn is very kind to Dagny. And I have never seen her look at the sea as if it were beautiful.',
          rune: '@eskil: Rune Aske is my friend.\nHe is careful, you notice, to say is.'
        },
        gift: {
          clipping: { say: 'Father Eskil reads the problem, and something like a smile happens to his face. He has the answer before you have finished handing it to him, and then, you can see, he remembers who cut it out. He folds it very small and puts it in his breast pocket.', att: 20 },
          candle: { say: 'Father Eskil turns the candle over in his long hands.\n@eskil: Thank you. I know exactly where this is wanted.', att: 12 },
          book: { say: 'Father Eskil takes the book and reads the first line, and the last, the way some people taste wine.', att: 8 },
          spirits: { say: 'Father Eskil looks at it a long moment and gives it back.\n@eskil: Not anymore. Not since fifty-one.', att: -1, keep: false }
        },
        react: {
          thank: 'Father Eskil inclines his head, as though thanks were a blessing and he were not sure he was allowed to keep it.',
          apologize: '@eskil: There’s nothing to forgive.\nIt is the voice of a man who has had a great deal of practice.'
        },
        topics: {
          roof: { label: 'The chapel', nouns: 'the chapel, roof, no roof, ruin, church', badge: true, say: '@eskil: The chapel lost its roof in a gale the winter before the surge. The island was too busy burying people to mend it, and then there weren’t enough people left to need it. I like it better this way. A church with no roof has nothing between you and whatever is up there. If anything is.' },
          books: { label: 'His breviary', nouns: 'breviary, books, reading, psalms, latin', say: '@eskil: I still read the office every morning and evening. From habit, the way a sailor still looks at the sky. The psalms don’t need me to believe them. They’ve managed without belief before.' },
          drowned: { label: 'The drowned village', nouns: 'drowned village, souls, eighty one souls, names, stone', say: '@eskil: There were eighty-one names on the stone at the old harbor once. The salt has had them. I know twelve still, by heart, from the old parish book, and I say them over when I walk that way. So that somebody does.' },
          stars: { label: 'The stars', nouns: 'stars, the stars, constellations, astronomy', say: '@eskil: I knew all their names once, the way I knew the saints’ days. I’ve kept the stars. The saints I let go, one at a time.' },
          grave: { label: 'Marit’s grave', if: 'clue:marit', nouns: 'grave, her grave, buried, burial, cemetery', secret: 1, deflect: 'Father Eskil looks at his hands.\n@eskil: That isn’t a thing I speak of. Not yet.', say: '@eskil: I buried Marit at Ostra. The ground on Skarth is rock or bog, and I wouldn’t put her in either. I haven’t been back to the grave in twenty years. I don’t need to. I know where she is at three o’clock.' }
        }
      },

      edda: {
        role: 'the meteorologist',
        attitude: 0,
        likes: 'coffee tool paper',
        dislikes: 'flower toy',
        smell: 'coffee, coal smoke and cold air',
        height: 'about your own height, and holding it very straight',
        self: '@edda: I’m a meteorologist. Trained at the institute in Ostra. I’ve been on Skarth four years, and I expect to be here four more. None of it is very interesting.\nIt sounds like something she has decided.',
        weather: 'Edda does not look twice. She gives you the pressure, the wind speed and its direction to the nearest point of the compass, and what it will be doing by midnight.\n@edda: Hold me to it.\nShe is right.',
        knows: {
          halvard: '@edda: Halvard Rask is a fisherman. What else he is, is between him and the customs men.',
          tova: '@edda: The child is clever. She spends too much time with adults, and draws the same thing over and over. On the mainland they’d send her to somebody about it.',
          dagny: '@edda: Mrs. Holm is the only person on Skarth who writes things down properly. I like her for it.',
          eskil: '@edda: The priest is harmless.\nOn her lips it does not sound like a compliment.',
          rune: '@edda: Mr. Aske was a careful man.\nShe pauses.\n@edda: Careful.'
        },
        gift: {
          coffee: { say: 'Edda takes it with something that is very nearly a smile.\n@edda: You’ve been paying attention. That’s rarer than coffee.', att: 12 },
          tool: { say: 'Edda turns it over and gives it a technical look.\n@edda: It’s a good one.\nShe keeps it.', att: 6 },
          flower: { say: 'Edda looks at it.\n@edda: Thank you.\nHer voice puts it carefully to one side.', att: -1, keep: false }
        },
        react: {
          compliment: '@edda: Thank you.\nPrecisely, as if she were signing for a parcel.',
          insult: 'Edda notes it. You can see her note it.'
        },
        topics: {
          clouds: { label: 'Clouds', nouns: 'clouds, cloud, cumulonimbus, cloud types, noctilucent', badge: true, say: 'For once Edda talks without choosing her words. She names the clouds for you as if they were people she grew up with: the high ones, the heaped ones, the anvils.\n@edda: In four years on Skarth I’ve seen every kind of cloud there is. Except the one I wanted. The kind that shines at midnight in summer, very far north.' },
          coffee: { label: 'Coffee', nouns: 'coffee, coffee pot', say: '@edda: Eleven cups a day. I’ve counted. The supply boat brings it in tins. When the boat is late I ration it, and the island learns to keep out of my way.' },
          mainland: { label: 'The mainland', nouns: 'mainland, institute, ostra, training, university', say: '@edda: I trained at the institute in Ostra and came out top of my year. I took the Skarth post because nobody else would, and because there’s nothing on Skarth to get in the way of the work.' },
          music: { label: 'Music', nouns: 'music, piano, playing, songs, conservatory, dancing', secret: 1, deflect: '@edda: I have no time for music.\nWhich is not quite the same as not caring for it.', say: '@edda: I played the piano, once. Well enough to be told I might do it for a living. Then I counted how many pianists the mainland needs, and how many meteorologists, and chose. There is no piano on Skarth. Sometimes I play on the edge of the desk.\nThen she looks at her hands as if they had told you something.' }
        }
      },

      rune: {
        role: 'the missing operator',
        attitude: 0,
        likes: 'tobacco book paper',
        smell: 'pipe tobacco and peat',
        self: 'Rune Aske, operator of Station 4, says nothing at all.',
        lore: 'Rune Aske, operator of Station 4, says nothing at all.',
        knows: {
          halvard: 'Halvard Rask, who rowed his fish up the hill on Fridays.',
          tova: 'Tova, who drew the mast, and whom he taught chess.',
          dagny: 'Dagny Holm, Thursdays, tea, three records.',
          eskil: 'Father Eskil, across the chessboard, twelve years.',
          edda: 'Miss Varn, at the weather station.'
        }
      }
    },

    // ------------------------------------------------------------------ what everyone here knows of
    // Places, bodies and people named in passing (keepers-world.js: loreOf). An entry has no common
    // `say` where everyone who could reach it has a line of their own, or a story topic that answers
    // first (Halvard on Skarth and the Sula, Edda on Ostra, Dagny on Leif).
    lore: {
      directorate: { nouns: 'directorate, the directorate, head office, the ministry, the government',
        say: '@{who}: The Directorate owns the hill: the mast, the dome, the weather hut, and whoever is paid to sit in them. It lives on the mainland, and talks to Skarth by sked and by letter.',
        by: {
          halvard: '@halvard: The Directorate owns the hill and all that’s on it. Sends the supply boat when it remembers. I keep out of its way, and it keeps out of mine.',
          tova: '@tova: The Directorate is who Mr. Aske sends his numbers to. They send him tins of fish back. I think that’s a bad swap.',
          dagny: '@dagny: The Directorate put the mast up in forty-nine and the dome in seventy, and asked the island about neither. It pays its people well and tells them nothing. I was never one of its people.',
          eskil: [{ if: 'clue:marit', say: '@eskil: The Directorate borrowed Marit’s voice for a month in forty-nine. In the spring it means to burn it. I don’t suppose anyone there knows her name.' },
            '@eskil: The Directorate built the mast, and pays for the station and the dome and Miss Varn. It has never paid for the chapel. Nobody has, since the roof went.'],
          edda: '@edda: The Directorate pays me to send it the weather every three hours, and I send it. What else it listens for is its own affair. It doesn’t encourage questions, and I don’t ask them.'
        } },
      skarth: { nouns: 'skarth, the island, island, skarth island, this island',
        by: {
          tova: '@tova: Skarth is the whole world. Papa says the mainland is bigger, but I’ve only got his word for it.',
          dagny: '@dagny: I came to Skarth for a man and stayed for a light. Twenty-six years, and it still hasn’t made up its mind about me.',
          eskil: '@eskil: Skarth has more people under its water than on its land. I came here young, to be its priest, and stayed on after I stopped being one. The island hasn’t noticed the difference.',
          edda: '@edda: The windiest station on the Directorate’s list. Nothing grows, nothing happens, and nobody visits. It suits the work.'
        } },
      ostra: { nouns: 'ostra, ostra quay, ostra harbor',
        by: {
          halvard: '@halvard: Mainland. Where the supply boat comes from and the fish go to. Too many people, and not enough sea.',
          tova: '@tova: Ostra’s where the boat goes, on the mainland. It has trams. I’m not going there.\nShe says it very firmly, to her drawing.',
          dagny: '@dagny: I lived forty years in Ostra and never once saw the sea do anything worth watching. Now it’s a voice on the set, a hundred and forty miles off, that writes down what I tell it.',
          eskil: [{ if: 'clue:marit', say: '@eskil: Ostra is where Marit is. I took her over in the spring of fifty-one, and came home alone.' },
            '@eskil: A gray town with a bishop in it, who stopped writing to me a long time ago. I’ve no business there now.']
        } },
      sula: { nouns: 'sula, the sula, halvards boat, rask boat',
        by: {
          tova: '@tova: The Sula is Papa’s boat. She’s older than him and smells worse. Her name is the best bit, because I did it.',
          dagny: '@dagny: Halvard’s boat, and his father’s before him. I know her engine from the lantern the way I know my own kettle.',
          eskil: '@eskil: Halvard’s boat. Tova painted the name on her bow, and he won’t hear a word against the lettering.',
          edda: '@edda: Halvard’s boat. Between supply boats, she’s the only way off Skarth. He knows it.'
        } },
      // the three records Rune took up to the light (Dagny cut short: “Solveig’s Song”, “Abide with Me”)
      songs: { nouns: 'song, songs, solveig, solveigs song, abide, abide with me, hymn, after the dance, foxtrot, fox trot',
        say: '@{who}: That’s one of Rune’s records. He took the same three up to the light every Thursday. Dagny knows every scratch on them.',
        by: {
          dagny: '@dagny: Solveig’s Song is a woman waiting all her life for a man to come home. Abide with Me, they sang over Leif’s empty coffin. Rune played them both, every Thursday, and somehow it helped.',
          tova: '@tova: That’s Mr. Aske’s music. He hums it when he’s losing at chess. He hums a lot.'
        } },
      leif: { nouns: 'leif, leif holm, dagnys husband, the old keeper',
        by: {
          halvard: '@halvard: Leif Holm kept the light before Dagny did. He went out after a lost boat in fifty-six, and the sea kept him. Best man on the island, my father said.',
          tova: '@tova: Mrs. Holm’s husband. He’s in the photographs, laughing. He went in the water before I was born.',
          eskil: '@eskil: Leif Holm was the biggest man on Skarth, and the gentlest. When the sea kept him I said the words over an empty coffin. I didn’t believe one of them, and I said them anyway.',
          edda: '@edda: Mrs. Holm’s husband. He drowned long before my time. She keeps his pipe in a saucer, as if he might want it.'
        } },
      // Eskil’s own surname: everyone else hears the priest in it (his nouns), and answers about him
      lunde: { nouns: 'lunde, eskil lunde',
        by: { eskil: '@eskil: Lunde is my name. It was my wife’s, too. The island calls me Father, and I let it.' } },
      kolm: { nouns: 'kolm, kolm camp, prison camp',
        say: '@{who}: Kolm is a camp, across the water. One of theirs. People go in, and now and then a letter comes out.',
        by: {
          tova: '@tova: I don’t know that word. It sounds like somebody coughing.',
          // once the letter is found, her own topic (aron) answers instead
          edda: '@edda: A camp, across the water. One of theirs. Everybody up here knows the name, and nobody says it twice.\nShe goes back to her work.'
        } },
      aron: { nouns: 'aron, aron varn, eddas brother',
        say: '@{who}: Aron? There’s no Aron on Skarth. Not that I’ve ever heard of.',
        by: {
          tova: '@tova: There isn’t any Aron. I know everybody.',
          edda: 'Edda’s pencil stops, and starts again.\n@edda: I don’t know who you mean.'
        } }
    },

    // ------------------------------------------------------------------ the story’s own things
    items: {
      orders: { of: 'paper', size: [23, 16, 0.5], kg: 0.05 },
      keyring: { of: 'brass', size: [10, 6, 3], kg: 0.25 },
      pad: { of: 'card', size: [18, 12, 1], kg: 0.08 },
      flashlight: { is: 'flashlight' },
      note: { is: 'envelope' },
      alphabet: { of: 'card', size: [13, 8, 0.05], kg: 0.003 },
      logbook: { is: 'ledger' },
      nightlog: { is: 'paper' },
      drawing: { of: 'paper', size: [30, 21, 0.01], kg: 0.005 },
      wxpad: { of: 'paper', size: [15, 10, 0.5], kg: 0.03 },
      toggle: { of: 'horn', size: [5, 1.5, 1.5], kg: 0.01 },
      tidetable: { of: 'card', size: [15, 25, 0.1], kg: 0.02 },
      bottle: { is: 'bottle', of: 'glass', size: [9, 9, 25], kg: 1.1, tags: 'spirits drink' },
      letter: { is: 'envelope' },
      buckle: { of: 'brass', size: [5, 4, 0.5], kg: 0.03 }
    },
    features: {
      sula: { is: 'boat' },
      sea: { is: 'sea' },
      nets: { cls: 'Fixture', of: 'rope', size: [600, 50, 200], kg: 40 },
      step: { cls: 'Fixture', of: 'stone', size: [100, 40, 15], kg: 200 },
      drawings: { cls: 'Fixture', of: 'paper', size: [400, 1, 150], kg: 1 },
      hstove: { is: 'stove' },
      hwireless: { cls: 'Fixture', of: 'bakelite', size: [40, 20, 25], kg: 6 },
      hnets: { cls: 'Fixture', of: 'rope', size: [150, 120, 100], kg: 60 },
      weatherhouse: { cls: 'Fixture', of: 'pine', size: [20, 10, 22], kg: 0.6 },
      photos: { cls: 'Fixture', of: 'paper', size: [80, 1, 40], kg: 1 },
      dwireless: { cls: 'Fixture', of: 'bakelite', size: [40, 20, 25], kg: 5 },
      lamp: { cls: 'Fixture', of: 'brass', size: [150, 150, 200], kg: 900 },
      view: { cls: 'Window', of: 'glass', size: [400, 10, 200], kg: 500 },
      dchair: { cls: 'Fixture', of: 'wood', size: [45, 45, 90], kg: 5 },
      desk: { is: 'desk', of: 'oak' },
      drawer: { cls: 'Fixture', of: 'oak', size: [60, 40, 10], kg: 4 },
      chess: { is: 'chessboard' },
      bunk: { is: 'bunk' },
      cstove: { is: 'stove' },
      themast: { cls: 'Fixture', of: 'steel', size: [600, 600, 9100], kg: 40000 },
      wires: { cls: 'Fixture', of: 'steel', size: [3, 3, 9000], kg: 2000 },
      bunkerdoor: { cls: 'Fixture', of: 'steel', size: [100, 10, 200], kg: 200 },
      hatch: { cls: 'Fixture', of: 'iron', size: [80, 80, 5], kg: 90 },
      transmitter: { cls: 'Fixture', of: 'steel', size: [600, 80, 200], kg: 3000 },
      deck: { cls: 'Fixture', of: 'steel', size: [60, 40, 90], kg: 70 },
      receiver: { cls: 'Fixture', of: 'steel', size: [50, 35, 25], kg: 18 },
      headphones: { cls: 'Fixture', of: 'leather', size: [20, 10, 20], kg: 0.5 },
      hdesk: { is: 'desk', of: 'steel' },
      hclock: { cls: 'Fixture', of: 'steel', size: [35, 8, 35], kg: 3 },
      grille: { cls: 'Fixture', of: 'steel', size: [60, 60, 3], kg: 15 },
      generator: { cls: 'Fixture', of: 'steel', size: [350, 150, 180], kg: 5000 },
      panel: { cls: 'Fixture', of: 'steel', size: [150, 20, 120], kg: 80 },
      tunnel: { cls: 'Fixture', of: 'concrete', size: [70, 7300, 70], kg: 99999 },
      tanks: { cls: 'Fixture', of: 'steel', size: [200, 100, 150], kg: 1500 },
      cutting: { cls: 'Fixture', of: 'water', size: [300, 150, 180], kg: 99999 },
      console: { cls: 'Fixture', of: 'steel', size: [120, 80, 140], kg: 250 },
      board: { cls: 'Fixture', of: 'glass', size: [150, 5, 120], kg: 40 },
      radarlog: { cls: 'Fixture', of: 'paper', size: [23, 32, 2], kg: 0.4 },
      mainswitch: { cls: 'Fixture', of: 'steel', size: [20, 15, 30], kg: 6 },
      coat: { cls: 'Fixture', of: 'wool', size: [60, 10, 110], kg: 1.8 },
      boots: { cls: 'Fixture', of: 'rubber', size: [30, 25, 40], kg: 2.2 },
      estove: { is: 'stove' },
      edesk: { is: 'desk', of: 'pine' },
      forms: { cls: 'Fixture', of: 'paper', size: [30, 21, 15], kg: 3 },
      etransmitter: { cls: 'Fixture', of: 'steel', size: [45, 30, 25], kg: 14 },
      barograph: { cls: 'Fixture', of: 'brass', size: [35, 15, 20], kg: 5 },
      anemometer: { cls: 'Fixture', of: 'brass', size: [60, 60, 300], kg: 20 },
      bar: { cls: 'View', of: 'sand', size: [2000, 100, 10], kg: 999999 },
      drowned: { cls: 'View', of: 'stone', size: [2000, 800, 300], kg: 999999 },
      hut: { cls: 'Fixture', of: 'stone', size: [500, 400, 250], kg: 99999 },
      altar: { cls: 'Fixture', of: 'stone', size: [180, 80, 100], kg: 2000 },
      chair: { is: 'chair' },
      ewindow: { cls: 'Fixture', of: 'stone', size: [150, 80, 300], kg: 9999 },
      body: { cls: 'Fixture', of: 'flesh', size: [60, 30, 185], kg: 90, also: 'watch, wristwatch, wrist watch, satchel, duffel, duffel coat, beard, belt' }
    },
    materials: {
      horn: { like: 'bone', feel: 'polished horn, smooth along its length and faintly ridged across', smell: 'nothing much, and a little of whoever wore it', knock: 'a dull little click' }
    },

    // ------------------------------------------------------------------ oddities
    eggs: [
      { say: ['attention attention', 'say attention attention', 'attention'], text: 'You say it under your breath, the way she does. It comes out wrong: too quick, too warm. She has had twenty-five years of practice, and you have had a week.' },
      { say: ['count to five', 'count in fives', 'count in groups of five'], text: 'You count to five, under your breath. Then again. By the third group you notice you are doing it in her voice, and you stop.' },
      { say: ['call the coastguard', 'radio the coastguard', 'phone the coastguard', 'call for help'], text: 'There is no telephone on Skarth. There is a transmitter that can reach a thousand miles of sea and is not allowed to say anything in words. The coastguard is at Ostra, a hundred and forty miles off, and in thirty years, Dagny says, they have come once.' },
      { say: ['sos', 'send sos', 'mayday', 'send mayday'], text: 'You tap it on the nearest hard thing: three short, three long, three short. The island hears it and does nothing. Your orders say: report at the eight o’clock sked. Nothing about panicking.' },
      { say: ['merry christmas', 'happy christmas'], text: 'It is a few days to Christmas. Nobody on Skarth has put up so much as a sprig of holly. In the village one window has a candle in it, and that is all the Christmas there is.' },
      { say: ['happy solstice', 'happy midwinter', 'longest night'], text: 'The longest night of the year comes round on Skarth like everything else: early, and all at once, and with nothing to stop it.' },
      { say: ['sing silent night', 'sing a carol', 'sing carols'], text: 'You get as far as all is calm. Out here, that feels like tempting fate, and you stop.' },
      { say: ['look at the stars', 'make a wish', 'wish upon a star', 'wish on a star'], if: 'ch=4', text: 'You tip your head back. There are more stars over Skarth tonight than there is dark between them, and the cold comes down off them like something poured. You make a wish. It is not for yourself.' },
      { say: ['go home', 'leave the island', 'leave skarth', 'get a boat home'], text: 'The supply boat is due on the second of January. Until then Skarth is the whole world, and you are on it.' },
      { say: ['smoke a pipe', 'smoke pipe', 'have a smoke'], text: 'You have no pipe of your own, and taking one of Rune’s from the rack would be like reading his letters. Besides, the cottage smells of his tobacco already. You are half smoking it as it is.' },
      { say: ['recite the numbers', 'read the numbers aloud', 'say the numbers'], text: 'You start to say the groups aloud from memory, and find you cannot. They are in her voice, in your head, and there is no room for your own voice in among them.' },
      { say: ['hello marit', 'goodnight marit', 'good night marit', 'marit'], if: 'clue:marit', text: 'You say her name, quietly, to nobody. The wires on the hill go on singing their one note. It is not an answer. It is not quite not an answer, either.' },
      { say: ['zero three hundred', 'oh three hundred', 'o three hundred'], text: 'You say it the Directorate way, and for a moment you are back in a classroom that smelled of floor polish, being told that three o’clock is a time and zero three hundred is an order.' },
      { say: ['dance with the old lady', 'dance with the generator', 'waltz with the generator'], if: 'in:engine', text: 'You lay a hand on her warm green flank and take two steps of a waltz. She thuds on, unimpressed. Rune would have understood.' },
      { say: ['cross myself', 'make the sign of the cross', 'cross yourself'], text: 'You make the sign of the cross, a little crooked, the way you remember it from somewhere. Nothing on Skarth looks round. It is that sort of island, and this has been that sort of week.' },
      { say: ['shipping forecast', 'read the shipping forecast', 'give the forecast'], text: 'You find yourself reciting it the way the mainland wireless does, slow and solemn: Skarth, Ostra Bank, the Skerries. Southwesterly, backing southerly, six to gale eight. Rain later. Poor, becoming very poor.' },
      { say: ['where is rune', 'where is rune aske', 'where is the operator'], if: '!body_found', text: 'That is the question your orders ask, and the island is not answering it. Not yet.' },
      { say: ['whose voice is it', 'who is the voice', 'who is she', 'who is the woman'], if: '!clue:marit', text: 'A woman, young and calm and very close. The Directorate never says whose voices it uses. Somebody on Skarth, you think, might know.' },
      { say: ['write home', 'write a letter home', 'write a letter'], text: 'You begin a letter home in your head. Dear —. You get no further. Anything worth telling them, the Directorate would black out before the supply boat sailed.' },
      { say: ['knock three times', 'knock 3 times'], text: 'You knock three times on the nearest thing, slowly, like somebody in a story. Nothing knocks back. Three o’clock comes round on Skarth every night regardless.' },
      { say: ['walk into the bog', 'step off the path', 'leave the path', 'walk on the bog'], if: 'in:bog', text: 'You put one boot off the stones. The bog takes it to the ankle at once, gently, and then pulls, not gently at all. You get your foot back, and your boot with it, just. After that you stay on the stones.' },
      { say: ['whistle for the wind', 'whistle up the wind'], text: 'Sailors say you should never whistle on a boat; it calls up the wind. You are not on a boat, and the wind on Skarth needs no encouraging.' },
      { say: ['spell my name', 'say my name in numbers', 'my name in numbers'], if: 'broadcast_done', text: 'You spell it out under your breath, letter by letter, and then, without meaning to, in pairs of numbers: one is A, two is B. A child’s code. The oldest code there is. Her voice is already saying it, in your head, before you get there.' },
      { say: ['count the groups', 'count the numbers'], text: 'Thirty-one groups a night, five figures to a group, seven nights to a reel, twelve years. You give up somewhere around the hundred thousands. She never has.' },
      { say: ['check my watch', 'look at my watch', 'synchronize watches'], text: 'Your watch says what the station clock says, give or take. On Skarth there is only one time that matters, and it is not yet.' }
    ]
  };
  root.__KeepersWorlds = root.__KeepersWorlds || {};
  root.__KeepersWorlds.numbers = W;
  if (typeof module !== 'undefined' && module.exports) module.exports = W;
})(typeof window !== 'undefined' ? window : globalThis);
