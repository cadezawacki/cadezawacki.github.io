/* The Erratum: the book — the people of Draybridge, their tricks, the ordinances and the sixty cases with their story.
 * Loaded by erratum.js when the panel opens; in node: require('./erratum-book.js'). */
(function () {
  'use strict';
  const P2 = { leg: 2, head: 1 }, Q4 = { leg: 4, tail: 1, head: 1 };

  const wardens = {
    hobb: { name: 'Warden Hobb', lots: 12 },
    fane: { name: 'Constable Fane', slow: 1 },
    auto: { name: 'the Automatic Warden', noDefs: true },
    sexton: { name: 'the sexton' }
  };

  const tricks = {
    wheeloff: { say: 'Takes a wheel off and limps across.', fx: { n: { wheel: -1 } }, need: { wheel: 2 } },
    twooff: { say: 'Takes two wheels off and balances.', fx: { n: { wheel: -2 } }, need: { wheel: 3 } },
    strap: { say: 'Straps a second cart alongside: more wheels.', fx: { n: { wheel: 2 } } },
    backwards: { say: 'Walks backwards across, so as to be leaving.', fx: { dir: 'out' } },
    early: { say: 'Hurries to cross at 5:59, a minute before dawn.', fx: { time: 5.98 } },
    late: { say: 'Crosses at 11:59, a minute before midnight.', fx: { time: 23.98 } },
    waitdawn: { say: 'Sleeps on the bank and crosses after dawn.', fx: { time: 6.5 } },
    waitnoon: { say: 'Waits for the noon bell.', fx: { time: 12.25 } },
    hat: { say: 'Is declared, by counsel, a hat.', fx: { is: ['hat'] } },
    hop: { say: 'Lifts one foot and hops across on three.', fx: { n: { leg: -1 } }, need: { leg: 2 } },
    split: { say: 'Splits up and crosses one at a time.', fx: { group: 1 } },
    scrub: { say: 'Scrubs the paint off in the river.', fx: { set: { f: { painted: false, wet: true } } } },
    hush: { say: 'Plays very, very softly.', fx: { set: { f: { loud: false } } } },
    sleep: { say: 'Is sung to sleep.', fx: { set: { f: { sleeping: true, loud: false } } } },
    loaf: { say: 'Buys a loaf of bread and carries it.', fx: { carry: ['+bread'] } },
    lamp: { say: 'Borrows a lamp.', fx: { n: { lamp: 1 } } },
    unhitch: { say: 'Unhitches the horse and pushes.', fx: { pull: 'person' } },
    person: { say: 'Is declared, by counsel, a person.', fx: { is: ['person'] } },
    stilts: { say: 'Takes off the stilts.', fx: { set: { m: { height: 6 } } } },
    native: { say: 'Shows a Draybridge birth certificate.', fx: { from: 'draybridge' } },
    aprons: { say: 'Puts on aprons and claims to be bakers.', fx: { isAdd: ['baker'] } },
    dump: { say: 'Tips the cargo into the river.', fx: { carry: ['-coal', '-timber', '-fish', '-hay', '-apples', '-cheese', '-lions', '-drums', '-flowers', '-milk', '-mail'] } },
    hide: { say: 'Hides the lions under loaves of bread.', fx: { carry: ['-lions', '+bread'] } },
    dry: { say: 'Stands in the sun until dry.', fx: { set: { f: { wet: false } } } },
    paint: { say: 'Paints itself in a hurry.', fx: { set: { f: { painted: true } } } },
    tame: { say: 'Wears a collar that says TAME.', fx: { set: { f: { tame: true } } } },
    sitdown: { say: 'Sits down on the cart and rides as cargo.', fx: { isAdd: ['cart'], n: { wheel: 2 } } },
    flowers: { say: 'Carries a bunch of flowers.', fx: { carry: ['+flowers'] } },
    hornsoff: { say: 'Saws its horns off. They grow back.', fx: { set: { n: { horn: 0 } } } },
    bell: { say: 'Ties a bell on.', fx: { n: { bell: 1 } } },
    bellsoff: { say: 'Stuffs the bells with socks.', fx: { set: { n: { bell: 0 } } } },
    lighten: { say: 'Unloads half and comes back for the rest.', fx: { set: { m: { weight: 2 } } } },
    kneel: { say: 'Kneels down to be shorter.', fx: { set: { m: { height: 7 } } } },
    lampsout: { say: 'Blows out its lamps.', fx: { set: { n: { lamp: 0 } } } },
    tail: { say: 'Ties its tail up out of sight.', fx: { set: { n: { tail: 0 } } } },
    deputize: { say: 'Is sworn in as a deputy for the afternoon.', fx: { isAdd: ['official'] } },
    marry: { say: 'Marries a Draybridge resident on the bank.', fx: { from: 'draybridge' } },
    wake: { say: 'Is woken with a bucket of water.', fx: { set: { f: { sleeping: false, wet: true } } } },
    music: { say: 'Hums, and claims to be carrying music.', fx: { isAdd: ['musician'] } },
    cobbe: { say: 'Moves to Cobbe for the afternoon.', fx: { from: 'cobbe' } }
  };

  // The people (and animals, carts and machines) of Draybridge and beyond. look: how they are drawn.
  const cast = {
    pell: { name: 'Pell’s bread cart', who: 'Osric Pell, baker', is: ['vehicle', 'cart'], n: { wheel: 2 }, f: { wooden: true }, m: { weight: 1, height: 4, width: 4, length: 6 }, carry: ['bread'], time: 5.5, tricks: [], look: { kind: 'handcart', by: 'baker' } },
    ruddock: { name: 'Ruddock’s coal dray', who: 'Jem Ruddock, coal man', is: ['vehicle', 'cart'], n: { wheel: 4 }, f: { wooden: true }, m: { weight: 3, height: 6, width: 6, length: 12 }, carry: ['coal'], pull: 'horse', time: 10, tricks: [], look: { kind: 'dray', by: 'horse' } },
    brill: { name: 'Agnes Brill’s barrow', who: 'Agnes Brill, fishwife', is: ['vehicle', 'barrow'], n: { wheel: 1 }, f: { wet: true, wooden: true }, m: { weight: 1, height: 3, width: 2, length: 5 }, carry: ['fish'], time: 7, tricks: [], look: { kind: 'barrow', by: 'woman' } },
    hollins: { name: 'the Hollins milk float', who: 'Nell Hollins, dairy', is: ['vehicle', 'cart'], n: { wheel: 4 }, f: { wooden: true }, m: { weight: 2, height: 5, width: 5, length: 8 }, carry: ['milk'], pull: 'pony', time: 6.5, tricks: [], look: { kind: 'float', by: 'pony' } },
    mail: { name: 'the mail coach', who: 'the Royal Mail', is: ['vehicle', 'wagon'], n: { wheel: 4, lamp: 2, passenger: 4 }, f: { painted: true }, m: { weight: 2, height: 9, width: 6, length: 12 }, carry: ['mail'], pull: 'horse', from: 'elsewhere', time: 11, tricks: [], look: { kind: 'coach', by: 'horse' } },
    pike: { name: 'Dr. Pike’s pony trap', who: 'Dr. Anselm Pike', is: ['vehicle', 'cart'], n: { wheel: 2, lamp: 1 }, f: { painted: true }, m: { weight: 1, height: 6, width: 5, length: 8 }, pull: 'pony', time: 14, tricks: [], look: { kind: 'trap', by: 'pony' } },
    goats: { name: 'Ida Gorringe’s goats', who: 'Ida Gorringe and her goats', is: ['animal', 'goat'], n: { leg: 4, horn: 2, tail: 1, head: 1, bell: 1 }, f: {}, m: { weight: 1, height: 3, width: 2, length: 4 }, group: 5, time: 8, tricks: [], look: { kind: 'goat' } },
    ida: { name: 'Ida Gorringe', who: 'Ida Gorringe, goatherd', is: ['person'], n: P2, m: { weight: 1, height: 5 }, time: 8.2, tricks: [], look: { kind: 'person', hat: 'bonnet', coat: 'shawl' } },
    band: { name: 'the Draybridge Silver Band', who: 'seven men and a tuba', is: ['person', 'musician', 'band'], n: P2, f: { loud: true }, m: { weight: 1, height: 6 }, carry: ['drums'], group: 7, time: 15, tricks: [], look: { kind: 'band' } },
    school: { name: 'the infants of Mrs. Tull’s school', who: 'eleven children and Mrs. Tull', is: ['person', 'child'], n: P2, f: { loud: true }, m: { weight: 1, height: 3 }, group: 11, time: 8.5, tricks: [], look: { kind: 'children' } },
    mayor: { name: 'Mayor Ottilie Pruss', who: 'Her Worship the Mayor', is: ['person', 'official'], n: P2, m: { weight: 1, height: 5 }, time: 10.5, tricks: [], look: { kind: 'person', hat: 'tricorn', coat: 'chain' } },
    vicar: { name: 'the Rev. Clement Moss', who: 'the vicar of St. Lumm’s', is: ['person'], n: P2, m: { weight: 1, height: 6 }, time: 9.5, tricks: [], look: { kind: 'person', hat: 'wide', coat: 'cassock' } },
    grinder: { name: 'Sam Treadle, knife grinder', who: 'Sam Treadle and his wheel', is: ['person', 'machine'], n: { leg: 2, head: 1, wheel: 1, bell: 1 }, m: { weight: 1, height: 5 }, time: 12.5, tricks: [], look: { kind: 'grinder' } },
    cows: { name: 'the Nettlebed cows', who: 'Farmer Nettlebed’s herd', is: ['animal', 'cow'], n: { leg: 4, horn: 2, tail: 1, head: 1, bell: 1 }, f: { tame: true }, m: { weight: 1, height: 5, width: 3, length: 7 }, group: 6, time: 17, tricks: [], look: { kind: 'cow' } },
    sheep: { name: 'the Lumm Meadow sheep', who: 'a flock and a dog', is: ['animal', 'sheep'], n: { leg: 4, tail: 1, head: 1 }, f: { tame: true }, m: { weight: 1, height: 3 }, group: 20, time: 7.5, tricks: [], look: { kind: 'sheep' } },
    hay: { name: 'the Nettlebed hay wain', who: 'Farmer Nettlebed', is: ['vehicle', 'cart'], n: { wheel: 4 }, f: { wooden: true }, m: { weight: 2, height: 10, width: 7, length: 12 }, carry: ['hay'], pull: 'horse', time: 16, tricks: [], look: { kind: 'wain', by: 'horse' } },
    apples: { name: 'the cider cart', who: 'the Widow Amery', is: ['vehicle', 'cart'], n: { wheel: 2 }, f: { wooden: true }, m: { weight: 1, height: 4 }, carry: ['apples'], pull: 'pony', time: 13, tricks: [], look: { kind: 'trap', by: 'pony', load: 'apples' } },
    flower: { name: 'Miss Odile’s flower barrow', who: 'Miss Odile Vane, florist', is: ['vehicle', 'barrow'], n: { wheel: 1 }, f: { painted: true, wooden: true }, m: { weight: 1, height: 3 }, carry: ['flowers'], time: 8, tricks: [], look: { kind: 'barrow', by: 'woman', load: 'flowers' } },
    pellman: { name: 'Osric Pell', who: 'the baker himself, on foot', is: ['person', 'baker'], n: P2, m: { weight: 1, height: 6 }, carry: ['bread'], time: 21, tricks: [], look: { kind: 'person', hat: 'cap', coat: 'apron' } },
    clementine: { name: 'Clementine, the vicar’s goat', who: 'hornless, bell-less, blameless', is: ['animal', 'goat'], n: { leg: 4, horn: 2, tail: 1, head: 1 }, f: { tame: true }, m: { weight: 1, height: 3 }, time: 9.6, tricks: [], look: { kind: 'goat', small: true } },
    ambrose: { name: 'Ambrose, the Nettlebed bull', who: 'four tons, all of it opinion', is: ['animal', 'cow'], n: { leg: 4, horn: 2, tail: 1, head: 1 }, f: { tame: true }, m: { weight: 4, height: 5, width: 3, length: 8 }, time: 11, tricks: [], look: { kind: 'cow', bull: true } },
    clover: { name: 'Clover, the Pullen ox', who: 'a draught ox of great width of character', is: ['animal', 'cow'], n: { leg: 4, horn: 2, tail: 1, head: 1 }, f: { tame: true }, m: { weight: 4.5, height: 6, width: 3, length: 9 }, time: 12, tricks: [], look: { kind: 'cow', ox: true } },
    tull: { name: 'Mrs. Tull’s tricycle', who: 'Mrs. Hepzibah Tull, schoolmistress, on three wheels', is: ['person'], n: { leg: 2, head: 1, wheel: 3 }, m: { weight: 1, height: 5 }, time: 8.4, tricks: [], look: { kind: 'tricycle' } },
    fitch: { name: 'Uncle Fitch', who: 'Draybridge’s own clown, for children’s parties', is: ['person', 'clown'], n: P2, f: { painted: true }, m: { weight: 1, height: 6 }, time: 17, tricks: [], look: { kind: 'clowns' } },
    dog: { name: 'Biscuit, the Mayor’s dog', who: 'a terrier of standing', is: ['animal', 'dog'], n: { leg: 4, tail: 1, head: 1 }, f: { tame: true, loud: true }, m: { weight: 0, height: 1 }, time: 10.4, tricks: [], look: { kind: 'dog' } },
    // Cobbe, downstream
    timber: { name: 'Cobbe’s timber wagon', who: 'Harl & Sons, Cobbe', is: ['vehicle', 'wagon'], n: { wheel: 6 }, f: { wooden: true }, m: { weight: 6, height: 7, width: 7, length: 20 }, carry: ['timber'], pull: 'horse', from: 'cobbe', time: 12, tricks: ['wheeloff'], look: { kind: 'longwagon', by: 'horse' } },
    cheese: { name: 'the Cobbe cheese cart', who: 'a Cobbe cheesemonger', is: ['vehicle', 'cart'], n: { wheel: 2 }, f: { wooden: true }, m: { weight: 1, height: 4 }, carry: ['cheese'], pull: 'pony', from: 'cobbe', time: 21, tricks: [], look: { kind: 'trap', by: 'pony', load: 'cheese' } },
    surveyor: { name: 'the Cobbe surveyor', who: 'Mr. Lyle Gant, of Cobbe', is: ['person', 'official'], n: P2, m: { weight: 1, height: 6 }, from: 'cobbe', time: 9, tricks: [], look: { kind: 'person', hat: 'bowler', coat: 'long', prop: 'chain' } },
    harl: { name: 'Reeve Amos Harl of Cobbe', who: 'the Reeve of Cobbe', is: ['person', 'official'], n: P2, m: { weight: 1, height: 6 }, from: 'cobbe', time: 11, tricks: [], look: { kind: 'person', hat: 'top', coat: 'fur' } },
    brewer: { name: 'the Cobbe brewers’ dray', who: 'Cobbe Brewery', is: ['vehicle', 'cart'], n: { wheel: 4 }, f: { painted: true, loud: true }, m: { weight: 4, height: 7, width: 6, length: 12 }, carry: ['apples'], pull: 'horse', from: 'cobbe', time: 18, tricks: [], look: { kind: 'dray', by: 'horse', load: 'barrels' } },
    engine: { name: 'the Cobbe traction engine', who: 'property of Cobbe', is: ['vehicle', 'machine'], n: { wheel: 4, lamp: 2 }, f: { loud: true }, m: { weight: 8, height: 10, width: 7, length: 14 }, from: 'cobbe', time: 13, tricks: [], look: { kind: 'engine' } },
    // Mazzard's Traveling Circus
    wagon: { name: 'Mazzard’s Grand Wagon', who: 'the circus’s own house on wheels', is: ['vehicle', 'wagon', 'circus'], n: { wheel: 4, lamp: 2 }, f: { painted: true, striped: true, wooden: true }, m: { weight: 4, height: 11, width: 7, length: 16 }, pull: 'horse', from: 'elsewhere', time: 20, tricks: [], look: { kind: 'circuswagon', by: 'horse' }, say: { unhitch: 'Unhitches the elephant. The clowns push.', person: 'Is declared, by counsel, a person: “a company is a person.”' } },
    hortense: { name: 'Hortense the elephant', who: 'five tons of patience', is: ['animal', 'elephant'], n: Object.assign({}, Q4), f: { tame: true }, m: { weight: 5, height: 10, width: 6, length: 11 }, from: 'elsewhere', time: 20.5, tricks: [], look: { kind: 'elephant' } },
    clowns: { name: 'the Brothers Abernathy', who: 'six clowns, one shoe size', is: ['person', 'clown'], n: P2, f: { painted: true, loud: true }, m: { weight: 1, height: 6 }, group: 6, from: 'elsewhere', time: 19.5, tricks: [], look: { kind: 'clowns' } },
    calliope: { name: 'the steam calliope', who: 'forty-two whistles and a boiler', is: ['vehicle', 'machine'], n: { wheel: 4 }, f: { loud: true, painted: true }, m: { weight: 3, height: 9, width: 6, length: 10 }, from: 'elsewhere', time: 21, tricks: [], look: { kind: 'calliope' } },
    lions: { name: 'the lion wagon', who: 'Duchess and Bertram, lions', is: ['vehicle', 'wagon'], n: { wheel: 4 }, f: { loud: true, painted: true }, m: { weight: 3, height: 8, width: 6, length: 12 }, carry: ['lions'], pull: 'horse', from: 'elsewhere', time: 22, tricks: [], look: { kind: 'cage', by: 'horse' } },
    tom: { name: 'Long Tom', who: 'stilt-walker, of no fixed height', is: ['person'], n: P2, m: { weight: 1, height: 14 }, from: 'elsewhere', time: 19, tricks: [], look: { kind: 'stilts' } },
    quist: { name: 'Fennimore Quist, Esq.', who: 'counsel to the circus', is: ['person', 'lawyer'], n: P2, m: { weight: 1, height: 6 }, from: 'elsewhere', time: 19.8, tricks: [], look: { kind: 'person', hat: 'top', coat: 'tails', prop: 'case' } },
    bettany: { name: 'Bettany Mazzard', who: 'owner of the circus, aged ninety-one', is: ['person'], n: P2, m: { weight: 1, height: 5 }, from: 'elsewhere', time: 20, tricks: [], look: { kind: 'person', hat: 'feather', coat: 'shawl', prop: 'stick' } },
    pony: { name: 'Nutmeg, a circus pony', who: 'small, plumed, unrepentant', is: ['animal', 'pony', 'horse'], n: Object.assign({}, Q4), f: { tame: true, painted: true }, m: { weight: 1, height: 4 }, from: 'elsewhere', time: 19.2, tricks: [], look: { kind: 'horse', plume: true } },
    cannon: { name: 'the cannon of Captain Vell', who: 'a human cannonball and his cannon', is: ['vehicle', 'machine'], n: { wheel: 2 }, f: { loud: true, painted: true }, m: { weight: 2, height: 5, width: 4, length: 9 }, from: 'elsewhere', time: 21.5, tricks: [], look: { kind: 'cannon' } }
  };

  // The ordinances, as the council passed them. A case shows them as they read on its day.
  const ords = {};
  const O = (id, no, text) => { ords[id] = { no, text }; };

  const chapters = [];
  const CH = (title, open, cases) => chapters.push({ title, open, cases });

  // ---- Chapter one: the bridge
  O('n214', 214, 'No cart may cross the bridge.');
  O('n215', 215, 'No vehicle with more than two wheels may cross the bridge.');
  O('n216', 216, 'No cart may cross the bridge after dawn.');
  O('n217', 217, 'No vehicle heavier than two tons may cross the bridge.');
  O('n218', 218, 'No animal with horns may cross the bridge.');
  O('n219', 219, 'No cart without a lamp may cross the bridge after dusk, unless carrying bread.');
  O('n220', 220, 'Only carts may cross the bridge before noon.');
  O('n221', 221, 'No dog may cross the bridge.');
  O('n222', 222, 'No animal heavier than three tons may cross the bridge.');
  O('n223', 223, 'No painted wagon may cross the bridge after dusk.');
  CH('The Bridge', '', [
    { title: 'For cart, read goat', ords: ['n214'], at: [['bridge', 'hobb']], drawer: ['goat', 'cow', 'sheep'],
      who: [['pell', 'go'], ['goats', 'no']] },
    { title: 'Wheels', ords: ['n215'], at: [['bridge', 'hobb']], drawer: ['three', 'four', 'five', 'six'],
      who: [['pell', 'calm'], ['ruddock', 'go'], ['timber', 'no']] },
    { title: 'Dawn and dusk', ords: ['n216'], at: [['bridge', 'hobb']], drawer: ['dusk', 'noon', 'before', 'barrow'],
      who: [['pell', 'calm'], ['brill', 'go'], ['ruddock', 'go'], ['pike', '', { time: 17 }], ['cheese', 'no']], star: [['pike', 'calm']] },
    { title: 'Lots', ords: ['n217'], at: [['bridge', 'hobb']], drawer: ['four', 'fifteen', 'machine', 'wagon', 'lighter'],
      who: [['hollins', 'calm'], ['ruddock', 'go'], ['engine', 'no'], ['timber', '', { tricks: [] }]], star: [['timber', 'go']] },
    { title: 'Horns', ords: ['n218'], at: [['bridge', 'hobb']], drawer: ['goat', 'bell', 'tail', 'without', 'cow'],
      who: [['goats', 'no'], ['cows', 'go', { n: { bell: 0 } }], ['dog', 'calm'], ['clementine', '']], star: [['clementine', 'calm']] },
    { title: 'Bakers’ privilege', ords: ['n219'], at: [['bridge', 'hobb']], drawer: ['coal', 'cheese', 'with', 'midnight', 'bell'],
      who: [['pike', 'go', { time: 22 }], ['cheese', 'no', { tricks: ['loaf'] }], ['ruddock', 'go', { time: 21.5 }]] },
    { title: 'Only carts', ords: ['n220'], at: [['bridge', 'hobb']], drawer: ['after', 'vehicle', 'morning', 'animal', 'dawn'],
      who: [['pell', 'calm'], ['brill', 'go'], ['mail', 'go'], ['school', 'calm'], ['goats', 'no', { time: 13 }]] },
    { title: 'The Mayor’s dog', ords: ['n221', 'n214'], at: [['bridge', 'hobb']], drawer: ['goat', 'cart', 'machine', 'elephant', 'person'],
      who: [['dog', 'go'], ['mayor', 'calm'], ['goats', 'no'], ['pell', 'go'], ['grinder', 'calm'], ['hortense', 'no', { time: 16 }]] },
    { title: 'Five tons of patience', ords: ['n222'], at: [['bridge', 'hobb']], drawer: ['four', 'fourteen', 'taller', 'wider', 'vehicle'],
      who: [['hortense', 'no', { time: 9 }], ['cows', 'calm'], ['ambrose', 'go'], ['clover', '']], star: [['clover', 'calm']] },
    { title: 'Night of the Grand Wagon', ords: ['n223', 'n215'], at: [['bridge', 'hobb']], drawer: ['striped', 'before', 'cart', 'dawn', 'wooden'],
      who: [['wagon', 'no', { tricks: ['scrub', 'wheeloff'] }], ['mail', 'go', { time: 21 }], ['ruddock', 'go'], ['clowns', '']] }
  ]);

  // ---- Chapter two: the circus at the ford
  O('n231', 231, 'No person with more than four wheels may cross the bridge.');
  O('n232', 232, 'No elephant may enter the bridge.');
  O('n1840', 1840, 'No hat taller than two feet may cross the bridge.');
  O('n1841', 1841, 'No hat taller than twenty feet may cross the bridge.');
  O('n234', 234, 'No clown may cross the bridge after midnight.');
  O('n224', 224, 'No person in a group of more than five may cross the bridge.');
  O('n235', 235, 'No clown that is alone may cross the bridge.');
  O('n236', 236, 'Any baker carrying drums may cross the bridge.');
  O('n237', 237, 'No person may cross the bridge after dusk.');
  O('n238', 238, 'Every vehicle crossing the bridge must be lit after dusk.');
  O('n240', 240, 'No wagon carrying lions and that is loud may cross the bridge.');
  O('n241', 241, 'No loud wagon may cross the bridge after dusk.');
  O('n1', 1, 'No circus may cross the bridge.'); ords.n1.sealed = true;
  O('n2', 2, 'A circus is any vehicle pulled by an elephant.'); ords.n2.sealed = true;
  O('n242', 242, 'No wagon pulled by a pony may cross the bridge after dusk.');
  CH('The Circus at the Ford', '', [
    { title: 'Counsel for the circus', ords: ['n223', 'n231'], at: [['bridge', 'hobb']], drawer: ['two', 'three', 'twelve', 'painted', 'before'],
      who: [['wagon', 'no', { tricks: ['person', 'wheeloff'] }], ['mail', 'go', { time: 21 }], ['tull', '', { time: 20.5 }], ['quist', '']], star: [['tull', 'calm']] },
    { title: 'Leaving, technically', ords: ['n232', 'n1840'], at: [['bridge', 'hobb']], drawer: ['cross', 'leave', 'animal', 'twelve', 'hat'],
      who: [['hortense', 'no', { tricks: ['backwards', 'hat'] }], ['cows', 'go', { dir: 'out', time: 20 }], ['mayor', 'calm', { time: 19.5 }]] },
    { title: 'A hat is a hat', ords: ['n222', 'n1841'], at: [['bridge', 'hobb']], drawer: ['nine', 'fifteen', 'shorter', 'elephant', 'person'],
      who: [['hortense', 'no', { tricks: ['hat'] }], ['tom', 'calm', { time: 19 }], ['cows', 'go', { time: 18 }]] },
    { title: 'Eleven fifty-nine', ords: ['n234'], at: [['bridge', 'hobb']], drawer: ['dusk', 'teatime', 'before', 'person', 'noon'],
      who: [['clowns', 'no', { time: 24.5, tricks: ['late'] }], ['fitch', '', { time: 17 }], ['pell', 'calm']], star: [['fitch', 'calm']] },
    { title: 'Six brothers', ords: ['n224', 'n235'], at: [['bridge', 'hobb']], drawer: ['clown', 'twelve', 'musician', 'fewer', 'seven'],
      who: [['clowns', 'no', { tricks: ['split'] }], ['band', 'go'], ['school', 'calm']] },
    { title: 'Any baker', ords: ['n236', 'n237'], at: [['bridge', 'hobb']], drawer: ['bread', 'flowers', 'clown', 'midnight', 'fish'],
      who: [['clowns', 'no', { time: 20, tricks: ['aprons', 'loaf'] }], ['pellman', 'go', { time: 21 }], ['band', '', { time: 22 }]], star: [['band', 'go']] },
    { title: 'Lit', ords: ['n238'], at: [['bridge', 'hobb']], drawer: ['quiet', 'wooden', 'cart', 'midnight', 'laden'],
      who: [['ruddock', 'go', { time: 21 }], ['pike', 'go', { time: 22 }], ['cannon', 'no', { tricks: ['lamp'] }]] },
    { title: 'Or', ords: ['n240'], at: [['bridge', 'hobb']], drawer: ['or', 'painted', 'bread', 'sleeping', 'cart'],
      who: [['lions', 'no', { tricks: ['sleep', 'hide'] }], ['mail', 'go'], ['brewer', 'go', { time: 12 }], ['band', 'calm']] },
    { title: 'Lullaby', ords: ['n241'], at: [['bridge', 'hobb']], drawer: ['painted', 'striped', 'sleeping', 'wooden', 'noon'],
      who: [['lions', 'no', { tricks: ['sleep'], f: { striped: true, wooden: true } }], ['mail', 'go', { time: 21 }], ['band', '', { time: 22 }], ['hay', '', { time: 20, is: ['vehicle', 'wagon'] }]], star: [['hay', 'calm']] },
    { title: 'Number One', ords: ['n1', 'n2', 'n242'], at: [['bridge', 'hobb']], drawer: ['person', 'horse', 'dawn', 'cart', 'creature'],
      who: [['wagon', 'no', { pull: 'elephant', time: 23, tricks: ['unhitch'] }], ['mail', 'go', { time: 21 }], ['ruddock', 'go', { time: 21.5 }], ['quist', '', { time: 22.5 }]] }
  ]);

  // ---- Chapter three: market days
  O('n301', 301, 'No cart may enter the market before morning.');
  O('n302', 302, 'No animal may enter the market.');
  O('n303', 303, 'A cart is any vehicle with fewer than three wheels.');
  O('n304', 304, 'No cart may enter the market after noon.');
  O('n305', 305, 'No vehicle from Cobbe may enter the market.');
  O('n306', 306, 'Only residents may enter the market before noon.');
  O('n307', 307, 'No barrow may enter the market, unless it is dry.');
  O('n308', 308, 'A barrow is anything with one wheel.');
  O('n309', 309, 'No cart carrying cheese may enter the market before noon.');
  O('n310', 310, 'No person in a group of more than ten may enter the market.');
  O('n311', 311, 'Every vehicle entering the market must carry bread.');
  O('n312', 312, 'No machine may enter the market.');
  O('n313', 313, 'A machine is anything with more than three wheels.');
  O('n314', 314, 'No stranger may enter the market after dusk.');
  CH('Market Days', '', [
    { title: 'The constable’s clock', ords: ['n301'], at: [['market', 'fane']], drawer: ['dawn', 'noon', 'after', 'wagon', 'teatime'],
      who: [['apples', 'go', { time: 9.5 }], ['cheese', 'no', { time: 6.5 }], ['hollins', 'calm', { time: 8.5 }]] },
    { title: 'Two gates', ords: ['n214', 'n302'], at: [['bridge', 'hobb'], ['market', 'fane']], drawer: ['wild', 'dog', 'sheep', 'horse', 'loud'],
      who: [['cows', 'go', { time: 9 }], ['dog', 'no', { tricks: ['tame'] }], ['sheep', 'go', { time: 8 }], ['pony', 'calm', { time: 10 }]] },
    { title: 'What a cart is', ords: ['n303', 'n304'], at: [['market', 'fane']], drawer: ['two', 'more', 'five', 'teatime', 'wagon'],
      who: [['brill', 'no', { time: 17.5 }], ['apples', 'go', { time: 13.2 }], ['flower', '', { time: 13.5 }], ['ruddock', 'go', { time: 14 }]], star: [['flower', 'no']] },
    { title: 'A Cobbe vehicle', ords: ['n305'], at: [['market', 'fane']], drawer: ['cart', 'Draybridge', 'machine', 'leave', 'wagon'],
      who: [['cheese', 'go', { time: 10 }], ['engine', 'no', { tricks: ['unhitch'] }], ['brewer', 'go', { time: 11 }], ['timber', 'go', { time: 12.5 }]] },
    { title: 'Residents only', ords: ['n306'], at: [['market', 'fane']], drawer: ['vehicle', 'wagon', 'person', 'official', 'stranger'],
      who: [['surveyor', 'no', { time: 10, tricks: ['marry'] }], ['mail', 'go', { time: 11.5 }], ['pell', 'calm', { time: 6.5 }], ['quist', 'no', { time: 11 }]] },
    { title: 'Wet fish', ords: ['n307', 'n308'], at: [['market', 'fane']], drawer: ['wet', 'painted', 'loud', 'two', 'quiet'],
      who: [['brill', 'go', { tricks: ['dry'] }], ['flower', 'no', { time: 8 }], ['grinder', '', { time: 10 }], ['apples', 'calm', { time: 11 }]] },
    { title: 'The cheese war', ords: ['n309', 'n305'], at: [['market', 'fane']], drawer: ['coal', 'after', 'fish', 'wagon', 'teatime'],
      who: [['cheese', 'no', { time: 13, tricks: ['native'] }], ['brewer', 'go', { time: 11 }], ['brill', 'go', { time: 9 }], ['harl', '', { time: 11 }], ['engine', 'no', { time: 12 }]] },
    { title: 'Eleven infants', ords: ['n310'], at: [['market', 'fane']], drawer: ['eleven', 'twelve', 'clown', 'child', 'fewer'],
      who: [['school', 'go', { time: 9 }], ['band', '', { time: 10, group: 12 }], ['clowns', 'no', { time: 11, group: 12 }], ['sheep', '', { time: 8 }]], star: [['band', 'calm']] },
    { title: 'Bread for all', ords: ['n311'], at: [['market', 'fane']], drawer: ['stranger', 'barrow', 'coal', 'machine', 'flowers'],
      who: [['pell', 'calm', { time: 6 }], ['flower', 'go', { time: 8 }], ['brill', 'go', { time: 8.5 }], ['calliope', 'no', { time: 11, tricks: ['flowers'] }], ['mail', '', { time: 11.5 }]], star: [['mail', 'calm']] },
    { title: 'Definitions', ords: ['n312', 'n313'], at: [['market', 'fane']], drawer: ['stranger', 'five', 'two', 'fewer', 'wagon'],
      who: [['calliope', 'no', { time: 11 }], ['ruddock', 'go', { time: 10 }], ['engine', 'no', { time: 12, tricks: ['twooff'] }], ['grinder', 'calm', { time: 9 }]] }
  ]);

  // ---- Chapter four: the Cobbe question
  O('n401', 401, 'No cart from Cobbe may cross the bridge.');
  O('n402', 402, 'No vehicle wider than six feet may cross the bridge.');
  O('n403', 403, 'No vehicle longer than ten feet may enter the gate.');
  O('n404', 404, 'Only residents may enter the gate after dusk.');
  O('n414', 414, 'No stranger may enter the gate after dusk.');
  O('n405', 405, 'No official from Cobbe may enter the gate.');
  O('n406', 406, 'No vehicle pulled by a horse may cross the bridge before morning.');
  O('n407', 407, 'No machine may cross the bridge, unless it is quiet.');
  O('n408', 408, 'An official is anyone carrying mail.');
  O('n409', 409, 'No person carrying timber may enter the gate.');
  O('n410', 410, 'No vehicle heavier than fifteen tons may cross the bridge.');
  O('n411', 411, 'No animal pulled by a person may enter the gate.');
  O('n412', 412, 'Every vehicle entering the gate must have a lamp after dusk.');
  CH('The Cobbe Question', '', [
    { title: 'Downstream', ords: ['n401'], at: [['bridge', 'hobb']], drawer: ['wagon', 'vehicle', 'machine', 'elsewhere', 'leave'],
      who: [['timber', 'no', { tricks: [] }], ['engine', '', { time: 13 }], ['cheese', 'go', { time: 10 }], ['brewer', 'go', { time: 11 }]] },
    { title: 'The width of a road', ords: ['n402'], at: [['bridge', 'hobb']], drawer: ['stranger', 'seven', 'longer', 'taller', 'heavier'],
      who: [['hay', 'go'], ['wagon', 'no', { time: 20 }], ['engine', 'no', { tricks: [] }], ['ruddock', 'calm', { time: 10 }]] },
    { title: 'The town gate', ords: ['n403'], at: [['gate', 'sexton']], drawer: ['twelve', 'fifteen', 'taller', 'wider', 'heavier'],
      who: [['timber', 'no', { tricks: ['wheeloff'] }], ['mail', 'go'], ['wagon', 'no', { time: 20 }], ['ruddock', 'go'], ['hay', 'calm', { time: 16 }]] },
    { title: 'After dark', ords: ['n414'], at: [['gate', 'sexton']], drawer: ['lawyer', 'person', 'cart', 'dawn', 'midnight'],
      who: [['quist', 'no', { time: 20 }], ['mail', 'go', { time: 21 }], ['cheese', '', { time: 21 }], ['pellman', 'calm', { time: 21 }]] },
    { title: 'The Reeve calls', ords: ['n405', 'n404'], at: [['gate', 'sexton']], drawer: ['lawyer', 'dawn', 'before', 'person', 'noon'],
      who: [['harl', 'no', { time: 11 }], ['surveyor', '', { time: 10, tricks: ['marry'] }], ['quist', 'no', { time: 11.5 }], ['mayor', 'calm', { time: 10.5 }]] },
    { title: 'Before morning', ords: ['n406', 'n401'], at: [['bridge', 'hobb']], drawer: ['pony', 'dawn', 'after', 'elephant', 'noon'],
      who: [['hollins', 'go', { time: 6.5 }], ['ruddock', 'no', { time: 5.5 }], ['pike', 'calm', { time: 7.5 }], ['timber', 'no', { time: 8, tricks: ['wheeloff'] }]] },
    { title: 'Steam', ords: ['n407'], at: [['bridge', 'hobb']], drawer: ['painted', 'wooden', 'loud', 'vehicle', 'lit'],
      who: [['engine', 'no', { tricks: ['lampsout'] }], ['grinder', 'go', { time: 12.5, f: { wooden: true } }], ['calliope', 'no', { tricks: ['hush'] }], ['mail', 'calm', { time: 11 }]] },
    { title: 'Official business', ords: ['n408', 'n405'], at: [['gate', 'sexton']], drawer: ['timber', 'lawyer', 'cheese', 'coal', 'stranger'],
      who: [['surveyor', 'go', { time: 10 }], ['timber', 'no', { tricks: [] }], ['harl', '', { carry: ['mail'] }], ['mail', 'go', { from: 'cobbe' }]] },
    { title: 'Lots of tons', ords: ['n410'], at: [['bridge', 'hobb']], drawer: ['five', 'three', 'seven', 'wider', 'animal'],
      who: [['engine', 'no', { tricks: [] }], ['timber', 'no', { tricks: [] }], ['ruddock', 'go'], ['brewer', 'go'], ['hay', 'calm']] },
    { title: 'Lamps at the gate', ords: ['n412'], at: [['gate', 'sexton']], drawer: ['stranger', 'bell', 'wheel', 'teatime', 'wagon'],
      who: [['pike', 'go', { time: 20 }], ['brill', 'go', { time: 20.5 }], ['cheese', 'no', { time: 21 }], ['lions', 'no', { time: 22, tricks: [] }]] }
  ]);

  // ---- Chapter five: the Automatic Warden
  O('n501', 501, 'A goat is any animal with a bell.');
  O('n502', 502, 'No goat may cross the bridge after noon.');
  O('n503', 503, 'No vehicle taller than nine feet may cross the bridge.');
  O('n504', 504, 'No machine may cross the bridge, unless pulled by a horse.');
  O('n505', 505, 'No stranger may enter the market after teatime.');
  O('n506', 506, 'Only vehicles with more than four wheels may cross the bridge.');
  O('n507', 507, 'Any child may cross the bridge after dusk.');
  O('n508', 508, 'No person may cross the bridge after dusk.');
  O('n509', 509, 'No circus may enter the green.');
  O('n510', 510, 'A circus is anything that is painted and that is loud.');
  O('n511', 511, 'No vehicle from elsewhere may cross the bridge before noon.');
  O('n512', 512, 'No animal heavier than one ton may cross the bridge.');
  O('n513', 513, 'No band in a group of fewer than nine may enter the green.');
  O('n514', 514, 'No elephant may enter the green, unless it is sleeping.');
  O('n515', 515, 'No stranger may cross the bridge.');
  O('n516', 516, 'Every person crossing the bridge must carry flowers after dusk.');
  CH('The Automatic Warden', '', [
    { title: 'The machine reads', ords: ['n501', 'n502'], at: [['bridge', 'auto']], drawer: ['teatime', 'dusk', 'animal', 'before', 'horn'],
      who: [['goats', 'no', { time: 17 }], ['clementine', 'go', { time: 14 }], ['cows', 'calm', { time: 16 }], ['dog', 'calm', { time: 13 }]] },
    { title: 'Headroom', ords: ['n503'], at: [['bridge', 'auto']], drawer: ['creature', 'elephant', 'twelve', 'cart', 'wider'],
      who: [['tom', '', { time: 19, tricks: ['stilts'] }], ['hortense', 'no', { time: 20 }], ['hay', 'go', { time: 16 }], ['mail', 'calm', { time: 11 }]], star: [['tom', 'calm']] },
    { title: 'Horsepower', ords: ['n504'], at: [['bridge', 'auto']], drawer: ['pony', 'person', 'elephant', 'loud', 'wagon'],
      who: [['engine', 'no', { time: 13, tricks: [] }], ['grinder', 'go', { time: 12, pull: 'person' }], ['calliope', 'no', { time: 21 }], ['mail', 'calm', { time: 11 }]] },
    { title: 'Two keepers', ords: ['n505', 'n215'], at: [['bridge', 'auto'], ['market', 'fane']], drawer: ['dusk', 'lawyer', 'clown', 'midnight', 'noon'],
      who: [['quist', 'no', { time: 16.5 }], ['clowns', 'no', { time: 18 }], ['mail', '', { time: 16.8 }], ['surveyor', 'no', { time: 17 }], ['pellman', 'calm', { time: 17.2 }]] },
    { title: 'Only', ords: ['n506'], at: [['bridge', 'auto']], drawer: ['no', 'any', 'fewer', 'three', 'wagon'],
      who: [['timber', 'no', { tricks: [] }], ['pell', 'go', { tricks: ['strap'] }], ['mail', 'go'], ['hay', 'go']] },
    { title: 'Any child', ords: ['n507', 'n508'], at: [['bridge', 'auto']], drawer: ['resident', 'stranger', 'official', 'midnight', 'lawyer'],
      who: [['school', 'go', { time: 20 }], ['clowns', 'no', { time: 21, tricks: ['split'] }], ['mayor', 'calm', { time: 20.5 }], ['quist', 'no', { time: 21.5 }], ['mail', '', { time: 22 }]], star: [['mail', 'calm']] },
    { title: 'The green', ords: ['n509', 'n510'], at: [['green', 'sexton']], drawer: ['stranger', 'empty', 'quiet', 'striped', 'wooden'],
      who: [['band', 'go', { time: 15, f: { loud: true, painted: true } }], ['clowns', 'no', { time: 16 }], ['calliope', 'no', { time: 17 }], ['fitch', 'calm', { time: 15.5 }], ['school', '', { time: 15.2 }]], star: [['school', 'calm']] },
    { title: 'Noon and after', ords: ['n511', 'n512'], at: [['bridge', 'auto']], drawer: ['circus', 'dawn', 'after', 'Cobbe', 'cart'],
      who: [['mail', 'go', { time: 11 }], ['wagon', 'no', { time: 10 }], ['hortense', 'no', { time: 10.5 }], ['cows', 'calm', { time: 12 }]] },
    { title: 'Bettany', ords: ['n515'], at: [['bridge', 'auto']], drawer: ['lawyer', 'circus', 'clown', 'resident', 'person'],
      who: [['bettany', 'go', { tricks: ['native'] }], ['quist', 'no'], ['wagon', '', { time: 20.5 }], ['mail', 'go']] },
    { title: 'Flowers after dark', ords: ['n516'], at: [['bridge', 'auto']], drawer: ['stranger', 'bread', 'drums', 'clown', 'child'],
      who: [['pellman', 'go', { time: 21 }], ['band', 'go', { time: 21.5 }], ['clowns', 'no', { time: 22 }], ['quist', 'no', { time: 22.5 }]] }
  ]);

  // ---- Chapter six: the sealed ordinance
  O('n601', 601, 'No vehicle may enter the square after noon.');
  O('n602', 602, 'No band may enter the square, unless it is quiet.');
  O('n603', 603, 'No animal with a tail may enter the square.');
  O('n604', 604, 'Only officials may cross the bridge before morning.');
  O('n605', 605, 'No elephant taller than twelve feet may enter the square.');
  O('n606', 606, 'No wagon pulled by a horse may cross the bridge after dusk.');
  O('n607', 607, 'No person in a group of more than two may enter the square.');
  O('n608', 608, 'A clown is anyone that is painted.');
  O('n609', 609, 'No clown may enter the square after teatime.');
  O('n610', 610, 'No vehicle with more than two passengers may cross the bridge.');
  O('n611', 611, 'Every animal entering the square must be tame.');
  O('n612', 612, 'No machine heavier than two tons may cross the bridge.');
  O('n613', 613, 'No circus may enter the square.');
  CH('The Sealed Ordinance', '', [
    { title: 'Bridge Day', ords: ['n601'], at: [['square', 'sexton']], drawer: ['machine', 'stranger', 'dusk', 'cart', 'before'],
      who: [['hay', 'go', { time: 13 }], ['calliope', 'no', { time: 14 }], ['pell', 'go', { time: 12.5 }], ['band', 'calm', { time: 13.5 }], ['mail', '', { time: 13.2 }]], star: [['mail', 'calm']] },
    { title: 'The Silver Band', ords: ['n602'], at: [['square', 'sexton']], drawer: ['clown', 'laden', 'loud', 'painted', 'musician'],
      who: [['band', 'calm', { time: 15, tricks: ['hush'] }], ['clowns', 'no', { time: 15.5, is: ['person', 'clown', 'band'] }], ['school', 'calm', { time: 14 }], ['fitch', 'calm', { time: 15.2 }]] },
    { title: 'Tails', ords: ['n603'], at: [['square', 'sexton']], drawer: ['horse', 'stranger', 'horn', 'bell', 'leg'],
      who: [['hortense', '', { tricks: ['tail'] }], ['dog', 'go', { time: 12 }], ['pony', 'no', { time: 13 }], ['goats', 'go', { time: 11 }]], star: [['hortense', 'calm']] },
    { title: 'Officials only', ords: ['n604'], at: [['bridge', 'hobb']], drawer: ['resident', 'dawn', 'after', 'lawyer', 'noon'],
      who: [['harl', 'no', { time: 7 }], ['mayor', 'go', { time: 7.5 }], ['hollins', 'go', { time: 6.5 }], ['quist', 'no', { time: 8 }]] },
    { title: 'Kneeling', ords: ['n605'], at: [['square', 'sexton']], drawer: ['six', 'nine', 'eleven', 'wider', 'animal'],
      who: [['hortense', 'no', { tricks: ['kneel'] }], ['tom', 'calm', { time: 19 }], ['vicar', 'calm', { time: 18 }]] },
    { title: 'Horse and wagon', ords: ['n606'], at: [['bridge', 'hobb']], drawer: ['creature', 'resident', 'pony', 'midnight', 'cart'],
      who: [['wagon', 'no', { tricks: ['unhitch'] }], ['mail', 'go', { time: 18 }], ['lions', 'no', { time: 22 }], ['hay', 'go', { time: 20 }]] },
    { title: 'Three is a crowd', ords: ['n607'], at: [['square', 'sexton']], drawer: ['stranger', 'clown', 'twenty', 'fewer', 'child'],
      who: [['clowns', 'no', { tricks: [] }], ['band', 'go'], ['school', 'go'], ['goats', 'calm']] },
    { title: 'Greasepaint', ords: ['n608', 'n609'], at: [['square', 'sexton']], drawer: ['loud', 'striped', 'wet', 'dusk', 'stranger'],
      who: [['clowns', 'no', { time: 17, tricks: ['scrub'] }], ['fitch', 'go', { time: 17.5 }], ['flower', 'go', { time: 18 }], ['pony', 'go', { time: 17.2 }]] },
    { title: 'Passengers', ords: ['n610', 'n612'], at: [['bridge', 'hobb']], drawer: ['fewer', 'five', 'fifteen', 'wheel', 'lamp'],
      who: [['mail', 'go'], ['cannon', 'no', { n: { wheel: 2, passenger: 1 } }], ['engine', 'no', { tricks: [] }], ['calliope', 'no', { n: { wheel: 4, passenger: 3 } }]] },
    { title: 'The Ordinance Nobody Dares Change', ords: ['n1', 'n2', 'n613'], unseal: true, at: [['bridge', 'hobb'], ['square', 'sexton']], drawer: ['lawyer', 'horse', 'dusk', 'clown', 'wagon'], endings: { 0: 'one', 1: 'two', 2: 'square' },
      who: [['wagon', '', { time: 19 }], ['hortense', '', { time: 19.5 }], ['quist', 'no', { time: 19.8, pull: 'elephant' }], ['bettany', 'go', { time: 20 }], ['mail', 'go', { time: 20.5 }]] }
  ]);

  // ---- The story: for each case its dispatch (before), headline and news (after), and the line about its star
  const OPEN = [
    'Draybridge has one bridge, three hundred ordinances and, as of this morning, a Clerk of Errata: you. The office allows one correction a day, of one word, printed in the *Notice*. Old Abner Sallow held it for forty years and has retired to a houseboat. He left a note: *Everyone reads literally. Especially Hobb.*',
    'Mazzard’s Traveling Circus has camped at the ford below the bridge: eleven wagons, six clowns, two lions, one elephant and a lawyer. The lawyer has read every ordinance in the book. He says so, often, and politely. Warden Hobb has started bringing a second sandwich.',
    'With the circus at the ford, half the county wants to see it, and all of them come through the market. [Constable Fane] keeps the market gate. Her watch runs an hour slow and she will not hear a word against it. Cobbe has started selling cheese. Cheap cheese.',
    'A letter from the houseboat: *Ask why No. 1 is sealed.* The parish book answers. In 1627 Draybridge and Cobbe wagered the bridge itself: it stays ours so long as no circus crosses it. [Reeve Harl] of Cobbe has bought up the circus’s debts. Mr. Quist has been seen dining in Cobbe.',
    'Cobbe has made the town a gift: an Automatic Warden, brass and steam, installed at the bridge overnight. It reads every ordinance without fear or favor, and without definitions, which it was not built to understand. Warden Hobb has been sent to sweep the green. He sweeps it slowly, facing the bridge.',
    'Bridge Day: three hundred years since the wager. Bettany Mazzard wants to perform in the square where she was born. Reeve Harl wants the bridge. The council has voted Hobb back into his booth and the Automatic Warden into the river. And for one day only, the clerk may touch No. 1.'
  ];
  const STORY = [
    // 1. The Bridge
    ['Your first erratum. No. 214 was meant to keep Ida Gorringe’s goats off the bridge; whoever wrote it wrote *cart*. Since then [Osric Pell] has carried his bread across the river on his back. One word. Choose it well: Warden Hobb reads exactly what is written.',
      'BREAD CROSSES; GOATS DO NOT', 'For the first time in eleven years, Mr. Pell’s bread crossed the Lumm on wheels. The goats were turned back at the booth and ate a notice about goats. Warden Hobb called the new wording “very clear, for once.”'],
    ['Jem Ruddock’s coal dray has four wheels, which under No. 215 is two too many, so half the town is cold. Meanwhile Cobbe’s six-wheeled timber wagon has been seen eyeing the bridge. Its drivers are said to carry a spanner.',
      'COAL RETURNS TO DRAYBRIDGE', 'Mr. Ruddock crossed at ten with three tons of coal and a look of vindication. The Cobbe timber wagon took a wheel off on the bank and was refused on five. “Still more than four,” said Warden Hobb, who had used his fingers.'],
    ['No. 216 was meant to keep night carts off the bridge and says *after dawn*, so every cart in town crosses in the dark or not at all. Mr. Pell, up at five, does not mind. Nobody else agrees with him, except the Cobbe cheese cart, which comes at nine at night.',
      'CARTS BY DAYLIGHT', 'Carts crossed all morning without a lantern among them. The Cobbe cheese cart arrived at nine in the evening and was sent back with its cheese, which the *Notice* understands is now quite warm.',
      'Dr. Pike’s afternoon rounds went ahead. Three patients recovered, one of them from surprise.',
      'Dr. Pike’s afternoon rounds were stopped at the bridge. His patients were asked to stay ill until dark.'],
    ['Ruddock’s dray weighs three tons and No. 217 says *two*. Cobbe’s traction engine weighs eight. A caution: Warden Hobb cannot read numbers above twelve. Anything larger he calls *lots*, and he is never sure what lots is more than.',
      'THE ENGINE STAYS IN COBBE', 'Coal crossed again at ten. The Cobbe traction engine arrived at one, hissed at the warden and was refused. Its driver asked to see the ordinance; Warden Hobb showed it to him slowly, pointing.',
      'Cobbe’s timber, a lawful wagon and no machine, crossed after it with the air of having been right all along.',
      'Cobbe’s timber wagon was turned back as well, though nobody had wanted it to be. Cobbe has sent a letter. It is long.'],
    ['No. 218 was written against goats and stops every animal with horns, including the Nettlebed cows, who have a standing appointment at the market. The Gorringe goats have horns and bells. The vicar’s goat Clementine has horns, no bell and very good manners.',
      'COWS TO MARKET', 'The Nettlebed herd crossed at five, bells ringing. The Gorringe goats were stopped and stood on the bank for an hour, chewing pointedly.',
      'Clementine crossed at half past nine and was blessed on the far side by the vicar, who had been waiting.',
      'Clementine was stopped with the other goats. The vicar has preached a short sermon on the subject of nouns.'],
    ['No. 219 lets bread cross in the dark, which is kind to bakers. Dr. Pike’s trap has a lamp; Ruddock’s late coal round has none. The Cobbe cheese cart has just found out what a loaf costs.',
      'COAL AFTER DARK', 'Mr. Ruddock delivered after dusk, as permitted, by the light of a full load. The Cobbe cheese cart bought a loaf, presented it at the booth and was told that bread was no longer the point.'],
    ['No. 220 keeps the morning for carts. This has kept the goats off the bridge, and also Agnes Brill’s fish barrow, the mail and Mrs. Tull’s infants, who have now missed eleven days of school. Mrs. Tull has written. Her handwriting is very upright.',
      'SCHOOL RESUMES', 'Mrs. Tull’s infants crossed at half past eight in a line, holding hands and a grievance. The mail was on time. The goats tried after lunch and were refused.'],
    ['No. 221 bans dogs, and the Mayor’s terrier Biscuit has not seen the far bank in a year. Her Worship would like this mended before the circus elephant, now grazing at the ford, takes an interest in the bridge.',
      'BISCUIT CROSSES', 'Biscuit crossed at twenty past ten and barked at the river. Her Worship followed, satisfied. At noon an elephant came up from the ford, read the notice, or seemed to, and went back down.'],
    ['No. 222 keeps animals over three tons off the bridge. Ambrose, the Nettlebed bull, weighs four and has been courting across the river. Hortense the elephant weighs five and has been watching him do it.',
      'LOVE FINDS A WAY; ELEPHANT DOES NOT', 'Ambrose crossed at eleven to general relief, his own included. Hortense was stopped at the booth and stood there, patient as weather.',
      'Clover, the Pullen ox, followed at noon with a load of turnips and no trouble at all.',
      'Clover, the Pullen ox, was stopped on the way and the turnips went soft. Mr. Pullen has views.'],
    ['Posters on every wall: MAZZARD’S TRAVELING CIRCUS. The Grand Wagon means to cross tonight. No. 223 bars painted wagons after dusk, which also bars the night mail, a painted coach. The circus has been seen buying soap.',
      'THE GRAND WAGON TURNED BACK', 'The circus scrubbed its wagon in the river at length and presented it at the booth wet, steaming and still unmistakably a circus. The mail crossed at nine. The clowns watched from the ford and took notes.'],
    // 2. The Circus at the Ford
    ['A card: *Fennimore Quist, Esq., Counsel to Mazzard’s Traveling Circus.* Mr. Quist will have the Grand Wagon declared a person; persons, he notes, may cross. No. 231, meant for velocipedes, may help you. Mrs. Tull rides a tricycle.',
      'WAGON NOT A PERSON, OR NOT A LAWFUL ONE', 'Counsel declared the Grand Wagon a person at a quarter past eight, with a short speech. Warden Hobb agreed that it was a person, counted its wheels twice and sent it back to the ford.',
      'Mrs. Tull’s tricycle, with three wheels and one schoolmistress, crossed without remark.',
      'Mrs. Tull, also a person with wheels, was sent back too. She walked, pushing the tricycle, and said nothing at all, which was worse.'],
    ['Mr. Quist has found No. 232, which bars elephants from *entering* the bridge. Hortense, he observes, can walk backwards, and an elephant walking backwards is plainly leaving. He has also found an old law about tall hats, in case it comes up.',
      'ELEPHANT STOPPED IN BOTH DIRECTIONS', 'Hortense approached the bridge backwards at half past eight, to applause from the ford. Warden Hobb observed that crossing is crossing, whichever end goes first.'],
    ['Counsel’s motion: Hortense is a hat. A large hat, an unusual hat, but worn, he says, by the sky. Hats are not animals, and the only law on hats, No. 1841, stops none shorter than twenty feet. Hortense is ten. Long Tom, on stilts, is fourteen, and not a hat.',
      'HAT REFUSED', 'Hortense was declared a hat at the booth, accepted as a hat by Warden Hobb and refused as a hat under No. 1841. Counsel has asked for the hat to be returned to him. It has declined.'],
    ['The Brothers Abernathy have read No. 234, which keeps clowns off the bridge after midnight, and set their watches. They will cross at a minute to. Uncle Fitch, Draybridge’s own clown, works children’s parties and goes home at five.',
      'CLOWNS KEPT WAITING', 'At 11:59 six clowns stepped onto the bridge in single file and were sent back at 11:59 and a half. They have filed a complaint, in crayon.',
      'Uncle Fitch walked home at five, still in his nose, and was waved through.',
      'Uncle Fitch was stopped on his way home at five and spent the evening on the wrong bank, making balloon animals for the warden.'],
    ['No. 224 keeps groups of more than five off the bridge. It was meant for the clowns, there being six, and it also stops the Silver Band, seven, and Mrs. Tull’s infants, eleven. The clowns say they will simply split up. No. 235 has views on lonely clowns.',
      'THE CLOWNS DIVIDED', 'The Brothers Abernathy split up at the booth and came one at a time, each alone, each refused. The Silver Band crossed in full and played a march about it.'],
    ['Osric Pell sleeps on the far bank, and No. 237 keeps persons off the bridge after dusk. No. 236 lets bakers with drums cross; nobody remembers why. The clowns have bought aprons. The Silver Band has a dance to play in town at half past nine.',
      'BAKER HOME BY TEN', 'Mr. Pell walked home at nine. The Brothers Abernathy arrived in aprons, each with a loaf, and were found to be clowns underneath.',
      'The Silver Band crossed at half past nine and played the dance until the vicar asked them to stop.',
      'The Silver Band was turned back and played the dance on the wrong bank. It carried.'],
    ['No. 238 asks every vehicle on the bridge after dusk to be lit. Ruddock’s coal dray has no lamp and a late round. Captain Vell’s cannon, which is loud even when empty, has borrowed one.',
      'THE CANNON SILENCED, NEARLY', 'The coal went over quietly at nine. Captain Vell presented his cannon, lit, at half past, and was asked whether it was quiet. It went off. He was not hurt, only refused.'],
    ['No. 240 stops a wagon only if it carries lions *and* is loud. The lions are being sung to sleep, on the theory that a sleeping lion is not loud. The theory is sound. The law is the problem.',
      'LIONS STAY AT THE FORD', 'Duchess and Bertram slept through the attempt, purring. Their wagon was refused for the lions, quiet or not, and the band that sang them to sleep was thanked.'],
    ['Fresh paint at the ford: the lion wagon now has stripes. It still has lions, and a lullaby, and No. 241 only stops it if it is loud. The Nettlebed hay wain, wooden and plain, comes in at eight.',
      'STRIPES REFUSED', 'The lions slept like infants. Their wagon was stopped anyway, being striped, and Warden Hobb was offered a lion-shaped biscuit and gave it back.',
      'The hay came in at eight, unremarked.',
      'The hay wain was stopped for being made of wood, like most things. Farmer Nettlebed slept in it.'],
    ['Tonight the circus tries the bridge in earnest, the Grand Wagon pulled by Hortense. Nos. 1 and 2 are under seal; no clerk touches them. They stop the wagon only while an elephant pulls it, and Mr. Quist knows it. The clowns are rubbing their shoulders.',
      'NUMBER ONE HOLDS', 'Hortense was unhitched at the booth and the clowns pushed. The wagon, pulled by six persons, was turned back under No. 242. Mr. Quist was heard to say “Ah,” and to write something down.'],
    // 3. Market Days
    ['Market day. Constable Fane keeps the market gate by her own watch, which runs an hour slow, and no ordinance requires it to be right. The Widow Amery’s cider cart has been turned away at half past nine for four weeks.',
      'CIDER BEFORE NINE, BY SOME CLOCKS', 'The Widow Amery reached the market at half past nine, which the constable called half past eight, and was let in either way. The Cobbe cheese cart, arriving before dawn by every watch in the county, was not.'],
    ['Two keepers now: Warden Hobb at the bridge, Constable Fane at the market. No. 302 keeps animals out of the market, which is where the animals are sold. Biscuit has been eating the sausages again.',
      'MARKET OPEN TO LIVESTOCK', 'Cows and sheep entered the market in the usual way, loudly. Biscuit arrived in a collar that said TAME and was refused with dignity on both sides.'],
    ['No. 303 defines a cart as a vehicle with fewer than three wheels, so a barrow is a cart, and No. 304 keeps carts out after noon. Agnes Brill brings in her fish at half past five, after a day in the sun. The market would rather she did not.',
      'FISH KEPT OUT; CIDER LET IN', 'The cider cart came in at one, by the constable’s watch twelve. Mrs. Brill’s barrow, a cart again by definition, was stopped at the gate, where the fish had a quiet evening.',
      'Miss Odile’s wilting lilies were turned back too, as the stallholders had hoped.',
      'Miss Odile’s flower barrow got in with yesterday’s lilies and sold them as today’s.'],
    ['No. 305 keeps Cobbe vehicles out of the market. Draybridge would like Cobbe cheese, Cobbe beer and Cobbe timber, and would not like the traction engine, which last week ate a stall.',
      'ENGINE BARRED; BEER ADMITTED', 'Cobbe cheese, beer and timber entered the market and sold at Cobbe prices, which are lower. The traction engine was turned away at the gate, hissing.'],
    ['No. 306 keeps the morning market for residents, which keeps out strangers and also the mail. The Cobbe surveyor has been measuring the stalls. He has a chain, and has offered to marry a resident, if that would help.',
      'THE MORNING MARKET, ON WHEELS', 'Only vehicles came in before noon: the mail, the carts, the barrows. Mr. Gant of Cobbe married Miss Iris Fell on the steps at ten and was refused regardless, on foot. Mr. Quist sent the couple his compliments.'],
    ['No. 307 keeps wet barrows out, so Agnes Brill stands her fish barrow in the sun for an hour every morning. The fish do not improve. Miss Odile’s barrow, the dry one, has been selling Cobbe lilies at Draybridge prices.',
      'WET FISH, FRESH', 'Mrs. Brill went straight in, dripping, at seven. Miss Odile was turned back and has taken her Cobbe lilies to Cobbe, where they are cheaper.'],
    ['Cobbe cheese now comes at one in the afternoon, noon by the constable’s watch, and undersells Draybridge cheese by a penny. Reeve Harl of Cobbe has come to watch. The cheese cart’s driver carries a Draybridge birth certificate. It may even be his.',
      'THE CHEESE WAR', 'The Cobbe cheese cart was kept out until teatime, by which hour the market had bought Draybridge cheese. Reeve Harl was seen to smile at nobody in particular.'],
    ['Mrs. Tull’s school, eleven infants, has an outing to the market, and No. 310 stops any group of more than ten. The circus clowns have hired six cousins. The Silver Band, for the occasion, has twelve.',
      'INFANTS AT MARKET', 'The infants went round the market twice and came out with one goldfish between them. Twelve clowns were turned back at the gate and performed there for free, which the stallholders thought unfair.',
      'The Silver Band, all twelve, marched in and played. The goldfish seemed to like it.',
      'The Silver Band, twelve strong, was turned away. Two members offered to stay home; the band would not hear of it.'],
    ['No. 311, a gift to the bakers, requires every vehicle in the market to carry bread. Flower barrows now carry bread. Fish barrows carry bread. The steam calliope, which wants to play at noon, carries flowers, having misunderstood.',
      'BREAD OPTIONAL AGAIN', 'Barrows came in without bread for the first time in a year. The steam calliope was stopped for want of a loaf and played outside, all forty-two whistles, in protest.',
      'The mail came in at half past eleven and left with the letters, breadless.',
      'The mail was stopped for carrying no bread, and the letters waited at the gate. One was a love letter. It was late.'],
    ['No. 313 defines a machine as anything with more than three wheels, which makes Ruddock’s coal dray a machine and Sam Treadle’s knife grinder, with one wheel, merely a man. The Cobbe engine has learned to take wheels off.',
      'THE DRAY IS NOT A MACHINE', 'Mr. Ruddock’s dray entered the market as a dray. The Cobbe engine took off two wheels at the gate, ceased to be a machine and was refused as a stranger. The calliope did not get so far.'],
    // 4. The Cobbe Question
    ['No. 401 was passed in a hurry during the cheese war and keeps Cobbe carts off the bridge: the cheese, the beer. Draybridge wants both. It does not want Harl & Sons’ timber, which is cut, the *Notice* has learned, from Draybridge’s own wood.',
      'COBBE TIMBER BARRED', 'Cheese and beer crossed by noon. The Harl timber wagon was refused at the booth, and the Reeve’s son said a word that is not in any ordinance.'],
    ['No. 402 keeps wide vehicles off the bridge. The hay wain is seven feet wide and the Nettlebed cows are going hungry. The Grand Wagon is seven feet wide too. So, it happens, is the Cobbe engine.',
      'HAY, NOT STRANGERS', 'The hay crossed at four and the cows were reconciled. The Grand Wagon and the Cobbe engine were stopped one after the other, for the same reason, which neither found flattering.'],
    ['The circus has found the town gate, which [the sexton] keeps between bell-ringings. No. 403 stops anything longer than ten feet. The mail coach is twelve. The Grand Wagon is sixteen, and the Cobbe timber wagon twenty, with logs.',
      'THE LONG AND THE SHORT OF IT', 'The mail came in at eleven, by a foot. The Grand Wagon stopped with its nose in the town and its tail in the country and was asked to back out. The sexton rang four o’clock while it did.'],
    ['Mr. Quist has taken rooms at the Lamb, inside the gate, and comes back each night after dusk. No. 414 is meant to keep strangers out after dark, and it keeps out the night mail. The sexton is fond of the mail. He is less fond of Mr. Quist.',
      'COUNSEL SLEEPS OUTSIDE', 'The night mail came in at nine. Mr. Quist was refused at eight, argued till ten and slept in the circus’s third wagon, which he described to the *Notice* as adequate.'],
    ['[Reeve Amos Harl] of Cobbe calls on the Mayor at eleven, with Mr. Quist carrying his papers. No. 405 stops Harl. It does not stop his lawyer. Her Worship would prefer to receive neither, and to stay where she is.',
      'THE MAYOR NOT AT HOME', 'The Reeve was refused at the gate at eleven. Mr. Quist followed with the papers and was refused at half past. The papers concern the circus’s debts. Reeve Harl owns them.'],
    ['No. 406 keeps horses off the bridge before nine so as not to wake the toll-keeper, who died in 1840. It stops the milk. It also stops Ruddock, who has started hauling for Cobbe at half past five, at Cobbe rates.',
      'MILK AT DAWN', 'Nell Hollins delivered at half past six. Mr. Ruddock, hauling for Cobbe, was stopped at half past five and has been asked by the coal committee to explain himself.'],
    ['No. 407 lets quiet machines cross. The calliope has learned to play quietly, which nobody believed possible. Sam Treadle’s knife grinder squeals, but only when sharpening, and he has knives waiting on the far bank.',
      'STEAM STAYS AT THE FORD', 'Mr. Treadle crossed at half past twelve with his wooden wheel and sharpened everything in the square. The calliope played very softly and was refused anyway; the engine, very loudly, likewise.'],
    ['A clerk in 1911 defined an official as anyone carrying mail, so the Cobbe mail coach is an official and cannot enter the gate, and the Cobbe surveyor, with only a chain, can. The council wants the mail, and the surveyor, who owes it a map.',
      'TIMBER MADE AN OFFICIAL, AND REFUSED', 'The Cobbe mail came in at eleven. The surveyor delivered his map. The timber wagon, now an official of Cobbe, was refused, and has asked for a uniform.'],
    ['A friend of Cobbe on the council has had No. 410 passed. It bars vehicles heavier than fifteen tons, which Warden Hobb reads as *lots*, and he is not sure what lots is heavier than, so he waves everything through. The engine came over twice yesterday.',
      'HOBB COUNTS TO FIVE', 'Warden Hobb weighed the Cobbe engine by eye at eight tons and the timber at six. Both were refused. The beer, at four, was allowed, and celebrated.'],
    ['The sexton wants a lamp on every vehicle at the gate after dark, by No. 412. Agnes Brill has no lamp and night fish. The Cobbe cheese cart has bought two lamps, and the lion wagon means to borrow some.',
      'LAMPLESS AND LOCAL', 'Mrs. Brill came in at half past eight by moonlight. The cheese cart came lit like a church and was refused as a stranger. The lions were refused as well, and went to sleep.'],
    // 5. The Automatic Warden
    ['The Automatic Warden reads every word but the definitions, so to the machine Clementine is a goat, bell or no bell. She visits the vicar’s sister at two. The Gorringe goats come home at five, eating as they go.',
      'THE MACHINE CORRECTED', 'Clementine crossed at two under the machine’s brass eye and was not detained. The Gorringe goats were stopped at five by a mechanical arm. Ida Gorringe has written to Cobbe about the arm.'],
    ['No. 503 stops vehicles taller than nine feet, and the hay wain, loaded, is ten. Hortense is also ten and not a vehicle. Long Tom is fourteen on his stilts and has a performance at the Lamb at seven.',
      'HAY UNDER, ELEPHANT OVER', 'The hay went through under the brass arm with an inch to spare. Hortense was refused at eight and stood looking at the machine, which looked back.',
      'Long Tom strode across at seven on his stilts, ducking the gantry, and played to a full house.',
      'Long Tom was made to take his stilts off at the bridge and performed at the Lamb at six feet, to reviews.'],
    ['No. 504 allows a machine on the bridge if a horse pulls it. Sam Treadle pulls his own grinder and owns no horse. Cobbe has gone shopping for a horse. The calliope is thinking of renting one.',
      'TREADLE PULLS HIS WEIGHT', 'Mr. Treadle crossed at noon, pulling. The Cobbe engine and the calliope arrived with nobody in harness and were stopped, the engine’s driver having declined the honor.'],
    ['The market stays open late now, and No. 505 sends strangers home at four. But the constable’s watch is an hour slow, and Mr. Quist arrives at half past four, which she calls half past three, to post notices about the circus.',
      'THE CONSTABLE’S WATCH, CONSIDERED', 'Mr. Quist, the surveyor and six clowns were turned away at the market gate between half past four and six, a time the constable called the afternoon. Mr. Pell sold out of buns.'],
    ['Cobbe’s friend on the council has struck again: No. 506 lets only vehicles with more than four wheels cross, which means Cobbe’s timber wagon and nothing else. Mr. Pell has strapped two carts together. It has not helped the bread.',
      'ONE WORD, ONE TIMBER WAGON', 'The town’s carts crossed all morning on their usual wheels. The timber wagon, with six, was turned back by the machine. Mr. Pell has unstrapped.'],
    ['No. 508 keeps people off the bridge after dark and No. 507 excuses children, so the infants come home from the magic-lantern show and Her Worship, who took them, does not. Mr. Quist has been seen practicing being a child.',
      'HER WORSHIP HOME', 'The infants and the Mayor crossed at eight. The clowns came singly and were refused singly. Mr. Quist, in short trousers, was refused at half past nine and has not been seen in public since.',
      'The night mail crossed at ten, persons not being its business.',
      'The night mail was stopped as a stranger, and the letters spent the night in the booth with the machine.'],
    ['Warden Hobb sweeps the green now. The Silver Band has new uniforms with painted braid and plays loudly, so No. 510 makes it a circus, and No. 509 keeps circuses off the green. The band has a concert there on Sunday. Hobb is looking forward to it.',
      'BAND ON THE GREEN', 'The Silver Band played on the green at three, in uniform. The clowns and the calliope were stopped at the sexton’s gate. Warden Hobb swept in time to the music.',
      'Mrs. Tull’s infants, loud but unpainted, sat in the front row.',
      'Mrs. Tull’s infants, carrying nothing and shouting, were found to be a circus and sent home.'],
    ['No. 511 holds back vehicles from elsewhere until noon, to give Draybridge carts the morning. It holds back the mail. The circus, also from elsewhere, plans a parade over the bridge at ten, Hortense leading, the machine none the wiser.',
      'MAIL BY ELEVEN', 'The mail came at eleven. The circus parade reached the bridge at ten, with drums, and was stopped by the machine, which does not care for parades. Hortense was stopped too, being heavy.'],
    ['[Bettany Mazzard], who owns the circus and is ninety-one, wants to see the town. Under No. 515 she is a stranger, and so is the mail, and so is her lawyer. She has a paper she has shown nobody. Mr. Quist would very much like to know what it is.',
      'BETTANY MAZZARD COMES HOME', 'Mrs. Mazzard crossed at eight on her stick and showed the machine a birth certificate: Draybridge, 1836, a Pell. Osric Pell is her great-nephew. He gave her a bun. Mr. Quist was refused as a lawyer.'],
    ['Somebody in Cobbe has had No. 516 passed: every person on the bridge after dusk must carry flowers. Cobbe grows the flowers. Mr. Pell walks home at nine without any. The Silver Band has a late engagement.',
      'NO FLOWERS REQUIRED', 'Mr. Pell and the band crossed empty-handed. The clowns and Mr. Quist were stopped by the machine, and Cobbe’s florists sold nothing all evening. A deputation from Cobbe has called on the machine.'],
    // 6. The Sealed Ordinance
    ['Hay for the dance must reach the square by one, Mr. Pell’s buns by half past twelve, and No. 601 shuts the square to vehicles at noon. The steam calliope has offered to play. The committee has thanked it.',
      'HAY AND BUNS IN THE SQUARE', 'The hay reached the square at one and the buns before it. The calliope was turned back at the sexton’s rope and played from the lane, which the committee had not foreseen.',
      'The mail brought the anniversary letters at a quarter past one, including one from the King, or someone like him.',
      'The mail was turned back as a stranger, and the anniversary letters were read out from the lane.'],
    ['No. 602 lets a band into the square only if it is quiet, so the Silver Band must play the anniversary march very softly, which it calls an insult. The Brothers Abernathy have formed a band. It has one drum, which they share.',
      'THE MARCH PLAYED LOUD', 'The Silver Band came in at three and played at full volume, as nature intended. The Brothers Abernathy’s band was refused at the rope, drum and all.'],
    ['No. 603, older than anyone, bars animals with tails from the square, which bars Biscuit from the anniversary and the Gorringe goats from the petting pen. Nutmeg, the circus pony, has a plume, a tail and a plan. Hortense has learned to tie her tail up.',
      'PONY REFUSED', 'Biscuit attended. The goats were petted. Nutmeg was refused at the sexton’s rope, plume and all, and ate a rosette.',
      'Hortense walked through the square untroubled, tail down, and nobody minded.',
      'Hortense was stopped and tied her tail up in front of the whole town, which applauded.'],
    ['Warden Hobb is back in his booth. No. 604 lets only officials cross before nine, which admits Reeve Harl, who comes at seven with a large envelope, and refuses the milk.',
      'THE REEVE WAITS', 'Mrs. Hollins delivered at half past six and the Mayor crossed at half past seven. Reeve Harl was refused at seven, Mr. Quist at eight. They breakfasted on the bank, out of the envelope, which held sandwiches.'],
    ['Mr. Quist means to read Reeve Harl’s claim in the square from the back of Hortense, so that the circus is unmistakably present. No. 605 stops elephants taller than twelve feet. Hortense is ten, and kneels well.',
      'ELEPHANT KEPT FROM THE SQUARE', 'Hortense knelt at the rope, coming down to seven feet, and was refused at six. Mr. Quist dismounted and read the claim to the rope. The sexton rang the bell over the last paragraph.'],
    ['On the eve of Bridge Day the circus will try the bridge after dark. No. 606 stops horse-drawn wagons after dusk, so the clowns will unhitch the horses and pull the Grand Wagon themselves.',
      'THE CLOWNS PULL, AND FAIL', 'At ten the clowns took the shafts and pulled the Grand Wagon to the booth. Warden Hobb found the new wording against them and the wagon refused. The lions, drawn by a horse, likewise.'],
    ['The committee, fearing crowds, passed No. 607: no person in a group of more than two in the square. This removes the Silver Band, the infants and, as intended, the clowns, who have nine cousins coming.',
      'CROWDS PERMITTED', 'The band marched in seven abreast. The infants came in eleven. The clowns came in six and were refused in six, and nine cousins went home on the evening coach.'],
    ['No. 608 defines a clown as anyone painted, which makes Miss Odile’s flower barrow a clown, and Nutmeg, and of course Uncle Fitch, booked for the infants’ party at half past five. The Brothers Abernathy have bought soap.',
      'CLOWNS ARE LOUD, SAYS THE BOOK', 'The Abernathys scrubbed off their paint at the pump and were refused anyway, still shouting. Uncle Fitch, who mimes, came in quietly at half past five. Miss Odile’s barrow and Nutmeg are no longer clowns.'],
    ['The mail coach carries four passengers on Bridge Day, and No. 610, meant for charabancs, stops anything with more than two. Captain Vell means to fire himself across the river, which counts, he says, as a vehicle with one passenger.',
      'CAPTAIN VELL STAYS ON THE BANK', 'The mail came in full. Captain Vell was refused at the booth for having too few passengers and has asked whether the cannon may take a friend.'],
    ['Noon, Bridge Day. Mr. Quist rides up on Hortense with Harl’s claim; read in the square with the circus present, it gives Cobbe the bridge. Bettany Mazzard walks beside him. For today only, Nos. 1 and 2 may be touched. Keep Quist out. Let Bettany in.',
      'THE BRIDGE STAYS', 'At noon Mr. Quist was refused, and Bettany Mazzard walked into the square where she was born and was given a bun. Reeve Harl’s claim was never read. Warden Hobb has asked for the afternoon off. It has been granted.']
  ];
  const endings = {
    one: { title: 'Number One, Amended', text: 'Ordinance No. 1 now reads: *No lawyer may cross the bridge.* The wager speaks of a circus, and the book no longer does. Mr. Quist reads his papers on the Cobbe bank, to the fish. Bettany Mazzard crosses at a walk, nods to Hobb and plays the square until midnight. The bridge stays Draybridge’s.' },
    two: { title: 'The Circus Is a Lawyer', text: 'Ordinance No. 2 now reads: *A circus is any lawyer pulled by an elephant.* Mr. Quist, arriving in state on Hortense, is therefore the circus, and the circus may not cross. Hortense sets him down on the Cobbe bank and crosses alone. Harl’s claim needs a circus in the square. There isn’t one. There is an elephant.' },
    square: { title: 'The Show on the Far Bank', text: 'The founding text stands untouched; you would not be the clerk who changed it. *No lawyer may enter the square*, so Harl’s claim is never read there. Bettany plays the far bank instead, and the whole town crosses to watch: people were never the problem. Hobb counts the crowd. It comes to lots.' }
  };
  const BIOS = {
    pell: 'Osric Pell bakes at four and crosses at half past five. Great-nephew, it turns out, of a circus.',
    mayor: 'Her Worship Ottilie Pruss keeps a terrier, a temper and the town seal.',
    quist: 'Counsel to the circus, and later to others. Has read every ordinance in the book. Mentions it.',
    bettany: 'Ninety-one, owner of Mazzard’s Traveling Circus, born in Draybridge in 1836, a Pell.',
    harl: 'Reeve of Cobbe. Owns the circus’s debts and would like the bridge.',
    hortense: 'Five tons of patience, ten feet tall, seven kneeling. Declared a hat once; declined it.',
    dog: 'Biscuit, the Mayor’s terrier. Has eaten three ordinances, all about dogs.',
    clementine: 'The vicar’s goat. Horns, no bell, impeccable manners.',
    goats: 'Five goats and a bell each. They eat notices, preferably about goats.',
    clowns: 'Six brothers, one shoe size. Read the ordinances aloud to each other at night.',
    timber: 'Harl & Sons’ six-wheeled wagon, and a spanner for every wheel.',
    engine: 'Eight tons of Cobbe, hissing. Has eaten a market stall.',
    tom: 'Fourteen feet on stilts, six without, and not a hat.',
    fitch: 'Draybridge’s own clown. Mimes. Home by five.'
  };
  let k = 0;
  chapters.forEach((ch, i) => {
    ch.open = OPEN[i] || '';
    ch.cases.forEach(c => { const s = STORY[k++] || []; c.intro = s[0] || ''; c.head = s[1] || ''; c.news = s[2] || ''; c.starLine = s[3] || ''; c.missLine = s[4] || ''; });
  });
  Object.keys(BIOS).forEach(id => { if (cast[id]) cast[id].bio = BIOS[id]; });

  if (typeof module === 'object' && module.exports) module.exports = { wardens, tricks, cast, ords, chapters, endings, O, CH };
  else window.__erratumBook = { wardens, tricks, cast, ords, chapters, endings, O, CH };
})();
