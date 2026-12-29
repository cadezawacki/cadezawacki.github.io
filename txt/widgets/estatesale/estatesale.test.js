// node txt/widgets/estatesale/estatesale.test.js — the rules of Estate Sale without a page
'use strict';
const G = require('./estatesale.js');
let right = 0, wrong = 0;
const ok = (v, label) => { if (v) { right++; console.log('ok    ' + label); } else { wrong++; console.log('WRONG ' + label); } };
const t0 = Date.now();
const NL = G.LEVELS.length;

// a player that bids by a rule of thumb: fac of what a lot is worth to it; push: how far it drives a rival who leans in
const player = (fac, push) => S => {
  const L = S.lot, me = S.seats[0], g = G.gain(S, 0, L, false), p = L.kind === 'fall' ? L.price : G.nextPrice(L), top = Math.min(me.cash, Math.floor(g * fac));
  if (L.kind === 'sealed') return g > 0 ? Math.min(me.cash, Math.floor(g * fac * 0.75)) : 0;
  if (L.kind === 'fall') return g > 0 && p <= top * 0.9 ? 'take' : null;
  if (!G.canBid(S, 0)) return null;
  if (g > 0 && p <= top && L.t > 250) return 'bid';
  if (push && g <= 0 && L.high > 0 && L.t > 300) { const t = G.tell(S, L.high); if ((t === 'want' || t === 'shy' || t === 'away') && p <= Math.min(push, me.cash / 3)) return 'bid'; }
  return null;
};
const cashSum = S => S.seats.reduce((a, s) => a + s.cash, 0);

// ---- every sale is sound: everybody has shapes, you have enough lots that fit
{
  let bad = [];
  for (let n = 1; n <= NL; n++) for (let t = 0; t < 4; t++) {
    const S = G.levelSale(n, { tries: t }), L = G.LEVELS[n - 1], me = S.seats[0];
    const fitting = S.lots.filter(l => l.items.some(id => me.shapes.some(sh => G.fits(sh, id)))).length;
    if (S.lots.length !== L.n || me.shapes.length !== L.s || S.seats.length !== L.r.length + 1 || fitting < Math.min(L.s, S.lots.length - 1) || S.seats.some(s => new Set(s.shapes).size !== s.shapes.length)) bad.push(n + '/' + t);
  }
  ok(!bad.length, 'every sale has its lots and shapes, and enough lots fit your shapes' + (bad.length ? ' (not: ' + bad.join(' ') + ')' : ''));
}
// ---- the same sale twice from the same seed
{
  const a = G.levelSale(12, { tries: 3 }), b = G.levelSale(12, { tries: 3 });
  G.playOut(a, G.goodBot); G.playOut(b, G.goodBot);
  ok(JSON.stringify(a.log) === JSON.stringify(b.log) && JSON.stringify(a.lots) === JSON.stringify(b.lots), 'a sale is the same from the same seed, bid for bid');
  ok(JSON.stringify(G.dailySale('2026-12-29').lots) === JSON.stringify(G.dailySale('2026-12-29').lots) && JSON.stringify(G.dailySale('2026-12-29').lots) !== JSON.stringify(G.dailySale('2026-12-30').lots), 'the daily sale is the same for everybody on a day, and another the next day');
}
// ---- money goes round: never made, never lost
{
  let bad = 0;
  for (let n = 1; n <= NL; n += 3) { const S = G.levelSale(n, { tries: 1 }), before = cashSum(S); G.playOut(S, G.goodBot); if (cashSum(S) !== before || S.seats.some(s => s.cash < 0)) bad++; }
  ok(!bad, 'money is only passed round, and nobody goes below $0');
  const S = G.levelSale(4, { tries: 0 }); G.startLot(S);
  const e = G.bid(S, 0); ok(e && e.p === S.lot.open && S.lot.high === 0, 'a bid at the opening price leads');
  let ev = []; for (let i = 0; i < 200 && !S.lot.done; i++) ev = ev.concat(G.step(S, 50));
  const r = S.lot.result;
  ok(r && r.e === 'sold' && r.paid.reduce((a, x) => a + x[1], 0) === r.price && r.paid.length === S.seats.length - 1, 'the price of a lot is split among all the others: ' + r.price + ' → ' + r.paid.map(x => x[1]).join('+'));
  ok(ev.some(x => x.e === 'once') && ev.some(x => x.e === 'twice'), 'going once, going twice, sold');
}
// ---- the clock of an open lot: a lot takes seconds, not minutes
{
  let longest = 0, total = 0, lots = 0;
  for (let n = 1; n <= NL; n++) { const S = G.levelSale(n, { tries: 2 }); G.startLot(S); let t = 0, guard = 40000; while (!S.over && guard--) { if (S.lot.done) { longest = Math.max(longest, t); total += t; lots++; t = 0; G.next(S); continue; } const a = G.naiveBot(S); if (S.lot.kind === 'sealed' && S.lot.sealed[0] == null && typeof a === 'number') G.seal(S, 0, a); else if (a === 'bid') G.bid(S, 0); else if (a === 'take') G.take(S, 0); G.step(S, 50); t += 50; } }
  ok(longest < 22000 && total / lots < 9000, 'a lot lasts ' + (total / lots / 1000).toFixed(1) + ' s on average, ' + (longest / 1000).toFixed(1) + ' s at most');
}
// ---- the kinds of lot
{
  let S = G.levelSale(8, { tries: 0 }); G.startLot(S); while (S.lot.kind !== 'fall') { S.lot.done = true; G.next(S); }
  const p0 = S.lot.price; G.step(S, 700); ok(S.lot.price < p0 || S.lot.done, 'the falling price falls');
  if (!S.lot.done) { const p = S.lot.price, c = S.seats[0].cash, e = G.take(S, 0); ok(e && e.k === 0 && S.seats[0].cash === c - p, 'take it at the price it has come down to'); } else ok(true, 'a rival took it first');
  S = G.levelSale(9, { tries: 0 }); G.startLot(S); while (S.lot.kind !== 'sealed') { S.lot.done = true; G.next(S); }
  S.lot.sealed = S.lot.sealed.map((x, k) => (k ? 3 + k : null)); const e = G.seal(S, 0, 20);
  ok(e && e.e === 'sold' && e.k === 0 && e.price === 20, 'sealed bids: the highest envelope pays what it says');
  S = G.levelSale(10, { tries: 0 }); const tw = S.lots.map((l, i) => [l, i]).filter(x => x[0].kind === 'twin');
  ok(tw.length === 2 && tw[0][0].items[0] === tw[1][0].items[0] && tw[0][0].half === 0 && tw[1][0].half === 1, 'a twin is split over two lots');
  S = G.levelSale(6, { tries: 0 }); const box = S.lots.find(l => l.kind === 'box');
  ok(box && box.hint && G.fits(box.hint, box.items[0]), 'a box tells one true thing about what is in it');
  S = G.levelSale(7, { tries: 0 }); ok(S.lots.some(l => l.kind === 'two' && l.items.length === 2), 'two things in one lot');
}
// ---- faces tell
{
  const S = G.levelSale(4, { tries: 0 }); G.startLot(S);
  let wants = 0, bored = 0;
  for (let i = 0; i < S.lots.length; i++) { S.seats.forEach((s, k) => { if (!k) return; const t = G.tell(S, k); if (S.lot.need[k] > 0 && (t === 'want' || t === 'shy' || t === 'away')) wants++; if (S.lot.need[k] <= 0 && !S.lot.pushing[k] && t === 'bored') bored++; }); S.lot.done = true; G.next(S); }
  ok(wants > 0 && bored > 0, 'a rival who wants a lot leans in (' + wants + '), one who doesn’t looks bored (' + bored + ')');
}
// ---- every sale can be won, through the real rules
{
  const ways = [[0.8, 4], [0.9, 4], [0.7, 0], [1, 7], [0.85, 0]];
  const found = [], none = [];
  for (let n = 1; n <= NL; n++) {
    let hit = null;
    for (let t = 0; t < 40 && !hit; t++) for (const w of ways) { const S = G.levelSale(n, { tries: t }); G.playOut(S, player(w[0], w[1])); if (G.place(S, 0, true) === 1) { hit = [t, w]; break; } }
    (hit ? found : none).push(n);
  }
  ok(!none.length, 'every one of the ' + NL + ' sales can be won' + (none.length ? ' (not: ' + none.join(' ') + ')' : ''));
}
// ---- a careless bidder doesn't win the later ones, a fair one wins some
{
  let wild = 0, good = 0, games = 0;
  for (let n = 10; n <= NL; n++) for (let t = 0; t < 6; t++) { games++; let S = G.levelSale(n, { tries: t }); G.playOut(S, G.wildBot); if (G.place(S, 0, true) === 1) wild++; S = G.levelSale(n, { tries: t }); G.playOut(S, G.goodBot); if (G.place(S, 0, true) === 1) good++; }
  ok(wild / games < 0.12, 'bidding on everything wins ' + Math.round(wild / games * 100) + '% of sales 10–' + NL);
  ok(good / games > 0.2, 'a fair player wins ' + Math.round(good / games * 100) + '% of them');
  let first = 0; for (let t = 0; t < 20; t++) { const S = G.levelSale(1, { tries: t }); G.playOut(S, G.naiveBot); if (G.place(S, 0, true) === 1) first++; }
  ok(first >= 18, 'the first sale is won by just bidding on what glows (' + first + ' of 20)');
}
// ---- stars
{
  const S = G.levelSale(3, { tries: 0 }); G.playOut(S, G.goodBot);
  const st = G.stars(S), f = G.filled(S.seats[0]), first = G.place(S, 0, true) === 1;
  ok(st === (first ? 1 + (f >= 2 ? 1 : 0) + (f === 3 ? 1 : 0) : 0), 'stars: first place, all shapes but one, the full set (' + st + ')');
}
// ---- the dealer run: money carried, tricks work
{
  const run = { seed: 'x', round: 2, cash: 17, trick: 'joker' }, S = G.runSale(run, {});
  ok(S.seats[0].cash === 17 && S.seats[0].shapes.includes('joker'), 'the run carries your money; the Joker shape is there');
  ok(G.fits('joker', S.lots[0].items[0]), 'the Joker takes anything');
  const P = G.runSale({ seed: 'x', round: 0, cash: 30, trick: 'purse' }, {}); ok(P.seats[0].cash === 42, 'the rich aunt gives $12');
  ok(G.runCash(1, 4, '') === 36 && G.runCash(1, 40, 'spy') === 36 && G.runCash(0, 0, '') === 30, 'a round\'s purse: base, up to $10 kept, less a trick');
}
// ---- what is kept: broken and old data
{
  const c = G.clean({});
  ok(c.v === 2 && !Object.keys(c.lv).length && c.run.best === 0, 'nothing kept → a clean start');
  const junk = [null, 7, 'x', [], { lv: 'x', run: [], d: 5 }, { lv: { 1: 9, 2: -1, 99: 3, x: 2, 3: '2' }, d: { 'bad': 1, '2026-12-01': { w: 'a' } } }];
  ok(junk.every(j => { try { const o = G.clean(j); return o && typeof o.lv === 'object' && Object.keys(o.lv).every(n => n >= 1 && n <= NL && o.lv[n] >= 1 && o.lv[n] <= 3); } catch (e) { return false; } }), 'broken data makes a sound state');
  const j = G.clean({ lv: { 1: 9, 2: -1, 99: 3, 3: '2' } }); ok(j.lv[1] === 3 && !j.lv[2] && !j.lv[99] && j.lv[3] === 2, 'stars are kept, sales that don’t exist fall away');
  const old = G.clean({ sales: { '1-1': { done: 1, goal: 1, tries: 2, best: 2, place: 1 }, '1-2': { done: 1 }, '2-3': { done: 1 }, '6-6': { done: 1 }, '1-4': { done: 0 } }, flags: { x: 1 }, shop: ['a'], read: { i1: 1 }, ends: {}, d: { '2026-12-20': { pts: 31, place: 2 } }, free: { played: 4, won: 1, best: 30 } });
  ok(old.lv[1] && old.lv[2] && old.lv[9] && !old.lv[4] && !old.lv[36] && Object.keys(old.lv).length === 3, 'the old campaign: sales played through count, the rest fall away');
  ok(old.d['2026-12-20'].w === 31 && old.run.played === 4, 'the old dailies and games played are kept');
  const a = { lv: { 1: 1, 2: 3 }, run: { best: 2, played: 5 }, d: { '2026-12-01': { w: 40, place: 1 } } }, b = { lv: { 1: 2, 3: 1 }, run: { best: 4, played: 3 }, d: { '2026-12-01': { w: 50, place: 2 } } };
  const ab = G.merge(a, b), ba = G.merge(b, a);
  ok(JSON.stringify(ab) === JSON.stringify(ba) && ab.lv[1] === 2 && ab.lv[2] === 3 && ab.lv[3] === 1 && ab.run.best === 4 && ab.d['2026-12-01'].w === 50, 'two devices merge to the better of both, either way round');
  ok(G.reach(G.clean({ lv: { 1: 1, 2: 2 } })) === 3 && G.reach(G.clean({})) === 1, 'the next sale to play is the first one not won');
}
console.log((Date.now() - t0) / 1000 + ' s');
console.log(right + ' right' + (wrong ? ', ' + wrong + ' wrong' : ''));
if (wrong) process.exitCode = 1;
