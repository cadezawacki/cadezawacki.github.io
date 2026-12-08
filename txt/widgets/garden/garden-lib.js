/* Plants & Garden — the built-in plant library (loaded on demand).
 *
 * Original data written for this widget: general, conservative guidance for
 * common houseplants and garden plants, rounded to friendly numbers. It is not
 * copied from any source. Pet toxicity is flagged on the cautious side: when a
 * plant is commonly reported as harmful to cats or dogs, it is marked toxic.
 *
 * Fields (temperatures °C, lengths cm, weeks relative to frost dates):
 *   id, n (name), sci (botanical name), cat, ty (life-cycle type), ic (emoji),
 *   light, water, hum, t: [low, high] comfortable range, soil (SOIL key),
 *   germ (days to germinate), dtm (days to maturity / bloom; 0 = n/a),
 *   df: 'sow' | 'tp' (dtm counted from sowing or from transplanting),
 *   sp (spacing), fr ('tender' | 'half' | 'hardy'), pet (1 = toxic to pets),
 *   how ('indoor' | 'direct' | 'plant'), si: [a, b] start indoors a→b weeks
 *   before the last spring frost, ds / tp: [a, b] direct sow / plant out from a
 *   to b weeks after it (negative = before), fs: [a, b] sow or plant a→b weeks
 *   before the first fall frost (negative = after), care: base intervals in
 *   days { w water, f fertilize, m mist, r repot, p prune, o rotate, x pest
 *   check, s sow again }, sk (stages to skip), sd (stage lengths), goal (stage
 *   the days to maturity lead to), tip.
 */
(function () {
  'use strict';

  var SOIL = {
    aroid: 'Chunky, airy mix (potting mix with bark and perlite)',
    pot: 'General potting mix with extra perlite',
    cactus: 'Gritty cactus and succulent mix',
    orchid: 'Coarse bark-based orchid mix',
    moist: 'Moisture-holding potting mix rich in organic matter',
    rich: 'Rich, well-drained garden soil with compost',
    loose: 'Loose, stone-free soil so roots grow straight',
    lean: 'Lean, fast-draining soil; no rich compost',
    acid: 'Acidic, organic-rich soil (pH about 4.5–5.5)',
    none: 'No soil — grows on air and water',
  };

  var L = [];
  var NO_FRUIT = ['budding', 'flowering', 'fruiting'];
  var FLOWER_ONLY = ['fruiting', 'harvest'];

  // Houseplants: indoors, settle then grow / rest.
  function H(id, n, sci, ic, light, water, hum, t, soil, pet, care, tip) {
    L.push({ id: id, n: n, sci: sci, cat: 'house', ty: 'house', ic: ic, light: light, water: water, hum: hum, t: t, soil: soil,
      germ: 0, dtm: 0, df: 'tp', sp: 30, fr: 'tender', pet: pet, how: 'plant', ind: 1, care: care, sk: [], sd: {}, goal: '', tip: tip });
  }
  // Garden plants: defaults filled in, every field explicit in the result.
  function G(id, n, sci, ic, cat, ty, o) {
    var e = { id: id, n: n, sci: sci, cat: cat, ty: ty, ic: ic, light: 'sun', water: 'even', hum: 'avg', t: [10, 30], soil: 'rich',
      germ: 0, dtm: 0, df: 'sow', sp: 30, fr: 'tender', pet: 0, how: '', ind: 0, care: { w: 3, x: 7 }, sk: [], sd: {}, goal: '', tip: '' };
    for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) e[k] = o[k];
    if (!e.how) e.how = e.si && !e.ds ? 'indoor' : e.ds ? 'direct' : 'plant';
    ['si', 'ds', 'tp', 'fs'].forEach(function (k2) { if (!e[k2]) e[k2] = null; });
    L.push(e);
  }

  // ---- houseplants ------------------------------------------------------------------
  H('monstera', 'Monstera', 'Monstera deliciosa', '🌿', 'bri', 'top', 'high', [18, 30], 'aroid', 1,
    { w: 7, f: 30, r: 730, o: 30, x: 14 }, 'Give it a moss pole to climb; leaves split more as the plant matures.');
  H('pothos', 'Pothos', 'Epipremnum aureum', '🌿', 'med', 'top', 'avg', [15, 30], 'pot', 1,
    { w: 7, f: 30, r: 730, p: 90, o: 30, x: 14 }, 'Trim leggy vines to keep it full; cuttings root easily in water.');
  H('philodendron', 'Heartleaf philodendron', 'Philodendron hederaceum', '🌿', 'med', 'top', 'avg', [15, 29], 'pot', 1,
    { w: 7, f: 30, r: 730, p: 90, o: 30, x: 14 }, 'Tolerates lower light than most; pale, small new leaves mean it wants more.');
  H('snakeplant', 'Snake plant', 'Dracaena trifasciata', '🪴', 'low', 'dry', 'low', [13, 30], 'cactus', 1,
    { w: 14, f: 60, r: 1095, o: 60, x: 30 }, 'Overwatering is the main risk; water sparingly, especially in winter.');
  H('zzplant', 'ZZ plant', 'Zamioculcas zamiifolia', '🪴', 'low', 'dry', 'low', [15, 29], 'pot', 1,
    { w: 14, f: 60, r: 1095, o: 60, x: 30 }, 'Stores water in its thick stems; let the pot dry out between waterings.');
  H('spiderplant', 'Spider plant', 'Chlorophytum comosum', '🌿', 'med', 'top', 'avg', [13, 27], 'pot', 0,
    { w: 7, f: 30, r: 365, o: 30, x: 14 }, 'Brown tips often come from mineral-heavy tap water; rain or filtered water helps.');
  H('peacelily', 'Peace lily', 'Spathiphyllum wallisii', '🤍', 'low', 'even', 'high', [16, 29], 'moist', 1,
    { w: 5, f: 45, r: 730, o: 30, x: 14 }, 'Droops when thirsty and perks up after a drink, but don’t make a habit of it.');
  H('fiddleleaf', 'Fiddle-leaf fig', 'Ficus lyrata', '🌳', 'bri', 'top', 'avg', [16, 29], 'pot', 1,
    { w: 7, f: 30, r: 730, p: 180, o: 14, x: 14 }, 'Dislikes moves and cold drafts; turn it a little at a time for even growth.');
  H('rubberplant', 'Rubber plant', 'Ficus elastica', '🌳', 'bri', 'top', 'avg', [15, 29], 'pot', 1,
    { w: 10, f: 30, r: 730, p: 180, o: 30, x: 14 }, 'Wipe the big leaves now and then so they can catch the light.');
  H('aglaonema', 'Chinese evergreen', 'Aglaonema commutatum', '🌿', 'low', 'top', 'avg', [16, 29], 'pot', 1,
    { w: 10, f: 45, r: 730, o: 30, x: 14 }, 'Keep it away from cold windows; it sulks below about 15°C (60°F).');
  H('dracaena', 'Corn plant', 'Dracaena fragrans', '🌴', 'med', 'top', 'avg', [16, 29], 'pot', 1,
    { w: 10, f: 45, r: 730, o: 30, x: 14 }, 'Sensitive to fluoride in tap water, which browns the leaf tips.');
  H('parlorpalm', 'Parlor palm', 'Chamaedorea elegans', '🌴', 'low', 'top', 'avg', [16, 29], 'pot', 0,
    { w: 7, f: 45, r: 1095, o: 30, x: 14 }, 'A slow, forgiving palm for lower light; watch for spider mites in dry air.');
  H('bostonfern', 'Boston fern', 'Nephrolepis exaltata', '🌿', 'med', 'even', 'high', [16, 26], 'moist', 0,
    { w: 3, f: 30, m: 3, r: 365, o: 30, x: 14 }, 'Needs humidity: group it with other plants or set it on a pebble tray.');
  H('calathea', 'Calathea', 'Goeppertia spp.', '🍃', 'med', 'even', 'high', [18, 27], 'moist', 0,
    { w: 5, f: 30, m: 3, r: 730, o: 30, x: 7 }, 'Sensitive to hard water and dry air; crisp leaf edges say one of them is off.');
  H('maranta', 'Prayer plant', 'Maranta leuconeura', '🍃', 'med', 'even', 'high', [18, 27], 'moist', 0,
    { w: 5, f: 30, m: 4, r: 730, o: 30, x: 14 }, 'Folds its leaves up at night; bright light fades the pattern.');
  H('jade', 'Jade plant', 'Crassula ovata', '🪴', 'sun', 'dry', 'low', [10, 29], 'cactus', 1,
    { w: 14, f: 60, r: 1095, o: 30, x: 30 }, 'Give it your sunniest window and let the soil dry completely between drinks.');
  H('aloe', 'Aloe vera', 'Aloe vera', '🪴', 'sun', 'dry', 'low', [10, 29], 'cactus', 1,
    { w: 14, f: 90, r: 730, o: 30, x: 30 }, 'Water deeply but rarely; a terracotta pot helps the soil dry out.');
  H('echeveria', 'Echeveria', 'Echeveria spp.', '🪴', 'sun', 'dry', 'low', [10, 29], 'cactus', 0,
    { w: 14, f: 60, r: 730, o: 14, x: 30 }, 'Stretching toward the window means it needs more direct light.');
  H('xmascactus', 'Holiday cactus', 'Schlumbergera spp.', '🌺', 'bri', 'top', 'avg', [13, 27], 'pot', 0,
    { w: 7, f: 30, r: 1095, x: 30 }, 'Cool nights and long dark evenings in autumn set buds; don’t move it once budded.');
  H('orchid', 'Moth orchid', 'Phalaenopsis spp.', '🌸', 'bri', 'top', 'high', [18, 29], 'orchid', 0,
    { w: 7, f: 14, r: 730, x: 14 }, 'Water when the roots turn silvery, and never leave it standing in water.');
  H('anthurium', 'Anthurium', 'Anthurium andraeanum', '🌺', 'bri', 'top', 'high', [18, 29], 'aroid', 1,
    { w: 7, f: 30, r: 730, o: 30, x: 14 }, 'Flowers best in bright, indirect light with warm, humid air.');
  H('stringofpearls', 'String of pearls', 'Curio rowleyanus', '🟢', 'bri', 'dry', 'low', [13, 27], 'cactus', 1,
    { w: 14, f: 60, r: 730, o: 30, x: 30 }, 'Shriveled pearls mean thirst; mushy ones mean too much water.');
  H('hoya', 'Wax plant', 'Hoya carnosa', '🌸', 'bri', 'dry', 'avg', [15, 29], 'aroid', 0,
    { w: 10, f: 30, r: 1095, x: 14 }, 'Blooms from old spurs — don’t cut off the leafless flower stalks.');
  H('peperomia', 'Baby rubber plant', 'Peperomia obtusifolia', '🌿', 'med', 'top', 'avg', [16, 27], 'pot', 0,
    { w: 10, f: 45, r: 1095, o: 30, x: 14 }, 'Thick leaves store water; it prefers being a little dry to soggy.');
  H('pilea', 'Chinese money plant', 'Pilea peperomioides', '🪙', 'bri', 'top', 'avg', [13, 27], 'pot', 0,
    { w: 7, f: 30, r: 365, o: 7, x: 14 }, 'Leans hard toward light: a weekly quarter turn keeps it upright.');
  H('birdofparadise', 'Bird of paradise', 'Strelitzia reginae', '🦜', 'sun', 'top', 'avg', [16, 29], 'pot', 1,
    { w: 7, f: 21, r: 730, o: 30, x: 14 }, 'Split leaves are natural; it needs lots of light to flower indoors.');
  H('englishivy', 'English ivy', 'Hedera helix', '🍃', 'med', 'top', 'avg', [10, 24], 'pot', 1,
    { w: 7, f: 30, m: 7, r: 730, p: 90, o: 30, x: 7 }, 'Prefers cool rooms; check leaf undersides for spider mites.');
  H('castiron', 'Cast-iron plant', 'Aspidistra elatior', '🌿', 'low', 'top', 'low', [7, 29], 'pot', 0,
    { w: 14, f: 60, r: 1095, o: 60, x: 30 }, 'Nearly indestructible in dim corners; it grows slowly, so feed lightly.');
  H('africanviolet', 'African violet', 'Streptocarpus ionanthus', '💜', 'bri', 'even', 'avg', [18, 27], 'moist', 0,
    { w: 5, f: 21, r: 365, o: 7, x: 14 }, 'Water from below with room-temperature water; cold water spots the leaves.');
  H('rexbegonia', 'Rex begonia', 'Begonia rex-cultorum', '🍁', 'med', 'top', 'high', [16, 27], 'pot', 1,
    { w: 7, f: 30, r: 365, o: 30, x: 14 }, 'Keep water off the leaves and give it humid air without soggy soil.');
  H('croton', 'Croton', 'Codiaeum variegatum', '🍂', 'sun', 'top', 'high', [16, 29], 'pot', 1,
    { w: 5, f: 30, m: 5, r: 730, o: 14, x: 14 }, 'Colors stay bright only in strong light; drops leaves when moved or chilled.');
  H('moneytree', 'Money tree', 'Pachira aquatica', '🌳', 'bri', 'top', 'avg', [16, 29], 'pot', 0,
    { w: 10, f: 30, r: 730, o: 14, x: 14 }, 'Water thoroughly, then let the top few centimeters dry before the next drink.');
  H('syngonium', 'Arrowhead plant', 'Syngonium podophyllum', '🌿', 'med', 'top', 'avg', [16, 29], 'pot', 1,
    { w: 7, f: 30, r: 730, p: 90, o: 30, x: 14 }, 'Pinch climbing stems to keep the compact arrowhead shape.');
  H('airplant', 'Air plant', 'Tillandsia spp.', '🌬️', 'bri', 'dry', 'high', [13, 29], 'none', 0,
    { w: 7, f: 30, m: 3, x: 30 }, 'Soak 20–30 minutes about weekly, then shake out and let it dry upside down.');
  H('ponytail', 'Ponytail palm', 'Beaucarnea recurvata', '🌴', 'sun', 'dry', 'low', [10, 29], 'cactus', 0,
    { w: 21, f: 60, r: 1095, o: 30, x: 30 }, 'The swollen base stores water — water rarely, especially in winter.');
  H('haworthia', 'Zebra haworthia', 'Haworthiopsis attenuata', '🦓', 'bri', 'dry', 'low', [10, 29], 'cactus', 0,
    { w: 14, f: 60, r: 1095, o: 30, x: 30 }, 'Happy on a bright windowsill out of harsh midday sun.');

  // ---- vegetables -----------------------------------------------------------------------
  G('tomato', 'Tomato', 'Solanum lycopersicum', '🍅', 'veg', 'annual', { t: [16, 30], germ: 7, dtm: 75, df: 'tp', sp: 60, pet: 1,
    si: [8, 6], tp: [1, 3], care: { w: 3, f: 14, p: 7, x: 7 }, sd: { harvest: 56 },
    tip: 'Stake or cage at planting; steady watering helps prevent blossom-end rot.' });
  G('cherrytomato', 'Cherry tomato', 'Solanum lycopersicum var. cerasiforme', '🍅', 'veg', 'annual', { t: [16, 30], germ: 7, dtm: 60, df: 'tp', sp: 60, pet: 1,
    si: [8, 6], tp: [1, 3], care: { w: 3, f: 14, p: 7, x: 7 }, sd: { harvest: 70 },
    tip: 'Very productive; pick every couple of days and split fruit becomes rare.' });
  G('pepper', 'Sweet pepper', 'Capsicum annuum', '🫑', 'veg', 'annual', { t: [18, 30], germ: 10, dtm: 75, df: 'tp', sp: 45, pet: 1,
    si: [10, 8], tp: [2, 4], care: { w: 3, f: 21, x: 7 }, sd: { harvest: 56 },
    tip: 'Wait for warm soil and nights above about 13°C (55°F) before planting out.' });
  G('hotpepper', 'Hot pepper', 'Capsicum annuum', '🌶️', 'veg', 'annual', { t: [18, 30], germ: 12, dtm: 80, df: 'tp', sp: 45, pet: 1,
    si: [10, 8], tp: [2, 4], care: { w: 3, f: 21, x: 7 }, sd: { harvest: 56 },
    tip: 'Slow to germinate; a warm spot speeds it up. Wear gloves when handling the hottest kinds.' });
  G('eggplant', 'Eggplant', 'Solanum melongena', '🍆', 'veg', 'annual', { t: [18, 32], germ: 10, dtm: 75, df: 'tp', sp: 60, pet: 1,
    si: [10, 8], tp: [2, 4], care: { w: 3, f: 21, x: 7 }, sd: { harvest: 42 },
    tip: 'Flea beetles love young plants; a light row cover helps until flowering.' });
  G('cucumber', 'Cucumber', 'Cucumis sativus', '🥒', 'veg', 'annual', { t: [18, 32], germ: 7, dtm: 55, sp: 45, how: 'direct',
    ds: [1, 4], si: [2, 1], tp: [2, 4], care: { w: 2, f: 21, x: 7, s: 28 }, sd: { harvest: 42 },
    tip: 'Pick often — fruit left on the vine slows new ones down.' });
  G('zucchini', 'Zucchini', 'Cucurbita pepo', '🥒', 'veg', 'annual', { t: [18, 32], germ: 7, dtm: 50, sp: 90, how: 'direct',
    ds: [1, 4], si: [2, 1], tp: [2, 4], care: { w: 3, f: 21, x: 7 }, sd: { harvest: 56 },
    tip: 'Harvest small, about 15–20 cm (6–8 in); one or two plants feed a household.' });
  G('wintersquash', 'Winter squash', 'Cucurbita maxima', '🎃', 'veg', 'annual', { t: [18, 32], germ: 7, dtm: 95, sp: 120, how: 'direct',
    ds: [2, 4], si: [2, 1], tp: [2, 4], care: { w: 4, f: 21, x: 7 }, sd: { harvest: 21 },
    tip: 'Leave on the vine until the rind resists a fingernail, then cure somewhere warm.' });
  G('pumpkin', 'Pumpkin', 'Cucurbita pepo', '🎃', 'veg', 'annual', { t: [18, 32], germ: 7, dtm: 105, sp: 150, how: 'direct',
    ds: [2, 4], si: [2, 1], tp: [2, 4], care: { w: 4, f: 21, x: 7 }, sd: { harvest: 21 },
    tip: 'Needs room to sprawl; set ripening fruit on a board to keep it off wet soil.' });
  G('melon', 'Cantaloupe', 'Cucumis melo', '🍈', 'veg', 'annual', { t: [20, 32], germ: 7, dtm: 85, sp: 90, how: 'direct',
    ds: [2, 4], si: [2, 1], tp: [2, 4], care: { w: 3, f: 21, x: 7 }, sd: { harvest: 21 },
    tip: 'Ripe when the stem slips off with a light push and the end smells sweet.' });
  G('watermelon', 'Watermelon', 'Citrullus lanatus', '🍉', 'veg', 'annual', { t: [20, 35], germ: 8, dtm: 85, sp: 120, how: 'direct',
    ds: [2, 4], si: [2, 1], tp: [2, 4], care: { w: 3, f: 21, x: 7 }, sd: { harvest: 21 },
    tip: 'Ready when the curly tendril by the fruit dries and the ground spot turns creamy yellow.' });
  G('bushbean', 'Bush bean', 'Phaseolus vulgaris', '🫘', 'veg', 'annual', { t: [16, 30], germ: 8, dtm: 55, sp: 10,
    ds: [1, 8], care: { w: 3, x: 7, s: 14 }, sd: { harvest: 21 },
    tip: 'Sow a short row every two to three weeks for a steady supply; beans rarely need feeding.' });
  G('polebean', 'Pole bean', 'Phaseolus vulgaris', '🫘', 'veg', 'annual', { t: [16, 30], germ: 8, dtm: 65, sp: 15,
    ds: [1, 6], care: { w: 3, x: 7 }, sd: { harvest: 42 },
    tip: 'Put the trellis up before sowing; keep picking and it keeps producing.' });
  G('pea', 'Garden pea', 'Pisum sativum', '🌱', 'veg', 'annual', { t: [7, 24], germ: 10, dtm: 60, sp: 5, fr: 'hardy',
    ds: [-6, -2], fs: [10, 8], care: { w: 3, x: 7 }, sd: { harvest: 21 },
    tip: 'Sow as soon as the soil can be worked; peas stall in summer heat.' });
  G('corn', 'Sweet corn', 'Zea mays', '🌽', 'veg', 'annual', { t: [16, 32], germ: 7, dtm: 80, sp: 25,
    ds: [1, 3], care: { w: 3, f: 21, x: 7, s: 14 }, sd: { harvest: 14 },
    tip: 'Plant a block of short rows rather than one long row so the wind can pollinate it.' });
  G('lettuce', 'Lettuce', 'Lactuca sativa', '🥬', 'veg', 'annual', { light: 'part', t: [7, 24], germ: 7, dtm: 50, sp: 25, fr: 'half', how: 'direct',
    ds: [-4, -1], si: [6, 4], tp: [-3, 0], fs: [8, 6], care: { w: 2, f: 21, x: 7, s: 14 }, sk: NO_FRUIT, sd: { harvest: 28 },
    tip: 'Bolts in heat: give it afternoon shade in summer and sow small batches often.' });
  G('spinach', 'Spinach', 'Spinacia oleracea', '🥬', 'veg', 'annual', { light: 'part', t: [5, 21], germ: 8, dtm: 45, sp: 10, fr: 'hardy',
    ds: [-6, -3], fs: [8, 6], care: { w: 3, x: 7, s: 14 }, sk: NO_FRUIT, sd: { harvest: 21 },
    tip: 'A cool-weather crop; long days and heat make it flower and turn bitter.' });
  G('kale', 'Kale', 'Brassica oleracea var. sabellica', '🥬', 'veg', 'annual', { t: [5, 24], germ: 7, dtm: 55, df: 'tp', sp: 45, fr: 'hardy', how: 'indoor',
    si: [8, 6], tp: [-4, -2], ds: [-4, -2], fs: [12, 10], care: { w: 3, f: 21, x: 7 }, sk: NO_FRUIT, sd: { harvest: 90 },
    tip: 'Pick the lower leaves and let the center keep growing; a light frost sweetens it.' });
  G('chard', 'Swiss chard', 'Beta vulgaris subsp. vulgaris', '🥬', 'veg', 'annual', { light: 'part', t: [7, 27], germ: 7, dtm: 55, sp: 25, fr: 'half', how: 'direct',
    ds: [-2, 2], si: [6, 4], tp: [-1, 2], care: { w: 3, f: 30, x: 7 }, sk: NO_FRUIT, sd: { harvest: 90 },
    tip: 'Cut outer stalks near the base; it keeps producing for months.' });
  G('cabbage', 'Cabbage', 'Brassica oleracea var. capitata', '🥬', 'veg', 'annual', { t: [7, 24], germ: 7, dtm: 70, df: 'tp', sp: 45, fr: 'hardy',
    si: [8, 6], tp: [-4, -2], care: { w: 3, f: 21, x: 7 }, sk: NO_FRUIT, sd: { harvest: 21 },
    tip: 'Even watering prevents split heads; net against cabbage white caterpillars.' });
  G('broccoli', 'Broccoli', 'Brassica oleracea var. italica', '🥦', 'veg', 'annual', { t: [7, 24], germ: 7, dtm: 60, df: 'tp', sp: 45, fr: 'hardy',
    si: [8, 6], tp: [-3, -1], care: { w: 3, f: 21, x: 7 }, sk: NO_FRUIT, sd: { harvest: 21 },
    tip: 'Cut the main head while the buds are tight; side shoots follow for weeks.' });
  G('cauliflower', 'Cauliflower', 'Brassica oleracea var. botrytis', '🥦', 'veg', 'annual', { t: [7, 24], germ: 7, dtm: 70, df: 'tp', sp: 50, fr: 'half',
    si: [8, 6], tp: [-2, 0], care: { w: 3, f: 21, x: 7 }, sk: NO_FRUIT, sd: { harvest: 14 },
    tip: 'Fussier than broccoli: steady water and no check in growth, or the heads stay small.' });
  G('brussels', 'Brussels sprouts', 'Brassica oleracea var. gemmifera', '🥬', 'veg', 'annual', { t: [5, 24], germ: 7, dtm: 100, df: 'tp', sp: 60, fr: 'hardy',
    si: [8, 6], tp: [-2, 0], care: { w: 3, f: 21, x: 7 }, sk: NO_FRUIT, sd: { harvest: 42 },
    tip: 'Pick sprouts from the bottom up; they taste best after a frost or two.' });
  G('carrot', 'Carrot', 'Daucus carota subsp. sativus', '🥕', 'veg', 'annual', { t: [7, 24], germ: 14, dtm: 70, sp: 5, fr: 'hardy', soil: 'loose',
    ds: [-3, 2], fs: [12, 10], care: { w: 3, x: 14, s: 21 }, sk: NO_FRUIT, sd: { harvest: 28 },
    tip: 'Keep the seedbed moist until the slow seeds come up, then thin to finger-width spacing.' });
  G('beet', 'Beet', 'Beta vulgaris', '🟣', 'veg', 'annual', { t: [7, 24], germ: 8, dtm: 55, sp: 10, fr: 'half', soil: 'loose',
    ds: [-3, 2], fs: [10, 8], care: { w: 3, x: 14, s: 21 }, sk: NO_FRUIT, sd: { harvest: 28 },
    tip: 'Each “seed” is a cluster, so thin the seedlings — and eat the thinnings as greens.' });
  G('radish', 'Radish', 'Raphanus sativus', '🔴', 'veg', 'annual', { t: [5, 24], germ: 5, dtm: 28, sp: 5, fr: 'hardy', soil: 'loose',
    ds: [-5, -1], fs: [6, 4], care: { w: 2, x: 7, s: 10 }, sk: NO_FRUIT, sd: { harvest: 10 },
    tip: 'Fast and forgiving; sow a short row every week or two while the weather is cool.' });
  G('onion', 'Onion (sets)', 'Allium cepa', '🧅', 'veg', 'annual', { water: 'top', t: [7, 27], dtm: 100, df: 'tp', sp: 10, fr: 'hardy', pet: 1,
    tp: [-4, -2], care: { w: 4, f: 21, x: 14 }, sk: NO_FRUIT, sd: { harvest: 21 },
    tip: 'Stop watering when the tops fall over, then cure the bulbs somewhere dry and airy.' });
  G('garlic', 'Garlic', 'Allium sativum', '🧄', 'veg', 'annual', { water: 'top', t: [0, 27], dtm: 240, df: 'tp', sp: 15, fr: 'hardy', pet: 1, how: 'plant',
    fs: [2, -4], care: { w: 7, f: 30, x: 14 }, sk: NO_FRUIT, sd: { harvest: 14 },
    tip: 'Plant cloves in autumn, pointy end up; harvest when about half the leaves have browned.' });
  G('potato', 'Potato', 'Solanum tuberosum', '🥔', 'veg', 'annual', { t: [10, 27], dtm: 90, df: 'tp', sp: 30, fr: 'half', pet: 1, soil: 'loose',
    tp: [-2, 1], care: { w: 4, f: 30, x: 7 }, sk: ['fruiting'], sd: { harvest: 21 },
    tip: 'Hill soil over the stems as they grow so the tubers stay covered and never turn green.' });
  G('leek', 'Leek', 'Allium porrum', '🧅', 'veg', 'annual', { t: [5, 24], germ: 10, dtm: 110, df: 'tp', sp: 15, fr: 'hardy', pet: 1,
    si: [12, 10], tp: [-2, 0], care: { w: 4, f: 30, x: 14 }, sk: NO_FRUIT, sd: { harvest: 60 },
    tip: 'Plant deep or hill up the stems for a long white shank.' });
  G('okra', 'Okra', 'Abelmoschus esculentus', '🌱', 'veg', 'annual', { t: [21, 35], germ: 10, dtm: 60, sp: 30, how: 'direct',
    ds: [2, 4], si: [2, 1], tp: [3, 5], care: { w: 3, f: 21, x: 7 }, sd: { harvest: 42 },
    tip: 'Needs real heat; pick the pods young, every day or two.' });
  G('arugula', 'Arugula', 'Eruca vesicaria', '🥬', 'veg', 'annual', { light: 'part', t: [5, 24], germ: 6, dtm: 40, sp: 10, fr: 'hardy',
    ds: [-4, 0], fs: [6, 4], care: { w: 2, x: 7, s: 14 }, sk: NO_FRUIT, sd: { harvest: 21 },
    tip: 'Turns peppery and bolts in heat; best in spring and autumn.' });
  G('bokchoy', 'Bok choy', 'Brassica rapa subsp. chinensis', '🥬', 'veg', 'annual', { light: 'part', t: [7, 24], germ: 6, dtm: 45, sp: 20, fr: 'hardy',
    ds: [-4, -2], fs: [8, 6], care: { w: 2, f: 21, x: 7, s: 21 }, sk: NO_FRUIT, sd: { harvest: 14 },
    tip: 'Quick to bolt when days lengthen; harvest whole heads young.' });
  G('asparagus', 'Asparagus', 'Asparagus officinalis', '🌱', 'veg', 'perennial', { t: [10, 29], sp: 45, fr: 'hardy', pet: 1,
    tp: [-4, -2], care: { w: 7, f: 60, x: 14 }, sk: NO_FRUIT,
    tip: 'Plant crowns and be patient: harvest lightly in year two, fully from year three.' });
  G('rhubarb', 'Rhubarb', 'Rheum rhabarbarum', '🌱', 'veg', 'perennial', { t: [5, 24], sp: 90, fr: 'hardy', pet: 1,
    tp: [-4, -2], care: { w: 7, f: 60, x: 14 }, sk: NO_FRUIT,
    tip: 'Only the stalks are edible — the leaves are poisonous. Pull stalks rather than cutting.' });
  G('sweetpotato', 'Sweet potato', 'Ipomoea batatas', '🍠', 'veg', 'annual', { water: 'top', t: [21, 35], dtm: 100, df: 'tp', sp: 30, soil: 'loose',
    tp: [2, 4], care: { w: 4, x: 14 }, sk: NO_FRUIT, sd: { harvest: 14 },
    tip: 'Plant slips into warm soil; dig before the first frost and cure somewhere warm.' });

  // ---- herbs ------------------------------------------------------------------------------
  G('basil', 'Basil', 'Ocimum basilicum', '🌿', 'herb', 'annual', { t: [18, 32], germ: 7, dtm: 60, sp: 25, how: 'indoor',
    si: [6, 4], tp: [1, 3], ds: [1, 3], care: { w: 2, f: 30, p: 14, x: 7 }, sk: NO_FRUIT, sd: { harvest: 90 },
    tip: 'Pinch off flower spikes and harvest from the top to keep it bushy.' });
  G('parsley', 'Parsley', 'Petroselinum crispum', '🌿', 'herb', 'biennial', { light: 'part', t: [7, 27], germ: 21, dtm: 75, sp: 20, fr: 'hardy', pet: 1, how: 'indoor',
    si: [10, 8], tp: [-2, 0], ds: [-3, -1], care: { w: 3, f: 30, x: 14 }, goal: 'vegetative',
    tip: 'Slow to germinate — soak seeds overnight. It flowers and sets seed in its second year.' });
  G('cilantro', 'Cilantro', 'Coriandrum sativum', '🌿', 'herb', 'annual', { light: 'part', t: [7, 24], germ: 10, dtm: 50, sp: 15, fr: 'half',
    ds: [-2, 2], fs: [8, 6], care: { w: 3, x: 14, s: 21 }, sk: NO_FRUIT, sd: { harvest: 28 },
    tip: 'Bolts quickly in warm weather; sow small amounts every few weeks.' });
  G('dill', 'Dill', 'Anethum graveolens', '🌿', 'herb', 'annual', { t: [10, 27], germ: 10, dtm: 45, sp: 30, fr: 'half',
    ds: [-1, 2], care: { w: 3, x: 14, s: 21 }, sk: NO_FRUIT, sd: { harvest: 42 },
    tip: 'Dislikes transplanting, so sow it where it will grow.' });
  G('chives', 'Chives', 'Allium schoenoprasum', '🌿', 'herb', 'perennial', { t: [5, 27], germ: 14, dtm: 75, sp: 20, fr: 'hardy', pet: 1, how: 'plant',
    si: [8, 6], tp: [-3, -1], care: { w: 4, f: 30, x: 14 }, sk: ['fruiting'],
    tip: 'Cut to a few centimeters above the soil and it regrows; divide clumps every few years.' });
  G('mint', 'Mint', 'Mentha spicata', '🌿', 'herb', 'perennial', { light: 'part', t: [5, 29], sp: 45, fr: 'hardy', pet: 1,
    tp: [-2, 1], care: { w: 3, f: 30, p: 30, x: 14 }, sk: ['fruiting'],
    tip: 'Spreads aggressively; grow it in a pot, even when the pot sits in the ground.' });
  G('rosemary', 'Rosemary', 'Salvia rosmarinus', '🌿', 'herb', 'woody', { water: 'dry', hum: 'low', t: [7, 30], sp: 60, fr: 'half', soil: 'lean',
    tp: [1, 3], care: { w: 7, f: 60, p: 90, x: 14 }, sk: ['fruiting'],
    tip: 'Let the soil dry between waterings; where winters are cold, grow it in a pot and bring it in.' });
  G('thyme', 'Thyme', 'Thymus vulgaris', '🌿', 'herb', 'perennial', { water: 'dry', hum: 'low', t: [5, 30], sp: 25, fr: 'hardy', soil: 'lean',
    tp: [-1, 2], care: { w: 7, f: 60, p: 90, x: 30 }, sk: ['fruiting'],
    tip: 'Loves sun and sharp drainage; trim after flowering to keep it from going woody.' });
  G('oregano', 'Oregano', 'Origanum vulgare', '🌿', 'herb', 'perennial', { water: 'dry', hum: 'low', t: [5, 30], sp: 30, fr: 'hardy', pet: 1, soil: 'lean',
    tp: [0, 2], care: { w: 7, f: 60, p: 60, x: 30 }, sk: ['fruiting'],
    tip: 'Flavor is strongest just before it flowers; cut back by a third in midsummer.' });
  G('sage', 'Sage', 'Salvia officinalis', '🌿', 'herb', 'perennial', { water: 'dry', hum: 'low', t: [5, 30], sp: 45, fr: 'hardy', soil: 'lean',
    tp: [-1, 2], care: { w: 7, f: 60, p: 90, x: 30 }, sk: ['fruiting'],
    tip: 'Prune in spring to keep it compact; replace woody plants every few years.' });
  G('lavender', 'Lavender', 'Lavandula angustifolia', '🌸', 'herb', 'woody', { water: 'dry', hum: 'low', t: [0, 30], sp: 60, fr: 'hardy', pet: 1, soil: 'lean',
    tp: [0, 3], care: { w: 10, p: 180, x: 30 }, sk: ['fruiting'],
    tip: 'Thrives on neglect in lean, fast-draining soil; trim after flowering but not into old wood.' });
  G('lemonbalm', 'Lemon balm', 'Melissa officinalis', '🌿', 'herb', 'perennial', { light: 'part', t: [5, 29], sp: 45, fr: 'hardy', pet: 1,
    tp: [-1, 2], care: { w: 4, f: 30, p: 60, x: 14 }, sk: ['fruiting'],
    tip: 'Self-seeds freely; cut it back before it flowers to keep it in check.' });
  G('chamomile', 'Chamomile', 'Matricaria chamomilla', '🌼', 'herb', 'annual', { water: 'top', t: [7, 27], germ: 10, dtm: 60, sp: 20, fr: 'hardy', pet: 1,
    ds: [-2, 1], care: { w: 4, x: 14 }, sk: FLOWER_ONLY, sd: { flowering: 56 }, goal: 'flowering',
    tip: 'Sow on the surface — the seeds need light to germinate. Pick flowers when fully open.' });

  // ---- flowers ------------------------------------------------------------------------------
  G('marigold', 'Marigold', 'Tagetes patula', '🌼', 'flower', 'annual', { water: 'top', germ: 6, dtm: 50, sp: 25, pet: 1, how: 'indoor',
    si: [6, 4], tp: [0, 2], ds: [1, 3], care: { w: 3, f: 30, p: 7, x: 14 }, sk: FLOWER_ONLY, sd: { flowering: 100 }, goal: 'flowering',
    tip: 'Deadhead spent blooms and it flowers until frost.' });
  G('zinnia', 'Zinnia', 'Zinnia elegans', '🌺', 'flower', 'annual', { water: 'top', t: [16, 32], germ: 6, dtm: 60, sp: 30,
    ds: [1, 3], si: [5, 4], tp: [1, 2], care: { w: 3, f: 30, p: 7, x: 7 }, sk: FLOWER_ONLY, sd: { flowering: 90 }, goal: 'flowering',
    tip: 'Cut-and-come-again: cutting stems for vases brings more flowers. Good airflow limits mildew.' });
  G('sunflower', 'Sunflower', 'Helianthus annuus', '🌻', 'flower', 'annual', { water: 'top', t: [16, 32], germ: 8, dtm: 75, sp: 45,
    ds: [0, 3], care: { w: 3, f: 30, x: 14, s: 14 }, sk: FLOWER_ONLY, sd: { flowering: 21 }, goal: 'flowering',
    tip: 'Sow where they will grow; tall kinds may need a stake in windy spots.' });
  G('cosmos', 'Cosmos', 'Cosmos bipinnatus', '🌸', 'flower', 'annual', { water: 'top', germ: 7, dtm: 60, sp: 30, soil: 'lean',
    ds: [1, 3], si: [5, 4], tp: [1, 2], care: { w: 5, p: 7, x: 14 }, sk: FLOWER_ONLY, sd: { flowering: 90 }, goal: 'flowering',
    tip: 'Prefers poor soil — rich soil gives leaves instead of flowers.' });
  G('nasturtium', 'Nasturtium', 'Tropaeolum majus', '🌼', 'flower', 'annual', { water: 'top', germ: 10, dtm: 50, sp: 25, soil: 'lean',
    ds: [1, 3], care: { w: 4, x: 7 }, sk: FLOWER_ONLY, sd: { flowering: 90 }, goal: 'flowering',
    tip: 'Edible flowers and leaves; aphids often find it first, which can spare nearby crops.' });
  G('petunia', 'Petunia', 'Petunia × atkinsiana', '🌸', 'flower', 'annual', { water: 'top', germ: 10, dtm: 80, sp: 25, how: 'plant',
    si: [10, 8], tp: [1, 2], care: { w: 2, f: 14, p: 7, x: 14 }, sk: FLOWER_ONLY, sd: { flowering: 120 }, goal: 'flowering',
    tip: 'Pots dry fast in summer; feed regularly and pinch back leggy stems.' });
  G('sweetpea', 'Sweet pea', 'Lathyrus odoratus', '🌸', 'flower', 'annual', { t: [7, 24], germ: 14, dtm: 75, sp: 15, fr: 'hardy', pet: 1,
    ds: [-6, -4], si: [8, 6], tp: [-4, -2], care: { w: 3, f: 21, x: 7 }, sk: FLOWER_ONLY, sd: { flowering: 56 }, goal: 'flowering',
    tip: 'Not edible — the seeds are toxic. Pick flowers often to keep them coming.' });
  G('snapdragon', 'Snapdragon', 'Antirrhinum majus', '🌸', 'flower', 'annual', { water: 'top', t: [7, 27], germ: 10, dtm: 90, sp: 25, fr: 'half',
    si: [10, 8], tp: [-2, 0], care: { w: 3, f: 30, p: 7, x: 14 }, sk: FLOWER_ONLY, sd: { flowering: 90 }, goal: 'flowering',
    tip: 'Pinch young plants once for bushier growth and more flower spikes.' });
  G('calendula', 'Calendula', 'Calendula officinalis', '🌼', 'flower', 'annual', { water: 'top', t: [7, 27], germ: 8, dtm: 50, sp: 30, fr: 'half',
    ds: [-2, 1], care: { w: 4, p: 7, x: 14 }, sk: FLOWER_ONLY, sd: { flowering: 90 }, goal: 'flowering',
    tip: 'Easy and cheerful; often self-seeds for next year.' });
  G('pansy', 'Pansy', 'Viola × wittrockiana', '🌸', 'flower', 'annual', { light: 'part', t: [5, 21], germ: 12, dtm: 90, sp: 20, fr: 'hardy',
    si: [12, 10], tp: [-4, -2], care: { w: 3, f: 21, p: 7, x: 14 }, sk: FLOWER_ONLY, sd: { flowering: 75 }, goal: 'flowering',
    tip: 'Loves cool weather and fades in summer heat; deadhead to prolong flowering.' });
  G('tulip', 'Tulip', 'Tulipa gesneriana', '🌷', 'flower', 'bulb', { water: 'top', t: [0, 24], sp: 12, fr: 'hardy', pet: 1,
    fs: [0, -6], care: { w: 14, x: 30 }, sd: { planted: 150 },
    tip: 'Plant in autumn about three times the bulb’s height deep; let the leaves yellow before removing them.' });
  G('daffodil', 'Daffodil', 'Narcissus pseudonarcissus', '🌼', 'flower', 'bulb', { water: 'top', t: [0, 24], sp: 15, fr: 'hardy', pet: 1,
    fs: [2, -4], care: { w: 14, x: 30 }, sd: { planted: 150 },
    tip: 'Plant in autumn; squirrels and deer leave them alone. Every part is toxic to pets.' });
  G('dahlia', 'Dahlia', 'Dahlia spp.', '🌺', 'flower', 'bulb', { t: [13, 29], dtm: 90, df: 'tp', sp: 45, pet: 1,
    tp: [1, 3], care: { w: 4, f: 21, p: 7, x: 7 }, sd: { planted: 14, flowering: 75 }, goal: 'flowering',
    tip: 'Plant tubers after the last frost; where winters are cold, lift and store them indoors.' });
  G('gladiolus', 'Gladiolus', 'Gladiolus spp.', '🌸', 'flower', 'bulb', { t: [13, 29], dtm: 80, df: 'tp', sp: 15, pet: 1,
    tp: [0, 4], care: { w: 5, f: 30, x: 14, s: 14 }, sd: { planted: 10, flowering: 14 }, goal: 'flowering',
    tip: 'Plant a few corms every two weeks for flowers all summer; stake the tall spikes.' });
  G('lily', 'Lily', 'Lilium spp.', '🌸', 'flower', 'bulb', { water: 'top', t: [5, 27], sp: 25, fr: 'hardy', pet: 1,
    tp: [-2, 1], care: { w: 7, f: 30, x: 14 }, sd: { planted: 21 },
    tip: 'Dangerous to cats — even the pollen. Keep cats well away from lilies.' });
  G('foxglove', 'Foxglove', 'Digitalis purpurea', '🌸', 'flower', 'biennial', { light: 'part', t: [5, 24], germ: 14, sp: 45, fr: 'hardy', pet: 1, how: 'indoor',
    si: [10, 8], tp: [-2, 0], care: { w: 4, f: 30, x: 14 },
    tip: 'Every part is poisonous. Flowers in its second year and often self-seeds.' });

  // ---- perennials --------------------------------------------------------------------------
  G('coneflower', 'Purple coneflower', 'Echinacea purpurea', '🌸', 'peren', 'perennial', { water: 'dry', hum: 'low', t: [0, 30], germ: 14, sp: 45, fr: 'hardy', how: 'plant',
    si: [10, 8], tp: [0, 2], care: { w: 7, p: 30, x: 30 }, sk: FLOWER_ONLY,
    tip: 'Drought-tolerant once settled; leave seed heads standing for birds in winter.' });
  G('rudbeckia', 'Black-eyed Susan', 'Rudbeckia hirta', '🌼', 'peren', 'perennial', { water: 'top', t: [0, 30], germ: 10, sp: 40, fr: 'hardy', pet: 1, how: 'plant',
    si: [8, 6], tp: [0, 2], care: { w: 7, p: 14, x: 30 }, sk: FLOWER_ONLY,
    tip: 'Short-lived but self-seeds; deadhead for more flowers or leave heads for finches.' });
  G('peony', 'Peony', 'Paeonia lactiflora', '🌸', 'peren', 'perennial', { water: 'top', t: [0, 27], sp: 90, fr: 'hardy', pet: 1,
    fs: [6, 2], care: { w: 10, x: 30 }, sk: FLOWER_ONLY,
    tip: 'Plant the buds (eyes) no more than about 5 cm (2 in) deep or it may not bloom.' });
  G('hosta', 'Hosta', 'Hosta spp.', '🌿', 'peren', 'perennial', { light: 'shade', t: [0, 27], sp: 60, fr: 'hardy', pet: 1,
    tp: [-2, 1], care: { w: 5, x: 14 }, sk: FLOWER_ONLY,
    tip: 'Grown for its leaves in shade; slugs and snails are the main pests.' });
  G('daylily', 'Daylily', 'Hemerocallis spp.', '🌺', 'peren', 'perennial', { water: 'top', t: [0, 30], sp: 45, fr: 'hardy', pet: 1,
    tp: [-2, 2], care: { w: 7, x: 30 }, sk: FLOWER_ONLY,
    tip: 'Very toxic to cats. Otherwise tough and easy; divide crowded clumps every few years.' });

  // ---- fruit -------------------------------------------------------------------------------
  G('strawberry', 'Strawberry', 'Fragaria × ananassa', '🍓', 'fruit', 'perennial', { t: [5, 27], dtm: 90, df: 'tp', sp: 30, fr: 'hardy',
    tp: [-4, -1], care: { w: 3, f: 30, x: 7 },
    tip: 'Mulch with straw to keep fruit clean; replace plants every three or four years.' });
  G('blueberry', 'Blueberry', 'Vaccinium corymbosum', '🫐', 'fruit', 'woody', { t: [5, 29], sp: 150, fr: 'hardy', soil: 'acid',
    tp: [-4, 0], care: { w: 4, f: 60, p: 365, x: 14 },
    tip: 'Needs acidic soil; mulch with bark or pine needles and plant two varieties for bigger crops.' });
  G('raspberry', 'Raspberry', 'Rubus idaeus', '🍓', 'fruit', 'woody', { t: [5, 27], sp: 60, fr: 'hardy',
    tp: [-4, 0], care: { w: 4, f: 60, p: 365, x: 14 },
    tip: 'Cut canes that have fruited down to the ground; tie in the new ones.' });
  G('blackberry', 'Blackberry', 'Rubus subg. Rubus', '🫐', 'fruit', 'woody', { t: [5, 29], sp: 120, fr: 'hardy',
    tp: [-4, 0], care: { w: 4, f: 60, p: 365, x: 14 },
    tip: 'Train canes on wires; thornless kinds make picking far more pleasant.' });
  G('apple', 'Apple tree', 'Malus domestica', '🍎', 'fruit', 'woody', { water: 'top', t: [5, 29], sp: 450, fr: 'hardy', pet: 1,
    tp: [-4, 0], care: { w: 7, f: 90, p: 365, x: 14 }, sd: { harvest: 45 },
    tip: 'Most need a second variety nearby for pollination; prune in late winter.' });
  G('lemon', 'Lemon tree', 'Citrus × limon', '🍋', 'fruit', 'woody', { water: 'top', t: [10, 32], sp: 300, pet: 1, soil: 'pot',
    tp: [2, 4], care: { w: 7, f: 30, p: 365, o: 30, x: 14 },
    tip: 'Fine in a container; bring it inside before nights drop toward freezing.' });
  G('fig', 'Fig tree', 'Ficus carica', '🌳', 'fruit', 'woody', { water: 'top', t: [7, 32], sp: 400, fr: 'half', pet: 1,
    tp: [0, 3], care: { w: 7, f: 60, p: 365, x: 14 },
    tip: 'Fruits best with its roots a little confined; the milky sap can irritate skin.' });
  G('grape', 'Grape vine', 'Vitis vinifera', '🍇', 'fruit', 'woody', { water: 'top', hum: 'low', t: [10, 32], sp: 200, fr: 'hardy', pet: 1,
    tp: [-2, 1], care: { w: 7, f: 60, p: 365, x: 14 },
    tip: 'Grapes and raisins are toxic to dogs. Prune hard in late winter while dormant.' });

  // ---- trees & shrubs ----------------------------------------------------------------------
  G('hydrangea', 'Bigleaf hydrangea', 'Hydrangea macrophylla', '💠', 'tree', 'woody', { light: 'part', t: [5, 29], sp: 120, fr: 'hardy', pet: 1,
    tp: [0, 4], care: { w: 4, f: 60, p: 365, x: 30 }, sk: FLOWER_ONLY,
    tip: 'On many kinds the flower color follows the soil: blue in acidic soil, pink in alkaline.' });
  G('rose', 'Rose', 'Rosa spp.', '🌹', 'tree', 'woody', { water: 'top', t: [5, 30], sp: 90, fr: 'hardy',
    tp: [-2, 2], care: { w: 4, f: 30, p: 365, x: 7 }, sk: FLOWER_ONLY,
    tip: 'Water at the base, not over the leaves, to discourage black spot.' });
  G('boxwood', 'Boxwood', 'Buxus sempervirens', '🌳', 'tree', 'woody', { light: 'part', water: 'top', t: [0, 29], sp: 90, fr: 'hardy', pet: 1,
    tp: [-2, 2], care: { w: 10, f: 90, p: 180, x: 30 }, sk: ['flowering', 'fruiting', 'harvest'],
    tip: 'Clip after the spring flush; watch for box tree caterpillars in summer.' });
  G('jmaple', 'Japanese maple', 'Acer palmatum', '🍁', 'tree', 'woody', { light: 'part', t: [0, 29], sp: 300, fr: 'hardy',
    tp: [-2, 2], care: { w: 7, p: 365, x: 30 }, sk: ['flowering', 'fruiting', 'harvest'],
    tip: 'Shelter it from hot afternoon sun and drying wind to avoid scorched leaves.' });
  G('lilac', 'Lilac', 'Syringa vulgaris', '🌸', 'tree', 'woody', { water: 'top', t: [0, 27], sp: 240, fr: 'hardy',
    tp: [-4, 0], care: { w: 10, p: 365, x: 30 }, sk: FLOWER_ONLY,
    tip: 'Blooms on last year’s wood — prune right after flowering, not in winter.' });

  var LIB = { list: L, SOIL: SOIL };
  if (typeof module !== 'undefined' && module.exports) module.exports = LIB;
  if (typeof window !== 'undefined') window.__cadeGardenLib = LIB;
})();
