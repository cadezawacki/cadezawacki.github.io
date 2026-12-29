/* Borrowed Time — a race to unearth a buried relic. Tap a tile: your digger walks there and digs. Walking and digging cost
 * hours; whoever has spent the fewest hours always goes next (a tie: whoever got there last). A lifted tile shows earth with
 * 0–3 shards (the closer the relic, the more) or the piece of the relic drawing that lies there. Hold to dig carefully: one
 * hour more, the piece stays whole (2 points); a quick dig cracks it (1 point). Most points when the relic is out wins.
 * Things on the time track go to whoever reaches them first: a mule, a lamp, a telegram, rain.
 * 30 digs, an endless run, a daily dig, two at one device. Rules and rivals need no page: node borrowedtime.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // Relics: where their pieces lie in their own upright drawing ('#' a piece)
  // =========================================================================
  const RELICS = {
    shield: { n: 'Shield', m: ['##', '##'] },
    sword: { n: 'Sword', m: ['####'] },
    spear: { n: 'Spear', m: ['#####'] },
    amphora: { n: 'Amphora', m: ['##', '##', '##'] },
    mask: { n: 'Mask', m: ['###', '###', '.#.'] },
    torc: { n: 'Torc', m: ['###', '#.#', '###'] },
    ship: { n: 'Ship', m: ['..#..', '#####'] },
    crown: { n: 'Crown', m: ['#.#.#', '#####'] },
    serpent: { n: 'Serpent', m: ['##..', '.##.', '..##'] },
    horn: { n: 'Horn', m: ['#...', '####'] },
    hilt: { n: 'Sword hilt', m: ['##'] },
    blade: { n: 'Sword blade', m: ['###'] },
    boot: { n: 'Old boot', m: ['#.', '##'], junk: 1 },
    kettle: { n: 'Tin kettle', m: ['##'], junk: 1 }
  };
  const cellsOf = kind => { const o = []; RELICS[kind].m.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') o.push([x, y]); })); return o; };
  const sizeOf = (kind, rot) => { const m = RELICS[kind].m, w = m[0].length, h = m.length; return rot % 2 ? [h, w] : [w, h]; };
  function turnCell(kind, rot, cx, cy) {
    const m = RELICS[kind].m, w = m[0].length, h = m.length;
    return rot === 1 ? [h - 1 - cy, cx] : rot === 2 ? [w - 1 - cx, h - 1 - cy] : rot === 3 ? [cy, w - 1 - cx] : [cx, cy];
  }
  // the board tiles of each piece of a relic lying at x, y, turned rot quarters clockwise
  const lay = (kind, rot, x, y, bw) => cellsOf(kind).map(c => { const t = turnCell(kind, rot, c[0], c[1]); return (y + t[1]) * bw + x + t[0]; });

  // the rivals: who they are is how they dig
  const RIVALS = {
    meg: { n: 'Meg', ch: 'mad' },          // digs like mad: the cheapest tile, never careful
    dobbs: { n: 'Dobbs', ch: 'follow' },   // stays close to you
    hollis: { n: 'Hollis', ch: 'edge' }    // works the edges first, careful
  };
  const TOKENS = { mule: 'Mule', lamp: 'Lamp', tele: 'Telegram', rain: 'Rain' };
  const SOIL = ['', 'sand', 'clay', 'rock'];
  const LVL = ['Relaxed', 'Normal', 'Sharp'];

  // =========================================================================
  // The digs: each brings one new thing
  // =========================================================================
  const L = (w, h, rel, riv, o) => Object.assign({ w, h, rel, riv, soil: 'm', tok: [], junk: [], turn: 0, river: 0, fog: 0, near: 0, end: 0 }, o);
  const LEVELS = [
    L(5, 5, ['shield'], ['meg'], { soil: 's', easy: 1 }),
    L(5, 6, ['sword'], ['meg'], { soil: 's', easy: 1 }),
    L(5, 6, ['amphora'], ['meg'], { easy: 1 }),
    L(6, 7, ['mask', 'sword'], ['dobbs'], { end: 18 }),
    L(6, 7, ['sword', 'shield'], ['dobbs'], { turn: 1, end: 18 }),
    L(6, 8, ['torc', 'amphora'], ['hollis'], { end: 20 }),
    L(6, 8, ['amphora', 'sword', 'shield'], ['meg'], { turn: 1, tok: ['mule'], end: 20 }),
    L(6, 8, ['crown', 'shield'], ['dobbs'], { soil: 'r', tok: ['lamp', 'mule'], end: 22 }),
    L(7, 8, ['ship', 'sword', 'shield'], ['meg', 'dobbs'], { end: 20 }),
    L(7, 8, ['serpent', 'shield', 'spear'], ['hollis'], { turn: 1, tok: ['tele'], end: 22 }),
    L(7, 8, ['mask', 'amphora', 'sword'], ['meg', 'dobbs'], { turn: 1, tok: ['rain', 'mule'], end: 22 }),
    L(7, 9, ['ship', 'torc'], ['hollis'], { soil: 'r', tok: ['lamp'], end: 24 }),
    L(7, 8, ['amphora', 'shield', 'sword'], ['dobbs'], { junk: ['boot'], end: 22 }),
    L(7, 8, ['sword', 'mask', 'shield'], ['meg'], { turn: 1, river: 1, end: 22 }),
    L(7, 8, ['serpent', 'sword', 'shield'], ['dobbs', 'hollis'], { near: 1, tok: ['tele', 'mule'], end: 24 }),
    L(7, 8, ['mask', 'amphora', 'spear'], ['meg', 'dobbs'], { fog: 1, end: 22 }),
    L(7, 9, ['hilt', 'blade', 'amphora', 'shield'], ['dobbs', 'hollis'], { turn: 1, tok: ['tele'], end: 24 }),
    L(7, 9, ['crown', 'sword', 'shield'], ['meg', 'dobbs', 'hollis'], { tok: ['mule', 'lamp'], end: 24 }),
    L(7, 9, ['ship', 'shield', 'sword'], ['meg', 'dobbs'], { soil: 'r', tok: ['rain', 'mule', 'tele'], end: 26 }),
    L(7, 9, ['horn', 'amphora', 'shield'], ['hollis', 'meg'], { turn: 1, junk: ['kettle'], tok: ['lamp'], end: 24 }),
    L(7, 9, ['shield', 'amphora', 'sword'], ['dobbs', 'meg'], { river: 1, tok: ['mule'], end: 24 }),
    L(7, 9, ['torc', 'spear', 'shield'], ['meg', 'hollis'], { fog: 1, tok: ['tele'], end: 24 }),
    L(7, 9, ['crown', 'sword', 'amphora'], ['dobbs', 'hollis'], { turn: 1, soil: 'r', tok: ['mule', 'lamp', 'rain', 'tele'], end: 28 }),
    L(7, 9, ['mask', 'sword', 'shield'], ['meg', 'dobbs'], { turn: 1, junk: ['boot', 'kettle'], tok: ['rain', 'lamp'], end: 24 }),
    L(7, 9, ['serpent', 'amphora', 'sword'], ['hollis', 'dobbs'], { turn: 1, river: 1, fog: 1, end: 26 }),
    L(7, 9, ['hilt', 'blade', 'shield', 'horn'], ['dobbs', 'hollis'], { turn: 1, tok: ['mule', 'rain'], end: 26 }),
    L(7, 9, ['torc', 'ship', 'sword'], ['meg', 'dobbs'], { turn: 1, tok: ['lamp', 'tele', 'rain'], end: 26 }),
    L(7, 9, ['mask', 'serpent', 'spear'], ['meg', 'dobbs', 'hollis'], { turn: 1, tok: ['tele', 'mule'], end: 26 }),
    L(7, 9, ['amphora', 'horn', 'shield'], ['meg', 'dobbs', 'hollis'], { turn: 1, soil: 'r', river: 1, fog: 1, junk: ['kettle'], tok: ['mule', 'lamp', 'tele', 'rain'], end: 28 }),
    L(7, 9, ['shield', 'serpent', 'crown', 'sword'], ['meg', 'dobbs', 'hollis'], { turn: 1, tok: ['mule', 'lamp', 'tele', 'rain'], end: 28 })
  ];
  const levelId = n => 'l' + n;

  // a dig of the endless run (k = 0, 1, …) or of the daily: drawn from the seed, growing with k
  function freeSpec(seed, k) {
    const r = K.rng('bt-free:' + seed + ':' + k);
    const big = ['shield', 'sword', 'amphora', 'mask', 'torc', 'ship', 'crown', 'serpent', 'horn', 'spear'];
    const rel = r.shuffle(big.slice()).slice(0, k < 1 ? 2 : 3);
    const riv = r.shuffle(['meg', 'dobbs', 'hollis']).slice(0, Math.min(3, 1 + Math.floor(k / 3) + (r() < 0.3 ? 1 : 0)));
    const tok = r.shuffle(Object.keys(TOKENS)).slice(0, r.int(4));
    return L(k < 1 ? 6 : 7, k < 1 ? 8 : 9, rel, riv, { turn: k > 0 ? 1 : 0, soil: r.pick(['s', 'm', 'm', 'r']), tok, river: k > 2 && r() < 0.3 ? 1 : 0, fog: k > 3 && r() < 0.25 ? 1 : 0, junk: k > 2 && r() < 0.3 ? [r.pick(['boot', 'kettle'])] : [], near: r() < 0.15 ? 1 : 0, end: 20 + Math.min(8, k) });
  }
  const dailySpec = day => freeSpec('day:' + day, 5);

  // =========================================================================
  // A dig from its description. S: { w, h, n, soil[], water[] (2: a bridge), R[] relics, pc[] piece per tile,
  //   sh[] shards, D[][] steps between tiles (n: the camp), P[] players, tk[] the track, dug[], cr[], log[] }
  // =========================================================================
  function build(spec, seed, o) {
    o = o || {};
    const r = K.rng('bt2:' + seed), w = spec.w, h = spec.h, n = w * h;
    const S = { v: 2, seed: String(seed), w, h, n, end: spec.end | 0, turn: spec.turn ? 1 : 0, fog: spec.fog ? 1 : 0, lvl: K.clamp(o.lvl == null ? 1 : o.lvl | 0, 0, 2),
      soil: [], water: new Array(n).fill(0), R: [], pc: new Array(n).fill(null), sh: new Array(n).fill(0), P: [], tk: [], dug: new Array(n).fill(0), cr: new Array(n).fill(0), log: [], seq: 0, over: false };
    const xy = i => [i % w, (i / w) | 0];
    // the ground: sand, clay and rock in patches
    const mix = { s: [0.1, 0], m: [0.32, 0.1], r: [0.35, 0.32] }[spec.soil] || [0.32, 0.1];
    const seeds = []; for (let k = 0; k < Math.round(n / 7); k++) seeds.push([r() * w, r() * h, r()]);
    for (let i = 0; i < n; i++) {
      const [x, y] = xy(i); let best = 1e9, v = 0;
      seeds.forEach(s => { const d = Math.hypot(s[0] - x - 0.5, s[1] - y - 0.5); if (d < best) { best = d; v = s[2]; } });
      S.soil.push(v < mix[1] ? 3 : v < mix[0] + mix[1] ? 2 : 1);
    }
    // a river across, with two bridges
    if (spec.river) {
      const ry = 2 + r.int(Math.max(1, h - 5)), b1 = r.int(w), b2 = (b1 + 2 + r.int(Math.max(1, w - 3))) % w;
      for (let x = 0; x < w; x++) S.water[ry * w + x] = x === b1 || x === b2 ? 2 : 1;
    }
    S.D = paths(S);
    // the relics, then the junk; a placement where every piece is on dry ground and nothing overlaps
    const free = i => !S.water[i] && !S.pc[i];
    const kinds = spec.rel.concat(spec.junk || []);
    kinds.forEach((kind, ri) => {
      const junk = !!RELICS[kind].junk;
      for (let tries = 0; tries < 600; tries++) {
        const rot = spec.turn || junk ? r.int(4) : 0, sz = sizeOf(kind, rot);
        if (sz[0] > w || sz[1] > h) continue;
        const x = r.int(w - sz[0] + 1), y = r.int(h - sz[1] + 1), cells = lay(kind, rot, x, y, w);
        if (!cells.every(free)) continue;
        if (spec.easy && Math.min.apply(null, cells.map(c => S.D[n][c])) > 3 + tries / 100) continue;
        if (spec.near && ri === 1 && !cells.some(c => S.R[0].cells.some(d => cheb(S, c, d) === 1))) continue;
        // a decoy lies within reach of the shards of a relic, so that they lie
        if (junk && tries < 400 && !cells.some(c => S.R.some(q => q.cells.some(d => { const e = cheb(S, c, d); return e >= 2 && e <= 3; })))) continue;
        S.R.push({ kind, rot, x, y, cells, junk });
        cells.forEach((c, k) => { S.pc[c] = { r: S.R.length - 1, k }; });
        break;
      }
    });
    if (!S.R.some(q => !q.junk)) throw new Error('no room for the relic');
    for (let i = 0; i < n; i++) if (!S.pc[i] && !S.water[i]) { let d = 9; S.R.forEach(q => q.cells.forEach(c => { d = Math.min(d, cheb(S, i, c)); })); S.sh[i] = d <= 3 ? 4 - d : 0; }
    // the players: people first (they go first at the start), then the rivals
    const people = o.two ? [['Red', 0], ['Blue', 1]] : [['You', 0]];
    people.forEach(p => S.P.push({ n: p[0], hum: 1, look: p[1], ch: '', t: 0, at: -1, arr: 0, pts: 0, whole: 0, digs: 0, tok: {}, know: [] }));
    (o.two ? [] : spec.riv).forEach((id, k) => S.P.push({ n: RIVALS[id].n, id, hum: 0, look: { dobbs: 1, meg: 2, hollis: 3 }[id], ch: RIVALS[id].ch, t: 0, at: -1, arr: 0, pts: 0, whole: 0, digs: 0, tok: {}, know: [] }));
    S.P.forEach((p, i) => { p.arr = S.P.length - i; });
    S.seq = S.P.length;
    // the track: whoever passes an hour first takes what lies there
    const tl = spec.tok || [];
    if (tl.length) { let at = 2 + r.int(2); for (let k = 0; at < 70; k++) { S.tk.push({ h: at, k: tl[k % tl.length], by: -1 }); at += 3 + r.int(3); } }
    return S;
  }
  const cheb = (S, a, b) => Math.max(Math.abs(a % S.w - b % S.w), Math.abs(((a / S.w) | 0) - ((b / S.w) | 0)));
  const walkable = (S, i) => S.water[i] !== 1;
  // steps from every tile (and from the camp, index n, below the middle of the bottom row) to every tile
  function paths(S) {
    const { w, h, n } = S, D = [];
    const from = starts => {
      const d = new Array(n).fill(-1), q = [];
      starts.forEach(s => { if (walkable(S, s[0])) { d[s[0]] = s[1]; q.push(s[0]); } });
      for (let k = 0; k < q.length; k++) {
        const i = q[k], x = i % w, y = (i / w) | 0;
        [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].forEach(([a, b]) => { if (a < 0 || b < 0 || a >= w || b >= h) return; const j = b * w + a; if (d[j] < 0 && walkable(S, j)) { d[j] = d[i] + 1; q.push(j); } });
      }
      return d;
    };
    for (let i = 0; i < n; i++) D.push(from([[i, 0]]));
    D.push(from([[(h - 1) * w + (w >> 1), 1]]));
    return D;
  }

  // =========================================================================
  // The turn and its price
  // =========================================================================
  // whoever has spent the fewest hours; a tie: whoever got there last
  // (with an end to the day: whoever has reached it is done)
  const done = (S, t) => S.end > 0 && t >= S.end;
  function current(S) { let b = -1; S.P.forEach((p, i) => { if (done(S, p.t)) return; const q = S.P[b]; if (b < 0 || p.t < q.t || (p.t === q.t && p.arr > q.arr)) b = i; }); return b < 0 ? 0 : b; }
  // the order of the next turns if nobody spent more: who goes after pi spends cost
  function nextAfter(S, pi, cost) {
    const T = S.P.map((p, i) => ({ t: i === pi ? p.t + cost : p.t, a: i === pi ? 1e9 : p.arr, i })).filter(x => !done(S, x.t));
    if (!T.length) return -1;
    T.sort((x, y) => x.t - y.t || y.a - x.a); return T[0].i;
  }
  const diggable = (S, i) => i >= 0 && i < S.n && !S.dug[i] && !S.water[i];
  const walkOf = (S, pi, i) => { const p = S.P[pi], s = S.D[p.at < 0 ? S.n : p.at][i]; return s < 0 ? 99 : p.tok.mule ? 0 : Math.max(0, s - 1) >> 1; };
  const WHOLE = 3;                       // a whole piece; a cracked one is 1
  // hours a dig costs: the walk (the first step is free, then half an hour a step, rounded down), the ground, one more for care,
  // rain two more; relaxed rivals dawdle an hour more
  function price(S, pi, i, care) {
    if (!diggable(S, i)) return -1;
    const p = S.P[pi];
    return walkOf(S, pi, i) + S.soil[i] + (care && !p.tok.lamp ? 1 : 0) + (p.tok.rain ? 2 : 0) + (!p.hum && S.lvl === 0 ? 1 : 0);
  }
  const realLeft = S => S.R.reduce((a, q) => a + (q.junk ? 0 : q.cells.filter(c => !S.dug[c]).length), 0);
  const total = S => WHOLE * S.R.reduce((a, q) => a + (q.junk ? 0 : q.cells.length), 0);

  // one dig by whoever's turn it is → what happened, for the page
  function act(S, i, care) {
    if (S.over) return null;
    const pi = current(S), p = S.P[pi], cost = price(S, pi, i, care);
    if (cost < 0) return null;
    const from = p.at, t0 = p.t, lit = !!(care || p.tok.lamp), steps = S.D[from < 0 ? S.n : from][i];
    p.t += cost; p.at = i; p.arr = ++S.seq; p.digs++; p.tok = {};
    S.dug[i] = pi + 1;
    const pc = S.pc[i], ev = { pi, from, i, cost, steps, t0, t1: p.t, care: lit, piece: pc, gain: 0, crack: 0, took: [], tele: -1 };
    if (pc && !S.R[pc.r].junk) { ev.gain = lit ? WHOLE : 1; ev.crack = lit ? 0 : 1; S.cr[i] = ev.crack; p.pts += ev.gain; if (lit) p.whole++; }
    S.tk.forEach(k => {
      if (k.by >= 0 || k.h <= t0 || k.h > p.t) return;
      k.by = pi; ev.took.push(k.k);
      if (k.k !== 'tele') { p.tok[k.k] = 1; return; }
      const hid = []; S.R.forEach(q => { if (!q.junk) q.cells.forEach(c => { if (!S.dug[c] && p.know.indexOf(c) < 0) hid.push(c); }); });
      if (hid.length) { ev.tele = K.rng(S.seed + ':tele:' + S.seq).pick(hid); p.know.push(ev.tele); }
    });
    S.log.push([pi, i, care ? 1 : 0]);
    if (!realLeft(S) || !S.dug.some((d, j) => diggable(S, j)) || S.P.every(q => done(S, q.t))) S.over = true;
    return ev;
  }
  // the order at the end: points, then the fewer hours, then a person before a rival
  const ranking = S => S.P.map((p, i) => i).sort((a, b) => S.P[b].pts - S.P[a].pts || S.P[a].t - S.P[b].t || S.P[b].hum - S.P[a].hum || a - b);
  // stars of player pi: the most points; then a share of all points lifted that grows with the number of players
  function stars(S, pi) {
    if (ranking(S)[0] !== pi) return 0;
    const all = S.P.reduce((a, p) => a + p.pts, 0), n = S.P.length, share = all ? S.P[pi].pts / all : 0, base = 1 / n;
    return share >= base + (1 - base) * 0.5 - 1e-9 ? 3 : share >= base + (1 - base) * 0.25 - 1e-9 ? 2 : 1;
  }
  const starAt = (S, k) => { const n = S.P.length, base = 1 / n; return base + (1 - base) * (k === 3 ? 0.5 : 0.25); };
  function replay(spec, seed, o, log) {
    const S = build(spec, seed, o);
    for (const m of log) { if (!Array.isArray(m) || current(S) !== m[0] || !act(S, m[1] | 0, !!m[2])) throw new Error('a move that does not fit'); }
    return S;
  }

  // =========================================================================
  // What a player can know: the chance of a relic piece under each tile
  // =========================================================================
  // pi sees every lifted tile and its piece; shards only of its own holes in fog; its telegrams
  function beliefs(S, pi, o) {
    o = o || {};
    const B = new Array(S.n).fill(0), p = S.P[pi], one = S.R.length === 1;
    const seen = []; for (let i = 0; i < S.n; i++) if (S.dug[i] && !S.pc[i] && (!S.fog || S.dug[i] === pi + 1)) seen.push(i);
    const taken = new Array(S.n).fill(0);
    S.R.forEach(q => { if (q.cells.some(c => S.dug[c])) q.cells.forEach(c => { taken[c] = 1; }); });
    S.R.forEach(q => {
      if (q.junk) return;
      if (q.cells.some(c => S.dug[c])) { q.cells.forEach(c => { if (!S.dug[c]) B[c] = 1; }); return; }
      const hits = new Array(S.n).fill(0); let all = 0;
      for (let rot = 0; rot < (S.turn ? 4 : 1); rot++) {
        const sz = sizeOf(q.kind, rot);
        for (let y = 0; y + sz[1] <= S.h; y++) for (let x = 0; x + sz[0] <= S.w; x++) {
          const cells = lay(q.kind, rot, x, y, S.w);
          if (cells.some(c => S.dug[c] || S.water[c] || taken[c])) continue;
          if (o.shards !== false && !seen.every(e => { let d = 9; cells.forEach(c => { d = Math.min(d, cheb(S, e, c)); }); const s = d <= 3 ? 4 - d : 0; return one ? s === S.sh[e] : s <= S.sh[e]; })) continue;
          if (one && p.know.some(k => cells.indexOf(k) < 0)) continue;
          all++; cells.forEach(c => { hits[c]++; });
        }
      }
      if (all) hits.forEach((v, i) => { B[i] += v / all; });
    });
    p.know.forEach(k => { if (!S.dug[k]) B[k] = 1; });
    return B.map(v => Math.min(1, v));
  }

  // a rival's (or a helper's) choice → [tile, care]
  function think(S, pi, o) {
    o = o || {};
    const p = S.P[pi], ch = o.ch != null ? o.ch : p.ch, lvl = o.lvl != null ? o.lvl : S.lvl;
    const B = beliefs(S, pi, { shards: lvl > 0 }), r = K.rng(S.seed + ':ai:' + pi + ':' + p.digs + ':' + S.seq);
    const noise = [1.2, 0.45, 0.1][lvl], you = S.P.findIndex(q => q.hum), near = you >= 0 ? S.P[you].at : -1;
    const found = S.dug.some((d, i) => d && S.pc[i]);
    let best = -1, bc = 0, bv = -1;
    for (let i = 0; i < S.n; i++) {
      if (!diggable(S, i)) continue;
      const q = B[i], care = (ch !== 'mad' || (lvl === 2 && q > 0.99)) && q >= (lvl === 2 ? 0.9 : 0.8) ? 1 : 0, cost = Math.max(1, price(S, pi, i, care));
      let v = q * (care ? WHOLE : 1) + 0.35 * q * (1 - q) + 0.03;
      v = ch === 'mad' ? v / Math.pow(cost, 1.6) : v / cost;
      if (ch === 'follow' && near >= 0) v *= 1 + 0.7 * Math.max(0, 1 - cheb(S, i, near) / 4);
      if (ch === 'edge' && !found) { const x = i % S.w, y = (i / S.w) | 0; v *= x === 0 || y === 0 || x === S.w - 1 || y === S.h - 1 ? 1.7 : 0.75; }
      v *= 1 + noise * r();
      if (v > bv) { bv = v; best = i; bc = care; }
    }
    return [best, bc];
  }
  // a player who knows where everything lies (for the tests: every dig can be won)
  function seer(S, pi) {
    let best = -1, bv = -1;
    for (let i = 0; i < S.n; i++) {
      if (!diggable(S, i) || !S.pc[i] || S.R[S.pc[i].r].junk) continue;
      const v = WHOLE / price(S, pi, i, 1);
      if (v > bv) { bv = v; best = i; }
    }
    return [best, 1];
  }
  // the rivals play until a person's turn (or the end) → their events
  function rivals(S) { const evs = []; while (!S.over && !S.P[current(S)].hum) { const pi = current(S), m = think(S, pi); evs.push(act(S, m[0], m[1])); } return evs; }

  // =========================================================================
  // What is kept on all devices: stars per dig, best points, relics found, dailies, the best run
  // =========================================================================
  const EMPTY = () => ({ ex: {}, best: {}, cab: {}, d: {}, run: 0, st: { games: 0, wins: 0 } });
  function clean(raw) {
    const o = EMPTY(); raw = raw && typeof raw === 'object' ? raw : {};
    const lv = k => /^l\d{1,2}$/.test(k) && +k.slice(1) >= 1 && +k.slice(1) <= LEVELS.length;
    if (raw.ex && typeof raw.ex === 'object') Object.keys(raw.ex).forEach(k => { if (lv(k)) { const v = K.clamp(raw.ex[k] | 0, 0, 3); if (v) o.ex[k] = v; } });
    if (raw.best && typeof raw.best === 'object') Object.keys(raw.best).forEach(k => { const v = +raw.best[k]; if (lv(k) && isFinite(v)) o.best[k] = K.clamp(Math.round(v), 0, 999); });
    if (raw.cab && typeof raw.cab === 'object') Object.keys(raw.cab).forEach(k => { if (RELICS[k] && !RELICS[k].junk && raw.cab[k]) o.cab[k] = K.clamp(raw.cab[k] | 0, 1, 99999); });
    if (raw.d && typeof raw.d === 'object') Object.keys(raw.d).forEach(k => { const v = +raw.d[k]; if (/^\d{4}-\d\d-\d\d$/.test(k) && isFinite(v)) o.d[k] = K.clamp(Math.round(v), 0, 999); });
    o.run = K.clamp(+raw.run | 0, 0, 9999);
    if (raw.st && typeof raw.st === 'object') Object.keys(o.st).forEach(k => { o.st[k] = Math.max(0, raw.st[k] | 0); });
    return o;
  }
  function merge(a, b) {
    const o = EMPTY();
    ['ex', 'best', 'cab', 'd'].forEach(f => [a, b].forEach(x => Object.keys(x[f]).forEach(k => { o[f][k] = Math.max(o[f][k] || 0, x[f][k]); })));
    o.run = Math.max(a.run, b.run);
    Object.keys(o.st).forEach(k => { o.st[k] = Math.max(a.st[k] || 0, b.st[k] || 0); });
    return o;
  }
  // the furthest dig one may play: one past the furthest won
  const reach = st => { let n = 1; for (let k = 1; k <= LEVELS.length; k++) if (st.ex[levelId(k)]) n = Math.min(LEVELS.length, k + 1); return n; };

  const Game = { RELICS, RIVALS, TOKENS, SOIL, LVL, LEVELS, levelId, starAt, done, freeSpec, dailySpec, cellsOf, sizeOf, turnCell, lay, build, paths, current, nextAfter, diggable, walkOf, price, act, ranking, stars, total, realLeft, replay, beliefs, think, seer, rivals, cheb, clean, merge, reach };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  // =========================================================================
  // Drawing: all in code. The frame follows the theme; the dig site is its own.
  // =========================================================================
  const TAU = Math.PI * 2;
  const PAL = {
    bronze: ['#c58d4c', '#6b4520', '#f3cf98', '#5f9a82'], gold: ['#e3b94a', '#8a6418', '#fcebaa', '#b8862c'], iron: ['#a3a9b0', '#4a4f57', '#eef1f4', '#6a7a70'],
    clay: ['#c8764a', '#6e3518', '#eeb48c', '#8a4a2a'], jade: ['#5ea684', '#24543f', '#b9e6cc', '#3f7d63'], wood: ['#a8774a', '#5a3a1e', '#d8b080', '#7a5230'],
    leather: ['#76604c', '#3a2c20', '#a48c76', '#5a4636'], tin: ['#9aa1a4', '#50565a', '#d4dadc', '#7a8084']
  };
  const SOILC = [null, ['#dcb983', '#c7a26a', '#efd3a2'], ['#a8694a', '#8c5238', '#c4876a'], ['#8f8c88', '#706d69', '#b3b0ab']];
  // the players' looks: color, shape (so that no one is told apart by color alone)
  const LOOKS = [['#d4573b', 'disc'], ['#3d72b8', 'square'], ['#dca62a', 'tri'], ['#3c9465', 'hex']];
  const INK = '#3b2a1a', PAPER = '#f1e6cc', PAPER2 = '#e2d3b0';

  function shapePath(g, shape, x, y, r) {
    g.beginPath();
    if (shape === 'disc') g.arc(x, y, r, 0, TAU);
    else if (shape === 'square') K.rr(g, x - r * 0.88, y - r * 0.88, r * 1.76, r * 1.76, r * 0.25);
    else if (shape === 'tri') { g.moveTo(x, y - r * 1.05); g.lineTo(x + r * 1.02, y + r * 0.78); g.lineTo(x - r * 1.02, y + r * 0.78); g.closePath(); }
    else for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + Math.PI / 6; k ? g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    g.closePath();
  }
  function grad(g, P, x0, y0, x1, y1) { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, P[2]); gr.addColorStop(0.45, P[0]); gr.addColorStop(1, P[1]); return gr; }
  // a relic, upright, its cells u wide, from 0, 0
  function relicArt(g, kind, u) {
    g.save(); g.scale(u, u); g.lineJoin = 'round'; g.lineCap = 'round';
    const lw = w => { g.lineWidth = w; };
    const outline = P => { g.strokeStyle = K.mix(P[1], '#000000', 0.35); lw(0.045); g.stroke(); };
    switch (kind) {
      case 'shield': {
        const P = PAL.bronze, W = PAL.wood;
        g.beginPath(); g.arc(1, 1, 0.94, 0, TAU); g.fillStyle = grad(g, W, 0.1, 0.1, 1.9, 1.9); g.fill();
        g.save(); g.clip(); g.strokeStyle = K.alpha(W[1], 0.5); lw(0.03); for (let x = 0.2; x < 2; x += 0.27) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 2); g.stroke(); } g.restore();
        g.beginPath(); g.arc(1, 1, 0.88, 0, TAU); g.strokeStyle = grad(g, P, 0, 0, 2, 2); lw(0.13); g.stroke();
        g.beginPath(); g.arc(1, 1, 0.94, 0, TAU); outline(P);
        for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; g.beginPath(); g.arc(1 + Math.cos(a) * 0.68, 1 + Math.sin(a) * 0.68, 0.055, 0, TAU); g.fillStyle = P[2]; g.fill(); }
        g.beginPath(); g.arc(1, 1, 0.3, 0, TAU); g.fillStyle = grad(g, P, 0.7, 0.7, 1.3, 1.3); g.fill(); outline(P);
        g.beginPath(); g.arc(0.92, 0.9, 0.1, 0, TAU); g.fillStyle = K.alpha('#ffffff', 0.55); g.fill();
        break;
      }
      case 'sword': case 'hilt': case 'blade': {
        const P = PAL.iron, H = PAL.wood, G2 = PAL.bronze, off = kind === 'blade' ? -2 : 0, len = kind === 'sword' ? 4 : 5;
        g.save(); g.translate(off, 0);
        if (kind !== 'sword') { g.beginPath(); kind === 'hilt' ? g.rect(-1, -1, 2.0, 3) : g.rect(2.0, -1, 4, 3); g.clip(); }
        const gx = kind === 'sword' ? 0.95 : 1.25;
        // blade
        g.beginPath(); g.moveTo(gx + 0.08, 0.36); g.lineTo(len - 0.38, 0.38); g.lineTo(len - 0.05, 0.5); g.lineTo(len - 0.38, 0.62); g.lineTo(gx + 0.08, 0.64); g.closePath();
        g.fillStyle = grad(g, P, 0, 0.3, 0, 0.7); g.fill(); outline(P);
        g.beginPath(); g.moveTo(gx + 0.2, 0.5); g.lineTo(len - 0.6, 0.5); g.strokeStyle = K.alpha(P[1], 0.55); lw(0.035); g.stroke();
        // grip, guard, pommel
        g.beginPath(); K.rr(g, 0.26, 0.41, gx - 0.24, 0.18, 0.05); g.fillStyle = grad(g, H, 0, 0.4, 0, 0.6); g.fill(); outline(H);
        g.strokeStyle = K.alpha(H[1], 0.8); lw(0.025); for (let x = 0.34; x < gx; x += 0.1) { g.beginPath(); g.moveTo(x, 0.42); g.lineTo(x + 0.06, 0.58); g.stroke(); }
        g.beginPath(); K.rr(g, gx - 0.04, 0.1, 0.14, 0.8, 0.06); g.fillStyle = grad(g, G2, gx - 0.1, 0, gx + 0.1, 1); g.fill(); outline(G2);
        g.beginPath(); g.arc(0.17, 0.5, 0.13, 0, TAU); g.fillStyle = grad(g, G2, 0.05, 0.38, 0.3, 0.62); g.fill(); outline(G2);
        g.restore();
        if (kind !== 'sword') { // the break: a jagged edge
          const bx = kind === 'hilt' ? 1.96 : 0.04;
          g.beginPath(); g.moveTo(bx, 0.3); g.lineTo(bx + 0.06, 0.42); g.lineTo(bx - 0.04, 0.5); g.lineTo(bx + 0.05, 0.58); g.lineTo(bx, 0.7); g.strokeStyle = '#2a2420'; lw(0.04); g.stroke();
        }
        break;
      }
      case 'spear': {
        const P = PAL.iron, H = PAL.wood;
        g.beginPath(); K.rr(g, 0.06, 0.44, 3.95, 0.12, 0.06); g.fillStyle = grad(g, H, 0, 0.44, 0, 0.56); g.fill(); outline(H);
        g.beginPath(); g.moveTo(3.85, 0.5); g.quadraticCurveTo(4.2, 0.2, 4.95, 0.5); g.quadraticCurveTo(4.2, 0.8, 3.85, 0.5); g.fillStyle = grad(g, P, 3.9, 0.25, 4.6, 0.75); g.fill(); outline(P);
        g.beginPath(); g.moveTo(3.95, 0.5); g.lineTo(4.75, 0.5); g.strokeStyle = K.alpha(P[1], 0.6); lw(0.03); g.stroke();
        g.fillStyle = PAL.bronze[0]; [3.7, 3.78].forEach(x => { g.fillRect(x, 0.4, 0.05, 0.2); });
        g.fillStyle = '#b8362a'; g.beginPath(); g.moveTo(3.6, 0.55); g.lineTo(3.4, 0.9); g.lineTo(3.55, 0.85); g.lineTo(3.68, 0.58); g.fill();
        break;
      }
      case 'amphora': {
        const P = PAL.clay, B = '#2a1a10';
        g.beginPath(); g.moveTo(0.72, 0.2); g.lineTo(0.74, 0.7); g.bezierCurveTo(0.2, 0.9, 0.08, 1.4, 0.18, 1.8); g.bezierCurveTo(0.3, 2.3, 0.75, 2.5, 0.9, 2.72); g.lineTo(1, 2.96); g.lineTo(1.1, 2.72);
        g.bezierCurveTo(1.25, 2.5, 1.7, 2.3, 1.82, 1.8); g.bezierCurveTo(1.92, 1.4, 1.8, 0.9, 1.26, 0.7); g.lineTo(1.28, 0.2); g.closePath();
        g.fillStyle = grad(g, P, 0.2, 0.6, 1.8, 2.6); g.fill(); outline(P);
        g.beginPath(); K.rr(g, 0.6, 0.08, 0.8, 0.16, 0.06); g.fillStyle = P[0]; g.fill(); outline(P);
        g.strokeStyle = grad(g, P, 0, 0, 2, 1); lw(0.1); [[0.72, 0.3, 0.3, 0.42, 0.42, 0.95], [1.28, 0.3, 1.7, 0.42, 1.58, 0.95]].forEach(h => { g.beginPath(); g.moveTo(h[0], h[1]); g.quadraticCurveTo(h[2], h[3], h[4], h[5]); g.stroke(); });
        g.fillStyle = B; g.fillRect(0.2, 1.12, 1.6, 0.07); g.fillRect(0.26, 2.06, 1.48, 0.06);
        g.save(); g.beginPath(); g.rect(0.1, 1.24, 1.8, 0.74); g.clip();
        g.beginPath(); for (let k = 0; k < 7; k++) { const x = 0.12 + k * 0.26; g.moveTo(x, 1.95); g.lineTo(x + 0.13, 1.6); g.lineTo(x + 0.26, 1.95); } g.fillStyle = B; g.fill();
        g.beginPath(); g.arc(1, 1.42, 0.12, 0, TAU); g.fill(); g.restore();
        g.beginPath(); g.moveTo(0.45, 1.3); g.quadraticCurveTo(0.35, 1.7, 0.55, 2.1); g.strokeStyle = K.alpha(P[2], 0.5); lw(0.06); g.stroke();
        break;
      }
      case 'mask': {
        const P = PAL.gold, Bl = '#2f4f8f';
        g.beginPath(); g.moveTo(1.5, 0.08); g.bezierCurveTo(2.5, 0.08, 2.92, 0.6, 2.88, 1.25); g.bezierCurveTo(2.85, 1.7, 2.35, 1.95, 2.05, 2.25); g.bezierCurveTo(1.95, 2.6, 1.75, 2.94, 1.5, 2.95);
        g.bezierCurveTo(1.25, 2.94, 1.05, 2.6, 0.95, 2.25); g.bezierCurveTo(0.65, 1.95, 0.15, 1.7, 0.12, 1.25); g.bezierCurveTo(0.08, 0.6, 0.5, 0.08, 1.5, 0.08); g.closePath();
        g.fillStyle = grad(g, P, 0.3, 0.2, 2.6, 2.6); g.fill(); outline(P);
        g.save(); g.clip(); g.fillStyle = Bl; for (let k = 0; k < 6; k++) { g.fillRect(0, 0.18 + k * 0.17, 0.42, 0.08); g.fillRect(2.58, 0.18 + k * 0.17, 0.42, 0.08); } g.restore();
        g.beginPath(); g.moveTo(0.55, 0.55); g.quadraticCurveTo(1.5, 0.3, 2.45, 0.55); g.strokeStyle = Bl; lw(0.12); g.stroke();
        g.fillStyle = '#fbf3dc'; [[1.0, 1.08], [2.0, 1.08]].forEach(e => { g.beginPath(); g.ellipse(e[0], e[1], 0.3, 0.13, 0, 0, TAU); g.fill(); });
        g.fillStyle = '#1b120a'; [[1.0, 1.08], [2.0, 1.08]].forEach(e => { g.beginPath(); g.arc(e[0], e[1], 0.09, 0, TAU); g.fill(); });
        g.strokeStyle = '#1b120a'; lw(0.06); [[0.62, 0.86, 1.0, 0.8, 1.32, 0.88], [1.68, 0.88, 2.0, 0.8, 2.38, 0.86]].forEach(b => { g.beginPath(); g.moveTo(b[0], b[1]); g.quadraticCurveTo(b[2], b[3], b[4], b[5]); g.stroke(); });
        g.beginPath(); g.moveTo(1.5, 1.2); g.quadraticCurveTo(1.62, 1.6, 1.5, 1.78); g.strokeStyle = K.mix(P[1], '#000', 0.2); lw(0.05); g.stroke();
        g.beginPath(); g.moveTo(1.24, 2.22); g.quadraticCurveTo(1.5, 2.36, 1.76, 2.22); g.strokeStyle = '#7a2a1a'; lw(0.08); g.stroke();
        g.beginPath(); K.rr(g, 1.38, 2.52, 0.24, 0.36, 0.08); g.fillStyle = Bl; g.fill();
        g.beginPath(); g.ellipse(1.1, 0.55, 0.3, 0.1, -0.3, 0, TAU); g.fillStyle = K.alpha('#ffffff', 0.4); g.fill();
        break;
      }
      case 'torc': {
        const P = PAL.gold;
        const a0 = Math.PI * 0.62, a1 = Math.PI * 2.38;
        g.beginPath(); g.arc(1.5, 1.5, 1.0, a0, a1); g.strokeStyle = K.mix(P[1], '#000', 0.3); lw(0.5); g.stroke();
        g.beginPath(); g.arc(1.5, 1.5, 1.0, a0, a1); g.strokeStyle = grad(g, P, 0.4, 0.4, 2.6, 2.6); lw(0.42); g.stroke();
        g.strokeStyle = K.alpha(P[1], 0.75); lw(0.05);
        for (let k = 0; k <= 34; k++) { const a = a0 + k / 34 * (a1 - a0); g.beginPath(); g.moveTo(1.5 + Math.cos(a) * 0.8, 1.5 + Math.sin(a) * 0.8); g.lineTo(1.5 + Math.cos(a + 0.14) * 1.2, 1.5 + Math.sin(a + 0.14) * 1.2); g.stroke(); }
        [a0, a1].forEach(a => { g.beginPath(); g.arc(1.5 + Math.cos(a) * 1.0, 1.5 + Math.sin(a) * 1.0, 0.27, 0, TAU); g.fillStyle = grad(g, P, 1, 2.2, 2, 2.8); g.fill(); outline(P); g.beginPath(); g.arc(1.5 + Math.cos(a) * 1.0, 1.5 + Math.sin(a) * 1.0, 0.12, 0, TAU); g.fillStyle = '#b8362a'; g.fill(); });
        g.beginPath(); g.arc(1.5, 1.5, 1.08, Math.PI * 1.1, Math.PI * 1.5); g.strokeStyle = K.alpha('#ffffff', 0.45); lw(0.06); g.stroke();
        break;
      }
      case 'ship': {
        const W = PAL.wood, S2 = '#efe3c6', R = '#b8402e';
        g.beginPath(); g.moveTo(2.5, 1.3); g.lineTo(2.5, 0.06); g.strokeStyle = W[1]; lw(0.08); g.stroke();
        g.beginPath(); g.moveTo(2.08, 0.16); g.lineTo(2.92, 0.16); g.lineTo(2.96, 0.98); g.quadraticCurveTo(2.5, 0.9, 2.04, 0.98); g.closePath(); g.fillStyle = S2; g.fill(); g.strokeStyle = '#6a5a40'; lw(0.04); g.stroke();
        g.save(); g.clip(); g.fillStyle = R; for (let k = 0; k < 3; k++) g.fillRect(2.12 + k * 0.28, 0.1, 0.14, 1); g.restore();
        g.beginPath(); g.moveTo(0.06, 1.02); g.quadraticCurveTo(0.1, 1.3, 0.42, 1.32); g.lineTo(4.58, 1.32); g.quadraticCurveTo(4.9, 1.3, 4.94, 1.02);
        g.quadraticCurveTo(4.98, 1.6, 4.3, 1.88); g.lineTo(0.7, 1.88); g.quadraticCurveTo(0.02, 1.6, 0.06, 1.02); g.closePath();
        g.fillStyle = grad(g, W, 0, 1.0, 0, 1.9); g.fill(); outline(W);
        g.strokeStyle = K.alpha(W[1], 0.6); lw(0.03); [1.5, 1.68].forEach(y => { g.beginPath(); g.moveTo(0.3, y); g.lineTo(4.7, y); g.stroke(); });
        ['#b8402e', '#e3b94a', '#3d72b8', '#e3b94a', '#b8402e', '#e3b94a', '#3d72b8'].forEach((c, k) => { const x = 0.95 + k * 0.52; g.beginPath(); g.arc(x, 1.42, 0.13, 0, TAU); g.fillStyle = c; g.fill(); g.strokeStyle = '#3a2412'; lw(0.03); g.stroke(); });
        [[0.06, 1.02, -1], [4.94, 1.02, 1]].forEach(e => { g.beginPath(); g.arc(e[0] + e[2] * 0.08, e[1] - 0.1, 0.12, 0, TAU); g.strokeStyle = W[1]; lw(0.07); g.stroke(); });
        break;
      }
      case 'crown': {
        const P = PAL.gold;
        g.beginPath(); g.moveTo(0.1, 1.9); g.lineTo(0.1, 1.1); g.lineTo(0.52, 0.18); g.lineTo(0.94, 1.1); g.quadraticCurveTo(1.5, 0.9, 2.06, 1.1); g.lineTo(2.5, 0.18); g.lineTo(2.94, 1.1);
        g.quadraticCurveTo(3.5, 0.9, 4.06, 1.1); g.lineTo(4.48, 0.18); g.lineTo(4.9, 1.1); g.lineTo(4.9, 1.9); g.closePath();
        g.fillStyle = grad(g, P, 0.2, 0.2, 4.8, 1.9); g.fill(); outline(P);
        g.fillStyle = K.mix(P[1], '#000', 0.15); g.fillRect(0.1, 1.24, 4.8, 0.08); g.fillRect(0.1, 1.72, 4.8, 0.06);
        ['#b8362a', '#3a6fa6', '#3f8a5f', '#b8362a', '#3a6fa6', '#3f8a5f', '#b8362a'].forEach((c, k) => { g.beginPath(); g.ellipse(0.5 + k * 0.67, 1.5, 0.14, 0.11, 0, 0, TAU); g.fillStyle = c; g.fill(); g.beginPath(); g.arc(0.46 + k * 0.67, 1.46, 0.04, 0, TAU); g.fillStyle = K.alpha('#ffffff', 0.7); g.fill(); });
        [0.52, 2.5, 4.48].forEach(x => { g.beginPath(); g.arc(x, 0.2, 0.12, 0, TAU); g.fillStyle = P[2]; g.fill(); outline(P); });
        break;
      }
      case 'serpent': {
        const P = PAL.jade;
        const body = () => { g.beginPath(); g.moveTo(0.12, 0.42); g.bezierCurveTo(0.8, 0.2, 1.5, 0.3, 1.5, 0.9); g.bezierCurveTo(1.5, 1.5, 1.9, 1.5, 2.3, 1.5); g.bezierCurveTo(2.7, 1.5, 2.5, 2.4, 3.2, 2.5); };
        body(); g.strokeStyle = K.mix(P[1], '#000', 0.3); lw(0.5); g.stroke();
        body(); g.strokeStyle = grad(g, P, 0, 0, 4, 3); lw(0.4); g.stroke();
        body(); g.strokeStyle = '#e9d48a'; g.setLineDash([0.06, 0.12]); lw(0.12); g.stroke(); g.setLineDash([]);
        g.beginPath(); g.ellipse(3.42, 2.5, 0.42, 0.3, 0.05, 0, TAU); g.fillStyle = grad(g, P, 3, 2.2, 3.8, 2.8); g.fill(); outline(P);
        g.beginPath(); g.arc(3.55, 2.4, 0.07, 0, TAU); g.fillStyle = '#e9d48a'; g.fill(); g.beginPath(); g.arc(3.56, 2.4, 0.035, 0, TAU); g.fillStyle = '#111'; g.fill();
        g.beginPath(); g.moveTo(3.82, 2.52); g.lineTo(3.98, 2.5); g.moveTo(3.9, 2.5); g.lineTo(3.97, 2.42); g.moveTo(3.9, 2.51); g.lineTo(3.97, 2.6); g.strokeStyle = '#b8362a'; lw(0.035); g.stroke();
        break;
      }
      case 'horn': {
        const P = PAL.bone || PAL.bronze, B = ['#e6d6b0', '#8f7a56', '#fbf1d8'], G2 = PAL.gold;
        g.beginPath(); g.moveTo(0.42, 0.1); g.bezierCurveTo(0.22, 0.5, 0.2, 1.1, 0.5, 1.35); g.bezierCurveTo(0.9, 1.65, 2.3, 1.55, 3.82, 1.08); g.lineTo(3.9, 1.94);
        g.bezierCurveTo(2.4, 1.98, 0.8, 1.95, 0.42, 1.55); g.bezierCurveTo(0.08, 1.2, 0.18, 0.5, 0.42, 0.1); g.closePath();
        g.fillStyle = grad(g, B, 0.2, 0.2, 3.9, 1.9); g.fill(); outline(B);
        g.strokeStyle = grad(g, G2, 0, 0, 4, 2); lw(0.1); [[1.4, 1.52, 1.5, 1.96], [2.6, 1.32, 2.68, 1.97]].forEach(b => { g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(b[2], b[3]); g.stroke(); });
        g.beginPath(); g.ellipse(3.86, 1.51, 0.1, 0.44, 0, 0, TAU); g.fillStyle = '#3a2412'; g.fill(); g.strokeStyle = G2[0]; lw(0.08); g.stroke();
        g.beginPath(); g.arc(0.42, 0.12, 0.08, 0, TAU); g.fillStyle = G2[0]; g.fill();
        break;
      }
      case 'boot': {
        const P = PAL.leather;
        g.beginPath(); g.moveTo(0.22, 0.1); g.lineTo(0.92, 0.1); g.lineTo(0.95, 1.2); g.quadraticCurveTo(1.6, 1.25, 1.88, 1.62); g.lineTo(1.9, 1.9); g.lineTo(0.18, 1.9); g.lineTo(0.2, 1.1); g.closePath();
        g.fillStyle = grad(g, P, 0.2, 0.1, 1.9, 1.9); g.fill(); outline(P);
        g.fillStyle = '#2a2018'; g.fillRect(0.16, 1.8, 1.76, 0.12);
        g.strokeStyle = '#d8c8a8'; lw(0.035); for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(0.4, 0.4 + k * 0.2); g.lineTo(0.75, 0.5 + k * 0.2); g.stroke(); }
        g.beginPath(); g.arc(1.4, 1.55, 0.09, 0, TAU); g.fillStyle = '#1b120a'; g.fill();
        break;
      }
      case 'kettle': {
        const P = PAL.tin;
        g.beginPath(); g.moveTo(1.2, 0.5); g.quadraticCurveTo(1.6, 0.42, 1.92, 0.2); g.lineTo(1.95, 0.3); g.quadraticCurveTo(1.7, 0.6, 1.3, 0.72); g.closePath(); g.fillStyle = P[0]; g.fill(); outline(P);
        g.beginPath(); g.ellipse(0.75, 0.6, 0.6, 0.34, 0, 0, TAU); g.fillStyle = grad(g, P, 0.2, 0.3, 1.3, 0.95); g.fill(); outline(P);
        g.beginPath(); g.arc(0.75, 0.36, 0.42, Math.PI * 1.1, Math.PI * 1.9); g.strokeStyle = P[1]; lw(0.06); g.stroke();
        g.beginPath(); g.arc(0.62, 0.72, 0.1, 0, TAU); g.fillStyle = K.alpha('#000', 0.25); g.fill();
        break;
      }
    }
    g.restore();
  }
  // pictures of the relics, once per size: the drawing and its silhouette
  const ART = new Map();
  function artOf(kind, u, flat) {
    const dpr = Math.min(3, window.devicePixelRatio || 1), key = kind + ':' + Math.round(u * dpr) + (flat ? ':f' : '');
    if (ART.has(key)) return ART.get(key);
    const sz = G.sizeOf(kind, 0), c = document.createElement('canvas');
    c.width = Math.ceil(sz[0] * u * dpr); c.height = Math.ceil(sz[1] * u * dpr);
    const g = c.getContext('2d'); g.scale(dpr, dpr); relicArt(g, kind, u);
    if (flat) { g.globalCompositeOperation = 'source-in'; g.fillStyle = flat; g.fillRect(0, 0, c.width, c.height); }
    if (ART.size > 80) ART.clear();
    ART.set(key, c); return c;
  }
  // the ground of one tile: sand, clay or rock, three of each
  const TEX = new Map();
  function texOf(soil, v, u) {
    const dpr = Math.min(3, window.devicePixelRatio || 1), key = soil + ':' + v + ':' + Math.round(u * dpr);
    if (TEX.has(key)) return TEX.get(key);
    const c = document.createElement('canvas'), s = Math.ceil(u * dpr); c.width = c.height = s;
    const g = c.getContext('2d'), col = SOILC[soil], r = K.rng('tex' + soil + v);
    g.scale(dpr, dpr); g.fillStyle = col[0]; g.fillRect(0, 0, u, u);
    for (let k = 0; k < 26; k++) { g.fillStyle = K.alpha(r() < 0.5 ? col[1] : col[2], 0.55); g.beginPath(); g.arc(r() * u, r() * u, u * (0.01 + r() * 0.03), 0, TAU); g.fill(); }
    if (soil === 3) { g.strokeStyle = K.alpha('#4a4744', 0.6); g.lineWidth = Math.max(1, u * 0.02); for (let k = 0; k < 2; k++) { let x = r() * u, y = r() * u; g.beginPath(); g.moveTo(x, y); for (let s2 = 0; s2 < 3; s2++) { x += (r() - 0.5) * u * 0.4; y += (r() - 0.3) * u * 0.3; g.lineTo(x, y); } g.stroke(); } }
    if (soil === 2) { g.fillStyle = K.alpha(col[1], 0.6); for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(r() * u, r() * u, u * (0.08 + r() * 0.08), u * (0.04 + r() * 0.04), r() * 3, 0, TAU); g.fill(); } }
    if (soil === 1) for (let k = 0; k < 3; k++) { g.fillStyle = K.alpha('#8a6a40', 0.5); g.beginPath(); g.ellipse(r() * u, r() * u, u * 0.05, u * 0.035, r() * 3, 0, TAU); g.fill(); }
    if (TEX.size > 60) TEX.clear();
    TEX.set(key, c); return c;
  }
  // a little hourglass: the price of a tile, one each hour
  function glass(g, x, y, s, c) {
    g.fillStyle = c; g.strokeStyle = c; g.lineWidth = Math.max(1, s * 0.22);
    g.fillRect(x - s * 0.95, y - s * 1.25, s * 1.9, s * 0.3); g.fillRect(x - s * 0.95, y + s * 0.95, s * 1.9, s * 0.3);
    g.beginPath(); g.moveTo(x - s * 0.75, y - s * 0.95); g.lineTo(x + s * 0.75, y - s * 0.95); g.lineTo(x + s * 0.12, y); g.lineTo(x + s * 0.75, y + s * 0.95); g.lineTo(x - s * 0.75, y + s * 0.95); g.lineTo(x - s * 0.12, y); g.closePath(); g.stroke();
    g.beginPath(); g.moveTo(x - s * 0.5, y - s * 0.75); g.lineTo(x + s * 0.5, y - s * 0.75); g.lineTo(x, y - s * 0.1); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(x - s * 0.6, y + s * 0.95); g.quadraticCurveTo(x, y + s * 0.2, x + s * 0.6, y + s * 0.95); g.fill();
  }
  // a digger: body in the player's shape and color, hat, spade; swing 0..1
  function digger(g, x, y, s, look, o) {
    o = o || {};
    const L2 = LOOKS[look % 4], c = L2[0], sw = o.swing || 0, hop = o.hop || 0;
    g.save(); g.translate(x, y - hop * s * 0.25); if (o.flip) g.scale(-1, 1);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(0, s * 0.48 + hop * s * 0.25, s * 0.32, s * 0.08, 0, 0, TAU); g.fill();
    g.strokeStyle = '#3a2a1c'; g.lineWidth = Math.max(1.5, s * 0.08); g.lineCap = 'round';
    g.beginPath(); g.moveTo(-s * 0.1, s * 0.18); g.lineTo(-s * 0.14, s * 0.46); g.moveTo(s * 0.1, s * 0.18); g.lineTo(s * 0.14, s * 0.46); g.stroke();
    // the spade, swinging
    g.save(); g.translate(s * 0.22, -s * 0.02); g.rotate(-0.5 + sw * 1.3);
    g.strokeStyle = '#7a5230'; g.lineWidth = Math.max(1.5, s * 0.06); g.beginPath(); g.moveTo(0, -s * 0.3); g.lineTo(0, s * 0.36); g.stroke();
    g.fillStyle = '#9aa1a8'; g.beginPath(); g.moveTo(-s * 0.09, s * 0.3); g.lineTo(s * 0.09, s * 0.3); g.lineTo(s * 0.07, s * 0.5); g.lineTo(0, s * 0.55); g.lineTo(-s * 0.07, s * 0.5); g.closePath(); g.fill();
    g.restore();
    shapePath(g, L2[1], 0, s * 0.02, s * 0.22); g.fillStyle = c; g.fill(); g.strokeStyle = K.mix(c, '#000000', 0.45); g.lineWidth = Math.max(1, s * 0.04); g.stroke();
    g.beginPath(); g.arc(0, -s * 0.3, s * 0.13, 0, TAU); g.fillStyle = '#f0c9a0'; g.fill();
    g.fillStyle = '#5a3d22'; g.beginPath(); g.ellipse(0, -s * 0.37, s * 0.22, s * 0.05, 0, 0, TAU); g.fill(); g.beginPath(); K.rr(g, -s * 0.12, -s * 0.52, s * 0.24, s * 0.15, s * 0.05); g.fill();
    g.fillStyle = c; g.fillRect(-s * 0.12, -s * 0.42, s * 0.24, s * 0.035);
    g.restore();
  }
  // things on the track
  function token(g, kind, x, y, s, alpha) {
    g.save(); g.globalAlpha = alpha == null ? 1 : alpha; g.translate(x, y); g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); g.arc(0, 0, s, 0, TAU); g.fillStyle = '#fbf4e2'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke();
    const k = s / 10;
    if (kind === 'mule') {
      g.fillStyle = '#8a6a4a'; g.beginPath(); g.ellipse(0, k * 1.5, k * 4, k * 5.2, 0, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(-k * 2.6, -k * 4, k * 1.3, k * 4, -0.35, 0, TAU); g.ellipse(k * 2.6, -k * 4, k * 1.3, k * 4, 0.35, 0, TAU); g.fill();
      g.fillStyle = '#d8c0a0'; g.beginPath(); g.ellipse(0, k * 4.5, k * 2.8, k * 2.2, 0, 0, TAU); g.fill();
      g.fillStyle = '#1b120a'; g.beginPath(); g.arc(-k * 1.6, 0, k * 0.8, 0, TAU); g.arc(k * 1.6, 0, k * 0.8, 0, TAU); g.fill();
    } else if (kind === 'lamp') {
      g.fillStyle = '#ffd86a'; g.beginPath(); g.arc(0, k * 0.5, k * 3.4, 0, TAU); g.fill();
      g.strokeStyle = '#3a2a1c'; g.lineWidth = k * 1.1; g.strokeRect(-k * 3, -k * 3, k * 6, k * 7.5); g.beginPath(); g.moveTo(-k * 2, -k * 3); g.lineTo(0, -k * 6); g.lineTo(k * 2, -k * 3); g.stroke();
      g.fillStyle = '#e8792a'; g.beginPath(); g.ellipse(0, k * 1.2, k * 1.2, k * 2.2, 0, 0, TAU); g.fill();
    } else if (kind === 'tele') {
      g.fillStyle = '#e9e2cc'; g.fillRect(-k * 5.5, -k * 3.5, k * 11, k * 7); g.strokeStyle = '#3a2a1c'; g.lineWidth = k * 0.9; g.strokeRect(-k * 5.5, -k * 3.5, k * 11, k * 7);
      g.beginPath(); g.moveTo(-k * 5.5, -k * 3.5); g.lineTo(0, k * 0.8); g.lineTo(k * 5.5, -k * 3.5); g.stroke();
      g.fillStyle = '#b8362a'; g.beginPath(); g.arc(0, k * 0.8, k * 1.4, 0, TAU); g.fill();
    } else if (kind === 'rain') {
      g.fillStyle = '#7c8ea6'; g.beginPath(); g.arc(-k * 2.5, -k * 1.5, k * 2.6, 0, TAU); g.arc(k * 1.2, -k * 2.4, k * 3.2, 0, TAU); g.arc(k * 3.6, -k * 0.6, k * 2.2, 0, TAU); g.fill(); g.fillRect(-k * 5, -k * 1.5, k * 9, k * 2.6);
      g.strokeStyle = '#3d72b8'; g.lineWidth = k * 1.1; [-3, 0, 3].forEach(d => { g.beginPath(); g.moveTo(d * k, k * 2.6); g.lineTo(d * k - k, k * 5.6); g.stroke(); });
    }
    g.restore();
  }
  function cracks(g, x, y, u, seed) {
    const r = K.rng('crack' + seed); g.save(); g.strokeStyle = 'rgba(25,14,6,.8)'; g.lineWidth = Math.max(1.2, u * 0.03); g.lineCap = 'round';
    for (let k = 0; k < 2; k++) { let px = x + u * (0.2 + r() * 0.6), py = y + u * 0.08; g.beginPath(); g.moveTo(px, py); for (let s = 0; s < 4; s++) { px += (r() - 0.5) * u * 0.3; py += u * 0.22; g.lineTo(px, py); } g.stroke(); }
    g.restore();
  }

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('borrowedtime.css');
  const ID = 'borrowedtime', HOLD = 380;
  const G = Game;

  function open() {
    const today = K.dayKey();
    const F = K.panel({
      id: ID, title: '⛏️ Borrowed Time', game: true, sound: true, size: [470, 780],
      html: '<div class="bt-stage"><canvas class="ck-hold" role="img" aria-label="Dig site"></canvas></div>',
      head: [{ id: 'levels', icon: 'grid', title: 'Digs', run: () => levels() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: 'Dig again', icon: 'restart', run: () => again() },
        { label: M && M.mode === 'run' ? 'Endless run: on' : 'Endless run', icon: 'flame', run: () => startRun() },
        { label: D.state.d[today] != null ? 'Daily dig: done' : 'Daily dig', icon: 'calendar', run: () => go({ mode: 'day', day: today }) },
        { label: 'Two at one device', icon: 'users', run: () => go({ mode: 'two', seed: K.uid() }) },
        { label: 'Cabinet', icon: 'trophy', run: () => cabinet() }],
      help: `<p>Tap a tile: your digger walks there and digs. The hourglasses on a tile are the hours it costs.</p>
        <p>Whoever has spent the fewest hours goes next: the track on top shows who.</p>
        <p>More shards in a hole: the relic is closer. A piece shows where the rest lies.</p>
        <p><b>Hold</b> to dig carefully: one hour more, the piece stays whole (3 points; cracked: 1).</p>
        <p>What lies on the track goes to whoever reaches it first.</p>`,
      layout: () => layout(), save: () => save(),
      back: () => (press ? (press = null, draw(), true) : false),
      keys(k, e) {
        if (S && S.over && (k === 'Enter' || k === 'n')) { next(); return true; }
        if (k === 'r') { again(); return true; }
        if (!S) return false;
        const go2 = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
        if (go2) { if (cursor < 0) cursor = S.P[viewer()].at >= 0 ? S.P[viewer()].at : (S.h - 1) * S.w + (S.w >> 1); else { const x = K.clamp(cursor % S.w + go2[0], 0, S.w - 1), y = K.clamp(((cursor / S.w) | 0) + go2[1], 0, S.h - 1); cursor = y * S.w + x; } hover = cursor; draw(); return true; }
        if ((k === 'Enter' || k === ' ' || k === 'c' || k === 'C') && cursor >= 0) { flush(); dig(cursor, k === 'c' || k === 'C' || !!(e && e.shiftKey)); return true; }
        return false;
      }
    });
    if (!F) return;

    const D = F.follow(K.data(ID, { clean, merge }), () => draw());
    const P = K.prefs(ID, { game: null, lvl: 1, fast: 0, pips: 1, run: null });
    const C = F.canvas(F.q('canvas')), LOOP = F.loop(step, false);
    const still = () => K.still();
    let S = null, M = null;                 // the dig and how it came: { mode: 'lv' n att | 'run' id k sum | 'day' day | 'two' seed, lvl }
    let V = null;                           // what is shown: { at[] (x, y of each digger), t[] (on the track), shown[] (lifted tiles shown) }
    let Q = [], cur = null, fx = [], press = null, hover = -1, cursor = -1, Lo = null, streak = 0, endAt = 0, freeze = 0, intents = [], beliefsFor = null;

    // ---- a dig
    function go(m, log) {
      let spec, seed; const o = { lvl: m.lvl != null ? m.lvl : P.lvl };
      if (m.mode === 'lv') { m.n = K.clamp(m.n | 0, 1, LEVELS.length); spec = LEVELS[m.n - 1]; seed = 'L' + m.n + ':' + (m.att | 0); }
      else if (m.mode === 'run') { spec = freeSpec(m.id, m.k); seed = 'run:' + m.id + ':' + m.k; }
      else if (m.mode === 'day') { spec = dailySpec(m.day); seed = 'day:' + m.day; o.lvl = 1; }
      else { m.mode = 'two'; spec = freeSpec(m.seed, 1); seed = 'two:' + m.seed; o.two = 1; }
      m.lvl = o.lvl;
      S = log ? replay(spec, seed, o, log) : build(spec, seed, o);
      M = m; Q = []; cur = null; fx = []; intents = []; press = null; hover = -1; cursor = -1; streak = 0; endAt = 0;
      V = { at: S.P.map(() => null), t: S.P.map(p => p.t), shown: S.dug.map(d => !!d), a: 0 };
      F.unsheet(); layout(); think2(); save(); coachNow(); draw();
    }
    function save() { if (S) P.set('game', S.over ? null : { m: M, log: S.log }); }
    const viewer = () => { const c = current(S); return S.P[c].hum ? c : S.P.findIndex(p => p.hum); };
    function again() { if (!M) return; const m = Object.assign({}, M); if (m.mode === 'lv') m.att = (m.att | 0) + 1; if (m.mode === 'two') m.seed = K.uid(); if (m.mode === 'run') { startRun(); return; } delete m.lvl; go(m); }
    function next() {
      if (!M) return;
      if (M.mode === 'lv') { const won = stars(S, 0) > 0; go(won ? { mode: 'lv', n: Math.min(LEVELS.length, M.n + 1), att: 0 } : { mode: 'lv', n: M.n, att: (M.att | 0) + 1 }); }
      else if (M.mode === 'run') { if (stars(S, 0) > 0) go({ mode: 'run', id: M.id, k: M.k + 1, sum: (M.sum | 0) + S.P[0].pts }); else startRun(); }
      else again();
    }
    function startRun() { go({ mode: 'run', id: K.uid(), k: 0, sum: 0 }); }

    // ---- a dig of yours: the digger runs, digs; the rivals answer at once
    function dig(i, care) {
      if (!S || S.over || F.busy) return;
      const pi = current(S);
      if (!S.P[pi].hum) return;
      if (!diggable(S, i)) { F.play('bad'); fx.push({ k: 'no', i, t: 0, d: 0.3 }); LOOP.start(); return; }
      const ev = act(S, i, care);
      if (!ev) return;
      if (care) F.coach.done();
      Q.push(ev);
      rivals(S).forEach(e => Q.push(e));
      F.play(care ? 'slide' : 'tap', { up: 0 }); F.buzz(6);
      press = null; think2(); save(); LOOP.start();
      if (still()) flush();
    }
    // what each rival is after right now (shown as a little mark on that tile)
    function think2() {
      intents = [];
      if (!S || S.over) return;
      S.P.forEach((p, i) => { if (!p.hum) { const m = think(S, i); if (m[0] >= 0) intents.push([i, m[0]]); } });
    }
    function coachNow() {
      if (!S || S.over || !M) return;
      if (M.mode === 'lv' && M.n === 1 && !S.P[0].digs) { F.coach('Tap a tile: your digger digs there', 'tap'); return; }
      const lifted = S.dug.some((d, i) => d && V.shown[i] && !S.pc[i] && S.sh[i] > 0);
      if (lifted && S.P[0].digs) F.coach('More shards in a hole: closer to the relic', 'shards');
      const known = S.R.some(q => !q.junk && q.cells.some(c => S.dug[c] && V.shown[c]) && q.cells.some(c => !S.dug[c]));
      if (known && (M.mode !== 'lv' || M.n >= 3)) F.coach('Hold a tile to dig it carefully', 'hold');
      if (S.tk.length && S.P[0].digs >= 1) F.coach('Track things go to whoever comes first', 'track');
    }

    // ---- the movie of what happened: one event after another, each tap skips to the end
    function speed() { const base = P.fast ? 0.55 : 1; return base * (Q.length > 2 ? 0.6 : Q.length > 0 ? 0.8 : 1); }
    function step(dt) {
      if (freeze > 0) { freeze -= dt; draw(); return; }
      if (!cur && Q.length) { const ev = Q.shift(), mine = S.P[ev.pi].hum, k = speed() * (mine ? 0.8 : 1); cur = { ev, t: 0, walk: Math.min(0.26, 0.05 * Math.max(1, ev.steps)) * k, dig: 0.17 * k }; F.play(ev.steps > 1 ? 'move' : 'tick', { up: -3 }); }
      if (cur) {
        cur.t += dt;
        const e = cur.ev;
        V.t[e.pi] = e.t0 + (e.t1 - e.t0) * K.clamp(cur.t / (cur.walk + cur.dig), 0, 1);
        if (cur.t >= cur.walk + cur.dig) { land(e); if (!Q.length) coachNow(); }
      }
      fx = fx.filter(f => (f.t += dt) < f.d);
      if (!cur && !Q.length && S && S.over && !endAt) endAt = performance.now() + 450;
      if (endAt > 0 && performance.now() >= endAt) { endAt = -1; finish(); }
      draw();
      if (!cur && !Q.length && !fx.length && !press && freeze <= 0 && endAt <= 0) LOOP.stop();
    }
    // an event ends: the tile shows what it held
    function land(e, quiet) {
      cur = null; V.shown[e.i] = true; V.t[e.pi] = e.t1; V.at[e.pi] = null;
      const pc = e.piece, real = pc && !S.R[pc.r].junk, mine = S.P[e.pi].hum;
      if (quiet) return;
      fx.push({ k: 'dust', i: e.i, t: 0, d: 0.45, seed: e.i * 7 + e.t1 });
      if (real) {
        streak = mine ? streak + 1 : 0;
        F.play(e.crack ? 'hit' : 'coin', { up: mine ? Math.min(12, streak * 2) : -5 });
        if (e.crack) { F.play('bad', { after: 0.05, loud: 0.5 }); fx.push({ k: 'shake', t: 0, d: 0.18 }); }
        fx.push({ k: 'pts', i: e.i, pi: e.pi, n: e.gain, t: 0, d: 0.75 });
        fx.push({ k: 'shine', i: e.i, t: 0, d: 0.5 });
        freeze = 0.06;
        if (mine) F.buzz(e.crack ? 18 : 10);
      } else if (pc) { F.play('thud', { up: -6 }); fx.push({ k: 'junk', i: e.i, t: 0, d: 0.7 }); }
      else { F.play('thud', { up: S.sh[e.i] * 2 - 2 }); if (mine) streak = 0; }
      e.took.forEach((k, n) => { F.play('pop', { up: 5, after: 0.05 * n }); fx.push({ k: 'took', tk: k, pi: e.pi, t: 0, d: 0.9 }); });
      if (e.tele >= 0 && S.P[e.pi].hum) fx.push({ k: 'tele', i: e.tele, t: 0, d: 1.2 });
    }
    function flush() {
      let any = false;
      if (cur) { land(cur.ev, true); any = true; }
      while (Q.length) { land(Q.shift(), true); any = true; }
      freeze = 0;
      if (any) { fx = fx.filter(f => f.k === 'pts' || f.k === 'took'); coachNow(); LOOP.start(); }
      return any;
    }

    // ---- the end of a dig
    function finish() {
      if (!S || !S.over) return;
      const rank = ranking(S), me = 0, mine = S.P[me], tot = total(S);
      F.coach.done();
      if (M.mode === 'two') {
        const w = S.P[rank[0]];
        F.play('win');
        F.result({ title: w.n + ' wins', rows: S.P.map(p => [p.n, p.pts + ' points']), party: true, buttons: [{ label: 'Again', icon: 'restart', go: true, run: () => { again(); return false; } }] });
        return;
      }
      const st = stars(S, me), won = st > 0, D2 = D.state;
      D2.st.games++; if (won) D2.st.wins++;
      if (won) S.R.forEach(q => { const k = q.kind === 'hilt' || q.kind === 'blade' ? 'sword' : q.kind; if (!q.junk && q.kind !== 'blade' && q.cells.filter(c => S.dug[c] === 1).length * 2 >= q.cells.length) D2.cab[k] = (D2.cab[k] || 0) + 1; });
      const lead = S.P[rank[0]], who = won ? '' : lead.n;
      const rival = S.P[rank[0] === me ? rank[1] : rank[0]];
      let title, rows = [['Points', String(mine.pts)], [rival.n, String(rival.pts)]], btns, newBest = false;
      if (M.mode === 'lv') {
        const id = levelId(M.n);
        if (won) { D2.ex[id] = Math.max(D2.ex[id] || 0, st); newBest = mine.pts > (D2.best[id] || 0); D2.best[id] = Math.max(D2.best[id] || 0, mine.pts); }
        title = won ? 'Dig ' + M.n + ' won' : who + ' wins dig ' + M.n;
        rows = [['Points', String(mine.pts), won && newBest && M.att > 0], [rival.n, String(rival.pts)]];
        btns = [{ label: 'Again', icon: 'restart', go: !won, run: () => { again(); return false; } }].concat(won && M.n < LEVELS.length ? [{ label: 'Next', icon: 'next', go: true, run: () => { next(); return false; } }] : []);
      } else if (M.mode === 'run') {
        const digs = M.k + (won ? 1 : 0), sum = (M.sum | 0) + mine.pts;
        if (!won) { newBest = digs > D2.run; D2.run = Math.max(D2.run, digs); }
        title = won ? 'Run: dig ' + (M.k + 1) + ' won' : who + ' ends the run';
        rows = [['Digs won', String(digs), !won && newBest && digs > 0], ['Points', String(sum)]];
        btns = won ? [{ label: 'Next dig', icon: 'next', go: true, run: () => { next(); return false; } }] : [{ label: 'New run', icon: 'restart', go: true, run: () => { startRun(); return false; } }];
      } else {
        const was = D2.d[M.day];
        D2.d[M.day] = Math.max(was || 0, won ? mine.pts : 0);
        K.daily(ID, mine.pts + ' points', { day: M.day, failed: !won });
        title = won ? 'Daily dig won' : who + ' wins the daily';
        rows = [['Points', String(mine.pts)], ['Streak', K.plural(K.streak(Object.keys(D2.d).reduce((o, k) => { if (D2.d[k] > 0) o[k] = 1; return o; }, {}), today).cur, 'day')]];
        btns = [{ label: 'Again', icon: 'restart', run: () => { again(); return false; } }, { label: 'Digs', icon: 'grid', go: true, run: () => { go({ mode: 'lv', n: reach(D.state), att: 0 }); return false; } }];
      }
      D.save(); save();
      F.play(won ? 'win' : 'lose');
      F.result({ title, stars: M.mode === 'lv' || M.mode === 'day' ? st : null, rows, party: won && st >= 2, buttons: btns });
    }

    // ---- sheets
    function levels() {
      const at = reach(D.state);
      const s = F.sheet({ title: 'Digs', html: '<div class="ck-cells">' + LEVELS.map((l, k) => {
        const n = k + 1, st = D.state.ex[levelId(n)], locked = n > at;
        return `<button class="ck-cell${st ? ' done' : ''}" data-n="${n}"${M && M.mode === 'lv' && M.n === n ? ' aria-current="true"' : ''}${locked ? ' disabled' : ''} aria-label="Dig ${n}">${n}${st ? K.stars(st) : locked ? K.icon('lock') : ''}</button>`;
      }).join('') + '</div>' });
      s.body.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b && !b.disabled) go({ mode: 'lv', n: +b.dataset.n, att: 0 }); });
      const here = s.q('[aria-current]'); if (here) here.scrollIntoView({ block: 'center' });
    }
    function settings() {
      const wrap = K.el('div', { class: 'bt-set ck-fields' });
      const row = (label, node) => K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, label), node]);
      wrap.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => F.setSound(v) }));
      wrap.append(row('Rivals', K.seg({ options: [[0, 'Relaxed'], [1, 'Normal'], [2, 'Sharp']], value: P.lvl, onChange: v => { P.set('lvl', +v); if (S && M && M.mode !== 'day') { S.lvl = +v; M.lvl = +v; save(); think2(); draw(); } } })));
      wrap.append(row('Rivals move', K.seg({ options: [[0, 'Calm'], [1, 'Quick']], value: P.fast, onChange: v => P.set('fast', +v) })));
      wrap.append(K.toggle({ label: 'Hourglasses on tiles', value: !!P.pips, onChange: v => { P.set('pips', v ? 1 : 0); draw(); } }));
      const rs = K.el('button', { class: 'ck-b no full', type: 'button' }, 'Start over');
      rs.addEventListener('click', () => { F.confirm({ title: 'Start over?', text: 'Every star, best and relic is cleared on all your devices.', ok: 'Start over', no: true }).then(ok => { if (!ok) return; D.state = clean({}); D.save(); P.set('game', null); go({ mode: 'lv', n: 1, att: 0 }); }); });
      wrap.append(rs);
      F.sheet({ title: 'Settings', node: wrap });
    }
    function cabinet() {
      const kinds = Object.keys(RELICS).filter(k => !RELICS[k].junk && k !== 'hilt' && k !== 'blade');
      const s = F.sheet({ title: 'Cabinet', html: '<div class="bt-cab">' + kinds.map(k => `<figure><canvas data-k="${k}"></canvas><figcaption>${K.esc(RELICS[k].n)}${D.state.cab[k] ? ' ×' + D.state.cab[k] : ''}</figcaption></figure>`).join('') + '</div>' });
      s.qa('canvas').forEach(cv => {
        const k = cv.dataset.k, sz = G.sizeOf(k, 0), u = Math.min(92 / sz[0], 64 / sz[1]), dpr = Math.min(3, window.devicePixelRatio || 1);
        cv.width = 96 * dpr; cv.height = 68 * dpr; cv.style.width = '96px'; cv.style.height = '68px';
        const g = cv.getContext('2d'); g.scale(dpr, dpr);
        g.drawImage(artOf(k, u, D.state.cab[k] ? null : 'rgba(120,105,85,.45)'), (96 - sz[0] * u) / 2, (68 - sz[1] * u) / 2, sz[0] * u, sz[1] * u);
      });
    }

    // ---- where everything stands
    function layout() {
      const st = F.q('.bt-stage'), w = st.clientWidth, h = st.clientHeight;
      if (!w || !h || !S) return;
      C.size(w, h);
      // wide: the site turned a quarter, the camp at its left, the track and the card beside it
      const side = w > h * 1.15, rot = side && S.h > S.w, cols = rot ? S.h : S.w, rows = rot ? S.w : S.h;
      let rib, card, u, bx, by, camp;
      if (!side) {
        rib = { x: 8, y: 6, w: w - 16, h: K.clamp(Math.round(h * 0.085), 50, 66) };
        card = { x: 8, y: rib.y + rib.h + 6, w: w - 16, h: K.clamp(Math.round(h * 0.095), 56, 84) };
        const top = card.y + card.h + 8, room = h - top - 50;
        u = Math.floor(Math.min((w - 12) / cols, room / rows, 86));
        const spare = Math.max(0, Math.floor((room - u * rows - 30) / 3));
        if (spare > 4) { rib.y += spare; card.y += spare; }
        bx = Math.round((w - u * cols) / 2); by = Math.round(top + (spare > 4 ? spare : 0));
        camp = { x: bx, y: by + u * rows, w: u * cols, h: Math.min(h - by - u * rows - 4, Math.max(50, Math.round(u * 1.1))) };
      } else {
        const col = K.clamp(Math.round(w * 0.34), 200, 360), cw = rot ? K.clamp(Math.round(h * 0.14), 34, 54) : 0, ch = rot ? 0 : K.clamp(Math.round(h * 0.08), 28, 44);
        u = Math.floor(Math.min((w - col - 28 - cw) / cols, (h - 12 - ch) / rows, 86));
        bx = Math.round(8 + cw + Math.max(0, (w - col - 24 - cw - u * cols) / 2)); by = Math.round(6 + Math.max(0, (h - 12 - ch - u * rows) / 2));
        camp = rot ? { x: bx - cw, y: by, w: cw, h: u * rows } : { x: bx, y: by + u * rows, w: u * cols, h: ch };
        rib = { x: w - col - 8, y: 8, w: col, h: 62 };
        card = { x: w - col - 8, y: rib.y + rib.h + 8, w: col, h: K.clamp(Math.round(h * 0.28), 76, 130) };
      }
      Lo = { w, h, side, rot, cols, rows, rib, card, u, bx, by, camp };
      F.root.classList.toggle('bt-side', side);
      draw();
    }
    // a tile on the screen (turned: the bottom of the site at the left)
    const tileXY = i => { const x = i % S.w, y = (i / S.w) | 0; return Lo.rot ? [Lo.bx + (S.h - 1 - y) * Lo.u, Lo.by + x * Lo.u] : [Lo.bx + x * Lo.u, Lo.by + y * Lo.u]; };
    const campXY = pi => { const c = Lo.camp, d = (pi - (S.P.length - 1) / 2) * Math.min(Lo.u * 0.55, 34); return Lo.rot ? [c.x + c.w * 0.5, c.y + c.h / 2 + d] : [c.x + c.w / 2 + d, c.y + Math.min(c.h * 0.55, Lo.u * 0.5)]; };
    function tileAt(x, y) {
      if (!Lo || !S) return -1;
      const c = Math.floor((x - Lo.bx) / Lo.u), r = Math.floor((y - Lo.by) / Lo.u);
      if (c < 0 || r < 0 || c >= Lo.cols || r >= Lo.rows) return -1;
      return Lo.rot ? (S.h - 1 - c) * S.w + r : r * S.w + c;
    }
    // a digger's spot: its tile (several on one tile stand side by side), or the camp
    function spot(pi, at) {
      if (at == null) at = S.P[pi].at;
      if (at < 0) return campXY(pi);
      const [x, y] = tileXY(at), same = S.P.map((p, j) => j).filter(j => S.P[j].at === at && (V.shown[at] || j === pi)), k = same.indexOf(pi), n = same.length;
      return [x + Lo.u * (n > 1 ? 0.62 + (k - (n - 1) / 2) * 0.3 : 0.74), y + Lo.u * 0.72];
    }

    // ---- the picture
    function draw() {
      if (!Lo || !S || !F.open) return;
      const g = C.clear(), u = Lo.u, cols = K.colors(), now = performance.now() / 1000;
      const sh = fx.find(f => f.k === 'shake');
      g.save();
      if (sh && !still()) g.translate(Math.sin(sh.t * 90) * 3 * (1 - sh.t / sh.d), 0);
      drawBoard(g, u, now, cols);
      drawRibbon(g, cols);
      drawCard(g, cols);
      g.restore();
      C.el.setAttribute('aria-label', describe());
    }
    function drawBoard(g, u, now, cols) {
      const { bx, by, camp } = Lo, W = Lo.cols * u, H = Lo.rows * u, me = viewer(), myTurn = S.P[current(S)].hum && !cur && !Q.length && !S.over;
      // the site: a frame of trodden earth, the camp below (or at the left)
      const x0 = Math.min(bx, camp.x), y0 = by, x1 = Math.max(bx + W, camp.x + camp.w), y1 = Math.max(by + H, camp.y + camp.h);
      g.fillStyle = '#5a4128'; K.rr(g, x0 - 6, y0 - 6, x1 - x0 + 12, y1 - y0 + 10, 10); g.fill();
      g.fillStyle = '#6b8a46'; g.fillRect(camp.x, camp.y, camp.w, camp.h);
      g.fillStyle = K.alpha('#4f6b32', 0.8); for (let k = 0; k < (camp.w * camp.h) / 160; k++) g.fillRect(camp.x + 3 + ((k * 73) % 97) / 97 * (camp.w - 8), camp.y + 3 + ((k * 41) % 89) / 89 * (camp.h - 10), 2, 5);
      // tents in the players' colors, at the back of the camp
      S.P.forEach((p, i) => { const ts = Math.min(13, (Lo.rot ? camp.w : camp.h) * 0.3), tx = Lo.rot ? camp.x + camp.w / 2 : camp.x + 10 + i * Math.min(30, camp.w / 6), ty = Lo.rot ? camp.y + camp.h - 8 - i * ts * 2.2 : camp.y + camp.h - 6; g.fillStyle = K.mix(LOOKS[p.look % 4][0], '#e8dcc0', 0.45); g.beginPath(); g.moveTo(tx, ty - ts * 1.4); g.lineTo(tx + ts, ty); g.lineTo(tx - ts, ty); g.closePath(); g.fill(); g.fillStyle = K.alpha('#000', 0.35); g.beginPath(); g.moveTo(tx, ty - ts * 1.2); g.lineTo(tx + ts * 0.3, ty); g.lineTo(tx - ts * 0.3, ty); g.fill(); });
      const B = me >= 0 && S.P[me].know.length ? S.P[me].know : [];
      for (let i = 0; i < S.n; i++) {
        const [x, y] = tileXY(i), shown = V.shown[i] && S.dug[i];
        if (S.water[i]) {
          g.fillStyle = '#4d7fa8'; g.fillRect(x, y, u, u);
          g.strokeStyle = K.alpha('#d8ecf8', 0.55); g.lineWidth = Math.max(1, u * 0.03);
          for (let k = 0; k < 2; k++) { const yy = y + u * (0.35 + k * 0.35), ph = now * (still() ? 0 : 1.5) + i; g.beginPath(); for (let s = 0; s <= 8; s++) { const xx = x + u * s / 8; g.lineTo(xx, yy + Math.sin(s + ph) * u * 0.04); } g.stroke(); }
          if (S.water[i] === 2) { g.fillStyle = '#9a7048'; g.fillRect(x + u * 0.18, y, u * 0.64, u); g.strokeStyle = '#5a3d22'; g.lineWidth = 1; for (let k = 1; k < 5; k++) { g.beginPath(); g.moveTo(x + u * 0.18, y + u * k / 5); g.lineTo(x + u * 0.82, y + u * k / 5); g.stroke(); } }
          continue;
        }
        if (!shown) {
          g.drawImage(texOf(S.soil[i], i % 3, u), x, y, u, u);
          g.fillStyle = K.alpha('#ffffff', 0.16); g.fillRect(x, y, u, 2); g.fillRect(x, y, 2, u);
          g.fillStyle = K.alpha('#000000', 0.22); g.fillRect(x, y + u - 2, u, 2); g.fillRect(x + u - 2, y, 2, u);
          continue;
        }
        // a hole: earth with shards, or a piece of the drawing
        g.fillStyle = '#3e2b1b'; g.fillRect(x, y, u, u);
        g.fillStyle = '#5a3f27'; g.fillRect(x + 3, y + 3, u - 6, u - 6);
        g.fillStyle = K.alpha('#000', 0.35); g.fillRect(x + 3, y + 3, u - 6, Math.max(3, u * 0.08));
        const pc = S.pc[i];
        if (pc) {
          const R = S.R[pc.r];
          g.save(); g.beginPath(); g.rect(x + 3, y + 3, u - 6, u - 6); g.clip();
          if (R.junk) g.globalAlpha = 0.85;
          placeArt(g, R, u);
          g.restore();
          if (S.cr[i]) cracks(g, x, y, u, i);
          if (!R.junk) { const L2 = LOOKS[S.P[S.dug[i] - 1].look % 4]; shapePath(g, L2[1], x + u * 0.15, y + u * 0.15, Math.max(4, u * 0.08)); g.fillStyle = L2[0]; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.2; g.stroke(); }
        } else {
          const fogged = S.fog && S.dug[i] !== me + 1;
          if (fogged) { g.fillStyle = K.alpha('#d8d4cc', 0.28); [[0.35, 0.4, 0.3], [0.62, 0.6, 0.26], [0.45, 0.72, 0.2]].forEach(m => { g.beginPath(); g.ellipse(x + u * m[0], y + u * m[1], u * m[2], u * m[2] * 0.45, 0, 0, TAU); g.fill(); }); }
          else { const r = K.rng('sh' + i); for (let k = 0; k < S.sh[i]; k++) shard(g, x + u * (0.25 + 0.5 * ((k * 0.37 + r()) % 1)), y + u * (0.3 + 0.18 * k + r() * 0.1), u * 0.13, r() * 6); }
        }
      }
      // telegram tips (only for the one who read them)
      B.forEach(i => { if (S.dug[i] && V.shown[i]) return; const [x, y] = tileXY(i); g.save(); g.setLineDash([4, 3]); g.strokeStyle = '#fff3b0'; g.lineWidth = 2.5; g.strokeRect(x + 4, y + 4, u - 8, u - 8); g.restore(); token(g, 'tele', x + u * 0.78, y + u * 0.24, Math.max(7, u * 0.13)); });
      // prices: an hourglass for each hour, for whoever plays at this device now
      if (P.pips && me >= 0 && !S.over) {
        const p = S.P[me];
        for (let i = 0; i < S.n; i++) {
          if (!diggable(S, i) || (V.shown[i] === false && S.dug[i])) continue;
          const c = price(S, me, i, false), [x, y] = tileXY(i), fs = Math.round(K.clamp(u * 0.24, 12, 16)), s = fs * 0.36;
          g.font = '800 ' + fs + 'px ' + cols.font; g.textAlign = 'left'; g.textBaseline = 'middle';
          const tw = g.measureText(String(c)).width, bw2 = s * 2.9 + tw + 6, by2 = y + u - fs - 4;
          g.fillStyle = K.alpha('#fff8e6', myTurn ? 0.78 : 0.4); K.rr(g, x + 3, by2, bw2, fs + 2, (fs + 2) / 2); g.fill();
          const col = myTurn ? '#2a1c10' : K.alpha('#2a1c10', 0.5);
          glass(g, x + 4 + s * 1.4, by2 + (fs + 2) / 2, s, col);
          g.fillStyle = col; g.fillText(String(c), x + 4 + s * 2.9, by2 + (fs + 2) / 2 + 0.5);
        }
      }
      // what the rivals are after
      if (myTurn && !S.fog) intents.forEach(([pi, i]) => { const [x, y] = tileXY(i), L2 = LOOKS[S.P[pi].look % 4]; shapePath(g, L2[1], x + u * 0.82, y + u * 0.2, Math.max(4, u * 0.075)); g.strokeStyle = L2[0]; g.lineWidth = 2; g.stroke(); g.fillStyle = K.alpha('#ffffff', 0.5); g.fill(); });
      // your finger: the tile under it; held, a ring fills: careful
      const hi = press ? press.i : hover;
      if (hi >= 0 && myTurn && diggable(S, hi)) {
        const [x, y] = tileXY(hi);
        g.strokeStyle = '#fff6d8'; g.lineWidth = 3; g.strokeRect(x + 1.5, y + 1.5, u - 3, u - 3);
        if (press) {
          const k = K.clamp((performance.now() - press.t0 - 90) / (HOLD - 90), 0, 1);
          if (k > 0) { g.beginPath(); g.arc(x + u / 2, y + u / 2, u * 0.32, -Math.PI / 2, -Math.PI / 2 + k * TAU); g.strokeStyle = k >= 1 ? '#ffd24a' : '#fff6d8'; g.lineWidth = Math.max(3, u * 0.07); g.stroke(); }
          if (k >= 1) brush(g, x + u / 2, y + u / 2, u * 0.22);
        }
      }
      // the diggers
      const order = S.P.map((p, i) => i).sort((a, b) => spot(a)[1] - spot(b)[1]);
      order.forEach(pi => {
        let [x, y] = spot(pi), o = {};
        if (cur && cur.ev.pi === pi) {
          const e = cur.ev, a = spot(pi, e.from < 0 ? -1 : e.from), b = spot(pi, e.i), k = K.clamp(cur.t / cur.walk, 0, 1), m = k * k * (3 - 2 * k);
          x = a[0] + (b[0] - a[0]) * m; y = a[1] + (b[1] - a[1]) * m;
          o.hop = k < 1 ? Math.abs(Math.sin(k * Math.PI * Math.max(1, Math.min(4, e.steps)))) : 0;
          o.swing = k >= 1 ? Math.sin(K.clamp((cur.t - cur.walk) / cur.dig, 0, 1) * Math.PI) : 0;
          o.flip = b[0] < a[0];
        } else if (Q.some(e => e.pi === pi)) { const e = Q.find(q => q.pi === pi); [x, y] = spot(pi, e.from); }
        const isCur = current(S) === pi && !cur && !Q.length && !S.over;
        if (isCur && !still()) o.hop = Math.max(o.hop || 0, Math.abs(Math.sin(now * 3)) * 0.25);
        digger(g, x, y, Math.min(u * 0.62, 48), S.P[pi].look, o);
      });
      // effects on the board
      fx.forEach(f => {
        const k = f.t / f.d;
        if (f.k === 'dust') { const [x, y] = tileXY(f.i), r = K.rng('d' + f.seed); g.fillStyle = K.alpha('#c9a77a', 0.7 * (1 - k)); for (let n = 0; n < 9; n++) { const a = r() * TAU, d = u * (0.15 + 0.45 * k) * (0.5 + r()); g.beginPath(); g.arc(x + u / 2 + Math.cos(a) * d, y + u / 2 + Math.sin(a) * d * 0.7 - k * u * 0.2, u * 0.05 * (1 - k * 0.5), 0, TAU); g.fill(); } }
        if (f.k === 'shine') { const [x, y] = tileXY(f.i); g.strokeStyle = K.alpha('#fff2a8', 1 - k); g.lineWidth = 3; g.strokeRect(x + 2 - k * 6, y + 2 - k * 6, u - 4 + k * 12, u - 4 + k * 12); }
        if (f.k === 'no') { const [x, y] = tileXY(f.i); g.strokeStyle = K.alpha('#ff6a50', 1 - k); g.lineWidth = 3; g.strokeRect(x + 2, y + 2, u - 4, u - 4); }
        if (f.k === 'tele') { const [x, y] = tileXY(f.i); g.strokeStyle = K.alpha('#fff3b0', 1 - k); g.lineWidth = 4; g.beginPath(); g.arc(x + u / 2, y + u / 2, u * (0.3 + k * 0.9), 0, TAU); g.stroke(); }
        if (f.k === 'pts') {
          const [x, y] = tileXY(f.i), to = scoreAt(f.pi), m = K.clamp((k - 0.25) / 0.75, 0, 1), e2 = m * m;
          const px = x + u / 2 + (to[0] - x - u / 2) * e2, py = y + u * 0.3 - (1 - m) * u * 0.25 * Math.min(1, k * 4) + (to[1] - y - u * 0.3) * e2;
          g.font = '800 ' + Math.round(Math.max(16, u * 0.36) * (1 - e2 * 0.4)) + 'px ' + cols.font; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.lineWidth = 4; g.strokeStyle = 'rgba(30,18,8,.8)'; g.strokeText('+' + f.n, px, py); g.fillStyle = f.n > 1 ? '#ffe07a' : '#f3e6cc'; g.fillText('+' + f.n, px, py);
        }
      });
    }
    function brush(g, x, y, s) { g.save(); g.translate(x, y); g.rotate(-0.6); g.fillStyle = '#7a5230'; g.fillRect(-s * 0.12, -s, s * 0.24, s * 1.1); g.fillStyle = '#e8d6a8'; K.rr(g, -s * 0.38, s * 0.05, s * 0.76, s * 0.7, s * 0.15); g.fill(); g.restore(); }
    function shard(g, x, y, s, a) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(-s, -s * 0.4); g.lineTo(s * 0.8, -s * 0.6); g.lineTo(s, s * 0.5); g.lineTo(-s * 0.5, s * 0.6); g.closePath(); g.fillStyle = '#d0784a'; g.fill(); g.strokeStyle = '#f6d0a8'; g.lineWidth = 1.2; g.stroke(); g.restore(); }
    // the drawing of relic R, laid where it lies, turned; the caller clips
    function placeArt(g, R, u) {
      const bb = G.sizeOf(R.kind, R.rot), [x, y] = tileXY(Lo.rot ? (R.y + bb[1] - 1) * S.w + R.x : R.y * S.w + R.x), sz = G.sizeOf(R.kind, 0), img = artOf(R.kind, u), rot = (R.rot + (Lo.rot ? 1 : 0)) % 4;
      g.save(); g.translate(x, y);
      if (rot === 1) { g.translate(sz[1] * u, 0); g.rotate(Math.PI / 2); } else if (rot === 2) { g.translate(sz[0] * u, sz[1] * u); g.rotate(Math.PI); } else if (rot === 3) { g.translate(0, sz[0] * u); g.rotate(-Math.PI / 2); }
      g.drawImage(img, 0, 0, sz[0] * u, sz[1] * u);
      g.restore();
    }

    // ---- the track: hours along a tape, the players' markers on it, what lies there
    let ribA = 0;
    function ribScale() {
      const r = Lo.rib, span = K.clamp(Math.round(r.w / 30), 8, 18), lo = Math.min.apply(null, V.t);
      const want = Math.max(0, Math.floor(lo) - 1); ribA = cur || Q.length ? ribA + (want - ribA) * 0.15 : want;
      if (Math.abs(ribA - want) < 0.02) ribA = want;
      return { a: ribA, k: (r.w - 28) / span, x0: r.x + 16 };
    }
    function drawRibbon(g, cols) {
      const r = Lo.rib, sc = ribScale(), X = t => sc.x0 + (t - sc.a) * sc.k, ty = r.y + r.h * 0.62;
      g.save();
      g.fillStyle = 'rgba(0,0,0,.18)'; K.rr(g, r.x + 1, r.y + r.h * 0.42 + 2, r.w, r.h * 0.56, 8); g.fill();
      g.fillStyle = PAPER; K.rr(g, r.x, r.y + r.h * 0.42, r.w, r.h * 0.56, 8); g.fill();
      g.beginPath(); K.rr(g, r.x, r.y, r.w, r.h, 8); g.clip();
      // hours
      g.strokeStyle = K.alpha(INK, 0.55); g.fillStyle = INK; g.font = '600 12px ' + cols.font; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let t = Math.floor(sc.a); X(t) < r.x + r.w; t++) { const x = X(t); if (x < r.x) continue; g.lineWidth = t % 2 ? 1 : 1.5; g.beginPath(); g.moveTo(x, r.y + r.h * 0.42); g.lineTo(x, r.y + r.h * (t % 2 ? 0.5 : 0.56)); g.stroke(); if (!(t % 2)) { g.fillStyle = K.alpha(INK, 0.7); g.fillText(String(t), x, r.y + r.h * 0.84); } }
      // the lead you have: the band to the next rival
      const c = current(S), mine = S.P[c].hum && !S.over;
      if (mine && !cur && !Q.length) {
        const nt = Math.min.apply(null, S.P.map((p, i) => (i === c ? 1e9 : p.t)));
        if (nt < 1e9) { const ex = Math.min(X(nt), S.end ? X(S.end) : 1e9); g.fillStyle = K.alpha(LOOKS[S.P[c].look % 4][0], 0.22); g.fillRect(X(S.P[c].t), r.y + r.h * 0.42, Math.max(3, ex - X(S.P[c].t)), r.h * 0.56);
          const lead = Math.min(nt, S.end || 1e9) - S.P[c].t, bx2 = (X(S.P[c].t) + ex) / 2;
          if (lead > 0 && ex - X(S.P[c].t) > 40 && !press && hover < 0) { g.font = '800 12px ' + cols.font; g.textAlign = 'left'; g.textBaseline = 'middle'; const tw = g.measureText(String(lead)).width; glass(g, bx2 - tw / 2 - 3, r.y + r.h * 0.6, 3.6, INK); g.fillStyle = INK; g.fillText(String(lead), bx2 - tw / 2 + 3, r.y + r.h * 0.6 + 0.5); } }
      }
      // the end of the day
      if (S.end) { const xe = X(S.end); if (xe < r.x + r.w) { g.fillStyle = 'rgba(40,30,60,.55)'; g.fillRect(xe, r.y + r.h * 0.42, r.x + r.w - xe, r.h * 0.56); g.fillStyle = '#2a2040'; g.fillRect(xe - 1.5, r.y + r.h * 0.08, 3, r.h * 0.9); for (let k = 0; k < 6; k++) { g.fillStyle = (k + (k >> 1)) % 2 ? '#fff' : '#2a2040'; g.fillRect(xe + 1.5 + (k % 2) * 6, r.y + r.h * 0.08 + (k >> 1) * 6, 6, 6); } } }
      // things on the track
      S.tk.forEach(k => { if (k.by >= 0) return; const x = X(k.h); if (x < r.x - 10 || x > r.x + r.w + 10) return; token(g, k.k, x, r.y + r.h * 0.63, Math.min(10, r.h * 0.15)); });
      // a pressed tile: where your marker would land, and who goes then
      const pi2 = press ? press.i : hover;
      let ghost = null;
      if (mine && pi2 >= 0 && diggable(S, pi2) && !cur && !Q.length) {
        const care = press && performance.now() - press.t0 >= HOLD, cost = price(S, c, pi2, care), nx = nextAfter(S, c, cost);
        ghost = { x: X(S.P[c].t + cost), nx, cost };
      }
      // markers: stacked when they share an hour
      const seen = {};
      S.P.map((p, i) => i).sort((a, b) => V.t[a] - V.t[b]).forEach(pi => {
        const t = V.t[pi], key = Math.round(t * 4), n = seen[key] = (seen[key] || 0) + 1, x0 = Math.min(r.x + r.w - 10, X(t)), x = x0 + (n - 1) * 15, L2 = LOOKS[S.P[pi].look % 4];
        const big = current(S) === pi && !S.over, s = Math.min(r.h * (big ? 0.2 : 0.16), big ? 12 : 10);
        g.beginPath(); g.moveTo(x, r.y + r.h * 0.25); g.lineTo(x0, r.y + r.h * 0.5); g.strokeStyle = K.alpha(cols.text, 0.6); g.lineWidth = 1.5; g.stroke();
        shapePath(g, L2[1], x, r.y + r.h * 0.25, s); g.fillStyle = L2[0]; g.fill(); g.strokeStyle = big ? '#fff' : K.mix(L2[0], '#000', 0.4); g.lineWidth = big ? 2.5 : 1.5; g.stroke();
        g.fillStyle = '#fff'; g.font = '800 ' + Math.round(s * 1.05) + 'px ' + cols.font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(S.P[pi].n[0], x, r.y + r.h * 0.25 + (L2[1] === 'tri' ? s * 0.2 : 0) + 0.5);
      });
      if (ghost) {
        const L2 = LOOKS[S.P[c].look % 4], x = Math.min(r.x + r.w - 10, ghost.x);
        g.save(); g.setLineDash([3, 3]); shapePath(g, L2[1], x, r.y + r.h * 0.25, 11); g.strokeStyle = L2[0]; g.lineWidth = 2; g.stroke(); g.restore();
        const who = ghost.nx < 0 ? 'day ends' : ghost.nx === c ? 'again' : 'then ' + S.P[ghost.nx].n;
        g.font = '700 12px ' + cols.font; const tw = g.measureText(who).width + 10, lx = K.clamp(x + 16, r.x + 2, r.x + r.w - tw - 2);
        g.fillStyle = K.alpha(PAPER, 0.95); K.rr(g, lx, r.y + r.h * 0.08, tw, 18, 9); g.fill(); g.fillStyle = INK; g.textAlign = 'left'; g.fillText(who, lx + 5, r.y + r.h * 0.08 + 9.5);
      } else if (mine && !cur && !Q.length && S.P.filter(p => p.hum).length > 1) {
        g.font = '700 12px ' + cols.font; g.fillStyle = INK; g.textAlign = 'left'; g.fillText(S.P[c].n + "'s go", X(S.P[c].t) + 14, r.y + r.h * 0.12 + 6);
      }
      g.restore();
    }

    // ---- the card: the relic as it will be, the pieces found; the points
    let scorePos = [];
    const scoreAt = pi => scorePos[pi] || [Lo.card.x + Lo.card.w - 20, Lo.card.y + 20];
    function drawCard(g, cols) {
      const c = Lo.card, real = S.R.filter(q => !q.junk);
      g.fillStyle = PAPER; K.rr(g, c.x, c.y, c.w, c.h, 10); g.fill(); g.strokeStyle = PAPER2; g.lineWidth = 2; g.stroke();
      // the scores, at the right
      const n = S.P.length, rows = n > 2 && c.h > 70 ? 2 : 1, per = Math.ceil(n / rows), fsz = Math.round(Math.min(22, c.h / rows * 0.4)), ss = Math.min(9, c.h / rows * 0.17);
      g.font = '800 ' + fsz + 'px ' + cols.font;
      const chip = ss * 2 + 8 + g.measureText('88').width + 8, sx = c.x + c.w - 6 - per * chip, lead = ranking(S)[0];
      scorePos = [];
      S.P.forEach((p, i) => {
        const row = Math.floor(i / per), col = i % per, x0 = sx + col * chip, y = c.y + (row + 0.5) * c.h / rows, L2 = LOOKS[p.look % 4], cx = x0 + ss + 2;
        shapePath(g, L2[1], cx, y, ss); g.fillStyle = L2[0]; g.fill(); g.strokeStyle = current(S) === i && !S.over ? INK : 'transparent'; g.lineWidth = 2; g.stroke();
        g.fillStyle = INK; g.font = '800 ' + fsz + 'px ' + cols.font; g.textAlign = 'left'; g.textBaseline = 'middle';
        const shown = p.pts - fx.filter(f => f.k === 'pts' && f.pi === i && f.t < f.d * 0.95).reduce((a, f) => a + f.n, 0) - Q.concat(cur ? [cur.ev] : []).filter(e => e.pi === i).reduce((a, e) => a + e.gain, 0);
        g.fillText(String(shown), cx + ss + 5, y + 1);
        if (lead === i && p.pts > 0) { g.fillStyle = '#d9a628'; g.beginPath(); g.moveTo(cx - ss, y - ss - 2); g.lineTo(cx - ss * 0.5, y - ss - 7); g.lineTo(cx, y - ss - 3); g.lineTo(cx + ss * 0.5, y - ss - 7); g.lineTo(cx + ss, y - ss - 2); g.fill(); }
        scorePos[i] = [cx + ss, y];
      });
      // the relics: silhouettes, found pieces drawn, with the finder's mark
      const label = M.mode === 'lv' ? 'Dig ' + M.n : M.mode === 'run' ? 'Run ' + (M.k + 1) : M.mode === 'day' ? 'Daily' : '';
      if (label) { g.font = '700 12px ' + cols.font; g.fillStyle = K.alpha(INK, 0.6); g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(label, c.x + 8, c.y + 5); }
      const top = c.y + (label ? 19 : 6), left = c.x + 10, room = sx - left - 8, sizes = real.map(q => G.sizeOf(q.kind, 0)), sumW = sizes.reduce((a, s) => a + s[0], 0) + (real.length - 1) * 0.5, maxH = Math.max.apply(null, sizes.map(s => s[1]));
      const cs = Math.max(6, Math.min((c.y + c.h - 5 - top) / maxH, room / sumW, 34));
      let x = left + Math.max(0, (room - sumW * cs) / 2);
      real.forEach((q, k) => {
        const sz = sizes[k], y = top + (c.y + c.h - 5 - top - sz[1] * cs) / 2;
        g.drawImage(artOf(q.kind, cs, 'rgba(70,52,34,.28)'), x, y, sz[0] * cs, sz[1] * cs);
        const img = artOf(q.kind, cs);
        G.cellsOf(q.kind).forEach((cc, ci) => {
          const tile = q.cells[ci];
          if (!S.dug[tile] || !V.shown[tile]) return;
          const px = x + cc[0] * cs, py = y + cc[1] * cs;
          g.drawImage(img, cc[0] * cs * img.width / (sz[0] * cs), cc[1] * cs * img.height / (sz[1] * cs), img.width / sz[0], img.height / sz[1], px, py, cs, cs);
          if (S.cr[tile]) { g.strokeStyle = 'rgba(25,14,6,.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(px + cs * 0.3, py); g.lineTo(px + cs * 0.5, py + cs * 0.5); g.lineTo(px + cs * 0.4, py + cs); g.stroke(); }
          const L2 = LOOKS[S.P[S.dug[tile] - 1].look % 4]; shapePath(g, L2[1], px + cs * 0.8, py + cs * 0.8, Math.max(2.5, cs * 0.16)); g.fillStyle = L2[0]; g.fill();
        });
        x += (sz[0] + 0.5) * cs;
      });
    }
    function describe() {
      const me = viewer(), real = S.R.filter(q => !q.junk);
      return 'Dig site, ' + S.w + ' by ' + S.h + '. ' + real.map(q => RELICS[q.kind].n + ': ' + q.cells.filter(c => S.dug[c]).length + ' of ' + q.cells.length + ' pieces lifted').join('. ') + '. ' +
        S.P.map(p => p.n + ' ' + p.pts + ' points, ' + p.t + ' hours').join('; ') + '. ' + (S.over ? 'Over.' : S.P[current(S)].n + ' to go.') + (me >= 0 && cursor >= 0 ? ' Tile ' + (cursor % S.w + 1) + ', ' + (((cursor / S.w) | 0) + 1) + ': ' + (diggable(S, cursor) ? price(S, me, cursor, false) + ' hours' : 'lifted') : '');
    }

    // ---- the finger: tap digs, hold digs carefully; the mouse: hover shows, Shift digs carefully
    F.off(K.drag(C.el, {
      down(p) {
        if (!S) return false;
        const was = flush();
        if (S.over) { if (endAt > 0) { endAt = performance.now(); LOOP.start(); } return false; }
        const i = tileAt(p.x, p.y);
        if (i < 0 || !S.P[current(S)].hum) return was;
        press = { i, t0: performance.now(), shift: !!(p.e && p.e.shiftKey) }; hover = -1; cursor = -1;
        LOOP.start(); return true;
      },
      move(p) { if (!press) return; const i = tileAt(p.x, p.y); if (i !== press.i) { press.i = i; press.t0 = performance.now(); } },
      up(p, e) {
        if (!press) return;
        const i = press.i, care = performance.now() - press.t0 >= HOLD || (e && e.shiftKey);
        press = null;
        if (i >= 0) dig(i, care); else draw();
      },
      cancel() { press = null; draw(); }
    }));
    F.on(C.el, 'pointermove', e => { if (e.pointerType !== 'mouse' || press) return; const r = C.el.getBoundingClientRect(), i = tileAt(e.clientX - r.left, e.clientY - r.top); if (i !== hover) { hover = i; draw(); } });
    F.on(C.el, 'pointerleave', () => { if (hover >= 0) { hover = -1; draw(); } });
    F.onTheme(() => draw());

    F.peek = () => ({
      mode: M && M.mode, n: M && M.n, over: !!(S && S.over), turn: S ? current(S) : -1, mine: !!(S && !S.over && S.P[current(S)].hum), busy: !!(cur || Q.length),
      P: S ? S.P.map(p => ({ n: p.n, t: p.t, pts: p.pts, at: p.at })) : [], log: S ? S.log.length : 0,
      tile: i => { const [x, y] = tileXY(i), r = C.el.getBoundingClientRect(); return [r.left + x + Lo.u / 2, r.top + y + Lo.u / 2]; },
      best: () => { if (!S || S.over) return -1; const b = beliefs(S, viewer()); let m = -1, v = -1; for (let i = 0; i < S.n; i++) if (diggable(S, i) && b[i] / price(S, viewer(), i, false) > v) { v = b[i] / price(S, viewer(), i, false); m = i; } return m; },
      pieces: () => S ? S.R.filter(q => !q.junk).reduce((a, q) => a.concat(q.cells.filter(c => !S.dug[c])), []) : [],
      w: S && S.w, h: S && S.h, u: Lo && Lo.u,
      play: (n, att) => go({ mode: 'lv', n, att: att | 0 })
    });

    // ---- go on where it was left
    const was = P.game;
    let ok = false;
    if (was && was.m && Array.isArray(was.log) && /^(lv|run|day|two)$/.test(was.m.mode)) { try { go(was.m, was.log); ok = true; } catch (e) { P.set('game', null); } }
    if (!ok) go({ mode: 'lv', n: reach(D.state), att: 0 });
  }

  Cade.registerWidget({
    name: 'Borrowed Time',
    description: 'Race rival diggers to a buried relic: tap a tile to dig, and whoever has spent the fewest hours goes next',
    icon: '⛏️',
    tags: 'game,board game,strategy,dig,relic,archaeology,time track,deduction,race,pass and play,daily,endless',
    open
  });
})();
