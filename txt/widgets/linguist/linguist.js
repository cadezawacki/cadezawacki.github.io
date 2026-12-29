/* Pocket Linguist — little paper folk do exactly what you say in their language. Tap word tiles: a noun makes that
 * thing wiggle, the last word (a verb) makes the folk do the whole sentence at once. Wrong sentences are acted out
 * just as faithfully: the hut gets carried to the pear. Ghosts show where things must end up.
 * Rules, scenes and solver need no page:  node txt/widgets/linguist/linguist.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // What there is. w: strength needed to lift (0: can't be lifted); long / step: makes a crossing in water
  // =========================================================================
  const KIND = {
    hut: { c: 'place', w: 1 }, well: { c: 'place', w: 2 }, tree: { c: 'place', w: 2, long: 1 }, pen: { c: 'place', w: 1 },
    river: { c: 'place', w: 0, wet: 1 }, dock: { c: 'place', w: 0 }, tower: { c: 'place', w: 0 }, cave: { c: 'place', w: 0 },
    kiln: { c: 'place', w: 3 }, shrine: { c: 'place', w: 0 }, cart: { c: 'place', w: 1 },
    pear: { c: 'thing', w: 1 }, stone: { c: 'thing', w: 2, step: 1 }, log: { c: 'thing', w: 1, long: 1 }, lamb: { c: 'thing', w: 1 },
    fish: { c: 'thing', w: 1 }, basket: { c: 'thing', w: 1 }, lamp: { c: 'thing', w: 1, light: 1 }, bell: { c: 'thing', w: 3 },
    jar: { c: 'thing', w: 1 }, key: { c: 'thing', w: 1 }
  };
  // The folk: one look each (shape and color both tell them apart). strong: how much they lift; proud: only works when asked politely
  const FOLK = {
    nib: { col: 'red', shape: 'round' }, pim: { col: 'blue', shape: 'tall' },
    elo: { col: 'yellow', shape: 'round' }, mina: { col: 'green', shape: 'tall' }, oni: { col: 'red', shape: 'small' },
    tash: { col: 'red', shape: 'tall' }, rek: { col: 'blue', shape: 'round' }, ki: { col: 'yellow', shape: 'small' },
    gorm: { col: 'purple', shape: 'big', strong: 2, proud: 1 }, oli: { col: 'green', shape: 'round' }, umi: { col: 'yellow', shape: 'small' },
    sif: { col: 'blue', shape: 'round' }, hu: { col: 'green', shape: 'tall' }, fen: { col: 'red', shape: 'small' }
  };
  const VERB = { go: ['where'], carry: ['what', 'where'], swap: ['a', 'b'], wake: ['who'] };
  const isFolk = m => !!FOLK[m];

  // =========================================================================
  // The peoples: their words, the order of what and where, the endings they use, their sound
  // =========================================================================
  const LANG = {
    tup: { name: 'Meadow', order: ['what', 'where'], voice: { pitch: 215, size: 1 },
      w: { hob: 'hut', wum: 'well', ti: 'tree', pir: 'pear', gub: 'stone', tok: 'log', lu: 'river', mee: 'lamb', kra: 'pen', nib: 'nib', pim: 'pim', pa: 'go', bo: 'carry' } },
    wen: { name: 'Shore', order: ['where', 'what'], voice: { pitch: 260, size: 1.08 },
      w: { lene: 'hut', wel: 'dock', ile: 'fish', nawo: 'basket', olo: 'log', nume: 'river', dela: 'stone', elo: 'elo', mina: 'mina', oni: 'oni', nei: 'go', wano: 'carry', '-si': 'not' } },
    ash: { name: 'Kilns', order: ['what', 'where'], mark: 1, voice: { pitch: 175, size: 0.92 },
      w: { rakh: 'kiln', kash: 'hut', kru: 'jar', shir: 'shrine', trok: 'stone', karo: 'cart', ruk: 'river', khel: 'log', tash: 'tash', rek: 'rek', ki: 'ki', ar: 'go', kosh: 'carry', shek: 'swap', '-ri': 'to', '-ka': 'not' } },
    hol: { name: 'Tower', order: ['what', 'where'], voice: { pitch: 150, size: 0.88 },
      w: { homo: 'tower', dong: 'bell', hum: 'hut', olu: 'pear', moro: 'stone', hula: 'well', nomo: 'river', gorm: 'gorm', oli: 'oli', umi: 'umi', ho: 'go', mobo: 'carry', huum: 'wake', mo: 'please', '-um': 'not' } },
    hush: { name: 'Quarry', order: ['where', 'what'], dark: 1, voice: { pitch: 240, size: 1.15, hush: 1 },
      w: { fes: 'lamp', sho: 'cave', hasi: 'basket', sefu: 'key', fu: 'stone', sih: 'river', hif: 'log', sif: 'sif', hu: 'hu', fen: 'fen', is: 'go', shif: 'carry', fasa: 'swap', '-sh': 'not' } }
  };
  const PART = { not: 1, to: 1, please: 1 };
  function lex(L) {                                              // token → { c: N|V|S|P, m }
    if (L._lx) return L._lx;
    const o = {}, rev = {};
    Object.keys(L.w).forEach(t => {
      const m = L.w[t], c = VERB[m] ? 'V' : m === 'please' ? 'P' : PART[m] ? 'S' : 'N';
      o[t] = { c, m }; rev[m] = t;
    });
    Object.defineProperty(L, '_lx', { value: o }); Object.defineProperty(L, '_rev', { value: rev });
    return o;
  }
  const wordFor = (L, m) => (lex(L), L._rev[m]);

  // =========================================================================
  // Parsing: tokens → { verb, subj, slots: { what, where, … }, please, used: [i], stray: [i] }. Never fails.
  // A noun said twice in a row means all of them; an ending (-si, -ka …) sticks to the noun before it.
  // =========================================================================
  function parse(L, toks) {
    const lx = lex(L), last = toks.length - 1;
    const verb = last >= 0 && lx[toks[last]] && lx[toks[last]].c === 'V' ? lx[toks[last]].m : null;
    const nps = [], out = { verb, subj: null, slots: {}, please: false, used: [], stray: [], nps };
    const body = verb ? last : toks.length;
    for (let i = 0; i < body; i++) {
      const e = lx[toks[i]], np = nps[nps.length - 1], next = np && np.end === i - 1;
      if (!e) { out.stray.push(i); continue; }
      if (e.c === 'N') {
        if (next && np.t === toks[i] && !np.many && !np.neg && !np.dest) { np.many = true; np.toks.push(i); np.end = i; }
        else nps.push({ t: toks[i], m: e.m, many: false, neg: false, dest: false, toks: [i], end: i });
      } else if (e.c === 'S') {
        if (!next) { out.stray.push(i); continue; }
        if (e.m === 'not' && !np.neg) np.neg = true; else if (e.m === 'to' && !np.dest) np.dest = true; else { out.stray.push(i); continue; }
        np.toks.push(i); np.end = i;
      } else if (e.c === 'P') { out.please = true; out.used.push(i); }
      else out.stray.push(i);                                   // a verb in the middle: nobody knows what to do with it
    }
    if (!verb) return out;
    const want = VERB[verb].slice();
    let free = nps;
    if (L.mark) {                                                // the ending says where; the order says nothing
      const marked = nps.filter(n => n.dest);
      free = nps.filter(n => !n.dest);
      if (want.indexOf('where') >= 0) { want.splice(want.indexOf('where'), 1); if (marked.length) { out.slots.where = marked[0]; marked.slice(1).forEach(n => out.stray.push(...n.toks)); } }
      else marked.forEach(n => out.stray.push(...n.toks));
    } else {
      nps.forEach(n => { if (n.dest) out.stray.push(n.toks.pop()); });
      if (verb === 'carry') { want.length = 0; want.push(...L.order); }
    }
    free = free.slice();
    if (free.length > want.length && isFolk(free[0].m)) out.subj = free.shift();
    if (verb === 'carry' && free.length === 1 && !out.slots.what) want.splice(0, want.length, 'what');   // one noun: that is what they pick up
    want.forEach(s => { if (free.length) out.slots[s] = free.shift(); });
    free.forEach(n => out.stray.push(...n.toks));
    [out.subj].concat(Object.keys(out.slots).map(k => out.slots[k])).forEach(n => { if (n) out.used.push(...n.toks); });
    out.used.push(last);
    return out;
  }

  // =========================================================================
  // A world: spots in a row; folk, things and places stand on spots. Scenes write it as 'hut@1 nib@3 stone@5 …'
  // (a z after the spot: asleep). Dark spots: '4-6'.
  // =========================================================================
  function world(sc) {
    const W = { n: sc.n || 7, ents: [], dark: [] };
    sc.set.trim().split(/\s+/).forEach((s, i) => {
      const m = s.match(/^([a-z]+)@(\d+)(z?)$/); if (!m) throw new Error('bad entity ' + s);
      const k = m[1], f = FOLK[k], kd = KIND[k];
      if (!f && !kd) throw new Error('unknown ' + k);
      W.ents.push({ id: k + i, k, cls: f ? 'folk' : kd.c, pos: +m[2], by: null, z: !!m[3], gone: false, br: false });
    });
    for (let p = 0; p < W.n; p++) W.dark.push(false);
    if (sc.dark) sc.dark.split(',').forEach(r => { const q = r.split('-').map(Number); for (let p = q[0]; p <= (q[1] == null ? q[0] : q[1]); p++) W.dark[p] = true; });
    return W;
  }
  const clone = W => ({ n: W.n, dark: W.dark, ents: W.ents.map(e => Object.assign({}, e, { by: e.by && e.by.slice() })) });
  const byId = (W, id) => W.ents.find(e => e.id === id);
  const where = (W, e) => (e.by ? byId(W, e.by[0]).pos : e.pos);            // a carried thing is where its carrier is
  const weight = e => (e.cls === 'folk' ? (FOLK[e.k].shape === 'big' ? 2 : 1) : KIND[e.k].w);
  const liftable = e => e.cls === 'folk' || KIND[e.k].w > 0;
  const strength = e => FOLK[e.k].strong || 1;
  const live = W => W.ents.filter(e => !e.gone);
  function lit(W, p) {
    if (!W.dark[p]) return true;
    return live(W).some(e => e.k === 'lamp' && !e.br && Math.abs(where(W, e) - p) <= 1);
  }
  function wet(W, p) {                                          // water nobody has made a crossing in
    return live(W).some(e => e.k === 'river' && e.pos === p) && !live(W).some(e => e.br && e.pos === p);
  }
  const passable = (W, p) => p >= 0 && p < W.n && !wet(W, p) && lit(W, p);
  // A key for the solver: where everything is
  const key = W => W.ents.map(e => (e.gone ? 'x' : e.pos + (e.by ? '^' + e.by.join('+') : '') + (e.z ? 'z' : '') + (e.br ? 'b' : ''))).join(',');

  // What a word points at: the nearest one; twice: all of them, nearest first; with "not": all of its sort but those
  function refs(W, np, near) {
    if (!np) return [];
    const L = live(W);
    let list;
    if (np.neg) {
      const f = isFolk(np.m), kd = KIND[np.m];
      list = L.filter(e => e.k !== np.m && (f ? e.cls === 'folk' : kd ? e.cls === kd.c && (e.cls !== 'place' || KIND[e.k].w > 0) : false));
      return list.sort((a, b) => Math.abs(where(W, a) - near) - Math.abs(where(W, b) - near) || where(W, a) - where(W, b));
    }
    list = L.filter(e => e.k === np.m).sort((a, b) => Math.abs(where(W, a) - near) - Math.abs(where(W, b) - near) || where(W, a) - where(W, b));
    return np.many ? list : list.slice(0, 1);
  }

  // =========================================================================
  // Acting it out: the sentence changes the world, and leaves beats for the page to animate:
  //   { d: seconds, s: snapshot, fx: [{ k, ids, p }] }  (k: look walk pick put strain splash bridge bump shrug huff zzz wake cheer)
  // =========================================================================
  const snapOf = W => W.ents.map(e => [e.pos, e.by ? e.by[0] : null, e.z ? 1 : 0, e.gone ? 1 : 0, e.br ? 1 : 0, e.by ? e.by.length : 0, e.by ? e.by.slice() : null]);
  function act(W0, L, toks) {
    const W = clone(W0), pr = parse(L, toks), beats = [];
    const beat = (d, fx) => beats.push({ d, s: snapOf(W), fx: fx || [] });
    const res = { W, beats, pr, ok: false, did: false };
    if (!pr.verb) return res;
    const folk = live(W).filter(e => e.cls === 'folk');
    let actors = pr.subj ? refs(W, pr.subj, avg(W, folk)).filter(e => e.cls === 'folk') : folk;
    const fx0 = [];
    const sleepers = actors.filter(e => e.z); if (sleepers.length) fx0.push({ k: 'zzz', ids: sleepers.map(e => e.id) });
    actors = actors.filter(e => !e.z);
    const huffy = actors.filter(e => FOLK[e.k].proud && !pr.please); if (huffy.length) fx0.push({ k: 'huff', ids: huffy.map(e => e.id) });
    actors = actors.filter(e => !(FOLK[e.k].proud && !pr.please));
    if (pr.please && actors.length) fx0.push({ k: 'nod', ids: actors.map(e => e.id) });
    beat(0.12, fx0);
    if (!actors.length) { beat(0.3, []); return fin(res, W0); }
    const near = avg(W, actors), S = pr.slots;
    if (pr.verb === 'go') {
      const t = refs(W, S.where, near)[0];
      if (!t) { beat(0.35, [{ k: 'shrug', ids: ids(actors) }]); return fin(res, W0); }
      walk(W, actors, where(W, t), beat);
    } else if (pr.verb === 'carry') {
      const whats = refs(W, S.what, near), wheres = refs(W, S.where, near);
      if (!whats.length) { beat(0.35, [{ k: 'shrug', ids: ids(actors) }]); return fin(res, W0); }
      for (let i = 0; i < whats.length; i++) {
        const dest = wheres.length ? wheres[Math.min(i, wheres.length - 1)] : null;
        if (!carry(W, actors, whats[i], dest ? () => where(W, dest) : null, beat, dest)) break;
      }
    } else if (pr.verb === 'swap') {
      const a = refs(W, S.a, near)[0], b = refs(W, S.b, near)[0];
      if (!a || !b || a === b) { beat(0.35, [{ k: 'shrug', ids: ids(actors) }]); return fin(res, W0); }
      if (!liftable(a) || !liftable(b)) { walk(W, actors, where(W, liftable(a) ? b : a), beat, true); beat(0.4, [{ k: 'shrug', ids: ids(actors) }]); return fin(res, W0); }
      const pa = where(W, a), pb = where(W, b);
      if (a.cls === 'folk' && b.cls === 'folk') walkEach(W, [[a, pb], [b, pa]], beat);
      else if (carry(W, actors, a, () => pb, beat, null)) carry(W, actors, b, () => pa, beat, null);
    } else if (pr.verb === 'wake') {
      const t = refs(W, S.who, near);
      if (!t.length) { beat(0.35, [{ k: 'shrug', ids: ids(actors) }]); return fin(res, W0); }
      t.forEach(x => {
        walk(W, actors.filter(a => a !== x), where(W, x), beat, true);
        if (x.cls === 'folk' && x.z && actors.some(a => Math.abs(a.pos - where(W, x)) <= 1)) { x.z = false; beat(0.3, [{ k: 'wake', ids: [x.id] }]); }
        else beat(0.3, [{ k: 'shrug', ids: ids(actors) }]);
      });
    }
    return fin(res, W0);
  }
  function fin(res, W0) { res.did = key(res.W) !== key(W0); return res; }
  const ids = l => l.map(e => e.id);
  const avg = (W, l) => (l.length ? l.reduce((a, e) => a + where(W, e), 0) / l.length : 0);
  // everyone walks toward p, a spot a tick; water and darkness stop them. near: stopping beside p will do
  function walk(W, who, p, beat, near) {
    walkEach(W, who.map(e => [e, p]), beat, near);
  }
  function walkEach(W, list, beat, near) {
    list = list.filter(x => x[0]);
    // what a walker carries with others it lets go of, unless all of them walk the same way
    list.forEach(x => W.ents.forEach(t => { if (t.by && t.by.indexOf(x[0].id) >= 0 && t.by.some(id => !list.some(y => y[0].id === id && y[1] === x[1]))) { t.pos = x[0].pos; t.by = null; } }));
    let moving = true, ticks = 0, bumped = [];
    while (moving && ticks++ < 40) {
      moving = false;
      const step = list.map(x => {
        const e = x[0], goal = x[1], d = Math.sign(goal - e.pos);
        if (!d || (near && Math.abs(goal - e.pos) <= 1)) return 0;
        if (!passable(W, e.pos + d)) { if (bumped.indexOf(e) < 0) bumped.push(e); return 0; }
        return d;
      });
      step.forEach((d, i) => { if (d) { list[i][0].pos += d; moving = true; } });
      if (moving) beat(0.17, [{ k: 'walk', ids: list.filter((x, i) => step[i]).map(x => x[0].id) }]);
    }
    if (bumped.length) beat(0.32, [{ k: 'bump', ids: ids(bumped) }]);
  }
  // carry one thing (to a spot, or just pick it up); false: it could not be done, the rest of the sentence stops
  function carry(W, actors, what, to, beat, dest) {
    if (dest === what) return true;                          // "all but the fish to the basket": the basket stays
    const lifters = actors.filter(a => a !== what);
    if (!lifters.length) { beat(0.35, [{ k: 'shrug', ids: ids(actors) }]); return false; }
    if (what.cls !== 'folk' && !KIND[what.k].w) { walk(W, lifters, where(W, what), beat, true); beat(0.4, [{ k: 'shrug', ids: ids(lifters) }]); return false; }
    // let go of anything else they hold (a lamp they keep: it hangs from them)
    W.ents.forEach(t => { if (t !== what && t.k !== 'lamp' && t.by && t.by.some(id => lifters.some(a => a.id === id))) { t.pos = where(W, t); t.by = null; } });
    if (what.by && !what.by.every(id => lifters.some(a => a.id === id))) { what.pos = where(W, what); what.by = null; }
    const at = where(W, what);
    walk(W, lifters, at, beat, what.k === 'river' || wet(W, at));
    const there = lifters.filter(a => a.pos === at || (wet(W, at) && Math.abs(a.pos - at) <= 1));
    if (!there.length) return false;
    if (what.br) { beat(0.4, [{ k: 'shrug', ids: ids(there) }]); return false; }
    if (there.reduce((s, a) => s + strength(a), 0) < weight(what)) { beat(0.75, [{ k: 'strain', ids: ids(there).concat(what.id) }]); return false; }
    what.by = ids(there); if (what.cls === 'folk') what.z = false;
    beat(0.16, [{ k: 'pick', ids: [what.id] }]);
    if (!to) return true;
    const p = to();
    if (p === where(W, what)) { what.pos = p; what.by = null; beat(0.16, [{ k: 'put', ids: [what.id] }]); return true; }
    const hold = there.slice(), d = Math.sign(p - hold[0].pos);
    let ticks = 0;
    while (hold[0].pos !== p && ticks++ < 40) {
      const nx = hold[0].pos + d;
      if (nx === p && wet(W, p)) break;                       // into the water: thrown from the bank
      if (!passable(W, nx)) { beat(0.32, [{ k: 'bump', ids: ids(hold) }]); return false; }
      hold.forEach(a => { a.pos = nx; });
      beat(0.19, [{ k: 'walk', ids: ids(hold) }]);
    }
    what.by = null;
    if (wet(W, p)) {
      what.pos = p;
      if (KIND[what.k] && (KIND[what.k].long || KIND[what.k].step)) { what.br = true; beat(0.45, [{ k: 'bridge', ids: [what.id], p }]); }
      else if (what.cls === 'folk') { what.pos = hold[0].pos; beat(0.5, [{ k: 'splash', ids: [what.id], p }]); }
      else { what.gone = true; beat(0.45, [{ k: 'splash', ids: [what.id], p }]); }
      return true;
    }
    what.pos = p;
    beat(0.16, [{ k: 'put', ids: [what.id] }]);
    return true;
  }

  // =========================================================================
  // Goals: 'pear@1 nib@4 fish*3@5' — so many of that kind, standing (not held) on that spot
  // =========================================================================
  function goals(sc) {
    return (sc.goal || '').trim().split(/\s+/).filter(Boolean).map(s => { const m = s.match(/^([a-z]+)(?:\*(\d+))?@(\d+)$/); return { k: m[1], n: +(m[2] || 1), p: +m[3] }; });
  }
  function met(W, g) { return live(W).filter(e => e.k === g.k && !e.by && e.pos === g.p).length >= g.n; }
  const won = (W, gs) => gs.length > 0 && gs.every(g => met(W, g));

  // =========================================================================
  // Sentences that can be made of some tiles (for the solver, the daily and the tests)
  // =========================================================================
  function sentences(L, tiles, max) {
    const lx = lex(L), N = tiles.filter(t => lx[t] && lx[t].c === 'N'), V = tiles.filter(t => lx[t] && lx[t].c === 'V');
    const neg = tiles.find(t => lx[t] && lx[t].m === 'not'), to = tiles.find(t => lx[t] && lx[t].m === 'to'), pl = tiles.find(t => lx[t] && lx[t].c === 'P');
    const np = [];
    N.forEach(t => { np.push([t]); np.push([t, t]); if (neg) np.push([t, neg]); });
    const marked = to ? np.map(x => x.concat(to)) : [];
    const subj = [[]].concat(np.filter(x => isFolk(lx[x[0]].m)));
    const out = [];
    const add = s => { if (s.length <= (max || 7)) out.push(s); if (pl && s.length < (max || 7)) out.push([pl].concat(s)); };
    V.forEach(v => {
      const m = lx[v].m, need = VERB[m].length;
      subj.forEach(sj => {
        if (L.mark && m === 'go') marked.forEach(w => add(sj.concat(w, v)));
        else if (L.mark && m === 'carry') np.forEach(a => { add(sj.concat(a, v)); marked.forEach(w => add(sj.concat(a, w, v))); });
        else if (need === 1) np.forEach(a => add(sj.concat(a, v)));
        else np.forEach(a => { add(sj.concat(a, v)); np.forEach(b => add(sj.concat(a, b, v))); });
      });
    });
    return out;
  }
  // Fewest words from the start to the goal: uniform-cost search over worlds (ties: fewer sentences)
  function solve(L, sc, o) {
    o = o || {};
    const W0 = world(sc), gs = goals(sc), sents = sentences(L, sc.tiles.split(' ').map(m => wordFor(L, m)), o.max || 7);
    const seen = new Map([[key(W0), 0]]), q = [[0, W0, []]];
    let tried = 0;
    while (q.length) {
      let bi = 0; for (let i = 1; i < q.length; i++) if (q[i][0] < q[bi][0]) bi = i;
      const [cost, W, path] = q.splice(bi, 1)[0];
      if (won(W, gs)) return { words: cost, path, tried };
      if (cost >= (o.limit || 14) || path.length >= (o.depth || 4)) continue;
      for (const s of sents) {
        tried++;
        const r = act(W, L, s); if (!r.did) continue;
        const k = key(r.W), c = cost + s.length;
        if (c > (o.limit || 14) || (seen.has(k) && seen.get(k) <= c)) continue;
        seen.set(k, c); q.push([c, r.W, path.concat([s.join(' ')])]);
      }
      if (tried > (o.budget || 4e6)) break;
    }
    return { words: 0, path: null, tried };
  }
  // play a solution through the real rules
  function check(L, sc, path) {
    let W = world(sc);
    for (const s of path) W = act(W, L, s.split(' ')).W;
    return won(W, goals(sc));
  }

  // =========================================================================
  // The scenes. set: who and what stands where; tiles: the words one has (by meaning); demo: what the elder says
  // first (acted out, then wound back); goal: where things must end up. par/sol: fewest words (from the solver).
  // =========================================================================
  const SCENES = [
    // ---- Meadow (Tup): what, then where, then the doing word
    { id: 'tu1', lang: 'tup', set: 'hut@1 well@5 nib@3', tiles: 'hut well go', goal: 'nib@1' },
    { id: 'tu2', lang: 'tup', set: 'hut@1 well@5 pear@4 nib@3', tiles: 'hut well pear go carry', demo: 'pear well carry', goal: 'pear@1' },
    { id: 'tu3', lang: 'tup', set: 'hut@1 tree@5 pear@3 nib@2', tiles: 'hut tree pear go carry', goal: 'hut@5' },
    { id: 'tu4', lang: 'tup', set: 'hut@0 well@3 tree@6 nib@2 pim@4', tiles: 'hut well tree nib pim go', demo: 'pim tree go', goal: 'nib@3 pim@6' },
    { id: 'tu5', lang: 'tup', set: 'hut@1 well@5 stone@3 nib@2 pim@4', tiles: 'hut well stone nib pim go carry', demo: 'nib stone well carry', goal: 'stone@1 pim@5' },
    { id: 'tu6', lang: 'tup', set: 'hut@0 pear@1 log@2 nib@2 river@3 tree@5', tiles: 'hut pear log river tree go carry', demo: 'pear river carry', goal: 'nib@5' },
    { id: 'tu7', lang: 'tup', set: 'pen@0 tree@1 nib@1 pim@2 river@3 lamb@5', tiles: 'pen tree river lamb nib pim go carry', goal: 'lamb@0', rescue: 1 },
    // ---- Shore (Wen): where, then what; a word twice is all of them; -si is "all but"
    { id: 'we1', lang: 'wen', set: 'hut@1 dock@5 elo@3', tiles: 'hut dock go', goal: 'elo@5' },
    { id: 'we2', lang: 'wen', set: 'hut@0 fish@2 elo@3 basket@5', tiles: 'hut basket fish go carry', demo: 'hut basket carry', goal: 'fish@5' },
    { id: 'we3', lang: 'wen', set: 'hut@0 log@1 fish@2 elo@3 fish@3 fish@4 log@5 basket@6', tiles: 'hut basket fish log carry', demo: 'hut log log carry', goal: 'fish*3@6' },
    { id: 'we4', lang: 'wen', set: 'hut@0 elo@0 mina@2 oni@4 dock@6', tiles: 'hut dock elo mina oni go not', demo: 'mina not hut go', goal: 'elo@0 mina@6 oni@6' },
    { id: 'we5', lang: 'wen', set: 'dock@0 log@1 fish@2 elo@3 mina@3 stone@4 log@5 basket@6', tiles: 'dock basket fish log stone carry not', goal: 'log*2@6 stone@6 fish@2' },
    { id: 'we6', lang: 'wen', set: 'hut@0 oni@0 elo@2 mina@3 stone@3 fish@4 dock@6', tiles: 'hut dock stone fish elo mina oni go carry not', goal: 'stone@6 fish@0 oni@0' },
    { id: 'we7', lang: 'wen', set: 'hut@0 log@1 elo@1 log@2 mina@2 river@3 oni@4 river@5 dock@6', tiles: 'hut dock river log elo mina oni go carry not', goal: 'elo@6 mina@6 oni@6', rescue: 1 },
    // ---- Kilns (Ash): the ending -ri says where, in any order; shek swaps
    { id: 'as1', lang: 'ash', set: 'kiln@1 tash@3 hut@5', tiles: 'kiln hut go to', demo: 'kiln to go', goal: 'tash@5' },
    { id: 'as2', lang: 'ash', set: 'kiln@0 jar@2 tash@3 hut@6', tiles: 'kiln jar hut carry to', demo: 'jar to hut carry', goal: 'jar@0' },
    { id: 'as3', lang: 'ash', set: 'kiln@0 jar@1 tash@3 rek@4 cart@6', tiles: 'kiln jar cart tash rek carry swap to', demo: 'tash rek swap', goal: 'jar@6 cart@1' },
    { id: 'as4', lang: 'ash', set: 'kiln@0 tash@1 rek@2 jar@3 ki@5 hut@6', tiles: 'kiln hut jar tash rek ki go carry swap to', goal: 'jar@5 ki@3 tash@6' },
    { id: 'as5', lang: 'ash', set: 'hut@0 tash@1 kiln@2 rek@3 ki@4 cart@6', tiles: 'hut kiln cart tash rek ki go carry swap to', demo: 'ki kiln hut to carry', goal: 'kiln@6' },
    { id: 'as6', lang: 'ash', set: 'kiln@0 tash@0 rek@1 river@3 log@4 ki@5 shrine@6', tiles: 'kiln shrine river log tash rek ki go carry swap to', goal: 'tash@6 rek@6 ki@6', rescue: 1 },
    // ---- Tower (Hol): Gorm is strong and proud: only "mo" (please) moves him; sleepers need waking
    { id: 'ho1', lang: 'hol', set: 'hut@1 oli@3 tower@5', tiles: 'hut tower go', goal: 'oli@5' },
    { id: 'ho2', lang: 'hol', set: 'hut@0 gorm@2 oli@4 tower@6', tiles: 'hut tower gorm oli go please', demo: 'please gorm hut go', goal: 'gorm@6 oli@6' },
    { id: 'ho3', lang: 'hol', set: 'hut@0 stone@1 oli@2 gorm@4 tower@6', tiles: 'hut tower stone gorm oli go carry please', demo: 'oli stone hut carry', goal: 'stone@6 oli@0' },
    { id: 'ho4', lang: 'hol', set: 'hut@0 oli@1 pear@2 umi@3z gorm@5z tower@6', tiles: 'hut tower pear oli umi gorm go carry wake please', demo: 'oli umi wake', goal: 'gorm@0' },
    { id: 'ho5', lang: 'hol', set: 'hut@0 gorm@0z bell@2 oli@3 umi@4z tower@6', tiles: 'hut tower bell gorm oli umi go carry wake please', goal: 'bell@6' },
    { id: 'ho6', lang: 'hol', set: 'hut@0 gorm@1 oli@2 umi@3 tower@6', tiles: 'hut tower gorm oli umi go please', goal: 'gorm@1 oli@6 umi@6' },
    { id: 'ho7', lang: 'hol', set: 'hut@0 gorm@0z oli@1 stone@2 river@3 umi@5 tower@6', tiles: 'hut tower stone river gorm oli umi go carry wake please', goal: 'gorm@0 oli@0 umi@0', rescue: 1 },
    // ---- Quarry (Hush): the dark stops them; a lamp lights its spot and the ones beside it
    { id: 'hu1', lang: 'hush', set: 'lamp@0 sif@1 cave@6', dark: '3-5', tiles: 'cave lamp go carry', goal: 'sif@6' },
    { id: 'hu2', lang: 'hush', set: 'cave@0 sif@0 lamp@1 hu@1 stone@4 key@6', dark: '3-5', tiles: 'cave lamp stone key sif hu go carry', demo: 'hu key go', goal: 'key@0 lamp@4' },
    { id: 'hu3', lang: 'hush', set: 'sif@0 lamp@1 basket@2 hu@3 key@6', dark: '4-6', tiles: 'lamp basket key sif hu go carry swap', goal: 'key@2 basket@6' },
    { id: 'hu4', lang: 'hush', set: 'cave@0 sif@1 hu@2 fen@3 lamp@3 lamp@6', dark: '5-6', tiles: 'cave lamp sif hu fen go carry not', demo: 'fen not cave go', goal: 'lamp*2@0 sif@0 hu@0 fen@3' },
    { id: 'hu5', lang: 'hush', set: 'cave@0 sif@0 lamp@1 log@2 river@3 hu@5 key@6', dark: '4-6', tiles: 'cave lamp log river key sif hu go carry swap', goal: 'key@0 hu@0' },
    { id: 'hu6', lang: 'hush', set: 'cave@0 sif@0 hu@1 lamp@1 stone@2 river@4 fen@6z basket@6', dark: '3-6', n: 7, tiles: 'cave lamp stone river basket sif hu fen go carry swap', goal: 'fen@0 basket@0', rescue: 1 }
  ];

  // =========================================================================
  // Progress, kept on all devices: the scene one has reached, stars and fewest words, dailies, errands, how often a
  // word was used rightly (its picture shows after two). Old notebooks, journals and wishes fall away.
  // =========================================================================
  const IDS = SCENES.map(s => s.id), DAY = /^\d{4}-\d{2}-\d{2}$/;
  function clean(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const o = { at: 0, st: {}, wd: {}, d: {}, er: 0, u: {} };
    o.at = K.clamp(Math.floor(+raw.at) || 0, 0, SCENES.length - 1);
    Object.keys(raw.st || {}).forEach(k => { const v = raw.st[k] | 0; if (IDS.indexOf(k) >= 0 && v >= 1) o.st[k] = Math.min(3, v); });
    Object.keys(raw.wd || {}).forEach(k => { const v = raw.wd[k] | 0; if (IDS.indexOf(k) >= 0 && v > 0) o.wd[k] = Math.min(999, v); });
    Object.keys(raw.d || {}).forEach(k => { const v = raw.d[k] | 0; if (DAY.test(k) && v >= 1) o.d[k] = Math.min(3, v); });
    o.er = Math.max(0, Math.min(1e6, Math.floor(+raw.er) || 0));
    Object.keys(raw.u || {}).forEach(l => {
      if (!LANG[l] || !raw.u[l] || typeof raw.u[l] !== 'object') return;
      const m = {}; Object.keys(raw.u[l]).forEach(t => { const v = raw.u[l][t] | 0; if (LANG[l].w[t] && v > 0) m[t] = Math.min(99, v); });
      o.u[l] = m;
    });
    // solved scenes always count as reached
    SCENES.forEach((s, i) => { if (o.st[s.id] && i + 1 > o.at) o.at = Math.min(SCENES.length - 1, i + 1); });
    return o;
  }
  function merge(a, b) {
    const o = clean(a), y = clean(b);
    o.at = Math.max(o.at, y.at); o.er = Math.max(o.er, y.er);
    Object.keys(y.st).forEach(k => { o.st[k] = Math.max(o.st[k] || 0, y.st[k]); });
    Object.keys(y.wd).forEach(k => { o.wd[k] = o.wd[k] ? Math.min(o.wd[k], y.wd[k]) : y.wd[k]; });
    Object.keys(y.d).forEach(k => { o.d[k] = Math.max(o.d[k] || 0, y.d[k]); });
    Object.keys(y.u).forEach(l => { const m = o.u[l] = o.u[l] || {}; Object.keys(y.u[l]).forEach(t => { m[t] = Math.max(m[t] || 0, y.u[l][t]); }); });
    return o;
  }
  const stars = (words, par) => (words <= par ? 3 : words <= par + Math.max(2, Math.ceil(par / 2)) ? 2 : 1);

  // =========================================================================
  // Errands: a little world in a people's words, and where things must end: made by acting out two random
  // sentences, so it can always be done. The daily is the errand of the day.
  // =========================================================================
  const POOL = {
    tup: { place: ['hut', 'well', 'tree', 'pen'], thing: ['pear', 'stone', 'lamb', 'log'], folk: ['nib', 'pim'] },
    wen: { place: ['hut', 'dock', 'basket'], thing: ['fish', 'log', 'stone'], folk: ['elo', 'mina', 'oni'], extra: ['not'] },
    ash: { place: ['kiln', 'hut', 'shrine', 'cart'], thing: ['jar', 'stone', 'log'], folk: ['tash', 'rek', 'ki'], extra: ['to', 'swap'] },
    hol: { place: ['tower', 'hut', 'well'], thing: ['bell', 'pear', 'stone'], folk: ['gorm', 'oli', 'umi'], extra: ['please', 'wake'] },
    hush: { place: ['cave'], thing: ['lamp', 'basket', 'key', 'stone', 'log'], folk: ['sif', 'hu', 'fen'], extra: ['swap', 'not'] }
  };
  function errand(lang, seed, o) {                              // o: { says: sentences behind it, min: fewest words at least }
    o = o || {};
    const L = LANG[lang], pool = POOL[lang], r = K.rng('linguist:' + lang + ':' + seed);
    for (let tries = 0; tries < 60; tries++) {
      const n = 6 + r.int(2), free = r.shuffle(Array.from({ length: n }, (x, i) => i)), ents = [];
      const places = r.shuffle(pool.place.slice()).slice(0, 2), things = r.shuffle(pool.thing.slice()).slice(0, 1 + r.int(2)), folk = r.shuffle(pool.folk.slice()).slice(0, 1 + r.int(Math.min(3, pool.folk.length)));
      places.forEach(k => ents.push(k + '@' + free.pop()));
      things.forEach(k => ents.push(k + '@' + r.int(n)));
      folk.forEach(k => ents.push(k + '@' + r.int(n)));
      const tiles = places.concat(things, folk, ['go', 'carry'], (pool.extra || []).filter(x => x !== 'wake' && (x !== 'please' || folk.indexOf('gorm') >= 0)));
      const sc = { id: 'e', lang, n, set: ents.join(' '), tiles: tiles.join(' '), dark: '', goal: '' };
      const W0 = world(sc), sents = sentences(L, tiles.map(m => wordFor(L, m)), 6).filter(s => s.length <= 5);
      let W = W0, words = 0, path = [];
      for (let k = 0; k < (o.says || 2); k++) {
        let pick = null;
        for (let j = 0; j < 30 && !pick; j++) { const s = r.pick(sents), q = act(W, L, s); if (q.did && !q.W.ents.some(e => e.by || e.gone)) pick = [s, q]; }
        if (!pick) break;
        W = pick[1].W; words += pick[0].length; path.push(pick[0].join(' '));
      }
      if (path.length < (o.says || 2)) continue;
      const goal = [], count = {};
      W.ents.forEach((e, i) => {
        const e0 = W0.ents[i];
        if (e.pos === e0.pos || e.gone || e.by) return;
        const same = W.ents.filter(x => x.k === e.k);
        if (same.length > 1) { const c = count[e.k + '@' + e.pos] = (count[e.k + '@' + e.pos] || 0) + 1; return c; }
        goal.push(e.k + '@' + e.pos);
      });
      Object.keys(count).forEach(k => { const m = k.split('@'); goal.push(m[0] + '*' + count[k] + '@' + m[1]); });
      if (goal.length < 1 || won(W0, goals({ goal: goal.join(' ') }))) continue;
      sc.goal = goal.join(' ');
      if (!won(W, goals(sc))) continue;
      const best = solve(L, sc, { depth: 2, limit: words, budget: 6000 });
      sc.par = best.path && best.words < words ? best.words : words; sc.sol = best.path && best.words < words ? best.path : path;
      if (sc.par < (o.min || 0) && tries < 50) continue;
      return sc;
    }
    return { id: 'e', lang, n: 6, set: 'hut@1 ' + pool.folk[0] + '@4', tiles: (lang === 'ash' ? 'hut go to' : 'hut go'), goal: pool.folk[0] + '@1', par: lang === 'ash' ? 3 : 2 };
  }

  // The scenes' fewest words and a way to get there (worked out once by solve(); the tests play them through the rules)
  const SOL = {
    tu1: 'hob pa', tu2: 'pir hob bo', tu3: 'hob ti bo', tu4: 'wum pa|pim ti pa', tu5: 'gub hob bo|wum pa', tu6: 'tok lu bo|ti pa',
    tu7: 'ti lu bo|mee kra bo', we1: 'wel nei', we2: 'nawo ile wano', we3: 'nawo ile ile wano', we4: 'elo -si wel nei', we5: 'nawo ile -si wano',
    we6: 'wel dela wano|lene ile wano', we7: 'nume nume olo olo wano|wel nei', as1: 'kash -ri ar', as2: 'kru rakh -ri kosh', as3: 'kru karo shek',
    as4: 'kru ki shek|tash kash kosh', as5: 'rakh karo shek', as6: 'khel ruk -ri kosh|shir -ri ar', ho1: 'homo ho', ho2: 'mo homo ho',
    ho3: 'mo moro homo mobo|hum ho', ho4: 'umi mobo|gorm hum mobo', ho5: 'gorm huum|mo dong homo mobo', ho6: 'homo ho',
    ho7: 'gorm huum|mo moro nomo mobo|mo hum ho', hu1: 'sho fes shif', hu2: 'fu fes shif|sho sefu shif', hu3: 'fes shif|hasi sefu fasa',
    hu4: 'fen -sh sho fes fes shif', hu5: 'fes shif|sih hif shif|sho sefu shif', hu6: 'fes shif|sih fu shif|sho fen shif|sho hasi shif'
  };
  SCENES.forEach((s, i) => { s.i = i; s.sol = (SOL[s.id] || '').split('|').filter(Boolean); s.par = s.sol.reduce((a, x) => a + x.split(' ').length, 0); });
  const WORLDS = Object.keys(LANG).map(l => ({ lang: l, name: LANG[l].name, list: SCENES.filter(s => s.lang === l) }));

  const Game = { KIND, FOLK, LANG, VERB, lex, wordFor, parse, world, clone, act, goals, won, met, sentences, solve, check, key, lit, wet, where, snapOf, SCENES, WORLDS, clean, merge, stars, errand, POOL };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // Glyphs: one writing system per people, built from the syllables, so that words that sound alike look alike
  // → [{ d, fill }] in a box of w × 32
  // =========================================================================
  const CONS = 'bcdfghjklmnpqrstvwxyz', VOW = 'aeiou';
  const syl = t => (t.replace(/^-/, '').toLowerCase().match(/[^aeiou]*[aeiou]+(?:[^aeiou]+$)?/g) || [t.toLowerCase()]);
  const sylParts = s => { const m = s.match(/^([^aeiou]*)([aeiou]+)([^aeiou]*)$/) || ['', s, 'a', '']; return { c: m[1], v: m[2], z: m[3], ci: m[1] ? (CONS.indexOf(m[1][0]) + m[1].length * 5) % 12 : 12, vi: Math.max(0, VOW.indexOf(m[2][0])) }; };
  const glyphCache = {};
  function glyph(lang, tok, num) {
    const key = lang + ':' + tok;
    if (glyphCache[key]) return glyphCache[key];
    const suf = tok[0] === '-', st = STY[lang === 'hush' ? 'wen' : lang] || STY.tup;
    const g = suf ? st.suf(sylParts(syl(tok)[0]), tok) : num != null ? st.num(num) : st.word(syl(tok).map(sylParts), tok);
    return (glyphCache[key] = g);
  }
  const f1 = n => Math.round(n * 10) / 10;
  const VD = [[0, -5], [4, 3], [-4, 3], [0, 6], null];          // where a vowel's mark sits
  const STY = {
    // Tup: looped strokes on a baseline, joined like handwriting
    tup: {
      word(ps) {
        const w = 6 + ps.length * 11, out = []; let d = 'M2 22';
        ps.forEach((p, i) => {
          const x = 3 + i * 11, h = [9, 13, 16][p.ci % 3], k = p.ci % 4;
          if (k === 0) d += ` L${x} 22 C${x} ${22 - h} ${x + 9} ${22 - h} ${x + 8} 22`;
          else if (k === 1) d += ` L${x} 22 C${x + 1} ${22 - h} ${x + 10} ${22 - h * 0.6} ${x + 3} ${22 - h * 0.35} C${x} ${22 - h * 0.2} ${x + 6} 21 ${x + 9} 22`;
          else if (k === 2) d += ` L${x + 2} 22 L${x + 2} ${22 - h} M${x + 2} ${22 - h * 0.55} C${x + 9} ${22 - h * 0.7} ${x + 9} 23 ${x + 3} 22 L${x + 9} 22`;
          else d += ` L${x} 22 C${x + 4} 30 ${x + 9} 26 ${x + 8} ${22 - h * 0.6} C${x + 7} ${22 - h} ${x + 2} ${22 - h} ${x + 4} ${22 - h * 0.45} L${x + 9} 22`;
          if (p.ci === 12) d += ` M${x + 4} 22 m-2 0 a2 2 0 1 0 4 0 a2 2 0 1 0 -4 0 M${x + 8} 22`;
          const v = VD[p.vi]; if (v) out.push({ d: `M${x + 4.5 + v[0]} ${(v[1] < 0 ? 22 - h - 3 : 27) + (v[1] < 0 ? 0 : 0)} m-1.4 0 a1.4 1.4 0 1 0 2.8 0 a1.4 1.4 0 1 0 -2.8 0`, fill: 1 });
          if (p.z) d += ` M${x + 9} 22 l2 -3`;
        });
        d += ` L${w - 2} 22`;
        out.unshift({ d }); return { w, p: out };
      },
      suf(p) { return { w: 10, p: [{ d: `M2 22 C4 16 8 16 8 22` }] }; },
      num(n) { return STY.tup.word([sylParts('na')]); }
    },
    // Wennic: strokes hanging from one line at the top, like washing on a line by the weir
    wen: {
      word(ps) {
        const w = 6 + ps.length * 10, out = [{ d: `M2 7 L${w - 2} 7` }];
        ps.forEach((p, i) => {
          const x = 7 + i * 10, k = p.ci % 4, L = [13, 17, 20][p.ci % 3];
          let d = `M${x} 7`;
          if (k === 0) d += ` Q${x + 5} ${7 + L * 0.35} ${x} ${7 + L * 0.65} Q${x - 5} ${7 + L * 0.85} ${x} ${7 + L}`;
          else if (k === 1) d += ` L${x} ${7 + L} M${x} ${7 + L * 0.5} L${x + 4} ${7 + L * 0.3}`;
          else if (k === 2) d += ` Q${x + 6} ${7 + L * 0.5} ${x} ${7 + L} Q${x - 3} ${7 + L * 0.6} ${x + 2} ${7 + L * 0.5}`;
          else d += ` L${x - 3} ${7 + L * 0.5} L${x + 3} ${7 + L * 0.5} L${x} ${7 + L}`;
          if (p.ci === 12) d += ` M${x - 3} 7 L${x - 3} 12`;
          out.push({ d });
          const v = VD[p.vi]; if (v) out.push({ d: `M${x + v[0] * 0.6 - 1.3} ${v[1] < 0 ? 3.6 : 29} l2.6 0`, });
          if (p.z) out.push({ d: `M${x + 3} ${7 + L} l2 2` });
        });
        return { w, p: out };
      },
      suf(p) { return { w: 9, p: [{ d: 'M1 7 L8 7' }, { d: 'M4.5 13 m-1.3 0 a1.3 1.3 0 1 0 2.6 0 a1.3 1.3 0 1 0 -2.6 0 M4.5 18 m-1.3 0 a1.3 1.3 0 1 0 2.6 0 a1.3 1.3 0 1 0 -2.6 0', fill: 1 }] }; },
      num() { return STY.wen.word([sylParts('na')]); }
    },
    // Ashkan: wedges pressed into clay, as on their pots
    ash: {
      word(ps) {
        const w = 6 + ps.length * 10, out = [];
        const wedge = (x, y, a, s) => { const c = Math.cos(a), sn = Math.sin(a), p = (u, v) => f1(x + u * c - v * sn) + ' ' + f1(y + u * sn + v * c); return { d: `M${p(0, 0)} L${p(s, -s * 0.32)} L${p(s, s * 0.32)} Z`, fill: 1 }; };
        ps.forEach((p, i) => {
          const x = 4 + i * 10, k = p.ci % 6;
          const set = [[[0, 8, 0], [0, 17, 0]], [[0, 10, 1.57], [5, 18, 0]], [[0, 7, 0.8], [0, 19, -0.8]], [[0, 9, 0], [0, 14, 0], [0, 19, 0]], [[2, 8, 1.57], [2, 18, 1.57]], [[0, 13, 0]]][k];
          set.forEach(s => out.push(wedge(x + s[0], s[1], s[2], 8)));
          const v = p.vi; out.push({ d: v === 0 ? `M${x} 25 l8 0` : v === 1 ? `M${x + 1} 24 l6 3` : v === 2 ? `M${x + 4} 23 l0 5` : v === 3 ? `M${x + 1} 27 l6 -3` : `M${x} 26 l3 0 M${x + 5} 26 l3 0` });
          if (p.ci === 12) out.push({ d: `M${x + 4} 4 l0 3` });
          if (p.z) out.push(wedge(x + 7, 4, 1.57, 4));
        });
        return { w, p: out };
      },
      suf(p) { const k = p.ci % 4; return { w: 9, p: [{ d: k === 0 ? 'M2 24 L7 22 L7 26 Z' : k === 1 ? 'M4.5 20 L2.5 27 L6.5 27 Z' : k === 2 ? 'M2 22 L7 24 L2 26 Z' : 'M2.5 21 L6.5 21 L4.5 27 Z', fill: 1 }, { d: 'M1 29 l7 0' }] }; },
      num() { return STY.ash.word([sylParts('na')]); }
    },
    // Hollin: bell shapes hung on one stem, top to bottom
    hol: {
      word(ps) {
        const w = 22, out = [{ d: 'M11 2 L11 30' }], n = ps.length, hh = 26 / n;
        ps.forEach((p, i) => {
          const y = 3 + i * hh, k = p.ci % 4, r = 4 + (p.ci % 3);
          if (k === 0) out.push({ d: `M${11 - r} ${y + hh - 1} Q${11 - r} ${y + 1} 11 ${y + 1} Q${11 + r} ${y + 1} ${11 + r} ${y + hh - 1} Z` });
          else if (k === 1) out.push({ d: `M${11 - r} ${y + hh * 0.5} Q11 ${y} ${11 + r} ${y + hh * 0.5}` });
          else if (k === 2) out.push({ d: `M${11 - r} ${y + 1} L11 ${y + hh - 1} L${11 + r} ${y + 1}` });
          else out.push({ d: `M${11 - r} ${y + hh * 0.5} L${11 + r} ${y + hh * 0.5} M${11 - r} ${y + hh * 0.5} l0 3 M${11 + r} ${y + hh * 0.5} l0 3` });
          const v = p.vi; if (v < 4) out.push({ d: `M${v % 2 ? 19.5 : 2.5} ${y + hh * 0.5} m-1.2 0 a1.2 1.2 0 1 0 2.4 0 a1.2 1.2 0 1 0 -2.4 0` + (v > 1 ? ` M${v % 2 ? 2.5 : 19.5} ${y + hh * 0.5} m-1.2 0 a1.2 1.2 0 1 0 2.4 0 a1.2 1.2 0 1 0 -2.4 0` : ''), fill: 1 });
          if (p.ci === 12) out.push({ d: `M8 ${y + 1} l6 0` });
        });
        return { w, p: out };
      },
      suf() { return { w: 10, p: [{ d: 'M5 6 L5 26 M2 26 L8 26' }] }; },
      num() { return STY.hol.word([sylParts('na')]); }
    },
  };


  // =========================================================================
  // Voices: babble from the syllables, two formants on a buzzing source (WebAudio, from a tap)
  // =========================================================================
  const FORM = { a: [800, 1250], e: [500, 1900], i: [320, 2300], o: [480, 900], u: [350, 700] };
  function babble(text, o) {
    const a = K.audio(); if (!a) return 0;
    o = o || {};
    const toks = text.split(' ').filter(Boolean), base = o.pitch || 210, t0 = a.currentTime + 0.02, len = (o.hush ? 0.09 : 0.1) / (o.fast || 1);
    let t = t0;
    const out = a.createGain(); out.gain.value = o.loud || 0.5; out.connect(a.destination);
    toks.forEach((tok, wi) => {
      syl(tok).forEach((s, si) => {
        const p = sylParts(s), f = FORM[p.v[0]] || FORM.a, pitch = base * (1 + 0.06 * Math.sin(wi * 1.7 + si)) * (si === 0 ? 1.06 : 0.97) * (o.up || 1);
        try {
          if (!o.hush) {
            const src = a.createOscillator(); src.type = 'sawtooth';
            src.frequency.setValueAtTime(pitch, t); src.frequency.linearRampToValueAtTime(pitch * (o.ask ? 1.25 : 0.92), t + len);
            const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
            const b1 = a.createBiquadFilter(), b2 = a.createBiquadFilter(); b1.type = b2.type = 'bandpass'; b1.frequency.value = f[0] * (o.size || 1); b2.frequency.value = f[1] * (o.size || 1); b1.Q.value = 6; b2.Q.value = 9;
            src.connect(b1); src.connect(b2); b1.connect(g); b2.connect(g); g.connect(out);
            src.start(t); src.stop(t + len + 0.02);
          }
          if (p.c || o.hush) {                                  // the consonant: a breath before the vowel (the quarry folk only whisper)
            const n = a.createBufferSource(), L = o.hush ? len : 0.03, buf = a.createBuffer(1, Math.floor(a.sampleRate * L), a.sampleRate), d = buf.getChannelData(0);
            for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
            n.buffer = buf; const ng = a.createGain(), nf = a.createBiquadFilter(); nf.type = o.hush ? 'bandpass' : 'highpass'; nf.frequency.value = o.hush ? f[1] * 1.6 : 'sz'.indexOf((p.c || 's')[0]) >= 0 ? 4000 : 1600; ng.gain.value = o.hush ? 0.22 : 0.05;
            n.connect(nf); nf.connect(ng); ng.connect(out); n.start(t);
          }
        } catch (e) {}
        t += len * 1.05;
      });
      t += len * 0.5;
    });
    return t - t0;
  }

  // =========================================================================
  // The look of each people's place: paper colors
  // =========================================================================
  const LOOK = {
    tup: { sky: ['#f6ecd2', '#dbe8d4'], hills: ['#b9cf98', '#98bb7c', '#7aa364'], ground: '#cbbb8e', path: '#e8dbb4', water: '#7fb3cf', accent: '#c9583f', elder: '#d9a05b' },
    wen: { sky: ['#e8f0ee', '#cfe0e3'], hills: ['#a9c3c4', '#89aab0', '#6f939b'], ground: '#bdb59b', path: '#ddd4b8', water: '#5f9fc2', accent: '#3d6f8f', elder: '#8fb7c9' },
    ash: { sky: ['#f6e2c8', '#efcfae'], hills: ['#dba57d', '#c48659', '#a96b44'], ground: '#c99b74', path: '#e3c09a', water: '#7fa9bf', accent: '#a5482c', elder: '#e0b26a' },
    hol: { sky: ['#ebe6ef', '#d9d1e3'], hills: ['#b5abc4', '#988ea9', '#7c7290'], ground: '#bbb1a3', path: '#d9cfc0', water: '#7ea4c6', accent: '#6c4f8f', elder: '#c9b3df' },
    hush: { sky: ['#4a4239', '#3a332c'], hills: ['#5d544a', '#6a6054', '#786d5f'], ground: '#7a6f60', path: '#8e8270', water: '#4f7d93', accent: '#e0a84a', elder: '#a89a84' }
  };
  const INK = '#2a2622';
  const COL = { red: '#e0634e', blue: '#4f86c8', yellow: '#efc14b', green: '#66ad62', purple: '#9a72c4' };
  const SHAPE = { round: [0.86, 0.8], tall: [1.04, 0.62], small: [0.62, 0.8], big: [1.14, 0.92] };
  const ease = k => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
  const lerp = (a, b, k) => a + (b - a) * k;

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('linguist.css');
  const ID = 'linguist';
  function open() {
    let G = null;                     // the scene at hand: { mode, sc, L, lang, W0, W, line, words, over, demo }
    const F = K.panel({
      id: ID, title: '🗣️ Pocket Linguist', game: true, sound: true, size: [900, 700],
      html: `
        <div class="ck-stats lg-top">
          <div class="ck-stat"><span class="ck-k" data-k="where">Meadow</span><b class="ck-v" data-v="where">1</b></div>
          <div class="ck-stat lg-stars"><span class="ck-k">Stars</span><b class="ck-v" data-v="stars"></b></div>
          <div class="ck-stat"><span class="ck-k">Words</span><b class="ck-v" data-v="words">0</b></div>
        </div>
        <div class="ck-stage lg-stage"><canvas class="ck-hold" role="img"></canvas></div>
        <div class="lg-line"><div class="lg-said" role="list" aria-label="Your sentence"></div><button class="ck-b soft sq lg-again" type="button" data-act="again" aria-label="Start the scene again" title="Again (R)">${K.icon('restart')}</button></div>
        <div class="lg-tray" role="group" aria-label="Words"></div>`,
      head: [{ id: 'lv', icon: 'grid', title: 'Scenes', run: () => levels() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: 'Daily errand', icon: 'calendar', run: () => startDaily() },
        { label: 'Errands', icon: 'next', run: () => startErrand() },
        { label: 'Playground', icon: 'star', run: () => startPlay() }
      ],
      help: `<p>Tap words: the folk do <b>exactly</b> what you say. The last word sets them off.</p>
        <p>Get everything to its dashed ghost. Fewer words, more stars.</p>
        <p>Tap a word in your sentence to take it out. Tap the elder to hear it again.</p>
        <p>Tapping something in the picture says its word.</p>`,
      layout: () => layout(), save: () => save(),
      back() { if (G && G.line.length) { G.line = []; line(); return true; } return false; },
      keys(k) {
        if (!G) return false;
        if (/^[0-9]$/.test(k)) { const t = G.tiles[(+k + 9) % 10]; if (t) tapWord(t); return true; }
        if (k === 'Backspace' || k === 'undo') { if (G.line.length) { G.line.pop(); line(); } return true; }
        if (k === 'r') { again(); return true; }
        if (k === ' ' || k === 'Enter') { skip(); return true; }
        return false;
      }
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean, merge }), () => { if (G) { hud(); tray(); } });
    const P = K.prefs(ID, { sc: 0, help: 'two', mode: '', pl: 'tup' });
    const C = F.canvas(F.q('canvas')), stage = F.q('.lg-stage'), said = F.q('.lg-said'), trayEl = F.q('.lg-tray');
    const LP = F.loop(frame, false);
    let dims = null, bg = null, anim = null, fx = [], bubbles = [], wig = {}, idleT = 0, streak = 0, cheerT = -9, now0 = 0;
    F.onTheme(() => draw());
    const today = K.dayKey();

    // ---- a scene, the daily, an errand, the playground
    function setUp(sc, mode) {
      F.unsheet(); stopAnim();
      const L = LANG[sc.lang], W0 = world(sc);
      G = { mode, sc, L, lang: sc.lang, W0, W: W0, line: [], words: 0, over: false, demo: null, gs: goals(sc), par: sc.par || 0,
        tiles: sc.tiles.split(' ').map(m => wordFor(L, m)), fresh: freshTiles(sc), metN: 0 };
      G.metN = G.gs.filter(g => met(W0, g)).length;
      streak = 0; fx = []; bubbles = []; wig = {}; bg = null; cheerT = -9;
      F.root.dataset.lang = sc.lang;
      layout(); hud(); tray(); line();
      if (mode === 'scene' && sc.i === 0) F.coach('Tap words. The folk do what you say.', 'tap', { at: 'top' });
      if (sc.demo) F.later(() => { if (G && G.sc === sc && !G.words && !G.line.length) demo(); }, 350);
      save();
    }
    function freshTiles(sc) {                                    // the words new in this scene
      const prev = SCENES[sc.i - 1];
      if (sc.i == null || !prev || prev.lang !== sc.lang) return [];
      const was = prev.tiles.split(' ');
      return sc.tiles.split(' ').filter(m => was.indexOf(m) < 0).map(m => wordFor(LANG[sc.lang], m));
    }
    const startScene = i => { P.set('mode', ''); P.set('sc', i); setUp(SCENES[K.clamp(i, 0, SCENES.length - 1)], 'scene'); };
    const langs = () => { const o = []; WORLDS.forEach(w => { if (w.list[0].i <= D.state.at) o.push(w.lang); }); return o; };
    function startDaily() {
      const ls = langs(), lang = ls[K.hash('linguist-day:' + today) % ls.length];
      P.set('mode', 'daily'); setUp(Object.assign(errand(lang, 'day:' + today, { min: 6 }), { id: 'daily' }), 'daily');
    }
    function startErrand() {
      const ls = langs(), n = D.state.er, lang = ls[n % ls.length];
      P.set('mode', 'errand'); setUp(Object.assign(errand(lang, 'run:' + n, { min: n < 3 ? 3 : 5 }), { id: 'errand' }), 'errand');
    }
    function startPlay(lang) {
      lang = lang || (langs().indexOf(P.pl) >= 0 ? P.pl : langs()[langs().length - 1]);
      P.set('pl', lang); P.set('mode', 'play');
      const pool = POOL[lang], ws = [], spots = [0, 2, 4, 6, 7, 1, 3, 5];
      pool.place.slice(0, 3).forEach((k, i) => ws.push(k + '@' + [0, 4, 7][i]));
      pool.thing.slice(0, 3).forEach((k, i) => ws.push(k + '@' + [2, 5, 6][i]));
      pool.folk.forEach((k, i) => ws.push(k + '@' + [1, 3, 5][i]));
      const L = LANG[lang], words = Object.keys(L.w).map(t => L.w[t]).filter(m => m !== 'river' && (KIND[m] ? ws.some(x => x.split('@')[0] === m) : FOLK[m] ? pool.folk.indexOf(m) >= 0 : true));
      setUp({ id: 'play', lang, n: 8, set: ws.join(' '), tiles: words.join(' '), goal: '' }, 'play');
      void spots;
    }
    function resume() {
      const m = P.mode;
      if (m === 'daily') startDaily(); else if (m === 'errand') startErrand(); else if (m === 'play') startPlay();
      else startScene(Math.min(P.sc | 0, D.state.at));
    }
    function save() { /* the scene is kept by P.sc / P.mode; a sentence half said is let go */ }

    // ---- the top: where, the stars still to be had, words said
    function hud() {
      if (!G) return;
      const m = G.mode, w = LANG[G.lang].name;
      F.q('[data-k="where"]').textContent = m === 'scene' ? w : m === 'daily' ? 'Daily' : m === 'errand' ? 'Errand' : 'Playground';
      F.q('[data-v="where"]').textContent = m === 'scene' ? (G.sc.i - WORLDS.find(x => x.lang === G.lang).list[0].i + 1) : m === 'daily' ? w : m === 'errand' ? D.state.er + 1 : w;
      const st = F.q('.lg-stars');
      st.hidden = m === 'play';
      if (m !== 'play') {
        const s = stars(Math.max(G.words, 0), G.par), best = G.over ? s : stars(G.words + 1, G.par);
        F.q('[data-v="stars"]').innerHTML = [1, 2, 3].map(i => `<i class="lg-s${i <= (G.words ? best : 3) ? ' on' : ''}" aria-hidden="true"></i>`).join('');
        st.setAttribute('aria-label', (G.words ? best : 3) + ' stars still to be had');
      }
      F.q('[data-v="words"]').textContent = G.words;
      C.el.setAttribute('aria-label', describe());
    }
    function describe() {
      const W = G.W, name = e => (e.cls === 'folk' ? e.k[0].toUpperCase() + e.k.slice(1) : 'the ' + e.k);
      const at = {};
      W.ents.forEach(e => { if (!e.gone) (at[where(W, e)] = at[where(W, e)] || []).push(name(e) + (e.by ? ' (carried)' : '') + (e.z ? ' (asleep)' : '') + (e.br ? ' (a crossing)' : '')); });
      const want = G.gs.map(g => (FOLK[g.k] ? g.k : (g.n > 1 ? g.n + ' ' + g.k : 'the ' + g.k)) + ' at spot ' + (g.p + 1) + (met(W, g) ? ' (done)' : ''));
      return Object.keys(at).sort((a, b) => a - b).map(p => 'Spot ' + (+p + 1) + ': ' + at[p].join(', ')).join('. ') + (want.length ? '. Wanted: ' + want.join(', ') : '');
    }

    // ---- the words: tiles below, the sentence above them
    function picOn(t) {
      const h = P.help;
      if (h === 'never') return false;
      if (h === 'now' || G.mode === 'play') return true;
      return ((D.state.u[G.lang] || {})[t] || 0) >= 2;
    }
    function tray() {
      if (!G) return;
      const lx = lex(G.L);
      trayEl.innerHTML = G.tiles.map((t, i) => {
        const e = lx[t], cls = 'lg-t' + (e.c === 'V' ? ' v' : e.c === 'S' ? ' s' : '') + (G.fresh.indexOf(t) >= 0 ? ' new' : '');
        return `<button type="button" class="${cls}" data-i="${i}" aria-label="${K.esc(t)}${picOn(t) ? ', ' + K.esc(e.m) : ''}">${gsvg(t)}<b>${K.esc(t)}</b>${picOn(t) ? '<canvas class="lg-pic" aria-hidden="true"></canvas>' : ''}</button>`;
      }).join('');
      F.qa('.lg-t .lg-pic').forEach(cv => { const b = cv.closest('.lg-t'); pic(cv, G.tiles[+b.dataset.i]); });
      G.fresh = [];                                              // they pop in once
    }
    function gsvg(t) {
      const q = glyph(G.lang, t), h = 22;
      return `<svg class="lg-gy" viewBox="0 0 ${q.w} 32" width="${q.w * h / 32}" height="${h}" aria-hidden="true">${q.p.map(p => `<path d="${p.d}"${p.fill ? ' class="f"' : ''}/>`).join('')}</svg>`;
    }
    function line() {
      said.innerHTML = G.line.map((t, i) => `<button type="button" class="lg-c${lex(G.L)[t] && lex(G.L)[t].c === 'S' ? ' s' : ''}" data-j="${i}" aria-label="Take out ${K.esc(t)}">${K.esc(t)}</button>`).join('');
      F.q('.lg-again').disabled = !G.words && !G.line.length && !G.demo;
    }
    F.on(trayEl, 'click', e => { const b = e.target.closest('.lg-t'); if (b) tapWord(G.tiles[+b.dataset.i], b); });
    F.on(said, 'click', e => { const b = e.target.closest('.lg-c'); if (!b) return; G.line.splice(+b.dataset.j, 1); F.play('slide'); line(); });
    F.acts({ again: () => again() });

    function tapWord(t, btn) {
      if (!G) return;
      if (G.over && G.mode !== 'play') return;
      if (G.demo) endDemo();
      const e = lex(G.L)[t]; if (!e) return;
      btn = btn || F.q('.lg-t[data-i="' + G.tiles.indexOf(t) + '"]');
      if (btn) { btn.classList.remove('hit'); void btn.offsetWidth; btn.classList.add('hit'); btn.classList.remove('new'); }
      G.line.push(t);
      if (e.c === 'V') { fire(); return; }
      if (F.soundOn) babble(t, Object.assign({ loud: 0.4 }, G.L.voice)); else F.play('tap');
      line();
      // the thing named wiggles and the folk look at it
      if (e.c === 'N') {
        const ws = G.W.ents.filter(x => x.k === e.m && !x.gone), now = performance.now() / 1000;
        ws.forEach(x => { wig[x.id] = now; });
        G.look = ws.length ? where(G.W, ws[0]) : null; G.lookT = now;
        go();
      }
    }
    // a whole sentence: said aloud, then done at once
    function fire() {
      if (anim) finishAnim();
      const toks = G.line.slice(), from = snapOf(G.W); G.line = []; line();
      const r = act(G.W, G.L, toks);
      G.words += toks.length;
      bubbles = [{ who: 'you', toks, t: 0, life: 1.6 + toks.length * 0.15 }];
      if (F.soundOn) babble(toks.join(' '), Object.assign({ loud: 0.45 }, G.L.voice));
      // words used rightly in a sentence that did something: twice, and their picture comes
      if (r.did && G.mode !== 'play') {
        const u = D.state.u[G.lang] = D.state.u[G.lang] || {};
        let more = false;
        new Set(r.pr.used.map(i => toks[i])).forEach(t => { if (G.tiles.indexOf(t) >= 0) { u[t] = Math.min(99, (u[t] || 0) + 1); if (u[t] === 2) more = true; } });
        D.save(); if (more) F.later(() => tray(), 700);
      }
      F.coach.done();
      G.W = r.W;
      const metN = G.gs.filter(g => met(G.W, g)).length;
      if (metN > G.metN) streak++; else if (!r.did) streak = 0;
      G.gain = metN > G.metN; G.metN = metN;
      if (G.mode !== 'play' && won(G.W, G.gs)) G.over = true;
      play(r.beats, () => after(r), from);
      hud();
    }
    function after(r) {
      if (!G) return;
      if (G.gain && !G.over) F.play('coin', { up: Math.min(12, streak * 2) });
      if (!r.did && !r.beats.some(b => b.fx.some(f => /shrug|strain|huff|zzz|bump/.test(f.k)))) F.play('tock');
      if (G.over) win();
    }
    function again() {
      if (!G) return;
      if (G.demo) { endDemo(); return; }
      if (!G.words && !G.line.length) return;
      stopAnim(); G.W = G.W0; G.words = 0; G.line = []; G.over = false; G.metN = G.gs.filter(g => met(G.W0, g)).length; streak = 0; fx = []; bubbles = [];
      F.unsheet(); F.play('slide'); hud(); line(); go();
    }
    function skip() { if (G && G.demo) endDemo(); else if (anim) finishAnim(); }

    // ---- the elder says something new: it happens, then the world winds back
    function demo() {
      if (!G || !G.sc.demo) return;
      stopAnim();
      const toks = G.sc.demo.split(' ').map(m => wordFor(G.L, m)), r = act(G.W0, G.L, toks);
      G.W = G.W0; G.demo = { toks };
      bubbles = [{ who: 'elder', toks, t: 0, life: 2.6 }];
      if (F.soundOn) babble(toks.join(' '), Object.assign({ loud: 0.45 }, G.L.voice, { pitch: G.L.voice.pitch * 0.8 }));
      F.qa('.lg-t').forEach(b => { if (toks.indexOf(G.tiles[+b.dataset.i]) >= 0) { b.classList.remove('heard'); void b.offsetWidth; b.classList.add('heard'); } });
      line();
      play([{ d: 0.5, s: snapOf(G.W0), fx: [] }].concat(r.beats), () => { if (G && G.demo) F.later(() => endDemo(), 450); }, snapOf(G.W0));
    }
    function endDemo() {
      if (!G || !G.demo) return;
      const from = anim ? cur() : snapOf(G.W0);
      G.demo = null; stopAnim(); G.W = G.W0;
      // wind back: a quick rewind to how it was
      anim = { list: [{ d: K.still() ? 0.01 : 0.32, s: snapOf(G.W0), fx: [{ k: 'rewind', ids: [] }] }], i: 0, t: 0, from, done: null };
      bubbles = bubbles.filter(b => b.who !== 'elder');
      F.play('slide'); line(); go();
    }

    // ---- winning
    function win() {
      cheerT = performance.now() / 1000; go();
      const s = stars(G.words, G.par), sc = G.sc;
      F.play('win');
      if (G.mode === 'scene') {
        const best = D.state.wd[sc.id], better = !best || G.words < best;
        D.state.st[sc.id] = Math.max(D.state.st[sc.id] || 0, s); if (better) D.state.wd[sc.id] = G.words;
        if (sc.i + 1 > D.state.at) D.state.at = Math.min(SCENES.length - 1, sc.i + 1);
        D.save();
        const last = sc.i === SCENES.length - 1;
        F.later(() => { if (!G || G.sc !== sc) return; F.result({ title: LANG[sc.lang].name + ' ' + (sc.i - WORLDS.find(x => x.lang === sc.lang).list[0].i + 1) + (sc.rescue ? ' · rescued' : ''), stars: s, party: s === 3,
          rows: [['Words', G.words, better && !!best], ['Fewest', G.par]],
          buttons: [{ label: 'Again', icon: 'restart', run: () => { again(); } }, last ? { label: 'Errands', go: true, icon: 'next', run: () => startErrand() } : { label: 'Next', go: true, icon: 'next', run: () => startScene(sc.i + 1) }] }); }, K.still() ? 50 : 650);
      } else if (G.mode === 'daily') {
        D.state.d[today] = Math.max(D.state.d[today] || 0, s); D.save();
        K.daily(ID, '★'.repeat(s) + ' · ' + K.plural(G.words, 'word'), { day: today });
        F.later(() => F.result({ title: 'Daily errand done', stars: s, party: s === 3, rows: [['Words', G.words], ['Fewest', G.par], ['Streak', K.plural(K.streak(D.state.d, today).cur, 'day')]],
          buttons: [{ label: 'Again', icon: 'restart', run: () => { again(); } }, { label: 'Errands', go: true, icon: 'next', run: () => startErrand() }] }), K.still() ? 50 : 650);
      } else if (G.mode === 'errand') {
        D.state.er++; D.save();
        F.later(() => F.result({ title: 'Errand ' + D.state.er + ' done', stars: s, party: s === 3, rows: [['Words', G.words], ['Fewest', G.par]],
          buttons: [{ label: 'Scenes', icon: 'grid', run: () => { levels(); return false; } }, { label: 'Next', go: true, icon: 'next', run: () => startErrand() }] }), K.still() ? 50 : 650);
      }
    }

    // ---- sheets
    function levels() {
      const at = D.state.at;
      const html = `<div class="lg-modes">
          <button type="button" class="ck-b soft" data-m="daily">${K.icon('calendar')}Daily${D.state.d[today] ? ' ' + K.stars(D.state.d[today]) : ''}</button>
          <button type="button" class="ck-b soft" data-m="errand">${K.icon('next')}Errands</button>
          <button type="button" class="ck-b soft" data-m="play">${K.icon('star')}Playground</button></div>` +
        WORLDS.map(w => {
          const got = w.list.reduce((a, s) => a + (D.state.st[s.id] || 0), 0);
          return `<div class="lg-chap"><b>${w.name}</b><span>${got} of ${w.list.length * 3} ★</span></div><div class="ck-cells">` + w.list.map((s, j) => {
            const st = D.state.st[s.id], locked = s.i > at;
            return `<button class="ck-cell${st ? ' done' : ''}${s.rescue ? ' fin' : ''}" data-n="${s.i}"${G && G.mode === 'scene' && G.sc === s ? ' aria-current="true"' : ''}${locked ? ' disabled' : ''} aria-label="${w.name} ${j + 1}${s.rescue ? ', rescue' : ''}">${j + 1}${st ? K.stars(st) : locked ? K.icon('lock') : ''}</button>`;
          }).join('') + '</div>';
        }).join('');
      const s = F.sheet({ title: 'Scenes', html, cls: 'lg-lv' });
      s.body.addEventListener('click', e => {
        const b = e.target.closest('[data-n]'), m = e.target.closest('[data-m]');
        if (b) startScene(+b.dataset.n);
        else if (m) { if (m.dataset.m === 'daily') startDaily(); else if (m.dataset.m === 'errand') startErrand(); else startPlay(); }
      });
      const here = s.q('[aria-current]') || s.q('[data-n="' + at + '"]'); if (here) here.scrollIntoView({ block: 'center' });
    }
    function settings() {
      const s = F.sheet({ title: 'Settings', html: '<div class="lg-set"></div>', cls: 'lg-sets' }), box = s.q('.lg-set');
      box.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => F.setSound(v) }));
      box.append(K.el('div', { class: 'lg-srow' }, [K.el('span', {}, 'Pictures under words'), K.seg({ options: [['now', 'At once'], ['two', 'After two'], ['never', 'Never']], value: P.help, onChange: v => { P.set('help', v); tray(); } })]));
      if (langs().length > 1 || G.mode === 'play') box.append(K.el('div', { class: 'lg-srow' }, [K.el('span', {}, 'Playground'), K.seg({ options: langs().map(l => [l, LANG[l].name]), value: G.mode === 'play' ? G.lang : P.pl, onChange: v => { startPlay(v); } })]));
      box.append(K.el('button', { type: 'button', class: 'ck-b no lg-reset', onclick: async () => {
        if (!(await F.confirm({ title: 'Start over?', text: 'All stars and pictures are wiped.', ok: 'Start over', no: true }))) return;
        D.state = clean({}); D.save(); P.set('sc', 0); P.set('mode', ''); startScene(0);
      } }, 'Start over'));
    }

    // =========================================================================
    // Animation: beats from the rules, played one after another; a tap plays them to the end
    // =========================================================================
    function play(list, done, from) {
      anim = { list, i: 0, t: 0, from: from || cur() || snapOf(G.W), done };
      if (K.still()) { finishAnim(); return; }
      startBeat(); go();
    }
    let lastSnap = null;
    function cur() { return anim ? (anim.i < anim.list.length ? anim.list[anim.i].s : anim.list[anim.list.length - 1].s) : lastSnap; }
    function startBeat() {
      const b = anim.list[anim.i]; if (!b) return;
      b.fx.forEach(f => effect(f, b));
    }
    function frame(dt) {
      const now = performance.now() / 1000;
      if (anim) {
        anim.t += dt;
        while (anim && anim.t >= anim.list[anim.i].d) {
          anim.t -= anim.list[anim.i].d; anim.from = anim.list[anim.i].s; anim.i++;
          if (anim.i >= anim.list.length) { const d = anim.done; lastSnap = anim.from; anim = null; if (d) d(); break; }
          startBeat();
        }
      }
      fx = fx.filter(p => { p.t += dt; if (p.vx != null) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 600) * dt; } return p.t < p.life; });
      bubbles.forEach(b => { b.t += dt; }); bubbles = bubbles.filter(b => b.t < b.life);
      draw(now);
      if (!anim && !fx.length && !bubbles.length && now > idleT) LP.stop();
    }
    function go() { idleT = performance.now() / 1000 + 2.5; LP.start(); }
    function finishAnim() {
      if (!anim) return;
      const a = anim; anim = null;
      for (let i = a.i + 1; i < a.list.length; i++) a.list[i].fx.forEach(f => { if (/strain|huff|shrug|splash|bridge|wake|zzz/.test(f.k)) effect(f, a.list[i], true); });
      lastSnap = a.list[a.list.length - 1].s;
      if (a.done) a.done();
      draw();
    }
    function stopAnim() { anim = null; lastSnap = null; }
    // what a beat does besides moving: sounds, puffs, little signs over heads
    function effect(f, b, quiet) {
      const now = performance.now() / 1000;
      const ids = f.ids || [];
      const say = (txt, k) => ids.forEach((id, j) => { const e = ent(id); if (e && e.cls === 'folk') fx.push({ k: 'sign', id, txt, t: -j * 0.06, life: 1.1, kind: k }); });
      if (f.k === 'walk' && !quiet) { if (Math.random() < 0.5) F.play('tick', { loud: 0.4 }); }
      else if (f.k === 'pick') { F.play('pick'); puff(ids[0], 4); }
      else if (f.k === 'put') { F.play('put'); puff(ids[0], 7); }
      else if (f.k === 'strain') { F.play('bad'); say('!', 'strain'); shake(5); }
      else if (f.k === 'splash') { F.play('pour'); splash(f.p); }
      else if (f.k === 'bridge') { F.play('thud'); splash(f.p); shake(4); }
      else if (f.k === 'bump') { F.play('thud', { loud: 0.6 }); say('?', 'bump'); }
      else if (f.k === 'shrug') { say('?', 'shrug'); if (F.soundOn) babble('eh', Object.assign({}, G.L.voice, { ask: 1, loud: 0.3 })); }
      else if (f.k === 'huff') { say('hmph', 'huff'); if (F.soundOn) babble('hm', Object.assign({}, G.L.voice, { pitch: 120, loud: 0.35 })); }
      else if (f.k === 'zzz') say('z', 'zzz');
      else if (f.k === 'nod') say('♥', 'nod');
      else if (f.k === 'wake') { F.play('pop'); say('!', 'wake'); }
      void now;
    }
    function shake(px) { if (!K.still()) G.shake = { t: performance.now() / 1000, px }; }
    const ent = id => G.W0.ents.find(e => e.id === id);
    function puff(id, n) {
      if (K.still() || !dims) return;
      const p = pts(cur() || snapOf(G.W))[idx(id)]; if (!p) return;
      for (let i = 0; i < n; i++) fx.push({ k: 'dust', x: p.x + (Math.random() - 0.5) * dims.unit * 0.5, y: p.y - 2, vx: (Math.random() - 0.5) * 60, vy: -30 - Math.random() * 40, g: 120, r: 2 + Math.random() * 3, t: 0, life: 0.45 });
    }
    function splash(p) {
      if (K.still() || !dims) return;
      for (let i = 0; i < 14; i++) fx.push({ k: 'drop', x: sx(p) + (Math.random() - 0.5) * dims.unit * 0.4, y: sy(p) - dims.unit * 0.1, vx: (Math.random() - 0.5) * 160, vy: -120 - Math.random() * 160, r: 2 + Math.random() * 2.5, t: 0, life: 0.7 });
    }
    const idx = id => G.W0.ents.findIndex(e => e.id === id);

    // =========================================================================
    // Where everything stands
    // =========================================================================
    function layout() {
      const w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h || !G) return;
      C.size(w, h);
      // one row of spots; on a tall stage the path snakes back along a second row, nearer, so everything is bigger
      const n = G.W0.n, rows = h > w * 0.9 && n >= 4 ? 2 : 1, per = Math.ceil(n / rows), gaps = Math.max(1, per - 1);
      let m = Math.max(24, w * 0.06), step = (w - 2 * m) / gaps, unit = Math.min(step * (rows > 1 ? 0.95 : 1.2), h * (rows > 1 ? 0.2 : 0.3), 104);
      if (m < unit * 0.62) { m = unit * 0.62; step = (w - 2 * m) / gaps; unit = Math.min(step * (rows > 1 ? 0.95 : 1.2), h * (rows > 1 ? 0.2 : 0.3), 104); }
      const X = [], Y = [];
      let base, mid;
      if (rows === 1) {
        const zig = Math.min(unit * 0.3, h * 0.05) * (step < unit ? 1 : 0.4);
        base = Math.min(h - unit * 0.95 - zig, Math.max(h * 0.58, h - unit * 1.7)); mid = 1e9;
        for (let p = 0; p < n; p++) { X.push(m + p * step); Y.push(base + (p % 2 ? zig : -zig)); }
      } else {
        const y1 = h - unit * 0.72, y0 = Math.max(unit * 2.25, y1 - unit * 2.35);
        base = y0; mid = (y0 + y1) / 2;
        for (let p = 0; p < n; p++) { if (p < per) { X.push(m + p * step); Y.push(y0); } else { X.push(m + (per - 1 - (p - per)) * step); Y.push(y1); } }
      }
      dims = { w, h, m, n, unit, step, base, rows, mid, X, Y };
      bg = null; draw();
    }
    const sx = p => dims.X[K.clamp(Math.round(p), 0, dims.n - 1)];
    const sy = p => dims.Y[K.clamp(Math.round(p), 0, dims.n - 1)];
    const rowOf = y => (y > dims.mid ? 1 : 0);
    const folkH = k => dims.unit * SHAPE[(FOLK[k] || {}).shape || 'round'][0];
    const thingH = k => dims.unit * ({ stone: 0.7, bell: 0.7, lamp: 0.6, lamb: 0.45, basket: 0.5, jar: 0.5, log: 0.3, key: 0.25, pear: 0.36, fish: 0.3 }[k] || 0.5);
    const placeH = k => dims.unit * ({ hut: 1.5, well: 1.3, tree: 1.6, pen: 0.6, kiln: 1.2, tower: 2.1, cave: 1.1, shrine: 1.05, cart: 0.65, dock: 0.2, river: 0.1 }[k] || 1);
    // a snapshot → screen points by entity index: { x, y, up (carried), s (scale), br (in the water) }
    function pts(snap) {
      const E = G.W0.ents, out = [], at = {};
      E.forEach((e, i) => { const s = snap[i]; if (!s || s[1] != null || s[3]) return; (at[s[0]] = at[s[0]] || []).push(i); });
      Object.keys(at).forEach(p => {
        const list = at[p], x0 = sx(+p), y0 = sy(+p);
        const places = list.filter(i => E[i].cls === 'place' && E[i].k !== 'river' && !snap[i][4]), front = list.filter(i => E[i].cls !== 'place' && !snap[i][4]);
        list.forEach(i => { if (E[i].k === 'river' || snap[i][4]) out[i] = { x: x0, y: y0, br: snap[i][4], s: 1 }; });
        places.forEach((i, k) => { out[i] = { x: x0 + (k - (places.length - 1) / 2) * dims.unit * 0.7, y: y0 - dims.unit * 0.12, s: places.length > 1 ? 0.8 : 0.94, place: 1 }; });
        const things = front.filter(i => E[i].cls !== 'folk'), folk = front.filter(i => E[i].cls === 'folk');
        const row = things.concat(folk), gap = Math.min(dims.unit * 0.5, dims.step * 0.9 / Math.max(1, row.length));
        row.forEach((i, k) => { out[i] = { x: x0 + (k - (row.length - 1) / 2) * gap + (places.length && E[i].cls !== 'folk' ? 0 : 0), y: y0 + (E[i].cls === 'folk' ? dims.unit * 0.06 : dims.unit * 0.1), s: 1 }; });
      });
      for (let pass = 0; pass < 3; pass++) E.forEach((e, i) => {
        const s = snap[i]; if (!s || s[1] == null || s[3]) return;
        const hs = (s[6] || [s[1]]).map(id => out[idx(id)]).filter(Boolean); if (!hs.length) return;
        const c = hs.reduce((a, q) => ({ x: a.x + q.x / hs.length, y: Math.min(a.y, q.y) }), { x: 0, y: 1e9 });
        const carrier = E[idx(s[1])], top = c.y - folkH(carrier.k) - dims.unit * 0.04;
        const stacked = E.filter((f, j) => j < i && snap[j] && snap[j][1] === s[1] && !snap[j][3]).length;
        out[i] = { x: c.x, y: top - stacked * dims.unit * 0.3, up: 1, s: e.cls === 'place' ? 0.55 : e.k === 'lamp' ? 0.8 : 0.9 };
      });
      return out;
    }

    // =========================================================================
    // Drawing
    // =========================================================================
    function draw(now) {
      if (!G || !dims) return;
      now = now || performance.now() / 1000;
      const g = C.clear(), look = LOOK[G.lang], E = G.W0.ents;
      g.save();
      if (G.shake && now - G.shake.t < 0.25) { const k = 1 - (now - G.shake.t) / 0.25; g.translate(Math.sin(now * 90) * G.shake.px * k, Math.cos(now * 70) * G.shake.px * 0.4 * k); }
      g.drawImage(background(look), 0, 0, dims.w, dims.h);
      const b = anim && anim.list[anim.i], k = b ? Math.min(1, anim.t / Math.max(0.01, b.d)) : 1;
      const sa = anim ? anim.from : cur() || snapOf(G.W), sb = b ? b.s : sa;
      const walkBeat = b && b.fx.some(f => f.k === 'walk'), kk = walkBeat ? k : ease(k);
      const pa = pts(sa), pb = pts(sb), P2 = [];
      E.forEach((e, i) => {
        const A = pa[i] || pb[i], B = pb[i] || pa[i]; if (!A || !B) return;
        P2[i] = { x: lerp(A.x, B.x, kk), y: lerp(A.y, B.y, kk), s: lerp(A.s || 1, B.s || 1, kk), up: B.up, br: B.br, moving: Math.abs(B.x - A.x) > 1 && k < 1, dx: B.x - A.x };
        if (A.up !== B.up && e.cls !== 'folk') P2[i].y -= Math.sin(k * Math.PI) * dims.unit * 0.25;
      });
      G.P2 = P2;
      const vis = i => sb[i] && !sb[i][3] && (!sa[i] || !sa[i][3] || k > 0.5);
      // back row first; in a row: water, crossings, places, ghosts, things, folk, what is carried
      const items = [];
      E.forEach((e, i) => {
        const q = P2[i]; if (!q || (!vis(i) && e.k !== 'river')) return;
        const t = e.k === 'river' ? 0 : q.br ? 1 : q.up ? 5 : e.cls === 'place' ? 2 : e.cls === 'folk' ? 4 : 3;
        items.push([rowOf(q.up ? q.y + folkH('nib') : q.y) * 10 + t, q.y, () => {
          if (t === 0) { g.save(); g.translate(q.x, q.y); water(g, dims.unit, now); g.restore(); }
          else if (t === 1) crossing(g, e, q);
          else if (e.cls === 'place') placeAt(g, e, q, now);
          else drawEnt(g, i, q, sb, now, b);
        }]);
      });
      const darkness = G.W0.dark.some(Boolean);
      if (!darkness) G.gs.forEach((q, gi) => items.push([rowOf(sy(q.p)) * 10 + 2.5, sy(q.p), () => ghost(g, q, gi, now)]));
      items.sort((a, c) => a[0] - c[0] || a[1] - c[1]).forEach(x => x[2]());
      dark(g, sb, P2, now);
      if (darkness) G.gs.forEach((q, gi) => ghost(g, q, gi, now));
      elder(g, now);
      fx.forEach(p => particle(g, p, P2, now));
      bubbles.forEach(q => speech(g, q, now));
      if (cheerT > 0 && now - cheerT < 1.2 && !K.still()) sparkle(g, now - cheerT);
      g.restore();
      G.drawn = { sb, P2 };
    }

    function background(look) {
      if (bg && bg.w === dims.w && bg.h === dims.h && bg.lang === G.lang) return bg.cv;
      const dpr = Math.min(2, window.devicePixelRatio || 1), cv = document.createElement('canvas');
      cv.width = Math.round(dims.w * dpr); cv.height = Math.round(dims.h * dpr);
      const g = cv.getContext('2d'); g.scale(dpr, dpr);
      const w = dims.w, h = dims.h, r = K.rng(G.lang + 'bg'), hush = G.lang === 'hush';
      const sky = g.createLinearGradient(0, 0, 0, h * 0.7);
      sky.addColorStop(0, look.sky[0]); sky.addColorStop(1, look.sky[1]);
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      if (!hush) {
        g.fillStyle = 'rgba(255,252,240,.7)';
        for (let i = 0; i < 3; i++) cloud(g, w * (0.15 + i * 0.33 + r() * 0.1), h * (0.1 + r() * 0.12), Math.min(h, w) * (0.04 + r() * 0.02));
        g.fillStyle = 'rgba(255,236,170,.9)'; g.beginPath(); g.arc(w * 0.86, h * 0.13, Math.min(h, w) * 0.045, 0, 7); g.fill();
      } else {
        g.fillStyle = '#2d2823';
        g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h * 0.12);
        for (let x = w; x >= 0; x -= w / 14) g.lineTo(x, h * (0.12 + r() * 0.1));
        g.closePath(); g.fill();
        g.fillStyle = 'rgba(160,220,200,.5)'; for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(r() * w, h * (0.25 + r() * 0.3), 1 + r() * 1.5, 0, 7); g.fill(); }
      }
      const hz = dims.base - dims.unit * 0.9;
      look.hills.forEach((c, i) => {
        const rise = Math.max(dims.unit * (2.3 - i * 0.62), (hz - h * 0.3) * (1 - i * 0.28)), top = Math.max(h * 0.18, hz - rise), amp = Math.max(dims.unit * (0.75 - i * 0.14), rise * 0.28);
        const path = new Path2D(); path.moveTo(0, h);
        const n = 5 + i * 2; let prevx = 0, prevy = top + amp * (r() - 0.5);
        path.lineTo(0, prevy);
        for (let j = 1; j <= n; j++) { const x = (w * j) / n, y = top + amp * (r() - 0.5) * 2; path.quadraticCurveTo((prevx + x) / 2, Math.min(prevy, y) - amp * 0.6, x, y); prevx = x; prevy = y; }
        path.lineTo(w, h); path.closePath();
        paper(g, path, c, 2.5);
      });
      const gp = new Path2D(); gp.moveTo(0, h); gp.lineTo(0, hz + dims.unit * 0.1);
      gp.bezierCurveTo(w * 0.3, hz - dims.unit * 0.08, w * 0.7, hz + dims.unit * 0.18, w, hz); gp.lineTo(w, h); gp.closePath();
      paper(g, gp, look.ground, 3);
      // the path: through every spot, out of the picture at both ends
      const pp = new Path2D(), X = dims.X, Y = dims.Y, last = dims.n - 1, out = dims.rows > 1 ? -1 : 1;
      pp.moveTo(0, Y[0]);
      for (let p = 0; p <= last; p++) {
        if (p && Y[p] !== Y[p - 1]) { const ex = X[p] + dims.step * 0.55; pp.bezierCurveTo(ex, Y[p - 1], ex, Y[p], X[p], Y[p]); }
        else if (p) { const cx = (X[p - 1] + X[p]) / 2; pp.quadraticCurveTo(cx, (Y[p - 1] + Y[p]) / 2 + (p % 2 ? 2 : -2), X[p], Y[p]); }
        else pp.lineTo(X[0], Y[0]);
      }
      pp.lineTo(out > 0 ? w : 0, Y[last]);
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.strokeStyle = K.mix(look.path, '#000000', 0.2); g.lineWidth = dims.unit * 0.42 + 2; g.stroke(pp);
      g.strokeStyle = look.path; g.lineWidth = dims.unit * 0.42; g.stroke(pp);
      for (let p = 0; p < dims.n; p++) { g.fillStyle = K.mix(look.path, '#000000', 0.1); g.beginPath(); g.ellipse(sx(p), sy(p) + dims.unit * 0.03, dims.unit * 0.22, dims.unit * 0.06, 0, 0, 7); g.fill(); }
      g.strokeStyle = K.mix(look.ground, '#000000', 0.25); g.lineWidth = 1;
      for (let i = 0; i < 40; i++) { const x = r() * w, y = dims.base + dims.unit * 0.3 + r() * Math.max(0, h - dims.base); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 2, y - 5); g.moveTo(x, y); g.lineTo(x + 2, y - 6); g.stroke(); }
      g.fillStyle = hush ? 'rgba(255,255,255,.025)' : 'rgba(80,60,30,.035)';
      for (let i = 0; i < 500; i++) g.fillRect(r() * w, r() * h, 1.2, 1.2);
      bg = { w: dims.w, h: dims.h, lang: G.lang, cv };
      return cv;
    }
    function paper(g, path, fill, lift) {
      g.save(); g.translate(0, lift || 2.5); g.fillStyle = 'rgba(40,28,16,.18)'; g.fill(path); g.restore();
      g.fillStyle = fill; g.fill(path);
      g.strokeStyle = K.alpha(INK, 0.55); g.lineWidth = 1.4; g.lineJoin = 'round'; g.stroke(path);
    }
    function cloud(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, 7); g.arc(x + r * 1.1, y + r * 0.2, r * 0.8, 0, 7); g.arc(x - r * 1.1, y + r * 0.25, r * 0.7, 0, 7); g.fill(); }
    const ink = (g, wdt) => { g.strokeStyle = INK; g.lineWidth = wdt || Math.max(1.3, (dims ? dims.unit : 50) * 0.028); g.lineJoin = 'round'; g.lineCap = 'round'; };
    function cut(g, fill, lift) { g.save(); g.translate(0, lift == null ? 2 : lift); g.fillStyle = 'rgba(40,28,16,.2)'; g.fill(); g.restore(); g.fillStyle = fill; g.fill(); ink(g); g.stroke(); }
    const same = c => c;

    // ---- places
    const LM = {
      well(g, u, dk) {
        g.beginPath(); g.rect(-u * 0.36, -u * 0.5, u * 0.72, u * 0.5); cut(g, dk('#b9b2a4'));
        g.strokeStyle = K.alpha(INK, 0.35); g.lineWidth = 1; for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(-u * 0.36, -u * 0.17 * i); g.lineTo(u * 0.36, -u * 0.17 * i); g.stroke(); }
        g.beginPath(); g.moveTo(-u * 0.3, -u * 0.5); g.lineTo(-u * 0.3, -u * 1.05); g.moveTo(u * 0.3, -u * 0.5); g.lineTo(u * 0.3, -u * 1.05); ink(g); g.stroke();
        g.beginPath(); g.moveTo(-u * 0.48, -u * 1); g.lineTo(0, -u * 1.32); g.lineTo(u * 0.48, -u * 1); g.closePath(); cut(g, dk('#a4553f'));
        g.beginPath(); g.moveTo(0, -u * 1); g.lineTo(0, -u * 0.62); g.strokeStyle = INK; g.lineWidth = 1; g.stroke();
        g.beginPath(); g.rect(-u * 0.07, -u * 0.64, u * 0.14, u * 0.12); cut(g, dk('#8a6a46'), 1);
      },
      hut(g, u, dk) {
        g.beginPath(); g.rect(-u * 0.55, -u * 0.8, u * 1.1, u * 0.8); cut(g, dk('#ead9b4'));
        g.beginPath(); g.moveTo(-u * 0.72, -u * 0.74); g.quadraticCurveTo(-u * 0.2, -u * 1.5, 0, -u * 1.5); g.quadraticCurveTo(u * 0.2, -u * 1.5, u * 0.72, -u * 0.74); g.closePath(); cut(g, dk('#c99b55'));
        g.strokeStyle = K.alpha(INK, 0.3); g.lineWidth = 1; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-u * 0.5 + i * u * 0.12, -u * 0.86 - i * u * 0.12); g.lineTo(u * 0.5 - i * u * 0.12, -u * 0.86 - i * u * 0.12); g.stroke(); }
        g.beginPath(); g.moveTo(-u * 0.16, 0); g.lineTo(-u * 0.16, -u * 0.42); g.arc(0, -u * 0.42, u * 0.16, Math.PI, 0); g.lineTo(u * 0.16, 0); cut(g, dk('#7a5233'), 0);
        g.beginPath(); g.rect(u * 0.26, -u * 0.6, u * 0.18, u * 0.16); cut(g, dk('#f7e08a'), 0);
      },
      tree(g, u, dk) {
        g.beginPath(); g.moveTo(-u * 0.1, 0); g.lineTo(-u * 0.07, -u * 0.8); g.lineTo(u * 0.07, -u * 0.8); g.lineTo(u * 0.1, 0); g.closePath(); cut(g, dk('#8a6240'));
        g.beginPath(); g.arc(-u * 0.24, -u * 1.02, u * 0.32, 0, 7); g.moveTo(u * 0.56, -u * 1.05); g.arc(u * 0.24, -u * 1.05, u * 0.32, 0, 7); g.moveTo(u * 0.36, -u * 1.36); g.arc(0, -u * 1.36, u * 0.36, 0, 7); cut(g, dk('#6f9d54'));
        g.fillStyle = dk('#d9573f'); [[-0.3, -1.1], [0.2, -1.3], [0.32, -0.98]].forEach(q => { g.beginPath(); g.arc(q[0] * u, q[1] * u, u * 0.045, 0, 7); g.fill(); });
      },
      pen(g, u, dk) {
        ink(g); g.lineWidth = Math.max(1.5, u * 0.04);
        g.strokeStyle = INK;
        [-0.5, -0.17, 0.17, 0.5].forEach(x => { g.beginPath(); g.rect(x * u - u * 0.04, -u * 0.55, u * 0.08, u * 0.55); cut(g, dk('#c39a66'), 1); });
        g.beginPath(); g.rect(-u * 0.56, -u * 0.42, u * 1.12, u * 0.07); cut(g, dk('#d8b07a'), 1);
        g.beginPath(); g.rect(-u * 0.56, -u * 0.2, u * 1.12, u * 0.07); cut(g, dk('#d8b07a'), 1);
      },
      river(g, u, dk, o) { water(g, u, dk, o, 0.6); },
      kiln(g, u, dk, o) {
        g.beginPath(); g.moveTo(-u * 0.62, 0); g.bezierCurveTo(-u * 0.62, -u * 1.1, u * 0.62, -u * 1.1, u * 0.62, 0); g.closePath(); cut(g, dk('#c77b52'));
        g.beginPath(); g.rect(u * 0.18, -u * 1.25, u * 0.16, u * 0.5); cut(g, dk('#9e5a3b'));
        g.beginPath(); g.moveTo(-u * 0.2, 0); g.lineTo(-u * 0.2, -u * 0.3); g.arc(0, -u * 0.3, u * 0.2, Math.PI, 0); g.lineTo(u * 0.2, 0); g.closePath();
        const fl = 0.75 + 0.25 * Math.sin((o.now || 0) * 7); cut(g, dk(K.mix('#f6a33a', '#ffd36a', fl)), 0);
        g.strokeStyle = K.alpha(INK, 0.3); g.lineWidth = 1; [-0.4, 0, 0.4].forEach(x => { g.beginPath(); g.moveTo(x * u, -u * 0.62); g.lineTo(x * u + u * 0.1, -u * 0.5); g.stroke(); });
      },
      tower(g, u, dk) {
        g.beginPath(); g.moveTo(-u * 0.34, 0); g.lineTo(-u * 0.26, -u * 1.7); g.lineTo(u * 0.26, -u * 1.7); g.lineTo(u * 0.34, 0); g.closePath(); cut(g, dk('#c8bfb0'));
        g.beginPath(); g.moveTo(-u * 0.36, -u * 1.7); g.lineTo(0, -u * 2.15); g.lineTo(u * 0.36, -u * 1.7); g.closePath(); cut(g, dk('#6c4f8f'));
        g.beginPath(); g.rect(-u * 0.14, -u * 1.55, u * 0.28, u * 0.32); cut(g, dk('#3e3546'), 0);
        g.beginPath(); g.moveTo(-u * 0.1, -u * 1.26); g.quadraticCurveTo(-u * 0.1, -u * 1.48, 0, -u * 1.48); g.quadraticCurveTo(u * 0.1, -u * 1.48, u * 0.1, -u * 1.26); g.closePath(); cut(g, dk('#d19a45'), 0);
        g.beginPath(); g.moveTo(-u * 0.12, 0); g.lineTo(-u * 0.12, -u * 0.36); g.arc(0, -u * 0.36, u * 0.12, Math.PI, 0); g.lineTo(u * 0.12, 0); cut(g, dk('#5b4636'), 0);
      },
      cave(g, u, dk) {
        g.beginPath(); g.moveTo(-u * 0.75, 0); g.bezierCurveTo(-u * 0.8, -u * 1.4, u * 0.8, -u * 1.4, u * 0.75, 0); g.closePath(); cut(g, dk('#8a7f70'));
        g.beginPath(); g.moveTo(-u * 0.42, 0); g.bezierCurveTo(-u * 0.45, -u * 0.9, u * 0.45, -u * 0.9, u * 0.42, 0); g.closePath(); g.fillStyle = '#1d1915'; g.fill(); ink(g); g.stroke();
      },
      dock(g, u, dk, o) { water(g, u, dk, o, 0.6); g.beginPath(); g.rect(-u * 0.55, -u * 0.1, u * 1.1, u * 0.12); cut(g, dk('#a77b4e')); [-0.45, 0, 0.45].forEach(x => { g.beginPath(); g.rect(x * u - u * 0.04, -u * 0.02, u * 0.08, u * 0.26); cut(g, dk('#7d5a3a'), 0); }); },
      shrine(g, u, dk) { g.beginPath(); g.rect(-u * 0.4, -u * 0.06, u * 0.8, u * 0.06); g.rect(-u * 0.32, -u * 0.95, u * 0.08, u * 0.9); g.rect(u * 0.24, -u * 0.95, u * 0.08, u * 0.9); cut(g, dk('#a0453a')); g.beginPath(); g.moveTo(-u * 0.55, -u * 0.95); g.quadraticCurveTo(0, -u * 1.08, u * 0.55, -u * 0.95); g.lineTo(u * 0.5, -u * 0.85); g.lineTo(-u * 0.5, -u * 0.85); g.closePath(); cut(g, dk('#3d3530')); },
      cart(g, u, dk) { g.beginPath(); g.moveTo(-u * 0.55, -u * 0.55); g.lineTo(u * 0.55, -u * 0.55); g.lineTo(u * 0.45, -u * 0.2); g.lineTo(-u * 0.45, -u * 0.2); g.closePath(); cut(g, dk('#b5763a')); [-0.3, 0.3].forEach(x => { g.beginPath(); g.arc(x * u, -u * 0.14, u * 0.14, 0, 7); cut(g, dk('#6c4a30'), 1); }); g.beginPath(); g.moveTo(u * 0.55, -u * 0.45); g.lineTo(u * 0.9, -u * 0.3); ink(g); g.stroke(); }
    };
    function water(g, u, now) {
      const w2 = Math.min(dims.step * 0.6, u * 0.62), wav = (now || 0) * 2, look = LOOK[G.lang];
      g.beginPath(); g.moveTo(-w2, -u * 0.12); g.quadraticCurveTo(0, -u * 0.22, w2, -u * 0.12); g.lineTo(w2 * 1.1, u * 0.36); g.quadraticCurveTo(0, u * 0.46, -w2 * 1.1, u * 0.36); g.closePath();
      g.save(); g.translate(0, 2); g.fillStyle = 'rgba(40,28,16,.18)'; g.fill(); g.restore();
      g.fillStyle = look.water; g.fill(); ink(g); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 1.4;
      for (let i = 0; i < 3; i++) { const yy = -u * 0.02 + i * u * 0.12, off = Math.sin(wav + i) * 4; g.beginPath(); g.moveTo(-w2 * 0.6 + off, yy); g.quadraticCurveTo(-w2 * 0.3 + off, yy - 4, off, yy); g.quadraticCurveTo(w2 * 0.3 + off, yy + 4, w2 * 0.6 + off, yy); g.stroke(); }
    }
    function crossing(g, e, p) {                               // what lies in the water and makes a way over it
      const u = dims.unit, w2 = Math.min(dims.step * 0.6, u * 0.62);
      g.save(); g.translate(p.x, p.y);
      if (e.k === 'stone') { g.beginPath(); g.ellipse(0, u * 0.02, u * 0.4, u * 0.15, 0, 0, 7); cut(g, '#a8a198', 1); }
      else { g.beginPath(); g.rect(-w2 * 1.05, -u * 0.12, w2 * 2.1, u * 0.2); cut(g, e.k === 'tree' ? '#8a6240' : '#9b6d42', 1); g.beginPath(); g.ellipse(w2 * 1.05, -u * 0.02, u * 0.06, u * 0.1, 0, 0, 7); cut(g, '#d8b07a', 0); if (e.k === 'tree') { g.beginPath(); g.arc(-w2 * 1.1, -u * 0.12, u * 0.22, 0, 7); cut(g, '#6f9d54', 0); } }
      g.restore();
    }
    function placeAt(g, e, p, now) {
      const u = dims.unit, wg = wiggle(e.id, now);
      g.save(); g.translate(p.x, p.y); g.rotate(wg * 0.06); g.scale(p.s * (1 + Math.abs(wg) * 0.04), p.s * (1 - Math.abs(wg) * 0.03));
      if (LM[e.k]) LM[e.k](g, u, same, { now }); else if (e.k === 'dock') {}
      g.restore();
    }
    const wiggle = (id, now) => { const t = now - (wig[id] || -9); return t < 0.5 && !K.still() ? Math.sin(t * 30) * (1 - t / 0.5) : 0; };

    // ---- things and folk
    function drawEnt(g, i, p, sb, now, b) {
      const e = G.W0.ents[i], s = sb[i];
      if (e.cls === 'folk') {
        const mine = b && b.fx.some(f => f.ids && f.ids.indexOf(e.id) >= 0) ? b.fx.find(f => f.ids && f.ids.indexOf(e.id) >= 0).k : '';
        if (p.dx) e.face = Math.sign(p.dx);
        const carrying = sb.some(q => q && q[6] && q[6].indexOf(e.id) >= 0 && !q[3]);
        const walkPh = p.moving ? (now * 9 + i) : 0;
        let y = p.y, x = p.x;
        if (p.moving) y -= Math.abs(Math.sin(walkPh)) * dims.unit * 0.07;
        if (mine === 'strain') x += Math.sin(now * 50) * 1.5;
        if (mine === 'huff') x += Math.sin(now * 30) * 1.2;
        const cheer = cheerT > 0 && now - cheerT < 1.2 && !K.still();
        if (cheer) y -= Math.abs(Math.sin((now - cheerT) * 9 + i)) * dims.unit * 0.25;
        const lookAt = G.lookT && now - G.lookT < 1.6 && G.look != null ? Math.sign(sx(G.look) - x) : 0;
        folk(g, e, x, y, { face: lookAt || e.face || 1, walk: walkPh, z: !!s[2], now, carry: carrying, mood: cheer ? 'cheer' : mine, wig: wiggle(e.id, now) });
      } else {
        const wg = wiggle(e.id, now);
        g.save(); g.translate(p.x, p.y); g.rotate(wg * 0.12); g.scale(p.s, p.s);
        thing(g, e, now);
        g.restore();
      }
    }
    function folk(g, e, x, y, o) {
      const u = dims.unit, sh = SHAPE[FOLK[e.k].shape], H = u * sh[0], bw = H * sh[1], lang = G.lang;
      const col = COL[FOLK[e.k].col], breath = Math.sin(o.now * 2.2 + x * 0.05) * 0.015, sq = o.wig ? Math.abs(o.wig) * 0.08 : 0;
      g.save(); g.translate(x, y); g.scale(1 + sq, 1 - sq);
      if (o.z) g.scale(1.04, 0.92);
      const step = Math.sin(o.walk), fy = -H * 0.06;
      g.fillStyle = INK;
      g.beginPath(); g.ellipse(-bw * 0.2 + step * bw * 0.1, fy + Math.max(0, step) * -H * 0.06, bw * 0.15, H * 0.06, 0, 0, 7); g.fill();
      g.beginPath(); g.ellipse(bw * 0.2 - step * bw * 0.1, fy + Math.max(0, -step) * -H * 0.06, bw * 0.15, H * 0.06, 0, 0, 7); g.fill();
      const top = -H * (1 + breath), bot = -H * 0.08;
      const body = new Path2D();
      body.moveTo(-bw * 0.48, bot);
      body.bezierCurveTo(-bw * 0.56, top * 0.55, -bw * 0.42, top, 0, top);
      body.bezierCurveTo(bw * 0.42, top, bw * 0.56, top * 0.55, bw * 0.48, bot);
      body.quadraticCurveTo(0, bot + H * 0.07, -bw * 0.48, bot);
      g.save(); g.translate(0, 2); g.fillStyle = 'rgba(40,28,16,.22)'; g.fill(body); g.restore();
      g.fillStyle = col; g.fill(body);
      g.save(); g.clip(body); pattern(g, FOLK[e.k].col, bw, H); g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.ellipse(-bw * 0.18, top * 0.7, bw * 0.12, H * 0.16, -0.4, 0, 7); g.fill(); g.restore();
      ink(g); g.stroke(body);
      tuft(g, lang, bw, top, col);
      if (FOLK[e.k].proud) crown(g, bw, top);
      g.strokeStyle = INK; g.lineWidth = Math.max(1.6, u * 0.035); g.lineCap = 'round';
      g.beginPath();
      if (o.carry || o.mood === 'cheer') { g.moveTo(-bw * 0.44, top * 0.55); g.lineTo(-bw * 0.3, top * 1.1); g.moveTo(bw * 0.44, top * 0.55); g.lineTo(bw * 0.3, top * 1.1); }
      else if (o.mood === 'shrug' || o.mood === 'bump') { g.moveTo(-bw * 0.46, top * 0.45); g.lineTo(-bw * 0.68, top * 0.64); g.moveTo(bw * 0.46, top * 0.45); g.lineTo(bw * 0.68, top * 0.64); }
      else if (o.mood === 'huff') { g.moveTo(-bw * 0.4, top * 0.42); g.lineTo(bw * 0.2, top * 0.36); g.moveTo(bw * 0.4, top * 0.42); g.lineTo(-bw * 0.2, top * 0.36); }
      else if (o.mood === 'strain') { g.moveTo(bw * 0.4 * o.face, top * 0.45); g.lineTo(bw * 0.72 * o.face, top * 0.5); g.moveTo(bw * 0.3 * o.face, top * 0.35); g.lineTo(bw * 0.62 * o.face, top * 0.38); }
      else { const sw = Math.sin(o.walk) * H * 0.05; g.moveTo(-bw * 0.47, top * 0.42); g.lineTo(-bw * 0.6, top * 0.22 + sw); g.moveTo(bw * 0.47, top * 0.42); g.lineTo(bw * 0.6, top * 0.22 - sw); }
      g.stroke();
      const ex = bw * 0.17, ey = top * 0.66, er = H * (FOLK[e.k].shape === 'small' ? 0.12 : 0.1) * (FOLK[e.k].shape === 'big' ? 0.85 : 1), look = o.face * er * 0.35;
      const blink = !o.z && ((o.now * 0.7 + (e.id.charCodeAt(0) * 0.37)) % 4.2) < 0.12;
      if (o.z || blink) { g.strokeStyle = INK; g.lineWidth = 1.5; [-ex, ex].forEach(q => { g.beginPath(); g.arc(q + look * 0.4, ey, er * 0.7, 0.2, Math.PI - 0.2); g.stroke(); }); }
      else {
        [-ex, ex].forEach(q => { g.fillStyle = '#fffdf6'; g.beginPath(); g.ellipse(q, ey, er * 0.85, er, 0, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.1; g.stroke(); g.fillStyle = INK; g.beginPath(); g.arc(q + look, ey + er * 0.1, er * 0.48, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(q + look + er * 0.18, ey - er * 0.15, er * 0.15, 0, 7); g.fill(); });
        if (o.mood === 'huff') { g.strokeStyle = INK; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-ex - er, ey - er * 1.4); g.lineTo(-ex + er * 0.6, ey - er * 0.9); g.moveTo(ex + er, ey - er * 1.4); g.lineTo(ex - er * 0.6, ey - er * 0.9); g.stroke(); }
      }
      g.fillStyle = 'rgba(232,110,110,.4)'; g.beginPath(); g.arc(-ex - er * 0.9, ey + er * 1.3, er * 0.5, 0, 7); g.arc(ex + er * 0.9, ey + er * 1.3, er * 0.5, 0, 7); g.fill();
      g.strokeStyle = INK; g.lineWidth = 1.3; g.beginPath();
      const my = ey + er * 1.6;
      if (o.z) g.ellipse(look * 0.3, my, er * 0.25, er * 0.18, 0, 0, 7);
      else if (o.mood === 'cheer') { g.moveTo(-er * 0.6, my - er * 0.1); g.quadraticCurveTo(0, my + er * 1.1, er * 0.6, my - er * 0.1); g.closePath(); g.fillStyle = '#7a2e2a'; g.fill(); }
      else if (/shrug|bump|wake/.test(o.mood)) g.ellipse(look * 0.3, my, er * 0.28, er * 0.34, 0, 0, 7);
      else if (/huff|strain/.test(o.mood)) { g.moveTo(-er * 0.5, my + er * 0.2); g.quadraticCurveTo(0, my - er * 0.3, er * 0.5, my + er * 0.2); }
      else { g.moveTo(-er * 0.55 + look * 0.3, my); g.quadraticCurveTo(look * 0.3, my + er * 0.6, er * 0.55 + look * 0.3, my); }
      g.stroke();
      g.restore();
    }
    function pattern(g, c, bw, H) {
      g.fillStyle = 'rgba(255,255,255,.28)'; g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = Math.max(1.2, H * 0.04);
      if (c === 'red') { for (let i = -2; i <= 2; i++) for (let j = 1; j <= 5; j++) { g.beginPath(); g.arc(i * bw * 0.22 + (j % 2) * bw * 0.11, -j * H * 0.17, H * 0.035, 0, 7); g.fill(); } }
      else if (c === 'blue') { for (let j = 1; j <= 5; j++) { g.beginPath(); g.moveTo(-bw, -j * H * 0.16); g.lineTo(bw, -j * H * 0.16); g.stroke(); } }
      else if (c === 'yellow') { for (let j = 1; j <= 3; j++) { g.beginPath(); for (let i = -4; i <= 4; i++) g.lineTo(i * bw * 0.14, -j * H * 0.24 + (i % 2 ? H * 0.06 : -H * 0.04)); g.stroke(); } }
      else if (c === 'green') { for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * bw * 0.24 - bw * 0.3, 0); g.lineTo(i * bw * 0.24 + bw * 0.3, -H); g.stroke(); } }
    }
    function tuft(g, lang, bw, top, col) {
      g.strokeStyle = INK; g.lineWidth = 1.3;
      if (lang === 'tup') { g.fillStyle = '#7cae55'; g.beginPath(); g.ellipse(-bw * 0.08, top - bw * 0.1, bw * 0.08, bw * 0.16, -0.6, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.ellipse(bw * 0.09, top - bw * 0.12, bw * 0.08, bw * 0.17, 0.6, 0, 7); g.fill(); g.stroke(); }
      else if (lang === 'wen') { g.fillStyle = K.mix(col, '#ffffff', 0.35); g.beginPath(); g.moveTo(-bw * 0.2, top + 2); g.quadraticCurveTo(0, top - bw * 0.35, bw * 0.24, top + 2); g.closePath(); g.fill(); g.stroke(); }
      else if (lang === 'ash') { g.fillStyle = '#f0a43c'; g.beginPath(); g.moveTo(-bw * 0.1, top + 1); g.quadraticCurveTo(-bw * 0.12, top - bw * 0.2, 0, top - bw * 0.32); g.quadraticCurveTo(bw * 0.12, top - bw * 0.2, bw * 0.1, top + 1); g.closePath(); g.fill(); g.stroke(); }
      else if (lang === 'hol') { g.fillStyle = K.mix(col, '#000000', 0.15); [-1, 1].forEach(s => { g.beginPath(); g.ellipse(s * bw * 0.3, top + bw * 0.05, bw * 0.07, bw * 0.2, s * 0.5, 0, 7); g.fill(); g.stroke(); }); }
      else if (lang === 'hush') { g.fillStyle = '#c9a24a'; g.beginPath(); g.ellipse(0, top + bw * 0.08, bw * 0.44, bw * 0.24, 0, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.rect(-bw * 0.48, top + bw * 0.06, bw * 0.96, bw * 0.06); g.fill(); g.stroke(); }
    }
    function crown(g, bw, top) {
      g.beginPath(); g.moveTo(-bw * 0.26, top + bw * 0.04); g.lineTo(-bw * 0.28, top - bw * 0.24); g.lineTo(-bw * 0.12, top - bw * 0.1); g.lineTo(0, top - bw * 0.3); g.lineTo(bw * 0.12, top - bw * 0.1); g.lineTo(bw * 0.28, top - bw * 0.24); g.lineTo(bw * 0.26, top + bw * 0.04); g.closePath();
      g.fillStyle = '#e8c34a'; g.fill(); ink(g, 1.3); g.stroke();
    }
    function thing(g, e, now) {
      const u = dims.unit, k = e.k;
      if (k === 'stone') { g.beginPath(); g.moveTo(-u * 0.42, 0); g.bezierCurveTo(-u * 0.5, -u * 0.6, u * 0.1, -u * 0.8, u * 0.4, -u * 0.45); g.quadraticCurveTo(u * 0.55, -u * 0.1, u * 0.4, 0); g.closePath(); cut(g, '#a8a198'); g.strokeStyle = K.alpha(INK, 0.4); g.lineWidth = 1; g.beginPath(); g.moveTo(-u * 0.1, -u * 0.5); g.lineTo(0, -u * 0.3); g.lineTo(-u * 0.05, -u * 0.15); g.stroke(); g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.ellipse(-u * 0.18, -u * 0.45, u * 0.1, u * 0.05, -0.5, 0, 7); g.fill(); }
      else if (k === 'bell') { g.beginPath(); g.moveTo(-u * 0.34, 0); g.quadraticCurveTo(-u * 0.24, -u * 0.12, -u * 0.22, -u * 0.38); g.quadraticCurveTo(-u * 0.2, -u * 0.62, 0, -u * 0.62); g.quadraticCurveTo(u * 0.2, -u * 0.62, u * 0.22, -u * 0.38); g.quadraticCurveTo(u * 0.24, -u * 0.12, u * 0.34, 0); g.closePath(); cut(g, '#c98d3e'); g.beginPath(); g.arc(0, 0, u * 0.07, 0, 7); cut(g, '#7d5422', 0); g.beginPath(); g.rect(-u * 0.06, -u * 0.72, u * 0.12, u * 0.1); cut(g, '#8a6230', 0); }
      else if (k === 'lamp') {
        const gr = g.createRadialGradient(0, -u * 0.25, 1, 0, -u * 0.25, u * 0.7); gr.addColorStop(0, 'rgba(255,220,130,.55)'); gr.addColorStop(1, 'rgba(255,220,130,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, -u * 0.25, u * 0.7, 0, 7); g.fill();
        g.beginPath(); g.rect(-u * 0.14, -u * 0.44, u * 0.28, u * 0.36); cut(g, '#ffd76e'); g.beginPath(); g.moveTo(-u * 0.18, -u * 0.44); g.lineTo(0, -u * 0.56); g.lineTo(u * 0.18, -u * 0.44); g.closePath(); cut(g, '#55493d', 0); g.beginPath(); g.rect(-u * 0.18, -u * 0.1, u * 0.36, u * 0.08); cut(g, '#55493d', 0); g.beginPath(); g.arc(0, -u * 0.6, u * 0.06, Math.PI, 0); ink(g, 1.3); g.stroke();
        g.fillStyle = '#e86f2c'; g.beginPath(); g.ellipse(0, -u * 0.25, u * 0.04, u * 0.08 + Math.sin(now * 9) * u * 0.01, 0, 0, 7); g.fill();
      }
      else if (k === 'lamb') {
        g.fillStyle = INK; [-0.18, -0.06, 0.08, 0.2].forEach(q => g.fillRect(q * u - 1.5, -u * 0.12, 3, u * 0.12));
        g.beginPath(); [[-0.2, -0.28], [0, -0.34], [0.18, -0.28], [-0.1, -0.2], [0.1, -0.2]].forEach(q => { g.moveTo(q[0] * u + u * 0.15, q[1] * u); g.arc(q[0] * u, q[1] * u, u * 0.15, 0, 7); }); cut(g, '#fbf7ee');
        g.beginPath(); g.ellipse(u * 0.3, -u * 0.36, u * 0.1, u * 0.12, 0, 0, 7); cut(g, '#3b332c', 0);
        g.fillStyle = '#fff'; g.beginPath(); g.arc(u * 0.33, -u * 0.38, u * 0.025, 0, 7); g.fill();
      }
      else if (k === 'basket') { g.beginPath(); g.moveTo(-u * 0.26, -u * 0.3); g.lineTo(u * 0.26, -u * 0.3); g.lineTo(u * 0.2, 0); g.lineTo(-u * 0.2, 0); g.closePath(); cut(g, '#c79a5b'); g.strokeStyle = K.alpha(INK, 0.4); g.lineWidth = 1; for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(-u * 0.25, -u * 0.1 * i); g.lineTo(u * 0.25, -u * 0.1 * i); g.stroke(); } g.beginPath(); g.arc(0, -u * 0.3, u * 0.2, Math.PI, 0); ink(g, 1.5); g.stroke(); }
      else if (k === 'jar') { g.beginPath(); g.moveTo(-u * 0.08, -u * 0.5); g.lineTo(-u * 0.08, -u * 0.42); g.quadraticCurveTo(-u * 0.28, -u * 0.36, -u * 0.24, -u * 0.14); g.quadraticCurveTo(-u * 0.2, 0, 0, 0); g.quadraticCurveTo(u * 0.2, 0, u * 0.24, -u * 0.14); g.quadraticCurveTo(u * 0.28, -u * 0.36, u * 0.08, -u * 0.42); g.lineTo(u * 0.08, -u * 0.5); g.closePath(); cut(g, '#c9784f'); g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-u * 0.2, -u * 0.22); g.lineTo(u * 0.2, -u * 0.22); g.stroke(); g.beginPath(); g.ellipse(0, -u * 0.5, u * 0.1, u * 0.03, 0, 0, 7); ink(g, 1.2); g.stroke(); }
      else if (k === 'log') { g.beginPath(); g.rect(-u * 0.45, -u * 0.24, u * 0.85, u * 0.24); cut(g, '#9b6d42'); g.beginPath(); g.ellipse(u * 0.4, -u * 0.12, u * 0.07, u * 0.12, 0, 0, 7); cut(g, '#d8b07a', 0); }
      else if (k === 'key') { g.beginPath(); g.arc(-u * 0.12, -u * 0.14, u * 0.1, 0, 7); g.moveTo(-u * 0.02, -u * 0.14); g.lineTo(u * 0.24, -u * 0.14); g.moveTo(u * 0.16, -u * 0.14); g.lineTo(u * 0.16, -u * 0.04); g.moveTo(u * 0.23, -u * 0.14); g.lineTo(u * 0.23, -u * 0.06); g.strokeStyle = INK; g.lineWidth = Math.max(4, u * 0.08); g.lineCap = 'round'; g.stroke(); g.strokeStyle = '#e2b443'; g.lineWidth = Math.max(2, u * 0.045); g.stroke(); }
      else if (k === 'pear') { g.beginPath(); g.moveTo(0, -u * 0.36); g.quadraticCurveTo(-u * 0.1, -u * 0.22, -u * 0.14, -u * 0.1); g.quadraticCurveTo(-u * 0.16, 0, 0, 0); g.quadraticCurveTo(u * 0.16, 0, u * 0.14, -u * 0.1); g.quadraticCurveTo(u * 0.1, -u * 0.22, 0, -u * 0.36); cut(g, '#b9c94b'); g.beginPath(); g.moveTo(0, -u * 0.36); g.lineTo(u * 0.03, -u * 0.44); ink(g, 1.5); g.stroke(); }
      else if (k === 'fish') { g.beginPath(); g.moveTo(-u * 0.26, -u * 0.12); g.quadraticCurveTo(-u * 0.05, -u * 0.32, u * 0.18, -u * 0.12); g.lineTo(u * 0.3, -u * 0.22); g.lineTo(u * 0.3, -u * 0.02); g.lineTo(u * 0.18, -u * 0.12); g.quadraticCurveTo(-u * 0.05, u * 0.08, -u * 0.26, -u * 0.12); g.closePath(); cut(g, '#8fb3c9'); g.fillStyle = INK; g.beginPath(); g.arc(-u * 0.15, -u * 0.14, u * 0.025, 0, 7); g.fill(); }
    }

    // ---- where things must end: dashed ghosts of them; a little flag once it is so
    function ghost(g, q, gi, now) {
      const W = G.W, u = dims.unit;
      {
        const e = G.W0.ents.find(x => x.k === q.k); if (!e) return;
        const ok = met(W, q) && !anim, n = q.n, x0 = sx(q.p), y0 = sy(q.p);
        for (let j = 0; j < n; j++) {
          const x = x0 + (j - (n - 1) / 2) * u * 0.46 + (e.cls === 'place' ? 0 : u * 0.05), y = y0 + (e.cls === 'place' ? -u * 0.12 : u * 0.1);
          g.save(); g.translate(x, y);
          if (ok) { g.restore(); continue; }
          const pulse = 0.34 + 0.1 * Math.sin(now * 3 + gi);
          g.globalAlpha = pulse;
          if (e.cls === 'folk') folk(g, e, 0, 0, { face: 1, walk: 0, z: false, now: 0, carry: false, mood: '' });
          else if (e.cls === 'place') { g.scale(0.94, 0.94); if (LM[e.k]) LM[e.k](g, u, same, { now: 0 }); }
          else thing(g, e, 0);
          g.globalAlpha = 1;
          const h = e.cls === 'folk' ? folkH(e.k) : e.cls === 'place' ? placeH(e.k) : thingH(e.k);
          g.setLineDash([4, 4]); g.lineDashOffset = -now * 12; g.strokeStyle = K.alpha(INK, 0.6); g.lineWidth = 1.6;
          g.beginPath(); g.ellipse(0, -h * 0.48, Math.max(u * 0.3, h * 0.42), h * 0.58, 0, 0, 7); g.stroke(); g.setLineDash([]);
          g.restore();
        }
        if (ok) { g.save(); g.translate(x0 + u * 0.32, y0 - u * 0.05); g.strokeStyle = INK; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -u * 0.5); g.stroke(); g.fillStyle = LOOK[G.lang].accent; g.beginPath(); g.moveTo(0, -u * 0.5); g.lineTo(u * 0.24, -u * 0.42); g.lineTo(0, -u * 0.34); g.closePath(); g.fill(); g.stroke(); g.restore(); }
      }
    }
    // ---- the dark: spots no lamp lights are nearly black
    function dark(g, sb, P2, now) {
      const W = G.W0; if (!W.dark.some(Boolean)) return;
      const tmp = { n: W.n, dark: W.dark, ents: W.ents.map((e, i) => ({ k: e.k, cls: e.cls, pos: sb[i][0], by: sb[i][6], gone: !!sb[i][3], br: !!sb[i][4], id: e.id })) };
      for (let p = 0; p < W.n; p++) {
        if (!W.dark[p]) continue;
        // a soft cloud of dark over the spot
        const on = lit(tmp, p), cx = sx(p), cy = sy(p) - dims.unit * 0.55, rx = dims.step * 0.62, ry = dims.unit * 1.25;
        const gr = g.createRadialGradient(cx, cy, Math.min(rx, ry) * 0.3, cx, cy, Math.max(rx, ry));
        const a = on ? 0.22 : 0.86;
        gr.addColorStop(0, 'rgba(10,8,16,' + a + ')'); gr.addColorStop(0.65, 'rgba(10,8,16,' + a * 0.92 + ')'); gr.addColorStop(1, 'rgba(10,8,16,0)');
        g.save(); g.translate(cx, cy); g.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry)); g.translate(-cx, -cy);
        g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, Math.max(rx, ry), 0, 7); g.fill(); g.restore();
      }
      // the lamps glow over it
      G.W0.ents.forEach((e, i) => { if (e.k !== 'lamp' || !P2[i] || sb[i][3]) return; const p = P2[i], r = dims.step * 1.5; const gr = g.createRadialGradient(p.x, p.y - dims.unit * 0.3, 1, p.x, p.y - dims.unit * 0.3, r); gr.addColorStop(0, 'rgba(255,214,120,.32)'); gr.addColorStop(1, 'rgba(255,214,120,0)'); g.fillStyle = gr; g.fillRect(p.x - r, p.y - dims.unit * 0.3 - r, r * 2, r * 2); });
      // eyes in the dark
      G.W0.ents.forEach((e, i) => { if (e.cls !== 'folk' || !P2[i] || lit(tmp, Math.round(sb[i][0]))) return; const p = P2[i], H = folkH(e.k); g.fillStyle = '#fff6c8'; [-1, 1].forEach(s => { g.beginPath(); g.arc(p.x + s * H * 0.14, p.y - H * 0.66, 2, 0, 7); g.fill(); }); });
      void now;
    }
    // ---- the elder, bottom left, who says the new words
    function elderAt() { const u = dims.unit; return { x: Math.max(u * 0.5, dims.m * 0.55), y: dims.h - 4, H: u * 0.95 }; }
    function elder(g, now) {
      if (!G.sc.demo) return;
      const o = elderAt(), u = dims.unit, H = o.H, bw = H * 0.72, col = LOOK[G.lang].elder;
      const talk = bubbles.some(b => b.who === 'elder') ? Math.abs(Math.sin(now * 14)) : 0;
      g.save(); g.translate(o.x, o.y);
      g.strokeStyle = INK; g.lineWidth = Math.max(2, u * 0.05); g.beginPath(); g.moveTo(bw * 0.62, 0); g.lineTo(bw * 0.5, -H * 1.05); g.stroke();
      const body = new Path2D(); body.moveTo(-bw * 0.5, 0); body.bezierCurveTo(-bw * 0.56, -H * 0.6, -bw * 0.4, -H, 0, -H); body.bezierCurveTo(bw * 0.4, -H, bw * 0.56, -H * 0.6, bw * 0.5, 0); body.closePath();
      g.save(); g.translate(0, 2); g.fillStyle = 'rgba(40,28,16,.22)'; g.fill(body); g.restore();
      g.fillStyle = col; g.fill(body); ink(g); g.stroke(body);
      g.beginPath(); g.moveTo(-bw * 0.28, -H * 0.5); g.quadraticCurveTo(0, H * 0.02 + talk * 2, bw * 0.28, -H * 0.5); g.closePath(); g.fillStyle = '#f4efe2'; g.fill(); g.stroke();
      g.fillStyle = INK; [-1, 1].forEach(s => { g.beginPath(); g.arc(s * bw * 0.16, -H * 0.68, H * 0.045, 0, 7); g.fill(); });
      g.strokeStyle = INK; g.lineWidth = 1.4; [-1, 1].forEach(s => { g.beginPath(); g.moveTo(s * bw * 0.08, -H * 0.79); g.lineTo(s * bw * 0.26, -H * 0.82); g.stroke(); });
      g.restore();
    }
    // ---- signs over heads, dust, drops, the sentence in a bubble
    function particle(g, p, P2, now) {
      const a = Math.max(0, Math.min(1, (p.life - p.t) / 0.3)) * (p.t < 0 ? 0 : 1);
      if (p.k === 'sign') {
        const i = idx(p.id), q = P2[i]; if (!q || p.t < 0) return;
        const e = G.W0.ents[i], y = q.y - folkH(e.k) - dims.unit * 0.25 - Math.min(1, p.t * 6) * dims.unit * 0.12, fs = Math.max(13, dims.unit * 0.28);
        g.save(); g.globalAlpha = a; g.translate(q.x, y); const s = 0.6 + 0.4 * Math.min(1, p.t * 8); g.scale(s, s);
        g.font = '700 ' + fs + 'px ' + K.colors().font; const tw = Math.max(fs * 1.1, g.measureText(p.txt).width + fs * 0.6);
        g.beginPath(); K.rr(g, -tw / 2, -fs * 1.25, tw, fs * 1.25, fs * 0.5); g.moveTo(-3, 0); g.lineTo(0, 5); g.lineTo(3, 0);
        g.fillStyle = p.kind === 'nod' ? '#fde6ea' : '#fffdf4'; g.fill(); ink(g, 1.2); g.stroke();
        g.fillStyle = p.kind === 'nod' ? '#d4485e' : INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.txt, 0, -fs * 0.6);
        g.restore(); return;
      }
      g.globalAlpha = a; g.fillStyle = p.k === 'drop' ? '#cfe6f4' : 'rgba(120,100,70,.55)';
      g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); g.globalAlpha = 1;
      void now;
    }
    function speech(g, q, now) {
      const toks = q.toks, h = Math.max(20, Math.min(30, dims.unit * 0.42)), gap = 5;
      const gls = toks.map(t => glyph(G.lang, t));
      const tw = gls.reduce((a, x) => a + x.w * h / 32 + gap, -gap) + 18, max = dims.w - 16, sc = tw > max ? max / tw : 1;
      let x, y, tail = null;
      if (q.who === 'elder') { const o = elderAt(); x = K.clamp(o.x + tw * sc / 2 - 10, tw * sc / 2 + 8, dims.w - tw * sc / 2 - 8); y = o.y - o.H - 14; tail = o.x - x + 6; }
      else { x = dims.w / 2; y = Math.max(h + 26, Math.min(dims.h * 0.2, dims.base - dims.unit * 2.3)); }
      const a = Math.min(1, q.t * 6) * Math.min(1, (q.life - q.t) / 0.4);
      g.save(); g.globalAlpha = Math.max(0, a); g.translate(x, y); g.scale(sc * (0.85 + 0.15 * Math.min(1, q.t * 6)), sc * (0.85 + 0.15 * Math.min(1, q.t * 6)));
      g.beginPath(); K.rr(g, -tw / 2, -h - 12, tw, h + 12, 10);
      if (tail != null) { g.moveTo(tail - 6, 0); g.lineTo(tail - 10, 10); g.lineTo(tail + 4, 0); }
      g.fillStyle = '#fffdf4'; g.fill(); ink(g, 1.2); g.stroke();
      let cx = -tw / 2 + 9;
      g.strokeStyle = INK; g.fillStyle = INK; g.lineCap = 'round'; g.lineJoin = 'round';
      gls.forEach((gl, j) => {
        const lit2 = Math.min(1, Math.max(0.25, q.t * 7 - j));
        g.save(); g.globalAlpha *= lit2; g.translate(cx, -h - 6); g.scale(h / 32, h / 32); g.lineWidth = 2.4; gl.p.forEach(p => { const pp = new Path2D(p.d); if (p.fill) g.fill(pp); else g.stroke(pp); }); g.restore();
        cx += gl.w * h / 32 + gap;
      });
      g.restore();
      void now;
    }
    function sparkle(g, t) {
      const n = 10, u = dims.unit;
      G.gs.forEach(q => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + t * 2, r = u * (0.3 + t * 0.9); g.globalAlpha = Math.max(0, 1 - t / 1.2); g.fillStyle = K.hues[i % 9]; g.beginPath(); g.arc(sx(q.p) + Math.cos(a) * r, sy(q.p) - u * 0.5 + Math.sin(a) * r, 2.5, 0, 7); g.fill(); } });
      g.globalAlpha = 1;
    }
    // ---- a picture under a word: what it means, drawn small
    function pic(cv, t) {
      const e = lex(G.L)[t]; if (!e) return;
      const w = 36, h = 22, k = Math.min(3, window.devicePixelRatio || 1);
      cv.width = w * k; cv.height = h * k; cv.style.width = w + 'px'; cv.style.height = h + 'px';
      const g = cv.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0);
      const keep = dims; dims = Object.assign({}, dims || {}, { unit: 22, step: 30 });
      const u = 22, m = e.m;
      try {
        g.save();
        if (FOLK[m]) { g.translate(w / 2, h + 3); g.scale(0.85, 0.85); folk(g, { k: m, id: m }, 0, 0, { face: 1, walk: 0, z: false, now: 0, carry: false, mood: '' }); }
        else if (KIND[m] && KIND[m].c === 'place') { g.translate(w / 2, h - 1); const s = 0.95 / (placeH(m) / u + 0.1); g.scale(s, s); if (m === 'river') water(g, u, 0); else LM[m](g, u, same, { now: 0 }); }
        else if (KIND[m]) { g.translate(w / 2, h - 2); const s = Math.min(1.4, 0.8 / (thingH(m) / u)); g.scale(s, s); thing(g, { k: m }, 0); }
        else icon(g, m, w, h);
        g.restore();
      } catch (er) {}
      dims = keep;
    }
    function icon(g, m, w, h) {
      g.strokeStyle = K.colors().text; g.fillStyle = K.colors().text; g.lineWidth = 1.8; g.lineCap = 'round'; g.lineJoin = 'round';
      const cx = w / 2, cy = h / 2; g.beginPath();
      if (m === 'go') { g.moveTo(cx - 10, cy); g.lineTo(cx + 9, cy); g.moveTo(cx + 4, cy - 5); g.lineTo(cx + 9, cy); g.lineTo(cx + 4, cy + 5); }
      else if (m === 'carry') { g.rect(cx - 5, cy - 8, 10, 7); g.moveTo(cx - 9, cy + 8); g.lineTo(cx - 5, cy - 1); g.moveTo(cx + 9, cy + 8); g.lineTo(cx + 5, cy - 1); }
      else if (m === 'swap') { g.moveTo(cx - 9, cy - 4); g.lineTo(cx + 9, cy - 4); g.lineTo(cx + 5, cy - 8); g.moveTo(cx + 9, cy + 4); g.lineTo(cx - 9, cy + 4); g.lineTo(cx - 5, cy + 8); }
      else if (m === 'wake') { g.arc(cx, cy + 3, 5, Math.PI, 0); [-1.2, -0.6, 0, 0.6, 1.2].forEach(a => { g.moveTo(cx + Math.sin(a) * 8, cy + 3 - Math.cos(a) * 8); g.lineTo(cx + Math.sin(a) * 11, cy + 3 - Math.cos(a) * 11); }); }
      else if (m === 'please') { g.moveTo(cx, cy + 7); g.bezierCurveTo(cx - 12, cy - 2, cx - 5, cy - 10, cx, cy - 4); g.bezierCurveTo(cx + 5, cy - 10, cx + 12, cy - 2, cx, cy + 7); g.fillStyle = '#d4485e'; g.fill(); }
      else if (m === 'not') { g.arc(cx, cy, 8, 0, 7); g.moveTo(cx - 5.6, cy + 5.6); g.lineTo(cx + 5.6, cy - 5.6); }
      else if (m === 'to') { g.moveTo(cx - 3, cy + 9); g.lineTo(cx - 3, cy - 9); g.lineTo(cx + 8, cy - 5); g.lineTo(cx - 3, cy - 1); }
      g.stroke();
    }

    // ---- touching the picture: the elder says it again; a thing says its word; anything ends a movement
    F.off(K.drag(C.el, {
      down() { return true; },
      up(p) {
        if (!G || !dims) return;
        if (p.moved && Math.abs(p.dx) > 20) return;
        if (G.demo) { endDemo(); return; }
        if (anim) { finishAnim(); return; }
        const o = elderAt();
        if (G.sc.demo && Math.abs(p.x - o.x) < dims.unit * 0.6 && p.y > o.y - o.H - 10) { demo(); return; }
        const t = hit(p.x, p.y);
        if (t) { tapWord(t); return; }
      }
    }));
    function hit(x, y) {
      const P2 = G.drawn && G.drawn.P2; if (!P2) return null;
      let best = null, bd = 1e9;
      G.W0.ents.forEach((e, i) => {
        const q = P2[i]; if (!q || G.W.ents[i].gone) return;
        const h = e.cls === 'folk' ? folkH(e.k) : e.cls === 'place' ? placeH(e.k) * (q.s || 1) : thingH(e.k) + dims.unit * 0.2, w = e.cls === 'place' ? dims.unit * 0.55 : dims.unit * 0.32;
        if (x < q.x - w || x > q.x + w || y > q.y + dims.unit * 0.25 || y < q.y - h - 6) return;
        const d = Math.abs(x - q.x) + (e.cls === 'place' ? dims.unit * 0.4 : 0);
        const t = wordFor(G.L, e.k);
        if (t && G.tiles.indexOf(t) >= 0 && d < bd) { bd = d; best = t; }
      });
      return best;
    }

    F.peek = () => ({ mode: G && G.mode, id: G && G.sc.id, i: G && G.sc.i, line: G && G.line.slice(), words: G && G.words, over: G && G.over, busy: !!anim, demo: !!(G && G.demo), at: D.state.at, st: D.state.st, u: D.state.u, par: G && G.par, sol: G && G.sc.sol, tiles: G && G.tiles, lang: G && G.lang });
    resume();
  }

  Cade.registerWidget({
    name: 'Pocket Linguist',
    description: 'Tap words in a made-up language and tiny paper folk do exactly what you said, right or wrong',
    icon: '🗣️',
    tags: 'game,puzzle,language,grammar,words,deduction,conlang,linguistics',
    open
  });
})();
