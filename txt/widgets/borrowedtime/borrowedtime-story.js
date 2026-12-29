/* Borrowed Time — the campaign: people, six regions, 42 expeditions (sites, rivals, goals, story), the finds for the
 * cabinet and the endings. Loaded when needed; works in node too. Speakers are ids of `chars`; 'note' is narration. */
(function () {
  'use strict';
  const chars = {
    note: { name: '', role: '' },
    bets: { name: 'Bets', full: 'Benedetta Okafor-Lind', role: 'Surveyor', bio: 'Measures everything twice and people once.' },
    amos: { name: 'Amos', full: 'Amos Fenwright', role: 'Digger', bio: 'Forty seasons in the ground. Trusts soil more than paper.' },
    june: { name: 'June', full: 'June Achterberg', role: 'Draws the finds', bio: 'Fourteen. The cook’s niece. Asks the question everyone stepped around.' },
    parrish: { name: 'Mrs. Parrish', full: 'Iolanthe Parrish', role: 'Patron', bio: 'Pays for the expedition. Writes only telegrams. Older than her letters say.' },
    prue: { name: 'Prue', full: 'Prudence Hallorann', role: 'Rival: brushes everything', bio: 'Never chips a find. Never hurries. Wins on what she doesn’t break.' },
    dobbs: { name: 'Dobbs', full: 'Capt. Lionel Dobbs', role: 'Rival: digs fast', bio: 'Spade, never brush. Gets there first and gets there in pieces.' },
    teodor: { name: 'Teodor', full: 'Teodor Wisniak', role: 'Rival: dealer', bio: 'Buys and sells at camp. Collects sets the way others collect grudges.' },
    mina: { name: 'Mina', full: 'Mina Sallow', role: 'Rival: follows you', bio: 'Writes for the Carrow Courier. Digs wherever you just were.' },
    kroo: { name: 'Kroo', full: 'Prof. Ansel Kroo', role: 'Rival: reads stones', bio: 'Goes for inscriptions and field notes before soil.' },
    sisters: { name: 'Vantongerens', full: 'Fen and Lotte Vantongeren', role: 'Rivals: sound first', bio: 'Sound every tile before they lift a spade. Speak in turns.' },
    hob: { name: 'Hob', full: 'Hob Treacher', role: 'Rival: works your pits', bio: 'Takes over pits other people opened. Saves on blisters.' },
    pike: { name: 'Pike', full: 'Marguerite Pike', role: 'Rival: relic hunter', bio: 'Buys for the Collection. Wants relic parts, ignores the rest.' },
    nye: { name: 'Nye', full: 'Cuthbert Nye', role: 'Rival: night digger', bio: 'Carries a lantern. Night costs him nothing.' },
    stranger: { name: 'The Stranger', full: 'The Stranger in your coat', role: 'Rival: digs like you', bio: 'Your coat, your walk, your habits. Was here before you.' }
  };

  // rule: one line shown when a region begins; kit: tools you may carry from here on
  const regions = [
    { id: 'quarry', name: 'Hollin Quarry', place: 'A Roman quarry with unfinished giants', slots: 1, rule: 'Giants lie where the cutters left them. You walk around them.' },
    { id: 'barrow', name: 'Skarth Barrow', place: 'A frozen burial mound', slots: 1, rule: 'Snow is slow underfoot. Ice is harder after dark, and the thaw turns it to mud.' },
    { id: 'tide', name: 'Saint Ebbe’s at Low Tide', place: 'A drowned church in an estuary', slots: 2, rule: 'High water floods the low ground; low water drains it. Seaweed stains lie.' },
    { id: 'mine', name: 'The Gorm Salt Mine', place: 'Galleries under a hill of salt', slots: 2, rule: 'Work in the dark costs an hour more, unless a lamp is beside you. Brine seeps in.' },
    { id: 'under', name: 'Carrow beneath Carrow', place: 'A town built on a town', slots: 3, rule: 'Paving is hard. Cellar voids dig fast, then cave in at nightfall even with props.' },
    { id: 'camp', name: 'Camp Four', place: 'Last season’s camp. Not old at all.', slots: 3, rule: 'Soft fill, a short season, stains everywhere, and somebody in your coat.' }
  ];

  // goal: the second star. k: brush | read | parts | sell | shore | intact | notes | sets | nochip | relic | time | margin
  const E = (id, r, name, site, riv, goal, story, more) => Object.assign({ id, r, name, site: Object.assign({ region: regions[r].id }, site), riv, goal, pre: story[0], post: story[1] }, more || {});
  const exps = [
    // ---------------------------------------------------------------- Hollin Quarry
    E('q1', 0, 'The Spoil Heap', { w: 5, h: 6, dep: [1, 3], minors: 7, parts: 2, season: 30, rain: 0, robbers: 0, events: [[9, 'train', 'mule']] }, ['dobbs'], { k: 'brush', n: 1, text: 'Brush a find out whole' }, [[
      ['parrish', 'HOLLIN QUARRY STOP ROMAN CUTTERS LEFT IN A HURRY STOP FIND OUT WHAT THEY LEFT STOP WIRE RESULTS NOT EXCUSES STOP'],
      ['bets', 'Captain Dobbs got here first. Every hour you spend moves your marker along the track. Whoever has spent the least goes next.'],
      ['amos', 'Dark patch on top means something’s in that layer. Brush it out, don’t stab it.']
    ], [
      ['june', 'I drew your lamp. Dobbs says his was better. His is in four pieces.'],
      ['amos', 'Under the heap there’s a second heap. Older. The cutters didn’t stop on their own. Somebody stopped them.']
    ]], { easy: 1, relic: { name: 'Cutter’s Lamp', draw: 'lamp', pal: 'clay', d: 'A clay oil lamp with a thumb-worn handle. Soot on the nozzle from a hundred early starts.' } }),
    E('q2', 0, 'Chisel Marks', { w: 6, h: 6, dep: [2, 3], minors: 8, parts: 2, season: 34, steles: 1, robbers: 0 }, ['prue'], { k: 'read', text: 'Read the inscription stone' }, [[
      ['bets', 'There’s a lettered stone on the bench above the cut. Reading it costs two hours and sounds every tile in its row and column.'],
      ['prue', 'Hallorann. I brush. If you mean to spade it, kindly do it somewhere I can’t hear.']
    ], [
      ['june', 'The stone says HERE THE NINTH WAS NOT FINISHED. There are only eight giants.'],
      ['bets', 'Then the ninth is under us, or it was never made. I prefer things that were made.']
    ]], { easy: 1, kit: 'brush', relic: { name: 'Quarry Master’s Mask', draw: 'mask', pal: 'bronze', d: 'Bronze, beaten thin. Worn at the dedication of a block and never again. The left eye was cut larger.' } }),
    E('q3', 0, 'The Sleeping Giant', { w: 6, h: 7, dep: [2, 4], minors: 9, parts: 3, season: 40, blocks: 3, robbers: 0 }, ['dobbs', 'prue'], { k: 'parts', n: 1, text: 'Lift a relic part yourself' }, [[
      ['amos', 'Big lad across the middle. Thirty feet of him, face up. You’ll walk round.'],
      ['dobbs', 'Dobbs. Captain, retired, not resigned. I mean to have that relic in my tent by supper.'],
      ['bets', 'An open pit shows how many finds are still buried in the eight tiles around it. Use the numbers. He won’t.']
    ], [
      ['june', 'The giant’s face isn’t finished but his ear is. Someone did the ear first. Who does the ear first?']
    ]], { relic: { name: 'Giant’s Eye', draw: 'mirror', pal: 'jade', d: 'A polished green stone meant for the ninth giant’s eye socket. The socket was never cut.' } }),
    E('q4', 0, 'Rain on the Benches', { w: 6, h: 7, dep: [2, 4], minors: 10, parts: 2, season: 40, blocks: 2, rain: 2, robbers: 0, tool: 'spade' }, ['teodor'], { k: 'sell', n: 1, text: 'Sell a find for hours at camp' }, [[
      ['parrish', 'FUNDS LOW STOP SELL WHAT YOU MUST STOP KEEP WHAT MATTERS STOP'],
      ['teodor', 'Teodor Wisniak, dealer. At camp I buy anything. I pay in hours, my friend: your marker goes back. You’ll like it.'],
      ['bets', 'Rain on the track floods every pit two layers deep. Pumping costs two hours.']
    ], [
      ['amos', 'Found a spade under the Roman chips. Look at the handle. That’s my notch. That’s my spade.'],
      ['june', 'Your spade is in your hand, Amos.'],
      ['amos', 'I know where my spade is.']
    ]], { relic: { name: 'Bench Altar Bowl', draw: 'bowl', pal: 'clay', d: 'A red bowl for offerings at the start of a new bench. The cutters left wine in it. The wine is long gone.' } }),
    E('q5', 0, 'Night Shift', { w: 6, h: 7, dep: [3, 4], minors: 9, parts: 3, season: 50, blocks: 2 }, ['nye', 'dobbs'], { k: 'shore', n: 1, text: 'Shore up a pit before night' }, [[
      ['bets', 'Two nights this season. Work after dark costs an extra hour. At nightfall, a pit three deep without props caves in a layer.'],
      ['nye', 'Cuthbert Nye. I keep a lantern lit and my mouth shut. One of those you could learn.']
    ], [
      ['june', 'Mr. Nye sings to the ground at night. He says it’s so it knows he’s there.'],
      ['amos', 'Ground knows.']
    ]], { kit: 'props', relic: { name: 'Night Cutter’s Figure', draw: 'figure', pal: 'iron', d: 'A little iron man with a chisel, left in a crack for luck. He has lost his luck and one foot.' } }),
    E('q6', 0, 'The Giant’s Hand', { w: 7, h: 8, dep: [2, 4], minors: 11, parts: 3, season: 46, blocks: 4, steles: 1 }, ['prue', 'teodor', 'dobbs'], { k: 'intact', text: 'Every relic part you lift is whole' }, [[
      ['parrish', 'THREE RIVALS STOP ONE RELIC STOP I DID NOT PAY FOR SECOND PLACE STOP'],
      ['bets', 'The relic is in three parts. The dig ends the moment the last part is lifted. Whoever holds the most gets the credit.']
    ], [
      ['prue', 'Clean work. I’d shake your hand, but mine’s busy.'],
      ['bets', 'The spade from the benches is still in the finds tray. June labeled it. Amos keeps moving it to the bottom.']
    ]], { relic: { name: 'Giant’s Thumb Ring', draw: 'torc', pal: 'bronze', d: 'A bronze ring as wide as a plate, made to sit on a stone thumb. Its two ends are lions that never met.' } }),
    E('q7', 0, 'The Ninth Giant', { w: 7, h: 8, dep: [3, 5], minors: 11, parts: 3, season: 48, blocks: 3, steles: 1 }, ['pike', 'dobbs'], { k: 'relic', text: 'The relic is complete before the season ends' }, [[
      ['june', 'I found where the ninth giant should be. It’s a hollow the shape of a man lying down. Something is in his chest.'],
      ['pike', 'Marguerite Pike, for the Collection. We’ll take the wheel. You can keep the hollow.']
    ], [
      ['bets', 'Bronze. Toothed. Fifty-nine teeth, which is a silly number. A square hole for a key. It ticked when I turned it.'],
      ['parrish', 'WHEEL RECEIVED STOP DO NOT TURN IT AGAIN STOP NEXT SKARTH STOP'],
      ['amos', 'She knew it ticks. How did she know it ticks?']
    ]], { boss: 'pike', kit: 'pick', reck: 'wheel', relic: { name: 'The Reckoner: Wheel', draw: 'wheel', pal: 'bronze', d: 'A bronze wheel with fifty-nine teeth and a square hole. It ticks when turned. It was in a stone giant’s chest.' } }),

    // ---------------------------------------------------------------- Skarth Barrow
    E('b1', 1, 'Snowline', { w: 6, h: 7, dep: [2, 4], minors: 10, parts: 2, season: 40 }, ['sisters'], { k: 'notes', n: 3, text: 'Write 3 field notes' }, [[
      ['bets', 'Skarth Barrow. A frozen mound, one entrance, nine hundred winters. Snow costs a full hour a step.'],
      ['sisters', 'We are the Vantongerens. We sound first. — And then we sound again.']
    ], [
      ['june', 'The sisters finish each other’s measurements. It’s very rude and very accurate.']
    ]], { relic: { name: 'Snow-Bride’s Comb Case', draw: 'horn', pal: 'bone', d: 'A case carved from a single antler for a comb no one has found. Scratched inside: a tally of nine.' } }),
    E('b2', 1, 'The Cold Door', { w: 6, h: 7, dep: [2, 4], minors: 10, parts: 2, season: 42, steles: 2 }, ['kroo'], { k: 'notes', n: 5, text: 'Write 5 field notes' }, [[
      ['kroo', 'Kroo, Professor. The door stones are carved. I will have read them before you’ve found your mittens.'],
      ['bets', 'The first to read a stone writes three notes. Later readers write one. Notes are points.']
    ], [
      ['kroo', 'It says SHE LIES FACING THE YEAR THAT HAS NOT COME. Poetic. Ungrammatical.'],
      ['june', 'What year hasn’t come?'],
      ['kroo', 'All of them, child.']
    ]], { relic: { name: 'Door Ward', draw: 'mask', pal: 'iron', d: 'An iron face nailed over the barrow door to stare at visitors. It still does.' } }),
    E('b3', 1, 'Peat and Bone', { w: 7, h: 7, dep: [2, 4], minors: 11, parts: 3, season: 44, tool: 'brush' }, ['hob', 'prue'], { k: 'nochip', text: 'Chip nothing' }, [[
      ['hob', 'Hob Treacher. I work the pits other folk open. Saves on blisters.'],
      ['amos', 'Robbers on the track this time. They rob the first to pass them, unless you’re standing at camp.']
    ], [
      ['june', 'There’s a brush in the peat. Badger hair, bone handle. It has your initials on it, burned in, the way you do yours.'],
      ['amos', 'Seen you do it with a hot nail by the fire. Every brush. Every season.']
    ]], { kit: 'lantern', relic: { name: 'Peat Torc', draw: 'torc', pal: 'gold', d: 'A twisted gold neck ring, bent shut by its owner and bent open by someone else.' } }),
    E('b4', 1, 'Thaw', { w: 7, h: 7, dep: [2, 4], minors: 11, parts: 3, season: 44 }, ['dobbs', 'sisters'], { k: 'sets', n: 1, text: 'Collect a set of three kinds' }, [[
      ['bets', 'The thaw is on the track. The first to pass it gets every ice layer turned to mud, and the pits under it filled.'],
      ['dobbs', 'Mud! Splendid. Mud doesn’t argue.']
    ], [
      ['amos', 'Mud gave up a pin. Bent the same way twice. Somebody wore it a long time.']
    ]], { relic: { name: 'Thaw Horn', draw: 'horn', pal: 'bronze', d: 'A bronze-banded drinking horn. Blown once a year at the thaw, by whoever was still alive.' } }),
    E('b5', 1, 'The Barrow Wife', { w: 7, h: 8, dep: [3, 4], minors: 11, parts: 3, season: 46, steles: 1 }, ['pike', 'kroo'], { k: 'intact', text: 'Every relic part you lift is whole' }, [[
      ['pike', 'The Collection wants her grave goods whole. So do I. Chip one and I’ll know.'],
      ['june', 'Do you ever say good morning?'],
      ['pike', 'When it is.']
    ], [
      ['june', 'She’s lying on her side holding nothing, like she was holding something and somebody took it.'],
      ['bets', 'Her fist is open eight centimeters. That’s the width of the wheel.']
    ]], { relic: { name: 'Barrow Wife’s Mirror', draw: 'mirror', pal: 'silver', d: 'A silver mirror, face down so she wouldn’t see who came. The back is a knot with no ends.' } }),
    E('b6', 1, 'The Long Night', { w: 7, h: 8, dep: [3, 4], minors: 12, parts: 3, season: 54 }, ['nye', 'hob'], { k: 'margin', n: 6, text: 'Win by 6 points' }, [[
      ['nye', 'Long season. Long nights. I like those.'],
      ['hob', 'Everybody likes the dark till they’re in it.'],
      ['bets', 'Two nights and a robbers’ crossing. Count your hours and keep your finds near camp.']
    ], [
      ['nye', 'Found a lantern hook in the roof timbers. Same make as mine. Mine came from my father.']
    ]], { kit: 'mule', relic: { name: 'Lantern of the Long Night', draw: 'lamp', pal: 'iron', d: 'An iron lamp with a horn window. Hung in the barrow so the dead wouldn’t trip.' } }),
    E('b7', 1, 'Facing the Wrong Way', { w: 7, h: 8, dep: [3, 5], minors: 12, parts: 3, season: 50, steles: 1 }, ['pike', 'prue', 'kroo'], { k: 'relic', text: 'The relic is complete before the season ends' }, [[
      ['kroo', 'Your patron telegraphed me. She asked me to let you win. I do not let people win.'],
      ['june', 'The carving over the chamber has a little figure with a lantern and a hat. Your hat. With the dent.']
    ], [
      ['bets', 'A pointer. Bronze. It fits the wheel’s center like it was waiting. Together they tick louder.'],
      ['parrish', 'HAND RECEIVED STOP YOU ARE AHEAD OF SCHEDULE STOP I AM NOT STOP']
    ]], { boss: 'kroo', reck: 'hand', relic: { name: 'The Reckoner: Hand', draw: 'hand', pal: 'bronze', d: 'A bronze pointer from the barrow wife’s fist. It fits the wheel. It points at no hour on any dial.' } }),

    // ---------------------------------------------------------------- Saint Ebbe's
    E('t1', 2, 'Ebb', { w: 6, h: 7, dep: [2, 4], minors: 10, parts: 2, season: 42, lows: 12 }, ['prue'], { k: 'parts', n: 1, text: 'Lift a relic part yourself' }, [[
      ['bets', 'A church under the estuary. The tide is on the track: at high water the low tiles flood, at low water they drain.'],
      ['prue', 'Salt in the brush. Salt in the tea. I’m told it’s good for the nerves.']
    ], [
      ['june', 'The pews are full of sand and crabs. The crabs face the altar. I’m not drawing that. Nobody would believe it.']
    ]], { relic: { name: 'Ebb Bell', draw: 'bowl', pal: 'bronze', d: 'A small handbell, its clapper rusted to one side. Rung for the tide, not for prayers.' } }),
    E('t2', 2, 'Seawrack', { w: 7, h: 7, dep: [2, 4], minors: 11, parts: 3, season: 44, lows: 14, roots: 5 }, ['sisters', 'hob'], { k: 'nochip', text: 'Chip nothing' }, [[
      ['bets', 'Seaweed roots stain the silt the way a find would. The stain lies. A sounding doesn’t.'],
      ['hob', 'Stains are stains. I dig ’em all.']
    ], [
      ['sisters', 'Thirty-one false stains. — Thirty-two. — That one was a crab.']
    ]], { relic: { name: 'Wrack Crown', draw: 'crown', pal: 'silver', d: 'A thin silver circlet for a saint’s statue. Barnacles grew on it in the shape of more points.' } }),
    E('t3', 2, 'The Bell Tower', { w: 7, h: 8, dep: [2, 4], minors: 11, parts: 3, season: 46, lows: 14, roots: 4, steles: 3 }, ['kroo', 'mina'], { k: 'read', text: 'Read every lettered stone' }, [[
      ['kroo', 'The tower stones are lettered on all four faces. Saint Ebbe kept accounts.'],
      ['mina', 'Mina Sallow, the Courier. I’m writing about you. Don’t mind me. Wherever you dig, I’ll be just behind.']
    ], [
      ['kroo', 'Accounts of hours. Not money. HOURS LENT TO THE MILLER, FORTY. HOURS RETURNED, NONE.'],
      ['mina', 'Can I quote you, Professor? — You can quote the wall.']
    ]], { relic: { name: 'Bell-Ringer’s Figure', draw: 'figure', pal: 'bone', d: 'A walrus-ivory ringer, arms up, rope gone. He has been pulling at nothing for seven hundred years.' } }),
    E('t4', 2, 'Spring Tide', { w: 7, h: 8, dep: [3, 4], minors: 12, parts: 3, season: 46, lows: 20, roots: 4, tool: 'chain', events: [[4, 'hi'], [9, 'lo'], [12, 'train', 'pump'], [15, 'hi'], [21, 'lo'], [24, 'rain'], [27, 'hi'], [31, 'robbers'], [33, 'lo'], [38, 'train', 'props'], [39, 'hi'], [44, 'lo']] }, ['dobbs', 'teodor'], { k: 'sell', n: 2, text: 'Sell two finds for hours' }, [[
      ['bets', 'Spring tide. The water comes in faster and higher. Get your low pits done, or pump them.'],
      ['teodor', 'When the sea takes your pit, come sell to Teodor. I give back the hours the sea took. Nearly all of them.']
    ], [
      ['bets', 'That’s my chain. Link forty-one. I lost it last Tuesday at Skarth, three hundred miles from here.'],
      ['june', 'It’s under six centuries of shell.'],
      ['bets', 'I can see where it is, June.']
    ]], { kit: 'pump', relic: { name: 'Spring-Tide Flask', draw: 'lamp', pal: 'glass', d: 'A green glass pilgrim flask, sealed with wax. Something sloshes inside. No one has opened it.' } }),
    E('t5', 2, 'Saint Ebbe’s Ledger', { w: 7, h: 8, dep: [2, 4], minors: 13, parts: 3, season: 48, lows: 14, roots: 4, steles: 1 }, ['teodor', 'pike'], { k: 'sets', n: 2, text: 'Collect two sets of three kinds' }, [[
      ['teodor', 'Sets, my friend. Three different kinds and it’s three points more. Trade at my stall if you’re short.'],
      ['pike', 'Teodor sells the same bead to three museums.']
    ], [
      ['june', 'I sorted the finds into sets. Bets sorted them back by depth. Amos sorted them into his pockets.']
    ]], { relic: { name: 'Ledger Clasp', draw: 'torc', pal: 'silver', d: 'The silver clasp of the parish book. Shaped like two hands that close only if you count to sixty-one.' } }),
    E('t6', 2, 'Drowned Choir', { w: 7, h: 8, dep: [3, 4], minors: 12, parts: 3, season: 48, lows: 16, roots: 5 }, ['mina', 'nye', 'prue'], { k: 'margin', n: 5, text: 'Win by 5 points' }, [[
      ['mina', 'Your patron’s name is in the parish book. Iolanthe Parrish, baptized 1688. Funny coincidence.'],
      ['bets', 'It’s a common name.'],
      ['mina', 'It isn’t.']
    ], [
      ['nye', 'The choir stalls have names cut in them. One is I.P. Cut deep, like she meant to come back to it.']
    ]], { relic: { name: 'Choir Mask', draw: 'mask', pal: 'gold', d: 'A gilded mask for the saint’s day play. Its mouth is open on the note no one could hold.' } }),
    E('t7', 2, 'Who Winds It Owes', { w: 7, h: 8, dep: [3, 5], minors: 13, parts: 3, season: 50, lows: 16, roots: 5, steles: 1 }, ['pike', 'mina', 'kroo'], { k: 'relic', text: 'The relic is complete before the season ends' }, [[
      ['kroo', 'Under the altar: WHO WINDS IT OWES. Under that, smaller: AND WHO OWES, PAYS IN KIND.'],
      ['pike', 'Inscriptions are for people who couldn’t afford a lawyer.']
    ], [
      ['bets', 'A weight. A pendulum bob, heavy for its size. With wheel and hand it ticks once a minute, and the minute is longer than it should be.'],
      ['june', 'I timed it. Sixty-one seconds.'],
      ['parrish', 'COME TO GORM STOP BRING JUNE STOP SHE COUNTS WELL STOP']
    ]], { boss: 'pike', kit: 'rod', reck: 'bob', relic: { name: 'The Reckoner: Bob', draw: 'bob', pal: 'bronze', d: 'A pendulum weight from under Saint Ebbe’s altar. Heavier than bronze should be. Swings a little slow.' } }),

    // ---------------------------------------------------------------- Gorm
    E('m1', 3, 'Lamp Room', { w: 6, h: 7, dep: [2, 4], minors: 10, parts: 2, season: 42, lamps: 3, blocks: 2 }, ['nye'], { k: 'notes', n: 3, text: 'Write 3 field notes' }, [[
      ['amos', 'Salt mine. Dry as a sermon. Lamps at a few posts. Work out of their light and every job takes an hour longer.'],
      ['nye', 'Dark doesn’t bother me. Never has. You’ll be slower. Sorry about that.']
    ], [
      ['june', 'The salt walls are carved into a church. There’s a salt altar and a salt saint and a salt dog.']
    ]], { relic: { name: 'Salt Saint', draw: 'figure', pal: 'salt', d: 'A saint carved from one block of salt, worn smooth by miners touching her knee for luck.' } }),
    E('m2', 3, 'Brine', { w: 7, h: 7, dep: [2, 4], minors: 11, parts: 3, season: 44, lamps: 3, blocks: 3 }, ['hob', 'dobbs'], { k: 'shore', n: 1, text: 'Shore up a pit' }, [[
      ['bets', 'Brine on the track. The first to pass it loses an hour, and unshored pits two deep fill up.'],
      ['dobbs', 'Shoring is for people who plan to come back.']
    ], [
      ['dobbs', 'Lost a whole morning to brine. I’ve tasted the sea from underneath now. Can’t recommend it.']
    ]], { relic: { name: 'Brine Cup', draw: 'bowl', pal: 'iron', d: 'An iron cup lined with salt crystal. Whatever you pour in comes out tasting of the mine.' } }),
    E('m3', 3, 'The Ledger of 1790', { w: 7, h: 8, dep: [2, 4], minors: 12, parts: 3, season: 46, lamps: 3, blocks: 3, steles: 2, tool: 'tin' }, ['kroo', 'teodor'], { k: 'read', text: 'Read every lettered post' }, [[
      ['kroo', 'The mine office kept ledgers. Two posts are lettered with their pages. Read them.'],
      ['teodor', 'I know a man who’ll buy a ledger. I know a man who’ll buy anything.']
    ], [
      ['kroo', 'RECEIVED OF THE PARRISH COMPANY: ONE SPADE, ONE BRUSH, ONE TIN, A KEY FOR SAFE KEEPING. 1790.'],
      ['amos', 'There’s a tin in this pit. Tobacco tin. Dent in the lid where I sat on it. I sat on it Thursday.']
    ]], { relic: { name: 'Overseer’s Seal', draw: 'mirror', pal: 'iron', d: 'An iron seal for the salt sacks. The mark is a wheel with a square hole.' } }),
    E('m4', 3, 'Pillar and Stall', { w: 7, h: 8, dep: [2, 4], minors: 12, parts: 3, season: 46, lamps: 4, blocks: 6 }, ['sisters', 'prue'], { k: 'nochip', text: 'Chip nothing' }, [[
      ['bets', 'Salt pillars hold up the roof. You walk around them. The sisters say there’s a pattern.'],
      ['sisters', 'There is a pattern. — There’s always a pattern.']
    ], [
      ['sisters', 'No pattern. — We’ll say there was.']
    ]], { relic: { name: 'Pillar Crown', draw: 'crown', pal: 'salt', d: 'A crown of salt crystals grown on a wire frame in a flooded stall. Nobody made it on purpose.' } }),
    E('m5', 3, 'The Collapse', { w: 7, h: 8, dep: [3, 5], minors: 12, parts: 3, season: 54, lamps: 3, blocks: 3 }, ['dobbs', 'pike'], { k: 'intact', text: 'Every relic part you lift is whole' }, [[
      ['amos', 'Old galleries, soft roof. Every nightfall, pits three deep without props come down a layer. Prop them or lose them.'],
      ['pike', 'With my props it costs an hour. I’ll lend you none.']
    ], [
      ['amos', 'Roof came down on Dobbs’s pit. He’s fine. He’s angrier than fine.']
    ]], { relic: { name: 'Miner’s Horn', draw: 'horn', pal: 'bone', d: 'A cow horn bound in brass, blown to clear a gallery before the props came out.' } }),
    E('m6', 3, 'Your Handwriting', { w: 7, h: 8, dep: [3, 4], minors: 12, parts: 3, season: 48, lamps: 3, blocks: 4, steles: 1 }, ['mina', 'kroo', 'hob'], { k: 'margin', n: 5, text: 'Win by 5 points' }, [[
      ['mina', 'Found this in the salt. A letter, folded small, addressed to you. I didn’t read it. I read it.'],
      ['june', 'Let me see.']
    ], [
      ['june', 'It’s your writing. The way you cross your sevens. It says DO NOT LET HER WIND IT. It’s two hundred years old.'],
      ['bets', 'Paper doesn’t last two hundred years in a salt mine.'],
      ['amos', 'This one did.']
    ]], { relic: { name: 'Folded Letter Case', draw: 'lamp', pal: 'silver', d: 'A silver tube for a letter. The letter inside is in your handwriting. You have not written it yet.' } }),
    E('m7', 3, 'The Key Gallery', { w: 7, h: 8, dep: [3, 5], minors: 13, parts: 3, season: 50, lamps: 3, blocks: 4, steles: 1 }, ['pike', 'nye', 'teodor'], { k: 'relic', text: 'The relic is complete before the season ends' }, [[
      ['parrish', 'THE KEY IS AT GORM STOP IT WAS LEFT FOR SAFE KEEPING STOP I AM COLLECTING STOP'],
      ['pike', 'My Collection, Teodor’s buyers, your patron. Everybody wants the same key. Only one of us is honest about why.']
    ], [
      ['bets', 'A winding key. It fits the wheel. I didn’t turn it.'],
      ['june', 'You turned it a bit.'],
      ['bets', 'A quarter turn. My watch went back a quarter of an hour.'],
      ['parrish', 'I WILL MEET YOU AT CARROW STOP IN PERSON STOP']
    ]], { boss: 'nye', kit: 'key', reck: 'key', relic: { name: 'The Reckoner: Key', draw: 'key', pal: 'bronze', d: 'A winding key with a bow like a closed eye. A quarter turn takes a quarter hour back.' } }),

    // ---------------------------------------------------------------- Carrow beneath Carrow
    E('u1', 4, 'Cellar Steps', { w: 6, h: 7, dep: [2, 4], minors: 11, parts: 2, season: 42, roots: 3, steles: 1, robbers: 2 }, ['hob'], { k: 'nochip', text: 'Chip nothing' }, [[
      ['bets', 'Carrow was built on Carrow. Under the market there’s a market. Under the cellars, more cellars.'],
      ['hob', 'Home sweet home. My grandad worked these. Worked ’em empty, mostly.']
    ], [
      ['hob', 'Not bad. For an honest dig.']
    ]], { relic: { name: 'Step-Lamp', draw: 'lamp', pal: 'clay', d: 'A green-glazed lamp set in a niche on the cellar steps. Lit for the dead on their way down.' } }),
    E('u2', 4, 'The Paved Market', { w: 7, h: 8, dep: [2, 4], minors: 12, parts: 3, season: 46, roots: 3, steles: 1, robbers: 2 }, ['teodor', 'prue'], { k: 'sets', n: 2, text: 'Collect two sets of three kinds' }, [[
      ['teodor', 'A market under a market. I feel like a boy in a sweetshop that’s also a sweetshop.'],
      ['prue', 'Paving costs three hours a layer. Brushed, five. I’ll be here all week.']
    ], [
      ['june', 'Prue found a coin with a hole in it and brushed it for an hour. It’s a washer. She kept it anyway.']
    ]], { relic: { name: 'Market Weight-Mask', draw: 'mask', pal: 'bronze', d: 'A bronze face on the market’s standard weight. Cheats said it frowned when you shaved a coin.' } }),
    E('u3', 4, 'Void', { w: 7, h: 8, dep: [3, 4], minors: 12, parts: 3, season: 46, roots: 3, robbers: 2 }, ['dobbs', 'sisters'], { k: 'shore', n: 1, text: 'Shore up a pit' }, [[
      ['bets', 'Cellar voids: an hour a layer, fast. But a pit that went through a void comes down at nightfall, props or no props.'],
      ['dobbs', 'Finally, ground that agrees with me.']
    ], [
      ['dobbs', 'Fell through a void. Lovely little room. Somebody had been living in it. Recently.']
    ]], { relic: { name: 'Void-Dweller’s Bowl', draw: 'bowl', pal: 'clay', d: 'A bowl from the little room under the cellar. Still had a spoon in it. The spoon is ours.' } }),
    E('u4', 4, 'The Inscription Wall', { w: 7, h: 8, dep: [2, 4], minors: 12, parts: 3, season: 48, roots: 4, steles: 4, robbers: 2, tool: 'pencil' }, ['kroo', 'mina'], { k: 'notes', n: 8, text: 'Write 8 field notes' }, [[
      ['kroo', 'Four lettered stones in one cellar. Somebody wanted very much to be read.'],
      ['mina', 'Somebody always does.']
    ], [
      ['june', 'This is my pencil. I sharpen them with a knife so the end looks like a roof. It’s under a Tudor floor.'],
      ['june', 'I’ve decided I’m not scared. I’m just going to draw everything.']
    ]], { relic: { name: 'Lettered Crown', draw: 'crown', pal: 'gold', d: 'A guild master’s crown, each point engraved with a year. The years go backward.' } }),
    E('u5', 4, 'Thieves’ Night', { w: 7, h: 8, dep: [2, 4], minors: 13, parts: 3, season: 48, roots: 4, steles: 1, robbers: 3 }, ['hob', 'teodor', 'nye'], { k: 'margin', n: 5, text: 'Win by 5 points' }, [[
      ['bets', 'Three robber crossings this season. The first to pass one loses their cheapest small find, unless they stand at camp.'],
      ['hob', 'Not me this time. Different lads. Professionals.']
    ], [
      ['hob', 'I’ll say this for you. You keep your pockets near the tent.']
    ]], { relic: { name: 'Fence’s Figure', draw: 'figure', pal: 'gold', d: 'A gilt saint with a hollow back where thieves kept what they couldn’t sell yet.' } }),
    E('u6', 4, 'Mrs. Parrish Arrives', { w: 7, h: 8, dep: [3, 4], minors: 13, parts: 3, season: 50, roots: 4, steles: 2, robbers: 2 }, ['pike', 'prue', 'kroo'], { k: 'intact', text: 'Every relic part you lift is whole' }, [[
      ['parrish', 'So this is the director. You’re younger than last time.'],
      ['june', 'Last time?'],
      ['parrish', 'A figure of speech, Miss Achterberg. Dig.']
    ], [
      ['parrish', 'I wound it once, in 1688, to give my mother one more winter. The winter came back with interest. I have paid it in years ever since.'],
      ['parrish', 'When it is whole, someone winds it and the debt goes to them. I am tired.']
    ]], { relic: { name: 'Patron’s Mirror', draw: 'mirror', pal: 'silver', d: 'A hand mirror engraved I.P. The silver has worn through where a thumb held it for centuries.' } }),
    E('u7', 4, 'The Case', { w: 8, h: 8, dep: [3, 5], minors: 14, parts: 3, season: 52, roots: 4, steles: 2, robbers: 2 }, ['pike', 'hob', 'mina'], { k: 'relic', text: 'The relic is complete before the season ends' }, [[
      ['pike', 'The case is down there. The Collection has waited a long time. So have I.'],
      ['mina', 'I wrote the end of my article. I don’t like it. I’m going to dig instead.']
    ], [
      ['bets', 'A case. Engraved: I.P. 1611. She wasn’t born yet.'],
      ['parrish', 'No. But I had already wound it.'],
      ['amos', 'One piece left. The spring. She says it’s at our camp. Camp Four. We were never at Camp Four.']
    ]], { boss: 'hob', reck: 'case', relic: { name: 'The Reckoner: Case', draw: 'case', pal: 'bronze', d: 'A round bronze case engraved I.P. 1611, made for the wheel, hand, bob and key. It closes with a sigh.' } }),

    // ---------------------------------------------------------------- Camp Four
    E('c1', 5, 'Last Season', { w: 6, h: 7, dep: [2, 3], minors: 12, parts: 2, season: 36, roots: 5 }, ['mina'], { k: 'nochip', text: 'Chip nothing' }, [[
      ['bets', 'Camp Four. Survey pegs in our pattern. Tent lines at our spacing. I’ve never been here.'],
      ['mina', 'Your trench numbers run from one to forty-one. You’ve dug forty-one trenches here.']
    ], [
      ['june', 'There’s a drawing in the fire pit. My drawing, of the lamp from Hollin. I haven’t drawn this one yet. I mean I have. Not this one.']
    ]], { relic: { name: 'Camp Kettle', draw: 'bowl', pal: 'iron', d: 'Our kettle. The dent from when Amos kicked it at Skarth. It’s been in the ground a year.' } }),
    E('c2', 5, 'Tent Pegs', { w: 7, h: 7, dep: [2, 3], minors: 13, parts: 3, season: 38, roots: 5, tool: 'peg' }, ['stranger'], { k: 'parts', n: 2, text: 'Lift two relic parts yourself' }, [[
      ['amos', 'Somebody’s on the site. Wears your coat. Walks your walk.'],
      ['stranger', 'Go on. Dig where you’d dig. I’ll be there first.']
    ], [
      ['amos', 'Spoke to him. He said ‘morning, Amos,’ like he’d said it a thousand times. He has, I reckon.']
    ]], { relic: { name: 'Director’s Lamp', draw: 'lamp', pal: 'glass', d: 'Your desk lamp, the one with the cracked chimney. You replaced the chimney last month.' } }),
    E('c3', 5, 'The Cook’s Midden', { w: 7, h: 8, dep: [2, 3], minors: 14, parts: 3, season: 40, roots: 5, tool: 'fork' }, ['teodor', 'stranger'], { k: 'sets', n: 2, text: 'Collect two sets of three kinds' }, [[
      ['june', 'The midden is where camp throws its rubbish. Bones, tins, the forks nobody washed.'],
      ['teodor', 'One person’s rubbish is my retirement.']
    ], [
      ['june', 'A fork with our camp mark, bent the way Amos bends them to get the last bean. There are forty of them.']
    ]], { relic: { name: 'Cook’s Bowl', draw: 'bowl', pal: 'clay', d: 'My aunt’s mixing bowl, June says. She’d know it anywhere. Her aunt is in the cook tent right now, using it.' } }),
    E('c4', 5, 'Our Own Trench', { w: 7, h: 8, dep: [2, 4], minors: 14, parts: 3, season: 42, roots: 5, steles: 1 }, ['dobbs', 'prue', 'stranger'], { k: 'margin', n: 4, text: 'Win by 4 points' }, [[
      ['bets', 'Trench forty-one is open already. Somebody back-filled it badly. We back-fill badly.'],
      ['dobbs', 'Captain Dobbs reporting. I have no idea what’s going on and I’ve never been happier.']
    ], [
      ['stranger', 'You brush the way I did. You’ll learn to spade it. Everybody does, by the end.']
    ]], { relic: { name: 'Trench Forty-One Marker', draw: 'mirror', pal: 'iron', d: 'An iron survey disc stamped 41. Bets set it last week. It is rusted through.' } }),
    E('c5', 5, 'Footprints', { w: 7, h: 8, dep: [2, 4], minors: 14, parts: 3, season: 42, roots: 6 }, ['stranger', 'mina'], { k: 'intact', text: 'Every relic part you lift is whole' }, [[
      ['mina', 'Two sets of boot prints by the spoil. Same boot. Same size. One set is older.'],
      ['stranger', 'The older ones are mine. Think about that.']
    ], [
      ['june', 'He let me draw him. He stood the way you do, thumb in your belt. I drew you.']
    ]], { relic: { name: 'Coat Button Box', draw: 'case', pal: 'silver', d: 'A tin of spare buttons for a coat. Your coat. Two are missing, and two are missing from your coat.' } }),
    E('c6', 5, 'Field Book No. 4', { w: 7, h: 8, dep: [2, 4], minors: 14, parts: 3, season: 44, roots: 6, steles: 2, tool: 'book' }, ['kroo', 'stranger', 'pike'], { k: 'read', text: 'Read every note post' }, [[
      ['kroo', 'There are notes nailed to the posts. In your hand. I’ve read better. Not much better.']
    ], [
      ['bets', 'Your field book. Every page full: six sites, every trench, every find, in order. The last page says SPRING UNDER THE COOK TENT. DON’T WIND IT. OR DO. I NEVER KNEW.']
    ]], { relic: { name: 'Field Desk Inkwell', draw: 'lamp', pal: 'glass', d: 'Your inkwell, the green one, half full. The ink is the same batch as the ink in your pen.' } }),
    E('c7', 5, 'Borrowed Time', { w: 8, h: 8, dep: [3, 4], minors: 15, parts: 3, season: 46, roots: 6, steles: 1 }, ['stranger', 'pike'], { k: 'relic', text: 'The relic is complete before the season ends' }, [[
      ['stranger', 'Last piece. I hid the others in the wrong centuries so you’d never finish. You finished. You always finish.'],
      ['parrish', 'Whoever holds it decides. I’ll be at camp, with tea. I have had three hundred years of tea.']
    ], [
      ['bets', 'Spring, case, key, bob, hand, wheel. It’s whole. It’s ticking. Sixty-one seconds a minute.']
    ]], { boss: 'stranger', reck: 'spring', finale: 1, relic: { name: 'The Reckoner: Spring', draw: 'spring', pal: 'bronze', d: 'A coiled bronze spring under the cook tent. It was wound tight. It is the part that remembers.' } })
  ];

  // small finds by region and kind; the tools you keep finding in old layers
  const finds = {
    quarry: { pot: ['Cutters’ pot sherd', 'From a cooking pot the cutters shared. Soot still in the grooves.'], met: ['Chisel tip', 'An iron chisel, snapped. The cutter kept working with the half that was left.'], bone: ['Tally rib', 'An ox rib with cuts for every block shipped. Two hundred and nine.'], bead: ['Jet bead', 'Black and light. Worn on a cord until the cord gave out.'], mark: ['Mason’s token', 'A lead tag stamped with a mark to claim a block. This one claims the ninth.'] },
    barrow: { pot: ['Grave beaker', 'A cord-marked cup set down by the head. It held mead or milk; the lab can’t agree.'], met: ['Bronze pin', 'A cloak pin bent twice the same way. Somebody wore it a long time.'], bone: ['Antler comb', 'Fine teeth, two missing. A comb for someone with patience.'], bead: ['Amber bead', 'Honey-colored with a fly inside. The fly is older than the barrow.'], mark: ['Rune stick', 'A wooden stick with cuts that read MINE. Every rune stick reads MINE.'] },
    tide: { pot: ['Pilgrim flask', 'Bought on the causeway, filled at the well, dropped in the mud.'], met: ['Votive bell', 'A bell the size of a thumbnail, hung for a ship that didn’t come back.'], bone: ['Whalebone counter', 'A game piece. Its partner is somewhere out in the estuary.'], bead: ['Glass bead', 'Blue glass, the color of the sea when it was paying attention.'], mark: ['Lead prayer strip', 'Scratched: LET THE TIDE BE SLOW. It wasn’t.'] },
    mine: { pot: ['Miner’s cup', 'Tin-glazed, initialed, chipped where it hung on a nail.'], met: ['Salt wedge', 'An iron wedge for splitting salt. Polished by a thousand hammer blows.'], bone: ['Lamp spoon', 'A bone spoon for trimming lamp wicks in the dark.'], bead: ['Salt charm', 'A crystal on a string. Miners gave them to children to keep them from the shafts.'], mark: ['Tally board', 'Notches for loads hauled. Someone added a notch for every bad day.'] },
    under: { pot: ['Glazed jug', 'Green-glazed, with a face on the spout that looks disappointed.'], met: ['Clipped coin', 'Shaved at the edge by somebody patient and dishonest.'], bone: ['Bone dice', 'Loaded. Both of them. Toward the same number.'], bead: ['Rosary bead', 'Jet, from a string of fifty-nine.'], mark: ['Wax seal', 'Red wax, a wheel with a square hole. Older than Carrow’s charter.'] },
    camp: { pot: ['Enamel mug', 'White with a blue rim, chipped where everybody’s mug is chipped.'], met: ['Mess tin', 'Stamped P.E. 4. Our mess tin. They’re all ours.'], bone: ['Wishbone', 'Dried on the tent pole and never pulled. Nobody could agree who should.'], bead: ['Coat button', 'A horn button with four holes. Your coat is missing one.'], mark: ['Ration ticket', 'Camp Four, week nine. We were never at Camp Four for nine weeks.'] }
  };
  const tools = {
    spade: ['Amos’s spade', 'A spade blade under Roman chips, the handle notched where Amos notches his. He is holding his.'],
    brush: ['Your brush', 'Badger hair, bone handle, your initials burned in with a hot nail.'],
    chain: ['Survey chain, link 41', 'From Bets’s chain. She lost it last week, three hundred miles away.'],
    tin: ['Amos’s tobacco tin', 'Dented where he sat on it on Thursday. Found in a gallery closed in 1790.'],
    pencil: ['June’s pencil', 'Sharpened with a knife so the end looks like a roof. Under a Tudor floor.'],
    peg: ['Tent peg 7', 'Painted with a red band, the way we mark the cook tent’s pegs.'],
    fork: ['Bent fork', 'Bent the way Amos bends them for the last bean. One of forty.'],
    book: ['Field Book No. 4', 'Your field book, full to the last page, in your hand.']
  };

  // after the last expedition: what you do with it (run: needs every Reckoner part lifted whole)
  const endings = [
    { id: 'wind', name: 'Wind it', title: 'The Winder', lines: [
      ['note', 'You turn the key. The camp goes quiet, then loud: birds, a kettle, Amos swearing at a tent peg. It is morning. It is last spring.'],
      ['note', 'Bets is younger and unimpressed. June isn’t here yet. The debt sits in your chest like a swallowed coin.'],
      ['note', 'You know where the spade goes now. You know where all of it goes.']
    ] },
    { id: 'give', name: 'Give it to Mrs. Parrish', title: 'Paid in Full', lines: [
      ['parrish', 'Thank you, director. Truly. You were the last to hold it, so you understand how this works.'],
      ['note', 'She winds it once. Her hands stop shaking. Yours start.'],
      ['note', 'She walks to the motor car without her stick. You sit down on the cook tent’s step, and the first year leaves quietly.']
    ] },
    { id: 'hide', name: 'Take it apart and hide it', title: 'The Wrong Centuries', lines: [
      ['note', 'You turn the key backward. The wheel goes to a quarry under Rome, the hand to a frozen fist, the bob under an altar.'],
      ['note', 'You bury the key in salt, the case under a town, and the spring under your own cook tent.'],
      ['stranger', 'You put on the coat. It fits. It always fit. Somewhere a younger you is reading a telegram.']
    ] },
    { id: 'run', name: 'Let it run down', title: 'Run Down', need: 'all six Reckoner parts lifted whole', lines: [
      ['note', 'You don’t wind it. You set it on the camp table and let it tick. Sixty-one seconds. Sixty. Fifty-nine.'],
      ['parrish', 'Oh. Oh, that’s much better.'],
      ['note', 'She grows old in one afternoon, in the sun, with June’s drawings on her knee. The Stranger hangs your coat on a tent pole and walks off as someone else.']
    ] }
  ];

  // which variant of each site is dealt (chosen so that a strong player can win it; the test checks)
  const salts = {"q1":0,"q2":2,"q3":2,"q4":1,"q5":7,"q6":9,"q7":2,"b1":0,"b2":12,"b3":2,"b4":0,"b5":17,"b6":14,"b7":7,"t1":13,"t2":2,"t3":0,"t4":1,"t5":0,"t6":43,"t7":2,"m1":1,"m2":18,"m3":17,"m4":5,"m5":1,"m6":4,"m7":7,"u1":17,"u2":5,"u3":0,"u4":5,"u5":21,"u6":7,"u7":6,"c1":0,"c2":0,"c3":5,"c4":21,"c5":1,"c6":17,"c7":11};

  const STORY = { chars, regions, exps, finds, tools, endings, salts };
  if (typeof module === 'object' && module.exports) module.exports = STORY; else window.__borrowedtimeStory = STORY;
})();
