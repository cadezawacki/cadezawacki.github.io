/* Indent Kingdom — a royal family tree written as an outline: how far a row is indented says which generation it is.
 * Drag a row sideways and everything under it comes along; the crown, the money bag and the bat run down the family
 * lines to whoever inherits now. Fill every pale outline with as few drops of ink as you can.
 * 60 trees (made by the search below and proved shortest), Succession rush (90 seconds of small trees), a daily tree.
 * Rules and search need no page: node txt/widgets/indentkingdom/indentkingdom.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // The rules. A tree: { rows: [{ n: name, s: 'm'|'f', x ghost, z exile, u nun, c cat, m masked }], d: depths (row 0 the old king at 0),
  //   tw: [[a, b]] twins (they move together), em: [{ k: 'crown'|'bag'|'bat', to: row }], min, ink, sol: [[row, depth] …] }
  // The laws are the same everywhere:
  //   crown: the topmost of the nearest generation (generation 1, else 2 …)
  //   bag:   the bottommost of the nearest generation
  //   bat:   skips a generation: the topmost of generation 2 (else 3 …)
  // Ghosts and nuns get nothing; the crown passes the masked child; the bat never lands on the cat.
  // An exile can't be moved, not even with a parent; nobody can be written as a nun's child.
  // =========================================================================
  const KINDS = ['crown', 'bag', 'bat'];
  const DEEP = 4;
  const FLAGS = 'xzucm';
  const ok = (k, r) => !r.x && !r.u && !(k === 'crown' && r.m) && !(k === 'bat' && r.c);

  function shape(d) {
    const n = d.length, par = new Array(n).fill(-1), kids = Array.from({ length: n }, () => []), stack = [0];
    for (let i = 1; i < n; i++) { stack.length = d[i]; const p = stack[d[i] - 1]; par[i] = p; kids[p].push(i); stack[d[i]] = i; }
    return { par, kids };
  }
  function heirOf(rows, d, k) {
    const n = d.length;
    for (let g = k === 'bat' ? 2 : 1; g <= DEEP; g++) {
      if (k === 'bag') { for (let i = n - 1; i >= 1; i--) if (d[i] === g && ok(k, rows[i])) return i; }
      else for (let i = 1; i < n; i++) if (d[i] === g && ok(k, rows[i])) return i;
    }
    return -1;
  }
  // who holds each thing, in the order of L.em
  const heirs = (L, d) => L.em.map(e => heirOf(L.rows, d, e.k));
  const twin = (L, i) => { for (const t of L.tw || []) { if (t[0] === i) return t[1]; if (t[1] === i) return t[0]; } return -1; };
  function block(d, i) { let e = i + 1; while (e < d.length && d[e] > d[i]) e++; return [i, e]; }
  // the rows a move of row i takes along
  function carried(L, d, i) {
    const out = [], j = twin(L, i);
    [i, j].forEach(r => { if (r < 1) return; const b = block(d, r); for (let q = b[0]; q < b[1]; q++) if (!out.includes(q)) out.push(q); });
    return out.sort((a, b) => a - b);
  }
  // Row i to depth v, with everything it carries: → the new depths, or null if that can't be written.
  // why (optional object) gets .no = 'exile' | 'nun' | 'edge' for the page.
  function move(L, d, i, v, why) {
    const n = d.length;
    if (i < 1 || i >= n || v === d[i] || v < 1 || v > DEEP) return null;
    const dv = v - d[i], nd = d.slice(), c = carried(L, d, i);
    for (const q of c) { if (L.rows[q].z) { if (why) why.no = 'exile'; return null; } nd[q] += dv; }
    for (let q = 1; q < n; q++) if (nd[q] < 1 || nd[q] > DEEP || nd[q] > nd[q - 1] + 1) { if (why) why.no = 'edge'; return null; }
    for (let q = 1; q < n - 1; q++) if (L.rows[q].u && nd[q + 1] > nd[q]) { if (why) why.no = 'nun'; return null; }
    return nd;
  }
  // every depth row i can go to from here
  function reach(L, d, i) { const o = []; for (let v = 1; v <= DEEP; v++) if (v !== d[i] && move(L, d, i, v)) o.push(v); return o; }
  const goalOf = L => L.em.map(e => e.to);
  const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  const keyOf = d => d.join('');
  // a tree is sound: the old king at 0, every row at most one deeper than the row above, nobody under a nun
  const sound = (L, d) => d.length > 1 && d[0] === 0 && d.every((x, i) => !i || (x >= 1 && x <= DEEP && x <= d[i - 1] + 1)) && d.every((x, i) => !(i > 0 && i < d.length - 1 && L.rows[i].u && d[i + 1] > x));

  // ---- the search: breadth first over trees. → { min, sol: [[row, depth] …] } | null
  // A generator: it yields now and then, so that a page can share the work out over frames.
  function* searchGen(L, o) {
    o = o || {};
    const d0 = (o.d || L.d).slice(), goal = o.goal || goalOf(L), cap = o.ink == null ? 8 : o.ink;
    if (same(heirs(L, d0), goal)) return { min: 0, sol: [] };
    const seen = new Map([[keyOf(d0), null]]);
    let layer = [d0], work = 0;
    for (let t = 1; t <= cap; t++) {
      const next = [];
      for (const d of layer) {
        const kd = keyOf(d);
        for (let i = 1; i < d.length; i++) for (let v = 1; v <= DEEP; v++) {
          const nd = move(L, d, i, v); if (!nd) continue;
          const k = keyOf(nd); if (seen.has(k)) continue;
          seen.set(k, [kd, i, v]);
          if (same(heirs(L, nd), goal)) { const sol = []; let at = k; while (seen.get(at)) { const p = seen.get(at); sol.push([p[1], p[2]]); at = p[0]; } return { min: t, sol: sol.reverse() }; }
          next.push(nd);
        }
        if (++work % 300 === 0) yield work;
      }
      layer = next; if (!layer.length) break;
    }
    return null;
  }
  function run(gen) { let r = gen.next(); while (!r.done) r = gen.next(); return r.value; }
  const search = (L, o) => run(searchGen(L, o));

  // ---- making trees: one search from a start finds all sets of heirs that take exactly k drops and no fewer;
  // the best of them by how they play becomes the goal.
  const NAMES = {
    m: 'Odo Piers Wat Hob Ivo Hugh Fulk Alard Serlo Godwin Jory Pascoe Jago Cadan Silas Davey Lapo Neri Meo Corso Orm Bard Atli Ulf Kari Snorri Aubin Gilles Garin Martin Bogdan Radko Ozren Prokop Cynan Hywel Madog Tudur Rufus Edmund Osric Cedric Alaric Bertie Teddy Rollo'.split(' '),
    f: 'Mabel Avice Emmot Joan Cecily Amice Maud Agnes Isabel Alys Tamsin Wenna Ebrel Grace Pia Ghita Tessa Bice Lisa Gemma Ragna Sigrun Groa Svala Aude Alix Blanche Berthe Colette Milena Zora Vesna Bela Nest Efa Elen Mallt Hilda Edith Rosa Ida Greta Hattie Nell'.split(' '),
    c: ['Mog', 'Biscuit', 'Pudding', 'Tibbles', 'Whisk', 'Pepper', 'Socks', 'Sir Paws']
  };
  function randomDepths(r, n, deep) {
    const d = [0, 1];
    for (let i = 2; i < n; i++) {
      const up = d[i - 1], hi = Math.min(up + 1, deep);
      let v = 1 + Math.floor(r() * hi);
      if (r() < 0.3) v = hi;
      d.push(v);
    }
    return d;
  }
  // spec: { seed, n, k, em: ['crown' …], deep, f: { x: count, z, u, c, m }, tw: 1, need: 'x'|'z'|'u'|'c'|'m'|'t' (must matter), tries, judge, moved }
  function* makeGen(spec) {
    const r = K.rng(spec.seed), n = spec.n, k = spec.k, tries = spec.tries || 40, f = spec.f || {};
    let best = null, bestQ = -1e9;
    for (let a = 0; a < tries; a++) {
      const d = randomDepths(r, n, spec.deep || 3), rows = d.map(() => ({ n: '', s: r() < 0.5 ? 'f' : 'm' }));
      rows[0].x = 1;
      const L = { rows, d, tw: [], em: spec.em.map(x => ({ k: x, to: -1 })) };
      const free = () => { for (let t = 0; t < 40; t++) { const i = 1 + Math.floor(r() * (n - 1)); if (!FLAGS.split('').some(c => rows[i][c]) && twin(L, i) < 0) return i; } return -1; };
      if (spec.ghost1 !== false && r() < (spec.ghost1 || 0.5)) rows[1].x = 1;
      let bad = false;
      FLAGS.split('').forEach(c => { for (let q = 0; q < (f[c] || 0); q++) { const i = free(); if (i < 0) bad = true; else rows[i][c] = 1; } });
      if (spec.tw) {
        const opts = [];
        for (let i = 1; i < n; i++) { const e = block(d, i)[1]; if (e < n && d[e] === d[i] && twin(L, i) < 0 && twin(L, e) < 0 && !FLAGS.split('').some(c => rows[i][c] || rows[e][c])) opts.push([i, e]); }
        if (!opts.length) bad = true; else L.tw.push(r.pick(opts));
      }
      if (bad || !sound(L, d)) continue;
      // names
      const used = new Set();
      rows.forEach((x, i) => {
        if (!i) { x.n = ''; return; }
        if (x.c) { x.n = r.pick(NAMES.c); x.s = 'c'; return; }
        const pool = NAMES[x.s]; let nm = r.pick(pool); for (let t = 0; t < 20 && used.has(nm); t++) nm = r.pick(pool); used.add(nm); x.n = nm;
      });
      if (L.tw.length) { const [p, q] = L.tw[0]; rows[q].s = rows[p].s; }
      yield a;
      // all trees within k drops, by layer
      const first = new Map(), layers = [[d]], seen = new Set([keyOf(d)]);
      first.set(heirs(L, d).join(','), 0);
      for (let t = 1; t <= k; t++) {
        const next = [];
        for (const s of layers[t - 1]) for (let i = 1; i < n; i++) for (let v = 1; v <= DEEP; v++) {
          const nd = move(L, s, i, v); if (!nd) continue;
          const kk = keyOf(nd); if (seen.has(kk)) continue; seen.add(kk); next.push(nd);
          const h = heirs(L, nd).join(','); if (!first.has(h)) first.set(h, t);
        }
        layers.push(next);
        if (seen.size > (spec.cap || 60000)) break;
        if (t % 1 === 0) yield a;
      }
      const h0 = heirs(L, d);
      let goals = [...first.entries()].filter(e => e[1] === k && !/(^|,)-1(,|$)/.test(e[0])).map(e => e[0].split(',').map(Number));
      goals = goals.filter(g => g.filter((x, i) => x !== h0[i]).length >= Math.min(spec.moved || 1, g.length));
      if (!goals.length) continue;
      r.shuffle(goals);
      for (const g of goals.slice(0, spec.judge || 8)) {
        const C = { rows, d, tw: L.tw, em: L.em.map((e, i) => ({ k: e.k, to: g[i] })) };
        // the first drops: how many are right, how many look right and aren't
        let firsts = 0, good = 0, traps = 0;
        const r0 = h0.filter((x, i) => x === g[i]).length;
        for (let i = 1; i < n; i++) for (let v = 1; v <= DEEP; v++) {
          const nd = move(C, d, i, v); if (!nd) continue; firsts++;
          const s = yield* searchGen(C, { d: nd, ink: k - 1 });
          if (s) good++; else if (heirs(C, nd).filter((x, j) => x === g[j]).length > r0) traps++;
        }
        if (firsts < Math.min(spec.firsts || 4, 2 + n / 2) || (n > 5 && good * 2 > firsts)) continue;
        const sol = (yield* searchGen(C, { ink: k })).sol;
        let q = traps * 2 - good * 1.5 - 4 * good / firsts + new Set(sol.map(m => m[0])).size * 1.5 + (sol.some(m => m[1] > d[m[0]]) && sol.some(m => m[1] < d[m[0]]) ? 2 : 0) + new Set(g).size * 1.2 + r() * 0.5;
        if (spec.need) {                                                   // the new person must change the answer
          const W = { rows: rows.map(x => Object.assign({}, x)), d, tw: spec.need === 't' ? [] : L.tw, em: C.em };
          if (spec.need !== 't') W.rows.forEach((x, i) => { if (i) delete x[spec.need]; });
          const s2 = yield* searchGen(W, { ink: k });
          if (s2 && s2.min === k) continue;
        }
        if (q <= bestQ) continue;
        bestQ = q;
        best = { rows: rows.map(x => Object.assign({}, x)), d: d.slice(), tw: L.tw.map(t => t.slice()), em: C.em, min: k, sol, q: Math.round(q * 10) / 10, good, firsts, traps };
      }
      if (spec.enough != null && bestQ >= spec.enough) break;
    }
    return best;
  }
  const make = spec => run(makeGen(spec));

  // ---- trees as they are kept: 'Name/f/2/flags;…' and 'crown:3 bag:5', twins 'a-b'
  function pack(L) {
    return [L.rows.map((x, i) => x.n + '/' + x.s + '/' + L.d[i] + '/' + FLAGS.split('').filter(c => x[c] && (i || c !== 'x')).join('')).join(';'),
      L.em.map(e => e.k + ':' + e.to).join(' '), (L.tw || []).map(t => t.join('-')).join(' '), L.min, L.sol.map(m => m[0] + '>' + m[1]).join(' ')].join('|');
  }
  function unpack(p, extra) {
    const f = p.split('|'), rows = [], d = [];
    f[0].split(';').forEach(s => { const q = s.split('/'), x = { n: q[0], s: q[1] || 'm' }; (q[3] || '').split('').forEach(c => { if (FLAGS.includes(c)) x[c] = 1; }); rows.push(x); d.push(+q[2] || 0); });
    rows[0].x = 1;
    const em = (f[1] || '').split(' ').filter(Boolean).map(s => { const q = s.split(':'); return { k: q[0], to: +q[1] }; });
    const tw = (f[2] || '').split(' ').filter(Boolean).map(s => s.split('-').map(Number));
    const sol = (f[4] || '').split(' ').filter(Boolean).map(s => s.split('>').map(Number));
    return Object.assign({ rows, d, em, tw, min: +f[3] || sol.length, sol }, extra || {});
  }
  // play drops through the rules → { ok, d, heirs }
  function play(L, moves) {
    let d = L.d.slice();
    for (const m of moves) { const nd = move(L, d, m[0], m[1]); if (!nd) return { ok: false, d }; d = nd; }
    return { ok: true, d, heirs: heirs(L, d) };
  }

  // ---- the levels (made by flows/indentkingdom gen; each proved to need exactly `min` drops)
  // LEVELS-START
  const LEVELS = [
    "/m/0/;Atli/m/1/x;Hob/m/2/;Edmund/m/3/|crown:3||1|3>1",
    "/f/0/;Avice/f/1/;Neri/m/2/;Teddy/m/3/|bag:3||1|3>1",
    "/f/0/;Odo/m/1/;Rufus/m/2/;Nest/f/3/;Teddy/m/1/|bat:3||1|2>1",
    "/f/0/;Ida/f/1/x;Alys/f/2/;Corso/m/2/;Fulk/m/1/|crown:2 bag:3||1|4>3",
    "/f/0/;Ivo/m/1/x;Grace/f/1/;Snorri/m/2/;Maud/f/2/|crown:3 bat:2||2|3>1 2>2",
    "/f/0/;Greta/f/1/;Nest/f/1/;Vesna/f/2/;Zora/f/2/;Blanche/f/3/|crown:1 bag:3 bat:2||2|3>1 2>2",
    "/m/0/;Amice/f/1/x;Teddy/m/2/x;Radko/m/3/;Tudur/m/1/;Gilles/m/2/|crown:3 bag:5 bat:3||2|4>3 5>3",
    "/m/0/;Ida/f/1/x;Isabel/f/2/;Silas/m/3/;Lapo/m/3/;Odo/m/3/|crown:2 bag:4 bat:5|3-4|2|2>1 3>1",
    "/f/0/;Garin/m/1/x;Jory/m/1/;Jago/m/1/;Ghita/f/2/;Amice/f/3/;Milena/f/2/|crown:2 bag:5 bat:2||3|2>2 3>2 5>2",
    "/f/0/;Avice/f/1/x;Atli/m/1/;Pascoe/m/1/;Bogdan/m/2/;Madog/m/2/;Ida/f/3/|crown:4 bag:6 bat:2|2-3|3|4>1 2>2 6>1",
    "/f/0/;Tamsin/f/1/;Martin/m/2/;Vesna/f/3/;Aude/f/3/z;Maud/f/3/|crown:1 bag:2 bat:3||2|3>2 2>1",
    "/f/0/;Cedric/m/1/x;Svala/f/2/;Tessa/f/3/;Edmund/m/3/;Edith/f/3/;Jago/m/3/z|crown:2 bag:4 bat:3||3|5>2 2>1 4>1",
    "/f/0/;Teddy/m/1/x;Bertie/m/2/;Radko/m/3/;Amice/f/3/;Greta/f/1/u|crown:3 bag:4 bat:2||2|4>1 3>1",
    "/m/0/;Hilda/f/1/x;Alard/m/1/u;Alix/f/1/;Wat/m/2/;Greta/f/3/;Nest/f/3/|crown:3 bag:6 bat:3||3|2>2 3>2 6>2",
    "/m/0/;Agnes/f/1/x;Bela/f/2/;Milena/f/1/;Snorri/m/1/z;Alaric/m/1/u;Madog/m/1/|crown:2 bag:4 bat:6||3|2>1 5>2 6>2",
    "/m/0/;Isabel/f/1/x;Sir Paws/c/2/c;Maud/f/3/;Ragna/f/2/;Bogdan/m/2/|crown:3 bag:4 bat:5||2|3>1 4>1",
    "/m/0/;Joan/f/1/x;Mog/c/2/c;Cynan/m/3/;Maud/f/2/;Odo/m/1/;Gemma/f/2/|crown:2 bag:6 bat:6||3|4>3 5>3 6>2",
    "/m/0/;Radko/m/1/m;Efa/f/1/;Ragna/f/2/;Hugh/m/2/;Zora/f/3/|crown:3 bag:3 bat:2||2|3>1 2>2",
    "/f/0/;Gemma/f/1/x;Rosa/f/2/m;Jago/m/3/;Isabel/f/3/;Ivo/m/3/;Hywel/m/3/|crown:4 bag:5 bat:3||3|2>1 4>1 5>1",
    "/m/0/;Gemma/f/1/m;Pepper/c/2/c;Isabel/f/3/;Hob/m/1/;Alys/f/2/;Mabel/f/3/;Edmund/m/3/|crown:6 bag:7 bat:3||3|7>1 6>1 4>3",
    "/f/0/;Avice/f/1/x;Ulf/m/2/x;Zora/f/3/;Osric/m/3/;Alaric/m/2/;Piers/m/2/;Hilda/f/3/|crown:3 bag:5 bat:6||3|4>1 3>1 5>1",
    "/f/0/;Hilda/f/1/x;Agnes/f/2/;Serlo/m/1/z;Cadan/m/1/;Teddy/m/2/;Gemma/f/3/;Ghita/m/2/|crown:2 bag:6 bat:4|5-7|3|2>1 6>1 4>2",
    "/f/0/;Cynan/m/1/x;Edith/f/1/u;Jory/m/1/;Osric/m/2/;Efa/f/3/;Grace/f/3/;Hob/m/3/|crown:4 bag:4 bat:3||3|2>2 3>2 4>1",
    "/m/0/;Meo/m/1/x;Biscuit/c/2/c;Bice/f/3/;Teddy/m/3/;Bela/f/3/;Pascoe/m/1/;Ida/f/2/|crown:4 bag:7 bat:3||3|5>1 4>1 7>1",
    "/f/0/;Pascoe/m/1/x;Bertie/m/1/;Rollo/m/2/m;Gemma/f/2/;Neri/m/3/;Silas/m/2/;Rufus/m/3/|crown:5 bag:7 bat:2||3|5>1 2>2 7>1",
    "/m/0/;Kari/m/1/x;Teddy/m/1/;Milena/f/2/;Sigrun/f/3/;Berthe/f/3/z;Neri/m/2/u;Alaric/m/1/|crown:3 bag:3 bat:2|2-7|3|4>2 3>1 2>2",
    "/m/0/;Wat/m/1/x;Socks/c/2/c;Rufus/m/3/x;Meo/m/1/;Cynan/m/1/;Piers/m/1/;Gilles/m/1/|crown:2 bag:2 bat:7||4|4>4 5>4 6>4 7>3",
    "/m/0/;Bela/f/1/x;Alard/m/2/m;Zora/f/3/;Amice/f/3/;Pascoe/m/2/;Jago/m/3/;Neri/m/2/z|crown:3 bag:6 bat:5||4|2>1 3>1 4>1 6>1",
    "/m/0/;Bard/m/1/x;Mog/c/2/c;Hywel/m/3/;Rufus/m/1/u;Elen/f/1/;Blanche/f/1/;Osric/m/1/|crown:2 bag:6 bat:6||4|4>3 5>3 6>2 7>3",
    "/m/0/;Agnes/f/1/x;Hywel/m/2/;Radko/m/1/;Serlo/m/2/x;Gilles/m/3/;Pia/f/3/m;Nest/m/1/|crown:2 bag:3 bat:5|3-7|4|4>1 3>3 2>1 3>1",
    "/m/0/;Alard/m/1/x;Blanche/f/2/x;Osric/m/2/;Bertie/m/3/;Amice/f/3/;Prokop/m/3/;Nell/f/3/;Ghita/f/3/|crown:7 bag:8 bat:4||4|4>2 3>3 8>1 7>1",
    "/m/0/;Radko/m/1/x;Ghita/f/1/;Isabel/f/2/;Meo/m/3/;Cecily/f/2/;Snorri/m/3/;Agnes/f/3/z;Rollo/m/2/|crown:3 bag:5 bat:2||4|3>1 2>2 6>2 5>1",
    "/m/0/;Corso/m/1/x;Pia/f/2/;Davey/m/3/u;Silas/m/3/;Radko/m/3/;Ulf/m/2/;Isabel/f/1/;Vesna/f/2/|crown:2 bag:8 bat:6||4|2>1 4>1 5>1 8>1",
    "/f/0/;Atli/m/1/x;Emmot/f/2/;Ghita/f/3/;Osric/f/2/;Fulk/m/1/;Blanche/f/2/;Tibbles/c/2/c;Ivo/m/3/|crown:2 bag:2 bat:3|2-4|4|3>1 3>2 2>1 5>2",
    "/f/0/;Mabel/f/1/m;Tamsin/f/1/;Isabel/f/2/;Svala/f/2/;Maud/f/3/;Cedric/m/1/;Radko/m/2/;Martin/m/3/|crown:3 bag:5 bat:2||4|3>1 2>2 5>1 6>2",
    "/m/0/;Bela/f/1/x;Radko/m/2/u;Bard/m/2/;Bertie/m/3/;Milena/f/4/;Davey/m/4/z;Godwin/m/1/;Greta/f/2/|crown:3 bag:8 bat:4||4|5>3 4>2 3>1 8>1",
    "/f/0/;Groa/f/1/x;Zora/f/2/x;Davey/m/3/;Ebrel/f/3/;Teddy/m/4/;Sir Paws/c/4/c;Cadan/m/4/;Snorri/m/2/|crown:3 bag:6 bat:7||4|4>1 3>1 5>1 6>1",
    "/m/0/;Edmund/m/1/x;Corso/m/2/m;Cedric/m/3/;Lapo/m/4/;Madog/m/3/;Gemma/f/2/z;Emmot/f/2/;Jory/m/3/|crown:3 bag:4 bat:5|3-5|4|4>2 2>1 3>1 4>1",
    "/f/0/;Cynan/m/1/x;Biscuit/c/2/c;Rosa/f/2/;Fulk/m/1/;Bela/f/2/u;Davey/m/2/;Elen/f/3/;Pia/f/1/|crown:2 bag:7 bat:4||4|3>3 4>2 7>2 8>3",
    "/f/0/;Hywel/m/1/x;Emmot/f/1/m;Lisa/f/2/;Ida/f/3/;Jory/m/1/;Bice/f/2/;Bogdan/m/2/;Blanche/f/2/|crown:3 bag:7 bat:5||4|3>1 4>1 7>1 5>2",
    "/f/0/;Piers/m/1/x;Cynan/m/1/x;Groa/f/2/;Joan/f/2/;Serlo/m/3/;Wenna/f/2/;Ebrel/f/3/;Fulk/m/2/|crown:5 bag:6 bat:4||4|2>2 4>2 6>1 5>1",
    "/m/0/;Alix/f/1/x;Odo/m/1/;Ghita/f/2/;Alys/f/3/;Pascoe/m/3/z;Berthe/m/1/;Rufus/m/2/;Atli/m/2/|crown:3 bag:8 bat:2|2-6|4|4>2 3>1 2>2 8>1",
    "/m/0/;Avice/f/1/x;Prokop/m/1/x;Rollo/m/2/;Cecily/f/3/;Ebrel/f/4/;Orm/m/4/;Lisa/f/2/;Efa/f/3/u|crown:5 bag:6 bat:4||4|6>1 5>1 2>2 4>2",
    "/f/0/;Mabel/f/1/x;Pepper/c/2/c;Gemma/f/2/;Alaric/m/3/;Neri/m/3/;Ebrel/f/2/;Bela/f/3/;Rollo/m/4/|crown:6 bag:8 bat:4||4|4>2 3>3 6>1 8>1",
    "/m/0/;Svala/f/1/x;Radko/m/1/;Gilles/m/2/;Hugh/m/2/;Ivo/m/3/;Mabel/f/3/;Madog/m/4/m;Rollo/m/4/|crown:5 bag:7 bat:2||4|6>1 2>2 5>1 7>1",
    "/m/0/;Aude/f/1/x;Amice/f/2/x;Ulf/m/3/z;Cynan/m/4/;Mallt/f/2/;Ragna/f/2/;Ivo/m/2/;Sigrun/f/1/;Alix/f/2/u|crown:3 bag:4 bat:3|5-6|4|4>1 4>3 9>1 8>4",
    "/m/0/;Ozren/m/1/x;Edmund/m/2/x;Joan/f/2/;Sigrun/f/1/;Atli/m/2/;Gemma/f/1/;Ghita/f/1/;Jago/m/2/;Mog/c/3/c|crown:6 bag:8 bat:5||4|3>3 4>3 5>2 8>1",
    "/f/0/;Bertie/m/1/x;Svala/f/2/;Alys/f/3/;Aubin/m/3/;Hilda/f/4/;Pia/f/4/z;Madog/m/3/m;Bela/f/1/;Blanche/f/2/|crown:2 bag:7 bat:3||4|3>2 2>1 7>1 8>2",
    "/f/0/;Gilles/m/1/x;Alard/m/2/;Maud/f/3/;Corso/m/4/u;Whisk/c/2/c;Bela/f/3/x;Meo/m/4/;Rufus/m/1/;Silas/m/2/|crown:2 bag:5 bat:9||5|2>1 3>1 5>1 8>3 9>2",
    "/m/0/;Ragna/f/1/x;Agnes/f/1/m;Jago/m/1/;Osric/m/1/x;Hywel/m/1/;Alard/m/2/;Hilda/f/3/;Alys/f/4/;Edmund/f/3/|crown:9 bag:9 bat:3|7-9|5|3>2 8>2 5>2 8>2 7>2",
    "/f/0/;Tessa/f/1/x;Alard/m/2/x;Maud/f/3/;Osric/m/4/;Lisa/f/4/;Tudur/m/4/;Zora/f/3/;Hob/m/2/;Davey/m/3/|crown:3 bag:9 bat:7||5|3>1 4>1 5>1 6>1 9>1",
    "/m/0/;Groa/f/1/x;Emmot/f/1/;Mabel/f/1/;Atli/m/1/;Hilda/f/2/;Bogdan/m/3/;Hugh/m/2/z;Zora/f/3/x;Bard/m/3/|crown:6 bag:9 bat:2||5|2>2 3>2 6>1 4>2 9>1",
    "/f/0/;Jory/m/1/x;Joan/f/1/;Lisa/f/2/;Cecily/f/2/;Agnes/f/2/;Prokop/m/3/;Maud/f/1/u;Kari/m/1/;Neri/m/2/|crown:3 bag:6 bat:2||5|3>1 2>2 6>1 7>2 8>2",
    "/f/0/;Ragna/f/1/x;Bard/m/2/;Lisa/f/3/;Elen/m/2/;Pepper/c/3/c;Hugh/m/2/;Bogdan/m/3/;Isabel/f/1/;Ida/f/2/|crown:2 bag:3 bat:4|2-4|5|3>1 3>2 2>1 3>1 8>2",
    "/m/0/;Sigrun/f/1/x;Pascoe/m/2/;Alix/f/3/;Garin/m/3/;Martin/m/4/m;Elen/f/1/;Rufus/m/2/x;Osric/m/3/;Milena/f/1/|crown:2 bag:6 bat:9||5|2>1 3>1 4>1 5>1 9>2",
    "/f/0/;Bela/f/1/x;Kari/m/1/;Odo/m/1/;Berthe/f/2/;Hugh/m/1/;Cecily/f/2/;Wenna/f/3/;Alard/m/3/z;Elen/f/3/u|crown:6 bag:6 bat:2||5|2>2 3>2 7>2 6>1 5>2",
    "/f/0/;Emmot/f/1/x;Mallt/f/2/x;Hugh/m/2/;Martin/m/3/;Prokop/m/4/;Aubin/m/1/;Gemma/f/2/;Ida/f/2/;Tibbles/c/3/c|crown:7 bag:9 bat:4||5|4>2 3>3 7>1 6>2 9>1",
    "/m/0/;Emmot/f/1/x;Ivo/m/2/x;Martin/m/3/m;Pia/f/4/;Hywel/m/4/z;Serlo/m/2/;Ragna/f/1/;Piers/f/1/;Pascoe/m/2/|crown:4 bag:4 bat:3|7-8|5|4>3 6>4 9>1 7>4 9>4",
    "/m/0/;Ozren/m/1/x;Pudding/c/2/c;Teddy/m/3/;Alix/f/4/;Jory/m/4/;Odo/m/3/;Gilles/m/3/;Mallt/f/4/;Lisa/f/4/u|crown:3 bag:7 bat:8||5|3>1 4>1 5>1 6>1 7>1",
    "/f/0/;Milena/f/1/x;Ulf/m/1/x;Hattie/f/2/;Wat/m/3/;Alix/f/3/m;Edmund/m/4/;Berthe/f/2/;Garin/m/3/;Alard/m/4/|crown:7 bag:9 bat:4||5|5>1 2>2 4>2 7>1 9>1"
  ];
  // LEVELS-END
  const levels = () => LEVELS.map((p, i) => unpack(p, { id: 'k' + (i + 1), no: i + 1 }));
  // ink: drops you may spend. Easy two spare, Normal one, Hard none; the first trees always one spare at least
  const inkFor = (min, diff, no) => min + (diff === 0 ? 2 : diff === 2 ? (no && no <= 5 ? 1 : 0) : 1);

  // ---- Succession rush and the daily tree: made on the spot
  function rushSpec(seed, i) {
    const r = K.rng('ik-rush:' + seed + ':' + i), em = i < 2 ? [r.pick(KINDS)] : i < 6 ? r.shuffle(KINDS.slice()).slice(0, 2) : KINDS.slice();
    const f = {}; if (i >= 4 && r() < 0.5) f[r.pick(['x', 'u', 'c', 'm', 'z'])] = 1;
    return { seed: 'ik-r:' + seed + ':' + i, n: i < 3 ? 5 : 6, k: i < 3 ? 1 : i < 8 ? 1 + (r() < 0.5 ? 1 : 0) : 2, em: KINDS.filter(k => em.includes(k)), f, deep: 3, tries: 12, judge: 3, enough: 6, moved: 1 };
  }
  const rushGen = (seed, i) => makeGen(rushSpec(seed, i));
  function dailySpec(day) {
    const r = K.rng('ik-day:' + day), f = {};
    r.shuffle(['x', 'u', 'c', 'm', 'z']).slice(0, 2).forEach(c => { f[c] = 1; });
    return { seed: 'ik-d:' + day, n: 8, k: 3, em: KINDS.slice(), f, tw: r() < 0.3 ? 1 : 0, deep: 3, tries: 10, judge: 5, enough: 9, moved: 2 };
  }
  function* dailyGen(day) {
    for (let a = 0; a < 5; a++) { const L = yield* makeGen(Object.assign(dailySpec(day), a ? { seed: 'ik-d:' + day + ':' + a } : {})); if (L) return unpack(pack(L), { id: 'day:' + day }); }
    return null;
  }

  // =========================================================================
  // What is kept: s: { id: stars as bits (1 won, 2 fewest drops, 4 fewest without undo) }, at: trees open,
  // d: { day: drops }, r: best rush, e (an old endless best) kept as it was
  // =========================================================================
  function clean(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const o = { at: Math.max(1, Math.min(LEVELS.length || 60, Math.floor(raw.at) || 1)), s: {}, d: {}, r: Math.max(0, Math.min(9999, Math.floor(raw.r) || 0)), e: Math.max(0, Math.floor(raw.e) || 0) };
    const ids = /^k(\d{1,3})$/;
    Object.keys(raw.s || {}).forEach(k => { const m = ids.exec(k); if (m && +m[1] >= 1 && +m[1] <= (LEVELS.length || 60)) { const v = raw.s[k] | 0; if (v > 0 && v < 8) o.s[k] = v; } });
    Object.keys(raw.d || {}).forEach(k => { if (/^\d{4}-\d\d-\d\d$/.test(k) && raw.d[k] > 0) o.d[k] = Math.min(99, raw.d[k] | 0); });
    return o;
  }
  function merge(a, b) {
    const o = { at: Math.max(a.at, b.at), s: Object.assign({}, a.s), d: Object.assign({}, a.d), r: Math.max(a.r, b.r), e: Math.max(a.e, b.e) };
    Object.keys(b.s).forEach(k => { o.s[k] = (o.s[k] || 0) | b.s[k]; });
    Object.keys(b.d).forEach(k => { o.d[k] = Math.min(o.d[k] || 99, b.d[k]); });
    return o;
  }
  const starsOf = bits => (bits & 1 ? 1 : 0) + (bits & 2 ? 1 : 0) + (bits & 4 ? 1 : 0);

  const Game = { KINDS, DEEP, FLAGS, ok, shape, heirOf, heirs, twin, block, carried, move, reach, goalOf, same, sound, search, searchGen, run, makeGen, make, pack, unpack, play, LEVELS, levels, inkFor, rushSpec, rushGen, dailySpec, dailyGen, clean, merge, starsOf, NAMES };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  Cade.loadCSS('indentkingdom.css');
  const ID = 'indentkingdom';
  const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, "DejaVu Serif", serif';
  // the family roll keeps its own vellum, ink and gold in both themes
  const ART = { ink: '#3b2a1b', faint: '#8a7558', red: '#a7321f', gold: '#d9a531', glow: '#f6d77a', line: '#6d5636', lane: 'rgba(120,90,50,.07)' };
  // the three things, as paths on 24 × 24
  const EMB = {
    crown: { fill: '#e2b33a', line: '#6b4a10', d: ['M3.2 17.2 2.4 7.6l5 4.1L12 4.4l4.6 7.3 5-4.1-.8 9.6z', 'M3.4 18.3h17.2v2.6H3.4z'], dots: [[2.4, 7, 1.5], [12, 3.8, 1.6], [21.6, 7, 1.5]] },
    bag: { fill: '#a87a48', line: '#4a2e12', d: ['M8.6 5.2c1.2 1 5.6 1 6.8 0l-1.6 3.1c4 1.6 6.4 5.2 6 8.6-.4 3.1-3.3 4.6-7.8 4.6s-7.4-1.5-7.8-4.6c-.4-3.4 2-7 6-8.6z'], band: 'M9.4 8.6h5.2', coin: [12, 15.4, 3.2] },
    bat: { fill: '#4a2c55', line: '#170a1c', d: ['M12 6.6c1 0 1.5 1.8 1.5 5.7s-.6 6.9-1.5 6.9-1.5-3-1.5-6.9.5-5.7 1.5-5.7z', 'M10.6 10.6C8.4 6 3.2 4.6 2.4 7.6c-.8 3.2 3.3 5.4 8.2 5.2z', 'M13.4 10.6c2.2-4.6 7.4-6 8.2-3 .8 3.2-3.3 5.4-8.2 5.2z', 'M10.6 13.6c-3.8.1-6.6 2.4-5.6 5 .9 2.3 4.2.6 5.7-3z', 'M13.4 13.6c3.8.1 6.6 2.4 5.6 5-.9 2.3-4.2.6-5.7-3z'], eyes: [[11.2, 8.4, 0.7], [12.8, 8.4, 0.7]] }
  };
  const P2D = {};
  // one thing: solid, or a dashed outline (the place where it should go)
  function emb(g, k, x, y, size, o) {
    const e = EMB[k], s = size / 24;
    if (!P2D[k]) P2D[k] = e.d.map(p => new Path2D(p));
    g.save(); g.translate(x, y); if (o && o.rot) g.rotate(o.rot); if (o && o.sx) g.scale(o.sx, o.sy || 1); g.translate(-size / 2, -size / 2); g.scale(s, s);
    g.lineJoin = 'round';
    if (o && o.ghost) {
      g.globalAlpha *= o.alpha == null ? 0.85 : o.alpha;
      P2D[k].forEach(p => { g.fillStyle = 'rgba(255,248,230,.6)'; g.fill(p); g.setLineDash([2.6, 1.8]); g.strokeStyle = o.ghost; g.lineWidth = 2; g.stroke(p); g.setLineDash([]); });
      g.restore(); return;
    }
    g.lineWidth = 1.3;
    P2D[k].forEach(p => { g.fillStyle = e.fill; g.fill(p); g.strokeStyle = e.line; g.stroke(p); });
    (e.dots || []).forEach(q => { g.beginPath(); g.arc(q[0], q[1], q[2], 0, 7); g.fillStyle = '#c0392b'; g.fill(); g.strokeStyle = e.line; g.lineWidth = 0.9; g.stroke(); });
    (e.eyes || []).forEach(q => { g.beginPath(); g.arc(q[0], q[1], q[2], 0, 7); g.fillStyle = '#ff5a4a'; g.fill(); });
    if (e.band) { g.strokeStyle = e.line; g.lineWidth = 1.4; g.lineCap = 'round'; g.stroke(new Path2D(e.band)); }
    if (e.coin) { g.beginPath(); g.arc(e.coin[0], e.coin[1], e.coin[2], 0, 7); g.fillStyle = '#f1cf5a'; g.fill(); g.strokeStyle = '#7a5a10'; g.lineWidth = 0.9; g.stroke(); }
    g.restore();
  }

  // ---- faces, from parts: the same face for the same name; the mood shows what they hold
  const SKIN = ['#f2cfac', '#e6b68e', '#d39a6c', '#b27a4c', '#8a5a36', '#f6dcc4', '#c98f62', '#6e4528'];
  const HAIR = ['#2a1b12', '#4b2e1a', '#7a4b26', '#a8662e', '#c9a25c', '#d9d2c4', '#8e8a84', '#3a2a22'];
  const CLOTH = [['#2c4f8f', '#a7321f'], ['#a7321f', '#c4952b'], ['#56662a', '#c4952b'], ['#2c4f8f', '#c4952b'], ['#5b3a6e', '#c4952b'], ['#7a4b26', '#d8c9a3'], ['#3b5f5a', '#a7321f'], ['#2c4f8f', '#d8c9a3']];
  const FUR = [['#e09a4a', '#b8682a'], ['#8e8a84', '#55524e'], ['#2b2522', '#11100f'], ['#f2ead8', '#c9b9a0']];
  const faceCache = new Map();
  // mood: 'c' crown (proud), 'b' bag (pale), 'v' bat (green), in any mix
  function face(row, seed, px, mood) {
    const key = seed + '|' + px + '|' + mood + '|' + 'xzucm'.split('').filter(c => row[c]).join('');
    if (faceCache.has(key)) return faceCache.get(key);
    const S = Math.ceil(px) + 2, cv = document.createElement('canvas'); cv.width = cv.height = S;
    const g = cv.getContext('2d'), h = K.hash(seed), pick = (list, sh) => list[(h >>> sh) % list.length];
    g.translate(S / 2, S / 2); g.scale((S / 2 - 1) / 12, (S / 2 - 1) / 12);
    const green = mood.includes('v'), pale = mood.includes('b'), proud = mood.includes('c');
    let skin = pick(SKIN, 3);
    if (green) skin = K.mix(skin, '#7fbf5a', 0.62); else if (pale) skin = K.mix(skin, '#e8eef4', 0.55);
    const hair = pick(HAIR, 7), cloth = pick(CLOTH, 11), f = row.s === 'f', style = (h >>> 15) % 6, beard = !f && ((h >>> 19) % 3);
    g.beginPath(); g.arc(0, 0, 11.6, 0, 7); g.fillStyle = proud ? '#fbeab0' : green ? '#e2edd2' : '#efe2bf'; g.fill();
    g.save(); g.beginPath(); g.arc(0, 0, 11, 0, 7); g.clip();
    if (row.c) {                                                                   // a cat
      const fur = pick(FUR, 5);
      g.fillStyle = cloth[0]; g.beginPath(); g.ellipse(0, 13, 11, 7, 0, 0, 7); g.fill();
      g.fillStyle = fur[0];
      g.beginPath(); g.moveTo(-7.4, -2); g.lineTo(-6.4, -10); g.lineTo(-1.8, -6); g.closePath(); g.moveTo(7.4, -2); g.lineTo(6.4, -10); g.lineTo(1.8, -6); g.closePath(); g.fill();
      g.beginPath(); g.ellipse(0, 0.6, 7.6, 6.6, 0, 0, 7); g.fill();
      g.fillStyle = '#f3b9b0'; g.beginPath(); g.moveTo(-5.8, -3); g.lineTo(-5.4, -8); g.lineTo(-3, -5.6); g.closePath(); g.moveTo(5.8, -3); g.lineTo(5.4, -8); g.lineTo(3, -5.6); g.closePath(); g.fill();
      g.fillStyle = fur[1]; g.fillRect(-1, -6, 2, 3); g.fillRect(-3.6, -5.6, 1.4, 2.4); g.fillRect(2.2, -5.6, 1.4, 2.4);
      g.fillStyle = green ? '#3a7a2a' : '#7ac35a'; g.beginPath(); g.ellipse(-2.8, -0.2, 1.4, 1.7, 0, 0, 7); g.ellipse(2.8, -0.2, 1.4, 1.7, 0, 0, 7); g.fill();
      g.fillStyle = '#111'; g.fillRect(-3, -1.4, 0.5, 2.4); g.fillRect(2.6, -1.4, 0.5, 2.4);
      g.fillStyle = '#d47a7a'; g.beginPath(); g.moveTo(-1, 2); g.lineTo(1, 2); g.lineTo(0, 3); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(30,20,10,.6)'; g.lineWidth = 0.35; g.beginPath(); [-1, 1].forEach(s => { g.moveTo(s * 2, 3); g.lineTo(s * 8, 2); g.moveTo(s * 2, 3.4); g.lineTo(s * 8, 4.2); }); g.stroke();
      g.strokeStyle = '#4a2a1a'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-1.4, 3.8); g.quadraticCurveTo(0, proud ? 5.2 : 4.2, 1.4, 3.8); g.stroke();
    } else {
      g.fillStyle = cloth[0]; g.beginPath(); g.ellipse(0, 13, 11, 7, 0, 0, 7); g.fill();
      g.fillStyle = cloth[1]; g.fillRect(-1.2, 6.5, 2.4, 6);
      const nun = row.u, back = !nun && f && (style === 0 || style === 1 || style === 4);
      if (nun) { g.fillStyle = '#1d1d24'; g.beginPath(); g.ellipse(0, 1.6, 8.4, 10.2, 0, 0, 7); g.fill(); g.fillStyle = '#f4f1ea'; g.beginPath(); g.ellipse(0, 1.2, 6.2, 7.4, 0, 0, 7); g.fill(); }
      if (back) { g.fillStyle = hair; g.beginPath(); g.ellipse(0, 2, 6.6, 8.4, 0, 0, 7); g.fill(); }
      g.fillStyle = skin; g.beginPath(); g.ellipse(0, 0.4, 4.6, 5.6, 0, 0, 7); g.fill(); g.fillRect(-1.6, 4.6, 3.2, 2.4);
      if (!nun) {
        g.fillStyle = hair;
        if (!f && style === 1) { g.beginPath(); g.ellipse(-4.3, -0.8, 1.3, 2.4, 0.2, 0, 7); g.ellipse(4.3, -0.8, 1.3, 2.4, -0.2, 0, 7); g.fill(); }
        else { g.beginPath(); g.ellipse(0, -3.4, 5.1, 3.1, 0, Math.PI, 0); g.lineTo(5.1, -1.6); g.quadraticCurveTo(0, -4.4 + (style % 2), -5.1, -1.6); g.closePath(); g.fill(); }
        if (f && style === 4) { g.beginPath(); g.arc(0, -7.6, 2.4, 0, 7); g.fill(); }
        if (beard === 1) { g.beginPath(); g.moveTo(-4.4, 1); g.quadraticCurveTo(-4, 7.4, 0, 7.8); g.quadraticCurveTo(4, 7.4, 4.4, 1); g.quadraticCurveTo(2.4, 4.6, 0, 4.4); g.quadraticCurveTo(-2.4, 4.6, -4.4, 1); g.fill(); }
        if (beard === 2) { g.beginPath(); g.moveTo(-3, 2.6); g.quadraticCurveTo(0, 1.6, 3, 2.6); g.quadraticCurveTo(0, 3.6, -3, 2.6); g.fill(); }
      }
      // eyes and mouth: proud, pale or sick
      g.fillStyle = '#2a1a10';
      if (proud && !pale && !green) { g.strokeStyle = '#2a1a10'; g.lineWidth = 0.7; g.beginPath(); g.arc(-1.8, 0.2, 0.9, Math.PI * 1.1, Math.PI * 1.9); g.moveTo(2.7, 0.2); g.arc(1.8, 0.2, 0.9, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
      else { g.beginPath(); g.arc(-1.8, -0.2, pale ? 0.8 : 0.62, 0, 7); g.arc(1.8, -0.2, pale ? 0.8 : 0.62, 0, 7); g.fill(); }
      g.strokeStyle = '#7a2b1f'; g.lineWidth = 0.75; g.beginPath();
      if (green) { g.moveTo(-1.8, 3.1); g.quadraticCurveTo(-0.9, 2.4, 0, 3.1); g.quadraticCurveTo(0.9, 3.8, 1.8, 3.1); g.stroke(); }
      else if (pale) { g.fillStyle = '#5a2015'; g.beginPath(); g.ellipse(0, 3.1, 0.9, 1.15, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(120,180,230,.9)'; g.beginPath(); g.ellipse(4.2, -2.2, 0.8, 1.2, 0, 0, 7); g.fill(); }
      else if (proud) { g.moveTo(-1.9, 2.5); g.quadraticCurveTo(0, 4.6, 1.9, 2.5); g.stroke(); }
      else { g.moveTo(-1.1, 2.9); g.quadraticCurveTo(0, 3.4, 1.1, 2.9); g.stroke(); }
      if (!green) { g.fillStyle = proud ? 'rgba(226,110,90,.45)' : 'rgba(214,110,90,.25)'; g.beginPath(); g.arc(-2.9, 1.7, 1, 0, 7); g.arc(2.9, 1.7, 1, 0, 7); g.fill(); }
      if (row.m) {                                                                     // the masked child
        g.fillStyle = '#16131a'; g.beginPath(); g.moveTo(-5.4, -1.8); g.quadraticCurveTo(0, -3, 5.4, -1.8); g.lineTo(5, 1.2); g.quadraticCurveTo(2.6, 1.8, 0, 0.6); g.quadraticCurveTo(-2.6, 1.8, -5, 1.2); g.closePath(); g.fill();
        g.fillStyle = '#f5e9cf'; g.beginPath(); g.ellipse(-2, -0.4, 1, 0.7, 0, 0, 7); g.ellipse(2, -0.4, 1, 0.7, 0, 0, 7); g.fill();
        g.fillStyle = '#16131a'; g.beginPath(); g.arc(-2, -0.4, 0.45, 0, 7); g.arc(2, -0.4, 0.45, 0, 7); g.fill();
      }
    }
    g.restore();
    g.beginPath(); g.arc(0, 0, 11.3, 0, 7); g.lineWidth = 1.3; g.strokeStyle = proud ? '#b98a1f' : green ? '#4f7a32' : '#6d5636'; g.stroke();
    if (row.x) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(214,226,236,.66)'; g.fillRect(-12, -12, 24, 24); g.globalCompositeOperation = 'source-over'; }
    faceCache.set(key, cv);
    if (faceCache.size > 300) faceCache.delete(faceCache.keys().next().value);
    return cv;
  }
  // the vellum: fibers and stains, made once for each size
  function vellum(w, h, k) {
    const cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
    const g = cv.getContext('2d'), r = K.rng('vellum'); g.scale(k, k);
    const base = g.createLinearGradient(0, 0, w, h); base.addColorStop(0, '#f6eacd'); base.addColorStop(1, '#ecdab2');
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, rad = 20 + r() * 90, gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(176,138,80,' + (0.03 + r() * 0.04) + ')'); gr.addColorStop(1, 'rgba(176,138,80,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    g.strokeStyle = 'rgba(120,90,50,.06)'; g.lineWidth = 0.6;
    for (let i = 0; i < w * h / 1100; i++) { const x = r() * w, y = r() * h, l = 4 + r() * 14, a = r() * 0.6 - 0.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.4, w / 2, h / 2, Math.max(w, h) * 0.8); v.addColorStop(0, 'rgba(90,60,20,0)'); v.addColorStop(1, 'rgba(90,60,20,.16)');
    g.fillStyle = v; g.fillRect(0, 0, w, h);
    return cv;
  }
  const DROP = '<svg viewBox="0 0 12 16" aria-hidden="true"><path d="M6 1C4 5 1.5 7.6 1.5 10.4a4.5 4.5 0 0 0 9 0C10.5 7.6 8 5 6 1z"/></svg>';
  // first time a person of a kind is on the board: one short line
  const NEWS = { x: 'Ghosts get nothing', t: 'Twins move together', z: 'Chained: can’t be moved', u: 'Nobody can be a nun’s child', c: 'The bat never lands on the cat', m: 'The crown passes the masked child' };

  function open() {
    const today = K.dayKey();
    const F = K.panel({
      id: ID, title: '🤴 Indent Kingdom', game: true, sound: true, size: [460, 720],
      html: `
        <div class="ck-stats ik-stats">
          <div class="ck-stat"><span class="ck-k" data-k="a"></span><b class="ck-v" data-v="a"></b></div>
          <div class="ck-stat ik-inkbox"><span class="ck-k">Ink</span><b class="ck-v ik-ink" data-v="ink" role="img"></b></div>
          <div class="ck-stat"><span class="ck-k" data-k="c"></span><b class="ck-v" data-v="c"></b></div>
        </div>
        <div class="ck-stage ik-stage"><canvas class="ck-hold" role="img"></canvas></div>
        <div class="ck-bar ik-bar">
          <button class="ck-tool" data-act="undo">${K.icon('undo')}Undo</button>
          <button class="ck-tool" data-act="again">${K.icon('restart')}Restart</button>
        </div>`,
      head: [{ id: 'levels', icon: 'grid', title: 'Trees', run: () => trees() }, { id: 'settings', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        G && G.kind !== 'level' ? { label: 'Back to tree ' + curNo(), icon: 'left', run: () => startLevel(curNo()) } : null,
        { label: 'Succession rush', icon: 'bolt', run: () => startRush() },
        { label: D.state.d[today] ? 'Daily tree: done' : 'Daily tree', icon: 'calendar', run: () => startDaily() },
        '-'],
      help: `<p><b>Drag a person</b> left or right. Everyone under them comes along.</p>
        <p><b>Crown</b>: the top one of the nearest generation. <b>Bag</b>: the bottom one. <b>Bat</b>: skips a generation. Tap them above the tree to watch.</p>
        <p>Fill every pale outline. Each drop costs ink; Undo gives it back. Fewest drops, no Undo: three stars.</p>
        <p>Ghosts and nuns get nothing, and nobody sits under a nun. The crown passes the masked child, the bat the cat. Chains don’t move; twins move together.</p>
        <p>Keys: ↑ ↓ pick a person, ← → or Tab move them, U undo, R restart.</p>`,
      layout, save,
      back: () => (sel > 0 ? (sel = -1, kick(), true) : false),
      keys(k, e) {
        if (!G) return false;
        const n = G.L.rows.length;
        if (k === 'ArrowUp' || k === 'ArrowDown') { sel = sel < 1 ? (k === 'ArrowUp' ? n - 1 : 1) : K.clamp(sel + (k === 'ArrowUp' ? -1 : 1), 1, n - 1); kick(); return true; }
        if (k === 'Tab' || k === 'ArrowRight' || k === 'ArrowLeft') { if (sel < 1) { sel = 1; kick(); return true; } const dir = k === 'ArrowLeft' || (k === 'Tab' && e && e.shiftKey) ? -1 : 1; step1(sel, dir); return true; }
        if (k === 'Enter' && G.won) { next(); return true; }
        const act = { u: 'undo', undo: 'undo', r: 'again' }[k];
        if (act) { acts[act](); return true; }
        return false;
      }
    });
    if (!F) return;

    const LV = Game.levels(), MAX = LV.length;
    const D = F.follow(K.data(ID, { clean: Game.clean, merge: Game.merge }), () => { if (G) hud(); });
    const P = K.prefs(ID, { game: null, diff: 1 });
    const C = F.canvas(F.q('canvas')), LOOP = F.loop(frame, false);
    let G = null, geo = null, bg = null, bgKey = '', sel = -1, drag = null, scan = null, combo = 0, rushT = null, gen = null;
    let ax = [], toks = [], fx = [], shake = 0, shakeRow = {}, glow = 0, settle = 0;

    // ---- which tree
    const curNo = () => Math.min(D.state.at, MAX);
    function startLevel(no, was) { no = K.clamp(no | 0, 1, MAX); setUp({ kind: 'level', L: LV[no - 1], id: LV[no - 1].id, no }, was); }
    function setUp(o, was) {
      stopGen(); F.unsheet();
      if (rushT && o.kind !== 'rush') rushT = null;
      G = { kind: o.kind, L: o.L, id: o.id, no: o.no || 0, day: o.day || '', d: o.L.d.slice(), past: [], clean: true, won: false };
      G.ink = Game.inkFor(G.L.min, P.diff, G.no);
      if (was && Array.isArray(was.past)) for (const m of was.past) { const nd = Array.isArray(m) && Game.move(G.L, G.d, m[0], m[1]); if (!nd) break; G.past.push({ i: m[0], v: m[1], d: G.d }); G.d = nd; }
      if (was && was.dirty) G.clean = false;
      if (G.past.length > G.ink) { G.d = G.L.d.slice(); G.past = []; }
      sel = -1; drag = null; scan = null; combo = 0; fx = []; shakeRow = {};
      layout(true);
      toks = G.L.em.map((e, k) => ({ k: e.k, row: -2, path: null, t: 1 }));
      placeTokens(true);
      hud(); save(); coachNow(); kick();
    }
    // a short line for what is new on this tree, once each
    function coachNow() {
      if (G.kind === 'rush') { F.coach('Quick: every right tree adds time', 'rush', { at: 'top' }); return; }
      if (G.no === 1) { F.coach('Drag a person left or right', 'drag'); if (F.q('.ck-coach') && !F.q('.ck-coach.top')) { G.pad = 52; layout(true); } }
      const L = G.L, here = 'xzucm'.split('').filter(c => L.rows.some((r, i) => i && r[c] && !(c === 'x' && i === 1 && G.no < 7)));
      if (L.tw.length) here.unshift('t');
      const fresh = here.find(c => !P['seen' + c]);
      if (fresh && G.no >= 7) { F.coach(NEWS[fresh], 'new-' + fresh); P.set('seen' + fresh, 1); G.pad = 52; layout(true); return; }
      if (G.no !== 1) F.coach.done();
      // a thing seen for the first time: its law plays by itself
      const k = Game.KINDS.find(x => L.em.some(e => e.k === x) && !P['law' + x]);
      if (k) { P.set('law' + k, 1); F.later(() => showLaw(k), 500); }
    }
    function save() {
      if (!G) return;
      P.set('game', G.won || G.kind === 'rush' ? null : { kind: G.kind, no: G.no, day: G.day, past: G.past.map(m => [m.i, m.v]), dirty: !G.clean });
    }
    const now = () => Game.heirs(G.L, shown());
    const shown = () => (drag && drag.nd ? drag.nd : G.d);
    const goal = () => Game.goalOf(G.L);
    const inkLeft = () => G.ink - G.past.length;
    const solved = d => Game.same(Game.heirs(G.L, d || G.d), goal());

    // ---- the board's measures
    function layout(fresh) {
      const w = F.w ? C.el.parentNode.clientWidth : 0, H = C.el.parentNode.clientHeight;
      if (!w || !H || !G) return;
      C.size(w, H);
      const h = H - (G.pad || 0);                                                     // room kept free for a line of help at the bottom
      const n = G.L.rows.length, hasBag = G.L.em.some(e => e.k === 'bag');
      const headH = K.clamp(h * 0.06, 22, 40), footH = hasBag ? headH : 8;
      const rowH = Math.min(h > 500 ? 84 : 66, (h - headH - footH - 6) / n);
      const pr0 = Math.min(rowH * 0.33, 27);
      const x0 = 10 + pr0 * 1.9, step = K.clamp((w - x0 - pr0 - 96) / Game.DEEP, 26, 62);
      const pr = Math.max(10, Math.min(pr0, step * 0.46));
      // the tree a little above the middle; the laws just over it
      const spare = Math.max(0, h - headH - footH - rowH * n), top = headH + spare * 0.4;
      geo = { w, h: H, n, rowH, pr, x0, step, top, headH, footH, headY: top - headH * 0.55 };
      if (fresh || ax.length !== n) ax = G.d.map(v => X(v));
      const key = w + 'x' + H + 'x' + C.k;
      if (bgKey !== key) { bg = vellum(w, H, C.k || 1); bgKey = key; }
      kick();
    }
    const X = v => geo.x0 + v * geo.step;
    const Y = i => geo.top + i * geo.rowH + geo.rowH / 2;
    const slot = (k, i) => {                                                          // where a thing sits on a person
      const x = i >= 0 ? ax[i] : ax[0], y = Y(Math.max(0, i)), r = geo.pr;
      if (k === 'crown') return [x, y - r * 0.98];
      if (k === 'bag') return [x + r * 0.95, y + r * 0.5];
      return [x - r * 1.05, y - r * 0.45];
    };
    const hitRow = y => { if (!geo) return -1; const i = Math.floor((y - geo.top) / geo.rowH); return i >= 1 && i < geo.n ? i : -1; };

    // ---- the things: they run down the family lines to their heirs
    function placeTokens(at) {
      const h = now(), sh = Game.shape(shown());
      toks.forEach((t, k) => {
        const to = h[k] < 0 ? 0 : h[k];
        if (t.row === to) return;
        if (at || t.row < 0 || K.still()) { t.row = to; t.path = null; t.t = 1; return; }
        // up from where it is to the first common forebear, then down
        const up = [], down = [];
        const anc = new Set(); for (let p = to; p >= 0; p = sh.par[p]) anc.add(p);
        let a = t.row; while (a >= 0 && !anc.has(a)) { up.push(a); a = sh.par[a]; }
        for (let p = to; p >= 0 && p !== a; p = sh.par[p]) down.unshift(p);
        const via = up.slice(1).concat(a >= 0 ? [a] : []).concat(down.slice(0, -1));
        t.from = t.pos || slot(t.k, t.row); t.path = via; t.row = to; t.t = 0; t.dur = Math.min(0.5, 0.14 + via.length * 0.07);
      });
      kick();
    }
    function tokenPos(t) {
      const end = slot(t.k, t.row);
      if (!t.path || t.t >= 1) return end;
      const pts = [t.from].concat(t.path.map(i => [ax[i], Y(i)])).concat([end]);
      let len = 0; const seg = []; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); len += l; }
      const e = t.t < 0.5 ? 2 * t.t * t.t : 1 - Math.pow(-2 * t.t + 2, 2) / 2;
      let at = e * len;
      for (let i = 0; i < seg.length; i++) { if (at <= seg[i] || i === seg.length - 1) { const q = seg[i] ? Math.min(1, at / seg[i]) : 1; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * q, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * q - Math.sin(q * Math.PI) * geo.pr * 0.5]; } at -= seg[i]; }
      return end;
    }

    // ---- the finger on a row
    F.off(K.drag(C.el, {
      down(p) {
        if (!G || G.won) return false;
        if (scan) { scan = null; kick(); }
        // a tap on a thing above the tree plays its law
        const law = lawAt(p.x, p.y); if (law) { showLaw(law); return false; }
        const i = hitRow(p.y); if (i < 1) return false;
        const d0 = G.d.slice();
        drag = { i, x0: p.x, d0, nd: null, v: d0[i], rows: Game.carried(G.L, d0, i), no: null, warned: false };
        F.play('pick', { up: -2 }); sel = -1; kick();
      },
      move(p) {
        if (!drag) return;
        const L = G.L, d0 = drag.d0, i = drag.i;
        let want = K.clamp(d0[i] + Math.round(p.dx / geo.step), 1, Game.DEEP), got = d0[i], nd = null, why = {};
        if (want !== d0[i] && inkLeft() <= 0) { drag.no = 'ink'; want = d0[i]; }
        for (let v = want; v !== d0[i]; v += v > d0[i] ? -1 : 1) { const w = {}; const m = Game.move(L, d0, i, v, w); if (m) { got = v; nd = m; break; } if (!why.no) why.no = w.no; }
        if (want !== d0[i] && !nd && why.no) drag.no = why.no;
        if (got !== drag.v) {
          drag.v = got; drag.nd = nd;
          F.play('tick', { up: (4 - got) * 2 }); placeTokens();
          if (nd && solved(nd)) F.play('ring', { up: 7, loud: 0.5 });
        }
        // the block follows the finger; it holds back where it can't go
        const free = drag.no === 'exile' || (drag.no === 'ink' && !drag.nd) ? 0.12 : 1;
        drag.dx = (got !== d0[i] ? X(got) - X(d0[i]) + (p.dx - (X(got) - X(d0[i]))) * 0.35 : p.dx * (free < 1 ? free : 0.35));
        if ((drag.no === 'exile' || drag.no === 'ink') && !drag.warned && Math.abs(p.dx) > geo.step * 0.5) {
          drag.warned = true; F.play('thud'); shakeRow[drag.no === 'exile' ? chainedIn(drag.rows) : i] = 0.35;
          if (drag.no === 'ink') inkShake();
        }
        kick();
      },
      up(p) {
        if (!drag) return;
        const dr = drag; drag = null;
        if (!p.moved) { nudge(dr.i); kick(); return; }
        if (dr.nd) commit(dr.i, dr.v, dr.d0, dr.nd); else { if (dr.no === 'nun' || dr.no === 'edge') F.play('thud', { loud: 0.6 }); placeTokens(); }
        kick();
      },
      cancel() { if (drag) { drag = null; placeTokens(); kick(); } }
    }));
    const chainedIn = rows => rows.find(q => G.L.rows[q].z) || rows[0];
    function nudge(i) { shakeRow[i] = 0.28; const r = Game.reach(G.L, G.d, i); if (!r.length) F.play('thud', { loud: 0.5 }); kick(); }
    function inkShake() { const b = F.q('.ik-inkbox'); b.classList.remove('ik-shake'); void b.offsetWidth; b.classList.add('ik-shake'); }
    // one step with the keys
    function step1(i, dir) {
      if (!G || G.won) return;
      if (inkLeft() <= 0) { inkShake(); F.play('thud'); return; }
      const why = {}, nd = Game.move(G.L, G.d, i, G.d[i] + dir, why);
      if (!nd) { shakeRow[why.no === 'exile' ? chainedIn(Game.carried(G.L, G.d, i)) : i] = 0.3; F.play('thud'); kick(); return; }
      commit(i, G.d[i] + dir, G.d.slice(), nd);
    }
    function commit(i, v, d0, nd) {
      const before = goal().filter((x, k) => x === Game.heirs(G.L, d0)[k]).length;
      G.past.push({ i, v, d: d0 }); G.d = nd; F.coach.done();
      const h = Game.heirs(G.L, nd), right = goal().filter((x, k) => x === h[k]).length;
      combo = right > before ? combo + 1 : 0;
      F.play('put', { up: combo * 2 });
      Game.carried(G.L, nd, i).forEach(q => puff(ax[q], Y(q)));
      placeTokens(); hud(); save();
      if (solved()) win();
      else if (inkLeft() <= 0) { F.later(() => { if (G && !G.won && inkLeft() <= 0) { F.play('bad'); shake = 0.3; hiliteUndo(); if (G.kind !== 'rush') F.flash('Out of ink', 900, 0.08); kick(); if (G.kind === 'rush') F.later(() => { if (G && G.kind === 'rush' && !G.won) acts.again(); }, 380); } }, 260); }
    }
    function hiliteUndo() { const b = F.q('[data-act="undo"]'); b.classList.remove('ik-pulse'); void b.offsetWidth; b.classList.add('ik-pulse'); }
    function puff(x, y) { if (K.still()) return; for (let q = 0; q < 6; q++) fx.push({ x: x + (Math.random() - 0.5) * geo.pr, y: y + geo.pr * 0.8, vx: (Math.random() - 0.5) * 60, vy: -10 - Math.random() * 30, t: 0, life: 0.45, c: 'rgba(120,95,60,.5)', r: 2 + Math.random() * 2 }); }
    function sparkle(x, y, c) { if (K.still()) return; for (let q = 0; q < 12; q++) { const a = q / 12 * 6.28; fx.push({ x, y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, t: 0, life: 0.55, c, r: 2.2 }); } }

    const acts = {
      undo() {
        if (!G || G.won || !G.past.length) return;
        const m = G.past.pop(); G.d = m.d; G.clean = false; combo = 0;
        F.play('slide', { up: -3 }); placeTokens(); hud(); save(); kick();
      },
      again() {
        if (!G || G.won) return;
        if (G.past.length) { G.clean = false; G.d = G.L.d.slice(); G.past = []; combo = 0; F.play('slide', { up: -6 }); placeTokens(); hud(); save(); kick(); }
      }
    };
    F.acts(acts);

    // ---- won
    function win() {
      G.won = true; glow = 0.001; F.play('ring'); F.later(() => F.play('win'), 160);
      toks.forEach(t => { const p = slot(t.k, t.row); sparkle(p[0], p[1], ART.glow); });
      if (G.kind === 'rush') return rushNext();
      const stars = 1 + (G.past.length <= G.L.min ? 1 : 0) + (G.past.length <= G.L.min && G.clean ? 1 : 0);
      const bits = 1 | (stars >= 2 ? 2 : 0) | (stars >= 3 ? 4 : 0);
      if (G.kind === 'level') {
        const old = D.state.s[G.id] || 0; D.state.s[G.id] = old | bits;
        if (G.no >= D.state.at && G.no < MAX) D.state.at = G.no + 1;
        D.save();
      }
      if (G.kind === 'daily') { const was = D.state.d[G.day]; if (!was || G.past.length < was) D.state.d[G.day] = G.past.length; D.save(); K.daily(ID, K.plural(G.past.length, 'drop'), { day: G.day }); }
      save(); hud();
      F.later(() => {
        if (!G || !G.won) return;
        if (G.kind === 'daily') {
          const st = K.streak(D.state.d, today);
          F.result({ title: 'Daily tree', stars, rows: [['Drops', String(G.past.length)], ['Streak', K.plural(st.cur, 'day')]], party: stars === 3, buttons: [{ label: 'Trees', go: true, run: () => startLevel(curNo()) }] });
          return;
        }
        const last = G.no >= MAX;
        F.result({ title: 'Tree ' + G.no, stars, rows: [['Drops', String(G.past.length)], ['Fewest', String(G.L.min)]], party: stars === 3,
          buttons: [{ label: 'Again', icon: 'restart', run: () => startLevel(G.no) }, last ? { label: 'Rush', icon: 'bolt', go: true, run: () => startRush() } : { label: 'Next', icon: 'next', go: true, run: () => next() }] });
      }, K.still() ? 200 : 700);
    }
    function next() { if (!G) return; if (G.kind === 'level' && G.no < MAX) startLevel(G.no + 1); else if (G.kind === 'level') startRush(); else startLevel(curNo()); }

    // ---- Succession rush: 90 seconds, one small tree after another; each right one adds time
    function startRush() {
      const seed = K.uid();
      rushT = { seed, i: 0, left: 90, score: 0, end: false, last: performance.now() };
      rushLoad();
    }
    // the trees are made a little at a time, the next one while this one is played
    function rushMake(i, done) {
      const seed = rushT.seed, it = Game.rushGen(seed, i), own = rushT;
      const go = () => {
        if (rushT !== own) return;
        const t0 = performance.now(); let r;
        do { r = it.next(); } while (!r.done && performance.now() - t0 < 6);
        if (!r.done) { F.later(go, 0); return; }
        done(r.value ? Game.unpack(Game.pack(r.value)) : null);
      };
      go();
    }
    function rushLoad() {
      const own = rushT, i = own.i;
      const show = L => {
        if (rushT !== own || own.end) return;
        if (!L) { own.i++; return rushLoad(); }
        setUp({ kind: 'rush', L, id: 'rush' }); rushT = own; own.last = performance.now();
        G.ink = L.min + 1; hud(); kick();
        own.ready = null; rushMake(i + 1, L2 => { own.ready = [i + 1, L2]; });
      };
      if (own.ready && own.ready[0] === i) show(own.ready[1]); else rushMake(i, show);
    }
    function rushNext() {
      rushT.score++; const add = Math.max(2, 7 - rushT.i * 0.5);
      rushT.left += add; F.flash('+' + Math.round(add) + ' s', 600, 0.12);
      rushT.i++; hud();
      F.later(() => { if (rushT && !rushT.end) rushLoad(); }, K.still() ? 120 : 420);
    }
    function rushTick() {
      if (!rushT || rushT.end || G.kind !== 'rush') return;
      const t = performance.now(), dt = Math.min(0.25, (t - rushT.last) / 1000); rushT.last = t;
      if (F.busy) return;
      rushT.left -= dt;
      if (rushT.left <= 0) { rushT.left = 0; rushT.end = true; rushOver(); }
      hudTime();
    }
    F.every(rushTick, 200);
    function rushOver() {
      const best = rushT.score > D.state.r; if (best) { D.state.r = rushT.score; D.save(); }
      F.play(best ? 'win' : 'lose'); G.won = true; save();
      F.result({ title: 'Succession rush', rows: [['Crowned', String(rushT.score), best && rushT.score > 0], ['Best', String(D.state.r)]], party: best && rushT.score > 0,
        buttons: [{ label: 'Trees', run: () => startLevel(curNo()) }, { label: 'Again', icon: 'restart', go: true, run: () => startRush() }] });
    }

    // ---- the daily tree: made on the spot, a little at a time
    function stopGen() { if (gen) { F.stop(gen.t); gen = null; } }
    function startDaily(was) {
      stopGen();
      const it = Game.dailyGen(today); gen = { t: 0 };
      const go = () => {
        const t0 = performance.now(); let r;
        do { r = it.next(); } while (!r.done && performance.now() - t0 < 8);
        if (!r.done) { gen.t = F.later(go, 0); return; }
        gen = null;
        if (!r.value) { F.flash('No daily tree today', 1500); return; }
        setUp({ kind: 'daily', L: r.value, id: r.value.id, day: today }, was);
      };
      go();
    }

    // ---- the laws above the tree: tap one to watch where it looks
    const lawSpots = () => {
      const have = G.L.em.map(e => e.k), o = [], s = Math.min(geo.headH * 0.62, 24);
      if (have.includes('crown')) o.push({ k: 'crown', x: X(1), y: geo.headY, s, dir: 1 });
      if (have.includes('bat')) o.push({ k: 'bat', x: X(2), y: geo.headY, s, dir: 1 });
      if (have.includes('bag')) o.push({ k: 'bag', x: X(1), y: Y(geo.n - 1) + geo.rowH / 2 + geo.footH * 0.5, s, dir: -1 });
      return o;
    };
    const lawAt = (x, y) => { const h = lawSpots().find(o => Math.abs(x - o.x) < 26 && Math.abs(y - o.y) < 22); return h ? h.k : null; };
    function showLaw(k) {
      if (!G) return;
      const d = shown(), n = d.length, list = [];
      const order = k === 'bag' ? Array.from({ length: n - 1 }, (x, i) => n - 1 - i) : Array.from({ length: n - 1 }, (x, i) => i + 1);
      let found = -1;
      for (let g = k === 'bat' ? 2 : 1; g <= Game.DEEP && found < 0; g++) for (const i of order) if (d[i] === g) { const okk = Game.ok(k, G.L.rows[i]); list.push([i, okk]); if (okk) { found = i; break; } }
      scan = { k, list, t: 0, per: K.still() ? 0.001 : 0.32 }; scan.end = K.still() ? 1.4 : scan.per * (list.length + 2.2);
      F.play('tick'); kick();
    }

    // ---- the picture
    function kick() { LOOP.start(); }
    function frame(dt) {
      if (!G || !geo) { LOOP.stop(); return; }
      let busy = false;
      const d = shown(), still = K.still();
      for (let i = 0; i < geo.n; i++) {
        let tx = X(d[i]);
        if (drag && drag.rows.includes(i)) tx = X(drag.d0[i]) + (drag.dx || 0);
        const k = drag && drag.rows.includes(i) ? 1 : still ? 1 : 1 - Math.pow(0.0005, dt);
        const nx = ax[i] + (tx - ax[i]) * k; if (Math.abs(nx - tx) > 0.3) busy = true; ax[i] = Math.abs(nx - tx) < 0.3 ? tx : nx;
      }
      toks.forEach(t => { if (t.path && t.t < 1) { t.t = Math.min(1, t.t + dt / t.dur); busy = true; if (t.t >= 1) arrived(t); } });
      fx = fx.filter(p => { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; return p.t < p.life; }); if (fx.length) busy = true;
      Object.keys(shakeRow).forEach(i => { shakeRow[i] -= dt; if (shakeRow[i] <= 0) delete shakeRow[i]; else busy = true; });
      if (shake > 0) { shake -= dt; busy = true; }
      if (glow > 0 && glow < 1) { glow = Math.min(1, glow + dt * 1.6); busy = true; }
      if (scan) { scan.t += dt; busy = true; if (scan.t > scan.end) scan = null; }
      if (drag) busy = true;
      draw();
      if (!busy) LOOP.stop();
    }
    function arrived(t) {
      t.path = null;
      const k = toks.indexOf(t), g = goal()[k];
      if (t.row === g && g > 0) { const p = slot(t.k, t.row); sparkle(p[0], p[1], t.k === 'bat' ? '#b18ad0' : ART.glow); F.play(t.k === 'crown' ? 'star' : t.k === 'bag' ? 'coin' : 'flip', { up: combo * 2 }); }
    }
    // the empty throne the family comes down from
    function throne(g, x, y, r) {
      g.save(); g.translate(x, y); const u = r / 12;
      g.lineJoin = 'round'; g.lineWidth = 1.2; g.strokeStyle = '#5a3a12';
      g.fillStyle = '#b8862e'; g.beginPath(); g.moveTo(-8 * u, 10 * u); g.lineTo(-8 * u, -8 * u); g.quadraticCurveTo(-8 * u, -13 * u, -4 * u, -12 * u); g.lineTo(0, -15 * u); g.lineTo(4 * u, -12 * u); g.quadraticCurveTo(8 * u, -13 * u, 8 * u, -8 * u); g.lineTo(8 * u, 10 * u); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#8e2a22'; K.rr(g, -5.5 * u, -9 * u, 11 * u, 13 * u, 2.5 * u); g.fill();
      g.fillStyle = '#c99a3a'; g.fillRect(-10 * u, 3 * u, 20 * u, 4 * u); g.strokeRect(-10 * u, 3 * u, 20 * u, 4 * u);
      g.fillStyle = '#a5262a'; K.rr(g, -8 * u, 0, 16 * u, 4 * u, 2 * u); g.fill();
      g.fillStyle = '#f1cf5a'; g.beginPath(); g.arc(0, -15 * u, 1.6 * u, 0, 7); g.fill();
      g.restore();
    }
    function draw() {
      const g = C.clear(), { w, h, pr, rowH } = geo, d = shown(), L = G.L, sh = Game.shape(d), hs = now(), gl = goal();
      g.save();
      if (shake > 0 && !K.still()) g.translate(Math.sin(shake * 70) * 4 * shake / 0.3, 0);
      g.drawImage(bg, 0, 0, w, h);
      // the generations: faint lanes
      for (let v = 1; v <= Game.DEEP; v++) { if (v % 2) { g.fillStyle = ART.lane; g.fillRect(X(v) - geo.step / 2, geo.top - 4, geo.step, geo.rowH * geo.n + 8); } }
      // the laws
      lawSpots().forEach(o => {
        const on = scan && scan.k === o.k, b = on ? 1 + 0.1 * Math.sin(scan.t * 18) : 1;
        emb(g, o.k, o.x, o.y, o.s * b);
        g.strokeStyle = ART.line; g.fillStyle = ART.line; g.lineWidth = 1.6; g.lineCap = 'round';
        const ay = o.y + o.dir * (o.s * 0.62), tip = ay + o.dir * 7;
        g.beginPath(); g.moveTo(o.x + o.s * 0.62 + 4, o.y - o.dir * 4); g.lineTo(o.x + o.s * 0.62 + 4, o.y + o.dir * 6); g.stroke();
        g.beginPath(); g.moveTo(o.x + o.s * 0.62 + 0.5, o.y + o.dir * 3); g.lineTo(o.x + o.s * 0.62 + 4, o.y + o.dir * 7.5); g.lineTo(o.x + o.s * 0.62 + 7.5, o.y + o.dir * 3); g.stroke();
        void ay; void tip;
      });
      // the lines of the family
      g.lineWidth = 1.6; g.strokeStyle = ART.line; g.lineCap = 'round';
      for (let i = 1; i < geo.n; i++) {
        const p = sh.par[i], px = ax[p], py = Y(p) + pr * (p ? 0.95 : 1.05), cx = ax[i] - pr, cy = Y(i);
        g.beginPath(); g.moveTo(px, py);
        if (Math.abs(cx + pr - px) < 2) g.lineTo(px, cy - pr);
        else { const r = Math.min(10, Math.abs(cx - px) * 0.5, Math.abs(cy - py) * 0.5); g.lineTo(px, cy - r); g.quadraticCurveTo(px, cy, px + Math.sign(cx - px) * r, cy); g.lineTo(cx, cy); }
        g.stroke();
      }
      // twins: a cord
      L.tw.forEach(([a, b]) => { g.strokeStyle = '#a7321f'; g.lineWidth = 2; g.setLineDash([3, 3]); g.beginPath(); const x1 = ax[a] + pr * 0.95, x2 = ax[b] + pr * 0.95; g.moveTo(x1, Y(a) + pr * 0.4); g.bezierCurveTo(x1 + pr * 1.2, Y(a) + rowH * 0.4, x2 + pr * 1.2, Y(b) - rowH * 0.4, x2, Y(b) - pr * 0.4); g.stroke(); g.setLineDash([]); });
      // the scan of a law: the thing itself walks down (or up) its generation and stops at the first who may have it
      if (scan) {
        const spot = lawSpots().find(o => o.k === scan.k), pts = [spot ? [spot.x, spot.y] : [X(1), geo.headY]].concat(scan.list.map(([i]) => [ax[i], Y(i)]));
        const u = Math.min(scan.t / scan.per, pts.length - 1), at = Math.floor(u), f = u - at, A = pts[at], B2 = pts[Math.min(at + 1, pts.length - 1)];
        scan.list.forEach(([i, okk], q) => {
          if (q + 1 > u + 0.05) return;
          const x = ax[i], y = Y(i);
          g.lineWidth = 3; g.strokeStyle = okk ? 'rgba(217,165,49,.95)' : 'rgba(120,100,80,.55)';
          g.beginPath(); g.arc(x, y, pr + 5, 0, 7); g.stroke();
          if (!okk) { g.lineWidth = 2.6; g.beginPath(); g.moveTo(x - pr * 0.45, y - pr * 0.45); g.lineTo(x + pr * 0.45, y + pr * 0.45); g.moveTo(x + pr * 0.45, y - pr * 0.45); g.lineTo(x - pr * 0.45, y + pr * 0.45); g.stroke(); }
        });
        scan.cur = [A[0] + (B2[0] - A[0]) * f, A[1] + (B2[1] - A[1]) * f];
      }
      // the people
      const mood = i => { let m = ''; toks.forEach((t, k) => { if (hs[k] === i && (!t.path || t.t > 0.85)) m += t.k === 'crown' ? 'c' : t.k === 'bag' ? 'b' : 'v'; }); return m; };
      for (let i = 0; i < geo.n; i++) {
        const r = L.rows[i], y = Y(i);
        let x = ax[i]; if (shakeRow[i]) x += Math.sin(shakeRow[i] * 60) * 4;
        const lifted = drag && drag.rows.includes(i), rad = i ? pr : pr * 1.08;
        const want = gl.map((x2, k) => (x2 === i ? k : -1)).filter(k => k >= 0), happy = want.length && want.every(k => hs[k] === i);
        if (i === sel && !lifted) { g.fillStyle = 'rgba(44,79,143,.10)'; g.fillRect(4, y - rowH / 2 + 1, w - 8, rowH - 2); }
        if (happy) { g.fillStyle = 'rgba(246,215,122,' + (0.32 + 0.2 * (G.won ? glow : 0)) + ')'; g.beginPath(); g.arc(x, y, rad + 7, 0, 7); g.fill(); }
        if (lifted) { g.fillStyle = 'rgba(60,40,20,.16)'; g.beginPath(); g.ellipse(x + 3, y + rad + 3, rad, rad * 0.3, 0, 0, 7); g.fill(); }
        if (!i) { throne(g, x, y, rad); continue; }
        const fc = face(r, L.tw.some(t => t.includes(i)) ? 'twin:' + L.rows[L.tw.find(t => t.includes(i))[0]].n : r.n + ':' + i, Math.round(rad * 2 * (C.k || 1)), i ? mood(i) : '');
        g.globalAlpha = r.x ? 0.75 : 1;
        g.drawImage(fc, x - rad - 1 / (C.k || 1), y - rad - (lifted ? 2 : 0) - 1 / (C.k || 1), rad * 2 + 2 / (C.k || 1), rad * 2 + 2 / (C.k || 1));
        g.globalAlpha = 1;
        if (r.z) {                                                                  // chains to the margin
          g.strokeStyle = '#5b5550'; g.lineWidth = 2;
          for (let q = 0; q < 4; q++) { const cx2 = x - rad - 6 - q * 7; g.beginPath(); g.ellipse(cx2, y + rad * 0.55, 3.6, 2.2, 0, 0, 7); g.stroke(); }
          g.fillStyle = '#5b5550'; g.fillRect(x - rad * 0.55, y + rad * 0.35, rad * 0.7, rad * 0.55); g.beginPath(); g.arc(x - rad * 0.2, y + rad * 0.35, rad * 0.22, Math.PI, 0); g.stroke();
        }
        if (i) {
          g.font = (r.x ? 'italic ' : '') + '600 ' + Math.round(K.clamp(rowH * 0.27, 12, 16)) + 'px ' + SERIF; g.textBaseline = 'middle'; g.textAlign = 'left';
          g.fillStyle = r.x ? 'rgba(59,42,27,.5)' : ART.ink;
          g.fillText(r.n, x + rad + Math.max(8, rad * 0.75), y + 1);
        }
        // where things should go: pale outlines
        want.forEach(k => { const t = toks[k]; if (hs[k] === i && !(t.path && t.t < 1)) return; const s2 = slot(t.k, i), sz = pr * (t.k === 'crown' ? 1.1 : 1);
          g.fillStyle = 'rgba(255,250,236,.75)'; g.beginPath(); g.arc(s2[0], s2[1], sz * 0.58, 0, 7); g.fill();
          emb(g, t.k, s2[0], s2[1], sz, { ghost: '#7a5f3c', alpha: 1 }); });
      }
      // the things themselves
      toks.forEach((t, k) => {
        const p = t.pos = tokenPos(t), on = hs[k] === gl[k] && !(t.path && t.t < 1), sz = pr * (t.k === 'crown' ? 1.05 : 0.95);
        if (on) { g.fillStyle = 'rgba(255,236,160,.55)'; g.beginPath(); g.arc(p[0], p[1], sz * 0.75, 0, 7); g.fill(); }
        const flap = t.k === 'bat' && t.path && t.t < 1 ? { sx: 1, sy: 0.6 + 0.4 * Math.abs(Math.sin(t.t * 30)) } : null;
        emb(g, t.k, p[0], p[1], sz, flap);
        if (t.row === 0) { g.fillStyle = 'rgba(246,234,205,.45)'; g.beginPath(); g.arc(p[0], p[1], sz * 0.6, 0, 7); g.fill(); }
      });
      if (scan && scan.cur) { g.fillStyle = 'rgba(255,240,180,.7)'; g.beginPath(); g.arc(scan.cur[0], scan.cur[1], pr * 0.75, 0, 7); g.fill(); emb(g, scan.k, scan.cur[0], scan.cur[1], pr * 1.15); }
      fx.forEach(p => { g.globalAlpha = 1 - p.t / p.life; g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); });
      g.globalAlpha = 1;
      g.restore();
    }

    // ---- the bar on top
    function hud() {
      if (!G) return;
      const a = F.q('[data-v="a"]'), ka = F.q('[data-k="a"]'), c = F.q('[data-v="c"]'), kc = F.q('[data-k="c"]');
      if (G.kind === 'rush') { ka.textContent = 'Time'; hudTime(); kc.textContent = 'Crowned'; c.textContent = rushT ? rushT.score + (D.state.r ? ' / ' + D.state.r : '') : '0'; }
      else if (G.kind === 'daily') { ka.textContent = 'Daily'; a.textContent = G.day.slice(5).replace('-', '/'); kc.textContent = 'Streak'; c.textContent = String(K.streak(D.state.d, today).cur); }
      else { ka.textContent = 'Tree'; a.textContent = G.no + ' / ' + MAX; kc.textContent = 'Best'; c.innerHTML = D.state.s[G.id] ? K.stars(Game.starsOf(D.state.s[G.id])) : '–'; }
      const left = inkLeft(), ink = F.q('[data-v="ink"]');
      ink.innerHTML = Array.from({ length: G.ink }, (x, i) => DROP.replace('<svg', '<svg class="' + (i < left ? 'on' : '') + '"')).join('');
      ink.setAttribute('aria-label', left + ' of ' + G.ink + ' drops of ink left');
      F.q('[data-act="undo"]').disabled = !G.past.length || G.won;
      F.q('[data-act="again"]').disabled = !G.past.length || G.won;
      C.el.setAttribute('aria-label', G.L.rows.map((r, i) => (i ? r.n : 'Old king') + ' generation ' + G.d[i]).join(', '));
    }
    function hudTime() { if (G && G.kind === 'rush' && rushT) { const a = F.q('[data-v="a"]'); a.textContent = K.clock(Math.ceil(rushT.left) * 1000); a.classList.toggle('ik-low', rushT.left < 10); } }

    // ---- sheets
    function trees() {
      const cells = LV.map((L, i) => {
        const no = i + 1, s = Game.starsOf(D.state.s[L.id] || 0), open2 = no <= D.state.at;
        return `<button class="ck-cell ik-cell${s ? ' done' : ''}" data-no="${no}" ${open2 ? '' : 'disabled'} ${G && G.kind === 'level' && G.no === no ? 'aria-current="true"' : ''}><b>${no}</b>${s ? K.stars(s) : ''}</button>`;
      }).join('');
      const s = F.sheet({ title: 'Trees', full: true, html: `<div class="ck-btns ik-modes"><button class="ck-b go" data-m="rush">${K.icon('bolt')}Succession rush${D.state.r ? ' · ' + D.state.r : ''}</button><button class="ck-b" data-m="daily">${K.icon('calendar')}Daily tree${D.state.d[today] ? ' ✓' : ''}</button></div><div class="ck-cells ik-cells">${cells}</div>` });
      s.body.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.m === 'rush') { s.close(); startRush(); } else if (b.dataset.m === 'daily') { s.close(); startDaily(); }
        else if (b.dataset.no) { s.close(); startLevel(+b.dataset.no); }
      });
    }
    function settings() {
      const s = F.sheet({ title: 'Settings', html: '<div class="ck-fields ik-set"></div>', buttons: [{ label: 'Start over', no: true, run: () => { startOver(); return false; } }, { label: 'Done', go: true }] });
      const box = s.q('.ik-set');
      box.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => F.setSound(v) }));
      const lab = K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, 'Difficulty')]);
      lab.append(K.seg({ options: [[0, 'Easy'], [1, 'Normal'], [2, 'Hard']], value: P.diff, onChange: v => { P.set('diff', +v); if (G && G.kind === 'level' && !G.won) { G.ink = Game.inkFor(G.L.min, P.diff, G.no); if (G.past.length > G.ink) { G.d = G.L.d.slice(); G.past = []; placeTokens(); } hud(); } } }));
      box.append(lab);
    }
    function startOver() {
      F.confirm({ title: 'Start over?', text: 'All stars and bests go.', ok: 'Start over', no: true }).then(yes => {
        if (!yes) return;
        D.state = Game.clean({}); D.save(); P.set('game', null); F.unsheet(); startLevel(1);
      });
    }

    F.peek = () => ({ G, geo, drag: !!drag, busy: LOOP.on, rush: rushT, heirs: G ? now() : null, goal: G ? goal() : null, ink: G ? inkLeft() : 0, reach: i => Game.reach(G.L, G.d, i), wins: (i, v) => { const nd = Game.move(G.L, G.d, i, v); return !!nd && solved(nd); },
      // a point on the page: row i at depth v (the middle of its portrait)
      at: (i, v) => { const r = C.el.getBoundingClientRect(); return [r.left + X(v == null ? G.d[i] : v), r.top + Y(i)]; } });

    // ---- go on where it was left
    const was = P.game;
    if (was && was.kind === 'daily' && was.day === today) startDaily(was);
    else if (was && was.kind === 'level' && was.no >= 1 && was.no <= D.state.at && was.no <= MAX) startLevel(was.no, was);
    else startLevel(curNo());
  }

  Cade.registerWidget({
    name: 'Indent Kingdom',
    description: 'Drag the rows of a royal family tree in and out until the crown, the money bag and the bat land on the right heirs',
    icon: '🤴',
    tags: 'game,puzzle,outline,family tree,logic,drag,daily,indent,inheritance,royal,levels,rush',
    open
  });
})();
