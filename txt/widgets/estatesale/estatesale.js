/* Estate Sale: a quick auction. One button bids; a clock ring runs round the lot; when the hammer falls the winner pays
 * and the price is split among everybody else. Win what fits the five shapes of your secret collection, push up what
 * the others want, let go in time and get paid for it.
 * The rules and the rivals' minds need no page: node txt/widgets/estatesale/estatesale.test.js
 * Things: estatesale-items.js; drawings: estatesale-art.js */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;
  let DB = NODE ? require('./estatesale-items.js') : null;

  // =========================================================================
  // Chance that can be kept: the state is one number, so a sale can be saved
  // =========================================================================
  const seedOf = s => (typeof s === 'number' ? s >>> 0 : K.hash(String(s)) >>> 0) || 1;
  function rnd(S) { let t = (S.r = (S.r + 0x6D2B79F5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const rint = (S, n) => Math.floor(rnd(S) * n);
  const rpick = (S, l) => l[rint(S, l.length)];
  const rrange = (S, a, b) => a + rnd(S) * (b - a);
  function rshuffle(S, l) { for (let i = l.length - 1; i > 0; i--) { const j = rint(S, i + 1); const x = l[i]; l[i] = l[j]; l[j] = x; } return l; }

  // =========================================================================
  // The shapes of a collection: what a thing must be to fill one
  // =========================================================================
  const SHAPES = [
    ['blue', 'Blue', it => it.c === 'blue'], ['red', 'Red', it => it.c === 'red'], ['white', 'White', it => it.c === 'white'], ['black', 'Black', it => it.c === 'black'],
    ['gold', 'Gold', it => it.c === 'gold' || it.c === 'yellow' || it.m === 'brass'], ['silver', 'Silver', it => it.c === 'silver' || it.m === 'silver'],
    ['handle', 'Handle', it => !!it.t.handle], ['pair', 'Pair', it => !!it.t.pair], ['light', 'Light', it => !!it.t.light], ['time', 'Time', it => !!it.t.time],
    ['noise', 'Noisy', it => !!it.t.noise], ['water', 'Water', it => !!it.t.water], ['face', 'Face', it => !!it.t.face], ['round', 'Round', it => !!it.t.round],
    ['words', 'Words', it => !!it.t.words], ['animal', 'Animal', it => !!it.t.animal], ['toy', 'Toy', it => !!it.t.toy], ['kitchen', 'Kitchen', it => !!it.t.kitchen],
    ['glass', 'Glass', it => it.m === 'glass'], ['wood', 'Wood', it => it.m === 'wood'], ['music', 'Music', it => !!it.t.music], ['pocket', 'Pocket', it => !!it.t.pocket]
  ];
  const SH = {}; SHAPES.forEach(s => { SH[s[0]] = { id: s[0], word: s[1], test: s[2] }; });
  const item = id => DB && DB.byId[id];
  const fits = (sh, id) => sh === 'joker' ? !!item(id) : !!(SH[sh] && item(id) && SH[sh].test(item(id)));
  const pool = () => DB.items.filter(it => !it.story);

  const V = 10;          // a filled shape is worth this much at the end
  const SET = 15;        // all shapes filled: this on top
  const TWIN = 6;        // both halves of a twin: this on top of the shape
  const GUESS = [5, -2]; // a rival's shape guessed right, wrong
  const inc = p => (p < 10 ? 1 : p < 30 ? 2 : p < 60 ? 5 : 10);

  // =========================================================================
  // The rivals. speed: when they bid in the clock; f: how much of a thing's worth they pay; tell: how the face shows it
  // =========================================================================
  const WHO = {
    toby: { name: 'Toby', speed: 'eager', f: 0.85, look: { kid: 1, skin: '#f1d0b4', hair: 'kid', hc: '#b0642e', coat: '#5a7aa8', collar: 'white', blush: 1, ear: 1, eye: '#4a6a3a' } },
    agnes: { name: 'Sister Agnes', speed: 'normal', f: 0.8, cap: 8, look: { shape: 'round', skin: '#efd2bc', hair: 'coif', glasses: 'round', collar: 'habit', coat: '#2c2a2a', age: 2 } },
    gosk: { name: 'Mrs. Gosk', speed: 'normal', f: 0.8, push: 0.6, look: { shape: 'round', skin: '#efcfb6', hair: 'curly', hc: '#d8d0e6', glasses: 'cat', glassc: '#7a3a5a', collar: 'pearls', coat: '#c98a9a', lip: '#b44a5a', age: 2, w: 1.06 } },
    wanda: { name: 'Miss Liebe', speed: 'normal', f: 0.85, tell: 'shy', look: { shape: 'oval', skin: '#f0cfb2', hair: 'long', hc: '#9a4a2a', coat: '#6a5a8a', collar: 'white', lip: '#b4504a', earring: '#d8d0c0' } },
    clyde: { name: 'Clyde', speed: 'eager', f: 0.95, jump: 1, look: { shape: 'round', skin: '#e8a88a', hair: 'short', hc: '#6a4a30', beard: 1, bc: '#7a5232', hat: 'cap', hatc: '#c9a04b', collar: 'overalls', coat: '#8a5a3a', w: 1.1, nose: 'round', blush: 1 } },
    tamblyn: { name: 'Tamblyn', speed: 'sniper', f: 0.9, tell: 'poker', look: { shape: 'long', skin: '#e2c2a4', hair: 'part', hc: '#8e8a84', glasses: 'half', collar: 'bow', tie: '#7a3a3a', coat: '#7a6248', nose: 'long', age: 2 } },
    gus: { name: 'Gus', speed: 'eager', f: 0.8, copy: 1, look: { shape: 'round', skin: '#d9a47c', hair: 'bald', hc: '#2c2420', stache: 1, bc: '#2c2420', collar: 'white', coat: '#f1ebe0', w: 1.08, nose: 'round' } },
    penny: { name: 'Penny', speed: 'normal', f: 0.8, push: 0.5, bluff: 1, look: { shape: 'oval', skin: '#f2d2b8', hair: 'bob', hc: '#e2c27a', earring: '#c99f4a', coat: '#b44a3a', collar: 'white', lip: '#c4404a' } },
    kenji: { name: 'Mr. Oda', speed: 'sniper', f: 0.85, look: { shape: 'oval', skin: '#e4c09c', hair: 'part', hc: '#3a3a3a', glasses: 'round', coat: '#3a4a6a', collar: 'tie', tie: '#8a6a3a' } },
    bud: { name: 'The Major', speed: 'normal', f: 0.85, stubborn: 1, look: { shape: 'square', skin: '#e6bc9c', hair: 'crew', hc: '#b0aaa2', stache: 1, bc: '#b0aaa2', coat: '#6a6a42', collar: 'tie', tie: '#4a4a2a', age: 2 } },
    rich: { name: 'Mr. Moneybags', speed: 'eager', f: 1.1, look: { shape: 'long', skin: '#ecd0b8', hair: 'bald', hc: '#9a9088', glasses: 'round', coat: '#2c2c34', collar: 'tie', tie: '#9a2c34', age: 2, hat: 'fedora', hatc: '#2c2c34' } }
  };
  const DIFF = [{ f: 0.82, push: 0.4, noise: 0.22, bluff: 0 }, { f: 1, push: 1, noise: 0.14, bluff: 0 }, { f: 1.08, push: 1.3, noise: 0.08, bluff: 1 }];

  // =========================================================================
  // The sales. r: rivals; n: lots; s: shapes; k: the kinds of lot, one letter each
  // (o open, b box, 2 two in one, d falling price, z sealed, t twin half, r rush); and their one idea
  // =========================================================================
  const LEVELS = [
    { r: ['toby'], n: 3, s: 2, cash: 20, coach: 'Tap Bid to win what glows', script: 'yry', soft: 0.55, hold: 1 },
    { r: ['toby', 'agnes'], n: 4, s: 3, cash: 24, coach: 'Losers share the winner’s money', script: 'yrby', soft: 0.65 },
    { r: ['gosk', 'toby'], n: 5, s: 3, coach: 'Bid up what they want, then stop', script: 'yrbry', soft: 0.75 },
    { r: ['wanda', 'clyde', 'toby'], n: 5, s: 4, coach: 'A face leaning in wants it', soft: 0.85 },
    { r: ['tamblyn', 'agnes', 'toby'], n: 6, s: 4, coach: 'Tap a face to guess a shape' },
    { r: ['gosk', 'wanda', 'toby'], n: 6, s: 4, k: 'oobobo', coach: 'A box: its tag tells one thing' },
    { r: ['clyde', 'agnes', 'kenji'], n: 6, s: 5, k: 'o2oo2o', coach: 'Two things, one price', soft: 0.75 },
    { r: ['tamblyn', 'toby', 'wanda'], n: 7, s: 5, k: 'dodoodo', soft: 0.68, coach: 'The price falls. Take it first' },
    { r: ['gosk', 'kenji', 'agnes'], n: 7, s: 5, k: 'ozozozo', coach: 'Set your price, then seal it' },
    { r: ['penny', 'clyde', 'wanda'], n: 7, s: 5, k: 'otootoo', twin: [1, 4], coach: 'Win both halves to make it whole' },
    { r: ['gus', 'agnes', 'toby'], n: 7, s: 5, coach: 'Gus copies every bid you make', soft: 0.8 },
    { r: ['bud', 'gosk', 'kenji'], n: 8, s: 5, k: 'ooooorrr', coach: 'Everything must go: a quick hammer' },
    { r: ['rich', 'toby', 'agnes'], n: 8, s: 5, rich: 1, coach: 'Mr. Moneybags has money to burn' },
    { r: ['tamblyn', 'penny', 'clyde'], n: 8, s: 5, k: 'obob2odo' },
    { r: ['gosk', 'penny', 'gus'], n: 8, s: 5, cash: 24, coach: 'Short of money: make them pay' },
    { r: ['kenji', 'tamblyn', 'bud'], n: 8, s: 5, k: 'dddddddd', soft: 0.75 },
    { r: ['wanda', 'clyde', 'toby', 'agnes'], n: 8, s: 5, coach: 'Four rivals, thinner shares' },
    { r: ['penny', 'kenji', 'gosk'], n: 8, s: 5, k: 'zzozzozz' },
    { r: ['bud', 'clyde', 'gus'], n: 8, s: 5, k: 'otoootoo', twin: [1, 5], same: 1, coach: 'Everybody wants your shapes' },
    { r: ['tamblyn', 'gosk', 'wanda', 'kenji'], n: 9, s: 5, k: 'obo2odozo' },
    { r: ['rich', 'penny', 'tamblyn'], n: 8, s: 5, rich: 1, k: 'oodoodoo' },
    { r: ['gus', 'gosk', 'clyde'], n: 8, s: 5, k: 'bbobbobb', soft: 0.7, coach: 'Boxes: cheap, and a gamble' },
    { r: ['kenji', 'bud', 'agnes', 'wanda'], n: 9, s: 5, k: 'o2o2o2o2o' },
    { r: ['penny', 'tamblyn', 'gosk'], n: 8, s: 5, cash: 22, k: 'ozodozor' },
    { r: ['clyde', 'gus', 'bud'], n: 9, s: 5, k: 'tottootto', twin: [0, 4], twin2: [2, 7] },
    { r: ['tamblyn', 'kenji', 'penny'], n: 8, s: 5, k: 'zzzzzzzz' },
    { r: ['rich', 'gosk', 'gus', 'clyde'], n: 9, s: 5, rich: 1, k: 'oobodozor', same: 1, soft: 0.8 },
    { r: ['penny', 'gosk', 'tamblyn', 'kenji'], n: 10, s: 5, cash: 26, k: 'odobozo2or' },
    { r: ['bud', 'tamblyn', 'penny', 'rich'], n: 10, s: 5, rich: 1, k: 'oboddozzrr', same: 1 },
    { r: ['tamblyn', 'penny', 'gosk', 'kenji'], n: 10, s: 5, cash: 24, k: 'otobzod2tr', twin: [1, 8], same: 1, sharp: 1 }
  ];
  const KINDS = { o: 'open', b: 'box', 2: 'two', d: 'fall', z: 'sealed', t: 'twin', r: 'rush' };

  // =========================================================================
  // Making a sale: the shapes of everybody, then lots that give everybody enough to fight over
  // =========================================================================
  // o: { seed, rivals: [who], lots, shapes, kinds: 'oob…', cash, diff, calm, rich, same, twins: [[i, j]], you: { cash, joker, spy, quick, half } }
  function makeSale(o) {
    const S = { v: 2, soft: o.soft || 1, r: seedOf(o.seed || 'sale'), diff: K.clamp(o.diff == null ? 1 : o.diff | 0, 0, 2), calm: !!o.calm, go: o.go || 2400, i: -1, lot: null, over: false, log: [] };
    const n = 1 + o.rivals.length, ns = K.clamp(o.shapes | 0 || 5, 1, 5), nl = K.clamp(o.lots | 0 || 8, 2, 14);
    const cash = o.cash || 30;
    S.seats = [{ who: 'you', human: true }].concat(o.rivals.map(w => ({ who: w })));
    S.seats.forEach((s, k) => { s.cash = k === 0 && o.you && o.you.cash != null ? o.you.cash : cash; s.start = s.cash; s.shapes = []; s.got = []; s.junk = []; s.halves = []; s.guess = null; });
    // shapes: common ones, everybody different but overlapping with you
    const items = pool(), count = {};
    SHAPES.forEach(sh => { count[sh[0]] = items.filter(it => sh[2](it)).length; });
    const usable = SHAPES.map(s => s[0]).filter(id => count[id] >= 12);
    const mine = rshuffle(S, usable.slice()).slice(0, ns);
    S.seats[0].shapes = mine.slice();
    for (let k = 1; k < n; k++) {
      const share = o.script && !/b/.test(o.script) ? 0 : o.same ? Math.min(ns, 3) : Math.min(ns - 1, 1 + rint(S, 2));
      const l = rshuffle(S, mine.slice()).slice(0, share);
      rshuffle(S, usable.filter(x => !l.includes(x) && !mine.includes(x))).forEach(x => { if (l.length < ns) l.push(x); });
      S.seats[k].shapes = rshuffle(S, l);
    }
    if (o.you && o.you.joker) S.seats[0].shapes[ns - 1] = 'joker';
    S.seats.forEach(s => { s.got = s.shapes.map(() => null); });
    // kinds of lot
    const kinds = [];
    for (let i = 0; i < nl; i++) kinds.push(KINDS[(o.kinds || '')[i]] || 'open');
    const twins = (o.twins || []).filter(p => p && p[0] < nl && p[1] < nl);
    for (let i = 0; i < nl; i++) if (kinds[i] === 'twin') kinds[i] = 'open';
    twins.forEach(p => { kinds[p[0]] = 'twin'; kinds[p[1]] = 'twin'; });
    // lots: each pick helps whoever is furthest from enough
    const want = S.seats.map((s, k) => (k === 0 ? ns + 1 : ns)), have = S.seats.map(() => ({})), used = {};
    const lots = [];
    const fitsOf = (k, id) => S.seats[k].shapes.filter(sh => sh !== 'joker' && fits(sh, id));
    const pick = (needTwin) => {
      let best = null, bs = -1;
      for (let a = 0; a < 60; a++) {
        const it = items[rint(S, items.length)];
        if (used[it.id] || (needTwin && !it.t.pair)) continue;
        let sc = rnd(S) * 0.6 - (S.seats.some((s, k) => fitsOf(k, it.id).length) ? 0 : 3);
        S.seats.forEach((s, k) => { const f = fitsOf(k, it.id); if (!f.length) return; const lack = f.reduce((m, sh) => Math.max(m, (want[k] / ns) - (have[k][sh] || 0)), 0); sc += Math.max(0, lack) * (k === 0 ? 1.4 : 1); });
        if (sc > bs) { bs = sc; best = it; }
      }
      if (!best) best = items.find(it => !used[it.id] && (!needTwin || it.t.pair)) || items.find(it => !used[it.id]);
      used[best.id] = 1;
      S.seats.forEach((s, k) => fitsOf(k, best.id).forEach(sh => { have[k][sh] = (have[k][sh] || 0) + 1; }));
      return best.id;
    };
    for (let i = 0; i < nl; i++) {
      const kind = kinds[i], L = { kind, items: [] };
      if (kind === 'twin') { const p = twins.find(x => x[0] === i || x[1] === i); if (p[1] === i) { L.items = lots[p[0]].items.slice(); L.half = 1; L.twin = p[0]; lots[p[0]].twin = i; } else { L.items = [pick(true)]; L.half = 0; } }
      else if (kind === 'two') L.items = [pick(), pick()];
      else L.items = [pick()];
      if (kind === 'box') { const it = item(L.items[0]); const t = SHAPES.filter(sh => sh[2](it)).map(sh => sh[0]), wanted = t.filter(x => S.seats.some(q => q.shapes.includes(x))); L.hint = wanted.length ? rpick(S, wanted) : t.length ? rpick(S, t) : null; if (!L.hint) L.kind = 'open'; }
      lots.push(L);
    }
    // early sales say what each lot is for: y fits only you, r only a rival, b both
    if (o.script) { const cover = {}; o.script.split('').forEach((c, i) => {
      if (!lots[i] || lots[i].kind !== 'open') return;
      const mineNew = x => fitsOf(0, x.id).filter(sh => !cover[sh]);
      const ok = x => { const me = mineNew(x).length > 0, any = fitsOf(0, x.id).length > 0, them = S.seats.slice(1).some((q, k) => fitsOf(k + 1, x.id).length > 0); return c === 'y' ? me && !them : c === 'r' ? !any && them : me && them; };
      let it = item(lots[i].items[0]);
      if (!ok(it)) { it = rshuffle(S, items.filter(x => !used[x.id])).find(ok); if (it) { lots[i] = { kind: 'open', items: [it.id] }; used[it.id] = 1; } else it = item(lots[i].items[0]); }
      const sh = mineNew(it)[0]; if (sh) cover[sh] = 1;
    }); }
    // every shape of yours can be filled: each gets a lot of its own (a full set is hard, never impossible)
    if (!o.script) {
      const taken = {};
      const shapesLeft = S.seats[0].shapes.filter(sh => { const i = lots.findIndex((l, x) => !taken[x] && l.kind !== 'twin' && l.items.some(id => fits(sh, id))); if (i >= 0) { taken[i] = 1; return false; } return true; });
      shapesLeft.forEach(sh => {
        const i = lots.findIndex((l, x) => !taken[x] && l.kind !== 'twin' && l.kind !== 'two'); if (i < 0) return;
        const it = rshuffle(S, items.filter(x => !used[x.id] && SH[sh] && SH[sh].test(x))).sort((a, b) => S.seats.filter(q => q.shapes.some(z => fits(z, b.id))).length - S.seats.filter(q => q.shapes.some(z => fits(z, a.id))).length)[0];
        if (!it) return;
        lots[i].items = [it.id]; used[it.id] = 1; taken[i] = 1;
        if (lots[i].kind === 'box') { const t = SHAPES.filter(x => x[2](it)).map(x => x[0]); lots[i].hint = t.includes(sh) && rnd(S) < 0.5 ? sh : rpick(S, t); }
      });
    }
    if (o.hold) lots[0].hold = 1;
    S.lots = lots;
    S.you = Object.assign({}, o.you || {});
    S.rich = !!o.rich;
    return S;
  }

  // =========================================================================
  // What a lot is worth to somebody: the shapes it fills
  // =========================================================================
  // the shape a thing goes into: of the empty ones it fits, the one the fewest later lots would fill
  function slotFor(S, k, id, got) {
    const s = S.seats[k]; got = got || s.got;
    let best = -1, bc = 1e9;
    s.shapes.forEach((sh, j) => {
      if (got[j] || !fits(sh, id)) return;
      let c = sh === 'joker' ? 50 : 0;
      for (let i = S.i + 1; i < S.lots.length; i++) if (S.lots[i].items.some(x => fits(sh, x))) c++;
      if (c < bc) { bc = c; best = j; }
    });
    return best;
  }
  // the worth to k if k had the lot: shapes filled, and the set if it closes
  function gain(S, k, L, know) {
    const s = S.seats[k], got = s.got.slice();
    let g = 0;
    const ids = L.kind === 'twin' ? (s.halves.includes(L.items[0]) ? L.items : []) : L.items;
    if (L.kind === 'box' && !know) {
      if (!L.hint) return 0;
      const j = s.shapes.findIndex((sh, x) => !got[x] && sh === L.hint);
      if (j >= 0) return V * 0.95;
      return s.got.some(x => !x) ? V * 0.35 : 0;
    }
    ids.forEach(id => { const j = slotFor(S, k, id, got); if (j >= 0) { got[j] = id; g += V; if (L.kind === 'twin') g += TWIN; } });
    if (g && got.every(x => x) && !s.got.every(x => x)) g += SET;
    if (L.kind === 'twin' && !g && L.half === 0) {                // the first half: worth something only to whom the pair would fit
      const id = L.items[0], j = slotFor(S, k, id, got);
      if (j >= 0) g = (V + TWIN) * 0.45;
    }
    return g;
  }
  const filled = s => s.got.filter(x => x).length;
  function worth(S, k, final) {
    const s = S.seats[k], f = filled(s);
    let w = s.cash + f * V + (f === s.shapes.length ? SET : 0) + s.halves.filter(id => s.got.includes(id)).length * TWIN;
    if (final && k === 0) S.seats.forEach((r, j) => { if (j && r.guess) w += r.shapes.includes(r.guess) ? GUESS[0] : GUESS[1]; });
    return w;
  }
  function standings(S, final) { return S.seats.map((s, k) => ({ k, w: worth(S, k, final) })).sort((a, b) => b.w - a.w || a.k - b.k); }
  const place = (S, k, final) => standings(S, final).findIndex(x => x.k === k) + 1;

  // =========================================================================
  // The rivals' minds
  // =========================================================================
  function limits(S) {
    const L = S.lot, D = DIFF[S.diff];
    L.lim = S.seats.map(() => 0); L.need = S.seats.map(() => 0); L.pushing = S.seats.map(() => false); L.shade = S.seats.map(() => 1);
    const lotsLeft = S.lots.length - S.i;
    S.seats.forEach((s, k) => {
      if (s.human) return;
      const w = WHO[s.who] || WHO.toby;
      const need = gain(S, k, L, false), left = s.got.filter(x => !x).length;
      const hurry = left > 0 && lotsLeft <= left + 1 ? 1.12 : 1;
      let lim = need * w.f * 0.8 * D.f * S.soft * hurry * (1 + (rnd(S) * 2 - 1) * D.noise);
      if (w.cap) lim = Math.min(lim, w.cap + (S.diff === 2 ? 2 : 0));
      L.need[k] = need;
      if (need <= 0) {
        // nothing in it for them: some drive others up anyway, and may be stuck with it
        const p = (w.push || 0) * D.push;
        if (p > 0 && rnd(S) < 0.55 + p * 0.3) { lim = V * p * rrange(S, 0.4, 0.75); L.pushing[k] = true; }
        else lim = 0;
      }
      L.lim[k] = Math.max(0, Math.min(s.cash, Math.floor(lim)));
      L.shade[k] = w.speed === 'sniper' ? rrange(S, 0.55, 0.75) : rrange(S, 0.7, 0.92);
    });
  }
  const nextPrice = L => (L.high < 0 ? L.open : L.price + inc(L.price));
  function canBid(S, k) {
    const L = S.lot; if (!L || L.done || L.kind === 'fall' || L.kind === 'sealed') return false;
    return L.high !== k && S.seats[k].cash >= nextPrice(L) && !L.passed[k];
  }
  // the next moment each rival will bid, after a change
  function plan(S, byYou) {
    const L = S.lot, go = goOf(S);
    L.plan = S.seats.map(() => -1);
    S.seats.forEach((s, k) => {
      if (s.human || k === L.high) return;
      const w = WHO[s.who] || WHO.toby, p = nextPrice(L);
      if (s.cash < p) return;
      let want = p <= L.lim[k] || (w.stubborn && L.bidders[k] && p <= L.lim[k] + 2);
      if (L.pushing[k] && L.high === k) want = false;
      if (w.copy && byYou && p <= Math.min(s.cash, L.copyCap)) { L.plan[k] = L.t + rrange(S, 300, 520); return; }
      if (!want) return;
      const at = w.speed === 'eager' ? rrange(S, 260, 720) : w.speed === 'sniper' ? rrange(S, go * 0.7, go * 0.9) : rrange(S, 520, go * 0.55);
      const brisk = !L.forMe && !L.bidders[0] ? 0.55 : 1;              // a fight that isn't yours goes quickly
      L.plan[k] = L.t + (S.calm ? Math.min(at, go * 0.3) : at * brisk);
    });
  }
  // the hammer's time: quick in a rush, quicker for a lot that isn't for you and you leave alone
  const goOf = S => { const L = S.lot; return (L && L.kind === 'rush' ? Math.round(S.go * 0.6) : S.go) * (S.you.quick && L && L.high === 0 ? 0.6 : 1) * (L && !L.forMe && !L.bidders[0] ? 0.75 : 1); };

  // =========================================================================
  // The clock: S.lot runs; step(S, ms) → what happened; bid / take / seal / pass are the people's
  // =========================================================================
  function startLot(S) {
    S.i++;
    if (S.i >= S.lots.length) { S.over = true; S.lot = null; return [{ e: 'end' }]; }
    const spec = S.lots[S.i];
    const base = Math.max(1, Math.round(V * (spec.kind === 'two' ? 0.3 : 0.15)));
    const L = S.lot = { hold: !!spec.hold, kind: spec.kind, items: spec.items.slice(), hint: spec.hint || null, half: spec.half, twin: spec.twin, t: 0, price: 0, high: -1, open: spec.kind === 'rush' ? 1 : base, bids: 0, passed: {}, bidders: {}, once: 0, done: false, copyCap: rrange(S, 9, 16) };
    limits(S);
    L.forMe = S.seats[0].human && gain(S, 0, L, false) > 0;
    if (L.kind === 'fall') { L.fall = Math.round(V * 1.6 + rint(S, 4)); L.price = L.fall; L.tick = 0; }
    if (L.kind === 'sealed') { L.sealed = S.seats.map((s, k) => (s.human ? null : Math.max(0, Math.floor(L.lim[k] * (L.pushing[k] ? 0.6 : L.shade[k] + 0.08))))); L.end = S.calm ? 0 : 6000; }
    plan(S, false);
    return [{ e: 'lot', i: S.i }];
  }
  function doBid(S, k) {
    const L = S.lot, w = WHO[S.seats[k].who] || {};
    let p = nextPrice(L);
    const late = L.high >= 0 ? L.t / goOf(S) : 0, was = L.high;
    if (w.jump && L.high >= 0 && S.seats[k].cash >= p + inc(p) && p + inc(p) <= L.lim[k] && rnd(S) < 0.6) p += inc(p);
    L.price = p; L.high = k; L.t = 0; L.once = 0; L.bids++; L.bidders[k] = 1;
    plan(S, k === 0 && S.seats[0].human);
    return { e: 'bid', k, p, late, was };
  }
  function bid(S, k) { if (!canBid(S, k)) return null; return doBid(S, k); }
  function pass(S, k) { const L = S.lot; if (!L || L.done) return null; L.passed[k] = 1; return { e: 'pass', k }; }
  function take(S, k) { const L = S.lot; if (!L || L.done || L.kind !== 'fall' || S.seats[k].cash < L.price) return null; return sold(S, k, L.price); }
  function seal(S, k, amt) {
    const L = S.lot; if (!L || L.done || L.kind !== 'sealed') return null;
    L.sealed[k] = K.clamp(Math.floor(amt) || 0, 0, S.seats[k].cash);
    if (S.seats.every((s, j) => L.sealed[j] != null)) return unseal(S);
    return { e: 'seal', k };
  }
  function unseal(S) {
    const L = S.lot; let best = -1, bp = 0;
    const order = rshuffle(S, S.seats.map((s, k) => k));
    order.forEach(k => { const b = L.sealed[k] || 0; if (b > bp) { bp = b; best = k; } });
    if (best < 0) return nosale(S);
    const ev = sold(S, best, bp); ev.sealed = L.sealed.slice(); return ev;
  }
  function nosale(S) { const L = S.lot; L.done = true; L.result = { e: 'nosale' }; return L.result; }
  function sold(S, k, price) {
    const L = S.lot, n = S.seats.length, s = S.seats[k];
    let pay = price;
    if (k === 0 && S.you.half && !S.you.halfUsed) { pay = Math.ceil(price / 2); S.you.halfUsed = 1; }
    s.cash -= pay;                                       // with Half price the house pays the other half: the others still get theirs
    const share = Math.floor(price / (n - 1)), extra = price - share * (n - 1), paid = [];
    for (let d = 1; d < n; d++) { const j = (k + d) % n, a = share + (d <= extra ? 1 : 0); S.seats[j].cash += a; paid.push([j, a]); }
    const placed = [], junk = [];
    if (L.kind === 'twin') {
      const id = L.items[0];
      if (s.halves.includes(id)) { s.halves.push(id); const j = slotFor(S, k, id); if (j >= 0) { s.got[j] = id; placed.push([id, j]); } else junk.push(id); }
      else { s.halves.push(id); if (L.half === 1) junk.push(id); else placed.push([id, -2]); }
    } else L.items.forEach(id => { const j = slotFor(S, k, id); if (j >= 0) { s.got[j] = id; placed.push([id, j]); } else { s.junk.push(id); junk.push(id); } });
    L.done = true;
    L.result = { e: 'sold', k, price, pay, paid, placed, junk, set: placed.length > 0 && s.got.every(x => x) };
    S.log.push([S.i, k, price]);
    return L.result;
  }
  function step(S, ms) {
    const L = S.lot, ev = [];
    if (!L || L.done || S.over) return ev;
    L.t += ms;
    if (L.kind === 'fall') {
      L.tick += ms;
      const every = 340;
      while (L.tick >= every && !L.done) {
        L.tick -= every;
        if (L.price > 1) { L.price--; ev.push({ e: 'tick', p: L.price }); }
        else if (L.t > every * (L.fall + 5)) { ev.push(nosale(S)); break; }
        // a rival takes it when the price comes down to what they would pay
        let who = -1, wb = 0;
        S.seats.forEach((s, k) => { if (s.human || s.cash < L.price) return; const th = Math.floor(L.lim[k] * (L.pushing[k] ? 0 : L.shade[k] + 0.1)); if (th >= L.price && th > wb) { wb = th; who = k; } });
        if (who >= 0) { ev.push(sold(S, who, L.price)); break; }
      }
      return ev;
    }
    if (L.kind === 'sealed') {
      if (L.end && L.t >= L.end) { if (L.sealed[0] == null) L.sealed[0] = L.mine || 0; ev.push(unseal(S)); }
      return ev;
    }
    const go = goOf(S);
    // calm: the clock waits for you while you could still bid
    if (S.calm && S.seats[0].human && canBid(S, 0)) L.t = Math.min(L.t, go * 0.3);
    if (L.hold && L.high < 0 && !L.passed[0]) L.t = Math.min(L.t, go * 0.3);
    let who = -1, at = 1e9;
    L.plan.forEach((t, k) => { if (t >= 0 && t <= L.t && t < at && canBid(S, k)) { at = t; who = k; } });
    if (who >= 0) { ev.push(doBid(S, who)); return ev; }
    const first = L.high < 0 ? 1.25 : 1;
    if (L.once < 1 && L.t >= go * first * 0.38) { L.once = 1; ev.push({ e: 'once' }); }
    if (L.once < 2 && L.t >= go * first * 0.7) { L.once = 2; ev.push({ e: 'twice' }); }
    if (L.t >= go * first) ev.push(L.high < 0 ? nosale(S) : sold(S, L.high, L.price));
    return ev;
  }
  // what a face shows: want (leans in), sweat (near the limit), sly (pushing), away (not interested), sad (out of it)
  function tell(S, k) {
    const L = S.lot, s = S.seats[k]; if (!L || L.done || s.human) return 'calm';
    const w = WHO[s.who] || {}, p = L.kind === 'fall' ? L.price : nextPrice(L), lim = L.lim[k];
    let t;
    if (L.pushing[k]) t = S.diff >= 2 || w.bluff && S.diff >= 1 ? 'want' : 'sly';
    else if (L.need[k] <= 0) t = 'bored';
    else if (lim < p && L.high !== k) t = 'out';
    else if (L.kind !== 'fall' && L.kind !== 'sealed' && L.high >= 0 && lim - p < Math.max(2, lim * 0.2)) t = 'sweat';
    else t = 'want';
    if (w.tell === 'poker') t = t === 'want' || t === 'sweat' ? 'away' : t === 'bored' ? 'calm' : t;
    if (w.tell === 'shy' && t === 'want') t = 'shy';
    return t;
  }
  function next(S) { if (S.lot && !S.lot.done) return []; return startLot(S); }

  // =========================================================================
  // A sale from start to end with a player that bids by a rule (tests, the bench)
  // bot(S) → 'bid' | 'take' | number (sealed) | null
  // =========================================================================
  function playOut(S, bot, cap) {
    let guard = cap || 40000;
    if (!S.lot && !S.over) startLot(S);
    while (!S.over && guard-- > 0) {
      const L = S.lot;
      if (L.done) { next(S); continue; }
      const a = bot(S);
      if (L.kind === 'sealed' && L.sealed[0] == null && typeof a === 'number') seal(S, 0, a);
      else if (a === 'bid') bid(S, 0);
      else if (a === 'take') take(S, 0);
      else if (a === 'pass') pass(S, 0);
      step(S, 50);
    }
    return S;
  }
  // a fair player: wants what fills a shape, pushes a rival who leans in, stops when they sweat
  function goodBot(S) {
    const L = S.lot, me = S.seats[0], g = gain(S, 0, L, false), p = L.kind === 'fall' ? L.price : nextPrice(L);
    const top = Math.min(me.cash, Math.floor(g * 0.8));
    if (L.kind === 'sealed') return g > 0 ? Math.min(me.cash, Math.floor(g * 0.62)) : 0;
    if (L.kind === 'fall') return g > 0 && p <= top * 0.95 ? 'take' : null;
    if (!canBid(S, 0)) return null;
    if (g > 0 && p <= top && L.t > 250) return 'bid';
    if (g <= 0 && L.high > 0 && L.t > 300) { const t = tell(S, L.high); if ((t === 'want' || t === 'shy' || t === 'away') && p <= Math.min(6, me.cash / 3) && !L.passed[0]) return 'bid'; }
    if (S.calm) return 'pass';
    return null;
  }
  // a careless one: bids on everything while it can
  // a beginner: bids on what glows, up to what it is worth
  function naiveBot(S) { const L = S.lot, g = gain(S, 0, L, false), p = L.kind === 'fall' ? L.price : nextPrice(L), top = Math.min(S.seats[0].cash, V); if (L.kind === 'sealed') return g > 0 ? Math.floor(top * 0.7) : 0; if (L.kind === 'fall') return g > 0 && p <= top * 0.8 ? 'take' : null; return g > 0 && canBid(S, 0) && p <= top && L.t > 300 ? 'bid' : null; }
  function wildBot(S) { const L = S.lot; if (L.kind === 'sealed') return Math.floor(S.seats[0].cash * 0.4); if (L.kind === 'fall') return L.price < 14 ? 'take' : null; return canBid(S, 0) && L.t > 200 && nextPrice(L) <= S.seats[0].cash * 0.6 ? 'bid' : null; }
  // the stars of a sale: first place · with all shapes but one · with the full set
  function stars(S) {
    const me = S.seats[0], f = filled(me), n = me.shapes.length;
    return place(S, 0, true) === 1 ? 1 + (f >= n - 1 ? 1 : 0) + (f === n ? 1 : 0) : 0;
  }

  // =========================================================================
  // The sales of the game, the dealer run, the daily
  // =========================================================================
  // Rivals hold back in the first half, less with every sale; and a little more each time a sale is lost.
  function soften(n, soft, tries) { return (soft || Math.min(1, 0.74 + n * 0.011)) * (1 - 0.05 * Math.min(5, tries || 0)); }
  function levelSale(n, o) {
    o = o || {};
    const L = LEVELS[n - 1]; if (!L) return null;
    const twins = [L.twin, L.twin2].filter(Boolean);
    return makeSale({ seed: 'lv' + n + '-' + (o.tries || 0), rivals: L.r, lots: L.n, shapes: L.s, kinds: L.k, cash: L.cash, diff: K.clamp((o.diff == null ? 1 : o.diff) + (L.sharp || 0), 0, 2), calm: o.calm, rich: L.rich, same: L.same, twins, script: L.script, hold: L.hold, soft: soften(n, L.soft, o.tries) });
  }
  const RIVALS = ['toby', 'agnes', 'gosk', 'wanda', 'clyde', 'tamblyn', 'gus', 'penny', 'kenji', 'bud'];
  // the dealer run: round r (0…), your money carried; the bar to clear climbs
  // the dealer run: finish first to go on; a round's purse is the rivals' purse plus up to $10 kept from the last, less a trick's price
  const cleared = S => place(S, 0, true) === 1;
  const runCash = (r, left, trick) => 30 + 2 * r + Math.min(10, Math.max(0, left | 0)) - (trick ? 6 : 0);
  const TRICKS = [
    ['spy', 'Spyglass', 'See one rival’s shapes'], ['joker', 'Joker', 'One shape takes anything'], ['quick', 'Friend of the hammer', 'A quicker hammer when you lead'],
    ['half', 'Half price', 'Your first win costs half'], ['purse', 'Rich aunt', '$12 more now']
  ];
  function runSale(run, o) {
    const S0 = { r: seedOf('run ' + run.seed + ' ' + run.round) };
    const r = run.round, rivals = rshuffle(S0, RIVALS.slice()).slice(0, r < 2 ? 3 : r < 5 ? 3 : 4);
    const kinds = Array.from({ length: 8 }, () => rpick(S0, r < 1 ? 'ooob' : r < 3 ? 'ooob2dz' : 'oob2dzr'));
    const t = run.trick || '';
    return makeSale({ seed: 'run ' + run.seed + ' ' + r, rivals, lots: 8, shapes: 5, kinds: kinds.join(''), cash: 30 + r * 2, diff: K.clamp((o && o.diff != null ? o.diff : 1) + (r >= 4 ? 1 : 0), 0, 2), calm: o && o.calm, same: r >= 3,
      you: { cash: run.cash + (t === 'purse' ? 12 : 0), joker: t === 'joker', spy: t === 'spy', quick: t === 'quick', half: t === 'half' } });
  }
  function dailySale(day, o) {
    const S0 = { r: seedOf('day ' + day) };
    const rivals = rshuffle(S0, RIVALS.slice()).slice(0, 3), kinds = Array.from({ length: 8 }, () => rpick(S0, 'ooob2dzt')).join('').replace(/t/g, 'o');
    return makeSale({ seed: 'day ' + day, rivals, lots: 8, shapes: 5, kinds, diff: 1, calm: o && o.calm });
  }

  // =========================================================================
  // What is kept: stars of the sales, the dealer run's best, the dailies
  // =========================================================================
  function clean(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const o = { v: 2, lv: {}, run: { best: 0, played: 0 }, d: {} };
    if (raw.lv && typeof raw.lv === 'object') Object.keys(raw.lv).forEach(n => { const x = +n; if (x >= 1 && x <= LEVELS.length && Number.isInteger(x)) { const s = raw.lv[n] | 0; if (s > 0) o.lv[x] = K.clamp(s, 1, 3); } });
    // the old campaign: houses of six sales; a sale played through counts as the sale of the same number
    if (raw.sales && typeof raw.sales === 'object') Object.keys(raw.sales).forEach(id => { const m = /^(\d)-(\d)$/.exec(id), s = raw.sales[id]; if (!m || !s || !s.done) return; const x = (m[1] - 1) * 6 + (+m[2]); if (x >= 1 && x <= LEVELS.length && !o.lv[x]) o.lv[x] = 1; });
    if (raw.run && typeof raw.run === 'object') { o.run.best = K.clamp(raw.run.best | 0, 0, 999); o.run.played = K.clamp(raw.run.played | 0, 0, 1e6); }
    if (raw.free && typeof raw.free === 'object') o.run.played = Math.max(o.run.played, K.clamp(raw.free.played | 0, 0, 1e6));
    if (raw.d && typeof raw.d === 'object') Object.keys(raw.d).forEach(d => { const v = raw.d[d]; if (/^\d{4}-\d\d-\d\d$/.test(d) && v && typeof v === 'object') o.d[d] = { w: K.clamp((v.w != null ? v.w : v.pts) | 0, 0, 9999), place: K.clamp(v.place | 0 || 4, 1, 5) }; });
    const days = Object.keys(o.d).sort(); days.slice(0, Math.max(0, days.length - 120)).forEach(d => { delete o.d[d]; });
    return o;
  }
  function merge(a, b) {
    const o = clean(a), x = clean(b);
    Object.keys(x.lv).forEach(n => { o.lv[n] = Math.max(o.lv[n] || 0, x.lv[n]); });
    o.run.best = Math.max(o.run.best, x.run.best); o.run.played = Math.max(o.run.played, x.run.played);
    Object.keys(x.d).forEach(d => { const p = o.d[d], q = x.d[d]; o.d[d] = !p || q.w > p.w ? q : p; });
    return clean(o);
  }
  const reach = st => { let n = 1; while (n < LEVELS.length && st.lv[n]) n++; return n; };

  const Game = { goOf, V, SET, TWIN, GUESS, SHAPES, SH, WHO, DIFF, LEVELS, TRICKS, fits, item, inc, makeSale, levelSale, runSale, dailySale, cleared, runCash, startLot, step, bid, pass, take, seal, next, tell, gain, worth, standings, place, filled, stars, canBid, nextPrice, slotFor, playOut, goodBot, naiveBot, wildBot, clean, merge, reach, seedOf,
    use(db) { DB = db; }, get DB() { return DB; } };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  window.__estatesaleGame = Game;
  // =========================================================================
  // The page
  // =========================================================================
  Cade.loadCSS('estatesale.css');
  const ID = 'estatesale', DIR = './txt/widgets/estatesale/';
  let ready = null;
  const loadAll = () => ready || (ready = Promise.all(['items', 'art'].map(n => K.load(DIR + 'estatesale-' + n + '.js'))).then(() => { Game.use(window.__estatesaleItems); }));
  const ORD = ['', '1st', '2nd', '3rd', '4th', '5th'];
  const SERIF = 'Georgia, "Times New Roman", serif';
  const INK = '#2c241d', PAPER = '#f3ead5', GOLD = '#e0b54a', RED = '#c4503a', GREEN = '#5d9a5a';
  const SWATCH = { blue: '#5a82b0', red: '#c0543e', white: '#f6f1e6', black: '#3a3634', gold: '#d6a843', silver: '#bfc3c6' };
  const SEAT = ['#3f8fd0', '#d0743f', '#8a5cc0', '#3fa08a', '#c04a6a'];   // the paddles

  function open() {
    const today = K.dayKey();
    let G = null;          // { mode: 'lv' | 'day' | 'run', n, tries, S, run }
    const F = K.panel({
      id: ID, title: '🕰️ Estate Sale', game: true, sound: true, size: [460, 780],
      html: `
        <div class="ck-stats es-stats">
          <div class="ck-stat"><span class="ck-k" data-k="what">Sale</span><b class="ck-v" data-v="what">…</b></div>
          <div class="ck-stat"><span class="ck-k">Lot</span><b class="ck-v" data-v="lot"></b></div>
          <div class="ck-stat"><span class="ck-k">Cash</span><b class="ck-v" data-v="cash"></b></div>
        </div>
        <div class="ck-stage es-stage"><canvas class="ck-hold" role="img" aria-label="The auction"></canvas></div>
        <div class="ck-bar es-bar">
          <input class="ck-range es-amt" type="range" min="0" max="30" step="1" value="0" aria-label="Your sealed bid" hidden>
          <button class="ck-b soft es-pass" type="button" data-act="pass" hidden>Pass</button>
          <button class="ck-b go es-bid" type="button" data-act="bid">Bid</button>
        </div>`,
      head: [{ id: 'levels', icon: 'grid', title: 'Sales', run: () => levels() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: D.state.d[today] ? 'Daily sale: played' : 'Daily sale', icon: 'calendar', run: () => startDay() },
        { label: 'Dealer run', icon: 'trophy', run: () => startRun() },
        G && G.mode !== 'lv' ? { label: 'Back to sale ' + Game.reach(D.state), icon: 'left', run: () => startLevel(Game.reach(D.state)) } : null],
      help: `<p>Tap <b>Bid</b> (or the thing itself). When the ring closes, the highest bid wins.</p>
        <p>The winner’s money is <b>split among everybody else</b>. Bid up what a rival wants, stop in time, and get paid.</p>
        <p>Things that fit a shape of your collection glow. Fill all five for a bonus. Most money plus shapes at the end wins.</p>
        <p>Faces tell: leaning in wants it, sweating is near the limit. Tap a face to guess one of their shapes.</p>`,
      layout, save: () => saveNow(), back: () => false,
      keys(k) {
        if (!G) return false;
        if (k === ' ' || k === 'Enter') { act(); return true; }
        if (k === 'ArrowUp' || k === 'ArrowRight') { amt(+1); return true; }
        if (k === 'ArrowDown' || k === 'ArrowLeft') { amt(-1); return true; }
        if (k === 'p') { passMe(); return true; }
        return false;
      }
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean: Game.clean, merge: Game.merge }), () => hud());
    const P = K.prefs(ID, { game: null, diff: 1, pace: 1 });
    const C = F.canvas(F.q('canvas')), L = F.loop(frame, false);
    const btn = F.q('.es-bid'), passB = F.q('.es-pass'), range = F.q('.es-amt');
    let ART = null, lay = null, W = 0, H = 0, bg = null;
    let fx = null, wait = null, streak = 0, shake = 0, freeze = 0, shown = [];
    const now = () => performance.now();
    const still = () => K.still();
    const S_ = () => G && G.S;

    // ---- start at once: the things load (precached), then the sale goes on where it was
    loadAll().then(() => {
      if (!F.open) return;
      ART = window.__estatesaleArt;
      if (!goOn()) startLevel(Game.reach(D.state));
    }).catch(() => { F.flash('The catalog didn’t load', 3000); });

    function goOn() {
      const g = P.game;
      if (!g || g.v !== 2 || !g.S || g.S.v !== 2) { if (g) P.set('game', null); return false; }
      try { G = { mode: g.mode, n: g.n, tries: g.tries | 0, S: g.S, run: g.run || null }; begin(true); return true; } catch (e) { P.set('game', null); G = null; return false; }
    }
    function saveNow() { if (!G || !G.snap) return; P.set('game', G.S.over ? null : { v: 2, mode: G.mode, n: G.n, tries: G.tries, run: G.run, S: G.snap }); }
    const opts = () => ({ diff: P.diff, calm: P.pace === 0 });
    function startLevel(n, again) {
      n = K.clamp(n | 0 || 1, 1, Game.LEVELS.length);
      const tries = again && G && G.mode === 'lv' && G.n === n ? G.tries + 1 : 0;
      G = { mode: 'lv', n, tries, S: Game.levelSale(n, Object.assign({ tries }, opts())) }; begin();
    }
    function startDay() { G = { mode: 'day', n: 0, tries: 0, S: Game.dailySale(today, opts()) }; begin(); }
    function startRun(run) {
      run = run || { seed: K.uid(), round: 0, cash: 30, trick: '' };
      G = { mode: 'run', n: run.round + 1, tries: 0, run, S: Game.runSale(run, opts()) }; begin();
    }
    function begin(resumed) {
      F.unsheet(); wait = null; streak = 0;
      G.guess = G.mode !== 'lv' || G.n >= 5;
      fx = { coins: [], fly: [], pops: [], face: {}, paddle: {}, stamp: null, hammer: 0, lotIn: now(), reveal: -1, sealed: null, glowFor: -1 };
      const S = G.S;
      if (resumed) { S.i--; S.lot = null; }
      shown = S.seats.map(s => s.cash);
      const ev = Game.startLot(S); G.snap = JSON.parse(JSON.stringify(S)); saveNow();
      handle(ev);
      const lv = G.mode === 'lv' && Game.LEVELS[G.n - 1];
      if (lv && lv.coach) F.coach(lv.coach, 'lv' + G.n, { at: 'top' });
      else if (G.mode === 'run' && G.run.round === 0) F.coach('Finish first to go on', 'run', { at: 'top' });
      else if (F.q('.ck-coach')) F.coach.done();
      layout(); hud(); L.start();
    }

    // ---- what the hand does
    function act() {
      const S = S_(); if (!S) return;
      if (wait) { skip(); return; }
      const Lt = S.lot; if (!Lt || Lt.done) return;
      if (Lt.kind === 'fall') return handle([Game.take(S, 0)].filter(Boolean));
      if (Lt.kind === 'sealed') { if (Lt.sealed[0] == null) { const e = Game.seal(S, 0, +range.value); F.play('card'); handle([e].filter(Boolean)); } return; }
      const e = Game.bid(S, 0);
      if (e) { streak++; F.play('pick', { up: Math.min(12, streak * 1.5) }); fx.paddle[0] = now(); fx.pricePop = now(); if (e.late > 0.8) { F.play('pop', { after: 0.05 }); fx.pops.push({ t: 'Just in time!', x: lay.lot.x, y: lay.lot.y - lay.lot.r * 0.55, at: now(), c: '#fff6e6' }); } handle([e]); }
      else if (Lt.high === 0) bump('lead'); else F.play('bad');
    }
    function passMe() { const S = S_(); if (!S || !S.lot || S.lot.done || !S.calm) return; Game.pass(S, 0); F.play('slide'); hud(); }
    function amt(d) { const S = S_(); if (!S || !S.lot || S.lot.kind !== 'sealed' || S.lot.sealed[0] != null) return; range.value = K.clamp(+range.value + d, 0, +range.max); S.lot.mine = +range.value; F.play('tick'); hud(); }
    F.acts({ bid: act, pass: passMe });
    F.on(range, 'input', () => { const S = S_(); if (S && S.lot) S.lot.mine = +range.value; F.play('tick', { up: +range.value / 3 }); hud(); });
    K.drag(C.el, {
      down() {}, move() {},
      up(p) {
        if (p.moved || !lay || !G) return;
        const x = p.x, y = p.y;
        if (wait) { skip(); return; }
        const S = G.S;
        const k = lay.seats.findIndex((q, k) => k > 0 && Math.abs(x - q.x) < q.s * 0.6 && Math.abs(y - q.y) < q.s * 0.7);
        if (k > 0 && G.guess && !S.over) return guess(k);
        if (Math.hypot(x - lay.lot.x, y - lay.lot.y) < lay.lot.r * 1.1) act();
      }
    });
    function bump(what) { fx.bump = { what, at: now() }; F.play('tap'); }

    // ---- what happened in the rules → pictures and sounds
    function handle(evs) {
      const S = S_();
      evs.forEach(e => {
        if (!e) return;
        if (e.e === 'lot') { fx.lotIn = now(); fx.stamp = null; fx.hammer = 0; fx.sealed = null; streak = 0; range.value = 0; if (S.lot) S.lot.mine = 0; F.play('slide'); }
        else if (e.e === 'bid') { if (e.k) { fx.paddle[e.k] = now(); F.play('tap', { up: Math.min(10, S.lot.bids) }); setFace(e.k, 'eager', 500); if (e.late > 0.75 && e.was === 0) { F.play('bad'); fx.pops.push({ t: 'Snatched!', x: lay.seats[e.k].x, y: lay.seats[e.k].y + lay.seats[e.k].s * 0.2, at: now(), c: '#f08a7a' }); } } fx.pricePop = now(); fx.stamp = null; }
        else if (e.e === 'once') { fx.stamp = { t: 'Once', at: now() }; F.play('tick'); }
        else if (e.e === 'twice') { fx.stamp = { t: 'Twice', at: now() }; F.play('tock', { up: 3 }); }
        else if (e.e === 'tick') { if (e.p % 2 === 0) F.play('tick', { up: Math.max(0, 12 - e.p / 2) }); fx.pricePop = now(); }
        else if (e.e === 'seal') {}
        else if (e.e === 'sold') sold(e);
        else if (e.e === 'nosale') { fx.stamp = { t: 'No sale', at: now() }; F.play('slide'); pause(700); }
        else if (e.e === 'end') finish();
      });
      hud();
    }
    function setFace(k, f, ms) { fx.face[k] = { f, until: now() + ms }; }
    function sold(e) {
      const S = S_(), Lt = S.lot, me = e.k === 0;
      fx.stamp = { t: 'Sold', at: now(), k: e.k }; fx.hammer = now(); fx.sealed = e.sealed || null;
      if (!still()) { shake = now(); freeze = now() + 60; }
      F.play('hit'); F.play('thud');
      // the coins of the price go round to everybody else
      const from = lay.seats[e.k];
      e.paid.forEach(([j, a], n) => {
        const to = lay.seats[j], c = Math.max(1, Math.min(6, Math.ceil(a / 2)));
        for (let i = 0; i < c; i++) fx.coins.push({ x0: from.cx, y0: from.cy, x1: to.cx + (i - c / 2) * 3, y1: to.cy, at: now() + 120 + n * 90 + i * 45, d: 520, j, a: i === c - 1 ? a : 0, up: n });
      });
      shown[e.k] -= e.pay;
      // the things go where they belong
      const its = Lt.kind === 'two' ? Lt.items : [Lt.items[0]];
      its.forEach((id, i) => {
        const pl = e.placed.find(p => p[0] === id), jk = e.junk.includes(id);
        const a = lotSpot(i, its.length);
        let to;
        if (me && pl && pl[1] >= 0) to = { x: lay.slots[pl[1]].x, y: lay.slots[pl[1]].y, s: lay.slots[pl[1]].s * 0.8, slot: pl[1] };
        else if (me && jk) to = { x: lay.w + 60, y: lay.slots[0].y - 40, s: a.s * 0.5, junk: 1 };
        else to = { x: lay.seats[e.k].x, y: lay.seats[e.k].y, s: 10 };
        fx.fly.push({ id, x0: a.x, y0: a.y, s0: a.s, to, at: now() + 260, d: 480, half: Lt.kind === 'twin' ? Lt.half : -1 });
      });
      const laugh = e.junk.length > 0;
      if (me) {
        if (e.placed.some(p => p[1] >= 0)) { F.play('clear', { after: 0.7 }); fx.pops.push({ t: 'Fits!', x: lay.lot.x, y: lay.lot.y - lay.lot.r, at: now() + 200, c: GOLD }); }
        if (e.set) { F.play('combo', { after: 0.9 }); fx.pops.push({ t: 'Full set +$' + Game.SET, x: lay.lot.x, y: lay.lot.y, at: now() + 700, c: GOLD, big: 1 }); }
        if (laugh) { F.play('bad', { after: 0.5 }); S.seats.forEach((s, k) => { if (k) setFace(k, 'grin', 1400); }); }
      } else {
        setFace(e.k, laugh ? 'shock' : 'happy', 1300);
        S.seats.forEach((s, k) => { if (k && k !== e.k) setFace(k, laugh ? 'grin' : 'calm', 1100); });
      }
      if (F.q('.ck-coach') && (G.mode !== 'lv' || G.n !== 1 || me)) { F.coach.done(); F.later(layout, 0); }
      pause(1250);
    }
    function pause(ms) { wait = { until: now() + ms }; }
    function skip() {
      if (!wait) return;
      wait = null;
      fx.coins.forEach(c => { if (c.a) { shown[c.j] += c.a; } }); fx.coins = []; fx.fly = [];
      shown = S_().seats.map(s => s.cash);
      goNext();
    }
    function goNext() {
      const S = S_(); if (!S) return;
      if (S.over) return;
      const ev = Game.next(S);
      if (!S.over) { G.snap = JSON.parse(JSON.stringify(S)); saveNow(); }
      handle(ev);
    }

    // ---- the end of a sale: everybody's shapes turned over, then the result
    function finish() {
      fx.reveal = now(); P.set('game', null);
      const n = G.S.seats.length - 1;
      for (let k = 1; k <= n; k++) F.play('flip', { after: k * 0.28 });
      F.play('roll', { after: 0.05 });
      wait = { until: now() + 400 + n * 280, end: 1 };
    }
    function result() {
      const S = S_(), pl = Game.place(S, 0, true), st = Game.stars(S), w = Game.worth(S, 0, true), me = S.seats[0];
      const first = pl === 1, f = Game.filled(me) + '/' + me.shapes.length;
      if (G.mode === 'lv') {
        const n = G.n, old = D.state.lv[n] || 0;
        if (st > old) { D.state.lv[n] = st; D.save(); }
        const last = n >= Game.LEVELS.length;
        F.result({ title: first ? 'First place' : ORD[pl] + ' place', stars: st, party: st >= 2,
          rows: [['Worth', '$' + w], ['Shapes', f], ['Cash', '$' + me.cash]],
          buttons: first && !last ? [{ label: 'Again', icon: 'restart', run: () => startLevel(n, true) }, { label: 'Next', go: true, run: () => startLevel(n + 1) }]
            : [{ label: 'Sales', icon: 'grid', run: () => { F.later(levels, 30); } }, { label: 'Again', icon: 'restart', go: true, run: () => startLevel(n, true) }] });
        F.play(first ? 'win' : 'lose');
      } else if (G.mode === 'day') {
        const old = D.state.d[today];
        if (!old || w > old.w) { D.state.d[today] = { w, place: pl }; D.save(); }
        K.daily(ID, '$' + w + ', ' + ORD[pl], { failed: !first });
        F.result({ title: first ? 'Daily: first place' : 'Daily: ' + ORD[pl] + ' place', stars: st, party: first, rows: [['Worth', '$' + w, !old || w > old.w], ['Shapes', f]],
          buttons: [{ label: 'Back', icon: 'left', run: () => startLevel(Game.reach(D.state)) }, { label: 'Again', icon: 'restart', go: true, run: () => startDay() }] });
        F.play(first ? 'win' : 'lose');
      } else {
        const run = G.run, ok = Game.cleared(S);
        if (ok) {
          F.play('win');
          const deck = Game.TRICKS.slice(), r = K.rng(run.seed + ' t' + run.round); r.shuffle(deck);
          const cash = me.cash, nextRun = t => ({ seed: run.seed, round: run.round + 1, cash: Game.runCash(run.round + 1, cash, t), trick: t });
          const s = F.result({ title: 'Round ' + (run.round + 1) + ' cleared', rows: [['Worth', '$' + w], ['Kept', '$' + Math.min(10, cash)]], stay: true,
            html: '<div class="es-tricks">' + deck.slice(0, 3).map(t => `<button class="ck-b es-trick" type="button" data-t="${t[0]}"><b>${K.esc(t[1])}</b><span>${K.esc(t[2])}</span><em>$6</em></button>`).join('') + '</div>',
            buttons: [{ label: 'No trick', go: true, run: () => startRun(nextRun('')) }] });
          s.qa('.es-trick').forEach(b => b.addEventListener('click', () => { s.close(); startRun(nextRun(b.dataset.t)); }));
        } else {
          const rounds = run.round, best = D.state.run.best; D.state.run.played++;
          if (rounds > best) D.state.run.best = rounds; D.save();
          F.play('lose');
          F.result({ title: 'The run is over', rows: [['Rounds', String(rounds), rounds > best], ['Place', ORD[pl]], ['Worth', '$' + w]],
            buttons: [{ label: 'Back', icon: 'left', run: () => startLevel(Game.reach(D.state)) }, { label: 'New run', go: true, run: () => startRun() }] });
        }
      }
    }

    // ---- guessing a rival's shape: a tap on the face
    function guess(k) {
      const S = S_(), s = S.seats[k], ids = [];
      S.seats.forEach(q => q.shapes.forEach(sh => { if (sh !== 'joker' && !ids.includes(sh)) ids.push(sh); }));
      ids.sort();
      const sh = F.sheet({ title: Game.WHO[s.who].name + ' collects…', html: '<div class="es-guess">' + ids.map(id => `<button class="es-g${s.guess === id ? ' on' : ''}" type="button" data-id="${id}"><canvas width="88" height="88"></canvas><span>${Game.SH[id].word}</span></button>`).join('') + '</div>' });
      sh.qa('.es-g').forEach(b => {
        const c = b.querySelector('canvas'), g = c.getContext('2d'); g.scale(2, 2); glyph(g, b.dataset.id, 22, 22, 17, false);
        b.addEventListener('click', () => { s.guess = s.guess === b.dataset.id ? null : b.dataset.id; F.play('put'); sh.close(); });
      });
    }

    // ---- the bar and the numbers on top
    let barKey = '';
    function hud() {
      if (!G) return;
      const S = G.S, Lt = S.lot, me = S.seats[0];
      F.q('[data-k="what"]').textContent = G.mode === 'lv' ? 'Sale' : G.mode === 'day' ? 'Daily' : 'Round';
      F.q('[data-v="what"]').textContent = G.mode === 'lv' ? G.n : G.mode === 'day' ? today.slice(5).replace('-', '/') : G.run.round + 1;
      F.q('[data-v="lot"]').textContent = Math.min(S.lots.length, S.i + 1) + '/' + S.lots.length;
      F.q('[data-v="cash"]').textContent = '$' + Math.round(shown[0] != null ? shown[0] : me.cash);
      let label = 'Bid', dis = false, key;
      const sealing = Lt && !Lt.done && Lt.kind === 'sealed' && Lt.sealed[0] == null;
      if (!Lt || Lt.done || S.over) { label = S.over ? 'Sold out' : 'Next lot'; dis = !wait; key = 'wait'; }
      else if (Lt.kind === 'fall') { label = 'Take $' + Lt.price; dis = me.cash < Lt.price; key = 'fall'; }
      else if (Lt.kind === 'sealed') { label = sealing ? 'Seal $' + range.value : 'Sealed $' + Lt.sealed[0]; dis = !sealing; key = 'seal'; range.max = me.cash; }
      else if (Lt.high === 0) { label = 'You lead $' + Lt.price; dis = true; key = 'lead'; }
      else { const p = Game.nextPrice(Lt); label = me.cash < p ? 'Out of money' : 'Bid $' + p; dis = me.cash < p || !!Lt.passed[0]; key = 'bid'; }
      btn.textContent = label; btn.disabled = dis;
      range.hidden = !sealing; passB.hidden = !(S.calm && key === 'bid' && !dis);
      if (key !== barKey) { barKey = key; }
    }

    // ---- places on the stage
    function layout() {
      const st = F.q('.ck-stage'), w = st.clientWidth, h = st.clientHeight;
      if (!w || !h || !G) return;
      C.size(w, h); W = w; H = h; bg = null;
      const S = G.S, n = S.seats.length - 1, ns = S.seats[0].shapes.length, wide = w > h * 1.25;
      const o = { w, h, wide, seats: [], slots: [] };
      const pad = F.q('.ck-coach.top') ? 44 : 6;
      if (!wide) {
        o.compact = h < 440;
        const hr = K.clamp(h * 0.29, 96, 250) + pad - 6, cw = w / n, hs = Math.min(hr - 38 - pad, cw * 0.8, 160);
        for (let k = 1; k <= n; k++) o.seats[k] = { x: cw * (k - 0.5), y: pad + 4 + hs / 2, s: hs, cx: cw * (k - 0.5), cy: pad + hs + 18, cw };
        const sb = K.clamp(h * 0.19, 74, 140), ss = Math.min((w - 24) / 5 - 10, sb - 30, 92);
        const sy = h - sb / 2 - 6;
        for (let j = 0; j < ns; j++) o.slots.push({ x: w / 2 + (j - (ns - 1) / 2) * (ss + 10), y: sy - 8, s: ss });
        o.seats[0] = { x: w / 2, y: h - 12, s: 40, cx: Math.max(30, o.slots[0].x - ss / 2 + 22), cy: sy - ss / 2 - 22 };
        const top = hr, bot = h - sb - 8, mid = (top + bot) / 2, room = bot - top;
        o.lot = { x: w / 2, y: mid - room * 0.04, r: Math.min(w * 0.36, room * 0.4), floor: mid + room * 0.24 };
      } else {
        const lw = Math.min(w * 0.27, 210), cell = (h - 8) / n, hs = Math.min(cell - 6, lw * 0.5, 104);
        for (let k = 1; k <= n; k++) o.seats[k] = { x: 6 + hs / 2, y: 4 + cell * (k - 0.5), s: hs, cx: 14 + hs, cy: 4 + cell * (k - 0.5), side: 1, cw: lw - hs - 18 };
        // your shapes: a column on the right, in as many columns as make them largest
        let best = null;
        for (let c = 1; c <= 3; c++) { const rows = Math.ceil(ns / c), sz = Math.min((h - 34) / rows - 20, (w * 0.24 - 8) / c - 8, 84); if (!best || sz > best.sz) best = { c, rows, sz }; }
        const ss = best.sz, colW = best.c * (ss + 8) + 8, x0 = w - colW, top0 = 30;
        for (let j = 0; j < ns; j++) { const c = j % best.c, r = Math.floor(j / best.c); o.slots.push({ x: x0 + 8 + c * (ss + 8) + ss / 2, y: top0 + r * (ss + 20) + ss / 2, s: ss }); }
        o.seats[0] = { x: w - 30, y: h - 8, s: 40, cx: x0 + 26, cy: 14 };
        const top = pad + 4, bot = h - 6, l = lw, r = x0 - 6;
        o.lot = { x: (l + r) / 2, y: top + (bot - top) * 0.42, r: Math.min((r - l) * 0.3, (bot - top) * 0.34), floor: top + (bot - top) * 0.8 };
      }
      lay = o; draw();
    }
    // where the things of a lot stand
    function lotSpot(i, n) {
      const l = lay.lot;
      if (n === 1) return { x: l.x, y: l.y, s: l.r * 1.3 };
      return { x: l.x + (i ? 1 : -1) * l.r * 0.42, y: l.y + 2, s: l.r * 0.86 };
    }

    // ---- the picture
    const cache = new Map();
    function cached(key, w, h, paint) {
      let c = cache.get(key);
      if (!c) {
        const k = Math.min(3, window.devicePixelRatio || 1);
        c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k);
        const g = c.getContext('2d'); g.scale(k, k); paint(g); c.cw = w; c.ch = h;
        if (cache.size > 160) cache.delete(cache.keys().next().value);
        cache.set(key, c);
      }
      return c;
    }
    const thing = (id, s) => { s = Math.round(s); return cached('i' + id + s, s, s, g => ART.draw(g, Game.item(id), 0, 0, s)); };
    const FACE = { want: 'eager', shy: { brow: 0.45, smile: 0.5, open: 0.2, eyes: 1.1, blush: 1, gaze: [0, 0.3] }, sweat: { brow: 0.85, smile: -0.1, open: 0.25, eyes: 1.2, sweat: 1 }, out: 'sad', bored: 'bored', away: 'away', sly: 'sly', calm: 'calm' };
    const headOf = (who, f, s) => { s = Math.round(s); const key = 'h' + who + (typeof f === 'string' ? f : JSON.stringify(f)) + s; return cached(key, s, s * 1.1, g => ART.head(g, Game.WHO[who].look, s / 2, s * 0.52, s, f, 0)); };

    function frame(dt) {
      const S = S_(); if (!S) return;
      const t = now();
      if (!wait && S.lot && !S.lot.done && !S.over && !F.busy && t > freeze) {
        handle(Game.step(S, dt * 1000));
        if (S.lot && S.lot.kind === 'sealed' && S.lot.sealed[0] == null && S.lot.end) { const left = Math.ceil((S.lot.end - S.lot.t) / 1000); if (left !== fx.left) { fx.left = left; if (left <= 3 && left > 0) F.play('tick', { up: 6 - left }); } }
      }
      if (wait && t >= wait.until) { if (wait.end) { wait = null; result(); } else { wait = null; goNext(); } }
      // coins arrive
      fx.coins = fx.coins.filter(c => { if (t >= c.at + c.d) { if (c.a) { shown[c.j] += c.a; if (c.j === 0) { F.play('coin', { up: Math.min(8, c.up * 2) }); fx.pops.push({ t: '+$' + c.a, x: lay.seats[0].cx + 30, y: lay.seats[0].cy, at: t, c: GOLD }); } else fx.pops.push({ t: '+$' + c.a, x: lay.seats[c.j].cx, y: lay.seats[c.j].cy - 14, at: t, c: GOLD, small: 1 }); hud(); } return false; } return true; });
      draw();
      if (S.over && !wait && !fx.coins.length && !fx.fly.length) L.stop();
    }

    function draw() {
      if (!lay || !G || !ART) return;
      const g = C.clear(), S = G.S, t = now(), Lt = S.lot;
      g.save();
      if (shake && t - shake < 140 && !still()) g.translate(Math.sin((t - shake) * 0.12) * 4 * (1 - (t - shake) / 140), 0);
      // the room
      const b = cached('bg' + W + 'x' + H + (S.i % 7), W, H, x => { ART.room(x, W, H, (G.n || 3) + 1, lay.lot.floor, 0); x.fillStyle = 'rgba(30,18,8,.18)'; x.fillRect(0, 0, W, H); });
      g.drawImage(b, 0, 0, W, H);
      seats(g, t); lot(g, t); slots(g, t); flying(g, t); popups(g, t);
      if (fx.reveal > 0) reveal(g, t);
      g.restore();
    }

    // the rivals: big faces that lean in, their money, how full their collection is
    function seats(g, t) {
      const S = G.S, Lt = S.lot, lead = Game.standings(S)[0].k;
      S.seats.forEach((s, k) => {
        if (!k) return;
        const q = lay.seats[k], tf = Game.tell(S, k), tr = fx.face[k] && fx.face[k].until > t ? fx.face[k].f : null;
        const f = tr || FACE[tf] || 'calm', lean = !tr && (tf === 'want' || tf === 'shy' || tf === 'sweat') ? 1 : 0, look = !tr && (tf === 'away' || tf === 'bored') ? 1 : 0;
        const sz = q.s * (1 + lean * 0.1), img = headOf(s.who, f, sz);
        const bob = still() ? 0 : Math.sin(t / 380 + k * 2) * (lean ? 2.2 : 0.8);
        const hx = q.x + (look ? (k % 2 ? -5 : 5) : 0), hy = q.y + bob + lean * q.s * 0.06;
        // the high bidder's paddle goes up behind the head
        const up = Lt && !Lt.done && Lt.high === k && Lt.kind !== 'sealed', pt = fx.paddle[k] ? Math.min(1, (t - fx.paddle[k]) / 140) : 1;
        if (up) ART.paddle(g, hx + q.s * 0.42, hy - q.s * 0.12 - pt * 10, k, true, q.s * 0.42, SEAT[k]);
        g.drawImage(img, hx - sz / 2, hy - sz * 0.52, sz, sz * 1.1);
        if (k === lead && S.i > 0) crown(g, hx, hy - sz * 0.56, q.s * 0.2);
        // name, money, the shapes filled (as pips: what they are stays secret)
        const cp = true, ty = q.side ? q.y - 14 : q.y + q.s * 0.5 + 6, tx = q.side ? q.cx : q.x;
        g.textAlign = q.side ? 'left' : 'center'; g.textBaseline = 'top';
        g.font = '600 12px system-ui, sans-serif';
        { const nw = 54; K.rr(g, q.side ? tx - 7 : tx - nw / 2, ty - 3, nw, cp ? 32 : 50, 8); g.fillStyle = 'rgba(28,18,10,.55)'; g.fill(); }
        g.font = '700 15px ' + SERIF; g.fillStyle = GOLD; g.fillText('$' + Math.round(shown[k]), tx, ty + (cp ? 0 : 15));
        const ns = s.shapes.length, pw = 9, px = q.side ? tx + 4 : tx - (ns - 1) * pw / 2, py = ty + (cp ? 22 : 40);
        if (fx.reveal < 0) for (let j = 0; j < ns; j++) { g.beginPath(); g.arc(px + j * pw, py, 3.4, 0, 7); g.fillStyle = s.got[j] ? '#f3ead5' : 'rgba(255,248,232,.22)'; g.fill(); }
        if (s.guess && fx.reveal < 0) { glyph(g, s.guess, hx - q.s * 0.42, hy - q.s * 0.36, q.s * 0.13, true); }
        if (fx.sealed && fx.sealed[k] != null && Lt && Lt.done) tag(g, hx, hy + q.s * 0.05, '$' + fx.sealed[k], fx.stamp && fx.stamp.k === k);
        else if (Lt && !Lt.done && Lt.kind === 'sealed') envelope(g, hx + q.s * 0.36, hy + q.s * 0.2, q.s * 0.28);
      });
    }
    function coin(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = GOLD; g.fill(); g.strokeStyle = '#7a5a1a'; g.lineWidth = 1.2; g.stroke(); }
    function crown(g, x, y, s) {
      g.save(); g.translate(x, y); g.beginPath(); g.moveTo(-s, s * 0.5); g.lineTo(-s, -s * 0.3); g.lineTo(-s * 0.5, s * 0.1); g.lineTo(0, -s * 0.6); g.lineTo(s * 0.5, s * 0.1); g.lineTo(s, -s * 0.3); g.lineTo(s, s * 0.5); g.closePath();
      g.fillStyle = GOLD; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke(); g.restore();
    }
    function envelope(g, x, y, s) { g.save(); g.translate(x, y); g.rotate(-0.15); K.rr(g, -s / 2, -s / 3, s, s * 0.66, 2); g.fillStyle = PAPER; g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke(); g.beginPath(); g.moveTo(-s / 2, -s / 3); g.lineTo(0, s * 0.05); g.lineTo(s / 2, -s / 3); g.stroke(); g.restore(); }
    function tag(g, x, y, text, hi) {
      g.font = '700 16px ' + SERIF; const w = g.measureText(text).width + 14;
      K.rr(g, x - w / 2, y - 12, w, 24, 6); g.fillStyle = hi ? GOLD : PAPER; g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke();
      g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + 1);
    }

    // the lot: the thing on its stand, the clock ring, the price
    function lot(g, t) {
      const S = G.S, Lt = S.lot, l = lay.lot; if (!Lt) return;
      const go = Game.goOf(S), inT = Math.min(1, (t - fx.lotIn) / 260);
      // the stand
      g.save();
      g.beginPath(); g.ellipse(l.x, l.y + l.r * 0.78, l.r * 0.9, l.r * 0.2, 0, 0, 7); g.fillStyle = 'rgba(20,10,4,.35)'; g.fill();
      g.beginPath(); g.ellipse(l.x, l.y + l.r * 0.7, l.r * 0.82, l.r * 0.17, 0, 0, 7); g.fillStyle = '#7a2e2a'; g.fill();
      g.beginPath(); g.ellipse(l.x, l.y + l.r * 0.66, l.r * 0.82, l.r * 0.17, 0, 0, 7); g.fillStyle = '#9a3c34'; g.fill();
      // the clock ring
      const open = Lt.kind !== 'fall' && Lt.kind !== 'sealed';
      let k = 0;
      if (!Lt.done && Lt.hold && Lt.high < 0 && !Lt.passed[0]) k = 0;
      else if (!Lt.done) k = open ? Math.min(1, Lt.t / (go * (Lt.high < 0 ? 1.25 : 1))) : Lt.kind === 'sealed' ? (Lt.end ? Math.min(1, Lt.t / Lt.end) : 0) : 1 - (Lt.price - 1) / Math.max(1, Lt.fall - 1);
      else k = 1;
      const R = l.r * 1.02, a0 = -Math.PI / 2;
      g.lineWidth = Math.max(6, l.r * 0.07); g.lineCap = 'round';
      g.beginPath(); g.arc(l.x, l.y, R, 0, 7); g.strokeStyle = 'rgba(255,248,232,.16)'; g.stroke();
      if (k > 0) { g.beginPath(); g.arc(l.x, l.y, R, a0, a0 + k * Math.PI * 2); g.strokeStyle = Lt.done ? 'rgba(255,248,232,.5)' : k > 0.7 ? RED : k > 0.38 ? GOLD : '#f3ead5'; g.stroke(); }
      if (open && !Lt.done) [0.38, 0.7].forEach(m => { const a = a0 + m * Math.PI * 2; g.beginPath(); g.arc(l.x + Math.cos(a) * R, l.y + Math.sin(a) * R, g.lineWidth * 0.32, 0, 7); g.fillStyle = INK; g.fill(); });
      // glow: it fits your collection
      const mine = !Lt.done && Game.gain(S, 0, Lt, false) > 0;
      if (mine) { const p = still() ? 0.5 : 0.5 + Math.sin(t / 260) * 0.25; const gr = g.createRadialGradient(l.x, l.y, l.r * 0.2, l.x, l.y, l.r * 0.98); gr.addColorStop(0, 'rgba(255,214,120,' + (0.5 * p) + ')'); gr.addColorStop(1, 'rgba(255,214,120,0)'); g.fillStyle = gr; g.beginPath(); g.arc(l.x, l.y, l.r * 0.98, 0, 7); g.fill(); }
      // the thing(s)
      const flying = fx.fly.some(f => t >= f.at);
      if (!flying) {
        const its = Lt.kind === 'two' ? Lt.items : [Lt.items[0]], sl = (1 - inT) * l.r * 2;
        its.forEach((id, i) => {
          const a = lotSpot(i, its.length), s = a.s;
          if (Lt.kind === 'box' && !Lt.done) { ART.mystery(g, a.x - s / 2 + sl, a.y - s / 2, s); if (Lt.hint) { glyph(g, Lt.hint, a.x - s * 0.05 + sl, a.y + s * 0.12, s * 0.11, true); } return; }
          if (Lt.kind === 'twin') { half(g, id, a.x + sl, a.y, s, Lt.half); return; }
          g.drawImage(thing(id, s), a.x - s / 2 + sl, a.y - s / 2, s, s);
        });
        if (Lt.kind === 'box' && Lt.done) { /* shown as it flies */ }
      }
      // the gavel
      const hm = fx.hammer ? Math.min(1, (t - fx.hammer) / 120) : 0, ang = fx.hammer ? (hm < 1 ? -0.9 + hm * 0.9 : Math.min(0, -(t - fx.hammer - 120) / 900)) : -0.9 + (k > 0.7 && open && !Lt.done && !still() ? Math.sin(t / 90) * 0.06 : 0);
      ART.gavel(g, l.x + l.r * 0.98, l.y + l.r * 0.62, l.r * 0.42, ang);
      // the price
      const pp = fx.pricePop ? Math.max(0, 1 - (t - fx.pricePop) / 220) : 0;
      const py = l.y + l.r * 1.02 + 6, who = Lt.done ? (Lt.result && Lt.result.k) : Lt.high;
      let ptxt, sub = '';
      if (Lt.kind === 'sealed' && !Lt.done) { ptxt = Lt.sealed[0] == null ? '$' + (Lt.mine || 0) : 'Sealed'; sub = ''; }
      else if (Lt.kind === 'fall' && !Lt.done) ptxt = '$' + Lt.price;
      else if (Lt.done && Lt.result && Lt.result.e === 'nosale') ptxt = '–';
      else if (Lt.done) ptxt = '$' + Lt.result.price;
      else ptxt = Lt.high < 0 ? '$' + Lt.open : '$' + Lt.price;
      if (who != null && who >= 0 && Lt.kind !== 'sealed' || (Lt.done && who != null && who >= 0)) sub = '';
      g.font = '700 ' + Math.round(28 + pp * 8) + 'px ' + SERIF; const tw = g.measureText(ptxt).width + 26;
      K.rr(g, l.x - tw / 2, py - 20, tw, 40, 10); g.fillStyle = who === 0 ? GOLD : PAPER; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
      if (who != null && who >= 0 && SEAT[who]) { g.fillStyle = SEAT[who]; K.rr(g, l.x - tw / 2, py - 20, 7, 40, 3); g.fill(); }
      g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ptxt, l.x, py + 1);
      if (Lt.kind === 'fall' && !Lt.done) { g.beginPath(); const ax = l.x + tw / 2 + 12; g.moveTo(ax - 6, py - 4); g.lineTo(ax + 6, py - 4); g.lineTo(ax, py + 6); g.closePath(); g.fillStyle = RED; g.fill(); }
      const room = lay.wide ? 1e9 : lay.slots[0].y - lay.slots[0].s / 2 - 26;
      if (sub && py + 38 < room) { g.font = '600 13px system-ui, sans-serif'; g.fillStyle = 'rgba(255,248,232,.92)'; g.fillText(sub, l.x, py + 32); }
      // once, twice, sold
      if (fx.stamp) {
        const a = Math.min(1, (t - fx.stamp.at) / 120), big = fx.stamp.t === 'Sold' || fx.stamp.t === 'No sale';
        g.save(); g.translate(l.x, l.y - l.r * 0.3); g.rotate(-0.08); g.scale(1.4 - a * 0.4, 1.4 - a * 0.4); g.globalAlpha = a;
        g.font = '700 ' + (big ? 30 : 22) + 'px ' + SERIF; const sw = g.measureText(fx.stamp.t).width + 22;
        K.rr(g, -sw / 2, -18, sw, 36, 6); g.fillStyle = big ? RED : 'rgba(44,36,29,.85)'; g.fill(); g.fillStyle = '#fff6e6'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(fx.stamp.t + (big ? '!' : ''), 0, 1);
        g.restore();
      }
      // the name of the thing: small, at the stand's foot
      if (!Lt.done && Lt.kind !== 'box' && !F.q('.ck-coach')) { const it = Game.item(Lt.items[0]); if (it) { g.font = 'italic 13px ' + SERIF; g.fillStyle = 'rgba(255,248,232,.8)'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const nm = Lt.kind === 'two' ? 'Two in one' : Lt.kind === 'twin' ? (Lt.half ? 'The other half' : 'Half of a pair') : it.n; g.fillText(fitText(g, nm, lay.w - 30), l.x, l.y - l.r * 1.12); } }
      g.restore();
    }
    function fitText(g, s, w) { if (g.measureText(s).width <= w) return s; while (s.length > 3 && g.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; }
    function half(g, id, x, y, s, h, base) {
      const img = thing(id, base || s);
      g.save(); g.beginPath(); g.rect(h ? x : x - s / 2, y - s / 2, s / 2, s); g.clip(); g.drawImage(img, x - s / 2, y - s / 2, s, s); g.restore();
      g.save(); g.globalAlpha = 0.22; g.beginPath(); g.rect(h ? x - s / 2 : x, y - s / 2, s / 2, s); g.clip(); g.drawImage(img, x - s / 2, y - s / 2, s, s); g.restore();
      g.save(); g.setLineDash([5, 5]); g.strokeStyle = 'rgba(255,248,232,.7)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y - s * 0.45); g.lineTo(x, y + s * 0.45); g.stroke(); g.restore();
    }

    // your collection: five shapes; the one the lot would fill glows
    function slots(g, t) {
      const S = G.S, me = S.seats[0], Lt = S.lot;
      let glow = -1;
      if (Lt && !Lt.done) { const id = Lt.kind === 'box' ? null : Lt.items.find(x => Game.slotFor(S, 0, x) >= 0); if (id) glow = Game.slotFor(S, 0, id); else if (Lt.kind === 'box' && Lt.hint) glow = me.shapes.findIndex((sh, j) => !me.got[j] && sh === Lt.hint); }
      if (Lt && Lt.kind === 'twin' && !Lt.done && glow >= 0 && Lt.half === 1 && !me.halves.includes(Lt.items[0])) glow = -1;
      me.shapes.forEach((sh, j) => {
        const q = lay.slots[j], s = q.s, x = q.x - s / 2, y = q.y - s / 2, got = me.got[j];
        const landing = fx.fly.some(f => f.to.slot === j && t < f.at + f.d);
        const p = glow === j ? (still() ? 1 : 0.6 + Math.sin(t / 200) * 0.4) : 0;
        if (p) { g.save(); g.shadowColor = 'rgba(255,214,120,.9)'; g.shadowBlur = 18 * p; K.rr(g, x, y, s, s, 12); g.fillStyle = 'rgba(255,214,120,.35)'; g.fill(); g.restore(); }
        K.rr(g, x, y, s, s, 12); g.fillStyle = got && !landing ? 'rgba(243,234,213,.95)' : 'rgba(20,12,6,.45)'; g.fill();
        g.setLineDash(got && !landing ? [] : [5, 4]); g.lineWidth = glow === j ? 2.5 : 1.5; g.strokeStyle = glow === j ? GOLD : 'rgba(255,248,232,.55)'; g.stroke(); g.setLineDash([]);
        if (got && !landing) { g.drawImage(thing(got, s * 0.86), q.x - s * 0.43, q.y - s * 0.43, s * 0.86, s * 0.86); glyph(g, sh, x + s - 9, y + 9, 8, true); }
        else {
          if (glow === j && Lt && Lt.kind !== 'box') { g.save(); g.globalAlpha = 0.35; const id = Lt.items.find(z => Game.fits(sh, z)) || Lt.items[0]; g.drawImage(thing(id, s * 0.8), q.x - s * 0.4, q.y - s * 0.4, s * 0.8, s * 0.8); g.restore(); }
          glyph(g, sh, q.x, q.y - 2, s * 0.24, false);
        }
        g.font = '600 12px system-ui, sans-serif'; g.fillStyle = 'rgba(255,248,232,.9)'; g.textAlign = 'center'; g.textBaseline = 'top';
        g.fillText(sh === 'joker' ? 'Any' : Game.SH[sh].word, q.x, y + s + 3);
      });
      // you: your money (where the coins land), a crown when you lead, your paddle when you lead the bidding
      const lead = Game.standings(S)[0].k === 0, me0 = lay.seats[0];
      g.font = '700 16px ' + SERIF; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = GOLD;
      const ct = '$' + Math.round(shown[0]); g.fillText(ct, me0.cx - 6, me0.cy);
      const cw = g.measureText(ct).width;
      coin(g, me0.cx - 16, me0.cy, 7);
      if (lead && S.i > 0) crown(g, me0.cx + cw + 8, me0.cy - 2, 9);
      if (Lt && !Lt.done && Lt.high === 0 && Lt.kind !== 'sealed') { const pt = fx.paddle[0] ? Math.min(1, (t - fx.paddle[0]) / 140) : 1; ART.paddle(g, lay.lot.x - lay.lot.r * 1.05, lay.lot.y + lay.lot.r * 0.7 - pt * 14, 'You', true, 46, SEAT[0]); }
    }

    // things and coins in the air, numbers that pop
    function flying(g, t) {
      fx.fly = fx.fly.filter(f => t < f.at + f.d + 60);
      fx.fly.forEach(f => {
        if (t < f.at) return;
        const k = K.clamp((t - f.at) / f.d, 0, 1), e = k * k * (3 - 2 * k), s = f.s0 + (f.to.s - f.s0) * e;
        const x = f.x0 + (f.to.x - f.x0) * e, y = f.y0 + (f.to.y - f.y0) * e - Math.sin(k * Math.PI) * 40;
        g.save(); g.translate(x, y); if (f.to.junk) g.rotate(k * 2.4);
        if (f.half >= 0) half(g, f.id, 0, 0, s, f.half, f.s0); else g.drawImage(thing(f.id, f.s0), -s / 2, -s / 2, s, s);
        g.restore();
      });
      fx.coins.forEach(c => {
        if (t < c.at) return;
        const k = K.clamp((t - c.at) / c.d, 0, 1), x = c.x0 + (c.x1 - c.x0) * k, y = c.y0 + (c.y1 - c.y0) * k - Math.sin(k * Math.PI) * 50;
        g.beginPath(); g.ellipse(x, y, 7, 7 * (0.5 + Math.abs(Math.cos(k * 9)) * 0.5), 0, 0, 7); g.fillStyle = GOLD; g.fill(); g.strokeStyle = '#7a5a1a'; g.lineWidth = 1.2; g.stroke();
      });
    }
    function popups(g, t) {
      fx.pops = fx.pops.filter(p => t < p.at + 900);
      fx.pops.forEach(p => {
        if (t < p.at) return;
        const k = (t - p.at) / 900;
        g.globalAlpha = Math.min(1, (1 - k) * 2.5); g.font = '700 ' + (p.big ? 24 : p.small ? 14 : 18) + 'px ' + SERIF; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = 3; g.strokeStyle = 'rgba(30,18,8,.8)'; g.strokeText(p.t, p.x, p.y - k * 30); g.fillStyle = p.c; g.fillText(p.t, p.x, p.y - k * 30);
        g.globalAlpha = 1;
      });
    }
    // at the end: every rival's shapes turn over, one after the other; a guess is right or wrong
    function reveal(g, t) {
      const S = G.S;
      S.seats.forEach((s, k) => {
        if (!k) return;
        const at = fx.reveal + k * 280; if (t < at) return;
        const q = lay.seats[k], a = Math.min(1, (t - at) / 200), ns = s.shapes.length, pw = Math.min(30, (q.cw - 6) / ns), gs = Math.min(13, pw / 2.3);
        const ty = q.side ? q.y + 12 + 14 : q.y + q.s * 0.5 + 28, tx = q.side ? q.cx + gs : q.x - (ns - 1) * pw / 2;
        s.shapes.forEach((sh, j) => { g.save(); g.translate(tx + j * pw, ty); g.scale(1, a); g.globalAlpha = s.got[j] ? 1 : 0.5; glyph(g, sh, 0, 0, gs, true); g.restore(); });
        if (s.guess) { const ok = s.shapes.includes(s.guess); g.font = '700 16px ' + SERIF; g.textAlign = 'center'; g.fillStyle = ok ? '#9ad07a' : '#f08a7a'; g.fillText(ok ? '+$' + Game.GUESS[0] : '−$' + -Game.GUESS[1], q.x - q.s * 0.42, q.y - q.s * 0.6); }
      });
    }

    // The shapes, drawn: a small picture for each (badge: on a round plate)
    function glyph(g, id, x, y, r, badge) {
      g.save(); g.translate(x, y);
      if (badge) { g.beginPath(); g.arc(0, 0, r * 1.15, 0, 7); g.fillStyle = PAPER; g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke(); r *= 0.78; }
      const c = badge ? INK : 'rgba(255,248,232,.82)';
      g.strokeStyle = c; g.fillStyle = c; g.lineWidth = Math.max(1.4, r * 0.16); g.lineCap = 'round'; g.lineJoin = 'round';
      const L = (pts, close) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0] * r, p[1] * r) : g.moveTo(p[0] * r, p[1] * r))); if (close) g.closePath(); };
      const O = (cx, cy, rr) => { g.beginPath(); g.arc(cx * r, cy * r, rr * r, 0, 7); };
      if (SWATCH[id]) { [[-0.42, 0.2, -0.25], [0.42, 0.2, 0.25], [0, -0.1, 0]].forEach(p => { g.save(); g.translate(p[0] * r, p[1] * r); g.rotate(p[2]); K.rr(g, -r * 0.34, -r * 0.7, r * 0.68, r * 1.3, r * 0.14); g.fillStyle = SWATCH[id]; g.fill(); g.lineWidth = Math.max(1, r * 0.09); g.strokeStyle = badge ? INK : 'rgba(255,248,232,.85)'; g.stroke(); g.restore(); }); }
      else if (id === 'handle') { L([[-0.8, -0.6], [-0.7, 0.7], [0.3, 0.7], [0.4, -0.6]]); g.stroke(); g.beginPath(); g.arc(0.45 * r, 0, 0.42 * r, -1.3, 1.3); g.stroke(); }
      else if (id === 'pair') { O(-0.4, 0, 0.5); g.stroke(); O(0.4, 0, 0.5); g.stroke(); }
      else if (id === 'light') { g.beginPath(); g.moveTo(0, -r * 0.95); g.quadraticCurveTo(r * 0.38, -r * 0.5, 0, -r * 0.2); g.quadraticCurveTo(-r * 0.38, -r * 0.5, 0, -r * 0.95); g.fill(); L([[-0.28, 0.0], [0.28, 0.0], [0.28, 0.9], [-0.28, 0.9]], true); g.stroke(); L([[-0.6, 0.9], [0.6, 0.9]]); g.stroke(); }
      else if (id === 'time') { O(0, 0, 0.85); g.stroke(); L([[0, -0.55], [0, 0], [0.4, 0.25]]); g.stroke(); }
      else if (id === 'noise') { L([[-0.55, 0.45], [-0.45, -0.25], [0, -0.75], [0.45, -0.25], [0.55, 0.45]], true); g.stroke(); O(0, 0.68, 0.14); g.fill(); }
      else if (id === 'water') { g.beginPath(); g.moveTo(0, -r * 0.9); g.quadraticCurveTo(r * 0.75, r * 0.1, r * 0.55, r * 0.45); g.arc(0, r * 0.35, r * 0.56, 0.2, Math.PI - 0.2); g.quadraticCurveTo(-r * 0.75, r * 0.1, 0, -r * 0.9); g.stroke(); }
      else if (id === 'face') { O(0, 0, 0.85); g.stroke(); O(-0.3, -0.2, 0.1); g.fill(); O(0.3, -0.2, 0.1); g.fill(); g.beginPath(); g.arc(0, 0.05, r * 0.45, 0.4, Math.PI - 0.4); g.stroke(); }
      else if (id === 'round') { O(0, 0, 0.85); g.stroke(); O(0, 0, 0.35); g.stroke(); }
      else if (id === 'words') { g.font = '700 ' + Math.round(r * 1.25) + 'px ' + SERIF; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Aa', 0, r * 0.08); }
      else if (id === 'animal') { O(0, 0.3, 0.42); g.fill(); [[-0.55, -0.25], [-0.2, -0.6], [0.2, -0.6], [0.55, -0.25]].forEach(p => { O(p[0], p[1], 0.17); g.fill(); }); }
      else if (id === 'toy') { L([[-0.75, -0.15], [0.75, -0.15], [0, 0.85]], true); g.stroke(); L([[0, -0.15], [0, -0.85]]); g.stroke(); }
      else if (id === 'kitchen') { g.beginPath(); g.ellipse(-0.35 * r, -0.45 * r, 0.22 * r, 0.35 * r, 0, 0, 7); g.stroke(); L([[-0.35, -0.1], [-0.35, 0.85]]); g.stroke(); L([[0.25, -0.85], [0.25, -0.35], [0.55, -0.35], [0.55, -0.85]]); g.stroke(); L([[0.4, -0.35], [0.4, 0.85]]); g.stroke(); }
      else if (id === 'glass') { g.beginPath(); g.moveTo(-0.55 * r, -0.8 * r); g.lineTo(0.55 * r, -0.8 * r); g.quadraticCurveTo(0.55 * r, 0.05 * r, 0, 0.12 * r); g.quadraticCurveTo(-0.55 * r, 0.05 * r, -0.55 * r, -0.8 * r); g.stroke(); L([[0, 0.12], [0, 0.75]]); g.stroke(); L([[-0.4, 0.8], [0.4, 0.8]]); g.stroke(); }
      else if (id === 'wood') { g.beginPath(); g.ellipse(0, 0, 0.85 * r, 0.7 * r, 0, 0, 7); g.stroke(); g.beginPath(); g.ellipse(0, 0, 0.5 * r, 0.4 * r, 0, 0, 7); g.stroke(); O(0, 0, 0.1); g.fill(); }
      else if (id === 'music') { O(-0.3, 0.55, 0.28); g.fill(); L([[-0.05, 0.55], [-0.05, -0.8], [0.6, -0.5]]); g.stroke(); }
      else if (id === 'pocket') { L([[-0.7, -0.7], [0.7, -0.7], [0.7, 0.3], [0, 0.85], [-0.7, 0.3]], true); g.stroke(); L([[-0.7, -0.35], [0.7, -0.35]]); g.stroke(); }
      else if (id === 'joker') { g.font = '700 ' + Math.round(r * 1.6) + 'px ' + SERIF; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, r * 0.1); }
      g.restore();
    }

    // ---- the sales: a grid with stars; the run and the daily one tap away
    function levels() {
      const st = D.state, at = Game.reach(st);
      const cells = Game.LEVELS.map((x, i) => { const n = i + 1, s = st.lv[n] || 0; return `<button class="ck-cell${s ? ' done' : ''}" type="button" data-n="${n}"${n > at ? ' disabled' : ''}${G && G.mode === 'lv' && G.n === n ? ' aria-current="true"' : ''}><b>${n}</b>${s ? K.stars(s) : ''}</button>`; }).join('');
      const day = st.d[today];
      const sh = F.sheet({ title: 'Sales', html: `<div class="ck-btns es-modes"><button class="ck-b" type="button" data-m="day">${K.icon('calendar')}Daily sale${day ? ' · $' + day.w : ''}</button><button class="ck-b" type="button" data-m="run">${K.icon('trophy')}Dealer run${st.run.best ? ' · best ' + st.run.best : ''}</button></div><div class="ck-cells es-cells">${cells}</div>` });
      sh.qa('[data-n]').forEach(b => b.addEventListener('click', () => { sh.close(); startLevel(+b.dataset.n); }));
      sh.q('[data-m="day"]').addEventListener('click', () => { sh.close(); startDay(); });
      sh.q('[data-m="run"]').addEventListener('click', () => { sh.close(); startRun(); });
    }
    function settings() {
      const sh = F.sheet({ title: 'Settings', html: '<div class="ck-fields es-set"></div>' }), box = sh.q('.es-set');
      const field = (label, node) => { const f = K.el('div', { class: 'es-row' }); f.append(K.el('span', {}, label), node); box.append(f); };
      box.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => F.setSound(v) }));
      field('Rivals', K.seg({ options: [[0, 'Easy'], [1, 'Normal'], [2, 'Sharp']], value: P.diff, onChange: v => { P.set('diff', +v); if (G) G.S.diff = +v; } }));
      field('Hammer', K.seg({ options: [[1, 'Lively'], [0, 'Calm']], value: P.pace, onChange: v => { P.set('pace', +v); if (G) G.S.calm = +v === 0; hud(); } }));
      const reset = K.el('button', { class: 'ck-b no', type: 'button' }, 'Start over');
      reset.addEventListener('click', async () => { if (!(await F.confirm({ title: 'Start over?', text: 'All stars and bests go.', ok: 'Start over', no: true }))) return; Object.assign(D.state, Game.clean({})); D.save(); P.set('game', null); sh.close(); startLevel(1); });
      box.append(reset);
    }

    F.peek = () => ({ G, S: G && G.S, wait: !!wait, lay, barKey, busy: F.busy, shown: shown.slice() });
  }

  Cade.registerWidget({
    name: 'Estate Sale',
    description: 'Bid on junk for a secret collection: every winning bid is split among the losers',
    icon: '🕰️',
    tags: 'game,auction,bluff,collecting,bidding,antiques,junk,economy,daily,board',
    open
  });
})();
