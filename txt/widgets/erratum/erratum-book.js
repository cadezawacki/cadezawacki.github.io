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
    clementine: { name: 'Clementine, the vicar’s goat', who: 'hornless, bell-less, blameless', is: ['animal', 'goat'], n: { leg: 4, horn: 2, tail: 1, head: 1 }, f: { tame: true }, m: { weight: 1, height: 3 }, time: 9.6, tricks: [], look: { kind: 'goat', small: true } },
    ambrose: { name: 'Ambrose, the Nettlebed bull', who: 'four tons, all of it opinion', is: ['animal', 'cow'], n: { leg: 4, horn: 2, tail: 1, head: 1 }, f: { tame: true }, m: { weight: 4, height: 5, width: 3, length: 8 }, time: 11, tricks: [], look: { kind: 'cow', bull: true } },
    clover: { name: 'Clover, the Pullen ox', who: 'a draught ox of great width of character', is: ['animal', 'cow'], n: { leg: 4, horn: 2, tail: 1, head: 1 }, f: { tame: true }, m: { weight: 4.5, height: 6, width: 3, length: 9 }, time: 12, tricks: [], look: { kind: 'cow', ox: true } },
    dog: { name: 'Biscuit, the Mayor’s dog', who: 'a terrier of standing', is: ['animal', 'dog'], n: { leg: 4, tail: 1, head: 1 }, f: { tame: true, loud: true }, m: { weight: 0, height: 1 }, time: 10.4, tricks: [], look: { kind: 'dog' } },
    // Cobbe, downstream
    timber: { name: 'Cobbe’s timber wagon', who: 'Harl & Sons, Cobbe', is: ['vehicle', 'wagon'], n: { wheel: 6 }, f: { wooden: true }, m: { weight: 6, height: 7, width: 7, length: 20 }, carry: ['timber'], pull: 'horse', from: 'cobbe', time: 12, tricks: ['wheeloff'], look: { kind: 'longwagon', by: 'horse' } },
    cheese: { name: 'the Cobbe cheese cart', who: 'a Cobbe cheesemonger', is: ['vehicle', 'cart'], n: { wheel: 2 }, f: { wooden: true }, m: { weight: 1, height: 4 }, carry: ['cheese'], pull: 'pony', from: 'cobbe', time: 21, tricks: [], look: { kind: 'trap', by: 'pony', load: 'cheese' } },
    surveyor: { name: 'the Cobbe surveyor', who: 'Mr. Lyle Gant, of Cobbe', is: ['person', 'official'], n: P2, m: { weight: 1, height: 6 }, from: 'cobbe', time: 9, tricks: [], look: { kind: 'person', hat: 'bowler', coat: 'long', prop: 'chain' } },
    harl: { name: 'Reeve Amos Harl of Cobbe', who: 'the Reeve of Cobbe', is: ['person', 'official'], n: P2, m: { weight: 1, height: 6 }, from: 'cobbe', time: 11, tricks: [], look: { kind: 'person', hat: 'top', coat: 'fur' } },
    brewer: { name: 'the Cobbe brewers’ dray', who: 'Cobbe Brewery', is: ['vehicle', 'cart'], n: { wheel: 4 }, f: { painted: true, loud: true }, m: { weight: 4, height: 7, width: 6, length: 12 }, carry: ['apples'], pull: 'horse', from: 'cobbe', time: 18, tricks: [], look: { kind: 'dray', by: 'horse', load: 'barrels' } },
    engine: { name: 'the Cobbe traction engine', who: 'property of Cobbe', is: ['vehicle', 'machine'], n: { wheel: 4, lamp: 2 }, f: { loud: true }, m: { weight: 8, height: 10, width: 7, length: 14 }, from: 'cobbe', time: 13, tricks: [], look: { kind: 'engine' } },
    // Mazzard's Traveling Circus
    wagon: { name: 'Mazzard’s Grand Wagon', who: 'the circus’s own house on wheels', is: ['vehicle', 'wagon', 'circus'], n: { wheel: 4, lamp: 2 }, f: { painted: true, striped: true, wooden: true }, m: { weight: 4, height: 11, width: 7, length: 16 }, pull: 'horse', from: 'elsewhere', time: 20, tricks: [], look: { kind: 'circuswagon', by: 'horse' } },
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
    { title: 'Only carts', ords: ['n220'], at: [['bridge', 'hobb']], drawer: ['after', 'vehicles', 'morning', 'animals', 'dawn'],
      who: [['pell', 'calm'], ['brill', 'go'], ['mail', 'go'], ['school', 'calm'], ['goats', 'no', { time: 13 }]] },
    { title: 'The Mayor’s dog', ords: ['n221', 'n214'], at: [['bridge', 'hobb']], drawer: ['goat', 'cart', 'machine', 'elephant', 'person'],
      who: [['dog', 'go'], ['mayor', 'calm'], ['goats', 'no'], ['pell', 'go'], ['grinder', 'calm'], ['hortense', 'no', { time: 16 }]] },
    { title: 'Five tons of patience', ords: ['n222'], at: [['bridge', 'hobb']], drawer: ['four', 'fourteen', 'taller', 'wider', 'vehicle'],
      who: [['hortense', 'no', { time: 9 }], ['cows', 'calm'], ['ambrose', 'go'], ['clover', '']], star: [['clover', 'calm']] },
    { title: 'Night of the Grand Wagon', ords: ['n223', 'n215'], at: [['bridge', 'hobb']], drawer: ['striped', 'before', 'cart', 'dawn', 'wooden'],
      who: [['wagon', 'no', { tricks: ['scrub', 'wheeloff'] }], ['mail', 'go', { time: 21 }], ['ruddock', 'go'], ['clowns', '']] }
  ]);

  if (typeof module === 'object' && module.exports) module.exports = { wardens, tricks, cast, ords, chapters, O, CH };
  else window.__erratumBook = { wardens, tricks, cast, ords, chapters, O, CH };
})();
