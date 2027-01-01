/* The world of "The Linden Bridge" (keepers-story-linden.js): what is in its rooms, and who its people are. */
(function (root) {
  'use strict';
  var W = {
    implicit: false,

    // Velde, January 1966. Snow the first night; a hard frost by the time the Aurora is reached;
    // snow again at two in the morning; a gray day; stars over the dome; tin-colored first light.
    weather: [
      { is: 'frost', if: 'ch>=5', note: 'A hard white frost on everything, and the sky in the east going from black to the color of tin.', temp: 'freezing' },
      { is: 'frost', if: 'ch=4', note: 'The cloud has gone. Stars, sharp and many, over a city that is very quiet.', temp: 'freezing' },
      { is: 'overcast', if: 'ch=3', note: 'A gray lid over Velde, low enough to touch the cathedral. Nothing falls from it; it only presses.', temp: 'freezing' },
      { is: 'snow', if: 'ch=2', note: 'Snow again, blowing in off the river in fine dry handfuls.', temp: 'freezing' },
      { is: 'frost', if: 'ch=1', note: 'The snow has stopped. The wind comes straight off the frozen river.', temp: 'freezing' },
      { is: 'snow', temp: 'freezing' }
    ],

    rooms: {
      // ================================================ THE WAY IN
      platform: {
        terrain: 'station',
        listen: 'the train sighing and ticking as it cools, and snow hissing in through the broken pane',
        smell: 'coal smoke, hot oil and cold glass',
        things: {
          night_train: { name: 'night train', also: 'train, carriages, carriage, locomotive, engine', cls: 'Fixture', of: 'steel', size: [300, 9000, 420], kg: 200000, desc: 'The night train from the north, eleven carriages of frost and sleeping blinds. Its engine breathes out long sighs of steam, like someone settling into a chair they do not mean to leave.', sound: 'The train ticks and sighs as it cools, a great iron animal getting comfortable.', fixedText: 'The train is going nowhere tonight, and certainly not with you carrying it.', verbs: { climb: 'You put a foot on the step and think better of it. The train is going nowhere, and you have somewhere to be.', kick: 'You kick a wheel. Two hundred tons of rolling stock fail to notice.' } },
          baggage_cart: { name: 'baggage cart', also: 'cart, trolley, barrow', cls: 'Furniture', of: 'iron', size: [90, 180, 70], kg: 60, desc: 'A long iron baggage cart with wooden slats and one wheel that has given up being round. Nobody’s bags on it tonight; only the porter.', feel: 'cold iron slats, worn smooth by a thousand trunks', under: { text: 'You crouch and look under the cart. In the grit between the wheels, a coin, lost by somebody in a hurry.', reveals: 'lost_coin', again: 'Grit, and a cigarette end. Nothing else.' }, verbs: { push: 'The cart rolls an inch and the porter on it says something tender in his sleep. You leave it.', pull: 'The bad wheel squeals. The porter does not wake.' } },
          lost_coin: { name: 'lost coin', also: 'coin, money', is: 'coin', hidden: true, desc: 'A small copper coin of Velde West, with a linden leaf on one side and a number on the other.', fine: 'the linden leaf, worn almost flat, and a date from before the bridge closed' },
          sleeping_porter: { name: 'sleeping porter', also: 'porter', cls: 'Fixture', of: 'flesh', size: [50, 170, 40], kg: 75, desc: 'A porter in a brass-buttoned coat, asleep on his own cart with his hands folded on his chest and his cap tipped down. There is nothing to carry, and he has decided to wait for it in comfort.', smell: 'wet wool and peppermints', sound: 'He snores, gently and with great regularity.', fixedText: 'You are not going to carry the porter. It would upend the whole order of things.', verbs: { wake: 'You touch his shoulder. He opens one eye, sees no luggage, and closes it again.', kick: 'No. He has done nothing to deserve it, which is rather the point of him.', push: 'He rocks, and settles, and goes on sleeping.' } },
          glass_roof: { name: 'glass roof', cls: 'Fixture', of: 'glass', size: [3000, 9000, 20], kg: 40000, desc: 'The great glass roof of Velde West, iron ribs and a thousand panes gone gray with smoke. Snow lies on top of it in a dim white quilt, so that the whole station is lit from above like the inside of a lampshade.', fixedText: 'It is thirty feet up and the size of a field.' },
          broken_pane: { name: 'broken pane', also: 'pane, hole', is: 'window', desc: 'One pane of the roof is out, high above the platform. Through the hole the snow comes down in a slow, straight column, as if poured.', view: 'Through the hole in the roof: snow, coming down out of the dark, and lit for a moment as it passes the lamps.', opens: 'It is thirty feet up, and already as open as a pane can be.' },
          snow_line: { name: 'line of snow', also: 'snow, white line', cls: 'Substance', of: 'snow', size: [40, 3000, 2], kg: 0, desc: 'A thin, perfectly straight line of snow down the middle of the platform, where it has fallen through the broken pane. Not one footprint in it. You find you would rather walk around it than spoil it.', verbs: { kick: 'You scuff the end of the line. Now there is one footprint in it, and it is yours.' } },
          platform_bench: { name: 'platform bench', also: 'bench, settle', is: 'bench', desc: 'An iron-legged bench with VELDE WEST cast into its back, for passengers who came early. None did.', under: 'Under the bench: a drift of soot and a single pigeon feather.' },
          hand_lantern: { name: 'railway lantern', also: 'lantern, hand lantern', is: 'lantern', lit: true, desc: 'A railwayman’s hand lantern, red glass on one side and clear on the other, hung on a hook at the end of the platform and burning low. Somebody will want it back in the morning.', smell: 'paraffin and hot tin' },
          milk_churns: { name: 'milk churns', also: 'churns, churn', cls: 'Container', of: 'tin', size: [35, 35, 70], kg: 12, many: true, holds: 30, lid: true, desc: 'Three empty milk churns waiting to go north again, their lids chained on. Somebody has written CARE in chalk on one of them, which seems excessive for an empty churn.', sound: 'You rap one. It booms, emptily, all the way down.' }
        }
      },

      concourse: {
        terrain: 'station',
        listen: 'the departures board clicking through its names, and the wind leaning on the big doors',
        smell: 'cold stone, coal smoke and the brass polish on the lockers',
        things: {
          station_clock: { name: 'station clock', also: 'clock, clock face', is: 'clock', stopped: 'twenty past eleven', size: [120, 30, 120], kg: 80, take: false, fixedText: 'It is bolted high on the wall, and stopped besides.', desc: 'A great white clock face high on the wall, its hands stopped at twenty past eleven. Nobody has seen fit to start it. In Velde, perhaps, nobody is in a hurry to know what time it is.', verbs: { wind: 'It is twenty feet up and has no key you can see. It goes on saying twenty past eleven, with conviction.' } },
          big_doors: { name: 'big doors', also: 'doors, station doors, east doors', is: 'door', size: [300, 10, 400], kg: 400, desc: 'A pair of tall doors with brass push plates, giving onto Station Square. Every time the wind leans on them they bow inward a little and let in a breath of snow.', sound: 'Through the doors: wind, and the square beyond it, empty.' },
          ticket_window: { name: 'ticket window', also: 'ticket office, booking office, grille, shutter', cls: 'Fixture', of: 'oak', size: [150, 40, 220], kg: 300, desc: 'A booking office of carved oak with a brass grille, its wooden shutter pulled down and locked. A card behind the glass says CLOSED in three languages, two of which nobody in Velde West has used officially for twenty years.', verbs: { knock: 'You rap on the shutter. Inside, nothing stirs; the clerk went home at a quarter past eleven, by the look of the clock.' } },
          news_kiosk: { name: 'newspaper kiosk', also: 'kiosk, stand', cls: 'Fixture', of: 'wood', size: [150, 100, 220], kg: 200, desc: 'A green wooden kiosk with its shutters down, plastered with old posters for a circus that came in the autumn. A tin tray for coins is chained to the counter.', found: { text: 'You run a hand along the kiosk’s ledge behind the coin tray, where things slide. Your fingers find a bar of chocolate somebody set down and forgot.', reveals: 'chocolate', again: 'Nothing else behind the coin tray.' } },
          chocolate: { portions: 8, emptyDesc: 'A red paper wrapper printed with a squirrel, folded flat. The squirrel looks a little let down.', name: 'bar of chocolate', also: 'chocolate, chocolate bar', cls: 'Food', of: 'sugar', size: [15, 7, 1], kg: 0.1, hidden: true, tags: 'food sweet chocolate', desc: 'A bar of dark chocolate in a red paper wrapper printed with a squirrel. The wrapper is from the far bank, and the chocolate is as hard as a roof slate.', taste: 'dark and bitter, then sweet, and cold as the station', verbs: { eat: 'You break off a square and let it soften on your tongue. Dark and bitter, then sweet. You fold the wrapper back over the rest, with some effort of will.' } },
          waiting_bench: { name: 'long bench', also: 'bench, seat', is: 'bench', size: [400, 50, 45], kg: 80, desc: 'A long oak bench polished by forty years of waiting. Initials are carved into the arm: two pairs, inside a heart that has been very carefully not finished.' },
          posters: { name: 'circus posters', also: 'posters, poster, circus', cls: 'Readable', of: 'paper', size: [60, 1, 90], kg: 0.1, many: true, take: false, fixedText: 'They are pasted on, and the paste has frozen.', desc: 'Posters for a circus that wintered here last year: a lion, a girl on a horse, a man balancing a tram on his chin. The lion has been given a mustache by a later hand.', text: 'CIRCUS ARIEL — TWELVE NIGHTS ONLY — THE STRONGEST MAN IN THE EAST — CHILDREN HALF PRICE.' },
          lost_property: { name: 'lost property shelf', also: 'shelf, lost property', cls: 'Container', of: 'wood', size: [120, 30, 40], kg: 15, holds: 60, take: false, fixedText: 'It is screwed to the wall behind its little rail.', desc: 'A shelf behind a little wooden rail marked LOST PROPERTY: [[umbrella|one umbrella, ]]one galosh, a birdcage with no bird.', found: 'You look through the lost property: [[umbrella|the umbrella, ]]the galosh, the empty birdcage. Nobody’s name on any of them.' },
          painted_line: { name: 'painted line', also: 'line, white line', cls: 'Fixture', of: 'paint', size: [2000, 10, 1], kg: 0, desc: 'A white line painted across the stone at the head of the platforms, with WAIT HERE stenciled along it every few yards. Nobody is waiting; the line goes on saying so.' },
          umbrella: { name: 'black umbrella', also: 'umbrella', is: 'umbrella', desc: 'A man’s black umbrella with a horn handle, from the lost property shelf. One rib is broken, so that it would keep the snow off exactly half of you.', in: 'lost_property' }
        }
      },

      station_square: {
        terrain: 'square',
        listen: 'the wind running down six streets at once, and once, far off, a tram bell',
        smell: 'coal smoke, snow and frozen horse trough',
        things: {
          tall_lamp: { name: 'tall lamp', also: 'lamp, lamppost, lamp post, street lamp, lantern', is: 'lamp', lit: true, size: [40, 40, 600], kg: 300, take: false, fixedText: 'It is planted in the square like a tree, and taller than most.', desc: 'One tall iron lamp in the middle of the square, with a crown of snow on its lantern. It lights a circle of trampled snow and leaves the rest of Velde to fend for itself.', verbs: { climb: 'You get a boot on the base and a hand on the cold iron, and the iron wins.', kick: 'The lamp shivers, and drops its crown of snow neatly down your collar.' } },
          trampled_snow: { name: 'trampled snow', also: 'snow, footprints in the snow', cls: 'Substance', of: 'snow', size: [3000, 3000, 10], kg: 0, desc: 'The snow in the square has been walked into a gray crust by everybody who came off the evening trains, going six ways at once.' },
          station_doors: { name: 'station doors', also: 'doors, station, big doors, glass, station steps, steps', is: 'door', size: [300, 10, 400], kg: 400, desc: 'The big doors of Velde West, back the way you came, with the light of the concourse behind their glass.' },
          old_streets: { name: 'crooked ways', also: 'lane, lanes, alleys, roofs, chimneys, ways', cls: 'View', of: 'stone', size: [2000, 2000, 1500], kg: 1e9, near: true, desc: 'Six crooked ways run out of the square between tall houses, lanes and alleys and one stone stair, and every one of them looks as if it would lead somewhere else entirely by morning. Above them, roofs, chimneys, and more snow.', smell: 'coal smoke and cold' },
          horse_trough: { name: 'horse trough', also: 'trough', cls: 'Fixture', of: 'stone', size: [200, 60, 70], kg: 900, desc: 'A long stone horse trough from the days of cabs, frozen solid. The ice in it is green and holds two leaves and a tram ticket like flies in amber.', under: { text: 'You kneel and look along the gap under the lip of the trough. A brass button, green with damp, the kind that come off porters’ coats.', reveals: 'brass_button', again: 'Only the gap, and the cold coming out of it.' }, fine: 'the tram ticket frozen in the ice: unpunched, and two years out of date' },
          brass_button: { name: 'brass button', also: 'button', cls: 'Prop', of: 'brass', size: [2, 2, 0.5], kg: 0.005, hidden: true, tags: 'keepsake', desc: 'A brass coat button stamped with a little winged wheel: the railway’s.', fine: 'a winged wheel, and the maker’s name round the rim, too small to read even now' },
          pillar_box: { name: 'pillar box', also: 'post box, postbox, letter box', cls: 'Readable', of: 'iron', size: [45, 45, 150], kg: 250, take: false, fixedText: 'It is set in the paving and full of other people’s letters.', desc: 'A squat iron pillar box with a cap of snow. The slot has frozen shut at one end, so letters must go in sideways.', text: 'COLLECTIONS 7.00 · 12.00 · 17.00. NOT ACROSS THE RIVER.' },
          tram_bell: { name: 'tram bell', also: 'bell, tram, far tram', cls: 'View', of: 'bronze', size: [20, 20, 20], kg: 1e9, desc: 'Somewhere beyond the roofs a tram rings its bell once, and is quiet again. You could not say which street it came from.', sound: 'You wait for it. After a while, very far off, the tram bell again: one note, then the snow swallows it.' },
          pigeons: { is: 'bird', name: 'pigeons', also: 'pigeon, birds', many: true, desc: 'A row of pigeons along the station cornice, puffed up to twice their size against the cold and looking down at the square as if it owed them money.', sound: 'A soft, offended crooning from the cornice.', pet: 'They are up on the cornice, well out of reach, and would like to keep it that way.' }
        }
      },

      mill_street: {
        terrain: 'street',
        listen: 'snow sliding off a roof somewhere, and your own breath',
        smell: 'snow, chimney smoke and cold bark',
        dig: { text: 'You scrape away the snow at the foot of the yard wall, and the frozen earth under it, with more effort than it deserves. Something small and round comes up with the earth: a clay marble.', gives: 'marble', bare: 'Frozen earth and old snow. Nothing more down there.' },
        things: {
          lowest_branch: { name: 'lowest branch', also: 'branch, branches', cls: 'Fixture', of: 'wood', size: [20, 250, 20], kg: 60, desc: 'The linden’s lowest branch reaches out over the little yard at the height of a tall man’s hand, gray and folded and patient.', fixedText: 'It is still attached to the tree, and the tree is older than the street.', verbs: { shake: 'You shake the branch. Snow comes down on your head in a soft heap, and the white ribbon dances.', climb: 'You could, at a pinch. But somebody tied a ribbon there, and you would rather not disturb it.' } },
          leaning_houses: { name: 'leaning houses', also: 'houses, house, gables', cls: 'View', of: 'stone', size: [2000, 1000, 1500], kg: 1e9, near: true, desc: 'Old houses lean over Mill Street from both sides, gable to gable, as if they had something to tell each other and did not want the street to hear.' },
          little_yard: { name: 'little yard', also: 'yard, yard wall', cls: 'Fixture', of: 'stone', size: [600, 600, 120], kg: 9000, desc: 'A little yard behind a waist-high wall, with the linden in the middle of it and nothing else. The snow inside the wall is untrodden, except for one line of footprints to the tree and back.', fixedText: 'It is a yard. It stays where it is.' },
          linden_seeds: { name: 'linden seeds', also: 'seeds, seed, wings', cls: 'Prop', of: 'leaf', size: [6, 2, 1], kg: 0.002, many: true, tags: 'keepsake pretty', desc: 'A few of last summer’s linden seeds, each a little hard ball hung from a pale papery wing, lying on the snow where the wind has shaken them loose.', smell: 'dry leaf and, very faintly, honey', fine: 'fine veins in the papery wing, like the lines on a palm' },
          milk_bottle: { name: 'milk bottle', also: 'bottle', is: 'bottle', desc: 'An empty milk bottle on a doorstep, a twist of paper in its neck: an order for tomorrow. The milk has frozen in a white ring at the bottom.', text: 'One pint. And an egg if there is one.' },
          shutters: { name: 'green shutters', also: 'shutters, shutter', cls: 'Fixture', of: 'wood', size: [80, 4, 150], kg: 20, many: true, desc: 'Green shutters on every window down the street, all of them closed, the paint flaking to show older green beneath.', verbs: { knock: 'You knock on a shutter. From behind it, a dog barks once and is told to be quiet.' } },
          way_back: { name: 'way you came', also: 'way back, glass street, tanners steps, lantern lane, coopers row, lane, steps, row', cls: 'View', of: 'stone', size: [500, 5000, 1000], kg: 1e9, near: true, desc: 'Behind you, southwest, the way you came: Glass Street with its shuttered glassworks, the Tanners’ Steps between blind walls, Lantern Lane with its one lamp, Coopers’ Row with barrel hoops over the doors. From here it looks like one long crooked thought.' },
          doorsteps: { name: 'stone doorsteps', also: 'doorstep, doorsteps, step', cls: 'Fixture', of: 'stone', size: [100, 40, 20], kg: 200, many: true, desc: 'Worn stone doorsteps, each hollowed in the middle by two hundred years of the same feet. Somebody has swept theirs clear of snow and salted it.' },
          door_lantern: { name: 'door lantern', also: 'lantern, bracket', is: 'lantern', lit: false, take: false, size: [20, 20, 35], kg: 3, fixedText: 'It hangs from an iron bracket over a door, and the bracket is rusted solid.', desc: 'An iron lantern over one door, its glass cracked and its candle long gone. Somebody hung it there for a reason once.' },
          fanlight: { name: 'fanlight', also: 'glass, window over the door', is: 'window', desc: 'A half-moon of colored glass over one front door, red and green and yellow, the only color in the street.', view: 'Through the colored glass: a dark hall, a coat on a hook, and a bicycle that has not been out since autumn.' },
          marble: { name: 'clay marble', also: 'marble', cls: 'Prop', of: 'clay', size: [1.5, 1.5, 1.5], kg: 0.01, hidden: true, tags: 'toy keepsake', desc: 'A clay marble, painted blue once, lost by some child in some summer under the linden. The paint is nearly gone.' }
        }
      },

      airfield: {
        terrain: 'snowfield',
        listen: 'the wind coming across a great deal of flat country, and the engine ticking as it cools',
        smell: 'aviation fuel, hot oil and snow',
        things: {
          blue_lamps: { name: 'blue lamps', also: 'lamps, lamp, runway lamps, rows', cls: 'Light', of: 'glass', size: [20, 20, 40], kg: 8, many: true, lit: true, take: false, fixedText: 'They are staked into the ground along the strip, and the pilot will want them.', desc: 'Two rows of blue lamps on short stakes, marking the strip all the way out into the dark. Each wears a little hat of snow.' },
          tarpaulin: { name: 'tarpaulin', also: 'tarp, cover, engine, nose, propeller', cls: 'Fixture', of: 'canvas', size: [400, 300, 5], kg: 20, desc: 'A stiff gray tarpaulin roped down over the plane’s engine and nose for the night. The ropes are already furred with frost.', smell: 'tar, gasoline and frozen canvas', fixedText: 'It is roped down hard, and the two men who roped it would have something to say.', verbs: { pull: 'You tug at a corner. The ground crew look round, and you let go.' } },
          ground_crew: { name: 'two men', also: 'men, mechanics, crew, ground crew', cls: 'Fixture', of: 'flesh', size: [100, 60, 175], kg: 150, many: true, desc: 'Two men in leather caps and enormous gloves, roping the tarpaulin down and arguing in a friendly way about knots.', sound: 'They are arguing about knots: a bowline, a clove hitch, and somebody’s brother-in-law.', fixedText: 'They are busy, and there are two of them.', verbs: { wave: 'One of them lifts an enormous glove without looking up.', knock: 'Not a good idea.' } },
          packed_snow: { name: 'packed snow', also: 'strip, runway, snow', cls: 'Substance', of: 'snow', size: [3000, 50000, 10], kg: 0, desc: 'The strip is snow rolled flat and hard as a table, with the plane’s ski tracks running down the middle of it and stopping here.' },
          city_glow: { name: 'low glow', also: 'glow, city, lights', cls: 'View', of: 'light', size: [99999, 99999, 9999], kg: 0, desc: 'To the south, a low smudge of light on the underside of the cloud: Velde, keeping itself warm.', far: 'roofs, a dome, and a long black line where the river must be' },
          flat_country: { name: 'flat white country', also: 'country, fields, plain', cls: 'View', of: 'snow', size: [99999, 99999, 10], kg: 1e9, desc: 'Flat white country in every direction but south, all the way out to wherever the night ends. Not one light in it.' },
          field_gate: { name: 'field gate', also: 'gate, wire, fence', cls: 'View', of: 'iron', size: [500, 10, 300], kg: 1e9, near: true, desc: 'East, past the hut, the field gate: tall, wired, and chained. It is there to keep the country out of the airfield, or the other way round.' },
          spanners: { name: 'set of spanners', also: 'spanners, spanner, set, tools, tool roll', cls: 'Tool', of: 'steel', size: [30, 8, 5], kg: 1.2, many: true, forms: 'closed', desc: 'A canvas roll of spanners, open on an upturned crate, left there by the ground crew while they argue about knots. Every spanner is a different size and every one has a nickname scratched on it.', fine: 'the nicknames: BERTA, OLD MAN, LITTLE SISTER, and one that is not repeatable', sound: 'They clink together like a pocketful of keys.' },
          windsock: { name: 'windsock', also: 'sock, wind sock, pole', cls: 'Fixture', of: 'canvas', size: [40, 200, 600], kg: 25, desc: 'A striped windsock on a tall pole, stiff with frost, pointing south toward the city as if it, too, had orders.', verbs: { pull: 'It is ten feet out of reach and frozen into a point.' } },
          fuel_drums: { name: 'fuel drums', also: 'drums, drum, barrels, petrol', cls: 'Fixture', of: 'steel', size: [60, 60, 90], kg: 200, many: true, desc: 'Four steel fuel drums stood in a row on a pallet, with frost on their lids and a hand pump lying across them.', smell: 'petrol, sharp enough to make your eyes water', found: { text: 'Between the drums, wedged where somebody thought nobody would look, you find a hip flask.', reveals: 'hip_flask', again: 'Nothing else between the drums but frost.' } },
          hip_flask: { name: 'hip flask', also: 'flask, brandy', cls: 'Drink', of: 'spirits', size: [9, 3, 14], kg: 0.3, hidden: true, tags: 'drink', desc: 'A dented pewter hip flask with somebody’s initials worn off it. It sloshes: plum brandy, by the smell, about a third full.', smell: 'plums and fire', endless: true, drink: 'You take a mouthful of plum brandy. It goes down like a lit match and spreads out warm in your chest.', verbs: { eat: 'You take a mouthful of plum brandy. It goes down like a lit match and spreads out warm in your chest.' } }
        }
      },

      field_hut: {
        terrain: { like: 'cottage', floor: 'wood', walls: 'wood', over: 'wood', windows: true },
        listen: 'the stove ticking, the duty man breathing, and the wind feeling along the planks',
        smell: 'hot iron, coal and a damp greatcoat',
        things: {
          stove: { is: 'stove', desc: 'A black iron stove, red at the seams[[kettle|, with a kettle on top that gave up boiling some time ago]]. It is the warmest thing for a mile in any direction.', smell: 'coal, hot iron and singed wool' },
          kettle: { is: 'kettle', desc: 'A dented copper kettle on the stove, half full of water that is nearly hot. A tin mug hangs on a nail beside it.' },
          telephone: { is: 'telephone', size: [22, 16, 14], kg: 1.8, take: false, fixedText: 'It is screwed to the wall, wire and all.', desc: 'A black wall telephone with a crank on the side. Its wire runs up the wall and out through a hole stuffed with newspaper, and after that, by all appearances, nowhere.', on: 'You lift the earpiece and turn the crank. A long way off, a bell rings in an empty room, and keeps ringing.', verbs: { use: 'You lift the earpiece and turn the crank. A long way off, a bell rings in an empty room, and keeps ringing.' } },
          duty_log: { name: 'duty log', also: 'log, logbook, ledger', is: 'ledger', desc: 'A canvas-bound ledger on the shelf by the door: dates, times, aircraft, a signature for every one. The last line is the six o’clock mail, signed. Nothing since, though the night mail has plainly landed.', text: 'Jan. 19. 06.00 — mail outbound — all in order — signed. Then a long white page.', under: { text: 'You lift the log. Underneath, a stub of pencil, sharpened with a knife.', reveals: 'pencil_stub', again: 'Only the shelf, and the ring a mug has left on it.' } },
          pencil_stub: { name: 'stub of pencil', also: 'pencil, stub', is: 'pencil', hidden: true, desc: 'A pencil worn down to the length of a thumb, sharpened with a knife by someone with time on their hands.' },
          chair: { name: 'duty chair', also: 'chair', is: 'chair', take: false, fixedText: 'The duty man is in it, and means to remain so.', desc: 'A wooden office chair on squeaking casters, tipped back against the wall at an angle that should not be possible for a sleeping man.', verbs: { sit: 'The duty man is already in it, and has the stronger claim.' } },
          hut_window: { name: 'hut window', also: 'window', is: 'window', desc: 'A small square window, steamed at the corners.', view: 'Through the window: the field gate, tall and wired, with its chain and its little brass lock; and beyond it, the road, running east between banks of snow.' },
          newspaper: { is: 'newspaper', also: 'crossword', desc: 'Yesterday’s newspaper, folded to the crossword, on the duty man’s knee. The crossword has been filled in, after a fashion: every square, across and down, with the same letter, over and over, as though he got tired of the clues and decided to have his own way.', text: 'Mostly coal prices and a long piece about a new tractor. The crossword is a grid of one letter, repeated, in a firm hand.', take: false, fixedText: 'It is on the duty man’s knee, under his hand. You would wake him.' },
          road_east: { name: 'road east', also: 'road, road to the terminus', cls: 'View', of: 'gravel', size: [500, 5000, 1], kg: 1e9, desc: 'Past the gate, a road runs east between banks of plowed snow, toward a low tin roof and a glow that must be the tram.' },
          coal_scuttle: { fill: 'a lump or two of coal', name: 'coal scuttle', also: 'scuttle, coal', cls: 'Container', of: 'iron', size: [35, 40, 35], kg: 9, holds: 15, desc: 'A coal scuttle by the stove, nearly empty. Whoever fills it has not been by tonight.', smell: 'coal dust and damp' },
          wall_calendar: { name: 'wall calendar', also: 'calendar', is: 'calendar', take: false, fixedText: 'It is nailed up, and the duty man would miss it.', desc: 'A calendar from a tractor works, open at January 1966: a red tractor in a field of improbable wheat. The days have been crossed off up to yesterday.', text: 'JANUARY 1966. A RED TRACTOR FOR EVERY FIELD. Crossed off neatly up to the eighteenth.' },
          binoculars: { name: 'field glasses', also: 'binoculars, glasses', is: 'binoculars', desc: 'A pair of field glasses in a scuffed leather case, hanging on a nail by the window for watching the sky. The strap has been mended with string.' },
          satchel: { name: 'canvas satchel', also: 'satchel, bag', is: 'satchel', of: 'canvas', desc: 'A canvas satchel on a hook behind the door, with a strap long enough to wear across the body. It smells faintly of the duty man’s sandwiches, though the sandwiches are long gone.' }
        }
      },

      field_stop: {
        terrain: 'tracks',
        listen: 'the tram’s motor ticking, and the wind rattling the tin roof of the shelter',
        smell: 'hot electric dust, cold iron and snow',
        things: {
          rail_loop: { name: 'loop of rails', also: 'rails, rail, loop, tracks', cls: 'Fixture', of: 'iron', size: [2000, 2000, 10], kg: 9000, desc: 'The rails make a loop here under the snow, so that the tram can turn round and go back the way it came. They shine where the wheels have kept them clean.' },
          tin_shelter: { name: 'tin shelter', also: 'shelter, tin roof', cls: 'Fixture', of: 'tin', size: [400, 200, 250], kg: 300, desc: 'A shelter of corrugated tin on iron legs, open on the side facing the rails. A bench runs along the back of it, and the snow has drifted in to sit on it.', sound: 'The tin roof rattles in the wind like someone counting coins.', under: { text: 'You scrape the drift off the bench under the shelter. Frozen into the corner, a child’s red mitten.', reveals: 'red_mitten', again: 'Only snow on the bench now, and the shape of where the mitten was.' } },
          red_mitten: { name: 'red mitten', also: 'mitten, mittens, glove', is: 'gloves', of: 'wool', many: false, hidden: true, desc: 'A child’s red knitted mitten, frozen stiff, with a white star worked on the back. Somebody small is missing it.', tags: 'clothes keepsake' },
          waiting_tram: { name: 'waiting tram', also: 'tram, number four, no 4, carriage, door, tram door, lamps, tram lamps', cls: 'Fixture', of: 'steel', size: [240, 1100, 320], kg: 15000, desc: 'Tram No. 4, cream and red, its windows lit gold from inside and furred with frost. The driver is a shape at the front behind the glass, turning the pages of a newspaper.', sound: 'The motor ticks under the floor. Somewhere inside it a stove is going.', fixedText: 'It weighs as much as a house, and the driver would object.' },
          route_board: { name: 'route board', also: 'board, nose', cls: 'Readable', of: 'tin', size: [120, 2, 30], kg: 3, take: false, fixedText: 'It is bolted to the tram’s nose.', desc: 'A board on the tram’s nose, lettered in white on blue, with a big 4 at one end.', text: '4 — LINDEN SQUARE · MARKET HALL.' },
          night_sign: { name: 'enamel sign', also: 'sign, notice, line, night line', cls: 'Readable', of: 'iron', size: [40, 1, 30], kg: 1.5, take: false, fixedText: 'It is screwed to the shelter post.', desc: 'A blue enamel sign screwed to the shelter post, chipped at every corner. Beside it, on its chain, the ticket punch.', text: 'NIGHT LINE — PUNCH YOUR OWN.' },
          punch_chain: { name: 'brass chain', also: 'chain', cls: 'Fixture', of: 'brass', size: [2, 2, 60], kg: 0.4, desc: 'A brass chain, worn bright, that keeps the ticket punch from going home in somebody’s pocket.', fixedText: 'It is padlocked to the post. Velde trusts its passengers to punch their own tickets, but not with the punch.' },
          timetable: { name: 'timetable', also: 'times, timetable frame', cls: 'Readable', of: 'paper', size: [40, 3, 60], kg: 1, take: false, fixedText: 'It is in a glass frame bolted to the shelter.', desc: 'A printed timetable in a glass frame, the glass cracked across one corner.', text: 'LINE 4 · FIELD TERMINUS — LINDEN SQUARE — MARKET HALL. First car from Market Hall 05.00. Last car from the Field 23.40. Night service at the driver’s discretion.' },
          driver_newspaper: { name: 'driver’s newspaper', also: 'newspaper, paper', is: 'newspaper', take: false, fixedText: 'It is inside the tram, in the driver’s hands, and he is reading it.', desc: 'Through the frosted glass, the driver’s newspaper, held up at the dashboard light. The back page is football, a match from the far bank, reported with suspicious brevity.' },
          snowdrift: { name: 'snowdrift', also: 'drift, drifts', cls: 'Substance', of: 'snow', size: [300, 100, 80], kg: 0, desc: 'The wind has piled snow against the shelter in a long smooth drift, as neat as a made bed.', verbs: { kick: 'You kick the drift. It opens like flour and closes again behind your boot.' } }
        }
      },

      tram: {
        terrain: { like: 'carriage', floor: 'wood', walls: 'wood', over: 'wood' },
        owner: 'pavel',
        listen: 'the wheels grinding round the curves, the little stove ticking, and the bell when Pavel stamps on it',
        smell: 'hot dust off the stove, wet wool and brass polish',
        things: {
          benches: { name: 'wooden benches', also: 'benches, bench, seats, seat', is: 'bench', many: true, size: [180, 40, 45], kg: 30, take: false, fixedText: 'They are bolted to the floor.', desc: 'Slatted wooden benches down both sides, varnished brown and polished paler where a city has sat on them for thirty years.', under: { text: 'You look under the benches. Bus tickets, a hairpin, the dust of thirty winters — and a coin, rolled into the corner by the stove.', reveals: 'tram_coin', again: 'Tickets and dust. Nothing more under there.' } },
          tram_coin: { name: 'small coin', also: 'coin, money', is: 'coin', hidden: true, desc: 'A small coin, warm from lying near the stove. Exactly one tram fare, as it happens.' },
          brass_rails: { name: 'brass rails', also: 'rails, rail, handrail, poles, straps', cls: 'Fixture', of: 'brass', size: [5, 1000, 5], kg: 30, many: true, desc: 'Brass rails along the ceiling and down the poles, worn bright by a city’s hands. Leather straps hang from them and swing together on the corners like bells.' },
          frost_windows: { name: 'frosted windows', also: 'windows, window, frost, ferns, frost ferns', is: 'window', many: true, desc: 'Frost has grown ferns on every pane, so thick and fine that you could look at them all night.', view: 'You breathe a hole in the frost and look out: dark houses, lit windows, snow going past, and the tram’s own light swinging on the walls.', opens: 'The windows are frozen into their frames, which, tonight, is a kindness.' },
          tram_stove: { name: 'little stove', also: 'stove, hatbox stove', is: 'stove', size: [30, 25, 30], kg: 25, desc: 'A stove the size of a hatbox under the driver’s seat, ticking and glowing, with a guard round it to keep passengers’ coats from catching. Every passenger who gets on goes and stands near it first.', smell: 'hot iron and burnt dust' },
          driving_seat: { name: 'motorman’s seat', also: 'seat, high seat', cls: 'Seat', of: 'leather', size: [45, 45, 80], kg: 15, owner: 'pavel', take: false, fixedText: 'It is bolted down, and Pavel is in it.', desc: 'A high leather seat at the front, shaped by thirty-one years of one man. Pavel sits in it as if it had grown there.', verbs: { sit: 'Pavel is in it. Pavel is, you suspect, always in it.' } },
          controller: { name: 'controller', also: 'controls, lever, controller handle', cls: 'Fixture', of: 'brass', size: [30, 30, 100], kg: 40, owner: 'pavel', desc: 'A brass controller like a coffee grinder, with a handle Pavel turns notch by notch to make the tram go. The notches are worn into a smile.', verbs: { turn: 'Pavel’s hand arrives on top of yours before you have got it one notch round. He lifts yours off, without a word, and puts it back on your own side of the tram.', push: 'Pavel’s hand arrives on top of yours before you have got it one notch round. He lifts yours off, without a word, and puts it back on your own side of the tram.' } },
          foot_bell: { name: 'foot gong', also: 'gong, bell, tram bell', cls: 'Instrument', of: 'brass', size: [15, 15, 5], kg: 2, take: false, fixedText: 'It is set in the floor under Pavel’s boot.', desc: 'A brass gong set in the floor under the driver’s boot. Pavel rings it at corners and at people he does not approve of.', play: '[[pavel|You lean past Pavel and stamp on the gong. It goes ding, loud and clear, and Pavel gives you a look that has stopped trams.|You stamp on the gong. It goes ding, loud and clear, down an empty street.]]', verbs: { ring: '[[pavel|You lean past Pavel and stamp on the gong. It goes ding, loud and clear, and Pavel gives you a look that has stopped trams.|You stamp on the gong. It goes ding, loud and clear, down an empty street.]]' } },
          lunch_tin: { name: 'lunch tin', also: 'tin, lunch box, lunch', is: 'tin', owner: 'pavel', desc: 'A dented lunch tin on the shelf by the driver’s elbow, with PAVEL scratched on the lid. [[rye_roll|Something inside it smells|It still smells]] of sausage and caraway.', smell: 'sausage, caraway and rye' },
          rye_roll: { name: 'rye roll', also: 'roll, bread, sausage roll', is: 'bread', size: [12, 8, 6], kg: 0.15, owner: 'pavel', in: 'lunch_tin', desc: 'A rye roll split and filled with a thick slice of sausage, wrapped in greaseproof paper. Pavel’s supper, or his breakfast.', taste: 'rye, caraway and good sausage', portions: 3,
            emptyDesc: 'A square of greaseproof paper with nothing on it but crumbs, a smear of grease and a caraway seed. It was Pavel’s supper.', emptyText: 'There is nothing left in the paper but crumbs.',
            verbs: { eat: 'You take a bite, guiltily. It is very good.' } }
        }
      },

      // ================================================ OLD VELDE
      linden_square: {
        terrain: 'square',
        listen: 'footsteps squeaking in the snow, shutters, and now and then a tram grinding round the corner',
        smell: 'coal smoke, snow and, from the café, burned sugar',
        things: {
          tree_rings: { name: 'growth rings', also: 'rings, tree, tree rings, great tree', cls: 'Fixture', of: 'wood', size: [200, 200, 5], kg: 9000, desc: 'Where the snow has blown off the top of the stump the rings show, gray and close as the grooves of a record. You start to count them from the middle and lose your place somewhere around the year of the bridge.', fine: 'rings so close at the edge that the last years are hardly more than lines; the tree was growing slowly at the end', verbs: { count: 'You count the rings from the heart outward. Two hundred and some, and then the last few, crowded so close you cannot be sure. It was old when the bridge was new.' } },
          fence_plate: { name: 'brass plate', also: 'plate, plaque', cls: 'Readable', of: 'brass', size: [20, 1, 10], kg: 0.5, take: false, fixedText: 'It is riveted to the fence, and somebody polishes it.', desc: 'A small brass plate riveted to the iron fence round the stump, polished bright by somebody who comes here with a cloth. Under it, scratched into the paint, a smaller line in a different hand.', text: 'THIS LINDEN WAS PLANTED THE YEAR THE BRIDGE WAS BUILT. And scratched underneath, very small: AND FELLED THE YEAR IT CLOSED.' },
          narrow_houses: { name: 'narrow houses', also: 'houses, house, sills, sill, window sills, windows', cls: 'View', of: 'stone', size: [5000, 1000, 1800], kg: 1e9, near: true, desc: [{ if: 'ch=3', say: 'Tall narrow houses in faded yellow and green, smoke going up straight from every chimney, and a woman on a third-floor sill beating a rug as if it owed her rent.' }, { say: 'Tall, narrow houses shouldered together round the square, with snow on every sill and a light here and there behind a curtain.' }] },
          cafe_windows: { name: 'café windows', also: 'cafe windows, café, cafe, lit windows', cls: 'View', of: 'glass', size: [600, 10, 250], kg: 1e9, near: true, desc: 'North across the square, the steamed windows of Café Orion glow gold, and the shapes of people move behind them like fish in a warm pond.' },
          bookshop_front: { name: 'bookshop window', also: 'bookshop, chessboard, chess, books in the window', cls: 'View', of: 'glass', size: [300, 10, 220], kg: 1e9, near: true, desc: 'West, Emil’s bookshop: a narrow front with gilt letters peeling off the glass, and in the window, on a little table of its own, a chessboard with a game left standing.' },
          studio_card: { name: 'card in the studio window', also: 'studio, studio window, photographer, studio card', cls: 'Readable', of: 'card', size: [20, 1, 12], kg: 0.01, take: false, fixedText: 'It is inside the glass.', desc: 'Northeast, a photographer’s window full of brides and babies and one solemn dog, with a hand-lettered card propped in the corner.', text: 'PASSPORT PORTRAITS · BRIDGE VIEWS · OPEN NINE TILL SIX.' },
          cathedral_bulk: { name: 'cathedral', also: 'black bulk, cathedral, spire, towers', cls: 'View', of: 'stone', size: [4000, 6000, 6000], kg: 1e12, desc: 'Northwest, the old cathedral, so big and so black against the sky that it looks less like a building than like a place where the stars have been cut out.' },
          market_lane: { name: 'lane to Market Hall', also: 'lane, east lane', cls: 'View', of: 'stone', size: [400, 3000, 1000], kg: 1e9, near: true, desc: 'East, a lane between shuttered shops runs down toward the glass roof of Market Hall and the smell of the river.' },
          tram_stop: { name: 'tram stop', also: 'stop, stop sign, tram sign, shelter', cls: 'Readable', of: 'iron', size: [30, 30, 250], kg: 80, take: false, fixedText: 'It is planted in the cobbles.', desc: 'A tram stop by the stump: an iron post with a tin sign on top and a little rail round its foot for leaning on.', text: '4 · FIELD TERMINUS — LINDEN SQUARE — MARKET HALL. Request stop after midnight.', under: { text: 'In the drift at the foot of the post, half buried, a tram ticket somebody dropped, blank and unpunched.', reveals: 'blank_ticket', again: 'Only snow at the foot of the post now.' } },
          blank_ticket: { name: 'blank tram ticket', also: 'tram ticket, blank ticket', cls: 'Readable', of: 'card', size: [6, 3, 0.1], kg: 0.001, hidden: true, desc: [{ if: 'ticket_punched', say: 'A little buff tram ticket, damp at one corner, with LINE 4 printed on it, one neat round hole, and eleven circles still waiting.' }, 'A little buff tram ticket, damp at one corner, with LINE 4 printed on it and twelve empty circles waiting to be punched. Nobody has punched any of them.'], text: 'VELDE MUNICIPAL TRAMWAYS · LINE 4 · NOT TRANSFERABLE.',
            verbs: { hit: [{ if: 'ticket_punched', text: 'It has its hole. One is plenty for a ticket that is not going anywhere.' }, { if: 'in:field_stop', set: 'ticket_punched', text: 'You put the blank ticket between the jaws of the punch, on its chain, and squeeze. Click. Where the first circle was there is a clean round hole, and a speck of buff card goes down into the snow.' }, { text: 'You would need a ticket punch for that. Velde keeps them on chains.' }] } },
          square_lamps: { name: 'square lamps', also: 'lamps, street lamps, lamp', cls: 'Light', of: 'iron', size: [40, 40, 450], kg: 250, many: true, take: false, fixedText: 'They are planted in the square, and the city would want them back.', lit: true, desc: 'Iron lamps on the corners of the square, each in a fuzz of its own light, with snow on their shoulders.' },
          coal_smoke: { name: 'coal smoke', also: 'smoke, chimney smoke', is: 'smoke', desc: 'Coal smoke from a hundred chimneys, hanging over the square in a low brown ceiling. It makes the lamps look farther away than they are.' }
        }
      },

      cafe_orion: {
        terrain: { like: 'bar', floor: 'wood', walls: 'wood', over: 'plaster' },
        listen: 'spoons in glasses, a newspaper turning, and the clock with the hunter on it ticking a little behind',
        smell: 'burned sugar, strong tea, wet coats and cigarette smoke',
        things: {
          glass_of_tea: { name: 'glass of tea', also: 'tea, glasses of tea, glass', is: 'tea', of: 'tea', size: [7, 7, 11], kg: 0.3, tags: 'drink tea', desc: 'Tea in a glass in a little tin holder with a handle, the way Velde drinks it, with a lump of sugar melting at the bottom and a slice of lemon going pale on top.', taste: 'strong, sweet, and lemon, and very hot', drink: 'You drink some of the tea. It is strong and sweet and much too hot, and it goes down into you like a lamp being lit.', verbs: { eat: 'You fish out the slice of lemon and eat it. Nobody looks; in Café Orion they have seen worse.' } },
          zinc_counter: { name: 'zinc counter', also: 'counter, bar, zinc', is: 'counter', of: 'tin', desc: 'A zinc counter at the back, dented and shining, with a samovar at one end and a glass dome of cakes at the other. Behind it a waiter in a long apron dries the same glass for minutes at a time.' },
          samovar: { fill: 'hot water', name: 'samovar', also: 'urn, tea urn', cls: 'Container', of: 'copper', size: [35, 35, 60], kg: 12, holds: 8, take: false, fixedText: 'It is full and very hot, and the waiter is watching.', desc: 'A big copper samovar with a teapot sitting on its crown like a hat, ticking and steaming. Everyone in the café takes their tea from it, and it has an air of having been there before any of them.', sound: 'It ticks and sings, very softly, like a kettle thinking about something.', smell: 'strong black tea and hot copper' },
          cake_dome: { name: 'cake dome', also: 'dome, glass dome, cakes, cake stand', cls: 'Container', of: 'glass', size: [30, 30, 30], kg: 2, holds: 6, lid: true, take: false, fixedText: 'It belongs to the café, and the waiter has eyes in the back of his head.', desc: 'A glass dome on a stand, misted inside, over three kinds of cake. [[poppy_cake|Only one slice of the poppy-seed is left.|The poppy-seed is all gone.]]' },
          poppy_cake: { portions: 3, emptyDesc: 'A plate with nothing left on it but crumbs, a smear of honey and a few stray poppy seeds.', name: 'slice of poppy-seed cake', also: 'cake, poppy seed cake, poppy-seed cake, slice', is: 'cake', size: [12, 6, 5], kg: 0.15, in: 'cake_dome', tags: 'food sweet', desc: 'A slice of poppy-seed cake, black and gold in layers, rolled up like a carpet and dusted with sugar.', taste: 'poppy seed, honey and lemon peel', verbs: { eat: 'You eat a corner of the cake. Poppy seed and honey and lemon peel. The waiter, drying his glass, nods as though you have passed a test.' } },
          sugar_bowl: { fill: 'lump sugar', name: 'sugar bowl', also: 'sugar, bowl, lumps', is: 'bowl', desc: 'A chipped bowl of lump sugar on the nearest table, with tongs. Somebody has built a small tower of lumps beside it and left.', smell: 'sugar', verbs: { eat: 'You take a lump of sugar and suck it. Velde winter on the tongue: sweet, hard and slow.' } },
          regulars: { name: 'regulars', also: 'customers, drinkers, dozen people', cls: 'Fixture', of: 'flesh', size: [500, 500, 170], kg: 800, many: true, desc: [{ if: 'ch>=3', say: 'Whoever is in at this hour: a postman, two old women in hats like teapot cozies, a student asleep on his books.' }, { say: 'A dozen people with nowhere better to be at midnight, each alone at a little table over a glass of tea, each pretending not to look at the door. Velde’s night people.' }], fixedText: 'They are people, and they are minding their own business. You might try minding yours.', sound: 'Low voices, a laugh, a spoon. Nobody says anything you could take down.', verbs: { wave: 'One or two look up, decide you are nobody they know, and look down again.' } },
          newspaper_rack: { name: 'newspaper rack', also: 'rack, newspapers, newspaper, sticks', cls: 'Readable', of: 'wood', size: [40, 10, 100], kg: 4, take: false, fixedText: 'They are for reading here. The café would like them back on their sticks.', desc: 'Newspapers clamped on long wooden sticks, hanging on a rack by the door, for customers who want something to hold.', text: 'Today’s Velde Courier: a tractor works exceeds its quota; frost expected; the exchange is announced for the twenty-first at first light, by kind agreement of both sides, in a paragraph at the bottom of page four.' },
          bentwood_stand: { name: 'bentwood stand', also: 'stand, hooks, wet coats, mufflers', cls: 'Fixture', of: 'wood', size: [50, 50, 190], kg: 9, desc: 'A bentwood stand by the door, so loaded with wet coats and mufflers that it leans, steaming gently, like a tired horse.', smell: 'wet wool and snow', behind: { text: 'Behind the coat stand, stuck in the gap between the wall and the paneling: a theater ticket stub.', reveals: 'ticket_stub', again: 'Only the wall, and a draft.' } },
          ticket_stub: { name: 'theater ticket stub', also: 'stub, theater ticket, ticket stub', cls: 'Readable', of: 'card', size: [7, 3, 0.1], kg: 0.001, hidden: true, desc: 'Half a theater ticket, torn neatly along its perforation.', text: 'OPERA HOUSE · LA BOHÈME · STALLS ROW F · DECEMBER 31. Somebody saw the old year out in style.' },
          cafe_door: { name: 'café door', also: 'door, cafe door, front door', is: 'door', desc: 'A glass-paned door with a brass rail across it and a felt curtain behind it to keep the warmth in. Every time it opens, the whole café turns its head.' },
          price_board: { name: 'price board', also: 'prices, menu, blackboard', cls: 'Readable', of: 'wood', size: [60, 2, 80], kg: 3, take: false, fixedText: 'It hangs on a nail behind the counter.', desc: 'A blackboard behind the counter, written in chalk in a hand that has loops on everything.', text: 'TEA — with lemon — with jam. COFFEE when there is coffee. POPPY-SEED CAKE. HONEY CAKE. Please do not ask for credit; the reply often offends.' }
        }
      },

      bookshop: {
        terrain: { like: 'shop', floor: 'wood', walls: 'wood', over: 'plaster' },
        owner: 'emil',
        listen: 'the stove ticking, paper settling, and the bell over the door still trembling from the last customer',
        smell: 'old glue, old paper, stove heat and a little pipe tobacco',
        things: {
          shelves: { name: 'bookshelves', also: 'shelves, shelf, bookcases', is: 'shelf', many: true, size: [400, 30, 300], kg: 200, take: false, fixedText: 'They go to the ceiling, and they are full.', desc: 'Shelves from the floor to the ceiling, bowed in the middle under the weight of books in five languages, three of them from the far bank and from before.' },
          book_towers: { name: 'leaning towers of books', also: 'towers, tower, stacks, piles, books, book', cls: 'Fixture', of: 'paper', size: [40, 30, 150], kg: 60, many: true, desc: 'Books stacked in towers on the floor, each one leaning a little toward the next, so that the whole shop seems to be in the middle of some slow argument.', fixedText: 'You would bring the whole tower down. Emil would not say anything, which would be worse.', verbs: { push: 'You put a finger to a tower. It leans, considers, and leans back. You take the finger away.', kick: 'Absolutely not. Not in here.' } },
          shop_stove: { name: 'shop stove', also: 'stove', is: 'stove', desc: 'A squat little stove in the middle of the shop, with a kettle on it and a fire guard round it made out of an old iron bedstead. Emil keeps it lit for the books more than for himself.' },
          shop_bell: { name: 'shop bell', also: 'bell, doorbell', is: 'bell', take: false, fixedText: 'It hangs on a curled spring over the door.', desc: 'A small brass bell on a curled spring over the door, with a clapper shaped like a pear. It has announced forty years of customers.', play: 'You flick the bell. It rings, bright and long, and Emil looks up over his spectacles as though somebody new had come in.' },
          window_table: { name: 'window table', also: 'table, little table', is: 'table', size: [60, 60, 70], kg: 12, take: false, fixedText: 'The board stands on it. Leave it be.', desc: 'A little round table in the front window, with nothing on it but the chessboard, and nobody’s elbows ever.' },
          reading_glass: { name: 'reading glass', also: 'magnifying glass, magnifier, reading lens', is: 'magnifying glass', desc: 'A big reading glass with a horn handle, kept in a dish by the till for customers who want to look at small print. Somebody has polished the glass very carefully.' },
          till: { name: 'till', also: 'cash till, cash register, register, drawer', cls: 'Machine', of: 'brass', size: [40, 40, 35], kg: 15, owner: 'emil', desc: 'A brass cash till with keys like a typewriter and a drawer that opens with a bell. A small sign on it says CREDIT FOR CHESS PLAYERS ONLY.', on: 'You press a key. The drawer shoots out with a ring of its bell. Emil, without looking up, reaches across and pushes it home.' },
          poetry_book: { name: 'book of poems', also: 'poems, poetry, poetry book, green book', cls: 'Readable', of: 'paper', size: [12, 18, 2], kg: 0.3, tags: 'book reading', desc: 'A thin green book of poems from the far bank, printed before the bridge closed, its corners soft with handling. The price inside the cover has been changed four times, always downward.', text: 'You open it at random. A poem about a river in summer, and the girls who cross it to buy ribbons on the other side.', found: { text: 'You turn the pages. Pressed between two of them, flat and brown and fragile as a moth: a linden flower, with its pale wing still attached.', reveals: 'pressed_flower', again: 'Only poems now, and a brown ghost on the page where the flower was.' } },
          pressed_flower: { name: 'pressed linden flower', also: 'pressed flower, linden flower, flower', cls: 'Prop', of: 'flower', size: [5, 3, 0.1], kg: 0.001, hidden: true, tags: 'flower keepsake pretty', desc: 'A linden flower pressed flat in a book a long time ago, with its pale papery wing still attached. Brown now, and so thin you can see the lamp through it.', smell: 'dust and, very far down, honey' },
          glue_pot: { fill: 'hot bone glue', name: 'glue pot', also: 'glue, pot, brush', cls: 'Container', of: 'iron', size: [12, 12, 12], kg: 0.8, holds: 0.5, desc: 'An iron glue pot sitting in a pan of water at the back of the stove, with a brush in it. This is where the smell of the shop comes from: bone glue, for mending spines.', smell: 'warm bone glue, strong enough to taste' },
          shop_door: { name: 'shop doors', also: 'door, doors, front door, back door', is: 'door', many: true, desc: 'A front door with the bell over it, onto the square, and a low back door behind a curtain, onto Coal Alley. Both have been painted green so many times that the panels are only a rumor.' },
          dust: { name: 'dust', also: 'gray dust', is: 'dust', desc: 'Dust on the top shelves, dust on the leaning towers, and gray dust in a ring round the chessboard where nobody but Emil is allowed to touch. Everywhere else Emil has been at it with a feather duster; up there, he has not.' },
          cookbook: { forms: 'open', name: 'Velde cookbook', also: 'cookbook, cookery book, recipes', cls: 'Readable', of: 'paper', size: [17, 24, 4], kg: 0.8, tags: 'book reading', desc: 'A fat Velde cookbook with a dumpling on the cover, its spine mended with Emil’s glue.', text: 'Forty-one ways with cabbage. The forty-second is crossed out in pencil, with a note in the margin: NO.' }
        }
      },

      back_alley: {
        terrain: 'alley',
        listen: 'water dripping from the bathhouse gutters, and coal settling in a chute',
        smell: 'wet coal, steam and somebody’s cabbage',
        things: {
          coal_chutes: { name: 'coal chutes', also: 'chutes, chute, chute lids, coal hole', cls: 'Fixture', of: 'iron', size: [60, 60, 10], kg: 40, many: true, desc: 'Iron coal-chute lids set in the walls at knee height, one for every house, each with its owner’s initials cast in it. Black dust lies in fans beneath them.', verbs: { open: 'You lift one lid. Darkness, and the deep smell of a coal cellar. You let it drop with a clang that goes all the way down the alley.', kick: 'Clang. Down in a cellar somewhere, someone shouts a question.' } },
          lump_of_coal: { name: 'lump of coal', also: 'coal, lump', cls: 'Prop', of: 'coal', size: [8, 6, 5], kg: 0.3, desc: 'A lump of coal fallen from a delivery and kicked against the wall: black, glassy, and lighter than it looks.' },
          black_slush: { name: 'black slush', also: 'slush, gutter, melt', cls: 'Substance', of: 'mud', size: [100, 3000, 5], kg: 0, desc: 'A gutter of black slush down the middle of the alley, warmed from underneath by the bathhouse and never quite freezing.' },
          staff_door: { name: 'bathhouse staff door', also: 'staff door, steamed door, bathhouse', is: 'door', desc: 'A green door into the bathhouse, steamed up to the top of its little window and sweating in the cold. Steam escapes round its edges in thin white threads.' },
          dustbins: { name: 'dustbins', also: 'dustbin, bins, bin, ash cans', cls: 'Container', of: 'iron', size: [50, 50, 70], kg: 10, holds: 80, lid: true, many: true, take: false, fixedText: 'They are full, frozen to the cobbles, and not yours.', desc: 'Three iron dustbins against the wall, lids frozen on, one with a cat’s worth of hollow in the snow on top.', found: { text: 'You lift the lid of the least frozen bin. Ash, peelings — and on top, a ball of string somebody thought was finished with.', reveals: 'ball_of_string', again: 'Ash and peelings. Nothing you want.' } },
          ball_of_string: { name: 'ball of string', also: 'string, twine', is: 'string', hidden: true, forms: 'unwound', desc: 'A ball of brown string, the end tucked in, with plenty left on it. Thrown out by someone with more string than patience.' },
          drainpipe: { name: 'drainpipe', also: 'pipe, downpipe, icicles, icicle', cls: 'Fixture', of: 'iron', size: [10, 10, 800], kg: 60, desc: 'An iron drainpipe down the bathhouse wall, warm to the touch near the bottom and hung with icicles near the top, which seems backward, but is Velde.', verbs: { climb: 'Halfway up, the pipe gets cold and the icicles get opinions. You come down.', kick: 'A rain of icicles comes down around you and shatters on the cobbles like a dropped tray.' } },
          cat: { is: 'cat', name: 'alley cat', also: 'cat', desc: 'A gray alley cat sitting on the warmest coal-chute lid with its paws tucked under, watching you with the deep indifference of a creature that has the best seat in the alley and knows it.', pet: 'The cat lets you stroke it once, from ears to tail, and then looks at your hand until you take it away.', sound: 'A purr like a small engine idling.' }
        }
      },

      bath_steam: {
        terrain: { like: 'bathroom', floor: 'tile', walls: 'tile', over: 'tile' },
        listen: 'water hissing on hot stones, and three old men disagreeing about a penalty',
        smell: 'hot wet wood, birch leaves and soap',
        things: {
          white_tiles: { name: 'white tiles', also: 'tiles, tile', cls: 'Fixture', of: 'tile', size: [400, 10, 250], kg: 2000, many: true, desc: 'White tiles on every wall, sweating in the heat, with here and there a blue one put in by a tiler who was bored or in love.', fixedText: 'They are cemented to the walls, and the walls are holding up the bathhouse.' },
          steam_benches: { name: 'slatted benches', also: 'benches, bench, wooden benches', is: 'bench', many: true, size: [250, 50, 45], kg: 40, take: false, fixedText: 'They are built in.', desc: 'Slatted wooden benches in tiers, dark with wet, too hot to sit on for long and too good to leave.', under: { text: 'Under the lowest bench, where the steam is thinnest, somebody has left a pocket watch on its chain, ticking away to itself.', reveals: 'pocket_watch', again: 'Only wet slats and shadow under there now.' } },
          pocket_watch: { is: 'pocket watch', name: 'pocket watch', also: 'watch', hidden: true, desc: 'A steel pocket watch on a short chain, its glass misted on the inside. Somebody took it off to come into the steam and forgot it. It is still going, and very nearly right.' },
          old_men: { name: 'three old men', also: 'old men, men, bathers', cls: 'Fixture', of: 'flesh', size: [200, 60, 120], kg: 210, many: true, desc: 'Three old men wrapped in towels like Roman senators, pink as boiled ham, arguing about a football match from before the bridge closed: a penalty, a goal that should not have counted, and a referee who has been dead for thirty years.', sound: 'One of them says it was never a penalty. Another says he was there. The third says they were all there, and it still was not.', fixedText: 'They are old, they are wet, and there are three of them.', verbs: { wave: 'All three wave back at once, and resume arguing without missing a word.', knock: 'Not a good idea.' } },
          steam: { name: 'steam', also: 'vapor, cloud', cls: 'Substance', of: 'water', size: [400, 400, 250], kg: 0, desc: 'Steam so thick that anything more than an arm’s length away is only a shape, and a voice belonging to the shape.', feel: 'hot wet air that settles on your face like a towel' },
          hot_stones: { name: 'hot stones', also: 'stones, stove, heap of stones', cls: 'Fire', of: 'stone', size: [80, 80, 60], kg: 300, desc: 'An iron stove heaped with round black stones, so hot they shimmer. Somebody ladles water on them every few minutes and the whole room breathes out.', smell: 'hot stone and wet iron' },
          water_bucket: { fill: 'water', name: 'wooden bucket', also: 'bucket, ladle, pail', is: 'bucket', of: 'wood', desc: 'A wooden bucket of water with a long-handled ladle in it, for throwing on the stones.', verbs: { use: 'You ladle water onto the stones. They hiss like an audience, and a wall of steam comes up and sits on you. The old men approve.', empty: 'You throw the whole bucket on the stones. The room vanishes in white. When it comes back, three old men are looking at you with something like respect.' } },
          birch_whisk: { name: 'birch whisk', also: 'whisk, birch, birch twigs, switches', cls: 'Prop', of: 'leaf', size: [15, 10, 50], kg: 0.3, desc: 'A bundle of dried birch twigs tied at the stem, softened in hot water, for beating yourself with in the steam. It is said to be good for you.', smell: 'birch leaves, summer and wet wood', verbs: { hit: 'You give yourself a thrash with the birch. It stings, and smells of summer, and you feel slightly better about everything.', shake: 'Water and the smell of summer fly off it.' } },
          stove_matches: { name: 'stove matches', also: 'matches, match, matchbox', is: 'matches', desc: 'A box of matches on a dry shelf above the stones, for relighting the stove. The box is limp with steam and only half the matches will strike.' },
          steam_door: { name: 'staff door', also: 'door, green door', is: 'door', desc: 'A green staff door in the west wall, out to Coal Alley, swollen with steam so that it sticks halfway.' },
          towels: { name: 'towels', also: 'towel', cls: 'Wearable', of: 'cotton', size: [60, 5, 30], kg: 0.6, many: true, desc: 'A pile of thin, much-washed white towels on a shelf, each stamped CITY BATHS in faded blue.', feel: 'cotton, thin and warm and slightly damp' }
        }
      },

      bath_hall: {
        terrain: { like: 'room', floor: 'pine', walls: 'wood', over: 'plaster' },
        listen: 'water dripping off coats, wet feet on boards, and the street door banging in the wind',
        smell: 'wet wool, soap and pine boards',
        things: {
          pegs: { name: 'rows of pegs', also: 'pegs, peg, rows', is: 'peg', many: true, size: [400, 10, 10], kg: 5, take: false, fixedText: 'They are screwed into the walls in long rows.', desc: 'Rows of wooden pegs along both walls, hung with coats and hats and scarves three deep. Nobody is watching any of them, which in Velde is a kind of trust.' },
          pine_benches: { name: 'pine benches', also: 'benches, bench', is: 'bench', of: 'pine', many: true, desc: 'Pine benches down the middle of the room, worn pale and soft as bread by wet towels and bare legs.', behind: { text: 'Behind the end bench, where it meets the wall: a bone comb, dropped and kicked out of sight.', reveals: 'bone_comb', again: 'Only the gap and a little sawdust.' } },
          bone_comb: { name: 'bone comb', also: 'comb', cls: 'Prop', of: 'bone', size: [12, 3, 0.4], kg: 0.01, hidden: true, desc: 'A small comb of yellowed bone with one tooth missing, warm from the room.' },
          wet_footprints: { name: 'wet footprints', also: 'footprints, wet prints, boards', is: 'footprints', of: 'water', desc: 'Wet footprints all over the boards, bare and booted, going every way at once. Nobody could follow one set through this.' },
          frosted_window: { name: 'frosted window', also: 'window, frosted glass', is: 'window', desc: 'A tall window of frosted glass onto the market, so that the people passing outside are only colored shapes going by.', view: 'Through a clear patch rubbed in the frost: the market, people with bags, and the tram stop on the corner.' },
          gray_scarf: { name: 'gray scarf', also: 'scarf, muffler', is: 'scarf', desc: 'A long gray wool scarf on the end peg, which nobody has claimed for long enough that it has become the bathhouse’s own. A little moth-eaten at one end.' },
          galoshes: { name: 'galoshes', also: 'overshoes, rubbers', cls: 'Wearable', of: 'rubber', size: [12, 30, 10], kg: 0.8, many: true, desc: 'A pair of black rubber galoshes under the bench, red-lined, a size too big for anybody.' },
          street_door: { name: 'street door', also: 'door, front door', is: 'door', desc: 'The street door to Market Hall, with a brass handle worn thin and a draft under it that could cut bread.' },
          attendant_hatch: { name: 'attendant’s hatch', also: 'hatch, ticket hatch, attendant', cls: 'Fixture', of: 'wood', size: [60, 30, 50], kg: 40, desc: 'A little wooden hatch in the wall where an attendant sells tickets and soap, shut, with a bell beside it and a card: RING. Nobody has rung.', verbs: { ring: 'You ring. Somewhere in the back, a voice says it is coming, and does not come.', knock: 'You knock. Somewhere in the back, a voice says it is coming, and does not come.' } }
        }
      },

      market: {
        terrain: 'square',
        listen: [{ if: 'ch=3', say: 'a hundred voices haggling, pans clanking, and chestnuts popping on the brazier' }, 'snow sliding off the glass roof, and the wind under the shuttered stalls'],
        smell: [{ if: 'ch=3', say: 'roasting chestnuts, onions, cold fish and felt' }, 'snow, cold iron and old cabbage'],
        things: {
          iron_hall: { name: 'iron hall', also: 'hall, glass roof, roof, ironwork, market hall', cls: 'Fixture', of: 'iron', size: [6000, 9000, 2000], kg: 1e6, desc: [{ if: 'ch=3', say: 'A great hall of iron ribs and glass, full of light and noise, with pigeons in the roof and stalls under it in rows.' }, { say: 'A great hall of iron ribs and glass, shut for the night, its roof dark and furred with snow, so that it looks like the skeleton of something enormous that lay down here and froze.' }], fixedText: 'It is a hall. It has a city around it.' },
          stalls: { name: 'stalls', also: 'stall, shuttered stalls, awnings', cls: 'Fixture', of: 'wood', size: [300, 200, 220], kg: 300, many: true, desc: [{ if: 'ch=3', say: 'Stalls spill out of the hall into the snow: onions in nets, felt boots in pairs, tin pans in stacks that ring when the wind touches them.' }, { say: 'A few wooden stalls outside the hall, shuttered and padlocked for the night, with snow on their awnings.' }], under: { text: 'You crouch and look under the nearest stall. A horseshoe, rusted brown, nailed to nothing, lying in the dry.', reveals: 'horseshoe', again: 'Only frozen cabbage leaves under there now.' } },
          horseshoe: { name: 'horseshoe', also: 'shoe', cls: 'Prop', of: 'iron', size: [12, 12, 1], kg: 0.4, hidden: true, tags: 'keepsake', desc: 'An old horseshoe, rusted brown, with three nails still in it. Lucky, by Velde rules, if you keep the open end up.' },
          onions: { name: 'onions', also: 'onion, string of onions, nets', cls: 'Food', of: 'vegetable', size: [10, 10, 10], kg: 0.2, many: true, take: false, fixedText: 'They are for sale, and they are not yours.', desc: [{ if: 'ch=3', say: 'Onions in red string nets, golden and papery, piled like cannonballs, with a woman behind them who has a voice like a foghorn.' }, { say: 'A string of onions left hanging under a shuttered awning, frozen hard as cannonballs.' }], verbs: { buy: 'The onion woman tells you the price, then a lower price, then a story about her son-in-law. You leave with nothing and know a great deal about her son-in-law.' } },
          felt_boots: { name: 'felt boots', also: 'boots, valenki, felt', is: 'boots', of: 'wool', take: false, fixedText: 'They are for sale, laced together in pairs and hung from the awning.', desc: [{ if: 'ch=3', say: 'Felt boots in gray and black, thick as blankets, hung in pairs from a stall awning. The warmest thing in Velde that is not a stove.' }, { say: 'One pair of felt boots left hanging under a shuttered awning by their laces, stiff with frost, waiting for market day like everything else.' }], verbs: { buy: 'You ask the price. The stallholder names it, looks at your boots, and names it again, higher.' } },
          tin_pans: { name: 'tin pans', also: 'pans, pan, pots', is: 'pan', of: 'tin', many: true, take: false, fixedText: 'They are for sale, stacked high and roped together, and would come down like a brass band.', desc: [{ if: 'ch=3', say: 'Tin pans stacked in shining towers, ringing faintly whenever the wind touches them.' }, { say: 'Tin pans roped together in a tower against a shuttered stall, ringing faintly whenever the wind touches them.' }], sound: 'A faint tinny chiming, like a music box being carried downstairs.' },
          market_brazier: { name: 'brazier', also: 'fire, roasting brazier, grate, chestnuts', cls: 'Fire', of: 'iron', size: [60, 60, 80], kg: 40, take: false, fixedText: 'It is a half-barrel full of coals.', desc: [{ if: 'ch=3', say: 'Kasia’s brazier, brought up from the embankment for market day: a half-barrel full of coals, with chestnuts splitting and blackening on the grate.' }, { say: 'A second brazier of Kasia’s, kept here for market days: a half-barrel of dead coals under a lid of snow.' }], smell: [{ if: 'ch=3', say: 'roasting chestnuts and charcoal' }, 'cold charcoal'], verbs: { buy: [{ if: 'ch=3', text: 'You hold out a coin. Kasia twists a cone out of newspaper, fills it with ten hot chestnuts and hands it over without counting.', reveals: 'chestnut_cone', again: 'Kasia says one cone is enough for anybody, and to come back when you have eaten it.' }, 'There is nobody at the brazier, and nothing on it.'] } },
          chestnut_cone: { name: 'cone of chestnuts', also: 'cone, hot chestnuts, paper cone', cls: 'Food', of: 'fruit', size: [10, 10, 20], kg: 0.25, hidden: true, tags: 'food', desc: 'A cone of newspaper full of hot chestnuts, split and blackened, burning your fingers through the paper.', smell: 'roasting, sweet and smoky', taste: 'floury, sweet and smoky', verbs: { eat: 'You peel a chestnut with burning fingers and eat it. Sweet, floury, smoky. There are plenty more.' } },
          spring_balance: { name: 'spring balance', also: 'scales, scale, balance, weighing hook', is: 'scales', size: [6, 4, 30], kg: 0.5, many: false, desc: 'A brass spring balance with a hook at the bottom and a ring at the top, the kind market women weigh onions on. It has been left hanging from a stall post, and nobody seems to want it back.' },
          string_bag: { name: 'string bag', also: 'net bag, shopping bag, bag', cls: 'Bag', of: 'rope', size: [30, 5, 40], kg: 0.1, holds: 10, carry: [5, 10], desc: 'A string shopping bag, the kind every woman in Velde carries in her pocket in case something turns up in the shops. This one was dropped and frozen to the snow, and has thawed out none the worse.' },
          archway: { name: 'archway', also: 'arch, service arch', cls: 'Fixture', of: 'stone', size: [400, 100, 500], kg: 1e5, desc: 'A stone archway to the northeast, under the back of the Aurora, with HOTEL DELIVERIES painted on the keystone in letters that have been painted over and repainted many times.' },
          shop_windows: { name: 'shop windows', also: 'window, shop window, windows', cls: 'View', of: 'glass', size: [2000, 10, 250], kg: 1e9, near: true, desc: 'Shop windows along the market side of the street: a draper’s, a clockmaker’s with every clock telling a different time, and a pharmacy with two great glass bottles of colored water glowing in its window.' },
          tram_corner: { name: 'tram stop on the corner', also: 'tram stop, corner, stop', cls: 'Readable', of: 'iron', size: [30, 30, 250], kg: 80, take: false, fixedText: 'It is planted in the cobbles.', desc: 'The Market Hall stop: an iron post on the corner, with the rails curving past it under the snow.', text: '4 · MARKET HALL — LINDEN SQUARE — FIELD TERMINUS.' },
          market_river: { name: 'river', also: 'aul, river aul', is: 'river', of: 'ice', desc: 'East, past the embankment, the river: not water but a great white road between the two halves of the city.' }
        }
      },

      cathedral: {
        terrain: 'church',
        listen: 'a silence so big you can hear the candle flames, and once, high up, a pigeon',
        smell: 'cold stone, candle wax and very old incense',
        things: {
          nave: { name: 'nave', also: 'vault, roof, aisle, arches', cls: 'View', of: 'stone', size: [2000, 6000, 3000], kg: 1e9, near: true, desc: 'The nave goes up into a darkness the lamps do not reach, pillar after pillar, as if the cathedral had been built to hold a great deal more cold than one city could ever need.' },
          hanging_lamps: { name: 'hanging lamps', also: 'lamps, lamp, chains', cls: 'Light', of: 'brass', size: [40, 40, 60], kg: 10, many: true, lit: true, take: false, fixedText: 'They hang on chains thirty feet long.', desc: 'Brass lamps hanging on long chains down the nave, each burning in a little room of its own light. Above them, nothing you can see.' },
          pews: { name: 'pews', also: 'pew, benches', is: 'bench', many: true, size: [400, 60, 90], kg: 120, take: false, fixedText: 'They are long, heavy and screwed to the floor.', desc: 'Rows of black oak pews, empty, each with a shelf[[hymnbooks| of hymnbooks]] and a hassock worn into the shape of two hundred years of knees.', under: { text: 'Under a pew near the back, kicked there by some restless child: a string of wooden prayer beads.', reveals: 'prayer_beads', again: 'Dust, and a lost hairpin. Nothing else.' } },
          prayer_beads: { name: 'prayer beads', also: 'beads, rosary', cls: 'Prop', of: 'wood', size: [3, 3, 40], kg: 0.05, many: true, hidden: true, tags: 'keepsake', desc: 'A string of small wooden beads, dark with handling, with a tiny tin cross on the end.', verbs: { count: 'You count the beads. Fifty-nine, by your count, which may be one short.' } },
          hymnbooks: { name: 'hymnbooks', also: 'hymnbook, hymnals, hymnal', is: 'book', many: true, desc: 'Black hymnbooks with red edges, swollen with damp. The numbers of last Sunday’s hymns are still slotted into the board by the pulpit.', text: 'You open one. Hymn 212, for those at sea and those who wait for them. Someone has written VELDE in the margin, and underlined it.' },
          poor_box: { name: 'poor box', also: 'alms box, offering box, box, slot', cls: 'Container', of: 'iron', size: [20, 20, 30], kg: 15, holds: 3, lid: true, locked: 'ch>=9', lockedText: 'It is padlocked. The padlock is newer than the box.', take: false, fixedText: 'It is bolted to a pillar.', desc: 'An iron box bolted to a pillar, with a slot in the lid worn smooth, and FOR THE POOR on the front in letters that were gilt once.', sound: 'You give it a shake. Coins. Not many.' },
          great_doors: { name: 'great doors', also: 'doors, west doors, main doors', is: 'door', size: [300, 20, 600], kg: 2000, desc: 'The great doors to Linden Square, studded with iron and so heavy that there is a smaller door cut in one of them for ordinary days.' },
          side_door: { name: 'side door', also: 'north door, little door', is: 'door', desc: 'A low side door in the north wall, iron-banded, with snow blown in under it in a thin white tongue. It lets out onto the path up Castle Hill.' },
          stained_glass: { name: 'stained glass', also: 'window, windows, saints', is: 'window', many: true, desc: 'Tall windows of stained glass, nearly black at this hour; you can make out a saint with a key and another with a boat, and no faces at all.', view: 'The glass is too dark to see through. Only, now and then, the far blur of a street lamp coming through a saint.' },
          matchbox: { name: 'box of matches', also: 'matches, matchbox, match', is: 'matches', desc: 'A box of long wax matches left on the ledge by the candle stand, for lighting candles for the dead and the far away. There is an honesty box for them, which is empty.' },
          hill_path: { name: 'path up the hill', also: 'path, hill, castle hill', cls: 'View', of: 'snow', size: [200, 5000, 3000], kg: 1e12, near: true, desc: 'Through the crack round the side door you can see the path start up Castle Hill: a white slope, a line of bare limes, and the dark beyond.' },
          saint: { name: 'stone saint', also: 'saint, statue, carving', cls: 'Fixture', of: 'stone', size: [60, 50, 190], kg: 800, desc: 'A stone saint in a niche near the door, with a little boat in his hand and his nose worn off by centuries of thumbs. Velde touches him for luck before crossing water.', verbs: { hug: 'You put your arms round the saint. He is very cold, and does not hold it against you.', feel: 'You touch the saint’s nose, as Velde does. It is warm, oddly, from all the other hands.' } }
        }
      }
,

      studio: {
        terrain: { like: 'shop', floor: 'wood', walls: 'plaster', over: 'plaster', windows: true },
        owner: 'sasha',
        listen: 'a clock somewhere upstairs, the photoflood lamps ticking as they cool, and the square outside',
        smell: 'vinegar from the darkroom, warm dust and hot lamp metal',
        things: {
          backdrop: { name: 'painted backdrop', also: 'backdrop, summer garden, garden, canvas', cls: 'Fixture', of: 'canvas', size: [400, 2, 300], kg: 15, desc: 'A painted backdrop of a summer garden on a roller: a stone urn, roses, a fountain, and a sky of a blue that Velde has not seen since August. Half the passports in the city have this garden behind them.', behind: { text: 'You look behind the backdrop, among the rolled-up winters and seasides. A print has slipped down back there: a wedding party crowded onto a tram, and in the middle of them, garlanded, a goat.', reveals: 'goat_print', again: 'Rolled backdrops and dust. The goat was the best of it.' } },
          goat_print: { name: 'wedding print', also: 'goat, print, wedding party', cls: 'Picture', of: 'card', size: [18, 13, 0.1], kg: 0.01, hidden: true, tags: 'picture keepsake', desc: 'A print of a wedding party on Tram No. 4: the bride, the groom, forty guests in their best, and in the middle of the aisle, wearing a garland of paper flowers, a goat. At the front, unmistakably, the back of the driver’s cap with its brass 4.', back: 'On the back, in pencil: PAVEL’S GOAT. JUNE. HE INSISTED ON A TICKET.' },
          big_camera: { name: 'big camera', also: 'camera, bellows, studio camera', cls: 'Fixture', of: 'wood', size: [40, 60, 50], kg: 14, desc: 'A big wooden studio camera with brass fittings and a black cloth hood, its leather bellows creased like an accordion. It points at the garden and waits for a face.', fixedText: 'It is screwed to the tripod, and the tripod is Sasha’s pride.', verbs: { use: 'You duck under the black cloth. The studio appears on the ground glass upside down and very beautiful: the garden, [[posing_chair|the chair, ]]the door, all standing on their heads.', push: 'The camera turns on its head with a soft greased sigh and looks at the wall instead.' } },
          tripod: { name: 'tripod', also: 'stand, legs', cls: 'Fixture', of: 'oak', size: [80, 80, 150], kg: 9, desc: 'A heavy oak tripod with brass feet, its legs marked with chalk at the heights Sasha likes for passports, weddings and children.' },
          passport_portraits: { name: 'passport portraits', also: 'portraits, portrait, passport, rows, prints drying', cls: 'Fixture', of: 'card', size: [200, 1, 80], kg: 0.5, many: true, desc: 'Rows of little passport portraits pinned up to dry: grim, grim, startled, grim, a child trying not to laugh, grim. Each face has been told to look at nothing, and does.', fixedText: 'They are drying, and somebody is paying for them.' },
          bridge_views: { name: 'bridge views', also: 'views, bridge view, prints for sale, gate, river, railing', cls: 'Readable', of: 'card', size: [15, 10, 2], kg: 0.3, many: true, take: false, fixedText: 'They are for sale, a coin apiece, and Sasha is not giving them away.', desc: 'A stack of postcard-sized prints for sale on the counter, all the same view: the Linden Bridge from the embankment, the railing, the gate in the middle, the white river. They are very good and nobody buys them.', text: 'Stamped on the back of each: SASHA · BRIDGE VIEWS · LINDEN SQUARE.' },
          paper_flowers: { name: 'paper flowers', also: 'flowers, vase, bouquet', is: 'flowers', of: 'paper', size: [20, 20, 40], kg: 0.3, desc: 'A vase of paper roses and lilies for brides to hold, a little faded at the edges where a great many nervous hands have held them.', smell: 'dust and starch; nothing at all like flowers', fixedText: 'They are the studio’s, for brides, and Sasha would want them back.', take: false },
          newspapers: { name: 'old newspapers', also: 'newspapers, newspaper, papers', is: 'newspaper', many: true, size: [30, 40, 20], kg: 4, desc: 'A pile of old newspapers by the door, for wrapping prints. None of them has a photograph of Sasha’s in it, though one or two have the exchange on page four in a few lines.' },
          rubber_stamp: { name: 'rubber stamp', also: 'stamp, stamps, ink pad', cls: 'Prop', of: 'rubber', size: [5, 3, 7], kg: 0.1, desc: 'A rubber stamp on a wooden handle, and a tin ink pad gone dry. Sasha stamps the backs of his prints with his name, but never the photographs on the wall.', fine: 'SASHA · PORTRAITS, backward, clogged with old violet ink' },
          posing_chair: { name: 'posing chair', also: 'chair, velvet chair', is: 'chair', of: 'velvet', desc: 'A tall chair upholstered in red velvet worn to the weave on the arms, where fifty years of sitters have gripped it and been told to relax.', verbs: { sit: 'You sit in the posing chair. At once you feel the urge to fold your hands and look at nothing, gravely, as if for a passport.' } },
          tape_measure: { name: 'tape measure', also: 'tape, measuring tape', is: 'tape measure', desc: 'A cloth tape measure in a little leather case, for measuring the distance from lens to nose for passport photographs, which have rules.' },
          scissors: { forms: 'closed', name: 'trimming scissors', also: 'scissors, shears', is: 'scissors', desc: 'Long, thin scissors for trimming prints, kept sharp, lying open on the counter like a bird’s beak.' },
          flashbulbs: { name: 'box of flashbulbs', also: 'box, flashbulbs, bulbs', cls: 'Container', of: 'card', size: [20, 15, 10], kg: 0.4, holds: 2, lid: true, desc: 'A cardboard box of flashbulbs, each in its own little paper nest, for weddings in dim churches. Three are left.', sound: 'They shift in their nests with a dry, glassy whisper.' },
          trimmings: { name: 'trimmings', also: 'pieces, offcuts, cuttings', cls: 'Substance', of: 'card', size: [30, 30, 5], kg: 0.05, many: true, desc: 'Pieces of white print border trimmed off and left in a drift under the counter, like snow that came in and stayed.' },
          studio_ladder: { name: 'ladder', also: 'hatch, darkroom ladder', is: 'ladder', size: [40, 8, 250], desc: 'A wooden ladder going straight up through a square hatch in the ceiling. A card nailed to it says KNOCK — and under it, in another hand, AND WAIT.' },
          photofloods: { name: 'photoflood lamps', also: 'lamps, floods, studio lamps, reflectors', cls: 'Light', of: 'steel', size: [40, 40, 180], kg: 6, many: true, take: false, fixedText: 'They are on tall stands with their cables taped down.', desc: 'Two photoflood lamps in big round reflectors on stands, aimed at [[posing_chair|the posing chair|the bare boards where the posing chair stood,]] like the eyes of a patient animal.' }
        }
      },

      darkroom: {
        terrain: { like: 'attic', floor: 'wood', walls: 'wood', over: 'wood', windows: false },
        owner: 'sasha',
        listen: 'water dripping in a tray, and the faint hum of the transformer behind the cables',
        smell: 'vinegar, fixer and warm wood',
        things: {
          safelight: { name: 'safelight', also: 'red lamp, lamp, red bulb', cls: 'Light', of: 'glass', size: [15, 15, 20], kg: 0.8, lit: true, take: false, fixedText: 'It is wired into the wall, and Sasha’s wiring is best left alone.', desc: 'A red bulb in a tin hood over the trays, the only light Sasha trusts up here. It makes your hands look as if they belong to somebody braver.' },
          chemical_trays: { fill: 'developer, stop and fixer', name: 'chemical trays', also: 'trays, tray, developer, fixer, chemicals', cls: 'Container', of: 'ceramic', size: [40, 30, 6], kg: 2, holds: 3, many: true, take: false, fixedText: 'They are full of chemicals, and you would rather not wear them.', desc: 'Three shallow enamel trays in a row — developer, stop, fixer — each with a pair of bamboo tongs laid across it.', smell: 'vinegar and something sharper, like a struck match', under: { text: 'Under the end tray, stuck by a ring of dried fixer, a print somebody gave up on.', reveals: 'dog_print', again: 'Only a white ring of dried chemical.' } },
          dog_print: { name: 'print of a dog', also: 'dog print, print, dog', cls: 'Picture', of: 'card', size: [13, 9, 0.1], kg: 0.01, hidden: true, tags: 'picture keepsake', desc: 'A small print of a solemn dog in a pair of steel spectacles, sitting in the posing chair downstairs as if for a passport.', back: 'On the back: REJECTED. EARS NOT VISIBLE. REGULATIONS.' },
          enlarger: { name: 'enlarger', also: 'big enlarger, enlarger lens, lens, column', cls: 'Machine', of: 'steel', size: [50, 60, 120], kg: 25, desc: 'A big enlarger like a lamp on a gallows, its column black and its head full of glass, the lens pointing down at an empty baseboard.', on: 'You find its switch. It clicks; the head stays dark. Whatever feeds it, it is not getting it from Sasha’s wiring tonight.', fine: 'fingerprints on the lens, carefully wiped and not quite' },
          drying_line: { name: 'drying line', also: 'line, prints, pegs, clothes pegs', cls: 'Fixture', of: 'rope', size: [300, 2, 5], kg: 1, desc: 'A line across the room hung with prints held by wooden clothes pegs: weddings, passports, and the bridge, the bridge, the bridge, still curling as they dry.', fixedText: 'The prints are still wet, and so is the line.' },
          dust_sheet: { name: 'dust sheet', also: 'sheet, cover', cls: 'Fixture', of: 'cotton', size: [150, 100, 1], kg: 0.8, desc: 'An old bedsheet thrown over a crate in the corner, gray with darkroom dust and spotted brown with chemicals.', under: 'Under the sheet, a crate of empty brown bottles, waiting to be filled again.' },
          brown_bottles: { name: 'brown bottles', also: 'bottles, bottle, jars', is: 'bottle', many: true, desc: 'Brown glass bottles on a shelf with labels in Sasha’s capitals: DEV, FIX, STOP, and one that says NOT FOR DRINKING, SASHA, underlined twice.', smell: 'vinegar, and something chemical that makes your nose prickle' },
          timer: { name: 'darkroom timer', also: 'timer, clock', is: 'clock', size: [12, 6, 12], kg: 0.6, desc: 'A darkroom timer with luminous hands that glow faintly green, and a bell on top that rings when the print is done.' },
          darkroom_ladder: { name: 'ladder', also: 'hatch', is: 'ladder', size: [40, 8, 250], desc: 'The ladder down to the studio, its top rungs worn into dips by Sasha’s boots.' }
        }
      },

      // ================================================ CASTLE HILL
      castle_park: {
        terrain: 'hillside',
        listen: 'snow creaking under your boots, and the wind in the bare limes',
        smell: 'snow, cold bark and frozen pond weed',
        dig: { text: 'You dig into the slope where the snow is thin. The frozen turf comes up in a slab, and with it a clay pipe, its stem snapped, lost by some soldier or gardener a century ago.', gives: 'clay_pipe', bare: 'Turf and frozen earth. Nothing else down there.' },
        things: {
          castle_mound: { name: 'grassy mound', also: 'mound, castle, old castle, castle mound, slope', cls: 'View', of: 'grass', size: [5000, 5000, 1500], kg: 1e12, near: true, desc: 'All that is left of the castle of Velde: a long grassy mound under the snow, with a few stones showing at the top like the knuckles of a buried hand.' },
          frozen_pond: { name: 'frozen pond', also: 'pond, ice', cls: 'Fixture', of: 'ice', size: [1500, 1000, 50], kg: 1e5, desc: 'A frozen pond at the foot of the mound, swept clear in one corner by children who skate there in the afternoons. Reeds stand up through the ice at the edge like the bristles of a brush.', verbs: { standon: 'You step out on the pond. It holds, with a little crack like a knuckle, and you step back.', kick: 'Your boot skids. The ice does not care.' } },
          limes: { name: 'bare limes', also: 'limes, lime trees, trees, row', is: 'tree', many: true, desc: 'A row of lime trees along the path, bare and black, each pruned into the same knobbed shape like a row of clenched fists raised against the winter.' },
          observatory_dome: { name: 'observatory dome', also: 'dome, observatory, copper dome, observatory door, door, lock, key, keyhole', cls: 'View', of: 'copper', size: [1200, 1200, 1000], kg: 1e9, near: true, desc: [{ if: 'obs_open', say: 'At the top of the hill, the copper dome of the old observatory, green with age. Its door stands open, the long iron key still in the lock.' }, { say: 'At the top of the hill, northeast, the copper dome of the old observatory, green with age and capped with snow. Its door is shut, and nobody has shoveled the step in years.' }] },
          warning_board: { name: 'warning board', also: 'board, notice, sign', cls: 'Readable', of: 'wood', size: [60, 3, 120], kg: 8, take: false, fixedText: 'It is staked into the bank by the pond.', desc: 'A painted board on a stake by the pond, leaning, its letters half covered in frost.', text: 'DANGER — ICE NOT TESTED. SKATING AT YOUR OWN RISK. PARKS DEPARTMENT.' },
          spade: { name: 'groundsman’s spade', also: 'spade, shovel', is: 'spade', desc: 'A groundsman’s spade stuck upright in a drift by the warning board, its handle worn pale. Somebody meant to clear the path and thought better of it.' },
          snowman: { name: 'snowman', also: 'snow man', cls: 'Fixture', of: 'snow', size: [60, 60, 150], kg: 120, desc: 'A snowman by the pond, made by children and left to the night: coal eyes, a twig mouth set in an expression of grim patience, and a tin pail for a hat.', verbs: { kick: 'You draw back your boot, meet the snowman’s coal eyes, and think better of it.', hug: 'You hug the snowman. It is exactly as cold as it looks, and you are wetter than before.' } },
          watch_shelter: { name: 'watchman’s shelter', also: 'shelter, watch, watch hut, watchman, sentry box', cls: 'Fixture', of: 'stone', size: [120, 120, 220], kg: 5000, desc: 'A little stone shelter by the gate of the park, where a watchman once sat to keep the castle. Now it keeps snow, and a bench, and a smell of cats.', under: 'Under the shelter’s bench, nothing but snow that has been there since December.' },
          clay_pipe: { name: 'clay pipe', also: 'pipe, stem', is: 'pipe', of: 'clay', hidden: true, tags: 'smoking keepsake', desc: 'A white clay pipe with half its stem snapped off and a little crowned head molded on the bowl, from a century when soldiers smoked on this hill.' },
          plinth: { name: 'plinth', also: 'pedestal, base', cls: 'Fixture', of: 'stone', size: [80, 80, 60], kg: 1500, desc: 'The owl stands on a square stone plinth, its corners rounded by weather and its inscription long since rubbed away to a few shallow scratches that might once have been a date.', fine: 'a date, perhaps: one, eight, and something worn away' }
        }
      },

      observatory: {
        terrain: 'tower',
        listen: 'the dome creaking overhead in the cold, and wind finding the slit',
        smell: 'cold stone, old grease and pigeon',
        things: {
          brass_pier: { name: 'brass pier', also: 'pier, mounting, telescope, column', cls: 'Fixture', of: 'brass', size: [80, 80, 140], kg: 800, desc: 'A brass pier in the middle of the floor, green in its seams, where the great telescope once stood. Four bolt holes stare up empty; whatever is left of the instrument is somewhere above, in the dark of the dome.', fine: 'a maker’s plate, engraved with a city on the far bank and the year 1898' },
          iron_stair: { name: 'iron stair', also: 'stair, stairs, steps, staircase', is: 'stairs', of: 'iron', desc: 'An iron spiral stair climbing to the dome gallery, its treads cut in a pattern of little stars, so that it rings like a bell at every step.', sound: 'You tap a tread. The whole stair rings, softly, all the way up.' },
          dome_ring: { name: 'dome ring', also: 'ring, dome, underside, gears, rack, gallery, dome gallery', cls: 'Fixture', of: 'iron', size: [1200, 1200, 40], kg: 9000, desc: [{ if: 'dome_open', say: 'The iron ring the dome rides on, its great toothed rack greased and shining where the cranks have just turned it.' }, { say: 'Overhead, the iron ring the whole dome rides on: a great toothed rack running all the way round, with the cranks’ gears biting into it on either side.' }], fixedText: 'It is holding up a copper dome.' },
          observatory_door: { name: 'observatory door', also: 'door', is: 'door', of: 'oak', desc: 'A heavy oak door in the southwest wall, iron-studded, with a long keyhole and a step outside that nobody has shoveled.' },
          star_chart: { name: 'star chart', also: 'chart, wall chart, constellations', cls: 'Readable', of: 'paper', size: [100, 1, 80], kg: 0.3, take: false, fixedText: 'It is pasted to the wall and has grown into it.', desc: 'A big star chart pasted to the curved wall, browned with damp: the northern sky in winter, the constellations joined up in faded red lines. Orion stands in the middle with his belt of three.', text: 'THE NORTHERN HEAVENS · WINTER. Printed across the river, in the year the bridge was built.' },
          observing_log: { name: 'observing log', also: 'log, logbook, journal', cls: 'Readable', of: 'paper', size: [25, 35, 4], kg: 1.5, tags: 'book', desc: 'A big clothbound observing log on a shelf by the pier, its pages ruled in columns: date, hour, object, seeing. The handwriting is quick and slanting.', text: 'The last entry, half a lifetime ago: 17 Oct. 1924. Clear, steady. Jupiter, four moons. Lecture tomorrow evening across the river; back by midnight. After that the pages are empty.' },
          chip_of_stone: { name: 'chip of stone', also: 'stone, chip, flake', is: 'stone', size: [6, 4, 2], kg: 0.1, desc: 'A flat chip of stone, fallen from the curve of the wall where the frost has been working at it for forty winters.' },
          cobwebs: { name: 'cobwebs', also: 'cobweb, webs, dust', is: 'dust', many: true, desc: 'Cobwebs in every angle of the wall, thick and gray and furred with frost, as if the room had been knitting itself a coat.' },
          pigeon_feathers: { name: 'pigeon feathers', also: 'feathers, feather', cls: 'Prop', of: 'feather', size: [12, 3, 0.5], kg: 0.002, many: true, desc: 'Gray pigeon feathers scattered under the slit, where pigeons have got in and argued.' }
        }
      },

      dome: {
        terrain: { like: 'tower', floor: 'wood', walls: 'copper', over: 'copper' },
        listen: 'the cold coming down the slit with a faint hiss, and the gallery creaking under you',
        smell: 'cold copper, wool blankets and, faintly, coffee',
        things: {
          gallery: { name: 'gallery', also: 'wooden gallery, rail, balustrade, nest', cls: 'Fixture', of: 'wood', size: [3000, 80, 100], kg: 2000, desc: 'A narrow wooden gallery running all the way round the inside of the dome, with a rail you would not want to lean on. Someone has made a nest up here, with care.', found: { text: 'You run your hand along the ledge under the rail. Tucked into a crack in the wood, where some careful person left it a long time ago: a small brass eyepiece.', reveals: 'eyepiece', again: 'Only dust and frost along the ledge now.' } },
          eyepiece: { name: 'brass eyepiece', also: 'eyepiece, ocular', cls: 'Tool', of: 'brass', size: [3, 3, 6], kg: 0.08, hidden: true, gives: 'magnify', tags: 'instrument keepsake', desc: 'A small brass eyepiece from a telescope, its glass still clear. Held to the eye it makes a fine magnifier, and makes anything you look at seem a long way off and very important.' },
          slit: { name: 'slit', also: 'opening, shutter, sky opening', is: 'window', of: 'copper', size: [100, 10, 800], kg: 300, desc: 'The slit in the dome, open to the night: a long black stripe full of stars, and the cold coming down it like water.', view: 'Through the slit: stars, sharp and many, the belt of the hunter among them, and the cold coming down at you like water poured from a jug.', opens: 'It is open already. That is the whole of the cold up here.' },
          great_telescope: { name: 'great telescope', also: 'telescope, tube, refractor', cls: 'Fixture', of: 'brass', size: [40, 40, 400], kg: 600, desc: 'The great telescope of the observatory, its brass tube as long as a boat, tilted up at the slit on its iron cradle. Its eyepiece is frosted over, and its lens cap hangs on a chain.', fixedText: 'It weighs as much as a piano and is pointing at the stars.', verbs: { use: 'You put your eye to the frosted eyepiece. A blur of light, swimming, and then for one moment a star, sharp as a needle. Then your breath fogs it.' } },
          frozen_drip: { name: 'frozen drip', also: 'water, meltwater, ice, icicle', cls: 'Substance', of: 'ice', size: [10, 10, 30], kg: 0, desc: 'Where the slit meets the gallery, meltwater from some milder day has frozen in a long clear drip down the copper, like a candle made of glass.' },
          dome_stair: { name: 'iron stair', also: 'stair, stairs, steps', is: 'stairs', of: 'iron', desc: 'The top of the iron stair, coming up through the hatch in the gallery floor.' },
          atlas_pencil: { name: 'pencil', also: 'stub', is: 'pencil', desc: 'A pencil sharpened to a long point with a penknife, lying in the fold of the blankets where somebody was ticking off stars.' },
          copper_skin: { name: 'copper skin', also: 'copper, dome, inside of the dome', cls: 'Fixture', of: 'copper', size: [3000, 3000, 1000], kg: 9000, desc: 'The inside of the dome: copper sheets riveted to iron ribs, greened at every seam, curving up and over until it meets itself.', sound: 'You rap the copper. The whole dome answers, a long low note like a struck bell under a blanket.' }
        }
      }
,

      // ================================================ HOTEL AURORA
      hotel_steps: {
        terrain: 'street',
        listen: 'the revolving door turning a quarter turn in the wind, and the river ice groaning across the road',
        smell: 'snow, coal smoke and, from the brazier on the embankment, chestnuts',
        things: {
          facade: { name: 'cream facade', also: 'facade, front, stone, cream stone, balconies, balcony, five stories', cls: 'View', of: 'stone', size: [4000, 100, 2000], kg: 1e9, near: true, desc: 'Five stories of cream stone gone the color of old piano keys, with iron balconies like lace collars and a pediment full of stone fruit. It was built to look at a river full of pleasure boats, and still looks.' },
          gilt_sign: { name: 'gilt sign', also: 'sign, letters, hotel aurora', cls: 'Readable', of: 'wood', size: [600, 10, 80], kg: 150, take: false, fixedText: 'It is fixed over the door, twenty feet up.', desc: 'A long board over the door, gilt letters on black, the gilt rubbed thin on the A’s where the wind hits hardest.', text: 'HOTEL AURORA · EST. 1887 · ON THE RIVER.' },
          revolving_door: { name: 'revolving door', also: 'door, doors, glass door', is: 'door', of: 'glass', size: [200, 200, 250], kg: 300, desc: 'A revolving door of mahogany and glass, its brass push bars worn gold. It turns a quarter turn by itself whenever the wind leans on it, like a polite man stepping aside.', verbs: { push: 'You give it a push. It turns, unhurried, and offers you the lobby, the palms, the long desk.' } },
          door_lamps: { name: 'door lamps', also: 'lamps, lamp, globes', cls: 'Light', of: 'brass', size: [30, 30, 50], kg: 6, many: true, lit: true, take: false, fixedText: 'They are bracketed to the stone on either side of the door.', desc: 'Two brass lamps with frosted globes on either side of the door, lighting the step and the snow in front of it in two gold half-moons.' },
          terrace_tables: { name: 'terrace tables', also: 'tables, table, iron tables, terrace chairs', cls: 'Fixture', of: 'iron', size: [80, 80, 200], kg: 60, many: true, desc: 'Iron terrace tables and chairs stacked against the wall under a hood of snow, waiting for a summer when people sit outside the Aurora and look at the river with nothing on their minds.', behind: { text: 'In the dry corner behind the stacked tables: a tin soldier, flat and painted, a drummer, lost by some guest’s child some summer.', reveals: 'tin_soldier', again: 'Only dead leaves from last autumn back there now.' } },
          tin_soldier: { name: 'tin soldier', also: 'soldier, drummer, toy soldier', cls: 'Prop', of: 'tin', size: [2, 1, 5], kg: 0.02, hidden: true, tags: 'toy keepsake', desc: 'A flat tin soldier, a drummer in a red coat with most of his paint still on, beating a drum that has gone silver at the edges.' },
          boot_scraper: { name: 'boot scraper', also: 'scraper, boot', cls: 'Fixture', of: 'iron', size: [30, 15, 20], kg: 8, desc: 'An iron boot scraper by the step, shaped like a crouching dog with a blade for a back. Its nose has been worn bright by a century of boots.', verbs: { use: 'You scrape your boots. The dog takes the snow off them without complaint.' } },
          front_steps: { name: 'front steps', also: 'steps, step, entrance', is: 'stairs', of: 'stone', size: [400, 150, 60], kg: 5000, desc: 'Three wide stone steps to the door, swept and salted, with a strip of red carpet up the middle held down by brass rods.' },
          river_view: { name: 'river', also: 'aul, frozen river, far bank', is: 'river', of: 'ice', desc: 'Across the road and over the parapet, the frozen river, and a mile of white away the far bank: warehouses, the customs house, a few lights.' }
        }
      },

      lobby: {
        terrain: { like: 'hall', floor: 'wood', walls: 'plaster', over: 'plaster' },
        owner: 'feliks',
        listen: [{ if: 'ch=2', say: 'voices on the stairs, the creak of the dead elevator, and candle flames bending in the draft from the salon doors' }, 'the piano in the Blue Bar, played badly, and the elevator cables humming in their shaft'],
        smell: 'floor polish, palm soil, cigar smoke and the cold breathing under the salon doors',
        things: {
          palms: { name: 'potted palms', also: 'palms, palm, pots, brass pots', is: 'bush', of: 'leaf', size: [100, 100, 220], kg: 40, many: true, desc: [{ if: 'ch=2', say: 'Palms in brass pots, throwing huge feathery shadows up the walls in the candlelight like something out of a fever.' }, { say: 'Palms in brass pots, dusted leaf by leaf, the only green in Velde in January. They lean toward the revolving door as if they would like to leave.' }], smell: 'damp soil and dust', under: { text: 'You tip a pot and peer under the rim. A brass cufflink, rolled out of sight some night when a gentleman was in a hurry.', reveals: 'cufflink', again: 'Only a ring of damp on the carpet.' } },
          cufflink: { name: 'brass cufflink', also: 'cufflink', cls: 'Prop', of: 'brass', size: [2, 2, 1], kg: 0.01, hidden: true, tags: 'keepsake', desc: 'One brass cufflink with a little anchor on it. Its partner is somewhere else in the world, possibly on the far bank.' },
          red_carpet: { name: 'red carpet', also: 'carpet, rug, runner', is: 'rug', size: [800, 300, 1], kg: 60, desc: 'A worn red carpet from the door to the desk and the desk to the stairs, worn pink in a path by the feet of every guest the Aurora has had since before the bridge closed.' },
          long_desk: { name: 'long desk', also: 'desk, front desk, reception, counter', is: 'counter', of: 'oak', size: [500, 70, 110], kg: 300, owner: 'feliks', desc: 'A long oak desk with a brass rail and a marble top, [[inkwell|an inkwell, ]]a bell, the register, and behind it the board of keys. Feliks stands at it as if he had been planted there as a boy and allowed to grow.' },
          desk_bell: { name: 'desk bell', also: 'bell, service bell', is: 'bell', of: 'brass', size: [8, 8, 6], kg: 0.3, take: false, fixedText: 'It is screwed to the marble.', desc: 'A brass service bell on the desk, the kind you strike with your palm. The top is dented from fifty years of impatience.', play: 'Ding. Feliks looks at you, and at the bell, and at you, with a patience that has outlasted three governments.' },
          register: { name: 'guest register', also: 'register, guest book', cls: 'Readable', of: 'paper', size: [30, 40, 6], kg: 2.5, owner: 'feliks', take: false, fixedText: 'It stays on the desk, open, and Feliks keeps a hand near it.', desc: 'A leather-bound register open on the desk, ruled in red, written in a dozen hands and one very neat one: Feliks’s.', text: 'The last week, in Feliks’s copperplate: three commercial travelers, departed; a Mr. and Mrs. somebody from the north, departed; Room 9, a guest of Aurora Travel, no name given; Rooms 7 and 8, the spring tour, by arrangement.' },
          staircase: { name: 'staircase', also: 'stairs, stair, banister', is: 'stairs', desc: 'A broad staircase with a brass-capped banister, carpeted in the same worn red, turning up into the dark of the second floor.' },
          staff_door: { name: 'staff door', also: 'door marked staff, staff, door', is: 'door', desc: 'A plain door behind the desk with STAFF painted on it in small, discouraging letters. It leads down.' },
          inkwell: { name: 'inkwell', also: 'ink', is: 'inkwell', owner: 'feliks', desc: 'A heavy glass inkwell on the desk, with a steel pen laid across it. Feliks fills it every morning whether anybody has written anything or not.' },
          candlesticks: { name: 'candlesticks', also: 'candlestick, candles', cls: 'Light', of: 'brass', size: [12, 12, 30], kg: 1, many: true, lit: true, desc: [{ if: 'ch=2', say: 'Brass candlesticks set along the desk and the stairs, their candles burning straight up and leaning all together when the draft comes.' }, { say: 'A pair of brass candlesticks at the end of the desk, kept ready with new candles for the nights the power fails, which in Velde is a good many nights.' }] },
          elevator_gate: { name: 'folding gate', also: 'gate, elevator gate, lift gate, trellis', cls: 'Fixture', of: 'brass', size: [120, 5, 210], kg: 40, desc: 'The elevator’s folding brass gate, a trellis of diamonds that concertinas shut with a noise like a drawer of cutlery. Its handle is worn to the shape of Feliks’s hand.', sound: 'A cascade of brass, like someone dropping all the spoons at once.' },
          umbrella_stand: { name: 'umbrella stand', also: 'stand, elephant foot', cls: 'Container', of: 'ceramic', size: [30, 30, 60], kg: 6, holds: 30, take: false, fixedText: 'It is heavy and full of other people’s umbrellas.', desc: 'A tall china umbrella stand painted with herons, full of umbrellas left by guests who went somewhere it did not rain.' }
        }
      },

      bar: {
        terrain: 'bar',
        listen: 'the piano, a glass set down, and Rosa humming the bits she does not feel like singing',
        smell: 'cigarette smoke, spilled plum brandy and wet coats',
        things: {
          zinc_bar: { name: 'zinc bar', also: 'bar, counter, zinc', is: 'counter', of: 'tin', size: [500, 60, 110], kg: 300, desc: 'A curved zinc bar the color of a winter sky, dented by a century of elbows and polished every morning back to the color of a winter sky.', sound: 'You rap the zinc. It rings low and dull, like a bell under snow.' },
          gray_mirrors: { name: 'mirrors', also: 'mirror, gray mirrors', is: 'mirror', many: true, size: [300, 5, 150], kg: 40, desc: 'Mirrors behind the bar gone gray and spotted at the edges, so that everybody in the Blue Bar looks a little older and a little farther away than they are.' },
          bar_tables: { name: 'little tables', also: 'tables, table, little table', is: 'table', many: true, size: [60, 60, 70], kg: 15, desc: 'Little round tables with marble tops, each with one candle stuck in a bottle and two people being quiet at it.', under: { text: 'Under a table near the piano, in the dark between its iron feet: a lipstick in a brass case, rolled out of somebody’s handbag.', reveals: 'lipstick', again: 'Only cigarette ash and a cork.' } },
          lipstick: { name: 'lipstick', also: 'brass case', cls: 'Prop', of: 'brass', size: [2, 2, 7], kg: 0.03, hidden: true, desc: 'A lipstick in a little brass case, nearly finished, the color of a pillar box.', smell: 'wax and roses' },
          drinkers: { name: 'drinkers', also: 'people, customers, half a dozen people', cls: 'Fixture', of: 'flesh', size: [400, 400, 170], kg: 450, many: true, desc: 'Half a dozen people drinking quietly at the little tables: a man with a briefcase he never lets go of, two clerks, a woman in a hat with a whole bird on it. All of them listening to the piano.', fixedText: 'They are customers, and they are minding their own business.', sound: 'Murmurs, and the long silences people leave when someone is playing.' },
          bottles: { name: 'bottles', also: 'shelves, spirits, brandy, liqueurs', is: 'bottle', many: true, take: false, fixedText: 'They belong to the bar, and the barman is watching you in the gray mirror.', desc: 'Rows of bottles on glass shelves behind the bar, plum brandy and caraway and something green from before the bridge that nobody orders and nobody throws away.' },
          barman: { name: 'barman', also: 'bartender, waiter', cls: 'Fixture', of: 'flesh', size: [50, 30, 180], kg: 80, desc: 'A barman in a white jacket with the patient, rubbed face of a man who has heard everything said in this room for twenty years and repeated none of it.', fixedText: 'You are not going to move the barman.', verbs: { wave: 'The barman lifts one eyebrow, which in the Blue Bar means “what will it be”.', buy: 'You order. The barman pours a small plum brandy, slides it across, and says nothing at all about the price.' } },
          bar_stools: { name: 'bar stools', also: 'stools, stool', is: 'stool', many: true, desc: 'Tall stools along the bar, their leather seats split and mended with tape. The one at the far end has a dip worn in it the shape of one particular man.' },
          rosas_matches: { name: 'book of matches', also: 'matches, matchbook, match', is: 'matches', owner: 'rosa', desc: 'A book of matches from the Blue Bar, BLUE BAR · HOTEL AURORA on the cover in silver. Rosa’s, by the lipstick on the end of the one she tore off.' },
          piano_burns: { name: 'cigarette burns', also: 'burns, burn, lid, piano lid', cls: 'Fixture', of: 'wood', size: [100, 10, 1], kg: 0, many: true, desc: 'A row of brown cigarette burns along the piano lid, each one where some player set a cigarette down to reach a chord and forgot it. You could date the songs by them, if you knew how.' },
          ashtray: { name: 'ashtray', also: 'ash, cigarette ends', is: 'ashtray', desc: 'A heavy glass ashtray full of cigarette ends, half of them with lipstick on and half of them chewed.' }
        }
      },

      parlor: {
        terrain: { like: 'study', floor: 'wood', walls: 'plaster', over: 'plaster' },
        owner: 'dorota',
        listen: 'the fire, the carriage clock, and the wind off the river trying the window',
        smell: 'lily of the valley, wood smoke and furniture polish',
        things: {
          fire: { name: 'fire', also: 'fireplace, hearth, grate', is: 'fireplace', desc: 'A small coal fire in a tiled grate, banked high and very well behaved. The tiles round it are painted with blue windmills from some other country.', smell: 'coal, and the lily of the valley that is everywhere in here' },
          photo_frame: { name: 'silver frame', also: 'frame, picture, glass, picture frame', cls: 'Fixture', of: 'silver', size: [18, 2, 24], kg: 0.4, desc: 'The silver frame of the photograph on the mantel, polished so often that the beading on it has gone soft. Not a fingerprint on the glass.', fixedText: 'It stands on Dorota’s mantel, and you would not dare.' },
          deep_chairs: { name: 'deep chairs', also: 'chairs, chair, armchairs, armchair', is: 'armchair', many: true, desc: 'Two deep armchairs covered in faded rose chintz, facing the fire and each other like an old married couple who have run out of things to say and do not mind.', under: { text: 'You slip a hand down under the cushion of the nearer chair. A small black jet bead, come loose from somebody’s mourning silk.', reveals: 'jet_bead', again: 'Only the chair springs, and a crumb.' } },
          jet_bead: { name: 'jet bead', also: 'bead', cls: 'Prop', of: 'stone', size: [1, 1, 1], kg: 0.002, hidden: true, desc: 'A small faceted bead of black jet, the kind sewn onto widows’ silk. It catches the firelight on every face.' },
          parlor_window: { name: 'parlor window', also: 'window', is: 'window', desc: 'A tall window with lace curtains, looking out across the road and the embankment to the river.', view: [{ if: 'ch>=4', say: 'Through the lace: the embankment lamps, the glow of Kasia’s brazier, and the river going away white into the dark toward the far bank’s few lights.' }, { say: 'Through the lace: the embankment, Kasia’s brazier glowing like a coal dropped in the snow, and beyond it the white river and the dark far bank.' }] },
          mantel: { name: 'mantel', also: 'mantelpiece, mantelshelf, shelf', cls: 'Fixture', of: 'marble', size: [150, 25, 120], kg: 200, desc: 'A white marble mantel over the fire, with [[carriage_clock=a carriage clock; hairpin_dish=a dish of hairpins; =the framed photograph]] set on it exactly so, the way things are set out by somebody who has always lived alone with them.' },
          carriage_clock: { name: 'carriage clock', also: 'clock', is: 'clock', of: 'brass', size: [9, 7, 14], kg: 0.9, owner: 'dorota', desc: 'A brass carriage clock with glass sides, so that you can see its little works going round like a mind thinking very clearly about nothing in particular.', sound: 'It ticks fast and light, like a small dog trotting.' },
          hairpin_dish: { name: 'dish of hairpins', also: 'dish, hairpins, hairpin', cls: 'Container', of: 'porcelain', size: [10, 10, 3], kg: 0.15, holds: 0.1, owner: 'dorota', desc: 'A little porcelain dish full of tortoiseshell hairpins, the long kind for pinning up a great deal of silver hair.', verbs: { count: 'Thirty-one hairpins, by your count. You feel, obscurely, that she would know if there were thirty.' } },
          dust: { name: 'dust', also: 'speck', is: 'dust', desc: 'You look for dust and find, after some effort, a very little along the top of the window frame, where a short maid could not reach. Everywhere else in this room, dust has been forbidden.' },
          novel: { name: 'novel', also: 'book, novel face down', cls: 'Readable', of: 'paper', size: [13, 20, 4], kg: 0.5, owner: 'dorota', tags: 'book reading', desc: 'A fat novel lying face down on the arm of a chair, its spine cracked at the same place in several places: a family saga of sea captains, four generations, all of them called Johannes.', text: 'You read a page. Johannes the third has gone to sea again, and his wife watches the harbor from her window, and the author takes three pages to say so.' },
          candlestick: { name: 'silver candlestick', also: 'candlestick, candle', cls: 'Light', of: 'silver', size: [10, 10, 25], kg: 0.6, lit: true, owner: 'dorota', desc: 'A silver candlestick on the little table by the chair, its candle burned halfway down, the wax run in a long frozen tear down one side.' },
          tea_things: { name: 'tea things', also: 'teapot, tea, tea set, cups', is: 'teapot', of: 'porcelain', owner: 'dorota', desc: 'A porcelain tea set on a lacquered tray: a teapot under a knitted cozy[[jam|, two cups, a jam jar with a spoon standing up in it| and two cups]].', smell: 'black tea and cherry jam', pics: { drink: 'cup_empty' },
            verbs: { drink: 'You pour yourself half a cup, dark as the river, and drink it down to the leaves. It is hot, and smoky, and it puts the feeling back in your fingers.' } },
          jam: { portions: 4, name: 'jar of cherry jam', also: 'jam, cherry jam, jam jar, jar, spoon, jam spoon, spoonful, cherries', cls: 'Food', of: 'fruit', size: [8, 8, 11], kg: 0.4, owner: 'dorota', tags: 'food sweet', smell: 'cherries and burnt sugar', taste: 'black cherries, whole, and a summer somebody went to some trouble over',
            desc: 'A glass jar of black cherry jam, the cherries whole in it, with a silver spoon standing up straight as if it had been told to wait there.', emptyDesc: 'A jam jar with nothing left in it but a silver spoon and a red smear, as high up as a spoon can reach.', emptyText: 'You run the spoon around the inside of the jar once more. That really is all.',
            verbs: { eat: 'You take a spoonful, the way it is done in Velde, with nothing under it. Black cherries, whole, and so sweet that your teeth sit up.' } },
          lace_curtains: { name: 'lace curtains', also: 'curtains, curtain, lace', is: 'curtain', of: 'cotton', desc: 'Lace curtains as fine as frost, patterned with lilies, drawn across the lower half of the window so that the embankment can see in only as far as the hem.' }
        }
      },

      salon: {
        terrain: { like: 'room', floor: 'oak', walls: 'plaster', over: 'plaster' },
        listen: 'your own breath, the river ice groaning through the glass, and the dust sheets stirring in a draft from nowhere',
        smell: 'dust, cold, old perfume in the curtains and a faint smell of lamp oil',
        things: {
          shrouded_chairs: { name: 'shrouded chairs', also: 'chairs, chair, dust sheets, sheets, sofas, furniture', cls: 'Furniture', of: 'cotton', size: [90, 80, 100], kg: 15, many: true, desc: 'Gilt chairs and sofas under dust sheets, crowded together at the back of the room like a party of ghosts who arrived too early and are waiting to be asked to sit down.', under: { text: 'Under a shrouded sofa, where a broom has not reached: a dance card on a silk cord, its little pencil still attached.', reveals: 'dance_card', again: 'Only dust and a sequin under there now.' } },
          dance_card: { name: 'dance card', also: 'program, programme', cls: 'Readable', of: 'paper', size: [6, 10, 0.2], kg: 0.01, hidden: true, tags: 'keepsake', desc: 'A little dance card in a stiff cover with a silk cord and a pencil the size of a matchstick, from some New Year’s ball in the salon.', text: 'NEW YEAR’S EVE · WINTER SALON. Waltz, waltz, polka, waltz, supper. Every dance taken, each by a different name, and none of the names a name you know.' },
          salon_tables: { name: 'little tables', also: 'tables, table', is: 'table', many: true, size: [50, 50, 70], kg: 8, take: false, fixedText: 'Each stands in its window with its lamp on it. They are where they belong.', desc: 'Five little tables, one in each window, with a fringed lamp on each. They stand where they have always stood; there are pale squares on the parquet where the sun has not touched for decades.' },
          heavy_curtains: { name: 'heavy curtains', also: 'curtains, curtain, drapes, velvet', is: 'curtain', of: 'velvet', desc: 'Heavy curtains of green velvet hanging at either side of the five windows, tied back with gold rope.' },
          chandelier: { name: 'chandelier', also: 'crystal', cls: 'Fixture', of: 'crystal', size: [150, 150, 150], kg: 90, desc: 'A great chandelier in a canvas bag hanging from the ceiling like a sleeping bat, with a few crystals showing through a tear in the canvas, catching what light there is.', fixedText: 'It is in a bag, twenty feet up, and weighs as much as a cow.' },
          salon_door: { name: 'salon doors', also: 'door, doors', is: 'door', many: true, desc: 'The tall doors to the lobby, with their gilt handles. From this side you can see how the draft gets under them: a gap you could slide a letter through.' },
          scorch_mark: { name: 'scorch mark', also: 'burn, burn mark, parquet, scorch', cls: 'Fixture', of: 'oak', size: [30, 20, 1], kg: 0, desc: 'An old brown scorch on the parquet by the far wall, the shape of a fallen candle, sanded and waxed over many times and never quite gone. A party, long ago, that nearly went wrong.' },
          far_bank: { name: 'far bank', also: 'customs house, ice, marker poles, mill island, island, river', cls: 'View', of: 'ice', size: [99999, 99999, 1000], kg: 1e12, desc: 'Through the glass: the white river, the line of marker poles going out to Mill Island and its broken mill, and a mile away the far bank, where the old customs house stands square and dark among the warehouses.', far: 'the customs house: rows of dark windows, a flagpole, and snow on every sill' },
          gilt_mirror: { name: 'gilt mirror', also: 'mirror, pier glass', is: 'mirror', size: [100, 8, 250], kg: 60, desc: 'A tall gilt pier glass between two of the windows, so old and cold that it shows the room as if through water: the shrouded chairs, the lamps, and you.' }
        }
      },

      laundry: {
        terrain: { like: 'cellar', floor: 'stone', walls: 'brick', over: 'brick' },
        listen: 'water ticking in the copper pipes, and the dumbwaiter rope creaking far up in its shaft',
        smell: 'soap, wet linen, hot copper and starch',
        things: {
          boilers: { name: 'copper boilers', also: 'boilers, boiler, coppers', cls: 'Fixture', of: 'copper', size: [100, 100, 120], kg: 200, many: true, desc: 'Two great copper boilers on brick stoves, their lids tilted, breathing out a warm fog that hangs under the low ceiling and beads on everything.', sound: 'A long low simmer, like somebody humming with their mouth shut.' },
          mangle: { name: 'iron mangle', also: 'mangle, rollers, wringer', cls: 'Fixture', of: 'iron', size: [120, 60, 150], kg: 180, desc: 'A great iron mangle with wooden rollers and a flywheel as big as a cart wheel, painted green and gold once and now mostly iron.', verbs: { turn: 'You turn the flywheel. The rollers groan round, squeezing nothing, and you have a sudden sympathy for every sheet in the Aurora.', push: 'You turn the flywheel. The rollers groan round, squeezing nothing, and you have a sudden sympathy for every sheet in the Aurora.' } },
          hanging_sheets: { name: 'hanging sheets', also: 'sheets, sheet, sails, linen, washing', cls: 'Fixture', of: 'linen', size: [300, 2, 200], kg: 15, many: true, desc: 'Lines of sheets hung to dry across the laundry like the sails of a ship becalmed, each one with AURORA embroidered small in one corner.', fixedText: 'They are drying, and they are the hotel’s.', found: { text: 'You push between the sheets. Pegged among them, forgotten, a small handkerchief with a white A embroidered in the corner.', reveals: 'handkerchief', again: 'Sheets, and more sheets.' } },
          handkerchief: { name: 'handkerchief', also: 'hanky, kerchief', cls: 'Prop', of: 'linen', size: [30, 30, 0.2], kg: 0.02, hidden: true, desc: 'A man’s linen handkerchief, washed and pressed, with an A worked in white in one corner — A for Aurora, the house’s own. Every porter and waiter in the hotel carries one.' },
          washing_line: { name: 'washing line', also: 'line, lines, clothesline, rope', cls: 'Fixture', of: 'rope', size: [800, 1, 1], kg: 1, desc: 'Washing lines strung from hook to hook under the ceiling, sagging with sheets. Not the dumbwaiter rope; that one is greased, and lives in the wall.' },
          staff_stairs: { name: 'staff stairs', also: 'stairs, stair, steps', is: 'stairs', of: 'stone', desc: 'Narrow stone stairs going up to the door behind the front desk, worn into dips by sixty years of maids with baskets.' },
          yard_door: { name: 'yard door', also: 'door, back door', is: 'door', desc: 'A heavy door out to the service yard, with a bolt top and bottom and a draft round its edges that smells of snow and coal.' },
          yellow_soap: { name: 'bar of yellow soap', also: 'soap, yellow soap', cls: 'Prop', of: 'wax', size: [12, 6, 4], kg: 0.3, desc: 'A long bar of hard yellow laundry soap with a wire cutter beside it, cut into slabs as needed.', smell: 'carbolic and tallow', taste: 'carbolic and tallow, and a long afternoon of regret' },
          flatirons: { name: 'flatirons', also: 'irons, iron, flatiron', cls: 'Prop', of: 'iron', size: [18, 9, 13], kg: 3, many: true, desc: 'A row of black flatirons warming on a shelf over the boilers, each heavier than it has any reason to be.' },
          twine_knife: { name: 'twine knife', also: 'knife, blade', is: 'knife', desc: 'A short hooked knife on a nail by the door, for cutting the twine on bundles of linen. Sharp enough to make you careful.' },
          starch_tin: { name: 'starch tin', also: 'tin, starch', is: 'tin', desc: 'A tin of laundry starch with a picture of a swan on it, as stiff and white as the collars it makes.' }
        }
      },

      service_yard: {
        terrain: 'yard',
        listen: 'water dripping from the laundry vent, and the market beyond the archway',
        smell: 'coal, steam from the laundry vent and frozen dustbins',
        things: {
          yard_dustbins: { name: 'dustbins', also: 'dustbin, bins, bin', cls: 'Container', of: 'iron', size: [50, 50, 70], kg: 10, holds: 80, lid: true, many: true, take: false, fixedText: 'They are frozen to the cobbles and full of the Aurora’s potato peelings.', desc: 'A row of dented dustbins by the kitchen door, lids on, with a hotel cat’s footprints going from one to the next like a cat checking its investments.' },
          coal_heap: { name: 'coal heap', also: 'heap, coal, coal pile, coal dust, dust', cls: 'Fixture', of: 'coal', size: [300, 200, 120], kg: 3000, desc: 'A heap of coal against the wall under a lid of snow, black where the shovel has bitten into it.', verbs: { dig: 'You dig into the coal heap. Coal, all the way down, and now your hands are black.', climb: 'The coal slides out from under your boots with a sound like a crowd applauding, and you are back where you started.' } },
          coal_shovel: { name: 'coal shovel', also: 'shovel, spade', is: 'spade', of: 'iron', size: [25, 10, 110], kg: 2.5, desc: 'A broad coal shovel standing in the heap, its blade worn thin and bright at the edge.' },
          laundry_door: { name: 'laundry door', also: 'door, hotel wall', is: 'door', desc: 'The laundry door in the back wall of the Aurora: green planks, a brass bell-pull nobody pulls, and a little window gray with steam.' },
          yard_arch: { name: 'archway', also: 'arch, arch to the market', cls: 'Fixture', of: 'stone', size: [400, 100, 500], kg: 1e5, desc: 'The archway back to Market Hall, its keystone painted HOTEL DELIVERIES, its walls scraped to the brick at the height of a van’s side.' },
          laundry_van: { name: 'laundry van', also: 'van, vans, laundry vans', cls: 'Fixture', of: 'steel', size: [180, 450, 220], kg: 1800, desc: 'An old laundry van with AURORA painted on its side in curly letters, its windshield frosted solid and its tires sunk in the snow. It loads here twice a week, when it starts.', under: { text: 'You crouch and look under the van. Among the icicles, a teaspoon, dropped from some tray and kicked out here.', reveals: 'aurora_spoon', again: 'Only icicles and an oil stain.' }, verbs: { kick: 'You kick a tire. It is frozen to the yard and does not even notice.' } },
          aurora_spoon: { name: 'teaspoon', also: 'spoon, silver spoon', is: 'spoon', of: 'silver', hidden: true, desc: 'A silver-plated teaspoon with AURORA engraved on the handle, a little bent. Feliks would count it.' },
          bottle_crates: { name: 'bottle crates', also: 'crates, crate, empties, bottles', is: 'crate', many: true, take: false, fixedText: 'They are stacked six high and frozen together.', desc: 'Wooden crates of empty bottles stacked by the kitchen door, waiting for the brewer’s dray, each bottle wearing a little cap of snow.' }
        }
      },

      corridor: {
        terrain: 'corridor',
        listen: [{ if: 'ch>=2', say: 'voices along the corridor, and the broken door of room nine creaking on its one hinge' }, 'radiators knocking, and somewhere along the corridor a clock'],
        smell: 'floor polish, radiator dust and cold air from the stairs',
        things: {
          runner: { name: 'worn carpet', also: 'carpet, runner, threads, path', is: 'rug', size: [200, 3000, 1], kg: 50, desc: 'A long carpet runner, red once, worn to the threads in a path down the middle by a century of guests going to bed and coming down to breakfast.' },
          brass_numbers: { name: 'brass numbers', also: 'numbers, number', cls: 'Fixture', of: 'brass', size: [8, 1, 10], kg: 0.05, many: true, desc: 'Brass numbers screwed to every door, polished by somebody every morning: 5, 6, 7, 8 and so on down to the corner. The 7 has lost a screw and hangs a little tipsy.' },
          corridor_stairs: { name: 'stairs', also: 'staircase, stair, landing', is: 'stairs', desc: 'The stairs, up to the top floor and down to the lobby, with a landing window on the half-turn.' },
          line_of_light: { name: 'line of light', also: 'line, light under the door, lamplight', cls: 'Substance', of: 'light', size: [80, 1, 1], kg: 0, desc: [{ if: 'ch>=2', say: 'No line of light under any door now; only the gray of morning along the floor, and the broken frame at the end of the corridor.' }, { say: 'A thin line of lamplight under the door at the east end, steady. Whoever is in there is awake.' }] },
          sconces: { name: 'wall lamps', also: 'sconces, sconce, lamps', cls: 'Light', of: 'brass', size: [15, 15, 30], kg: 2, many: true, lit: true, take: false, fixedText: 'They are wired into the wall.', desc: 'Brass wall lamps with pleated silk shades, one between every two doors, giving just enough light to find a keyhole by.' },
          fire_bucket: { fill: 'sand', name: 'fire bucket', also: 'bucket, sand', is: 'bucket', desc: 'A red fire bucket of sand on a hook by the stairs, with FIRE painted on it and a cigarette end planted in the sand like a little flag.' },
          linen_cupboard: { name: 'linen cupboard', also: 'cupboard, press', is: 'cupboard', desc: 'A tall linen cupboard between the doors, its shelves stacked with folded sheets and smelling of lavender bags.', smell: 'lavender and starch', found: { text: 'Behind the sheets on the top shelf: a candle stub, kept there by some chambermaid for nights when the lights go.', reveals: 'candle_stub', again: 'Only sheets and lavender.' } },
          candle_stub: { name: 'candle stub', also: 'candle, stub', is: 'candle', hidden: true, desc: 'A stub of white candle, two inches long, with a bit of wick left. A chambermaid’s insurance.' },
          splinters: { name: 'splinters', also: 'splinters of the frame, wood chips', cls: 'Substance', of: 'wood', size: [100, 50, 1], kg: 0, many: true, desc: [{ if: 'ch>=2', say: 'Splinters of the door frame of room nine all over the carpet at the east end, pale new wood against the old red.' }, { say: 'There is nothing broken here. Every door is shut and whole, and the carpet is swept.' }] }
        }
      },

      our_rooms: {
        terrain: 'bedroom',
        listen: 'the radiators knocking like someone wanting to be let in, and the market roofs creaking under snow',
        smell: 'clean linen, coal stove and camphor',
        things: {
          radiators: { name: 'radiators', also: 'radiator', is: 'radiator', many: true, desc: 'Two iron radiators painted silver, knocking and gurgling in turns, as if conducting a long conversation in a code of their own.', sound: 'Knock. Knock-knock. A long gurgle. Knock. If it is a code, it is not one you have been issued.' },
          washstands: { name: 'washstands', also: 'washstand, basins, basin, jug, jugs', cls: 'Fixture', of: 'marble', size: [80, 50, 90], kg: 40, many: true, desc: 'Two marble-topped washstands with a china jug and basin on each, the water in the jugs with a skin of ice on it.' },
          room_windows: { name: 'windows', also: 'window', is: 'window', many: true, desc: 'Two tall windows over the snowy roofs of the market, the glass ferned with frost.', view: 'Through the frost: the market’s long glass roof under snow, chimneys smoking, and beyond them the cathedral, black against a slightly less black sky.' },
          connecting_door: { name: 'connecting door', also: 'door', is: 'door', desc: 'The door between the two rooms, propped open with a brass doorstop shaped like a hedgehog. Somebody at the Aurora thought it would be comforting.' },
          tile_stove: { name: 'tile stove', also: 'stove, stove lamp', is: 'stove', of: 'tile', desc: 'A tall tile stove in the corner, green and glossy, warm to lean on. A little red lamp at its foot shows it is lit — Feliks’s doing.', smell: 'warm tiles and coal' },
          wardrobe: { is: 'wardrobe', desc: 'A walnut wardrobe with a mirror in its door and a smell of mothballs. Wooden hangers jangle when you open it.', found: { text: 'At the back of the wardrobe, on a hook, a silk necktie left by some guest: dark red, with a pattern of tiny swallows.', reveals: 'necktie', again: 'Hangers, and mothballs.' } },
          necktie: { name: 'silk necktie', also: 'necktie, tie', cls: 'Wearable', of: 'silk', size: [8, 1, 140], kg: 0.05, hidden: true, desc: 'A dark red silk necktie patterned with tiny swallows, from a good shop somewhere warmer.' },
          notepaper: { name: 'hotel notepaper', also: 'notepaper, writing paper, letterhead', cls: 'Readable', of: 'paper', size: [15, 21, 1], kg: 0.1, desc: 'A little stack of the Aurora’s notepaper in a leather folder, cream, with a gilt sunrise at the top.', text: 'HOTEL AURORA · ON THE RIVER · VELDE. And nothing else; the rest is for you to write.' },
          fountain_pen: { forms: 'capped', name: 'fountain pen', also: 'pen', is: 'pen', desc: 'A hotel fountain pen[[notepaper| in the notepaper folder]], black, with a nib that has written a great many postcards home.' },
          water_carafe: { name: 'carafe of water', also: 'carafe, water', cls: 'Drink', of: 'water', size: [10, 10, 25], kg: 1.2, endless: true, desc: 'A glass carafe of water on the night table, with a tumbler upside down over its neck like a hat.', drink: 'You pour and drink. Cold, with the faint iron taste of old pipes.' }
        }
      },

      room9: {
        terrain: 'bedroom',
        listen: [{ if: 'ch>=2', say: 'snow hissing on the open sill, and the broken door creaking when the draft moves it' }, 'the radiator ticking as hot as it will go, and the river ice, faintly, through the glass'],
        smell: [{ if: 'ch>=2', say: 'cold tea, snow and splintered wood' }, 'onion soup, hot radiator and someone else’s fear'],
        things: {
          bed: { is: 'bed', desc: [{ if: 'ch>=2', say: 'The bed has been slept on, not in: the cover is still tucked, with a dent in it where somebody lay on top in her clothes and did not close her eyes.' }, { say: 'A narrow bed with the cover tucked tight, not slept in. Somebody here does not mean to sleep.' }], under: 'Under the bed, nothing but [[chamber_pot|a chamber pot and the dust it keeps|dust]].' },
          wardrobe9: { name: 'wardrobe', is: 'wardrobe', desc: 'A wardrobe with its door ajar and nothing in it but hangers. Whoever stays in room nine came with nothing to hang.', found: 'You go through the wardrobe. Hangers, a sheet of lining paper, a mothball. Nothing of hers at all.' },
          radiator9: { name: 'radiator', is: 'radiator', desc: 'The radiator is turned up as far as it goes, so hot it ticks. Somebody who walked a mile across the ice is still cold.', feel: 'hot iron, too hot to keep a hand on' },
          armchair: { is: 'armchair', desc: 'An armchair pushed into the corner where two walls meet, facing the door, at an angle that has nothing to do with comfort and everything to do with seeing who comes in.' },
          bowl: { fill: 'the cold end of somebody’s supper', name: 'china bowl', also: 'bowl', is: 'bowl', desc: 'A white china bowl on the tray, with a gold rim and a skin on what is left in it.' },
          saucer: { name: 'saucer', is: 'plate', size: [14, 14, 2], kg: 0.15, desc: 'A saucer with a gold rim, set a little apart from the cup it belongs to, as if somebody had moved it without thinking.' },
          chamber_pot: { name: 'chamber pot', also: 'pot, potty', cls: 'Container', of: 'porcelain', size: [25, 25, 15], kg: 1.2, holds: 3, desc: 'A porcelain chamber pot with a pattern of forget-me-nots round the rim, empty, clean, and on the whole better not discussed.' },
          boot_jack: { name: 'boot jack', also: 'jack, bootjack, boot', cls: 'Prop', of: 'wood', size: [12, 50, 6], kg: 0.8, desc: 'A wooden boot jack by the door, shaped like a beetle on its back, for pulling off wet boots. Its jaws are damp.' },
          view9: { name: 'view', also: 'river, roofs, far bank', cls: 'View', of: 'ice', size: [99999, 99999, 1000], kg: 1e12, desc: 'From one window, the roofs of the market under snow; from the other, the river, white to the far bank, and the snow in front of the hotel two floors below.' }
        }
      },

      top_floor: {
        terrain: 'office',
        listen: 'the radio room hissing behind its door, and a typewriter going in fits and starts behind the other',
        smell: 'old paper, dust and the hot-valve smell leaking under the PRIVATE door',
        things: {
          travel_counter: { name: 'travel counter', also: 'counter', is: 'counter', desc: 'A long counter with a brass rail and a glass top, under which lie timetables for ships and trains to places no one in Velde can go, yellowed into a kind of map of the impossible.' },
          brochure_rack: { name: 'brochure rack', also: 'rack, brochures', cls: 'Container', of: 'wood', size: [60, 20, 150], kg: 9, holds: 10, take: false, fixedText: 'It is screwed to the wall.', desc: 'A wooden rack of brochures for sunny places: blue sea, white villages, lemon trees. All of them priced, none of them possible.', found: { text: 'Behind the brochures, slipped down to the bottom of the rack: a luggage label for a ship.', reveals: 'luggage_label', again: 'Brochures, and dust behind them.' } },
          brochure: { name: 'brochure', also: 'leaflet, sunny brochure', cls: 'Readable', of: 'paper', size: [10, 21, 0.3], kg: 0.02, in: 'brochure_rack', desc: 'A brochure with a lemon tree on the front, the colors faded to the color of tea.', text: 'COME SOUTH! Seven nights by the warm sea. Sailings weekly. Enquire at the counter. Somebody has written on it, in pencil, very small: ONE DAY.' },
          luggage_label: { name: 'luggage label', also: 'label, ship label', cls: 'Readable', of: 'card', size: [12, 7, 0.1], kg: 0.002, hidden: true, desc: 'A paper luggage label with a red ship printed on it and a hole for the string, never used.', text: 'S.S. MERIDIAN · CABIN · NOT WANTED ON VOYAGE.' },
          sea_poster: { name: 'poster of a blue sea', also: 'poster, blue sea, sea', is: 'painting', of: 'paper', size: [70, 1, 100], kg: 0.3, take: false, fixedText: 'It is pinned flat to the wall and has faded into it.', desc: 'A poster of a sea so blue it makes your eyes ache, a white boat, a woman in a hat looking at it. In Velde in January it reads like a rumor.' },
          manager_door: { name: 'door marked manager', also: 'manager door, manager', is: 'door', desc: 'A door with MANAGER on a brass plate. Behind it a typewriter starts, stops, starts again.' },
          private_door: { name: 'door marked private', also: 'private door, private, wires', is: 'door', desc: 'A door marked PRIVATE in red, with a draft stopper of wires: a whole bundle of cable runs under it and away along the skirting to the window.' },
          roof_ladder: { name: 'ladder', also: 'roof hatch, hatch, roof ladder', is: 'ladder', desc: [{ if: 'ch>=2', say: 'An iron ladder to the roof hatch, which stands open now on a square of sky.' }, { say: 'An iron ladder bolted to the wall, climbing to a roof hatch with its bolts shot against the snow.' }] },
          top_stairs: { name: 'stairs', also: 'staircase, stair', is: 'stairs', desc: 'The stairs down to the second floor. The carpet stops at the top step, as if it had not been told about the travel agency.' },
          globe: { name: 'globe', also: 'world, terrestrial globe', cls: 'Prop', of: 'wood', size: [35, 35, 45], kg: 3, desc: 'A globe on a brass stand, its oceans yellowed to the color of weak tea. Somebody has spun it so often that the equator is rubbed bare.', verbs: { turn: 'You spin the globe. Oceans, continents, the brass meridian ticking past. It stops, as globes in Velde seem to, with the river under your finger.' } },
          date_stamp: { name: 'date stamp', also: 'stamp, stamps, ink pad', is: 'stamp', of: 'rubber', size: [6, 4, 9], kg: 0.2, desc: 'A rubber date stamp on the counter, set to a day in the summer of 1954, when, presumably, somebody last bought a ticket.' }
        }
      },

      konrad_office: {
        terrain: 'office',
        owner: 'konrad',
        listen: 'two telephones not ringing, and the river wind against the window',
        smell: 'cigarette smoke, carbon paper and cold coffee',
        things: {
          travel_counter: { name: 'travel counter', also: 'counter, travel office', cls: 'View', of: 'oak', size: [400, 60, 110], kg: 300, near: true, desc: 'Through the door to the west, the travel counter with its glass top and its yellowed timetables for ships that do not sail from here.' },
          konrad_desk: { name: 'desk', also: 'timetables', is: 'desk', desc: 'A desk buried under timetables, ferry schedules for a ferry that does not run, and a typewriter with a half-written page in it turned face down to the platen.', under: { text: 'Under the desk, among the cigarette ends: a cough sweet in a twist of paper.', reveals: 'cough_sweet', again: 'Cigarette ends, and a paper clip.' } },
          cough_sweet: { name: 'cough sweet', also: 'sweet, lozenge, candy', cls: 'Food', of: 'sugar', size: [2, 2, 1], kg: 0.005, hidden: true, tags: 'food sweet', desc: 'A brown cough sweet in a twist of waxed paper, smelling powerfully of eucalyptus.', smell: 'eucalyptus and menthol', verbs: { eat: 'You suck the cough sweet. Your eyes water; your sinuses stand to attention. You put it back in its paper for later.' } },
          telephones: { name: 'two telephones', also: 'telephones, telephone, phones, phone', is: 'telephone', many: true, take: false, fixedText: 'They are wired in, and Konrad would rather you did not.', desc: 'Two telephones side by side, one black and one cream, as if each service had insisted on its own. Neither is ringing.', on: 'You lift the black one. A long silence, a click, and then nothing. You lift the cream one. Exactly the same nothing, in a different accent.' },
          filing_cabinet: { name: 'filing cabinet', also: 'cabinet, files, three locks', is: 'cupboard', of: 'steel', size: [50, 60, 130], kg: 70, locked: 'ch>=9', lockedText: 'Three locks, three keys, and you have none of them.', desc: 'A gray steel filing cabinet with three locks down its front, one for each drawer, and a dent at kicking height that suggests a temper.' },
          office_window: { name: 'office window', also: 'window', is: 'window', desc: 'A window looking straight down the river at the Linden Bridge: the girders, the barrier, the sentry hut glowing, and the gate in the middle.', view: 'Straight down the river: the Linden Bridge, its barrier and sentry hut, and the gate in the middle, shut.' },
          wall_calendar: { name: 'calendar', also: 'wall calendar', is: 'calendar', take: false, fixedText: 'It is pinned up, and the red rings are Konrad’s business.', desc: 'A calendar on the wall from a shipping line, with the exchange days ringed in red: a few, scattered through the year, each one a little red moon.', text: 'January, with a ship on it, and a few days ringed in red. Nothing written beside any of them.' },
          letter_scales: { name: 'letter scales', also: 'scales, scale, balance', is: 'scales', size: [15, 10, 15], kg: 0.7, owner: 'konrad', desc: 'Brass letter scales with a little pan and a pointer, for weighing what goes into envelopes. Konrad, you suspect, weighs everything.' },
          typewriter: { is: 'typewriter', owner: 'konrad', desc: 'A heavy black typewriter, its ribbon nearly worn through, with a sheet turned face down in the platen. Konrad’s report, presumably, and presumably none of your business.', on: 'You touch a key. It clacks. Konrad’s eyes, if he is here, come up from whatever he is reading.', verbs: { use: 'You touch a key. It clacks. Konrad’s eyes, if he is here, come up from whatever he is reading.' } },
          ashtray: { name: 'ashtray', also: 'ash, cigarette ends', is: 'ashtray', desc: 'A tin ashtray from a shipping line, heaped with the ends of very short cigarettes smoked right down to the fingers.' },
          river_chart: { name: 'river chart', also: 'chart, pins', cls: 'Readable', of: 'paper', size: [100, 1, 70], kg: 0.3, take: false, fixedText: 'It is pinned to the wall, and the pins mean something to someone.', desc: 'A big chart of the river pinned to the wall, with depths and banks and the bridge drawn in, and the far bank left mostly white.', text: 'The Aul from the weir to the old harbor, soundings in fathoms. The far bank is printed in gray and has no names.' }
        }
      },

      radio_room: {
        terrain: 'office',
        owner: 'ines',
        listen: 'the speaker hissing like snow falling on snow, and the valves ticking as they warm',
        smell: 'hot valves, dust and coffee from a flask',
        things: {
          travel_counter: { name: 'travel counter', also: 'counter, travel office', cls: 'View', of: 'oak', size: [400, 60, 110], kg: 300, near: true, desc: 'Through the door to the east, the travel counter, its brass rail catching the amber glow from in here.' },
          equipment: { name: 'rack of equipment', also: 'equipment, valves, bank, cabinets, glowing amber', cls: 'Fixture', of: 'steel', size: [200, 50, 180], kg: 300, desc: [{ if: 'ch=2', say: 'Most of the sets are dark tonight, with the house power off. Only the big receiver still glows, on its own batteries.' }, { say: 'A rack of gray radio equipment up one wall, every face of it set with amber windows and black knobs, every window glowing. It looks like a city at night seen from a plane.' }], behind: { text: 'Behind the rack, where the warm air comes out, a spare valve in a little cardboard sleeve, set there to keep it dry.', reveals: 'spare_valve', again: 'Dust, heat and cable.' } },
          spare_valve: { name: 'spare valve', also: 'valve, tube', cls: 'Prop', of: 'glass', size: [3, 3, 9], kg: 0.03, hidden: true, tags: 'instrument', desc: 'A radio valve in a cardboard sleeve: a little glass bottle with a city of wires inside it and a silvered top like a frosted window.' },
          aerial_wires: { name: 'aerial wires', also: 'aerial, wires, aerials, antenna', is: 'mast', of: 'wire', size: [5, 5, 800], kg: 5, near: true, desc: 'Aerial wires running out through the window frame, where somebody has stuffed the gap with newspaper and a sock, and up onto the roof.' },
          radio_window: { name: 'window', also: 'window frame', is: 'window', desc: 'A narrow window with aerial wires taped across its frame and a sock in the gap where they go out.', view: 'Through the window: roofs, the frozen river, and a long way off, the far bank’s few lights.' },
          battery_lamp: { name: 'battery lamp', also: 'lamp, electric lamp', is: 'flashlight', size: [15, 12, 20], kg: 1.2, lit: true, owner: 'ines', desc: 'A square battery lamp with a wire handle, kept by the set in case the power goes, which in this house, Ines says, is a matter of when.' },
          speaker: { name: 'speaker', also: 'loudspeaker, grille', cls: 'Fixture', of: 'wood', size: [30, 20, 30], kg: 4, desc: 'A loudspeaker in a fretwork box on the shelf, hissing softly. Somebody has drawn a face on the fretwork in pencil.', sound: 'Hiss, like snow falling on snow. Now and then, far down in it, a voice that is not quite there.' },
          spare_headphones: { name: 'spare headphones', also: 'headphones, earphones, headset', is: 'headphones', desc: 'A spare pair of headphones on a hook, their leather pads cracked, their cord wound neatly round them the way Ines winds everything.' },
          coffee_flask: { name: 'coffee flask', also: 'flask, coffee', cls: 'Drink', of: 'coffee', size: [8, 8, 28], kg: 0.9, owner: 'ines', endless: true, desc: 'A battered flask of coffee, the cup unscrewed and standing beside it with a ring of brown at the bottom. Ines’s supply for a broadcast night.', drink: 'You pour a little coffee into the cup and drink it. Strong, sweet and only just warm; Ines makes it to last, not to enjoy.' },
          saucer: { name: 'saucer', also: 'pencil shavings', is: 'plate', size: [14, 14, 2], kg: 0.15, desc: 'A saucer with no cup, full of pencil shavings. Ines sharpens her pencils over it, to a point you could sew with.' },
          morse_key: { name: 'telegraph key', also: 'morse key, tapper, telegraph key', cls: 'Fixture', of: 'brass', size: [10, 6, 5], kg: 0.5, desc: 'A brass telegraph key screwed to the bench, its knob worn black by a thumb. It is not connected to anything tonight; Ines keeps her hand in on it.', verbs: { push: 'Dit. The key clicks under your finger, crisp as a twig.', use: 'You tap out something on the key. It clicks back at you, connected to nothing, which is perhaps as well.' } },
          staff_paper: { name: 'manuscript paper', also: 'staff paper, staff, pages, music paper, manuscript', cls: 'Readable', of: 'paper', size: [21, 30, 0.5], kg: 0.05, owner: 'ines', desc: 'A few loose pages of music paper, five-line staffs ruled across them, all blank. Ines keeps them under the log pad and has not written on them.', text: 'Blank staffs, and a coffee ring.' },
          cardigan: { name: 'spare cardigan', also: 'cardigan, jumper, sweater', cls: 'Wearable', of: 'wool', size: [50, 5, 70], kg: 0.5, owner: 'ines', desc: 'A thick cardigan the color of porridge, hung on the back of the chair, darned at both elbows in a different color.' }
        }
      },

      roof: {
        terrain: 'roof',
        listen: 'the wind with nothing in its way, and the river ice groaning a long way down',
        smell: 'coal smoke from the chimney stacks, snow and the river',
        things: {
          chimney_stacks: { name: 'chimney stacks', also: 'chimneys, chimney, stacks, pots', cls: 'Fixture', of: 'brick', size: [100, 60, 200], kg: 3000, many: true, desc: 'Chimney stacks in a row along the ridge, each with its clay pots smoking gently into the dark, so that the roof feels like the deck of a ship with all its funnels going.', feel: 'warm brick, the only warm thing up here', found: { text: 'In the lee of the biggest stack, under a lip of snow: a tennis ball, gray and bald, lost up here some summer when somebody hit it far too hard.', reveals: 'tennis_ball', again: 'Only snow and soot in the lee of the stack.' } },
          tennis_ball: { name: 'tennis ball', also: 'ball', cls: 'Prop', of: 'rubber', size: [6.5, 6.5, 6.5], kg: 0.06, hidden: true, tags: 'toy', desc: 'An old tennis ball, gray and bald, frozen hard. It has been up here since some summer when somebody on the embankment hit it a great deal too hard.', verbs: { throw: 'You throw the tennis ball. It bounces once, very high, off the frozen roof, and you catch it. Some things work in any weather.' } },
          roof_snow: { name: 'roof snow', also: 'snow, knee-deep snow, drifts', cls: 'Substance', of: 'snow', size: [2000, 2000, 50], kg: 0, desc: 'Knee-deep snow over the whole flat roof, smooth wherever no one has walked, with a crust on top that breaks under your boot like sugar on a pudding.' },
          fire_ladder: { name: 'fire ladder', also: 'fire escape, ladder, iron ladder', cls: 'Fixture', of: 'iron', size: [50, 10, 1000], kg: 200, desc: 'An iron fire ladder going down over the edge to the southeast, past room nine’s window. Its rungs are furred with frost except where hands have been.' },
          roof_hatch: { name: 'roof hatch', also: 'hatch', cls: 'Fixture', of: 'wood', size: [80, 80, 10], kg: 25, desc: 'The roof hatch, open on the yellow square of the travel office below, with the top of a ladder showing.' },
          river_below: { name: 'frozen river', also: 'river, aul, ice, bridge, linden bridge, line, line of poles, marker poles', cls: 'View', of: 'ice', size: [99999, 99999, 300], kg: 1e12, desc: 'The whole frozen river laid out below you in the dark, white from bank to bank: the Linden Bridge to the south with the gate a black bar in its middle, and the marker poles going out like stitches toward Mill Island.' },
          far_bank: { name: 'far bank', also: 'customs house, warehouses, lit window, window, east bank', cls: 'View', of: 'stone', size: [99999, 2000, 1500], kg: 1e12, desc: 'Across the ice, the far bank: a long black line of warehouses, and straight opposite, the old customs house, square and dark, with one window lit.', far: 'the customs house: one lit window on the second floor, a curtain, nobody' },
          mill_island_view: { name: 'Mill Island', also: 'mill island, island, mill', cls: 'View', of: 'gravel', size: [5000, 3000, 1000], kg: 1e12, proper: true, desc: 'Mill Island, a dark spit in the middle of the river with the stump of a mill and the slant of a boathouse roof.' },
          coping_stone: { name: 'loose coping stone', also: 'stone, coping, coping stone', is: 'stone', size: [30, 15, 8], kg: 6, desc: 'A coping stone that has come loose from the parapet and been set to one side by somebody careful, in case it should fall on a guest.' },
          boot_scraper_roof: { name: 'boot scraper', also: 'scraper, boot', cls: 'Fixture', of: 'iron', size: [30, 10, 15], kg: 4, desc: 'An iron boot scraper by the hatch, so that whoever comes up to see to the chimneys does not bring the roof back down with them.' }
        }
      }
,

      // ================================================ THE RIVER
      embankment: {
        terrain: 'street',
        listen: 'chestnuts splitting on the brazier, and the river ice speaking, a long low note that runs away toward both banks',
        smell: 'roasting chestnuts, charcoal smoke and the clean iron smell of the ice',
        things: {
          iron_lamps: { name: 'iron lamps', also: 'lamps, lamp, lampposts, lamppost, lamp posts', cls: 'Light', of: 'iron', size: [40, 40, 400], kg: 200, many: true, lit: true, take: false, fixedText: 'They are bolted to the parapet and have been for a century.', desc: 'Iron lamps on tall posts along the parapet, cast with dolphins round their feet as though the river had once been the sea. Each one lights a round of snow and a round of ice beneath it.' },
          warehouses: { name: 'far bank', also: 'warehouses, warehouse, customs house, east bank, window lit, dark line', cls: 'View', of: 'stone', size: [99999, 2000, 1500], kg: 1e12, desc: 'Across the white, a long dark line of warehouses, and straight opposite the old customs house, square-shouldered, with one window lit. A mile away, and another country.', far: 'the customs house: a flagpole with nothing on it, rows of dark windows, and one lit' },
          aurora_front: { name: 'Aurora’s river face', also: 'aurora, hotel, river face, river front', cls: 'View', of: 'stone', size: [4000, 100, 2000], kg: 1e9, proper: true, near: true, desc: 'Across the road, the Aurora’s whole river face: five stories of cream stone, iron balconies, the tall dark windows of the salon on the ground floor, lamplight in a scatter of rooms above.' },
          embankment_wall: { name: 'embankment wall', also: 'wall, stone wall, rope marks, ropes, rope, old rope', cls: 'Fixture', of: 'stone', size: [5000, 100, 400], kg: 1e7, desc: 'The embankment wall, big gray blocks going down into the ice, grooved here and there where a century of mooring ropes have rubbed the stone into smooth channels. No rope on it now but what somebody brings.' },
          brazier_grate: { name: 'brazier grate', also: 'grate, half-barrel, grill', cls: 'Fixture', of: 'iron', size: [50, 50, 5], kg: 6, desc: 'The iron grate across the top of Kasia’s half-barrel, glowing dull red at the bars, chestnuts popping on it one by one like a slow applause.', feel: 'too hot to touch, and the heat comes off it all the way up to your elbows', fixedText: 'It is red-hot, and it is Kasia’s.' },
          bench: { name: 'bench', also: 'iron bench, seat', is: 'bench', of: 'iron', desc: 'An iron bench facing the river, so cold you can feel it through two coats. Someone has carved two initials and a heart into the armrest, and someone else has tried to scratch them out.', verbs: { sit: 'You sit. The cold comes up through the slats at once, and the river lies there in front of you like a page nobody has written on.' } },
          carved_initials: { name: 'carved initials', also: 'initials, heart, carving, armrest', cls: 'Fixture', of: 'iron', size: [10, 1, 6], kg: 0, desc: 'Two initials and a heart cut into the paint of the bench, and scratched over by somebody else so that only the heart is still certain.' },
          snow_drifts: { name: 'snowdrifts', also: 'drifts, drift, snow', cls: 'Substance', of: 'snow', size: [500, 200, 60], kg: 0, desc: 'Snow banked against the parapet in drifts, with a crust the wind has polished. Kasia’s boot prints go round her brazier in a little worn circle.' },
          gulls: { name: 'gulls', also: 'gull, seagulls, birds', cls: 'Fixture', of: 'feather', size: [200, 50, 40], kg: 3, many: true, desc: 'A row of gulls standing on the ice below the parapet, all facing the wind, waiting for Kasia to drop a chestnut. They have been waiting all winter and expect to wait longer.', fixedText: 'They step out of reach, with dignity.', sound: 'A thin peevish crying, like rusty hinges.' },
          dropped_chestnut: { name: 'dropped chestnut', also: 'chestnut shell, shell, husk', cls: 'Prop', of: 'wood', size: [3, 3, 2], kg: 0.01, hidden: true, desc: 'A burst chestnut shell, black on the outside and pale gold inside, dropped in the snow and frozen there.' },
          gutter: { name: 'gutter', also: 'curb, kerb, road, roadway', is: 'road', desc: 'The road between the embankment and the hotel, packed snow over cobbles, with the gutter frozen into a little glacier of its own.', found: { text: 'In the frozen gutter at your feet, among the cinders: a burst chestnut shell, dropped and stepped on.', reveals: 'dropped_chestnut', again: 'Cinders and ice.' } },
          steps_down: { name: 'river steps', also: 'stone steps, steps down, set, set of steps', is: 'stairs', of: 'stone', desc: 'Stone steps going down through the parapet to the river, cut for boatmen, their treads drifted over and glassed with ice where the river meets them.' }
        }
      },

      bridge_west: {
        terrain: 'bridge',
        listen: 'the sentry stamping his feet, the stove ticking in its hut, and the wind singing very high in the girders',
        smell: 'stove smoke, frost on iron and a whiff of boot polish from the sentry',
        things: {
          girders: { name: 'iron girders', also: 'girders, girder, rivets, span', cls: 'Fixture', of: 'iron', size: [2000, 50, 800], kg: 1e6, many: true, desc: 'The bridge’s iron girders arch overhead in a long row of rivets, every rivet capped with frost, painted green once and now mostly the color of winter. At either bank the stone arches from the postcards still wade out into the ice. What stood between them went down in the war, and the engineers put it back in iron.', sound: 'You tap a girder. The whole bridge takes the note and carries it out over the ice, faint and long.' },
          stove_pipe: { name: 'stovepipe', also: 'stove, pipe, chimney, smoke', is: 'stove', of: 'iron', size: [15, 15, 200], kg: 10, take: false, fixedText: 'It belongs to the sentry hut and to the sentry.', desc: 'The tin stovepipe of the sentry hut, crooked, with a little hat on top and a thread of smoke coming out of it that the wind takes at once toward the far bank.' },
          bridge_lamps: { name: 'bridge lamps', also: 'lamps, lamp, floodlight', cls: 'Light', of: 'iron', size: [40, 40, 400], kg: 150, many: true, lit: true, take: false, fixedText: 'They are bolted to the girders.', desc: 'Lamps along the bridge rail, and a floodlight on the barrier turned on the gate, so that the iron bars throw long striped shadows back toward you across the snow.' },
          deck: { name: 'bridge deck', also: 'deck, planks, roadway, road', is: 'road', of: 'wood', desc: 'The deck of the bridge, oak planks under packed snow, with a single path stamped down the middle from the barrier to the gate.' },
          notice_board: { name: 'notice', also: 'board, notice board, regulations', cls: 'Readable', of: 'wood', size: [60, 3, 80], kg: 6, take: false, fixedText: 'It is screwed to the hut.', desc: 'A board of printed regulations screwed to the side of the hut, half of it gone gray with the weather.', text: 'BRIDGE CLOSED. NO PERSON TO APPROACH THE GATE EXCEPT BY ORDER. NO SIGNALING. NO PHOTOGRAPHY. NO LOITERING. NO ITEMS TO BE PASSED. Someone has added in pencil, very small: NO HOPE.' },
          river_below: { name: 'river below', also: 'ice, river, aul', is: 'river', of: 'ice', desc: 'Through the railing, a long way down, the frozen river, white and ribbed, with the bridge’s shadow lying across it like a fallen ladder.' },
          east_view: { name: 'east bank', also: 'far side, far bank, other side, east', cls: 'View', of: 'stone', size: [99999, 2000, 1500], kg: 1e12, desc: 'Past the gate, the same bridge going on to another barrier and another hut, and beyond them the East bank: warehouses, a church, a tram you can see but cannot hear.', far: 'another barrier, another sentry, and the same flags in a different order' },
          gate_far: { name: 'gate in the middle', also: 'gate, grille, bars, iron bars', cls: 'View', of: 'iron', size: [1200, 20, 400], kg: 1e5, desc: 'Out in the middle of the bridge, the gate: a grille of iron bars from rail to rail, striped by the floodlight, shut. From here it looks small enough to step through. It is not.' },
          sentry_cigarette: { name: 'cigarette end', also: 'cigarette, butt, cigarette butt', cls: 'Prop', of: 'paper', size: [3, 1, 1], kg: 0.001, hidden: true, desc: 'A cigarette end smoked right down to the fingers and flicked into the snow, the kind a sentry smokes behind his hand.' },
          snow_bank: { name: 'snow bank', also: 'snowbank, drift, snow, stamps, stamping, boot prints', cls: 'Substance', of: 'snow', size: [300, 100, 50], kg: 0, desc: 'A bank of snow shoveled against the foot of the barrier, stamped and pitted.', found: { text: 'In the stamped snow by the barrier, a cigarette end, flicked away by someone not supposed to be smoking.', reveals: 'sentry_cigarette', again: 'Only stamped snow.' } }
        }
      },

      bridge_gate: {
        terrain: 'bridge',
        listen: 'boots stamping on both sides of the bars, and the wind going through the gate in a long whistle',
        smell: 'cold iron, frost, and somewhere on the other side, coffee',
        things: {
          chain: { name: 'chain', also: 'padlock, links, door, narrow door, little door', cls: 'Fixture', of: 'iron', size: [10, 10, 100], kg: 8, desc: 'A heavy chain wound through the narrow door in the bars and locked with a padlock the size of a fist, both of them white with frost.', feel: 'cold enough to take the skin off your fingers', fixedText: 'It is the gate’s chain, and the gate is not yours.' },
          far_barrier: { name: 'far barrier', also: 'other barrier, striped barrier, other sentries, sentries', cls: 'View', of: 'wood', size: [600, 20, 120], kg: 200, near: true, desc: 'On the far side of the bars, a barrier striped in the other side’s colors, and sentries who stand exactly as yours do, stamping their feet, pretending not to look.' },
          sky_east: { name: 'sky in the east', also: 'sky, dawn, tin, east, tin sky', cls: 'View', of: 'air', size: [99999, 99999, 99999], kg: 0, desc: [{ if: 'ch>=5', say: 'The sky in the east, over the far bank, has gone the color of tin, and then a little warmer, the way tin goes when you hold it near a candle.' }, { say: 'The sky over the far bank, low and colorless.' }] },
          tobacco_tin: { name: 'tobacco tin', also: 'tin, snuff tin', is: 'tin', hidden: true, desc: 'A flat tobacco tin, empty, with a picture of a sailor on the lid rubbed almost away by a thumb. Dropped here on some other exchange morning and never claimed.', smell: 'old tobacco, faintly' },
          gate_railing: { name: 'bridge railing', also: 'railing, rail, rails', cls: 'Fixture', of: 'iron', size: [2000, 10, 110], kg: 1000, desc: 'The iron railing of the bridge, frost-furred, running up to the gate on either side and stopping against it as if it had walked into a wall.', under: { text: 'You crouch. In the snow at the foot of the railing, against the bars, a flat tobacco tin, frozen in.', reveals: 'tobacco_tin', again: 'Only frozen snow against the bars.' } },
          gate_shadows: { name: 'bar shadows', also: 'shadows, shadow, stripes', cls: 'Substance', of: 'light', size: [600, 600, 1], kg: 0, desc: 'The floodlight behind you throws the shadows of the bars across the snow toward the far side, so that both ends of the bridge are striped alike.' }
        }
      },

      ice: {
        terrain: 'ice',
        listen: 'the ice speaking under you, a long low note that goes away toward both banks, and your own breath',
        smell: 'nothing at all, a cold so clean it has no smell',
        things: {
          marker_poles: { name: 'marker poles', also: 'poles, pole, markers, line, rope, ropes', cls: 'Fixture', of: 'wood', size: [5, 5, 200], kg: 6, many: true, desc: 'Birch poles stuck in the ice every twenty paces, a rag tied to the top of each, marking the line the boatmen trust; whatever rope you follow out here follows them. The rags are stiff with frost and point all one way, downwind.', fixedText: 'They are frozen into the river, and you would not want to move them out here.' },
          ribs: { name: 'ribbed ice', also: 'ribs, ridges, ice ribs, surface, river, aul, frozen river, steps, footing', cls: 'Substance', of: 'ice', size: [1000, 1000, 30], kg: 0, desc: 'The ice is ribbed like sand at low tide where the wind has worked it, white on top and green-black in the cracks.' },
          crack: { name: 'crack', also: 'cracks, fissure, split', cls: 'Fixture', of: 'ice', size: [500, 2, 30], kg: 0, desc: 'A long crack running across your path, healed over with new ice as clear as window glass. Under it, if you look, something dark moves: the river, still going about its business.', verbs: { jump: 'You hop over the crack. The ice says something about it, low and long, and then thinks better of it.' } },
          frozen_leaf: { name: 'frozen leaf', also: 'leaf, linden leaf', cls: 'Prop', of: 'leaf', size: [6, 7, 0.1], kg: 0.001, hidden: true, tags: 'keepsake', desc: 'A heart-shaped leaf frozen into the top of the ice, then chipped free: a linden leaf, by its shape, blown out over the river last autumn from some tree that is still standing.' },
          bubbles: { name: 'bubbles', also: 'bubble, air bubbles, white bubbles', cls: 'Fixture', of: 'ice', size: [30, 30, 30], kg: 0, many: true, desc: 'White bubbles caught in the ice in columns, like the beads of a necklace dropped in water and frozen as they fell.', found: { text: 'Among the bubbles near the surface, a leaf frozen flat. You chip it free with a fingernail.', reveals: 'frozen_leaf', again: 'Only bubbles, going down into the dark.' } },
          banks_view: { name: 'both banks', also: 'banks, bank, aurora, hotel, mill island, island', cls: 'View', of: 'stone', size: [99999, 99999, 1000], kg: 1e12, desc: 'Behind you, the embankment lamps and the Aurora’s cream face; ahead, the dark lump of Mill Island and its broken mill. Off to the right, the bridge, and the gate a black bar across it.' }
        }
      },

      mill_island: {
        terrain: { like: 'riverbank', ground: 'gravel' },
        listen: 'the wind in the dead reeds, and the mill wheel’s ice creaking as the river tries to turn it',
        smell: 'frozen reeds, old wet timber and the faint tar smell of the boathouse',
        things: {
          ruined_mill: { name: 'ruined mill', also: 'ruin, ruins, mill house, millhouse, stones', cls: 'Fixture', of: 'stone', size: [800, 600, 500], kg: 1e6, desc: 'The stump of the old mill: three walls of rough stone with no roof, a doorway full of snow, and the axle hole of the wheel looking out at the river like an empty eye socket.', found: { text: 'In a crack between the stones of the mill wall, where some child once hid treasure: a millstone chip, worked smooth on one face by a hundred years of grinding.', reveals: 'millstone_chip', again: 'Only frost in the crack now.' } },
          millstone_chip: { name: 'millstone chip', also: 'chip, millstone', cls: 'Prop', of: 'stone', size: [6, 4, 2], kg: 0.1, hidden: true, tags: 'keepsake stone', desc: 'A chip of millstone, gray and grainy, with one face polished glassy by a century of grinding the river’s flour.' },
          reeds: { name: 'dead reeds', also: 'reeds, reed, rushes, bulrushes', is: 'grass', of: 'grass', size: [300, 100, 150], kg: 5, many: true, desc: 'Dead reeds standing in the ice round the island, bleached pale gold, rattling together in the wind like people who have been talking about you.', sound: 'A dry whispering, all of it at once.' },
          gravel: { name: 'gravel', also: 'shingle, stones, pebbles', cls: 'Substance', of: 'gravel', size: [500, 500, 20], kg: 0, desc: 'Gravel and shingle under the snow where the island rises out of the river, frozen into one stone.' },
          sagging_roof: { name: 'boathouse roof', also: 'boathouse, sagging roof, roof', cls: 'View', of: 'wood', size: [1000, 600, 400], kg: 3000, near: true, desc: 'The boathouse, sagging in the middle like an old horse, its planks gone silver, a gap in the boards on the river side with a glint of brass in it.' },
          two_banks: { name: 'both banks', also: 'banks, bank, aurora, customs house, windows, far bank, river, aul, frozen river', cls: 'View', of: 'stone', size: [99999, 99999, 1000], kg: 1e12, desc: 'From here, both banks at once. West, the Aurora’s whole river face, lamplit. East, the customs house, close enough to count its windows. The river between, white, and the bridge to the south with its gate.' },
          willow: { name: 'pollard willow', also: 'willow, tree', is: 'tree', desc: 'A pollard willow at the island’s point, its head a fist of whips, the only tree in the middle of the river. Children used to swim out to it in summer, from both banks.' }
        }
      },

      boathouse: {
        terrain: { like: 'barn', floor: 'wood' },
        listen: 'wind fingering the gaps in the planks, and the boats on their trestles creaking as they cool',
        smell: 'tar, old fish, frozen rope and wood that has been wet for a hundred years',
        things: {
          boats: { name: 'upturned boats', also: 'boats, boat, rowboats, hulls, trestles', cls: 'Fixture', of: 'wood', size: [150, 500, 80], kg: 120, many: true, desc: 'Rowing boats upturned on trestles, their bottoms tarred black and their names painted on the bows in letters you have to crouch to read.', under: { text: 'Under the nearest boat, in the dry dark under its thwarts: a fishing float, red and white, cracked.', reveals: 'fishing_float', again: 'Only tar drips and dry leaves.' } },
          boat_names: { name: 'boat names', also: 'names, bows, lettering', cls: 'Readable', of: 'wood', size: [100, 1, 20], kg: 0, many: true, take: false, fixedText: 'They are painted on the bows.', desc: 'The names on the bows, flaking.', text: 'SWALLOW. ANNA-MARIA. GOOD HOPE. And one with no name at all, only a painted star.' },
          fishing_float: { name: 'fishing float', also: 'float, bobber', cls: 'Prop', of: 'cork', size: [3, 3, 12], kg: 0.02, hidden: true, tags: 'keepsake', desc: 'A cork fishing float painted red and white, cracked down one side, from the summers when people fished from this island off both banks.' },
          oars: { name: 'oars', also: 'oar, paddles', cls: 'Prop', of: 'wood', size: [15, 5, 280], kg: 4, many: true, take: false, fixedText: 'They are racked and frozen to the rack.', desc: 'A rack of oars against the wall, their blades split and their leathers stiff as boot soles.' },
          nets: { name: 'nets', also: 'net, fishing nets', is: 'net', many: true, take: false, fixedText: 'They are frozen together into one great stiff wad.', desc: 'Fishing nets hung from the rafters, stiff with frost, so that they hold their shapes like gray lace.' },
          gap_in_planks: { name: 'gap in the planks', also: 'gap, planks, boards, wall, lookout, watch', cls: 'Fixture', of: 'wood', size: [40, 5, 60], kg: 0, desc: 'A gap where two planks have rotted out of the river wall, just at eye height, so that the river and the far bank show through it like a picture in a frame.' },
          distant_banks: { name: 'distant banks', also: 'river, aul, banks, aurora, customs house, windows, window, gilt sign, salon windows, corner window', cls: 'View', of: 'stone', size: [99999, 99999, 1000], kg: 1e12, desc: 'Through the gap in the planks, far off and small: the Aurora’s cream face with its rows of windows on one side of the river, the customs house on the other. Too far to make out anything with the naked eye.' },
          tar_pot: { fill: 'tar, as hard as stone', name: 'tar pot', also: 'tar, pot, tar bucket', cls: 'Container', of: 'iron', size: [25, 25, 30], kg: 4, holds: 10, desc: 'An iron pot of boat tar gone hard as stone, with a brush frozen upright in it.', smell: 'pine tar and smoke' },
          lantern_hook: { name: 'boatman’s lantern', also: 'lantern, storm lantern', is: 'lantern', lit: false, desc: 'A storm lantern on a nail by the door, its glass sooty, its wick dry. The boatmen used it to come and go across the ice at night.' },
          rafters: { name: 'rafters', also: 'rafter, beams, ceiling', cls: 'Fixture', of: 'wood', size: [600, 20, 20], kg: 200, many: true, desc: 'The rafters sag in the middle like the roof outside, and something lives up there: there are pellets on the floor under the crossbeam, and a gray feather.' }
        }
      }

    },

    // what they are like with things, for taking, asking and trading (keepers-world.js: Person)
    traits: {
      konrad: { hobbies: 'maps; other people’s mistakes', vices: 'black coffee and too many cigarettes', favorites: 'map coffee', notice: 0.85, theft: 'fierce', generous: -2 },
      feliks: { hobbies: 'clocks; the hotel’s history', vices: 'sweets behind the desk', favorites: 'clock sweet', notice: 0.8, generous: 1 },
      dorota: { hobbies: 'flowers in every room; old books', vices: 'pretty things she cannot afford', favorites: 'flower keepsake', notice: 0.8 },
      ines: { hobbies: 'the radio; morse at speed', vices: 'coffee and sugar, in that order', favorites: 'instrument pencil', notice: 0.75, generous: 1 },
      rosa: { hobbies: 'singing; flowers from admirers', vices: 'a drink between sets', favorites: 'flower pretty', notice: 0.65, theft: 'laughs' },
      sasha: { hobbies: 'photographs; the darkroom', vices: 'a drink to steady the hands', favorites: 'picture keepsake', notice: 0.85, generous: 1 },
      kasia: { hobbies: 'roasting chestnuts; counting coins', vices: 'a pipe in the cold', favorites: 'coin food', notice: 0.8, generous: -1 },
      emil: { hobbies: 'books, and the people who read them', vices: 'buying more books than he sells', favorites: 'book paper', notice: 0.55, generous: 1 },
      pavel: { hobbies: 'the number 7 tram; dumplings', vices: 'a pipe at the terminus', favorites: 'food coin', notice: 0.6, theft: 'laughs', generous: 1 },
      mila: { hobbies: 'tea; the violin', vices: 'sweets from her pocket', favorites: 'tea instrument', notice: 0.7 },
      teodor: { hobbies: 'poetry; patience', vices: 'none he admits to', favorites: 'book flower', notice: 0.75 }
    },
    people: {
      konrad: {
        role: 'the head of Aurora Travel',
        attitude: -1,
        likes: 'coffee tobacco matches map',
        dislikes: 'toy sweet',
        smell: 'cheap tobacco, carbon paper and cold coffee',
        height: 'about your height, and twice as broad',
        self: '@konrad: I sell holidays nobody can take to people who aren’t allowed to go. I’m very good at it.\nThen he looks at the door, as he always does.',
        weather: 'He does it without interest.\n@konrad: Weather is something that happens to other people’s plans.',
        knows: {
          feliks: '@konrad: Feliks was carrying suitcases in this building before I could walk. I trust him the way you trust a wall: until the day it falls on you.',
          dorota: '@konrad: Madam Dorota rents me the top floor, asks no questions, and charges me for the coal. Best arrangement in Velde.',
          ines: '@konrad: Ines has the best ears in the city and the neatest hand. She hums when she thinks. I’ve asked her not to.',
          rosa: '@konrad: Rosa sings in the bar.\nHe leaves it at that, very deliberately.',
          sasha: '@konrad: Sasha photographs things he shouldn’t and drinks more than he can. Both will get him into trouble one day.',
          kasia: '@konrad: Kasia sees more of the river than my whole office. I have never once managed to pay her for it.',
          emil: '@konrad: The bookseller plays chess by post with the far bank. Every move is read by three services before it arrives. Emil doesn’t seem to mind.',
          pavel: '@konrad: The tram driver keeps better time than the Bureau. And asks fewer questions.',
          mila: 'Konrad’s jaw sets.\n@konrad: She is my responsibility until she is on that plane. After that she is nobody’s.',
          teodor: '@konrad: The Directorate’s man has stood at the gate for fifteen years. He is polite. Politeness is a weapon like any other.'
        },
        gift: {
          coffee_flask: { say: 'Konrad unscrews the cup, sniffs, and hands the flask back.\n@konrad: That’s Ines’s. I wouldn’t dare.', att: 2, keep: false },
          tobacco_tin: { say: 'Konrad turns the tin over and looks at the sailor on the lid for a while. He puts it in his pocket and says nothing at all, which from Konrad is gratitude.', att: 12 },
          sweet: { say: 'Konrad looks at the sweet as though it might be a listening device, and gives it back.', att: -1, keep: false },
          '*': { say: 'Konrad weighs it in his palm, as he weighs everything, and nods once.', att: 3 }
        },
        react: {
          thank: 'Konrad grunts and goes back to counting the exits.',
          wave: 'Konrad lifts two fingers from the desk. That is all the wave you are getting.'
        },
        topics: {
          scar: { label: 'The scar', nouns: 'scar, cheek, cheekbone, scarred', secret: 1, deflect: 'Konrad touches the pale line on his cheekbone without seeming to notice, and asks you a question about something else.', say: '@konrad: A boxing match at cadet school. A long time ago. I lost it, and losing it taught me more than any fight I ever won.' },
          travel: { label: 'Aurora Travel', nouns: 'aurora travel, travel agency, agency, brochures, holidays, holiday', say: '@konrad: Aurora Travel sells a great many brochures and no tickets. The brochures are very good. The man who prints them thinks he’s in the tourist business, and he’s happier for it.' },
          velde: { label: 'Velde', nouns: 'velde, city, town, west bank', say: '@konrad: Velde is a city with its back to a wall and its face to a river. Everybody in it is watching somebody.\nThere is no particular bitterness in it.' },
          cigarettes: { label: 'His cigarettes', nouns: 'cigarettes, cigarette, smoking, smoke, tobacco', say: '@konrad: I smoke them right down. My first sergeant told me a man who wastes tobacco wastes everything. The habit stuck.' },
          cabinet: { label: 'The filing cabinet', nouns: 'cabinet, filing cabinet, three locks, locks, files', say: '@konrad: Three locks, because two wasn’t enough. If you ever see it open, leave the room.' }
        }
      },

      feliks: {
        role: 'the night porter',
        attitude: 1,
        likes: 'food sweet tea keepsake clock',
        dislikes: 'dust',
        smell: 'brass polish, pipe tobacco and starch',
        height: 'a little shorter than you, and very straight',
        self: '@feliks: There’s not much to tell about a night porter, I’m afraid. I came, I stayed, the hotel kept me.\nHe makes it sound like the best thing that ever happened to anyone.',
        weather: '@feliks: Snow is good for a hotel. People stay in and order tea.',
        knows: {
          konrad: '@feliks: Mr. Konrad pays the top floor’s rent on the first of every month, in cash, and he is always civil to the maids. Which is more than can be said for some.',
          dorota: 'Feliks straightens a little.\n@feliks: Madam keeps the house exactly as the master liked it. It’s an honor to keep it with her.',
          ines: '@feliks: Miss Ines takes her coffee sweet enough to stand a spoon in, and she has never once been rude to a porter.',
          rosa: '@feliks: Miss Rosa sings the old songs better than anyone since before the bridge. I stop at the bar door to listen, when the desk allows.',
          sasha: '@feliks: I knew Sasha’s father. He photographed every wedding in this hotel for thirty years. The boy has his father’s eye, and none of his tidiness.',
          kasia: '@feliks: Kasia, across the road, has watched this door for longer than I’ve kept it. We nod to each other every morning. Thirty winters of nods, it’s been.',
          emil: '@feliks: The bookseller on Linden Square once sold me a book of knots. I still use three of them.',
          pavel: '@feliks: The night tram driver is a sound man. He brings the late guests to the corner and never lets one off in the wrong place.',
          mila: 'Feliks’s face goes careful.\n@feliks: The guest in nine is a guest of the house. The house looks after its guests.',
          teodor: '@feliks: I’ve seen the gentleman at the gate from the embankment on exchange mornings, the way everybody has. He looks like a man who doesn’t sleep.'
        },
        gift: {
          pocket_watch: { say: 'Feliks opens the watch, holds it to his ear, and listens with his eyes closed. He sets it by the lobby clock and gives it back, wound.\n@feliks: A watch like that deserves to know the time.', att: 8, keep: false },
          aurora_spoon: { say: 'Feliks takes the spoon, straightens it between two fingers, and tucks it into his breast pocket.\n@feliks: I had it down as broken. The house is grateful.', att: 15 },
          handkerchief: { say: 'Feliks looks at the A in the corner and smiles under the mustache.\n@feliks: One of the house’s. I’ll see it gets home.', att: 10 },
          sweet: { say: 'Feliks accepts it with a little bow and slips it into his jacket.\n@feliks: For the small hours. An old man needs encouragement.', att: 12 },
          '*': { say: 'Feliks thanks you very correctly and puts it behind the desk, where it will be kept safe until you ask for it.', att: 4 }
        },
        react: {
          thank: 'Feliks bows from the neck, very slightly, the bow of a man who has been thanked by dukes and porters and likes them equally.',
          wave: 'Feliks touches the braid on his cap.'
        },
        topics: {
          bellboy: { label: 'When he was a bellboy', nouns: 'bellboy, boy, fourteen, first day, first job', say: '@feliks: On my first day I dropped a countess’s hatbox down the stairwell. The head porter made me carry it up and down all afternoon, until I stopped dropping things. I haven’t dropped anything since.' },
          mustache: { label: 'The mustache', nouns: 'mustache, moustache, whiskers', say: '@feliks: The mustache came with the job, like the cap. The head porter before me had one, and the one before him. A porter without a mustache is only a man standing near a door.' },
          elevator: { label: 'The elevator', nouns: 'elevator, lift, cage, driving the lift', say: '@feliks: The elevator is older than I am, and it must be driven like a tram, with feeling. It sulks in cold weather. It sulks in warm weather too, but differently.' },
          guests: { label: 'Famous guests', nouns: 'guests, famous guests, visitors, celebrities', say: 'Feliks will not name names.\n@feliks: I’ll say only that a great tenor once sang in the bath in room twelve so loudly the guests in eleven paid extra. And a general once left without his trousers. The house was discreet on both occasions.' },
          piano_nights: { label: 'What he does at four in the morning', nouns: 'four in the morning, small hours, nights, after hours, empty bar', secret: 2, deflect: '@feliks: A night porter does a great many things at four in the morning. Most of them polishing.', say: 'Feliks looks at the carpet.\n@feliks: When the bar is empty at four, I sometimes pick out a tune on the piano. With one finger. I can’t read music. I’ve been learning the same waltz for eleven years.' }
        }
      },

      dorota: {
        role: 'the owner of the Aurora',
        attitude: 0,
        likes: 'flower book tea keepsake pretty',
        dislikes: 'dust tobacco',
        smell: 'lily of the valley',
        height: 'a little taller than you, in her heels',
        self: '@dorota: I’m an old woman who keeps a hotel, dear. There’s nothing more to me than that.\nHer smile suggests otherwise.',
        weather: '@dorota: In Velde one does not complain of winter. It’s the only thing that comes every year without fail.',
        knows: {
          konrad: '@dorota: Mr. Konrad is a most reliable tenant. He pays on time, and he doesn’t let his visitors use the front stairs. I don’t ask what he does. In this city, one learns not to.',
          feliks: 'Dorota softens.\n@dorota: Feliks has been the soul of this house since before I came to it. The house would forget its own name without him.',
          ines: '@dorota: Ines is a sweet, serious girl who works too late and eats too little. I send a tray up on broadcast nights, whether it’s wanted or not.',
          rosa: '@dorota: Rosa sings very well and should not smoke. I’ve told her so. She doesn’t listen, which is as it should be at forty.',
          sasha: '@dorota: Sasha’s father photographed my husband for that picture on the mantel. The son is a good boy who should go home earlier.',
          kasia: '@dorota: Kasia and her brazier were on the embankment before I came to the Aurora, and they’ll be there after. One sends her out a bowl of soup on the coldest nights.',
          emil: '@dorota: Emil keeps me in novels. He always knows, before I do, which one I shall want next.',
          pavel: '@dorota: I haven’t ridden a tram in years. But the driver of the Number Four touches his cap to me when he passes, and I find that I like it.',
          mila: '@dorota: Konrad’s guests are Konrad’s business, dear. I wouldn’t presume.',
          teodor: '@dorota: Everybody on this bank knows the gentleman at the gate by sight, dear. That’s all anybody knows.'
        },
        gift: {
          pressed_flower: { say: 'Dorota holds the pressed flower up to the light and turns it a little.\n@dorota: What a pretty thing.\nShe lays it between the pages of her novel, very carefully.', att: 10 },
          jet_bead: { say: 'Dorota looks at the bead and touches her collar.\n@dorota: That’s from a dress of mine. From a sad year. Thank you for finding it.\nShe puts it in the dish with the hairpins.', att: 8 },
          dance_card: { say: 'Dorota opens the little card and reads the names down the side, and closes it again.\n@dorota: Those were very good parties. I was a very good dancer, once.', att: 12 },
          tobacco: { say: 'Dorota looks at it as if it had said something rude, and hands it back.', att: -2, keep: false },
          book: { say: 'Dorota looks at the spine and reads the first line.\n@dorota: I shall give it a chapter.\nIn her mouth it sounds like a great honor.', att: 10 },
          '*': { say: 'Dorota thanks you graciously and sets it on the mantel, exactly so.', att: 4 }
        },
        react: {
          thank: 'Dorota inclines her head. It is the gesture of a woman who has been thanked by better people than you and found all of them charming.',
          wave: 'Dorota lifts one hand, rings flashing.'
        },
        topics: {
          pearls: { label: 'Her pearls', nouns: 'pearls, earrings, pearl', say: 'Dorota touches one earring.\n@dorota: They were my mother’s, and my grandmother’s. They’ve been sold twice in hard winters, and bought back twice in better ones.' },
          staff: { label: 'Her staff', nouns: 'staff, maids, maid, cook, waiters, servants', say: '@dorota: Eleven maids, two cooks, a barman, a boy, and Feliks. I know every one of their birthdays, dear, and their mothers’ names, and which of them is courting whom.' },
          novel: { label: 'Her novel', nouns: 'novel, book, reading, johannes, sea captains, saga', say: '@dorota: It’s about four generations of sea captains, all called Johannes. It’s very bad, and I shall finish it. I have never in my life left a book unfinished.' },
          teaspoons: { label: 'The teaspoons', nouns: 'teaspoons, teaspoon, spoons, silver, inventory', say: '@dorota: The Aurora had a hundred and forty-four teaspoons when my husband bought it, and it has a hundred and forty-four now. Feliks counts them on Sundays.' },
          patience: { label: 'Patience', nouns: 'patience, cards, solitaire, card game', secret: 1, deflect: 'Dorota smiles.\n@dorota: An old woman must have some secrets, dear.', say: 'Dorota lowers her voice.\n@dorota: I play patience in the evenings, and I cheat outrageously. I have done for forty years, and I’ve never once felt sorry.' }
        }
      },

      ines: {
        role: 'the radio operator',
        attitude: 1,
        likes: 'coffee sweet instrument pencil food',
        dislikes: 'noise',
        smell: 'hot valves and coffee',
        height: 'shorter than you, and slight',
        self: '@ines: I’m a post-office girl with good ears who got lucky. I listen to the far bank all night so that nobody else has to.',
        weather: '@ines: Snow’s good for listening. It quiets everything down, and the far bank comes in clearer.',
        knows: {
          konrad: '@ines: Konrad hired me because I was fast, and keeps me because I’m careful. I’m not sure which of those he values more.',
          feliks: 'Ines smiles.\n@ines: Feliks brings me a biscuit at midnight on broadcast nights and pretends he was passing.',
          dorota: '@ines: Madam sends trays up on broadcast nights, and she’s always kind. She has never once asked what I do up here.',
          rosa: '@ines: I can hear Rosa through two floors when the heating pipes are quiet. She’s better than anything on the air.',
          sasha: '@ines: Sasha tried to photograph me at the set once, so I unplugged his flash. We’re friends now. More or less.',
          kasia: '@ines: Kasia sells me chestnuts at half price because I’m too thin. I don’t argue.',
          emil: '@ines: The bookseller lends me old radio manuals from before. I read them the way other people read novels.',
          pavel: '@ines: The night tram goes under my window at a quarter past every hour. I set my clock by its bell.',
          mila: '@ines: I’ve never met the guest in nine. I don’t ask about Konrad’s guests.',
          teodor: '@ines: I’ve only ever seen the man at the gate in Sasha’s pictures. He looks like he’s listening for something too.'
        },
        gift: {
          spare_valve: { say: 'Ines holds the valve up to the lamp, checks the pins, and fits it into the rack with a little click.\n@ines: You have no idea how hard those are to get on this side.', att: 15 },
          pencil: { say: 'Ines tests the point on her thumb and adds it to the jar.\n@ines: A radio operator can never have too many pencils.', att: 10 },
          sweet: { say: 'Ines eats it at once, guiltily, like a schoolgirl.', att: 12 },
          '*': { say: 'Ines thanks you, puzzled but pleased, and finds it a place on the shelf among the manuals.', att: 4 }
        },
        react: {
          thank: 'Ines ducks her head and goes pink.',
          wave: 'Ines waves back with her pencil.'
        },
        topics: {
          braid: { label: 'Her braid', nouns: 'braid, hair, plait', say: '@ines: I haven’t cut it since I was twelve. The one time I did, I cried for a week. I wear it over my shoulder so the headphones don’t catch it.' },
          post_office: { label: 'The post office', nouns: 'post office, telegraph, telegrams, counter work', say: '@ines: I sat behind the telegraph counter at the central post office for four years, taking down weddings and funerals and the price of pigs. It was very good practice for listening to the far bank.' },
          coffee: { label: 'Her coffee', nouns: 'coffee, flask, sugar', say: '@ines: Four sugars on broadcast nights, two the rest of the time. Anybody who thinks that’s too many has never sat up till dawn with a hissing speaker.' },
          cold: { label: 'The cold up here', nouns: 'cold, cardigan, warm, heating, draft', say: '@ines: This is the coldest room in the Aurora, because of the aerial gap in the window. I’ve stuffed it with newspaper, a sock, and once, in desperation, a sandwich.' },
          motorcycle: { label: 'What she is saving for', nouns: 'saving, savings, money, motorcycle, plans, future', secret: 2, deflect: '@ines: Oh — rent. Mostly rent.\nShe goes back to her log.', say: 'Ines goes pink.\n@ines: I’m saving for a motorcycle. With a sidecar. I’ve already picked it out, and I go and look at it in the shop window every Sunday.' }
        }
      },

      rosa: {
        role: 'the singer at the Blue Bar',
        attitude: 0,
        likes: 'flower drink pretty matches keepsake',
        dislikes: 'book paper',
        smell: 'face powder, cigarette smoke and plum brandy',
        height: 'your height in her heels',
        self: '@rosa: I sing for my supper, darling, and the supper isn’t very good.\nShe taps the unlit cigarette against her palm.',
        weather: '@rosa: Cold weather’s good for business. People come in from it to be sad somewhere warm.',
        knows: {
          konrad: '@rosa: Konrad tips badly and listens well. I’ve known worse combinations.',
          feliks: '@rosa: The old porter stands in the doorway when I sing the waltzes and pretends he’s checking the lamps.',
          dorota: '@rosa: Madam comes to the door of the bar sometimes, when I play the old ones. She never stays to the end.',
          ines: '@rosa: The little radio girl upstairs is the only person in this hotel who keeps worse hours than I do.',
          sasha: 'Rosa rolls her eyes.\n@rosa: Sasha sleeps on my bar three nights a week. I charge him for it in photographs.',
          kasia: '@rosa: Kasia brings me hot chestnuts in a twist of newspaper between sets, and she won’t take money from a singer.',
          emil: '@rosa: The bookseller comes in once a year, on his birthday, and asks for one song. He leaves before it’s finished.',
          pavel: '@rosa: I take the last Number Four home. The driver hums along with whatever I sang last.',
          mila: 'Rosa shrugs.\n@rosa: I don’t know any guest in nine, darling. In my line of work it pays not to.',
          teodor: '@rosa: I’ve seen him at the gate on exchange mornings. A tall man in a hat. He looks like he’s heard all my songs.'
        },
        gift: {
          lipstick: { say: 'Rosa uncaps the lipstick, looks at the color, and laughs.\n@rosa: It isn’t mine. But it’s exactly my shade, and the girl who lost it has excellent taste.', att: 12 },
          rosas_matches: { say: 'Rosa takes back her matches with a nod.\n@rosa: I light my own.', att: 4 },
          flower: { say: 'Rosa tucks it in beside the silk one in her hair and looks at herself in the gray mirror. She approves.', att: 12 },
          book: { say: 'Rosa turns it over and hands it back.\n@rosa: I read music, darling. Not books.', att: -1, keep: false },
          '*': { say: 'Rosa takes it with a little theatrical curtsey and puts it on top of the piano.', att: 4 }
        },
        react: {
          thank: 'Rosa blows you a kiss without looking up from the keys.',
          wave: 'Rosa waves the unlit cigarette like a conductor’s baton.'
        },
        topics: {
          gown: { label: 'The green gown', nouns: 'gown, dress, green gown, green dress', say: '@rosa: This gown was made the summer before the bridge closed, for a girl who never came to collect it. I bought it from the dressmaker for nearly nothing, and I’ve had it taken in and let out ever since.' },
          silk_flower: { label: 'The flower in her hair', nouns: 'flower in her hair, silk flower, hair, her hair', say: '@rosa: A singer must have one thing people remember. Mine’s the flower. I have seven of them, and I wear a different one each night, and nobody has ever noticed.' },
          unlit: { label: 'The unlit cigarette', nouns: 'cigarette, unlit cigarette, smoking, smoke', say: '@rosa: I gave up smoking four years ago, for my voice. I’ve held the same brand of cigarette every night since, unlit, because my hands don’t know what else to do.' },
          blue_bar: { label: 'The Blue Bar', nouns: 'blue bar, bar, barman, customers, drinkers', say: '@rosa: The Blue Bar is the only room in Velde where nobody asks what you do. I’ve sung here eleven years and been asked twice. Both times by men who weren’t asking.' },
          real_name: { label: 'Her real name', nouns: 'real name, name, stage name, rosa', secret: 1, deflect: '@rosa: Rosa is the only name that matters after dark.', say: 'Rosa laughs.\n@rosa: I was christened Bronisława. Which is a fine name for an aunt, and no name at all for a singer.' }
        }
      },

      sasha: {
        role: 'the photographer',
        attitude: 1,
        likes: 'drink picture food keepsake',
        dislikes: 'dust',
        smell: 'developer, cigarettes and plum brandy',
        height: 'a head taller than you, and all elbows',
        self: '@sasha: I’m a photographer. That’s a man who stands where other people are looking, and looks somewhere else.',
        weather: 'He squints at the sky like a light meter.\n@sasha: No good for pictures.\nWhich is what he says about every sky.',
        knows: {
          konrad: '@sasha: Konrad once paid me for passport pictures of six men who didn’t exist. Paid very promptly, too.',
          feliks: '@sasha: Feliks carried my father’s camera cases up those stairs for thirty years. He still asks after the camera as if it were a person.',
          dorota: '@sasha: My father photographed Madam’s husband for the picture on her mantel. She paid twice the price and sent a cake.',
          ines: 'Sasha grins.\n@sasha: Ines once unplugged my flash in the middle of a shot. I’ve respected her ever since.',
          rosa: '@sasha: Rosa lets me sleep on the end of her bar and charges me in photographs. She has more pictures of herself than the Bureau has.',
          kasia: '@sasha: Kasia is the best-informed woman in Velde and the worst subject. She won’t stop moving.',
          emil: '@sasha: Emil sells me old photography books from the far bank. I can’t afford them. I buy them anyway.',
          pavel: '@sasha: I photographed the Number Four going over the square in the snow once. Pavel asked for a copy. He keeps it in his lunch tin.',
          mila: '@sasha: No idea who you mean.\nIt is the tone of a man who knows exactly.',
          teodor: '@sasha: I’ve photographed the man at the gate on every exchange morning for years. He always looks straight at the lens. Hardly anybody does.'
        },
        gift: {
          goat_print: { say: 'Sasha laughs out loud.\n@sasha: That goat was the best customer I ever had.\nHe puts the print in his breast pocket.', att: 12 },
          dog_print: { say: 'Sasha looks at the dog for a long while.\n@sasha: That was my father’s dog.\nHe puts the print away carefully.', att: 10 },
          drink: { say: 'Sasha accepts it with the gratitude of a man who has been cold since November.', att: 12 },
          '*': { say: 'Sasha turns it over, looking at the way the light falls on it.\n@sasha: Thank you.\nIt sounds as though he means to photograph it later.', att: 4 }
        },
        react: {
          thank: 'Sasha tips his flat cap back with one finger.',
          wave: 'Sasha raises his camera and pretends to take your picture.'
        },
        topics: {
          stubble: { label: 'The stubble', nouns: 'stubble, beard, shave, shaving', say: 'Sasha rubs his jaw.\n@sasha: I’ve been meaning to shave since Tuesday. But the light’s been good in the mornings.' },
          goat: { label: 'The goat', nouns: 'goat, goat picture, goat print, passport goat', say: '@sasha: A farmer once brought a goat to the studio for a passport photograph. Perfectly seriously. It sat better than most brides, and the farmer paid in cheese.' },
          brandy: { label: 'His drinking', nouns: 'drinking, brandy, drink, plum brandy', say: '@sasha: I drink exactly as much as my father did, which was a great deal. I’m trying to do it less well.' },
          light: { label: 'Light', nouns: 'light, good light, the light, morning light', say: '@sasha: The light in Velde in January is the color of dishwater. Once a winter, on a clear morning, it turns gold for half an hour. I’ve lived my whole life for those half hours.' },
          dark: { label: 'The dark', nouns: 'dark, afraid, fear, scared, darkness', secret: 2, deflect: '@sasha: Nothing scares a photographer except an empty wallet.', say: 'Sasha’s voice goes very quiet.\n@sasha: I’m afraid of the dark. Which is a terrible thing in a man who works in a darkroom. I keep the red lamp on even when I don’t need it.' }
        }
      },

      kasia: {
        role: 'the chestnut seller',
        attitude: 0,
        likes: 'food drink tobacco coin',
        dislikes: 'pretty',
        smell: 'charcoal smoke and roast chestnuts',
        height: 'barely up to your shoulder',
        self: '@kasia: I’m an old woman with a brazier and two good eyes. That’s all the city needs to know.',
        weather: 'Kasia sniffs the air like a dog.\n@kasia: More snow before morning. My knees have never been wrong.',
        knows: {
          konrad: '@kasia: The big man from the top floor buys a bag every night and never eats them. Gives them to his men, I suspect. I charge him double.',
          feliks: '@kasia: The porter and I have nodded to each other across that road every morning for thirty winters, and never once spoken. It’s a very good friendship.',
          dorota: '@kasia: The lady of the hotel sends out soup on the worst nights. Good soup is good soup, no matter who sends it.',
          ines: '@kasia: The radio girl’s too thin. I give her chestnuts at half price, and she lets me, which shows sense.',
          rosa: '@kasia: The singer’s a good girl with a bad cough and a worse taste in men.',
          sasha: '@kasia: The photographer pointed his camera at me once, and I pointed my tongs at him. We’ve understood each other ever since.',
          emil: '@kasia: The bookseller is an old fool who reads. I’m fond of him.',
          pavel: '@kasia: The tram driver rings his bell twice when he passes the embankment. He’s done it since we were both young.',
          mila: 'Kasia shrugs.\n@kasia: I see a great many people go by. I keep most of them to myself.',
          teodor: '@kasia: I sell chestnuts to the sentries on this side. The sentries on that side would buy them too, if they could. And the tall man in the hat lifted it to me once, across a mile of ice.'
        },
        gift: {
          tobacco_tin: { say: 'Kasia snatches the tin, sniffs it, finds it empty, and keeps it anyway for her coins.', att: 10 },
          coin: { say: 'Kasia bites the coin, out of habit, and drops it in her apron pocket.\n@kasia: That’s the price of one chestnut.\nShe gives you one.', att: 6 },
          chestnut_cone: { say: 'Kasia looks at her own chestnuts, offered back to her, and laughs until she coughs.', att: 3, keep: false },
          pretty: { say: 'Kasia looks at it with deep suspicion and gives it back.\n@kasia: What would I do with that?', att: -1, keep: false },
          '*': { say: 'Kasia looks it over, decides it might be useful one day, and stows it under the stall.', att: 4 }
        },
        react: {
          thank: 'Kasia waves her tongs, which means you are welcome and also go away.',
          wave: 'Kasia lifts her tongs.'
        },
        topics: {
          sentries: { label: 'The sentries', nouns: 'sentries, sentry, soldiers, guards, boys on the bridge', say: '@kasia: The boys on the bridge are farm boys from the south who’ve never seen a river freeze. I feed them like a grandmother, and I learn everything.' },
          gloves: { label: 'Her gloves', nouns: 'gloves, fingerless gloves, hands, ash, fingers', say: 'Kasia holds up her hands in their black fingerless gloves.\n@kasia: Knitted them myself, thirty winters ago. I’ve darned them so often there’s no wool left in them. Only darning.' },
          gulls: { label: 'The gulls', nouns: 'gulls, gull, seagulls, birds', say: '@kasia: The gulls are the only creatures in Velde who cross the river whenever they like. I don’t hold it against them. But I don’t feed them either.' },
          tongs: { label: 'Her tongs', nouns: 'tongs, iron tongs', say: '@kasia: These tongs were my mother’s. I’ve used them to turn chestnuts, mend fences, and see off two burglars and a tax inspector.' },
          dancing: { label: 'When she was young', nouns: 'young, youth, dancing, dancer, girl, past', secret: 1, deflect: '@kasia: I was never young. I was born old, and I sell chestnuts.', say: 'Kasia gives it up with enormous reluctance.\n@kasia: I danced in the chorus at the old Apollo Theater, before the bridge. Best legs on the West bank. You tell anyone, and I’ll deny it with my tongs.' }
        }
      },

      emil: {
        role: 'the bookseller',
        attitude: 1,
        likes: 'book paper keepsake tea',
        dislikes: 'food drink',
        smell: 'old paper, glue and pipe tobacco',
        height: 'about your height, and round',
        self: '@emil: I’m a bookseller. That’s a man who keeps other people’s memories on shelves and charges rent for them.',
        weather: '@emil: Weather is a fine thing to read about in a warm shop.',
        knows: {
          konrad: '@emil: The man from Aurora Travel buys detective novels and reads the last chapter first. I consider that a moral failing.',
          feliks: '@emil: Feliks bought a book of knots from me thirty years ago. He comes in once a year to tell me which ones still work.',
          dorota: '@emil: Madam Dorota is my best customer and my most severe critic. She has never left a book unfinished, which I find alarming.',
          ines: '@emil: The radio girl borrows my old radio manuals and brings them back with the corners still sharp. I would trust her with anything.',
          rosa: '@emil: The singer at the Blue Bar knows more old songs than all my songbooks put together.',
          sasha: '@emil: Sasha buys photography books he can’t afford. I let him pay in installments that never quite arrive.',
          kasia: '@emil: Kasia thinks reading is a disease. In fifty years I have never once managed to infect her.',
          pavel: '@emil: The tram driver reads one book a winter. Always a sea story, and always the same one.',
          mila: '@emil: People come into my shop and people go out. I try not to notice which.',
          teodor: 'Emil polishes his spectacles.\n@emil: I’ve seen the man at the gate from a distance, like everyone. He has a good face, for a man in his line of work.'
        },
        gift: {
          poetry_book: { say: 'Emil opens it, sniffs the pages, and closes it again with satisfaction.\n@emil: That’s from my own shelves. I’m glad to have it back, where it can be properly neglected.', att: 6 },
          book: { say: 'Emil reads the title page, the colophon and the first line before anything else. Then, very gravely, as one does for a book:\n@emil: Thank you.', att: 12 },
          food: { say: 'Emil shakes his head.\n@emil: Not near the books, please.\nHe gives it back.', att: -1, keep: false },
          '*': { say: 'Emil looks at it over his spectacles and puts it on the counter beside the black knight.', att: 4 }
        },
        react: {
          thank: 'Emil inclines his bald head, very slightly, the way he would at the end of a game.',
          wave: 'Emil lifts the chess knight in salute.'
        },
        topics: {
          bow_tie: { label: 'The bow tie', nouns: 'bow tie, tie, bowtie', say: '@emil: I tie it every morning in the dark, without a mirror. The day I can’t do that any longer, I shall sell the shop.' },
          poetry: { label: 'Poetry', nouns: 'poetry, poems, poets, verse', say: '@emil: Poetry sells worst and is stolen most. Which tells you all you need to know about poetry.' },
          spectacles: { label: 'His spectacles', nouns: 'spectacles, glasses, eyes, eyesight', say: '@emil: My spectacles are older than the bridge closing, and the lenses came from the far bank. When they finally break, I shall have to learn to read with my fingers.' },
          grandmothers: { label: 'His customers', nouns: 'customers, grandmothers, buyers, readers', say: '@emil: Half my customers are buying back the books their grandmothers read. I’ve learned not to ask which grandmother, or on which side.' },
          unread: { label: 'Books he has not read', nouns: 'unread, read them all, read everything, his reading', secret: 2, deflect: '@emil: A bookseller has read everything. Or at least the first and last pages of everything.', say: 'Emil peers at you over his spectacles.\n@emil: I’ve read perhaps a third of my stock. The other two thirds I know only by smell, which is the more reliable method.' }
        }
      },

      pavel: {
        role: 'the tram driver',
        attitude: 1,
        likes: 'food drink coin tobacco',
        dislikes: 'pretty',
        smell: 'machine oil, wet wool and onions',
        height: 'a little shorter than you, and solid as a post',
        self: '@pavel: I drive the Number Four. That’s all there is to know about me. It’s enough.',
        weather: '@pavel: The rails don’t care what the weather’s doing. Neither do I.',
        knows: {
          konrad: '@pavel: The big man from the hotel rides once a week to the field and back. Always buys a full ticket. I respect that.',
          feliks: '@pavel: The porter at the Aurora has sent me the late guests for thirty years. Never once sent me a drunk.',
          dorota: 'Pavel touches his cap.\n@pavel: The lady at the Aurora is a lady. There aren’t many of those left in Velde.',
          ines: '@pavel: The radio girl waves to me from the top window when the tram passes at night. I ring the bell for her.',
          rosa: '@pavel: The singer takes my last tram home. I like it when she hums.',
          sasha: '@pavel: The photographer took a fine picture of the tram once. I keep it in my lunch tin.',
          kasia: '@pavel: I ring the bell twice when I pass Kasia. She knows why. That’s between us.',
          emil: '@pavel: The bookseller sold me a sea story once. I read it every winter. The ship always sinks, and I’m always surprised.',
          mila: '@pavel: A great many people ride the Number Four. I look at the rails, not the passengers.',
          teodor: '@pavel: The man at the gate rode my tram once, long ago, when the line went across. He tipped.'
        },
        gift: {
          rye_roll: { say: 'Pavel takes his roll back and looks at you sternly.\n@pavel: A man’s lunch is a man’s lunch.', att: 2 },
          tram_coin: { say: 'Pavel drops the coin in his fare box with a nod.\n@pavel: That’ll cover it.', att: 4 },
          food: { say: 'Pavel accepts it gravely and puts it in his lunch tin for the end of the line.', att: 12 },
          '*': { say: 'Pavel takes it without taking his eyes off the rails, and stows it behind the controller.', att: 4 }
        },
        react: {
          thank: 'Pavel rings the bell once. It is his way of saying you are welcome.',
          wave: 'Pavel lifts one gloved hand from the controller.'
        },
        topics: {
          goat: { label: 'The goat', nouns: 'goat, goats, animal', say: '@pavel: The goat got on at Market Hall with a farmer and a ticket. Rode the whole loop looking out of the window, and got off at the field without a word. Best passenger I ever had.' },
          beard: { label: 'His beard', nouns: 'beard, gray beard, whiskers', say: '@pavel: Grew it the winter the heater broke. Never saw a reason to stop.' },
          time: { label: 'Never early', nouns: 'early, late, time, timetable, punctual, never early', say: '@pavel: Never once been early. Early is as bad as late. I’ve been late twice: once for snow and once for a funeral. Both times I apologized to every passenger.' },
          brides: { label: 'Brides and burglars', nouns: 'brides, bride, burglars, burglar, passengers', say: '@pavel: Brides sit at the front and burglars at the back. After thirty-one years I can tell which is which before they reach the step.' },
          free_ride: { label: 'The one he let ride free', nouns: 'free ride, free, fare dodger, rule broken', secret: 2, deflect: '@pavel: Every passenger on the Number Four has a ticket.\nHe looks hard at the rails.', say: 'Pavel is silent a long time.\n@pavel: Once, years ago, I let an old man ride the whole night without a ticket. He had nowhere else to sleep. I’ve never told the depot, and I never will.' }
        }
      },

      mila: {
        role: 'the woman in room nine',
        attitude: 0,
        likes: 'tea food sweet book instrument',
        dislikes: 'tobacco',
        smell: 'carbolic soap and ink',
        height: 'a little shorter than you',
        self: '@mila: I’m a person who counts things. I’ve been counting since I was four. Steps, stars, the seconds between the lights.',
        weather: '@mila: I’ve walked through enough weather this week for a lifetime. I’d like the next lot to be indoors.',
        knows: {
          konrad: '@mila: The Bureau man is careful. I haven’t decided yet whether careful is good.',
          feliks: 'Mila’s face softens.\n@mila: The porter brings me soup, and calls me miss, and asks no questions. I would trust him with my life.',
          dorota: '@mila: I haven’t met the owner of the hotel. I’ve only heard Feliks say Madam, the way other men say Sir.',
          ines: '@mila: I’ve never met the radio operator, but I’d like to. Anyone who listens for a living is worth knowing.',
          rosa: '@mila: I’ve heard the singer through the floor. One of the songs is one my father used to whistle.',
          sasha: '@mila: I don’t know any photographer.',
          kasia: '@mila: I don’t know anybody on this bank. Not really. I’m learning quickly.',
          emil: '@mila: I don’t know the bookseller. Though I like the idea of a bookshop on Linden Square.',
          pavel: '@mila: I’ve never ridden a tram on this side of the river.',
          teodor: 'Mila looks away.\n@mila: Everybody on the far bank knows the Negotiator. And nobody knows him at all.'
        },
        gift: {
          eyepiece: { say: 'Mila turns the brass eyepiece in her fingers and holds it to her eye, looking at nothing, and is quiet for a while. She gives it back.\n@mila: Thank you.\nIt comes out rather too carefully.', att: 12, keep: false },
          tea: { say: 'Mila wraps both hands round it and drinks as if she had forgotten what warm was.', att: 12 },
          food: { say: 'Mila eats it in small neat bites, counting them, you suspect.', att: 10 },
          '*': { say: 'Mila thanks you and sets it neatly on the nearest flat surface, square to the edge.', att: 4 }
        },
        react: {
          thank: 'Mila nods, once, the way people nod who are not used to being thanked.',
          wave: 'Mila lifts a hand, ink on the fingers.'
        },
        topics: {
          spectacles: { label: 'Her glasses', nouns: 'glasses, spectacles, round glasses', say: 'Mila pushes them up her nose.\n@mila: These are my second pair. The first went through the ice a mile out. I walked the rest of the way by the shape of the lamplight.' },
          ink: { label: 'The ink on her fingers', nouns: 'ink, fingers, ink stains, hands', say: 'Mila looks at her fingers.\n@mila: The ink never quite comes off. On my side they can tell a cipher clerk by her hands, across a room.' },
          counting: { label: 'Counting', nouns: 'counting, count, numbers, sums, arithmetic', say: '@mila: I count things when I’m frightened. I’ve been counting a great deal this week. Forty-one steps from the door to the window. Eleven lamps along the embankment. One radiator, very hot.' },
          home: { label: 'Home', nouns: 'home, family, mother, far side, east bank, your side', secret: 1, deflect: '@mila: I don’t talk about home yet. When I do, I’d like it to be somewhere warmer.', say: '@mila: My apartment on the far side had a window over a bakery. I miss the smell of bread at five in the morning more than I expected to miss anything.' },
          skating: { label: 'Skating', nouns: 'skating, skates, skate, ice skating', secret: 1, deflect: 'Mila smiles, very slightly.\n@mila: That’s a long story.', say: 'Mila is almost laughing.\n@mila: I’ve never been able to skate. All my childhood the river froze every winter, and I sat on the bank and watched. I walked a mile of ice in the dark instead. It isn’t the same thing at all.' }
        }
      },

      teodor: {
        role: 'the negotiator at the gate',
        attitude: 0,
        likes: 'book flower tea',
        dislikes: 'tobacco',
        smell: 'cold wool and a faint, old-fashioned shaving soap',
        height: 'a head taller than you, stooping a little',
        self: '@teodor: I’m the man who talks through the bars. I have been for longer than I like to count. I’m good at it because I never forget that the people on both sides are cold.',
        weather: '@teodor: It’s always cold at the gate, whatever the season. Something about the iron.',
        knows: {
          konrad: '@teodor: I know the Bureau’s man by sight, as one does. We have never been introduced. That is the custom.',
          feliks: '@teodor: I remember a porter at the Aurora with a white mustache, from long ago. Is he still there?',
          dorota: '@teodor: The Aurora was the best hotel in Velde when I was a young man. I suppose it still is.',
          ines: '@teodor: I don’t know the name.',
          rosa: '@teodor: I’ve heard there is still singing at the Blue Bar. I’m glad.',
          sasha: '@teodor: There’s a young man who photographs every exchange from the barrier. I always look into the lens. Someone should.',
          kasia: 'Teodor smiles.\n@teodor: There’s an old woman with a brazier on the embankment who has never once failed to be there. I lift my hat to her across the ice.',
          emil: '@teodor: A bookseller on the West bank keeps up a correspondence across the river that is older than most of the sentries. I have always let it through.',
          pavel: '@teodor: I rode the Number Four once, long ago, when it went across. The driver was a young man then.',
          mila: '@teodor: I was told to find her.\nHe leaves it there.'
        },
        gift: {
          book: { say: 'Teodor looks at the book through the bars with real longing.\n@teodor: Books go across on the exchange list or not at all, and this one isn’t on the list.\nHe says it kindly, as if it were his fault.', att: 4, keep: false },
          tea: { say: 'Teodor smiles.\n@teodor: It’s a kind thought. But tea through iron bars goes cold before it arrives.\nHe warms his hands on the idea instead.', att: 4, keep: false },
          '*': { say: 'Teodor shakes his head gently.\n@teodor: The sentries are very particular about anything passing through the bars. I wouldn’t want you to get into trouble on my account.', att: 2, keep: false }
        },
        react: {
          thank: 'Teodor touches the brim of his hat.',
          wave: 'Teodor lifts his hand through the bars, very slightly, the way a man waves who has been told not to.'
        },
        topics: {
          hat: { label: 'His hat', nouns: 'hat, brimmed hat, brim, soft hat', say: 'Teodor touches the brim.\n@teodor: This hat has stood at the gate for most of the exchanges. I take it off for the old people when they cross.' },
          scarf: { label: 'His scarf', nouns: 'scarf, long scarf, muffler', say: '@teodor: It’s gray because everything issued on my side is gray. I’ve worn it so long it has stopped being issued and become mine.' },
          iron: { label: 'The cold at the gate', nouns: 'cold, iron, standing, waiting, mornings', say: '@teodor: One learns to stand at the gate the way a heron stands in a river. Still, and on one foot at a time, and thinking about something else.' },
          his_side: { label: 'His side', nouns: 'his side, east bank, far side, other side, over there', secret: 1, deflect: 'Teodor smiles.\n@teodor: The far side is very like this side. Only facing the other way.', say: '@teodor: My side has the same river, and the same snow, and the same old women selling chestnuts. The only difference I have ever found, in all these years, is which way the people look when they stand on the bank.' }
        }
      }
    },
    items: {
      orders_a: { of: 'paper', size: [21, 30, 0.2], kg: 0.02 },
      orders_b: { of: 'paper', size: [21, 30, 0.1], kg: 0.01 },
      card_left: { of: 'card', size: [7, 10, 0.05], kg: 0.004 },
      card_right: { of: 'card', size: [7, 10, 0.05], kg: 0.004 },
      postcard: { of: 'card', size: [14, 10, 0.05], kg: 0.008 },
      overcoat: { of: 'wool', size: [60, 10, 120], kg: 2.2 },
      fur_hat: { of: 'fur', size: [25, 25, 20], kg: 0.4 },
      viewer: { of: 'steel', size: [9, 6, 2], kg: 0.15 },
      chalk_card: { of: 'card', size: [8, 12, 0.1], kg: 0.005 },
      lens: { of: 'glass', size: [3, 3, 2], kg: 0.05 },
      velde_map: { of: 'paper', size: [20, 12, 1], kg: 0.06 },
      pad_left: { of: 'paper', size: [5, 10, 0.3], kg: 0.005 },
      pad_right: { of: 'paper', size: [5, 10, 0.3], kg: 0.005 },
      notes_a: { of: 'paper', size: [15, 10, 0.05], kg: 0.003 },
      notes_b: { of: 'paper', size: [15, 10, 0.05], kg: 0.003 },
      groups_sheet: { of: 'paper', size: [15, 21, 0.05], kg: 0.004 },
      crank: { of: 'iron', size: [30, 5, 15], kg: 1.2 },
      canister: { of: 'aluminum', size: [2, 2, 3], kg: 0.01 },
      mila_note: { of: 'paper', size: [5, 5, 0.3], kg: 0.002 },
      reader: { of: 'steel', size: [9, 6, 4], kg: 0.2 },
      master_key: { of: 'iron', size: [12, 3, 1], kg: 0.12 },
      rope: { of: 'rope', size: [40, 40, 20], kg: 6 },
      flash_note: { of: 'paper', size: [10, 7, 0.05], kg: 0.002 }
    },

    features: {
      lockers: { of: 'steel', size: [400, 50, 200], kg: 600, also: 'keyhole, keyholes' },
      dep_board: { of: 'wood', size: [400, 10, 150], kg: 200 },
      street_signs: { of: 'tin', size: [50, 1, 15], kg: 1 },
      linden_tree: { of: 'wood', size: [200, 200, 1500], kg: 5000 },
      mail_plane: { of: 'aluminum', size: [1500, 1200, 400], kg: 2000 },
      word_lock: { of: 'brass', size: [8, 3, 10], kg: 0.6 },
      duty_man: { of: 'flesh', size: [50, 40, 120], kg: 85 },
      punch: { of: 'steel', size: [15, 4, 8], kg: 0.4 },
      corner_table: { of: 'marble', size: [70, 70, 75], kg: 45 },
      orion_clock: { of: 'brass', size: [60, 10, 60], kg: 8, also: 'face, clock face, hands' },
      tail: { of: 'flesh', size: [50, 30, 180], kg: 80 },
      stump: { of: 'wood', size: [150, 150, 60], kg: 1500 },
      chess_board: { of: 'wood', size: [40, 40, 3], kg: 2 },
      black_king: { of: 'wood', size: [3, 3, 9], kg: 0.03 },
      chalk_ring: { of: 'chalk', size: [60, 1, 60], kg: 0 },
      laundry_coat: { of: 'cotton', size: [55, 5, 110], kg: 0.8, also: 'collar' },
      candles: { of: 'iron', size: [80, 40, 120], kg: 25 },
      photo_wall: { of: 'paper', size: [400, 2, 200], kg: 6, also: 'captions, caption, frames' },
      glass_plate: { of: 'glass', size: [13, 18, 0.2], kg: 0.1 },
      cables: { of: 'rubber', size: [200, 100, 30], kg: 5 },
      light_table: { of: 'glass', size: [100, 70, 90], kg: 35 },
      owl: { of: 'stone', size: [50, 40, 80], kg: 250 },
      crank_e: { of: 'iron', size: [60, 20, 60], kg: 30 },
      crank_w: { of: 'iron', size: [60, 20, 60], kg: 30 },
      atlas: { of: 'paper', size: [40, 55, 5], kg: 3 },
      salon_windows: { of: 'glass', size: [1500, 20, 300], kg: 800 },
      key_board: { of: 'oak', size: [150, 10, 120], kg: 30 },
      cage_lift: { of: 'brass', size: [150, 150, 230], kg: 900 },
      piano: { of: 'wood', size: [150, 60, 130], kg: 230 },
      husband_photo: { of: 'paper', size: [18, 2, 24], kg: 0.4 },
      writing_desk: { of: 'walnut', size: [90, 50, 100], kg: 40 },
      salon_doors: { of: 'oak', size: [200, 8, 320], kg: 150 },
      lamp_panel: { of: 'brass', size: [40, 5, 25], kg: 3 },
      salon_lamps: { of: 'glass', size: [1500, 20, 300], kg: 800, also: 'wicks, lamp wicks, oil lamps, oil lamp' },
      carts: { of: 'wicker', size: [80, 60, 80], kg: 15 },
      fuse_box: { of: 'iron', size: [40, 15, 50], kg: 12 },
      laundry_chalk: { of: 'chalk', size: [30, 1, 20], kg: 0 },
      shaft_bottom: { of: 'wood', size: [70, 70, 80], kg: 60, also: 'pulley' },
      cart_tracks: { of: 'snow', size: [1000, 10, 3], kg: 0 },
      door9: { of: 'wood', size: [90, 5, 210], kg: 35 },
      beds: { of: 'wood', size: [100, 200, 60], kg: 50 },
      bolt: { of: 'brass', size: [15, 3, 3], kg: 0.3, also: 'keeper, hinge, hinges' },
      window9: { of: 'glass', size: [100, 10, 180], kg: 40 },
      wallpaper: { of: 'paper', size: [300, 1, 260], kg: 2 },
      hatch: { of: 'wood', size: [60, 5, 60], kg: 8, also: 'pulley' },
      tea_tray: { of: 'silver', size: [45, 30, 10], kg: 2, also: 'tray cloth, cloth' },
      receiver: { of: 'steel', size: [60, 40, 35], kg: 30, also: 'needle, frequency' },
      log_pad: { of: 'paper', size: [21, 30, 1], kg: 0.2 },
      prints: { of: 'snow', size: [300, 40, 10], kg: 0, also: 'heels, toes' },
      parapet: { of: 'stone', size: [2000, 40, 60], kg: 20000, also: 'ledge, narrow ledge' },
      brazier: { of: 'iron', size: [60, 60, 70], kg: 25 },
      mooring_ring: { of: 'iron', size: [20, 5, 20], kg: 6 },
      ice_edge: { of: 'ice', size: [99999, 99999, 40], kg: 1e9 },
      railing_flowers: { of: 'leaf', size: [30, 10, 10], kg: 0.1 },
      sentry_hut: { of: 'wood', size: [200, 200, 250], kg: 600 },
      the_gate: { of: 'iron', size: [1200, 20, 400], kg: 8000 },
      spyglass: { of: 'brass', size: [90, 10, 150], kg: 7 },
      mill_wheel: { of: 'wood', size: [500, 150, 500], kg: 4000 }
    },
    // the places, services and doings of Velde that anyone here can be asked about (keepers-world.js: loreOf)
    lore: {
      velde: {
        nouns: 'velde, the city, city, old velde, old town, the old town',
        say: '@{who}: Velde is an old city with the Aul frozen down the middle, one bridge across it, and a gate in the bridge. Most people here have somebody on the other side.',
        by: {
          feliks: '@feliks: Velde was one city when I was a bellboy. It’s two now, but the trams still stop at the same corners and the hotel still faces the river. One keeps to what stays.',
          dorota: '@dorota: In Velde, dear, everyone is very patient. We have had a great deal of practice.',
          ines: '@ines: From the top floor I can hear both halves of Velde at once: church bells through the window, and the far bank through the headphones. Some nights they’re playing the same tune.',
          rosa: '@rosa: Velde used to be one city with one set of songs, darling. Now it’s two cities, and they both still want the old ones.',
          sasha: '@sasha: Velde is the most photographed city nobody ever visits. Every service on both banks has an album of it, and none of them got the light right.',
          kasia: '@kasia: Seventy winters in Velde, every one of them on this bank. I never wanted to leave it. I only wanted the other half back.',
          pavel: '@pavel: Velde is thirty-one years of rails to me. I know it by its points: which stick, which squeal, and which are a disgrace.',
          teodor: '@teodor: Velde is one city. It only has two governments, one bridge, and a gate in the bridge.'
        }
      },
      velde_west: {
        nouns: 'velde west, west, west bank, the west bank, this bank, this side, west velde',
        say: '@{who}: Velde West is this bank: the station, the old town, Castle Hill and the Aurora, all of it looking across the ice at the other half.',
        by: {
          mila: '@mila: In the cipher bureau, Velde West was two words at the top of a file. Now it’s snow and trams and people who look at the far bank when they think nobody is watching.',
          kasia: '@kasia: The West bank is mine, every cobble of it. I’ve sat on it for thirty winters, and I’ll be buried in it, facing the river.',
          teodor: '@teodor: I used to come over to the West bank on Sundays, when it was only the other end of the bridge. It’s just there, past these bars. It might as well be the moon.'
        }
      },
      far_bank: {
        nouns: 'far bank, the far bank, east bank, the east bank, east velde, far side, the far side, other side, the other side, east, over there',
        say: '@{who}: The far bank? A mile of white away: warehouses along the water, the old customs house, and the Directorate’s sentries at their end of the bridge. Close enough to see, and no closer.',
        by: {
          ines: [{ if: 'ines_truth', say: '@ines: My mother is over there. She cleans the broadcasting house at night, and some nights the tune at the end is hers.' }, '@ines: The far bank comes in clearest after midnight, when the snow is down. I know its voices better than I know my neighbors’.'],
          dorota: '@dorota: Everyone in Velde has someone on the other side, dear. One learns not to say who.'
        }
      },
      aul: {
        nouns: 'aul, the aul, river aul, the river aul, river, the river, frozen river, ice, the ice',
        say: '@{who}: The Aul freezes from bank to bank by the new year, a foot thick, and groans all night like an old house. Nobody in Velde goes out on it alone, and nobody goes out on it unroped.',
        by: {
          konrad: [{ if: 'konrad_briefed', say: '@konrad: A mile of ice, in the dark, alone, without a rope. The Aul has drowned better-equipped people than her. She is either very lucky or very good, and I hope it’s the second.' }, '@konrad: The Aul is a wall that thinks it’s a river. Every January it thinks it’s a road, and somebody always believes it.'],
          kasia: '@kasia: The Aul and I have sat facing each other for thirty winters. It groans and I don’t. Every one it ever took went out on it alone.',
          mila: '@mila: A mile of it, in the dark. It talks the whole way, under your feet, like a door in an empty house. I counted my steps so I wouldn’t listen.',
          teodor: '@teodor: When I was young the Aul was only a river. We swam in it in summer from both banks, and nobody asked which.'
        }
      },
      mill_island: {
        nouns: 'mill island, the island, island, boathouse, the boathouse, old boathouse, mill wheel, the mill',
        say: '@{who}: Mill Island is a spit of land in the middle of the Aul: a ruined mill wheel frozen into the ice, and an old boathouse. In winter you can walk to it along the marker poles, roped.',
        by: {
          kasia: '@kasia: Mill Island belongs to nobody, halfway across. The boatmen used to sit in that boathouse and watch the ice. You walk the poles to get there, and you walk them roped.',
          mila: [{ if: 'plan', say: '@mila: From the boathouse on Mill Island you can see both banks at once. My father kept a telescope there, trained on the river. If anyone answers our lamps, that’s where you’ll see it.' }, '@mila: I passed it in the dark: a black hump in the ice and a broken wheel. I didn’t stop. You don’t, out there.']
        }
      },
      linden_bridge: {
        nouns: 'linden bridge, the linden bridge, bridge, the bridge, gate, the gate, bridge gate, gate on the bridge',
        say: '@{who}: The Linden Bridge had lindens all along its railings once. Now it has a gate in the middle and sentries at both ends, and the gate opens for a few minutes at first light, a few times a year.',
        by: {
          konrad: '@konrad: You can see it from my window: a gate in the middle, sentries at each end, and nothing crossing it most of the year. Then on exchange mornings, a few minutes of everything at once.',
          rosa: '@rosa: There’s the bridge, darling, and there’s the song about the bridge. The song is sadder. Ask me for it some night when the bar is quiet.',
          dorota: [{ if: 'confessed', say: '@dorota: We were to be married in the middle of it, at noon. I have looked at it from my window every day since.' }, 'Dorota glances toward the window.\n@dorota: One sees it from every room on the river side, dear. After a while one stops seeing it at all.'],
          teodor: [{ if: 'confessed', say: '@teodor: We were to be married in the middle of it, at noon. I had the ring in my pocket. I have it still.' }, '@teodor: I have stood in the middle of this bridge on every exchange morning for fifteen years, and never once crossed it.'],
          mila: '@mila: Nobody uses it. I walked the ice instead, with the gate lit up off to my left the whole way, like a shop window nobody is allowed into.'
        }
      },
      linden: {
        nouns: 'linden, lindens, linden tree, linden trees, the linden, great linden, the great linden',
        say: '@{who}: The lindens? They stood all along the bridge once, and the biggest in Velde stood in the square. It was cut down the winter the bridge closed. There’s only the one left now, in a little yard on the way up from the station.',
        by: {
          dorota: [{ if: 'confessed', say: '@dorota: They named me for the bridge, I suppose. Somebody over there has a long memory.' }, '@dorota: The lindens on the bridge flowered every June, dear, and the whole river smelled of honey. Nobody under fifty remembers it.'],
          mila: '@mila: LINDEN. Fifteen years of reports in a file, a call sign in five windows, and a name only the Negotiator knows. Not for much longer.'
        }
      },
      linden_square: {
        nouns: 'linden square, the square, square, linden stump, the stump, stump',
        say: '@{who}: Linden Square is the heart of old Velde: the café with the hunter on its clock, the bookshop, the cathedral, the tram stop, and the stump of the great linden in its iron fence.',
        by: {
          feliks: '@feliks: Linden Square was named for its tree, and the tree was cut down the winter the bridge closed. They fenced the stump anyway, as if it might change its mind.',
          pavel: '@pavel: Linden Square, second stop. I ring the bell at the stump, for luck. Nobody ever told me whose.',
          mila: [{ if: 'ch>=4', say: '@mila: I’ve seen it now, at seven in the morning with my hair wet and my heart going. It’s smaller than on my father’s postcards, and the tree is gone.' }, '@mila: I’ve only seen it on my father’s old postcards: a square with a great tree in the middle.'],
          teodor: '@teodor: There was a linden in that square as wide as a cart. I’m told it’s a stump now. I didn’t ask who cut it.'
        }
      },
      market_hall: {
        nouns: 'market hall, the market hall, market, the market',
        say: '@{who}: Market Hall is iron and glass and onions, with stalls out in the snow and a tram stop on the corner. Half of Velde West goes through it before nine.',
        by: {
          pavel: '@pavel: Market Hall corner: the worst points on the line and the best passengers. That’s where the goat got on.',
          kasia: '@kasia: On market days I take my brazier up to the market and charge more. Don’t ask why. I set the price.',
          mila: '@mila: I don’t know this side’s markets. On ours you queue for an hour to be told there are no onions.',
          teodor: '@teodor: Is Market Hall still standing? I bought hot chestnuts on its corner as a boy, from a girl with a very sharp tongue.'
        }
      },
      terminus: {
        nouns: 'field terminus, terminus, the terminus, end of the line, tessel field, the field, field, airfield, the airfield, field gate, mail plane, the mail plane, plane',
        say: '@{who}: Field Terminus is the end of the tram line, out at Tessel Field where the mail plane comes down. There is nothing else out there but snow and a fence.',
        by: {
          pavel: '@pavel: Field Terminus, end of the line: a loop of rail, a tin roof and the airfield fence. I turn her round, eat my onion, and back we go.',
          mila: [{ if: 'ch>=4', say: '@mila: I rode the tram out to it at five in the morning and back again, and never got off. The plane goes from there at eight.' }, '@mila: The plane goes from out there, Konrad says. I haven’t seen it. I haven’t seen anything on this side but ice and this room.']
        }
      },
      number_four: {
        nouns: 'number four, the number four, number 4, tram four, tram no 4, tram 4, no 4, tram, the tram, night tram, the night tram, trams',
        say: '@{who}: The Number Four runs all night and all day: out to the field, Linden Square, Market Hall, and round again. The same driver has had it for thirty years, and he has never once been early.',
        by: {
          dorota: '@dorota: The Number Four used to run right across the bridge and back, dear. Now it goes round and round on this side, like the rest of us.',
          rosa: '@rosa: The Number Four is my carriage home, darling: wooden benches, a stove the size of a hatbox, and a driver who knows all my songs.',
          sasha: '@sasha: The Number Four is the only thing in Velde that comes when it says it will. I’ve photographed it in every weather. It never blinks.',
          mila: [{ if: 'ch>=4', say: '@mila: I rode the whole loop at five in the morning, standing, with my eyes on the back window. The driver never asked me a thing. I could have kissed him.' }, '@mila: I’ve never ridden a tram on this side of the river.'],
          teodor: '@teodor: The Number Four used to come all the way across and ring its bell in the middle of the bridge. On a still morning I can hear it at the bridge road, and I still listen for the bell.'
        }
      },
      tram_lines: {
        nouns: 'snow on the tram lines, tram lines, the tram lines',
        say: '@{who}: An old waltz, from before the bridge closed. Rosa sings it at the Blue Bar most nights, sooner or later.',
        by: {
          rosa: [{ if: 'clue:rosa_songs', say: '@rosa: Second in the order, the drop in the cathedral is clear. Fourth, it isn’t. The rest of the time it’s only a waltz, and a very pretty one.' }, '@rosa: Ah, that one. A waltz about a girl who misses the last tram on purpose. Everybody in Velde knows the tune, and nobody knows the second verse.'],
          mila: '@mila: I don’t know the words. But I think it’s the one my father used to whistle; I’ve heard it through the floor.'
        }
      },
      morse: {
        nouns: 'morse, morse code, telegraph code, dots and dashes, dots, dashes',
        say: '@{who}: Dots and dashes? Every post-office clerk in Velde can read it in their sleep. The rest of us know three letters of it, and hope we never need them.',
        by: {
          ines: '@ines: I could take down Morse in my sleep, and at the post office I sometimes did. It’s the one language both banks still speak exactly the same.',
          dorota: [{ if: 'confessed', say: '@dorota: I learned it from a lamp, one letter a night, that first winter.' }, '@dorota: Dots and dashes? I’m afraid I never learned, dear. My husband sent the telegrams.'],
          mila: '@mila: I read it the way you read print. In the cipher bureau they teach it to you before they show you where the canteen is.'
        }
      },
      aurora: {
        nouns: 'aurora, the aurora, hotel aurora, the hotel aurora, hotel, the hotel',
        say: '@{who}: The Aurora is the grand old hotel on the embankment: five stories of cream stone, iron balconies, and the best view in Velde of a gate nobody can use.',
        by: {
          ines: '@ines: I practically live on its top floor. It creaks all night. I’ve learned which creaks are the radiators and which are Feliks.',
          pavel: '@pavel: The Aurora sends me its late guests at the Market Hall corner, and never once a drunk. That’s the porter’s doing, and the lady’s.',
          teodor: [{ if: 'confessed', say: '@teodor: I have looked across at its windows every night for forty years. Some nights they looked back.' }, '@teodor: I haven’t set foot in the Aurora since I was a young man. From the far bank it looks just the same. Hotels don’t age the way people do.'],
          mila: '@mila: Fifty-one rooms and one porter, and I’ve seen exactly one of them. It’s warm. After the ice, that is all I ask of a building.'
        }
      },
      aurora_travel: {
        nouns: 'aurora travel, travel, travel agency, the travel agency, travel office',
        say: '@{who}: Aurora Travel has the top floor of the hotel: a counter, a poster of a blue sea, and brochures for places nobody in Velde can go. Nobody has bought a ticket there in years.',
        by: {
          feliks: '@feliks: Aurora Travel has the top floor. Mr. Konrad’s visitors mostly use the back stairs, and I don’t ask where they’re traveling.',
          ines: '@ines: I’m next door to it. Nobody has ever come up those stairs to buy a holiday. If anyone did, I think Konrad would sell them one, just to see what happened.',
          emil: '@emil: A travel agency in a city nobody may leave. I have always admired the nerve of it.',
          mila: '@mila: A travel agency that sells no travel. We have one exactly like it on our side. I expect they read each other’s brochures.'
        }
      },
      blue_bar: {
        nouns: 'blue bar, the blue bar, bar, the bar',
        say: '@{who}: The Blue Bar is off the Aurora’s lobby: a zinc counter, a piano with burns on the lid, and Rosa singing the old songs.',
        by: {
          emil: '@emil: I go once a year, on my birthday, and ask for one song. I have never once managed to stay to the end of it.',
          dorota: '@dorota: The bar was my husband’s favorite room. I don’t go in, dear. I listen from the door.',
          sasha: '@sasha: The Blue Bar is where I sleep when I can’t face the walk home. The end stool is mine. Rosa charges rent in prints.',
          mila: '@mila: I’ve only heard it, through the floor of room nine. Someone down there sings the old songs very well.',
          teodor: [{ if: 'confessed', say: '@teodor: I took her dancing there, the summer before, and trod on her feet all evening. She said it didn’t matter.' }, '@teodor: I knew the Blue Bar when I was young. It was blue then too, and somebody was always singing.']
        }
      },
      winter_salon: {
        nouns: 'winter salon, the winter salon, salon, the salon, salon windows, five windows',
        say: '@{who}: The Winter Salon is the long room off the Aurora’s lobby, with five tall windows on the river. It’s shut from the first frost to the thaw; it can’t be heated.',
        by: {
          dorota: [{ if: 'confessed', say: 'Dorota looks down at her hands.\n@dorota: Five windows, five lamps, and one lamp answering. It was the only room in the house where I was still nineteen.' }, '@dorota: The Winter Salon? We shut it from the first frost until the thaw, dear; it can’t be heated. My husband gave dances in it, in the spring.'],
          feliks: '@feliks: The Winter Salon is shut for the season. Madam keeps that key herself, on her own ring. She always has.',
          mila: [{ if: 'ch>=4', say: '@mila: The room with LINDEN’s lamps. I watched its light on the snow from my window, the night I ran.' }, '@mila: I don’t know the room. I’ve been in this house two nights, and most of that behind a bolted door.']
        }
      },
      castle_hill: {
        nouns: 'castle hill, the hill, hill, castle park, the park, park, castle, the castle, observatory, the observatory, the old observatory',
        say: '@{who}: Castle Hill is behind the cathedral: a grassy mound where the castle was, a frozen pond, and the old observatory on top, shut since the bridge closed.',
        by: {
          feliks: '@feliks: There’s nothing up Castle Hill now but snow and the old observatory, shut these forty years. I used to go up there as a boy. Boys go everywhere.',
          emil: '@emil: A mound where the castle was, a pond, and the old observatory, shut since the bridge closed. The man who kept it is my opponent in the window. He writes that he misses the view.',
          mila: [{ if: 'ch>=4', say: '@mila: My father’s hill. I grew up looking at his dome through a telescope from the wrong bank, and this week I finally sat under it.' }, '@mila: My father’s hill. I grew up looking at his old dome through a telescope from the wrong bank.']
        }
      },
      directorate: {
        nouns: 'directorate, the directorate, cipher bureau, the cipher bureau, directorate man',
        say: '@{who}: The Directorate runs the far bank: its sentries at the other end of the bridge, its radio, and the man who talks through the bars. Over here one doesn’t say its name very loudly.',
        by: {
          konrad: [{ if: 'konrad_briefed', say: '@konrad: The Directorate is everything on the far side of the bars: the sentries, the radio, the cipher bureau she walked out of. It wants her back, and it is very patient.' }, '@konrad: The Directorate is everything on the far side of the bars. It is very patient. So am I.'],
          dorota: [{ if: 'confessed', say: '@dorota: The Directorate let one letter a year come across, and asked for nothing but gossip in return. Only gossip, I told myself. For fifteen years.' }, '@dorota: The Directorate is the other side’s business, dear, and I have quite enough of my own.'],
          mila: '@mila: Six years in its cipher bureau. It isn’t cruel, mostly. It’s thorough, which is worse. It will be looking for me in every street on this bank.',
          teodor: [{ if: 'confessed', say: '@teodor: The Directorate found out what I had on this side of the river, and asked me to use it. I told myself it was the price of a letter a year.' }, '@teodor: The Directorate employs me to stand at this gate and be reasonable. It is not, itself, a reasonable employer.']
        }
      },
      bureau: {
        nouns: 'bureau, the bureau, bureau man, bureau’s man, the bureau’s man',
        say: '@{who}: The Bureau is this side’s service: the people who listen to radios and open letters and never say so. Nobody here admits to working for it, and everybody knows somebody who does.',
        by: {
          konrad: [{ if: 'konrad_briefed', say: '@konrad: The Bureau sent one of you and pays for this floor. It listens to every radio in Velde West and searches every courier, and for fifteen years that has not been enough.' }, '@konrad: The Bureau pays for this floor and asks me what I see, and I tell it. That is the whole arrangement.'],
          ines: '@ines: The Bureau pays me to log the far bank, and someone there checks my spelling. I’ve never met anyone from it but Konrad, and I’m not sure he counts.',
          sasha: '@sasha: The Bureau keeps an album of everybody in Velde West. I’ve never seen it, but I’d bet my best lens the lighting is terrible.',
          mila: '@mila: The Bureau listens to radios and searches couriers, and LINDEN has walked past both for fifteen years. That’s why I asked for the Signals Office too. One service is a door. Two make a lock.',
          teodor: '@teodor: The Bureau sends its man to the other side of these bars, and my side sends me. We have never been introduced, and we know each other’s coughs.'
        }
      },
      signals_office: {
        nouns: 'signals office, the signals office, signals, the signals, signals service',
        say: '@{who}: The Signals Office? Wires and codes and chalk marks, they say. Nobody here knows much more than that, and nobody asks.',
        by: {
          konrad: [{ if: 'konrad_briefed', say: '@konrad: The Signals Office reads wires and the Bureau reads people, and each of us thinks the other is a hobby. She asked for both of us. She was right to.' }, '@konrad: The Signals Office reads wires and the Bureau reads people. Each of us thinks the other is a hobby. Tonight we are going to be very polite.'],
          mila: '@mila: The Signals Office reads codes, so I thought it would understand me. Then I thought that’s exactly what LINDEN would expect. So: both.'
        }
      },
      miss_mila: {
        nouns: 'miss mila',
        say: '@{who}: If you mean the young woman in room nine, she’s Konrad’s guest. Konrad’s guests are Konrad’s business.',
        by: {
          feliks: [{ if: 'ch>=2', say: 'Feliks looks at his hands.\n@feliks: Wherever Miss Mila is, I hope she’s warm. That’s all I’ll say, and all I can.' }, '@feliks: Miss Mila is a guest of the house, and the house looks after its guests. She takes her tea without sugar, and she doesn’t eat enough.'],
          mila: '@mila: Nobody has called me miss since school. Feliks does it so I’ll feel safe. It works, a little.',
          konrad: '@konrad: Feliks calls her that. To me she is the most valuable person in this city, and the least safe.',
          teodor: '@teodor: I was told to find her.\nHe leaves it there.'
        }
      },
      bronislawa: {
        nouns: 'bronis, bronisława, bronislawa, bronislava',
        say: '@{who}: Bronisława? I don’t know anyone by that name.',
        by: {
          rosa: 'Rosa narrows her eyes.\n@rosa: Nobody has called me that since my christening, darling, and the priest only got away with it because he was holding me over water.'
        }
      },
      apollo: {
        nouns: 'apollo theater, the apollo theater, apollo theatre, apollo, the apollo, the old apollo',
        say: '@{who}: The old Apollo? A music hall, before the bridge closed: feathers, a chorus line, and stars painted on the ceiling. It sells furniture now.',
        by: {
          kasia: 'Kasia points her tongs at you.\n@kasia: Never heard of it. And if I had, I wouldn’t tell you twice.',
          teodor: '@teodor: The Apollo! I saw a revue there the summer before. The chorus had the best legs on either bank, and knew it.',
          mila: '@mila: I don’t know it. My father never wrote about theaters. Only stars.'
        }
      }
    },
    eggs: [
      { say: ['look for bugs', 'search for bugs', 'check for bugs', 'look for microphones', 'search for microphones', 'sweep the room'], text: 'You look for a microphone in all the obvious places, under things and behind things. If there is one, it is better hidden than you are. In Velde you assume it is there anyway, and lower your voice.' },
      { say: ['trust no one', 'trust nobody'], text: 'You resolve to trust no one. It lasts until you remember that the other courier is carrying half of everything you need, and that a lock with one key is only a door.' },
      { say: ['order a martini', 'shaken not stirred', 'order a cocktail'], text: 'Velde has heard of the martini, in the way it has heard of the sea. The Blue Bar will give you plum brandy, and like it.' },
      { say: ['defect', 'ask for asylum', 'request asylum'], text: 'You are on the right bank for that already. Somebody walked a mile of ice in the dark to get here; it seems tactless to ask for a shortcut.' },
      { say: ['swim across', 'swim the river', 'swim across the river', 'swim'], text: 'The Aul is frozen a foot thick and the water under it would stop your heart in a minute. People in Velde have tried most ways across that river. Swimming in January is not one of them.' },
      { say: ['shout across the river', 'call across the river', 'shout to the far bank', 'yell across the river'], text: 'You shout. The sound goes out over the ice and does not come back. A gull lifts off the parapet and settles again, unimpressed. On the far bank, nothing; it is a mile, and the wind is the wrong way.' },
      { say: ['make a snowman', 'build a snowman'], text: 'You roll a ball of snow. It picks up grit, a cigarette end and a tram ticket and becomes, by degrees, the most Velde snowman ever made. You leave it to guard the street.' },
      { say: ['make a snow angel', 'lie in the snow'], text: 'You lie down and sweep your arms. The cold comes through your coat at once, and the sky over you is the color of a dirty saucer. The angel, when you get up, looks surprised to be here, which is fair.' },
      { say: ['throw a snowball', 'make a snowball', 'snowball fight'], text: 'You pack a snowball and look for a target. Every possible target in Velde is either a sentry, a policeman or somebody’s grandmother. You drop it.' },
      { say: ['skate', 'go skating', 'ice skate'], text: 'You have no skates, and the river is not that kind of ice. The children of Velde skate on the flooded fields out past the edge of town, where nothing is watching them but crows.' },
      { say: ['synchronize watches', 'synchronise watches'], text: 'You both look at your watches. They disagree by four minutes, which is, you suspect, roughly how far apart your services are on most things.' },
      { say: ['tip the porter', 'tip feliks', 'give feliks a tip'], if: 'here:feliks', text: 'You offer a coin. Feliks looks at it with grave kindness, as at a child’s drawing, and declines. The Aurora, he says, is included.' },
      { say: ['tip the porter', 'tip feliks', 'give feliks a tip'], text: 'Feliks is not here to decline it, which he would.' },
      { say: ['order room service', 'call room service', 'ring for room service'], if: 'in:our_rooms', text: 'There is a bell push by the door. Ten minutes later a tray arrives with tea, two slices of lemon and a single biscuit, carried by a boy who has clearly been asleep. That is room service at the Aurora after midnight.' },
      { say: ['order room service', 'call room service', 'ring for room service'], text: 'There is no bell to push here. Room service at the Aurora is a bell push by the bed in rooms seven and eight, and a boy who has clearly been asleep.' },
      { say: ['check out', 'check out of the hotel', 'pay the bill'], text: 'Not yet. The spring tour is booked through the week, and Aurora Travel has paid in advance, as Aurora Travel always does.' },
      { say: ['roast chestnuts', 'roast a chestnut'], text: 'Kasia would not let anybody else near her brazier if the city were burning. Chestnuts are ten for a coin, roasted by her, and that is the arrangement.' },
      { say: ['say cheese', 'pose', 'strike a pose'], text: 'You hold still and look noble. Nobody takes your picture. Somewhere a photographer is saving his film for something that matters.' },
      { say: ['feed the gulls', 'feed the birds', 'feed the pigeons'], text: 'You have nothing a bird of Velde would consider a meal. They watch you with flat professional eyes and wait for Kasia.' },
      { say: ['waltz', 'dance a waltz', 'dance'], text: 'You manage a few turns of a waltz, alone, in your winter boots. Somewhere in Velde there must be a band that would oblige. Tonight it is only your boots keeping time.' },
      { say: ['blow on hands', 'blow on my hands', 'rub hands', 'rub my hands'], text: 'You blow on your hands and rub them. It helps for a moment, as it always does, and then the cold remembers where you are.' },
      { say: ['stamp feet', 'stamp my feet', 'stamp your feet'], text: 'You stamp your feet the way the sentries do. It turns out to be a language: half of Velde is saying it tonight.' },
      { say: ['speak in code', 'talk in code'], text: 'You say something about the weather in a significant tone. Your partner says something about the trams in a significant tone. Neither of you has the least idea what the other meant, which is, as codes go, fairly secure.' },
      { say: ['light a cigarette', 'smoke', 'have a cigarette'], text: 'You have none, and in this city a cigarette is a conversation you would have to finish. You put your hands back in your pockets.' },
      { say: ['jump in the river', 'jump off the bridge', 'jump off the parapet'], text: 'The river is frozen, the ice is a long way down and very hard, and two services would have a great deal of paperwork to do about you. No.' },
      { say: ['hail a taxi', 'call a taxi', 'get a taxi'], text: 'Velde has eleven taxis and all of them are asleep in a garage by the cathedral. The trams run all night. That is what the trams are for.' },
      { say: ['make tea', 'brew tea', 'put the kettle on'], text: 'Somewhere in Velde there is always a kettle on, and it is never yours. Feliks would bring a pot, if asked. The Café Orion will pour a glass for a coin.' },
      { say: ['read a newspaper', 'buy a newspaper', 'read the news'], text: 'The evening paper has four pages: a factory has exceeded its quota, the weather will continue, a chess problem, and the tram timetable. The chess problem is the only part anybody reads.' }
    ]
  };
  root.__KeepersWorlds = root.__KeepersWorlds || {};
  root.__KeepersWorlds.linden = W;
  if (typeof module !== 'undefined' && module.exports) module.exports = W;
})(typeof window !== 'undefined' ? window : globalThis);
