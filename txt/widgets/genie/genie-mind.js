/* The genie's mind: what it knows, which question it asks next, when it dares to guess, and what it
 * answers when you do the asking. No page needed: node txt/widgets/genie/genie.test.js
 *
 * What it knows comes in parts (genie-animals.js, genie-people.js …), each { id, qs, ents }: two texts.
 *   qs    = Group title
 *         tag | {Does} have a tail? | more words to find the question by | fuzzy
 *         > mammal : animal furry          what has the first tag has the others, too
 *   ents  @ animal mammal legs4 tail       everything below has these tags, until the next @
 *         a dog / puppy / hound | 5 | s3-4 pet barks ~farm ?swim -tail
 * A line is: the name as it is said (with its article), other names; how often people think of it (1 to 5);
 * its tags. "~" is partly or sometimes, "?" is nobody can say, "-" takes one of the @ line away. A tag that
 * isn't there means no. s0 to s9 is the size: 0 can't be seen, 1 a coin, 2 a hand, 3 a backpack, 4 a person,
 * 5 a car, 6 a bus, 7 a house, 8 a stadium, 9 a country.
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;

  // =========================================================================
  // What every part uses
  // =========================================================================
  const KINDS = {
    animal: 'animal alive touch moves face',
    plant: 'plant alive touch',
    food: 'food touch',
    thing: 'made touch',
    place: 'place touch ?made',
    person: 'someone person human alive one face legs moves s4 ?touch ?furry ?noise ?old1000 ?old1900 ?modern ?nature',
    character: 'someone madeup one face ~moves ?made ?alive ?touch ?noise ?old1000 ?old1900 ?modern',
    idea: '',
    work: 'work made ?touch ?one',
    body: 'body touch ~alive'
  };
  const CORE = {
    id: 'core',
    qs: `
= What is it?
animal | {Is} an animal, real or made up? | creature beast pet
someone | {Is} somebody, with a name of {its} own? | who person character
person | {Is} a real person, living or dead? | people man woman celebrity star
human | {Is} human? | person people man woman
madeup | {Is} made up, from a story or a legend? | fiction fictional fantasy character imaginary not real
alive | {Is} alive, or {was} once? | living dead organism
plant | {Is} a plant, or a part of one? | grows tree flower vegetable leaf botany
eat | Do people eat {it}? | food edible meal tasty
drink | Do people drink {it}? | beverage thirsty
place | {Is} a place you could go to? | where location country city building visit
made | {Is} made by people? | man-made manufactured built artificial invented
touch | Could you touch {it}? | physical object solid thing abstract idea
one | Is there only one of {it} in the whole world? | unique single only | dry
work | {Is} a film, a show, a book, a song, a picture or a game? | movie title art story
brand | {Is} a brand or a company? | firm logo business
body | {Is} a part of the body? | organ limb human
= Size and shape
pocket | {Does} fit in a pocket? | small tiny little size
hand | Can you lift {it} with one hand? | light weight heavy carry size
big1 | {Is} bigger than a person? | large size tall
big2 | {Is} bigger than a car? | large size huge
big3 | {Is} bigger than a house? | large size huge giant
round | {Is} round? | ball circle disk sphere wheel shape
long | {Is} long and thin? | shape stick narrow
flat | {Is} flat? | shape thin sheet
point | {Does} have a point or a sharp edge? | sharp pointed cut blade
soft | {Is} soft? | fluffy hard feel
shiny | {Is} shiny? | glitter polished gleam
clear | Can you see through {it}? | transparent
= Colors
red | Is red one of {its} main colors? | color
orange | Is orange one of {its} main colors? | color
yellow | Is yellow one of {its} main colors? | color blond
green | Is green one of {its} main colors? | color
blue | Is blue one of {its} main colors? | color
purple | Is purple one of {its} main colors? | color violet
pink | Is pink one of {its} main colors? | color
brown | Is brown one of {its} main colors? | color tan
black | Is black one of {its} main colors? | color dark
white | Is white one of {its} main colors? | color
gray | Is gray one of {its} main colors? | color grey
gold | {Is} golden or silvery? | color silver gold metal
colorful | {Does} come in all sorts of colors? | color any
= Parts
legs | {Does} have legs? | feet limbs walk
legs4 | {Does} have exactly four legs? | feet limbs
furry | {Does} have fur or hair? | hairy fluffy
tail | {Does} have a tail? |
wings | {Does} have wings? | fly feathers
horns | {Does} have horns or antlers? |
face | {Does} have a face? | eyes mouth nose head
stripes | {Does} have stripes or spots? | pattern dots
= What it does
fly | {Can} fly? | air wings
water | {Is} at home in the water, or used on it? | swim sea lake river fish boat
moves | {Does} move by {itself}? | walk run motion
noise | {Does} make a noise? | loud sound hear quiet
light | {Does} give off light? | shine lamp glow bright
hot | {Is} hot, or {does} get hot? | warm heat fire temperature
cold | {Is} cold? | ice cool temperature
wet | {Is} wet or liquid? | water fluid
smell | {Does} have a strong smell? | scent odor stink
danger | Could {they} kill you? | dangerous deadly poison harm hurt
= What it is made of
metal | {Is} made mostly of metal? | iron steel material
wood | {Is} made mostly of wood? | material
glass | {Is} made of glass, at least in part? | material
plastic | {Is} made mostly of plastic? | material
cloth | {Is} made of cloth, wool or yarn? | fabric cotton material textile
paper | {Is} made of paper or cardboard? | material
stone | {Is} made of stone, brick or clay? | rock concrete material ceramic
= What people do with it
electric | {Does} need electricity or a battery? | power plug electronic
wheels | {Does} have wheels? | roll
engine | {Does} have an engine or a motor? | machine
screen | {Does} have a screen? | display
worn | Do people wear {it}? | clothes clothing
held | Do you hold {it} in your hand to use {it}? | hands handheld
opens | {Does} open and close? | lid door
holds | Do you put other things in {it}? | container store box
tool | {Is} a tool? | repair build workshop
weapon | {Is} a weapon, or used as one? | fight kill war hunt
toy | {Is} something to play with? | fun game kids
clean | {Is} used to get things or people clean? | wash hygiene soap
cook | {Is} used for cooking or at the table? | kitchen eating utensil
sit | Can you sit or lie on {it}? | seat rest sleep furniture
write | {Is} used for writing or drawing? | pen paper art
read | {Is} something to read? | text book letters
travel | Do people use {it} to get from one place to another? | transport vehicle ride
talk | Do people use {it} to send each other messages? | communicate phone mail
measure | {Does} measure or show something, like time or weight? | gauge clock scale
deco | {Is} mostly there to look nice? | decoration pretty ornament
= Where
home | Would you find {it} in most homes? | house household indoors
kitchen | Would you find {it} in a kitchen? | cook room
bath | Would you find {it} in a bathroom? | wash room
bedroom | Would you find {it} in a bedroom? | sleep room
office | Would you find {it} in a school or an office? | desk work classroom
garden | Would you find {it} in a garden or a park? | yard outdoors lawn
farm | Would you find {it} on a farm? | country barn field
street | Would you see {it} on a city street? | town road outdoors
shop | Could you buy {it} in a supermarket? | store grocery buy
forest | Would you find {it} in a forest? | woods trees
sea | {Does} have to do with the sea? | ocean beach ship water
desert | Would you find {it} in a desert? | dry sand
snow | {Does} have to do with ice and snow? | cold winter arctic polar
tropic | {Does} come from the tropics or the jungle? | warm rainforest hot
mountain | {Does} have to do with mountains? | hills climb high
sky | Would you see {it} in the sky? | air above clouds
space | {Does} have to do with outer space? | planet star astronaut
= When
old1000 | {Was} around a thousand years ago? | ancient history medieval age | dry
old1900 | {Was} around in the year 1900? | history age old | dry
modern | {Has} only been around for the last fifty years? | new recent invention age | dry
daily | Do most people use or see {it} nearly every day? | common everyday often
night | {Does} have to do with the night? | dark evening sleep
winter | {Does} have to do with winter? | cold season
summer | {Does} have to do with summer? | warm season vacation
christmas | {Does} have to do with Christmas? | holiday december
halloween | {Does} have to do with Halloween? | holiday october spooky
party | {Does} have to do with parties or weddings? | celebrate birthday holiday
= Who and what for
kids | {Is} mostly for children? | child baby young
pricey | {Does} cost more than a thousand dollars? | expensive price money
cheap | Could a child buy {it} with pocket money? | price cost
liked | Do most people like {it}? | good nice love | fuzzy
fast | {Is} fast? | speed quick run | fuzzy
strong | {Is} strong? | power muscles | fuzzy
clever | {Is} known for being clever? | smart wise brain intelligent | fuzzy
funny | {Is} funny? | laugh joke humor comedy | fuzzy
scary | {Is} scary? | fear horror frightening creepy | fuzzy
cute | {Is} cute? | sweet adorable | fuzzy
music | {Does} have to do with music? | song instrument singer band
sport | {Does} have to do with sports? | athlete game ball exercise
health | {Does} have to do with doctors or staying healthy? | medicine hospital sick
school | {Does} have to do with learning? | teacher student education
science | {Does} have to do with science? | research physics biology chemistry
money | {Does} have to do with money? | rich bank pay
war | {Does} have to do with war or fighting? | battle army soldier
rule | {Does} have to do with ruling a country? | king queen president politics royal government
faith | {Does} have to do with religion? | church god temple holy
love | {Does} have to do with love? | romance heart
magic | {Does} have to do with magic? | wizard spell supernatural
crime | {Does} have to do with crime? | police thief detective murder
food | {Does} have to do with cooking or eating? | meal kitchen
fashion | {Does} have to do with fashion or beauty? | clothes style makeup
nature | {Does} have to do with nature? | outdoors wild environment
= Known from
film | {Is} known from a film? | movie cinema
tv | {Is} known from television? | show series
book | {Is} known from a book? | novel literature reading
game | {Is} known from a game or a video game? | play console
comic | {Is} known from comics or cartoons? | animation drawn anime
disney | {Does} have to do with Disney? | film cartoon
tale | {Is} from a fairy tale? | story grimm
myth | {Is} from an old myth or legend? | greek gods legend
= Which part of the world
us | Do you link {it} with the United States? | america american country
uk | Do you link {it} with Britain? | england english british scotland wales country
ie | Do you link {it} with Ireland? | irish country
fr | Do you link {it} with France? | french paris country
it | Do you link {it} with Italy? | italian rome roman country
es | Do you link {it} with Spain or Portugal? | spanish portuguese country
de | Do you link {it} with Germany, Austria or Switzerland? | german austrian swiss country
nl | Do you link {it} with the Netherlands or Belgium? | dutch belgian holland country
nordic | Do you link {it} with Scandinavia? | sweden norway denmark finland iceland nordic viking country
greece | Do you link {it} with Greece? | greek country
russia | Do you link {it} with Russia or Eastern Europe? | russian polish country
europe | Do you link {it} with Europe? | european continent
japan | Do you link {it} with Japan? | japanese country
china | Do you link {it} with China? | chinese country
india | Do you link {it} with India? | indian country
asia | Do you link {it} with Asia? | asian continent
mideast | Do you link {it} with the Middle East? | arab turkey israel iran country
egypt | Do you link {it} with Egypt? | egyptian pharaoh country
africa | Do you link {it} with Africa? | african continent
mexico | Do you link {it} with Mexico? | mexican country
latin | Do you link {it} with Latin America? | south america brazil argentina caribbean continent
canada | Do you link {it} with Canada? | canadian country
aus | Do you link {it} with Australia or New Zealand? | australian country
= People and characters
woman | {Is} a woman or a girl? | female she lady
man | {Is} a man or a boy? | male he
child | {Is} a child or a teenager? | young kid baby
aged | Do you picture {it} as old? | elderly grandfather grandmother age
living | {Is} still alive today? | living dead now
era1 | Did {they} live before the year 1000? | ancient antiquity age when
era2 | Did {they} live before 1800? | history age when
era3 | Did {they} live in the 1800s? | history century age when
era4 | {Was} famous in the 1900s? | history century age when
era5 | Did {they} become famous after the year 2000? | recent modern new when
blond | {Does} have blond hair? | hair yellow
redhair | {Does} have red hair? | hair ginger
darkhair | {Does} have dark hair? | hair black brown
bald | {Is} bald? | hair head
beard | {Does} have a beard or a mustache? | hair face
glasses | {Does} wear glasses? | eyes
hat | {Does} wear something on {its} head? | hat helmet crown cap
costume | {Does} wear a mask, a cape or a costume? | clothes disguise
sings | {Is} known for singing? | singer song voice band music
plays | {Does} play a musical instrument? | music guitar piano band
actor | {Is} an actor? | actress film movie
director | {Does} make films or shows? | director producer movie
host | {Does} have a show of {its} own on television? | talk presenter
comedian | {Does} make people laugh for a living? | comedy funny clown
dances | {Is} known for dancing? | dancer ballet
writer | {Does} write books, plays or poems? | author poet novelist
painter | {Does} paint, draw or make sculptures? | artist
scientist | {Is} a scientist or an inventor? | science research physics discovery
explorer | {Is} an explorer or a great traveler? | discover voyage adventure
astronaut | {Has} been in space? | astronaut cosmonaut moon
athlete | {Is} an athlete? | sport player champion
leader | {Does} lead a country or a people? | president king queen chief emperor ruler
royal | {Is} a king, a queen, a prince or a princess? | crown throne noble
president | {Was} ever president or prime minister? | politics government
soldier | {Is} a soldier, a knight or a fighter? | army war battle warrior
thinker | {Is} a philosopher or a religious teacher? | wise faith saint
business | {Is} known for business? | company rich founder boss
detective | {Does} solve crimes? | police mystery clues
outlaw | {Does} break the law? | thief pirate robber gangster criminal
violent | {Was} assassinated or executed? | murdered killed death
= Characters
hero | {Is} the main character of the story? | lead star protagonist
villain | {Is} one of the bad ones? | evil enemy bad
sidekick | {Is} the friend or helper of somebody more famous? | partner assistant
powers | {Does} have powers no human has? | superhero superpower magic strength
super | {Is} a superhero, or up against one? | marvel dc comics cape
drawn | {Is} drawn or animated rather than played by an actor? | cartoon animation
anime | {Is} from Japan: from anime, manga or a Japanese game? | japanese
robot | {Is} a robot or a machine? | android computer
alien | {Is} from another planet? | extraterrestrial space
undead | {Is} a ghost, a vampire or something else that should be dead? | zombie spirit skeleton
monster | {Is} a monster? | creature beast scary
toyc | {Is} a toy or a doll that came to life? | plush puppet
talking | {Is} an animal that talks? | speak
tiny | {Is} much smaller than a person? | little small dwarf
giant | {Is} much bigger than a person? | huge tall
gang | {Is} part of a team, a gang or a family everybody knows? | group crew friends
catch | {Is} known for something {they} always say? | catchphrase saying quote
= Kinds of animals
mammal | {Is} a mammal, or like one? | animal warm milk
bird | {Is} a bird, or like one? | animal feathers beak
fish | {Is} a fish, or like one? | animal scales
reptile | {Is} a reptile, or like one? | animal lizard snake scales turtle dinosaur
insect | {Is} an insect or a spider, or like one? | animal bug crawl
dogk | {Is} a dog or a wolf, or like one? | animal canine fox
catk | {Is} a cat, big or small, or like one? | animal feline lion tiger
bearish | {Is} a bear, or like one? | animal
horsek | {Is} a horse or a donkey, or like one? | animal pony zebra
mousek | {Is} a mouse or another rodent, or like one? | animal rat squirrel hamster
apek | {Is} a monkey or an ape, or like one? | animal chimpanzee gorilla
= The name
n2 | Is {its} name more than one word? | letters spelling | late
nam | Does {its} name begin with a letter from A to M? | letters spelling alphabet first initial | late
nlong | Does {its} name have more than six letters? | letters spelling long short | late
nvow | Does {its} name begin with a vowel? | letters spelling first initial | late
> fr : europe
> it : europe
> es : europe
> de : europe
> nl : europe
> uk : europe
> ie : europe
> nordic : europe
> greece : europe
> russia : europe
> japan : asia
> china : asia
> india : asia
> egypt : africa
> mexico : latin
> legs4 : legs
> mammal : animal
> bird : animal wings
> fish : animal water
> reptile : animal
> insect : animal
> dogk : mammal furry tail
> catk : mammal furry
> bearish : mammal furry
> horsek : mammal furry tail
> mousek : mammal furry
> apek : mammal furry
> person : human
> royal : rule
> leader : rule
> president : leader rule
> sings : music
> plays : music
> athlete : sport
> scientist : science
> soldier : war
> thinker : clever
> detective : crime clever
> outlaw : crime
> super : comic costume
> undead : scary
> monster : scary
> astronaut : space
> actor : film
> giant : big1
> old1000 : old1900
> disney : film
> christmas : winter
`,
    ents: ''
  };
  const SIZES = ['pocket', 'hand', 'big1', 'big2', 'big3'];
  const AUTO = ['n2', 'nam', 'nlong', 'nvow'];

  // =========================================================================
  // From the texts to a table
  // =========================================================================
  const NO = 0, SOFT = 1, PART = 2, OPEN = 3, YES = 4;
  const strip = n => n.replace(/^(a pair of|an?|the|some)\s+/, ''), bare = n => n.replace(/^(a pair of|an?|the|some)\s+/i, '');   // (a capital The belongs to the name)
  const plain = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const slug = n => plain(bare(n)).replace(/ /g, '-');
  const lines = t => String(t || '').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('//'));

  // One part → { qs: [{ tag, text, words, group, fuzzy, late }], gives: Map, ents: [{ name, also, pop, tags: Map(tag → value) }], bad: [texts] }
  function parse(P) {
    const out = { id: P.id, qs: [], gives: [], ents: [], bad: [] };
    let group = '', base = [];
    for (const l of lines(P.qs)) {
      if (l[0] === '=') { group = l.slice(1).trim(); continue; }
      if (l[0] === '>') { const [a, b] = l.slice(1).split(':'); if (!b) out.bad.push(l); else out.gives.push([a.trim(), b.trim().split(/\s+/)]); continue; }
      const c = l.split('|').map(x => x.trim());
      if (c.length < 2 || !/^[a-z][a-z0-9.]*$/i.test(c[0]) || !/\?$/.test(c[1])) { out.bad.push(l); continue; }
      const f = (c[3] || '').split(/\s+/);
      out.qs.push({ tag: c[0], text: c[1], words: c[2] || '', group, part: P.id, fuzzy: f.includes('fuzzy'), late: f.includes('late'), dry: f.includes('dry'), also: f.filter(x => x.startsWith('in.')).map(x => x.slice(3)) });
    }
    for (const l of lines(P.ents)) {
      if (l[0] === '@') { base = l.slice(1).trim().split(/\s+/).filter(Boolean); continue; }
      const c = l.split('|').map(x => x.trim());
      if (c.length !== 3 || !/^[1-5]$/.test(c[1])) { out.bad.push(l); continue; }
      const names = c[0].split(' / ').map(x => x.trim()).filter(Boolean);
      out.ents.push({ name: names[0], also: names.slice(1), pop: +c[1], raw: base.concat(c[2].split(/\s+/).filter(Boolean)), part: P.id });
    }
    return out;
  }

  // The tags of one line, the later ones win; what they bring along only where nothing else is said.
  function tagsOf(raw, gives, bad) {
    const t = new Map(); let kind = '', size = null;
    for (const w of raw) {
      const m = /^([~?-]?)(.+)$/.exec(w), sz = /^s(\d)(?:-(\d))?$/.exec(m[2]);
      if (sz) { size = [+sz[1], +(sz[2] || sz[1])]; continue; }
      if (!m[1] && KINDS[m[2]] != null && !kind) kind = m[2];
      t.set(m[2], m[1] === '~' ? PART : m[1] === '?' ? OPEN : m[1] === '-' ? NO : YES);
    }
    if (!kind) { bad.push('no kind: ' + raw.join(' ')); kind = 'thing'; }
    const add = (w, own) => {
      const m = /^([~?-]?)(.+)$/.exec(w), sz = /^s(\d)/.exec(m[2]);
      if (sz) { size = size || [+sz[1], +sz[1]]; return; }
      if (t.has(m[2])) return;
      t.set(m[2], m[1] === '~' ? PART : m[1] === '?' ? OPEN : m[1] === '-' ? NO : YES); if (!m[1]) more.push(m[2]);
    };
    const more = [...t].filter(x => x[1] === YES).map(x => x[0]);
    for (let i = 0; i < more.length; i++) (gives.get(more[i]) || []).forEach(add);
    const n = more.length; KINDS[kind].split(' ').filter(Boolean).forEach(add);
    for (let i = n; i < more.length; i++) (gives.get(more[i]) || []).forEach(add);
    return { kind, size, tags: t };
  }

  // Long work comes as steps: run(steps) does it at once, slices(steps, ms) lets the page breathe in between
  const run = it => { for (;;) { const r = it.next(); if (r.done) return r.value; } };
  const slices = (it, ms) => new Promise((ok, no) => { const go = () => { try { const t = Date.now(); for (;;) { const r = it.next(); if (r.done) return ok(r.value); if (Date.now() - t >= (ms || 8)) break; } setTimeout(go, 0); } catch (e) { no(e); } }; go(); });

  // parts → what it knows: { ents, qs, V (a column of answers per question), at(tag), of(slug) }
  const build = (parts, own) => run(building(parts, own));
  function* building(parts, own) {
    const all = [], bad = [], qs = [], qAt = new Map(), gives = new Map(), ents = [], eAt = new Map(), unknown = new Map();
    for (const P of [CORE].concat(parts || [])) { all.push(parse(P)); yield; }
    for (const p of all) {
      p.bad.forEach(l => bad.push(p.id + ': cannot read "' + l.slice(0, 90) + '"'));
      p.gives.forEach(([a, b]) => gives.set(a, (gives.get(a) || []).concat(b)));
      for (const q of p.qs) { if (qAt.has(q.tag)) { bad.push(p.id + ': question ' + q.tag + ' is there twice'); continue; } qAt.set(q.tag, qs.length); qs.push(q); }
    }
    for (const p of all) for (const e of p.ents) {
      const id = slug(e.name); if (eAt.has(id)) { bad.push(p.id + ': ' + e.name + ' is there twice'); continue; }
      if (ents.length % 64 === 0) yield;
      const x = tagsOf(e.raw, gives, bad); eAt.set(id, ents.length);
      ents.push({ id, name: e.name, also: e.also, pop: e.pop, part: e.part, kind: x.kind, size: x.size, tags: x.tags });
    }
    const mine = (own && own.things) || [], asks = (own && own.asks) || [];
    for (const a of asks) if (!qAt.has(a.id)) { qAt.set(a.id, qs.length); qs.push({ tag: a.id, text: a.text, words: '', group: 'What you taught it', part: 'own', fuzzy: false, late: false, own: true }); }
    for (const m of mine) { const id = slug(m.name); if (!id || eAt.has(id)) continue; eAt.set(id, ents.length); ents.push({ id, name: m.name, also: [], pop: 4, part: 'own', kind: m.kind || 'thing', size: null, tags: null, own: m }); }
    const N = ents.length, V = new Uint8Array(N * qs.length), partOf = qs.map(q => q.part);
    for (let q = 0; q < qs.length; q++) { const a = q * N, P = partOf[q], also = qs[q].also || []; if (P === 'own') V.fill(OPEN, a, a + N); else for (let i = 0; i < N; i++) V[a + i] = ents[i].own ? OPEN : P === 'core' || P === ents[i].part || also.includes(ents[i].part) ? NO : SOFT; if (q % 32 === 31) yield; }
    for (let i = 0; i < N; i++) {
      const e = ents[i]; if (i % 64 === 63) yield;
      const put = (tag, v) => { const q = qAt.get(tag); if (q != null) V[q * N + i] = v; };
      const forms = [...new Set([e.name].concat(e.also || []).flatMap(n => [strip(n), bare(n)]))], each = f => { const s = new Set(forms.map(f)); return s.size > 1 ? OPEN : s.has(true) ? YES : NO; };
      const first = w => plain(w)[0] || 'z';
      put('n2', each(w => / /.test(plain(w)))); put('nam', each(w => first(w) <= 'm')); put('nlong', each(w => plain(w).replace(/ /g, '').length > 6)); put('nvow', each(w => 'aeiou'.includes(first(w))));
      if (e.own) { Object.entries(e.own.says || {}).forEach(([tag, v]) => put(tag, v)); continue; }
      for (const [tag, v] of e.tags) { if (tag === e.kind && !qAt.has(tag)) continue; if (!qAt.has(tag)) { unknown.set(tag, (unknown.get(tag) || []).concat(e.name)); continue; } put(tag, v); }
      if (e.size) { const [a, b] = e.size, at = (tag, f) => put(tag, f(a) && f(b) ? YES : f(a) || f(b) ? PART : NO); at('pocket', s => s <= 2); at('hand', s => s <= 3); at('big1', s => s >= 5); at('big2', s => s >= 6); at('big3', s => s >= 8); if (b === 7 || a === 7) put('big3', PART); if (a === 5 && b === 5) put('big2', PART); } else SIZES.forEach(s => put(s, SOFT));
    }
    unknown.forEach((who, tag) => bad.push('tag "' + tag + '" has no question (' + who.slice(0, 3).join(', ') + (who.length > 3 ? ' and ' + (who.length - 3) + ' more' : '') + ')'));
    asks.forEach(a => { const q = qAt.get(a.id); Object.entries(a.says || {}).forEach(([id, v]) => { if (eAt.has(id)) V[q * N + eAt.get(id)] = v; }); });
    // What was corrected in play: two answers against it make it a maybe, four turn it round
    Object.entries((own && own.fixes) || {}).forEach(([id, f]) => { const i = eAt.get(id); if (i == null) return; Object.entries(f).forEach(([tag, n]) => { const q = qAt.get(tag); if (q == null) return; const k = q * N + i; if (n >= 4) V[k] = YES; else if (n >= 2 && V[k] < PART) V[k] = PART; else if (n <= -4) V[k] = NO; else if (n <= -2 && V[k] === YES) V[k] = PART; }); });
    const KB = { ents, qs, V, N, bad, at: tag => qAt.get(tag), of: id => eAt.get(id), val: (e, q) => V[q * N + e] };
    return KB;
  }

  // =========================================================================
  // The genie asks
  // =========================================================================
  // How likely each answer (yes, probably, don't know, probably not, no) is when the truth is no, not said, partly, open, yes
  const SAY = [[.02, .03, .05, .12, .78], [.07, .07, .10, .16, .60], [.24, .26, .16, .17, .17], [.25, .15, .20, .15, .25], [.78, .12, .05, .03, .02]];
  const FUZZ = [.3, .16, .1, .15, .29], FUZZY = SAY.map(r => r.map((x, i) => x * .6 + FUZZ[i] * .4));
  const bits = r => -r.reduce((s, x) => s + (x > 0 ? x * Math.log2(x) : 0), 0);
  const SAY_H = SAY.map(bits), FUZZY_H = FUZZY.map(bits);
  const POP = [0, 1, 3, 8, 22, 60];

  // (sure, late: when it dares a guess; dull: how much a dry question counts among the first four)
  // game({ kinds: ['animal', …] | null, limit: 20, guesses: 3, known: id → times thought of, common: only what is well known }, rnd)
  function game(KB, opt, rnd) {
    opt = opt || {}; rnd = rnd || Math.random;
    const { N, V, qs, ents } = KB, limit = opt.limit || 20, sure = opt.sure || (opt.guesses ? .7 : .95), late = opt.late || (opt.guesses ? .5 : .8), dull = opt.dull || .72, first = new Float64Array(N), log = [], out = new Set();
    ents.forEach((e, i) => { if (opt.kinds && !opt.kinds.includes(e.kind) && !e.own) return; if (opt.common && e.pop < 4 && !e.own) return; const n = (opt.known && opt.known[e.id]) || 0; first[i] = POP[e.pop] * (1 + Math.min(n, 4) * .5); });
    let p, live, near, used;   // near: those of the living that matter for the next question (all but a thousandth of the weight)
    const tidy = () => { let s = 0, m = 0; for (const i of live) { s += p[i]; if (p[i] > m) m = p[i]; } if (!(s > 0)) return false; const keep = []; for (const i of live) { if (p[i] > m * 1e-9) { p[i] /= s; keep.push(i); } } live = Int32Array.from(keep); m /= s; let c = 0; for (const i of live) if (p[i] < m * 1e-4) c += p[i]; near = c < .001 ? live.filter(i => p[i] >= m * 1e-4) : live; return true; };
    const reset = () => { p = Float64Array.from(first); live = Int32Array.from([...first.keys()].filter(i => first[i] > 0)); used = new Uint8Array(qs.length); out.clear(); tidy(); };
    const take = x => {
      if (x.guess != null) { out.add(x.guess); if (!x.right) { p[x.guess] = 0; tidy(); } return; }
      const L = qs[x.q].fuzzy ? FUZZY : SAY, off = x.q * N; used[x.q] = 1;
      for (const i of live) p[i] *= L[V[off + i]][x.a]; tidy();
    };
    reset();
    const G = {
      limit, log,
      // guesses: n → guesses don't count as questions, but there are only n of them
      get asked() { return opt.guesses ? log.reduce((n, x) => n + (x.q != null), 0) : log.length; },
      get left() { return limit + (G.more || 0) - G.asked; },
      get guesses() { return opt.guesses ? opt.guesses - log.reduce((n, x) => n + (x.guess != null && !x.right), 0) : 1; },
      more: 0,                                          // questions granted on top
      top(n) { return [...live].sort((a, b) => p[b] - p[a]).slice(0, n || 5).map(i => ({ e: i, p: p[i] })); },
      // How much a question tells, in bits
      gain(q) {
        const off = q * N, m = [0, 0, 0, 0, 0], f = qs[q].fuzzy, L = f ? FUZZY : SAY, LH = f ? FUZZY_H : SAY_H;
        for (let k = 0; k < near.length; k++) { const i = near[k]; m[V[off + i]] += p[i]; }
        let h = 0, s = 0; for (let a = 0; a < 5; a++) { let x = 0; for (let v = 0; v < 5; v++) x += m[v] * L[v][a]; if (x > 0) h -= x * Math.log2(x); } for (let v = 0; v < 5; v++) s += m[v] * LH[v];
        return h - s;
      },
      // → { ask: question } or { guess: entry, p }
      next: () => run(G.thinking()),
      * thinking() {
        const t = G.top(2), left = G.left; if (!t.length) return { lost: true };
        if (opt.guesses) { const g = G.guesses; if (g < 1) return { lost: true }; if (left < 1 || (g > 1 && t[0].p > (left < 5 ? late : sure)) || t[0].p > .97) return { guess: t[0].e, p: t[0].p }; }
        else if (left <= 1 || t[0].p > sure || (t[0].p > late && left < 7)) return { guess: t[0].e, p: t[0].p };
        let best = 0; const g = new Float64Array(qs.length);
        for (let q = 0; q < qs.length; q++) { if (used[q]) continue; let x = G.gain(q); if (qs[q].late) x *= log.length < 12 ? .1 : .45; else if (qs[q].dry && log.length < 4) x *= dull; g[q] = x; if (x > best) best = x; if (q % 24 === 23) yield; }
        if (best < .06) return { guess: t[0].e, p: t[0].p };
        const good = []; for (let q = 0; q < qs.length; q++) if (g[q] >= best * (log.length < 2 ? .8 : .92)) good.push(q);
        good.sort((a, b) => g[b] - g[a]);
        return { ask: good[Math.floor(rnd() * Math.min(good.length, 4))], bits: best };
      },
      // a: 0 yes, 1 probably, 2 don't know, 3 probably not, 4 no
      answer(q, a) { const x = { q, a }; log.push(x); take(x); },
      wrong(e) { const x = { guess: e, right: false }; log.push(x); take(x); },
      right(e) { const x = { guess: e, right: true }; log.push(x); take(x); },
      undo() { if (!log.length) return null; const x = log.pop(), rest = log.splice(0); reset(); rest.forEach(y => { log.push(y); take(y); }); return x; },
      // The answers that speak against an entry
      against(e) { return log.filter(x => x.q != null && ((V[x.q * N + e] === YES && x.a >= 3) || (V[x.q * N + e] <= SOFT && x.a <= 1))); },
      get size() { return live.length; }
    };
    return G;
  }

  // =========================================================================
  // You ask
  // =========================================================================
  // 'yes' | 'no' | 'partly' | 'open'
  const reply = (KB, e, q) => ['no', 'no', 'partly', 'open', 'yes'][KB.val(e, q)];
  // What is still possible after asked = [[q, reply] …]
  function left(KB, asked, among) {
    const list = among || KB.ents.map((_, i) => i);
    return list.filter(i => asked.every(([q, r]) => { const v = KB.val(i, q); return v === OPEN || v === PART || r === 'open' || r === 'partly' || (v === YES) === (r === 'yes'); }));
  }
  // Questions for typed words, the best first
  function findAsk(KB, text, n) {
    const w = plain(text).split(' ').filter(x => x.length > 1 && !/^(is|it|are|they|does|do|the|an?|of|to|have|has|can|you|in|on|or|with|any|be|its|their|this|that|for)$/.test(x)); if (!w.length) return [];
    const stem = x => x.replace(/(ing|es|s|y|ed)$/, '');
    return KB.qs.map((q, i) => { const t = (plain(q.text.replace(/\{\w+\}/g, ' ')) + ' ' + plain(q.words)).split(' '); let s = 0; for (const x of w) { let b = 0; t.forEach((y, j) => { if (!y) return; const v = y === x ? 3 : stem(y) === stem(x) && x.length > 2 ? 2.5 : y.startsWith(x) && x.length > 1 ? 2 : x.length > 3 && x.startsWith(y) && y.length > 3 ? 1.2 : 0; b = Math.max(b, v - j * .02); }); if (!b) s -= 1.5; s += b; } return [s, i]; })
      .filter(x => x[0] > .5).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, n || 8).map(x => x[1]);
  }
  // Entries for a typed name, the best first
  function findName(KB, text, n) {
    const w = plain(bare(text)); if (!w) return [];
    return KB.ents.map((e, i) => { let s = 0; for (const f of [e.name].concat(e.also)) { const t = plain(bare(f)); s = Math.max(s, t === w ? 100 : t.startsWith(w) ? 60 : (' ' + t).includes(' ' + w) ? 40 : w.length > 3 && t.includes(w) ? 15 : 0); } return [s && s + e.pop, i]; })
      .filter(x => x[0]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, n || 8).map(x => x[1]);
  }

  // =========================================================================
  // Words
  // =========================================================================
  const IT = { Is: 'Is it', is: 'is it', Does: 'Does it', does: 'does it', Can: 'Can it', Has: 'Has it', has: 'has it', Was: 'Was it', was: 'was it', it: 'it', they: 'it', its: 'its', itself: 'itself' };
  const THEY = { Is: 'Are they', is: 'are they', Does: 'Do they', does: 'do they', Can: 'Can they', Has: 'Have they', has: 'have they', Was: 'Were they', was: 'were they', it: 'them', they: 'they', its: 'their', itself: 'themselves' };
  const THEN = Object.assign({}, THEY, { Is: 'Were they', is: 'were they', Does: 'Did they', does: 'did they', Can: 'Could they' });
  // who: 0 a thing, 1 somebody, 2 somebody who isn't alive anymore
  const say = (q, who) => q.text.replace(/\{(\w+)\}/g, (_, k) => [IT, THEY, THEN][+who || 0][k] || k);
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const show = e => cap(strip(e.name));

  const Mind = { CORE, KINDS, NO, SOFT, PART, OPEN, YES, parse, build, building, run, slices, game, reply, left, findAsk, findName, say, show, strip, slug, plain, cap, AUTO };
  if (NODE) module.exports = Mind; else window.__genieMind = Mind;
})();
