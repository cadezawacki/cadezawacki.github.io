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
  const L = [];
  const ev = o => L.push(o);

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
          H.a('arliss', 'person', { c: ['#3f6fa0', '#3a4a6a', '#8e8a86', '#e5b48e'], hat: 'cap', hatC: '#3f8f5a', beard: '#9a958c', h: 1.82, p: [[0, 760, 14.2], [12 + s, 760, 14.2], [14 + s, 790, 14.4]], a: [[0, 'stand'], [16 + s, 'look'], [19.6 + s, 'cheer'], [23 + s, 'wave'], [26 + s, 'stand']], f: [[0, 'c'], [16 + s, 'r'], [19.4 + s, 'c']] }),
          H.a('judge', 'person', { c: ['#f0ece2', '#2a3140', '#2a1c13', '#7a4a2e'], prop: 'clip', p: [[0, 1010, 14.6]], a: [[0, 'stand'], [17.5 + s, 'write'], [20 + s, 'point'], [22 + s, 'stand']], f: [[0, 'l']] }),
          H.a('opal', 'person', { c: ['#c25b8c', '#4a3a2c', '#dcc27c', '#f3cfb0'], dress: '#c25b8c', hs: 3, p: [[0, 1230, 13.5]], a: [[0, 'stand'], [19.5 + s, 'clap'], [21 + s, 'stand'], [29.8 + s, 'point'], [31 + s, 'run']], f: [[0, 'l'], [29.6 + s, 'r']] }),
          H.a('pump2', 'pumpkin', { s: 1.0, c: ['#d8a03a'], p: [[0, 1320, 13.8, 0.3], [29.5 + s, 1320, 13.8, 0.3], [31 + s, 1420, 15.5], [34 + s, 1560, 19], [35 + s, 1580, 20]], a: [[0, 'stand']], f: [[0, 'c']] }),
          ...H.crowd({ id: 'cf', x0: 480, x1: 1300, d0: 6.2, d1: 7.4, n: 12, face: 'a', cheer: [[19.7 + s, 23.5]], hats: 0.4 }),
          ...H.crowd({ id: 'cb', x0: 560, x1: 1180, d0: 17.5, d1: 20, n: 10, face: 'c', cheer: [[19.7 + s, 23.5]] }),
          H.walker('w1', 25 + s, 300, 1500, 2.6, 1.1, { c: ['#e9b33a', '#3a3430', '#4b2f1d', '#c98d62'], prop: 'bread' }),
          DOT(H, { p: [[0, 1180, 19], [26 + s, 1180, 19], [28 + s, 1290, 14.3], [30 + s, 1290, 14.3], [33 + s, 1450, 20]], a: [[0, 'stand'], [26 + s, 'walk'], [28 + s, 'reach'], [29.6 + s, 'stand'], [30 + s, 'walk'], [33 + s, 'stand']], f: [[0, 'c'], [26 + s, 'm'], [28 + s, 'r'], [30 + s, 'm'], [33 + s, 'c']] })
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

  const X = { parts: PARTS, list: L, SKY };
  if (typeof module === 'object' && module.exports) module.exports = X; else window.__OnCameraEvents = X;
})();
