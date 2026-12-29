/* Prerequisite Trail — name a skill you want to learn, connect what it needs, check off what you
 * know: what can be learned next glows. Skills are shared by all trails (known in one is known in
 * the others); a trail is its goal and everything below it. 28 ready-made trails in prereq-trails.js.
 * Rules, layout and in/out need no page: node txt/widgets/prereq/prereq.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // What is kept. skills { id, u, o, n name, t home trail, x ready-made key, k day known, a area,
  // h hours, s sure 0–3, no note, nb rest of the note on this device, ln links, rs resources,
  // st steps [[text, 0|1]], rv refresh after days, rf day last refreshed }
  // edges { id: 'a>b' (a needs b), u }   trails { id, u, o, name, g goal skill, lib }   gone { id: when }
  // =========================================================================
  const DAY = /^\d{4}-\d\d-\d\d$/;
  const LIMIT = 178000;                                     // what may go into the synced blob
  const str = (v, n) => String(v == null ? '' : v).slice(0, n);
  const norm = s => String(s || '').toLowerCase().replace(/[‘’`]/g, "'").replace(/&/g, ' and ').replace(/[^a-z0-9+#']+/g, ' ').trim();
  const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const byO = (a, b) => (a.o || 0) - (b.o || 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const ends = id => { const i = id.indexOf('>'); return [id.slice(0, i), id.slice(i + 1)]; };

  function cleanSkill(r) {
    if (!isObj(r) || !r.id || typeof r.id !== 'string') return null;
    const x = { id: str(r.id, 40), u: +r.u || 0, o: +r.o || 0, n: str(r.n, 120).replace(/\s+/g, ' ').trim() || 'Untitled' };
    if (r.t) x.t = str(r.t, 40);
    if (r.x) x.x = str(r.x, 40);
    if (DAY.test(r.k)) x.k = r.k;
    if (r.a) x.a = str(r.a, 40);
    const h = +r.h; if (h > 0 && h < 100000) x.h = Math.round(h * 2) / 2 || 0.5;
    const s = r.s | 0; if (s > 0) x.s = K.clamp(s, 1, 3);
    if (r.no) x.no = str(r.no, 20000);
    if (r.nb && x.no) x.nb = 1;
    if (Array.isArray(r.ln)) { const l = r.ln.filter(v => typeof v === 'string' && v.trim()).map(v => str(v.trim(), 600)).slice(0, 30); if (l.length) x.ln = l; }
    if (r.rs) x.rs = str(r.rs, 4000);
    if (Array.isArray(r.st)) { const l = r.st.filter(v => Array.isArray(v) && v[0]).map(v => [str(v[0], 200), v[1] ? 1 : 0]).slice(0, 40); if (l.length) x.st = l; }
    const rv = r.rv | 0; if (rv > 0) x.rv = K.clamp(rv, 1, 730);
    if (DAY.test(r.rf)) x.rf = r.rf;
    return x;
  }
  function clean(raw) {
    raw = isObj(raw) ? raw : {};
    const skills = [], seen = new Set();
    (Array.isArray(raw.skills) ? raw.skills : []).forEach(r => { const x = cleanSkill(r); if (x && !seen.has(x.id)) { seen.add(x.id); skills.push(x); } });
    const edges = [], es = new Set();
    (Array.isArray(raw.edges) ? raw.edges : []).forEach(r => {
      if (!isObj(r) || typeof r.id !== 'string' || es.has(r.id)) return;
      const m = /^([^>]+)>([^>]+)$/.exec(r.id);
      if (!m || m[1] === m[2] || !seen.has(m[1]) || !seen.has(m[2])) return;
      es.add(r.id); edges.push({ id: r.id, u: +r.u || 0 });
    });
    const trails = [], ts = new Set();
    (Array.isArray(raw.trails) ? raw.trails : []).forEach(r => {
      if (!isObj(r) || !r.id || typeof r.id !== 'string' || ts.has(r.id) || !seen.has(r.g)) return;
      ts.add(r.id); const t = { id: str(r.id, 40), u: +r.u || 0, o: +r.o || 0, name: str(r.name, 80).trim() || 'Trail', g: r.g }; if (r.lib) t.lib = str(r.lib, 40); trails.push(t);
    });
    const gone = {};
    if (isObj(raw.gone)) Object.keys(raw.gone).forEach(k => { const v = +raw.gone[k]; if (v > 0 && !seen.has(k) && !es.has(k) && !ts.has(k)) gone[k] = v; });
    skills.sort(byO); edges.sort(byId); trails.sort(byO);
    return { skills, edges: unloop(edges), trails, gone };
  }
  // Two devices can each add one half of a circle. Then the newest connection of it goes; the same on every device.
  function unloop(edges) {
    const need = new Map(), indeg = new Map();
    edges.forEach(e => { const [a, b] = ends(e.id); if (!need.has(a)) need.set(a, []); need.get(a).push(b); indeg.set(b, (indeg.get(b) || 0) + 1); if (!indeg.has(a)) indeg.set(a, 0); });
    const q = [...indeg.keys()].filter(v => !indeg.get(v));
    for (let i = 0; i < q.length; i++) (need.get(q[i]) || []).forEach(b => { indeg.set(b, indeg.get(b) - 1); if (!indeg.get(b)) q.push(b); });
    if (q.length === indeg.size) return edges;               // no circle: the usual case
    const keep = [], adj = new Map();
    edges.slice().sort((x, y) => x.u - y.u || (x.id < y.id ? -1 : 1)).forEach(e => { const [a, b] = ends(e.id); if (path(adj, b, a)) return; if (!adj.has(a)) adj.set(a, []); adj.get(a).push(b); keep.push(e); });
    return keep.sort(byId);
  }
  function merge(a, b) {
    const g = {};
    [a.gone, b.gone].forEach(x => Object.keys(x || {}).forEach(id => { g[id] = Math.max(g[id] || 0, +x[id] || 0); }));
    const S = K.mergeRows(a.skills, b.skills, g, null, 1e6), E = K.mergeRows(a.edges, b.edges, g, null, 1e6), T = K.mergeRows(a.trails, b.trails, g, null, 1e6);
    const live = new Set([].concat(S.rows, E.rows, T.rows).map(r => r.id)), gone = {};
    Object.keys(g).filter(id => !live.has(id)).sort((x, y) => g[y] - g[x] || (x < y ? -1 : 1)).slice(0, 4000).forEach(id => { gone[id] = g[id]; });
    return { skills: S.rows, edges: E.rows.sort(byId), trails: T.rows, gone };
  }

  // =========================================================================
  // The graph: who needs what
  // =========================================================================
  function graph(st) {
    const need = new Map(), by = new Map(), sk = new Map(), names = new Map();
    st.skills.forEach(s => { sk.set(s.id, s); need.set(s.id, []); by.set(s.id, []); const k = norm(s.n); if (!names.has(k)) names.set(k, s.id); });
    st.edges.forEach(e => { const [a, b] = ends(e.id); if (need.has(a) && need.has(b)) { need.get(a).push(b); by.get(b).push(a); } });
    const o = id => sk.get(id).o;
    need.forEach(l => l.sort((x, y) => o(x) - o(y))); by.forEach(l => l.sort((x, y) => o(x) - o(y)));
    return { need, by, sk, names, st };
  }
  function reach(adj, from, set) {
    set = set || new Set();
    const stack = [].concat(from).reverse();
    while (stack.length) { const v = stack.pop(); if (set.has(v)) continue; set.add(v); const l = adj.get(v) || []; for (let i = l.length - 1; i >= 0; i--) if (!set.has(l[i])) stack.push(l[i]); }
    return set;
  }
  // the shortest way from a to b along adj, or null
  function path(adj, a, b) {
    const prev = new Map([[a, null]]), q = [a];
    for (let i = 0; i < q.length; i++) {
      const v = q[i];
      if (v === b) { const out = []; for (let x = b; x != null; x = prev.get(x)) out.unshift(x); return out; }
      (adj.get(v) || []).forEach(w => { if (!prev.has(w)) { prev.set(w, v); q.push(w); } });
    }
    return null;
  }
  // may a need b? A circle is refused with the way around it: b → … → a
  function canLink(G, a, b) {
    if (a === b) return { ok: false, why: 'self' };
    if (!G.sk.has(a) || !G.sk.has(b)) return { ok: false, why: 'gone' };
    if (G.need.get(a).includes(b)) return { ok: false, why: 'have' };
    const w = path(G.need, b, a);
    if (w) return { ok: false, why: 'circle', way: w };
    return { ok: true };
  }
  function link(st, a, b, now, G) {
    const c = canLink(G || graph(st), a, b);
    if (!c.ok) return c;
    const id = a + '>' + b; delete st.gone[id];
    st.edges.push({ id, u: now }); st.edges.sort(byId);
    return c;
  }
  function unlink(st, a, b, now) {
    const id = a + '>' + b, n = st.edges.length;
    st.edges = st.edges.filter(e => e.id !== id);
    if (st.edges.length === n) return false;
    st.gone[id] = now; return true;
  }
  const nextO = rows => rows.reduce((m, r) => Math.max(m, r.o || 0), 0) + 1;
  function addSkill(st, name, now, extra) {
    const s = Object.assign({ id: K.uid(), u: now, o: nextO(st.skills), n: str(name, 120).replace(/\s+/g, ' ').trim() || 'Untitled' }, extra || {});
    st.skills.push(s); return s;
  }
  function addTrail(st, name, goalId, now, lib) {
    const t = { id: K.uid(), u: now, o: nextO(st.trails), name: str(name, 80).trim() || 'Trail', g: goalId }; if (lib) t.lib = lib;
    st.trails.push(t); return t;
  }
  const findName = (st, name) => { const k = norm(name); return k ? st.skills.find(s => norm(s.n) === k) || null : null; };

  // A trail: its goal, what was made in it, and everything they need.
  function members(G, tr) {
    const start = [tr.g].concat(G.st.skills.filter(s => s.t === tr.id && s.id !== tr.g).map(s => s.id)).filter(id => G.sk.has(id));
    return [...reach(G.need, start)].sort((x, y) => G.sk.get(x).o - G.sk.get(y).o || (x < y ? -1 : 1));
  }
  function due(s, today) {
    if (!s.k || !s.rv) return false;
    return K.dayNo(today) >= K.dayNo(s.rf && s.rf > s.k ? s.rf : s.k) + s.rv;
  }
  // known · refresh (known, but its time to look at it again came) · next (all it needs is known) · locked
  function status(G, id, today) {
    const s = G.sk.get(id);
    if (!s) return 'locked';
    if (s.k) return due(s, today) ? 'refresh' : 'known';
    return G.need.get(id).every(b => G.sk.get(b).k) ? 'next' : 'locked';
  }
  const below = (G, id) => { const r = reach(G.need, G.need.get(id)); r.delete(id); return [...r]; };
  // prerequisites first (a topological order), the deepest first where it is free
  function order(G, ids) {
    const set = new Set(ids), out = [], seen = new Set();
    const visit = v => { if (seen.has(v)) return; seen.add(v); G.need.get(v).forEach(b => { if (set.has(b)) visit(b); }); out.push(v); };
    ids.forEach(visit);
    return out;
  }
  // The way to a skill: everything in it not known yet, in an order to learn it, with the hours.
  function wayTo(G, id) {
    const all = [...reach(G.need, [id])], left = order(G, all.filter(v => !G.sk.get(v).k));
    const hours = left.reduce((s, v) => s + (G.sk.get(v).h || 0), 0), guess = left.filter(v => !G.sk.get(v).h).length;
    return { left, hours, guess, all: all.length };
  }
  // what each lesson that can be taken now opens at once, and leads to in the end (inside ids)
  function unlocks(G, ids, today) {
    const set = new Set(ids);
    return ids.filter(v => status(G, v, today) === 'next').map(v => {
      const opens = G.by.get(v).filter(a => set.has(a) && !G.sk.get(a).k && G.need.get(a).every(b => b === v || G.sk.get(b).k)).length;
      const up = reach(G.by, [v]); let leads = 0; up.forEach(a => { if (a !== v && set.has(a) && !G.sk.get(a).k) leads++; });
      return { id: v, opens, leads };
    }).sort((x, y) => y.leads - x.leads || y.opens - x.opens || G.sk.get(x.id).o - G.sk.get(y.id).o);
  }

  // ---- changes that touch more than one row
  function removeSkill(st, id, now) {
    st.skills = st.skills.filter(s => s.id !== id); st.gone[id] = now;
    st.edges = st.edges.filter(e => { const [a, b] = ends(e.id); if (a === id || b === id) { st.gone[e.id] = now; return false; } return true; });
    st.trails = st.trails.filter(t => { if (t.g === id) { st.gone[t.id] = now; return false; } return true; });
  }
  // A trail goes with what only it has; what other trails use stays.
  function removeTrail(st, tid, now) {
    const G = graph(st), tr = st.trails.find(t => t.id === tid); if (!tr) return 0;
    const others = new Set(); st.trails.forEach(t => { if (t.id !== tid) members(G, t).forEach(v => others.add(v)); });
    const mine = members(G, tr).filter(v => !others.has(v));
    st.trails = st.trails.filter(t => t.id !== tid); st.gone[tid] = now;
    mine.forEach(v => removeSkill(st, v, now));
    st.skills.forEach(s => { if (s.t === tid) { delete s.t; s.u = now; } });
    return mine.length;
  }
  // b goes into a: its connections, its notes, its being known
  function mergeSkills(st, keep, drop, now) {
    const A = st.skills.find(s => s.id === keep), B = st.skills.find(s => s.id === drop);
    if (!A || !B || keep === drop) return null;
    const G0 = graph(st), needs = G0.need.get(drop).slice(), by = G0.by.get(drop).slice();
    if (B.k && (!A.k || B.k < A.k)) A.k = B.k;
    ['x', 'a', 'h', 's', 'rv', 'rf', 't'].forEach(k => { if (A[k] == null && B[k] != null) A[k] = B[k]; });
    if (B.no) A.no = A.no ? A.no + '\n\n' + B.no : B.no;
    if (B.rs) A.rs = A.rs ? A.rs + '\n' + B.rs : B.rs;
    if (B.ln) A.ln = [...new Set((A.ln || []).concat(B.ln))].slice(0, 30);
    if (B.st) A.st = (A.st || []).concat(B.st.filter(x => !(A.st || []).some(y => y[0] === x[0]))).slice(0, 40);
    A.u = now;
    st.trails.forEach(t => { if (t.g === drop) { t.g = keep; t.u = now; } });
    removeSkill(st, drop, now);
    let skipped = 0;
    needs.forEach(b => { const G = graph(st); if (b !== keep && !G.need.get(keep).includes(b) && !link(st, keep, b, now, G).ok) skipped++; });
    by.forEach(a => { const G = graph(st); if (a !== keep && !G.need.get(a).includes(keep) && !link(st, a, keep, now, G).ok) skipped++; });
    return { skipped };
  }
  // a needs b → a needs m needs b
  function insertBetween(st, a, b, name, now) {
    const G = graph(st); if (!G.need.get(a) || !G.need.get(a).includes(b)) return { ok: false, why: 'gone' };
    let m = findName(st, name);
    if (m && (m.id === a || m.id === b)) return { ok: false, why: 'self' };
    if (m) {                                                  // one that is there already: both halves must fit
      const t = JSON.parse(JSON.stringify(st)); unlink(t, a, b, now);
      const c1 = link(t, a, m.id, now); if (!c1.ok && c1.why !== 'have') return c1;
      const c2 = link(t, m.id, b, now); if (!c2.ok && c2.why !== 'have') return c2;
      Object.assign(st, t); return { ok: true, id: m.id };
    }
    const home = G.sk.get(a).t;
    m = addSkill(st, name, now, home ? { t: home } : null);
    unlink(st, a, b, now); link(st, a, m.id, now); link(st, m.id, b, now);
    return { ok: true, id: m.id, made: true };
  }
  // the next refresh comes later each time: it forgets gently
  function refreshed(s, today) { s.rf = today; if (s.rv) s.rv = Math.min(730, Math.round(s.rv * 1.5)); }

  // Undo: the rows as they were, as new edits (so another device takes them too).
  function restore(cur, was, now) {
    const out = JSON.parse(JSON.stringify(was)); out.gone = Object.assign({}, cur.gone);
    ['skills', 'edges', 'trails'].forEach(k => {
      const then = new Map(was[k].map(r => [r.id, r])), nowRows = new Map(cur[k].map(r => [r.id, r]));
      out[k].forEach(r => { const c = nowRows.get(r.id); if (!c || !K.same(c, r)) r.u = now; delete out.gone[r.id]; });
      cur[k].forEach(r => { if (!then.has(r.id)) out.gone[r.id] = now; });
    });
    return out;
  }
  // Too big for the synced copy: the longest notes keep their beginning there, the rest stays on this device.
  function spill(st, limit) {
    const out = {}; let size = JSON.stringify(st).length;
    if (size <= (limit || LIMIT)) return { state: st, out };
    st = JSON.parse(JSON.stringify(st));
    st.skills.filter(s => (s.no || '').length > 300).sort((a, b) => b.no.length - a.no.length || byId(a, b)).forEach(s => {
      if (size <= (limit || LIMIT)) return;
      const cut = s.no.slice(0, 240).replace(/\s+\S*$/, '') + '…';
      out[s.id] = s.no; size -= s.no.length - cut.length; s.no = cut; s.nb = 1;
    });
    return { state: st, out, full: size > (limit || LIMIT) };
  }

  // =========================================================================
  // Layout: layers from the goal down, few crossings, straight where it can be
  // =========================================================================
  function crossOf(order, adjDown, pos) {
    let c = 0;
    for (let r = 0; r < order.length - 1; r++) {
      const e = [];
      order[r].forEach(v => (adjDown.get(v) || []).forEach(w => e.push([pos.get(v), pos.get(w)])));
      for (let i = 0; i < e.length; i++) for (let j = i + 1; j < e.length; j++) if ((e[i][0] - e[j][0]) * (e[i][1] - e[j][1]) < 0) c++;
    }
    return c;
  }
  function pav(y, wt) {                                     // the closest rising row of numbers (pool adjacent violators)
    const bl = [];
    y.forEach((v, i) => { bl.push({ s: v * wt[i], w: wt[i], n: 1 }); while (bl.length > 1) { const a = bl[bl.length - 2], b = bl[bl.length - 1]; if (a.s / a.w <= b.s / b.w) break; a.s += b.s; a.w += b.w; a.n += b.n; bl.pop(); } });
    const out = []; bl.forEach(b => { for (let k = 0; k < b.n; k++) out.push(b.s / b.w); });
    return out;
  }
  // ids (in a fixed order) and the graph → { nodes: Map id → { x, y, w, h, r }, edges: [{ a, b, pts }], W, H, cross }
  // pts run from b (what is needed) to a (what needs it); lr: the goal on the right, what it needs to the left
  function layout(ids, G, opt) {
    const o = Object.assign({ w: 128, h: 50, gw: 150, gap: 16, lgap: 58, lr: false, goal: null }, opt);
    const set = new Set(ids), need = new Map(), by = new Map();
    ids.forEach(v => { need.set(v, []); by.set(v, []); });
    ids.forEach(v => (G.need.get(v) || []).forEach(b => { if (set.has(b)) { need.get(v).push(b); by.get(b).push(v); } }));
    // ranks: the longest way down from a top
    const rank = new Map(), indeg = new Map(ids.map(v => [v, by.get(v).length]));
    const tops = ids.filter(v => !indeg.get(v)).sort((x, y) => (x === o.goal ? -1 : y === o.goal ? 1 : 0));
    const q = tops.slice(); tops.forEach(v => rank.set(v, 0));
    for (let i = 0; i < q.length; i++) { const v = q[i]; need.get(v).forEach(b => { rank.set(b, Math.max(rank.get(b) || 0, rank.get(v) + 1)); indeg.set(b, indeg.get(b) - 1); if (!indeg.get(b)) q.push(b); }); }
    ids.forEach(v => { if (!rank.has(v)) rank.set(v, 0); });
    const R = ids.reduce((m, v) => Math.max(m, rank.get(v)), 0) + 1;
    // long edges get stops on the layers between
    const down = new Map(), up = new Map(), chains = [], real = new Set(ids), rankOf = new Map(rank);
    const addAdj = (a, b) => { if (!down.has(a)) down.set(a, []); if (!up.has(b)) up.set(b, []); down.get(a).push(b); up.get(b).push(a); };
    ids.forEach(v => { down.set(v, down.get(v) || []); up.set(v, up.get(v) || []); });
    ids.forEach(a => need.get(a).forEach(b => {
      const chain = [a]; for (let r = rank.get(a) + 1; r < rank.get(b); r++) { const d = '\u0000' + a + '>' + b + ':' + r; rankOf.set(d, r); down.set(d, []); up.set(d, []); chain.push(d); }
      chain.push(b); for (let i = 0; i < chain.length - 1; i++) addAdj(chain[i], chain[i + 1]);
      chains.push({ a, b, chain });
    }));
    // a first order: depth first from the tops
    let ord = Array.from({ length: R }, () => []);
    const placed = new Set(), visit = v => { if (placed.has(v)) return; placed.add(v); ord[rankOf.get(v)].push(v); down.get(v).forEach(visit); };
    tops.forEach(visit); ids.forEach(visit);
    const pos = new Map(), setPos = () => ord.forEach(l => l.forEach((v, i) => pos.set(v, i)));
    setPos();
    let best = crossOf(ord, down, pos), bestOrd = ord.map(l => l.slice());
    const pairCross = (u, w, nb) => { let c = 0; nb.get(u).forEach(x => nb.get(w).forEach(y => { if (pos.get(x) > pos.get(y)) c++; })); return c; };
    const all = ord.reduce((m, l) => m + l.length, 0), sweeps = all > 160 ? 6 : all > 90 ? 12 : 20;   // big maps: fewer rounds, the phone stays quick
    for (let it = 0; it < sweeps && best > 0; it++) {
      const goDown = it % 2 === 0, nb = goDown ? up : down;
      for (let k = 1; k < R; k++) {
        const r = goDown ? k : R - 1 - k, l = ord[r], key = new Map();
        l.forEach((v, i) => { const n = nb.get(v); key.set(v, n.length ? n.reduce((s, w) => s + pos.get(w), 0) / n.length : i); });
        l.sort((x, y) => key.get(x) - key.get(y) || pos.get(x) - pos.get(y)); l.forEach((v, i) => pos.set(v, i));
      }
      for (let pass = 0, better = true; pass < 4 && better; pass++) {                   // swap neighbors while it helps
        better = false;
        ord.forEach(l => { for (let i = 0; i < l.length - 1; i++) { const u = l[i], w = l[i + 1]; if (pairCross(u, w, up) + pairCross(u, w, down) > pairCross(w, u, up) + pairCross(w, u, down)) { l[i] = w; l[i + 1] = u; pos.set(w, i); pos.set(u, i + 1); better = true; } } });
      }
      const c = crossOf(ord, down, pos);
      if (c < best) { best = c; bestOrd = ord.map(l => l.slice()); }
    }
    ord = bestOrd; setPos();
    // places across the layers: as near as can be to the neighbors, never closer than the gap
    const breadth = v => (!real.has(v) ? 6 : o.lr ? o.h : v === o.goal ? o.gw : o.w);
    const sep = (u, w) => (breadth(u) + breadth(w)) / 2 + (real.has(u) && real.has(w) ? o.gap : o.gap * 0.6);
    const x = new Map();
    ord.forEach(l => { let at = 0; l.forEach((v, i) => { if (i) at += sep(l[i - 1], v); x.set(v, at); }); const mid = at / 2; l.forEach(v => x.set(v, x.get(v) - mid)); });
    for (let it = 0, its = all > 160 ? 18 : 36; it < its; it++) {
      const mode = it % 3;                                   // 0 from above, 1 from below, 2 both
      for (let k = 0; k < R; k++) {
        const r = mode === 1 ? R - 1 - k : k, l = ord[r]; if (!l.length) continue;
        const want = [], wt = [], off = []; let acc = 0;
        l.forEach((v, i) => {
          if (i) acc += sep(l[i - 1], v); off.push(acc);
          const n = (mode !== 1 ? up.get(v) : []).concat(mode !== 0 ? down.get(v) : []);
          if (!n.length) { want.push(x.get(v) - acc); wt.push(0.15); return; }
          let s = 0, ws = 0; n.forEach(w => { const k2 = !real.has(v) && !real.has(w) ? 4 : !real.has(v) || !real.has(w) ? 2 : 1; s += x.get(w) * k2; ws += k2; });
          want.push(s / ws - acc); wt.push(ws);
        });
        pav(want, wt).forEach((z, i) => x.set(l[i], z + off[i]));
      }
    }
    // to coordinates
    let lo = Infinity, hi = -Infinity;
    x.forEach((v, id) => { lo = Math.min(lo, v - breadth(id) / 2); hi = Math.max(hi, v + breadth(id) / 2); });
    const nodes = new Map(), stepTB = o.h + o.lgap, stepLR = o.w + o.lgap + 10, gw = o.goal && real.has(o.goal) && !o.lr ? o.gw : o.w;
    const center = v => {                                    // the middle of a node or a stop
      const c = x.get(v) - lo, r = rankOf.get(v);
      return o.lr ? [(R - 1 - r) * stepLR + o.w / 2, c] : [c, r * stepTB + o.h / 2];
    };
    ids.forEach(v => { const [cx, cy] = center(v), w = !o.lr && v === o.goal ? gw : o.w; nodes.set(v, { x: cx - w / 2, y: cy - o.h / 2, w, h: o.h, r: rank.get(v) }); });
    // ports spread along the side so that lines meet the box apart
    const ports = new Map();
    const spread = (v, list, side) => {
      const n = nodes.get(v), k = list.length; if (!k) return;
      list.sort((p, q2) => { const a1 = center(p), b1 = center(q2); return o.lr ? a1[1] - b1[1] : a1[0] - b1[0]; });
      const room = (o.lr ? n.h - 16 : n.w - 40), stepP = k > 1 ? Math.min(12, room / (k - 1)) : 0;
      list.forEach((w, i) => ports.set(v + side + w, (i - (k - 1) / 2) * stepP));
    };
    ids.forEach(v => { spread(v, down.get(v).slice(), 'd'); spread(v, up.get(v).slice(), 'u'); });
    const edges = chains.map(c => {
      const a = nodes.get(c.a), b = nodes.get(c.b), ch = c.chain, pa = ports.get(c.a + 'd' + ch[1]) || 0, pb = ports.get(c.b + 'u' + ch[ch.length - 2]) || 0;
      const pts = [o.lr ? [b.x + b.w, b.y + b.h / 2 + pb] : [b.x + b.w / 2 + pb, b.y]];
      for (let i = ch.length - 2; i > 0; i--) pts.push(center(ch[i]));
      pts.push(o.lr ? [a.x, a.y + a.h / 2 + pa] : [a.x + a.w / 2 + pa, a.y + a.h]);
      return { a: c.a, b: c.b, pts };
    });
    const W = o.lr ? R * stepLR - o.lgap - 10 : hi - lo, H = o.lr ? hi - lo : R * stepTB - o.lgap;
    return { nodes, edges, W: Math.max(W, o.w), H: Math.max(H, o.h), cross: best, ranks: R, lr: !!o.lr };
  }
  // a smooth line through the points: the tangent runs along the layers' axis at each one
  function segs(pts, lr) {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i], q = pts[i + 1];
      out.push(lr ? [p, [p[0] + (q[0] - p[0]) / 2, p[1]], [q[0] - (q[0] - p[0]) / 2, q[1]], q] : [p, [p[0], p[1] + (q[1] - p[1]) / 2], [q[0], q[1] - (q[1] - p[1]) / 2], q]);
    }
    return out;
  }
  function bez(s, t) { const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t; return [a * s[0][0] + b * s[1][0] + c * s[2][0] + d * s[3][0], a * s[0][1] + b * s[1][1] + c * s[2][1] + d * s[3][1]]; }
  function along(pts, lr, t) {                              // a point at t (0…1) of the whole line
    const s = segs(pts, lr); if (!s.length) return pts[0];
    const k = Math.min(s.length - 1e-9, Math.max(0, t) * s.length), i = Math.floor(k);
    return bez(s[i], k - i);
  }

  // =========================================================================
  // In and out: outlines, Mermaid, JSON. All come as { title, nodes: [{ name, known, … }], links: [[i needs j]] }
  // =========================================================================
  const BULLET = /^(?:[-*+•]\s+|\d+[.)]\s+)?(?:\[([ xX✓✔-])\]\s*)?/;
  function parseOutline(text) {
    const lines = String(text || '').replace(/\r/g, '').replace(/\t/g, '    ').split('\n');
    let title = '';
    const nodes = [], links = [], stack = [], idx = new Map();
    lines.forEach(raw => {
      if (!raw.trim() || /^\s*(```|[-=_*]{3,}\s*$)/.test(raw)) return;
      const hm = /^\s*#{1,6}\s+(.+?)\s*#*\s*$/.exec(raw);
      if (hm) { if (!title && !nodes.length) title = hm[1].trim(); return; }
      const ind = raw.length - raw.replace(/^\s+/, '').length, body = raw.trim(), m = BULLET.exec(body);
      let name = body.slice(m[0].length).replace(/\s*\((?:see above|above)\)\s*$/i, '').replace(/^\*\*(.+)\*\*$/, '$1').trim(), note = '';
      const dash = /^(.+?)\s+(?:—|--)\s+(.+)$/.exec(name); if (dash) { name = dash[1].trim(); note = dash[2].trim(); }
      if (!name) return;
      const key = norm(name); let i = idx.get(key);
      if (i == null) { i = nodes.length; idx.set(key, i); nodes.push({ name: name.slice(0, 120), known: !!(m[1] && /[xX✓✔]/.test(m[1])), note }); }
      else { if (m[1] && /[xX✓✔]/.test(m[1])) nodes[i].known = true; if (note && !nodes[i].note) nodes[i].note = note; }
      while (stack.length && stack[stack.length - 1].ind >= ind) stack.pop();
      if (stack.length) { const p = stack[stack.length - 1].i; if (p !== i && !links.some(l => l[0] === p && l[1] === i)) links.push([p, i]); }
      stack.push({ ind, i });
    });
    return { title, nodes, links };
  }
  function toOutline(G, tr) {
    const out = ['# ' + tr.name], seen = new Set(), ids = members(G, tr), set = new Set(ids);
    const put = (v, d) => {
      const s = G.sk.get(v), again = seen.has(v);
      out.push('  '.repeat(d) + '- [' + (s.k ? 'x' : ' ') + '] ' + s.n + (again && G.need.get(v).some(b => set.has(b)) ? ' (see above)' : ''));
      if (again) return; seen.add(v);
      G.need.get(v).forEach(b => { if (set.has(b)) put(b, d + 1); });
    };
    put(tr.g, 0);
    ids.forEach(v => { if (!seen.has(v) && !G.by.get(v).some(a => set.has(a))) put(v, 0); });
    return out.join('\n') + '\n';
  }
  const mq = s => '"' + String(s).replace(/"/g, '#quot;').replace(/[\[\]{}<>]/g, ' ') + '"';
  function toMermaid(G, tr) {
    const ids = members(G, tr), name = new Map(ids.map((v, i) => [v, 's' + (i + 1)])), out = ['graph TD'];
    ids.forEach(v => out.push('  ' + name.get(v) + '[' + mq(G.sk.get(v).n) + ']'));
    ids.forEach(v => G.need.get(v).forEach(b => { if (name.has(b)) out.push('  ' + name.get(v) + ' --> ' + name.get(b)); }));
    const known = ids.filter(v => G.sk.get(v).k).map(v => name.get(v));
    out.push('  classDef known fill:#d4efdd,stroke:#2f8f5f,color:#123');
    if (known.length) out.push('  class ' + known.join(',') + ' known');
    return out.join('\n') + '\n';
  }
  function fromMermaid(text) {
    const nodes = [], links = [], key = new Map(), known = new Set();
    let title = '';
    const node = spec => {
      const m = /^([A-Za-z0-9_\-]+)\s*(?:\[\(?\[?"?([^\]"]*)"?\]?\)?\]|\(\(?"?([^)"]*)"?\)?\)|\{"?([^}"]*)"?\}|>"?([^\]"]*)"?\])?\s*(?::::\s*\w+)?$/.exec(spec.trim());
      if (!m) return -1;
      const label = (m[2] || m[3] || m[4] || m[5] || '').replace(/#quot;/g, '"').replace(/<br\s*\/?>/gi, ' ').trim();
      let i = key.get(m[1]);
      if (i == null) { i = nodes.length; key.set(m[1], i); nodes.push({ name: label || m[1], known: false, id: m[1] }); } else if (label) nodes[i].name = label;
      return i;
    };
    String(text || '').replace(/\r/g, '').split(/\n|;(?=\s*(?:\n|$|[A-Za-z]))/).forEach(raw => {
      const l = raw.replace(/%%.*$/, '').trim();
      if (!l || /^(graph|flowchart)\b/i.test(l) || /^(classDef|style|linkStyle|subgraph|end|direction|click)\b/i.test(l)) { const tm = /^title\s+(.+)$/i.exec(l); if (tm) title = tm[1]; return; }
      const cm = /^class\s+([\w,\-\s]+?)\s+known\s*$/i.exec(l); if (cm) { cm[1].split(',').forEach(n => known.add(n.trim())); return; }
      const parts = l.split(/\s*(?:-->|==>|-\.->|---|-\.-|===)\s*(?:\|[^|]*\|\s*)?/);
      const at = parts.map(p => node(p));
      for (let i = 0; i < at.length - 1; i++) if (at[i] >= 0 && at[i + 1] >= 0 && at[i] !== at[i + 1]) links.push([at[i], at[i + 1]]);
    });
    nodes.forEach(n => { if (known.has(n.id)) n.known = true; delete n.id; });
    return { title, nodes, links };
  }
  function toJSON(G, trs, about) {
    return { kind: 'prerequisite-trail', version: 1, trails: trs.map(tr => {
      const ids = members(G, tr), set = new Set(ids);
      return { name: tr.name, goal: G.sk.get(tr.g).n, skills: ids.map(v => {
        const s = G.sk.get(v), x = { name: s.n }, ab = about ? about(s.x) : '';
        if (ab) x.about = ab; if (s.k) x.known = s.k; if (s.a) x.area = s.a; if (s.h) x.hours = s.h; if (s.s) x.sure = s.s; if (s.no) x.note = s.no;
        if (s.ln) x.links = s.ln; if (s.rs) x.resources = s.rs; if (s.st) x.steps = s.st.map(y => ({ text: y[0], done: !!y[1] })); if (s.rv) x.refreshDays = s.rv;
        const n = G.need.get(v).filter(b => set.has(b)).map(b => G.sk.get(b).n); if (n.length) x.needs = n;
        return x;
      }) };
    }) };
  }
  function fromJSON(obj) {
    const list = isObj(obj) && Array.isArray(obj.trails) ? obj.trails : isObj(obj) && Array.isArray(obj.skills) ? [obj] : [];
    return list.filter(isObj).map(t => {
      const nodes = [], idx = new Map(), links = [];
      (Array.isArray(t.skills) ? t.skills : []).forEach(s => {
        if (!isObj(s) || !String(s.name || '').trim()) return;
        const k = norm(s.name); if (idx.has(k)) return; idx.set(k, nodes.length);
        nodes.push({ name: str(s.name, 120).trim(), known: DAY.test(s.known) ? s.known : !!s.known, note: str(s.note, 20000), about: str(s.about, 400), a: str(s.area, 40), h: +s.hours || 0, s: s.sure | 0, ln: Array.isArray(s.links) ? s.links.filter(x => typeof x === 'string') : [], rs: str(s.resources, 4000),
          st: Array.isArray(s.steps) ? s.steps.filter(isObj).map(y => [str(y.text, 200), y.done ? 1 : 0]).filter(y => y[0]) : [], rv: s.refreshDays | 0, needs: Array.isArray(s.needs) ? s.needs : [] });
      });
      nodes.forEach((n, i) => { n.needs.forEach(m => { const j = idx.get(norm(m)); if (j != null && j !== i) links.push([i, j]); }); delete n.needs; });
      const gi = idx.get(norm(t.goal));
      return { title: str(t.name, 80) || (gi != null ? nodes[gi].name : ''), goal: gi, nodes, links };
    }).filter(t => t.nodes.length);
  }
  // Puts a graph into the state: into the trail of that name (or a new one); skills of the same name
  // are the same skill; what is there is never written over, only what is missing is filled in.
  // o: { trail: id to put it into, under: skill id the tops are needed by, lib }
  function absorb(st, g, now, o) {
    o = o || {};
    let tr = o.trail ? st.trails.find(t => t.id === o.trail) : g.title ? st.trails.find(t => norm(t.name) === norm(g.title)) : null;
    const res = { added: 0, linked: 0, refused: 0, known: 0, trail: null };
    if (!g.nodes.length) return res;
    const today = K.dayKey(new Date(now)), map = [];
    const inTrail = tr ? new Set(members(graph(st), tr)) : new Set();
    g.nodes.forEach(n => {
      let s = null; const k = norm(n.name);
      if (tr) s = st.skills.find(x => inTrail.has(x.id) && norm(x.n) === k);
      if (!s) s = findName(st, n.name);
      if (!s) { s = addSkill(st, n.name, now); res.added++; }
      let ch = false;
      const fill = (key, v) => { if (v != null && v !== '' && v !== 0 && !(Array.isArray(v) && !v.length) && (s[key] == null || s[key] === '')) { s[key] = v; ch = true; } };
      fill('x', n.x); fill('a', n.a); fill('h', n.h > 0 ? Math.round(n.h * 2) / 2 : 0); fill('s', n.s > 0 ? K.clamp(n.s, 1, 3) : 0); fill('rs', n.rs); fill('rv', n.rv > 0 ? K.clamp(n.rv, 1, 730) : 0);
      fill('no', n.note || (n.about && !n.x ? n.about : '')); fill('st', n.st && n.st.length ? n.st : null); fill('ln', n.ln && n.ln.length ? n.ln.slice(0, 30) : null);
      if (n.known && !s.k) { s.k = DAY.test(n.known) ? n.known : today; ch = true; res.known++; }
      if (ch) s.u = now;
      map.push(s.id);
    });
    if (!tr) {
      const needed = new Set(g.links.map(l => l[1])), roots = g.nodes.map((n, i) => i).filter(i => !needed.has(i));
      let goal = g.goal != null ? map[g.goal] : roots.length === 1 ? map[roots[0]] : null;
      if (!goal) { const s = findName(st, g.title || 'New trail') || addSkill(st, g.title || 'New trail', now); goal = s.id; roots.forEach(i => { if (link(st, goal, map[i], now).ok) res.linked++; }); }
      tr = addTrail(st, g.title || G0name(st, goal), goal, now, o.lib);
    }
    res.trail = tr.id;
    map.forEach(id => { const s = st.skills.find(x => x.id === id); if (s && !s.t && id !== tr.g) { s.t = tr.id; } });
    let G = graph(st);
    g.links.forEach(([i, j]) => { if (map[i] === map[j]) return; const c = link(st, map[i], map[j], now, G); if (c.ok) { res.linked++; G = graph(st); } else if (c.why === 'circle') res.refused++; });
    if (o.under) { const needed = new Set(g.links.map(l => l[1])); g.nodes.forEach((n, i) => { if (!needed.has(i) && map[i] !== o.under) { const c = link(st, o.under, map[i], now, G); if (c.ok) { res.linked++; G = graph(st); } else if (c.why === 'circle') res.refused++; } }); }
    return res;
  }
  const G0name = (st, id) => (st.skills.find(s => s.id === id) || {}).n || 'Trail';

  // ---- the ready-made trails: lines of "Name | hours | area | what it is | needs; needs"
  const libCache = new Map();
  function libTrail(L) {
    if (libCache.has(L.id)) return libCache.get(L.id);
    const nodes = [], idx = new Map(), links = [], bad = [];
    L.text.trim().split('\n').forEach((line, i) => {
      const p = line.split('|').map(s => s.trim());
      nodes.push({ name: p[0], h: +p[1] || 0, a: p[2] || '', about: p[3] || '', x: L.id + '.' + i, needs: p[4] ? p[4].split(';').map(s => s.trim()).filter(Boolean) : [] });
      if (idx.has(norm(p[0]))) bad.push('twice: ' + p[0]); idx.set(norm(p[0]), i);
    });
    nodes.forEach((n, i) => n.needs.forEach(m => { const j = idx.get(norm(m)); if (j == null) bad.push(n.name + ' needs a missing ' + m); else links.push([i, j]); }));
    const t = { title: L.name, goal: 0, nodes, links, lib: L.id, bad };
    libCache.set(L.id, t); return t;
  }
  const hrs = h => (!h ? '' : h < 1 ? Math.round(h * 60) + ' min' : (Math.round(h * 2) / 2) + ' h');

  const Model = { clean, merge, unloop, graph, reach, path, canLink, link, unlink, addSkill, addTrail, findName, members, status, due, below, order, wayTo, unlocks,
    removeSkill, removeTrail, mergeSkills, insertBetween, refreshed, restore, spill, layout, segs, bez, along, parseOutline, toOutline, toMermaid, fromMermaid, toJSON, fromJSON,
    absorb, libTrail, norm, hrs, LIMIT };
  if (NODE) { module.exports = Model; return; }
  if (typeof window.Cade === 'undefined') return;

    // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('prereq.css');
  const ID = 'prereq', LIB_URL = './txt/widgets/prereq/prereq-trails.js';
  const CATS = ['Music', 'Math & code', 'Kitchen', 'Art', 'Body', 'Games & words', 'Making & home', 'Life'];
  const ZMIN = 0.25, ZMAX = 2.6, PAD = 70;
  const lib = () => window.__prereqTrails || [];
  const libOf = id => lib().find(t => t.id === id) || null;
  function about(x) {
    if (!x) return '';
    const i = x.lastIndexOf('.'), L = libOf(x.slice(0, i)); if (!L) return '';
    const n = libTrail(L).nodes[+x.slice(i + 1)]; return n ? n.about : '';
  }
  const libHours = L => libTrail(L).nodes.reduce((s, n) => s + n.h, 0);
  const REVIEW = [[0, 'Never'], [14, '2 weeks'], [30, '1 month'], [90, '3 months'], [180, '6 months'], [365, '1 year']];
  const HOURS = [0, 0.5, 1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 80, 100, 150, 200, 300];
  const SURE = [[0, 'Not yet'], [1, 'A little'], [2, 'Mostly'], [3, 'Solid']];

  function open() {
    const P = K.prefs(ID, { at: '', sel: '', dir: 'tb', locked: 1, areas: 1, big: 0, calm: 0, view: 'map', cams: {}, tip: 0 });
    let ready = false;
    const F = K.panel({
      id: ID, title: '🌳 Prerequisite Trail', size: [980, 720], cls: 'pq', sound: true,
      html: `<div class="pq-top"><button type="button" class="pq-name" data-act="trails" aria-label="Trails"><b class="ck-cut"></b>${K.icon('down')}</button><span class="pq-prog"></span></div>
        <div class="pq-next ck-chips line" aria-label="Next"></div>
        <div class="ck-stage pq-stage ck-hold"><canvas aria-label="Trail map"></canvas>
          <div class="pq-zoom"><button type="button" class="ck-b sq" data-act="zin" aria-label="Zoom in">${K.icon('plus')}</button><button type="button" class="ck-b sq" data-act="zout" aria-label="Zoom out">${K.icon('minus')}</button><button type="button" class="ck-b sq" data-act="fit" aria-label="Fit">${K.icon('expand')}</button></div>
          <div class="pq-hi" hidden><span class="ck-cut"></span><button type="button" class="ck-b sm" data-act="unhi">${K.icon('x')}</button></div></div>
        <div class="ck-bar">
          <button type="button" class="ck-tool" data-act="add">${K.icon('plus')}Add</button>
          <button type="button" class="ck-tool" data-act="view">${K.icon('list')}<span>List</span></button>
          <button type="button" class="ck-tool" data-act="path">${K.icon('route')}Path</button>
          <button type="button" class="ck-tool" data-act="find">${K.icon('search')}Find</button>
          <button type="button" class="ck-tool" data-act="undo">${K.icon('undo')}Undo</button>
        </div>`,
      head: [{ id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: moreItems,
      help: `<p>A <b>trail</b> is a skill you want to learn, with what it needs below it.</p>
        <p>Tap a <b>circle</b> to mark a skill as known. When everything a skill needs is known, it glows: it is <b>next</b>.</p>
        <p>Tap a skill to select it, tap it again to open it. Drag its <b>+</b> onto another skill to say it needs that one.</p>
        <p><b>Add</b> takes one skill or many at once: an indented line is needed by the line above it.</p>
        <p><b>Path</b> shows the shortest way to any skill, with the time it takes.</p>
        <p>Skills with the same name are one skill in every trail.</p>
        <p><kbd>Space</kbd> known &nbsp;<kbd>Enter</kbd> open &nbsp;arrows move &nbsp;<kbd>+</kbd> <kbd>−</kbd> zoom &nbsp;<kbd>Z</kbd> undo</p>`,
      helpTitle: 'How it works',
      keys, back, layout: () => { if (ready) place(); }, save: () => { if (ready) keepCam(); }, pause: () => { if (ready) keepCam(); },
      close: () => { if (ready) keepCam(); }
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean, merge }), () => { rebuild(); });
    const now = () => Math.max(Date.now(), lastT + 1), today = () => K.dayKey();
    let lastT = 0;
    const stamp = () => (lastT = now());
    let G = null, tr = null, ids = [], stat = new Map(), lay = null, pos = new Map(), edgesW = [], hills = [], world = { w: 1, h: 1 };
    let sel = P.sel || '', view = P.view === 'list' ? 'list' : 'map', hi = null, cam = null, pal = null;
    const past = [], future = [];
    let lastSnack = null;
    const snack = (...a) => (lastSnack = F.snack(...a));
    const unsnack = () => { if (lastSnack) lastSnack(); lastSnack = null; };
    const stage = F.q('.pq-stage'), cv = F.q('.pq-stage canvas'), C = F.canvas(cv), top = F.q('.pq-top'), nextEl = F.q('.pq-next'), bar = F.q('.ck-bar');
    const list = K.el('div', { class: 'ck-scroll pq-list' }), start = K.el('div', { class: 'ck-scroll pq-start' });
    const anims = { runs: [], blooms: [], pops: [], move: null, glide: null };
    let drag = null, libReady = !!window.__prereqTrails;

    // ---- changes: every one can be undone
    const live = id => D.state.skills.find(s => s.id === id) || null;
    function change(fn) {
      const was = JSON.stringify(D.state), r = fn(stamp());
      if (JSON.stringify(D.state) !== was) { past.push(was); if (past.length > 80) past.shift(); future.length = 0; save(); rebuild(); }
      return r;
    }
    function undo() {
      if (!past.length) { F.flash('Nothing to undo', 900, 0.3); return; }
      future.push(JSON.stringify(D.state)); D.state = restore(D.state, JSON.parse(past.pop()), stamp()); save(); rebuild(); F.flash('Undone', 700, 0.3); F.play('slide');
    }
    function redo() {
      if (!future.length) return;
      past.push(JSON.stringify(D.state)); D.state = restore(D.state, JSON.parse(future.pop()), stamp()); save(); rebuild(); F.flash('Redone', 700, 0.3);
    }
    let fullSaid = false;
    function save() {
      const sp = spill(D.state);
      if (Object.keys(sp.out).length) { D.state = sp.state; stash(sp.out); }
      if (sp.full && !fullSaid) { fullSaid = true; snack('The synced copy is almost full: some trails could stay on this device'); }
      D.save();
    }
    // notes that did not fit into the synced copy: whole on this device
    let notes = {};
    const NOTES = 'cade-prereq-notes';
    try { if (Cade.idbStore) Cade.idbStore.get(NOTES).then(v => { if (v && typeof v === 'object') notes = Object.assign(v, notes); }).catch(() => {}); } catch (e) {}
    function stash(out) { Object.assign(notes, out); try { if (Cade.idbStore) Cade.idbStore.set(NOTES, notes).catch(() => {}); } catch (e) {} }
    const fullNote = s => (s.nb && notes[s.id] ? notes[s.id] : s.no || '');

    // ---- what is shown follows from the state
    function trailNow() {
      const t = D.state.trails.find(x => x.id === P.at) || D.state.trails[0] || null;
      if (t && t.id !== P.at) P.set('at', t.id);
      return t;
    }
    function rebuild(keepCamera) {
      G = graph(D.state); tr = trailNow();
      ids = tr ? members(G, tr) : [];
      const td = today(); stat = new Map(ids.map(v => [v, status(G, v, td)]));
      if (sel && !stat.has(sel)) sel = '';
      if (hi && hi.ids.some(v => !stat.has(v))) hi = null;
      const was = tr && lay && lay.tid === tr.id ? pos : null, oldKey = lay && lay.key;
      if (tr) relay();
      if (!tr) { cam = null; }
      else if (!cam || cam.tid !== tr.id) { cam = camFor(tr.id); }
      else if (was && lay.key !== oldKey && !K.still() && !P.calm) anims.move = { from: was, t0: performance.now(), dur: 280 };
      if (keepCamera === false) cam = camFor(tr.id, true);
      paint();
    }
    function relay() {
      const big = !!P.big, lr = P.dir === 'lr', key = tr.id + '|' + lr + big + '|' + ids.join(',') + '|' + D.state.edges.length + ':' + ids.map(v => G.need.get(v).length).join('');
      if (lay && lay.key === key) return;
      const L = layout(ids, G, { goal: tr.g, lr, w: big ? 150 : 128, h: big ? 58 : 50, gw: big ? 172 : 150, gap: big ? 18 : 16, lgap: lr ? 46 : 58 });
      lay = L; lay.key = key; lay.tid = tr.id; lay.big = big;
      pos = new Map(); L.nodes.forEach((n, id) => pos.set(id, { x: n.x + PAD, y: n.y + PAD + 18, w: n.w, h: n.h, r: n.r }));
      edgesW = L.edges.map(e => { const pts = e.pts.map(p => [p[0] + PAD, p[1] + PAD + 18]), p = new Path2D(); segs(pts, L.lr).forEach((s, i) => { if (!i) p.moveTo(s[0][0], s[0][1]); p.bezierCurveTo(s[1][0], s[1][1], s[2][0], s[2][1], s[3][0], s[3][1]); }); return { a: e.a, b: e.b, pts, path: p }; });
      world = { w: L.W + PAD * 2, h: L.H + PAD * 2 + 18 };
      hills = contours(tr.id, world);
    }
    // the faint lines of a map in the ground: hills from the trail's own numbers
    function contours(seed, wd) {
      const r = K.rng('pq:' + seed), out = [], n = 2 + Math.round(Math.min(5, wd.w * wd.h / 450000));
      for (let i = 0; i < n; i++) {
        const cx = r() * wd.w, cy = r() * wd.h, R = 170 + r() * 190, rings = 3 + r.int(3), a1 = r() * 6.3, a2 = r() * 6.3, sq = 0.65 + r() * 0.5;
        for (let k = 1; k <= rings; k++) {
          const rr = R * k / rings, p = new Path2D();
          for (let j = 0; j <= 56; j++) { const t = j / 56 * Math.PI * 2, w2 = 1 + 0.13 * Math.sin(3 * t + a1 + k * 0.3) + 0.07 * Math.sin(5 * t + a2); const x = cx + Math.cos(t) * rr * w2, y = cy + Math.sin(t) * rr * w2 * sq; if (j) p.lineTo(x, y); else p.moveTo(x, y); }
          out.push({ p, major: k === rings });
        }
      }
      return out;
    }

    // ---- the camera
    function camFor(tid, fresh) {
      const c = !fresh && P.cams && P.cams[tid];
      if (Array.isArray(c) && c.length === 3 && c.every(isFinite)) return { tid, x: c[0], y: c[1], z: K.clamp(c[2], ZMIN, ZMAX) };
      return Object.assign({ tid, auto: true }, smartView());    // until somebody moves it
    }
    function smartView() {
      const W = C.w || 360, H = C.h || 500, z = Math.min(1.1, (W - 16) / world.w, (H - 16) / world.h);
      if (z >= 0.74 || !lay) return { x: world.w / 2, y: world.h / 2, z: Math.max(ZMIN, z) };
      const nx = ids.filter(v => stat.get(v) === 'next' || stat.get(v) === 'refresh');
      let use = nx.length ? nx : [tr.g];
      const span = l => { let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity; l.forEach(v => { const q = pos.get(v); a = Math.min(a, q.x); b = Math.max(b, q.x + q.w); c = Math.min(c, q.y); d = Math.max(d, q.y + q.h); }); return [b - a, d - c]; };
      // too spread out to see at once: the one that leads furthest, and those near it
      const sp = span(use);
      if (sp[0] * 0.85 > W - 24 || sp[1] * 0.85 > H - 24) {
        const best = nx.length > 1 ? unlocks(G, ids, today())[0].id : use[0], c = pos.get(best);
        use = use.filter(v => { const q = pos.get(v); return Math.abs(q.x - c.x) * 0.85 < (W - 160) / 2 && Math.abs(q.y - c.y) * 0.85 < (H - 80) / 2; });
      }
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      use.forEach(v => { const b = pos.get(v); x0 = Math.min(x0, b.x - 16); y0 = Math.min(y0, b.y - 30); x1 = Math.max(x1, b.x + b.w + 8); y1 = Math.max(y1, b.y + b.h + 8); });
      const zz = K.clamp(Math.min((W - 24) / (x1 - x0), (H - 24) / (y1 - y0)), Math.max(z, 0.85), 0.95);
      // the next ones in sight, low on the screen when the goal is up: the way up shows above them
      const cy = lay.lr ? (y0 + y1) / 2 : Math.min(y1 - Math.max(20, H / 2 - 110) / zz, y0 + 0.45 * H / zz);   // clear of the line of help at the bottom
      return clampCam({ x: (x0 + x1) / 2, y: cy, z: zz });
    }
    function clampCam(c) { c.x = K.clamp(c.x, 0, world.w); c.y = K.clamp(c.y, 0, world.h); c.z = K.clamp(c.z, ZMIN, ZMAX); return c; }
    let camT = 0;
    function keepCam() {
      if (!tr || !cam) return;
      if (!cam.auto) { const c = Object.assign({}, P.cams); c[tr.id] = [Math.round(cam.x), Math.round(cam.y), +cam.z.toFixed(3)]; const k = Object.keys(c); if (k.length > 40) delete c[k[0]]; P.set('cams', c); }
      P.set('sel', sel);
    }
    const keepSoon = () => { if (cam) cam.auto = false; F.stop(camT); camT = F.later(keepCam, 600); };
    function glideTo(x, y, z) {
      if (!cam) return;
      const a = { x: cam.x, y: cam.y, z: cam.z }, b = clampCam({ x, y, z: z == null ? cam.z : z });
      anims.glide = null;
      F.tween(P.calm ? 0 : 260, k => { cam.x = a.x + (b.x - a.x) * k; cam.y = a.y + (b.y - a.y) * k; cam.z = a.z + (b.z - a.z) * k; draw(); }, keepSoon);
    }
    function centerOn(id, z) { const b = pos.get(id); if (b) glideTo(b.x + b.w / 2, b.y + b.h / 2, z); }
    function showIfHidden(id) {                                // only when it is out of sight
      const b = pos.get(id); if (!b || !cam) return;
      const s1 = toScreen(b.x, b.y), s2 = toScreen(b.x + b.w, b.y + b.h);
      if (s1[0] < 8 || s1[1] < 8 || s2[0] > C.w - 8 || s2[1] > C.h - 8) centerOn(id, Math.max(cam.z, 0.8));
    }
    const toScreen = (x, y) => [(x - cam.x) * cam.z + C.w / 2, (y - cam.y) * cam.z + C.h / 2];
    const toWorld = (x, y) => [(x - C.w / 2) / cam.z + cam.x, (y - C.h / 2) / cam.z + cam.y];

    // ---- pages: the map, the list, or (no trail yet) the start
    function place() {
      const want = !tr ? 'start' : view;
      [stage, list, start].forEach(n => { const on = (n === stage && want === 'map') || (n === list && want === 'list') || (n === start && want === 'start'); if (on && !n.isConnected) F.root.insertBefore(n, bar); if (!on && n.isConnected) n.remove(); });
      top.hidden = !tr; nextEl.hidden = !tr || want === 'list'; bar.hidden = !tr;
      if (want === 'map') sized();
      draw();
    }
    function sized() {                                         // the map as large as its place; a view nobody has moved is chosen again for it
      const r = stage.getBoundingClientRect(), w = C.w, h = C.h; if (!r.width || !r.height) return;
      C.size(r.width, r.height);
      if (cam && cam.auto && (C.w !== w || C.h !== h)) Object.assign(cam, smartView());
    }
    function paint() {
      pal = pal || palette();
      F.root.classList.toggle('pq-big', !!P.big);
      place();
      if (!tr) { startPage(); return; }
      const known = ids.filter(v => G.sk.get(v).k).length, left = ids.filter(v => !G.sk.get(v).k), h = left.reduce((s, v) => s + (G.sk.get(v).h || 0), 0);
      F.q('.pq-name b').textContent = tr.name;
      F.q('.pq-prog').innerHTML = `<b>${known}</b> of ${ids.length} known${h ? ' · ' + K.esc(hrs(h)) + ' to go' : ''}`;
      const nx = ids.filter(v => stat.get(v) === 'next'), ord = nx.length > 1 ? unlocks(G, ids, today()).map(x => x.id) : nx, re = ids.filter(v => stat.get(v) === 'refresh');
      nextEl.innerHTML = '<span class="ck-k">Next</span>' + (ord.length || re.length ? ord.map(v => chip(v, 'next')).join('') + re.map(v => chip(v, 'refresh')).join('')
        : G.sk.get(tr.g).k ? `<span class="pq-done">${K.icon('flag')}Trail complete</span>` : '<span class="pq-done">Add what it needs</span>');
      const vb = F.q('[data-act="view"]'); vb.innerHTML = K.icon(view === 'map' ? 'list' : 'route') + '<span>' + (view === 'map' ? 'List' : 'Map') + '</span>';
      F.q('[data-act="undo"]').disabled = !past.length;
      const hb = stage.querySelector('.pq-hi'); hb.hidden = !hi; if (hi) hb.firstElementChild.textContent = hi.label;
      if (view === 'list') listPage(); else sized();
      draw();
      tips();
    }
    // one line of help at a time: first knowing, then connecting
    let tipOn = '';
    function tips() {
      const want = view !== 'map' || ids.length < 2 ? '' : P.tip === 0 ? 'check' : P.tip === 1 && sel ? 'link' : '';
      if (want === tipOn) return;
      if (tipOn && !want) { const el2 = F.root.querySelector('.ck-coach'); if (el2) el2.remove(); tipOn = ''; return; }
      if (want === 'check') F.coach('Tap a circle to mark what you already know', 'check');
      if (want === 'link') F.coach('Drag the + onto a skill this one needs', 'link');
      tipOn = want;
    }
    function tipDone(n) { if (P.tip >= n) return; P.set('tip', n); if (tipOn) F.coach.done(); tipOn = ''; tips(); }
    const chip = (v, k) => `<button type="button" class="ck-chip pq-chip ${k}" data-open="${K.esc(v)}">${k === 'refresh' ? K.icon('refresh') : '<i></i>'}<span class="ck-cut">${K.esc(G.sk.get(v).n)}</span></button>`;

    // ---- drawing
    function palette() {
      const c = K.colors(), d = c.dark;
      return { c, d, font: c.font,
        ground: d ? K.mix(c.bg, '#173327', 0.42) : K.mix(c.bg, '#e8eedd', 0.75),
        contour: d ? 'rgba(160,215,180,0.06)' : 'rgba(84,118,78,0.08)', contour2: d ? 'rgba(160,215,180,0.1)' : 'rgba(84,118,78,0.13)',
        card: d ? K.mix(c.surface, '#1f3a2d', 0.25) : '#fffdf6', cardKnown: d ? K.mix(c.surface, '#2f8f5f', 0.3) : K.mix('#fffdf6', '#3fae7a', 0.16),
        cardLocked: d ? K.mix(c.bg, '#173327', 0.3) : K.mix('#fffdf6', '#e8eedd', 0.55), text: c.text, muted: c.muted, faint: c.faint || c.muted,
        known: d ? '#4fc48c' : '#2b8a5a', next: d ? '#f5bb4e' : '#c47a00', glow: d ? 'rgba(245,187,78,0.6)' : 'rgba(236,160,20,0.5)',
        lock: d ? 'rgba(200,210,200,0.42)' : 'rgba(80,92,80,0.45)', line: d ? 'rgba(215,228,215,0.3)' : 'rgba(55,70,55,0.34)', accent: c.accent, shadow: d ? 'rgba(0,0,0,0.35)' : 'rgba(60,70,50,0.13)' };
    }
    F.onTheme(() => { pal = palette(); wrapCache.clear(); draw(); });
    const wrapCache = new Map();
    function wrap(g, text, max, font, lines) {
      const key = font + max + lines + text; if (wrapCache.has(key)) return wrapCache.get(key);
      g.font = font; const out = []; let cur = '';
      const words = text.split(' ');
      for (let i = 0; i < words.length; i++) {
        let w = words[i]; const t = cur ? cur + ' ' + w : w;
        if (g.measureText(t).width <= max) { cur = t; continue; }
        if (cur) { out.push(cur); cur = ''; }
        while (g.measureText(w).width > max && w.length > 3) { let k = w.length - 1; while (k > 2 && g.measureText(w.slice(0, k) + '-').width > max) k--; out.push(w.slice(0, k) + '-'); w = w.slice(k); }
        cur = w;
      }
      if (cur) out.push(cur);
      if (out.length > lines) { const keep = out.slice(0, lines); let l = keep[lines - 1] + '…'; while (g.measureText(l).width > max && l.length > 2) l = l.slice(0, -2) + '…'; keep[lines - 1] = l; wrapCache.set(key, keep); return keep; }
      if (wrapCache.size > 3000) wrapCache.clear();
      wrapCache.set(key, out); return out;
    }
    const AREA = new Map();
    function areaHue(a) { if (!a) return null; const k = tr.id + a; if (!AREA.has(k)) { const used = [...AREA.keys()].filter(x => x.startsWith(tr.id)).length; AREA.set(k, K.hues[[0, 3, 4, 5, 8, 6, 2, 9, 10, 1, 7, 11][used % 12]]); } return AREA.get(k); }
    // one frame when something changed; more only while something moves (render stops it)
    function draw() { if (F.open) loop.start(); }
    function render(t) {
      if (!tr || view !== 'map' || !C.w || !cam) return;
      pal = pal || palette();
      const g = C.g, k = C.k;
      g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = pal.ground; g.fillRect(0, 0, C.w, C.h);
      g.setTransform(k * cam.z, 0, 0, k * cam.z, k * (C.w / 2 - cam.x * cam.z), k * (C.h / 2 - cam.y * cam.z));
      const moving = scene(g, t, cam.z);
      if (drag && drag.kind === 'link') linkLine(g);
      if (!moving) loop.stop();
    }
    const loop = F.loop((dt, t) => { if (!tr || view !== 'map' || !C.w || !cam) { loop.stop(); return; } render(t); }, false);
    // everything in world coordinates; → true while something still moves
    function scene(g, t, z, still) {
      let moving = false;
      g.lineWidth = 1 / z; g.lineJoin = 'round';
      hills.forEach(hh => { g.strokeStyle = hh.major ? pal.contour2 : pal.contour; g.stroke(hh.p); });
      // where nodes are while they glide to new places
      let mv = 1;
      if (anims.move && !still) { mv = Math.min(1, (t - anims.move.t0) / anims.move.dur); if (mv >= 1) anims.move = null; else moving = true; }
      const ease = 1 - Math.pow(1 - mv, 3), at = id => { const b = pos.get(id); const f = mv < 1 && anims.move.from.get(id); return f ? { x: f.x + (b.x - f.x) * ease, y: f.y + (b.y - f.y) * ease, w: b.w, h: b.h } : b; };
      const showLocked = !!P.locked, hiSet = hi && new Set(hi.ids);
      // the lines
      g.globalAlpha = mv < 1 ? ease : 1;
      edgesW.forEach(e => {
        const bk = !!G.sk.get(e.b).k, inHi = hiSet && hiSet.has(e.a) && hiSet.has(e.b);
        if (hiSet && !inHi) { g.globalAlpha = 0.25 * (mv < 1 ? ease : 1); }
        if (bk) { g.setLineDash([]); g.strokeStyle = K.alpha(pal.known, G.sk.get(e.a).k ? 0.75 : 0.95); g.lineWidth = 2.2; }
        else { g.setLineDash([5, 5]); g.strokeStyle = !showLocked && stat.get(e.a) === 'locked' ? K.alpha(pal.line, 0.5) : pal.line; g.lineWidth = 1.6; }
        if (inHi) { g.setLineDash([]); g.strokeStyle = pal.accent; g.lineWidth = 3; }
        g.stroke(e.path);
        if (hiSet && !inHi) g.globalAlpha = mv < 1 ? ease : 1;
      });
      g.setLineDash([]); g.globalAlpha = 1;
      // light along the lines from what was just learned
      anims.runs = anims.runs.filter(r => {
        const p = (t - r.t0) / r.dur; if (p >= 1.15 || still) return false; moving = true; if (p < 0) return true;
        for (let i = 0; i < 9; i++) {
          const q = p - i * 0.035; if (q < 0 || q > 1) continue;
          const pt = along(r.pts, lay.lr, q), a = (1 - i / 9) * (p > 1 ? Math.max(0, 1 - (p - 1) / 0.15) : 1);
          g.fillStyle = i ? K.alpha(pal.next, a * 0.55) : K.alpha('#fff6d8', a); g.beginPath(); g.arc(pt[0], pt[1], (i ? 4.2 - i * 0.3 : 4.6), 0, 7); g.fill();
        }
        return true;
      });
      // the signs
      const bloom = new Map(), pop = new Map();
      anims.blooms = anims.blooms.filter(b => { const p = (t - b.t0) / b.dur; if (p >= 1 || still) return false; moving = true; if (p >= 0) bloom.set(b.id, p); return true; });
      anims.pops = anims.pops.filter(b => { const p = (t - b.t0) / b.dur; if (p >= 1 || still) return false; moving = true; pop.set(b.id, Math.max(0, p)); return true; });
      ids.forEach(id => { const b = at(id); if (b) sign(g, id, b, z, bloom.get(id), pop.get(id), hiSet && !hiSet.has(id)); });
      // the handle of the one selected
      if (sel && pos.has(sel) && !still) { const b = at(sel), kp = knob(b); g.strokeStyle = pal.accent; g.lineWidth = 2; g.beginPath(); if (lay.lr) { g.moveTo(b.x, kp[1]); g.lineTo(kp[0] + 10, kp[1]); } else { g.moveTo(kp[0], b.y + b.h); g.lineTo(kp[0], kp[1] - 10); } g.stroke(); g.fillStyle = pal.accent; g.beginPath(); g.arc(kp[0], kp[1], 11, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(kp[0] - 5, kp[1]); g.lineTo(kp[0] + 5, kp[1]); g.moveTo(kp[0], kp[1] - 5); g.lineTo(kp[0], kp[1] + 5); g.stroke(); }
      return moving;
    }
    const knob = b => (lay.lr ? [b.x - 22, b.y + b.h / 2] : [b.x + b.w / 2, b.y + b.h + 22]);
    function sign(g, id, b, z, bl, pp, faded) {
      const s = G.sk.get(id), st = stat.get(id), isGoal = id === tr.g, big = lay.big;
      const locked = st === 'locked', dot = locked && !P.locked && !isGoal;
      g.globalAlpha = faded ? 0.3 : locked ? 0.72 : 1;
      if (dot) {                                               // locked ones out of the way: a small marker on the map
        g.fillStyle = pal.cardLocked; g.strokeStyle = pal.lock; g.lineWidth = 1.4; g.beginPath(); g.arc(b.x + b.w / 2, b.y + b.h / 2, 7, 0, 7); g.fill(); g.stroke(); g.globalAlpha = 1; return;
      }
      const r = 10;
      // shadow, glow
      g.save();
      if (st === 'next' && !faded) { g.shadowColor = pal.glow; g.shadowBlur = 16 * z; } else { g.shadowColor = pal.shadow; g.shadowBlur = 6 * z; g.shadowOffsetY = 2 * z; }
      g.fillStyle = st === 'known' || st === 'refresh' ? pal.cardKnown : locked ? pal.cardLocked : pal.card;
      K.rr(g, b.x, b.y, b.w, b.h, r); g.fill(); g.restore();
      // the edge of the sign
      g.lineWidth = st === 'next' ? 2.2 : 1.3;
      g.strokeStyle = st === 'next' ? pal.next : st === 'known' || st === 'refresh' ? K.alpha(pal.known, 0.7) : pal.lock;
      if (locked) g.setLineDash([4, 3]);
      K.rr(g, b.x, b.y, b.w, b.h, r); g.stroke(); g.setLineDash([]);
      if (P.areas && s.a) { const hue = areaHue(s.a); g.save(); K.rr(g, b.x, b.y, b.w, b.h, r); g.clip(); g.fillStyle = hue; g.fillRect(b.x, b.y, b.w, 3.5); g.restore(); }
      if (id === sel) { g.strokeStyle = pal.accent; g.lineWidth = 2.4; K.rr(g, b.x - 4, b.y - 4, b.w + 8, b.h + 8, r + 4); g.stroke(); }
      if (bl != null) { g.strokeStyle = K.alpha(pal.next, 1 - bl); g.lineWidth = 3 * (1 - bl) + 0.5; const e = 4 + bl * 16; K.rr(g, b.x - e, b.y - e, b.w + e * 2, b.h + e * 2, r + e); g.stroke(); }
      // the summit flag over the goal
      if (isGoal) peak(g, b.x + b.w / 2, b.y - 3, s.k);
      // the name
      const fs = big ? 15 : 13, tx = b.x + 19, mw = b.w - 27;
      let font = (isGoal ? '700 ' : '600 ') + fs + 'px ' + pal.font, L = wrap(g, s.n, mw, font, 2), lh = fs + 2;
      if (L.length === 2 && L[1].endsWith('…')) { font = (isGoal ? '700 ' : '600 ') + (fs - 1.5) + 'px ' + pal.font; L = wrap(g, s.n, mw, font, 3); lh = fs; }
      g.font = font; g.fillStyle = locked ? pal.muted : pal.text; g.textBaseline = 'middle'; g.textAlign = 'left';
      const y0 = b.y + b.h / 2 - (L.length - 1) * lh / 2 + 0.5;
      L.forEach((l, i) => g.fillText(l, tx, y0 + i * lh));
      if (s.s) { g.fillStyle = K.alpha(pal.known, 0.85); for (let i = 0; i < 3; i++) { g.globalAlpha = (faded ? 0.3 : 1) * (i < s.s ? 1 : 0.25); g.beginPath(); g.arc(b.x + b.w - 9 - (2 - i) * 6, b.y + b.h - 7, 1.8, 0, 7); g.fill(); } g.globalAlpha = faded ? 0.3 : locked ? 0.72 : 1; }
      // the blaze on the left edge: what state it is in, by its shape
      blaze(g, b.x, b.y + b.h / 2, st, pp);
      g.globalAlpha = 1;
    }
    function blaze(g, x, y, st, pp) {
      const k = pp == null ? 1 : 1 + 0.45 * Math.sin(Math.PI * pp) * (1 - pp), R = 11 * k;
      g.lineWidth = 2;
      if (st === 'known') {
        g.fillStyle = pal.known; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
        g.strokeStyle = '#fff'; g.lineWidth = 2.4 * k; g.beginPath(); g.moveTo(x - 4.6 * k, y + 0.3 * k); g.lineTo(x - 1.4 * k, y + 3.6 * k); g.lineTo(x + 5 * k, y - 3.6 * k); g.stroke();
      } else if (st === 'refresh') {
        g.fillStyle = pal.card; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.strokeStyle = pal.known; g.lineWidth = 2.4; g.stroke();
        g.lineWidth = 2; g.beginPath(); g.arc(x, y, 5.2 * k, -0.6, 4.1); g.stroke();
        const ax = x + Math.cos(-0.6) * 5.2 * k, ay = y + Math.sin(-0.6) * 5.2 * k; g.fillStyle = pal.known; g.beginPath(); g.moveTo(ax + 3.2, ay - 1); g.lineTo(ax - 1.6, ay - 3.4); g.lineTo(ax - 0.4, ay + 2.2); g.fill();
      } else if (st === 'next') {
        g.fillStyle = pal.card; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.strokeStyle = pal.next; g.lineWidth = 2.6; g.stroke();
        g.fillStyle = pal.next; g.beginPath(); g.arc(x, y, 4 * k, 0, 7); g.fill();
      } else {
        g.fillStyle = pal.cardLocked; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.strokeStyle = pal.lock; g.lineWidth = 1.5; g.stroke();
        g.fillStyle = pal.lock; K.rr(g, x - 3.6, y - 0.8, 7.2, 5.4, 1.2); g.fill(); g.lineWidth = 1.5; g.beginPath(); g.arc(x, y - 1, 2.5, Math.PI, 0); g.stroke();
      }
    }
    function peak(g, x, y, done) {                             // two summits and a flag on the higher one
      g.fillStyle = done ? pal.known : pal.text; g.globalAlpha *= 0.9;
      g.beginPath(); g.moveTo(x - 22, y); g.lineTo(x - 8, y - 15); g.lineTo(x - 2, y - 8); g.lineTo(x + 6, y - 20); g.lineTo(x + 22, y); g.closePath(); g.fill();
      g.fillStyle = pal.card; g.beginPath(); g.moveTo(x + 6, y - 20); g.lineTo(x + 2, y - 14); g.lineTo(x + 5, y - 15); g.lineTo(x + 7, y - 12); g.lineTo(x + 10, y - 14.5); g.closePath(); g.fill();
      g.strokeStyle = done ? pal.known : pal.next; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x + 6, y - 20); g.lineTo(x + 6, y - 31); g.stroke();
      g.fillStyle = done ? pal.known : pal.next; g.beginPath(); g.moveTo(x + 6.5, y - 31); g.lineTo(x + 15, y - 28); g.lineTo(x + 6.5, y - 25); g.closePath(); g.fill();
      g.globalAlpha = 1;
    }
    function linkLine(g) {
      const b = pos.get(drag.from); if (!b) return;
      const kp = knob(b), w = toWorld(drag.x, drag.y - drag.lift), tgt = drag.target && pos.get(drag.target);
      g.strokeStyle = pal.accent; g.lineWidth = 2.5 / cam.z * Math.min(1, cam.z * 1.2); g.setLineDash([7, 5]);
      g.beginPath(); g.moveTo(kp[0], kp[1]);
      const ex = tgt ? (lay.lr ? tgt.x + tgt.w : tgt.x + tgt.w / 2) : w[0], ey = tgt ? (lay.lr ? tgt.y + tgt.h / 2 : tgt.y) : w[1];
      g.bezierCurveTo(lay.lr ? kp[0] - 40 : kp[0], lay.lr ? kp[1] : kp[1] + 40, lay.lr ? ex + 40 : ex, lay.lr ? ey : ey - 40, ex, ey); g.stroke(); g.setLineDash([]);
      if (tgt) { g.strokeStyle = drag.ok ? pal.accent : pal.c.error; g.lineWidth = 3; K.rr(g, tgt.x - 5, tgt.y - 5, tgt.w + 10, tgt.h + 10, 14); g.stroke(); }
      g.fillStyle = pal.accent; g.beginPath(); g.arc(ex, ey, 6, 0, 7); g.fill();
    }

    // ---- touching the map
    function hit(wx, wy) {
      let best = null;
      ids.forEach(id => {
        const b = pos.get(id), dot = stat.get(id) === 'locked' && !P.locked && id !== tr.g, rr = Math.max(20, 15 / cam.z);
        if (dot) { if (Math.hypot(wx - b.x - b.w / 2, wy - b.y - b.h / 2) < rr) best = { id, part: 'card' }; return; }
        if (Math.hypot(wx - b.x, wy - b.y - b.h / 2) < rr) { best = { id, part: 'blaze' }; return; }
        if (!best && wx >= b.x - 3 && wx <= b.x + b.w + 3 && wy >= b.y - 3 && wy <= b.y + b.h + 3) best = { id, part: 'card' };
      });
      return best;
    }
    const fingers = new Map();
    F.off(K.drag(stage, {
      many: true,
      down(p, e) {
        if (e.target.closest('button') || !tr) return false;
        fingers.set(p.id, p); anims.glide = null;
        if (fingers.size === 2) { const [a, b] = [...fingers.values()]; const m = [(a.x + b.x) / 2, (a.y + b.y) / 2]; drag = { kind: 'pinch', d0: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), z0: cam.z, w0: toWorld(m[0], m[1]) }; return; }
        if (fingers.size > 2) return;
        const w = toWorld(p.x, p.y), b = sel && pos.get(sel);
        const on = hit(w[0], w[1]);
        if (b && !(on && on.part === 'card' && pos.get(on.id) && w[1] <= pos.get(on.id).y + pos.get(on.id).h && w[0] >= pos.get(on.id).x)) { const kp = knob(b); if (Math.hypot(w[0] - kp[0], w[1] - kp[1]) < Math.max(22, 20 / cam.z)) { drag = { kind: 'link', from: sel, x: p.x, y: p.y, lift: p.type === 'mouse' ? 0 : 34, target: null, ok: false }; F.play('pick'); draw(); return; } }
        drag = { kind: 'pan', cx: cam.x, cy: cam.y };
      },
      move(p) {
        if (!drag) return;
        if (drag.kind === 'pinch') {
          const v = [...fingers.values()]; if (v.length < 2) return;
          const [a, b] = v, m = [(a.x + b.x) / 2, (a.y + b.y) / 2], z = K.clamp(drag.z0 * Math.hypot(a.x - b.x, a.y - b.y) / drag.d0, ZMIN, ZMAX);
          cam.z = z; cam.x = drag.w0[0] - (m[0] - C.w / 2) / z; cam.y = drag.w0[1] - (m[1] - C.h / 2) / z; clampCam(cam); draw(); return;
        }
        if (drag.kind === 'pan' && p.moved) { cam.x = drag.cx - p.dx / cam.z; cam.y = drag.cy - p.dy / cam.z; clampCam(cam); draw(); return; }
        if (drag.kind === 'link') {
          drag.x = p.x; drag.y = p.y;
          const w = toWorld(p.x, p.y - drag.lift), h = hit(w[0], w[1]), t = h && h.id !== drag.from ? h.id : null;
          if (t !== drag.target) { drag.target = t; drag.ok = !!t && canLink(G, drag.from, t).ok; if (t) F.play('tap'); }
          edgePan(p); draw();
        }
      },
      up(p) {
        fingers.delete(p.id);
        const d = drag;
        if (!d) return;
        if (d.kind === 'pinch' || d.kind === 'none') { drag = fingers.size ? { kind: 'none' } : null; keepSoon(); return; }
        drag = null; stopEdgePan();
        if (d.kind === 'link') {
          if (p.lost) { draw(); return; }
          if (!p.moved) { tap(p); return; }
          if (d.target) tryLink(d.from, d.target);
          else if (p.moved && Math.hypot(p.dx, p.dy) > 40) addSheet({ under: d.from });
          else draw();
          return;
        }
        if (!p.moved) { tap(p); return; }
        const sp = Math.hypot(p.vx, p.vy);
        if (sp > 260 && !P.calm && !K.still()) { anims.glide = { vx: -p.vx / cam.z, vy: -p.vy / cam.z }; glideLoop.start(); } else keepSoon();
      }
    }));
    const glideLoop = F.loop(dt => {
      const gl = anims.glide; if (!gl || !cam) { anims.glide = null; glideLoop.stop(); keepSoon(); return; }
      cam.x += gl.vx * dt; cam.y += gl.vy * dt; clampCam(cam); const f = Math.exp(-dt * 4.5); gl.vx *= f; gl.vy *= f;
      if (Math.hypot(gl.vx, gl.vy) * cam.z < 25) anims.glide = null;
      draw();
    }, false);
    // dragging a line near the edge moves the map along
    let edgeT = 0, edgeP = null;
    function edgePan(p) { edgeP = p; if (!edgeT) edgeT = F.every(() => { if (!drag || drag.kind !== 'link' || !edgeP) { stopEdgePan(); return; } const m = 40, dx = edgeP.x < m ? -1 : edgeP.x > C.w - m ? 1 : 0, dy = edgeP.y < m ? -1 : edgeP.y > C.h - m ? 1 : 0; if (dx || dy) { cam.x += dx * 9 / cam.z; cam.y += dy * 9 / cam.z; clampCam(cam); draw(); } }, 30); }
    function stopEdgePan() { if (edgeT) F.stop(edgeT); edgeT = 0; edgeP = null; }
    F.on(stage, 'wheel', e => {
      if (!cam) return; e.preventDefault();
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      if (e.ctrlKey || e.metaKey) zoomAt(x, y, Math.exp(-e.deltaY * 0.01)); else { cam.x += e.deltaX / cam.z; cam.y += e.deltaY / cam.z; clampCam(cam); draw(); keepSoon(); }
    }, { passive: false });
    function zoomAt(x, y, f) { const w = toWorld(x, y), z = K.clamp(cam.z * f, ZMIN, ZMAX); cam.z = z; cam.x = w[0] - (x - C.w / 2) / z; cam.y = w[1] - (y - C.h / 2) / z; clampCam(cam); draw(); keepSoon(); }
    function tap(p) {
      const w = toWorld(p.x, p.y), h = hit(w[0], w[1]);
      if (!h) { if (sel) { sel = ''; paint(); } else if (hi) { hi = null; paint(); } return; }
      if (h.part === 'blaze') { toggle(h.id); return; }
      if (sel === h.id) { skillSheet(h.id); return; }
      sel = h.id; F.play('tap'); paint(); P.set('sel', sel);
    }

    // ---- knowing
    function toggle(id) {
      const s = G.sk.get(id); if (!s) return;
      if (stat.get(id) === 'refresh') {                       // looked at again
        change(() => { const x = live(id); refreshed(x, today()); x.u = lastT; });
        tipDone(1);
        F.play('star'); F.flash('Refreshed · again in ' + K.plural(live(id).rv || 0, 'day'), 1400, 0.25); anims.pops.push({ id, t0: performance.now(), dur: 320 }); draw(); return;
      }
      const was = new Map(stat), on = !s.k;
      change(t => { const x = live(id); if (on) { x.k = today(); delete x.rf; } else { delete x.k; delete x.rf; } x.u = t; });
      tipDone(1);
      if (!on) { F.play('put'); return; }
      celebrate(id, was);
      const down = below(G, id).filter(v => !G.sk.get(v).k && stat.has(v));
      if (down.length) snack(down.length === 1 ? 'Also mark ' + G.sk.get(down[0]).n + ' as known?' : 'Also mark the ' + down.length + ' below it as known?', 'Mark', () => {
        const before = new Map(stat);
        change(t => down.forEach(v => { const x = live(v); if (x && !x.k) { x.k = today(); x.u = t; } }));
        down.forEach(v => anims.pops.push({ id: v, t0: performance.now() + Math.random() * 200, dur: 320 })); celebrate(null, before); draw();
      });
    }
    // light runs up from what was learned; what opens blooms
    function celebrate(id, was) {
      const t0 = performance.now(), calm = P.calm || K.still(), opened = ids.filter(v => stat.get(v) === 'next' && was.get(v) === 'locked');
      if (id) { anims.pops.push({ id, t0, dur: 320 }); F.play('pop', { up: Math.min(7, ids.filter(v => G.sk.get(v).k).length % 8) }); }
      if (!calm && id) edgesW.forEach(e => { if (e.b === id) anims.runs.push({ pts: e.pts, t0: t0 + 60, dur: 560 }); });
      opened.forEach((v, i) => { anims.blooms.push({ id: v, t0: t0 + (calm ? 0 : 520 + i * 90), dur: 650 }); F.play('star', { after: 0.5 + i * 0.09, up: i * 2 }); });
      if (opened.length) F.say(opened.length === 1 ? G.sk.get(opened[0]).n + ' is next' : opened.length + ' new lessons are next');
      if (opened.length && view === 'map') F.later(() => F.flash(opened.length === 1 ? 'Next: ' + G.sk.get(opened[0]).n : opened.length + ' new lessons open', 1500, 0.2), calm ? 0 : 560);
      if (tr && G.sk.get(tr.g).k && was.get(tr.g) !== 'known') F.later(() => { F.play('win'); F.result({ title: tr.name + ': done', stars: 3, html: '<p class="ck-p">' + K.esc(G.sk.get(tr.g).n) + '</p>', rows: [['Skills', String(ids.length)], ['Time', hrs(ids.reduce((s, v) => s + (G.sk.get(v).h || 0), 0)) || '–']], party: true, buttons: [{ label: 'Next trail', run: () => trailsSheet() }, { label: 'Keep', go: true }] }); }, calm ? 200 : 900);
      draw();
    }
    function tryLink(a, b) {
      const c = canLink(G, a, b), A = G.sk.get(a), B = G.sk.get(b);
      if (c.ok) { change(t => link(D.state, a, b, t)); F.play('put'); tipDone(2); F.flash(A.n + ' needs ' + B.n, 1300, 0.2); return true; }
      F.play('bad');
      if (c.why === 'circle') {
        hi = { ids: c.way, label: 'A circle: ' + c.way.map(v => G.sk.get(v).n).join(' → ') }; paint();
        snack(B.n + ' already needs ' + A.n + (c.way.length > 2 ? ' (by way of ' + c.way.slice(1, -1).map(v => G.sk.get(v).n).join(', ') + ')' : '') + ': that would be a circle');
      } else if (c.why === 'have') F.flash('Already connected', 1000, 0.2);
      return false;
    }

    // ---- the list
    function listPage() {
      const td = today(), by = k => ids.filter(v => stat.get(v) === k), nx = unlocks(G, ids, td).map(x => x.id), locked = order(G, by('locked'));
      const row = v => {
        const s = G.sk.get(v), st = stat.get(v), nd = G.need.get(v).filter(b => stat.has(b)), left = nd.filter(b => !G.sk.get(b).k);
        const sub = st === 'locked' ? 'Needs ' + left.map(b => G.sk.get(b).n).join(', ') : st === 'refresh' ? 'Time to look at it again' : about(s.x) || (s.no || '').split('\n')[0] || (nd.length ? 'Needs ' + nd.map(b => G.sk.get(b).n).join(', ') : '');
        return `<div class="pq-row s-${st}${v === sel ? ' on' : ''}" data-id="${K.esc(v)}"><button type="button" class="pq-box" data-chk="${K.esc(v)}" aria-pressed="${!!s.k}" aria-label="${s.k ? 'Known' : 'Mark known'}">${boxIcon(st)}</button>
          <button type="button" class="pq-rmain" data-open="${K.esc(v)}"><span class="pq-rn ck-cut">${K.esc(s.n)}${v === tr.g ? ' ' + K.icon('flag') : ''}</span><span class="sub ck-cut">${K.esc(sub)}</span></button>${s.h ? `<span class="pq-h">${K.esc(hrs(s.h))}</span>` : ''}</div>`;
      };
      const sec = (title, list2, extra) => (list2.length ? `<div class="pq-sec-h"><span class="ck-k">${title}</span><span class="ck-k">${list2.length}</span></div>${list2.map(row).join('')}${extra || ''}` : '');
      const was = list.scrollTop;
      list.innerHTML = sec('Next', nx) + sec('Refresh', by('refresh')) + (P.locked ? sec('Later', locked) : locked.length ? `<div class="pq-sec-h"><span class="ck-k">Later</span><span class="ck-k">${locked.length}</span></div><p class="ck-p pq-more">Hidden in Settings</p>` : '') + sec('Known', order(G, by('known')).reverse()) || '<div class="ck-empty"><b>Nothing here yet</b></div>';
      list.scrollTop = was;
    }
    const boxIcon = st => `<svg viewBox="0 0 24 24" class="ck-i" aria-hidden="true">${st === 'known' ? '<circle cx="12" cy="12" r="10" fill="currentColor"/><path d="m7.2 12.3 3.2 3.3 6.4-7" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' : st === 'refresh' ? '<circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M16.2 9.6A5 5 0 1 0 17 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="m17.6 6.8-.6 3.6-3.4-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' : st === 'next' ? '<circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="12" cy="12" r="3.6" fill="currentColor"/>' : '<circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 2.4"/><rect x="8.6" y="11" width="6.8" height="5.2" rx="1.2" fill="currentColor"/><path d="M10 11V9.6a2 2 0 0 1 4 0V11" fill="none" stroke="currentColor" stroke-width="1.5"/>'}</svg>`;
    F.on(list, 'click', e => { const c = e.target.closest('[data-chk]'), o = e.target.closest('[data-open]'); if (c) toggle(c.dataset.chk); else if (o) { sel = o.dataset.open; skillSheet(sel); } });
    F.on(nextEl, 'click', e => { const o = e.target.closest('[data-open]'); if (!o) return; sel = o.dataset.open; if (view === 'map') { centerOn(sel, Math.max(cam.z, 0.85)); paint(); } skillSheet(sel); });

    // ---- the start: what do you want to learn?
    function startPage() {
      if (!libReady) { start.innerHTML = '<div class="ck-empty"><b>…</b></div>'; return; }
      start.innerHTML = `<div class="pq-hero"><div class="pq-mark" aria-hidden="true">${heroSVG()}</div><b class="pq-ask">What do you want to learn?</b>
        <div class="pq-new"><input class="ck-in" data-new placeholder="Juggling, Spanish, the cello…" maxlength="80" enterkeyhint="go" aria-label="A skill to learn"><button type="button" class="ck-b go" data-make>Start</button></div><div class="pq-sugg"></div></div>` + libHTML();
      const inp = start.querySelector('[data-new]');
      inp.addEventListener('input', () => suggest(inp, start.querySelector('.pq-sugg')));
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); makeTrail(inp.value); } });
    }
    const heroSVG = () => '<svg viewBox="0 0 120 60" width="120" height="60"><path d="M6 54h108" stroke="currentColor" stroke-width="1.2" opacity=".35"/><path d="M14 54 44 18l12 14 16-22 34 44z" fill="currentColor" opacity=".16"/><path d="M72 10v-8" stroke="currentColor" stroke-width="1.6"/><path d="M72 2l9 3-9 3z" fill="var(--pq-next)"/><path d="M22 52c14-6 10-14 24-16s12-10 26-24" fill="none" stroke="var(--pq-next)" stroke-width="2" stroke-dasharray="4 4"/><circle cx="22" cy="52" r="4" fill="var(--pq-known)"/><circle cx="46" cy="36" r="4" fill="var(--pq-known)"/><circle cx="72" cy="12" r="4" fill="none" stroke="var(--pq-next)" stroke-width="2"/></svg>';
    function libHTML() {
      const have = new Set(D.state.trails.map(t => t.lib).filter(Boolean));
      return CATS.map(c => { const L = lib().filter(t => t.cat === c); return L.length ? `<div class="pq-sec-h"><span class="ck-k">${K.esc(c)}</span></div><div class="pq-lib">${L.map(t => { const g = libTrail(t); return `<button type="button" class="pq-libt${have.has(t.id) ? ' have' : ''}" data-lib="${t.id}"><b>${K.esc(t.name)}</b><span>${K.esc(g.nodes[0].name)}</span><small>${g.nodes.length} skills · ${K.esc(hrs(libHours(t)))}${have.has(t.id) ? ' · ' + K.icon('check') : ''}</small></button>`; }).join('')}</div>` : ''; }).join('');
    }
    function suggest(inp, box) {
      const q = norm(inp.value);
      if (!q) { box.innerHTML = ''; return; }
      const hits = lib().filter(t => norm(t.name).includes(q) || norm(libTrail(t).nodes[0].name).includes(q) || libTrail(t).nodes.some(n => norm(n.name) === q)).slice(0, 4);
      box.innerHTML = hits.map(t => `<button type="button" class="ck-chip" data-lib="${t.id}">${K.icon('layers')}${K.esc(t.name)}</button>`).join('') + `<button type="button" class="ck-chip on" data-make>${K.icon('plus')}New: ${K.esc(inp.value.trim().slice(0, 40))}</button>`;
    }
    F.on(start, 'click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.lib) addLib(b.dataset.lib); else if ('make' in b.dataset) makeTrail(start.querySelector('[data-new]').value); });
    function makeTrail(name, close) {
      name = String(name || '').trim(); if (!name) { const i = F.q('[data-new]'); if (i) i.focus(); return; }
      const t = change(now2 => { const s = findName(D.state, name) || addSkill(D.state, name, now2); return addTrail(D.state, name, s.id, now2); });
      if (close) close();
      goTrail(t.id); sel = t.g; P.set('sel', sel); paint();
      F.later(() => { if (G.need.get(t.g).length) return; addSheet({ under: t.g, first: true }); }, 250);
    }
    function addLib(lid, close) {
      const L = libOf(lid); if (!L) return;
      const have = D.state.trails.find(t => t.lib === lid);
      if (close) close();
      if (have) { goTrail(have.id); return; }
      if (JSON.stringify(D.state).length > LIMIT - 12000) { snack('No room left in the synced copy: delete a trail first'); return; }
      const r = change(t => absorb(D.state, libTrail(L), t, { lib: lid }));
      goTrail(r.trail);
      snack(L.name + ' added' + (r.known ? ', ' + r.known + ' already known' : ''), 'Undo', undo);
    }
    function goTrail(tid) { keepCam(); P.set('at', tid); sel = ''; hi = null; view = P.view === 'list' ? 'list' : 'map'; cam = null; lay = null; rebuild(); }

    // ---- sheets
    function skillSheet(id) {
      const s0 = G.sk.get(id); if (!s0) return;
      let pushed = false;
      const edit = fn => { const s = live(id); if (!s) return; if (!pushed) { past.push(JSON.stringify(D.state)); future.length = 0; pushed = true; } fn(s); s.u = stamp(); D.saveSoon(); };
      const body = K.el('div', { class: 'pq-sk' });
      const sh = F.sheet({ title: s0.n, node: body, full: true, buttons: [{ label: 'Delete', no: true, run: () => { delSkill(id); } }, { label: 'Done', go: true }], closed: () => { save(); rebuild(); } });
      const fill = () => {
        const s = live(id); if (!s) { sh.close(); return; }
        G = graph(D.state); const st = status(G, id, today()), nd = G.need.get(id), by2 = G.by.get(id), ab = about(s.x), inTr = D.state.trails.filter(t => members(G, t).includes(id));
        const say = st === 'known' ? 'Known since ' + niceDay(s.k) + (s.rv ? ' · refresh in ' + K.plural(Math.max(0, K.dayNo(s.rf && s.rf > s.k ? s.rf : s.k) + s.rv - K.dayNo(today())), 'day') : '')
          : st === 'refresh' ? 'Time to look at it again' : st === 'next' ? (nd.length ? 'Next: everything it needs is known' : 'Next: it needs nothing') : 'Needs ' + K.plural(nd.filter(b => !G.sk.get(b).k).length, 'more skill');
        body.innerHTML = `
          <div class="pq-sk-top s-${st}"><button type="button" class="ck-b pq-known" data-k aria-pressed="${!!s.k}">${boxIcon(st)}<span>${s.k ? 'Known' : 'I know this'}</span></button>${st === 'refresh' ? `<button type="button" class="ck-b soft" data-re>${K.icon('refresh')}Refreshed</button>` : ''}<span class="pq-say">${K.esc(say)}</span></div>
          ${ab ? `<p class="pq-about">${K.esc(ab)}</p>` : ''}
          <label class="ck-field"><span class="ck-k">Name</span><input class="ck-in" data-f="n" maxlength="120" value="${K.esc(s.n)}"></label>
          <div class="pq-sec"><span class="ck-k">Needs</span><div class="pq-chips">${nd.map(b => `<button type="button" class="ck-chip pq-c s-${status(G, b, today())}" data-need="${K.esc(b)}">${boxIcon(status(G, b, today()))}<span class="ck-cut">${K.esc(G.sk.get(b).n)}</span></button>`).join('')}<button type="button" class="ck-chip on" data-addneed>${K.icon('plus')}Add</button></div><div class="pq-pick" hidden><input class="ck-in" data-needin placeholder="What does it need?" maxlength="120" aria-label="What it needs"><div class="pq-sugg"></div></div></div>
          ${by2.length ? `<div class="pq-sec"><span class="ck-k">Needed by</span><div class="pq-chips">${by2.map(a => `<button type="button" class="ck-chip pq-c" data-go="${K.esc(a)}"><span class="ck-cut">${K.esc(G.sk.get(a).n)}</span></button>`).join('')}</div></div>` : ''}
          <div class="pq-sec"><span class="ck-k">Small steps</span><div class="pq-steps">${(s.st || []).map((x, i) => `<div class="pq-step"><button type="button" class="pq-tick" data-tick="${i}" aria-pressed="${!!x[1]}" aria-label="Done">${x[1] ? K.icon('check') : ''}</button><span>${K.esc(x[0])}</span><button type="button" class="ck-b bare sq sm" data-unstep="${i}" aria-label="Remove">${K.icon('x')}</button></div>`).join('')}</div><input class="ck-in" data-stepin placeholder="Add a step" maxlength="200" enterkeyhint="done" aria-label="A small step"></div>
          <div class="ck-fields"><div class="ck-field"><span class="ck-k">Time</span><div data-hours></div></div><div class="ck-field"><span class="ck-k">Learned</span><input class="ck-in" type="date" data-f="k" value="${s.k || ''}" max="${today()}"></div></div>
          <div class="ck-field"><span class="ck-k">How sure</span><div data-sure></div></div>
          <div class="ck-field"><span class="ck-k">Refresh after</span><select class="ck-in" data-f="rv">${REVIEW.concat(s.rv && !REVIEW.some(r => r[0] === s.rv) ? [[s.rv, K.plural(s.rv, 'day')]] : []).map(r => `<option value="${r[0]}"${(s.rv || 0) === r[0] ? ' selected' : ''}>${r[1]}</option>`).join('')}</select></div>
          <label class="ck-field"><span class="ck-k">Note</span><textarea class="ck-in" data-f="no" rows="4">${K.esc(fullNote(s))}</textarea></label>
          <div class="pq-sec"><span class="ck-k">Links</span><div class="pq-links">${(s.ln || []).map((u, i) => `<div class="pq-link"><a href="${K.esc(safeUrl(u))}" target="_blank" rel="noopener noreferrer" class="ck-cut">${K.icon('link')}${K.esc(u.replace(/^https?:\/\/(www\.)?/, ''))}</a><button type="button" class="ck-b bare sq sm" data-unlink="${i}" aria-label="Remove">${K.icon('x')}</button></div>`).join('')}</div><input class="ck-in" data-linkin type="url" inputmode="url" placeholder="https://…" enterkeyhint="done" aria-label="A link"></div>
          <label class="ck-field"><span class="ck-k">Resources</span><textarea class="ck-in" data-f="rs" rows="3" placeholder="Books, videos, teachers">${K.esc(s.rs || '')}</textarea></label>
          <div class="ck-btns"><button type="button" class="ck-b" data-way>${K.icon('route')}The way here</button><button type="button" class="ck-b" data-merge>${K.icon('layers')}Merge into…</button></div>
          ${inTr.length > 1 ? `<p class="ck-p pq-also">In ${inTr.map(t => K.esc(t.name)).join(', ')}</p>` : ''}`;
        const hb = body.querySelector('[data-hours]'), cur = HOURS.reduce((b, v, i) => (Math.abs(v - (s.h || 0)) < Math.abs(HOURS[b] - (s.h || 0)) ? i : b), 0);
        hb.append(K.stepper({ value: cur, min: 0, max: HOURS.length - 1, step: 1, label: 'Time', show: i => (HOURS[i] ? hrs(HOURS[i]) : '–'), onChange: i => edit(x => { if (HOURS[i]) x.h = HOURS[i]; else delete x.h; }) }));
        body.querySelector('[data-sure]').append(K.seg({ options: SURE.map(x => [x[0], x[1]]), value: s.s || 0, label: 'How sure', onChange: v => edit(x => { if (v) x.s = v; else delete x.s; }) }));
      };
      fill();
      const field = (sel2, fn) => body.addEventListener('input', e => { if (e.target.matches(sel2)) fn(e.target); });
      field('[data-f="n"]', i => { const v = i.value.replace(/\s+/g, ' ').trim(); if (v) { edit(x => { x.n = v.slice(0, 120); }); sh.el.querySelector('.ck-sheet-head b').textContent = v; } });
      field('[data-f="no"]', i => edit(x => { x.no = i.value.slice(0, 20000); delete x.nb; delete notes[id]; if (!x.no) delete x.no; }));
      field('[data-f="rs"]', i => edit(x => { if (i.value) x.rs = i.value.slice(0, 4000); else delete x.rs; }));
      body.addEventListener('change', e => {
        const t = e.target;
        if (t.matches('[data-f="k"]')) { edit(x => { if (/^\d{4}-\d\d-\d\d$/.test(t.value)) x.k = t.value; else delete x.k; }); fill(); }
        if (t.matches('[data-f="rv"]')) edit(x => { const v = +t.value; if (v) x.rv = v; else { delete x.rv; delete x.rf; } });
      });
      body.addEventListener('keydown', e => {
        if (e.key !== 'Enter') return;
        const t = e.target;
        if (t.matches('[data-stepin]') && t.value.trim()) { e.preventDefault(); const v = t.value.trim(); edit(x => { x.st = (x.st || []).concat([[v.slice(0, 200), 0]]).slice(0, 40); }); fill(); body.querySelector('[data-stepin]').focus(); }
        if (t.matches('[data-linkin]') && t.value.trim()) { e.preventDefault(); let v = t.value.trim(); if (!/^[a-z][\w+.-]*:/i.test(v)) v = 'https://' + v; edit(x => { x.ln = [...new Set((x.ln || []).concat([v.slice(0, 600)]))].slice(0, 30); }); fill(); }
        if (t.matches('[data-needin]')) { e.preventDefault(); const first = body.querySelector('.pq-pick .pq-sugg [data-pick]'); if (first) first.click(); }
      });
      body.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if ('k' in b.dataset) { toggle(id); fill(); }
        else if ('re' in b.dataset) { toggle(id); fill(); }
        else if (b.dataset.go) { sh.close(); sel = b.dataset.go; if (stat.has(sel)) centerOn(sel); skillSheet(sel); }
        else if (b.dataset.need) needMenu(b, id, b.dataset.need, fill, sh);
        else if ('addneed' in b.dataset) { const p = body.querySelector('.pq-pick'); p.hidden = false; const inp = p.querySelector('input'); inp.focus(); picker(inp, p.querySelector('.pq-sugg'), { from: id, pick: v => { addNeed(id, v); fill(); } }); }
        else if (b.dataset.tick) { const i = +b.dataset.tick; edit(x => { if (x.st && x.st[i]) x.st[i][1] = x.st[i][1] ? 0 : 1; }); F.play('tick'); fill(); }
        else if (b.dataset.unstep) { const i = +b.dataset.unstep; edit(x => { if (x.st) { x.st.splice(i, 1); if (!x.st.length) delete x.st; } }); fill(); }
        else if (b.dataset.unlink) { const i = +b.dataset.unlink; edit(x => { if (x.ln) { x.ln.splice(i, 1); if (!x.ln.length) delete x.ln; } }); fill(); }
        else if ('way' in b.dataset) { sh.close(); pathSheet(id); }
        else if ('merge' in b.dataset) mergeSheet(id, sh);
      });
    }
    const niceDay = d => { try { return new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: d.slice(0, 4) === today().slice(0, 4) ? undefined : 'numeric' }); } catch (e) { return d; } };
    const safeUrl = u => (/^(https?|mailto):/i.test(u) ? u : 'https://' + u.replace(/^[a-z][\w+.-]*:/i, ''));
    // completion from the skills there are; a new name makes a new skill
    function picker(inp, box, o) {
      const run = () => {
        const q = norm(inp.value), have = o.from ? new Set(G.need.get(o.from)) : new Set(), inT = new Set(ids);
        if (!q) { box.innerHTML = ''; return; }
        const hits = D.state.skills.filter(s => norm(s.n).includes(q) && s.id !== o.from && !have.has(s.id) && !(o.skip && o.skip.has(s.id))).sort((a, b) => (norm(b.n).startsWith(q) - norm(a.n).startsWith(q)) || (inT.has(b.id) - inT.has(a.id)) || a.n.length - b.n.length).slice(0, 6);
        const exact = hits.some(s => norm(s.n) === q);
        box.innerHTML = hits.map(s => { const bad = o.from && !canLink(G, o.from, s.id).ok; return `<button type="button" class="ck-chip${bad ? ' bad' : ''}" data-pick="${K.esc(s.id)}"${bad ? ' aria-disabled="true"' : ''}>${K.esc(s.n)}</button>`; }).join('') + (exact || o.noNew ? '' : `<button type="button" class="ck-chip on" data-pick="" data-name="${K.esc(inp.value.trim())}">${K.icon('plus')}${K.esc(inp.value.trim().slice(0, 40))}</button>`);
      };
      inp.addEventListener('input', run);
      box.onclick = e => { const b = e.target.closest('[data-pick]'); if (!b) return; if (b.getAttribute('aria-disabled')) { const c = canLink(G, o.from, b.dataset.pick); if (c.way) F.flash(c.way.map(v => G.sk.get(v).n).join(' → ') + ' → …', 2200, 0.15); return; } o.pick(b.dataset.pick || { name: b.dataset.name }); inp.value = ''; box.innerHTML = ''; };
      run();
    }
    function addNeed(a, v) {
      if (typeof v === 'object') { change(t => { const s = findName(D.state, v.name) || addSkill(D.state, v.name, t, tr ? { t: tr.id } : null); link(D.state, a, s.id, t); }); F.play('put'); return; }
      tryLink(a, v);
    }
    function needMenu(btn, a, b, fill, sh) {
      F.menu(btn, [{ label: 'Open', icon: 'next', run: () => { sh.close(); sel = b; if (stat.has(b)) centerOn(b); skillSheet(b); } },
        { label: 'Insert a step between', icon: 'plus', run: () => between(a, b, fill) },
        { label: 'Remove the connection', icon: 'x', danger: true, run: () => { change(t => unlink(D.state, a, b, t)); fill(); snack('Connection removed', 'Undo', () => { undo(); fill(); }); } }]);
    }
    function between(a, b, fill) {
      const node = K.el('div', { class: 'pq-pick' }, [K.el('input', { class: 'ck-in', placeholder: 'The step between', maxlength: 120, 'aria-label': 'The step between' }), K.el('div', { class: 'pq-sugg' })]);
      const sh2 = F.sheet({ title: G.sk.get(a).n + ' needs … needs ' + G.sk.get(b).n, node, mid: true });
      const inp = node.querySelector('input'); inp.focus();
      const doIt = name => { const r = change(t => insertBetween(D.state, a, b, name, t)); if (!r || !r.ok) { F.play('bad'); F.flash(r && r.why === 'circle' ? 'That would make a circle' : 'Not possible', 1300, 0.2); return; } sh2.close(); F.play('put'); if (fill) fill(); };
      picker(inp, node.querySelector('.pq-sugg'), { skip: new Set([a, b]), pick: v => doIt(typeof v === 'object' ? v.name : G.sk.get(v).n) });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter' && inp.value.trim()) { e.preventDefault(); doIt(inp.value.trim()); } });
    }
    function mergeSheet(id, parent) {
      const node = K.el('div', { class: 'pq-pick' }, [K.el('p', { class: 'ck-p' }, G.sk.get(id).n + ' goes into the one you pick: its connections, notes and progress too.'), K.el('input', { class: 'ck-in', placeholder: 'Skill to merge into', maxlength: 120, 'aria-label': 'Skill to merge into' }), K.el('div', { class: 'pq-sugg' })]);
      const sh2 = F.sheet({ title: 'Merge into…', node, mid: true });
      const inp = node.querySelector('input'); inp.focus();
      picker(inp, node.querySelector('.pq-sugg'), { skip: new Set([id]), noNew: true, pick: v => {
        if (typeof v === 'object') return;
        const into = G.sk.get(v).n, r = change(t => mergeSkills(D.state, v, id, t));
        sh2.close(); if (parent) parent.close(); sel = v; P.set('sel', v);
        snack('Merged into ' + into + (r && r.skipped ? ' (' + K.plural(r.skipped, 'connection') + ' left out: circles)' : ''), 'Undo', undo);
      } });
    }
    function delSkill(id) {
      const s = G.sk.get(id), goalOf = D.state.trails.filter(t => t.g === id), inTr = D.state.trails.filter(t => members(G, t).includes(id));
      const go = () => { change(t => removeSkill(D.state, id, t)); if (sel === id) sel = ''; snack(s.n + ' deleted' + (inTr.length > 1 ? ' from ' + inTr.length + ' trails' : ''), 'Undo', undo); };
      if (goalOf.length) { F.confirm({ title: 'Delete ' + goalOf.map(t => t.name).join(', ') + '?', text: s.n + ' is the goal of this trail.', ok: 'Delete', no: true }).then(y => { if (y) { const n = change(t => { let k = 0; goalOf.forEach(x => { k += removeTrail(D.state, x.id, t); }); removeSkill(D.state, id, t); return k; }); snack('Trail deleted', 'Undo', undo); } }); return false; }
      go();
    }
    function addSheet(o) {
      o = o || {};
      let under = o.under || sel || (tr && tr.g), mode = 'one';
      const node = K.el('div', { class: 'pq-add' });
      const sh = F.sheet({ title: o.first ? 'What does ' + G.sk.get(under).n + ' need?' : 'Add', node, buttons: [{ label: 'Cancel' }, { label: 'Add', go: true, run: () => go() }] });
      const draw2 = () => {
        node.innerHTML = '';
        const seg = K.seg({ options: [['one', 'One'], ['many', 'Several']], value: mode, label: 'How many', onChange: v => { mode = v; draw2(); } });
        node.append(seg);
        const upChip = under && G.sk.get(under) ? `<div class="pq-under"><span class="ck-k">Needed by</span><button type="button" class="ck-chip on" data-under>${K.esc(G.sk.get(under).n)}${K.icon('x')}</button></div>` : '';
        if (mode === 'one') {
          node.insertAdjacentHTML('beforeend', `<div class="pq-pick"><input class="ck-in" data-name placeholder="A skill" maxlength="120" enterkeyhint="next" aria-label="A skill"><div class="pq-sugg"></div></div>${upChip}
            <label class="ck-field"><span class="ck-k">It needs</span><input class="ck-in" data-needs placeholder="Comma, between, several" maxlength="400" enterkeyhint="done"></label>`);
          const inp = node.querySelector('[data-name]');
          picker(inp, node.querySelector('.pq-sugg'), { from: under, noNew: true, pick: v => { if (typeof v !== 'object') { inp.value = G.sk.get(v).n; inp.dataset.id = v; } } });
          inp.addEventListener('input', () => { delete inp.dataset.id; });
          node.querySelector('[data-needs]').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (go() !== false) sh.close(); } });
          inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); node.querySelector('[data-needs]').focus(); } });
          F.later(() => inp.focus(), 30);
        } else {
          node.insertAdjacentHTML('beforeend', `<textarea class="ck-in pq-many" rows="7" placeholder="Integrals&#10;  Derivatives&#10;    Limits&#10;  Area under a curve" aria-label="Skills, one a line"></textarea><div class="pq-count ck-p"></div>${upChip}`);
          const ta = node.querySelector('textarea'), cnt = node.querySelector('.pq-count');
          ta.addEventListener('input', () => { const g2 = parseOutline(ta.value); cnt.textContent = g2.nodes.length ? K.plural(g2.nodes.length, 'skill') + ', ' + K.plural(g2.links.length + (under ? g2.nodes.filter((n, i) => !g2.links.some(l => l[1] === i)).length : 0), 'connection') : 'An indented line is needed by the one above it'; });
          ta.addEventListener('keydown', e => { if (e.key === 'Tab') { e.preventDefault(); const a = ta.selectionStart; ta.setRangeText('  ', a, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); } });
          ta.dispatchEvent(new Event('input'));
          F.later(() => ta.focus(), 30);
        }
        const ub = node.querySelector('[data-under]'); if (ub) ub.onclick = () => { under = ''; draw2(); };
      };
      function go() {
        if (mode === 'one') {
          const inp = node.querySelector('[data-name]'), name = inp.value.trim(), needs = node.querySelector('[data-needs]').value.split(/[,;\n]/).map(x => x.trim()).filter(Boolean);
          if (!name) { inp.focus(); return false; }
          let made = null, refused = 0;
          change(t => {
            const s = (inp.dataset.id && live(inp.dataset.id)) || findName(D.state, name) || addSkill(D.state, name, t, { t: tr.id });
            made = s.id;
            if (under && under !== s.id && !link(D.state, under, s.id, t).ok && canLink(graph(D.state), under, s.id).why === 'circle') refused++;
            needs.forEach(n => { const b = findName(D.state, n) || addSkill(D.state, n, t, { t: tr.id }); const c = link(D.state, s.id, b.id, t); if (!c.ok && c.why === 'circle') refused++; });
          });
          sel = made; P.set('sel', sel); paint(); F.play('put'); F.later(() => showIfHidden(made), 60);
          F.flash(refused ? K.plural(refused, 'connection') + ' left out: circles' : 'Added', 1100, 0.2);
          return;
        }
        const g2 = parseOutline(node.querySelector('textarea').value);
        if (!g2.nodes.length) return false;
        const before = new Set(D.state.skills.map(x => x.id)), r = change(t => absorb(D.state, g2, t, { trail: tr.id, under }));
        const made = D.state.skills.filter(x => !before.has(x.id)).map(x => x.id);
        if (made.length && view === 'map') F.later(() => glideFit(made.filter(v => pos.has(v)).concat(under && pos.has(under) ? [under] : [])), 60);
        F.play('put'); F.flash(K.plural(r.added, 'new skill') + (r.refused ? ', ' + r.refused + ' left out: circles' : ''), 1400, 0.2);
      }
      draw2();
    }
    function trailsSheet(focusFind) {
      const node = K.el('div', { class: 'pq-trails' });
      const sh = F.sheet({ title: focusFind ? 'Find' : 'Trails', node, full: true });
      const td = today();
      const mine = () => D.state.trails.map(t => { const m = members(G, t), k = m.filter(v => G.sk.get(v).k).length, nx = m.filter(v => status(G, v, td) === 'next').length; return `<button type="button" class="pq-trow${tr && t.id === tr.id ? ' on' : ''}" data-tr="${K.esc(t.id)}"><span class="main"><b class="ck-cut">${K.esc(t.name)}</b><span class="sub">${k} of ${m.length} known · ${nx} next</span></span><span class="pq-bar"><i style="width:${m.length ? Math.round(k / m.length * 100) : 0}%"></i></span></button>`; }).join('');
      node.innerHTML = `<input class="ck-in" type="search" data-find placeholder="Search all trails" aria-label="Search all trails"><div class="pq-found" hidden></div>
        <div class="pq-body">${focusFind ? '' : `<div class="pq-sec-h"><span class="ck-k">Your trails</span></div>${mine()}
        <div class="pq-new"><input class="ck-in" data-new placeholder="Something new to learn" maxlength="80" enterkeyhint="go" aria-label="A new trail"><button type="button" class="ck-b go" data-make>Start</button></div><div class="pq-sugg"></div>
        ${libHTML()}`}</div>`;
      const fi = node.querySelector('[data-find]'), found = node.querySelector('.pq-found'), bodyEl = node.querySelector('.pq-body');
      fi.addEventListener('input', () => { const q = norm(fi.value); found.hidden = !q; bodyEl.hidden = !!q && !focusFind; found.innerHTML = q ? searchHTML(q) : ''; });
      const ni = node.querySelector('[data-new]');
      if (ni) { ni.addEventListener('input', () => suggest(ni, node.querySelector('.pq-sugg'))); ni.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); makeTrail(ni.value, () => sh.close()); } }); }
      node.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.tr) { sh.close(); goTrail(b.dataset.tr); }
        else if (b.dataset.lib) addLib(b.dataset.lib, () => sh.close());
        else if ('make' in b.dataset) makeTrail(ni.value, () => sh.close());
        else if (b.dataset.hit) { const [t, v] = b.dataset.hit.split('|'); sh.close(); if (!tr || tr.id !== t) goTrail(t); sel = v; P.set('sel', v); view = 'map'; paint(); centerOn(v, Math.max(cam.z, 0.9)); F.later(() => skillSheet(v), 280); }
        else if (b.dataset.libhit) { const [l, name] = b.dataset.libhit.split('|'); addLib(l, () => sh.close()); const s = findName(D.state, name); if (s) { sel = s.id; paint(); F.later(() => centerOn(s.id, 0.95), 50); } }
      });
      if (focusFind) F.later(() => fi.focus(), 40);
    }
    function searchHTML(q) {
      const out = [], seen = new Set(), sets = D.state.trails.map(t => [t, new Set(members(G, t))]);
      D.state.skills.forEach(s => {
        const hay = norm(s.n + ' ' + (s.no || '') + ' ' + about(s.x) + ' ' + (s.rs || '') + ' ' + (s.st || []).map(x => x[0]).join(' '));
        if (!hay.includes(q)) return;
        const inT = sets.filter(x => x[1].has(s.id)).map(x => x[0]); if (!inT.length) return;
        const t = inT.find(x => tr && x.id === tr.id) || inT[0];
        out.push({ score: (norm(s.n).startsWith(q) ? 0 : norm(s.n).includes(q) ? 1 : 2), html: `<button type="button" class="pq-trow" data-hit="${K.esc(t.id + '|' + s.id)}"><span class="pq-dot s-${status(G, s.id, today())}">${boxIcon(status(G, s.id, today()))}</span><span class="main"><b class="ck-cut">${K.esc(s.n)}</b><span class="sub ck-cut">${K.esc(inT.map(x => x.name).join(', '))}</span></span></button>` });
        seen.add(norm(s.n));
      });
      const have = new Set(D.state.trails.map(t => t.lib));
      lib().forEach(L => { if (have.has(L.id)) return; libTrail(L).nodes.forEach(n => { if (out.length > 80 || seen.has(norm(n.name)) || !norm(n.name + ' ' + n.about).includes(q)) return; seen.add(norm(n.name)); out.push({ score: 3 + (norm(n.name).includes(q) ? 0 : 1), html: `<button type="button" class="pq-trow lib" data-libhit="${K.esc(L.id + '|' + n.name)}"><span class="pq-dot">${K.icon('plus')}</span><span class="main"><b class="ck-cut">${K.esc(n.name)}</b><span class="sub ck-cut">Ready-made: ${K.esc(L.name)}</span></span></button>` }); }); });
      out.sort((a, b) => a.score - b.score);
      return out.length ? out.slice(0, 60).map(x => x.html).join('') : '<p class="ck-p pq-none">Nothing found</p>';
    }
    function pathSheet(target) {
      if (!tr) return;
      let to = target && stat.has(target) ? target : sel && stat.has(sel) && !G.sk.get(sel).k ? sel : tr.g;
      const node = K.el('div', { class: 'pq-path' });
      const sh = F.sheet({ title: 'The way', node, full: true, buttons: [{ label: 'Show on the map', icon: 'route', go: true, run: () => { const w = wayTo(G, to); hi = { ids: w.left.concat(w.left.includes(to) ? [] : [to]), label: 'The way to ' + G.sk.get(to).n }; view = 'map'; paint(); glideFit(hi.ids); } }] });
      const fill = () => {
        const w = wayTo(G, to), ul = unlocks(G, ids, today()).slice(0, 3), first = w.left.filter(v => stat.get(v) === 'next');
        node.innerHTML = `<label class="ck-field"><span class="ck-k">To</span><select class="ck-in" data-to>${order(G, ids).reverse().map(v => `<option value="${K.esc(v)}"${v === to ? ' selected' : ''}>${K.esc(G.sk.get(v).n)}</option>`).join('')}</select></label>
          <div class="ck-stats"><div class="ck-stat"><span class="ck-k">Steps left</span><b class="ck-v">${w.left.length}</b></div><div class="ck-stat"><span class="ck-k">Time</span><b class="ck-v">${w.hours ? K.esc(hrs(w.hours)) : '–'}</b></div><div class="ck-stat"><span class="ck-k">Known</span><b class="ck-v">${w.all - w.left.length} of ${w.all}</b></div></div>
          ${w.guess && w.left.length ? `<p class="ck-p">${K.plural(w.guess, 'step')} without a time</p>` : ''}
          ${w.left.length ? `<div class="pq-sec-h"><span class="ck-k">In this order</span></div><ol class="pq-way">${w.left.map(v => { const s = G.sk.get(v), st = stat.get(v); return `<li><button type="button" class="pq-trow s-${st}" data-open="${K.esc(v)}"><span class="pq-dot s-${st}">${boxIcon(st)}</span><span class="main"><b class="ck-cut">${K.esc(s.n)}</b><span class="sub ck-cut">${first.includes(v) ? 'Start here' : 'After ' + G.need.get(v).filter(b => !G.sk.get(b).k).map(b => G.sk.get(b).n).join(', ')}</span></span>${s.h ? `<span class="pq-h">${K.esc(hrs(s.h))}</span>` : ''}</button></li>`; }).join('')}</ol>` : '<div class="ck-empty">' + K.icon('flag') + '<b>Known already</b></div>'}
          ${ul.length ? `<div class="pq-sec-h"><span class="ck-k">Opens the most</span></div>${ul.map(x => `<button type="button" class="pq-trow" data-open="${K.esc(x.id)}"><span class="pq-dot s-next">${boxIcon('next')}</span><span class="main"><b class="ck-cut">${K.esc(G.sk.get(x.id).n)}</b><span class="sub">Opens ${x.opens} · leads to ${x.leads}</span></span></button>`).join('')}` : ''}`;
        node.querySelector('[data-to]').onchange = e => { to = e.target.value; fill(); };
      };
      fill();
      node.addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (!b) return; sh.close(); sel = b.dataset.open; paint(); if (view === 'map') centerOn(sel); skillSheet(sel); });
    }
    function glideFit(list2) {
      if (!list2.length || !cam) return;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      list2.forEach(v => { const b = pos.get(v); if (!b) return; x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y - 30); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h); });
      glideTo((x0 + x1) / 2, (y0 + y1) / 2, K.clamp(Math.min((C.w - 40) / (x1 - x0), (C.h - 60) / (y1 - y0)), 0.45, 1.1));
    }
    function settings() {
      const node = K.el('div', { class: 'pq-set' });
      const row = (label, ctl) => K.el('div', { class: 'pq-line' }, [K.el('span', {}, label), ctl]);
      const relayout = () => { lay = null; rebuild(); };
      node.append(
        K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, 'Direction'), K.seg({ options: [['tb', 'Top to bottom', 'down'], ['lr', 'Left to right', 'right']], value: P.dir, label: 'Direction', onChange: v => { P.set('dir', v); relayout(); cam = camFor(tr ? tr.id : '', true); draw(); } })]),
        K.toggle({ label: 'Show locked skills', value: !!P.locked, onChange: v => { P.set('locked', v ? 1 : 0); paint(); } }),
        K.toggle({ label: 'Colors by area', value: !!P.areas, onChange: v => { P.set('areas', v ? 1 : 0); draw(); } }),
        K.toggle({ label: 'Larger text', value: !!P.big, onChange: v => { P.set('big', v ? 1 : 0); wrapCache.clear(); relayout(); } }),
        K.toggle({ label: 'Calm motion', value: !!P.calm, onChange: v => { P.set('calm', v ? 1 : 0); } }),
        K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => F.setSound(v) }),
        K.el('div', { class: 'ck-btns pq-danger' }, [
          K.el('button', { type: 'button', class: 'ck-b', disabled: !tr || !ids.some(v => G.sk.get(v).k), onclick: () => { sh.close(); F.confirm({ title: 'Uncheck ' + tr.name + '?', text: 'Every skill in it becomes not known. Skills shared with other trails too.', ok: 'Uncheck all' }).then(y => { if (y) change(t => ids.forEach(v => { const x = live(v); if (x && x.k) { delete x.k; delete x.rf; x.u = t; } })); }); }, html: K.icon('restart') + '<span>Uncheck this trail</span>' }),
          K.el('button', { type: 'button', class: 'ck-b no', disabled: !D.state.trails.length, onclick: () => { sh.close(); F.confirm({ title: 'Start over?', text: 'All trails and everything in them are deleted on all devices.', ok: 'Delete all', no: true }).then(y => { if (!y) return; change(t => { [].concat(D.state.skills, D.state.edges, D.state.trails).forEach(r => { D.state.gone[r.id] = t; }); D.state.skills = []; D.state.edges = []; D.state.trails = []; }); sel = ''; snack('Everything deleted', 'Undo', undo); }); }, html: K.icon('trash') + '<span>Start over</span>' })])
      );
      const sh = F.sheet({ title: 'Settings', node, buttons: [{ label: 'Done', go: true }] });
    }
    function moreItems() {
      const e = Cade.editor, has = !!(e && e.state && !e.state.selection.main.empty);
      return [
        { label: 'Trails', icon: 'layers', run: () => trailsSheet() },
        { label: 'Rename trail', icon: 'edit', off: !tr, run: rename },
        '-',
        { label: 'Put into the note', icon: 'file', off: !tr || !e, run: toNote },
        { label: 'Trail from the selected outline', icon: 'list', off: !has, run: fromNote },
        { label: 'Copy as Mermaid', icon: 'copy', off: !tr, run: () => K.copy(toMermaid(G, tr), 'Mermaid copied') },
        { label: 'Save as a file', icon: 'upload', off: !tr, run: () => K.give(new Blob([JSON.stringify(toJSON(G, [tr], about), null, 1)], { type: 'application/json' }), fileName(tr.name) + '.json') },
        { label: 'Save a picture', icon: 'image', off: !tr, run: picture },
        { label: 'Import a file', icon: 'download', run: importFile },
        '-',
        { label: 'Fit the map', icon: 'expand', off: !tr || view !== 'map', run: fit },
        { label: 'Delete trail', icon: 'trash', danger: true, off: !tr, run: delTrail }
      ];
    }
    const fileName = n => (n.replace(/[^\w\- ]+/g, '').trim() || 'trail').slice(0, 60);
    function rename() {
      const sh = F.sheet({ title: 'Rename trail', mid: true, html: `<input class="ck-in" maxlength="80" value="${K.esc(tr.name)}" aria-label="Name">`, buttons: [{ label: 'Cancel' }, { label: 'Save', go: true, run: () => { const v = sh.q('input').value.trim(); if (!v) return false; change(t => { const x = D.state.trails.find(y => y.id === tr.id); if (x) { x.name = v.slice(0, 80); x.u = t; } }); } }] });
      const i = sh.q('input'); i.focus(); i.select(); i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); sh.go.click(); } });
    }
    function delTrail() {
      const n = tr.name;
      F.confirm({ title: 'Delete ' + n + '?', text: 'Skills that other trails use stay.', ok: 'Delete', no: true }).then(y => { if (!y) return; change(t => removeTrail(D.state, tr.id, t)); sel = ''; cam = null; lay = null; rebuild(); snack(n + ' deleted', 'Undo', undo); });
    }
    function toNote() {
      const e = Cade.editor, at = e.state.selection.main.to, text = (at && e.state.sliceDoc(at - 1, at) !== '\n' ? '\n' : '') + toOutline(G, tr);
      e.dispatch({ changes: { from: at, insert: text }, selection: { anchor: at + text.length } });
      K.toast(K.plural(ids.length, 'skill') + ' in the note', 'success');
    }
    function fromNote() {
      const e = Cade.editor, s = e.state.selection.main, text = e.state.sliceDoc(s.from, s.to), g2 = parseOutline(text);
      if (!g2.nodes.length) { F.flash('No outline in the selection', 1400); return; }
      const r = change(t => absorb(D.state, g2, t));
      goTrail(r.trail); snack(K.plural(r.added, 'new skill') + (r.refused ? ', ' + r.refused + ' left out: circles' : ''), 'Undo', undo);
    }
    function importFile() {
      K.pick({ accept: '.json,.md,.txt,.mmd,.mermaid,application/json,text/*' }).then(fs => {
        const f = fs && fs[0]; if (!f) return null;
        return f.text().then(text => {
          let gs = [];
          try { gs = fromJSON(JSON.parse(text)); } catch (er) { gs = /^\s*(graph|flowchart)\b/m.test(text) ? [fromMermaid(text)] : [parseOutline(text)]; }
          gs = gs.filter(g2 => g2.nodes.length);
          if (!gs.length) { F.flash('Nothing to import in ' + f.name, 1600); return; }
          gs.forEach(g2 => { if (!g2.title) g2.title = f.name.replace(/\.[^.]+$/, '').slice(0, 80); });
          let added = 0, last = null, refused = 0;
          change(t => gs.forEach(g2 => { const r = absorb(D.state, g2, t); added += r.added; refused += r.refused; last = r.trail; }));
          if (last) goTrail(last);
          snack(K.plural(added, 'new skill') + (refused ? ', ' + refused + ' left out: circles' : ''), 'Undo', undo);
        });
      }).catch(() => F.flash('That file could not be read', 1500));
    }
    function picture() {
      const head = 64, w = world.w, h = world.h + head, k = Math.min(2, Math.sqrt(3.8e6 / (w * h))), c = document.createElement('canvas');
      c.width = Math.round(w * k); c.height = Math.round(h * k);
      const g = c.getContext('2d'), keepSel = sel; sel = '';
      g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = pal.ground; g.fillRect(0, 0, w, h);
      g.fillStyle = pal.text; g.font = '700 22px ' + pal.font; g.textBaseline = 'alphabetic'; g.fillText(tr.name, 24, 38);
      g.fillStyle = pal.muted; g.font = '500 14px ' + pal.font; g.fillText(ids.filter(v => G.sk.get(v).k).length + ' of ' + ids.length + ' known', 24, 58);
      g.setTransform(k, 0, 0, k, 0, head * k); scene(g, performance.now(), 1, true); sel = keepSel;
      c.toBlob(b => { if (b) K.give(b, fileName(tr.name) + '.png'); }, 'image/png');
    }
    function fit() { if (!cam) return; const z = Math.min(1.2, (C.w - 16) / world.w, (C.h - 16) / world.h); glideTo(world.w / 2, world.h / 2, Math.max(ZMIN, z)); }

    // ---- buttons and keys
    F.acts({
      trails: () => trailsSheet(), add: () => addSheet(), path: () => pathSheet(), find: () => trailsSheet(true), undo,
      view: () => { unsnack(); view = view === 'map' ? 'list' : 'map'; P.set('view', view); paint(); if (view === 'list' && sel) { const r = list.querySelector('.pq-row.on'); if (r) r.scrollIntoView({ block: 'center' }); } },
      zin: () => zoomAt(C.w / 2, C.h / 2, 1.25), zout: () => zoomAt(C.w / 2, C.h / 2, 0.8), fit, unhi: () => { hi = null; paint(); }
    });
    function keys(k) {
      if (!tr) return false;
      if (k === 'undo' || k === 'z') { undo(); return true; }
      if (k === 'redo' || k === 'y') { redo(); return true; }
      if (k === 'a' || k === 'n') { addSheet(); return true; }
      if (k === 'l') { F.acts && F.q('[data-act="view"]').click(); return true; }
      if (k === 'p') { pathSheet(); return true; }
      if (k === 'f' || k === '/') { trailsSheet(true); return true; }
      if (k === 't') { trailsSheet(); return true; }
      if (view !== 'map') return false;
      if (k === '+' || k === '=') { zoomAt(C.w / 2, C.h / 2, 1.25); return true; }
      if (k === '-') { zoomAt(C.w / 2, C.h / 2, 0.8); return true; }
      if (k === '0') { fit(); return true; }
      if (/^Arrow/.test(k)) { step(k); return true; }
      if ((k === ' ' || k === 'x') && sel) { toggle(sel); return true; }
      if (k === 'Enter' && sel) { skillSheet(sel); return true; }
      return false;
    }
    // the nearest skill in that direction
    function step(k) {
      if (!sel || !pos.has(sel)) { sel = tr.g; paint(); showIfHidden(sel); return; }
      const b = pos.get(sel), cx = b.x + b.w / 2, cy = b.y + b.h / 2, d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[k];
      let best = null, bs = Infinity;
      ids.forEach(v => { if (v === sel) return; const q = pos.get(v), dx = q.x + q.w / 2 - cx, dy = q.y + q.h / 2 - cy, along2 = dx * d[0] + dy * d[1], side = Math.abs(dx * d[1] - dy * d[0]); if (along2 <= 4) return; const sc = along2 + side * 2.2; if (sc < bs) { bs = sc; best = v; } });
      if (best) { sel = best; F.play('tick'); paint(); showIfHidden(best); }
    }
    function back() {
      if (hi) { hi = null; paint(); return true; }
      if (sel) { sel = ''; paint(); return true; }
      if (view === 'list') { view = 'map'; P.set('view', view); paint(); return true; }
      return false;
    }

    F.peek = () => ({ looping: loop.on || glideLoop.on, view, sel, trail: tr && tr.id, ids: ids.slice(), stat: Object.fromEntries(stat), cam: cam && Object.assign({}, cam), state: D.state, past: past.length,
      box: id => { const b = pos.get(id); if (!b || !cam) return null; const r = cv.getBoundingClientRect(), a = toScreen(b.x, b.y), z = toScreen(b.x + b.w, b.y + b.h); return { x: r.left + a[0], y: r.top + a[1], w: z[0] - a[0], h: z[1] - a[1] }; },
      knob: () => { const b = sel && pos.get(sel); if (!b) return null; const r = cv.getBoundingClientRect(), kp = toScreen(...knob(b)); return { x: r.left + kp[0], y: r.top + kp[1] }; }, find: n => (findName(D.state, n) || {}).id });
    ready = true;
    rebuild();
    if (!libReady) K.load(LIB_URL).then(() => { libReady = true; if (F.open) { lay = null; rebuild(); } }).catch(() => { libReady = true; if (F.open) rebuild(); });
  }

  Cade.registerWidget({
    name: 'Prerequisite Trail',
    description: 'Name a skill you want to learn and connect what it needs; check off what you know to see the lessons you can take next',
    icon: '🌳',
    tags: 'learning,skills,tree,prerequisites,study,plan,progress,roadmap,curriculum,graph,dependencies,goals,lessons,path',
    open
  });
})();
