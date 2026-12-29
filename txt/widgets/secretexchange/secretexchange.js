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
  // how many draws there are (k = 1, small groups): exact, or (back-and-forth forbidden, n > 8) an estimate as a negative number
  function ways(R) {
    if (R.k !== 1 || R.n > SMALL || R.circle || R.n < 2) return null;
    const f = countAll(R); if (!f[0]) return 0; if (R.back) return f[0];
    const r = K.rng('est:' + R.n), N = 1500; let ok = 0;
    for (let i = 0; i < N; i++) if (!twoWay(sampleCounted(R, f, r))) ok++;
    const est = f[0] * ok / N, mag = Math.pow(10, Math.max(0, Math.floor(Math.log10(est || 1)) - 1));
    return ok ? -Math.max(1, Math.round(est / mag) * mag) : null;
  }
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
      if (big && sizes[big] > n - sizes[big]) out.why = cap(houseName(g, big)) + ' has ' + sizes[big] + ' of the ' + n + ' people: too few others to draw.';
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
  const houseName = (g, h) => (g.houses[h] || ((g.people.find(p => p.house === h) || { name: '?' }).name.split(/\s+/)[0] + '’s household'));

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
    return { id: id40(d.id), at: +d.at || 0, k: K.clamp(+d.k | 0 || 1, 1, 5), sig: str(d.sig, 6000), rs: str(d.rs, 40), boxes, peek: Math.max(0, +d.peek | 0), fix: (Array.isArray(d.fix) ? d.fix : []).map(id40).filter(Boolean).slice(0, 200) };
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
  // what the links say: the group's details, and each person's name, wishes and line (someone joining or
  // leaving is a repair, not a change of details)
  const pSig = p => K.hash(JSON.stringify([p.name, p.wish, p.msg])).toString(36);
  const detailsSig = g => K.hash(JSON.stringify([g.name, g.year, g.pat, g.budget, g.date, g.place, g.note])).toString(36) + '.' + g.people.map(p => p.id + ':' + pSig(p)).join(',');
  function detailsSame(sig, g) {
    const parts = String(sig || '').split('.'), now = detailsSig(g).split('.');
    if (parts[0] !== now[0]) return false;
    const was = {}; (parts[1] || '').split(',').forEach(x => { const i = x.indexOf(':'); if (i > 0) was[x.slice(0, i)] = x.slice(i + 1); });
    return g.people.every(p => !(p.id in was) || was[p.id] === pSig(p));
  }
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

  const Model = { SELF, HOUSE, RULE, PAST, PATTERNS, QUESTIONS, chance, build, valid, solve, possible, ways, diagnose, repair, detailsSig, detailsSame, pairHash, b64, unb64, newKey, seal, unseal, readLink, linkCode, payload, cleanPay, clean, merge, cleanKeys, mergeKeys, cleanMine, mergeMine, cleanGroup, rulesSig, detailsSig, nextName, parseNames, invitation, houseName };
  if (NODE) { module.exports = Model; return; }
  if (typeof window.Cade === 'undefined') return;
  window.__sxModel = Model;
  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('secretexchange.css');
  const ID = 'secretexchange', PAPER = './txt/widgets/secretexchange/secretexchange-paper.js', QRC = './txt/widgets/qr/qr-core.js';
  const esc = K.esc, now = () => Date.now();
  const initials = s => (String(s).trim().split(/\s+/).map(w => w[0] || '').join('').slice(0, 2) || '?').toUpperCase();
  const fmtDay = (d, long) => (d ? new Date(d + 'T12:00:00').toLocaleDateString('en-US', long ? { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' } : { month: 'short', day: 'numeric' }) : '');
  const linkify = s => esc(s).replace(/\bhttps?:\/\/[^\s<]+[^\s<.,;:!?)]/g, u => '<a href="' + u + '" target="_blank" rel="noopener">' + u.replace(/^https?:\/\/(www\.)?/, '').slice(0, 38) + (u.length > 46 ? '…' : '') + '</a>');
  const lines = s => String(s || '').split(/\n+/).map(x => x.trim()).filter(Boolean);
  const HOLD = 'Hold to look';
  let paperP = null;
  const paper = () => paperP || (paperP = K.load(PAPER).then(() => window.__sxPaper));

  function open() {
    const F = K.panel({
      id: ID, title: '🎁 Secret Exchange', size: [470, 740], cls: 'sx', sound: true,
      head: [{ id: 'gear', icon: 'sliders', title: 'Settings', run: settings }],
      more: moreItems,
      help: `<p>Add everyone. Drag a name onto someone they live with: people in one <b>household</b> never draw each other.</p>
        <p><b>Rules</b> keep two people apart, one way or both. Earlier years are remembered and avoided.</p>
        <p><b>Draw</b>: nobody sees who has whom, you included. Each person unwraps their own name from a link, a QR code, a folded slip, or when the phone is passed around.</p>
        <p>Someone drops out or joins late: change the people, then fix the draw. Only a few get a new link.</p>
        <p>In their link, <b>Ask</b> lets a giver send an anonymous question through the group chat. Only their gift partner can open it.</p>
        <p>Next year: ⋯ › Next year’s draw keeps everything and avoids this year’s pairs.</p>`,
      helpTitle: 'How it works',
      keys, back, layout: (w, h) => { if (view === 'reveal' || view === 'pass') sizeStage(); }, close: () => { if (L) L.stop(); }
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean, merge }), () => { if (view === 'group') render(); });
    const KEYS = K.data(ID + '-links', { clean: cleanKeys, merge: mergeKeys });
    const MINE = K.data(ID + '-mine', { clean: cleanMine, merge: mergeMine });
    const P = K.prefs(ID, { group: '', page: 'people', unwrap: 'tear', big: 0 });
    let view = 'group', pick = null, plan = null, planFor = '', cache = {}, U = null, L = null, rv = null, pass = null;
    F.root.classList.toggle('sx-big', !!P.big);

    // ---- the groups
    const groups = () => D.state.groups.filter(g => !g.arch);
    const cur = () => groups().find(g => g.id === P.group) || groups()[0] || null;
    const byId = id => D.state.groups.find(g => g.id === id);
    function touch(g) { g.u = Math.max(now(), (g.u || 0) + 1); D.save(); }
    function newGroup(name, pat) {
      const y = new Date().getFullYear(), g = cleanGroup({ id: K.uid(), u: now(), o: D.state.groups.reduce((m, x) => Math.max(m, x.o), 0) + 1, name: name || 'Family ' + y, year: y, pat: pat || 'winter' });
      D.state.groups.push(g); P.set('group', g.id); D.save(); return g;
    }
    const ensure = () => cur() || newGroup();
    const person = (g, id) => g.people.find(p => p.id === id);

    // ---- the keys: never on the screen
    const keysOf = did => (KEYS.state.d[did] || { p: {} }).p;
    const base = () => location.origin + location.pathname + '?widget=' + ID + '#sx=';
    function linkFor(g, pid) { const b = g.draw && g.draw.boxes[pid], k = g.draw && keysOf(g.draw.id)[pid]; return b && k ? base() + linkCode('1', k.k, b) : ''; }
    async function openBox(g, pid) { const b = g.draw.boxes[pid], k = keysOf(g.draw.id)[pid]; return b && k ? cleanPay(await unseal(k.k, b.i, b.c)) : null; }
    // who gives to whom, read from the boxes (for repairs, next year, the history), never shown unless asked
    async function assignment(g) {
      const key = g.draw.id + ':' + Object.keys(g.draw.boxes).map(p => p + g.draw.boxes[p].v).join();
      if (cache[key]) return cache[key];
      const out = {};
      for (const pid of Object.keys(g.draw.boxes)) { const p = await openBox(g, pid); if (p && p.i === pid) out[pid] = p.t.map(t => t.id || t.x); }
      // the receivers' ids: the payload names them by inbox tag; map tags back to people
      const tagOf = {}; Object.keys(keysOf(g.draw.id)).forEach(pid => { tagOf[keysOf(g.draw.id)[pid].t] = pid; });
      Object.keys(out).forEach(pid => { out[pid] = out[pid].map(t => tagOf[t]).filter(Boolean); });
      return (cache[key] = out);
    }
    async function sealAll(g, to, keep) {
      const did = g.draw ? g.draw.id : K.uid(), keys = Object.assign({}, keysOf(did)), inbox = {};
      g.people.forEach(p => { if (!keys[p.id]) keys[p.id] = { v: 0, k: newKey(), t: K.uid().slice(0, 8), ik: newKey() }; });
      g.people.forEach(p => { inbox[p.id] = { t: keys[p.id].t, k: keys[p.id].ik }; });
      const boxes = {}, old = g.draw ? g.draw.boxes : {};
      for (const p of g.people) {
        if (keep && keep(p.id) && old[p.id]) { boxes[p.id] = old[p.id]; continue; }
        const was = keys[p.id], fresh = !old[p.id] || (to.changed && to.changed.includes(p.id));
        keys[p.id] = Object.assign({}, was, { v: was.v + 1, k: fresh ? newKey() : was.k });
        boxes[p.id] = Object.assign({ v: keys[p.id].v, s: 0, o: 0 }, await seal(payload(g, did, keys[p.id].v, p.id, to.to[p.id] || [], inbox), keys[p.id].k));
      }
      KEYS.state.d[did] = { at: (KEYS.state.d[did] || {}).at || now(), p: keys }; KEYS.save();
      return { did, boxes };
    }

    // =====================================================================
    // Pages
    // =====================================================================
    function render() {
      if (view !== 'group') return;
      const sc = F.q('.sx-body'), top = sc ? sc.scrollTop : 0, same = F.root.dataset.page === P.page;
      F.qa('.sx-page').forEach(n => n.remove());
      const g = cur(), page = K.el('div', { class: 'sx-page sx-group' });
      F.root.dataset.page = P.page;
      const many = groups().length > 1 || MINE.state.got.length;
      page.innerHTML = band(g, true) + (many ? chips(g) : '') + '<div class="ck-scroll sx-body"></div>' +
        `<div class="ck-bar sx-tabs">${[['people', 'users', 'People'], ['rules', 'filter', 'Rules'], ['draw', 'shuffle', g && g.draw ? 'Names' : 'Draw']].map(t => `<button class="ck-tool" data-tab="${t[0]}" aria-pressed="${P.page === t[0]}">${K.icon(t[1])}<span>${t[2]}</span>${t[0] === 'draw' && g && g.draw && needs(g) ? '<sup>!</sup>' : ''}</button>`).join('')}</div>`;
      F.root.prepend(page);
      const body = page.querySelector('.sx-body');
      ({ people: peoplePage, rules: rulesPage, draw: drawPage })[P.page](body, g);
      if (same) body.scrollTop = top;
      paintBands();
    }
    function band(g, tap) {
      const pat = g ? g.pat : 'winter', bits = g ? [g.date ? fmtDay(g.date) : '', g.budget, g.place].filter(Boolean) : [];
      return `<${tap ? 'button' : 'div'} class="sx-band" data-pat="${pat}"${tap ? ' data-act="details" aria-label="Details of the exchange"' : ''}><span class="sx-tag"><b class="ck-cut">${esc(g ? g.name : 'Family ' + new Date().getFullYear())}</b>${bits.length ? `<small class="ck-cut">${esc(bits.join(' · '))}</small>` : tap ? '<small>Date, budget, place</small>' : ''}</span></${tap ? 'button' : 'div'}>`;
    }
    function paintBands() { paper().then(X => { F.qa('.sx-band, .sx-swatch, .sx-lid, .sx-box').forEach(n => { const p = n.dataset.pat || n.closest('[data-pat]') && n.closest('[data-pat]').dataset.pat; if (p) n.style.backgroundImage = 'url(' + X.url(p) + ')'; }); }).catch(() => {}); }
    function chips(g) {
      return `<div class="ck-chips line sx-groups">${groups().map(x => `<button class="ck-chip${g && x.id === g.id ? ' on' : ''}" data-group="${esc(x.id)}"><i class="sx-swatch" data-pat="${x.pat}"></i>${esc(x.name)}</button>`).join('')}${MINE.state.got.length ? `<button class="ck-chip" data-act="mine">${K.icon('tag')}My names</button>` : ''}<button class="ck-chip" data-act="newgroup" aria-label="New group">${K.icon('plus')}</button></div>`;
    }
    const tagSvg = (p, hue) => `<svg class="sx-av" viewBox="0 0 44 32" aria-hidden="true"><path d="M2 16 12 3h28a2 2 0 0 1 2 2v22a2 2 0 0 1-2 2H12z" fill="${hue}" /><circle cx="10" cy="16" r="2.6" fill="var(--surface)"/><text x="27" y="20.5" text-anchor="middle">${esc(initials(p.name))}</text></svg>`;
    const hueOf = (g, p) => { if (!p.house) return 'var(--ck-12)'; const hs = [...new Set(g.people.map(x => x.house).filter(Boolean))]; return K.hues[hs.indexOf(p.house) % 11]; };

    // ---- People
    function peoplePage(body, g) {
      if (!g || !g.people.length) {
        body.innerHTML = `<div class="sx-first"><label class="ck-field"><span class="ck-k">Who’s in?</span><textarea class="ck-in sx-names" rows="7" placeholder="One name a line&#10;Mia&#10;Ben&#10;Grandpa Lou" aria-label="Names"></textarea></label><div class="ck-btns"><button class="ck-b go" data-act="addnames">${K.icon('plus')}Add</button>${peopleWidget() ? `<button class="ck-b" data-act="frompeople">${K.icon('users')}From People</button>` : ''}</div></div>`;
        return;
      }
      const hs = [...new Set(g.people.map(p => p.house).filter(Boolean))], alone = g.people.filter(p => !p.house);
      const row = p => `<div class="sx-person${pick && pick.has(p.id) ? ' on' : ''}" data-pid="${esc(p.id)}">${pick ? `<i class="sx-check">${K.icon('check')}</i>` : ''}<button class="sx-pmain" data-act="person">${tagSvg(p, hueOf(g, p))}<span class="main"><span class="ck-cut sx-pname">${esc(p.name)}</span><span class="sub ck-cut">${p.wish ? esc(lines(p.wish).join(' · ')) : 'No wishes yet'}</span></span></button>${pick ? '' : `<span class="sx-grip ck-hold" aria-hidden="true">${K.icon('grip')}</span>`}</div>`;
      body.innerHTML = `<div class="sx-sum"><span>${K.plural(g.people.length, 'person', 'people')}${hs.length ? ' · ' + K.plural(hs.length, 'household') : ''}</span><button class="ck-b sm${pick ? ' soft' : ''}" data-act="pick">${pick ? 'Done' : 'Households'}</button></div>` +
        hs.map(h => `<section class="sx-parcel" data-house="${esc(h)}"><button class="sx-ph" data-act="housename">${K.icon('home')}<span class="ck-cut">${esc(cap(houseName(g, h)))}</span></button>${g.people.filter(p => p.house === h).map(row).join('')}</section>`).join('') +
        `<section class="sx-parcel sx-alone" data-house="">${hs.length && alone.length ? `<div class="sx-ph sx-ph0"><span>On their own</span></div>` : ''}${alone.map(row).join('')}</section>` +
        (pick ? `<div class="sx-pickbar"><button class="ck-b go" data-act="together"${pick.size > 1 ? '' : ' disabled'}>${K.icon('home')}Put ${pick.size || ''} together</button><button class="ck-b" data-act="apart"${pick.size ? '' : ' disabled'}>On their own</button></div>` :
        `<div class="sx-add"><input class="ck-in" placeholder="Add a name" aria-label="Add a name" maxlength="60" enterkeyhint="done"><button class="ck-b sq go" data-act="addone" aria-label="Add">${K.icon('plus')}</button>${peopleWidget() ? `<button class="ck-b sq" data-act="frompeople" aria-label="From People" title="From People">${K.icon('users')}</button>` : ''}</div>`);
      const field = body.querySelector('.sx-add input');
      if (field) field.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addNames(field.value); } });
      if (field) field.addEventListener('paste', e => { const t = (e.clipboardData || window.clipboardData).getData('text'); if (/\n/.test(t)) { e.preventDefault(); addNames(t); } });
      if (!pick) body.querySelectorAll('.sx-grip').forEach(n => dragPerson(n, g));
      if (g.people.length >= 3 && !hs.length) F.coach(F.touch ? 'Drag ⠿ onto someone they live with' : 'Drag ⠿ onto someone they live with, or use Households', 'house');
    }
    function peopleWidget() { try { const d = Cade.syncedBlob && Cade.syncedBlob('people').get(); return d && Array.isArray(d.people) && d.people.length ? d.people : null; } catch (e) { return null; } }
    function addNames(text) {
      const g = ensure(), got = parseNames(text, g.people.map(p => p.name));
      if (!got.length) { const f = F.q('.sx-add input, .sx-names'); if (f) f.focus(); return; }
      got.forEach(name => g.people.push({ id: K.uid(), name, house: '', wish: '', msg: '' }));
      touch(g); F.play('put'); render();
      const f = F.q('.sx-add input'); if (f && !F.touch) f.focus();
      F.say(K.plural(got.length, 'person', 'people') + ' added');
    }
    function fromPeople() {
      const list = peopleWidget() || [], g = cur(), have = new Set(g ? g.people.map(p => p.name.toLowerCase()) : []), on = new Set();
      const sh = F.sheet({ title: 'From People', html: `<div class="ck-chips sx-pickchips">${list.slice(0, 300).map((p, i) => `<button class="ck-chip" data-i="${i}"${have.has(String(p.name || '').toLowerCase()) ? ' disabled' : ''}>${esc(p.name || '?')}</button>`).join('')}</div>`, buttons: [{ label: 'Cancel' }, { label: 'Add', go: true, run: () => { addNames([...on].map(i => list[i].name).join('\n')); } }] });
      sh.body.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; const i = +b.dataset.i; if (on.has(i)) on.delete(i); else on.add(i); b.classList.toggle('on', on.has(i)); sh.go.disabled = !on.size; });
      sh.go.disabled = true;
    }
    // households: drag a name (by its grip) onto another name or a household; onto "on their own" to leave
    function dragPerson(grip, g0) {
      const row = grip.closest('.sx-person'), pid = row.dataset.pid;
      let ghost = null, over = null;
      const target = p => { if (ghost) ghost.style.display = 'none'; const r = grip.getBoundingClientRect(), x = r.left + p.x, y = r.top + p.y; const el = document.elementFromPoint(x, y); if (ghost) ghost.style.display = ''; return el && (el.closest('.sx-person:not(.sx-lift)') || el.closest('.sx-parcel')); };
      return K.drag(grip, {
        down() { return true; },
        move(p) {
          if (!p.moved) return;
          if (!ghost) { ghost = row.cloneNode(true); ghost.classList.add('sx-ghost'); ghost.style.width = row.offsetWidth + 'px'; F.root.append(ghost); row.classList.add('sx-lift'); F.play('pick'); }
          const R = F.root.getBoundingClientRect(), r = grip.getBoundingClientRect();
          ghost.style.transform = `translate(${K.clamp(r.left - R.left + p.x - row.offsetWidth + 30, 4, R.width - row.offsetWidth - 4)}px, ${r.top - R.top + p.y - 58}px) rotate(-2deg)`;
          const t = target(p); if (t !== over) { if (over) over.classList.remove('sx-over'); over = t && t !== row ? t : null; if (over) over.classList.add('sx-over'); }
          const sc = F.q('.sx-body'), b = sc.getBoundingClientRect(), y = r.top + p.y; if (y < b.top + 40) sc.scrollTop -= 8; else if (y > b.bottom - 40) sc.scrollTop += 8;
        },
        up() {
          const t = over; if (ghost) ghost.remove(); ghost = null; row.classList.remove('sx-lift'); if (over) over.classList.remove('sx-over'); over = null;
          const g = byId(g0.id); if (!g || !t) return;
          const me = person(g, pid); if (!me) return;
          const was = me.house;
          if (t.classList.contains('sx-person')) { const o = person(g, t.dataset.pid); if (!o || o.id === me.id) return; if (!o.house) o.house = K.uid().slice(0, 8); me.house = o.house; }
          else me.house = t.dataset.house || '';
          if (me.house === was) return;
          tidyHouses(g); touch(g); F.play('put'); render();
          const said = me.house ? me.name + ' lives with ' + list(g.people.filter(p => p.house === me.house && p !== me).map(p => p.name).slice(0, 3)) : me.name + ' is on their own';
          F.snack(said, 'Undo', () => { const x = byId(g.id), q = x && person(x, pid); if (!q) return; q.house = was; tidyHouses(x); touch(x); render(); });
          F.coach.done();
        }
      });
    }
    function tidyHouses(g) { const n = {}; g.people.forEach(p => { if (p.house) n[p.house] = (n[p.house] || 0) + 1; }); g.people.forEach(p => { if (p.house && n[p.house] < 2) p.house = ''; }); Object.keys(g.houses).forEach(h => { if (!n[h] || n[h] < 2) delete g.houses[h]; }); }
    function editPerson(pid) {
      const g = cur(), p = g && person(g, pid); if (!p) return;
      const others = g.people.filter(x => x.id !== p.id);
      const ex = new Set(g.excl.filter(e => e.a === p.id || (e.both && e.b === p.id)).map(e => (e.a === p.id ? e.b : e.a)));
      const sh = F.sheet({ title: p.name, html: `
        <label class="ck-field"><span class="ck-k">Name</span><input class="ck-in" data-f="name" maxlength="60" value="${esc(p.name)}"></label>
        <label class="ck-field"><span class="ck-k">Wishes</span><textarea class="ck-in" data-f="wish" rows="3" maxlength="600" placeholder="Sizes, likes, a link">${esc(p.wish)}</textarea></label>
        <label class="ck-field"><span class="ck-k">A line just for them</span><input class="ck-in" data-f="msg" maxlength="300" value="${esc(p.msg)}"></label>
        ${others.length ? `<div class="ck-field"><span class="ck-k">Lives with</span><div class="ck-chips" data-set="house">${others.map(o => `<button class="ck-chip${p.house && o.house === p.house ? ' on' : ''}" data-o="${esc(o.id)}">${esc(o.name)}</button>`).join('')}</div></div>
        <div class="ck-field"><span class="ck-k">Never draws</span><div class="ck-chips" data-set="excl">${others.map(o => `<button class="ck-chip${ex.has(o.id) ? ' on' : ''}" data-o="${esc(o.id)}">${esc(o.name)}</button>`).join('')}</div></div>` : ''}`,
        buttons: [{ label: g.draw ? 'Drops out' : 'Remove', no: true, run: () => removePerson(g.id, pid) }, { label: 'Done', go: true, run: () => {
          const x = byId(g.id), q = x && person(x, pid); if (!q) return;
          const name = sh.q('[data-f="name"]').value.replace(/\s+/g, ' ').trim(); if (!name) { sh.q('[data-f="name"]').focus(); return false; }
          q.name = name.slice(0, 60); q.wish = sh.q('[data-f="wish"]').value.trim().slice(0, 600); q.msg = sh.q('[data-f="msg"]').value.trim().slice(0, 300);
          const hs = sh.qa('[data-set="house"] .on').map(b => b.dataset.o);
          if (sh.q('[data-set="house"]')) {
            const mine = q.house || K.uid().slice(0, 8);
            x.people.forEach(o => { if (o.id === q.id) return; if (hs.includes(o.id)) o.house = mine; else if (q.house && o.house === q.house) o.house = ''; });
            q.house = hs.length ? mine : '';
            const now2 = new Set(sh.qa('[data-set="excl"] .on').map(b => b.dataset.o));
            x.excl = x.excl.filter(e => !((e.a === q.id && !now2.has(e.b)) || (e.both && e.b === q.id && !now2.has(e.a))));
            now2.forEach(o => { if (!x.excl.some(e => (e.a === q.id && e.b === o) || (e.both && e.b === q.id && e.a === o))) { const rev = x.excl.find(e => e.a === o && e.b === q.id); if (rev) rev.both = 1; else x.excl.push({ a: q.id, b: o, both: 1 }); } });
          }
          tidyHouses(x); touch(x); render();
        } }] });
      sh.body.addEventListener('click', e => { const b = e.target.closest('.ck-chip[data-o]'); if (b) b.classList.toggle('on'); });
    }
    function removePerson(gid, pid) {
      const g = byId(gid), i = g ? g.people.findIndex(p => p.id === pid) : -1; if (i < 0) return;
      const p = g.people[i], excl = g.excl.slice();
      g.people.splice(i, 1); g.excl = g.excl.filter(e => e.a !== pid && e.b !== pid); tidyHouses(g); touch(g); render();
      F.snack(p.name + (g.draw ? ' drops out' : ' removed'), 'Undo', () => { const x = byId(gid); if (!x) return; x.people.splice(Math.min(i, x.people.length), 0, p); x.excl = excl; touch(x); render(); });
    }

    // ---- Rules
    function rulesPage(body, g) {
      if (!g) { P.set('page', 'people'); render(); return; }
      const nm = id => esc((person(g, id) || { name: '?' }).name);
      const pastRows = g.past.map((p, i) => `<div class="ck-row"><span class="main"><span>${p.y}</span><span class="sub">${K.plural(p.h.length, 'pair')} ${p.m ? 'typed in' : 'remembered'}</span></span><button class="ck-b sm bare" data-forget="${i}">Forget</button></div>`).join('');
      body.innerHTML = `
        <h3 class="sx-h">Never paired</h3>
        <div class="ck-list sx-rules">${g.excl.map((e, i) => `<div class="ck-row"><span class="main"><span class="ck-cut">${nm(e.a)} <b class="sx-arrow">${e.both ? '↔' : '→'}</b> ${nm(e.b)}</span><span class="sub">${e.both ? 'Neither draws the other' : nm(e.a) + ' doesn’t draw ' + nm(e.b)}</span></span><button class="ck-b sm" data-dir="${i}">${e.both ? 'Both ways' : 'One way'}</button><button class="ck-b sq bare" data-del="${i}" aria-label="Remove">${K.icon('x')}</button></div>`).join('') || '<p class="ck-p">Nobody yet.</p>'}</div>
        <button class="ck-b" data-act="addrule"${g.people.length > 1 ? '' : ' disabled'}>${K.icon('plus')}A pair to keep apart</button>
        <h3 class="sx-h">Earlier years</h3>
        <div class="ck-list">${pastRows || '<p class="ck-p">Nothing remembered yet.</p>'}</div>
        <div class="sx-line"><span>Avoid matches from the last</span><span class="sx-years"></span></div>
        <button class="ck-b" data-act="typepast"${g.people.length > 1 ? '' : ' disabled'}>${K.icon('edit')}Type in ${g.year - 1}’s pairs</button>
        <h3 class="sx-h">The draw</h3>
        <div class="sx-opts"></div>
        <h3 class="sx-h">Details</h3>
        <button class="ck-row sx-detrow" data-act="details"><span class="main"><span>${esc(g.name)}</span><span class="sub ck-cut">${esc([g.date ? fmtDay(g.date, true) : 'No date', g.budget || 'No budget', g.place].filter(Boolean).join(' · '))}</span></span>${K.icon('next')}</button>`;
      const st = K.stepper({ value: g.opt.years, min: 0, max: 3, label: 'Years to avoid', show: v => (v ? K.plural(v, 'year') : 'none'), onChange: v => { const x = byId(g.id); x.opt.years = v; touch(x); } });
      body.querySelector('.sx-years').append(st);
      const opts = body.querySelector('.sx-opts');
      opts.append(K.toggle({ label: 'Nobody gives back to their giver', value: !g.opt.back, onChange: on => { const x = byId(g.id); x.opt.back = on ? 0 : 1; touch(x); } }));
      const circle = K.toggle({ label: 'One big circle (pass gifts in order)', value: !!g.opt.circle, onChange: on => { const x = byId(g.id); x.opt.circle = on ? 1 : 0; touch(x); } });
      if (g.opt.k > 1) circle.disabled = true;
      opts.append(circle);
      const gifts = K.stepper({ value: g.opt.k, min: 1, max: 3, label: 'Gifts each', onChange: v => { const x = byId(g.id); x.opt.k = v; if (v > 1) x.opt.circle = 0; touch(x); render(); } });
      opts.append(K.el('div', { class: 'sx-line' }, [K.el('span', {}, 'Gifts each person gives'), gifts]));
      body.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        const x = byId(g.id);
        if (b.dataset.del != null) { const i = +b.dataset.del, r = x.excl[i]; x.excl.splice(i, 1); touch(x); render(); F.snack('Rule removed', 'Undo', () => { const y = byId(g.id); y.excl.splice(i, 0, r); touch(y); render(); }); }
        else if (b.dataset.dir != null) { const r = x.excl[+b.dataset.dir]; r.both = r.both ? 0 : 1; touch(x); render(); }
        else if (b.dataset.forget != null) { const i = +b.dataset.forget, r = x.past[i]; x.past.splice(i, 1); touch(x); render(); F.snack(r.y + ' forgotten', 'Undo', () => { const y = byId(g.id); y.past.splice(i, 0, r); touch(y); render(); }); }
      });
    }
    function addRule() {
      const g = cur(); if (!g) return;
      const opt = sel => g.people.map((p, i) => `<option value="${esc(p.id)}"${i === sel ? ' selected' : ''}>${esc(p.name)}</option>`).join('');
      const both = K.toggle({ label: 'Both ways', value: true });
      const node = K.el('div', { class: 'sx-form' }, [K.el('div', { class: 'ck-fields', html: `<label class="ck-field"><span class="ck-k">Who</span><select class="ck-in" data-f="a">${opt(0)}</select></label><label class="ck-field"><span class="ck-k">never draws</span><select class="ck-in" data-f="b">${opt(1)}</select></label>` }), both]);
      F.sheet({ title: 'Keep apart', node, buttons: [{ label: 'Cancel' }, { label: 'Add', go: true, run: s => {
        const a = s.q('[data-f="a"]').value, b = s.q('[data-f="b"]').value, x = byId(g.id); if (a === b) { F.flash('Pick two people'); return false; }
        const on = both.getAttribute('aria-checked') === 'true', had = x.excl.find(e => (e.a === a && e.b === b) || (e.a === b && e.b === a));
        if (had) { if (on) had.both = 1; } else x.excl.push({ a, b, both: on ? 1 : 0 });
        touch(x); render();
      } }] });
    }
    // last year's pairs, from memory (when the exchange was done on paper)
    function typePast() {
      const g = cur(); if (!g) return;
      const y = g.year - 1;
      const sh = F.sheet({ title: y + '’s pairs', full: g.people.length > 6, html: `<div class="sx-form">${g.people.map(p => `<label class="sx-line"><span class="ck-cut">${esc(p.name)} gave to</span><select class="ck-in" data-p="${esc(p.id)}"><option value="">—</option>${g.people.filter(o => o.id !== p.id).map(o => `<option value="${esc(o.id)}">${esc(o.name)}</option>`).join('')}</select></label>`).join('')}</div>`,
        buttons: [{ label: 'Cancel' }, { label: 'Remember', go: true, run: s => {
          const h = s.qa('select').filter(x => x.value).map(x => pairHash(g.line, x.dataset.p, x.value)); if (!h.length) return;
          const x = byId(g.id); x.past = x.past.filter(p => !(p.y === y && p.m)); x.past.unshift({ y, h, m: 1 }); x.past.sort((a, b) => b.y - a.y); touch(x); render(); F.flash(K.plural(h.length, 'pair') + ' remembered');
        } }] });
      return sh;
    }
    function details() {
      const g = ensure();
      const yr = K.stepper({ value: g.year, min: 2000, max: 2100, label: 'Year', show: v => String(v) });
      const node = K.el('div', { class: 'sx-form', html: `
        <label class="ck-field"><span class="ck-k">Name</span><input class="ck-in" data-f="name" maxlength="60" value="${esc(g.name)}"></label>
        <div class="ck-fields"><label class="ck-field"><span class="ck-k">Budget</span><input class="ck-in" data-f="budget" maxlength="40" placeholder="$30" value="${esc(g.budget)}"></label><label class="ck-field"><span class="ck-k">Day of the exchange</span><input class="ck-in" type="date" data-f="date" value="${esc(g.date)}"></label></div>
        <label class="ck-field"><span class="ck-k">Place</span><input class="ck-in" data-f="place" maxlength="80" placeholder="Grandma’s" value="${esc(g.place)}"></label>
        <label class="ck-field"><span class="ck-k">Note to all</span><textarea class="ck-in" data-f="note" rows="4" maxlength="600">${esc(g.note)}</textarea></label>
        <button class="ck-b sm" data-x="invite">${K.icon('edit')}Insert the invitation</button>` });
      node.append(K.el('div', { class: 'sx-line' }, [K.el('span', {}, 'Year'), yr]));
      const sh = F.sheet({ title: 'The exchange', node, buttons: [{ label: 'Cancel' }, { label: 'Save', go: true, run: s => {
        const x = byId(g.id) || g, v = f => s.q('[data-f="' + f + '"]').value.trim();
        x.name = v('name').slice(0, 60) || x.name; x.budget = v('budget').slice(0, 40); x.date = /^\d{4}-\d\d-\d\d$/.test(v('date')) ? v('date') : ''; x.place = v('place').slice(0, 80); x.note = v('note').slice(0, 600); x.year = yr.value;
        if (!byId(x.id)) D.state.groups.push(x);
        touch(x); render();
      } }] });
      sh.q('[data-x="invite"]').onclick = () => { const t = sh.q('[data-f="note"]'), tmp = Object.assign({}, g, { budget: sh.q('[data-f="budget"]').value.trim(), date: sh.q('[data-f="date"]').value, place: sh.q('[data-f="place"]').value.trim() }); t.value = (t.value.trim() ? t.value.trim() + '\n\n' : '') + invitation(tmp); t.focus(); };
    }

    // ---- Draw / Names
    const needs = g => g.draw && (g.people.some(p => !g.draw.boxes[p.id]) || Object.keys(g.draw.boxes).some(id => !person(g, id)) || g.draw.rs !== rulesSig(g) || !detailsSame(g.draw.sig, g));
    function drawPage(body, g) {
      if (!g || g.people.length < 1) { body.innerHTML = `<div class="ck-empty">${K.icon('users')}<b>Add the people first</b><button class="ck-b go" data-tab="people">People</button></div>`; return; }
      if (!g.draw) return beforeDraw(body, g);
      const d = g.draw, sent = g.people.filter(p => d.boxes[p.id] && d.boxes[p.id].s).length, seen = g.people.filter(p => d.boxes[p.id] && d.boxes[p.id].o).length;
      body.innerHTML = `
        <div class="ck-stats sx-stats"><div class="ck-stat"><span class="ck-k">Sent</span><b class="ck-v">${sent} of ${g.people.length}</b></div><div class="ck-stat"><span class="ck-k">Looked</span><b class="ck-v">${seen} of ${g.people.length}</b></div><div class="ck-stat"><span class="ck-k">Drawn</span><b class="ck-v">${esc(new Date(d.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))}</b></div></div>
        <div class="sx-fixcard" hidden></div>
        <div class="ck-btns"><button class="ck-b go" data-act="pass">${K.icon('hand')}Pass the phone</button><button class="ck-b" data-act="slips">${K.icon('file')}Print slips</button></div>
        <div class="ck-list sx-names">${g.people.map(p => { const b = d.boxes[p.id]; return `<div class="ck-row sx-nrow" data-pid="${esc(p.id)}"><button class="sx-pmain" data-act="nrow">${tagSvg(p, hueOf(g, p))}<span class="main"><span class="ck-cut sx-pname">${esc(p.name)}</span><span class="sx-stamps">${!b ? '<i class="sx-stamp new">Not drawn</i>' : (d.fix.includes(p.id) && !b.s ? '<i class="sx-stamp new">New link</i>' : '') + (b.s ? '<i class="sx-stamp sent">Sent</i>' : '') + (b.o ? '<i class="sx-stamp seen">Looked</i>' : '')}</span></span></button>${b ? `<button class="ck-b sq" data-act="send" aria-label="Send ${esc(p.name)} their link">${K.icon('share')}</button><button class="ck-b sq" data-act="qr" aria-label="QR code for ${esc(p.name)}">${K.icon('scan')}</button>` : ''}</div>`; }).join('')}</div>
        <div class="sx-foot"><button class="ck-b sm bare" data-act="years">${K.icon('clock')}Earlier years</button><button class="ck-b sm bare" data-act="redraw">${K.icon('shuffle')}Draw again from scratch</button></div>`;
      if (needs(g)) checkDraw(g, body.querySelector('.sx-fixcard'));
      F.coach('Send each person their own link, or pass the phone', 'send');
    }
    function beforeDraw(body, g) {
      const R = build(g), hs = new Set(g.people.map(p => p.house).filter(Boolean)).size, ways = countWays(R);
      const diag = g.people.length > 1 && !possible(R) ? diagnose(g) : g.people.length < 2 ? diagnose(g) : null;
      body.innerHTML = `
        <div class="sx-hat" data-pat="${g.pat}"><div class="sx-box sx-hatbox" data-pat="${g.pat}"><i class="sx-rib v"></i></div>${(() => { const n = Math.min(7, g.people.length), step = n > 1 ? Math.min(19, 114 / (n - 1)) : 0, mid = (n - 1) / 2; return g.people.slice(0, n).map((p, i) => ({ p, i, d: Math.abs(i - mid) })).sort((a, b) => b.d - a.d).map(o => `<i style="--r:${((o.i - mid) * step).toFixed(1)}deg;--i:${o.i};--n:${n}">${esc(o.p.name.split(/\s+/)[0])}</i>`).join(''); })()}</div>
        <div class="ck-stats sx-stats"><div class="ck-stat"><span class="ck-k">People</span><b class="ck-v">${g.people.length}</b></div><div class="ck-stat"><span class="ck-k">Households</span><b class="ck-v">${hs}</b></div><div class="ck-stat"><span class="ck-k">Rules</span><b class="ck-v">${g.excl.length + (g.opt.years && g.past.length ? 1 : 0)}</b></div><div class="ck-stat"><span class="ck-k">Ways to draw</span><b class="ck-v">${ways == null ? '–' : (ways < 0 ? '≈ ' : '') + (Math.abs(ways) > 1e9 ? '> 1 billion' : K.num(Math.abs(ways)))}</b></div></div>
        ${diag ? `<div class="ck-card sx-stop"><b>${K.icon('info')}<span>${esc(diag.why)}</span></b>${diag.fixes.length ? `<div class="sx-fixes">${diag.fixes.map((f, i) => `<button class="ck-b ${i ? '' : 'soft'}" data-fix="${i}">${esc(f.label)}</button>`).join('')}</div>` : ''}</div>` : ''}
        <button class="ck-b go full sx-drawbtn" data-act="draw"${diag ? ' disabled' : ''}>${K.icon('shuffle')}Draw names</button>`;
      if (diag) body.querySelectorAll('[data-fix]').forEach(b => { b.onclick = () => { const x = byId(g.id); diag.fixes[+b.dataset.fix].set(x); tidyHouses(x); touch(x); F.play('pop'); render(); }; });
    }
    function countWays(R) { try { const s = solve(R, K.rng('ways'), true); return s.ok ? (s.ways || ways(R)) : 0; } catch (e) { return null; } }
    async function doDraw() {
      const g = cur(); if (!g) return;
      const R = build(g), s = solve(R);
      if (!s.ok) { render(); return; }
      const to = {}; R.ids.forEach(id => { to[id] = []; }); s.edges.forEach(([a, b]) => to[R.ids[a]].push(R.ids[b]));
      F.qa('.sx-hat i').forEach((n, i) => { n.style.animationDelay = (i * 40) + 'ms'; n.classList.add('go'); });
      for (let i = 0; i < 5; i++) F.play('card', { after: i * 0.06, up: i });
      const fresh = Object.assign({}, g, { draw: null });
      const r = await sealAll(fresh, { to, changed: R.ids });
      const x = byId(g.id); if (!x) return;
      x.draw = { id: r.did, at: now(), k: R.k, sig: detailsSig(x), rs: rulesSig(x), boxes: r.boxes, peek: 0, fix: [] };
      touch(x);
      F.later(() => { F.play('win'); F.confetti(); P.set('page', 'draw'); render(); F.flash(s.fair ? 'Drawn — every draw was equally likely' : 'Names drawn', 1800, 0.3); }, K.still() ? 0 : 420);
    }
    // what changed since the draw: who left, who joined, which rules; → a card that fixes it with the fewest new links
    async function checkDraw(g, box) {
      const d = g.draw, R = build(g), old = await assignment(g);
      if (!box.isConnected) return;
      const add = g.people.filter(p => !d.boxes[p.id]).length, gone = Object.keys(d.boxes).filter(id => !person(g, id)).length;
      let html = '';
      if (add || gone || d.rs !== rulesSig(g)) {
        const at = new Map(R.ids.map((id, i) => [id, i])), edges = [];
        Object.keys(old).forEach(a => (old[a] || []).forEach(b => { if (at.has(a) && at.has(b)) edges.push([at.get(a), at.get(b)]); }));
        if (!add && !gone && valid(R, edges)) { const x = byId(g.id); x.draw.rs = rulesSig(x); D.save(); }
        else {
          plan = repair(R, old); planFor = d.id;
          html += plan.ok ? `<b>${K.icon('refresh')}<span>${plan.fresh ? 'The draw has to start over: everybody gets a new link.' : (K.plural(plan.changed.length, 'person', 'people') + ' need' + (plan.changed.length === 1 ? 's' : '') + ' a new link.')}</span></b><div class="sx-fixes"><button class="ck-b go" data-x="repair">Fix the draw</button></div>`
            : `<b>${K.icon('info')}<span>${esc(diagnose(g).why)}</span></b>`;
        }
      }
      if (!detailsSame(d.sig, g)) html += `<b>${K.icon('edit')}<span>The details changed after the links went out.</span></b><div class="sx-fixes"><button class="ck-b soft" data-x="reseal">Update all links</button><button class="ck-b bare" data-x="keep">Keep</button></div>`;
      if (!html) { box.hidden = true; return; }
      box.innerHTML = html; box.hidden = false;
      box.onclick = e => { const b = e.target.closest('[data-x]'); if (!b) return; ({ repair: applyRepair, reseal: () => reseal(g.id), keep: () => { const x = byId(g.id); x.draw.sig = detailsSig(x); touch(x); render(); } })[b.dataset.x](); };
    }
    async function applyRepair() {
      const g = cur(); if (!g || !plan || !plan.ok || planFor !== g.draw.id) return;
      const p = plan; plan = null;
      const r = await sealAll(g, { to: p.to, changed: p.changed }, id => !p.changed.includes(id));
      const x = byId(g.id); if (!x || !x.draw) return;
      x.draw.boxes = r.boxes; x.draw.rs = rulesSig(x); x.draw.fix = p.changed.slice(); x.draw.sig = detailsSig(x);
      touch(x); F.play('star'); render();
      F.flash(p.changed.length ? 'New links for ' + list(p.changed.map(id => (person(x, id) || {}).name).filter(Boolean).slice(0, 4)) + (p.changed.length > 4 ? '…' : '') : 'Fixed', 2400, 0.3);
    }
    async function reseal(gid) {
      const g = byId(gid); if (!g || !g.draw) return;
      const to = await assignment(g), r = await sealAll(g, { to, changed: [] });
      const x = byId(gid); x.draw.boxes = r.boxes; x.draw.sig = detailsSig(x); x.draw.fix = []; touch(x); render(); F.flash('All links updated: send them again', 2200, 0.3);
    }
    function nameRow(pid) {
      const g = cur(), p = g && person(g, pid), b = g && g.draw && g.draw.boxes[pid]; if (!b) return;
      F.menu(F.q('.sx-nrow[data-pid="' + pid + '"] .sx-pmain'), [
        { label: 'Send the link', icon: 'share', run: () => send(pid) }, { label: 'Copy the link', icon: 'copy', run: () => { K.copy(linkFor(g, pid), 'Link copied'); mark(pid, 's'); } },
        { label: 'QR code', icon: 'scan', run: () => qr(pid) }, { label: 'Hand the phone to ' + p.name, icon: 'hand', run: () => startPass([pid]) },
        b.s ? { label: 'Mark as not sent', icon: 'undo', run: () => mark(pid, 's', 0) } : { label: 'Mark as sent', icon: 'check', run: () => mark(pid, 's') },
        '-', { label: 'Show who ' + p.name + ' has…', icon: 'eye', run: () => peek(pid) }]);
    }
    function mark(pid, k, v) { const g = cur(), b = g && g.draw && g.draw.boxes[pid]; if (!b) return; b[k] = v === 0 ? 0 : now(); touch(g); render(); }
    function send(pid) {
      F.coach.done();
      const g = cur(), p = person(g, pid), url = linkFor(g, pid); if (!url) return;
      K.share({ title: g.name, text: 'Hi ' + p.name + '! Your secret name for ' + g.name + ' is in here. Open it when nobody’s looking:', url }).then(ok => { if (ok) { mark(pid, 's'); F.play('coin'); } });
    }
    function qr(pid) {
      const g = cur(), p = person(g, pid), url = linkFor(g, pid); if (!url) return;
      K.load(QRC).then(() => {
        const Q = window.__cadeQRCore, code = Q.encode(url, 'L');
        F.sheet({ title: 'For ' + p.name, html: `<div class="sx-qr">${Q.toSVG(code, 3, '#16181d', '#ffffff', 260)}</div><p class="ck-p sx-c">${esc(p.name)} scans this with their own phone.</p>`, buttons: [{ label: 'Done', go: true }], closed: () => mark(pid, 's') });
      }).catch(() => K.toast('The QR code couldn’t load', 'error'));
    }
    function peek(pid) {
      const g = cur(), p = person(g, pid);
      F.confirm({ title: 'See who ' + p.name + ' has?', text: 'The surprise is gone for you for this one name.', ok: 'Show me', no: true }).then(async y => {
        if (!y) return;
        const x = cur(), pay = await openBox(x, pid); if (!pay) return;
        x.draw.peek++; touch(x);
        F.sheet({ title: p.name + ' gives to', html: `<div class="sx-peek">${pay.t.map(t => `<b>${esc(t.n)}</b>`).join('')}</div>`, buttons: [{ label: 'Hide', go: true }] });
      });
    }
    function redraw() {
      const g = cur(); if (!g || !g.draw) return;
      F.confirm({ title: 'Draw again from scratch?', text: 'Every link sent so far stops being right.', ok: 'Draw again', no: true }).then(y => { if (!y) return; const x = cur(); x.draw = null; touch(x); doDraw(); });
    }
    // next year: the same people and rules; this year's pairs are remembered (as hashes) and avoided
    async function nextYear() {
      const g = cur(); if (!g) return;
      const ok = await F.confirm({ title: 'Start ' + nextName(g.name, g.year + 1) + '?', text: g.draw ? 'Same people and rules; this year’s pairs are avoided.' : 'Same people and rules.', ok: 'Start' });
      if (!ok) return;
      const x = byId(g.id), pairs = x.draw ? await assignment(x) : {}, h = [];
      Object.keys(pairs).forEach(a => pairs[a].forEach(b => h.push(pairHash(x.line, a, b))));
      const y = cleanGroup(JSON.parse(JSON.stringify(Object.assign({}, x, { id: K.uid(), u: now(), o: x.o + 0.5, name: nextName(x.name, x.year + 1), year: x.year + 1, draw: null, arch: 0, past: (h.length ? [{ y: x.year, h }] : []).concat(x.past.filter(p => p.y !== x.year)).slice(0, 6) }))));
      y.people.forEach(p => { p.wish = ''; p.msg = ''; }); y.date = '';
      if (x.draw) x.arch = 1;
      touch(x); D.state.groups.push(y); P.set('group', y.id); P.set('page', 'people'); touch(y); render();
      F.flash(h.length ? K.plural(h.length, 'pair') + ' from ' + x.year + ' will be avoided' : 'Ready', 2200, 0.3);
    }

    // ---- earlier years: sealed until the day
    const opensOn = g => (g.date ? K.dayNo(g.date) : g.draw ? K.dayNo(K.dayKey(new Date(g.draw.at))) + 45 : 0);
    function pastYears() {
      const g = cur(), mine = D.state.groups.filter(x => x.draw && (x.arch || (g && x.line === g.line))).sort((a, b) => b.year - a.year || b.draw.at - a.draw.at), today = K.dayNo(K.dayKey());
      const sh = F.sheet({ title: 'Earlier years', html: mine.length ? `<div class="ck-list">${mine.map(x => { const o = opensOn(x), open2 = today >= o; return `<button class="ck-row" data-h="${esc(x.id)}"${open2 ? '' : ' aria-disabled="true"'}><span class="main"><span class="ck-cut">${esc(x.name)}</span><span class="sub">${K.plural(x.people.length, 'person', 'people')} · ${open2 ? 'Open to see who gave to whom' : 'Sealed until ' + fmtDay(K.dayOf(o), true)}</span></span>${K.icon(open2 ? 'unlock' : 'lock')}</button>`; }).join('')}</div>` : '<p class="ck-p">Nothing drawn yet.</p>', buttons: [{ label: 'Done', go: true }] });
      sh.body.addEventListener('click', async e => {
        const b = e.target.closest('[data-h]'); if (!b) return;
        const x = byId(b.dataset.h); if (!x) return;
        if (b.getAttribute('aria-disabled')) { F.flash('Sealed until ' + fmtDay(K.dayOf(opensOn(x)), true)); return; }
        const pairs = await assignment(x), nm = id => esc((person(x, id) || { name: '?' }).name);
        sh.close();
        F.sheet({ title: x.name, html: `<div class="ck-list">${Object.keys(pairs).map(a => `<div class="ck-row"><span class="main"><span>${nm(a)} <b class="sx-arrow">→</b> ${pairs[a].map(nm).join(', ')}</span></span></div>`).join('')}</div>`, buttons: [{ label: 'Done', go: true }] });
      });
    }

    // ---- printable slips: the name outside, the QR code inside (so even the one who prints is surprised)
    async function slips(names) {
      const g = cur(); if (!g || !g.draw) return;
      if (names && !(await F.confirm({ title: 'Print the names inside?', text: 'Whoever sees the page sees every match.', ok: 'Print names', no: true }))) return;
      await K.load(QRC).catch(() => {});
      const Q = window.__cadeQRCore, X = await paper(), PP = X.PAT[g.pat], tile = X.url(g.pat), parts = [];
      for (const p of g.people) {
        const url = linkFor(g, p.id); if (!url) continue;
        let inside = '';
        if (names) { const pay = await openBox(g, p.id); inside = `<div class="in"><small>You give to</small>${pay.t.map(t => `<b>${esc(t.n)}</b>${t.w ? `<p>${esc(t.w)}</p>` : ''}`).join('')}</div>`; }
        else inside = `<div class="in">${Q ? Q.toSVG(Q.encode(url, 'L'), 2, '#111', '#fff', 190) : ''}<small>Scan to unwrap</small></div>`;
        parts.push(`<div class="slip"><div class="out" style="background-image:url(${tile})"><span><small>${esc(g.name)}</small><b>For ${esc(p.name)}</b></span></div>${inside}</div>`);
      }
      const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(g.name)} slips</title><style>
        @page{margin:12mm} body{margin:0;font:14px Georgia,serif;color:#222} .grid{display:grid;grid-template-columns:1fr 1fr;gap:6mm}
        .slip{display:flex;height:62mm;border:1px dashed #999;break-inside:avoid} .slip>div{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:4mm}
        .out{background-size:66px;border-right:1px dashed #999} .out span{background:#fbf3e1;padding:8px 14px;border-radius:4px;text-align:center;box-shadow:0 1px 3px rgba(0,0,0,.3)} .out b{display:block;font-size:19px}
        .in{transform:rotate(180deg)} .in b{font-size:22px} .in p{margin:0;font-size:11px;text-align:center} small{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:${PP.accent}} svg{width:44mm;height:44mm}
        @media print{.hint{display:none}} .hint{font:13px sans-serif;color:#666;margin:0 0 6mm}</style></head><body><p class="hint">Cut along the dashes, fold each slip in the middle.</p><div class="grid">${parts.join('')}</div></body></html>`;
      const blob = new Blob([html], { type: 'text/html' });
      g.people.forEach(p => { if (g.draw.boxes[p.id] && !g.draw.boxes[p.id].s) g.draw.boxes[p.id].s = now(); }); touch(g); render();
      if (F.touch) { K.give(blob, g.name.replace(/[^\w -]+/g, '') + ' slips.html'); return; }
      const fr = K.el('iframe', { style: 'position:fixed;right:0;bottom:0;width:0;height:0;border:0', 'aria-hidden': 'true', 'data-cade-layer': '' });
      document.body.append(fr); fr.srcdoc = html;
      fr.onload = () => { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { K.give(blob, 'slips.html'); } setTimeout(() => fr.remove(), 60000); };
    }

    // =====================================================================
    // The present: a link opened, a name kept on this device, the phone passed around
    // =====================================================================
    function cardHtml(p) {
      const facts = [p.b ? ['Budget', p.b] : null, p.dt ? ['Swap day', fmtDay(p.dt, true)] : null, p.pl ? ['Place', p.pl] : null].filter(Boolean);
      return `<div class="sx-card-in"><span class="sx-small">${esc(p.n ? p.n + ', you' : 'You')} give to</span>${p.t.map(t => `<b class="sx-name">${esc(t.n)}</b>${t.w ? `<ul class="sx-wish">${lines(t.w).map(w => `<li>${linkify(w)}</li>`).join('')}</ul>` : ''}`).join('')}
        ${facts.length ? `<div class="sx-facts">${facts.map(f => `<span class="sx-fact"><small>${f[0]}</small>${esc(f[1])}</span>`).join('')}</div>` : ''}
        ${p.pm ? `<p class="sx-pm">${linkify(p.pm)}</p>` : ''}${p.m ? `<p class="sx-note">${linkify(p.m).replace(/\n/g, '<br>')}</p>` : ''}<span class="sx-from">${esc(p.g)}</span></div>`;
    }
    function leave() { if (L) L.stop(); L = null; U = null; rv = null; pass = null; F.qa('.sx-page').forEach(n => n.remove()); }
    function toGroup() { leave(); view = 'group'; render(); }
    // e: a row of MINE.got; fresh: unwrap it (else: hold to look)
    function reveal(e, fresh) {
      leave(); view = 'reveal'; rv = { e, fresh };
      const p = e.p, page = K.el('div', { class: 'sx-page sx-rv', 'data-pat': p.p });
      page.innerHTML = `${band({ name: p.g, pat: p.p, date: p.dt, budget: p.b, place: p.pl }, false)}
        <div class="sx-gift ck-hold" data-pat="${p.p}"><div class="sx-card" aria-hidden="true">${cardHtml(p)}</div>${fresh ? '<canvas class="sx-wrap"></canvas>' : coverHtml(p, HOLD)}</div>
        <div class="ck-bar sx-rvbar"${fresh ? ' hidden' : ''}>${p.t[0].k ? `<button class="ck-tool" data-act="ask">${K.icon('help')}<span>Ask ${esc(p.t.length > 1 ? 'them' : p.t[0].n)}</span></button>` : ''}<button class="ck-tool" data-act="mine">${K.icon('tag')}<span>My names</span></button>${groups().length ? `<button class="ck-tool" data-act="groups">${K.icon('users')}<span>My groups</span></button>` : ''}</div>`;
      F.root.prepend(page); paintBands();
      if (fresh) unwrap(page, e); else holdable(page.querySelector('.sx-gift'), () => {});
      sizeStage();
    }
    function coverHtml(p, label) { return `<div class="sx-cover" data-pat="${p.p}"><div class="sx-lid" data-pat="${p.p}"><i class="sx-rib v"></i><i class="sx-bow"></i></div><div class="sx-box" data-pat="${p.p}"><i class="sx-rib v"></i><span class="sx-hold">${label}</span></div></div>`; }
    function sizeStage() {
      const st = F.q('.sx-gift'); if (!st) return;
      const w = st.clientWidth, h = st.clientHeight, gw = Math.round(Math.min(w - 36, 440)), gh = Math.round(Math.min(h - 40, Math.max(gw * 1.05, Math.min(h - 40, 520))));
      const rect = { x: Math.round((w - gw) / 2), y: Math.round((h - gh) / 2) + 6, w: gw, h: gh };
      const card = st.querySelector('.sx-card'); Object.assign(card.style, { left: rect.x + 'px', top: rect.y + 'px', width: rect.w + 'px', height: rect.h + 'px' });
      const cov = st.querySelector('.sx-cover'); if (cov) Object.assign(cov.style, { left: rect.x + 'px', top: rect.y + 'px', width: rect.w + 'px', height: rect.h + 'px' });
      if (U && st.querySelector('canvas')) { const C = F.canvas(st.querySelector('canvas')); C.size(w, h); U.size(C.g, C.k, w, h, rect); U.draw(0); }
    }
    function unwrap(page, e) {
      const st = page.querySelector('.sx-gift'), cv = st.querySelector('canvas');
      const simple = P.unwrap === 'open' || K.still();
      paper().then(X => {
        if (!cv.isConnected) return;
        U = X.Unwrap({ name: e.p.p, seed: e.id, label: 'For ' + (e.p.n || 'you'), still: simple, sound: (k, n) => { if (k === 'tear') tear(n); else F.play('slide'); },
          ribbonOff: () => { F.coach.done(); F.coach(F.touch ? 'Tear the paper off with your finger' : 'Drag across the paper to tear it', 'tear'); },
          done: () => { F.coach.done(); F.play('win'); F.confetti(); st.querySelector('.sx-card').removeAttribute('aria-hidden'); seen(e); F.say('You give to ' + e.p.t.map(t => t.n).join(' and ')); page.querySelector('.sx-rvbar').hidden = false; sizeLater(); },
          gone: () => { cv.style.display = 'none'; st.classList.remove('ck-hold'); } });
        L = F.loop((dt, t) => { const m = U.step(dt); U.draw(t); if (!m && !U.busy) L.stop(); }, false);
        sizeStage();
        F.off(K.drag(st, { down: p => { const ok = U.down(p); if (ok) L.start(); return ok; }, move: p => { U.move(p); L.start(); }, up: p => { U.up(p); L.start(); } }));
        F.coach(simple ? 'Tap the present' : F.touch ? 'Pull the ribbon off' : 'Drag the bow to pull the ribbon', 'ribbon');
        if (simple) F.on(st, 'click', () => { if (U && U.phase !== 'open') { U.open(); L.start(); } });
      });
    }
    const sizeLater = () => F.later(sizeStage, 30);
    let noise = null;
    function tear(n) {
      if (!F.soundOn) return; const a = K.audio(); if (!a) return;
      try {
        if (!noise) { noise = a.createBuffer(1, a.sampleRate * 0.3, a.sampleRate); const d = noise.getChannelData(0); let v = 0; for (let i = 0; i < d.length; i++) { v = v * 0.6 + (Math.random() * 2 - 1) * 0.4; d[i] = (Math.random() < 0.08 ? (Math.random() * 2 - 1) : v); } }
        const s = a.createBufferSource(), f = a.createBiquadFilter(), gn = a.createGain(), t = a.currentTime + 0.003, len = 0.06 + Math.min(4, n || 1) * 0.02;
        s.buffer = noise; f.type = 'bandpass'; f.frequency.value = 1800 + Math.random() * 1600; f.Q.value = 0.8;
        gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.09, t + 0.01); gn.gain.exponentialRampToValueAtTime(0.0001, t + len);
        s.connect(f); f.connect(gn); gn.connect(a.destination); s.start(t, Math.random() * 0.2); s.stop(t + len + 0.02);
      } catch (er) {}
    }
    function seen(e) { const x = MINE.state.got.find(y => y.id === e.id); if (x && !x.seen) { x.seen = 1; x.u = now(); MINE.save(); } }
    // hold to look: the lid lifts while a finger (or the mouse, or Space) is down
    function holdable(st, looked) {
      const cov = st.querySelector('.sx-cover'); if (!cov) return;
      let t0 = 0;
      const on = v => { cov.classList.toggle('peek', v); st.querySelector('.sx-card').toggleAttribute('aria-hidden', !v); if (v) { t0 = now(); F.play('pop'); F.coach.done(); } else if (t0 && now() - t0 > 250) looked(); };
      F.off(K.drag(st, { down: () => { on(true); return true; }, up: () => on(false), cancel: () => on(false) }));
      st.holdKey = on;
    }
    function mine() {
      leave(); view = 'mine';
      const got = MINE.state.got.slice().sort((a, b) => b.at - a.at), page = K.el('div', { class: 'sx-page sx-mine' });
      page.innerHTML = `<div class="sx-head"><button class="ck-b bare sq" data-act="groups" aria-label="Back">${K.icon('prev')}</button><b class="ck-h">My names</b></div>
        <div class="ck-scroll"><div class="ck-list">${got.map(e => `<button class="ck-row" data-e="${esc(e.id)}"><i class="sx-swatch big" data-pat="${e.p.p}"></i><span class="main"><span class="ck-cut">${esc(e.p.g)}</span><span class="sub">${e.p.dt ? fmtDay(e.p.dt, true) : 'Opened ' + K.ago(e.at)}</span></span>${K.icon('next')}</button>`).join('') || '<p class="ck-p">No names yet.</p>'}</div>
        ${MINE.state.asks.length ? `<h3 class="sx-h">Questions I asked</h3><div class="ck-list">${MINE.state.asks.slice().sort((a, b) => b.at - a.at).map(q => `<div class="ck-row"><span class="main"><span class="ck-cut">${esc(q.q)}</span><span class="sub">${q.a ? esc(q.to) + ': ' + esc(q.a) : 'To ' + esc(q.to) + ' · no answer yet'}</span></span></div>`).join('')}</div>` : ''}</div>`;
      F.root.prepend(page); paintBands();
      page.addEventListener('click', ev => { const b = ev.target.closest('[data-e]'); if (b) { const e = MINE.state.got.find(x => x.id === b.dataset.e); if (e) reveal(e, !e.seen); } });
    }
    // a link arrived: #sx=1… (my name), q… (a question to me), a… (an answer to my question)
    async function arrive(text) {
      const Lk = readLink(text); if (!Lk) return false;
      if (Lk.kind === '1') {
        const p = cleanPay(await unseal(Lk.a, Lk.b, Lk.c));
        if (!p) { note('This link is broken.', 'Ask for it again.'); return true; }
        const id = p.d + ':' + p.i, was = MINE.state.got.find(x => x.id === id);
        let e = was;
        if (!was || was.p.r < p.r) { if (was) MINE.state.got.splice(MINE.state.got.indexOf(was), 1); e = { id, u: now(), o: now(), at: now(), p, seen: 0 }; MINE.state.got.push(e); MINE.save(); }
        reveal(e, !e.seen);
        return true;
      }
      const ask = Lk.kind === 'q', who = ask ? MINE.state.got.find(x => x.p.me[0] === Lk.a) : MINE.state.asks.find(x => x.id === Lk.a);
      const m = who && await unseal(ask ? who.p.me[1] : who.k, Lk.b, Lk.c);
      if (!m) { note(ask ? 'This question is for someone else.' : 'This answer is for someone else.', MINE.state.got.length ? '' : 'Open your own link on this device first.'); return true; }
      if (ask) question(who, m); else { who.a = str(m.a, 300); who.u = now(); MINE.save(); answer(who); }
      return true;
    }
    function note(title, sub) {
      leave(); view = 'note';
      const page = K.el('div', { class: 'sx-page sx-note-page', html: `<div class="ck-empty">${K.icon('tag')}<b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}<button class="ck-b go" data-act="${MINE.state.got.length ? 'mine' : 'groups'}">${MINE.state.got.length ? 'My names' : 'Done'}</button></div>` });
      F.root.prepend(page);
    }
    function askSheet() {
      const e = rv && rv.e; if (!e) return;
      const t = e.p.t[0];
      const sh = F.sheet({ title: 'Ask ' + t.n, html: `<div class="ck-chips sx-qs">${QUESTIONS.map(q => `<button class="ck-chip">${esc(q)}</button>`).join('')}</div><textarea class="ck-in" rows="3" maxlength="300" placeholder="Or your own question" aria-label="Question"></textarea>`,
        buttons: [{ label: 'Cancel' }, { label: 'Send it', go: true, icon: 'share', run: s => {
          const q = s.q('textarea').value.trim(); if (!q) { s.q('textarea').focus(); return false; }
          (async () => {
            const tag = K.uid().slice(0, 8), key = newKey(), box = await seal({ q, g: e.p.g, rt: tag, rk: key }, t.k);
            MINE.state.asks.push({ id: tag, u: now(), o: now(), k: key, q, to: t.n, g: e.p.g, at: now(), a: '' }); MINE.save();
            K.share({ title: e.p.g, text: 'Someone in ' + e.p.g + ' has a question for one of you. Only the right person can open it:', url: base() + linkCode('q', t.x, box) }).then(ok => { if (ok) F.flash('Post it in the group chat', 2000, 0.3); });
          })();
        } }] });
      sh.body.addEventListener('click', ev => { const b = ev.target.closest('.ck-chip'); if (b) { sh.q('textarea').value = b.textContent; sh.q('textarea').focus(); } });
    }
    function question(e, m) {
      leave(); view = 'note';
      const page = K.el('div', { class: 'sx-page sx-q', 'data-pat': e.p.p });
      page.innerHTML = `${band({ name: e.p.g, pat: e.p.p }, false)}<div class="ck-scroll"><div class="sx-paper-card"><span class="sx-small">Your gift giver asks</span><b class="sx-qtext">${esc(str(m.q, 300))}</b><textarea class="ck-in" rows="3" maxlength="300" placeholder="Your answer" aria-label="Answer"></textarea><button class="ck-b go full" data-x="ans">${K.icon('share')}Send the answer</button></div></div>`;
      F.root.prepend(page); paintBands();
      page.querySelector('[data-x="ans"]').onclick = async () => {
        const a = page.querySelector('textarea').value.trim(); if (!a || !/^[A-Za-z0-9_-]{6,30}$/.test(m.rt) || !/^[A-Za-z0-9_-]{22}$/.test(m.rk)) { page.querySelector('textarea').focus(); return; }
        const box = await seal({ a, q: str(m.q, 300), g: e.p.g }, m.rk);
        K.share({ title: e.p.g, text: 'An answer for whoever asked in ' + e.p.g + ':', url: base() + linkCode('a', m.rt, box) }).then(ok => { if (ok) F.flash('Post it in the group chat', 2000, 0.3); });
      };
    }
    function answer(q) {
      leave(); view = 'note';
      const page = K.el('div', { class: 'sx-page sx-q', html: `<div class="ck-scroll"><div class="sx-paper-card"><span class="sx-small">${esc(q.to)} answers</span><p class="ck-p">${esc(q.q)}</p><b class="sx-qtext">${esc(q.a)}</b><button class="ck-b go full" data-act="mine">My names</button></div></div>` });
      F.root.prepend(page);
    }

    // ---- pass the phone: "Hand the phone to Mia" → "I'm Mia" → hold to look → next
    async function startPass(only) {
      F.coach.done();
      const g = cur(); if (!g || !g.draw) return;
      const order = only || g.people.filter(p => g.draw.boxes[p.id] && !g.draw.boxes[p.id].o).map(p => p.id);
      if (!order.length) { if (await F.confirm({ title: 'Everyone has looked', text: 'Pass it around again from the start?', ok: 'Again' })) startPass(g.people.map(p => p.id).filter(id => g.draw.boxes[id])); return; }
      leave(); view = 'pass'; pass = { gid: g.id, order, i: 0, single: !!only };
      passStep();
    }
    function passStep() {
      const g = byId(pass.gid), pid = pass.order[pass.i], p = g && person(g, pid);
      F.qa('.sx-page').forEach(n => n.remove());
      const page = K.el('div', { class: 'sx-page sx-pass', 'data-pat': g ? g.pat : 'plain' });
      if (!p) {
        page.innerHTML = `<div class="ck-empty">${K.icon('check')}<b>Everyone has their name</b><button class="ck-b go" data-act="groups">Done</button></div>`;
        F.root.prepend(page); F.play('win'); F.confetti(); return;
      }
      page.innerHTML = `<div class="sx-head"><button class="ck-b bare sq" data-act="groups" aria-label="Stop">${K.icon('x')}</button><span class="sx-dots">${pass.order.map((x, i) => `<i class="${i < pass.i ? 'done' : i === pass.i ? 'on' : ''}"></i>`).join('')}</span><b class="sx-count">${pass.i + 1} of ${pass.order.length}</b></div>
        <div class="sx-hand"><span class="sx-small">Hand the phone to</span><b class="sx-name">${esc(p.name)}</b></div>
        <div class="ck-btns sx-passbar"><button class="ck-b go full" data-x="me">I’m ${esc(p.name)}</button></div>`;
      F.root.prepend(page);
      page.querySelector('[data-x="me"]').onclick = async () => {
        const pay = await openBox(g, pid); if (!pay) return;
        page.innerHTML = `<div class="sx-head"><button class="ck-b bare sq" data-act="groups" aria-label="Stop">${K.icon('x')}</button><span class="sx-dots">${pass.order.map((x, i) => `<i class="${i < pass.i ? 'done' : i === pass.i ? 'on' : ''}"></i>`).join('')}</span><b class="sx-count">${esc(p.name)}</b></div>
          <div class="sx-gift ck-hold" data-pat="${pay.p}"><div class="sx-card" aria-hidden="true">${cardHtml(pay)}</div>${coverHtml(pay, HOLD)}</div>
          <div class="ck-btns sx-passbar"><button class="ck-b go full" data-x="next" disabled>${pass.single || pass.i === pass.order.length - 1 ? 'Done' : 'Done — hide it'}</button></div>`;
        paintBands(); sizeStage();
        holdable(page.querySelector('.sx-gift'), () => { const b = page.querySelector('[data-x="next"]'); if (b) b.disabled = false; });
        page.querySelector('[data-x="next"]').onclick = () => {
          const x = byId(pass.gid); if (x && x.draw && x.draw.boxes[pid]) { x.draw.boxes[pid].o = now(); touch(x); }
          F.play('go'); pass.i++;
          if (pass.single && pass.i >= pass.order.length) { toGroup(); return; }
          passStep();
        };
      };
    }

    // =====================================================================
    // Settings, the menu, keys
    // =====================================================================
    function settings() {
      const g = cur();
      const pats = ['winter', 'birthday', 'office', 'eggs', 'plain'];
      const node = K.el('div', { class: 'sx-form' });
      node.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: on => F.setSound(on) }));
      if (g) {
        const row = K.el('div', { class: 'ck-field', html: `<span class="ck-k">Paper for ${esc(g.name)}</span><div class="sx-pats">${pats.map(p => `<button class="sx-pat" data-p="${p}" aria-pressed="${g.pat === p}"><i class="sx-swatch big" data-pat="${p}"></i><span>${p[0].toUpperCase() + p.slice(1)}</span></button>`).join('')}</div>` });
        row.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; const x = byId(g.id); x.pat = b.dataset.p; touch(x); row.querySelectorAll('[data-p]').forEach(n => n.setAttribute('aria-pressed', n === b)); render(); });
        node.append(row);
        const yrs = K.stepper({ value: g.opt.years, min: 0, max: 3, label: 'Years to avoid', show: v => (v ? K.plural(v, 'year') : 'none'), onChange: v => { const x = byId(g.id); x.opt.years = v; touch(x); render(); } });
        node.append(K.el('div', { class: 'sx-line' }, [K.el('span', {}, 'Avoid matches from the last'), yrs]));
      }
      node.append(K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, 'Unwrapping'), K.seg({ options: [['tear', 'Tear the paper'], ['open', 'Just open']], value: P.unwrap, onChange: v => P.set('unwrap', v) })]));
      node.append(K.toggle({ label: 'Larger text', value: !!P.big, onChange: on => { P.set('big', on ? 1 : 0); F.root.classList.toggle('sx-big', on); } }));
      node.append(K.el('button', { class: 'ck-b no sx-reset', onclick: startOver, html: K.icon('trash') + 'Start over' }));
      F.sheet({ title: 'Settings', node, buttons: [{ label: 'Done', go: true }] });
      paintBands();
    }
    function startOver() {
      F.confirm({ title: 'Start over?', text: 'All groups, draws and kept names on this account go.', ok: 'Delete everything', no: true }).then(y => {
        if (!y) return; F.unsheet();
        const t = now(); D.state.groups.forEach(g => { D.state.gone[g.id] = t; }); D.state.groups = []; D.save();
        KEYS.state.d = {}; KEYS.save(); MINE.state.got.forEach(x => { MINE.state.gone[x.id] = t; }); MINE.state.asks.forEach(x => { MINE.state.gone[x.id] = t; }); MINE.state.got = []; MINE.state.asks = []; MINE.save();
        P.set('group', ''); P.set('page', 'people'); toGroup();
      });
    }
    function moreItems() {
      const g = cur();
      return [{ label: 'New group', icon: 'plus', run: () => { newGroup('New group'); P.set('page', 'people'); toGroup(); details(); } },
        { label: 'Details of the exchange', icon: 'edit', run: details, off: !g },
        { label: 'Next year’s draw', icon: 'calendar', run: nextYear, off: !g || !g.people.length },
        { label: 'Print slips', icon: 'file', run: () => slips(false), off: !g || !g.draw },
        { label: 'Print slips with names', icon: 'eye', run: () => slips(true), off: !g || !g.draw },
        { label: 'Earlier years', icon: 'clock', run: pastYears },
        { label: 'My names', icon: 'tag', run: mine, off: !MINE.state.got.length }, '-',
        { label: 'Delete this group', icon: 'trash', danger: true, off: !g, run: () => F.confirm({ title: 'Delete ' + g.name + '?', text: g.draw ? 'Its draw goes with it.' : '', ok: 'Delete', no: true }).then(y => { if (!y) return; D.state.groups = D.state.groups.filter(x => x.id !== g.id); D.state.gone[g.id] = now(); D.save(); P.set('group', ''); toGroup(); }) }];
    }
    F.acts({
      details, addnames: () => addNames(F.q('.sx-names').value), addone: () => addNames(F.q('.sx-add input').value), frompeople: fromPeople,
      pick: () => { pick = pick ? null : new Set(); render(); },
      together: () => { const g = cur(), h = K.uid().slice(0, 8); g.people.forEach(p => { if (pick.has(p.id)) p.house = h; }); pick = new Set(); tidyHouses(g); touch(g); F.play('put'); render(); },
      apart: () => { const g = cur(); g.people.forEach(p => { if (pick.has(p.id)) p.house = ''; }); pick = new Set(); tidyHouses(g); touch(g); render(); },
      housename: b => { const g = cur(), h = b.closest('[data-house]').dataset.house; const sh = F.sheet({ title: 'Household', html: `<label class="ck-field"><span class="ck-k">Name</span><input class="ck-in" maxlength="40" value="${esc(g.houses[h] || '')}" placeholder="${esc(cap(houseName(g, h)))}"></label>`, buttons: [{ label: 'Cancel' }, { label: 'Save', go: true, run: s => { const x = byId(g.id), v = s.q('input').value.trim(); if (v) x.houses[h] = v; else delete x.houses[h]; touch(x); render(); } }] }); if (!F.touch) sh.q('input').focus(); },
      person: b => { const r = b.closest('[data-pid]'); if (pick) { const id = r.dataset.pid; if (pick.has(id)) pick.delete(id); else pick.add(id); render(); } else editPerson(r.dataset.pid); },
      addrule: addRule, typepast: typePast, draw: doDraw, pass: () => startPass(), slips: () => slips(false), years: pastYears, redraw,
      nrow: b => nameRow(b.closest('[data-pid]').dataset.pid), send: b => send(b.closest('[data-pid]').dataset.pid), qr: b => qr(b.closest('[data-pid]').dataset.pid),
      newgroup: () => { newGroup('New group'); P.set('page', 'people'); render(); details(); },
      mine, groups: () => toGroup(), ask: askSheet
    });
    F.on(F.root, 'click', e => {
      const t = e.target.closest('[data-tab]'); if (t && F.root.contains(t)) { pick = null; P.set('page', t.dataset.tab); F.play('tap'); render(); return; }
      const c = e.target.closest('[data-group]'); if (c) { pick = null; P.set('group', c.dataset.group); render(); }
    });
    F.on(window, 'hashchange', () => { if (/[#&]sx=/.test(location.hash)) take(); });
    function take() { const h = location.hash; try { window.history.replaceState(null, '', location.pathname + location.search); } catch (e) {} arrive(h).then(ok => { if (!ok) toGroup(); }); }
    function keys(k) {
      if (view === 'reveal' && U && U.phase !== 'open' && (k === ' ' || k === 'Enter')) { U.poke(); if (L) L.start(); return true; }
      const st = F.q('.sx-gift'); if (st && st.holdKey && k === ' ') { st.holdKey(true); const up = e => { if (e.key === ' ') { st.holdKey(false); window.removeEventListener('keyup', up, true); } }; window.addEventListener('keyup', up, true); return true; }
      if (view !== 'group') return false;
      if (/^[123]$/.test(k)) { P.set('page', ['people', 'rules', 'draw'][+k - 1]); pick = null; render(); return true; }
      if (k === 'n' && P.page === 'people') { const f = F.q('.sx-add input, .sx-names'); if (f) { f.focus(); return true; } }
      if (k === 'd' && P.page === 'draw') { const b = F.q('[data-act="draw"]'); if (b && !b.disabled) { doDraw(); return true; } }
      return false;
    }
    function back() { if (pick) { pick = null; render(); return true; } if (view !== 'group') { if (view === 'reveal' && MINE.state.got.length > 1) mine(); else toGroup(); return true; } return false; }
    F.peek = () => ({ link: pid => linkFor(cur(), pid), first: cur() && cur().people[0] && cur().people[0].id, view, page: P.page, groups: D.state.groups.length, people: cur() ? cur().people.length : 0, drawn: !!(cur() && cur().draw), phase: U ? U.phase : null, left: U ? U.left() : null, mine: MINE.state.got.length, pass: pass && { i: pass.i, n: pass.order.length } });

    // where it opens: a link that came in, else where it was left
    if (/[#&]sx=/.test(location.hash)) take();
    else if (!groups().length && MINE.state.got.length) mine();
    else render();
  }

  Cade.registerWidget({
    name: 'Secret Exchange',
    description: 'Draw gift partners around households, rules and last year\'s pairs — everyone unwraps their own name, and the organizer stays surprised',
    icon: '🎁',
    tags: 'party,gift,secret santa,exchange,draw names,family,holiday,christmas,white elephant,kris kringle,pollyanna,wichteln,gift exchange,names in a hat,office party,household,wish list,budget,birthday',
    open
  });
})();
