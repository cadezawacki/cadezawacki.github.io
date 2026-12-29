/* On Camera — the assignments. Each make(H) returns one event: its set (far things), its cast (people and things
 * with paths [t, x, d, z, arc, ease], actions [t, name, arg] and facings [t, dir]), its moments (t, width, cue),
 * what the desk wants, the better picture nobody asked for (scoop), and where Dot is and what she does (clue).
 * H.s shifts the whole event a little when it is shot again; H.j jitters; H.crowd and H.walker make people. */
(function () {
  'use strict';
  const PARTS = [
    { paper: 'The Linwood Ledger', motto: 'Every Thursday since 1968', editor: 'Gus Amaro', red: '#b3302a', year: 1 },
    { paper: 'Harbor County Daily', motto: 'Seven mornings a week', editor: 'Priya Nandakumar', red: '#2a5a8a', year: 2 },
    { paper: 'The Brightwater Courier', motto: 'The city’s own paper', editor: 'Lou Brandt', red: '#b3302a', year: 3 },
    { paper: 'The Courier · Late City', motto: 'Printed after midnight', editor: 'Marguerite Obi', red: '#4a3a6a', year: 4 },
    { paper: 'The Continental', motto: 'A national daily', editor: 'Teodor Lisk', red: '#1d4a3a', year: 5 },
    { paper: 'Pressline', motto: 'On the wire, everywhere', editor: 'Hana Szabo', red: '#c4352a', year: 6 }
  ];
  // Dot: the mustard coat, the teal beret, the red and white umbrella
  const DOT = (H, o) => H.a('dot', 'person', Object.assign({ c: ['#d9a21b', '#3a3430', '#9a948c', '#e5b48e'], coat: '#d9a21b', hat: 'beret', hs: 3, h: 1.64, prop: 'umbrella' }, o));
  const SKY = {
    day: ['#6fa6d0', '#8dbad9', '#acd0e3', '#cde2e8'], warm: ['#7fa9cf', '#a9c6dc', '#d6dfd8', '#efe2c8'], dusk: ['#2c3d6a', '#5a5a8a', '#b8708a', '#f0a070'],
    night: ['#0b1124', '#121a34', '#1a2442', '#24304e'], gray: ['#8a96a0', '#9aa5ae', '#acb5bc', '#bec5ca'], dawn: ['#4a6a9a', '#8a9ac0', '#e0b0a0', '#f8d8a8'], storm: ['#3a424c', '#4a535e', '#5a6470', '#6a7480']
  };
  // the rival from the Daily Star: tan raincoat, gray cap, two cameras, always half a step in front of you
  const VANCE = (H, o) => H.a('vance', 'person', Object.assign({ c: ['#b8a27a', '#3a3430', '#2a1c13', '#e5b48e'], coat: '#b8a27a', hat: 'cap', hatC: '#5c6470', h: 1.84, prop: 'camera', bl: 1 }, o));
  // what is in the bag, part by part (an event can say otherwise)
  const KIT = [[], ['long', 'flash'], ['long', 'flash', 'motor', 'ladder'], ['long', 'flash', 'motor', 'ladder', 'body2', 'fast', 'fastlens'], ['long', 'flash', 'motor', 'ladder', 'body2', 'fast', 'fastlens', 'wide', 'af'], ['long', 'flash', 'motor', 'ladder', 'body2', 'fast', 'fastlens', 'wide', 'af']];
  const L = [];
  const ev = o => { const mk = o.make; o.make = H => { const d = mk(H); if (!d.gear) d.gear = KIT[o.part - 1].slice(); return d; }; L.push(o); };

  // =====================================================================================
  // Part 1 — The Linwood Ledger
  // =====================================================================================
  ev({ id: 'ribbon', part: 1, title: 'Ribbon at Pruitt’s', place: 'Main Street, Linwood',
    brief: 'Walt Pruitt reopens the hardware store his father opened. Get him cutting the ribbon. His face, the scissors.',
    say: { front: 'That’s Walt. That’s fifty years of Walt. Front page, kid.', inside: 'It’s the store, it’s the ribbon. Page four, next to the feed prices.', spike: 'I can’t print that. I wouldn’t print that of my own mother.', scoop: 'I sent you for a ribbon and you bring me a dog with a ribbon. Front page. Don’t tell Walt.' },
    heads: [
      ['scoop in:dog', 'Biscuit Takes the Ribbon Home', 'The ribbon at the reopening of Pruitt Hardware left with Biscuit, who belongs to nobody in particular.'],
      ['m:snip face:walt sharp:walt', 'Fifty Years, One Snip', 'Walt Pruitt cuts the ribbon on the rebuilt Pruitt Hardware, Main Street, Saturday.'],
      ['m:snip in:walt !face:walt', 'Pruitt’s Is Open Again', 'Walt Pruitt, seen from an angle he does not favor, opens his store Saturday.'],
      ['in:walt soft', 'Pruitt Hardware Reopens', 'Walt Pruitt, a little out of focus, outside his store Saturday.'],
      ['in:mayor !in:walt', 'Mayor Opens Hardware Store', 'Mayor Rosalind Teague at the reopening of Pruitt Hardware. Walt Pruitt was nearby.'],
      ['', 'Hardware Store Reopens on Main', 'Main Street, Saturday morning.']],
    make(H) {
      const s = H.s;
      return {
        W: 1700, hc: 1.6, len: 34, lv: 14, frames: 12, haze: 0.18, start: { x: 880, y: 30, z: 1, f: 0.32 }, cy: [-170, 150], amb: 'street',
        set: [['sky', { c: SKY.day, g: '#9a968c' }], ['clouds', { n: 6, y: -320, s: 1 }],
          ['facades', { x0: 120, d: 16, list: [[9, 9, '#c98d62', 'FEED & SEED', null, '#f2ead8', '#3a2a1a'], [7, 11, '#8a5a4a'], [7, 8, '#d8cfbd', 'THE LEDGER', null, '#2a2622', '#f2ead8', '#5a4a3a'], [14, 7.5, '#3f6f5a', 'PRUITT HARDWARE', null, '#f2ead8', '#2a2622', '#c4352a', '#c4352a'], [8, 10, '#b8a58a'], [10, 8.5, '#7a8a9a', 'DINER', null, '#c4352a', '#f8f2e4', null, '#2f6db5']] }],
          ['bunting', { x0: 770, x1: 1150, d: 15.6, h: 4.6 }],
          ['ground', { d0: 13, d1: 16.5, c: '#b8b2a4' }], ['road', { d0: 5.5, d1: 13, c: '#62656b' }], ['ground', { d0: 0.5, d1: 5.5, c: '#aaa597' }],
          ['lamps', { x0: 300, x1: 1500, d: 13.3, n: 4 }], ['box', { x: 1440, w: 1.2, d: 13.2, h1: 2.4, c: '#2f6db5', text: 'BUS', fs: 0.4 }]],
        cast: [
          H.a('ribbon', 'ribbon', { c: ['#c4352a'], p: [[0, 955, 14.7]], a: [[0, 'stand'], [22 + s, 'cut']], f: [[0, 'c']], part: 'walt', gone: 24 + s }),
          H.a('walt', 'person', { c: ['#e9e2d0', '#4a4a4a', '#d8d4cc', '#e5b48e'], vest: '#c4352a', hs: 2, glasses: 1, prop: 'scissors', h: 1.7, p: [[0, 955, 14.2]], a: [[0, 'stand'], [15 + s, 'speak'], [19 + s, 'reach'], [22 + s, 'hold'], [24.6 + s, 'wave'], [27 + s, 'stand']], f: [[0, 'c']] }),
          H.a('mayor', 'person', { c: ['#2f5a8a', '#2f5a8a', '#4b2f1d', '#a56b45'], hs: 1, dress: '#2f5a8a', badge: '#e3b23c', h: 1.68, p: [[0, 880, 14.5]], a: [[0, 'stand'], [22.1 + s, 'clap'], [25 + s, 'stand']], f: [[0, 'c'], [23.6 + s, 'r']] }),
          H.a('junie', 'kid', { c: ['#e9b33a', '#2f6db5', '#7b4a24', '#c98d62'], hs: 1, h: 1.2, p: [[0, 1022, 14.5]], a: [[0, 'stand'], [22 + s, 'cheer'], [23.5 + s, 'point']], f: [[0, 'c'], [23.4 + s, 'r']] }),
          H.a('dog', 'dog', { c: ['#c98d4a', '#f2ede2'], p: [[0, 1075, 13.9], [23.2 + s, 1075, 13.9], [23.9 + s, 1015, 14.4], [24.3 + s, 1010, 14.4], [27 + s, 1350, 13.6], [29 + s, 1600, 13.4]], a: [[0, 'sit'], [23.2 + s, 'run'], [23.9 + s, 'jump', 'ribbon'], [24.3 + s, 'run', 'ribbon']], f: [[0, 'l'], [24.3 + s, 'r']] }),
          ...H.crowd({ id: 'cl', x0: 640, x1: 860, d0: 13.4, d1: 15.6, n: 8, face: 'r', cheer: [[22.3 + s, 25]] }),
          ...H.crowd({ id: 'cr', x0: 1090, x1: 1290, d0: 13.4, d1: 15.6, n: 7, face: 'l', cheer: [[22.3 + s, 25]], turn: [[23.5 + s, 1400, 26 + s]] }),
          H.walker('w1', 10 + s, 1500, 380, 3.0, 1.4, { c: ['#5a6a7a', '#2a3140', '#2a1c13', '#e5b48e'], hat: 'brim' }),
          H.a('bus', 'bus', { c: ['#2f6db5', '#f0ece2'], p: [[26.2 + s, -400, 9.5], [31 + s, 2200, 9.5]], a: [[0, 'stand']], f: [[0, 'r']], bl: 1, on: [26.2 + s, 31 + s] }),
          DOT(H, { p: [[0, 1440, 13.0]], a: [[0, 'stand'], [22.8 + s, 'wave'], [24.2 + s, 'stand']], f: [[0, 'l']] })
        ],
        moments: [
          { id: 'snip', t: 22.15 + s, w: 0.75, cue: 19 + s, who: ['walt'], tip: 'Walt lifts the scissors', snd: 'applause', loud: 0.7 },
          { id: 'grab', t: 24.05 + s, w: 0.8, cue: 23.2 + s, who: ['dog'], tip: 'The dog is off', csnd: 'bark' },
          { id: 'call', t: 23.5 + s, w: 2.4, who: ['dot'] }],
        want: { m: 'snip', in: ['walt', 'ribbon'], face: ['walt'], txt: 'Walt cutting the ribbon. His face, the scissors.' },
        scoop: { m: 'grab', in: ['dog'] },
        clue: { who: 'dot', m: 'call', note: 'By the bus stop, the woman in the mustard coat puts two fingers to her mouth. The dog goes.' }
      };
    }
  });

  ev({ id: 'pumpkin', part: 1, title: 'The Weigh-Off', place: 'Linwood County Fair',
    brief: 'Arliss Dunphy has grown the biggest pumpkin in the county again. Get him with it when the needle stops.',
    say: { front: 'Arliss has eleven of these. He’ll frame this one. Good.', inside: 'A pumpkin. A man. Page six.', spike: 'Kid, it weighs fourteen hundred pounds and it’s orange. How did you miss it?', scoop: 'Opal Fenn’s pumpkin rolling into the pie tent. I’m going to hear about this. Run it.' },
    heads: [
      ['scoop', 'Runaway Gourd Clears Pie Tent', 'Opal Fenn’s entry left its pallet Saturday and went looking for dessert.'],
      ['m:needle face:arliss in:scale', 'Dunphy Does It Again: 1,402 Pounds', 'Arliss Dunphy watches the needle settle on a county record at the Linwood Fair.'],
      ['m:needle in:arliss !face:arliss', 'A Record, From Behind', 'Arliss Dunphy, back to the camera, and his 1,402-pound pumpkin.'],
      ['in:pump1 !in:arliss', 'The Big One', 'The winning pumpkin at the Linwood County Fair weigh-off, Saturday.'],
      ['', 'Fair Weighs Its Pumpkins', 'The weigh-off tent at the Linwood County Fair.']],
    make(H) {
      const s = H.s;
      return {
        W: 1800, hc: 1.6, len: 40, lv: 14.3, frames: 12, haze: 0.22, start: { x: 700, y: 20, z: 1, f: 0.12 }, cy: [-160, 150], amb: 'crowd',
        set: [['sky', { c: SKY.warm, g: '#8aa05a' }], ['sun', { x: 1500, y: -380, r: 30, c: '#fff4d0', glow: 1, sky: '#d6dfd8' }], ['clouds', { n: 5, y: -300, s: 4 }],
          ['hills', { y: 10, a: 40, c: '#7a9a6a', s: 1, w: 260 }], ['trees', { x0: 0, x1: 1800, d: 60, n: 14, h: 9, c: '#4f7a4a', c2: '#5a8a50', s: 2 }],
          ['barn', { x: 260, d: 40, w: 14, h: 8 }], ['tent', { x: 1500, d: 22, w: 8, h: 5, c2: '#2f6db5' }], ['text', { x: 1500, d: 22, h: 3.4, s: 0.55, text: 'PIES', c: '#f6f2e8' }],
          ['tent', { x: 900, d: 17, w: 12, h: 6.5 }], ['banner', { x: 900, d: 16.8, h: 5.2, w: 7, text: 'GIANT PUMPKIN WEIGH-OFF', bh: 0.8 }],
          ['ground', { d0: 0.5, d1: 1e4, c: '#a7b06a', stripes: 10 }], ['fence', { x0: 380, x1: 1400, d: 8.5, h: 0.9 }]],
        cast: [
          H.a('scale', 'scale', { p: [[0, 860, 15]], a: [[0, 'stand'], [18 + s, 'weigh']], f: [[0, 'c']], rec: 1, part: 'pump1' }),
          H.a('pump1', 'pumpkin', { s: 1.25, c: ['#e8782a'], p: [[0, 860, 14.8, 0.25]], a: [[0, 'stand']], f: [[0, 'c']], part: 'scale' }),
          H.a('arliss', 'person', { c: ['#3f6fa0', '#3a4a6a', '#8e8a86', '#e5b48e'], hat: 'cap', hatC: '#3f8f5a', beard: '#9a958c', h: 1.82, p: [[0, 740, 14.2], [12 + s, 740, 14.2], [14 + s, 775, 14.0]], a: [[0, 'stand'], [16 + s, 'look'], [19.6 + s, 'cheer'], [23 + s, 'wave'], [26 + s, 'stand']], f: [[0, 'c'], [16 + s, 'r'], [19.4 + s, 'c']] }),
          H.a('judge', 'person', { c: ['#f0ece2', '#2a3140', '#2a1c13', '#7a4a2e'], prop: 'clip', p: [[0, 1010, 14.6]], a: [[0, 'stand'], [17.5 + s, 'write'], [20 + s, 'point'], [22 + s, 'stand']], f: [[0, 'l']] }),
          H.a('opal', 'person', { c: ['#c25b8c', '#4a3a2c', '#dcc27c', '#f3cfb0'], dress: '#c25b8c', hs: 3, p: [[0, 1230, 13.5]], a: [[0, 'stand'], [19.5 + s, 'clap'], [21 + s, 'stand'], [29.8 + s, 'point'], [31 + s, 'run']], f: [[0, 'l'], [29.6 + s, 'r']] }),
          H.a('pump2', 'pumpkin', { s: 1.0, c: ['#d8a03a'], p: [[0, 1320, 13.8, 0.3], [29.5 + s, 1320, 13.8, 0.3], [31 + s, 1420, 15.5], [34 + s, 1560, 19], [35 + s, 1580, 20]], a: [[0, 'stand']], f: [[0, 'c']] }),
          ...H.crowd({ id: 'cf', x0: 420, x1: 690, d0: 6.2, d1: 7.4, n: 5, face: 'a', cheer: [[19.7 + s, 23.5]], hats: 0.4 }),
          ...H.crowd({ id: 'cg', x0: 1480, x1: 1750, d0: 6.2, d1: 7.4, n: 5, face: 'a', cheer: [[19.7 + s, 23.5]], hats: 0.4 }),
          ...H.crowd({ id: 'cb', x0: 560, x1: 1180, d0: 17.5, d1: 20, n: 10, face: 'c', cheer: [[19.7 + s, 23.5]] }),
          H.walker('w1', 25 + s, 300, 1500, 2.6, 1.1, { c: ['#e9b33a', '#3a3430', '#4b2f1d', '#c98d62'], prop: 'bread' }),
          DOT(H, { p: [[0, 1180, 19], [26 + s, 1180, 19], [28 + s, 1276, 14.0], [30 + s, 1276, 14.0], [33 + s, 1150, 19.5]], a: [[0, 'stand'], [26 + s, 'walk'], [28 + s, 'reach'], [29.6 + s, 'stand'], [30 + s, 'walk'], [33 + s, 'stand']], f: [[0, 'c'], [26 + s, 'm'], [28 + s, 'r'], [30 + s, 'm'], [33 + s, 'c']] })
        ],
        moments: [
          { id: 'needle', t: 19.7 + s, w: 0.8, cue: 17.6 + s, who: ['arliss'], tip: 'The needle is climbing', snd: 'cheer', loud: 0.9 },
          { id: 'roll', t: 30.6 + s, w: 0.9, cue: 29.6 + s, who: ['pump2'], tip: 'Opal’s pumpkin is moving', csnd: 'gasp' },
          { id: 'nudge', t: 28.8 + s, w: 1.6, who: ['dot'] }],
        want: { m: 'needle', in: ['arliss', 'scale'], face: ['arliss'], txt: 'Arliss and the needle. His face when it stops.' },
        scoop: { m: 'roll', in: ['pump2', 'opal'] },
        clue: { who: 'dot', m: 'nudge', note: 'Behind the scale, the woman in the mustard coat leans on the pallet under Opal Fenn’s pumpkin. A minute later it rolls.' }
      };
    }
  });

  ev({ id: 'ballgame', part: 1, title: 'Bottom of the Ninth', place: 'Mill Road Field, Linwood',
    brief: 'The Linwood Hornets need one run for the county title. If the runner tries for home, get the play at the plate: the runner and the catcher.',
    say: { front: 'Safe or out, I don’t care, that’s a picture. Front page.', inside: 'Sports page. The Hornets’ mothers will buy four copies each.', spike: 'Nine innings and I get the back of a hot dog stand.', scoop: 'Mrs. Ocampo, seventy-nine, foul ball, in her hat. Front page, and the game goes inside.' },
    heads: [
      ['scoop in:gran', 'Seventy-Nine, and a Glove for a Hat', 'Ines Ocampo caught a foul ball in her sun hat in the seventh inning at Mill Road Field.'],
      ['m:tag in:runner in:catcher sharp:runner', 'Hornets Take the County by a Slide', 'Teo Vrabel slides under the tag in the ninth to win the county title for Linwood.'],
      ['m:tag soft', 'A Blur at the Plate', 'The winning run, Mill Road Field, Saturday.'],
      ['in:runner', 'Hornets Win County Title', 'Teo Vrabel heads home in the ninth.'],
      ['', 'Hornets Play for the County', 'Mill Road Field, Saturday evening.']],
    make(H) {
      const s = H.s;
      return {
        W: 2000, hc: 1.5, len: 32, lv: 13.4, lvT: [[0, 13.4], [32, 12.6]], frames: 12, haze: 0.2, start: { x: 1000, y: 10, z: 1, f: 0.06 }, cy: [-180, 160], amb: 'crowd', ambLv: 0.45,
        set: [['sky', { c: SKY.dusk, g: '#5c7a4a' }], ['sun', { x: 300, y: -60, r: 34, c: '#ffd9a0', glow: 1, sky: '#f0a070' }], ['clouds', { n: 4, y: -330, s: 7, c: '#f3c9b0' }],
          ['trees', { x0: 0, x1: 2000, d: 90, n: 16, h: 12, c: '#3a5a3a', c2: '#2f4a33', s: 3 }], ['floodlights', { d: 60, x: [250, 1750], h: 22 }],
          ['fence', { x0: -100, x1: 2100, d: 48, h: 2.4, c: '#2f5a3f', gap: 0.6 }], ['ground', { d0: 18, d1: 1e4, c: '#5f8f48', stripes: 14 }],
          ['ground', { d0: 19.5, d1: 26, c: '#b88a5a' }], ['stands', { x0: 1300, x1: 1950, d: 30, h: 5, c: '#7a8a9a' }], ['crowdband', { x0: 1310, x1: 1940, d: 30.5, rows: 3, dd: 1.3 }],
          ['box', { x: 905, w: 0.45, d: 22.1, h1: 0.04, c: '#f6f2e8' }], ['ground', { d0: 0.5, d1: 18, c: '#6a9a50' }]],
        cast: [
          H.a('batter', 'person', { c: ['#e9b33a', '#f0ece2', '#2a1c13', '#c98d62'], hat: 'helmet', hatC: '#2f5a8a', prop: 'bat', p: [[0, 935, 21.8]], a: [[0, 'ready'], [18.6 + s, 'swing'], [19.2 + s, 'stand'], [19.6 + s, 'run']], f: [[0, 'l'], [19.6 + s, 'l']], on: [0, 21 + s] }),
          H.a('catcher', 'person', { c: ['#2f5a8a', '#2a3140', '#191919', '#7a4a2e'], hat: 'helmet', hatC: '#25303a', prop: 'glove', p: [[0, 890, 22.3], [22.6 + s, 890, 22.3], [23.2 + s, 905, 22.1]], a: [[0, 'crouch'], [19 + s, 'stand'], [22.6 + s, 'reach'], [23.3 + s, 'dive'], [24.4 + s, 'lie'], [25.4 + s, 'stand']], f: [[0, 'r'], [22 + s, 'l']] }),
          H.a('ump', 'person', { c: ['#25303a', '#5c6470', '#8e8a86', '#e5b48e'], hat: 'cap', hatC: '#191919', p: [[0, 860, 22.9]], a: [[0, 'crouch'], [19 + s, 'stand'], [23.6 + s, 'point'], [25 + s, 'stand']], f: [[0, 'r']] }),
          H.a('runner', 'person', { c: ['#e9b33a', '#f0ece2', '#4b2f1d', '#e5b48e'], hat: 'helmet', hatC: '#2f5a8a', p: [[0, 330, 24.5], [19.4 + s, 330, 24.5], [22.9 + s, 860, 22.4], [23.4 + s, 905, 22.0]], a: [[0, 'ready'], [19.4 + s, 'run'], [22.9 + s, 'dive'], [23.6 + s, 'lie'], [25 + s, 'cheer']], f: [[0, 'r']] }),
          H.a('ball', 'ball', { c: ['#f6f2e8'], s: 1.2, p: [[0, 1700, 70, 0], [20.4 + s, 1700, 70, 1.5], [23.2 + s, 900, 22.4, 1.0, 6]], a: [[0, 'stand']], on: [20.4 + s, 23.3 + s] }),
          H.a('gran', 'person', { c: ['#f0ece2', '#6d5136', '#e8e2d6', '#c98d62'], hat: 'brim', hatC: '#e9b33a', p: [[0, 1480, 26]], a: [[0, 'sit'], [11.2 + s, 'reach'], [11.9 + s, 'cheer'], [13.5 + s, 'sit']], f: [[0, 'c']] }),
          H.a('foul', 'ball', { c: ['#f6f2e8'], s: 1.2, p: [[10 + s, 935, 22, 1], [11.85 + s, 1480, 26, 1.2, 9]], a: [[0, 'stand']], on: [10 + s, 11.9 + s] }),
          ...H.crowd({ id: 'cs', x0: 1330, x1: 1900, d0: 25, d1: 27, n: 10, seat: 1, face: 'c', cheer: [[23.5 + s, 27]], rows: 2 }),
          ...H.crowd({ id: 'cd', x0: 640, x1: 840, d0: 27, d1: 28, n: 5, face: 'c', cheer: [[23.5 + s, 26]], shirts: ['#e9b33a', '#2f5a8a'] }),
          H.walker('w1', 21.3 + s, 1300, 600, 7, 1.2, { c: ['#d9472b', '#30343a', '#191919', '#a56b45'], prop: 'paper', hat: 'cap' }),
          DOT(H, { p: [[0, 250, 27]], a: [[0, 'stand'], [19.2 + s, 'wave'], [21 + s, 'point'], [22.5 + s, 'stand']], f: [[0, 'r']] })
        ],
        moments: [
          { id: 'tag', t: 23.25 + s, w: 0.6, cue: 20.4 + s, who: ['runner', 'catcher'], tip: 'The runner is going home', snd: 'cheer', csnd: 'crack', loud: 1 },
          { id: 'foul', t: 11.85 + s, w: 0.7, cue: 10 + s, who: ['gran'], tip: 'A foul ball, into the stands', csnd: 'crack' },
          { id: 'send', t: 20 + s, w: 2, who: ['dot'] }],
        want: { m: 'tag', in: ['runner', 'catcher'], txt: 'The play at the plate: the runner and the catcher.' },
        scoop: { m: 'foul', in: ['gran'] },
        clue: { who: 'dot', m: 'send', note: 'Past third base, outside the fence, the mustard coat. She waves the runner on before the coach does.' }
      };
    }
  });

  ev({ id: 'dogshow', part: 1, title: 'Best in Show', place: 'Grange Hall lawn, Linwood',
    brief: 'The agility final. Get Pepper, the collie, in the air over the last hurdle.',
    say: { front: 'A dog in the air is the oldest trick in the paper, and it works every time.', inside: 'The dog people will be pleased. Inside.', spike: 'I see a hurdle. I see grass. The dog has left the newspaper.', scoop: 'The baby and the poodle. Gus Amaro is not made of stone. Front.' },
    heads: [
      ['scoop in:baby', 'The Real Winner', 'Maisie Lund, 2, congratulates Duchess, who did not place.'],
      ['m:leap in:pepper sharp:pepper', 'Pepper Flies', 'Pepper, a border collie, clears the last hurdle on the way to the county agility title.'],
      ['m:leap soft', 'Pepper, Very Fast', 'Pepper the collie, moving faster than the shutter.'],
      ['in:pepper', 'Collie Takes Agility Title', 'Pepper at the Grange Hall dog show.'],
      ['', 'Dog Show at the Grange', 'The Grange Hall lawn, Sunday.']],
    make(H) {
      const s = H.s;
      return {
        W: 1800, hc: 1.6, len: 34, lv: 12.6, frames: 12, haze: 0.3, hazeC: '#c8ccd0', start: { x: 700, y: 20, z: 1, f: 0.1 }, cy: [-150, 160], amb: 'crowd', ambLv: 0.3,
        set: [['sky', { c: SKY.gray, g: '#7a9070' }], ['clouds', { n: 9, y: -280, s: 11, c: '#d8dde0', dy: 220 }], ['trees', { x0: 0, x1: 1800, d: 70, n: 12, h: 10, c: '#4a6a4a', c2: '#557a52', s: 5 }],
          ['barn', { x: 1400, d: 45, w: 18, h: 9, c: '#e2dccd' }], ['text', { x: 1400, d: 45, h: 4.2, s: 0.9, text: 'GRANGE No. 7', c: '#5a4038' }],
          ['ground', { d0: 0.5, d1: 1e4, c: '#7fa060', stripes: 8 }], ['rope', { x0: 200, x1: 1600, d: 16 }], ['tent', { x: 300, d: 24, w: 7, h: 4.5, c2: '#3f8f5a' }], ['rope', { x0: 200, x1: 1600, d: 7.5 }]],
        cast: [
          H.a('hurdle', 'hurdle', { p: [[0, 947, 11.5]], a: [[0, 'stand']] }),
          H.a('h2', 'hurdle', { p: [[0, 640, 11.5]], a: [[0, 'stand']] }),
          H.a('h3', 'hurdle', { p: [[0, 410, 11.5]], a: [[0, 'stand']] }),
          H.a('pepper', 'dog', { c: ['#2a2622', '#f2ede2'], p: [[0, 300, 11.4], [16 + s, 300, 11.4], [17.4 + s, 520, 11.4, 0, 0.5], [18.8 + s, 760, 11.4, 0, 0.5], [19.6 + s, 885, 11.4], [20.3 + s, 1010, 11.4, 0, 0.65], [21.2 + s, 1180, 11.4], [22 + s, 1240, 11.6]], a: [[0, 'sit'], [16 + s, 'run'], [19.95 + s, 'jump'], [20.6 + s, 'run'], [22 + s, 'sit']], f: [[0, 'r']] }),
          H.a('handler', 'person', { c: ['#3f8f5a', '#2a3140', '#b4502a', '#f3cfb0'], hs: 3, h: 1.66, p: [[0, 330, 12.6], [16 + s, 330, 12.6], [21.5 + s, 1150, 12.6], [23 + s, 1220, 12.4]], a: [[0, 'stand'], [16 + s, 'run'], [21.5 + s, 'cheer'], [23 + s, 'hug']], f: [[0, 'r'], [23 + s, 'c']] }),
          H.a('judge', 'person', { c: ['#25303a', '#25303a', '#e8e2d6', '#e5b48e'], prop: 'clip', hat: 'boater', p: [[0, 1300, 13.5]], a: [[0, 'stand'], [21 + s, 'write'], [24 + s, 'stand']], f: [[0, 'l']] }),
          H.a('duchess', 'dog', { c: ['#f2ede2', '#e8e2d6'], s: 0.8, p: [[0, 600, 8.6]], a: [[0, 'sit']], f: [[0, 'r']] }),
          H.a('baby', 'kid', { c: ['#c25b8c', '#c25b8c', '#dcc27c', '#f3cfb0'], h: 0.85, p: [[0, 520, 8.5], [27 + s, 520, 8.5], [28.3 + s, 585, 8.55]], a: [[0, 'stand'], [27 + s, 'walk'], [28.3 + s, 'hug'], [31 + s, 'stand']], f: [[0, 'c'], [27 + s, 'r']] }),
          ...H.crowd({ id: 'cr', x0: 200, x1: 1600, d0: 17, d1: 19, n: 16, face: 'c', cheer: [[20.2 + s, 23]], props: ['clip', 0.1] }),
          ...H.crowd({ id: 'cf', x0: 1280, x1: 1650, d0: 6.4, d1: 7, n: 4, face: 'a', cheer: [[20.2 + s, 23]] }),
          H.walker('w1', 18.5 + s, 1500, 300, 5.2, 1.3, { k: 'person', c: ['#e57b39', '#2a3140', '#191919', '#7a4a2e'], prop: 'bread' }),
          DOT(H, { p: [[0, 1060, 18], [14 + s, 1060, 18], [15 + s, 1030, 16.4]], a: [[0, 'stand'], [14 + s, 'walk'], [15 + s, 'feed'], [16.5 + s, 'stand']], f: [[0, 'c'], [14 + s, 'l'], [15 + s, 'l'], [16.6 + s, 'c']] })
        ],
        moments: [
          { id: 'leap', t: 19.95 + s, w: 0.5, cue: 16 + s, who: ['pepper'], tip: 'Pepper is off: three hurdles', snd: 'cheer', loud: 0.8 },
          { id: 'kiss', t: 28.6 + s, w: 0.9, cue: 27 + s, who: ['baby'], tip: 'A small visitor for Duchess', csnd: 'ooh' },
          { id: 'treat', t: 15.6 + s, w: 1.6, who: ['dot'] }],
        want: { m: 'leap', in: ['pepper', 'hurdle'], txt: 'Pepper in the air over the last hurdle.' },
        scoop: { m: 'kiss', in: ['baby', 'duchess'] },
        clue: { who: 'dot', m: 'treat', note: 'Past the last hurdle the mustard coat bends down and leaves something on the grass. Pepper jumps higher than she ever has.' }
      };
    }
  });

  ev({ id: 'pancakes', part: 1, title: 'Pancake Breakfast', place: 'Firehouse No. 2, Linwood',
    brief: 'Chief Barlow’s flip is famous. Get the pancake in the air and his face under it. Indoors: the light is poor, so mind the shutter.',
    say: { front: 'Look at that pancake. Hang it in the Louvre. Front.', inside: 'Breakfast, inside, next to the church suppers.', spike: 'It’s dark, it’s soft, it’s a smudge with syrup on it.', scoop: 'The dog. On the plate. With the pancake. I’m laughing, kid. Front.' },
    heads: [
      ['scoop in:spark', 'Sparky Gets the Short Stack', 'The firehouse dalmatian took the chief’s best flip of the morning.'],
      ['m:flip face:chief in:pancake sharp:chief', 'The Chief Flips', 'Fire Chief Ed Barlow at the Firehouse No. 2 pancake breakfast, which raised $1,240.'],
      ['m:flip soft', 'Breakfast in a Hurry', 'Chief Ed Barlow, moving faster than the light allows.'],
      ['in:chief', 'Pancakes at No. 2', 'Chief Ed Barlow at the griddle.'],
      ['', 'Firehouse Breakfast Draws a Crowd', 'Firehouse No. 2, Sunday morning.']],
    make(H) {
      const s = H.s;
      return {
        W: 1500, hc: 1.6, len: 30, lv: 8.6, frames: 12, haze: 0.05, start: { x: 600, y: 10, z: 1, f: 0.15 }, cy: [-110, 140], amb: 'hall', ambLv: 0.4,
        set: [['wall', { d: 14, h: 9, c: '#c9b79a', win: [5, 1.2, 2.2, 6.2, 3.4], wc: '#e6eef0' }], ['wall', { d: 14, h: 0.9, c: '#8a3a2c' }],
          ['banner', { x: 750, d: 13.8, h: 6.6, w: 9, text: 'PANCAKES · FIREHOUSE No. 2', bh: 0.9 }], ['ground', { d0: 0.5, d1: 14, c: '#8a8a86' }],
          ['lines', { at: [11, 8], c: '#a09a8e' }]],
        cast: [
          H.a('truck', 'truck', { c: ['#c4352a', '#e8e2d4'], p: [[0, 300, 12.5]], a: [[0, 'stand']], f: [[0, 'r']] }),
          H.a('grill', 'table', { c: ['#3a3f46'], w: 2.2, p: [[0, 780, 9.2]], a: [[0, 'stand']] }),
          H.a('chief', 'person', { c: ['#f0ece2', '#25303a', '#8e8a86', '#e5b48e'], hat: 'chef', beard: '#8e8a86', prop: 'pan', h: 1.82, p: [[0, 780, 9.7]], a: [[0, 'stand'], [9 + s, 'flip'], [10 + s, 'stand'], [18.4 + s, 'flip'], [19.8 + s, 'hold'], [20.6 + s, 'cheer'], [22 + s, 'stand'], [24.3 + s, 'flip'], [25 + s, 'stand']], f: [[0, 'c']] }),
          H.a('pancake', 'pancake', { p: [[0, 800, 9.4, 1.0], [18.5 + s, 800, 9.4, 1.0], [19.6 + s, 800, 9.4, 1.05, 1.6]], a: [[0, 'stand']], on: [0, 19.7 + s] }),
          H.a('cake2', 'pancake', { p: [[24.4 + s, 800, 9.4, 1.0], [25.5 + s, 1060, 7.8, 0.75, 1.1]], a: [[0, 'stand']], on: [24.4 + s, 40] }),
          H.a('plate', 'plate', { p: [[0, 1060, 7.8, 0.75]], a: [[0, 'stand']] }),
          H.a('tab1', 'table', { c: ['#f0ece2'], w: 2.4, p: [[0, 1080, 8]], a: [[0, 'stand']] }),
          H.a('spark', 'dog', { c: ['#f6f2e8', '#1d1d20'], p: [[0, 1250, 8.4], [24.6 + s, 1250, 8.4], [25.4 + s, 1100, 7.9, 0.55, 0.4], [26.5 + s, 1100, 7.9, 0.55]], a: [[0, 'sit'], [24.6 + s, 'run'], [25.2 + s, 'jump'], [25.7 + s, 'sit']], f: [[0, 'l']] }),
          ...H.crowd({ id: 'cq', x0: 160, x1: 640, d0: 10.5, d1: 12, n: 8, face: 'r', cheer: [[19.6 + s, 22]], props: ['plate', 0.5] }),
          ...H.crowd({ id: 'ct', x0: 900, x1: 1300, d0: 8.4, d1: 8.6, n: 4, seat: 1, face: 'l' }),
          H.walker('w1', 17.6 + s, 1400, 100, 4.4, 0.9, { c: ['#2f6db5', '#2a3140', '#e8e2d6', '#e5b48e'], prop: 'plate' }),
          DOT(H, { prop: null, p: [[0, 1150, 12.4], [16.4 + s, 1150, 12.4], [17.6 + s, 880, 10.3], [19 + s, 880, 10.3], [20.5 + s, 1180, 12.4]], a: [[0, 'stand'], [16.4 + s, 'walk'], [17.6 + s, 'reach'], [18.3 + s, 'stand'], [19 + s, 'walk'], [20.5 + s, 'stand']], f: [[0, 'c'], [16.4 + s, 'm'], [17.6 + s, 'l'], [19 + s, 'm'], [20.6 + s, 'c']] })
        ],
        moments: [
          { id: 'flip', t: 19.0 + s, w: 0.55, cue: 17.4 + s, who: ['chief', 'pancake'], tip: 'The chief winds up', snd: 'applause', loud: 0.6 },
          { id: 'steal', t: 25.35 + s, w: 0.5, cue: 24.3 + s, who: ['spark'], tip: 'One more flip, toward the tables', csnd: 'bark' },
          { id: 'nudge', t: 17.9 + s, w: 1.2, who: ['dot'] }],
        want: { m: 'flip', in: ['chief', 'pancake'], face: ['chief'], txt: 'The pancake in the air, the chief’s face under it.' },
        scoop: { m: 'steal', in: ['spark', 'cake2'] },
        clue: { who: 'dot', m: 'nudge', note: 'Behind the griddle, the woman in the mustard coat says something into the chief’s ear. He flips higher than the ceiling fans.' }
      };
    }
  });

  ev({ id: 'ducks', part: 1, title: 'The Duck Race', place: 'Mill Creek, Linwood',
    brief: 'Five hundred rubber ducks for the library roof. Get the winning duck at the finish tape, with the girl who owns it on the bank.',
    say: { front: 'A duck, a tape, a girl who has never been happier. Front.', inside: 'Ducks, inside. Our readers like ducks.', spike: 'Kid. They’re yellow. They float. You had one job.', scoop: 'Councilman Fry in the creek to his belt. I’ll have to run it. I’m sorry, Harold.' },
    heads: [
      ['scoop in:fry', 'Councilman Takes the Plunge', 'Councilman Harold Fry went in after duck No. 212 and came out without it.'],
      ['m:win in:duck1 in:kid', 'No. 77 Wins It', 'Duck No. 77 crosses the line at the Mill Creek race; Ada Szymanski, 9, bought it for a dollar.'],
      ['m:win in:duck1 !in:kid', 'No. 77 by a Beak', 'The winning duck at the library’s Mill Creek race.'],
      ['in:kid', 'Duck Race Raises Roof Money', 'Ada Szymanski, 9, at the finish.'],
      ['', 'Five Hundred Ducks Go Down Mill Creek', 'Mill Creek, Saturday.']],
    make(H) {
      const s = H.s, ducks = [];
      for (let i = 0; i < 14; i++) { const lag = 0.6 + i * 0.45 + H.r() * 0.6, d = 6.6 + H.r() * 2.4; ducks.push(H.a('dk' + i, 'duck', { c: ['#f2c330'], num: 100 + i * 31, p: [[0, 200 - lag * 22, d], [26 + s + lag, 1150 + lag * 6, d], [40 + s, 1700, d]], a: [[0, 'stand']] })); }
      return {
        W: 1800, hc: 1.5, len: 32, lv: 14.2, frames: 12, haze: 0.22, start: { x: 600, y: 40, z: 1, f: 0.12 }, cy: [-140, 200], amb: 'wind',
        set: [['sky', { c: SKY.day, g: '#8aa86a' }], ['sun', { x: 1400, y: -420, r: 26, c: '#fff8e0' }], ['clouds', { n: 6, y: -300, s: 13 }],
          ['trees', { x0: 0, x1: 1800, d: 40, n: 18, h: 11, c: '#4f8a4a', c2: '#62a058', s: 13 }], ['house', { x: 400, d: 45, w: 10, h: 6, c: '#e2dccd', roof: '#7a3a2c' }],
          ['ground', { d0: 10, d1: 1e4, c: '#7fa860' }], ['water', { d0: 5.4, d1: 10, c: '#4a7f8a', c2: '#6aa0a8' }], ['ground', { d0: 0.5, d1: 5.4, c: '#8aa868' }],
          ['poles', { x: [1150, 1150], d: 5.6, h: 1.6 }], ['poles', { x: [1150], d: 10.2, h: 1.6 }]],
        cast: [
          H.a('tape', 'tape', { c: ['#c4352a'], s: 1.4, p: [[0, 1150, 8]], a: [[0, 'stand'], [26.4 + s, 'break']] }),
          H.a('duck1', 'duck', { c: ['#f2c330'], num: 77, s: 1.6, p: [[0, 180, 7.8], [26.4 + s, 1150, 7.8], [34 + s, 1550, 7.8]], a: [[0, 'stand']] }),
          ...ducks,
          H.a('kid', 'kid', { c: ['#c25b8c', '#2f6db5', '#2a1c13', '#f3cfb0'], hs: 3, h: 1.3, p: [[0, 1050, 10.8], [22 + s, 1050, 10.8], [25 + s, 1200, 10.8]], a: [[0, 'stand'], [22 + s, 'run'], [25 + s, 'point'], [26.3 + s, 'jump'], [27.2 + s, 'cheer']], f: [[0, 'c'], [22 + s, 'm'], [25.1 + s, 'l'], [26.3 + s, 'c']] }),
          H.a('fry', 'person', { c: ['#f0ece2', '#2a3140', '#8e8a86', '#f3cfb0'], vest: '#9a5a33', glasses: 1, p: [[0, 700, 10.6], [12 + s, 700, 10.6], [13.4 + s, 760, 9.6], [14.2 + s, 790, 8.9]], a: [[0, 'stand'], [12 + s, 'walk'], [13.4 + s, 'reach'], [13.8 + s, 'slip'], [14.6 + s, 'wade']], f: [[0, 'c'], [12 + s, 'r'], [14.6 + s, 'c']] }),
          ...H.crowd({ id: 'cb', x0: 1250, x1: 1700, d0: 10.6, d1: 12, n: 9, face: 'c', cheer: [[26.4 + s, 29]] }),
          ...H.crowd({ id: 'cl', x0: 300, x1: 650, d0: 10.6, d1: 12, n: 6, face: 'r' }),
          H.walker('w1', 24.6 + s, 1700, 200, 3.4, 1.3, { c: ['#4fa6b8', '#5c6470', '#dcc27c', '#f3cfb0'], prop: 'flag' }),
          DOT(H, { p: [[0, 420, 11.2], [3 + s, 420, 11.2], [4 + s, 470, 10.3]], a: [[0, 'stand'], [3 + s, 'walk'], [4 + s, 'reach'], [6 + s, 'stand']], f: [[0, 'r'], [6.2 + s, 'c']] })
        ],
        moments: [
          { id: 'win', t: 26.4 + s, w: 0.7, cue: 22 + s, who: ['duck1', 'kid'], tip: 'No. 77 is coming to the tape', snd: 'cheer', loud: 0.8 },
          { id: 'dunk', t: 14.0 + s, w: 0.7, cue: 12.6 + s, who: ['fry'], tip: 'Councilman Fry leans out for a duck', csnd: 'splash' },
          { id: 'poke', t: 4.9 + s, w: 1.8, who: ['dot'] }],
        want: { m: 'win', in: ['duck1', 'tape', 'kid'], txt: 'The winning duck at the tape, the girl on the bank.' },
        scoop: { m: 'dunk', in: ['fry'] },
        clue: { who: 'dot', m: 'poke', note: 'Upstream, at the start, the mustard coat pokes one duck clear of the pack with the point of her umbrella. No. 77.' }
      };
    }
  });

  ev({ id: 'parade', part: 1, title: 'Founders’ Day', place: 'Main Street, Linwood',
    brief: 'The parade. Get Darnell Okafor, the drum major, catching his baton at the top of the toss in front of the Ledger float.',
    say: { front: 'The baton, the boy, the float with our name on it. You’re learning.', inside: 'Parade, inside. Everybody’s in it, so everybody buys it.', spike: 'A parade goes by at three miles an hour and you missed it.', scoop: 'The hat, the wind, the kid. I couldn’t have planned it.' },
    heads: [
      ['scoop in:hatkid', 'Caught on Main Street', 'Owen Pruitt, 6, saved the tuba section’s hat on Founders’ Day.'],
      ['m:toss face:major in:major', 'Up, Up, and Caught', 'Drum major Darnell Okafor leads the Linwood High band on Founders’ Day.'],
      ['m:toss in:major soft', 'The Band Goes By', 'The Linwood High band on Main Street.'],
      ['in:float', 'The Ledger Turns Fifty-Six', 'The Ledger’s float on Founders’ Day.'],
      ['', 'Linwood Marks Founders’ Day', 'Main Street, Saturday.']],
    make(H) {
      const s = H.s, band = [];
      for (let i = 0; i < 8; i++) band.push(H.a('bd' + i, 'person', { c: ['#8f2f3a', '#f0ece2', H.pick(['#2a1c13', '#191919', '#7b4a24']), H.pick(['#e5b48e', '#a56b45', '#7a4a2e'])], hat: 'top', hatC: '#8f2f3a', prop: i % 3 ? 'trumpet' : i === 3 ? 'tuba' : 'drum', p: [[0, -300 - (i >> 1) * 70, 10.4 + (i % 2) * 1.2], [40, 2000 - (i >> 1) * 70, 10.4 + (i % 2) * 1.2]], a: [[0, i % 3 ? 'play' : 'drum']], f: [[0, 'r']] }));
      return {
        W: 2000, hc: 1.6, len: 34, lv: 14.6, frames: 12, haze: 0.16, start: { x: 600, y: 20, z: 1, f: 0.1 }, cy: [-170, 160], amb: 'crowd', ambLv: 0.55, weather: 'confetti', confettiAt: 18,
        set: [['sky', { c: SKY.day, g: '#9a968c' }], ['clouds', { n: 4, y: -330, s: 17 }],
          ['facades', { x0: 80, d: 19, list: [[10, 9, '#b8a58a'], [8, 11, '#8a5a4a', 'BAKERY', null, '#c4352a', '#f2ead8'], [14, 7.5, '#3f6f5a', 'PRUITT HARDWARE', null, '#f2ead8', '#2a2622', '#c4352a'], [7, 8, '#d8cfbd', 'THE LEDGER', null, '#2a2622', '#f2ead8'], [9, 10, '#7a8a9a'], [10, 8.5, '#c98d62', 'FEED & SEED', null, '#f2ead8', '#3a2a1a']] }],
          ['bunting', { x0: 0, x1: 2000, d: 18, h: 5.5 }], ['ground', { d0: 15, d1: 19, c: '#b8b2a4' }], ['road', { d0: 7.8, d1: 15, c: '#62656b', dash: false }], ['ground', { d0: 0.5, d1: 7.8, c: '#aaa597' }]],
        cast: [
          ...band,
          H.a('major', 'person', { c: ['#f0ece2', '#8f2f3a', '#191919', '#7a4a2e'], hat: 'top', hatC: '#f0ece2', prop: 'baton', h: 1.86, p: [[0, -150, 11], [40, 2150, 11]], a: [[0, 'walk'], [19.6 + s, 'throw'], [20.2 + s, 'hold'], [21.6 + s, 'walk']], f: [[0, 'r'], [19.6 + s, 'c'], [21.6 + s, 'r']] }),
          H.a('baton', 'ball', { c: ['#e8e2d4'], s: 0.8, p: [[19.9 + s, 1007, 11, 2.2], [21.2 + s, 1074, 11, 2.2, 5]], a: [[0, 'stand']], on: [19.9 + s, 21.25 + s] }),
          H.a('float', 'float', { c: ['#2f6db5', '#f0ece2'], text: 'THE LEDGER · 56 YEARS', p: [[0, -700, 12.6], [40, 1700, 12.6]], a: [[0, 'stand']], f: [[0, 'r']] }),
          H.a('tuba', 'person', { c: ['#8f2f3a', '#f0ece2', '#2a1c13', '#a56b45'], prop: 'tuba', hat: 'top', hatC: '#8f2f3a', p: [[0, -520, 10.4], [40, 1780, 10.4]], a: [[0, 'play']], f: [[0, 'r']] }),
          H.a('hat', 'ball', { c: ['#8f2f3a'], s: 1.4, p: [[13 + s, 465, 10.4, 2], [14.4 + s, 560, 8.4, 1.0, 1.4]], a: [[0, 'stand']], on: [13 + s, 14.5 + s] }),
          H.a('hatkid', 'kid', { c: ['#3f8f5a', '#2a3140', '#7b4a24', '#f3cfb0'], hs: 1, p: [[0, 575, 7.6], [13.5 + s, 575, 7.6], [14.1 + s, 560, 8.2]], a: [[0, 'stand'], [13.5 + s, 'run'], [14.1 + s, 'jump'], [14.8 + s, 'cheer']], f: [[0, 'c'], [13.5 + s, 'l'], [14.9 + s, 'c']] }),
          ...H.crowd({ id: 'cr', x0: 0, x1: 2000, d0: 15.6, d1: 17.4, n: 20, face: 'c', cheer: [[19.4 + s, 23]], props: ['flag', 0.25] }),
          ...H.crowd({ id: 'cf', x0: 100, x1: 520, d0: 6.6, d1: 7.4, n: 4, face: 'a' }),
          ...H.crowd({ id: 'cg', x0: 1250, x1: 1800, d0: 6.6, d1: 7.4, n: 5, face: 'a' }),
          DOT(H, { p: [[0, 1180, 16.2]], a: [[0, 'stand'], [17.3 + s, 'point'], [18.4 + s, 'wave'], [20 + s, 'stand']], f: [[0, 'c']] })
        ],
        moments: [
          { id: 'toss', t: 21.15 + s, w: 0.5, cue: 19.4 + s, who: ['major', 'baton'], tip: 'The drum major throws', snd: 'cheer', loud: 0.6 },
          { id: 'cap', t: 14.15 + s, w: 0.6, cue: 13 + s, who: ['hatkid'], tip: 'The wind takes a band hat', csnd: 'whistle' },
          { id: 'cue', t: 18 + s, w: 1.6, who: ['dot'] }],
        want: { m: 'toss', in: ['major', 'baton'], face: ['major'], txt: 'The drum major catching his baton, the Ledger float behind.' },
        scoop: { m: 'cap', in: ['hatkid'] },
        clue: { who: 'dot', m: 'cue', note: 'On the curb across the street, the mustard coat lifts her umbrella like a conductor. The confetti goes up a second later.' }
      };
    }
  });

  ev({ id: 'goose', part: 1, title: 'The Mayor and the Goose', place: 'Linwood Green',
    brief: 'Mayor Teague opens the new skating pond. Get her at the lectern, mid-sentence, face to the camera. There’s a long lens in the bag now: use it.',
    say: { front: 'The mayor, the pond, a sentence with a verb in it. Front.', inside: 'Inside, below the snow totals.', spike: 'I’ve seen clearer pictures of the moon.', scoop: 'Kid. The goose. I’m going to frame this in my office. Front page, and God help us all.' },
    heads: [
      ['scoop in:goose in:mayor', 'Mayor Yields the Floor', 'A Canada goose objected to the opening of the Linwood Green skating pond.'],
      ['m:speech face:mayor in:mayor sharp:mayor', 'Pond Is Open, Mayor Says', 'Mayor Rosalind Teague opens the skating pond on Linwood Green.'],
      ['in:mayor !face:mayor', 'Pond Opens on the Green', 'Mayor Rosalind Teague, from the side.'],
      ['', 'Skating Pond Opens', 'Linwood Green, Saturday.']],
    make(H) {
      const s = H.s;
      return {
        W: 1800, hc: 1.6, len: 34, lv: 13.2, frames: 12, haze: 0.35, hazeC: '#dde4ea', start: { x: 600, y: 20, z: 1, f: 0.05 }, cy: [-150, 170], amb: 'wind', weather: 'snow', gear: ['long'],
        set: [['sky', { c: SKY.gray, g: '#d8dee4' }], ['trees', { x0: 0, x1: 1800, d: 60, n: 14, h: 12, c: '#3a4a40', c2: '#4a5a4e', s: 19, pine: 1 }],
          ['bandstand', { x: 1450, d: 40, w: 9, c: '#f2ede2', roof: '#3f6f5a' }], ['ground', { d0: 0.5, d1: 1e4, c: '#eef2f4' }],
          ['water', { d0: 32, d1: 44, c: '#b8ccd8', c2: '#d0e0e8' }], ['bunting', { x0: 700, x1: 1100, d: 30, h: 4 }], ['rope', { x0: 400, x1: 1400, d: 18 }]],
        cast: [
          H.a('lectern', 'lectern', { c: ['#5a4038'], seal: 1, part: 'mayor', p: [[0, 900, 29.5]], a: [[0, 'stand']] }),
          H.a('mayor', 'person', { c: ['#2f5a8a', '#2f5a8a', '#4b2f1d', '#a56b45'], hs: 1, coat: '#2f5a8a', hat: 'scarf', hatC: '#c4352a', badge: '#e3b23c', h: 1.68, p: [[0, 900, 30], [24.6 + s, 900, 30], [27 + s, 1250, 31], [29 + s, 1500, 33]], a: [[0, 'stand'], [14 + s, 'speak'], [17.8 + s, 'point'], [18.7 + s, 'speak'], [24.6 + s, 'run']], f: [[0, 'c'], [24.6 + s, 'r']] }),
          H.a('goose', 'goose', { p: [[0, 400, 34], [21 + s, 400, 34], [24.4 + s, 840, 30.5], [27.2 + s, 1200, 31], [29.2 + s, 1450, 33]], a: [[0, 'walk'], [21 + s, 'walk'], [23.8 + s, 'run']], f: [[0, 'r']] }),
          H.a('aide', 'person', { c: ['#25303a', '#25303a', '#191919', '#e5b48e'], prop: 'notes', p: [[0, 980, 30.6]], a: [[0, 'stand'], [24.8 + s, 'cheer']], f: [[0, 'c'], [24.6 + s, 'l']] }),
          ...H.crowd({ id: 'cr', x0: 500, x1: 1350, d0: 19.5, d1: 21.5, n: 12, face: 'a', hats: 0.8, turn: [[24.5 + s, 1300]], gap: [870, 945] }),
          ...H.crowd({ id: 'sk', x0: 300, x1: 1500, d0: 36, d1: 42, n: 6, face: 'c', act: 'walk' }),
          H.walker('w1', 16.5 + s, 1700, 200, 9, 1.2, { c: ['#c4352a', '#30343a', '#2a1c13', '#e5b48e'], hat: 'beanie', prop: 'shovel' }),
          DOT(H, { p: [[0, 420, 36], [19 + s, 420, 36]], a: [[0, 'stand'], [19.4 + s, 'feed'], [21.5 + s, 'stand']], f: [[0, 'c'], [19.4 + s, 'r'], [21.6 + s, 'c']] })
        ],
        moments: [
          { id: 'speech', t: 17.9 + s, w: 0.8, cue: 15.5 + s, who: ['mayor'], tip: 'She’s coming to the big line', snd: 'applause', loud: 0.5 },
          { id: 'charge', t: 25.4 + s, w: 0.8, cue: 23.6 + s, who: ['goose'], tip: 'Something is crossing the ice', csnd: 'honk' },
          { id: 'crumbs', t: 20.2 + s, w: 1.8, who: ['dot'] }],
        want: { m: 'speech', in: ['mayor'], face: ['mayor'], min: 0.2, txt: 'The mayor mid-sentence, face to you.' },
        scoop: { m: 'charge', in: ['goose', 'mayor'] },
        clue: { who: 'dot', m: 'crumbs', note: 'Across the pond, the mustard coat, a paper bag, a trail of crumbs on the ice leading straight to the lectern.' }
      };
    }
  });

  // =====================================================================================
  // Part 2 — Harbor County Daily
  // =====================================================================================
  ev({ id: 'pigs', part: 2, title: 'The Pig Scramble', place: 'Harbor County Fair, Eastport',
    brief: 'First day at the Daily. The fair’s pig race. Get Hamlet, No. 4, clearing the hay bale. The long lens is yours now; so is the man from the Star.',
    say: { front: 'A pig in the air. Welcome to the Daily. I knew Gus wasn’t lying about you.', inside: 'Fair section. Fine. Pigs are fine.', spike: 'Gus said you were good. Gus says a lot of things.', scoop: 'Is that Vance Lutterby on his back under a pig? Oh, this is a good day. Front.' },
    heads: [
      ['scoop in:vance', 'Star Photographer Meets the Field', 'A photographer from the Eastport Star and Clementine, No. 2, at the Harbor County Fair pig race.'],
      ['m:bale in:hamlet sharp:hamlet', 'When Pigs Fly', 'Hamlet, No. 4, clears the hay bale on his way to the Harbor County Fair pig race title.'],
      ['m:bale soft', 'Hamlet Hurries', 'Hamlet, No. 4, faster than the shutter.'],
      ['in:hamlet', 'Hamlet Wins It', 'Hamlet, the winning pig.'],
      ['', 'Pig Race Packs the Grandstand', 'The Harbor County Fair, Saturday.']],
    make(H) {
      const s = H.s, pigs = [];
      [[2, '#e9a3a0', 0.6], [7, '#f0c0b0', 1.3], [9, '#d89088', 1.9]].forEach((q, i) => pigs.push(H.a('pg' + i, 'pig', { c: [q[1]], num: q[0], p: [[0, 260, 10.6 + i * 0.5], [14 + s, 260, 10.6 + i * 0.5], [22 + s + q[2], 1250, 10.6 + i * 0.5], [26 + s, 1500, 10.6 + i * 0.5]], a: [[0, 'stand'], [14 + s, 'run']], f: [[0, 'r']] })));
      return {
        W: 1800, hc: 1.6, len: 30, lv: 14.4, frames: 12, haze: 0.2, start: { x: 600, y: 20, z: 1, f: 0.1 }, cy: [-160, 170], amb: 'crowd', ambLv: 0.55,
        set: [['sky', { c: SKY.day, g: '#9aa070' }], ['clouds', { n: 6, y: -320, s: 23 }], ['hills', { y: 8, a: 30, c: '#7a9a6a', s: 4 }],
          ['stands', { x0: 150, x1: 1650, d: 22, h: 6, c: '#c9b79a' }], ['crowdband', { x0: 160, x1: 1640, d: 22.4, rows: 3, dd: 1.3 }],
          ['banner', { x: 900, d: 21.5, h: 6.6, w: 10, text: 'SWIFTY’S PIG SCRAMBLE', bh: 0.9, c: '#2a5a8a' }], ['ground', { d0: 0.5, d1: 1e4, c: '#b89a6a' }],
          ['fence', { x0: 150, x1: 1650, d: 13, h: 1.0, c: '#f0ece2' }]],
        cast: [
          H.a('bale', 'crate', { c: ['#d8b860'], p: [[0, 980, 10.4]], a: [[0, 'stand']] }),
          H.a('hamlet', 'pig', { c: ['#f2b8b0'], num: 4, p: [[0, 260, 10.2], [14 + s, 260, 10.2], [18.9 + s, 925, 10.2], [19.7 + s, 1035, 10.2, 0, 1.4], [21.4 + s, 1250, 10.2], [26 + s, 1500, 10.2]], a: [[0, 'stand'], [14 + s, 'run']], f: [[0, 'r']] }),
          ...pigs,
          H.a('clem', 'pig', { c: ['#c98d8a'], num: 2, p: [[0, 1400, 10], [11 + s, 1400, 10], [11.7 + s, 1300, 9.2], [12.6 + s, 1180, 9.0], [14 + s, 1100, 10]], a: [[0, 'run']], f: [[0, 'l']] }),
          VANCE(H, { p: [[0, 1300, 9.6], [11.6 + s, 1300, 9.6], [12.3 + s, 1270, 9.1]], a: [[0, 'shoot'], [11.6 + s, 'fall'], [12.3 + s, 'lie'], [15 + s, 'stand'], [16 + s, 'walk'], [17.6 + s, 'shoot']], f: [[0, 'l'], [16 + s, 'r']], bl: 0 }),
          H.a('swifty', 'person', { c: ['#c4352a', '#2a3140', '#e8e2d6', '#e5b48e'], hat: 'cowboy', hatC: '#6d5136', prop: 'flag', p: [[0, 1250, 11.6]], a: [[0, 'stand'], [14 + s, 'wave'], [21 + s, 'point']], f: [[0, 'l']] }),
          ...H.crowd({ id: 'cr', x0: 160, x1: 1650, d0: 13.6, d1: 15, n: 14, face: 'c', cheer: [[19 + s, 23]], gap: [930, 1040] }),
          H.walker('w1', 17.4 + s, 1700, 100, 5.4, 1.5, { c: ['#4fa6b8', '#2a3140', '#191919', '#7a4a2e'], prop: 'bread' }),
          DOT(H, { p: [[0, 1430, 13.4], [17 + s, 1430, 13.4]], a: [[0, 'stand'], [17.2 + s, 'reach'], [20 + s, 'stand']], f: [[0, 'c'], [17.2 + s, 'l'], [20.1 + s, 'c']] })
        ],
        moments: [
          { id: 'bale', t: 19.3 + s, w: 0.45, cue: 14 + s, who: ['hamlet'], tip: 'They’re off: Hamlet leads', snd: 'cheer', loud: 1 },
          { id: 'flop', t: 12.1 + s, w: 0.7, cue: 11 + s, who: ['vance', 'clem'], tip: 'A pig has escaped the pen', csnd: 'gasp' },
          { id: 'apple', t: 18.2 + s, w: 2, who: ['dot'] }],
        want: { m: 'bale', in: ['hamlet', 'bale'], txt: 'Hamlet, No. 4, clearing the hay bale.' },
        scoop: { m: 'flop', in: ['vance', 'clem'] },
        clue: { who: 'dot', m: 'apple', note: 'Past the finish, the mustard coat holds up a red apple, and No. 4 runs at it like a train. Forty miles from Linwood.' }
      };
    }
  });

  ev({ id: 'football', part: 2, title: 'Friday Night Lights', place: 'Gull Point High, Eastport',
    brief: 'Night game, last play, Gull Point down by four. If they throw to the end zone, get the catch: the receiver and the ball. The lights are poor and the flash won’t reach.',
    say: { front: 'Night football with a ball in it. That’s hard. Nice.', inside: 'Sports, page two. It’s dark, but it’s football.', spike: 'I see the lights. I see something orange. That’s all I see.', scoop: 'Coach Abernathy in a bucket of ice water. People will tape this to refrigerators.' },
    heads: [
      ['scoop in:coach', 'Coach Gets the Bucket', 'Gull Point’s Doreen Abernathy after the last play of the season.'],
      ['m:catch in:receiver in:ball sharp:receiver', 'Gull Point Wins It With No Time Left', 'Malik Haddad catches the winning pass in the end zone as the clock runs out.'],
      ['m:catch soft', 'A Catch in the Dark', 'The winning catch, a little soft under the stadium lights.'],
      ['in:receiver', 'Gulls Win on Last Play', 'Malik Haddad, the Gull Point receiver.'],
      ['', 'Gull Point Plays Under the Lights', 'Friday night, Gull Point High.']],
    make(H) {
      const s = H.s;
      return {
        W: 2000, hc: 1.6, len: 30, lv: 9.6, frames: 12, haze: 0.12, night: 0.55, nightC: '#0e1424', start: { x: 900, y: 10, z: 1, f: 0.05 }, cy: [-200, 160], amb: 'crowd', ambLv: 0.5,
        set: [['sky', { c: SKY.night, g: '#2a4a2a' }], ['stars', { n: 40 }], ['floodlights', { d: 70, x: [200, 1000, 1800], h: 26 }],
          ['stands', { x0: 100, x1: 1900, d: 48, h: 9, c: '#3a3f46' }], ['crowdband', { x0: 110, x1: 1890, d: 48.5, rows: 4, dd: 1.6 }],
          ['ground', { d0: 0.5, d1: 1e4, c: '#3f7a3a', stripes: 18 }], ['lines', { at: [20, 30, 40], c: '#e8eee0' }], ['box', { x: 1500, w: 3, d: 46, h0: 6, h1: 12, c: '#25303a', text: 'GULLS 21  VISITORS 24', fs: 0.5, tc: '#f2c330' }]],
        cast: [
          H.a('goal', 'goalnet', { c: ['#f2c330'], p: [[0, 1350, 38]], a: [[0, 'stand']] }),
          H.a('qb', 'person', { c: ['#2a5a8a', '#f0ece2', '#191919', '#7a4a2e'], hat: 'helmet', hatC: '#f2c330', p: [[0, 500, 26], [17 + s, 500, 26], [18 + s, 450, 26.5]], a: [[0, 'ready'], [17 + s, 'walk'], [19 + s, 'throw'], [20 + s, 'stand'], [23.4 + s, 'cheer']], f: [[0, 'r']] }),
          H.a('receiver', 'person', { c: ['#2a5a8a', '#f0ece2', '#191919', '#a56b45'], hat: 'helmet', hatC: '#f2c330', h: 1.9, p: [[0, 650, 24], [17 + s, 650, 24], [21.8 + s, 1290, 31.5], [22.3 + s, 1330, 32], [24 + s, 1380, 32]], a: [[0, 'ready'], [17 + s, 'run'], [21.8 + s, 'jump'], [22.4 + s, 'hold'], [23.2 + s, 'cheer']], f: [[0, 'r'], [22 + s, 'c']] }),
          H.a('ball', 'ball', { c: ['#8a4a2a'], s: 1.3, p: [[19.1 + s, 480, 26, 2], [22.1 + s, 1310, 31.8, 2.6, 14]], a: [[0, 'stand']], on: [19.1 + s, 22.2 + s] }),
          H.a('dback', 'person', { c: ['#f0ece2', '#c4352a', '#191919', '#e5b48e'], hat: 'helmet', hatC: '#c4352a', p: [[0, 900, 28], [17 + s, 900, 28], [21.9 + s, 1350, 33.5], [23 + s, 1380, 33.5]], a: [[0, 'ready'], [17 + s, 'run'], [21.9 + s, 'jump'], [22.5 + s, 'fall'], [23 + s, 'lie']], f: [[0, 'l'], [17 + s, 'r']] }),
          ...H.crowd({ id: 'ln', x0: 380, x1: 640, d0: 25, d1: 27, n: 6, shirts: ['#f0ece2'], hats: 1, extra: { hat: 'helmet', hatC: '#c4352a' }, act: 'ready', face: 'l' }),
          H.a('coach', 'person', { c: ['#f2c330', '#25303a', '#4b2f1d', '#c98d62'], hat: 'cap', hatC: '#2a5a8a', prop: 'clip', p: [[0, 1060, 12]], a: [[0, 'stand'], [22.6 + s, 'cheer'], [26 + s, 'slip'], [27 + s, 'cheer']], f: [[0, 'r'], [22.6 + s, 'c']] }),
          H.a('dunk1', 'person', { c: ['#2a5a8a', '#f0ece2', '#191919', '#7a4a2e'], hat: 'helmet', hatC: '#f2c330', p: [[0, 1650, 13], [23.4 + s, 1650, 13], [25.6 + s, 1120, 12.4]], a: [[0, 'stand'], [24 + s, 'walk'], [25.6 + s, 'tug']], f: [[0, 'l']] }),
          ...H.crowd({ id: 'bn', x0: 500, x1: 1750, d0: 12.6, d1: 14, n: 7, shirts: ['#2a5a8a'], extra: { hat: 'helmet', hatC: '#f2c330' }, face: 'r', cheer: [[22.3 + s, 26]], gap: [[1030, 1100], [1160, 1560]] }),
          VANCE(H, { p: [[0, 1750, 4.6], [19.6 + s, 1750, 4.6], [21 + s, 1360, 4.6], [21.5 + s, 1250, 4.6], [22.6 + s, 1000, 4.6]], a: [[0, 'stand'], [19.6 + s, 'walk'], [22.6 + s, 'shoot']], f: [[0, 'l'], [22.6 + s, 'a']] }),
          DOT(H, { prop: 'sign', c: ['#d9a21b', '#3a3430', '#9a948c', '#e5b48e'], p: [[0, 560, 45, 4]], a: [[0, 'stand'], [16 + s, 'hold'], [19.4 + s, 'stand']], f: [[0, 'c']] })
        ],
        moments: [
          { id: 'catch', t: 22.15 + s, w: 0.5, cue: 18.6 + s, who: ['receiver', 'ball'], tip: 'The quarterback drops back', snd: 'cheer', loud: 1 },
          { id: 'bucket', t: 26.1 + s, w: 0.7, cue: 24 + s, who: ['coach'], tip: 'Two players with a bucket', csnd: 'splash' },
          { id: 'golong', t: 17.6 + s, w: 2.6, who: ['dot'] }],
        want: { m: 'catch', in: ['receiver', 'ball'], min: 0.32, txt: 'The catch: the receiver and the ball.' },
        scoop: { m: 'bucket', in: ['coach', 'dunk1'] },
        clue: { who: 'dot', m: 'golong', note: 'High in the visitors’ stand, a mustard coat and a hand-lettered sign: GO LONG. The receiver looks up at it before the snap.' }
      };
    }
  });

  ev({ id: 'wedding', part: 2, title: 'The Halsey Wedding', place: 'Halsey Inn garden, Eastport',
    brief: 'Society page. Margo Halsey and Ben Aduba cut the cake. Both faces, the knife in the cake. Under the tent it’s shady.',
    say: { front: 'Society on the front page. My mother will finally be proud of me.', inside: 'The society page, as ordered.', spike: 'Kid, that’s a wedding. They hold still for you. They pose.', scoop: 'The cake. Going. And the best man diving. I’m sorry, Halseys. Front page.' },
    heads: [
      ['scoop in:cake in:bestman', 'Best Man Lives Up to Title', 'Rafael Ostrowski saves the top two tiers at the Halsey-Aduba wedding.'],
      ['m:cut face:margo face:ben in:cake', 'Halsey and Aduba Wed', 'Margo Halsey and Ben Aduba cut the cake at the Halsey Inn, Saturday.'],
      ['m:cut in:margo in:ben', 'A Garden Wedding', 'The Halsey-Aduba wedding, Saturday.'],
      ['', 'Wedding at the Halsey Inn', 'The garden at the Halsey Inn.']],
    make(H) {
      const s = H.s;
      return {
        W: 1600, hc: 1.6, len: 34, lv: 11.6, frames: 12, haze: 0.15, start: { x: 600, y: 20, z: 1, f: 0.12 }, cy: [-150, 160], amb: 'crowd', ambLv: 0.25,
        set: [['sky', { c: SKY.warm, g: '#7a9a6a' }], ['trees', { x0: 0, x1: 1600, d: 40, n: 12, h: 10, c: '#4f7a4a', c2: '#62905a', s: 29 }],
          ['house', { x: 1250, d: 32, w: 18, h: 8, c: '#f0ece2', roof: '#4a5a6a', r: 4 }], ['ground', { d0: 0.5, d1: 1e4, c: '#7fa060' }],
          ['tent', { x: 800, d: 11.5, w: 12, h: 5.5, c: '#f6f2e8', c2: '#f6f2e8' }], ['bunting', { x0: 450, x1: 1150, d: 11.2, h: 3.6, c: ['#f0ece2', '#e8c0c8'] }]],
        cast: [
          H.a('tab', 'table', { c: ['#f6f2e8'], w: 1.6, thin: 1, p: [[0, 800, 9.9]], a: [[0, 'stand']] }),
          H.a('cake', 'cake', { c: ['#f6f2e8', '#e8c0c8'], s: 1.2, p: [[0, 800, 9.85, 0.78], [27.6 + s, 800, 9.85, 0.78], [28.6 + s, 835, 9.5, 0.4]], a: [[0, 'stand'], [26 + s, 'wobble'], [27.6 + s, 'fall'], [28.7 + s, 'stand']], part: 'tab' }),
          H.a('margo', 'person', { c: ['#f6f2e8', '#f6f2e8', '#b4502a', '#f3cfb0'], dress: '#f6f2e8', hat: 'veil', hs: 3, h: 1.68, p: [[0, 760, 10.2]], a: [[0, 'stand'], [17 + s, 'reach'], [20.4 + s, 'hold'], [21.6 + s, 'hug'], [24 + s, 'stand']], f: [[0, 'c'], [17 + s, 'r'], [20.3 + s, 'c']] }),
          H.a('ben', 'person', { c: ['#25303a', '#25303a', '#191919', '#7a4a2e'], h: 1.86, prop: 'bouquet', p: [[0, 838, 10.3]], a: [[0, 'stand'], [17 + s, 'reach'], [20.4 + s, 'cheer'], [21.6 + s, 'hug'], [24 + s, 'stand']], f: [[0, 'c'], [17 + s, 'l'], [20.3 + s, 'c']] }),
          H.a('bestman', 'person', { c: ['#25303a', '#25303a', '#4b2f1d', '#e5b48e'], p: [[0, 1000, 10.8], [27.4 + s, 1000, 10.8], [28.4 + s, 870, 9.7]], a: [[0, 'stand'], [27.4 + s, 'run'], [28.1 + s, 'dive'], [29 + s, 'lie'], [30.5 + s, 'kneel'], [31.5 + s, 'cheer']], f: [[0, 'c'], [27.4 + s, 'l']] }),
          ...H.crowd({ id: 'gs', x0: 380, x1: 680, d0: 11, d1: 12.6, n: 6, face: 'r', cheer: [[20.4 + s, 23]], hats: 0.5, extra: { hat: 'boater' } }),
          ...H.crowd({ id: 'gt', x0: 1080, x1: 1350, d0: 11, d1: 12.6, n: 5, face: 'l', cheer: [[20.4 + s, 23]], hats: 0.5 }),
          VANCE(H, { p: [[0, 1450, 6], [18 + s, 1450, 6], [19.6 + s, 900, 6], [20 + s, 860, 6], [21.6 + s, 300, 6]], a: [[0, 'stand'], [18 + s, 'walk'], [19.6 + s, 'shoot'], [20 + s, 'walk']], f: [[0, 'l'], [19.6 + s, 'a'], [20 + s, 'l']] }),
          H.walker('w1', 23 + s, 100, 1500, 5.6, 1.2, { c: ['#f0ece2', '#25303a', '#191919', '#a56b45'], prop: 'plate' }),
          DOT(H, { prop: null, hat: 'brim', p: [[0, 1180, 11.8], [24 + s, 1180, 11.8], [25.4 + s, 880, 10.3], [26.2 + s, 880, 10.3], [28 + s, 1250, 12]], a: [[0, 'stand'], [24 + s, 'walk'], [25.4 + s, 'reach'], [26.2 + s, 'walk'], [28 + s, 'stand']], f: [[0, 'c'], [24 + s, 'm'], [25.4 + s, 'l'], [26.2 + s, 'm'], [28.1 + s, 'c']] })
        ],
        moments: [
          { id: 'cut', t: 20.7 + s, w: 0.8, cue: 17 + s, who: ['margo', 'ben', 'cake'], tip: 'The knife goes in', snd: 'applause', loud: 0.6 },
          { id: 'save', t: 28.45 + s, w: 0.6, cue: 26 + s, who: ['cake', 'bestman'], tip: 'The cake is leaning', csnd: 'gasp' },
          { id: 'tip', t: 25.6 + s, w: 1.2, who: ['dot'] }],
        want: { m: 'cut', in: ['margo', 'ben', 'cake'], face: ['margo', 'ben'], txt: 'Both faces, the knife in the cake.' },
        scoop: { m: 'save', in: ['cake', 'bestman'] },
        clue: { who: 'dot', m: 'tip', note: 'A guest in a mustard coat and a borrowed sun hat touches the cake table on her way past. Nobody invited her.' }
      };
    }
  });

  ev({ id: 'regatta', part: 2, title: 'Fog on the Bay', place: 'Eastport Harbor regatta',
    brief: 'The Founders’ Cup for eights, in fog. Get the Eastport boat crossing the line, the bow by the finish buoy.',
    say: { front: 'Fog, a boat, a buoy. It looks like a painting. Front.', inside: 'Sports, inside. Rowing people don’t read the front page anyway.', spike: 'That’s fog. That’s a photograph of fog.', scoop: 'The coxswain flying into the bay. That’s the picture of the summer.' },
    heads: [
      ['scoop in:cox', 'Eastport’s Coxswain, Airborne', 'The Eastport eight sends Lena Brodsky into the harbor after winning the Founders’ Cup.'],
      ['m:line in:eastport in:buoy', 'Eastport Takes the Cup Out of the Fog', 'The Eastport eight crosses the finish line in the Founders’ Cup.'],
      ['in:eastport', 'Eastport Wins in the Fog', 'The Eastport eight on the harbor.'],
      ['', 'Regatta Rows On in Fog', 'Eastport Harbor, Sunday morning.']],
    make(H) {
      const s = H.s;
      return {
        W: 2000, hc: 2.2, len: 34, lv: 12.2, frames: 12, haze: 0.55, hazeC: '#d8dde0', hazeD: 50, start: { x: 700, y: 20, z: 1, f: 0.04 }, cy: [-150, 170], amb: 'sea', weather: 'fog', fog: 0.12,
        set: [['sky', { c: ['#c8ced2', '#d0d5d8', '#d8dcde', '#e0e3e4'], g: '#9aa8ae' }], ['lighthouse', { x: 1700, d: 140, h: 20 }],
          ['water', { d0: 0.5, d1: 1e4, c: '#7a8e96', c2: '#94a6ac' }], ['pier', { x0: -100, x1: 400, d0: 8, d1: 40, w: 60, c: '#6a5a48' }]],
        cast: [
          H.a('buoy', 'flare', { c: ['#e8782a'], s: 2.4, p: [[0, 1300, 30.5]], a: [[0, 'stand']] }),
          H.a('eastport', 'eight', { c: ['#f0ece2', '#2a5a8a'], p: [[0, -400, 32], [22.8 + s, 1210, 32], [30 + s, 1900, 32]], a: [[0, 'row']], f: [[0, 'r']] }),
          H.a('rival', 'eight', { c: ['#3a3f46', '#c4352a'], p: [[0, -560, 36], [22.8 + s, 1080, 36], [30 + s, 1780, 36]], a: [[0, 'row']], f: [[0, 'r']] }),
          H.a('cox', 'person', { c: ['#2a5a8a', '#2a5a8a', '#b4502a', '#f3cfb0'], hs: 3, h: 1.6, p: [[25.8 + s, 1600, 31.5, 0.6], [26.8 + s, 1630, 30.6, 0.2, 1.8], [27.2 + s, 1640, 30.4, -0.6]], a: [[0, 'jump'], [26.8 + s, 'swim']], f: [[0, 'c']], on: [25.8 + s, 34] }),
          H.a('launch', 'boat', { c: ['#f0ece2', '#c4352a'], w: 6, p: [[0, 1000, 20], [12 + s, 1100, 20], [24 + s, 1500, 21]], a: [[0, 'stand']], f: [[0, 'r']], bl: 1 }),
          ...H.crowd({ id: 'pr', x0: 120, x1: 380, d0: 12, d1: 22, n: 6, face: 'r', cheer: [[22.8 + s, 26]] }),
          VANCE(H, { p: [[0, 330, 7.5]], a: [[0, 'shoot']], f: [[0, 'r']], bl: 0 }),
          H.a('dotboat', 'boat', { c: ['#d9a21b', '#3a3430'], w: 3, p: [[0, 1360, 28]], a: [[0, 'stand']], f: [[0, 'l']], part: 'dot' }),
          DOT(H, { prop: null, p: [[0, 1360, 27.9, 0.5]], a: [[0, 'sit'], [20.4 + s, 'wave'], [22 + s, 'sit']], f: [[0, 'l']] })
        ],
        moments: [
          { id: 'line', t: 22.8 + s, w: 0.8, cue: 18 + s, who: ['eastport'], tip: 'Two boats, coming out of the fog', snd: 'horn', loud: 0.5 },
          { id: 'toss', t: 26.6 + s, w: 0.6, cue: 25.2 + s, who: ['cox'], tip: 'The Eastport crew is standing up', csnd: 'cheer' },
          { id: 'horn', t: 21 + s, w: 1.6, who: ['dot'] }],
        want: { m: 'line', in: ['eastport', 'buoy'], min: 0.06, txt: 'The Eastport boat at the finish buoy.' },
        scoop: { m: 'toss', in: ['cox'] },
        clue: { who: 'dot', m: 'horn', note: 'In a dinghy past the finish, alone, in the fog: the mustard coat, waving the Eastport boat on with both arms.' }
      };
    }
  });

  ev({ id: 'balloons', part: 2, title: 'Balloon Morning', place: 'Rourke’s Meadow, Eastport',
    brief: 'Dawn, the balloon festival. Get the Daily’s own balloon lifting off, Captain Joss Neary waving from the basket.',
    say: { front: 'Our balloon, in our paper, on our front page. The publisher will cry.', inside: 'Inside. Pretty, though.', spike: 'They’re forty feet tall and very slow.', scoop: 'A dog. In a balloon. Waving. I know dogs can’t wave. Front.' },
    heads: [
      ['scoop in:pup', 'First Dog of the Air', 'Waffles, a beagle, takes off with the Marigold at Rourke’s Meadow.'],
      ['m:lift in:daily in:joss', 'The Daily Goes Up', 'Captain Joss Neary lifts off in the Harbor County Daily’s balloon at dawn.'],
      ['in:daily', 'Balloons Fill the Morning', 'The Daily’s balloon at Rourke’s Meadow.'],
      ['', 'Balloon Festival Opens', 'Rourke’s Meadow, at dawn.']],
    make(H) {
      const s = H.s;
      return {
        W: 2200, hc: 1.6, len: 34, lv: 11.4, lvT: [[0, 11], [34, 12.4]], frames: 12, haze: 0.3, hazeC: '#e8c8b0', start: { x: 900, y: -60, z: 1, f: 0.03 }, cy: [-320, 160], amb: 'wind',
        set: [['sky', { c: SKY.dawn, g: '#6a7a5a' }], ['sun', { x: 1900, y: -20, r: 40, c: '#ffe0a0', glow: 1, sky: '#f8d8a8' }], ['hills', { y: 6, a: 36, c: '#6a7a6a', s: 2, w: 330 }],
          ['trees', { x0: 0, x1: 2200, d: 80, n: 14, h: 10, c: '#4a5a4a', s: 31 }], ['ground', { d0: 0.5, d1: 1e4, c: '#8a9a6a' }]],
        cast: [
          H.a('daily', 'balloon', { c: ['#2a5a8a', '#f0ece2'], s: 1, p: [[0, 1000, 45], [18 + s, 1000, 45], [24 + s, 1030, 45, 6], [34 + s, 1100, 46, 30]], a: [[0, 'stand'], [16.6 + s, 'burn'], [19 + s, 'stand']], part: 'joss' }),
          H.a('joss', 'person', { c: ['#c4352a', '#2a3140', '#8e8a86', '#e5b48e'], hat: 'cap', h: 1.75, p: [[0, 1000, 44.9, 0.3], [18 + s, 1000, 44.9, 0.3], [24 + s, 1030, 44.9, 6.3], [34 + s, 1100, 45.9, 30.3]], a: [[0, 'stand'], [19 + s, 'wave'], [24 + s, 'stand']], f: [[0, 'c']], part: 'daily' }),
          H.a('marigold', 'balloon', { c: ['#e9b33a', '#e8782a'], s: 0.9, p: [[0, 1500, 60, 0], [8 + s, 1500, 60, 0], [20 + s, 1560, 60, 18], [34 + s, 1650, 61, 40]], a: [[0, 'stand'], [7 + s, 'burn'], [9 + s, 'stand']], part: 'pup' }),
          H.a('pup', 'dog', { c: ['#b8783a', '#f2ede2'], s: 0.8, p: [[0, 1500, 59.9, 1.2], [8 + s, 1500, 59.9, 1.2], [20 + s, 1560, 59.9, 19.2], [34 + s, 1650, 60.9, 41.2]], a: [[0, 'jump']], f: [[0, 'c']], part: 'marigold' }),
          H.a('b3', 'balloon', { c: ['#3f8f5a', '#f0ece2', '#c4352a'], s: 0.8, p: [[0, 400, 90, 20], [34, 520, 90, 46]], a: [[0, 'stand']] }),
          H.a('b4', 'balloon', { c: ['#7a4ca0', '#e9b33a'], s: 0.9, p: [[0, 1900, 110, 35], [34, 2000, 110, 60]], a: [[0, 'stand']] }),
          ...H.crowd({ id: 'cr', x0: 300, x1: 1900, d0: 30, d1: 36, n: 14, face: 'a', cheer: [[19 + s, 23]], gap: [960, 1060] }),
          VANCE(H, { p: [[0, 400, 10], [17.2 + s, 400, 10], [19.2 + s, 990, 10], [20 + s, 1040, 10], [22 + s, 1500, 10]], a: [[0, 'stand'], [17.2 + s, 'walk'], [19.2 + s, 'shoot'], [20 + s, 'walk']], f: [[0, 'r'], [19.2 + s, 'a'], [20 + s, 'r']] }),
          DOT(H, { prop: 'torch', p: [[0, 1460, 58], [6 + s, 1460, 58]], a: [[0, 'stand'], [6.5 + s, 'reach'], [8 + s, 'wave'], [10 + s, 'stand']], f: [[0, 'r'], [8 + s, 'c']] })
        ],
        moments: [
          { id: 'lift', t: 20.6 + s, w: 0.9, cue: 16.6 + s, who: ['daily', 'joss'], tip: 'The Daily’s burner roars', snd: 'whistle', loud: 0.5 },
          { id: 'pup', t: 13.4 + s, w: 0.9, cue: 8 + s, who: ['pup'], tip: 'The Marigold has a passenger', csnd: 'bark' },
          { id: 'light', t: 7.4 + s, w: 1.6, who: ['dot'] }],
        want: { m: 'lift', in: ['daily', 'joss'], face: ['joss'], txt: 'The Daily’s balloon lifting off, the captain waving.' },
        scoop: { m: 'pup', in: ['pup', 'marigold'] },
        clue: { who: 'dot', m: 'light', note: 'Under the Marigold, the mustard coat with a lighter in her hand. She waves the beagle aboard and steps back.' }
      };
    }
  });

  ev({ id: 'diner', part: 2, title: 'The Senator Eats', place: 'Pearl’s Diner, Eastport',
    brief: 'Senator Corliss is campaigning over pie. Get him laughing with Pearl at the counter. He hates a flash: one pop and he’ll scowl.',
    say: { front: 'A senator laughing like a person. That never happens. Front.', inside: 'Politics, page three. It’s him, it’s pie.', spike: 'The senator scowling at our flash. He’ll call the publisher.', scoop: 'Coffee on the aide. The senator laughing at it. That’s the campaign in one frame.' },
    heads: [
      ['scoop in:aide in:corliss', 'Campaign Spills Over', 'An aide to Sen. Warren Corliss wears the house coffee at Pearl’s Diner.'],
      ['m:laugh face:corliss in:pearl !flash', 'Senator Corliss, Off the Record', 'Sen. Warren Corliss laughs with Pearl Odom at her diner in Eastport.'],
      ['in:corliss flash', 'The Senator Is Not Amused', 'Sen. Warren Corliss at Pearl’s Diner.'],
      ['in:corliss', 'Senator Stops for Pie', 'Sen. Warren Corliss at Pearl’s Diner.'],
      ['', 'Campaign Comes to Pearl’s', 'Pearl’s Diner, Front Street.']],
    make(H) {
      const s = H.s;
      return {
        W: 1500, hc: 1.6, len: 30, lv: 9.2, frames: 12, haze: 0.04, start: { x: 600, y: 10, z: 1, f: 0.2 }, cy: [-100, 130], amb: 'hall', ambLv: 0.35,
        set: [['wall', { d: 9, h: 6, c: '#e8d8b8', win: [3, 0.4, 2.2, 3.8, 1.6], wc: '#3a4a5a' }], ['wall', { d: 9, h: 1.1, c: '#c4352a' }],
          ['text', { x: 750, d: 8.9, h: 4.6, s: 0.7, text: 'PEARL’S · PIE · COFFEE', c: '#2a5a8a' }], ['ground', { d0: 0.5, d1: 9, c: '#d8d0c0' }], ['lines', { at: [7.6, 6.2, 5], c: '#b8b0a0' }]],
        cast: [
          H.a('counter', 'table', { c: ['#c4352a'], w: 6, thin: 1, p: [[0, 750, 7.1]], a: [[0, 'stand']] }),
          H.a('pearl', 'person', { c: ['#f0ece2', '#2a5a8a', '#191919', '#55331f'], dress: '#4fa6b8', hs: 3, prop: 'plate', h: 1.62, p: [[0, 790, 7.6]], a: [[0, 'stand'], [16 + s, 'speak'], [18.8 + s, 'cheer'], [20 + s, 'stand']], f: [[0, 'l'], [18.6 + s, 'c']] }),
          H.a('corliss', 'person', { c: ['#f0ece2', '#25303a', '#e8e2d6', '#f3cfb0'], vest: '#25303a', glasses: 1, h: 1.84, shy: 1, p: [[0, 700, 6.4]], a: [[0, 'sit'], [16 + s, 'speak'], [18.6 + s, 'cheer'], [20.2 + s, 'sit'], [24.2 + s, 'point'], [25.4 + s, 'sit']], f: [[0, 'r'], [18.4 + s, 'c']] }),
          H.a('aide', 'person', { c: ['#b9c4cc', '#25303a', '#4b2f1d', '#e5b48e'], prop: 'notes', p: [[0, 560, 6.6]], a: [[0, 'stand'], [23.2 + s, 'slip'], [24 + s, 'stand']], f: [[0, 'r'], [23 + s, 'c']] }),
          H.a('cup', 'cup', { p: [[22.6 + s, 790, 7.3, 1.1], [23.3 + s, 570, 6.7, 1.3, 0.5]], a: [[0, 'stand']], on: [22.6 + s, 23.4 + s] }),
          ...H.crowd({ id: 'bt', x0: 900, x1: 1300, d0: 6.4, d1: 6.6, n: 3, seat: 1, face: 'l' }),
          VANCE(H, { p: [[0, 1350, 4.4], [16.4 + s, 1350, 4.4], [17.6 + s, 820, 4.4], [18 + s, 760, 4.4], [19.4 + s, 200, 4.4]], a: [[0, 'stand'], [16.4 + s, 'walk'], [17.6 + s, 'shoot'], [18 + s, 'walk']], f: [[0, 'l'], [17.6 + s, 'a'], [18 + s, 'l']] }),
          H.walker('w1', 11 + s, 100, 1400, 5.0, 1.1, { c: ['#f0ece2', '#2a5a8a', '#191919', '#c98d62'], prop: 'plate' }),
          DOT(H, { prop: 'pan', hat: 'chef', p: [[0, 980, 8.6]], a: [[0, 'stand'], [21.8 + s, 'reach'], [23 + s, 'stand']], f: [[0, 'c'], [21.8 + s, 'l'], [23.1 + s, 'c']] })
        ],
        moments: [
          { id: 'laugh', t: 18.9 + s, w: 0.8, cue: 16 + s, who: ['corliss', 'pearl'], tip: 'Pearl is telling him a story', snd: 'ooh', loud: 0.3 },
          { id: 'spill', t: 23.25 + s, w: 0.6, cue: 22.4 + s, who: ['aide', 'cup'], tip: 'A cup slides off the counter', csnd: 'crash' },
          { id: 'push', t: 22.2 + s, w: 1.2, who: ['dot'] }],
        want: { m: 'laugh', in: ['corliss', 'pearl'], face: ['corliss'], txt: 'The senator laughing with Pearl at the counter.' },
        scoop: { m: 'spill', in: ['aide', 'corliss'] },
        clue: { who: 'dot', m: 'push', note: 'In the kitchen window, a cook in a mustard coat under her apron gives a coffee cup a little push down the counter.' }
      };
    }
  });

  ev({ id: 'bakery', part: 2, title: 'Fire on Front Street', place: 'Varga’s Bakery, Eastport',
    brief: 'A night fire at Varga’s. Get the firefighter bringing the baker down the ladder. The flash reaches seven meters; the fire is farther.',
    say: { front: 'That’s a front page. Go home, wash the smoke out of your hair.', inside: 'Inside. Fires are hard. Next time.', spike: 'I can’t print a smudge of orange, kid.', scoop: 'The cat, the helmet, the fireman’s face. Front, and everybody calls in about the cat.' },
    heads: [
      ['scoop in:cat in:boyle', 'And the Cat', 'Firefighter Nate Boyle carries Nutmeg, the bakery cat, out of Varga’s Bakery.'],
      ['m:rescue in:hale in:varga', 'Baker Saved From Front Street Fire', 'Firefighter Ruth Hale brings Joseph Varga down from the apartment above his bakery.'],
      ['m:rescue soft', 'Rescue on Front Street', 'The ladder rescue at Varga’s Bakery, through smoke.'],
      ['in:hale', 'Bakery Burns on Front Street', 'Firefighters at Varga’s Bakery.'],
      ['', 'Fire Guts Front Street Bakery', 'Front Street, early Tuesday.']],
    make(H) {
      const s = H.s;
      return {
        W: 1700, hc: 1.6, len: 34, lv: 8.4, frames: 12, haze: 0.3, hazeC: '#3a2a2a', night: 0.42, nightC: '#120c10', start: { x: 700, y: -20, z: 1, f: 0.06 }, cy: [-240, 140], amb: 'night', ambLv: 0.5,
        set: [['sky', { c: SKY.night, g: '#2a2a2a' }], ['facades', { x0: 150, d: 20, list: [[10, 10, '#5a4a3a'], [12, 12, '#8a4a3a', 'VARGA’S BAKERY', '#ffb050', '#3a2a1a', '#f2d58a'], [9, 9, '#4a5a6a'], [10, 11, '#6a5a4a']] }],
          ['smoke', { x: 780, d: 20, h: 9, t0: 0, c: '#5a4a4a', rise: 18, wind: 7 }], ['smoke', { x: 650, d: 20.2, h: 5, t0: 3, c: '#e86a2a', rise: 6, wind: 2 }], ['smoke', { x: 560, d: 20.3, h: 2, t0: 1, c: '#ffa040', rise: 5, wind: 1 }],
          ['ground', { d0: 0.5, d1: 20, c: '#3a3a3e' }], ['road', { d0: 6, d1: 16, c: '#2a2c30' }], ['lamps', { x0: 200, x1: 1500, d: 17, n: 3 }]],
        cast: [
          H.a('engine', 'truck', { c: ['#c4352a', '#e8e2d4'], p: [[0, 1100, 15]], a: [[0, 'stand']], f: [[0, 'l']] }),
          H.a('ladder', 'crane', { c: ['#d8d2c4'], jib: 1, p: [[0, 860, 18.4]], a: [[0, 'stand']], s: 0.3 }),
          H.a('hale', 'person', { c: ['#3a3020', '#3a3020', '#191919', '#a56b45'], hat: 'helmet', hatC: '#e9b33a', p: [[0, 870, 18.2, 6.2], [18 + s, 870, 18.2, 6.2], [23 + s, 880, 18.2, 0.6]], a: [[0, 'stand'], [16 + s, 'carry'], [23.4 + s, 'stand']], f: [[0, 'c']], part: 'varga' }),
          H.a('varga', 'person', { c: ['#f0ece2', '#5c6470', '#8e8a86', '#e5b48e'], hat: 'chef', p: [[0, 880, 18.0, 6.6], [18 + s, 880, 18.0, 6.6], [23 + s, 890, 18.0, 1.0], [24.4 + s, 950, 17]], a: [[0, 'wave'], [16 + s, 'hug'], [23.6 + s, 'walk'], [24.4 + s, 'sit']], f: [[0, 'c']], part: 'hale' }),
          H.a('hose', 'person', { c: ['#3a3020', '#3a3020', '#191919', '#e5b48e'], hat: 'helmet', hatC: '#191919', prop: 'hose', p: [[0, 520, 14]], a: [[0, 'hold']], f: [[0, 'r']] }),
          H.a('boyle', 'person', { c: ['#3a3020', '#3a3020', '#191919', '#e5b48e'], hat: 'helmet', hatC: '#e9b33a', prop: 'cat', p: [[0, 760, 19.8], [27 + s, 760, 19.8], [29.6 + s, 900, 6.2], [31.4 + s, 1200, 5.8]], a: [[0, 'stand'], [27 + s, 'walk']], f: [[0, 'a'], [27 + s, 'c']], on: [27 + s, 40] }),
          H.a('cat', 'cat', { c: ['#e8782a'], p: [[27 + s, 760, 19.7, 1.2], [29.6 + s, 900, 6.1, 1.2], [31.4 + s, 1200, 5.7, 1.2]], a: [[0, 'stand']], f: [[0, 'c']], on: [27 + s, 40], part: 'boyle' }),
          ...H.crowd({ id: 'cr', x0: 1250, x1: 1600, d0: 12, d1: 14, n: 6, face: 'l', props: ['blanket', 0.3] }),
          VANCE(H, { bl: 0, p: [[0, 330, 9]], a: [[0, 'shoot'], [6 + s, 'shoot'], [8 + s, 'stand'], [18 + s, 'shoot']], f: [[0, 'r'], [5.4 + s, 'l'], [9 + s, 'r']] }),
          H.a('alarm', 'sign', { c: ['#c4352a'], text: 'FIRE', p: [[0, 230, 12.8]], a: [[0, 'stand']] }),
          DOT(H, { prop: null, p: [[0, 260, 13.2], [2 + s, 260, 13.2], [9 + s, 260, 13.2], [11 + s, 120, 16]], a: [[0, 'stand'], [4.2 + s, 'tug'], [6 + s, 'point'], [8 + s, 'stand'], [9 + s, 'walk'], [11 + s, 'stand']], f: [[0, 'l'], [6 + s, 'r'], [9 + s, 'm']] })
        ],
        moments: [
          { id: 'rescue', t: 21.3 + s, w: 0.9, cue: 15.6 + s, who: ['hale', 'varga'], tip: 'Someone is coming down the ladder', snd: 'gasp', csnd: 'crash', loud: 0.5 },
          { id: 'cat', t: 29.6 + s, w: 0.6, cue: 27 + s, who: ['boyle', 'cat'], tip: 'Another one out the door', csnd: 'gasp' },
          { id: 'alarm', t: 5 + s, w: 2, who: ['dot'] }],
        want: { m: 'rescue', in: ['hale', 'varga'], txt: 'The firefighter bringing the baker down the ladder.' },
        scoop: { m: 'cat', in: ['boyle', 'cat'] },
        clue: { who: 'dot', m: 'alarm', note: 'Before the first engine: the mustard coat at the fire alarm box on the corner, pulling it, then pointing at the upstairs window. Then she’s gone.', key: 1 }
      };
    }
  });

  ev({ id: 'fireworks', part: 2, title: 'Harbor Lights', place: 'Eastport waterfront',
    brief: 'The Fourth. Get the big gold shell of the finale over the lighthouse. A long shutter will catch the trails, but hold steady.',
    say: { front: 'That is the prettiest thing the Daily has printed in my time. Front.', inside: 'Inside, by the parking notices.', spike: 'Black. With a dot. Fireworks are bright, kid.', scoop: 'He’s proposing. On our pier. Lit by our fireworks. Front, and send them a print.' },
    heads: [
      ['scoop in:kneel', 'She Said Yes', 'Obi Mensah proposes to Clare Wendt on the Eastport pier during the fireworks.'],
      ['m:gold in:gold', 'Harbor Lights', 'The finale of the Fourth of July fireworks over Eastport Light.'],
      ['in:gold soft', 'Fireworks Over Eastport', 'The finale, Saturday night.'],
      ['', 'Eastport Celebrates the Fourth', 'The waterfront, Saturday night.']],
    make(H) {
      const s = H.s, shells = [], cols = ['#ff6a5a', '#6ad0ff', '#ffd36a', '#9aff8a', '#ff8ad8'];
      for (let i = 0; i < 10; i++) shells.push(H.a('sh' + i, 'burst', { c: [cols[i % 5]], s: 0.8, p: [[0, 300 + H.r() * 1300, 260, 40 + H.r() * 40]], a: [[0, 'stand'], [3 + i * 2.2 + H.r(), 'burst']], thin: 1 }));
      return {
        W: 1800, hc: 1.8, len: 34, lv: 6.4, frames: 12, haze: 0.1, night: 0.75, nightC: '#070a18', start: { x: 900, y: -120, z: 1, f: 0.01 }, cy: [-360, 120], amb: 'crowd', ambLv: 0.4,
        set: [['sky', { c: SKY.night, g: '#0a0e1a' }], ['stars', { n: 70 }], ['water', { d0: 0.5, d1: 1e4, c: '#0e1830', c2: '#1a2848' }],
          ['lighthouse', { x: 1000, d: 240, h: 24 }], ['skyline', { x0: -100, x1: 600, h: 40, c: '#121a2e', s: 37, lit: 1 }], ['pier', { x0: 1200, x1: 1800, d0: 7, d1: 30, w: 40, c: '#2a2a30' }]],
        cast: [
          ...shells,
          H.a('gold', 'burst', { c: ['#ffd36a'], s: 1.3, p: [[0, 1000, 260, 55]], a: [[0, 'stand'], [26.6 + s, 'burst']], thin: 1 }),
          H.a('kneel', 'person', { c: ['#25303a', '#25303a', '#191919', '#7a4a2e'], p: [[0, 1430, 14]], a: [[0, 'stand'], [14 + s, 'kneel'], [18.4 + s, 'hug']], f: [[0, 'r'], [13.6 + s, 'r']] }),
          H.a('clare', 'person', { c: ['#c25b8c', '#c25b8c', '#dcc27c', '#f3cfb0'], dress: '#c25b8c', hs: 3, p: [[0, 1475, 14]], a: [[0, 'stand'], [16.4 + s, 'cheer'], [18.4 + s, 'hug']], f: [[0, 'l'], [14 + s, 'l']] }),
          H.a('bigone', 'burst', { c: ['#ff8ad8'], s: 1.1, p: [[0, 1350, 230, 40]], a: [[0, 'stand'], [16 + s, 'burst']], thin: 1 }),
          ...H.crowd({ id: 'cr', x0: 0, x1: 1150, d0: 6, d1: 9, n: 12, face: 'a', cheer: [[26.6 + s, 30]] }),
          VANCE(H, { bl: 1, p: [[0, 200, 3.6], [23.4 + s, 200, 3.6], [25.6 + s, 900, 3.6], [26 + s, 940, 3.6], [27.4 + s, 1700, 3.6]], a: [[0, 'stand'], [23.4 + s, 'walk'], [25.6 + s, 'shoot'], [26 + s, 'walk']], f: [[0, 'r'], [25.6 + s, 'a'], [26 + s, 'r']] }),
          H.a('barge', 'boat', { c: ['#3a3020', '#2a2a2a'], w: 12, p: [[0, 700, 90]], a: [[0, 'stand']], f: [[0, 'r']] }),
          DOT(H, { prop: 'lantern', p: [[0, 700, 89.8, 0.8]], a: [[0, 'stand'], [24 + s, 'wave'], [26 + s, 'stand']], f: [[0, 'c']], part: 'barge' })
        ],
        moments: [
          { id: 'gold', t: 27.3 + s, w: 0.9, cue: 24.4 + s, who: ['gold'], tip: 'The finale is coming', snd: 'boom', loud: 1 },
          { id: 'ask', t: 16.8 + s, w: 0.9, cue: 13.6 + s, who: ['kneel', 'clare'], tip: 'Someone on the pier is kneeling', csnd: 'ooh' },
          { id: 'lamp', t: 25 + s, w: 2, who: ['dot'] }],
        want: { m: 'gold', in: ['gold'], min: 0.3, txt: 'The big gold shell over the lighthouse.' },
        scoop: { m: 'ask', in: ['kneel', 'clare'] },
        clue: { who: 'dot', m: 'lamp', note: 'Out on the fireworks barge, a lantern swinging, a mustard coat. The finale goes up when she lowers it.' }
      };
    }
  });

  // =====================================================================================
  // Part 3 — The Brightwater Courier
  // =====================================================================================
  ev({ id: 'derby', part: 3, title: 'The Derby', place: 'Calloway Park, Brightwater',
    brief: 'City paper, city derby. Brightwater are a goal up in injury time. If Harbor City get a shot away, get Ines Rocha’s save: keeper and ball. The motor drive fires three at a time.',
    say: { front: 'You’re in the city now. That’s a city picture. Front.', inside: 'Sports, page one of the section. Not my page one.', spike: 'Eleven men and a ball and you got the advertising boards.', scoop: 'Our mascot, the Brightwater Heron, flat on his beak. I’ll never hear the end of it. Run it.' },
    heads: [
      ['scoop in:heron', 'The Heron Falls', 'The Brightwater mascot misjudges the celebration at Calloway Park.'],
      ['m:save in:rocha in:ball sharp:rocha', 'Rocha Saves the Derby', 'Ines Rocha tips the last shot of the derby over the bar to keep Brightwater a goal ahead.'],
      ['m:save soft', 'The Last Save', 'Ines Rocha, at full stretch, at Calloway Park.'],
      ['in:rocha', 'Brightwater Hold On', 'Keeper Ines Rocha.'],
      ['', 'Derby Day at Calloway Park', 'Calloway Park, Saturday.']],
    make(H) {
      const s = H.s;
      return {
        W: 2000, hc: 1.6, len: 32, lv: 13.2, frames: 18, haze: 0.18, start: { x: 800, y: 10, z: 1, f: 0.05 }, cy: [-200, 180], amb: 'crowd', ambLv: 0.7,
        set: [['sky', { c: SKY.day, g: '#4a7a3a' }], ['clouds', { n: 5, y: -340, s: 41 }], ['stands', { x0: -100, x1: 2100, d: 34, h: 12, c: '#2a5a8a' }],
          ['crowdband', { x0: -90, x1: 2090, d: 34.5, rows: 5, dd: 1.6, c: ['#2a5a8a', '#f0ece2', '#c4352a', '#2a5a8a', '#e9b33a'] }],
          ['box', { x: 1000, w: 60, d: 26, h1: 1.0, c: '#f0ece2', text: 'COURIER · CALLOWAY PARK · COURIER', fs: 0.6, tc: '#2a5a8a' }],
          ['ground', { d0: 0.5, d1: 26, c: '#4f8a40', stripes: 12 }], ['lines', { at: [17.5, 22.5], c: '#eef2e8' }]],
        cast: [
          H.a('goal', 'goalnet', { p: [[0, 1000, 23]], a: [[0, 'stand']] }),
          H.a('rocha', 'person', { c: ['#e9b33a', '#191919', '#191919', '#a56b45'], prop: 'glove', h: 1.8, p: [[0, 1000, 22.4], [20.9 + s, 1000, 22.4], [21.6 + s, 1110, 22.3, 0.2, 0.9], [22.4 + s, 1150, 22.3]], a: [[0, 'ready'], [20.9 + s, 'dive'], [22.4 + s, 'lie'], [24 + s, 'stand'], [25 + s, 'cheer']], f: [[0, 'c']] }),
          H.a('ball', 'ball', { c: ['#f6f2e8'], p: [[20.4 + s, 700, 12, 0.1], [21.25 + s, 1080, 22.2, 2.0], [22.2 + s, 1120, 26, 3.2, 0.6]], a: [[0, 'stand']], on: [20.4 + s, 22.2 + s] }),
          H.a('striker', 'person', { c: ['#c4352a', '#f0ece2', '#191919', '#7a4a2e'], p: [[0, 400, 11], [18.6 + s, 400, 11], [20.3 + s, 690, 12], [21 + s, 760, 12.4]], a: [[0, 'walk'], [18.6 + s, 'run'], [20.2 + s, 'kick'], [20.8 + s, 'run'], [21.6 + s, 'stop']], f: [[0, 'r']] }),
          H.a('def', 'person', { c: ['#2a5a8a', '#f0ece2', '#4b2f1d', '#e5b48e'], p: [[0, 600, 13], [18.6 + s, 600, 13], [20.4 + s, 760, 13.6]], a: [[0, 'walk'], [18.6 + s, 'run'], [20.4 + s, 'slip'], [21.2 + s, 'lie']], f: [[0, 'r']] }),
          H.a('heron', 'person', { c: ['#f0ece2', '#e9b33a', '#f0ece2', '#f0ece2'], coat: '#f0ece2', hat: 'cone', hatC: '#e9b33a', h: 2.0, p: [[0, 1500, 25], [22.8 + s, 1500, 25], [23.6 + s, 1350, 24.5]], a: [[0, 'dance'], [22.8 + s, 'run'], [23.6 + s, 'fall'], [24.3 + s, 'lie']], f: [[0, 'c'], [22.8 + s, 'l']] }),
          ...H.crowd({ id: 'ph', x0: 300, x1: 1800, d0: 4.2, d1: 4.6, n: 6, act: 'kneel', face: 'a', props: ['camera', 1], extra: { coat: '#3a3f46' } }),
          VANCE(H, { p: [[0, 1300, 4.4], [19.8 + s, 1300, 4.4], [20.6 + s, 1080, 4.4]], a: [[0, 'kneel'], [19.8 + s, 'walk'], [20.6 + s, 'shoot']], f: [[0, 'a'], [19.8 + s, 'l'], [20.6 + s, 'a']] }),
          DOT(H, { p: [[0, 1180, 33.6, 3.2]], a: [[0, 'stand'], [20 + s, 'wave'], [21.4 + s, 'stand']], f: [[0, 'c']] })
        ],
        moments: [
          { id: 'save', t: 21.25 + s, w: 0.4, cue: 18.6 + s, who: ['rocha', 'ball'], tip: 'Harbor City break away', snd: 'gasp', loud: 1.2 },
          { id: 'heron', t: 23.85 + s, w: 0.6, cue: 22.8 + s, who: ['heron'], tip: 'The mascot is celebrating', csnd: 'cheer' },
          { id: 'scarf', t: 20.6 + s, w: 1.4, who: ['dot'] }],
        want: { m: 'save', in: ['rocha', 'ball'], txt: 'The save: keeper and ball.' },
        scoop: { m: 'heron', in: ['heron'] },
        clue: { who: 'dot', m: 'scarf', note: 'Behind the goal, in the home end, a mustard coat whirls a scarf just as the striker looks up. He snatches at the shot.' }
      };
    }
  });

  ev({ id: 'marathon', part: 3, title: 'The Finish Line', place: 'Brightwater Marathon, Harbor Avenue',
    brief: 'Get the winner breaking the tape, arms up, face to you. She’ll be moving fast toward the line.',
    say: { front: 'Arms up, tape breaking, mouth open. That’s the whole marathon in a frame.', inside: 'Sports. Good, not great.', spike: 'Twenty-six miles to get here and you missed the last ten feet.', scoop: 'The dog won. A dog won the marathon. I’m running it and I’m not sorry.' },
    heads: [
      ['scoop in:mutt', 'First Across the Line: Biscuit', 'A dog named Biscuit beat the field to the tape at the Brightwater Marathon. He was not entered.'],
      ['m:tape face:winner in:winner in:tape', 'Okonjo Wins Brightwater', 'Abena Okonjo breaks the tape in 2:24:51.'],
      ['m:tape in:winner', 'Okonjo by a Street', 'Abena Okonjo at the finish.'],
      ['', 'Thousands Run Brightwater', 'Harbor Avenue, Sunday.']],
    make(H) {
      const s = H.s;
      return {
        W: 1800, hc: 1.6, len: 32, lv: 14, frames: 18, haze: 0.2, start: { x: 700, y: 20, z: 1, f: 0.06 }, cy: [-180, 160], amb: 'crowd', ambLv: 0.6,
        set: [['sky', { c: SKY.day, g: '#9a968c' }], ['skyline', { x0: -100, x1: 1900, h: 160, c: '#8a9aaa', s: 43 }],
          ['facades', { x0: 0, d: 30, list: [[16, 18, '#b8a58a'], [14, 22, '#7a8a9a'], [18, 16, '#c9b79a'], [16, 20, '#8a5a4a']] }],
          ['banner', { x: 900, d: 17.5, h: 6.2, w: 14, text: 'FINISH · BRIGHTWATER MARATHON', bh: 1.2, c: '#2a5a8a' }],
          ['poles', { x: [580, 1220], d: 17.5, h: 7.3 }], ['ground', { d0: 0.5, d1: 1e4, c: '#7a7d82' }], ['lines', { at: [17.5], c: '#f0ece2' }]],
        cast: [
          H.a('tape', 'tape', { c: ['#c4352a'], s: 1.6, p: [[0, 900, 17.4]], a: [[0, 'stand'], [22.4 + s, 'break']] }),
          H.a('winner', 'person', { c: ['#e9b33a', '#191919', '#191919', '#55331f'], hs: 3, h: 1.66, p: [[0, 900, 60], [16 + s, 900, 40], [22.4 + s, 900, 17.4], [25 + s, 920, 12]], a: [[0, 'run'], [21.8 + s, 'cheer'], [24 + s, 'walk']], f: [[0, 'c']] }),
          H.a('second', 'person', { c: ['#c4352a', '#25303a', '#191919', '#e5b48e'], p: [[0, 860, 80], [22.4 + s, 860, 30], [28 + s, 870, 16]], a: [[0, 'run']], f: [[0, 'c']] }),
          H.a('mutt', 'dog', { c: ['#c98d4a', '#f2ede2'], p: [[0, 980, 50], [14.6 + s, 980, 17.4], [16 + s, 1000, 14]], a: [[0, 'run'], [16 + s, 'sit']], f: [[0, 'c'], [16 + s, 'c']], on: [8 + s, 40] }),
          H.a('official', 'person', { c: ['#e9b33a', '#25303a', '#8e8a86', '#e5b48e'], prop: 'clip', p: [[0, 1250, 17]], a: [[0, 'stand'], [22.2 + s, 'point']], f: [[0, 'l']] }),
          ...H.crowd({ id: 'cl', x0: 100, x1: 640, d0: 14, d1: 22, n: 14, face: 'r', cheer: [[20 + s, 26]], props: ['flag', 0.3] }),
          ...H.crowd({ id: 'cr', x0: 1160, x1: 1700, d0: 14, d1: 22, n: 14, face: 'l', cheer: [[20 + s, 26]] }),
          VANCE(H, { p: [[0, 1300, 9], [19.6 + s, 1300, 9], [21.2 + s, 960, 9], [21.6 + s, 880, 9], [23 + s, 560, 9]], a: [[0, 'stand'], [19.6 + s, 'walk'], [21.2 + s, 'shoot'], [21.6 + s, 'walk']], f: [[0, 'l'], [21.2 + s, 'a'], [21.6 + s, 'l']] }),
          DOT(H, { prop: 'cup', p: [[0, 660, 26]], a: [[0, 'stand'], [9 + s, 'reach'], [11 + s, 'stand']], f: [[0, 'r']] })
        ],
        moments: [
          { id: 'tape', t: 22.4 + s, w: 0.45, cue: 17 + s, who: ['winner', 'tape'], tip: 'The leader turns onto the avenue', snd: 'cheer', loud: 1 },
          { id: 'dog', t: 14.6 + s, w: 0.5, cue: 11 + s, who: ['mutt'], tip: 'Something small is out ahead', csnd: 'bark' },
          { id: 'cup', t: 10 + s, w: 1.8, who: ['dot'] }],
        want: { m: 'tape', in: ['winner', 'tape'], face: ['winner'], txt: 'The winner breaking the tape, arms up, face to you.' },
        scoop: { m: 'dog', in: ['mutt', 'tape'] },
        clue: { who: 'dot', m: 'cup', note: 'A water cup held out from the crowd a block from the finish. The mustard coat. The dog drinks, then runs for the line.' }
      };
    }
  });

  ev({ id: 'rex', part: 3, title: 'Moving Rex', place: 'Brightwater Museum of Natural History',
    brief: 'The museum’s T. rex moves in through the roof. Get the skeleton in the air with Tobias Fenn, eight, pointing up at it from the steps.',
    say: { front: 'A dinosaur and a boy. You can’t lose with a dinosaur and a boy.', inside: 'Inside, science page. Lovely bones.', spike: 'It is sixty feet long and you cut off the head.', scoop: 'The crane driver eating his lunch under a dinosaur. That’s Brightwater.' },
    heads: [
      ['scoop in:driver', 'Lunch Under Rex', 'Crane operator Sal Iannucci takes his break under seventy million years of bone.'],
      ['m:swing in:rex in:tobias face:tobias', 'Rex Comes Home', 'Tobias Fenn, 8, watches the museum’s T. rex go in through the roof.'],
      ['m:swing in:rex', 'The Big Move', 'The museum’s T. rex on its way in.'],
      ['', 'Museum Moves Its Dinosaur', 'The Museum of Natural History, Tuesday.']],
    make(H) {
      const s = H.s;
      return {
        W: 2000, hc: 1.6, len: 32, lv: 13.6, frames: 18, haze: 0.2, start: { x: 900, y: -60, z: 1, f: 0.03 }, cy: [-340, 150], amb: 'street',
        set: [['sky', { c: SKY.day, g: '#9a968c' }], ['clouds', { n: 5, y: -380, s: 47 }],
          ['columns', { x: 1000, d: 45, w: 40, h: 16, c: '#e2dccd' }], ['text', { x: 1000, d: 44.8, h: 17.6, s: 1.2, text: 'MUSEUM OF NATURAL HISTORY', c: '#5a4a3a' }],
          ['steps', { x: 1000, d0: 30, d1: 44, w: 36, n: 8, rise: 0.4 }], ['ground', { d0: 0.5, d1: 30, c: '#b8b2a4' }]],
        cast: [
          H.a('crane', 'crane', { c: ['#e9b33a'], jib: 1, p: [[0, 1500, 55]], a: [[0, 'stand']] }),
          H.a('rex', 'rex', { rope: 1, s: 1.5, p: [[0, 1350, 50, 12], [14 + s, 1350, 50, 12], [24 + s, 1050, 46, 22], [32 + s, 980, 46, 26]], a: [[0, 'stand']], f: [[0, 'l']] }),
          H.a('tobias', 'kid', { c: ['#3f8f5a', '#2a3140', '#2a1c13', '#7a4a2e'], h: 1.25, p: [[0, 900, 31, 0.8]], a: [[0, 'stand'], [18 + s, 'point'], [22 + s, 'jump'], [23 + s, 'point']], f: [[0, 'c']] }),
          H.a('mom', 'person', { c: ['#c25b8c', '#25303a', '#191919', '#7a4a2e'], hs: 3, p: [[0, 860, 31.4, 0.8]], a: [[0, 'stand']], f: [[0, 'r']] }),
          H.a('driver', 'person', { c: ['#e57b39', '#2a3140', '#191919', '#e5b48e'], hat: 'hard', hatC: '#f0ece2', prop: 'bread', p: [[0, 1180, 22]], a: [[0, 'stand'], [8 + s, 'sit'], [13 + s, 'look'], [15 + s, 'sit']], f: [[0, 'c']] }),
          ...H.crowd({ id: 'cr', x0: 500, x1: 1500, d0: 26, d1: 30, n: 14, face: 'a', hats: 0.3, gap: [860, 960] }),
          ...H.crowd({ id: 'wk', x0: 1300, x1: 1700, d0: 20, d1: 24, n: 4, face: 'c', extra: { hat: 'hard', hatC: '#e9b33a' } }),
          VANCE(H, { p: [[0, 400, 12], [17 + s, 400, 12], [19 + s, 950, 12], [20 + s, 1100, 12]], a: [[0, 'stand'], [17 + s, 'walk'], [20 + s, 'shoot']], f: [[0, 'r'], [20 + s, 'a']] }),
          DOT(H, { prop: 'flag', hat: 'hard', hatC: '#e9b33a', p: [[0, 1420, 40, 2]], a: [[0, 'stand'], [16 + s, 'wave'], [19 + s, 'point'], [21 + s, 'stand']], f: [[0, 'c']] })
        ],
        moments: [
          { id: 'swing', t: 21.4 + s, w: 0.9, cue: 18 + s, who: ['rex', 'tobias'], tip: 'The skull swings over the steps', snd: 'ooh', loud: 0.6 },
          { id: 'lunch', t: 10 + s, w: 2, cue: 8 + s, who: ['driver'], tip: 'The crane driver sits down', csnd: 'whistle' },
          { id: 'signal', t: 17.6 + s, w: 2, who: ['dot'] }],
        want: { m: 'swing', in: ['rex', 'tobias'], face: ['tobias'], min: 0.25, txt: 'The skeleton in the air, the boy pointing up at it.' },
        scoop: { m: 'lunch', in: ['driver'] },
        clue: { who: 'dot', m: 'signal', note: 'On the museum roof in a borrowed hard hat, signaling the crane: the mustard coat. The skull dips toward the boy and stops.' }
      };
    }
  });

  ev({ id: 'skate', part: 3, title: 'Skate Finals', place: 'Pier 9 Skatepark, Brightwater',
    brief: 'Rosa Quintero’s last run for the city title. Get her highest air over the ramp, board and all. She is fast: a quick shutter or a good pan.',
    say: { front: 'That’s air. That’s a girl flying. Front page.', inside: 'Inside. Fast kid, faster than you.', spike: 'I see a ramp. A ramp is not news.', scoop: 'The board in the air without her and her laughing. Front page, kid.' },
    heads: [
      ['scoop in:board', 'Board, Unaccompanied', 'Jun Ishida’s board kept going at the Pier 9 finals; Jun did not.'],
      ['m:air in:rosa in:ramp sharp:rosa', 'Quintero Takes the City', 'Rosa Quintero, 15, at the top of her winning run at Pier 9.'],
      ['m:air soft', 'Quintero, Flying', 'Rosa Quintero, faster than the shutter.'],
      ['', 'Skate Finals at Pier 9', 'Pier 9, Saturday.']],
    make(H) {
      const s = H.s;
      return {
        W: 1700, hc: 1.4, len: 30, lv: 13.6, frames: 18, haze: 0.2, start: { x: 700, y: 0, z: 1, f: 0.08 }, cy: [-200, 160], amb: 'crowd', ambLv: 0.45,
        set: [['sky', { c: SKY.warm, g: '#8a8a8a' }], ['water', { d0: 40, d1: 1e4, c: '#4a7a9a', c2: '#6a9ab8' }], ['skyline', { x0: 900, x1: 1800, h: 120, c: '#8a9aaa', s: 53 }],
          ['wall', { d: 24, h: 3.2, c: '#7a8a9a' }], ['text', { x: 500, d: 23.8, h: 1.6, s: 1.1, text: 'PIER 9', c: '#e9b33a' }], ['text', { x: 1300, d: 23.8, h: 1.6, s: 0.8, text: 'SKATE CITY FINALS', c: '#f0ece2' }],
          ['ground', { d0: 0.5, d1: 24, c: '#9a9a96' }]],
        cast: [
          H.a('ramp', 'ramp', { c: ['#c9b79a'], p: [[0, 950, 13]], a: [[0, 'stand']] }),
          H.a('rosa', 'person', { c: ['#c4352a', '#25303a', '#191919', '#c98d62'], hat: 'helmet', hatC: '#e9b33a', hs: 3, h: 1.6, p: [[0, 300, 13], [16 + s, 300, 13], [19.4 + s, 880, 13, 1.0], [20.6 + s, 990, 13, 1.2, 1.6], [22 + s, 1350, 13], [24 + s, 1500, 13]], a: [[0, 'stand'], [16 + s, 'crouch'], [19.6 + s, 'jump'], [20.6 + s, 'crouch'], [23 + s, 'cheer']], f: [[0, 'r'], [20.6 + s, 'c'], [21 + s, 'r']] }),
          H.a('jun', 'person', { c: ['#3f8f5a', '#5c6470', '#191919', '#e5b48e'], hat: 'beanie', p: [[0, 1300, 14], [9 + s, 1300, 14], [10.4 + s, 1080, 13.2, 1.2], [11 + s, 1040, 13.4], [13.6 + s, 1040, 13.4], [15 + s, 1400, 15]], a: [[0, 'stand'], [9 + s, 'crouch'], [10.4 + s, 'fall'], [11 + s, 'lie'], [13 + s, 'cheer'], [13.6 + s, 'walk'], [15 + s, 'stand']], f: [[0, 'l'], [13.6 + s, 'r'], [15 + s, 'c']] }),
          H.a('board', 'plate', { c: ['#e8782a'], s: 2, p: [[10.4 + s, 1080, 13.2, 1.2], [11.6 + s, 960, 12.9, 0.4, 2.6]], a: [[0, 'stand']], on: [10.4 + s, 11.7 + s] }),
          ...H.crowd({ id: 'cr', x0: 150, x1: 1600, d0: 17, d1: 20, n: 16, face: 'c', cheer: [[20.4 + s, 24]], props: ['flag', 0.15], kids: 0.3 }),
          VANCE(H, { p: [[0, 1500, 6], [18 + s, 1500, 6], [19.2 + s, 1030, 6], [19.4 + s, 1000, 6], [20.9 + s, 500, 6]], a: [[0, 'stand'], [18 + s, 'walk'], [19.2 + s, 'shoot'], [19.4 + s, 'walk']], f: [[0, 'l'], [19.2 + s, 'a'], [19.4 + s, 'l']] }),
          DOT(H, { prop: null, p: [[0, 1100, 18], [14 + s, 1100, 18], [15.4 + s, 1075, 12.6], [16.4 + s, 1075, 12.6], [17.8 + s, 1120, 18.2]], a: [[0, 'stand'], [14 + s, 'walk'], [15.4 + s, 'crouch'], [16.4 + s, 'walk'], [17.8 + s, 'stand']], f: [[0, 'c'], [14 + s, 'm'], [15.4 + s, 'l'], [16.4 + s, 'm'], [17.9 + s, 'c']] })
        ],
        moments: [
          { id: 'air', t: 20.0 + s, w: 0.4, cue: 16 + s, who: ['rosa'], tip: 'Rosa drops in', snd: 'cheer', loud: 0.9 },
          { id: 'bail', t: 10.9 + s, w: 0.5, cue: 9 + s, who: ['jun', 'board'], tip: 'Jun is going big', csnd: 'gasp' },
          { id: 'wax', t: 15.9 + s, w: 1.2, who: ['dot'] }],
        want: { m: 'air', in: ['rosa', 'ramp'], txt: 'Her highest air over the ramp, board and all.' },
        scoop: { m: 'bail', in: ['board', 'jun'] },
        clue: { who: 'dot', m: 'wax', note: 'Crouched at the lip of the ramp before the final, rubbing something on the coping: the mustard coat. Rosa flies a foot higher than in practice.' }
      };
    }
  });

  ev({ id: 'jazz', part: 3, title: 'Rooftop Jazz', place: 'The Calder Hotel roof, Brightwater',
    brief: 'Dusk, light rain, the Wendell Price Quintet. Get Wendell on his high note, horn up, eyes shut. The light is going.',
    say: { front: 'You can hear that picture. Front.', inside: 'Arts page. Moody. Good.', spike: 'A wet roof and a smudge. Moody is not the same as dark.', scoop: 'Two strangers dancing under a borrowed umbrella. That’s the city. Front.' },
    heads: [
      ['scoop in:dancer1 in:dancer2', 'Under One Umbrella', 'Two strangers dance in the rain on the Calder roof.'],
      ['m:note face:wendell in:wendell sharp:wendell', 'Price Hits the Roof', 'Wendell Price reaches for the high note on the Calder Hotel roof.'],
      ['m:note soft', 'Price in the Rain', 'Wendell Price, softly.'],
      ['', 'Jazz on the Calder Roof', 'The Calder Hotel, Friday.']],
    make(H) {
      const s = H.s;
      return {
        W: 1500, hc: 1.6, len: 32, lv: 9.6, lvT: [[0, 10], [32, 8.6]], frames: 18, haze: 0.25, hazeC: '#5a5a7a', night: 0.35, nightC: '#1a1a34', start: { x: 600, y: 10, z: 1, f: 0.1 }, cy: [-180, 140], amb: 'rain', weather: 'rain',
        set: [['sky', { c: SKY.dusk, g: '#3a3a4a' }], ['skyline', { x0: -100, x1: 1600, h: 180, c: '#3a3f5a', s: 59, lit: 1 }], ['ground', { d0: 0.5, d1: 1e4, c: '#4a4a52' }],
          ['stage', { x: 750, d: 11, w: 9, h: 0.6, c: '#2a2c30', back: 1, bh: 4, bc: '#3a2a4a' }], ['lamps', { x0: 300, x1: 1200, d: 12.5, n: 2 }]],
        cast: [
          H.a('wendell', 'person', { c: ['#25303a', '#25303a', '#191919', '#55331f'], hat: 'brim', hatC: '#191919', prop: 'trumpet', h: 1.82, p: [[0, 750, 10.6, 0.6]], a: [[0, 'play'], [19.6 + s, 'jump'], [19.8 + s, 'play']], f: [[0, 'c']] }),
          H.a('bass', 'person', { c: ['#7a4ca0', '#25303a', '#191919', '#e5b48e'], prop: 'baton', p: [[0, 630, 10.9, 0.6]], a: [[0, 'play']], f: [[0, 'r']] }),
          H.a('drums', 'person', { c: ['#f0ece2', '#25303a', '#191919', '#7a4a2e'], prop: 'drum', p: [[0, 880, 11, 0.6]], a: [[0, 'drum']], f: [[0, 'l']] }),
          H.a('dancer1', 'person', { c: ['#c4352a', '#25303a', '#191919', '#e5b48e'], dress: '#c4352a', hs: 3, prop: 'umbrella', p: [[0, 1200, 8], [9 + s, 1200, 8], [11 + s, 1100, 7.6]], a: [[0, 'stand'], [9 + s, 'walk'], [11 + s, 'dance']], f: [[0, 'c'], [9 + s, 'l'], [11 + s, 'r']] }),
          H.a('dancer2', 'person', { c: ['#f0ece2', '#25303a', '#191919', '#7a4a2e'], p: [[0, 1000, 7.6], [10 + s, 1000, 7.6], [11 + s, 1060, 7.6]], a: [[0, 'stand'], [10 + s, 'walk'], [11 + s, 'dance']], f: [[0, 'c'], [10 + s, 'r'], [11 + s, 'l']] }),
          ...H.crowd({ id: 'cr', x0: 200, x1: 1400, d0: 6.4, d1: 7.2, n: 7, face: 'a', seat: 1, gap: [[680, 820], [1000, 1250]] }),
          VANCE(H, { p: [[0, 200, 4], [16 + s, 200, 4], [18 + s, 700, 4], [18.6 + s, 760, 4], [19.2 + s, 900, 4], [21 + s, 1400, 4]], a: [[0, 'stand'], [16 + s, 'walk'], [18 + s, 'shoot'], [18.6 + s, 'walk']], f: [[0, 'r'], [18 + s, 'a'], [18.6 + s, 'r']] }),
          DOT(H, { prop: 'umbrella', p: [[0, 1250, 9], [8 + s, 1250, 9], [9.6 + s, 1210, 8.4]], a: [[0, 'stand'], [8.6 + s, 'reach'], [10 + s, 'stand'], [11 + s, 'walk']], f: [[0, 'c'], [8.6 + s, 'l'], [11 + s, 'r']], extra: 1 })
        ],
        moments: [
          { id: 'note', t: 20.2 + s, w: 0.8, cue: 17.6 + s, who: ['wendell'], tip: 'Wendell takes a long breath', snd: 'applause', loud: 0.4 },
          { id: 'dance', t: 13.4 + s, w: 1.2, cue: 11 + s, who: ['dancer1', 'dancer2'], tip: 'Somebody is dancing by the rail' },
          { id: 'lend', t: 9.2 + s, w: 1.4, who: ['dot'] }],
        want: { m: 'note', in: ['wendell'], face: ['wendell'], min: 0.3, txt: 'Wendell on his high note, horn up.' },
        scoop: { m: 'dance', in: ['dancer1', 'dancer2'] },
        clue: { who: 'dot', m: 'lend', note: 'The red and white umbrella over the dancers is Dot’s. She hands it to the woman in red, then turns her collar up and walks off in the rain.' }
      };
    }
  });

  ev({ id: 'dock', part: 3, title: 'The Dock Strike', place: 'Brightwater container port',
    brief: 'Day nine of the strike. Union chief Augie Marchetti speaks from a crate at the gate. Get him at the peak of it, fist up, face to you. The stepladder sees over a crowd.',
    say: { front: 'That’s a man saying something that matters. Front.', inside: 'Labor page. Fair enough.', spike: 'I see the backs of three hundred heads.', scoop: 'Marchetti and the captain sharing a thermos. They’ll both hate it. Front.' },
    heads: [
      ['scoop in:augie in:captain', 'Coffee at the Gate', 'Augie Marchetti and Capt. Rhonda Vail share a thermos at the port gate on day nine.'],
      ['m:fist face:augie in:augie', 'Day Nine: “We Hold”', 'Union chief Augie Marchetti addresses strikers at the port gate.'],
      ['in:augie', 'Strike Enters Ninth Day', 'Augie Marchetti at the port gate.'],
      ['', 'Port Strike Goes On', 'The container port, Wednesday.']],
    make(H) {
      const s = H.s;
      return {
        W: 2000, hc: 1.6, len: 32, lv: 12.4, frames: 18, haze: 0.3, hazeC: '#b8bec4', start: { x: 800, y: 10, z: 1, f: 0.06 }, cy: [-220, 140], amb: 'crowd', ambLv: 0.6,
        set: [['sky', { c: SKY.gray, g: '#7a7d82' }], ['gantry', { x: 400, d: 120, h: 50 }], ['gantry', { x: 1500, d: 140, h: 55 }],
          ['wall', { d: 40, h: 5, c: '#4a6a8a', win: [6.1, 0.1, 6, 5, 5], wc: '#c4352a' }], ['fence', { x0: -100, x1: 2100, d: 28, h: 3, c: '#9aa0a8', gap: 0.5 }],
          ['ground', { d0: 0.5, d1: 1e4, c: '#8a8a86' }]],
        cast: [
          H.a('crate', 'crate', { c: ['#5a6a7a'], p: [[0, 1000, 22]], a: [[0, 'stand']], part: 'augie' }),
          H.a('augie', 'person', { c: ['#3a4a5a', '#2a3140', '#8e8a86', '#e5b48e'], hat: 'beanie', hatC: '#c4352a', beard: '#8e8a86', h: 1.78, p: [[0, 1000, 22, 1.1], [23 + s, 1000, 22, 1.1], [24 + s, 1040, 21.6]], a: [[0, 'speak'], [17.4 + s, 'point'], [18.4 + s, 'cheer'], [19.4 + s, 'speak'], [24 + s, 'stand'], [26.6 + s, 'reach'], [28 + s, 'stand']], f: [[0, 'c'], [26 + s, 'r']] }),
          H.a('captain', 'person', { c: ['#25303a', '#25303a', '#191919', '#a56b45'], hat: 'police', hatC: '#25303a', prop: 'cup', p: [[0, 1300, 22], [25 + s, 1300, 22], [26.4 + s, 1090, 21.6]], a: [[0, 'stand'], [25 + s, 'walk'], [26.6 + s, 'reach'], [28 + s, 'stand']], f: [[0, 'l']] }),
          ...H.crowd({ id: 'st', x0: 500, x1: 1500, d0: 13, d1: 18, n: 24, face: 'a', cheer: [[18.2 + s, 21, 'point']], props: ['sign', 0.08], hats: 0.5 }),
          ...H.crowd({ id: 'po', x0: 1200, x1: 1700, d0: 23, d1: 24, n: 5, face: 'l', shirts: ['#25303a'], extra: { hat: 'police', hatC: '#25303a' } }),
          VANCE(H, { bl: 0, p: [[0, 300, 10]], a: [[0, 'shoot']], f: [[0, 'r']] }),
          DOT(H, { prop: 'cup', p: [[0, 1220, 23.5], [22 + s, 1220, 23.5], [24 + s, 1150, 23.2]], a: [[0, 'stand'], [22 + s, 'walk'], [24 + s, 'reach'], [25.4 + s, 'stand']], f: [[0, 'c'], [22 + s, 'l'], [25.5 + s, 'c']] })
        ],
        moments: [
          { id: 'fist', t: 18.7 + s, w: 0.8, cue: 16.6 + s, who: ['augie'], tip: 'Marchetti is building to it', snd: 'cheer', loud: 1 },
          { id: 'coffee', t: 27.2 + s, w: 1, cue: 25 + s, who: ['augie', 'captain'], tip: 'The police captain walks over' },
          { id: 'thermos', t: 24.6 + s, w: 1.4, who: ['dot'] }],
        want: { m: 'fist', in: ['augie'], face: ['augie'], min: 0.25, txt: 'Marchetti at the peak, fist up, face to you.' },
        scoop: { m: 'coffee', in: ['augie', 'captain'] },
        clue: { who: 'dot', m: 'thermos', note: 'The thermos the police captain carries over to the strikers was handed to her a minute earlier by a woman in a mustard coat.' }
      };
    }
  });

  ev({ id: 'chess', part: 3, title: 'The Chess Final', place: 'Brightwater Public Library, Great Hall',
    brief: 'The city chess final, in silence. Get the moment Grandmaster Ilse Varga tips over her king, and Danny Ruiz’s face across the board. No flash in here: the usher will see to it.',
    say: { front: 'A king going over in a silent room. That’s the hardest picture in sports. Front.', inside: 'Inside. Chess people will cut it out.', spike: 'You flashed the Great Hall. I got a phone call from the library.', scoop: 'The cat on the board. The library cat. Front page and a letter from every cat owner in the city.' },
    heads: [
      ['scoop in:tabby', 'The Library Cat Resigns for Both', 'Dewey, the library cat, ends the analysis after the final.'],
      ['m:resign in:board face:danny !flash', 'Seventeen, and Champion', 'Danny Ruiz, 17, as Grandmaster Ilse Varga resigns the city final.'],
      ['flash', 'The Usher Steps In', 'The Great Hall, where flash is not allowed.'],
      ['in:board', 'City Chess Final Decided', 'The final at the Public Library.'],
      ['', 'Chess Final at the Library', 'The Great Hall.']],
    make(H) {
      const s = H.s;
      return {
        W: 1500, hc: 1.6, len: 34, lv: 8.6, frames: 18, haze: 0.06, quiet: 1, start: { x: 600, y: 10, z: 1, f: 0.12 }, cy: [-150, 130], amb: 'hall', ambLv: 0.1,
        set: [['wall', { d: 16, h: 12, c: '#7a5a3a', win: [6, 1.6, 2.6, 9, 5.5], wc: '#c8d0c0' }], ['chandelier', { x: [450, 1050], d: 12, h: 5.6 }],
          ['ground', { d0: 0.5, d1: 16, c: '#6a4a30' }], ['rope', { x0: 200, x1: 1300, d: 9.2 }]],
        cast: [
          H.a('table', 'table', { c: ['#3a2a1a'], w: 1.4, thin: 1, p: [[0, 750, 11.2]], a: [[0, 'stand']] }),
          H.a('board', 'chess', { p: [[0, 750, 11.2, 0.0]], a: [[0, 'stand'], [21.5 + s, 'resign']], part: 'table' }),
          H.a('ilse', 'person', { c: ['#25303a', '#25303a', '#e8e2d6', '#f3cfb0'], hs: 3, glasses: 1, p: [[0, 700, 11.3]], a: [[0, 'sit'], [21.3 + s, 'reach'], [22.2 + s, 'sit']], f: [[0, 'r']] }),
          H.a('danny', 'person', { c: ['#c4352a', '#2a3140', '#191919', '#c98d62'], p: [[0, 800, 11.3]], a: [[0, 'sit'], [22.1 + s, 'look'], [23.6 + s, 'sit']], f: [[0, 'l'], [21.4 + s, 'c']] }),
          H.a('tabby', 'cat', { c: ['#c98d4a'], p: [[0, 1250, 11], [27 + s, 1250, 11], [28.6 + s, 760, 11.2, 0.8]], a: [[0, 'stand']], f: [[0, 'l']] }),
          H.a('arbiter', 'person', { c: ['#f0ece2', '#25303a', '#8e8a86', '#e5b48e'], prop: 'clip', p: [[0, 950, 12.2]], a: [[0, 'stand'], [22.4 + s, 'write']], f: [[0, 'l']] }),
          H.a('usher', 'person', { c: ['#5a2a2a', '#25303a', '#191919', '#7a4a2e'], usher: 1, p: [[0, 160, 9.8]], a: [[0, 'stand']], f: [[0, 'r']] }),
          ...H.crowd({ id: 'au', x0: 200, x1: 1300, d0: 7.2, d1: 8.2, n: 9, face: 'a', seat: 1, gap: [700, 880] }),
          DOT(H, { prop: null, p: [[0, 1150, 13.6]], a: [[0, 'stand'], [19.6 + s, 'stand', 'drop'], [20.4 + s, 'crouch'], [21.4 + s, 'stand']], f: [[0, 'c']] })
        ],
        moments: [
          { id: 'resign', t: 21.8 + s, w: 0.6, cue: 19 + s, who: ['board', 'danny'], tip: 'Varga’s hand goes to her king' },
          { id: 'cat', t: 28.8 + s, w: 1.2, cue: 27 + s, who: ['tabby'], tip: 'The library cat is coming' },
          { id: 'drop', t: 20 + s, w: 1.2, who: ['dot'] }],
        want: { m: 'resign', in: ['board', 'danny'], face: ['danny'], min: 0.2, txt: 'The king going over, the boy’s face across the board.' },
        scoop: { m: 'cat', in: ['tabby', 'board'] },
        clue: { who: 'dot', m: 'drop', note: 'In the silent hall a dropped umbrella clatters. The mustard coat. The grandmaster looks up, looks back, and sees she is lost.' }
      };
    }
  });

  ev({ id: 'cycle', part: 3, title: 'The City Cup', place: 'Brightwater criterium, Ferry Street',
    brief: 'The last sprint of the City Cup. Get the winner crossing the line, arms up, face to you. Then they are gone.',
    say: { front: 'Arms up, wheels on the line, the pack behind. Front. You’ve got the city now.', inside: 'Sports, inside. Fast is hard.', spike: 'A blur with a number on it.', scoop: 'The crash in the pack and the girl handing the rider her bike. Better than the win.' },
    heads: [
      ['scoop in:rider3', 'Down, and Up Again', 'Theo Marsh goes down on the last lap of the City Cup and finishes on a borrowed bike.'],
      ['m:line in:rider1 face:rider1', 'Ade Wins the City Cup', 'Kemi Ade takes the City Cup sprint on Ferry Street.'],
      ['m:line soft', 'Ade, a Blur', 'Kemi Ade at full speed.'],
      ['', 'City Cup on Ferry Street', 'Ferry Street, Sunday.']],
    make(H) {
      const s = H.s, R = (id, c, d, t1, x1, o) => [H.a(id, 'person', Object.assign({ c: [c, '#191919', '#191919', H.pick(['#e5b48e', '#7a4a2e', '#c98d62'])], hat: 'helmet', hatC: c, p: [[0, 1100, 80, 0.45], [t1, x1, d, 0.45], [t1 + 3, x1 + 30, d * 0.55, 0.45]], a: [[0, 'sit']], f: [[0, 'c']], part: id + 'b' }, o || {})), H.a(id + 'b', 'bike', { c: [c], p: [[0, 1100, 80], [t1, x1, d], [t1 + 3, x1 + 30, d * 0.55]], a: [[0, 'stand']], f: [[0, 'c']], part: id })];
      return {
        W: 2000, hc: 1.6, len: 30, lv: 13.8, frames: 18, haze: 0.18, start: { x: 900, y: 20, z: 1, f: 0.05 }, cy: [-180, 160], amb: 'crowd', ambLv: 0.6,
        set: [['sky', { c: SKY.day, g: '#9a968c' }], ['skyline', { x0: -100, x1: 2100, h: 170, c: '#8a9aaa', s: 61 }],
          ['facades', { x0: -40, d: 40, list: [[20, 20, '#b8a58a'], [16, 24, '#7a8a9a'], [20, 18, '#c9b79a'], [18, 22, '#8a5a4a'], [20, 20, '#9aa0a8']] }],
          ['banner', { x: 1100, d: 20, h: 5.8, w: 12, text: 'CITY CUP · FINISH', bh: 1.1, c: '#c4352a' }], ['poles', { x: [830, 1370], d: 20, h: 6.9 }],
          ['ground', { d0: 0.5, d1: 1e4, c: '#7a7d82' }], ['lines', { at: [20], c: '#f0ece2' }], ['crowdband', { x0: -100, x1: 700, d: 22, rows: 3 }], ['crowdband', { x0: 1500, x1: 2100, d: 22, rows: 3 }]],
        cast: [
          ...R('rider1', '#e9b33a', 20, 21.6 + s, 1100, { a: [[0, 'sit'], [21.1 + s, 'cheer']] }),
          ...R('rider2', '#2a5a8a', 23, 21.6 + s, 1040),
          ...R('rider4', '#3f8f5a', 26, 21.6 + s, 1170),
          H.a('rider3', 'person', { c: ['#c4352a', '#191919', '#191919', '#e5b48e'], hat: 'helmet', hatC: '#c4352a', p: [[0, 1300, 60, 0.45], [12 + s, 1250, 30, 0.45], [12.6 + s, 1260, 28], [15 + s, 1260, 28], [16.4 + s, 1240, 26]], a: [[0, 'sit'], [12 + s, 'fall'], [12.6 + s, 'lie'], [14.4 + s, 'stand'], [15.2 + s, 'reach'], [16 + s, 'cheer']], f: [[0, 'c']] }),
          H.a('helper', 'kid', { c: ['#c25b8c', '#2a3140', '#2a1c13', '#a56b45'], h: 1.4, p: [[0, 1450, 27], [14 + s, 1450, 27], [15.2 + s, 1300, 27.6]], a: [[0, 'stand'], [14 + s, 'walk'], [15.2 + s, 'reach']], f: [[0, 'l']] }),
          ...H.crowd({ id: 'cr', x0: 700, x1: 1500, d0: 9.6, d1: 10.6, n: 10, face: 'a', cheer: [[20 + s, 24]], props: ['flag', 0.3], gap: [960, 1250] }),
          VANCE(H, { p: [[0, 1600, 8], [19.4 + s, 1600, 8], [21 + s, 1150, 8], [21.4 + s, 1100, 8], [23 + s, 600, 8]], a: [[0, 'stand'], [19.4 + s, 'walk'], [21 + s, 'shoot'], [21.4 + s, 'walk']], f: [[0, 'l'], [21 + s, 'a'], [21.4 + s, 'l']] }),
          DOT(H, { p: [[0, 1320, 24]], a: [[0, 'stand'], [10.8 + s, 'stand'], [11.4 + s, 'reach'], [12.8 + s, 'stand']], f: [[0, 'l']] })
        ],
        moments: [
          { id: 'line', t: 21.6 + s, w: 0.45, cue: 17 + s, who: ['rider1'], tip: 'The pack is on the last straight', snd: 'cheer', loud: 1.1 },
          { id: 'crash', t: 15.4 + s, w: 1.0, cue: 12 + s, who: ['rider3', 'helper'], tip: 'A rider is down', csnd: 'crash' },
          { id: 'brolly', t: 11.8 + s, w: 1.6, who: ['dot'] }],
        want: { m: 'line', in: ['rider1', 'rider1b'], face: ['rider1'], txt: 'The winner on the line, arms up, face to you.' },
        scoop: { m: 'crash', in: ['rider3', 'helper'] },
        clue: { who: 'dot', m: 'brolly', note: 'At the last corner the red and white umbrella opens over the barrier. Theo Marsh, leading by twenty yards, looks at it and goes down.' }
      };
    }
  });

  // =====================================================================================
  // Part 4 — The Courier, Late City
  // =====================================================================================
  ev({ id: 'getaway', part: 4, title: 'Alarm on Ninth Street', place: 'First Mercantile, Ninth Street',
    brief: 'Night desk. A bank alarm, two men, a van that won’t start. Get Officer Lusk bringing the runner down under the streetlight. Fast film is in the bag: grainy, but it sees in the dark.',
    say: { front: 'Under the lamp, both of them, sharp. That’s Late City. Front.', inside: 'Page three. Crime is crime.', spike: 'Night is not an excuse, it’s the job.', scoop: 'The bag. The money. In the air. Front page, and the bank will hate it.' },
    heads: [
      ['scoop in:bag', 'Money to Burn, Briefly', 'A sack of First Mercantile’s money comes open on Ninth Street.'],
      ['m:tackle in:lusk in:runner sharp:lusk', 'Caught Under the Lamp', 'Officer Dee Lusk brings down a suspect on Ninth Street after the First Mercantile alarm.'],
      ['m:tackle soft', 'A Chase on Ninth', 'The arrest on Ninth Street, at speed.'],
      ['', 'Bank Alarm on Ninth Street', 'Ninth Street, after midnight.']],
    make(H) {
      const s = H.s;
      return {
        W: 1700, hc: 1.6, len: 30, lv: 7.4, frames: 18, haze: 0.2, hazeC: '#2a3040', night: 0.6, nightC: '#0a0e1a', start: { x: 700, y: 10, z: 1, f: 0.08 }, cy: [-160, 140], amb: 'street', ambLv: 0.2,
        set: [['sky', { c: SKY.night, g: '#1a1c22' }], ['facades', { x0: 50, d: 18, list: [[16, 12, '#6a6a6a', 'FIRST MERCANTILE', '#f2d58a', '#2a2a2a', '#f0e0a0'], [9, 10, '#5a4a3a'], [12, 9, '#4a5a6a', 'NITE OWL', '#f2d58a', '#c4352a', '#f8f2e4'], [10, 11, '#6a5a4a']] }],
          ['ground', { d0: 13, d1: 18, c: '#4a4a4e' }], ['road', { d0: 5, d1: 13, c: '#2a2c30' }], ['ground', { d0: 0.5, d1: 5, c: '#3a3a3e' }], ['lamps', { x0: 940, x1: 940, d: 12.8, n: 1 }]],
        cast: [
          H.a('van', 'van', { c: ['#5a6a5a', '#c8d0c8'], p: [[0, 350, 10]], a: [[0, 'stand']], f: [[0, 'r']] }),
          H.a('cruiser', 'car', { c: ['#f0ece2', '#25303a'], p: [[0, 1800, 9], [17 + s, 1800, 9], [19 + s, 1300, 9]], a: [[0, 'stand']], f: [[0, 'l']] }),
          H.a('runner', 'person', { c: ['#25303a', '#2a3140', '#191919', '#e5b48e'], hat: 'beanie', prop: 'briefcase', p: [[0, 450, 11], [18 + s, 450, 11], [20.6 + s, 900, 11.8], [21.2 + s, 960, 12]], a: [[0, 'stand'], [18 + s, 'run'], [20.9 + s, 'fall'], [21.6 + s, 'lie']], f: [[0, 'r']] }),
          H.a('lusk', 'person', { c: ['#25303a', '#25303a', '#191919', '#7a4a2e'], hat: 'police', hatC: '#25303a', p: [[0, 1400, 12], [19.2 + s, 1300, 12], [20.6 + s, 990, 12], [21.2 + s, 970, 12]], a: [[0, 'stand'], [19.2 + s, 'run'], [20.6 + s, 'dive'], [21.6 + s, 'kneel']], f: [[0, 'l']] }),
          H.a('bag', 'burst', { c: ['#8ab87a'], s: 0.12, p: [[0, 700, 11, 0.2]], a: [[0, 'stand'], [13 + s, 'burst']], thin: 1 }),
          H.a('second', 'person', { c: ['#3a3f46', '#2a3140', '#191919', '#a56b45'], hat: 'cap', p: [[0, 380, 10.6], [12 + s, 380, 10.6], [13 + s, 700, 11], [15 + s, 1000, 14], [16 + s, 1100, 16]], a: [[0, 'stand'], [12 + s, 'run'], [13 + s, 'slip'], [13.8 + s, 'run']], f: [[0, 'r']] }),
          VANCE(H, { p: [[0, 1500, 6], [19.4 + s, 1500, 6], [20.2 + s, 1300, 6]], a: [[0, 'stand'], [19.4 + s, 'run'], [20.2 + s, 'shoot']], f: [[0, 'l'], [20.2 + s, 'a']] }),
          H.a('booth', 'sign', { c: ['#c4352a'], text: 'PHONE', p: [[0, 1220, 15]], a: [[0, 'stand']] }),
          DOT(H, { prop: null, p: [[0, 1250, 15.2]], a: [[0, 'stand'], [8 + s, 'speak'], [12 + s, 'stand'], [16 + s, 'point'], [18 + s, 'stand']], f: [[0, 'l'], [16 + s, 'c']] })
        ],
        moments: [
          { id: 'tackle', t: 20.9 + s, w: 0.5, cue: 18 + s, who: ['lusk', 'runner'], tip: 'One of them breaks for it', snd: 'whistle', csnd: 'horn', loud: 0.3 },
          { id: 'money', t: 13.5 + s, w: 0.6, cue: 12 + s, who: ['bag'], tip: 'The other one has the bag', csnd: 'gasp' },
          { id: 'call', t: 10 + s, w: 3, who: ['dot'] }],
        want: { m: 'tackle', in: ['lusk', 'runner'], txt: 'The officer bringing the runner down under the lamp.' },
        scoop: { m: 'money', in: ['bag', 'second'] },
        clue: { who: 'dot', m: 'call', note: 'Inside the phone booth across the street, a mustard coat, talking fast. The police were called before the alarm went off.' }
      };
    }
  });

  ev({ id: 'flood', part: 4, title: 'The Linwood Flood', place: 'Main Street, Linwood',
    brief: 'Mill Creek is over Main Street. Your old town. Get the rescue boat at Pruitt Hardware: the crew helping Walt Pruitt down from the porch roof.',
    say: { front: 'That’s your town and you made it matter to the whole city. Front.', inside: 'Inside, kid. It’s a good picture of a sad day.', spike: 'I know it’s home. That’s why it has to be right.', scoop: 'Biscuit on the floating door. Linwood’s dog. The whole city will cheer. Front.' },
    heads: [
      ['scoop in:raft', 'Biscuit Rides It Out', 'Biscuit, Linwood’s dog of no fixed address, floats down Main Street on a door.'],
      ['m:lift in:walt in:boat', 'Linwood Under Water', 'A rescue crew helps Walt Pruitt down from the roof of his hardware store, Main Street, Linwood.'],
      ['in:boat', 'Boats on Main Street', 'Rescue crews on Main Street, Linwood.'],
      ['', 'Mill Creek Floods Linwood', 'Main Street, Linwood.']],
    make(H) {
      const s = H.s;
      return {
        W: 1800, hc: 1.8, len: 32, lv: 10.6, frames: 18, haze: 0.35, hazeC: '#9aa4ac', start: { x: 700, y: 10, z: 1, f: 0.06 }, cy: [-170, 150], amb: 'rain', weather: 'rain',
        set: [['sky', { c: SKY.storm, g: '#6a7478' }], ['facades', { x0: 120, d: 18, list: [[9, 9, '#c98d62', 'FEED & SEED', null, '#f2ead8', '#3a2a1a'], [7, 11, '#8a5a4a'], [7, 8, '#d8cfbd', 'THE LEDGER', null, '#2a2622', '#f2ead8'], [14, 7.5, '#3f6f5a', 'PRUITT HARDWARE', null, '#f2ead8', '#2a2622', '#c4352a'], [8, 10, '#b8a58a'], [10, 8.5, '#7a8a9a', 'DINER', null, '#c4352a', '#f8f2e4']] }],
          ['water', { d0: 0.5, d1: 17.6, c: '#6a6a52', c2: '#8a8a6a' }], ['box', { x: 960, w: 6, d: 16.7, h0: 4.2, h1: 4.6, c: '#5a4a3a', top: '#3a2a24' }], ['lamps', { x0: 300, x1: 1500, d: 14, n: 4 }]],
        cast: [
          H.a('walt', 'person', { c: ['#e9e2d0', '#4a4a4a', '#d8d4cc', '#e5b48e'], vest: '#c4352a', hs: 2, glasses: 1, h: 1.7, p: [[0, 960, 16.4, 4.6], [20 + s, 960, 16.4, 4.6], [21.6 + s, 940, 15.6, 1.4], [22.4 + s, 930, 15.2, 0.6]], a: [[0, 'wave'], [19 + s, 'reach'], [21.6 + s, 'sit']], f: [[0, 'c']] }),
          H.a('boat', 'boat', { c: ['#e8782a', '#f0ece2'], w: 4.4, p: [[0, 300, 15], [17 + s, 900, 15.2], [26 + s, 1600, 13]], a: [[0, 'stand']], f: [[0, 'r']] }),
          H.a('crew1', 'person', { c: ['#e8782a', '#25303a', '#191919', '#a56b45'], hat: 'helmet', hatC: '#e9b33a', p: [[0, 330, 15, 0.5], [17 + s, 930, 15.2, 0.5], [26 + s, 1630, 13, 0.5]], a: [[0, 'row'], [17 + s, 'stand'], [19.6 + s, 'reach'], [21.6 + s, 'hug'], [23 + s, 'row']], f: [[0, 'r'], [17 + s, 'c']] }),
          H.a('raft', 'roof', { c: ['#7a5a3a'], s: 0.25, p: [[0, -100, 11, 0], [30, 1900, 11, 0]], a: [[0, 'stand']], part: 'biscuit' }),
          H.a('biscuit', 'dog', { c: ['#c98d4a', '#f2ede2'], p: [[0, -100, 10.95, 0.75], [30, 1900, 10.95, 0.75]], a: [[0, 'sit']], f: [[0, 'r']], part: 'raft' }),
          ...H.crowd({ id: 'cr', x0: 1300, x1: 1700, d0: 16.6, d1: 17.4, n: 5, face: 'l', act: 'wade' }),
          H.a('dotboat', 'boat', { c: ['#d9a21b', '#3a3430'], w: 3, p: [[0, 200, 13], [14 + s, 600, 13.4], [17 + s, 600, 13.4], [22 + s, 400, 13]], a: [[0, 'stand']], f: [[0, 'r']], part: 'dot' }),
          DOT(H, { prop: null, p: [[0, 200, 12.9, 0.45], [14 + s, 600, 13.3, 0.45], [17 + s, 600, 13.3, 0.45], [22 + s, 400, 12.9, 0.45]], a: [[0, 'row'], [14 + s, 'point'], [16.6 + s, 'row']], f: [[0, 'r'], [14 + s, 'c'], [17 + s, 'l']], part: 'dotboat' })
        ],
        moments: [
          { id: 'lift', t: 21.2 + s, w: 0.9, cue: 18 + s, who: ['walt', 'crew1'], tip: 'The boat reaches Pruitt’s', snd: 'cheer', loud: 0.3 },
          { id: 'raft', t: 17.3, w: 1.0, cue: 14, who: ['biscuit'], tip: 'Something is floating down Main Street', csnd: 'bark' },
          { id: 'guide', t: 15.2 + s, w: 1.8, who: ['dot'] }],
        want: { m: 'lift', in: ['walt', 'boat'], txt: 'The crew helping Walt down from the porch roof.' },
        scoop: { m: 'raft', in: ['biscuit', 'raft'] },
        clue: { who: 'dot', m: 'guide', note: 'A small boat on Main Street before the rescue crew: the mustard coat at the oars, pointing them to Pruitt’s. She knows every porch in Linwood.' }
      };
    }
  });

  ev({ id: 'storm', part: 4, title: 'The Pier in the Storm', place: 'South Pier, Brightwater',
    brief: 'A nor’easter. Get the big wave breaking over the pier light, with the keeper’s figure at the rail. Don’t go out there yourself.',
    say: { front: 'The sea, the light, one small man. That’s the storm. Front.', inside: 'Inside, weather page. Wet.', spike: 'Gray on gray on gray.', scoop: 'The TV weatherman’s umbrella inside out and him still talking. I’m sorry, Chip. Front.' },
    heads: [
      ['scoop in:chip', 'Weather Report', 'Channel 6 meteorologist Chip Yarrow, live, on South Pier.'],
      ['m:crash in:wave in:keeper', 'The Nor’easter Arrives', 'A wave breaks over South Pier Light as keeper Amos Tull checks the rail.'],
      ['in:wave', 'Storm Batters the Pier', 'South Pier, Brightwater.'],
      ['', 'Nor’easter Hits the Coast', 'South Pier, Tuesday.']],
    make(H) {
      const s = H.s;
      return {
        W: 2000, hc: 2.4, len: 32, lv: 10.2, frames: 18, haze: 0.4, hazeC: '#7a848c', start: { x: 900, y: -20, z: 1, f: 0.02 }, cy: [-240, 140], amb: 'wind', weather: 'storm',
        set: [['sky', { c: SKY.storm, g: '#4a5a64' }], ['water', { d0: 0.5, d1: 1e4, c: '#3a4a54', c2: '#5a6a74' }], ['pier', { x0: 900, x1: 1100, d0: 12, d1: 70, w: 120, c: '#4a4038' }],
          ['lighthouse', { x: 1000, d: 72, h: 14, h0: 1 }]],
        cast: [
          H.a('wave', 'wave', { h: 1, p: [[0, 1000, 75, 0]], a: [[0, 'stand'], [7 + s, 'crash'], [9 + s, 'stand'], [21.2 + s, 'crash'], [24 + s, 'stand']], thin: 1 }),
          H.a('keeper', 'person', { c: ['#e9b33a', '#25303a', '#8e8a86', '#e5b48e'], coat: '#e9b33a', hat: 'hood', hatC: '#e9b33a', p: [[0, 1060, 66, 1]], a: [[0, 'stand'], [21 + s, 'tug'], [23 + s, 'stand']], f: [[0, 'l']] }),
          H.a('chip', 'person', { c: ['#2f6db5', '#25303a', '#4b2f1d', '#e5b48e'], prop: 'umbrella', p: [[0, 760, 14, 0.4]], a: [[0, 'speak'], [12.4 + s, 'tug'], [14 + s, 'speak']], f: [[0, 'c']] }),
          H.a('cam', 'person', { c: ['#3a3f46', '#2a3140', '#191919', '#7a4a2e'], prop: 'camera', p: [[0, 640, 12.4, 0.4]], a: [[0, 'shoot']], f: [[0, 'r']] }),
          VANCE(H, { bl: 1, p: [[0, 1400, 5], [18.6 + s, 1400, 5], [20.2 + s, 1060, 5], [20.6 + s, 1000, 5], [22.2 + s, 600, 5]], a: [[0, 'stand'], [18.6 + s, 'walk'], [20.2 + s, 'shoot'], [20.6 + s, 'walk']], f: [[0, 'l'], [20.2 + s, 'a'], [20.6 + s, 'l']] }),
          DOT(H, { p: [[0, 1040, 40, 1], [15 + s, 1040, 40, 1], [17 + s, 1040, 50, 1], [19 + s, 1040, 40, 1]], a: [[0, 'stand'], [15 + s, 'walk'], [17 + s, 'wave'], [17.8 + s, 'walk'], [19 + s, 'stand']], f: [[0, 'a'], [17 + s, 'c'], [17.8 + s, 'c']] })
        ],
        moments: [
          { id: 'crash', t: 22.0 + s, w: 0.7, cue: 19.4 + s, who: ['wave', 'keeper'], tip: 'A big set is building', snd: 'crash', loud: 0.8 },
          { id: 'brolly', t: 12.8 + s, w: 0.8, cue: 11.6 + s, who: ['chip'], tip: 'The weatherman is losing the wind', csnd: 'whistle' },
          { id: 'warn', t: 17.4 + s, w: 1.2, who: ['dot'] }],
        want: { m: 'crash', in: ['wave', 'keeper'], txt: 'The big wave over the pier light, the keeper at the rail.' },
        scoop: { m: 'brolly', in: ['chip'] },
        clue: { who: 'dot', m: 'warn', note: 'Halfway down the pier in the spray, waving the keeper back to the light before the big set: the mustard coat. Nobody else is out there.' }
      };
    }
  });

  ev({ id: 'verdict', part: 4, title: 'Verdict on the Steps', place: 'Harmon County Courthouse',
    brief: 'Not guilty. Get Lena Castellano coming down the steps, arms up, face to you, through the scrum. The ladder will put you over it.',
    say: { front: 'Over the scrum, into her face. That’s why we carry ladders. Front.', inside: 'Page two. Everybody had it; you had it too.', spike: 'Forty photographers and you got the back of thirty-nine.', scoop: 'The prosecutor eating a pretzel on the steps. Unfair, and front.' },
    heads: [
      ['scoop in:pros', 'Afterward', 'Prosecutor Hal Briggs on the courthouse steps after the verdict.'],
      ['m:free face:lena in:lena', 'Free', 'Lena Castellano leaves the Harmon County Courthouse after her acquittal.'],
      ['in:lena', 'Castellano Acquitted', 'Lena Castellano on the courthouse steps.'],
      ['', 'Verdict in the Castellano Trial', 'The Harmon County Courthouse.']],
    make(H) {
      const s = H.s;
      return {
        W: 1800, hc: 1.6, len: 30, lv: 12.8, frames: 18, haze: 0.2, start: { x: 800, y: 10, z: 1, f: 0.05 }, cy: [-220, 150], amb: 'crowd', ambLv: 0.6,
        set: [['sky', { c: SKY.gray, g: '#9a968c' }], ['columns', { x: 900, d: 36, w: 34, h: 14, c: '#d8d0c0' }], ['text', { x: 900, d: 35.8, h: 15.6, s: 1.1, text: 'HARMON COUNTY COURTHOUSE', c: '#5a4a3a' }],
          ['steps', { x: 900, d0: 22, d1: 34, w: 34, n: 10, rise: 0.3 }], ['ground', { d0: 0.5, d1: 22, c: '#a8a296' }]],
        cast: [
          H.a('lena', 'person', { c: ['#25303a', '#25303a', '#191919', '#c98d62'], dress: '#25303a', hs: 3, h: 1.7, p: [[0, 900, 33, 3.0], [16 + s, 900, 33, 3.0], [20 + s, 900, 26, 1.2], [22 + s, 905, 24, 0.6]], a: [[0, 'stand'], [16 + s, 'walk'], [19.4 + s, 'cheer'], [21 + s, 'walk']], f: [[0, 'c']] }),
          H.a('lawyer', 'person', { c: ['#5c6470', '#5c6470', '#8e8a86', '#e5b48e'], prop: 'briefcase', glasses: 1, p: [[0, 850, 33.4, 3.0], [16 + s, 850, 33.4, 3.0], [20 + s, 850, 26.4, 1.2], [22 + s, 850, 24.4, 0.6]], a: [[0, 'stand'], [16 + s, 'walk'], [19.6 + s, 'point'], [21 + s, 'walk']], f: [[0, 'c']] }),
          H.a('pros', 'person', { c: ['#25303a', '#25303a', '#e8e2d6', '#f3cfb0'], prop: 'bread', p: [[0, 1250, 30, 2.2]], a: [[0, 'stand'], [24 + s, 'feed'], [26 + s, 'stand']], f: [[0, 'l'], [24 + s, 'c']] }),
          ...H.crowd({ id: 'pr', x0: 600, x1: 1200, d0: 14, d1: 19, n: 18, face: 'a', props: ['camera', 0.8], extra: { act: 'shoot' }, cheer: [[19.4 + s, 23, 'shoot']] }),
          ...H.crowd({ id: 'ps', x0: 200, x1: 1600, d0: 22, d1: 24, n: 10, face: 'c', gap: [800, 1000] }),
          VANCE(H, { bl: 0, p: [[0, 950, 13.6]], a: [[0, 'shoot']], f: [[0, 'a']] }),
          DOT(H, { prop: null, p: [[0, 1060, 34, 3.2]], a: [[0, 'stand'], [17.6 + s, 'wave'], [19 + s, 'stand']], f: [[0, 'c']] })
        ],
        moments: [
          { id: 'free', t: 19.7 + s, w: 0.8, cue: 16 + s, who: ['lena'], tip: 'The doors open', snd: 'cheer', loud: 0.9 },
          { id: 'pretzel', t: 24.8 + s, w: 1.2, cue: 23.4 + s, who: ['pros'], tip: 'The prosecutor stops on the steps' },
          { id: 'wave', t: 18.2 + s, w: 1.4, who: ['dot'] }],
        want: { m: 'free', in: ['lena'], face: ['lena'], min: 0.25, txt: 'Her coming down the steps, arms up, face to you.' },
        scoop: { m: 'pretzel', in: ['pros'] },
        clue: { who: 'dot', m: 'wave', note: 'Between the columns behind the defendant, a mustard coat lifts a hand to her. Castellano lifts both arms back.' }
      };
    }
  });

  ev({ id: 'snow', part: 4, title: 'Snow Emergency', place: 'Lindell Avenue, Brightwater',
    brief: 'Two feet overnight, still falling. Get the first plow up Lindell Avenue throwing its plume, driver waving to the kids on the hill.',
    say: { front: 'The plow, the plume, the kids. The whole city woke up to that. Front.', inside: 'Weather, inside. Cold.', spike: 'White. A white rectangle. Snow is white, kid.', scoop: 'A snowball on the councilman’s hat. There goes my Christmas card. Front.' },
    heads: [
      ['scoop in:council', 'Councilman, Struck', 'Councilman Royce Abend takes a snowball on Lindell Avenue.'],
      ['m:plume in:plow in:driver', 'The First Plow', 'Driver Gina Castro waves to sledders as the first plow climbs Lindell Avenue.'],
      ['in:plow', 'Plows Out on Lindell', 'Lindell Avenue, morning.'],
      ['', 'City Digs Out', 'Lindell Avenue.']],
    make(H) {
      const s = H.s;
      return {
        W: 1800, hc: 1.6, len: 32, lv: 12, frames: 18, haze: 0.4, hazeC: '#dfe5ea', start: { x: 700, y: 10, z: 1, f: 0.06 }, cy: [-180, 150], amb: 'wind', weather: 'snow',
        set: [['sky', { c: SKY.gray, g: '#e8edf0' }], ['hills', { y: 4, a: 60, c: '#eef2f4', s: 6, w: 400 }], ['facades', { x0: 1100, d: 30, list: [[10, 9, '#8a5a4a'], [12, 12, '#7a8a9a'], [10, 10, '#b8a58a']] }],
          ['ground', { d0: 0.5, d1: 1e4, c: '#f0f3f5' }], ['road', { d0: 10, d1: 16, c: '#c8ccd0', dash: false }], ['lamps', { x0: 200, x1: 1600, d: 17, n: 4 }]],
        cast: [
          H.a('plow', 'plow', { c: ['#e8782a', '#3a3f46'], p: [[0, -400, 13], [22 + s, 900, 13], [32 + s, 2200, 13]], a: [[0, 'stand']], f: [[0, 'r']] }),
          H.a('driver', 'person', { c: ['#e8782a', '#25303a', '#191919', '#a56b45'], hat: 'beanie', hatC: '#e8782a', h: 1.7, p: [[0, -380, 13.1, 1.6], [22 + s, 920, 13.1, 1.6], [32 + s, 2220, 13.1, 1.6]], a: [[0, 'sit'], [21.2 + s, 'wave'], [23 + s, 'sit']], f: [[0, 'c']], part: 'plow' }),
          H.a('plume', 'burst', { c: ['#f6f8fa'], s: 0.18, p: [[0, -350, 12.8, 1], [22 + s, 950, 12.8, 1], [32 + s, 2250, 12.8, 1]], a: [[0, 'stand'], [20.5 + s, 'burst']], thin: 1 }),
          ...H.crowd({ id: 'sl', x0: 300, x1: 1100, d0: 24, d1: 30, n: 9, kids: 0.8, face: 'c', hats: 0.9, extra: { hat: 'beanie' }, cheer: [[21 + s, 24]] }),
          H.a('council', 'person', { c: ['#25303a', '#25303a', '#8e8a86', '#f3cfb0'], hat: 'top', hatC: '#191919', p: [[0, 1400, 8.6]], a: [[0, 'speak'], [11.6 + s, 'fall'], [12.2 + s, 'sit'], [14 + s, 'stand']], f: [[0, 'c']] }),
          H.a('ball', 'ball', { c: ['#f6f8fa'], s: 1.4, p: [[10.4 + s, 900, 20, 1.2], [11.6 + s, 1400, 8.7, 1.8, 1.4]], a: [[0, 'stand']], on: [10.4 + s, 11.7 + s] }),
          VANCE(H, { p: [[0, 1700, 6], [19 + s, 1700, 6], [20.4 + s, 1300, 6], [21 + s, 1180, 6]], a: [[0, 'stand'], [19 + s, 'walk'], [21 + s, 'shoot']], f: [[0, 'l'], [21 + s, 'a']] }),
          DOT(H, { prop: 'shovel', p: [[0, 1000, 17]], a: [[0, 'dig'], [9 + s, 'throw'], [10 + s, 'dig']], f: [[0, 'r']] })
        ],
        moments: [
          { id: 'plume', t: 21.8 + s, w: 0.8, cue: 18 + s, who: ['plow', 'driver'], tip: 'A plow is coming up the avenue', snd: 'engine', loud: 0.5 },
          { id: 'hit', t: 11.6 + s, w: 0.5, cue: 9.6 + s, who: ['council'], tip: 'Kids are throwing', csnd: 'thud' },
          { id: 'throw', t: 9.4 + s, w: 1, who: ['dot'] }],
        want: { m: 'plume', in: ['plow', 'driver'], face: ['driver'], txt: 'The plow and its plume, the driver waving.' },
        scoop: { m: 'hit', in: ['council', 'ball'] },
        clue: { who: 'dot', m: 'throw', note: 'Shoveling the sidewalk opposite: the mustard coat. She straightens up, packs a snowball, and throws it a very long way.' }
      };
    }
  });

  ev({ id: 'ostrich', part: 4, title: 'The Ostrich on Fifth', place: 'Fifth Avenue, Brightwater',
    brief: 'An ostrich got out of a zoo truck at rush hour. Get keeper Marisol Duarte’s dive for it: keeper and bird in one frame.',
    say: { front: 'A woman flying at an ostrich. I’ve waited my whole career. Front.', inside: 'Inside. It’s an ostrich, it sells itself.', spike: 'Half an ostrich. The back half.', scoop: 'The ostrich in the bus shelter, reading the timetable. Front.' },
    heads: [
      ['scoop in:ostrich', 'Waiting for the Number 9', 'Big Bert takes a break in a Fifth Avenue bus shelter.'],
      ['m:dive in:ostrich in:duarte sharp:duarte', 'Keeper Makes Her Move', 'Zookeeper Marisol Duarte dives for Big Bert on Fifth Avenue.'],
      ['m:dive soft', 'The Chase on Fifth', 'Big Bert and his keeper, at speed.'],
      ['', 'Ostrich Loose on Fifth Avenue', 'Fifth Avenue, rush hour.']],
    make(H) {
      const s = H.s;
      return {
        W: 2000, hc: 1.6, len: 30, lv: 13.2, frames: 18, haze: 0.2, start: { x: 800, y: 10, z: 1, f: 0.07 }, cy: [-160, 150], amb: 'street', ambLv: 0.5,
        set: [['sky', { c: SKY.warm, g: '#9a968c' }], ['facades', { x0: 0, d: 24, list: [[18, 20, '#b8a58a'], [14, 24, '#7a8a9a', 'HOTEL', '#f2d58a'], [18, 16, '#c9b79a'], [16, 22, '#8a5a4a'], [20, 18, '#9aa0a8']] }],
          ['ground', { d0: 18, d1: 24, c: '#b8b2a4' }], ['road', { d0: 6, d1: 18, c: '#62656b' }], ['ground', { d0: 0.5, d1: 6, c: '#aaa597' }], ['box', { x: 1510, w: 3.2, d: 19.2, h1: 2.6, c: '#9fb7c6', top: '#3a4a5a', text: 'BUS 9', fs: 0.4, tc: '#25303a' }]],
        cast: [
          H.a('ostrich', 'ostrich', { p: [[0, 1520, 18.6], [12 + s, 1520, 18.6], [14 + s, 1300, 15], [18 + s, 1000, 12], [19.6 + s, 860, 12], [22 + s, 400, 13]], a: [[0, 'stand'], [12 + s, 'run']], f: [[0, 'l']] }),
          H.a('duarte', 'person', { c: ['#3f8f5a', '#4a3a2c', '#2a1c13', '#a56b45'], hat: 'cap', hatC: '#3f8f5a', hs: 3, p: [[0, 1700, 14], [14 + s, 1700, 14], [18.6 + s, 1040, 12.2], [19.4 + s, 900, 12.1, 0.3, 0.6], [20 + s, 860, 12.2]], a: [[0, 'stand'], [14 + s, 'run'], [18.8 + s, 'dive'], [20 + s, 'lie'], [21 + s, 'kneel']], f: [[0, 'l']] }),
          H.a('truck', 'truck', { c: ['#3f8f5a', '#f0ece2'], p: [[0, 1820, 10]], a: [[0, 'stand']], f: [[0, 'l']] }),
          H.a('cab', 'car', { c: ['#e9b33a', '#25303a'], p: [[0, -300, 9], [17.2 + s, 700, 9], [17.6 + s, 720, 9]], a: [[0, 'stand']], f: [[0, 'r']] }),
          ...H.crowd({ id: 'cr', x0: 200, x1: 1800, d0: 19, d1: 22, n: 16, face: 'c', turn: [[12 + s, 900]], cheer: [[19.2 + s, 22, 'point']] }),
          VANCE(H, { p: [[0, 300, 5], [17.4 + s, 300, 5], [18.8 + s, 760, 5], [19 + s, 800, 5]], a: [[0, 'stand'], [17.4 + s, 'run'], [19 + s, 'shoot']], f: [[0, 'r'], [19 + s, 'a']] }),
          DOT(H, { prop: null, p: [[0, 1640, 9.2], [9 + s, 1640, 9.2], [10.4 + s, 1640, 9.2]], a: [[0, 'stand'], [9.6 + s, 'tug'], [10.8 + s, 'stand']], f: [[0, 'l'], [11 + s, 'c']] })
        ],
        moments: [
          { id: 'dive', t: 19.1 + s, w: 0.45, cue: 14 + s, who: ['ostrich', 'duarte'], tip: 'The keeper is gaining', snd: 'gasp', csnd: 'honk', loud: 0.6 },
          { id: 'wait', t: 6, w: 3, cue: 3, who: ['ostrich'], tip: 'The ostrich is in the bus shelter' },
          { id: 'latch', t: 10 + s, w: 1.4, who: ['dot'] }],
        want: { m: 'dive', in: ['ostrich', 'duarte'], txt: 'The keeper’s dive: keeper and bird in one frame.' },
        scoop: { m: 'wait', in: ['ostrich'] },
        clue: { who: 'dot', m: 'latch', note: 'At the back of the zoo truck, before anything happens: a mustard coat, a hand on the latch. Then the gate swings open.' }
      };
    }
  });

  ev({ id: 'warehouse', part: 4, title: 'The Warehouse Fire', place: 'Tanner Street warehouses',
    brief: 'Five alarms on Tanner Street. Get the roof going in, with the ladder crew pulling back in silhouette. Hold the shutter open and you get fire; hold it short and you get men.',
    say: { front: 'Men and fire in the same frame. That’s the hardest picture there is. Front.', inside: 'Inside. Big fire, small picture.', spike: 'I can’t see the fire. It was the size of a block.', scoop: 'The night watchman’s dog. Carried out by the watchman. Front.' },
    heads: [
      ['scoop in:watch', 'Last Out', 'Night watchman Gil Ferrante carries out Duke, his dog, from the Tanner Street fire.'],
      ['m:roof in:roof in:crew1', 'Tanner Street Burns', 'The roof of the Ames warehouse collapses as a ladder crew pulls back.'],
      ['in:roof', 'Five Alarms on Tanner Street', 'The Ames warehouse fire.'],
      ['', 'Warehouse Fire on Tanner Street', 'Tanner Street, overnight.']],
    make(H) {
      const s = H.s;
      return {
        W: 1900, hc: 1.6, len: 32, lv: 8.6, frames: 18, haze: 0.4, hazeC: '#3a2018', night: 0.5, nightC: '#100a0c', start: { x: 800, y: -40, z: 1, f: 0.03 }, cy: [-300, 140], amb: 'night', ambLv: 0.6,
        set: [['sky', { c: ['#1a0c10', '#3a1a14', '#6a2a18', '#8a3a1a'], g: '#2a1a14' }], ['wall', { d: 40, h: 14, c: '#3a2a24', win: [5, 1, 2.4, 10, 3], wc: '#ff8a3a' }],
          ['smoke', { x: 900, d: 40, h: 14, t0: 0, c: '#4a3a3a', rise: 30, wind: 10 }], ['smoke', { x: 700, d: 40.2, h: 12, t0: 2, c: '#ff7a2a', rise: 8, wind: 3 }], ['smoke', { x: 1150, d: 40.2, h: 12, t0: 1, c: '#ffa040', rise: 9, wind: 3 }],
          ['ground', { d0: 0.5, d1: 40, c: '#2a2a2c' }]],
        cast: [
          H.a('roof', 'burst', { c: ['#ffb050'], s: 0.45, p: [[0, 930, 40, 6]], a: [[0, 'stand'], [21.6 + s, 'burst']], thin: 1 }),
          H.a('engine', 'truck', { c: ['#c4352a', '#e8e2d4'], p: [[0, 1300, 28]], a: [[0, 'stand']], f: [[0, 'l']] }),
          H.a('crew1', 'person', { c: ['#3a3020', '#3a3020', '#191919', '#a56b45'], hat: 'helmet', hatC: '#e9b33a', p: [[0, 860, 30], [21 + s, 860, 30], [23 + s, 760, 27]], a: [[0, 'stand'], [16 + s, 'point'], [21 + s, 'run']], f: [[0, 'a'], [21 + s, 'c']] }),
          H.a('crew2', 'person', { c: ['#3a3020', '#3a3020', '#191919', '#e5b48e'], hat: 'helmet', hatC: '#191919', prop: 'hose', p: [[0, 980, 30.5], [21.2 + s, 980, 30.5], [23.2 + s, 900, 27.5]], a: [[0, 'hold'], [21.2 + s, 'run']], f: [[0, 'a'], [21.2 + s, 'c']] }),
          H.a('watch', 'person', { c: ['#5a6a7a', '#2a3140', '#8e8a86', '#e5b48e'], hat: 'cap', prop: 'cat', p: [[0, 1500, 34], [10 + s, 1500, 34], [14 + s, 1450, 14]], a: [[0, 'stand'], [10 + s, 'walk'], [14 + s, 'stand']], f: [[0, 'c']], on: [10 + s, 40] }),
          ...H.crowd({ id: 'cr', x0: 100, x1: 600, d0: 14, d1: 18, n: 8, face: 'r', props: ['blanket', 0.2] }),
          VANCE(H, { bl: 1, p: [[0, 400, 12], [17.6 + s, 400, 12], [19.8 + s, 920, 12], [20.2 + s, 980, 12], [22 + s, 1400, 12]], a: [[0, 'stand'], [17.6 + s, 'walk'], [19.8 + s, 'shoot'], [20.2 + s, 'walk']], f: [[0, 'r'], [19.8 + s, 'a'], [20.2 + s, 'r']] }),
          DOT(H, { prop: null, p: [[0, 1600, 33], [6 + s, 1600, 33], [8 + s, 1530, 33], [11 + s, 1530, 33], [13 + s, 1700, 20]], a: [[0, 'stand'], [6 + s, 'walk'], [8 + s, 'tug'], [9.6 + s, 'point'], [11 + s, 'walk'], [13 + s, 'stand']], f: [[0, 'c'], [6 + s, 'l'], [9.6 + s, 'c'], [11 + s, 'm']] })
        ],
        moments: [
          { id: 'roof', t: 22.1 + s, w: 0.8, cue: 19.4 + s, who: ['roof', 'crew1'], tip: 'The roof is groaning', snd: 'crash', loud: 0.9 },
          { id: 'dog', t: 12.6 + s, w: 1.4, cue: 10 + s, who: ['watch'], tip: 'Someone is coming out the side door' },
          { id: 'door', t: 9 + s, w: 1.8, who: ['dot'] }],
        want: { m: 'roof', in: ['roof', 'crew1'], txt: 'The roof going in, the crew pulling back.' },
        scoop: { m: 'dog', in: ['watch'] },
        clue: { who: 'dot', m: 'door', note: 'At the side door, before the watchman comes out: the mustard coat, pulling it open, pointing inside. The arson squad is asking about a woman in a yellow coat.', key: 1 }
      };
    }
  });

  ev({ id: 'election', part: 4, title: 'Election Night', place: 'The Palladium Ballroom',
    brief: 'Mayor-elect Denise Okoro takes the stage. Get her arms up in the confetti with her family, face to you, over the crowd. The second camera body swaps lenses in a blink.',
    say: { front: 'The city has a new mayor and we have her best face. Front, Late City, every edition.', inside: 'Inside. Every paper has the same picture.', spike: 'Confetti is not a mayor.', scoop: 'Her grandmother dancing. That’s the night. Front.' },
    heads: [
      ['scoop in:gran', 'Grandma Celebrates', 'Ruth Okoro, 91, dances as her granddaughter is elected mayor.'],
      ['m:win face:okoro in:okoro', 'Okoro', 'Denise Okoro claims victory at the Palladium Ballroom.'],
      ['in:okoro', 'Okoro Elected Mayor', 'Denise Okoro at the Palladium.'],
      ['', 'Election Night at the Palladium', 'The Palladium Ballroom.']],
    make(H) {
      const s = H.s;
      return {
        W: 1700, hc: 1.6, len: 32, lv: 9.0, frames: 18, haze: 0.12, start: { x: 800, y: 10, z: 1, f: 0.05 }, cy: [-170, 140], amb: 'crowd', ambLv: 0.9, weather: 'confetti', confettiAt: 19.6,
        set: [['wall', { d: 30, h: 14, c: '#3a2a4a' }], ['chandelier', { x: [300, 850, 1400], d: 24, h: 9 }], ['stage', { x: 850, d: 24, w: 20, h: 1.4, c: '#25303a', back: 1, bh: 6, bc: '#2a5a8a' }],
          ['text', { x: 850, d: 23.9, h: 5.4, s: 1.6, text: 'OKORO', c: '#f6f2e8' }], ['ground', { d0: 0.5, d1: 30, c: '#4a3a3a' }]],
        cast: [
          H.a('okoro', 'person', { c: ['#c4352a', '#25303a', '#191919', '#55331f'], dress: '#c4352a', hs: 3, h: 1.72, p: [[0, 400, 23.6, 1.4], [16 + s, 400, 23.6, 1.4], [19 + s, 850, 23.6, 1.4]], a: [[0, 'walk'], [19 + s, 'wave'], [19.8 + s, 'cheer'], [22 + s, 'speak']], f: [[0, 'r'], [19 + s, 'c']] }),
          H.a('husband', 'person', { c: ['#25303a', '#25303a', '#191919', '#7a4a2e'], p: [[0, 340, 23.8, 1.4], [16 + s, 340, 23.8, 1.4], [19 + s, 770, 23.8, 1.4]], a: [[0, 'walk'], [19 + s, 'clap']], f: [[0, 'r'], [19 + s, 'c']] }),
          H.a('gran', 'person', { c: ['#7a4ca0', '#7a4ca0', '#e8e2d6', '#55331f'], dress: '#7a4ca0', hat: 'brim', hatC: '#7a4ca0', h: 1.55, p: [[0, 1150, 23.8, 1.4]], a: [[0, 'stand'], [12 + s, 'dance'], [15 + s, 'stand']], f: [[0, 'c']] }),
          ...H.crowd({ id: 'cr', x0: 100, x1: 1600, d0: 9, d1: 20, n: 34, face: 'a', cheer: [[19.4 + s, 26]], props: ['sign', 0.12] }),
          VANCE(H, { bl: 0, p: [[0, 860, 8.4]], a: [[0, 'shoot']], f: [[0, 'a']] }),
          DOT(H, { prop: null, p: [[0, 1450, 22, 4]], a: [[0, 'stand'], [18.6 + s, 'tug'], [19.8 + s, 'cheer'], [22 + s, 'stand']], f: [[0, 'c']] })
        ],
        moments: [
          { id: 'win', t: 20.2 + s, w: 0.8, cue: 16 + s, who: ['okoro'], tip: 'She is coming out', snd: 'cheer', loud: 1.3 },
          { id: 'dance', t: 13.4 + s, w: 1.4, cue: 12 + s, who: ['gran'], tip: 'Grandma is dancing' },
          { id: 'rope', t: 19.2 + s, w: 1.2, who: ['dot'] }],
        want: { m: 'win', in: ['okoro', 'husband'], face: ['okoro'], txt: 'Her arms up in the confetti, face to you.' },
        scoop: { m: 'dance', in: ['gran'] },
        clue: { who: 'dot', m: 'rope', note: 'Up in the balcony by the confetti nets, a mustard coat pulls the cord a beat early. Gus Amaro is standing next to her.' }
      };
    }
  });

  // =====================================================================================
  // Part 5 — The Continental
  // =====================================================================================
  ev({ id: 'rocket', part: 5, title: 'Launch Day', place: 'Cape Tamsin launch site',
    brief: 'A national paper and a national story. Get the Halcyon rocket clearing the tower, fire and all. It is far: the long lens, and steady hands.',
    say: { front: 'The rocket and the tower and the fire under it. You belong here.', inside: 'Inside. Every paper in the world has it.', spike: 'A rocket is the one thing that comes with its own light.', scoop: 'The engineer’s kid on his shoulders, mouth open. That’s the launch. Front.' },
    heads: [
      ['scoop in:kid', 'Watching It Go', 'Priya Lund, 6, on her father’s shoulders as the Halcyon launches.'],
      ['m:clear in:rocket in:tower', 'Halcyon Clears the Tower', 'The Halcyon lifts off from Cape Tamsin.'],
      ['in:rocket', 'Halcyon Launches', 'The Halcyon over Cape Tamsin.'],
      ['', 'Launch Day at Cape Tamsin', 'Cape Tamsin.']],
    make(H) {
      const s = H.s;
      return {
        W: 2000, hc: 1.6, len: 34, lv: 14.4, frames: 18, haze: 0.35, hazeC: '#cfd8e0', hazeD: 600, start: { x: 700, y: -20, z: 1, f: 0.0 }, cy: [-380, 150], amb: 'wind',
        set: [['sky', { c: SKY.day, g: '#b8b49a' }], ['water', { d0: 300, d1: 1e4, c: '#5a8aa8', c2: '#7aa0b8' }], ['ground', { d0: 0.5, d1: 300, c: '#c8c098' }],
          ['smoke', { x: 1000, d: 1400, h: 2, t0: 22 + s, c: '#f0ece2', rise: 40, wind: 20 }]],
        cast: [
          H.a('tower', 'gantry', { c: ['#c6452f'], p: [[0, 1010, 1400]], a: [[0, 'stand']] }),
          H.a('rocket', 'rocket', { p: [[0, 1000, 1395, 0], [22 + s, 1000, 1395, 0], [25 + s, 1000, 1395, 40], [28 + s, 1010, 1395, 150], [34 + s, 1080, 1395, 600]], a: [[0, 'stand'], [21.6 + s, 'fire']] }),
          H.a('dad', 'person', { c: ['#f0ece2', '#2a3140', '#191919', '#c98d62'], prop: 'notes', p: [[0, 520, 9]], a: [[0, 'stand'], [22.4 + s, 'point']], f: [[0, 'a'], [14 + s, 'c'], [16 + s, 'a']] }),
          H.a('kid', 'kid', { c: ['#e9b33a', '#2f6db5', '#2a1c13', '#c98d62'], hs: 3, h: 1.05, p: [[0, 520, 8.95, 1.5]], a: [[0, 'stand'], [22.2 + s, 'cheer']], f: [[0, 'c']], part: 'dad' }),
          ...H.crowd({ id: 'cr', x0: 100, x1: 1900, d0: 12, d1: 16, n: 18, face: 'a', cheer: [[22.4 + s, 30]], gap: [440, 600] }),
          VANCE(H, { bl: 0, p: [[0, 1300, 10]], a: [[0, 'shoot']], f: [[0, 'a']] }),
          DOT(H, { prop: null, p: [[0, 1600, 30, 2]], a: [[0, 'stand'], [18 + s, 'wave'], [19.6 + s, 'stand']], f: [[0, 'c']] })
        ],
        moments: [
          { id: 'clear', t: 25.6 + s, w: 0.9, cue: 21 + s, who: ['rocket', 'tower'], tip: 'Ten, nine, eight…', snd: 'boom', loud: 1 },
          { id: 'kid', t: 24 + s, w: 1.4, cue: 21.8 + s, who: ['kid'], tip: 'Someone small is watching' },
          { id: 'wave', t: 18.8 + s, w: 1.4, who: ['dot'] }],
        want: { m: 'clear', in: ['rocket', 'tower'], min: 0.4, txt: 'The rocket clearing the tower, fire and all.' },
        scoop: { m: 'kid', in: ['kid', 'dad'] },
        clue: { who: 'dot', m: 'wave', note: 'On the press stand, a thousand miles from Linwood, a mustard coat. She waves to me. To me. She knows I keep finding her.' }
      };
    }
  });

  ev({ id: 'whale', part: 5, title: 'The Breach', place: 'Marrow Bank, off Cape Sorrel',
    brief: 'From the deck of the Kittiwake. Get the humpback clear of the water with the tour boat in the frame for scale. There’s a little warning; then it’s over.',
    say: { front: 'A whale the size of a bus in the air. Teodor Lisk is not easily moved. I am moved.', inside: 'Inside. Nature page. Big.', spike: 'Water. You photographed water.', scoop: 'The tail with the boy under it. That one goes on the wall. Front.' },
    heads: [
      ['scoop in:tail in:boy', 'Goodbye, Then', 'A humpback’s tail over the Kittiwake on Marrow Bank.'],
      ['m:breach in:whale in:tour', 'Out of the Sea', 'A humpback breaches near a tour boat on Marrow Bank.'],
      ['in:whale', 'Whales on Marrow Bank', 'A humpback off Cape Sorrel.'],
      ['', 'Marrow Bank, Morning', 'Off Cape Sorrel.']],
    make(H) {
      const s = H.s;
      return {
        W: 2200, hc: 3.4, len: 34, lv: 13.6, frames: 18, haze: 0.3, hazeC: '#c8d4dc', hazeD: 200, start: { x: 1000, y: 20, z: 1, f: 0.0 }, cy: [-150, 150], amb: 'sea',
        set: [['sky', { c: SKY.day, g: '#5a7a8a' }], ['clouds', { n: 5, y: -300, s: 67 }], ['water', { d0: 0.5, d1: 1e4, c: '#2f5a74', c2: '#4a7a94' }], ['mountains', { y: 0, a: 30, c: '#7a8a9a', s: 4 }]],
        cast: [
          H.a('tour', 'ferry', { c: ['#f0ece2', '#2a5a8a'], s: 0.4, p: [[0, 1300, 110], [34, 1350, 110]], a: [[0, 'stand']], f: [[0, 'l']] }),
          H.a('whale', 'whale', { c: ['#2a3440'], p: [[0, 1050, 95, -6], [19.8 + s, 1050, 95, -6], [23.4 + s, 1110, 95, -6, 8.5]], a: [[0, 'stand'], [20.7 + s, 'breach'], [22.6 + s, 'spout']], f: [[0, 'r']] }),
          H.a('tail', 'whale', { c: ['#2a3440'], s: 0.6, p: [[0, 700, 26, -6], [11 + s, 700, 26, -6], [12.4 + s, 720, 26, -1.2], [13.6 + s, 740, 26, -6]], a: [[0, 'stand'], [12 + s, 'fluke'], [13.4 + s, 'stand']], f: [[0, 'l']] }),
          H.a('boy', 'kid', { c: ['#c4352a', '#2a3140', '#2a1c13', '#e5b48e'], hat: 'hood', hatC: '#c4352a', p: [[0, 620, 8, 1.2]], a: [[0, 'stand'], [11.6 + s, 'point'], [14 + s, 'cheer']], f: [[0, 'a']] }),
          ...H.crowd({ id: 'deck', x0: 200, x1: 2000, d0: 6, d1: 8, n: 9, face: 'a', cheer: [[20.8 + s, 24]], hats: 0.6, extra: { coat: '#e8782a' }, gap: [560, 680] }),
          VANCE(H, { bl: 1, p: [[0, 1800, 4], [17.6 + s, 1800, 4], [19.2 + s, 1180, 4], [19.6 + s, 1100, 4], [21 + s, 500, 4]], a: [[0, 'stand'], [17.6 + s, 'walk'], [19.2 + s, 'shoot'], [19.6 + s, 'walk']], f: [[0, 'l'], [19.2 + s, 'a'], [19.6 + s, 'l']] }),
          H.a('dinghy', 'boat', { c: ['#d9a21b', '#3a3430'], w: 3, p: [[0, 1250, 70]], a: [[0, 'stand']], f: [[0, 'l']], part: 'dot' }),
          DOT(H, { prop: null, p: [[0, 1250, 69.9, 0.5]], a: [[0, 'sit'], [16 + s, 'reach'], [18 + s, 'sit']], f: [[0, 'l']], part: 'dinghy' })
        ],
        moments: [
          { id: 'breach', t: 21.6 + s, w: 0.6, cue: 19.4 + s, who: ['whale'], tip: 'A shadow is rising under the boat', snd: 'splash', csnd: 'gasp', loud: 0.7 },
          { id: 'tail', t: 12.6 + s, w: 0.8, cue: 11 + s, who: ['tail', 'boy'], tip: 'A tail, close by' },
          { id: 'tap', t: 17 + s, w: 1.6, who: ['dot'] }],
        want: { m: 'breach', in: ['whale', 'tour'], txt: 'The whale clear of the water, the boat for scale.' },
        scoop: { m: 'tail', in: ['tail', 'boy'] },
        clue: { who: 'dot', m: 'tap', note: 'A yellow dinghy alone on Marrow Bank. The mustard coat, leaning over the side, knocking on the water with her umbrella. A minute later the whale comes up.' }
      };
    }
  });

  ev({ id: 'champs', part: 5, title: 'The Champions Come Home', place: 'Commerce Street, Brightwater',
    brief: 'Brightwater won the national title. Get captain Theo Abara lifting the trophy on the bus roof, face to you, with the confetti.',
    say: { front: 'The city will buy this paper twice. Front.', inside: 'Inside. Too many arms.', spike: 'A bus is very big. It was right there.', scoop: 'The fan on the lamppost with the sign. The whole country will know him. Front.' },
    heads: [
      ['scoop in:fan', 'The Best Seat on Commerce Street', 'A fan watches the championship parade from a lamppost.'],
      ['m:lift face:abara in:abara', 'Champions', 'Captain Theo Abara lifts the trophy on Commerce Street.'],
      ['in:abara', 'Brightwater Celebrates', 'The championship parade.'],
      ['', 'A Parade for the Champions', 'Commerce Street.']],
    make(H) {
      const s = H.s;
      return {
        W: 2200, hc: 1.6, len: 34, lv: 13.8, frames: 18, haze: 0.2, start: { x: 900, y: -20, z: 1, f: 0.05 }, cy: [-260, 150], amb: 'crowd', ambLv: 0.9, weather: 'confetti', confettiAt: 0,
        set: [['sky', { c: SKY.day, g: '#9a968c' }], ['facades', { x0: 0, d: 30, list: [[18, 24, '#b8a58a'], [14, 30, '#7a8a9a'], [20, 20, '#c9b79a'], [18, 26, '#8a5a4a'], [22, 22, '#9aa0a8'], [16, 28, '#8a7a6a']] }],
          ['ground', { d0: 0.5, d1: 1e4, c: '#7a7d82' }], ['lamps', { x0: 300, x1: 1900, d: 14, n: 4 }]],
        cast: [
          H.a('bus', 'bus', { c: ['#2a5a8a', '#f0ece2'], p: [[0, -800, 18], [34 + s, 2200, 18]], a: [[0, 'stand']], f: [[0, 'r']] }),
          H.a('abara', 'person', { c: ['#2a5a8a', '#f0ece2', '#191919', '#55331f'], prop: 'trophy', h: 1.9, p: [[0, -800, 18, 3.2], [34 + s, 2200, 18, 3.2]], a: [[0, 'wave'], [22 + s, 'cheer'], [24 + s, 'wave']], f: [[0, 'c']], part: 'bus' }),
          H.a('mate', 'person', { c: ['#2a5a8a', '#f0ece2', '#191919', '#c98d62'], h: 1.8, p: [[0, -900, 18.3, 3.2], [34 + s, 2100, 18.3, 3.2]], a: [[0, 'cheer']], f: [[0, 'c']], part: 'bus' }),
          H.a('fan', 'person', { c: ['#2a5a8a', '#2a3140', '#191919', '#e5b48e'], prop: 'sign', p: [[0, 1450, 13.8, 3.2]], a: [[0, 'hold'], [10 + s, 'cheer'], [13 + s, 'hold']], f: [[0, 'c']] }),
          ...H.crowd({ id: 'cr', x0: 0, x1: 2200, d0: 10, d1: 13, n: 30, face: 'a', cheer: [[20 + s, 30]], props: ['flag', 0.3] }),
          VANCE(H, { bl: 0, p: [[0, 900, 9.4]], a: [[0, 'shoot']], f: [[0, 'a']] }),
          DOT(H, { prop: 'flag', p: [[0, -760, 17.8, 3.2], [34 + s, 2240, 17.8, 3.2]], a: [[0, 'stand'], [19 + s, 'wave'], [21 + s, 'stand']], f: [[0, 'c']], part: 'bus' })
        ],
        moments: [
          { id: 'lift', t: 22.8 + s, w: 0.9, cue: 19 + s, who: ['abara'], tip: 'The bus is turning onto Commerce', snd: 'cheer', loud: 1.2 },
          { id: 'fan', t: 11.4 + s, w: 1.6, cue: 9.6 + s, who: ['fan'], tip: 'Somebody is up the lamppost' },
          { id: 'roof', t: 20 + s, w: 2, who: ['dot'] }],
        want: { m: 'lift', in: ['abara'], face: ['abara'], min: 0.25, txt: 'The captain lifting the trophy on the bus roof, face to you.' },
        scoop: { m: 'fan', in: ['fan'] },
        clue: { who: 'dot', m: 'roof', note: 'On the bus roof behind the captain, waving a flag with the team: the mustard coat. Nobody asks who she is. Nobody ever does.' }
      };
    }
  });

  ev({ id: 'bridge', part: 5, title: 'The Bridge That Stuck', place: 'Kell River drawbridge',
    brief: 'The governor opens the restored drawbridge. Get the leaves rising with the governor at the rail, waving.',
    say: { front: 'Halfway up and stuck. The governor waving anyway. It’s perfect.', inside: 'Inside. A bridge doing a bridge thing.', spike: 'It’s two hundred feet long. It was right there.', scoop: 'The sailboat’s mast and the bridge stuck over it. The country will laugh. Front.' },
    heads: [
      ['scoop in:sail', 'Waiting on the Kell', 'The sloop Persistence waits under the stuck Kell River bridge.'],
      ['m:stuck in:bridge in:gov', 'Halfway There', 'Gov. Ann Mercer waves as the restored Kell River bridge sticks halfway open.'],
      ['in:bridge', 'Kell Bridge Reopens', 'The Kell River drawbridge.'],
      ['', 'Drawbridge Ceremony', 'The Kell River.']],
    make(H) {
      const s = H.s;
      return {
        W: 2000, hc: 1.8, len: 32, lv: 13.4, frames: 18, haze: 0.3, hazeC: '#cfd6dc', start: { x: 900, y: -40, z: 1, f: 0.02 }, cy: [-260, 140], amb: 'wind',
        set: [['sky', { c: SKY.warm, g: '#6a8a9a' }], ['skyline', { x0: -100, x1: 2100, h: 90, c: '#8a9aaa', s: 71 }], ['water', { d0: 0.5, d1: 1e4, c: '#4a6a7a', c2: '#6a8a9a' }],
          ['pier', { x0: -100, x1: 500, d0: 6, d1: 20, w: 20, c: '#8a8070' }]],
        cast: [
          H.a('bridge', 'bridge', { c: ['#3f6f5a'], p: [[0, 1050, 90]], a: [[0, 'stand'], [16 + s, 'raise'], [20.5 + s, 'stuck']] }),
          H.a('gov', 'person', { c: ['#2a5a8a', '#2a5a8a', '#dcc27c', '#f3cfb0'], dress: '#2a5a8a', hs: 3, p: [[0, 380, 16, 0.6]], a: [[0, 'speak'], [15.6 + s, 'point'], [20.8 + s, 'wave'], [23 + s, 'speak']], f: [[0, 'c'], [16 + s, 'r'], [20.6 + s, 'c']] }),
          H.a('sail', 'boat', { c: ['#f0ece2', '#c4352a'], w: 8, p: [[0, 1300, 70], [9 + s, 1300, 70], [13 + s, 1100, 72], [20 + s, 1060, 75]], a: [[0, 'stand']], f: [[0, 'l']] }),
          ...H.crowd({ id: 'cr', x0: 100, x1: 480, d0: 13, d1: 19, n: 9, face: 'r', cheer: [[16 + s, 19]] }),
          VANCE(H, { bl: 0, p: [[0, 250, 9, 0.6]], a: [[0, 'shoot']], f: [[0, 'r']] }),
          H.a('booth', 'sign', { c: ['#3f6f5a'], text: 'OPERATOR', p: [[0, 1280, 80, 3]], a: [[0, 'stand']] }),
          DOT(H, { prop: null, p: [[0, 1250, 80, 3]], a: [[0, 'stand'], [20 + s, 'tug'], [21.4 + s, 'look']], f: [[0, 'c']] })
        ],
        moments: [
          { id: 'stuck', t: 21.2 + s, w: 1.0, cue: 15.6 + s, who: ['bridge', 'gov'], tip: 'The governor gives the signal', snd: 'horn', loud: 0.6 },
          { id: 'mast', t: 19 + s, w: 1.6, cue: 13 + s, who: ['sail'], tip: 'A sailboat is waiting for the bridge' },
          { id: 'lever', t: 20.6 + s, w: 1.2, who: ['dot'] }],
        want: { m: 'stuck', in: ['bridge', 'gov'], face: ['gov'], txt: 'The leaves rising, the governor waving.' },
        scoop: { m: 'mast', in: ['sail', 'bridge'] },
        clue: { who: 'dot', m: 'lever', note: 'In the operator’s window, a mustard coat, pulling a lever back. The bridge stops halfway. The governor laughs. It makes a better picture.' }
      };
    }
  });

  ev({ id: 'eclipse', part: 5, title: 'Totality', place: 'Harlan, on the eclipse line',
    brief: 'A total eclipse over a small town. Get the people on the church lawn looking up at the corona. The light falls off a cliff at totality: be ready to change everything.',
    say: { front: 'The sun gone and a town looking up. One frame. I’ll remember this.', inside: 'Inside. Dark, and a little sad.', spike: 'Midnight at noon, and the picture is midnight too.', scoop: 'The dog howling at the black sun. Front.' },
    heads: [
      ['scoop in:hound', 'One Voice in the Dark', 'A hound sings to the eclipse in Harlan.'],
      ['m:total in:watch1 in:watch2', 'Two Minutes Without the Sun', 'Harlan looks up at the total eclipse from the lawn of First Methodist.'],
      ['in:watch1', 'The Eclipse Over Harlan', 'Harlan, at totality.'],
      ['', 'The Moon Crosses Harlan', 'Harlan, at midday.']],
    make(H) {
      const s = H.s;
      return {
        W: 1800, hc: 1.6, len: 34, lv: 14.4, lvT: [[0, 14.4], [18 + s, 13], [19.6 + s, 5.4], [23.4 + s, 5.4], [25 + s, 13], [34, 14.4]], nightT: [[0, 0], [18 + s, 0.12], [19.6 + s, 0.62], [23.4 + s, 0.62], [25 + s, 0.12], [34, 0]], nightC: '#0c1030', frames: 18, haze: 0.2, night: 0, start: { x: 900, y: -100, z: 1, f: 0.06 }, cy: [-320, 140], amb: 'wind',
        set: [['sky', { c: ['#1a2442', '#24304e', '#4a5a7a', '#8a7a6a'], g: '#5a6a4a' }], ['corona', { x: 1000, y: -330, r: 26, t0: 19.6 + s, t1: 23.4 + s }],
          ['house', { x: 600, d: 40, w: 12, h: 8, c: '#f0ece2', roof: '#5a4038', r: 6 }], ['columns', { x: 600, d: 40.1, w: 2, h: 16, h0: 8, c: '#f0ece2' }],
          ['trees', { x0: 900, x1: 1800, d: 50, n: 8, h: 11, c: '#3a5a3a', s: 73 }], ['ground', { d0: 0.5, d1: 1e4, c: '#5a7a4a' }]],
        cast: [
          H.a('watch1', 'person', { c: ['#c4352a', '#2a3140', '#7b4a24', '#e5b48e'], p: [[0, 860, 15]], a: [[0, 'stand'], [19.4 + s, 'look'], [20.6 + s, 'point'], [22 + s, 'look']], f: [[0, 'r'], [19.4 + s, 'c']] }),
          H.a('watch2', 'kid', { c: ['#e9b33a', '#2f6db5', '#2a1c13', '#7a4a2e'], h: 1.2, p: [[0, 920, 15.2]], a: [[0, 'stand'], [19.6 + s, 'look'], [21 + s, 'cheer'], [22.4 + s, 'look']], f: [[0, 'l'], [19.4 + s, 'c']] }),
          H.a('hound', 'dog', { c: ['#8a5a3a', '#f2ede2'], p: [[0, 1200, 12]], a: [[0, 'sit']], f: [[0, 'l']] }),
          ...H.crowd({ id: 'cr', x0: 300, x1: 1600, d0: 18, d1: 26, n: 16, face: 'c', act: 'look', gap: [820, 960] }),
          VANCE(H, { bl: 1, p: [[0, 1600, 5], [17 + s, 1600, 5], [19 + s, 900, 5], [19.4 + s, 860, 5], [21 + s, 300, 5]], a: [[0, 'stand'], [17 + s, 'walk'], [19 + s, 'shoot'], [19.4 + s, 'walk']], f: [[0, 'l'], [19 + s, 'a'], [19.4 + s, 'l']] }),
          DOT(H, { prop: 'umbrella', p: [[0, 1060, 22]], a: [[0, 'stand'], [21 + s, 'wave'], [22.6 + s, 'stand']], f: [[0, 'c']] })
        ],
        moments: [
          { id: 'total', t: 21.4 + s, w: 1.2, cue: 18 + s, who: ['watch1', 'watch2'], tip: 'The last of the sun is going', snd: 'ooh', loud: 0.6 },
          { id: 'howl', t: 22.2 + s, w: 1.0, cue: 20.4 + s, who: ['hound'], tip: 'A dog lifts its head' },
          { id: 'turn', t: 21.8 + s, w: 1.4, who: ['dot'] }],
        want: { m: 'total', in: ['watch1', 'watch2'], face: ['watch1', 'watch2'], txt: 'The people on the lawn looking up at the corona.' },
        scoop: { m: 'howl', in: ['hound'] },
        clue: { who: 'dot', m: 'turn', note: 'In the dark at noon, everyone looks up except one woman in a mustard coat, who looks at me and lifts her umbrella like a hat.' }
      };
    }
  });

  ev({ id: 'summit', part: 5, title: 'The Lakehouse Summit', place: 'Lake Ondessa',
    brief: 'Two heads of state shake hands on a dock for the cameras. Get the handshake with both faces. Security hates flash; quiet, steady, wait for it.',
    say: { front: 'Two faces, one handshake, nobody blinking. Hard. Front.', inside: 'Inside. Handshakes are handshakes.', spike: 'You flashed two heads of state. I got a call from two countries.', scoop: 'The retriever off the end of the dock. Diplomacy. Front.' },
    heads: [
      ['scoop in:retriever', 'Off the Dock', 'Juniper, the host’s retriever, does not wait for the communique.'],
      ['m:shake face:pres1 face:pres2 !flash', 'Hands Across the Lake', 'The two leaders shake hands on the dock at Lake Ondessa.'],
      ['flash', 'The Flash at Ondessa', 'Security moves in on the dock at Lake Ondessa.'],
      ['in:pres1 in:pres2', 'Summit at Lake Ondessa', 'The two leaders on the dock.'],
      ['', 'Lakehouse Summit Opens', 'Lake Ondessa.']],
    make(H) {
      const s = H.s;
      return {
        W: 1700, hc: 1.6, len: 32, lv: 13.2, frames: 18, haze: 0.25, quiet: 1, start: { x: 800, y: 10, z: 1, f: 0.05 }, cy: [-160, 140], amb: 'sea', ambLv: 0.2,
        set: [['sky', { c: SKY.warm, g: '#5a7a6a' }], ['mountains', { y: 10, a: 80, c: '#5a6a7a', s: 8 }], ['trees', { x0: 0, x1: 1700, d: 120, n: 20, h: 14, c: '#3a5a4a', s: 79, pine: 1 }],
          ['water', { d0: 0.5, d1: 1e4, c: '#3a6a7a', c2: '#5a8a9a' }], ['house', { x: 400, d: 60, w: 16, h: 7, c: '#8a5a3a', roof: '#3a2a24' }], ['pier', { x0: 700, x1: 1000, d0: 6, d1: 26, w: 30, c: '#8a6a48' }]],
        cast: [
          H.a('pres1', 'person', { c: ['#25303a', '#25303a', '#8e8a86', '#f3cfb0'], h: 1.8, shy: 1, p: [[0, 700, 22, 0.6], [16 + s, 700, 22, 0.6], [18.6 + s, 820, 21, 0.6]], a: [[0, 'stand'], [16 + s, 'walk'], [18.6 + s, 'reach'], [21 + s, 'wave']], f: [[0, 'r'], [18.6 + s, 'c']] }),
          H.a('pres2', 'person', { c: ['#5a2a3a', '#25303a', '#191919', '#7a4a2e'], dress: '#5a2a3a', hs: 3, h: 1.7, shy: 1, p: [[0, 1000, 22, 0.6], [16 + s, 1000, 22, 0.6], [18.6 + s, 880, 21, 0.6]], a: [[0, 'stand'], [16 + s, 'walk'], [18.6 + s, 'reach'], [21 + s, 'wave']], f: [[0, 'l'], [18.6 + s, 'c']] }),
          H.a('retriever', 'dog', { c: ['#d8a050', '#f2ede2'], p: [[0, 900, 25, 0.6], [24 + s, 900, 25, 0.6], [25.4 + s, 930, 28, 0.6, 1.2], [26 + s, 940, 29, -0.2]], a: [[0, 'sit'], [24 + s, 'run'], [24.8 + s, 'jump'], [26 + s, 'sit']], f: [[0, 'a']] }),
          H.a('usher', 'person', { c: ['#25303a', '#25303a', '#191919', '#e5b48e'], usher: 1, glasses: 1, p: [[0, 1150, 10, 0.6]], a: [[0, 'stand']], f: [[0, 'l']] }),
          ...H.crowd({ id: 'pr', x0: 200, x1: 1500, d0: 7, d1: 8, n: 8, face: 'a', props: ['camera', 0.7], extra: { act: 'shoot' }, gap: [760, 940] }),
          VANCE(H, { bl: 0, p: [[0, 1050, 7.6]], a: [[0, 'shoot']], f: [[0, 'a']] }),
          H.a('dotboat', 'boat', { c: ['#d9a21b', '#3a3430'], w: 4, p: [[0, 1200, 45]], a: [[0, 'stand']], f: [[0, 'l']], part: 'dot' }),
          DOT(H, { prop: null, p: [[0, 1200, 44.9, 0.5]], a: [[0, 'sit'], [23 + s, 'wave'], [24.4 + s, 'sit']], f: [[0, 'l'], [23 + s, 'c']], part: 'dotboat' })
        ],
        moments: [
          { id: 'shake', t: 19.4 + s, w: 0.9, cue: 16 + s, who: ['pres1', 'pres2'], tip: 'They walk toward each other' },
          { id: 'jump', t: 25.2 + s, w: 0.6, cue: 24 + s, who: ['retriever'], tip: 'The dog has seen something', csnd: 'splash' },
          { id: 'call', t: 23.6 + s, w: 1.4, who: ['dot'] }],
        want: { m: 'shake', in: ['pres1', 'pres2'], face: ['pres1', 'pres2'], min: 0.25, txt: 'The handshake with both faces.' },
        scoop: { m: 'jump', in: ['retriever'] },
        clue: { who: 'dot', m: 'call', note: 'Out on the lake in a yellow rowboat, past the security line, a mustard coat whistles. The retriever goes off the dock like a shot.' }
      };
    }
  });

  ev({ id: 'splash', part: 5, title: 'Splashdown', place: 'Aboard the USS Corrigan, Pacific',
    brief: 'The crew of Halcyon comes home. Get the capsule under its chutes, the moment it hits the water.',
    say: { front: 'Chutes, capsule, spray. The whole voyage in one frame. Front, every edition.', inside: 'Inside. We’ll run the NASA picture on the front.', spike: 'They fell out of the sky into your viewfinder. Nearly.', scoop: 'The swimmer jumping from the helicopter. That’s courage. Front.' },
    heads: [
      ['scoop in:swimmer', 'Into the Pacific', 'A Navy rescue swimmer drops from the helicopter toward the Halcyon capsule.'],
      ['m:splash in:capsule in:chutes', 'Halcyon Home', 'The Halcyon capsule splashes down in the Pacific.'],
      ['in:capsule', 'Splashdown', 'The Halcyon capsule.'],
      ['', 'Halcyon Crew Returns', 'The Pacific.']],
    make(H) {
      const s = H.s;
      return {
        W: 2000, hc: 12, len: 34, lv: 14.6, frames: 18, haze: 0.35, hazeC: '#cfe0ea', hazeD: 400, start: { x: 1000, y: -40, z: 1, f: 0.0 }, cy: [-300, 220], amb: 'sea',
        set: [['sky', { c: SKY.day, g: '#3a6a8a' }], ['clouds', { n: 6, y: -320, s: 83 }], ['water', { d0: 0.5, d1: 1e4, c: '#2a5a7a', c2: '#4a7a9a' }]],
        cast: [
          H.a('capsule', 'capsule', { p: [[0, 1100, 400, 300], [21.4 + s, 1050, 400, 0.5], [34, 1040, 400, 0.5]], a: [[0, 'stand']] }),
          H.a('chutes', 'chute', { thin: 1, p: [[0, 1100, 400, 320], [21.4 + s, 1050, 400, 20], [23 + s, 1090, 400, 6], [34, 1200, 400, 0]], a: [[0, 'stand']], part: 'capsule' }),
          H.a('spray', 'burst', { c: ['#f6f8fa'], s: 0.25, thin: 1, p: [[0, 1050, 400, 0]], a: [[0, 'stand'], [21.3 + s, 'burst']] }),
          H.a('heli', 'jet', { c: ['#5c6470'], s: 0.4, p: [[0, 700, 160, 30], [34, 760, 160, 30]], a: [[0, 'stand']], f: [[0, 'r']] }),
          H.a('swimmer', 'person', { c: ['#e8782a', '#25303a', '#191919', '#e5b48e'], hat: 'helmet', hatC: '#f0ece2', p: [[0, 720, 160, 28], [12 + s, 720, 160, 28], [13.4 + s, 725, 160, 0], [16 + s, 760, 160, -1.2]], a: [[0, 'stand'], [12 + s, 'jump'], [13.4 + s, 'swim']], f: [[0, 'c']], on: [12 + s, 40] }),
          ...H.crowd({ id: 'deck', x0: 200, x1: 1800, d0: 14, d1: 18, n: 10, face: 'a', hats: 0.8, extra: { hat: 'cap', hatC: '#2a3140' }, cheer: [[21.4 + s, 26]] }),
          VANCE(H, { bl: 0, p: [[0, 400, 12]], a: [[0, 'shoot']], f: [[0, 'r']] }),
          DOT(H, { prop: null, hat: 'cap', hatC: '#2a3140', p: [[0, 1650, 15]], a: [[0, 'stand'], [18 + s, 'point'], [19.6 + s, 'stand']], f: [[0, 'c']] })
        ],
        moments: [
          { id: 'splash', t: 21.5 + s, w: 0.6, cue: 17 + s, who: ['capsule', 'chutes'], tip: 'Chutes in the sky, off the bow', snd: 'splash', loud: 0.8 },
          { id: 'jump', t: 12.8 + s, w: 0.6, cue: 11 + s, who: ['swimmer'], tip: 'The helicopter door is open' },
          { id: 'point', t: 18.8 + s, w: 1.4, who: ['dot'] }],
        want: { m: 'splash', in: ['capsule', 'chutes'], txt: 'The capsule under its chutes as it hits the water.' },
        scoop: { m: 'jump', in: ['swimmer'] },
        clue: { who: 'dot', m: 'point', note: 'On the deck of a Navy ship in the middle of the Pacific, in a borrowed sailor’s cap, pointing out the chutes before the radar does: the mustard coat.' }
      };
    }
  });

  ev({ id: 'hearing', part: 5, title: 'The Hearing', place: 'State Fire Marshal’s hearing, Brightwater',
    brief: 'Vance Lutterby’s pictures put a woman at two fires. Today she answers for them. Her name is Dorothea Kessling. Get her face when she answers. No flash in a hearing room.',
    say: { front: 'You got her. Not the woman in his pictures. Her. Front.', inside: 'Inside. Fair, careful. Good.', spike: 'You flashed a hearing. Don’t make me say it twice.', scoop: 'Lutterby being shown the door. I shouldn’t run it. I’m running it.' },
    heads: [
      ['scoop in:vance in:bailiff', 'The Photographer Leaves', 'Star photographer Vance Lutterby is asked to leave the fire marshal’s hearing.'],
      ['m:answer face:dot in:dot !flash', 'The Woman in the Mustard Coat', 'Dorothea Kessling, 81, founder of the Linwood Ledger, answers questions about the Varga and Tanner Street fires.'],
      ['in:dot', 'Kessling Testifies', 'Dorothea Kessling at the hearing.'],
      ['', 'Fire Hearing Opens', 'The State Fire Marshal’s hearing room.']],
    make(H) {
      const s = H.s;
      return {
        W: 1500, hc: 1.6, len: 32, lv: 9.0, frames: 18, haze: 0.05, quiet: 1, start: { x: 600, y: 10, z: 1, f: 0.1 }, cy: [-140, 130], amb: 'hall', ambLv: 0.1,
        set: [['wall', { d: 15, h: 10, c: '#6a5a4a', win: [5, 1.2, 2.4, 8, 5], wc: '#d0d8d8' }], ['text', { x: 750, d: 14.8, h: 7.4, s: 0.8, text: 'OFFICE OF THE STATE FIRE MARSHAL', c: '#e8d8b0' }],
          ['ground', { d0: 0.5, d1: 15, c: '#5a4030' }], ['rope', { x0: 100, x1: 1400, d: 9 }]],
        cast: [
          H.a('bench', 'table', { c: ['#4a3020'], w: 6, thin: 1, p: [[0, 750, 13.6, 0.4]], a: [[0, 'stand']] }),
          H.a('marshal', 'person', { c: ['#25303a', '#25303a', '#8e8a86', '#e5b48e'], glasses: 1, p: [[0, 750, 14, 0.4]], a: [[0, 'sit'], [15 + s, 'speak'], [18 + s, 'sit']], f: [[0, 'c']] }),
          H.a('witness', 'table', { c: ['#4a3020'], w: 1.2, thin: 1, p: [[0, 1050, 11.6]], a: [[0, 'stand']] }),
          DOT(H, { prop: null, hat: 'beret', p: [[0, 1050, 12]], a: [[0, 'sit'], [18.6 + s, 'stand'], [19.2 + s, 'speak'], [21.6 + s, 'point'], [22.6 + s, 'speak'], [26 + s, 'look'], [27.4 + s, 'sit']], f: [[0, 'l'], [18.6 + s, 'c']] }),
          H.a('gus', 'person', { c: ['#5c6470', '#2a3140', '#8e8a86', '#a56b45'], glasses: 1, beard: '#e8e2d6', p: [[0, 400, 8.2]], a: [[0, 'sit'], [22 + s, 'clap'], [23 + s, 'sit']], f: [[0, 'a']] }),
          ...H.crowd({ id: 'gal', x0: 150, x1: 1400, d0: 7.6, d1: 8.4, n: 9, face: 'a', seat: 1, gap: [[980, 1130]] }),
          VANCE(H, { bl: 0, p: [[0, 1250, 6], [26 + s, 1250, 6], [28 + s, 1450, 6]], a: [[0, 'shoot'], [24.4 + s, 'glare'], [26 + s, 'walk']], f: [[0, 'a'], [24.4 + s, 'c'], [26 + s, 'r']] }),
          H.a('bailiff', 'person', { c: ['#5a6a5a', '#25303a', '#191919', '#7a4a2e'], usher: 1, hat: 'police', hatC: '#25303a', p: [[0, 1400, 9.6], [24 + s, 1400, 9.6], [25.2 + s, 1290, 6.4], [26 + s, 1290, 6.4], [28 + s, 1480, 6.4]], a: [[0, 'stand'], [24 + s, 'walk'], [25.2 + s, 'point'], [26 + s, 'walk']], f: [[0, 'l'], [28 + s, 'r']] })
        ],
        moments: [
          { id: 'answer', t: 21.9 + s, w: 0.9, cue: 18.6 + s, who: ['dot'], tip: 'She stands to answer' },
          { id: 'door', t: 25.6 + s, w: 0.9, cue: 24 + s, who: ['vance', 'bailiff'], tip: 'The bailiff is walking toward the press row' },
          { id: 'look', t: 26.6 + s, w: 1.2, who: ['dot'] }],
        want: { m: 'answer', in: ['dot'], face: ['dot'], min: 0.25, txt: 'Her face when she answers.' },
        scoop: { m: 'door', in: ['vance', 'bailiff'] },
        clue: { who: 'dot', m: 'look', note: 'When it is over she turns and looks straight down my lens, the way she has from the back of fifty pictures. She knew all along.' }
      };
    }
  });

  // =====================================================================================
  // Part 6 — Pressline
  // =====================================================================================
  ev({ id: 'shootout', part: 6, title: 'Penalties', place: 'Continental Cup final, Arena Norte',
    brief: 'On the wire now: your picture goes to four hundred papers in an hour. The Cup final goes to penalties. Get the last kick: keeper, ball, and the striker who took it.',
    say: { front: 'Four hundred papers ran it. That’s the wire. That’s you now.', inside: 'Moved on the wire. Some took it.', spike: 'We sent somebody else’s. Don’t let that happen again.', scoop: 'The two goalkeepers hugging after. Everyone ran it. Everyone.' },
    heads: [
      ['scoop in:keep1 in:keep2', 'Keepers', 'The two goalkeepers embrace after the Continental Cup shootout.'],
      ['m:kick in:keeper in:ball sharp:keeper', 'Saved', 'Goalkeeper Yusuf Demir saves the final penalty of the Continental Cup.'],
      ['m:kick soft', 'The Last Kick', 'The final penalty, Arena Norte.'],
      ['', 'Cup Final Goes to Penalties', 'Arena Norte.']],
    make(H) {
      const s = H.s;
      return {
        W: 2000, hc: 1.6, len: 32, lv: 10.4, frames: 18, haze: 0.15, night: 0.25, start: { x: 900, y: 10, z: 1, f: 0.04 }, cy: [-200, 160], amb: 'crowd', ambLv: 0.8,
        set: [['sky', { c: SKY.night, g: '#2a4a2a' }], ['floodlights', { d: 80, x: [100, 1900], h: 40 }], ['stands', { x0: -100, x1: 2100, d: 42, h: 16, c: '#3a3f46' }],
          ['crowdband', { x0: -90, x1: 2090, d: 42.5, rows: 6, dd: 1.6, c: ['#c4352a', '#f0ece2', '#2a5a8a', '#e9b33a'] }],
          ['ground', { d0: 0.5, d1: 1e4, c: '#3f7a3a', stripes: 14 }], ['lines', { at: [28, 33.5], c: '#eef2e8' }]],
        cast: [
          H.a('goal', 'goalnet', { p: [[0, 1000, 34]], a: [[0, 'stand']] }),
          H.a('keeper', 'person', { c: ['#e9b33a', '#191919', '#191919', '#a56b45'], prop: 'glove', h: 1.92, p: [[0, 1000, 33.4], [20.4 + s, 1000, 33.4], [21.1 + s, 920, 33.3, 0.2, 0.7], [21.8 + s, 890, 33.3]], a: [[0, 'ready'], [20.4 + s, 'dive'], [21.8 + s, 'lie'], [23 + s, 'cheer']], f: [[0, 'c']] }),
          H.a('ball', 'ball', { c: ['#f6f2e8'], p: [[0, 1000, 27, 0.1], [20.3 + s, 1000, 27, 0.1], [20.9 + s, 940, 33.2, 1.4], [21.6 + s, 900, 30, 0, 0.6]], a: [[0, 'stand']] }),
          H.a('striker', 'person', { c: ['#c4352a', '#f0ece2', '#191919', '#e5b48e'], p: [[0, 1040, 23], [18.6 + s, 1040, 23], [20.2 + s, 1010, 26.4]], a: [[0, 'stand'], [18.6 + s, 'run'], [20.1 + s, 'kick'], [20.6 + s, 'stand'], [21.8 + s, 'kneel']], f: [[0, 'a']] }),
          H.a('keep1', 'person', { c: ['#e9b33a', '#191919', '#191919', '#a56b45'], prop: 'glove', p: [[0, 1300, 26], [25 + s, 1300, 26], [27 + s, 1150, 26]], a: [[0, 'stand'], [25 + s, 'walk'], [27 + s, 'hug']], f: [[0, 'l'], [27 + s, 'l']], on: [24 + s, 40] }),
          H.a('keep2', 'person', { c: ['#3f8f5a', '#191919', '#191919', '#e5b48e'], prop: 'glove', p: [[0, 1100, 26]], a: [[0, 'stand'], [27 + s, 'hug']], f: [[0, 'r']] }),
          ...H.crowd({ id: 'tm', x0: 400, x1: 900, d0: 18, d1: 19, n: 10, face: 'c', shirts: ['#c4352a', '#3f8f5a'], extra: { act: 'stand' }, cheer: [[21.2 + s, 26]] }),
          VANCE(H, { bl: 0, p: [[0, 1500, 9]], a: [[0, 'shoot']], f: [[0, 'l']] }),
          DOT(H, { prop: 'flag', p: [[0, 1150, 41, 5]], a: [[0, 'stand'], [18.2 + s, 'wave'], [20 + s, 'stand']], f: [[0, 'c']] })
        ],
        moments: [
          { id: 'kick', t: 20.95 + s, w: 0.4, cue: 18.4 + s, who: ['keeper', 'ball'], tip: 'The last penalty', snd: 'gasp', loud: 1.3 },
          { id: 'hug', t: 27.4 + s, w: 1, cue: 25 + s, who: ['keep1', 'keep2'], tip: 'The other keeper walks over' },
          { id: 'flag', t: 19 + s, w: 1.6, who: ['dot'] }],
        want: { m: 'kick', in: ['keeper', 'ball'], min: 0.3, txt: 'The last kick: keeper and ball.' },
        scoop: { m: 'hug', in: ['keep1', 'keep2'] },
        clue: { who: 'dot', m: 'flag', note: 'Behind the goal, ten thousand miles from Linwood, a mustard coat waves a flag left as the striker runs up. He shoots right. Into the keeper.' }
      };
    }
  });

  ev({ id: 'carnival', part: 6, title: 'Carnival Night', place: 'Porto Lume carnival',
    brief: 'Night, drums, fire. Get the fire-breather’s flame lighting the faces of the crowd around her. Slow shutter, fast film, or the flash: choose.',
    say: { front: 'Fire and faces at night, all sharp. That’s a wire picture.', inside: 'Moved. A few took it.', spike: 'Black with a hot spot. Not tonight.', scoop: 'The drummer boy asleep on his drum in the middle of it all. Everybody took that.' },
    heads: [
      ['scoop in:sleeper', 'Too Much Carnival', 'A young drummer sleeps through the Porto Lume carnival.'],
      ['m:fire in:breather in:flame', 'Fire in Porto Lume', 'A fire-breather lights up the carnival crowd in Porto Lume.'],
      ['in:breather', 'Carnival Night', 'Porto Lume.'],
      ['', 'Porto Lume Carnival', 'Porto Lume, at night.']],
    make(H) {
      const s = H.s;
      return {
        W: 1700, hc: 1.6, len: 32, lv: 7.2, frames: 18, haze: 0.15, night: 0.55, nightC: '#120a1e', start: { x: 800, y: 10, z: 1, f: 0.1 }, cy: [-160, 140], amb: 'crowd', ambLv: 0.8,
        set: [['sky', { c: SKY.night, g: '#2a1a2a' }], ['facades', { x0: 0, d: 20, list: [[10, 10, '#c4352a'], [9, 12, '#e9b33a'], [11, 9, '#3f8f5a'], [10, 11, '#4fa6b8'], [9, 10, '#c25b8c']] }],
          ['bunting', { x0: 0, x1: 1700, d: 16, h: 6 }], ['bunting', { x0: 0, x1: 1700, d: 12, h: 5.4, c: ['#e9b33a', '#c25b8c', '#4fa6b8'] }], ['ground', { d0: 0.5, d1: 20, c: '#4a3a3a' }]],
        cast: [
          H.a('breather', 'person', { c: ['#e9b33a', '#191919', '#191919', '#7a4a2e'], dress: '#c4352a', hs: 3, prop: 'torch', p: [[0, 850, 6.6]], a: [[0, 'dance'], [17 + s, 'hold'], [19.2 + s, 'look'], [20 + s, 'dance']], f: [[0, 'r'], [19 + s, 'c']] }),
          H.a('flame', 'burst', { c: ['#ff9a3a'], s: 0.12, p: [[0, 870, 6.5, 0.6]], a: [[0, 'stand'], [19 + s, 'burst']], thin: 1 }),
          ...H.crowd({ id: 'ring', x0: 640, x1: 1100, d0: 7.6, d1: 9.2, n: 8, face: 'c', cheer: [[19.2 + s, 23]], gap: [800, 940] }),
          H.a('sleeper', 'kid', { c: ['#f0ece2', '#2a3140', '#191919', '#55331f'], p: [[0, 1350, 7.5]], a: [[0, 'sit'], [10 + s, 'lie']], f: [[0, 'c']] }),
          H.a('drum', 'stool', { c: ['#c4352a'], p: [[0, 1380, 7.4]], a: [[0, 'stand']] }),
          ...H.crowd({ id: 'dr', x0: 200, x1: 600, d0: 9, d1: 12, n: 6, face: 'c', props: ['drum', 0.8], extra: { act: 'drum' } }),
          VANCE(H, { bl: 0, p: [[0, 1500, 10]], a: [[0, 'shoot']], f: [[0, 'l']] }),
          DOT(H, { prop: 'lantern', p: [[0, 1190, 12.6]], a: [[0, 'stand'], [17.6 + s, 'reach'], [18.8 + s, 'stand']], f: [[0, 'l']] })
        ],
        moments: [
          { id: 'fire', t: 19.5 + s, w: 0.7, cue: 17 + s, who: ['breather', 'flame'], tip: 'She lifts the torch', snd: 'whistle', loud: 0.8 },
          { id: 'nap', t: 12 + s, w: 3, cue: 10 + s, who: ['sleeper'], tip: 'A drummer has stopped' },
          { id: 'light', t: 18.2 + s, w: 1.4, who: ['dot'] }],
        want: { m: 'fire', in: ['breather', 'flame'], face: ['breather'], txt: 'The flame lighting the faces around her.' },
        scoop: { m: 'nap', in: ['sleeper'] },
        clue: { who: 'dot', m: 'light', note: 'Before the fire, a lantern held out from the crowd: she lights the torch from it. The mustard coat again, two oceans from home.' }
      };
    }
  });

  ev({ id: 'liner', part: 6, title: 'The Last Voyage', place: 'Port Aldine harbor mouth',
    brief: 'The Meridian Star leaves for the breakers. Get the whole ship passing the breakwater light with her horn going, the tug in front. She is enormous: go wide.',
    say: { front: 'The whole ship, the light, the tug. A goodbye. The wire loved it.', inside: 'Moved. Half a ship is half a picture.', spike: 'A wall of white paint. That was the ship.', scoop: 'The old steward saluting from the breakwater. Everybody cried. Everybody ran it.' },
    heads: [
      ['scoop in:steward', 'One Last Salute', 'Walter Ingham, a steward aboard the Meridian Star for 31 years, salutes her from the breakwater.'],
      ['m:horn in:meridian in:tug', 'The Meridian Star Goes', 'The liner Meridian Star leaves Port Aldine for the last time.'],
      ['in:meridian', 'Last Voyage', 'The Meridian Star.'],
      ['', 'A Liner’s Last Day', 'Port Aldine.']],
    make(H) {
      const s = H.s;
      return {
        W: 2600, hc: 3, len: 34, lv: 13.2, frames: 18, haze: 0.35, hazeC: '#d8dce0', hazeD: 300, start: { x: 1100, y: -20, z: 1, f: 0.0 }, cy: [-260, 140], amb: 'sea',
        set: [['sky', { c: SKY.warm, g: '#6a8a9a' }], ['clouds', { n: 5, y: -300, s: 89 }], ['water', { d0: 0.5, d1: 1e4, c: '#3a6a8a', c2: '#5a8aa8' }],
          ['lighthouse', { x: 1250, d: 260, h: 18, h0: 2 }], ['pier', { x0: 900, x1: 1300, d0: 40, d1: 255, w: 200, c: '#8a8070' }]],
        cast: [
          H.a('meridian', 'liner', { c: ['#f0ece2', '#c4352a'], p: [[0, -900, 330], [34 + s, 2400, 330]], a: [[0, 'stand']], f: [[0, 'r']] }),
          H.a('tug', 'boat', { c: ['#c4352a', '#25303a'], w: 14, p: [[0, -680, 300], [34 + s, 2620, 300]], a: [[0, 'stand']], f: [[0, 'r']] }),
          H.a('steward', 'person', { c: ['#f0ece2', '#25303a', '#e8e2d6', '#e5b48e'], hat: 'police', hatC: '#25303a', p: [[0, 1150, 60, 1]], a: [[0, 'stand'], [12 + s, 'point'], [15 + s, 'stand']], f: [[0, 'a']] }),
          ...H.crowd({ id: 'cr', x0: 980, x1: 1300, d0: 80, d1: 200, n: 10, face: 'a', cheer: [[20 + s, 26, 'wave']] }),
          VANCE(H, { bl: 0, p: [[0, 400, 9]], a: [[0, 'shoot']], f: [[0, 'r']] }),
          DOT(H, { prop: 'umbrella', p: [[0, 1240, 240, 2]], a: [[0, 'stand'], [16 + s, 'wave'], [18 + s, 'stand']], f: [[0, 'c']] })
        ],
        moments: [
          { id: 'horn', t: 19.4 + s, w: 1.4, cue: 15 + s, who: ['meridian', 'tug'], tip: 'The ship is clearing the breakwater', snd: 'horn', loud: 0.6 },
          { id: 'salute', t: 13 + s, w: 1.6, cue: 11.6 + s, who: ['steward'], tip: 'An old man in uniform on the breakwater' },
          { id: 'wave', t: 17 + s, w: 1.6, who: ['dot'] }],
        want: { m: 'horn', in: ['meridian', 'tug'], txt: 'The whole ship passing the light, the tug in front.' },
        scoop: { m: 'salute', in: ['steward'] },
        clue: { who: 'dot', m: 'wave', note: 'At the foot of the breakwater light, the red and white umbrella waving to the bridge of a ship. And the ship answers with its horn.' }
      };
    }
  });

  ev({ id: 'swim', part: 6, title: 'The Night Swim', place: 'Cap Grisane, at dawn',
    brief: 'Mara Lindqvist has swum through the night across the strait. Get her standing up in the surf with the flares behind her. The light comes slowly.',
    say: { front: 'Standing up out of the sea at dawn. You can’t stage that. Front everywhere.', inside: 'Moved. Dark, but true.', spike: 'Gray water. She was in it.', scoop: 'Her mother running into the sea in her clothes. That’s the picture.' },
    heads: [
      ['scoop in:mother', 'Into the Sea', 'Annika Lindqvist runs into the surf to meet her daughter at Cap Grisane.'],
      ['m:stand in:mara', 'Across', 'Mara Lindqvist stands in the surf at Cap Grisane after swimming the strait in 14 hours.'],
      ['in:mara', 'Lindqvist Swims the Strait', 'Cap Grisane.'],
      ['', 'Dawn at Cap Grisane', 'Cap Grisane.']],
    make(H) {
      const s = H.s;
      return {
        W: 1800, hc: 1.6, len: 34, lv: 8.4, lvT: [[0, 8], [34, 10.4]], frames: 18, haze: 0.3, hazeC: '#b8a8b8', night: 0.3, nightC: '#1a1a30', start: { x: 900, y: 10, z: 1, f: 0.03 }, cy: [-160, 140], amb: 'sea',
        set: [['sky', { c: SKY.dawn, g: '#5a6a7a' }], ['water', { d0: 16, d1: 1e4, c: '#4a5a7a', c2: '#6a7a9a' }], ['ground', { d0: 0.5, d1: 16, c: '#c8b898' }]],
        cast: [
          H.a('mara', 'person', { c: ['#c4352a', '#c4352a', '#e8e2d6', '#f3cfb0'], hat: 'helmet', hatC: '#e9b33a', h: 1.72, p: [[0, 900, 40], [16 + s, 900, 26], [19 + s, 905, 18], [21 + s, 905, 16.5]], a: [[0, 'swim'], [18.6 + s, 'wade'], [20.2 + s, 'cheer'], [22 + s, 'kneel']], f: [[0, 'c']] }),
          H.a('flare1', 'flare', { c: ['#ff5a3a'], s: 1.6, p: [[0, 700, 30, 1]], a: [[0, 'stand']] }),
          H.a('flare2', 'flare', { c: ['#ff5a3a'], s: 1.6, p: [[0, 1150, 32, 1]], a: [[0, 'stand']] }),
          H.a('pilot', 'boat', { c: ['#f0ece2', '#2a5a8a'], w: 6, p: [[0, 1000, 60], [20 + s, 1100, 50]], a: [[0, 'stand']], f: [[0, 'c']] }),
          H.a('mother', 'person', { c: ['#2a5a8a', '#4a3a2c', '#e8e2d6', '#f3cfb0'], dress: '#2a5a8a', hs: 3, p: [[0, 1300, 10], [22 + s, 1300, 10], [24 + s, 960, 15.6]], a: [[0, 'stand'], [22 + s, 'run'], [24 + s, 'hug']], f: [[0, 'l'], [24 + s, 'l']] }),
          ...H.crowd({ id: 'cr', x0: 200, x1: 1700, d0: 8, d1: 11, n: 12, face: 'a', cheer: [[20.2 + s, 25]], gap: [[820, 1000], [1260, 1340]] }),
          VANCE(H, { bl: 0, p: [[0, 1500, 7]], a: [[0, 'shoot']], f: [[0, 'l']] }),
          DOT(H, { prop: 'lantern', p: [[0, 620, 14]], a: [[0, 'stand'], [14 + s, 'wave'], [17 + s, 'stand']], f: [[0, 'r']] })
        ],
        moments: [
          { id: 'stand', t: 20.6 + s, w: 0.9, cue: 17 + s, who: ['mara'], tip: 'She is touching bottom', snd: 'cheer', loud: 0.7 },
          { id: 'run', t: 24.2 + s, w: 0.8, cue: 22 + s, who: ['mother', 'mara'], tip: 'Someone is running into the water' },
          { id: 'lamp', t: 15.4 + s, w: 2, who: ['dot'] }],
        want: { m: 'stand', in: ['mara'], min: 0.3, txt: 'Her standing in the surf, flares behind.' },
        scoop: { m: 'run', in: ['mother', 'mara'] },
        clue: { who: 'dot', m: 'lamp', note: 'On the beach before dawn, a lantern swinging to show the swimmer where to land. The mustard coat. Mara swims straight to it.' }
      };
    }
  });

  ev({ id: 'lanterns', part: 6, title: 'A Thousand Lanterns', place: 'Lantern Festival, Haru River',
    brief: 'Get one girl letting go of her lantern, her face lit by it, with the rest rising behind.',
    say: { front: 'One lantern, one face, a thousand behind. The wire wept.', inside: 'Moved. Pretty.', spike: 'Dots of light and nobody under them.', scoop: 'The lantern caught in the old man’s hat. Gentle. Funny. Everywhere.' },
    heads: [
      ['scoop in:oldman', 'A Lantern Rests', 'A lantern settles on a festival-goer’s hat on the Haru River.'],
      ['m:release face:girl in:girl in:lamp', 'Let Go', 'A girl releases her lantern at the festival on the Haru River.'],
      ['in:girl', 'Lantern Festival', 'The Haru River.'],
      ['', 'Lanterns Fill the Sky', 'The Haru River, at night.']],
    make(H) {
      const s = H.s, lamps = [];
      for (let i = 0; i < 16; i++) { const x = 200 + H.r() * 1500, d = 20 + H.r() * 60, t0 = H.r() * 20; lamps.push(H.a('ln' + i, 'lantern', { c: ['#ffb050'], p: [[0, x, d, 2], [t0, x, d, 2], [t0 + 30, x + 60, d, 40]], a: [[0, 'stand']], thin: 1 })); }
      return {
        W: 1800, hc: 1.6, len: 32, lv: 6.6, frames: 18, haze: 0.15, night: 0.6, nightC: '#0a0a1e', start: { x: 900, y: -30, z: 1, f: 0.1 }, cy: [-260, 140], amb: 'night',
        set: [['sky', { c: SKY.night, g: '#1a1a2a' }], ['stars', { n: 50 }], ['water', { d0: 12, d1: 1e4, c: '#141a30', c2: '#202848' }], ['ground', { d0: 0.5, d1: 12, c: '#3a3030' }]],
        cast: [
          ...lamps,
          H.a('girl', 'kid', { c: ['#c25b8c', '#2a3140', '#191919', '#e5b48e'], hs: 3, h: 1.3, p: [[0, 880, 6.2]], a: [[0, 'hold'], [19.4 + s, 'cheer'], [21 + s, 'look']], f: [[0, 'c']] }),
          H.a('lamp', 'lantern', { c: ['#ffc060'], s: 1.2, p: [[0, 880, 6.0, 1.45], [19.4 + s, 880, 6.0, 1.45], [24 + s, 900, 6.5, 8]], a: [[0, 'stand']], thin: 1 }),
          H.a('oldman', 'person', { c: ['#5c6470', '#2a3140', '#e8e2d6', '#e5b48e'], hat: 'brim', hatC: '#6d5136', p: [[0, 1350, 8]], a: [[0, 'look'], [12.6 + s, 'stand']], f: [[0, 'c']] }),
          H.a('hatlamp', 'lantern', { c: ['#ffb050'], p: [[0, 1300, 10, 6], [11 + s, 1330, 8.2, 3], [12.6 + s, 1350, 8, 1.95]], a: [[0, 'stand']], thin: 1 }),
          ...H.crowd({ id: 'cr', x0: 200, x1: 1700, d0: 8, d1: 11, n: 12, face: 'a', props: ['lantern', 0.4], gap: [[780, 980], [1300, 1400]] }),
          VANCE(H, { bl: 0, p: [[0, 400, 7]], a: [[0, 'shoot']], f: [[0, 'r']] }),
          DOT(H, { prop: 'lantern', p: [[0, 1020, 9]], a: [[0, 'stand'], [17 + s, 'reach'], [18.4 + s, 'stand']], f: [[0, 'l']] })
        ],
        moments: [
          { id: 'release', t: 19.8 + s, w: 0.9, cue: 17 + s, who: ['girl', 'lamp'], tip: 'She is ready to let go', snd: 'ooh', loud: 0.5 },
          { id: 'hat', t: 12.8 + s, w: 1.2, cue: 11 + s, who: ['oldman'], tip: 'A lantern is coming down' },
          { id: 'light', t: 17.6 + s, w: 1.4, who: ['dot'] }],
        want: { m: 'release', in: ['girl', 'lamp'], face: ['girl'], txt: 'The girl letting go, her face lit by it.' },
        scoop: { m: 'hat', in: ['oldman', 'hatlamp'] },
        clue: { who: 'dot', m: 'light', note: 'The lantern the girl lets go was lit by the woman beside her: a mustard coat, a match, a nod. Then she steps out of my frame.' }
      };
    }
  });

  ev({ id: 'airshow', part: 6, title: 'The Air Show', place: 'Rensel Field air show',
    brief: 'Four jets, crossing at three hundred miles an hour over the crowd. Get the cross: all four, with the smoke. Pan with them, or freeze them.',
    say: { front: 'All four, the smoke, sharp. Do you know how hard that is? Front everywhere.', inside: 'Moved. Three jets.', spike: 'Sky. A lovely sky.', scoop: 'The boy with the toy plane copying them. The wire ran it everywhere.' },
    heads: [
      ['scoop in:boy', 'Wingman', 'A boy flies his own formation at Rensel Field.'],
      ['m:cross in:jet1 in:jet2 sharp:jet1', 'The Cross', 'The Swallows display team crosses over Rensel Field.'],
      ['m:cross soft', 'Speed', 'The Swallows, faster than the shutter.'],
      ['', 'Air Show at Rensel Field', 'Rensel Field.']],
    make(H) {
      const s = H.s, J = (id, x0, x1, z0, z1, t0, t1, f) => H.a(id, 'jet', { c: ['#c4352a'], trail: 1, s: 0.8, p: [[0, x0, 300, z0], [t0, x0, 300, z0], [t1, x1, 300, z1], [t1 + 4, x1 + (x1 - x0), 300, z1]], a: [[0, 'stand']], f: [[0, f]] });
      return {
        W: 2200, hc: 1.6, len: 32, lv: 14.6, frames: 18, haze: 0.25, start: { x: 1100, y: -100, z: 1, f: 0.0 }, cy: [-320, 150], amb: 'wind',
        set: [['sky', { c: SKY.day, g: '#8a9a7a' }], ['clouds', { n: 4, y: -400, s: 97 }], ['ground', { d0: 0.5, d1: 1e4, c: '#8aa06a' }], ['barn', { x: 400, d: 120, w: 30, h: 12, c: '#9aa0a8' }]],
        cast: [
          J('jet1', -600, 1100, 60, 80, 14 + s, 21 + s, 'r'), J('jet2', 2800, 1100, 100, 80, 14 + s, 21 + s, 'l'), J('jet3', -600, 1100, 100, 80, 14 + s, 21 + s, 'r'), J('jet4', 2800, 1100, 60, 80, 14 + s, 21 + s, 'l'),
          H.a('boy', 'kid', { c: ['#2f6db5', '#2a3140', '#2a1c13', '#e5b48e'], prop: 'kite', h: 1.25, p: [[0, 1500, 9], [10 + s, 1500, 9], [13 + s, 1700, 9.4]], a: [[0, 'stand'], [10 + s, 'run'], [13 + s, 'cheer']], f: [[0, 'c'], [10 + s, 'r']] }),
          ...H.crowd({ id: 'cr', x0: 100, x1: 2100, d0: 12, d1: 18, n: 20, face: 'a', cheer: [[21 + s, 25, 'point']], hats: 0.4 }),
          VANCE(H, { bl: 0, p: [[0, 600, 8]], a: [[0, 'shoot']], f: [[0, 'a']] }),
          DOT(H, { prop: 'flag', p: [[0, 400, 110, 0]], a: [[0, 'stand'], [18 + s, 'wave'], [19.4 + s, 'stand']], f: [[0, 'c']] })
        ],
        moments: [
          { id: 'cross', t: 21 + s, w: 0.4, cue: 17 + s, who: ['jet1', 'jet2'], tip: 'Four jets, coming from both sides', snd: 'engine', loud: 1 },
          { id: 'boy', t: 11.5 + s, w: 1.4, cue: 10 + s, who: ['boy'], tip: 'A boy is running with his plane' },
          { id: 'flag', t: 18.6 + s, w: 1.4, who: ['dot'] }],
        want: { m: 'cross', in: ['jet1', 'jet2', 'jet3', 'jet4'], txt: 'The cross: all four, with the smoke.' },
        scoop: { m: 'boy', in: ['boy'] },
        clue: { who: 'dot', m: 'flag', note: 'Out on the runway by the hangars, with the marshals, waving the start flag: the mustard coat. She is everywhere I am. I am everywhere she is.' }
      };
    }
  });

  ev({ id: 'press', part: 6, title: 'The Last Edition', place: 'The Linwood Ledger, press room',
    brief: 'Gus called. The Ledger prints its last edition tonight. Get him holding up the first copy off the press, face to you, ink and all.',
    say: { front: 'You came home for it. Thank you, kid. — Gus', inside: 'It doesn’t matter where it runs. You were here.', spike: 'Shoot it again, kid. Please. For me.', scoop: 'Dot and me by the press. Run it. She’ll be furious. — Gus' },
    heads: [
      ['scoop in:gus in:dot', 'The Ledger’s Last Night', 'Gus Amaro and Dorothea Kessling, who founded the Linwood Ledger in 1968, at its last edition.'],
      ['m:first face:gus in:gus', 'Thirty: The Ledger’s Last Edition', 'Editor Gus Amaro with the first copy of the Linwood Ledger’s final edition.'],
      ['in:gus', 'The Ledger Stops the Press', 'The Linwood Ledger press room.'],
      ['', 'Last Night at the Ledger', 'Main Street, Linwood.']],
    make(H) {
      const s = H.s;
      return {
        W: 1400, hc: 1.6, len: 30, lv: 7.8, frames: 18, haze: 0.08, start: { x: 600, y: 10, z: 1, f: 0.15 }, cy: [-120, 130], amb: 'hall', ambLv: 0.5,
        set: [['wall', { d: 11, h: 7, c: '#6a5a4a', win: [4, 1, 1.6, 4.6, 2.2], wc: '#1a2030' }], ['chandelier', { x: [400, 900], d: 9, h: 4.4 }],
          ['text', { x: 700, d: 10.9, h: 5.8, s: 0.6, text: 'THE LINWOOD LEDGER · EST. 1968', c: '#e8d8b0' }], ['ground', { d0: 0.5, d1: 11, c: '#4a4038' }]],
        cast: [
          H.a('presses', 'press', { p: [[0, 620, 9.4]], a: [[0, 'stand'], [8 + s, 'run']] }),
          H.a('gus', 'person', { c: ['#e8e2d6', '#2a3140', '#e8e2d6', '#a56b45'], vest: '#5c6470', glasses: 1, beard: '#e8e2d6', prop: 'paper', h: 1.76, p: [[0, 860, 8.2], [16 + s, 860, 8.2], [17 + s, 820, 7.8]], a: [[0, 'stand'], [16 + s, 'reach'], [17.6 + s, 'hold'], [20 + s, 'hug'], [22 + s, 'stand']], f: [[0, 'l'], [17.4 + s, 'c']] }),
          ...H.crowd({ id: 'st', x0: 200, x1: 1200, d0: 7, d1: 9.6, n: 7, face: 'c', cheer: [[17.8 + s, 20, 'clap']], gap: [[740, 900]] }),
          H.a('walt', 'person', { c: ['#e9e2d0', '#4a4a4a', '#d8d4cc', '#e5b48e'], vest: '#c4352a', hs: 2, glasses: 1, p: [[0, 1150, 8.6]], a: [[0, 'stand'], [17.8 + s, 'clap']], f: [[0, 'l']] }),
          VANCE(H, { bl: 0, prop: 'camera', p: [[0, 250, 7]], a: [[0, 'stand'], [17.6 + s, 'shoot']], f: [[0, 'r']] }),
          DOT(H, { prop: null, p: [[0, 540, 8.8], [11 + s, 540, 8.8], [12 + s, 560, 8.6]], a: [[0, 'stand'], [11.4 + s, 'tug'], [12.6 + s, 'stand'], [20 + s, 'hug'], [22 + s, 'stand']], f: [[0, 'c'], [11.4 + s, 'r'], [12.6 + s, 'c'], [20 + s, 'r']] })
        ],
        moments: [
          { id: 'first', t: 18.2 + s, w: 0.9, cue: 15.6 + s, who: ['gus'], tip: 'The first copy is coming off', snd: 'applause', loud: 0.6 },
          { id: 'hug', t: 20.6 + s, w: 1.2, cue: 19.6 + s, who: ['gus', 'dot'], tip: 'Gus turns to someone' },
          { id: 'lever', t: 11.8 + s, w: 1.2, who: ['dot'] }],
        want: { m: 'first', in: ['gus'], face: ['gus'], min: 0.3, txt: 'Gus with the first copy, face to you.' },
        scoop: { m: 'hug', in: ['gus', 'dot'] },
        clue: { who: 'dot', m: 'lever', note: 'The one who starts the press for the last run is the one who started it for the first: Dot, in her mustard coat, pulling the big lever with both hands.' }
      };
    }
  });

  ev({ id: 'centennial', part: 6, final: 1, title: 'Linwood at One Hundred', place: 'Linwood Green',
    brief: 'Pressline sends you home for the last one. Linwood turns a hundred: Mayor Junie Pruitt and Walt pull the sheet off the new town clock. Get the clock revealed and both their faces. And Dot will be there. You know she will. Which picture goes out is up to you.',
    say: { front: 'Moved on the wire, and in every paper that ever ran one of yours. — H.S.', inside: 'It went out. It’s a good one.', spike: 'Shoot it again. This one should be right.', scoop: 'That’s the one. You know which one it is.' },
    heads: [
      ['scoop in:biscuit', 'Biscuit Gets There First', 'Biscuit, Linwood’s dog of no fixed address, greets the centennial clock on Linwood Green.'],
      ['clue', 'The Woman Who Made the News', 'Dorothea Kessling, 82, pulls the cord at Linwood’s centennial. For fifty-six years, the pictures in the Ledger were helped along by its founder.'],
      ['m:reveal face:junie face:walt in:clock', 'Linwood, One Hundred', 'Mayor Junie Pruitt and her grandfather Walt unveil the centennial clock on Linwood Green.'],
      ['in:clock', 'A Clock for the Green', 'Linwood’s centennial clock.'],
      ['', 'Linwood Turns One Hundred', 'Linwood Green.']],
    make(H) {
      const s = H.s;
      return {
        W: 1800, hc: 1.6, len: 34, lv: 13.8, lvT: [[0, 13.8], [34, 13]], frames: 18, haze: 0.2, start: { x: 800, y: 0, z: 1, f: 0.06 }, cy: [-200, 160], amb: 'crowd', ambLv: 0.5, weather: 'confetti', confettiAt: 21 + s,
        set: [['sky', { c: SKY.warm, g: '#7a9a6a' }], ['sun', { x: 1600, y: -200, r: 30, c: '#ffe6b0', glow: 1, sky: '#efe2c8' }],
          ['trees', { x0: 0, x1: 1800, d: 50, n: 14, h: 12, c: '#4f7a4a', c2: '#5a8a50', s: 101 }], ['bandstand', { x: 1350, d: 30, w: 9, c: '#f2ede2', roof: '#3f6f5a' }],
          ['facades', { x0: 0, d: 60, list: [[14, 7.5, '#3f6f5a', 'PRUITT HARDWARE', null, '#f2ead8', '#2a2622', '#c4352a'], [7, 8, '#d8cfbd', 'THE LEDGER', null, '#2a2622', '#f2ead8'], [10, 8.5, '#7a8a9a', 'DINER', null, '#c4352a', '#f8f2e4']] }],
          ['bunting', { x0: 500, x1: 1200, d: 17, h: 5 }], ['ground', { d0: 0.5, d1: 1e4, c: '#7fa060' }]],
        cast: [
          H.a('clock', 'sign', { c: ['#2a2622'], text: '100', s: 2.2, p: [[0, 860, 18]], a: [[0, 'stand']] }),
          H.a('sheet', 'roof', { c: ['#f0ece2'], s: 0.4, p: [[0, 860, 17.8, 1.8], [21 + s, 860, 17.8, 1.8], [22.4 + s, 1000, 17.6, -2]], a: [[0, 'stand']], on: [0, 22.4 + s], thin: 1 }),
          H.a('junie', 'person', { c: ['#2f5a8a', '#2f5a8a', '#7b4a24', '#c98d62'], dress: '#2f5a8a', badge: '#e3b23c', hs: 1, h: 1.66, p: [[0, 790, 17.6]], a: [[0, 'speak'], [20.6 + s, 'tug'], [21.4 + s, 'cheer'], [23.4 + s, 'clap']], f: [[0, 'c']] }),
          H.a('walt', 'person', { c: ['#e9e2d0', '#4a4a4a', '#e8e2d6', '#e5b48e'], vest: '#c4352a', hs: 2, glasses: 1, h: 1.66, p: [[0, 930, 17.6]], a: [[0, 'stand'], [20.6 + s, 'tug'], [21.4 + s, 'wave'], [23.4 + s, 'clap']], f: [[0, 'c']] }),
          H.a('gus', 'person', { c: ['#e8e2d6', '#2a3140', '#e8e2d6', '#a56b45'], vest: '#5c6470', glasses: 1, beard: '#e8e2d6', p: [[0, 640, 18.4]], a: [[0, 'stand'], [21.4 + s, 'clap']], f: [[0, 'r']] }),
          H.a('biscuit', 'dog', { c: ['#c98d4a', '#f2ede2'], p: [[0, 1060, 17]], a: [[0, 'sit'], [21.4 + s, 'jump'], [22.4 + s, 'sit']], f: [[0, 'l']] }),
          ...H.crowd({ id: 'cr', x0: 300, x1: 1500, d0: 21, d1: 25, n: 18, face: 'c', cheer: [[21.4 + s, 26]], props: ['flag', 0.3] }),
          ...H.crowd({ id: 'cf', x0: 200, x1: 1600, d0: 8, d1: 9, n: 6, face: 'a', gap: [[700, 1120]] }),
          VANCE(H, { bl: 0, p: [[0, 1450, 10]], a: [[0, 'shoot']], f: [[0, 'l']] }),
          DOT(H, { prop: null, p: [[0, 1110, 18.6], [18 + s, 1110, 18.6], [19.6 + s, 1060, 18.2]], a: [[0, 'stand'], [18 + s, 'walk'], [19.6 + s, 'tug'], [21.4 + s, 'look'], [23 + s, 'clap']], f: [[0, 'c'], [18 + s, 'l'], [21.4 + s, 'c']] })
        ],
        moments: [
          { id: 'reveal', t: 21.9 + s, w: 0.9, cue: 19 + s, who: ['junie', 'walt', 'clock'], tip: 'Junie and Walt take the cord', snd: 'cheer', loud: 1 },
          { id: 'dog', t: 21.8 + s, w: 0.6, cue: 21 + s, who: ['biscuit'], tip: 'Biscuit is here too' },
          { id: 'cord', t: 21.0 + s, w: 1.6, who: ['dot'] }],
        want: { m: 'reveal', in: ['clock', 'junie', 'walt'], face: ['junie', 'walt'], txt: 'The clock revealed, both their faces.' },
        scoop: { m: 'dog', in: ['biscuit', 'clock'] },
        clue: { who: 'dot', m: 'cord', note: 'The cord under the sheet runs past Junie’s hand to a woman in a mustard coat, who pulls it a moment before the mayor does, and turns, and smiles at me.' }
      };
    }
  });

  const X = { parts: PARTS, list: L, SKY };
  if (typeof module === 'object' && module.exports) module.exports = X; else window.__OnCameraEvents = X;
})();
