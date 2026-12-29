/* The Erratum — the town of Draybridge never repeals a law; its Clerk of Errata may change one word a day,
 * and everybody reads the result literally. The ordinances are real sentences parsed into conditions over
 * the residents; whoever is stopped tries the tricks the wording allows. 60 cases in 6 chapters
 * (erratum-book.js), a daily and an endless archive made by the same rules.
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
  function day(texts, at, who, star) {
    const parsed = texts.map(t => parse(t));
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

  // Every word of the drawer in every slot of its part of speech: → [{ o, i, w, win, star, miss }]
  function tries(texts, at, who, star, drawer, lock) {
    const list = [];
    texts.forEach((toks, o) => {
      if (lock && lock[o]) return;
      const s = parse(toks);
      s.slots.forEach(i => {
        drawer.forEach(w => {
          const e = LEX[w]; if (!e || e.pos !== toks[i].pos || w === toks[i].L) return;
          const t2 = texts.slice(); t2[o] = swap(toks, i, w);
          const r = day(t2, at, who, star);
          list.push({ o, i, w, win: r.win, star: r.star, miss: r.miss.length });
        });
      });
    });
    return list;
  }
  function swap(toks, i, w) { const t = toks.slice(); t[i] = Object.assign({}, t[i], { L: w }); return t; }

  // =========================================================================
  // The cases of the book, with the errata of the cases before them
  // =========================================================================
  function flat(book) { const out = []; book.chapters.forEach((ch, c) => ch.cases.forEach((x, k) => out.push(Object.assign({ n: out.length + 1, ch: c, k }, x)))); return out; }
  // The ordinance as it reads before case n: hist { caseNo: [ordId, token, word] }
  function textOf(book, id, n, hist) {
    let t = tokens(book.ords[id].text);
    Object.keys(hist || {}).map(Number).filter(m => m < n).sort((a, b) => a - b).forEach(m => { const h = hist[m]; if (h && h[0] === id && t[h[1]] && t[h[1]].pos && LEX[h[2]] && LEX[h[2]].pos === t[h[1]].pos) t = swap(t, h[1], h[2]); });
    return t;
  }
  function residents(book, list) {
    return list.filter(w => w && book.cast[w[0]]).map(([id, goal, over]) => {
      const c = book.cast[id];
      const o = over || {}, tl = o.tricks || c.tricks || [];
      return { id, goal: goal || '', e: entity(c, o), tricks: tl.filter(t => book.tricks[t]).map(t => Object.assign({ id: t }, book.tricks[t], (c.say || {})[t] ? { say: c.say[t] } : {})) };
    });
  }
  function build(book, c, hist, hard) {
    const texts = c.ords.map(id => textOf(book, id, c.n, hist));
    const at = c.at.map(a => ({ place: a[0], w: book.wardens[a[1]] || {}, warden: a[1] }));
    const known = c.who.filter(w => w && book.cast[w[0]]), who = residents(book, known);
    const star = (c.star || []).map(s => [known.findIndex(w => w[0] === s[0]), s[1]]).filter(s => s[0] >= 0);
    const lock = c.ords.map(id => !!book.ords[id].sealed && !c.unseal);
    let drawer = c.drawer.slice();
    if (hard) drawer = drawer.concat(decoys(texts, at, who, star, drawer, 'erratum:' + c.n, lock));
    return { c, texts, at, who, star, drawer, lock };
  }
  // Hard: three more words of the parts of speech on the page that solve nothing
  function decoys(texts, at, who, star, drawer, seed, lock) {
    const pos = {}; texts.forEach((t, o) => { if (!lock || !lock[o]) parse(t).slots.forEach(i => { pos[t[i].pos] = 1; }); });
    const pool = K.rng(seed).shuffle(Object.keys(LEX).filter(w => pos[LEX[w].pos] && drawer.indexOf(w) < 0 && !texts.some(t => t.some(x => x.L === w))));
    const out = [];
    for (const w of pool) { if (out.length >= 3) break; if (!tries(texts, at, who, star, [w], lock).some(x => x.win)) out.push(w); }
    return out;
  }

  const fmtTime = h => { const m = Math.round((h % 1) * 60), hh = Math.floor(h) % 24, ap = hh < 12 ? 'am' : 'pm', h12 = hh % 12 || 12; return m === 0 && hh === 0 ? 'midnight' : m === 0 && hh === 12 ? 'noon' : h12 + ':' + K.pad(m) + ' ' + ap; };

  // =========================================================================
  // Cases made by the rules, for the daily docket and the archive: random ordinances and residents, a chosen
  // erratum that sorts them, kept only when one or two words of the drawer solve it and the rest nearly do.
  // =========================================================================
  const FORMS = [
    ['No {NOUN} with more than {NUM} {PART} may cross the bridge.', 'A Matter of Parts'],
    ['No {NOUN} may cross the bridge after {TIME}.', 'The Curfew'],
    ['No {ADJ} {NOUN} may cross the bridge after {TIME}.', 'A Late Clause'],
    ['No {NOUN} heavier than {NUM} tons may cross the bridge.', 'The Weight of the Law'],
    ['No {NOUN} taller than {NUM} feet may cross the bridge before {TIME}.', 'Headroom'],
    ['Only {NOUNS} may cross the bridge after {TIME}.', 'Only'],
    ['No {NOUN} carrying {ITEM} may cross the bridge, unless it is {ADJ}.', 'Cargo'],
    ['Every {NOUN} crossing the bridge must be {ADJ} after {TIME}.', 'Every One'],
    ['No {NOUN} from {TOWN} may cross the bridge, unless carrying {ITEM}.', 'Neighbors'],
    ['No {NOUN} in a group of more than {NUM} may cross the bridge.', 'Crowds'],
    ['No {NOUN} without a {PART} may cross the bridge after {TIME}.', 'Lamps and Bells'],
    ['No {NOUN} with {PART} or carrying {ITEM} may cross the bridge.', 'Either Or']
  ];
  const POOL = ['pell', 'ruddock', 'brill', 'hollins', 'mail', 'pike', 'goats', 'band', 'school', 'mayor', 'vicar', 'grinder', 'cows', 'sheep', 'hay', 'apples', 'flower', 'dog', 'timber', 'cheese', 'surveyor', 'brewer', 'engine', 'wagon', 'hortense', 'clowns', 'calliope', 'lions', 'tom', 'quist', 'pony', 'cannon', 'clementine', 'ambrose', 'clover'];
  const KIND_TRICKS = { vehicle: ['wheeloff', 'backwards', 'late', 'early', 'unhitch', 'lamp', 'dump', 'scrub', 'lampsout'], person: ['split', 'backwards', 'late', 'loaf', 'flowers', 'hush', 'native', 'aprons', 'deputize'], animal: ['hop', 'backwards', 'tame', 'hornsoff', 'bell', 'sleep', 'tail'] };
  const HOURS = [5.5, 6.5, 7.5, 9, 10.5, 12.5, 14, 15.5, 17, 18.5, 20, 21.5, 23];
  function gen(book, seed, lvl) {
    const r = K.rng(seed), at = [{ place: 'bridge', w: book.wardens.hobb, warden: 'hobb' }];
    const of = pos => Object.keys(LEX).filter(w => LEX[w].pos === pos);
    let best = null;
    for (let tries0 = 0; tries0 < 70; tries0++) {
      const n = 3 + Math.min(2, Math.floor(lvl / 2) + r.int(2)), ids = r.shuffle(POOL.filter(id => book.cast[id])).slice(0, n);
      const list = ids.map(id => {
        const c = book.cast[id], kind = c.is.indexOf('vehicle') >= 0 ? 'vehicle' : c.is.indexOf('animal') >= 0 ? 'animal' : 'person';
        const tl = r.shuffle(KIND_TRICKS[kind].slice()).slice(0, r.int(Math.min(3, lvl + 1)));
        if (id === 'hortense' && r() < 0.5) tl.push('hat');
        return [id, '', { time: r.pick(HOURS), tricks: tl }];
      });
      const forms = [r.pick(FORMS)];
      if (lvl >= 3 && r() < 0.5) forms.push(r.pick(FORMS));
      let texts;
      try {
        texts = forms.map(f => tokens(f[0].replace(/\{(\w+)\}/g, (m, p) => (p === 'NOUNS' ? LEX[r.pick(of('NOUN'))].f[1] : r.pick(of(p))))));
        texts.forEach(t => parse(t));
      } catch (e) { continue; }
      const who0 = residents(book, list);
      // the erratum meant: one slot, one word
      const slots = []; texts.forEach((t, o) => parse(t).slots.forEach(i => slots.push([o, i])));
      const [o, i] = r.pick(slots), want = r.pick(of(texts[o][i].pos).filter(w => w !== texts[o][i].L));
      if (!want) continue;
      const t2 = texts.slice(); t2[o] = swap(texts[o], i, want);
      const meant = day(t2, at, who0, []);
      list.forEach((w, q) => { const out = meant.who[q].out; w[1] = out === 'stop' ? 'no' : out === 'pass' && r() < 0.35 ? 'calm' : 'go'; if (r() < 0.15 && out !== 'stop') w[1] = ''; });
      if (!list.some(w => w[1] === 'no') || !list.some(w => w[1] === 'go' || w[1] === 'calm')) continue;
      const who = residents(book, list);
      if (day(texts, at, who, []).win) continue;
      const kinds = {}; texts.forEach(t => parse(t).slots.forEach(q => { kinds[t[q].pos] = 1; }));
      const others = r.shuffle(Object.keys(LEX).filter(w => kinds[LEX[w].pos] && w !== want && !texts.some(t => t.some(x => x.L === w)))).slice(0, 3 + Math.min(2, lvl));
      const drawer = r.shuffle([want].concat(others));
      const all = tries(texts, at, who, [], drawer), wins = all.filter(x => x.win);
      if (!wins.length || wins.length > 2) continue;
      let star = [];
      if (wins.length === 2) {
        const outs = wins.map(x => { const tt = texts.slice(); tt[x.o] = swap(texts[x.o], x.i, x.w); return day(tt, at, who, []).who; });
        const q = who.findIndex((w, k) => w.goal === 'go' && outs[0][k].out !== outs[1][k].out);
        if (q >= 0) star = [[q, 'calm']];
      }
      const near = all.filter(x => !x.win && x.miss === 1).length, trickUse = meant.who.filter(w => w.out === 'trick').length;
      const score = near * 2 + trickUse * 3 + (star.length ? 3 : 0) + Object.keys(kinds).length + (wins.length === 1 ? 1 : 0) + r();
      if (!best || score > best.score) best = { score, texts, list, who, drawer, star, form: forms[0][1] };
    }
    if (!best) return gen(book, seed + '+', lvl);
    const nm = id => book.cast[id].name, goals = g => best.list.filter(w => w[1] === g).map(w => nm(w[0]));
    const go = goals('go').concat(goals('calm')), no = goals('no');
    const nos = best.texts.map((t, k) => 300 + (K.hash(seed + k) % 600));
    const c = {
      title: best.form, nos,
      intro: 'From the council’s drawer, an ordinance nobody has read in years, and the warden will read it to everybody today. ' + listOf(go) + (go.length > 1 ? ' need' : ' needs') + ' to get across; ' + listOf(no) + (no.length > 1 ? ' must not.' : ' must not.'),
      head: r.pick(['ORDER AT THE BRIDGE', 'THE OLD LAW HOLDS', 'A QUIET DAY ON THE LUMM', 'ONE WORD, WELL CHOSEN', 'THE WARDEN SATISFIED']),
      news: listOf(go) + (go.length > 1 ? ' crossed' : ' crossed') + ' and ' + listOf(no) + ' did not. Warden Hobb read the amended text twice, found nothing in it he could not count, and went home for his tea.',
      starLine: 'Not a soul was kept waiting, either, which the Notice records with surprise.',
      missLine: 'Somebody was kept waiting on the way, which a subtler word might have spared.'
    };
    return { c, texts: best.texts, at, who: best.who, star: best.star, drawer: best.drawer };
  }
  const listOf = a => (a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);

  // =========================================================================
  // What is kept: the case reached, each solved case's erratum and star, tricks seen, endings, dailies, the archive
  // =========================================================================
  const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  function clean(raw) {
    raw = isObj(raw) ? raw : {};
    const o = { at: K.clamp(Math.floor(raw.at) || 1, 1, 999), res: {}, seen: {}, ends: {}, d: {}, arc: K.clamp(Math.floor(raw.arc) || 1, 1, 99999), as: {} };
    if (isObj(raw.res)) Object.keys(raw.res).forEach(n => { const r = raw.res[n]; if (/^\d{1,3}$/.test(n) && isObj(r) && Array.isArray(r.w) && r.w.length === 3 && typeof r.w[0] === 'string' && r.w[0].length < 12 && Number.isInteger(r.w[1]) && r.w[1] >= 0 && r.w[1] < 80 && typeof r.w[2] === 'string' && LEX[r.w[2]]) o.res[n] = { w: r.w.slice(), s: r.s ? 1 : 0 }; });
    ['seen', 'ends'].forEach(k => { if (isObj(raw[k])) Object.keys(raw[k]).forEach(x => { if (/^[a-z0-9]{1,16}$/.test(x) && raw[k][x]) o[k][x] = 1; }); });
    if (isObj(raw.d)) Object.keys(raw.d).forEach(x => { if (/^\d{4}-\d\d-\d\d$/.test(x) && raw.d[x] > 0) o.d[x] = raw.d[x] > 1 ? 2 : 1; });
    if (isObj(raw.as)) Object.keys(raw.as).forEach(x => { if (/^\d{1,5}$/.test(x) && raw.as[x] > 0) o.as[x] = raw.as[x] > 1 ? 2 : 1; });
    return o;
  }
  function merge(a, b) {
    const o = { at: Math.max(a.at, b.at), res: {}, seen: Object.assign({}, a.seen, b.seen), ends: Object.assign({}, a.ends, b.ends), d: Object.assign({}, a.d), arc: Math.max(a.arc, b.arc), as: Object.assign({}, a.as) };
    const keys = Object.keys(a.res).concat(Object.keys(b.res));
    keys.forEach(n => { const x = a.res[n], y = b.res[n]; o.res[n] = !x ? y : !y ? x : x.s !== y.s ? (x.s > y.s ? x : y) : JSON.stringify(x) >= JSON.stringify(y) ? x : y; });
    Object.keys(b.d).forEach(k => { o.d[k] = Math.max(o.d[k] || 0, b.d[k]); });
    Object.keys(b.as).forEach(k => { o.as[k] = Math.max(o.as[k] || 0, b.as[k]); });
    return o;
  }
  const hist = st => { const h = {}; Object.keys(st.res).forEach(n => { h[n] = st.res[n].w; }); return h; };

  const Rules = { flat, textOf, residents, build, decoys, gen, clean, merge, hist, LEX, SURF, POS_NAME, words, tokens, surface, render, parse, makeLaw, judge, entity, apply, day, tries, swap, fmtTime, PULLERS, ADJ };
  if (NODE) { module.exports = Rules; return; }
  if (typeof window.Cade === 'undefined') return;
  const Gen = { make: (seed, lvl) => gen(BOOK, seed, lvl) };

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
  // The widget
  // =========================================================================
  Cade.loadCSS('erratum.css');
  const ID = 'erratum', BOOK_URL = './txt/widgets/erratum/erratum-book.js';
  let BOOK = null, CASES = null;
  const MONTHS = ['March', 'April', 'May', 'June', 'July', 'August'];
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  // the day of a case in the three hundredth year of the bridge: ten cases a month, a few days apart
  function dateOf(n) { const m = Math.floor((n - 1) / 10), d = 2 + ((n - 1) % 10) * 3; return DAYS[(n * 3 + m) % 7] + ', ' + d + ' ' + MONTHS[Math.min(5, m)]; }
  const GOAL = { go: 'Must get across', no: 'Must be stopped', calm: 'Must not be bothered' };
  const GLYPH = { go: '→', no: '✕', calm: '◡' };
  const ORN = '<svg class="er-orn" viewBox="0 0 120 14" aria-hidden="true"><path d="M4 7h44M72 7h44" stroke="currentColor" stroke-width="1"/><path d="M60 2l5 5-5 5-5-5z" fill="currentColor"/><circle cx="50" cy="7" r="1.6" fill="currentColor"/><circle cx="70" cy="7" r="1.6" fill="currentColor"/></svg>';
  const esc = s => K.esc(String(s == null ? '' : s));
  // a few words of story may carry *emphasis* and [Name] in small capitals
  const prose = s => esc(s).replace(/\*([^*]+)\*/g, '<i>$1</i>').replace(/\[([^\]]+)\]/g, '<span class="er-who">$1</span>');
  const paras = s => (s || '').split(/\n+/).filter(Boolean).map(p => '<p>' + prose(p) + '</p>').join('');

  function open() {
    if (BOOK) return start();
    K.load(BOOK_URL).then(() => { BOOK = window.__erratumBook; CASES = flat(BOOK); start(); }).catch(() => K.toast('The ordinance book would not open', 'error'));
  }

  function start() {
    const F = K.panel({
      id: ID, title: '🎪 The Erratum', game: true, sound: true, size: [1000, 720],
      html: `
        <div class="er-left">
          <div class="er-paper" aria-label="Today’s ordinances"></div>
          <div class="er-drawer" role="group" aria-label="Words to choose from"></div>
        </div>
        <div class="er-scene"><canvas class="ck-hold" role="img"></canvas></div>
        <div class="er-side" aria-label="The docket"></div>
        <div class="ck-bar">
          <button class="ck-tool" data-act="docket">${K.icon('users')}Docket</button>
          <button class="ck-tool" data-act="clear">${K.icon('undo')}Clear</button>
          <button class="ck-tool go" data-act="publish">${K.icon('check')}<span>Publish</span></button>
        </div>`,
      head: [{ id: 'journal', icon: 'book', title: 'Journal', run: () => journal() }, { id: 'settings', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: 'Cases', icon: 'grid', run: () => casesSheet() },
        G && G.mode === 'book' ? { label: D.state.d[today] ? 'Daily docket: done' : 'Daily docket', icon: 'calendar', run: () => startDaily() } : { label: 'Back to case ' + P.cur, icon: 'left', run: () => startCase(P.cur) },
        G && G.mode !== 'arc' ? { label: 'The archive', icon: 'layers', off: D.state.at <= 10, run: () => startArc(D.state.arc) } : null],
      help: `<p>Each day you may publish one <b>erratum</b>: one word of one ordinance, replaced by a word from the drawer.</p>
        <p>Tap a dotted word, then the word that should be there (or drag it up). Words only fit where words of their kind stand.</p>
        <p><b>Docket</b> says who must get across, who must be stopped and who must not be bothered. Tap anyone on the street to read about them.</p>
        <p>Then <b>Publish</b>. Everybody reads the new text literally, and whoever is stopped tries a trick the wording allows.</p>
        <p>A subtler word that also spares the one marked with a star earns the star.</p>
        <p>Keys: <kbd>←</kbd> <kbd>→</kbd> pick a word, <kbd>1</kbd>–<kbd>9</kbd> a word of the drawer, <kbd>Enter</kbd> publish, <kbd>C</kbd> clear, <kbd>D</kbd> docket.</p>`,
      layout, save, back: () => { if (G && (G.sel || G.pick)) { G.sel = G.pick = null; paint(); return true; } return false; },
      keys(k) {
        if (!G) return false;
        if (G.phase === 'play') { if (k === ' ' || k === 'Enter' || k === 's') { skip(); return true; } return false; }
        const slots = allSlots();
        if (k === 'ArrowRight' || k === 'ArrowLeft' || k === 'ArrowDown' || k === 'ArrowUp') {
          const d = k === 'ArrowRight' || k === 'ArrowDown' ? 1 : -1, at = G.sel ? slots.findIndex(s => s.o === G.sel.o && s.i === G.sel.i) : -1;
          const s = slots[(at + d + slots.length) % slots.length]; if (s) { G.sel = { o: s.o, i: s.i }; G.pick = null; paint(); focusSlot(); } return true;
        }
        if (/^[1-9]$/.test(k)) { const w = G.b.drawer[+k - 1]; if (w) chip(w); return true; }
        const act = { enter: 'publish', c: 'clear', backspace: 'clear', delete: 'clear', d: 'docket', j: 'journal', p: 'publish' }[k.toLowerCase()];
        if (act === 'journal') { journal(); return true; }
        if (act) { acts[act](); return true; }
        return false;
      }
    });
    if (!F) return;
    const today = K.dayKey();
    const D = F.follow(K.data(ID, { clean, merge }), () => { if (G && G.phase !== 'play') { if (G.mode === 'book') { const c = G.c; G.b = build(BOOK, CASES[c.n - 1], hist(D.state), hard()); } paint(); } });
    const P = K.prefs(ID, { diff: 'normal', speed: 1, big: 0, cur: 1, mode: 'book', draft: null, shut: 0, fails: {}, chap: -1, opened: 0 });
    const C = F.canvas(F.q('canvas')), L = F.loop(step, false);
    const paper = F.q('.er-paper'), drawerEl = F.q('.er-drawer');
    let G = null;           // { mode, n | day | arc, c, b, err: { o, i, w } | null, sel, pick, phase: 'edit' | 'play', res }
    let SC = null;          // the street while it plays
    const hard = () => P.diff === 'hard', relaxed = () => P.diff === 'relaxed';
    F.root.classList.toggle('er-big', !!P.big);

    // ---- a case
    function startCase(n, quiet) {
      n = K.clamp(n | 0, 1, Math.min(CASES.length, D.state.at));
      const c = CASES[n - 1];
      G = { mode: 'book', n, c, b: build(BOOK, c, hist(D.state), hard()), err: null, sel: null, pick: null, phase: 'edit' };
      P.set('cur', n); P.set('mode', 'book');
      afterStart(quiet);
      if (!quiet && c.k === 0 && P.chap < c.ch) { P.set('chap', c.ch); if (c.ch > 0) chapterSheet(c.ch); }
    }
    function startDaily() { const g = Gen.make('daily:' + today, 2 + K.rng('d:' + today).int(3)); G = { mode: 'daily', day: today, c: g.c, b: g, err: null, sel: null, pick: null, phase: 'edit' }; if (hard()) G.b.drawer = G.b.drawer.concat(decoys(g.texts, g.at, g.who, g.star, g.drawer, 'd' + today)); P.set('mode', 'daily'); afterStart(); }
    function startArc(n) { const g = Gen.make('arc:' + n, 1 + Math.min(4, Math.floor(n / 6))); g.c.title = 'Archive No. ' + n; G = { mode: 'arc', arc: n, c: g.c, b: g, err: null, sel: null, pick: null, phase: 'edit' }; if (hard()) G.b.drawer = G.b.drawer.concat(decoys(g.texts, g.at, g.who, g.star, g.drawer, 'a' + n)); P.set('mode', 'arc'); afterStart(); }
    function afterStart(quiet) {
      F.unsheet(); stopScene();
      const d = P.draft;
      if (d && d.key === key() && G.b.texts[d.o] && fits(d.o, d.i, d.w)) G.err = { o: d.o, i: d.i, w: d.w };
      paint(true); layout();
      if (G.mode === 'book' && G.n === 1 && !G.err) F.coach('Tap the word that is wrong', 'a');
    }
    const key = () => (G.mode === 'book' ? 'b' + G.n : G.mode === 'daily' ? 'd' + G.day : 'a' + G.arc);
    function save() { if (G && G.phase === 'edit') P.set('draft', G.err ? { key: key(), o: G.err.o, i: G.err.i, w: G.err.w } : null); }

    // ---- the words
    const fits = (o, i, w) => { const t = G.b.texts[o] && G.b.texts[o][i]; return !!(t && !(G.b.lock && G.b.lock[o]) && t.pos && LEX[w] && LEX[w].pos === t.pos && t.L !== w && parse(G.b.texts[o]).slots.indexOf(i) >= 0); };
    function allSlots() { const out = []; G.b.texts.forEach((t, o) => { if (!(G.b.lock && G.b.lock[o])) parse(t).slots.forEach(i => out.push({ o, i })); }); return out; }
    function textsNow() { const t = G.b.texts.slice(); if (G.err) t[G.err.o] = swap(t[G.err.o], G.err.i, G.err.w); return t; }
    function place(o, i, w) {
      G.err = { o, i, w }; G.sel = G.pick = null; G.fresh = true;
      F.play('put'); F.buzz(8); save(); paint();
      if (G.mode === 'book' && G.n === 1) { F.coach.done(); F.coach('Now publish it', 'c'); }
      F.say('For ' + surface(G.b.texts[o], i) + ' read ' + w);
    }
    function slotTap(o, i) {
      if (G.phase !== 'edit') return;
      if (G.err && G.err.o === o && G.err.i === i) { G.err = null; G.sel = { o, i }; F.play('slide'); save(); paint(); return; }
      if (G.pick && fits(o, i, G.pick)) { place(o, i, G.pick); return; }
      G.sel = G.sel && G.sel.o === o && G.sel.i === i ? null : { o, i }; G.pick = null;
      F.play('tap'); paint();
      if (G.mode === 'book' && G.n === 1 && G.sel) { F.coach.done(); F.coach('Now tap the word that should be there', 'b'); }
    }
    function chip(w) {
      if (G.phase !== 'edit') return;
      if (G.sel && fits(G.sel.o, G.sel.i, w)) { place(G.sel.o, G.sel.i, w); return; }
      G.pick = G.pick === w ? null : w; G.sel = null; F.play('pick'); paint();
    }

    // ---- the page: masthead, dispatch, ordinances; the drawer
    function paint(first) {
      if (!G) return;
      const c = G.c, b = G.b, hst = G.mode === 'book' ? hist(D.state) : {};
      const when = G.mode === 'book' ? dateOf(G.n) : G.mode === 'daily' ? new Date(today + 'T12:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) : 'From the archive';
      const label = G.mode === 'book' ? 'Case ' + G.n : G.mode === 'daily' ? 'Daily' : 'Archive';
      let h = `<div class="er-mast"><b>${esc(label)}</b><span class="er-title">${esc(c.title || '')}</span><span class="er-when">${esc(when)}</span></div>`;
      if (c.intro) h += `<div class="er-dispatch${P.shut ? ' shut' : ''}${G.full ? ' full' : ''}"><span>${prose(c.intro)}</span><button type="button" data-shut aria-label="${P.shut ? 'Show' : 'Hide'} the dispatch">${K.icon(P.shut ? 'down' : 'up')}</button></div>`;
      const lit = G.lit || {}, tN = textsNow();
      b.texts.forEach((toks, o) => {
        const id = G.mode === 'book' ? c.ords[o] : null, no = id ? BOOK.ords[id].no : (c.nos || [])[o] || o + 1;
        const old = id ? oldWords(id, G.n, hst) : {};
        const sealed = b.lock && b.lock[o], slots = sealed ? [] : parse(toks).slots, mine = G.err && G.err.o === o ? G.err : null, show = mine ? tN[o] : toks;
        let p = '';
        show.forEach((t, i) => {
          const sp = /^[.,;:]$/.test(t.s) ? '' : (i ? ' ' : '');
          const s = surface(show, i), isSlot = slots.indexOf(i) >= 0, L2 = lit[o + ':' + i] ? ' lit' : '';
          if (mine && mine.i === i) { p += sp + `<button type="button" class="er-w er-fix${G.fresh ? ' fresh' : ''}${L2}" data-o="${o}" data-i="${i}" aria-label="${esc(surface(toks, i))} replaced by ${esc(s)}"><s>${esc(surface(toks, i))}</s><ins>${esc(s)}</ins></button>`; return; }
          if (!isSlot) { p += sp + esc(s); return; }
          const on = G.sel && G.sel.o === o && G.sel.i === i, fit = G.pick && fits(o, i, G.pick);
          const inner = old[i] ? `<span class="er-fix old"><s>${esc(old[i])}</s><ins>${esc(s)}</ins></span>` : esc(s);
          p += sp + `<button type="button" class="er-w${on ? ' on' : ''}${fit ? ' fits' : ''}${L2}" data-o="${o}" data-i="${i}"${on ? ' aria-pressed="true"' : ''}>${inner}</button>`;
        });
        const amended = Object.keys(old).length;
        h += `<div class="er-ord${sealed ? ' sealed' : ''}" data-o="${o}"><span class="er-no">Ordinance No. ${esc(no)}${amended ? ' <em>· as amended</em>' : ''}${sealed ? ' <em>· sealed</em>' : ''}</span><p class="er-text">${p}</p>${sealed ? '<i class="er-seal" aria-hidden="true"></i>' : ''}</div>`;
      });
      const order = b.who.map((w, i) => i).sort((x, y) => b.who[x].e.time - b.who[y].e.time);
      h += '<div class="er-today">' + order.map(i => { const w = b.who[i], st = b.star.find(x => x[0] === i), gl = w.goal || (st && st[1]); return gl ? `<button type="button" class="er-wh ${gl}" data-who="${i}"><i>${GLYPH[gl]}</i>${esc(shortOf(w.id))}${st ? ' <b class="er-st">★</b>' : ''}</button>` : ''; }).join('') + '</div>';
      paper.innerHTML = h; G.fresh = false;
      // the drawer
      const used = G.err ? G.err.w : null;
      drawerEl.innerHTML = b.drawer.map((w, k) => {
        const off = G.phase !== 'edit' || (G.sel && !fits(G.sel.o, G.sel.i, w));
        return `<button type="button" class="er-chip${G.pick === w ? ' on' : ''}${used === w ? ' used' : ''}" data-w="${esc(w)}"${off ? ' disabled' : ''} aria-label="${esc(w)}, a ${esc(POS_NAME[LEX[w].pos])}">${esc(LEX[w].f[LEX[w].pos === 'NOUN' && G.b.texts.some(t => t.some(x => x.pos === 'NOUN' && x.form === 1)) ? 0 : 0])}<small>${esc(POS_NAME[LEX[w].pos])}</small></button>`;
      }).join('');
      const pub = F.q('[data-act="publish"]');
      pub.querySelector('span').textContent = G.phase === 'play' ? 'Skip' : 'Publish';
      pub.disabled = G.phase === 'edit' && !G.err;
      F.q('[data-act="clear"]').disabled = G.phase !== 'edit' || !G.err;
      F.q('[data-act="docket"]').disabled = false;
      if (first) paper.scrollTop = 0;
      side();
      drawStreet();
    }
    // the words earlier errata replaced: { token: the word as it was }
    function oldWords(id, n, hst) {
      const out = {}; let t = tokens(BOOK.ords[id].text);
      Object.keys(hst).map(Number).filter(m => m < n).sort((a, b) => a - b).forEach(m => { const h = hst[m]; if (h[0] === id && t[h[1]] && t[h[1]].pos && LEX[h[2]] && LEX[h[2]].pos === t[h[1]].pos) { if (out[h[1]] == null) out[h[1]] = surface(t, h[1]); t = swap(t, h[1], h[2]); } });
      Object.keys(out).forEach(i => { if (out[i] === surface(t, +i)) delete out[i]; });
      return out;
    }
    function focusSlot() { const b = G.sel && paper.querySelector(`.er-w[data-o="${G.sel.o}"][data-i="${G.sel.i}"]`); if (b) { b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' }); } }

    F.on(paper, 'click', e => {
      if (e.target.closest('[data-shut]')) { P.set('shut', P.shut ? 0 : 1); paint(); layout(); return; }
      if (e.target.closest('.er-dispatch span') && F.root.classList.contains('er-short') && !P.shut) { G.full = !G.full; paint(); layout(); return; }
      const w = e.target.closest('.er-w'); if (w) { slotTap(+w.dataset.o, +w.dataset.i); return; }
      const wh = e.target.closest('[data-who]'); if (wh) docket(+wh.dataset.who);
    });
    // a word of the drawer: tap it, or drag it onto its place (it rides above the finger)
    let drag = null;
    F.on(drawerEl, 'pointerdown', e => {
      const b = e.target.closest('.er-chip'); if (!b || b.disabled || G.phase !== 'edit') return;
      drag = { b, w: b.dataset.w, x: e.clientX, y: e.clientY, id: e.pointerId, ghost: null, moved: false };
      try { b.setPointerCapture(e.pointerId); } catch (x) {}
    });
    F.on(drawerEl, 'pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 8) return;
      if (!drag.moved) { drag.moved = true; drag.ghost = drag.b.cloneNode(true); drag.ghost.classList.add('ghost'); F.root.append(drag.ghost); G.pick = drag.w; G.sel = null; paint(); }
      const lift = e.pointerType === 'mouse' ? 14 : 52, r = drag.ghost.getBoundingClientRect();
      drag.ghost.style.left = e.clientX - r.width / 2 + 'px'; drag.ghost.style.top = e.clientY - lift - r.height / 2 + 'px';
      drag.at = [e.clientX, e.clientY - lift];
      const t = hitSlot(drag.at); paper.querySelectorAll('.er-w.on').forEach(x => x.classList.remove('on')); if (t && fits(+t.dataset.o, +t.dataset.i, drag.w)) t.classList.add('on');
    });
    const endDrag = e => {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      const d = drag; drag = null;
      if (d.ghost) d.ghost.remove();
      if (!d.moved) { chip(d.w); return; }
      const t = d.at && hitSlot(d.at);
      if (t && fits(+t.dataset.o, +t.dataset.i, d.w)) place(+t.dataset.o, +t.dataset.i, d.w); else { G.pick = null; paint(); }
    };
    F.on(drawerEl, 'pointerup', endDrag); F.on(drawerEl, 'pointercancel', () => { if (drag && drag.ghost) drag.ghost.remove(); drag = null; G.pick = null; paint(); });
    F.on(drawerEl, 'click', e => { if (e.detail === 0) { const b = e.target.closest('.er-chip'); if (b && !b.disabled) chip(b.dataset.w); } });   // the keyboard
    function hitSlot(p) { const el = document.elementFromPoint(p[0], p[1]); return el && el.closest ? el.closest('.er-w') : null; }

    // ---- the bar
    const acts = {
      docket: () => docket(),
      clear() { if (!G.err || G.phase !== 'edit') return; const was = G.err; G.err = null; F.play('slide'); save(); paint(); F.snack('Erratum withdrawn', 'Undo', () => { G.err = was; save(); paint(); }); },
      publish() {
        if (G.phase === 'play') { skip(); return; }
        if (!G.err) { F.flash('Change one word first', 1400, 0.3); F.play('bad'); return; }
        F.coach.done(); publish();
      }
    };
    F.acts(acts);

    // =========================================================================
    // Publishing: the town wakes up and reads it
    // =========================================================================
    function publish() {
      const t2 = textsNow(), b = G.b, r = day(t2, b.at, b.who, b.star);
      G.phase = 'play'; G.res = r; G.sel = G.pick = null; save();
      F.play('thud'); paint();
      playScene(r);
    }
    function finish() {
      const r = G.res, b = G.b, seenNew = [];
      r.who.forEach(w => w.ev.forEach(x => { if (x.k === 'trick' && !D.state.seen[x.id]) { D.state.seen[x.id] = 1; seenNew.push(x.id); } }));
      G.phase = 'edit'; G.lit = {};
      let star = r.star && !!b.star.length;
      if (G.mode === 'book') {
        const fails = Object.assign({}, P.fails);
        if (r.win) {
          if (hard() && fails[G.n]) star = false;
          const id = G.c.ords[G.err.o], was = D.state.res[G.n];
          D.state.res[G.n] = { w: [id, G.err.i, G.err.w], s: star || (was && was.s && was.w[0] === id && was.w[1] === G.err.i && was.w[2] === G.err.w) ? 1 : 0 };
          if (was && was.s && !D.state.res[G.n].s && !star) D.state.res[G.n].s = 0;
          D.state.at = Math.max(D.state.at, Math.min(CASES.length, G.n + 1));
          if (G.n === CASES.length) { const end = G.c.endings && G.c.endings[G.err.o]; if (end) D.state.ends[end] = 1; }
          delete fails[G.n];
        } else fails[G.n] = 1;
        P.set('fails', fails);
      } else if (G.mode === 'daily' && r.win) { D.state.d[G.day] = Math.max(D.state.d[G.day] || 0, star ? 2 : 1); K.daily(ID, star ? 'solved ★' : 'solved', { day: G.day }); }
      else if (G.mode === 'arc' && r.win) { D.state.as[G.arc] = Math.max(D.state.as[G.arc] || 0, star ? 2 : 1); D.state.arc = Math.max(D.state.arc, G.arc + 1); }
      D.save();
      if (r.win) P.set('draft', null);
      paint();
      gazette({ win: r.win, star, r, fresh: true, seenNew });
    }

    // =========================================================================
    // The gazette's front page
    // =========================================================================
    function erratumLine(o, i, w) {
      const t = G.b.texts[o], no = G.mode === 'book' ? BOOK.ords[G.c.ords[o]].no : (G.c.nos || [])[o] || o + 1;
      return `<b>Erratum.</b> In Ordinance No. ${esc(no)}, for <i>${esc(surface(t, i))}</i> read <i>${esc(surface(swap(t, i, w), i))}</i>.`;
    }
    function gazette(o) {
      const c = G.c, b = G.b, r = o.r;
      let head, sub = '', body;
      if (o.win) { head = c.head || 'ORDER KEPT'; body = paras(c.news) + (b.star.length ? (o.star ? paras(c.starLine) : paras(c.missLine)) : ''); }
      else { const f = failure(r); head = f.head; sub = f.sub; body = f.body; }
      const tally = b.who.map((w, i) => { const out = r.who[i].out, nm = nameOf(w.id); return `<span>${out === 'stop' ? '✕' : out === 'trick' ? '↷' : '✓'} <b>${esc(nm)}</b> ${out === 'stop' ? 'stopped' : out === 'trick' ? 'got around it' : 'passed'}</span>`; }).join('');
      const no = G.mode === 'book' ? 14200 + G.n : G.mode === 'daily' ? 'Daily' : 'Archive';
      const html = `<div class="er-gaz${o.win ? '' : ' bad'}">
        <div class="er-gmast"><div class="er-gname">The Draybridge Notice</div><div class="er-gline"><span>No. ${esc(no)}</span><span>${esc(G.mode === 'book' ? dateOf(G.n) : c.title || '')}</span><span>One penny</span></div></div>
        ${o.win && o.star ? '<svg class="er-gseal" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="none" stroke="#b8392a" stroke-width="2.5"/><circle cx="32" cy="32" r="24" fill="none" stroke="#b8392a" stroke-width="1"/><path d="M32 14l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="#b8392a"/></svg>' : ''}
        <div class="er-ghead">${esc(head)}</div>${sub ? `<div class="er-gsub">${prose(sub)}</div>` : ''}
        <canvas width="600" height="190" aria-hidden="true"></canvas>
        <div class="er-gbody">${body}</div>
        <div class="er-gerr">${G.err ? erratumLine(G.err.o, G.err.i, G.err.w) : ''}</div>
        <div class="er-gtally">${tally}</div></div>`;
      const last = G.mode === 'book' && G.n === CASES.length, next = G.mode === 'book' ? G.n + 1 : G.mode === 'arc' ? G.arc + 1 : 0;
      const buttons = o.win ? [{ label: 'Again', icon: 'restart', run: () => { again(); } }].concat(last ? [{ label: 'Epilogue', go: true, icon: 'book', run: () => { F.later(() => ending(G.c.endings && G.c.endings[G.err.o]), 60); } }] : next ? [{ label: G.mode === 'arc' ? 'Next file' : 'Next case', go: true, icon: 'next', run: () => { F.later(() => (G.mode === 'arc' ? startArc(next) : startCase(next)), 30); } }] : [{ label: 'Done', go: true }])
        : [{ label: 'Try again', go: true, icon: 'restart', run: () => { again(); } }];
      const s = F.sheet({ title: o.win ? (o.star ? 'Front page ★' : 'Front page') : 'Front page', cls: 'er-sheet', html, buttons, closed: () => { if (o.win && G.phase === 'edit') again(); } });
      vignette(s.q('canvas'), r, o.win);
      if (o.fresh) { if (o.win) { F.play(o.star ? 'combo' : 'win'); if (o.star) F.confetti(); } else F.play('lose'); }
      if (o.seenNew && o.seenNew.length) F.later(() => F.flash('New trick in the journal', 1600, 0.2), 900);
    }
    function again() { stopScene(); G.phase = 'edit'; G.res = null; paint(); }
    const nameOf = id => (BOOK.cast[id] || {}).name || id;
    const shortOf = id => (BOOK.cast[id] || {}).short || nameOf(id).replace(/^the /i, '');
    // what the paper says when it went wrong: the worst first
    function failure(r) {
      const b = G.b, order = { no: 0, go: 1, calm: 2 };
      const misses = r.miss.map(i => ({ i, w: b.who[i], out: r.who[i] })).sort((x, y) => order[x.w.goal] - order[y.w.goal]);
      const one = m => {
        const nm = shortOf(m.w.id), tr = m.out.ev.filter(x => x.k === 'trick').map(x => (b.who[m.i].tricks.find(t => t.id === x.id) || {}).say).filter(Boolean);
        if (m.w.goal === 'no') return { head: nm.toUpperCase() + ' GETS ACROSS', line: tr.length ? `${cap1(nm)} was stopped, and then: “${tr[0]}” ${pick(WARDEN_SIGH)}` : `${cap1(nm)} walked straight across. ${pick(NOTHING_SAID)}` };
        if (m.w.goal === 'go') return { head: nm.toUpperCase() + ' TURNED BACK', line: `${cap1(nm)} was turned back at the ${b.at[m.out.ev.filter(x => x.k === 'read').pop().at].place}. ${pick(TURNED)}` };
        return { head: nm.toUpperCase() + ' DETAINED', line: `${cap1(nm)} was stopped on the way, ${m.out.out === 'trick' ? 'and had to ' + lower1(tr[0] || 'find a way around it.') : 'and went home.'} ${pick(BOTHERED)}` };
      };
      const all = misses.map(one), f = all[0];
      const seed = K.hash(key() + JSON.stringify(G.err || {}));
      function pick(list) { return list[(seed + list.length) % list.length]; }
      return { head: f.head, sub: misses.length > 1 ? 'and ' + K.plural(misses.length - 1, 'other upset') : '', body: '<p>' + all.map(x => prose(x.line)).join('</p><p>') + '</p><p>' + prose('The Clerk of Errata may try again tomorrow, which in Draybridge is the same day.') + '</p>' };
    }
    const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1), lower1 = s => s.charAt(0).toLowerCase() + s.slice(1);
    const WARDEN_SIGH = ['“It says what it says,” said the warden.', '“I read it twice,” said the warden. “It was worse the second time.”', 'The council has asked for a report. The report will be late.', 'Mr. Quist was seen to bow to the ordinance.'];
    const NOTHING_SAID = ['The ordinance said nothing against it.', '“Nothing in here about that,” said the warden, turning the page over.', 'Nobody had written a word to stop it.'];
    const TURNED = ['The town waited for it until dark.', 'The warden apologized twice and did not budge.', 'The Mayor has been asked to comment and has declined to stop sighing.'];
    const BOTHERED = ['A letter to the editor is expected.', 'Feelings were hurt in the matter.', 'The Notice regrets the inconvenience, and the ordinance does not.'];

    // a small engraving for the front page: the one the story is about
    function vignette(cv, r, win) {
      if (!cv) return;
      const g = cv.getContext('2d'), W = 600, H = 190, b = G.b;
      g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
      let i = win ? b.who.findIndex(w => w.goal === 'no') : r.miss[0];
      if (i < 0 || i == null) i = 0;
      const s0 = Math.min(H / 150, W / 270), gy = H - 20 * s0, sc = s0 * 1.5;
      sceneryAt(g, W, H, s0, b.at.slice(0, 1), K.clamp(nightOf(r.who[i].e.time), 0, 1), true);
      const tg = r.who[i], look = (BOOK.cast[tg.id] || {}).look || { kind: 'person' };
      Art.setNight(nightOf(tg.e.time));
      const out = tg.out, x = out === 'stop' ? W * 0.17 : W * 0.66;
      Art.draw(g, look, tg.e, x, gy, sc, out === 'stop' ? -1 : 1, 0.4, false);
      stamp(g, out === 'stop' ? 'STOPPED' : out === 'trick' ? 'GOT AROUND IT' : 'PASSED', W * 0.5, 34, 1.3, out === 'stop' ? 0.12 : -0.1);
    }

    // =========================================================================
    // The street
    // =========================================================================
    let sceneCache = null;
    const nightOf = h => (h < 5.5 ? 1 : h < 7 ? (7 - h) / 1.5 : h < 18.5 ? 0 : h < 20 ? (h - 18.5) / 1.5 : 1);
    // where things stand: checkpoints and their places, in pixels
    function geo(W, H, n, idle) {
      if (idle) { const s = Math.min(H / 128, W / 230); return { s, gy: H - 18 * s, posts: [{ x: W * 0.84, a: W * 0.885, b: W * 1.4 }] }; }
      const s = Math.min(H / 132, W / 250), gy = H - 20 * s;
      const posts = n === 1 ? [{ x: W * 0.3, a: W * 0.34, b: W * 0.84 }] : [{ x: W * 0.2, a: W * 0.235, b: W * 0.54 }, { x: W * 0.66, a: W * 0.69, b: W * 0.9 }];
      return { s, gy, posts };
    }
    function sceneryAt(g, W, H, s, at, night, mini, idle) {
      const { gy, posts } = geo(W, H, at.length, idle), u = s;
      Art.setS(u);
      g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
      // the sky: engraved lines, closer at night
      const gap = (night > 0.5 ? 3 : 5.5) * u;
      g.save(); g.globalAlpha = 0.14 + night * 0.4; g.strokeStyle = INK; g.lineWidth = Math.max(0.6, 0.55 * u);
      g.beginPath(); for (let y = 2; y < gy - 30 * u; y += gap) { const wob = Math.sin(y * 0.3) * 6; g.moveTo(0, y); g.lineTo(W, y + wob * 0.05); } g.stroke(); g.restore();
      if (night > 0.5) { g.fillStyle = PAPER; g.beginPath(); g.arc(W * 0.86, 22 * u, 9 * u, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke(); g.fillStyle = PAPER; [[0.12, 14], [0.44, 9], [0.62, 20], [0.74, 8], [0.25, 26]].forEach(p => { g.beginPath(); g.arc(W * p[0], p[1] * u, 1.3 * u, 0, 7); g.fill(); }); }
      else { g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.arc(W * 0.86, 22 * u, 8 * u, 0, 7); g.stroke(); g.beginPath(); for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; g.moveTo(W * 0.86 + Math.cos(a) * 11 * u, 22 * u + Math.sin(a) * 11 * u); g.lineTo(W * 0.86 + Math.cos(a) * 15 * u, 22 * u + Math.sin(a) * 15 * u); } g.stroke(); }
      // far hills
      g.save(); g.beginPath(); g.moveTo(0, gy - 34 * u); for (let x = 0; x <= W; x += 8) g.lineTo(x, gy - 34 * u - Math.sin(x / W * 5 + 1) * 9 * u - Math.sin(x / W * 13) * 3 * u); g.lineTo(W, gy); g.lineTo(0, gy); g.closePath(); g.fillStyle = PAPER; g.fill(); g.clip();
      g.strokeStyle = INK; g.globalAlpha = 0.35; g.lineWidth = 0.6; g.beginPath(); for (let y = gy - 50 * u; y < gy; y += 2.6 * u) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke(); g.restore();
      g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.moveTo(0, gy - 34 * u); for (let x = 0; x <= W; x += 8) g.lineTo(x, gy - 34 * u - Math.sin(x / W * 5 + 1) * 9 * u - Math.sin(x / W * 13) * 3 * u); g.stroke();
      // the town beyond, on the right
      town(g, W, gy, u, night, posts[posts.length - 1].b);
      // a tree and a signpost on the near bank
      if (!idle) { tree(g, 14 * u, gy, u); signpost(g, posts[0].x - 30 * u, gy, u); }
      // the ground
      g.fillStyle = PAPER; g.fillRect(0, gy, W, H - gy);
      g.strokeStyle = INK; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, gy); g.lineTo(W, gy); g.stroke();
      g.save(); g.globalAlpha = 0.5; g.lineWidth = 0.6; g.beginPath(); for (let y = gy + 4 * u, k = 0; y < H; y += 3 * u, k++) for (let x = (k % 3) * 9 * u; x < W; x += 26 * u) { g.moveTo(x, y); g.lineTo(x + 12 * u, y); } g.stroke(); g.restore();
      at.forEach((a, k) => place2(g, a.place, posts[k], gy, u, H, night));
      at.forEach((a, k) => booth(g, posts[k].x, gy, u, a.warden, night));
      if (!mini) { g.save(); g.globalAlpha = 0.25; g.strokeStyle = INK; g.strokeRect(0.5, 0.5, W - 1, H - 1); g.restore(); }
    }
    function town(g, W, gy, u, night, from) {
      const x0 = Math.max(from - 8 * u, W - 120 * u);
      const houses = [[0, 30, 22], [24, 40, 18], [44, 26, 26], [72, 46, 20], [94, 34, 24]];
      houses.forEach(([dx, hh, ww], k) => {
        const x = x0 + dx * u, y = gy, w = ww * u, h = hh * u;
        if (x > W) return;
        Art.setS(1);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.lineTo(x + w / 2, y - h - 10 * u); g.lineTo(x + w, y - h); g.lineTo(x + w, y); g.closePath(); g.fillStyle = PAPER; g.fill();
        g.save(); g.clip(); g.strokeStyle = INK; g.globalAlpha = 0.45; g.lineWidth = 0.6; g.beginPath(); for (let q = x - h; q < x + w; q += 3 * u) { g.moveTo(q, y - h - 10 * u); g.lineTo(q + h + 10 * u, y); } g.stroke(); g.restore();
        g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.lineTo(x + w / 2, y - h - 10 * u); g.lineTo(x + w, y - h); g.lineTo(x + w, y); g.stroke();
        for (let wy = y - h + 6 * u; wy < y - 8 * u; wy += 11 * u) { const lit = night > 0.5 && (k + Math.round(wy)) % 3 !== 0; g.fillStyle = lit ? '#fff3c9' : PAPER; g.fillRect(x + w * 0.3, wy, w * 0.4, 5 * u); g.strokeRect(x + w * 0.3, wy, w * 0.4, 5 * u); }
        if (k === 3) { g.beginPath(); g.moveTo(x + w * 0.35, y - h - 6 * u); g.lineTo(x + w / 2, y - h - 34 * u); g.lineTo(x + w * 0.65, y - h - 6 * u); g.fillStyle = PAPER; g.fill(); g.stroke(); g.beginPath(); g.moveTo(x + w / 2, y - h - 34 * u); g.lineTo(x + w / 2, y - h - 40 * u); g.moveTo(x + w / 2 - 2.5 * u, y - h - 37.5 * u); g.lineTo(x + w / 2 + 2.5 * u, y - h - 37.5 * u); g.stroke(); }
      });
    }
    function tree(g, x, gy, u) {
      Art.setS(u); g.save(); g.translate(x, gy); g.scale(u, u);
      Art.shape(g, Art.poly([-2, 0, -1.5, -24, 1.5, -24, 2, 0]), { h: [90, 1.4], box: [-2, -24, 2, 0] });
      Art.shape(g, g2 => { for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; g2.moveTo(Math.cos(a) * 10 + 7, -34 + Math.sin(a) * 9); g2.arc(Math.cos(a) * 10, -34 + Math.sin(a) * 9, 7, 0, 7); } }, { h: [-50, 1.5], box: [-18, -50, 18, -18] });
      g.restore();
    }
    function signpost(g, x, gy, u) {
      Art.setS(u); g.save(); g.translate(x, gy); g.scale(u, u);
      Art.shape(g, Art.rect(-1, -30, 2, 30), { fill: PAPER2 });
      Art.shape(g, Art.poly([-11, -30, 9, -30, 13, -26.5, 9, -23, -11, -23]), {});
      Art.txt(g, 'COBBE 3', -1, -26.4, 4.2);
      g.restore();
    }
    function place2(g, kind, p, gy, u, H, night) {
      Art.setS(u);
      if (kind === 'bridge') {
        // the river under it, then the stone bridge: a parapet and three arches
        g.fillStyle = PAPER; g.fillRect(p.a, gy + 1, p.b - p.a, H - gy);
        g.save(); g.strokeStyle = INK; g.lineWidth = 0.7; g.globalAlpha = 0.55; g.beginPath();
        for (let y = gy + 10 * u, k = 0; y < H; y += 2.6 * u, k++) for (let x = p.a + (k % 2) * 7 * u; x < p.b; x += 15 * u) { g.moveTo(x, y); g.quadraticCurveTo(x + 3 * u, y - 1 * u, x + 7 * u, y); }
        g.stroke(); g.restore();
        const n = 3, w = (p.b - p.a) / n;
        g.beginPath(); g.moveTo(p.a, gy); g.lineTo(p.b, gy); g.lineTo(p.b, gy + 6 * u);
        for (let k = n - 1; k >= 0; k--) { const x0 = p.a + k * w, x1 = x0 + w; g.lineTo(x1 - w * 0.12, gy + 6 * u); g.lineTo(x1 - w * 0.12, H); g.lineTo(x1 - w * 0.12, gy + 14 * u); g.quadraticCurveTo((x0 + x1) / 2, gy + 2 * u, x0 + w * 0.12, gy + 14 * u); g.lineTo(x0 + w * 0.12, H); g.lineTo(x0 + w * 0.12, gy + 6 * u); }
        g.lineTo(p.a, gy + 6 * u); g.closePath();
        g.fillStyle = PAPER2; g.fill(); g.save(); g.clip(); g.strokeStyle = INK; g.lineWidth = 0.6; g.globalAlpha = 0.6; g.beginPath(); for (let y = gy + 2 * u; y < H; y += 4 * u) { g.moveTo(p.a, y); g.lineTo(p.b, y); } for (let y = gy + 2 * u, k = 0; y < H; y += 4 * u, k++) for (let x = p.a + (k % 2) * 4 * u; x < p.b; x += 8 * u) { g.moveTo(x, y); g.lineTo(x, y + 4 * u); } g.stroke(); g.restore();
        g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke();
        // parapet: a low wall with copings, behind the walkers
        g.save(); g.globalAlpha = 0.9; g.fillStyle = PAPER2; g.fillRect(p.a, gy - 9 * u, p.b - p.a, 9 * u); g.strokeStyle = INK; g.lineWidth = 1; g.strokeRect(p.a, gy - 9 * u, p.b - p.a, 9 * u);
        g.lineWidth = 0.6; g.beginPath(); for (let x = p.a; x < p.b; x += 9 * u) { g.moveTo(x, gy - 9 * u); g.lineTo(x, gy); } g.moveTo(p.a, gy - 4.5 * u); g.lineTo(p.b, gy - 4.5 * u); g.stroke(); g.restore();
      } else if (kind === 'market') {
        for (let k = 0; k < 3; k++) { const x = p.a + 20 * u + k * 34 * u; if (x + 24 * u > p.b) break; g.save(); g.translate(x, gy); g.scale(u, u); Art.shape(g, Art.rect(0, -26, 2, 26), { fill: PAPER2 }); Art.shape(g, Art.rect(24, -26, 2, 26), { fill: PAPER2 }); Art.shape(g, Art.rect(-2, -12, 30, 3), { h: [0, 1.4], box: [-2, -12, 28, -9] }); Art.shape(g, g2 => { g2.moveTo(-4, -26); for (let q = 0; q <= 6; q++) g2.lineTo(-4 + q * 5.6, -26 - (q % 2 ? 0 : 0)); g2.lineTo(30, -34); g2.lineTo(-4, -34); g2.closePath(); }, { fill: PAPER }); for (let q = 0; q < 6; q += 2) Art.shape(g, Art.rect(-4 + q * 5.6, -34, 5.6, 8), { fill: PAPER, h: [90, 1.2], box: [-4 + q * 5.6, -34, 1.6 + q * 5.6, -26], line: false }); g.restore(); }
        arch(g, p.a + 6 * u, gy, u, 'MARKET');
      } else if (kind === 'gate' || kind === 'green' || kind === 'square' || kind === 'lane') {
        arch(g, p.a + 6 * u, gy, u, kind.toUpperCase());
        if (kind === 'green') { g.save(); g.translate(p.a + 60 * u, gy); g.scale(u, u); Art.shape(g, Art.rect(-1.2, -70, 2.4, 70), { fill: PAPER2 }); [-1, 1].forEach(s2 => Art.stroke(g, Art.seg([0, -68, s2 * 26, 0]), 0.7)); for (let q = 0; q < 6; q++) Art.shape(g, Art.poly([q * 4 - 12, -40 + Math.abs(q - 2.5) * 3, q * 4 - 10, -36 + Math.abs(q - 2.5) * 3, q * 4 - 8, -40 + Math.abs(q - 2.5) * 3]), { fill: q % 2 ? INK : PAPER }); g.restore(); }
      }
    }
    function arch(g, x, gy, u, word) {
      g.save(); g.translate(x, gy); g.scale(u, u); Art.setS(u);
      Art.shape(g, Art.rect(-4, -56, 8, 56), { h: [90, 1.3], box: [-4, -56, 4, 0] });
      Art.shape(g, Art.rect(36, -56, 8, 56), { h: [90, 1.3], box: [36, -56, 44, 0] });
      Art.shape(g, g2 => { g2.moveTo(-6, -56); g2.lineTo(46, -56); g2.lineTo(46, -66); g2.lineTo(-6, -66); g2.closePath(); }, { fill: PAPER });
      Art.txt(g, word, 20, -61, 6);
      g.restore();
    }
    function booth(g, x, gy, u, who, night) {
      g.save(); g.translate(x, gy); g.scale(u, u); Art.setS(u);
      if (who === 'auto') {
        Art.shape(g, Art.rect(-11, -46, 22, 46), { fill: PAPER2, h: [0, 1.6], box: [-11, -46, 11, 0] });
        Art.shape(g, Art.ell(0, -34, 7, 7), { fill: PAPER }); Art.shape(g, Art.ell(0, -34, 3, 3), { fill: night > 0.5 ? '#fff3c9' : INK });
        Art.shape(g, Art.rect(-8, -20, 16, 5), { fill: PAPER }); Art.txt(g, 'AUTOMATIC', 0, -17.4, 2.8);
        Art.stroke(g, Art.seg([0, -46, 0, -54]), 1); Art.shape(g, Art.ell(0, -55, 2.2, 2.2), { fill: RED });
      } else {
        Art.shape(g, Art.rect(-11, -44, 22, 44), { fill: PAPER, h: [90, 2.2], box: [-11, -44, 11, 0] });
        Art.shape(g, Art.poly([-14, -44, 0, -56, 14, -44]), { fill: PAPER, h: [30, 1.6], box: [-14, -56, 14, -44] });
        Art.shape(g, Art.rect(-7, -38, 14, 14), { fill: night > 0.5 ? '#fff3c9' : PAPER });
        // the warden at the window
        Art.shape(g, Art.ell(0, -29, 3.6, 4), {});
        if (who === 'fane') Art.hat(g, 'bonnet', 0, -32); else if (who === 'sexton') Art.hat(g, 'wide', 0, -32.5); else { Art.hat(g, 'peaked', 0, -32.5); Art.stroke(g, Art.seg([0.6, -27.4, 3.6, -27.8]), 1.3); }
        Art.shape(g, Art.rect(-7, -25, 14, 3), { fill: PAPER2 });
        Art.txt(g, who === 'fane' ? 'CONSTABLE' : who === 'sexton' ? 'SEXTON' : 'WARDEN', 0, -14, 3.4);
      }
      g.restore();
    }
    function stamp(g, word, x, y, k, rot) {
      g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(k, k);
      g.font = '700 15px Georgia, serif'; const w = g.measureText(word).width + 14;
      g.strokeStyle = RED; g.lineWidth = 2; g.strokeRect(-w / 2, -11, w, 22); g.lineWidth = 0.8; g.strokeRect(-w / 2 + 3, -8, w - 6, 16);
      g.fillStyle = RED; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(word, 0, 1);
      g.restore();
    }
    function bubble(g, text, x, y, maxW, W) {
      g.save(); g.font = 'italic 600 13px Georgia, "Iowan Old Style", serif';
      const words = text.split(' '), lines = []; let cur = '';
      words.forEach(w => { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }); if (cur) lines.push(cur);
      const lh = 16, bw = Math.min(maxW, Math.max(...lines.map(l => g.measureText(l).width))) + 16, bh = lines.length * lh + 10;
      let bx = K.clamp(x - bw / 2, 6, W - bw - 6), by = Math.max(4, y - bh - 10);
      g.fillStyle = '#fbf4e2'; g.strokeStyle = INK; g.lineWidth = 1.1;
      g.beginPath(); g.rect(bx, by, bw, bh); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(K.clamp(x, bx + 8, bx + bw - 8) - 5, by + bh); g.lineTo(K.clamp(x, bx + 8, bx + bw - 8), by + bh + 8); g.lineTo(K.clamp(x, bx + 8, bx + bw - 8) + 5, by + bh); g.fill(); g.stroke();
      g.fillStyle = INK; g.textAlign = 'left'; g.textBaseline = 'top'; lines.forEach((l, k) => g.fillText(l, bx + 8, by + 6 + k * lh));
      g.restore();
    }
    function clock(g, x, y, r, h) {
      g.save(); g.fillStyle = '#fbf4e2'; g.strokeStyle = INK; g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke();
      g.lineWidth = 0.8; g.beginPath(); for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; g.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78); g.lineTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92); } g.stroke();
      const hh = (h % 12) / 12 * Math.PI * 2 - Math.PI / 2, mm = (h % 1) * Math.PI * 2 - Math.PI / 2;
      g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(hh) * r * 0.5, y + Math.sin(hh) * r * 0.5); g.stroke();
      g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(mm) * r * 0.78, y + Math.sin(mm) * r * 0.78); g.stroke();
      g.font = '600 11px Georgia, serif'; g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText(fmtTime(h), x, y + r + 3);
      g.restore();
    }
    function goalMark(g, goal, x, y, starred) {
      g.save(); g.translate(x, y);
      g.fillStyle = '#fbf4e2'; g.strokeStyle = goal === 'no' ? RED : INK; g.lineWidth = 1.2;
      g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill(); g.stroke();
      g.lineWidth = 1.8; g.beginPath();
      if (goal === 'go') { g.moveTo(-5, 0); g.lineTo(5, 0); g.moveTo(1.5, -3.5); g.lineTo(5, 0); g.lineTo(1.5, 3.5); }
      else if (goal === 'no') { g.moveTo(-5, -5); g.lineTo(5, 5); g.moveTo(5, -5); g.lineTo(-5, 5); }
      else if (goal === 'calm') { g.lineWidth = 1.3; g.moveTo(-4.5, 1); g.quadraticCurveTo(0, 6, 4.5, 1); g.moveTo(-2.6, -2.8); g.arc(-3, -2.8, 0.6, 0, 7); g.moveTo(3.4, -2.8); g.arc(3, -2.8, 0.6, 0, 7); }
      g.stroke();
      if (starred) { g.fillStyle = RED; g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? 2.4 : 5.4; g.lineTo(13 + Math.cos(a) * rr, -7 + Math.sin(a) * rr); } g.closePath(); g.fill(); }
      g.restore();
    }
    function verdictMark(g, out, x, y) {
      g.save(); g.translate(x, y); g.strokeStyle = out === 'stop' ? RED : INK; g.lineWidth = 2.2; g.lineCap = 'round'; g.beginPath();
      if (out === 'pass') { g.moveTo(-5, 0); g.lineTo(-1.5, 4); g.lineTo(5.5, -4.5); }
      else if (out === 'trick') { g.arc(0, 1, 5, Math.PI * 1.1, Math.PI * 2.1); g.moveTo(5, 1); g.lineTo(6.5, -3); g.moveTo(5, 1); g.lineTo(1.5, -1); }
      else { g.moveTo(-4.5, -4.5); g.lineTo(4.5, 4.5); g.moveTo(4.5, -4.5); g.lineTo(-4.5, 4.5); }
      g.stroke(); g.restore();
    }

    // ---- the line-up before publishing: everybody, in the order they will come
    let lineup = [];
    function drawStreet() {
      if (!G || !C.w) return;
      if (G.phase === 'play' && SC) { drawPlay(); return; }
      const W = C.w, H = C.h, g = C.clear(), b = G.b, { s, gy, posts } = geo(W, H, 1, true);
      const first = b.who.slice().map((w, i) => ({ w, i })).sort((x, y) => x.w.e.time - y.w.e.time);
      const tStart = first.length ? first[0].w.e.time : 9;
      sceneryAt(g, W, H, s, b.at.slice(0, 1), nightOf(tStart), false, true);
      const prev = relaxed() && G.err ? day(textsNow(), b.at, b.who, b.star) : null;
      // the queue at the first gate: the earliest nearest the booth; two rows when one is too long
      const R = posts[0].x - 20 * s - 8, ws = first.map(x => Art.widthOf(look(x.w.id), x.w.e) + 8);
      const fit = list => Math.min(1.45, R / (list.reduce((a, c) => a + c, 0) * s));
      let k = fit(ws), rows = 1;
      if (k < 0.5 && first.length > 3) { rows = 2; k = Math.min(fit(ws.filter((x, q) => q % 2 === 0)), fit(ws.filter((x, q) => q % 2 === 1))); }
      lineup = [];
      for (let row = rows - 1; row >= 0; row--) {
        const mine = first.filter((x, q) => q % rows === row), kk = k * (row ? 0.84 : 1);
        let x = posts[0].x - 20 * s - (row ? 10 * s : 0);
        const y = gy - (row ? 22 * s : 0);
        mine.forEach(it => {
          const w = ws[first.indexOf(it)] * s * kk, L = look(it.w.id), cx = x - w / 2;
          Art.setNight(nightOf(it.w.e.time));
          if (row) { g.save(); g.globalAlpha = 0.72; }
          Art.draw(g, L, it.w.e, cx, y, s * kk, 1, 0.3 + it.i, false);
          if (row) g.restore();
          const top = y + Art.topOf(L, it.w.e) * s * kk;
          const starred = b.star.some(st => st[0] === it.i), goal = starred && !it.w.goal ? b.star.find(st => st[0] === it.i)[1] : it.w.goal;
          if (goal) goalMark(g, goal, cx, Math.max(12, top - 14), starred);
          if (prev) verdictMark(g, prev.who[it.i].out, cx, Math.max(12, top - 14) + (goal ? 20 : 0));
          lineup.push({ i: it.i, x0: x - w, x1: x, y0: top - 24, y1: y });
          x -= w;
        });
      }
      C.el.setAttribute('aria-label', 'The street: ' + first.map(x => nameOf(x.w.id) + (x.w.goal ? ', ' + GOAL[x.w.goal].toLowerCase() : '')).join('; '));
    }
    const look = id => (BOOK.cast[id] || {}).look || { kind: 'person' };
    F.off(K.drag(C.el, {
      down: () => true,
      up(p) {
        if (p.moved || !G) return;
        if (G.phase === 'play') { skip(); return; }
        const hit = lineup.find(l => p.x >= l.x0 && p.x <= l.x1 && p.y >= l.y0 - 10 && p.y <= l.y1 + 10);
        if (hit) docket(hit.i);
      }
    }));

    // ---- playing it out: one resident at a time walks up, is read to, and goes on or back
    function playScene(r) {
      const b = G.b, sp = 1 / (P.speed || 1), segs = [];
      const order = b.who.map((w, i) => i).sort((x, y) => b.who[x].e.time - b.who[y].e.time);
      order.forEach(i => {
        const w = b.who[i], out = r.who[i], L = look(w.id), ev = out.ev;
        let e = w.e, at = 0;
        segs.push({ k: 'walk', i, L, e, from: -1, to: 0, d: 950 * sp });
        ev.forEach((x, q) => {
          if (x.k === 'read') {
            at = x.at; segs.push({ k: 'read', i, L, e, at, v: x.v, t: x.t, d: (x.v ? 900 : 1100) * sp });
            const n = ev[q + 1];
            if (x.v && n && n.k === 'read' && n.at > at) segs.push({ k: 'walk', i, L, e, from: at, to: n.at, d: 1000 * sp });
          } else if (x.k === 'trick') {
            const tr = w.tricks.find(t => t.id === x.id), e2 = apply(e, tr.fx);
            segs.push({ k: 'trick', i, L, e, e2, at, say: tr.say, id: tr.id, d: 2100 * sp }); e = e2;
          } else if (x.k === 'pass') segs.push({ k: 'walk', i, L, e, from: at, to: b.at.length, d: 1050 * sp, end: true });
          else if (x.k === 'turn') segs.push({ k: 'back', i, L, e, at, d: 950 * sp });
        });
      });
      SC = { segs, q: 0, t: 0 };
      if (K.still()) { skip(); return; }
      enter(segs[0]); L.start();
    }
    function stopScene() { SC = null; L.stop(); if (G) G.lit = {}; }
    function skip() { if (!SC) return; SC.segs.forEach(s => { if (s.k === 'trick') F.say(s.say); }); stopScene(); finish(); }
    function step(dt) {
      if (!SC) { L.stop(); return; }
      SC.t += dt * 1000;
      let s = SC.segs[SC.q];
      while (s && SC.t >= s.d) { SC.t -= s.d; leave(s); SC.q++; s = SC.segs[SC.q]; if (s) enter(s); }
      if (!s) { stopScene(); paint(); F.later(finish, 250); return; }
      drawPlay();
    }
    function enter(s) {
      if (s.k === 'read') { G.lit = {}; s.t.forEach(([o, i]) => { if (o >= 0) G.lit[o + ':' + i] = 1; }); paint(); F.play(s.v ? 'tick' : 'hit'); const el = paper.querySelector('.er-w.lit'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); F.say(nameOf(G.b.who[s.i].id) + (s.v ? ' may pass' : ' is stopped')); }
      if (s.k === 'trick') { F.play('flip'); F.say(s.say); }
      if (s.k === 'back') F.play('bad');
      if (s.k === 'walk' && s.end) F.play('move');
    }
    function leave(s) { if (s.k === 'read') { G.lit = {}; paint(); } }
    function postX(k, W, n) { const { posts } = geo(W, C.h, n); return k < 0 ? -60 : k >= posts.length ? W + 80 : posts[k].x; }
    function drawPlay() {
      const W = C.w, H = C.h, g = C.clear(), b = G.b, { s, gy } = geo(W, H, b.at.length), seg2 = SC.segs[SC.q];
      if (!seg2) return;
      const e = seg2.k === 'trick' && SC.t > seg2.d * 0.55 ? seg2.e2 : seg2.e, night = nightOf(e.time);
      sceneryAt(g, W, H, s, b.at, night);
      const L = seg2.L, wd = Art.widthOf(L, e) * s, k = SC.t / seg2.d, ease = x => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
      const wait = kk => (kk < 0 ? -wd : postX(kk, W, b.at.length) - 18 * s - wd * 0.5);
      let x, face = 1, walking = false;
      if (seg2.k === 'walk') { const a = seg2.from < 0 ? -wd * 0.7 : wait(seg2.from), z = seg2.to >= b.at.length ? W + wd * 0.8 : wait(seg2.to); x = a + (z - a) * ease(k); walking = true; }
      else if (seg2.k === 'back') { const a = wait(seg2.at), z = -wd * 0.9; x = a + (z - a) * ease(k); face = -1; walking = true; }
      else x = wait(seg2.at);
      if (seg2.k === 'trick' && seg2.id === 'backwards' && SC.t > seg2.d * 0.55) face = 1;
      Art.setNight(night); SC.x = x; SC.gy = gy; SC.wd = wd;
      const tt = performance.now() / 1000;
      Art.draw(g, L, e, x, gy, s, face, tt, walking && !K.still());
      const top = gy + Art.topOf(L, e) * s;
      // the clock over the warden: the hour this one comes
      const px = postX(Math.max(0, seg2.at || 0), W, b.at.length);
      clock(g, W * 0.64, 14 + 3 * s, 8 + 3 * s, e.time);
      if (seg2.k === 'read') stamp(g, seg2.v ? 'PASS' : 'STOP', px, Math.max(20, gy - 70 * s), Math.min(1.2, s * 0.8), seg2.v ? -0.08 : 0.1);
      if (seg2.k === 'trick') {
        bubble(g, seg2.say, x, top - 6, Math.min(240, W * 0.6), W);
        const pk = (SC.t / seg2.d - 0.42) / 0.26;
        if (pk > 0 && pk < 1 && !K.still()) puff(g, x, gy - 30 * s, s, pk);
        if (seg2.id === 'wheeloff' || seg2.id === 'twooff') { const rk = K.clamp((SC.t / seg2.d - 0.5) * 2, 0, 1); if (rk > 0) { Art.setS(s); g.save(); g.translate(x - wd * 0.3 - rk * W * 0.25, gy); g.scale(s, s); Art.wheel(g, 0, -8, 8, false, { rot: -rk * 12 }); g.restore(); } }
      }
      const nm = nameOf(b.who[seg2.i].id);
      g.save(); g.font = 'italic 600 13px Georgia, serif'; g.fillStyle = INK; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(nm, 8, 8); g.restore();
      const left = SC.segs.slice(SC.q).filter((x, q, a) => x.i !== seg2.i && a.findIndex(y => y.i === x.i) === q).length;
      if (left) { g.save(); g.font = '600 12px Georgia, serif'; g.fillStyle = FAINT; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(left + ' more waiting', 8, 26); g.restore(); }
    }
    function puff(g, x, y, s, k) {
      g.save(); g.globalAlpha = 1 - k; g.fillStyle = PAPER; g.strokeStyle = INK; g.lineWidth = 1;
      for (let q = 0; q < 7; q++) { const a = q / 7 * Math.PI * 2, r = (10 + k * 22) * s; g.beginPath(); g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.6, (6 + k * 6) * s, 0, 7); g.fill(); g.stroke(); }
      g.restore();
    }

    // ---- sizes
    function layout() {
      if (!G) return;
      const st = F.q('.er-scene');
      F.root.classList.toggle('er-short', F.root.clientHeight < (F.root.classList.contains('ck-wide') ? 480 : 640));
      if (F.root.classList.contains('ck-wide')) st.style.height = '';
      else { const rw = F.root.clientWidth, rh = F.root.clientHeight; st.style.height = Math.round(rh < 640 ? K.clamp(Math.min(rw * 0.5, rh * 0.32), 120, 200) : K.clamp(Math.min(rw * 0.62, rh * 0.42), 140, 340)) + 'px'; }
      const w = st.clientWidth, h = st.clientHeight;
      if (!w || !h) return;
      C.size(w, h); side(); drawStreet();
    }
    F.onTheme(() => drawStreet());

    // =========================================================================
    // Sheets: the docket, the journal, cases, settings, chapters, the ending
    // =========================================================================
    function facts(w) {
      const e = w.e, bits = [];
      const kinds = e.is.filter(x => x !== 'circus' || true).map(x => (LEX[x] ? x : x));
      bits.push(kinds.join(', '));
      Object.keys(e.n).filter(p => e.n[p] > 0).forEach(p => bits.push(e.n[p] + ' ' + (e.n[p] === 1 ? p : LEX[p] ? LEX[p].f[1] : p + 's')));
      Object.keys(e.f).filter(f => e.f[f]).forEach(f => bits.push(f));
      if (e.is.indexOf('animal') >= 0 && !e.f.tame) bits.push('not tame');
      if ((e.group || 1) > 1) bits.push('a group of ' + e.group);
      const m = e.m || {};
      if (m.height) bits.push(m.height + ' ft tall'); if (m.weight) bits.push(m.weight + (m.weight === 1 ? ' ton' : ' tons')); if (m.width) bits.push(m.width + ' ft wide'); if (m.length) bits.push(m.length + ' ft long');
      bits.push(e.carry.length ? 'carrying ' + e.carry.join(' and ') : 'carrying nothing');
      if (e.pull) bits.push('pulled by a ' + e.pull.is[0]);
      bits.push('from ' + (e.from === 'draybridge' ? 'Draybridge' : e.from === 'cobbe' ? 'Cobbe' : 'elsewhere'));
      bits.push((e.dir === 'out' ? 'leaving town' : 'coming into town') + ' at ' + fmtTime(e.time));
      return bits.join(' · ');
    }
    function card(w, i) {
      const b = G.b, starred = b.star.find(st => st[0] === i), seen = w.tricks.filter(t => D.state.seen[t.id]), unseen = w.tricks.length - seen.length;
      const goal = w.goal ? `<span class="er-cgoal ${w.goal}">${esc(GOAL[w.goal])}</span> ` : '';
      const st = starred ? `<span class="er-cgoal star">★ ${esc(GOAL[starred[1]].toLowerCase())}, for a star</span>` : '';
      const tr = w.tricks.length ? `<div class="er-ctricks">${seen.length ? '<b>Known to:</b> ' + seen.map(t => esc(t.say.replace(/\.$/, '').toLowerCase())).join('; ') + '.' : ''}${unseen ? ' ' + (seen.length ? 'And ' : '') + K.plural(unseen, 'trick') + ' not yet seen.' : ''}</div>` : '';
      return `<div class="er-card" data-i="${i}"><canvas width="152" height="128"></canvas><div class="er-cmain"><div class="er-cname">${esc(nameOf(w.id))}</div><div class="er-cwho">${esc((BOOK.cast[w.id] || {}).who || '')}</div>${goal}${st}<div class="er-cfacts">${esc(facts(w))}</div>${tr}</div></div>`;
    }
    function miniDraw(cv, w) {
      const g = cv.getContext('2d'), L = look(w.id), e = w.e, wd = Art.widthOf(L, e), tp = -Art.topOf(L, e) + 8;
      const s = Math.min(128 / tp, 144 / wd, 2.4);
      g.fillStyle = PAPER; g.fillRect(0, 0, 152, 128);
      g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.moveTo(4, 120); g.lineTo(148, 120); g.stroke();
      Art.setNight(0); Art.draw(g, L, e, 76, 120, s, 1, 0.5, false);
    }
    // on a wide panel the docket stands under the street
    let sideKey = '';
    function side() {
      const el = F.q('.er-side'); if (!F.root.classList.contains('ck-wide')) { sideKey = ''; return; }
      const b = G.b, k = key() + JSON.stringify(D.state.seen) + b.who.length;
      if (k === sideKey) return; sideKey = k;
      const order = b.who.map((w, i) => i).sort((x, y) => b.who[x].e.time - b.who[y].e.time);
      el.innerHTML = order.map(i => card(b.who[i], i)).join('');
      el.querySelectorAll('.er-card').forEach(c => miniDraw(c.querySelector('canvas'), b.who[+c.dataset.i]));
    }
    function docket(only) {
      const b = G.b, order = b.who.map((w, i) => i).sort((x, y) => b.who[x].e.time - b.who[y].e.time).filter(i => only == null || i === only);
      const s = F.sheet({ title: only == null ? 'The docket' : nameOf(b.who[only].id), cls: 'er-sheet', html: `<div class="er-docket">${order.map(i => card(b.who[i], i)).join('')}</div>` });
      s.qa('.er-card').forEach(el => miniDraw(el.querySelector('canvas'), b.who[+el.dataset.i]));
    }

    function journal(tab) {
      const st = D.state;
      const box = K.el('div', { class: 'er-list' }), body = K.el('div', {});
      const tabs = K.seg({ options: [['news', 'Gazettes'], ['book', 'The book'], ['tricks', 'Tricks'], ['people', 'People']], value: tab || 'news', onChange: v => fill(v) });
      tabs.classList.add('tabs'); box.append(tabs, body);
      function fill(v) {
        if (v === 'news') {
          const rows = Object.keys(st.res).map(Number).filter(n => CASES[n - 1]).sort((a, b) => b - a);
          let h = '';
          if (Object.keys(st.ends).length) h += '<div class="er-head">Endings</div>' + Object.keys(st.ends).map(id => (BOOK.endings || {})[id] ? `<button type="button" class="ck-row" data-end="${esc(id)}"><span class="main"><b>${esc(BOOK.endings[id].title)}</b><span class="sub">The epilogue</span></span>${K.icon('next')}</button>` : '').join('');
          h += '<div class="er-head">Front pages</div>' + (rows.length ? rows.map(n => `<button type="button" class="ck-row" data-n="${n}"><span class="main"><b>${esc(CASES[n - 1].head || CASES[n - 1].title)}</b><span class="sub">Case ${n} · ${esc(CASES[n - 1].title)}${st.res[n].s ? ' · ★' : ''}</span></span>${K.icon('next')}</button>`).join('') : '<p class="ck-empty">Nothing printed yet.</p>');
          const chs = BOOK.chapters.map((ch, c) => c).filter(c => CASES.some(x => x.ch === c && x.n <= st.at));
          h += '<div class="er-head">Chapters</div>' + chs.map(c => `<button type="button" class="ck-row" data-ch="${c}"><span class="main"><b>${esc(BOOK.chapters[c].title)}</b><span class="sub">Chapter ${c + 1}</span></span>${K.icon('next')}</button>`).join('');
          body.innerHTML = h;
        } else if (v === 'book') {
          const seenIds = []; CASES.forEach(c => { if (c.n <= st.at) c.ords.forEach(id => { if (seenIds.indexOf(id) < 0) seenIds.push(id); }); });
          const hst = hist(st);
          body.innerHTML = '<div class="er-book">' + seenIds.sort((a, b) => BOOK.ords[a].no - BOOK.ords[b].no).map(id => {
            const t = textOf(BOOK, id, 1e9, hst), old = oldWords(id, 1e9, hst);
            const txt = t.map((x, i) => (/^[.,;:]$/.test(x.s) ? '' : (i ? ' ' : '')) + (old[i] ? `<span class="er-fix"><s>${esc(old[i])}</s> <ins>${esc(surface(t, i))}</ins></span>` : esc(surface(t, i)))).join('');
            const by = Object.keys(hst).filter(n => hst[n][0] === id).map(n => 'case ' + n);
            return `<div class="er-bord"><small>Ordinance No. ${BOOK.ords[id].no}${by.length ? ' · amended in ' + by.join(', ') : ''}</small>${txt}</div>`;
          }).join('') + '</div>';
        } else if (v === 'tricks') {
          const ids = Object.keys(BOOK.tricks).filter(t => st.seen[t]);
          body.innerHTML = ids.length ? '<div class="ck-list">' + ids.map(t => `<div class="ck-row"><span class="main"><b>${esc(BOOK.tricks[t].say)}</b><span class="sub">${esc(trickUsers(t))}</span></span></div>`).join('') + '</div>' + `<p class="ck-p" style="margin-top:8px">${K.plural(Object.keys(BOOK.tricks).length - ids.length, 'trick')} not yet seen.</p>` : '<p class="ck-empty">No tricks seen yet. They will come.</p>';
        } else {
          const met = {}; CASES.forEach(c => { if (c.n <= st.at) c.who.forEach(w => { met[w[0]] = 1; }); });
          body.innerHTML = '<div class="ck-list">' + Object.keys(BOOK.cast).filter(id => met[id]).map(id => { const c = BOOK.cast[id]; return `<div class="ck-row"><span class="main"><b>${esc(c.name)}</b><span class="sub">${esc(c.bio || c.who || '')}</span></span></div>`; }).join('') + '</div>';
        }
      }
      fill(tab || 'news');
      const s = F.sheet({ title: 'Journal', cls: 'er-sheet', node: box, full: true });
      body.addEventListener('click', e => {
        const r = e.target.closest('[data-n]'), ch = e.target.closest('[data-ch]'), en = e.target.closest('[data-end]');
        if (r) { const n = +r.dataset.n; reread(n); }
        else if (ch) chapterSheet(+ch.dataset.ch);
        else if (en) ending(en.dataset.end);
      });
      return s;
    }
    function trickUsers(t) { const who = Object.keys(BOOK.cast).filter(id => CASES.some(c => c.n <= D.state.at && c.who.some(w => w[0] === id && ((w[2] && w[2].tricks) || BOOK.cast[id].tricks || []).indexOf(t) >= 0))); return who.map(nameOf).join(', ') || 'somebody'; }
    // an old front page, with the dispatch of that day
    function reread(n) {
      const c = CASES[n - 1], r = D.state.res[n];
      const html = `<div class="er-story"><p><i>${prose(c.intro || '')}</i></p></div><div class="er-gaz"><div class="er-gmast"><div class="er-gname">The Draybridge Notice</div><div class="er-gline"><span>No. ${14200 + n}</span><span>${esc(dateOf(n))}</span><span>One penny</span></div></div>
        <div class="er-ghead">${esc(c.head || c.title)}</div><div class="er-gbody">${paras(c.news)}${c.starLine || c.missLine ? (r.s ? paras(c.starLine) : paras(c.missLine)) : ''}</div>
        <div class="er-gerr"><b>Erratum.</b> In Ordinance No. ${esc(BOOK.ords[r.w[0]].no)}, for <i>${esc(surface(textOf(BOOK, r.w[0], n, hist(D.state)), r.w[1]))}</i> read <i>${esc(r.w[2])}</i>.</div></div>`;
      F.sheet({ title: 'Case ' + n + ' · ' + c.title, cls: 'er-sheet', html, buttons: [{ label: 'Play it again', icon: 'restart', run: () => { F.unsheet(); startCase(n, true); } }, { label: 'Close', go: true }] });
    }
    function chapterSheet(c) {
      const ch = BOOK.chapters[c];
      F.sheet({ title: 'Chapter ' + (c + 1), cls: 'er-sheet', html: `<div class="er-story"><div class="er-ch"><small>Chapter ${['one', 'two', 'three', 'four', 'five', 'six'][c] || c + 1}</small><b>${esc(ch.title)}</b></div>${paras(ch.open)}${ORN}</div>`, buttons: [{ label: 'To work', go: true }] });
    }
    function ending(id) {
      const e = (BOOK.endings || {})[id];
      if (!e) { casesSheet(); return; }
      F.sheet({ title: 'Epilogue', cls: 'er-sheet', html: `<div class="er-story"><div class="er-ch"><small>Bridge Day</small><b>${esc(e.title)}</b></div>${paras(e.text)}${ORN}</div>`, buttons: [{ label: 'The end', go: true }] });
      F.confetti(); F.play('win');
    }
    function casesSheet() {
      const st = D.state;
      const html = BOOK.chapters.map((ch, c) => {
        const cs = CASES.filter(x => x.ch === c), stars = cs.filter(x => x.star && x.star.length && st.res[x.n] && st.res[x.n].s).length, withStar = cs.filter(x => x.star && x.star.length).length;
        return `<div class="er-head" style="margin:10px 0 6px;font:700 12px/1.3 var(--font-body);letter-spacing:.1em;text-transform:uppercase;color:var(--text-muted)">${c + 1}. ${esc(ch.title)} <span style="float:right">★ ${stars}/${withStar}</span></div><div class="ck-cells er-cells">` + cs.map(x => {
          const r = st.res[x.n], locked = x.n > st.at;
          return `<button class="ck-cell${r ? ' done' : ''}" data-n="${x.n}"${G.mode === 'book' && x.n === G.n ? ' aria-current="true"' : ''}${locked ? ' disabled' : ''} aria-label="Case ${x.n}${r ? ', solved' : ''}${r && r.s ? ', with its star' : ''}">${x.n}${r ? `<span class="er-mk">${r.s && x.star && x.star.length ? '★' : '✓'}</span>` : locked ? K.icon('lock') : ''}</button>`;
        }).join('') + '</div>';
      }).join('');
      const s = F.sheet({ title: 'Cases', cls: 'er-sheet', html, full: true });
      s.body.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b && !b.disabled) { F.unsheet(); startCase(+b.dataset.n, true); } });
      const here = s.q('[aria-current]'); if (here) here.scrollIntoView({ block: 'center' });
    }
    function settings() {
      const box = K.el('div', { class: 'er-set' });
      const sound = K.toggle({ label: 'Sound', value: F.soundOn, onChange: on => F.setSound(on) });
      const diff = K.seg({ options: [['relaxed', 'Relaxed'], ['normal', 'Normal'], ['hard', 'Hard']], value: P.diff, onChange: v => { P.set('diff', v); if (G && G.phase === 'edit') { const err = G.err; if (G.mode === 'book') startCase(G.n, true); else if (G.mode === 'daily') startDaily(); else startArc(G.arc); if (err && fits(err.o, err.i, err.w)) { G.err = err; paint(); } settings(); } } });
      const speed = K.seg({ options: [[0.6, 'Slow'], [1, 'Normal'], [1.8, 'Fast']], value: P.speed, onChange: v => P.set('speed', v) });
      const big = K.toggle({ label: 'Larger text', value: !!P.big, onChange: on => { P.set('big', on ? 1 : 0); F.root.classList.toggle('er-big', on); layout(); } });
      const lab = (t, n) => { const d = K.el('div', {}); d.append(K.el('span', { class: 'ck-k' }, t), n); return d; };
      const what = { relaxed: 'shows who would pass before you publish', normal: '', hard: 'more words; a second try earns no star' };
      const note = K.el('p', { class: 'ck-p' }, what[P.diff] || '');
      diff.addEventListener('click', () => { note.textContent = what[P.diff] || ''; });
      const reset = K.el('button', { type: 'button', class: 'ck-b no full', html: K.icon('trash') + '<span>Start over</span>', onclick: () => {
        F.confirm({ title: 'Start over?', text: 'Every erratum, star and front page goes. The ordinances return to how the council passed them.', ok: 'Start over', no: true }).then(yes => {
          if (!yes) return;
          D.state = clean({}); D.save(); P.set('draft', null); P.set('fails', {}); P.set('chap', -1); F.unsheet(); startCase(1);
        });
      } });
      box.append(sound, lab('Difficulty', diff), note, lab('Speed of the street', speed), big, reset);
      F.sheet({ title: 'Settings', cls: 'er-sheet', node: box });
    }

    F.peek = () => ({ G, SC, P: { diff: P.diff, speed: P.speed }, D: D.state, slot: (o, i) => { const b = paper.querySelector(`.er-w[data-o="${o}"][data-i="${i}"]`); if (!b) return null; const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, solve: () => tries(G.b.texts, G.b.at, G.b.who, G.b.star, G.b.drawer).filter(x => x.win) });

    // ---- go on where it was left
    if (P.mode === 'daily' && P.draft && P.draft.key === 'd' + today) startDaily();
    else if (P.mode === 'arc' && D.state.at > 10) startArc(D.state.arc);
    else startCase(Math.min(P.cur || D.state.at, D.state.at));
  }

  Cade.registerWidget({
    name: 'The Erratum',
    description: 'Change one word of a town ordinance a day and watch the residents read it literally: keep the carts moving, keep the circus out',
    icon: '🎪',
    tags: 'game,puzzle,words,law,town,story,ordinance,circus,logic,loophole,gazette,daily',
    open
  });
})();
