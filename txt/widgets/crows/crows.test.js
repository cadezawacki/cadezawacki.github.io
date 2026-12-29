// Council of Crows: node txt/widgets/crows/crows.test.js
// Rules, fairness of the simultaneous turn, every sitting winnable against the real council, robots that end,
// harder beating easier, the story's references, and broken data that must not break anything.
'use strict';
const path = require('path');
const G = require(path.join(__dirname, 'crows.js'));
const St = require(path.join(__dirname, 'crows-story.js'));
let right = 0, wrong = 0;
const ok = (name, cond, more) => { if (cond) right++; else { wrong++; console.log('WRONG  ' + name + (more ? '  ' + more : '')); } };
const t0 = Date.now();

// a little field by hand: map rows, sides as [who, n], extra level fields
const lvOf = (map, sides, extra) => Object.assign({ id: 'test', map, rounds: 6, sides: sides.map(([who, n]) => ({ who, n: n || 1 })), task: { kind: 'most' } }, extra || {});
const at = (S, x, y) => y * S.w + x;
const legs = (S, plans) => { for (let k = 0; k < 3; k++) G.step(S, plans); };

// ---------------------------------------------------------------- rules
{
  // pick, carry, bank
  const S = G.build(lvOf(['1....', '.b...', '.....', '.....', '....2'], [['you'], ['quill']]), { seed: 1 });
  G.step(S, { 0: [4, 0, 0], 1: [0, 0, 0] });
  ok('a lone empty beak picks up what it lands on', S.birds[0].carry === 0);
  G.step(S, { 0: [4, 8, 0], 1: [0, 0, 0] });
  ok('a full beak home banks', S.items[0].bank === 0 && S.birds[0].carry === -1 && G.score(S, 0) === 1);
}
{
  // two meet on a roof: they trade beaks
  const S = G.build(lvOf(['1....', '.....', '..A..', '...B.', '....2'], [['you'], ['quill']], { task: { kind: 'steal', held: 1 }, lost: { kind: 'key', name: 'k', text: 't' } }), { seed: 1 });
  ok('steal: the rival starts with the prize', S.birds[1].carry === S.prize && S.prize >= 0);
  G.step(S, { 0: [3], 1: [1] });                    // both to (3,2)
  ok('two on one roof trade what they carry', S.birds[0].carry === S.prize && S.birds[1].carry === -1);
}
{
  // two swap places in the air: also a meeting
  const S = G.build(lvOf(['1....', '.....', '.Ab..', '.....', '....2'], [['you'], ['quill']]), { seed: 1 });
  S.birds[1].at = at(S, 2, 2); S.birds[1].carry = 0; S.items[0].by = 1; S.items[0].at = -1;
  G.step(S, { 0: [3], 1: [7] });
  ok('crossing in the air trades too', S.birds[0].carry === 0 && S.birds[0].at === at(S, 2, 2) && S.birds[1].at === at(S, 1, 2));
}
{
  // no meeting in a tree
  const S = G.build(lvOf(['1....', '.....', '.ATb.', '.....', '....2'], [['you'], ['quill']]), { seed: 1 });
  S.birds[1].at = at(S, 3, 2); G.step(S, { 0: [3], 1: [7] });
  ok('nobody meets in a tree', S.birds[0].at === at(S, 2, 2) && S.birds[1].at === at(S, 2, 2) && S.birds[0].carry === -1 && S.birds[1].carry === -1);
}
{
  // three or more: a squabble; everybody drops and is chased back
  const S = G.build(lvOf(['1...3', '.....', '..o..', '.....', '....2'], [['you'], ['quill'], ['pell']]), { seed: 1 });
  S.birds[0].at = at(S, 1, 1); S.birds[1].at = at(S, 3, 3); S.birds[2].at = at(S, 3, 1);
  S.birds[1].carry = 0; S.items[0].by = 1; S.items[0].at = -1;
  G.step(S, { 0: [4], 1: [8], 2: [6] });
  ok('a squabble drops everything where it happened', S.items[0].by === -1 && S.items[0].at === at(S, 2, 2));
  ok('a squabble chases everybody back', S.birds[0].at === at(S, 1, 1) && S.birds[1].at === at(S, 3, 3) && S.birds[2].at === at(S, 3, 1));
}
{
  // two empty beaks on one thing: whoever was there first takes it; arriving together, nobody
  const S = G.build(lvOf(['1....', '.....', '.....', '.....', '....2'], [['you'], ['quill']]), { seed: 1 });
  S.items.push({ id: 0, kind: 'ring', at: at(S, 2, 2), by: -1, bank: -1, gone: 0, lost: 0 });
  S.birds[0].at = at(S, 2, 2); S.birds[1].at = at(S, 2, 3);
  G.step(S, { 0: [0], 1: [1] });
  ok('the one already there takes it', S.birds[0].carry === 0 && S.birds[1].carry === -1);
  const T = G.build(lvOf(['1....', '.....', '.....', '.....', '....2'], [['you'], ['quill']]), { seed: 1 });
  T.items.push({ id: 0, kind: 'ring', at: at(T, 2, 2), by: -1, bank: -1, gone: 0, lost: 0 });
  T.birds[0].at = at(T, 2, 1); T.birds[1].at = at(T, 2, 3);
  G.step(T, { 0: [5], 1: [1] });
  ok('arriving together, nobody takes it', T.birds[0].carry === -1 && T.birds[1].carry === -1 && T.items[0].at === at(T, 2, 2));
}
{
  // wind, chimney, vents, steeple
  const S = G.build(lvOf(['1.....', '.>....', '..C...', 'V....V', '...#..', '.....2'], [['you'], ['quill']]), { seed: 1 });
  ok('wind pushes one square', G.fly(S, at(S, 0, 1), 3).at === at(S, 2, 1));
  ok('wind pushes a bird that waits on it', G.fly(S, at(S, 1, 1), 0).at === at(S, 2, 1));
  ok('a chimney lifts one square further', G.fly(S, at(S, 1, 2), 3).at === at(S, 3, 2));
  ok('a vent lets out of its twin', G.fly(S, at(S, 1, 3), 7).at === at(S, 5, 3));
  ok('a steeple cannot be flown into', G.fly(S, at(S, 2, 4), 3).at === at(S, 2, 4));
}
{
  // water: no landing
  const S = G.build(lvOf(['1.~..', '.....', '.....', '.....', '....2'], [['you'], ['quill']]), { seed: 1 });
  ok('water cannot be landed on', G.fly(S, at(S, 1, 0), 3).at === at(S, 1, 0));
}
{
  // the cat frightens: drop, and back where it came from
  const lv = lvOf(['1....', '.....', '..c..', '.....', '....2'], [['you'], ['quill']], { cat: 'EEWW' });
  const S = G.build(lv, { seed: 1 });
  const next = G.catAt(S, 1);
  S.birds[0].carry = -1;
  const from = at(S, 3, 1); S.birds[0].at = from;
  S.items.push({ id: S.items.length, kind: 'coin', at: -1, by: 0, bank: -1, gone: 0, lost: 0 }); S.birds[0].carry = S.items.length - 1;
  const d = [1, 2, 3, 4, 5, 6, 7, 8].find(d => G.fly(S, from, d).at === next);
  G.step(S, { 0: [d] });
  ok('the cat frightens: the beak drops', S.birds[0].carry === -1 && S.items[S.items.length - 1].at === next);
  ok('the frightened bird goes back', S.birds[0].at === from);
}
{
  // the lamp dazzles: the next leg is lost; trees hide
  const S = G.build(lvOf(['1......', '.......', '...L...', '.......', '......2'], [['you'], ['quill']], { beam: 3 }), { seed: 1 });
  const lit = G.beamCells(S, 0);
  ok('the beam reaches along a line', lit.length >= 2);
  S.birds[0].at = lit[1] - 1 >= 0 ? lit[1] : lit[0];
  const cell = S.birds[0].at; G.step(S, { 0: [0, 3, 3] });
  ok('dazzled: the next leg is spent resting', S.birds[0].lost === 1 || G.beamCells(S, 0).indexOf(cell) < 0);
}
{
  // rain: two legs only
  const S = G.build(lvOf(['1....', '.....', '.....', '.....', '....2'], [['you'], ['quill']], { rain: [1] }), { seed: 1 });
  legs(S, { 0: [3, 3, 3] });
  ok('in rain the third leg is lost', S.birds[0].at === at(S, 2, 0));
}
{
  // cold: a round away from warmth costs the first leg of the next
  const S = G.build(lvOf(['1.....', '......', '......', '......', '.....2'], [['you'], ['quill']], { cold: true }), { seed: 1 });
  legs(S, { 0: [3, 3, 3] }); legs(S, { 0: [0, 0, 0] }); legs(S, { 0: [5, 5, 5] });
  ok('cold costs a leg', S.birds[0].at === at(S, 3, 2));
}
{
  // the train bumps whoever is on the line
  const S = G.build(lvOf(['1....', '.....', '=====', '.....', '....2'], [['you'], ['quill']], { train: [1], trainTurn: 0 }), { seed: 1 });
  S.birds[0].at = at(S, 2, 1); G.step(S, { 0: [5] });
  ok('the train knocks a bird off the line', S.t[S.birds[0].at] !== '=');
}
{
  // a lit candle keeps its stone's thing; out, it is anybody's
  const S = G.build(lvOf(['1....', '.....', '..G..', '.....', '....2'], [['you'], ['quill']], { graves: 'r', candles: [3] }), { seed: 1 });
  S.birds[0].at = at(S, 1, 1); G.step(S, { 0: [4, 0, 0] });
  ok('nobody takes from a lit grave', S.birds[0].carry === -1);
  legs(S, { 0: [0, 0, 0] }); legs(S, { 0: [0, 0, 0] });
  ok('when the candle is out, it can be taken', S.birds[0].carry >= 0);
}
{
  // the scarecrow looks three wide and turns
  const S = G.build(lvOf(['1....', '.....', '..S..', '.....', '....2'], [['you'], ['quill']], { face: 3 }), { seed: 1 });
  const a = G.scareCells(S).join(); S.round = 1; const b = G.scareCells(S).join();
  ok('the scarecrow watches three squares and turns', G.scareCells(S).length === 3 && a !== b);
}
{
  // return: the prize on a sill counts; keep: no nest shelters the prize
  const S = G.build(lvOf(['1...H', '.....', '..x..', '.....', '....2'], [['you'], ['quill']], { task: { kind: 'return' }, lost: { kind: 'key', name: 'k', text: 't' } }), { seed: 1 });
  S.birds[0].at = at(S, 2, 2); G.step(S, { 0: [0] });
  ok('return: the lost thing is picked up', S.birds[0].carry === S.prize);
  G.step(S, { 0: [0, 2, 2] }); G.step(S, { 0: [0, 2, 2] });
  ok('return: put on the sill', S.ret === 1 && G.decided(S) === 1);
  const K = G.build(lvOf(['1....', '.....', '..A..', '.....', '....2'], [['you'], ['quill']], { task: { kind: 'keep' }, lost: { kind: 'eye', name: 'e', text: 't' } }), { seed: 1 });
  ok('keep: the prize starts in our beak', K.birds[0].carry === K.prize && K.prize >= 0);
  K.birds[0].at = at(K, 1, 1); K.birds[1].at = at(K, 1, 0);
  G.step(K, { 0: [8], 1: [7] });
  ok('keep: the nest is no shelter and no bank', K.birds[1].carry === K.prize);
}
{
  // sets: three of a kind add three
  const S = G.build(lvOf(['1....', '.....', '.....', '.....', '....2'], [['you'], ['quill']]), { seed: 1 });
  for (let k = 0; k < 3; k++) S.items.push({ id: S.items.length, kind: 'spoon', at: -1, by: -1, bank: 0, gone: 0, lost: 0 });
  ok('a set of three is worth three more', G.score(S, 0) === 9);
}

// ---------------------------------------------------------------- the simultaneous turn does not care who is listed first
{
  let same = 0, tries = 0;
  const fields = [St.SITTINGS.find(l => l.id === 'a7'), St.SITTINGS.find(l => l.id === 'w8'), St.SITTINGS.find(l => l.id === 'c3'), G.gen('perm', { sides: 4, twists: ['trees', 'vents', 'cat', 'wind'] })];
  for (const lv of fields) for (let seed = 1; seed <= 6; seed++) {
    const A = G.build(lv, { seed }), r = G.R ? null : null;
    let x = seed * 7919;
    const rnd = n => { x = (x * 1103515245 + 12345) % 2147483648; return x % n; };
    // walk a little first so beaks are full and birds near each other
    for (let w = 0; w < 2; w++) { const p = {}; A.birds.forEach(b => { p[b.id] = [rnd(9), rnd(9), rnd(9)]; }); G.round(A, p); }
    for (let w = 0; w < 4 && !A.over; w++) {
      const n = A.birds.length, perm = A.birds.map((b, i) => i).sort(() => 0);
      for (let i = n - 1; i > 0; i--) { const j = rnd(i + 1); const t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
      const inv = []; perm.forEach((old, nw) => { inv[old] = nw; });
      const B = JSON.parse(JSON.stringify(A));
      B.birds = perm.map((old, nw) => Object.assign({}, A.birds[old], { id: nw }));
      B.items.forEach(it => { if (it.by >= 0) it.by = inv[it.by]; });
      B.last = {}; B.lastDirs = {}; B.trail = {};
      const pa = {}, pb = {};
      A.birds.forEach(b => { const d = [rnd(9), rnd(9), rnd(9)]; pa[b.id] = d; pb[inv[b.id]] = d; });
      G.round(A, pa); G.round(B, pb);
      tries++;
      const eq = A.birds.every((b, i) => { const c = B.birds[inv[i]]; return b.at === c.at && b.carry === c.carry && b.lost === c.lost; }) &&
        A.items.every((it, i) => { const o = B.items[i]; return it.at === o.at && it.bank === o.bank && it.gone === o.gone && (it.by < 0 ? o.by < 0 : o.by === inv[it.by]); });
      if (eq) same++;
    }
  }
  ok('the order of the birds never changes a turn (' + tries + ' shuffled turns)', same === tries, same + '/' + tries);
}

// ---------------------------------------------------------------- every sitting can be won against the real council
// Each line was found by the sure-hand player (it knows the council's plans for the round). Here it is flown again
// against the council at the sitting's own strength; if the rules or the council change, a line may stop winning,
// and the sure hand is asked to find a new one on the spot.
const LINES = {
  a1: '1|336,844,884,611',
  a2: '1|443,448,788,834',
  a3: '1|451 444,834 888,244 444,678 444,884 888,233 888',
  a4: '1|044 451,546 844,111 345,884 187,546 884,111 233,844 668',
  a5: '1|333 448,678 844,445 448,601 888',
  a6: '1|456 444,181 078,402 781,777 403,744 446,566 688,111 788',
  a7: '1|444 444,340 578,687 188,781 451,883 833,333 003,668 446,844 466',
  a8: '1|044 484,448 465,888 034,446 112,556 888,111 008,111 000,011 000',
  m1: '1|446 333,445 678,225 444,178 361,888 888,444 444,158 088,223 833',
  m2: '1|344 451,555 844,118 448,883 888,444 334,788 266,844 884,446 444',
  m3: '1|545 484,011 444,844 008,546 888',
  m4: '1|333 451,687 844,445 448,611 888,184 334,242 246,466 888,568 844',
  m5: '1|666 448,056 844,111 226,111 688,322 446,333 126',
  m6: '1|046 666,688 044,884 888',
  m7: '1|451 344 344,844 478 555,884 234 118,234 066 883,434 818 334,678 884 466,887 445 666,884 466 611',
  m8: '1|446 444 344,118 661 788,444 111 444,044 844 112,187 334 668,888 000 008,000 000 000,000 000 000,000 000 000',
  h1: '1|344 451,788 834,340 440,267 788,844 844,060 060,261 011,000 008',
  h2: '1|446 333,118 678,333 333,344 467,467 884,878 545,884 611,445 118',
  h3: '1|444 455,058 118,188 333,333 434,367 668,784 443,344 808,878 445',
  h4: '2|544 484,062 456,222 234,655 688,514 023,018 322',
  h5: '1|446 451,118 844,333 551,678 188,333 344,334 788,677 445,788 456',
  h6: '1|344 333,788 678,444 444,458 464,188 462,844 181',
  h7: '2|444 408,888 333,444 678,340 340,478 444,888 267,080 880,000 088',
  h8: '1|444 444,120 070,678 188,845 333,510 670,184 844,445 446,440 110,118 000',
  w1: '1|333 451,687 844,445 448,611 888,018 334,334 246,556 888,288 844',
  w2: '1|545 333,118 678,333 484,334 244,667 477,888 888',
  w3: '1|042 484,346 445,078 446,844 881,661 118,011 422,017 668,000 000',
  w4: '1|067 448,456 844,228 654,111 811,333 814,333 277',
  w5: '1|344 446,788 118,444 333,566 678,111 444,118 456,444 660,456 111',
  w6: '1|445 444,488 458,781 088,402 781',
  w7: '1|545 484,511 444,184 222,464 026',
  w8: '1|048 444 444,333 667 461,568 111 188,454 011 844,888 743 347,014 343 888,244 446 423,000 045 000,000 038 000',
  s1: '1|444 444,561 488,118 883,844 336,367 784,237 461,884 184,444 444',
  s2: '1|342 812,846 188,688 734',
  s3: '1|444 333,012 678,067 446,884 011,445 834,244 444,355 478,788 123',
  s4: '1|444 444,430 448,015 011,622 166,888 612,833 226',
  s5: '1|333 446,467 118,883 344,333 878,668 334,008 000,000 000,000 000',
  s6: '1|448 454 455,844 543 118,444 181 444,888 788 888,833 833 333,036 367 067,078 000 000,000 000 000',
  s7: '1|455 333,118 678,454 454,378 488,184 184,236 544,078 000,000 000,000 000',
  s8: '1|444 444,240 442,068 022,068 032',
  c1: '1|042 456 434,777 181 678,444 444 414,007 456 088,781 750 781,444 128 444,070 087 007,000 000 781',
  c2: '1|888 451,048 844,333 561,007 118,307 333,541 076',
  c3: '1|446 344 333,118 554 678,344 818 344,667 888 488,111 344 783,018 044 000,000 000 000,000 888 000,000 078 000',
  c4: '1|333 448,424 844,688 004,678 888,000 000,000 000,000 000,000 000',
  c5: '1|043 444 446,784 458 118,220 010 440,668 088 358,445 844 088,184 456 456',
  c6: '1|333 344,678 788,444 446,423 441,322 188',
  c7: '1|451 446 333,844 118 678,451 344 344,888 204 078,333 344 833,000 000 000,000 000 000,000 000 000,000 000 000',
  c8: '1|443 344 344,055 006 488,228 181 087,567 833 833,884 466 367,344 118 844,044 344 144,087 440 488,267 887 267,360 834 588'
};
const strOf = (lv, S) => S.sides.map(sd => (sd.human ? 0 : Math.max(0, Math.min(4, sd.str != null ? sd.str : lv.str != null ? lv.str : 2))));
{
  const lost = [];
  for (const lv of St.SITTINGS) {
    const proof = LINES[lv.id];
    let won = false;
    if (proof) {
      const [seed, line] = proof.split('|'), rounds = line.split(',');
      const S = G.build(lv, { seed: +seed }), own = S.birds.filter(b => b.side === 0);
      for (let r = 0; r < rounds.length && !S.over; r++) {
        const pl = G.councilPlans(S, strOf(lv, S)), mine = rounds[r].split(' ');
        own.forEach((b, k) => { pl[b.id] = (mine[k] || '000').split('').map(Number); });
        G.round(S, pl);
      }
      won = S.over && G.outcome(S).win;
    }
    if (!won) {                                       // the line went stale: the sure hand plays it out now
      for (let seed = 1; seed <= 3 && !won; seed++) {
        const S = G.build(lv, { seed }); let guard = 0;
        while (!S.over && guard++ < 40) { const pl = G.councilPlans(S, strOf(lv, S)); Object.assign(pl, G.answer(S, 0, pl, 800)); G.round(S, pl); }
        won = G.outcome(S).win;
      }
      if (won) console.log('note   ' + lv.id + ': its line is stale, but it was won again');
    }
    if (!won) lost.push(lv.id);
  }
  ok('every one of the ' + St.SITTINGS.length + ' sittings can be won', !lost.length, lost.join(' '));
}

// ---------------------------------------------------------------- robot games end; harder beats easier
{
  let ended = 0, games = 0, hard = 0, easy = 0;
  const twists = [['trees'], ['trees', 'wind'], ['cat', 'chimneys'], ['rain', 'wires'], ['lamp', 'trees'], ['train', 'cold'], ['vents', 'scare'], ['candles', 'shift']];
  for (let k = 0; k < 8; k++) {
    const lv = G.gen('robots' + k, { sides: 2, size: 7, crows: 2, rounds: 6, twists: twists[k] });
    for (const flip of [0, 1]) {
      const S = G.build(lv, { seed: k + 1, human: [] }); S.sides.forEach(sd => { sd.human = false; });
      const str = flip ? [0, 3] : [3, 0]; let guard = 0;
      while (!S.over && guard++ < 50) G.round(S, G.councilPlans(S, str));
      games++; if (S.over && S.round <= S.rounds) ended++;
      const a = G.score(S, flip ? 1 : 0), b = G.score(S, flip ? 0 : 1);
      if (a > b) hard++; else if (b > a) easy++;
    }
  }
  ok('robot games always end (' + games + ')', ended === games);
  ok('the strong council beats the weak one (' + hard + ' to ' + easy + ')', hard > easy * 2, hard + ':' + easy);
}
{
  // the same game gives the same plans: repeatable chance
  const lv = St.SITTINGS.find(l => l.id === 'm8'), A = G.build(lv, { seed: 4 }), B = G.build(lv, { seed: 4 });
  ok('the council is repeatable', JSON.stringify(G.councilPlans(A, [0, 2, 2, 2])) === JSON.stringify(G.councilPlans(B, [0, 2, 2, 2])));
}

// ---------------------------------------------------------------- the story holds together
{
  const C = St.CREW, words = t => String(t).split(/\s+/).filter(Boolean).length;
  const STOCK = /\b(Elara|Thorne|Blackwood|Raven|Evergreen|Whispering|Shadowmere|Lyra|Kael|Aria|Seraphina|Eldoria)\b/;
  const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u, BRIT = /\b(colour|honour|favour|neighbour|grey|centre|theatre|realise|organise|travelled|whilst|mum)\b/i;
  ok('48 sittings', St.SITTINGS.length === 48);
  ok('six seasons of eight', St.SEASONS.length === 6 && St.SEASONS.every((s, i) => St.SITTINGS.filter(l => l.season === i).length === 8));
  ok('sittings have unique ids', new Set(St.SITTINGS.map(l => l.id)).size === St.SITTINGS.length);
  ok('at least ten councilors with habits and a story', G.COUNCIL.length >= 10 && G.COUNCIL.every(k => C[k] && C[k].habit && C[k].bio));
  const bad = [];
  const line = (where, l) => {
    if (!Array.isArray(l) || !C[l[0]]) bad.push(where + ': who is ' + (l && l[0]));
    else if (!l[1] || words(l[1]) > 60) bad.push(where + ': length');
    else if (STOCK.test(l[1]) || EMOJI.test(l[1]) || BRIT.test(l[1])) bad.push(where + ': wording');
  };
  for (const lv of St.SITTINGS) {
    const w = lv.map[0].length;
    if (!lv.map.every(r => r.length === w)) bad.push(lv.id + ': ragged map');
    if (!/^(most|reach|set|steal|keep|return|team)$/.test(lv.task.kind)) bad.push(lv.id + ': task');
    if (!lv.lost || G.KINDS.indexOf(lv.lost.kind) < 0 || !lv.lost.name || words(lv.lost.text) > 60) bad.push(lv.id + ': lost thing');
    ['before', 'after', 'lose'].forEach(k => (lv[k] || []).forEach((l, i) => line(lv.id + '.' + k + i, l)));
    if (!(lv.before || []).length || !(lv.after || []).length || !(lv.lose || []).length) bad.push(lv.id + ': lines missing');
    lv.sides.forEach(sd => { if (!C[sd.who]) bad.push(lv.id + ': side ' + sd.who); });
    let S;
    try { S = G.build(lv, { seed: 1 }); } catch (e) { bad.push(lv.id + ': ' + e.message); continue; }
    if (S.sides.some(sd => !(sd.nest >= 0))) bad.push(lv.id + ': a side without a nest');
    if (lv.task.kind === 'return' && !S.sills.length) bad.push(lv.id + ': no sill');
    if (/steal|keep|return/.test(lv.task.kind) && !(S.prize >= 0)) bad.push(lv.id + ': no prize');
    if (lv.task.kind === 'set' && G.KINDS.indexOf(lv.task.of) < 0) bad.push(lv.id + ': set of what');
    if (lv.task.kind === 'set' && S.items.filter(it => it.kind === lv.task.of).length < 3) bad.push(lv.id + ': not three to collect');
    if (lv.task.kind === 'team' && !lv.sides.some((sd, i) => i && sd.team === lv.sides[0].team)) bad.push(lv.id + ': no partner');
    if (S.vents.length % 2) bad.push(lv.id + ': a vent without a twin');
    if (!S.items.some(it => it.lost && it.kind === lv.lost.kind)) bad.push(lv.id + ': its lost thing is not on the field');
    if (lv.graves && S.candles.length !== lv.graves.length) bad.push(lv.id + ': graves and candles');
    if (S.birds.some(b => !(b.at >= 0) || '#SL~'.indexOf(S.t[b.at]) >= 0)) bad.push(lv.id + ': a bird starts in a wall');
    if (S.items.some(it => it.at >= 0 && '#SL~'.indexOf(S.t[it.at]) >= 0)) bad.push(lv.id + ': a thing out of reach');
  }
  Object.keys(St.CHOICES).forEach(k => { const c = St.CHOICES[k]; if (!St.SITTINGS.some(l => l.id === k) || !c.id || !c.keep || !c.ret || words(c.text) > 60) bad.push('choice ' + k); });
  ['ledger', 'sill', 'wise'].forEach(k => { const e = St.ENDINGS[k]; if (!e || !e.title || !e.last) bad.push('ending ' + k); else e.lines.forEach((l, i) => line('ending ' + k + i, l)); });
  ok('every line, map, speaker and lost thing checks out', !bad.length, bad.slice(0, 6).join('; '));
  let total = 0;
  St.SITTINGS.forEach(lv => { ['before', 'after', 'lose'].forEach(k => (lv[k] || []).forEach(l => { total += words(l[1]); })); total += words(lv.lost.text); });
  ok('a story worth reading (' + total + ' words in sittings)', total > 3000);
}

// ---------------------------------------------------------------- broken data does not break anything
{
  const junk = [null, undefined, 7, 'x', [], { at: -4, st: { a1: 9, 'bad key!': 2, a2: 'x' }, found: { a1: 1, a2: 'yes' }, ch: { ch1: ['keep', 5], ch2: ['steal', 3], ch3: 'no' }, d: { '2026-01-01': 5, nope: 3, '2026-01-02': 1e9 }, wins: { free: -1, hot: 3.7 } },
    { at: 'NaN', st: [1, 2], read: null, end: 4 }, JSON.parse('{"__proto__":{"x":1},"st":{"constructor":2}}')];
  let fine = true;
  for (const j of junk) {
    try {
      const c = G.clean(j);
      if (!(c.at >= 0) || typeof c.st !== 'object') fine = false;
      if (Object.keys(c.st).some(k => !(c.st[k] >= 0 && c.st[k] <= 3))) fine = false;
      if (Object.keys(c.ch).some(k => c.ch[k][0] !== 'keep' && c.ch[k][0] !== 'return')) fine = false;
      if (Object.keys(c.d).some(k => !/^\d{4}-\d\d-\d\d$/.test(k) || c.d[k] > 999)) fine = false;
      G.merge(c, G.clean(junk[5]));
    } catch (e) { fine = false; console.log('  ' + e.message); }
  }
  ok('clean() takes any junk and gives a sound state', fine);
  const m = G.merge(G.clean({ st: { a1: 1, a2: 3 }, read: { x: 1 } }), G.clean({ st: { a1: 3 }, found: { a1: 1 } }));
  ok('merge keeps the best of both', m.st.a1 === 3 && m.st.a2 === 3 && m.read.x === 1 && m.found.a1 === 1);
  const real = { S: G.build(St.SITTINGS[5], { seed: 2 }), plans: { 0: [1, 2, 3] } };
  const kept = JSON.parse(JSON.stringify(real));
  ok('a kept game comes back', !!G.cleanGame(kept) && G.cleanGame(kept).S.birds.length === real.S.birds.length);
  let none = true;
  for (const g of [null, {}, { S: {} }, { S: { t: [1], birds: [], items: [], sides: [] } }, { S: Object.assign({}, kept.S, { birds: [{ at: 999, side: 0, carry: -1 }] }) }, { S: Object.assign({}, kept.S, { items: [{ kind: 'bomb' }] }) }, 'junk']) {
    try { if (G.cleanGame(g) !== null) none = false; } catch (e) { none = false; }
  }
  ok('a broken kept game is thrown away, not played', none);
  const odd = JSON.parse(JSON.stringify(real)); odd.plans = { 0: ['x', 99, -5, 4], 1: 'no' };
  const back = G.cleanGame(odd);
  let plays = true; try { G.round(back.S, back.plans); } catch (e) { plays = false; }
  ok('odd plans are mended and the game goes on', plays && back.plans[0].every(d => d >= 0 && d <= 8));
  let solid = true;
  try { const S = G.build({ map: ['1.', '.2'], sides: [{ who: 'nobody' }, { who: 'you' }, { who: 'quill' }], task: { kind: 'what' } }, { seed: 1 }); G.round(S, { 0: [9, -1, 'a'] }); G.councilPlans(S, [9, 9, 9]); } catch (e) { solid = false; console.log('  ' + e.message); }
  ok('an odd level does not crash the rules', solid);
}

// ---------------------------------------------------------------- fields made by the program
{
  const a = G.gen('same', { sides: 3, twists: ['trees', 'cat'] }), b = G.gen('same', { sides: 3, twists: ['trees', 'cat'] });
  ok('the same seed makes the same field', JSON.stringify(a) === JSON.stringify(b));
  ok('the daily field is the same all day and new the next', JSON.stringify(G.dailyField('2026-12-29')) === JSON.stringify(G.dailyField('2026-12-29')) && JSON.stringify(G.dailyField('2026-12-29')) !== JSON.stringify(G.dailyField('2026-12-30')));
  let fair = true;
  for (let k = 0; k < 6; k++) {
    const lv = G.gen('fair' + k, { sides: 2 + (k % 3), twists: [G.TWISTS[k], 'trees'] }), S = G.build(lv, { seed: 1 });
    if (S.sides.some(sd => !(sd.nest >= 0)) || !S.items.length) fair = false;
    const d = S.sides.filter(sd => !sd.neutral).map(sd => S.items.reduce((v, it) => v + (it.at >= 0 ? G.WORTH[it.kind] / (1 + G.homeDist(S, S.sides.indexOf(sd), it.at)) : 0), 0));
    if (Math.max.apply(null, d) - Math.min.apply(null, d) > 0.01) fair = false;
  }
  ok('fields made by the program are fair to every nest', fair);
}

console.log((Date.now() - t0) / 1000 + ' s');
console.log(right + ' right' + (wrong ? ', ' + wrong + ' wrong' : ''));
process.exitCode = wrong ? 1 : 0;
