/* The world of "The Keepers of Forgotten Things" (keepers-story.js): what is in its rooms, and who its people are. */
(function (root) {
  'use strict';
  var W = {
    implicit: false,

    // The sky, chapter by chapter: fog at the way in; a fair first day that ends in the Hush;
    // a gray morning after the night’s rain; sun on the Old Oak in the afternoon; a misty second night.
    weather: [
      { is: 'clear', if: 'ch>=6', temp: 'mild', sky: 'A clean, rinsed sky over the roofs, the fog gone back to the edges where it lives.' },
      { is: 'mist', if: 'ch=5', temp: 'cold', sky: 'A thin white mist, lit from below by lanterns.', night: 'Mist hangs over Ambry, lit gold wherever a window is.' },
      { is: 'fair', if: 'ch=4', temp: 'cool', sky: 'The last of the light lies long and gold across the roofs.' },
      { is: 'fair', if: 'ch=3', temp: 'mild', sky: 'Thin sun, the kind that finds the south side of things and stays there.' },
      { is: 'overcast', if: 'ch=2', temp: 'cool', sky: 'A low gray lid over Ambry. Everything still drips a little from the night’s rain.' },
      { is: 'fog', if: 'ch=1 night1', temp: 'cold', note: 'The Hush has come in.', sky: 'Fog, thick and white, pressed against everything.', night: 'Fog, so thick the lanterns are only smudges in it.' },
      { is: 'fair', if: 'ch=1', temp: 'mild', sky: 'A pale, kind October sky with a few clouds that seem in no hurry.' },
      { is: 'fog', temp: 'cold', sky: 'Fog, white and very still, with an edge to it like a held breath.', night: 'Fog, white in the last of the dusk.' }
    ],

    rooms: {
      // ------------------------------------------------ the way in
      old_road: {
        terrain: 'road',
        listen: 'wind in dry grass, and nothing else at all: no engine, no bird, no road noise from anywhere',
        smell: 'stale diesel fading on the air, wet bracken and cold stone',
        things: {
          old_road: { name: 'old road', also: 'tarmac, surface, stripe', cls: 'Fixture', of: 'gravel', size: [400, 900, 10], kg: 9999, desc: 'Tar gave up on this road a long time ago, and gravel took over. Grass grows down the middle in a neat stripe, like a parting.' },
          fog_bank: { name: 'fog bank', also: 'edge, fog wall', cls: 'View', of: 'air', size: [2000, 50, 600], kg: 0, desc: 'The fog stands across the road to the north like a wall someone forgot to finish. It doesn’t drift. The wind goes round it.', feel: 'cold, and a little denser than air has any right to be', smell: 'wet stone and something like an empty church' },
          bus: { name: 'bus', also: 'coach, exhaust', cls: 'View', of: 'steel', size: [250, 1100, 300], kg: 9000, desc: 'There is no bus now. There was one, and you were on it; its exhaust still hangs in the air. Try as you might, you can’t picture which way it turned.', sound: 'You listen for the bus. Not a whisper of it, though it can only have been gone a minute.' },
          bracken: { name: 'bracken', also: 'verge, ferns', cls: 'Plant', of: 'leaf', size: [300, 80, 70], kg: 30, desc: 'Dead bracken along the verge, rust-red and folded down for the winter.', smell: 'bracken: dry, brown and faintly of tea', found: { text: 'You part the bracken with your foot. Something pale lies tangled in the stems: a bus ticket.', reveals: 'bus_ticket', again: 'Only bracken, and the dent where the ticket lay.' } },
          bus_ticket: { name: 'bus ticket', also: 'ticket', cls: 'Readable', of: 'paper', size: [6, 4, 0.1], kg: 0.001, hidden: true, desc: 'A little paper bus ticket, punched once.', text: 'COUNTY OMNIBUS — SINGLE. The stage it was punched at has worn away, so all it says is that somebody, once, went somewhere.', tags: 'keepsake paper' },
          pothole: { name: 'pothole', also: 'puddle', cls: 'Substance', of: 'water', size: [60, 50, 8], kg: 20, desc: 'A pothole full of rainwater, holding a piece of the dusk very still.' },
          loose_stone: { name: 'loose stone', also: 'pebble', is: 'stone', desc: 'A fist-sized stone kicked loose from the road, gray, with a white quartz vein round its middle like a belt.', under: 'You turn the stone over. A woodlouse looks up, appalled, and leaves at speed.' }
        }
      },
      milestone: {
        terrain: 'road',
        listen: 'the rings settling with small gritty clicks, and birch leaves somewhere ahead',
        smell: 'wet stone, lichen and fog',
        things: {
          lichen: { name: 'lichen', also: 'crust', cls: 'Plant', of: 'moss', size: [20, 1, 30], kg: 0.05, desc: 'Gray-green lichen crusts the back of the milestone, the side nobody reads. On the front, where the rings turn, there’s none at all.', feel: 'dry and crisp, like the edge of an old biscuit' },
          reading_line: { name: 'reading line', also: 'line, mark, notch', cls: 'Fixture', of: 'stone', size: [1, 1, 12], kg: 9999, desc: 'A single straight line cut into the milestone’s face, from the top ring to the bottom. Whatever sign sits on it is the one being read.' },
          carved_signs: { name: 'carved signs', also: 'signs, clover, sun, crescent, moon sign, heart sign, flower sign, star sign', cls: 'Fixture', of: 'stone', many: true, size: [30, 30, 20], kg: 9999, desc: 'Six small signs, cut the same on every ring: a crescent moon, a star, a sun, a clover, a heart and a flower. Fingers have worn them smooth.', verbs: { turn: 'The signs are cut into the rings. It’s the rings that turn.', push: 'The signs are cut into the rings. It’s the rings that turn.' } },
          birch_trunks: { name: 'pale trunks', also: 'birch trunks, trunks', cls: 'View', near: true, of: 'wood', size: [800, 200, 1500], kg: 9999, desc: 'Birch trunks, white as chalk, standing in the fog to the north as if they were waiting to be introduced.' },
          fog_wall: { name: 'wall of fog', also: 'wall, fog wall, fog bank', cls: 'View', of: 'air', size: [2000, 50, 600], kg: 0, desc: [{ if: 'solved:milestone', say: 'The wall of fog to the north has drawn back from a path, like a curtain held aside for you.' }, 'A wall of fog to the north, so white and so still you half expect a door in it.'], smell: 'wet stone and cold' },
          new_path: { name: 'birch path', also: 'path', cls: 'View', near: true, of: 'grass', size: [100, 800, 1], kg: 9999, desc: [{ if: 'solved:milestone', say: 'A path into the birches, plain as day, that you are fairly sure wasn’t there a minute ago. It looks as if it has been walked for centuries.' }, 'Where the road gives up, the fog has swallowed any path there was. You can just see where one ought to be.'] },
          ditch: { name: 'ditch', also: 'drain', cls: 'Fixture', of: 'mud', size: [500, 60, 50], kg: 9999, desc: 'A ditch along the roadside, with an inch of black water in the bottom and a lot of opinions about your shoes.' },
          tussock: { name: 'tussock', also: 'grass, clump', cls: 'Plant', of: 'grass', size: [40, 40, 30], kg: 3, desc: 'A tussock of rough grass at the foot of the milestone, grown up against it like a cat against a leg.', found: { text: 'Deep in the tussock, your fingers find something hard and curled: an empty snail shell, banded brown and yellow.', reveals: 'snail_shell', again: 'Grass, and the cold of the stone.' } },
          snail_shell: { name: 'snail shell', also: 'shell', cls: 'Prop', of: 'shell', size: [2, 2, 1.5], kg: 0.002, hidden: true, desc: 'An empty snail shell, banded brown and yellow, light as a breath. Its owner moved out long ago.', tags: 'keepsake' }
        }
      },
      birch_wood: {
        terrain: 'wood',
        listen: 'birch leaves ticking against one another, and a whisper that stops whenever you turn toward it',
        smell: 'leaf mold, bark and cold fog',
        things: {
          bark_curls: { name: 'curls of bark', also: 'bark, birch bark, curl', cls: 'Prop', of: 'paper', many: true, size: [12, 4, 2], kg: 0.01, desc: 'Curls of fallen birch bark, pale as writing paper. You could write a letter on one, if you were patient and had nothing better.', feel: 'papery on the outside, smooth and pink underneath', tags: 'keepsake' },
          leaf_litter: { name: 'leaf litter', also: 'leaves, fallen leaves', cls: 'Substance', of: 'leaf', size: [400, 400, 5], kg: 50, desc: 'Small yellow birch leaves, thick underfoot, every one the shape of a coin.', found: { text: 'You stir the leaves with your hand. Something round and bright rolls out: a glass marble, blue, with a twist of white in the middle.', reveals: 'marble', again: 'Leaves, and more leaves.' } },
          marble: { name: 'glass marble', also: 'marble', cls: 'Prop', of: 'glass', size: [1.6, 1.6, 1.6], kg: 0.005, hidden: true, desc: 'A blue glass marble with a white twist frozen in the middle of it. Somebody lost this in a playground, once, and cried about it.', fine: 'tiny bubbles caught in the glass, and the white twist turning like smoke', tags: 'toy keepsake' },
          lightning_scar: { name: 'lightning scar', also: 'scar, strike, lightning, split trunk, trunk', cls: 'Fixture', of: 'wood', size: [20, 10, 400], kg: 9999, desc: 'A long black seam down the split birch where the lightning went in. The tree grew round it and carried on, the way birches do.' },
          toadstools: { name: 'toadstools', also: 'toadstool, mushrooms, fungi', cls: 'Plant', of: 'vegetable', many: true, size: [20, 20, 10], kg: 0.1, desc: 'Red toadstools with white spots, exactly as in every picture book, which seems a little too much.', taste: 'better not; you have read the same picture books as everyone else', fixedText: 'You leave the toadstools where they are. Some things are better admired.' },
          bark_path: { name: 'pale path', also: 'path', cls: 'View', near: true, of: 'wood', size: [100, 800, 1], kg: 9999, desc: [{ if: 'solved:birches', say: 'A narrow path, white with fallen bark, running north between birches that have stepped politely aside.' }, 'Paths everywhere, and every one of them, followed for a minute, brings you back here.'] },
          far_stones: { name: 'standing stones', also: 'stones, two stones, gate, dark shape', cls: 'View', of: 'stone', many: true, size: [400, 100, 300], kg: 9999, desc: [{ if: 'solved:birches', say: 'Far up the pale path, a dark shape in the fog: two standing stones, and a gate hung between them.' }, 'Somewhere north, past the trees, something dark and upright stands in the fog. Two somethings. You can’t get a proper look.'] },
          whisper: { name: 'whisper', also: 'whispering', cls: 'Substance', of: 'air', size: [100, 100, 100], kg: 0, desc: 'You can’t see a whisper. You can hear this one, just at the edge of things, saying something that is nearly your name.', sound: 'It is very nearly your name. You stop listening before it gets there.', fixedText: 'You close your hand on it. Nothing, and then a small laugh from somewhere in the leaves.' }
        }
      },
      ferry_landing: {
        terrain: 'jetty',
        listen: 'water sucking quietly at the piles, and the rope across the river creaking now and then, as if something were thinking of pulling on it',
        smell: 'river mud, wet timber and cold',
        things: {
          water_butt: { fill: 'fog-colored water', name: 'water butt', also: 'barrel, tap, rain barrel, butt', cls: 'Container', of: 'oak', size: [60, 60, 90], kg: 40, take: false, lid: false, holds: 200, desc: 'An oak rain barrel under the eaves of nothing in particular, with a brass tap low down. It is full to the brim with fog-colored water.', sound: 'A hollow knock, and then the water inside answering it.', verbs: { turn: 'You turn the tap. Cold brown rainwater runs over your shoes, and you turn it off again.', open: 'You turn the tap. Cold brown rainwater runs over your shoes, and you turn it off again.' } },
          landing: { name: 'wooden landing', also: 'landing, planks, boards, jetty', cls: 'Fixture', of: 'wood', size: [300, 600, 20], kg: 9999, desc: 'Gray planks on tarred piles, jutting out into the river. Some boards are new, some are older than the rest put together.', under: 'You lie on your front and look between the planks. Black water, moving, and the tarred legs of the landing going down into it.' },
          bell_post: { name: 'bell post', also: 'post, signpost', cls: 'Fixture', of: 'oak', size: [15, 15, 180], kg: 60, desc: 'A stout oak post at the end of the landing, polished at shoulder height by people waiting. The little brass bell hangs from a bracket at the top.' },
          mooring_ring: { name: 'mooring ring', also: 'ring, iron ring', cls: 'Fixture', of: 'iron', size: [12, 3, 12], kg: 3, desc: 'An iron ring bolted to the landing for a boat to tie up to. It’s rusted to the color of a fox. Nothing has been tied to it for years.' },
          river_water: { name: 'black water', also: 'water, current, river water', cls: 'Substance', of: 'water', size: [5000, 5000, 300], kg: 99999, desc: 'Black, slow water, deep enough that you can’t see a stone in it. After ten yards the fog takes it.', sound: 'The river says the same long word over and over, under its breath.' },
          stool: { name: 'ferryman’s stool', also: 'stool, three-legged stool', is: 'stool', desc: 'A three-legged stool at the landward end, worn to the shape of somebody who is not here. There is no ferryman. There is still his stool.', under: { text: 'You tip the stool. Underneath, wedged between two planks, is a short clay pipe, its stem snapped off.', reveals: 'clay_pipe', again: 'Planks, and a gap where the pipe was.' } },
          clay_pipe: { name: 'clay pipe', also: 'pipe, broken pipe', cls: 'Prop', of: 'clay', size: [9, 2, 4], kg: 0.02, hidden: true, desc: 'A white clay pipe with its stem snapped short. The bowl is black inside and stamped with a tiny anchor.', smell: 'very old tobacco, and river', tags: 'keepsake tobacco' },
          far_bank: { name: 'far bank', also: 'bank, far side, reeds', cls: 'View', of: 'grass', size: [5000, 100, 300], kg: 9999, desc: 'The far bank is only a darker place in the fog. Now and then the shape of the ferry shows against it, and goes again.' }
        }
      },
      reed_path: {
        terrain: 'riverbank',
        listen: 'reeds rustling against one another, and every so often a stone tipping and settling with a plop',
        smell: 'reed, mud and cold water',
        things: {
          carvings: { name: 'little carvings', also: 'carvings, carving, bell, cup, crown, fish, leaf, carved bell, carved cup, carved crown, carved fish, carved leaf', cls: 'Fixture', of: 'stone', many: true, size: [10, 10, 1], kg: 9999, desc: 'Each stepping stone has its own little carving, cut by a careful hand and worn soft by feet and water. Up close, they tell you nothing about which stones will hold you. That is between you and the stones.', feel: 'smooth, shallow grooves, cold and slick' },
          gate_far: { name: 'gate on the rise', also: 'gate, rise, far gate', cls: 'View', of: 'stone', size: [300, 100, 300], kg: 9999, desc: 'Up the rise to the north, two standing stones make a gate against the sky, with a darker iron shape between them.' },
          reeds: { name: 'reeds', also: 'reed, rushes, bulrushes', cls: 'Plant', of: 'grass', many: true, size: [500, 300, 200], kg: 50, desc: 'Tall reeds, higher than your head, brown at the tips and whispering. The path is the only gap in them.', found: { text: 'You push into the reeds. Caught low among the stems, sodden and folded small, is a paper boat.', reveals: 'paper_boat', again: 'Reeds, and cold water round your ankles.' } },
          paper_boat: { name: 'paper boat', also: 'boat, little boat', cls: 'Prop', of: 'paper', size: [10, 5, 5], kg: 0.005, hidden: true, desc: 'A boat folded from a page of a child’s exercise book, wet through. It sailed a long way to get stuck here. There are sums on the sail, all correct.', tags: 'toy keepsake paper' },
          dark_water: { name: 'dark water', also: 'water, black water, river', cls: 'Substance', of: 'water', size: [800, 800, 100], kg: 99999, desc: 'Black water between the stepping stones, very still, so that the carved stones seem to float on it.' },
          bank: { name: 'muddy bank', also: 'bank, mud', cls: 'Fixture', of: 'mud', size: [300, 200, 50], kg: 9999, desc: 'The bank where the ferry left you: churned mud, and a few footprints that are almost certainly your own.' },
          heron: { name: 'heron', also: 'bird, gray heron', cls: 'Creature', of: 'feather', size: [40, 40, 90], kg: 1.5, desc: 'A gray heron, standing on one leg in the shallows at the edge of the fog and pretending very hard to be a stick.', pet: 'The heron watches your hand come toward it, and then is somewhere else, on slow gray wings.', sound: 'The heron makes no sound at all. It is excellent at that.' },
          path_north: { name: 'rising path', also: 'path, way north', cls: 'View', near: true, of: 'grass', size: [100, 600, 50], kg: 9999, desc: [{ if: 'solved:stones', say: 'Past the stones, the path rises out of the reeds toward a gate between two standing stones.' }, 'Beyond the stepping stones the path rises north, out of the reeds. You’d have to cross first.'] }
        }
      },
      gate: {
        terrain: 'moor',
        listen: 'a hum, very low, that might be in the stones or might be in your ears',
        smell: 'cold stone, wet heather and the fog',
        things: {
          gap: { name: 'gap between the stones', also: 'gap, doorway, door, way through', cls: 'View', near: true, of: 'air', size: [120, 50, 300], kg: 0, desc: 'The gap between the stones is just wide enough for two people side by side, like a door that never needed a door in it.' },
          hinges: { name: 'hinges', also: 'hinge, pins', cls: 'Fixture', of: 'iron', many: true, size: [10, 10, 20], kg: 4, desc: 'Two great iron hinges, black and greased. No handle on the gate, no lock — only these, which somebody has kept in perfect order.', feel: 'cold, and slick with grease' },
          moss: { name: 'moss', also: 'lichen', cls: 'Plant', of: 'moss', size: [30, 2, 100], kg: 0.3, desc: 'Moss grows in the shade where the two stones lean toward each other, everywhere except the two hollows, which are bare and smooth.' },
          turf: { name: 'trodden turf', also: 'turf, heather, sward', cls: 'Fixture', of: 'grass', size: [400, 400, 5], kg: 9999, desc: 'The turf before the gate is worn into two paths that meet here: one from the birches, one from the reeds.', found: { text: 'In the worn turf right under the gate, something glints: a hairpin, bent into a little zigzag.', reveals: 'hairpin', again: 'Turf, and the dent where the hairpin was.' } },
          hairpin: { name: 'hairpin', also: 'pin, bobby pin', cls: 'Prop', of: 'steel', size: [5, 0.5, 0.2], kg: 0.001, hidden: true, desc: 'A hairpin bent into a zigzag, the way people fidget with them when they are waiting for someone.', tags: 'keepsake' },
          haze: { name: 'village roofs', also: 'roofs, haze, village, silver haze', cls: 'View', of: 'slate', many: true, size: [5000, 1000, 500], kg: 9999, desc: [{ if: 'gate_open', say: 'Through the open gate, the fog has thinned to a silver haze, and under it are roofs: slate, chimneys, a clock tower, all very small and very real.' }, 'Through the bars of the gate, nothing but fog. Whatever is on the other side is keeping itself to itself.'] },
          fog_behind: { name: 'fog behind', also: 'fog bank, way back', cls: 'View', of: 'air', size: [2000, 50, 600], kg: 0, desc: [{ if: 'gate_open', say: 'Behind you the fog has closed up like a door. There is no way back through it, and it seems in no hurry to offer one.' }, 'Behind you, the fog you came through, waiting politely.'] }
        }
      },

      // ------------------------------------------------ Ambry
      gate_lane: {
        terrain: 'street',
        listen: 'a door shutting somewhere, a kettle starting to sing behind a window, footsteps that stop when you look',
        smell: 'coal smoke, wet cobbles and somebody’s supper',
        things: {
          cobbles: { name: 'cobbles', also: 'cobblestones, setts', cls: 'Fixture', of: 'stone', many: true, size: [300, 2000, 10], kg: 9999, desc: 'Round gray cobbles, polished on top by three hundred years of feet and dark with moss between.' },
          lane_lamps: { name: 'lane lamps', also: 'lamps, lamp at each end', cls: 'Light', of: 'iron', many: true, size: [30, 30, 300], kg: 80, lit: true, take: false, fixedText: 'They are bolted to their posts, and the posts to the ground.', desc: 'One lamp at the gate end of the lane, one at the square end, both oil, both trimmed by somebody who cares.' },
          thimble_sign: { name: 'thimble sign', also: 'sign, thimble', cls: 'Readable', of: 'tin', size: [30, 2, 30], kg: 1, take: false, fixedText: 'It is screwed to the wall, and Ambry would miss it.', desc: 'A tin sign cut in the shape of a thimble, painted silver, with a little dent in the top where a finger would go.', text: 'THIMBLE LANE.' },
          houses: { name: 'crooked houses', also: 'houses, house fronts, leaning houses', cls: 'View', near: true, of: 'brick', many: true, size: [2000, 800, 900], kg: 9999, desc: 'Narrow houses leaning in over the lane, as if they wanted a closer look at you. Their windows are lit and their curtains are not quite drawn.' },
          lit_windows: { name: 'lit windows', also: 'windows, curtains', cls: 'Window', of: 'glass', many: true, size: [100, 5, 120], kg: 20, desc: 'Small windows with yellow light behind them, and here and there a curtain twitching back into place.', view: 'Through a gap in a curtain: a table laid for one, a lamp, a cat asleep on a chair. Somebody’s ordinary evening.' },
          painted_gate: { name: 'closed gate', also: 'iron gate behind, way out', cls: 'View', near: true, of: 'iron', size: [200, 10, 250], kg: 9999, desc: [{ if: 'ch>=2', say: 'At the bottom of the lane, the gate between the two stones is shut so flat against the fog that it looks painted there.' }, 'At the bottom of the lane, the gate you came through, and the fog leaning on it from outside.'] },
          tabby: { name: 'tabby cat', also: 'cat, tabby', cls: 'Creature', of: 'fur', size: [25, 50, 30], kg: 4, desc: 'A fat tabby cat on a windowsill, watching the lane with the air of an official who has seen all the papers and is not impressed.', pet: 'The tabby allows one stroke, from ears to tail, and then looks pointedly at the windowsill until you stop.', sound: 'A purr like a distant motorcycle.' },
          milk_bottle: { name: 'milk bottle', also: 'empty bottle', cls: 'Container', of: 'glass', size: [7, 7, 22], kg: 0.35, holds: 0.6, desc: 'An empty milk bottle on a doorstep, rinsed and waiting for a milkman who, in Ambry, may well never come.', tags: 'container' }
        }
      },
      square: {
        terrain: 'square',
        listen: 'pigeons, a broom somewhere, and every so often a coin dropping into the well, a long way down',
        smell: 'cold stone, baking bread from somewhere close, and lamp oil',
        things: {
          well_roof: { name: 'little roof', also: 'roof, well roof, shingles', cls: 'Fixture', of: 'wood', size: [160, 160, 80], kg: 9999, desc: 'A little shingled roof over the well, mossy on the north slope, with a weathervane no bigger than a sparrow that points wherever it likes.' },
          well_coping: { name: 'stone coping', also: 'stone, coping, well stone, rim', cls: 'Fixture', of: 'stone', size: [150, 150, 70], kg: 9999, desc: 'The stone rim of the well, polished by elbows. Initials are scratched all round it, some very old and some, guiltily, quite new.', feel: 'cold, smooth, with the faint ridges of initials' },
          lanes: { name: 'diagonal lanes', also: 'lanes, lane, diagonals', cls: 'View', of: 'stone', many: true, size: [300, 2000, 400], kg: 9999, desc: 'Narrow lanes run off the square on every diagonal, like the spokes of a wheel somebody built from memory.' },
          louvers: { name: 'belfry louvers', also: 'louvers, belfry, bells', cls: 'View', of: 'wood', many: true, size: [200, 20, 200], kg: 9999, desc: 'High in the clock tower, slatted louvers hide the bells. Pigeons sit on the slats and argue about something.' },
          ring_cobbles: { name: 'ringed cobbles', also: 'cobbles, rings of cobbles, cobblestones', cls: 'Fixture', of: 'stone', many: true, size: [2000, 2000, 10], kg: 9999, desc: 'The cobbles of the square are laid in rings around the well, ring outside ring, like the ripples from something dropped there a very long time ago.' },
          well_plate: { name: 'well plate', also: 'plate, brass plate', cls: 'Readable', of: 'brass', size: [20, 1, 10], kg: 0.5, take: false, fixedText: 'It is screwed to the stone of the well.', desc: 'A brass plate on the well’s rim, polished by sleeves.', text: 'WISHES KEPT HERE. ASK CLEMENTINE.' },
          cellar_door: { name: 'cellar door', also: 'little door, steps down', cls: 'Door', of: 'oak', size: [70, 8, 140], kg: 30, desc: 'Steps go down beside the well to a low oak door with a coin for a knob. It belongs to the keeper of the well.' },
          square_bench: { name: 'square bench', also: 'bench, seat', is: 'bench', desc: 'A wooden bench facing the well, its slats worn pale where people sit to decide what to wish for.', under: { text: 'You look under the bench. A coin has rolled into the corner where the leg meets the cobbles: an old penny, dark brown, that never made it to the well.', reveals: 'old_penny', again: 'Only cobbles, and a sweet wrapper too faded to read.' } },
          old_penny: { name: 'old penny', also: 'penny, brown coin', cls: 'Prop', of: 'copper', size: [3, 3, 0.2], kg: 0.009, hidden: true, desc: 'A big old penny, worn nearly smooth. It was meant for the well and lost its nerve.', tags: 'coin keepsake' },
          pigeons: { name: 'pigeons', also: 'pigeon, birds', cls: 'Creature', of: 'feather', many: true, size: [100, 100, 30], kg: 3, desc: 'Pigeons walking about the square with their hands behind their backs, inspecting the cobbles.', pet: 'The pigeons step out of reach, one by one, with no sense of urgency at all.', sound: 'A soft, continuous grumble, like a committee.' },
          noticeboard: { name: 'noticeboard', also: 'notices, board', cls: 'Readable', of: 'wood', size: [80, 5, 60], kg: 15, take: false, fixedText: 'It is nailed to a post, and the post to Ambry.', desc: 'A noticeboard under a little roof by the Town Hall steps, with three notices on it, all in the Mayor’s big hand.', text: 'LOST: NOTHING. FOUND: EVERYTHING. KEEPERS PLEASE COLLECT. — Below that: COUNCIL OF KEEPERS MEETS WHEN IT MUST. — And at the bottom, newest: OUR STORY IS TO BE WRITTEN. BE KIND TO THE REPORTERS.' },
          window_lanterns: { name: 'window lanterns', also: 'lanterns, lights in windows', cls: 'View', near: true, of: 'tin', many: true, size: [2000, 100, 800], kg: 9999, desc: [{ if: 'finale', say: 'A lantern in every window round the square, and every face in Ambry under them.' }, { if: 'ch>=5', say: 'Lanterns in the windows round the square, one after another, against the dark.' }, 'Round the square the windows wait, each with a lantern on the sill, unlit until evening.'] }
        }
      },
      wish_cellar: {
        terrain: 'cellar', owner: 'clementine',
        listen: 'a soft, far-off ringing down the curved pipe, and then the chink of a coin arriving',
        smell: 'cold stone, copper and old paper',
        things: {
          label_packet: { name: 'packet of blank labels', also: 'packet, paper, blank labels, spare labels', cls: 'Prop', of: 'paper', size: [8, 5, 1], kg: 0.02, desc: 'A paper packet of tiny blank labels, waiting for the next year of wishes.' },
          curved_pipe: { name: 'curved pipe', also: 'pipe, speaking pipe, brass pipe', cls: 'Fixture', of: 'copper', size: [10, 10, 200], kg: 30, desc: 'A copper pipe curving out of the wall from the well above, green at the joints, with a trumpet mouth at about the height of an ear.', sound: 'You put your ear to the pipe. The square, very small: pigeons, a voice, the creak of the winch. Then a coin goes past, ringing all the way down, and somebody far away wishes for rain.' },
          counting_table: { name: 'counting table', also: 'table', is: 'table', desc: 'A round table with a rim to stop coins rolling off, and the felt on it worn through in the middle from a lifetime of counting.' },
          coin_scales: { name: 'coin scales', also: 'scales, balance, brass scales', is: 'scales', owner: 'clementine', desc: 'Little brass scales with a pan on each side and a box of weights, for telling a real coin from a hopeful one.' },
          tea_candle: { name: 'cellar candle', also: 'candle, candle stub', is: 'candle', lit: true, desc: 'A fat candle on a saucer, burned halfway down, so Clementine can read her labels.' },
          matches: { name: 'box of matches', also: 'matches, matchbox', is: 'matches', owner: 'clementine', desc: 'A box of household matches[[tea_candle| beside the candle]], the striking strip worn shiny.' },
          holed_coin: { name: 'holed coin', also: 'coin with a hole, foreign coin', cls: 'Prop', of: 'brass', size: [2.5, 2.5, 0.2], kg: 0.004, hidden: true, desc: 'A brass coin with a square hole in the middle, from somewhere far away. Somebody threw it in a well a great distance from here and it came the whole way.', tags: 'coin keepsake' },
          sorting_stool: { name: 'sorting stool', also: 'stool', is: 'stool', desc: 'A low stool by the table, with a cushion Clementine has sat flat.', under: { text: 'Under the stool, in the dust, a coin with a hole through the middle, one that missed its jar.', reveals: 'holed_coin', again: 'Dust, and the round print where the coin lay.' } }
        }
      },
      town_hall: {
        terrain: 'hall',
        listen: 'the slow tock of a clock somewhere, and the building settling round you like an old dog',
        smell: 'beeswax polish, old paper and cold tea',
        things: {
          office_door: { name: 'office door', also: 'door, east door', cls: 'Door', of: 'oak', size: [90, 5, 210], kg: 40, desc: 'A paneled oak door to the east, with MAYOR painted on it in gold that has been touched up many times.' },
          knot_ceiling: { name: 'painted knots', also: 'knots, painted ceiling, gold knots', cls: 'Picture', of: 'paint', many: true, size: [1000, 800, 1], kg: 9999, take: false, fixedText: 'They are painted on the ceiling, a long way up.', desc: 'The whole ceiling is knots in gold leaf: reef knots, bowlines, true-lovers’ knots, a hangman’s knot painted very small in a corner, and one in the middle that you can’t follow with your eye however hard you try.' },
          round_windows: { name: 'round windows', also: 'windows, window', cls: 'Window', of: 'glass', many: true, size: [90, 10, 90], kg: 30, desc: 'Round windows like portholes, set deep in the wall.', view: 'Through the round glass, the square in a circle: the well, the pigeons, the tower, like something in a locket.' },
          staircase: { name: 'staircase', also: 'stairs, banister', is: 'stairs', desc: 'A staircase with a banister worn to silk, climbing to the guest rooms under the eaves.' },
          umbrella_stand: { name: 'umbrella stand', also: 'stand', cls: 'Container', of: 'brass', size: [25, 25, 60], kg: 4, holds: 20, take: false, fixedText: 'It is heavier than it looks, and the Mayor would ask.', desc: 'A brass umbrella stand by the door, shaped like a boot.' },
          umbrella: { name: 'black umbrella', also: 'umbrella, brolly', is: 'umbrella', in: 'umbrella_stand', desc: 'A big black umbrella with a crook handle, left in the stand by whoever is keeping it for whoever lost it.' },
          doormat: { name: 'doormat', also: 'mat', cls: 'Prop', of: 'straw', size: [80, 50, 2], kg: 2, desc: 'A coir doormat with WELCOME woven into it, the W worn almost away.', under: { text: 'You lift the doormat. Underneath, flattened, a twist of peppermints, waiting for somebody to need them.', reveals: 'peppermint', again: 'Only the paler boards where the mat lies.' } },
          peppermint: { name: 'peppermints', also: 'peppermint, mints, mint, sweets, twist of paper', cls: 'Food', of: 'sugar', many: true, endless: true, size: [6, 3, 2], kg: 0.04, hidden: true, desc: 'A twist of waxed paper full of white peppermints, flattened a little but perfectly good, and more of them than seems likely.', eat: 'You unscrew the twist and take a peppermint. Your eyes water. There seem to be just as many left.', taste: 'peppermint, so strong your eyes water', tags: 'food sweet' },
          hall_bench: { name: 'hall bench', also: 'bench, settle', is: 'bench', desc: 'A high-backed settle by the door, for anyone kept waiting to see the Mayor. It is very upright, and so are you, on it.' }
        }
      },
      council_room: {
        terrain: 'hall',
        listen: 'nothing, the kind of nothing that is left in a room after a vote',
        smell: 'chalk dust, beeswax and old arguments',
        things: {
          council_door: { name: 'council door', also: 'door', cls: 'Door', of: 'oak', size: [90, 5, 210], kg: 40, desc: 'A heavy oak door, closed quietly behind every vote.' },
          rolled_map: { name: 'rolled map', also: 'map, roll, tube of paper', cls: 'Prop', of: 'paper', size: [80, 6, 6], kg: 0.3, take: false, desc: 'A map rolled tight and tied with ribbon, propped in the corner since the vote. The knot is one of the Mayor’s, and it looks as if it would rather you didn’t.', verbs: { open: 'The knot is one of the Mayor’s, and undoing it would take an afternoon. You leave it be.', read: 'It’s rolled tight. All you can see is the back of the paper.' } },
          horseshoe_table: { name: 'horseshoe table', also: 'table, horseshoe', is: 'table', size: [600, 400, 75], kg: 200, desc: 'A great table bent into a horseshoe, open toward the door, so that whoever stands there faces everyone at once.' },
          carved_chairs: { name: 'carved chairs', also: 'chairs, chair, keeper signs, signs, glove chair, key chair, lamp chair, balloon chair', cls: 'Seat', of: 'oak', many: true, size: [50, 50, 100], kg: 7, take: false, fixedText: 'Every chair belongs to somebody, and says so on its back.', desc: 'Eighteen oak chairs, each with its keeper’s sign carved in the back: a glove, a key, a lamp, a balloon, a button, a coin, a bottle, a hat, a clock face, an earring, a map, a teacup and more.' },
          raindrop_chair: { name: 'raindrop chair', also: 'small chair, raindrop, newer chair', cls: 'Seat', of: 'pine', size: [35, 35, 70], kg: 3, take: false, fixedText: 'It is somebody’s, and smaller than the rest. You leave it.', desc: 'A smaller, newer chair, pine not oak, with a raindrop carved on its back by someone who took great care over it. Its seat is a good deal lower than the others.' },
          gavel: { name: 'gavel', also: 'hammer, mallet', cls: 'Prop', of: 'oak', size: [25, 6, 8], kg: 0.4, owner: 'beatrix', desc: 'The Mayor’s gavel, its head carved into a knot. The block it goes with is dented in one place, deeply, from some long-ago vote.', verbs: { hit: 'You tap the gavel once on the table. The room seems to sit up straighter.', knock: 'You tap the gavel once on the table. The room seems to sit up straighter.' } },
          felt_duster: { name: 'felt duster', also: 'duster, eraser', cls: 'Prop', of: 'cloth', size: [12, 5, 4], kg: 0.05, desc: 'A felt duster for the slate, white with old chalk. Nobody has used it on the vote.', verbs: { clean: 'You hold the duster up to the slate, and think better of it. That vote is not yours to rub out.' } },
          minute_book: { name: 'minute book', also: 'minutes', cls: 'Readable', of: 'paper', size: [22, 30, 3], kg: 0.8, owner: 'beatrix', desc: 'A long, thin book of council minutes in a dozen different hands.', text: 'You open it at random. “Item: the bandstand to be painted green. Carried.” Further on, in a different ink: “Item: the bandstand still not painted. Noted.” And further still: “Item: the bandstand painted. Nobody can remember voting for green.”' },
          water_jug: { name: 'water jug', also: 'jug, carafe', cls: 'Container', of: 'glass', size: [12, 12, 25], kg: 0.9, holds: 1.2, desc: 'A glass jug at the head of the table, empty, with a ring of dried water inside at the level of the last long meeting.' }
        }
      },
      mayor_office: {
        terrain: 'office', owner: 'beatrix',
        listen: 'the scratch of a nib that isn’t there, and the square going about its business outside the window',
        smell: 'ink, beeswax and lavender water',
        things: {
          office_shelves: { name: 'tall shelves', also: 'shelves, shelf, bookshelves', cls: 'Fixture', of: 'oak', many: true, size: [300, 40, 280], kg: 9999, desc: 'Floor-to-ceiling shelves, every ledger on them bound in the same faded green and labeled by year. The years go back further than seems likely.' },
          mayor_desk: { name: 'Mayor’s desk', also: 'desk, writing desk', is: 'desk', desc: 'A broad desk of dark wood, very tidy, with everything squared to its edge[[blotter| except one teacup ring]].' },
          knot_inkwell: { name: 'knot inkwell', also: 'inkwell, ink, desk set, set', is: 'inkwell', desc: 'An inkwell of green glass shaped like a knot, so that the ink seems to go in at one end and never come out.' },
          blotter: { name: 'blotter', also: 'teacup ring, ring, cup, teacup', is: 'blotter', desc: 'A green blotter crossed with the ghosts of a thousand signatures — and, near the edge, a brown teacup ring, sharp on one side and smeared on the other, as if the cup were set down in a hurry and snatched up again.' },
          office_window: { name: 'office window', also: 'window', cls: 'Window', of: 'glass', size: [100, 5, 140], kg: 30, desc: 'A tall window looking out over the square.', view: 'The square below: the well, the cobbles in their rings, and the clock tower, a little behind the times.' },
          mayor_chair: { name: 'Mayor’s chair', also: 'chair, armchair', is: 'armchair', desc: 'A leather armchair with a high back, gone shiny on the arms. It has the Mayor’s shape, and you suspect it always will.' },
          dip_pen: { name: 'dip pen', also: 'pen, nib', is: 'pen', owner: 'beatrix', desc: 'A wooden dip pen with a steel nib, the end of the handle chewed, which you would not have expected of the Mayor.' },
          desk_drawer: { name: 'desk drawer', also: 'drawer', is: 'drawer', desc: 'The desk’s one drawer, with a brass knob shaped like a knot.' },
          pocket_watch: { name: 'pocket watch', also: 'watch, silver watch', is: 'pocket watch', in: 'desk_drawer', owner: 'beatrix', desc: 'A silver pocket watch, engraved inside the lid in a hand that is not the Mayor’s: I’LL BE RIGHT BACK. It keeps excellent time.', tags: 'keepsake' },
          sealing_wax: { name: 'sealing wax', also: 'wax, stick of wax', cls: 'Prop', of: 'wax', size: [10, 1, 1], kg: 0.02, in: 'desk_drawer', owner: 'beatrix', desc: 'A stick of red sealing wax, one end melted to a blunt nose. Every invitation that ever left this office went out sealed with it.' }
        }
      },
      guest_rooms: {
        terrain: 'bedroom',
        listen: [{ if: 'night1 !slept', say: 'fog pressing against the glass, and footsteps passing in the square below, and fading' }, 'the square going about its day under the round windows'],
        smell: 'lavender, starch and a clean, cold window',
        things: {
          tower_view: { name: 'view of the clock tower', also: 'tower, clock tower, view', cls: 'View', of: 'stone', size: [600, 600, 3000], kg: 9999, desc: 'Through the round window, the clock tower across the square, close enough that you could count the bricks.' },
          narrow_beds: { name: 'narrow beds', also: 'beds, bed, quilts, quilt, patchwork', cls: 'Bed', of: 'pine', many: true, size: [90, 190, 60], kg: 30, desc: 'Two narrow beds with patchwork quilts. Each patch looks as if it was cut from a different coat, and probably was.', under: { text: 'You look under the nearer bed. One sock, gray, very far from home.', reveals: 'odd_sock', again: 'Floorboards, and nothing else.' } },
          odd_sock: { name: 'odd sock', also: 'sock, gray sock', cls: 'Wearable', of: 'wool', size: [25, 10, 2], kg: 0.04, hidden: true, desc: 'A single gray sock, darned at the heel. It has no pair. In Ambry that is probably the point.', tags: 'keepsake' },
          water_jug: { name: 'jug of water', also: 'jug, water, jugs', cls: 'Drink', of: 'water', size: [14, 14, 22], kg: 1.5, endless: true, take: false, fixedText: 'You leave the jug on the washstand, where it can do some good.', desc: 'A plain white jug of water on the washstand, with a glass upside down on top of it.', taste: 'cold water that tastes faintly of the jug' },
          washstand: { name: 'washstand', also: 'basin, stand', cls: 'Table', of: 'pine', size: [60, 40, 80], kg: 12, desc: 'A pine washstand with a white basin and a cake of soap that smells of lavender.' },
          round_window: { name: 'round window', also: 'window, windows, round windows', cls: 'Window', of: 'glass', size: [60, 10, 60], kg: 15, desc: 'A round window under the eaves.', view: [{ if: 'night1 !slept', say: 'Through the round window: white. The fog is so thick against the glass that it might be painted on.' }, 'Through the round window: the square, the well, and the clock tower close enough to read.'] },
          middle_door: { name: 'door between', also: 'connecting door, middle door', cls: 'Door', of: 'pine', size: [70, 4, 180], kg: 20, desc: 'The door between the two rooms, propped open with a shoe.' },
          stairs_door: { name: 'stairs door', also: 'door, door to the stairs', cls: 'Door', of: 'oak', size: [80, 5, 190], kg: 30, desc: [{ if: 'night1 !slept', say: 'The door to the stairs, locked from outside. A draft comes under it, and a folded note has come under it too.' }, 'The door to the stairs, unlocked now.'] },
          satchel: { name: 'canvas satchel', also: 'satchel, bag', is: 'satchel', desc: 'A canvas satchel hanging on the back of the door, with a luggage label tied to the strap: FOR THE REPORTERS. It smells new.' },
          chamber_candle: { name: 'chamber candle', also: 'candle, candlestick', is: 'candle', desc: 'A candle in an enamel holder with a ring for your finger, the kind for going up to bed by.' },
          eaves: { name: 'eaves', also: 'sloping ceiling, slope', cls: 'Fixture', of: 'plaster', many: true, size: [400, 200, 100], kg: 9999, desc: 'The ceiling slopes down to meet the wall on the square side, so that you learn quite quickly where not to stand up.' }
        }
      },
      two_door: {
        terrain: 'street',
        listen: 'two silences, side by side, not speaking to each other',
        smell: 'cold stone, and very faintly, from one side, wool, and from the other, metal polish',
        things: {
          front_doors: { name: 'two front doors', also: 'doors, door, front doors', cls: 'Fixture', of: 'wood', many: true, size: [200, 5, 200], kg: 9999, desc: 'Two front doors, painted the same gray, each with its own knocker. They open away from each other, as if they’d agreed to.' },
          house_front: { name: 'gray house', also: 'house, halves, front, two halves, reflection', cls: 'View', near: true, of: 'stone', size: [800, 800, 1200], kg: 9999, desc: 'A tall, narrow house split exactly down the middle, gray on both sides, with a line down the front where the two halves meet like the pages of a closed book.' },
          glove_knocker: { name: 'glove knocker', also: 'glove-shaped knocker, ida’s knocker', cls: 'Fixture', of: 'iron', size: [10, 4, 15], kg: 1, desc: 'An iron knocker on the left door, shaped like a glove, fingers together, as if about to knock by itself.', verbs: { knock: 'You lift the iron glove and let it fall. The knock goes into the left half of the house and nowhere else.', use: 'You lift the iron glove and let it fall. The knock goes into the left half of the house and nowhere else.' } },
          earring_knocker: { name: 'earring knocker', also: 'drop earring knocker, margit’s knocker', cls: 'Fixture', of: 'brass', size: [6, 3, 15], kg: 0.6, desc: 'A brass knocker on the right door, shaped like a long drop earring.', verbs: { knock: 'You lift the brass earring and let it fall. A small bright knock, and the right half of the house listens.', use: 'You lift the brass earring and let it fall. A small bright knock, and the right half of the house listens.' } },
          ida_sign: { name: 'Ida’s sign', also: 'left sign, glove sign, signs, sign', cls: 'Readable', of: 'wood', size: [40, 2, 15], kg: 1, take: false, fixedText: 'It is screwed to the door.', desc: 'A painted sign on the left door, gray letters on white.', text: 'IDA — SINGLE GLOVES.' },
          margit_sign: { name: 'Margit’s sign', also: 'right sign, earring sign', cls: 'Readable', of: 'wood', size: [40, 2, 15], kg: 1, take: false, fixedText: 'It is screwed to the door.', desc: 'A painted sign on the right door, exactly the same as the other but for what it says.', text: 'MARGIT — SINGLE EARRINGS.' },
          doorsteps: { name: 'doorsteps', also: 'step, steps, doorstep', cls: 'Fixture', of: 'stone', many: true, size: [300, 50, 20], kg: 9999, desc: 'Two stone doorsteps, side by side, each scrubbed white and each scrubbed on a different day.' },
          boot_scraper: { name: 'boot scraper', also: 'scraper', cls: 'Fixture', of: 'iron', size: [30, 10, 15], kg: 5, desc: 'One iron boot scraper set in the cobbles exactly in the middle, so that both sisters must share it, and so that neither does.', behind: { text: 'Behind the scraper, wedged against the wall, a little silver thimble with a dent in its crown.', reveals: 'thimble', again: 'Cobbles, and the cold of the wall.' } },
          thimble: { name: 'silver thimble', also: 'thimble', cls: 'Prop', of: 'silver', size: [2, 2, 2.5], kg: 0.006, hidden: true, desc: 'A small silver thimble, dented in the crown by years of pushing needles. Somebody has missed it.', tags: 'keepsake' }
        }
      },
      glove_shop: {
        terrain: 'shop', owner: 'ida',
        listen: 'the stove ticking, and the faint rustle of hundreds of gloves stirring in the draft from the door',
        smell: 'wool, leather and the iron of a warm stove',
        things: {
          pot_stove: { name: 'pot-bellied stove', also: 'stove', is: 'stove', desc: 'A little pot-bellied stove in the corner, warm, with a pair of damp gloves set to dry on the rail around it: a child’s yellow knitted pair.', smell: 'hot iron and drying wool' },
          shop_bell: { name: 'shop bell', also: 'doorbell, bell over the door', cls: 'Instrument', of: 'brass', size: [6, 6, 8], kg: 0.2, take: false, fixedText: 'It is on a spring over the door.', desc: 'A small brass bell on a curl of spring over the door.', play: 'You flick the shop bell. It jangles, and a few hundred single gloves seem to look round.' },
          glove_pins: { name: 'glove pins', also: 'pins, pin', cls: 'Prop', of: 'steel', many: true, size: [3, 0.5, 0.5], kg: 0.002, take: false, fixedText: 'Every pin holds a glove; you leave them be.', desc: 'Long steel pins with round black heads, one through the cuff of every glove on the wall.' },
          customer_chair: { name: 'customer’s chair', also: 'chair, armchair', is: 'armchair', desc: 'A worn armchair for anyone who comes looking for a glove, and has to sit down when they find it.', under: { text: 'Down the side of the cushion: a pressed oak leaf, kept flat in a fold of tissue.', reveals: 'oak_leaf', again: 'Crumbs, and the springs of the chair.' } },
          oak_leaf: { name: 'pressed oak leaf', also: 'leaf, oak leaf, tissue', cls: 'Prop', of: 'leaf', size: [10, 6, 0.2], kg: 0.002, hidden: true, desc: 'An oak leaf pressed flat and kept in a fold of tissue paper, gold and brown. On the tissue, in a child’s capitals: FOR IDA.', tags: 'keepsake flower' },
          stretchers: { name: 'glove stretchers', also: 'stretchers, glove tongs', cls: 'Tool', of: 'wood', many: true, size: [25, 3, 2], kg: 0.1, owner: 'ida', desc: 'A pair of wooden glove stretchers, like long tongs, for easing a shrunken finger back to its proper shape.' },
          darning_egg: { name: 'darning egg', also: 'egg, darning mushroom', cls: 'Prop', of: 'wood', size: [6, 6, 12], kg: 0.08, owner: 'ida', desc: 'A wooden darning mushroom, worn smooth, with a needle still stuck in the head of it and a strand of gray wool trailing.' },
          folding_ladder: { name: 'folding ladder', also: 'ladder', is: 'ladder', desc: [{ if: 'attic_open', say: 'A folding ladder let down from the hatch, its rungs dusty.' }, 'A folding ladder, pulled up and stowed in the hatch overhead. You can just see its feet.'] }
        }
      },
      earring_shop: {
        terrain: 'shop', owner: 'margit',
        listen: 'a clock with a light, hurried tick, and nothing else at all',
        smell: 'metal polish, velvet and cold air',
        things: {
          counter: { name: 'counter', also: 'shop counter', is: 'counter', desc: 'The counter, the twin of the one through the wall, except that this one has nothing on it but a square of black velvet[[tweezers| and a pair of tweezers, laid exactly parallel]].', under: { text: 'Under the counter, caught in a crack in the floorboards, a single loose pearl.', reveals: 'loose_pearl', again: 'Floorboards, swept.' } },
          loose_pearl: { name: 'loose pearl', also: 'pearl', cls: 'Prop', of: 'shell', size: [0.8, 0.8, 0.8], kg: 0.001, hidden: true, desc: 'A small pearl, drilled through, that has come loose from whatever it hung on. Margit will want it for her boards.', tags: 'keepsake' },
          tweezers: { name: 'tweezers', also: 'pair of tweezers', cls: 'Tool', of: 'steel', many: true, size: [10, 1, 0.5], kg: 0.01, owner: 'margit', desc: 'Fine steel tweezers, for picking up earrings too small and too precious for fingers.' },
          loupe: { name: 'jeweler’s glass', also: 'loupe, eyeglass, lens', is: 'magnifying glass', size: [3, 3, 3], kg: 0.03, owner: 'margit', desc: 'A jeweler’s eyeglass in black horn, for reading the tiny marks stamped inside a hoop.' },
          shop_mirror: { name: 'counter mirror', also: 'mirror, looking glass', cls: 'Mirror', of: 'glass', size: [25, 2, 35], kg: 1.5, desc: 'A mirror on a stand at the end of the counter, for trying on an earring that has no partner.' },
          hanger: { name: 'wooden hanger', also: 'hanger, coat hanger', cls: 'Fixture', of: 'wood', size: [45, 2, 20], kg: 0.2, desc: 'A wooden hanger on the coat stand, holding the navy coat as straight as a soldier.' },
          tick_clock: { name: 'little clock', also: 'clock, carriage clock', is: 'clock', size: [10, 7, 14], kg: 0.8, owner: 'margit', desc: 'A little brass carriage clock on the shelf, ticking fast and light, as if it were afraid of missing something.' },
          folding_ladder_e: { name: 'folding ladder', also: 'ladder', is: 'ladder', desc: [{ if: 'attic_open', say: 'A folding ladder let down from the hatch, its rungs dusty.' }, 'A folding ladder stowed up in the hatch. Only its feet show.'] }
        }
      },
      attic: {
        terrain: 'attic',
        listen: 'the roof ticking as it cools, and a draft whistling very thinly through a slate somewhere',
        smell: 'dust, dry rot and a very old cedar smell',
        things: {
          thick_dust: { name: 'thick dust', also: 'dust', is: 'dust', desc: 'Dust lies thick and even over everything, gray as a cat, except for one swept path from the hatches to the trunk.' },
          swept_path: { name: 'swept path', also: 'path, clear path', cls: 'Fixture', of: 'wood', size: [60, 400, 1], kg: 9999, desc: 'A path through the dust, worn clear, from the hatches to the trunk and back.' },
          ridge_beam: { name: 'ridge beam', also: 'ridge, beam, roof beam', cls: 'Fixture', of: 'oak', size: [20, 1200, 20], kg: 500, desc: 'The ridge beam runs the whole length of the house, over both halves, the one thing in it that does not take sides.' },
          floor_hatches: { name: 'floor hatches', also: 'hatches, hatch, trapdoors', cls: 'Door', of: 'pine', many: true, size: [70, 70, 4], kg: 10, desc: 'Two square hatches in the floor, one at each end: one down into gloves, one down into earrings.' },
          dummy: { name: 'dressmaker’s dummy', also: 'dummy, mannequin', cls: 'Furniture', of: 'canvas', size: [40, 30, 160], kg: 6, desc: 'A dressmaker’s dummy in faded canvas, standing in a corner like somebody waiting to be asked to dance.' },
          rocking_horse: { name: 'rocking horse', also: 'horse', cls: 'Furniture', of: 'wood', size: [40, 110, 80], kg: 15, desc: 'A dappled rocking horse with most of its mane gone and one glass eye. It is just big enough for two small girls, if one sat behind the other.', verbs: { push: 'You touch the rocking horse and it rocks, creak and creak, for a long time after you take your hand away.' }, under: { text: 'Under one of the rockers: five tin jacks, and no ball.', reveals: 'jacks', again: 'Dust, and the curved print of the rocker.' } },
          jacks: { name: 'jacks', also: 'jackstones, knucklebones', cls: 'Prop', of: 'tin', many: true, size: [3, 3, 3], kg: 0.02, hidden: true, desc: 'Five little six-pointed jacks, tin, painted once in five colors. The ball they went with has long since rolled off to wherever balls go.', tags: 'toy keepsake' },
          skylight: { name: 'skylight', also: 'window', cls: 'Window', of: 'glass', size: [50, 5, 70], kg: 8, desc: 'A small skylight in the slates, gray with dust, letting in a square of light that lands exactly on the trunk.' }
        }
      },
      book_row: {
        terrain: 'street',
        listen: 'a page turning somewhere, which can’t be right out here, and cups clinking from the tea room',
        smell: 'old paper, damp stone and, from the west, bergamot',
        things: {
          crooked_lane: { name: 'crooked lane', also: 'lane, street, book row', cls: 'View', near: true, of: 'stone', size: [300, 2000, 1], kg: 9999, desc: 'A crooked lane that can’t decide which way to go, lined with bay windows that lean out to look at it.' },
          bay_windows: { name: 'bay windows', also: 'windows, shop windows, dark windows', cls: 'Window', of: 'glass', many: true, size: [200, 60, 200], kg: 60, desc: 'Bay windows all down the row, most of them dark, showing dusty displays of books nobody has rearranged in years.', view: 'Behind the glass: books stood on their ends, a sleeping cat that turns out to be a cushion, and a card saying BACK SOON that has gone pale in the sun.' },
          handbill: { name: 'handbill', also: 'bill, paper, notice, poster', cls: 'Readable', of: 'paper', size: [15, 21, 0.1], kg: 0.004, desc: 'A handbill pasted to a lamppost, curling at one corner.', text: 'BOOKS BOUGHT. BOOKS SOLD. THINGS FOUND IN THEM, KEPT. — THE BOOKBARN, NORTH END. ASK FOR ANSEL.' },
          barn: { name: 'big barn', also: 'barn, barn doors, bookbarn doors', cls: 'View', near: true, of: 'wood', size: [1200, 2000, 800], kg: 9999, desc: 'At the north end of the row, a big old barn with its doors flung open, spilling yellow light and the smell of old paper onto the cobbles.' },
          sale_cart: { name: 'sale cart', also: 'cart, barrow, handcart', cls: 'Cabinet', lid: false, holds: 200, of: 'wood', size: [80, 120, 80], kg: 30, desc: 'A handcart by the barn doors[[paperbacks| piled with battered paperbacks]], under a sign that says 10p OR A GOOD WORD.' },
          paperbacks: { name: 'battered paperbacks', also: 'paperbacks, paperback, novels', cls: 'Readable', of: 'paper', many: true, size: [11, 18, 3], kg: 0.2, in: 'sale_cart', desc: 'Paperbacks with cracked spines: a western, a romance with a nurse on the cover, a book of crosswords with every one done in pencil and then rubbed out again.', text: 'You read the first line of the western. “The town had no name, and that was the first thing wrong with it.” You put it back, a little unsettled.' },
          cup_window: { name: 'tea room window', also: 'mismatched cups, cups in the window', cls: 'View', near: true, of: 'glass', size: [150, 30, 120], kg: 9999, desc: 'The tea room window to the west, full of cups no two of which match: a willow pattern, a gold rim, a bone-china thing with violets, a mug that says WORLD’S BEST GRANDAD.' }
        }
      },
      bookbarn: {
        terrain: 'barn', owner: 'ansel',
        listen: [{ if: 'ch>=3', say: 'nothing at all: the books, and the people who have come to sit a while, are very quiet' }, 'paper settling in the stacks, and a moth somewhere, and the soft complaint of an old building full of books'],
        smell: 'old paper, glue and dust, and underneath, very faintly, pipe smoke',
        things: {
          barn_door: { name: 'barn door', also: 'door, doors, barn doors', cls: 'Door', of: 'wood', size: [300, 8, 350], kg: 200, desc: 'The great barn door, rolled half open on its rail. A smaller door is cut into it for people who don’t need the whole thing.' },
          book_towers: { name: 'book towers', also: 'stacks, books, piles', cls: 'Fixture', of: 'paper', many: true, size: [100, 100, 400], kg: 500, desc: 'Towers of secondhand books stacked to the rafters, leaning on each other for support like old men at a bus stop.', found: { text: 'You pull a book from low in a stack and the stack thinks hard about falling, and doesn’t. Something slides out of the pages: a leather bookmark.', reveals: 'bookmark', again: 'More books, and a sense that you should stop pulling them out.' } },
          bookmark: { name: 'leather bookmark', also: 'bookmark', cls: 'Prop', of: 'leather', size: [4, 18, 0.2], kg: 0.005, hidden: true, desc: 'A leather bookmark tooled with a pattern of oak leaves, worn soft. Somebody marked their place with this and never came back to it.', tags: 'keepsake' },
          loft_ladder: { name: 'loft ladder', also: 'ladder', is: 'ladder', desc: 'A ladder up to the loft, its rungs worn pale in the middle.' },
          hymnbook: { name: 'hymnbook', also: 'hymnal, hymns', cls: 'Readable', of: 'paper', size: [12, 18, 3], kg: 0.4, owner: 'ansel', desc: 'A small black hymnbook with a label in Ansel’s tiny writing: “Pressed violet found at p. 211.” The violet is on the table; the hymnbook stays with it.', text: 'Page 211 is a hymn for those at sea. There is a faint violet stain on it, the exact shape of a flower.' },
          road_atlas: { name: 'road atlas', also: 'atlas', cls: 'Readable', of: 'paper', size: [28, 38, 1.5], kg: 0.9, owner: 'ansel', desc: 'A road atlas of the county, its cover held on with tape. One page has a blank space in the middle of it, a little white island among the roads.', text: 'You turn to the county page. Roads, a river, a market town called Hollin. In the middle, where you are standing, nothing. The roads stop politely at the edge of it.' },
          clover: { name: 'four-leaf clover', also: 'clover, lucky clover', cls: 'Prop', of: 'leaf', size: [3, 3, 0.2], kg: 0.001, owner: 'ansel', desc: 'A dried four-leaf clover under a slip of paper: “Found in a book of hymns? No — a bus timetable, 1964. Somebody was very lucky, or very late.”', tags: 'keepsake flower' },
          lock_of_hair: { name: 'lock of hair', also: 'hair, wax paper', cls: 'Prop', of: 'paper', size: [6, 4, 0.5], kg: 0.002, owner: 'ansel', desc: 'A lock of fair baby hair folded in wax paper, labeled in Ansel’s hand: “A book of nursery rhymes. Page 1. Somebody’s first haircut.”', take: false, fixedText: 'You leave it where Ansel put it. It is somebody’s first haircut.' },
          recipe: { name: 'recipe', also: 'recipes, recipe slip', cls: 'Readable', of: 'paper', size: [10, 15, 0.1], kg: 0.002, owner: 'ansel', desc: 'A recipe written on the back of a gas bill, found (says the label) in a cookery book by somebody who clearly didn’t trust the cookery book.', text: 'Parkin. Oatmeal, treacle, ginger, “a good bit of butter, not what the book says.” At the bottom: “Better on the second day.”' },
          magnifier: { name: 'magnifying glass', also: 'magnifier, glass, lens', is: 'magnifying glass', owner: 'ansel', desc: 'A big reading glass with a horn handle, for the small print at the bottom of things. Ansel uses it on the labels he writes.' },
          reading_chair: { name: 'reading chair', also: 'chair, armchair', is: 'armchair', desc: 'A sagging armchair in a nest of books, with a dent the exact shape of one thin old man.' },
          offerings: { name: 'small offerings', also: 'offerings, keepsakes', cls: 'Fixture', of: 'stuff', many: true, size: [40, 20, 5], kg: 0.3, take: false, fixedText: 'They were left for Ansel. You leave them for him too.', desc: [{ if: 'ch>=3', say: 'Small things the keepers have left beside Ansel’s bench, each from what they keep: a button, a coin, a single glove, a key. Nobody has said anything. Nobody needed to.' }, 'A clear space at the end of a bench, where Ansel keeps things he hasn’t labeled yet.'] }
        }
      },
      bookbarn_loft: {
        terrain: 'attic', owner: 'ansel',
        listen: 'the barn below breathing in its books, and a loose slate tapping now and then',
        smell: 'pipe tobacco, pencil shavings and old wool',
        things: {
          shelf_gap: { name: 'gap on the shelf', also: 'ledger, gap, space', cls: 'View', near: true, of: 'air', size: [8, 25, 30], kg: 0, desc: 'A gap on Ansel’s own shelf, just the width of a thick ledger.' },
          cot: { name: 'Ansel’s cot', also: 'cot, camp bed', is: 'bed', size: [80, 190, 45], kg: 15, desc: 'A narrow camp bed with an army blanket folded square at the foot, and a book face down on the pillow to keep its place.', under: { text: 'Under the cot, side by side, a pair of carpet slippers, worn through at one toe.', reveals: 'slippers', again: 'Dust, and a dropped pencil you leave where it lies.' } },
          slippers: { name: 'carpet slippers', also: 'slippers', cls: 'Wearable', of: 'wool', many: true, size: [28, 11, 8], kg: 0.3, hidden: true, owner: 'ansel', desc: 'Tartan carpet slippers, the left one worn through at the big toe. They have walked a great many miles round a very small loft.' },
          reading_lamp: { name: 'reading lamp', also: 'lamp', is: 'lamp', lit: false, desc: 'A brass reading lamp with a green shade, bent low over the desk like someone reading over your shoulder.' },
          blotter: { name: 'blotter', also: 'doodles', is: 'blotter', desc: 'A blotter gone soft with years of elbows, covered in pencil doodles: owls, mostly, and arrows pointing at nothing in particular.' },
          pencil_jar: { name: 'jar of pencils', also: 'jar, pencil jar', is: 'jar', holds: 1, desc: 'A jam jar full of pencils, every one sharpened with a knife to a long, careful point.' },
          pencil: { name: 'pencil', also: 'stub', is: 'pencil', in: 'pencil_jar', desc: 'One of Ansel’s pencils, sharpened with a knife to a long point. It has teeth marks on the end.' },
          kept_books: { name: 'Ansel’s own books', also: 'own books, kept books, books', cls: 'Readable', of: 'paper', many: true, size: [80, 20, 25], kg: 6, take: false, fixedText: 'These are the books Ansel kept for himself. You leave them on his shelf.', desc: 'A single shelf of books Ansel kept for himself: poetry, a gardening book, three detective novels with the endings marked in pencil, and a children’s encyclopedia with the W volume missing.', text: 'In the gardening book, a pencil note in the margin: “Plant for the people who come after.”' },
          cardigan: { name: 'spare cardigan', also: 'cardigan, jumper', cls: 'Wearable', of: 'wool', size: [50, 10, 70], kg: 0.6, owner: 'ansel', desc: 'A brown cardigan on a hook, gone at the elbows, with a pencil in every pocket.', smell: 'pipe tobacco and old paper' },
          wash_basin: { name: 'tin basin', also: 'basin, washbowl', is: 'bowl', size: [35, 35, 12], kg: 0.6, desc: 'An enamel basin on a crate, with a sliver of soap and a folded towel. Ansel lived plainly.' }
        }
      },
      tea_room: {
        terrain: 'room', owner: 'maud',
        listen: 'a kettle muttering to itself, cups touching on saucers, and the tip of a word that never quite arrives',
        smell: 'bergamot, warm scones and something like a word you almost know',
        things: {
          west_doorway: { name: 'west doorway', also: 'doorway, arch, maps through the doorway', cls: 'View', near: true, of: 'wood', size: [100, 20, 210], kg: 9999, desc: 'A doorway to the west, and through it the edge of a room papered with maps.' },
          odd_chairs: { name: 'odd chairs', also: 'chairs, chair, mismatched chairs', cls: 'Seat', of: 'wood', many: true, size: [45, 45, 90], kg: 5, take: false, fixedText: 'Maud would notice a chair walking out.', desc: 'No two chairs alike: a bentwood, a kitchen chair painted blue, a church pew cut down to fit one, a wicker thing that creaks when nobody is in it.' },
          sign: { name: 'sign', also: 'looping sign', cls: 'Readable', of: 'wood', size: [60, 2, 20], kg: 2, take: false, fixedText: 'It is hung on two nails, very straight.', desc: 'A sign in looping cream letters on a green board, hung behind the counter.', text: 'TEA FOR THE TIP OF YOUR TONGUE.' },
          counter: { name: 'counter', also: 'tea counter', is: 'counter', desc: 'A long counter with a glass case of cakes at one end and, at the other, the brown teapot under its cosy, always warm.' },
          caddies: { fill: 'tea', name: 'tea caddies', also: 'caddies, caddy, tins of tea', cls: 'Container', of: 'tin', many: true, size: [12, 12, 15], kg: 0.4, holds: 1, take: false, fixedText: 'They are Maud’s, and in an order only she understands.', desc: 'A row of painted tea caddies, each labeled in Maud’s looping hand: SUNDAY. RAIN ON A WINDOW. THE NAME OF THAT FILM. YOUR GRANDMOTHER’S HALL.', smell: 'bergamot, smoke, and a hallway you have never been in' },
          cake_case: { fill: 'cakes', name: 'cake case', also: 'glass case, cakes', cls: 'Container', of: 'glass', size: [50, 30, 30], kg: 6, holds: 30, take: false, fixedText: 'It sits on the counter and stays there.', desc: 'A glass case on the counter, with cakes in it: a ginger loaf, a tray of rock buns, a lemon cake with one slice gone.' },
          rock_bun: { name: 'rock buns', also: 'rock bun, bun, buns, tray of buns', is: 'cake', many: true, endless: true, take: false, fixedText: 'You take a bun, think of Maud, and put it back until you have asked.', size: [30, 20, 6], kg: 0.8, in: 'cake_case', desc: 'A tray of rock buns, warm, studded with currants, living up to their name only on the outside.', eat: 'You take a rock bun. Maud, without looking, makes a little mark on a slate behind the counter.', taste: 'currants, butter and a crust like a cobblestone', tags: 'food cake' },
          ginger_loaf: { name: 'ginger loaf', also: 'loaf, slice, gingerbread', is: 'cake', endless: true, take: false, fixedText: 'The loaf stays in the case; you may have a slice.', size: [25, 10, 8], kg: 0.7, in: 'cake_case', desc: 'A dark, sticky ginger loaf, already cut, the kind that improves with keeping.', eat: 'You take a slice of the ginger loaf. It is better than anything has a right to be on a day like this.', taste: 'treacle and ginger, and a warmth that comes on afterward', tags: 'food cake' },
          window_seat: { name: 'window seat', also: 'seat, cushion', cls: 'Seat', of: 'cloth', size: [120, 50, 45], kg: 30, desc: 'A window seat with a flat, faded cushion, looking out on the row.', under: { text: 'Under the cushion: a folded newspaper crossword, half done.', reveals: 'crossword', again: 'Crumbs, and a hairpin of Maud’s you leave be.' } },
          crossword: { name: 'crossword', also: 'puzzle page, folded crossword', cls: 'Readable', of: 'paper', size: [20, 20, 0.2], kg: 0.01, hidden: true, desc: 'A crossword torn from a newspaper, half filled in in two different pencils.', text: 'Seven across: “The word on the tip of your tongue (6).” The squares are blank, and have been rubbed blank more than once.', tags: 'paper' },
          kettle: { name: 'kettle', also: 'tea kettle', is: 'kettle', desc: 'A black kettle on the back of the range, never quite boiling and never quite cold.' }
        }
      },
      map_room: {
        terrain: 'study', owner: 'odile',
        listen: 'the hum of the light table, and the scratch of a pen in some other room of the mind',
        smell: 'ink, tracing paper and warm glass',
        things: {
          sheets_word: { name: 'sheets', also: 'map sheets, clear sheets', cls: 'View', near: true, of: 'plastic', many: true, size: [60, 40, 0.1], kg: 0.1, desc: [{ if: 'solved:overlay', say: 'The two clear sheets lie aligned on the light table.' }, { if: 'held:sheet_a|held:sheet_b', say: 'Odile’s clear map sheets, one marked LEFT and one RIGHT. They go on the light table one at a time.' }, 'There are no loose sheets lying about. Odile keeps her own work close.'], verbs: { put: 'One sheet at a time, one pair of hands to each: put a sheet on the light table.', take: 'There are no loose sheets lying about. Odile keeps her own work close.' } },
          moorland: { name: 'brown moors', also: 'moors, moor, moorland, hatching', cls: 'View', of: 'paper', size: [100, 1, 80], kg: 9999, desc: 'On every map the same moors roll away to the north in brown hatching, and the same rivers come down off them. Odile has drawn the heather as tiny commas, thousands of them.' },
          corner_clips: { name: 'corner clips', also: 'clips, sets, clip', cls: 'Fixture', of: 'brass', many: true, size: [3, 3, 1], kg: 0.1, desc: 'Brass corner clips at the edges of the light table, in two sets, so that two people can each hold a sheet flat at once.' },
          tower_sketch: { name: 'pencil sketch', also: 'sketch, tower, drawing', cls: 'Picture', of: 'paper', size: [20, 30, 0.1], kg: 0.01, desc: 'A pencil sketch of the clock tower pinned to the wall, drawn from three sides and finished on none of them.' },
          drawing_pens: { name: 'drawing pens', also: 'pens, pen', is: 'pen', many: true, owner: 'odile', desc: 'A row of mapping pens laid out by nib width, finest on the left, each with its steel tip wiped clean.' },
          ink_pots: { fill: 'ink', name: 'ink pots', also: 'ink, inks', cls: 'Container', of: 'glass', many: true, size: [5, 5, 6], kg: 0.15, holds: 0.05, take: false, fixedText: 'Odile would know to the drop how much was missing.', desc: 'Little pots of ink: black, sepia, a blue for water, a green for woods, and a red that is almost never used.' },
          dividers: { forms: 'open closed', name: 'brass dividers', also: 'dividers, compasses', cls: 'Tool', of: 'brass', size: [15, 2, 1], kg: 0.05, gives: 'measure', owner: 'odile', desc: 'A pair of brass dividers, the points needle-sharp, for walking distances across a map a mile at a time.' },
          plan_chest: { name: 'plan chest', also: 'chest, drawers, map drawers', cls: 'Cabinet', of: 'oak', size: [130, 90, 90], kg: 80, holds: 60, desc: 'A wide oak plan chest of shallow drawers, each labeled with a year. The labels go back a long way, and every map in every drawer has a hole in it.' },
          pocket_compass: { name: 'pocket compass', also: 'compass', is: 'compass', in: 'plan_chest', owner: 'odile', desc: 'A brass pocket compass in a leather case. The needle settles, a little reluctantly, on north.' },
          steel_rule: { name: 'steel rule', also: 'rule, ruler', is: 'ruler', owner: 'odile', desc: 'A long steel rule engraved in inches on one edge and, on the other, in a scale that turns out to be miles.' },
          tracing_roll: { name: 'roll of tracing paper', also: 'tracing paper, roll', cls: 'Prop', of: 'paper', size: [60, 8, 8], kg: 0.6, forms: 'unrolled', owner: 'odile', desc: 'A fat roll of tracing paper, cloudy as a window in winter.' },
          map_pins: { fill: 'pins', name: 'map pins', also: 'pins, pin box', cls: 'Container', of: 'tin', many: true, size: [8, 5, 2], kg: 0.05, holds: 0.05, owner: 'odile', desc: 'A little box of map pins with colored glass heads: red for towns, blue for wells, black for places that are not there anymore.' },
          loupe_stand: { name: 'map lamp', also: 'lamp, anglepoise', is: 'lamp', lit: true, take: false, fixedText: 'It is clamped to the edge of the bench.', desc: 'An anglepoise lamp bent low over a half-finished drawing, its light very white.' }
        }
      },
      thimble_lane: {
        terrain: 'alley',
        listen: 'two neighbors talking across the lane from their upstairs windows, and stopping',
        smell: 'damp stone, soap, and cold ashes from somebody’s grate',
        things: {
          button_window: { name: 'button window', also: 'shopfront, window full of buttons, jars in the window', cls: 'Window', of: 'glass', size: [150, 10, 120], kg: 40, desc: 'A shopfront window full of buttons in jars, arranged by color so that the whole window goes from white at one end, through every color there is, to black at the other.', view: 'Through the glass: more jars, a rail of coats, and a small woman with a tape measure round her neck, sorting.' },
          keyhole_door: { name: 'keyhole door', also: 'studded door, keyholes, stone hall', cls: 'Door', of: 'oak', size: [110, 10, 220], kg: 60, desc: 'The door of the stone hall to the south, studded with keyholes: dozens, big and small, brass and iron, in no pattern at all. Only one of them, as far as you can tell, goes anywhere.', verbs: { knock: 'You knock. Behind the door, something jingles, the way a great many keys do when someone stands up.' } },
          washing: { name: 'washing line', also: 'washing, line across the lane', cls: 'View', near: true, of: 'cotton', size: [400, 5, 20], kg: 3, desc: 'A washing line strung across the lane between two upstairs windows: tea towels, a nightshirt, and one sock, all hung with the hope of the very optimistic.' },
          close_houses: { name: 'close houses', also: 'houses', cls: 'View', near: true, of: 'brick', many: true, size: [1500, 500, 800], kg: 9999, desc: 'The houses here are so close you could shake hands across the lane from the upstairs windows, and you suspect people do.' },
          gutter: { name: 'gutter', also: 'drain, channel', cls: 'Fixture', of: 'stone', size: [30, 1000, 10], kg: 9999, desc: 'A stone gutter down the middle of the lane, carrying a thin trickle toward the square.', found: { text: 'You crouch and look along the gutter. Caught against a cobble, a little tin soldier, his paint nearly gone, still standing to attention.', reveals: 'tin_soldier', again: 'A trickle of water and a dead leaf, going somewhere.' } },
          tin_soldier: { name: 'toy soldier', also: 'soldier, tin soldier', cls: 'Prop', of: 'lead', size: [2, 1, 5], kg: 0.02, hidden: true, desc: 'A little lead soldier in a red coat gone mostly gray, rifle at the slope. He has lost his regiment, but not his posture.', tags: 'toy keepsake' }
        }
      },
      button_shop: {
        terrain: 'shop', owner: 'nell',
        listen: 'buttons clicking softly as somebody sorts them, and the treadle of a sewing machine, stopped',
        smell: 'machine oil, cotton thread and a warm iron',
        things: {
          button_dish: { name: 'dish of spare buttons', also: 'dish, spare buttons, china dish', cls: 'Fixture', of: 'ceramic', size: [12, 12, 3], kg: 0.3, desc: 'A china dish with six spare buttons in it, waiting beside the coat rail. Which button belongs to which coat is a matter for the rail.', verbs: { take: '[[nell|Nell gives you a look over her spectacles. ]]The buttons are for the coats on the rail.' } },
          rail_jacket: { name: 'balloonist’s jacket', also: 'jacket, waistcoat, sweater, sweater-coat, clockmaker’s waistcoat, fisherman’s sweater-coat', cls: 'Fixture', of: 'wool', size: [50, 10, 70], kg: 1, desc: 'One of the coats on Nell’s rail, each missing a button. The matching is done at the rail itself.', verbs: { wear: 'It isn’t yours, and Nell would know.', take: 'It isn’t yours, and Nell would know.' } },
          brass_sign: { name: 'brass sign', also: 'sign', cls: 'Readable', of: 'brass', size: [30, 1, 10], kg: 0.6, take: false, fixedText: 'It is screwed to the counter front.', desc: 'A small brass sign, polished until the letters have gone soft at the edges.', text: 'EVERY BUTTON BELONGS TO SOMETHING.' },
          sewing_machine: { name: 'sewing machine', also: 'machine, treadle', cls: 'Machine', of: 'iron', size: [90, 50, 80], kg: 35, desc: 'A black treadle sewing machine with gold scrollwork worn off where the hands go.', on: 'You rock the treadle with your foot. The needle goes up and down, very fast, sewing nothing at all.', sound: 'Silence, and then, when you touch the wheel, a busy clatter like a small train.', under: { text: 'Under the treadle, in the fluff, a glass bead, red, the size of a pea.', reveals: 'glass_bead', again: 'Fluff, and a lost needle you leave strictly alone.' } },
          glass_bead: { name: 'red glass bead', also: 'red bead, glass bead', cls: 'Prop', of: 'glass', size: [0.8, 0.8, 0.8], kg: 0.001, hidden: true, desc: 'A red glass bead with a hole through it, from a necklace that is somewhere else now.', tags: 'keepsake' },
          pincushion: { name: 'pincushion', also: 'pins, cushion', cls: 'Prop', of: 'velvet', size: [8, 8, 5], kg: 0.05, owner: 'nell', desc: 'A red velvet pincushion shaped like a tomato, bristling with pins in a pattern that might be deliberate.' },
          tape_measure: { name: 'tape measure', also: 'tape', is: 'tape measure', owner: 'nell', desc: 'A cloth tape measure, rolled, its numbers worn pale where thumbs have held it. Nell wears another round her neck.' },
          shears: { name: 'pinking shears', also: 'shears, scissors', is: 'scissors', owner: 'nell', desc: 'Heavy pinking shears with zigzag blades, for cutting cloth that will not fray.' },
          spools: { name: 'thread spools', also: 'spools, thread, reels, cotton reels', cls: 'Prop', of: 'cotton', many: true, size: [4, 4, 5], kg: 0.02, take: false, fixedText: 'Nell has them sorted by something you do not understand. You leave them.', desc: 'Wooden spools of thread on pegs, every color, and at the end a row of waxed black, a row of gray wool, and a row of fishing line.' },
          sorting_trays: { name: 'sorting trays', also: 'trays, tray', cls: 'Prop', of: 'wood', many: true, size: [30, 20, 3], kg: 0.3, take: false, fixedText: 'They are halfway through being sorted, and Nell would never forgive you.', desc: 'Shallow wooden trays with buttons halfway through being sorted, by rules that change as you watch.' }
        }
      },
      key_hall: {
        terrain: 'hall', owner: 'pell',
        listen: 'keys stirring against each other in the draft, a sound like very small rain',
        smell: 'cold stone, iron and brass polish',
        things: {
          hall_door: { name: 'hall door', also: 'door, front door', cls: 'Door', of: 'oak', size: [100, 8, 220], kg: 60, desc: 'A thick oak door with iron studs, and no lock on it at all, which in a hall of keys seems almost a joke.' },
          stone_walls: { name: 'stone walls', also: 'stone, walls, cold stone', cls: 'Fixture', of: 'stone', many: true, size: [800, 60, 400], kg: 9999, desc: 'Cold gray stone, sweating faintly, every inch that isn’t hooks.', feel: 'cold and faintly damp, like the outside of a jug of milk' },
          fireplace: { name: 'fireplace', also: 'hearth, grate, mantel', is: 'fireplace', cold: true, desc: 'A wide stone fireplace, cold, swept clean. Over it, the little glass case on its shelf.' },
          pell_table: { name: 'Pell’s table', also: 'table', is: 'table', desc: 'A heavy table in the middle of the hall, its top scarred with the marks of a thousand keys set down on it.', under: { text: 'Under the table, on its side, a brass padlock, shut, with no key at all.', reveals: 'padlock', again: 'Flagstones, and cold.' } },
          padlock: { name: 'padlock', also: 'lock, brass padlock', cls: 'Prop', of: 'brass', size: [5, 2, 7], kg: 0.25, hidden: true, desc: 'A brass padlock, locked on nothing, with no key anywhere. Pell keeps keys without locks; this is a lock without a key, and nobody here quite knows what to do with it.', tags: 'keepsake' },
          paper_tags: { name: 'paper tags', also: 'tags, labels, label', cls: 'Readable', of: 'card', many: true, size: [3, 5, 0.1], kg: 0.001, take: false, fixedText: 'Every tag is tied to its key.', desc: 'Little paper tags on strings, one on every key, every one in Pell’s square hand.', text: 'WITHOUT A LOCK. WITHOUT A LOCK. WITHOUT A LOCK. Hundreds of them, as patient as a congregation.' },
          church_key: { name: 'great church key', also: 'church key, iron key', cls: 'Prop', of: 'iron', size: [22, 5, 1.5], kg: 0.45, owner: 'pell', desc: 'An iron church key as long as your hand and forearm together, its tag reading WITHOUT A LOCK — ST. MICHAEL’S, BURNED 1911.', tags: 'keepsake' },
          hotel_fob: { name: 'hotel fob', also: 'fob, wooden fob, room key', cls: 'Prop', of: 'wood', size: [10, 3, 2], kg: 0.05, owner: 'pell', desc: 'A hotel room key on a wooden fob stamped 14. The hotel, says Pell’s tag, was pulled down for a car park in 1972. Room 14 still thinks it has a door.' },
          scuttle: { fill: 'a few lumps of coal', name: 'coal scuttle', also: 'scuttle, coal', cls: 'Container', of: 'iron', size: [35, 25, 35], kg: 4, holds: 20, desc: 'A coal scuttle by the cold fireplace with a few lumps of coal in the bottom, for show, or for a winter that has not come.' }
        }
      },
      bandstand: {
        terrain: { like: 'square', floor: 'wood' },
        listen: 'the chimes stirring in the breeze, never quite striking, and the river somewhere east',
        smell: 'old paint, wet wood and the river',
        things: {
          river_path_b: { name: 'path to the river', also: 'path, steps, river steps', cls: 'View', near: true, of: 'stone', size: [150, 2000, 1], kg: 9999, desc: 'A path runs east from the bandstand and down to the river steps, between grass worn thin by people walking it with nowhere to be.' },
          peaked_roof: { name: 'peaked roof', also: 'roof', cls: 'Fixture', of: 'wood', size: [600, 600, 200], kg: 9999, desc: 'A peaked roof on slim iron pillars, painted green a long time ago, with a weathervane on top shaped like a treble clef.' },
          peeling_paint: { name: 'peeling paint', also: 'paint, green paint, flakes', cls: 'Substance', of: 'paint', size: [100, 100, 1], kg: 0.01, desc: 'Green paint peeling in curls from the rail and the pillars, and under it, older paint, red, and under that, older still, a blue nobody remembers.' },
          band_rail: { name: 'bandstand rail', also: 'rail, railing, pillars', cls: 'Fixture', of: 'iron', size: [600, 5, 90], kg: 200, desc: 'An iron rail round the bandstand, waist high, cool under the hand.' },
          music_stand: { forms: 'folded', name: 'music stand', also: 'stand', cls: 'Prop', of: 'iron', size: [45, 40, 110], kg: 2, desc: 'A folding iron music stand, the only sign that there was ever a band. It holds no music.' },
          loose_board: { name: 'loose board', also: 'board, floorboard', cls: 'Fixture', of: 'wood', size: [100, 15, 3], kg: 3, desc: 'One floorboard that rocks when you step on it, with a gap at its end you could get your fingers into.', under: { text: 'You lift the end of the loose board. Underneath, folded small and dry, a sheet of music.', reveals: 'sheet_music', again: 'Dust and dead leaves under the board.' } },
          sheet_music: { name: 'sheet music', also: 'music, score, march', cls: 'Readable', of: 'paper', size: [30, 23, 0.2], kg: 0.01, hidden: true, desc: 'A single sheet of music for a brass band, folded in four, the cornet part, much rubbed out.', text: 'A march called “The Ambry Quickstep.” Someone has written across the top, in pencil: “Too fast for Sundays.”', tags: 'music paper' },
          parlor_window: { name: 'parlor window', also: 'window full of jigsaws, jigsaw window', cls: 'View', near: true, of: 'glass', size: [150, 10, 120], kg: 9999, desc: 'South, a parlor window full of half-finished jigsaws propped against the glass, each one with a single hole in it like a missing tooth.' },
          folding_chair: { name: 'folding chair', also: 'chair', is: 'chair', size: [45, 45, 80], kg: 3, desc: 'A wooden folding chair, unfolded, set at the edge of the bandstand facing out, as if someone sits here to listen to the chimes.' }
        }
      },
      parlor: {
        terrain: 'room', owner: 'hester',
        listen: 'a clock, a fire, and the small click of a piece trying a place and being taken away again',
        smell: 'coal fire, cardboard and lavender polish',
        things: {
          garden_gate: { name: 'garden gate', also: 'gate, front gate, garden', cls: 'View', of: 'wood', size: [100, 5, 100], kg: 9999, desc: 'Through the window, a little front gate with a latch that Hester leaves undone for anybody.' },
          county_map: { name: 'framed county map', also: 'map, frame, framed map', cls: 'Picture', of: 'paper', size: [60, 2, 45], kg: 1.5, desc: 'An old county map in a frame, foxed with age: moors, a river, a market town. Where the river bends there is only blank paper, as on every map in Ambry.' },
          sky_puzzle: { name: 'sky puzzle', also: 'sky, sky with a hole', cls: 'Prop', of: 'card', size: [60, 45, 0.3], kg: 0.5, take: false, fixedText: 'It would come apart, and Hester would never forgive you.', desc: 'A jigsaw that is nothing but blue sky, two thousand pieces of it, finished except for one hole near the middle. You can see the table through the sky.' },
          cat_puzzle: { name: 'cat puzzle', also: 'cat, cat with no ear', cls: 'Prop', of: 'card', size: [40, 30, 0.3], kg: 0.3, take: false, fixedText: 'It would come apart, and Hester would never forgive you.', desc: 'A jigsaw of a ginger cat on a cushion, finished except for its left ear, which makes it look as if it is listening very hard to something on the other side.' },
          harbor_puzzle: { name: 'harbor puzzle', also: 'harbor, lighthouse', cls: 'Prop', of: 'card', size: [60, 45, 0.3], kg: 0.5, take: false, fixedText: 'It would come apart, and Hester would never forgive you.', desc: 'A jigsaw of a harbor at sunset with every boat in place and, on the headland, a hole exactly the shape of a lighthouse.' },
          big_table: { name: 'big table', also: 'table, biggest table, tables', is: 'table', desc: 'The biggest table, cleared except for the old village picture, under a lamp. Every other flat surface in the room is a puzzle.' },
          parlor_lamp: { name: 'parlor lamp', also: 'lamp', is: 'lamp', lit: true, take: false, fixedText: 'Hester needs it for the picture.', desc: 'A tall lamp with a fringed shade, leaning over the village picture like a doctor.' },
          stray_pieces: { name: 'stray pieces', also: 'tray of pieces, saucer', cls: 'Prop', of: 'card', many: true, size: [15, 15, 2], kg: 0.05, take: false, fixedText: 'They are Hester’s, and each is waiting for its puzzle to arrive.', desc: 'A saucer of stray jigsaw pieces that belong to puzzles nobody here has yet: a bit of a red bus, a corner of a cathedral, an eye.' },
          sofa: { name: 'sofa', also: 'settee, couch', is: 'sofa', desc: 'A sofa with a jigsaw on each cushion, so that nobody has sat on it in years.', found: { text: 'You slide a hand carefully down the back of the sofa, between two puzzles, and come up with a paper bag of toffees in gold wrappers.', reveals: 'toffee', again: 'Only the springs, and a great deal of fluff.' } },
          toffee: { name: 'toffees', also: 'toffee, sweets, gold wrappers', cls: 'Food', of: 'sugar', many: true, endless: true, size: [8, 5, 3], kg: 0.06, hidden: true, desc: 'A little paper bag of toffees in gold wrappers, every one hard as a pebble.', eat: 'You unwrap a toffee and settle down to a long negotiation with it.', taste: 'burnt sugar and butter, and a struggle', tags: 'food sweet' },
          coal_fire: { name: 'coal fire', also: 'fire, grate', is: 'fireplace', desc: 'A small coal fire, banked low, with a fireguard in front so that nothing falls in that might be a piece.' }
        }
      },
      weather_steps: {
        terrain: 'riverbank',
        listen: 'the river going by, quick and brown, and a wagtail somewhere, and the wind in the poplars',
        smell: 'river water, wet stone and chalk',
        things: {
          flood_lines: { name: 'flood lines', also: 'lines, flood marks, tide lines', cls: 'Fixture', of: 'stone', many: true, size: [10, 1, 200], kg: 9999, desc: 'Painted lines on the river wall beside the steps, each with a year beside it, showing how high the river came. The highest is above your head.' },
          stone_steps: { name: 'stone steps', also: 'steps, dips, step', cls: 'Fixture', of: 'stone', many: true, size: [600, 400, 200], kg: 9999, desc: 'Wide stone steps down to the river, each worn into a dip in the middle by a hundred years of people sitting and waiting for something.', under: { text: 'Where a step has cracked, you work a loose chip free. Under it, a smooth gray pebble with a hole worn right through it.', reveals: 'hag_stone', again: 'Only the crack in the step.' } },
          hag_stone: { name: 'holed pebble', also: 'pebble, hag stone, holey stone', cls: 'Prop', of: 'stone', size: [4, 3, 2], kg: 0.04, hidden: true, desc: 'A gray pebble with a hole worn clean through it by water. People say if you look through one you see things as they really are. You look: the river, as it really is.', tags: 'keepsake' },
          brown_river: { name: 'brown water', also: 'water, current, river', cls: 'Substance', of: 'water', size: [2000, 2000, 300], kg: 99999, desc: [{ if: 'ch>=2', say: 'The river, brown and quick after last night’s rain, carrying leaves and twigs and once, turning slowly, a whole apple.' }, 'The river, slow and dark, going about its business toward the weir.'] },
          wagtail: { name: 'wagtail', also: 'bird', is: 'bird', desc: 'A gray wagtail running about the bottom step, its tail going up and down like somebody tapping a foot.', pet: 'The wagtail lets you get almost close enough, and then hops one step further down. You both enjoy this.' },
          poplars: { name: 'poplars', also: 'poplar trees, poplar', cls: 'Plant', of: 'wood', many: true, size: [500, 200, 2000], kg: 9999, desc: 'Tall poplars along the far bank. When the wind turns, their leaves flip and show their pale undersides all at once.' },
          river_path: { name: 'river path', also: 'path', cls: 'View', near: true, of: 'grass', size: [100, 800, 1], kg: 9999, desc: 'A path that follows the river north, toward the sound of water going fast through something.' }
        }
      },
      millrace: {
        terrain: 'riverbank',
        listen: [{ if: 'sluice_shut', say: 'an odd hush where the rushing ought to be, and water standing patient behind the gate' }, 'water racing through the stone channel, loud enough that you have to raise your voice'],
        smell: 'cold water, rust and wet moss',
        things: {
          mill_wheel: { name: 'mill wheel', also: 'old wheel, paddles, mill', cls: 'Fixture', of: 'oak', size: [50, 500, 500], kg: 3000, desc: 'A great mill wheel, black and green with weed, its paddles broken here and there like missing teeth. It has not turned in years and gives every sign of having made up its mind.', verbs: { turn: 'You lean on a paddle. The mill wheel considers it, and declines.', push: 'You lean on a paddle. The mill wheel considers it, and declines.' }, found: { text: 'Wedged in a broken paddle, just above the water, a cork fishing float, red and white.', reveals: 'float', again: 'Weed, and wet black wood.' } },
          float: { name: 'fishing float', also: 'cork float', cls: 'Prop', of: 'cork', size: [3, 3, 12], kg: 0.01, hidden: true, desc: 'A cork fishing float, painted red at the top and white below, lost by somebody upstream on a day when the fish were winning.', tags: 'keepsake' },
          channel: { name: 'stone channel', also: 'channel, race, millrace', cls: 'Fixture', of: 'stone', size: [150, 2000, 150], kg: 9999, desc: [{ if: 'sluice_shut', say: 'The stone channel, its water lying almost still.' }, 'A stone channel cut to carry the river fast and narrow past the mill. The water in it is smooth on top and very much in a hurry.'] },
          race_water: { name: 'race water', also: 'water, current, river', cls: 'Substance', of: 'water', size: [150, 2000, 120], kg: 99999, desc: 'Fast water, glassy on top, with a pull to it you can feel from the bank.' },
          minnows: { name: 'minnows', also: 'fish, minnow', cls: 'Creature', of: 'fish', many: true, size: [30, 30, 5], kg: 0.05, desc: 'A shoal of minnows holding still in the slack water by the wall, all facing the same way, like a crowd at a parade.', pet: 'Your shadow falls on the water and the minnows are gone, every one, in the same instant.' },
          old_mill: { name: 'old mill', also: 'mill house, mill building', cls: 'View', near: true, of: 'stone', size: [800, 800, 900], kg: 9999, desc: 'The old mill, its windows boarded and its door nailed shut, with a sign over the door in letters too weathered to read except for MILL.' },
          footbridge_far: { name: 'little footbridge', also: 'footbridge, bridge', cls: 'View', near: true, of: 'wood', size: [100, 800, 100], kg: 9999, desc: 'East, a little wooden footbridge crossing the river into fog.' }
        }
      },
      footbridge: {
        terrain: 'bridge',
        listen: 'the river under the planks, and ribbons fluttering, and nothing at all from the fog',
        smell: 'wet wood, river and the cold, clean nothing of the fog',
        things: {
          strings: { name: 'knotted strings', also: 'string, strings, knots', cls: 'Fixture', of: 'cotton', many: true, size: [30, 1, 1], kg: 0.01, desc: 'Odd bits of string knotted along the rail, where people have tied things so as to remember them. Some still have a bow.' },
          bridge_rail: { name: 'bridge rail', also: 'rail, railing, handrail', cls: 'Fixture', of: 'wood', size: [10, 800, 100], kg: 100, desc: 'A wooden handrail, smooth and gray, tied all along with ribbons.' },
          planks: { name: 'bridge planks', also: 'planks, boards', cls: 'Fixture', of: 'wood', many: true, size: [100, 800, 5], kg: 9999, desc: 'Narrow planks with gaps between them you can see the water through.', found: { text: 'In a gap between two planks, a conker, glossy and brown, has lodged itself as if it meant to grow there.', reveals: 'conker', again: 'Gaps, and water going by underneath.' } },
          conker: { name: 'conker', also: 'horse chestnut, chestnut', cls: 'Prop', of: 'wood', size: [3, 3, 3], kg: 0.015, hidden: true, desc: 'A conker, polished like a piece of good furniture. Every child who ever found one knew exactly what it was for.', tags: 'toy keepsake' },
          fog_wall_far: { name: 'wall of fog', also: 'fog wall, wall, far bank, far side', cls: 'View', near: true, of: 'air', size: [2000, 50, 800], kg: 0, desc: 'Where the bridge meets the far bank, a wall of fog so close and white you could lean on it. You don’t. You have a feeling it would let you.', feel: 'cold, and soft, and somehow firm, like a pillow somebody is holding against you from the other side' },
          bridge_water: { name: 'river below', also: 'water, current, river', cls: 'Substance', of: 'water', size: [800, 800, 300], kg: 99999, desc: 'The river below the bridge, quick and dark.' }
        }
      },
      weir: {
        terrain: 'riverbank', owner: 'silas',
        listen: 'the weir roaring through its bars, glass clinking in the racks, and a gull complaining',
        smell: 'river, wet glass, tar and candle wax',
        things: {
          fishing_line: { forms: 'extended', name: 'fishing line', also: 'line, reel, rod', cls: 'Tool', of: 'wood', size: [200, 3, 3], kg: 0.6, desc: 'A long rod leaning on the hut, its line wound neatly on the reel. Silas doesn’t fish for fish.' },
          hut_notice: { name: 'hut notice', also: 'notice, rule, rules, paper', cls: 'Readable', of: 'paper', size: [20, 15, 0.1], kg: 0.01, take: false, desc: 'A paper notice nailed to the hut door, weathered to the color of tea.', text: 'BOTTLES OPENED BY TWO. ALL OTHERS WAIT. — S.' },
          hut: { name: 'driftwood hut', also: 'hut, shack', cls: 'Fixture', of: 'wood', size: [300, 250, 220], kg: 2000, desc: 'A hut built entirely of driftwood, every plank a different color and shape, fitted together like a jigsaw by somebody with a great deal of patience and no plan.', behind: { text: 'Behind the hut, in the long grass, a green glass fishing float the size of an orange, wrapped in old net.', reveals: 'glass_float', again: 'Long grass, and a beetle on its way somewhere.' } },
          glass_float: { name: 'glass float', also: 'green float, glass ball', cls: 'Prop', of: 'glass', size: [10, 10, 10], kg: 0.3, hidden: true, desc: 'A hollow ball of green glass in a jacket of old net, the kind fishermen once used to keep their nets afloat. It came a very long way down a very long river.', tags: 'keepsake' },
          weir_pool: { name: 'weir pool', also: 'water, pool, river', cls: 'Substance', of: 'water', size: [1000, 1000, 300], kg: 99999, desc: 'Below the weir, the river boils white and then lies down in a wide brown pool, as if exhausted.' },
          bank: { name: 'grassy bank', also: 'bank', cls: 'Fixture', of: 'grass', size: [500, 200, 50], kg: 9999, desc: 'A grassy bank, trodden flat along the racks where Silas walks up and down reading labels.' },
          stool: { name: 'Silas’s stool', also: 'stool, upturned crate', is: 'stool', desc: 'An upturned fish crate with a folded sack on it, set where the light falls best for reading.' },
          net: { name: 'landing net', also: 'net', is: 'net', owner: 'silas', desc: 'A long-handled landing net leaning on the hut, for fishing bottles out of the shallows when they come gently.' },
          oilskins: { name: 'oilskin coat', also: 'oilskins, oilskin', is: 'oilskins', owner: 'silas', desc: 'A yellow oilskin coat on a nail, stiff and cracked at the folds and smelling of the sea, which is odd, this far inland.' },
          flask: { name: 'flask of tea', also: 'flask, tea', is: 'tea', endless: true, size: [8, 8, 30], kg: 0.9, owner: 'silas', desc: 'A dented tartan flask of tea, very strong, very sweet.', taste: 'tea strong enough to stand a spoon in, and three sugars at least' },
          spare_corks: { name: 'spare corks', also: 'corks, bag of corks', cls: 'Prop', of: 'cork', many: true, size: [15, 10, 8], kg: 0.1, owner: 'silas', desc: 'A bag of spare corks for bottles that have been opened and read and are going back on the rack.' }
        }
      },
      lamp_lane: {
        terrain: 'street',
        listen: 'the lamps’ glass creaking on its hinges in the wind, and the wind itself, coming down off the hill',
        smell: 'lamp oil, warm brass and the hill wind',
        things: {
          spare_pane: { name: 'spare pane', also: 'pane, glass, pane of glass', cls: 'Prop', of: 'glass', size: [25, 0.3, 30], kg: 0.6, take: false, desc: 'A spare pane of lantern glass leaning against a lamppost foot, waiting to replace one that somebody’s ball will break.' },
          long_lane: { name: 'long lane', also: 'lane, lamp lane, street', cls: 'View', near: true, of: 'stone', size: [300, 3000, 1], kg: 9999, desc: 'A long straight lane, which is unusual for Ambry, as if it had been laid down for the lamps’ sake.' },
          ladder_rests: { name: 'ladder rests', also: 'ladder rest, rests, crossbars', cls: 'Fixture', of: 'iron', many: true, size: [40, 5, 5], kg: 3, desc: 'Little iron crossbars on every lamppost, just under the lantern, for the lamplighter to rest a ladder or a pole against. They are worn bright.' },
          cobbles: { name: 'cobbles', also: 'cobblestones, sets, setts, cobble', cls: 'Fixture', of: 'stone', many: true, size: [300, 2000, 10], kg: 9999, desc: 'Cobbles climbing toward the hill, with a dark drop of oil under every lamp.' },
          oil_drops: { name: 'oil drips', also: 'drips, oil stains, stains', cls: 'Substance', of: 'oil', size: [10, 10, 0.1], kg: 0.01, desc: 'A dark spot on the cobbles under every lamp, where a drop of oil falls each evening, year after year.' },
          hill: { name: 'windy hill', also: 'hill', is: 'hill', desc: 'North, the lane climbs to a bare green hill with a washing line on top and something flapping on it.' },
          horseshoe: { name: 'horseshoe', also: 'shoe', cls: 'Prop', of: 'iron', size: [12, 12, 1], kg: 0.3, hidden: true, desc: 'An old horseshoe, worn thin at the toe, with three of its nails still in. Ambry has not had a horse in living memory. This one is keeping it in case.', tags: 'keepsake' },
          lamppost_base: { name: 'lamppost foot', also: 'base, foot', cls: 'Fixture', of: 'iron', size: [30, 30, 40], kg: 200, desc: 'The fluted iron foot of the last lamppost, half buried in the cobbles.', behind: { text: 'Behind the last lamppost, half sunk between two cobbles, a rusty horseshoe, points up.', reveals: 'horseshoe', again: 'Cobbles, and the cold of the iron.' } }
        }
      },
      lamp_shed: {
        terrain: 'workshop', owner: 'jonas',
        listen: 'the river close by the back door, and a drip of oil into a tin somewhere, slow as a clock',
        smell: 'lamp oil, paraffin and hot brass',
        things: {
          cracked_chimney: { name: 'cracked chimney', also: 'glass, chimney glass, cracked glass', cls: 'Prop', of: 'glass', size: [8, 8, 20], kg: 0.2, desc: 'A lamp chimney with a crack running round it like a hairline, set aside for mending or for never.' },
          shed_window: { name: 'shed window', also: 'window, lane, tower, view', cls: 'Window', of: 'glass', size: [50, 3, 40], kg: 6, desc: 'A small sooty window with a view of the lane and, over the roofs, the top of the clock tower.' },
          pencil_stub: { name: 'pencil stub', also: 'pencil, stub', cls: 'Tool', of: 'wood', size: [6, 0.7, 0.7], kg: 0.004, desc: 'A pencil stub tied to the ledger nail with string, worn down to almost nothing by years of nights.' },
          wicking: { name: 'reel of wicking', also: 'wicking, reel, line', cls: 'Prop', of: 'cotton', size: [8, 8, 4], kg: 0.1, desc: 'A reel of flat cotton wick, enough to light the lane for a year.' },
          pole_peg: { name: 'pole peg', also: 'peg, empty peg', is: 'peg', desc: 'A long wooden peg on the wall, shaped to take a lamplighter’s pole. Empty: the pole goes everywhere with Jonas.' },
          wick_scissors: { name: 'wick scissors', also: 'scissors, trimmers', is: 'scissors', owner: 'jonas', desc: 'Small sharp scissors with a little box on one blade, for trimming a wick so it burns without smoking.' },
          rags: { name: 'oily rags', also: 'rags, rag, cloths', cls: 'Prop', of: 'cloth', many: true, size: [30, 30, 5], kg: 0.1, desc: 'A heap of oily rags for wiping glass, most of them once somebody’s shirt.' },
          funnel: { name: 'tin funnel', also: 'funnel', cls: 'Prop', of: 'tin', size: [12, 12, 15], kg: 0.1, owner: 'jonas', desc: 'A dented tin funnel with a spout gone black, for filling lamps without filling the lane.' },
          back_door: { name: 'back door', also: 'door, river path, path', cls: 'Door', of: 'wood', size: [80, 5, 190], kg: 25, desc: 'A plank door at the back of the shed, opening onto the river path by the weir.' },
          apron: { name: 'oilcloth apron', also: 'apron', cls: 'Wearable', of: 'oilskin', size: [60, 5, 80], kg: 0.6, owner: 'jonas', desc: 'A stiff oilcloth apron on a hook, black with years of drips.' },
          shed_matches: { name: 'tin of spills', also: 'spills, tapers', cls: 'Tool', of: 'paper', many: true, size: [6, 6, 15], kg: 0.05, gives: 'light', owner: 'jonas', desc: 'A tin of paper spills and a striker, for carrying a flame from one wick to the next.' },
          stepladder: { name: 'short ladder', also: 'stepladder, ladder, stairs, steps', is: 'ladder', size: [40, 10, 180], kg: 8, desc: 'A short wooden ladder hung on two hooks, its top rungs worn to a shine.' }
        }
      },
      tower_base: {
        terrain: 'tower',
        listen: 'the clock somewhere high up, and the slow drip of water down stone',
        smell: 'cold stone, lamp oil and the dust of the stairs',
        things: {
          bottom_stairs: { name: 'stone stairs', also: 'stairs, steps, spiral', cls: 'Fixture', of: 'stone', many: true, size: [100, 100, 500], kg: 9999, desc: 'Narrow stone stairs spiraling up into the dark, each step worn into a dip by keepers’ feet.' },
          match_stub: { name: 'match stub', also: 'match, burnt match, glass, street-side glass, lamp glass', cls: 'Fixture', of: 'wood', size: [3, 0.3, 0.3], kg: 0.001, desc: [{ if: 'ch>=2', say: 'A burnt match stub wedged in the street-side glass of the lamp, where somebody reached in from outside to relight it.' }, 'No match, no smoke. The lamp’s glass is clean.'] },
          round_room: { name: 'round room', also: 'arch, arched doorway', cls: 'Fixture', of: 'stone', size: [400, 400, 300], kg: 9999, desc: 'A small round room of bare stone, with the stairs going up out of it like the inside of a shell.' },
          back_path: { name: 'path behind', also: 'path, path north', cls: 'View', near: true, of: 'gravel', size: [100, 800, 1], kg: 9999, desc: 'North, behind the tower, a path to a squat building with a heavy double door.' },
          street: { name: 'street', also: 'square side', cls: 'View', near: true, of: 'stone', size: [800, 800, 1], kg: 9999, desc: 'The square, through the little arched door: cobbles, the well, and people going about their business as if nothing happens in towers.' }
        }
      },
      tower_stairs: {
        terrain: 'stairwell',
        listen: 'your own breath, and the great clock’s tick getting louder as you climb',
        smell: 'dust, cold stone and old rope',
        things: {
          boot_scuffs: { name: 'boot scuffs', also: 'boot, boots, set, scuffs', cls: 'Fixture', of: 'stone', many: true, size: [30, 10, 1], kg: 9999, desc: 'Scuffs on the edges of the steps where boots have turned. The prints in the dust tell it better.' },
          my_notebook: { name: 'your notebook', also: 'notebook, notes', cls: 'View', near: true, of: 'paper', size: [10, 15, 1], kg: 0.1, desc: 'Your notebook is where it always is, in your pocket, already half full of Ambry.' },
          rope_rail: { name: 'rope rail', also: 'rope, handrail', cls: 'Fixture', of: 'rope', size: [5, 5, 800], kg: 20, desc: 'A thick rope run through iron rings on the inside wall, polished by hands in a long spiral.' },
          arrow_slit: { name: 'slit window', also: 'window, arrow slit, slit', cls: 'Window', of: 'glass', size: [10, 40, 80], kg: 5, desc: 'A slit of a window in the outer wall, glazed with thick old glass.', view: 'Through the slit: a thin, tall slice of Ambry, roofs and smoke, like a picture of a village in a keyhole.' },
          step_dust: { name: 'step dust', also: 'dust on the steps', is: 'dust', desc: [{ if: 'ch>=2', say: 'The dust on the steps, written all over with footprints.' }, 'Dust lies thick on every step, soft and even, the color of a mouse.'] },
          spider: { name: 'spider', also: 'web, cobweb', cls: 'Creature', of: 'stuff', size: [2, 2, 1], kg: 0.001, desc: 'A large spider in a web across a corner of the stair, sitting very still in the middle like a keeper of something.', pet: 'You think better of it. The spider thinks better of you.' }
        }
      },
      clock_room: {
        terrain: 'tower', owner: 'bram',
        listen: [{ if: 'wound', say: 'the great clock ticking, slow and enormous, and wheels turning over each other like heavy thoughts' }, 'a silence that is the exact shape of a clock not ticking'],
        smell: 'machine oil, brass, strong tea and a man who lives up here',
        things: {
          tool_cupboard: { name: 'tool cupboard', also: 'cupboard, tools, set, set of tools', cls: 'Fixture', of: 'pine', size: [60, 30, 80], kg: 30, desc: 'A small cupboard of clock tools: oilers, tweezers, tiny screwdrivers, a jar of tinier screws. Not to be confused with the tall one the pendulum lives in.' },
          eyeglass: { name: 'clockmaker’s eyeglass', also: 'eyeglass, glass, loupe', is: 'magnifying glass', of: 'brass', desc: 'A clockmaker’s eyeglass in a brass rim, made to be screwed into one eye while you squint with the other.' },
          lever: { name: 'lever', also: 'setting lever, hand lever', cls: 'Fixture', of: 'brass', size: [5, 5, 40], kg: 3, desc: 'A brass lever beside the face, for moving the hands.', verbs: { push: [{ if: 'wound', say: 'The lever moves the hands. Say the time you want, and set the clock to it.' }, 'The lever won’t shift. The clock has stopped.'], pull: [{ if: 'wound', say: 'The lever moves the hands. Say the time you want, and set the clock to it.' }, 'The lever won’t shift. The clock has stopped.'], turn: [{ if: 'wound', say: 'The lever moves the hands. Say the time you want, and set the clock to it.' }, 'The lever won’t shift. The clock has stopped.'] } },
          calendar: { name: 'calendar', also: 'wall calendar', is: 'calendar', desc: 'A calendar[[bram_shelf| on the shelf]] with every day crossed off neatly, a day late. Today is not crossed off. Neither is yesterday.' },
          little_stove: { name: 'little stove', also: 'stove', is: 'stove', size: [40, 40, 60], kg: 30, desc: 'A little iron stove with the kettle on it, just big enough for one man and his tea.' },
          bram_stool: { name: 'Bram’s stool', also: 'stool', is: 'stool', desc: 'A tall wooden stool, the kind for reaching up into machinery, with a cushion tied on and a ring of tea stains on the seat.' },
          bram_shelf: { name: 'shelf', also: 'shelves', is: 'shelf', desc: 'A shelf over the cot with [[calendar|a calendar, ]][[tea_caddy|a tea caddy, ]][[mugs=two enamel mugs; wax_tin=a tin of mustache wax|clean rings in the dust where things stood]].' },
          tea_caddy: { fill: 'tea', name: 'tea caddy', also: 'caddy, tea tin', cls: 'Container', of: 'tin', size: [10, 10, 14], kg: 0.3, holds: 1, owner: 'bram', desc: 'A tea caddy with a picture of a clock tower on it that is not this one.', found: { text: 'At the bottom of the caddy, under the tea, a stack of ginger biscuits wrapped in paper for later. Bram’s later.', reveals: 'ginger_biscuit', again: 'Tea, and the smell of it.' } },
          ginger_biscuit: { name: 'ginger biscuits', also: 'ginger biscuit, biscuit, biscuits', is: 'biscuit', many: true, endless: true, size: [7, 7, 4], kg: 0.1, hidden: true, owner: 'bram', desc: 'A little stack of ginger biscuits wrapped in paper, put by for tomorrow.', eat: 'You take a ginger biscuit. It snaps like a good decision.', taste: 'ginger, and the snap of a good biscuit', tags: 'food biscuit' },
          mugs: { name: 'enamel mugs', also: 'mugs, mug', cls: 'Container', of: 'tin', many: true, size: [9, 9, 9], kg: 0.3, holds: 0.6, owner: 'bram', desc: 'Two white enamel mugs with blue rims, one chipped, one very chipped. Bram always has a second mug ready. For tomorrow’s visitor, he says.' },
          wax_tin: { name: 'mustache wax', also: 'wax, wax tin', cls: 'Prop', of: 'wax', size: [5, 5, 2], kg: 0.03, owner: 'bram', desc: 'A little round tin of mustache wax, scented with something that wants to be violets.' }
        }
      },
      pendulum_case: {
        terrain: { like: 'room', floor: 'wood', walls: 'wood', over: 'wood', windows: false },
        listen: 'the pendulum, an inch from your face: a long breath of air one way, and then the other',
        smell: 'brass, old oak and machine oil',
        things: {
          pendulum: { name: 'brass pendulum', also: 'pendulum, bob, pendulum bob', cls: 'Fixture', of: 'brass', size: [30, 5, 250], kg: 40, desc: 'The great brass pendulum, swinging an inch from your nose, slow and certain as a tide.', sound: 'Each swing is a soft breath of moving air, and then, far above, the tick.', verbs: { push: 'You put out a hand and think better of it. The pendulum has been minding its own business for a long time.' } },
          glass_slot: { name: 'glass slot', also: 'slot, peephole', cls: 'Fixture', of: 'glass', size: [20, 1, 5], kg: 0.5, desc: 'A slot of old glass at eye level, the only light in here. Through it, the clock room, but not quite.' },
          case_wood: { name: 'inside of the case', also: 'case, inside, case walls, set', cls: 'Fixture', of: 'oak', size: [60, 40, 250], kg: 200, desc: 'Dark oak close on every side, smelling of a hundred years of oil. Someone has scratched a little tally of marks inside, at shoulder height: visitors, perhaps.' }
        }
      },
      belfry: {
        terrain: { like: 'tower', floor: 'wood', windows: true },
        listen: 'the wind through the arches, and the bells humming very faintly to themselves even when nobody rings them',
        smell: 'bird, old rope, cold bronze and the wind',
        things: {
          bell_beam: { name: 'bell beam', also: 'beam, oak beam', cls: 'Fixture', of: 'oak', size: [30, 400, 30], kg: 900, desc: 'A thick oak beam overhead, black with age, holding both bells. Names and dates are cut into it, the oldest so old the numbers are shaped strangely.' },
          arches: { name: 'arches', also: 'arch, openings', cls: 'Window', of: 'stone', many: true, size: [150, 50, 200], kg: 9999, desc: 'Four open arches, one to each side, with nothing in them but wind.', view: 'From the arches, the whole of Ambry: the square, the river, the orchard, the hill with its flapping hats, and fog all round the edges like the margin of a page.' },
          rope_holes: { name: 'rope holes', also: 'holes, hole in the floor', cls: 'Fixture', of: 'wood', many: true, size: [10, 10, 10], kg: 9999, desc: 'Two round holes in the floor, rubbed smooth, where the bell ropes drop through.' },
          jackdaw: { name: 'jackdaw', also: 'bird, jackdaws', is: 'bird', desc: 'A jackdaw on the sill of an arch with a pale eye and a low opinion of you.', pet: 'The jackdaw opens its beak and says something short and rude, and stays exactly where it is.', sound: 'Chack. Chack. It sounds like a door with a complaint.' },
          rooftops: { name: 'rooftops', also: 'roofs, view, village', cls: 'View', of: 'slate', many: true, size: [5000, 5000, 100], kg: 9999, desc: 'Roofs below you in every direction: slate and moss and chimney pots, and smoke going straight up.' }
        }
      },
      keeping_steps: {
        terrain: 'yard',
        listen: 'the wind coming round the blind stone walls with nowhere to get in',
        smell: 'cold stone, apples from the west and grass from the hill',
        things: {
          bell_pull: { name: 'bell pull', also: 'bell, doorbell', cls: 'Fixture', of: 'iron', size: [3, 3, 40], kg: 1, desc: 'An iron bell pull beside the double door, worn bright at the handle.', verbs: { pull: 'Far inside, a bell answers. Nobody comes. The Keeping House keeps itself.', ring: 'Far inside, a bell answers. Nobody comes. The Keeping House keeps itself.' } },
          knockers: { name: 'door knockers', also: 'knockers, knocker, set, match, matched pair', cls: 'Fixture', of: 'iron', many: true, size: [15, 5, 20], kg: 2, desc: 'Two iron knockers, a matched set, one on each leaf of the door. Knock all you like; this house answers to keys.', verbs: { knock: 'The knock goes in and doesn’t come back. This house answers to keys.' } },
          blind_walls: { name: 'blind walls', also: 'walls, wall, windows, window', cls: 'Fixture', of: 'stone', many: true, size: [800, 50, 400], kg: 9999, desc: 'Squat stone walls with no windows at all. Not a window, not a slit. Somebody built this house so that it could not be looked into, only opened.' },
          double_door: { name: 'double door', also: 'doors, door, leaves', cls: 'Door', of: 'oak', size: [200, 15, 250], kg: 300, desc: [{ if: 'kh_open', say: 'The double door stands open just wide enough for one person.' }, 'A double door of black oak bound with iron, with a keyhole in each leaf, a full arm’s span apart.'] },
          lintel: { name: 'lintel', also: 'inscription, words over the door, book, carved book', cls: 'Readable', of: 'stone', size: [250, 30, 30], kg: 9999, take: false, fixedText: 'It holds up the doorway.', desc: 'A stone lintel over the door, with words cut deep in it.', text: 'ONE AT A TIME, AND TWO TO WITNESS.' },
          steps: { name: 'stone steps', also: 'steps, step', cls: 'Fixture', of: 'stone', many: true, size: [300, 100, 40], kg: 9999, desc: 'Three broad stone steps up to the door, worn in the middle of each, as if a great many people had stood here waiting for a second person.', under: { text: 'Tucked into the gap under the bottom step, an acorn has been wedged there by somebody small with plans for the winter.', reveals: 'acorn', again: 'Stone, and a gap.' } },
          acorn: { name: 'acorn', also: 'nut', cls: 'Prop', of: 'wood', size: [2, 2, 3], kg: 0.004, hidden: true, desc: 'A fat acorn in its cup, hidden here by a squirrel who will be very surprised in January.', tags: 'keepsake' },
          paths: { name: 'paths', also: 'path, orchard path, hill path', cls: 'View', near: true, of: 'grass', many: true, size: [800, 100, 1], kg: 9999, desc: 'Paths lead off west, toward an orchard and the smell of apples, and east, up a bare green hill.' }
        }
      },
      keeping_house: {
        terrain: { like: 'room', floor: 'stone', walls: 'stone', over: 'stone', windows: false },
        listen: 'a silence so complete you can hear the glass bells ring very faintly when you breathe near them',
        smell: 'old air, cold stone and something sweet, like a drawer that has kept lavender for three hundred years',
        things: {
          frieze: { name: 'painted frieze', also: 'frieze, painting, gate, stones, steps, bird, map, pages, ink', cls: 'Picture', of: 'plaster', size: [2000, 2, 40], kg: 9999, desc: 'A painted frieze runs round the top of the wall in old faded inks: a gate of two stones, steps going down to a river, a bird, a map unrolling, a book with its pages lifting. A town telling itself where it came from.' },
          wall_lamp: { name: 'wall lamp', also: 'lamp, light', is: 'lamp', lit: true, take: false, fixedText: 'It is fixed to the wall, and it is the only light in here.', desc: 'A single oil lamp on an iron bracket, burning low and steady, as if it has been burning since the house was built.' },
          first_hat: { name: 'first hat', also: 'three-cornered hat', cls: 'Fixture', of: 'wool', size: [30, 30, 15], kg: 0.3, desc: 'Under its glass bell, a three-cornered hat of black felt, its brim bent by a wind that blew a very long time ago.' },
          first_bell: { name: 'first bell', also: 'thimble bell, tiny bell', cls: 'Fixture', of: 'bronze', size: [2, 2, 2.5], kg: 0.02, desc: 'Under its glass bell, a bell, no bigger than a thimble. A glass bell over a bell. Somebody here has a sense of humor.' },
          first_key: { name: 'first key', also: 'oldest key', cls: 'Fixture', of: 'iron', size: [12, 3, 1], kg: 0.1, desc: 'Under its glass bell, a hand-forged iron key, very plain. It has never opened anything in Ambry.' },
          first_glove: { name: 'first glove', also: 'white kid glove, kid glove', cls: 'Fixture', of: 'leather', size: [12, 2, 7], kg: 0.02, desc: 'Under its glass bell, a white kid glove, very small: a child’s, or a lady’s from when ladies’ hands were small.' },
          first_button: { name: 'first button', also: 'horn button', cls: 'Fixture', of: 'bone', size: [2, 2, 0.4], kg: 0.002, desc: 'Under its glass bell, a button of carved horn with four holes and a thread still through one of them.' },
          first_bottle: { name: 'first bottle', also: 'onion bottle', cls: 'Fixture', of: 'glass', size: [12, 12, 18], kg: 0.5, desc: 'Under its glass bell, a squat dark-green bottle with a fat belly, still corked. Nobody has ever opened it.' },
          first_coin: { name: 'first coin', also: 'smooth coin', cls: 'Fixture', of: 'silver', size: [3, 3, 0.2], kg: 0.01, desc: 'Under its glass bell, a coin worn so smooth that whatever king was on it has gone back to being silver.' },
          first_balloon: { name: 'first balloon', also: 'red skin, wrinkled skin, tiny wrinkled red skin', cls: 'Fixture', of: 'rubber', size: [6, 6, 3], kg: 0.005, desc: 'Under its glass bell, a tiny wrinkled red skin that was a balloon once, before anyone alive was born.' }
        }
      },
      orchard: {
        terrain: 'garden',
        listen: 'wasps in the windfalls, an apple dropping somewhere with a soft thud, and the scratch of a chisel',
        smell: 'apples, bruised and sweet, and wet grass',
        dig: { text: 'You turn over the soft earth under an apple tree. A spade’s depth down, something clinks: a small folding knife, rusted shut.', gives: 'penknife', bare: 'You scrape at the soft earth under the apple trees with your fingers: an apple core, a worm going about its business. A spade would get you further.' },
        things: {
          windfalls: { name: 'windfall apples', also: 'apples, apple, windfalls', is: 'apple', many: true, endless: true, desc: 'Windfall apples in the grass under every tree, red and russet, some bruised, all smelling of autumn.', taste: 'sharp and sweet at once, and cold from the grass', tags: 'food fruit' },
          first_tree: { name: 'first apple tree', also: 'oldest tree, first tree', cls: 'Plant', of: 'wood', size: [300, 300, 500], kg: 2000, desc: 'The first tree in the first row, older than the rest and leaning on a prop. Its oldest carving has been stretched by two hundred years of growing bark into letters that no longer make sense in the order they are in.' },
          old_oak_far: { name: 'Old Oak', also: 'oak', cls: 'View', near: true, of: 'oak', size: [1500, 1500, 2500], kg: 9999, desc: 'North, in the middle of the orchard, an oak so old and broad it seems to have its own small weather going on around its crown.' },
          spade: { name: 'spade', also: 'garden spade', is: 'spade', owner: 'lark', desc: 'A garden spade leaning against an apple tree, its handle carved all over with small names in a careful hand.' },
          wasps: { name: 'wasps', also: 'wasp', cls: 'Creature', of: 'flesh', many: true, size: [50, 50, 20], kg: 0.01, desc: 'Wasps drunk on fallen apples, crawling over the windfalls and taking no notice of anyone.', pet: 'You decide against it, firmly.', sound: 'A lazy, drunken buzz.' },
          apple_ladder: { name: 'apple ladder', also: 'ladder, picking ladder', is: 'ladder', size: [60, 10, 300], kg: 10, desc: 'A tall, tapering ladder for apple picking, leaning against a tree. Its rungs, too, have names carved on them.' },
          penknife: { name: 'rusty penknife', also: 'penknife, knife, folding knife', is: 'knife', hidden: true, size: [8, 2, 1.5], kg: 0.06, desc: 'A small folding knife, rusted, with a horn handle. When you work at it, the blade comes out, stiffly, with a carved name half way along it you can no longer read.', tags: 'tool keepsake' }
        }
      },
      oak_south: {
        terrain: 'field',
        listen: 'bees, even this late in the year, and leaves turning over high up in the sun',
        smell: 'warm bark, dry leaves and sun on grass',
        dig: { text: 'You set the spade to the grass, and it rings on a root at once. The Old Oak’s roots run everywhere under here. You stop before you hurt the tree.', bare: 'The roots of the Old Oak run everywhere under the grass. You scrape a little, and stop; you would be digging into the tree itself.' },
        things: {
          roots: { name: 'great roots', also: 'roots, root', cls: 'Fixture', of: 'oak', many: true, size: [1000, 1000, 50], kg: 9999, desc: 'The Old Oak’s roots come up out of the ground like the backs of sleeping animals, warm where the sun is on them.', under: { text: 'In a hollow under one of the great roots, dry and safe, lies a little penny whistle.', reveals: 'penny_whistle', again: 'Dry leaves and the smell of earth.' } },
          penny_whistle: { name: 'penny whistle', also: 'whistle, tin whistle', is: 'whistle', hidden: true, desc: 'A little penny whistle, its paint mostly gone, with teeth marks on the mouthpiece.', play: 'You play three notes on the penny whistle. A blackbird in the oak answers with four, better ones.', tags: 'music toy keepsake' },
          acorns: { name: 'acorns', also: 'acorn', cls: 'Prop', of: 'wood', many: true, size: [8, 8, 4], kg: 0.05, desc: 'A handful of acorns from the grass, glossy and fat, each in its own little cup.', tags: 'keepsake' },
          leaves: { name: 'fallen leaves', also: 'leaves, leaf', cls: 'Substance', of: 'leaf', size: [500, 500, 5], kg: 20, desc: 'Brown oak leaves in drifts against the roots, crisp in the sun.' },
          circle_path: { name: 'circling path', also: 'path', cls: 'View', near: true, of: 'grass', size: [100, 1000, 1], kg: 9999, desc: 'A path trodden round the trunk, from the sunny side to the shady side and back.' },
          bees: { name: 'bees', also: 'bee', cls: 'Creature', of: 'flesh', many: true, size: [50, 50, 50], kg: 0.01, desc: 'A few late bees working the ivy flowers on the trunk, slow with the cold.', pet: 'You keep your hand to yourself. The bees appreciate it.', sound: 'A drowsy, steady hum.' }
        }
      },
      oak_north: {
        terrain: 'field',
        listen: 'water dripping from the leaves long after the rain, and a squirrel scolding',
        smell: 'moss, damp bark and mushrooms',
        dig: { text: 'You lift a square of moss with the spade. Under it, cold black earth and roots as thick as your arm. You put the moss back as you found it.', bare: 'Under the moss the ground is cold and full of roots. You put the moss back as you found it.' },
        things: {
          shady_trunk: { name: 'shady side of the trunk', also: 'tree, oak, trunk, old oak', cls: 'Fixture', of: 'oak', size: [200, 200, 1500], kg: 9999, desc: 'The north side of the great oak, green with moss and cool even at noon.' },
          moss_bank: { name: 'moss bank', also: 'cushion of moss, mossy bank', cls: 'Plant', of: 'moss', size: [200, 100, 30], kg: 30, desc: 'Thick green moss on the shady side, soft as a cushion and cold as a pond.', found: { text: 'Pressed into the moss, as if it had been dropped from high up, a long black feather with a white tip.', reveals: 'feather', again: 'Moss, and cold.' } },
          feather: { name: 'magpie feather', also: 'feather', cls: 'Prop', of: 'feather', size: [2, 25, 0.5], kg: 0.001, hidden: true, desc: 'A long tail feather, black that turns green and purple in the light, with a white tip. A magpie lost this, and will not be pleased.', tags: 'keepsake' },
          bracket_fungus: { name: 'bracket fungus', also: 'fungus, mushrooms, brackets', cls: 'Plant', of: 'vegetable', many: true, size: [30, 20, 10], kg: 1, desc: 'Shelves of bracket fungus stepping up the trunk on the shady side, like a staircase for something very small.' },
          ivy: { name: 'ivy', also: 'creeper', cls: 'Plant', of: 'leaf', size: [200, 10, 400], kg: 20, desc: 'Dark ivy climbing the north face, trying very hard to cover some of the names and not quite managing.' },
          squirrel: { name: 'squirrel', also: 'red squirrel', cls: 'Creature', of: 'fur', size: [10, 20, 20], kg: 0.3, desc: 'A red squirrel on a low branch, tail up like a question mark, telling you off.', pet: 'The squirrel goes up the trunk in a spiral and tells you off from higher up.', sound: 'A furious ticking chatter, like a clock with something to say.' },
          shade_roots: { name: 'mossy roots', also: 'roots', cls: 'Fixture', of: 'oak', many: true, size: [800, 800, 40], kg: 9999, desc: 'The roots on this side are green with moss and slippery underfoot.' }
        }
      },
      windy_hill: {
        terrain: 'hillside',
        listen: 'wind, wind and more wind, and hats flapping on the line like applause',
        smell: 'wind, cut grass and somewhere very far off, the sea',
        things: {
          striped_roof: { name: 'striped roof', also: 'roof, stripes, awning', cls: 'View', of: 'canvas', size: [400, 400, 100], kg: 9999, desc: 'The loft’s roof is striped red and white like a circus tent that took up a quieter life. It drums in the wind.' },
          hilltop: { name: 'hilltop', also: 'hill, top, green hill', cls: 'Fixture', of: 'grass', size: [3000, 3000, 30], kg: 9999, desc: 'A bare green hill with the wind combing it flat. From the top you can see all of Ambry and none of anywhere else.' },
          rooks: { name: 'rooks overhead', also: 'birds, rooks, crows', cls: 'View', of: 'feather', many: true, size: [50, 50, 50], kg: 9999, desc: 'Rooks tumbling over the hill on the wind, for the pure fun of it as far as you can tell.', sound: 'Rough cheerful caws, torn off by the wind.' },
          line_posts: { name: 'line posts', also: 'posts', cls: 'Fixture', of: 'wood', many: true, size: [1000, 20, 200], kg: 50, desc: 'Two posts holding up the long line, both leaning, both creaking, both clearly thinking about leaving.' },
          bowler: { name: 'bowler', also: 'bowler hat', is: 'hat', owner: 'fitz', dear: true, desc: 'A black bowler hat, pegged by its brim, a carnation still in the band. It came from a wedding.' },
          sunhat: { name: 'sunhat', also: 'straw hat', is: 'hat', of: 'straw', owner: 'fitz', desc: 'A wide straw sunhat with a faded ribbon, blown off a ferry in 1950, Fitz says, by a wind that has never apologized.' },
          veil: { name: 'wedding veil', also: 'veil', cls: 'Wearable', of: 'silk', size: [100, 5, 150], kg: 0.1, owner: 'fitz', dear: true, desc: 'A long wedding veil, pegged at one end, flying out sideways in the wind like a flag for a very small, very happy country.' },
          helmet: { name: 'policeman’s helmet', also: 'helmet, custodian helmet', is: 'hat', owner: 'fitz', desc: 'A tall blue policeman’s helmet with a silver badge, which must have been a remarkable gust.' },
          bobble_hat: { name: 'bobble hat', also: 'knitted hat, woolly hat', is: 'hat', owner: 'fitz', desc: 'A knitted bobble hat in red and green stripes, too small for anyone over nine.' },
          pegs: { name: 'clothes pegs', also: 'pegs, peg', cls: 'Prop', of: 'wood', many: true, size: [8, 2, 2], kg: 0.05, desc: 'Wooden clothes pegs, dozens, every one holding on to a hat for dear life.' },
          peg_bag: { name: 'peg bag', also: 'bag', is: 'bag', owner: 'fitz', desc: 'A cloth peg bag with a wooden hanger in it, hooked over the end of the line, half full of spare pegs.' },
          loft_stair: { name: 'loft stair', also: 'stair, wooden stair, stilts', cls: 'Fixture', of: 'wood', size: [100, 300, 400], kg: 500, desc: 'A wooden stair up to a round loft on stilts, with a striped roof like a fairground tent.' },
          gorse: { name: 'gorse', also: 'gorse bush, furze', cls: 'Plant', of: 'wood', size: [150, 150, 100], kg: 40, desc: 'A gorse bush with a few yellow flowers still on it, smelling of coconut, which is not what you expect from a hill.', smell: 'coconut, faintly, which seems unlikely' }
        }
      },
      balloon_loft: {
        terrain: { like: 'platform', floor: 'wood' },
        listen: 'the wind through the open sides, and balloons bumping softly against each other overhead',
        smell: 'rubber, warm wood and the wind',
        things: {
          loft_doors: { name: 'loft doors', also: 'doors, door, big doors', cls: 'Door', of: 'wood', size: [300, 5, 300], kg: 120, desc: 'Big doors on the loft’s far side that fold back to the sky, for getting balloons out. Today they stand open to the wind.' },
          tripod: { name: 'tripod', also: 'stand, legs', cls: 'Fixture', of: 'wood', size: [80, 80, 140], kg: 8, desc: 'A wooden tripod with brass fittings, its legs lashed to the floor so the wind cannot take the telescope.' },
          fish_balloon: { name: 'fish balloon', also: 'fish', cls: 'Fixture', of: 'rubber', size: [60, 20, 30], kg: 0.02, desc: 'A silver balloon shaped like a fish, gone soft and wrinkled, swimming slowly in the air on its string with a puzzled expression.' },
          binoculars: { name: 'binoculars', also: 'field glasses', is: 'binoculars', owner: 'otto', desc: 'A pair of field glasses in a battered case, for when the telescope is too slow to find a balloon going over.' },
          balloon_log: { name: 'balloon log', also: 'log, logbook', cls: 'Readable', of: 'paper', size: [20, 28, 2], kg: 0.5, owner: 'otto', desc: 'A logbook with a balloon drawn on the cover, kept in pencil.', text: 'Columns: date, color, what it was for, and a last column headed SEEN OFF. The most recent lines: “Red. Birthday. Let go on purpose. Seen off at dawn, wind westerly.” “Blue. Fairground. Let go by accident. Not ready yet.”' },
          deck_chair: { name: 'deck chair', also: 'deckchair, chair', is: 'chair', size: [60, 100, 90], kg: 4, desc: 'A striped deck chair facing the view, sagging into the shape of a tall man who looks up a great deal.', under: { text: 'Under the deck chair, a party blower, the kind that unrolls with a squeak.', reveals: 'party_blower', again: 'Floorboards and a few dry leaves.' } },
          party_blower: { name: 'party blower', also: 'blower, whistle, squeaker', cls: 'Prop', of: 'paper', size: [12, 2, 2], kg: 0.005, hidden: true, desc: 'A paper party blower with a feather on the end, from a birthday where a balloon got away.', verbs: { blow: 'You blow. It unrolls with a squeak, and the feather waves, and every balloon overhead seems to bob once, politely.' }, tags: 'toy' },
          goggles: { name: 'spare goggles', also: 'goggles, aviator goggles', cls: 'Wearable', of: 'leather', size: [18, 8, 6], kg: 0.15, owner: 'otto', desc: 'A spare pair of aviator goggles on a nail, the leather cracked, the lenses scratched by a lot of looking up.' },
          stilts: { name: 'stilts', also: 'struts, legs of the loft', cls: 'Fixture', of: 'wood', many: true, size: [300, 300, 400], kg: 9999, desc: 'The loft stands on stilts of tarred timber. In a strong gust you feel the whole thing lean, thoughtfully, and come back.' }
        }
      }
    },

    // what they are like with things, for taking, asking and trading (keepers-world.js: Person)
    traits: {
      beatrix: { hobbies: 'committees; the town minutes; her roses', vices: 'a speech when a nod would do', favorites: 'keepsake tea', notice: 0.75 },
      ansel: { hobbies: 'first editions; marginal notes in other people’s books', vices: 'reading at the till', favorites: 'book', notice: 0.55, generous: 1 },
      ida: { hobbies: 'darning; matching gloves to their lost partners', vices: 'sugar in her tea, four spoons', favorites: 'flower tea', notice: 0.8 },
      margit: { hobbies: 'polishing silver; poetry', vices: 'trying on what she keeps', favorites: 'silver keepsake', notice: 0.85, theft: 'fierce' },
      odile: { hobbies: 'surveying; drawing streets that are not there yet', vices: 'correcting other people’s maps', favorites: 'paper tool', notice: 0.8 },
      wren: { hobbies: 'catching rain in jars; puddle-jumping', vices: 'barley sugar', favorites: 'sweet toy', notice: 0.6, theft: 'laughs', generous: 1 },
      jonas: { hobbies: 'lamps, wicks and the right height of a flame', vices: 'a nip against the cold', favorites: 'tool metal', notice: 0.7 },
      bram: { hobbies: 'mending clocks that everyone else gave up on', vices: 'biscuits dunked too long', favorites: 'tool biscuit', notice: 0.65, generous: 1 },
      maud: { hobbies: 'baking; knowing everybody’s business', vices: 'a second slice', favorites: 'tea food', notice: 0.9, generous: 2 },
      pell: { hobbies: 'locks; keeping every key on its own hook', vices: 'counting the keys twice', favorites: 'metal keepsake', notice: 0.9, theft: 'fierce' },
      clementine: { hobbies: 'coins, sorted by year', vices: 'sweets bought with the odd penny', favorites: 'coin', notice: 0.85, generous: -1 },
      otto: { hobbies: 'balloons; feathers; anything that floats', vices: 'letting go of strings', favorites: 'toy feather', notice: 0.5, theft: 'laughs', generous: 1 },
      hester: { hobbies: 'jigsaws, sky pieces first', vices: 'hiding the last piece', favorites: 'toy paper', notice: 0.7 },
      silas: { hobbies: 'bottles; ships in bottles; messages in bottles', vices: 'the bottles that are still full', favorites: 'glass drink', notice: 0.6 },
      nell: { hobbies: 'buttons, by color and by size', vices: 'snipping a button off for the collection', favorites: 'keepsake glass', notice: 0.8 },
      fitz: { hobbies: 'hats, and the heads that wore them', vices: 'trying every one on', favorites: 'hat', notice: 0.6, theft: 'laughs', generous: 1 },
      lark: { hobbies: 'carving, whittling, anything with a knife and wood', vices: 'shavings everywhere', favorites: 'wood tool', notice: 0.7, generous: 1 },
      tamsin: { hobbies: 'tunes; whistling them back to people', vices: 'humming when she should be quiet', favorites: 'music toy', notice: 0.65, generous: 1 }
    },
    people: {
      beatrix: {
        role: 'the Mayor',
        attitude: 1,
        likes: 'paper keepsake tea',
        dislikes: 'toy',
        smell: 'lavender water and sealing wax',
        height: 'a good head taller than you, and taller still in spirit',
        self: '@beatrix: I was elected Mayor so long ago that the vote was taken by a show of hats. I’ve kept every promise anyone made in passing ever since — and I would like it noted that this is harder than it sounds.',
        weather: 'Beatrix eyes the sky as if it had promised her something.\n@beatrix: It will do what it said it would. And I shall hold it to that.',
        knows: {
          ansel: 'Beatrix takes off her spectacles to speak of Ansel.\n@beatrix: Books and pencils. And a conscience like a good clock.',
          ida: '@beatrix: Ida keeps the single gloves, and keeps them beautifully. And keeps herself rather too much to herself.',
          margit: '@beatrix: Margit keeps the single earrings, and says exactly what she thinks — which is useful on a council.',
          odile: '@beatrix: Odile keeps the maps of everywhere except here. She can argue a line until it gives up.',
          wren: '@beatrix: Wren keeps the rain. She’s the only person in Ambry who has ever made me carry an umbrella.',
          jonas: '@beatrix: Jonas lights the lamps at dusk and puts them out at dawn, and in all these years he has never once been late.',
          bram: '@beatrix: Bram keeps the clock a day behind. Everybody has stopped minding, except visitors.',
          maud: '@beatrix: Maud keeps the words on the tip of the tongue, and makes the best pot of tea within the Hush.',
          pell: '@beatrix: Pell keeps the keys without locks. He once spent a whole winter matching two.',
          clementine: '@beatrix: Clementine keeps the wishes in the well — and the well is the best-tempered thing in Ambry, thanks to her.',
          otto: '@beatrix: Otto keeps the balloons that children let go, and spends more time looking up than any man ought to.',
          hester: '@beatrix: Hester keeps the missing jigsaw pieces. The tidiest mind on the council.',
          silas: '@beatrix: Silas keeps the bottles at the weir. His rule about opening them is older than mine about curfew.',
          nell: '@beatrix: Nell keeps the buttons. She once sewed one back on my coat during a council meeting, without stopping the meeting.',
          fitz: '@beatrix: Fitz keeps the hats the wind takes, and hasn’t worn one since he came. I find that frankly suspicious.',
          lark: '@beatrix: Lark carves everybody’s name on the trees. Live here long enough, dear, and you’ll find yours.',
          tamsin: '@beatrix: Tamsin keeps the tunes people forget halfway through. The bandstand has never been happier.'
        },
        gift: {
          pocket_watch: { say: 'Beatrix takes her watch back, winds it once, and tucks it away with a nod.\n@beatrix: The one promise I keep to myself: to know what time it is.', att: 8 },
          sealing_wax: { say: 'Beatrix puts the wax back on her desk.\n@beatrix: A promise sealed is a promise half kept.', att: 4 },
          crossword: { say: 'Beatrix glances at the crossword, fills in nine across with her pen in a single stroke, and hands it back to you.', att: 6, keep: false },
          toy: { say: 'Beatrix regards the toy over her spectacles.\n@beatrix: I have been Mayor too long to be bribed with anything under a pound in weight.', att: -1, keep: false }
        },
        react: {
          thank: 'Beatrix inclines her head, which from the Mayor is very nearly a medal.',
          compliment: '@beatrix: That’s very kind.\nShe writes it down, in case it was a promise.'
        },
        topics: {
          knot: { label: 'The knot medallion', nouns: 'knot, medallion, chain of office, chain', badge: true, say: 'Beatrix lifts the medallion.\n@beatrix: A knot, because a knot is a promise you can hold in your hand. It was the first thing the first Mayor ever kept, and nobody has ever untied it.' },
          election: { label: 'How she became Mayor', nouns: 'election, mayor, elected, office', say: '@beatrix: Nobody else wanted the job, and I wanted it very much — which in Ambry amounts to a landslide.' },
          ticks: { label: 'The ticks in the ledger', nouns: 'tick, ticks, kept promises', say: '@beatrix: A tick goes in the ledger when a promise is kept. Some promises wait years. I like those best, when they finally come home.' },
          curfew_rule: { label: 'Why there is a curfew', nouns: 'curfew rule, why curfew', say: '@beatrix: The Hush comes in at night, and visitors have no feel for it yet. Better a locked door than a lost guest.' },
          own_promise: { label: 'A promise of her own', nouns: 'own promise, her promise, broken promise', secret: 1, deflect: '@beatrix: That’s a long story, dear, and the ledger is a short book.', say: 'Beatrix’s voice drops.\n@beatrix: The first page of the ledger holds a promise of my own, made to my mother: to come home for tea. I never did. That is why I keep everybody else’s.' }
        }
      },
      ansel: {
        role: 'the bookseller',
        attitude: 1,
        likes: 'book paper keepsake',
        dislikes: 'food',
        smell: 'old paper, pencil shavings and peppermint',
        height: 'about your height, if he would stand up straight',
        self: '@ansel: I keep what’s left in books: the tickets, the pressed flowers, the letters never sent. I was reading before I came here, and when I arrived I didn’t look up for a week.',
        weather: 'Ansel peers at the sky over his spectacles.\n@ansel: Looks like a good day to read indoors.\nIt is his verdict on every day.',
        knows: {
          beatrix: '@ansel: The Mayor keeps promises the way I keep bookmarks: every one, in order, in case they’re wanted.',
          ida: '@ansel: Ida keeps the single gloves. She has the neatest handwriting in Ambry.',
          margit: '@ansel: Margit reads more than she lets on. She always returns my books with a sharper opinion than she borrowed them with.',
          odile: '@ansel: Odile and I have argued about the map for years — happily. We’ll go on doing it.',
          wren: 'Ansel brightens.\n@ansel: Wren! The best reader of skies I’ve ever met. And nearly the best reader of books.',
          jonas: '@ansel: Jonas lights the lamp in the tower stairs. He’s saved me from a good many dark steps.',
          bram: '@ansel: Bram’s clock is the only thing in Ambry more set in its ways than I am.',
          maud: '@ansel: Maud’s tea room is where I go to think. I leave something behind there nearly every time.',
          pell: '@ansel: Pell has been trying to find a lock for one particular key for as long as I’ve known him.',
          clementine: '@ansel: Clementine knows more about the people of Ambry than anyone. And never tells.',
          otto: '@ansel: Otto knows where everyone in Ambry is — as long as they’re standing outside.',
          hester: '@ansel: Hester has the tidiest mind in Ambry and the untidiest parlor. Both are a pleasure.',
          silas: '@ansel: Silas has never once read a message that wasn’t meant for him. Which is more than I can say for myself.',
          nell: '@ansel: Nell can tell who a button belongs to by the thread. I’ve never caught her wrong.',
          fitz: '@ansel: Fitz is welcome to every hat in the world. I keep losing mine.',
          lark: '@ansel: Lark carved my name on the oak, very high up. I find that rather flattering.',
          tamsin: 'Ansel hums something that does not quite finish.\n@ansel: That’s Tamsin’s fault.'
        },
        gift: {
          bookmark: { say: 'Ansel takes the bookmark and turns it over gently.\n@ansel: Somebody will want this one day.\nHe puts it on the offerings table, where they will find it.', att: 8 },
          hymnbook: { say: 'Ansel opens the hymnbook to the place it falls open to, and smiles at whatever he finds there.', att: 4, keep: false },
          book: { say: 'Ansel takes the book in both hands, as he takes every book, and opens it to see what has been left inside.', att: 10 },
          food: { say: '@ansel: Oh — thank you.\nHe pockets it absently. You suspect it will turn up in a book years from now.', att: 1 }
        },
        react: {
          thank: 'Ansel waves a pencil, which seems to mean you are welcome.'
        },
        topics: {
          left_behind: { label: 'What people leave in books', nouns: 'left behind, left in books, tickets, pressed flowers, letters', badge: true, say: '@ansel: People leave the best of themselves between pages: a lock of hair, a ticket to somewhere, a letter they lost their nerve about. I keep them on the tables, in case the owner ever comes in.' },
          pencils: { label: 'All those pencils', nouns: 'pencils, pencil, pockets, cardigan', say: 'Ansel pats his pockets and finds four pencils, then a fifth.\n@ansel: A man who reads must also write in the margins. And a man who writes in margins must never be caught without.' },
          reading: { label: 'What he is reading', nouns: 'reading, current book, what are you reading', say: '@ansel: Everything, a little at a time. I’ll finish when the books do.' },
          spectacles_talk: { label: 'His spectacles', nouns: 'spectacles talk, half-moon spectacles, eyes', say: '@ansel: I leave my spectacles everywhere, and Ambry always gives them back. That’s the kind of place it is.' }
        }
      },
      ida: {
        role: 'the glove keeper',
        attitude: 0,
        likes: 'tea flower',
        dislikes: 'toy food',
        smell: 'leather, cedar and cold air',
        height: 'a little taller than you, and very straight',
        self: '@ida: I keep the single gloves. I write each one in the ledger as it comes, at first light. That’s all there is to say about me.',
        weather: '@ida: Wren would know.\nShe does not look as if she is guessing.',
        knows: {
          beatrix: '@ida: The Mayor named me, a long time ago. I’ve never had cause to want another name.',
          ansel: '@ida: Ansel finds things in books that other people walk past.\nHer voice is even, like an entry in a ledger.',
          margit: '@ida: Margit is my sister. The house is split down the middle, and both halves are home.',
          odile: '@ida: Odile draws a very straight line. And believes in it.',
          wren: 'Ida’s face changes, all of it at once.\n@ida: Wren is mine to look after.\nThat is all, and it is everything.',
          jonas: '@ida: Jonas is kind, and punctual, and he has never once asked a question he didn’t need the answer to.',
          bram: '@ida: Bram lives a day behind. He seems happier for it.',
          maud: '@ida: Maud pours tea for me every morning, and never asks why I’m up so early.',
          pell: '@ida: Pell understands about things that come without their other half.',
          clementine: '@ida: Clementine has the warmest hands in Ambry. And the coldest well.',
          otto: '@ida: Otto watches the sky for balloons, and sometimes forgets to watch the ground.',
          hester: '@ida: Hester can find where any piece goes. It’s a gift. Not always a comfortable one.',
          silas: '@ida: Silas’s rule is a good rule.',
          nell: '@ida: Nell sews the buttons on my coat every winter, and they never come off.',
          fitz: '@ida: Fitz is young. The wind likes him.',
          lark: '@ida: Lark carves very carefully, and has never yet spelled a name wrong.',
          tamsin: '@ida: Tamsin is cheerful. It carries.'
        },
        gift: {
          flower: { say: 'Ida holds the flower a moment, then tucks it into the buttonhole of her coat.\n@ida: Wren will ask where it came from.', att: 6 },
          tea: { say: 'Ida drinks, carefully, and hands it back.\n@ida: That was kind.', att: 4, keep: false },
          odd_sock: { say: 'Ida takes the sock and almost smiles.\n@ida: Not my department. But I know how it feels.', att: 4, keep: false },
          toy: { say: '@ida: Wren is past toys.\nShe gives it back to you gently.', att: 0, keep: false }
        },
        react: {
          thank: 'Ida nods once, gloved hands folded.',
          hug: [{ if: 'att:ida>=1', say: 'Ida stiffens, and then, briefly, doesn’t.' }, 'Ida steps back, not unkindly, and smooths her coat.']
        },
        topics: {
          two_gloves: { label: 'Her odd pair of gloves', nouns: 'odd pair, black glove, leather glove, her gloves, mismatched', say: 'Ida looks at her hands, one black leather, one gray wool.\n@ida: A glove keeper should never wear a matched pair. It would be showing off.' },
          first_light: { label: 'Why gloves arrive at first light', nouns: 'first light, dawn, morning, arrive', say: '@ida: The gloves come at first light because that’s when people notice they’ve lost one. The noticing is what sends it.' },
          names: { label: 'Being named by the Mayor', nouns: 'named, name, her name, real name', secret: 1, deflect: '@ida: Ida is a perfectly good name. I’ve grown into it.', say: '@ida: I don’t remember the name I came with. Neither does Margit. We decided, a long time ago, that that was a kindness.' },
          seasons: { label: 'The busy season', nouns: 'busy season, winter, autumn, season', say: '@ida: Autumn is the busy season. The first cold morning, and every bus stop in the country loses a glove.' }
        }
      },
      margit: {
        role: 'the earring keeper',
        attitude: 0,
        likes: 'keepsake silver book',
        dislikes: 'food',
        smell: 'rosewater and metal polish',
        height: 'a little shorter than Ida, and holding it against her',
        self: '@margit: I keep the single earrings — the ones that slip off in cinemas and down drains. I’m better at it than my sister is at gloves. Not that I’d ever say so to Ida.',
        weather: '@margit: The weather is Wren’s business. I have enough of my own.',
        knows: {
          beatrix: '@margit: The Mayor is fair. Which is not the same as kind. It’s better.',
          ansel: '@margit: Ansel lends me books he thinks I won’t like, to see what I’ll say.',
          ida: '@margit: Ida is my sister. The older one. She has never once let me forget it.',
          odile: '@margit: Odile is the only person in Ambry who can out-argue me. I resent it.',
          wren: '@margit: Wren is a good girl, and a stubborn one. She gets the stubbornness from the house.',
          jonas: '@margit: Jonas is as regular as a lamp, and about as talkative.',
          bram: '@margit: Bram is a dear man who has never been on time for anything today.',
          maud: '@margit: Maud forgets words. She never forgets faces.',
          pell: '@margit: Pell once tried to give me a key to keep. I told him earrings were quite enough.',
          clementine: '@margit: Clementine knows everybody’s wishes, and keeps them better than most people keep secrets.',
          otto: '@margit: Otto proposed to the sky years ago, and it accepted.',
          hester: '@margit: Hester and I agree about almost everything, and argue about the rest with pleasure.',
          silas: '@margit: Silas has beautiful hands for a fisherman.',
          nell: '@margit: Nell is the only other person in Ambry who understands the importance of small round things.',
          fitz: '@margit: Fitz should wear a hat. It’s unnatural, all that hair.',
          lark: '@margit: Lark carved my name on the orchard pear. Spelled correctly. I noticed.',
          tamsin: '@margit: Tamsin is very talented. I wish she’d finish a tune.'
        },
        gift: {
          loose_pearl: { say: 'Margit takes the pearl between finger and thumb and holds it to the light.\n@margit: The other half of a pair that came in two winters ago. I’ve been waiting for it.\nShe is very nearly delighted.', att: 15 },
          hairpin: { say: 'Margit slides the hairpin into her braid without looking.\n@margit: Thank you.\nIt comes out as if it costs her nothing, which it doesn’t.', att: 6 },
          food: { say: '@margit: I don’t eat between meals.\nShe hands it back.', att: 0, keep: false }
        },
        react: {
          thank: '@margit: You’re welcome.\nShe appears to mean it.',
          compliment: '@margit: Flattery is wasted on me.\nShe touches her earring.'
        },
        topics: {
          her_earring: { label: 'The earring she wears', nouns: 'silver drop, her earring, left ear, drop earring', badge: true, say: 'Margit touches the silver drop in her left ear.\n@margit: It’s the only one I’ve ever worn. And I have never once wanted to find its pair.' },
          house_halves: { label: 'The two-door house', nouns: 'two-door house, house, halves, doors', say: '@margit: The house was split down the middle when we were girls, so each of us could have her own shop. We share the attic. And the argument.' },
          cinemas: { label: 'Where earrings get lost', nouns: 'cinemas, drains, where lost, lost earrings', say: '@margit: Cinemas, mostly. Dance halls, and the backs of sofas. Earrings are lost in the dark. Gloves are lost in the cold.' },
          smaller: { label: 'Being the younger sister', nouns: 'younger, younger sister, little sister', secret: 1, deflect: '@margit: I’m not the younger sister. Ida is the older one. That’s different.', say: '@margit: I was seven when we came. I held Ida’s hand all the way, and I’ve been trying to let go of it ever since without either of us noticing.' }
        }
      },
      odile: {
        role: 'the mapmaker',
        attitude: 0,
        likes: 'tool paper book',
        dislikes: 'toy sweet',
        smell: 'India ink and lamp warmth',
        height: 'exactly your height, which she has measured',
        self: '@odile: I keep the maps of places that have forgotten themselves. I came with a map of my own that showed nothing useful, and I have been correcting the world ever since.',
        weather: '@odile: Visibility poor to the north. Fair within the village.\nIt is the most precise weather report you have ever had.',
        knows: {
          beatrix: '@odile: The Mayor runs a good council and a tidy ledger. And she is wrong about the map.',
          ansel: '@odile: Ansel is the only person who reads my margins.',
          ida: '@odile: Ida keeps everything exactly where it should be. I respect that.',
          margit: '@odile: Margit argues well, and badly, in about equal measure.',
          wren: '@odile: Wren’s rain log is better kept than half the surveys I’ve seen.',
          jonas: '@odile: Jonas walks the same route every night, to within a yard. I’ve checked.',
          bram: '@odile: Bram’s clock is a day behind, and consistent. Which is all you can ask of an instrument.',
          maud: '@odile: Maud brings me tea. Quite often she forgets to bring the cup.',
          pell: '@odile: Pell would make a fine surveyor, if he could stop rattling.',
          clementine: '@odile: Clementine’s well is exactly in the middle of the square. That pleases me more than it should.',
          otto: '@odile: Otto has the only view of Ambry from above, and he won’t let me up to draw it.',
          hester: '@odile: Hester and I understand each other. We are both trying to make a picture whole.',
          silas: '@odile: Silas knows the river better than any map ever will.',
          nell: '@odile: Nell once sewed the binding on my atlas. It’s the best binding in the room.',
          fitz: '@odile: Fitz could do with a sense of direction.',
          lark: '@odile: Lark’s carvings are good. If a little uneven in the baseline.',
          tamsin: '@odile: Tamsin whistles in the key of the room. It’s unsettling.'
        },
        gift: {
          pocket_compass: { say: 'Odile takes her compass back and checks it against the one on her chain. They agree. She looks satisfied.', att: 4 },
          dividers: { say: 'Odile takes the dividers and steps them across her palm, absently, measuring nothing.', att: 4 },
          road_atlas: { say: 'Odile turns the pages of the atlas with interest, and then with growing disapproval, and then keeps it to correct.', att: 10 },
          tool: { say: 'Odile examines the tool, approves of it, and puts it in a drawer where it will be useful.', att: 6 }
        },
        react: {
          thank: 'Odile nods, as if your thanks had been the right length.'
        },
        topics: {
          loupe: { label: 'The loupe on her forehead', nouns: 'loupe, band, forehead, lens', say: '@odile: The loupe is for small print, and smaller lies. Mapmakers lie in the details. I like to catch them.' },
          compass_rose: { label: 'The compass rose', nouns: 'compass rose, chain, necklace, rose', badge: true, say: 'Odile lifts the compass rose on its chain.\n@odile: It points north. Which is more than most things in Ambry can be relied upon to do.' },
          north: { label: 'What lies north', nouns: 'north, moors, beyond', say: '@odile: To the north are the moors, and beyond them the world goes on being itself. I draw it every year, and every year it has moved a little.' },
          her_map: { label: 'The map she came with', nouns: 'her map, came with, first map', secret: 1, deflect: '@odile: It’s in a drawer. Drawers are for things one doesn’t need to look at.', say: '@odile: The map I came with showed every road but the one I had been on. I know exactly where I was before. I have simply chosen not to draw it.' }
        }
      },
      wren: {
        role: 'the rain keeper',
        attitude: 1,
        likes: 'keepsake toy sweet',
        dislikes: 'umbrella',
        smell: 'chalk dust and rain that hasn’t fallen yet',
        height: 'up to your shoulder, raincoat hood and all',
        self: '@wren: I keep the rain. When it starts and when it stops, in chalk on the steps. Somebody has to, or nobody would know it had happened.',
        weather: [{ if: 'ch>=2', say: 'Wren holds her palm out.\n@wren: It stopped before dawn. The river’ll be brown till tomorrow.' }, 'Wren holds her palm up and tastes the air.\n@wren: Not yet.\nWhen you ask how she knows, she shrugs inside her raincoat.'],
        knows: {
          beatrix: '@wren: The Mayor gave me the steps to keep. And a box of chalk every birthday.',
          ansel: '@wren: Ansel lends me books about weather and never asks for them back.',
          ida: '@wren: Ida’s Ida. She looks after me.\nIt is the way you would say the sky is up.',
          margit: '@wren: Aunt Margit pretends to be strict. She gives me sugared almonds when Ida isn’t looking.',
          odile: '@wren: Odile’s the only person who asks to see my rain log. And she checks my sums.',
          jonas: '@wren: Jonas used to let me ride on his shoulders to light the lamp on the bridge. I’m too big now.\nThere is some regret in it.',
          bram: '@wren: Bram lives in yesterday, so he always knows whether it rained.',
          maud: '@wren: Maud gives me a ginger slice and a word I almost know.',
          pell: '@wren: Pell gave me a key when I was small. It didn’t open anything. I’ve still got it.',
          clementine: '@wren: I’ve wished in Clementine’s well loads of times. But you mustn’t say what for.',
          otto: '@wren: Otto lets me look through the telescope, as long as I promise not to look at anyone in particular.',
          hester: '@wren: Hester lets me do the edges. They’re the best bit.',
          silas: '@wren: Silas knows rain too. But only after it gets to the river.',
          nell: '@wren: Nell sewed a new toggle on my raincoat. A wooden one, shaped like a cloud.',
          fitz: '@wren: Fitz is all right. He lets me pick which hat goes on the line next.',
          lark: '@wren: Lark’s my friend. Lark’s going to teach me to carve when my hands are steady enough.',
          tamsin: '@wren: Tamsin lets me bang the bandstand chimes on my birthday. All of them at once.'
        },
        gift: {
          hag_stone: { say: 'Wren holds the pebble up to her eye and looks at you through the hole.\n@wren: You can see rain coming through one of these. A day early.\nShe keeps it.', att: 15 },
          toffee: { say: 'Wren takes a toffee and saves it in her raincoat pocket for later, the way children who are careful with things do.', att: 8 },
          umbrella: { say: 'Wren looks at the umbrella with deep professional scorn and gives it back.', att: -2, keep: false },
          sweet: { say: '@wren: Thank you!\nShe eats it at once.', att: 6 }
        },
        react: {
          thank: 'Wren grins, quick and gone.',
          wave: 'Wren waves back with the chalk hand, leaving a little white smear on the air.'
        },
        topics: {
          raincoat: { label: 'Her raincoat', nouns: 'raincoat, yellow raincoat, hood, coat', badge: true, say: '@wren: The raincoat’s for when it rains. The hood’s for in case. I’m going to grow into it. Nell says another year.' },
          chalk_stub: { label: 'Her chalk', nouns: 'stub of chalk, her chalk, chalk stick', say: '@wren: Chalk’s better than ink for rain, because the next rain washes the old one away, and you have to remember it properly.' },
          birds: { label: 'Talking to birds', nouns: 'birds, bird, wagtail', say: '@wren: The wagtail on the steps knows when rain’s coming, because it lives at the bottom of the sky. I call it the Admiral. For its walk.' },
          wish: { label: 'What she wishes for', nouns: 'wish, wishes, what wish', secret: 2, deflect: '@wren: You aren’t supposed to tell, or it doesn’t come true.', say: 'Wren looks at her chalk for a long time.\n@wren: I wish for a raincoat that fits. You’re not to tell Nell. She’s doing her best.' }
        }
      },
      jonas: {
        role: 'the lamplighter',
        attitude: 0,
        likes: 'tool drink metal',
        dislikes: 'toy',
        smell: 'lamp oil and night air',
        height: 'a head taller than you, more with the cap',
        self: '@jonas: I light the lamps of Ambry at dusk and put them out at dawn. Came here with a lamp still lit. Kept it that way.',
        weather: '@jonas: A lamp burns blue before rain, and steady before frost. Tonight it’ll burn just as it ought.',
        knows: {
          beatrix: '@jonas: The Mayor’s the first lamp lit in the morning and the last put out at night.',
          ansel: '@jonas: Ansel reads while he walks. Walked into my ladder twice.',
          ida: '@jonas: Ida keeps early hours. So do I. We nod to each other, most mornings.',
          margit: '@jonas: Margit gives me the same coin every Midwinter, polished. And the same look with it.',
          odile: '@jonas: Odile asked me once to walk my rounds with a measuring wheel. I said no.',
          wren: '@jonas: Wren could tell you to the minute when my lamps’ll gutter in the rain.',
          bram: '@jonas: Bram’s the only man in Ambry who’s late on purpose.',
          maud: '@jonas: Maud keeps a cup warm for me at dawn.',
          pell: '@jonas: Pell rattles so you can hear him a lane away. Useful, in the dark.',
          clementine: '@jonas: Clementine’s lantern is always the last one in the square to go out.',
          otto: '@jonas: Otto hangs a lantern in his loft. Highest light in Ambry.',
          hester: '@jonas: Hester keeps her parlor lamp burning low. As if she’s waiting for somebody to walk in with a piece.',
          silas: '@jonas: Silas and I know the river path better than anybody. Me by night, him by day.',
          nell: '@jonas: Nell’s replaced every button on this coat at least once.',
          fitz: '@jonas: Fitz chases hats across the square at dusk. Nearly knocks my ladder over.',
          lark: '@jonas: Lark carved a little lamp beside my name on the oak.',
          tamsin: '@jonas: I whistle on my rounds. Tamsin says I do it wrong.'
        },
        gift: {
          horseshoe: { say: 'Jonas weighs the horseshoe in his hand, then hangs it on the peg in his head where lucky things go.\n@jonas: Thank you.\nJust that, very simply.', att: 10 },
          matches: { say: 'Jonas takes the matches and tucks them into his coat.\n@jonas: A lamplighter’s never short of a thank-you for matches.', att: 6 },
          tea: { say: 'Jonas drinks, nods, and gives the flask back to its owner.', att: 4, keep: false },
          tool: { say: 'Jonas turns the tool over, approves, and finds a place for it.', att: 4 }
        },
        react: {
          thank: 'Jonas touches his cap.'
        },
        topics: {
          pole: { label: 'His lamplighter’s pole', nouns: 'pole, hook, lamplighter’s pole, hooked pole', badge: true, say: 'Jonas lifts the pole.\n@jonas: A hook for the little door. A flame for the wick. And a long reach for the high ones. Had it since before I came.' },
          buttons_coat: { label: 'His brass buttons', nouns: 'brass buttons, coat buttons, his coat', say: '@jonas: The coat came with me, buttons and all. Nell keeps it in buttons.' },
          dawn: { label: 'Putting out the lamps', nouns: 'dawn, putting out, morning round', say: '@jonas: The morning round’s the better one. You see the town wake up, one lamp less at a time.' },
          first_lamp: { label: 'The lamp he came with', nouns: 'first lamp, lamp he came with, came with', secret: 1, deflect: '@jonas: It’s in the shed. It’s still lit.\nAnd that is all he cares to say.', say: '@jonas: I came over the moor in the dark, carrying a lamp for somebody who never caught up with me. I’ve kept it lit ever since. In case they come.' }
        }
      },
      bram: {
        role: 'the clockmaker',
        attitude: 1,
        likes: 'biscuit tool metal food',
        dislikes: 'paper',
        smell: 'clock oil, brass polish and ginger',
        height: 'a little shorter than you and a good deal wider',
        self: '@bram: I keep the clock exactly one day behind, so that Ambry always has yesterday to look back on. I find it very restful.',
        weather: '@bram: I can tell you exactly what the weather did yesterday. Today is somebody else’s department.',
        knows: {
          beatrix: '@bram: The Mayor once asked me to set the clock right. I said yes — tomorrow. That was eleven years ago.',
          ansel: 'Bram strokes his mustache.\n@bram: Ansel once brought me a book about clocks, and we disagreed about all of it. Very pleasantly.',
          ida: '@bram: Ida is as regular as my pendulum. Which is a high compliment.',
          margit: '@bram: Margit once told me my mustache was out of fashion. I said so was the hour.',
          odile: '@bram: Odile and I agree that a measure must be kept — even if we disagree about which.',
          wren: '@bram: Wren comes up to ask me what the weather did yesterday, to check her chalk.',
          jonas: '@bram: Jonas has never been late for anything. I find that faintly showy.',
          maud: '@bram: Maud’s ginger loaf is the second-best thing in Ambry. After my clock.',
          pell: '@bram: Pell is welcome in the tower any time, so long as he doesn’t jingle near the escapement.',
          clementine: '@bram: Clementine wished on my clock once. It did no good. The clock was busy.',
          otto: '@bram: Otto can see the clock face from his loft, through the telescope. He complains about it.',
          hester: '@bram: Hester once did a jigsaw of a clock, and found I’d got one of the numbers wrong.',
          silas: '@bram: Silas brings me a bottle now and again that turns out to be full of clock springs.',
          nell: '@bram: Nell keeps my waistcoat buttoned. Which is no small thing.',
          fitz: '@bram: Fitz brought me a stovepipe hat once. I wore it for a week.',
          lark: '@bram: Lark carved a tiny clock face beside my name. It says five to four.',
          tamsin: '@bram: Tamsin keeps time beautifully. For a whistler.'
        },
        gift: {
          ginger_biscuit: { say: 'Bram takes a biscuit with enormous dignity and dunks it in nothing at all.\n@bram: You have excellent judgment.', att: 6 },
          pocket_watch: { say: 'Bram flips the watch open, listens to it, sets it right by his own sense of things, and hands it back, ticking smugly.', att: 4, keep: false },
          wax_tin: { say: 'Bram takes his mustache wax back and twirls the ends at once.\n@bram: Ah! I feel myself again.', att: 6 },
          food: { say: '@bram: I never refuse anything offered by someone who climbed all those stairs.\nHe eats it.', att: 6 }
        },
        react: {
          thank: 'Bram bows from the waist, as far as the waistcoat allows.',
          compliment: 'Bram twirls his mustache.\n@bram: You’re very kind. And very nearly right.'
        },
        topics: {
          mustache: { label: 'His mustache', nouns: 'mustache, moustache, whiskers', badge: true, say: 'Bram twirls one end.\n@bram: A clockmaker needs something to do with his hands while he waits for the hour. This is it.' },
          watch_chain: { label: 'His watch chain', nouns: 'watch chain, his watch, chain', say: 'Bram shows you his watch. It is a day behind, of course.\n@bram: Two clocks that agree are company.' },
          yesterday: { label: 'Living in yesterday', nouns: 'living in yesterday, why behind, restful', say: '@bram: Yesterday is the only day you can be sure of. Today is still making up its mind.' },
          right_time: { label: 'Whether he knows the real time', nouns: 'real time, right time, true time', secret: 1, deflect: '@bram: The real time is a matter of opinion. And mine is the clock’s.', say: 'Bram lowers his voice.\n@bram: Of course I know the real time. I just don’t think it needs to be told so often.' }
        }
      },
      maud: {
        role: 'the tea lady',
        attitude: 1,
        likes: 'tea food keepsake flower',
        dislikes: 'tool',
        smell: 'bergamot and warm sugar',
        height: 'barely up to your chin',
        self: '@maud: I keep the words on the tip of the tongue. The ones people almost say. I serve them with the tea, dear, and some days that’s all the room smells of.',
        weather: '@maud: It’s… oh, what’s the word…\nShe smiles at you until you find it for her.',
        knows: {
          beatrix: '@maud: The Mayor takes her tea black and her promises seriously.',
          ansel: '@maud: Ansel sits by the window and leaves something behind every time. Regular as rain.',
          ida: '@maud: Ida’s my first customer every morning. Always says the same three words.',
          margit: '@maud: Margit takes lemon. And an opinion with it.',
          odile: '@maud: Odile drinks her tea standing up, as if the chair might move.',
          wren: '@maud: Wren likes the ginger slice. And the word for the smell of rain — which I can never quite remember.',
          jonas: '@maud: Jonas comes in at dawn for a cup, and leaves the cup clean.',
          bram: '@maud: Bram buys a whole ginger loaf on Mondays and claims it’s for the clock.',
          pell: '@maud: Pell rattles the spoons when he sits down.',
          clementine: '@maud: Clementine’s a dear, and a gossip, and never once wrong.',
          otto: '@maud: Otto always orders whatever’s highest on the shelf.',
          hester: '@maud: Hester does the crossword in her parlor and pretends not to look at mine.',
          silas: '@maud: Silas brings me a bottle of river water every spring, for the kettle. It makes the best tea of the year.',
          nell: '@maud: Nell mended my shawl so you can’t find the place.',
          fitz: '@maud: Fitz’s hair would be improved by a hat. His manners don’t need it.',
          lark: '@maud: Lark comes in covered in bark dust, and I don’t mind a bit.',
          tamsin: '@maud: Tamsin whistles something that’s right on the tip of my tongue… and never finishes it.'
        },
        gift: {
          rock_bun: { say: 'Maud laughs.\n@maud: You can’t give me my own buns, dear! But it was a lovely thought.', att: 4, keep: false },
          clover: { say: 'Maud presses the clover into her apron pocket.\n@maud: I’ll put it in a book, the way Ansel likes.', att: 8 },
          flower: { say: 'Maud puts the flower in a teacup on the counter, where it looks very pleased with itself.', att: 8 },
          tool: { say: '@maud: I wouldn’t know which end to hold, dear.\nShe gives it back.', att: 0, keep: false }
        },
        react: {
          thank: 'Maud pats your hand.\n@maud: It’s nothing, nothing at all. Oh, what’s the word…'
        },
        topics: {
          shawl: { label: 'Her knitted shawl', nouns: 'shawl, knitted shawl, knitting', say: '@maud: I knitted this shawl from wool that came in on the wind, one strand a year. It’s very warm, and nobody knows what color it is.' },
          bergamot: { label: 'The smell of the room', nouns: 'bergamot, smell, scent', badge: true, say: '@maud: Bergamot, dear. And underneath that, the words. People say it smells of something they nearly remember. That’s just the tea.' },
          kettle_talk: { label: 'Her kettle', nouns: 'her kettle, kettle', say: '@maud: The kettle has been singing the same note since before I came. I’ve never had the heart to correct it.' },
          her_word: { label: 'A word she lost', nouns: 'her word, lost word, own word', secret: 1, deflect: '@maud: It’ll come to me, dear. It always does.\nShe pours you more tea.', say: '@maud: There’s one word I’ve been trying to remember for forty years. I think it was someone’s name. I’m in no hurry. It’s nice to have something to look forward to.' }
        }
      },
      pell: {
        role: 'the key keeper',
        attitude: 0,
        likes: 'metal tool keepsake',
        dislikes: 'paper',
        smell: 'iron filings and coal smoke',
        height: 'about your height, though he never stands still long enough to measure',
        self: '@pell: I keep the keys that have lost their locks. Each one opens something, somewhere. My job is to keep them till it turns up.',
        weather: '@pell: Cold weather tightens the wards. I can hear it in the keys before I feel it in my knees.',
        knows: {
          beatrix: '@pell: The Mayor keeps one key herself and won’t say what it opens. I respect that.',
          ansel: '@pell: Ansel brought me a key once that he’d found in a book. It turned out to open the book.',
          ida: '@pell: Ida understands about halves of things.',
          margit: '@pell: Margit refused a key from me once. Very politely.',
          odile: '@pell: Odile would like to put a key on a map. I’ve told her keys don’t work like that.',
          wren: '@pell: I gave Wren a key when she was small. It opens nothing yet.',
          jonas: '@pell: Jonas carries a ring of lamp keys nearly as heavy as mine.',
          bram: '@pell: Bram once asked me for a key to yesterday. I’m still looking.',
          maud: '@pell: Maud’s tea caddies have little locks, and she has never once used them.',
          clementine: '@pell: Clementine’s well has swallowed a few keys in its time. She gives them to me when they come up.',
          otto: '@pell: Otto has no locks at all in his loft. Says the sky has no doors.',
          hester: '@pell: Hester and I are in the same trade: finding what fits.',
          silas: '@pell: Silas brought a key up in a bottle once. It was the key to the bottle.',
          nell: '@pell: Nell sewed my cord so it won’t fray. And it hasn’t, in ten years.',
          fitz: '@pell: Fitz is always losing the key to his shed. Which, in Ambry, is a kind of joke.',
          lark: '@pell: Lark carved a key beside my name. Very small, and very true.',
          tamsin: '@pell: Tamsin can whistle in the key of any key. I’ve tested this.'
        },
        gift: {
          padlock: { say: 'Pell turns the padlock over as if it were a long-lost relative, and his keys go quiet for the first time since you met him.\n@pell: I’ll try every key I have on it tonight.', att: 15 },
          hotel_fob: { say: 'Pell takes the fob and hangs it back on its hook with the others.', att: 4 },
          metal: { say: 'Pell weighs it in his palm.\n@pell: It would make a decent key, if it wanted to be one.', att: 6 },
          paper: { say: '@pell: I’ve enough labels, thank you.\nHe gives it back.', att: 0, keep: false }
        },
        react: {
          thank: 'Pell nods, and his keys nod with him.',
          shake: 'Pell jangles like a drawer of cutlery.\n@pell: That will do, thank you.'
        },
        topics: {
          keyring: { label: 'The keys round his neck', nouns: 'keyring, ring of keys, cord, neck', badge: true, say: 'Pell holds up the ring on its cord.\n@pell: These are the ones nearly found — the keys that have a lead. I carry them so I can try them on anything I pass.' },
          church_key_talk: { label: 'The great church key', nouns: 'church key, great key, iron key', say: '@pell: The great church key has been here longest of all. I’ve tried it on every door in Ambry. There is no church.' },
          rattling: { label: 'Why he never keeps still', nouns: 'rattling, fidget, never still, jingle', say: '@pell: A key that keeps still forgets what it’s for.' },
          own_key: { label: 'A key of his own', nouns: 'own key, his key, his own', secret: 1, deflect: '@pell: All the keys are mine, in a manner of speaking.\nHe changes the subject to locks.', say: 'Pell shows you a little brass key on its own string, under his shirt.\n@pell: The key to the house I grew up in. I don’t want to find that lock. I only want to know it’s still there.' }
        }
      },
      clementine: {
        role: 'the coin keeper',
        attitude: 1,
        likes: 'coin keepsake food',
        dislikes: 'tool',
        smell: 'damp stone, brass and baking',
        height: 'a little shorter than you, and twice as round',
        self: '@clementine: I keep the wishes — which is to say, the coins. Every coin dropped down every well comes here in the end, and I sort them by the year they were wished.',
        weather: '@clementine: The well always knows when rain’s coming. It gets cheerful.',
        knows: {
          beatrix: '@clementine: The Mayor wished for one thing, years ago, and never asked if it came true.',
          ansel: 'Clementine’s face softens at Ansel’s name.\n@clementine: All books and pencils, that man. And the kindest spectacles in Ambry.',
          ida: '@clementine: Ida’s a good neighbor, and a quiet one. Keeps the tidiest doorstep on Gate Lane.',
          margit: '@clementine: Margit wished once, as a girl, and came straight back to ask for her coin.',
          odile: '@clementine: Odile drew my well very precisely, and then rubbed out the wishes.',
          wren: 'Clementine beams.\n@clementine: Wren? My best customer, love. And the most private.',
          jonas: '@clementine: Jonas never wishes. Says he’s nothing to wish for. I don’t believe him.',
          bram: '@clementine: Bram wishes a day late. Always.',
          maud: '@clementine: Maud wishes for a word, every year, and every year she almost gets it.',
          pell: '@clementine: Pell wishes on keys. That’s not how it works, but I let him.',
          otto: '@clementine: Otto throws his coins up first, to see if the sky will take them.',
          hester: '@clementine: Hester wishes for a piece. Every spring.',
          silas: '@clementine: Silas and I are in the same line of work, love: things that come down to the water.',
          nell: '@clementine: Nell once wished for a button, and it came up in the bucket.',
          fitz: '@clementine: Fitz wished his hat back, the first week. Then he thought better of it.',
          lark: '@clementine: Lark carved me a coin out of applewood. It’s the only wooden wish in the well.',
          tamsin: '@clementine: Tamsin whistles down the well to hear it whistle back.'
        },
        gift: {
          old_penny: { say: 'Clementine holds the penny up to the light, reads the year and claps her hands.\n@clementine: That one’s late! I know exactly which jar it goes in.', att: 12 },
          holed_coin: { say: 'Clementine threads the holed coin onto her chain beside the other.\n@clementine: A coin with a hole in it is a wish that went right through.', att: 12 },
          coin: { say: 'Clementine takes the coin, reads its year and drops it in the right jar without looking.', att: 10 },
          food: { say: '@clementine: You’re a dear.\nShe eats it at once, standing up, like a busy woman.', att: 6 }
        },
        react: {
          thank: '@clementine: Bless you.\nShe does mean it.',
          hug: 'Clementine hugs you back before you have quite finished, like an aunt at a station.'
        },
        topics: {
          coin_chain: { label: 'The coin at her throat', nouns: 'coin on a chain, her coin, throat', badge: true, say: 'Clementine touches the coin at her throat.\n@clementine: The first wish I ever kept. It came true. And I’m not telling.' },
          sorting: { label: 'Sorting by year', nouns: 'sorting, by year, jars, years', say: '@clementine: A wish belongs to the year it was made in. You can’t put a wish from a hard winter in with the summer ones. They don’t get on.' },
          well_talk: { label: 'Talking to the well', nouns: 'talking to the well, old friend, deaf', say: '@clementine: The well’s a little deaf in its old age, so I speak up. It answers by bucket.' },
          own_wish: { label: 'Her own wish', nouns: 'own wish, her wish, came true', secret: 1, deflect: 'Clementine taps her nose.\n@clementine: A keeper never tells, love. Least of all about herself.', say: '@clementine: I once wished to be useful, and here I am, up to my elbows in other people’s hopes. It came true better than I deserved.' }
        }
      },
      otto: {
        role: 'the balloon keeper',
        attitude: 1,
        likes: 'toy keepsake feather',
        dislikes: 'metal',
        smell: 'rubber, rope and high wind',
        height: 'a head taller than you, plus goggles',
        self: '@otto: I keep the balloons children let go. They all come here eventually, and I tie them up and label them. And some days I let one go again, just to watch it.',
        weather: 'His eyes stay up there, as they do whenever anyone pauses.\n@otto: The wind’s backing west. Anything let go now will come in over the orchard.',
        knows: {
          beatrix: '@otto: The Mayor’s the only person who has ever brought a balloon back up the stairs herself.',
          ansel: '@otto: Ansel came up once to read in the wind. Lost four pages to it.',
          ida: '@otto: Ida never looks up. I’ve noticed, because I always do.',
          margit: '@otto: Margit says the loft is drafty. Which is the point!',
          odile: '@otto: Odile wants to come up and draw Ambry from above. I tell her the view is the balloons’ business.',
          wren: '@otto: Wren’s allowed the telescope, as long as she promises to look at the sky.',
          jonas: '@otto: From up here I can watch the lamps of Ambry go on, one by one. It’s the best thing in the day.',
          bram: '@otto: Bram’s clock is a day behind, and I can see it through the telescope, being wrong.',
          maud: '@otto: Maud sends up tea in a basket on a string.',
          pell: '@otto: Pell wanted to put a lock on the loft door. There is no loft door! Just sky.',
          clementine: '@otto: Clementine is the only person in Ambry rounder and happier than a balloon.',
          hester: '@otto: Hester once asked me to look for a jigsaw piece from up here. I found two.',
          silas: '@otto: Silas keeps what comes down the river, and I keep what goes up. Between us we have most things covered.',
          nell: '@otto: Nell sewed patches on my oldest balloon, and it flew better than new.',
          fitz: '@otto: Fitz is my neighbor. The only one who understands about wind.',
          lark: '@otto: Lark carved a balloon beside my name, with a string going right off the edge of the bark.',
          tamsin: '@otto: Sometimes I hear Tamsin whistling all the way up here, carried on the wind.'
        },
        gift: {
          party_blower: { say: 'Otto takes the party blower, blows it once, solemnly, so it unrolls at you with a squawk, and then laughs harder than you have heard anyone laugh in Ambry.', att: 15 },
          feather: { say: 'Otto holds the feather up and lets the wind tug at it.\n@otto: I keep those as well. Unofficially.', att: 8 },
          toy: { say: '@otto: A toy is a balloon that didn’t get away.\nHe keeps it.', att: 8 },
          metal: { say: '@otto: Metal is the opposite of a balloon.\nHe gives it back.', att: -1, keep: false }
        },
        react: {
          thank: 'Otto looks up, then down at you, and smiles.',
          wave: 'Otto waves back, then up at the sky, in case.'
        },
        topics: {
          goggles_talk: { label: 'His goggles', nouns: 'his goggles, aviator, forehead', badge: true, say: 'Otto pushes his goggles higher.\n@otto: I’ve never flown. Not once. I wear them in case.' },
          scarf: { label: 'His scarf', nouns: 'scarf, long scarf', say: '@otto: The scarf tells me which way the wind is going before I have to look. Saves my neck.' },
          labels_talk: { label: 'Labeling balloons', nouns: 'labeling, labels, string labels', say: '@otto: I label each balloon with the day it arrived and, if I can tell, the name of the child. I can tell more often than you’d think.' },
          heights: { label: 'Whether he is afraid of heights', nouns: 'heights, afraid, fear, flying', secret: 1, deflect: '@otto: I’m very fond of heights. From a respectful distance.', say: '@otto: I’ve never gone up in a balloon, because I’m afraid of coming down. The balloons don’t have that problem. I envy them.' }
        }
      },
      hester: {
        role: 'the jigsaw keeper',
        attitude: 0,
        likes: 'toy paper sweet',
        dislikes: 'food',
        smell: 'cardboard, coal smoke and toffee',
        height: 'about your height, taller with the pencil',
        self: '@hester: I keep the missing pieces. Every puzzle that ever went back in the box one short — the short one comes here, and I find where it goes.',
        weather: '@hester: Weather is just sky pieces. The hard part is always the plain blue.',
        knows: {
          beatrix: '@hester: The Mayor is good at edges. Rules, borders, where things stop.',
          ansel: '@hester: Ansel reads the picture on the box before he starts a puzzle. I consider that very nearly cheating.',
          ida: '@hester: Ida likes the corners. Some people do.',
          margit: '@hester: Margit and I argue about which way up the sky goes. Every winter.',
          odile: '@hester: Odile and I are both trying to finish one picture, and neither of us has the right box.',
          wren: '@hester: Wren does the edges. She has a better eye for them than anyone.',
          jonas: '@hester: Jonas walks past my window at dusk. I set my clock by him, not by Bram’s.',
          bram: '@hester: Bram once sent me a jigsaw of yesterday. I am still working on it.',
          maud: '@hester: Maud’s crossword is always half done. I would love to finish it, but that would be rude.',
          pell: '@hester: Pell and I are in the same line of work.',
          clementine: '@hester: Clementine keeps a jar of wishes that are just jigsaw pieces people threw in by mistake.',
          otto: '@hester: Otto found two of my pieces from the air once. I have never been more impressed.',
          silas: '@hester: Silas brought me a piece in a bottle. It was blue, and it fitted.',
          nell: '@hester: Nell keeps buttons and I keep pieces, and once we swapped a button that turned out to be a piece.',
          fitz: '@hester: Fitz should do a jigsaw. It would calm him down.',
          lark: '@hester: Lark carved a little puzzle piece beside my name. It fits the one beside Ansel’s.',
          tamsin: '@hester: Tamsin whistles while I sort. It helps, oddly.'
        },
        gift: {
          toffee: { say: '@hester: Those are mine.\nShe takes one anyway, and gives you one back.', att: 4, keep: false },
          jacks: { say: 'Hester tips the jacks into her palm.\n@hester: I have the ball for these somewhere. From a puzzle box, in 1952.', att: 8 },
          crossword: { say: 'Hester takes the crossword with ill-concealed delight and puts it in her apron for later.', att: 10 },
          toy: { say: 'Hester turns it over, looking for where it fits. She keeps it.', att: 6 }
        },
        react: {
          thank: 'Hester nods briskly and goes back to her table.'
        },
        topics: {
          pencil_bun: { label: 'The pencil in her bun', nouns: 'pencil, bun, hair', say: '@hester: The pencil is for marking the backs of pieces. The bun is for keeping the pencil.' },
          brooch: { label: 'The piece on her cardigan', nouns: 'brooch, cardigan, pinned piece, her piece', badge: true, say: 'Hester touches the piece pinned to her cardigan.\n@hester: This one belongs to nobody’s puzzle. I wear it to remind myself that some things just don’t fit — and that is all right.' },
          sky_pieces: { label: 'Doing the sky', nouns: 'sky, blue pieces, plain blue', say: '@hester: You do the sky last, when you’re brave, or first, when you’re foolish. I have done it both ways.' },
          own_puzzle: { label: 'A puzzle of her own', nouns: 'own puzzle, her puzzle, unfinished', secret: 1, deflect: '@hester: Every keeper has one unfinished.\nShe leaves it there.', say: '@hester: I came with a puzzle of my own. A seaside, with a pier, one piece short. I have never found it. I think that’s why I keep the others.' }
        }
      },
      silas: {
        role: 'the bottle keeper',
        attitude: 0,
        likes: 'glass drink fish keepsake',
        dislikes: 'paper',
        smell: 'river water, tar and tobacco',
        height: 'about your height, a little stooped from looking at water',
        self: '@silas: I keep the bottles. The messages people send off down the water to nobody in particular. Everything the river carries stops at my weir, and I keep it till two people open it together.',
        weather: [{ if: 'ch>=2', say: 'Silas looks at the river, which is brown and fast.\n@silas: Rained hard in the night, up the valley. The river’s telling everybody.' }, 'Silas looks at the river rather than the sky.\n@silas: The river’ll tell me in an hour what the sky’s thinking now.'],
        knows: {
          beatrix: '@silas: The Mayor sent a bottle once, long ago. I have it still. Unopened, because she won’t come down to open it.',
          ansel: '@silas: Ansel reads the labels on my bottles the way other men read papers.',
          ida: '@silas: Ida buys nothing and asks nothing. I like her for it.',
          margit: '@silas: Margit came down once to help open a bottle, and stayed the afternoon.',
          odile: '@silas: Odile has drawn my weir eleven times, and got the bars wrong every time.',
          wren: '@silas: Wren knows rain from the sky, and I know it from the river. We’re usually an hour apart.',
          jonas: '@silas: Jonas lights the lamp on the bridge, so I can see the bottles coming at night.',
          bram: '@silas: Bram sends me springs that won’t do, and I send them back down the river.',
          maud: '@silas: Maud gets a bottle of spring water for her kettle every year, and she’s grateful each time as if it were the first.',
          pell: '@silas: Pell asks after every key that comes down the river. There are more than you’d think.',
          clementine: '@silas: Clementine and I are in the same line of work.',
          otto: '@silas: What goes up comes down, as a rule. Otto doesn’t like the rule.',
          hester: '@silas: I found a jigsaw piece in a bottle once. Hester nearly kissed me.',
          nell: '@silas: Nell sewed new buttons on my sweater. Carved out of driftwood.',
          fitz: '@silas: A hat comes down the river now and then. I take it up the hill to Fitz.',
          lark: '@silas: Lark carved a fish beside my name. Fair guess.',
          tamsin: '@silas: Tamsin found a tune in one of my bottles once. Written out on a scrap.'
        },
        gift: {
          glass_float: { say: 'Silas takes the float and holds it up to the water light, smiling into his beard.\n@silas: That one came all the way from the sea. Glad to have it home.', att: 15 },
          float: { say: 'Silas takes the cork float.\n@silas: A good one. It’s a long time since I last fished for fish.', att: 8 },
          tea: { say: 'Silas takes back his flask and has a swallow.\n@silas: You’re welcome to the next.', att: 4 },
          glass: { say: 'Silas holds the glass to the light, checking for cracks out of habit, and keeps it.', att: 6 }
        },
        react: {
          thank: 'Silas nods into his beard.'
        },
        topics: {
          sweater: { label: 'His sweater', nouns: 'sweater, cable-knit, knit cap, cap', say: '@silas: This sweater was knitted by somebody who knew a fisherman would need it. Never met her. It came down the river in a bottle, rolled very tight.' },
          driftwood_hut: { label: 'His driftwood hut', nouns: 'hut, driftwood, shack', badge: true, say: '@silas: Every plank of the hut came down the river. Some of them had names on. I put those on the inside.' },
          hands: { label: 'His careful hands', nouns: 'hands, careful hands, glass', say: 'Silas looks at his hands.\n@silas: Glass teaches you to hold things like you mean to let them go.' },
          own_bottle: { label: 'Whether he ever sent one', nouns: 'sent one, own bottle, his bottle', secret: 1, deflect: '@silas: That would be telling.\nHe keeps his eyes on the water.', say: '@silas: I sent one bottle, once, before I came. Been watching for it ever since. I suppose it went the other way.' }
        }
      },
      nell: {
        role: 'the button keeper',
        attitude: 0,
        likes: 'keepsake glass wool tool',
        dislikes: 'food',
        smell: 'lint, starch and lavender',
        height: 'only up to your shoulder',
        self: '@nell: I keep the buttons — the ones that pop off and roll under radiators. I sort them by color, and size, and holes. And by who they miss.',
        weather: '@nell: A cold snap pulls buttons off coats faster than anything. I can feel one coming in my thimble finger.',
        knows: {
          beatrix: '@nell: The Mayor once sat through a whole council meeting while I sewed a button back on her, and never lost her place.',
          ansel: '@nell: Ansel’s cardigan is held together by me, mostly.',
          ida: '@nell: Ida’s gray coat has had the same buttons for years, and she polishes them.',
          margit: '@nell: Margit could have been a button keeper. She has the eye.',
          odile: '@nell: Odile asked me to sew a compass rose on her coat. It came out pointing north, which pleased her.',
          wren: '@nell: I sewed a cloud-shaped toggle on Wren’s raincoat, and she thanked me with a weather forecast.',
          jonas: '@nell: Jonas’s brass buttons are the best in Ambry. I take care of them like family.',
          bram: '@nell: Bram’s waistcoat is under more strain than any garment in Ambry.',
          maud: '@nell: Maud’s shawl is a mystery. I mean to find out how it’s put together.',
          pell: '@nell: I sewed Pell’s key cord. He jingles a little less since.',
          clementine: '@nell: Clementine sends up any buttons the well swallows.',
          otto: '@nell: I patched Otto’s oldest balloon. It’s my proudest work.',
          hester: '@nell: Hester and I once found a button that was a jigsaw piece. Or the other way round.',
          silas: '@nell: I carved Silas’s buttons out of driftwood myself, with Lark’s knife.',
          fitz: '@nell: Fitz has buttons missing from everything, and he won’t stand still to have them done.',
          lark: '@nell: Lark has sap on every sleeve. I gave up trying.',
          tamsin: '@nell: Tamsin whistles while I sew, and the stitches come out in time.'
        },
        gift: {
          glass_bead: { say: 'Nell takes the bead and holds it up to the window.\n@nell: It’s not a button, strictly. But it would like to be. I’ll see what I can do.', att: 12 },
          thimble: { say: 'Nell slips the thimble onto her finger.\n@nell: The twin of my own. A keeper can never have too many thimbles.', att: 12 },
          tape_measure: { say: 'Nell takes her tape measure back and loops it round her neck where it belongs.', att: 4 },
          food: { say: '@nell: Not near the cloth, dear.\nShe gives it back.', att: -1, keep: false }
        },
        react: {
          thank: 'Nell nods and goes on sewing.'
        },
        topics: {
          collar: { label: 'The buttons on her collar', nouns: 'collar, buttons on her collar, no two alike', badge: true, say: '@nell: Every button on my collar was one nobody came for. I wear them so they get out.' },
          pincushion_talk: { label: 'Her wrist pincushion', nouns: 'wrist, pincushion, pins', say: '@nell: A pincushion on the wrist means you never have to look for a pin. Looking for pins is how you lose a morning.' },
          radiators: { label: 'Where buttons go', nouns: 'radiators, where buttons go, under', say: '@nell: Radiators, mainly. The cracks between floorboards, and the bottoms of washing machines. A button wants to be found, mind — but it wants to be looked for first.' },
          own_button: { label: 'A button of her own', nouns: 'own button, her button, first button', secret: 1, deflect: '@nell: I have thousands of buttons, dear. Which one?', say: '@nell: I came with a single button in my fist, off a man’s coat. I’ve never sewn it on anything. I keep it in my pocket and thumb it when I’m thinking.' }
        }
      },
      fitz: {
        role: 'the hat keeper',
        attitude: 1,
        likes: 'hat toy keepsake',
        dislikes: 'paper',
        smell: 'wind, gorse and clean washing',
        height: 'a little taller than you, more with the hair',
        self: '@fitz: I keep the hats the wind takes. They blow in over the hill, and I peg them on the line so their owners could find them, if they ever came looking. Never worn one myself.',
        weather: 'Fitz licks a finger and holds it up.\n@fitz: Westerly. Gusting. Three hats an hour.',
        knows: {
          beatrix: '@fitz: The Mayor has a hat for every occasion, and not one of them has ever blown off. I take that personally.',
          ansel: '@fitz: Ansel loses his hat about once a week, and always knows where to find it.',
          ida: '@fitz: Ida never wears a hat either. But then, she wears gloves for both of us.',
          margit: '@fitz: Margit tells me to wear a hat every time she sees me.',
          odile: '@fitz: Odile asked me to map where the hats land. They land wherever they like.',
          wren: '@fitz: Wren chooses which hat goes on the line next. Never wrong.',
          jonas: '@fitz: I once nearly knocked Jonas off his ladder, chasing a boater across the square.',
          bram: '@fitz: Bram wore a stovepipe for a week and looked happier than he had a right to.',
          maud: '@fitz: Maud saves me the end of the ginger loaf.',
          pell: '@fitz: Pell keeps the key to my shed, so I can’t lose it.',
          clementine: '@fitz: Clementine knows what I wished for, my first week. She’s never told.',
          otto: '@fitz: Otto’s my neighbor. The only one who understands about wind.',
          hester: '@fitz: Hester keeps telling me to do a jigsaw. I’d rather chase a hat.',
          silas: '@fitz: Silas brings me the hats that come down the river. Very wet, and very grateful.',
          nell: '@fitz: Nell’s after my buttons. I’m too quick for her.',
          lark: '@fitz: Lark carved a hat beside my name. Bit much, I think.',
          tamsin: '@fitz: Tamsin whistles the wind, and the wind whistles back.'
        },
        gift: {
          bowler: { say: 'Fitz takes the bowler back, dusts it on his sleeve and pegs it on the line, exactly where it was.', att: 4 },
          hat: { say: 'Fitz takes the hat and looks inside it, as he always does, for a name. Then he pegs it on the line with the others. He looks very pleased.', att: 12 },
          toy: { say: 'Fitz laughs and pockets it.\n@fitz: The wind brings toys too, sometimes. But nobody pegs them.', att: 6 }
        },
        react: {
          thank: 'Fitz grins into the wind.',
          wave: 'Fitz waves back, and his scarf waves too.'
        },
        topics: {
          no_hat: { label: 'Why he wears no hat', nouns: 'no hat, bare head, why no hat', badge: true, say: '@fitz: A hat keeper who wears a hat is just a man in a hat. I’d rather be a keeper.' },
          windiest: { label: 'The windiest day', nouns: 'windiest, gale, storm', say: '@fitz: The windiest day I remember brought in forty hats and a wedding veil. I still don’t know whose wedding.' },
          pegs_talk: { label: 'His pegs', nouns: 'pegs, peg, clothes pegs', say: '@fitz: You peg a hat by the brim, never the crown. The crown is where the owner’s head was.' },
          first_hat: { label: 'The hat he came with', nouns: 'his hat, came with, own hat, lost hat', secret: 1, deflect: '@fitz: I came with no hat at all.\nWhich is true. He looks away up the hill.', say: '@fitz: I came chasing my own cap over the hill. The wind dropped it here, and I stayed.\nIt is the first hat on the line, faded to nothing.\n@fitz: I won’t wear it. It got where it was going.' }
        }
      },
      lark: {
        role: 'the carver',
        attitude: 1,
        likes: 'tool wood keepsake',
        dislikes: 'metal',
        smell: 'fresh-cut wood and sap',
        height: 'a little shorter than you, taller on a ladder',
        self: '@lark: I keep the names that are about to be forgotten, by carving them into trees. Bark remembers. It grows round a name and keeps it.',
        weather: 'Lark looks at the leaves rather than the sky.\n@lark: The leaves turn their backs before rain. Right now they’re facing you.',
        knows: {
          beatrix: '@lark: The Mayor’s name is on the oldest pear. Carved by somebody long before me.',
          ansel: '@lark: Ansel stops to read the names on the trees — every one — as if they were a book.',
          ida: '@lark: Ida’s name is on the pear by the orchard wall. Small and very neat, the way she asked.',
          margit: '@lark: Margit checks her own carving every spring. For spelling.',
          odile: '@lark: Odile measured the letters on her name. They were all a fraction off.',
          wren: 'Lark smiles.\n@lark: Wren’s my friend. She’s going to learn to carve, when her hands are steady.',
          jonas: '@lark: I carved a little lamp beside Jonas’s name. He walks past it every night.',
          bram: '@lark: Bram asked for a clock face beside his name. Set to the wrong time.',
          maud: '@lark: Maud can never remember which tree her name is on. It doesn’t matter. I always do.',
          pell: '@lark: Pell’s name has a key carved beside it, very small. He checks it’s still there.',
          clementine: '@lark: I carved Clementine a coin out of applewood once, and she wished with it.',
          otto: '@lark: Otto’s balloon runs off the edge of the bark. That’s the point.',
          hester: '@lark: Hester asked for a puzzle piece beside her name, and came back the next day to check the fit.',
          silas: '@lark: Silas got a fish beside his name. It seemed fair.',
          nell: '@lark: Nell borrowed my knife to carve buttons, and gave it back sharper.',
          fitz: '@lark: Fitz complained about his hat. Then he came back twice to look at it.',
          tamsin: '@lark: Tamsin whistles while I carve, and the bark comes away cleaner.'
        },
        gift: {
          penknife: { say: 'Lark opens the rusty penknife, tests the edge on a thumbnail, and laughs.\n@lark: It’s the one I lost under the old tree, years ago! I’ll have it sharp again by tonight.', att: 15 },
          acorn: { say: 'Lark turns the acorn over.\n@lark: This’ll be a tree long after all of us are names.\nThey put it in their pocket to plant.', att: 8 },
          oak_leaf: { say: 'Lark holds the pressed leaf to the light and traces its veins with a fingertip.', att: 6 },
          tool: { say: 'Lark tests the tool against a scrap of bark and nods.', att: 6 }
        },
        react: {
          thank: 'Lark ducks their head, and a leaf falls out of their hair.'
        },
        topics: {
          chisel: { label: 'The chisel in their collar', nouns: 'chisel, carving chisel, collar', badge: true, say: 'Lark taps the chisel tucked into their collar.\n@lark: It was somebody else’s first. The handle’s worn to somebody else’s grip. I’ve never wanted another.' },
          bark_dust: { label: 'The bark dust', nouns: 'bark dust, sleeves, dust', say: 'Lark brushes at their sleeves without effect.\n@lark: Bark dust gets everywhere. At least it smells nice.' },
          leaf_hair: { label: 'The leaf in their hair', nouns: 'leaf in hair, leaf, hair', say: 'Lark feels for it, finds it, looks at it, and puts it back.\n@lark: It seems happy there.' },
          own_name: { label: 'Where their own name is', nouns: 'own name, lark’s name, their name', secret: 1, deflect: '@lark: A carver doesn’t carve their own name. Somebody else has to.', say: '@lark: Nobody has ever carved my name. I’ve carved every name in Ambry, and mine is nowhere. I’m waiting for somebody to think of it.' }
        }
      },
      tamsin: {
        role: 'the tune keeper',
        attitude: 1,
        likes: 'music toy keepsake',
        dislikes: 'tool',
        smell: 'brass polish and peppermint',
        height: 'about your height, a little taller on the bandstand',
        self: '@tamsin: I keep the tunes people forget halfway through. Hummed in kitchens, whistled at bus stops — and then gone. I whistle them under my breath so they don’t get lonely.',
        weather: 'Tamsin whistles a falling phrase.\n@tamsin: That’s what the sky sounds like at the moment.\nShe seems quite sure.',
        knows: {
          beatrix: '@tamsin: The Mayor hums in council when she thinks nobody can hear. Always the same four bars.',
          ansel: 'Tamsin whistles a phrase that doesn’t finish.\n@tamsin: That was Ansel’s favorite. Or is. I’m not sure he knew he had one.',
          ida: '@tamsin: Ida never hums. Which is strange, for a person.',
          margit: '@tamsin: Margit hums sharp. On purpose.',
          odile: '@tamsin: Odile walks in perfect time, and never knows it.',
          wren: '@tamsin: Wren has perfect pitch for rain, and none at all for anything else.',
          jonas: '@tamsin: Jonas whistles on his rounds, and does it wrong, and I love it.',
          bram: '@tamsin: Bram’s clock ticks a little slow on Tuesdays. I can hear it from the bandstand.',
          maud: '@tamsin: Maud almost knows every tune I whistle. That makes her the best audience in Ambry.',
          pell: '@tamsin: Pell is a whole percussion section by himself.',
          clementine: '@tamsin: Clementine’s well whistles back, if you whistle down it right.',
          otto: '@tamsin: Otto hears me up on the hill, when the wind is right.',
          hester: '@tamsin: Hester likes me to whistle while she sorts. The pieces find their places quicker.',
          silas: '@tamsin: Silas once found a tune in one of his bottles, written out, and brought it to me.',
          nell: '@tamsin: Nell sews in time to my whistling. Without noticing!',
          fitz: '@tamsin: Fitz whistles the wind. Badly.',
          lark: '@tamsin: Lark carved a little note beside my name. A crotchet.'
        },
        gift: {
          penny_whistle: { say: 'Tamsin takes the penny whistle as if it were made of glass, plays three notes, and stops.\n@tamsin: I know exactly whose this was. I’ll look after it.', att: 15 },
          sheet_music: { say: 'Tamsin reads the march with her lips moving, and her fingers pressing invisible keys, and she keeps it.', att: 10 },
          music: { say: 'Tamsin takes it gladly and whistles a bar of it back to you.', att: 8 },
          tool: { say: '@tamsin: I wouldn’t know what tune it plays.\nShe gives it back.', att: 0, keep: false }
        },
        react: {
          thank: 'Tamsin whistles two bright notes that mean you are welcome.',
          wave: 'Tamsin waves back in time.'
        },
        topics: {
          ribbon: { label: 'Her hair ribbon', nouns: 'ribbon, hair ribbon, hair', say: '@tamsin: The ribbon came off a music box. It still smells of the tune.' },
          never_twice: { label: 'Never the same tune twice', nouns: 'same tune, never twice, different tunes', badge: true, say: '@tamsin: I keep so many half tunes I could whistle a new one every hour for a year and never repeat. Mostly I whistle the second halves, because the first halves are what people remember.' },
          chimes_talk: { label: 'The bandstand chimes', nouns: 'chime, bandstand chimes, tuning', say: '@tamsin: The chimes are tuned to the one tune everybody in Ambry knows the start of. I won’t say which.' },
          own_tune: { label: 'A tune of her own', nouns: 'own tune, her tune, your tune', secret: 1, deflect: 'Tamsin whistles three notes and stops, and smiles.\n@tamsin: Some other time.', say: '@tamsin: I’ve never written a tune of my own. I’m afraid I’d forget the end, like everyone else.' }
        }
      }
    },
    items: {
      letter_a: { of: 'paper', size: [16, 11, 0.3], kg: 0.02 },
      letter_b: { of: 'paper', size: [16, 11, 0.3], kg: 0.02 },
      press_a: { of: 'card', size: [9, 6, 0.1], kg: 0.005 },
      press_b: { of: 'card', size: [9, 6, 0.1], kg: 0.005 },
      rain_card: { of: 'card', size: [12, 8, 0.1], kg: 0.005 },
      jigsaw_piece: { of: 'card', size: [3, 3, 0.2], kg: 0.001 },
      sheet_a: { of: 'plastic', size: [60, 40, 0.1], kg: 0.05 },
      sheet_b: { of: 'plastic', size: [60, 40, 0.1], kg: 0.05 },
      almanac: { of: 'paper', size: [20, 13, 3], kg: 0.4 },
      weather_book: { of: 'paper', size: [24, 18, 1.5], kg: 0.35 },
      jonas_button: { of: 'brass', size: [2.2, 2.2, 0.4], kg: 0.008 },
      tower_key: { of: 'iron', size: [9, 3, 0.6], kg: 0.06 },
      wool_scrap: { of: 'wool', size: [3, 2, 0.2], kg: 0.001 },
      ansel_hat: { of: 'wool', size: [30, 28, 12], kg: 0.15 },
      hat_note: { of: 'paper', size: [8, 5, 0.1], kg: 0.002 },
      spectacles: { of: 'steel', size: [13, 4, 3], kg: 0.02 },
      page_top: { of: 'paper', size: [20, 14, 0.1], kg: 0.003 },
      page_bottom: { of: 'paper', size: [20, 14, 0.1], kg: 0.004 },
      page61: { of: 'paper', size: [20, 28, 0.1], kg: 0.006 },
      windkey: { of: 'brass', size: [14, 8, 2], kg: 0.25 },
      oilcan: { of: 'tin', size: [10, 8, 18], kg: 0.3 },
      mayor_key: { of: 'brass', size: [12, 4, 0.8], kg: 0.1 },
      pell_key: { of: 'iron', size: [11, 4, 0.8], kg: 0.09 },
      grey_glove: { of: 'wool', size: [24, 11, 1], kg: 0.04 },
      lantern_ida: { of: 'tin', size: [14, 14, 28], kg: 0.8 },
      slip: { of: 'paper', size: [10, 4, 0.1], kg: 0.001 },
      tin: { of: 'tin', size: [18, 12, 8], kg: 0.5 },
      index: { of: 'paper', size: [30, 22, 5], kg: 1.4 },
      bottle: { of: 'glass', size: [8, 8, 28], kg: 0.6 },
      balloon_note: { of: 'card', size: [7, 4, 0.1], kg: 0.002 }
    },
    features: {
      milestone_rings: { of: 'stone', size: [50, 30, 110], kg: 9999 },
      birches: { of: 'wood', size: [2000, 2000, 1500], kg: 9999 },
      ferry_bell: { of: 'brass', size: [15, 15, 18], kg: 3 },
      ferry: { of: 'wood', size: [250, 400, 40], kg: 9999 },
      stones: { of: 'stone', size: [60, 60, 20], kg: 9999 },
      west_stone: { of: 'granite', size: [120, 80, 300], kg: 9999 },
      east_stone: { of: 'granite', size: [120, 80, 300], kg: 9999 },
      iron_gate: { of: 'iron', size: [150, 5, 200], kg: 9999 },
      well: { of: 'stone', size: [150, 150, 300], kg: 9999 },
      crank: { of: 'iron', size: [40, 5, 5], kg: 9999 },
      bucket: { of: 'wood', size: [30, 30, 35], kg: 9999 },
      tower_clock_far: { of: 'stone', size: [600, 600, 3000], kg: 9999 },
      wish_jars: { of: 'glass', size: [20, 20, 30], kg: 9999 },
      plaques: { of: 'brass', size: [20, 1, 12], kg: 9999 },
      vote_slate: { of: 'slate', size: [60, 2, 45], kg: 9999 },
      promise_ledger: { of: 'paper', size: [35, 25, 6], kg: 9999 },
      curfew_note: { of: 'paper', size: [15, 10, 0.1], kg: 9999 },
      beds: { of: 'wood', size: [90, 190, 60], kg: 9999 },
      glove_wall: { of: 'wool', size: [500, 10, 250], kg: 9999 },
      glove_ledger: { of: 'paper', size: [35, 25, 5], kg: 9999 },
      coat_stand_g: { of: 'wood', size: [50, 50, 180], kg: 9999 },
      cord_glove: { of: 'cotton', size: [1, 1, 100], kg: 9999 },
      earring_boards: { of: 'velvet', size: [400, 5, 150], kg: 9999 },
      coat_stand_e: { of: 'wood', size: [50, 50, 180], kg: 9999 },
      cord_earring: { of: 'cotton', size: [1, 1, 100], kg: 9999 },
      trunk: { of: 'wood', size: [90, 50, 55], kg: 9999 },
      found_things: { of: 'paper', size: [300, 100, 80], kg: 9999 },
      blackboard: { of: 'slate', size: [80, 3, 60], kg: 9999 },
      ansel_bench: { of: 'wood', size: [180, 50, 45], kg: 9999 },
      loft_desk: { of: 'oak', size: [120, 60, 75], kg: 9999 },
      teapot: { of: 'ceramic', size: [20, 15, 18], kg: 9999 },
      maps: { of: 'paper', size: [600, 1, 250], kg: 9999 },
      light_table: { of: 'glass', size: [120, 90, 90], kg: 9999 },
      coat_rail: { of: 'wood', size: [200, 50, 170], kg: 9999 },
      button_jars: { of: 'glass', size: [200, 30, 100], kg: 9999 },
      keys_wall: { of: 'iron', size: [600, 10, 250], kg: 9999 },
      found_case: { of: 'glass', size: [40, 30, 20], kg: 9999 },
      puzzle_box: { of: 'wood', size: [20, 12, 8], kg: 9999 },
      chimes: { of: 'brass', size: [100, 10, 60], kg: 9999 },
      village_puzzle: { of: 'card', size: [70, 50, 0.3], kg: 9999 },
      chalk_marks: { of: 'dust', size: [300, 100, 0.1], kg: 9999 },
      sluice_wheel: { of: 'iron', size: [90, 10, 90], kg: 9999 },
      old_balloon: { of: 'rubber', size: [30, 30, 30], kg: 9999 },
      weir_bars: { of: 'iron', size: [1000, 20, 150], kg: 9999 },
      bottle_racks: { of: 'wood', size: [800, 40, 150], kg: 9999 },
      cork_stone: { of: 'stone', size: [60, 60, 50], kg: 9999 },
      clamped_bottle: { of: 'glass', size: [8, 8, 28], kg: 9999 },
      demo_bottle: { of: 'glass', size: [8, 8, 28], kg: 9999 },
      lampposts: { of: 'iron', size: [30, 30, 350], kg: 9999 },
      rounds_ledger: { of: 'paper', size: [30, 20, 4], kg: 9999 },
      workbench: { of: 'wood', size: [200, 70, 90], kg: 9999 },
      ansel_body: { of: 'cloth', size: [50, 180, 30], kg: 9999 },
      tower_lamp: { of: 'tin', size: [20, 20, 40], kg: 9999 },
      tower_door: { of: 'oak', size: [80, 8, 170], kg: 9999 },
      footprints: { of: 'dust', size: [100, 300, 0.1], kg: 9999 },
      clock_face: { of: 'glass', size: [400, 10, 400], kg: 9999 },
      case_door: { of: 'oak', size: [60, 40, 250], kg: 9999 },
      clock_beam: { of: 'oak', size: [500, 30, 30], kg: 9999 },
      cot: { of: 'wood', size: [80, 190, 50], kg: 9999 },
      great_rope: { of: 'rope', size: [4, 4, 800], kg: 9999 },
      small_rope: { of: 'rope', size: [3, 3, 800], kg: 9999 },
      rail: { of: 'wood', size: [300, 10, 100], kg: 9999 },
      scrap_snag: { of: 'wool', size: [3, 2, 0.2], kg: 9999 },
      bells: { of: 'bronze', size: [150, 150, 150], kg: 9999 },
      left_keyhole: { of: 'brass', size: [8, 2, 12], kg: 9999 },
      right_keyhole: { of: 'iron', size: [6, 2, 10], kg: 9999 },
      catalog: { of: 'brass', size: [60, 1, 40], kg: 9999 },
      lectern: { of: 'oak', size: [60, 50, 120], kg: 9999 },
      arrivals_book: { of: 'paper', size: [45, 35, 12], kg: 9999 },
      glass_bells: { of: 'glass', size: [30, 30, 40], kg: 9999 },
      apple_trees: { of: 'wood', size: [2000, 2000, 500], kg: 9999 },
      south_names: { of: 'oak', size: [200, 10, 200], kg: 9999 },
      hollow: { of: 'oak', size: [40, 40, 50], kg: 9999 },
      oak_trunk: { of: 'oak', size: [200, 200, 1500], kg: 9999 },
      north_names: { of: 'oak', size: [200, 10, 200], kg: 9999 },
      east_post: { of: 'wood', size: [15, 15, 220], kg: 9999 },
      west_post: { of: 'wood', size: [15, 15, 220], kg: 9999 },
      hat_line: { of: 'rope', size: [1000, 1, 1], kg: 9999 },
      telescope: { of: 'brass', size: [10, 100, 10], kg: 9999 },
      balloons: { of: 'rubber', size: [300, 300, 200], kg: 9999 }
    },
    // what anyone here can be asked about (keepers-world.js: loreOf)
    lore: {
      ambry: {
        nouns: 'ambry, the village, village, this village, this place, ambry village',
        say: '@{who}: Ambry is where forgotten things come to be kept. Every one of us came through the gate with something small, and stayed to look after it.',
        by: {
          beatrix: '@beatrix: Ambry looks after what the world forgets. It always has, and while I’m Mayor it always will.',
          ansel: '@ansel: Ambry is a library of everything the world stopped reading. I’ve been checking the catalog. I think there may be a misfiling.',
          ida: [
            { if: 'confessed', say: '@ida: I used to think Ambry was only for the forgotten. It’s for the lost, too. That’s a different thing.' },
            '@ida: Ambry is where things come when nobody’s looking for them. It’s quiet. It’s safe. I’d like it to stay that way.'
          ],
          odile: '@odile: One river, one tower, sixty-odd keepers, and no coordinates whatsoever. At the new moon, I give it some.',
          wren: '@wren: It’s home. I don’t remember anywhere before it, so it must be.',
          jonas: '@jonas: Ambry’s a round of lamps, to me. Same lamps, same order, every night. I’d keep it that way, map or no map.',
          bram: '@bram: A splendid village. Ask me again tomorrow, and I’ll tell you how it was today.',
          pell: '@pell: Ambry’s where lost things end up. So you can’t lose anything here, not properly. Fitz keeps trying.',
          otto: '@otto: From up here, Ambry fits in your palm, with the fog cupped round it. Best view in the world. The only one, really.',
          hester: '@hester: Ambry is a picture with one piece missing: anybody outside who knows it’s here. You two might be that piece.',
          silas: '@silas: Ambry’s where the river slows down. Everything that floats stops here a while. People too.',
          nell: '@nell: Ambry is a drawer of spare buttons, dear. Every one of us belongs to something. We’re just not sewn on.',
          lark: '@lark: A village of names nobody outside says anymore. So I carve them, and the trees keep saying them.',
          clementine: '@clementine: Ambry, love, is where the world’s wishes come to rest. Not granted, mind. Just listened to.',
          tamsin: '@tamsin: Ambry’s a tune the world forgot halfway through. I like to think we’re the second half.'
        }
      },
      hush: {
        nouns: 'hush, the hush',
        say: '@{who}: The Hush is the fog that keeps the world from remembering us. Some nights it comes right into the lanes, and Ambry forgets itself till morning.',
        by: {
          beatrix: '@beatrix: The Hush has kept the world from finding us for two hundred years, dear. On a thick night it gets into the lanes, and visitors have no feel for it.',
          odile: '@odile: The Hush is why every map of this county has a hole in it. It moves, and you can’t survey a thing that moves. So I don’t walk in it.',
          hester: '@hester: Two hundred years ago the Hush came down, and Ambry went missing from the world’s picture. We’re the piece that went under the sofa.',
          lark: '@lark: The Hush is the fog that made the world forget us. Bark doesn’t forget, though. The oldest names in the orchard are from before it came.',
          wren: '@wren: The Hush is the thick fog. It isn’t weather. I checked. It never rains, and it doesn’t come from anywhere.'
        }
      },
      two_door: {
        nouns: 'two-door house, two door house, two-door, two doors, idas house, margits house, sisters house',
        say: '@{who}: The tall gray house on the west side of the square. Ida keeps gloves behind one door, Margit keeps earrings behind the other, and they share nothing but the roof.',
        by: {
          ida: '@ida: Half of it is mine. The other half is my sister’s. We each keep to our own door.',
          wren: '@wren: That’s home. I live on Ida’s side. Aunt Margit’s side smells of metal polish.',
          otto: [
            { if: 'clue:otto_lanterns', say: '@otto: Ida’s half and Margit’s half, under one roof. The lantern came from that side of the square. Which door, I couldn’t say from up here.' },
            '@otto: The narrow gray house on the west side of the square. From up here it looks like a book left open, face down.'
          ]
        }
      },
      keeping_house: {
        nouns: 'keeping house, the keeping house, keeping house steps, firsts, the firsts, arrivals',
        say: '@{who}: The Keeping House, behind the clock tower. It holds the firsts of Ambry, and the Book of Arrivals, and it takes two keys to open.',
        by: {
          beatrix: '@beatrix: The Keeping House holds our firsts, and the Book of Arrivals. It takes two keys, mine and one other, and it is not opened lightly.',
          pell: '@pell: Two locks, an arm’s span apart. The Mayor keeps the left key. The right one’s mine, under glass, and very proud of itself.'
        }
      },
      index: {
        nouns: 'index, the index, ansels index',
        say: '@{who}: Ansel’s Index? A fat ledger with tabs down the side. He wrote in it everywhere, and showed it to nobody.',
        by: {
          beatrix: '@beatrix: Ansel’s Index. Years of work, and I promised him once I would never read a word of it. I never have.',
          ansel: '@ansel: My Index. It isn’t finished, and it isn’t mine to show. Not yet.'
        }
      },
      weather_steps: {
        nouns: 'weather steps, the weather steps, steps, river steps',
        say: '@{who}: The Weather Steps go down to the river, past the bandstand. Wren sits there every day, waiting for the rain.',
        by: {
          ida: '@ida: The steps down to the river. That’s where I found her, asleep in the rain. She still goes there every day, to wait for it.',
          wren: '@wren: My steps. The top one’s my log, so don’t sit on it. The ones by the river are for thinking.'
        }
      },
      our_wren: {
        nouns: 'our wren, still looking, we are still looking',
        say: '@{who}: “Our Wren”? Nobody here talks about her like that. Ida found her, and Ida keeps her.',
        by: {
          wren: [
            { if: 'showed:wren:page61|confessed', say: '@wren: Our Wren. They put it in the paper every autumn, for nine years. I keep saying it over, to see if it fits.' },
            '@wren: Our Wren? Nobody calls me that. Ida says “love,” and everyone else just says Wren.'
          ]
        }
      },
      admiral: {
        nouns: 'admiral, the admiral, wagtail, the wagtail',
        say: '@{who}: The Admiral? That’s Wren’s wagtail, down on the Weather Steps. She says it has never once been wrong about rain.',
        by: {
          wren: '@wren: He walks the bottom step like he’s inspecting a ship. When he hides under the bandstand, rain’s coming. He’s never been wrong.'
        }
      },
      midwinter: {
        nouns: 'midwinter, midwinter day, midwinter night, solstice, longest night',
        say: '@{who}: Midwinter is the longest night. Jonas keeps every lamp in Ambry lit till morning, and the whole village comes out to see the light come back.',
        by: {
          jonas: '@jonas: Longest night of the year. Every lamp burns till dawn. Margit gives me a coin to wish on, and I give it back in spring, unwished.'
        }
      },
      tom: {
        nouns: 'tom, tom 4 anna, tom four anna, tom and anna, anna',
        say: '@{who}: Tom of “TOM 4 ANNA”? Nobody here ever met him. His name grew in on one of Lark’s apple trees, the way names do.',
        by: {
          lark: '@lark: Somebody, somewhere, carved TOM 4 ANNA, and the bark here grew it in. Whether Anna said yes, nobody knows. I check every morning.',
          ansel: '@ansel: Tom? There’s a letter on my tables: “Dear Tom, I should have said yes.” Found in a road atlas. I’ve always wondered if it’s the same Tom.'
        }
      },
      old_oak: {
        nouns: 'old oak, the old oak, oak, oak tree, where the names grow',
        say: '@{who}: The Old Oak, past the orchard. “Where the names grow,” we call it. Most of us are carved on it somewhere.',
        by: {
          lark: '@lark: The Old Oak is where the names grow. It’s older than Ambry, and it has its own weather. I read both sides every morning, sunny and shady.'
        }
      },
      bookbarn: {
        nouns: 'bookbarn, the bookbarn, book barn, barn, booksellers row',
        say: '@{who}: Ansel’s barn, at the top of Booksellers’ Row. Books to the rafters, and everything ever found in them laid out on the tables.',
        by: {
          ansel: '@ansel: Home. Every book in it was given away by somebody, and nearly every one had something left inside.',
          lark: '@lark: Ansel’s barn. Every book in there gave something up, and he labeled all of it. Same work as mine, really, only indoors.'
        }
      },
      gate_lane: {
        nouns: 'gate lane',
        say: '@{who}: Gate Lane runs from the gate up to the square. Everyone in Ambry walked up it once, for the first time.',
        by: {
          clementine: '@clementine: Gate Lane runs from the gate up to my square, love. Every one of us walked up it once, with something small in our hands.'
        }
      }
    },
    // capitalized, but not names: the first word of a year said aloud
    notNames: 'Nineteen',
    eggs: [
      { say: ['check my phone', 'check phone', 'use my phone', 'call my editor', 'phone the paper', 'phone the office', 'call the office'], text: 'You reach for a telephone out of habit. Whoever you meant to ring, there is no line from Ambry to them, and never has been. Whatever this story turns out to be, you will have to carry it out of here by hand.' },
      { say: ['file the story', 'file my story', 'send the story', 'meet the deadline'], text: 'You start a first line in your head. It comes out as “Village does not exist; locals friendly.” Not yet. Nothing goes out of Ambry until two of you sign for it.' },
      { say: ['take a photo', 'take a picture', 'take a photograph', 'photograph the village'], text: 'You frame the shot and press. The picture comes out beautifully sharp and shows a perfectly good field with nothing in it.' },
      { say: ['wait for the bus', 'catch the bus', 'call a taxi', 'hail a taxi', 'flag down the bus'], text: 'You wait. No bus comes. No bus has come since the one that brought you, and you are fairly sure that one isn’t coming back either. Somewhere, very faintly, a wagtail laughs.' },
      { say: ['go home', 'leave ambry', 'leave the village', 'quit the story'], text: 'You think about it, honestly. Then you think about the editor’s face, and about how you’d explain the milestone. You stay.' },
      { say: ['forget', 'forget everything', 'forget it', 'forget about it'], text: 'You try. It is harder than it looks, here; things in Ambry have a way of being kept. Somewhere a keeper you haven’t met yet puts the thought you were trying to lose in a jar and labels it.' },
      { say: ['am i dreaming', 'pinch me', 'pinch myself'], text: 'You pinch yourself. It hurts in a perfectly ordinary way. The village goes on not being on any map.' },
      { say: ['is anybody there', 'is anyone there', 'hello ambry', 'hello village'], text: 'Your voice goes out and comes back with a little more in it than you sent, as if Ambry had added a word of its own and then thought better of telling you what.' },
      { say: ['lose something', 'lose my way', 'get lost', 'lose myself'], text: 'You try to get lost, on purpose. It turns out you can’t. Everything that is lost already ends up in Ambry, and you are already here.' },
      { say: ['drop a glove', 'lose a glove', 'lose my glove'], text: 'You pull off a glove and let it fall. It lies there looking abandoned. You pick it up again quickly, before it can arrive anywhere at first light.' },
      { say: ['lose a button', 'pull off a button', 'pull a button off'], text: 'You twist at a button until the thread creaks, and then stop. Nell would know, and Nell would look at you over her spectacles.' },
      { say: ['let go of a balloon', 'let a balloon go'], text: 'You open your hand on nothing. Up on Windy Hill, out of habit, Otto looks up.' },
      { say: ['curtsy', 'bow', 'bow to the village', 'tip my hat'], text: 'You bow to Ambry in general. A curtain moves in a window across the way, and somebody behind it bows back.' },
      { say: ['skip a stone', 'skip stones', 'throw a stone in the river', 'make a splash'], text: 'You hunt for a flat stone and find you have no wish at all to throw anything into this river. Things that go downstream from Ambry don’t come back, they say. You put the stone down gently.' },
      { say: ['sing', 'sing a song', 'hum', 'hum a tune'], text: 'You start a song you have known all your life and find, halfway through the second line, that you have no idea how it goes on. Somewhere across the village, Tamsin stops whistling to listen.' },
      { say: ['draw a map', 'draw ambry', 'sketch a map', 'make a map'], text: 'You sketch the square, the tower, the river, in the back of your notebook. When you look again, the middle of the page is clean, as if your pencil had lifted there and forgotten to come back down.' },
      { say: ['count the keepers', 'how many keepers', 'count everyone'], text: 'You count on your fingers: gloves, earrings, wishes, hats, keys, buttons, tunes, balloons. You run out of fingers before you run out of keepers.' },
      { say: ['knock on wood', 'touch wood'], text: 'You knock on the nearest wood. In Ambry it knocks back, once, politely, and you decide not to do that again.' },
      { say: ['what is the hush', 'what is a hush', 'explain the hush'], text: 'You say the word out loud and it goes quiet on the way out of your mouth, like a door being closed softly in the next room. It is the sort of question you ask a person here, not the air.' },
      { say: ['set my watch', 'synchronize watches'], text: 'You set your watch by the tower. Then you remember the tower is a day behind, and set it back. Then you give up and let it do as it likes. Bram would approve.' },
      { say: ['write my name on a tree', 'carve my initials', 'carve my initials on a tree'], text: 'You look for a bare patch of bark, and find a carving there already, very small: a pair of reporters’ notebooks, nose to nose. Lark gets about.' },
      { say: ['shout', 'shout for help', 'scream', 'yell'], text: 'You shout. The fog takes it gently, folds it up and puts it somewhere safe. Nobody comes; nobody needed to. You feel a little foolish, and a little better.' }
    ]
  };
  root.__KeepersWorlds = root.__KeepersWorlds || {};
  root.__KeepersWorlds.ambry = W;
  if (typeof module !== 'undefined' && module.exports) module.exports = W;
})(typeof window !== 'undefined' ? window : globalThis);
