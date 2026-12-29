/* Letters of Marque: the sea, its people, six wars of engagements and the story between them.
 * Loaded when the widget opens (and by the test in node). Lanes, admirals, people and scenes are referred to by key;
 * the test checks that every key exists. */
(function () {
  'use strict';
  // ---- the chart: twelve lanes of the Brannock Sea; x, y on a chart 100 × 70
  const lanes = {
    furrow: { name: 'Long Furrow', trade: 'grain', a: [18, 20], b: [48, 30], hold: 'varre' },
    chaff: { name: 'Chaff Banks', trade: 'grain', a: [10, 40], b: [40, 42], hold: 'varre' },
    saltgate: { name: 'Saltgate Reach', trade: 'grain', a: [55, 12], b: [84, 20], hold: 'dunmere' },
    ashe: { name: 'Bight of Ashe', trade: 'grain', a: [60, 58], b: [90, 50], hold: 'oster' },
    coin: { name: 'Coin Road', trade: 'silver', a: [24, 60], b: [52, 44], hold: 'kesk' },
    mirrin: { name: 'Mirrin Strait', trade: 'silver', a: [70, 34], b: [94, 30], hold: 'kesk' },
    lantern: { name: 'Lantern Sound', trade: 'silver', a: [36, 8], b: [58, 22], hold: 'dunmere' },
    quiet: { name: 'Quiet Lane', trade: 'silver', a: [52, 44], b: [66, 64], hold: 'tamsy' },
    pitch: { name: 'Pitch Run', trade: 'tar', a: [48, 30], b: [76, 42], hold: 'oster' },
    kettle: { name: 'Kettle', trade: 'tar', a: [6, 58], b: [24, 60], hold: 'kesk' },
    tamsy: { name: 'Tamsy Roads', trade: 'tar', a: [66, 64], b: [92, 64], hold: 'tamsy' },
    gullet: { name: 'Gullet', trade: 'tar', a: [84, 20], b: [94, 30], hold: 'dunmere' }
  };
  // islands of the chart: [x, y, rx, ry, name]
  const isles = [[48, 36, 5, 4, 'Hollin'], [10, 26, 9, 8, 'Varre'], [20, 66, 8, 5, 'Kesk'], [84, 44, 9, 7, 'Oster'], [66, 70, 6, 3, 'Tamsy'], [74, 8, 9, 6, 'Dunmere']];
  const nations = {
    hollin: { name: 'Hollin', adj: 'Hollish', color: '#2f7d78', mark: 'anchor' },
    varre: { name: 'Varre', adj: 'Varrish', color: '#a23a32', mark: 'sheaf' },
    kesk: { name: 'Kesk', adj: 'Keskan', color: '#6b4a9a', mark: 'ingot' },
    oster: { name: 'the Oster League', adj: 'Oster', color: '#b07a1f', mark: 'barrel' },
    dunmere: { name: 'Dunmere', adj: 'Dunmerish', color: '#41566b', mark: 'tower' },
    tamsy: { name: 'Tamsy', adj: 'Tamsy', color: '#6d8f5a', mark: 'scale' }
  };
  // look: face (0 round … 2 long), hat (none bicorne tricorne bonnet cap circlet wig hood), hair, beard, glasses, patch, coat, age
  const admirals = {
    varga: { name: 'Admiral Oswin Varga', short: 'Varga', nation: 'varre', habit: 'silver', honest: 0.85, said: 'Never leaves silver alone', look: { face: 1, hat: 'bicorne', hair: 2, beard: 1, coat: 2, age: 2 },
      letters: ['Clerk, I am told you read the papers. Then read this: my guns go where the silver goes, to the {lane}.', 'Silver is the only cargo worth a powder charge. Expect me in the {lane}.', 'A gentleman announces himself. I shall be in the {lane}. Do try to be elsewhere.', 'Your grain bores me. The {lane} does not.'] },
    sloane: { name: 'Commodore Barty Sloane', short: 'Sloane', nation: 'varre', habit: 'turtle', honest: 0.9, said: 'Escorts wherever it hurt', look: { face: 0, hat: 'tricorne', hair: 1, beard: 0, coat: 1, age: 1, glasses: 1 },
      letters: ['My underwriters will not stop writing to me. I will be guarding the {lane}, mostly. Please do not test this.', 'I lost hulls in the {lane} and my wife read about it. I will be there with every gun.', 'Do not raid the {lane}. I mean it kindly.'] },
    tash: { name: 'Admiral Lorne Tash', short: 'Tash', nation: 'varre', habit: 'masquer', honest: 0, said: 'Lies in letters, flies false colors, buys silence', look: { face: 2, hat: 'none', hair: 3, beard: 2, coat: 2, age: 1 },
      letters: ['Dear Clerk, a confidence between friends: I will be nowhere near the {lane}.', 'I have grown tired of the {lane}. Look for me anywhere else.', 'I would never lie to a reader. The {lane} will be very quiet this week.', 'A small present: my whole squadron goes to the {lane}. Truly.'] },
    aurel: { name: 'Prince Aurel of Kesk', short: 'Aurel', nation: 'kesk', habit: 'peacock', honest: 0.8, said: 'Moves the flagship every week, to be seen', look: { face: 1, hat: 'circlet', hair: 3, beard: 0, coat: 3, age: 0 },
      letters: ['The *Sunburst* will be seen this week in the {lane}. The painters have been told.', 'A prince does not skulk. Kesk sails to the {lane}.', 'I have had a new figurehead carved. It wishes to see the {lane}.'] },
    achter: { name: 'the Widow Sabine Achter', short: 'Achter', nation: 'kesk', habit: 'random', honest: 0.34, said: 'Plays exactly at random', look: { face: 1, hat: 'bonnet', hair: 2, beard: 0, coat: 0, age: 2 },
      letters: ['I rolled a die for you, Clerk. It said the {lane}. Dice lie less than admirals.', 'My late husband planned. Look where it got him. The {lane}, perhaps.', 'Three lanes, one die, two sides blank. The {lane}, today.'] },
    dacre: { name: 'the Dacre Twins', short: 'Dacres', nation: 'kesk', habit: 'twins', honest: 0.6, said: 'Raid on even weeks, guard on odd ones', look: { face: 0, hat: 'cap', hair: 1, beard: 1, coat: 1, age: 0, twin: 1 },
      letters: ['Hal writes: we hit the {lane}. Hew writes: we take turns, and it is my turn to say so.', 'This week the {lane}. Hal says not to tell. Hew has told.', 'Hew is ill. Hal will be in the {lane}. Hew says that is a lie and he is fine.'] },
    grisel: { name: 'Mother Grisel', short: 'Grisel', nation: 'tamsy', habit: 'salvor', honest: 0.75, said: 'Fishes for wrecks, raids only to make them', look: { face: 0, hat: 'hood', hair: 0, beard: 0, coat: 0, age: 2 },
      letters: ['Sink something in the {lane} for me, love. I have a hook that needs feeding.', 'Wrecks are a harvest. I will be gleaning the {lane}.', 'Nobody drowns in my lanes who did not want to. The {lane}, this week.'] },
    brandt: { name: 'Captain-General Ilse Brandt', short: 'Brandt', nation: 'oster', habit: 'revenge', honest: 0.7, said: 'Answers losses with revenge a week later', look: { face: 2, hat: 'tricorne', hair: 0, beard: 0, coat: 2, age: 1, patch: 1 },
      letters: ['I keep a ledger of grudges. Your page has a line about the {lane}.', 'You took from me. The {lane} will square it.', 'Oster pays its debts. Collection begins in the {lane}.'] },
    hesk: { name: 'Admiral Teodor Hesk', short: 'Hesk', nation: 'oster', habit: 'accountant', honest: 0.6, said: 'Answers your average, never your last move', look: { face: 2, hat: 'wig', hair: 2, beard: 0, coat: 1, age: 2, glasses: 1 },
      letters: ['Over all the weeks so far you favor the {lane}. I have adjusted.', 'On the average you are predictable. The {lane}, by my figures.', 'Your average points at the {lane}, Clerk. Averages do not lie.'] },
    pennick: { name: 'Admiral Odile Pennick', short: 'Pennick', nation: 'oster', habit: 'miser', honest: 0.8, said: 'Guards grain, raids little', look: { face: 1, hat: 'bonnet', hair: 1, beard: 0, coat: 1, age: 1 },
      letters: ['Raids are expensive. I will be minding grain in the {lane}.', 'I count powder by the grain. Expect little of me in the {lane}, and expect it on time.', 'My clerks tell me a raid costs four crowns before it fires a shot. So: the {lane}, quietly.', 'Spend nothing you cannot see coming back. I shall be economical in the {lane}.'] },
    quist: { name: 'Rear Admiral Pell Quist', short: 'Quist', nation: 'dunmere', habit: 'mirror', honest: 0.5, said: 'Mirrors your orders two weeks late', look: { face: 1, hat: 'bicorne', hair: 0, beard: 2, coat: 1, age: 1 },
      letters: ['You did something clever in the {lane}, once. I admire it. I may do it too.', 'Imitation is a compliment. The {lane}, as you taught me.', 'I keep your old orders in a drawer. The {lane} is on top.'] },
    vey: { name: 'Admiral Constance Vey', short: 'Vey', nation: 'dunmere', habit: 'alternator', honest: 0.5, said: 'Alternates two plans, week by week', look: { face: 2, hat: 'cap', hair: 3, beard: 0, coat: 2, age: 1 },
      letters: ['Tides come in and go out. So do I. The {lane}.', 'Ebb and flood, Clerk. This week, flood, in the {lane}.', 'Last week I was somewhere else. Make of that what you can. The {lane}.', 'A pendulum is honest, Clerk, if you watch it long enough. The {lane}.'] },
    coyle: { name: 'Grand Admiral Mabry Coyle', short: 'Coyle', nation: 'dunmere', habit: 'reader', honest: 0.55, said: 'Reads the papers, and you', look: { face: 2, hat: 'none', hair: 1, beard: 0, coat: 3, age: 2, glasses: 1 },
      letters: ['I read the Tidewater too. Your raids have a handwriting, and it slopes toward the {lane}.', 'We are the only two who read the losses column. I will be in the {lane}. Or you will think I am.', 'Clerk, we could have been colleagues. The {lane}, this week.'] },
    rusk: { name: 'Commodore Ebbe Rusk', short: 'Rusk', nation: 'hollin', habit: 'honest', honest: 0.95, said: 'Spreads escorts evenly, raids the rich lane', look: { face: 0, hat: 'tricorne', hair: 0, beard: 2, coat: 2, age: 2 },
      letters: ['I will be where I said. That is the whole of my cunning. The {lane}.', 'Spread thin and raid the rich lane: the {lane}, as always.', 'No tricks from me. The {lane}, and good luck to us both.'] }
  };
  const people = {
    you: { name: 'You', look: { face: 1, hat: 'none', hair: 1, coat: 0, age: 0, quill: 1 } },
    rusk: { name: 'Commodore Rusk', look: admirals.rusk.look },
    sprague: { name: 'Lemuel Sprague', look: { face: 2, hat: 'none', hair: 0, beard: 0, coat: 0, age: 2, glasses: 1, apron: 1 } },
    lind: { name: 'Corva Lind', look: { face: 1, hat: 'bonnet', hair: 3, beard: 0, coat: 3, age: 1 } },
    dabney: { name: 'Fenn Dabney', look: { face: 0, hat: 'cap', hair: 2, beard: 1, coat: 0, age: 1 } },
    merrow: { name: 'Bosun Hatch Merrow', look: { face: 0, hat: 'cap', hair: 0, beard: 2, coat: 1, age: 2, patch: 1 } },
    tib: { name: 'Tib Sallis', look: { face: 0, hat: 'none', hair: 2, beard: 0, coat: 0, age: 0 } },
    grisel: { name: 'Mother Grisel', look: admirals.grisel.look },
    coyle: { name: 'Grand Admiral Coyle', look: admirals.coyle.look },
    varga: { name: 'Admiral Varga', look: admirals.varga.look },
    tash: { name: 'Admiral Tash', look: admirals.tash.look },
    aurel: { name: 'Prince Aurel', look: admirals.aurel.look },
    brandt: { name: 'Captain-General Brandt', look: admirals.brandt.look },
    paper: { name: 'The Tidewater Gazette' },
    '': { name: '' }
  };

  // ---- the wars and their engagements
  // eng: id, title, lanes [grain, silver, tar], weeks, fleet (yours, before what you bought), rivals [[admiral, fleet, strength, line lane]],
  // f: features on, goals, wx: chance of a gale (and fog where f has fog), gale/fog: [[week, lane]] for certain, n: neutral hulls per lane, ghost
  const wars = [
    { id: 'w1', name: 'The Grain Tithe', foe: 'varre', intro: 'w1', eng: ['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7', 'e8'] },
    { id: 'w2', name: 'The Tar Quarrel', foe: 'kesk', intro: 'w2', eng: ['e9', 'e10', 'e11', 'e12', 'e13', 'e14', 'e15', 'e16'] },
    { id: 'w3', name: 'The Insured War', foe: 'oster', intro: 'w3', eng: ['e17', 'e18', 'e19', 'e20', 'e21', 'e22', 'e23', 'e24'] },
    { id: 'w4', name: 'The War of Letters', foe: 'varre', intro: 'w4', eng: ['e25', 'e26', 'e27', 'e28', 'e29', 'e30', 'e31'] },
    { id: 'w5', name: 'The Fog Year', foe: 'dunmere', intro: 'w5', eng: ['e32', 'e33', 'e34', 'e35', 'e36', 'e37', 'e38'] },
    { id: 'w6', name: 'The Last Edition', foe: 'dunmere', intro: 'w6', eng: ['e39', 'e40', 'e41', 'e42', 'e43', 'e44', 'e45'] }
  ];
  const B1 = 'salvage sheet', B2 = B1 + ' letter neutral gale', B3 = B2 + ' repair line letters', B4 = B3 + ' insure', B5 = B4 + ' bribe flag', B6 = B5 + ' fog spy';
  const eng = [
    // War 1: the Grain Tithe — escort and raid, salvage, the sheet, frigates, the letter, neutrals, gales
    { id: 'e1', title: 'The Copy Room', lanes: ['furrow', 'coin', 'pitch'], weeks: 3, fleet: 's3', rivals: [['varga', 's1', 0]], f: '', goals: [{ k: 'net', x: 0 }, { k: 'guard', L: 0, x: 1 }, { k: 'lead', by: 8 }] },
    { id: 'e2', title: 'Wreckers’ Wages', lanes: ['furrow', 'coin', 'pitch'], weeks: 4, fleet: 's3t1', rivals: [['varga', 's3', 0]], f: 'salvage', goals: [{ k: 'salvage', x: 2 }, { k: 'lead' }, { k: 'keep' }] },
    { id: 'e3', title: 'Reading the Paper', lanes: ['chaff', 'coin', 'pitch'], weeks: 4, fleet: 's3t1', rivals: [['sloane', 's3', 0]], f: B1, goals: [{ k: 'reckon', w: 1 }, { k: 'lead' }, { k: 'net', x: 12 }] },
    { id: 'e4', title: 'Two Masts', lanes: ['furrow', 'coin', 'pitch'], weeks: 5, fleet: 's3f1t1', rivals: [['varga', 's3f1', 0]], f: B1, goals: [{ k: 'lead' }, { k: 'prizes', x: 3 }, { k: 'guard', L: 1, x: 2 }] },
    { id: 'e5', title: 'The Letter', lanes: ['furrow', 'coin', 'kettle'], weeks: 5, fleet: 's3f1t1', rivals: [['varga', 's3f1', 0]], f: B1 + ' letter', goals: [{ k: 'lead' }, { k: 'prizes', x: 4 }, { k: 'net', x: 20 }] },
    { id: 'e6', title: 'White and Green', lanes: ['chaff', 'coin', 'tamsy'], weeks: 5, fleet: 's3f1t1', rivals: [['sloane', 's3f1', 1]], f: B1 + ' letter neutral', n: [1, 1, 1], goals: [{ k: 'lead' }, { k: 'clean' }, { k: 'reckon', w: 2 }] },
    { id: 'e7', title: 'Glass Falling', lanes: ['furrow', 'mirrin', 'pitch'], weeks: 5, fleet: 's3f1t1', rivals: [['varga', 's3t1', 1]], f: B2, gale: [[1, 2], [3, 0]], wx: 0.1, goals: [{ k: 'lead' }, { k: 'salvage', x: 3 }, { k: 'keep' }] },
    { id: 'e8', title: 'The Tithe Convoy', lanes: ['furrow', 'coin', 'pitch'], weeks: 6, fleet: 's3f1t1', rivals: [['varga', 's3f1t1', 1]], f: B2, wx: 0.1, n: [0, 1, 0], goals: [{ k: 'lead' }, { k: 'guard', L: 0, x: 3 }, { k: 'reckon', w: 3 }] },
    // War 2: the Tar Quarrel — repair, ships of the line, letters, prizes, the Quiet Lane
    { id: 'e9', title: 'Iron Weather', lanes: ['chaff', 'coin', 'kettle'], weeks: 5, fleet: 's3f1t1', rivals: [['achter', 's3f1t1', 1]], f: B2 + ' repair', wx: 0.12, goals: [{ k: 'lead' }, { k: 'net', x: 14 }, { k: 'reckon', w: 2 }] },
    { id: 'e10', title: 'The Prince’s Flagship', lanes: ['furrow', 'coin', 'kettle'], weeks: 5, fleet: 's3f2t1', rivals: [['aurel', 's2f1L1', 0, 1]], f: B2 + ' repair line', wx: 0.1, goals: [{ k: 'lead' }, { k: 'prizes', x: 4 }, { k: 'guard', L: 1, x: 2 }] },
    { id: 'e11', title: 'Letters Under Seal', lanes: ['chaff', 'mirrin', 'kettle'], weeks: 5, fleet: 's3f2t1', rivals: [['aurel', 's2f1L1', 1, 2]], f: B3, wx: 0.1, goals: [{ k: 'lead' }, { k: 'reckon', w: 2 }, { k: 'keep' }] },
    { id: 'e12', title: 'Our Own Three-Decker', lanes: ['furrow', 'coin', 'pitch'], weeks: 6, fleet: 's3f1t1L1', rivals: [['dacre', 's3f1t1', 1]], f: B3, wx: 0.1, pos: 0, goals: [{ k: 'lead' }, { k: 'guard', L: 0, x: 2 }, { k: 'net', x: 24 }] },
    { id: 'e13', title: 'Prize Court', lanes: ['chaff', 'coin', 'tamsy'], weeks: 6, fleet: 's3f1t1L1', rivals: [['grisel', 's2f1t2', 2]], f: B3, n: [0, 1, 1], wx: 0.1, pos: 1, goals: [{ k: 'lead' }, { k: 'prizes', x: 5 }, { k: 'clean' }] },
    { id: 'e14', title: 'The Quiet Lane', lanes: ['chaff', 'quiet', 'kettle'], weeks: 5, fleet: 's3f1t1L1', rivals: [['achter', 's3f1t1', 1]], f: B3, ghost: { L: 1, w: [2], n: 1 }, pos: 0, goals: [{ k: 'ghost', w: 2, L: 1 }, { k: 'lead' }, { k: 'keep' }] },
    { id: 'e15', title: 'Kettle Black', lanes: ['furrow', 'mirrin', 'kettle'], weeks: 6, fleet: 's3f1t1L1', rivals: [['dacre', 's3f2t1', 2]], f: B3, wx: 0.12, pos: 2, goals: [{ k: 'lead' }, { k: 'reckon', w: 3 }, { k: 'guard', L: 2, x: 3 }] },
    { id: 'e16', title: 'The Duke’s Silver', lanes: ['chaff', 'coin', 'kettle'], weeks: 6, fleet: 's3f1t1L1', rivals: [['aurel', 's3f1t1L1', 2, 1]], f: B3, wx: 0.12, n: [0, 1, 0], pos: 1, goals: [{ k: 'lead' }, { k: 'prizes', x: 5 }, { k: 'reckon', w: 4 }] },
    // War 3: the Insured War — the Exchange's rates, grudges, averages, two rivals
    { id: 'e17', title: 'Premiums', lanes: ['ashe', 'mirrin', 'pitch'], weeks: 5, fleet: 's3f1t1L1', rivals: [['pennick', 's3f1t1', 1]], f: B4, wx: 0.1, pos: 1, goals: [{ k: 'lead' }, { k: 'reckon', w: 2 }, { k: 'net', x: 16 }] },
    { id: 'e18', title: 'A Ledger of Grudges', lanes: ['ashe', 'coin', 'pitch'], weeks: 6, fleet: 's3f1t1L1', rivals: [['brandt', 's3f2t1', 1]], f: B4, wx: 0.1, pos: 2, goals: [{ k: 'lead' }, { k: 'guard', L: 2, x: 3 }, { k: 'keep' }] },
    { id: 'e19', title: 'Averages', lanes: ['furrow', 'mirrin', 'pitch'], weeks: 6, fleet: 's3f1t1L1', rivals: [['hesk', 's3f2t1', 1]], f: B4, wx: 0.1, pos: 0, goals: [{ k: 'lead' }, { k: 'prizes', x: 5 }, { k: 'reckon', w: 4 }] },
    { id: 'e20', title: 'The Quiet Lane Again', lanes: ['ashe', 'quiet', 'pitch'], weeks: 5, fleet: 's3f1t1L1', rivals: [['pennick', 's3f1t1', 1]], f: B4, ghost: { L: 1, w: [1, 3], n: 1 }, pos: 1, goals: [{ k: 'ghost', w: 3, L: 1 }, { k: 'lead' }, { k: 'clean' }] },
    { id: 'e21', title: 'The Underwriters’ Dinner', lanes: ['saltgate', 'mirrin', 'gullet'], weeks: 6, fleet: 's4f1t1L1', rivals: [['brandt', 's3f2t1', 2]], f: B4, wx: 0.1, pos: 1, goals: [{ k: 'lead' }, { k: 'net', x: 22 }, { k: 'guard', L: 1, x: 2 }] },
    { id: 'e22', title: 'Two Fronts', lanes: ['ashe', 'coin', 'pitch'], weeks: 6, fleet: 's4f1t1L1', rivals: [['brandt', 's2f1', 1], ['pennick', 's2f1t1', 0]], f: B4, wx: 0.1, pos: 1, goals: [{ k: 'lead' }, { k: 'keep' }, { k: 'prizes', x: 6 }] },
    { id: 'e23', title: 'The Rate Card', lanes: ['saltgate', 'mirrin', 'pitch'], weeks: 6, fleet: 's4f1t1L1', rivals: [['hesk', 's3f2t1', 2]], f: B4, wx: 0.1, pos: 2, goals: [{ k: 'reckon', w: 3 }, { k: 'lead' }, { k: 'net', x: 20 }] },
    { id: 'e24', title: 'The League’s Tar', lanes: ['ashe', 'coin', 'pitch'], weeks: 7, fleet: 's4f1t1L1', rivals: [['brandt', 's2f1t1', 1], ['hesk', 's3f1', 1]], f: B4, wx: 0.12, n: [0, 0, 1], pos: 2, goals: [{ k: 'lead' }, { k: 'guard', L: 2, x: 4 }, { k: 'clean' }] },
    // War 4: the War of Letters — bought silence, false colors, a liar
    { id: 'e25', title: 'Ink for Sale', lanes: ['furrow', 'lantern', 'pitch'], weeks: 5, fleet: 's4f1t1L1', rivals: [['sloane', 's3f2t1', 1]], f: B4 + ' bribe', wx: 0.1, pos: 0, goals: [{ k: 'lead' }, { k: 'reckon', w: 2 }, { k: 'net', x: 18 }] },
    { id: 'e26', title: 'The Masquer', lanes: ['chaff', 'lantern', 'kettle'], weeks: 6, fleet: 's4f1t1L1', rivals: [['tash', 's3f2t1', 1]], f: B5, wx: 0.1, pos: 1, goals: [{ k: 'lead' }, { k: 'prizes', x: 5 }, { k: 'keep' }] },
    { id: 'e27', title: 'Tamsy Under Guns', lanes: ['ashe', 'quiet', 'tamsy'], weeks: 6, fleet: 's4f1t1L1', rivals: [['grisel', 's1f1t2', 1], ['tash', 's2f1', 1]], f: B5, n: [1, 1, 2], wx: 0.1, pos: 2, goals: [{ k: 'lead' }, { k: 'clean' }, { k: 'salvage', x: 4 }] },
    { id: 'e28', title: 'Censored', lanes: ['furrow', 'coin', 'pitch'], weeks: 6, fleet: 's4f2t1L1', rivals: [['tash', 's3f1t1L1', 1, 1]], f: B5, wx: 0.1, pos: 0, goals: [{ k: 'lead' }, { k: 'reckon', w: 3 }, { k: 'guard', L: 1, x: 2 }] },
    { id: 'e29', title: 'A Lie in Every Letter', lanes: ['saltgate', 'lantern', 'gullet'], weeks: 6, fleet: 's4f2t1L1', rivals: [['tash', 's3f1t1L1', 2, 2]], f: B5, wx: 0.1, pos: 1, goals: [{ k: 'lead' }, { k: 'prizes', x: 6 }, { k: 'keep' }] },
    { id: 'e30', title: 'The Editor’s Price', lanes: ['furrow', 'coin', 'kettle'], weeks: 6, fleet: 's4f2t1L1', rivals: [['varga', 's2f2', 1], ['sloane', 's2f1t1', 1]], f: B5, wx: 0.1, pos: 0, goals: [{ k: 'lead' }, { k: 'guard', L: 0, x: 3 }, { k: 'net', x: 20 }] },
    { id: 'e31', title: 'Long Furrow, Short Temper', lanes: ['furrow', 'lantern', 'pitch'], weeks: 7, fleet: 's4f2t1L1', rivals: [['tash', 's3f2t1', 2, 0]], f: B5, wx: 0.12, n: [1, 0, 0], pos: 0, goals: [{ k: 'lead' }, { k: 'reckon', w: 4 }, { k: 'clean' }] },
    // War 5: the Fog Year — overdue sail, a spy, the survivors, two rivals
    { id: 'e32', title: 'Two Sail Overdue', lanes: ['saltgate', 'lantern', 'gullet'], weeks: 6, fleet: 's4f2t1L1', rivals: [['quist', 's3f2t1', 1]], f: B5 + ' fog', fog: [[0, 1], [2, 0], [3, 2]], wx: 0.1, pos: 1, goals: [{ k: 'lead' }, { k: 'reckon', w: 2 }, { k: 'keep' }] },
    { id: 'e33', title: 'The Tallow Man', lanes: ['saltgate', 'mirrin', 'gullet'], weeks: 6, fleet: 's4f2t1L1', rivals: [['vey', 's3f2t1', 1]], f: B6, wx: 0.14, pos: 2, goals: [{ k: 'lead' }, { k: 'prizes', x: 6 }, { k: 'guard', L: 1, x: 2 }] },
    { id: 'e34', title: 'What the Bosun Saw', lanes: ['furrow', 'lantern', 'gullet'], weeks: 6, fleet: 's4f2t1L1', rivals: [['quist', 's3f1t1L1', 1, 1]], f: B6, wx: 0.14, pos: 0, goals: [{ k: 'lead' }, { k: 'reckon', w: 3 }, { k: 'net', x: 22 }] },
    { id: 'e35', title: 'Two Versions', lanes: ['saltgate', 'quiet', 'tamsy'], weeks: 6, fleet: 's4f2t1L1', rivals: [['vey', 's3f2t1', 1]], f: B6, ghost: { L: 1, w: [2, 4], n: 1 }, n: [0, 0, 1], wx: 0.1, pos: 1, goals: [{ k: 'ghost', w: 4, L: 1 }, { k: 'lead' }, { k: 'clean' }] },
    { id: 'e36', title: 'Echoes', lanes: ['saltgate', 'lantern', 'gullet'], weeks: 7, fleet: 's4f2t1L1', rivals: [['quist', 's3f1t1', 1], ['vey', 's2f2', 1]], f: B6, wx: 0.12, pos: 1, goals: [{ k: 'lead' }, { k: 'keep' }, { k: 'prizes', x: 6 }] },
    { id: 'e37', title: 'The Hesper’s Return', lanes: ['ashe', 'quiet', 'tamsy'], weeks: 7, fleet: 's4f2t1L1', rivals: [['achter', 's3f1t1', 1], ['quist', 's3f2', 1]], f: B6, n: [0, 1, 1], wx: 0.12, pos: 2, goals: [{ k: 'lead' }, { k: 'clean' }, { k: 'salvage', x: 4 }] },
    { id: 'e38', title: 'Fog on the Coin Road', lanes: ['saltgate', 'coin', 'gullet'], weeks: 7, fleet: 's4f2t1L1', rivals: [['vey', 's3f1t1', 2], ['quist', 's2f2', 1]], f: B6, fog: [[1, 1], [4, 1]], wx: 0.14, pos: 1, goals: [{ k: 'lead' }, { k: 'guard', L: 1, x: 3 }, { k: 'net', x: 24 }] },
    // War 6: the Last Edition — the reader across the water, every flag at sea
    { id: 'e39', title: 'The Reader', lanes: ['saltgate', 'lantern', 'gullet'], weeks: 6, fleet: 's4f2t1L1', rivals: [['coyle', 's3f1t1L1', 1, 1]], f: B6, wx: 0.12, pos: 0, goals: [{ k: 'lead' }, { k: 'reckon', w: 3 }, { k: 'keep' }] },
    { id: 'e40', title: 'Paper Against Paper', lanes: ['furrow', 'coin', 'gullet'], weeks: 7, fleet: 's4f2t1L1', rivals: [['coyle', 's2f1t1', 1], ['tash', 's2f1', 1]], f: B6, wx: 0.12, pos: 1, goals: [{ k: 'lead' }, { k: 'guard', L: 1, x: 3 }, { k: 'prizes', x: 6 }] },
    { id: 'e41', title: 'The Quiet Lane Opened', lanes: ['ashe', 'quiet', 'tamsy'], weeks: 6, fleet: 's4f2t1L1', rivals: [['coyle', 's3f2t1', 2]], f: B6, ghost: { L: 1, w: [1, 3, 5], n: 1 }, n: [0, 0, 1], wx: 0.1, pos: 2, goals: [{ k: 'ghost', w: 5, L: 1 }, { k: 'lead' }, { k: 'clean' }] },
    { id: 'e42', title: 'Every Flag at Sea', lanes: ['chaff', 'coin', 'pitch'], weeks: 7, fleet: 's4f2t1L1', rivals: [['brandt', 's2f1', 1], ['varga', 's1f1', 1], ['aurel', 's1L1', 1, 2]], f: B6, wx: 0.12, pos: 1, goals: [{ k: 'lead' }, { k: 'keep' }, { k: 'net', x: 20 }] },
    { id: 'e43', title: 'The Exchange Burns', lanes: ['ashe', 'mirrin', 'tamsy'], weeks: 7, fleet: 's4f2t1L1', rivals: [['hesk', 's2f1t1', 2], ['coyle', 's2f2', 1]], f: B6, n: [0, 0, 1], wx: 0.12, pos: 0, goals: [{ k: 'lead' }, { k: 'clean' }, { k: 'prizes', x: 6 }] },
    { id: 'e44', title: 'Night Edition', lanes: ['saltgate', 'lantern', 'gullet'], weeks: 8, fleet: 's4f2t1L1', rivals: [['coyle', 's3f1t1', 2], ['quist', 's2f2', 1]], f: B6, fog: [[3, 1], [5, 0]], wx: 0.12, pos: 1, goals: [{ k: 'lead' }, { k: 'guard', L: 1, x: 3 }, { k: 'keep' }] },
    { id: 'e45', title: 'The Last Edition', lanes: ['furrow', 'coin', 'pitch'], weeks: 8, fleet: 's4f2t1L1', rivals: [['coyle', 's2f1t1', 2], ['varga', 's2f1', 1], ['brandt', 's2f1t1', 1]], f: B6, wx: 0.12, n: [0, 1, 0], pos: 1, goals: [{ k: 'lead' }, { k: 'net', x: 20 }, { k: 'clean' }] }
  ];

  /* ---- scenes: [speaker, text] lines; { ask: [{ t, set, go }] } a choice; { end: id } an ending.
   * Every engagement has a scene before it (its id), after a win (id + 'w') and after a loss (id + 'l'). */
  const scenes = {
    w1: [
      ['', 'Hollin is a rock with a harbor and a habit of carrying other people’s cargo. Its Admiralty fits above a rope shop.'],
      ['you', 'Your work is the copy room. Each week you copy the Tidewater Gazette’s shipping losses into the great ledger. Tons, lanes, weeks. Nobody reads the ledger but you.'],
      ['rusk', 'Varre wants a tithe on every grain hull through the Long Furrow. I have three sloops and a cough. You are the one who says the numbers have a shape?'],
      ['you', 'They do. Varga’s raiders follow silver the way gulls follow a fishing boat. You can see it, week after week, in six-point type.'],
      ['rusk', 'Then see it for me. Three sloops, three weeks. Lose them, and you copy for the rest of your life.']
    ],
    e1: [
      ['rusk', 'Escort guards our merchants in a lane. Raid takes theirs. Every ship goes somewhere; I don’t pay crews to sit in harbor.'],
      ['rusk', 'Seal the orders, and we wait for the paper like everybody else.']
    ],
    e1w: [['rusk', 'Huh. We came out ahead. Don’t let it go to your head. It’s a small head.'], ['you', 'The paper said 60 tons lost on the Coin Road, and none of it ours. So Varga’s raiders were somewhere else, and ours found a convoy alone.']],
    e1l: [['rusk', 'The paper’s honest and the sea is honest. It was the plan that wasn’t. Again.']],
    e2: [
      ['rusk', 'This is the *Mudlark*. She couldn’t fight a rowboat. But where hulls go down, she fishes up the cargo.'],
      ['you', 'Salvage pays only where something sank. And where enemy raiders are still about, they take the tender too.'],
      ['rusk', 'So send her where the fighting was, not where it is. Simple, said nobody who ever tried it.']
    ],
    e2w: [['rusk', 'The *Mudlark* came home low in the water. Tar, mostly. The rope shop downstairs is delighted.']],
    e2l: [['rusk', 'Varga took our coin and our patience. Try it again, and think about where the wrecks will be.']],
    e3: [
      ['sprague', 'Lemuel Sprague, editor of the Tidewater. You read my losses column for pleasure? Nobody does that. I set it in six-point to discourage it.'],
      ['you', 'I keep a sheet. Every way Sloane’s ships could have stood in a week. Your numbers cross most of them out.'],
      ['rusk', 'Tell me where Sloane’s ships were in the second week, before he tells his wife. Then I’ll believe your sheet.']
    ],
    e3w: [['sprague', 'I hear my column won a battle. I have ordered a fresh sort of the numeral 3. The old ones were worn.'], ['rusk', 'Sloane writes that he was “misread”. He was read exactly.']],
    e3l: [['rusk', 'Your sheet and the sea disagree. One of them is wrong, and it isn’t the sea.']],
    e4: [
      ['rusk', 'The Council found money for a frigate. The *Lantern*. She hits as hard as two sloops. Don’t do that sum aloud, it upsets the sloop crews.'],
      ['you', 'Varga has a frigate too now. In the paper it looks exactly like two sloops. That will make the sheet harder.']
    ],
    e4w: [['rusk', 'Varga is writing to the Council about “irregular methods”. Meaning you. Meaning it worked.']],
    e4l: [['rusk', 'A frigate is a lot of ship to lose an argument with. Again.']],
    e5: [
      ['rusk', 'A Letter of Marque, signed by the Council. Raiders who sail under it are privateers, not pirates. The prize court pays them double.'],
      ['you', 'One letter. It names one lane a week. Put it where we will take the most.'],
      ['rusk', 'And where there are neutrals, a letter makes stopping them legal. Remember that later. I’ll remind you anyway.']
    ],
    e5w: [['rusk', 'The prize court paid twice and complained once. I count that a fair week.']],
    e5l: [['rusk', 'A letter is only paper if nobody takes anything under it.']],
    e6: [
      ['grisel', 'Mother Grisel, of Tamsy. My brigs sail every lane under white and green. Touch one and your prize court fines you four crowns a hull.'],
      ['you', 'Neutrals only get stopped when raiders have more guns than the convoy has hulls. Raid where there is enough to raid, and no more.'],
      ['grisel', 'Clever. I’ll leave your wrecks alone, love. Mostly.']
    ],
    e6w: [['grisel', 'Not a scratch on my brigs. You may be the first admiral who can count.'], ['you', 'I’m not an admiral.'], ['grisel', 'No. Not yet.']],
    e6l: [['rusk', 'Sloane guarded his grain like a hen. We need to be the fox, not another hen.']],
    e7: [
      ['sprague', 'Glass falling over the Pitch Run. I print the weather on page one. It sells better than the war.'],
      ['you', 'In a gale every convoy in the lane loses a hull to the sea, and no salvor puts out. The paper counts those losses too.'],
      ['rusk', 'Subtract the weather, then. Varga can’t.']
    ],
    e7w: [['sprague', 'Your clerk subtracted a storm from my column. I didn’t know it could be done.']],
    e7l: [['rusk', 'The sea took her share and Varga took ours. Again, with the weather in your head this time.']],
    e8: [
      ['varga', 'A clerk. Hollin sends a clerk against the Varrish fleet. I shall have my tithe and frame your pen.'],
      ['rusk', 'The tithe convoy is coming down the Long Furrow. Win this and Varre goes home. Lose it and we pay a tenth of every hull, forever.'],
      ['you', 'Varga will go for silver. He always does. I’d bet the copy room on it.']
    ],
    e8w: [
      ['paper', 'VARRE SEEKS TERMS. Admiral Varga recalled. The Long Furrow open to Hollish grain.'],
      ['rusk', 'The Council wants to know what to call you. I told them “Reader of Papers”. There’s no such post. There is now.'],
      ['sprague', 'I set your name in the paper. Six-point. Don’t get ideas.']
    ],
    e8l: [['rusk', 'Varga’s grinning in his cabin. Wipe it off.']],

    w2: [
      ['', 'Peace lasts one winter. Kesk, rich from its silver mines, decides the tar trade should be Keskan too.'],
      ['rusk', 'Prince Aurel has a ship of the line, the *Sunburst*. Gold on the stern. Four guns to a sloop’s one.'],
      ['you', 'And slow. If she changes lanes she spends a week under way. The paper prints where she is sighted. A ship that big can’t hide in six-point.']
    ],
    e9: [
      ['rusk', 'Ships that lose a fight come home with holes. A ship with holes fights as one gun less.'],
      ['rusk', 'The yard mends one for two crowns. Or sail it as it is, if you like gambling with other people’s legs.'],
      ['you', 'The Widow Achter commands for Kesk this time. Her papers make no sense at all. Every week a different shape.']
    ],
    e9w: [['you', 'Achter is no pattern. That is the pattern. You can’t read her, so you guard what costs most to lose.']],
    e9l: [['rusk', 'Even a coin toss beat us. That should make you angry. It makes me tired.']],
    e10: [
      ['aurel', 'The *Sunburst* will be seen this week. I insist on being seen. A prince does not skulk.'],
      ['you', 'Every week Aurel moves his flagship, to be sighted somewhere new. Every week she spends under way, she fires at nothing.'],
      ['rusk', 'A prince who moves for the painters. I could almost like him.']
    ],
    e10w: [['aurel', 'You will be pleased to know the *Sunburst* was seen by everybody. I am told that was the problem.']],
    e10l: [['rusk', 'Four guns in one hull. Watch the sightings. Know where she sat still.']],
    e11: [
      ['you', 'Kesk’s admirals have begun writing to us. Courtesy, they call it. A letter at the start of a week, saying where they will strike.'],
      ['rusk', 'Some of it is true. Find out which of them lie, and how often. That’s worth more than a frigate.']
    ],
    e11w: [['you', 'Aurel told the truth four times in five. Vanity is a kind of honesty.']],
    e11l: [['rusk', 'Letters are a weapon too. Don’t let them point you.']],
    e12: [
      ['rusk', 'The *Patience*. Hollin’s own ship of the line. Older than me and better kept. I want her back with all her paint.'],
      ['rusk', 'Move her as little as you can. Every week under way is a week she does nothing but look grand.'],
      ['you', 'The Dacre twins command Kesk’s tar squadron. They take turns. You can hear it in their letters.']
    ],
    e12w: [['rusk', 'The *Patience* came home. The crew are calling her the *Arithmetic*. I’ve told them to stop. They haven’t.']],
    e12l: [['rusk', 'The twins argued, and still beat us. Listen to which one is talking.']],
    e13: [
      ['grisel', 'Kesk is paying my tenders to fish its lanes. Nothing personal, love. Wrecks are a harvest.'],
      ['you', 'A salvor caught under a raid is taken. The prize court gives her to whoever took her. Grisel has four of them.'],
      ['rusk', 'Ships for free. My favorite price.']
    ],
    e13w: [['grisel', 'You took my *Spoon*! I raised her from a wreck myself.'], ['rusk', 'And now she’s Hollish. The paint is drying.']],
    e13l: [['grisel', 'Better luck, love. My hooks are full.']],
    e14: [
      ['you', 'The brig *Hesper* is reported lost in the Quiet Lane. Sixty tons. Insured at Lind & Daughter, on the Exchange.'],
      ['you', 'I know where our ships were that week. If the sheet says nobody could have sunk her, then somebody is lying, and it isn’t arithmetic.'],
      ['rusk', 'Ships get lost, clerk. The sea doesn’t file a report.']
    ],
    e14w: [['you', 'Week three, the Quiet Lane. One hull more than any fleet on the sea could have sunk. Nothing fits.'], ['rusk', 'Write it down somewhere. Not in the ledger. Somewhere nobody reads.']],
    e14l: [['rusk', 'Mind the war first and the ghosts second.']],
    e15: [
      ['dacre', 'Hal writes: we hit the Kettle. Hew writes: we take turns, and it is my turn to say so.'],
      ['you', 'On even weeks they raid. On odd weeks they guard. I could set a clock by them, if they didn’t keep changing whose clock it is.']
    ],
    e15w: [['dacre', 'Hew writes: it was Hal’s fault. Hal writes: it was Hew’s. They both sign it.']],
    e15l: [['rusk', 'Two of them and one of you. That isn’t why we lost. Again.']],
    e16: [
      ['aurel', 'My father the Duke has asked me to win. I have never been asked anything before. The *Sunburst* will do it.'],
      ['rusk', 'Win this and Kesk goes home. And then, clerk, tell me about your ghost.']
    ],
    e16w: [
      ['paper', 'KESK WITHDRAWS. Prince Aurel to retire to the mountains, “for the light”.'],
      ['rusk', 'Now. The Quiet Lane. The *Hesper*. What do you think happened?'],
      ['you', 'I think a ship was reported lost that nobody sank. I don’t know why yet.'],
      { ask: [{ t: 'Tell Rusk everything', set: 'told', go: 'e16t' }, { t: 'Keep it in a private notebook', set: 'notebook', go: 'e16n' }] }
    ],
    e16t: [['rusk', 'Then we watch it together. If the Admiralty is being robbed, I want to be the one who knows.']],
    e16n: [['you', 'A small notebook, bought from the rope shop. On the first page: Quiet Lane, week three, sixty tons, nothing fits.']],
    e16l: [['aurel', 'How marvelous. I have won something. Please do try again, I should like to win twice.']],

    w3: [
      ['', 'The Oster League goes to war over tar, insurance and a fishing quarrel nobody remembers starting.'],
      ['lind', 'Corva Lind, of Lind & Daughter. I insure both sides of every war on this sea. It is the only way to be sure of being paid.'],
      ['you', 'The Exchange posts a rate for each lane every week. Two in the hundred, and one more for every two guns of raiders it counted there.'],
      ['lind', 'We count very well, Reader. Better than your Gazette, and we don’t take bribes. We give them.']
    ],
    e17: [
      ['you', 'The rates are a second paper. They count raiders, not losses. A lane at five in the hundred had six or seven guns of raiders in it.'],
      ['lind', 'Admiral Pennick insures everything she owns with us. She is our favorite kind of client: careful.']
    ],
    e17w: [['lind', 'You read our rates the way other people read their letters. I will raise them, just to watch you think.']],
    e17l: [['rusk', 'Pennick is a careful admiral. Careful isn’t clever. Again.']],
    e18: [
      ['brandt', 'I keep a ledger of grudges, Hollin. Page one is yours.'],
      ['you', 'Brandt answers every loss a week later, in the lane where it hurt her. Hurt her on purpose, and you choose where she’ll be.']
    ],
    e18w: [['brandt', 'Your page in my ledger is now three pages.']],
    e18l: [['rusk', 'Revenge is predictable. That’s its only virtue. Use it.']],
    e19: [
      ['you', 'Admiral Hesk doesn’t answer my last move. He answers my average. Every week I play, I am teaching him.'],
      ['rusk', 'Then teach him something wrong.']
    ],
    e19w: [['you', 'Hesk wrote me a polite note correcting my average. He was off by one decimal.']],
    e19l: [['rusk', 'Hesk did his sums. Do yours differently.']],
    e20: [
      ['you', 'Another hull lost in the Quiet Lane. Oster, this time, eighty tons of… silver? In a lane that carries sixty-ton brigs.'],
      ['lind', 'Our client was very unlucky. We have paid him in full.'],
      ['you', 'And the Exchange’s own rate for the Quiet Lane says two in the hundred. That means no raiders were counted there. None.']
    ],
    e20w: [['you', 'The rate said nobody raided. The paper said a ship was lost. The sheet says nothing fits. Three papers, one lie.']],
    e20l: [['rusk', 'Ghosts don’t pay wages. The war does. Again.']],
    e21: [
      ['lind', 'Dinner, Reader. Oysters, and a proposal. The Exchange needs someone who reads numbers. There is a desk for you, with a window.'],
      ['lind', 'All you have to do is stop reading the Quiet Lane. It upsets the clients.'],
      { ask: [{ t: 'Take the desk', set: 'bought', go: 'e21b' }, { t: 'Decline, politely', set: 'declined', go: 'e21d' }] }
    ],
    e21b: [['lind', 'Wonderful. You start after the war. Until then, keep winning. Wars are very good for premiums.'], ['', 'Brandt’s squadron is waiting at the Mirrin Strait.']],
    e21d: [['lind', 'Polite. How unusual. The oysters were a gift, then. Do enjoy your war.'], ['', 'Brandt’s squadron is waiting at the Mirrin Strait.']],
    e21w: [['rusk', 'I hear you had oysters with Corva Lind. I hope you counted the shells.']],
    e21l: [['brandt', 'Grudge paid. Next.']],
    e22: [
      ['rusk', 'Two Oster admirals at once. Brandt and Pennick. The paper adds their raids together. So will your sheet.'],
      ['you', 'Two fleets, one column of numbers. The sheet will be wider and less sure. So will they.']
    ],
    e22w: [['brandt', 'Pennick did not avenge me. I have opened a page for Pennick.']],
    e22l: [['rusk', 'Two against one. Pick which of them to hurt first.']],
    e23: [
      ['you', 'Hesk again, sharper this time. The rates and the losses together should pin him down. I will report his week four to the Admiralty.'],
      ['lind', 'Use our rates freely, Reader. All we ask in return is that you never ask where they come from.']
    ],
    e23w: [['you', 'Exactly where I said. Hesk sent a bottle of wine with a note: “Your average has improved.”']],
    e23l: [['rusk', 'Close isn’t a number. Again.']],
    e24: [
      ['brandt', 'The League’s tar comes through the Pitch Run. Take it and the League sues for peace. Lose, and I will write about you for years.'],
      ['rusk', 'Brandt and Hesk together. A grudge and an average. Between them, you might find a pattern neither of them knows they have.']
    ],
    e24w: [
      ['paper', 'OSTER LEAGUE TO TERMS. Insurance rates fall to two in the hundred in every lane but one.'],
      ['you', 'The one is the Quiet Lane, where the rate stays at two, and ships keep going missing.']
    ],
    e24l: [['brandt', 'Another page. I bought a bigger ledger.']],

    w4: [
      ['', 'Varre returns, under a new admiral. Lorne Tash, who writes charming letters, all of them false.'],
      ['sprague', 'I have a confession, Reader. A lane’s figures can be… left out. For three crowns. Not a lie. A silence.'],
      ['you', 'You sell silence.'],
      ['sprague', 'I sell paper. Silence is what isn’t printed on it. Anybody may buy it. Including you.']
    ],
    e25: [
      ['you', 'Three crowns and the paper says “No report” for one lane. Sloane can’t learn what we did there. Neither can I learn what he did.'],
      ['rusk', 'Buying a blindfold for the other fellow. I hate it. Use it.']
    ],
    e25w: [['sprague', 'You paid me three crowns twice. I have bought a fresh case of italic.']],
    e25l: [['rusk', 'Silence doesn’t sail ships. Again.']],
    e26: [
      ['tash', 'Dear Clerk, a confidence between friends: I shall fly whatever colors suit the weather.'],
      ['rusk', 'False colors. Half their escort holds fire, thinking it’s a Tamsy brig. If the raid is beaten off, the colors are seen through, and the prize court fines you.'],
      ['you', 'Tash can do it too. When his raids hurt more than his guns should, he was flying someone else’s flag.']
    ],
    e26w: [['tash', 'A splendid week. I have written to tell you how much I enjoyed losing. That, at least, is true.']],
    e26l: [['rusk', 'Tash lied and it worked. Don’t believe him less. Believe him never.']],
    e27: [
      ['grisel', 'Tash pays well and Tamsy is full of brigs. Mind the white and green, love. There are more of us than ever.'],
      ['you', 'Two neutral hulls in Tamsy Roads. Too many raiders there and the prize court will eat our winnings.']
    ],
    e27w: [['grisel', 'Not a brig touched. I’ll tell my captains you can count. They won’t believe me.']],
    e27l: [['grisel', 'Somebody touched my brigs, love. I won’t say who. You know.']],
    e28: [
      ['you', 'Tash buys silence now. A lane says “No report”, and I didn’t pay for it. That tells me where he was raiding.'],
      ['sprague', 'I sell to everybody. It is the only honest way to be dishonest.']
    ],
    e28w: [['you', 'Every silence Tash bought pointed at his raiders. He paid three crowns to sign his name.']],
    e28l: [['rusk', 'He bought the paper. Buy it back, or read around the hole.']],
    e29: [
      ['tash', 'I would never lie to a reader. Look for me anywhere but the lane I name.'],
      ['you', 'A man who always lies is as useful as one who never does. Once you know which he is.']
    ],
    e29w: [['tash', 'You have read my letters correctly. I am wounded. That is also a lie.']],
    e29l: [['rusk', 'You believed him. Once was enough.']],
    e30: [
      ['sprague', 'Reader, the Quiet Lane notices. They came with the Exchange’s stamp and a sealed fee. I print what is paid for. I never set the numbers myself.'],
      ['sprague', 'I could print a figure for you. Any figure. Tash reads my paper too.'],
      { ask: [{ t: 'Pay for a false figure', set: 'lied', go: 'e30y' }, { t: 'Refuse. The paper stays true', set: 'clean', go: 'e30n' }] }
    ],
    e30y: [['sprague', 'Very well. It will be in Thursday’s edition. I will set it myself. I am not proud of it, but I am precise.'], ['', 'Varga and Sloane sail together against the Long Furrow.']],
    e30n: [['sprague', 'Thank you. I didn’t know I needed someone to say no.'], ['', 'Varga and Sloane sail together against the Long Furrow.']],
    e30w: [['rusk', 'Two old Varrish admirals at once, and both sent home. I’d have paid to see Varga’s face.']],
    e30l: [['varga', 'Silver, Clerk. Always silver. Have you learned nothing?']],
    e31: [
      ['tash', 'The Long Furrow, at last. I will be honest with you, for once. That is a lie, but you will wonder.'],
      ['rusk', 'Beat him, and Varre is done with us for good.']
    ],
    e31w: [
      ['paper', 'VARRE RECALLS TASH. The admiral, asked for comment, gave four, none of them true.'],
      ['dabney', 'Begging pardon, Reader. Fenn Dabney, chandler. I sell candles to every admiralty on this sea. I hear things while I trim the wicks.']
    ],
    e31l: [['tash', 'I won. You may quote me; it is true.']],

    w5: [
      ['', 'Dunmere goes to war in autumn. Fog lies on the Saltgate Reach for weeks at a time, and the paper cannot count through it.'],
      ['sprague', 'In fog I print what I know. “Two sail overdue.” Some are sunk, some are only late. The late ones come in the next week.'],
      ['you', 'So a foggy week is a range, until the next paper closes it.']
    ],
    e32: [
      ['you', 'Quist copies me. Not now, but two weeks later, as if he reads my old orders in a drawer.'],
      ['rusk', 'Then give him old orders worth copying badly.']
    ],
    e32w: [['you', 'Quist raided the lane I raided two weeks before. It was empty. I had made sure.']],
    e32l: [['rusk', 'You fed him your own plan. Feed him something else.']],
    e33: [
      ['dabney', 'Two crowns a whisper, Reader. I’m right two times in three. A fine average, for a candle.'],
      ['you', 'Vey alternates between two plans, ebb and flood. Dabney’s whispers and her rhythm together might be enough.']
    ],
    e33w: [['dabney', 'Pleasure doing business. I sold Vey a candle on Tuesday. She burns them at both ends, alternately.']],
    e33l: [['rusk', 'A spy is a coin with a thumb on it. You still have to catch it.']],
    e34: [
      ['merrow', 'Hatch Merrow, bosun of the *Hesper*. Lost in the Quiet Lane, two years back. I’ve come home, sir. Ma’am. Reader.'],
      ['merrow', 'A black frigate came out of the haze. No colors. Took us off and burned her. Dunmerish, I’d swear it.'],
      ['you', 'A black frigate. In a lane where the Exchange counted no raiders at all.']
    ],
    e34w: [['merrow', 'I’d swear it, Reader. On anything. I’ve been paid to—no. I’d swear it.']],
    e34l: [['rusk', 'Quist is reading you through the fog. Read him back.']],
    e35: [
      ['tib', 'Tib Sallis, cabin boy, *Hesper*. The bosun’s lying. There wasn’t any frigate.'],
      ['tib', 'We sailed into Tamsy at night. A man with a pot of paint changed *Hesper* to *Good Hope*. The bosun got paid more than me.'],
      { ask: [{ t: 'Believe the bosun', set: 'hatch', go: 'e35h' }, { t: 'Believe the boy', set: 'tib', go: 'e35t' }] }
    ],
    e35h: [['merrow', 'Thank you, Reader. A black frigate. Remember it that way.'], ['you', 'I will remember it. I am not sure I believe it.']],
    e35t: [['tib', 'Ask at Tamsy. The *Good Hope* is sixty tons. Same as us. Same as we were.'], ['you', 'Sixty tons. I write it down.']],
    e35w: [['you', 'Week five, the Quiet Lane: one hull too many again. Every time, the same size as a brig that later turns up somewhere else.']],
    e35l: [['rusk', 'Vey ebbed when you flooded. Again.']],
    e36: [
      ['rusk', 'Quist and Vey together. One echoes you, one keeps time. Between them they make a sort of music.'],
      ['you', 'Then I play out of tune.']
    ],
    e36w: [['you', 'Quist copied me two weeks late. Vey kept her rhythm. I played the beat between them.']],
    e36l: [['rusk', 'Music’s not your strength. Counting is. Count.']],
    e37: [
      ['dabney', 'Tamsy’s harbor registry, Reader. Cost me a lot of candles. New ships this year: the *Good Hope*, sixty tons. The *Late Mercy*, eighty. The *Plain Dealing*, sixty.'],
      ['you', 'Lost in the Quiet Lane: sixty, eighty, sixty. To the ton. Nobody sank them. They were renamed, and the insurance was paid.'],
      ['grisel', 'No wreck in the Quiet Lane, love. Not one. I’d know. I’d have a hook in it.']
    ],
    e37w: [['you', 'Lind & Daughter insures a ship. A notice says it’s lost. The paper prints it. The ship sails into Tamsy and comes out new. Lind pays herself.']],
    e37l: [['rusk', 'Achter and Quist don’t care about your ghosts. Win the war first.']],
    e38: [
      ['vey', 'Ebb and flood, Reader. The Coin Road is foggy and so are you.'],
      ['rusk', 'Beat Dunmere’s second fleet and they’ll have to send Coyle. Everyone says Coyle reads the papers too.']
    ],
    e38w: [
      ['paper', 'DUNMERE CALLS FOR ITS GRAND ADMIRAL. Mabry Coyle to command.'],
      ['coyle', 'Clerk. We are the only two who read the losses column. I have wanted to write to you for a year.']
    ],
    e38l: [['vey', 'Flood. Then ebb. You keep arriving at low water.']],

    w6: [
      ['', 'The last war is paid for by bonds. Both admiralties sold them. Lind & Daughter bought them all.'],
      ['coyle', 'I read your raids like handwriting, Clerk. They slope. They always slope toward the silver when you are behind.'],
      ['you', 'Coyle answers what I will do, not what I did. The only way to beat a reader is to write something new.']
    ],
    e39: [
      ['coyle', 'Grand Admiral Coyle. Six weeks, three lanes, two readers. Shall we see who reads faster?'],
      ['rusk', 'Don’t let him get in your head, clerk. There’s not a lot of room and I need it.']
    ],
    e39w: [['coyle', 'You wrote something I could not read. I will be up all night with it.']],
    e39l: [['coyle', 'Your handwriting, Clerk. Change it.']],
    e40: [
      ['tash', 'Coyle hired me. He says I am the only admiral whose lies he can predict. I said that was a lie. He said yes, exactly.'],
      ['you', 'A reader and a liar. One reads me. One writes nonsense. The paper adds them together.']
    ],
    e40w: [['coyle', 'Tash lied to me too. I expected it. He knew I expected it. It became complicated.']],
    e40l: [['rusk', 'Two of them in one column. Untangle them.']],
    e41: [
      ['you', 'The Quiet Lane. Coyle’s squadron fishes the wrecks there, and there are no wrecks. Only notices.'],
      ['coyle', 'I know about the Quiet Lane, Clerk. Dunmere’s brigs vanish there too. I thought it was you.'],
      ['you', 'It was Lind. It was always Lind. Both our navies pay her, and she pays herself from both.']
    ],
    e41w: [['coyle', 'Week six. One hull more than either of us could sink. I checked your sheet against mine. We agree.'], ['lind', 'Reader. A word, before you do something unprofitable.']],
    e41l: [['coyle', 'We could both see it, if we stopped shooting long enough.']],
    e42: [
      ['lind', 'Varre, Oster and Kesk have taken Dunmere’s side. I arranged it. A long war is a good war, for my clients.'],
      ['rusk', 'Three flags against us and one is a prince. Clerk, I’ve had worse weeks. I can’t remember them.']
    ],
    e42w: [['aurel', 'I was seen by everybody once more. It is getting tiresome.'], ['brandt', 'A new ledger. Dedicated to you.']],
    e42l: [['rusk', 'Three fleets. The paper adds them all together. Find the one who is hurting you.']],
    e43: [
      ['lind', 'If you print what you know, the Exchange closes. Both navies lose their money in a week. Nobody will thank you.'],
      ['hesk', 'On the average, Reader, nobody thanks anyone. I am here for the arithmetic.']
    ],
    e43w: [['you', 'Hesk’s squadron is beaten. The rates at the Exchange went up four points in an afternoon. Lind is worried.']],
    e43l: [['lind', 'There. A loss. Losses are very good for premiums.']],
    e44: [
      ['sprague', 'I set type at night, Reader. Whatever you decide to print, I can set it by dawn. All of it. In ten-point. Readable.'],
      ['coyle', 'One more week, Clerk, and one more after that. Then one of us will have to stop.']
    ],
    e44w: [['coyle', 'The fog lifted and you were where I didn’t look. I am glad, in a way I can’t explain to my Council.']],
    e44l: [['rusk', 'Night is long. Go again.']],
    e45: [
      ['coyle', 'The last week of the last war, Clerk. Varga and Brandt sail with me. Everybody reads the paper now.'],
      ['rusk', 'Whatever you print after, win this first. I want to be alive for the argument.']
    ],
    e45w: [
      ['', 'The coalition’s fleets turn for home. On your desk: the notebook, the sheets, the Tamsy registry, Lind’s rate cards.'],
      ['sprague', 'The forme is ready. The paper goes out at dawn. What goes in it is up to you.'],
      { ask: [
        { t: 'Print everything in the Gazette', need: '!lied', go: 'end_edition' },
        { t: 'Lay it before Rusk and Coyle together', need: 'told', go: 'end_table' },
        { t: 'Take Lind’s desk after all', need: 'bought', go: 'end_ratecard' },
        { t: 'Burn it and take the admiral’s coat', go: 'end_ink' }
      ] }
    ],
    e45l: [['coyle', 'Not yet, Clerk. Not like this. Again.']],

    end_edition: [
      ['paper', 'THE QUIET LANE: A RECKONING. Eleven hulls reported lost. None sunk. All renamed at Tamsy. Every figure checked by the Reader of Papers.'],
      ['sprague', 'Ten-point, front page, no italics. I set it myself. My hands shook and the type didn’t.'],
      ['lind', 'Lind & Daughter has closed its doors. The Daughter has gone to Tamsy. I am told the weather there is mild.'],
      ['coyle', 'Dunmere has no money left to fight. Neither has Hollin. I suppose that is what peace is.'],
      ['rusk', 'You won a war with a newspaper, clerk. Then you won the peace with another one. I still don’t understand how.'],
      { end: 'edition' }
    ],
    end_table: [
      ['', 'A table at Tamsy, neutral ground. Rusk on one side, Coyle on the other. Your sheets between them.'],
      ['coyle', 'Eleven hulls. I checked them twice. Lind sold us both a war.'],
      ['rusk', 'Then we stop buying.'],
      ['', 'The peace of Tamsy is signed on the back of a losses column. Both navies keep a Reader now. They write to each other on Sundays.'],
      { end: 'table' }
    ],
    end_ratecard: [
      ['lind', 'Welcome to the Exchange, Reader. Your desk has a window. Your rate cards will be the best on the sea.'],
      ['', 'The war goes on. Premiums are excellent. Each week the Quiet Lane loses a hull, and you write the notice yourself, in a fine round hand.'],
      ['sprague', 'I still print it. I just don’t read it anymore.'],
      { end: 'ratecard' }
    ],
    end_ink: [
      ['', 'The notebook burns well. Rope-shop paper.'],
      ['rusk', 'Admiral. Say it. Admiral. You’ll get used to the coat.'],
      ['', 'Hollin wins every war it fights for twenty years. The Quiet Lane keeps swallowing ships. Nobody reads the losses column but you.'],
      { end: 'ink' }
    ]
  };
  const endings = {
    edition: { name: 'The Last Edition', text: 'You printed the truth and both navies ran out of money.' },
    table: { name: 'Peace by Arithmetic', text: 'Rusk and Coyle signed on the back of a losses column.' },
    ratecard: { name: 'The Rate Card', text: 'You write the Quiet Lane notices now.' },
    ink: { name: 'Admiral of Ink', text: 'You burned the notebook and took the coat.' }
  };

  // ---- the paper's own small news, a line a week, per war
  const news = [
    ['Rope prices steady.', 'A whale reported in the Long Furrow; the whale declined comment.', 'The Varrish embassy complains of “irregular reading”.', 'Grain up a penny at the Hollin market.', 'Lost: one umbrella, blue, at the Admiralty steps.', 'Sloane’s wife writes to correct last week’s figures. They were correct.', 'Gull numbers at a ten-year high.', 'The Council meets; nothing to report, at length.'],
    ['Kesk silver is down a quarter; Kesk tar up a third.', 'Prince Aurel’s portrait unveiled. Twice.', 'Tar on the docks, tar on the boots, tar in the soup.', 'The Widow Achter wins at dice in Kesk harbor.', 'A three-decker, seen from the cliffs, mistaken for a cathedral.', 'Rusk’s cough reported improved.', 'The rope shop expands into the Admiralty’s back room.', 'A Tamsy brig sells oranges in the Kettle, at war prices.'],
    ['The Exchange posts its rates at noon; crowds form by eleven.', 'Lind & Daughter announce a new office with larger windows.', 'Brandt’s ledger now said to fill two shelves.', 'Admiral Hesk publishes a pamphlet on averages. It sells moderately.', 'Fish prices fall; underwriters do not insure fish.', 'Oysters in season.', 'A clerk is seen reading the rates with a ruler.', 'Pennick buys powder by the pound and argues by the ounce.'],
    ['This newspaper has never printed a falsehood. It has, on occasion, printed nothing.', 'Admiral Tash denies everything, including things he has not been asked.', 'Tamsy brigs paint their hulls a brighter white.', 'A false flag found floating off the Chaff Banks. Owner sought.', 'Sprague & Sons regret a misprint in Tuesday’s tides.', 'Varrish admirals forbidden to write letters on Sundays.', 'Prize court fines up; prize court wigs replaced.'],
    ['Fog again. The lighthouse keepers request candles.', 'Fenn Dabney opens a second shop.', 'Two sailors claiming to be from the *Hesper* seen at the Admiralty.', 'Quist’s orders, found in a tavern, prove to be somebody else’s.', 'Admiral Vey is said to keep two calendars.', 'The fog bell at Saltgate rings for nineteen hours.', 'Tamsy registers four new brigs this month.'],
    ['Bond prices fall; Lind & Daughter buy.', 'Grand Admiral Coyle seen buying every newspaper on the Dunmere quay.', 'The Exchange extends its hours.', 'A notice in this column, paid for, says all is well. This newspaper agrees, for a fee.', 'Rusk seen smiling; doctors called.', 'Night edition planned; Sprague buys more lamps.', 'Tamsy denies everything, politely.']
  ];

  const help = [
    'Each week every admiral orders every ship to <b>Escort</b>, <b>Raid</b> or <b>Salvage</b> in one of three lanes. Drag a ship to a box, or tap the ship, then the box.',
    'Raiders sink one enemy hull for each gun more than the escorts there. Escorts who are outgunned, or raiders who are beaten off, come home damaged.',
    'Salvors bring in half the value of what sank in their lane, but are taken if enemy raiders get through there. In a gale no salvor puts out.',
    'The <b>Gazette</b> prints only the losses per lane, never who did it. Your <b>Sheet</b> keeps what the rival could have done.',
    'A ship of the line that changes lanes spends the week under way. The paper says where it was sighted.',
    'Too many raiders for a convoy stop neutral brigs: a fine, unless the lane holds your <b>Letter of Marque</b>, which also pays double.',
    'On a desktop: number keys 1–9 send the picked ship to a box, <kbd>Enter</kbd> seals, <kbd>G</kbd> the Gazette, <kbd>D</kbd> the Sheet.'
  ];

  const Story = { lanes, isles, nations, admirals, people, wars, eng, scenes, endings, news, help };
  if (typeof module === 'object' && module.exports) module.exports = Story; else window.__marqueStory = Story;
})();
