/* Grocery List — made for the store, one hand on the cart.
 * Type "2 kg potatoes, milk x2" at the bottom; things sort themselves by aisle (the Kitchen Pack
 * knows ~1,700 groceries; a thing moved once stays moved). A tap puts a row in the cart, "Done
 * shopping" clears the cart and remembers it. Several lists, each with its own aisle order;
 * two phones on one account shop together (rows merge one by one).
 * Rules, merging and price comparison need no page: node txt/widgets/groceries/groceries.test.js
 * Cook Mode adds a recipe's ingredients through window.__cadeGroceries (the same functions).
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;
  let KP = NODE ? require('../../scripts/kitchen-pack/kitchen-pack.js') : null;     // the Kitchen Pack (in the page: loaded with Cade.part)
  const use = pack => { KP = pack; };

  // =========================================================================
  // Things on a list. An item: { id, u, o, l: list, n: name, q: amount, un: unit, k: 1 in the cart, p: price, m: note }
  // =========================================================================
  const AISLES = ['Produce', 'Bakery', 'Dairy & Eggs', 'Meat & Seafood', 'Deli', 'Pantry', 'Spices & Baking', 'Frozen', 'Snacks', 'Beverages', 'Household', 'Personal Care', 'Baby & Pets', 'Other'];
  const UNITS = { g: ['g', 'w', 1], gram: ['g', 'w', 1], grams: ['g', 'w', 1], kg: ['kg', 'w', 1000], kgs: ['kg', 'w', 1000], kilo: ['kg', 'w', 1000], kilos: ['kg', 'w', 1000],
    oz: ['oz', 'iw', 1], ounce: ['oz', 'iw', 1], ounces: ['oz', 'iw', 1], lb: ['lb', 'iw', 16], lbs: ['lb', 'iw', 16], pound: ['lb', 'iw', 16], pounds: ['lb', 'iw', 16],
    ml: ['ml', 'v', 1], l: ['l', 'v', 1000], liter: ['l', 'v', 1000], liters: ['l', 'v', 1000], litre: ['l', 'v', 1000], litres: ['l', 'v', 1000], gal: ['gal', 'gal', 1], gallon: ['gal', 'gal', 1], gallons: ['gal', 'gal', 1], dozen: ['dozen', 'dz', 1] };
  const PIECES = 'bag box can tin jar bottle carton tub bunch head loaf bar roll case block pack packet punnet tray container package piece'.split(' ');
  const plural = w => (/(?:s|x|ch|sh)$/.test(w) ? w + 'es' : /[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ies' : w === 'loaf' ? 'loaves' : w + 's');
  const single = w => (KP ? KP.singularize(w) : w.replace(/ies$/, 'y').replace(/(ch|sh|x|ss|o)es$/, '$1').replace(/([^s])s$/, '$1'));
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9%&' ]+/g, ' ').replace(/\s+/g, ' ').trim();
  // The same thing whatever its form: "Tomatoes" = "tomato"
  const keyOf = name => norm(name).split(' ').map(w => (w.length > 3 ? single(w).toLowerCase() : w)).join(' ');
  const unitOf = u => { if (!u) return null; const lo = String(u).toLowerCase().replace(/\.$/, ''); if (UNITS[lo]) return UNITS[lo][0]; const s = lo.replace(/(es|s)$/, ''); const one = PIECES.find(x => x === lo || x === s || plural(x) === lo); return one || null; };
  const NUM = '(\\d+(?:[.,]\\d+)?|\\d+ \\d+/\\d+|\\d+/\\d+|[½¼¾⅓⅔⅛])';
  const val = t => { t = String(t).trim(); const u = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 }; if (u[t]) return u[t]; let m = /^(\d+) (\d+)\/(\d+)$/.exec(t); if (m) return +m[1] + m[2] / m[3]; m = /^(\d+)\/(\d+)$/.exec(t); if (m) return m[1] / m[2]; return +t.replace(',', '.'); };

  // "2 kg potatoes", "milk x2", "3 cans tomatoes", "- [ ] eggs (12)" → { n, q, un }
  function parse(text) {
    let s = String(text || '').replace(/^\s*(?:[-*+•]\s+)?(?:\[[ xX]\]\s*)?/, '').replace(/\s+/g, ' ').trim();
    if (!s) return null;
    let q = null, un = null, m;
    if (KP) {
      const r = KP.stripQty(s);
      if (r.qty != null && r.name && !/^\d/.test(r.name)) { q = r.qty; un = r.unit ? unitOf(r.unit.key) : null; s = r.name; }
    } else if ((m = new RegExp('^' + NUM + ' ?([a-z]+)?\\.? (?:of )?(.+)$', 'i').exec(s)) && (!m[2] || unitOf(m[2]))) { q = val(m[1]); un = unitOf(m[2]); s = m[3]; }
    else if ((m = new RegExp('^(.+?) ?(?:[x×] ?' + NUM + '|\\(' + NUM + '\\))$', 'i').exec(s))) { q = val(m[2] || m[3]); s = m[1]; }
    if (!(q > 0) || !isFinite(q) || (q === 1 && !un)) { q = null; un = null; }     // "1 onion" is just an onion
    s = s.replace(/^of /i, '').trim().slice(0, 60);
    return s ? { n: s, q: q == null ? null : +q.toFixed(3), un } : null;
  }
  // several at once: "eggs, 2 milk; bread" (a comma between digits is a decimal one)
  const split = text => String(text || '').split(/\n|;|,(?!\d)/).map(x => x.trim()).filter(Boolean);
  // "1.5 kg", "2 cans", "12" (no unit: just how many)
  function fmtQty(q, un) {
    if (q == null) return '';
    const n = Math.abs(q - Math.round(q)) < 1e-9 ? String(Math.round(q)) : String(+q.toFixed(2));
    if (!un) return n;
    if (PIECES.includes(un)) return n + ' ' + (q > 1 ? plural(un) : un);
    return n + (un === 'dozen' ? ' dozen' : ' ' + un);
  }
  // what is typed into the amount field of a thing: "2 kg", "3", "×2", "" (none) → { q, un } | undefined (nonsense)
  function amt(text, name) {
    const t = String(text || '').trim().replace(/^[x×]\s*/i, '');
    if (!t) return { q: null, un: null };
    const a = parse(t + ' ' + name);
    return a && a.q != null && keyOf(a.n) === keyOf(name) ? { q: a.q, un: a.un || null } : undefined;
  }
  const label = it => (it.un && it.q != null ? fmtQty(it.q, it.un) + ' ' : '') + it.n;
  // + and − on an amount: sensible steps for what it is; below the smallest it has no amount
  function step(q, un, d) {
    const st = { g: q >= 200 || (q === 100 && d > 0) ? 100 : 50, kg: 0.5, lb: 0.5, oz: 2, ml: q >= 500 ? 250 : 100, l: 0.5, gal: 1 }[un] || 1;
    if (q == null) return d > 0 ? (un ? st : 2) : null;
    const v = +(Math.round((q + d * st) / st) * st).toFixed(3);
    return v > 0 ? (!un && v === 1 && d < 0 ? null : v) : (d < 0 ? (un ? q : null) : st);
  }
  // Two amounts of the same thing → one, or null when they don't go together
  function sum(a, b) {
    if (a.q == null && b.q == null) return { q: null, un: a.un || b.un };
    const qa = a.q == null ? 1 : a.q, qb = b.q == null ? 1 : b.q;
    if ((a.un || null) === (b.un || null)) return { q: +(qa + qb).toFixed(3), un: a.un || null };
    const x = UNITS[a.un], y = UNITS[b.un];
    if (x && y && x[1] === y[1]) {
      let t = qa + qb * y[2] / x[2], un = a.un;
      if (un === 'g' && t >= 1000) { t /= 1000; un = 'kg'; } else if (un === 'ml' && t >= 1000) { t /= 1000; un = 'l'; }
      return { q: +t.toFixed(3), un };
    }
    return null;
  }

  // The aisle of a thing: where the user put it last, else where the Kitchen Pack has it
  function aisle(state, it) {
    const l = state.learn[keyOf(it.n)];
    if (l) return l[0];
    return KP ? KP.classify(it.un && it.q != null && PIECES.includes(it.un) ? label(it) : it.n) : 'Other';
  }
  // what a row costs: the price is for one when it is counted, for all of it when it is weighed
  const each = it => it.q != null && (!it.un || PIECES.includes(it.un));
  const cost = it => (it.p == null ? 0 : each(it) ? it.p * it.q : it.p);
  const order = (state, listId) => { const l = state.lists.find(x => x.id === listId); return l && l.ao && l.ao.length ? l.ao : AISLES; };
  // The list as it is shown: { groups: [[aisle, [items]]], cart: [items], left, total, inCart }
  function view(state, listId) {
    const mine = state.items.filter(it => it.l === listId), by = {}, cart = [];
    let total = 0, inCart = 0, priced = 0;
    mine.forEach(it => { if (it.p != null) { priced++; total += cost(it); if (it.k) inCart += cost(it); } if (it.k) cart.push(it); else (by[aisle(state, it)] = by[aisle(state, it)] || []).push(it); });
    cart.sort((a, b) => (b.k || 0) - (a.k || 0));
    const groups = order(state, listId).filter(a => by[a]).map(a => [a, by[a]]);
    return { groups, cart, left: mine.length - cart.length, total: +total.toFixed(2), inCart: +inCart.toFixed(2), priced };
  }

  const now0 = () => Date.now();
  const nextO = state => state.items.reduce((m, x) => Math.max(m, x.o || 0), 0) + 1;
  // Add things; one already on the list gets the amounts summed, one in the cart comes back.
  // → { added: [ids], merged: [ids] }
  function add(state, listId, texts, t) {
    t = t || now0();
    const out = { added: [], merged: [] };
    (Array.isArray(texts) ? texts : split(texts)).forEach(x => {
      const p = typeof x === 'string' ? parse(x) : x;
      if (!p || !p.n) return;
      const k = keyOf(p.n), there = state.items.filter(it => it.l === listId && keyOf(it.n) === k);
      const open = there.find(it => !it.k && sum(it, p)), done = there.find(it => it.k);
      if (open) { const s = sum(open, p); if (s.q == null) delete open.q; else open.q = s.q; if (s.un) open.un = s.un; else delete open.un; if (p.m && !open.m) open.m = p.m; open.u = Math.max(t, open.u + 1); out.merged.push(open.id); return; }
      if (done && !there.some(it => !it.k)) { delete done.k; done.q = p.q; done.un = p.un; if (p.m) done.m = p.m; done.u = Math.max(t, done.u + 1); out.merged.push(done.id); return; }
      const it = { id: K.uid(), u: t, o: nextO(state), l: listId, n: p.n };
      if (p.q != null) it.q = p.q; if (p.un) it.un = p.un; if (p.m) it.m = String(p.m).slice(0, 80); if (p.p != null) it.p = p.p;
      state.items.push(it); out.added.push(it.id);
    });
    return out;
  }
  function check(state, id, on, t) { const it = state.items.find(x => x.id === id); if (!it) return null; if (on) it.k = Math.max(1, Math.floor((t || now0()) / 1000)); else delete it.k; it.u = Math.max(t || now0(), it.u + 1); return it; }
  function remove(state, ids, t) { const set = new Set(ids), gone = state.items.filter(x => set.has(x.id)); state.items = state.items.filter(x => !set.has(x.id)); gone.forEach(x => { state.gone[x.id] = t || now0(); }); return gone; }
  // The user put a thing into another aisle: it stays there, on every list
  function move(state, it, to, t) { state.learn[keyOf(it.n)] = [to, t || now0()]; }
  // Done shopping: what is in the cart goes, and is remembered (for suggestions, and as a trip)
  function finish(state, listId, t) {
    t = t || now0();
    const cart = state.items.filter(it => it.l === listId && it.k);
    if (!cart.length) return null;
    cart.forEach(it => { const k = keyOf(it.n), h = state.hist[k]; state.hist[k] = [it.n, (h ? h[1] : 0) + 1, t]; });
    const trip = { id: K.uid(), u: t, l: listId, t, n: cart.map(label).slice(0, 80), s: +cart.reduce((s, it) => s + cost(it), 0).toFixed(2) };
    state.trips.push(trip);
    remove(state, cart.map(it => it.id), t);
    return { trip, items: cart };
  }
  // What to offer while typing: bought before (most often first), then known groceries (the everyday ones first)
  const COMMON = new Set('milk eggs bread butter cheese yogurt cream potatoes onions garlic tomatoes carrots lettuce cucumber peppers bananas apples oranges lemons limes avocados grapes strawberries blueberries spinach broccoli mushrooms celery zucchini chicken beef pork bacon ham salmon tuna rice pasta flour sugar salt pepper oil olive oil coffee tea juice water beer wine cereal oats honey jam peanut butter ketchup mustard mayonnaise beans chickpeas lentils tortillas bagels toilet paper paper towels dish soap detergent toothpaste shampoo soap chips crackers cookies chocolate ice cream frozen peas pizza'.split(' ').map(w => w));
  function suggest(state, listId, text, max) {
    max = max || 8;
    const on = new Set(state.items.filter(it => it.l === listId && !it.k).map(it => keyOf(it.n))), w = norm(text), out = [], seen = new Set();
    const hit = s => { const n = norm(s); return !w || n.startsWith(w) || n.includes(' ' + w); };
    const put = (name, from) => { const k = keyOf(name); if (seen.has(k) || on.has(k) || out.length >= max || k === keyOf(text)) return; seen.add(k); out.push({ name, from }); };
    Object.keys(state.hist).map(k => state.hist[k]).sort((a, b) => b[1] - a[1] || b[2] - a[2]).forEach(h => { if (hit(h[0])) put(h[0], 'hist'); });
    if (w.length >= 2 && KP) Object.keys(KP.DICT).filter(d => !/\d/.test(d) && hit(d)).sort((a, b) => (COMMON.has(a) ? 0 : 1) - (COMMON.has(b) ? 0 : 1) || (norm(a).startsWith(w) ? 0 : 1) - (norm(b).startsWith(w) ? 0 : 1) || a.length - b.length).forEach(d => put(d, 'known'));
    return out;
  }

  // A note → things to buy: the open boxes of a checklist, a recipe's ingredients, or its lines
  const COOK = /^(?:cups?|c|tbsps?|tablespoons?|tsps?|teaspoons?|pinch(?:es)?|dash(?:es)?|cloves?|sprigs?|handfuls?|sticks?|slices?|stalks?|fl\.? ?oz|ml|pints?|quarts?|drops?|splash)$/i;
  function fromNote(text) {
    const lines = String(text || '').replace(/\r/g, '').split('\n');
    let from = 0, to = lines.length;
    const h = lines.findIndex(l => /^\s*(?:#+\s*|\*\*)?ingredients?\b/i.test(l));
    if (h >= 0) { from = h + 1; const e = lines.findIndex((l, i) => i > h && /^\s*(?:#+\s*|\*\*)?(?:method|directions|instructions|steps|preparation|how to)\b/i.test(l)); to = e > 0 ? e : lines.length; }
    const part = lines.slice(from, to), boxes = part.filter(l => /^\s*[-*+]\s+\[[ ]\]/.test(l)), bullets = part.filter(l => /^\s*(?:[-*+•]|\d+[.)])\s+(?!\[[xX]\])/.test(l));
    const pick = h >= 0 ? part.filter(l => l.trim() && !/^\s*#/.test(l) && !/:\s*$/.test(l)) : boxes.length ? boxes : bullets;
    return pick.map(l => ingredient(l)).filter(Boolean);
  }
  // "2 cups flour, sifted" → { n: 'flour', m: '2 cups' }; "400 g tomatoes" → { n: 'tomatoes', q: 400, un: 'g' }
  function ingredient(line) {
    let s = String(line).replace(/^\s*(?:[-*+•]|\d+[.)])\s+/, '').replace(/^\[[ xX]\]\s*/, '').replace(/\*\*|__/g, '').trim();
    if (!s || s.length > 90 || /\bto taste\b|^optional\b|^for (?:the|serving)\b/i.test(s) && !/\d/.test(s)) return null;
    s = s.replace(/\s*\([^)]*\)/g, '').replace(/,.*$/, '').replace(/\s+(?:finely|roughly|thinly)?\s*(?:chopped|diced|sliced|minced|grated|peeled|softened|melted|beaten)$/i, '').trim();
    const m = new RegExp('^((?:' + NUM + ')(?:\\s*[-–]\\s*' + NUM + ')?)\\s*([A-Za-z.]+)\\s+(?:of\\s+)?(.+)$').exec(s);
    if (m && COOK.test(m[4].replace(/\.$/, ''))) return { n: m[5].trim(), q: null, un: null, m: m[1] + ' ' + m[4] };
    const p = parse(s);
    return p && p.n.length > 1 ? p : null;
  }
  // The list as text: for a note (a checklist) or to share
  function toText(state, listId, box) {
    const v = view(state, listId), out = [];
    const row = (it, k) => (box ? '- [' + (k ? 'x' : ' ') + '] ' : '- ') + label(it) + (it.q != null && !it.un ? ' x' + fmtQty(it.q) : '') + (it.m ? ' (' + it.m + ')' : '');
    v.groups.forEach(g => g[1].forEach(it => out.push(row(it, 0))));
    v.cart.forEach(it => out.push(row(it, 1)));
    return out.join('\n');
  }

  // =========================================================================
  // Compare prices: "3 × 150 g" for 2.49 against "500 g" for 3.99
  // =========================================================================
  const AMOUNT = { mg: ['w', 0.001], g: ['w', 1], gram: ['w', 1], grams: ['w', 1], kg: ['w', 1000], kilo: ['w', 1000], kilos: ['w', 1000], oz: ['w', 28.3495, 1], ounce: ['w', 28.3495, 1], ounces: ['w', 28.3495, 1], lb: ['w', 453.592, 1], lbs: ['w', 453.592, 1], pound: ['w', 453.592, 1], pounds: ['w', 453.592, 1],
    ml: ['v', 1], cl: ['v', 10], dl: ['v', 100], l: ['v', 1000], liter: ['v', 1000], liters: ['v', 1000], litre: ['v', 1000], litres: ['v', 1000], floz: ['v', 29.5735, 1], 'fl oz': ['v', 29.5735, 1], pt: ['v', 473.176, 1], pint: ['v', 473.176, 1], qt: ['v', 946.353, 1], quart: ['v', 946.353, 1], gal: ['v', 3785.41, 1], gallon: ['v', 3785.41, 1],
    each: ['n', 1], ea: ['n', 1], pc: ['n', 1], pcs: ['n', 1], piece: ['n', 1], pieces: ['n', 1], ct: ['n', 1], count: ['n', 1], pack: ['n', 1], rolls: ['n', 1], roll: ['n', 1], eggs: ['n', 1], dozen: ['n', 12], dz: ['n', 12], '': ['n', 1] };
  // → { f: 'w' | 'v' | 'n', base: grams | ml | pieces, us: imperial units were used } | null
  function amount(text) {
    const s = String(text || '').toLowerCase().replace(/,(?=\d)/g, '.').replace(/\s+/g, ' ').trim();
    const m = /^(?:(\d+(?:\.\d+)?) ?[x×*] ?)?(\d+(?:\.\d+)?|\.\d+)? ?(fl ?oz|[a-z]+)?\.?$/.exec(s);
    if (!m || (!m[2] && !m[3])) return null;
    const u = AMOUNT[(m[3] || '').replace(/^fl ?oz$/, 'floz')];
    if (!u) return null;
    const base = (m[1] ? +m[1] : 1) * (m[2] ? +m[2] : 1) * u[1];
    return base > 0 && isFinite(base) ? { f: u[0], base, us: !!u[2] } : null;
  }
  const PER = { w: [['kg', 1000], ['lb', 453.592]], v: [['l', 1000], ['fl oz', 29.5735]], n: [['each', 1]] };
  // offers: [{ p: price, a: amount text }] → { rows: [{ per, unit } | null], best (-1: several are the cheapest), ties, pct, diff, unit } | { error }
  function compare(offers) {
    const got = offers.map(o => { const a = amount(o.a), p = +String(o.p).replace(/[^\d.,]/g, '').replace(',', '.'); return a && p > 0 ? Object.assign({ p }, a) : null; });
    const ok = got.filter(Boolean);
    if (ok.length < 2) return { rows: got.map(() => null), error: 'two' };
    if (new Set(ok.map(x => x.f)).size > 1) return { rows: got.map(() => null), error: 'kinds' };
    const f = ok[0].f, us = ok.some(x => x.us) && !ok.some(x => !x.us && f !== 'n'), [unit, size] = PER[f][us ? 1 : 0];
    const rows = got.map(x => (x ? { per: x.p / x.base * size, unit } : null));
    let best = -1, worse = -1;
    rows.forEach((r, i) => { if (r && (best < 0 || r.per < rows[best].per)) best = i; });
    rows.forEach((r, i) => { if (r && i !== best && (worse < 0 || r.per < rows[worse].per)) worse = i; });
    const b = rows[best].per, w = rows[worse].per;
    const ties = rows.map((r, i) => (r && r.per - b <= b * 1e-6 ? i : -1)).filter(i => i >= 0), same = ties.length > 1;      // 3 × 100 g for 1.99 and 900 g for 5.97 differ only in the last bit
    return { rows, best: same ? -1 : best, worse, ties, unit, diff: same ? 0 : w - b, pct: same ? 0 : Math.round((w - b) / w * 100) };
  }

  // =========================================================================
  // What is kept, the same on all devices
  // =========================================================================
  const str = (v, n) => String(v == null ? '' : v).slice(0, n);
  function clean(raw) {
    const lists = (Array.isArray(raw.lists) ? raw.lists : []).filter(l => l && l.id).map(l => {
      const x = { id: str(l.id, 20), u: +l.u || 0, o: +l.o || 0, name: str(l.name || 'List', 40) || 'List' };
      if (Array.isArray(l.ao)) { const ao = l.ao.filter((a, i) => AISLES.includes(a) && l.ao.indexOf(a) === i); x.ao = ao.concat(AISLES.filter(a => !ao.includes(a))); }
      return x;
    });
    if (!lists.length) lists.push({ id: 'main', u: 0, o: 0, name: 'Groceries' });
    const on = new Set(lists.map(l => l.id));
    const items = (Array.isArray(raw.items) ? raw.items : []).filter(it => it && it.id && on.has(it.l) && it.n).map(it => {
      const x = { id: str(it.id, 20), u: +it.u || 0, o: +it.o || 0, l: it.l, n: str(it.n, 60) };
      if (+it.q > 0 && isFinite(+it.q)) x.q = +(+it.q).toFixed(3);
      if (x.q != null && it.un && (UNITS[it.un] || PIECES.includes(it.un))) x.un = String(it.un);
      if (+it.k > 0) x.k = Math.floor(+it.k);
      if (it.p != null && isFinite(+it.p) && +it.p >= 0) x.p = +(+it.p).toFixed(2);
      if (it.m) x.m = str(it.m, 80);
      return x;
    });
    const learn = {}, hist = {};
    Object.keys(raw.learn || {}).forEach(k => { const v = raw.learn[k]; if (Array.isArray(v) && AISLES.includes(v[0])) learn[k] = [v[0], +v[1] || 0]; });
    Object.keys(raw.hist || {}).forEach(k => { const v = raw.hist[k]; if (Array.isArray(v) && v[0] && +v[1] > 0) hist[k] = [str(v[0], 60), Math.floor(+v[1]), +v[2] || 0]; });
    const keep = Object.keys(hist).sort((a, b) => hist[b][1] - hist[a][1] || hist[b][2] - hist[a][2] || (a < b ? -1 : 1)).slice(0, 400), h2 = {};
    keep.forEach(k => { h2[k] = hist[k]; });
    const trips = (Array.isArray(raw.trips) ? raw.trips : []).filter(t => t && t.id && Array.isArray(t.n)).map(t => ({ id: str(t.id, 20), u: +t.u || 0, l: str(t.l, 20), t: +t.t || 0, n: t.n.slice(0, 80).map(x => str(x, 80)), s: +t.s || 0 })).sort((a, b) => b.t - a.t || (a.id < b.id ? -1 : 1)).slice(0, 30);
    const gone = {};
    Object.keys(raw.gone || {}).forEach(k => { if (+raw.gone[k] > 0) gone[k] = +raw.gone[k]; });
    return { lists, items, learn, hist: h2, trips, gone };
  }
  // the newer wins, one by one; the same whichever device is a
  function merge(a, b) {
    const L = K.mergeRows(a.lists, b.lists, a.gone, b.gone), I = K.mergeRows(a.items, b.items, a.gone, b.gone), T = K.mergeRows(a.trips, b.trips, a.gone, b.gone);
    const learn = Object.assign({}, a.learn), hist = Object.assign({}, a.hist), gone = {};
    Object.keys(b.learn).forEach(k => { const x = learn[k], y = b.learn[k]; if (!x || y[1] > x[1] || (y[1] === x[1] && y[0] > x[0])) learn[k] = y; });
    Object.keys(b.hist).forEach(k => { const x = hist[k], y = b.hist[k]; if (!x || y[1] > x[1] || (y[1] === x[1] && (y[2] > x[2] || (y[2] === x[2] && y[0] > x[0])))) hist[k] = y; });
    [L.gone, I.gone, T.gone].forEach(g => Object.keys(g).forEach(id => { gone[id] = Math.max(gone[id] || 0, g[id]); }));
    return { lists: L.rows, items: I.rows, learn, hist, trips: T.rows, gone };
  }

  const Model = { AISLES, use, parse, split, fmtQty, amt, label, cost, each, step, sum, keyOf, aisle, view, add, check, remove, move, finish, suggest, fromNote, ingredient, toText, amount, compare, clean, merge };
  if (NODE) { module.exports = Model; return; }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('groceries.css');
  const ID = 'groceries';
  const pack = () => (KP ? Promise.resolve(KP) : Cade.part('kitchen-pack', '__cadeKitchen').then(p => { use(p); return p; }, () => null));
  const data = () => K.data(ID, { clean, merge });
  // For Cook Mode: put things on the open list (or the first)
  window.__cadeGroceries = Object.assign({}, Model, {
    data, pack,
    addTo(texts) { return pack().then(() => { const D = data(), P = K.prefs(ID, { list: 'main' }), l = D.state.lists.find(x => x.id === P.list) || D.state.lists[0], r = add(D.state, l.id, texts); D.save(); const f = K.frame(ID); if (f && f.redraw) f.redraw(); return Object.assign({ list: l.name }, r); }); }
  });
  const REGION = { US: 'USD', CA: 'CAD', GB: 'GBP', AU: 'AUD', NZ: 'NZD', JP: 'JPY', CN: 'CNY', IN: 'INR', CH: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', CZ: 'CZK', HU: 'HUF', MX: 'MXN', BR: 'BRL', ZA: 'ZAR', KR: 'KRW', SG: 'SGD', HK: 'HKD', IL: 'ILS', TR: 'TRY', IE: 'EUR', DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', BE: 'EUR', AT: 'EUR', PT: 'EUR', FI: 'EUR', GR: 'EUR', SK: 'EUR', SI: 'EUR', LU: 'EUR', EE: 'EUR', LV: 'EUR', LT: 'EUR', HR: 'EUR', MT: 'EUR', CY: 'EUR' };
  const lang = (navigator.languages && navigator.languages[0]) || navigator.language || 'en-US';
  let money = v => K.num(v, 2);
  // a price per piece can be far below a cent: more digits then ("by" is the price that decides how many)
  const digits = by => (by < 0.1 ? 4 : by < 1 ? 3 : 0);
  let fine = (v, by) => K.num(v, Math.max(2, digits(by)));
  try { const c = REGION[(lang.split('-')[1] || '').toUpperCase()]; if (c) { const f = new Intl.NumberFormat(lang, { style: 'currency', currency: c }), d = f.resolvedOptions().maximumFractionDigits; money = v => f.format(v); fine = (v, by) => new Intl.NumberFormat(lang, { style: 'currency', currency: c, minimumFractionDigits: d, maximumFractionDigits: Math.max(d, digits(by)) }).format(v); } } catch (e) {}
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  function open() {
    const F = K.panel({
      id: ID, title: '🛒 Grocery List', size: [420, 680], cls: 'gr',
      head: [{ id: 'compare', icon: 'scale', title: 'Compare prices', run: () => comparePrices() }],
      more: () => [
        { label: 'Add from the note', icon: 'download', run: fromTheNote },
        { label: 'Put into the note', icon: 'file', off: !mine().length, run: intoNote },
        { label: 'Share as text', icon: 'share', off: !mine().length, run: () => K.share({ title: list().name, text: list().name + '\n' + toText(D.state, list().id, false) }) },
        '-',
        { label: 'Aisle order', icon: 'sort', run: aisleOrder },
        { label: 'Past trips', icon: 'clock', off: !D.state.trips.some(t => t.l === list().id), run: trips },
        '-',
        { label: 'Lists', icon: 'list', run: lists },
        { label: 'Rename list', icon: 'edit', run: () => nameList(list()) },
        { label: 'Clear this list', icon: 'restart', off: !mine().length, run: () => drop(mine().map(x => x.id), 'List cleared') },
        { label: 'Delete list', icon: 'trash', danger: true, off: D.state.lists.length < 2, run: delList }],
      help: `<p>Type what you need at the bottom: <b>2 kg potatoes</b>, <b>milk x2</b>, several with commas. Enter adds and stays.</p>
        <p>Tap a row when it is in the cart. <b>Done shopping</b> clears the cart and remembers it for the suggestions.</p>
        <p>The button at the right of a row changes the amount, the note, the price and the aisle. A thing moved to another aisle stays there.</p>
        <p>Each list (store) has its own aisle order: ⋯ → Aisle order.</p>
        <p><kbd>/</kbd> type &nbsp; <kbd>↑</kbd> <kbd>↓</kbd> rows &nbsp; <kbd>Z</kbd> undo</p>`,
      helpTitle: 'How it works',
      keys, layout: () => {},
      close: () => { if (D) D.flush(); }
    });
    if (!F) return;
    const P = K.prefs(ID, { list: 'main', awake: 0, offers: null });
    const D = F.follow(data(), () => draw());
    const past = [];                                        // what Undo takes back: [{ say, run }]
    let sugs = [], hotId = '';
    const list = () => D.state.lists.find(x => x.id === P.list) || D.state.lists[0];
    const mine = () => D.state.items.filter(it => it.l === list().id);
    const now = () => Date.now();

    F.root.innerHTML += `
      <div class="gr-top">
        <button class="gr-name" data-act="lists" aria-label="Lists"><b class="ck-cut"></b>${K.icon('down')}</button>
        <span class="gr-left"></span>
        <button class="ck-chip gr-awake" data-act="awake" aria-pressed="false">${K.icon('sun')}<span>Screen on</span></button>
      </div>
      <div class="ck-scroll gr-scroll"><div class="gr-list"></div></div>
      <div class="gr-sum" hidden></div>
      <div class="ck-chips line gr-sugs" role="list" aria-label="Suggestions"></div>
      <form class="gr-add" autocomplete="off"><input class="ck-in" enterkeyhint="done" autocapitalize="none" placeholder="Add: 2 kg potatoes, milk x2" aria-label="Add to the list"><button class="ck-b go sq" type="submit" aria-label="Add">${K.icon('plus')}</button></form>`;
    const field = F.q('.gr-add input'), box = F.q('.gr-list'), sc = F.q('.gr-scroll');

    // ---- drawing: rows glide to their new places
    function draw(focusId) {
      const L = list(), had = document.activeElement && box.contains(document.activeElement) && document.activeElement.closest('[data-id]');
      if (!focusId && had) focusId = had.dataset.id;
      if (L.id !== P.list) P.set('list', L.id);
      const before = new Map(F.qa('[data-id]').map(n => [n.dataset.id, n.getBoundingClientRect().top]));
      const v = view(D.state, L.id), row = it => {
        const sub = [it.m, it.p != null ? money(it.p) + (each(it) && it.q > 1 ? ' each' : '') : ''].filter(Boolean).map(K.esc).join(' · ');
        return `<div class="gr-row${it.k ? ' in' : ''}${it.id === hotId ? ' hot' : ''}" data-id="${K.esc(it.id)}">
          <button class="gr-tap" data-act="tick" aria-pressed="${!!it.k}" aria-label="${K.esc(cap(it.n))}${it.k ? ', in the cart' : ''}"><i class="gr-box">${K.icon('check')}</i><span class="main"><span class="gr-n">${K.esc(cap(it.n))}</span>${sub ? `<span class="sub ck-cut">${sub}</span>` : ''}</span></button>
          <button class="gr-q${it.q == null ? ' none' : ''}" data-act="edit" aria-label="Change ${K.esc(it.n)}">${it.q == null ? K.icon('sliders') : K.esc(it.un ? fmtQty(it.q, it.un) : '×' + fmtQty(it.q))}</button></div>`;
      };
      let html = v.groups.map(g => `<section><h3 class="ck-k">${K.esc(g[0])}<span>${g[1].length}</span></h3>${g[1].map(row).join('')}</section>`).join('');
      if (!v.left && v.cart.length) html += `<div class="gr-all">${K.icon('cart')}<b>All in the cart</b><button class="ck-b go" data-act="done">${K.icon('check')}Done shopping</button></div>`;
      if (v.cart.length) html += `<section class="gr-cart"><h3 class="ck-k">In the cart<span>${v.cart.length}</span>${v.left ? `<button class="ck-b soft sm" data-act="done">Done shopping</button>` : ''}</h3>${v.cart.map(row).join('')}</section>`;
      if (!mine().length) html = `<div class="ck-empty">${K.icon('cart')}<b>Nothing to buy yet</b><button class="ck-b" data-act="note">${K.icon('download')}Add from the note</button></div>`;
      box.innerHTML = html;
      F.q('.gr-name b').textContent = L.name;
      F.q('.gr-left').textContent = v.left ? v.left + ' to get' : '';
      const s = F.q('.gr-sum');
      s.hidden = !v.priced;
      if (v.priced) s.innerHTML = `<span class="ck-k">Total</span><b>${money(v.total)}</b><span class="ck-k">In the cart</span><b>${money(v.inCart)}</b>`;
      F.q('.gr-awake').setAttribute('aria-pressed', !!P.awake);
      // FLIP: from where each row was to where it is
      if (!K.still()) F.qa('[data-id]').forEach(n => { const t = before.get(n.dataset.id); if (t == null) return; const d = t - n.getBoundingClientRect().top; if (Math.abs(d) < 2) return; n.style.transition = 'none'; n.style.transform = `translateY(${d}px)`; requestAnimationFrame(() => { n.style.transition = ''; n.style.transform = ''; }); });
      if (focusId) { const n = F.q(`[data-id="${CSS.escape(focusId)}"] .gr-tap`); if (n) n.focus({ preventScroll: true }); }
      hotId = '';
    }
    F.redraw = () => draw();
    // ---- what the user does
    function tick(id) {
      const it = D.state.items.find(x => x.id === id); if (!it) return;
      const on = !it.k;
      check(D.state, id, on, now()); D.save(); F.buzz(8); draw(F.touch ? null : id); F.coach.done();
      if (on) { F.play('tap'); undoable(cap(it.n) + ' in the cart', () => { check(D.state, id, false, now()); D.save(); draw(); }); }
      else F.say(cap(it.n) + ' back on the list');
      if (on && !view(D.state, list().id).left) F.later(() => { const b = F.q('.gr-all .ck-b'); if (b) b.scrollIntoView({ block: 'nearest', behavior: K.still() ? 'auto' : 'smooth' }); }, 260);
    }
    function undoable(say, run) { past.push({ say, run }); if (past.length > 30) past.shift(); F.snack(say, 'Undo', () => { const i = past.findIndex(x => x.run === run); if (i >= 0) past.splice(i, 1); run(); }); }
    function undo() { const x = past.pop(); if (!x) return; x.run(); F.flash('Undone', 700); }
    function addText(text) {
      const parts = split(text); if (!parts.length) return false;
      const r = add(D.state, list().id, parts, now()), ids = r.added.concat(r.merged);
      if (!ids.length) return false;
      D.save(); hotId = ids[ids.length - 1]; draw();
      const n = F.q(`[data-id="${CSS.escape(hotId)}"]`); if (n) n.scrollIntoView({ block: 'nearest' });
      F.say(r.added.length + r.merged.length > 1 ? K.plural(ids.length, 'thing') + ' added' : 'Added');
      past.push({ say: 'Added', run: () => { remove(D.state, r.added, now()); D.save(); draw(); } });
      F.coach('Tap a row when it is in the cart', 'tick');
      return true;
    }
    function drop(ids, say) {
      const gone = remove(D.state, ids, now()); if (!gone.length) return;
      D.save(); draw();
      undoable(say, () => { gone.forEach(x => { delete D.state.gone[x.id]; x.u = now(); D.state.items.push(x); }); D.state.items.sort((a, b) => a.o - b.o); D.save(); draw(); });
    }
    function done() {
      const r = finish(D.state, list().id, now()); if (!r) return;
      D.save(); draw(); F.buzz(14); F.play('win');
      if (!view(D.state, list().id).left) F.confetti();
      undoable(K.plural(r.items.length, 'thing') + ' bought', () => {
        D.state.trips = D.state.trips.filter(t => t.id !== r.trip.id); D.state.gone[r.trip.id] = now();
        r.items.forEach(x => { delete D.state.gone[x.id]; x.u = now(); D.state.items.push(x); const k = keyOf(x.n), h = D.state.hist[k]; if (h) { if (h[1] > 1) h[1]--; else delete D.state.hist[k]; } });
        D.state.items.sort((a, b) => a.o - b.o); D.save(); draw();
      });
    }
    F.acts({
      tick: b => tick(b.closest('[data-id]').dataset.id),
      edit: b => edit(b.closest('[data-id]').dataset.id),
      done, lists, note: fromTheNote,
      awake() { P.set('awake', P.awake ? 0 : 1); F.awake(!!P.awake); draw(); F.flash(P.awake ? 'The screen stays on' : 'The screen may sleep', 900); }
    });

    // ---- the field and its suggestions
    function suggestions() {
      const t = field.value, parts = t.split(/\n|;|,(?!\d)/), last = parts[parts.length - 1], p = parse(last.trim()) || { n: last.trim() };
      sugs = document.activeElement === field || t ? suggest(D.state, list().id, last.trim() ? p.n : '', 10) : [];
      F.q('.gr-sugs').innerHTML = sugs.map((s, i) => `<button type="button" class="ck-chip${s.from === 'hist' ? ' on' : ''}" data-s="${i}">${s.from === 'hist' ? K.icon('restart') : ''}${K.esc(cap(s.name))}</button>`).join('');
      F.root.classList.toggle('gr-has-sugs', !!sugs.length);
    }
    F.on(F.q('.gr-sugs'), 'pointerdown', e => { if (e.target.closest('[data-s]')) e.preventDefault(); });   // the keyboard stays up
    F.on(F.q('.gr-sugs'), 'click', e => {
      const b = e.target.closest('[data-s]'); if (!b) return;
      const s = sugs[+b.dataset.s], parts = field.value.split(/(\n|;|,(?!\d))/), last = (parts.pop() || '').trim(), p = parse(last);
      const amount = p && p.q != null && last.endsWith(p.n) ? last.slice(0, last.length - p.n.length) : '';   // "2 kg pot" → "2 kg potatoes"
      if (addText(parts.join('') + amount + s.name)) { field.value = ''; F.buzz(6); }
      suggestions();
    });
    F.on(F.q('.gr-add'), 'submit', e => { e.preventDefault(); if (addText(field.value)) field.value = ''; else if (!field.value.trim()) field.blur(); suggestions(); });
    F.on(field, 'input focus', suggestions);
    F.on(field, 'blur', () => F.later(() => { if (document.activeElement !== field) { sugs = []; F.q('.gr-sugs').innerHTML = ''; F.root.classList.remove('gr-has-sugs'); } }, 150));
    F.on(field, 'paste', e => { const t = (e.clipboardData || window.clipboardData).getData('text'); if (t && /\n/.test(t.trim())) { e.preventDefault(); if (addText(t)) field.value = ''; suggestions(); } });

    // ---- one thing: amount, note, price, aisle
    function edit(id) {
      const it = D.state.items.find(x => x.id === id); if (!it) return;
      const here = aisle(D.state, it);
      let q = it.q == null ? null : it.q, un = it.un || null, to = here, gone = false;
      const sh = F.sheet({ title: cap(it.n), cls: 'gr-sheet', html: `
        <div class="gr-amt"><button class="ck-b sq" data-d="-1" aria-label="Less">${K.icon('minus')}</button><input class="ck-in" data-f="q" inputmode="text" aria-label="Amount" placeholder="Amount"><button class="ck-b sq" data-d="1" aria-label="More">${K.icon('plus')}</button></div>
        <div class="ck-fields"><label class="ck-field"><span class="ck-k">Name</span><input class="ck-in" data-f="n" maxlength="60" value="${K.esc(it.n)}"></label><label class="ck-field gr-price"><span class="ck-k">${each(it) || it.q == null ? 'Price each' : 'Price'}</span><input class="ck-in" data-f="p" inputmode="decimal" placeholder="0.00" value="${it.p == null ? '' : it.p}"></label></div>
        <label class="ck-field"><span class="ck-k">Note</span><input class="ck-in" data-f="m" maxlength="80" placeholder="Brand, size, ripe ones…" value="${K.esc(it.m || '')}"></label>
        <div class="ck-field"><span class="ck-k">Aisle</span><div class="ck-chips gr-aisles">${AISLES.map(a => `<button type="button" class="ck-chip" data-a="${K.esc(a)}" aria-pressed="${a === here}">${K.esc(a)}</button>`).join('')}</div></div>`,
      buttons: [{ label: 'Remove', icon: 'trash', no: true, run: () => { gone = true; } }, { label: 'Done', go: true }],
      closed() {
        if (gone) { drop([id], cap(it.n) + ' removed'); return; }
        const cur = D.state.items.find(x => x.id === id), was = JSON.stringify(cur);      // the other phone may have changed the list meanwhile
        if (!cur) return;
        const n = sh.q('[data-f="n"]').value.trim(), p = sh.q('[data-f="p"]').value.trim().replace(/[^\d.,]/g, '').replace(',', '.'), a = amt(qf.value, cur.n);
        if (n) cur.n = n.slice(0, 60);
        if (a) { if (a.q == null) { delete cur.q; delete cur.un; } else { cur.q = a.q; if (a.un) cur.un = a.un; else delete cur.un; } }
        if (p && isFinite(+p) && +p >= 0) cur.p = +(+p).toFixed(2); else delete cur.p;
        const m = sh.q('[data-f="m"]').value.trim(); if (m) cur.m = m.slice(0, 80); else delete cur.m;
        if (to !== here) { move(D.state, cur, to, now()); F.flash('Now in ' + to, 900); }
        if (JSON.stringify(cur) !== was || to !== here) { cur.u = Math.max(now(), cur.u + 1); D.save(); hotId = cur.id; draw(); }
      } });
      const qf = sh.q('[data-f="q"]'), show = () => { qf.value = q == null ? '' : un ? fmtQty(q, un) : fmtQty(q); };
      show();
      sh.qa('[data-d]').forEach(b => b.addEventListener('click', () => { const a = amt(qf.value, it.n); if (a) { q = a.q; un = a.un; } q = step(q, un, +b.dataset.d); if (q == null) un = null; show(); F.buzz(5); }));
      sh.q('.gr-aisles').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; to = b.dataset.a; sh.qa('[data-a]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
    }

    // ---- lists (stores)
    function lists() {
      const s = D.state, sh = F.sheet({ title: 'Lists', html: `<div class="ck-list">${s.lists.map(l => { const n = s.items.filter(it => it.l === l.id && !it.k).length; return `<button class="ck-row" data-l="${K.esc(l.id)}"${l.id === list().id ? ' aria-current="true"' : ''}><span class="main"><b class="ck-cut">${K.esc(l.name)}</b><span class="sub">${n ? n + ' to get' : 'nothing to get'}</span></span>${l.id === list().id ? K.icon('check') : ''}</button>`; }).join('')}</div>`,
        buttons: [{ label: 'New list', icon: 'plus', run: () => { F.later(() => nameList(null), 0); } }] });
      sh.body.addEventListener('click', e => { const b = e.target.closest('[data-l]'); if (!b) return; P.set('list', b.dataset.l); past.length = 0; sh.close(); draw(); F.say(list().name); });
    }
    function nameList(l) {
      const sh = F.sheet({ title: l ? 'Rename list' : 'New list', html: `<label class="ck-field"><span class="ck-k">Name</span><input class="ck-in" maxlength="40" placeholder="Farmers market, Costco…" value="${l ? K.esc(l.name) : ''}"></label>`,
        buttons: [{ label: 'Cancel' }, { label: l ? 'Save' : 'Create', go: true, run() {
          const n = sh.q('input').value.trim(); if (!n) { sh.q('input').focus(); return false; }
          const l2 = l && D.state.lists.find(x => x.id === l.id);
          if (l) { if (!l2) return; l2.name = n; l2.u = Math.max(now(), l2.u + 1); } else { const x = { id: K.uid(), u: now(), o: D.state.lists.reduce((m, y) => Math.max(m, y.o), 0) + 1, name: n }; const cur = list(); if (cur.ao) x.ao = cur.ao.slice(); D.state.lists.push(x); P.set('list', x.id); }
          D.save(); draw();
        } }] });
      F.on(sh.q('input'), 'keydown', e => { if (e.key === 'Enter') { e.preventDefault(); sh.go.click(); } });
      sh.q('input').focus();
    }
    function delList() {
      const l = list(), n = mine().length;
      F.confirm({ title: 'Delete ' + l.name + '?', text: n ? K.plural(n, 'thing') + ' on it go with it.' : '', ok: 'Delete', no: true }).then(y => {
        if (!y) return; const t = now();
        remove(D.state, D.state.items.filter(x => x.l === l.id).map(x => x.id), t); D.state.lists = D.state.lists.filter(x => x.id !== l.id); if (!D.state.lists.length) D.state.lists = clean({}).lists; D.state.gone[l.id] = t; D.save(); P.set('list', D.state.lists[0].id); draw();
      });
    }

    // ---- the aisles, in the order of this store: drag the grips
    function aisleOrder() {
      const l = list(), ao = (l.ao || AISLES).slice(), counts = {};
      mine().forEach(it => { if (!it.k) { const a = aisle(D.state, it); counts[a] = (counts[a] || 0) + 1; } });
      const sh = F.sheet({ title: 'Aisle order · ' + l.name, cls: 'gr-order', html: '<div class="ck-list gr-ao"></div>', buttons: [{ label: 'As it was', run: () => { ao.splice(0, ao.length, ...AISLES); paint(); return false; } }, { label: 'Done', go: true }],
        closed() { const l2 = D.state.lists.find(x => x.id === l.id); if (l2 && !K.same(ao, l2.ao || AISLES)) { l2.ao = ao.slice(); l2.u = Math.max(now(), l2.u + 1); D.save(); draw(); } } });
      const box2 = sh.q('.gr-ao');
      const paint = () => { box2.innerHTML = ao.map((a, i) => `<div class="ck-row" data-i="${i}"><span class="gr-grip ck-hold" aria-hidden="true">${K.icon('grip')}</span><span class="main">${K.esc(a)}</span><span class="sub">${counts[a] || ''}</span><button class="ck-b bare sq" data-up="${i}" aria-label="Move ${K.esc(a)} up"${i ? '' : ' disabled'}>${K.icon('up')}</button></div>`).join(''); };
      paint();
      box2.addEventListener('click', e => { const b = e.target.closest('[data-up]'); if (!b) return; const i = +b.dataset.up; [ao[i - 1], ao[i]] = [ao[i], ao[i - 1]]; paint(); const n = box2.querySelector(`[data-up="${i - 1}"]`); if (n && !n.disabled) n.focus(); });
      let drag = null;
      F.off(K.drag(box2, {
        down(p, e) { const g = e.target.closest('.gr-grip'); if (!g) return false; const r = g.closest('[data-i]'); drag = { i: +r.dataset.i, row: r, h: r.offsetHeight, top: r.offsetTop }; r.classList.add('gr-lift'); F.buzz(6); },
        move(p) { if (!drag) return; drag.row.style.transform = `translateY(${p.dy}px)`; const to = K.clamp(Math.round((drag.top + p.dy) / drag.h), 0, ao.length - 1); box2.querySelectorAll('[data-i]').forEach(n => { const i = +n.dataset.i; if (i === drag.i) return; const sh2 = i > drag.i && i <= to ? -drag.h : i < drag.i && i >= to ? drag.h : 0; n.style.transform = sh2 ? `translateY(${sh2}px)` : ''; }); drag.to = to; },
        up() { if (!drag) return; const d = drag; drag = null; if (d.to != null && d.to !== d.i) { const [a] = ao.splice(d.i, 1); ao.splice(d.to, 0, a); F.buzz(6); } paint(); },
        cancel() { drag = null; paint(); }
      }));
    }

    // ---- from and to the note
    function noteText() { const e = Cade.editor; if (!e) return ''; const s = e.state.selection.main; return s.empty ? e.state.doc.toString() : e.state.sliceDoc(s.from, s.to); }
    function fromTheNote() {
      pack().then(() => {
        const got = fromNote(noteText());
        if (!got.length) { F.flash('No list or ingredients in the note', 1600); return; }
        const on = got.map(() => true);
        const sh = F.sheet({ title: 'From the note', html: `<div class="ck-list gr-pick">${got.map((x, i) => `<button class="ck-row" data-i="${i}" aria-pressed="true"><i class="gr-box">${K.icon('check')}</i><span class="main"><span>${K.esc(cap(label(x)))}${x.q != null && !x.un ? ' ×' + fmtQty(x.q) : ''}</span>${x.m ? `<span class="sub">${K.esc(x.m)}</span>` : ''}</span></button>`).join('')}</div>`,
          buttons: [{ label: 'Cancel' }, { label: 'Add ' + got.length, go: true, run() { const n = got.filter((x, i) => on[i]); if (!n.length) return false; const r = add(D.state, list().id, n, now()); D.save(); draw(); F.flash(K.plural(r.added.length + r.merged.length, 'thing') + ' added', 1100); past.push({ say: 'Added', run: () => { remove(D.state, r.added, now()); D.save(); draw(); } }); } }] });
        sh.body.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; const i = +b.dataset.i; on[i] = !on[i]; b.setAttribute('aria-pressed', on[i]); const k = on.filter(Boolean).length; sh.go.querySelector('span').textContent = k ? 'Add ' + k : 'Add'; sh.go.disabled = !k; });
      });
    }
    function intoNote() {
      const e = Cade.editor; if (!e) return;
      const at = e.state.selection.main.to, text = (at && e.state.sliceDoc(at - 1, at) !== '\n' ? '\n' : '') + '## ' + list().name + '\n' + toText(D.state, list().id, true) + '\n';
      e.dispatch({ changes: { from: at, insert: text }, selection: { anchor: at + text.length } });
      K.toast(K.plural(mine().length, 'thing') + ' in the note', 'success');
    }
    function trips() {
      const t = D.state.trips.filter(x => x.l === list().id).sort((a, b) => b.t - a.t);
      const sh = F.sheet({ title: 'Past trips', html: `<div class="ck-list">${t.map((x, i) => `<button class="ck-row" data-t="${i}" title="Put on the list again"><span class="main"><b>${new Date(x.t).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</b><span class="sub ck-cut">${K.esc(x.n.join(', '))}</span></span><span class="gr-trip">${K.plural(x.n.length, 'thing')}${x.s ? '<br>' + money(x.s) : ''}</span>${K.icon('restart')}</button>`).join('')}</div>` });
      sh.body.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; sh.close(); addText(t[+b.dataset.t].n.join('\n')); F.flash('On the list again', 900); });
    }

    // ---- compare prices
    function comparePrices() {
      let offers = Array.isArray(P.offers) && P.offers.length >= 2 ? P.offers.map(o => ({ p: String(o.p || ''), a: String(o.a || '') })) : [{ p: '', a: '' }, { p: '', a: '' }];
      const sh = F.sheet({ title: 'Compare prices', cls: 'gr-cmp', html: '<div class="gr-offers"></div><button class="ck-b bare" data-x="add">' + K.icon('plus') + 'Another offer</button><div class="gr-verdict" aria-live="polite"></div>', buttons: [{ label: 'Clear', run: () => { offers = [{ p: '', a: '' }, { p: '', a: '' }]; paint(); return false; } }, { label: 'Done', go: true }], closed: () => P.set('offers', offers) });
      const box2 = sh.q('.gr-offers');
      const paint = () => {
        box2.innerHTML = offers.map((o, i) => `<div class="gr-offer" data-i="${i}"><b class="gr-tag">${'ABCDEF'[i]}</b><label class="ck-field"><span class="ck-k">Price</span><input class="ck-in" data-f="p" inputmode="decimal" placeholder="2.49" value="${K.esc(o.p)}"></label><label class="ck-field"><span class="ck-k">Amount</span><input class="ck-in" data-f="a" placeholder="3 × 150 g" value="${K.esc(o.a)}"></label><output class="gr-per"></output>${offers.length > 2 ? `<button class="ck-b bare sq" data-x="del" aria-label="Remove offer ${'ABCDEF'[i]}">${K.icon('x')}</button>` : ''}</div>`).join('');
        sh.q('[data-x="add"]').hidden = offers.length >= 6; judge();
      };
      const judge = () => {
        const r = compare(offers), v = sh.q('.gr-verdict'), per = r.unit === 'each' ? 'apiece' : 'per ' + r.unit; v.hidden = r.error === 'two';
        box2.querySelectorAll('.gr-offer').forEach((n, i) => { const x = r.rows[i]; n.classList.toggle('best', i === r.best); n.querySelector('.gr-per').innerHTML = x ? `<b>${fine(x.per, x.per)}</b>${x.unit === 'each' ? ' each' : ' / ' + x.unit}` : ''; });
        v.innerHTML = r.error === 'kinds' ? 'These can’t be compared: one is weighed, another counted or measured.' : r.error ? '' : r.best < 0 ? '<b>' + (r.ties.length < r.rows.filter(Boolean).length ? r.ties.map(i => 'ABCDEF'[i]).join(' and ') + ' are the cheapest</b>: the same' : (r.ties.length > 2 ? 'All' : 'Both') + ' cost the same</b>') + ' ' + per + '.'
          : `<b>${'ABCDEF'[r.best]} is cheaper</b> by ${fine(r.diff, r.rows[r.best].per)} ${per} (${r.pct ? r.pct + '%' : 'less than 1%'}).`;
      };
      paint();
      sh.body.addEventListener('input', e => { const n = e.target.closest('.gr-offer'); if (!n) return; offers[+n.dataset.i][e.target.dataset.f] = e.target.value; judge(); });
      sh.body.addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (!b) return; if (b.dataset.x === 'add') { offers.push({ p: '', a: '' }); paint(); box2.querySelector('.gr-offer:last-child input').focus(); } else { offers.splice(+b.closest('.gr-offer').dataset.i, 1); paint(); } });
    }

    function keys(k) {
      if (k === '/' || k === 'n' || k === 'a') { field.focus(); return true; }
      if (k === 'z' || k === 'undo') { undo(); return true; }
      if (k === 'ArrowDown' || k === 'ArrowUp') { const b = F.qa('.gr-tap'), i = b.indexOf(document.activeElement); const n = b[K.clamp(i < 0 ? 0 : i + (k === 'ArrowDown' ? 1 : -1), 0, b.length - 1)]; if (n) { n.focus(); n.scrollIntoView({ block: 'nearest' }); } return true; }
      if (k === 'e') { const r = document.activeElement && document.activeElement.closest('[data-id]'); if (r) { edit(r.dataset.id); return true; } }
      return false;
    }
    F.peek = () => ({ state: D.state, list: list().id, view: view(D.state, list().id), sugs, awake: !!P.awake, pack: !!KP });
    F.awake(!!P.awake);
    draw();
    pack().then(() => { if (F.open) draw(); });
  }

  Cade.registerWidget({
    name: 'Grocery List',
    description: 'Aisle by aisle, checked off with one thumb, shared with the other phone — with prices and a price comparer',
    icon: '🛒',
    tags: 'shopping,list,groceries,grocery,store,supermarket,aisle,cart,buy,food,checklist,prices,compare',
    open
  });
})();
