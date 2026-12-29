// node txt/widgets/patience/patience.test.js — the rules, deals and solvers of FreeCell & More
const P = require('./patience.js');
const { GAMES, IDS, finish } = P;
let right = 0;
const t0 = Date.now();
function ok(name, fn) {
  try { fn(); right++; console.log('ok ' + name); } catch (e) { console.log('NOT ok ' + name + ': ' + (e.stack || e)); process.exitCode = 1; }
}
const yes = (v, msg) => { if (!v) throw new Error(msg || 'expected true'); };
const same = (a, b, msg) => { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Error((msg || 'differ') + ': ' + x + ' vs ' + y); };
const rng = (seed => () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x80000000))(7);

// every card exactly once, wherever it lies
function cards(id, s) {
  if (id === 'freecell') { const out = s.cols.flat().concat(s.cells.filter(c => c >= 0)); s.home.forEach((h, k) => { for (let r = 0; r < h; r++) out.push(k * 13 + r); }); return out; }
  return s.deck;
}
function whole(id, s) {
  const c = cards(id, s).slice().sort((a, b) => a - b);
  same(c, Array.from({ length: 52 }, (x, i) => i), id + ': 52 cards once each');
  if (id === 'tripeaks' || id === 'golf') {   // the cards out of the tableau and the stock are on the pile
    const n = GAMES[id].places, out = s.gone.filter(Boolean).length;
    yes(s.waste.length === out + (s.stock - n), id + ': the pile holds what was taken and drawn');
  }
  if (id === 'pyramid') yes(s.gone.filter(Boolean).length + s.stock.length + s.waste.length <= 52 && new Set(s.stock.concat(s.waste)).size === s.stock.length + s.waste.length, 'pyramid: no card twice');
}

ok('FreeCell deal 1 is the classic deal', () => {
  const s = P.fcDeal(1), name = c => ['A', '2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K'][c % 13] + 'SHCD'[(c / 13) | 0];
  same(s.cols[0].map(name).join(' '), 'JD KD 2S 4C 3S 6D 6S');
  same([s.cols[0], s.cols[1], s.cols[2]].map(c => c.length), [7, 7, 7]);
  same(s.cols.map(c => c.length), [7, 7, 7, 7, 6, 6, 6, 6]);
  // deal 617, as published: its first two rows
  const t = P.fcDeal(617);
  same([0, 1].map(r => t.cols.map(c => name(c[r])).join(' ')), ['7D AD 5C 3S 5S 8C 2D AH', 'TD 7S QD AC 6D 8H AS KH']);
});

ok('the free cells and supermoves follow the rules', () => {
  const s = { cols: [[], [], [], [], [], [], [], []], cells: [-1, -1, -1, -1], home: [0, 0, 0, 0] };
  // a run 9♠ 8♥ 7♣ 6♦ 5♠ on column 0, a 10♥ on column 1, the rest empty but two
  s.cols[0] = [8, 13 + 7, 26 + 6, 39 + 5, 4]; s.cols[1] = [13 + 9]; s.cols[2] = [20]; s.cols[3] = [30];
  s.cols[4] = [31]; s.cols[5] = [32];
  // 4 free cells, 2 empty columns: (4+1)·2² = 20 cards may move to a column with cards
  yes(P.fcLegal(s, [0, 1, 5]), 'the whole run onto the 10♥');
  s.cells = [40, 41, 42, -1];
  same(P.room(s, false), 2 * 4, 'one cell and two empty columns: 8');
  yes(P.fcLegal(s, [0, 1, 5]), 'still room for 5');
  same(P.room(s, true), 2 * 2, 'into an empty column: that one does not count');
  yes(!P.fcLegal(s, [0, 6, 5]), 'not 5 into an empty column');
  s.cells = [40, 41, 42, 43]; s.cols[6] = [44];
  same(P.room(s, false), 2, 'no cell, one empty column: 2');
  yes(!P.fcLegal(s, [0, 1, 5]) && P.fcLegal(s, [0, 1, 2]) === false, 'too many');
  yes(!P.fcLegal(s, [0, 2, 1]), '5♠ does not go on 8♥');
  yes(!P.fcLegal(s, [0, P.HOME, 1]), '5♠ does not go home on nothing');
});

ok('random play of all four games keeps 52 cards and makes no illegal move', () => {
  let moves = 0, wins = 0;
  for (const id of IDS) for (let n = 1; n <= 40; n++) {
    const G = GAMES[id], s = G.deal(n * 977);
    whole(id, s);
    for (let k = 0; k < 400; k++) {
      const list = id === 'freecell' ? P.fcMoves(s) : G.moves(s);
      if (!list.length) break;
      list.forEach(m => yes(G.legal(s, m), id + ': listed moves are legal'));
      const m = list[Math.floor(rng() * list.length)];
      G.apply(s, m); moves++;
      whole(id, s);
      if (G.won(s)) { wins++; break; }
    }
    // moves that must never be legal
    if (id === 'freecell') { yes(!G.legal(s, [0, 0, 1]) && !G.legal(s, [12, 3, 1]) && !G.legal(s, [0, 3, 99]), 'freecell: nonsense refused'); }
    else yes(!G.legal(s, 99) && !G.legal(s, -1), id + ': nonsense refused');
  }
  yes(moves > 5000, 'enough moves: ' + moves);
});

ok('solver ways replay to a win in all four games', () => {
  const t = {};
  for (const id of IDS) {
    const t1 = Date.now();
    for (let n = 1; n <= 12; n++) {
      const r = finish(P.winnable(id, n * 7919 % P.MAXDEAL[id] + 1));
      yes(r.way, id + ' found a deal from ' + n);
      const g = P.replay(id, r.n, r.way);
      same(g.moves.length, r.way.length, id + ' ' + r.n + ': every move legal');
      yes(GAMES[id].won(g.s), id + ' ' + r.n + ': won at the end');
    }
    t[id] = Date.now() - t1;
  }
  console.log('   (12 deals each, ms: ' + JSON.stringify(t) + ')');
});

ok('Golf deals made with a way to win are real deals', () => {
  for (let n = 1; n <= 200; n++) {
    const m = GAMES.golf.make(n);
    whole('golf', m.s);
    same(JSON.stringify(m.s), JSON.stringify(GAMES.golf.deal(n)), 'deal(n) is the same deal');
    yes(GAMES.golf.won(P.replay('golf', n, m.way).s), 'won ' + n);
  }
});

ok('a hint from the middle of a game leads on to a win', () => {
  for (const id of IDS) {
    const r = finish(P.winnable(id, 4242)), half = r.way.slice(0, r.way.length >> 1), s = P.replay(id, r.n, half).s;
    const h = finish(GAMES[id].solver(GAMES[id].copy(s), 60000));
    yes(h.way, id + ': a way from the middle');
    const g = P.replay(id, r.n, half.concat(h.way));
    yes(GAMES[id].won(g.s), id + ': it wins');
  }
});

ok('FreeCell: safe moves up, won anyway and Finish', () => {
  const r = finish(P.winnable('freecell', 5)), g = P.replay('freecell', r.n, r.way);
  yes(P.fcWon(g.s));
  // a column of kings with sorted runs: sorted, and Finish takes everything home
  const s = { cols: [[12, 13 + 11, 10, 13 + 9], [25, 11, 24, 9], [38, 51, 37, 50], [], [], [], [], []], cells: [-1, -1, -1, -1], home: [9, 9, 9, 9] };
  s.cols = [[12, 24, 10], [25, 11], [38, 50], [51, 37], [], [], [], []]; s.home = [10, 11, 11, 11];
  // spades: 10 home, J♠ on column 0's top, ...
  s.cols = [[12, 11, 10].reverse().reverse(), [25, 24], [38, 37], [51, 50], [], [], [], []]; s.home = [10, 11, 11, 11];
  // columns K Q J (♠) etc. are not runs of other colors, but each column is in order going down: K above Q?
  const t = { cols: [[12], [25], [38], [51], [11], [24], [37], [50]], cells: [-1, -1, -1, -1], home: [11, 11, 11, 11] };
  yes(P.fcSorted(t), 'sorted');
  const fin = P.fcFinish(t);
  same(fin.length, 8);
  const u = P.fcCopy(t); fin.forEach(m => { yes(P.fcLegal(u, m)); P.fcApply(u, m); });
  yes(P.fcWon(u), 'all home');
  const v = { cols: [[0], [], [], [], [], [], [], []], cells: [13, -1, -1, -1], home: [0, 0, 0, 0] };
  const up = P.fcAuto(v);
  same(up.length, 2, 'both aces go up');
});

ok('kept stats: clean throws out junk, merge is the same both ways', () => {
  same(P.clean({}), { g: {}, d: {} });
  same(P.clean({ g: { freecell: { p: -3, w: 'x', c: 2.4, s: 1e3, b: NaN }, chess: { p: 1 } }, d: { golf: { '2026-01-01': 40, bad: 3, '2026-01-02': -1 } } }),
    { g: { freecell: { p: 0, w: 0, c: 2, s: 1000, b: 0, u: 0 } }, d: { golf: { '2026-01-01': 40 } } });
  for (let k = 0; k < 300; k++) {
    const one = () => { const o = { g: {}, d: {} }; IDS.forEach(id => { if (rng() < 0.7) o.g[id] = { p: (rng() * 9) | 0, w: (rng() * 5) | 0, c: (rng() * 4) | 0, s: (rng() * 6) | 0, b: (rng() * 3) | 0, u: (rng() * 3) | 0 }; if (rng() < 0.5) o.d[id] = { ['2026-01-0' + (1 + ((rng() * 3) | 0))]: 1 + ((rng() * 50) | 0) }; }); return P.clean(o); };
    const a = one(), b = one();
    same(P.merge(a, b), P.merge(b, a), 'symmetric');
    same(P.merge(a, a), a, 'a with itself is a');
    same(P.clean(P.merge(a, b)), P.merge(a, b), 'merged is clean');
  }
});

ok('kept games: cleanGame keeps what is right and drops the rest', () => {
  const r = finish(P.winnable('pyramid', 77)), m = r.way.slice(0, 10);
  const g = P.cleanGame('pyramid', { n: r.n, day: 'junk', m: m.concat([[99, 'x'], 'r']), u: [0, 3, 3, 99, -1, 'a'], r: [['d'], 'd', [[0, 1]], [], [[3, 'x']]], t: -5 });
  same(g.r, [['d'], [[0, 1]]], 'undone turns: lists of moves');
  same(g.m, m, 'the legal moves, up to the first that is not');
  same(g.u, [0, 3]);
  same(g.day, ''); same(g.t, 0);
  yes(P.cleanGame('freecell', { n: 0 }) === null && P.cleanGame('golf', null) === null && P.cleanGame('tripeaks', { n: 2e6 }) === null, 'no deal, no game');
  const f = P.cleanGame('freecell', { n: 1, m: [[0, 1, 1], 'x', [1, 2]] });
  yes(f && f.n === 1, 'freecell with junk moves still loads');
  for (const id of IDS) for (let n = 1; n < 6; n++) same(P.dailyNo(id, '2026-12-0' + n), P.dailyNo(id, '2026-12-0' + n), 'daily is the same all day');
  yes(P.dailyNo('freecell', '2026-12-01') !== P.dailyNo('freecell', '2026-12-02'));
});

console.log(right + ' right in ' + ((Date.now() - t0) / 1000).toFixed(1) + 's');
