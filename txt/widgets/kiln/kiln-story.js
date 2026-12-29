// Kiln: the town of Ollen Ferry, its people, seven seasons of orders. Data only; kiln.js reads it.
// An order: { id, s (season), who, name, clay, t: { h, r: [radii from foot to rim], wall, floor, shards },
//   n (alike), lid, parts, join, need: { glaze, tag, bare, cap, inner, niche, crackle, oil, run, crawl, ash, water, trans },
//   nicheH, kiln, wood, adds: { tools, clays, glazes, kilns }, intro, good, ok, no, after, mark, coach, choice }
// Lines are [who, text, mood]: who is a person, 'you' (your own thoughts) or 'gran' (her notes).
(function () {
  'use strict';
  // outlines, fired sizes in mm
  const W = [4, 7.5], FL = [5, 10];
  const cyl = (h, d, flare, wall) => ({ h, r: [d / 2 * 0.97, d / 2, d / 2 + (flare || 0) / 4, d / 2 + (flare || 0) / 2], wall: wall || W, floor: FL });
  const bowl = (h, d, foot, wall) => ({ h, r: [d / 2 * (foot || 0.42), d / 2 * 0.74, d / 2 * 0.92, d / 2], wall: wall || W, floor: FL });
  const vase = (h, belly, neck, rim, wall) => ({ h, r: [belly * 0.36, belly * 0.47, belly * 0.5, belly * 0.43, neck / 2, (rim || neck) / 2], wall: wall || W, floor: FL });
  const bottle = (h, belly, neck, wall) => ({ h, r: [belly * 0.44, belly * 0.5, belly * 0.48, belly * 0.34, neck / 2, neck / 2, neck * 0.56], wall: wall || W, floor: FL });
  const jug = (h, belly, rim) => ({ h, r: [belly * 0.4, belly * 0.48, belly * 0.5, belly * 0.46, rim / 2 * 0.95, rim / 2], wall: W, floor: FL });
  const jar = (h, d, shoulder, rim) => ({ h, r: [d * 0.4, d * 0.48, d * 0.5, d * (shoulder || 0.47), rim / 2], wall: W, floor: FL });
  const crock = (h, d) => ({ h, r: [d / 2 * 0.94, d / 2, d / 2, d / 2 * 0.98], wall: W, floor: FL });

  const people = {
    dov: { name: 'Dov Pruitt', bond: 1, role: 'runs the diner on Front Street', look: { skin: '#e0b090', hair: '#8a8a88', hs: 'bald', shirt: '#6b7f8e', collar: '#f2f2f2', beard: '#9a9894', bs: 'moust', brow: '#77756f' } },
    inez: { name: 'Inez Halvorsen', bond: 1, role: 'ran the library for forty years', look: { skin: '#f0cdb0', hair: '#e6e2dc', hs: 'bun', shirt: '#7a5a78', glasses: '#4a3a30', age: 1 } },
    ruthie: { name: 'Ruthie Kato', bond: 1, role: 'is eleven and keeps a hermit crab named Gerald', look: { skin: '#e6c09a', hair: '#1e1a18', hs: 'pig', shirt: '#e0a43a', cheek: 1, freckles: 1 } },
    lew: { name: 'Lew Okafor', bond: 1, role: 'owns the hardware store, worked at the brickworks', look: { skin: '#7a4e34', hair: '#2a2420', hs: 'buzz', shirt: '#7a8c4a', beard: '#3a302a', bs: 'full' } },
    mags: { name: 'Mags Dunleavy', bond: 1, role: 'sells flowers in the leaning building on Mill Street', look: { skin: '#f2c8a8', hair: '#b4502a', hs: 'curly', shirt: '#3e7a64', freckles: 1, ear: '#e6c06a' } },
    sunil: { name: 'Sunil Batra', bond: 1, role: 'is curator at the county museum', look: { skin: '#a8714c', hair: '#1c1816', hs: 'side', shirt: '#2f3e5a', collar: '#e8e0d0', glasses: '#1a1a1a', gs: 'sq' } },
    coral: { name: 'Coral Vell', bond: 1, role: 'is your aunt, and wants to sell the land by the landing', look: { skin: '#eac2a2', hair: '#4a3328', hs: 'bob', shirt: '#9a3a3a', ear: '#d8d8d8' } },
    hollis: { name: 'Hollis Greer', bond: 1, role: 'cuts wood up the river and says very little', look: { skin: '#c89070', hair: '#5a4632', hs: 'side', hat: '#5a3a2a', shirt: '#8a3a2a', beard: '#6a5642', bs: 'full' } },
    delgados: { name: 'Pilar & Josie Delgado', bond: 1, role: 'are getting married in June', look: { pair: [{ skin: '#c8906a', hair: '#2a1c16', hs: 'long', shirt: '#d8c8a0' }, { skin: '#b07a56', hair: '#3a2a20', hs: 'buzz', shirt: '#4a6a8a' }] } }
  };

  const seasons = {
    1: { month: 'March', intro: [['you', 'The key was under the third flowerpot, like her letter said. Gran’s workshop: one wheel, one kiln, shelves of dust and a smell of wet stone.'], ['you', 'Thirty years of orders in a ledger. The last page has names on it and nothing crossed out.']] },
    2: { month: 'April', intro: [['you', 'The river came up over the landing road. Everything in town is mud, including, on a good day, my clay.'], ['you', 'Lew brought a sack of red earthenware from the old brickworks pit. “She used it for flowerpots. Fires low. Breathes.”']] },
    3: { month: 'May', intro: [['you', 'Gran’s gas kiln is out back under a tarp. Lew says the burners are fine. The tarp had a nest in it.'], ['gran', 'Gas: shut the damper at cone 010 and the flame goes hungry. It pulls oxygen out of the glaze. That is where the reds come from.']] },
    4: { month: 'July', intro: [['you', 'Hot enough that the clay dries while I look at it. I wet it more and it slumps. There is no winning, only better losing.'], ['you', 'Lew found her big wheel in the shed, the one for wide work. Porcelain came by mail, in a box with Gran’s name on it, paid for in advance.']] },
    5: { month: 'August', intro: [['you', 'Gran dug her own clay at the river bend. I dug a bucket. Nobody knows how much it shrinks, me least of all.'], ['gran', 'Dig after a dry week. Sieve twice. Fire a tile before you trust it with anything you love.']] },
    6: { month: 'September', intro: [['you', 'Hollis cleared the brambles off the wood kiln behind the shed. It is long and low, a tunnel of brick climbing the slope.'], ['hollis', 'Three days and two nights. Somebody stokes every ten minutes. She never fired it alone.', 0]] },
    7: { month: 'October', intro: [['you', 'The great autumn firing. Every year in October she filled the wood kiln with the whole town’s pots.'], ['you', 'Line seven, then. Whatever they bring. I asked everybody to bring wood.']] }
  };

  const recipe = { title: 'Ferry Ash · for the October firing', seen: 'thaw10', found: 'harv8',
    lines: ['Wood ash, washed and sieved · 40', 'Clay from the landing, dried · 25', 'Feldspar · 20', 'Whiting · 10', 'Red iron oxide · 3', 'Bone ash · 2', ''], last: '7. Whatever they bring.' };

  const marks = {
    m1: { text: 'Oct ’84 · Halvorsen pear', where: 'Inez’s fruit bowl' },
    m2: { text: 'Oct ’78 · Pruitt counter', where: 'The diner’s sugar pot' },
    m3: { text: 'Oct ’91 · Dunleavy cherry', where: 'Mags’s old watering jug' },
    m4: { text: 'Oct ’88 · brickworks pallets', where: 'Lew’s nail crock' },
    m5: { text: 'Oct ’89 · Delgado willow', where: 'Josie’s grandmother’s bowl' },
    m6: { text: 'Oct ’83 ·', where: 'Coral’s jar. Nothing after the year.' },
    m7: { text: 'Oct ’96 · Kato apple', where: 'Ruthie’s mother’s cup' },
    m8: { text: 'Oct ’02 · courthouse maple', where: 'The museum’s vase' },
    m9: { text: 'Oct ’19 · Greer hickory. Last.', where: 'Hollis’s mug' },
    m10: { text: 'Oct · everybody’s', where: 'Your great jar' }
  };

  const daily = ['One for today, if you have a minute.', 'Something small. I trust you.', 'My sister is visiting. She notices pots.', 'The old one chipped. Same again?', 'For the windowsill. It gets the morning.'];

  const endings = {
    all: [['you', 'The whole town at the wood kiln, three nights, taking turns. Dov brought pie. Inez brought a chair and refused to sit in it.'], ['you', 'When the bricks came down the pots were blushed with everybody’s wood.']],
    most: [['you', 'More people came than I hoped. Fewer than she would have had. The kiln does not mind; it burns what it is given.']],
    few: [['you', 'Hollis and I stoked it ourselves, mostly. It is enough. It was the first time for me; it will not be the last.']],
    came: {
      dov: ['dov', 'Pie. Don’t talk to me about it.', 1], inez: ['inez', 'I wrote down every stoke. Somebody should.', 1], ruthie: ['ruthie', 'Gerald watched from his travel box. He liked the orange part.', 1],
      lew: ['lew', 'Pallets from the brickworks. Same as ’88. Some things you keep.', 1], mags: ['mags', 'Cherry wood, from the tree that came down on Mill Street. The building leans a little less now.', 1],
      sunil: ['sunil', 'For the record, this is the first wood firing in Ollen Ferry the museum has properly documented.', 1], coral: ['coral', 'I brought sticks. From the landing. Don’t make a thing of it.', 1],
      hollis: ['hollis', 'Hickory. Last of the stack she marked.', 1], delgados: ['delgados', 'The willow from the wedding arch. We wanted it to keep going.', 1]
    },
    keep: [['you', 'The landing stays. Coral signed it over to the workshop, so it can’t be sold without both of us. Next October I fire again.'], ['gran', 'A kiln is a reason for people to come. Keep the reason.']],
    sell: [['you', 'The land went to Coral’s buyer, but the deed keeps a path to the river and the right to dig clay. Next October I fire again, somewhere.'], ['gran', 'A kiln is a reason for people to come. Keep the reason.']]
  };

  const orders = [];
  const O = (s, list) => list.forEach(o => orders.push(Object.assign({ s, clay: 'buff' }, o)));

  // ---- 1 · Thaw: buff stoneware, the electric kiln
  O(1, [
    { id: 'thaw1', who: 'dov', name: 'A mug for the counter', t: cyl(95, 82, 4), need: { glaze: ['clear'] },
      coach: ['pull1', 'Pull: drag up along the wall, slowly, from the bottom'],
      intro: [['dov', 'You’re Agnes’s grandkid. You have her hands, I can tell from here. Mine broke. The mug, not my hands.', 0], ['dov', 'Same as the old one. Straight, plain, holds coffee. I drew it.', 0]],
      good: 'That’s a mug. Coffee’s on me for a week.', ok: 'Bit off. It holds coffee. Fine.', no: 'That’s not a mug, kid. Try again.',
      after: [['you', 'He paid in quarters. Gran’s ledger has him on every page since 1978.']] },
    { id: 'thaw2', who: 'inez', name: 'A bowl for oranges', t: bowl(68, 160), need: { glaze: ['clear'] }, adds: { tools: ['sponge'] }, mark: 'm1',
      coach: ['shape1', 'Shape: hold the wall where it should be, it follows your finger'],
      intro: [['inez', 'Inez Halvorsen. I ran the library until they made it a website. Your grandmother made my fruit bowl in 1984.', 0], ['inez', 'It cracked last winter. I measured it before it went. Exactly these measurements, please.', 0]],
      good: 'Within a millimeter or two. She would have been within one.', ok: 'Close. I can live with close.', no: 'I measured it, dear. These are not the measurements.',
      after: [['inez', 'Turn the old one over. She always wrote under the foot.', 1]] },
    { id: 'thaw3', who: 'ruthie', name: 'A water dish for Gerald', t: bowl(32, 110, 0.7, [4, 8]), need: { water: 1 }, adds: { tools: ['rib', 'section'] },
      coach: ['sec1', 'Section shows the wall cut in half. Rib smooths it'],
      intro: [['ruthie', 'Gerald is a hermit crab. He needs a dish he can climb into but not drown in. Low. Very low.', 0], ['ruthie', 'And it can’t leak. Mom says no more wet carpet.', 0]],
      good: 'Gerald went straight in! That’s the best review he gives.', ok: 'He’s thinking about it. He thinks slowly.', no: 'It leaked on the carpet. Gerald is fine. Mom is not.',
      after: [['you', 'Clay that is fired hot enough stops drinking water. Glaze seals it too. Either would do for Gerald.']] },
    { id: 'thaw4', who: 'lew', name: 'A pencil cup', t: cyl(112, 74, 0), need: { glaze: ['tenmoku'] }, adds: { tools: ['caliper'], glazes: ['tenmoku'] },
      coach: ['cal1', 'The caliper reads width, height and wall while you throw'],
      intro: [['lew', 'Lew Okafor, hardware. I sharpen pencils all day and they live in a coffee can. That’s no life for a pencil.', 0], ['lew', 'Dark, like her tenmoku. Tall enough the pencils don’t tip.', 0]],
      good: 'Now that is a pencil cup. Pencils will line up to get in.', ok: 'Pencils won’t complain.', no: 'They fall right out, friend.',
      after: [['lew', 'Shrinkage. She used to say the kiln takes its cut. About one in nine, for that buff.', 0]] },
    { id: 'thaw5', who: 'mags', name: 'A vase for tulips', t: vase(170, 112, 64, 74), need: { glaze: ['white'] }, adds: { tools: ['needle'], glazes: ['white'] },
      coach: ['needle1', 'Needle: cut a ragged rim level, at the height you let go'],
      intro: [['mags', 'Mags, flowers, Mill Street. The building that leans. The tulips don’t mind; the customers notice.', 0], ['mags', 'Fat at the bottom, narrow at the neck so they don’t flop. White, so the color is theirs.', 0]],
      good: 'Look at them stand up! Tulips never stand up for me.', ok: 'They’re leaning a bit. Like the shop.', no: 'Oh, honey. They’re lying down in it.' },
    { id: 'thaw6', who: 'dov', name: 'Four cups alike', t: cyl(84, 76, 6), n: 4, need: { glaze: ['clear', 'white'] }, mark: 'm2',
      intro: [['dov', 'Counter cups. Four. People notice when one’s different and then they all want that one.', 0]],
      good: 'Can’t tell them apart. Perfect. Nobody will fight.', ok: 'Close enough for Tuesday.', no: 'One of these is a different cup.',
      after: [['dov', 'The sugar pot on my counter is hers too. Lift it, look underneath. Go on.', 0]] },
    { id: 'thaw7', who: 'inez', name: 'A tea bowl', t: bowl(76, 122, 0.36), need: { glaze: ['tenmoku'] },
      intro: [['inez', 'In winter I drink tea from a bowl, with both hands. It is not elegant. It is warm.', 0], ['inez', 'Dark inside, so I can see the leaves.', 0]],
      good: 'It fits both hands. You have been listening.', ok: 'It will keep me warm.', no: 'I can’t hold this one, dear. Too heavy, or too odd.' },
    { id: 'thaw8', who: 'mags', name: 'A tall cylinder vase', t: cyl(205, 88, 0, [4, 8]), need: { glaze: ['white', 'tenmoku'] },
      intro: [['mags', 'Gladiolus. Tall, straight, and they will tip anything that isn’t heavy at the bottom.', 0], ['you', 'Tall walls sag. Pull them thick at the base, thinner toward the top, and don’t drown them.']],
      good: 'Not a wobble. My glads have never been so upright.', ok: 'It’ll do. It stands.', no: 'It folded in the middle. Glads aren’t that heavy!' },
    { id: 'thaw9', who: 'lew', name: 'A big mixing bowl', t: bowl(112, 250, 0.36, [4.5, 8.5]), need: { glaze: ['clear', 'white'] },
      intro: [['lew', 'My wife makes bread on Saturdays. Her bowl is plastic and she says it’s an insult to flour.', 0], ['you', 'A wide bowl wants to fall open. Keep the wall thick near the foot and don’t push the rim out too far too fast.']],
      good: 'She says thank you. She says it in bread, mostly.', ok: 'Holds the dough. She’s pleased.', no: 'It slumped flat, friend. That’s a plate.' },
    { id: 'thaw10', who: 'dov', name: 'A bottle for vinegar', t: bottle(196, 100, 30), need: { glaze: ['tenmoku', 'white', 'clear'] },
      intro: [['dov', 'Last one before the river comes up. Vinegar. Narrow neck, so it pours slow.', 0], ['you', 'Throw it open, then collar the neck in: shape inward with small moves, a little at a time.']],
      good: 'Pours like a dream. Slow, like I said.', ok: 'Glugs a little. I’ll live.', no: 'Vinegar all over the fries. No.',
      after: [['you', 'Cleaning out the glaze bin I found a card in her writing. Ferry Ash. Six lines, then torn off where the seventh should be.'], ['you', 'The card is in the journal now.']] }
  ]);

  // ---- 2 · Mud: red earthenware, test tiles, lids
  O(2, [
    { id: 'mud1', who: 'mags', name: 'Flowerpots, three sizes', clay: 'red', adds: { clays: ['red'], tools: ['tiles'] }, need: { bare: 1 },
      parts: [{ name: 'Small', t: crock(70, 80) }, { name: 'Middle', t: crock(96, 110) }, { name: 'Large', t: crock(124, 146) }],
      intro: [['mags', 'Clay pots, no glaze. Roots need to breathe through the walls. Plastic pots suffocate them, I swear.', 0], ['you', 'Red earthenware fires low. It shrinks less than the buff. A test tile would say how much.']],
      good: 'They breathe! I can practically hear them.', ok: 'Fine pots. Plants won’t complain.', no: 'These won’t breathe, love.' },
    { id: 'mud2', who: 'lew', name: 'A sugar jar with a lid', t: jar(92, 96, 0.47, 76), lid: 22, need: { glaze: ['tenmoku', 'white', 'clear'] },
      intro: [['lew', 'Ants. Every spring. A jar with a lid that fits, so they can’t get in. Not tight, just right.', 0], ['you', 'The lid sits over the rim like a cap. Throw it as a little bowl and turn it over.']],
      good: 'Fits like it grew there. Ants are furious.', ok: 'It rattles a little. Ants are thinking.', no: 'The lid doesn’t sit, friend.' },
    { id: 'mud3', who: 'ruthie', name: 'A pot for a bean plant', clay: 'red', t: crock(92, 98), need: { bare: 1 },
      intro: [['ruthie', 'School project. The bean has to grow in a pot I made. Well, you made. I’ll say I helped. I’m helping now.', 0]],
      good: 'The bean is going to be famous.', ok: 'The bean will be fine.', no: 'This won’t get me a good grade.' },
    { id: 'mud4', who: 'dov', name: 'A milk jug, half a liter', t: jug(118, 104, 70), need: { cap: [480, 560], glaze: ['white', 'clear'] },
      intro: [['dov', 'Milk jug. Half a liter. Not near half, half. People pay for what they get.', 0], ['you', 'Measured full after firing. Everything shrinks: height, width, and the room inside three times over.']],
      good: 'Half a liter on the nose.', ok: 'Close to half. Nobody will measure. I will.', no: 'That’s not half a liter, kid.' },
    { id: 'mud5', who: 'inez', name: 'A butter crock', t: crock(74, 106), lid: 20, need: { glaze: ['white', 'clear'] },
      intro: [['inez', 'Butter on the counter, covered. My mother had one. I would like one that I like.', 0]],
      good: 'The lid lifts with one finger. Exactly so.', ok: 'It will keep the butter. And the flies, mostly.', no: 'The lid will not go on.' },
    { id: 'mud6', who: 'mags', name: 'A runny blue vase', t: vase(158, 104, 58, 66), need: { glaze: ['blue'], run: 3 }, adds: { glazes: ['blue'] },
      intro: [['mags', 'Your gran had a blue that ran like rain on a window. I want rain on a window.', 0], ['you', 'A thicker coat runs more. Too much and it runs onto the kiln shelf.']],
      good: 'Rain on a window! Exactly that!', ok: 'Drizzle. Still nice.', no: 'Not a drop of rain on it.' },
    { id: 'mud7', who: 'lew', name: 'A pickle jar with a lid', t: jar(150, 124, 0.46, 100), lid: 26, need: { glaze: ['tenmoku'] },
      intro: [['lew', 'My dad’s recipe. Needs a crock with a lid, dark, so the cucumbers don’t get stage fright.', 0]],
      good: 'The cucumbers are calm. Thank you.', ok: 'They’ll pickle.', no: 'I can’t get the lid on.' },
    { id: 'mud8', who: 'ruthie', name: 'A cereal bowl', t: bowl(64, 140), need: { glaze: ['blue', 'white'] },
      intro: [['ruthie', 'Blue. For cereal. Not too big, Mom says, or I’ll eat the whole box.', 0]],
      good: 'Perfect. The box is in danger.', ok: 'It’s a good bowl.', no: 'It’s weird. Sorry.' },
    { id: 'mud9', who: 'delgados', name: 'His and hers mugs', need: { glaze: ['blue', 'clear', 'white', 'tenmoku'] },
      parts: [{ name: 'Tall', t: cyl(108, 82, 4) }, { name: 'Short', t: cyl(84, 90, 4) }],
      intro: [['delgados', 'We’re Pilar and Josie, and we’re getting married in June, and we fight about mugs.', 1], ['delgados', 'One tall, one short. Neither of us will say which is whose.', 0]],
      good: 'We still won’t say. But we love them.', ok: 'Good mugs! We’ll keep fighting.', no: 'Neither of us wants either one.' },
    { id: 'mud10', who: 'dov', name: 'Four soup bowls', t: bowl(66, 148), n: 4, need: { glaze: ['white'] },
      intro: [['dov', 'Soup bowls, four, white. Soup tastes better in white. Don’t argue.', 0]],
      good: 'Four, alike. The soup agrees.', ok: 'They’ll stack. Mostly.', no: 'These don’t stack, kid.' },
    { id: 'mud11', who: 'mags', name: 'A tall pot for the lemon tree', clay: 'red', t: crock(168, 184), need: { bare: 1 }, mark: 'm3',
      intro: [['mags', 'Lorraine’s my lemon tree. She’s outgrown her pot. She’s outgrown everything. She’s very dramatic.', 0], ['mags', 'And while you’re here, look at my old watering jug. Your gran’s. Underneath.', 0]],
      good: 'Lorraine has never looked so good.', ok: 'Lorraine is satisfied. Barely.', no: 'Lorraine refuses this pot.' }
  ]);

  // ---- 3 · Blossom: the gas kiln, reduction, celadon and copper red
  O(3, [
    { id: 'blos1', who: 'delgados', name: 'Wedding bowls, four alike', t: bowl(72, 150, 0.4), n: 4, need: { glaze: ['celadon'], tag: 'green' }, adds: { kilns: ['gas'], glazes: ['celadon'] }, kiln: 'gas',
      coach: ['gas1', 'Firing: in the gas kiln, Reduction turns celadon green'],
      intro: [['delgados', 'Four bowls for the wedding table. Green like the river in May. Your gran made Josie’s grandmother’s, look.', 1], ['you', 'Celadon is only green in a hungry flame. In clean air it goes the color of straw.']],
      good: 'River green. Josie cried. I cried. Mostly about the bowls.', ok: 'Lovely! Close enough to the river.', no: 'These are straw, not river.', mark: 'm5' },
    { id: 'blos2', who: 'lew', name: 'A crock for nails', t: crock(130, 140), need: { glaze: ['bare', 'tenmoku', 'clear'] }, mark: 'm4',
      intro: [['lew', 'Nails. Heavy, so it doesn’t walk off the shelf when I scoop. Hers is on my counter, been there since ’88. Look under it.', 0]],
      good: 'Sits like a brick. Highest compliment I have.', ok: 'Holds nails.', no: 'That won’t hold a box of tenpennies.' },
    { id: 'blos3', who: 'coral', name: 'A plain jug', t: jug(150, 128, 86), need: { cap: [920, 1060], glaze: ['white', 'clear', 'tenmoku'] },
      intro: [['coral', 'Coral. Your aunt. You may not remember me; you were five and I was furious about something.', 0], ['coral', 'A jug. A liter. Nothing fancy. I’m only here a few weeks, until the land by the landing sells.', 0]],
      good: 'Well. It holds a liter. She’d have said so too.', ok: 'It holds water. That’s the job.', no: 'This isn’t a liter. I measure things for a living.',
      after: [['you', 'The land by the landing is where Gran dug her clay. Coral says it’s just mud and taxes.']] },
    { id: 'blos4', who: 'inez', name: 'A teapot body', t: { h: 118, r: [52, 68, 74, 68, 46, 38], wall: [4, 7.5], floor: FL }, need: { glaze: ['tenmoku', 'celadon', 'white', 'clear'] },
      intro: [['inez', 'My teapot has outlived its spout. I have a spout and a handle from the old one; Lew will glue them. I need the body.', 0], ['you', 'Round at the belly, a collar at the top for the lid to sit in.']],
      good: 'The spout fits as if it were waiting.', ok: 'Lew says he can make it work.', no: 'The spout won’t fit this.' },
    { id: 'blos5', who: 'mags', name: 'A copper red vase', t: vase(176, 116, 60, 66), need: { glaze: ['copper'], tag: 'red' }, adds: { glazes: ['copper'] }, kiln: 'gas',
      intro: [['mags', 'Red. Real red, the deep kind, the kind that makes peonies look washed out. Can you?', 0], ['gran', 'Copper: red in reduction. In clean air it sulks, green.']],
      good: 'Oh, it’s blood red. Peonies are jealous.', ok: 'Red enough!', no: 'That’s green, honey.' },
    { id: 'blos6', who: 'sunil', name: 'A crackle bowl for the shop', t: bowl(80, 168, 0.38), need: { glaze: ['celadon'], crackle: 1 }, kiln: 'gas',
      intro: [['sunil', 'Sunil Batra, county museum. We sell replicas in the gift shop. A crackled celadon bowl, like the one in case four.', 0], ['you', 'Crackle comes when the glaze shrinks more than the clay as it cools. A fast cool does it.']],
      good: 'The crackle is right. I’d put it in case four myself.', ok: 'Our visitors will be very happy.', no: 'Without crackle it’s just a bowl, I’m afraid.' },
    { id: 'blos7', who: 'dov', name: 'A creamer', t: jug(100, 96, 66), need: { cap: [270, 330], glaze: ['white', 'clear'] },
      intro: [['dov', 'Creamer. Point three liter. People pour too much cream when it’s bigger and then I run out.', 0]],
      good: 'Right size. They’ll pour right.', ok: 'Close. They’ll overpour a bit.', no: 'Wrong size. Cream everywhere.' },
    { id: 'blos8', who: 'delgados', name: 'A wide serving bowl', t: bowl(96, 270, 0.36, [4.5, 8.5]), need: { glaze: ['celadon', 'white', 'tenmoku'] },
      intro: [['delgados', 'For the rice at the wedding. Two hundred people. Okay, it won’t hold rice for two hundred. Wide, though.', 1], ['you', 'Wide is where clay gives up. Thick at the foot, open it slowly, let it rest.']],
      good: 'That bowl is the center of the table now. Sorry, cake.', ok: 'Plenty of rice will fit.', no: 'It flopped open. Like a flower, but bad.' },
    { id: 'blos9', who: 'ruthie', name: 'A tall cup for brushes', t: cyl(140, 70, 0), need: { glaze: ['copper', 'celadon', 'tenmoku'] },
      intro: [['ruthie', 'I’m painting now. Gerald is my subject. He doesn’t sit still. I need a tall cup for the brushes.', 0]],
      good: 'The brushes look serious now. So do I.', ok: 'It holds brushes!', no: 'The brushes fall out.' },
    { id: 'blos10', who: 'coral', name: 'Two bowls, the same', t: bowl(70, 140, 0.42), n: 2, need: { glaze: ['white', 'celadon', 'clear'] },
      intro: [['coral', 'Two cereal bowls for the house. The same, please. My sister and I always fought over hers.', 0], ['coral', 'Your mother. She had the good bowl. Gran made it.', 0]],
      good: 'Nobody will fight over these. Good.', ok: 'Close enough. Nobody to fight anyway.', no: 'One of these is the good one. That’s the problem.' },
    { id: 'blos11', who: 'sunil', name: 'A pair of bottles', t: bottle(188, 98, 30), n: 2, need: { glaze: ['tenmoku', 'celadon'] },
      intro: [['sunil', 'A pair, for the entrance, either side of the door. People notice when a pair is not a pair.', 0]],
      good: 'A pair! The door has never looked so symmetrical.', ok: 'Nearly twins.', no: 'Those are cousins, not twins.' }
  ]);

  // ---- 4 · High summer: porcelain and the big wheel
  O(4, [
    { id: 'summ1', who: 'dov', name: 'A lemonade jug', t: jug(168, 134, 84), need: { cap: [1200, 1320], glaze: ['white', 'clear', 'celadon'] },
      intro: [['dov', 'One point two liters. Measured after the fire, full to the brim. Summer, lemonade, you know.', 0], ['you', 'Volume shrinks by width, width and height: about a third, all told. Throw big.']],
      good: 'One point two. Lemonade’s on the house.', ok: 'Close enough for lemonade.', no: 'That’s not one point two, kid.' },
    { id: 'summ2', who: 'inez', name: 'A vase around a lamp', t: { h: 210, r: [52, 60, 62, 56, 40, 34], wall: [4, 7.5], floor: FL }, need: { inner: [40, 180], glaze: ['celadon', 'white', 'tenmoku', 'clear'] },
      intro: [['inez', 'My reading lamp has a brass rod forty millimeters across, a hundred and eighty tall. I want a vase around it, so it becomes a lamp base.', 0], ['you', 'Measure the inside, not the outside. The neck must clear forty after the shrink.']],
      good: 'It slides on like a sleeve. I shall read all night.', ok: 'It fits, with a little coaxing.', no: 'The rod will not go in.' },
    { id: 'summ3', who: 'sunil', name: 'A bowl that lets light through', clay: 'porc', t: bowl(62, 128, 0.4, [2.2, 3.4]), need: { trans: 1, glaze: ['clear', 'celadon'] }, adds: { clays: ['porc'] }, kiln: 'gas',
      intro: [['sunil', 'For a light box in the new gallery. Porcelain thin enough to glow. I know it’s difficult. That’s why I asked you.', 0], ['you', 'Porcelain: soft, shrinks a lot, slumps easily. Walls under three and a half millimeters.']],
      good: 'It glows. I may weep in the gallery.', ok: 'A soft glow. Good.', no: 'No light comes through this, I’m sorry.' },
    { id: 'summ4', who: 'delgados', name: 'Espresso cups, four alike', clay: 'porc', t: cyl(58, 60, 4, [2.5, 5]), n: 4, need: { glaze: ['clear', 'celadon', 'copper', 'tenmoku'] }, kiln: 'gas',
      intro: [['delgados', 'Honeymoon present to ourselves. Tiny cups, white porcelain, four, so guests can come.', 1]],
      good: 'Tiny, perfect, alike. We’ll need guests now.', ok: 'Cute! We love them.', no: 'These aren’t alike at all.' },
    { id: 'summ5', who: 'mags', name: 'A tall celadon vase', clay: 'porc', t: vase(220, 108, 56, 62, [3, 6.5]), need: { glaze: ['celadon'], tag: 'green' }, kiln: 'gas',
      intro: [['mags', 'Delphiniums. Tall, blue, show-offs. They need a tall green vase to argue with.', 0]],
      good: 'The delphiniums have met their match.', ok: 'They’ll stand in it.', no: 'Not green, not tall. Not my delphiniums.' },
    { id: 'summ6', who: 'mags', name: 'A pot for the crooked wall', clay: 'red', t: { h: 150, r: [54, 66, 72, 70, 66], wall: [4.5, 8.5], floor: FL }, nicheH: 170, need: { bare: 1, niche: [64, 74, 82, 82, 78, 60] },
      intro: [['mags', 'There’s a niche in the shop wall, crooked as the building. I want a pot that fills it. Not touching the bricks, nearly.', 0], ['you', 'Fill it, but nowhere wider than the opening, after the shrink.']],
      good: 'Like it grew in there. The building approves.', ok: 'It fits! Bit of a gap.', no: 'It doesn’t go in, honey.' },
    { id: 'summ7', who: 'lew', name: 'An oil-spot bowl', t: bowl(74, 150, 0.36), need: { glaze: ['tenmoku'], oil: 1 },
      intro: [['lew', 'My father had a black bowl with silver spots, like stars. Broken in the move in ’71. Can you?', 0], ['you', 'Oil spots: tenmoku, coated well, the full heat, and a slow cool so they can grow.']],
      good: 'Stars. Just like his.', ok: 'Some stars. Cloudy night.', no: 'No stars in this one, friend.' },
    { id: 'summ8', who: 'ruthie', name: 'A box with a lid for shells', clay: 'porc', t: crock(66, 96), lid: 18, need: { glaze: ['clear', 'celadon', 'copper'] }, kiln: 'gas',
      intro: [['ruthie', 'Gerald moves into a new shell sometimes and leaves the old one. I keep them. I need a box that closes.', 0]],
      good: 'It closes with a little clink. Gerald approves of the clink.', ok: 'It closes!', no: 'The lid doesn’t go on.' },
    { id: 'summ9', who: 'coral', name: 'Two bottles for the house', t: bottle(176, 94, 28), n: 2, need: { glaze: ['tenmoku', 'celadon', 'white'] },
      intro: [['coral', 'For the house sale. Staging, they call it. Two bottles on the mantel make people want to buy.', 0], ['coral', 'Don’t look at me like that.', 0]],
      good: 'Fine. Good. People will want the house.', ok: 'They’ll do for staging.', no: 'Nobody will buy a house with these on the mantel.' },
    { id: 'summ10', who: 'inez', name: 'A cup she can hold', t: cyl(80, 72, 8, [4, 7]), need: { glaze: ['white', 'celadon', 'clear'] },
      intro: [['you', 'Inez has been in the hospital in Carrow for a week. Her hands shake now. Her niece called.'], ['inez', 'A small cup, light, a lip that turns out a little so I don’t spill. And not a word about it.', 0]],
      good: 'Light. I can hold it. Thank you.', ok: 'It will do nicely.', no: 'Too heavy, dear. My hands aren’t what they were.',
      after: [['inez', 'Come and read to me on Thursdays. You read like her. Badly, with enthusiasm.', 1]] }
  ]);

  // ---- 5 · Dog days: river clay, shards, lichen
  O(5, [
    { id: 'dog1', who: 'sunil', name: 'A jar from its shards', clay: 'river', adds: { clays: ['river'] },
      t: { h: 196, r: [50, 64, 74, 72, 56, 44, 46], wall: [4.5, 8], floor: FL, shards: [[0, 0.28], [0.55, 0.72], [0.86, 1]] }, need: { glaze: ['bare', 'tenmoku', 'clear'] },
      intro: [['sunil', 'Three shards from the dig by the courthouse: foot, shoulder, lip. Local clay, we think. A copy for the case, in river clay.', 0], ['you', 'Where there is no shard, the shape is mine to guess. Where there is, it must match. And this clay has never been fired by me.']],
      good: 'The shards would fit back onto it. Remarkable.', ok: 'A fair copy. Our visitors will learn something.', no: 'The shards don’t match this, I’m afraid.' },
    { id: 'dog2', who: 'ruthie', name: 'A birdbath', clay: 'river', t: bowl(66, 300, 0.32, [5, 9]), need: { water: 1 },
      intro: [['ruthie', 'Gerald can’t have a pool but the birds can. Wide and shallow. Birds don’t like deep water. Neither does Gerald.', 0]],
      good: 'Three sparrows already! Gerald is jealous.', ok: 'The birds will come. Probably.', no: 'It leaks. The birds won’t wait.' },
    { id: 'dog3', who: 'dov', name: 'Four soup bowls in river clay', clay: 'river', t: bowl(68, 150), n: 4, need: { glaze: ['white', 'tenmoku', 'clear'] },
      intro: [['dov', 'Agnes made my first soup bowls from the river. People said the soup tasted like the town. I want that back.', 0]],
      good: 'Tastes like the town.', ok: 'Good bowls. Soup’s happy.', no: 'Not alike, kid. The soup knows.' },
    { id: 'dog4', who: 'hollis', name: 'A big jug', clay: 'river', t: jug(187, 143, 92), need: { cap: [1500, 1660], glaze: ['tenmoku', 'bare', 'clear'] },
      intro: [['hollis', 'Hollis. Wood. Up the river.', 0], ['hollis', 'Jug. Water for the crew. A liter and a half.', 0], ['you', 'He left before I could ask anything. There was a stack of split hickory on the step.']],
      good: 'Good.', ok: 'It’ll carry.', no: 'No.' },
    { id: 'dog5', who: 'mags', name: 'A crawling planter', t: crock(118, 140), need: { glaze: ['lichen'], crawl: 1 }, adds: { glazes: ['lichen'] },
      intro: [['mags', 'I want it to look like a rock in the woods. Moss and lichen and cracked. On purpose.', 0], ['you', 'Lichen crawl pulls itself into islands as it melts. The thicker the coat, the more it crawls.']],
      good: 'It looks a hundred years old. I love it.', ok: 'Mossy enough!', no: 'It looks new, honey. Too new.' },
    { id: 'dog6', who: 'delgados', name: 'Two cups with waists', t: { h: 96, r: [36, 38, 33, 34, 40, 43], wall: [4, 7], floor: FL }, n: 2, need: { glaze: ['celadon', 'copper', 'blue', 'tenmoku'] },
      intro: [['delgados', 'Back from the honeymoon. Two cups that pinch in at the middle, so you can hold them like a hand.', 1]],
      good: 'They hold our hands back. Very romantic.', ok: 'Comfy cups!', no: 'These don’t pinch at all.' },
    { id: 'dog7', who: 'coral', name: 'Nesting bowls',
      parts: [{ name: 'Large', t: bowl(84, 190) }, { name: 'Small', t: bowl(66, 140) }], need: { glaze: ['white', 'celadon', 'clear'] },
      intro: [['coral', 'Two bowls that nest. I’m packing the house up and I want less to pack.', 0], ['coral', 'Did she ever talk about me? Gran. Don’t answer that.', 0]],
      good: 'They nest. Good. One less box.', ok: 'They mostly nest.', no: 'They don’t nest. That’s the one thing.' },
    { id: 'dog8', who: 'dov', name: 'A root beer bottle', clay: 'river', t: bottle(232, 128, 34, [4, 8]), need: { cap: [1000, 1120], glaze: ['tenmoku', 'white'] },
      intro: [['dov', 'My grandfather made root beer. Liter bottle. I found the recipe. Don’t tell anyone it’s mostly sugar.', 0]],
      good: 'A liter. Grandpa’d be proud.', ok: 'Close. Root beer doesn’t mind.', no: 'Wrong size, kid.' },
    { id: 'dog9', who: 'sunil', name: 'A jug from its shards', clay: 'river',
      t: { h: 172, r: [46, 58, 66, 62, 48, 42, 46], wall: [4.5, 8], floor: FL, shards: [[0, 0.22], [0.42, 0.62], [0.8, 1]] }, need: { glaze: ['bare', 'tenmoku', 'clear'] }, mark: 'm8',
      intro: [['sunil', 'Another, from the same dig. And this: a vase from our own collection, catalogued as unknown. Turn it over.', 0]],
      good: 'It matches. And now I know who made our vase.', ok: 'Close enough for the case.', no: 'The shards don’t agree with it.' },
    { id: 'dog10', who: 'hollis', name: 'A cup', clay: 'river', t: cyl(92, 80, 6), need: { water: 1 }, mark: 'm9',
      intro: [['hollis', 'Cup. Bare. Like hers.', 0], ['hollis', 'She made me one every October. Last was ’19.', 0]],
      good: 'That’s it.', ok: 'Holds coffee.', no: 'Leaks.',
      after: [['hollis', 'She never used the same wood twice. Every year, somebody’s. That’s what the ash was.', 0]] },
    { id: 'dog11', who: 'inez', name: 'A vase for the hospital window', t: vase(150, 96, 50, 58), need: { glaze: ['celadon', 'white', 'blue'] },
      intro: [['inez', 'Back in Carrow for a few days. The window faces a parking lot. I need something to look at that isn’t a parking lot.', 0]],
      good: 'I look at it instead of the cars.', ok: 'It’s cheerful. I’m not, but it is.', no: 'Oh, dear. The parking lot wins.' }
  ]);

  // ---- 6 · Harvest: the wood kiln, grog, jars in two parts
  O(6, [
    { id: 'harv1', who: 'hollis', name: 'Three cups for the crew', clay: 'grog', t: cyl(90, 82, 4), n: 3, need: { glaze: ['bare'], ash: 0.5 }, adds: { kilns: ['wood'], clays: ['grog'] }, kiln: 'wood',
      coach: ['wood1', 'Ash falls where the fire is closest: put these near the firebox'],
      intro: [['hollis', 'Wood kiln’s ready. Three cups. Bare. Let the fire do it.', 0], ['you', 'Ash flies through the kiln and melts on the clay, a glaze nobody mixed. More near the firebox.']],
      good: 'Fire did it.', ok: 'Fire did some of it.', no: 'Too far from the fire.' },
    { id: 'harv2', who: 'lew', name: 'A storage jar in two parts', clay: 'grog', t: jar(320, 210, 0.47, 120), join: 0.5, need: { glaze: ['tenmoku', 'bare', 'celadon'] }, kiln: 'wood',
      intro: [['lew', 'Flour, for the store. Big. Bigger than one throw. She did them in two parts and stuck them together.', 0], ['you', 'Lower half, then the upper as a ring with no floor. They meet at the seam; match the rims.']],
      good: 'Can’t find the seam. She couldn’t either, sometimes.', ok: 'Holds forty pounds of flour.', no: 'The halves don’t meet, friend.' },
    { id: 'harv3', who: 'mags', name: 'A big planter', clay: 'grog', t: crock(190, 240), need: { bare: 1 },
      intro: [['mags', 'The fern, Lorraine’s neighbor. She’s called Doris. She needs a big pot, bare, heavy so she doesn’t tip in the wind.', 0]],
      good: 'Doris is home.', ok: 'Doris can live with it.', no: 'Doris says no.' },
    { id: 'harv4', who: 'hollis', name: 'A mug with ash', clay: 'grog', t: cyl(104, 86, 4), need: { glaze: ['bare', 'clear'], ash: 0.6 }, kiln: 'wood',
      intro: [['hollis', 'Mug. Ash on it. Like the one she made in ’19.', 0]],
      good: 'Like hers.', ok: 'Close.', no: 'No ash.' },
    { id: 'harv5', who: 'inez', name: 'A vase for the reopening', t: vase(200, 128, 62, 72), need: { glaze: ['celadon', 'tenmoku', 'white', 'clear'] },
      intro: [['inez', 'The library is reopening. Books, on paper. I am cutting the ribbon, sitting down. I want flowers in something of yours.', 1]],
      good: 'I shall be photographed next to it.', ok: 'It will hold the flowers nicely.', no: 'Oh. Perhaps the old one.' },
    { id: 'harv6', who: 'delgados', name: 'A bowl for the baby', t: bowl(48, 112, 0.5, [4, 7]), need: { glaze: ['white', 'clear', 'celadon'] },
      intro: [['delgados', 'So. There’s a baby coming. In March. We want her first bowl to be yours.', 1]],
      good: 'She’s going to throw it on the floor and it will survive. Perfect.', ok: 'Cute! She’ll love it.', no: 'Too big for a tiny person.' },
    { id: 'harv7', who: 'sunil', name: 'An ash jar for the museum', clay: 'grog', t: jar(220, 176, 0.47, 96), need: { glaze: ['bare'], ash: 0.5 }, kiln: 'wood',
      intro: [['sunil', 'For the permanent collection. A wood-fired jar, ash on the shoulder, with the year under the foot. Hers stopped in 2019.', 0]],
      good: 'Accession number one. I mean it.', ok: 'A worthy addition.', no: 'Not for the collection, I’m afraid.' },
    { id: 'harv8', who: 'coral', name: 'A jar in two parts', clay: 'grog', t: jar(300, 196, 0.46, 110), join: 0.5, need: { glaze: ['tenmoku', 'bare', 'celadon'] }, kiln: 'wood', mark: 'm6',
      intro: [['coral', 'She made me a jar the year I left. Big, two parts. I broke it on purpose. I want another, and you can say what you like.', 0], ['coral', 'Under the foot of mine it said ’83 and nothing else. Everybody else got wood. I got nothing.', 0]],
      good: 'It’s like hers. It’s better, actually. Don’t tell her.', ok: 'It’ll do. It’s nice.', no: 'You see? Two parts don’t make a jar.',
      after: [['coral', 'This was stuck under the foot of the broken one. I kept the pieces. Of course I kept the pieces.', 0], ['gran', '7. Whatever they bring. Coral brought nothing that year, and left. I kept the line empty for her.'], ['you', 'Line seven, found. The recipe is whole.']],
      choice: { id: 'shed', q: 'The land by the landing', text: 'Coral has a buyer. Without the landing there is no Ferry clay.', opts: [['keep', 'Ask her to keep it', [['coral', 'Fine. Fine! I’ll think about it. I’m thinking about it.', 0]]], ['sell', 'Let her sell', [['coral', 'Thank you. I mean it. I’ll put a path to the river in the deed.', 0]]]] } },
    { id: 'harv9', who: 'ruthie', name: 'An ash jar with a lid', clay: 'grog', t: jar(118, 110, 0.47, 84), lid: 24, need: { glaze: ['bare', 'clear'] }, kiln: 'wood', mark: 'm7',
      intro: [['ruthie', 'For Gerald’s food. It has to close. Gerald is very motivated.', 0], ['ruthie', 'Mom says Gran made her cup the year I was born. Look underneath. She keeps it on the high shelf.', 0]],
      good: 'Gerald is defeated! He’s so mad.', ok: 'It closes, mostly.', no: 'Gerald got in.' },
    { id: 'harv10', who: 'dov', name: 'A teapot with a lid', t: { h: 124, r: [54, 70, 76, 70, 46, 40], wall: [4, 7.5], floor: FL }, lid: 20, need: { glaze: ['tenmoku', 'white', 'celadon'] },
      intro: [['dov', 'I’m switching to tea. Doctor’s orders. Don’t tell anyone.', 0]],
      good: 'Tea’s better than I said it was.', ok: 'Pours. Lid stays.', no: 'Lid falls in, kid.' }
  ]);

  // ---- 7 · The great firing: everybody’s wood in Ferry Ash
  const ferry = { glaze: ['ferry'] };
  O(7, [
    { id: 'gf1', who: 'dov', name: 'A mug in Ferry Ash', clay: 'grog', t: cyl(96, 84, 4), wood: 'oak', need: ferry, adds: { glazes: ['ferry'] }, kiln: 'wood',
      intro: [['dov', 'Oak from the old counter. They replaced it in ’78. I kept it. Don’t ask why.', 0]],
      good: 'Tastes like the counter. Good.', ok: 'Fine mug.', no: 'Not this one, kid.' },
    { id: 'gf2', who: 'inez', name: 'A tea bowl in Ferry Ash', t: bowl(78, 124, 0.36), wood: 'pear', need: ferry, kiln: 'wood',
      intro: [['inez', 'Pear, from my yard. The tree is older than I am. Not by much.', 1]],
      good: 'Warm in both hands. Thank you.', ok: 'A good bowl.', no: 'Not quite, dear.' },
    { id: 'gf3', who: 'ruthie', name: 'A dish for Gerald, again', t: bowl(34, 120, 0.68, [4, 8]), wood: 'apple', need: ferry, kiln: 'wood',
      intro: [['ruthie', 'Apple from my grandpa’s tree. Gerald is bigger now. Not much. A little.', 0]],
      good: 'Gerald likes this one better. Sorry, old one.', ok: 'He climbed in!', no: 'He won’t go in.' },
    { id: 'gf4', who: 'lew', name: 'A crock in Ferry Ash', clay: 'grog', t: crock(140, 150), wood: 'pallet', need: ferry, kiln: 'wood',
      intro: [['lew', 'Pallets from the brickworks. Same as ’88. Some things you keep doing.', 0]],
      good: 'Heavy as a brick. Thank you.', ok: 'Holds nails.', no: 'Too light, friend.' },
    { id: 'gf5', who: 'mags', name: 'A vase in Ferry Ash', t: vase(180, 120, 62, 70), wood: 'cherry', need: ferry, kiln: 'wood',
      intro: [['mags', 'The cherry on Mill Street came down in the storm. It took a bit of my roof. This is the rest of it.', 0]],
      good: 'That tree’s still blooming, sort of.', ok: 'Lovely.', no: 'Not quite, honey.' },
    { id: 'gf6', who: 'delgados', name: 'Two cups in Ferry Ash', t: cyl(92, 80, 6), n: 2, wood: 'willow', need: ferry, kiln: 'wood',
      intro: [['delgados', 'Willow from the wedding arch. And one more cup next year, if you don’t mind. A small one.', 1]],
      good: 'They match. We match. It’s a lot.', ok: 'Pretty cups!', no: 'They don’t match.' },
    { id: 'gf7', who: 'sunil', name: 'A bottle in Ferry Ash', t: bottle(200, 104, 32), wood: 'maple', need: ferry, kiln: 'wood',
      intro: [['sunil', 'Maple, from the courthouse lawn. It came down last spring. The town council let me have it. I asked very politely.', 0]],
      good: 'For the collection. With a card that says your name.', ok: 'A fine piece.', no: 'Not for the case.' },
    { id: 'gf8', who: 'hollis', name: 'A cup in Ferry Ash', clay: 'grog', t: cyl(92, 80, 4), wood: 'hickory', need: ferry, kiln: 'wood',
      intro: [['hollis', 'Hickory. Last of what she marked.', 0], ['hollis', 'Write something under it.', 0]],
      good: 'Good.', ok: 'Fine.', no: 'Again.' },
    { id: 'gf9', who: 'coral', name: 'A jar in Ferry Ash', t: jar(170, 150, 0.47, 92), wood: 'sticks', need: ferry, kiln: 'wood',
      intro: [['coral', 'Sticks. From the landing. I picked them up myself, in my good shoes. Not a word.', 0]],
      good: 'Mine. Finally.', ok: 'It’s nice. It’s mine.', no: 'Not this one.' },
    { id: 'gf10', who: 'you', name: 'The great jar', clay: 'grog', t: jar(360, 230, 0.46, 130), join: 0.5, wood: ['oak', 'pear', 'apple', 'pallet', 'cherry', 'willow', 'maple', 'hickory', 'sticks'], need: ferry, kiln: 'wood', mark: 'm10',
      intro: [['you', 'One more, for the workshop. In two parts, the biggest the kiln will take, with everybody’s ash.'], ['you', 'Under the foot I will write the year, and “everybody’s.”']],
      good: 'It came out whole.', ok: 'It came out.', no: 'Not yet. Again.' }
  ]);

  const Story = { people, seasons, recipe, marks, daily, endings, orders };
  if (typeof module === 'object' && module.exports) module.exports = Story;
  else window.__kilnStory = Story;
})();
