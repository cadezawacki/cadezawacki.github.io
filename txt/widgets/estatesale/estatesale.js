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
  for (let h = 1; h <= 6; h++) THEMES.push(T('h' + h, 'Belonged to ' + ['', 'Hollis Ostrander', 'Bunny Kowalczyk', 'the Pruitts', 'the Vances', 'Cordelia Hume', 'Arvid Lindqvist'][h], it => it.h === h, ['', 'Ostrander’s', 'Bunny’s', 'The Pruitts’', 'The Vances’', 'Mrs. Hume’s', 'Arvid’s'][h]));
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
    const fav = o.favor != null && o.seats[o.favor] && TH[o.seats[o.favor].theme];        // the player's collection can always be filled
    if (fav && house) DB.items.forEach(it => { if (!it.story && it.h === 0 && fav.test(it) && !pool.includes(it)) pool.push(it); });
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
    // give every collection about `want` things, the poorest first; ties in a shuffled order, so no seat comes first
    const fair = rshuffle(S, themes.slice());
    for (let round = 0; round < 60 && chosen.length < need; round++) {
      const need_ = th => (o.favor != null && th === themes[o.favor] ? (cover(th) < want + 1 ? 99 : 0) : want - cover(th));
      const poor = fair.slice().sort((a, b) => need_(b) - need_(a))[0];
      if (need_(poor) <= 0) break;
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
      if (p.kind === 'reserve') { const e = est(lot.items); lot.reserve = Math.max(2, Math.round(e[0] * (0.6 + rnd(S) * 0.45))); }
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
          if (S.seats[k].str >= 1) { let top = 0; for (let q = L.turn + 1; q < L.order.length; q++) top = Math.max(top, guessWorth(S, k, L.order[q], L)); if (top + 2 < b) b = Math.max(floor, Math.round(top + 2)); }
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

  // =========================================================================
  // The kinds of sale: the campaign's, a free one, the daily, pass and play
  // =========================================================================
  let STORY = NODE ? require('./estatesale-story.js') : null;
  const sales = () => { const l = []; STORY.HOUSES.forEach(h => h.sales.forEach(s => l.push(s))); return l; };
  const saleById = id => { for (const h of STORY.HOUSES) for (const s of h.sales) if (s.id === id) return { house: h, sale: s }; return null; };
  // str: the rivals' sharpness; tries: a new deal each time
  function campaignSale(id, o) {
    o = o || {};
    const f = saleById(id); if (!f) return null;
    const { house, sale } = f;
    const seats = [{ who: 'you', human: true, theme: sale.you, robot: o.robot || null, str: 2 }].concat(sale.rivals.map(who => ({ who, str: o.str == null ? 1 : o.str })));
    const want = {};
    // the dealer wants every last thing of a house; a sharp player sees him not looking
    sale.rivals.forEach((who, i) => { if (who === 'tamblyn' && /-6$/.test(id)) want[i + 1] = { id: sale.item, add: 10 + (o.str || 0) * 4 }; });
    if (o.robot && o.wantAdd) want[0] = { id: sale.item, add: o.wantAdd };
    return makeSale({ seed: 'c' + id + '-' + (o.tries || 0), id, seats, lots: sale.lots, formats: sale.formats, kinds: sale.kinds, house: house.n, story: sale.item, calm: !!o.calm, want, favor: sale.goal.set ? 0 : null });
  }
  function goalMet(S, id, k) {
    const f = saleById(id); if (!f) return false;
    const g = f.sale.goal, it = f.sale.item, won = S.won[k];
    if (g.own && !won.includes(it)) return false;
    if (g.set && points(S.seats[k].theme, won.filter(x => x !== it)).n < g.set) return false;
    if (g.place && ranking(S).findIndex(r => r.k === k) + 1 > g.place) return false;
    if (g.guess && score(S)[k].right < g.guess) return false;
    return true;
  }
  const goalText = id => { const f = saleById(id); if (!f) return ''; const g = f.sale.goal, it = item(f.sale.item); return 'Win ' + (it ? it.n : 'it') + (g.set ? ', and ' + g.set + ' more for your collection' : '') + (g.place ? (g.place === 1 ? ', and finish first' : ', and finish in the top ' + g.place) : '') + (g.guess ? ', and guess ' + g.guess + ' collections right' : ''); };
  // a free sale: { rivals 2-4, lots, formats: 'open' | 'mixed' | 'all', kinds: 'plain' | 'mixed', str, seed, calm }
  function freeSale(o) {
    const S0 = { r: seedOf(o.seed || 'free') };
    const who = rshuffle(S0, STORY.BIDDERS.slice()).slice(0, K.clamp(o.rivals | 0 || 3, 1, 4));
    const formats = o.formats === 'open' ? ['open'] : o.formats === 'all' ? ['open', 'sealed', 'dutch', 'once', 'candle'] : ['open', 'sealed', 'dutch'];
    const kinds = o.kinds === 'plain' ? ['single'] : ['single', 'mystery', 'three', 'reserve', 'notebook'];
    const seats = [{ who: 'you', human: true, robot: o.robot || null, str: 2 }].concat(who.map(w => ({ who: w, str: o.str == null ? 1 : o.str })));
    return makeSale({ seed: o.seed || 'free', seats, lots: K.clamp(o.lots | 0 || 9, 4, 16), formats, kinds, house: 0, calm: !!o.calm, id: o.id || 'free' });
  }
  const dailySale = (day, o) => freeSale(Object.assign({ seed: 'day ' + day, rivals: 3, lots: 9, formats: 'all', kinds: 'mixed', str: 1, id: 'd' + day }, o || {}));
  // pass and play: people take turns on one phone, so only the formats with turns
  function handSale(o) {
    const S0 = { r: seedOf(o.seed || 'hand') };
    const n = K.clamp(o.people | 0 || 2, 2, 4), bots = K.clamp(o.bots | 0, 0, 5 - n);
    const who = rshuffle(S0, STORY.BIDDERS.slice()).slice(0, bots);
    const seats = [];
    for (let i = 0; i < n; i++) seats.push({ who: 'p' + (i + 1), human: true, name: 'Player ' + (i + 1), robot: o.robot || null, str: 2 });
    who.forEach(w => seats.push({ who: w, str: o.str == null ? 1 : o.str }));
    return makeSale({ seed: o.seed || 'hand', seats, lots: K.clamp(o.lots | 0 || 8, 4, 16), formats: ['sealed', 'once'], kinds: ['single', 'mystery', 'three'], house: 0, id: 'hand' });
  }

  const Game = { THEMES, TH, WAYS, PEOPLE, MIND, FORMATS, KINDS, GUESS, CASH_PT, points, gain, est, fits, item, makeSale, startLot, tick, act, next, settle, look, score, ranking, playOut, total, clean, merge, worth, hintText, hintTest, chanceOf,
    use(db, story) { DB = db; if (story) STORY = story; }, get DB() { return DB; }, get STORY() { return STORY; },
    sales, saleById, campaignSale, goalMet, goalText, freeSale, dailySale, handSale, seedOf };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  window.__estatesaleGame = Game;

  // =========================================================================
  // The page
  // =========================================================================
  Cade.loadCSS('estatesale.css');
  const ID = 'estatesale', DIR = './txt/widgets/estatesale/';
  let ready = null;
  const loadAll = () => ready || (ready = Promise.all(['items', 'art', 'story'].map(n => K.load(DIR + 'estatesale-' + n + '.js'))).then(() => { Game.use(window.__estatesaleItems, window.__estatesaleStory); }));
  const FMT = { open: 'Open bidding', sealed: 'Sealed bids', dutch: 'Dutch clock', once: 'Once around', candle: 'By candle' };
  const KIND = { mystery: 'Mystery box', three: 'Lot of three', reserve: 'Reserve', notebook: 'A look in a notebook' };
  const ORD = ['1st', '2nd', '3rd', '4th', '5th'];
  const SERIF = 'Georgia, "Times New Roman", serif', TYPE = '"Courier New", Courier, monospace';
  const PAPER = '#f3ead5', INK = '#2c241d', RED = '#9c3b2a', FADE = '#7c6d5c';
  const COACH = { sealed: 'Set a price and seal it. The highest envelope pays what it says', dutch: 'The price falls. Stop the clock when it’s right for you', once: 'One bid each, in turn. No second chances',
    candle: 'Bidding ends when the candle goes out, and nobody knows when', mystery: 'Duane tells one thing about what is in the box', three: 'Three things in one lot. The third is under the cloth',
    reserve: 'Under its secret reserve, a lot doesn’t sell', notebook: 'Win this, then read one rival’s notebook' };

  function open() {
    const today = K.dayKey();
    let G = null;                                     // { mode: camp | free | daily | hand, id, S, me, opts }
    const F = K.panel({
      id: ID, title: '🕰️ Estate Sale', game: true, sound: true, size: [980, 720],
      html: `
        <div class="ck-stats es-stats">
          <div class="ck-stat"><span class="ck-k">Cash</span><b class="ck-v" data-v="cash">…</b></div>
          <div class="ck-stat"><span class="ck-k" data-k="lot">Lot</span><b class="ck-v" data-v="lot"></b></div>
          <div class="ck-stat"><span class="ck-k">Points</span><b class="ck-v" data-v="pts"></b></div>
        </div>
        <ol class="es-lots" aria-label="The lots"></ol>
        <div class="ck-stage es-stage"><canvas class="ck-hold" role="img" aria-label="The sale"></canvas><div class="es-cover" hidden></div></div>
        <div class="ck-bar es-bar"></div>`,
      head: [{ id: 'book', icon: 'book', title: 'Notebook', run: () => notebook() }, { id: 'map', icon: 'home', title: 'Houses', run: () => houses() }],
      more: () => !G ? [] : [
        { label: 'Free sale', icon: 'dice', run: () => freeSheet() },
        { label: D.state.d[today] ? 'Daily sale: done' : 'Daily sale', icon: 'calendar', run: () => startDaily() },
        { label: 'Pass and play', icon: 'users', run: () => handSheet() },
        G.mode !== 'camp' ? { label: 'Back to the houses', icon: 'left', run: () => startCamp(nextSale()) } : null,
        '-',
        { label: 'Journal', icon: 'list', run: () => journal() },
        { label: 'Dolan’s shop', icon: 'tag', run: () => shop() },
        { label: 'People', icon: 'user', run: () => people() },
        { label: 'Settings', icon: 'sliders', run: () => settings() }],
      help: `<p>Win the things that fit your <b>secret collection</b>. Your notebook says what it is.</p>
        <p>The winner pays, and the price is <b>split among everybody else</b>. Pushing a rival up pays you.</p>
        <p>Points at the end: each thing’s grade, plus 1, 2, 3… more for every next thing in your collection, a point for every $10 left, and 2 for each rival’s collection you guess right.</p>
        <p>Watch faces. Everybody has a tell. People says what each one gives away.</p>
        <p>Stars for a sale: its goal, first place, and every guess right.</p>
        <p>Keys: 1, 5, 0 bid; P passes; arrows set a sealed bid; Enter seals, stops the clock or goes on; N opens the notebook.</p>`,
      layout, save: () => saveNow(), pause: () => ambience(false), resume: () => ambience(true), close: () => ambience(false),
      back: () => false,
      keys(k) {
        if (!G) return false;
        const a = { 1: 'b1', 5: 'b5', 0: 'b10', p: 'pass', n: 'book', ArrowUp: 'sp1', ArrowRight: 'sp5', ArrowDown: 'sm1', ArrowLeft: 'sm5' }[k];
        if (a === 'book') { notebook(); return true; }
        if (k === 'Enter' || k === ' ') { const f = barKey; if (f === 'sealed') acts.seal(); else if (f === 'dutch') acts.stop(); else if (f === 'wait') acts.next(); else if (f === 'over') acts.results(); else return false; return true; }
        if (a && acts[a]) { acts[a](); return true; }
        return false;
      }
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean: Game.clean, merge: Game.merge }), () => hud());
    const P = K.prefs(ID, { game: null, str: 1, pace: 1, values: 0, big: 0, murmur: 1, free: { rivals: 3, lots: 9, formats: 'mixed', kinds: 'mixed' }, hand: { people: 2, bots: 1 } });
    const C = F.canvas(F.q('canvas')), L = F.loop(frame, false), cover = F.q('.es-cover'), bar = F.q('.es-bar');
    const voice = K.rng('voices ' + Date.now());
    let ART = null, ST = null, W = 0, H = 0, lay = null, until = 0, timer = 0, saveT = 0, flow = 0;
    let fx = { bubble: [], face: [], coins: [], hammer: 0, plate: 0, banner: null, chant: '', open: 0, up: [] };
    let sealAmt = 0, barKey = '', looking = false;
    const now = () => performance.now();
    const still = () => K.still();

    // ---- start: load the things, then go on where it was left
    hudEmpty();
    loadAll().then(() => {
      if (!F.open) return;
      ART = window.__estatesaleArt; ST = Game.STORY;
      F.on(F.root, 'pointerdown', () => ambience(true), { passive: true });
      if (!goOn()) startCamp(nextSale(), true);
    }).catch(() => { F.q('[data-v="cash"]').textContent = '—'; F.flash('The catalog didn’t load', 3000); });

    function goOn() {
      const g = P.game;
      try {
        if (!g || !g.S || g.S.v !== 2 || !Array.isArray(g.S.seats) || !g.S.lots) return false;
        if (g.mode === 'camp' && !Game.saleById(g.id)) return false;
        if (g.mode === 'daily' && g.id !== 'd' + today) return false;
        if (!g.S.seats.every(s => s.who === 'you' || /^p\d$/.test(s.who) || Game.WAYS[s.who])) return false;
        if (![].concat(...g.S.lots.map(l => l.items)).every(id => Game.item(id))) return false;
        G = { mode: g.mode, id: g.id, S: g.S, me: g.mode === 'hand' ? -1 : 0, opts: g.opts || {}, tries: g.tries | 0 };
      } catch (e) { return false; }
      begin(true);
      return true;
    }
    function saveNow() { if (G) P.set('game', G.S.over ? null : { mode: G.mode, id: G.id, S: G.S, opts: G.opts, tries: G.tries }); }
    function saveSoon() { F.stop(saveT); saveT = F.later(saveNow, 600); }

    // ---- the kinds of sale
    const seq = () => Game.sales().map(s => s.id);
    function nextSale() { const l = seq(); return l.find(id => !(D.state.sales[id] && D.state.sales[id].done)) || l[l.length - 1]; }
    const reachable = id => { const l = seq(), i = l.indexOf(id); return i >= 0 && (i === 0 || (D.state.sales[l[i - 1]] && D.state.sales[l[i - 1]].done) || (D.state.sales[id] && D.state.sales[id].done)); };
    function startCamp(id, first) {
      const tries = (D.state.sales[id] && D.state.sales[id].tries) | 0;
      const S = Game.campaignSale(id, { str: P.str, tries, calm: P.pace === 0 });
      G = { mode: 'camp', id, S, me: 0, opts: {}, tries };
      const f = Game.saleById(id), h = f.house;
      F.stop(timer); hideCover(); F.unsheet(); clearFx(); layout(); hud(); kick(400);
      const pre = () => scene([['', f.sale.set]].concat(f.sale.pre), { key: 'p' + id, title: f.sale.room }, () => begin());
      if (id === h.sales[0].id && !D.state.read['i' + h.n]) scene(h.intro, { key: 'i' + h.n, title: h.name, sub: h.owner + ' · ' + h.life }, pre);
      else if (!first || !D.state.read['p' + id]) pre(); else begin();
      saveNow();
    }
    function startFree(o) { G = { mode: 'free', id: 'free', S: Game.freeSale(Object.assign({}, o, { seed: 'free ' + Date.now(), str: P.str, calm: P.pace === 0 })), me: 0, opts: o }; begin(); saveNow(); }
    function startDaily() { G = { mode: 'daily', id: 'd' + today, S: Game.dailySale(today, { calm: P.pace === 0 }), me: 0, opts: {} }; begin(); saveNow(); }
    function startHand(o) { G = { mode: 'hand', id: 'hand', S: Game.handSale(Object.assign({}, o, { seed: 'hand ' + Date.now(), str: P.str })), me: -1, opts: o }; begin(); saveNow(); }

    function begin(resumed) {
      F.stop(timer); hideCover(); F.unsheet(); clearFx(); looking = false; if (F.coach.done) F.coach.done();
      if (G && G.S) { let n = 0; G.S.seats.forEach(s => { if (ST.PEOPLE[s.who] && !D.state.flags['m' + s.who]) { D.state.flags['m' + s.who] = 1; n++; } }); if (n) D.save(); }
      layout(); hud();
      if (G.mode === 'hand' && !resumed) return showHands(0, () => pump());
      if (G.mode === 'hand' && G.S.lot && !G.S.lot.done) G.me = -1;
      pump();
    }

    // =========================================================================
    // The auctioneer's clock: one step at a time, at the pace the person chose
    // =========================================================================
    const pace = () => [1.5, 1, 0.62][P.pace] || 1;
    function later(fn, ms) { F.stop(timer); timer = F.later(fn, Math.round(ms * pace())); }
    function pump() {
      F.stop(timer);
      if (!G) return;
      const S = G.S;
      if (S.over) return finish();
      if (F.busy && !looking) { timer = F.later(pump, 400); return; }
      if (!S.lot) { handle(Game.startLot(S)); return pump(); }
      const L = S.lot;
      if (L.done) {
        if (S.peekWait != null && humanSeat(S.peekWait)) return chooseLook(S.peekWait);
        return later(() => { handle(Game.next(S)); pump(); }, 1500);
      }
      if (G.mode === 'hand') return pumpHand();
      if (L.f === 'sealed') { if (L.t === 0) return later(step, 500); return; }
      if (L.f === 'once') { if (L.turn < L.order.length && humanSeat(L.order[L.turn])) return; return later(step, 900); }
      if (L.f === 'dutch') return later(step, L.t === 0 ? 1300 : 430);
      if (L.f === 'candle') return later(step, 560);
      later(step, L.t === 0 ? 1200 : L.stage > 0 ? 1050 : 720);
    }
    function step() { if (!G || G.S.over || !G.S.lot) return pump(); handle(Game.tick(G.S)); pump(); }
    const humanSeat = k => k >= 0 && G.S.seats[k].human && !G.S.seats[k].robot;
    // pass and play: the phone goes round; only the person whose turn it is sees their own things
    function pumpHand() {
      const S = G.S, L = S.lot;
      if (L.f === 'sealed') {
        if (L.t === 0) return later(step, 500);
        const k = S.seats.findIndex((s, q) => humanSeat(q) && L.bids[q] == null);
        if (k >= 0 && G.me !== k) return passTo(k);
        return;
      }
      if (L.turn < L.order.length && humanSeat(L.order[L.turn])) { const k = L.order[L.turn]; if (G.me !== k) passTo(k); return; }
      later(step, 900);
    }
    function passTo(k) {
      G.me = -1; hud(); draw();
      showCover('<b>' + K.esc(name(k)) + '</b><span>Pass the phone</span>', 'I’m ' + name(k), () => { G.me = k; sealAmt = suggest(); hud(); draw(); });
    }
    function showHands(i, done) {
      const S = G.S, hs = S.seats.map((s, k) => k).filter(humanSeat);
      if (i >= hs.length) { G.me = -1; hideCover(); hud(); return done(); }
      const k = hs[i];
      showCover('<b>' + K.esc(name(k)) + '</b><span>Pass the phone</span>', 'I’m ' + name(k), () => {
        showCover('<span>Your collection</span><b class="es-big">' + K.esc(Game.TH[S.seats[k].theme].name) + '</b>', 'Got it', () => showHands(i + 1, done));
      });
    }
    function showCover(html, label, go) {
      cover.innerHTML = '<div class="es-card">' + html + '<button type="button" class="ck-b go">' + K.esc(label) + '</button></div>';
      cover.hidden = false;
      cover.querySelector('button').onclick = () => { hideCover(); go(); };
    }
    function hideCover() { cover.hidden = true; cover.innerHTML = ''; }

    // a person acts
    function doAct(x) {
      if (!G || G.S.over || !G.S.lot) return;
      const k = G.me; if (k < 0) return;
      const ev = Game.act(G.S, k, x);
      if (!ev.length) return;
      if (x.a === 'bid') F.coach.done();
      handle(ev);
      if (G.mode === 'hand' && (x.a === 'seal' || G.S.lot.f === 'once' || G.S.lot.done)) G.me = -1;
      hud(); draw(); pump();
    }
    const acts = {
      b1: () => doAct({ a: 'bid', by: 1 }), b5: () => doAct({ a: 'bid', by: 5 }), b10: () => doAct({ a: 'bid', by: 10 }),
      pass: () => doAct({ a: 'pass' }), stop: () => doAct({ a: 'stop' }),
      sm5: () => setSeal(sealAmt - 5), sm1: () => setSeal(sealAmt - 1), sp1: () => setSeal(sealAmt + 1), sp5: () => setSeal(sealAmt + 5),
      seal: () => doAct({ a: 'seal', amount: sealAmt }),
      next: () => { if (G && G.S.lot && G.S.lot.done && G.S.peekWait == null) { F.stop(timer); handle(Game.next(G.S)); pump(); } },
      results: () => { if (G) { G.fin = 0; finish(); } }
    };
    F.acts(acts);
    function setSeal(v) { if (!G || G.me < 0) return; sealAmt = K.clamp(v, 0, G.S.cash[G.me]); F.play('tick'); hud(); }
    function suggest() {
      const S = G.S, L = S.lot; if (!L || G.me < 0) return 0;
      const v = Math.round(Game.worth(S, G.me, L) * 0.8);
      return K.clamp(v > 0 ? v : Math.round(L.est[0] * 0.8), 0, S.cash[G.me]);
    }

    // =========================================================================
    // What happened: faces, words, coins and the hammer
    // =========================================================================
    function handle(ev) {
      if (!G) return;
      const S = G.S, t = now();
      ev.forEach(e => {
        if (e.e === 'lot') {
          clearFx(); fx.plate = t; sealAmt = suggest();
          fx.chant = S.lot.f === 'open' ? pick(ST.CHANT.open(S.lot.open)) : pick(ST.CHANT[S.lot.f === 'once' ? 'once1' : S.lot.f]);
          F.play('card'); tells();
          if (S.i === 0) S.seats.forEach((s, k) => { if (!humanSeat(k)) F.later(() => { if (G && G.S === S && S.i === 0) { talk(k, 'hi', 1); draw(); } }, 300 + k * 900); });
          if (G.mode === 'camp' && G.id === '1-1' && S.i === 0) F.coach('Tap +1 to raise your paddle. Win what fits your collection', 'bid');
          else if (G.mode === 'camp' && G.id === '1-1' && S.i === 2) F.coach('Losers split the price. Push a rival up, then pass', 'split');
          else if (G.mode === 'camp' && G.id === '1-1' && S.i === 4) F.coach('The book at the top is your notebook: guess who collects what', 'book');
          else if (COACH[S.lot.kind]) F.coach(COACH[S.lot.kind], S.lot.kind);
          else if (COACH[S.lot.f]) F.coach(COACH[S.lot.f], S.lot.f);
        } else if (e.e === 'bid') {
          fx.up[e.k] = t; fx.chant = S.lot.f === 'once' || S.lot.f === 'candle' ? say(e.k) + ', ' + ST.say(e.price) + '.' : pick(ST.CHANT.have(e.price, e.price + (e.price < 20 ? 1 : e.price < 60 ? 2 : 5)));
          if (humanSeat(e.k)) F.play('pick'); else { F.play('tap'); setFace(e.k, faceFor(e.k, 'bid'), 1400); const w = Game.WAYS[S.seats[e.k].who] || {}; if (w.twin && S.lot.bidders.some(q => S.seats[q].who === w.twin)) talk(e.k, 'twin', 0.5); else talk(e.k, 'bid', 0.3); }
        } else if (e.e === 'pass') { if (!humanSeat(e.k)) { setFace(e.k, 'bored', 1600); talk(e.k, 'pass', 0.2); } }
        else if (e.e === 'stage') { fx.chant = pick(ST.CHANT[e.n === 1 ? 'once' : 'twice']); F.play('tock'); }
        else if (e.e === 'clock') { if (S.lot.t % 2) F.play('tick'); }
        else if (e.e === 'stop') { F.play('ring'); fx.chant = say(e.k) + ' stops the clock at ' + ST.say(e.price) + '!'; }
        else if (e.e === 'seal') { F.play('card'); }
        else if (e.e === 'open') { fx.open = t; F.play('flip'); }
        else if (e.e === 'turn') { if (humanSeat(e.k) && G.mode !== 'hand') F.flash('Your turn', 900, 0.62); }
        else if (e.e === 'sold') sold(e, t);
        else if (e.e === 'none') { fx.banner = { text: e.reserve ? 'Reserve not met' : 'No sale', sub: e.reserve ? 'It needed $' + e.reserve : '', t }; fx.chant = pick(ST.CHANT.none); F.play('bad'); }
        else if (e.e === 'look') { if (e.j === G.me && G.mode !== 'hand') F.snack(name(e.k) + ' read your notebook'); }
        else if (e.e === 'end') { }
      });
      hud(); draw(); kick(400); saveSoon();
    }
    function sold(e, t) {
      const S = G.S;
      fx.hammer = t; fx.banner = { text: 'Sold', sub: name(e.k) + ', $' + e.price, t };
      fx.chant = pick(ST.CHANT.sold);
      F.play('hit'); F.later(() => F.play('coin'), 380);
      e.shares.forEach((v, j) => { if (v > 0) fx.coins.push({ from: e.k, to: j, v, t: t + 260 + fx.coins.length * 60 }); });
      S.seats.forEach((s, j) => {
        if (humanSeat(j)) return;
        if (j === e.k) { setFace(j, S.lot.lim[j] && S.lot.lim[j].own >= e.price ? 'happy' : 'smug', 2200); talk(j, 'win', 0.45); }
        else if (S.lot.lim[j] && S.lot.lim[j].own > e.price * 0.9) { setFace(j, S.mood[j] < -0.2 ? 'cross' : 'sad', 2200); talk(j, 'lose', 0.5); }
      });
      if (humanSeat(e.k) && G.mode !== 'hand') { const th = S.seats[e.k].theme; if (S.lot.items.some(id => Game.fits(th, id))) F.later(() => F.play('star'), 600); }
      if (G.mode === 'camp' && G.id === '1-1') F.coach.done();
    }
    // tells: what a face gives away at the start of a lot, for those who watch
    function tells() {
      const S = G.S, L = S.lot, sharp = P.str === 2;
      S.seats.forEach((s, k) => {
        if (humanSeat(k) || !L.lim[k]) return;
        const l = L.lim[k], wants = l.own >= Math.max(3, L.open + 2), w = s.who;
        if (sharp && voice() < 0.35) return;
        let f = null;
        if (w === 'tamblyn' || w === 'arvid') f = wants ? 'away' : 'bored';
        else if (w === 'gosk') f = l.push > l.own + 3 ? 'grin' : wants ? 'calm' : null;
        else if (w === 'toby') f = wants ? 'shock' : null;
        else if (w === 'ines' || w === 'kenji' || w === 'brisbois') f = wants ? 'think' : null;
        else if (w === 'penny') f = l.bluff ? 'sly' : wants ? 'calm' : 'sly';
        else if (w === 'gus') f = S.mood[k] < -0.2 ? 'cross' : wants ? 'happy' : null;
        else if (w === 'lorraine') f = wants && (L.kind === 'mystery' || L.kind === 'three') ? 'smug' : null;
        else if (w === 'wanda') f = wants ? 'eager' : null;
        else if (w === 'clyde') f = 'grin';
        else if (w === 'bud') f = wants ? 'smug' : null;
        else if (w === 'agnes') f = S.big[k] ? 'think' : null;
        else if (w === 'merle' || w === 'earl') f = wants ? 'eager' : null;
        if (f) setFace(k, f, 5200);
      });
    }
    function faceFor(k, what) { const w = G.S.seats[k].who; return w === 'clyde' || w === 'gosk' ? 'grin' : w === 'tamblyn' ? 'away' : w === 'penny' ? 'sly' : 'eager'; }
    function setFace(k, f, ms) { fx.face[k] = { f, until: now() + ms }; F.later(draw, ms + 20); }
    function talk(k, kind, p) {
      const who = G.S.seats[k].who, P_ = ST.PEOPLE[who]; if (!P_ || !P_.lines) return;
      const l = P_.lines[kind]; if (!l || voice() > p) return;
      fx.bubble[k] = { text: l[Math.floor(voice() * l.length)].replace(/^[MH]: /, ''), until: now() + 2600 };
      F.later(draw, 2620);
    }
    const pick = l => l[Math.floor(voice() * l.length)];
    function clearFx() { fx = { bubble: [], face: [], coins: [], hammer: 0, plate: now(), banner: null, chant: fx.chant || '', open: 0, up: [] }; }
    const name = k => { const s = G.S.seats[k]; if (s.who === 'you') return 'You'; if (s.name) return s.name; return (ST.PEOPLE[s.who] || {}).short || s.who; };
    const say = k => (G.S.seats[k].who === 'you' ? 'The young lady' : name(k));
    function kick(ms) { until = Math.max(until, now() + (still() ? 0 : ms)); L.start(); }
    function frame() {
      const t = now();
      let busy = t < until;
      if (fx.coins.some(c => t < c.t + 700)) busy = true;
      if (fx.hammer && t < fx.hammer + 600) busy = true;
      if (t < fx.plate + 320) busy = true;
      if (G && G.S.lot && !G.S.lot.done && G.S.lot.f === 'candle' && !still()) busy = true;
      draw();
      if (!busy) L.stop();
    }

    // =========================================================================
    // The numbers and the buttons
    // =========================================================================
    function hudEmpty() { bar.innerHTML = '<div class="es-watch"></div>'; }
    function hud() {
      if (!G) return;
      if (lay && lay.me !== G.me) layout();
      const S = G.S, me = G.me, L = S.lot;
      const v = (k, t) => { const n = F.q('[data-v="' + k + '"]'); if (n.textContent !== t) n.textContent = t; };
      v('cash', me >= 0 ? '$' + S.cash[me] : '—');
      v('lot', Math.min(S.i + 1, S.lots.length) + '/' + S.lots.length);
      v('pts', me >= 0 ? String(mine(me)) : '—');
      F.q('[data-k="lot"]').textContent = G.mode === 'camp' ? 'Sale ' + G.id + ' · Lot' : G.mode === 'daily' ? 'Daily · Lot' : 'Lot';
      // the bar
      let key = 'none';
      if (S.over) key = 'over';
      else if (L && L.done) key = 'wait';
      else if (L && me >= 0) key = L.f === 'candle' || L.f === 'open' || L.f === 'once' ? 'bid' : L.f;
      else if (L) key = 'watch';
      if (key !== barKey) { barKey = key; bar.innerHTML = BARS[key] || ''; bar.dataset.k = key; const st = F.q('.es-stage'); if (Math.floor(st.clientWidth) !== W || Math.floor(st.clientHeight) !== H) layout(); }
      const set = (act, on, label, sub) => { const b = bar.querySelector('[data-act="' + act + '"]'); if (!b) return; b.disabled = !on; if (label != null) { const x = b.querySelector('b'); if (x && x.textContent !== label) x.textContent = label; } if (sub != null) { const x = b.querySelector('small'); if (x && x.textContent !== sub) x.textContent = sub; } };
      if (key === 'bid') {
        const turn = L.f !== 'once' || L.order[L.turn] === me, high = L.high === me, base = L.high < 0 ? L.open - 1 : L.price;
        [1, 5, 10].forEach(n => set('b' + n, turn && !high && base + n <= S.cash[me], null, '$' + (base + n)));
        set('pass', turn && !high && !L.out.includes(me), high ? 'High' : L.out.includes(me) ? 'Out' : 'Pass');
      } else if (key === 'sealed') {
        const done = L.bids[me] != null;
        set('sm5', !done && sealAmt > 0); set('sm1', !done && sealAmt > 0); set('sp1', !done && sealAmt < S.cash[me]); set('sp5', !done && sealAmt < S.cash[me]);
        set('seal', !done, done ? 'Sealed' : 'Seal', '$' + (done ? L.bids[me] : sealAmt));
      } else if (key === 'dutch') {
        set('stop', L.price >= 1 && L.price <= S.cash[me] && !L.out.includes(me), 'Stop the clock', '$' + L.price);
        set('pass', !L.out.includes(me), L.out.includes(me) ? 'Out' : 'Pass');
      } else if (key === 'wait') set('next', S.peekWait == null, S.i + 1 >= S.lots.length ? 'Results' : 'Next lot');
      lots();
    }
    // beside the room on a wide screen: the whole catalog of the sale, what went to whom
    function lots() {
      const box = F.q('.es-lots'); if (!F.root.classList.contains('ck-wide') || F.root.classList.contains('ck-low')) { if (box.innerHTML) box.innerHTML = ''; return; }
      const S = G.S, html = S.lots.map((l, i) => {
        const r = S.log.find(x => x.i === i), cur = i === S.i && !S.over;
        const nm = l.kind === 'notebook' ? 'A look in a notebook' : l.kind === 'mystery' ? 'Mystery box' : l.kind === 'three' ? 'Lot of three' : Game.item(l.items[0]).n;
        const sub = r ? (r.k >= 0 ? name(r.k) + ', $' + r.price : 'not sold') : FMT[l.f];
        return '<li' + (cur ? ' aria-current="true"' : '') + (r ? ' class="done"' : '') + '><b>' + (i + 1) + '</b><span>' + K.esc(nm) + '<small>' + K.esc(sub) + '</small></span></li>';
      }).join('');
      if (box.innerHTML !== html) box.innerHTML = html;
    }
    const tool = (act, label, sub, cls) => '<button type="button" class="ck-tool es-t' + (cls ? ' ' + cls : '') + '" data-act="' + act + '"><b>' + label + '</b>' + (sub != null ? '<small>' + sub + '</small>' : '') + '</button>';
    const BARS = {
      bid: tool('b1', '+1', '') + tool('b5', '+5', '') + tool('b10', '+10', '') + tool('pass', 'Pass', null, 'es-pass'),
      sealed: tool('sm5', '−5') + tool('sm1', '−1') + tool('sp1', '+1') + tool('sp5', '+5') + tool('seal', 'Seal', '', 'go es-wide'),
      dutch: tool('stop', 'Stop the clock', '', 'go es-wide') + tool('pass', 'Pass', null, 'es-pass'),
      wait: tool('next', 'Next lot', null, 'es-wide'),
      over: tool('results', 'Results', null, 'go es-wide'),
      watch: '<div class="es-watch">' + K.icon('eye') + '<span>Everybody watches</span></div>',
      none: '<div class="es-watch"></div>'
    };
    function mine(k) { const S = G.S; return Game.points(S.seats[k].theme, S.won[k]).pts + Math.floor(S.cash[k] / Game.CASH_PT); }

    // =========================================================================
    // The picture: a room of the house, the bidders, the catalog plate, the money
    // =========================================================================
    function layout() {
      const st = F.q('.es-stage');
      W = Math.max(200, Math.floor(st.clientWidth)); H = Math.max(200, Math.floor(st.clientHeight));
      C.size(W, H);
      if (!G || !ART) return;
      const S = G.S, top = rivals(), n = Math.max(1, top.length), big = P.big ? 1.12 : 1;
      const wide = W > H * 1.2;
      const low = H < 430, capH = 22, shelfH = low ? 0 : G.me >= 0 && G.mode !== 'hand' ? K.clamp(Math.round(H * 0.1), 50, 64) : (G.mode === 'hand' ? 30 : 0);
      const headsH = low ? K.clamp(Math.round(H * 0.28), 74, 104) : K.clamp(Math.round(H * (wide ? 0.3 : 0.22)), 96, 150);
      const sw = Math.min(W / n, 170), hs = Math.round(Math.min(sw * 0.56, headsH - 42 * big));
      const seats = top.map((k, i) => ({ k, x: W / 2 + (i - (n - 1) / 2) * sw, y: capH + 4 + hs * 0.5, s: hs, w: sw }));
      const statusH = Math.round((low ? 42 : 54) * big);
      const py = capH + headsH, ph = H - py - statusH - shelfH - 8;
      const pw = Math.min(W - 20, wide ? Math.max(ph * 2.1, W * 0.62) : 560);
      lay = { capH, shelfH, headsH, seats, statusH, plate: { x: (W - pw) / 2, y: py, w: pw, h: Math.max(100, ph) }, wide, big, low, me: G.me, status: py + Math.max(100, ph) + 4 };
      draw();
    }
    const rivals = () => G.S.seats.map((s, k) => k).filter(k => G.mode === 'hand' ? true : k !== G.me);
    const cache = new Map();
    function cached(key, w, h, paint) {
      let c = cache.get(key);
      if (!c) {
        const d = Math.min(2, window.devicePixelRatio || 1);
        c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * d)); c.height = Math.max(1, Math.ceil(h * d));
        const x = c.getContext('2d'); x.scale(d, d); paint(x); cache.set(key, c);
        if (cache.size > 140) cache.delete(cache.keys().next().value);
      }
      return c;
    }
    const thingImg = (id, s) => cached('i' + id + '@' + s, s, s, x => ART.draw(x, Game.item(id), 0, 0, s));
    const headImg = (who, face, s) => cached('h' + who + face + '@' + s, s, s * 1.06, x => ART.head(x, (ST.PEOPLE[who] || {}).look, s / 2, s / 2, s, face, 0));

    function draw() {
      if (!G || !ART || !lay) return;
      const g = C.clear(), S = G.S, t = now(), Lt = S.lot || null;
      g.drawImage(cached('room' + S.house + (G.id || '') + W + 'x' + H, W, H, x => ART.room(x, W, H, S.house || ((K.hash(G.id || 'x') % 6) + 1), lay.capH + lay.headsH + 4)), 0, 0, W, H);
      // caption
      g.fillStyle = 'rgba(30,22,14,.72)'; g.fillRect(0, 0, W, lay.capH);
      g.fillStyle = '#efe4cc'; g.font = '600 12px ' + SERIF; g.textBaseline = 'middle'; g.textAlign = 'left';
      if (lay.low && G.me >= 0 && G.mode !== 'hand') { const th = S.seats[G.me].theme, mine_ = 'Yours: ' + Game.TH[th].short + ' · ' + Game.points(th, S.won[G.me]).n; g.textAlign = 'right'; g.fillText(mine_, W - 8, lay.capH / 2 + 1); const mw = g.measureText(mine_).width; g.textAlign = 'left'; g.fillText(fit(g, caption(), W - mw - 30), 8, lay.capH / 2 + 1); }
      else g.fillText(fit(g, caption(), W - 16), 8, lay.capH / 2 + 1);
      lay.seats.forEach(p => seat(g, p, t));
      plate(g, lay.plate, t);
      status(g, t);
      if (lay.shelfH && G.me >= 0) shelf(g, t);
      if (G.mode === 'hand' && G.me < 0) { g.fillStyle = 'rgba(30,22,14,.6)'; g.fillRect(0, H - 30, W, 30); g.fillStyle = '#efe4cc'; g.font = '600 12px ' + SERIF; g.textAlign = 'center'; g.fillText('Collections are hidden until it’s your turn', W / 2, H - 15); }
      coins(g, t);
      lay.seats.forEach(p => bubble(g, p, t));
      banner(g, t);
      F.q('canvas').setAttribute('aria-label', Lt ? 'Lot ' + (S.i + 1) + ': ' + Lt.items.map(id => Game.item(id).n).join(', ') + '. ' + (Lt.high >= 0 ? name(Lt.high) + ' high at $' + Lt.price : '') : 'The sale');
    }
    function caption() {
      if (G.mode === 'camp') { const f = Game.saleById(G.id); return f.house.name + ' · ' + f.sale.room; }
      return G.mode === 'daily' ? 'The daily sale · ' + today : G.mode === 'hand' ? 'Pass and play' : 'A free sale';
    }
    function fit(g, s, w) { if (g.measureText(s).width <= w) return s; while (s.length > 3 && g.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; }
    function wrap(g, s, w, max) {
      const out = []; let line = '';
      s.split(' ').forEach(word => { const tryL = line ? line + ' ' + word : word; if (g.measureText(tryL).width > w && line) { out.push(line); line = word; } else line = tryL; });
      if (line) out.push(line);
      if (out.length > max) { out.length = max; out[max - 1] = fit(g, out[max - 1] + '…', w); }
      return out;
    }
    function rr(g, x, y, w, h, r) { K.rr(g, x, y, w, h, r); }

    // a bidder: face, paddle, name, cash, and what they are doing
    function seat(g, p, t) {
      const S = G.S, k = p.k, s = S.seats[k], L = S.lot, hk = humanSeat(k);
      const out = L && !L.done && L.out.includes(k), high = L && L.high === k && !L.done;
      g.save();
      if (out) g.globalAlpha = 0.55;
      if (hk) {
        ART.paddle(g, p.x, p.y + p.s * 0.3, k + 1, high, p.s * 0.8, high ? '#f7e7b0' : PAPER);
      } else {
        const f = fx.face[k] && fx.face[k].until > t ? fx.face[k].f : S.mood[k] < -0.35 ? 'cross' : 'calm';
        const img = headImg(s.who, f, p.s), bob = still() ? 0 : Math.sin(t / 900 + k) * 0.8;
        g.drawImage(img, p.x - p.s / 2, p.y - p.s / 2 + bob, p.s, p.s * 1.06);
        // the paddle goes up with a bid
        const up = fx.up[k] && t - fx.up[k] < 900;
        if (high || up) { const a = still() ? 1 : Math.min(1, (t - (fx.up[k] || 0)) / 160); ART.paddle(g, p.x + p.s * 0.48, p.y + p.s * 0.15 - a * p.s * 0.18, k + 1, true, p.s * 0.42, high ? '#f7e7b0' : PAPER); if (up) kick(60); }
      }
      g.restore();
      // labels: never color alone
      const ly = p.y + p.s * 0.56 + 3, fs = Math.round(12 * lay.big);
      g.textAlign = 'center'; g.textBaseline = 'top';
      rr(g, p.x - p.w / 2 + 4, ly, p.w - 8, fs * 2 + 10, 6); g.fillStyle = high ? 'rgba(247,231,176,.95)' : 'rgba(243,234,213,.9)'; g.fill();
      if (high) { g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke(); }
      g.fillStyle = INK; g.font = '700 ' + fs + 'px ' + SERIF;
      g.fillText(fit(g, name(k), p.w - 14), p.x, ly + 3);
      g.font = '600 ' + fs + 'px ' + SERIF; g.fillStyle = FADE;
      let line2 = '$' + S.cash[k];
      if (L && !L.done) {
        if (high) line2 = 'High · $' + L.price;
        else if (out) line2 = 'Out · $' + S.cash[k];
        else if (L.f === 'sealed' && L.bids[k] != null) line2 = 'Sealed · $' + S.cash[k];
        else if (L.f === 'once' && L.order[L.turn] === k) line2 = 'Thinking…';
      }
      if (L && L.f === 'sealed' && L.done && fx.open && L.bids[k] != null) line2 = 'Bid $' + L.bids[k];
      if (high) g.fillStyle = INK;
      g.fillText(fit(g, line2, p.w - 14), p.x, ly + fs + 6);
      if (L && L.f === 'sealed' && !L.done && L.bids[k] != null) envelope(g, p.x - p.s * 0.5, p.y - p.s * 0.1, p.s * 0.3);
    }
    function envelope(g, x, y, s) {
      g.save(); g.translate(x, y); rr(g, -s / 2, -s * 0.33, s, s * 0.66, 2); g.fillStyle = '#efe6cf'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke();
      g.beginPath(); g.moveTo(-s / 2, -s * 0.33); g.lineTo(0, s * 0.08); g.lineTo(s / 2, -s * 0.33); g.stroke();
      g.beginPath(); g.arc(0, s * 0.05, s * 0.09, 0, 7); g.fillStyle = RED; g.fill(); g.restore();
    }
    function bubble(g, p, t) {
      const b = fx.bubble[p.k]; if (!b || b.until < t) return;
      const fs = Math.round(12.5 * lay.big); g.font = 'italic 600 ' + fs + 'px ' + SERIF;
      const maxW = Math.min(W - 16, Math.max(150, p.w * 1.5)), lines = wrap(g, b.text, maxW - 18, 3);
      const bw = Math.min(maxW, Math.max(...lines.map(l => g.measureText(l).width)) + 18), bh = lines.length * (fs + 3) + 12;
      const bx = K.clamp(p.x - bw / 2, 6, W - bw - 6), by = p.y + p.s * 0.56 + fs * 2 + 16;
      g.save(); g.globalAlpha = Math.min(1, (b.until - t) / 300);
      g.beginPath(); g.moveTo(p.x - 7, by + 1); g.lineTo(p.x, by - 8); g.lineTo(p.x + 7, by + 1); g.closePath(); g.fillStyle = '#fffaf0'; g.fill();
      rr(g, bx, by, bw, bh, 9); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke();
      g.fillStyle = INK; g.textAlign = 'left'; g.textBaseline = 'top';
      lines.forEach((l, i) => g.fillText(l, bx + 9, by + 6 + i * (fs + 3)));
      g.restore();
    }

    // the catalog plate: the lot, numbered, drawn, named
    function plate(g, r, t) {
      const S = G.S, Lt = S.lot || (S.over || !S.lots[S.i] ? null : Object.assign({ est: Game.est(S.lots[S.i].items), done: false }, S.lots[S.i]));
      const k0 = still() ? 1 : Math.min(1, (t - fx.plate) / 300), ease = 1 - Math.pow(1 - k0, 3);
      g.save(); g.translate(0, (1 - ease) * 26); g.globalAlpha = ease;
      // the card
      g.fillStyle = 'rgba(40,24,10,.25)'; rr(g, r.x + 3, r.y + 5, r.w, r.h, 6); g.fill();
      g.fillStyle = PAPER; rr(g, r.x, r.y, r.w, r.h, 6); g.fill();
      g.strokeStyle = 'rgba(44,36,29,.55)'; g.lineWidth = 1; rr(g, r.x + 5, r.y + 5, r.w - 10, r.h - 10, 3); g.stroke();
      g.strokeStyle = 'rgba(44,36,29,.25)'; rr(g, r.x + 8, r.y + 8, r.w - 16, r.h - 16, 2); g.stroke();
      if (!Lt) { overPlate(g, r); g.restore(); return; }
      const fs = Math.round(12 * lay.big);
      // number and kind of sale
      g.textBaseline = 'top'; g.fillStyle = RED; g.font = '700 ' + Math.round(fs * 1.05) + 'px ' + SERIF; g.textAlign = 'left';
      g.fillText('LOT ' + (S.i + 1), r.x + 16, r.y + 14);
      g.textAlign = 'right'; g.fillStyle = FADE; g.font = '600 ' + fs + 'px ' + SERIF;
      g.fillText(fit(g, (KIND[Lt.kind] ? KIND[Lt.kind] + ' · ' : '') + FMT[Lt.f], r.w * 0.66), r.x + r.w - 16, r.y + 14);
      const items = Lt.items.map(Game.item), horiz = r.w / r.h > 1.3;
      const top = r.y + 14 + fs + 8, room = r.h - (top - r.y) - 12;
      let artX, artY, artS, tx, tw, ty;
      if (horiz) { artS = Math.min(room, r.w * 0.42); artX = r.x + 18; artY = top + (room - artS) / 2; tx = artX + artS + 14; tw = r.x + r.w - 18 - tx; ty = top + 6; }
      else { const textH = fs * 6.4; artS = Math.max(56, Math.min(room - textH, r.w - 40)); artX = r.x + (r.w - artS) / 2; artY = top; tx = r.x + 18; tw = r.w - 36; ty = artY + artS + 4; }
      // the drawing
      if (Lt.kind === 'notebook') ART.notebook(g, artX, artY, artS);
      else if (Lt.kind === 'mystery') ART.mystery(g, artX, artY, artS);
      else if (Lt.kind === 'three') {
        const s3 = artS * 0.56;
        g.drawImage(thingImg(items[0].id, Math.round(s3)), artX, artY + artS * 0.04, s3, s3);
        g.drawImage(thingImg(items[1].id, Math.round(s3)), artX + artS - s3, artY + artS * 0.04, s3, s3);
        ART.cloth(g, artX + (artS - s3) / 2, artY + artS - s3 * 1.02, s3);
      } else g.drawImage(thingImg(items[0].id, Math.round(artS)), artX, artY, artS, artS);
      // the words
      g.textAlign = horiz ? 'left' : 'center'; const cx = horiz ? tx : r.x + r.w / 2;
      let y = ty, nm, sub, line;
      const e = Lt.est;
      if (Lt.kind === 'notebook') { nm = 'A look in a notebook'; sub = 'Read one rival’s collection'; line = 'Duane: “Win this and you may read any one notebook in the room. Just one.”'; }
      else if (Lt.kind === 'mystery') { nm = 'Mystery box'; sub = 'Est. $' + e[0] + '–' + e[1]; line = 'Duane: “All I’ll tell you is, it’s ' + Game.hintText(Lt.hint) + '.”'; }
      else if (Lt.kind === 'three') { nm = items[0].n + ', ' + items[1].n + ', and one more'; sub = 'Est. $' + e[0] + '–' + e[1]; line = 'The third is under the cloth.'; }
      else { const it = items[0]; nm = it.n; sub = 'Est. $' + e[0] + '–' + e[1] + ' · c. ' + it.y + (Lt.kind === 'reserve' ? ' · reserve' : ''); line = it.l || ''; }
      const h1 = fs * 1.3 + 3, h3 = fs * 1.05 + 3, worth = P.values && G.me >= 0 && Lt.kind !== 'notebook' && S.lot;
      g.font = '700 ' + Math.round(fs * 1.3) + 'px ' + SERIF; const L1 = wrap(g, nm, tw, 2);
      g.font = 'italic ' + Math.round(fs * 1.05) + 'px ' + SERIF;
      const bottom = r.y + r.h - 12 - (worth ? fs + 4 : 0), fixedH = L1.length * h1 + fs + 5;
      const L3 = wrap(g, line, tw, Math.max(0, Math.min(horiz ? 5 : 3, Math.floor((bottom - ty - fixedH) / h3))));
      if (horiz) y = Math.max(ty, artY + artS * 0.55 - (fixedH + L3.length * h3) / 2);
      g.fillStyle = INK; g.font = '700 ' + Math.round(fs * 1.3) + 'px ' + SERIF;
      L1.forEach(l => { g.fillText(l, cx, y); y += h1; });
      g.font = '600 ' + fs + 'px ' + SERIF; g.fillStyle = FADE; g.fillText(fit(g, sub, tw), cx, y); y += fs + 5;
      g.font = 'italic ' + Math.round(fs * 1.05) + 'px ' + SERIF; g.fillStyle = INK;
      L3.forEach(l => { g.fillText(l, cx, y); y += h3; });
      if (worth) { const v = Math.round(Game.worth(S, G.me, Lt)); g.font = '700 ' + fs + 'px ' + SERIF; g.fillStyle = RED; g.fillText(v > 0 ? 'Worth to you: about $' + v : 'Worth nothing to you', cx, y + 2); }
      // the stamp: it fits your collection
      if (G.me >= 0 && Lt.kind !== 'notebook') {
        const th = S.seats[G.me].theme, n = Lt.items.filter(id => Game.fits(th, id)).length;
        const maybe = Lt.kind === 'mystery' || Lt.kind === 'three';
        if (n || maybe) stamp(g, horiz ? artX + artS - 18 : artX + artS + 4, artY + 22, n ? (Lt.kind === 'mystery' ? 'YOURS?' : 'YOURS') : 'MAYBE', n ? '+' + Game.gain(th, S.won[G.me], Lt.kind === 'three' ? Lt.items.slice(0, 2) : Lt.items) + ' pts' : '?', n > 0 && Lt.kind !== 'mystery');
      }
      // the hammer
      if (fx.hammer && Lt.done) { const a = still() ? 0 : Math.max(0, 1 - (t - fx.hammer) / 220); ART.gavel(g, r.x + r.w - 52, r.y + r.h - 42, 44, -0.9 * a); }
      g.restore();
    }
    function stamp(g, x, y, a, b, solid) {
      g.save(); g.translate(x, y); g.rotate(-0.18);
      g.strokeStyle = RED; g.fillStyle = solid ? 'rgba(156,59,42,.12)' : 'rgba(243,234,213,.6)'; g.lineWidth = 2; if (!solid) g.setLineDash([4, 3]);
      g.beginPath(); g.arc(0, 0, 25, 0, 7); g.fill(); g.stroke(); g.setLineDash([]);
      g.fillStyle = RED; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 11px ' + SERIF; g.fillText(a, 0, -6); g.font = '700 12px ' + SERIF; g.fillText(b, 0, 8);
      g.restore();
    }
    function overPlate(g, r) {
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK; g.font = '700 ' + Math.round(20 * lay.big) + 'px ' + SERIF;
      g.fillText('All sold', r.x + r.w / 2, r.y + r.h / 2 - 12);
      g.font = 'italic 13px ' + SERIF; g.fillStyle = FADE; g.fillText('Duane counts the money', r.x + r.w / 2, r.y + r.h / 2 + 14);
    }

    // under the plate: the price, the going, the clock, the candle
    function status(g, t) {
      const S = G.S, Lt = S.lot; if (!Lt) return;
      const y = lay.status, h = lay.statusH - 8, x0 = lay.plate.x, w = lay.plate.w, cy = y + h / 2, fs = Math.round(12 * lay.big);
      rr(g, x0, y, w, h, 8); g.fillStyle = 'rgba(30,22,14,.78)'; g.fill();
      g.textBaseline = 'middle'; g.fillStyle = '#f7ecd2';
      // left: the price
      let price = '', who = '';
      if (Lt.f === 'dutch') { price = '$' + Lt.price; who = Lt.done ? (Lt.high >= 0 ? name(Lt.high) : 'nobody') : 'and falling'; }
      else if (Lt.f === 'sealed') { price = Lt.done && Lt.high >= 0 ? '$' + Lt.price : '✉ ' + Lt.bids.filter(b => b != null).length + '/' + S.seats.length; who = Lt.done ? '' : 'envelopes in'; }
      else { price = Lt.high >= 0 ? '$' + Lt.price : '$' + Lt.open; who = Lt.high >= 0 ? name(Lt.high) : 'to start'; }
      if (Lt.done) { const last = S.log[S.log.length - 1]; if (last) { price = last.k >= 0 ? '$' + last.price : '—'; who = last.k >= 0 ? name(last.k) : 'not sold'; } }
      g.textAlign = 'left'; g.font = '700 ' + Math.round(fs * 1.9) + 'px ' + SERIF; g.fillText(price, x0 + 12, cy);
      const pw = g.measureText(price).width;
      g.font = '600 ' + fs + 'px ' + SERIF; g.fillStyle = '#d8c9a8'; g.fillText(fit(g, who, w * 0.36), x0 + 20 + pw, cy + 1);
      // right: going pips, the clock, the candle
      const rx = x0 + w - 14;
      if (Lt.f === 'open' && !Lt.done) {
        const lbl = ['', 'once', 'twice', 'gone'];
        for (let i = 0; i < 3; i++) { const px = rx - (2 - i) * 22 - 8; g.beginPath(); g.arc(px, cy - 5, 7, 0, 7); g.strokeStyle = '#f7ecd2'; g.lineWidth = 1.6; g.stroke(); if (Lt.stage > i) { g.fillStyle = '#f7ecd2'; g.fill(); } }
        g.fillStyle = '#d8c9a8'; g.font = '600 ' + fs + 'px ' + SERIF; g.textAlign = 'right'; g.fillText(Lt.stage ? 'going ' + lbl[Lt.stage] : 'bidding', rx, cy + 13);
      } else if (Lt.f === 'dutch' && !Lt.done) {
        const R = h * 0.4, cx = rx - R, a = -Math.PI / 2 + Math.PI * 2 * (Lt.price / Math.max(1, Math.round(Lt.est[1] * 1.7 + 6)));
        g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fillStyle = '#f7ecd2'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
        g.strokeStyle = RED; g.lineWidth = 2.4; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R * 0.82, cy + Math.sin(a) * R * 0.82); g.stroke();
        g.fillStyle = INK; g.beginPath(); g.arc(cx, cy, 2.2, 0, 7); g.fill();
      } else if (Lt.f === 'candle' && !Lt.done) {
        const left = Math.max(0.08, 1 - Lt.t / (Lt.end + 1)), ch = h * 0.7 * left + 4, cx = rx - 10, by = cy + h * 0.4;
        g.fillStyle = '#f1e6c4'; g.fillRect(cx - 5, by - ch, 10, ch); g.strokeStyle = INK; g.lineWidth = 1; g.strokeRect(cx - 5, by - ch, 10, ch);
        const fl = still() ? 0 : Math.sin(t / 70) * 1.2;
        g.beginPath(); g.ellipse(cx + fl * 0.4, by - ch - 7, 3.4, 7 + fl, 0, 0, 7); g.fillStyle = '#f4b03a'; g.fill();
        g.beginPath(); g.ellipse(cx, by - ch - 5, 1.6, 3.4, 0, 0, 7); g.fillStyle = '#fff3c2'; g.fill();
        g.fillStyle = '#d8c9a8'; g.font = '600 ' + fs + 'px ' + SERIF; g.textAlign = 'right'; g.fillText('candle', cx - 12, cy);
      } else if (Lt.f === 'once' && !Lt.done) {
        g.fillStyle = '#d8c9a8'; g.font = '600 ' + fs + 'px ' + SERIF; g.textAlign = 'right';
        const k = Lt.order[Lt.turn]; g.fillText(k == null ? '' : (humanSeat(k) && G.mode !== 'hand' ? 'your turn' : name(k) + '’s turn') + ' · ' + (Lt.turn + 1) + ' of ' + Lt.order.length, rx, cy);
      }
      // the chant, small, over the bar
      if (fx.chant) {
        g.font = 'italic 600 ' + fs + 'px ' + SERIF; g.textAlign = 'center'; g.textBaseline = 'bottom';
        const tw = Math.min(W - 16, g.measureText(fx.chant).width + 18), y1 = y - 3;
        rr(g, W / 2 - tw / 2, y1 - fs - 8, tw, fs + 8, 6); g.fillStyle = 'rgba(243,234,213,.92)'; g.fill();
        g.fillStyle = INK; g.fillText(fit(g, fx.chant, tw - 12), W / 2, y1 - 3);
      }
    }
    // your shelf: what you have won, the ones that fit marked
    function shelf(g) {
      const S = G.S, me = G.me, y = H - lay.shelfH, th = S.seats[me].theme, fs = Math.round(12 * lay.big);
      g.fillStyle = '#5e4330'; g.fillRect(0, y, W, lay.shelfH); g.fillStyle = 'rgba(255,240,210,.18)'; g.fillRect(0, y, W, 2);
      g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#f3e7cc'; g.font = '700 ' + fs + 'px ' + SERIF;
      const cy = y + lay.shelfH / 2, label = Game.TH[th].short;
      g.fillStyle = '#cdb994'; g.font = '600 ' + fs + 'px ' + SERIF; g.fillText('Yours', 10, cy - fs * 0.62);
      g.fillStyle = '#f3e7cc'; g.font = '700 ' + fs + 'px ' + SERIF; g.fillText(fit(g, label, 110), 10, cy + fs * 0.62);
      const x0 = Math.min(128, Math.max(g.measureText(label).width, 40) + 22), ss = lay.shelfH - 12, won = S.won[me];
      const per = Math.max(1, Math.floor((W - x0 - 8) / (ss + 4))), show = won.slice(-per);
      if (!won.length) { g.fillStyle = '#cdb994'; g.font = 'italic ' + fs + 'px ' + SERIF; g.fillText('nothing yet', x0, cy); }
      show.forEach((id, i) => {
        const x = x0 + i * (ss + 4), y0 = y + 6;
        g.drawImage(thingImg(id, Math.round(ss)), x, y0, ss, ss);
        if (Game.fits(th, id)) { g.beginPath(); g.arc(x + ss - 5, y0 + 6, 6.5, 0, 7); g.fillStyle = '#f3e7cc'; g.fill(); g.strokeStyle = RED; g.lineWidth = 1.8; g.beginPath(); g.moveTo(x + ss - 8.5, y0 + 6); g.lineTo(x + ss - 5.5, y0 + 9); g.lineTo(x + ss - 1.5, y0 + 3); g.stroke(); }
      });
    }
    function where(k) {
      const p = lay.seats.find(q => q.k === k);
      if (p) return [p.x, p.y + p.s * 0.2];
      return [W / 2, H - (lay.shelfH || 30) / 2];
    }
    function coins(g, t) {
      fx.coins.forEach(c => {
        const k = (t - c.t) / 650; if (k < 0 || k > 1.15) return;
        const a = where(c.from), b = where(c.to), e = Math.min(1, k), q = e < 0.5 ? 2 * e * e : 1 - Math.pow(-2 * e + 2, 2) / 2;
        const x = a[0] + (b[0] - a[0]) * q, y = a[1] + (b[1] - a[1]) * q - Math.sin(q * Math.PI) * 50;
        g.save(); g.globalAlpha = k > 1 ? Math.max(0, (1.15 - k) / 0.15) : 1;
        g.beginPath(); g.arc(x, y, 9, 0, 7); g.fillStyle = '#d9b650'; g.fill(); g.strokeStyle = '#7a5a20'; g.lineWidth = 1.4; g.stroke();
        g.fillStyle = INK; g.font = '700 11px ' + SERIF; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', x, y + 0.5);
        if (k > 0.85) { g.font = '700 12px ' + SERIF; g.fillStyle = '#fffaf0'; g.strokeStyle = INK; g.lineWidth = 3; g.strokeText('+$' + c.v, b[0], b[1] - 22); g.fillText('+$' + c.v, b[0], b[1] - 22); }
        g.restore();
      });
    }
    function banner(g, t) {
      const b = fx.banner; if (!b || t - b.t > 1900) return;
      const r = lay.plate, k = still() ? 1 : Math.min(1, (t - b.t) / 180), sc = 1.4 - 0.4 * k;
      g.save(); g.translate(r.x + r.w / 2, r.y + r.h * 0.42); g.rotate(-0.12); g.scale(sc, sc); g.globalAlpha = Math.min(1, k * 1.4) * Math.min(1, (1900 - (t - b.t)) / 300);
      g.font = '800 34px ' + SERIF; const tw = Math.max(g.measureText(b.text.toUpperCase()).width, 120) + 28;
      g.strokeStyle = RED; g.lineWidth = 3.5; rr(g, -tw / 2, -30, tw, b.sub ? 66 : 50, 6); g.fillStyle = 'rgba(243,234,213,.88)'; g.fill(); g.stroke();
      g.fillStyle = RED; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(b.text.toUpperCase(), 0, -6);
      if (b.sub) { g.font = '700 14px ' + SERIF; g.fillText(b.sub, 0, 22); }
      g.restore(); kick(80);
    }

    // =========================================================================
    // The notebook: your collection, and what you think of everybody else's
    // =========================================================================
    function notebook(final, done) {
      if (!G || !ST) return;
      F.coach.done();
      const S = G.S, me = G.mode === 'hand' ? G.me : 0;
      if (me < 0) { F.flash('Wait for your turn', 1200); return; }
      const th = S.seats[me].theme, mineP = Game.points(th, S.won[me]);
      const mineList = S.won[me].map(id => { const it = Game.item(id), ok = Game.fits(th, id); return '<li class="' + (ok ? 'fit' : '') + '">' + (ok ? K.icon('check') : '<i></i>') + K.esc(it.n) + '</li>'; }).join('') || '<li class="none">Nothing yet</li>';
      const rows = S.seats.map((s, j) => {
        if (j === me) return '';
        const P_ = ST.PEOPLE[s.who] || {}, bought = S.won[j].map(id => Game.item(id).n), bids = Object.keys(S.seen[j]).map(i => [+i, S.seen[j][i]]).filter(x => !S.log[x[0]] || S.log[x[0]].k !== j).slice(-4);
        const looked = S.peek[me].includes(j), choice = S.guess[me][j];
        const chips = S.cands.filter(c => c !== th).map(c => '<button type="button" class="ck-chip" data-j="' + j + '" data-th="' + c + '" aria-pressed="' + (choice === c) + '">' + K.esc(Game.TH[c].short) + '</button>').join('');
        return '<div class="es-rival"><canvas class="es-face" data-who="' + K.esc(s.who) + '" width="56" height="60"></canvas><div class="es-rmain">' +
          '<b>' + K.esc(name(j)) + '</b>' + (P_.role ? '<span class="es-role">' + K.esc(P_.role) + '</span>' : '') +
          (looked ? '<p class="es-looked">' + K.icon('eye') + 'You read it: ' + K.esc(Game.TH[s.theme].name) + '</p>' : '') +
          '<p><span class="ck-k">Bought</span> ' + (bought.length ? K.esc(bought.join(', ')) : '—') + '</p>' +
          (bids.length ? '<p><span class="ck-k">Bid on</span> ' + bids.map(x => K.esc(lotName(x[0])) + ' $' + x[1]).join(', ') + '</p>' : '') +
          (P.values && P_.tell ? '<p class="es-tell">' + K.esc(P_.tell) + '</p>' : '') +
          '<div class="ck-chips">' + chips + '</div></div></div>';
      }).join('');
      const sh = F.sheet({
        title: final ? 'Who collects what?' : 'Notebook', cls: 'es-sheet', live: !final,
        html: '<div class="es-nb"><div class="es-mine"><span class="ck-k">Your collection</span><b>' + K.esc(Game.TH[th].name) + '</b><span class="es-pts">' + mineP.pts + ' points so far · ' + mineP.n + ' thing' + (mineP.n === 1 ? '' : 's') + '</span><ul>' + mineList + '</ul></div>' +
          (G.mode === 'camp' ? '<p class="es-goal">' + K.icon('target') + K.esc(Game.goalText(G.id)) + '</p>' : '') +
          '<span class="ck-k es-guess-k">Guesses · 2 points each</span>' + rows + '</div>',
        buttons: final ? [{ label: 'Show the results', go: true }] : null,
        closed: () => { if (done) done(); else pump(); }
      });
      sh.qa('.es-face').forEach(c => { const x = c.getContext('2d'), d = Math.min(2, window.devicePixelRatio || 1); c.width = 56 * d; c.height = 60 * d; c.style.width = '56px'; c.style.height = '60px'; x.scale(d, d); ART.head(x, (ST.PEOPLE[c.dataset.who] || {}).look, 28, 28, 54, 'calm', 0); });
      sh.qa('.ck-chip').forEach(b => b.addEventListener('click', () => {
        const j = +b.dataset.j, on = b.getAttribute('aria-pressed') === 'true';
        Game.act(S, me, { a: 'guess', j, th: on ? null : b.dataset.th });
        sh.qa('.ck-chip[data-j="' + j + '"]').forEach(x => x.setAttribute('aria-pressed', !on && x === b));
        F.play('pop'); saveSoon();
      }));
    }
    const lotName = i => { const l = G.S.lots[i]; if (!l) return '?'; return l.kind === 'mystery' ? 'the mystery box' : l.kind === 'notebook' ? 'the notebook' : Game.item(l.items[0]).n.toLowerCase(); };
    function chooseLook(k) {
      if (looking) return; looking = true;
      const S = G.S;
      const go = () => {
        const sh = F.sheet({ title: 'Whose notebook?', stay: true, html: '<div class="ck-list">' + S.seats.map((s, j) => j === k ? '' : '<button type="button" class="ck-row" data-j="' + j + '"><span class="main"><b>' + K.esc(name(j)) + '</b><span class="sub">' + (S.peek[k].includes(j) ? 'Read already' : K.esc((ST.PEOPLE[s.who] || {}).role || '')) + '</span></span>' + K.icon('eye') + '</button>').join('') + '</div>' });
        sh.qa('[data-j]').forEach(b => b.addEventListener('click', () => {
          const j = +b.dataset.j; Game.act(S, k, { a: 'look', j }); F.play('flip'); looking = false; sh.close();
          F.result({ title: name(j) + '’s notebook', html: '<p class="es-reveal">' + K.esc(Game.TH[S.seats[j].theme].name) + '</p>', buttons: [{ label: 'Go on', go: true }], closed: () => { if (G.mode === 'hand') G.me = -1; hud(); pump(); } });
        }));
      };
      if (G.mode === 'hand') { G.me = -1; showCover('<b>' + K.esc(name(k)) + '</b><span>You won a look</span>', 'I’m ' + name(k), () => { G.me = k; go(); }); } else go();
    }

    // =========================================================================
    // The end of a sale: the guesses, the reveal, the story goes on
    // =========================================================================
    function finish() {
      F.stop(timer);
      if (G.fin) return; G.fin = 1;
      const S = G.S;
      if (G.mode === 'hand') { S.seats.forEach((s, k) => { S.guess[k] = {}; }); return reveal(); }
      if (S.seats.some((s, j) => j !== 0 && !S.guess[0][j])) return notebook(true, reveal);
      reveal();
    }
    function reveal() {
      const S = G.S, rk = Game.ranking(S), sc = Game.score(S), me = 0;
      const place = rk.findIndex(x => x.k === me) + 1, mineS = sc[me];
      const table = '<table class="es-table"><tr><th></th><th>Collection</th><th>Pts</th></tr>' + rk.map((r, i) => '<tr class="' + (humanSeat(r.k) ? 'me' : '') + '"><td><b>' + ORD[i] + '</b> ' + K.esc(name(r.k)) + '</td><td>' + (G.mode !== 'hand' && r.k !== me ? (S.guess[me][r.k] === r.theme ? K.icon('check') + ' ' : S.guess[me][r.k] ? '✗ ' : '') : '') + K.esc(Game.TH[r.theme].short) + ' · ' + r.n + '</td><td><b>' + r.total + '</b></td></tr>').join('') + '</table>';
      if (G.mode === 'hand') {
        F.play('win');
        return F.result({ title: name(rk[0].k) + ' wins', html: table, party: true, buttons: [{ label: 'Again', go: true, run: () => { startHand(G.opts); } }, { label: 'Done', run: () => startCamp(nextSale()) }] });
      }
      const rows = [['Place', ORD[place - 1] + ' of ' + S.seats.length], ['Collection', String(mineS.set)], ['Cash', String(mineS.cash)], ['Guesses', mineS.right + ' right'], ['Total', String(mineS.total)]];
      if (G.mode === 'daily') {
        const old = D.state.d[today], better = !old || mineS.total > old.pts;
        if (better) { D.state.d[today] = { pts: mineS.total, place }; D.save(); }
        K.daily(ID, ORD[place - 1] + ', ' + mineS.total + ' pts', { day: today });
        F.play(place === 1 ? 'win' : 'goal');
        return F.result({ title: 'Daily sale: ' + ORD[place - 1], stars: Math.max(0, 4 - place), html: table, rows: [['Points', String(mineS.total), better && !!old], ['Streak', K.plural(K.streak(D.state.d, today).cur, 'day')]], party: place === 1, buttons: [{ label: 'Share', icon: 'share', run: () => { K.share({ text: 'Estate Sale ' + today + ': ' + ORD[place - 1] + ' of 4, ' + mineS.total + ' points' }); return false; } }, { label: 'Houses', go: true, run: () => startCamp(nextSale()) }] });
      }
      if (G.mode === 'free') {
        const f = D.state.free; f.played++; if (place === 1) f.won++; const better = mineS.total > f.best; if (better) f.best = mineS.total; D.save();
        F.play(place === 1 ? 'win' : 'goal');
        return F.result({ title: place === 1 ? 'You win the sale' : ORD[place - 1] + ' place', html: table, rows: [['Points', String(mineS.total), better], ['Won', f.won + ' of ' + f.played]], party: place === 1, buttons: [{ label: 'Houses', run: () => startCamp(nextSale()) }, { label: 'Again', go: true, run: () => startFree(G.opts) }] });
      }
      // the campaign
      const id = G.id, f = Game.saleById(id), met = Game.goalMet(S, id, me), allRight = mineS.right === S.seats.length - 1;
      const stars = met ? 1 + (place === 1 ? 1 : 0) + (allRight ? 1 : 0) : 0;
      const rec = D.state.sales[id] || { done: 0, goal: 0, tries: 0, best: 0, place: 0 };
      rec.done = 1; rec.tries++; rec.goal = rec.goal || (met ? 1 : 0); rec.best = Math.max(rec.best, stars); rec.place = rec.place ? Math.min(rec.place, place) : place;
      D.state.sales[id] = rec;
      const found = S.won[me].includes(f.sale.item), had = D.state.shop.includes(f.sale.item);
      S.won[me].forEach(x => { if (!D.state.shop.includes(x) && D.state.shop.length < 600) D.state.shop.push(x); });
      if (!found && !had) { const w = winnerOf(f.sale.item); if (w > 0) D.state.choice['w' + id] = S.seats[w].who; }
      D.save(); G.tries = rec.tries;
      F.play(met ? 'win' : found ? 'goal' : 'lose');
      const it = Game.item(f.sale.item);
      F.result({ title: found ? 'Found: ' + it.n : winnerOf(it.id) >= 0 ? 'Gone to ' + name(winnerOf(it.id)) : 'It didn’t sell', stars, html: '<p class="es-goalline">' + (met ? K.icon('check') : K.icon('x')) + K.esc(Game.goalText(id)) + '</p>' + table, rows: rows.slice(0, 1).concat([rows[4]]), party: met,
        buttons: met ? [{ label: 'Again', run: () => startCamp(id) }, { label: 'Go on', go: true, run: () => after(id, true) }] : found ? [{ label: 'Try again', run: () => startCamp(id) }, { label: 'Go on', go: true, run: () => after(id, true) }] : [{ label: 'Go on', run: () => after(id, false) }, { label: 'Try again', go: true, run: () => startCamp(id) }] });
    }
    const winnerOf = id => { const r = G.S.log.find(l => l.items.includes(id)); return r && r.k >= 0 ? r.k : -1; };

    // the story after a sale: what was found, a postcard, the end of a house, a visitor, the next house
    function after(id, met) {
      const f = Game.saleById(id), s = f.sale, h = f.house, steps = [];
      if (met) steps.push(done => scene([['doc', s.got.text, s.got.title]].concat(s.got.after || []), { key: 'f' + id, title: s.got.title }, done));
      else steps.push(done => scene(s.miss, { key: 'm' + id, title: s.room }, done));
      if (ST.POSTCARDS[id]) steps.push(done => scene([['fran', ST.POSTCARDS[id]]], { key: 'c' + id, title: 'The mail' }, done));
      if (id === h.sales[5].id) {
        if (h.outro.length) steps.push(done => scene(h.outro, { key: 'o' + h.n, title: h.name }, done));
        steps.push(done => broughtBack(h, done));
        const v = ST.VISITS.find(x => x.after === h.n);
        if (v) steps.push(done => visit(v, done));
        if (h.n === 6) steps.push(done => finale(done));
      }
      const run = i => { if (!F.open) return; if (i >= steps.length) { if (id === '6-6') { startCamp(nextAfter(id), true); return houses(); } return startCamp(nextAfter(id)); } steps[i](() => run(i + 1)); };
      run(0);
    }
    // at the end of a house, one thing that got away comes back to the shop, carried by whoever took it
    function broughtBack(h, done) {
      const s = h.sales.find(x => !D.state.shop.includes(x.item) && !D.state.flags['b' + x.item]);
      if (!s) return done();
      const who = D.state.choice['w' + s.id] && ST.PEOPLE[D.state.choice['w' + s.id]] ? D.state.choice['w' + s.id] : s.rivals[0], it = Game.item(s.item);
      D.state.flags['b' + s.item] = 1; if (!D.state.shop.includes(s.item)) D.state.shop.push(s.item); D.save();
      scene([['', 'The bell over the shop door. ' + ST.PEOPLE[who].name + ' has brought something back: ' + it.n + '.'], [who, ST.PEOPLE[who].back], ['doc', s.got.text, s.got.title]], { key: 'b' + s.id, title: 'Brought back' }, done);
    }
    function nextAfter(id) { const l = seq(), i = l.indexOf(id), n = l.slice(i + 1).find(x => !(D.state.sales[x] && D.state.sales[x].done)); return n || nextSale(); }

    // ---- a scene: one line at a time, a face or a paper; skippable; kept in the journal
    function scene(lines, o, done) {
      const parts = [];
      lines.forEach(l => { if (l[1].split(' ').length <= 62) return parts.push(l); splitLong(l[1]).forEach(p => parts.push([l[0], p, l[2]])); });
      let i = 0, fin = false;
      const end = () => { if (fin) return; fin = true; if (o.key) { D.state.read[o.key] = 1; D.save(); } done && done(); };
      const sh = F.sheet({ title: o.title || '', cls: 'es-scene', html: '<div class="es-line"></div>', buttons: [{ label: 'Skip', run: () => true }, { label: 'Next', go: true, run: () => { i++; if (i >= parts.length) return true; paint(); F.play('flip'); return false; } }], closed: end });
      function paint() {
        const l = parts[i], who = l[0], P_ = ST.PEOPLE[who];
        const box = sh.q('.es-line');
        if (who === 'doc') box.innerHTML = '<div class="es-doc">' + (l[2] ? '<b>' + K.esc(l[2]) + '</b>' : '') + '<p>' + K.esc(l[1]) + '</p></div>';
        else if (!who) box.innerHTML = '<p class="es-narr">' + K.esc(l[1]) + '</p>';
        else box.innerHTML = '<div class="es-say">' + (who === 'you' ? '<div class="es-you">' + K.icon('user') + '</div>' : '<canvas class="es-face"></canvas>') + '<div><b>' + K.esc(P_ ? P_.name : who) + '</b>' + (P_ && P_.role && who !== 'you' ? '<span class="es-role">' + K.esc(P_.role) + '</span>' : '') + '<p class="' + (who === 'you' ? 'es-thought' : '') + '">' + K.esc(l[1]) + '</p></div></div>';
        const c = box.querySelector('canvas');
        if (c && P_) { const d = Math.min(2, window.devicePixelRatio || 1); c.width = 64 * d; c.height = 68 * d; c.style.width = '64px'; c.style.height = '68px'; const x = c.getContext('2d'); x.scale(d, d); ART.head(x, P_.look, 32, 32, 62, faceOf(l[1], who), 0); }
        if (sh.go) sh.go.querySelector('span').textContent = i === parts.length - 1 ? 'Go on' : 'Next';
        if (o.sub && i === 0) box.insertAdjacentHTML('afterbegin', '<p class="es-sub">' + K.esc(o.sub) + '</p>');
      }
      paint();
    }
    function splitLong(t) {
      const out = []; let cur = '';
      t.split('. ').forEach((x, i, a) => { const s = x + (i < a.length - 1 ? '.' : ''); if ((cur + ' ' + s).split(' ').length > 58 && cur) { out.push(cur.trim()); cur = s; } else cur = cur ? cur + ' ' + s : s; });
      if (cur) out.push(cur.trim());
      return out;
    }
    function faceOf(text, who) { if (/!/.test(text)) return who === 'arvid' ? 'happy' : 'grin'; if (/\?/.test(text)) return 'think'; if (/sorry|can’t|gone|died|dead|buried|ashamed/i.test(text)) return 'sad'; if (who === 'tamblyn') return 'smug'; if (who === 'penny') return 'sly'; return 'calm'; }
    function visit(v, done) {
      scene(v.lines, { key: 'v' + v.after, title: v.title }, () => {
        let picked = null;
        const sh = F.sheet({ title: v.title, stay: true, html: '<div class="ck-list">' + v.choices.map((c, i) => '<button type="button" class="ck-row" data-i="' + i + '"><span class="main"><b>' + K.esc(c[0]) + '</b></span>' + K.icon('right') + '</button>').join('') + '</div>' });
        sh.qa('[data-i]').forEach(b => b.addEventListener('click', () => {
          picked = v.choices[+b.dataset.i][1];
          D.state.choice['v' + v.after] = picked; D.state.flags[picked] = 1;
          if (picked === 'tamblyn_yes') ['s3b', 's4b'].forEach(x => { const i = D.state.shop.indexOf(x); if (i >= 0) D.state.shop.splice(i, 1); });
          if (picked === 'penny_yes') D.state.shop = D.state.shop.filter(x => Game.item(x).h !== 2);
          D.save(); sh.close();
          scene(v.reply[picked], { key: 'v' + v.after + picked }, done);
        }));
      });
    }
    // the end: what the pieces make possible, and what the player does with them
    function finale(done) {
      const has = {}; ['s1a', 's1b', 's1c', 's1d', 's1e', 's1f', 's2a', 's2b', 's2c', 's2d', 's2e', 's2f', 's3a', 's3b', 's3c', 's3d', 's3e', 's3f', 's4a', 's4b', 's4c', 's4d', 's4e', 's4f', 's5a', 's5b', 's5c', 's5d', 's5e', 's5f', 's6a', 's6b', 's6c', 's6d', 's6e', 's6f'].forEach(x => { if (D.state.shop.includes(x)) has[x] = 1; });
      const parts = ST.PARTS.every(x => has[x]) && D.state.choice.v5 !== 'tamblyn_yes', truth = ST.TRUTH.every(x => has[x]);
      const ch = { tamblyn: D.state.choice.v5 === 'tamblyn_yes' };
      const ask = (title, text, a, b, k, next) => { let v = null; F.sheet({ title, stay: true, html: '<p class="es-narr">' + K.esc(text) + '</p>', buttons: [{ label: b[0], run: () => { v = b[1]; } }, { label: a[0], go: true, run: () => { v = a[1]; } }], closed: () => { ch[k] = v; next(); } }); };
      const tell = () => truth ? ask('The papers', 'The ledger stubs, the receipt, the crate label, Cordelia’s letter. Bev Kruse at the Herald would print every word.', ['Take them to the Herald', 'tell'], ['Keep them', 'keep'], 'paper', end) : end();
      const end = () => {
        const key = ST.ending(has, ch); D.state.ends[key] = 1; D.save();
        const E = ST.ENDINGS[key];
        scene(E.lines, { key: 'e' + key, title: E.title }, () => {
          F.play('win');
          F.result({ title: E.title, html: '<p class="es-reveal">Ending ' + Object.keys(D.state.ends).length + ' of 5 found</p><p class="es-narr">' + Object.keys(has).length + ' of 36 pieces of the story in your shop</p>', party: true, buttons: [{ label: 'Go on', go: true }], closed: done });
        });
      };
      if (parts) ask('The tower', 'The escapement, the key, the bob. Kenji has his screwdrivers. Arvid has the clock-room key.', ['Climb the tower', 'yes'], ['Leave it stopped', 'no'], 'wind', tell); else tell();
    }

    // =========================================================================
    // The sheets: houses, journal, shop, people, a free sale, pass and play, settings
    // =========================================================================
    function houses() {
      if (!ST) return;
      const html = ST.HOUSES.map(h => '<div class="es-house"><div class="es-hname"><b>' + K.esc(h.name) + '</b><span>' + K.esc(h.where + ' · ' + h.when) + '</span></div><div class="ck-cells es-cells">' + h.sales.map((s, i) => {
        const r = D.state.sales[s.id] || {}, ok = reachable(s.id), cur = G && G.mode === 'camp' && G.id === s.id;
        return '<button type="button" class="ck-cell' + (r.done ? ' done' : '') + '" data-id="' + s.id + '"' + (ok ? '' : ' disabled') + (cur ? ' aria-current="true"' : '') + ' aria-label="' + K.esc(s.room) + '"><b>' + (i + 1) + '</b><small>' + (r.done ? '★'.repeat(r.best) + '☆'.repeat(3 - r.best) : ok ? 'next' : '') + '</small></button>';
      }).join('') + '</div></div>').join('');
      const stars = Object.keys(D.state.sales).reduce((a, k) => a + D.state.sales[k].best, 0);
      const sh = F.sheet({ title: 'Houses · ★ ' + stars + ' of 108', cls: 'es-sheet', html: '<div class="es-houses">' + html + '</div>' });
      sh.qa('[data-id]').forEach(b => b.addEventListener('click', () => { sh.close(); startCamp(b.dataset.id); }));
    }
    function journal() {
      if (!ST) return;
      const R = D.state.read, rows = [];
      const add = (key, title, sub, lines, o) => { if (R[key]) rows.push({ title, sub, lines, o }); };
      ST.HOUSES.forEach(h => {
        add('i' + h.n, h.name, h.owner + ', ' + h.life, h.intro, { title: h.name });
        h.sales.forEach(s => {
          add('f' + s.id, s.got.title, 'Found at ' + h.name, [['doc', s.got.text, s.got.title]].concat(s.got.after || []), { title: s.got.title });
          if (ST.POSTCARDS[s.id]) add('c' + s.id, 'A postcard from Fran', '', [['fran', ST.POSTCARDS[s.id]]], { title: 'The mail' });
        });
        h.sales.forEach(s => add('b' + s.id, s.got.title, 'Brought back to the shop', [['doc', s.got.text, s.got.title]], { title: s.got.title }));
        add('o' + h.n, 'After ' + h.name, '', h.outro, { title: h.name });
        const v = ST.VISITS.find(x => x.after === h.n); if (v) add('v' + h.n, v.title, 'At the shop', v.lines.concat(D.state.choice['v' + h.n] ? v.reply[D.state.choice['v' + h.n]] : []), { title: v.title });
      });
      Object.keys(ST.ENDINGS).forEach(k => add('e' + k, ST.ENDINGS[k].title, 'An ending', ST.ENDINGS[k].lines, { title: ST.ENDINGS[k].title }));
      const found = D.state.shop.filter(id => Game.item(id) && Game.item(id).story).length;
      const sh = F.sheet({ title: 'Journal · ' + found + ' of 36 found', cls: 'es-sheet', html: rows.length ? '<div class="ck-list">' + rows.map((r, i) => '<button type="button" class="ck-row" data-i="' + i + '"><span class="main"><b>' + K.esc(r.title) + '</b>' + (r.sub ? '<span class="sub">' + K.esc(r.sub) + '</span>' : '') + '</span>' + K.icon('book') + '</button>').join('') + '</div>' : '<div class="ck-empty">Nothing yet</div>' });
      sh.qa('[data-i]').forEach(b => b.addEventListener('click', () => { const r = rows[+b.dataset.i]; sh.close(); scene(r.lines, r.o, () => {}); }));
    }
    function shop() {
      const list = D.state.shop.filter(id => Game.item(id)), story = list.filter(id => Game.item(id).story);
      const sh = F.sheet({ title: 'Dolan’s · ' + list.length + ' of ' + Game.DB.items.length, cls: 'es-sheet', full: true, html: list.length ? '<p class="es-shopk">' + story.length + ' of 36 pieces of the story</p><div class="es-shop"></div><div class="es-pick"></div>' : '<div class="ck-empty">The shelves are empty. Win something.</div>' });
      const box = sh.q('.es-shop'); if (!box) return;
      const order = story.concat(list.filter(id => !Game.item(id).story));
      order.forEach(id => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'es-item' + (Game.item(id).story ? ' story' : ''); b.setAttribute('aria-label', Game.item(id).n);
        const c = document.createElement('canvas'), d = Math.min(2, window.devicePixelRatio || 1); c.width = 64 * d; c.height = 64 * d; const x = c.getContext('2d'); x.scale(d, d); ART.draw(x, Game.item(id), 0, 0, 64);
        b.append(c); box.append(b);
        b.addEventListener('click', () => { const it = Game.item(id); sh.q('.es-pick').innerHTML = '<b>' + K.esc(it.n) + '</b><span>c. ' + it.y + ' · grade ' + it.q + '</span><p>' + K.esc(it.l || '') + '</p>'; F.play('pop'); });
      });
    }
    function people() {
      if (!ST) return;
      const met = {}; ST.HOUSES.forEach(h => h.sales.forEach(s => { if (D.state.sales[s.id] && D.state.sales[s.id].done) s.rivals.forEach(w => { met[w] = 1; }); }));
      if (G) G.S.seats.forEach(s => { met[s.who] = 1; }); ST.BIDDERS.forEach(w => { if (D.state.flags['m' + w]) met[w] = 1; });
      const sh = F.sheet({ title: 'People', cls: 'es-sheet', html: ST.BIDDERS.map(w => { const p = ST.PEOPLE[w], m = met[w]; return '<div class="es-rival' + (m ? '' : ' unmet') + '"><canvas class="es-face" data-who="' + w + '"></canvas><div class="es-rmain"><b>' + K.esc(m ? p.name : '?') + '</b><span class="es-role">' + K.esc(m ? p.role : 'Not met yet') + '</span>' + (m ? '<p>' + K.esc(p.about) + '</p><p class="es-tell">' + K.icon('eye') + K.esc(p.tell) + '</p>' : '') + '</div></div>'; }).join('') });
      sh.qa('.es-face').forEach(c => { const d = Math.min(2, window.devicePixelRatio || 1); c.width = 56 * d; c.height = 60 * d; c.style.width = '56px'; c.style.height = '60px'; const x = c.getContext('2d'); x.scale(d, d); if (met[c.dataset.who]) ART.head(x, ST.PEOPLE[c.dataset.who].look, 28, 28, 54, 'calm', 0); else { x.fillStyle = 'rgba(128,128,128,.25)'; x.beginPath(); x.arc(28, 26, 18, 0, 7); x.fill(); x.fillRect(12, 44, 32, 14); } });
    }
    function field(label, node) { const f = K.el('div', { class: 'ck-field es-field' }); f.append(K.el('span', { class: 'ck-k' }, label), node); return f; }
    function freeSheet() {
      const o = Object.assign({ rivals: 3, lots: 9, formats: 'mixed', kinds: 'mixed' }, P.free);
      const node = K.el('div', { class: 'es-form' });
      node.append(field('Rivals', K.seg({ options: [[2, '2'], [3, '3'], [4, '4']], value: o.rivals, onChange: v => { o.rivals = v; } })),
        field('Lots', K.seg({ options: [[6, '6'], [9, '9'], [12, '12']], value: o.lots, onChange: v => { o.lots = v; } })),
        field('Ways to sell', K.seg({ options: [['open', 'Open'], ['mixed', 'Three'], ['all', 'All five']], value: o.formats, onChange: v => { o.formats = v; } })),
        field('Lots', K.seg({ options: [['plain', 'Plain'], ['mixed', 'With surprises']], value: o.kinds, onChange: v => { o.kinds = v; } })));
      F.sheet({ title: 'Free sale', node, buttons: [{ label: 'Start', go: true, run: () => { P.set('free', o); startFree(o); } }] });
    }
    function handSheet() {
      const o = Object.assign({ people: 2, bots: 1 }, P.hand);
      const node = K.el('div', { class: 'es-form' });
      node.append(field('People', K.seg({ options: [[2, '2'], [3, '3'], [4, '4']], value: o.people, onChange: v => { o.people = v; } })),
        field('Bidders from town', K.seg({ options: [[0, 'None'], [1, '1'], [2, '2']], value: o.bots, onChange: v => { o.bots = v; } })));
      F.sheet({ title: 'Pass and play', node, buttons: [{ label: 'Start', go: true, run: () => { P.set('hand', o); startHand(o); } }] });
    }
    function settings() {
      const node = K.el('div', { class: 'es-form' });
      node.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => { F.setSound(v); ambience(v); } }),
        K.toggle({ label: 'Room murmur', value: !!P.murmur, onChange: v => { P.set('murmur', v ? 1 : 0); ambience(!!v); } }),
        field('Rivals', K.seg({ options: [[0, 'Easygoing'], [1, 'Fair'], [2, 'Sharp']], value: P.str, onChange: v => { P.set('str', v); if (G) G.S.seats.forEach(s => { if (!s.human) s.str = v; }); } })),
        field('Pace', K.seg({ options: [[0, 'Calm'], [1, 'Normal'], [2, 'Brisk']], value: P.pace, onChange: v => { P.set('pace', v); if (G) G.S.calm = v === 0; } })),
        K.toggle({ label: 'Show what things are worth to you, and tells', value: !!P.values, onChange: v => { P.set('values', v ? 1 : 0); draw(); } }),
        K.toggle({ label: 'Larger text', value: !!P.big, onChange: v => { P.set('big', v ? 1 : 0); F.root.classList.toggle('es-big', !!v); layout(); } }),
        K.el('button', { type: 'button', class: 'ck-b no es-over', onclick: () => F.confirm({ title: 'Start over?', text: 'Every house, the shop, the journal and the endings go back to nothing.', ok: 'Start over', no: true }).then(y => { if (!y) return; const d = D.state; Object.assign(d, Game.clean({})); D.save(); P.set('game', null); startCamp('1-1'); }) }, 'Start over'));
      F.sheet({ title: 'Settings', node, closed: () => pump() });
    }
    F.root.classList.toggle('es-big', !!P.big);

    // =========================================================================
    // The room murmurs: a few voices, made of noise, while a sale is on
    // =========================================================================
    let amb = null;
    function ambience(on) {
      if (on && (!F.soundOn || !P.murmur || !G || G.S.over || F.min || !F.open)) on = false;
      if (on && !amb) {
        let a; try { a = K.audio(); } catch (e) { a = null; }
        if (!a || a.state === 'closed') return;
        const len = a.sampleRate * 3, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0), r = K.rng('murmur');
        let last = 0; for (let i = 0; i < len; i++) { last = (last + 0.02 * (r() * 2 - 1)) / 1.02; d[i] = last * 3.2; }
        const src = a.createBufferSource(); src.buffer = buf; src.loop = true;
        const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.8;
        const gain = a.createGain(); gain.gain.value = 0;
        const lfo = a.createOscillator(), lg = a.createGain(); lfo.frequency.value = 0.23; lg.gain.value = 0.012; lfo.connect(lg); lg.connect(gain.gain);
        src.connect(bp); bp.connect(gain); gain.connect(a.destination);
        src.start(); lfo.start(); gain.gain.setTargetAtTime(0.03, a.currentTime, 0.6);
        amb = { a, src, lfo, gain };
      } else if (!on && amb) {
        const m = amb; amb = null;
        try { m.gain.gain.setTargetAtTime(0, m.a.currentTime, 0.15); setTimeout(() => { try { m.src.stop(); m.lfo.stop(); m.gain.disconnect(); } catch (e) {} }, 500); } catch (e) {}
      }
    }

    F.peek = () => ({ G, barKey, lay, busy: F.busy, cover: !cover.hidden, plate: lay && lay.plate, at: act => { const b = bar.querySelector('[data-act="' + act + '"]'); if (!b) return null; const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; } });
  }

  Cade.registerWidget({
    name: 'Estate Sale',
    description: "Bid on a dead town's junk for a secret collection: every winning bid is split among the losers. Six houses, 36 sales, a stopped courthouse clock, five endings",
    icon: '🕰️',
    tags: 'game,auction,bluff,collecting,economy,ai,story,bidding,antiques,junk,mystery,campaign,daily,pass and play,board',
    open
  });
})();
