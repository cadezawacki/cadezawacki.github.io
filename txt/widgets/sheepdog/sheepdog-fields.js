/* Sheepdog: the fields of the year. Each is one small idea; the robot in sheepdog.test.js wins every one on Relaxed.
 * Meters; x to the right, y down the screen. pen: { x, y, w, h, gate: the open side, at: 0 … 1 along it }.
 * flock: groups { n, x, y, r, mark: [1, 2, 3], lambs, twins, kind, all, stray, stress, group }. via: where the flock should pass.
 * key: what the story (sheepdog-story.js) hangs its scenes on. */
(function () {
  'use strict';
  const parts = [
    { name: 'Kennel Nine', month: 'February', season: 'winter' },
    { name: 'Lambing', month: 'March · April', season: 'spring' },
    { name: 'Hedge Country', month: 'May', season: 'spring' },
    { name: 'Shearing', month: 'June', season: 'summer' },
    { name: 'The Hill', month: 'July · August', season: 'summer' },
    { name: 'Fog and Sales', month: 'September · October', season: 'autumn' },
    { name: 'Snow', month: 'November · December', season: 'winter' }
  ];
  const list = [];
  let part = 0, no = 0;
  const P = n => { part = n; no = 0; };
  const add = d => { d.part = part; d.season = d.season || parts[part - 1].season; if (!d.course && !d.finale) d.no = ++no; d.id = String(list.length + 1).padStart(2, '0'); list.push(d); return d; };
  // a trial course: gates across the way from one to the next, width w
  function course(start, centers, w, o) {
    let p = start;
    const gates = centers.map(c => { const dx = c[0] - p[0], dy = c[1] - p[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l; p = c; return [c[0] - nx * w / 2, c[1] - ny * w / 2, c[0] + nx * w / 2, c[1] + ny * w / 2, c[2] || '']; });
    return Object.assign({ gates }, o);
  }

  // ======================================================================== February: a dog from the city
  P(1);
  add({ key: 'yard', name: 'The Yard Paddock', w: 36, h: 50, pen: { x: 24, y: 4, w: 9, h: 7, gate: 'w' }, flock: [{ n: 5, x: 13, y: 30, r: 3 }], dog: [18, 46], par: 55, trees: [[6, 8, 2.2]],
    coach: [['move', 'Drag anywhere. The dog runs to your finger.'], ['near', 'Walk up slowly behind the sheep.'], ['in', 'Ease them through the open gate.']] });
  add({ key: 'slow', name: 'Slow Is Fast', w: 40, h: 60, pen: { x: 4, y: 5, w: 10, h: 8, gate: 's' }, flock: [{ n: 8, x: 27, y: 38, r: 4 }], dog: [20, 56], par: 70, trees: [[33, 12, 2.5], [8, 40, 2]],
    coach: [['in', 'Close and slow keeps them together. Rush and they scatter.']] });
  add({ key: 'lie', name: 'Lie Down', w: 40, h: 56, pen: { x: 27, y: 5, w: 10, h: 8, gate: 's' }, flock: [{ n: 9, x: 18, y: 30, r: 4, stress: 0.8 }], dog: [20, 44], par: 80, frost: true, rocks: [[6, 14, 1.4]],
    coach: [['lie', 'They are upset. Tap Lie down and let them settle.'], ['in', 'Calmer now. Walk them in.']] });
  add({ key: 'painted', name: 'The Painted Three', w: 44, h: 64, pen: { x: 30, y: 52, w: 10, h: 8, gate: 'n' }, flock: [{ n: 12, x: 20, y: 22, r: 5, mark: [1, 2, 3] }], dog: [8, 58], need: 'marked', par: 95, trees: [[36, 20, 2.4]],
    coach: [['in', 'Only the three painted ones have to go in.']] });
  add({ key: 'long', name: 'The Long Field', w: 30, h: 110, pen: { x: 18, y: 98, w: 9, h: 8, gate: 'n' }, flock: [{ n: 10, x: 15, y: 16, r: 4 }], dog: [8, 104], par: 130, trees: [[6, 42, 2], [24, 64, 2.2], [7, 82, 1.8]],
    coach: [['near', 'Swing out wide to get behind them.']] });
  add({ key: 'frost', name: 'Frost Morning', w: 46, h: 60, frost: true, pen: { x: 18, y: 50, w: 10, h: 7, gate: 'n' }, flock: [{ n: 8, x: 11, y: 18, r: 3 }, { n: 8, x: 35, y: 22, r: 3 }], dog: [23, 40], par: 115, rocks: [[23, 10, 1.6]],
    coach: [['in', 'Bring both bunches together, then walk them in.']] });
  add({ key: 'wallgap', name: 'The Wall Gap', w: 44, h: 76, walls: [[0, 38, 18, 38], [25, 38, 44, 38]], via: [[21.5, 45], [21.5, 31]], pen: { x: 4, y: 6, w: 10, h: 8, gate: 'e' }, flock: [{ n: 12, x: 30, y: 58, r: 5 }], dog: [22, 72], par: 110, trees: [[38, 14, 2.2]] });
  add({ key: 'sleepy', name: 'Sleepy Ewes', w: 40, h: 58, sleepy: true, barks: 3, pen: { x: 15, y: 47, w: 10, h: 7, gate: 'n' }, flock: [{ n: 10, x: 20, y: 17, r: 4 }], dog: [20, 52], par: 110, trees: [[8, 30, 2], [33, 28, 2.4]],
    coach: [['bark', 'Sleepy ewes ignore a quiet dog. A bark gets them up.']] });
  add({ key: 'corners', name: 'Two Corners', w: 50, h: 70, pen: { x: 20, y: 30, w: 10, h: 8, gate: 'w' }, flock: [{ n: 7, x: 8, y: 9, r: 3 }, { n: 7, x: 42, y: 62, r: 3 }], dog: [25, 64], par: 140, trees: [[40, 12, 2.6], [10, 56, 2]] });
  add({ key: 'kennel', name: 'Kennel Nine', w: 46, h: 66, pen: { x: 18, y: 4, w: 10, h: 8, gate: 's' }, flock: [{ n: 11, x: 23, y: 40, r: 5, mark: [1, 2, 3] }], dog: [23, 62], need: 'marked', order: true, par: 150, trees: [[6, 22, 2.2], [40, 30, 2]],
    coach: [['next', 'Mags lets them in by number. One first.']] });

  // ======================================================================== March, April: lambs, mud, water
  P(2);
  add({ key: 'lamb', name: 'First Lamb', w: 40, h: 60, pen: { x: 26, y: 5, w: 10, h: 8, gate: 's' }, flock: [{ n: 5, x: 20, y: 34, r: 3, lambs: 1 }], dog: [14, 56], par: 85, trees: [[8, 14, 2.2]],
    coach: [['in', 'A lamb sticks to its mother. Move her and it follows.']] });
  add({ key: 'mud', name: 'Mud Month', w: 44, h: 64, rain: true, mud: [[15, 32, 4], [30, 26, 3.5], [24, 45, 3]], pen: { x: 4, y: 5, w: 10, h: 8, gate: 's' }, flock: [{ n: 9, x: 32, y: 50, r: 4, lambs: 2 }], dog: [30, 60], par: 110 });
  add({ key: 'twins', name: 'Twins', w: 44, h: 62, pen: { x: 30, y: 50, w: 10, h: 8, gate: 'n' }, flock: [{ n: 8, x: 22, y: 26, r: 4, mark: [1], lambs: 1, twins: 1 }], dog: [10, 56], need: 'marked', par: 100, trees: [[38, 14, 2]],
    coach: [['in', 'Number one has twins. All three go in.']] });
  add({ key: 'shed', name: 'The Lambing Shed', w: 50, h: 70, pen: { x: 18, y: 4, w: 14, h: 9, gate: 's', name: 'shed' }, flock: [{ n: 12, x: 25, y: 42, r: 6, lambs: 4, mark: [1, 2, 3] }], dog: [25, 66], need: 'marked', par: 140, mud: [[40, 20, 3]] });
  add({ key: 'lostlamb', name: 'The Lost Lamb', w: 46, h: 70, hedges: [[0, 34, 20, 34], [26, 34, 46, 34]], via: [[23, 42], [23, 27]], pen: { x: 32, y: 5, w: 10, h: 8, gate: 's' }, flock: [{ n: 8, x: 26, y: 52, r: 4, lambs: 1, mark: [1], apart: [10, 16] }], dog: [24, 66], need: 'marked', par: 120,
    coach: [['in', 'The lamb is crying for its mother. Take her to it.']] });
  add({ key: 'water', name: 'Low Water', w: 46, h: 70, stream: { pts: [[0, 36], [16, 34], [30, 38], [46, 35]], w: 3, bridges: [[30, 38]] }, via: [[30, 45], [30, 30]], pen: { x: 4, y: 5, w: 10, h: 8, gate: 'e' }, flock: [{ n: 10, x: 14, y: 54, r: 4, lambs: 2 }], dog: [24, 66], par: 125,
    coach: [['in', 'Sheep won’t cross water. Find them the bridge.']] });
  add({ key: 'plank', name: 'The Plank Bridge', w: 44, h: 72, stream: { pts: [[0, 30], [44, 42]], w: 3.5, bridges: [[22, 36, 1.3]] }, via: [[22, 43], [22, 29]], pen: { x: 30, y: 4, w: 10, h: 8, gate: 's' }, flock: [{ n: 14, x: 30, y: 58, r: 5 }], dog: [10, 66], par: 150, trees: [[8, 50, 2.2]] });
  add({ key: 'f41', name: 'Number Forty-One', w: 50, h: 76, kiln: [42, 10], pen: { x: 4, y: 60, w: 10, h: 8, gate: 'e' }, flock: [{ n: 9, x: 24, y: 48, r: 4 }, { n: 1, x: 32, y: 40, r: 1, stray: true }], dog: [25, 70], par: 140, trees: [[12, 22, 2.4]],
    coach: [['in', 'Forty-one slips off to the old kiln whenever you look away.']] });
  add({ key: 'nursery', name: 'The Nursery Paddock', w: 50, h: 72, mud: [[26, 34, 3]], pen: { x: 20, y: 4, w: 10, h: 8, gate: 's' }, flock: [{ n: 8, x: 15, y: 46, r: 4, lambs: 3, mark: [1, 2] }, { n: 6, x: 36, y: 54, r: 3, lambs: 2, mark: [3] }], need: 'marked', dog: [25, 68], par: 150, trees: [[42, 20, 2.4]],
    coach: [['in', 'The painted ewes and their lambs. The rest can stay.']] });
  add({ key: 'showers', name: 'April Showers', w: 54, h: 80, rain: true, mud: [[16, 60, 4], [38, 22, 3.5]], stream: { pts: [[0, 44], [20, 40], [36, 46], [54, 42]], w: 3, bridges: [[20, 40]] }, via: [[20, 48], [20, 34]], pen: { x: 38, y: 5, w: 11, h: 8, gate: 's' }, flock: [{ n: 12, x: 36, y: 62, r: 5, lambs: 3 }], dog: [30, 74], par: 170, trees: [[8, 20, 2.2]] });
  add({ key: 'trial1', name: 'The Show Trial', w: 60, h: 92, trial: 'show', dog: [30, 85], flock: [{ n: 6, x: 30, y: 14, r: 2.5 }], pen: { x: 46, y: 68, w: 8, h: 7, gate: 'w', gw: 4 },
    course: course([30, 14], [[30, 46, 'Fetch'], [14, 62, 'Drive'], [34, 76, 'Cross']], 7, { lane: 7, rival: 78, time: 300, post: [30, 85] }), par: 200 });

  // ======================================================================== May: hedges, stiles, geese
  P(3);
  add({ key: 'hedges', name: 'Hedge Country', w: 60, h: 90, hedges: [[0, 60, 40, 60], [46, 60, 60, 60], [0, 30, 12, 30], [18, 30, 60, 30]], via: [[43, 66], [43, 54], [15, 36], [15, 24]], pen: { x: 40, y: 4, w: 10, h: 8, gate: 's' }, flock: [{ n: 12, x: 30, y: 76, r: 5 }], dog: [10, 84], par: 175, trees: [[52, 44, 2.4], [6, 46, 2]] });
  add({ key: 'stile', name: 'The Stile', w: 50, h: 70, hedges: [[0, 34, 50, 34]], stiles: [[25, 34]], pen: { x: 4, y: 4, w: 10, h: 8, gate: 'e' }, flock: [{ n: 10, x: 27, y: 18, r: 4 }], dog: [25, 60], par: 95, trees: [[40, 52, 2.4]],
    coach: [['in', 'A stile: the dog can climb it, the sheep can’t.']] });
  add({ key: 'geese', name: 'Geese', w: 50, h: 70, ponds: [[26, 36, 3]], geese: { n: 6, x: 28, y: 40 }, pen: { x: 20, y: 4, w: 10, h: 8, gate: 's' }, flock: [{ n: 10, x: 24, y: 58, r: 4 }], dog: [8, 66], par: 125,
    coach: [['in', 'Geese bite a slow dog. Keep clear, or run past them.']] });
  add({ key: 'goosegreen', name: 'Goose Green', w: 56, h: 76, ponds: [[14, 42, 4]], geese: { n: 7, x: 15, y: 47 }, walls: [[30, 22, 30, 76]], via: [[44, 16], [24, 14]], pen: { x: 4, y: 5, w: 10, h: 8, gate: 'e' }, flock: [{ n: 12, x: 44, y: 60, r: 4 }], dog: [44, 72], par: 150, trees: [[50, 30, 2]] });
  add({ key: 'bridges', name: 'Two Bridges', w: 56, h: 74, stream: { pts: [[0, 40], [28, 38], [56, 41]], w: 3.5, bridges: [[12, 39.4], [44, 39.6]] }, hedges: [[30, 0, 30, 37]], via: [[12, 46], [12, 32]], pen: { x: 4, y: 5, w: 10, h: 8, gate: 's' }, flock: [{ n: 12, x: 42, y: 58, r: 4 }], dog: [42, 70], par: 150, trees: [[48, 16, 2.6]] });
  add({ key: 'drove', name: 'The Drove Road', w: 40, h: 120, hedges: [[14, 20, 14, 100], [26, 20, 26, 100]], via: [[20, 98], [20, 24]], pen: { x: 15, y: 4, w: 10, h: 8, gate: 's' }, flock: [{ n: 14, x: 20, y: 108, r: 4 }], dog: [20, 117], par: 160, trees: [[6, 60, 2.2], [34, 40, 2.4]] });
  add({ key: 'shedding', name: 'Shedding', w: 50, h: 70, only: true, pen: { x: 20, y: 4, w: 10, h: 8, gate: 's' }, flock: [{ n: 12, x: 25, y: 40, r: 5, mark: [1, 2, 3] }], dog: [25, 66], need: 'marked', par: 150, trees: [[8, 50, 2], [44, 24, 2.2]],
    coach: [['in', 'Mags turns away any sheep without paint.']] });
  add({ key: 'bran', name: 'Old Bran', w: 56, h: 76, hedges: [[0, 38, 14, 38], [20, 38, 36, 38], [42, 38, 56, 38]], other: [17, 38.8, 'Bran'], still: true, via: [[39, 44], [39, 31]], pen: { x: 36, y: 4, w: 10, h: 8, gate: 's' }, flock: [{ n: 12, x: 28, y: 60, r: 4 }], dog: [30, 72], par: 140,
    coach: [['in', 'Old Bran holds the left gap. Use the other one.']] });
  add({ key: 'buttercups', name: 'Buttercups', w: 70, h: 90, pen: { x: 30, y: 80, w: 12, h: 8, gate: 'n' }, flock: [{ n: 30, x: 35, y: 36, r: 9 }], dog: [35, 70], par: 175, trees: [[12, 14, 2.6], [58, 20, 2.4], [56, 64, 2]] });
  add({ key: 'mayfair', name: 'May Fair', w: 64, h: 96, hedges: [[0, 64, 28, 64], [34, 64, 64, 64]], stiles: [[50, 64]], stream: { pts: [[0, 32], [30, 30], [64, 34]], w: 3, bridges: [[46, 32]] }, ponds: [[14, 48, 3.2]], geese: { n: 5, x: 16, y: 52 }, via: [[31, 70], [31, 56], [46, 38], [46, 26]], pen: { x: 46, y: 5, w: 11, h: 8, gate: 's' }, flock: [{ n: 16, x: 40, y: 80, r: 5 }], dog: [50, 90], par: 200, trees: [[8, 16, 2.4]] });

  // ======================================================================== June: shearing
  P(4);
  add({ key: 'gather', name: 'Gathering In', w: 80, h: 110, hot: true, pen: { x: 34, y: 96, w: 12, h: 10, gate: 'n' }, flock: [{ n: 9, x: 14, y: 20, r: 4 }, { n: 9, x: 62, y: 28, r: 4 }, { n: 9, x: 40, y: 64, r: 4 }], dog: [40, 90], par: 250, trees: [[30, 40, 3], [66, 70, 2.6], [12, 76, 2.4]] });
  add({ key: 'fills', name: 'The Pen Fills', w: 50, h: 70, pen: { x: 21, y: 4, w: 8, h: 7, gate: 's', gw: 3.8 }, flock: [{ n: 20, x: 25, y: 40, r: 6 }], dog: [25, 66], par: 170,
    coach: [['in', 'A small pen fills slowly. Give them time at the gate.']] });
  add({ key: 'turpin', name: 'Old Turpin', w: 48, h: 68, barks: 2, pen: { x: 4, y: 5, w: 10, h: 8, gate: 's' }, flock: [{ n: 8, x: 26, y: 38, r: 4 }, { n: 1, x: 30, y: 44, r: 1, kind: 'ram' }], dog: [30, 62], par: 140, trees: [[40, 14, 2.4]],
    coach: [['in', 'A ram stares down a dawdling dog. Move firmly, or bark.']] });
  add({ key: 'hot', name: 'Hot Afternoon', w: 56, h: 76, hot: true, trees: [[12, 22, 3.2], [44, 18, 3], [30, 50, 3.4], [10, 58, 2.6]], pen: { x: 40, y: 64, w: 11, h: 8, gate: 'n' }, flock: [{ n: 4, x: 13, y: 26, r: 2 }, { n: 4, x: 45, y: 22, r: 2 }, { n: 4, x: 31, y: 55, r: 2 }], dog: [28, 70], par: 160,
    coach: [['in', 'On a hot day they creep back into the shade.']] });
  add({ key: 'black', name: 'The Black One', w: 48, h: 70, pen: { x: 34, y: 5, w: 10, h: 8, gate: 's' }, flock: [{ n: 9, x: 22, y: 40, r: 4 }, { n: 1, x: 14, y: 50, r: 1, kind: 'black' }], dog: [24, 64], par: 150, trees: [[8, 16, 2.2]],
    coach: [['in', 'The black one comes to a standing dog. Lie down and she wanders off.']] });
  add({ key: 'race', name: 'The Race', w: 50, h: 74, fences: [[16, 44, 22, 21], [34, 44, 28, 21]], via: [[25, 48], [25, 22]], pen: { x: 20, y: 6, w: 10, h: 8, gate: 's' }, flock: [{ n: 14, x: 25, y: 58, r: 5 }], dog: [25, 70], par: 145, trees: [[6, 20, 2], [44, 30, 2.2]] });
  add({ key: 'shorn', name: 'Shorn', w: 50, h: 72, nerve: 1.4, pen: { x: 4, y: 58, w: 10, h: 8, gate: 'e' }, flock: [{ n: 14, x: 30, y: 26, r: 5 }], dog: [40, 64], par: 140, trees: [[40, 40, 2.4]],
    coach: [['in', 'Shorn sheep feel the cold, and everything else. Go gently.']] });
  add({ key: 'shadow', name: 'Ram and Shadow', w: 56, h: 76, barks: 2, pen: { x: 22, y: 4, w: 11, h: 8, gate: 's' }, flock: [{ n: 10, x: 28, y: 44, r: 4 }, { n: 1, x: 34, y: 50, r: 1, kind: 'ram' }, { n: 1, x: 20, y: 50, r: 1, kind: 'black' }], dog: [28, 70], par: 170, trees: [[46, 24, 2.4], [8, 30, 2]] });
  add({ key: 'bet', name: 'The Shearers’ Bet', w: 44, h: 60, pen: { x: 17, y: 4, w: 10, h: 8, gate: 's' }, flock: [{ n: 10, x: 22, y: 34, r: 4 }], dog: [22, 55], par: 60, trees: [[6, 40, 2]] });
  add({ key: 'woolday', name: 'Wool Day', w: 70, h: 100, barks: 2, fences: [[26, 48, 31, 27], [44, 48, 39, 27]], via: [[35, 52], [35, 28]], pen: { x: 30, y: 10, w: 10, h: 9, gate: 's' }, flock: [{ n: 18, x: 22, y: 72, r: 6 }, { n: 16, x: 50, y: 78, r: 6 }, { n: 1, x: 36, y: 80, r: 1, kind: 'ram' }], dog: [35, 94], par: 260, trees: [[8, 30, 2.6], [62, 40, 2.4]] });
  add({ key: 'trial2', name: 'The County Trial', w: 70, h: 100, trial: 'county', dog: [35, 93], flock: [{ n: 7, x: 35, y: 12, r: 2.5 }], pen: { x: 52, y: 40, w: 8, h: 7, gate: 's', gw: 4 },
    course: course([35, 12], [[35, 50, 'Fetch'], [14, 72, 'Drive'], [56, 76, 'Cross'], [56, 56, 'Drive']], 7, { lane: 7, rival: 84, time: 330, post: [35, 93] }), par: 230, trees: [[8, 20, 2.4], [64, 92, 2.2]] });

  // ======================================================================== July, August: the hill
  P(5);
  add({ key: 'hill', name: 'Up the Hill', w: 70, h: 100, rocks: [[20, 30, 1.8], [50, 52, 2.2], [14, 70, 1.4], [58, 20, 1.6]], bracken: [[42, 30, 5], [24, 54, 4]], pen: { x: 30, y: 88, w: 12, h: 9, gate: 'n' }, flock: [{ n: 14, x: 36, y: 16, r: 6 }], dog: [36, 82], par: 200 });
  add({ key: 'bracken', name: 'Bracken', w: 64, h: 90, bracken: [[15, 22, 6], [50, 30, 7], [30, 60, 6]], pen: { x: 4, y: 76, w: 10, h: 8, gate: 'e' }, flock: [{ n: 4, x: 15, y: 22, r: 3 }, { n: 4, x: 50, y: 30, r: 3 }, { n: 4, x: 30, y: 60, r: 3 }], dog: [40, 84], par: 210, rocks: [[34, 12, 1.6]],
    coach: [['in', 'Sheep hide in bracken. Go in close to flush them out.']] });
  add({ key: 'road', name: 'The Road', w: 50, h: 76, road: { pts: [[0, 40], [50, 38]], w: 5, cart: [14, 3.2, 6] }, pen: { x: 20, y: 5, w: 10, h: 8, gate: 's' }, flock: [{ n: 12, x: 26, y: 60, r: 4 }], dog: [10, 70], par: 140, trees: [[42, 56, 2.4]],
    coach: [['in', 'A cart uses the road. Let it pass before you cross.']] });
  add({ key: 'haycart', name: 'Hay Cart', w: 60, h: 90, road: { pts: [[0, 70], [30, 66], [36, 40], [60, 36]], w: 5, cart: [12, 3.4, 4] }, hedges: [[0, 52, 24, 52]], pen: { x: 46, y: 5, w: 10, h: 8, gate: 's' }, flock: [{ n: 14, x: 14, y: 80, r: 4 }], dog: [6, 86], via: [[30, 60], [40, 30]], par: 175, trees: [[50, 70, 2.6]] });
  add({ key: 'wind', name: 'Downwind', w: 56, h: 76, wind: [0.9, 0.15], pen: { x: 4, y: 5, w: 10, h: 8, gate: 's' }, flock: [{ n: 12, x: 34, y: 40, r: 4 }], dog: [10, 68], par: 140, trees: [[46, 60, 2.6]],
    coach: [['in', 'The wind carries your scent. Sheep downwind feel you from far off.']] });
  add({ key: 'kiln41', name: 'Forty-One Again', w: 64, h: 90, kiln: [52, 12], bracken: [[44, 18, 5]], rocks: [[20, 40, 1.6]], pen: { x: 4, y: 74, w: 10, h: 8, gate: 'e' }, flock: [{ n: 12, x: 30, y: 54, r: 5 }, { n: 1, x: 50, y: 18, r: 1, stray: true }], dog: [30, 84], par: 180 });
  add({ key: 'whistles', name: 'Whistles', w: 70, h: 90, walls: [[35, 30, 35, 90]], other: [56, 84, 'Bran'], bot: { other: { group: 'B', to: [52, 18] }, group: 'A' }, pen: { x: 30, y: 4, w: 10, h: 8, gate: 's' }, flock: [{ n: 8, x: 17, y: 62, r: 4, group: 'A' }, { n: 8, x: 53, y: 62, r: 4, group: 'B' }], dog: [17, 84], par: 210,
    coach: [['whistle', 'Whistle Bran: Come by and Away send him around his sheep, Walk up drives them.']] });
  add({ key: 'twoatonce', name: 'Two at Once', w: 76, h: 90, walls: [[38, 26, 38, 90]], other: [60, 84, 'Bran'], bot: { other: { group: 'B', to: [62, 20], pen: 1 }, group: 'A' }, pens: [{ x: 6, y: 5, w: 10, h: 8, gate: 's' }, { x: 58, y: 5, w: 10, h: 8, gate: 's' }], need: [{ who: 'A', pen: 0 }, { who: 'B', pen: 1 }], flock: [{ n: 8, x: 18, y: 60, r: 4, group: 'A' }, { n: 8, x: 58, y: 60, r: 4, group: 'B' }], dog: [18, 84], par: 220 });
  add({ key: 'duchess', name: 'Duchess’s Time', w: 60, h: 80, pen: { x: 44, y: 66, w: 10, h: 8, gate: 'n' }, flock: [{ n: 12, x: 26, y: 24, r: 5 }], dog: [10, 74], par: 95, trees: [[16, 50, 2.4], [48, 30, 2.2]],
    coach: [['in', 'Duchess penned these in a minute and a half. Par is hers.']] });
  add({ key: 'sky', name: 'Sky Field', w: 76, h: 100, wind: [-0.7, 0.4], bracken: [[18, 30, 6], [60, 46, 5]], rocks: [[40, 20, 2], [30, 70, 1.6]], walls: [[38, 40, 38, 100]], other: [60, 92, 'Bran'], bot: { other: { group: 'B', to: [56, 22] }, group: 'A' }, pen: { x: 33, y: 4, w: 10, h: 8, gate: 's' }, flock: [{ n: 9, x: 18, y: 70, r: 4, group: 'A' }, { n: 9, x: 58, y: 70, r: 4, group: 'B' }], dog: [18, 92], par: 240 });

  // ======================================================================== September, October: fog, sales, a wolf
  P(6);
  add({ key: 'fog', name: 'Fog on the Top', w: 60, h: 84, fog: true, pen: { x: 25, y: 4, w: 10, h: 8, gate: 's' }, flock: [{ n: 5, x: 14, y: 40, r: 3 }, { n: 5, x: 46, y: 52, r: 3 }], dog: [30, 76], par: 175, rocks: [[30, 30, 1.8]],
    coach: [['in', 'Fog. Listen for them; the arrows show the painted ones and the pen.']] });
  add({ key: 'bleats', name: 'Bleats in the Fog', w: 66, h: 90, fog: true, pen: { x: 4, y: 40, w: 9, h: 10, gate: 'e' }, flock: [{ n: 4, x: 50, y: 14, r: 2, mark: [1] }, { n: 4, x: 56, y: 72, r: 2, mark: [2] }, { n: 4, x: 30, y: 80, r: 2, mark: [3] }], need: 'marked', dog: [30, 45], par: 220, trees: [[40, 40, 2.4]] });
  add({ key: 'tups', name: 'Ram Sale', w: 56, h: 76, barks: 3, order: true, pen: { x: 23, y: 4, w: 10, h: 8, gate: 's' }, flock: [{ n: 3, x: 28, y: 44, r: 4, all: 'ram', mark: [1, 2, 3] }, { n: 8, x: 26, y: 50, r: 4 }], need: 'marked', dog: [28, 70], par: 190,
    coach: [['in', 'Three rams for the sale, in their order. Rams don’t like dawdling.']] });
  add({ key: 'sorting', name: 'Sorting Day', w: 60, h: 80, only: true, order: true, pen: { x: 4, y: 34, w: 9, h: 10, gate: 'e' }, flock: [{ n: 20, x: 36, y: 42, r: 6, mark: [1, 2, 3] }], need: 'marked', dog: [50, 72], par: 220, trees: [[44, 12, 2.4]] });
  add({ key: 'tracks', name: 'Tracks', w: 56, h: 80, barks: 3, wolf: [56, 10, 30, 35], pen: { x: 4, y: 64, w: 10, h: 8, gate: 'e' }, flock: [{ n: 10, x: 30, y: 30, r: 4 }], dog: [24, 70], par: 165, trees: [[50, 50, 2.6]],
    coach: [['in', 'A wolf. Stay between it and the flock. A bark sends it off.']] });
  add({ key: 'dusk', name: 'Dusk', w: 60, h: 84, dusk: true, barks: 3, wolf: [0, 20, 25, 30], pen: { x: 46, y: 70, w: 10, h: 8, gate: 'n' }, flock: [{ n: 12, x: 26, y: 26, r: 5 }], dog: [40, 64], par: 175, trees: [[14, 60, 2.4]] });
  add({ key: 'leafwind', name: 'Leaf Wind', w: 60, h: 84, wind: [0.8, -0.3], gust: true, pen: { x: 4, y: 5, w: 10, h: 8, gate: 's' }, flock: [{ n: 14, x: 36, y: 50, r: 5 }], dog: [44, 76], par: 175, trees: [[20, 30, 2.6], [50, 20, 2.4], [14, 66, 2.2]],
    coach: [['in', 'Gusts swing the wind around. Watch which way it blows.']] });
  add({ key: 'foggeese', name: 'Fog and Geese', w: 60, h: 84, fog: true, ponds: [[30, 44, 4]], geese: { n: 6, x: 30, y: 50 }, pen: { x: 25, y: 4, w: 10, h: 8, gate: 's' }, flock: [{ n: 12, x: 18, y: 66, r: 4 }], dog: [44, 76], par: 190 });
  add({ key: 'tin', name: 'The Tin in the Kiln', w: 64, h: 90, kiln: [50, 14], bracken: [[20, 20, 5]], pen: { x: 38, y: 6, w: 10, h: 8, gate: 's', name: 'fold' }, flock: [{ n: 10, x: 24, y: 64, r: 4 }, { n: 1, x: 30, y: 58, r: 1, stray: true }], dog: [24, 84], par: 175 });
  add({ key: 'drive', name: 'The Long Drive Down', w: 70, h: 140, road: { pts: [[0, 96], [70, 92]], w: 5, cart: [18, 3.2, 10] }, stream: { pts: [[0, 50], [36, 46], [70, 52]], w: 3.5, bridges: [[20, 48]] }, hedges: [[0, 116, 44, 116], [52, 116, 70, 116]], via: [[48, 122], [48, 108], [40, 90], [20, 56], [20, 40]], pen: { x: 30, y: 6, w: 11, h: 9, gate: 's' }, flock: [{ n: 16, x: 30, y: 128, r: 5 }], dog: [10, 134], par: 330, trees: [[60, 20, 2.6], [8, 70, 2.4]] });
  add({ key: 'trial3', name: 'The Hill Trial', w: 76, h: 110, trial: 'hill', rocks: [[14, 40, 1.8], [62, 70, 1.6]], dog: [38, 103], flock: [{ n: 8, x: 38, y: 12, r: 2.5 }], pen: { x: 6, y: 50, w: 8, h: 7, gate: 'e', gw: 4 },
    course: course([38, 12], [[38, 54, 'Fetch'], [60, 84, 'Drive'], [18, 86, 'Cross'], [26, 60, 'Drive']], 7, { lane: 7, rival: 88, time: 360, post: [38, 103] }), par: 260, wind: [0.3, 0.2] });

  // ======================================================================== November, December: snow, and the end of the year
  P(7);
  add({ key: 'snow', name: 'First Snow', w: 56, h: 80, snow: true, pen: { x: 23, y: 4, w: 10, h: 8, gate: 's' }, flock: [{ n: 14, x: 28, y: 48, r: 5 }], dog: [28, 72], par: 160, trees: [[10, 24, 2.4], [46, 30, 2.2]] });
  add({ key: 'drifts', name: 'Drifts', w: 60, h: 84, snow: true, drifts: [[20, 40, 5], [40, 30, 4], [30, 58, 4]], pen: { x: 4, y: 5, w: 10, h: 8, gate: 's' }, flock: [{ n: 12, x: 44, y: 66, r: 4 }], dog: [50, 78], par: 185 });
  add({ key: 'lantern', name: 'Lantern', w: 56, h: 80, night: true, pen: { x: 4, y: 64, w: 10, h: 8, gate: 'e' }, flock: [{ n: 12, x: 34, y: 26, r: 5 }], dog: [30, 70], par: 170, trees: [[44, 54, 2.4]],
    coach: [['in', 'Mags holds the lantern at the gate. Bring them to the light.']] });
  add({ key: 'wolfmoon', name: 'Wolf Moon', w: 60, h: 84, night: true, snow: true, barks: 3, wolf: [60, 40, 25, 30], pen: { x: 4, y: 5, w: 10, h: 8, gate: 's' }, flock: [{ n: 12, x: 34, y: 54, r: 4 }], dog: [30, 76], par: 200 });
  add({ key: 'ice', name: 'Ice', w: 56, h: 80, snow: true, stream: { pts: [[0, 40], [56, 42]], w: 4, ice: true }, pen: { x: 38, y: 5, w: 10, h: 8, gate: 's' }, flock: [{ n: 14, x: 18, y: 60, r: 5 }], dog: [10, 74], par: 160,
    coach: [['in', 'The stream has frozen. They will walk over it now.']] });
  add({ key: 'lastbran', name: 'Bran’s Last Gather', w: 76, h: 96, snow: true, walls: [[38, 30, 38, 96]], other: [60, 88, 'Bran'], bot: { other: { group: 'B', to: [56, 20] }, group: 'A' }, pen: { x: 33, y: 4, w: 10, h: 8, gate: 's' }, flock: [{ n: 9, x: 18, y: 64, r: 4, group: 'A' }, { n: 9, x: 58, y: 64, r: 4, group: 'B' }], dog: [18, 88], par: 230 });
  add({ key: 'whiteout', name: 'Whiteout', w: 60, h: 84, snow: true, fog: true, pen: { x: 46, y: 66, w: 10, h: 8, gate: 'n' }, flock: [{ n: 6, x: 14, y: 20, r: 3 }, { n: 6, x: 40, y: 26, r: 3 }], dog: [30, 70], par: 200, drifts: [[24, 46, 4]] });
  add({ key: 'buyer', name: 'The Buyer’s Walk', w: 56, h: 80, snow: true, order: true, pen: { x: 23, y: 4, w: 10, h: 8, gate: 's' }, flock: [{ n: 16, x: 28, y: 46, r: 5, mark: [1, 2, 3] }], need: 'marked', dog: [28, 72], par: 200, trees: [[10, 22, 2.4]] });
  add({ key: 'longnight', name: 'Long Night', w: 76, h: 96, night: true, snow: true, barks: 4, wolf: [76, 10, 50, 40], walls: [[38, 34, 38, 96]], other: [60, 88, 'Bran'], bot: { other: { group: 'B', to: [56, 22] }, group: 'A' }, pen: { x: 33, y: 4, w: 10, h: 8, gate: 's' }, flock: [{ n: 8, x: 18, y: 64, r: 4, group: 'A' }, { n: 8, x: 58, y: 64, r: 4, group: 'B' }], dog: [18, 88], par: 260 });
  add({ key: 'lastgather', name: 'The Last Gather', w: 84, h: 120, snow: true, choiceAfter: true, pen: { x: 36, y: 106, w: 12, h: 10, gate: 'n' }, flock: [{ n: 12, x: 14, y: 24, r: 4 }, { n: 12, x: 66, y: 30, r: 4 }, { n: 12, x: 40, y: 64, r: 5 }, { n: 1, x: 70, y: 14, r: 1, stray: true }], kiln: [74, 8], dog: [42, 100], par: 300, trees: [[30, 44, 2.6], [70, 80, 2.4]] });
  add({ key: 'national', finale: 'national', name: 'The National', w: 80, h: 116, trial: 'national', dog: [40, 109], flock: [{ n: 8, x: 40, y: 12, r: 2.5 }], pen: { x: 64, y: 50, w: 8, h: 7, gate: 'w', gw: 4 },
    course: course([40, 12], [[40, 56, 'Fetch'], [14, 82, 'Drive'], [62, 90, 'Cross'], [52, 66, 'Drive']], 6.5, { lane: 6, rival: 91, time: 360, post: [40, 109] }), par: 260 });
  add({ key: 'home', finale: 'home', name: 'Home', w: 80, h: 110, night: true, snow: true, barks: 4, wolf: [80, 50, 40, 40], drifts: [[30, 40, 4], [56, 60, 4]], pen: { x: 6, y: 5, w: 12, h: 10, gate: 's', name: 'fold' }, flock: [{ n: 14, x: 52, y: 80, r: 5 }, { n: 12, x: 26, y: 70, r: 4 }, { n: 1, x: 70, y: 30, r: 1, stray: true }], kiln: [74, 22], dog: [40, 100], par: 300 });

  const F = { parts, list };
  (typeof module === 'object' && module.exports ? module.exports = F : window.__sheepdogFields = F);
})();
