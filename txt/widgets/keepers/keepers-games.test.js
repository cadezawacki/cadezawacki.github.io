/* node keepers-games.test.js [-v]
 * The second set of mini-games: the rules of each kind, and that a puzzle's answer can be proved.
 * require('./keepers-games.test.js') gives the sample of each kind instead of running anything. */
'use strict';
var M = require('./keepers-games.js'), P = M._pure;

var HOUSE = '<rect width="360" height="230" fill="#e9dcc6"/><path d="M0 0h360v14H0z" fill="#a98a63"/><path d="M0 116h360v8H0zM0 222h360v8H0zM176 14h8v208h-8z" fill="#a98a63"/><rect x="8" y="20" width="164" height="96" fill="#cfe0d4"/><rect x="188" y="20" width="164" height="96" fill="#e6cdd0"/><rect x="8" y="124" width="164" height="98" fill="#d9cfe6"/><rect x="188" y="124" width="164" height="98" fill="#e8dab0"/><rect x="26" y="84" width="52" height="30" rx="3" fill="#8a6f4e"/><rect x="286" y="78" width="60" height="36" rx="3" fill="#7e8ca8"/><rect x="22" y="180" width="60" height="42" rx="2" fill="#6f7f77"/><circle cx="318" cy="196" r="18" fill="#a5763f"/>';
var SAMPLES = {
  deduce: { kind: 'deduce', title: 'Work it out', seed: 3,
    lines: ['{who} loosened {what} during {when}.', '{who} did it because {why}.'],
    blanks: { who: { t: 'who', a: 'vane' }, what: { t: 'what', a: 'rail' }, when: { t: 'when', a: 'song' }, why: { t: 'why', a: 'log' } },
    words: [{ id: 'vane', text: 'Miss Vane', t: 'who' }, { id: 'hart', text: 'Dr. Hart', t: 'who' }, { id: 'cole', text: 'the porter', t: 'who' }, { id: 'rail', text: 'the gallery rail', t: 'what' }, { id: 'lamp', text: 'the lamp chain', t: 'what' }, { id: 'song', text: 'the last song', t: 'when' }, { id: 'soup', text: 'the soup', t: 'when' }, { id: 'log', text: 'the old logbook would give her away', t: 'why' }, { id: 'money', text: 'there was money in it', t: 'why' }] },
  diorama: { kind: 'diorama', title: 'The model', w: 360, h: 230, svg: HOUSE,
    zones: [{ id: 'study', x: 10, y: 24, w: 160, h: 90, label: 'The study' }, { id: 'bed', x: 190, y: 24, w: 160, h: 90, label: 'The bedroom' }, { id: 'kitchen', x: 10, y: 128, w: 160, h: 92, label: 'The kitchen' }, { id: 'parlor', x: 190, y: 128, w: 160, h: 92, label: 'The parlor' }],
    pieces: [{ id: 'aunt', label: 'The aunt', doll: { c: '#b0688a', skirt: 1, bun: 1, hair: '#b9b4ab' } }, { id: 'nephew', label: 'The nephew', doll: { c: '#4c6791', hat: 'bowler' } }, { id: 'cook', label: 'The cook', doll: { c: '#7d9a70', skirt: 1, apron: 1, hair: '#6d4a2c' } }, { id: 'doctor', label: 'The doctor', doll: { c: '#55504a', beard: 1, specs: 1, hair: '#8c8378' } }],
    scenes: [{ id: 'seven', label: '7 o’clock', answer: { aunt: 'study', cook: 'kitchen', nephew: 'parlor' }, say: 'Three at home, and the doctor not yet come.' }, { id: 'ten', label: '10 o’clock', answer: { aunt: 'study', doctor: 'study', cook: 'bed', nephew: 'parlor' }, say: 'And at ten, two in the study.' }] },
  beam: { kind: 'beam', title: 'The light', w: 7, h: 6, src: { x: -1, y: 1, d: 'e' },
    cells: [{ x: 3, y: 1, t: 'mirror', r: 0 }, { x: 3, y: 4, t: 'mirror', r: 1 }, { x: 5, y: 4, t: 'split', r: 1 }, { x: 5, y: 0, t: 'mirror', r: 1 }, { x: 1, y: 0, t: 'goal' }, { x: 6, y: 4, t: 'goal' }, { x: 4, y: 2, t: 'wall' }, { x: 1, y: 4, t: 'mirror', r: 0 }, { x: 0, y: 3, t: 'wall' }] },
  lockpick: { kind: 'lockpick', title: 'The drawer', pins: [0.45, 0.8, 0.3, 0.62], order: [2, 0, 3, 1], tol: 0.09 },
  wave: { kind: 'wave', title: 'The signal', parts: [{ f: 3, a: 0.6, p: 0.15 }, { f: 7, a: 0.3, p: 0 }],
    knobs: [{ part: 0, key: 'f', label: 'Pitch', min: 1, max: 6, step: 1, from: 5 }, { part: 0, key: 'a', label: 'Strength', min: 0.1, max: 0.9, step: 0.05, from: 0.2 }, { part: 1, key: 'f', label: 'Overtone', min: 4, max: 9, step: 1, from: 4 }] },
  gears: { kind: 'gears', title: 'The night-spring', w: 340, h: 200, pegs: [[52, 100], [102, 100], [148, 72], [190, 100], [148, 132], [240, 100], [292, 60]], drive: { peg: 0, r: 26, dir: 1 }, out: { peg: 5, r: 30, dir: 1 }, tray: [24, 30, 22, 20, 16], marks: { drive: 'the spring', out: 'the hands' } },
  pour: { kind: 'pour', title: 'Four cups', jugs: [{ cap: 8, have: 8, name: 'Pail' }, { cap: 5, name: 'Jug' }, { cap: 3, name: 'Cup' }], goal: { any: 4 } },
  lens: { kind: 'lens', title: 'The clipping', w: 360, h: 230, zoom: 2.6, r: 52, svg: '<rect width="360" height="230" fill="#efe7d3"/><g font-family="Georgia,serif" fill="#2d271d"><text x="180" y="30" text-anchor="middle" font-size="18" font-weight="700">THE EVENING POST</text><g font-size="6.4">' + ['Rain is expected by Thursday, with wind', 'from the east. The ferry will not run.', 'The mayor opened the new market hall', 'on Monday before a crowd of hundreds.', 'Lost: one gray glove, left hand, near', 'the clock. Finder may keep the change.', 'A fall at Larkspur House was ruled an', 'accident. Certified by Dr. L. Grieve.'].map(function (t, i) { return '<text x="' + (i < 4 ? 26 : 194) + '" y="' + (62 + (i % 4) * 14) + '">' + t + '</text>'; }).join('') + '</g></g>',
    finds: [{ id: 'cert', x: 250, y: 102, r: 26, label: 'Certified by Dr. L. Grieve.', say: 'In print too small to be read by chance.' }] },
  film: { kind: 'film', title: 'Twelve frames', w: 340, h: 210, labels: ['9:00', '9:10', '9:20', '9:30', '9:40', '9:50'], fps: 4, frames: [0, 1, 2, 3, 4, 5].map(function (i) { return '<rect width="340" height="210" fill="#d8d0bd"/><rect x="28" y="40" width="90" height="120" fill="#b5a88a"/><rect x="150" y="70" width="150" height="100" fill="#a3967a"/><circle cx="72" cy="84" r="26" fill="#efe9d8" stroke="#4a4436" stroke-width="3"/><path d="M72 84L' + (72 + Math.sin(i / 3) * 16).toFixed(1) + ' ' + (84 - Math.cos(i / 3) * 16).toFixed(1) + '" stroke="#4a4436" stroke-width="3"/><rect x="226" y="' + (i > 2 ? 60 : 86) + '" width="14" height="' + (i > 2 ? 10 : 26) + '" fill="#4a4436"/>'; }),
    spots: [{ from: 3, to: 5, x: 233, y: 68, r: 22, label: 'The candle', say: 'It is taller than it was a minute ago.' }] },
  overlay: { kind: 'overlay', title: 'The tracing', w: 340, h: 240, start: { x: 74, y: -34, r: 60 }, base: '<path d="M30 200q60-90 130-70t150-90" fill="none" stroke="#8aa79c" stroke-width="7"/><circle cx="160" cy="130" r="9" fill="#5f7f77"/><circle cx="262" cy="88" r="9" fill="#5f7f77"/><circle cx="84" cy="150" r="9" fill="#5f7f77"/>', top: '<circle cx="160" cy="130" r="14" fill="none" stroke="#b23a3a" stroke-width="2.4"/><circle cx="262" cy="88" r="14" fill="none" stroke="#b23a3a" stroke-width="2.4"/><circle cx="84" cy="150" r="14" fill="none" stroke="#b23a3a" stroke-width="2.4"/><path d="M196 176l18 18m0-18l-18 18" stroke="#b23a3a" stroke-width="4"/>', reveal: '<text x="205" y="214" text-anchor="middle" font-size="12" font-weight="700" fill="#b23a3a">the door</text>' },
  stars: { kind: 'stars', title: 'The Heron', w: 360, h: 240, reach: 58, dots: [[60, 70, 1], [110, 58, 2], [150, 84, 2], [196, 110, 3], [250, 96, 2], [300, 120, 1], [206, 160, 3], [196, 208, 1], [236, 204, 1]] },
  weave: { kind: 'weave', title: 'The sampler', ink: '#7a3b4a', palette: { '#': '#b0485e', g: '#4c8a5b' }, rows: ['..##..##..', '.########.', '.########.', '..######..', '...####...', '....##....', '....gg....', '..g.gg.g..', '...gggg...', '....gg....'] },
  alibi: { kind: 'alibi', title: 'Who was where', who: [{ id: 'vane', name: 'Miss Vane' }, { id: 'hart', name: 'Dr. Hart' }, { id: 'cole', name: 'Cole' }], when: [{ id: 'nine', name: '9:00' }, { id: 'half', name: '9:30' }, { id: 'ten', name: '10:00' }], where: [{ id: 'bar', name: 'The bar', short: 'Bar' }, { id: 'hall', name: 'The hall', short: 'Hall' }, { id: 'roof', name: 'The roof', short: 'Roof' }],
    given: { 'cole@nine': 'bar' },
    notes: [{ by: 'Cole:', text: 'I never left the bar.', is: ['stay', 'cole', 'nine', 'ten'] }, { by: 'Cole:', text: 'At half past I was alone in it.', is: ['only', 'cole', 'half', 'bar'] }, { by: 'Dr. Hart:', text: 'I was in the hall until ten; then I went for a drink.', is: ['any', [['at', 'hart', 'nine', 'hall']]] }, { text: 'Dr. Hart was still in the hall at half past nine.', is: ['at', 'hart', 'half', 'hall'] }, { text: 'Dr. Hart had a drink with Cole at ten.', is: ['with', 'hart', 'cole', 'ten'] }, { text: 'Miss Vane was seen in the bar at nine.', is: ['at', 'vane', 'nine', 'bar'] }, { text: 'Miss Vane and the doctor never met.', is: ['nomeet', 'vane', 'hart'] }, { text: 'Nobody was on the roof at ten but one.', is: ['count', 'roof', 'ten', 1] }] }
  ,
  // brain teasers
  answer: { kind: 'answer', title: 'The stairs', type: 'number', answer: 14, unit: 'steps', ask: 'How many steps in all?', near: { 12: 'You left out the landing.' }, svg: '<rect width="340" height="150" fill="#cbd8d3"/><path d="M20 140h40v-20h40v-20h40v-20h40V60h40V40h40V20h60v120z" fill="#8a6846"/>', w: 340, h: 150 },
  matches: { kind: 'matches', title: 'Two squares', w: 340, h: 200, moves: 2, slots: [[70, 40, 130, 40], [140, 40, 200, 40], [70, 100, 130, 100], [140, 100, 200, 100], [70, 160, 130, 160], [140, 160, 200, 160], [65, 45, 65, 95], [135, 45, 135, 95], [205, 45, 205, 95], [65, 105, 65, 155], [135, 105, 135, 155], [205, 105, 205, 155], [210, 100, 270, 100], [210, 160, 270, 160], [275, 105, 275, 155]],
    on: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], take: true, goals: [[0, 1, 4, 5, 6, 8, 9, 11, 7, 2], [0, 1, 4, 5, 6, 8, 9, 11, 7, 3], [0, 1, 4, 5, 6, 8, 9, 11, 10, 2], [0, 1, 4, 5, 6, 8, 9, 11, 10, 3]] },
  ferry: { kind: 'ferry', title: 'Over the weir', who: [{ id: 'keeper', name: 'You' }, { id: 'fox', name: 'The fox', c: '#c9743f' }, { id: 'hen', name: 'The hen', c: '#b0485e' }, { id: 'corn', name: 'The corn', c: '#c8a04a' }], seats: 2, rowers: ['keeper'], never: [['fox', 'hen', 'keeper', 'The fox is left with the hen.'], ['hen', 'corn', 'keeper', 'The hen is left with the corn.']] },
  blocks: { kind: 'blocks', title: 'The cart in the yard', rows: ['.gg.ce', '...hce', '.CChd.', '.a.hd.', '.a..bb', '..fff.'], looks: { C: { label: 'Cart' } }, goal: { id: 'C', x: 4, y: 2 } },
  trace: { kind: 'trace', title: 'The open letter', w: 340, h: 230, pts: [[90, 200], [250, 200], [250, 90], [90, 90], [170, 30]], lines: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3], [3, 4], [4, 2]] },
  weigh: { kind: 'weigh', title: 'One false coin', n: 9, odd: 'light', tries: 2, name: 'coin' },
  divide: { kind: 'divide', title: 'Four heirs', rows: ['..CA.C', 'AC....', 'B..C.B', 'AB.A.B'], parts: 4, each: 'ABC', marks: { A: { label: 'an oak' }, B: { label: 'a well' }, C: { label: 'a cottage' } } },
  // where somebody else has the other half
  keys: { kind: 'keys', title: 'The password', ask: 'What did you say at the gate?', answer: ['swordfish', 'a swordfish'], near: { haddock: 'Wrong fish.' } },
  walk: { kind: 'walk', title: 'Over the ice', cols: 5, rows: 5, start: 'A5', goal: 'E1', closed: ['D1'], walls: ['B4', 'C5', 'E3'], deep: ['B2', 'B3', 'D3', 'D4', 'D5'], look: 'ice' }
};
module.exports = SAMPLES;
if (require.main !== module) return;

var n = 0, bad = 0, V = process.argv.indexOf('-v') >= 0;
function ok(c, m) { n++; if (!c) { bad++; console.log('FAIL ' + m); } else if (V) console.log('ok   ' + m); }
function eq(a, b, m) { ok(JSON.stringify(a) === JSON.stringify(b), m + (JSON.stringify(a) === JSON.stringify(b) ? '' : ' — got ' + JSON.stringify(a) + ', wanted ' + JSON.stringify(b))); }

// every kind is there, beside the first eighteen, and has a sample
eq(M.kinds.length, 40, 'forty kinds');
Object.keys(SAMPLES).forEach(function (k) { ok(M.kinds.indexOf(k) >= 18, k + ' is one of the new kinds'); eq(SAMPLES[k].kind, k, k + '’s sample says so'); });
eq(Object.keys(SAMPLES).length, 22, 'twenty-two samples');

// ---------------------------------------------------------------- deduce
var D = SAMPLES.deduce, da = P.deduceAnswer(D);
eq(P.deduceBlanks(D), ['who', 'what', 'when', 'why'], 'each gap once, in the order it is met');
eq(P.deduceWrong(D, da), 0, 'the answer has nothing wrong');
eq(P.deduceWrong(D, { who: 'hart', what: 'rail', when: 'song', why: 'log' }), 1, 'one wrong word is one');
eq(P.deduceWrong(D, { who: 'hart', what: 'rail' }), 3, 'an empty gap is wrong too');
var two = { lines: ['{a} and {b} met.'], blanks: { a: { t: 'who', a: 'x' }, b: { t: 'who', a: 'y' } }, swap: [['a', 'b']] };
eq(P.deduceWrong(two, { a: 'y', b: 'x' }), 0, 'two gaps that may change places');
eq(P.deduceWrong({ lines: two.lines, blanks: two.blanks }, { a: 'y', b: 'x' }), 2, 'and two that may not');
eq(P.deduceWrong({ lines: ['{a}'], blanks: { a: { a: ['x', 'z'] } } }, { a: 'z' }), 0, 'any of several answers');

// ---------------------------------------------------------------- diorama
var S1 = SAMPLES.diorama.scenes[1];
eq(P.dioramaScore(S1, S1.answer), { right: 4, of: 4, extra: 0, ok: true }, 'everyone in place');
eq(P.dioramaScore(S1, { aunt: 'study', doctor: 'bed' }), { right: 1, of: 4, extra: 0, ok: false }, 'one of four');
eq(P.dioramaScore({ answer: { a: 'x' } }, { a: 'x', b: 'y' }).ok, false, 'someone who was not there spoils it');
eq(P.dioramaScore({ answer: { a: 'x', b: 'y' } }, { a: 'x' }, { b: 'y' }).ok, true, 'a piece that is given is not asked for');
ok(/<path/.test(P.dollSvg({ skirt: 1, bun: 1, hat: 'wide', beard: 1, specs: 1, apron: 1, sash: '#333' })) && /rotate\(-90\)/.test(P.dollSvg({ lie: 1 })), 'a doll can be dressed, and lie down');
SAMPLES.diorama.scenes.forEach(function (s) { Object.keys(s.answer).forEach(function (p) { ok(SAMPLES.diorama.zones.some(function (z) { return z.id === s.answer[p]; }), p + ' goes somewhere real'); }); });

// ---------------------------------------------------------------- beam
var B = SAMPLES.beam, b0 = P.beamTrace(B, P.beamStart(B)), bs = P.beamSolve(B);
ok(!b0.ok, 'the light does not fall right to begin with');
eq(bs.n, 1, 'one way to set the mirrors');
ok(P.beamTrace(B, bs.first).ok, 'and it works');
var bend = function (d, r) { var t = P.beamTrace({ w: 3, h: 3, src: { e: { x: -1, y: 1, d: 'e' }, w: { x: 3, y: 1, d: 'w' }, n: { x: 1, y: 3, d: 'n' }, s: { x: 1, y: -1, d: 's' } }[d], cells: [{ x: 1, y: 1, t: 'mirror', r: r }] }, { 0: r }).segs[1]; return [Math.sign(t[2] - 1), Math.sign(t[3] - 1)]; };
eq([bend('e', 0), bend('w', 0), bend('n', 0), bend('s', 0)], [[0, -1], [0, 1], [1, 0], [-1, 0]], 'a / mirror: east goes north, west south, north east, south west');
eq([bend('e', 1), bend('w', 1), bend('n', 1), bend('s', 1)], [[0, 1], [0, -1], [-1, 0], [1, 0]], 'a \\ mirror: east goes south, west north, north west, south east');
var tint = { w: 4, h: 1, src: { x: -1, y: 0, d: 'e' }, cells: [{ x: 1, y: 0, t: 'glass', c: 'red' }, { x: 3, y: 0, t: 'goal', c: 'red' }] };
ok(P.beamTrace(tint, {}).ok, 'white light comes out of red glass red');
tint.cells[1].c = 'blue'; ok(!P.beamTrace(tint, {}).ok, 'and does not light a blue lamp');
var dark = { w: 4, h: 1, src: { x: -1, y: 0, d: 'e' }, cells: [{ x: 1, y: 0, t: 'dark' }, { x: 3, y: 0, t: 'goal' }] };
ok(!P.beamTrace(dark, {}).ok && P.beamTrace(dark, {}).dark.length === 1, 'light where it must not fall is no answer');
var loop = P.beamTrace({ w: 5, h: 5, src: { x: 1, y: -1, d: 's' }, cells: [{ x: 1, y: 1, t: 'split', r: 1 }, { x: 3, y: 1, t: 'mirror', r: 1 }, { x: 3, y: 3, t: 'mirror', r: 0 }, { x: 1, y: 3, t: 'mirror', r: 1 }] }, { 0: 1, 1: 1, 2: 0, 3: 1 });
ok(loop.segs.length < 40, 'light in a ring of mirrors comes to an end');
var hand = { w: 4, h: 4, src: { x: -1, y: 0, d: 'e' }, mirrors: 1, cells: [{ x: 2, y: 0, t: 'stand' }, { x: 1, y: 0, t: 'stand' }, { x: 2, y: 3, t: 'goal' }] };
eq(P.beamSolve(hand).n, 1, 'a mirror to place: only one stand will do');

// ---------------------------------------------------------------- lockpick
var L = SAMPLES.lockpick, st = P.lockNew(L);
eq(L.order.slice().sort(), [0, 1, 2, 3], 'every pin binds once');
eq(P.lockBinds(L, st), 2, 'the third pin holds first');
eq(P.lockRelease(L, st, 0, 0.45), 'loose', 'a pin that is not holding drops back');
eq(P.lockRelease(L, st, 2, 0.1), 'low', 'too low');
eq(P.lockRelease(L, st, 2, 0.34), 'set', 'at the line it sets');
eq(P.lockRelease(L, st, 0, 0.95), 'high', 'too high');
eq([st.k, st.set[2]], [0, false], 'and the last one falls with it');
L.order.forEach(function (i) { eq(P.lockRelease(L, st, i, L.pins[i]), 'set', 'pin ' + (i + 1) + ' in its turn'); });
eq([st.k, P.lockBinds(L, st)], [4, -1], 'open');

// ---------------------------------------------------------------- wave
var W = SAMPLES.wave, from = W.knobs.map(function (k) { return k.from; }), right = W.knobs.map(function (k) { return W.parts[k.part][k.key]; });
ok(P.waveDiff(P.waveSet(W, from), W.parts) > 0.3, 'it starts well off');
ok(P.waveDiff(P.waveSet(W, right), W.parts) < 1e-9, 'and the right settings lie on it');
W.knobs.forEach(function (k, i) { ok(right[i] >= k.min && right[i] <= k.max && Math.abs((right[i] - k.min) / k.step - Math.round((right[i] - k.min) / k.step)) < 1e-6, k.label + ' can be set right'); });
var close = right.slice(); close[0] = 4; ok(P.waveDiff(P.waveSet(W, close), W.parts) > 0.07, 'one step off is not close enough');

// ---------------------------------------------------------------- gears
var G = SAMPLES.gears, gs = P.gearSolve(G);
ok(gs.length >= 1, 'the train can be made (' + gs.length + ' ways)');
gs.forEach(function (s) { ok(P.gearTrain(G, s).ok, 'and turns: ' + JSON.stringify(s)); });
var row = { pegs: [[0, 0], [20, 0], [40, 0]], drive: { peg: 0, r: 10, dir: 1 }, out: { peg: 2, r: 10, dir: 1 } };
ok(!P.gearTrain(row, {}).turning, 'a gap in the train and nothing turns');
ok(P.gearTrain(row, { 1: 10 }).ok, 'three in a row: the last turns with the first');
row.out.dir = -1; ok(P.gearTrain(row, { 1: 10 }).turning && !P.gearTrain(row, { 1: 10 }).ok, 'and not against it');
eq(P.gearTrain(row, { 1: 16 }).clash.length, 2, 'too big a wheel bites both its neighbors');
var ring = { pegs: [[0, 0], [20, 0], [10, 17.32]], drive: { peg: 0, r: 10, dir: 1 }, out: { peg: 1, r: 10, dir: -1 } };
ok(P.gearTrain(ring, { 2: 10 }).jam, 'a ring of three locks');
ok(/^M.*Z$/.test(P.gearPath(20)), 'a wheel has teeth');

// ---------------------------------------------------------------- pour
var J = SAMPLES.pour, js = P.pourSolve(J), pst = [8, 0, 0];
eq(js.length, 6, 'the old puzzle of eight, five and three takes six pours');
js.forEach(function (m) { pst = P.pourMove(J, pst, m[0], m[1]); }); ok(P.pourDone(J, pst), 'and ends in four');
eq(P.pourMove(J, [8, 0, 0], 'tap', 1), null, 'no tap here');
eq(P.pourMove({ jugs: J.jugs, tap: true, drain: true }, [0, 2, 3], 'tap', 1), [0, 5, 3], 'a tap fills to the brim');
eq(P.pourMove({ jugs: J.jugs, drain: true }, [0, 2, 3], 1, 'drain'), [0, 0, 3], 'a drain empties');
eq(P.pourSolve({ jugs: [{ cap: 4, have: 4 }, { cap: 2 }], goal: { any: 3 } }), null, 'and some things cannot be measured');
ok(P.pourDone({ goal: { 0: 4, 1: 4 } }, [4, 4, 0]) && !P.pourDone({ goal: { 0: 4, 1: 4 } }, [4, 0, 4]), 'a goal can name its jugs');

// ---------------------------------------------------------------- lens, film
var Z = SAMPLES.lens; eq(P.lensFind(Z, 250, 104, {}).id, 'cert', 'the glass is on it');
eq([P.lensFind(Z, 40, 40, {}), P.lensFind(Z, 250, 104, { cert: 1 })], [null, null], 'nothing there, or found already');
var F = SAMPLES.film; eq([P.filmCount(F), P.filmFind(F, 4, 233, 70), P.filmFind(F, 1, 233, 70), P.filmFind(F, 4, 20, 20)], [6, 0, null, null], 'the right place, in the right frame');
eq(P.filmFind({ spots: [{ from: 2 }] }, 2, null, null), 0, 'or the frame itself');

// ---------------------------------------------------------------- overlay
var O = SAMPLES.overlay; ok(!P.overlayOff(O, O.start).ok, 'it starts off the mark');
ok(P.overlayOff(O, { x: 4, y: -4, r: 3 }).ok && !P.overlayOff(O, { x: 0, y: 0, r: 20 }).ok && P.overlayOff(O, { x: 0, y: 0, r: 358 }).ok, 'near enough is enough, and a whole turn is none');

// ---------------------------------------------------------------- stars
var T = SAMPLES.stars, ts = P.starsSolve(T, 5);
eq(ts.length, 1, 'the counts allow one figure');
ok(P.starsCheck(T, ts[0] || {}).ok, 'and it is right');
var sq = { dots: [[0, 0, 1], [10, 10, 1], [10, 0, 1], [0, 10, 1]] };
eq(P.starsCheck(sq, { '0-1': 1, '2-3': 1 }).cross.length, 1, 'lines that cross are seen');
eq(P.starsCheck({ dots: [[0, 0, 1], [10, 0, 1], [0, 30, 1], [10, 30, 1]] }, { '0-1': 1, '2-3': 1 }).whole, false, 'and two figures instead of one');
eq([P.starsJoin(T, 0, 1), P.starsJoin(T, 0, 5), P.starsJoin({ dots: [[0, 0], [20, 0], [40, 0]] }, 0, 2)], [true, false, false], 'a line has a longest reach, and does not run through a star');
eq(P.starsCheck({ dots: sq.dots, lines: [[0, 1]] }, { '0-1': 1 }).ok, true, 'a named figure is matched line by line');
eq(P.starsCheck({ dots: sq.dots, lines: [[0, 1]] }, { '0-1': 1, '0-2': 1 }).extra, 1, 'and a line too many counted');

// ---------------------------------------------------------------- weave
var Y = SAMPLES.weave, yc = P.weaveClues(Y.rows);
eq([yc.rows[0], yc.rows[1], yc.rows[7], yc.cols[0], yc.cols[4]], [[2, 2], [8], [1, 2, 1], [0], [9]], 'the counts along the edges');
eq(P.weaveSolve(Y.rows, 3), 1, 'the counts allow one pattern');
eq(P.weaveSolve(['#.', '.#'], 3), 2, 'and here they would allow two');
eq(P.weaveRuns([true, false, true, true]), [1, 2], 'runs');

// ---------------------------------------------------------------- alibi
var A = SAMPLES.alibi, as = P.alibiSolve(A, 5);
eq(as.length, 1, 'the statements leave one evening');
A.notes.forEach(function (x) { eq(P.alibiTest(A, x.is, as[0] || {}), 1, 'which bears out: ' + x.text); });
var two2 = { who: ['a', 'b'], when: ['x', 'y'], where: ['p', 'q'] }, g = { 'a@x': 'p', 'b@x': 'p', 'a@y': 'q' };
eq([['with', 'a', 'b', 'x'], ['apart', 'a', 'b', 'x'], ['with', 'a', 'b', 'y'], ['moved', 'a', 'x', 'y'], ['stay', 'a', 'x', 'y'], ['alone', 'a', 'x'], ['alone', 'a', 'y'], ['once', 'a', 'q'], ['never', 'b', 'q'], ['meet', 'a', 'b'], ['nomeet', 'a', 'b'], ['empty', 'q', 'x'], ['empty', 'p', 'x'], ['count', 'p', 'x', 2], ['before', 'a', 'p', 'q'], ['before', 'a', 'q', 'p'], ['only', 'a', 'x', 'p'], ['any', [['at', 'a', 'x', 'q'], ['at', 'b', 'x', 'p']]], ['none', [['at', 'a', 'x', 'p']]]].map(function (r) { return P.alibiTest(two2, r, g); }),
  [1, -1, 0, 1, -1, -1, 0, 1, 0, 1, -1, 1, -1, 1, 1, -1, -1, 1, -1], 'every kind of statement: it holds, it breaks, or it waits');

eq([[['at', 'a', 'x', 'p'], ['at', 'b', 'x', 'p']], [['at', 'a', 'x', 'p'], ['at', 'a', 'y', 'p']], [['at', 'a', 'x', 'p'], ['at', 'b', 'y', 'p']]].map(function (r) { return P.alibiTest(two2, ['all', r], g); }), [1, -1, 0], 'several things in one breath');
eq(Object.keys(P.alibiAbout(two2, ['with', 'a', 'b', 'x'])), ['a@x', 'b@x'], 'the squares a statement speaks of'); eq(Object.keys(P.alibiAbout(two2, ['all', [['at', 'a', 'x', 'p'], ['stay', 'b', 'x', 'y']]])).sort(), ['a@x', 'b@x', 'b@y']);
eq(Object.keys(P.alibiAbout(two2, ['never', 'a', 'p'])), ['a@x', 'a@y']); eq(Object.keys(P.alibiAbout(two2, ['count', 'p', 'y', 1])), ['a@y', 'b@y']);
// one of them lies, about everything: the grid that fits is the one in which exactly one person's every word is false
var Li = { kind: 'alibi', liar: true, who: ['a', 'b', 'c'], when: ['x'], where: ['p', 'q', 'r'], notes: [{ who: 'a', text: '', is: ['at', 'a', 'x', 'p'] }, { who: 'b', text: '', is: ['at', 'b', 'x', 'q'] }, { who: 'b', text: '', is: ['with', 'b', 'c', 'x'] }, { who: 'c', text: '', is: ['at', 'c', 'x', 'r'] }, { by: 'The log', text: '', is: ['empty', 'q', 'x'] }] };
eq(P.alibiSolve(Li, 9).map(function (x) { return x['a@x'] + x['b@x'] + x['c@x']; }), ['ppr'], 'b lies: nobody was in q');
eq(P.alibiLiar(Li, { 'a@x': 'p', 'b@x': 'p', 'c@x': 'r' }), { liar: 'b', bad: '' }); eq(P.alibiLiar(Li, {}), { liar: null, bad: '' }, 'nothing written down yet');
eq(P.alibiLiar(Li, { 'a@x': 'p', 'b@x': 'q', 'c@x': 'r' }).bad, 'place', 'the log never lies'); eq(P.alibiLiar(Li, { 'a@x': 'r', 'b@x': 'p', 'c@x': 'r' }).bad, 'two', 'two liars are one too many');
eq(P.alibiLiar({ notes: Li.notes.slice(0, 4), who: Li.who, when: Li.when }, { 'a@x': 'p', 'b@x': 'q', 'c@x': 'r' }), { liar: null, bad: 'mixed', who: 'b' }, 'b can’t be half a liar');

// ---- brain teasers
var An = SAMPLES.answer;
ok(P.answerRight(An, '14') && P.answerRight(An, 14) && !P.answerRight(An, '') && !P.answerRight(An, '41'), 'a number is right or wrong');
ok(P.answerRight({ type: 'word', answer: ['candle', 'a candle'] }, 'Candle') && P.answerRight({ type: 'word', answer: ['candle', 'a candle'] }, 'A candle') && !P.answerRight({ type: 'word', answer: 'candle' }, 'candles'), 'a word is taken in any case, and in any of its forms');
ok(P.answerRight({ type: 'choice', options: [], answer: 'b' }, 'b') && !P.answerRight({ type: 'choice', options: [], answer: 'b' }, 'a'), 'a choice is right or wrong');

var Mt = SAMPLES.matches;
eq(P.matchesOff(Mt), [2, 2, 2, 2], 'two matches away, whichever way you see it');
ok(!P.matchesDone(Mt, Mt.on) && P.matchesDone(Mt, Mt.goals[2]), 'done only when it looks like one of the answers');
eq(P.matchesOff({ take: true, on: [0, 1], goals: [[0, 2]] }), [null], 'taking away can’t put a match somewhere new');
eq(P.matchesOff({ on: [0, 1, 2], goals: [[0, 1, 3], [0, 1]] }), [1, null], 'moving keeps as many matches as there were');
ok(Mt.goals.every(function (g) { return g.every(function (i) { return i < Mt.slots.length; }); }), 'every answer lies where matches may lie');

var Fy = SAMPLES.ferry, fs = P.ferrySolve(Fy);
eq([fs.trips.length, fs.ways], [7, 2], 'fox, hen and corn: seven crossings, two ways');
ok(P.ferryBad(Fy, { keeper: 1, fox: 0, hen: 0, corn: 1 }) && !P.ferryBad(Fy, { keeper: 0, fox: 0, hen: 0, corn: 1 }) && !P.ferryBad(Fy, { keeper: 1, fox: 0, hen: 1, corn: 0 }), 'the fox eats the hen only when nobody is looking');
var four = { who: [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }], seats: 2, times: { a: 1, b: 2, c: 5, d: 10 }, limit: 17 };
eq(P.ferrySolve(four).cost, 17, 'four and one lantern: seventeen minutes');
eq(P.ferrySolve({ who: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], seats: 2, rowers: ['a'], never: [['a', 'b'], ['b', 'c'], ['a', 'c']] }), null, 'some companies can never cross');

var Bl = SAMPLES.blocks, bo = P.blocksOf(Bl), bz = P.blocksSolve(Bl);
eq([bo.w, bo.h, bo.pieces.length], [6, 6, 9], 'a board drawn in letters');
eq([bo.pieces[0].id, bo.pieces[0].way, bo.pieces[0].label, bo.pieces[1].way], ['C', 'h', 'Cart', 'v'], 'long pieces slide along their length');
ok(bz && bz.n === 11, 'the cart gets out in eleven slides' + (bz ? ' (' + bz.n + ')' : ''));
(function () {
  var at = bo.pieces.map(function (p) { return [p.x, p.y]; });
  bz.path.forEach(function (m) { var s = Math.max(Math.abs(m[1]), Math.abs(m[2])), dx = Math.sign(m[1]), dy = Math.sign(m[2]); for (var i = 0; i < s; i++) { ok(P.blocksFree(bo, at, m[0], dx, dy), 'every slide of the answer is free'); at[m[0]] = [at[m[0]][0] + dx, at[m[0]][1] + dy]; } });
  eq(at[0], [Bl.goal.x, Bl.goal.y], 'and it ends at the gate');
})();
eq(P.blocksSolve({ w: 3, h: 3, pieces: [{ id: 'a', x: 0, y: 1, way: 'h' }, { id: 'b', x: 1, y: 0, h: 3, way: 'v' }], goal: { id: 'a', x: 2, y: 1 } }), null, 'a board nobody can leave is found out');

var Tr = SAMPLES.trace, tp = P.traceSolve(Tr);
ok(tp && tp.length === Tr.lines.length + 1, 'the letter can be drawn in one stroke');
(function () { var used = {}; for (var i = 1; i < tp.length; i++) { var k = -1; Tr.lines.forEach(function (l, j) { if (!used[j] && k < 0 && ((l[0] === tp[i - 1] && l[1] === tp[i]) || (l[1] === tp[i - 1] && l[0] === tp[i]))) k = j; }); ok(k >= 0, 'the answer follows the lines'); used[k] = 1; } })();
eq(P.traceSolve({ pts: [[0, 0], [1, 0], [1, 1], [0, 1]], lines: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]] }), null, 'a square with both its corners crossed can’t');
eq(P.traceSolve({ pts: Tr.pts, lines: Tr.lines, start: 4 }), null, 'nor can the letter, begun at its flap');

var Wg = SAMPLES.weigh;
eq(P.weighAll(Wg).length, 9, 'nine to choose from');
eq(P.weighAll({ n: 12, odd: 'either' }).length, 24, 'twelve, heavy or light');
// however it is played, the balance can be beaten in the tries given, and never sooner than it must be
(function () {
  function best(cands, n, tries) {   // can you be sure in this many?
    var who = {}; cands.forEach(function (c) { who[c[0]] = 1; }); var ids = Object.keys(who).map(Number); if (ids.length <= 1) return true; if (!tries) return false;
    var rest = []; for (var i = 0; i < n; i++) if (!who[i]) rest.push(i);
    for (var k = 1; k <= Math.floor(n / 2) && k <= 4; k++) for (var a = 0; a <= k; a++) for (var b = 0; b <= k; b++) {
      if (a + b > ids.length || (k - a) + (k - b) > rest.length) continue;
      var L = ids.slice(0, a).concat(rest.slice(0, k - a)), R = ids.slice(a, a + b).concat(rest.slice(k - a, 2 * k - a - b)), ok1 = true, by = { '-1': [], 0: [], 1: [] };
      cands.forEach(function (c) { var l = L.indexOf(c[0]) >= 0, r = R.indexOf(c[0]) >= 0; by[l ? -c[1] : r ? c[1] : 0].push(c); });
      [-1, 0, 1].forEach(function (t) { if (ok1 && by[t].length && !best(by[t], n, tries - 1)) ok1 = false; });
      if (ok1) return true;
    }
    return false;
  }
  ok(best(P.weighAll(Wg), 9, 2), 'nine coins and two weighings are enough'); ok(!best(P.weighAll({ n: 10, odd: 'light' }), 10, 2), 'ten would not be');
  var t = P.weighTry(P.weighAll(Wg), [0, 1, 2], [3, 4, 5]); eq(t.cands.length, 3, 'three against three leaves three');
  eq(P.weighTry(P.weighAll(Wg), [0], [1]).cands.length, 7, 'one against one leaves seven: no lucky first try');
  eq(P.weighTry([[4, -1]], [4], [0]).tip, 1, 'a light coin goes up');
})();

var Dv = SAMPLES.divide, dz = P.divSolve(Dv, 2);
eq(dz.length, 1, 'one way to share the land'); eq(P.divCheck(Dv, dz[0]), '', 'and it is accepted');
ok(/belongs to nobody/.test(P.divCheck(Dv, {})), 'an empty map is not an answer');
(function () { var m = {}; for (var k in dz[0]) m[k] = dz[0][k]; m['0,0'] = (m['0,0'] + 1) % 4; ok(/same size/.test(P.divCheck(Dv, m)), 'one square too many is noticed'); })();
eq(P.divShape([[0, 0], [1, 0], [2, 0], [2, 1]]), P.divShape([[5, 5], [5, 6], [5, 7], [4, 7]]), 'a shape turned round is the same shape');
eq(P.divShape([[0, 0], [1, 0], [2, 0], [2, 1]]), P.divShape([[0, 0], [1, 0], [2, 0], [0, 1]]), 'and so is its mirror image');
ok(P.divShape([[0, 0], [1, 0], [2, 0], [2, 1]]) !== P.divShape([[0, 0], [1, 0], [2, 0], [1, 1]]), 'but not another shape');
eq(P.divSolve({ rows: ['...', '...'], parts: 4 }, 2), [], 'six squares can’t be shared by four');

// ---------------------------------------------------------------- keys, walk
var Ky = SAMPLES.keys;
ok(P.keysRight(Ky, 'swordfish') && P.keysRight(Ky, 'Sword fish') && P.keysRight(Ky, 'a swordfish') && !P.keysRight(Ky, 'swordfis') && !P.keysRight(Ky, ''), 'the word, and nothing but the word');
ok(!P.keysRight({ kind: 'keys' }, 'anything'), 'where no word is wanted, none is right');
var Wk = SAMPLES.walk, wks = P.walkSolve(Wk, 9);
eq(wks.length, 1, 'there is one way over the ice');
eq([wks[0][0], wks[0][wks[0].length - 1]], ['A5', 'E1'], 'from this side to that');
ok(wks[0].every(function (k) { return Wk.walls.concat(Wk.deep, Wk.closed).indexOf(k) < 0; }), 'and it is dry all the way');
ok(P.walkSolve(Object.assign({}, Wk, { deep: [] }), 9).length > 1 && P.walkSolve(Object.assign({}, Wk, { walls: [] }), 9).length > 1, 'half of what there is to know is not enough');
eq(P.walkSolve(Object.assign({}, Wk, { deep: ['A4', 'B5'], walls: [] }), 9).length, 0, 'a road that is cut is cut');

// ---------------------------------------------------------------- what a story asks, a hand can answer
eq([P.answerMost({ answer: 640, max: 4 }), P.answerMost({ answer: 5, max: 99 }), P.answerMost({ answer: [7, 1200] }), P.answerMost({ answer: 2.5, dot: 1, max: 9 })], [3, 2, 4, 3], 'there is always room for the answer');
(function () {
  var fs = require('fs'), R = require('./keepers-riddles.js'), list = function (x) { return Array.isArray(x) ? x : x == null ? [] : [x]; }, figures = function (a) { return String(a).replace(/\D/g, '').length; }, seen = 0;
  fs.readdirSync(__dirname).filter(function (f) { return /^keepers-story(-[a-z]+)?\.js$/.test(f); }).forEach(function (f) {
    var S = require('./' + f); if (!S.puzzles) return;
    var look = function (w, s) {
      if (!s || typeof s !== 'object' || !/^(answer|keys)$/.test(s.kind)) return;
      var as = list(s.answer), t = s.kind === 'keys' ? 'keys' : s.type || (s.options ? 'choice' : s.spots ? 'spot' : typeof s.answer === 'number' ? 'number' : 'word'), ids = list(s.options || s.spots).map(function (o) { return String(o.id); }); w = S.id + ', ' + w; seen++;
      if (t === 'number') {
        var most = String(s.max || 999).length + (s.dot ? 2 : 0);
        as.concat(Object.keys(s.near || {})).forEach(function (a) { ok(figures(a) <= most, w + ': there is no room to type ' + a); });
        ok(as.every(function (a) { return (s.dot || a % 1 === 0) && (s.neg || a >= 0); }), w + ': the signs that it takes are there');
      }
      if (t === 'keys' && as.length && !/\{/.test(as.join())) ok(as.some(function (a) { var l = figures(a) + String(a).replace(/[^a-z]/gi, '').length; return l >= (s.min || 3) && l <= (s.max || 14); }), w + ': the word has room');
      if (t === 'word') ok(/^[a-z]+$/i.test(as[0]), w + ': letters, and nothing else');
      if (t === 'choice' || t === 'spot') ok(as.every(function (a) { return ids.indexOf(String(a)) >= 0; }), w + ': the answer is there to be tapped');
    };
    Object.keys(S.puzzles).forEach(function (k) { look(k, S.puzzles[k].spec); list(S.puzzles[k].specs).forEach(function (q) { look(k, q.spec); }); });
    list(S.riddles).concat(R.of(S.id) || []).forEach(function (r) { look(r.id, r.spec); });
  });
  ok(seen > 80, 'looked at all of them: ' + seen);
})();

console.log((bad ? bad + ' of ' : 'all ') + n + ' checks ' + (bad ? 'failed' : 'passed') + ' (keepers-games)');
process.exit(bad ? 1 : 0);
