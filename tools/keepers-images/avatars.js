#!/usr/bin/env node
/* The chat portraits, in the game's own graphic style (monoline, one pastel accent),
 * as a list to have them drawn from: node tools/keepers-images/avatars.js > tools/keepers-images/AVATARS.txt
 * Every person in every story must be here (it stops if one is missing or unknown).
 * The accent of each is the one the game already gives them (keepers-art*.js). */
'use strict';
var path = require('path'), fs = require('fs'), LENT = require('./borrowed.js');
global.window = global;
var D = path.join(__dirname, '..', '..', 'txt', 'widgets', 'keepers') + '/';

// story id, its people: id -> [accent, what wears the accent, what to draw]
var PEOPLE = [
  ['practice', {
    mabel: ['#F2B8C6', 'her cardigan', 'A small, square woman of seventy. A cloud of white curls drawn as one scalloped outline, reading glasses pushed up into it. A cardigan with stuffed pockets, a pencil sticking out of one.'],
    gus: ['#ECC879', 'his porter’s cap', 'A big, slow, gentle man with round shoulders. A porter’s cap pushed back on his head, a broad bristly mustache like a scrubbing brush, a coat with two rows of buttons.'],
    biscuit: ['#EF8F8F', 'his collar', 'A large, patient, shaggy dog, head and shoulders, facing the viewer. Floppy ears, a gray muzzle shown as a few short lines, thick expressive eyebrows raised in the middle.']
  }],
  ['ambry', {
    beatrix: ['#ECC879', 'the knot-shaped medallion on her chain of office', 'A tall old woman. Hair swept up into a round bun on top, round spectacles with a chain looping down, a high collar, a heavy chain of office across the shoulders.'],
    ansel: ['#A9D1A0', 'his cardigan', 'A thin, elderly man. A bald crown with white tufts over the ears, half-moon spectacles low on the nose, a cardigan with three pencils standing in the breast pocket.'],
    ida: ['#D3A8D6', 'the glove on her raised right hand', 'A neat woman with a dark bob (solid ink) and a long coat buttoned to the chin. One gloved hand raised beside her chin. Soft, tired, careful eyes, slightly downcast.'],
    margit: ['#8FD3D0', 'the single drop earring in her left ear', 'Ida’s younger sister: the same face, sharper. A long single braid over one shoulder, one drop earring drawn large enough to read, the other ear bare.'],
    odile: ['#A8C6F0', 'the lens of the jeweler’s loupe on her forehead', 'An angular woman with cropped hair. A jeweler’s loupe on a band around her forehead, a compass-rose pendant at her throat, a straight, level gaze.'],
    wren: ['#F5D565', 'her raincoat', 'A girl of about twelve in an enormous raincoat with the hood up, framing her face. One palm turned up at the bottom of the frame, as if to catch the first drop.'],
    jonas: ['#F7A866', 'the small flame at the tip of his pole', 'A tall man with a trim beard and a flat cap. A long coat with the collar up, a lamplighter’s hooked pole over one shoulder, its tip just inside the frame.'],
    bram: ['#E3C49F', 'his waistcoat', 'A round man with an enormous handlebar mustache that is wider than his face. A waistcoat with a watch chain, shirtsleeves rolled. Contented, a little faraway.'],
    maud: ['#C7B7EA', 'her shawl', 'A tiny old woman with a cloud of white curls and a knitted shawl around her shoulders. She looks just past the viewer’s shoulder, eyes off to one side.'],
    pell: ['#B8C7D6', 'the ring of keys at his chest', 'A wiry man in a flat cap. A ring of keys on a cord around his neck, hanging at his chest, three or four keys of different shapes. Quick, restless eyes.'],
    clementine: ['#F5A48F', 'her headscarf', 'A round, rosy woman in a headscarf tied at the nape and an apron bib. A coin on a chain at her throat. A broad, chatty smile.'],
    otto: ['#F2919F', 'his long scarf', 'A tall man with aviator goggles pushed up on his forehead and a long scarf wound twice round his neck. His eyes turned upward, to the sky.'],
    hester: ['#A6DCC0', 'the jigsaw-piece brooch on her cardigan', 'A brisk woman, hair in a bun skewered with a pencil. A cardigan with one jigsaw piece pinned on it like a brooch, drawn large enough to read.'],
    silas: ['#9FCFE6', 'his knit cap', 'A weathered man with a big curling beard like sea foam, a rolled knit cap and a cable-knit sweater (a few cable lines at the collar).'],
    nell: ['#F6C7A0', 'the tape measure round her neck', 'A small woman with a tape measure hanging round her neck and a row of mismatched buttons along her collar, each a simple circle with two holes.'],
    fitz: ['#D9C08A', 'his scarf', 'A young man with no hat, his hair blown hard to one side, a scarf streaming sideways out of the frame in the same wind.'],
    lark: ['#A8D48A', 'the leaf caught in their hair', 'A young person with tousled hair and one leaf caught in it, a carving chisel tucked into their collar, a few dots of bark dust on the shoulder.'],
    tamsin: ['#F0A0B4', 'the ribbon in her hair', 'A young woman with her hair tied back in a ribbon, lips pursed in a whistle, two small musical notes floating beside her mouth.']
  }],
  ['linden', {
    konrad: ['#D9C08A', 'his turtleneck', 'A broad man with a white crew cut, heavy brows and one pale scar across a cheekbone, in a turtleneck sweater. Watchful.'],
    feliks: ['#ECC879', 'the badge on his chest', 'An old man with a magnificent white mustache, a porter’s cap with a band of braid, and a jacket buttoned to the throat with a small round badge on the chest (no lettering).'],
    dorota: ['#C7B7EA', 'her fur collar', 'A handsome woman of sixty, silver hair swept up and held with a comb, pearl earrings, a fur collar drawn as a soft scalloped band. Chin up.'],
    ines: ['#F5D565', 'the headphones round her neck', 'A young woman with a long braid over one shoulder, big radio headphones around her neck, a thick cardigan.'],
    rosa: ['#F5A48F', 'the silk flower in her hair', 'A singer with dark waves of hair (solid ink) and a silk flower pinned above one ear, long drop earrings, the neckline of a gown. Half-closed eyes, a slight smile.'],
    sasha: ['#8FD3D0', 'his camera', 'A lanky young man in a flat cap with three days of stubble (a few dots), a box camera on a strap hanging at his chest.'],
    kasia: ['#F7A866', 'her headscarf', 'A small, fierce old woman in a headscarf knotted under her chin and a shawl over her coat. A hard, sharp look.'],
    emil: ['#A9D1A0', 'his bow tie', 'A bald bookseller with a fringe of white hair, round spectacles and a bow tie, holding a chess knight up beside his face.'],
    pavel: ['#EF9A9A', 'his driver’s cap', 'A solid man with a short gray beard and a tram driver’s cap with a small 4 on the front (the only lettering). Steady, patient.'],
    mila: ['#A8C6F0', 'her headscarf', 'A young woman in a headscarf and round glasses, her inked fingertips held together under her chin. Very still.'],
    teodor: ['#A6DCC0', 'his scarf', 'A tall, tired man in a soft brimmed hat and a long scarf, lines at the corners of his eyes.']
  }],
  ['aurelia', {
    viktor: ['#ECC879', 'the small sun badge on his lapel', 'A tall man of sixty, silver hair brushed straight back, a neat mustache, an overcoat with wide lapels, a warm practiced smile.'],
    ilse: ['#A9D1A0', 'her beret', 'A young woman in a beret worn at an angle and a plain coat, a satchel strap across her chest. Quick, careful eyes.'],
    arvid: ['#EF8F8F', 'his neckerchief', 'A broad old man in a soft cap and overalls, a huge white mustache like a yard broom, a neckerchief knotted at his throat.'],
    anton: ['#A8C6F0', 'his shirt', 'A lean young man with his cap pushed back, sleeves rolled, a coal smudge on one cheekbone (a small solid ink shape).'],
    linnea: ['#C7B7EA', 'the bow at her blouse', 'A composed woman of thirty, hair neatly pinned, round spectacles, a pencil behind one ear, a blouse with a bow under a dark suit collar.'],
    casimir: ['#9FCFE6', 'his bow tie', 'A slight, quick man with slicked black hair (solid ink), a white jacket with brass buttons, a bow tie, a napkin over one shoulder. A smile that stops at the eyes.'],
    moritz: ['#F5D565', 'his whistle', 'A young guard in a peaked cap and a tunic buttoned to the throat, a whistle on a chain at his chest. Earnest, wide-eyed.'],
    greta: ['#F6C7A0', 'her little cap', 'A small gray-haired woman with a little attendant’s cap, reading glasses on a cord, an apron bib over a dark dress.'],
    ruth: ['#D3A8D6', 'her hat', 'A small, upright woman of eighty in a hat with one feather, a fur collar and a string of pearls. Bright, alert eyes.'],
    lotte: ['#8FD3D0', 'the paper gull on her lapel', 'A young schoolteacher, hair in a knot with a pencil through it, a hand-knitted cardigan, a folded paper gull pinned on her lapel.'],
    hugo: ['#E3C49F', 'his coat', 'A smooth man in a fedora tipped low on one side and a coat with the collar turned up, a pencil mustache, a pearl tie pin.']
  }],
  ['vigil', {
    dorcas: ['#DCC29C', 'her waistcoat', 'A broad, weathered woman of fifty in a man’s waistcoat over rolled sleeves, a horn spoon sticking out of her apron pocket. A face that gives nothing away.'],
    mallory: ['#DDE4EE', 'his clerical collar', 'A thin, fervent man of forty in black (solid ink coat), a white clerical collar, a scholar’s stoop, shadowed, sleepless eyes.'],
    ashdown: ['#B9C0CC', 'his cravat', 'A tall, heavy man of fifty with gray side-whiskers and a face like a shut door, a mourning coat buttoned to the throat (solid ink).'],
    honora: ['#E9CF8A', 'the locket at her throat', 'A small, upright woman in black silk (solid ink) and a widow’s cap, a locket at her throat, eyes lowered.'],
    tobit: ['#E3B07C', 'his smock', 'A short, broad old man in a flat cap and a tarred smock, a deeply lined face, hands like roots raised at the bottom of the frame.'],
    tansy: ['#F3CF6B', 'the candle flame', 'A thin, fierce girl of twelve with chopped-off hair and a man’s jacket too big for her, holding a lit candle up at the bottom of the frame.']
  }],
  ['deadair', {
    desmond: ['#C7B7EA', 'his silk cravat', 'A radio star of fifty-four, silver at the temples, a pencil mustache, shirtsleeves and a silk cravat. Pleased with himself.'],
    hollis: ['#ECC879', 'the stopwatch on its cord', 'A producer of forty-seven in rolled shirtsleeves and suspenders, spectacles pushed up on his forehead, a stopwatch on a cord round his neck.'],
    teddy: ['#F2919F', 'his long scarf', 'An announcer of twenty-six, all elbows and wavy hair, a long striped college scarf flung over one shoulder.'],
    winnie: ['#A6DCC0', 'her cardigan', 'An organist of sixty-one, small and straight-backed, white hair set in waves, half-moon spectacles on a chain, a cardigan with a cameo at the collar.'],
    vivian: ['#D9C08A', 'her fur hat', 'A woman of fifty, handsome and tired, in a round fur hat and a good black coat (solid ink), a charm bracelet at her raised wrist.'],
    pruitt: ['#A8C6F0', 'his tie', 'An agency man of forty-five, hair combed flat and shining (solid ink), a sharp suit, a tie, a smooth smile.']
  }],
  ['beacon', {
    hallam: ['#9FB8E0', 'his uniform jacket', 'A tall, spare superintendent of fifty-five in a uniform buttoned to the throat with brass buttons, a clipped gray mustache, a watch chain.'],
    jory: ['#EF9A7A', 'his guernsey', 'A square, weathered boatman of forty in a guernsey sweater under a short oilskin jacket.'],
    rook: ['#F2D16B', 'her sou’wester', 'A lean ornithologist of thirty-five in a sou’wester tied under her chin and a tweed coat, a field-glasses strap across her chest, a pencil behind her ear.'],
    beck: ['#F7B37A', 'his oilskin coat', 'A big, slow lifeboat coxswain of sixty in oilskins and a sou’wester, white stubble (a few dots), calm as a pier.'],
    dilys: ['#C9B4E6', 'her shawl', 'A woman of fifty with her hair pinned up and a shawl over a dark dress. Steady.'],
    amos: ['#E7A9A2', 'the blanket round his shoulders', 'A short, square lighthouse keeper of fifty-eight, a gray beard cut like a hedge, a small bruise on his forehead, a blanket round his shoulders.']
  }],
  ['numbers', {
    halvard: ['#9FB8D6', 'his knitted cap', 'A big fisherman of forty-five with a salt-gray beard and a knitted cap pulled down to his eyebrows, oilskins at the collar.'],
    tova: ['#F3D77A', 'her sweater', 'A thin girl of eight in a sweater too big for her, two tight braids, a stub of crayon behind one ear.'],
    dagny: ['#CDB8E0', 'her cardigan', 'A small, straight-backed woman of sixty-eight, white hair in a knot, spectacles on a chain, a cardigan buttoned to the throat.'],
    eskil: ['#DFE6EE', 'his collar', 'A tall, stooped priest of fifty-five in a cassock (solid ink) and a white collar, gray stubble, gentle, tired eyes.'],
    edda: ['#B9C6D3', 'her roll-neck sweater', 'A meteorologist of thirty-five, dark hair (solid ink) cut short and straight as a ruler, a roll-neck sweater.'],
    rune: ['#E8A87C', 'his duffel coat', 'A big, heavy man of fifty-two with a full gray beard and thick, untidy hair, a duffel coat with horn toggles. A kind, careful face.']
  }],
  ['likeness', {
    dimity: ['#D9C8E8', 'her frilled mob cap', 'A little stooped old woman of seventy, white hair under a big frilled mob cap, a knitted shawl crossed at the breast, a feather duster held up beside her shoulder. Kind, crinkled eyes.'],
    pim: ['#F3CF6B', 'the round goggles pushed up on her cap', 'A girl of ten with freckles drawn as a few dots, a flat cap with round brass goggles pushed up on it, a man’s waistcoat, a pencil behind one ear. Bright, quick eyes.'],
    tolley: ['#B9C0CC', 'the badge on his peaked cap', 'A big, slow, kind man of sixty in a watchman’s peaked cap with a round badge on the front, a heavy walrus mustache that hides his mouth, a greatcoat collar turned up.'],
    isabeau: ['#B9D6AE', 'the goggles hanging at her neck', 'A tall young woman of thirty, dark hair (solid ink) pinned up with a pencil stuck through it, a pair of round goggles hanging at her neck on a strap, a leather apron bib over a velvet coat.'],
    cottle: ['#E8A2A2', 'the carnation in his buttonhole', 'A big, glossy man of fifty with bushy side-whiskers and a bald, shining crown, a high starched collar and a white tie, a carnation in his buttonhole and a watch chain across his waistcoat. A bought smile.'],
    butler: ['#E9CF8A', 'its two round lamp eyes', 'A tall brass automaton: a smooth domed head like a polished kettle, two round glowing lamp eyes, a grille of short bars for a mouth, a bow tie at the neck of a tailcoat. No eyebrows, no nose.']
  }],
  ['longquiet', {
    juniper: ['#A9E6C9', 'the collar of its coveralls', 'A ship’s mind in the shape of a person of no particular age: short hair lifting as if under water, a sprig with three round berries behind one ear, plain coveralls with a wide collar. A clear, attentive, worried face.'],
    osric: ['#A9BCD8', 'his jacket', 'A big, round-shouldered man of fifty-nine, cropped beard, reading glasses hanging on a cord, a jacket with a patch at the shoulder. He looks a little past the viewer, half smiling.'],
    bexley: ['#F0B27A', 'her coveralls', 'A small, square woman of forty-six with a square jaw, black hair (solid ink) cut short and crooked by herself, coveralls with a wrench standing in the top pocket. A glare for a machine you can’t see.'],
    imogen: ['#CDD4DA', 'her cardigan', 'A long-faced, straight-backed woman of fifty-one, black hair (solid ink) with one white streak pinned up with a glass thermometer, a white coat open over a cardigan. Precise, cold, tired.'],
    caspian: ['#E9CF8A', 'the star patch on his jacket', 'A lean, charming man of forty-three, a dark ponytail (solid ink) over one shoulder, stubble as a few dots, a flight jacket with one round patch with a star in it. A very practiced smile.'],
    lettie: ['#A9D3A4', 'her head wrap', 'A broad, calm woman of fifty-four with a wide head wrap knotted at the front, a few tight curls escaping under it, round earrings, an apron with the handles of shears showing at the pocket.'],
    ingrid: ['#F3CF6B', 'the sun on her cuff', 'A small, very upright woman of fifty with short white hair, a high-collared captain’s jacket buttoned to the throat, one hand holding a cup at the bottom of the frame, a round sun embroidered on the cuff.']
  }],
  ['meridian', {
    abel: ['#B4566A', 'his cap', 'A tall man of sixty-three, straight as a rail. An elevator operator’s flat cap set a little to the left, a white mustache, a high collar and two rows of brass buttons. Kind, patient eyes.'],
    leonie: ['#9FB2CC', 'her dress', 'A small, very upright woman of sixty-one. Hair in a flawless knot on top, a high lace collar up to the chin, a closed locket on a chain. Chin level, eyes that have not slept.'],
    lisle: ['#CBB3DF', 'her shawl', 'A small old lady with white curls drawn as one scalloped outline and a ribbon tied in them, a knitted shawl to the chin. A sweet, dimpled smile and very bright, watchful eyes.'],
    thorne: ['#D9B25A', 'his vest', 'A man of forty-five built like a safe: a square jaw, a thick neck, hair oiled flat (solid ink), wide lapels, an unlit cigar in the corner of his mouth.'],
    bastien: ['#E8DCC0', 'his bow tie', 'A narrow man of fifty-two, black hair combed flat and parted in the middle (solid ink), a wing collar and a bow tie, a tailcoat, one eyebrow higher than the other, his head carried as if there were a tray on it.'],
    stroud: ['#A9C7B9', 'his tie', 'A pleasant, tired man of fifty-six, thin gray hair combed across, an old-fashioned collar and a wide tie, a stethoscope round his neck. The dots of his eyes are smaller than anybody else’s.'],
    ottilie: ['#6FAE86', 'her dress', 'A quick young woman of thirty-one, dark hair (solid ink) in one set wave over the forehead, a drop earring, bare shoulders and the straps of an evening dress. Her chin is lifted.']
  }],
  ['nutshell', {
    pike: ['#ECCA6C', 'the star on his chest', 'A broad, slow man of fifty-seven, hair cropped like a lawn (a flat top of short strokes), a wide weathered face, an overcoat with big lapels and one five-pointed star on it.'],
    grieve: ['#CFD6DC', 'his soft scarf', 'A tall, stooping man of fifty-one, hair receding at the temples, tired, kind eyes with one line under each, a soft scarf wrapped once and tucked into a dark overcoat (solid ink).'],
    nora: ['#DFE8EE', 'the bib of her apron', 'A square, upright woman of sixty-one, hair pulled back into a tight bun, a plain high collar, a starched apron bib with two straps. Lips just parted, as if she were counting.'],
    ezekiel: ['#F0C987', 'the flat pencil behind his ear', 'A long, spare old man of seventy with a full white beard and shaggy eyebrows, a flat carpenter’s pencil behind one ear, a checked shirt (a few crossing lines) under an apron strap.'],
    everett: ['#A9D3A0', 'the eyeshade on his forehead', 'A thin, stooping man of forty-four, sandy hair going back at the temples, a banker’s eyeshade pushed up on his forehead, a collar and tie under a suit cut for somebody wider.'],
    philippa: ['#C3DAF2', 'the neck of her nightgown', 'A small, quick woman of thirty-eight, dark curls (solid ink) coming down out of their pins on one side, a man’s cardigan over a round-necked nightgown. On the point of laughing or crying.'],
    jude: ['#ECC879', 'the stopwatch at his chest', 'A slim young man of twenty-four, very straight, close-cropped tight curls (solid ink), round spectacles, a white collar under a knitted vest, a stopwatch hanging on a cord. Polite, unreadable.']
  }],
  ['vanishing', {
    dot: ['#E8B4B8', 'her pillbox cap', 'A thin girl of fourteen, hair scraped straight back, a round pillbox cap on a chin strap, a tunic with two rows of buttons that was made for somebody bigger, the strap of a program tray round her neck. Nothing gets past her.'],
    cosmo: ['#C9A227', 'the marigold in his buttonhole', 'A heavy, handsome man of forty-four, oiled hair (solid ink) with a pale streak at the temple, a waxed mustache with turned-up points, a dinner jacket and a bow tie, a marigold in his buttonhole. A smile he can’t put down.'],
    barnaby: ['#9FB0C4', 'his checked vest', 'A broad, heavy man of fifty-seven, a bald crown and bushy side whiskers, a loud checked vest (a few bold crossing lines) with a watch chain across it. A wide smile that has been on for twenty-two years.'],
    brill: ['#8FA5B8', 'his cape', 'A compact, weathered police sergeant of forty-five, short hair flattened by the helmet under his arm, a buttoned tunic and a short cape with a chain clasp, a notebook held up at the bottom of the frame.'],
    harriet: ['#8E9B7E', 'her cardigan', 'A spare, upright woman of thirty-four, hair pinned flat with a center parting, a pencil behind one ear, a man’s cardigan open over a plain blouse, a small watch pinned to it. She is listening for something.'],
    marguerite: ['#D9C3E2', 'her spangled bodice', 'A slight young woman of twenty-two, dark hair (solid ink) in a low knot with one curl loose at the temple, a plain shawl slipping off a spangled bodice (a few dots). Large, careful eyes.'],
    ignatius: ['#C7A98B', 'his apron', 'A lean, stooping man of sixty-one, cropped hair, round spectacles pushed up on his forehead, a stub of chalk behind his right ear, a collarless shirt under a long bibbed apron.'],
    plum: ['#B8C9BF', 'his vest', 'A small, round man of seventy in a flat cap (solid ink), bushy side whiskers, a buttoned vest, a pencil on a string round his neck, the two ears and closed eyes of a big sleeping cat at the bottom of the frame.']
  }],
  ['knell', {
    garrow: ['#E9C77A', 'the brass scale hanging at his waistcoat', 'A round, comfortable man of fifty-five with a round, smooth face and short side whiskers (a few lines), a bowler hat, a buttoned waistcoat under a wide coat, a small hanging scale with a hook where a watch chain would be. A kind, measuring smile.'],
    kit: ['#EC8E8E', 'his wound muffler', 'A boy of fourteen with a long face and ears that stick out, a flat cap askew on hair in wet points, a coat collar far too big for him, a muffler, one short cut drawn straight through his left eyebrow (on the right of the picture). Frightened eyes, looking to one side.'],
    hale: ['#F0D67A', 'his sou’wester', 'A boatswain of fifty-seven with a long, clean-shaven, weathered face under a sou’wester tied under the chin, the collar of an oilskin coat, a scar drawn as one straight line through his left eyebrow (on the right of the picture). He looks past the viewer.'],
    strake: ['#B9CFA6', 'his wound scarf', 'A thin man of forty-eight, wisps of hair round a bald crown, round spectacles pushed up on his forehead, a scarf wound twice over a cardigan, a round magnifying glass held up at the bottom of the frame. Eager and cold.'],
    loam: ['#F3CF6B', 'the little account book in her breast pocket', 'A very neat, straight-backed woman of fifty-five, short hair cropped like a boy’s (a few strokes of gray), a plain coat buttoned to the neck with one breast pocket, a thin dark cord round her neck. Bright, exact eyes and the beginning of a smile. The same face as tansy-graphic.png of the vigil story, grown up.'],
    krist: ['#B8C8DC', 'his thick knitted collar', 'A very old man of ninety-five, bald, with a long face full of lines and big ears that stick out, a thick knitted collar up to his chin, a scar drawn as one straight line through his left eyebrow (on the right of the picture). Eyes lowered, watching a flame. The same face as kit-graphic.png and hale-graphic.png, old.'],
    oldtansy: ['#F3CF6B', 'the pencil behind her ear', 'A tiny old woman of ninety-three, white hair cropped short as a boy’s (a few loose strokes), wrinkles as a few short lines, a man’s jacket too big for her over the round neck of a nightgown, a pencil behind one ear. Very bright eyes. The same face as tansy-graphic.png of the vigil story, old.'],
    r_thirteen: ['#E6A3A3', 'the striped grip of the bell rope', 'An emblem in place of a portrait: four plain round heads and shoulders in a row, seen from behind, under one bell rope that comes down in the middle with a thick striped grip on it.'],
    r_kit: ['#EC8E8E', 'the muffler of the first', 'An emblem in place of a portrait: the same long face three times, overlapping like fanned cards: a boy in a flat cap and muffler, a man in a sou’wester, a bald old man; one short line through the left eyebrow of each.'],
    r_her: ['#F3CF6B', 'the slate on her knees', 'An emblem in place of a portrait: a girl with chopped-off hair and a jacket too big for her, seen from the side, sitting with her knees drawn up and a slate on them, one wrist held up by a loop of rope from above.'],
    r_bell: ['#A9CDB0', 'the bell', 'An emblem in place of a portrait: one church bell swung over to the side, its clapper showing, three short curved lines of sound on either side of it. No face, no rope, no hand.'],
    r_us: ['#F5D98A', 'the three window panes', 'An emblem in place of a portrait: three small windows side by side, one with a pointed top, one round, one square, in each the plain outline of a head with one hand held to the ear, and one thin dashed line joining the three.']
  }],
  ['quartet', {
    felix: ['#E6A9A0', 'his fingerless gloves', 'A thin, straight man of fifty-four with a long face and gray hair to his collar in wet strands, a wide velvet coat collar (solid ink). The neck and scroll of a violin stand up before one shoulder, a gloved hand with bare fingertips around it. One eyebrow up, about to say something funny.'],
    dovey: ['#B7D3C2', 'the lozenge tin in his hand', 'A thin, soft man of fifty-two, hair combed flat over a high forehead, a pencil behind each ear, a buttoned vest over shirtsleeves, a small flat tin held up at the bottom of the frame. Worried eyebrows.'],
    fairfax: ['#C9B3E0', 'the ribbon at his neck', 'A handsome man of fifty-two, hair swept back with a pale streak at each temple, a white wing collar and shirt front between dark lapels (solid ink), a small medal on a ribbon. Heavy-lidded, very tired eyes.'],
    char: ['#AFC3D6', 'the bib of her apron', 'A woman of forty-five who looks older: gray hair pinned up anyhow with a pencil stuck through it, sleeves rolled up, a coarse apron with a bib and two straps. Closed mouth, watchful eyes.'],
    ada: ['#F0C27A', 'her violin', 'The same woman as char-graphic.png: the same gray hair with the same pencil through it, sitting very straight, no apron, a violin under her chin with its edge against her teeth. Her eyes closed.']
  }]
];

// drawn already, but not as the story describes them
var AGAIN = ['numbers/rune'];
var SUFFIX = '-graphic', out = [], n = 0, names = [];
function file(dir, k) { names.push(k + SUFFIX + '.png'); return dir + '/avatars/' + k + SUFFIX + '.png'; }
out.push('THE KEEPERS OF FORGOTTEN THINGS — CHAT PORTRAITS, GRAPHIC STYLE');
out.push('');
out.push('An alternative to the painted <story>/people/<id>.png portraits: these match the drawings the chat uses now.');
out.push('File names: <story>/avatars/<id>-graphic.png (and shared/avatars/stranger-graphic.png). Every name ends in');
out.push('-graphic, so no file here has the same name as a painted one, even when they are all saved in one folder.');
out.push('');
out.push('Every portrait, exactly:');
out.push('- 512×512 PNG, square. The game crops it to a circle and shows it at 22 to 72 px (the chat, the suspects, the board),');
out.push('  and larger only where a person has no painted portrait, so it must read at thumbnail size.');
out.push('- Background: flat cream #F4EFE6 filling the whole square. No gradient, vignette, frame, or drawn circle.');
out.push('- Framing: head and shoulders, facing the viewer or turned slightly. Top of the head (or hat) about 12% from the top,');
out.push('  chin at about 58%, shoulders running off the bottom edge. Keep everything that matters inside the center circle,');
out.push('  at least 8% in from its edge.');
out.push('- Line: one ink color, #2B2723, a uniform 12 px line with round ends and joins, clean vector curves.');
out.push('  No sketchiness, hatching, or varying line weight.');
out.push('- Color: exactly one flat fill, in the person’s accent color, on the one thing named in their line. Everything else');
out.push('  is unfilled line work on the cream. Dark hair, black coats, and black hats may be solid ink where the line says so.');
out.push('  No shading, highlights, texture, or blush.');
out.push('- Face: minimal. Eyes are small solid dots, or short curves where they are closed or downcast; the nose is one short');
out.push('  line; the mouth is one small line. No irises, lashes, or teeth.');
out.push('- Simplify each person to one or two signature shapes (a hat, a bun, a braid, spectacles, a mustache), drawn bold');
out.push('  enough to recognize at 40 px. Leave out any prop too small to read.');
out.push('- No lettering, numbers, or logos unless the line asks for them. No border, signature, or watermark.');
out.push('- Draw the whole set at the same scale and line weight, so the portraits sit together.');

PEOPLE.forEach(function (st) {
  var id = st[0], S = require(D + (id === 'ambry' ? 'keepers-story.js' : 'keepers-story-' + id + '.js'));
  var have = Object.keys(st[1]), want = Object.keys(S.npcs || {}).filter(function (k) { return !LENT.paid(id + '/avatars/' + k + SUFFIX); });
  var missing = want.filter(function (k) { return have.indexOf(k) < 0; }), extra = have.filter(function (k) { return want.indexOf(k) < 0; });
  if (missing.length || extra.length) { console.error(id + ': missing ' + missing.join(', ') + '; not in the story ' + extra.join(', ')); process.exit(1); }
  out.push('');
  out.push('== ' + S.title);
  want.forEach(function (k) {
    var p = S.npcs[k], a = st[1][k]; n++;
    out.push(file(id, k) + ' — ' + p.name + (AGAIN.indexOf(id + '/' + k) >= 0 ? ' (again)' : '') + ' · accent ' + a[0] + ' on ' + a[1] + ' — ' + a[2]);
  });
});
out.push('');
out.push('== Shared');
out.push(file('shared', 'stranger') + ' — Somebody you haven’t met yet · no accent — A head-and-shoulders figure in a coat with the collar turned up, the face left blank (no eyes, nose, or mouth), drawn in the same line as everyone else.');
out.splice(1, 0, n + ' people and 1 stranger');

// no two files may share a name, here or with the painted list (IMAGES.txt), even in different folders
var painted = (fs.readFileSync(path.join(__dirname, 'IMAGES.txt'), 'utf8').match(/^[a-z]+\/[^ ]+\.png/gm) || []).map(function (f) { return f.split('/').pop(); });
var clash = names.filter(function (f, i) { return names.indexOf(f) !== i || painted.indexOf(f) >= 0; });
if (!painted.length || clash.length) { console.error(painted.length ? 'file names used twice: ' + clash.join(', ') : 'IMAGES.txt has no file names'); process.exit(1); }
console.log(out.join('\n'));
