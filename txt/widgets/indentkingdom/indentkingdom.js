/* Indent Kingdom — a royal family tree written as an outline: a row's indentation says whose child it is.
 * Move a row in or out (with everything under it) and the crown, the debt and the curse run down the tree
 * along each realm's laws to new heirs. Every emblem to its marked row within the ink.
 * 112 levels in 8 realms (indentkingdom-levels.js, made by the search below and proved shortest),
 * a chronicle that answers what you did (indentkingdom-story.js), a daily and an endless roll.
 * Rules, laws and search need no page: node txt/widgets/indentkingdom/indentkingdom.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // The roll. A level: { rows: [{ n: name, s: 'm'|'f', x dead, a abdicated, b base-born, o adopted, z sealed, t twin }],
  //   d: depths, em: [{ k: kind, law, to: row }], tie: [[i, j]] (married: they move together), dog0, ink, min, kmin, sol }
  // =========================================================================
  const KINDS = {
    crown: { name: 'Crown', ok: r => !r.x && !r.a && !r.b && !r.t },
    debt: { name: 'Debt', ok: r => !r.x },
    curse: { name: 'Curse', ok: r => !r.x && !r.o },
    ring: { name: 'Ring', ok: r => !r.x },
    dog: { name: 'Dog', ok: () => true },
    sword: { name: 'Sword', ok: () => true }
  };
  // Each law: a short name for the strip, a sentence for the sheet, and who it picks. c: the context of one tree.
  const LAWS = {
    eldest: { s: 'eldest child', t: 'the eldest living child of the founder; if none, the eldest grandchild, and so on down', pick: c => c.best(i => -c.d[i]) },
    youngest: { s: 'youngest', t: 'the youngest living child, then down that child’s line, youngest first', pick: c => c.walkYoung(0) },
    grand: { s: 'grandchild', t: 'skips a generation: the eldest grandchild; if none, the eldest great-grandchild', pick: c => { for (let D = 2; D <= c.top; D++) { const i = c.first(j => c.d[j] === D && c.ok(j)); if (i >= 0) return i; } return -1; } },
    deep: { s: 'deepest', t: 'whoever is written deepest; the eldest of them if there are several', pick: c => c.best(i => c.d[i]) },
    childless: { s: 'no children', t: 'the eldest who has no children', pick: c => c.first(i => c.ok(i) && !c.kids[i].length) },
    daughter: { s: 'eldest daughter', t: 'the eldest living daughter of the founder; if none, the eldest granddaughter, and so on', pick: c => c.best(i => (c.rows[i].s === 'f' ? -c.d[i] : -1e6)) },
    only: { s: 'only child', t: 'the eldest who has no brothers or sisters', pick: c => c.first(i => c.ok(i) && c.kids[c.par[i]].length === 1) },
    sibling: { s: 'crown’s sibling', t: 'the crown’s next younger brother or sister; if none, the next elder', pick: c => {
      const h = c.crown; if (h < 1) return -1;
      const sib = c.kids[c.par[h]], at = sib.indexOf(h);
      for (let k = at + 1; k < sib.length; k++) if (c.ok(sib[k])) return sib[k];
      for (let k = at - 1; k >= 0; k--) if (c.ok(sib[k])) return sib[k];
      return -1;
    } },
    letter: { s: 'parent’s letter', t: 'the eldest whose name begins with the same letter as their parent’s', pick: c => c.first(i => c.ok(i) && c.par[i] > 0 && c.rows[i].n[0] === c.rows[c.par[i]].n[0]) },
    uncle: { s: 'crown’s aunt, uncle', t: 'the eldest brother or sister of the crown’s parent', pick: c => { const h = c.crown; if (h < 1 || c.par[h] < 1) return -1; const p = c.par[h], sib = c.kids[c.par[p]]; for (const x of sib) if (x !== p && c.ok(x)) return x; return -1; } },
    most: { s: 'most children', t: 'whoever has the most children; the eldest of them if tied', pick: c => c.best(i => c.kids[i].length) },
    outside: { s: 'not crown’s line', t: 'the eldest who is neither the crown nor one of the crown’s descendants', pick: c => { const h = c.crown; return c.first(i => c.ok(i) && i !== h && !c.under(i, h)); } },
    dog: { s: 'last moved', t: 'follows the last row you moved', pick: c => (c.last >= 0 ? c.last : c.L.dog0) },
    sword: { s: 'last moved’s parent', t: 'goes to the parent of the last row you moved', pick: c => (c.last >= 0 ? c.par[c.last] : c.L.sw0) }
  };
  const ORDER = ['crown', 'debt', 'curse', 'ring', 'dog', 'sword'];

  // parent and children of every row, from the depths
  function shape(d) {
    const n = d.length, par = new Array(n).fill(-1), kids = Array.from({ length: n }, () => []), stack = [0];
    for (let i = 1; i < n; i++) {
      stack.length = d[i];
      const p = stack[d[i] - 1];
      par[i] = p; kids[p].push(i); stack[d[i]] = i;
    }
    return { par, kids };
  }
  // Who holds each emblem: → [row | -1] in the order of L.em. last: the row moved last (-1: none yet)
  function heirs(L, d, last) {
    const { par, kids } = shape(d), n = d.length;
    let top = 0; for (let i = 0; i < n; i++) if (d[i] > top) top = d[i];
    const c = { L, d, n, par, kids, rows: L.rows, top, last: last == null ? -1 : last, crown: -1, ok: null,
      first(f) { for (let i = 1; i < n; i++) if (f(i)) return i; return -1; },
      best(v) { let b = -1, bv = -1e5; for (let i = 1; i < n; i++) if (c.ok(i)) { const x = v(i); if (x > bv) { bv = x; b = i; } } return b; },
      under(i, h) { for (let p = par[i]; p >= 0; p = par[p]) if (p === h) return true; return false; },
      walkYoung(v) { const ks = kids[v]; for (let k = ks.length - 1; k >= 0; k--) { const x = ks[k]; if (c.ok(x)) return x; const r = c.walkYoung(x); if (r >= 0) return r; } return -1; } };
    const out = new Array(L.em.length).fill(-1);
    // the crown first: other laws look at it
    const idx = L.em.map((e, i) => i).sort((a, b) => ORDER.indexOf(L.em[a].k) - ORDER.indexOf(L.em[b].k));
    idx.forEach(i => {
      const e = L.em[i], okR = KINDS[e.k].ok;
      c.ok = j => j > 0 && okR(L.rows[j]);
      out[i] = LAWS[e.law].pick(c);
      if (e.k === 'crown') c.crown = out[i];
    });
    return out;
  }
  const usesLast = L => L.em.some(e => e.law === 'dog' || e.law === 'sword');
  const partner = (L, i) => { for (const t of L.tie || []) { if (t[0] === i) return t[1]; if (t[1] === i) return t[0]; } return -1; };
  // The rows a move of row i takes along: i and everything under it (and the married partner's, too)
  function block(d, i) { let e = i + 1; while (e < d.length && d[e] > d[i]) e++; return [i, e]; }
  // An edit: row i one step in (+1) or out (-1). → the new depths, or null if it can't be written
  function edit(L, d, i, dir, king) {
    const n = d.length;
    if (i < 1 || i >= n || (dir !== 1 && dir !== -1) || L.rows[i].z) return null;
    const nd = d.slice(), moved = new Uint8Array(n), j = partner(L, i);
    [i, j].forEach(r => { if (r < 1) return; const b = block(d, r); for (let k = b[0]; k < b[1]; k++) moved[k] = 1; });
    for (let k = 1; k < n; k++) if (moved[k]) {
      nd[k] += dir;
      if (L.rows[k].z || k === king) return null;                  // a seal holds its row; the king may be kept still
    }
    for (let k = 1; k < n; k++) if (nd[k] < 1 || nd[k] > nd[k - 1] + 1) return null;
    return nd;
  }
  const solvedBy = (L, h, to) => h.every((x, i) => x === to[i]);
  const goalOf = L => L.em.map(e => e.to);
  const keyOf = (d, last) => String.fromCharCode.apply(null, d) + (last == null ? '' : '|' + last);

  // ---- the search: breadth first over the trees within the ink
  // → { min, sol: [[row, dir] …] } | null. o: { ink, king (a row that must not move), goals: [[to …] …] }
  // A generator: yields now and then, so that a page can share the work out over frames.
  function* searchGen(L, o) {
    const d0 = (o.d || L.d).slice(), tl = usesLast(L), goals = o.goals || [goalOf(L)], ink = o.ink == null ? L.ink : o.ink, king = o.king == null ? -1 : o.king;
    const hit = h => goals.findIndex(g => solvedBy(L, h, g));
    const last0 = o.last == null ? -1 : o.last, g0 = hit(heirs(L, d0, last0));
    if (g0 >= 0) return { min: 0, sol: [], goal: g0 };
    const seen = new Map(); seen.set(keyOf(d0, tl ? last0 : null), null);
    let layer = [{ d: d0, last: last0, k: keyOf(d0, tl ? last0 : null) }], work = 0;
    for (let depth = 1; depth <= ink; depth++) {
      const next = [];
      for (const s of layer) {
        for (let i = 1; i < s.d.length; i++) for (let dir = -1; dir <= 1; dir += 2) {
          const nd = edit(L, s.d, i, dir, king); if (!nd) continue;
          const k = keyOf(nd, tl ? i : null);
          if (seen.has(k)) continue;
          seen.set(k, [s.k, i, dir]);
          const g = hit(heirs(L, nd, i));
          if (g >= 0) { const sol = []; let at = k; while (seen.get(at)) { const p = seen.get(at); sol.push([p[1], p[2]]); at = p[0]; } return { min: depth, sol: sol.reverse(), goal: g }; }
          next.push({ d: nd, last: i, k });
        }
        if (++work % 400 === 0) yield work;
      }
      layer = next;
      if (!layer.length) break;
    }
    return null;
  }
  function run(gen) { let r = gen.next(); while (!r.done) r = gen.next(); return r.value; }
  const search = (L, o) => run(searchGen(L, o || {}));

  // ---- making levels: one search from a tree finds every set of heirs that takes exactly k edits and no fewer;
  // the best of them by how they play (few right first edits, tempting wrong ones) becomes the goal.
  function explore(L, ink, king, cap) {
    const d0 = L.d.slice(), tl = usesLast(L), nodes = new Map(), layers = [];
    const tup = (d, last) => heirs(L, d, last).join(',');
    const root = { k: keyOf(d0, tl ? -1 : null), d: d0, last: -1, t: 0, up: [], kids: [], h: tup(d0, -1), g: 0 };
    nodes.set(root.k, root); layers.push([root]);
    for (let t = 1; t <= ink; t++) {
      const next = [];
      for (const s of layers[t - 1]) for (let i = 1; i < s.d.length; i++) for (let dir = -1; dir <= 1; dir += 2) {
        const nd = edit(L, s.d, i, dir, king); if (!nd) continue;
        const k = keyOf(nd, tl ? i : null);
        let x = nodes.get(k);
        if (!x) { x = { k, d: nd, last: i, t, up: [], kids: [], h: tup(nd, i), g: 0 }; nodes.set(k, x); next.push(x); }
        if (x.t === t) { x.up.push(s); s.kids.push([x, i, dir]); }
      }
      layers.push(next);
      if (cap && nodes.size > cap) return null;
    }
    return { root, layers, nodes, ink };
  }
  let stamp = 0;
  // How a goal (a list of heirs, as 'a,b,c') plays from the start: → { firsts, good1, traps, ways, sol, right0 }
  function judge(X, goal) {
    const g = ++stamp, to = goal.split(',').map(Number), k = X.ink;
    const mark = x => { if (x.g === g) return; x.g = g; x.up.forEach(mark); };
    X.layers[k].forEach(x => { if (x.h === goal) mark(x); });
    const right = h => h.split(',').reduce((a, x, i) => a + (+x === to[i] ? 1 : 0), 0), r0 = right(X.root.h);
    let firsts = 0, good1 = 0, traps = 0;
    X.root.kids.forEach(([x]) => { firsts++; if (x.g === g) good1++; else if (right(x.h) > r0) traps++; });
    const sol = []; let at = X.root;
    while (at.t < k) { const nx = at.kids.find(c => c[0].g === g); sol.push([nx[1], nx[2]]); at = nx[0]; }
    const count = new Map();
    const cnt = x => { if (x.t === k) return x.h === goal ? 1 : 0; if (count.has(x.k)) return count.get(x.k); let s = 0; x.kids.forEach(c => { if (c[0].g === g) s += cnt(c[0]); }); count.set(x.k, s); return s; };
    return { firsts, good1, traps, ways: cnt(X.root), sol, right0: r0, rows: new Set(sol.map(m => m[0])).size };
  }
  // the goals that take exactly k edits: → [goal …]
  function exact(X) {
    const early = new Set();
    for (let t = 0; t < X.ink; t++) X.layers[t].forEach(x => early.add(x.h));
    const out = new Set();
    X.layers[X.ink].forEach(x => { if (!early.has(x.h) && !/(^|,)(-1|0)(,|$)/.test(x.h)) out.add(x.h); });
    return [...out];
  }

  // A random tree of n rows, as deep as `deep` at most
  function randomDepths(r, n, deep) {
    const d = [0, 1];
    for (let i = 2; i < n; i++) {
      const up = d[i - 1], opts = [];
      for (let v = 1; v <= Math.min(up + 1, deep); v++) opts.push(v);
      let v = opts[Math.floor(r() * opts.length)];
      if (r() < 0.35) v = Math.min(up + 1, deep);
      d.push(v);
    }
    return d;
  }
  // A level from a spec { seed, n, k: shortest edits, deep, em: [[kind, law] …], flags: { x: [1, 2] … }, tie: 1, names: [[name, sex] …],
  //   king: [name, sex], founder: [name, sex], cast: { kind: [name, sex] }, moved: emblems that must change hands, tries } → a level, or null
  function* makeGen(spec) {
    const r = K.rng(spec.seed), n = spec.n, k = spec.k, tries = spec.tries || 30;
    const W = x => { if (spec.why) spec.why[x] = (spec.why[x] || 0) + 1; };
    let best = null, bestQ = -1e9;
    for (let a = 0; a < tries; a++) {
      const d = randomDepths(r, n, spec.deep || 4);
      const rows = d.map(() => ({ n: '', s: r() < 0.5 ? 'f' : 'm' }));
      const L = { rows, d, em: spec.em.map(e => ({ k: e[0], law: e[1], to: -1 })), tie: [], dog0: -1, sw0: -1 };
      const free = () => { for (let t = 0; t < 40; t++) { const i = 1 + Math.floor(r() * (n - 1)); if (!rows[i].x && !rows[i].a && !rows[i].b && !rows[i].o && !rows[i].z && !rows[i].t) return i; } return -1; };
      if (spec.dead1 != null ? r() < spec.dead1 : r() < 0.5) rows[1].x = 1;
      const fl = spec.flags || {};
      Object.keys(fl).forEach(f => {
        const c = Array.isArray(fl[f]) ? fl[f][0] + Math.floor(r() * (fl[f][1] - fl[f][0] + 1)) : fl[f];
        for (let q = 0; q < c; q++) {
          const i = free(); if (i < 0) continue;
          if (f === 't') { const j = i + 1 < n && d[i + 1] === d[i] && !rows[i + 1].x && !rows[i + 1].z ? i + 1 : -1; if (j >= 0) rows[i].t = rows[j].t = 1; } else rows[i][f] = 1;
        }
      });
      for (let q = 0; q < (spec.tie || 0); q++) { const i = free(), j = free(); if (i > 0 && j > 0 && i !== j && !L.tie.some(t => t.includes(i) || t.includes(j))) { const lo = Math.min(i, j), hi = Math.max(i, j); if (hi >= block(d, lo)[1]) L.tie.push([lo, hi]); } }
      if (spec.tie && !L.tie.length) { W('tie'); continue; }
      if (usesLast(L)) { L.dog0 = 1 + Math.floor(r() * (n - 1)); L.sw0 = shape(d).par[L.dog0]; }
      // names: the founder, the king on the crown, the rest from the realm's book
      const sexOk = !spec.em.some(e => e[1] === 'daughter'), byName = spec.em.some(e => e[1] === 'letter');
      const pool = r.shuffle((spec.names || []).slice()), used = new Set();
      Object.values(spec.cast || {}).concat(Object.values(spec.from || {}), Object.values(spec.named || {}), spec.king ? [spec.king] : [], spec.founder ? [spec.founder] : [], spec.avoid || []).forEach(c => used.add(c[0]));
      const take = s => { const q = pool.findIndex(p => !used.has(p[0]) && (!s || p[1] === s)); if (q < 0) return null; used.add(pool[q][0]); return pool[q]; };
      const h0 = heirs(L, d, -1), ci = L.em.findIndex(e => e.k === 'crown'), kingRow = ci >= 0 ? h0[ci] : -1;
      if (ci >= 0 && kingRow < 1) { W('king'); continue; }
      if (spec.founder) { rows[0].n = spec.founder[0]; rows[0].s = spec.founder[1]; }
      rows[0].x = 1;
      if (spec.king) { if (!sexOk && rows[kingRow].s !== spec.king[1]) { W('kingsex'); continue; } rows[kingRow].n = spec.king[0]; rows[kingRow].s = spec.king[1]; }
      let clash = false;
      Object.keys(spec.from || {}).forEach(kind => { const e = L.em.findIndex(x => x.k === kind), row = e >= 0 ? h0[e] : -1, c = spec.from[kind]; if (row < 1 || (rows[row].n && rows[row].n !== c[0]) || (!sexOk && rows[row].s !== c[1])) clash = true; else { rows[row].n = c[0]; rows[row].s = c[1]; } });
      Object.keys(spec.named || {}).forEach(f => { const i = rows.findIndex((x, j) => j > 0 && x[f] && !x.n), c = spec.named[f]; if (i < 0 || (!sexOk && rows[i].s !== c[1])) clash = true; else { rows[i].n = c[0]; rows[i].s = c[1]; } });
      if (clash) { W('from'); continue; }
      const keepNames = new Set(Object.values(spec.from || {}).concat(Object.values(spec.named || {})).map(c => c[0]));
      let bad = false;
      for (let i = 0; i < n && !bad; i++) if (!rows[i].n) { const p = take(sexOk ? null : rows[i].s); if (!p) bad = true; else { rows[i].n = p[0]; rows[i].s = p[1]; } }
      if (bad) { W('names'); continue; }
      yield a;
      const X = explore(L, k, -1, spec.cap || 400000);
      if (!X) { W('cap'); continue; }
      yield a;
      const h0s = X.root.h.split(',').map(Number), need = Math.min(spec.moved || 2, L.em.length);
      let goals = exact(X).filter(g => g.split(',').filter((x, i) => +x !== h0s[i]).length >= need);
      if (spec.sex) goals = goals.filter(g => Object.keys(spec.sex).every(kind => { const e = L.em.findIndex(x => x.k === kind); return rows[+g.split(',')[e]].s === spec.sex[kind]; }));
      if (spec.clear) goals = goals.filter(g => spec.clear.every(kind => { const e = L.em.findIndex(x => x.k === kind); return g.split(',').every(x => +x !== h0s[e]); }));
      if (spec.keep) goals = goals.filter(g => spec.keep.every(kind => { const e = L.em.findIndex(x => x.k === kind); return +g.split(',')[e] === h0s[e]; }));
      if (!goals.length) { W('goals'); continue; }
      r.shuffle(goals);
      for (const goal of goals.slice(0, spec.judge || 10)) {
        const to = goal.split(',').map(Number);
        // the people the story asks for must be able to stand on their rows
        if (spec.cast) {
          const want = {};
          let fits = true;
          Object.keys(spec.cast).forEach(kind => { const e = L.em.findIndex(x => x.k === kind); if (e < 0) { fits = false; return; } const row = to[e], c = spec.cast[kind]; if (row === 0 || (row === kingRow && spec.king && spec.king[0] !== c[0]) || (keepNames.has(rows[row].n) && rows[row].n !== c[0]) || (want[row] && want[row][0] !== c[0]) || (!sexOk && rows[row].s !== c[1]) || byName) fits = false; want[row] = c; });
          if (!fits) { W('cast'); continue; }
        }
        const j = judge(X, goal);
        const both = j.sol.some(m => m[1] > 0) && j.sol.some(m => m[1] < 0) ? 2.5 : 0;
        const q = j.traps * 3 + (j.firsts - j.good1) * 0.4 - j.good1 * 2 + j.rows * 2 + both - Math.min(j.ways, 40) * 0.15 - j.right0 * 1.5 + (spec.prefer ? spec.prefer(L, j, to) : 0);
        if (q <= bestQ) continue;
        yield a;
        const C = { rows: rows.map(x => Object.assign({}, x)), d: d.slice(), em: L.em.map((e, i) => ({ k: e.k, law: e.law, to: to[i] })), tie: L.tie.map(t => t.slice()), dog0: L.dog0, sw0: L.sw0 };
        if (spec.cast) Object.keys(spec.cast).forEach(kind => { const row = to[L.em.findIndex(x => x.k === kind)], c = spec.cast[kind], other = C.rows.findIndex(x => x.n === c[0]); if (other >= 0 && other !== row) C.rows[other].n = C.rows[row].n; C.rows[row].n = c[0]; C.rows[row].s = c[1]; });
        const kst = kingRow > 0 ? yield* searchGen(C, { ink: k + (spec.kslack == null ? 1 : spec.kslack), king: kingRow }) : { min: k, sol: j.sol };
        if (!kst) { W('kingless'); continue; }
        bestQ = q;
        best = Object.assign(C, { min: k, sol: j.sol, kmin: kst.min, ksol: kst.sol, king: kingRow, ink: Math.max(k, kst.min) + (spec.slack || 0), q: Math.round(q * 10) / 10, traps: j.traps, ways: j.ways, good1: j.good1, firsts: j.firsts, states: X.nodes.size });
      }
      if (spec.enough != null && bestQ >= spec.enough) break;
    }
    return best;
  }
  const make = spec => run(makeGen(spec));

  // ---- levels as they are kept: one line a row, 'Name/f/2/xz'
  function pack(L) {
    return { rows: L.rows.map((r, i) => r.n + '/' + r.s + '/' + L.d[i] + '/' + 'xabozt'.split('').filter(f => r[f]).join('')).join(';'),
      em: L.em.map(e => e.k + ':' + e.law + ':' + e.to).join(' '), tie: L.tie && L.tie.length ? L.tie : undefined, dog0: L.dog0 >= 0 ? L.dog0 : undefined, sw0: L.sw0 >= 0 ? L.sw0 : undefined,
      ink: L.ink, min: L.min, kmin: L.kmin, sol: L.sol.map(m => m[0] * (m[1] > 0 ? 1 : -1)), ksol: L.ksol ? L.ksol.map(m => m[0] * (m[1] > 0 ? 1 : -1)) : undefined, alt: L.alt };
  }
  function unpack(p, extra) {
    const rows = [], d = [];
    p.rows.split(';').forEach(s => { const f = s.split('/'), r = { n: f[0], s: f[1] === 'f' ? 'f' : 'm' }; (f[3] || '').split('').forEach(c => { if ('xabozt'.includes(c)) r[c] = 1; }); rows.push(r); d.push(+f[2] || 0); });
    const em = p.em.split(' ').map(s => { const f = s.split(':'); return { k: f[0], law: f[1], to: +f[2] }; });
    const L = Object.assign({ rows, d, em, tie: p.tie || [], dog0: p.dog0 == null ? -1 : p.dog0, sw0: p.sw0 == null ? -1 : p.sw0, ink: p.ink, min: p.min, kmin: p.kmin,
      sol: (p.sol || []).map(x => [Math.abs(x), x > 0 ? 1 : -1]), ksol: (p.ksol || []).map(x => [Math.abs(x), x > 0 ? 1 : -1]), alt: p.alt }, extra || {});
    const ci = em.findIndex(e => e.k === 'crown');
    L.king = ci >= 0 ? heirs(L, d, -1)[ci] : -1;
    return L;
  }
  // A roll is sound: a founder at 0, no row deeper than one below the row above
  const sound = d => d.length > 1 && d[0] === 0 && d.every((x, i) => !i || (x >= 1 && x <= d[i - 1] + 1));
  // Play edits through the rules → { d, last, heirs, ok }
  function play(L, moves, king) {
    let d = L.d.slice(), last = -1;
    for (const m of moves) { const nd = edit(L, d, m[0], m[1], king); if (!nd) return { ok: false, d, last }; d = nd; last = m[0]; }
    return { ok: true, d, last, heirs: heirs(L, d, last) };
  }

  // =========================================================================
  // The realms: their books of names, laws and the dailies
  // =========================================================================
  const nm = (s, sex) => s.split(' ').map(x => [x, sex]);
  const BOOK = [
    nm('Odo Hamelin Piers Wat Hob Osbert Ranulf Gervase Humfrey Warin Fulk Alard Baldric Ivo Serlo Hugh Godwin Tancred Roger Walkelin', 'm').concat(nm('Hawise Mabel Avice Emmot Joan Cecily Amice Petronel Gunnora Basilia Muriel Sibbe Alys Ermentrude Wymarc Edeva Juliot Maud Agnes Isabel', 'f')),
    nm('Jory Kenver Pascoe Jago Peder Treeve Nicca Cadan Benesek Clemo Hedyn Gerens Massen Tremayne Jowan Silas Davey Bartle', 'm').concat(nm('Tamsin Loveday Wenna Jenefer Ebrel Kerensa Bersaba Thomasina Steren Senara Ia Tressa Zennor Demelza Morvoren Eseld Cotton Grace Lowdy Jinny', 'f')),
    nm('Ottavio Sesto Lapo Bindo Cione Neri Tedaldo Guccio Vanni Sozzo Fede Meo Corso Taddeo Ugolino Ghino Benci Puccio', 'm').concat(nm('Brunella Pia Nencia Ghita Mona Cecca Tessa Bice Lisa Dianora Lapa Gemma Nanna Sandra Fiammetta Simona Agnola Costanza', 'f')),
    nm('Ketil Orm Bard Eyvind Hallbjorn Grjot Skuli Atli Thrand Ozur Gizur Hrapp Kolbein Snorri Asgeir Hermund Ulf Kari', 'm').concat(nm('Hallveig Sigrun Ragna Ulfhild Gudny Thordis Asny Jorunn Vigdis Groa Saeunn Alof Bergthora Yngvild Herdis Thurid Oddny Svala', 'f')),
    nm('Aubin Anselme Achille Amaury Aimery Arnaud Adhemar Bertrand Bastien Bayard Benoit Gaspard Gautier Gilles Garin Gauvain Mathurin Martin Thibault Thierry Clement Lothaire', 'm').concat(nm('Aude Alix Agathe Aliette Amance Blanche Berthe Bertrade Bettine Gisele Guillemette Gervaise Mahaut Marguerite Melisende Clemence Colette Constance Tiphaine Toinette', 'f')),
    nm('Bogdan Radko Stanko Vlastimil Dobromir Zbysek Ratimir Hostivit Mstislav Ozren Lub Bozo Velimir Dalibor Ctibor Prokop Jaromir', 'm').concat(nm('Milena Zdenka Dobra Ljuba Bozena Radka Vesna Stanislava Miroslava Dragana Jarka Svatava Ludmila Dubravka Ratka Zora Bela', 'f')),
    nm('Cadoc Meurig Tegid Iorwerth Cynan Rhodri Einion Llywarch Tudur Maredudd Hywel Bleddyn Gwion Madog Cadfan Elidir Gruffudd Seisyll', 'm').concat(nm('Gwenllian Heledd Nest Angharad Tangwystl Efa Lleucu Morfudd Gwerful Annes Dyddgu Senena Elen Gwladus Marared Tegwen Mallt Tangwen', 'f')),
    []
  ];
  BOOK[7] = BOOK.slice(0, 7).reduce((a, b) => a.concat(b.filter((x, i) => i % 3 === 0)), []);
  const REALMS = [
    { id: 'quill', name: 'Quillmarch', hall: 'The Scriptorium Tower', founder: ['Old Queen Gunnhild', 'f'] },
    { id: 'brine', name: 'Brinemouth', hall: 'The Salt Duchies', founder: ['Duchess Morwenna Salt', 'f'] },
    { id: 'vell', name: 'Vell', hall: 'The River Kingdom', founder: ['Doge Arrigo', 'm'] },
    { id: 'hask', name: 'Hask', hall: 'The High Steadings', founder: ['Hrolf Gray-Cloak', 'm'] },
    { id: 'aur', name: 'Aurelle', hall: 'The Gilded Court', founder: ['Queen Aliénor', 'f'] },
    { id: 'drav', name: 'Drav', hall: 'The Steppe Thrones', founder: ['Khagan Ilbars', 'm'] },
    { id: 'fen', name: 'Mirelow', hall: 'The Fen Bishopric', founder: ['Bishop Cadwgan', 'm'] },
    { id: 'margin', name: 'The Margin', hall: 'The Roll Itself', founder: ['The First Copyist', 'f'] }
  ];
  // The laws a realm keeps, for the dailies and the endless roll
  const REALM_LAWS = [
    [['crown', 'eldest'], ['debt', 'youngest'], ['curse', 'grand']],
    [['crown', 'daughter'], ['debt', 'youngest'], ['curse', 'deep']],
    [['crown', 'eldest'], ['debt', 'childless'], ['curse', 'only']],
    [['crown', 'eldest'], ['debt', 'sibling'], ['curse', 'deep'], ['dog', 'dog']],
    [['crown', 'eldest'], ['debt', 'letter'], ['curse', 'grand']],
    [['crown', 'eldest'], ['debt', 'youngest'], ['curse', 'uncle'], ['sword', 'sword']],
    [['crown', 'eldest'], ['debt', 'most'], ['curse', 'outside']],
    [['crown', 'eldest'], ['debt', 'youngest'], ['curse', 'grand'], ['ring', 'most']]
  ];
  const REALM_FLAGS = [{ x: [1, 2] }, { x: [1, 2], a: [0, 1] }, { x: [0, 1], z: [1, 2] }, { x: [0, 2] }, { x: [0, 1] }, { x: [0, 1], t: 1 }, { x: [0, 1], b: [1, 2], o: [0, 1] }, { x: [1, 2], z: [0, 1], a: [0, 1] }];
  // A roll made from a seed in a realm's ways: for the daily and the endless roll
  function rollSpec(seed, realm, size) {
    const r = K.rng('ik-spec:' + seed), R = realm == null ? r.int(8) : realm, laws = REALM_LAWS[R].slice();
    if (R === 7) { laws[1] = r.pick([['debt', 'youngest'], ['debt', 'childless'], ['debt', 'sibling'], ['debt', 'most']]); laws[2] = r.pick([['curse', 'grand'], ['curse', 'deep'], ['curse', 'only'], ['curse', 'outside']]); laws[3] = r.pick([['ring', 'most'], ['ring', 'only'], ['ring', 'childless'], ['dog', 'dog'], ['sword', 'sword']]); }
    const em = laws.slice(0, size >= 2 ? laws.length : 3);
    return { seed: 'ik-roll:' + seed, n: 7 + Math.min(4, size || 2), k: size >= 3 ? 4 + (size >= 5 && r() < 0.4 ? 1 : 0) : size >= 1 ? 4 : 3, deep: 4, em, flags: REALM_FLAGS[R], tie: R === 4 ? 1 : 0, names: BOOK[R], founder: REALMS[R].founder, tries: 36, enough: 9, realm: R };
  }
  function* rollGen(seed, realm, size) {
    for (let a = 0; a < 6; a++) {
      const s = rollSpec(seed + (a ? ':' + a : ''), realm, size);
      const L = yield* makeGen(s);
      if (L) { L.realm = s.realm; return unpack(pack(L), { realm: s.realm, id: 'roll:' + seed }); }
    }
    return null;
  }
  const dailyGen = day => rollGen('daily:' + day, null, 3);

  // =========================================================================
  // What is kept
  // =========================================================================
  // s: { id: stars as bits (1 solved, 2 fewest, 4 king untouched) }, b: { id: fewest edits }, at: levels open, c: { id: chronicle variant },
  // end: ending chosen, d: { day: edits }, e: best endless run, seen: realm openings read
  function clean(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const o = { at: Math.max(1, Math.min(999, Math.floor(raw.at) || 1)), s: {}, b: {}, c: {}, d: {}, e: Math.max(0, Math.floor(raw.e) || 0), end: typeof raw.end === 'string' && /^[a-z]{1,8}$/.test(raw.end) ? raw.end : '' };
    const id = /^[a-z]+\d{1,3}$/;
    Object.keys(raw.s || {}).forEach(k => { if (id.test(k)) { const v = raw.s[k] | 0; if (v > 0 && v < 8) o.s[k] = v; } });
    Object.keys(raw.b || {}).forEach(k => { if (id.test(k) && raw.b[k] > 0) o.b[k] = Math.min(99, raw.b[k] | 0); });
    Object.keys(raw.c || {}).forEach(k => { if (id.test(k) && typeof raw.c[k] === 'string' && raw.c[k].length < 12) o.c[k] = raw.c[k]; });
    Object.keys(raw.d || {}).forEach(k => { if (/^\d{4}-\d\d-\d\d$/.test(k) && raw.d[k] > 0) o.d[k] = Math.min(99, raw.d[k] | 0); });
    return o;
  }
  function merge(a, b) {
    const o = { at: Math.max(a.at, b.at), s: Object.assign({}, a.s), b: Object.assign({}, a.b), c: Object.assign({}, a.c), d: Object.assign({}, a.d), e: Math.max(a.e, b.e), end: a.end > b.end ? a.end : b.end || a.end };
    Object.keys(b.s).forEach(k => { o.s[k] = (o.s[k] || 0) | b.s[k]; });
    Object.keys(b.b).forEach(k => { o.b[k] = Math.min(o.b[k] || 99, b.b[k]); });
    Object.keys(b.c).forEach(k => { if (!o.c[k] || b.c[k] > o.c[k]) o.c[k] = b.c[k]; });
    Object.keys(b.d).forEach(k => { o.d[k] = Math.min(o.d[k] || 99, b.d[k]); });
    return o;
  }
  const starsOf = bits => (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);

  const Game = { KINDS, LAWS, ORDER, shape, heirs, edit, block, partner, usesLast, search, searchGen, run, explore, judge, exact, make, makeGen, randomDepths, pack, unpack, sound, play, BOOK, REALMS, REALM_LAWS, REALM_FLAGS, rollSpec, rollGen, dailyGen, clean, merge, starsOf, goalOf };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('indentkingdom.css');
  const ID = 'indentkingdom', BASE = './txt/widgets/indentkingdom/';
  const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, "DejaVu Serif", serif';
  // The manuscript keeps its own colors in both themes: vellum, iron-gall ink, vermilion, lapis, gold leaf
  const ART = { ink: '#3b2a1b', faint: '#8a7558', red: '#a7321f', blue: '#2c4f8f', gold: '#c4952b', gold2: '#f3d77f', vine: '#56662a', leaf: '#7c8f3a', wax: '#9c2420' };
  // Emblems as paths on 24 × 24, for the page (svg) and the canvas (Path2D) alike
  const EMB = {
    crown: { fill: '#d9a531', line: '#6b4a10', d: ['M3.2 17.2 2.4 7.6l5 4.1L12 4.4l4.6 7.3 5-4.1-.8 9.6z', 'M3.4 18.3h17.2v2.6H3.4z'], dots: [[2.4, 7, 1.5], [12, 3.8, 1.6], [21.6, 7, 1.5]] },
    debt: { fill: '#7f93ad', line: '#26354a', d: ['M8.6 5.2c1.2 1 5.6 1 6.8 0l-1.6 3.1c4 1.6 6.4 5.2 6 8.6-.4 3.1-3.3 4.6-7.8 4.6s-7.4-1.5-7.8-4.6c-.4-3.4 2-7 6-8.6z'], band: 'M9.4 8.6h5.2', glyph: '¢' },
    curse: { fill: '#3a2440', line: '#140a18', d: ['M12 6.6c1 0 1.5 1.8 1.5 5.7s-.6 6.9-1.5 6.9-1.5-3-1.5-6.9.5-5.7 1.5-5.7z', 'M10.6 10.6C8.4 6 3.2 4.6 2.4 7.6c-.8 3.2 3.3 5.4 8.2 5.2z', 'M13.4 10.6c2.2-4.6 7.4-6 8.2-3 .8 3.2-3.3 5.4-8.2 5.2z', 'M10.6 13.6c-3.8.1-6.6 2.4-5.6 5 .9 2.3 4.2.6 5.7-3z', 'M13.4 13.6c3.8.1 6.6 2.4 5.6 5-.9 2.3-4.2.6-5.7-3z'], eyes: [[6.2, 8.6, 1.3], [17.8, 8.6, 1.3]] },
    ring: { fill: '#d9a531', line: '#6b4a10', d: ['M12 8.2a6.4 6.4 0 1 1 0 12.8 6.4 6.4 0 0 1 0-12.8zm0 2.4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M12 2.6l3 3-3 3.2-3-3.2z'], gem: '#3d7fd1' },
    dog: { fill: '#9a6a3c', line: '#3e2410', d: ['M4.6 20.6l.6-6.8c-1.6-.9-2.6-2.8-1.8-4.6l1.4 1.6c.5-2.1 2.7-3.3 5-3.2l4.6.1 1.6-3.4 1.4 1.3.9-1.4 1.1 2.6 2.6 1.4-.7 1.9-2.6.4-1.6 3.6v7.5h-2.2l-.6-5.6-5.8.4-1.1 5.2z'], eye: [17.6, 6.6, 0.8] },
    sword: { fill: '#c9ced6', line: '#3a3f48', d: ['M11 2.4h2l.8 2.4v10.4h-3.6V4.8z', 'M6.6 15.2h10.8v2H6.6z', 'M11 17.2h2v3.2h-2z', 'M12 20.1a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z'], hilt: '#8a5a22' }
  };
  function embSvg(k, cls) {
    const e = EMB[k];
    let s = '<svg class="ik-emb' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">';
    e.d.forEach(p => { s += '<path d="' + p + '" fill="' + e.fill + '" stroke="' + e.line + '" stroke-width="1.1" stroke-linejoin="round"/>'; });
    (e.dots || []).forEach(q => { s += '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="' + q[2] + '" fill="' + e.fill + '" stroke="' + e.line + '" stroke-width="1"/>'; });
    (e.eyes || []).forEach(q => { s += '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="' + q[2] + '" fill="#d04a3a"/>'; });
    if (e.band) s += '<path d="' + e.band + '" stroke="' + e.line + '" stroke-width="1.4" stroke-linecap="round"/>';
    if (e.glyph) s += '<text x="12" y="18.4" text-anchor="middle" font-size="8.5" font-weight="700" fill="' + e.line + '" font-family="Georgia, serif">' + e.glyph + '</text>';
    if (e.eye) s += '<circle cx="' + e.eye[0] + '" cy="' + e.eye[1] + '" r="' + e.eye[2] + '" fill="#1a0d05"/>';
    return s + '</svg>';
  }
  const P2D = {};
  function embDraw(g, k, x, y, size, o) {
    const e = EMB[k], s = size / 24;
    if (!P2D[k]) P2D[k] = e.d.map(p => new Path2D(p));
    g.save(); g.translate(x - size / 2, y - size / 2); g.scale(s, s);
    g.lineJoin = 'round'; g.lineWidth = 1.2;
    const ghost = o && o.ghost, dim = o && o.dim;
    g.globalAlpha *= dim ? 0.55 : 1;
    P2D[k].forEach((p, i) => {
      if (ghost) { g.setLineDash([2.2, 2]); g.strokeStyle = ghost; g.lineWidth = 1.5; g.stroke(p); g.setLineDash([]); return; }
      g.fillStyle = k === 'sword' && i >= 2 ? e.hilt : e.fill; g.fill(p); g.strokeStyle = e.line; g.stroke(p);
    });
    if (!ghost) {
      (e.dots || []).forEach(q => { g.beginPath(); g.arc(q[0], q[1], q[2], 0, 7); g.fillStyle = e.fill; g.fill(); g.strokeStyle = e.line; g.stroke(); });
      (e.eyes || []).forEach(q => { g.beginPath(); g.arc(q[0], q[1], q[2], 0, 7); g.fillStyle = '#d04a3a'; g.fill(); });
      if (e.band) { g.strokeStyle = e.line; g.lineWidth = 1.4; g.lineCap = 'round'; g.stroke(new Path2D(e.band)); }
      if (e.glyph) { g.fillStyle = e.line; g.font = '700 8.5px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(e.glyph, 12, 18.4); }
      if (e.eye) { g.beginPath(); g.arc(e.eye[0], e.eye[1], e.eye[2], 0, 7); g.fillStyle = '#1a0d05'; g.fill(); }
      if (e.gem) { g.fillStyle = e.gem; g.beginPath(); g.moveTo(12, 3.4); g.lineTo(14.2, 5.6); g.lineTo(12, 8); g.lineTo(9.8, 5.6); g.closePath(); g.fill(); }
    }
    g.restore();
  }

  // ---- faces, from parts: the same face for the same name everywhere
  const SKIN = ['#f2cfac', '#e6b68e', '#d39a6c', '#b27a4c', '#8a5a36', '#f6dcc4', '#c98f62', '#6e4528'];
  const HAIR = ['#2a1b12', '#4b2e1a', '#7a4b26', '#a8662e', '#c9a25c', '#d9d2c4', '#8e8a84', '#3a2a22'];
  const CLOTH = [['#2c4f8f', '#a7321f'], ['#a7321f', '#c4952b'], ['#56662a', '#c4952b'], ['#2c4f8f', '#c4952b'], ['#5b3a6e', '#c4952b'], ['#7a4b26', '#d8c9a3'], ['#3b5f5a', '#a7321f'], ['#2c4f8f', '#d8c9a3']];
  const faceCache = new Map();
  function face(row, realm, r, king, k) {
    const key = row.n + '|' + realm + '|' + Math.round(r * k) + (row.x ? 'x' : '') + (king ? 'k' : '');
    if (faceCache.has(key)) return faceCache.get(key);
    const S = Math.ceil(r * 2 * k) + 2, cv = document.createElement('canvas'); cv.width = cv.height = S;
    const g = cv.getContext('2d'), h = K.hash(row.n + ':' + realm), pick = (list, sh) => list[(h >>> sh) % list.length];
    const u = S / 2 - 1;
    g.translate(S / 2, S / 2); g.scale(u / 12, u / 12);           // a face on 24 × 24 around the middle
    const skin = pick(SKIN, 3), hair = pick(HAIR, 7), cloth = pick(CLOTH, 11), f = row.s === 'f', style = (h >>> 15) % 6, beard = !f && ((h >>> 19) % 3), old = (h >>> 22) % 4 === 0;
    // the medallion
    g.beginPath(); g.arc(0, 0, 11.6, 0, 7); g.fillStyle = cloth[1] === '#d8c9a3' ? '#e9dcb9' : '#efe2bf'; g.fill();
    g.save(); g.beginPath(); g.arc(0, 0, 11, 0, 7); g.clip();
    g.fillStyle = cloth[0]; g.beginPath(); g.ellipse(0, 13, 11, 7, 0, 0, 7); g.fill();          // shoulders
    g.fillStyle = cloth[1]; g.fillRect(-1.2, 6.5, 2.4, 6);
    const back = f && (style === 0 || style === 1 || style === 4);
    if (back) { g.fillStyle = hair; g.beginPath(); g.ellipse(0, 2, 6.6, 8.4, 0, 0, 7); g.fill(); }   // long hair behind
    if (f && style === 2) { g.fillStyle = '#f4efe2'; g.beginPath(); g.ellipse(0, 0.6, 7.2, 8.6, 0, 0, 7); g.fill(); }       // wimple
    if (f && style === 3 || !f && style === 5) { g.fillStyle = cloth[0]; g.beginPath(); g.ellipse(0, 0, 7.6, 9, 0, 0, 7); g.fill(); }   // hood
    g.fillStyle = skin; g.beginPath(); g.ellipse(0, 0.4, 4.6, 5.6, 0, 0, 7); g.fill();             // face
    g.fillStyle = skin; g.fillRect(-1.6, 4.6, 3.2, 2.4);
    // hair on top
    g.fillStyle = hair;
    if (!(f && style === 2) && !(f && style === 3) && !(!f && style === 5)) {
      if (!f && style === 1) { g.beginPath(); g.ellipse(-4.3, -0.8, 1.3, 2.4, 0.2, 0, 7); g.ellipse(4.3, -0.8, 1.3, 2.4, -0.2, 0, 7); g.fill(); }   // bald, a fringe
      else { g.beginPath(); g.ellipse(0, -3.4, 5.1, 3.1, 0, Math.PI, 0); g.lineTo(5.1, -1.6); g.quadraticCurveTo(0, -4.4 + (style % 2), -5.1, -1.6); g.closePath(); g.fill(); }
      if (f && style === 4) { g.beginPath(); g.arc(0, -7.6, 2.4, 0, 7); g.fill(); }                 // a bun
    }
    if (beard === 1) { g.fillStyle = hair; g.beginPath(); g.moveTo(-4.4, 1); g.quadraticCurveTo(-4, 7.4, 0, 7.8); g.quadraticCurveTo(4, 7.4, 4.4, 1); g.quadraticCurveTo(2.4, 4, 0, 3.6); g.quadraticCurveTo(-2.4, 4, -4.4, 1); g.fill(); }
    if (beard === 2) { g.fillStyle = hair; g.beginPath(); g.moveTo(-3, 2.6); g.quadraticCurveTo(0, 1.6, 3, 2.6); g.quadraticCurveTo(0, 3.6, -3, 2.6); g.fill(); g.beginPath(); g.moveTo(-1.4, 3.6); g.lineTo(0, 7.4); g.lineTo(1.4, 3.6); g.fill(); }
    // eyes, mouth
    g.fillStyle = '#2a1a10'; g.beginPath(); g.arc(-1.8, -0.2, 0.62, 0, 7); g.arc(1.8, -0.2, 0.62, 0, 7); g.fill();
    g.strokeStyle = 'rgba(60,30,20,.55)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-2.7, -1.6); g.lineTo(-1, -1.9); g.moveTo(2.7, -1.6); g.lineTo(1, -1.9); g.stroke();
    if (beard !== 1) { g.strokeStyle = '#8a3b2a'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(-1.1, 2.9); g.quadraticCurveTo(0, 3.5 - ((h >>> 9) % 3) * 0.3, 1.1, 2.9); g.stroke(); }
    if (old) { g.strokeStyle = 'rgba(80,50,30,.35)'; g.lineWidth = 0.45; g.beginPath(); g.moveTo(-3.4, 1.2); g.lineTo(-2.6, 2.4); g.moveTo(3.4, 1.2); g.lineTo(2.6, 2.4); g.stroke(); }
    g.fillStyle = 'rgba(214,110,90,.28)'; g.beginPath(); g.arc(-2.8, 1.6, 1, 0, 7); g.arc(2.8, 1.6, 1, 0, 7); g.fill();
    // headwear: a crown for the reigning one, a circlet, a cap or a veil
    if (king) { g.fillStyle = '#e0b43c'; g.strokeStyle = '#6b4a10'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-4.6, -4.2); g.lineTo(-5, -8.6); g.lineTo(-2.4, -6.4); g.lineTo(0, -9.6); g.lineTo(2.4, -6.4); g.lineTo(5, -8.6); g.lineTo(4.6, -4.2); g.closePath(); g.fill(); g.stroke(); }
    else if (f && style === 1) { g.fillStyle = '#f4efe2'; g.beginPath(); g.moveTo(-6, -2); g.quadraticCurveTo(0, -11, 6, -2); g.lineTo(7, 8); g.lineTo(5, 8); g.quadraticCurveTo(4.6, -5, 0, -5.6); g.quadraticCurveTo(-4.6, -5, -5, 8); g.lineTo(-7, 8); g.closePath(); g.fill(); }
    else if (f && style === 0) { g.strokeStyle = '#c4952b'; g.lineWidth = 0.9; g.beginPath(); g.arc(0, -1.4, 5.2, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
    else if (!f && style === 3) { g.fillStyle = cloth[1]; g.beginPath(); g.ellipse(0, -5.2, 5.6, 2.4, 0, Math.PI, 0); g.fill(); g.fillRect(-5.8, -5.4, 11.6, 1.3); }
    else if (!f && style === 4) { g.fillStyle = cloth[0]; g.beginPath(); g.moveTo(-5.4, -4); g.quadraticCurveTo(0, -11, 6.5, -6.4); g.lineTo(5.4, -4); g.closePath(); g.fill(); }
    g.restore();
    g.beginPath(); g.arc(0, 0, 11.3, 0, 7); g.lineWidth = 1.3; g.strokeStyle = king ? '#b98a1f' : '#6d5636'; g.stroke();
    if (row.x) {                                                                             // the dead: an ink wash
      g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(232,220,192,.62)'; g.fillRect(-12, -12, 24, 24); g.globalCompositeOperation = 'source-over';
    }
    if (row.b) { g.strokeStyle = ART.red; g.lineWidth = 2; g.beginPath(); g.moveTo(-8, 8); g.lineTo(8, -8); g.stroke(); }    // the bend of the base-born
    faceCache.set(key, cv);
    if (faceCache.size > 400) faceCache.delete(faceCache.keys().next().value);
    return cv;
  }

  // ---- the vellum: fibers and stains, made once for each size
  function vellum(w, h, k, seed) {
    const cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
    const g = cv.getContext('2d'), r = K.rng('vellum:' + seed);
    g.scale(k, k);
    const base = g.createLinearGradient(0, 0, w, h); base.addColorStop(0, '#f4e7c8'); base.addColorStop(0.5, '#efdfba'); base.addColorStop(1, '#ead6ad');
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 20 + r() * 90; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(176,138,80,' + (0.04 + r() * 0.05) + ')'); gr.addColorStop(1, 'rgba(176,138,80,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    g.strokeStyle = 'rgba(120,90,50,.07)'; g.lineWidth = 0.6;
    for (let i = 0; i < w * h / 900; i++) { const x = r() * w, y = r() * h, l = 4 + r() * 14, a = r() * 0.6 - 0.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
    v.addColorStop(0, 'rgba(90,60,20,0)'); v.addColorStop(1, 'rgba(90,60,20,.22)');
    g.fillStyle = v; g.fillRect(0, 0, w, h);
    return cv;
  }

  // ---- the data files, once
  let BOOKS = null;
  function books() {
    if (BOOKS) return Promise.resolve(BOOKS);
    return Promise.all([K.load(BASE + 'indentkingdom-levels.js'), K.load(BASE + 'indentkingdom-story.js')]).then(() => {
      const raw = window.__ikLevels, story = window.__ikStory;
      const levels = raw.levels.map((p, i) => Object.assign(Game.unpack(p, { id: p.id, realm: p.r, no: p.no, ix: i })));
      BOOKS = { levels, story, byId: {} };
      levels.forEach(L => { BOOKS.byId[L.id] = L; });
      return BOOKS;
    });
  }
  // {crown} {debt} {king} … in a text: the names of that level
  function fill(text, L) {
    if (!text) return '';
    return String(text).replace(/\{(\w+)\}/g, (m, k) => {
      if (k === 'king') return L.king > 0 ? L.rows[L.king].n : 'the king';
      if (k === 'founder') return L.rows[0].n;
      const e = L.em.find(x => x.k === k);
      return e && L.rows[e.to] ? L.rows[e.to].n : m;
    });
  }

  function open() {
    const today = K.dayKey();
    const F = K.panel({
      id: ID, title: '🤴 Indent Kingdom', game: true, sound: true, size: [980, 720],
      html: `
        <div class="ik-top">
          <div class="ik-name"><span class="ik-realm" data-v="realm"></span><b class="ik-title" data-v="title"></b></div>
          <div class="ik-ink" data-v="ink" role="img"></div>
        </div>
        <div class="ik-laws" data-v="laws" role="list"></div>
        <div class="ck-stage ik-stage"><canvas class="ck-hold" role="img"></canvas><div class="ik-note" hidden></div></div>
        <div class="ck-bar ik-bar">
          <button class="ck-tool" data-act="undo">${K.icon('undo')}Undo</button>
          <button class="ck-tool ik-dir" data-act="out" aria-label="Outdent">${K.icon('left')}Out</button>
          <button class="ck-tool ik-dir" data-act="in" aria-label="Indent">${K.icon('right')}In</button>
          <button class="ck-tool" data-act="hint">${K.icon('hint')}Hint</button>
        </div>`,
      head: [{ id: 'settings', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: 'Realms', icon: 'grid', run: () => realms() },
        { label: 'Chronicle', icon: 'book', run: () => chronicle() },
        '-',
        G && G.kind !== 'level' ? { label: 'Back to the roll', icon: 'left', run: () => startLevel(currentLevelId()) } : null,
        { label: D.state.d[today] ? 'Today’s page: done' : 'Today’s page', icon: 'calendar', run: () => startDaily() },
        { label: 'Endless roll', icon: 'layers', off: D.state.at < 8, run: () => startEndless() },
        { label: 'Restart page', icon: 'restart', off: !G || !G.past.length, run: () => acts.again() },
        '-'],
      help: `<p>The roll is a family tree. A row’s <b>indent</b> says whose child it is: the nearest row above that is one step less deep.</p>
        <p>Tap a row, then <b>In</b> or <b>Out</b>. Everything under it moves along. You can also drag a row sideways.</p>
        <p>Each emblem goes to its heir by the law shown above the roll. Get every emblem to its marked row before the ink runs out.</p>
        <p>† marks the dead: laws pass over them. A wax seal holds a row in place. Rows tied by a red cord move together.</p>
        <p>Stars: solve it; use the fewest edits there are; leave the crowned one where they were.</p>
        <p>Keys: ↑ ↓ choose a row, Tab and Shift+Tab (or → ←) move it, U undoes.</p>`,
      layout, save, pause: () => amb(false), resume: () => amb(true),
      back: () => (note.open ? (hideNote(), true) : sel >= 0 ? (select(-1), true) : false),
      keys(k, e) {
        if (!G) return false;
        if (note.open && (k === 'Enter' || k === ' ' || k === 'Escape')) { hideNote(); return true; }
        if (k === 'ArrowUp' || k === 'ArrowDown') { const n = G.L.rows.length; select(sel < 0 ? (k === 'ArrowUp' ? n - 1 : 1) : K.clamp(sel + (k === 'ArrowUp' ? -1 : 1), 0, n - 1)); return true; }
        if (k === 'Tab') { if (sel < 0) select(1); else tryEdit(sel, e && e.shiftKey ? -1 : 1); return true; }
        if (k === 'ArrowRight' || k === 'ArrowLeft') { if (sel < 0) return false; tryEdit(sel, k === 'ArrowRight' ? 1 : -1); return true; }
        const act = { u: 'undo', undo: 'undo', h: 'hint', r: 'again' }[k];
        if (act) { acts[act](); return true; }
        return false;
      },
      close: () => amb(false)
    });
    if (!F) return;

    const D = F.follow(K.data(ID, { clean: Game.clean, merge: Game.merge }), () => { if (G) hud(); });
    const P = K.prefs(ID, { game: null, diff: 1, big: 0, speed: 1, left: 0, amb: 0, read: {}, daily: null, endless: null });
    const C = F.canvas(F.q('canvas')), LOOP = F.loop(step, false), noteEl = F.q('.ik-note');
    const note = { open: false, then: null };
    let G = null, sel = -1, geo = null, bg = null, bgKey = '', B = null;
    let anim = null, runs = [], sparks = [], shakes = {}, dragging = null, hinted = null, busySearch = null, wonPending = false;

    // ---- which level, where it was left
    const order = () => (B ? B.levels : []);
    function currentLevelId() { const L = order()[Math.min(D.state.at, order().length) - 1]; return L ? L.id : 'quill1'; }
    function startLevel(id, was) {
      const L = B.byId[id] || order()[0];
      setUp({ kind: 'level', L, id: L.id }, was);
      save();
      const st = B.story.levels[L.id];
      if (!was && st && !(P.read || {})[L.id]) showStory(L);
    }
    function setUp(o, was) {
      stopSearch();
      G = { kind: o.kind, L: o.L, id: o.id, d: o.L.d.slice(), last: -1, past: [], hint: 0, over: false, day: o.day || '', endN: o.endN || 0, choice: 0 };
      if (was && Array.isArray(was.past)) was.past.forEach(x => { const i = Math.abs(x), dir = x > 0 ? 1 : -1, nd = Game.edit(G.L, G.d, i, dir); if (nd) { G.d = nd; G.last = i; G.past.push([i, dir]); } });
      if (was && was.hint) G.hint = 1;
      if (was && was.choice) G.choice = was.choice | 0;
      sel = -1; hinted = null; anim = null; runs = []; sparks = []; wonPending = false; dragging = null;
      F.unsheet(); hideNote(true);
      lawsStrip(); layout(); hud();
      coachNow();
    }
    // the first pages teach by doing: one line at a time
    function coachNow() {
      if (!G || note.open || G.kind !== 'level' || G.over) return;
      const c = B && B.story.levels[G.id] && B.story.levels[G.id].coach;
      if (c && !G.past.length) F.coach(c, G.id); else F.coach.done();
    }
    function save() {
      if (!G) return;
      P.set('game', G.over ? null : { kind: G.kind, id: G.id, day: G.day, endN: G.endN, past: G.past.map(m => m[0] * m[1]), hint: G.hint, choice: G.choice });
    }

    // ---- the rules, applied
    const goal = () => (G.L.alt && G.choice ? G.L.alt[G.choice - 1] : G.L.em.map(e => e.to));
    const now = () => Game.heirs(G.L, G.d, G.last);
    const inkLeft = () => inkOf(G) - G.past.length;
    function inkOf(g) { return g.L.ink + (P.diff === 0 ? 1 : 0); }
    function why(i, dir) {                                                            // why an edit can't be written: words for the player
      const L = G.L, d = G.d, n = d.length;
      if (i === 0) return 'The founder stays where the roll begins';
      if (L.rows[i].z) return L.rows[i].n + ' is under seal';
      if (inkLeft() <= 0) return 'Out of ink: undo an edit';
      const j = Game.partner(L, i);
      const blk = Game.block(d, i), sealedIn = (a, b) => { for (let k = a; k < b; k++) if (L.rows[k].z) return L.rows[k].n; return ''; };
      const s1 = sealedIn(blk[0], blk[1]) || (j > 0 ? sealedIn(...Game.block(d, j)) : '');
      if (s1) return s1 + ' is under seal and would move along';
      if (dir > 0 && d[i] + 1 > d[i - 1] + 1) return 'Nobody above to be the child of';
      if (dir < 0 && d[i] <= 1) return L.rows[i].n + ' is already the founder’s child';
      if (j > 0) return 'Tied to ' + L.rows[j].n + ', who can’t move that way';
      return 'That can’t be written';
    }
    function tryEdit(i, dir, fromDrag) {
      if (!G || G.over || anim && anim.lock) return false;
      if (note.open) hideNote();
      const nd = inkLeft() > 0 ? Game.edit(G.L, G.d, i, dir) : null;
      if (!nd) { F.play('bad'); F.flash(why(i, dir), 1500, 0.12); shake(i); return false; }
      const before = now(), oldD = G.d.slice(), oldPar = Game.shape(oldD).par;
      if (dragging && dragging.ghost) dragging = null;                                  // the hover preview is spent once the edit is made
      G.d = nd; G.last = i; G.past.push([i, dir]); hinted = null; F.coach.done();
      if (fromDrag !== 'quiet') quill();
      moved(oldD, oldPar, before, i);
      const h = now(), same = t => t.every((x, k) => x === h[k]);
      if (G.L.alt) { const a = G.L.alt.findIndex(same); if (a >= 0) { G.choice = a + 1; win(); } }
      else if (same(goal())) win();
      hud(); save();
      F.say(G.L.rows[i].n + (dir > 0 ? ' in' : ' out') + '. ' + who());
      return true;
    }
    function who() { const h = now(); return G.L.em.map((e, k) => Game.KINDS[e.k].name + ': ' + (h[k] >= 0 ? G.L.rows[h[k]].n : 'nobody')).join(', '); }

    const acts = {
      undo() {
        if (!G || !G.past.length || G.over) return;
        settle();
        const before = now(), oldD = G.d.slice(), oldPar = Game.shape(oldD).par, m = G.past.pop();
        G.d = Game.edit(G.L, G.d, m[0], -m[1]) || G.d;
        G.last = G.past.length ? G.past[G.past.length - 1][0] : -1;
        // the depths of the start again, exactly (an undo of a tied move is the same move back)
        let d = G.L.d.slice(); G.past.forEach(x => { d = Game.edit(G.L, d, x[0], x[1]) || d; }); G.d = d;
        F.play('slide'); hinted = null;
        moved(oldD, oldPar, before, m[0]);
        hud(); save();
      },
      out() { if (sel < 1) { F.flash('Tap a row first', 1200, 0.12); return; } tryEdit(sel, -1); },
      in() { if (sel < 1) { F.flash('Tap a row first', 1200, 0.12); return; } tryEdit(sel, 1); },
      again() {
        if (!G || !G.past.length) return;
        const past = G.past.map(m => m[0] * m[1]), o = { kind: G.kind, L: G.L, id: G.id, day: G.day, endN: G.endN };
        setUp(o); save();
        F.snack('Page started again', 'Undo', () => { setUp(o, { past }); save(); });
      },
      hint() {
        if (!G || G.over) return;
        if (busySearch) return;
        settle();
        const left = inkLeft();
        const gen = Game.searchGen(G.L, { d: G.d, last: G.last, ink: left, goals: G.L.alt ? G.L.alt : [goal()] });
        F.q('[data-act="hint"]').setAttribute('aria-busy', 'true');
        busySearch = slices(gen, res => {
          F.q('[data-act="hint"]').removeAttribute('aria-busy');
          if (res && res.sol.length) { G.hint = 1; hinted = res.sol[0]; select(hinted[0]); F.flash((hinted[1] > 0 ? 'In: ' : 'Out: ') + G.L.rows[hinted[0]].n, 1800, 0.12); F.play('tap'); save(); }
          else if (G.past.length) F.snack('No way within the ink left', 'Undo', acts.undo);
          else F.flash('No way from here', 1500, 0.12);
        });
      }
    };
    F.acts(acts);
    // a long search shared out over frames, never more than a few milliseconds at a time
    function slices(gen, done) {
      let off = false;
      const go = () => { if (off) return; const t0 = performance.now(); let r; do { r = gen.next(); } while (!r.done && performance.now() - t0 < 7); if (r.done) { busySearch = null; done(r.value); } else F.later(go, 0); };
      F.later(go, 0);
      return { stop() { off = true; busySearch = null; } };
    }
    function stopSearch() { if (busySearch) busySearch.stop(); busySearch = null; const h = F.q('[data-act="hint"]'); if (h) h.removeAttribute('aria-busy'); }

    // ---- what moves: rows glide, vines grow, emblems run along the tree to their new heirs
    function moved(oldD, oldPar, before, who2) {
      const L = G.L, par = Game.shape(G.d).par, after = now();
      const speed = P.speed === 0 ? 1.5 : P.speed === 2 ? 0.6 : 1;
      anim = { from: oldD.map(Number), to: G.d.slice(), t: 0, dur: 0.24 * speed, grow: G.d.map((x, i) => par[i] !== oldPar[i]) };
      runs = [];
      let delay = anim.dur * 0.7;
      L.em.forEach((e, k) => {
        const a = before[k], b = after[k];
        if (a === b) return;
        const path = treePath(par, a, b);
        const dur = (0.16 + path.length * 0.085) * speed;
        runs.push({ k, path, t: -delay, dur, a, b, sounded: 0 });
        delay += 0.12 * speed;
      });
      if (K.still()) { anim = null; runs = []; arrive(after); draw(); return; }
      LOOP.start();
      void who2;
    }
    // the way along the tree lines from row a to row b: up to the nearest common forebear, then down
    function treePath(par, a, b) {
      if (a < 0 || b < 0) return [a < 0 ? b : a];
      const up = []; for (let x = a; x >= 0; x = par[x]) up.push(x);
      const down = []; let y = b; while (up.indexOf(y) < 0) { down.push(y); y = par[y]; }
      return up.slice(0, up.indexOf(y) + 1).concat(down.reverse());
    }
    function arrive(h) {
      const g = goal();
      h.forEach((x, k) => { if (x === g[k] && x >= 0) glint(k, x); });
    }
    function settle() { if (anim) anim.t = anim.dur; runs.forEach(r => { r.t = r.dur; }); }
    function shake(i) { if (!K.still()) { shakes[i] = 0.32; LOOP.start(); } }
    function glint(k, row) {
      if (K.still() || !geo) return;
      const p = cell(k, row);
      for (let q = 0; q < 10; q++) sparks.push({ x: p[0], y: p[1], vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.8) * 90, t: 0.6 + Math.random() * 0.3, c: Math.random() < 0.5 ? ART.gold2 : '#fff6d8' });
      LOOP.start();
    }
    const ease = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
    function step(dt) {
      let busy = false;
      if (anim) { anim.t += dt; if (anim.t >= anim.dur) { anim.lock = false; } else busy = true; }
      const h = G ? now() : [];
      runs.forEach(r => {
        const was = r.t; r.t += dt;
        if (was < r.dur && r.t >= r.dur) { const g = goal(); if (r.b === g[r.k]) { F.play('star', { up: r.k * 2 }); glint(r.k, r.b); } else F.play('put'); }
        else if (r.t > 0 && r.t < r.dur) { const hop = Math.floor(K.clamp(r.t / r.dur, 0, 0.999) * r.path.length); if (hop > r.sounded) { r.sounded = hop; F.play('tick', { up: hop * 2 - 4, loud: 0.5 }); } }
        if (r.t < r.dur) busy = true;
      });
      if (runs.length && !busy) runs = [];
      Object.keys(shakes).forEach(i => { shakes[i] -= dt; if (shakes[i] <= 0) delete shakes[i]; else busy = true; });
      sparks = sparks.filter(s => { s.t -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 160 * dt; return s.t > 0; });
      if (sparks.length || (dragging && !dragging.ghost)) busy = true;
      if (!busy && anim) anim = null;
      if (wonPending && !busy) { wonPending = false; F.later(result, 260); }
      draw(h);
      if (!busy) LOOP.stop();
    }

    // ---- the geometry of the page
    function layout() {
      if (!G) return;
      const st = F.q('.ik-stage'), w = st.clientWidth, h = st.clientHeight;
      if (!w || !h) return;
      C.size(w, h);
      const L = G.L, n = L.rows.length, big = P.big ? 1.14 : 1, ec = L.em.length;
      const head = 30, foot = 10;
      const rh = K.clamp((h - head - foot) / n, 16, 58 * big);
      const top = Math.max(head, (h - rh * n - head - foot) / 2 + head);
      const cw = Math.min(w, Math.max(560, rh * 13)), ox = Math.round((w - cw) / 2);       // on a wide page the roll keeps a readable width
      const gut = ox + (w < 360 ? 20 : 26), rule = gut + 6;
      const colW = K.clamp(Math.min(36, (cw * 0.32) / ec), 21, 38), cols = ox + cw - 10 - ec * colW;
      const pr = K.clamp(rh * 0.36, 9, 17);
      const fs = K.clamp(rh * 0.36 * big, 12, 19 * big);
      const deepest = Math.min(n - 1, Math.max.apply(null, L.d) + Math.min(L.ink, 3));
      const room = cols - rule - 14 - pr * 2 - fs * 4.6;
      const stepW = K.clamp(room / Math.max(1, deepest), 9, 28);
      geo = { w, h, n, rh, top, gut, rule, colW, cols, pr, fs, stepW, ox, cw, k: Math.min(3, window.devicePixelRatio || 1) };
      const key = w + 'x' + h + ':' + geo.k;
      if (bgKey !== key) { bg = vellum(w, h, geo.k, G.id.length + w); bgKey = key; }
      draw();
    }
    const rowY = i => geo.top + i * geo.rh + geo.rh / 2;
    const depthX = dep => geo.rule + 12 + dep * geo.stepW + geo.pr;
    const cell = (k, row) => [geo.cols + k * geo.colW + geo.colW / 2, row >= 0 ? rowY(row) : geo.top - 14];
    function shownDepths() {
      const t = anim ? ease(K.clamp(anim.t / anim.dur, 0, 1)) : 1;
      const base = anim ? anim.from.map((x, i) => x + (anim.to[i] - x) * t) : G.d.slice();
      if (dragging && dragging.shift) { const b = dragging.blocks; for (let i = 0; i < base.length; i++) if (b[i]) base[i] += dragging.shift; }
      return base;
    }
    function rowAt(y) { if (!geo) return -1; const i = Math.floor((y - geo.top) / geo.rh); return i >= 0 && i < geo.n ? i : -1; }

    // ---- drawing
    F.onTheme(() => draw());
    function draw(hh) {
      if (!G || !geo) return;
      const g = C.clear(), L = G.L, n = geo.n, { w, h, rh, pr, fs } = geo, col = K.colors();
      g.drawImage(bg, 0, 0, w, h);
      const sd = shownDepths(), par = Game.shape(G.d).par, kids = Game.shape(G.d).kids;
      const heir = hh && hh.length ? hh : now(), want = goal(), grow = anim && anim.grow ? ease(K.clamp(anim.t / anim.dur, 0, 1)) : 1;
      // ruling: the gutter of line numbers and the red double rule
      g.strokeStyle = 'rgba(167,50,31,.45)'; g.lineWidth = 0.8;
      g.beginPath(); g.moveTo(geo.rule - 2, 6); g.lineTo(geo.rule - 2, h - 6); g.moveTo(geo.rule + 1, 6); g.lineTo(geo.rule + 1, h - 6); g.stroke();
      g.strokeStyle = 'rgba(44,79,143,.12)'; g.lineWidth = 0.6;
      for (let i = 0; i <= n; i++) { const y = geo.top + i * rh; g.beginPath(); g.moveTo(geo.rule + 4, y); g.lineTo(geo.ox + geo.cw - 6, y); g.stroke(); }
      // the columns of the emblems, with their heads
      L.em.forEach((e, k) => {
        const x = geo.cols + k * geo.colW;
        g.fillStyle = k % 2 ? 'rgba(196,149,43,.06)' : 'rgba(44,79,143,.045)'; g.fillRect(x + 1, geo.top - 26, geo.colW - 2, rh * n + 28);
        embDraw(g, e.k, x + geo.colW / 2, geo.top - 13, Math.min(18, geo.colW - 4), { dim: true });
      });
      // the chosen row: like the line of a cursor
      const pick = dragging ? dragging.i : sel;
      if (pick >= 0) {
        const blk = Game.block(G.d, pick), y0 = geo.top + blk[0] * rh, y1 = geo.top + blk[1] * rh;
        g.fillStyle = 'rgba(196,149,43,.13)'; g.fillRect(geo.rule + 3, y0, geo.cols - geo.rule - 4, y1 - y0);
        g.fillStyle = 'rgba(196,149,43,.26)'; g.fillRect(geo.rule + 3, y0, geo.cols - geo.rule - 4, rh);
        g.fillStyle = ART.gold; g.fillRect(geo.rule + 3, y0 + 3, 2.5, rh - 6);
      }
      if (hinted) { const y = geo.top + hinted[0] * rh; g.strokeStyle = K.alpha(ART.blue, 0.65); g.setLineDash([4, 3]); g.lineWidth = 1.4; g.strokeRect(geo.rule + 4, y + 2, geo.cols - geo.rule - 8, rh - 4); g.setLineDash([]); }
      // line numbers
      g.textAlign = 'right'; g.textBaseline = 'middle';
      for (let i = 0; i < n; i++) { g.font = (i === pick ? '700 ' : '500 ') + Math.max(12, Math.round(fs * 0.7)) + 'px ' + SERIF; g.fillStyle = i === pick ? ART.red : 'rgba(110,86,54,.62)'; g.fillText(String(i + 1), geo.gut, rowY(i) + 1); }
      // the vines from each parent down and into its children
      const X = i => depthX(sd[i]) + (shakes[i] ? Math.sin(shakes[i] * 50) * 3 : 0);
      for (let i = 1; i < n; i++) {
        const p = par[i]; if (p < 0) continue;
        const px = X(p), py = rowY(p) + pr * 0.9, cx = X(i) - pr - 1, cy = rowY(i);
        const part = anim && anim.grow[i] ? grow : 1;
        vine(g, px, py, cx, cy, part, i);
      }
      // the marriage cords
      (L.tie || []).forEach(t => { const a = rowY(t[0]), b = rowY(t[1]), x = geo.rule - 9; g.strokeStyle = ART.red; g.lineWidth = 1.8; g.beginPath(); g.moveTo(geo.rule - 1, a); g.bezierCurveTo(x - 7, a, x - 7, b, geo.rule - 1, b); g.stroke(); g.fillStyle = ART.gold; g.beginPath(); g.arc(x - 4.6, (a + b) / 2, 2.6, 0, 7); g.fill(); g.strokeStyle = '#6b4a10'; g.lineWidth = 0.8; g.stroke(); });
      // the rows
      for (let i = 0; i < n; i++) rowDraw(g, i, X(i), rowY(i), heir);
      // where the emblems should go, and where they are
      const rr = Math.min(geo.colW, rh) * 0.44;
      L.em.forEach((e, k) => {
        const moving = runs.some(r => r.k === k);
        if (L.alt && !G.choice) {                                                    // the last page: two requests, A and B
          L.alt.forEach((alt, ai) => {
            const c = cell(k, alt[k]), both = L.alt[0][k] === L.alt[1][k];
            if (both && ai) return;
            ring(g, c[0], c[1], rr, heir[k] === alt[k] && !moving, both ? null : ai ? ART.blue : ART.red);
            if (!both && heir[k] !== alt[k]) { g.fillStyle = K.alpha(ai ? ART.blue : ART.red, 0.75); g.font = 'italic 700 ' + Math.max(12, Math.round(rr * 1.05)) + 'px ' + SERIF; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ai ? 'B' : 'A', c[0], c[1] + 1); }
          });
          return;
        }
        if (want[k] >= 0) { const c = cell(k, want[k]); ring(g, c[0], c[1], rr, heir[k] === want[k] && !moving); }
      });
      const sz = Math.min(geo.colW - 3, rh * 0.78, 26);
      L.em.forEach((e, k) => {
        const r = runs.find(x => x.k === k);
        if (r) return;
        if (heir[k] < 0) { const c = cell(k, -1); embDraw(g, e.k, c[0], c[1] + 30, sz * 0.8, { ghost: ART.faint }); return; }
        const c = cell(k, heir[k]);
        embDraw(g, e.k, c[0], c[1], sz);
      });
      // preview while dragging: where the emblems would go
      if (dragging && dragging.prev) L.em.forEach((e, k) => { const x = dragging.prev[k]; if (x !== heir[k] && x >= 0) { const c = cell(k, x); embDraw(g, e.k, c[0], c[1], sz, { ghost: ART.blue }); } });
      // the running emblems, with a trail of gold along the vines
      runs.forEach(r => {
        const pts = runPoints(r, sd), t = K.clamp(r.t / r.dur, 0, 1);
        if (r.t <= 0) { const c = cell(r.k, r.a); embDraw(g, L.em[r.k].k, c[0], c[1], sz); return; }
        const at = along(pts, ease(t));
        g.strokeStyle = 'rgba(243,215,127,.85)'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath();
        const tail = along(pts, Math.max(0, ease(t) - 0.22));
        g.moveTo(tail[0], tail[1]); g.lineTo(at[0], at[1]); g.stroke();
        embDraw(g, L.em[r.k].k, at[0], at[1] - Math.sin(t * Math.PI) * 4, sz * 1.08);
      });
      sparks.forEach(s => { g.globalAlpha = K.clamp(s.t * 1.8, 0, 1); g.fillStyle = s.c; g.beginPath(); g.moveTo(s.x, s.y - 3); g.lineTo(s.x + 1, s.y); g.lineTo(s.x, s.y + 3); g.lineTo(s.x - 1, s.y); g.closePath(); g.fill(); g.fillRect(s.x - 3, s.y - 0.5, 6, 1); }); g.globalAlpha = 1;
      if (dragging && dragging.label) {                                               // above the finger: what the drag would do
        const y = Math.max(16, rowY(dragging.i) - rh * 0.9 - 12), x = K.clamp(dragging.x, 60, geo.cols - 60);
        g.font = '700 13px ' + SERIF; const tw = g.measureText(dragging.label).width + 22;
        g.fillStyle = dragging.okk ? 'rgba(59,42,27,.92)' : 'rgba(167,50,31,.92)'; K.rr(g, x - tw / 2, y - 14, tw, 28, 14); g.fill();
        g.fillStyle = '#f6ecd2'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(dragging.label, x, y + 1);
      }
      void col; void kids;
    }
    function runPoints(r, sd) {
      const pts = [cell(r.k, r.a)];
      r.path.forEach(i => { if (i >= 0) pts.push([depthX(sd[i]), rowY(i)]); });
      pts.push(cell(r.k, r.b));
      return pts;
    }
    function along(pts, t) {
      let total = 0; const seg = [];
      for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); total += l; }
      let want = t * total;
      for (let i = 0; i < seg.length; i++) { if (want <= seg[i] || i === seg.length - 1) { const k = seg[i] ? Math.min(1, want / seg[i]) : 1; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k]; } want -= seg[i]; }
      return pts[pts.length - 1];
    }
    // a vine: down from the parent, then a curl into the child, with leaves on the way; part (0 … 1): how far it has grown
    function vine(g, px, py, cx, cy, part, i) {
      const ex = cx, ey = cy, mx = px, turn = Math.min(10, (ex - mx) * 0.6);
      const pts = []; const N = 18;
      for (let s = 0; s <= N; s++) {
        const t = s / N;
        // down the stem, then the bend
        const yDown = ey - turn, total = (yDown - py) + turn * 1.6 + (ex - mx - turn);
        const at = t * total;
        if (at <= yDown - py) pts.push([mx + Math.sin((py + at) * 0.25 + i) * 0.6, py + at]);
        else if (at <= yDown - py + turn * 1.6) { const a = (at - (yDown - py)) / (turn * 1.6) * Math.PI / 2; pts.push([mx + turn - Math.cos(a) * turn, yDown + Math.sin(a) * turn]); }
        else pts.push([Math.min(ex, mx + turn + (at - (yDown - py) - turn * 1.6)), ey]);
      }
      const upto = Math.max(1, Math.round(N * part));
      g.strokeStyle = ART.vine; g.lineWidth = 1.5; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let s = 1; s <= upto; s++) g.lineTo(pts[s][0], pts[s][1]); g.stroke();
      g.fillStyle = ART.leaf;
      for (let s = 3; s < upto; s += 5) { const p = pts[s], q = pts[s + 1] || p, ang = Math.atan2(q[1] - p[1], q[0] - p[0]) + (s % 2 ? 0.9 : -0.9); g.beginPath(); g.ellipse(p[0] + Math.cos(ang) * 2.6, p[1] + Math.sin(ang) * 2.6, 2.6, 1.1, ang, 0, 7); g.fill(); }
      if (part >= 1) { g.fillStyle = ART.vine; g.beginPath(); g.arc(ex, ey, 1.4, 0, 7); g.fill(); }
    }
    function ring(g, x, y, r, ok, color) {
      if (ok) {
        const gr = g.createRadialGradient(x, y, r * 0.2, x, y, r * 1.25); gr.addColorStop(0, 'rgba(243,215,127,.85)'); gr.addColorStop(1, 'rgba(243,215,127,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 1.25, 0, 7); g.fill();
        g.strokeStyle = ART.gold; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
      } else { g.strokeStyle = color || ART.red; g.lineWidth = 1.4; g.setLineDash([2.6, 2.4]); g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.setLineDash([]); }
    }
    function rowDraw(g, i, x, y, heir) {
      const L = G.L, r = L.rows[i], { pr, fs } = geo, king = i === L.king;
      if (r.z) {                                                                       // a seal of red wax in the margin
        const sx = geo.rule - 12, sy = y;
        g.fillStyle = ART.wax; g.beginPath(); for (let a = 0; a < 12; a++) { const rr = 7 + (a % 2) * 1.4; g.lineTo(sx + Math.cos(a / 12 * Math.PI * 2) * rr, sy + Math.sin(a / 12 * Math.PI * 2) * rr); } g.closePath(); g.fill();
        g.fillStyle = '#c84a3c'; g.beginPath(); g.arc(sx - 1.5, sy - 1.5, 4.3, 0, 7); g.fill();
        g.strokeStyle = '#5e130f'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(sx - 3, sy + 2.5); g.lineTo(sx, sy - 3); g.lineTo(sx + 3, sy + 2.5); g.moveTo(sx - 1.8, sy + 0.4); g.lineTo(sx + 1.8, sy + 0.4); g.stroke();
      }
      const fc = face(r, G.L.realm || 0, pr, king, geo.k);
      g.drawImage(fc, x - pr - 1 / geo.k, y - pr - 1 / geo.k, pr * 2 + 2 / geo.k, pr * 2 + 2 / geo.k);
      // the name: an initial in vermilion or lapis by generation, the rest in ink
      const tx = x + pr + 6, dead = r.x, depth = G.d[i];
      const fsz = i === 0 ? fs * 0.9 : fs;
      g.textAlign = 'left'; g.textBaseline = 'middle';
      g.font = '700 ' + Math.round(fsz * 1.28) + 'px ' + SERIF;
      const init = r.n[0], rest = r.n.slice(1);
      g.fillStyle = dead ? 'rgba(167,50,31,.55)' : depth % 2 ? ART.red : ART.blue;
      g.fillText(init, tx, y + 1);
      const iw = g.measureText(init).width;
      g.font = (i === 0 ? 'italic 600 ' : '500 ') + Math.round(fsz) + 'px ' + SERIF;
      g.fillStyle = dead ? 'rgba(59,42,27,.5)' : ART.ink;
      const maxW = geo.cols - tx - iw - 22;
      let txt = rest, fz = Math.round(fsz);
      while (fz > 11 && g.measureText(txt).width > maxW) { fz--; g.font = (i === 0 ? 'italic 600 ' : '500 ') + fz + 'px ' + SERIF; }
      while (txt.length > 2 && g.measureText(txt).width > maxW) txt = txt.slice(0, -2) + '…';
      g.fillText(txt, tx + iw + 0.5, y + 1.5);
      let ex = tx + iw + g.measureText(txt).width + 5;
      const tag = (s, color, italic) => { g.font = (italic ? 'italic ' : '') + '600 ' + Math.max(12, Math.round(fs * 0.72)) + 'px ' + SERIF; g.fillStyle = color; g.fillText(s, ex, y + 1.5); ex += g.measureText(s).width + 4; };
      if (dead) { g.font = '700 ' + Math.round(fs * 1.05) + 'px ' + SERIF; g.fillStyle = ART.red; g.fillText('†', ex, y + 1); ex += g.measureText('†').width + 4; }
      if (r.a) tag('abd.', ART.red, true);
      if (r.b) tag('base', ART.red, true);
      if (r.o) tag('adopt.', ART.blue, true);
      if (r.t) tag('twin', ART.blue, true);
    }

    // ---- the strip of laws and the top
    function lawsStrip() {
      const L = G.L, box = F.q('[data-v="laws"]');
      box.classList.toggle('ik-many', L.em.length >= 4);
      box.innerHTML = L.em.map((e, k) => `<button class="ik-law" role="listitem" data-k="${k}" aria-label="${Game.KINDS[e.k].name}: ${K.esc(Game.LAWS[e.law].t)}">${embSvg(e.k)}<span><b>${Game.KINDS[e.k].name}</b><i>${K.esc(Game.LAWS[e.law].s)}</i></span></button>`).join('');
      box.onclick = ev => { const b = ev.target.closest('[data-k]'); if (b) lawSheet(); };
    }
    function lawSheet() {
      const L = G.L, marks = [];
      const has = f => L.rows.some(r => r[f]);
      if (has('x')) marks.push(['†', 'dead: every law passes over them, but their line goes on']);
      if (has('a')) marks.push(['abd.', 'abdicated: may not take the crown']);
      if (has('b')) marks.push(['base', 'base-born: may not take the crown']);
      if (has('o')) marks.push(['adopt.', 'adopted: of the house, not the blood, so the curse passes over them']);
      if (has('t')) marks.push(['twin', 'a twin: the crown passes over twins']);
      if (has('z')) marks.push(['seal', 'a wax seal: the row can’t move, not even along with another']);
      if ((L.tie || []).length) marks.push(['cord', 'married: when one moves, so does the other']);
      F.sheet({ title: 'The laws of ' + realmName(L), html: '<div class="ik-lawlist">' + L.em.map(e => `<div class="ik-lawrow">${embSvg(e.k)}<p><b>${Game.KINDS[e.k].name}</b> ${K.esc(Game.LAWS[e.law].t)}.</p></div>`).join('') +
        (marks.length ? '<div class="ik-marks">' + marks.map(m => `<p><b>${K.esc(m[0])}</b> ${K.esc(m[1])}</p>`).join('') + '</div>' : '') + '</div>', buttons: [{ label: 'Back to the roll', go: true }] });
    }
    const realmName = L => (L.realm != null ? Game.REALMS[L.realm].name : 'the roll');
    function hud() {
      if (!G) return;
      const L = G.L, st = B && B.story.levels[L.id];
      F.q('[data-v="realm"]').textContent = G.kind === 'daily' ? 'Today’s page · ' + new Date(G.day + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : G.kind === 'endless' ? 'Endless roll · page ' + G.endN : realmName(L) + ' · ' + L.no;
      F.q('[data-v="title"]').textContent = G.kind === 'level' && st ? st.t : realmName(L);
      const tot = inkOf(G), left = inkLeft();
      F.q('[data-v="ink"]').innerHTML = Array.from({ length: tot }, (x, i) => `<svg class="${i < left ? 'on' : ''}" viewBox="0 0 12 16" aria-hidden="true"><path d="M6 1.2C6 1.2 1.6 7 1.6 10.2a4.4 4.4 0 0 0 8.8 0C10.4 7 6 1.2 6 1.2z"/></svg>`).join('') + `<span>${left}</span>`;
      F.q('[data-v="ink"]').setAttribute('aria-label', 'Ink: ' + left + ' of ' + tot + ' edits left');
      F.q('[data-act="undo"]').disabled = !G.past.length || G.over;
      const can = dir => sel > 0 && !G.over && !!Game.edit(L, G.d, sel, dir) && left > 0;
      F.q('[data-act="out"]').disabled = !(sel > 0) || G.over; F.q('[data-act="in"]').disabled = !(sel > 0) || G.over;
      F.q('[data-act="out"]').classList.toggle('ik-no', sel > 0 && !can(-1)); F.q('[data-act="in"]').classList.toggle('ik-no', sel > 0 && !can(1));
      F.q('[data-act="hint"]').disabled = G.over;
      F.root.classList.toggle('ik-left', !!P.left);
      F.root.classList.toggle('ik-big', !!P.big);
      C.el.setAttribute('aria-label', L.rows.map((r, i) => (i + 1) + '. ' + '  '.repeat(G.d[i]) + r.n).join(', ') + '. ' + who());
    }
    function select(i) {
      sel = i;
      if (G && i >= 0) { const r = G.L.rows[i]; F.say((i + 1) + ': ' + r.n); const c = B && G.kind === 'level' && B.story.levels[G.id]; if (c && c.coach2 && !G.past.length && i > 0) F.coach(c.coach2, G.id + 'b'); }
      hud(); draw();
    }

    // ---- touch and mouse: a tap picks a row; a drag sideways moves it in snapping steps, with a preview
    F.off(K.drag(C.el, {
      down(p) {
        if (!G || G.over) return false;
        if (note.open) { hideNote(); return false; }
        const i = rowAt(p.y); if (i < 0) return false;
        p.i = i; return true;
      },
      move(p) {
        if (!p.moved || p.i < 1) return;
        if (!dragging) { if (Math.abs(p.dx) < 8 || Math.abs(p.dx) < Math.abs(p.dy)) return; dragging = { i: p.i }; sel = p.i; F.coach.done(); hud(); LOOP.start(); }
        const want = Math.round(p.dx / geo.stepW), dir = want > 0 ? 1 : -1;
        let d = G.d, last = G.last, s = 0;
        const left = inkLeft();
        for (; s < Math.min(Math.abs(want), left); s++) { const nd = Game.edit(G.L, d, p.i, dir); if (!nd) break; d = nd; last = p.i; }
        dragging.steps = s * dir; dragging.d = d; dragging.x = p.x;
        const b = new Uint8Array(G.d.length), j = Game.partner(G.L, p.i);
        [p.i, j].forEach(r => { if (r < 1) return; const bl = Game.block(G.d, r); for (let k = bl[0]; k < bl[1]; k++) b[k] = 1; });
        dragging.blocks = b;
        const stretch = p.dx / geo.stepW - dragging.steps;
        dragging.shift = dragging.steps + K.clamp(stretch, -0.35, 0.35);
        dragging.prev = P.diff < 2 && s ? Game.heirs(G.L, d, last) : null;
        dragging.okk = s > 0 || want === 0;
        dragging.label = want === 0 ? '' : s ? (dir > 0 ? 'In ' : 'Out ') + (s > 1 ? '× ' + s : '') + (s > left ? '' : '') : (left <= 0 ? 'Out of ink' : 'Can’t');
        if (s && s !== dragging.lastS) { F.play('tick', { up: s * 2 }); dragging.lastS = s; }
      },
      up(p) {
        const dr = dragging; dragging = null;
        if (!dr) { if (p.i != null) { if (p.i === 0) { F.flash('The founder stays where the roll begins', 1300, 0.12); select(-1); } else select(p.i); } return; }
        const n = Math.abs(dr.steps || 0), dir = dr.steps > 0 ? 1 : -1;
        if (!n) { F.play('bad'); shake(dr.i); draw(); return; }
        quill();
        for (let k = 0; k < n; k++) tryEdit(dr.i, dir, 'quiet');
      },
      cancel() { dragging = null; draw(); }
    }));
    // hover the buttons on a desktop: the preview of that edit
    ['in', 'out'].forEach(a => {
      const b = F.q('[data-act="' + a + '"]'), dir = a === 'in' ? 1 : -1;
      F.on(b, 'pointerenter', e => { if (e.pointerType !== 'mouse' || !G || sel < 1 || P.diff === 2) return; const nd = Game.edit(G.L, G.d, sel, dir); if (!nd) return; dragging = { i: sel, prev: Game.heirs(G.L, nd, sel), shift: 0, ghost: true }; draw(); });
      F.on(b, 'pointerleave', () => { if (dragging && dragging.ghost) { dragging = null; draw(); } });
    });

    // ---- sounds of the scriptorium: a quill, a bell, a low drone if wanted
    function quill() {
      if (!F.soundOn) return;
      const a = K.audio(); if (!a) return;
      try {
        const t = a.currentTime + 0.005, len = 0.16, buf = a.createBuffer(1, Math.floor(a.sampleRate * len), a.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) { const x = i / d.length; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - x, 1.6) * (0.6 + 0.4 * Math.sin(x * 90)); }
        const src = a.createBufferSource(), f = a.createBiquadFilter(), gn = a.createGain();
        src.buffer = buf; f.type = 'bandpass'; f.frequency.setValueAtTime(3200, t); f.frequency.linearRampToValueAtTime(4800, t + len); f.Q.value = 1.4;
        gn.gain.setValueAtTime(0.09, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + len);
        src.connect(f); f.connect(gn); gn.connect(a.destination); src.start(t); src.stop(t + len + 0.02);
      } catch (e) {}
    }
    let drone = null;
    function amb(on) {
      const want = on && P.amb && F.soundOn && F.open && !F.min;
      if (!want) { if (drone) { const dd = drone; drone = null; try { dd.g.gain.setTargetAtTime(0.0001, dd.a.currentTime, 0.3); setTimeout(() => { try { dd.o.forEach(o => o.stop()); } catch (e) {} }, 1200); } catch (e) {} } return; }
      if (drone) return;
      const a = K.audio(); if (!a) return;
      try {
        const g = a.createGain(); g.gain.value = 0.0001; g.connect(a.destination);
        const lfo = a.createOscillator(), lg = a.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 0.012; lfo.connect(lg); lg.connect(g.gain);
        const o = [110, 164.8, 220.4].map((f, i) => { const x = a.createOscillator(), xg = a.createGain(); x.type = i === 2 ? 'triangle' : 'sine'; x.frequency.value = f; xg.gain.value = [0.5, 0.32, 0.12][i]; x.connect(xg); xg.connect(g); x.start(); return x; });
        lfo.start(); o.push(lfo);
        g.gain.setTargetAtTime(0.022, a.currentTime, 1.2);
        drone = { a, g, o };
      } catch (e) { drone = null; }
    }

    // ---- the story: a request before the page, an entry in the chronicle after it
    function showStory(L) {
      const S = B.story, st = S.levels[L.id], pages = [];
      if (!st) return;
      const R = S.realms[L.realm];
      if (L.no === 1 && R && R.intro) pages.push({ who: R.name || realmName(L), text: R.intro, chapter: true });
      if (L.alt) pages.push({ who: st.who, text: st.ask, alt: true }); else pages.push({ who: st.who, text: st.ask });
      showNote(pages.map(p => Object.assign(p, { text: fill(p.text, L) })), () => { P.read[L.id] = 1; P.set('read', P.read); });
    }
    function showNote(pages, then) {
      let at = 0;
      note.open = true; note.then = then; F.root.classList.add('ik-noting');
      const put = () => {
        const p = pages[at];
        noteEl.innerHTML = `<div class="ik-card${p.chapter ? ' ik-chapter' : ''}"><div class="ik-who">${K.esc(p.who || '')}</div><p>${dropCap(p.text)}</p><div class="ik-go">${at < pages.length - 1 ? 'Read on ›' : p.alt ? 'Two requests: the dotted rings marked A and B' : 'To the roll ›'}</div></div>`;
        noteEl.hidden = false;
      };
      noteEl.onclick = () => { if (at < pages.length - 1) { at++; put(); F.play('card'); } else hideNote(); };
      put();
    }
    function hideNote(quiet) {
      if (!note.open) { noteEl.hidden = true; return; }
      note.open = false; noteEl.hidden = true; F.root.classList.remove('ik-noting');
      const t = note.then; note.then = null; if (t && !quiet) t();
      coachNow();
    }
    const dropCap = t => { const s = K.esc(t); return '<span class="ik-cap">' + s.charAt(0) + '</span>' + s.slice(1); };
    // the entry this game earns: its own words for a light or heavy hand
    function entryOf(L, how) {
      const st = B.story.levels[L.id]; if (!st) return '';
      let t = st.done;
      if (L.alt) t = (how || '').indexOf('B') >= 0 ? st.doneB : st.doneA;
      if ((how || '').indexOf('k') >= 0 && st.kept) t += ' ' + st.kept;
      else if ((how || '').indexOf('m') >= 0 && st.moved) t += ' ' + st.moved;
      return fill(t, L);
    }
    function marginOf(L, how) {
      const M = B.story.margin; if (!M || L.realm == null || L.ix < 6) return '';
      const list = (how || '').indexOf('f') >= 0 ? M.neat : M.messy, h = K.hash(L.id);
      return list[h % list.length];
    }

    // ---- the end of a page
    function win() {
      G.over = true; P.set('game', null);
      wonPending = true; LOOP.start();
      if (K.still()) { wonPending = false; F.later(result, 300); }
    }
    function touchedKing() {
      const L = G.L; if (L.king < 1) return false;
      let d = L.d.slice();
      for (const m of G.past) { d = Game.edit(L, d, m[0], m[1]); if (d[L.king] !== L.d[L.king]) return true; }
      return false;
    }
    function result() {
      if (!G || !G.over || F.busy) return;
      const L = G.L, edits = G.past.length, fewest = edits <= L.min && !G.hint, kept = !touchedKing();
      const bits = 1 | (fewest ? 2 : 0) | (kept ? 4 : 0);
      F.play('win'); F.buzz(20);
      const kingName = L.king > 0 ? L.rows[L.king].n : 'the king';
      const rows = [['Edits', edits + ' of ' + inkOf(G), false], ['Fewest', L.min + '', false]];
      const starLines = `<ul class="ik-stars"><li class="on">${K.icon('check')}Every emblem to its heir</li><li class="${fewest ? 'on' : ''}">${K.icon(fewest ? 'check' : 'x')}In ${L.min} ${L.min === 1 ? 'edit' : 'edits'}${G.hint ? ' without a hint' : ''}</li><li class="${kept ? 'on' : ''}">${K.icon(kept ? 'check' : 'x')}${K.esc(kingName)} untouched</li></ul>`;
      if (G.kind === 'daily') {
        const best = D.state.d[G.day], better = !best || edits < best;
        if (better) { D.state.d[G.day] = edits; D.save(); }
        K.daily(ID, D.state.d[G.day] + ' edits', { day: G.day });
        F.result({ title: 'Today’s page is written', stars: Game.starsOf(bits), html: starLines, rows: [['Edits', edits, better && !!best], ['Streak', K.plural(K.streak(D.state.d, today).cur, 'day')]], party: true,
          buttons: [{ label: 'Share', icon: 'share', run: () => { K.share({ text: 'Indent Kingdom ' + G.day + ': ' + edits + ' edits ' + '★'.repeat(Game.starsOf(bits)) + '☆'.repeat(3 - Game.starsOf(bits)) }); return false; } }, { label: 'To the roll', go: true, run: () => startLevel(currentLevelId()) }] });
        return;
      }
      if (G.kind === 'endless') {
        const n = G.endN; if (n > D.state.e) { D.state.e = n; D.save(); }
        F.result({ title: 'Page ' + n + ' of the endless roll', stars: Game.starsOf(bits), html: starLines, rows: [['Edits', edits], ['Longest run', D.state.e]], party: bits === 7,
          buttons: [{ label: 'Back', run: () => startLevel(currentLevelId()) }, { label: 'Next page', go: true, icon: 'next', run: () => { startEndless(n + 1); } }] });
        return;
      }
      const was = D.state.s[L.id] || 0, how = (kept ? 'k' : 'm') + (fewest ? 'f' : '') + (L.alt ? (G.choice === 2 ? 'B' : 'A') : '');
      D.state.s[L.id] = was | bits;
      D.state.b[L.id] = Math.min(D.state.b[L.id] || 99, edits);
      if (!D.state.c[L.id] || L.alt) D.state.c[L.id] = how;
      if (L.alt) D.state.end = G.choice === 2 ? 'keep' : 'write';
      if (L.ix + 2 > D.state.at) D.state.at = Math.min(order().length, L.ix + 2);
      D.save();
      const entry = entryOf(L, how), margin = marginOf(L, how), last = L.ix === order().length - 1;
      const html = starLines + `<div class="ik-entry"><p>${dropCap(entry)}</p>${margin ? `<p class="ik-margin">${K.esc(margin)}</p>` : ''}</div>`;
      const next = order()[L.ix + 1];
      F.result({ title: (B.story.levels[L.id] || {}).t || 'Written', stars: Game.starsOf(bits | was), html, party: bits === 7 || last, cls: 'ik-res',
        buttons: [{ label: 'Again', icon: 'restart', run: () => { startLevel(L.id); P.read[L.id] = 1; return false; } }].concat(last ? [{ label: 'The ending', go: true, icon: 'book', run: () => { ending(); return false; } }] : next ? [{ label: next.realm !== L.realm ? Game.REALMS[next.realm].name : 'Next page', go: true, icon: 'next', run: () => { startLevel(next.id); return false; } }] : []) });
    }
    function ending() {
      const S = B.story, E = S.endings, end = D.state.end === 'keep' ? E.keep : E.write;
      const light = order().filter(L => (D.state.s[L.id] || 0) & 4).length >= order().length * 0.6;
      F.unsheet();
      showNote([{ who: end.title, text: end.text, chapter: true }, { who: 'The last line', text: light ? E.light : E.heavy, chapter: true }], () => {});
    }

    // ---- daily and endless
    function startDaily() {
      const c = P.daily;
      if (c && c.day === today && c.p) { setUp({ kind: 'daily', L: Game.unpack(c.p, { realm: c.r, id: 'daily' }), id: 'daily', day: today }); save(); return; }
      generating('Ruling today’s page…');
      busySearch = slices(Game.dailyGen(today), L => { generated(); if (!L) { F.flash('No page today', 1500); return; } P.set('daily', { day: today, p: Game.pack(L), r: L.realm }); setUp({ kind: 'daily', L, id: 'daily', day: today }); save(); });
    }
    function startEndless(n) {
      const c = P.endless; n = n || (c && c.n) || 1;
      if (c && c.n === n && c.p) { setUp({ kind: 'endless', L: Game.unpack(c.p, { realm: c.r, id: 'endless' }), id: 'endless', endN: n }); save(); return; }
      generating('Ruling page ' + n + '…');
      const open2 = Math.max(1, Math.min(8, Math.ceil(D.state.at / 14)));
      busySearch = slices(Game.rollGen('endless:' + n + ':' + K.hash(String(D.state.at)), K.rng('er' + n).int(open2), Math.min(5, 1 + Math.floor(n / 4))), L => { generated(); if (!L) { F.flash('The roll is blotted', 1500); return; } P.set('endless', { n, p: Game.pack(L), r: L.realm }); setUp({ kind: 'endless', L, id: 'endless', endN: n }); save(); });
    }
    function generating(text) { F.unsheet(); stopSearch(); noteEl.innerHTML = `<div class="ik-card ik-wait"><p>${K.esc(text)}</p></div>`; noteEl.hidden = false; }
    function generated() { if (!note.open) noteEl.hidden = true; }

    // ---- the sheets: settings, realms, chronicle
    function settings() {
      const box = K.el('div', { class: 'ik-set' });
      const row = (label, node) => { const r = K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, label), node]); box.append(r); };
      box.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => { F.setSound(v); amb(v); } }));
      box.append(K.toggle({ label: 'Scriptorium hum', value: !!P.amb, onChange: v => { P.set('amb', v ? 1 : 0); if (v && !F.soundOn) F.setSound(true); amb(v); } }));
      row('Difficulty', K.seg({ options: [[0, 'Relaxed'], [1, 'Normal'], [2, 'Hard']], value: P.diff, onChange: v => { P.set('diff', +v); hud(); draw(); } }));
      box.append(K.el('p', { class: 'ck-p ik-small' }, 'Relaxed: a drop more ink. Hard: no preview of the heirs while you drag.'));
      row('Emblems run', K.seg({ options: [[0, 'Slow'], [1, 'Normal'], [2, 'Quick']], value: P.speed, onChange: v => P.set('speed', +v) }));
      box.append(K.toggle({ label: 'Larger text', value: !!P.big, onChange: v => { P.set('big', v ? 1 : 0); faceCache.clear(); hud(); layout(); } }));
      box.append(K.toggle({ label: 'Buttons for the left hand', value: !!P.left, onChange: v => { P.set('left', v ? 1 : 0); hud(); } }));
      box.append(K.el('button', { class: 'ck-b no full', type: 'button', onclick: () => {
        F.confirm({ title: 'Start over?', text: 'Every page, star and chronicle entry is wiped.', ok: 'Start over', no: true }).then(yes => {
          if (!yes) return;
          D.state = Game.clean({}); D.save(); P.set('read', {}); P.set('game', null); P.set('endless', null);
          F.unsheet(); startLevel(order()[0].id);
        });
      } }, 'Start over'));
      F.sheet({ title: 'Settings', node: box, buttons: [{ label: 'Done', go: true }] });
    }
    function realms() {
      const S = B.story, at = D.state.at;
      let html = '<div class="ik-realms">';
      Game.REALMS.forEach((R, ri) => {
        const ls = order().filter(L => L.realm === ri); if (!ls.length) return;
        const open3 = ls[0].ix < at, stars = ls.reduce((a, L) => a + Game.starsOf(D.state.s[L.id] || 0), 0);
        html += `<section class="ik-realmbox${open3 ? '' : ' locked'}"><h3><span>${K.esc(R.name)}</span><small>${open3 ? stars + ' / ' + ls.length * 3 + ' ★' : K.icon('lock')}</small></h3>`;
        if (open3) html += '<div class="ck-cells">' + ls.map(L => { const st = D.state.s[L.id], locked = L.ix >= at; return `<button class="ck-cell${st ? ' done' : ''}" data-id="${L.id}"${G && L.id === G.id ? ' aria-current="true"' : ''}${locked ? ' disabled' : ''} aria-label="${K.esc((S.levels[L.id] || {}).t || L.id)}">${L.no}${st ? K.stars(Game.starsOf(st)) : locked ? K.icon('lock') : ''}</button>`; }).join('') + '</div>';
        html += '</section>';
      });
      html += '</div>';
      const s = F.sheet({ title: 'Realms', html, full: true });
      s.body.addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) startLevel(b.dataset.id); });
      const here = s.q('[aria-current]'); if (here) here.scrollIntoView({ block: 'center' });
    }
    function chronicle(ri) {
      const S = B.story, at = D.state.at, cur = G && G.L.realm != null ? G.L.realm : 0;
      ri = ri == null ? cur : ri;
      const openR = Game.REALMS.map((R, i) => order().some(L => L.realm === i && L.ix < at));
      const box = K.el('div', { class: 'ik-chron' });
      const tabs = K.seg({ options: Game.REALMS.map((R, i) => [i, R.name]).filter(o => openR[o[0]]), value: ri, onChange: v => { fillC(+v); } });
      tabs.classList.add('tabs', 'ik-tabs');
      const list = K.el('div', { class: 'ik-pages' });
      box.append(tabs, list);
      function fillC(r) {
        const R = S.realms[r], ls = order().filter(L => L.realm === r);
        let h = R && R.intro ? `<article class="ik-page ik-chapter"><h4>${K.esc(R.name)}</h4><p>${dropCap(R.intro)}</p></article>` : '';
        ls.forEach(L => {
          const how = D.state.c[L.id], st = S.levels[L.id];
          if (!st || L.ix >= at) return;
          h += `<article class="ik-page"><h4>${L.no}. ${K.esc(st.t)}</h4><p class="ik-ask"><b>${K.esc(st.who)}:</b> ${K.esc(fill(st.ask, L))}</p>` + (how ? `<p>${dropCap(entryOf(L, how))}</p>` + (marginOf(L, how) ? `<p class="ik-margin">${K.esc(marginOf(L, how))}</p>` : '') : '<p class="ik-dim">Not yet written.</p>') + '</article>';
        });
        if (r === 7 && D.state.end) { const E = S.endings[D.state.end === 'keep' ? 'keep' : 'write']; h += `<article class="ik-page ik-chapter"><h4>${K.esc(E.title)}</h4><p>${dropCap(E.text)}</p></article>`; }
        list.innerHTML = h || '<p class="ck-empty">Nothing written yet.</p>';
        list.scrollTop = 0;
      }
      fillC(openR[ri] ? ri : 0);
      F.sheet({ title: 'The Chronicle', node: box, full: true });
    }

    F.peek = () => ({ G, sel, geo, busy: !!(anim || runs.length || busySearch), note: note.open, row: i => { const r = C.el.getBoundingClientRect(); return [r.left + depthX(G.d[i]) + geo.pr * 2 + 20, r.top + rowY(i)]; }, heirs: G ? now() : null, goal: G ? goal() : null, B });

    // ---- open where it was left
    books().then(b => {
      B = b;
      if (!F.open) return;
      const was = P.game;
      if (was && was.kind === 'daily' && was.day === today && P.daily && P.daily.day === today) { setUp({ kind: 'daily', L: Game.unpack(P.daily.p, { realm: P.daily.r, id: 'daily' }), id: 'daily', day: today }, was); return; }
      if (was && was.kind === 'endless' && P.endless && P.endless.n === was.endN) { setUp({ kind: 'endless', L: Game.unpack(P.endless.p, { realm: P.endless.r, id: 'endless' }), id: 'endless', endN: was.endN }, was); return; }
      if (was && was.kind === 'level' && B.byId[was.id] && B.byId[was.id].ix < D.state.at) { startLevel(was.id, was); return; }
      startLevel(currentLevelId());
    }).catch(e => { console.error(e); F.flash('The roll could not be read', 2000); });
  }

  Cade.registerWidget({
    name: 'Indent Kingdom',
    description: 'Indent and outdent the rows of a royal family tree until the crown, the debt and the curse fall to the right heirs',
    icon: '🤴',
    tags: 'game,puzzle,outline,family tree,logic,story,daily,indent,inheritance,royal,manuscript,chronicle,levels',
    open
  });
})();
