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
    for (let it = 0; it < 20 && best > 0; it++) {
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
    for (let it = 0; it < 36; it++) {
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

  //@@PAGE@@
})();
