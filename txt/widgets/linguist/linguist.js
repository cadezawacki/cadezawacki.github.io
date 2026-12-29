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
        const np = { n: w.m, cls: w.cls, mods: G.adj === 'before' ? pend.map(p => p.m) : [], pl: !!w.dup, dual: false, cnt: 0, rel: null, role: null, toks: w.ii.slice(), at: k };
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
    if ((l === 'river' || l === 'shaft' || l === 'pool' || (l === 'ford' && W.time !== 'night')) && !W.bridge[p]) return false;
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
    const snap = () => ({ e: W.order.map(id => { const e = W.ents[id]; return [e.pos, e.by, e.z ? 1 : 0, e.sunk ? 1 : 0, e.hid ? 1 : 0]; }), open: W.open.slice(), bridge: W.bridge.slice(), fall: W.fall.slice(), time: W.time });
    let ci = -1;
    const step = (k, who, o) => { steps.push(Object.assign({ k, who: who || [], c: ci, snap: snap() }, o || {})); };
    const move = (e, p) => { e.pos = p; e.held.forEach(h => { W.ents[h].pos = p; }); };
    const reveal = () => { ents(W).forEach(e => { if (e.hid && (e.by || ents(W).some(f => f.cls === 'folk' && f.pos === e.pos))) { e.hid = false; step('reveal', [e.id]); } }); };
    // one walk, spot by spot; stops before what it can't enter. → 'ok' | 'there' (stands by it) | 'blocked'
    function walk(e, t, many) {
      const d = Math.sign(t - e.pos); let r = 'ok';
      while (e.pos !== t) { const nx = e.pos + d; if (!passable(W, nx, e)) { r = nx === t ? 'there' : 'blocked'; break; } const was = e.pos; move(e, nx); if (!many) trail(e, was, 0); }
      if (!many) after([e.id]);
      return r;
    }
    // a follower keeps one step behind its leader, spot by spot (so a lamp ahead still lights its way)
    function trail(l, p, n) {
      if (n > 6) return;
      Object.keys(W.follow).forEach(f => { const e = W.ents[f]; if (!e || W.follow[f] !== l.id || e.pos === p || e.z) return; const d = Math.sign(p - e.pos), nx = e.pos + d; if (Math.abs(p - e.pos) > 0 && passable(W, nx, e)) { const was = e.pos; move(e, nx); trail(e, was, n + 1); } });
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
        if (v === 'wake') {
          for (const y of r.list) {
            if (y.spot != null) continue;
            if (y.id === e.id) { step('shrug', [e.id], { why: 'self' }); continue; }
            if (y.cls !== 'folk') { walkTo(e, y.pos); step('poke', [e.id], { what: [y.id] }); continue; }
            if (Math.abs(y.pos - e.pos) > 0 && walkTo(e, y.pos) === 'blocked') return;
            if (y.z) { y.z = false; step('wake', [e.id, y.id]); } else step('startle', [e.id, y.id]);
          }
          return;
        }
        if (x.spot != null) { walkTo(e, x.spot); step('puzzle', [e.id]); return; }
        if (x.id === e.id) { step('shrug', [e.id], { why: 'self' }); return; }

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
        if ((l === 'river' || l === 'ford' || l === 'shaft' || l === 'pool') && !W.bridge[nx] && (x.kind === 'stone' || x.kind === 'log')) { const old = x.pos; x.pos = nx; x.sunk = true; W.bridge[nx] = x.id; there.forEach(e => move(e, old)); step('splash', there.map(e => e.id), { what: [x.id] }); after(there.map(e => e.id)); break; }
        const keep = x.pos; x.pos = -99;                          // out of its own way while asking if the next spot is free
        const ok = passable(W, nx, null) || (W.dark[nx] && passable(Object.assign({}, W, { dark: [] }), nx, null));
        x.pos = keep;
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
    else if (w[0] === 'bridged') r = (w[1] ? placeAt(W, w[1]) : ['river', 'ford', 'shaft', 'pool'].reduce((a, k) => a.concat(placeAt(W, k)), [])).some(p => W.bridge[p]);
    else if (w[0] === 'sunk') r = !!E(w[1]) && E(w[1]).sunk;
    else if (w[0] === 'clear') r = !W.fall.some(Boolean);
    else if (w[0] === 'free') r = !!E(w[1]) && !E(w[1]).by;
    else if (w[0] === 'count') { const ps = spot(w[2]); r = ents(W).filter(e => e.kind === w[1] && !e.sunk && !e.by && ps.indexOf(e.pos) >= 0).length === +w[3]; }
    return neg ? !r : r;
  }
  const preds = s => (s || '').split(';').map(x => x.trim()).filter(Boolean);
  const goalOf = (sc, v) => (sc.goals ? sc.goals[Math.min(v || 0, sc.goals.length - 1)] : sc.goal);    // a goal per possible world, when it depends
  const reached = (W, goal) => preds(goal).every(p => holds(W, p));
  // A sentence in a scene: every possible world (what is hidden may be here or there) must reach the goal.
  function trySentence(L, sc, toks) {
    const cs = parse(L, toks), n = variants(sc), runs = [];
    for (let v = 0; v < n; v++) { const W0 = world(sc, v), r = act(W0, cs, L); runs.push({ W0, W: r.W, steps: r.steps, ok: reached(r.W, goalOf(sc, v)), wish: sc.wish ? reached(r.W, sc.wish) : false }); }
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
      ['wake', 'swap', 'follow'].forEach(v => { if (ok('V', v)) nps.folk.concat(v === 'wake' ? [] : nps.thing).forEach(o => { if (v === 'wake' || (!o.pl && !o.dual)) C(v, a, { obj: o }); }); });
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
  const hashW = W => W.order.map(id => { const e = W.ents[id]; return e.pos + (e.by || '') + (e.z ? 'z' : '') + (e.sunk ? 's' : ''); }).join(',') + W.open.join('') + W.bridge.join('') + W.time + W.fall.join('') + JSON.stringify(W.follow);
  function solve(L, sc, known, o) {
    o = o || {};
    const n = variants(sc), W0s = []; for (let v = 0; v < n; v++) W0s.push(world(sc, v));
    const goalN = s => s.reduce((a, W, v) => a + preds(goalOf(sc, v)).filter(p => holds(W, p)).length, 0), full = W0s.reduce((a, W, v) => a + preds(goalOf(sc, v)).length, 0);
    // how promising a state is: goals met first, then how near the goal things are, then bridges and open gates
    const near = s => s.reduce((a, W, v) => {
      let d = 0;
      preds(goalOf(sc, v)).forEach(p => { const w = p.split(/\s+/), e = W.ents[w[1]]; if ((w[0] !== 'at' && w[0] !== 'on') || !e) return; const ts = /^#\d+$/.test(w[2]) ? [+w[2].slice(1)] : W.ents[w[2]] ? [W.ents[w[2]].pos] : placeAt(W, w[2]); if (ts.length) d += Math.min.apply(null, ts.map(t => Math.abs(t - e.pos))); });
      return a - d * 2 + W.bridge.filter(Boolean).length * 5 + W.open.filter(Boolean).length * 3 + ents(W).filter(e => e.held.length).length;
    }, 0);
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
          const path = b.path.concat(ms), g2 = goalN(Ws), sc2 = g2 * 100 + near(Ws);
          if (g2 === full) {
            let toks; try { toks = say(L, path); } catch (e) { continue; }
            if (toks.some(t => known.indexOf(t) < 0)) { if (o.debug) o.debug(toks, null); continue; }
            const r = trySentence(L, sc, toks);
            if (o.debug) o.debug(toks, r);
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
    agent: 'doer subject agent who does', obj: 'object thing done to target', dest: 'to toward destination place', dual: 'two both pair dual', af: 'folk class creature', at: 'thing class object', before: 'first before earlier past', night: 'night dark evening', day: 'day morning light', base: 'six hand'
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

  // The errand of the day: a small made-up world in a language already learned, and a goal that a sentence of two
  // clauses reaches (found by acting out a random one, so it can always be done).
  function errand(S, day, langs) {
    const r = K.rng('linguist-errand:' + day), lang = r.pick(langs), L = S.L[lang];
    const mine = (S.list || S.scenes).filter(sc => sc.lang === lang), known = mine[mine.length - 1].known || mine.reduce((k, sc) => { (sc.demos || []).forEach(d => d.split(' ').forEach(t => { if (k.indexOf(t) < 0) k.push(t); })); return k; }, []);
    const lands = Object.keys(L.w).filter(t => { const e = lexOf(L)[t]; return e.c === 'N' && e.cls === 'place' && known.indexOf(t) >= 0 && ['river', 'ford', 'reeds', 'gate', 'shaft', 'pool', 'dock'].indexOf(e.m) < 0; }).map(t => lexOf(L)[t].m);
    const things = Object.keys(L.w).filter(t => { const e = lexOf(L)[t]; return e.c === 'N' && e.cls === 'thing' && known.indexOf(t) >= 0 && e.m !== 'stone'; }).map(t => lexOf(L)[t].m);
    const mods = Object.keys(L.w).filter(t => { const e = lexOf(L)[t]; return e.c === 'A' && known.indexOf(t) >= 0; }).map(t => lexOf(L)[t].m);
    for (let tries = 0; tries < 40; tries++) {
      const n = 6 + r.int(3), set = Array(n).fill('.'), picks = r.shuffle(lands.slice()).slice(0, Math.min(3, lands.length));
      picks.forEach((l, i) => { set[Math.min(n - 1, i * 3 + r.int(2))] = l; });
      const cols = r.shuffle(['red', 'blue', 'yellow', 'green'].filter(c => mods.indexOf(c) >= 0)), es = [];
      const nf = 2 + r.int(2);
      for (let i = 0; i < nf; i++) es.push('f' + i + ' folk ' + (mods.indexOf('big') >= 0 ? (r() < 0.5 ? 'big' : 'small') : 'big') + ' ' + (cols[i % Math.max(1, cols.length)] || '') + ' @' + r.int(n));
      r.shuffle(things.slice()).slice(0, 2).forEach((t, i) => es.push('t' + i + ' ' + t + ' @' + r.int(n)));
      const sc = { id: 'e' + day.replace(/-/g, ''), lang, set: set.join(' '), ents: es.join('; '), known, items: [], title: 'Errand', ask: '' };
      const W = world(sc, 0), cand = candidates(L, sc, known, W).filter(c => !c.neg2 && !c.cond && c.verb !== 'wait' && (c.verb === 'carry' ? !!c.dest : true));
      if (cand.length < 5) continue;
      const a = r.pick(cand), b = r.pick(cand);
      let toks; try { toks = say(L, [a, b]); } catch (e) { continue; }
      if (toks.some(t => known.indexOf(t) < 0)) continue;
      const res = trySentence(L, Object.assign({}, sc, { goal: '' }), toks), Wz = res.runs[0].W, goal = [];
      W.order.forEach(id => { const e0 = W.ents[id], e1 = Wz.ents[id]; if (e1.pos !== e0.pos && !e1.by && !e1.sunk) goal.push((W.land[e1.pos] ? 'at ' + id + ' ' + W.land[e1.pos] : 'on ' + id + ' #' + e1.pos)); if (e1.z !== e0.z) goal.push((e1.z ? 'asleep ' : 'awake ') + id); });
      if (goal.length < 2) continue;
      sc.goal = goal.join('; ');
      if (reached(W, sc.goal)) continue;
      sc.ask = 'Make it look like the marks show.';
      sc.sol = toks.join(' ');
      return sc;
    }
    return { id: 'e0', lang, set: 'hut . . well', ents: 'f0 folk @0', known, items: [], goal: 'at f0 well', ask: 'Send the folk to the well.', title: 'Errand' };
  }

  const Game = { THINGS, PLACES, MODS, clsOf, lexOf, parse, say, world, variants, act, holds, reached, trySentence, candidates, solve, clean, merge, right, SAYS, preds, passable, errand, goalOf };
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
    const suf = tok[0] === '-', st = (STY[lang] || STY.tup);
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
    // Mbeli: knots on a market string; numbers are counted out in beads
    mbe: {
      word(ps) {
        const w = 6 + ps.length * 11, out = [{ d: `M1 16 L${w - 1} 16` }];
        ps.forEach((p, i) => {
          const x = 8.5 + i * 11, r = [4.5, 5.5, 3.6][p.ci % 3], k = p.ci % 4;
          out.push({ d: `M${x - r} 16 a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0` });
          if (k === 1) out.push({ d: `M${x - r - 1.5} 16 a${r + 1.5} ${r + 1.5} 0 0 0 ${2 * r + 3} 0` });
          if (k === 2) out.push({ d: `M${x} ${16 - r} l0 -5 l3 -2` });
          if (k === 3) out.push({ d: `M${x} ${16 + r} l-3 6 M${x} ${16 + r} l3 6` });
          const dots = p.vi + 1; for (let j = 0; j < Math.min(dots, 3); j++) out.push({ d: `M${x - 2 + j * 2 - 0.9} 16 a0.9 0.9 0 1 0 1.8 0 a0.9 0.9 0 1 0 -1.8 0`, fill: 1 });
          if (p.ci === 12) out.push({ d: `M${x} 4 m-1.5 0 a1.5 1.5 0 1 0 3 0 a1.5 1.5 0 1 0 -3 0` });
          if (p.z) out.push({ d: `M${x + r} 16 l3 -4` });
        });
        return { w, p: out };
      },
      suf() { return { w: 8, p: [{ d: 'M1 16 L7 16' }, { d: 'M4 20 m-1.6 0 a1.6 1.6 0 1 0 3.2 0 a1.6 1.6 0 1 0 -3.2 0', fill: 1 }] }; },
      num(n) {
        if (n === 'base') return { w: 20, p: [{ d: 'M1 16 L19 16' }, { d: 'M10 16 m-7 0 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0' }, { d: 'M10 9 L10 23 M3 16 L17 16' }] };
        const out = [{ d: `M1 16 L${8 + n * 5} 16` }];
        for (let j = 0; j < n; j++) out.push({ d: `M${6 + j * 5 - 2.2} 16 a2.2 2.2 0 1 0 4.4 0 a2.2 2.2 0 1 0 -4.4 0`, fill: 1 });
        return { w: 9 + n * 5, p: out };
      }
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
    // The Hush: signs drawn as the hand makes them
    hush: {
      word(ps, tok) {
        const parts = tok.split('-'), shape = parts[0], mo = parts[1] || '', out = [];
        const FING = { fist: 0, one: 2, point: 2, two: 6, three: 14, four: 30, flat: 31, palm: 31, palms: 31, cup: 31, thumb: 1, hook: 2, pinch: 3, c: 31, horn: 18, wide: 31, open: 31, lip: 2, head: 31, ear: 2, wrist: 0, arms: 31, finger: 2 }[shape];
        const m = FING == null ? (K.hash(shape) % 31) + 1 : FING, curl = shape === 'cup' || shape === 'c' || shape === 'hook';
        out.push({ d: 'M9 17 Q9 13 12 13 L20 13 Q23 13 23 17 L23 24 Q23 29 18 29 L14 29 Q9 29 9 24 Z' });
        [11.5, 15, 18.5, 22].forEach((x, j) => {
          const up = m & (2 << j), len = up ? (j === 1 ? 10 : j === 3 ? 6 : 8.5) : 2.5;
          out.push({ d: curl && up ? `M${x - 0.5} 13 Q${x - 0.5} ${13 - len} ${x + 2.5} ${13 - len + 2}` : `M${x - 0.5} 13 L${x - 0.5} ${13 - len}` });
        });
        out.push({ d: m & 1 ? 'M9 20 L4 14' : 'M9 20 L7 18.5' });
        if (shape === 'pinch') out.push({ d: 'M4 14 Q8 6 11 5' });
        const A = {
          walk: 'M3 31 l3 -2 l2 2 l3 -2', lift: 'M28 26 L28 10 M25 13 L28 9.5 L31 13', out: 'M24 6 L31 6 M28 3 L31 6 L28 9', down: 'M28 8 L28 24 M25 21 L28 24.5 L31 21',
          circle: 'M28 4 a3 3 0 1 1 -0.1 0', shake: 'M2 6 l3 -2 l0 4 l3 -2', still: 'M26 4 L31 4 M26 7 L31 7', tap: 'M27 3 l2 2 M31 3 l-2 2', glow: 'M28 2 l0 3 M24 5 l2 2 M32 5 l-2 2',
          knock: 'M26 3 l4 4 M30 3 l-4 4', swing: 'M24 3 Q28 9 32 3', cut: 'M2 9 L31 9', part: 'M24 5 l-3 0 M28 5 l3 0', pull: 'M31 6 L24 6 M27 3 L24 6 L27 9', wave: 'M24 6 q2 -3 4 0 q2 3 4 0',
          left: 'M8 4 L1 4 M4 1 L1 4 L4 7', right: 'M24 4 L31 4 M28 1 L31 4 L28 7', up: 'M27 10 L27 2 M24 5 L27 2 L30 5', eye: 'M24 4 q3 -3 6 0 q-3 3 -6 0', mouth: 'M24 5 q3 3 6 0', twice: 'M25 3 l0 4 M28 3 l0 4'
        }[mo];
        if (A) out.push({ d: A });
        return { w: 32, p: out };
      },
      suf() { return { w: 12, p: [{ d: 'M2 16 L10 16' }] }; },
      num() { return { w: 32, p: [] }; }
    }
  };
  const svgOf = (gl, h, cls) => `<svg class="${cls || 'lg-gy'}" viewBox="0 0 ${gl.w} 32" width="${Math.round(gl.w * h / 32)}" height="${h}" aria-hidden="true">` + gl.p.map(x => `<path d="${x.d}"${x.fill ? ' class="f"' : ''}/>`).join('') + '</svg>';

  // Stickers: pictures to put beside a word instead of (or with) writing
  const STK = {
    folk: 'M12 4a5 5 0 0 1 5 5v6a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3V9a5 5 0 0 1 5-5zM10 10h.01M14 10h.01M9 18l-1 3M15 18l1 3',
    stone: 'M4 18c0-6 4-10 9-10s7 4 7 8-2 4-8 4-8 0-8-2z', lamb: 'M6 14a3 3 0 0 1 3-4 3 3 0 0 1 6 0 3 3 0 0 1 3 4 3 3 0 0 1-3 4H9a3 3 0 0 1-3-4zM8 18v3M16 18v3M17 12h3',
    lamp: 'M9 7h6l1 3v7l-1 2H9l-1-2v-7zM12 3v4M10 13h4', basket: 'M4 11h16l-2 9H6zM7 11a5 5 0 0 1 10 0M8 15h8', jar: 'M9 4h6M10 4v3c-3 1-4 4-4 7 0 4 3 6 6 6s6-2 6-6c0-3-1-6-4-7V4', bell: 'M6 17c1-2 1-5 1-7a5 5 0 0 1 10 0c0 2 0 5 1 7zM5 17h14M12 17v3',
    log: 'M4 9h14a3 3 0 0 1 0 6H4zM4 9a3 3 0 0 0 0 6', key: 'M8 12m-4 0a4 4 0 1 0 8 0 4 4 0 1 0-8 0M12 12h9M18 12v3M21 12v3', pear: 'M12 5c0 3 4 5 4 10a4 4 0 0 1-8 0c0-5 4-7 4-10zM12 5l2-2',
    well: 'M5 11h14M7 11v9h10v-9M5 11l7-6 7 6M12 11v4', hut: 'M4 11l8-7 8 7M6 10v10h12V10M10 20v-5h4v5', tree: 'M12 21v-6M12 15a6 6 0 1 1 0-11 6 6 0 0 1 0 11z', pen: 'M3 9v11M9 9v11M15 9v11M21 9v11M3 12h18M3 17h18',
    gate: 'M4 5v15M20 5v15M4 9h16M4 15h16M7 9l3 6', river: 'M3 9q3-3 6 0t6 0 6 0M3 15q3-3 6 0t6 0 6 0', ford: 'M3 14q3-3 6 0t6 0 6 0M6 18h3M14 18h3', bridge: 'M3 15q9-8 18 0M3 15h18M7 12v3M12 10v5M17 12v3',
    mill: 'M5 20V9h8v11M17 13m-4 0a4 4 0 1 0 8 0 4 4 0 1 0-8 0M17 9v8M13 13h8', kiln: 'M4 20c0-8 3-12 8-12s8 4 8 12zM10 20v-4h4v4M15 8V4h3v6', stall: 'M4 8h16l-1 4H5zM6 12v8M18 12v8M8 4h8l4 4H4z', tower: 'M9 21V7h6v14M8 7l4-4 4 4M12 11v2',
    cave: 'M3 20c0-9 4-14 9-14s9 5 9 14M8 20c0-5 2-8 4-8s4 3 4 8', ledge: 'M3 20V10h7l2-4h9v14M3 10h7', dock: 'M3 12h18M6 12v8M12 12v8M18 12v8M3 18q3-2 6 0t6 0 6 0', field: 'M3 17q9-6 18 0M7 15v-3M12 13v-3M17 15v-3',
    shed: 'M4 10l8-5 8 5v10H4zM9 20v-6h6v6', ridge: 'M2 19l7-10 4 5 3-3 6 8z', reeds: 'M6 21V9M10 21V6M14 21V8M18 21V11M10 6l-2-2M14 8l2-2', shrine: 'M5 8h14M7 8v12M17 8v12M4 5h16M10 14h4', arch: 'M5 21V11a7 7 0 0 1 14 0v10M8 21V12a4 4 0 0 1 8 0v9',
    cart: 'M4 8h14l-2 7H6zM8 18m-2 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0M15 18m-2 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0', shaft: 'M5 6h14M7 6v14h10V6M7 13h10', pool: 'M12 15m-8 0a8 4 0 1 0 16 0 8 4 0 1 0-16 0M8 15h8',
    big: 'M4 20V4h16v16zM8 8h8v8H8z', small: 'M10 14h4v4h-4zM4 20h16', red: 'M12 12m-6 0a6 6 0 1 0 12 0 6 6 0 1 0-12 0M10 10h.01M14 13h.01M10 15h.01', blue: 'M12 12m-6 0a6 6 0 1 0 12 0 6 6 0 1 0-12 0M7 10h10M6 13h12M7 16h10', yellow: 'M12 12m-6 0a6 6 0 1 0 12 0 6 6 0 1 0-12 0M7 13l2-3 2 3 2-3 2 3 2-3',
    green: 'M12 12m-6 0a6 6 0 1 0 12 0 6 6 0 1 0-12 0M9 9l6 6M15 9l-6 6', hat: 'M8 15V6h8v9M4 15h16M8 12h8',
    go: 'M5 17h10M12 13l4 4-4 4M6 7m-2 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0', carry: 'M8 6h8v5H8zM6 20l3-7h6l3 7M12 11v2', push: 'M4 20l5-8M9 12l3 2M13 8h7v10h-7z', wake: 'M5 12q7-8 14 0q-7 8-14 0M12 12m-2 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0M12 3v2M5 5l2 2M19 5l-2 2',
    open: 'M4 4v16M4 4l9 3v16l-9-3M16 12h5M19 9l3 3-3 3', swap: 'M4 8h14M15 5l3 3-3 3M20 16H6M9 13l-3 3 3 3', follow: 'M4 16m-2 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0M12 12m-2 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0M20 8m-2 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0', wait: 'M12 12m-8 0a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 7v5l3 2',
    sing: 'M9 17V6l9-2v11M9 17m-2 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0M18 15m-2 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0', ring: 'M7 16c1-2 1-4 1-6a4 4 0 0 1 8 0c0 2 0 4 1 6zM6 16h12M3 8q-1 4 1 7M21 8q1 4-1 7',
    left: 'M20 12H4M10 6l-6 6 6 6', right: 'M4 12h16M14 6l6 6-6 6', to: 'M3 12h11M10 8l4 4-4 4M16 5h5v14h-5', and: 'M12 5v14M5 12h14', not: 'M12 12m-8 0a8 8 0 1 0 16 0 8 8 0 1 0-16 0M6 18L18 6', pl: 'M6 12h.01M12 12h.01M18 12h.01M6 17h.01M12 17h.01M18 17h.01',
    dual: 'M8 12m-2.5 0a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M16 12m-2.5 0a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0', if: 'M12 3l9 9-9 9-9-9zM10 10a2 2 0 1 1 3 2c-1 .5-1 1-1 2M12 17h.01', until: 'M3 12h13M12 8l4 4-4 4M19 5v14', rel: 'M5 12h7M9 8l3 4-3 4M17 12m-3 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
    hi: 'M5 19c2-6 4-9 7-9s5 3 7 9M12 10V6M9 6h6', lo: 'M8 15m-2 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0M14 17q3-6 6 0', again: 'M5 12a7 7 0 1 1 2 5M5 18v-6h6', agent: 'M12 7m-3 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0M6 21c0-5 3-8 6-8s6 3 6 8M17 5l3-2', obj: 'M6 8h12v12H6zM12 3v3M10 5l2 2 2-2',
    before: 'M4 12h4M10 8v8M14 12h6M20 9v6', night: 'M16 4a8 8 0 1 0 4 13 6 6 0 0 1-4-13z', day: 'M12 12m-4 0a4 4 0 1 0 8 0 4 4 0 1 0-8 0M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2'
  };
  const STK_LABEL = { folk: 'folk', pl: 'many', dual: 'two', hi: 'polite', lo: 'familiar', rel: 'who is at', agent: 'doer', obj: 'done to', before: 'first', until: 'until', if: 'if', not: 'not', and: 'and', to: 'to', again: 'again' };
  const STK_ORDER = ['folk', 'stone', 'lamb', 'lamp', 'basket', 'jar', 'bell', 'log', 'key', 'pear', 'well', 'hut', 'tree', 'pen', 'gate', 'river', 'ford', 'bridge', 'mill', 'kiln', 'stall', 'tower', 'cave', 'ledge', 'dock', 'field', 'shed', 'ridge', 'reeds', 'shrine', 'arch', 'cart', 'shaft', 'pool',
    'big', 'small', 'red', 'blue', 'yellow', 'green', 'hat', 'go', 'carry', 'push', 'wake', 'open', 'swap', 'follow', 'wait', 'sing', 'ring', 'left', 'right', 'night', 'day', 'to', 'and', 'not', 'pl', 'dual', 'again', 'if', 'until', 'rel', 'hi', 'lo', 'agent', 'obj', 'before'];
  const stkSvg = (k, cls) => `<svg class="${cls || 'lg-st'}" viewBox="0 0 24 24" aria-hidden="true"><path d="${STK[k] || ''}"/></svg>`;

  // =========================================================================
  // Voices: babble from the syllables, two formants on a buzzing source (WebAudio, from a tap)
  // =========================================================================
  const FORM = { a: [800, 1250], e: [500, 1900], i: [320, 2300], o: [480, 900], u: [350, 700] };
  function babble(text, o) {
    const a = K.audio(); if (!a) return 0;
    o = o || {};
    const toks = text.split(' ').filter(Boolean), base = o.pitch || 210, t0 = a.currentTime + 0.03, len = 0.12 / (o.fast || 1);
    let t = t0;
    const out = a.createGain(); out.gain.value = o.loud || 0.5; out.connect(a.destination);
    toks.forEach((tok, wi) => {
      syl(tok).forEach((s, si) => {
        const p = sylParts(s), f = FORM[p.v[0]] || FORM.a, pitch = base * (1 + 0.06 * Math.sin(wi * 1.7 + si)) * (si === 0 ? 1.06 : 0.97);
        try {
          const src = a.createOscillator(); src.type = 'sawtooth';
          src.frequency.setValueAtTime(pitch, t); src.frequency.linearRampToValueAtTime(pitch * 0.92, t + len);
          const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
          const b1 = a.createBiquadFilter(), b2 = a.createBiquadFilter(); b1.type = b2.type = 'bandpass'; b1.frequency.value = f[0] * (o.size || 1); b2.frequency.value = f[1] * (o.size || 1); b1.Q.value = 6; b2.Q.value = 9;
          src.connect(b1); src.connect(b2); b1.connect(g); b2.connect(g); g.connect(out);
          src.start(t); src.stop(t + len + 0.02);
          if (p.c) {                                            // the consonant: a breath before the vowel
            const n = a.createBufferSource(), buf = a.createBuffer(1, Math.floor(a.sampleRate * 0.03), a.sampleRate), d = buf.getChannelData(0);
            for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
            n.buffer = buf; const ng = a.createGain(), nf = a.createBiquadFilter(); nf.type = 'highpass'; nf.frequency.value = 'sz'.indexOf(p.c[0]) >= 0 ? 4000 : 1600; ng.gain.value = 0.05;
            n.connect(nf); nf.connect(ng); ng.connect(out); n.start(t);
          }
        } catch (e) {}
        t += len * 1.05;
      });
      t += len * 0.6;
    });
    return t - t0;
  }

  // =========================================================================
  // The look of each place: paper colors, day and night
  // =========================================================================
  const LOOK = {
    tup: { sky: ['#f6ecd2', '#dbe8d4'], hills: ['#b9cf98', '#98bb7c', '#7aa364'], ground: '#cbbb8e', path: '#e8dbb4', water: '#7fb3cf', accent: '#c9583f' },
    wen: { sky: ['#e8f0ee', '#cfe0e3'], hills: ['#a9c3c4', '#89aab0', '#6f939b'], ground: '#bdb59b', path: '#ddd4b8', water: '#5f9fc2', accent: '#3d6f8f' },
    ash: { sky: ['#f6e2c8', '#efcfae'], hills: ['#dba57d', '#c48659', '#a96b44'], ground: '#c99b74', path: '#e3c09a', water: '#7fa9bf', accent: '#a5482c' },
    mbe: { sky: ['#f8edc4', '#f1dca2'], hills: ['#cfc271', '#b3ab55', '#97953f'], ground: '#d6bf8b', path: '#ecdcae', water: '#76aac4', accent: '#b5762a' },
    hol: { sky: ['#ebe6ef', '#d9d1e3'], hills: ['#b5abc4', '#988ea9', '#7c7290'], ground: '#bbb1a3', path: '#d9cfc0', water: '#7ea4c6', accent: '#6c4f8f' },
    hush: { sky: ['#4a4239', '#3a332c'], hills: ['#5d544a', '#6a6054', '#786d5f'], ground: '#7a6f60', path: '#8e8270', water: '#4f7d93', accent: '#e0a84a' }
  };
  const NIGHT = '#1f2643', INK = '#2a2622';
  const FOLK = { red: '#e0634e', blue: '#4f86c8', yellow: '#efc14b', green: '#66ad62', none: '#eadfc6' };
  const ease = k => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
  const lerp = (a, b, k) => a + (b - a) * k;
  function hexMix(a, b, t) { return K.mix ? K.mix(a, b, t) : a; }

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('linguist.css');
  const ID = 'linguist', STORY_URL = './txt/widgets/linguist/linguist-story.js';
  const STEP_TIME = { walk: 0, bump: 0, pick: 320, drop: 300, push: 420, splash: 700, open: 520, shut: 520, wake: 650, startle: 600, sing: 1000, ring: 1100, fall: 1100, time: 1300, reveal: 500, swap: 620, follow: 520, strain: 900, thud: 500,
    many: 950, none: 900, who: 950, two: 950, count: 900, puzzle: 900, shrug: 800, muddle: 950, wobble: 700, snore: 900, huff: 950, giggle: 950, ignore: 900, refuse: 800, nod: 600, yes: 650, skip: 700, poke: 600, sit: 600 };

  function prep(S) {
    if (S._prep) return S;
    S.list = S.scenes;
    const known = {}, seen = {};
    S.chap = [];
    S.list.forEach((sc, i) => {
      sc.i = i;
      sc.items = (sc.demos || []).map(d => (typeof d === 'string' ? { kind: 'demo', s: d } : Object.assign({ kind: 'demo' }, d))).concat((sc.lines || []).map(l => ({ kind: 'line', who: l[0], s: l[1] })));
      const k = known[sc.lang] = known[sc.lang] || [], s2 = seen[sc.lang] = seen[sc.lang] || [];
      sc.items.forEach(it => it.s.split(' ').forEach(t => { if (it.kind === 'demo' && k.indexOf(t) < 0) k.push(t); if (s2.indexOf(t) < 0) s2.push(t); }));
      sc.known = k.slice(); sc.seen = s2.slice();
      let c = S.chap[S.chap.length - 1];
      if (!c || c.lang !== sc.lang) { c = { lang: sc.lang, first: i, list: [] }; S.chap.push(c); }
      c.list.push(i); sc.ch = S.chap.length - 1; sc.no = c.list.length;
    });
    S._prep = true;
    return S;
  }

  function open() {
    let S = null, G = null;                                   // the story, the scene being played
    const F = K.panel({
      id: ID, title: '🗣️ Pocket Linguist', game: true, sound: true, size: [960, 720],
      html: `
        <div class="lg-top"><b class="lg-where"></b><span class="lg-ask"></span><span class="lg-dots"></span></div>
        <div class="ck-stage lg-stage"><canvas class="ck-hold" role="img"></canvas><div class="lg-card" hidden></div></div>
        <div class="lg-line" role="list"></div>
        <div class="lg-tray" role="list"></div>
        <div class="ck-bar"></div>`,
      head: [{ id: 'book', icon: 'book', title: 'Notebook', run: () => notebook() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => !S ? [] : [
        { label: 'Notebook', icon: 'book', run: () => notebook() },
        { label: 'Scenes', icon: 'grid', run: () => scenesSheet() },
        { label: 'Journal', icon: 'note', run: () => journal() },
        { label: D.state.at >= S.chap[0].list.length ? 'Errand of the day' : 'Errand of the day (after Tuppet)', icon: 'calendar', off: D.state.at < S.chap[0].list.length, run: () => startErrand() },
        G && G.errand ? { label: 'Back to the story', icon: 'left', run: () => startScene(Math.min(P.sc, S.list.length - 1)) } : null],
      help: `<p>The folk do <b>exactly</b> what a sentence says, no more and no less.</p>
        <p><b>Watch</b> them act out sentences. Tap a word to write what you think it means; your guesses show under every later sentence.</p>
        <p><b>Speak</b>: tap words to build a sentence, tap one in the sentence to take it out, then Speak.</p>
        <p>A wrong sentence is not wasted: what they do shows what you said.</p>
        <p>The last scene of each village is a rescue nobody shows you.</p>`,
      layout: () => layout(), save: () => save(),
      back() { if (card()) { closeCard(); return true; } return false; },
      keys(k) {
        if (!G) return false;
        if (card()) { if (k === 'Enter' || k === ' ') { closeCard(); return true; } return false; }
        if (k === 'Enter' || k === ' ') { const b = F.q('.ck-bar .go'); if (b && !b.disabled) b.click(); return true; }
        if (k === 'Backspace' && G.phase === 'speak') { unword(G.words.length - 1); return true; }
        if (k === 'undo' && G.phase === 'speak') { unword(G.words.length - 1); return true; }
        if (k === 'ArrowLeft' && G.phase === 'watch') { acts.prev(); return true; }
        if (k === 'ArrowRight' && G.phase === 'watch') { acts.next(); return true; }
        if (k === 'r') { acts.replay(); return true; }
        if (k === 's') { acts.step(); return true; }
        if (k === 'n') { notebook(); return true; }
        if (k === 'w' && G.phase === 'speak') { acts.watch(); return true; }
        return false;
      }
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean, merge }), () => { if (S) { hud(); words(); } });
    const P = K.prefs(ID, { sc: 0, phase: '', demo: 0, words: [], tries: 0, hint: 0, roman: 1, hints: 'normal', speed: 1, big: 0, pat: 1, errand: null });
    const C = F.canvas(F.q('canvas')), stage = F.q('.lg-stage'), line = F.q('.lg-line'), tray = F.q('.lg-tray'), bar = F.q('.ck-bar');
    const L2 = F.loop(frame, false);
    let anim = null, idleT = 0, bgCache = null, view = null, emotes = [], drops = [], party = 0;
    F.onTheme(() => { bgCache = null; draw(); });

    (window.__linguistStory ? Promise.resolve() : K.load(STORY_URL)).then(() => {
      if (!F.open) return;
      S = prep(window.__linguistStory);
      const at = K.clamp(P.sc | 0, 0, S.list.length - 1);
      if (P.errand && P.errand.day) startErrand(P.errand); else startScene(Math.min(at, Math.min(D.state.at, S.list.length - 1)), true);
    }, () => { stage.insertAdjacentHTML('beforeend', '<div class="ck-empty"><b>The notebook could not be loaded.</b></div>'); });

    // ---- a scene: { sc, L, phase: story | watch | speak | play | after, demo, words, tries, run, W }
    function startScene(i, resume) {
      F.unsheet(); stopAnim();
      const sc = S.list[i];
      G = { sc, L: S.L[sc.lang], i, phase: 'watch', demo: 0, words: [], tries: 0, hint: 0, run: null, W: world(sc, 0), errand: false };
      if (resume && P.sc === i && P.phase) { G.phase = P.phase === 'play' || P.phase === 'after' ? 'speak' : P.phase; G.demo = K.clamp(P.demo | 0, 0, Math.max(0, sc.items.length - 1)); G.words = (P.words || []).filter(t => sc.known.indexOf(t) >= 0); G.tries = P.tries | 0; G.hint = P.hint | 0; }
      if (!sc.items.length && G.phase === 'watch') G.phase = 'speak';
      P.set('sc', i); P.set('errand', null);
      D.state.seen[sc.id] = 1; D.save();
      stopAnim(); view = null; bgCache = null; layout(); hud(); words();
      if (G.phase === 'watch' && sc.items.length) F.later(() => { if (G && G.sc === sc && G.phase === 'watch' && !card()) playDemo(); }, resume ? 400 : 250);
      if (!resume || !P.phase) { if (sc.text) showCard(sc.text, sc.title); }
      else if (G.phase === 'speak') coachSpeak();
      save();
    }
    function save() { if (!G) return; if (G.errand) { P.set('errand', { day: G.errand, words: G.words, tries: G.tries }); return; } P.set('phase', G.phase === 'play' || G.phase === 'after' ? 'speak' : G.phase); P.set('demo', G.demo); P.set('words', G.words.slice()); P.set('tries', G.tries); P.set('hint', G.hint); }

    // ---- the story card over the stage
    const card = () => !F.q('.lg-card').hidden;
    function showCard(text, title, next, label) {
      const c = F.q('.lg-card');
      c.innerHTML = (title ? `<b>${K.esc(title)}</b>` : '') + `<p>${K.esc(text)}</p><button class="ck-b go sm" type="button">${K.esc(label || 'Go on')}</button>`;
      c.hidden = false; c._next = next || null;
      bar.querySelectorAll('button').forEach(b => { b.disabled = true; });
    }
    function closeCard() {
      const c = F.q('.lg-card'); if (c.hidden) return;
      c.hidden = true; const nx = c._next; c._next = null;
      hud();
      if (nx) { nx(); return; }
      if (G && G.phase === 'watch' && !anim) playDemo();
      else if (G && G.phase === 'speak') coachSpeak();
    }
    F.on(F.q('.lg-card'), 'click', e => { if (e.target.closest('button') || !e.target.closest('a')) closeCard(); });

    // ---- the top line, the sentence line, the tray, the bar
    // the words around the stage grow and shrink with the phase and the sentence: fit the diorama again when they did
    let fitT = 0;
    function fit() { if (fitT) return; fitT = 1; F.later(() => { fitT = 0; if (G && stage.clientWidth && (!dims || stage.clientWidth !== dims.w || stage.clientHeight !== dims.h)) layout(); }, 0); }
    function hud() {
      fit();
      if (!G) return;
      const sc = G.sc;
      F.q('.lg-where').textContent = G.errand ? 'Errand · ' + S.L[sc.lang].name : (sc.ch + 1) + '·' + sc.no + ' ' + sc.title;
      F.q('.lg-ask').textContent = sc.ask || '';
      const dots = F.q('.lg-dots');
      dots.innerHTML = G.phase === 'watch' || sc.items.length ? sc.items.map((it, k) => `<i class="${k === G.demo && G.phase === 'watch' ? 'on' : ''}${it.kind === 'line' ? ' ln' : ''}"></i>`).join('') : '';
      F.root.classList.toggle('lg-speaking', G.phase !== 'watch');
      F.root.dataset.lang = sc.lang;
      const T = (act, icon, label, o) => `<button class="ck-tool${o && o.go ? ' go' : ''}" data-act="${act}"${o && o.off ? ' disabled' : ''}>${K.icon(icon)}${label}</button>`;
      const busy = !!anim;
      if (G.phase === 'watch') {
        const last = G.demo >= sc.items.length - 1;
        bar.innerHTML = T('prev', 'prev', 'Back', { off: G.demo === 0 || busy && anim.auto }) + T('replay', 'restart', 'Again') + T('step', 'next', 'Step', { off: sc.items[G.demo] && sc.items[G.demo].kind === 'line' }) + T('next', last ? 'edit' : 'right', last ? 'Speak' : 'Next', { go: true });
      } else if (G.phase === 'speak') {
        bar.innerHTML = T('watch', 'eye', 'Watch', { off: !sc.items.length }) + T('back', 'undo', 'Undo', { off: !G.words.length }) + (hintOk() ? T('hint', 'hint', 'Hint') : T('clear', 'x', 'Clear', { off: !G.words.length })) + T('speak', 'play', 'Speak', { go: true, off: !G.words.length });
      } else if (G.phase === 'play') {
        bar.innerHTML = T('watch', 'eye', 'Watch', { off: true }) + T('step', 'next', 'Step') + T('skip', 'next', 'Skip') + T('speak', 'play', 'Speak', { go: true, off: true });
      } else {
        bar.innerHTML = T('watch', 'eye', 'Watch', { off: !sc.items.length }) + T('edit', 'edit', 'Change') + (hintOk() ? T('hint', 'hint', 'Hint') : T('replay', 'restart', 'Again')) + T('reset', 'restart', 'Try again', { go: true });
      }
      if (card()) bar.querySelectorAll('button').forEach(b => { b.disabled = true; });
      tray.hidden = G.phase !== 'speak';
      C.el.setAttribute('aria-label', describe());
    }
    const hintOk = () => G && !G.errand && P.hints !== 'hard' && G.tries >= (P.hints === 'relaxed' ? 2 : 4) && G.sc.sol && G.hint < solToks().length;
    const solToks = () => (G.sc.sol || '').split(' ').filter(Boolean);
    function describe() {
      if (!G) return '';
      const W = view ? view.W : G.W;
      return W.order.map(id => { const e = W.ents[id]; return (e.cls === 'folk' ? [e.size, e.color, e.hat ? 'hatted' : '', 'folk', e.z ? 'asleep' : ''] : [e.color, e.kind]).filter(Boolean).join(' ') + ' at ' + spotName(W, e.pos); }).join('. ');
    }
    const spotName = (W, p) => (W.land[p] || 'spot ' + (p + 1));

    // the words of a sentence, each with what you wrote beside it
    function gloss(tok) { const m = (D.state.gl[G.sc.lang] || {})[tok]; return m || null; }
    function wordHtml(tok, i, o) {
      const L = G.L, lx = lexOf(L)[tok], num = lx && lx.c === 'U' ? lx.m : null, gl = gloss(tok), ok = gl && P.hints === 'relaxed' && right(L, tok, gl);
      const g = glyph(G.sc.lang, tok, G.sc.lang === 'mbe' ? num : null), h = (P.big ? 6 : 0) + (o && o.tray ? 26 : 32);
      const note = gl ? (gl.k ? stkSvg(gl.k, 'lg-st sm') : '') + (gl.t ? `<span>${K.esc(gl.t)}</span>` : gl.k ? `<span>${K.esc(STK_LABEL[gl.k] || gl.k)}</span>` : '') : '<span class="q">?</span>';
      return `<button class="lg-w${tok[0] === '-' ? ' suf' : ''}${o && o.cls ? ' ' + o.cls : ''}" data-i="${i}" data-t="${K.esc(tok)}" role="listitem" aria-label="${K.esc(tok + (gl ? ': ' + (gl.t || gl.k) : ''))}">${svgOf(g, h)}${P.roman ? `<span class="lg-r">${K.esc(tok)}</span>` : ''}<span class="lg-g${ok ? ' ok' : ''}">${note}</span></button>`;
    }
    function words() {
      if (!G) return;
      fit();
      const sc = G.sc;
      let toks = [], label = '';
      if (G.phase === 'watch') { const it = sc.items[G.demo]; if (it) { toks = it.s.split(' '); label = it.kind === 'line' ? 'Overheard' : ''; } }
      else toks = G.words;
      line.innerHTML = (label ? `<span class="lg-lab">${label}</span>` : '') + (toks.length ? toks.map((t, i) => wordHtml(t, i)).join('') : `<span class="lg-empty">${G.phase === 'speak' ? 'Tap words below' : ''}</span>`);
      line.classList.toggle('mine', G.phase !== 'watch');
      tray.innerHTML = sc.known.map((t, i) => wordHtml(t, 'k' + i, { tray: 1, cls: G.hint && solToks().slice(0, G.hint).indexOf(t) >= 0 ? 'hint' : '' })).join('');
      mark();
    }
    function mark() {                                         // the clause being acted out
      const on = anim && anim.cl ? anim.cl : null;
      line.querySelectorAll('.lg-w').forEach(b => { b.classList.toggle('on', !!on && on.indexOf(+b.dataset.i) >= 0); });
    }
    F.on(line, 'click', e => {
      const b = e.target.closest('.lg-w'); if (!b || !G) return;
      if (G.phase === 'speak') { unword(+b.dataset.i); return; }
      F.coach.done(); editGloss(b.dataset.t);
    });
    F.on(tray, 'click', e => {
      const b = e.target.closest('.lg-w'); if (!b || !G || G.phase !== 'speak') return;
      if (G.words.length >= 24) { F.flash('That is a long sentence'); return; }
      G.words.push(b.dataset.t); F.play('tap'); F.coach.done();
      words(); hud(); save();
      const n = line.lastElementChild; if (n && !K.still()) { n.classList.add('new'); }
      line.scrollLeft = line.scrollWidth;
    });
    function unword(i) {
      if (i < 0 || i >= G.words.length) return;
      G.words.splice(i, 1); F.play('slide'); words(); hud(); save();
    }

    // ---- the bar
    const acts = {
      prev() { if (G.demo > 0) { G.demo--; stopAnim(); resetView(); hud(); words(); playDemo(); save(); } },
      replay() { if (G.phase === 'watch') { stopAnim(); playDemo(); } else if (G.run) { stopAnim(); playRun(G.run, G.words, false); } },
      step() {
        if (anim) { if (anim.auto) { anim.auto = false; } nextStep(); return; }
        if (G.phase === 'watch') { const it = G.sc.items[G.demo]; if (it && it.kind === 'demo') playDemo(true); }
      },
      next() {
        stopAnim();
        if (G.demo < G.sc.items.length - 1) { G.demo++; resetView(); hud(); words(); playDemo(); save(); return; }
        toSpeak();
      },
      watch() { stopAnim(); G.phase = 'watch'; G.demo = 0; resetView(); hud(); words(); playDemo(); save(); },
      back() { unword(G.words.length - 1); },
      clear() { const was = G.words.slice(); G.words = []; words(); hud(); save(); if (was.length) F.snack('Sentence cleared', 'Undo', () => { G.words = was; words(); hud(); save(); }); },
      speak() { speak(); },
      skip() { if (anim) { anim.auto = false; finishAnim(); } },
      edit() { stopAnim(); G.phase = 'speak'; resetView(); hud(); words(); save(); },
      reset() { stopAnim(); G.phase = 'speak'; resetView(); hud(); words(); save(); },
      hint() {
        const sol = solToks(); if (!sol.length) return;
        G.hint = Math.min(sol.length, G.hint + Math.max(2, Math.ceil(sol.length / 3)));
        if (G.phase !== 'speak') { stopAnim(); G.phase = 'speak'; resetView(); }
        G.words = sol.slice(0, G.hint);
        F.play('pop'); hud(); words(); save();
        F.flash(G.hint >= sol.length ? 'The whole sentence' : 'The first words', 1200, 0.3);
      }
    };
    F.acts(acts);
    function toSpeak() {
      stopAnim(); G.phase = 'speak'; resetView(); hud(); words(); save(); coachSpeak();
    }
    function coachSpeak() { if (G && G.sc.i === 0) F.coach('Tap words to build a sentence, then Speak', 'speak'); }

    // ---- watching a demonstration, speaking a sentence
    function playDemo(stepwise) {
      const it = G.sc.items[G.demo]; if (!it) return;
      if (G.sc.i === 0 && G.demo === 0) F.coach('Watch. Tap a word to write down what you think it means', 'watch');
      if (it.kind === 'line') { resetView(); view.say = { who: it.who, toks: it.s.split(' '), t: 0 }; voice(it.s, it.who); L2.start(); return; }
      const r = trySentence(G.L, G.sc, it.s.split(' '));
      playRun(r, it.s.split(' '), stepwise, 0);
    }
    function speak() {
      if (!G.words.length || anim) return;
      F.coach.done();
      const r = trySentence(G.L, G.sc, G.words);
      G.tries++; G.phase = 'play'; G.run = r;
      const bad = r.runs.findIndex(x => !x.ok), v = bad >= 0 ? bad : K.rng(G.sc.id + ':' + G.tries).int(r.runs.length);
      hud(); playRun(r, G.words, false, v, () => after(r, v));
      save();
    }
    function after(r, v) {
      if (!G || G.phase !== 'play') return;
      if (r.ok) { G.phase = 'after'; won(r); return; }
      G.phase = 'after'; hud();
      const other = r.runs.length > 1 && r.runs[v].ok === false && r.runs.some(x => x.ok);
      F.play('bad');
      F.flash(other ? 'That works only if it is where you guessed' : 'Not yet', 1400, 0.2);
    }

    // a run: the steps of one possible world, one after the other
    function playRun(r, toks, stepwise, v, done) {
      stopAnim();
      const run = r.runs[v || 0];
      view = { W: run.W0, snap: snapOf(run.W0), say: null };
      anim = { r, run, toks, i: -1, t: 0, dur: 0, from: view.snap, to: view.snap, auto: !stepwise, done, cl: null, cs: r.cs };
      hud();
      const said = voice(toks.join(' '));
      anim.wait = stepwise ? 0 : Math.min(2.2, Math.max(0.5, said || toks.length * 0.18));
      view.say = { who: null, toks, t: 0, speaker: true };
      L2.start();
      if (stepwise) nextStep();
    }
    function nextStep() {
      if (!anim) return;
      const a = anim;
      a.i++;
      if (a.i >= a.run.steps.length) { finishAnim(); return; }
      const s = a.run.steps[a.i];
      a.from = a.to; a.to = s.snap; a.t = 0; a.step = s;
      a.cl = s.c >= 0 && a.cs[s.c] ? a.cs[s.c].toks : null; mark();
      const moved = Math.max(0, ...s.snap.e.map((e, k) => Math.abs(e[0] - a.from.e[k][0])));
      a.dur = ((STEP_TIME[s.k] || (s.k === 'walk' || s.k === 'bump' ? Math.max(380, moved * 240) : 600)) + (s.k === 'bump' ? 250 : 0)) / 1000 / (P.speed || 1);
      if (K.still()) a.dur = Math.min(a.dur, 0.35);
      emote(s);
      sound(s);
    }
    function finishAnim() {
      const a = anim; if (!a) return;
      anim = null; view.snap = a.run.steps.length ? a.run.steps[a.run.steps.length - 1].snap : view.snap; view.W = a.run.W; view.say = null; emotes = [];
      mark(); hud(); draw(); idle();
      if (a.done) a.done();
    }
    function stopAnim() { if (anim) { const a = anim; anim = null; a.done = null; } emotes = []; if (view) view.say = null; }
    function resetView() { view = { W: G.W, snap: snapOf(G.W), say: null }; draw(); }
    function snapOf(W) { return { e: W.order.map(id => { const e = W.ents[id]; return [e.pos, e.by, e.z ? 1 : 0, e.sunk ? 1 : 0, e.hid ? 1 : 0]; }), open: W.open.slice(), bridge: W.bridge.slice(), fall: W.fall.slice(), time: W.time }; }

    function voice(text, who) {
      if (!F.soundOn) return 0;
      if (G.sc.lang === 'hush') { K.sound('card'); return text.split(' ').length * 0.25; }
      const W = G.W, e = who && W.ents[who];
      return babble(text, { pitch: e ? (e.size === 'small' ? 320 : e.hat ? 150 : 220) : 190, size: e && e.size === 'small' ? 1.15 : 1, fast: P.speed || 1 });
    }
    function sound(s) {
      if (!F.soundOn) return;
      const S2 = { walk: 'move', bump: 'thud', pick: 'pick', drop: 'put', push: 'slide', splash: 'pour', open: 'flip', shut: 'card', wake: 'pop', startle: 'pop', ring: 'ring', fall: 'roll', time: 'star', reveal: 'coin', swap: 'slide', strain: 'bad', thud: 'thud', many: 'bad', none: 'bad', who: 'bad', two: 'bad', puzzle: 'bad', muddle: 'bad', huff: 'bad', refuse: 'tick', nod: 'tock', yes: 'tick', skip: 'tock' }[s.k];
      if (S2) F.play(S2);
      const W = view.W, e = s.who && W.ents[s.who[0]];
      if (e && /many|who|none|two|puzzle|shrug|muddle|giggle|huff|refuse|startle/.test(s.k) && G.sc.lang !== 'hush') babble({ many: 'eh', who: 'mi', none: 'ou', two: 'tu tu', puzzle: 'hm', shrug: 'eh', muddle: 'ba be', giggle: 'hi hi', huff: 'hm', refuse: 'na', startle: 'a' }[s.k] || 'eh', { pitch: e.size === 'small' ? 330 : 230, loud: 0.35 });
      if (s.k === 'sing' && G.sc.lang !== 'hush') babble('la lu li la', { pitch: 260, loud: 0.4 });
    }
    function emote(s) {
      emotes = [];
      const map = { many: '?', none: '?', who: '?', two: '2?', count: '#?', puzzle: '?', shrug: '…', muddle: '?!', wobble: '', snore: 'z', huff: '!', giggle: 'hee', ignore: '…', refuse: 'no', nod: '', yes: '✓', skip: '×', poke: '?', strain: '!', wake: '!', startle: '!', sing: '♪', thud: '', bump: '!', reveal: '', follow: '' };
      if (map[s.k] != null) s.who.forEach((id, k) => emotes.push({ id, k: s.k, txt: map[s.k], d: k * 0.08 }));
    }

    // ---- winning
    function won(r) {
      const sc = G.sc, first = !D.state.st[sc.id];
      if (G.errand) { errandWon(); return; }
      const stars = Math.min(G.hint ? 2 : 3, G.tries <= 1 ? 3 : G.tries <= 3 ? 2 : 1);
      D.state.st[sc.id] = Math.max(D.state.st[sc.id] || 0, stars);
      if (r.wish) D.state.wish[sc.id] = 1;
      D.state.at = Math.max(D.state.at, sc.i + 1);
      D.save();
      F.play('win');
      const last = sc.i === S.list.length - 1;
      const wishRow = sc.wish ? `<p class="lg-wish${r.wish ? ' yes' : ''}">${r.wish ? K.icon('heart') + ' You also did what they asked.' : ''}</p>` : '';
      const html = (sc.after ? `<p class="lg-after">${K.esc(sc.after)}</p>` : '') + wishRow;
      F.result({ title: sc.finale ? 'Rescued' : 'Done', stars, html, rows: [['Tries', G.tries]], party: sc.finale || stars === 3,
        buttons: [{ label: 'Again', icon: 'restart', run: () => { startScene(sc.i); return false; } }, { label: last ? 'The end' : 'Next', icon: 'next', go: true, run: () => { if (last) ending(); else nextScene(sc, first); return false; } }] });
    }
    function nextScene(sc, first) {
      const nx = S.list[sc.i + 1];
      if (nx.ch !== sc.ch && S.chapters && S.chapters[nx.ch]) { const c = S.chapters[nx.ch]; startScene(nx.i); showCard(c.text, c.title, () => { if (nx.text) showCard(nx.text, nx.title); else if (G.phase === 'watch') playDemo(); }); return; }
      startScene(nx.i);
    }
    function ending() {
      const n = Object.keys(D.state.wish).length, end = n >= 5 ? 'speak' : n >= 2 ? 'home' : 'quiet';
      D.state.end = ['', 'quiet', 'home', 'speak'].indexOf(end) > ['', 'quiet', 'home', 'speak'].indexOf(D.state.end) ? end : D.state.end || end; D.save();
      const E = (S.endings || {})[end] || [];
      let k = 0;
      const show = () => { if (k >= E.length) { F.unsheet(); scenesSheet(); return; } const t = E[k++]; showCard(t, k === 1 ? 'Afterward' : '', show, k === E.length ? 'Close the notebook' : 'Go on'); };
      F.unsheet(); show(); F.confetti();
    }

    // ---- the notebook: your guesses beside every word, and every sentence seen
    function editGloss(tok) {
      const L = G.L, lang = G.sc.lang, gl = gloss(tok) || { t: '', k: '' }, lx = lexOf(L)[tok];
      const pom = L.pom && L.pom[tok];
      let k = gl.k;
      const s = F.sheet({ title: tok, cls: 'lg-gsheet', html: `
        <div class="lg-gbig lg-ink" data-lang="${lang}">${svgOf(glyph(lang, tok, lang === 'mbe' && lx && lx.c === 'U' ? lx.m : null), 64)}</div>
        ${pom ? `<p class="lg-pom">Pomfret wrote: <i>${K.esc(pom)}</i></p>` : ''}
        <input class="ck-in lg-gin" maxlength="40" placeholder="What does it mean?" value="${K.esc(gl.t)}" aria-label="Your guess">
        <div class="lg-stks">${STK_ORDER.map(x => `<button class="lg-stk${x === k ? ' on' : ''}" data-k="${x}" aria-label="${K.esc(STK_LABEL[x] || x)}" aria-pressed="${x === k}">${stkSvg(x)}<span>${K.esc(STK_LABEL[x] || x)}</span></button>`).join('')}</div>`,
        buttons: [{ label: 'Clear', run: () => { setGloss(lang, tok, '', ''); } }, { label: 'Save', go: true, run: sh => { setGloss(lang, tok, sh.q('.lg-gin').value.trim(), k); } }] });
      F.on(s.body, 'click', e => { const b = e.target.closest('.lg-stk'); if (!b) return; k = b.dataset.k === k ? '' : b.dataset.k; s.qa('.lg-stk').forEach(x => { x.classList.toggle('on', x.dataset.k === k); x.setAttribute('aria-pressed', x.dataset.k === k); }); F.play('tap'); });
      const inp = s.q('.lg-gin'); F.on(inp, 'keydown', e => { if (e.key === 'Enter') { e.preventDefault(); s.go.click(); } });
      if (!F.touch) inp.focus();
    }
    function setGloss(lang, tok, t, k) {
      const m = D.state.gl[lang] = D.state.gl[lang] || {};
      m[tok] = { t: t.slice(0, 40), k: k || '', u: Date.now() };
      D.save(); words();
      if (P.hints === 'relaxed' && (t || k)) F.flash(right(S.L[lang], tok, m[tok]) ? 'Right' : 'Noted', 900, 0.3);
      F.play('put');
    }
    function notebook(tab) {
      if (!S) return;
      const langs = Object.keys(S.L).filter(l => S.list.some(sc => sc.lang === l && (sc.i <= D.state.at || (G && sc.i <= G.i))));
      let lang = G ? G.sc.lang : langs[0], page = tab || 'words';
      const s = F.sheet({ title: 'Notebook', full: true, cls: 'lg-book', html: '<div class="lg-btabs"></div><div class="lg-bbody"></div>' });
      const render = () => {
        const reach = S.list.filter(sc => sc.lang === lang && (sc.i <= D.state.at || (G && sc.i <= G.i)));
        const lastSc = reach[reach.length - 1], seen = lastSc ? lastSc.seen : [], L = S.L[lang];
        s.q('.lg-btabs').innerHTML = `<div class="ck-seg">${langs.map(l => `<button data-l="${l}" role="radio" aria-checked="${l === lang}"><span>${K.esc(S.L[l].name)}</span></button>`).join('')}</div>
          <div class="ck-seg">${['words', 'lines'].map(p => `<button data-p="${p}" role="radio" aria-checked="${p === page}"><span>${p === 'words' ? 'Words' : 'Sentences'}</span></button>`).join('')}</div>`;
        const was = G; G = Object.assign({}, G || {}, { sc: lastSc || S.list[0], L });
        let h = '';
        if (page === 'words') {
          h = '<div class="ck-list">' + seen.map(t => {
            const gl = gloss(t), lx = lexOf(L)[t], pom = L.pom && L.pom[t], ok = gl && P.hints === 'relaxed' && right(L, t, gl);
            return `<button class="ck-row lg-nrow" data-t="${K.esc(t)}"><span class="lg-ink" data-lang="${lang}">${svgOf(glyph(lang, t, lang === 'mbe' && lx && lx.c === 'U' ? lx.m : null), 30)}</span><span class="main"><b>${K.esc(t)}</b>${pom ? `<span class="sub">Pomfret: ${K.esc(pom)}</span>` : ''}</span><span class="lg-mine${ok ? ' ok' : ''}">${gl ? (gl.k ? stkSvg(gl.k, 'lg-st sm') : '') + K.esc(gl.t || STK_LABEL[gl.k] || gl.k) : '<i>?</i>'}</span></button>`;
          }).join('') + '</div>';
        } else {
          h = reach.map(sc => sc.items.length ? `<div class="lg-nsc"><b>${K.esc(sc.title)}</b>${sc.items.map(it => `<div class="lg-nline${it.kind === 'line' ? ' ln' : ''}">${it.s.split(' ').map((t, i) => wordHtml(t, i)).join('')}</div>`).join('')}</div>` : '').join('');
        }
        G = was;
        s.q('.lg-bbody').innerHTML = h || '<div class="ck-empty">Nothing yet</div>';
      };
      render();
      F.on(s.body, 'click', e => {
        const l = e.target.closest('[data-l]'), p = e.target.closest('[data-p]'), r = e.target.closest('[data-t]');
        if (l) { lang = l.dataset.l; render(); return; }
        if (p) { page = p.dataset.p; render(); return; }
        if (r && G) {
          const was = G; const reach = S.list.filter(sc => sc.lang === lang && sc.i <= Math.max(D.state.at, G.i));
          G = Object.assign({}, G, { sc: reach[reach.length - 1] || G.sc, L: S.L[lang] });
          const tok = r.dataset.t; s.close(); editGloss(tok); G = was;
        }
      });
    }

    // ---- settings, scenes, journal
    function settings() {
      const s = F.sheet({ title: 'Settings', html: '<div class="lg-set"></div>' }), box = s.q('.lg-set');
      const row = (label, node) => { const d = K.el('div', { class: 'lg-srow' }, [K.el('span', {}, label), node]); box.append(d); };
      box.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => F.setSound(v) }));
      box.append(K.toggle({ label: 'Syllables under the signs', value: !!P.roman, onChange: v => { P.set('roman', v ? 1 : 0); words(); } }));
      row('Help', K.seg({ options: [['relaxed', 'Relaxed'], ['normal', 'Normal'], ['hard', 'Hard']], value: P.hints, onChange: v => { P.set('hints', v); hud(); words(); draw(); } }));
      row('Speed', K.seg({ options: [[0.7, 'Slow'], [1, 'Normal'], [1.6, 'Fast']], value: P.speed, onChange: v => P.set('speed', +v) }));
      box.append(K.toggle({ label: 'Patterns on the folk', value: !!P.pat, onChange: v => { P.set('pat', v ? 1 : 0); draw(); } }));
      box.append(K.toggle({ label: 'Larger words', value: !!P.big, onChange: v => { P.set('big', v ? 1 : 0); F.root.classList.toggle('lg-bigw', !!P.big); words(); } }));
      box.append(K.el('p', { class: 'lg-snote' }, 'Relaxed: the notebook says when a guess is right, and hints come sooner. Hard: no hints, no marks where things should go.'));
      const b = K.el('button', { class: 'ck-b no full', type: 'button' }, 'Start over');
      F.on(b, 'click', () => { F.confirm({ title: 'Start over?', text: 'Progress, stars and every guess in the notebook will be gone.', ok: 'Start over', no: true }).then(y => { if (!y) return; D.state = clean({}); D.save(); P.set('phase', ''); P.set('words', []); P.set('sc', 0); startScene(0); }); });
      box.append(b);
    }
    function scenesSheet() {
      const at = D.state.at;
      const s = F.sheet({ title: 'Scenes', full: true, html: S.chap.map((c, k) => {
        const ch = (S.chapters && S.chapters[k]) || {}, open = c.first <= at;
        return `<div class="lg-chap"><b>${K.esc(ch.title || S.L[c.lang].village)}</b><span>${K.esc(S.L[c.lang].name)}</span></div><div class="ck-cells">` + c.list.map(i => {
          const sc = S.list[i], st = D.state.st[sc.id], locked = i > at;
          return `<button class="ck-cell${st ? ' done' : ''}${sc.finale ? ' fin' : ''}" data-n="${i}"${G && i === G.i ? ' aria-current="true"' : ''}${locked ? ' disabled' : ''} aria-label="${K.esc(sc.title)}">${sc.no}${st ? K.stars(st) : locked ? K.icon('lock') : ''}${D.state.wish[sc.id] ? '<em class="lg-wsh">' + K.icon('heart') + '</em>' : ''}</button>`;
        }).join('') + '</div>' + (open ? '' : '');
      }).join('') });
      F.on(s.body, 'click', e => { const b = e.target.closest('[data-n]'); if (b) startScene(+b.dataset.n); });
      const here = s.q('[aria-current]'); if (here) here.scrollIntoView({ block: 'center' });
    }
    function journal() {
      const at = Math.max(D.state.at, G ? G.i : 0);
      const parts = [];
      S.chap.forEach((c, k) => {
        if (c.first > at) return;
        const ch = (S.chapters && S.chapters[k]) || {};
        parts.push(`<h3>${K.esc(ch.title || S.L[c.lang].village)}</h3>` + (ch.text ? `<p>${K.esc(ch.text)}</p>` : ''));
        c.list.forEach(i => { const sc = S.list[i]; if (i > at) return; if (sc.text) parts.push(`<p>${K.esc(sc.text)}</p>`); if (sc.after && D.state.st[sc.id]) parts.push(`<p>${K.esc(sc.after)}</p>`); });
      });
      if (D.state.end && S.endings) (S.endings[D.state.end] || []).forEach(t => parts.push(`<p>${K.esc(t)}</p>`));
      F.sheet({ title: 'Journal', full: true, cls: 'lg-journal', html: parts.join('') });
    }

    // ---- the errand of the day: a made-up task in a language you know
    function startErrand(was) {
      F.unsheet(); stopAnim();
      const day = (was && was.day) || K.dayKey(), langs = S.chap.filter(c => c.list[c.list.length - 1] < D.state.at).map(c => c.lang);
      if (!langs.length) return;
      const sc = errand(S, day, langs);
      G = { sc, L: S.L[sc.lang], i: -1, phase: 'speak', demo: 0, words: was && was.words ? was.words.filter(t => sc.known.indexOf(t) >= 0) : [], tries: (was && was.tries) | 0, hint: 0, run: null, W: world(sc, 0), errand: day };
      stopAnim(); view = null; bgCache = null; layout(); hud(); words(); save();
    }
    function errandWon() {
      const day = G.errand, n = G.tries;
      D.state.err[day] = n; D.save();
      K.daily(ID, K.plural(n, 'try', 'tries'), { day });
      F.play('win');
      F.result({ title: 'Errand done', stars: n <= 1 ? 3 : n <= 3 ? 2 : 1, rows: [['Tries', n]], party: n <= 1, buttons: [{ label: 'Back to the story', go: true, icon: 'left', run: () => { startScene(Math.min(P.sc, S.list.length - 1)); return false; } }] });
    }

    // =========================================================================
    // Drawing: a paper diorama
    // =========================================================================
    let dims = null;
    function layout() {
      const w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h || !G) return;
      C.size(w, h);
      const n = G.W.n, gaps = Math.max(1, n - 1);
      // a long street on a narrow screen: spots keep a usable size and the view pans along (the camera follows the action)
      const minStep = Math.min(36, h * 0.12);
      let m = Math.max(26, w * 0.06), step = Math.max((w - 2 * m) / gaps, minStep), unit = Math.min(step * 0.92, h * 0.19, 92);
      if (m < unit * 0.85) { m = unit * 0.85; step = Math.max((w - 2 * m) / gaps, minStep); unit = Math.min(step * 0.92, h * 0.19, 92); }
      const ww = Math.max(w, 2 * m + gaps * step);
      dims = { w, h, ww, m, n, unit, base: Math.min(h * 0.8, Math.max(h * 0.62, h - unit * 1.5)), step };
      cam = K.clamp(cam, 0, ww - w); camSnap = true;
      bgCache = null;
      F.root.classList.toggle('lg-bigw', !!P.big);
      if (!view) resetView(); else draw();
    }
    let cam = 0, camSnap = true;                                              // how far the view is panned along a long street
    const sx = p => dims.m + p * dims.step - cam;
    function camera(dt, pb) {
      if (!dims || dims.ww <= dims.w + 1) { cam = 0; return; }
      const W = G.W, s = anim && anim.i >= 0 ? anim.step : null;
      let ids = s && s.who.length ? s.who : W.order.filter(id => W.ents[id].cls === 'folk');
      if (!ids.length) ids = W.order;
      const xs = ids.map(id => pb[id]).filter(Boolean).map(q => q.x + cam);
      if (!xs.length) return;
      const lo = Math.min.apply(null, xs), hi = Math.max.apply(null, xs);
      let t = (lo + hi) / 2 - dims.w / 2;
      if (hi - lo > dims.w - 60) t = lo - 40;                // more than fits: keep the first in view
      t = K.clamp(t, 0, dims.ww - dims.w);
      cam = dt == null ? t : cam + (t - cam) * Math.min(1, dt * 3.5);
      if (Math.abs(t - cam) > 0.5) idle();
    }
    const sy = p => dims.base + Math.sin(p * 1.9 + 0.6) * dims.unit * 0.06;
    // where each entity stands in a snapshot: grouped by spot, carried ones above their carrier
    function points(snap) {
      const W = G.W, out = {}, at = {};
      W.order.forEach((id, k) => { const e = snap.e[k]; if (!e || e[1] || e[3]) return; (at[e[0]] = at[e[0]] || []).push(id); });
      Object.keys(at).forEach(p => {
        const ids = at[p].sort((a, b) => (W.ents[a].cls === 'folk') - (W.ents[b].cls === 'folk')), folk = ids.filter(i => W.ents[i].cls === 'folk'), th = ids.filter(i => W.ents[i].cls !== 'folk');
        folk.forEach((id, k) => { out[id] = { x: sx(+p) + (k - (folk.length - 1) / 2) * dims.unit * 0.42, y: sy(+p) - (k % 2) * 3 }; });
        th.forEach((id, k) => { out[id] = { x: sx(+p) + (k - (th.length - 1) / 2) * dims.unit * 0.36 + (folk.length ? dims.unit * 0.18 : 0), y: sy(+p) + dims.unit * 0.12 }; });
      });
      W.order.forEach((id, k) => { const e = snap.e[k]; if (e[3]) out[id] = { x: sx(e[0]), y: sy(e[0]) + dims.unit * 0.05, sunk: 1 }; });
      for (let pass = 0; pass < 3; pass++) W.order.forEach((id, k) => {
        const e = snap.e[k]; if (!e[1]) return; const c = out[e[1]]; if (!c) return;
        const held = W.order.filter((j, q) => snap.e[q][1] === e[1]), idx = held.indexOf(id), carrier = W.ents[e[1]];
        out[id] = { x: c.x, y: c.y - folkH(carrier) - dims.unit * 0.1 - idx * dims.unit * 0.3, up: 1 };
      });
      return out;
    }
    const folkH = e => dims.unit * (e.size === 'small' ? 0.62 : 0.86);

    let camDt = 0;
    function frame(dt) {
      const now = performance.now() / 1000;
      camDt = dt;
      if (anim) {
        if (anim.i < 0) { anim.wait -= dt; if (anim.wait <= 0 && anim.auto) nextStep(); }
        else { anim.t += dt; if (anim.t >= anim.dur) { if (anim.auto) nextStep(); else anim.t = anim.dur; } }
      }
      if (view && view.say) view.say.t += dt;
      drops = drops.filter(d => { d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 300 * dt; return d.t < d.life; });
      draw(now);
      if (!anim && !(view && view.say && view.say.t < 6) && !drops.length && now > idleT) L2.stop();
    }
    function idle() { idleT = performance.now() / 1000 + 4; L2.start(); }

    function draw(now) {
      if (!G || !dims || !view) return;
      now = now || performance.now() / 1000;
      const g = C.clear(), W = G.W, look = LOOK[G.sc.lang] || LOOK.tup;
      const a = anim, k = a && a.i >= 0 ? ease(Math.min(1, a.t / Math.max(0.01, a.dur))) : 1;
      const from = a && a.i >= 0 ? a.from : view.snap, to = a && a.i >= 0 ? a.to : view.snap;
      // day and night
      let night = to.time === 'night' ? 1 : 0;
      if (a && a.step && a.step.k === 'time') night = to.time === 'night' ? k : 1 - k;
      if (G.sc.lang === 'hush') night = 1;
      if (dims.ww > dims.w + 1) { camera(camSnap ? null : camDt, points(to)); camSnap = false; }
      camDt = 0;
      const bg = background(look, night > 0.5 && G.sc.lang !== 'hush' ? 1 : 0);
      g.drawImage(bg, -cam, 0, dims.ww, dims.h);
      if (night > 0 && night < 1) { g.globalAlpha = night; g.drawImage(background(look, 1), -cam, 0, dims.ww, dims.h); g.globalAlpha = 1; }
      landmarks(g, W, from, to, k, look, night, now);
      // where things should end up
      if (P.hints !== 'hard' && G.phase !== 'watch') ghosts(g, W, look);
      let pa = points(from), pb = points(to);
      const order = W.order.slice().sort((x, y) => (W.ents[x].cls === 'folk') - (W.ents[y].cls === 'folk') || (pb[x] ? pb[x].y : 0) - (pb[y] ? pb[y].y : 0));
      const held = [];
      order.forEach(id => {
        const ia = W.order.indexOf(id), sa = from.e[ia], sb = to.e[ia];
        if (sb[4] && sa[4]) { hiddenMark(g, W.ents[id], sb[0], now); return; }
        if (sb[1] || sa[1]) { held.push(id); return; }
        drawEnt(g, id, pa, pb, k, sa, sb, now, night);
      });
      held.forEach(id => { const ia = W.order.indexOf(id); drawEnt(g, id, pa, pb, k, from.e[ia], to.e[ia], now, night); });
      foreground(g, W, look, night, now, to, from, k);
      emotes.forEach(em => bubble(g, em, pa, pb, k, now));
      if (view.say) speech(g, now, pb);
      drops.forEach(d => { g.globalAlpha = Math.max(0, 1 - d.t / d.life); g.fillStyle = d.c; g.beginPath(); g.arc(d.x, d.y, d.r, 0, 7); g.fill(); }); g.globalAlpha = 1;
    }

    // ---- the background: sky, hills in layers of paper, the ground, kept until the size or place changes
    function background(look, night) {
      const key = G.sc.id + ':' + night + ':' + dims.ww + 'x' + dims.h;
      bgCache = bgCache || {};
      if (bgCache[key]) return bgCache[key];
      const dpr = Math.min(2, window.devicePixelRatio || 1), cv = document.createElement('canvas');
      cv.width = Math.round(dims.ww * dpr); cv.height = Math.round(dims.h * dpr);
      const g = cv.getContext('2d'); g.scale(dpr, dpr);
      const w = dims.ww, h = dims.h, r = K.rng(G.sc.id + 'bg'), hush = G.sc.lang === 'hush', cam0 = cam;
      cam = 0;                                                // the background is the whole street, unpanned
      const dk = c => (night ? hexMix(c, NIGHT, hush ? 0.25 : 0.55) : c);
      const sky = g.createLinearGradient(0, 0, 0, h * 0.7);
      sky.addColorStop(0, dk(look.sky[0])); sky.addColorStop(1, dk(look.sky[1]));
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      if (night && !hush) {
        g.fillStyle = 'rgba(255,248,220,.85)';
        for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h * 0.42, s = 0.8 + r() * 1.4; star(g, x, y, s); }
        g.fillStyle = '#f3ecd2'; g.beginPath(); g.arc(w * 0.82, h * 0.14, h * 0.05, 0, 7); g.fill();
        g.fillStyle = dk(look.sky[0]); g.beginPath(); g.arc(w * 0.82 + h * 0.022, h * 0.13, h * 0.045, 0, 7); g.fill();
      } else if (!hush) {
        g.fillStyle = 'rgba(255,252,240,.7)';
        for (let i = 0; i < 3; i++) cloud(g, w * (0.15 + i * 0.33 + r() * 0.1), h * (0.1 + r() * 0.12), h * (0.04 + r() * 0.02));
        g.fillStyle = 'rgba(255,236,170,.9)'; g.beginPath(); g.arc(w * 0.86, h * 0.13, h * 0.045, 0, 7); g.fill();
      }
      if (hush) {                                             // the roof of the quarry
        g.fillStyle = dk('#2d2823');
        g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h * 0.12);
        for (let x = w; x >= 0; x -= w / 14) g.lineTo(x, h * (0.12 + r() * 0.1));
        g.closePath(); g.fill();
      }
      const hz = dims.base - dims.unit * 0.9;                // the far edge of the ground
      look.hills.forEach((c, i) => {
        const rise = Math.max(dims.unit * (2.3 - i * 0.62), (hz - h * 0.3) * (1 - i * 0.28)), top = Math.max(h * 0.18, hz - rise), amp = Math.max(dims.unit * (0.75 - i * 0.14), rise * 0.28);
        const path = new Path2D(); path.moveTo(0, h);
        const n = 5 + i * 2; let prevx = 0, prevy = top + amp * (r() - 0.5);
        path.lineTo(0, prevy);
        for (let j = 1; j <= n; j++) { const x = (w * j) / n, y = top + amp * (r() - 0.5) * 2; path.quadraticCurveTo((prevx + x) / 2, Math.min(prevy, y) - amp * 0.6, x, y); prevx = x; prevy = y; }
        path.lineTo(w, h); path.closePath();
        paper(g, path, dk(c), 2.5);
      });
      // the ground and its path
      const gpath = new Path2D(); gpath.moveTo(0, h); gpath.lineTo(0, hz + dims.unit * 0.1);
      gpath.bezierCurveTo(w * 0.3, hz - dims.unit * 0.08, w * 0.7, hz + dims.unit * 0.18, w, hz); gpath.lineTo(w, h); gpath.closePath();
      paper(g, gpath, dk(look.ground), 3);
      const pp = new Path2D(); const y0 = dims.base;
      pp.moveTo(0, y0 + dims.unit * 0.16);
      for (let x = 0; x <= w; x += 8) pp.lineTo(x, y0 + Math.sin((x - dims.m) / dims.step * 1.9 + 0.6) * dims.unit * 0.06 + dims.unit * 0.16);
      for (let x = w; x >= 0; x -= 8) pp.lineTo(x, y0 + Math.sin((x - dims.m) / dims.step * 1.9 + 0.6) * dims.unit * 0.06 - dims.unit * 0.1);
      pp.closePath();
      g.fillStyle = dk(look.path); g.fill(pp);
      // the spots: flat stones along the path
      for (let p = 0; p < dims.n; p++) { g.fillStyle = dk(hexMix(look.path, '#000000', 0.1)); g.beginPath(); g.ellipse(sx(p), sy(p) + dims.unit * 0.03, dims.unit * 0.22, dims.unit * 0.06, 0, 0, 7); g.fill(); }
      // grass tufts and pebbles for texture
      g.strokeStyle = dk(hexMix(look.ground, '#000000', 0.25)); g.lineWidth = 1;
      for (let i = 0; i < 40; i++) { const x = r() * w, y = dims.base + dims.unit * 0.3 + r() * (h - dims.base); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 2, y - 5); g.moveTo(x, y); g.lineTo(x + 2, y - 6); g.stroke(); }
      // paper grain
      g.fillStyle = night ? 'rgba(255,255,255,.025)' : 'rgba(80,60,30,.035)';
      for (let i = 0; i < 500; i++) g.fillRect(r() * w, r() * h, 1.2, 1.2);
      cam = cam0;
      bgCache[key] = cv;
      return cv;
    }
    function paper(g, path, fill, lift) {                    // a cut-out: its shadow, the paper, an inked edge
      g.save(); g.translate(0, lift || 2.5); g.fillStyle = 'rgba(40,28,16,.18)'; g.fill(path); g.restore();
      g.fillStyle = fill; g.fill(path);
      g.strokeStyle = K.alpha(INK, 0.55); g.lineWidth = 1.4; g.lineJoin = 'round'; g.stroke(path);
    }
    function star(g, x, y, s) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? s * 0.4 : s * 1.6; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); }
    function cloud(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, 7); g.arc(x + r * 1.1, y + r * 0.2, r * 0.8, 0, 7); g.arc(x - r * 1.1, y + r * 0.25, r * 0.7, 0, 7); g.fill(); }
    const ink = (g, wdt) => { g.strokeStyle = INK; g.lineWidth = wdt || Math.max(1.3, dims.unit * 0.028); g.lineJoin = 'round'; g.lineCap = 'round'; };
    function cut(g, fill, lift) { g.save(); g.translate(0, lift == null ? 2 : lift); g.fillStyle = 'rgba(40,28,16,.2)'; g.fill(); g.restore(); g.fillStyle = fill; g.fill(); ink(g); g.stroke(); }

    // ---- landmarks
    function landmarks(g, W, from, to, k, look, night, now) {
      const u = dims.unit, dk = c => (night > 0.5 && G.sc.lang !== 'hush' ? hexMix(c, NIGHT, 0.35) : c);
      W.land.forEach((l, p) => {
        if (!l) return;
        const x = sx(p), y = sy(p) - (WET[l] ? 0 : dims.unit * 0.2);
        g.save(); g.translate(x, y); if (!WET[l]) g.scale(0.94, 0.94);
        LM[l] && LM[l](g, u, dk, { p, W, open: to.open[p], was: from.open[p], k, bridge: to.bridge[p] || (from.bridge[p] && k > 0.5), night, now, look });
        g.restore();
      });
      // rubble where the roof came down
      W.land.forEach((l, p) => { const f = to.fall[p] ? (from.fall[p] ? 1 : k) : 0; if (W.loose[p]) looseRock(g, sx(p), sy(p), u, f, now); });
    }
    const WET = { river: 1, ford: 1, dock: 1, pool: 1, reeds: 1, bridge: 1, shaft: 1 };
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
      gate(g, u, dk, o) {
        const open = o.open ? (o.was ? 1 : o.k) : (o.was ? 1 - o.k : 0);
        [-0.42, 0.42].forEach(x => { g.beginPath(); g.rect(x * u - u * 0.06, -u * 0.85, u * 0.12, u * 0.85); cut(g, dk('#8f6a45')); });
        g.save(); g.translate(-u * 0.36, 0); g.scale(Math.cos(open * 1.35), 1);
        g.beginPath(); g.rect(0, -u * 0.7, u * 0.72, u * 0.08); g.rect(0, -u * 0.36, u * 0.72, u * 0.08); cut(g, dk('#c79a62'), 1);
        g.beginPath(); g.moveTo(u * 0.04, -u * 0.3); g.lineTo(u * 0.68, -u * 0.64); ink(g); g.stroke();
        g.restore();
      },
      river(g, u, dk, o) { water(g, u, dk, o, 0.6); },
      ford(g, u, dk, o) { water(g, u, dk, o, o.night > 0.5 ? 0.25 : 0.6, true); },
      bridge(g, u, dk) { g.beginPath(); g.moveTo(-u * 0.7, u * 0.05); g.quadraticCurveTo(0, -u * 0.35, u * 0.7, u * 0.05); g.lineTo(u * 0.7, u * 0.14); g.quadraticCurveTo(0, -u * 0.24, -u * 0.7, u * 0.14); g.closePath(); cut(g, dk('#a77b4e')); },
      mill(g, u, dk, o) {
        g.beginPath(); g.rect(-u * 0.6, -u * 1.05, u * 0.8, u * 1.05); cut(g, dk('#dccaa6'));
        g.beginPath(); g.moveTo(-u * 0.7, -u * 1); g.lineTo(-u * 0.2, -u * 1.45); g.lineTo(u * 0.3, -u * 1); g.closePath(); cut(g, dk('#8c5d3c'));
        const t = (o.now || 0) * 0.6; g.save(); g.translate(u * 0.36, -u * 0.45);
        g.beginPath(); g.arc(0, 0, u * 0.42, 0, 7); cut(g, dk('#b0875a'), 1);
        ink(g); for (let i = 0; i < 6; i++) { const a = t + i * Math.PI / 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * u * 0.42, Math.sin(a) * u * 0.42); g.stroke(); }
        g.restore();
        g.beginPath(); g.rect(-u * 0.38, -u * 0.38, u * 0.18, u * 0.38); cut(g, dk('#6c4a30'), 0);
      },
      kiln(g, u, dk, o) {
        g.beginPath(); g.moveTo(-u * 0.62, 0); g.bezierCurveTo(-u * 0.62, -u * 1.1, u * 0.62, -u * 1.1, u * 0.62, 0); g.closePath(); cut(g, dk('#c77b52'));
        g.beginPath(); g.rect(u * 0.18, -u * 1.25, u * 0.16, u * 0.5); cut(g, dk('#9e5a3b'));
        g.beginPath(); g.moveTo(-u * 0.2, 0); g.lineTo(-u * 0.2, -u * 0.3); g.arc(0, -u * 0.3, u * 0.2, Math.PI, 0); g.lineTo(u * 0.2, 0); g.closePath();
        const fl = 0.75 + 0.25 * Math.sin((o.now || 0) * 7); cut(g, dk(K.mix('#f6a33a', '#ffd36a', fl)), 0);
        g.strokeStyle = K.alpha(INK, 0.3); g.lineWidth = 1; [-0.4, 0, 0.4].forEach(x => { g.beginPath(); g.moveTo(x * u, -u * 0.62); g.lineTo(x * u + u * 0.1, -u * 0.5); g.stroke(); });
      },
      stall(g, u, dk) {
        [-0.5, 0.5].forEach(x => { g.beginPath(); g.rect(x * u - u * 0.04, -u * 1.05, u * 0.08, u * 1.05); cut(g, dk('#8b6440')); });
        g.beginPath(); g.rect(-u * 0.55, -u * 0.5, u * 1.1, u * 0.12); cut(g, dk('#c79a62'));
        g.beginPath(); g.moveTo(-u * 0.68, -u * 1); g.lineTo(u * 0.68, -u * 1); g.lineTo(u * 0.56, -u * 1.26); g.lineTo(-u * 0.56, -u * 1.26); g.closePath(); cut(g, dk('#f1e5c8'));
        g.save(); g.clip(); g.fillStyle = dk(LOOK.mbe.accent); for (let i = -4; i < 4; i += 2) { g.fillRect(i * u * 0.17, -u * 1.3, u * 0.17, u * 0.35); } g.restore();
        g.beginPath(); g.moveTo(-u * 0.68, -u * 1); g.lineTo(u * 0.68, -u * 1); g.lineTo(u * 0.56, -u * 1.26); g.lineTo(-u * 0.56, -u * 1.26); g.closePath(); ink(g); g.stroke();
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
      ledge(g, u, dk) {
        g.beginPath(); g.moveTo(-u * 0.6, u * 0.1); g.lineTo(-u * 0.55, -u * 0.25); g.lineTo(u * 0.9, -u * 0.25); g.lineTo(u * 1.1, u * 0.1); g.closePath(); cut(g, dk('#a39578'));
        g.beginPath(); g.moveTo(u * 0.2, -u * 0.25); g.lineTo(u * 0.5, -u * 1.6); g.lineTo(u * 1.2, -u * 1.9); g.lineTo(u * 1.3, -u * 0.25); g.closePath(); cut(g, dk('#8d8068'));
        g.strokeStyle = K.alpha(INK, 0.35); g.lineWidth = 1; g.beginPath(); g.moveTo(u * 0.6, -u * 1.2); g.lineTo(u * 0.8, -u * 0.8); g.lineTo(u * 0.7, -u * 0.5); g.stroke();
      },
      dock(g, u, dk, o) { water(g, u, dk, o, 0.6); g.beginPath(); g.rect(-u * 0.55, -u * 0.1, u * 1.1, u * 0.12); cut(g, dk('#a77b4e')); [-0.45, 0, 0.45].forEach(x => { g.beginPath(); g.rect(x * u - u * 0.04, -u * 0.02, u * 0.08, u * 0.26); cut(g, dk('#7d5a3a'), 0); }); },
      field(g, u, dk) { g.strokeStyle = dk('#8b9a3c'); g.lineWidth = 2; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * u * 0.16, 0); g.quadraticCurveTo(i * u * 0.16 + 3, -u * 0.25, i * u * 0.16 + 1, -u * 0.45); g.stroke(); g.fillStyle = dk('#d8b44a'); g.beginPath(); g.ellipse(i * u * 0.16 + 1, -u * 0.5, u * 0.035, u * 0.08, 0.2, 0, 7); g.fill(); } },
      shed(g, u, dk) { g.beginPath(); g.rect(-u * 0.45, -u * 0.6, u * 0.9, u * 0.6); cut(g, dk('#b48b5e')); g.beginPath(); g.moveTo(-u * 0.55, -u * 0.55); g.lineTo(u * 0.55, -u * 0.8); g.lineTo(u * 0.55, -u * 0.62); g.lineTo(-u * 0.55, -u * 0.38); g.closePath(); cut(g, dk('#6f7a7f')); g.beginPath(); g.rect(-u * 0.14, -u * 0.4, u * 0.28, u * 0.4); cut(g, dk('#6c4a30'), 0); },
      ridge(g, u, dk) { g.beginPath(); g.moveTo(-u * 0.8, u * 0.1); g.quadraticCurveTo(-u * 0.3, -u * 0.7, 0, -u * 0.7); g.quadraticCurveTo(u * 0.3, -u * 0.7, u * 0.8, u * 0.1); g.closePath(); cut(g, dk('#9aa86b')); g.beginPath(); g.moveTo(0, -u * 0.7); g.lineTo(0, -u * 1.15); g.lineTo(u * 0.3, -u * 1.05); g.lineTo(0, -u * 0.95); ink(g); g.fillStyle = dk('#e0634e'); g.fill(); g.stroke(); },
      reeds() {},
      shrine(g, u, dk) { g.beginPath(); g.rect(-u * 0.4, -u * 0.06, u * 0.8, u * 0.06); g.rect(-u * 0.32, -u * 0.95, u * 0.08, u * 0.9); g.rect(u * 0.24, -u * 0.95, u * 0.08, u * 0.9); cut(g, dk('#a0453a')); g.beginPath(); g.moveTo(-u * 0.55, -u * 0.95); g.quadraticCurveTo(0, -u * 1.08, u * 0.55, -u * 0.95); g.lineTo(u * 0.5, -u * 0.85); g.lineTo(-u * 0.5, -u * 0.85); g.closePath(); cut(g, dk('#3d3530')); },
      arch(g, u, dk) { g.beginPath(); g.moveTo(-u * 0.6, 0); g.lineTo(-u * 0.6, -u * 0.9); g.arc(0, -u * 0.9, u * 0.6, Math.PI, 0); g.lineTo(u * 0.6, 0); g.lineTo(u * 0.38, 0); g.lineTo(u * 0.38, -u * 0.9); g.arc(0, -u * 0.9, u * 0.38, 0, Math.PI, true); g.lineTo(-u * 0.38, 0); g.closePath(); cut(g, dk('#b6ab98')); },
      cart(g, u, dk) { g.beginPath(); g.moveTo(-u * 0.55, -u * 0.55); g.lineTo(u * 0.55, -u * 0.55); g.lineTo(u * 0.45, -u * 0.2); g.lineTo(-u * 0.45, -u * 0.2); g.closePath(); cut(g, dk('#b5763a')); [-0.3, 0.3].forEach(x => { g.beginPath(); g.arc(x * u, -u * 0.14, u * 0.14, 0, 7); cut(g, dk('#6c4a30'), 1); }); g.beginPath(); g.moveTo(u * 0.55, -u * 0.45); g.lineTo(u * 0.9, -u * 0.3); ink(g); g.stroke(); },
      shaft(g, u, dk) { g.beginPath(); g.ellipse(0, u * 0.02, u * 0.48, u * 0.14, 0, 0, 7); g.fillStyle = '#14110e'; g.fill(); ink(g); g.stroke(); [-0.5, 0.5].forEach(x => { g.beginPath(); g.rect(x * u - u * 0.05, -u * 1.0, u * 0.1, u * 1.0); cut(g, dk('#8f6a45')); }); g.beginPath(); g.rect(-u * 0.58, -u * 1.05, u * 1.16, u * 0.1); cut(g, dk('#8f6a45')); g.beginPath(); g.moveTo(0, -u * 0.95); g.lineTo(0, -u * 0.25); g.strokeStyle = INK; g.lineWidth = 1; g.stroke(); },
      pool(g, u, dk, o) { water(g, u, dk, o, 0.5); }
    };
    function water(g, u, dk, o, deep, ford) {
      const w2 = dims.step * 0.62, wav = (o.now || 0) * 2;
      g.beginPath(); g.moveTo(-w2, -u * 0.12); g.quadraticCurveTo(0, -u * 0.22, w2, -u * 0.12); g.lineTo(w2 * 1.1, u * 0.36); g.quadraticCurveTo(0, u * 0.46, -w2 * 1.1, u * 0.36); g.closePath();
      g.save(); g.translate(0, 2); g.fillStyle = 'rgba(40,28,16,.18)'; g.fill(); g.restore();
      g.fillStyle = dk(K.mix(o.look.water, '#ffffff', ford && deep < 0.5 ? 0.35 : 0)); g.fill(); ink(g); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 1.4;
      for (let i = 0; i < 3; i++) { const yy = -u * 0.02 + i * u * 0.12, off = Math.sin(wav + i) * 4; g.beginPath(); g.moveTo(-w2 * 0.6 + off, yy); g.quadraticCurveTo(-w2 * 0.3 + off, yy - 4, off, yy); g.quadraticCurveTo(w2 * 0.3 + off, yy + 4, w2 * 0.6 + off, yy); g.stroke(); }
      if (ford && deep < 0.5) { g.fillStyle = dk('#a89f8e'); [-0.4, 0, 0.4].forEach(x => { g.beginPath(); g.ellipse(x * w2, u * 0.12, u * 0.12, u * 0.05, 0, 0, 7); g.fill(); ink(g); g.stroke(); }); }
    }
    function looseRock(g, x, y, u, f, now) {
      if (f >= 1) {                                         // a heap of rubble across the way
        g.save(); g.translate(x, y);
        [[-0.35, 0, 0.3], [0.3, 0, 0.28], [0, -0.25, 0.32], [-0.15, -0.55, 0.22], [0.2, -0.5, 0.2]].forEach(q => { g.beginPath(); g.arc(q[0] * u, q[1] * u - u * 0.15, q[2] * u, 0, 7); cut(g, '#857867', 1); });
        g.restore(); return;
      }
      const top = dims.h * 0.16, yy = lerp(top + u * 0.2, y - u * 0.4, ease(f));
      g.save(); g.translate(x, f > 0 ? yy : top + u * 0.2);
      g.beginPath(); g.moveTo(-u * 0.4, -u * 0.2); g.lineTo(-u * 0.15, u * 0.25); g.lineTo(u * 0.2, u * 0.15); g.lineTo(u * 0.42, -u * 0.2); g.closePath(); cut(g, '#857867', 1);
      g.restore();
      if (!f) { g.strokeStyle = 'rgba(230,200,140,.45)'; g.lineWidth = 1; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(x - u * 0.3, top + u * 0.5); g.lineTo(x - u * 0.2, top + u * 0.8); g.moveTo(x + u * 0.25, top + u * 0.45); g.lineTo(x + u * 0.3, top + u * 0.7); g.stroke(); g.setLineDash([]); }
    }
    function foreground(g, W, look, night, now, to) {
      const u = dims.unit;
      W.land.forEach((l, p) => {                              // reeds stand in front of whoever is in them
        if (l !== 'reeds') return;
        const x = sx(p), y = sy(p);
        for (let i = -4; i <= 4; i++) { const xx = x + i * u * 0.11, hh = u * (0.9 + ((i * 7 + p) % 3) * 0.15), sway = Math.sin(now * 1.5 + i) * 2; g.beginPath(); g.moveTo(xx - 2, y + u * 0.18); g.quadraticCurveTo(xx + sway, y - hh * 0.5, xx + sway * 2, y - hh); g.lineTo(xx + 2, y + u * 0.18); g.closePath(); g.fillStyle = night > 0.5 ? '#3f5a3a' : '#7f9f4c'; g.fill(); ink(g, 1); g.stroke(); g.fillStyle = '#7a4f2e'; g.beginPath(); g.ellipse(xx + sway * 2, y - hh, 2.2, 5, 0, 0, 7); g.fill(); }
      });
      // darkness: what no lamp lights stays dark
      if (W.dark.some(Boolean)) {
        const lamps = [];
        W.order.forEach((id, k) => { const e = W.ents[id]; if (e.kind !== 'lamp' || to.e[k][3]) return; const pt = points(to)[id]; if (pt) lamps.push(pt); });
        W.dark.forEach((d, p) => {
          if (!d) return;
          const x = sx(p), y = sy(p), lit = lamps.some(q => Math.abs(q.x - x) <= dims.step * 1.1);
          if (lit) return;
          // the dark: a band of shadow with soft sides, darkest at the floor, a few glints of wet rock
          const x0 = x - dims.step * 0.62, x1 = x + dims.step * 0.62, top = dims.h * 0.1;
          const gr = g.createLinearGradient(x0, 0, x1, 0);
          gr.addColorStop(0, 'rgba(12,10,8,0)'); gr.addColorStop(0.18, 'rgba(12,10,8,.86)'); gr.addColorStop(0.82, 'rgba(12,10,8,.86)'); gr.addColorStop(1, 'rgba(12,10,8,0)');
          g.fillStyle = gr; g.fillRect(x0, top, x1 - x0, dims.h - top);
          g.fillStyle = 'rgba(255,240,200,.18)'; for (let i = 0; i < 4; i++) { const gx = x + Math.sin(p * 3.1 + i * 2.3) * dims.step * 0.3, gy = dims.base - dims.unit * (0.4 + i * 0.45); g.beginPath(); g.arc(gx, gy, 1.4, 0, 7); g.fill(); }
        });
        lamps.forEach(q => { const gr = g.createRadialGradient(q.x, q.y - u * 0.3, 2, q.x, q.y - u * 0.3, dims.step * 1.3); gr.addColorStop(0, 'rgba(255,214,120,.28)'); gr.addColorStop(1, 'rgba(255,214,120,0)'); g.fillStyle = gr; g.fillRect(q.x - dims.step * 1.4, 0, dims.step * 2.8, dims.h); });
      }
    }

    // ---- folk and things
    function drawEnt(g, id, pa, pb, k, sa, sb, now, night) {
      const W = G.W, e = W.ents[id], A = pa[id], B = pb[id];
      if (!A || !B) return;
      let x = lerp(A.x, B.x, k), y = lerp(A.y, B.y, k);
      const s = anim && anim.i >= 0 ? anim.step : null, mine = s && s.who.indexOf(id) >= 0;
      const walking = Math.abs(B.x - A.x) > 1 && k < 1 && e.cls === 'folk';
      if (walking) y -= Math.abs(Math.sin(k * Math.abs(B.x - A.x) / dims.unit * 3.2)) * dims.unit * 0.08;
      if (A.up !== B.up && e.cls !== 'folk') y -= Math.sin(k * Math.PI) * dims.unit * 0.25;
      if (s && mine && k < 1) {
        if (s.k === 'bump') x += Math.sin(k * Math.PI * 3) * dims.unit * 0.06 * (k > 0.6 ? 1 : 0);
        if (s.k === 'strain') x += Math.sin(now * 50) * 1.5;
        if (s.k === 'refuse' || s.k === 'huff') x += Math.sin(k * Math.PI * 6) * 2.5;
        if (s.k === 'startle' && id === s.who[1]) y -= Math.sin(k * Math.PI) * dims.unit * 0.3;
        if (s.k === 'nod') y += Math.sin(k * Math.PI * 4) * 1.5;
      }
      if (s && s.what && s.what.indexOf(id) >= 0 && (s.k === 'thud' || s.k === 'strain')) x += Math.sin(now * 40) * 1.2;
      const z = sb[2] && (sa[2] || k > 0.5);
      if (sb[3]) { if (e.kind === 'stone' || e.kind === 'log') sunkStone(g, e, x, y, sa[3] ? 1 : k); return; }
      if (e.cls === 'folk') {
        const face = Math.sign(B.x - A.x) || e.face || 1; if (Math.abs(B.x - A.x) > 1) e.face = face;
        const tsnap = anim && anim.i >= 0 ? anim.to : view.snap;
        folk(g, e, x, y, { face: e.face || 1, walk: walking ? k * Math.abs(B.x - A.x) / dims.unit * 3.2 : 0, z, now, carry: tsnap.e.some(q => q[1] === id), mood: mine ? s.k : '', night });
      } else thing(g, e, x, y, now, night, B.up);
    }
    function folk(g, e, x, y, o) {
      const u = dims.unit, H = u * (e.size === 'small' ? 0.62 : 0.86), bw = H * 0.78, lang = G.sc.lang;
      const col = FOLK[e.color] || FOLK.none, breath = Math.sin(o.now * 2.2 + x * 0.05) * 0.015;
      g.save(); g.translate(x, y);
      if (o.z) g.scale(1.04, 0.92);
      // feet
      const step = Math.sin(o.walk * Math.PI), fy = -H * 0.06;
      g.fillStyle = INK;
      g.beginPath(); g.ellipse(-bw * 0.2 + step * bw * 0.1, fy + Math.max(0, step) * -H * 0.06, bw * 0.15, H * 0.06, 0, 0, 7); g.fill();
      g.beginPath(); g.ellipse(bw * 0.2 - step * bw * 0.1, fy + Math.max(0, -step) * -H * 0.06, bw * 0.15, H * 0.06, 0, 0, 7); g.fill();
      // body
      const top = -H * (1 + breath), bot = -H * 0.08;
      const body = new Path2D();
      body.moveTo(-bw * 0.48, bot);
      body.bezierCurveTo(-bw * 0.56, top * 0.55, -bw * 0.42, top, 0, top);
      body.bezierCurveTo(bw * 0.42, top, bw * 0.56, top * 0.55, bw * 0.48, bot);
      body.quadraticCurveTo(0, bot + H * 0.07, -bw * 0.48, bot);
      g.save(); g.translate(0, 2); g.fillStyle = 'rgba(40,28,16,.22)'; g.fill(body); g.restore();
      g.fillStyle = col; g.fill(body);
      if (P.pat && e.color) { g.save(); g.clip(body); pattern(g, e.color, bw, H); g.restore(); }
      g.save(); g.clip(body); g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.ellipse(-bw * 0.18, top * 0.7, bw * 0.12, H * 0.16, -0.4, 0, 7); g.fill(); g.restore();
      ink(g); g.stroke(body);
      // the village's own touch
      tuft(g, lang, bw, top, col, e);
      // arms: up when carrying
      g.strokeStyle = INK; g.lineWidth = Math.max(1.6, u * 0.035); g.lineCap = 'round';
      if (o.carry) { g.beginPath(); g.moveTo(-bw * 0.44, top * 0.55); g.lineTo(-bw * 0.3, top * 1.08); g.moveTo(bw * 0.44, top * 0.55); g.lineTo(bw * 0.3, top * 1.08); g.stroke(); }
      else if (o.mood === 'shrug' || o.mood === 'many' || o.mood === 'who' || o.mood === 'none' || o.mood === 'puzzle' || o.mood === 'two') { g.beginPath(); g.moveTo(-bw * 0.46, top * 0.45); g.lineTo(-bw * 0.66, top * 0.62); g.moveTo(bw * 0.46, top * 0.45); g.lineTo(bw * 0.66, top * 0.62); g.stroke(); }
      else if (o.mood === 'huff') { g.beginPath(); g.moveTo(-bw * 0.4, top * 0.42); g.lineTo(bw * 0.2, top * 0.36); g.moveTo(bw * 0.4, top * 0.42); g.lineTo(-bw * 0.2, top * 0.36); g.stroke(); }
      else if (o.mood === 'push' || o.mood === 'strain' || o.mood === 'thud') { g.beginPath(); g.moveTo(bw * 0.4 * o.face, top * 0.45); g.lineTo(bw * 0.72 * o.face, top * 0.5); g.moveTo(bw * 0.3 * o.face, top * 0.35); g.lineTo(bw * 0.62 * o.face, top * 0.38); g.stroke(); }
      else { const sw = Math.sin(o.walk * Math.PI) * H * 0.05; g.beginPath(); g.moveTo(-bw * 0.47, top * 0.42); g.lineTo(-bw * 0.6, top * 0.22 + sw); g.moveTo(bw * 0.47, top * 0.42); g.lineTo(bw * 0.6, top * 0.22 - sw); g.stroke(); }
      // face
      const ex = bw * 0.17, ey = top * 0.66, er = H * (e.size === 'small' ? 0.12 : 0.1), look = o.face * er * 0.35;
      const blink = !o.z && ((o.now * 0.7 + (e.id.charCodeAt(0) * 0.37)) % 4.2) < 0.12;
      if (o.z || blink) { g.strokeStyle = INK; g.lineWidth = 1.5; [-ex, ex].forEach(q => { g.beginPath(); g.arc(q + look * 0.4, ey, er * 0.7, 0.2, Math.PI - 0.2); g.stroke(); }); }
      else {
        [-ex, ex].forEach(q => { g.fillStyle = '#fffdf6'; g.beginPath(); g.ellipse(q, ey, er * 0.85, er, 0, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.1; g.stroke(); g.fillStyle = INK; g.beginPath(); g.arc(q + look, ey + er * 0.1, er * 0.48, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(q + look + er * 0.18, ey - er * 0.15, er * 0.15, 0, 7); g.fill(); });
        if (o.mood === 'huff') { g.strokeStyle = INK; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-ex - er, ey - er * 1.4); g.lineTo(-ex + er * 0.6, ey - er * 0.9); g.moveTo(ex + er, ey - er * 1.4); g.lineTo(ex - er * 0.6, ey - er * 0.9); g.stroke(); }
        if (/many|who|puzzle|none|two|shrug|muddle|count/.test(o.mood)) { g.strokeStyle = INK; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-ex - er * 0.8, ey - er * 1.5); g.lineTo(-ex + er * 0.5, ey - er * 1.25); g.stroke(); }
      }
      g.fillStyle = 'rgba(232,110,110,.4)'; g.beginPath(); g.arc(-ex - er * 0.9, ey + er * 1.3, er * 0.5, 0, 7); g.arc(ex + er * 0.9, ey + er * 1.3, er * 0.5, 0, 7); g.fill();
      g.strokeStyle = INK; g.lineWidth = 1.3; g.beginPath();
      const my = ey + er * 1.6;
      if (o.z) { g.ellipse(look * 0.3, my, er * 0.25, er * 0.18, 0, 0, 7); }
      else if (/many|who|puzzle|none|two|muddle|count|startle|wake/.test(o.mood)) { g.ellipse(look * 0.3, my, er * 0.28, er * 0.34, 0, 0, 7); }
      else if (/huff|refuse|strain|bump|thud/.test(o.mood)) { g.moveTo(-er * 0.5, my + er * 0.2); g.quadraticCurveTo(0, my - er * 0.3, er * 0.5, my + er * 0.2); }
      else { g.moveTo(-er * 0.55 + look * 0.3, my); g.quadraticCurveTo(look * 0.3, my + er * 0.6, er * 0.55 + look * 0.3, my); }
      g.stroke();
      if (e.hat) hat(g, bw, top, lang);
      g.restore();
    }
    function pattern(g, c, bw, H) {
      g.fillStyle = 'rgba(255,255,255,.28)'; g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = Math.max(1.2, H * 0.04);
      if (c === 'red') { for (let i = -2; i <= 2; i++) for (let j = 1; j <= 5; j++) { g.beginPath(); g.arc(i * bw * 0.22 + (j % 2) * bw * 0.11, -j * H * 0.17, H * 0.035, 0, 7); g.fill(); } }
      else if (c === 'blue') { for (let j = 1; j <= 5; j++) { g.beginPath(); g.moveTo(-bw, -j * H * 0.16); g.lineTo(bw, -j * H * 0.16); g.stroke(); } }
      else if (c === 'yellow') { for (let j = 1; j <= 3; j++) { g.beginPath(); for (let i = -4; i <= 4; i++) g.lineTo(i * bw * 0.14, -j * H * 0.24 + (i % 2 ? H * 0.06 : -H * 0.04)); g.stroke(); } }
      else if (c === 'green') { for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * bw * 0.24 - bw * 0.3, 0); g.lineTo(i * bw * 0.24 + bw * 0.3, -H); g.stroke(); } }
    }
    function tuft(g, lang, bw, top, col, e) {
      const u = dims.unit;
      g.strokeStyle = INK; g.lineWidth = 1.3;
      if (e.hat) return;
      if (lang === 'tup') { g.fillStyle = '#7cae55'; g.beginPath(); g.ellipse(-bw * 0.08, top - bw * 0.1, bw * 0.08, bw * 0.16, -0.6, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.ellipse(bw * 0.09, top - bw * 0.12, bw * 0.08, bw * 0.17, 0.6, 0, 7); g.fill(); g.stroke(); }
      else if (lang === 'wen') { g.fillStyle = K.mix(col, '#ffffff', 0.35); g.beginPath(); g.moveTo(-bw * 0.2, top + 2); g.quadraticCurveTo(0, top - bw * 0.35, bw * 0.24, top + 2); g.closePath(); g.fill(); g.stroke(); }
      else if (lang === 'ash') { g.fillStyle = '#f0a43c'; g.beginPath(); g.moveTo(-bw * 0.1, top + 1); g.quadraticCurveTo(-bw * 0.12, top - bw * 0.2, 0, top - bw * 0.32); g.quadraticCurveTo(bw * 0.12, top - bw * 0.2, bw * 0.1, top + 1); g.closePath(); g.fill(); g.stroke(); }
      else if (lang === 'mbe') { g.fillStyle = '#c84f3c'; g.beginPath(); g.ellipse(0, top + bw * 0.06, bw * 0.4, bw * 0.12, 0, Math.PI, 0); g.fill(); g.stroke(); g.beginPath(); g.arc(bw * 0.3, top + bw * 0.02, bw * 0.07, 0, 7); g.fill(); g.stroke(); }
      else if (lang === 'hol') { g.fillStyle = K.mix(col, '#000000', 0.15); [-1, 1].forEach(s => { g.beginPath(); g.ellipse(s * bw * 0.3, top + bw * 0.05, bw * 0.07, bw * 0.2, s * 0.5, 0, 7); g.fill(); g.stroke(); }); }
      else if (lang === 'hush') { g.fillStyle = '#c9a24a'; g.beginPath(); g.ellipse(0, top + bw * 0.08, bw * 0.44, bw * 0.24, 0, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.rect(-bw * 0.48, top + bw * 0.06, bw * 0.96, bw * 0.06); g.fill(); g.stroke(); }
    }
    function hat(g, bw, top, lang) {
      const c = lang === 'hol' ? '#4a3a66' : lang === 'mbe' ? '#7a3d2a' : lang === 'hush' ? '#5a4a30' : '#3a3632';
      g.beginPath(); g.rect(-bw * 0.28, top - bw * 0.62, bw * 0.56, bw * 0.6); g.fillStyle = c; g.fill(); ink(g); g.stroke();
      g.beginPath(); g.ellipse(0, top + bw * 0.01, bw * 0.48, bw * 0.1, 0, 0, 7); g.fill(); g.stroke();
      g.fillStyle = lang === 'hol' ? '#d9b44a' : '#c9583f'; g.fillRect(-bw * 0.28, top - bw * 0.2, bw * 0.56, bw * 0.1);
    }
    function thing(g, e, x, y, now, night, up) {
      const u = dims.unit;
      g.save(); g.translate(x, y);
      const k = e.kind;
      if (k === 'stone') { g.beginPath(); g.moveTo(-u * 0.42, 0); g.bezierCurveTo(-u * 0.5, -u * 0.6, u * 0.1, -u * 0.8, u * 0.4, -u * 0.45); g.quadraticCurveTo(u * 0.55, -u * 0.1, u * 0.4, 0); g.closePath(); cut(g, '#a8a198'); g.strokeStyle = K.alpha(INK, 0.4); g.lineWidth = 1; g.beginPath(); g.moveTo(-u * 0.1, -u * 0.5); g.lineTo(0, -u * 0.3); g.lineTo(-u * 0.05, -u * 0.15); g.stroke(); g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.ellipse(-u * 0.18, -u * 0.45, u * 0.1, u * 0.05, -0.5, 0, 7); g.fill(); }
      else if (k === 'bell') { const s = up ? 0.8 : 1; g.scale(s, s); g.beginPath(); g.moveTo(-u * 0.34, 0); g.quadraticCurveTo(-u * 0.24, -u * 0.12, -u * 0.22, -u * 0.38); g.quadraticCurveTo(-u * 0.2, -u * 0.62, 0, -u * 0.62); g.quadraticCurveTo(u * 0.2, -u * 0.62, u * 0.22, -u * 0.38); g.quadraticCurveTo(u * 0.24, -u * 0.12, u * 0.34, 0); g.closePath(); cut(g, '#c98d3e'); g.beginPath(); g.arc(0, 0, u * 0.07, 0, 7); cut(g, '#7d5422', 0); g.strokeStyle = K.alpha(INK, 0.5); g.lineWidth = 1; g.beginPath(); g.moveTo(u * 0.08, -u * 0.55); g.lineTo(u * 0.02, -u * 0.35); g.lineTo(u * 0.1, -u * 0.2); g.stroke(); g.beginPath(); g.rect(-u * 0.06, -u * 0.72, u * 0.12, u * 0.1); cut(g, '#8a6230', 0); }
      else if (k === 'lamp') {
        const glow = night > 0.3 || G.W.dark.some(Boolean);
        if (glow) { const gr = g.createRadialGradient(0, -u * 0.25, 1, 0, -u * 0.25, u * 0.7); gr.addColorStop(0, 'rgba(255,220,130,.55)'); gr.addColorStop(1, 'rgba(255,220,130,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, -u * 0.25, u * 0.7, 0, 7); g.fill(); }
        g.beginPath(); g.rect(-u * 0.14, -u * 0.44, u * 0.28, u * 0.36); cut(g, glow ? '#ffd76e' : '#f3dc9a'); g.beginPath(); g.moveTo(-u * 0.18, -u * 0.44); g.lineTo(0, -u * 0.56); g.lineTo(u * 0.18, -u * 0.44); g.closePath(); cut(g, '#55493d', 0); g.beginPath(); g.rect(-u * 0.18, -u * 0.1, u * 0.36, u * 0.08); cut(g, '#55493d', 0); g.beginPath(); g.arc(0, -u * 0.6, u * 0.06, Math.PI, 0); ink(g, 1.3); g.stroke();
        g.fillStyle = '#e86f2c'; g.beginPath(); g.ellipse(0, -u * 0.25, u * 0.04, u * 0.08 + Math.sin(now * 9) * u * 0.01, 0, 0, 7); g.fill();
      }
      else if (k === 'lamb') {
        g.fillStyle = INK; [-0.18, -0.06, 0.08, 0.2].forEach(q => g.fillRect(q * u - 1.5, -u * 0.12, 3, u * 0.12));
        g.beginPath(); [[-0.2, -0.28], [0, -0.34], [0.18, -0.28], [-0.1, -0.2], [0.1, -0.2]].forEach(q => { g.moveTo(q[0] * u + u * 0.15, q[1] * u); g.arc(q[0] * u, q[1] * u, u * 0.15, 0, 7); }); cut(g, '#fbf7ee');
        g.beginPath(); g.ellipse(u * 0.3 * (e.face || 1), -u * 0.36, u * 0.1, u * 0.12, 0, 0, 7); cut(g, '#3b332c', 0);
        g.fillStyle = '#fff'; g.beginPath(); g.arc(u * 0.33 * (e.face || 1), -u * 0.38, u * 0.025, 0, 7); g.fill();
      }
      else if (k === 'basket') { g.beginPath(); g.moveTo(-u * 0.26, -u * 0.3); g.lineTo(u * 0.26, -u * 0.3); g.lineTo(u * 0.2, 0); g.lineTo(-u * 0.2, 0); g.closePath(); cut(g, '#c79a5b'); g.strokeStyle = K.alpha(INK, 0.4); g.lineWidth = 1; for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(-u * 0.25, -u * 0.1 * i); g.lineTo(u * 0.25, -u * 0.1 * i); g.stroke(); } g.beginPath(); g.arc(0, -u * 0.3, u * 0.2, Math.PI, 0); ink(g, 1.5); g.stroke(); }
      else if (k === 'jar') { const c = e.color ? FOLK[e.color] : '#c9784f'; g.beginPath(); g.moveTo(-u * 0.08, -u * 0.5); g.lineTo(-u * 0.08, -u * 0.42); g.quadraticCurveTo(-u * 0.28, -u * 0.36, -u * 0.24, -u * 0.14); g.quadraticCurveTo(-u * 0.2, 0, 0, 0); g.quadraticCurveTo(u * 0.2, 0, u * 0.24, -u * 0.14); g.quadraticCurveTo(u * 0.28, -u * 0.36, u * 0.08, -u * 0.42); g.lineTo(u * 0.08, -u * 0.5); g.closePath(); cut(g, c); if (P.pat && e.color) { g.save(); g.clip(); pattern(g, e.color, u * 0.5, u * 0.5); g.restore(); } g.beginPath(); g.ellipse(0, -u * 0.5, u * 0.1, u * 0.03, 0, 0, 7); ink(g, 1.2); g.stroke(); }
      else if (k === 'log') { g.beginPath(); g.rect(-u * 0.5, -u * 0.24, u * 0.9, u * 0.24); cut(g, '#9b6d42'); g.beginPath(); g.ellipse(u * 0.4, -u * 0.12, u * 0.07, u * 0.12, 0, 0, 7); cut(g, '#d8b07a', 0); }
      else if (k === 'key') { g.beginPath(); g.arc(-u * 0.12, -u * 0.12, u * 0.09, 0, 7); g.moveTo(-u * 0.03, -u * 0.12); g.lineTo(u * 0.2, -u * 0.12); g.lineTo(u * 0.2, -u * 0.04); ink(g, 2.2); g.strokeStyle = '#b8892e'; g.stroke(); }
      else if (k === 'pear') { g.beginPath(); g.moveTo(0, -u * 0.36); g.quadraticCurveTo(-u * 0.1, -u * 0.22, -u * 0.14, -u * 0.1); g.quadraticCurveTo(-u * 0.16, 0, 0, 0); g.quadraticCurveTo(u * 0.16, 0, u * 0.14, -u * 0.1); g.quadraticCurveTo(u * 0.1, -u * 0.22, 0, -u * 0.36); cut(g, '#b9c94b'); }
      g.restore();
    }
    function sunkStone(g, e, x, y, k) { const u = dims.unit; g.save(); g.translate(x, y + (1 - k) * -u * 0.3); g.beginPath(); g.ellipse(0, -u * 0.02, u * 0.36, u * 0.13, 0, 0, 7); cut(g, e.kind === 'log' ? '#9b6d42' : '#a8a198', 1); g.restore(); }
    function hiddenMark(g, e, p, now) {
      // each spot it might be at gets a small paper tag with a question mark (drawn once, for the first variant)
      const d = (G.sc.ents || '').split(';').map(x => x.trim()).find(x => x.split(/\s+/)[0] === e.id), m = d && d.match(/@([\d|]+)/);
      if (!m || m[1].indexOf('|') < 0 || p !== +m[1].split('|')[0]) return;
      m[1].split('|').forEach((q, i) => {
        const x = sx(+q), y = sy(+q) - dims.unit * (G.W.land[+q] ? 1.25 : 0.7) - Math.sin(now * 2 + i) * 2, r = Math.max(9, dims.unit * 0.17);
        g.save(); g.translate(x, y); g.rotate(-0.06 + i * 0.08);
        g.beginPath(); g.moveTo(0, r * 1.5); g.lineTo(0, r); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke();
        g.beginPath(); K.rr ? K.rr(g, -r, -r, r * 2, r * 2, 4) : g.rect(-r, -r, r * 2, r * 2); cut(g, '#fbf6e8', 1.5);
        g.fillStyle = INK; g.font = '700 ' + Math.round(r * 1.3) + 'px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, 1);
        g.restore();
      });
    }

    function ghosts(g, W, look) {
      if (G.sc.goals) return;
      preds(G.sc.goal).forEach(pr => {
        const w = pr.split(/\s+/); if (w[0] !== 'at' && w[0] !== 'on') return;
        const e = W.ents[w[1]]; if (!e) return;
        let p = /^#\d+$/.test(w[2]) ? +w[2].slice(1) : W.land.indexOf(w[2]); if (p < 0) return;
        const x = sx(p), y = sy(p), u = dims.unit, h = e.cls === 'folk' ? folkH(e) : u * 0.45;
        g.save(); g.setLineDash([3, 3]); g.strokeStyle = K.alpha(INK, 0.55); g.lineWidth = 1.4;
        g.beginPath(); g.ellipse(x, y - h * 0.5 + u * 0.04, u * 0.26, h * 0.52, 0, 0, 7); g.stroke();
        g.setLineDash([]); g.fillStyle = K.alpha(look.accent, 0.9); g.beginPath(); g.moveTo(x + u * 0.22, y - h - u * 0.05); g.lineTo(x + u * 0.22, y - h - u * 0.35); g.lineTo(x + u * 0.42, y - h - u * 0.27); g.lineTo(x + u * 0.22, y - h - u * 0.2); g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.moveTo(x + u * 0.22, y - h - u * 0.05); g.lineTo(x + u * 0.22, y - h - u * 0.36); g.stroke();
        g.restore();
      });
    }
    function bubble(g, em, pa, pb, k, now) {
      const W = G.W, e = W.ents[em.id], A = pa[em.id], B = pb[em.id]; if (!e || !A || !B || !em.txt) return;
      const x = lerp(A.x, B.x, k), y = lerp(A.y, B.y, k) - (e.cls === 'folk' ? folkH(e) : dims.unit * 0.5) - dims.unit * 0.22 - (e.hat ? dims.unit * 0.4 : 0);
      const t = anim ? Math.min(1, anim.t * 5) : 1, s = 0.6 + 0.4 * t, fs = Math.max(12, dims.unit * 0.26);
      g.save(); g.translate(x, y - Math.sin(now * 3) * 1.5); g.scale(s, s);
      g.font = '700 ' + fs + 'px ' + K.colors().font;
      const tw = Math.max(fs * 0.9, g.measureText(em.txt).width + fs * 0.6);
      g.beginPath(); K.rr(g, -tw / 2, -fs * 1.3, tw, fs * 1.3, fs * 0.45); g.moveTo(-3, 0); g.lineTo(0, 5); g.lineTo(3, 0);
      g.fillStyle = '#fffdf4'; g.fill(); ink(g, 1.2); g.stroke();
      g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(em.txt, 0, -fs * 0.62);
      g.restore();
    }
    // the sentence said aloud, in a bubble: from the speaker (you, at the top) or from someone in the scene
    function speech(g, now, pb) {
      const sy2 = view.say; if (!sy2 || sy2.t > 5.5) return;
      const W = G.W, toks = sy2.toks, h = Math.max(20, Math.min(34, dims.unit * 0.5)), gap = 4, lang = G.sc.lang;
      const gls = toks.map(t => { const lx = lexOf(G.L)[t]; return glyph(lang, t, lang === 'mbe' && lx && lx.c === 'U' ? lx.m : null); });
      let tw = gls.reduce((a, q) => a + q.w * h / 32 + gap, -gap) + 16;
      const max = dims.w - 16, sc = tw > max ? max / tw : 1;
      let x, y;
      const e = sy2.who && W.ents[sy2.who], pt = e && pb[sy2.who];
      if (pt) { x = K.clamp(pt.x, tw * sc / 2 + 8, dims.w - tw * sc / 2 - 8); y = pt.y - folkH(e) - dims.unit * 0.35 - (e.hat ? dims.unit * 0.4 : 0); }
      else { x = dims.w / 2; y = Math.max(h * sc + 22, dims.base - dims.unit * 2.6); }
      const a = Math.min(1, sy2.t * 4) * (sy2.t > 4.8 ? Math.max(0, (5.5 - sy2.t) / 0.7) : 1);
      g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(sc, sc);
      g.beginPath(); K.rr(g, -tw / 2, -h - 12, tw, h + 12, 10);
      if (pt) { g.moveTo(-5, 0); g.lineTo(0, 7); g.lineTo(5, 0); }
      g.fillStyle = '#fffdf4'; g.fill(); ink(g, 1.2); g.stroke();
      let cx = -tw / 2 + 8;
      g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = 2.4 * 32 / h > 3 ? 2.2 : 2.2; g.lineCap = 'round'; g.lineJoin = 'round';
      gls.forEach(q => { g.save(); g.translate(cx, -h - 6); g.scale(h / 32, h / 32); g.lineWidth = 2.4; q.p.forEach(p => { const pp = new Path2D(p.d); if (p.fill) g.fill(pp); else g.stroke(pp); }); g.restore(); cx += q.w * h / 32 + gap; });
      g.restore();
    }

    F.peek = () => ({ G: G && { i: G.i, id: G.sc.id, phase: G.phase, demo: G.demo, words: G.words.slice(), tries: G.tries, errand: G.errand, known: G.sc.known, sol: G.sc.sol }, busy: !!anim, at: D.state.at, st: D.state.st, gl: D.state.gl, wish: D.state.wish });
  }

  Cade.registerWidget({
    name: 'Pocket Linguist',
    description: 'Watch tiny paper folk act out sentences in six invented languages, work out the grammar and direct the rescues nobody has shown you',
    icon: '🗣️',
    tags: 'game,puzzle,language,grammar,deduction,story,linguistics,conlang,words,notebook,adventure',
    open
  });
})();
