/* dnd widget: random tables for the Dungeon Master, written for this widget.
 * A row may hold {name}, {tavern}, {npc}, {place}… which roll on that table again, and [2d6] which rolls dice. */
(function (X) { if (typeof module === 'object' && module.exports) module.exports = X; else window.__dnd_tables = X; })({
  groups: [
    ['people', 'People'], ['places', 'Places'], ['treasure', 'Treasure'], ['road', 'On the road'], ['dungeon', 'Dungeon'], ['story', 'Story']
  ],
  tables: [
    // ---------------------------------------------------------------- people
    { id: 'npc', g: 'people', n: 'Someone to meet', rows: [
      '{first} {last}, {job}, who {manner}. {look}. Wants {want}. The secret: this one {secret}.'
    ] },
    { id: 'name', g: 'people', n: 'Names', rows: ['{first} {last}'], more: 'first,last,dwarf,elf,halfling,orc,gnome,dragon,tiefling' },
    { id: 'first', g: 'people', n: 'First names', hide: 1, rows: [
      'Abel', 'Adela', 'Aldric', 'Alys', 'Amos', 'Anselm', 'Bertil', 'Brannoc', 'Brisa', 'Cadmon', 'Calla', 'Corwin', 'Dara', 'Dervla', 'Edda', 'Edric', 'Elsbeth', 'Emmet', 'Fenna', 'Fintan', 'Galen', 'Gisla', 'Godwin', 'Greta', 'Hale', 'Hawis', 'Hollis', 'Ida',
      'Isolde', 'Ivo', 'Jessamy', 'Joss', 'Kaspar', 'Kestrel', 'Lark', 'Leofric', 'Linnet', 'Lorcan', 'Mabyn', 'Maud', 'Merrick', 'Mirela', 'Nell', 'Niall', 'Odo', 'Orla', 'Osric', 'Perrin', 'Petra', 'Quill', 'Rafe', 'Rhosyn', 'Roswitha', 'Rowan',
      'Sabine', 'Sefton', 'Sigrun', 'Talia', 'Tamsin', 'Teague', 'Thora', 'Tobin', 'Ulla', 'Ursel', 'Vesna', 'Wace', 'Wenna', 'Wilmot', 'Wren', 'Yara', 'Yestin', 'Zelda'
    ] },
    { id: 'last', g: 'people', n: 'Family names', hide: 1, rows: [
      'Ashdown', 'Barrow', 'Blackthorn', 'Bramble', 'Brightwater', 'Caskey', 'Coldwell', 'Copperpot', 'Crane', 'Dunmore', 'Fairweather', 'Fallow', 'Fenwick', 'Flint', 'Gallowglass', 'Greaves', 'Hartwell', 'Hayward', 'Hollowell', 'Inchcombe', 'Kettle',
      'Lantern', 'Larkspur', 'Lowe', 'Marsh', 'Millward', 'Moorcroft', 'Nettle', 'Oakhart', 'Pell', 'Penhallow', 'Quarrel', 'Redfern', 'Rook', 'Saltmarsh', 'Shrike', 'Silverbirch', 'Stonebridge', 'Strand', 'Tallow', 'Thatcher', 'Thistle', 'Underhill',
      'Vane', 'Wainwright', 'Weller', 'Whitlock', 'Winter', 'Wolfe', 'Yarrow'
    ] },
    { id: 'dwarf', g: 'people', n: 'Dwarvish names', rows: [
      'Thrain Ironvein', 'Hilda Coalbrow', 'Durgin Anvilmar', 'Brunna Deepdelve', 'Kord Granitefist', 'Vistra Hammerfall', 'Orsik Stonejaw', 'Gunnloda Brightforge', 'Baern Copperbeard', 'Dagna Oreheart', 'Torvald Flintmantle', 'Eldeth Goldtongue',
      'Harbek Ashpick', 'Riswynn Cragborn', 'Morgran Bellowsmith', 'Sannl Ironlantern', 'Veit Rumbleforge', 'Amber Deepcairn', 'Rurik Gravelhand', 'Finellen Tunnelkeeper', 'Oskar Blackanvil', 'Helja Steelsong', 'Grimbald Saltpick', 'Tordek Ridgeback'
    ] },
    { id: 'elf', g: 'people', n: 'Elvish names', rows: [
      'Aelar Moonbrook', 'Seriel Thornwhisper', 'Ilphas Starfall', 'Naivara Silverfrond', 'Thamior Duskmantle', 'Keyleth Willowshade', 'Erevan Lightsong', 'Shava Dawnpetal', 'Hadarai Mistvale', 'Lia Brightleaf', 'Varis Nightbreeze', 'Sariel Riverglass',
      'Peren Ashwillow', 'Althaea Starling', 'Mindartis Gladeheart', 'Quelenna Sunthread', 'Rolen Feywater', 'Valanthe Evenstar', 'Galinndan Hollowmere', 'Birel Wintergreen', 'Soveliss Cloudborne', 'Drusilia Fernshadow', 'Theren Larkwind', 'Ielenia Glimmerdew'
    ] },
    { id: 'halfling', g: 'people', n: 'Halfling names', rows: [
      'Milo Tealeaf', 'Rosie Underbough', 'Perrin Goodbarrel', 'Cora Brushgather', 'Lyle Thorngage', 'Seraphina Hilltopple', 'Wellby Greenbottle', 'Merla Applewhistle', 'Roscoe Tosscobble', 'Verna Highhill', 'Finnan Puddlefoot', 'Kithri Butterbur',
      'Osborn Warmwater', 'Callie Honeypot', 'Garret Quickstep', 'Trym Mossbottom', 'Lavinia Burrows', 'Eldon Leagallow', 'Paela Pipeweed', 'Wendel Hearthstone'
    ] },
    { id: 'orc', g: 'people', n: 'Orcish names', rows: [
      'Grushka Bonebreaker', 'Thokk Ashmaw', 'Ovak the Patient', 'Yevelda Stormtusk', 'Dench Red-Hand', 'Engong of the Long Road', 'Krusk Gravelvoice', 'Myev Ironhide', 'Holg Thunderstep', 'Shautha Wolfsister', 'Ront Skullsplitter', 'Volen Emberjaw',
      'Baggi Quickknife', 'Neega Stonegrip', 'Feng Graymane', 'Sutha the Mender', 'Imsh Blackriver', 'Gell Howling'
    ] },
    { id: 'gnome', g: 'people', n: 'Gnomish names', rows: [
      'Fonkin Sprocketwhistle', 'Bimpnottin Gearlocke', 'Orryn Tinkertop', 'Nissa Fizzlebang', 'Zook Beren', 'Carlin Puddlewick', 'Ellywick Brassbottom', 'Dimble Cogsworth', 'Roondar Glitterglass', 'Lilli Wobblebolt', 'Frug Turnbuckle', 'Mardnab Sparkspindle',
      'Breena Gimbleflint', 'Alston Quillfeather', 'Tana Bellowsby', 'Wrenn Kettlespark'
    ] },
    { id: 'dragon', g: 'people', n: 'Dragonborn names', rows: [
      'Arjhan of Clan Kepeshkmolik', 'Sora Myastan', 'Kriv Yarjerit', 'Biri Daardendrian', 'Medrash Kimbatuul', 'Harann Turnuroth', 'Daar Delmirev', 'Thava Linxakasendalor', 'Torinn Nemmonis', 'Kava Ophinshtalajiir', 'Ghesh Prexijandilin',
      'Nala Shestendeliath', 'Pandjed Fenkenkabradon', 'Raiann Akambherylliax', 'Shedinn Verthisathurgiesh', 'Mishann Clethtinthiallor'
    ] },
    { id: 'tiefling', g: 'people', n: 'Tiefling names', rows: [
      'Akmenos', 'Damakos', 'Ekemon', 'Kairon', 'Leucis', 'Mordai', 'Skamos', 'Therai', 'Bryseis', 'Criella', 'Kallista', 'Nemeia', 'Orianna', 'Rieta', 'Makaria', 'Hope', 'Ardor', 'Carrion', 'Glory', 'Mercy', 'Quiet', 'Reverence', 'Sorrow', 'Torment', 'Weary', 'Ember', 'Vigil', 'Patience'
    ] },
    { id: 'job', g: 'people', n: 'Trades', hide: 1, rows: [
      'a ferryman who has never once lost a passenger', 'a candle maker with burn-scarred hands', 'a retired soldier who now keeps bees', 'a traveling tooth puller', 'the town crier', 'a mapmaker who sells maps of places that do not exist',
      'a widowed innkeeper', 'a young temple acolyte', 'a fence posing as a pawnbroker', 'a rat catcher with a loyal terrier', 'a bookbinder', 'a gravedigger', 'a dye-maker whose arms are stained blue to the elbow', 'a horse trader',
      'a miller', 'a herbalist', 'a debt collector', 'a cartwright', 'a disgraced knight', 'a lamplighter', 'a fishwife with a voice like a gong', 'a stonemason', 'a court scribe', 'a smuggler', 'a shepherd', 'a tax assessor',
      'a puppeteer', 'a locksmith', 'a bounty hunter between contracts', 'a brewer', 'a midwife', 'a glassblower', 'a minor noble down on their luck', 'a cook in a lord\'s kitchen', 'a watch sergeant', 'a fortune-teller'
    ] },
    { id: 'look', g: 'people', n: 'Looks', rows: [
      'Missing two fingers on the left hand', 'Wears a coat with too many pockets', 'Has a laugh that fills the room', 'Very tall and stoops to hide it', 'Bright red hair braided with beads', 'A burn scar across one cheek', 'Freckles everywhere',
      'Always smells faintly of woodsmoke', 'Immaculately dressed, even in the mud', 'A silver tooth that glints when they smile', 'Eyes of two different colors', 'A nose broken more than once', 'Tattooed knuckles', 'Ink-stained fingers',
      'Wears an eyepatch over a perfectly good eye', 'Gray before their time', 'Carries a walking stick topped with a brass fox', 'Thin as a rake', 'Built like a barrel', 'Tiny spectacles perched on a big nose', 'A voice much deeper than expected',
      'Wears mourning black', 'Covered in road dust', 'Jangles with charms and amulets', 'Has a pet crow on one shoulder', 'Chews on a sprig of mint', 'Constantly sunburned', 'Elaborate mustache, waxed into points'
    ] },
    { id: 'manner', g: 'people', n: 'Manners', rows: [
      'speaks in a whisper and makes everyone lean in', 'agrees with whoever spoke last', 'answers questions with questions', 'tells long stories that never end', 'is suspicious of anyone with clean boots', 'cannot stop fidgeting with a coin',
      'laughs at their own jokes before the punch line', 'is painfully honest', 'flatters everyone shamelessly', 'quotes scripture for every situation', 'is in a terrible hurry', 'never makes eye contact', 'treats everyone like an old friend', 'keeps a ledger of every favor',
      'is courteous to a fault', 'swears colorfully and constantly', 'hums when nervous', 'is gloomy and expects the worst', 'is cheerful beyond reason', 'calls everyone by the wrong name', 'is easily flattered', 'is quick to take offense',
      'loves to gamble on anything', 'distrusts magic and says so', 'is a terrible liar', 'is very, very curious about the party'
    ] },
    { id: 'want', g: 'people', n: 'Wants', rows: [
      'to pay off a debt before the end of the month', 'revenge on a former business partner', 'to see the sea before they die', 'their missing brother found', 'a cure for a sick child', 'to be taken seriously by the town council', 'to leave this town forever',
      'a rare herb that grows only on a haunted hill', 'to win back a lost love', 'to prove a rival is a fraud', 'to find out who their real parents were', 'protection on the road to the next town', 'a letter delivered, no questions asked', 'to buy back the family farm',
      'their good name cleared', 'a song written about them', 'an heirloom sword recovered from bandits', 'to retire somewhere quiet', 'someone to taste-test a new recipe', 'information about a strange light seen in the hills'
    ] },
    { id: 'secret', g: 'people', n: 'Secrets', rows: [
      'is a spy for a neighboring lord', 'once killed a man in a duel and fled under a false name', 'is deeply in debt to the thieves\' guild', 'can hear the dead whisper at night', 'is wealthy and lives poor on purpose', 'is the true heir to a minor title',
      'stole the temple\'s silver years ago and still has it', 'has a twin nobody knows about', 'is being blackmailed', 'is in love with their employer', 'is a werewolf and doesn\'t know it yet', 'buried something in the old orchard', 'forges documents for anyone who pays',
      'is a cultist of a forgotten god', 'is far older than they look', 'has been feeding the local monster to keep it away', 'is an informant for the town watch', 'hides a fugitive in their cellar', 'lost the deed to their house in a card game', 'has no secrets at all, which is suspicious'
    ] },
    // ---------------------------------------------------------------- places
    { id: 'tavern', g: 'places', n: 'Taverns', rows: [
      'The {tavA} {tavB}. {tavFeel}; the house special is {tavFood}. Behind the bar: {first} {last}, who {manner}.'
    ] },
    { id: 'tavA', g: 'places', n: 'Tavern words', hide: 1, rows: [
      'Drunken', 'Gilded', 'Rusty', 'Sleeping', 'Prancing', 'Laughing', 'Crooked', 'Golden', 'Silver', 'Broken', 'Wandering', 'Jolly', 'Salty', 'Wicked', 'Merry', 'Lonely', 'Howling', 'Blind', 'Three-Legged', 'Burnt', 'Leaky', 'Bold', 'Lucky', 'Hungry', 'Copper', 'Velvet', 'Weeping', 'Dancing'
    ] },
    { id: 'tavB', g: 'places', n: 'Tavern things', hide: 1, rows: [
      'Griffin', 'Dragon', 'Goose', 'Lantern', 'Tankard', 'Anchor', 'Boar', 'Hound', 'Mermaid', 'Barrel', 'Crown', 'Pony', 'Kettle', 'Owl', 'Stag', 'Ferret', 'Wyvern', 'Cauldron', 'Fiddle', 'Hearth', 'Mule', 'Rooster', 'Spoon', 'Troll', 'Wheel', 'Bucket', 'Badger', 'Harp'
    ] },
    { id: 'tavFeel', g: 'places', n: 'Tavern feel', hide: 1, rows: [
      'Low beams, a roaring fire and a dog asleep in front of it', 'Loud, crowded and smelling of spilled ale', 'Quiet as a chapel; strangers get long looks', 'A bard plays the same three songs all night', 'Half the floor is a sunken stage for arm wrestling',
      'Built inside an old windmill that still turns', 'A gambling den in the back room, badly hidden', 'Run by an old adventuring party, trophies on every wall', 'Sailors and dockhands, sawdust on the floor', 'Elegant and overpriced, for merchants and their guards',
      'A tiny place with four tables and the best stew in the city', 'Tilted on its foundations; round things roll to the north wall', 'Patrons must leave weapons in a rack by the door', 'The cellar is said to connect to the sewers', 'A pet badger that steals food from plates',
      'The roof leaks into strategically placed buckets', 'A notice board crowded with work for sellswords', 'Every regular has a carved mug hung above the bar'
    ] },
    { id: 'tavFood', g: 'places', n: 'Tavern food', hide: 1, rows: [
      'mutton stew with barley', 'eel pie', 'black bread and sharp cheese', 'roast goose with apples', 'spiced honey cakes', 'mushroom and leek pottage', 'salted pork and beans', 'river trout fried in butter', 'a pepper soup that makes strong folk weep',
      'venison sausages', 'oatcakes and blackberry jam', 'a stew nobody will name', 'smoked herring', 'turnip mash with gravy', 'dwarven stout so thick it holds a spoon upright', 'mulled cider', 'pickled eggs', 'boar ribs glazed with honey'
    ] },
    { id: 'shop', g: 'places', n: 'Shops', rows: [
      '{shopKind} run by {first} {last}. {shopOdd}.'
    ] },
    { id: 'shopKind', g: 'places', n: 'Kinds of shop', hide: 1, rows: [
      'A cluttered curiosity shop', 'A blacksmith\'s forge', 'An apothecary', 'A bookseller', 'A tailor', 'A provisioner for travelers', 'A candle and lamp shop', 'A stable and tack shop', 'A bowyer and fletcher', 'A jeweler', 'A cartographer',
      'A pawnshop', 'A bakery', 'A tannery', 'A shrine selling blessed trinkets', 'A tinker\'s stall'
    ] },
    { id: 'shopOdd', g: 'places', n: 'Shop oddities', hide: 1, rows: [
      'Every item is priced in a different coin', 'A sign says "No refunds, no dragons"', 'The owner only trades, never sells', 'A cat sleeps on the most valuable item', 'Prices go up when it rains', 'The back room is locked and something scratches at the door',
      'A parrot repeats customers\' secrets', 'Half the stock is stolen and the owner knows it', 'The owner is happy to haggle and very bad at it', 'Closed on days ending in a vowel', 'Everything is slightly too small', 'A bell rings whenever a liar walks in'
    ] },
    { id: 'place', g: 'places', n: 'Village names', rows: [
      'Ashford', 'Briar Hollow', 'Cold Harbor', 'Dunmere', 'Elmstead', 'Fallowmere', 'Gallows Cross', 'Hartsrest', 'Ironbridge', 'Kettlewick', 'Lark\'s Rise', 'Millbrook', 'Nettlefield', 'Oakhaven', 'Pennywhistle', 'Quarry End', 'Ravenmoor', 'Saltcombe',
      'Thornbury', 'Upper Wyke', 'Vale of Teeth', 'Whitlow', 'Wolfsgate', 'Yarrowdown', 'Blackwater Ford', 'Candlemere', 'Harrow\'s End', 'Stillwater'
    ] },
    { id: 'settle', g: 'places', n: 'A settlement', rows: [
      '{place}: {settleKind}, known for {settleKnown}. Trouble: {settleTrouble}.'
    ] },
    { id: 'settleKind', g: 'places', n: 'Settlement kinds', hide: 1, rows: [
      'a fishing village of stilt houses', 'a walled market town', 'a mining camp turned boomtown', 'a sleepy farming hamlet', 'a river port full of barges', 'a pilgrim town around an old shrine', 'a logging village at the forest\'s edge', 'a crossroads with an inn and little else',
      'a hill fort with a nervous garrison', 'a once-grand city in slow decline', 'a monastery with a village grown around it', 'a smugglers\' cove pretending to be honest'
    ] },
    { id: 'settleKnown', g: 'places', n: 'Known for', hide: 1, rows: [
      'its cheese', 'a yearly goat race', 'a bell that rings by itself', 'its fine wool', 'a statue of a forgotten hero', 'an enormous ancient oak', 'its tough horses', 'its bad weather', 'a haunted bridge', 'a famous duel two hundred years ago', 'its glassworks', 'strong cider'
    ] },
    { id: 'settleTrouble', g: 'places', n: 'Troubles', hide: 1, rows: [
      'livestock vanish at night', 'the well water has turned bitter', 'a feud between two families is about to turn bloody', 'the lord\'s taxes are crushing everyone', 'bandits hold the only road', 'children dream of the same stranger',
      'the mine has broken into something old', 'a plague of rats, far too clever', 'the temple priest has gone missing', 'a dragon was seen over the hills', 'strangers are buying up all the land', 'the river is rising and will not stop'
    ] },
    // ---------------------------------------------------------------- treasure
    { id: 'loot0', g: 'treasure', n: 'Loot, CR 0–4', rows: [
      '[5d6] cp and [4d6] sp, {trinket}', '[3d6] sp and {trinket}', '[2d6] gp in a greasy pouch', '[4d6] sp, {gem10}', '[3d6] gp, {art25}', '[2d6] gp and a {potion}', '[1d6] × 10 sp and {trinket}', '[2d4] gp, {gem10} and {trinket}',
      '[4d6] cp, a sound but plain dagger, {trinket}', '[3d6] gp and a map scrap showing {place}', '{art25} wrapped in a rag', '[2d6] gp and a {magicA}'
    ] },
    { id: 'loot1', g: 'treasure', n: 'Loot, CR 5–10', rows: [
      '[4d6] × 10 gp, {gem50}', '[2d6] × 10 gp, {art25} and {art25}', '[6d6] × 10 sp and [3d6] gp, {gem50}', '[2d6] × 10 gp and a {potion}', '[3d6] × 10 gp, {art250}', '[2d4] × 10 gp and a {magicA}', '[4d6] × 10 gp, {gem100}',
      '[1d6] × 100 gp in a locked coffer', '[3d6] × 10 gp, {gem50}, a {magicB}', '[2d6] × 10 gp, {art250}, a {potion}'
    ] },
    { id: 'loot2', g: 'treasure', n: 'Loot, CR 11–16', rows: [
      '[4d6] × 100 gp, {gem500}', '[2d6] × 100 gp, {art750}', '[1d6] × 1000 gp and a {magicB}', '[3d6] × 100 gp, {gem100}, {gem100}, a {magicB}', '[2d6] × 100 gp and [1d6] × 10 pp, {art250}', '[2d4] × 100 gp, a {magicC}',
      '[4d6] × 100 gp, {gem500}, a {potion}', '[3d6] × 10 pp, {art750}'
    ] },
    { id: 'loot3', g: 'treasure', n: 'Loot, CR 17+', rows: [
      '[2d6] × 1000 gp and [8d6] × 10 pp, {gem1000}', '[4d6] × 100 pp, {art2500}', '[3d6] × 1000 gp, {gem5000}', '[2d6] × 1000 gp, a {magicC}', '[1d6] × 1000 pp, {art7500}', '[4d6] × 1000 gp, {gem1000}, {gem1000}, a {magicD}'
    ] },
    { id: 'gem10', g: 'treasure', n: 'Gems (10 gp)', hide: 1, rows: ['a chip of blue quartz (10 gp)', 'a moss agate (10 gp)', 'a banded agate (10 gp)', 'a bit of hematite (10 gp)', 'a polished tiger eye (10 gp)', 'a turquoise bead (10 gp)', 'a sliver of obsidian (10 gp)', 'a small pearl, slightly misshapen (10 gp)'] },
    { id: 'gem50', g: 'treasure', n: 'Gems (50 gp)', hide: 1, rows: ['a bloodstone (50 gp)', 'a carnelian (50 gp)', 'a clear quartz crystal (50 gp)', 'a moonstone (50 gp)', 'an onyx (50 gp)', 'a sardonyx (50 gp)', 'a zircon (50 gp)', 'a citrine (50 gp)'] },
    { id: 'gem100', g: 'treasure', n: 'Gems (100 gp)', hide: 1, rows: ['an amber drop with a beetle inside (100 gp)', 'an amethyst (100 gp)', 'a garnet (100 gp)', 'a piece of jade (100 gp)', 'a large pearl (100 gp)', 'a deep red spinel (100 gp)', 'a tourmaline (100 gp)', 'a coral branch (100 gp)'] },
    { id: 'gem500', g: 'treasure', n: 'Gems (500 gp)', hide: 1, rows: ['an alexandrite that shifts color in candlelight (500 gp)', 'an aquamarine (500 gp)', 'a black pearl (500 gp)', 'a blue spinel (500 gp)', 'a peridot (500 gp)', 'a golden topaz (500 gp)'] },
    { id: 'gem1000', g: 'treasure', n: 'Gems (1,000 gp)', hide: 1, rows: ['a black opal (1,000 gp)', 'a blue sapphire (1,000 gp)', 'an emerald (1,000 gp)', 'a fire opal (1,000 gp)', 'a star ruby (1,000 gp)', 'a yellow sapphire (1,000 gp)'] },
    { id: 'gem5000', g: 'treasure', n: 'Gems (5,000 gp)', hide: 1, rows: ['a flawless black sapphire (5,000 gp)', 'a diamond the size of a thumbnail (5,000 gp)', 'a jacinth like a frozen flame (5,000 gp)', 'a ruby of the deepest red (5,000 gp)'] },
    { id: 'art25', g: 'treasure', n: 'Art (25 gp)', hide: 1, rows: ['a silver ewer (25 gp)', 'a carved bone statuette of a hare (25 gp)', 'a small gold bracelet (25 gp)', 'cloth-of-gold vestments (25 gp)', 'a black velvet mask stitched with silver thread (25 gp)', 'a copper chalice with silver filigree (25 gp)', 'a pair of engraved bone dice (25 gp)', 'a small mirror in a painted wooden frame (25 gp)', 'an embroidered silk handkerchief (25 gp)', 'a gold locket with a portrait inside (25 gp)'] },
    { id: 'art250', g: 'treasure', n: 'Art (250 gp)', hide: 1, rows: ['a gold ring set with bloodstones (250 gp)', 'a carved ivory statuette of a knight (250 gp)', 'a large gold bracelet (250 gp)', 'a silver necklace with a gemstone pendant (250 gp)', 'a bronze crown (250 gp)', 'a silk robe with gold embroidery (250 gp)', 'a large well-made tapestry of a hunt (250 gp)', 'a brass mug with jade inlay (250 gp)'] },
    { id: 'art750', g: 'treasure', n: 'Art (750 gp)', hide: 1, rows: ['a silver chalice set with moonstones (750 gp)', 'a silver-plated steel longsword with jet in the hilt (750 gp)', 'a carved harp of exotic wood with ivory inlay (750 gp)', 'a small gold idol (750 gp)', 'a gold dragon comb set with red garnets (750 gp)', 'a bottle stopper cork embossed with gold leaf and amethysts (750 gp)'] },
    { id: 'art2500', g: 'treasure', n: 'Art (2,500 gp)', hide: 1, rows: ['a fine gold chain set with a fire opal (2,500 gp)', 'an old masterpiece painting (2,500 gp)', 'an embroidered silk and velvet mantle set with moonstones (2,500 gp)', 'a platinum bracelet set with a sapphire (2,500 gp)', 'a jeweled gold music box (2,500 gp)'] },
    { id: 'art7500', g: 'treasure', n: 'Art (7,500 gp)', hide: 1, rows: ['a jeweled platinum ring (7,500 gp)', 'a small gold statuette set with rubies (7,500 gp)', 'a gold cup set with emeralds (7,500 gp)', 'a gold jewelry box with platinum filigree (7,500 gp)', 'a painted gold child\'s sarcophagus (7,500 gp)'] },
    { id: 'potion', g: 'treasure', n: 'Potions', hide: 1, rows: ['{item:Potion of Healing}', '{item:Potion of Healing}', '{item:Potion of Climbing}', '{item:Potion of Greater Healing}', '{item:Potion of Water Breathing}', '{item:Potion of Heroism}', '{item:Potion of Resistance}', '{item:Potion of Animal Friendship}'] },
    { id: 'magicA', g: 'treasure', n: 'Magic items, minor', hide: 1, rows: ['{rarity:Common}', '{rarity:Uncommon}', '{rarity:Uncommon}'] },
    { id: 'magicB', g: 'treasure', n: 'Magic items, uncommon or rare', hide: 1, rows: ['{rarity:Uncommon}', '{rarity:Uncommon}', '{rarity:Rare}'] },
    { id: 'magicC', g: 'treasure', n: 'Magic items, rare or very rare', hide: 1, rows: ['{rarity:Rare}', '{rarity:Rare}', '{rarity:Very Rare}'] },
    { id: 'magicD', g: 'treasure', n: 'Magic items, very rare or legendary', hide: 1, rows: ['{rarity:Very Rare}', '{rarity:Very Rare}', '{rarity:Legendary}'] },
    { id: 'trinket', g: 'treasure', n: 'Trinkets', rows: [
      'a tiny brass key that fits no lock', 'a glass eye that always looks north', 'a toy soldier missing its head', 'a letter sealed with black wax, never opened', 'a pressed flower inside a locket', 'a deck of cards with one extra queen', 'a bone whistle that makes no sound',
      'a jar holding a single firefly that never dies', 'a wooden ring carved with a name you don\'t know', 'half of a torn treasure map', 'a thimble filled with sand that never spills', 'a silver button stamped with a crest', 'a small mirror that fogs on its own',
      'a ribbon that is always warm', 'a dried seahorse', 'a die that rolls a six slightly too often', 'a tin soldier\'s tiny sword', 'a feather pen that writes in green ink', 'a stone with a hole worn through it', 'a lock of white hair tied with string',
      'a clay figurine of a fat frog', 'a compass whose needle spins lazily', 'a candle stub that smells of the sea', 'an iron nail bent into a perfect circle', 'a child\'s drawing of a dragon, very accurate', 'a coin from a kingdom that never existed',
      'a pocket watch, stopped at a quarter past three', 'a pouch of seeds labeled "do not plant"', 'a velvet glove for a six-fingered hand', 'a spoon engraved "for the queen"'
    ] },
    // ---------------------------------------------------------------- the road
    { id: 'weather', g: 'road', n: 'Weather, temperate', rows: [
      'Clear and mild; a fine day for travel', 'Bright sun, warm in the afternoon', 'Overcast and still', 'A light drizzle all day', 'Heavy rain; roads turn to mud (travel at half pace on dirt roads)', 'Thunderstorm in the evening; lightning on the hills',
      'Thick morning fog until noon (heavily obscured beyond 30 feet)', 'Strong wind from the west; ranged attacks at range have disadvantage in the gusts', 'Cool and breezy, leaves blowing', 'Hot and humid, clouds of midges', 'A sudden hailstorm, over in minutes', 'Mist in the valleys, clear on the ridges',
      'Cold snap; frost on the ground at dawn', 'Rainbow after a short shower', 'Sultry calm before a storm', 'Gray drizzle and a raw wind'
    ] },
    { id: 'weatherCold', g: 'road', n: 'Weather, cold lands', rows: [
      'Bitter cold and clear; breath freezes in beards', 'Light snow falling', 'Heavy snow; visibility drops to 100 feet', 'Blizzard (heavily obscured, travel nearly impossible)', 'Freezing fog', 'Bright sun on snow, painful to the eyes',
      'Ice storm; every surface glazed', 'A calm, gray day below freezing', 'Thaw: slush, meltwater and cracking ice', 'Howling wind off the glacier'
    ] },
    { id: 'weatherHot', g: 'road', n: 'Weather, hot lands', rows: [
      'Blazing heat; travelers need double water', 'A hot wind full of grit', 'Sandstorm (heavily obscured for [1d4] hours)', 'Clear and scorching by noon, cold at night', 'A rare rain that turns dry beds into rivers', 'Haze and mirages on the horizon',
      'Oppressive humid heat, still air', 'Dust devils dance across the plain', 'Clouds that promise rain and bring none', 'Mild morning, then fierce afternoon heat'
    ] },
    { id: 'roadEvent', g: 'road', n: 'On the road', rows: [
      'A broken-down wagon; the merchant offers [2d6] gp for help', 'A shrine at a crossroads, its offering bowl recently filled', 'A lone rider in a hurry who won\'t say why', 'Pilgrims singing hymns, glad of company', 'A toll bridge with an unofficial toll keeper',
      'Fresh tracks of something big crossing the road', 'A hanged man on a gibbet with a note pinned to him', 'A peddler selling "authentic" relics', 'A child herding geese who claims to have seen a ghost', 'A patrol of the lord\'s soldiers checking papers',
      'A burned farmhouse, still smoking', 'A wandering minstrel who knows the latest gossip', 'A fallen tree blocks the road; something has been chewing it', 'A dying horse, still saddled, no rider in sight', 'Gypsum-white stones arranged in a spiral beside the road',
      'An old woman asking to be carried across a ford', 'A circle of mushrooms with a fiddle lying in the middle', 'Two noble houses\' retainers about to brawl', 'Wild ponies that follow the party for a day', 'A milestone with a fresh message carved into it'
    ] },
    { id: 'forest', g: 'road', n: 'Forest encounters', rows: [
      'A {beast:Wolf} pack shadowing the party ([1d4]+2 wolves)', 'A charcoal burner and his family', 'A {beast:Brown Bear} fishing in a stream', 'Woodcutters who warn of the old shrine', 'A swarm of stinging insects', '[2d4] {beast:Bandit}s waiting in ambush',
      'A {beast:Giant Spider} web strung between two oaks', 'A hermit who speaks only to birds', 'A hunting party of a minor noble', 'A {beast:Dryad} watching from her tree', 'An {beast:Owlbear} cub, mother not far behind', 'A stag with silver antlers that vanishes'
    ] },
    { id: 'hills', g: 'road', n: 'Hills and mountains', rows: [
      'A rockslide ahead (DC 13 Dexterity save or [2d10] bludgeoning)', 'Goatherds who trade cheese for news', 'A cave mouth breathing warm air', '[1d4] {beast:Ogre}s arguing over a sheep', 'A cairn with a rusted sword on top', 'An eagle\'s nest with something shiny in it',
      'Dwarven prospectors, wary but friendly', 'A {beast:Griffon} circling overhead', 'An old watchtower, partly collapsed', 'A narrow ledge path (DC 10 Athletics or slip)', 'Orc scouts watching from a ridge', 'A hot spring steaming in the cold'
    ] },
    { id: 'swamp', g: 'road', n: 'Swamp encounters', rows: [
      'Will-o\'-wisp lights drifting over the water', 'A {beast:Giant Frog} bursting from the reeds', 'A sunken boat with a locked chest', 'Leeches (DC 12 Constitution save or lose [1d4] hit points)', 'A stilt hut where a witch brews soup', '[1d6] {beast:Lizardfolk} hunters',
      'Quicksand (DC 12 Strength to pull free)', 'A {beast:Crocodile} basking on a log', 'Swamp gas; open flames flare dangerously', 'A drowned shrine half out of the water', 'Frogs that all stop croaking at once', 'A corpse tangled in roots, holding a map'
    ] },
    { id: 'city', g: 'road', n: 'City streets', rows: [
      'A pickpocket tries their luck (DC 13 Perception to notice)', 'A street preacher predicting doom', 'A runaway cart barreling downhill', 'Guards chasing someone across the rooftops', 'A noble\'s procession; everyone must bow', 'A puppet show mocking the mayor',
      'A brawl spilling out of a tavern', 'A lost child looking for their mother', 'A lamplighter who warns the party they are being followed', 'Rival gangs marking territory with chalk', 'A merchant shouting a too-good-to-be-true sale', 'A collapsed building with someone trapped inside',
      'A courier drops a sealed letter and keeps running', 'A street duel with a crowd laying bets', 'A fortune-teller who names one of the party', 'A sewer grate rattling from below'
    ] },
    // ---------------------------------------------------------------- dungeon
    { id: 'trap', g: 'dungeon', n: 'Traps', rows: [
      'Pit trap, 10 feet deep, covered by a rug. DC 12 Perception to spot; DC 12 Dexterity save or fall ([1d6] bludgeoning).', 'Poison needle in a lock. DC 13 Investigation to find; DC 13 Constitution save or [2d10] poison and poisoned for 1 hour.',
      'Swinging blade from the ceiling. DC 14 Perception; +6 to hit, [2d10] slashing.', 'Collapsing ceiling. DC 13 Perception to see the cracks; DC 14 Dexterity save or [4d10] bludgeoning, half on success.',
      'Rolling boulder down a sloped corridor. DC 15 Dexterity save or [6d10] bludgeoning and knocked prone.', 'Fire jets from the walls. DC 13 Dexterity save, [3d6] fire, half on success.',
      'Pressure plate releases poison gas filling a 20-foot room. DC 14 Constitution save each turn or [2d6] poison.', 'Spiked pit, 20 feet deep. DC 15 Dexterity save or [2d6] falling and [2d10] piercing.',
      'Crossbow bolts from hidden slits. +8 to hit, [2d8] piercing, three bolts.', 'Rune on a door: lightning. DC 15 Arcana to notice; DC 15 Dexterity save, [4d8] lightning, half on success.', 'Net drops from the ceiling; restrained until freed (DC 10 Strength or cut, AC 10, 5 HP).',
      'Flooding room: the door locks and water rises a foot each round.', 'Illusory floor over a chasm. DC 15 Investigation to see through it.', 'Glyph of sleep: DC 13 Wisdom save or unconscious for 1 minute.', 'Grease-slicked stairs turn into a slide. DC 12 Dexterity save or prone at the bottom, [1d6] bludgeoning.',
      'A statue whose eyes shoot darts. +5 to hit, [1d4] piercing plus DC 11 Constitution save or poisoned.', 'Chest lid triggers a scything blade. DC 14 Dexterity save, [3d10] slashing.', 'Room slowly fills with sand. 4 rounds to find the release lever (DC 14 Investigation).'
    ] },
    { id: 'room', g: 'dungeon', n: 'Dungeon rooms', rows: [
      'An empty guard room with an overturned table and cold stew', 'A shrine to a forgotten god, its altar cracked', 'A flooded chamber, knee-deep and black', 'A library of rotting books; one is still dry', 'A prison with three cells, one occupied', 'A kitchen overrun with giant rats',
      'A collapsed hall with a narrow crawlway through the rubble', 'A crypt with six sealed sarcophagi', 'A treasury already looted, except for one hidden alcove', 'A fungus garden glowing faintly blue', 'An armory with rusted weapons and one gleaming shield', 'A mural that tells a story with one panel scratched out',
      'A natural cavern with a chasm and a rope bridge', 'A well that echoes voices from below', 'A throne room with a skeleton still seated', 'A wizard\'s workroom, alchemical glass everywhere', 'A torture chamber, recently used', 'A barracks with straw beds and personal trinkets',
      'A room where gravity feels wrong', 'A spiral stair that goes down farther than it should'
    ] },
    { id: 'dungeonDress', g: 'dungeon', n: 'Dungeon details', rows: [
      'Dripping water and a smell of wet stone', 'Claw marks on the walls at shoulder height', 'Old blood on the flagstones', 'A cold draft from nowhere', 'Distant chanting, rising and falling', 'Bones swept into one corner', 'Torches in sconces, still burning',
      'A chalk arrow pointing back the way you came', 'Moss that shies away from light', 'The skeleton of an adventurer clutching a note', 'A sound like slow breathing', 'Footprints in the dust, made by bare feet', 'Faded graffiti in Dwarvish', 'A sweet, rotten smell'
    ] },
    { id: 'door', g: 'dungeon', n: 'Doors', rows: [
      'Wooden, unlocked', 'Wooden, stuck (DC 12 Strength)', 'Iron-bound, locked (DC 15 thieves\' tools)', 'Stone, slides aside when a carved face is pressed', 'Portcullis, winch on the far side', 'Secret door behind a tapestry (DC 14 Perception)', 'Door with a mouth that asks a riddle',
      'Door is a painting; it opens for those who step in', 'Barred from this side', 'Already open, and it should not be', 'Trapped (roll on Traps)', 'Rotting and falls apart at a touch'
    ] },
    // ---------------------------------------------------------------- story
    { id: 'rumor', g: 'story', n: 'Rumors', rows: [
      'They say the old mill grinds at night with no miller.', 'The baron hasn\'t been seen in a month, but his orders keep coming.', 'A dragon\'s egg was sold at the market last week, for a song.', 'The bridge troll has started charging in secrets, not coins.',
      'Someone dug up the hero\'s grave and the coffin was empty.', 'The new temple pays well for corpses. No questions asked.', 'There\'s a ship in the harbor with no crew, just an empty table set for dinner.', 'The wells in the north quarter taste of iron. And blood.',
      'A merchant from the east is buying every cat in town.', 'The witch on the hill is the mayor\'s mother.', 'Wolves have been seen walking on two legs at the edge of the forest.', 'The old king\'s crown is hidden in the sewers.',
      'Every year on the longest night, one house in the village goes dark forever.', 'The blacksmith\'s new apprentice never sleeps.', 'A caravan of gold is coming through the pass next week, lightly guarded.', 'The lake has a second shore, but only under a full moon.',
      'The town guard captain is taking bribes from the thieves\' guild.', 'A star fell in the marsh, and the frogs have been singing words since.', 'The abbey bell rang thirteen times last night.', 'Someone is paying good gold for maps of the old dwarf roads.',
      'The innkeeper waters the ale, but the ghost in the cellar waters it more.', 'An adventuring party went into the barrow a week ago. One came back, and he is not the same.', 'The prince\'s betrothal is a trap.', 'Fish in the river have started swimming upstream all at once.'
    ] },
    { id: 'hook', g: 'story', n: 'Adventure hooks', rows: [
      'A dying courier presses a sealed box into a character\'s hands: "Don\'t let them open it."', 'The village elder offers 50 gp to find whoever is stealing the harvest.', 'A noble hires the party to escort a cart that is far too heavy for its cargo.', 'A child\'s drawing shows the party, years older, fighting a dragon.',
      'The temple wants a relic back from the tomb of its founder, who did not wish to be disturbed.', 'An old friend writes for help, but the letter is dated next month.', 'Bandits have taken a mill and are demanding a ransom of flour.', 'A circus arrives, and that night three townsfolk vanish.',
      'A wizard needs a feather from a living griffon, plucked with courtesy.', 'A ghost asks the party to deliver an apology to someone still alive.', 'The lord\'s hunting dogs have all gone missing in the same night.', 'A map in a dead adventurer\'s pack marks a place that is not there.',
      'Miners have broken into a sealed dwarven hall; no one who went down has come back.', 'A rival party is racing the characters for the same treasure.', 'A town hires the party to stop a duel that will start a war.', 'The river has been running backward since dawn.',
      'An auction will sell an artifact to the highest bidder, and a cult wants it.', 'A lighthouse keeper sends a signal: the light has seen something in the deep.', 'The party wakes up with a tattoo none of them remembers getting.', 'A dragon wants to hire adventurers. It is very polite about it.'
    ] },
    { id: 'villain', g: 'story', n: 'Villains', rows: [
      '{first} {last}, a merchant prince who wants a monopoly on salt, no matter the cost', 'A necromancer who believes death is a disease to be cured', 'A knight who keeps the peace by terror', 'A cult leader promising the end of hunger',
      'A dragon who sees the kingdom as its own hoard', 'A tax collector with a ledger that binds souls', 'A hag who trades in children\'s dreams', 'A charming bard who is secretly a fiend', 'A bandit queen with a code of honor and a grudge against the crown',
      'An ancient construct following orders long obsolete', 'A druid who would drown the city to save the forest', 'A deposed prince gathering an army of the desperate', 'A vampire lord who wants nothing more than a good conversation, and blood', 'A beloved priest who has made a bargain'
    ] },
    { id: 'twist', g: 'story', n: 'Twists', rows: [
      'The quest giver is the villain.', 'The monster was protecting the village from something worse.', 'The treasure is cursed, and the curse is the point.', 'The ally has been dead the whole time.', 'The villain is a relative of one of the characters.',
      'The prophecy was about someone else.', 'Both sides of the war are being manipulated by the same third party.', 'The kidnapped heir left on purpose.', 'The map is right, but the world changed.', 'The party\'s patron is paying both sides.',
      'The dungeon is alive.', 'Time has passed far faster outside.'
    ] },
    { id: 'quest', g: 'story', n: 'Quick quests', rows: [
      'Fetch {trinket} from {place} before the full moon.', 'Escort {first} {last} through the {roadPlace}.', 'Find out who is behind: {settleTrouble}.', 'Recover a stolen heirloom from bandits in the {roadPlace}.', 'Deliver a sealed letter to {first} {last} in {place}, unread.',
      'Clear the {roadPlace} of a {beast:Owlbear}.', 'Win a contest at the {tavA} {tavB} to earn a map.', 'Rescue a hostage held in an old watchtower.'
    ] },
    { id: 'roadPlace', g: 'story', n: 'Wild places', hide: 1, rows: ['old forest road', 'Whispering Fen', 'Greyspine Hills', 'Weeping Moor', 'ruined abbey', 'Black Pine Pass', 'sunken quarry', 'Long Marsh'] }
  ]
});
