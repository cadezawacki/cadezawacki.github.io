/* The Erratum: one sentence of town law on a sign over the bridge. Change one word and the residents try it at once;
 * whoever is on the wrong bank gets a cross, and the next one to come finds the hole in the new word.
 * Rules, cases and solver need no page: node txt/widgets/erratum/erratum.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // The words the law is made of. Every word with a part of speech is a slot: a word of the same part may replace it.
  // =========================================================================
  const LEX = {}, SURF = {};
  const POS_NAME = { NOUN: 'noun', PART: 'part', NUM: 'number', COMP: 'more or fewer', WITH: 'with', ADJ: 'adjective', ITEM: 'cargo', VERB: 'verb', PLACE: 'place', TPREP: 'when', TIME: 'time', CONJ: 'and/or', MEAS: 'measure', TOWN: 'town', QUANT: 'law word' };
  function words(pos, spec, val) {
    spec.split(' ').forEach((x, k) => {
      const f = x.split('/'), L = f[0], e = { L, pos, v: val ? val[k] : L, f };
      LEX[L] = e;
      f.forEach((s, j) => { const key = s.toLowerCase(); if (!SURF[key]) SURF[key] = { L, pos, form: j }; });
    });
  }
  words('QUANT', 'no only any');
  words('NOUN', 'vehicle/vehicles cart/carts wagon/wagons barrow/barrows animal/animals goat/goats sheep/sheep cow/cows horse/horses pony/ponies dog/dogs elephant/elephants person/people child/children clown/clowns baker/bakers musician/musicians machine/machines hat/hats creature/creatures stranger/strangers resident/residents band/bands circus/circuses lawyer/lawyers official/officials');
  words('PART', 'wheel/wheels leg/legs horn/horns tail/tails head/heads bell/bells lamp/lamps passenger/passengers');
  words('NUM', 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen twenty fifty hundred', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 20, 50, 100]);
  words('COMP', 'more fewer');
  words('WITH', 'with without');
  words('ADJ', 'painted loud quiet wet dry sleeping awake striped wooden tame wild empty laden alone lit');
  words('ITEM', 'bread fish coal milk mail lions flowers cheese drums apples hay timber');
  words('VERB', 'cross/crossing/crosses enter/entering/enters leave/leaving/leaves');
  words('PLACE', 'bridge market gate green square lane');
  words('TPREP', 'after before');
  words('TIME', 'dawn morning noon teatime dusk midnight', [6, 9, 12, 16, 19, 24]);
  words('CONJ', 'and or');
  words('MEAS', 'taller shorter heavier lighter wider narrower longer', [['height', 1], ['height', -1], ['weight', 1], ['weight', -1], ['width', 1], ['width', -1], ['length', 1]]);
  words('TOWN', 'Cobbe Draybridge elsewhere');
  const CAPS = { Cobbe: 1, Draybridge: 1 };

  // A sentence as tokens: { s: as written, L: lemma (a word of the law) | undefined, pos, form }
  function tokens(text) {
    return (text.match(/[A-Za-z’']+|[.,;:]/g) || []).map(s => { const h = SURF[s.toLowerCase()]; return h ? { s, L: h.L, pos: h.pos, form: h.form } : { s }; });
  }
  // The word as it reads in its place: plural or not, an or a, capital at the start
  function surface(toks, i) {
    const t = toks[i];
    if (!t.L) {
      if (/^an?$/i.test(t.s) && toks[i + 1]) { const n = surface(toks, i + 1); return cap(/^[aeiou]/i.test(n) && !/^one/i.test(n) ? 'an' : 'a', i === 0 || /^A/.test(t.s)); }
      return t.s;
    }
    const e = LEX[t.L]; let form = t.form || 0;
    if (t.pos === 'PART') { const p = toks[i - 1]; form = p && ((p.pos === 'NUM' && LEX[p.L].v === 1) || /^an?$/i.test(p.s)) ? 0 : 1; }
    let s = e.f[Math.min(form, e.f.length - 1)];
    if (i === 0 || CAPS[s]) s = cap(s, true);
    return s;
  }
  const cap = (s, on) => (on ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  const render = toks => toks.map((t, i) => (/^[.,;:]$/.test(t.s) ? '' : (i ? ' ' : '')) + surface(toks, i)).join('');

  // =========================================================================
  // Parsing: a sentence → what it means. Conditions are { k, …, t: [token indices] }.
  // =========================================================================
  function parse(toks) {
    let i = 0;
    const slots = [];
    const peek = (o) => toks[i + (o || 0)] || {};
    const word = s => peek().s && !peek().L && peek().s.toLowerCase() === s;
    const isW = s => peek().s && peek().s.toLowerCase() === s;
    const need = s => { if (!isW(s)) throw new Error('expected "' + s + '" at ' + i + ' in: ' + render(toks)); i++; };
    const slot = pos => { const t = peek(); if (t.pos !== pos) throw new Error('expected a ' + pos + ' at ' + i + ' in: ' + render(toks)); slots.push(i); return [t.L, i++]; };
    const article = () => { if (word('a') || word('an')) i++; };
    function mod() {
      const t = peek();
      if (t.pos === 'WITH') {
        const [w, wi] = slot('WITH'); let c;
        if (peek().pos === 'COMP') { const [cmp, ci] = slot('COMP'); need('than'); const [n, ni] = slot('NUM'); const [part, pi] = slot('PART'); c = { k: 'cnt', cmp, n: LEX[n].v, part, t: [ci, ni, pi] }; }
        else if (peek().pos === 'NUM') { const [n, ni] = slot('NUM'); const [part, pi] = slot('PART'); c = { k: 'cnt', cmp: 'eq', n: LEX[n].v, part, t: [ni, pi] }; }
        else { article(); const [part, pi] = slot('PART'); c = { k: 'has', part, t: [pi] }; }
        c.t.push(wi);
        return w === 'without' ? { k: 'not', x: c, t: [wi] } : c;
      }
      if (word('carrying')) { i++; article(); const [it, ii] = slot('ITEM'); return { k: 'carry', item: it, t: [ii] }; }
      if (word('that') || word('it')) { i++; need('is'); let neg = false; if (word('not')) { i++; neg = true; } const [a, ai] = slot('ADJ'); const c = { k: 'adj', a, t: [ai] }; return neg ? { k: 'not', x: c, t: [ai] } : c; }
      if (t.pos === 'MEAS') { const [m, mi] = slot('MEAS'); need('than'); const [n, ni] = slot('NUM'); i++; return { k: 'meas', m: LEX[m].v, n: LEX[n].v, t: [mi, ni] }; }
      if (word('in')) { i++; need('a'); need('group'); need('of'); const [cmp, ci] = slot('COMP'); need('than'); const [n, ni] = slot('NUM'); return { k: 'grp', cmp, n: LEX[n].v, t: [ci, ni] }; }
      if (word('pulled')) { i++; need('by'); article(); const [n, ni] = slot('NOUN'); return { k: 'pull', noun: n, t: [ni] }; }
      if (word('from')) { i++; const [w, wi] = slot('TOWN'); return { k: 'from', town: w, t: [wi] }; }
      return null;
    }
    function mods() {                                   // a and b or c and d: "and" binds tighter
      let first = mod(); if (!first) return null;
      const ors = [[first]];
      while (peek().pos === 'CONJ') {
        const save = i, [cj, cji] = slot('CONJ'), m = mod();
        if (!m) { i = save; slots.pop(); break; }
        if (cj === 'and') ors[ors.length - 1].push(Object.assign(m, { j: cji })); else ors.push([Object.assign(m, { j: cji })]);
      }
      const all = ors.map(g => g.reduce((a, b) => ({ k: 'and', a, b, t: b.j != null ? [b.j] : [] })));
      return all.reduce((a, b) => ({ k: 'or', a, b, t: b.a && b.a.j != null ? [b.a.j] : b.j != null ? [b.j] : [] }));
    }
    function np() {
      const adjs = [];
      while (peek().pos === 'ADJ') { const [a, ai] = slot('ADJ'); adjs.push({ k: 'adj', a, t: [ai] }); }
      let noun;
      if (word('anything') || word('anyone')) { noun = { k: 'is', noun: 'thing', t: [] }; i++; }
      else { const [n, ni] = slot('NOUN'); noun = { k: 'is', noun: n, t: [ni] }; }
      let c = adjs.reduce((a, b) => ({ k: 'and', a, b, t: [] }), noun);
      const m = mods(); if (m) c = { k: 'and', a: c, b: m, t: [] };
      return c;
    }
    function vp(form) { const [v, vi] = slot('VERB'); need('the'); const [p, pi] = slot('PLACE'); return { k: 'vp', verb: v, place: p, t: [vi, pi] }; }
    function when() { if (peek().pos !== 'TPREP') return null; const [p, pi] = slot('TPREP'); const [w, wi] = slot('TIME'); return { k: 'time', p, at: LEX[w].v, t: [pi, wi] }; }
    function unless() { if (!isW(',')) return null; i++; need('unless'); const m = mods(); if (!m) throw new Error('nothing after unless: ' + render(toks)); return m; }
    let S;
    const t0 = peek();
    if (t0.pos === 'QUANT') {
      const [q, qi] = slot('QUANT');
      if (word('a') || word('an')) i++;
      S = { type: q === 'no' ? 'forbid' : q === 'only' ? 'only' : 'permit', q: qi, np: np() };
      need('may'); S.vp = vp(); S.when = when(); S.unless = unless();
    } else if (word('every')) {
      i++; S = { type: 'must', np: np() }; S.vp = vp(); need('must');
      if (word('be')) { i++; const [a, ai] = slot('ADJ'); S.must = { k: 'adj', a, t: [ai] }; }
      else if (word('carry')) { i++; article(); const [it, ii] = slot('ITEM'); S.must = { k: 'carry', item: it, t: [ii] }; }
      else if (word('have')) { i++; article(); const [p, pi] = slot('PART'); S.must = { k: 'has', part: p, t: [pi] }; }
      else throw new Error('must what? ' + render(toks));
      S.when = when(); S.unless = unless();
    } else if (word('a') || word('an')) {
      i++; const [n, ni] = slot('NOUN'); need('is');
      let base;
      if (word('anything') || word('anyone')) { i++; base = { k: 'is', noun: 'thing', t: [] }; } else { need('any'); const [b, bi] = slot('NOUN'); base = { k: 'is', noun: b, t: [bi] }; }
      const m = mods();
      S = { type: 'def', noun: n, nt: ni, c: m ? { k: 'and', a: base, b: m, t: [] } : base };
    } else throw new Error('a sentence must start with No, Only, Any, Every or A: ' + render(toks));
    if (!isW('.')) throw new Error('expected the end at ' + i + ' in: ' + render(toks));
    i++;
    if (i < toks.length) throw new Error('more after the end: ' + render(toks));
    S.slots = slots;
    return S;
  }

  // =========================================================================
  // Reading a law to somebody. e: { is: [], n: { wheels … }, f: { painted … }, m: { height … }, carry: [], group, from, pull, dir, time }
  // =========================================================================
  const ADJ = {
    painted: e => !!e.f.painted, loud: e => !!e.f.loud, quiet: e => !e.f.loud, wet: e => !!e.f.wet, dry: e => !e.f.wet,
    sleeping: e => !!e.f.sleeping, awake: e => !e.f.sleeping, striped: e => !!e.f.striped, wooden: e => !!e.f.wooden,
    tame: e => !!e.f.tame, wild: e => e.is.indexOf('animal') >= 0 && !e.f.tame, empty: e => !e.carry.length, laden: e => e.carry.length > 0,
    alone: e => (e.group || 1) <= 1, lit: e => (e.n.lamp || 0) > 0
  };
  const VERB = { cross: () => true, enter: e => e.dir !== 'out', leave: e => e.dir === 'out' };
  const or2 = (a, b) => a.concat(b);
  // the warden w: { lots: 12 } reads numbers above as "lots"; { slow: 1 } reads the hour on a slow clock; { noDefs } knows only the dictionary
  function is(e, noun, law, depth) {
    const defs = !law.w.noDefs && law.defs[noun];
    if (defs && depth < 5) {
      let t = [];
      for (const d of defs) { const r = ev(d.s.c, e, law, depth + 1, d.o); if (r.v) return { v: true, t: r.t.concat([[d.o, d.s.nt]]) }; t = t.concat(r.t); }
      return { v: false, t: t.concat(defs.map(d => [d.o, d.s.nt])) };
    }
    if (noun === 'thing') return { v: true, t: [] };
    if (noun === 'creature') return { v: e.is.indexOf('animal') >= 0 || e.is.indexOf('person') >= 0, t: [] };
    if (noun === 'stranger') return { v: e.from !== 'draybridge', t: [] };
    if (noun === 'resident') return { v: e.from === 'draybridge', t: [] };
    return { v: e.is.indexOf(noun) >= 0, t: [] };
  }
  const big = (law, n) => law.w.lots && n > law.w.lots;
  function cmp(law, op, v, n) {                       // op 1: more than n, -1: fewer than n
    if (big(law, n)) return op < 0;                   // "more than lots": nothing is; "fewer than lots": everything is
    return op > 0 ? v > n : v < n;
  }
  function ev(c, e, law, depth, o) {
    const T = (v, extra) => ({ v, t: c.t.map(i => [o, i]).concat(extra || []) });
    switch (c.k) {
      case 'is': { const r = is(e, c.noun, law, depth || 0); return T(r.v, r.t); }
      case 'adj': return T(ADJ[c.a](e));
      case 'cnt': return T(c.cmp === 'eq' ? !big(law, c.n) && (e.n[c.part] || 0) === c.n : cmp(law, c.cmp === 'more' ? 1 : -1, e.n[c.part] || 0, c.n));
      case 'has': return T((e.n[c.part] || 0) > 0);
      case 'carry': return T(e.carry.indexOf(c.item) >= 0);
      case 'meas': return T(cmp(law, c.m[1], e.m[c.m[0]] || 0, c.n));
      case 'grp': return T(cmp(law, c.cmp === 'more' ? 1 : -1, e.group || 1, c.n));
      case 'pull': { if (!e.pull) return T(false); const r = is(e.pull, c.noun, law, depth || 0); return T(r.v, r.t); }
      case 'from': return T(c.town === 'elsewhere' ? e.from !== 'draybridge' : e.from === c.town.toLowerCase());
      case 'not': { const r = ev(c.x, e, law, depth, o); return { v: !r.v, t: r.t }; }
      case 'and': { const a = ev(c.a, e, law, depth, o); if (!a.v) return a; const b = ev(c.b, e, law, depth, o); return b.v ? { v: true, t: or2(a.t, b.t).concat(c.t.map(i => [o, i])) } : b; }
      case 'or': { const a = ev(c.a, e, law, depth, o); if (a.v) return a; const b = ev(c.b, e, law, depth, o); return b.v ? b : { v: false, t: or2(a.t, b.t) }; }
      case 'vp': { const v = VERB[c.verb](e); return { v: v && c.place === law.place, t: [[o, v ? c.t[1] : c.t[0]]] }; }
      case 'time': { const h = e.time - (law.w.slow || 0); return T(c.p === 'after' ? h > c.at : h < c.at); }
    }
    throw new Error('unknown condition ' + c.k);
  }
  // The law of a place: sentences [{ o, s }], definitions by noun; → { v: true (passes) | false, t: tokens that decided, o: the ordinance }
  function makeLaw(parsed, place, w) {
    const law = { sents: [], defs: {}, place, w: w || {} };
    parsed.forEach((s, o) => { if (!s) return; if (s.type === 'def') (law.defs[s.noun] = law.defs[s.noun] || []).push({ o, s }); else law.sents.push({ o, s }); });
    return law;
  }
  function judge(e, law) {
    const tail = (s, o) => {                         // vp, time and unless, all of which must hold for the sentence to apply
      const v = ev(s.vp, e, law, 0, o); if (!v.v) return v;
      const w = s.when ? ev(s.when, e, law, 0, o) : { v: true, t: [] }; if (!w.v) return w;
      if (s.unless) { const u = ev(s.unless, e, law, 0, o); if (u.v) return { v: false, t: u.t, saved: true }; }
      return { v: true, t: v.t.concat(w.t) };
    };
    for (const { o, s } of law.sents) if (s.type === 'permit') {
      const a = ev(s.np, e, law, 0, o); if (!a.v) continue; const b = tail(s, o); if (b.v) return { v: true, t: a.t.concat(b.t, [[o, s.q]]), o, why: 'permit' };
    }
    let near = null;
    for (const { o, s } of law.sents) {
      if (s.type === 'permit') continue;
      const b = tail(s, o);
      if (!b.v) { if (!near || b.saved) near = { v: true, t: b.t, o, why: b.saved ? 'unless' : 'vp' }; continue; }
      if (s.type === 'forbid') { const a = ev(s.np, e, law, 0, o); if (a.v) return { v: false, t: a.t.concat(b.t), o, why: 'forbid' }; if (!near || near.why === 'vp') near = { v: true, t: a.t, o, why: 'np' }; }
      else if (s.type === 'only') { const a = ev(s.np, e, law, 0, o); if (!a.v) return { v: false, t: a.t.concat(b.t, [[o, s.q]]), o, why: 'only' }; if (!near || near.why === 'vp') near = { v: true, t: a.t, o, why: 'np' }; }
      else if (s.type === 'must') {
        const a = ev(s.np, e, law, 0, o);
        if (!a.v) { if (!near || near.why === 'vp') near = { v: true, t: a.t, o, why: 'np' }; continue; }
        const m = ev(s.must, e, law, 0, o); if (!m.v) return { v: false, t: a.t.concat(b.t, m.t), o, why: 'must' };
        if (!near || near.why === 'vp') near = { v: true, t: m.t, o, why: 'must' };
      }
    }
    return near || { v: true, t: [], o: -1, why: 'none' };
  }

  // =========================================================================
  // Residents and their tricks
  // =========================================================================
  function entity(base, over) {
    const b = base || {}, o = over || {};
    const e = { id: o.id || b.id, is: (o.is || b.is || []).slice(), n: Object.assign({}, b.n, o.n), f: Object.assign({}, b.f, o.f), m: Object.assign({}, b.m, o.m),
      carry: (o.carry || b.carry || []).slice(), group: o.group || b.group || 1, from: o.from || b.from || 'draybridge', dir: o.dir || b.dir || 'in',
      time: o.time != null ? o.time : b.time != null ? b.time : 9, pull: null };
    const pl = o.pull !== undefined ? o.pull : b.pull;
    if (pl) e.pull = entity(typeof pl === 'string' ? PULLERS[pl] : pl);
    return e;
  }
  const PULLERS = { horse: { is: ['horse', 'animal'], n: { leg: 4, tail: 1, head: 1 }, f: { tame: true } }, pony: { is: ['pony', 'horse', 'animal'], n: { leg: 4, tail: 1, head: 1 }, f: { tame: true } },
    elephant: { is: ['elephant', 'animal'], n: { leg: 4, tail: 1, head: 1 }, f: { tame: true } }, goat: { is: ['goat', 'animal'], n: { leg: 4, horn: 2, tail: 1, head: 1 } },
    person: { is: ['person'], n: { leg: 2, head: 1 } }, dog: { is: ['dog', 'animal'], n: { leg: 4, tail: 1, head: 1 }, f: { tame: true } }, engine: { is: ['machine'], n: { wheel: 4 }, f: { loud: true } } };
  // A trick: fx { n: { wheels: -1 } adds, set: { f, m, n } sets, is: [...] replaces, time, dir, carry: ['+bread', '-lions'], group, from, pull }
  function apply(e, fx) {
    const x = entity(null, {}); Object.assign(x, e, { is: e.is.slice(), n: Object.assign({}, e.n), f: Object.assign({}, e.f), m: Object.assign({}, e.m), carry: e.carry.slice() });
    if (fx.n) Object.keys(fx.n).forEach(k => { x.n[k] = Math.max(0, (x.n[k] || 0) + fx.n[k]); });
    if (fx.set) ['f', 'm', 'n'].forEach(g => { if (fx.set[g]) Object.assign(x[g], fx.set[g]); });
    if (fx.is) x.is = fx.is.slice();
    if (fx.isAdd) x.is = x.is.concat(fx.isAdd);
    if (fx.time != null) x.time = fx.time;
    if (fx.dir) x.dir = fx.dir;
    if (fx.group) x.group = fx.group;
    if (fx.from) x.from = fx.from;
    if (fx.pull !== undefined) x.pull = fx.pull ? entity(typeof fx.pull === 'string' ? PULLERS[fx.pull] : fx.pull) : null;
    (fx.carry || []).forEach(c => { const it = c.slice(1); if (c[0] === '+') { if (x.carry.indexOf(it) < 0) x.carry.push(it); } else x.carry = x.carry.filter(y => y !== it); });
    return x;
  }
  const can = (e, need) => !need || Object.keys(need).every(k => (k === 'carry' ? e.carry.indexOf(need[k]) >= 0 : (e.n[k] || 0) >= need[k]));

  // =========================================================================
  // A day: every resident through every checkpoint. → { who: [{ id, out: 'pass' | 'trick' | 'stop', ev: [...] }], win, star, miss }
  // =========================================================================
  // texts: the ordinances as tokens; at: [{ place, w }]; who: [{ id, e (entity), tricks: [{ id, fx, need }], goal }]
  const PCACHE = new Map();                            // the same sentence is read again and again while the solver looks
  function parsed1(t) { const k = t.map(x => x.L || x.s).join(' '); let p = PCACHE.get(k); if (!p) { if (PCACHE.size > 400) PCACHE.clear(); p = parse(t); PCACHE.set(k, p); } return p; }
  function day(texts, at, who, star) {
    const parsed = texts.map(parsed1);
    const laws = at.map(a => makeLaw(parsed, a.place, a.w));
    const out = who.map(r => {
      let e = r.e; const evs = [], used = {}; let res = 'pass';
      for (let k = 0; k < laws.length && res !== 'stop'; k++) {
        let j = judge(e, laws[k]);
        evs.push({ k: 'read', at: k, v: j.v, t: j.t, o: j.o, why: j.why, time: e.time });
        if (j.v) continue;
        let ok = false;
        for (const tr of r.tricks || []) {
          if (used[tr.id] || !can(e, tr.need)) continue;
          const e2 = apply(e, tr.fx), j2 = judge(e2, laws[k]);
          if (j2.v) { used[tr.id] = 1; e = e2; ok = true; evs.push({ k: 'trick', at: k, id: tr.id }); evs.push({ k: 'read', at: k, v: true, t: j2.t, o: j2.o, why: j2.why, time: e.time }); break; }
        }
        if (ok) res = 'trick'; else res = 'stop';
      }
      evs.push({ k: res === 'stop' ? 'turn' : 'pass' });
      return { id: r.id, out: res, ev: evs, e };
    });
    const meets = (g, o) => (g === 'go' ? o !== 'stop' : g === 'no' ? o === 'stop' : g === 'calm' ? o === 'pass' : true);
    const miss = who.map((r, i) => (r.goal && !meets(r.goal, out[i].out) ? i : -1)).filter(i => i >= 0);
    const starMiss = (star || []).filter(s => !meets(s[1], out[s[0]].out)).map(s => s[0]);
    return { who: out, win: !miss.length, star: !miss.length && !starMiss.length, miss, starMiss };
  }

  function swap(toks, i, w) { const t = toks.slice(); t[i] = Object.assign({}, t[i], { L: w }); return t; }

  // =========================================================================
  // The town: who comes to the bridge, what they are, and the one trick each knows
  // =========================================================================
  const P2 = { leg: 2, head: 1 }, Q4 = { leg: 4, tail: 1, head: 1 };
  const TRICKS = {
    wheeloff: { say: 'Takes a wheel off. Limps across.', fx: { n: { wheel: -1 } }, need: { wheel: 2 } },
    twooff: { say: 'Takes two wheels off. Balances.', fx: { n: { wheel: -2 } }, need: { wheel: 3 } },
    backwards: { say: 'Walks backwards. Technically leaving.', fx: { dir: 'out' } },
    early: { say: 'Crosses a minute before dawn.', fx: { time: 5.98 } },
    late: { say: 'Crosses a minute before midnight.', fx: { time: 23.98 } },
    waitdawn: { say: 'Sleeps on the bank until dawn.', fx: { time: 6.5 } },
    hat: { say: 'It is not an elephant. It is a very wide hat.', fx: { is: ['hat'] } },
    hop: { say: 'Hops across on three legs.', fx: { n: { leg: -1 } }, need: { leg: 2 } },
    split: { say: 'Splits up. Crosses one at a time.', fx: { group: 1 } },
    scrub: { say: 'Scrubs the paint off in the river.', fx: { set: { f: { painted: false, wet: true } } } },
    hush: { say: 'Plays very, very softly.', fx: { set: { f: { loud: false } } } },
    sleep: { say: 'Is sung to sleep and carried.', fx: { set: { f: { sleeping: true, loud: false } } } },
    loaf: { say: 'Buys a loaf. Now carrying bread.', fx: { carry: ['+bread'] } },
    lamp: { say: 'Borrows a lamp.', fx: { n: { lamp: 1 } } },
    unhitch: { say: 'Unhitches the horse and pushes.', fx: { pull: 'person' } },
    person: { say: 'Is declared, by counsel, a person.', fx: { is: ['person'] } },
    stilts: { say: 'Takes the stilts off. Six feet now.', fx: { set: { m: { height: 6 } } } },
    native: { say: 'Waves a Draybridge birth certificate.', fx: { from: 'draybridge' } },
    aprons: { say: 'Puts on aprons. Bakers, all six.', fx: { isAdd: ['baker'] } },
    dump: { say: 'Tips the whole load into the river.', fx: { carry: ['-coal', '-timber', '-fish', '-hay', '-apples', '-cheese', '-lions', '-drums', '-flowers', '-milk', '-mail'] } },
    hide: { say: 'Hides the lions under loaves.', fx: { carry: ['-lions', '+bread'] } },
    dry: { say: 'Stands in the sun until dry.', fx: { set: { f: { wet: false } } } },
    paint: { say: 'Paints itself in a hurry.', fx: { set: { f: { painted: true } } } },
    tame: { say: 'Puts on a collar that says TAME.', fx: { set: { f: { tame: true } } } },
    hornsoff: { say: 'Saws the horns off. They grow back.', fx: { set: { n: { horn: 0 } } } },
    bell: { say: 'Ties a bell on.', fx: { n: { bell: 1 } } },
    bellsoff: { say: 'Stuffs the bells with socks.', fx: { set: { n: { bell: 0 } } } },
    kneel: { say: 'Kneels. Very, very low.', fx: { set: { m: { height: 4 } } } },
    lampsout: { say: 'Blows its lamps out.', fx: { set: { n: { lamp: 0 } } } },
    tail: { say: 'Ties its tail up out of sight.', fx: { set: { n: { tail: 0 } } } },
    deputize: { say: 'Is sworn in as a deputy. Briefly.', fx: { isAdd: ['official'] } },
    marry: { say: 'Marries a local on the bank.', fx: { from: 'draybridge' } },
    wake: { say: 'Is woken with a bucket of water.', fx: { set: { f: { sleeping: false, wet: true } } } },
    music: { say: 'Hums. Claims to be a musician.', fx: { isAdd: ['musician'] } },
    sitdown: { say: 'Sits in a cart and rides as cargo.', fx: { isAdd: ['cart'], n: { wheel: 2 } } }
  };
  // name, what it is, parts, features, measures (tons, feet), cargo, puller, home, hour, tricks, how it is drawn
  const CAST = {
    pell: { name: 'the bread cart', is: ['vehicle', 'cart'], n: { wheel: 2 }, f: { wooden: true }, m: { weight: 1, height: 4, width: 4, length: 6 }, carry: ['bread'], time: 5.5, tricks: ['wheeloff'], look: { kind: 'handcart', by: 'baker' } },
    ruddock: { name: 'the coal dray', is: ['vehicle', 'cart'], n: { wheel: 4 }, f: { wooden: true }, m: { weight: 3, height: 6, width: 6, length: 12 }, carry: ['coal'], pull: 'horse', time: 10, tricks: ['dump'], look: { kind: 'dray', by: 'horse' } },
    brill: { name: 'the fish barrow', is: ['vehicle', 'barrow'], n: { wheel: 1 }, f: { wet: true, wooden: true }, m: { weight: 1, height: 3, width: 2, length: 5 }, carry: ['fish'], time: 7, tricks: ['dry'], look: { kind: 'barrow', by: 'woman' } },
    hollins: { name: 'the milk float', is: ['vehicle', 'cart'], n: { wheel: 4 }, f: { wooden: true }, m: { weight: 2, height: 5, width: 5, length: 8 }, carry: ['milk'], pull: 'pony', time: 6.5, tricks: ['unhitch'], look: { kind: 'float', by: 'pony' } },
    mail: { name: 'the mail coach', is: ['vehicle', 'wagon'], n: { wheel: 4, lamp: 2 }, f: { painted: true }, m: { weight: 2, height: 9, width: 6, length: 12 }, carry: ['mail'], pull: 'horse', from: 'elsewhere', time: 11, tricks: ['lampsout'], look: { kind: 'coach', by: 'horse' } },
    pike: { name: 'the doctor’s trap', is: ['vehicle', 'cart'], n: { wheel: 2, lamp: 1 }, f: { painted: true }, m: { weight: 1, height: 6, width: 5, length: 8 }, pull: 'pony', time: 14, tricks: ['lampsout'], look: { kind: 'trap', by: 'pony' } },
    goats: { name: 'the goats', is: ['animal', 'goat'], n: { leg: 4, horn: 2, tail: 1, head: 1, bell: 1 }, m: { weight: 1, height: 3, width: 2, length: 4 }, group: 5, time: 8, tricks: ['hop'], look: { kind: 'goat' } },
    band: { name: 'the silver band', is: ['person', 'musician', 'band'], n: P2, f: { loud: true }, m: { weight: 1, height: 6 }, carry: ['drums'], group: 7, time: 15, tricks: ['hush'], look: { kind: 'band' } },
    school: { name: 'the school', is: ['person', 'child'], n: P2, f: { loud: true }, m: { weight: 1, height: 3 }, group: 11, time: 8.5, tricks: ['split'], look: { kind: 'children' } },
    mayor: { name: 'the Mayor', is: ['person', 'official'], n: P2, m: { weight: 1, height: 5 }, time: 10.5, tricks: [], look: { kind: 'person', hat: 'tricorn', coat: 'chain' } },
    vicar: { name: 'the vicar', is: ['person'], n: P2, m: { weight: 1, height: 6 }, time: 9.5, tricks: ['deputize'], look: { kind: 'person', hat: 'wide', coat: 'cassock' } },
    grinder: { name: 'the knife grinder', is: ['person', 'machine'], n: { leg: 2, head: 1, wheel: 1, bell: 1 }, m: { weight: 1, height: 5 }, time: 12.5, tricks: ['bellsoff'], look: { kind: 'grinder' } },
    cows: { name: 'the cows', is: ['animal', 'cow'], n: { leg: 4, horn: 2, tail: 1, head: 1, bell: 1 }, f: { tame: true }, m: { weight: 1, height: 5, width: 3, length: 7 }, group: 6, time: 17, tricks: ['split'], look: { kind: 'cow' } },
    sheep: { name: 'the sheep', is: ['animal', 'sheep'], n: { leg: 4, tail: 1, head: 1 }, f: { tame: true }, m: { weight: 1, height: 3 }, group: 20, time: 7.5, tricks: ['split'], look: { kind: 'sheep' } },
    hay: { name: 'the hay wain', is: ['vehicle', 'cart'], n: { wheel: 4 }, f: { wooden: true }, m: { weight: 2, height: 10, width: 7, length: 12 }, carry: ['hay'], pull: 'horse', time: 16, tricks: ['dump'], look: { kind: 'wain', by: 'horse' } },
    apples: { name: 'the cider cart', is: ['vehicle', 'cart'], n: { wheel: 2 }, f: { wooden: true }, m: { weight: 1, height: 4 }, carry: ['apples'], pull: 'pony', time: 13, tricks: ['unhitch'], look: { kind: 'trap', by: 'pony', load: 'apples' } },
    flower: { name: 'the flower barrow', is: ['vehicle', 'barrow'], n: { wheel: 1 }, f: { painted: true, wooden: true }, m: { weight: 1, height: 3 }, carry: ['flowers'], time: 8, tricks: ['dump'], look: { kind: 'barrow', by: 'woman', load: 'flowers' } },
    baker: { name: 'the baker', is: ['person', 'baker'], n: P2, m: { weight: 1, height: 6 }, carry: ['bread'], time: 21, tricks: [], look: { kind: 'person', hat: 'cap', coat: 'apron' } },
    clementine: { name: 'Clementine the goat', is: ['animal', 'goat'], n: { leg: 4, horn: 2, tail: 1, head: 1 }, f: { tame: true }, m: { weight: 1, height: 3 }, time: 9.6, tricks: ['hornsoff'], look: { kind: 'goat', small: true } },
    ambrose: { name: 'Ambrose the bull', is: ['animal', 'cow'], n: { leg: 4, horn: 2, tail: 1, head: 1 }, f: { tame: true }, m: { weight: 4, height: 5, width: 3, length: 8 }, time: 11, tricks: ['kneel'], look: { kind: 'cow', bull: true } },
    tull: { name: 'the schoolmistress’s tricycle', is: ['person'], n: { leg: 2, head: 1, wheel: 3 }, m: { weight: 1, height: 5 }, time: 8.4, tricks: ['wheeloff'], look: { kind: 'tricycle' } },
    fitch: { name: 'Uncle Fitch the party clown', is: ['person', 'clown'], n: P2, f: { painted: true }, m: { weight: 1, height: 6 }, time: 17, tricks: ['scrub'], look: { kind: 'clowns' } },
    dog: { name: 'Biscuit the Mayor’s dog', is: ['animal', 'dog'], n: { leg: 4, tail: 1, head: 1 }, f: { tame: true, loud: true }, m: { weight: 0, height: 1 }, time: 10.4, tricks: ['tail'], look: { kind: 'dog' } },
    timber: { name: 'the timber wagon', is: ['vehicle', 'wagon'], n: { wheel: 6 }, f: { wooden: true }, m: { weight: 6, height: 7, width: 7, length: 20 }, carry: ['timber'], pull: 'horse', from: 'cobbe', time: 12, tricks: ['twooff'], look: { kind: 'longwagon', by: 'horse' } },
    cheese: { name: 'the cheese cart', is: ['vehicle', 'cart'], n: { wheel: 2 }, f: { wooden: true }, m: { weight: 1, height: 4 }, carry: ['cheese'], pull: 'pony', from: 'cobbe', time: 21, tricks: ['loaf'], look: { kind: 'trap', by: 'pony', load: 'cheese' } },
    engine: { name: 'the traction engine', is: ['vehicle', 'machine'], n: { wheel: 4, lamp: 2 }, f: { loud: true }, m: { weight: 8, height: 10, width: 7, length: 14 }, from: 'cobbe', time: 13, tricks: ['lampsout'], look: { kind: 'engine' } },
    brewer: { name: 'the brewers’ dray', is: ['vehicle', 'cart'], n: { wheel: 4 }, f: { painted: true, loud: true }, m: { weight: 4, height: 7, width: 6, length: 12 }, carry: ['apples'], pull: 'horse', from: 'cobbe', time: 18, tricks: ['scrub'], look: { kind: 'dray', by: 'horse', load: 'barrels' } },
    surveyor: { name: 'the surveyor from Cobbe', is: ['person', 'official'], n: P2, m: { weight: 1, height: 6 }, from: 'cobbe', time: 9, tricks: ['marry'], look: { kind: 'person', hat: 'bowler', coat: 'long', prop: 'chain' } },
    wagon: { name: 'the circus wagon', is: ['vehicle', 'wagon', 'circus'], n: { wheel: 4, lamp: 2 }, f: { painted: true, striped: true, wooden: true }, m: { weight: 4, height: 11, width: 7, length: 16 }, pull: 'horse', from: 'elsewhere', time: 20, tricks: ['unhitch'], look: { kind: 'circuswagon', by: 'horse' }, say: { unhitch: 'Unhitches the horse. The clowns push.' } },
    hortense: { name: 'Hortense the elephant', is: ['animal', 'elephant'], n: Object.assign({}, Q4), f: { tame: true }, m: { weight: 5, height: 10, width: 6, length: 11 }, from: 'elsewhere', time: 20.5, tricks: ['hat'], look: { kind: 'elephant' } },
    clowns: { name: 'the six clowns', is: ['person', 'clown'], n: P2, f: { painted: true, loud: true }, m: { weight: 1, height: 6 }, group: 6, from: 'elsewhere', time: 19.5, tricks: ['aprons'], look: { kind: 'clowns' } },
    calliope: { name: 'the steam organ', is: ['vehicle', 'machine'], n: { wheel: 4 }, f: { loud: true, painted: true }, m: { weight: 3, height: 9, width: 6, length: 10 }, from: 'elsewhere', time: 21, tricks: ['hush'], look: { kind: 'calliope' }, say: { hush: 'Plays one note. Very softly.' } },
    lions: { name: 'the lion wagon', is: ['vehicle', 'wagon'], n: { wheel: 4 }, f: { loud: true, painted: true }, m: { weight: 3, height: 8, width: 6, length: 12 }, carry: ['lions'], pull: 'horse', from: 'elsewhere', time: 22, tricks: ['hide'], look: { kind: 'cage', by: 'horse' } },
    tom: { name: 'Long Tom on stilts', is: ['person'], n: P2, m: { weight: 1, height: 14 }, from: 'elsewhere', time: 19, tricks: ['stilts'], look: { kind: 'stilts' } },
    quist: { name: 'the circus lawyer', is: ['person', 'lawyer'], n: P2, m: { weight: 1, height: 6 }, from: 'elsewhere', time: 19.8, tricks: ['native'], look: { kind: 'person', hat: 'top', coat: 'tails', prop: 'case' } },
    pony: { name: 'Nutmeg the circus pony', is: ['animal', 'pony', 'horse'], n: Object.assign({}, Q4), f: { tame: true, painted: true }, m: { weight: 1, height: 4 }, from: 'elsewhere', time: 19.2, tricks: ['scrub'], look: { kind: 'horse', plume: true } },
    cannon: { name: 'the human cannonball', is: ['vehicle', 'machine'], n: { wheel: 2 }, f: { loud: true, painted: true }, m: { weight: 2, height: 5, width: 4, length: 9 }, from: 'elsewhere', time: 21.5, tricks: ['person'], look: { kind: 'cannon' }, say: { person: 'The cannonball is inside. It is a person.' } }
  };
  const CIRCUS = { wagon: 1, hortense: 1, clowns: 1, calliope: 1, lions: 1, tom: 1, quist: 1, pony: 1, cannon: 1 };

  // =========================================================================
  // A case: one sentence, a few words that may change, a crowd that must be sorted,
  // and the residents who arrive next, each looking for the hole in the latest wording.
  // =========================================================================
  const AT = [{ place: 'bridge', w: {} }];
  const ALL = { NOUN: 1, PART: 1, NUM: 1, COMP: 1, WITH: 1, ADJ: 1, ITEM: 1, TPREP: 1, TIME: 1, CONJ: 1, MEAS: 1, TOWN: 1, QUANT: 1, VERB: 1 };
  function person(id, goal, over) {
    const c = CAST[id], o = over || {}, tl = o.tricks || c.tricks || [];
    return { id, goal, e: entity(c, o), tricks: tl.filter(t => TRICKS[t]).map(t => ({ id: t, fx: TRICKS[t].fx, need: TRICKS[t].need, say: (c.say && c.say[t]) || TRICKS[t].say })) };
  }
  // 'pell+ goats- dog' → residents; + must get across, - must be kept out
  function crowdOf(s, over) {
    return (s || '').split(/\s+/).filter(Boolean).map(x => { const m = /^([a-z]+)([+-]?)$/.exec(x); if (!m || !CAST[m[1]]) throw new Error('who is ' + x); return person(m[1], m[2] === '-' ? 'no' : m[2] === '+' ? 'go' : '', (over || {})[m[1]]); });
  }
  const KEYS = { stranger: 1, resident: 1, thing: 1 };          // words that sort everybody at once: only where a case asks for them
  const wordsOf = pos => Object.keys(LEX).filter(w => LEX[w].pos === pos);
  const ORDER = { NUM: (a, b) => LEX[a].v - LEX[b].v, TIME: (a, b) => LEX[a].v - LEX[b].v };
  // The words that fan out from an open place: the authored ones, or those that change something for somebody here
  function choices(texts, o, i, people, n, seed, given, keys) {
    const t = texts[o][i], pos = t.pos;
    if (given) return given.split(' ').filter(w => LEX[w] && LEX[w].pos === pos && w !== t.L).slice(0, n);
    const r = K.rng(seed), sig = w => { const tt = texts.slice(); tt[o] = swap(texts[o], i, w); try { return day(tt, AT, people).who.map(x => x.out[0]).join(''); } catch (e) { return null; } };
    const base = sig(t.L), seen = {}, groups = [];
    r.shuffle(wordsOf(pos).filter(w => w !== t.L && (keys || !KEYS[w]))).forEach(w => { const s = sig(w); if (s == null) return; if (!seen[s]) { seen[s] = []; groups.push(s); } seen[s].push(w); });
    const out = [];
    groups.sort((a, b) => (a === base) - (b === base));
    for (let round = 0; out.length < n && round < 12; round++) groups.forEach(s => { if (out.length < n && seen[s][round]) out.push(seen[s][round]); });
    return out.sort(ORDER[pos] || (() => 0));
  }
  // spec: { s, open: 'cart two', who, pool, x: { id: over }, opts: { cart: 'goat cow' }, max }
  function makeCase(spec, n, seed) {
    const texts = [].concat(spec.s).map(tokens);
    texts.forEach(t => parse(t));
    const crowd = crowdOf(spec.who, spec.x), pool = crowdOf(spec.pool, spec.x), everyone = crowd.concat(pool);
    const open = [];
    (spec.open || '').split(' ').filter(Boolean).forEach(w => {
      const [lem, k] = w.split('#'); let seen = 0;
      texts.forEach((t, o) => t.forEach((x, i) => { if (x.L === lem && ++seen === (+k || 1) && parse(t).slots.indexOf(i) >= 0) open.push({ o, i }); }));
    });
    if (!open.length) throw new Error('nothing open in ' + spec.s);
    open.forEach((p, q) => { p.orig = texts[p.o][p.i].L; p.opts = choices(texts, p.o, p.i, everyone, n || 6, (seed || 'c') + ':' + q, spec.opts && spec.opts[p.orig], spec.k); });
    const C = { texts, open, crowd, pool, max: spec.max || 3 };
    if (!fixes(C, texts, crowd).length) {                 // fewer words: one that sorts the first crowd must be there
      const all = open.map((p, q) => choices(texts, p.o, p.i, everyone, 99, (seed || 'c') + ':' + q, null, spec.k));
      for (let q = 0; q < open.length; q++) { const w = all[q].find(w => judgeAll(edit(texts, open[q], w), crowd).win); if (w) { open[q].opts[open[q].opts.length - 1] = w; open[q].opts.sort(ORDER[LEX[w].pos] || (() => 0)); break; } }
    }
    return C;
  }
  // the words one may put in an open place now: its options and its first word, not the one standing there
  const menu = (C, texts, k) => { const p = C.open[k], now = texts[p.o][p.i].L; return [p.orig].concat(p.opts).filter((w, q, a) => w !== now && a.indexOf(w) === q); };
  function edit(texts, p, w) { const t = texts.slice(); t[p.o] = swap(texts[p.o], p.i, w); return t; }
  const judgeAll = (texts, people) => day(texts, AT, people);
  // every one-word change that sorts these people
  function fixes(C, texts, people) {
    const out = [];
    C.open.forEach((p, k) => menu(C, texts, k).forEach(w => { if (judgeAll(edit(texts, p, w), people).win) out.push({ k, w }); }));
    return out;
  }
  // who comes next: the first of the pool still to come whom the wording now lets down, and whom one word can sort
  function nextComer(C, texts, crowd, gone) {
    for (const r of C.pool) {
      if (gone[r.id]) continue;
      const all = crowd.concat([r]);
      if (judgeAll(texts, all).win) continue;
      if (fixes(C, texts, all).length) return r;
    }
    return null;
  }
  // anybody still to come who would get the better of this wording
  const leaks = (C, texts, crowd, gone) => C.pool.filter(r => !gone[r.id] && !judgeAll(texts, crowd.concat([r])).win);

  // The whole tree of good moves, for the tests and the par: → { rounds, best: fewest edits, tight: can end watertight }
  function solve(C, limit) {
    let nodes = 0;
    function go(texts, crowd, gone, round) {
      if (++nodes > (limit || 4000)) return { min: 9, max: 0, tight: false, loose: false, cut: true };
      const fx = fixes(C, texts, crowd);
      let best = { min: 9, max: 0, tight: false, loose: false };
      for (const f of fx) {
        const t2 = edit(texts, C.open[f.k], f.w);
        const nx = round < C.max ? nextComer(C, t2, crowd, gone) : null;
        let r;
        if (nx) { const g2 = Object.assign({}, gone); g2[nx.id] = 1; const sub = go(t2, crowd.concat([nx]), g2, round + 1); r = { min: sub.min + 1, max: sub.max + 1, tight: sub.tight, loose: sub.loose, cut: sub.cut }; }
        else { const lk = !!leaks(C, t2, crowd, gone).length; r = { min: 1, max: 1, tight: !lk, loose: lk }; }
        best = { min: Math.min(best.min, r.min), max: Math.max(best.max, r.max), tight: best.tight || r.tight, loose: best.loose || r.loose, cut: best.cut || r.cut };
      }
      return best;
    }
    const r = go(C.texts, C.crowd, {}, 1);
    r.nodes = nodes;
    return r;
  }

  // =========================================================================
  // The cases: the sentence, the words that may change, who stands at the bridge, who comes next.
  // + must get across, - must be kept out. Found with a search over the town, then chosen and ordered by hand.
  // =========================================================================
  const CASES = [
    { s: 'No cart may cross the bridge.', open: 'cart', who: 'pell+ goats-', pool: 'pony-', opts: { cart: 'goat sheep cow animal elephant hat' }, x: { goats: { tricks: [] } } },
    { s: 'No painted vehicle may cross the bridge.', open: 'painted', who: 'flower+ calliope-', pool: 'wagon- goats+' },
    { s: 'No cart may cross the bridge after dawn.', open: 'dawn', who: 'brewer+ hay+', pool: 'goats+ cheese-' },
    { s: 'No vehicle with more than two wheels may cross the bridge.', open: 'two', who: 'pell+ ruddock+ timber-', pool: 'mail+', x: { timber: { tricks: ['wheeloff'] } } },
    { s: 'Only carts may cross the bridge.', open: 'only cart', who: 'flower+ band+ ambrose+', pool: 'hollins+ dog+ quist-' },
    { s: 'No cart may cross the bridge after dawn.', open: 'cart dawn', who: 'calliope- engine- fitch+', pool: 'brewer- vicar+ timber+' },
    { s: 'No vehicle with more than two wheels may cross the bridge.', open: 'vehicle two', who: 'grinder+ engine+ wagon-', pool: 'lions- fitch+ ambrose+' },
    { s: 'No loud person may cross the bridge.', open: 'loud person', who: 'apples+ brewer+ surveyor-', pool: 'clementine- clowns- baker+' },
    { s: 'No animal heavier than three tons may cross the bridge.', open: 'animal three', who: 'hortense- vicar+ brewer-', pool: 'grinder+ mail+ lions-', k: 1 },
    { s: 'No stranger may cross the bridge after dusk.', open: 'stranger dusk', who: 'engine+ tom- pony-', pool: 'band+ cheese+ quist-' },
    { s: 'No wagon pulled by a horse may cross the bridge.', open: 'wagon horse', who: 'cheese- school+ grinder+', pool: 'hollins+ dog+ mail+' },
    { s: 'No vehicle without a lamp may cross the bridge after dusk.', open: 'without dusk', who: 'timber+ pike+ brewer-', pool: 'surveyor+ hollins+ apples+' },
    { s: 'No painted vehicle may cross the bridge after dusk.', open: 'painted vehicle dusk', who: 'wagon- grinder+ cheese-', pool: 'baker+ engine- ruddock+' },
    { s: 'No vehicle with more than two wheels may cross the bridge after dusk.', open: 'vehicle two dusk', who: 'school+ flower+ timber-', pool: 'engine+ brill+ cows+' },
    { s: 'No vehicle from Cobbe may cross the bridge, unless carrying bread.', open: 'vehicle Cobbe bread', who: 'calliope- wagon- brill+', pool: 'lions- baker+ cheese-' },
    { s: 'No animal taller than eight feet may cross the bridge.', open: 'animal taller eight', who: 'hortense- cows+ dog+', pool: 'lions- engine+ fitch+', k: 1 },
    { s: 'Only carts may cross the bridge before noon.', open: 'only cart noon', who: 'school- clementine- mail+', pool: 'tom- hollins+ hortense-' },
    { s: 'No person in a group of more than two may cross the bridge.', open: 'person more two', who: 'hollins+ quist- band+', pool: 'goats- pony- sheep+', full: 1 },
    { s: 'No loud machine may cross the bridge after teatime.', open: 'loud machine teatime', who: 'hay+ ambrose+ lions-', pool: 'brewer+ mayor+ wagon-' },
    { s: 'Every vehicle crossing the bridge must have a lamp after dusk.', open: 'vehicle lamp dusk', who: 'hortense- timber+ dog+', pool: 'tom- brewer+ pony-', k: 1, full: 1 },
    { s: 'No animal with horns may cross the bridge, unless it is tame.', open: 'animal horn tame', who: 'cheese+ goats+ ambrose-', pool: 'pony- vicar+ fitch+' },
    { s: 'No wet vehicle may cross the bridge before noon.', open: 'wet vehicle noon', who: 'flower- goats+ ambrose+', pool: 'brill- timber- brewer+' },
    { s: 'Every animal crossing the bridge must be tame.', open: 'animal tame', who: 'clowns- goats+ hay+', pool: 'sheep+ band+ tull-' },
    { s: 'No clown may cross the bridge, unless carrying flowers.', open: 'clown flowers', who: 'pike+ quist- tom-', pool: 'dog- grinder- clowns-' },
    { s: 'No stranger may cross the bridge before dawn, unless carrying mail.', open: 'stranger dawn mail', who: 'tom- pony- hay+', pool: 'school+ cheese+ calliope-' },
    { s: 'No painted wagon may cross the bridge after dusk.', open: 'painted wagon after dusk', who: 'hay+ clowns- clementine+', pool: 'brewer+ mayor- quist- pike+', max: 4 },
    { s: 'No animal heavier than three tons may cross the bridge after dusk.', open: 'animal heavier three dusk', who: 'wagon- pike+ hollins+', pool: 'tull+ cheese+ baker+ lions-', max: 4 },
    { s: 'No vehicle with more than two wheels may cross the bridge after dusk, unless carrying bread.', open: 'vehicle two dusk bread', who: 'brewer- grinder+ hay+', pool: 'fitch+ brill+ flower+ lions-', max: 4 },
    { s: ['No hat may cross the bridge.', 'A hat is anything wider than five feet.'], open: 'hat wider five', who: 'fitch- school+ tom-', pool: 'hortense- flower+ dog+ cows-', max: 4 },
    { s: ['No circus may cross the bridge.', 'A circus is any wagon that is painted.'], open: 'wagon painted', who: 'baker+ timber- ambrose+', pool: 'vicar+ engine- fitch+ wagon-', max: 4 },
    { s: 'Every person crossing the bridge must carry bread after dusk.', open: 'person bread dusk', who: 'hay+ clowns- cannon-', pool: 'vicar+ engine+ tom- lions-', max: 4, k: 1 },
    { s: 'No creature with more than two legs may cross the bridge after dusk.', open: 'creature two leg dusk', who: 'ambrose+ quist- cheese+', pool: 'brill+ grinder+ tom- brewer+', max: 4 },
    { s: 'Only carts with fewer than five wheels may cross the bridge after noon.', open: 'only fewer five noon', who: 'surveyor+ mayor- calliope-', pool: 'pike+ quist- vicar- brewer-', max: 4 },
    { s: 'No wild animal may cross the bridge, unless pulled by a horse.', open: 'wild animal horse', who: 'school+ brill+ pony-', pool: 'surveyor+ goats+ hortense- cannon-', max: 4, k: 1 },
    { s: 'No machine heavier than two tons may cross the bridge before dusk.', open: 'machine heavier two dusk', who: 'engine- baker+ calliope-', pool: 'lions- cannon- clowns- surveyor+', max: 4, k: 1 },
    { s: 'No striped vehicle may cross the bridge, unless it is empty.', open: 'striped vehicle empty', who: 'brill+ wagon- fitch+', pool: 'mail- lions- cannon- ruddock+', max: 4, k: 1 },
    { s: 'No person taller than seven feet may cross the bridge after teatime.', open: 'person taller seven teatime', who: 'tom- timber+ ruddock+', pool: 'pony- cows+ brill+ quist-', max: 4 },
    { s: 'No vehicle may cross the bridge after dusk, unless it is lit.', open: 'vehicle dusk lit', who: 'cheese- wagon- ruddock+', pool: 'lions- apples+ clementine+ engine-', max: 4, k: 1 },
    { s: 'No stranger in a group of more than three may cross the bridge.', open: 'stranger more three', who: 'wagon- flower+ engine-', pool: 'clowns- pike+ tull+ hortense-', max: 4 }
  ];

  // The daily: one of these a day, the same for everybody
  const DAILY = [
    { s: 'No cart may cross the bridge after dawn.', open: 'cart dawn', who: 'apples+ brewer+ cows-', pool: 'pony- surveyor+ vicar- ambrose-', max: 4 },
    { s: 'No loud person may cross the bridge.', open: 'loud person', who: 'clowns- tom- engine+', pool: 'pell+ fitch+ goats- mayor-', max: 4 },
    { s: 'No animal heavier than three tons may cross the bridge.', open: 'animal three', who: 'hortense- mayor+ timber-', pool: 'vicar+ hollins+ cannon- brill+', max: 4, k: 1 },
    { s: 'No wagon pulled by a horse may cross the bridge.', open: 'wagon horse', who: 'ruddock+ pike+ wagon-', pool: 'goats+ cheese+ apples+ mail+', max: 4 },
    { s: 'No vehicle with more than two wheels may cross the bridge after dusk.', open: 'vehicle two dusk', who: 'goats+ pell+ timber-', pool: 'flower+ brill+ ambrose+ hay+', max: 4 },
    { s: 'No vehicle from Cobbe may cross the bridge, unless carrying bread.', open: 'vehicle Cobbe bread', who: 'dog+ calliope- ruddock+', pool: 'cheese- fitch+ apples+ mayor+', max: 4 },
    { s: 'No animal taller than eight feet may cross the bridge.', open: 'animal taller eight', who: 'hortense- engine- vicar+', pool: 'dog+ band+ clowns- pony-', max: 4, k: 1 },
    { s: 'Only carts may cross the bridge before noon.', open: 'only cart noon', who: 'vicar+ sheep- ambrose+', pool: 'brill- pike+ goats- hollins-', max: 4 },
    { s: 'No person in a group of more than two may cross the bridge.', open: 'person more two', who: 'pell+ timber+ tull-', pool: 'cheese+ band- ruddock+ engine+', max: 4 },
    { s: 'No loud machine may cross the bridge after teatime.', open: 'loud machine teatime', who: 'calliope- brill+ apples+', pool: 'wagon- engine+ fitch+ timber+', max: 4 },
    { s: 'Every vehicle crossing the bridge must have a lamp after dusk.', open: 'vehicle lamp dusk', who: 'pony- baker+ calliope-', pool: 'cheese- tom- wagon- brill+', max: 4, k: 1 },
    { s: 'Every animal crossing the bridge must be tame.', open: 'animal tame', who: 'goats+ school+ engine-', pool: 'mayor+ dog+ flower+ wagon-', max: 4 },
    { s: 'No clown may cross the bridge, unless carrying flowers.', open: 'clown flowers', who: 'cheese- baker+ fitch+', pool: 'tull+ hollins+ grinder+ calliope-', max: 4 },
    { s: 'No stranger may cross the bridge before dawn, unless carrying mail.', open: 'stranger dawn mail', who: 'brill+ pony- hay+', pool: 'pike+ surveyor+ cheese+ timber+', max: 4 },
    { s: 'No vehicle with more than two wheels may cross the bridge after dusk, unless carrying bread.', open: 'vehicle two dusk bread', who: 'wagon- pike+ hollins-', pool: 'mail+ mayor+ flower+ cheese+', max: 4 },
    { s: ['No hat may cross the bridge.', 'A hat is anything wider than five feet.'], open: 'hat wider five', who: 'cheese- pike+ mail+', pool: 'goats+ pony- quist- timber+', max: 4 },
    { s: 'Every person crossing the bridge must carry bread after dusk.', open: 'person bread dusk', who: 'brill+ calliope- cannon-', pool: 'wagon- hortense- tom- lions-', max: 4, k: 1 },
    { s: 'No creature with more than two legs may cross the bridge after dusk.', open: 'creature two leg dusk', who: 'vicar+ quist- apples+', pool: 'fitch- grinder+ pony- clowns-', max: 4 },
    { s: 'Only carts with fewer than five wheels may cross the bridge after noon.', open: 'only fewer five noon', who: 'fitch+ wagon- pike+', pool: 'cheese- apples+ flower+ surveyor+', max: 4 },
    { s: 'No wild animal may cross the bridge, unless pulled by a horse.', open: 'wild animal horse', who: 'fitch+ pell+ pony-', pool: 'hollins+ ambrose+ school+ dog+', max: 4, k: 1 },
    { s: 'No machine heavier than two tons may cross the bridge before dusk.', open: 'machine heavier two dusk', who: 'brill+ calliope- hay+', pool: 'pike+ goats+ engine- lions-', max: 4, k: 1 },
    { s: 'No striped vehicle may cross the bridge, unless it is empty.', open: 'striped vehicle empty', who: 'cheese- dog+ brill+', pool: 'ambrose+ wagon- engine- brewer+', max: 4, k: 1 },
    { s: 'No person taller than seven feet may cross the bridge after teatime.', open: 'person taller seven teatime', who: 'calliope- mayor+ hollins+', pool: 'engine- brewer- apples+ band+', max: 4 },
    { s: 'No vehicle may cross the bridge after dusk, unless it is lit.', open: 'vehicle dusk lit', who: 'brill+ ambrose+ cannon-', pool: 'cheese+ clementine+ tom- lions-', max: 4, k: 1 },
    { s: 'No stranger in a group of more than three may cross the bridge.', open: 'stranger more three', who: 'vicar+ pony- hortense-', pool: 'calliope- clowns- cows+ clementine+', max: 4 },
    { s: 'No cart may cross the bridge after dawn.', open: 'cart dawn', who: 'lions- dog+ engine+', pool: 'surveyor+ brewer+ calliope- timber+', max: 4 },
    { s: 'No animal heavier than three tons may cross the bridge.', open: 'animal three', who: 'timber- ambrose+ brill+', pool: 'vicar+ wagon- brewer- cannon-', max: 4, k: 1 },
    { s: 'No stranger may cross the bridge after dusk.', open: 'stranger dusk', who: 'hay+ pony- quist-', pool: 'school+ cows- sheep+ ambrose+', max: 4 },
    { s: 'No wagon pulled by a horse may cross the bridge.', open: 'wagon horse', who: 'surveyor+ vicar+ wagon-', pool: 'pike+ mail+ mayor+ ambrose+', max: 4 },
    { s: 'No vehicle from Cobbe may cross the bridge, unless carrying bread.', open: 'vehicle Cobbe bread', who: 'wagon- goats+ dog+', pool: 'pell+ timber- engine- brewer+', max: 4 },
    { s: 'No animal taller than eight feet may cross the bridge.', open: 'animal taller eight', who: 'calliope- wagon- cows+', pool: 'tom- flower+ lions- ruddock+', max: 4, k: 1 },
    { s: 'Only carts may cross the bridge before noon.', open: 'only cart noon', who: 'dog- mail+ brill+', pool: 'brewer+ clementine- clowns- pell+', max: 4 },
    { s: 'No person in a group of more than two may cross the bridge.', open: 'person more two', who: 'tom- engine+ brill+', pool: 'clowns- pony- apples+ pike+', max: 4 },
    { s: 'No loud machine may cross the bridge after teatime.', open: 'loud machine teatime', who: 'pike+ baker+ brewer-', pool: 'flower+ apples+ cheese- band+', max: 4 },
    { s: 'Every vehicle crossing the bridge must have a lamp after dusk.', open: 'vehicle lamp dusk', who: 'pony- baker- brewer+', pool: 'hollins+ sheep- vicar- clementine+', max: 4, k: 1 },
    { s: 'Every animal crossing the bridge must be tame.', open: 'animal tame', who: 'ruddock+ clowns- goats+', pool: 'band- tull+ apples+ cheese+', max: 4 },
    { s: 'No clown may cross the bridge, unless carrying flowers.', open: 'clown flowers', who: 'hay- band+ engine-', pool: 'mail+ brewer- fitch+ timber-', max: 4 },
    { s: 'No stranger may cross the bridge before dawn, unless carrying mail.', open: 'stranger dawn mail', who: 'calliope- band+ sheep+', pool: 'wagon- fitch+ cheese+ hollins+', max: 4 },
    { s: 'No vehicle with more than two wheels may cross the bridge after dusk, unless carrying bread.', open: 'vehicle two dusk bread', who: 'sheep+ timber- ambrose+', pool: 'ruddock+ pike+ mail+ dog+', max: 4 },
    { s: ['No hat may cross the bridge.', 'A hat is anything wider than five feet.'], open: 'hat wider five', who: 'timber+ pony- sheep-', pool: 'ambrose+ tom- dog- hollins+', max: 4 }
  ];
  function caseOf(spec, diff) {                          // easy: one newcomer fewer; hard: more words and one more newcomer
    const C = makeCase(spec, diff === 'hard' ? 8 : 6, 'c');
    if (diff === 'easy' && !spec.full) C.max = Math.max(1, C.max - 1);
    if (diff === 'hard') C.max += 1;
    return C;
  }

  // =========================================================================
  // What is kept: stars of each case, tricks seen, dailies, the best roulette. Old saves (the case reached, errata) become stars.
  // =========================================================================
  const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  function clean(raw) {
    raw = isObj(raw) ? raw : {};
    const o = { v: 2, s: {}, seen: {}, d: {}, rb: 0 }, inCase = n => /^\d{1,3}$/.test(n) && +n >= 1 && +n <= CASES.length;
    if (raw.v === 2 && isObj(raw.s)) Object.keys(raw.s).forEach(n => { const v = Math.floor(raw.s[n]); if (inCase(n) && v >= 1) o.s[n] = Math.min(3, v); });
    else if (isObj(raw.res)) Object.keys(raw.res).forEach(n => { const r = raw.res[n]; if (inCase(n) && isObj(r)) o.s[n] = r.s ? 2 : 1; });
    if (isObj(raw.seen)) Object.keys(raw.seen).forEach(t => { if (TRICKS[t] && raw.seen[t]) o.seen[t] = 1; });
    if (isObj(raw.d)) Object.keys(raw.d).forEach(x => { const v = Math.floor(raw.d[x]); if (/^\d{4}-\d\d-\d\d$/.test(x) && v > 0) o.d[x] = Math.min(3, v); });
    o.rb = K.clamp(Math.floor(raw.rb) || 0, 0, 9999);
    return o;
  }
  function merge(a, b) {
    const o = { v: 2, s: Object.assign({}, a.s), seen: Object.assign({}, a.seen, b.seen), d: Object.assign({}, a.d), rb: Math.max(a.rb, b.rb) };
    Object.keys(b.s).forEach(n => { o.s[n] = Math.max(o.s[n] || 0, b.s[n]); });
    Object.keys(b.d).forEach(n => { o.d[n] = Math.max(o.d[n] || 0, b.d[n]); });
    return o;
  }

  const Rules = { LEX, TRICKS, CAST, CIRCUS, CASES, DAILY, tokens, render, surface, parse, day, swap, entity, apply, person, crowdOf, choices, makeCase, caseOf, menu, edit, fixes, nextComer, leaks, solve, judgeAll, clean, merge };
  if (NODE) { module.exports = Rules; return; }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // Wood engravings, drawn in code: cream paper, ink lines, hatching for shade, one vermilion.
  // Figures stand on y = 0 and face right; a unit is about two inches.
  // =========================================================================
  const INK = '#2b241d', PAPER = '#f3ead6', PAPER2 = '#e8dbbf', RED = '#b8392a', FAINT = '#7d7062';
  const Art = (function () {
    let S = 1;                                          // pixels per unit now: lines stay as thin as ink
    const lw = k => (k || 1.2) / S;
    // a shape: path, paper fill, hatching in its bounding box [x0, y0, x1, y1], ink line
    function shape(g, path, o) {
      o = o || {};
      g.beginPath(); path(g);
      if (o.fill !== false) { g.fillStyle = o.fill || PAPER; g.fill(); }
      if (o.h) { g.save(); g.clip(); lines(g, o.box, o.h[0], o.h[1], o.h[2]); if (o.x) lines(g, o.box, o.h[0] + 90, o.h[1] * 1.3, o.h[2]); g.restore(); g.beginPath(); path(g); }
      if (o.line !== false) { g.strokeStyle = o.ink || INK; g.lineWidth = lw(o.w); g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
    }
    // parallel lines at angle a (degrees), gap in units, over a box
    function lines(g, b, a, gap, col) {
      if (!b) return;
      const [x0, y0, x1, y1] = b, r = a * Math.PI / 180, dx = Math.cos(r), dy = Math.sin(r), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, R = Math.hypot(x1 - x0, y1 - y0) / 2 + 1;
      g.beginPath();
      for (let d = -R; d <= R; d += gap) { const px = cx - dy * d, py = cy + dx * d; g.moveTo(px - dx * R, py - dy * R); g.lineTo(px + dx * R, py + dy * R); }
      g.strokeStyle = col || INK; g.lineWidth = lw(0.6); g.stroke();
    }
    const ell = (x, y, rx, ry, rot) => g => g.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2);
    const poly = pts => g => { g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); };
    const rect = (x, y, w, h) => g => g.rect(x, y, w, h);
    function stroke(g, path, w, col) { g.beginPath(); path(g); g.strokeStyle = col || INK; g.lineWidth = lw(w); g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); }
    const seg = (pts) => g => { g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); };
    function txt(g, s, x, y, size, o) { o = o || {}; g.save(); g.scale(1 / S, 1 / S); g.font = (o.style || '700') + ' ' + Math.round(size * S) + 'px ' + (o.font || 'Georgia, "Times New Roman", serif'); g.fillStyle = o.col || INK; g.textAlign = o.align || 'center'; g.textBaseline = o.base || 'middle'; g.fillText(s, x * S, y * S); g.restore(); }

    // ---- wheels: spoked, a far one paler and behind
    function wheel(g, x, y, r, far, o) {
      o = o || {};
      g.save(); if (far) g.globalAlpha = 0.5;
      shape(g, ell(x, y, r, r), { w: 1.3 });
      stroke(g, ell(x, y, r * 0.8, r * 0.8), 0.7);
      const n = o.sun ? 12 : r > 10 ? 10 : 8, rot = o.rot || 0;
      g.beginPath();
      for (let k = 0; k < n; k++) { const a = rot + k * Math.PI * 2 / n; g.moveTo(x + Math.cos(a) * r * 0.16, y + Math.sin(a) * r * 0.16); g.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); }
      g.strokeStyle = o.sun && o.red ? RED : INK; g.lineWidth = lw(o.sun ? 1.1 : 0.8); g.stroke();
      shape(g, ell(x, y, r * 0.18, r * 0.18), { fill: INK });
      g.restore();
    }
    // n wheels under a body from x0 to x1: the near side carries ceil(n/2), the far side the rest
    function wheels(g, n, x0, x1, r, o) {
      const near = Math.ceil(n / 2), far = Math.floor(n / 2), at = (k, m) => (m === 1 ? (x0 + x1) / 2 : x0 + (x1 - x0) * k / (m - 1));
      for (let k = 0; k < far; k++) wheel(g, at(k, far) + r * 0.35, -r - 1.2, r, true, o);
      return () => { for (let k = 0; k < near; k++) wheel(g, at(k, near), -r, r, false, o); };
    }

    // ---- loads: what is carried shows
    function load(g, carry, x0, x1, top) {
      const w = x1 - x0;
      carry.forEach(it => {
        if (it === 'bread') for (let k = 0; k < 4; k++) { const x = x0 + w * (0.15 + k * 0.22); shape(g, ell(x, top - 3, w * 0.11, 3.2), { h: [20, 1.6], box: [x - 6, top - 7, x + 6, top] }); stroke(g, seg([x - 2, top - 5, x - 1, top - 2, x + 1, top - 5, x + 2, top - 2]), 0.6); }
        else if (it === 'coal') shape(g, g => { g.moveTo(x0 + 2, top); g.quadraticCurveTo(x0 + w * 0.3, top - 11, x0 + w * 0.5, top - 9); g.quadraticCurveTo(x0 + w * 0.7, top - 13, x1 - 2, top); g.closePath(); }, { fill: '#5a4f45', h: [35, 1.2], x: 1, box: [x0, top - 14, x1, top] });
        else if (it === 'fish') for (let k = 0; k < 3; k++) { const x = x0 + w * (0.25 + k * 0.25), y = top - 2 - (k % 2) * 2; shape(g, g => { g.moveTo(x - 6, y); g.quadraticCurveTo(x, y - 4, x + 5, y); g.quadraticCurveTo(x, y + 3, x - 6, y); g.lineTo(x - 9, y - 3); g.lineTo(x - 9, y + 3); g.closePath(); }, { h: [0, 1.3], box: [x - 9, y - 4, x + 5, y + 3] }); }
        else if (it === 'milk') for (let k = 0; k < 3; k++) { const x = x0 + w * (0.2 + k * 0.3); shape(g, poly([x - 4, top, x - 4, top - 9, x - 2, top - 12, x + 2, top - 12, x + 4, top - 9, x + 4, top]), { h: [90, 1.4], box: [x + 1, top - 12, x + 4, top] }); stroke(g, seg([x - 2.5, top - 13.5, x + 2.5, top - 13.5]), 1.1); }
        else if (it === 'mail') for (let k = 0; k < 2; k++) { const x = x0 + w * (0.3 + k * 0.4); shape(g, g => { g.moveTo(x - 6, top); g.quadraticCurveTo(x - 7, top - 9, x - 1, top - 11); g.lineTo(x + 1, top - 11); g.quadraticCurveTo(x + 7, top - 9, x + 6, top); g.closePath(); }, { h: [60, 1.6], box: [x - 7, top - 11, x + 7, top] }); txt(g, 'GR', x, top - 5, 3.6); }
        else if (it === 'flowers') for (let k = 0; k < 5; k++) { const x = x0 + w * (0.15 + k * 0.18), y = top - 4 - (k % 2) * 3; stroke(g, seg([x, top, x, y]), 0.7); shape(g, ell(x, y, 2.4, 2.4), { fill: k % 2 ? RED : PAPER }); }
        else if (it === 'cheese') for (let k = 0; k < 2; k++) { const x = x0 + w * (0.3 + k * 0.4); shape(g, ell(x, top - 4, 6, 4), { h: [0, 1.6], box: [x - 6, top - 4, x + 6, top] }); stroke(g, seg([x - 6, top - 4, x + 6, top - 4]), 0.7); }
        else if (it === 'apples' || it === 'barrels') for (let k = 0; k < 3; k++) { const x = x0 + w * (0.2 + k * 0.3); shape(g, rect(x - 5, top - 11, 10, 11), { h: [90, 1.8], box: [x - 5, top - 11, x + 5, top] }); stroke(g, seg([x - 5, top - 3, x + 5, top - 3]), 0.8); stroke(g, seg([x - 5, top - 8, x + 5, top - 8]), 0.8); }
        else if (it === 'hay') shape(g, g => { g.moveTo(x0 - 2, top); g.bezierCurveTo(x0 - 6, top - 30, x1 + 6, top - 34, x1 + 2, top); g.closePath(); }, { h: [75, 1.5], box: [x0 - 6, top - 34, x1 + 6, top] });
        else if (it === 'timber') for (let k = 0; k < 3; k++) { const y = top - 3.5 - k * 5.5, a = x0 - 4 + (k % 2) * 3, b = x1 + 2 - (k % 2) * 3; shape(g, rect(a, y - 2.8, b - a, 5.6), { h: [0, 1.6], box: [a, y - 3, b, y + 3] }); shape(g, ell(b, y, 2, 2.8), {}); stroke(g, ell(b, y, 0.9, 1.3), 0.5); }
        else if (it === 'drums') { shape(g, rect(x0 + w * 0.3, top - 10, w * 0.4, 10), { h: [0, 2.2], box: [x0, top - 10, x1, top] }); stroke(g, seg([x0 + w * 0.3, top - 10, x0 + w * 0.5, top, x0 + w * 0.7, top - 10]), 0.7); }
      });
    }

    // ---- the person: feet at 0, head at about -42
    function person(g, L, e, t, walk) {
      const ph = walk ? Math.sin(t * 9) : 0, h = L.small ? 0.62 : 1;
      g.save(); g.scale(h, h);
      const legs = (e && e.n && e.n.leg != null) ? e.n.leg : 2;
      // legs, the far one first
      if (legs >= 2) stroke(g, seg([-1, -20, -2 - ph * 4, -1, 1 - ph * 4, -0.5]), 2.4, '#4a4037');
      if (legs >= 1) stroke(g, seg([1, -20, 2 + ph * 4, -1, 5 + ph * 4, -0.5]), 2.6);
      const coat = L.coat || 'coat';
      const long = coat === 'cassock' || coat === 'long' || coat === 'shawl' || coat === 'dress';
      const hem = long ? -6 : -17;
      shape(g, poly([-5.5, -36, 5.5, -36, 7 + (long ? 2 : 0), hem, -7 - (long ? 2 : 0), hem]), { fill: coat === 'apron' ? PAPER : PAPER2, h: [-60, coat === 'cassock' ? 1 : 1.7], x: coat === 'cassock' || coat === 'fur', box: [-9, -36, 9, hem] });
      if (coat === 'apron' || (e && e.is && e.is.indexOf('baker') >= 0 && e.is.indexOf('cart') < 0)) shape(g, poly([-4, -30, 4, -30, 5, -10, -5, -10]), { fill: PAPER });
      if (coat === 'tails') shape(g, poly([-5, -20, -10, -8, -6, -8, -2, -18]), { fill: INK });
      if (coat === 'chain') { stroke(g, g => g.arc(0, -36, 5, 0.2, Math.PI - 0.2), 1.6, '#8a6a20'); shape(g, ell(0, -30.5, 1.8, 1.8), { fill: RED }); }
      if (coat === 'shawl') shape(g, poly([-6, -36, 6, -36, 0, -26]), { fill: PAPER, h: [45, 1.2], box: [-6, -36, 6, -26] });
      if (coat === 'fur') stroke(g, seg([-6, -35, 6, -35]), 3, FAINT);
      // arm, head
      stroke(g, seg([3, -34, 7 + ph * 2, -24, 8, -21]), 2.2);
      shape(g, ell(1, -41.5, 4.6, 5), {});
      stroke(g, seg([4.8, -41, 6.2, -39.5, 4.8, -39]), 0.8);
      shape(g, ell(3.4, -42.5, 0.6, 0.6), { fill: INK, line: false });
      hat(g, L.hat, 1, -45.5);
      if (L.prop === 'case') shape(g, rect(5, -22, 7, 5), { fill: INK });
      if (L.prop === 'stick') stroke(g, seg([9, -24, 11, 0]), 1.4);
      if (L.prop === 'chain') { stroke(g, seg([8, -22, 13, -14, 16, -2]), 0.8); }
      g.restore();
    }
    function hat(g, k, x, y) {
      if (k === 'top') { shape(g, rect(x - 4, y - 9, 8, 9), { fill: INK }); shape(g, rect(x - 6.5, y - 0.8, 13, 1.6), { fill: INK }); }
      else if (k === 'bowler') { shape(g, g => { g.arc(x, y, 4.8, Math.PI, 0); g.closePath(); }, { fill: INK }); shape(g, rect(x - 6.5, y - 0.6, 13, 1.4), { fill: INK }); }
      else if (k === 'bonnet') shape(g, g => { g.arc(x - 1, y + 2.5, 6.2, Math.PI * 0.8, Math.PI * 2.05); g.closePath(); }, { h: [30, 1.1], box: [x - 8, y - 4, x + 6, y + 4] });
      else if (k === 'cap') { shape(g, g => { g.arc(x, y + 0.5, 4.8, Math.PI, 0); g.closePath(); }, { h: [0, 1], box: [x - 5, y - 5, x + 5, y] }); shape(g, poly([x + 3, y, x + 9, y + 0.6, x + 3, y + 1.4]), { fill: INK }); }
      else if (k === 'tricorn') shape(g, poly([x - 8, y + 0.5, x, y - 6, x + 8, y + 0.5, x, y - 1.5]), { fill: INK });
      else if (k === 'wide') { shape(g, ell(x, y + 0.2, 9, 1.6), { fill: INK }); shape(g, g => { g.arc(x, y, 4.2, Math.PI, 0); g.closePath(); }, { fill: INK }); }
      else if (k === 'feather') { shape(g, g => { g.arc(x, y + 1, 5, Math.PI, 0); g.closePath(); }, { fill: INK }); shape(g, g => { g.moveTo(x - 2, y - 3); g.quadraticCurveTo(x - 9, y - 14, x - 4, y - 16); g.quadraticCurveTo(x - 3, y - 9, x - 2, y - 3); }, { fill: RED }); }
      else if (k === 'cone') { shape(g, poly([x - 4.5, y + 1, x + 1, y - 13, x + 4.5, y + 1]), { fill: PAPER, h: [60, 1.4], box: [x - 5, y - 13, x + 5, y + 1] }); shape(g, ell(x + 1, y - 13.5, 1.8, 1.8), { fill: RED }); }
      else if (k === 'peaked') { shape(g, rect(x - 4.5, y - 3.5, 9, 4), { fill: INK }); shape(g, poly([x + 2, y + 0.5, x + 8, y + 1.5, x + 2, y + 1.8]), { fill: INK }); }
    }
    function clown(g, e, t, walk, k) {
      const ph = walk ? Math.sin(t * 9 + k) : 0;
      stroke(g, seg([-1, -18, -3 - ph * 4, -1]), 2.4, '#4a4037'); stroke(g, seg([1, -18, 3 + ph * 4, -1]), 2.6);
      shape(g, ell(-3 - ph * 4, -0.8, 4.5, 1.8), { fill: INK }); shape(g, ell(4 + ph * 4, -0.8, 5, 2), { fill: INK });
      const painted = e.f.painted;
      shape(g, g => { g.moveTo(-6, -34); g.lineTo(6, -34); g.quadraticCurveTo(10, -24, 7, -17); g.lineTo(-7, -17); g.quadraticCurveTo(-10, -24, -6, -34); }, { fill: PAPER, h: painted ? null : [50, 2], box: [-10, -34, 10, -17] });
      if (painted) for (let q = 0; q < 3; q++) shape(g, poly([0, -32 + q * 5, 2.2, -30 + q * 5, 0, -28 + q * 5, -2.2, -30 + q * 5]), { fill: RED, line: false });
      shape(g, poly([-7, -35, -4, -38, -1, -35, 2, -38, 5, -35, 8, -37, 6, -33, -6, -33]), { fill: PAPER });
      stroke(g, seg([3, -32, 8 + ph * 2, -24]), 2.2);
      shape(g, ell(1, -41.5, 4.6, 5), { fill: PAPER });
      if (painted) { shape(g, ell(5.2, -41, 1.5, 1.5), { fill: RED }); stroke(g, g => g.arc(1.5, -40, 3, 0.3, Math.PI - 0.3), 0.9, RED); }
      else shape(g, ell(5.2, -41, 1.2, 1.2), {});
      hat(g, 'cone', 0, -45.5);
    }
    function musician(g, e, t, walk, k) {
      person(g, { hat: 'peaked', coat: 'coat' }, e, t + k, walk);
      if (k === 0) { shape(g, ell(10, -26, 6, 6), { h: [20, 1.3], box: [4, -32, 16, -20] }); stroke(g, ell(10, -26, 3.5, 3.5), 0.8); }
      else if (k === 1 && e.carry.indexOf('drums') >= 0) { shape(g, rect(4, -27, 9, 9), { h: [0, 2], box: [4, -27, 13, -18] }); stroke(g, seg([4, -27, 8.5, -18, 13, -27]), 0.7); }
      else stroke(g, seg([5, -30, 14, -33]), 1.6);
    }

    // ---- animals
    function legs4(g, x0, x1, top, len, n, t, walk, thick) {
      const ph = walk ? Math.sin(t * 8) : 0, xs = [x1, x0], far = [x1 + 2, x0 + 2], lift = n < 4;
      // far legs (paler), then near ones; with three, the near front one is lifted
      g.save(); g.globalAlpha = 0.6; far.forEach((x, k) => stroke(g, seg([x, top, x + (k ? ph : -ph) * 3, 0]), thick)); g.restore();
      xs.forEach((x, k) => { if (lift && k === 0) stroke(g, seg([x, top, x + 5, -len * 0.45, x + 7, -len * 0.4]), thick); else stroke(g, seg([x, top, x + (k ? -ph : ph) * 3, 0]), thick); });
    }
    function goat(g, L, e, t, walk) {
      const sm = L.small ? 0.85 : 1; g.save(); g.scale(sm, sm);
      legs4(g, -9, 9, -12, 12, e.n.leg, t, walk, 1.8);
      stroke(g, seg([-12, -20, -16, -26]), 1.6);
      shape(g, ell(0, -17, 13, 6.5), { h: [-70, 1.9], box: [-13, -17, 13, -10] });
      shape(g, poly([9, -20, 14, -29, 18, -29, 20, -24, 16, -21]), { h: [-70, 1.7], box: [9, -29, 20, -20] });
      if (e.n.horn) { stroke(g, g => { g.moveTo(15, -29); g.quadraticCurveTo(11, -38, 6, -34); }, 1.6); stroke(g, g => { g.moveTo(17, -29); g.quadraticCurveTo(15, -37, 10, -36); }, 1.2); }
      stroke(g, seg([19, -23, 19, -19, 18, -18]), 1);
      shape(g, ell(17.5, -26, 0.7, 0.7), { fill: INK, line: false });
      if (e.n.bell) { stroke(g, seg([12, -21, 13, -18]), 0.7); shape(g, poly([11.5, -18, 14.5, -18, 15.5, -15, 10.5, -15]), { fill: PAPER }); }
      g.restore();
    }
    function cow(g, L, e, t, walk) {
      const k = L.bull ? 1.12 : L.ox ? 1.18 : 1; g.save(); g.scale(k, k);
      legs4(g, -15, 14, -18, 18, e.n.leg, t, walk, 2.6);
      if (e.n.tail) stroke(g, g => { g.moveTo(-20, -30); g.quadraticCurveTo(-24, -22, -22, -12); }, 1.2);
      shape(g, g => { g.moveTo(-20, -32); g.quadraticCurveTo(-21, -18, -14, -17); g.lineTo(14, -17); g.quadraticCurveTo(20, -20, 19, -33); g.quadraticCurveTo(0, -37, -20, -32); }, { h: L.bull ? [-60, 1.1] : [-60, 2], x: L.bull, box: [-21, -36, 20, -17] });
      if (!L.bull) [[-8, -28, 5, 3.5], [6, -24, 4, 3]].forEach(p => shape(g, ell(p[0], p[1], p[2], p[3], 0.3), { fill: INK, line: false }));
      shape(g, poly([17, -33, 26, -36, 30, -30, 28, -25, 22, -24]), { h: [-60, 1.8], box: [17, -36, 30, -24] });
      if (e.n.horn) { stroke(g, g => { g.moveTo(22, -35); g.quadraticCurveTo(20, -42, 25, -43); }, 1.6); }
      shape(g, ell(26, -32, 0.8, 0.8), { fill: INK, line: false });
      if (L.bull) stroke(g, ell(30, -26, 1.6, 1.6), 0.9, '#8a6a20');
      if (L.ox) shape(g, rect(16, -39, 4, 8), { fill: INK });
      if (e.n.bell) { shape(g, poly([21, -24, 24, -24, 25, -20, 20, -20]), { fill: PAPER }); }
      g.restore();
    }
    function horse(g, L, e, t, walk) {
      const k = L.pony ? 0.78 : 1; g.save(); g.scale(k, k);
      legs4(g, -13, 12, -26, 26, e && e.n ? e.n.leg : 4, t, walk, 2.2);
      stroke(g, g => { g.moveTo(-17, -36); g.quadraticCurveTo(-24, -30, -21, -18); }, 2.2, '#4a4037');
      shape(g, g => { g.moveTo(-17, -37); g.quadraticCurveTo(-18, -26, -12, -25); g.lineTo(12, -25); g.quadraticCurveTo(18, -27, 16, -38); g.quadraticCurveTo(0, -41, -17, -37); }, { h: [-55, 1.8], box: [-18, -41, 18, -25] });
      shape(g, poly([12, -37, 20, -50, 24, -52, 30, -44, 27, -42, 21, -45, 17, -33]), { h: [-55, 1.6], box: [12, -52, 30, -33] });
      stroke(g, seg([13, -38, 19, -49, 22, -52]), 1.8, INK);
      shape(g, ell(24, -48, 0.7, 0.7), { fill: INK, line: false });
      if (L.plume || (e && e.f && e.f.painted && e.is && e.is.indexOf('pony') >= 0)) shape(g, g => { g.moveTo(22, -52); g.quadraticCurveTo(18, -64, 25, -62); g.quadraticCurveTo(24, -57, 23, -52); }, { fill: RED });
      g.restore();
    }
    function elephant(g, L, e, t, walk) {
      const ph = walk ? Math.sin(t * 5) : 0, n = e.n.leg;
      // far legs, body, near legs
      g.save(); g.globalAlpha = 0.6; [[17, -20], [-15, -20]].forEach(([x], q) => shape(g, rect(x + 3 - 4 + (q ? ph : -ph) * 2, -24, 8, 24), { fill: PAPER2 })); g.restore();
      stroke(g, g => { g.moveTo(-28, -44); g.quadraticCurveTo(-34, -34, -31, -26); }, 1.2);
      shape(g, g => { g.moveTo(-28, -40); g.bezierCurveTo(-30, -68, 22, -72, 28, -52); g.lineTo(28, -28); g.quadraticCurveTo(0, -22, -26, -26); g.closePath(); }, { h: [-65, 2.1], box: [-31, -70, 29, -24] });
      [[-4, -62, -6, -30], [6, -64, 4, -30]].forEach(w => stroke(g, g => { g.moveTo(w[0], w[1]); g.quadraticCurveTo(w[0] - 3, -46, w[2], w[3]); }, 0.5));
      const legsAt = n >= 4 ? [[-18, 0], [14, 0]] : n === 3 ? [[-18, 0], [14, 1]] : [[-18, 0]];
      legsAt.forEach(([x, up], q) => { const lift = up ? 9 : 0, dx = (q ? -ph : ph) * 2; shape(g, poly([x - 5 + dx, -28, x + 5 + dx, -28, x + 5.5 + dx + lift * 0.6, -lift, x - 5.5 + dx + lift * 0.6, -lift]), { h: [-65, 2.2], box: [x - 6, -28, x + 12, 0] }); stroke(g, seg([x - 4 + dx + lift * 0.6, -lift - 1.5, x + 4 + dx + lift * 0.6, -lift - 1.5]), 0.5); });
      // head, ear, trunk, tusk
      shape(g, g => { g.moveTo(20, -66); g.bezierCurveTo(36, -72, 44, -60, 40, -48); g.bezierCurveTo(43, -36, 46, -22, 50, -16); g.quadraticCurveTo(52, -12, 48, -13); g.bezierCurveTo(41, -22, 35, -34, 30, -40); g.lineTo(22, -40); g.closePath(); }, { h: [-65, 2.3], box: [20, -72, 52, -12] });
      shape(g, g => { g.moveTo(24, -62); g.bezierCurveTo(14, -64, 10, -46, 16, -38); g.quadraticCurveTo(22, -36, 28, -44); g.closePath(); }, { fill: PAPER2, h: [20, 1.6], box: [10, -64, 28, -36] });
      shape(g, g => { g.moveTo(34, -42); g.quadraticCurveTo(40, -36, 44, -38); g.quadraticCurveTo(40, -40, 36, -45); }, { fill: PAPER });
      shape(g, ell(33, -55, 1, 1), { fill: INK, line: false });
      if (e.is.indexOf('hat') >= 0 && e.is.indexOf('animal') < 0) {
        shape(g, g => { g.arc(30, -66, 7, Math.PI, 0); g.closePath(); }, { fill: INK }); shape(g, ell(30, -66, 12, 2), { fill: INK });
        tag(g, 'HAT', -2, -54);
      }
    }
    function dog(g, L, e, t, walk) {
      legs4(g, -6, 6, -7, 7, e.n.leg, t, walk, 1.5);
      stroke(g, seg([-8, -11, -11, -17]), 1.4);
      shape(g, ell(0, -10, 8.5, 4), { h: [-60, 1.5], box: [-9, -14, 9, -6] });
      shape(g, poly([6, -12, 9, -18, 14, -17, 15, -13, 10, -11]), { h: [-60, 1.4], box: [6, -18, 15, -11] });
      shape(g, poly([9, -17, 9, -21, 11.5, -18]), { fill: INK });
      shape(g, ell(12.3, -16, 0.6, 0.6), { fill: INK, line: false });
    }
    function sheep(g, L, e, t, walk, k) {
      legs4(g, -6, 6, -7, 8, 4, t + k, walk, 1.5);
      shape(g, g => { for (let a = 0; a < 12; a++) { const r = a * Math.PI / 6, rr = 2.6; g.moveTo(Math.cos(r) * 9 + rr, -12 + Math.sin(r) * 5.5); g.arc(Math.cos(r) * 9, -12 + Math.sin(r) * 5.5, rr, 0, Math.PI * 2); } g.moveTo(9, -12); g.ellipse(0, -12, 9, 5.5, 0, 0, Math.PI * 2); }, { fill: PAPER });
      shape(g, ell(11, -14, 3, 2.4), { fill: INK });
    }
    function tag(g, s, x, y, red) {
      const w = s.length * 3.6 + 5;
      stroke(g, seg([x + w / 2, y - 4, x + w / 2 + 3, y - 9]), 0.6);
      shape(g, rect(x, y - 4, w, 8), { fill: PAPER, ink: red ? RED : INK });
      txt(g, s, x + w / 2, y + 0.3, 4.6, { col: red ? RED : INK });
    }

    // ---- vehicles: a body over its wheels, pulled or pushed
    const VEH = {
      handcart: { L: 34, r: 8, top: -22, bot: -12, by: 'pushed' }, barrow: { L: 26, r: 6, top: -16, bot: -10, by: 'pushed' },
      dray: { L: 52, r: 9, top: -20, bot: -14 }, float: { L: 42, r: 8, top: -24, bot: -13 }, coach: { L: 52, r: 10, top: -50, bot: -16 }, trap: { L: 30, r: 12, top: -24, bot: -14 },
      wain: { L: 54, r: 10, top: -22, bot: -15 }, longwagon: { L: 76, r: 8, top: -18, bot: -12 }, engine: { L: 50, r: 13, top: -40, bot: -16, self: 1 },
      circuswagon: { L: 62, r: 11, top: -66, bot: -18 }, cage: { L: 54, r: 10, top: -50, bot: -16 }, calliope: { L: 48, r: 9, top: -40, bot: -15, self: 1 }, cannon: { L: 34, r: 11, top: -22, bot: -14, self: 1 }
    };
    function vehicle(g, L, e, t, walk) {
      const V = VEH[L.kind], half = V.L / 2, n = e.n.wheel || 0, rot = walk ? -t * 6 : 0;
      const tilt = n % 2 === 1 && n > 1 ? 0.035 : 0;              // a missing wheel: one corner sags
      // the one who pushes stands behind; the one who pulls in front
      const pusher = !e.pull && (V.by === 'pushed' || L.kind === 'barrow' || L.kind === 'handcart');
      if (e.pull) { g.save(); g.translate(half + 26, 0); figure(g, pullLook(e.pull), e.pull, t, walk); g.restore(); stroke(g, seg([half - 2, V.bot - 2, half + 14, V.bot - 8]), 1.4); }
      g.save(); g.rotate(tilt);
      const front = wheels(g, n, -half + V.r + 2, half - V.r - 2, n === 1 ? V.r : V.r, { rot, sun: L.kind === 'circuswagon', red: e.f.painted });
      body(g, L, e, V, half);
      front();
      if (n === 0 && L.kind !== 'cannon') { stroke(g, seg([-half + 4, V.bot, -half + 4, 0]), 1.6); stroke(g, seg([half - 4, V.bot, half - 4, 0]), 1.6); }
      g.restore();
      if (pusher) { stroke(g, seg([-half + 2, V.bot - 2, -half - 10, V.bot - 8]), 1.4); g.save(); g.translate(-half - 16, 0); person(g, { hat: L.by === 'baker' ? 'cap' : L.by === 'woman' ? 'bonnet' : 'cap', coat: L.by === 'baker' ? 'apron' : L.by === 'woman' ? 'shawl' : 'coat' }, null, t, walk); g.restore(); }
      if ((e.n.lamp || 0) > 0) for (let k = 0; k < Math.min(2, e.n.lamp); k++) { const x = k ? -half + 3 : half - 3, y = V.top + 6; stroke(g, seg([x, y + 3, x, y + 7]), 0.8); shape(g, poly([x - 2, y + 3, x + 2, y + 3, x + 2.5, y - 2, x - 2.5, y - 2]), { fill: night > 0.4 ? '#fff6d8' : PAPER }); }
      if ((e.n.bell || 0) > 0 && L.kind !== 'grinder') shape(g, poly([half - 8, V.top - 1, half - 5, V.top - 1, half - 4, V.top + 3, half - 9, V.top + 3]), { fill: PAPER });
    }
    const pullLook = p => (p.is.indexOf('elephant') >= 0 ? { kind: 'elephant' } : p.is.indexOf('person') >= 0 ? { kind: 'person', hat: 'cap' } : p.is.indexOf('goat') >= 0 ? { kind: 'goat' } : p.is.indexOf('dog') >= 0 ? { kind: 'dog' } : { kind: 'horse', pony: p.is.indexOf('pony') >= 0 });
    function body(g, L, e, V, half) {
      const top = V.top, bot = V.bot, k = L.kind, red = e.f.painted;
      if (k === 'handcart' || k === 'dray' || k === 'float' || k === 'wain' || k === 'longwagon') {
        const lo = k === 'dray' || k === 'longwagon' ? bot - 5 : top;
        shape(g, rect(-half, lo, V.L, bot - lo), { h: [0, 2.2], box: [-half, lo, half, bot] });
        if (k === 'float') for (let q = 0; q <= 4; q++) stroke(g, seg([-half + q * V.L / 4, top, -half + q * V.L / 4, top - 6]), 0.8);
        if (red) stroke(g, seg([-half, lo + 1.5, half, lo + 1.5]), 1.4, RED);
        load(g, e.carry.concat(L.load ? [L.load] : []), -half + 3, half - 3, lo);
      } else if (k === 'barrow') {
        shape(g, poly([-half, top, half, top - 2, half - 5, bot, -half + 4, bot]), { h: [10, 1.8], box: [-half, top - 2, half, bot] });
        if (red) stroke(g, seg([-half + 1, top + 1.5, half - 1, top - 0.5]), 1.4, RED);
        load(g, e.carry.concat(L.load && e.carry.indexOf(L.load) < 0 ? [L.load] : []), -half + 3, half - 4, top);
      } else if (k === 'trap') {
        shape(g, poly([-half + 4, bot, half - 6, bot, half - 4, bot - 8, -half + 2, bot - 9]), { h: [0, 2], box: [-half, bot - 9, half, bot] });
        if (red) stroke(g, seg([-half + 3, bot - 4, half - 5, bot - 4]), 1.4, RED);
        load(g, e.carry.concat(L.load && e.carry.indexOf(L.load) < 0 ? [L.load] : []), -half + 2, -2, bot - 9);
        g.save(); g.translate(2, bot + 6); person(g, { hat: 'top', coat: 'coat' }, null, 0, false); g.restore();
      } else if (k === 'coach') {
        shape(g, g => { g.moveTo(-half, bot); g.lineTo(-half + 3, top + 8); g.quadraticCurveTo(0, top, half - 3, top + 8); g.lineTo(half, bot); g.closePath(); }, { fill: red ? PAPER : PAPER2, h: [0, 2.4], box: [-half, top, half, bot] });
        [-half * 0.5, half * 0.15].forEach(x => shape(g, rect(x, top + 11, 13, 12), { fill: PAPER }));
        if (red) { stroke(g, seg([-half + 1, bot - 4, half - 1, bot - 4]), 2, RED); stroke(g, g => { g.moveTo(-half + 4, top + 9); g.quadraticCurveTo(0, top + 2, half - 4, top + 9); }, 1.2, RED); }
        load(g, e.carry, -half + 8, half - 8, top + 4);
      } else if (k === 'engine') {
        shape(g, rect(-half + 8, top + 10, V.L - 14, 18), { h: [0, 1.6], box: [-half, top + 10, half, top + 28] });
        [-6, 8].forEach(x => stroke(g, seg([x, top + 10, x, top + 28]), 1.6));
        shape(g, rect(half - 14, top - 14, 5, 24), { fill: INK });
        shape(g, rect(-half, top - 2, 14, 32), { h: [90, 1.6], box: [-half, top - 2, -half + 14, top + 30] });
        shape(g, ell(-half + 18, top + 4, 7, 7), {});
        if (e.f.loud) for (let q = 0; q < 3; q++) shape(g, ell(half - 12 - q * 7, top - 18 - q * 4, 4 + q, 3 + q), { fill: PAPER, h: [30, 2.2], box: [half - 30, top - 30, half, top - 12] });
      } else if (k === 'circuswagon' || k === 'cage' || k === 'calliope') {
        const roof = k === 'circuswagon';
        shape(g, g => { g.moveTo(-half, bot); g.lineTo(-half, top + 8); if (roof) g.quadraticCurveTo(0, top - 6, half, top + 8); else g.lineTo(half, top + 8); g.lineTo(half, bot); g.closePath(); }, { fill: PAPER, h: k === 'cage' ? null : [0, 2.6], box: [-half, top - 6, half, bot] });
        if (k === 'circuswagon') {
          if (e.f.striped) for (let q = 0; q < 7; q++) { const x = -half + 4 + q * (V.L - 8) / 6; shape(g, rect(x - 1.8, top + 10, 3.6, bot - top - 14), { fill: red ? RED : INK, line: false }); }
          shape(g, rect(-half * 0.55, top + 22, half * 1.1, 13), { fill: PAPER });
          txt(g, 'MAZZARD', 0, top + 28.5, 7.2, { col: red ? RED : INK });
          stroke(g, g => { g.moveTo(-half + 2, top + 9); g.quadraticCurveTo(0, top - 3, half - 2, top + 9); }, 1.4, red ? RED : INK);
          shape(g, rect(half - 14, bot - 22, 9, 22), { fill: PAPER2 });
        } else if (k === 'cage') {
          if (e.carry.indexOf('lions') >= 0) [[-12, 1], [10, -1]].forEach(([x, f]) => { g.save(); g.translate(x, bot - 4); g.scale(f, 1); shape(g, ell(0, -12, 11, 7), { h: [-60, 2], box: [-11, -19, 11, -5] }); shape(g, g => { for (let a = 0; a < 10; a++) { const r = a * Math.PI / 5; g.moveTo(9 + Math.cos(r) * 7, -18 + Math.sin(r) * 7); g.lineTo(9 + Math.cos(r) * 2, -18 + Math.sin(r) * 2); } }, { fill: false, w: 1.6 }); shape(g, ell(9, -18, 4, 4), { fill: PAPER }); if (e.f.sleeping) txt(g, 'z', 14, -26, 6, { style: 'italic 700' }); g.restore(); });
          else load(g, e.carry, -half + 4, half - 4, bot - 2);
          for (let q = 0; q <= 10; q++) stroke(g, seg([-half + q * V.L / 10, top + 8, -half + q * V.L / 10, bot]), 1.1);
          if (red) { stroke(g, seg([-half, top + 8, half, top + 8]), 2.2, RED); stroke(g, seg([-half, bot, half, bot]), 2.2, RED); }
        } else {
          for (let q = 0; q < 9; q++) { const x = -half + 5 + q * (V.L - 10) / 8, hh = 10 + ((q * 7) % 5) * 3; shape(g, rect(x - 1.8, top + 8 - hh, 3.6, hh), { fill: PAPER }); }
          if (red) stroke(g, seg([-half + 2, top + 16, half - 2, top + 16]), 2.2, RED);
          if (e.f.loud) for (let q = 0; q < 3; q++) shape(g, ell(-half + 12 + q * 12, top - 16 - q * 3, 4, 3), { fill: PAPER });
        }
      } else if (k === 'cannon') {
        g.save(); g.translate(0, bot - 2); g.rotate(-0.42);
        shape(g, poly([-half, -5, half, -7, half, 7, -half, 5]), { fill: PAPER2, h: [0, 1.7], box: [-half, -7, half, 7] });
        if (red) for (let q = 0; q < 3; q++) shape(g, ell(-half + 10 + q * 9, 0, 1.8, 1.8), { fill: RED, line: false });
        g.restore();
      }
    }

    // ---- one resident, any kind: what it is and has shows in how it is drawn
    let night = 0;
    function figure(g, L, e, t, walk) {
      const k = L.kind;
      if (VEH[k]) return vehicle(g, L, e, t, walk);
      if (k === 'person') return person(g, L, e, t, walk);
      if (k === 'goat') return goat(g, L, e, t, walk);
      if (k === 'cow') return cow(g, L, e, t, walk);
      if (k === 'horse') return horse(g, L, e, t, walk);
      if (k === 'elephant') return elephant(g, L, e, t, walk);
      if (k === 'dog') return dog(g, L, e, t, walk);
      if (k === 'grinder') { g.save(); g.translate(10, 0); wheel(g, 0, -7, 7, false, { rot: walk ? -t * 6 : 0 }); shape(g, rect(-6, -18, 12, 4), { h: [0, 1.6], box: [-6, -18, 6, -14] }); shape(g, ell(0, -22, 5, 5), {}); g.restore(); stroke(g, seg([-2, -14, 6, -16]), 1.4); return person(g, { hat: 'cap', coat: 'apron' }, e, t, walk); }
      if (k === 'stilts') { const tall = (e.m.height || 6) > 8; if (tall) { const ph = walk ? Math.sin(t * 5) : 0; stroke(g, seg([-2 - ph * 5, 0, 0, -38]), 1.6); stroke(g, seg([3 + ph * 5, 0, 1, -38]), 1.6); g.save(); g.translate(0, -36); person(g, { hat: 'top', coat: 'long' }, e, 0, false); g.restore(); stroke(g, seg([-7, -40, 0, -26, 7, -40]), 0.6, RED); } else person(g, { hat: 'top', coat: 'long' }, e, t, walk); return; }
      if (k === 'band' || k === 'clowns' || k === 'children' || k === 'sheep') return crowd(g, L, e, t, walk);
      person(g, L, e, t, walk);
    }
    function crowd(g, L, e, t, walk) {
      const n = Math.min(3, e.group || 1), gap = L.kind === 'sheep' ? 13 : L.kind === 'children' ? 8 : 10;
      for (let q = n - 1; q >= 0; q--) {
        g.save(); g.translate((q - (n - 1) / 2) * gap - q * 1.5, -q * 1.4);
        if (q) g.globalAlpha = 0.9;
        if (L.kind === 'band') musician(g, e, t, walk, q);
        else if (L.kind === 'clowns') clown(g, e, t, walk, q);
        else if (L.kind === 'sheep') sheep(g, L, e, t, walk, q);
        else if (q === n - 1 && n > 1) person(g, { hat: 'bonnet', coat: 'dress' }, e, t, walk);
        else person(g, { hat: 'cap', coat: 'coat', small: true }, e, t + q, walk);
        g.restore();
      }
      if ((e.group || 1) > 1) { const y = L.kind === 'sheep' ? -26 : L.kind === 'children' ? -36 : -58; shape(g, ell(n * gap * 0.5 + 6, y, 6.4, 5), { fill: PAPER }); txt(g, '×' + e.group, n * gap * 0.5 + 6, y + 0.3, 5.4); }
    }
    // marks of state: wet, loud, asleep, a hat or a person by declaration, a deputy, aprons
    function marks(g, e, L, top, t) {
      if (e.f.wet) for (let q = 0; q < 4; q++) { const x = -10 + q * 7, y = -4 - ((t * 20 + q * 5) % 8); stroke(g, seg([x, y, x, y + 2.5]), 0.8, INK); }
      if (e.f.loud && L.kind !== 'engine' && L.kind !== 'calliope') for (let q = 0; q < 3; q++) stroke(g, g => g.arc(14, top + 10, 4 + q * 3, -0.7, 0.7), 0.8);
      if (e.f.sleeping && L.kind !== 'cage') { txt(g, 'z', 10, top - 2, 6, { style: 'italic 700' }); txt(g, 'z', 15, top - 8, 8, { style: 'italic 700' }); }
      if (e.is.indexOf('person') >= 0 && e.is.indexOf('vehicle') >= 0) tag(g, 'PERSON', -12, top + 14, true);
      if (e.is.indexOf('official') >= 0 && L.kind !== 'person') tag(g, 'DEPUTY', -10, top + 6, true);
      if (e.is.indexOf('musician') >= 0 && L.kind !== 'band') { txt(g, '♪', 12, top - 2, 9); }
      if (e.from === 'draybridge' && L.native) tag(g, 'NATIVE', -10, top + 6, true);
    }
    // the height of a figure, for the marks and the speech
    const TOPS = { person: -50, goat: -36, cow: -44, horse: -56, elephant: -72, dog: -20, sheep: -26, grinder: -50, stilts: -88, band: -62, clowns: -62, children: -40 };
    const topOf = (L, e) => (VEH[L.kind] ? Math.min(VEH[L.kind].top - (e.carry.indexOf('hay') >= 0 ? 30 : 6), L.kind === 'trap' ? -40 : 0) : L.kind === 'stilts' && (e.m.height || 6) <= 8 ? -50 : TOPS[L.kind] || -50);
    const WIDTH = { person: 18, goat: 34, cow: 52, horse: 46, elephant: 84, dog: 26, sheep: 40, grinder: 28, stilts: 24, band: 42, clowns: 42, children: 34 };
    const widthOf = (L, e) => (VEH[L.kind] ? VEH[L.kind].L + (e.pull ? (e.pull.is.indexOf('elephant') >= 0 ? 90 : 56) : 0) + (!e.pull && (L.kind === 'barrow' || L.kind === 'handcart') ? 24 : 0) : WIDTH[L.kind] || 20);
    // where the middle of the drawing is, from its feet (pullers stand in front)
    const midOf = (L, e) => (VEH[L.kind] ? (e.pull ? (e.pull.is.indexOf('elephant') >= 0 ? 36 : 22) : (L.kind === 'barrow' || L.kind === 'handcart' ? -10 : 0)) : L.kind === 'elephant' ? 8 : 0);

    function draw(g, L, e, x, y, s, face, t, walk, o) {
      S = s; o = o || {};
      g.save(); g.translate(x, y); g.scale(s * face, s);
      g.translate(-midOf(L, e), 0);
      if (o.alpha != null) g.globalAlpha = o.alpha;
      figure(g, L, e, t, walk);
      marks(g, e, L, topOf(L, e), t);
      g.restore();
      // how many, for a herd drawn as one: unmirrored, above
      if ((e.group || 1) > 1 && ['band', 'clowns', 'sheep', 'children'].indexOf(L.kind) < 0) {
        g.save(); g.translate(x + widthOf(L, e) * 0.3 * s, y + (topOf(L, e) + 4) * s); g.scale(s, s);
        shape(g, ell(0, 0, 6.6, 5), { fill: PAPER }); txt(g, '×' + e.group, 0, 0.3, 5.4); g.restore();
      }
    }
    return { draw, shape, lines, stroke, ell, poly, rect, seg, txt, wheel, person, hat, tag, topOf, widthOf, midOf, setS: s => { S = s; }, setNight: n => { night = n; }, VEH };
  })();

  // =========================================================================
  // The street
  // =========================================================================
  Cade.loadCSS('erratum.css');
  const ID = 'erratum';
  const SPEED = { normal: 1, fast: 1.7 };
  const fmtTime = h => { const m = Math.round((h % 1) * 60), hh = Math.floor(h) % 24, ap = hh < 12 ? 'am' : 'pm', h12 = hh % 12 || 12; return hh === 0 && m === 0 ? 'midnight' : hh === 12 && m === 0 ? 'noon' : h12 + (m ? ':' + K.pad(m) : '') + ' ' + ap; };
  const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);

  function open() {
    const today = K.dayKey();
    const F = K.panel({
      id: ID, title: '🎪 The Erratum', game: true, sound: true, size: [460, 780],
      html: `
        <div class="ck-stats">
          <div class="ck-stat"><span class="ck-k" data-k="a">Case</span><b class="ck-v" data-v="a"></b></div>
          <div class="ck-stat"><span class="ck-k" data-k="b">Round</span><b class="ck-v" data-v="b"></b></div>
          <div class="ck-stat"><span class="ck-k" data-k="c">Tries</span><b class="ck-v" data-v="c"></b></div>
        </div>
        <div class="ck-stage er-street"><canvas class="ck-hold" role="img" aria-label="The bridge"></canvas><div class="er-sign" role="group" aria-label="The law"></div></div>
        <div class="er-fan" role="group" aria-label="Words for this place" hidden></div>`,
      head: [{ id: 'levels', icon: 'grid', title: 'Cases', run: () => levels() }, { id: 'settings', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: D.state.d[today] ? 'Daily case: done' : 'Daily case', icon: 'calendar', run: () => startDaily() },
        { label: 'Ordinance roulette', icon: 'clock', run: () => startRoulette() },
        G && G.mode !== 'case' ? { label: 'Back to case ' + P.cur, icon: 'left', run: () => startCase(P.cur) } : null
      ],
      help: `<p>Tap a dotted word on the sign and pick another. Everybody tries the new law at once.</p>
        <p><b>→</b> must get across the bridge, <b>⊘</b> must be kept out. A filled red mark is wrong.</p>
        <p>When all are right, somebody new arrives and looks for a hole in your wording.</p>
        <p>Stars: solved · in few tries · watertight (nobody still to come could slip through).</p>
        <p>Tap the street to hurry. Keys: <kbd>←</kbd> <kbd>→</kbd> a word, <kbd>1</kbd>–<kbd>9</kbd> pick, <kbd>Space</kbd> hurry.</p>`,
      layout, save,
      back: () => { if (fan) { closeFan(); return true; } return false; },
      keys(k) {
        if (!G) return false;
        if (k === ' ' || k === 'Enter') { if (RUN) { hurry(); return true; } if (fan && fan.sel >= 0) { choose(fan.words[fan.sel]); return true; } return false; }
        if (k === 'ArrowRight' || k === 'ArrowLeft') { const n = G.C.open.length, at = fan ? fan.k : -1, rt = k === 'ArrowRight'; openFan(at < 0 ? (rt ? 0 : n - 1) : (at + (rt ? 1 : n - 1)) % n); return true; }
        if (fan && (k === 'ArrowDown' || k === 'ArrowUp')) { fan.sel = (fan.sel + (k === 'ArrowDown' ? 1 : fan.words.length - 1)) % fan.words.length; paintFan(); return true; }
        if (fan && /^[1-9]$/.test(k)) { const w = fan.words[+k - 1]; if (w) choose(w); return true; }
        return false;
      }
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean, merge }), () => hud());
    const P = K.prefs(ID, { diff: 'normal', speed: 'normal', cur: 1, mode: 'case', rb: 0 });
    const C = F.canvas(F.q('canvas')), L = F.loop(step, false);
    const signEl = F.q('.er-sign'), fanEl = F.q('.er-fan');
    let G = null;          // the case at hand: { mode, n, spec, C, texts, crowd, gone, round, tries, res, done }
    let RUN = null;        // the street while it moves
    let fan = null;        // { k, words, sel }
    let bg = null;         // the scenery, drawn once per size
    let pose = {};         // where each resident stands now: id → { x, y, k, face, e, walk, back }
    let lit = {};          // tokens on the sign that decided the last verdict
    let fx = [];           // dust, paint, stamps, bubbles: { kind, x, y, t, d, … }
    let streak = 0;        // good verdicts in a row: the pitch climbs

    // ---- starting
    const diffOf = () => (G && G.mode !== 'case' ? 'normal' : P.diff);
    function begin(o) {
      closeFan(); F.unsheet(); stopRun();
      G = Object.assign({ gone: {}, round: 1, tries: 0, done: false }, o);
      G.texts = G.C.texts; G.crowd = G.C.crowd.slice(); G.res = judgeAll(G.texts, G.crowd);
      pose = {}; fx = []; lit = {}; streak = 0;
      layout(); settle(true); paintSign(); hud(); draw();
      if (G.mode === 'case' && G.n === 1 && !G.tries) F.coach('Tap a word on the sign', 'w', { at: 'top' });
    }
    function startCase(n) {
      n = K.clamp(n | 0, 1, CASES.length);
      P.set('cur', n); P.set('mode', 'case');
      begin({ mode: 'case', n, spec: CASES[n - 1], C: caseOf(CASES[n - 1], P.diff) });
    }
    function startDaily() {
      const spec = DAILY[((K.dayNo(today) % DAILY.length) + DAILY.length) % DAILY.length];
      P.set('mode', 'daily');
      begin({ mode: 'daily', day: today, spec, C: caseOf(spec, 'normal') });
    }
    // Roulette: a random law, a random crowd, sixty seconds; every crowd sorted brings the next one who finds a hole
    function startRoulette() {
      const r = K.rng(Date.now() + ':' + Math.random());
      for (let a = 0; a < 60; a++) {
        const base = r.pick(CASES.slice(5)), ids = r.shuffle(Object.keys(CAST)).slice(0, 2);
        const spec = { s: base.s, open: base.open, k: base.k, who: ids.map(id => id + goalFor(id, r)).join(' '), pool: '' };
        let Cs; try { Cs = makeCase(spec, 6, 'c'); } catch (e) { continue; }
        if (judgeAll(Cs.texts, Cs.crowd).win || !fixes(Cs, Cs.texts, Cs.crowd).length) continue;
        P.set('mode', 'roulette');
        begin({ mode: 'roulette', spec, C: Cs, r, score: 0, left: 60, t0: 0 });
        return;
      }
      startCase(P.cur);
    }
    const goalFor = (id, r) => (CIRCUS[id] ? '-' : r() < (CAST[id].is.indexOf('vehicle') >= 0 && CAST[id].from !== 'cobbe' ? 0.9 : 0.6) ? '+' : '-');
    function save() { }

    // ---- the bar on top: three things
    function hud() {
      if (!G) return;
      const set = (k, label, v) => { F.q(`[data-k="${k}"]`).textContent = label; F.q(`[data-v="${k}"]`).innerHTML = v; };
      if (G.mode === 'roulette') {
        set('a', 'Time', K.clock(Math.max(0, Math.ceil(G.left)) * 1000));
        set('b', 'Sorted', String(G.score));
        set('c', 'Best', String(Math.max(P.rb || 0, D.state.rb || 0)));
        return;
      }
      set('a', G.mode === 'daily' ? 'Daily' : 'Case', G.mode === 'daily' ? '★'.repeat(D.state.d[today] || 0) || '·' : String(G.n));
      const dots = []; for (let q = 1; q <= G.C.max; q++) dots.push(`<i class="${q < G.round || (q === G.round && G.done) ? 'on' : q === G.round ? 'now' : ''}"></i>`);
      set('b', 'Round', `<span class="er-dots" aria-label="Round ${G.round} of at most ${G.C.max}">${dots.join('')}</span>`);
      set('c', 'Tries', String(G.tries));
    }

    // ---- the sign: the law, its open words dotted
    const openAt = (o, i) => G.C.open.findIndex(p => p.o === o && p.i === i);
    function paintSign() {
      if (!G) return;
      signEl.innerHTML = G.texts.map((t, o) => '<p class="er-law' + (o ? ' er-def' : '') + '">' + t.map((x, i) => {
        const sp = /^[.,;:]$/.test(x.s) ? '' : (i ? ' ' : ''), s = K.esc(surface(t, i)), k = openAt(o, i), L2 = lit[o + ':' + i] ? ' lit' : '';
        if (k < 0) return sp + `<span data-t="${o}:${i}" class="${L2}">${s}</span>`;
        const ch = x.L !== G.C.open[k].orig ? ' ch' : '', on = fan && fan.k === k ? ' on' : '';
        return sp + `<button type="button" class="er-w${ch}${on}${L2}" data-k="${k}" data-t="${o}:${i}" aria-haspopup="true"${on ? ' aria-expanded="true"' : ''}>${s}</button>`;
      }).join('') + '</p>').join('');
    }
    function light(t) {
      lit = {}; (t || []).forEach(([o, i]) => { if (o >= 0) lit[o + ':' + i] = 1; });
      F.qa('.er-sign [data-t]').forEach(el => el.classList.toggle('lit', !!lit[el.dataset.t]));
    }
    F.on(signEl, 'click', e => { const b = e.target.closest('.er-w'); if (!b) return; const k = +b.dataset.k; if (fan && fan.k === k) closeFan(); else openFan(k); });

    // ---- the fan: the words that may stand in this place
    function openFan(k) {
      if (!G || G.done || G.C.open[k] == null) return;
      if (RUN) finishRun();
      const p = G.C.open[k], now = G.texts[p.o][p.i].L;
      fan = { k, words: menu(G.C, G.texts, k), sel: -1, now };
      F.play('pick'); F.coach.done();
      paintSign(); paintFan();
    }
    function paintFan() {
      if (!fan) { fanEl.hidden = true; return; }
      const p = G.C.open[fan.k], t = G.texts[p.o];
      fanEl.innerHTML = fan.words.map((w, q) => `<button type="button" class="er-opt${q === fan.sel ? ' sel' : ''}${w === p.orig ? ' orig' : ''}" data-w="${K.esc(w)}"><small>${q + 1}</small>${K.esc(surface(swap(t, p.i, w), p.i))}</button>`).join('');
      fanEl.hidden = false;
      // under the sign, its arrow at the word
      const R = F.root.getBoundingClientRect(), b = signEl.querySelector(`.er-w[data-k="${fan.k}"]`), S = signEl.getBoundingClientRect();
      if (!b) return;
      const B = b.getBoundingClientRect(), wide = F.root.classList.contains('ck-wide');
      const left = wide ? S.left - R.left : 10, width = wide ? S.width : R.width - 20;
      fanEl.style.left = left + 'px'; fanEl.style.width = width + 'px';
      fanEl.style.top = (B.bottom - R.top + 8) + 'px';
      fanEl.style.setProperty('--ax', K.clamp(B.left + B.width / 2 - R.left - left, 16, width - 16) + 'px');
    }
    function closeFan() { if (!fan) return; fan = null; fanEl.hidden = true; paintSign(); }
    F.on(fanEl, 'click', e => { const b = e.target.closest('.er-opt'); if (b) choose(b.dataset.w); });
    F.on(F.root, 'pointerdown', e => { if (fan && !e.target.closest('.er-fan') && !e.target.closest('.er-w')) closeFan(); }, true);

    // ---- a new word: the sign is repainted and they try it at once
    function choose(w) {
      if (!fan || !G || G.done) return;
      const p = G.C.open[fan.k];
      G.texts = edit(G.texts, p, w); G.tries++;
      if (G.mode === 'roulette' && !G.t0) G.t0 = performance.now();
      closeFan(); F.coach.done(); F.play('put'); F.buzz(8);
      F.root.focus({ preventScroll: true });              // Space now hurries the street, not the last button pressed
      F.say('The law now reads: ' + render(G.texts[0]));
      fxSign();
      paintSign(); hud();
      run([]);
    }
    function fxSign() { const g = geo(); if (g) for (let q = 0; q < 9; q++) fx.push({ kind: 'drip', x: g.gate + (q - 4) * 3.2 * g.s * (g.tall ? 0.7 : 1), y: g.tall ? g.riverB + 2 - 50 * g.s * 0.7 : g.signY, vy: 20 + q * 7, t: 0, d: 600 }); }

    // =========================================================================
    // Where everybody stands: the near bank (held back), the far bank (across), in rows
    // =========================================================================
    const look = id => CAST[id].look;
    // Two ways to stand the scene. Wide: near bank left, bridge, far bank right. Tall (a phone held upright):
    // the near bank at the bottom, the river across the middle, the bridge going up it, the far bank above.
    function geo() {
      const W = C.w, H = C.h; if (!W || !H) return null;
      const top0 = signEl.offsetTop + signEl.offsetHeight + 4;
      if (H > W * 1.15) {
        const hillY = Math.round(top0 + Math.min(64, (H - top0) * 0.12)), room = H - hillY;
        const farY = Math.round(hillY + room * 0.40), riverB = Math.round(hillY + room * 0.55), nearY = Math.round(H - Math.max(14, room * 0.04));
        const s = Math.min(room / 300, W / 200, 2.4), bw = Math.max(46, W * 0.17);
        return { tall: true, W, H, top0, hillY, top: hillY + 6, farY, riverB, nearY, gy: nearY, bx: W / 2, bw, s, gate: W / 2 + bw / 2 + 16 * s, signY: riverB + 2 - 46 * s * 0.5 };
      }
      const gy = Math.round(H - Math.max(24, Math.min(H * 0.13, 60))), gate = W * 0.43, far = W * 0.57;
      // a far road on the hill where the ones still to come wait; the street below it
      const hillY = G && G.scale && G.scale.hillY ? G.scale.hillY : Math.round(top0 + 44), top = hillY + 6;
      const s = Math.min((gy - top) / 110, W / 230, 2.6);
      return { W, H, top, top0, hillY, gy, gate, far, s, signY: gy - 46 * s };
    }
    // where one stands to read the sign
    const gateAt = (g, w, k) => (g.tall ? { x: g.bx, y: g.riverB + 4, k } : { x: g.gate - (w * 0.5 + 6) * k, y: g.gy, k });
    // one scale for the whole crowd, as large as fits if everybody stood on one bank; back rows stand higher
    const width = r => Art.widthOf(look(r.id), r.e) * 0.88 + 6;
    function scaleFor(crowd) {
      const g = geo(); if (!g) return { k: 1, rows: 1, step: 24 };
      const tall = Math.max(40, ...crowd.map(r => -Art.topOf(look(r.id), r.e)));
      const bank = g.tall ? g.W - 12 : g.gate - 12 * g.s;
      const high = g.tall ? Math.min(g.nearY - g.riverB - 22, (g.farY - g.hillY - 26) / 0.85) : g.gy - g.top - 30;
      let best = null;
      for (let rows = 1; rows <= 4; rows++) {
        const rw = []; for (let q = 0; q < rows; q++) rw.push(0);
        crowd.forEach((r, q) => { rw[q % rows] += width(r); });
        const kw = bank / Math.max(...rw), kh = high / (tall * (1 + (rows - 1) * 0.55));
        const k = Math.min(kw, kh, 3.2);
        if (!best || k > best.k * 1.3) best = { rows, k, step: tall * 0.55 };
      }
      if (!g.tall) {                                     // the far road comes down to just above the street: no empty sky
        const need = tall * best.k * (1 + (best.rows - 1) * 0.55) + 40;
        best.hillY = Math.round(K.clamp(g.gy - need, g.top0 + 40, g.top0 + (g.gy - g.top0) * 0.62));
      }
      return best;
    }
    function banks(left, right) {
      const g = geo(); if (!g) return {};
      const S = G.scale || (G.scale = scaleFor(G.crowd)), out = {};
      const place = (list, x0, x1, toLeft, y0, k0) => {
        const rw = []; for (let q = 0; q < S.rows; q++) rw.push([]);
        list.forEach((r, q) => rw[q % S.rows].push(r));
        rw.forEach((row, q) => {
          const kk = k0 * (1 - q * 0.05), units = row.reduce((a, r) => a + width(r), 0);
          const sh = q % 2 && row.length ? units * kk / row.length * 0.45 : 0;   // the row behind stands in the gaps
          let x = toLeft ? x1 - sh - Math.max(0, (x1 - x0 - units * kk) / 2) * 0.3 : x0 + sh + Math.max(0, (x1 - x0 - units * kk) / 2) * 0.3;
          row.forEach(r => { const w = width(r) * kk; out[r.id] = { x: toLeft ? x - w / 2 : x + w / 2, y: y0 - q * S.step * k0, k: kk, row: q }; x += toLeft ? -w : w; });
        });
      };
      if (g.tall) {
        place(left, 6, g.W - 6, false, g.nearY, S.k);   // held back: the bank in front
        place(right, 6, g.W - 6, false, g.farY, S.k * 0.85);
      } else {
        place(left, 4, g.gate - 10 * g.s, true, g.gy, S.k);   // the near bank: the first in line nearest the gate
        place(right, g.far + 8 * g.s, g.W - 4, false, g.gy, S.k);
      }
      return out;
    }
    const outOf = (res, i) => (res && res.who[i] ? res.who[i].out : 'stop');
    const sides = res => {
      const order = G.crowd.map((r, i) => i).sort((a, b) => G.crowd[a].e.time - G.crowd[b].e.time);
      return { left: order.filter(i => outOf(res, i) === 'stop').map(i => G.crowd[i]), right: order.filter(i => outOf(res, i) !== 'stop').map(i => G.crowd[i]).reverse() };
    };
    function slots(res) { const s = sides(res); return banks(s.left, s.right); }
    // everybody straight to where the law sends them
    function settle(fresh) {
      const at = slots(G.res);
      G.crowd.forEach((r, i) => {
        const p = at[r.id]; if (!p) return;
        const o = G.res.who[i];
        pose[r.id] = { x: p.x, y: p.y, k: p.k, row: p.row, face: 1, e: o ? o.e : r.e, walk: false, badge: fresh ? 1 : (pose[r.id] ? pose[r.id].badge : 1) };
      });
    }

    // =========================================================================
    // The run: those whose fate changed walk up, hear the law, try their trick, and go where it sends them
    // =========================================================================
    function run(newcomers) {
      const prev = G.res, res = judgeAll(G.texts, G.crowd), g = geo();
      G.res = res;
      const to = slots(res), acts = [], glide = [];
      const order = G.crowd.map((r, i) => i).sort((a, b) => G.crowd[a].e.time - G.crowd[b].e.time);
      order.forEach(i => {
        const r = G.crowd[i], was = prev && prev.who[i], now = res.who[i];
        const fresh = newcomers.indexOf(r.id) >= 0 || !was || !pose[r.id];
        const same = !fresh && was.out === now.out && trickOf(was) === trickOf(now);
        if (same) glide.push(r.id); else acts.push(i);
      });
      if (!g || K.still()) { settle(); afterRun(res); return; }
      const seq = [];
      seq.push({ d: 260, ids: glide, glide: true });
      acts.forEach(i => {
        const r = G.crowd[i], o = res.who[i], reads = o.ev.filter(x => x.k === 'read'), tr = o.ev.find(x => x.k === 'trick');
        if (!pose[r.id]) { const k0 = to[r.id] ? to[r.id].k : g.s; pose[r.id] = { x: -Art.widthOf(look(r.id), r.e) * k0, y: g.gy, k: k0, row: 0, face: 1, e: r.e, walk: false, badge: 0 }; }
        pose[r.id].badge = 0;
        const at = gateAt(g, Art.widthOf(look(r.id), r.e), to[r.id] ? to[r.id].k : g.s);
        seq.push({ d: 220 + Math.min(200, Math.hypot(pose[r.id].x - at.x, pose[r.id].y - at.y) * 0.7), id: r.id, walkTo: at });
        seq.push({ d: 280, id: r.id, stamp: reads[0].v, t: reads[0].t });
        if (tr) {
          const t = r.tricks.find(x => x.id === tr.id), e2 = reads[1] ? o.e : r.e;
          seq.push({ d: 1250, id: r.id, trick: t, e2 });
          seq.push({ d: 220, id: r.id, stamp: true, t: reads[1] ? reads[1].t : [] });
        }
        const dest = to[r.id];
        seq.push({ d: 300 + (o.out === 'stop' ? 0 : 100), id: r.id, walkTo: dest, back: o.out === 'stop', end: i });
      });
      RUN = { seq, q: -1, t: 0, speed: (SPEED[P.speed] || 1) * (1 + 0.3 * Math.max(0, acts.length - 1)), to, res };   // more of them, quicker each
      next();
      L.start();
    }
    const trickOf = o => (o.ev.find(x => x.k === 'trick') || {}).id || '';
    function next() {
      const R = RUN; R.q++; R.t = 0;
      const a = R.seq[R.q]; if (!a) { finishRun(); return; }
      const p = a.id && pose[a.id];
      if (a.glide) { a.from = {}; a.ids.forEach(id => { if (pose[id]) a.from[id] = { x: pose[id].x, y: pose[id].y, k: pose[id].k }; }); }
      if (a.walkTo && p) { a.from = { x: p.x, y: p.y, k: p.k }; p.walk = true; p.face = a.walkTo.x < p.x ? -1 : 1; p.row = a.walkTo.row || 0; }
      if (a.stamp != null) {
        light(a.t);
        const g = geo();
        if (a.stamp) { streak++; F.play('tick', { up: Math.min(12, streak) }); }
        else { streak = 0; F.play('thud'); fx.push({ kind: 'dust', x: p.x, y: p.y, t: 0, d: 420 }); if (!K.still()) shake = 1; }
        fx.push({ kind: 'stamp', ok: a.stamp, x: g.tall ? g.bx : g.gate, y: g.tall ? g.riverB - 40 * g.s : g.signY - 30 * g.s, t: 0, d: a.d + 120 });
      }
      if (a.trick) { F.play('flip'); F.say(a.trick.say); fx.push({ kind: 'bubble', text: a.trick.say, id: a.id, t: 0, d: a.d }); }
    }
    let shake = 0;
    function step(dt) {
      if (shake) shake = Math.max(0, shake - dt * 5);
      fx = fx.filter(f => (f.t += dt * 1000) < f.d);
      if (!RUN) { draw(); if (!fx.length && !shake) L.stop(); return; }
      const R = RUN, a = R.seq[R.q];
      R.t += dt * 1000 * R.speed;
      const k = Math.min(1, R.t / a.d), ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      if (a.glide) a.ids.forEach(id => { const f = a.from[id], t = R.to[id], p = pose[id]; if (!f || !t || !p) return; p.x = f.x + (t.x - f.x) * ease; p.y = f.y + (t.y - f.y) * ease; p.k = f.k + (t.k - f.k) * ease; });
      if (a.walkTo) { const p = pose[a.id], f = a.from, t = a.walkTo; p.x = f.x + (t.x - f.x) * ease; p.y = f.y + (t.y - f.y) * ease; if (t.k) p.k = f.k + (t.k - f.k) * ease; }
      if (a.trick && k >= 0.5 && pose[a.id].e !== a.e2) { pose[a.id].e = a.e2; fx.push({ kind: 'puff', x: pose[a.id].x, y: pose[a.id].y - 22 * pose[a.id].k, t: 0, d: 500 }); F.play('pop'); }
      if (R.t >= a.d) {
        if (a.walkTo) { const p = pose[a.id]; p.walk = false; p.face = 1; if (a.end != null) arrive(a.end); }
        if (a.stamp != null) light([]);
        next();
      }
      if (RUN) draw();
    }
    // one has arrived where the law sent them: their mark pops
    function arrive(i) {
      const r = G.crowd[i], p = pose[r.id], o = RUN.res.who[i];
      p.badge = 1; p.e = o.e;
      const ok = !r.goal || (r.goal === 'go' ? o.out !== 'stop' : o.out === 'stop');
      if (r.goal) { if (ok) F.play('pop', { up: Math.min(12, streak + 2) }); else { F.play('bad'); fx.push({ kind: 'cross', id: r.id, t: 0, d: 500 }); } }
    }
    function hurry() { if (!RUN) return; if (RUN.speed < 3) { RUN.speed = 4; } else finishRun(); }
    function finishRun() {
      if (!RUN) return;
      const res = RUN.res; RUN = null; light([]);
      settle(); fx = fx.filter(f => f.kind === 'drip' || f.kind === 'puff');
      afterRun(res); draw();
    }
    function stopRun() { RUN = null; L.stop(); }

    // ---- after the street has spoken
    function afterRun(res) {
      hud();
      if (!res.win) {
        const n = res.miss.length;
        F.say(n === 1 ? 'One is on the wrong side' : n + ' are on the wrong side');
        if (G.mode === 'case' && G.n <= 2 && G.tries === 1) F.coach('Red marks are wrong: try another word', 'r', { at: 'top' });
        return;
      }
      streak = 0;
      if (G.mode === 'roulette') { rouletteNext(); return; }
      const nx = G.round < G.C.max ? nextComer(G.C, G.texts, G.crowd, G.gone) : null;
      if (nx) {
        G.round++; G.gone[nx.id] = 1; G.crowd = G.crowd.concat([nx]); G.scale = null;
        F.play('goal'); hud();
        F.later(() => { if (!G || RUN) return; F.flash(cap1(CAST[nx.id].name), 1300, 0.12); F.play('go'); run([nx.id]); }, K.still() ? 0 : 450);
        return;
      }
      won();
    }
    function won() {
      G.done = true; hud();
      const par = G.round + ({ easy: 2, normal: 1, hard: 0 })[diffOf()];
      const leak = leaks(G.C, G.texts, G.crowd, G.gone);
      const stars = 1 + (G.tries <= par ? 1 : 0) + (leak.length ? 0 : 1);
      F.play('win');
      const st = D.state;
      G.crowd.forEach((r, i) => { const t = trickOf(G.res.who[i]); if (t) st.seen[t] = 1; });
      if (G.mode === 'case') { const old = st.s[G.n] || 0; st.s[G.n] = Math.max(old, stars); }
      if (G.mode === 'daily') { st.d[today] = Math.max(st.d[today] || 0, stars); K.daily(ID, '★'.repeat(stars) + '☆'.repeat(3 - stars)); }
      D.save();
      const rows = [['Tries', G.tries + ' (par ' + par + ')'], ['Watertight', leak.length ? cap1(CAST[leak[0].id].name) + ' would still slip by' : 'Yes']];
      const next = G.mode === 'case' && G.n < CASES.length ? [{ label: 'Next', icon: 'right', go: true, run: () => startCase(G.n + 1) }] : G.mode === 'case' ? [] : [{ label: 'Cases', icon: 'grid', go: true, run: () => startCase(P.cur) }];
      F.later(() => {
        if (!G || !G.done) return;
        F.result({ title: G.mode === 'daily' ? 'Daily case sorted' : 'Case ' + G.n + ' sorted', stars, rows, party: stars === 3,
          buttons: [{ label: 'Again', icon: 'restart', run: () => { G.mode === 'daily' ? startDaily() : startCase(G.n); } }].concat(next) });
      }, K.still() ? 0 : 650);
    }

    // ---- roulette: the oldest goes home, a new one comes looking for a hole
    function rouletteNext() {
      G.score++; F.play('goal', { up: Math.min(12, G.score) }); hud();
      const r = G.r;
      let crowd = G.crowd;
      if (crowd.length >= 3) crowd = crowd.slice(1);
      const ids = r.shuffle(Object.keys(CAST).filter(id => !crowd.some(c => c.id === id)));
      const me = G, look = from => {                       // four candidates a frame, never a long stall
        if (G !== me || G.done) return;
        for (const id of ids.slice(from, from + 4)) {
          const nx = person(id, goalFor(id, r) === '-' ? 'no' : 'go');
          const all = crowd.concat([nx]);
          if (judgeAll(G.texts, all).win || !fixes(G.C, G.texts, all).length) continue;
          G.crowd = crowd; G.res = judgeAll(G.texts, G.crowd); G.scale = null; settle(); draw();
          G.crowd = all; G.scale = null; F.later(() => { if (G === me && !G.done) run([nx.id]); }, 200);
          return;
        }
        if (from + 4 < Math.min(24, ids.length)) { F.later(() => look(from + 4), 0); return; }
        // nobody finds a hole: a new law
        const left = G.left, score = G.score, t0 = G.t0;
        startRoulette(); if (G && G.mode === 'roulette') { G.left = left; G.score = score; G.t0 = t0; hud(); F.flash('A new law', 1100, 0.12); }
      };
      look(0);
    }
    F.every(() => {
      if (!G || G.mode !== 'roulette' || G.done || !G.t0 || F.busy) return;
      G.left = Math.max(0, 60 - (performance.now() - G.t0) / 1000);
      hud();
      if (G.left <= 0) {
        G.done = true; closeFan(); finishRun();
        const best = Math.max(P.rb || 0, D.state.rb || 0), nb = G.score > best;
        if (nb) { P.set('rb', G.score); D.state.rb = G.score; D.save(); }
        F.play(G.score ? 'win' : 'lose');
        F.result({ title: 'Time', stars: null, rows: [['Sorted', String(G.score), nb && G.score > 0], ['Best', String(Math.max(best, G.score))]], party: nb && G.score > 0,
          buttons: [{ label: 'Cases', icon: 'grid', run: () => startCase(P.cur) }, { label: 'Again', icon: 'restart', go: true, run: () => startRoulette() }] });
      }
    }, 250);

    // =========================================================================
    // Drawing
    // =========================================================================
    function scenery() {
      const g0 = geo(); if (!g0) return null;
      const cv = document.createElement('canvas'), k = Math.min(3, window.devicePixelRatio || 1);
      cv.width = Math.round(g0.W * k); cv.height = Math.round(g0.H * k);
      const g = cv.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0);
      if (g0.tall) return sceneryTall(g0, cv, g);
      const { W, H, gy, gate, far, s } = g0, u = s;
      Art.setS(u);
      g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
      // sky: engraved lines
      g.save(); g.globalAlpha = 0.12; g.strokeStyle = INK; g.lineWidth = 0.7; g.beginPath();
      for (let y = 4; y < gy - 40 * u; y += 5 * u) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke(); g.restore();
      // the sun
      g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.arc(W * 0.86, 24 * u, 8 * u, 0, 7); g.fillStyle = PAPER; g.fill(); g.stroke();
      g.beginPath(); for (let q = 0; q < 12; q++) { const a = q * Math.PI / 6; g.moveTo(W * 0.86 + Math.cos(a) * 11 * u, 24 * u + Math.sin(a) * 11 * u); g.lineTo(W * 0.86 + Math.cos(a) * 15 * u, 24 * u + Math.sin(a) * 15 * u); } g.stroke();
      // hills
      const hill = x => gy - 30 * u - Math.sin(x / W * 5 + 1) * 8 * u - Math.sin(x / W * 13) * 3 * u;
      g.save(); g.beginPath(); g.moveTo(0, hill(0)); for (let x = 0; x <= W; x += 8) g.lineTo(x, hill(x)); g.lineTo(W, gy); g.lineTo(0, gy); g.closePath(); g.fillStyle = PAPER; g.fill(); g.clip();
      g.strokeStyle = INK; g.globalAlpha = 0.3; g.lineWidth = 0.6; g.beginPath(); for (let y = gy - 50 * u; y < gy; y += 2.6 * u) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke(); g.restore();
      g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.moveTo(0, hill(0)); for (let x = 0; x <= W; x += 8) g.lineTo(x, hill(x)); g.stroke();
      // the town beyond the bridge
      const houses = [[0, 22, 18], [20, 30, 15], [37, 19, 20], [59, 34, 16], [77, 25, 19]];
      houses.forEach(([dx, hh, ww], q) => {
        const x = far + 8 * u + dx * u * 0.9, w = ww * u * 0.9, h = hh * u * 0.9, y = gy - 4 * u;
        if (x + w > W) return;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.lineTo(x + w / 2, y - h - 8 * u); g.lineTo(x + w, y - h); g.lineTo(x + w, y); g.closePath();
        g.fillStyle = PAPER2; g.fill(); g.strokeStyle = INK; g.lineWidth = 0.9; g.stroke();
        g.save(); g.globalAlpha = 0.5; g.fillStyle = PAPER; for (let wy = y - h + 5 * u; wy < y - 6 * u; wy += 9 * u) { g.fillRect(x + w * 0.32, wy, w * 0.36, 4 * u); g.strokeRect(x + w * 0.32, wy, w * 0.36, 4 * u); } g.restore();
        if (q === 3) { g.beginPath(); g.moveTo(x + w * 0.35, y - h - 5 * u); g.lineTo(x + w / 2, y - h - 28 * u); g.lineTo(x + w * 0.65, y - h - 5 * u); g.fillStyle = PAPER; g.fill(); g.stroke(); }
      });
      // the far road on the hill
      g.save(); g.strokeStyle = INK; g.globalAlpha = 0.5; g.lineWidth = 1; g.beginPath(); g.moveTo(0, g0.hillY + 1); g.lineTo(W * 0.66, g0.hillY + 1); g.quadraticCurveTo(W * 0.72, g0.hillY + 2, W * 0.78, g0.hillY + 8); g.stroke(); g.restore();
      // ground on both banks
      g.fillStyle = PAPER; g.fillRect(0, gy, W, H - gy);
      g.save(); g.globalAlpha = 0.45; g.strokeStyle = INK; g.lineWidth = 0.6; g.beginPath(); for (let y = gy + 4 * u, q = 0; y < H; y += 3.2 * u, q++) for (let x = (q % 3) * 9 * u; x < W; x += 26 * u) { g.moveTo(x, y); g.lineTo(x + 12 * u, y); } g.stroke(); g.restore();
      // the river and the bridge between the banks
      const a = gate + 8 * u, b = far - 4 * u, rw = b - a;
      g.fillStyle = PAPER; g.fillRect(a, gy + 1, rw, H - gy);
      g.save(); g.strokeStyle = INK; g.lineWidth = 0.7; g.globalAlpha = 0.55; g.beginPath();
      for (let y = gy + 10 * u, q = 0; y < H; y += 2.8 * u, q++) for (let x = a + (q % 2) * 6 * u; x < b; x += 14 * u) { g.moveTo(x, y); g.quadraticCurveTo(x + 3 * u, y - u, x + 7 * u, y); }
      g.stroke(); g.restore();
      g.beginPath(); g.moveTo(a, gy); g.lineTo(b, gy); g.lineTo(b, H); g.lineTo(b - rw * 0.1, H); g.lineTo(b - rw * 0.1, gy + 14 * u); g.quadraticCurveTo(a + rw / 2, gy + 2 * u, a + rw * 0.1, gy + 14 * u); g.lineTo(a + rw * 0.1, H); g.lineTo(a, H); g.closePath();
      g.fillStyle = PAPER2; g.fill(); g.save(); g.clip(); g.strokeStyle = INK; g.lineWidth = 0.6; g.globalAlpha = 0.55; g.beginPath(); for (let y = gy + 2 * u; y < H; y += 4 * u) { g.moveTo(a, y); g.lineTo(b, y); } g.stroke(); g.restore();
      g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke();
      g.strokeStyle = INK; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, gy); g.lineTo(W, gy); g.stroke();
      // the post with the sign at the gate
      g.save(); g.translate(gate, gy); g.scale(u, u); Art.setS(u);
      Art.shape(g, Art.rect(-1.4, -44, 2.8, 44), { fill: PAPER2 });
      Art.shape(g, Art.rect(-15, -58, 30, 16), { fill: PAPER });
      for (let q = 0; q < 3; q++) Art.stroke(g, Art.seg([-11, -54 + q * 4, 11 - q * 5, -54 + q * 4]), 0.9);
      g.restore();
      return cv;
    }
    function sceneryTall(g0, cv, g) {
      const { W, H, hillY, farY, riverB, nearY, bx, bw, s } = g0, u = s;
      Art.setS(u);
      g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
      g.save(); g.globalAlpha = 0.12; g.strokeStyle = INK; g.lineWidth = 0.7; g.beginPath();
      for (let y = 4; y < farY - 30 * u; y += 5 * u) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke(); g.restore();
      // the far road on the hill
      g.save(); g.strokeStyle = INK; g.globalAlpha = 0.5; g.lineWidth = 1; g.beginPath(); g.moveTo(0, hillY + 1); g.lineTo(W * 0.7, hillY + 1); g.quadraticCurveTo(W * 0.78, hillY + 3, W * 0.84, hillY + 12); g.stroke(); g.restore();
      // the town on the far bank, behind whoever gets there
      [[0.62, 26, 18], [0.72, 36, 15], [0.8, 22, 20], [0.9, 30, 16]].forEach(([fx0, hh, ww], q) => {
        const x = W * fx0, w = ww * u * 0.8, h = hh * u * 0.8, y = farY - 2;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.lineTo(x + w / 2, y - h - 7 * u); g.lineTo(x + w, y - h); g.lineTo(x + w, y); g.closePath();
        g.fillStyle = PAPER2; g.fill(); g.strokeStyle = INK; g.lineWidth = 0.9; g.stroke();
        if (q === 1) { g.beginPath(); g.moveTo(x + w * 0.35, y - h - 4 * u); g.lineTo(x + w / 2, y - h - 24 * u); g.lineTo(x + w * 0.65, y - h - 4 * u); g.fillStyle = PAPER; g.fill(); g.stroke(); }
      });
      // far bank ground
      g.save(); g.globalAlpha = 0.4; g.strokeStyle = INK; g.lineWidth = 0.6; g.beginPath(); for (let y = farY + 3 * u, q = 0; y < farY + 10 * u; y += 3 * u, q++) for (let x = (q % 3) * 9 * u; x < W; x += 26 * u) { g.moveTo(x, y); g.lineTo(x + 12 * u, y); } g.stroke(); g.restore();
      g.strokeStyle = INK; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, farY); g.lineTo(W, farY); g.stroke();
      // the river across
      const r0 = farY + 12 * u, r1 = riverB - 6 * u;
      g.beginPath(); g.moveTo(0, r0); for (let x = 0; x <= W; x += 10) g.lineTo(x, r0 + Math.sin(x / 23) * 1.5 * u); g.lineTo(W, r1); for (let x = W; x >= 0; x -= 10) g.lineTo(x, r1 + Math.sin(x / 19) * 1.5 * u); g.closePath();
      g.fillStyle = PAPER2; g.fill(); g.save(); g.clip(); g.strokeStyle = INK; g.lineWidth = 0.7; g.globalAlpha = 0.55; g.beginPath();
      for (let y = r0 + 3 * u, q = 0; y < r1; y += 3 * u, q++) for (let x = (q % 2) * 7 * u; x < W; x += 16 * u) { g.moveTo(x, y); g.quadraticCurveTo(x + 3 * u, y - u, x + 7 * u, y); }
      g.stroke(); g.restore(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke();
      // the bridge going over it
      const x0 = bx - bw / 2, x1 = bx + bw / 2;
      g.beginPath(); g.moveTo(x0 + 6 * u, farY); g.lineTo(x1 - 6 * u, farY); g.lineTo(x1, riverB); g.lineTo(x0, riverB); g.closePath();
      g.fillStyle = PAPER; g.fill(); g.save(); g.clip(); g.strokeStyle = INK; g.lineWidth = 0.7; g.globalAlpha = 0.6; g.beginPath();
      for (let y = farY + 2; y < riverB; y += 4 * u) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke(); g.restore();
      g.strokeStyle = INK; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x0 + 6 * u, farY); g.lineTo(x0, riverB); g.moveTo(x1 - 6 * u, farY); g.lineTo(x1, riverB); g.stroke();
      // rails
      g.lineWidth = 1; g.beginPath(); [[x0, x0 + 6 * u, -1], [x1, x1 - 6 * u, 1]].forEach(([a, b2, d]) => { g.moveTo(b2 + d * 3 * u, farY - 9 * u); g.lineTo(a + d * 3 * u, riverB - 9 * u); for (let q = 0; q <= 4; q++) { const t = q / 4, xx = b2 + (a - b2) * t + d * 3 * u, yy = farY + (riverB - farY) * t; g.moveTo(xx, yy - 9 * u); g.lineTo(xx, yy); } }); g.stroke();
      // near bank ground
      g.save(); g.globalAlpha = 0.45; g.strokeStyle = INK; g.lineWidth = 0.6; g.beginPath(); for (let y = riverB + 4 * u, q = 0; y < H; y += 3.4 * u, q++) for (let x = (q % 3) * 9 * u; x < W; x += 28 * u) { g.moveTo(x, y); g.lineTo(x + 12 * u, y); } g.stroke(); g.restore();
      g.strokeStyle = INK; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, riverB); g.lineTo(x0, riverB); g.moveTo(x1, riverB); g.lineTo(W, riverB); g.stroke();
      // the post with the sign at the foot of the bridge
      g.save(); g.translate(g0.gate, riverB + 2); g.scale(u * 0.7, u * 0.7);
      Art.shape(g, Art.rect(-1.4, -44, 2.8, 44), { fill: PAPER2 });
      Art.shape(g, Art.rect(-15, -58, 30, 16), { fill: PAPER });
      for (let q = 0; q < 3; q++) Art.stroke(g, Art.seg([-11, -54 + q * 4, 11 - q * 5, -54 + q * 4]), 0.9);
      g.restore();
      return cv;
    }
    function draw() {
      if (!G || !C.w) return;
      const g = C.clear(), geo0 = geo(); if (!geo0) return;
      const { W, H, gy, s } = geo0;
      if (!bg || bg.w !== W || bg.h !== H || bg.hy !== geo0.hillY) { bg = scenery(); if (bg) { bg.w = W; bg.h = H; bg.hy = geo0.hillY; } }
      g.save();
      if (shake) g.translate(Math.sin(performance.now() / 18) * shake * 2.5, 0);
      if (bg) g.drawImage(bg, 0, 0, W, H);
      const tt = performance.now() / 1000;
      // the law's words that measure things: the facts they read, under the marks
      const facts = factsFor(G.texts);
      waiting(g, geo0, tt);
      const list = G.crowd.map((r, i) => ({ r, i, p: pose[r.id] })).filter(x => x.p).sort((a, b) => b.p.row - a.p.row || a.p.y - b.p.y);
      list.forEach(({ r, p }) => {
        const w = Art.widthOf(look(r.id), p.e) * p.k * 0.42;
        g.save(); g.globalAlpha = 0.16; g.fillStyle = INK; g.beginPath(); g.ellipse(p.x, p.y + 1, w, Math.max(2, 3 * p.k), 0, 0, 7); g.fill(); g.restore();
        Art.setNight(0);
        Art.draw(g, look(r.id), p.e, p.x, p.y, p.k, p.face, tt + r.id.length, p.walk && !K.still());
      });
      // marks over the heads: what each must do, and whether it is done
      const taken = [];                                  // labels never sit on each other: a later one moves up
      g.font = '700 12px Georgia, "Times New Roman", serif';
      list.slice().sort((a, b) => b.p.y - a.p.y).forEach(({ r, i, p }) => {
        if (!p.badge && RUN) return;
        const o = G.res.who[i]; if (!o) return;
        const f = facts(r, p.e), fw = f ? g.measureText(f).width + 8 : 0;
        const x0 = p.x - (r.goal ? 11 : fw / 2), x1 = r.goal ? p.x + 14 + fw : p.x + fw / 2;
        let y = Math.max(14, p.y + Art.topOf(look(r.id), p.e) * p.k - 14);
        for (let z = 0; z < 8 && taken.some(t => x0 < t[2] && x1 > t[0] && y - 11 < t[3] && y + 11 > t[1]); z++) y -= 20;
        taken.push([x0, y - 11, x1, y + 11]);
        const ok = !r.goal || (r.goal === 'go' ? o.out !== 'stop' : o.out === 'stop');
        if (r.goal) mark(g, p.x, y, r.goal, ok, tt);
        if (f) tag(g, f, p.x + (r.goal ? 14 : 0), y, r.goal ? 'left' : 'center');
      });
      // fx
      fx.forEach(f => {
        const k = f.t / f.d;
        if (f.kind === 'stamp') stamp(g, f.ok ? 'PASS' : 'STOP', f.x, f.y, Math.min(1.1, s * 0.75) * (1 + (1 - Math.min(1, k * 4)) * 0.6), f.ok ? -0.08 : 0.1, Math.min(1, (1 - k) * 4));
        else if (f.kind === 'dust') puffs(g, f.x, f.y, s, k, 0.6);
        else if (f.kind === 'puff') puffs(g, f.x, f.y, s, k, 1);
        else if (f.kind === 'drip') { g.save(); g.fillStyle = RED; g.globalAlpha = 1 - k; g.beginPath(); g.arc(f.x, f.y + f.vy * k, 1.6 * s * (1 - k * 0.5), 0, 7); g.fill(); g.restore(); }
        else if (f.kind === 'bubble' && pose[f.id]) { const p = pose[f.id], r = G.crowd.find(x => x.id === f.id); bubble(g, f.text, p.x, p.y + Art.topOf(look(f.id), p.e) * p.k - 6, Math.min(250, W * 0.7), W, Math.min(1, k * 8)); }
        else if (f.kind === 'cross' && pose[f.id]) { const p = pose[f.id]; g.save(); g.globalAlpha = 1 - k; g.strokeStyle = RED; g.lineWidth = 3; const y = p.y + Art.topOf(look(f.id), p.e) * p.k * 0.5, z = 12 + k * 18; g.beginPath(); g.moveTo(p.x - z, y - z); g.lineTo(p.x + z, y + z); g.moveTo(p.x + z, y - z); g.lineTo(p.x - z, y + z); g.stroke(); g.restore(); }
      });
      g.restore();
      C.el.setAttribute('aria-label', 'The bridge: ' + G.crowd.filter((r, i) => G.res.who[i]).map((r, i) => CAST[r.id].name + (G.res.who[i].out === 'stop' ? ' held back' : ' across') + (r.goal ? (r.goal === 'go' ? ', must get across' : ', must be kept out') : '')).join('; '));
    }
    // the ones still to come, small on the far road; each with what it must do
    function hill() { return G.mode === 'roulette' ? [] : G.C.pool.filter(r => !G.gone[r.id]); }
    function hillSpots(g) {
      const list = hill(); if (!list.length) return [];
      const tall = Math.max(40, ...list.map(r => -Art.topOf(look(r.id), r.e)));
      const S = G.scale || { k: 1 }, k = Math.min(S.k * 0.62, (g.hillY - g.top0 - 8) / tall, (g.W * 0.62) / list.reduce((a, r) => a + width(r), 0));
      let x = 8; return list.map(r => { const w = width(r) * k, at = { r, x: x + w / 2, y: g.hillY, k }; x += w; return at; });
    }
    function waiting(g, geo0, tt) {
      hillSpots(geo0).forEach(({ r, x, y, k }) => {
        g.save(); g.globalAlpha = 0.6; Art.draw(g, look(r.id), r.e, x, y, k, 1, tt, false); g.restore();
        if (r.goal) { g.save(); g.translate(x, Math.max(9, y + Art.topOf(look(r.id), r.e) * k - 8)); g.scale(0.7, 0.7); mark(g, 0, 0, r.goal, true, 0); g.restore(); }
      });
    }
    // which facts the law reads, as short tags: the hour, the weight, the height, where from
    function factsFor(texts) {
      const has = pos => texts.some(t => t.some(x => x.pos === pos));
      const meas = {}; texts.forEach(t => t.forEach(x => { if (x.pos === 'MEAS') meas[LEX[x.L].v[0]] = 1; }));
      const town = has('TOWN') || texts.some(t => t.some(x => x.L === 'stranger' || x.L === 'resident'));
      return (r, e) => {
        const bits = [];
        if (has('TIME')) bits.push(fmtTime(e.time));
        if (meas.weight) bits.push(K.plural(e.m.weight || 0, 'ton'));
        if (meas.height) bits.push((e.m.height || 0) + ' ft');
        if (meas.width) bits.push((e.m.width || 0) + ' ft wide');
        if (meas.length) bits.push((e.m.length || 0) + ' ft long');
        if (town) bits.push(e.from === 'draybridge' ? 'local' : e.from === 'cobbe' ? 'Cobbe' : 'away');
        return bits.slice(0, 2).join(' · ');
      };
    }
    function mark(g, x, y, goal, ok, tt) {
      g.save(); g.translate(x + (ok ? 0 : Math.sin(tt * 18) * 1.2), y);
      const r = 10;
      g.fillStyle = ok ? '#fbf4e2' : RED; g.strokeStyle = ok ? INK : RED; g.lineWidth = 1.4;
      g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke();
      g.strokeStyle = ok ? INK : '#fff'; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath();
      if (goal === 'go') { g.moveTo(-5, 0); g.lineTo(5, 0); g.moveTo(1.5, -4); g.lineTo(5.2, 0); g.lineTo(1.5, 4); }
      else { g.arc(0, 0, 5.5, 0, 7); g.moveTo(-3.9, 3.9); g.lineTo(3.9, -3.9); }
      g.stroke(); g.restore();
    }
    function tag(g, s, x, y, align) {
      g.save(); g.font = '700 12px Georgia, "Times New Roman", serif';
      const w = g.measureText(s).width + 8, x0 = K.clamp(align === 'left' ? x : x - w / 2, 2, C.w - w - 2);
      g.fillStyle = 'rgba(251,244,226,.92)'; g.fillRect(x0, y - 8, w, 16);
      g.fillStyle = INK; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(s, x0 + 4, y + 0.5); g.restore();
    }
    function stamp(g, word, x, y, k, rot, a) {
      g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(rot); g.scale(k, k);
      g.font = '700 16px Georgia, serif'; const w = g.measureText(word).width + 16;
      g.fillStyle = 'rgba(251,244,226,.9)'; g.fillRect(-w / 2, -12, w, 24);
      g.strokeStyle = word === 'STOP' ? RED : INK; g.lineWidth = 2.2; g.strokeRect(-w / 2, -12, w, 24);
      g.fillStyle = word === 'STOP' ? RED : INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(word, 0, 1);
      g.restore();
    }
    function puffs(g, x, y, s, k, big) {
      g.save(); g.globalAlpha = 1 - k; g.fillStyle = PAPER; g.strokeStyle = INK; g.lineWidth = 1;
      for (let q = 0; q < 6; q++) { const a = q / 6 * Math.PI * 2, r = (6 + k * 18 * big) * s; g.beginPath(); g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.5, (3 + k * 4 * big) * s, 0, 7); g.fill(); g.stroke(); }
      g.restore();
    }
    function bubble(g, text, x, y, maxW, W, a) {
      g.save(); g.globalAlpha = a; g.font = 'italic 600 14px Georgia, "Iowan Old Style", serif';
      const words = text.split(' '), lines = []; let cur = '';
      words.forEach(w => { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW - 16 && cur) { lines.push(cur); cur = w; } else cur = t; }); if (cur) lines.push(cur);
      const lh = 18, bw = Math.max(...lines.map(l => g.measureText(l).width)) + 16, bh = lines.length * lh + 10;
      const bx = K.clamp(x - bw / 2, 6, W - bw - 6), by = Math.max(4, y - bh - 12), tx = K.clamp(x, bx + 10, bx + bw - 10);
      g.fillStyle = '#fffaf0'; g.strokeStyle = INK; g.lineWidth = 1.2;
      g.beginPath(); g.rect(bx, by, bw, bh); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(tx - 6, by + bh); g.lineTo(tx, by + bh + 9); g.lineTo(tx + 6, by + bh); g.fill(); g.stroke();
      g.fillStyle = INK; g.textAlign = 'left'; g.textBaseline = 'top'; lines.forEach((l, q) => g.fillText(l, bx + 8, by + 6 + q * lh));
      g.restore();
    }

    // ---- touches on the street: hurry, or who is that
    F.off(K.drag(C.el, {
      down: () => true,
      up(p) {
        if (p.moved || !G) return;
        if (fan) { closeFan(); return; }
        if (RUN) { hurry(); return; }
        let hit = null, d = 1e9;
        G.crowd.forEach(r => { const q = pose[r.id]; if (!q) return; const w = Art.widthOf(look(r.id), q.e) * q.k / 2, top = q.y + Art.topOf(look(r.id), q.e) * q.k; if (p.x > q.x - w && p.x < q.x + w && p.y > top - 20 && p.y < q.y + 8) { const dd = Math.abs(p.x - q.x); if (dd < d) { d = dd; hit = r; } } });
        if (!hit) { const g = geo(); hillSpots(g).forEach(({ r, x, y, k }) => { const w = width(r) * k / 2; if (p.x > x - w && p.x < x + w && p.y > y + Art.topOf(look(r.id), r.e) * k - 16 && p.y < y + 6) hit = r; }); if (hit) { F.flash(cap1(CAST[hit.id].name) + ': still to come', 1400, 0.12); F.play('tap'); return; } }
        if (hit) { F.flash(cap1(CAST[hit.id].name) + (hit.goal ? (hit.goal === 'go' ? ': must get across' : ': keep out') : ''), 1400, 0.12); F.play('tap'); }
      }
    }));

    // ---- sizes
    function layout() {
      if (!G) return;
      const st = F.q('.er-street'), w = st.clientWidth, h = st.clientHeight;
      if (!w || !h) return;
      C.size(w, h); bg = null; if (G) G.scale = null;
      F.root.style.setProperty('--er-ct', (st.offsetTop + signEl.offsetTop + signEl.offsetHeight + 10) + 'px');
      if (!RUN) settle();
      if (fan) paintFan();
      draw();
    }
    F.onTheme(() => draw());

    // =========================================================================
    // Sheets: cases, settings
    // =========================================================================
    function levels() {
      const st = D.state, top = Math.max(0, ...Object.keys(st.s).map(Number));
      const seen = Object.keys(st.seen).length, all = Object.keys(TRICKS).filter(t => Object.values(CAST).some(c => c.tricks.indexOf(t) >= 0)).length;
      const cells = CASES.map((c, q) => {
        const n = q + 1, s = st.s[n] || 0, open = n <= top + 3;
        return `<button type="button" class="ck-cell${s ? ' done' : ''}" data-n="${n}"${G && G.mode === 'case' && G.n === n ? ' aria-current="true"' : ''}${open ? '' : ' disabled'} aria-label="Case ${n}${s ? ', ' + s + ' stars' : ''}"><b>${n}</b><span class="er-st">${'★'.repeat(s)}${'☆'.repeat(3 - s)}</span></button>`;
      }).join('');
      const total = Object.values(st.s).reduce((a, b) => a + b, 0);
      const s = F.sheet({ title: 'Cases', full: true, html: `
        <div class="ck-btns er-modes"><button type="button" class="ck-b go" data-m="daily">${K.icon('calendar')}<span>Daily${st.d[today] ? ' ' + '★'.repeat(st.d[today]) : ''}</span></button><button type="button" class="ck-b" data-m="roulette">${K.icon('clock')}<span>Roulette · best ${Math.max(P.rb || 0, st.rb || 0)}</span></button></div>
        <p class="er-sum">${total} of ${CASES.length * 3} stars · ${seen} of ${all} tricks seen</p>
        <div class="ck-cells er-cells">${cells}</div>` });
      s.body.addEventListener('click', e => {
        const m = e.target.closest('[data-m]'); if (m) { F.unsheet(); m.dataset.m === 'daily' ? startDaily() : startRoulette(); return; }
        const b = e.target.closest('[data-n]'); if (b && !b.disabled) { F.unsheet(); startCase(+b.dataset.n); }
      });
      const here = s.q('[aria-current]'); if (here) here.scrollIntoView({ block: 'center' });
    }
    function settings() {
      const box = K.el('div', { class: 'er-set' });
      const lab = (t, n) => { const d = K.el('div', { class: 'er-row' }); d.append(K.el('span', { class: 'ck-k' }, t), n); return d; };
      const sound = K.toggle({ label: 'Sound', value: F.soundOn, onChange: on => F.setSound(on) });
      const what = { easy: 'One newcomer fewer, a lenient par', normal: '', hard: 'More words to choose from, one more newcomer, a strict par' };
      const note = K.el('p', { class: 'ck-p' }, what[P.diff]);
      const diff = K.seg({ options: [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']], value: P.diff, onChange: v => { P.set('diff', v); note.textContent = what[v]; if (G && G.mode === 'case') startCase(G.n); } });
      const speed = K.seg({ options: [['normal', 'Normal'], ['fast', 'Fast']], value: P.speed, onChange: v => P.set('speed', v) });
      const reset = K.el('button', { type: 'button', class: 'ck-b no full', html: K.icon('trash') + '<span>Start over</span>', onclick: () => {
        F.confirm({ title: 'Start over?', text: 'Every star and every trick seen goes.', ok: 'Start over', no: true }).then(yes => {
          if (!yes) return; D.state = clean({}); D.save(); P.set('rb', 0); F.unsheet(); startCase(1);
        });
      } });
      box.append(sound, lab('Difficulty', diff), note, lab('Street', speed), reset);
      F.sheet({ title: 'Settings', node: box });
    }

    F.peek = () => ({ G, RUN: !!RUN, fan, pose, D: D.state, P: { diff: P.diff, cur: P.cur },
      word: k => { const b = signEl.querySelector(`.er-w[data-k="${k}"]`); if (!b) return null; const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; },
      fixes: () => fixes(G.C, G.texts, G.crowd),
      best: () => { const fx = fixes(G.C, G.texts, G.crowd); return fx.find(f => !leaks(G.C, edit(G.texts, G.C.open[f.k], f.w), G.crowd, G.gone).length) || fx[0]; }, menu: k => menu(G.C, G.texts, k) });

    // ---- go on where it was left (an unfinished case starts again)
    if (P.mode === 'daily') startDaily();
    else startCase(Math.min(P.cur || 1, CASES.length));
  }

  Cade.registerWidget({
    name: 'The Erratum',
    description: 'Change one word of the town law and watch the residents slip through the new loophole: keep the carts moving, keep the circus out',
    icon: '🎪',
    tags: 'game,puzzle,words,law,town,ordinance,circus,logic,loophole,daily',
    open
  });
})();
