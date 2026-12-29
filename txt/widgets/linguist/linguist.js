/* Pocket Linguist — small paper folk do exactly what a sentence says. Watch them act out sentences in six
 * invented languages, write your guesses beside the words, then speak: tiles of known words put in order.
 * One parser for all six grammars (word order, cases, agreement, number, negation, politeness, tense order,
 * until, if, base six …): sentence → clauses → a literal simulation → steps to animate and a goal to check.
 * Story, languages and scenes: linguist-story.js. Rules and solver need no page:
 *   node txt/widgets/linguist/linguist.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // Kinds of things in the world
  // =========================================================================
  const THINGS = { stone: 'heavy', bell: 'big', log: 'big', lamp: 'light', lamb: 'light', basket: 'light', jar: 'light', key: 'light', pear: 'light' };
  const PLACES = ['well', 'hut', 'tree', 'pen', 'gate', 'river', 'ford', 'bridge', 'mill', 'kiln', 'stall', 'tower', 'cave', 'ledge', 'dock', 'field', 'shed', 'ridge', 'reeds', 'shrine', 'arch', 'cart', 'shaft', 'pool'];
  const MODS = { big: 'size', small: 'size', red: 'color', blue: 'color', yellow: 'color', green: 'color', hat: 'hat' };
  const clsOf = m => (m === 'folk' ? 'folk' : THINGS[m] ? 'thing' : PLACES.indexOf(m) >= 0 ? 'place' : m === 'night' || m === 'day' ? 'time' : 'name');

  // A language: { g: grammar, w: { token: 'C:meaning' } }. C: N noun, A modifier, V verb, D direction, U number (U:base
  // for the base word), P particle (to and not pl if until rel hi lo ctx), S suffix (agent obj dest dual af at before), X name.
  function lexOf(L) {
    if (L._lx) return L._lx;
    const o = {}, rev = {};
    Object.keys(L.w).forEach(t => {
      const s = L.w[t], c = s[0], m = s.slice(2), e = { c, m: c === 'U' && m !== 'base' ? +m : m, cls: c === 'N' ? clsOf(m) : null };
      o[t] = e; if (!rev[c + ':' + m]) rev[c + ':' + m] = t;
    });
    Object.defineProperty(L, '_lx', { value: o }); Object.defineProperty(L, '_rev', { value: rev });
    return o;
  }
  const revOf = L => (lexOf(L), L._rev);

  // =========================================================================
  // Parsing: tokens → clauses. Never fails: what it can't place goes to err / stray, and the folk act that out.
  // =========================================================================
  function parse(L, toks, G) {
    G = G || L.g;
    const lx = lexOf(L), ws = toks.map((t, i) => Object.assign({ t, i }, lx[t] || { c: '?', m: t }));
    const segs = [[]];
    ws.forEach(w => { if (w.c === 'P' && w.m === 'and') segs.push([]); else segs[segs.length - 1].push(w); });
    const out = []; let cond = null;
    segs.forEach(seg => {
      if (!seg.length) return;
      if (seg.some(w => w.c === 'P' && w.m === 'if')) {
        const c = group(G, seg.filter(w => !(w.c === 'P' && w.m === 'if')));
        cond = { np: c.agent || c.obj, place: c.dest || (c.agent && c.obj) || null, toks: seg.map(w => w.i) };
        return;
      }
      const c = group(G, seg);
      if (cond) { c.cond = cond; c.toks = cond.toks.concat(c.toks); cond = null; }
      out.push(c);
    });
    if (cond) out.push({ verb: null, nps: [], err: ['cond'], stray: [], toks: cond.toks, cond, again: 1, count: 0 });
    return out;
  }
  function numVal(G, run) {
    let before = 0, after = 0, seen = false;
    run.forEach(w => { if (w.m === 'base') seen = true; else if (seen) after += w.m; else before += w.m; });
    return seen ? (before || 1) * (G.base || 6) + after : before;
  }
  function group(G, ws) {
    const C = { verb: null, nps: [], dir: null, count: 0, again: 1, neg: false, pol: null, before: false, until: null, err: [], stray: [], toks: ws.map(w => w.i), vAt: -1 };
    const u = ws.findIndex(w => w.c === 'P' && w.m === 'until');
    let body = ws, tail = null;
    if (u >= 0) { body = ws.slice(0, u); tail = ws.slice(u + 1); }
    // reduplication: a noun twice is many, a verb twice is "again"
    const items = [];
    body.forEach(w => {
      const l = items[items.length - 1];
      if (l && l.t === w.t && !l.dup && ((w.c === 'N' && G.pl === 'redup') || (w.c === 'V' && G.again === 'redup'))) { l.dup = true; l.ii.push(w.i); }
      else items.push(Object.assign({}, w, { ii: [w.i] }));
    });
    let open = null, pend = [], pendTo = false, relFor = null, run = [], runNp = null;
    const agree = [];
    const flushNum = () => { if (!run.length) return; const v = numVal(G, run); if (runNp) { runNp.cnt = v; runNp.toks.push(...run.map(w => w.i)); } else C.count = v; run = []; runNp = null; };
    items.forEach((w, k) => {
      const prev = items[k - 1];
      if (w.c !== 'U') flushNum();
      if (w.c === 'N') {
        if (relFor && w.cls === 'place') { relFor.rel = w.m; relFor.toks.push(...w.ii); open = relFor; relFor = null; return; }
        relFor = null;
        const np = { n: w.m, cls: w.cls, mods: G.adj === 'before' ? pend.slice() : [], pl: !!w.dup, dual: false, cnt: 0, rel: null, role: null, toks: w.ii.slice(), at: k };
        if (G.adj === 'before') { pend.forEach(p => np.toks.push(p.i)); pend = []; }
        if (pendTo) { np.role = 'dest'; pendTo = false; }
        C.nps.push(np); open = np; return;
      }
      if (w.c === 'A') {
        if (G.adj === 'after') { if (open) { open.mods.push(w.m); open.toks.push(w.i); } else C.stray.push(w.i); }
        else if (G.adj === 'before') pend.push({ m: w.m, i: w.i });
        else agree.push({ m: w.m, i: w.i, k, cls: null });
        return;
      }
      if (w.c === 'U') { if (!run.length) runNp = open && prev && prev.c !== 'V' ? open : null; run.push(w); return; }
      if (w.c === 'S') {
        if (w.m === 'af' || w.m === 'at') { const a = agree[agree.length - 1]; if (a && a.k === k - 1) { a.cls = w.m === 'af' ? 'folk' : 'thing'; a.j = w.i; } else C.stray.push(w.i); return; }
        if (w.m === 'before') { if (prev && prev.c === 'V') C.before = true; else C.stray.push(w.i); return; }
        if (!open) { C.stray.push(w.i); return; }
        if (w.m === 'dual') open.dual = true; else open.role = w.m;
        open.toks.push(w.i); return;
      }
      if (w.c === 'P') {
        const m = w.m;
        if (m === 'to') { if (G.dest === 'post') { if (open) { open.role = 'dest'; open.toks.push(w.i); } else C.stray.push(w.i); } else pendTo = true; open = null; return; }
        if (m === 'pl') { if (open) { open.pl = true; open.toks.push(w.i); } else C.stray.push(w.i); return; }
        if (m === 'not') { C.neg = true; open = null; return; }
        if (m === 'hi' || m === 'lo') { C.pol = m; open = null; return; }
        if (m === 'rel') { if (open) { relFor = open; open.toks.push(w.i); } else C.stray.push(w.i); return; }
        if (m === 'ctx') {                                  // after a verb: again; after a noun: small
          if (prev && prev.c === 'V') C.again *= 2;
          else if (open) { open.mods.push('small'); open.toks.push(w.i); } else C.stray.push(w.i);
          return;
        }
        C.stray.push(w.i); open = null; return;
      }
      if (w.c === 'V') {
        if (C.verb && C.verb !== w.m) C.err.push('verbs');
        else { C.verb = w.m; C.vAt = k; C.vTok = w.ii.slice(); }
        if (w.dup) C.again *= 2;
        open = null; return;
      }
      if (w.c === 'D') { C.dir = w.m; open = null; return; }
      if (w.c === 'X') { C.nps.push({ n: 'name', cls: 'name', mods: [], pl: false, dual: false, cnt: 0, rel: null, role: null, toks: w.ii.slice(), at: k, name: w.m }); open = null; return; }
      C.stray.push(w.i); open = null;
    });
    flushNum();
    if (pend.length) pend.forEach(p => C.stray.push(p.i));
    if (pendTo) C.err.push('to');
    // agreement: the modifier belongs to the nearest noun of its class, wherever it stands
    agree.forEach(a => {
      if (!a.cls) { C.stray.push(a.i); return; }
      let best = null;
      C.nps.forEach(np => { if (np.cls === a.cls && (!best || Math.abs(np.at - a.k) < Math.abs(best.at - a.k))) best = np; });
      if (best) { best.mods.push(a.m); best.toks.push(a.i, a.j); } else C.stray.push(a.i, a.j);
    });
    roles(G, C);
    if (tail) {
      const t = group(G, tail);
      C.until = t.agent || t.obj || t.dest || t.nps[0] || null;
      if (t.neg) C.neg = true; if (t.pol) C.pol = t.pol; if (t.dir && !C.dir) C.dir = t.dir;
      if (!C.until) C.err.push('until');
    }
    return C;
  }
  // Who does it to what: by case endings, else by the order of the grammar.
  function roles(G, C) {
    C.agent = C.obj = C.dest = null;
    const core = [];
    C.nps.forEach(np => {
      if (np.role === 'dest') { if (!C.dest) C.dest = np; else C.err.push('dest'); }
      else if (np.role === 'agent') { if (!C.agent) C.agent = np; else C.err.push('agent'); }
      else if (np.role === 'obj') { if (!C.obj) C.obj = np; else C.err.push('obj'); }
      else core.push(np);
    });
    const o = G.order === 'free' ? G.fallback || 'SOV' : G.order, v = o.indexOf('V'), sa = o.indexOf('S'), oa = o.indexOf('O');
    const take = (np, r) => { if (r === 'S') { if (!C.agent) C.agent = np; else extra(np); } else if (!C.obj) C.obj = np; else extra(np); };
    const extra = np => { if (np.cls === 'place' && !C.dest) C.dest = np; else C.err.push('extra'); };
    if (v === 1 && C.vAt >= 0) {                          // the verb in the middle: its side tells
      const left = o[0], right = o[2];
      core.forEach(np => take(np, np.at < C.vAt ? left : right));
    } else {
      const seq = sa < oa ? ['S', 'O'] : ['O', 'S'];
      if (core.length === 1) take(core[0], 'S');
      else core.forEach((np, k) => (k < 2 ? take(np, seq[k]) : extra(np)));
    }
    // "go" has no object: a place or someone there is where to go
    if (C.verb === 'go' && C.obj && !C.dest) { C.dest = C.obj; C.obj = null; }
    if (C.verb === 'wait' && C.obj && C.obj.cls === 'time' && !C.until) { C.until = C.obj; C.obj = null; }
  }

  // =========================================================================
  // Generating: meaning → tokens (for the solver and the hints)
  // A clause meaning: { verb, agent, obj, dest, dir, count, again, neg, pol, before, until, cond }, an NP: { n, mods, pl, dual, cnt, rel }
  // =========================================================================
  function say(L, ms) {
    const g = L.g, rev = revOf(L), out = [];
    const tok = (c, m) => rev[c + ':' + m];
    const need = (c, m) => { const t = tok(c, m); if (t == null) throw new Error('no word for ' + c + ':' + m); return t; };
    const num = v => {
      const B = g.base || 6; if (v < B) return [need('U', v)];
      const a = Math.floor(v / B), b = v % B, o = [];
      if (a > 1) o.push(need('U', a)); o.push(need('U', 'base')); if (b) o.push(need('U', b)); return o;
    };
    function np(x, role) {
      const n = need('N', x.n), o = [];
      const mod = m => { if (m === 'small' && !tok('A', 'small') && tok('P', 'ctx')) return [tok('P', 'ctx')]; return [need('A', m)]; };
      const mods = [];
      (x.mods || []).forEach(m => { if (g.adj === 'agree') mods.push(...mod(m), need('S', clsOf(x.n) === 'folk' ? 'af' : 'at')); else mods.push(...mod(m)); });
      if (g.adj === 'before') o.push(...mods, n); else o.push(n, ...mods);
      if (x.pl) { if (g.pl === 'redup') o.splice(o.indexOf(n) + 1, 0, n); else o.push(need('P', 'pl')); }
      if (x.dual) o.push(need('S', 'dual'));
      if (x.cnt) o.push(...num(x.cnt));
      if (x.rel) o.push(need('P', 'rel'), need('N', x.rel));
      if (role && g.order === 'free') o.push(need('S', role));
      return o;
    }
    const dest = x => (g.dest === 'case' ? np(x, 'dest').concat(g.order === 'free' ? [] : [need('S', 'dest')]) : g.dest === 'post' ? np(x).concat(need('P', 'to')) : [need('P', 'to')].concat(np(x)));
    ms.forEach((m, k) => {
      if (k) out.push(need('P', 'and'));
      if (m.cond) { out.push(need('P', 'if'), ...np(m.cond.np, 'agent'), ...dest(m.cond.place)); out.push(need('P', 'and')); }
      const part = { S: m.agent ? np(m.agent, 'agent') : [], O: m.obj ? np(m.obj, 'obj') : [], D: m.dest ? dest(m.dest) : [], V: [] };
      if (m.verb) {
        part.V.push(need('V', m.verb));
        if (m.again > 1) { if (g.again === 'redup') part.V.push(need('V', m.verb)); else part.V.push(need('P', 'ctx')); }
        if (m.before) part.V.push(need('S', 'before'));
        if (m.count) part.V.push(...num(m.count));
      }
      if (m.neg && g.neg === 'pre') part.V.unshift(need('P', 'not'));
      const c = [];
      if (m.pol) c.push(need('P', m.pol));
      (g.say || 'SVOD').split('').forEach(r => c.push(...part[r]));
      if (m.dir) c.push(need('D', m.dir));
      if (m.until) c.push(need('P', 'until'), ...(m.until.cls === 'time' ? [need('N', m.until.n)] : np(m.until)));
      if (m.neg && g.neg !== 'pre') c.push(need('P', 'not'));
      out.push(...c);
    });
    return out;
  }

  // =========================================================================
  // The world. A track of spots, landmarks on some; folk and things on spots.
  // set: 'pen . well gate hut+dark' · ents: 'a folk big red hat @0; b folk small z @4; s stone @2; p lamb @3|5'
  // =========================================================================
  function world(sc, variant) {
    const spots = sc.set.trim().split(/\s+/), W = { n: spots.length, land: [], dark: [], loose: [], open: [], bridge: [], fall: [], time: sc.time || 'day', hush: !!sc.hush, ents: {}, order: [], follow: {} };
    spots.forEach((s, i) => {
      const parts = s.split('+');
      W.land[i] = parts[0] === '.' ? null : parts[0];
      W.dark[i] = parts.indexOf('dark') >= 0; W.loose[i] = parts.indexOf('loose') >= 0; W.open[i] = parts.indexOf('open') >= 0;
      W.fall[i] = parts.indexOf('fallen') >= 0; W.bridge[i] = null;
    });
    (sc.ents || '').split(';').map(x => x.trim()).filter(Boolean).forEach(d => {
      const w = d.split(/\s+/), id = w[0], kind = w[1], e = { id, kind, cls: kind === 'folk' ? 'folk' : 'thing', size: null, color: null, hat: false, z: false, noct: false, pos: 0, by: null, held: [], sunk: false, hid: false, look: 0 };
      w.slice(2).forEach(f => {
        if (f[0] === '@') { const ps = f.slice(1).split('|'); e.pos = +ps[Math.min(variant || 0, ps.length - 1)]; if (ps.length > 1) { e.hid = true; e.vars = ps.length; } }
        else if (f === 'big' || f === 'small') e.size = f;
        else if (MODS[f] === 'color') e.color = f;
        else if (f === 'hat') e.hat = true;
        else if (f === 'z') e.z = true;
        else if (f === 'n') e.noct = true;
        else if (f[0] === '"') e.name = f.slice(1);
        else if (/^m\d$/.test(f)) e.look = +f[1];
      });
      if (e.cls === 'folk' && !e.size) e.size = 'big';
      W.ents[id] = e; W.order.push(id);
    });
    W.order.forEach(id => { const e = W.ents[id]; if (e.land) return; });
    return W;
  }
  const variants = sc => { let n = 1; (sc.ents || '').replace(/@([\d|]+)/g, (a, b) => { n = Math.max(n, b.split('|').length); }); return n; };
  function clone(W) {
    const o = Object.assign({}, W, { land: W.land, dark: W.dark, loose: W.loose, open: W.open.slice(), bridge: W.bridge.slice(), fall: W.fall.slice(), ents: {}, follow: Object.assign({}, W.follow) });
    W.order.forEach(id => { const e = W.ents[id]; o.ents[id] = Object.assign({}, e, { held: e.held.slice() }); });
    return o;
  }
  const ents = W => W.order.map(id => W.ents[id]);
  const lightAt = (W, p) => ents(W).some(e => e.kind === 'lamp' && !e.sunk && Math.abs(e.pos - p) <= 1);
  function passable(W, p, who) {
    if (p < 0 || p >= W.n || W.fall[p]) return false;
    const l = W.land[p];
    if (l === 'gate' && !W.open[p]) return false;
    if ((l === 'river' || (l === 'ford' && W.time !== 'night')) && !W.bridge[p]) return false;
    if (ents(W).some(e => e.kind === 'stone' && !e.sunk && !e.by && e.pos === p)) return false;
    if (W.dark[p] && !lightAt(W, p) && !(who && who.held.some(h => W.ents[h].kind === 'lamp'))) return false;
    return true;
  }
  const placeAt = (W, kind) => { const o = []; W.land.forEach((l, i) => { if (l === kind) o.push(i); }); return o; };

  // which entities (or spots) a noun phrase means → { ids | spots, err }
  function matches(W, np) {
    if (!np) return [];
    if (np.cls === 'place') return placeAt(W, np.n).map(p => ({ spot: p }));
    if (np.cls === 'name' || np.cls === 'time') return [];
    return ents(W).filter(e => {
      if (np.cls === 'folk' ? e.cls !== 'folk' : e.kind !== np.n) return false;
      for (const m of np.mods) { const k = MODS[m]; if (k === 'size' ? e.size !== m : k === 'color' ? e.color !== m : k === 'hat' ? !e.hat : false) return false; }
      if (np.rel) { const ps = placeAt(W, np.rel); if (!ps.some(p => Math.abs(p - e.pos) <= (passable(W, p) ? 0 : 1))) return false; }
      return !e.sunk;
    });
  }
  function resolve(W, np, near) {
    const all = matches(W, np);
    if (!np) return { list: [], err: 'none' };
    if (np.cls === 'place') {
      if (!all.length) return { list: [], err: 'none' };
      const s = all.slice().sort((a, b) => Math.abs(a.spot - near) - Math.abs(b.spot - near));
      return { list: [s[0]], err: null };
    }
    if (!all.length) return { list: [], err: 'none' };
    if (np.dual) return all.length === 2 ? { list: all, err: null } : { list: all, err: 'two' };
    if (np.cnt) { if (all.length < np.cnt) return { list: all, err: 'count' }; return { list: all.slice().sort((a, b) => Math.abs(a.pos - near) - Math.abs(b.pos - near)).slice(0, np.cnt), err: null }; }
    if (np.pl) return { list: all, err: null };
    return all.length === 1 ? { list: all, err: null } : { list: all, err: 'many' };
  }
  const spotOf = (W, x) => (x.spot != null ? x.spot : x.pos);

  // =========================================================================
  // Acting it out: → { W, steps: [{ k, who: [ids], c: clause, snap }] }
  // =========================================================================
  function act(W0, cs, L) {
    const W = clone(W0), steps = [], G = (L && L.g) || {};
    W.follow = {};
    const snap = () => ({ e: W.order.map(id => { const e = W.ents[id]; return [e.pos, e.by, e.z ? 1 : 0, e.sunk ? 1 : 0, e.hid ? 1 : 0]; }), open: W.open.slice(), bridge: W.bridge.slice(), fall: W.fall.slice(), time: W.time });
    let ci = -1;
    const step = (k, who, o) => { steps.push(Object.assign({ k, who: who || [], c: ci, snap: snap() }, o || {})); };
    const move = (e, p) => { e.pos = p; e.held.forEach(h => { W.ents[h].pos = p; }); };
    const reveal = () => { ents(W).forEach(e => { if (e.hid && (e.by || ents(W).some(f => f.cls === 'folk' && f.pos === e.pos))) { e.hid = false; step('reveal', [e.id]); } }); };
    // one walk, spot by spot; stops before what it can't enter. → 'ok' | 'there' (stands by it) | 'blocked'
    function walk(e, t, many) {
      const d = Math.sign(t - e.pos); let r = 'ok';
      while (e.pos !== t) { const nx = e.pos + d; if (!passable(W, nx, e)) { r = nx === t ? 'there' : 'blocked'; break; } move(e, nx); }
      if (!many) after([e.id]);
      return r;
    }
    // followers go where their leader went
    function after(moved) {
      let again = true, n = 0;
      while (again && n++ < 6) {
        again = false;
        Object.keys(W.follow).forEach(f => { const e = W.ents[f], l = W.ents[W.follow[f]]; if (e && l && e.pos !== l.pos && moved.indexOf(l.id) >= 0) { const was = e.pos; walk(e, l.pos, true); if (e.pos !== was) { moved.push(e.id); again = true; } } });
      }
    }
    const walkTo = (e, t) => { const was = e.pos, r = walk(e, t); step(r === 'blocked' ? 'bump' : 'walk', [e.id], { from: was }); reveal(); return r; };
    const drop = e => { if (!e.held.length) return; const h = e.held.slice(); e.held.forEach(x => { W.ents[x].by = null; }); e.held = []; step('drop', [e.id], { what: h }); };

    // negations first: those folk won't do that, the whole sentence long
    const no = [];
    const order = G.before ? cs.filter(c => c.before).concat(cs.filter(c => !c.before)) : cs;
    order.forEach(c => { if (c.neg && !c.err.length) { const r = resolve(W, c.agent, 0); no.push({ ids: r.list.map(e => e.id), verb: c.verb }); } });

    order.forEach(c => {
      ci = cs.indexOf(c);
      if (c.neg) { const r = c.agent ? resolve(W, c.agent, 0).list.filter(e => e.cls === 'folk') : []; step('nod', r.map(e => e.id)); return; }
      if (c.cond) {
        const r = resolve(W, c.cond.np, 0), pl = c.cond.place ? resolve(W, c.cond.place, 0) : null;
        const yes = !r.err && pl && !pl.err && r.list.length && r.list.every(e => Math.abs(e.pos - spotOf(W, pl.list[0])) <= (pl.list[0].spot != null && !passable(W, pl.list[0].spot) ? 1 : 0));
        step(yes ? 'yes' : 'skip', ents(W).filter(e => e.cls === 'folk' && !e.z).map(e => e.id));
        if (!yes) return;
      }
      const awake = ents(W).filter(e => e.cls === 'folk' && !e.z).map(e => e.id);
      if (c.err.indexOf('verbs') >= 0) { step('muddle', awake); return; }
      if (c.verb === 'wait' && c.until && c.until.cls === 'time') {
        const t = c.until.n;
        if (W.time !== t) { W.time = t; ents(W).forEach(e => { if (e.noct) e.z = t !== 'night'; }); step('time', [], { to: t }); } else step('sit', awake);
        return;
      }
      if (!c.verb) { step('puzzle', c.agent ? resolve(W, c.agent, 0).list.map(e => e.id) : awake); return; }
      if (!c.agent) { step('who', awake); return; }
      const ra = resolve(W, c.agent, 0);
      if (ra.err) { step(ra.err === 'none' ? 'none' : ra.err, ra.list.filter(e => e.cls === 'folk').map(e => e.id).concat(ra.list.length ? [] : awake), { why: ra.err }); return; }
      if (ra.list.some(e => e.spot != null || e.cls !== 'folk')) { step('wobble', ra.list.filter(e => e.id).map(e => e.id)); return; }
      const doers = [];
      ra.list.forEach(e => {
        if (e.z) { step('snore', [e.id]); return; }
        if (G.pol) {
          const want = e.hat ? 'hi' : 'lo';
          if (!c.pol) { step('ignore', [e.id]); return; }
          if (c.pol !== want) { step(e.hat ? 'huff' : 'giggle', [e.id]); return; }
        }
        if (no.some(x => x.ids.indexOf(e.id) >= 0 && (!x.verb || x.verb === c.verb))) { step('refuse', [e.id]); return; }
        doers.push(e);
      });
      if (!doers.length) return;
      const times = Math.max(1, c.again);
      for (let t = 0; t < times; t++) verb(c, doers, t);
    });
    reveal();
    return { W, steps };

    function target(c, e) {                                  // where a clause sends e: a spot, or null
      if (!c.dest) return null;
      const r = resolve(W, c.dest, e.pos);
      if (r.err === 'many' && r.list.length) return null;
      return r.list.length ? spotOf(W, r.list[0]) : null;
    }
    function verb(c, doers, t) {
      const v = c.verb;
      if (v === 'push') return push(c, doers);
      if (v === 'go' && doers.length > 1 && !c.until) {            // they walk together
        const was = doers.map(e => e.pos), rs = [];
        doers.forEach(e => { const p = goal(c, e); if (p != null) { const d = Math.sign(p - e.pos); let r = 'ok'; while (e.pos !== p) { const nx = e.pos + d; if (!passable(W, nx, e)) { r = nx === p ? 'there' : 'blocked'; break; } move(e, nx); } rs.push(r); } });
        after(doers.map(e => e.id));
        if (doers.every((e, i) => e.pos === was[i])) step(rs.some(r => r === 'blocked') ? 'bump' : 'shrug', doers.map(e => e.id)); else step(rs.some(r => r === 'blocked') ? 'bump' : 'walk', doers.map(e => e.id));
        reveal(); return;
      }
      doers.forEach(e => one(c, e, t));
    }
    function goal(c, e) {
      const p = target(c, e);
      if (p != null) return p;
      if (c.dir) return K.clamp(e.pos + (c.dir === 'left' ? -1 : 1) * Math.max(1, c.count || 1), 0, W.n - 1);
      return null;
    }
    function one(c, e, t) {
      const v = c.verb;
      if (e.z) { step('snore', [e.id]); return; }
      if (v === 'go') {
        if (c.until) {
          const d = c.dir === 'left' ? -1 : c.dir === 'right' ? 1 : 0;
          let n = 0;
          const hit = () => { const r = resolve(W, c.until, e.pos); return r.list.some(x => Math.abs(spotOf(W, x) - e.pos) <= (x.spot != null && !passable(W, x.spot) || (x.kind === 'stone') ? 1 : 0)); };
          const dd = d || (() => { const r = resolve(W, c.until, e.pos); return r.list.length ? Math.sign(spotOf(W, r.list[0]) - e.pos) || 1 : 1; })();
          const was = e.pos;
          while (!hit() && n++ < 20) { const nx = e.pos + dd; if (!passable(W, nx, e)) break; move(e, nx); after([e.id]); reveal(); }
          step(hit() ? 'walk' : 'bump', [e.id], { from: was }); reveal();
          return;
        }
        const p = goal(c, e);
        if (p == null) { step('shrug', [e.id], { why: c.dest ? 'where' : 'go' }); return; }
        if (p === e.pos) { step('shrug', [e.id], { why: 'here' }); return; }
        walkTo(e, p); return;
      }
      if (v === 'carry') {
        if (!c.obj) { step('shrug', [e.id], { why: 'what' }); return; }
        const r = resolve(W, c.obj, e.pos);
        if (r.err && r.err !== 'count') { step(r.err, [e.id].concat(r.list.filter(x => x.cls === 'folk').map(x => x.id)), { why: r.err }); return; }
        if (r.err) { step('count', [e.id]); return; }
        const xs = r.list.filter(x => x.id !== e.id);
        if (!xs.length || xs.some(x => x.spot != null)) { step('shrug', [e.id], { why: 'what' }); return; }
        for (const x of xs) {
          const w = x.cls === 'folk' ? (x.size === 'small' ? 'big' : 'heavy') : THINGS[x.kind];
          if (w === 'heavy' || (w === 'big' && e.size !== 'big')) { walkTo(e, x.pos); step('strain', [e.id], { what: [x.id] }); return; }
        }
        if (e.held.length && !xs.every(x => e.held.indexOf(x.id) >= 0)) drop(e);
        for (const x of xs) {
          if (e.held.indexOf(x.id) >= 0) continue;
          if (x.pos !== e.pos && walkTo(e, x.pos) !== 'ok') return;
          if (x.by) { const h = W.ents[x.by]; h.held = h.held.filter(q => q !== x.id); }
          if (x.held.length) drop(x);
          x.by = e.id; e.held.push(x.id); x.pos = e.pos; if (x.cls === 'folk') delete W.follow[x.id];
          step('pick', [e.id], { what: [x.id] }); reveal();
        }
        const p = goal(c, e);
        if (p != null) { if (p !== e.pos) walkTo(e, p); drop(e); }
        return;
      }
      if (v === 'wake' || v === 'open' || v === 'ring' || v === 'swap' || v === 'follow') {
        if (!c.obj && v !== 'ring') { step('shrug', [e.id], { why: 'what' }); return; }
        const r = c.obj ? resolve(W, c.obj, e.pos) : null;
        if (r && r.err) { step(r.err, [e.id].concat(r.list.filter(x => x.cls === 'folk').map(x => x.id)), { why: r.err }); return; }
        const x = r && r.list[0];
        if (v === 'open') {
          if (!x || x.spot == null || W.land[x.spot] !== 'gate') { if (x) walkTo(e, spotOf(W, x)); step('puzzle', [e.id]); return; }
          const g = x.spot;
          if (e.pos !== g && Math.abs(e.pos - g) > 1) { const side = e.pos < g ? g - 1 : g + 1; if (walkTo(e, side) === 'blocked' && Math.abs(e.pos - g) > 1) return; }
          W.open[g] = !W.open[g]; step(W.open[g] ? 'open' : 'shut', [e.id], { at: g }); return;
        }
        if (v === 'ring') {
          let p = null;
          if (x) p = spotOf(W, x); else { const b = ents(W).find(q => q.kind === 'bell'); const tw = placeAt(W, 'tower')[0]; p = b ? b.pos : tw != null ? tw : null; }
          if (p == null || (x && x.kind !== 'bell' && !(x.spot != null && W.land[x.spot] === 'tower'))) { if (p != null) walkTo(e, p); step('puzzle', [e.id]); return; }
          if (p !== e.pos && walkTo(e, p) === 'blocked') return;
          ents(W).forEach(q => { if (q.cls === 'folk' && q.z && !q.noct) q.z = false; });
          step('ring', [e.id]); noise(); return;
        }
        if (x.spot != null) { walkTo(e, x.spot); step('puzzle', [e.id]); return; }
        if (x.id === e.id) { step('shrug', [e.id], { why: 'self' }); return; }
        if (v === 'wake') {
          if (x.cls !== 'folk') { walkTo(e, x.pos); step('poke', [e.id], { what: [x.id] }); return; }
          if (Math.abs(x.pos - e.pos) > 0 && walkTo(e, x.pos) === 'blocked') return;
          if (x.z) { x.z = false; step('wake', [e.id, x.id]); } else step('startle', [e.id, x.id]);
          return;
        }
        if (v === 'follow') {
          if (x.by === e.id) { step('shrug', [e.id], { why: 'self' }); return; }
          if (x.pos !== e.pos && walkTo(e, x.pos) === 'blocked') return;
          W.follow[e.id] = x.id; step('follow', [e.id, x.id]); return;
        }
        if (v === 'swap') {
          if (x.by) { step('shrug', [e.id], { why: 'what' }); return; }
          const a = e.pos, b = x.pos, d = Math.sign(b - a);
          for (let p = a + d; p !== b; p += d) if (!passable(W, p, e)) { step('bump', [e.id]); return; }
          if (x.cls === 'thing' && THINGS[x.kind] === 'heavy') { step('strain', [e.id], { what: [x.id] }); return; }
          move(e, b); move(x, a); step('swap', [e.id, x.id]); after([e.id, x.id]); return;
        }
      }
      if (v === 'sing') { ents(W).forEach(q => { if (q.cls === 'folk' && q.z && Math.abs(q.pos - e.pos) <= 1) q.z = false; }); step('sing', [e.id]); noise(); return; }
      if (v === 'wait') { step('sit', [e.id]); return; }
      step('puzzle', [e.id]);
    }
    function noise() {
      if (!W.hush) return;
      let any = false;
      W.loose.forEach((l, p) => { if (l && !W.fall[p]) { W.fall[p] = true; any = true; } });
      if (any) step('fall', []);
    }
    function push(c, doers) {
      if (!c.obj) { step('shrug', doers.map(e => e.id), { why: 'what' }); return; }
      const r = resolve(W, c.obj, doers[0].pos);
      if (r.err) { step(r.err, doers.map(e => e.id), { why: r.err }); return; }
      const x = r.list[0];
      if (x.spot != null || x.by || x.sunk || doers.some(e => e.id === x.id)) { step('puzzle', doers.map(e => e.id)); return; }
      const want = x.cls === 'folk' ? 1 : THINGS[x.kind] === 'heavy' ? 2 : 1;
      let d = c.dir === 'left' ? -1 : c.dir === 'right' ? 1 : 0;
      const dp = target(c, doers[0]);
      if (!d && dp != null) d = Math.sign(dp - x.pos);
      if (!d) d = Math.sign(x.pos - doers[0].pos) || 1;
      const side = x.pos - d;
      if (side < 0 || side >= W.n) { step('bump', doers.map(e => e.id)); return; }
      const ids = doers.map(e => e.id), was = doers.map(e => e.pos);
      doers.forEach(e => { if (e.pos !== side) { let r2 = 'ok'; const dd = Math.sign(side - e.pos); while (e.pos !== side) { const nx = e.pos + dd; if (nx === x.pos || !passable(W, nx, e)) { r2 = 'blocked'; break; } move(e, nx); } e.blk = r2 === 'blocked' && e.pos !== side; } else e.blk = false; });
      if (doers.some((e, i) => e.pos !== was[i])) { step('walk', ids); after(ids); reveal(); }
      const there = doers.filter(e => e.pos === side);
      if (!there.length) { step('bump', ids); return; }
      if (there.length < want) { step('strain', there.map(e => e.id), { what: [x.id] }); return; }
      let n = (c.count || (c.until || dp != null ? 0 : 1)) * Math.max(1, c.again), k = 0;
      if (c.again > 1 && !c.count && (c.until || dp != null)) n = 0;
      const done = () => (dp != null && !c.dir ? x.pos === dp : c.until ? resolve(W, c.until, x.pos).list.some(q => Math.abs(spotOf(W, q) - x.pos) <= 1) : k >= n);
      while (!done() && k < 20) {
        const nx = x.pos + d;
        if (nx < 0 || nx >= W.n) { step('thud', there.map(e => e.id), { what: [x.id] }); break; }
        const l = W.land[nx];
        if ((l === 'river' || l === 'ford') && !W.bridge[nx] && (x.kind === 'stone' || x.kind === 'log')) { const old = x.pos; x.pos = nx; x.sunk = true; W.bridge[nx] = x.id; there.forEach(e => move(e, old)); step('splash', there.map(e => e.id), { what: [x.id] }); after(there.map(e => e.id)); break; }
        const hold = W.ents[x.id]; hold.pos = -99;
        const ok = passable(W, nx, null) || (W.dark[nx] && passable(Object.assign({}, W, { dark: [] }), nx, null));
        hold.pos = x.pos;
        if (!ok) { step('thud', there.map(e => e.id), { what: [x.id] }); break; }
        const old = x.pos; move(x, nx); there.forEach(e => move(e, old)); k++;
        step('push', there.map(e => e.id), { what: [x.id] }); after(there.map(e => e.id)); reveal();
        if (x.cls === 'folk') break;
      }
    }
  }

  // =========================================================================
  // Goals: 'at p pen; awake b; open gate; has a l; night; bridged river; !at b well'
  // =========================================================================
  function holds(W, pred) {
    const neg = pred[0] === '!', w = (neg ? pred.slice(1) : pred).trim().split(/\s+/), E = id => W.ents[id];
    let r = false;
    const spot = y => (/^#\d+$/.test(y) ? [+y.slice(1)] : W.ents[y] ? [W.ents[y].pos] : placeAt(W, y));
    if (w[0] === 'at') { const e = E(w[1]); r = !!e && !e.sunk && spot(w[2]).some(p => Math.abs(p - e.pos) <= (W.ents[w[2]] || passable(W, p) ? 0 : 1)); }
    else if (w[0] === 'on') { const e = E(w[1]); r = !!e && spot(w[2]).indexOf(e.pos) >= 0; }
    else if (w[0] === 'has') r = !!E(w[1]) && E(w[1]).held.indexOf(w[2]) >= 0;
    else if (w[0] === 'awake') r = !!E(w[1]) && !E(w[1]).z;
    else if (w[0] === 'asleep') r = !!E(w[1]) && E(w[1]).z;
    else if (w[0] === 'open') r = placeAt(W, 'gate').some(p => W.open[p]);
    else if (w[0] === 'shut') r = placeAt(W, 'gate').every(p => !W.open[p]);
    else if (w[0] === 'night' || w[0] === 'day') r = W.time === w[0];
    else if (w[0] === 'bridged') r = placeAt(W, w[1] || 'river').concat(placeAt(W, 'ford')).some(p => W.bridge[p]);
    else if (w[0] === 'sunk') r = !!E(w[1]) && E(w[1]).sunk;
    else if (w[0] === 'clear') r = !W.fall.some(Boolean);
    else if (w[0] === 'free') r = !!E(w[1]) && !E(w[1]).by;
    return neg ? !r : r;
  }
  const preds = s => (s || '').split(';').map(x => x.trim()).filter(Boolean);
  const reached = (W, goal) => preds(goal).every(p => holds(W, p));
  // A sentence in a scene: every possible world (what is hidden may be here or there) must reach the goal.
  function trySentence(L, sc, toks) {
    const cs = parse(L, toks), n = variants(sc), runs = [];
    for (let v = 0; v < n; v++) { const W0 = world(sc, v), r = act(W0, cs, L); runs.push({ W0, W: r.W, steps: r.steps, ok: reached(r.W, sc.goal), wish: sc.wish ? reached(r.W, sc.wish) : false }); }
    return { cs, runs, ok: runs.every(r => r.ok), wish: !!sc.wish && runs.every(r => r.ok && r.wish) };
  }

  // =========================================================================
  // The solver: clauses made of the words known so far, best first by goals reached; the sentence it says
  // is parsed and played back for real before it counts.
  // =========================================================================
  function have(L, known) {
    const lx = lexOf(L), h = {};
    known.forEach(t => { const e = lx[t]; if (e) h[e.c + ':' + e.m] = 1; });
    if (h['P:ctx'] && !h['A:small']) h['A:small'] = 1;
    return h;
  }
  function candidates(L, sc, known, W) {
    const h = have(L, known), g = L.g, out = [];
    const ok = (c, m) => !!h[c + ':' + m];
    const modsOk = ms => ms.every(m => ok('A', m));
    const nps = { folk: [], thing: [], place: [] };
    const es = ents(W);
    const subsets = list => { const o = [[]]; list.forEach(m => o.push([m])); for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) o.push([list[i], list[j]]); return o; };
    const plural = g.pl && (g.pl === 'redup' || ok('P', 'pl'));
    const seen = {};
    const add = (cls, np) => { const k = JSON.stringify(np); if (seen[k]) return; seen[k] = 1; nps[cls].push(np); };
    es.forEach(e => {
      if (e.sunk) return;
      const noun = e.cls === 'folk' ? 'folk' : e.kind;
      if (!ok('N', noun)) return;
      const feats = [e.size, e.color, e.hat ? 'hat' : null].filter(Boolean).filter(m => ok('A', m));
      let n = 0;
      subsets(feats).forEach(ms => {
        if (n >= 2) return;
        const np = { n: noun, cls: clsOf(noun), mods: ms, pl: false, dual: false, cnt: 0, rel: null };
        const m = matches(W, np);
        if (m.length === 1) { add(np.cls, np); n++; }
        else if (m.length > 1 && plural) { add(np.cls, Object.assign({}, np, { pl: true })); if (m.length === 2 && ok('S', 'dual')) add(np.cls, Object.assign({}, np, { dual: true })); }
      });
      if (!n && ok('P', 'rel')) PLACES.forEach(pl => { if (!ok('N', pl) || n) return; const np = { n: noun, cls: clsOf(noun), mods: [], pl: false, dual: false, cnt: 0, rel: pl }; if (matches(W, np).length === 1) { add(np.cls, np); n++; } });
    });
    if (h['U:1'] || h['U:2']) { const kinds = {}; es.forEach(e => { if (e.cls === 'thing' && ok('N', e.kind)) kinds[e.kind] = (kinds[e.kind] || 0) + 1; }); Object.keys(kinds).forEach(k => { for (let c = 2; c <= kinds[k]; c++) if (canNum(c)) add('thing', { n: k, cls: 'thing', mods: [], pl: false, dual: false, cnt: c, rel: null }); }); }
    function canNum(v) { try { const B = g.base || 6; if (v < B) return ok('U', v); const a = Math.floor(v / B), b = v % B; return ok('U', 'base') && (a < 2 || ok('U', a)) && (!b || ok('U', b)); } catch (e) { return false; } }
    W.land.forEach(l => { if (l && ok('N', l)) add('place', { n: l, cls: 'place', mods: [], pl: false, dual: false, cnt: 0, rel: null }); });
    const pol = g.pol ? (np) => { const m = matches(W, np); if (!m.length) return null; const hi = m.every(e => e.hat), lo = m.every(e => !e.hat); return hi && ok('P', 'hi') ? 'hi' : lo && ok('P', 'lo') ? 'lo' : undefined; } : () => null;
    const dirs = ['left', 'right'].filter(d => ok('D', d));
    const counts = [0]; if (dirs.length) for (let v = 2; v <= W.n; v++) if (canNum(v)) counts.push(v);
    const C = (verb, agent, o) => { const p = pol(agent); if (p === undefined) return; out.push(Object.assign({ verb, agent, obj: null, dest: null, dir: null, count: 0, again: 1, neg: false, pol: p, before: false, until: null }, o)); };
    const agents = nps.folk;
    const dests = nps.place.concat(nps.folk.filter(x => !x.pl && !x.dual), nps.thing.filter(x => !x.pl && !x.cnt && !x.dual));
    agents.forEach(a => {
      if (ok('V', 'go')) {
        dests.forEach(d => C('go', a, { dest: d }));
        dirs.forEach(d => counts.forEach(n => C('go', a, { dir: d, count: n })));
        if (ok('P', 'until')) dirs.forEach(d => nps.thing.concat(nps.folk, nps.place).forEach(u => { if (!u.pl && !u.dual && !u.cnt) C('go', a, { dir: d, until: u }); }));
      }
      if (ok('V', 'carry')) nps.thing.concat(nps.folk).forEach(o => { C('carry', a, { obj: o }); dests.forEach(d => C('carry', a, { obj: o, dest: d })); });
      if (ok('V', 'push')) nps.thing.forEach(o => { if (o.pl || o.cnt) return; dirs.forEach(d => counts.forEach(n => C('push', a, { obj: o, dir: d, count: n }))); nps.place.forEach(d => C('push', a, { obj: o, dest: d })); });
      ['wake', 'swap', 'follow'].forEach(v => { if (ok('V', v)) nps.folk.concat(v === 'wake' ? [] : nps.thing).forEach(o => { if (!o.pl && !o.dual) C(v, a, { obj: o }); }); });
      if (ok('V', 'open')) nps.place.forEach(o => { if (o.n === 'gate') C('open', a, { obj: o }); });
      if (ok('V', 'sing')) C('sing', a, {});
      if (ok('V', 'ring')) nps.thing.concat(nps.place).forEach(o => { if (o.n === 'bell' || o.n === 'tower') C('ring', a, { obj: o }); });
    });
    if (ok('V', 'wait') && ok('P', 'until')) ['night', 'day'].forEach(t => { if (ok('N', t)) out.push({ verb: 'wait', agent: null, obj: null, dest: null, dir: null, count: 0, again: 1, neg: false, pol: null, before: false, until: { n: t, cls: 'time', mods: [] } }); });
    // "everyone but …": a plural order and a negated one
    if (ok('P', 'not')) {
      const pls = agents.filter(a => a.pl), ones = agents.filter(a => !a.pl && !a.dual);
      out.slice().forEach(c => { if (!c.agent || !c.agent.pl) return; ones.concat(pls).forEach(x => { if (x !== c.agent) out.push({ neg2: Object.assign({}, c, { verb: c.verb, neg: true, agent: x, obj: null, dest: null, dir: null, count: 0, until: null, pol: pol(x) }), main: c }); }); });
    }
    // "if": what is hidden may be here or there
    if (ok('P', 'if')) {
      const hid = ents(W).filter(e => e.hid);
      if (hid.length) {
        const conds = [];
        hid.forEach(e => { const noun = e.cls === 'folk' ? 'folk' : e.kind; if (!ok('N', noun)) return; nps.place.forEach(p => conds.push({ np: { n: noun, cls: clsOf(noun), mods: [], pl: false, dual: false, cnt: 0, rel: null }, place: p })); });
        out.slice().forEach(c => { if (c.verb && !c.neg2 && !c.cond) conds.forEach(cd => out.push(Object.assign({}, c, { cond: cd }))); });
      }
    }
    return out;
  }
  const meaningOf = c => (c.neg2 ? [c.main, c.neg2] : [c]);
  const parsed = c => Object.assign({ err: [], stray: [], toks: [], nps: [] }, c, { agent: c.agent && Object.assign({ toks: [] }, c.agent), obj: c.obj, dest: c.dest });
  const hashW = W => W.order.map(id => { const e = W.ents[id]; return e.pos + (e.by || '') + (e.z ? 'z' : '') + (e.sunk ? 's' : ''); }).join(',') + W.open.join('') + W.bridge.join('') + W.time + W.fall.join('');
  function solve(L, sc, known, o) {
    o = o || {};
    const n = variants(sc), W0s = []; for (let v = 0; v < n; v++) W0s.push(world(sc, v));
    const goalN = s => s.reduce((a, W) => a + preds(sc.goal).filter(p => holds(W, p)).length, 0), full = preds(sc.goal).length * n;
    const npc = x => (x ? 1 + x.mods.length + (x.pl || x.dual ? 2 : 0) + (x.cnt ? 1 : 0) + (x.rel ? 2 : 0) + (x.cls === 'place' ? 0 : 0) : 0);
    const cost = c => meaningOf(c).reduce((a, m) => a + 1 + npc(m.agent) + npc(m.obj) + (m.dest ? 1 + npc(m.dest) + (m.dest.cls === 'place' ? 0 : 3) : 0) + (m.dir ? 1 : 0) + (m.count ? 1 : 0) + (m.until ? 2 : 0) + (m.cond ? 4 : 0) + (m.neg ? 1 : 0), 0);
    const cand = candidates(L, sc, known, W0s[0]).map(c => [cost(c), c]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    let beam = [{ Ws: W0s, path: [] }], seen = new Set([W0s.map(hashW).join('|')]), tried = 0;
    const depth = o.depth || 3, width = o.width || 40;
    for (let d = 0; d < depth; d++) {
      const next = [];
      for (const b of beam) {
        for (const c of cand) {
          const ms = meaningOf(c).map(parsed);
          if (b.path.length && ms.some(m => m.neg)) continue;          // a "not" goes with the first order only (it holds for all)
          tried++;
          const Ws = b.Ws.map(W => act(W, ms, L).W), k = Ws.map(hashW).join('|');
          if (seen.has(k)) continue; seen.add(k);
          const path = b.path.concat(ms), sc2 = goalN(Ws);
          if (sc2 === full) {
            let toks; try { toks = say(L, path); } catch (e) { continue; }
            if (toks.some(t => known.indexOf(t) < 0)) continue;
            const r = trySentence(L, sc, toks);
            if (r.ok) return { toks, clauses: path, tried };
          }
          next.push({ Ws, path, s: sc2 });
        }
      }
      next.sort((a, b) => b.s - a.s);
      beam = next.slice(0, width);
      if (!beam.length) break;
    }
    return { toks: null, tried };
  }

  // =========================================================================
  // What is kept: progress, stars, the notebook (guesses), wishes; and how two devices meet
  // =========================================================================
  const okId = s => typeof s === 'string' && /^[a-z0-9-]{1,16}$/i.test(s);
  function clean(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const o = { at: 0, st: {}, wish: {}, gl: {}, end: '', seen: {}, err: {} };
    o.at = Math.max(0, Math.floor(+raw.at) || 0);
    Object.keys(raw.st || {}).forEach(k => { if (okId(k)) o.st[k] = K.clamp(raw.st[k] | 0, 1, 3); });
    Object.keys(raw.wish || {}).forEach(k => { if (okId(k) && raw.wish[k]) o.wish[k] = 1; });
    Object.keys(raw.err || {}).forEach(k => { if (okId(k) && +raw.err[k] > 0) o.err[k] = Math.min(9999, raw.err[k] | 0); });
    if (typeof raw.end === 'string' && /^[a-z]{0,12}$/.test(raw.end)) o.end = raw.end;
    Object.keys(raw.gl || {}).forEach(l => {
      if (!okId(l) || !raw.gl[l] || typeof raw.gl[l] !== 'object') return;
      const m = {};
      Object.keys(raw.gl[l]).forEach(t => {
        const g = raw.gl[l][t];
        if (typeof t !== 'string' || t.length > 16 || !g || typeof g !== 'object') return;
        const x = { t: typeof g.t === 'string' ? g.t.slice(0, 40) : '', k: typeof g.k === 'string' && /^[a-z]{1,10}$/.test(g.k) ? g.k : '', u: +g.u > 0 ? +g.u : 0 };
        if (x.t || x.k || x.u) m[t] = x;
      });
      o.gl[l] = m;
    });
    Object.keys(raw.seen || {}).forEach(k => { if (okId(k) && raw.seen[k]) o.seen[k] = 1; });
    return o;
  }
  function merge(a, b) {
    const o = clean(a), y = clean(b);
    o.at = Math.max(o.at, y.at);
    Object.keys(y.st).forEach(k => { o.st[k] = Math.max(o.st[k] || 0, y.st[k]); });
    Object.keys(y.wish).forEach(k => { o.wish[k] = 1; });
    Object.keys(y.seen).forEach(k => { o.seen[k] = 1; });
    Object.keys(y.err).forEach(k => { o.err[k] = Math.max(o.err[k] || 0, y.err[k]); });
    const rank = e => ['', 'quiet', 'home', 'speak'].indexOf(e);
    if (rank(y.end) > rank(o.end)) o.end = y.end;
    Object.keys(y.gl).forEach(l => { const m = o.gl[l] = o.gl[l] || {}; Object.keys(y.gl[l]).forEach(t => { const g = y.gl[l][t]; if (!m[t] || g.u > m[t].u || (g.u === m[t].u && (g.t + g.k) > (m[t].t + m[t].k))) m[t] = g; }); });
    return o;
  }

  // A guess is right when it names the meaning: a sticker of it, or one of its words.
  const SAYS = {
    folk: 'folk person people one creature someone villager nib who body', stone: 'stone rock boulder', lamb: 'lamb sheep', lamp: 'lamp lantern light', basket: 'basket', jar: 'jar pot', bell: 'bell', log: 'log wood trunk', key: 'key', pear: 'pear fruit',
    well: 'well', hut: 'hut house home cottage', tree: 'tree', pen: 'pen fold sheepfold', gate: 'gate door', river: 'river water stream', ford: 'ford crossing shallows', bridge: 'bridge', mill: 'mill', kiln: 'kiln oven furnace', stall: 'stall stand market', tower: 'tower belltower', cave: 'cave', ledge: 'ledge cliff shelf', dock: 'dock pier jetty', field: 'field meadow', shed: 'shed', ridge: 'ridge top hilltop', reeds: 'reeds rushes grass', shrine: 'shrine altar', arch: 'arch', cart: 'cart wagon', shaft: 'shaft pit hole', pool: 'pool pond',
    big: 'big large tall great', small: 'small little tiny child young', red: 'red', blue: 'blue', yellow: 'yellow', green: 'green', hat: 'hat hatted',
    go: 'go walk move goes', carry: 'carry take bring fetch hold', push: 'push shove', wake: 'wake awaken', open: 'open unlock toggle', swap: 'swap switch trade exchange', follow: 'follow', wait: 'wait stay', sing: 'sing song', ring: 'ring',
    left: 'left west', right: 'right east', to: 'to toward towards at into', and: 'and then also', not: 'not no dont don’t never', pl: 'plural many all several s', if: 'if when', until: 'until till', rel: 'who that which at', hi: 'polite honorific elder respect sir madam', lo: 'familiar young kid child informal', ctx: 'again small',
    agent: 'doer subject agent who does', obj: 'object thing done to target', dest: 'to toward destination place', dual: 'two both pair dual', af: 'folk class creature', at: 'thing class object', before: 'first before earlier past', night: 'night dark evening', day: 'day morning light', base: 'six'
  };
  for (let v = 1; v <= 5; v++) SAYS[v] = ['', 'one 1', 'two 2', 'three 3', 'four 4', 'five 5'][v];
  function right(L, tok, g) {
    const e = lexOf(L)[tok]; if (!e || !g) return false;
    const m = String(e.m);
    if (g.k && g.k === m) return true;
    const words = (g.t || '').toLowerCase().replace(/[^a-z0-9’' ]+/g, ' ').split(/\s+/).filter(Boolean);
    const want = (SAYS[m] || m).split(' ');
    return words.some(w => want.indexOf(w) >= 0 || want.indexOf(w.replace(/s$/, '')) >= 0);
  }

  const Game = { THINGS, PLACES, MODS, clsOf, lexOf, parse, say, world, variants, act, holds, reached, trySentence, candidates, solve, clean, merge, right, SAYS, preds, passable };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  window.__linguistGame = Game;
})();
