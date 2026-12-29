/* Secret Exchange — draw gift partners around households, rules and earlier years; every person
 * unwraps their own name (a link, the phone passed around, or a folded slip) and the organizer
 * never sees who has whom.
 * The rules, the draw, the repair and the sealing need no page: node txt/widgets/secretexchange/secretexchange.test.js
 *
 * Secrecy: each giver's result is sealed (AES-GCM, 128 bits) with a key of its own. The sealed
 * boxes are kept with the group; the keys only in a store of their own that the screen never
 * shows, and in the links (#sx=1.key.iv.box), so that a link alone opens its box. Nothing goes to
 * a server. Each person also gets an inbox key in their link: a question to one's gift partner is
 * sealed with the partner's inbox key and can go through the group chat unread (#sx=q.…, #sx=a.…).
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // Chance. The draw takes it from the system (so that no two draws can be foreseen); tests give a seed.
  // =========================================================================
  function fair() {
    const buf = new Uint32Array(64); let i = 64;
    const r = () => { if (i >= 63) { crypto.getRandomValues(buf); i = 0; } const a = buf[i++] >>> 5, b = buf[i++] >>> 6; return (a * 67108864 + b) / 9007199254740992; };
    r.int = n => Math.floor(r() * n);
    r.shuffle = list => { for (let j = list.length - 1; j > 0; j--) { const x = r.int(j + 1), t = list[j]; list[j] = list[x]; list[x] = t; } return list; };
    r.pick = list => list[r.int(list.length)];
    return r;
  }
  const chance = seed => (seed == null ? fair() : K.rng(seed));
  const range = n => Array.from({ length: n }, (x, i) => i);

  // =========================================================================
  // The rules of a group, as a table: R.why[g * n + r] = 0 when g may give to r, else the reason.
  // =========================================================================
  const SELF = 1, HOUSE = 2, RULE = 3, PAST = 4;
  const PATTERNS = ['winter', 'birthday', 'office', 'eggs', 'plain'];
  // Earlier pairs are kept as salted hashes: they can be checked, not read off a screen.
  const pairHash = (line, a, b) => K.hash(line + ':' + a + '>' + b).toString(36) + K.hash(b + '<' + a + '/' + line).toString(36);
  function pastSet(g, years) {
    const out = new Set();
    if (!(years > 0)) return out;
    g.past.forEach(p => { if (p.y >= g.year - years && p.y < g.year + 1) p.h.forEach(h => out.add(h)); });
    return out;
  }
  // o: what to try instead of the group's own settings (for the fixes): { years, back, circle, k, split: house, unhouse: id, drop: index of a rule, oneway: index }
  function build(g, o) {
    o = o || {};
    const people = g.people, n = people.length, ids = people.map(p => p.id), at = new Map(ids.map((id, i) => [id, i]));
    const opt = Object.assign({}, g.opt, o.opt), past = pastSet(g, opt.years), why = new Uint8Array(n * n);
    const house = people.map(p => (p.house && p.house !== o.split && p.id !== o.unhouse ? p.house : ''));
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
      why[a * n + b] = a === b ? SELF : house[a] && house[a] === house[b] ? HOUSE : past.has(pairHash(g.line, ids[a], ids[b])) ? PAST : 0;
    }
    g.excl.forEach((x, i) => {
      if (i === o.drop) return;
      const a = at.get(x.a), b = at.get(x.b);
      if (a == null || b == null || a === b) return;
      if (!why[a * n + b]) why[a * n + b] = RULE;
      if (x.both && i !== o.oneway && !why[b * n + a]) why[b * n + a] = RULE;
    });
    const k = K.clamp(opt.k | 0 || 1, 1, 5);
    return { n, ids, names: people.map(p => p.name), why, k, back: !!opt.back, circle: k === 1 && !!opt.circle, ok: (a, b) => !why[a * n + b] };
  }

  // =========================================================================
  // Is it a good draw? edges: [[giver, receiver], …] (places in R)
  // =========================================================================
  function valid(R, edges) {
    const n = R.n, out = new Array(n).fill(0), inn = new Array(n).fill(0), seen = new Set();
    for (const [a, b] of edges) {
      if (!(a >= 0 && a < n && b >= 0 && b < n) || !R.ok(a, b) || seen.has(a * n + b)) return false;
      seen.add(a * n + b); out[a]++; inn[b]++;
    }
    if (out.some(x => x !== R.k) || inn.some(x => x !== R.k)) return false;
    if (!R.back) for (const [a, b] of edges) if (seen.has(b * n + a)) return false;
    if (R.circle) { const to = new Array(n); edges.forEach(([a, b]) => { to[a] = b; }); let x = 0, len = 0; do { x = to[x]; len++; } while (x !== 0 && len <= n); if (len !== n) return false; }
    return true;
  }

  // ---- exact counting for small groups (k = 1): f[mask] = ways to give the givers from popcount(mask) on, receivers in mask taken
  const SMALL = 15;
  function countAll(R) {
    const n = R.n, full = (1 << n) - 1, f = new Float64Array(1 << n), pc = new Uint8Array(1 << n);
    for (let m = 1; m <= full; m++) pc[m] = pc[m >> 1] + (m & 1);
    f[full] = 1;
    for (let m = full - 1; m >= 0; m--) { const i = pc[m]; let s = 0; for (let r = 0; r < n; r++) if (!(m & (1 << r)) && !R.why[i * n + r]) s += f[m | (1 << r)]; f[m] = s; }
    return f;
  }
  function sampleCounted(R, f, rnd) {
    const n = R.n, to = new Array(n); let m = 0;
    for (let i = 0; i < n; i++) {
      let x = rnd() * f[m], pick = -1;
      for (let r = 0; r < n; r++) if (!(m & (1 << r)) && !R.why[i * n + r] && f[m | (1 << r)] > 0) { pick = r; x -= f[m | (1 << r)]; if (x < 0) break; }
      to[i] = pick; m |= 1 << pick;
    }
    return to;
  }
  // one big circle, exact: c[mask * n + v] = paths from 0 through mask ending at v
  function circleCount(R) {
    const n = R.n, full = (1 << n) - 1, c = new Float64Array((1 << n) * n);
    c[1 * n + 0] = 1;
    for (let m = 1; m <= full; m += 2) for (let v = 0; v < n; v++) { const x = c[m * n + v]; if (!x) continue; for (let w = 1; w < n; w++) if (!(m & (1 << w)) && !R.why[v * n + w]) c[(m | (1 << w)) * n + w] += x; }
    let total = 0; for (let v = 1; v < n; v++) if (!R.why[v * n]) total += c[full * n + v];
    return { c, total };
  }
  function circleSample(R, C, rnd) {
    const n = R.n, full = (1 << n) - 1, to = new Array(n);
    let m = full, x = rnd() * C.total, v = -1;
    for (let u = 1; u < n; u++) if (!R.why[u * n] && C.c[full * n + u] > 0) { v = u; x -= C.c[full * n + u]; if (x < 0) break; }
    to[v] = 0;
    while (v !== 0) {
      const pm = m & ~(1 << v); let y = rnd() * C.c[m * n + v], u = -1;
      for (let p = 0; p < n; p++) if ((pm & (1 << p)) && !R.why[p * n + v] && C.c[pm * n + p] > 0) { u = p; y -= C.c[pm * n + p]; if (y < 0) break; }
      to[u] = v; m = pm; v = u;
    }
    return to;
  }
  const twoWay = to => to.some((b, a) => to[b] === a);
  // every draw of a tiny group, with the rules for back-and-forth (n ≤ 8): exact count, a fair pick
  function everyDraw(R, rnd) {
    const n = R.n, to = new Array(n).fill(-1); let count = 0, pick = null, used = 0;
    (function go(i) {
      if (i === n) { count++; if (rnd() * count < 1) pick = to.slice(); return; }
      for (let r = 0; r < n; r++) {
        if (used & (1 << r) || R.why[i * n + r] || (!R.back && r < i && to[r] === i)) continue;
        to[i] = r; used |= 1 << r; go(i + 1); used &= ~(1 << r); to[i] = -1;
      }
    })(0);
    return { count, pick };
  }

  // ---- larger groups: a matching (randomized augmenting paths, with k gifts each), then many swaps for spread
  function bmatch(R, rnd) {
    const n = R.n, k = R.k, has = new Uint8Array(n * n), load = new Array(n).fill(0), givers = range(n).map(() => []);
    const order = range(n).map(a => rnd.shuffle(range(n).filter(b => R.ok(a, b))));
    const add = (a, b) => { has[a * n + b] = 1; load[b]++; givers[b].push(a); }, del = (a, b) => { has[a * n + b] = 0; load[b]--; const l = givers[b]; l.splice(l.indexOf(a), 1); };
    function give(x, seen) {
      for (const r of order[x]) {
        if (has[x * n + r] || seen[r]) continue;
        seen[r] = 1;
        if (load[r] < k) { add(x, r); return true; }
        for (const y of givers[r].slice()) { if (y === x) continue; del(y, r); if (give(y, seen)) { add(x, r); return true; } add(y, r); }
      }
      return false;
    }
    for (const x of rnd.shuffle(range(n))) for (let s = 0; s < k; s++) if (!give(x, new Uint8Array(n))) return null;
    const edges = []; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (has[a * n + b]) edges.push([a, b]);
    return edges;
  }
  // swaps that keep every rule: (a→x, b→y) becomes (a→y, b→x). With back-and-forth forbidden it first
  // works the number of such pairs down to none, then keeps it there.
  function spread(R, edges, rnd, steps) {
    const n = R.n, has = new Uint8Array(n * n), m = edges.length;
    edges.forEach(([a, b]) => { has[a * n + b] = 1; });
    const mutual = (a, b) => (has[b * n + a] ? 1 : 0);
    let bad = 0; if (!R.back) edges.forEach(([a, b]) => { bad += mutual(a, b); });
    bad /= 2;
    if (steps == null) steps = Math.ceil(30 * m * Math.log(m + 2)) + 200;
    const most = Math.max(steps * 4, 60 * m + 400);
    for (let s = 0; s < steps || (bad > 0 && s < most); s++) {
      const i = rnd.int(m), j = rnd.int(m), [a, x] = edges[i], [b, y] = edges[j];
      if (a === b || x === y || !R.ok(a, y) || !R.ok(b, x) || has[a * n + y] || has[b * n + x]) continue;
      let d = 0;
      if (!R.back) { d -= mutual(a, x) + mutual(b, y); has[a * n + x] = has[b * n + y] = 0; has[a * n + y] = has[b * n + x] = 1; d += mutual(a, y) + mutual(b, x); has[a * n + x] = has[b * n + y] = 1; has[a * n + y] = has[b * n + x] = 0; }
      if (d > 0 && rnd() > 0.02) continue;
      has[a * n + x] = has[b * n + y] = 0; has[a * n + y] = has[b * n + x] = 1; edges[i] = [a, y]; edges[j] = [b, x]; bad += d;
    }
    return bad === 0 ? edges : null;
  }
  // a circle in a large group: depth first, the place with the fewest ways on first (ties by chance), a limit on the work
  function circleSearch(R, rnd, budget) {
    const n = R.n, path = [0], used = new Uint8Array(n); used[0] = 1; let work = 0;
    const next = v => range(n).filter(w => !used[w] && R.ok(v, w));
    function go(v) {
      if (path.length === n) return R.ok(v, 0);
      if (++work > budget) return false;
      const opts = rnd.shuffle(next(v)).map(w => [w, next(w).length + (R.ok(w, 0) ? 0 : 0.5)]).sort((p, q) => p[1] - q[1]);
      for (const [w] of opts) { used[w] = 1; path.push(w); if (go(w)) return true; path.pop(); used[w] = 0; if (work > budget) return false; }
      return false;
    }
    if (!go(0)) return null;
    const to = new Array(n); path.forEach((v, i) => { to[v] = path[(i + 1) % n]; });
    return to;
  }
  // exact search for k = 1 with back-and-forth forbidden (a limit on the work; null = none, false = gave up)
  function searchNoBack(R, rnd, budget) {
    const n = R.n, to = new Array(n).fill(-1), used = new Uint8Array(n); let work = 0, out = null;
    const order = range(n).map(a => rnd.shuffle(range(n).filter(b => R.ok(a, b))));
    (function go(i) {
      if (out || work > budget) return;
      if (i === n) { out = to.slice(); return; }
      work++;
      for (const r of order[i]) { if (used[r] || (r < i && to[r] === i)) continue; to[i] = r; used[r] = 1; go(i + 1); if (out) return; used[r] = 0; to[i] = -1; }
    })(0);
    return out || (work > budget ? false : null);
  }
  const edgesOf = to => to.map((b, a) => [a, b]);

  // The draw: { ok, edges, ways (how many draws were possible, when known), fair (each of them equally likely) }
  // or { ok: false, sure: true when no draw can keep these rules, false when none was found }.
  function solve(R, rnd, quick) {
    rnd = rnd || fair();
    const n = R.n, k = R.k;
    if (n < k + 1 || (!R.back && n < 2 * k + 1)) return { ok: false, sure: true };
    if (k === 1 && n <= SMALL) {
      if (R.circle) { const C = circleCount(R); if (!C.total) return { ok: false, sure: true }; return { ok: true, edges: edgesOf(circleSample(R, C, rnd)), ways: C.total, fair: true }; }
      const f = countAll(R);
      if (!f[0]) return { ok: false, sure: true };
      if (R.back) return { ok: true, edges: edgesOf(sampleCounted(R, f, rnd)), ways: f[0], fair: true };
      if (n <= 8) { const e = everyDraw(R, rnd); return e.count ? { ok: true, edges: edgesOf(e.pick), ways: e.count, fair: true } : { ok: false, sure: true }; }
      for (let t = 0; t < 4000; t++) { const to = sampleCounted(R, f, rnd); if (!twoWay(to)) return { ok: true, edges: edgesOf(to), fair: true }; }
      const s = searchNoBack(R, rnd, 3e5);
      return s ? { ok: true, edges: edgesOf(s) } : { ok: false, sure: s === null };
    }
    if (R.circle) {
      if (!bmatch(R, rnd)) return { ok: false, sure: true };
      for (let t = 0; t < 6; t++) { const to = circleSearch(R, rnd, 4000 + 400 * n); if (to) return { ok: true, edges: edgesOf(to) }; }
      return { ok: false, sure: false };
    }
    for (let t = 0; t < 5; t++) {
      const e = bmatch(R, rnd);
      if (!e) return { ok: false, sure: true };
      const s = spread(R, e, rnd, quick ? 0 : null);
      if (s) return { ok: true, edges: s };
    }
    if (k === 1) { const s = searchNoBack(R, rnd, 2e5); if (s) return { ok: true, edges: edgesOf(s) }; return { ok: false, sure: s === null }; }
    return { ok: false, sure: false };
  }
  // Only whether there is one (for the fixes): the same, without the spread
  function possible(R) { return solve(R, K.rng('can:' + R.n), true).ok; }

  // =========================================================================
  // When no draw keeps the rules: what is in the way, and the smallest changes that would do
  // =========================================================================
  const list = names => (names.length < 3 ? names.join(' and ') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1]);
  function diagnose(g) {
    const R = build(g), n = R.n, k = R.k, name = i => R.names[i] || '?';
    const out = { why: '', fixes: [] };
    if (n < 2) { out.why = n ? 'One person can’t draw a name. Add the others.' : 'Add the people first.'; return out; }
    if (n < k + 1) out.why = 'With ' + n + ' people, nobody can give ' + k + ' gifts.';
    const opts = range(n).map(a => range(n).filter(b => R.ok(a, b))), into = range(n).map(b => range(n).filter(a => R.ok(a, b)));
    const cause = (a, side) => { const w = new Set(); range(n).forEach(b => { if (b === a) return; const c = side ? R.why[b * n + a] : R.why[a * n + b]; if (c === HOUSE) w.add('their household'); else if (c === RULE) w.add('the rules'); else if (c === PAST) w.add('earlier years'); }); return [...w]; };
    if (!out.why) {
      const a = opts.findIndex(o => o.length < k), b = into.findIndex(o => o.length < k);
      if (a >= 0) out.why = (opts[a].length ? name(a) + ' can only give to ' + list(opts[a].map(name)) : 'Nobody is left for ' + name(a) + ' to give to') + ' — because of ' + list(cause(a, 0)) + '.';
      else if (b >= 0) out.why = (into[b].length ? 'Only ' + list(into[b].map(name)) + ' can give to ' + name(b) : 'Nobody can give to ' + name(b)) + ' — because of ' + list(cause(b, 1)) + '.';
    }
    if (!out.why) {                                       // a household that is too large
      const sizes = {}; g.people.forEach(p => { if (p.house) sizes[p.house] = (sizes[p.house] || 0) + 1; });
      const big = Object.keys(sizes).sort((x, y) => sizes[y] - sizes[x])[0];
      if (big && sizes[big] > n - sizes[big]) out.why = cap(houseName(g, big)) + ' are ' + sizes[big] + ' of ' + n + ': there aren’t enough others to draw.';
    }
    if (!out.why && k === 1) {                            // a set of givers with too few receivers between them (Hall)
      const S = hall(R);
      if (S) out.why = list(S.giv.map(name)) + ' can only give to ' + list(S.rec.map(name)) + ' between them.';
    }
    if (!out.why && R.circle) out.why = 'No single circle fits these rules.';
    if (!out.why && !R.back) out.why = n < 3 ? 'With two people, they give to each other.' : 'Every draw has two people giving to each other.';
    if (!out.why) out.why = 'No draw keeps all of these rules.';
    // the fixes, the smallest first; each one tried for real
    const tries = [], years = g.opt.years;
    if (years > 0 && g.past.length) { if (years > 1) tries.push({ c: 1, label: 'Only avoid last year', o: { opt: { years: 1 } }, set: x => { x.opt.years = 1; } }); tries.push({ c: 2, label: 'Let earlier matches count again', o: { opt: { years: 0 } }, set: x => { x.opt.years = 0; } }); }
    if (!R.back) tries.push({ c: 2, label: 'Allow two people to give to each other', o: { opt: { back: 1 } }, set: x => { x.opt.back = 1; } });
    if (R.circle) tries.push({ c: 2, label: 'Don’t make one big circle', o: { opt: { circle: 0 } }, set: x => { x.opt.circle = 0; } });
    if (k > 1) tries.push({ c: 3, label: (k - 1 === 1 ? 'One gift' : (k - 1) + ' gifts') + ' each', o: { opt: { k: k - 1 } }, set: x => { x.opt.k = k - 1; } });
    g.excl.forEach((x, i) => {
      const a = g.people.find(p => p.id === x.a), b = g.people.find(p => p.id === x.b); if (!a || !b) return;
      if (x.both) tries.push({ c: 3, label: 'Let ' + b.name + ' give to ' + a.name, o: { oneway: i }, set: y => { y.excl[i].both = 0; } });
      tries.push({ c: 4, label: 'Drop the rule ' + a.name + (x.both ? ' ↔ ' : ' → ') + b.name, o: { drop: i }, set: y => { y.excl.splice(i, 1); } });
    });
    const houses = [...new Set(g.people.map(p => p.house).filter(Boolean))];
    houses.forEach(h => {
      tries.push({ c: 6, label: 'Let ' + houseName(g, h) + ' draw each other', o: { split: h }, set: y => { y.people.forEach(p => { if (p.house === h) p.house = ''; }); } });
      g.people.filter(p => p.house === h).slice(0, 1).forEach(p => tries.push({ c: 5, label: 'Let ' + p.name + ' draw within ' + houseName(g, h), o: { unhouse: p.id }, set: y => { const q = y.people.find(z => z.id === p.id); if (q) q.house = ''; } }));
    });
    tries.sort((x, y) => x.c - y.c);
    for (const t of tries) { if (out.fixes.length >= 3 || (out.fixes.length && t.c > out.fixes[0].c + 2)) break; if (possible(build(g, t.o))) out.fixes.push({ label: t.label, c: t.c, set: t.set }); }
    return out;
  }
  function hall(R) {                                    // a giver no matching reaches, and what it can reach by alternating paths
    const n = R.n, mate = new Array(n).fill(-1), who = new Array(n).fill(-1);
    const aug = (a, seen) => { for (let b = 0; b < n; b++) { if (!R.ok(a, b) || seen[b]) continue; seen[b] = 1; if (who[b] < 0 || aug(who[b], seen)) { mate[a] = b; who[b] = a; return true; } } return false; };
    for (let a = 0; a < n; a++) aug(a, new Uint8Array(n));
    const free = mate.indexOf(-1); if (free < 0) return null;
    const giv = new Set([free]), rec = new Set(), todo = [free];
    while (todo.length) { const a = todo.pop(); for (let b = 0; b < n; b++) if (R.ok(a, b) && !rec.has(b)) { rec.add(b); if (who[b] >= 0 && !giv.has(who[b])) { giv.add(who[b]); todo.push(who[b]); } } }
    return { giv: [...giv], rec: [...rec] };
  }
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const houseName = (g, h) => (g.houses[h] || ('the ' + (g.people.find(p => p.house === h) || { name: '?' }).name.split(/\s+/)[0] + ' house'));

  // =========================================================================
  // After the draw: somebody left, joined, or a rule changed. The fewest givers get something new:
  // a shortest augmenting path changes the fewest (an alternating path is what any other draw must contain).
  // old: { giverId: [receiverId, …] } → { ok, to: { giverId: [ids] }, changed: [giver ids] }
  // =========================================================================
  function repair(R, old, rnd) {
    rnd = rnd || fair();
    const n = R.n, k = R.k, at = new Map(R.ids.map((id, i) => [id, i]));
    const base = [];
    Object.keys(old).forEach(gid => { const a = at.get(gid); if (a == null) return; let c = 0; (old[gid] || []).forEach(rid => { const b = at.get(rid); if (b == null || !R.ok(a, b) || c >= k || base.some(e => e[0] === a && e[1] === b)) return; base.push([a, b]); c++; }); });
    if (!R.back) for (let i = base.length - 1; i >= 0; i--) { const [a, b] = base[i]; if (base.some(e => e[0] === b && e[1] === a)) base.splice(i, 1); }
    const was = new Map(); Object.keys(old).forEach(id => was.set(id, (old[id] || []).slice().sort().join()));
    const result = edges => { const to = {}; R.ids.forEach(id => { to[id] = []; }); edges.forEach(([a, b]) => to[R.ids[a]].push(R.ids[b])); const changed = R.ids.filter(id => to[id].slice().sort().join() !== was.get(id)); return { ok: true, to, changed }; };
    if (valid(R, base)) return result(base);
    let best = null;
    for (let t = 0; t < 40 && !(best && best.changed.length <= 1); t++) {
      const e = augmentAll(R, base.map(x => x.slice()), rnd);
      if (e && valid(R, e)) { const r = result(e); if (!best || r.changed.length < best.changed.length) best = r; }
    }
    if (best) return best;
    const s = solve(R, rnd);
    return s.ok ? Object.assign(result(s.edges), { fresh: true }) : { ok: false };
  }
  function augmentAll(R, edges, rnd) {
    const n = R.n, k = R.k, has = new Uint8Array(n * n), out = new Array(n).fill(0), inn = new Array(n).fill(0), givers = range(n).map(() => []);
    edges.forEach(([a, b]) => { has[a * n + b] = 1; out[a]++; inn[b]++; givers[b].push(a); });
    const need = []; range(n).forEach(a => { for (let s = out[a]; s < k; s++) need.push(a); });
    rnd.shuffle(need);
    for (const start of need) {
      const prev = new Map([[start, null]]), seenR = new Uint8Array(n), q = [start]; let end = null;
      while (q.length && !end) {
        const x = q.shift();
        for (const r of rnd.shuffle(range(n))) {
          if (!R.ok(x, r) || has[x * n + r] || seenR[r]) continue;
          seenR[r] = 1;
          if (inn[r] < k) { end = [x, r]; break; }
          for (const y of givers[r]) if (y !== x && !prev.has(y)) { prev.set(y, [x, r]); q.push(y); }
        }
      }
      if (!end) return null;
      let [x, r] = end;
      has[x * n + r] = 1; givers[r].push(x); inn[r]++;
      while (prev.get(x)) { const [px, pr] = prev.get(x); has[x * n + pr] = 0; givers[pr].splice(givers[pr].indexOf(x), 1); has[px * n + pr] = 1; givers[pr].push(px); x = px; }
      out[start]++;
    }
    const e = []; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (has[a * n + b]) e.push([a, b]);
    return e;
  }

  // =========================================================================
  // Sealing. Base64url, AES-GCM through WebCrypto (in node too).
  // =========================================================================
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 3) { const a = u8[i], b = u8[i + 1], c = u8[i + 2], x = (a << 16) | ((b || 0) << 8) | (c || 0); s += ABC[x >> 18] + ABC[(x >> 12) & 63] + (b == null ? '' : ABC[(x >> 6) & 63]) + (c == null ? '' : ABC[x & 63]); } return s; }
  function unb64(s) {
    s = String(s || ''); if (!/^[A-Za-z0-9_-]*$/.test(s) || s.length % 4 === 1) return null;
    const out = new Uint8Array(Math.floor(s.length * 3 / 4)); let o = 0;
    for (let i = 0; i < s.length; i += 4) { const v = [0, 1, 2, 3].map(j => (i + j < s.length ? ABC.indexOf(s[i + j]) : 0)), x = (v[0] << 18) | (v[1] << 12) | (v[2] << 6) | v[3]; out[o++] = x >> 16; if (i + 2 < s.length) out[o++] = (x >> 8) & 255; if (i + 3 < s.length) out[o++] = x & 255; }
    return out.slice(0, o);
  }
  const bytes = n => crypto.getRandomValues(new Uint8Array(n));
  const newKey = () => b64(bytes(16));
  const subtle = () => crypto.subtle;
  async function seal(obj, key) {
    const raw = unb64(key), iv = bytes(12), ck = await subtle().importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
    const c = await subtle().encrypt({ name: 'AES-GCM', iv }, ck, new TextEncoder().encode(JSON.stringify(obj)));
    return { i: b64(iv), c: b64(new Uint8Array(c)) };
  }
  async function unseal(key, i, c) {
    try {
      const raw = unb64(key), iv = unb64(i), data = unb64(c);
      if (!raw || raw.length !== 16 || !iv || iv.length !== 12 || !data || data.length < 17) return null;
      const ck = await subtle().importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
      return JSON.parse(new TextDecoder().decode(await subtle().decrypt({ name: 'AES-GCM', iv }, ck, data)));
    } catch (e) { return null; }
  }
  // what comes after #sx= (or a whole address, or the text around it) → { kind: '1' | 'q' | 'a', a, b, c }
  function readLink(text) {
    const m = /(?:^|[#&?\s])sx=([1qa])\.([A-Za-z0-9_-]{6,30})\.([A-Za-z0-9_-]{16})\.([A-Za-z0-9_-]{20,6000})/.exec(String(text || '')) || /^([1qa])\.([A-Za-z0-9_-]{6,30})\.([A-Za-z0-9_-]{16})\.([A-Za-z0-9_-]{20,6000})$/.exec(String(text || '').trim());
    return m ? { kind: m[1], a: m[2], b: m[3], c: m[4] } : null;
  }
  const linkCode = (kind, a, box) => kind + '.' + a + '.' + box.i + '.' + box.c;

  // ---- what a giver's link holds (short keys keep the link and its QR code small)
  const str = (v, max) => String(v == null ? '' : v).replace(/\u0000/g, '').slice(0, max);
  function payload(g, did, ver, pid, toIds, inbox) {
    const p = g.people.find(x => x.id === pid) || { name: '?' }, me = inbox[pid] || {};
    const o = { v: 1, g: g.name, y: g.year, d: did, i: pid, r: ver, n: p.name, t: toIds.map(id => { const q = g.people.find(x => x.id === id) || { name: '?' }, b = inbox[id] || {}; return Object.assign({ n: q.name, x: b.t, k: b.k }, q.wish ? { w: q.wish } : {}); }), p: g.pat, me: [me.t, me.k] };
    if (g.budget) o.b = g.budget; if (g.date) o.dt = g.date; if (g.place) o.pl = g.place; if (g.note) o.m = g.note; if (p.msg) o.pm = p.msg;
    return o;
  }
  // a payload from a link, made sound
  function cleanPay(x) {
    if (!x || typeof x !== 'object' || !Array.isArray(x.t) || !x.t.length) return null;
    const tag = v => (/^[A-Za-z0-9_-]{6,30}$/.test(v) ? v : ''), key = v => (/^[A-Za-z0-9_-]{22}$/.test(v) ? v : '');
    return {
      v: 1, g: str(x.g, 80) || 'Gift exchange', y: +x.y | 0, d: str(x.d, 40), i: str(x.i, 40), r: Math.max(1, +x.r | 0), n: str(x.n, 60),
      t: x.t.slice(0, 5).map(t => ({ n: str(t && t.n, 60) || '?', w: str(t && t.w, 600), x: tag(t && t.x), k: key(t && t.k) })),
      p: PATTERNS.includes(x.p) ? x.p : 'plain', me: Array.isArray(x.me) ? [tag(x.me[0]), key(x.me[1])] : ['', ''],
      b: str(x.b, 40), dt: /^\d{4}-\d\d-\d\d$/.test(x.dt) ? x.dt : '', pl: str(x.pl, 80), m: str(x.m, 600), pm: str(x.pm, 300)
    };
  }

  // =========================================================================
  // What is kept
  // =========================================================================
  const id40 = v => str(v, 40).replace(/[^A-Za-z0-9_-]/g, '');
  function cleanDraw(d) {
    if (!d || typeof d !== 'object' || !d.id) return null;
    const boxes = {};
    Object.keys(d.boxes || {}).forEach(pid => { const b = d.boxes[pid]; if (!b || !/^[A-Za-z0-9_-]{16}$/.test(b.i) || !/^[A-Za-z0-9_-]{20,}$/.test(b.c)) return; boxes[id40(pid)] = { v: Math.max(1, +b.v | 0), i: b.i, c: String(b.c).slice(0, 8000), s: +b.s || 0, o: +b.o || 0 }; });
    return { id: id40(d.id), at: +d.at || 0, k: K.clamp(+d.k | 0 || 1, 1, 5), sig: str(d.sig, 40), rs: str(d.rs, 40), boxes, peek: Math.max(0, +d.peek | 0), fix: (Array.isArray(d.fix) ? d.fix : []).map(id40).filter(Boolean).slice(0, 200) };
  }
  function cleanGroup(x) {
    const people = [], seen = new Set();
    (Array.isArray(x.people) ? x.people : []).forEach(p => { if (!p || !p.id || seen.has(id40(p.id)) || people.length >= 200) return; const name = str(p.name, 60).trim(); if (!name) return; seen.add(id40(p.id)); people.push({ id: id40(p.id), name, house: id40(p.house), wish: str(p.wish, 600), msg: str(p.msg, 300) }); });
    const houses = {}; Object.keys(x.houses || {}).forEach(h => { const v = str(x.houses[h], 40).trim(); if (v && people.some(p => p.house === id40(h))) houses[id40(h)] = v; });
    const excl = []; (Array.isArray(x.excl) ? x.excl : []).forEach(e => { if (e && seen.has(e.a) && seen.has(e.b) && e.a !== e.b && !excl.some(y => y.a === e.a && y.b === e.b)) excl.push({ a: e.a, b: e.b, both: e.both ? 1 : 0 }); });
    const o = x.opt || {}, year = K.clamp(+x.year | 0 || new Date().getFullYear(), 1990, 2200);
    const past = (Array.isArray(x.past) ? x.past : []).filter(p => p && Array.isArray(p.h)).map(p => ({ y: K.clamp(+p.y | 0 || year - 1, 1990, 2200), h: p.h.filter(h => /^[a-z0-9]{2,20}$/.test(h)).slice(0, 2000), m: p.m ? 1 : 0 })).filter(p => p.h.length).slice(0, 12);
    return {
      id: id40(x.id), u: +x.u || 0, o: +x.o || 0, line: id40(x.line) || id40(x.id), name: str(x.name, 60).trim() || 'Gift exchange', year,
      pat: PATTERNS.includes(x.pat) ? x.pat : 'winter', budget: str(x.budget, 40), date: /^\d{4}-\d\d-\d\d$/.test(x.date) ? x.date : '', place: str(x.place, 80), note: str(x.note, 600),
      people, houses, excl, opt: { back: o.back == null || o.back ? 1 : 0, circle: o.circle ? 1 : 0, k: K.clamp(+o.k | 0 || 1, 1, 3), years: K.clamp(o.years == null ? 1 : +o.years | 0, 0, 3) },
      past, draw: cleanDraw(x.draw), arch: x.arch ? 1 : 0
    };
  }
  function clean(raw) { return { groups: (Array.isArray(raw.groups) ? raw.groups : []).filter(g => g && g.id).map(cleanGroup).slice(0, 60), gone: Object.assign({}, raw.gone && typeof raw.gone === 'object' ? raw.gone : {}) }; }
  function merge(a, b) { const m = K.mergeRows(a.groups, b.groups, a.gone, b.gone); return { groups: m.rows, gone: m.gone }; }
  // the keys (the links), never shown: { d: { drawId: { at, p: { personId: { v, k, t: inbox tag, ik: inbox key } } } } }
  function cleanKeys(raw) {
    const d = {}, src = raw && raw.d && typeof raw.d === 'object' ? raw.d : {};
    Object.keys(src).forEach(id => { const x = src[id]; if (!x || typeof x.p !== 'object') return; const p = {}; Object.keys(x.p || {}).forEach(pid => { const y = x.p[pid]; if (y && /^[A-Za-z0-9_-]{22}$/.test(y.k)) p[id40(pid)] = { v: Math.max(1, +y.v | 0), k: y.k, t: /^[A-Za-z0-9_-]{6,30}$/.test(y.t) ? y.t : '', ik: /^[A-Za-z0-9_-]{22}$/.test(y.ik) ? y.ik : '' }; }); d[id40(id)] = { at: +x.at || 0, p }; });
    return { d };
  }
  function mergeKeys(a, b) {
    const d = {};
    [a.d, b.d].forEach(src => Object.keys(src).forEach(id => { const x = src[id], y = d[id] || (d[id] = { at: x.at, p: {} }); y.at = Math.max(y.at, x.at); Object.keys(x.p).forEach(pid => { const was = y.p[pid], now = x.p[pid]; if (!was || now.v > was.v || (now.v === was.v && now.k > was.k)) y.p[pid] = now; }); }));
    return { d };
  }
  // what this person was given (links opened on this device or account) and the questions they asked
  function cleanMine(raw) {
    const got = (Array.isArray(raw.got) ? raw.got : []).map(x => { const p = cleanPay(x && x.p); return p && x.id ? { id: str(x.id, 90), u: +x.u || 0, o: +x.o || 0, at: +x.at || 0, p, seen: x.seen ? 1 : 0 } : null; }).filter(Boolean).slice(0, 60);
    const asks = (Array.isArray(raw.asks) ? raw.asks : []).map(x => (x && /^[A-Za-z0-9_-]{6,30}$/.test(x.id) && /^[A-Za-z0-9_-]{22}$/.test(x.k) ? { id: x.id, u: +x.u || 0, o: +x.o || 0, k: x.k, q: str(x.q, 300), to: str(x.to, 60), g: str(x.g, 80), at: +x.at || 0, a: str(x.a, 300) } : null)).filter(Boolean).slice(0, 100);
    return { got, asks, gone: Object.assign({}, raw.gone && typeof raw.gone === 'object' ? raw.gone : {}) };
  }
  function mergeMine(a, b) { const g = K.mergeRows(a.got, b.got, a.gone, b.gone), q = K.mergeRows(a.asks, b.asks, a.gone, b.gone); const gone = Object.assign({}, g.gone); Object.keys(q.gone).forEach(k => { gone[k] = Math.max(gone[k] || 0, q.gone[k]); }); return { got: g.rows, asks: q.rows, gone }; }

  // what was settled when the links went out: the rules (to know whether the draw still holds), the details (what the links show)
  const rulesSig = g => K.hash(JSON.stringify([g.people.map(p => [p.id, p.house]), g.excl, g.opt, g.past.map(p => p.y + ':' + p.h.length)])).toString(36);
  const detailsSig = g => K.hash(JSON.stringify([g.name, g.year, g.pat, g.budget, g.date, g.place, g.note, g.people.map(p => [p.id, p.name, p.wish, p.msg])])).toString(36);
  // 'Family 2026' → 'Family 2027'; 'Office' → 'Office 2027'
  const nextName = (name, year) => (/\b(19|20|21)\d\d\b/.test(name) ? name.replace(/\b(19|20|21)\d\d\b/, String(year)) : name + ' ' + year).slice(0, 60);
  // names typed or pasted: one a line (or separated by commas), without bullets, numbers and doubles
  function parseNames(text, have) {
    const seen = new Set((have || []).map(s => s.toLowerCase())), out = [];
    String(text || '').split(/\r?\n|,|;|\t/).forEach(l => { const s = l.replace(/^\s*(?:[-*+•]\s+|\d+[.)]\s+)/, '').replace(/\s+/g, ' ').trim().slice(0, 60); if (s && !seen.has(s.toLowerCase())) { seen.add(s.toLowerCase()); out.push(s); } });
    return out;
  }
  // the words that go out with the note
  function invitation(g) {
    const d = g.date ? new Date(g.date + 'T12:00:00') : null, day = d ? d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) : '';
    return ['You’re in our gift exchange! Everyone gives ' + (g.opt.k > 1 ? g.opt.k + ' gifts' : 'one gift') + ' to a name drawn by chance.', g.budget ? 'Keep it around ' + g.budget + '.' : '', day ? 'We swap on ' + day + (g.place ? ' at ' + g.place : '') + '.' : g.place ? 'We swap at ' + g.place + '.' : '', 'Your link shows whose name you drew. Keep it to yourself.'].filter(Boolean).join(' ');
  }
  const QUESTIONS = ['What size do you wear?', 'Anything you have too much of already?', 'A color you’d never wear?', 'What are you into lately?', 'Sweet or savory?', 'Something you’d never buy yourself?'];

  const Model = { SELF, HOUSE, RULE, PAST, PATTERNS, QUESTIONS, chance, build, valid, solve, possible, diagnose, repair, pairHash, b64, unb64, newKey, seal, unseal, readLink, linkCode, payload, cleanPay, clean, merge, cleanKeys, mergeKeys, cleanMine, mergeMine, cleanGroup, rulesSig, detailsSig, nextName, parseNames, invitation, houseName };
  if (NODE) { module.exports = Model; return; }
  if (typeof window.Cade === 'undefined') return;
  window.__sxModel = Model;
  /*PAGE*/
})();
