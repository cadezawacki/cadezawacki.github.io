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
  const POS_NAME = { NOUN: 'thing', PART: 'part', NUM: 'number', COMP: 'comparison', WITH: 'with', ADJ: 'quality', ITEM: 'cargo', VERB: 'verb', PLACE: 'place', TPREP: 'when', TIME: 'time', CONJ: 'link', MEAS: 'measure', TOWN: 'town', QUANT: 'law word' };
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
      case 'cnt': return T(cmp(law, c.cmp === 'more' ? 1 : -1, e.n[c.part] || 0, c.n));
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
  function tries(texts, at, who, star, drawer) {
    const list = [];
    texts.forEach((toks, o) => {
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
    return list.map(([id, goal, over]) => {
      const c = book.cast[id]; if (!c) throw new Error('nobody called ' + id);
      const o = over || {}, tl = o.tricks || c.tricks || [];
      return { id, goal: goal || '', e: entity(c, o), tricks: tl.map(t => { const b = book.tricks[t]; if (!b) throw new Error('no trick ' + t); return Object.assign({ id: t }, b, (c.say || {})[t] ? { say: c.say[t] } : {}); }) };
    });
  }
  function build(book, c, hist, hard) {
    const texts = c.ords.map(id => textOf(book, id, c.n, hist));
    const at = c.at.map(a => ({ place: a[0], w: book.wardens[a[1]] || {}, warden: a[1] }));
    const who = residents(book, c.who);
    const star = (c.star || []).map(s => [c.who.findIndex(w => w[0] === s[0]), s[1]]);
    let drawer = c.drawer.slice();
    if (hard) drawer = drawer.concat(decoys(texts, at, who, star, drawer, 'erratum:' + c.n));
    return { c, texts, at, who, star, drawer };
  }
  // Hard: three more words of the parts of speech on the page that solve nothing
  function decoys(texts, at, who, star, drawer, seed) {
    const pos = {}; texts.forEach(t => parse(t).slots.forEach(i => { pos[t[i].pos] = 1; }));
    const pool = K.rng(seed).shuffle(Object.keys(LEX).filter(w => pos[LEX[w].pos] && drawer.indexOf(w) < 0 && !texts.some(t => t.some(x => x.L === w))));
    const out = [];
    for (const w of pool) { if (out.length >= 3) break; if (!tries(texts, at, who, star, [w]).some(x => x.win)) out.push(w); }
    return out;
  }

  const fmtTime = h => { const m = Math.round((h % 1) * 60), hh = Math.floor(h) % 24, ap = hh < 12 ? 'am' : 'pm', h12 = hh % 12 || 12; return m === 0 && hh === 0 ? 'midnight' : m === 0 && hh === 12 ? 'noon' : h12 + ':' + K.pad(m) + ' ' + ap; };

  const Rules = { flat, textOf, residents, build, decoys, LEX, SURF, POS_NAME, words, tokens, surface, render, parse, makeLaw, judge, entity, apply, day, tries, swap, fmtTime, PULLERS, ADJ };
  if (NODE) { module.exports = Rules; return; }
  if (typeof window.Cade === 'undefined') return;
})();
