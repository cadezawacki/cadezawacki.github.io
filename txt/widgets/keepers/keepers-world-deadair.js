/* The world of "Dead Air" (keepers-story-deadair.js): what is in its rooms, and who its people are. */
(function (root) {
  'use strict';
  var W = {
    implicit: false,

    // ================================================================ WEATHER
    // Friday night, January 1953: the worst snow in thirty years. A blizzard on the roof through the
    // show and its aftermath; heavy snow after; by two o’clock a fine hissing dust; at dawn the plows.
    weather: [
      { is: 'snow', if: 'ch>=5', temp: 'freezing', label: 'Last of the snow',
        sky: 'A low gray dawn, and the last of the snow drifting down through it, slow as ash. Far below, the plows are grinding up the avenue.',
        night: 'The last of the snow, drifting down slow as ash. Far below, the plows are grinding up the avenue.',
        inside: 'The window shows a gray dawn and the last few flakes, and eighteen floors down, the yellow lamps of the plows.' },
      { is: 'snow', if: 'ch=4', temp: 'freezing', label: 'Fine snow',
        sky: 'The snow has thinned to a fine, hissing dust, blown sideways off every ledge.',
        night: 'The snow has thinned to a fine, hissing dust, blown sideways through the dark off every ledge.',
        inside: 'The snow at the window has thinned to a fine dust that hisses on the glass.' },
      { is: 'blizzard', if: 'ch<=1', temp: 'freezing',
        inside: 'Snow pours past the window, thick as static. There is no city out there tonight; there is only the snow.' },
      { is: 'snow', temp: 'freezing', label: 'Heavy snow',
        night: 'Snow, still coming down out of the dark as if there were no end to it, eighteen floors deep below you.',
        inside: 'The snow hasn’t stopped. It heaps on the sill and slides off, and heaps again.' }
    ],

    materials: {
      shellac: { like: 'bakelite', feel: 'shellac, hard and glassy, the grooves whispering under a fingernail', smell: 'old varnish and cardboard sleeve', knock: 'a brittle little click', breaks: 1 },
      lacquer: { like: 'wax', feel: 'soft black lacquer, so smooth it seems wet, over something stiff and cold', smell: 'nail polish, sharp and sweet', knock: 'a dull tick with a ring of metal under it', breaks: 1 }
    },

    // ================================================================ ROOMS
    rooms: {

      // -------------------------------------------------------------- the script room
      script: {
        terrain: { like: 'office', windows: true },
        listen: 'the radiator ticking, and somewhere in the walls the script tube sighing as it settles',
        smell: 'carbon paper, cold coffee, typewriter oil and the radiator’s hot dust',
        things: {
          tall_window: { is: 'window', name: 'tall window', also: 'window, sash',
            desc: 'One tall window, full of falling snow. The sash was painted shut in about 1931, and nobody at Radio Wexley has wanted it open since.',
            verbs: { open: 'You heave at the sash. It was painted shut before the war and means to stay that way.' } },
          radiator: { is: 'radiator', desc: 'An iron radiator under the window, too hot to touch and knocking like a man who wants to be let in.',
            verbs: { knock: 'You knock on the radiator. It knocks back, twice, from somewhere deep in the building.', kick: 'Clang. The radiator considers this, and knocks louder.' } },
          swivel_chair: { is: 'chair', name: 'swivel chair', also: 'chair', of: 'oak', kg: 9,
            desc: 'Your swivel chair, oak, with a cushion that has gone flat in the shape of every script editor before you. It leans back farther than is safe.',
            verbs: { turn: 'You give the chair a spin. It squeaks round once and a half, like a door in a ghost story.' } },
          wastebasket: { fill: 'balled-up paper', name: 'wastebasket', also: 'wastepaper basket, waste basket, bin', cls: 'Container', of: 'wicker', size: [30, 30, 35], kg: 0.8, holds: 20,
            desc: 'A wicker wastebasket, full to the brim with balled-up paper: a week of somebody trying to write episode 613.', pics: { search: '/w_script_crumpled_draft_crumpled' },
            found: { text: 'You fish in the wastebasket. Most of it is the same first page, balled up a dozen ways. One is flatter than the rest; you smooth it out.', reveals: 'crumpled_draft', again: 'Only more balled-up first pages, all of them giving up at the same line.' },
            verbs: { kick: 'The wastebasket goes over and a week of first pages rolls across the floor. You put them back, one by one, feeling like a janitor at a funeral.' } },
          crumpled_draft: { name: 'crumpled draft', also: 'draft, first page', cls: 'Readable', of: 'paper', size: [22, 28, 0.1], kg: 0.005, hidden: true,
            desc: 'A first page, smoothed out but still creased like an old map.',
            text: 'THE NIGHT CLERK — No. 613 — “The Man in the Revolving Door.” CLERK: Good evening. I’m the night clerk. Tonight a man came into my hotel and never — and there the typing stops, and somebody has written underneath, in pencil, very small: never what?' },
          ruler: { is: 'ruler', name: 'steel-edged ruler', also: 'ruler, rule', desc: 'A wooden ruler with a steel edge, for timing scripts by the inch: one inch of typescript, you were told your first day, is six seconds of air.' },
          dictionary: { is: 'book', name: 'dictionary', also: 'websters',
            desc: 'A fat Webster’s, its spine broken at the D’s. Someone has underlined “dastardly” and written beside it, in the margin, “overused.”',
            text: 'You open it at random: “nocturne, n. — a dreamy musical composition suited to the night.” Somebody has penciled a small star beside it.' },
          calendar: { is: 'calendar', name: 'sponsor’s calendar', also: 'calendar',
            desc: 'A calendar for 1953 with a cartoon bee in a bow tie on it, compliments of Merriweather’s. The sixteenth of January is ringed in red: No. 612, LIVE.',
            text: 'COMPLIMENTS OF MERRIWEATHER’S. JANUARY 1953. One day has a red ring around it, Friday the sixteenth, and in the ring, in capitals: No. 612, LIVE.' },
          satchel: { is: 'satchel', name: 'your satchel', also: 'satchel, shoulder bag, bag', article: 'some', proper: true,
            desc: 'Your own satchel, scuffed brown leather with a broken buckle you keep meaning to have fixed. It has carried scripts all over town and can carry a good deal more.' },
          galoshes: { name: 'galoshes', also: 'overshoes, rubbers, boots', cls: 'Wearable', of: 'rubber', size: [12, 30, 20], kg: 1.2, many: true, tags: 'clothes warm',
            desc: 'Your galoshes, by the radiator, standing in a little puddle of their own. You came up in them at six, when the snow was only ankle-deep.' },
          fedora: { is: 'hat', name: 'gray fedora', also: 'fedora, hat', of: 'wool',
            desc: 'Your gray fedora on its hook, the brim still beaded with melted snow. It makes you look, Hollis says, like a junior detective.' },
          cold_coffee: { is: 'coffee', name: 'cold coffee', also: 'coffee, mug, mug of coffee', endless: true,
            desc: 'A mug of coffee you poured at nine and forgot at nine-oh-five. It has a skin on it now.',
            drink: 'You take a swallow of the cold coffee. It tastes of the radiator, and of nine o’clock, and it does wake you up a little.' },
          ashtray: { is: 'ashtray', name: 'tin ashtray', also: 'ashtray', of: 'tin',
            desc: 'A tin ashtray stamped THE WEXLEY HOTEL, full of nothing but pencil shavings. You don’t smoke; you sharpen.' },
          brass_carrier: { name: 'brass carrier', also: 'carrier, cartridge', cls: 'Container', of: 'brass', size: [6, 6, 25], kg: 0.3, holds: 0.5, lid: true,
            desc: 'A spare brass carrier for the script tube, with a felt collar and a screw cap: the shape of a small artillery shell, and nearly as loud when it lands.' },
          spare_ribbon: { name: 'spare ribbon', also: 'ribbon, ribbon spool, spool', cls: 'Prop', of: 'cloth', size: [6, 6, 2], kg: 0.03, forms: 'unwound',
            desc: 'A spare ribbon on its spool, half black and half red, still in its waxed paper. The one in the machine has been going pale since Christmas.' },
          typing_paper: { name: 'typing paper', also: 'paper, ream, foolscap, second sheets', cls: 'Prop', of: 'paper', size: [22, 28, 5], kg: 2.2,
            desc: 'A ream of cheap white typing paper with its wrapper torn open, and under it a box of second sheets, yellow and thin as onionskin, for copies.',
            feel: 'smooth paper, faintly gritty at the cut edges' },
          office_door: { name: 'office door', also: 'door', cls: 'Fixture', of: 'oak', size: [85, 5, 200], kg: 30,
            desc: 'The script room door, half glass, lettered CONTINUITY in flaking gold that nobody has bothered to change. The hall is through it, north.',
            verbs: { open: 'It’s open. It is always open; the script room has no secrets, only deadlines.', close: 'You shut it. Ten seconds later the radiator has made the room unbearable, and you open it again.' } }
        }
      },

      // -------------------------------------------------------------- the station hall
      hall: {
        terrain: { like: 'hall', floor: 'wood', walls: 'plaster', over: 'plaster' },
        owner: 'hollis',
        listen: 'the building humming to itself, and the neon over the studio door buzzing like a bee in a jar',
        smell: 'floor wax, old cigar, and the cold that comes up the fire stairs',
        things: {
          blotter: { is: 'blotter', name: 'green blotter', also: 'blotter, blotting pad',
            desc: 'A green blotter on the reception desk, crossed with the backward ghosts of ten thousand visitor signatures, and one doodle of a horse.',
            under: { text: 'You lift a corner of the blotter. Underneath, flat as a pressed flower, is a single two-cent stamp.', reveals: 'stamp', again: 'Only the pale square where the stamp lay.' } },
          stamp: { is: 'stamp', name: 'two-cent stamp', also: 'stamp, postage stamp', hidden: true,
            desc: 'A two-cent stamp, red, with Jefferson on it looking as if he too had been up all night.' },
          vase: { name: 'bud vase', also: 'vase', cls: 'Container', of: 'glass', size: [6, 6, 22], kg: 0.25, holds: 0.2,
            desc: 'A thin glass bud vase on the reception desk, with an inch of water in it[[carnation| and one carnation]].' },
          carnation: { name: 'carnation', also: 'flower, buttonhole', cls: 'Prop', of: 'flower', size: [5, 5, 30], kg: 0.02, tags: 'flower pretty', in: 'vase',
            desc: 'One red carnation, a little tired at the edges, the way everything is at this hour.', smell: 'cloves, faintly, and cold water' },
          letter_scale: { is: 'scales', name: 'letter scale', also: 'scale, scales, postal scale', kg: 0.9, size: [14, 10, 16],
            desc: 'A little brass letter scale on the end of the reception desk, its pan polished by thirty years of fan mail going out signed.' },
          hall_clock: { is: 'clock', name: 'hall clock', also: 'clock, electric clock',
            desc: 'An electric clock over the hall door, with a face as plain as a dinner plate. Every clock in the station is wired to this one, and this one to the network in New York.',
            verbs: { wind: 'There is nothing to wind. It is electric, and it takes its time from New York.' } },
          umbrella_stand: { name: 'umbrella stand', also: 'stand', cls: 'Container', of: 'brass', size: [25, 25, 60], kg: 4, holds: 30, take: false, fixedText: 'It’s screwed to the floor, against umbrella thieves.',
            desc: 'A brass umbrella stand by the door, holding [[umbrella|one black umbrella and ]]a great deal of melted snow.' },
          umbrella: { is: 'umbrella', name: 'black umbrella', also: 'umbrella, brolly', in: 'umbrella_stand',
            desc: 'A big black umbrella with a bamboo handle. Nobody has claimed it since the hurricane of ’44.' },
          coat_rack: { name: 'coat rack', also: 'hat rack, hatstand, rack', cls: 'Fixture', of: 'oak', size: [50, 50, 180], kg: 12,
            desc: 'A bentwood coat rack by the door, hung with tonight’s coats, every shoulder dark with melted snow.' },
          visitors_book: { is: 'ledger', name: 'visitors’ book', also: 'visitors book, guest book, register',
            desc: 'The station visitors’ book, bound in red, open on the reception desk at today’s date.',
            text: 'January 16th: a school party from St. Agnes, twenty-two girls and one nun, to watch a rehearsal (“Mr. Vail was very kind”). A man from the electric company. After four o’clock, nobody at all — the snow had begun.' },
          cigarettes: { name: 'pack of cigarettes', also: 'cigarettes, pack, smokes', cls: 'Prop', of: 'paper', size: [6, 2, 9], kg: 0.03, tags: 'smoking',
            desc: 'A fresh pack of cigarettes on the end of the desk, left for anybody who wants one: a station custom, like the coffee.', smell: 'sweet raw tobacco and cellophane' },
          fire_door: { name: 'fire door', also: 'push bar', cls: 'Fixture', of: 'steel', size: [90, 6, 200], kg: 60,
            desc: 'A gray steel fire door with a push bar, propped on its hook. Behind it the fire stairs go down to the hotel’s seventeenth floor, cold as a well.',
            verbs: { open: 'It’s propped open already. The stairs go *down* to the seventeenth floor.', push: 'The bar clanks. The stairs beyond go *down* to the seventeenth floor.' } },
          iron_stair: { is: 'stairs', name: 'iron stair', also: 'spiral stair, iron stairs', of: 'iron',
            desc: 'In the corner, an iron stair climbs up through the ceiling toward the transmitter on the roof. Snow-cold air comes down it.',
            verbs: { climb: 'The iron stair goes *up*, to the transmitter landing and the roof.' } },
          cowboy_singer: { name: 'cowboy singer', also: 'cowboy, singing cowboy', cls: 'Picture', of: 'card', size: [20, 2, 25], kg: 0.4, take: false, fixedText: 'It’s screwed to the wall, like all the station’s stars.',
            desc: 'A signed photograph of a cowboy singer with a guitar and a smile you could read by: “To Radio Wexley, Happy Trails, Tex.” He hasn’t been heard of since 1938.' },
          lady_pianist: { name: 'lady pianist', also: 'pianist', cls: 'Picture', of: 'card', size: [20, 2, 25], kg: 0.4, take: false, fixedText: 'It’s screwed to the wall, like all the station’s stars.',
            desc: 'A lady pianist in long gloves at a white piano, signed with a flourish that takes up half the picture: “Mlle. Odette, The Keys of Paris.” She was from Newark, Hollis says.' },
          boy_soprano: { name: 'boy soprano', also: 'choirboy, soprano', cls: 'Picture', of: 'card', size: [20, 2, 25], kg: 0.4, take: false, fixedText: 'It’s screwed to the wall, like all the station’s stars.',
            desc: 'A boy soprano in a white surplice, hands folded, eyes raised to heaven. Underneath, in a later hand: “now a bass, and selling insurance in Dayton.”' },
          bow_tie_portrait: { name: 'bow-tie portrait', also: 'bow tie, portrait, young desmond', cls: 'Picture', of: 'card', size: [20, 2, 25], kg: 0.4, take: false, fixedText: 'It’s screwed to the wall, and besides, Desmond counts it every morning.',
            desc: 'Desmond, twenty years ago, in a bow tie and a profile, looking off toward a future that was going to be very good to him. It is signed to himself.' },
          monitor_radio: { is: 'radio', name: 'monitor radio', also: 'radio, set, airwaves, waves',
            desc: 'A small brown Bakelite radio on the reception desk, tuned for ever to Radio Wexley, so the receptionist can hear what she is answering the telephone about.',
            sound: [{ if: 'ch=1 !on_line', say: 'Nothing comes out of the little radio but a soft hiss. Radio Wexley is not on the air.' }, { if: 'ch=0', say: 'The little radio plays the network’s dance band, turned low, waiting for midnight.' }, 'The little radio murmurs along with whatever Radio Wexley is sending out over the snow.'],
            verbs: { switchoff: 'You turn it off. The hall feels suddenly as if someone had left it.', turn: 'The dial stays where it is. It has been on this station since Coolidge.' } },
          inkwell: { is: 'inkwell', name: 'inkwell', also: 'ink, ink bottle, pen tray',
            desc: 'A cut-glass inkwell in a brass pen tray on the reception desk, for visitors who sign the book, with a steel pen laid across it. The ink has a skin of dust.' },
          staff_picnic: { name: 'staff picnic', also: 'picnic, cheap frame, lawn, music case', cls: 'Picture', of: 'card', size: [30, 2, 22], kg: 0.3, take: false, fixedText: 'It’s screwed to the wall in its cheap frame.',
            desc: 'A staff picnic in 1939, forty people squinting on a lawn in their shirtsleeves. At the end of the row a thin man in spectacles has his arm round a young woman with a music case. Under them, in ink: W. & W.' }
        }
      },

      // -------------------------------------------------------------- studio A
      studio: {
        terrain: 'studio',
        owner: 'desmond',
        listen: 'nothing, almost: the perforated walls drink every sound, and your own pulse comes back to you from your ears',
        smell: 'warm tubes, hair oil, dust baked on the lamps',
        things: {
          floor_cable: { name: 'floor cable', also: 'cable, cables, lead', cls: 'Fixture', of: 'rubber', size: [3, 900, 3], kg: 6,
            desc: [{ if: 'ch>=1', say: 'The thick black cable that runs from mic one across the floor to a brass plate in the wall, kinked now where the stand went over.' }, 'A thick black cable running from the microphones across the floor to a brass plate in the wall. Generations of actors have tripped on it.'],
            verbs: { pull: 'Not that cable. Not tonight.', kick: 'You kick the cable. Through the window, Midge’s head comes up like a deer’s.' } },
          tone_cabinet: { name: 'tone cabinet', also: 'loudspeaker, speaker cabinet', cls: 'Fixture', of: 'wood', size: [70, 45, 110], kg: 55,
            desc: 'A tall wooden cabinet behind the screen, wired to the organ: its loudspeaker. Whatever is played on the organ, or on its little turntable, comes out of here.',
            sound: 'With your ear close you can hear the cabinet’s hum, very faint, like a cat that won’t admit to purring.',
            verbs: { kick: 'A deep wooden boom comes out of the tone cabinet, and through the glass Midge holds up one warning finger.', knock: 'The tone cabinet answers with a hollow note, like a cello that has had bad news.' } },
          worn_cushion: { name: 'worn cushion', also: 'cushion, bench cushion', cls: 'Prop', of: 'velvet', size: [70, 35, 5], kg: 0.6, owner: 'winnie', take: false, fixedText: 'It’s tied to the organ bench with tapes, and it belongs to the organist.',
            desc: 'A red velvet cushion tied to the organ bench, worn into the shape of one particular organist and faded where the light from the gap in the screen falls on it.',
            under: { text: 'You lift the corner of the cushion. Underneath, tucked flat, is a paper of hairpins, the old-fashioned kind.', reveals: 'hairpins', again: 'Only the bench under it, polished by thirty years of sitting.' } },
          hairpins: { name: 'paper of hairpins', also: 'hairpins, hairpin, pins', cls: 'Prop', of: 'wire', size: [6, 4, 0.5], kg: 0.01, hidden: true, owner: 'winnie',
            desc: 'A little paper of black hairpins from a five-and-dime, six of them gone. The organist keeps her waves in order between numbers.' },
          talkback: { name: 'talkback', also: 'talkback speaker, grille, intercom', cls: 'Fixture', of: 'bakelite', size: [20, 10, 20], kg: 1.5,
            desc: 'A brown Bakelite grille high on the wall by the window: the talkback, by which the booth talks into the studio when the studio is off the air, and only then.',
            sound: 'A faint hiss from the talkback grille, and under it, now and then, Midge breathing.' },
          studio_clock: { is: 'clock', name: 'studio clock', also: 'clock, wall clock',
            desc: 'A big plain studio clock over the window with a red sweep hand, so that every actor at the microphones can see the seconds going and be afraid.',
            verbs: { wind: 'It’s electric, wired to the hall clock, which takes its time from New York.' } },
          folding_chairs: { name: 'folding chairs', also: 'folding chair, chairs, chair', cls: 'Seat', of: 'wood', size: [45, 45, 80], kg: 4, many: true,
            desc: 'A row of wooden folding chairs along the back wall, for actors waiting for their cues. Nobody sits on them; you might creak on the air.',
            verbs: { sit: 'You sit on a folding chair. It creaks like a ship, and through the glass Midge winces.' } },
          water_carafe: { name: 'water carafe', also: 'carafe, water jug, jug, water', cls: 'Drink', of: 'glass', size: [10, 10, 24], kg: 1.1, endless: true,
            desc: 'A glass carafe of water on a tray by mic two, for the announcer’s throat. Teddy has drunk none of it. He prefers other remedies.',
            drink: 'You pour a little water into your hand and drink it. It is lukewarm and tastes of the studio: dust and warm tubes.' },
          pedalboard: { name: 'pedalboard', also: 'pedal board', cls: 'Fixture', of: 'oak', size: [130, 60, 15], kg: 40,
            desc: 'Under the organ, a fan of long oak pedals for the feet, the middle ones worn pale and smooth by thirty years of soft-soled shoes.',
            verbs: { push: 'You press a pedal with your toe. Nothing sounds; the organ is resting. Somewhere in the tone cabinet a relay clicks, disappointed.', kick: 'You nudge the pedalboard. A low wooden knock, and nothing more.' } },
          little_lane: { name: 'little lane', also: 'lane, strip of floor', cls: 'Fixture', of: 'wood', size: [60, 400, 1], kg: 9999,
            desc: 'Behind the canvas screen, a clear strip of bare floor runs along the wall. From the booth window, the screen hides all of it.' },
          headphones: { name: 'headphones', also: 'midges headphones', cls: 'View', of: 'bakelite', size: [18, 8, 20], kg: 0.4, many: true,
            desc: 'Through the long window, Midge’s headphones, clamped over her hair as if they had grown there.' },
          pencils: { name: 'pencils', also: 'pencil, ear pencils', cls: 'View', of: 'wood', size: [1, 1, 17], kg: 0.01, many: true,
            desc: 'Through the glass, a pencil behind each of Midge’s ears, one red and one black. She has been known to use both at once.' }
        }
      },

      // -------------------------------------------------------------- the control booth
      booth: {
        terrain: { like: 'studio', walls: 'plaster', windows: false },
        listen: 'tubes ticking as they warm, the monitor turned low, and Midge’s pencil going down the log',
        smell: 'hot tubes, peppermint, and the scorched-dust smell of electricity working hard',
        things: {
          studio_window: { name: 'long window', also: 'window, studio window', cls: 'Fixture', of: 'glass', size: [300, 4, 90], kg: 120,
            desc: 'The long double window into Studio A, two panes with dead air between them, so that nothing in here can be heard in there. Through it: mic one and mic two, and the tall canvas screen in the corner.',
            verbs: { knock: 'You tap on the glass. Nobody in Studio A hears a thing; that is the whole idea of it.' } },
          booth_clock: { is: 'clock', name: 'booth clock', also: 'clock, sweep hand, red sweep hand',
            desc: 'The booth clock over the console, its red sweep hand going round with a small electric shudder at every second. Every second it passes is one the network has paid for.',
            verbs: { wind: 'It’s electric, and it is right. It is the one clock in the building nobody argues with.' } },
          booth_monitor: { is: 'radio', name: 'booth monitor', also: 'monitor, monitor speaker, radio, speaker',
            desc: 'The booth’s monitor loudspeaker, a brown cloth grille in a walnut box over the window, playing whatever Radio Wexley is sending out.',
            sound: [{ if: 'ch=1 !on_line', say: 'From the monitor, the hiss of an open line with nothing on it.' }, 'The monitor, turned low, plays whatever is going out over the snow.'],
            verbs: { switchoff: 'Midge slaps your hand away without looking. The monitor stays on; it always stays on.', turn: 'Midge slaps your hand away without looking.' } },
          spare_headphones: { is: 'headphones', name: 'spare headphones', also: 'headphones, headset, cans', forms: 'unwound',
            desc: 'A spare pair of headphones on a hook, heavy black Bakelite cups on a steel band, the cord wrapped round and round. They pinch, Midge says, the way all good things pinch.' },
          grease_pencil: { is: 'pencil', name: 'grease pencil', also: 'pencil, china marker',
            desc: 'A stub of red grease pencil, for marking discs and tape. Midge has pencils behind both ears; this is the third, the reserve.' },
          peppermints: { name: 'peppermints', also: 'peppermint, mints, mint, peppermint tin', cls: 'Prop', of: 'sugar', size: [7, 4, 1.5], kg: 0.05, many: true, tags: 'food sweet',
            desc: 'A flat tin of peppermints on the console shelf, half gone. The booth runs on them.', smell: 'sharp peppermint, strong enough to clear your head',
            verbs: { eat: 'You take one of Midge’s peppermints. Your eyes water, and for a whole minute you can think very clearly indeed.', taste: 'Peppermint, fierce as a slap.' } },
          high_stool: { is: 'stool', name: 'high stool', also: 'stool',
            desc: 'Midge’s high stool at the console, with a cushion tied on and the paint worn off the rungs by her heels.',
            verbs: { sit: 'You perch on Midge’s stool. Every knob on the console seems to lean toward you, wanting something.' } },
          water_glass: { is: 'glass', name: 'water glass', also: 'glass, tumbler',
            desc: 'A plain tumbler on the effects table, for the sound of ice settling. Midge can make one glass sound like a cocktail party.' },
          ice_bowl: { fill: 'ice water', is: 'bowl', name: 'bowl of ice water', also: 'ice water, water, ice cubes, ice', of: 'glass',
            desc: 'A glass bowl on the effects table: the ice cubes for the ice-in-a-glass, gone mostly to water in the heat of the tubes.', feel: 'cold water, and two last slivers of ice' },
          matches: { is: 'matches', name: 'box of matches', also: 'matches, matchbox',
            desc: 'A box of kitchen matches on the effects table. Struck near the microphone, one match is a man lighting a cigarette in a dark hotel corridor.' },
          wire_basket: { name: 'wire basket', also: 'basket, catch basket', cls: 'Container', of: 'wire', size: [30, 20, 15], kg: 0.6, holds: 8, take: false, fixedText: 'It’s bolted under the tube hatch, to catch the carriers.',
            desc: 'The wire basket under the tube hatch, where brass carriers drop with a clunk that can, Midge says, be heard in Toledo.' },
          roll_of_tape: { name: 'roll of tape', also: 'tape, adhesive tape, label tape', cls: 'Prop', of: 'cloth', size: [6, 6, 2], kg: 0.05,
            desc: 'A roll of white adhesive tape, for labeling knobs. Every knob on the console wears a strip of it, lettered in Midge’s square capitals.' },
          tower_photo: { name: 'tower photograph', also: 'aerial, aerial photograph, photograph of the tower', cls: 'Picture', of: 'card', size: [25, 2, 30], kg: 0.4,
            desc: 'A framed photograph on the booth wall: the aerial tower going up on the hotel roof, men in caps hanging off it like washing, the city spread out behind them in summer haze.',
            back: 'On the back, in pencil: “Raised May 4th, 1938. Nobody fell. — the riggers.”' }
        }
      },

      // -------------------------------------------------------------- the tape room
      taperoom: {
        terrain: { like: 'workshop', floor: 'wood', walls: 'plaster', over: 'plaster' },
        listen: 'a motor ticking as it cools, and the faint hiss of a tape machine left threaded',
        smell: 'lacquer shavings, sweet as nail polish, and light machine oil',
        things: {
          supper_plate: { is: 'plate', name: 'supper plate', also: 'plate, plates, dinner plate',
            desc: 'A hotel dinner plate balanced on the shelf by the door, with crusts on it[[ham_sandwich| and half of a ham sandwich somebody meant to come back to]].' },
          ham_sandwich: { name: 'ham sandwich', also: 'sandwich, half sandwich', cls: 'Prop', of: 'bread', size: [12, 6, 4], kg: 0.12, tags: 'food',
            desc: 'Half a ham sandwich on brown bread, with mustard, a little curled at the corners. Midge’s supper, abandoned at eleven.',
            verbs: { eat: 'You eat a corner of the sandwich. Ham, mustard and brown bread, and it is the best thing you have ever tasted, because it is nearly one in the morning.' } },
          loupe: { name: 'loupe', also: 'magnifier, lens, eyeglass, jeweler’s loupe', cls: 'Tool', of: 'glass', size: [3, 3, 3], kg: 0.04, gives: 'magnify',
            desc: 'A jeweler’s loupe in a black barrel, for reading the grooves on a disc. Hold it to your eye and the whole world turns to canyons.',
            fine: 'your own thumbprint, magnified, like the contour lines on a map of somewhere you would rather be' },
          razor_blade: { name: 'razor blade', also: 'blade, razor', cls: 'Tool', of: 'steel', size: [4, 2, 0.1], kg: 0.005, gives: 'cut',
            desc: 'A single-edged razor blade, for cutting tape on the splicing block. The new machines want everything cut on the diagonal.' },
          splicing_block: { name: 'splicing block', also: 'splicer, block', cls: 'Prop', of: 'brass', size: [12, 3, 2], kg: 0.2,
            desc: 'A little brass splicing block with a groove for the tape and two slanted slots for the blade. It looks like a tool for something surgical.' },
          oilcan: { name: 'oilcan', also: 'oil can, oiler', cls: 'Container', of: 'tin', size: [8, 8, 18], kg: 0.3, holds: 0.3, lid: true,
            desc: 'A long-spouted oilcan for the turntable bearings, with a thumb-dented bottom that goes tock when you squeeze it.',
            smell: 'thin sewing-machine oil',
            verbs: { squeeze: 'Tock. A bead of oil comes out of the spout and hangs there, thinking about it.' } },
          swarf_jar: { name: 'swarf jar', also: 'jar, shavings jar', cls: 'Container', of: 'glass', size: [12, 12, 20], kg: 0.6, holds: 2, lid: true,
            desc: 'A big pickle jar [[swarf|half full of black curls: the swarf|for the swarf]] the cutter shaves out of a disc as it cuts, kept because it burns like fury and Midge doesn’t trust the wastebasket.' },
          swarf: { name: 'swarf', also: 'shavings, curls, black curls', cls: 'Prop', of: 'lacquer', size: [10, 10, 6], kg: 0.02, in: 'swarf_jar', article: 'some',
            desc: 'A tangle of fine black curls, light as hair, each one the groove of a broadcast nobody will ever hear again.', smell: 'nail polish, sharp and sweet' },
          step_stool: { is: 'stool', name: 'step stool', also: 'steps, kick stool',
            desc: 'A wooden step stool for the top shelves, painted gray, with a rubber mat on each step worn through to the wood.',
            under: { text: 'You tip the step stool. Under it, where somebody kicked it and forgot, is a ten-inch test cut in a paper sleeve.', reveals: 'test_cut', again: 'Only floor, and a little swarf.' },
            verbs: { climb: 'You climb the step stool. From up here the top shelf is a long gray street of sleeves, and the dust on them is older than you are.', standon: 'You climb the step stool. From up here the top shelf is a long gray street of sleeves.' } },
          test_cut: { name: 'test cut', also: 'test pressing, ten-inch blank, paper sleeve', cls: 'Readable', of: 'lacquer', size: [26, 26, 0.3], kg: 0.15, hidden: true,
            desc: 'A ten-inch test cut in a paper sleeve, labeled in square capitals.',
            text: 'M.K. — EVERY DOOR IN THE WEXLEY HOTEL, ALL 31 OF THEM. KEEP. And underneath, in a different pencil: DO NOT ERASE. And underneath that, in the first pencil: YOU CAN’T ERASE A RECORD, TEDDY.' },
          camel_brush: { name: 'camel-hair brush', also: 'brush', cls: 'Prop', of: 'wood', size: [3, 2, 12], kg: 0.02,
            desc: 'A soft camel-hair brush for sweeping the swarf off a disc as it cuts. Midge holds it like a painter.', feel: 'soft as a kitten’s ear' },
          stylus_box: { name: 'stylus box', also: 'styli, stylus, cutting needles', cls: 'Container', of: 'card', size: [8, 5, 2], kg: 0.03, holds: 0.05, lid: true,
            desc: 'A little red box of spare cutting styli, sapphire-tipped, each in its own felt slot. They cost more than your shoes.' }
        }
      },

      // -------------------------------------------------------------- the green room
      green: {
        terrain: { like: 'room', windows: true },
        owner: 'winnie',
        listen: 'the hot plate ticking, the radiator, and the snow brushing the window like a sleeve',
        smell: 'tea, lemon, violet water, old greasepaint, and the burnt-sugar smell of the hot plate',
        things: {
          kettle_card: { name: 'hand-lettered card', also: 'card, lettered card', cls: 'Readable', of: 'card', size: [20, 0.2, 10], kg: 0.01, owner: 'winnie', take: false, fixedText: 'It’s pinned up over the hot plate, and it has been for years.',
            desc: 'A hand-lettered card pinned over the hot plate, in a neat, old-fashioned hand.',
            text: 'WINNIE’S KETTLE. And underneath, smaller: Please rinse the pot. Thank you. W.' },
          spoon: { is: 'spoon', name: 'teaspoon', also: 'spoon', owner: 'winnie',
            desc: 'A teaspoon[[saucer| in a saucer]] by the hot plate, worn thin on one side from thirty years of stirring.' },
          saucer: { name: 'saucer', also: 'dish', cls: 'Prop', of: 'porcelain', size: [14, 14, 2], kg: 0.15,
            desc: 'A white saucer with a gold rim, the odd one out of a set long broken, sticky in the middle with honey.' },
          caddy: { name: 'caddy', also: 'tin, pekoe, orange pekoe', cls: 'Container', of: 'tin', size: [10, 10, 14], kg: 0.3, holds: 1, lid: true, owner: 'winnie',
            desc: 'A square tin caddy of orange pekoe with a picture of Ceylon on the lid, the paint rubbed off where a thumb opens it every night.', smell: 'dry black tea, like the inside of an old cupboard' },
          sugar_bowl: { fill: 'sugar', is: 'bowl', name: 'sugar bowl', also: 'sugar', holds: 0.3,
            desc: 'A sugar bowl with a chipped lid and a spoon-shaped dent in the sugar.' },
          gingersnaps: { name: 'gingersnaps', also: 'ginger snaps, cookies, biscuits, snaps', cls: 'Prop', of: 'cake', size: [15, 15, 3], kg: 0.15, many: true, tags: 'food sweet', owner: 'winnie',
            desc: 'A paper doily with a dozen gingersnaps on it, homemade, brought up in a tin for anyone who needs one. Several people have needed one.',
            smell: 'ginger and molasses',
            verbs: { eat: 'You take a gingersnap. It is homemade, hard as a roof tile and very good, and it bites back.', taste: 'Ginger, molasses, and a bite at the end like a small dog.' } },
          telegram: { name: 'telegram', also: 'wire, cable', cls: 'Readable', of: 'paper', size: [20, 12, 0.1], kg: 0.005, owner: 'desmond',
            desc: 'A yellow telegram tucked into the mirror frame, gone soft at the folds from being read.',
            text: 'CONGRATULATIONS ON 600 DESMOND STOP MERIDIAN WILL CALL STOP GARVEY' },
          half_made_sock: { name: 'half-made sock', also: 'sock, gray sock', cls: 'Prop', of: 'wool', size: [10, 3, 25], kg: 0.05, owner: 'winnie', take: false, fixedText: 'It’s in Winnie’s knitting bag, and that’s Winnie’s.',
            desc: 'A gray wool sock half made, the heel just turned, on four needles in Winnie’s knitting bag. A man’s sock, large.' },
          four_needles: { name: 'four needles', also: 'needles, sock needles', cls: 'Prop', of: 'steel', size: [1, 1, 20], kg: 0.02, many: true, owner: 'winnie', take: false, fixedText: 'They’re in Winnie’s knitting bag, holding up a sock.',
            desc: 'Four double-pointed steel needles, holding the sock up in a little square like a tent.' },
          violet_water: { name: 'violet water', also: 'scent, cologne, little bottle', cls: 'Container', of: 'glass', size: [4, 3, 9], kg: 0.08, holds: 0.05, lid: true, owner: 'winnie', take: false, fixedText: 'It’s in Winnie’s knitting bag, and that’s Winnie’s.',
            desc: 'A little bottle of violet water in the knitting bag, the label faded to lilac.', smell: 'violets, sweet and old-fashioned, like a church on Easter morning' },
          hymn_book: { is: 'book', name: 'hymn book', also: 'hymnal, hymns', owner: 'winnie', take: false, fixedText: 'It’s in Winnie’s knitting bag, and that’s Winnie’s.',
            desc: 'A small black hymn book in the knitting bag, its corners rounded with use, with W.T. inside the cover.',
            text: 'It falls open at “Abide with Me.” The page is soft as cloth.' },
          greasepaint_box: { name: 'cigar box', also: 'greasepaint, makeup, makeup box, greasepaint box', cls: 'Container', of: 'wood', size: [22, 14, 6], kg: 0.4, holds: 1, lid: true,
            desc: 'A cigar box under the mirror full of greasepaint sticks, powder and a puff gone gray, from the days when the station did shows before an audience.',
            under: { text: 'Under the cigar box, flattened by it, is a letter on lined paper, addressed to Mr. Desmond Vail in a careful, shaky hand.', reveals: 'fan_letter', again: 'Only a ring of powder where the box stood.' } },
          fan_letter: { name: 'fan letter', also: 'letter, lined paper', cls: 'Readable', of: 'paper', size: [15, 20, 0.1], kg: 0.01, hidden: true, owner: 'desmond',
            desc: 'A fan letter on lined paper, written slowly in pencil.',
            text: 'Dear Mr. Vail, I am seventy-one and I have listened to you every Friday since my husband passed. When you say good night I say it back. I am sending honey from our own bees for your throat. Yours truly, Mrs. Edna Pfeiffer, Toledo, Ohio.' },
          standing_ashtray: { is: 'ashtray', name: 'standing ashtray', of: 'brass', size: [30, 30, 70], kg: 5, take: false, fixedText: 'It’s too heavy to bother with and too ugly to steal.',
            desc: 'A brass standing ashtray with a dent in its bowl, full of the ends of Desmond’s cigarettes, each one smoked exactly halfway.', smell: 'stale tobacco, and the brass of it' }
        }
      },

      // -------------------------------------------------------------- the record library
      library: {
        terrain: 'library',
        listen: 'the shelves settling, and paper sleeves breathing as the radiator warms them',
        smell: 'cardboard sleeves, shellac, library paste and floor polish',
        things: {
          library_door: { name: 'library door', also: 'door', cls: 'Fixture', of: 'oak', size: [85, 5, 200], kg: 30,
            desc: 'The library door, with a brass kick plate and a card in a holder: QUIET PLEASE — RECORDS SLEEPING. The hall is through it, east.',
            verbs: { close: 'You close it. The records go on sleeping.', open: 'It’s open. The hall is east.' } },
          long_table: { is: 'table', name: 'long table', also: 'table, library table', of: 'oak',
            desc: 'A long oak table scarred with forty years of record sleeves slid across it[[reading_lamp|, under a green-shaded lamp]].',
            under: { text: 'You crouch and look under the long table. Among the dust and one lost sleeve, something winks: a dime.', reveals: 'dime', again: 'Only dust, and the lost sleeve, which is empty.' } },
          dime: { is: 'coin', name: 'dime', also: 'coin, ten-cent piece', hidden: true, of: 'silver',
            desc: 'A Mercury dime, 1942, the winged head worn smooth. Enough for a cup of coffee and a doughnut, in a city with its coffee shops open.' },
          oak_drawer: { name: 'oak drawer', also: 'drawer', cls: 'Cabinet', of: 'oak', size: [40, 60, 15], kg: 12, holds: 15, lid: true,
            desc: 'The long oak drawer of the catalog, pulled half out, packed with typed cards on a brass rod. There are ten thousand of them; somebody typed every one.' },
          rolling_ladder: { is: 'ladder', name: 'rolling ladder', also: 'ladder', of: 'oak', size: [45, 10, 260], kg: 14,
            desc: 'A library ladder on a brass rail, for the high shelves, with wheels that squeal like the studio door.',
            verbs: { climb: 'You climb three rungs of the rolling ladder and look along the top shelf: dance bands, 1931, in their brown sleeves, all asleep.', push: 'You give the ladder a shove. It squeals along its rail, the whole length of the room, and stops with a clang.' } },
          reading_lamp: { is: 'lamp', name: 'green-shaded lamp', also: 'lamp, reading lamp, banker’s lamp', lit: true,
            desc: 'A brass lamp with a green glass shade on the long table, the kind that makes a pool of light and leaves the rest of the room to the dark.' },
          cotton_gloves: { is: 'gloves', name: 'white cotton gloves', also: 'gloves, cotton gloves', of: 'cotton',
            desc: 'A pair of white cotton gloves for handling records, gone gray at the fingertips. Nobody wears them except visitors, who are made to.' },
          request_spike: { name: 'request spike', also: 'spike, requests, request cards', cls: 'Readable', of: 'paper', size: [10, 10, 15], kg: 0.3,
            desc: 'A spike on a lead base, stacked with listeners’ request cards from the week.',
            text: 'The top card: “Please play Moonlight Serenade for my sister Alice who is in the hospital in Albany. — G.” Under it: “More organ on the Night Clerk please.” Under that, three for Perry Como.' },
          paste_pot: { is: 'jar', name: 'paste pot', also: 'paste, glue, glue pot', holds: 0.3,
            desc: 'A squat pot of library paste with a brush stuck in it, for mending sleeves. It smells of school.', smell: 'wintergreen and flour, like a schoolroom' },
          rubber_stamp: { name: 'rubber stamp', also: 'library stamp', cls: 'Prop', of: 'rubber', size: [4, 3, 8], kg: 0.08,
            desc: 'A wooden-handled rubber stamp: PROPERTY OF RADIO WEXLEY — NOT TO LEAVE THE LIBRARY. It has been on everything in here, including, once, a cat.' }
        }
      },

      // -------------------------------------------------------------- the transmitter stair
      stair: {
        terrain: { like: 'stairwell', floor: 'iron', walls: 'brick', over: 'iron', windows: false },
        listen: 'the iron treads ticking as they cool, and wind worrying at the roof door above',
        smell: 'cold iron, wet brick, and ozone drifting down from the transmitter',
        things: {
          iron_stair: { is: 'stairs', name: 'iron stair', also: 'treads, steps', of: 'iron',
            desc: 'An iron stair, black and narrow, bolted to the inside of the wall, every tread punched with holes so the snow falls through. It rattles under the lightest foot.',
            verbs: { climb: 'Up is the roof; down, the hall.' } },
          handrail: { is: 'railing', name: 'handrail', also: 'rail, banister',
            desc: 'An iron handrail worn bright by thirty years of engineers’ hands, and so cold tonight it bites.' },
          fire_bucket: { fill: 'sand', is: 'bucket', name: 'fire bucket', also: 'sand bucket, bucket, sand', kg: 9, take: false, fixedText: 'It’s hung on a bracket and full of sand. It stays for the fire marshal.',
            desc: 'A red fire bucket of sand on a bracket by the patch bay, stuck with a few cigarette ends from engineers who should have known better.',
            found: { text: 'You stir the sand with a finger. Cigarette ends, a bottle cap — and, deeper down, a buffalo nickel, cold as a pebble.', reveals: 'nickel', again: 'Sand, cigarette ends, a bottle cap. Nothing else.' } },
          nickel: { is: 'coin', name: 'buffalo nickel', also: 'nickel, coin', of: 'copper', hidden: true,
            desc: 'A buffalo nickel, the date worn off, the buffalo still standing his ground.' },
          snow_shovel: { is: 'spade', name: 'snow shovel', also: 'shovel', of: 'steel', size: [40, 8, 120], kg: 2,
            desc: 'A broad snow shovel leaning by the roof door, for digging the transmitter shed out in weather like this. Its blade is crusted with old snow.' },
          blown_snow: { name: 'blown snow', also: 'snow, little drifts', cls: 'Substance', of: 'snow', size: [80, 30, 3], kg: 2,
            desc: 'Snow blown in under the roof door, lying on the top treads in thin white tongues that do not melt.' },
          landing_talkback: { name: 'landing talkback', also: 'talkback, grille', cls: 'Fixture', of: 'bakelite', size: [20, 10, 20], kg: 1.5,
            desc: 'A talkback grille on the landing, so the booth can talk to whoever is working at the patch bay without anyone climbing the stair.',
            sound: 'A faint hiss from the landing talkback, and the booth monitor, very small, a long way off.' },
          caged_bulb: { name: 'caged bulb', also: 'bulb, cage, wall lamp', cls: 'Light', of: 'glass', size: [12, 12, 18], kg: 0.5, lit: true, take: false, fixedText: 'It’s screwed into the wall inside a wire cage.',
            desc: 'A bare bulb in a wire cage over the landing, throwing the shadow of the cage across everything like a net.' }
        }
      },

      // -------------------------------------------------------------- the roof
      roof: {
        terrain: { like: 'roof', ground: 'snow' },
        listen: 'the guy wires singing, and the wind, and under the wind the transmitter shed humming',
        smell: 'snow, coal smoke from the hotel chimneys, and a sharp electric tang from the shed',
        dig: { text: 'You dig out a patch of roof by the water tank, well away from the parapet, down to the tar paper. Frozen into the last inch of old ice is a spent red bulb.', gives: 'spent_bulb', bare: 'You scrape at the snow by the water tank with your bare hands. It is deep and packed hard, and after a minute your fingers stop answering. A shovel would do better.' },
        things: {
          wind_ridges: { name: 'wind ridges', also: 'ridges, snow ridges', cls: 'Substance', of: 'snow', size: [800, 800, 20], kg: 9999,
            desc: 'Across the open roof the wind has combed the snow into long ridges, all running the same way, like sand at low tide.' },
          tin_shed: { name: 'tin shed', also: 'tin, shed, corrugated tin', cls: 'View', of: 'tin', size: [400, 300, 250], kg: 2000,
            desc: 'The transmitter shed, a tin box humming to itself to the east, snow sliding off its warm roof in little avalanches. The door is round the side, east.' },
          coping: { name: 'coping', also: 'cap, coping stones', cls: 'Fixture', of: 'stone', size: [2000, 30, 10], kg: 9999,
            desc: 'The stone coping along the top of the parapet, under a cap of snow as smooth as icing.' },
          stair_door: { name: 'stair door', also: 'door, steel door', cls: 'Fixture', of: 'steel', size: [85, 6, 200], kg: 60,
            desc: 'The steel door at the head of the transmitter stair, swinging in the wind on its closer. Snow has built a little ramp against its foot.',
            verbs: { open: 'It’s open, and banging. The stair goes *down*.', close: 'You pull it to. The wind pulls it open again at once, as if it had an appointment.' } },
          chimney_stack: { name: 'chimney stack', also: 'chimney, chimneys, stack', cls: 'Fixture', of: 'brick', size: [150, 80, 300], kg: 9999,
            desc: 'A brick chimney stack, the hotel’s boilers breathing out of it in a thin brown smoke that the wind takes away at once.',
            feel: 'brick, wonderfully warm, the snow melting off it as fast as it lands', smell: 'coal smoke, sulfur and soot' },
          water_tank: { name: 'water tank', also: 'tank, cistern, water tower', cls: 'Fixture', of: 'steel', size: [300, 300, 350], kg: 9999,
            desc: 'The hotel’s water tank on its iron legs, with a conical roof capped in snow. Somewhere inside, eighteen floors of bathwater are thinking about freezing.',
            verbs: { knock: 'A deep, full note, like a bell under water.', climb: 'Its ladder is iced from top to bottom. No.' } },
          skylight: { name: 'skylight', also: 'glass roof, roof light', cls: 'Fixture', of: 'glass', size: [200, 150, 40], kg: 200,
            desc: 'A skylight over the hotel’s top stairwell, buried in snow, glowing faintly from beneath like a lamp under a sheet.' },
          turnbuckle: { name: 'turnbuckle', also: 'anchor bolt, anchor', cls: 'Fixture', of: 'steel', size: [10, 10, 40], kg: 20,
            desc: 'A frosted turnbuckle bolted to the roof, where one of the tower’s guy wires comes down out of the dark and is screwed tight. It hums against your palm.' },
          pigeons: { is: 'bird', name: 'pigeons', also: 'pigeon, birds', many: true,
            desc: 'A dozen pigeons packed into the lee of the water tank, fluffed up into gray balls, every one of them furious about the weather.',
            pet: 'The nearest pigeon lets you touch it for one second, then reconsiders, loudly.',
            verbs: { feed: 'You have nothing a pigeon would want. They look at you as if they knew it all along.' } },
          spent_bulb: { name: 'spent bulb', also: 'bulb, red bulb', cls: 'Prop', of: 'glass', size: [8, 8, 14], kg: 0.1, hidden: true,
            desc: 'A big red warning-lamp bulb, burnt out, changed by some rigger last autumn and dropped where he stood. The filament rattles inside when you shake it.' }
        }
      },

      // -------------------------------------------------------------- the transmitter shed
      shed: {
        terrain: { like: 'workshop', floor: 'wood', walls: 'tin', over: 'tin', windows: false },
        listen: 'the transmitter’s deep hum, relays clicking, and the tin walls pinging in the heat',
        smell: 'hot metal, ozone, oil, and wet wool drying on somebody',
        things: {
          tin_sheeting: { name: 'tin sheeting', also: 'tin, corrugated tin, tin walls', cls: 'Fixture', of: 'tin', size: [400, 1, 250], kg: 200,
            desc: 'The shed is corrugated tin on an iron frame, bolted down against the wind. Snow melts off the outside of it in the heat and freezes again at the eaves.',
            verbs: { knock: 'A tinny boom rolls round the shed, and the transmitter hums on regardless.' } },
          check_receiver: { is: 'radio', name: 'check receiver', also: 'receiver, radio, set',
            desc: 'A battered little receiver on a shelf, for listening to what the transmitter is actually sending. Engineers trust their ears more than their meters.',
            sound: [{ if: 'ch=1 !on_line', say: 'The check receiver gives out the carrier and nothing on it: a clean, empty hum.' }, 'The check receiver murmurs Radio Wexley back to itself.'] },
          locker: { name: 'steel locker', also: 'locker, wardrobe', cls: 'Cabinet', of: 'steel', size: [60, 50, 180], kg: 45, holds: 200, lid: true,
            desc: 'A tall gray steel locker, the engineers’ wardrobe, with KAMINSKI on a strip of tape on the door and three older names crossed out above it.',
            behind: { text: 'You look into the gap behind the locker. Somebody has wedged a calendar back there, years ago, and forgotten it.', reveals: 'old_calendar', again: 'Only dust, and a spider who has seen it all.' } },
          flashlight: { is: 'flashlight', name: 'flashlight', also: 'torch, electric torch', in: 'locker',
            desc: 'A long steel flashlight, dented, with fresh batteries in it and KAMINSKI scratched on the barrel. It throws a beam you could lean on.' },
          coveralls: { name: 'coveralls', also: 'overalls, boiler suit', cls: 'Wearable', of: 'cotton', size: [60, 12, 150], kg: 1.4, many: true, in: 'locker',
            desc: 'A pair of blue engineer’s coveralls, rolled at the cuffs, smelling of oil and starch.', smell: 'oil and starch' },
          red_notice: { name: 'red notice', also: 'notice, warning notice, high voltage sign', cls: 'Readable', of: 'card', size: [30, 0.2, 20], kg: 0.05, take: false, fixedText: 'It’s screwed to the cabinet, and for a reason.',
            desc: 'A notice in red on the transmitter cabinet, and a second hand under it.',
            text: 'HIGH VOLTAGE. DO NOT. And under it, in square capitals: I MEAN IT.' },
          readings_book: { name: 'readings book', also: 'readings, logbook, meter book', cls: 'Readable', of: 'paper', size: [20, 30, 2], kg: 0.6,
            desc: 'A cloth-bound book hanging on a nail by the meters, for the readings the station has to take every half hour by law.',
            text: 'Columns: PLATE VOLTS, PLATE AMPS, ANTENNA AMPS, FREQ. Every half hour since six, in square capitals, the same numbers. At 11:30 P.M., in the margin: COLD. SNOWING. WHERE IS EVERYBODY.' },
          thermometer: { is: 'thermometer', name: 'wall thermometer', also: 'thermometer',
            desc: [{ if: 'in:shed', say: 'A tin thermometer from the wall by the door, reading ninety degrees in here, which nobody outside would believe.' }, 'A tin thermometer off the wall of the transmitter shed, its red thread sinking as fast as it decently can.'] },
          wooden_stool: { is: 'stool', name: 'wooden stool', also: 'stool',
            desc: 'A three-legged wooden stool, for sitting on while you write down the readings and sweat.' },
          pliers: { name: 'pliers', also: 'pair of pliers, side cutters', cls: 'Tool', of: 'steel', size: [5, 2, 18], kg: 0.25, many: true, gives: 'cut',
            desc: 'A pair of insulated side-cutting pliers, the handles wrapped in black tape.' },
          meltwater: { is: 'puddle', name: 'meltwater', also: 'puddle',
            desc: 'A puddle of meltwater by the door, where the snow off everyone’s shoes has given up in the heat.' },
          old_calendar: { is: 'calendar', name: 'old calendar', hidden: true,
            desc: 'A calendar for 1949 from a radio-parts supplier, the pages curled with heat, stopped at February. A girl in a ski sweater smiles at a mountain.',
            text: 'FEBRUARY 1949. Somebody has written on the 12th: BOILER BLEW — SHED 104°. And on the 13th: STILL 104°.' }
        }
      },

      // -------------------------------------------------------------- the seventeenth-floor corridor
      corridor: {
        terrain: { like: 'corridor', floor: 'wood', walls: 'plaster' },
        listen: 'a radio behind a door, the elevator cables creaking, and somebody snoring very steadily in 1704',
        smell: 'carpet shampoo, hothouse lilies, and room-service coffee going cold',
        things: {
          writing_desk: { is: 'desk', name: 'writing desk', also: 'desk, alcove', size: [80, 45, 75], kg: 25,
            desc: 'A little writing desk in an alcove by the elevator, for guests with letters to write and nobody to talk to, with a blotter and a rack of picture postcards of the Wexley lit up at night.' },
          red_carpet: { is: 'rug', name: 'red carpet', also: 'carpet, runner', size: [200, 2000, 1], kg: 60,
            desc: 'A red carpet runner the length of the corridor, thick enough to lose a shoe in, with a pattern of little gold keys.',
            under: { text: 'You turn back the end of the runner by the elevator. Under it, pressed flat, is a hotel room key on a brass tag.', reveals: 'room_key', again: 'Only the floorboards, waxed to the color of tea.' } },
          room_key: { is: 'key', name: 'room key', also: 'key, brass tag, tag', of: 'brass', hidden: true,
            desc: 'A hotel room key on a heavy brass tag: 1709. If found, drop in any mailbox. The Wexley Hotel will pay postage.' },
          sconces: { name: 'brass sconces', also: 'sconces, sconce, wall lamps', cls: 'Light', of: 'brass', size: [15, 15, 30], kg: 1.5, many: true, lit: true, take: false, fixedText: 'They’re wired into the wall, and the Wexley counts them.',
            desc: 'Brass sconces with little pleated shades, one between every pair of doors, burning a soft hotel yellow.' },
          numbered_doors: { name: 'numbered doors', also: 'doors, room doors, 1703, 1704, 1705', cls: 'Fixture', of: 'oak', size: [90, 5, 210], kg: 40, many: true,
            desc: 'Oak doors with brass numbers, 1702 to 1720, every one shut, every one with a DO NOT DISTURB card on its knob except 1704, which is snoring.',
            verbs: { knock: 'You knock at 1703. After a while a man’s voice tells you, at some length, what time it is.', open: 'Locked, every one of them. The Wexley is that kind of hotel.' } },
          little_shelf: { is: 'shelf', name: 'little shelf', also: 'shelf',
            desc: 'A little walnut shelf by the elevator, just big enough for the house phone and a pad of message forms.' },
          floor_indicator: { name: 'floor indicator', also: 'little arrow, arrow, indicator, dial', cls: 'Fixture', of: 'brass', size: [40, 5, 20], kg: 3,
            desc: 'A brass half-moon over the elevator with an arrow that points to the floor the car is on. It points, firmly, at L.' },
          mail_chute: { name: 'mail chute', also: 'chute, letter box, mail slot', cls: 'Fixture', of: 'brass', size: [12, 6, 300], kg: 40,
            desc: 'A brass mail chute running down the wall beside the elevator, with a glass front so you can watch the letters fall past from the floors above. None are falling tonight.',
            verbs: { use: 'You have nothing to mail, and nothing would go anywhere tonight anyway: the post office is under four feet of snow.', open: 'The slot flaps open on a draft of cold air from eighteen floors of chute.' } },
          half_moon_table: { is: 'table', name: 'half-moon table', also: 'console table, hall table', size: [90, 40, 80], kg: 15,
            desc: 'A half-moon table against the wall[[lilies|, with a vase of hothouse lilies on it]], polished to a shine the color of strong tea.' },
          lilies: { name: 'hothouse lilies', also: 'lilies, lily, flowers', cls: 'Prop', of: 'flower', size: [20, 20, 60], kg: 0.4, many: true, tags: 'flower pretty',
            desc: 'White hothouse lilies in a tall vase, flown in from somewhere warm before the snow shut the airport. Their pollen has made a little yellow dust on the table.',
            smell: 'lilies, heavy and sweet, like a wedding or a funeral' },
          room_service_tray: { name: 'room-service tray', also: 'tray, silver tray', cls: 'Prop', of: 'silver', size: [45, 30, 4], kg: 1.5,
            desc: 'A room-service tray left on the carpet outside 1711[[club_sandwich|, under a white napkin]]: [[club_sandwich=a club sandwich nobody finished; coffeepot=a silver pot of coffee|nothing on it but crumbs]].' },
          club_sandwich: { name: 'club sandwich', also: 'sandwich, napkin', cls: 'Prop', of: 'bread', size: [12, 12, 8], kg: 0.25, tags: 'food',
            desc: 'Three triangles of a club sandwich on toast, with a toothpick through each, left by a guest who lost interest. The Wexley’s night cook went home at ten.',
            verbs: { eat: 'You eat one triangle of the club sandwich, standing up in a hotel corridor at one in the morning. Turkey, bacon, cold toast. Glorious.' } },
          coffeepot: { name: 'silver coffeepot', also: 'coffeepot, coffee pot, coffee', cls: 'Drink', of: 'coffee', size: [12, 12, 20], kg: 0.9, endless: true,
            desc: 'A little silver coffeepot[[room_service_tray| on the tray]], still faintly warm.', feel: 'silver, still faintly warm',
            drink: 'You drink from the spout like a sailor. Hotel coffee, strong and lukewarm, and a mercy.' },
          shoes: { name: 'pair of shoes', also: 'shoes, brogues', cls: 'Wearable', of: 'leather', size: [12, 30, 12], kg: 1, many: true,
            desc: 'A pair of brown brogues put out for polishing outside 1714, with the boot-boy snowed in at home and no polish coming.' },
          corridor_fire_door: { name: 'fire door', also: 'push bar, fire stairs, stairs', cls: 'Fixture', of: 'steel', size: [90, 6, 200], kg: 60,
            desc: 'A steel fire door at the end of the corridor. The fire stairs behind it go up one floor to Radio Wexley.',
            verbs: { open: 'It opens on the fire stairs. *Up* goes back to the station.', push: 'The bar clanks. The stairs beyond go *up* to the station.', climb: 'The fire stairs go *up*, one floor, to Radio Wexley.' } }
        }
      },

      // -------------------------------------------------------------- suite 1701
      suite: {
        terrain: { like: 'room', floor: 'wood', windows: true },
        owner: 'pruitt',
        listen: 'the walnut radio, low, and ice settling in the bucket like somebody shifting in their sleep',
        smell: 'good whiskey, shaving soap, and the hot-dust smell of an electric fire',
        things: {
          deep_armchair: { is: 'armchair', name: 'deep armchair', also: 'armchair, armchairs, deep chairs, chairs, chair', owner: 'pruitt',
            desc: 'A deep green armchair by the radio, with a dent in the cushion the exact shape of an account executive who listens to every broadcast from it.',
            under: { text: 'You run a hand down the side of the cushion. Down in the crack, cold and thin, is a silver collar stay.', reveals: 'collar_stay', again: 'Only crumbs from the hotel’s little crackers.' } },
          collar_stay: { name: 'collar stay', also: 'stay, silver stay', cls: 'Prop', of: 'silver', size: [1, 0.2, 6], kg: 0.003, hidden: true, owner: 'pruitt',
            desc: 'A little silver collar stay, the kind a tidy man puts in his shirt points so they never curl. It has an L engraved at the top.' },
          suite_window: { is: 'window', name: 'suite window', also: 'window',
            desc: 'A tall window full of snow, with heavy gold curtains held back by tasseled ropes. Below, eighteen floors of white nothing.' },
          fountain_pen: { is: 'pen', name: 'fountain pen', also: 'pen', owner: 'pruitt',
            desc: 'A black fountain pen with a gold band, laid exactly parallel to the papers on the desk. It writes, presumably, in a straight line.' },
          bar_towel: { name: 'bar towel', also: 'towel', cls: 'Prop', of: 'linen', size: [40, 30, 1], kg: 0.1,
            desc: 'A white linen towel under the ice bucket, dark and cold where the bucket has been sweating on it all night.', feel: 'cold, wet linen' },
          electric_fire: { name: 'electric fire', also: 'fire, heater, fireplace', cls: 'Fire', of: 'steel', size: [60, 25, 50], kg: 12, take: false,
            desc: 'An electric fire in a marble surround, its glass coals glowing a hopeful orange. It gives out about as much heat as a candle with ambitions.' },
          cardboard_bee: { name: 'cardboard bee', also: 'bee, cutout, display card', cls: 'Readable', of: 'card', size: [40, 2, 60], kg: 0.5,
            desc: 'A cardboard display propped in the corner: a cartoon bee in a bow tie, the size of a child, holding up a yellow tin.',
            text: 'SMOOTH AS A MERRIWEATHER’S. Soothes the throat — Sweetens the voice. On sale at druggists everywhere.' },
          briefcase: { name: 'pigskin briefcase', also: 'briefcase, attaché case', cls: 'Bag', of: 'leather', size: [42, 10, 30], kg: 1.6, holds: 10, carry: [4, 10], owner: 'pruitt', lid: true, locked: 'ch>=9', lockedText: 'Locked. Mr. Pruitt keeps the key on his watch chain.',
            desc: 'A pigskin briefcase with brass locks, standing by the armchair with its handle squared to the wall.' },
          letterhead: { name: 'letterhead', also: 'notepaper, stationery', cls: 'Readable', of: 'paper', size: [18, 25, 1], kg: 0.1,
            desc: 'A leather folder of hotel notepaper on the desk, cream laid paper with a little engraving of the Wexley at the top.',
            text: 'THE WEXLEY HOTEL — Eighteen Floors Above the City — Home of Radio Wexley. Every sheet is blank. Mr. Pruitt writes his letters elsewhere.' },
          magazine: { name: 'magazine', also: 'variety, trade weekly', cls: 'Readable', of: 'paper', size: [28, 38, 1], kg: 0.2,
            desc: 'This week’s Variety, folded back at the radio pages, with one paragraph boxed in fountain pen.',
            text: 'The boxed paragraph: “Meridian is said to be shopping for a whodunit to fill its midnight slot coast to coast. Network brass hint a deal is close.” Underneath, a headline: TV HYPOES SPONSOR JITTERS; NIGHT RADIO HOLDS.' },
          crystal_ashtray: { is: 'ashtray', name: 'crystal ashtray', also: 'ashtray', of: 'crystal',
            desc: 'A heavy crystal ashtray on the side table, polished, spotless, and empty. Nobody in this suite has used it all night.' }
        }
      }

    },

    // ================================================================ PEOPLE
    // what they are like with things, for taking, asking and trading (keepers-world.js: Person)
    traits: {
      desmond: { hobbies: 'the late shift; flowers for his wife', vices: 'smoking on the fire stairs', favorites: 'flower picture', kin: { vivian: 'his wife' }, notice: 0.7 },
      hollis: { hobbies: 'running order; the clock, to the second', vices: 'sandwiches eaten standing up', favorites: 'food drink', notice: 0.85, theft: 'fierce' },
      teddy: { hobbies: 'his voice; a good suit', vices: 'sweets in the studio', favorites: 'sweet clothes', notice: 0.5, theft: 'laughs', generous: 1 },
      winnie: { hobbies: 'the organ; knitting between numbers', vices: 'humbugs', favorites: 'music wool', notice: 0.7, generous: 1 },
      vivian: { hobbies: 'clothes; flowers; waiting', vices: 'a sharp tongue', favorites: 'flower clothes', kin: { desmond: 'her husband' }, notice: 0.8, generous: -1 },
      pruitt: { hobbies: 'contracts; a fountain pen', vices: 'gold cufflinks', favorites: 'gold silver', notice: 0.9, theft: 'fierce', generous: -2 }
    },
    people: {
      desmond: {
        out: 'ch>=1 ch<=3',                               // out cold on the couch: he takes nothing and answers nothing
        role: 'the Night Clerk',
        attitude: 0,
        likes: 'smoking flower picture keepsake',
        dislikes: 'book reading',
        smell: 'bay rum, hair oil and a good Turkish cigarette',
        height: 'a shade taller than you, and he stands as if it were more',
        self: '@desmond: Born in a theatrical trunk in Cincinnati, darling. Played juveniles until the voice dropped into its proper place. And I have been the Night Clerk for twelve years, which is the only part of the story anyone needs.',
        weather: 'He regards the window as a rival.\n@desmond: Snow is very bad for the voice, darling, and very good for the listeners. Nobody goes out, and everybody tunes in.',
        knows: {
          hollis: '@desmond: Hollis is a dear man with an ulcer for a heart and a stopwatch for a soul. Every show needs one.',
          teddy: '@desmond: The boy. He has a voice, I’ll allow. In ten years he may learn what to do with it.\nHe says the boy fondly, the way one speaks of a promising dog.',
          winnie: '@desmond: Winnie is the only person in the building who has never once asked me for anything. I find it restful. And very slightly unnerving.',
          vivian: 'Desmond waves a hand.\n@desmond: Vivian is my wife in the legal sense, darling, and a nurse in every other. She was always better at taking a pulse than a joke.',
          pruitt: '@desmond: Mr. Pruitt is a very smooth young man who sells cough drops, and thinks he sells me. I let him think it.'
        },
        gift: {
          cigarettes: { say: 'Desmond shakes one out of the pack and tucks it behind his ear for later, and looks at you as if you might, after all, have a future in radio.', att: 18 },
          flower: { say: 'Desmond tucks the flower into his cravat and admires the effect in the nearest glass.\n@desmond: The listeners can’t see it, darling. Which is exactly why it matters.', att: 12 }
        },
        react: {
          compliment: 'Desmond accepts the compliment as his due, and waits a moment in case there is more.',
          thank: 'Desmond inclines his head, the way a king acknowledges a peasant who has found his glove.',
          hug: 'Desmond allows it, briefly, and then straightens his cravat as if it had been through a war.'
        },
        topics: {
          voice: { label: 'His voice', nouns: 'voice, gargle, throat, cello, low notes', badge: true,
            say: '@desmond: The voice is the whole of the instrument, darling, and it must be kept like a Stradivarius. A salt-water gargle at noon. Not one word spoken before one in the afternoon. And never, ever a cold drink.\nHe demonstrates the low notes for you, unasked.' },
          cravat: { label: 'His cravat', nouns: 'cravat, silk, tie, clothes, shirtsleeves, dressing',
            say: 'Desmond touches the silk at his throat.\n@desmond: A cravat. From a little shop in London, in 1937. The listeners can’t see it, and that is exactly why it matters: one dresses for the part, even on the radio. Especially on the radio.' },
          fans: { label: 'His listeners', nouns: 'fans, fan mail, fan letters, listeners, toledo, honey jars',
            say: '@desmond: I answer every letter personally. That is, Hollis’s secretary answers them and I sign. Forty states send honey. A widow in Toledo has sent a jar every month for six years, and my flat has enough honey in it to sweeten the river.' },
          mustache: { label: 'His mustache', nouns: 'mustache, moustache, pencil mustache',
            say: 'Desmond strokes the pencil mustache with one finger.\n@desmond: Insured, darling. Though only informally, with a man who owed me money.' },
          hollywood: { label: 'Hollywood', nouns: 'hollywood, pictures, movies, films, screen test, camera', secret: 1,
            deflect: '@desmond: The pictures are a vulgar medium, darling, for people who need to see things.\nHe turns the conversation to his profile.',
            say: 'At last Desmond comes to the screen test.\n@desmond: In 1937, darling. Three days in Burbank, a makeup man who sighed, and a camera that did not care for my chin. The voice was perfect, they told me. Very kindly. I took the train home, and I have not been to a picture since.' },
          nerves: { label: 'His nerves', nouns: 'nerves, stage fright, nervous, fright, scared, sick', secret: 2,
            deflect: 'Desmond laughs, a little too beautifully.\n@desmond: Nerves, darling, are for understudies.',
            say: 'Desmond looks at his hands. When he speaks, it is very quietly.\n@desmond: I am sick before every broadcast. Every one, six hundred and eleven of them. The cigarette at the commercial is to stop my hands shaking. And if you ever tell a soul, darling, I shall deny it in my very best voice.' }
        }
      },

      hollis: {
        role: 'the producer',
        attitude: 0,
        likes: 'food time drink',
        dislikes: 'smoking',
        smell: 'pencil shavings, cold coffee and the chalky mint of stomach tablets',
        height: 'about your height, stooped over a stopwatch',
        self: '@hollis: I’ve been in radio since it was crystal sets and cat’s whiskers. Twenty-two years, which in radio is about a hundred and ten. I’ve produced the Night Clerk since 1946, and aged accordingly.',
        weather: 'That is all the attention he gives it.\n@hollis: The snow’s the network’s fault, like everything else. I’ll be sending them a memo.',
        knows: {
          desmond: 'Hollis rubs his eyes.\n@hollis: Desmond is the best voice in the city and the worst behaved. The show wouldn’t last a week without either.',
          teddy: '@hollis: Teddy’s a good kid with a good voice, and a bad habit of wanting things out loud.',
          winnie: '@hollis: Winnie has never missed a cue in all the years I’ve known her. Never once complained. Some nights I think she’s the only professional in the building.',
          vivian: '@hollis: I met Mrs. Vail at the station Christmas party in ’49, the last one she came to. Liked her a good deal better than the party.',
          pruitt: 'Hollis lowers his voice.\n@hollis: Pruitt is the man who signs the checks for the man who signs the checks. And he smiles like a dentist.'
        },
        gift: {
          club_sandwich: { say: 'Hollis looks at the sandwich as if it were a telegram from home. He eats it in four bites, standing up, and for one whole minute the stopwatch doesn’t matter.', att: 18, eat: true },
          ham_sandwich: { say: 'Hollis eats Midge’s sandwich without asking whose it is, which is the most relaxed you have ever seen him.', att: 14, eat: true },
          cigarettes: { say: 'Hollis pushes the pack back at you.\n@hollis: Gave them up in ’47. Took up ulcers instead.', att: -2, keep: false },
          food: { say: 'Hollis eats it absently, the way he does everything that isn’t timed.\n@hollis: Thanks.\nHe says it to the stopwatch.', att: 10, eat: true }
        },
        react: {
          compliment: '@hollis: Thank you.\nHe says it to the stopwatch, which is where he keeps his feelings.',
          thank: 'Hollis waves it off.\n@hollis: Thank me when the network renews.'
        },
        topics: {
          stopwatch: { label: 'His stopwatch', nouns: 'stopwatch, stop watch, timing, seconds', badge: true,
            say: 'Hollis holds up the stopwatch on its cord, a heavy chrome thing with a crack across the glass.\n@hollis: This has timed every Night Clerk since 1946. Radio is not an art, whatever Desmond thinks. It’s a matter of seconds, and anybody who says different has never run long into the network news.' },
          stomach: { label: 'His stomach tablets', nouns: 'tablets, stomach, ulcer, stomach tablets, bismuth',
            say: 'Hollis rattles the tin in his shirt pocket.\n@hollis: Bismuth and chalk, for an ulcer the size of Ohio. The doctor says no coffee, no cigars and no radio. I’ve given up the cigars.' },
          ruby: { label: 'Ruby', nouns: 'ruby, switchboard, operator, hotel switchboard',
            say: 'Hollis almost smiles.\n@hollis: Ruby runs the Wexley switchboard nights. Calls everybody honey, including the mayor. Knows more about this hotel than the management does.' },
          television: { label: 'Television', nouns: 'television, tv, video, the furniture',
            say: '@hollis: The furniture, you mean. Give it five years and every living room in America will have a piece of furniture staring at it, and radio will be something people listen to in the car.\nHe says it like news of a death in the family, which perhaps it is.' },
          cleveland: { label: 'His own station', nouns: 'cleveland, first station, own station, career, past', secret: 1,
            deflect: '@hollis: My past is a matter for the network’s lawyers.\nHe goes back to his stopwatch.',
            say: '@hollis: I ran my own station once. Cleveland, 1932. Two hundred and fifty watts, a dance band, and a bank that failed on a Tuesday. I was on the air nine months. I still have the microphone, in a closet at home. Can’t tell you why I keep it.' }
        }
      },

      teddy: {
        role: 'the announcer',
        attitude: 0,
        likes: 'food sweet clothes warm',
        dislikes: 'desk office',
        smell: 'brilliantine, wet wool and cheap rye',
        height: 'a head taller than you, most of it elbows',
        self: '@teddy: I grew up in Dayton listening to the Night Clerk under the covers, on a crystal set I built myself. Did a hitch in the Army, finished college on the GI Bill, and I’ve been the voice between the programs at Radio Wexley ever since.\nHe does a station break for you, to prove it.',
        weather: 'Teddy looks at the snow and does the voice.\n@teddy: Radio Wexley, at the top of the Wexley Hotel, where it is snowing, and snowing, and snowing.\nThen he looks embarrassed.',
        knows: {
          desmond: '@teddy: Desmond’s the best there is. And impossible. He calls me ‘the boy.’ I’ve stopped minding. Mostly.',
          hollis: '@teddy: Hollis hired me off a college station on the strength of a single station break. He’s been timing me ever since.',
          winnie: '@teddy: Mrs. Tullow knits me socks every winter, whether I need them or not. She brought me soup once, when I had the grippe. She’s everybody’s grandmother.',
          vivian: '@teddy: I’ve only seen Mrs. Vail once, at a Christmas party. She told Desmond his tie was crooked, in front of everybody. Bravest thing I ever saw.',
          pruitt: '@teddy: Mr. Pruitt told me once I had a voice like warm honey. Then he sent a memo saying it was too warm.'
        },
        gift: {
          gingersnaps: { say: 'Teddy eats a gingersnap in two bites, and then another.\n@teddy: Mrs. Tullow makes these. I’d know them anywhere.', att: 12, eat: true },
          fedora: { say: 'Teddy puts the fedora on, tilts it, and looks at his reflection in anything shiny. He gives it back with a sigh.\n@teddy: Makes me look like a man who owes money.', att: 4, keep: false },
          food: { say: 'Teddy eats it at once, like a boy home from school, and thanks you with his mouth full.', att: 10, eat: true }
        },
        react: {
          hug: 'Teddy hugs you back like a man who has been waiting all night for somebody to.',
          compliment: 'Teddy goes red to the ears.\n@teddy: Thanks.\nHe says it in his announcer’s voice, which only makes it worse.'
        },
        topics: {
          announcing: { label: 'Announcing', nouns: 'announcing, station break, station breaks, how to announce, call letters, voice', badge: true,
            say: '@teddy: The secret of a station break is to sound like you’ve just come in from somewhere lovely and you’re about to go back. Smile with your back teeth. Never breathe on a p.\nHe shows you, and it is very good.' },
          dayton: { label: 'Dayton', nouns: 'dayton, home, family, mother, growing up',
            say: '@teddy: My mother still listens every night, back in Dayton. She sends me a postcard every Monday rating my station breaks out of ten. My best was a nine. She’s saving the ten.' },
          college: { label: 'College', nouns: 'college, class of 48, campus, university, college station, gi bill',
            say: '@teddy: I went to college at seventeen and got drafted out of it. Came back on the GI Bill and spent every spare hour at the campus station. One microphone, one turntable, and a faculty adviser who believed in me. Class of ’48.' },
          army: { label: 'The Army', nouns: 'army, service, signal corps, japan, yokohama',
            say: '@teddy: Signal Corps, in Japan, after the surrender. I read the news to bored GIs over an Army transmitter in Yokohama. Had a fan club of three. One of them still sends a card at Christmas.' },
          lessons: { label: 'His voice lessons', nouns: 'lessons, voice lessons, elocution, accent, teacher, mrs albright', secret: 1,
            deflect: '@teddy: It’s all natural. Every bit of it.\nHe goes pink.',
            say: 'Teddy gives in.\n@teddy: All right. Tuesdays and Thursdays, a Mrs. Albright, above a piano shop on Fourth Street. A dollar a lesson, to iron the Ohio out of my vowels. She makes me read Shakespeare with a pencil between my teeth. If you tell Midge, I’ll never hear the end of it.' },
          ruby: { label: 'Ruby', nouns: 'ruby, switchboard, sweetheart, girlfriend, girl', secret: 2,
            deflect: '@teddy: I don’t know any Ruby.\nHe says it much too fast.',
            say: 'Teddy goes red from the collar up.\n@teddy: Ruby. On the hotel switchboard. I’ve never actually met her. I ring her every night for the time check, and she calls me honey, and for eight months I’ve been trying to work up the nerve to go down to the lobby and look.' }
        }
      },

      winnie: {
        role: 'the organist',
        attitude: 1,
        likes: 'flower music wool sweet',
        dislikes: 'smoking',
        smell: 'violet water, and tea',
        height: 'a head shorter than you, and a good deal straighter',
        self: '@winnie: There isn’t much to tell, dear. I played for the silent pictures at the Bijou in the afternoons, and for Radio Wexley at night, until the talkies came. Since then it’s been only Wexley: thirty-one years. I knit. I make the tea. I go home on the first streetcar.',
        weather: 'She peers at it over her spectacles.\n@winnie: I’ve seen worse, dear. The winter of ’99, when I was a little girl. My father dug a tunnel to the henhouse.',
        knows: {
          desmond: '@winnie: Desmond is the Night Clerk, dear. He’ll tell you so himself. He takes his tea with honey and lemon, and his applause with everything.',
          hollis: '@winnie: Mr. Ware works too hard and eats too little. I’ve told him so, and he says, ‘Yes, Winnie,’ and goes on doing both.',
          teddy: '@winnie: Teddy is a dear boy who ought to wear a hat in this weather, and ought not to carry that flask. He’ll learn, dear. They all do.',
          vivian: '@winnie: Mrs. Vail always sent a card at Christmas, even after she stopped coming to the party. Addressed to the lady at the organ.',
          pruitt: '@winnie: Mr. Pruitt calls me the little lady at the organ, and always holds the door. I’ve never once seen him eat one of his own Honey Drops.'
        },
        gift: {
          carnation: { say: 'Winnie holds the carnation under her nose a long moment, and then pins it to her cardigan beside the cameo, and pats your hand.', att: 15 },
          lilies: { say: '@winnie: Hothouse lilies! Much too grand for an old organist, dear.\nShe takes them anyway, and smells them with her eyes shut.', att: 12 },
          flower: { say: '@winnie: How lovely, dear.\nShe finds it a place.', att: 10 }
        },
        react: {
          compliment: '@winnie: Go on with you, dear.\nShe looks pleased all the same.',
          hug: 'Winnie pats your back twice, briskly, the way you would burp a baby, and lets you go.'
        },
        topics: {
          bijou: { label: 'The silent pictures', nouns: 'bijou, silent pictures, silents, pictures, movies, picture palace, talkies', badge: true,
            say: 'Winnie’s eyes go bright.\n@winnie: I played the Bijou on Market Street, dear, three shows a day. Valentino, and Lillian Gish, and a dog called Rin Tin Tin. I made it all up as the picture went: storms, chases, kisses. When the talkies came, the manager gave me a box of chocolates and a week’s notice.' },
          knitting: { label: 'Her knitting', nouns: 'knitting, socks, wool, needles, knit',
            say: '@winnie: I knit because my hands won’t sit still, dear. They never have. Socks, mostly. Socks for everybody. There are men in this building who haven’t bought a sock since the war.' },
          church: { label: 'Church', nouns: 'church, hymns, hymn, sunday, hymn book, choir, st marks',
            say: '@winnie: I play at St. Mark’s on Sunday mornings, dear, for the nine o’clock. I come straight from the Night Clerk without sleeping, and nobody at St. Mark’s has ever noticed that the processional is a little slow.' },
          shoes: { label: 'Her organ shoes', nouns: 'shoes, organ shoes, soft shoes, pedals',
            say: 'Winnie lifts one foot to show you.\n@winnie: Organ shoes, dear. Soft soles, made specially by a cobbler on Elm Street. You can’t play the pedals in street shoes. You’d sound like a carthorse.' },
          surprise: { label: 'The gray sock', nouns: 'gray sock, half-made sock, whose sock, birthday, surprise', secret: 2,
            deflect: 'Winnie lays a hand over her knitting.\n@winnie: Some things are a surprise, dear.',
            say: 'Winnie lowers her voice.\n@winnie: The gray socks are for Teddy, dear. For his birthday, in February. His are all holes, and he’s too proud to say. He mustn’t know. I’ve knitted him a pair every winter for four years, and every year he’s astonished.' }
        }
      },

      vivian: {
        role: 'Desmond’s wife',
        attitude: -1,
        likes: 'flower clothes warm',
        dislikes: 'smoking',
        smell: 'snow, wet fur and a good French scent',
        height: 'about your height, and a good deal more with the hat',
        self: '@vivian: I was an Army nurse for two years, in a hospital outside Bristol full of boys from Ohio. I’ve nursed private cases since. I’m not the kind of woman who fusses. I’ve simply seen what happens when nobody does.',
        weather: '@vivian: I’ve never seen anything like it.\nShe corrects herself.\n@vivian: Once. In England, the winter of ’44, when the ambulances couldn’t get through.\nShe doesn’t say what happened then.',
        knows: {
          desmond: 'Mrs. Vail looks at the couch for a while.\n@vivian: I married the voice, in 1931. It took me twenty years to notice there was a man attached to it. And by then he’d noticed too.',
          hollis: '@vivian: Hollis Ware is the only man at this station who ever telephoned to ask how I was. I’ve never quite forgiven him for being kind about it.',
          teddy: '@vivian: The announcer boy looks as if he needs feeding and a good night’s sleep. In that order.',
          winnie: '@vivian: The organist sent me a card every Christmas. Even after. I always thought it a kindness, and I never knew what to do with a kindness from that building.',
          pruitt: 'Mrs. Vail’s mouth goes thin.\n@vivian: Mr. Pruitt once sent me a box of Honey Drops for my birthday. With the agency’s compliments, and his secretary’s signature.'
        },
        gift: {
          lilies: { say: 'Mrs. Vail holds the lilies at arm’s length, the way nurses hold everything, and then, when she thinks you aren’t looking, smells them.', att: 14 },
          flower: { say: 'Mrs. Vail takes the flower, looks at it, and almost smiles.', att: 10 },
          gloves: { say: 'Mrs. Vail pulls the gloves on over her cold fingers without a word, and the look she gives you is a good deal warmer than her hands.', att: 10 }
        },
        react: {
          compliment: '@vivian: Flattery is wasted on a woman of fifty in a wet hat.\nBut she sits up a little straighter.',
          insult: '@vivian: I’ve been spoken to worse by better.\nShe turns back to the couch.'
        },
        topics: {
          war: { label: 'The war', nouns: 'war, england, army, nursing, army nurse, bristol', badge: true,
            say: '@vivian: Two years in a hospital outside Bristol taught me three things. That men are braver than they look and sillier than they think. That tea fixes nothing and helps everything. And how to sleep standing up. I haven’t needed the last one since. Until tonight.' },
          bracelet: { label: 'Her charm bracelet', nouns: 'bracelet, charm bracelet, charms, charm',
            say: 'Mrs. Vail turns her wrist so the charms chime: a little Eiffel Tower, a cable car, a slipper, a tiny microphone.\n@vivian: One for every city Desmond played in the old days. He bought the first, and I bought the rest. After a while it was only me buying.' },
          hat: { label: 'Her fur hat', nouns: 'fur hat, hat, fur, persian lamb',
            say: 'Mrs. Vail touches the fur hat as if she had forgotten it was there.\n@vivian: Persian lamb. A present from a better year. It’s had more snow on it tonight than in the rest of its life.' },
          meeting: { label: 'How they met', nouns: 'how they met, wedding, married, marriage, pittsburgh, met', secret: 1,
            deflect: '@vivian: That’s a long story, and an old one, and I’m too tired for both.',
            say: '@vivian: A road company in Pittsburgh, in 1931. Desmond was playing a ghost, and I was an usherette. He proposed in the alley behind the theater, in the rain, in costume. I said yes to the voice. I’ve been finding out about the rest of him ever since.' },
          letters: { label: 'His old letters', nouns: 'letters, love letters, keepsake, hatbox, road letters', secret: 2,
            deflect: 'Mrs. Vail looks at you as if you had asked to see her bank book, and says nothing at all.',
            say: 'Mrs. Vail’s voice goes very quiet.\n@vivian: I’ve kept every letter he wrote me from the road in ’33 and ’34. Sixty-one of them, in a hatbox on the top shelf. They’re very good letters. He always could write a letter. It was afterward he couldn’t manage.' }
        }
      },

      pruitt: {
        role: 'the sponsor’s man',
        attitude: 0,
        likes: 'writing desk gold silver',
        dislikes: 'food sweet',
        smell: 'expensive shaving soap, starch, and not a breath of tobacco',
        height: 'exactly your height, and somehow tidier about it',
        self: '@pruitt: I’m an account executive with Dunning, Dunning and Sloane. Which means I’m paid to worry on Merriweather’s behalf, and very well paid, and I worry beautifully.',
        weather: '@pruitt: The snow will do wonders for cough-drop sales by Tuesday.\nHe seems to mean it kindly.',
        knows: {
          desmond: '@pruitt: Mr. Vail is a great artist and a considerable expense. Merriweather’s has been proud to sponsor both for eleven years.',
          hollis: '@pruitt: Mr. Ware is a first-rate producer. He would be better still if he trusted the agency more and his stomach less.',
          teddy: '@pruitt: The boy reads copy beautifully. If a little warm. There has been a memo.',
          winnie: '@pruitt: The little lady at the organ is a treasure. The listeners write in that the theme is the best thirty seconds on the dial. After the commercial.',
          vivian: '@pruitt: I’ve had the pleasure of meeting Mrs. Vail on two occasions.\nHe smooths his tie, and leaves it there.'
        },
        gift: {
          magazine: { say: 'Mr. Pruitt takes the Variety, glances at the boxed paragraph, and folds it in half so that it doesn’t show.', att: 3 },
          food: { say: 'Mr. Pruitt looks at it with polite horror.\n@pruitt: I never eat between broadcasts.', att: -1, keep: false }
        },
        react: {
          compliment: 'Mr. Pruitt thanks you, and makes a small note of it, as if it might come in useful later.',
          thank: '@pruitt: It’s Merriweather’s you should thank.\nHe seems to mean it.'
        },
        topics: {
          advertising: { label: 'Advertising', nouns: 'advertising, agency, slogans, slogan, jingles, jingle, madison avenue, dunning', badge: true,
            say: 'Mr. Pruitt warms to it, with real pleasure.\n@pruitt: A slogan is a poem with a job. Smooth as a Merriweather’s: five words, three of them soft and one of them the client. I wrote it on a napkin at the Biltmore in 1946, and it has sold eleven million tins.' },
          television: { label: 'Television', nouns: 'television, tv, video, the future',
            say: '@pruitt: The future is television, and the clients know it. Inside five years Merriweather’s will want to be seen as well as heard.\nHe says it to you as if he were breaking it gently to the radio.' },
          hotel: { label: 'The Wexley', nouns: 'hotel, wexley hotel, room service, the wexley, suite 1701',
            say: '@pruitt: The agency keeps 1701 by the year, so that someone is always one floor from the broadcast. The Wexley does a very good room service, when its kitchen is not snowed in.' },
          smoking: { label: 'Smoking', nouns: 'smoking, cigarettes, cigarette, quit, gave up', secret: 1,
            deflect: 'Mr. Pruitt turns his lighter over once.\n@pruitt: I’m a moderate man in all things.',
            say: 'Mr. Pruitt makes a small confession.\n@pruitt: I gave up cigarettes two years ago, on my doctor’s orders. I’ve turned the lighter over every evening since, instead. It was my father’s. I haven’t lit it once. It would be like breaking a promise to two people.' },
          poetry: { label: 'Poetry', nouns: 'poetry, poem, poems, poet, verse, lighthouse', secret: 2,
            deflect: '@pruitt: Poetry is a young man’s mistake.\nHe smiles a little too smoothly.',
            say: '@pruitt: In 1931 a magazine in Chicago printed a poem of mine. Fourteen lines about a lighthouse. They paid me three dollars, and I have never been prouder of any check, including the large ones. I can still recite it.\nHe doesn’t.' }
        }
      }
    },

    // ================================================================ THE STORY’S OWN THINGS
    items: {
      script: { of: 'paper', size: [22, 28, 2], kg: 0.15 },
      cue_sheet: { of: 'paper', size: [22, 28, 0.1], kg: 0.005 },
      program_log: { of: 'wood', size: [23, 32, 1], kg: 0.4 },
      carbon: { of: 'paper', size: [22, 28, 0.1], kg: 0.004 },
      pages: { of: 'paper', size: [22, 28, 0.5], kg: 0.03 },
      thermos: { of: 'steel', size: [9, 9, 30], kg: 0.9 },
      cup: { of: 'porcelain', size: [9, 9, 7], kg: 0.18 },
      honey_tin: { of: 'tin', size: [8, 5, 1.5], kg: 0.05 },
      disc_nine: { of: 'shellac', size: [26, 26, 0.3], kg: 0.2 },
      scarf: { of: 'wool', size: [180, 25, 1], kg: 0.25 },
      flask: { of: 'silver', size: [9, 3, 13], kg: 0.3 },
      audition_disc: { of: 'lacquer', size: [27, 27, 0.5], kg: 0.25 },
      acetate: { of: 'lacquer', size: [41, 41, 0.5], kg: 0.6 },
      contract_letter: { of: 'paper', size: [21, 28, 0.1], kg: 0.01 },
      switch_slip: { of: 'card', size: [8, 13, 0.1], kg: 0.003 },
      chloral_bottle: { of: 'glass', size: [3, 3, 8], kg: 0.04 },
      score: { of: 'paper', size: [24, 31, 0.1], kg: 0.01 },
      first_script: { of: 'paper', size: [22, 28, 1], kg: 0.12 }
    },
    features: {
      typewriter: { of: 'steel', size: [45, 40, 25], kg: 14 },
      rednote: { of: 'paper', size: [12, 8, 0.1], kg: 0.002 },
      tube_script: { of: 'brass', size: [20, 15, 20], kg: 8 },
      stacks: { of: 'paper', size: [300, 30, 120], kg: 300 },
      signs: { of: 'glass', size: [60, 10, 20], kg: 4 },
      photos: { of: 'card', size: [400, 3, 120], kg: 15 },
      halldesk: { of: 'oak', size: [250, 70, 105], kg: 120 },
      mic1: { of: 'steel', size: [40, 40, 170], kg: 12 },
      mic2: { of: 'steel', size: [40, 40, 170], kg: 11 },
      sidetable: { of: 'wood', size: [35, 35, 75], kg: 4 },
      organ: { of: 'wood', size: [150, 110, 120], kg: 250 },
      organ_tt: { of: 'wood', size: [40, 35, 15], kg: 8 },
      screen: { of: 'canvas', size: [240, 4, 210], kg: 15 },
      chimes: { of: 'brass', size: [30, 15, 20], kg: 2 },
      studiodoor: { of: 'wood', size: [95, 10, 210], kg: 60 },
      studiowin: { of: 'glass', size: [300, 4, 90], kg: 120 },
      console: { of: 'steel', size: [240, 70, 100], kg: 180 },
      fxtable: { of: 'wood', size: [180, 70, 90], kg: 60 },
      towerswitch: { of: 'bakelite', size: [10, 8, 15], kg: 0.8 },
      boothphone: { of: 'bakelite', size: [20, 15, 25], kg: 2 },
      boothhatch: { of: 'brass', size: [20, 15, 20], kg: 8 },
      announcer: { of: 'steel', size: [15, 15, 40], kg: 1.5 },
      cutter: { of: 'steel', size: [70, 60, 100], kg: 90 },
      transcription: { of: 'steel', size: [60, 60, 90], kg: 70 },
      tapes: { of: 'steel', size: [60, 50, 100], kg: 80 },
      discshelves: { of: 'wood', size: [400, 45, 280], kg: 600 },
      couch: { of: 'velvet', size: [190, 85, 85], kg: 45 },
      hotplate: { of: 'iron', size: [50, 30, 12], kg: 6 },
      knitting: { of: 'cloth', size: [40, 15, 35], kg: 1.2 },
      mirror: { of: 'glass', size: [90, 5, 70], kg: 12 },
      greenwin: { of: 'glass', size: [100, 5, 150], kg: 25 },
      cubby: { of: 'wood', size: [30, 35, 30], kg: 5 },
      libshelves: { of: 'wood', size: [800, 45, 280], kg: 2000 },
      listening: { of: 'wood', size: [40, 35, 15], kg: 7 },
      patchbay: { of: 'steel', size: [50, 15, 90], kg: 25 },
      roofdoor: { of: 'steel', size: [85, 6, 200], kg: 60 },
      tower: { of: 'steel', size: [300, 300, 3000], kg: 9999 },
      drift: { of: 'snow', size: [1200, 100, 60], kg: 9999 },
      parapet: { of: 'brick', size: [2000, 40, 100], kg: 9999 },
      transmitter: { of: 'steel', size: [180, 80, 200], kg: 900 },
      housephone: { of: 'bakelite', size: [22, 16, 14], kg: 1.8 },
      tube_hotel: { of: 'brass', size: [25, 20, 40], kg: 10 },
      elevator: { of: 'brass', size: [150, 10, 220], kg: 9999 },
      walnut: { of: 'wood', size: [70, 40, 100], kg: 35 },
      barcart: { of: 'brass', size: [80, 45, 80], kg: 18 },
      pruittdesk: { of: 'wood', size: [140, 70, 76], kg: 60 }
    },

    // ================================================================ WHAT EVERYONE HERE KNOWS OF
    // places, people and things the station’s people name in passing (keepers-world.js: loreOf)
    lore: {
      radio_wexley: { nouns: 'radio wexley, wexley, the station, station, wexley radio',
        say: '@{who}: Radio Wexley: a studio, a booth, a record library and a transmitter on the roof, all eighteen floors up. The best view in the city, and nobody here ever has time to look at it.',
        by: {
          hollis: '@hollis: Five thousand watts, eighteen floors up, and every one of them mine to worry about. It’s a good station. At one o’clock it was going to be a great one.',
          teddy: '@teddy: Forty times a night I say “This is Radio Wexley.” Some nights I dream it. Tonight I think I’ll dream something else.',
          winnie: '@winnie: Thirty-one years, dear. When I started it was one room and a piano, and the aerial was a wire on the roof that the pigeons sat on.',
          desmond: '@desmond: My stage, darling. Eighteen floors up, which is the proper height for a stage.',
          vivian: '@vivian: Desmond’s other wife. She had him every night, and I had him at breakfast, hoarse.',
          pruitt: '@pruitt: Merriweather’s has bought the midnight hour here for eleven years. We think of it as ours. The station thinks otherwise, on alternate Tuesdays.'
        } },
      wexley_hotel: { nouns: 'wexley hotel, the wexley hotel, hotel wexley, the hotel, hotel',
        say: '@{who}: The Wexley Hotel: seventeen floors of brass and carpet, a ballroom nobody dances in anymore, and the station on top like a hat.',
        by: {
          teddy: '@teddy: The hotel gives the station its top floor, and we say its name forty times a night. I’ve never once been able to afford a room in it.',
          vivian: [{ if: 'clue:divorce', say: '@vivian: I know its lobby rather well now. The bench by the elevators is very hard.' },
            '@vivian: Desmond’s hotel. I’ve been inside it a dozen times in twenty years, and never once for anything pleasant.'],
          winnie: '@winnie: A grand old place, dear, when it was new. Now the carpets are tired and so are the waiters. I go up in the service elevator, with the laundry.'
        } },
      new_york: { nouns: 'new york, new york city, manhattan',
        say: '@{who}: New York? That’s where the network is. They take our line at half past for the news, and they never once ring to say we were good.',
        by: {
          hollis: '@hollis: New York is where the network keeps its money and its opinions. They hear every second we put out, and they only ever ring when it’s bad.\nHe looks at the telephone.',
          desmond: [{ if: 'ch>=4', say: '@desmond: I was going to have an apartment on the park. I suppose the park will manage without me.' },
            '@desmond: New York, darling, is where I shall be living by the spring. They have a better class of microphone.'],
          teddy: '@teddy: I’ve never been. Someday. Every announcer in the country wants to say “from New York” just once before he dies.',
          pruitt: '@pruitt: The agency’s head office. I go in once a month to be told how well I’m doing, and come back on the sleeper.'
        } },
      meridian: { nouns: 'meridian, meridian network, the network, network, garvey, mr garvey',
        say: '@{who}: The Meridian Network. Coast to coast, out of New York. Desmond was to sign with them at one o’clock.',
        by: {
          winnie: [{ if: 'confessed', say: '@winnie: At one o’clock Desmond was going to sign Walter’s show away as his own, dear, coast to coast, forever. I couldn’t let it go out of the building. Not that.' },
            '@winnie: The network, dear? Mr. Ware says it will make us all rich. I’ve never been rich. I shouldn’t know what to do with it.'],
          vivian: '@vivian: Desmond’s big chance. He’s had a big chance every year since 1931. This one was going to make him rich enough not to need anybody.'
        } },
      america: { nouns: 'america, united states, the country',
        say: '@{who}: America? Forty-eight states, and every one of them with a radio. That’s what the network is selling.',
        by: {
          hollis: '@hollis: America’s what Meridian was going to give us. Tonight we’ve got one city and a snowstorm.',
          desmond: '@desmond: America, darling, sends me honey. Forty states. I am working on the other eight.'
        } },
      ohio: { nouns: 'ohio',
        say: '@{who}: Ohio? We get a good many letters from Ohio. They like a mystery there, and they like it at midnight.',
        by: {
          hollis: '@hollis: It’s a big state, and my ulcer’s bigger. That’s all the geography I’ve got tonight.',
          teddy: '@teddy: Dayton, Ohio. Home. Flat as a griddle, and a radio in every kitchen. My mother’s sitting by one right now, I bet, waiting to hear I’m all right.',
          vivian: '@vivian: I’ve never set foot in it. But I could name you every town in it, from the boys on my ward. Every one of them was going home to marry the girl next door.',
          pruitt: '@pruitt: Merriweather’s second-best market. Long winters, and long winters are very good for cough drops.'
        } },
      midge: { nouns: 'midge, sound effects, sound-effects engineer, effects engineer, engineer, booth girl, girl in the booth',
        say: '@{who}: Midge runs the booth: the board, the effects, the log. If it makes a sound on this station, Midge made it, or she knows who did.',
        by: {
          hollis: '@hollis: Midge is the best sound engineer in this city, and the only one who can keep a log to the second while she does a horse with two coconut shells. Don’t tell her I said so. She’ll want a raise.',
          teddy: [{ if: 'scarf_back', say: '@teddy: She’s going to kill me. I tore her line out with my own scarf. She’ll do the thunder at my funeral.' },
            '@teddy: Midge can do a whole thunderstorm with a sheet of tin and a box of gravel. She thinks I’m a dope. She’s mostly right.'],
          desmond: '@desmond: Midge, darling, is the only woman alive who has ever told me I was flat. She was right, which is unforgivable.',
          winnie: '@winnie: Midge is a clever girl, dear. Black tea, no sugar, and a bag of peppermints a night. I knit her mittens every Christmas, and she wears them at the console.',
          vivian: '@vivian: The girl in the booth? She told me he was on the air in a voice like a train timetable. I liked her for it.',
          pruitt: '@pruitt: The young woman in the booth. Never misses a cue, never touches a sponsor line. Merriweather’s has noticed, which is more than most people can say.'
        } },
      walter: { nouns: 'walter, walters, walter tullow, mr tullow',
        say: '@{who}: Walter Tullow? Winnie’s husband. He wrote for the station before the war, I think. He died in ’41.',
        by: {
          desmond: [{ if: 'desmond_told', say: '@desmond: Only the one, darling. I’ve told you about him. I would rather not do it twice.' },
            '@desmond: Darling, I have known a great many Walters. I could not tell you one of their surnames.'],
          hollis: '@hollis: Walter Tullow, Winnie’s husband. He wrote for us before the war: continuity, little plays, whatever we needed. Fast, clean, never once ran long. I miss that in a writer.',
          winnie: '@winnie: There was only ever the one Walter, dear. Mine.',
          teddy: '@teddy: Mrs. Tullow’s husband? Before my time. She never talks about him, and you don’t ask. You just don’t.',
          vivian: '@vivian: The organist’s husband. I met him once, at a party before the war: a thin, polite man with a cough, who stood by the piano all evening. He died not long after.',
          pruitt: '@pruitt: Merriweather’s came to the show in ’42, I’m afraid. Whoever Walter was, he’d gone by then.'
        } },
      stradivarius: { nouns: 'stradivarius, violin, fiddle',
        say: '@{who}: A Stradivarius? The finest violin there is, and worth more than this hotel. I’ve never seen one.',
        by: {
          desmond: '@desmond: The finest instrument ever made, darling, and nobody takes it out in the snow. I have never seen one. I have been told I am one.',
          winnie: '@winnie: I heard one once, dear, at the symphony, before the war. I cried all through the slow movement, and Walter lent me his handkerchief.'
        } },
      london: { nouns: 'london',
        say: '@{who}: London? Only on the shortwave, in the war: a lot of brave men who all talked the way Desmond does on purpose.',
        by: {
          desmond: '@desmond: One spring, darling, before anybody had heard of me. I walked about in the rain, bought a cravat I couldn’t afford, and came home to be famous in it.',
          vivian: '@vivian: I had two days there on a pass in ’44. Sandbags and queues, and a dance where nobody could hear the band for the noise. I loved every minute.'
        } },
      burbank: { nouns: 'burbank',
        say: '@{who}: Burbank? Out west, where they make the pictures. Radio people go out there and come back with a tan and no job.',
        by: {
          desmond: '@desmond: Burbank, darling, is where they make airplanes and pictures, and I have no use for either. I take the train.'
        } },
      cincinnati: { nouns: 'cincinnati',
        say: '@{who}: Cincinnati? That’s where Desmond says he was born, in a theatrical trunk. I’ve never had cause to check.',
        by: {
          desmond: '@desmond: Hills, a river, and a stage door I was carried through at three days old, in the second act. I have been making entrances ever since.',
          vivian: '@vivian: So he says. His mother told me it was a boardinghouse and a perfectly ordinary bed. Desmond has never let a fact spoil an entrance.'
        } },
      gis: { nouns: 'gis, gi, soldiers, servicemen',
        say: '@{who}: The boys in uniform. Every man under forty in this building was one, or says he was.',
        by: {
          teddy: '@teddy: Bored kids a long way from home. They didn’t want news; they wanted the ball scores and a girl singer. I gave them the news anyway, and they wrote in to complain.',
          vivian: '@vivian: I nursed two years of them. Boys, mostly. They called me ma’am and asked for their mothers in their sleep.'
        } },
      fourth_street: { nouns: 'fourth street, piano shop',
        say: '@{who}: Fourth Street? Downtown. Music shops and lunch counters, and the streetcar runs along it.',
        by: {
          teddy: '@teddy: Fourth Street? There’s a piano shop, a delicatessen and a shoe repair. Why? Who told you about Fourth Street?\nHe goes pink.',
          winnie: '@winnie: I buy my sheet music on Fourth Street, dear, at the piano shop. They keep the hymn books for me under the counter.'
        } },
      shakespeare: { nouns: 'shakespeare, the bard',
        say: '@{who}: Shakespeare? Lovely to listen to, when you’ve got the time. Nobody at a radio station has got the time.',
        by: {
          teddy: '@teddy: I like Shakespeare fine. Who says I read Shakespeare? I don’t read Shakespeare.\nHe goes pink to the ears.',
          desmond: '@desmond: I played all the kings, darling, in my road-company years. The voice was made for kings. The road was made for something else.'
        } },
      market_street: { nouns: 'market street, bijou, the bijou',
        say: '@{who}: Market Street? Downtown. The old picture houses were all along there, the Bijou and the rest, before the talkies finished them off.',
        by: {
          winnie: '@winnie: Market Street was the place, dear, when I was young: three picture houses, a department store with a moving staircase, and the streetcars running all night. It’s all shoe shops now.'
        } },
      gish: { nouns: 'lillian gish, gish, lillian',
        say: '@{who}: Lillian Gish? From the silent pictures. Big eyes, and the whole house in tears.',
        by: {
          winnie: '@winnie: Such a face, dear. You could play anything under that face and it came out true. I gave her a waltz in a minor key, and the front rows wept.'
        } },
      valentino: { nouns: 'valentino, rudolph valentino, rudolph',
        say: '@{who}: Valentino? The sheik of the silent pictures. My mother kept his picture in her prayer book.',
        by: {
          winnie: '@winnie: For him I played tangos, dear, slow ones, and the ladies in the balcony sighed so loud you could hear it over the organ.',
          desmond: '@desmond: A great profile, darling, and no voice at all. The talkies would have finished him. They finished better men than he.'
        } },
      rin_tin_tin: { nouns: 'rin tin tin, rin-tin-tin, rintintin, rin tin',
        say: '@{who}: That dog in the pictures, Rin Tin Tin? Cleverer than most of the actors, they used to say.',
        by: {
          winnie: '@winnie: A shepherd dog, dear, and cleverer than most of the actors. For him I played a march, and he always got the biggest hand of the afternoon.',
          desmond: '@desmond: A dog, darling, who earned more than I did, and never once had to learn his lines.'
        } },
      elm_street: { nouns: 'elm street, cobbler',
        say: '@{who}: Elm Street? Across town. Little shops, and two-family houses with porches.',
        by: {
          winnie: '@winnie: There’s a little cobbler on Elm Street, dear, an old man who used to make shoes for dancers. He measures my feet every five years and tells me they haven’t grown.'
        } },
      biltmore: { nouns: 'biltmore, the biltmore, biltmore hotel',
        say: '@{who}: The Biltmore? A big hotel in New York. Grander than this one, and it knows it.',
        by: {
          pruitt: '@pruitt: The Biltmore, in New York, where everybody meets under the clock. The best ideas in advertising are written on its napkins, and the worst on its bar bills.'
        } },
      chicago: { nouns: 'chicago',
        say: '@{who}: Chicago? Big and windy, and full of radio stations that want to be the network.',
        by: {
          pruitt: '@pruitt: I lived there once, when I was young enough to think I might be something other than an account executive. I got over it.\nHe turns the lighter over.'
        } },
      sloane: { nouns: 'sloane, dunning, dunnings, dunning dunning and sloane, mr sloane',
        say: '@{who}: Dunning, Dunning and Sloane? Mr. Pruitt’s agency. They write the commercials, and the sponsor pays for them.',
        by: {
          pruitt: '@pruitt: Mr. Sloane is the third name on the door and the first in the boardroom. Both Mr. Dunnings are dead. It’s a very good arrangement, for Mr. Sloane.'
        } },
      honey_drops: { nouns: 'honey drops, honey drop, merriweather, merriweathers, merriweather’s, cough drops',
        say: '@{who}: Merriweather’s Honey Drops. They pay for the show, so we’re all very fond of them, on the air.',
        by: {
          vivian: '@vivian: Honey and menthol, and a box of them on my birthday from a man I’d met twice. I gave them to the elevator boy.',
          winnie: '@winnie: Desmond takes one at every commercial, dear, it’s in his contract. I keep a tin in my bag for the choir at St. Mark’s.'
        } }
    },

    eggs: [
      { say: ['smooth as a merriweathers', 'say smooth as a merriweathers'], text: 'You try it in your best announcer’s purr: smooth as a Merriweather’s. It comes out sounding like a man with a cold trying to sell you his cold.' },
      { say: ['this is radio wexley', 'say this is radio wexley', 'do a station break', 'station break'], text: 'You lean toward the nearest wall as if it were a microphone and tell it that this is Radio Wexley, at the top of the Wexley Hotel. The wall takes the news calmly.' },
      { say: ['testing', 'testing testing', 'testing one two three', 'testing 1 2 3', 'mic check'], text: 'Testing, one, two, three. Nobody answers. In a radio station that is the best review you can get.' },
      { say: ['ahh', 'say ahh', 'aah', 'ahhh'], text: 'You give the room a long, warm, satisfied “Ahh.” It is not Desmond’s. Nobody’s is Desmond’s; the listeners have written in to say so.' },
      { say: ['im the night clerk', 'i am the night clerk', 'good night im the night clerk', 'i have a key to every room in this hotel'], text: 'You drop your voice an octave and tell the room that you’re the night clerk, and that you have a key to every room in this hotel. You don’t. You don’t even have a key to the script room.' },
      { say: ['who knows what evil lurks in the hearts of men', 'the shadow knows', 'only the shadow knows'], text: 'Only the Shadow knows, and the Shadow is on another network.' },
      { say: ['call the police', 'phone the police', 'telephone the police', 'get the police'], text: 'The streets are shut under four feet of snow. Whatever the police could do for anybody tonight, they would have to do it from the far side of that.' },
      { say: ['call garvey', 'call new york', 'call the network', 'call meridian', 'phone new york'], text: 'Calling New York means Ruby on the switchboard, and an operator in Philadelphia, and then Mr. Garvey, who is already listening. Better to give him something worth listening to.' },
      { say: ['sign off', 'sign on', 'go off the air', 'take us off the air'], text: 'Radio Wexley signs off when Hollis says so and on again at five, when the farm report says so. Neither is up to the script editor.' },
      { say: ['go home', 'leave the building', 'leave the hotel', 'go outside', 'go downstairs to the lobby', 'go to the lobby'], text: 'Home is on the far side of four feet of snow, and the night elevator man has his rules. Nobody is leaving the Wexley tonight.' },
      { say: ['build a snowman', 'make a snowman', 'make a snow angel', 'make a snowball', 'throw a snowball'], if: 'in:roof', text: 'You pack a snowball, and the wind takes half of it before you can throw. The other half sails over the parapet and down eighteen floors, and you will never know where it landed.' },
      { say: ['watch television', 'watch tv', 'turn on the television', 'turn on the tv'], text: 'There is no television at Radio Wexley. Hollis calls it the furniture, and the furniture is not allowed above the seventeenth floor.' },
      { say: ['crinkle cellophane', 'make a sound effect', 'do a sound effect', 'make sound effects'], text: 'You crumple an imaginary sheet of cellophane by your ear. On the air, Midge says, that is a house on fire; a wet chamois is a kiss; and a box of cornstarch, squeezed slowly, is a man walking through snow. You will never hear a radio play the same way again.' },
      { say: ['clip clop', 'clop clop', 'gallop'], text: 'You clop your tongue like a pair of coconut shells. A cowboy rides away into the sunset, on a radio somewhere, in 1938.' },
      { say: ['order room service', 'call room service', 'room service'], text: 'The Wexley’s night cook went home at ten, before the snow shut the streets. Room service tonight is whatever somebody left on a tray in a corridor.' },
      { say: ['buy a newspaper', 'read the morning papers', 'get the morning papers', 'morning papers'], text: 'The morning papers are still on the presses across town, snowed in like everybody else. Hollis would give a good deal to know what they are going to say.' },
      { say: ['stamp my feet', 'stamp feet', 'warm my hands', 'blow on my hands', 'rub my hands', 'rub hands'], text: 'You stamp and blow and rub your hands together, the way people have done in January since there was a January. It helps a little. It always does, a little.' },
      { say: ['look for clues', 'search for clues', 'find clues', 'hunt for clues'], text: 'You look about you the way the Night Clerk would, eyebrows first. In your experience as his script editor, a clue is usually something somebody said that didn’t quite fit. The case board keeps the ones you have.' },
      { say: ['dead air', 'say dead air'], text: 'Dead air: the two words every radio man fears more than God. One second of it is a mistake. Four is a catastrophe. Ten, and the station belongs to somebody else.' },
      { say: ['count to four', 'count four seconds', 'count to ten'], text: 'One. Two. Three. Four. In ordinary life it is nothing at all. On the air it is long enough for a whole city to lean toward its radio and wonder.' },
      { say: ['tip the elevator man', 'bribe the elevator man', 'call the elevator man', 'ring for the elevator man'], text: 'The night elevator man is in the lobby, seventeen floors down, with his rules and his thermos. He has been offered money before. He has his rules.' },
      { say: ['go to bed', 'get some sleep', 'take a nap', 'lie down'], text: 'Sleep is for people who aren’t in radio. Somewhere below you the whole city is asleep with its radio on, and that is the closest anyone here will get tonight.' },
      { say: ['kilroy was here', 'write kilroy was here', 'draw kilroy'], text: 'You draw Kilroy with one finger on the nearest fogged surface: the nose, the fingers, the wall. He has been everywhere else since the war; he might as well be here.' },
      { say: ['call ruby', 'hello ruby', 'ask for ruby'], text: 'Ruby runs the Wexley switchboard, eighteen floors down. Every house phone in the hotel rings through to her, and she calls everybody honey.' },
      { say: ['are you listening garvey', 'hello mr garvey', 'hello new york'], text: 'Somewhere in New York a man in a good suit is listening to Radio Wexley with his eyes shut. He can’t hear you. Nobody can, unless the red light is on.' }
    ]
  };
  root.__KeepersWorlds = root.__KeepersWorlds || {};
  root.__KeepersWorlds.deadair = W;
  if (typeof module !== 'undefined' && module.exports) module.exports = W;
})(typeof window !== 'undefined' ? window : globalThis);
