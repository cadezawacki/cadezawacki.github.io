/* Estate Sale: bid on a dead town's junk for a secret collection. Every winning bid is divided among the losers,
 * so money goes round: pushing a rival up pays you, winning cheap makes no enemies, and watching what the others
 * want is half of the game. Formats: open (going, going, gone), sealed, Dutch clock, once around, candle; lots:
 * single, mystery box, lot of three with one under a cloth, reserve, a look in a rival's notebook.
 * The rules, the bidders' minds and the sales need no page: node txt/widgets/estatesale/estatesale.test.js
 * Things: estatesale-items.js; drawings: estatesale-art.js; people, houses and story: estatesale-story.js */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;
  const ITEMS = NODE ? require('./estatesale-items.js') : null;

  // =========================================================================
  // Chance that can be kept: the state is one number, so a sale can be saved in the middle
  // =========================================================================
  const seedOf = s => (typeof s === 'number' ? s >>> 0 : K.hash(String(s)) >>> 0) || 1;
  function rnd(S) { let t = (S.r = (S.r + 0x6D2B79F5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const rint = (S, n) => Math.floor(rnd(S) * n);
  const rpick = (S, l) => l[rint(S, l.length)];
  function rshuffle(S, l) { for (let i = l.length - 1; i > 0; i--) { const j = rint(S, i + 1); const x = l[i]; l[i] = l[j]; l[j] = x; } return l; }
  const gauss = S => (rnd(S) + rnd(S) + rnd(S) - 1.5) / 0.75;          // about -2 … 2

  // =========================================================================
  // Collections
  // =========================================================================
  let DB = ITEMS;                                     // set by use() in the page
  const T = (id, name, test, short) => ({ id, name, test, short: short || name });
  const year = it => (it.t.fake ? it.real : it.y);
  const THEMES = [
    T('handle', 'Everything with a handle', it => !!it.t.handle, 'Handles'),
    T('blue', 'Anything blue', it => it.c === 'blue', 'Blue'),
    T('red', 'Anything red', it => it.c === 'red', 'Red'),
    T('green', 'Green, or yellow', it => it.c === 'green' || it.c === 'yellow', 'Green & yellow'),
    T('white', 'White things', it => it.c === 'white', 'White'),
    T('silver', 'Silver, or silvery', it => it.c === 'silver' || it.m === 'silver', 'Silvery'),
    T('pair', 'Things that come in pairs', it => !!it.t.pair, 'Pairs'),
    T('fake', 'Things that lie about their age', it => !!it.t.fake, 'Liars'),
    T('noise', 'Things that make a noise', it => !!it.t.noise, 'Noisy'),
    T('light', 'Things that give light', it => !!it.t.light, 'Light'),
    T('water', 'Things that hold water', it => !!it.t.water, 'Vessels'),
    T('face', 'Things with a face', it => !!it.t.face, 'Faces'),
    T('words', 'Things with words on them', it => !!it.t.words, 'Words'),
    T('pocket', 'Fits in a pocket', it => !!it.t.pocket, 'Pocket'),
    T('round', 'Round things', it => !!it.t.round, 'Round'),
    T('kitchen', 'From the kitchen', it => !!it.t.kitchen, 'Kitchen'),
    T('toy', 'Children’s things', it => !!it.t.toy, 'Childhood'),
    T('animal', 'Animals, in any form', it => !!it.t.animal, 'Animals'),
    T('glass', 'Made of glass', it => it.m === 'glass', 'Glass'),
    T('brass', 'Brass and gold', it => it.m === 'brass' || it.c === 'gold' || !!it.t.gold, 'Brass'),
    T('wood', 'Made of wood', it => it.m === 'wood', 'Wood'),
    T('old', 'Truly older than 1920', it => year(it) < 1920, 'Pre-1920'),
    T('music', 'Music in it somewhere', it => !!it.t.music, 'Music'),
    T('time', 'Things that keep time', it => !!it.t.time, 'Time'),
    T('soft', 'Paper and cloth', it => it.m === 'paper' || it.m === 'cloth', 'Paper & cloth')
  ];
  for (let h = 1; h <= 6; h++) THEMES.push(T('h' + h, 'Belonged to ' + ['', 'Hollis Ostrander', 'Bunny Kowalczyk', 'the Pruitts', 'the Vances', 'Cordelia Hume', 'Arvid Lindqvist'][h], it => it.h === h, ['', 'Ostrander', 'Kowalczyk', 'Pruitt', 'Vance', 'Hume', 'Lindqvist'][h]));
  const TH = {}; THEMES.forEach(t => { TH[t.id] = t; });
  const item = id => DB.byId[id];
  const fits = (th, id) => !!(TH[th] && item(id) && TH[th].test(item(id)));

  // Points of a collection: every thing in it its grade, and the n-th one n more
  function points(th, ids) {
    let q = 0, n = 0;
    ids.forEach(id => { if (fits(th, id)) { n++; q += item(id).q; } });
    return { n, q, pts: q + n * (n + 1) / 2 };
  }
  const gain = (th, have, add) => points(th, have.concat(add)).pts - points(th, have).pts;
  const est = ids => { let a = 0, b = 0; ids.forEach(id => { const q = item(id).q; a += q * 6 - 2; b += q * 9 + 2; }); return [a, b]; };
  const GUESS = 2;                                    // points for each rival's collection guessed right
  const CASH_PT = 10;                                 // dollars to a point at the end

  // =========================================================================
  // The people's ways: how they bid (story file gives faces and voices)
  // agg: pays more, jumps; push: drives others up; bluff: bids on what it does not want; snipe: waits for "twice";
  // patience: holds out on the clock; like: collections it is drawn to
  // =========================================================================
  const WAYS = {
    tamblyn: { agg: 0.3, push: 0.4, bluff: 0.3, snipe: 0.95, patience: 0.8, like: ['old', 'brass', 'silver', 'time'] },
    gosk: { agg: 0.5, push: 0.95, bluff: 0.5, snipe: 0.1, patience: 0.4, like: ['white', 'face', 'kitchen', 'pair'] },
    merle: { agg: 0.6, push: 0.3, bluff: 0.1, snipe: 0.2, patience: 0.3, like: ['wood', 'handle', 'noise'], twin: 'earl' },
    earl: { agg: 0.6, push: 0.3, bluff: 0.1, snipe: 0.2, patience: 0.3, like: ['wood', 'handle', 'kitchen'], twin: 'merle' },
    toby: { agg: 0.7, push: 0, bluff: 0, snipe: 0.1, patience: 0.2, like: ['toy', 'music', 'animal', 'noise'] },
    agnes: { agg: 0.2, push: 0.1, bluff: 0.05, snipe: 0.4, patience: 0.9, like: ['kitchen', 'soft', 'light', 'white'], cap: 12 },
    ines: { agg: 0.4, push: 0.3, bluff: 0.2, snipe: 0.5, patience: 0.7, like: ['face', 'glass', 'pocket'], odd: 1 },
    clyde: { agg: 0.95, push: 0.4, bluff: 0.3, snipe: 0, patience: 0.1, like: ['iron', 'wood', 'handle', 'noise'], jump: 1 },
    penny: { agg: 0.5, push: 0.6, bluff: 0.7, snipe: 0.5, patience: 0.6, like: ['old', 'fake', 'glass', 'words'] },
    brisbois: { agg: 0.35, push: 0.2, bluff: 0.1, snipe: 0.7, patience: 0.5, like: ['kitchen', 'light', 'round', 'pair'], slow: 1 },
    gus: { agg: 0.7, push: 0.2, bluff: 0.3, snipe: 0.2, patience: 0.2, like: ['red', 'noise', 'words', 'animal'], moody: 1 },
    wanda: { agg: 0.25, push: 0.1, bluff: 0, snipe: 0.6, patience: 0.6, like: ['words', 'soft', 'music', 'pocket'], shy: 1 },
    bud: { agg: 0.6, push: 0.2, bluff: 0.1, snipe: 0.3, patience: 0.4, like: ['brass', 'silver', 'old', 'handle'], stubborn: 1 },
    lorraine: { agg: 0.4, push: 0.5, bluff: 0.4, snipe: 0.4, patience: 0.5, like: ['glass', 'light', 'white', 'round'], insider: 1 },
    kenji: { agg: 0.35, push: 0.3, bluff: 0.2, snipe: 0.6, patience: 0.85, like: ['time', 'music', 'noise', 'brass'] },
    arvid: { agg: 0.3, push: 0, bluff: 0, snipe: 0.5, patience: 0.7, like: ['time', 'h6', 'wood', 'noise'] }
  };
  const PEOPLE = Object.keys(WAYS);
  // How sharp a mind is: 0 easygoing, 1 fair, 2 sharp
  const MIND = [
    { noise: 0.32, infer: 0, push: 0, deny: 0, shade: 0.75, d: 0.85 },
    { noise: 0.15, infer: 0.6, push: 0.5, deny: 0.3, shade: 0.82, d: 0.95 },
    { noise: 0.06, infer: 1, push: 1, deny: 1, shade: 0.9, d: 1 }
  ];
  const FORMATS = ['open', 'sealed', 'dutch', 'once', 'candle'];
  const KINDS = ['single', 'mystery', 'three', 'reserve', 'notebook'];
  const HINTS = ['handle', 'water', 'noise', 'words', 'pocket', 'round', 'kitchen', 'light', 'face', 'pair'];

  // =========================================================================
  // A sale: o = { seed, seats: [{ who, human, str, theme, name }], lots, formats, kinds, house, mix (other houses' share),
  //   fixed: [ids], story: id, cash, calm, themes: { who: theme }, pool }
  // =========================================================================
  function makeSale(o) {
    const S = { r: seedOf(o.seed || 'sale') };
    const N = o.seats.length, house = o.house || 0;
    const usable = th => !/^h\d$/.test(th) || house === 0 || +th[1] === house;
    // the things there are to sell
    let pool = DB.items.filter(it => !it.story && (house ? it.h === house || it.h === 0 : true));
    if (o.pool) pool = o.pool.map(item).filter(Boolean);
    if (house) { const home = pool.filter(it => it.h === house), other = pool.filter(it => it.h !== house); rshuffle(S, other); pool = home.concat(other.slice(0, Math.round(home.length * (o.mix == null ? 0.8 : o.mix)))); }
    const fixed = (o.fixed || []).concat(o.story ? [o.story] : []);
    // collections: given, a favorite, or any that this pool can fill
    const taken = {}, themes = [];
    const enough = th => pool.filter(it => TH[th].test(it)).length >= 6;
    o.seats.forEach((s, i) => {
      let th = s.theme || (o.themes && o.themes[s.who]);
      if (!th || taken[th]) {
        const w = WAYS[s.who], fav = w ? w.like.filter(x => TH[x] && !taken[x] && usable(x) && enough(x)) : [];
        const any = THEMES.map(t => t.id).filter(x => !taken[x] && usable(x) && enough(x) && (house || !/^h/.test(x) || true));
        th = fav.length && rnd(S) < 0.6 ? rpick(S, fav) : rpick(S, any);
      }
      taken[th] = 1; themes[i] = th;
    });
    // candidates shown in the notebook: the real ones and two more
    const decoys = rshuffle(S, THEMES.map(t => t.id).filter(x => !taken[x] && usable(x) && enough(x))).slice(0, 2);
    const cands = rshuffle(S, themes.concat(decoys));
    // the lots: each collection gets its share, then chance
    const L = o.lots || 8, kinds = o.kinds || ['single'], fmts = o.formats || ['open'];
    const plan = [];
    for (let i = 0; i < L; i++) plan.push({ kind: 'single', f: fmts[0] });
    // which lot is what kind: the first is always plain; others take turns
    const extra = kinds.filter(k => k !== 'single');
    const slots = rshuffle(S, Array.from({ length: L - 1 }, (x, i) => i + 1));
    extra.forEach((k, j) => { const at = slots[j]; if (at != null) plan[at].kind = k; });
    if (o.extraKinds) { let j = extra.length; o.extraKinds.forEach(k => { const at = slots[j++]; if (at != null) plan[at].kind = k; }); }
    const fs = fmts.slice(1);
    const fslots = rshuffle(S, Array.from({ length: L - 1 }, (x, i) => i + 1));
    fs.forEach((f, j) => { if (fslots[j] != null) plan[fslots[j]].f = f; });
    if (fmts.length > 1) for (let i = 1; i < L; i++) if (!fs.includes(plan[i].f) && rnd(S) < 0.35) plan[i].f = rpick(S, fmts);
    if (o.lastFormat) plan[L - 1].f = o.lastFormat;
    // how many things are needed
    const need = plan.reduce((a, p) => a + (p.kind === 'three' ? 3 : p.kind === 'notebook' ? 0 : 1), 0);
    const chosen = fixed.slice(), avail = rshuffle(S, pool.filter(it => !fixed.includes(it.id)));
    const cover = th => chosen.filter(id => fits(th, id)).length;
    const want = Math.max(3, Math.min(5, Math.round(need * 0.42)));
    // give every collection about `want` things, the poorest first
    for (let round = 0; round < 60 && chosen.length < need; round++) {
      const poor = themes.slice().sort((a, b) => cover(a) - cover(b))[0];
      if (cover(poor) >= want) break;
      const k = avail.findIndex(it => TH[poor].test(it));
      if (k < 0) break;
      chosen.push(avail.splice(k, 1)[0].id);
    }
    while (chosen.length < need && avail.length) chosen.push(avail.shift().id);
    // story and fixed things go where the plan wants singles; the rest shuffled
    const loose = rshuffle(S, chosen.filter(id => !fixed.includes(id)));
    const lots = [];
    const storyAt = o.storyAt != null ? o.storyAt : L - 1 - rint(S, Math.min(3, L - 1));
    plan.forEach((p, i) => {
      const lot = { f: p.f, kind: p.kind, items: [] };
      if (p.kind === 'notebook') { lot.f = p.f === 'dutch' || p.f === 'candle' ? 'open' : p.f; }
      else if (p.kind === 'three') { for (let k = 0; k < 3; k++) lot.items.push(loose.length ? loose.pop() : fixed.pop()); }
      else lot.items.push(i === storyAt && o.story ? o.story : loose.length ? loose.pop() : fixed.filter(x => x !== o.story).pop() || o.story);
      lot.items = lot.items.filter(Boolean);
      if (p.kind === 'mystery') lot.hint = hintFor(S, lot.items[0]);
      if (p.kind === 'reserve') { const e = est(lot.items); lot.reserve = Math.round(e[0] + (e[1] - e[0]) * (0.3 + rnd(S) * 0.5)); }
      if (lot.items.includes(o.story) && (p.kind === 'mystery' || p.kind === 'three')) { lot.kind = 'single'; delete lot.hint; }
      if (!lot.items.length && p.kind !== 'notebook') lot.kind = 'notebook';
      lots.push(lot);
    });
    // a fixed thing left over (never: but be safe) goes at the end
    fixed.forEach(id => { if (!lots.some(l => l.items.includes(id))) lots.push({ f: 'open', kind: 'single', items: [id] }); });
    const cash = o.cash || 100;
    const seats = o.seats.map((s, i) => ({ who: s.who, human: !!s.human, str: s.str == null ? 1 : s.str, theme: themes[i], name: s.name || '', cash: s.cash || cash, robot: s.robot || null }));
    Object.assign(S, {
      v: 2, id: o.id || '', seats, cands, lots, i: 0, calm: !!o.calm, house,
      cash: seats.map(s => s.cash), won: seats.map(() => []), mood: seats.map(() => 0), grudge: seats.map(() => seats.map(() => 0)),
      bel: seats.map((s, i) => seats.map((x, j) => (i === j ? null : flat(cands.filter(c => c !== s.theme))))),
      peek: seats.map(() => []), guess: seats.map(() => ({})), seen: seats.map(() => ({})), log: [], lot: null, over: false, want: o.want || {}, big: seats.map(() => 0)
    });
    return S;
  }
  function hintFor(S, id) {
    const it = item(id), ok = HINTS.filter(h => it.t[h]);
    if (ok.length) return 't:' + rpick(S, ok);
    return rnd(S) < 0.5 ? 'c:' + it.c : 'm:' + it.m;
  }
  const hintTest = (h, it) => { const [a, b] = h.split(':'); return a === 't' ? !!it.t[b] : a === 'c' ? it.c === b : it.m === b; };
  const HINTWORD = { handle: 'something with a handle', water: 'something that holds water', noise: 'something that makes a noise', words: 'something with words on it', pocket: 'something small', round: 'something round', kitchen: 'something from the kitchen', light: 'something that gives light', face: 'something with a face', pair: 'two of something' };
  const hintText = h => { const [a, b] = h.split(':'); return a === 't' ? HINTWORD[b] : a === 'c' ? 'something ' + b : 'something made of ' + b; };
  function flat(list) { const o = {}; list.forEach(c => { o[c] = 1 / list.length; }); return o; }

  // =========================================================================
  // What a lot is worth to somebody
  // =========================================================================
  const N_ = S => S.seats.length;
  const rate = S => CASH_PT * (N_(S) - 1) / N_(S);           // break-even dollars for one point
  // points a theme would gain from a lot, the hidden part as what it might be
  const hidCache = {};
  function chanceOf(th, test) {
    const k = th + '|' + test; if (k in hidCache) return hidCache[k];
    const pool = DB.items.filter(it => !it.story && (test === '*' || hintTest(test, it)));
    return (hidCache[k] = pool.length ? pool.filter(it => TH[th].test(it)).length / pool.length : 0);
  }
  function lotGain(S, th, have, lot, know) {
    if (lot.kind === 'notebook') return 0;
    let ids = lot.items;
    if (!know && lot.kind === 'mystery') { const p = chanceOf(th, lot.hint); const base = points(th, have); return p * (2 + base.n + 1); }
    if (!know && lot.kind === 'three') { const shown = ids.slice(0, 2), base = gain(th, have, shown), p = chanceOf(th, '*'); return base + p * (2 + points(th, have.concat(shown)).n + 1); }
    return gain(th, have, ids);
  }
  // what is left to come that this theme wants: keeps some money back for it
  function ahead(S, th, have) { let g = 0; for (let i = S.i + 1; i < S.lots.length; i++) g += lotGain(S, th, have, S.lots[i], false); return g; }

  // A mind's dollars for the lot now (its own want), without the noise
  function worth(S, k, lot) {
    const s = S.seats[k], w = WAYS[s.who] || {}, m = MIND[s.str] || MIND[1];
    let pts = lotGain(S, s.theme, S.won[k], lot, w.insider);
    if (lot.kind === 'notebook') {
      // a look is worth the guesses it makes sure
      let unsure = 0; S.bel[k].forEach((b, j) => { if (b) unsure = Math.max(unsure, 1 - Math.max(...Object.values(b))); });
      pts = GUESS * unsure * (s.str === 0 ? 0.6 : 1);
    }
    let v = pts * rate(S) * m.d * (1 + (w.agg || 0) * 0.18) * (1 + S.mood[k] * 0.12);
    if (S.want && S.want[k] && lot.items.includes(S.want[k].id)) v += S.want[k].add;
    // hold money back for what is still to come
    const later = ahead(S, s.theme, S.won[k]) * rate(S) * 0.5;
    const free = S.cash[k] - Math.min(S.cash[k] * 0.6, later * 0.5);
    v = Math.min(v, Math.max(free, v * 0.6));
    return Math.max(0, v);
  }
  // what k believes j would pay for the lot
  function guessWorth(S, k, j, lot) {
    const b = S.bel[k][j]; if (!b) return 0;
    let v = 0;
    Object.keys(b).forEach(th => { if (b[th] > 0.01) v += b[th] * lotGain(S, th, S.won[j], lot, false) * rate(S); });
    return Math.min(v, S.cash[j]);
  }
  function lead(S, k) {                                         // who k thinks is ahead, and by how much
    let best = -1, bv = -1e9;
    S.seats.forEach((s, j) => { if (j === k) return; const b = S.bel[k][j]; let p = 0; Object.keys(b).forEach(th => { p += b[th] * points(th, S.won[j]).pts; }); p += S.cash[j] / CASH_PT; if (p > bv) { bv = p; best = j; } });
    const mine = points(S.seats[k].theme, S.won[k]).pts + S.cash[k] / CASH_PT;
    return { j: best, by: bv - mine };
  }

  // The limits of every mind for this lot: { own, top (push target), deny }
  function limits(S) {
    const lot = S.lot;
    S.seats.forEach((s, k) => {
      if (s.human && !s.robot) return;
      const m = MIND[s.str] || MIND[1], w = WAYS[s.who] || {};
      let own = worth(S, k, lot) * (1 + gauss(S) * m.noise);
      if (w.cap && !S.big[k] && own > w.cap) { if (rnd(S) < 0.25 && own > 18) S.big[k] = 1; else own = w.cap; }        // Sister Agnes, mostly
      own = Math.max(0, Math.min(S.cash[k], Math.round(own)));
      let push = 0, deny = 0;
      if (m.push && lot.kind !== 'notebook') {
        let top = 0; S.seats.forEach((x, j) => { if (j !== k) top = Math.max(top, guessWorth(S, k, j, lot) * (1 + 0.08 * S.grudge[k][j])); });
        push = top * (0.35 + 0.45 * (w.push || 0)) * m.push;
      }
      if (m.deny) { const l = lead(S, k); if (l.by > 4) deny = guessWorth(S, k, l.j, lot) * 0.7 * m.deny; }
      // bluff: a little interest in what it does not want, to be read wrongly
      let bluff = 0;
      if (own < 4 && rnd(S) < (w.bluff || 0) * 0.3 && lot.kind !== 'notebook') bluff = Math.round(est(lot.items)[0] * (0.4 + rnd(S) * 0.4));
      lot.lim[k] = { own, push: Math.round(Math.min(S.cash[k] * 0.5, push)), deny: Math.round(Math.min(S.cash[k] * 0.6, deny)), bluff, shade: m.shade + (w.patience || 0) * 0.06 - 0.03 + gauss(S) * 0.03 };
    });
  }
  // the most k will bid while somebody else is high
  function cap(S, k) {
    const l = S.lot.lim[k]; if (!l) return 0;
    const w = WAYS[S.seats[k].who] || {};
    let c = Math.max(l.own, l.deny, l.bluff);
    const h = S.lot.high;
    if (h >= 0 && h !== k) {
      c = Math.max(c, l.push);
      if (w.twin && S.seats[h].who === w.twin) c = Math.max(c, Math.min(S.cash[k], Math.round(l.own * 1.35 + 6)));     // never let the brother have it cheap
      if (S.grudge[k][h] > 1) c = Math.max(c, Math.min(l.own * 1.15, S.cash[k]));
    }
    if (w.stubborn && S.lot.bidders && S.lot.bidders.includes(k)) c = Math.max(c, Math.min(S.cash[k], Math.round(l.own * 1.25)));
    return Math.min(c, S.cash[k]);
  }

  // =========================================================================
  // Running a lot. Every step returns what happened: [{ e: 'bid' | 'pass' | 'stage' | 'sold' | 'none' | 'seal' | 'open' | 'clock' | 'turn' | 'look' … }]
  // =========================================================================
  function startLot(S) {
    const lot = S.lots[S.i], N = N_(S);
    const e = est(lot.items), open = lot.kind === 'notebook' ? 2 : Math.max(1, Math.round(e[0] * 0.5));
    const L = S.lot = { f: lot.f, kind: lot.kind, items: lot.items.slice(), hint: lot.hint || null, reserve: lot.reserve || 0, est: e, open,
      price: open - 1, high: -1, stage: 0, t: 0, out: [], bidders: [], lim: [], bids: S.seats.map(() => null), done: false, turn: -1, order: [], end: 0, quick: false, look: -1 };
    limits(S);
    if (L.f === 'dutch') { L.price = Math.max(8, Math.round(e[1] * 1.7 + 6)); L.step = Math.max(1, Math.round(L.price / 34)); }
    if (L.f === 'once') { const first = S.i % N; for (let k = 0; k < N; k++) L.order.push((first + k) % N); L.turn = 0; }
    if (L.f === 'candle') L.end = 9 + rint(S, 12);
    // a human's chances to say which collection is whose: nothing to do here
    return [{ e: 'lot', i: S.i, f: L.f, kind: L.kind }];
  }
  const ai = (S, k) => !S.seats[k].human || !!S.seats[k].robot;
  const humansIn = S => S.seats.some((s, k) => s.human && !s.robot && !S.lot.out.includes(k) && S.lot.high !== k);
  const minRaise = p => (p < 20 ? 1 : p < 60 ? 2 : 5);
  function choose(S, k, price) {                              // the next bid of a mind: the least, sometimes more
    const w = WAYS[S.seats[k].who] || {}, c = cap(S, k);
    let b = S.lot.high < 0 ? S.lot.open : price + minRaise(price);
    if ((w.jump || (w.agg > 0.5 && rnd(S) < 0.15)) && c - b > 10 && rnd(S) < 0.4) b += rnd(S) < 0.5 ? 5 : 10;      // a jump, to scare
    if (w.odd && b % 2 === 0 && b + 1 <= c) b += 1;
    return Math.min(b, c);
  }

  // One step of the auctioneer. Open and candle: who bids now; Dutch: the price falls; sealed and once around: the minds act.
  function tick(S) {
    if (S.over) return [];
    if (!S.lot || S.lot.done) return [];
    const L = S.lot, ev = [];
    L.t++;
    if (L.f === 'open' || L.f === 'candle') {
      // who would bid now
      const want = [];
      S.seats.forEach((s, k) => {
        if (!ai(S, k) || L.out.includes(k) || L.high === k) return;
        const next = L.high < 0 ? L.open : L.price + minRaise(L.price);
        if (cap(S, k) < next || S.cash[k] < next) { L.out.push(k); ev.push({ e: 'pass', k }); seen(S, k, L.price, false); return; }
        const w = WAYS[s.who] || {};
        let p;
        if (L.f === 'candle') p = 0.12 + 0.75 * Math.min(1, L.t / (L.end + 2)) * (0.6 + 0.4 * (w.snipe || 0));
        else p = [0.45 - 0.35 * (w.snipe || 0), 0.5 - 0.2 * (w.snipe || 0), 0.97][Math.min(2, L.stage)];
        if (w.slow && L.stage === 0 && L.f === 'open') p *= 0.3;
        if (w.shy && L.high < 0) p = 0;
        if (w.twin && L.high >= 0 && S.seats[L.high].who === w.twin) p = 0.95;
        if (rnd(S) < p) want.push(k);
      });
      if (want.length) {
        const k = rpick(S, want), b = choose(S, k, L.price);
        ev.push(...bid(S, k, b));
      } else if (L.f === 'open') {
        const allOut = S.seats.every((s, k) => k === L.high || L.out.includes(k) || (!ai(S, k) && false));
        if (S.calm && L.stage >= 2 && humansIn(S)) { /* calm: waits for the person at "twice" */ } else { L.stage++; ev.push({ e: 'stage', n: L.stage }); }
        L.quick = allOut;
        if (L.high < 0 && L.stage >= 3) ev.push(...settle(S));
        else if (L.stage >= 3) ev.push(...settle(S));
      }
      if (L.f === 'candle' && !L.done && L.t >= L.end) ev.push(...settle(S));
      if (L.f === 'candle' && !L.done && S.seats.every((s, k) => k === L.high || L.out.includes(k)) && L.high >= 0) { L.quick = true; }
    } else if (L.f === 'dutch') {
      const stop = [];
      S.seats.forEach((s, k) => { if (!ai(S, k)) return; const l = L.lim[k]; if (!l) return; const mine = Math.min(S.cash[k], Math.round(Math.max(l.own, l.deny) * l.shade)); if (L.price <= mine && L.price > 0) stop.push([k, mine - L.price]); });
      if (stop.length) { stop.sort((a, b) => b[1] - a[1]); const k = stop[0][1] === (stop[1] || [])[1] ? rpick(S, stop.filter(x => x[1] === stop[0][1]))[0] : stop[0][0]; L.high = k; ev.push({ e: 'stop', k, price: L.price }); ev.push(...settle(S)); }
      else { L.price -= L.step; if (L.price < 1) { L.price = 0; ev.push(...settle(S)); } else ev.push({ e: 'clock', price: L.price }); }
    } else if (L.f === 'sealed') {
      if (L.t === 1) S.seats.forEach((s, k) => { if (!ai(S, k)) return; const l = L.lim[k]; let b = Math.round(Math.max(l.own, l.deny) * l.shade);
        // a sharp mind bids just over what it thinks the best other would
        if (s.str === 2) { let top = 0; S.seats.forEach((x, j) => { if (j !== k) top = Math.max(top, guessWorth(S, k, j, L) * 0.8); }); if (top + 2 < b) b = Math.max(Math.round(top + 2 + rnd(S) * 3), Math.round(b * 0.7)); }
        if (WAYS[s.who] && WAYS[s.who].odd && b % 2 === 0 && b > 0) b -= 1;
        L.bids[k] = Math.max(0, Math.min(S.cash[k], b)); ev.push({ e: 'seal', k }); });
      if (L.bids.every(b => b != null)) ev.push(...settle(S));
    } else if (L.f === 'once') {
      while (L.turn < L.order.length) {
        const k = L.order[L.turn];
        if (!ai(S, k)) { ev.push({ e: 'turn', k }); break; }
        const c = cap(S, k), floor = L.high < 0 ? L.open : L.price + 1;
        if (c >= floor) {
          // later bidders still to come: bid what it takes to keep them out, not more
          let b = Math.round(c * (S.seats[k].str === 2 ? 1 : 0.85 + rnd(S) * 0.15));
          if (S.seats[k].str >= 1) { let top = 0; for (let q = L.turn + 1; q < L.order.length; q++) top = Math.max(top, guessWorth(S, k, L.order[q], L)); if (q0(L, k) && top + 2 < b) b = Math.max(floor, Math.round(top + 2)); }
          b = Math.max(floor, Math.min(b, c));
          ev.push(...bid(S, k, b));
        } else { L.out.push(k); ev.push({ e: 'pass', k }); seen(S, k, L.price, false); }
        L.turn++;
        break;                                                     // one at a time, so it can be seen
      }
      if (L.turn >= L.order.length) ev.push(...settle(S));
    }
    return ev;
  }
  const q0 = () => true;

  // k bids b (open, candle, once). → events
  function bid(S, k, b) {
    const L = S.lot;
    if (L.done || S.over) return [];
    b = Math.floor(b);
    const floor = L.high < 0 ? L.open : L.price + 1;
    if (b < floor || b > S.cash[k] || L.high === k) return [];
    L.price = b; L.high = k; L.stage = 0; L.quick = false;
    if (!L.bidders.includes(k)) L.bidders.push(k);
    const i = L.out.indexOf(k); if (i >= 0) L.out.splice(i, 1);
    seen(S, k, b, true);
    return [{ e: 'bid', k, price: b }];
  }

  // What the others learn when k bids to p (or stops at p): beliefs about k's collection
  function seen(S, k, p, raised) {
    const L = S.lot;
    S.seats.forEach((s, j) => {
      if (j === k || !S.bel[j][k]) return;
      const m = MIND[s.str] || MIND[1]; if (!m.infer) return;
      const b = S.bel[j][k];
      let sum = 0;
      Object.keys(b).forEach(th => {
        const v = lotGain(S, th, S.won[k], L, false) * rate(S);
        let like;
        if (raised) like = p <= v + 2 ? 1 : Math.max(0.12, Math.exp(-(p - v) / 7));
        else like = v > p + 6 ? 0.45 : 1;
        b[th] = b[th] * (1 - m.infer + m.infer * like); sum += b[th];
      });
      Object.keys(b).forEach(th => { b[th] = Math.max(0.002, b[th] / sum); });
    });
    // and what the person can read in the ledger
    if (raised) { const r = (S.seen[k][S.i] = S.seen[k][S.i] || 0); S.seen[k][S.i] = Math.max(r, p); }
  }

  // The hammer: who wins, the money goes round, the next lot
  function settle(S) {
    const L = S.lot, N = N_(S), ev = [];
    if (L.done) return ev;
    L.done = true;
    let k = L.high, price = L.price;
    if (L.f === 'sealed') {
      let best = -1; L.bids.forEach((b, j) => { if (b > 0 && (best < 0 || b > L.bids[best] || (b === L.bids[best] && (S.cash[j] < S.cash[best] || (S.cash[j] === S.cash[best] && (j - S.i + N * 9) % N < (best - S.i + N * 9) % N))))) best = j; });
      k = best; price = best >= 0 ? L.bids[best] : 0;
      ev.push({ e: 'open', bids: L.bids.slice() });
    }
    const was = { i: S.i, f: L.f, kind: L.kind, items: L.items.slice(), k, price, shares: S.seats.map(() => 0), reserve: L.reserve };
    if (k < 0 || price <= 0 || (L.reserve && price < L.reserve)) {
      was.k = -1; ev.push({ e: 'none', reserve: L.reserve && price > 0 && price < L.reserve ? L.reserve : 0 });
    } else {
      // the price goes to everybody else, a dollar more to the first ones after the winner
      const losers = []; for (let q = 1; q < N; q++) losers.push((k + q) % N);
      const each = Math.floor(price / losers.length), rest = price - each * losers.length;
      S.cash[k] -= price;
      losers.forEach((j, q) => { const s = each + (q < rest ? 1 : 0); S.cash[j] += s; was.shares[j] = s; });
      L.items.forEach(id => S.won[k].push(id));
      if (L.kind === 'notebook') S.peekWait = k;
      ev.push({ e: 'sold', k, price, shares: was.shares.slice() });
      // moods: who wanted it and lost
      S.seats.forEach((s, j) => {
        if (j === k || !L.lim[j]) return;
        if (L.lim[j].own > price * 0.9) { S.mood[j] = Math.max(-1, S.mood[j] - 0.25); S.grudge[j][k] = Math.min(4, S.grudge[j][k] + 1); }
      });
      if (L.lim[k] && L.lim[k].own >= price) S.mood[k] = Math.min(1, S.mood[k] + 0.15);
      else if (ai(S, k)) S.mood[k] = Math.max(-1, S.mood[k] - 0.15);         // stuck with it
    }
    S.mood = S.mood.map(m => m * 0.85);
    S.log.push(was);
    if (was.k >= 0 && L.kind === 'notebook' && ai(S, k)) ev.push(...look(S, k, pickLook(S, k)));
    return ev;
  }
  function pickLook(S, k) {
    let best = -1, bu = -1; S.seats.forEach((s, j) => { if (j === k) return; const b = S.bel[k][j]; const u = 1 - Math.max(...Object.values(b)) + (s.human ? 0.05 : 0); if (u > bu) { bu = u; best = j; } }); return best;
  }
  // k looks into j's notebook
  function look(S, k, j) {
    if (S.peekWait !== k || j === k || j < 0 || j >= N_(S)) return [];
    S.peekWait = null;
    const th = S.seats[j].theme, b = S.bel[k][j];
    Object.keys(b).forEach(x => { b[x] = x === th ? 1 : 0.0001; });
    // nobody else can have that one
    S.seats.forEach((s, q) => { if (q !== k && q !== j && S.bel[k][q] && S.bel[k][q][th] != null) { S.bel[k][q][th] = 0.0001; norm(S.bel[k][q]); } });
    S.peek[k].push(j);
    S.log[S.log.length - 1].look = j;
    return [{ e: 'look', k, j }];
  }
  function norm(b) { let s = 0; Object.keys(b).forEach(x => { s += b[x]; }); Object.keys(b).forEach(x => { b[x] /= s; }); }
  // after the hammer: the next lot, or the end
  function next(S) {
    if (S.peekWait != null) return [];
    S.i++;
    if (S.i >= S.lots.length) { S.over = true; S.lot = null; finishGuesses(S); return [{ e: 'end' }]; }
    return startLot(S);
  }
  function finishGuesses(S) {
    S.seats.forEach((s, k) => {
      if (!ai(S, k)) return;
      S.seats.forEach((x, j) => { if (j === k) return; const b = S.bel[k][j]; let best = null, bv = -1; Object.keys(b).forEach(th => { if (b[th] > bv) { bv = b[th]; best = th; } }); if (MIND[s.str].infer || bv > 0.9) S.guess[k][j] = best; });
    });
  }

  // =========================================================================
  // What a person does: { a: 'bid', by } | { a: 'pass' } | { a: 'seal', amount } | { a: 'stop' } | { a: 'look', j } | { a: 'guess', j, th }
  // =========================================================================
  function act(S, k, x) {
    if (!x) return [];
    if (x.a === 'guess') { if (S.cands.includes(x.th) || x.th == null) { if (x.th == null) delete S.guess[k][x.j]; else S.guess[k][x.j] = x.th; } return []; }
    if (x.a === 'look') return look(S, k, x.j);
    const L = S.lot; if (!L || L.done || S.over) return [];
    if (x.a === 'bid') {
      if (L.f === 'once' && L.order[L.turn] !== k) return [];
      if (L.f !== 'open' && L.f !== 'candle' && L.f !== 'once') return [];
      const b = (L.high < 0 ? L.open - 1 : L.price) + Math.max(1, x.by | 0);
      const ev = bid(S, k, Math.min(b, S.cash[k]));
      if (ev.length && L.f === 'once') { L.turn++; if (L.turn >= L.order.length) ev.push(...settle(S)); }
      return ev;
    }
    if (x.a === 'pass') {
      if (L.f === 'once') { if (L.order[L.turn] !== k) return []; L.out.push(k); L.turn++; const ev = [{ e: 'pass', k }]; if (L.turn >= L.order.length) ev.push(...settle(S)); return ev; }
      if (L.high === k || L.out.includes(k)) return [];
      L.out.push(k); seen(S, k, L.price, false);
      const ev = [{ e: 'pass', k }];
      if (L.f === 'dutch' || L.f === 'sealed') { if (L.f === 'sealed') { L.bids[k] = 0; if (L.bids.every(b => b != null)) ev.push(...settle(S)); } return ev; }
      if (L.high >= 0 && S.seats.every((s, q) => q === L.high || L.out.includes(q))) L.quick = true;
      return ev;
    }
    if (x.a === 'seal' && L.f === 'sealed') {
      if (L.bids[k] != null) return [];
      L.bids[k] = Math.max(0, Math.min(S.cash[k], Math.floor(x.amount) || 0));
      if (L.bids[k] > 0) seen(S, k, L.bids[k], true);
      const ev = [{ e: 'seal', k }];
      if (L.bids.every(b => b != null)) ev.push(...settle(S));
      return ev;
    }
    if (x.a === 'stop' && L.f === 'dutch') {
      if (L.price < 1 || L.price > S.cash[k]) return [];
      L.high = k; seen(S, k, L.price, true);
      return [{ e: 'stop', k, price: L.price }].concat(settle(S));
    }
    return [];
  }

  // A robot in a person's seat: the same mind
  function robot(S, k) {
    const L = S.lot; if (!L || L.done) return null;
    const s = S.seats[k];
    if (!s.robot) return null;
    return null;
  }

  // =========================================================================
  // The end: points of everybody
  // =========================================================================
  function score(S) {
    return S.seats.map((s, k) => {
      const p = points(s.theme, S.won[k]);
      let right = 0; S.seats.forEach((x, j) => { if (j !== k && S.guess[k][j] === x.theme) right++; });
      const cash = Math.floor(S.cash[k] / CASH_PT);
      return { k, theme: s.theme, n: p.n, q: p.q, set: p.pts, cash, right, guess: right * GUESS, total: p.pts + cash + right * GUESS, items: S.won[k].slice(), money: S.cash[k] };
    });
  }
  function ranking(S) {
    const sc = score(S);
    return sc.slice().sort((a, b) => b.total - a.total || b.n - a.n || b.money - a.money || a.k - b.k);
  }

  // Robots play a whole sale (tests, and the bench): every seat a mind
  function playOut(S, cap) {
    let guard = cap || 20000;
    const evs = [];
    if (!S.lot && !S.over) evs.push(...startLot(S));
    while (!S.over && guard-- > 0) {
      if (S.lot.done) { if (S.peekWait != null) { const k = S.peekWait; evs.push(...look(S, k, pickLook(S, k))); } evs.push(...next(S)); continue; }
      evs.push(...tick(S));
    }
    return evs;
  }
  const total = S => S.cash.reduce((a, b) => a + b, 0);

  // =========================================================================
  // What is kept on every device: the campaign, the shop, the journal, the dailies, the bests
  // =========================================================================
  function clean(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const o = { sales: {}, flags: {}, shop: [], read: {}, ends: {}, d: {}, free: { played: 0, won: 0, best: 0 }, choice: {} };
    const isId = x => typeof x === 'string' && /^[\w-]{1,24}$/.test(x);
    if (raw.sales && typeof raw.sales === 'object') Object.keys(raw.sales).forEach(id => { const s = raw.sales[id]; if (/^\d-\d$/.test(id) && s && typeof s === 'object') o.sales[id] = { done: s.done ? 1 : 0, goal: s.goal ? 1 : 0, tries: K.clamp(s.tries | 0, 0, 999), best: K.clamp(s.best | 0, 0, 999), place: K.clamp(s.place | 0, 0, 5) }; });
    if (raw.flags && typeof raw.flags === 'object') Object.keys(raw.flags).forEach(f => { if (isId(f) && raw.flags[f]) o.flags[f] = 1; });
    if (Array.isArray(raw.shop)) raw.shop.forEach(id => { if (isId(id) && o.shop.length < 600 && !o.shop.includes(id)) o.shop.push(id); });
    if (raw.read && typeof raw.read === 'object') Object.keys(raw.read).forEach(f => { if (isId(f) && raw.read[f]) o.read[f] = 1; });
    if (raw.ends && typeof raw.ends === 'object') Object.keys(raw.ends).forEach(f => { if (isId(f) && raw.ends[f]) o.ends[f] = 1; });
    if (raw.choice && typeof raw.choice === 'object') Object.keys(raw.choice).forEach(f => { if (isId(f) && isId(raw.choice[f])) o.choice[f] = raw.choice[f]; });
    if (raw.d && typeof raw.d === 'object') Object.keys(raw.d).forEach(d => { const v = raw.d[d]; if (/^\d{4}-\d\d-\d\d$/.test(d) && v && typeof v === 'object') o.d[d] = { pts: K.clamp(v.pts | 0, 0, 999), place: K.clamp(v.place | 0, 1, 5) }; });
    if (raw.free && typeof raw.free === 'object') ['played', 'won', 'best'].forEach(k => { o.free[k] = K.clamp(raw.free[k] | 0, 0, 1e6); });
    return o;
  }
  function merge(a, b) {
    const o = clean(a), x = clean(b);
    Object.keys(x.sales).forEach(id => { const p = o.sales[id], q = x.sales[id]; o.sales[id] = !p ? q : { done: p.done | q.done, goal: p.goal | q.goal, tries: Math.max(p.tries, q.tries), best: Math.max(p.best, q.best), place: !p.place ? q.place : !q.place ? p.place : Math.min(p.place, q.place) }; });
    ['flags', 'read', 'ends'].forEach(k => Object.assign(o[k], x[k]));
    Object.keys(x.choice).forEach(f => { if (!o.choice[f] || x.choice[f] < o.choice[f]) o.choice[f] = x.choice[f]; });
    x.shop.forEach(id => { if (!o.shop.includes(id)) o.shop.push(id); });
    o.shop.sort();
    Object.keys(x.d).forEach(d => { const p = o.d[d], q = x.d[d]; o.d[d] = !p || q.pts > p.pts || (q.pts === p.pts && q.place < p.place) ? q : p; });
    ['played', 'won', 'best'].forEach(k => { o.free[k] = Math.max(o.free[k], x.free[k]); });
    return o;
  }

  const Game = { THEMES, TH, WAYS, PEOPLE, MIND, FORMATS, KINDS, GUESS, CASH_PT, points, gain, est, fits, item, makeSale, startLot, tick, act, next, settle, look, score, ranking, playOut, total, clean, merge, worth, hintText, hintTest, chanceOf,
    use(db) { DB = db; }, get DB() { return DB; } };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  window.__estatesaleGame = Game;
})();
