/* Bell Diver — a wreck in black water, seen only by sound. A click or a ping runs out at the speed of sound and lights
 * what it meets for a moment; every echo also tells something in the wreck where you are. The cable ship Pellucid, five
 * decks and the seabed around her (belldiver-world.js), papers and calls on the telephone line (belldiver-story.js).
 * The rules below need no page: node txt/widgets/belldiver/belldiver.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // Tiles. Water: . and space, / and V (open doors), v (over the side: you sink to the seabed)
  // =========================================================================
  const SOLIDS = '#=%*&X+WNGQ';
  const solid = ch => SOLIDS.indexOf(ch) >= 0;
  const MAT = { '#': 'iron', '&': 'iron', '+': 'iron', 'W': 'iron', 'G': 'iron', '=': 'wood', '%': 'soft', 'N': 'soft', '*': 'stone', 'Q': 'hollow' };
  // how loudly each answers (0: not at all), how long it rings
  const ANSWERS = { iron: 1, stone: 0.78, wood: 0.55, soft: 0.2, hollow: 0.9 };
  const TILE_M = 1.5;                                  // meters in a tile, for the words
  const DOORS = { '+': '/', '/': '+', 'W': 'V', 'V': 'W' };
  const RHYTHMS = [['even', 'Three even strokes'], ['evensong', 'One, then two close, then one'], ['bells', 'Two and two, like the watch bell'], ['quick', 'Four quick strokes']];
  const DIFF = {
    air: { plenty: 480, normal: 300, tight: 200 },
    hear: { dull: { k: 0.72, v: 0.85, bell: 1.25 }, keen: { k: 1, v: 1, bell: 1 }, sharp: { k: 1.28, v: 1.12, bell: 0.8 } },
    hold: { plenty: 16, normal: 12, tight: 9 }
  };

  // =========================================================================
  // The world, made ready from its data
  // =========================================================================
  function World(WD) {
    const W = { decks: {}, areas: WD.areas, marks: WD.marks, byId: {}, start: WD.start, links: [] };
    Object.keys(WD.decks).forEach(id => {
      const d = WD.decks[id], w = d.rows[0].length, h = d.rows.length;
      const D = { id, name: d.name, depth: d.depth, ox: d.ox, oy: d.oy, w, h, base: [...d.rows.join('')], area: new Int16Array(w * h).fill(-1), cur: new Float32Array(w * h * 3), marks: new Map(), list: [] };
      W.decks[id] = D;
    });
    WD.areas.forEach((a, i) => { a.i = i; const D = W.decks[a.deck]; a.r.forEach(r => { for (let y = r[1]; y < r[1] + r[3]; y++) for (let x = r[0]; x < r[0] + r[2]; x++) if (x >= 0 && y >= 0 && x < D.w && y < D.h && D.area[y * D.w + x] < 0) D.area[y * D.w + x] = i; }); });
    WD.marks.forEach(m => { const D = W.decks[m.deck], k = m.y * D.w + m.x; W.byId[m.id] = W.byId[m.id] || m; if (!D.marks.has(k)) D.marks.set(k, []); D.marks.get(k).push(m); D.list.push(m); if (m.t === 'link') W.links.push(m); });
    (WD.currents || []).forEach(c => { const D = W.decks[c.deck]; for (let y = c.r[1]; y < c.r[1] + c.r[3]; y++) for (let x = c.r[0]; x < c.r[0] + c.r[2]; x++) { const k = (y * D.w + x) * 3; D.cur[k] = c.dx; D.cur[k + 1] = c.dy; D.cur[k + 2] = c.f; } });
    W.areaById = {}; WD.areas.forEach(a => { W.areaById[a.id] = a; });
    // the depth of a place, in meters: the seabed falls away toward the Shelf
    W.depth = (d, x, y) => { const D = W.decks[d]; return d === 'sea' ? D.depth + (y > 92 ? (y - 92) * 0.7 : 0) + Math.abs(x - 22) * 0.05 : D.depth + (y - 40) * 0.02; };
    return W;
  }

  // =========================================================================
  // What is kept: one dive (run) and what is known across dives (meta)
  // =========================================================================
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  const num = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? K.clamp(v, a, b) : d);
  const idMap = (raw, ok, val) => { const o = {}; if (isObj(raw)) Object.keys(raw).forEach(k => { if (ok(k)) { const v = val(raw[k]); if (v != null) o[k] = v; } }); return o; };
  const B64 = typeof btoa === 'function' ? s => btoa(s) : s => Buffer.from(s, 'binary').toString('base64');
  const UNB64 = typeof atob === 'function' ? s => atob(s) : s => Buffer.from(s, 'base64').toString('binary');
  const packBits = a => { let s = ''; for (let i = 0; i < a.length; i += 8) { let b = 0; for (let j = 0; j < 8; j++) if (a[i + j]) b |= 1 << j; s += String.fromCharCode(b); } return B64(s); };
  const unpackBits = (s, n) => { const a = new Uint8Array(n); try { const b = UNB64(s); for (let i = 0; i < n; i++) if (b.charCodeAt(i >> 3) & (1 << (i & 7))) a[i] = 1; } catch (e) {} return a; };

  function freshRun(W) {
    return { v: 1, u: 0, time: 0, deck: W.start.deck, x: W.start.x, y: W.start.y, hx: -1, hy: 0, air: 0, inv: { flare: 1, shot: 1 }, f: {}, over: {}, areas: {}, calls: {}, callq: [],
      respawn: { deck: W.start.deck, x: W.start.x, y: W.start.y, id: 'bell' }, taken: {}, seen: {}, learn: {}, chart: {}, deaths: 0, bellAt: 0, tideAt: 150, engine: 0,
      lod: null, calf: null };
  }
  function cleanRun(raw, W) {
    const o = freshRun(W);
    if (!isObj(raw) || raw.v !== 1) return o;
    o.u = num(raw.u, 0, 1e15, 0); o.time = num(raw.time, 0, 1e9, 0);
    if (W.decks[raw.deck]) { const D = W.decks[raw.deck], x = num(raw.x, 0, D.w - 0.01, -1), y = num(raw.y, 0, D.h - 0.01, -1); if (x >= 0 && y >= 0 && !solid(D.base[Math.floor(y) * D.w + Math.floor(x)]) || (x >= 0 && raw.over && isObj(raw.over[raw.deck]))) { o.deck = raw.deck; o.x = x; o.y = y; } }
    o.hx = num(raw.hx, -1, 1, -1); o.hy = num(raw.hy, -1, 1, 0); o.air = num(raw.air, 0, 999, 0);
    o.inv = idMap(raw.inv, k => /^[a-z_]{2,20}$/.test(k), v => (typeof v === 'number' && v > 0 ? Math.min(99, Math.floor(v)) : null));
    o.f = idMap(raw.f, k => /^[a-z!:_]{2,40}$/.test(k), v => (v ? 1 : null));
    o.over = {};
    if (isObj(raw.over)) Object.keys(raw.over).forEach(d => { const D = W.decks[d]; if (!D || !isObj(raw.over[d])) return; o.over[d] = idMap(raw.over[d], k => /^\d+$/.test(k) && +k < D.w * D.h, v => (typeof v === 'string' && v.length === 1 && /[.\/+WV ]/.test(v) ? v : null)); });
    o.areas = idMap(raw.areas, k => !!W.areaById[k], v => (v ? 1 : null));
    o.calls = idMap(raw.calls, k => /^[a-z0-9_]{1,30}$/.test(k), v => num(v, 0, 1e9, null));
    o.callq = Array.isArray(raw.callq) ? raw.callq.filter(x => typeof x === 'string' && /^[a-z0-9_]{1,30}$/.test(x)).slice(0, 12) : [];
    if (isObj(raw.respawn) && W.decks[raw.respawn.deck]) { const D = W.decks[raw.respawn.deck]; o.respawn = { deck: raw.respawn.deck, x: num(raw.respawn.x, 0, D.w - 0.01, W.start.x), y: num(raw.respawn.y, 0, D.h - 0.01, W.start.y), id: typeof raw.respawn.id === 'string' ? raw.respawn.id.slice(0, 30) : 'bell' }; }
    o.taken = idMap(raw.taken, k => !!W.byId[k], v => (v ? 1 : null));
    o.seen = idMap(raw.seen, k => !!W.byId[k], v => (v ? 1 : null));
    o.learn = idMap(raw.learn, k => /^\d+$/.test(k) && +k < W.areas.length, v => num(v, 0, 1e6, null));
    o.chart = idMap(raw.chart, k => !!W.decks[k], v => (typeof v === 'string' && v.length < 4000 ? v : null));
    o.deaths = num(raw.deaths, 0, 1e6, 0) | 0; o.bellAt = num(raw.bellAt, 0, 1e9, 0); o.tideAt = num(raw.tideAt, 0, 1e9, 150); o.engine = num(raw.engine, 0, 200, 0);
    if (isObj(raw.lod) && W.decks[raw.lod.deck]) o.lod = { deck: raw.lod.deck, x: num(raw.lod.x, 0, 200, 1), y: num(raw.lod.y, 0, 200, 1), gone: !!raw.lod.gone };
    if (isObj(raw.calf)) o.calf = { x: num(raw.calf.x, 0, 30, 18), y: num(raw.calf.y, 0, 80, 49) };
    return o;
  }
  function cleanMeta(raw, ST) {
    raw = isObj(raw) ? raw : {};
    return {
      docs: idMap(raw.docs, k => !!ST.docs[k], v => num(v, 1, 1e15, null)),
      calls: idMap(raw.calls, k => /^[a-z0-9_]{1,30}$/.test(k), v => num(v, 1, 1e15, null)),
      ends: idMap(raw.ends, k => !!ST.endings[k], v => num(v, 1, 1e15, null)),
      dives: num(raw.dives, 0, 1e6, 0) | 0
    };
  }
  // The whole of what is kept, on all devices: the newer dive, and all that was ever found
  function cleanAll(raw, W, ST) { raw = isObj(raw) ? raw : {}; return { run: cleanRun(raw.run, W), meta: cleanMeta(raw.meta, ST) }; }
  function mergeAll(a, b) {
    const run = (b.run.u > a.run.u || (b.run.u === a.run.u && b.run.time > a.run.time)) ? b.run : a.run;
    const m = { docs: Object.assign({}, a.meta.docs), calls: Object.assign({}, a.meta.calls), ends: Object.assign({}, a.meta.ends), dives: Math.max(a.meta.dives, b.meta.dives) };
    ['docs', 'calls', 'ends'].forEach(k => Object.keys(b.meta[k]).forEach(i => { m[k][i] = Math.min(m[k][i] || 1e15, b.meta[k][i]); }));
    return { run, meta: m };
  }

  // =========================================================================
  // A dive: the rules, step by step. R.out collects what happened, for the looks and sounds.
  // =========================================================================
  function newRun(W, ST, run, meta, opt) {
    opt = Object.assign({ air: 'normal', hear: 'keen', save: 'air' }, opt || {});
    const s = run, R = { W, ST, s, meta, opt, out: [], pulses: [], hags: [], act: null, chartRev: 0 };
    const H = () => DIFF.hear[opt.hear] || DIFF.hear.keen;
    R.airMax = () => DIFF.air[opt.air] || 300;
    R.holdMax = () => DIFF.hold[opt.air] || 12;
    if (!s.air) s.air = R.airMax();
    let pid = 0;
    const emit = o => { R.out.push(o); return o; };
    const deck = d => W.decks[d || s.deck];

    // ---- tiles as they are now (doors moved, nets cut)
    const cells = {};
    Object.keys(W.decks).forEach(d => { const D = W.decks[d]; cells[d] = D.base.slice(); Object.keys(s.over[d] || {}).forEach(k => { cells[d][+k] = s.over[d][k]; }); });
    const tile = (d, x, y) => { const D = W.decks[d]; return x < 0 || y < 0 || x >= D.w || y >= D.h ? 'X' : cells[d][y * D.w + x]; };
    function setTile(d, x, y, ch) { const D = W.decks[d], k = y * D.w + x; cells[d][k] = ch; (s.over[d] = s.over[d] || {})[k] = ch; R.rev = (R.rev || 0) + 1; }
    R.tile = tile; R.setTile = setTile; R.cells = cells;
    const known = {};
    Object.keys(W.decks).forEach(d => { const D = W.decks[d]; known[d] = s.chart[d] ? unpackBits(s.chart[d], D.w * D.h) : new Uint8Array(D.w * D.h); });
    R.known = known;
    R.packChart = () => { Object.keys(known).forEach(d => { if (known[d].some(Boolean)) s.chart[d] = packBits(known[d]); }); };

    // ---- flags. got:x, open:x, cut:x, heard:x, seen:x, … and !x
    const has = e => { if (!e) return true; if (e[0] === '!') return !has(e.slice(1)); if (e.startsWith('seen:')) return !!s.seen[e.slice(5)] || !!s.f[e]; return !!s.f[e]; };
    R.has = has;
    function flag(k) { if (s.f[k]) return; s.f[k] = 1; trigger('flag:' + k); }
    R.flag = flag;
    const areaAt = (d, x, y) => { const D = W.decks[d], i = D.area[Math.floor(y) * D.w + Math.floor(x)]; return i >= 0 ? W.areas[i] : null; };
    R.areaAt = areaAt;

    // ---- the line: calls come when something happens; one at a time, in order
    function trigger(on) {
      ST.calls.forEach(c => {
        if (c.on !== on || s.calls[c.id] != null || s.callq.indexOf(c.id) >= 0) return;
        if (c.after && s.calls[c.after] == null && s.callq.indexOf(c.after) < 0) return;
        if (c.need && !has(c.need)) return;
        if (s.lod && s.lod.gone && c.who === 'line') return;
        s.callq.push(c.id); emit({ e: 'call' });
      });
    }
    R.trigger = trigger;
    R.heard = id => { const i = s.callq.indexOf(id); if (i >= 0) s.callq.splice(i, 1); s.calls[id] = s.time; const c = ST.calls.find(x => x.id === id); if (c && c.who === 'ferrand') s.f['heard:ferrand'] = 1; trigger('call:' + id); };

    // ---- sound in water: how far it carries along the way water takes (doors muffle)
    const pass = ch => !solid(ch) || ch === '+' || ch === 'W' || ch === 'Q';
    const cost = ch => (ch === '+' || ch === 'W' ? 6 : ch === 'Q' ? 8 : 1);
    // shortest ways from (x, y) to every cell, as far as cap; walk: what may be crossed
    // against: a deck whose currents can't be swum against (the reach test, without weights)
    function field(d, x, y, cap, walk, against) {
      const D = W.decks[d], n = D.w * D.h, dist = new Int16Array(n).fill(-1), c = cells[d];
      const sx = Math.floor(x), sy = Math.floor(y), start = sy * D.w + sx;
      if (sx < 0 || sy < 0 || sx >= D.w || sy >= D.h) return dist;
      const buckets = [[start]]; dist[start] = 0;
      for (let b = 0; b < buckets.length && b <= cap; b++) {
        const q = buckets[b]; if (!q) continue;
        for (let qi = 0; qi < q.length; qi++) {
          const k = q[qi]; if (dist[k] !== b) continue;
          const cx = k % D.w, cy = (k - cx) / D.w;
          for (let dir = 0; dir < 4; dir++) {
            const nx = cx + (dir === 0 ? 1 : dir === 1 ? -1 : 0), ny = cy + (dir === 2 ? 1 : dir === 3 ? -1 : 0);
            if (nx < 0 || ny < 0 || nx >= D.w || ny >= D.h) continue;
            const nk = ny * D.w + nx, ch = c[nk];
            if (!walk(ch, nk, d) || (against && against.cur[nk * 3 + 2] > 3 && against.cur[nk * 3 + 1] * (ny - cy) < 0)) continue;
            const nd = b + (walk === pass ? cost(ch) : 1);
            if (nd > cap || (dist[nk] >= 0 && dist[nk] <= nd)) continue;
            dist[nk] = nd; (buckets[nd] = buckets[nd] || []).push(nk);
          }
        }
      }
      return dist;
    }
    R.field = field;
    // doors that are locked, or held by air, until opened
    const shutM = {}; W.marks.forEach(m => { if (m.t === 'lock' || m.t === 'press') (shutM[m.deck] = shutM[m.deck] || {})[m.y * W.decks[m.deck].w + m.x] = m; });
    const shut = (d, k) => { const m = shutM[d] && shutM[d][k]; return !!m && !has('open:' + m.id); };
    R.shut = shut;
    const lodWalk = (ch, k, d) => (!solid(ch) && ch !== 'v') || (ch === '+' && !shut(d, k));
    const swimWalk = ch => !solid(ch);

    // ---- sonar: rays out from a point; what they meet, how far
    function cast(d, x, y, n, range, o) {
      o = o || {};
      const D = W.decks[d], hits = [], marks = [], seenM = {}, ents = o.ents || R.entsOn(d);
      const a0 = o.a0 || 0, span = o.span || Math.PI * 2;
      for (let i = 0; i < n; i++) {
        const a = a0 + (span * i) / n, dx = Math.cos(a), dy = Math.sin(a);
        let cx = Math.floor(x), cy = Math.floor(y), t = 0, hit = null;
        const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, tdx = dx ? Math.abs(1 / dx) : 1e9, tdy = dy ? Math.abs(1 / dy) : 1e9;
        let tx = dx ? (dx > 0 ? cx + 1 - x : x - cx) * tdx : 1e9, ty = dy ? (dy > 0 ? cy + 1 - y : y - cy) * tdy : 1e9;
        while (t <= range) {
          if (tx < ty) { t = tx; tx += tdx; cx += sx; } else { t = ty; ty += tdy; cy += sy; }
          if (t > range) break;
          if (cx < 0 || cy < 0 || cx >= D.w || cy >= D.h) break;
          const k = cy * D.w + cx, ch = cells[d][k];
          if (solid(ch)) { if (ch !== 'X') hit = { t, ch, k }; break; }
          const ms = D.marks.get(k);
          if (ms) ms.forEach(m => { if (!seenM[m.id] && markShows(m)) { seenM[m.id] = 1; marks.push({ m, t }); } });
        }
        // things that move: the rays stop at them
        let ent = null;
        for (const e of ents) {
          const ex = e.x - x, ey = e.y - y, b = ex * dx + ey * dy; if (b <= 0) continue;
          const c2 = ex * ex + ey * ey - b * b, r2 = e.r * e.r; if (c2 > r2) continue;
          const te = b - Math.sqrt(r2 - c2);
          if (te < (hit ? hit.t : range) && (!ent || te < ent.t)) ent = { t: te, e };
        }
        if (ent) hits.push({ i, t: ent.t, x: x + dx * ent.t, y: y + dy * ent.t, m: ent.e.mat, e: ent.e.kind });
        else if (hit) { const mat = MAT[hit.ch]; hits.push({ i, t: hit.t, x: x + dx * hit.t, y: y + dy * hit.t, m: mat, door: hit.ch === '+' || hit.ch === 'W', late: mat === 'hollow' ? 0.9 : 0 }); if (!o.ghost) known[d][hit.k] = 1; }
      }
      if (!o.ghost) { marks.forEach(h => { if (!s.seen[h.m.id]) { s.seen[h.m.id] = 1; if (h.m.t === 'press' || h.m.t === 'lock' || h.m.t === 'cut') trigger('seen:' + h.m.id); } }); R.chartRev++; }
      return { hits, marks };
    }
    R.cast = cast;
    function markShows(m) {
      if (m.t === 'item' || m.t === 'doc') return !s.taken[m.id] || m.t === 'doc';
      if (m.t === 'link' && m.need === 'collapsed') return has('collapsed');
      return m.t !== 'collapse' && m.t !== 'hags' && m.t !== 'calf';
    }
    // a pulse: one sonar call, for the looks. k: click ping answer bell fork flare shot
    function pulse(k, d, x, y, range, n, sp, extra) {
      const c = cast(d, x, y, n, range, extra);
      const p = Object.assign({ id: ++pid, k, d, x, y, t0: s.time, rg: range, sp, n, hits: c.hits, marks: c.marks }, extra || {});
      p.hits.sort((a, b) => a.i - b.i);
      R.pulses.push(p); if (R.pulses.length > 18) R.pulses.shift();
      emit({ e: 'pulse', p });
      return p;
    }
    R.pulse = pulse;

    // ---- the ones who listen
    const L = R.lod = { deck: 'wx', x: 15.5, y: 12.5, mode: 'off', t: 0, tx: 0, ty: 0, fld: null, fd: '', plan: null, answerAt: 0, why: '', near: 99, hidden: false, rings: 0, trapped: 0, r: 0.9, mat: 'soft', kind: 'lodger', gone: false, sp: 0 };
    if (s.lod) { L.deck = s.lod.deck; L.x = s.lod.x; L.y = s.lod.y; L.gone = s.lod.gone; }
    if (has('lodger') && !L.gone) L.mode = 'roam';
    const C = R.calf = { deck: 'lo', x: 18.5, y: 49.5, mode: 'roam', t: 0, tx: 0, ty: 0, fld: null, fd: '', r: 0.45, mat: 'soft', kind: 'calf', sp: 0 };
    if (s.calf) { C.x = s.calf.x; C.y = s.calf.y; }
    W.marks.filter(m => m.t === 'hags').forEach(m => {
      const r = K.rng(m.id), h = { m, deck: m.deck, x: m.x + 0.5, y: m.y + 0.5, r: m.r, stir: 0, nip: 0, pts: [] };
      for (let i = 0; i < 9; i++) h.pts.push({ x: h.x + (r() - 0.5) * 2, y: h.y + (r() - 0.5) * 2, vx: 0, vy: 0, r: 0.14, mat: 'soft', kind: 'hag' });
      R.hags.push(h);
    });
    R.entsOn = d => { const e = []; if (L.deck === d && L.mode !== 'off' && !L.hidden && !L.gone) e.push(L); if (C.deck === d && !L.gone) e.push(C); R.hags.forEach(h => { if (h.deck === d) h.pts.forEach(p => e.push(p)); }); return e; };

    const regionOf = (x, y) => areaAt('lo', x, y);
    const calfHome = (x, y) => { const a = regionOf(x, y); return a && (a.id === 'lo_hidden' || a.id === 'lo_cable'); };

    // where a noise is heard: by loudness and the way water takes. why: words for a death it causes
    function noise(kind, loud, x, y, d, why) {
      d = d || s.deck;
      let k = 1;
      if (s.engine > 0 && d === 'lo') k *= 0.35;
      if (R.tide() && (d === 'sea' || d === 'wx')) k *= 0.5;
      loud *= k;
      if (d === s.deck && Math.hypot(x - s.x, y - s.y) < 2) emit({ e: 'noise', loud });
      // it learns where you are loud: fully from what it hears, a little from loud things anywhere in the hull
      const a = areaAt(d, x, y), learn = f => { if (a && kind !== 'bell' && kind !== 'answer') s.learn[a.i] = Math.min(1e5, (s.learn[a.i] || 0) + loud * f); };
      if (loud >= 8) learn(0.25);
      if (kind === 'ping' || kind === 'flare') calfHears(kind, x, y, d, loud);
      if (L.mode === 'off' || L.gone || kind === 'answer' || kind === 'bell' || L.mode === 'ring') return;
      const reach = loud * H().k;
      if (reach < 1) return;
      let dist = -1;
      if (L.deck === d && !L.hidden) { const f = field(d, x, y, Math.ceil(reach) + 1, pass); dist = f[Math.floor(L.y) * W.decks[d].w + Math.floor(L.x)]; }
      else if (!L.hidden && reach >= 8) {
        // through a hatch or a stair from the next deck
        for (const m of W.links) {
          if (m.deck !== d || m.to !== L.deck || (m.need && !has(m.need))) continue;
          const f1 = field(d, x, y, Math.ceil(reach), pass), d1 = f1[m.y * W.decks[d].w + m.x]; if (d1 < 0) continue;
          const f2 = field(L.deck, m.at[0], m.at[1], Math.ceil(reach - d1), pass), d2 = f2[Math.floor(L.y) * W.decks[L.deck].w + Math.floor(L.x)];
          if (d2 >= 0 && d1 + d2 + 5 <= reach && (dist < 0 || d1 + d2 + 5 < dist)) { dist = d1 + d2 + 5; L.plan = { deck: d, x, y, via: m }; }
        }
        if (dist >= 0) { L.mode = 'go'; L.goal = L.plan.via.at; L.fld = null; L.why = why ? why.replace('%m', Math.round(dist * TILE_M) + ' m') : ''; L.t = 0; emit({ e: 'stir', x: L.x, y: L.y, d: L.deck }); return; }
      }
      if (dist < 0 || dist > reach) return;
      L.why = why ? why.replace('%m', Math.max(2, Math.round(dist * TILE_M)) + ' m') : 'It heard you.';
      const hunt = dist < 7 + loud * 0.3;
      L.mode = 'seek'; L.tx = x; L.ty = y; L.fld = null; L.hunt = hunt; L.t = 0;
      learn(loud >= 8 ? 0.75 : 1);
      if (kind === 'ping' && !L.answerAt && !has('answered')) L.answerAt = s.time + 11;
      if (!s.f.heard1) { s.f.heard1 = 1; trigger('ev:heard'); }
      emit({ e: 'stir', x: L.x, y: L.y, d: L.deck, hunt });
    }
    R.noise = noise;
    function calfHears(kind, x, y, d, loud) {
      if (d !== 'lo' || L.gone || !calfHome(x, y)) return;
      if (Math.hypot(x - C.x, y - C.y) > (kind === 'flare' ? 30 : loud * 0.9 * H().k)) return;
      C.mode = 'seek'; C.tx = x; C.ty = y; C.fld = null; C.t = 0; C.why = kind === 'flare' ? 'The young one came to the light.' : 'The young one heard your ping.';
      emit({ e: 'stir', x: C.x, y: C.y, d: 'lo', calf: true });
    }
    R.tide = () => { const t = (s.time - s.tideAt) % 190; return s.time > s.tideAt && t < 40; };

    // walking a listener along the way water takes, to (tx, ty); → true when there
    function walk(E, dt, speed, walkable) {
      const D = W.decks[E.deck], key = E.deck + ':' + Math.floor(E.tx) + ',' + Math.floor(E.ty) + ':' + (R.rev || 0);
      if (!E.fld || E.fd !== key) { E.fld = field(E.deck, E.tx, E.ty, 400, walkable); E.fd = key; }
      const f = E.fld, cx = Math.floor(E.x), cy = Math.floor(E.y), here = f[cy * D.w + cx];
      if (here < 0) return null;                                    // no way there
      let gx = E.tx, gy = E.ty;
      if (here > 0) {
        let best = here, bx = cx, by = cy;
        for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + ax, ny = cy + ay; if (nx < 0 || ny < 0 || nx >= D.w || ny >= D.h) continue; const v = f[ny * D.w + nx]; if (v >= 0 && v < best) { best = v; bx = nx; by = ny; } }
        gx = bx + 0.5; gy = by + 0.5;
        const ch = cells[E.deck][by * D.w + bx];
        if (ch === '+' && E === L) { setTile(E.deck, bx, by, '/'); emit({ e: 'snd', n: 'door', x: bx + 0.5, y: by + 0.5, d: E.deck, far: true }); }
      }
      const dx = gx - E.x, dy = gy - E.y, dd = Math.hypot(dx, dy), stepL = speed * dt;
      E.sp = speed;
      if (dd <= stepL) { E.x = gx; E.y = gy; return here <= 0; }
      E.x += (dx / dd) * stepL; E.y += (dy / dd) * stepL;
      return false;
    }
    // a place to drift to: in an area of this deck, the louder you have been there the likelier
    function roamTarget(E, d) {
      const D = W.decks[d], r = K.rng('roam:' + Math.floor(s.time * 7) + ':' + E.kind), list = W.areas.filter(a => a.deck === d);
      if (E === C) list.splice(0, list.length, ...W.areas.filter(a => a.id === 'lo_hidden' || a.id === 'lo_cable'));
      const wts = list.map(a => 1 + Math.min(12, (s.learn[a.i] || 0) * 0.05));
      let pick = r() * wts.reduce((p, q) => p + q, 0), a = list[0];
      for (let i = 0; i < list.length; i++) { pick -= wts[i]; if (pick <= 0) { a = list[i]; break; } }
      for (let k = 0; k < 30; k++) { const rc = a.r[r.int(a.r.length)], x = rc[0] + r.int(rc[2]), y = rc[1] + r.int(rc[3]); if (lodWalk(cells[d][y * D.w + x], y * D.w + x, d)) return [x + 0.5, y + 0.5]; }
      return [E.x, E.y];
    }
    // the next deck on the way to deck `to`, and the link that goes there
    function linkToward(from, to) {
      const ok = m => m.deck === from && (!m.need || has(m.need)) && m.need !== 'cut:fiddley';
      const direct = W.links.filter(m => ok(m) && m.to === to);
      if (direct.length) return direct[K.rng('l' + Math.floor(s.time)).int(direct.length)];
      const order = { sea: ['wx'], wx: ['sea', 'mn', 'br'], br: ['wx'], mn: ['wx', 'lo'], lo: ['mn', 'sea'] }, path = { sea: { wx: 'wx', br: 'wx', mn: 'wx', lo: 'lo' }, wx: { br: 'br', mn: 'mn', lo: 'mn', sea: 'sea' }, br: { wx: 'wx', mn: 'wx', lo: 'wx', sea: 'wx' }, mn: { wx: 'wx', br: 'wx', sea: 'wx', lo: 'lo' }, lo: { mn: 'mn', wx: 'mn', br: 'mn', sea: 'sea' } };
      const via = path[from] && path[from][to]; if (!via || !order[from]) return null;
      const ls = W.links.filter(m => ok(m) && m.to === via);
      return ls.length ? ls[0] : null;
    }
    function goDeck(E, to, then) { const m = linkToward(E.deck, to); if (!m) { E.mode = 'roam'; return; } E.mode = 'go'; E.goal = [m.x, m.y]; E.plan = Object.assign({ via: m, deck: to }, then || {}); E.fld = null; }
    function hop(E) {
      const m = E.plan && E.plan.via; if (!m) { E.mode = 'roam'; return; }
      E.hidden = true; E.t = 2.5 + K.rng('hop' + s.time).int(3); E.mode = 'hop';
      emit({ e: 'snd', n: 'hatch', x: m.x + 0.5, y: m.y + 0.5, d: m.deck, far: true });
    }

    function stepLodger(dt) {
      if (L.mode === 'off' || L.gone) return;
      const hk = H(), spd = { roam: 1.15, seek: L.hunt ? 2.9 : 2.2, go: 1.7, bell: 1.8, circle: 1.3 };
      L.t += dt;
      // the answer, eleven seconds later, from wherever it is then
      if (L.answerAt && s.time >= L.answerAt) {
        L.answerAt = 0;
        if (!L.hidden) { pulse('answer', L.deck, L.x, L.y, 17, 240, 16, {}); emit({ e: 'snd', n: 'answer', x: L.x, y: L.y, d: L.deck }); if (!s.f.answer1) { s.f.answer1 = 1; trigger('ev:answer'); } }
      }
      switch (L.mode) {
        case 'hop':
          if ((L.t -= dt * 2) <= 0) {
            const m = L.plan.via; L.deck = m.to; L.x = m.at[0] + 0.5; L.y = m.at[1] + 0.5; L.hidden = false;
            // never right on top of you
            if (L.deck === s.deck && Math.hypot(L.x - s.x, L.y - s.y) < 5) { L.hidden = true; L.t = 3; return; }
            const p = L.plan;
            if (p.bell && L.deck === 'wx') { L.mode = 'bell'; L.tx = 15.5; L.ty = 12.5; }
            else if (L.deck !== p.deck) goDeck(L, p.deck, p);
            else if (p.x != null) { L.mode = 'seek'; L.tx = p.x; L.ty = p.y; L.hunt = false; }
            else { L.mode = 'roam'; L.t = 99; }
            L.fld = null;
          }
          return;
        case 'go': { L.tx = L.goal[0] + 0.5; L.ty = L.goal[1] + 0.5; const r = walk(L, dt, spd.go * hk.v, lodWalk); if (r === true) hop(L); else if (r === null) { L.mode = 'roam'; L.t = 99; } return; }
        case 'seek': { const r = walk(L, dt, spd.seek * hk.v, lodWalk); if (r !== false) { L.mode = 'wait'; L.t = 0; L.wait = 5 + K.rng('w' + s.time).int(5); if (r === null) stuck(); } return; }
        case 'wait': if (L.t > L.wait) { L.mode = 'circle'; L.t = 0; L.loops = 3; nextCircle(); } return;
        case 'circle': { const r = walk(L, dt, spd.circle * hk.v, lodWalk); if (r !== false) { if (--L.loops > 0) nextCircle(); else { L.mode = 'roam'; L.t = 99; } } return; }
        case 'bell': { const r = walk(L, dt, spd.bell * hk.v, lodWalk); if (r === true) { L.mode = 'ring'; L.t = 0; L.rings = 0; } else if (r === null) { L.mode = 'roam'; L.t = 99; } return; }
        case 'ring':
          if (L.rings < 3 && L.t > L.rings * 2.4) { L.rings++; ringBell(); }
          if (L.t > 16) { L.mode = 'roam'; L.t = 99; s.bellAt = s.time + (180 + K.rng('b' + s.time).int(90)) * hk.bell; }
          return;
        default: {   // roam
          if (s.time >= s.bellAt && s.bellAt > 0 && !(s.deck === 'wx' && Math.hypot(s.x - 15.5, s.y - 12) < 10)) { s.bellAt = s.time + 60; if (L.deck === 'wx') { L.mode = 'bell'; L.tx = 15.5; L.ty = 12.5; L.fld = null; } else goDeck(L, 'wx', { bell: true }); return; }
          if (L.t > (L.pause || 0)) {
            const r = walk(L, dt, spd.roam * hk.v, lodWalk);
            if (r !== false) {
              L.t = 0; L.pause = 2 + K.rng('p' + s.time).int(5);
              const rr = K.rng('d' + Math.floor(s.time));
              if (rr() < 0.22) {
                const deckW = {}; W.areas.forEach(a => { deckW[a.deck] = (deckW[a.deck] || 1) + Math.min(30, (s.learn[a.i] || 0) * 0.04); }); delete deckW.br;
                const ds = Object.keys(deckW).filter(d => d !== L.deck); let pk = rr() * ds.reduce((p, d) => p + deckW[d], 0), to = ds[0];
                for (const d of ds) { pk -= deckW[d]; if (pk <= 0) { to = d; break; } }
                goDeck(L, to);
              } else { const t = roamTarget(L, L.deck); L.tx = t[0]; L.ty = t[1]; L.fld = null; }
            }
          }
        }
      }
    }
    function nextCircle() { const D = W.decks[L.deck], r = K.rng('c' + s.time + L.loops); for (let k = 0; k < 20; k++) { const x = Math.floor(L.x + (r() - 0.5) * 9), y = Math.floor(L.y + (r() - 0.5) * 9); if (x > 0 && y > 0 && x < D.w && y < D.h && lodWalk(cells[L.deck][y * D.w + x], y * D.w + x, L.deck)) { L.tx = x + 0.5; L.ty = y + 0.5; L.fld = null; return; } } L.tx = L.x; L.ty = L.y; }
    // shut in behind watertight doors: it bangs, and in time a door gives
    function stuck() {
      L.trapped = (L.trapped || 0) + 1;
      emit({ e: 'snd', n: 'bang', x: L.x, y: L.y, d: L.deck, far: true });
      if (L.trapped > 8) {
        const D = W.decks[L.deck], f = field(L.deck, L.x, L.y, 60, lodWalk); let best = null;
        for (let k = 0; k < f.length; k++) { if (f[k] < 0) continue; const x = k % D.w, y = (k - x) / D.w; for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (cells[L.deck][(y + ay) * D.w + x + ax] === 'W') best = [x + ax, y + ay]; }
        if (best) { setTile(L.deck, best[0], best[1], 'V'); emit({ e: 'snd', n: 'bang', x: best[0] + 0.5, y: best[1] + 0.5, d: L.deck, loud: true }); emit({ e: 'cap', text: 'a watertight door gives way', x: best[0], y: best[1], d: L.deck }); }
        L.trapped = 0;
      }
    }
    function ringBell() {
      pulse('bell', 'wx', 15.5, 11.5, 24, 300, 15, {});
      emit({ e: 'snd', n: 'bell', x: 15.5, y: 11.5, d: 'wx' });
      noise('bell', 30, 15.5, 11.5, 'wx');
    }
    R.ringBell = ringBell;

    function stepCalf(dt) {
      if (L.gone || s.deck !== 'lo') return;
      C.t += dt;
      const cw = (ch, k, d) => lodWalk(ch, k, d) && ch !== '+';
      if (C.mode === 'seek') { const r = walk(C, dt, 1.7 * H().v, cw); if (r !== false) { C.mode = 'roam'; C.t = -4; } }
      else if (C.t > 0) { const r = walk(C, dt, 0.7, cw); if (r !== false) { C.t = -3; const t = roamTarget(C, 'lo'); C.tx = t[0]; C.ty = t[1]; C.fld = null; } }
      if (!calfHome(C.x, C.y)) { C.x = 18.5; C.y = 49.5; C.mode = 'roam'; }
    }
    function stepHags(dt) {
      R.hags.forEach(h => {
        const r = K.rng('h' + Math.floor(s.time * 4) + h.m.id);
        h.stir = Math.max(0, h.stir - dt); h.nip = Math.max(0, h.nip - dt);
        const sp = h.stir > 0 ? 3 : 0.5;
        h.pts.forEach(p => {
          p.vx += (r() - 0.5) * sp * 2 * dt * 6; p.vy += (r() - 0.5) * sp * 2 * dt * 6;
          const tx = h.stir > 0 && s.deck === h.deck ? s.x : h.x, ty = h.stir > 0 && s.deck === h.deck ? s.y : h.y;
          p.vx += (tx - p.x) * dt * 0.8; p.vy += (ty - p.y) * dt * 0.8; p.vx *= 0.92; p.vy *= 0.92;
          const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
          if (!solid(tile(h.deck, Math.floor(nx), Math.floor(ny))) && Math.hypot(nx - h.x, ny - h.y) < h.r + 1) { p.x = nx; p.y = ny; } else { p.vx = -p.vx; p.vy = -p.vy; }
        });
        if (s.deck !== h.deck) return;
        const d = Math.hypot(s.x - h.x, s.y - h.y);
        if (d < h.r && R.speed > 1.9 && h.stir <= 0) { h.stir = 6; noise('hags', 10, h.x, h.y, h.deck, 'The eels thrashed when you rushed past them, %m away.'); emit({ e: 'snd', n: 'hags', x: h.x, y: h.y, d: h.deck }); emit({ e: 'cap', text: 'eels thrash', x: h.x, y: h.y, d: h.deck }); }
        if (h.stir > 0 && d < 1.6 && h.nip <= 0) { h.nip = 1.2; s.air = Math.max(1, s.air - 6); emit({ e: 'cap', text: 'eels nip at your hose', x: s.x, y: s.y, d: s.deck }); emit({ e: 'snd', n: 'nip', x: s.x, y: s.y, d: s.deck }); }
      });
    }

    // ---- you
    R.speed = 0; R.inAir = null; R.holding = false; R.held = 0; R.winded = 0; let bub = 2, moveNoise = 0, sinking = 0, wasArea = null;
    function airHere() {
      const D = deck(); let best = null;
      D.list.forEach(m => { if ((m.t === 'air' || m.t === 'bell') && (!m.need || has(m.need))) { const d = Math.hypot(m.x + 0.5 - s.x, m.y + 0.5 - s.y); if (d < 1.7 && (!best || d < best.d)) best = { m, d }; } });
      return best && best.m;
    }
    function moveTo(d, x, y) {
      const was = s.deck; s.deck = d; s.x = x; s.y = y; R.vx = R.vy = 0;
      if (was !== d) emit({ e: 'deck', d });
      R.pulses = R.pulses.filter(p => p.d === d);
    }
    R.moveTo = moveTo;
    R.vx = 0; R.vy = 0;
    function physics(dt, inp) {
      const D = deck();
      let ax = inp.mx || 0, ay = inp.my || 0; const m = Math.min(1, Math.hypot(ax, ay));
      if (R.act) { if (m > 0.25) cancelAct(); else ax = ay = 0; }
      const want = m * 3.1;
      if (m > 0.05) { const l = Math.hypot(ax, ay) || 1; ax /= l; ay /= l; s.hx = ax; s.hy = ay; }
      const k = Math.min(1, dt * 6);
      R.vx += (ax * want - R.vx) * k; R.vy += (ay * want - R.vy) * k;
      // a current: it carries you unless you are weighted down
      const cx = Math.floor(s.x), cy = Math.floor(s.y), ci = (cy * D.w + cx) * 3, cf = D.cur[ci + 2];
      let px = 0, py = 0; if (cf) { const kk = s.inv.weights ? 0.18 : 1; px = D.cur[ci] * cf * kk; py = D.cur[ci + 1] * cf * kk; }
      const vx = R.vx + px, vy = R.vy + py;
      R.speed = Math.hypot(R.vx, R.vy);
      const r = 0.3;
      const free = (x, y) => { for (const [ox, oy] of [[-r, -r], [r, -r], [-r, r], [r, r]]) if (solid(tile(s.deck, Math.floor(x + ox), Math.floor(y + oy)))) return false; return true; };
      let nx = s.x + vx * dt, bump = false;
      if (free(nx, s.y)) s.x = nx; else { bump = Math.abs(R.vx) > 2.2; R.vx *= 0.2; }
      let ny = s.y + vy * dt;
      if (free(s.x, ny)) s.y = ny; else { bump = bump || Math.abs(R.vy) > 2.2; R.vy *= 0.2; }
      if (bump) { const ch = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => tile(s.deck, Math.floor(s.x + a * 0.5), Math.floor(s.y + b * 0.5))).find(solid) || '#'; noise('bump', MAT[ch] === 'iron' ? 7 : 4, s.x, s.y, s.deck, 'It heard you strike the ' + (MAT[ch] === 'iron' ? 'iron' : 'wood') + ', %m away.'); emit({ e: 'snd', n: 'bump', mat: MAT[ch], x: s.x, y: s.y, d: s.deck }); }
      // fast swimming is heard; slow is not
      moveNoise -= dt;
      if (R.speed > 1.85 && moveNoise <= 0) { moveNoise = 0.7; noise('swim', 2.5 + (R.speed - 1.85) * 3, s.x, s.y, s.deck, 'It heard you swimming hard, %m away.'); emit({ e: 'snd', n: 'swim', x: s.x, y: s.y, d: s.deck }); }
      // over the side: down to the sand
      if (s.deck === 'wx' && tile('wx', Math.floor(s.x), Math.floor(s.y)) === 'v' && !sinking) { sinking = 1; emit({ e: 'sink' }); }
    }
    function landSea(x, y) {
      const S = W.decks.sea; let bx = Math.floor(x), by = Math.floor(y), best = null;
      for (let rr = 0; rr < 8 && !best; rr++) for (let j = -rr; j <= rr && !best; j++) for (let i = -rr; i <= rr; i++) { const tx = bx + i, ty = by + j; if (tx > 0 && ty > 0 && tx < S.w && ty < S.h && !solid(cells.sea[ty * S.w + tx])) { best = [tx + 0.5, ty + 0.5]; break; } }
      return best || [W.start.x, W.start.y];
    }

    // ---- what you can do
    R.click = () => { if (R.dead) return; pulse('click', s.deck, s.x, s.y, 7.5, 120, 24); emit({ e: 'snd', n: 'click', x: s.x, y: s.y, d: s.deck }); noise('click', 4.5, s.x, s.y, s.deck, 'It heard your click, %m away.'); };
    R.ping = power => {
      if (R.dead) return;
      power = K.clamp(power, 0, 1); const range = 10 + 16 * power;
      const p = pulse('ping', s.deck, s.x, s.y, range, 360, 18, { power });
      emit({ e: 'snd', n: 'ping', x: s.x, y: s.y, d: s.deck, p, power });
      noise('ping', range * 0.85, s.x, s.y, s.deck, 'It heard your ping from %m.');
      if (!s.f.ping1) { s.f.ping1 = 1; trigger('ev:ping'); }
    };
    R.flare = () => {
      if (R.dead || !s.inv.flare) return false;
      s.inv.flare--; if (!s.inv.flare) delete s.inv.flare;
      const p = pulse('flare', s.deck, s.x, s.y, 8, 360, 60, {});
      R.flareAt = { d: s.deck, x: s.x, y: s.y, t: s.time, p };
      emit({ e: 'snd', n: 'flare', x: s.x, y: s.y, d: s.deck });
      noise('flare', 2, s.x, s.y, s.deck, 'It heard the flare hiss, %m away.');
      return true;
    };
    R.toss = () => {
      if (R.dead || !s.inv.shot) return false;
      s.inv.shot--; if (!s.inv.shot) delete s.inv.shot;
      let x = s.x, y = s.y; const hx = s.hx || 0, hy = s.hy || 0, l = Math.hypot(hx, hy) || 1;
      for (let i = 0; i < 70; i++) { const nx = x + hx / l * 0.1, ny = y + hy / l * 0.1; if (solid(tile(s.deck, Math.floor(nx), Math.floor(ny)))) break; x = nx; y = ny; }
      R.thrown = { d: s.deck, x0: s.x, y0: s.y, x, y, t: s.time, land: s.time + 0.25 + Math.hypot(x - s.x, y - s.y) * 0.06 };
      emit({ e: 'snd', n: 'throw', x: s.x, y: s.y, d: s.deck });
      return true;
    };
    function landShot() {
      const t = R.thrown; R.thrown = null;
      pulse('shot', t.d, t.x, t.y, 5, 90, 20, {});
      emit({ e: 'snd', n: 'rattle', x: t.x, y: t.y, d: t.d });
      emit({ e: 'cap', text: 'the shot rattles', x: t.x, y: t.y, d: t.d });
      noise('shot', 17, t.x, t.y, t.d, '');
    }
    R.strike = () => {
      if (R.dead || !s.inv.fork) return false;
      const p = pulse('fork', s.deck, s.x, s.y, 7, 160, 14, {});
      emit({ e: 'snd', n: 'fork', x: s.x, y: s.y, d: s.deck });
      noise('fork', 3.5, s.x, s.y, s.deck, 'It heard the fork sing, %m away.');
      // hollow walls ring back
      const D = deck();
      D.list.forEach(m => { if (m.t === 'hollow' && !has('open:' + m.id) && Math.hypot(m.x + 0.5 - s.x, m.y + 0.5 - s.y) < 6.5) { if (!has('heard:' + m.id)) emit({ e: 'cap', text: 'the bulkhead rings back, hollow', x: m.x, y: m.y, d: s.deck }); s.f['heard:' + m.id] = 1; s.seen[m.id] = 1; } });
      return p;
    };
    R.listen = () => {
      if (R.dead || !s.inv.horn) return null;
      const got = [];
      [L, C].forEach(E => { if (E === C && (s.deck !== 'lo' || L.gone)) return; if (E === L && (L.mode === 'off' || L.gone)) return; got.push({ deck: E.hidden ? (E.plan && E.plan.deck) || E.deck : E.deck, x: E.x, y: E.y, kind: E.kind, hidden: E.hidden }); });
      emit({ e: 'snd', n: 'horn', x: s.x, y: s.y, d: s.deck });
      return got;
    };
    R.breath = on => { if (on && R.winded > 0) return; R.holding = !!on; if (!on && R.held > R.holdMax() * 0.7 && !R.inAir) gasp(6); if (!on) R.held = 0; };
    function gasp(loud) { noise('gasp', loud, s.x, s.y, s.deck, 'It heard you gasp for air, %m away.'); emit({ e: 'snd', n: 'gasp', x: s.x, y: s.y, d: s.deck }); emit({ e: 'cap', text: 'you gasp', x: s.x, y: s.y, d: s.deck }); }

    // ---- what is in reach, and what Use would do
    R.near = () => {
      if (R.dead) return null;
      const D = deck(), cx = Math.floor(s.x), cy = Math.floor(s.y), out = [];
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
        const x = cx + i, y = cy + j; if (x < 0 || y < 0 || x >= D.w || y >= D.h) continue;
        const d = Math.hypot(x + 0.5 - s.x, y + 0.5 - s.y); if (d > 1.45) continue;
        (D.marks.get(y * D.w + x) || []).forEach(m => { const o = offer(m); if (o) out.push(Object.assign(o, { m, d: d - (o.pri || 0) })); });
        const ch = cells[s.deck][y * D.w + x];
        if (DOORS[ch] && !(D.marks.get(y * D.w + x) || []).some(m => m.t === 'lock' || m.t === 'press') && d < 1.3) out.push({ kind: 'door', label: ch === '+' || ch === 'W' ? 'Open the door' : 'Close the door', x, y, d: d + 0.2, ok: true });
      }
      out.sort((a, b) => a.d - b.d);
      return out[0] || null;
    };
    function offer(m) {
      switch (m.t) {
        case 'item': return s.taken[m.id] ? null : { kind: 'take', label: 'Take the ' + itemName(m.item).toLowerCase(), ok: true, pri: 0.3 };
        case 'doc': { const d = ST.docs[m.id]; return { kind: 'read', label: (meta.docs[m.id] ? 'Read again: ' : 'Read: ') + d.t.toLowerCase(), ok: true, pri: meta.docs[m.id] ? 0 : 0.3 }; }
        case 'link': if (m.need && !has(m.need)) { if (m.need === 'collapsed') return null; if (deck(m.deck).list.some(k => k.t === 'cut' && 'cut:' + k.id === m.need && Math.hypot(k.x - m.x, k.y - m.y) < 3)) return null; return { kind: 'link', label: m.need === 'cut:breach' ? 'A net is fouled across it' : 'A grate, far above', ok: false }; } return { kind: 'link', label: m.label, ok: true };
        case 'lock': if (has('open:' + m.id)) return null; return s.inv[m.key] ? { kind: 'unlock', label: 'Unlock the ' + m.name.toLowerCase(), ok: true } : { kind: 'lock', label: m.name + ': locked', ok: false };
        case 'press': if (has('open:' + m.id)) return null; return s.inv.pump ? { kind: 'pump', label: 'Pump the door', ok: true } : { kind: 'press', label: 'The door is held shut by air', ok: false };
        case 'cut': if (has('cut:' + m.id)) return null; return s.inv.cutter ? { kind: 'cut', label: 'Cut the ' + m.name.toLowerCase().replace('fouled ', ''), ok: true } : { kind: 'cut', label: m.name + ': it needs a blade', ok: false };
        case 'hollow': if (has('open:' + m.id)) return null; return has('heard:' + m.id) ? { kind: 'push', label: 'Push the hollow panel', ok: true } : null;
        case 'bell': return { kind: 'bell', label: 'At the bell', ok: true, pri: 0.2 };
        case 'air': return null;
        case 'shipbell': return { kind: 'ring', label: 'Ring the ship’s bell', ok: true };
        case 'safe': if (has('open:safe')) return null; return s.inv.horn ? { kind: 'safe', label: 'Listen to the safe’s tumblers', ok: true } : { kind: 'safe', label: 'A safe: the dial turns, but you can’t hear it', ok: false };
        case 'valve': if (s.engine > 0) return null; return s.inv.wheel ? { kind: 'valve', label: 'Fit the wheel and open the steam valve', ok: true } : { kind: 'valve', label: 'A steam valve with no wheel', ok: false };
        case 'cablehead': if (has('cut:line')) return null; return s.inv.cutter ? { kind: 'cablehead', label: 'Cut the second wire', ok: true } : { kind: 'cablehead', label: 'The splice: it needs a blade', ok: false };
        case 'shelf': if (has('answered')) return null; return s.inv.fork ? { kind: 'shelf', label: 'Strike the fork over the edge', ok: true } : { kind: 'shelf', label: 'The edge of the Shelf', ok: false };
        default: return null;
      }
    }
    const itemName = id => (ST.items[id] || { name: id }).name;
    R.itemName = itemName;
    // timed things: they take a while, and make noise while they do
    const ACTS = { cut: [3.5, 6], pump: [5, 3], safe: [6, 2], push: [1.6, 0], valve: [2, 2], cablehead: [4, 6], unlock: [1, 2] };
    R.use = () => {
      const n = R.near(); if (!n || !n.ok || R.act) return n;
      if (ACTS[n.kind]) { R.act = { kind: n.kind, m: n.m, t: 0, dur: ACTS[n.kind][0], loud: ACTS[n.kind][1], tick: 0, x: n.x, y: n.y }; emit({ e: 'act', kind: n.kind }); return n; }
      done(n);
      return n;
    };
    function cancelAct() { if (!R.act) return; emit({ e: 'actoff', kind: R.act.kind }); R.act = null; }
    R.cancelAct = cancelAct;
    function stepAct(dt) {
      const a = R.act; if (!a) return;
      a.t += dt; a.tick -= dt;
      if (a.loud && a.tick <= 0) { a.tick = 1; noise(a.kind, a.loud, s.x, s.y, s.deck, { cut: 'It heard the cutter, %m away.', cablehead: 'It heard the cutter, %m away.', pump: 'It heard the pump, %m away.', safe: 'It heard the dial clicking, %m away.', valve: 'It heard the valve, %m away.', unlock: 'It heard the lock, %m away.' }[a.kind]); emit({ e: 'snd', n: a.kind, x: s.x, y: s.y, d: s.deck }); }
      if (a.t >= a.dur) { R.act = null; done({ kind: a.kind, m: a.m, x: a.x, y: a.y }); emit({ e: 'actdone', kind: a.kind }); }
    }
    function take(id, n) {
      s.inv[id] = (s.inv[id] || 0) + (n || 1); flag('got:' + id);
      emit({ e: 'take', item: id, n: n || 1 }); trigger('item:' + id);
    }
    R.take = take;
    function done(n) {
      const m = n.m;
      switch (n.kind) {
        case 'take': s.taken[m.id] = 1; take(m.item, m.n); emit({ e: 'snd', n: 'take', x: s.x, y: s.y, d: s.deck }); break;
        case 'read': R.read(m.id); break;
        case 'link': R.go(m); break;
        case 'door': { const ch = tile(s.deck, n.x, n.y); setTile(s.deck, n.x, n.y, DOORS[ch]); const close = ch === '/' || ch === 'V'; noise('door', close && R.speed > 1.6 ? 9 : 3.5, n.x + 0.5, n.y + 0.5, s.deck, close && R.speed > 1.6 ? 'It heard the door slam, %m away.' : 'It heard the door, %m away.'); emit({ e: 'snd', n: close ? 'shut' : 'door', x: n.x + 0.5, y: n.y + 0.5, d: s.deck }); break; }
        case 'unlock': flag('open:' + m.id); setTile(m.deck, m.x, m.y, '/'); emit({ e: 'snd', n: 'door', x: m.x + 0.5, y: m.y + 0.5, d: m.deck }); emit({ e: 'flash', text: m.name + ': open' }); break;
        case 'pump': flag('open:' + m.id); setTile(m.deck, m.x, m.y, 'V'); emit({ e: 'snd', n: 'whoosh', x: m.x + 0.5, y: m.y + 0.5, d: m.deck }); emit({ e: 'cap', text: 'the door sighs open', x: m.x, y: m.y, d: m.deck }); break;
        case 'cut': flag('cut:' + m.id); m.tiles.forEach(([d, x, y]) => setTile(d, x, y, '.')); emit({ e: 'snd', n: 'snap', x: s.x, y: s.y, d: s.deck }); emit({ e: 'flash', text: m.name + ': cut through' }); break;
        case 'push': flag('open:' + m.id); m.tiles.forEach(([d, x, y]) => setTile(d, x, y, '.')); noise('push', 9, s.x, s.y, s.deck, 'It heard the panel fall, %m away.'); emit({ e: 'snd', n: 'clang', x: s.x, y: s.y, d: s.deck }); break;
        case 'ring': ringBell(); if (!s.f.lodger) wakeLodger(); break;
        case 'safe': flag('open:safe'); take('strongbox'); take('keyring'); R.read('strongbox_ledger', true); break;
        case 'valve': s.engine = 120; noise('engine', 20, s.x, s.y, s.deck, 'It heard the engine start.'); emit({ e: 'snd', n: 'engine', x: s.x, y: s.y, d: s.deck }); trigger('ev:engine'); emit({ e: 'cap', text: 'the donkey engine coughs and runs', x: s.x, y: s.y, d: s.deck }); break;
        case 'cablehead': flag('cut:line'); emit({ e: 'snd', n: 'snap', x: s.x, y: s.y, d: s.deck }); emit({ e: 'flash', text: 'The second wire is cut' }); break;
        case 'shelf': emit({ e: 'rhythm' }); break;
        case 'bell': emit({ e: 'basket' }); break;
      }
    }
    R.read = (id, quiet) => { const first = !meta.docs[id]; if (first) meta.docs[id] = Date.now(); if (!s.f['read:' + id]) { s.f['read:' + id] = 1; trigger('doc:' + id); } emit({ e: 'read', id, first, quiet }); };
    R.go = m => {
      if (m.to === 'sea' && m.deck !== 'sea') { const p = [m.at[0] + 0.5, m.at[1] + 0.5]; moveTo('sea', p[0], p[1]); }
      else moveTo(m.to, m.at[0] + 0.5, m.at[1] + 0.5);
      emit({ e: 'snd', n: 'climb', x: s.x, y: s.y, d: s.deck });
      noise('climb', 3, s.x, s.y, s.deck, 'It heard you on the ladder, %m away.');
    };
    // the fork at the edge, in a rhythm; the right one sends it home
    R.answer = which => {
      if (which === 'evensong') {
        flag('answered'); L.gone = true; L.mode = 'off';
        pulse('fork', s.deck, s.x, s.y, 22, 300, 14, {}); emit({ e: 'snd', n: 'evensong', x: s.x, y: s.y, d: s.deck });
        R.later = { t: s.time + 11, f: () => { pulse('answer', 'sea', 22, 110, 26, 300, 12, {}); emit({ e: 'snd', n: 'answer', x: 22, y: 110, d: 'sea', far: true }); emit({ e: 'snd', n: 'going', x: 22, y: 110, d: 'sea' }); } };
        return true;
      }
      pulse('fork', s.deck, s.x, s.y, 14, 200, 14, {}); emit({ e: 'snd', n: 'fork', x: s.x, y: s.y, d: s.deck });
      if (L.mode === 'off') wakeLodger();
      // it comes up the slope to see, as it came to Brennan
      L.deck = 'sea'; L.x = 22.5; L.y = 108.5; L.hidden = false; L.mode = 'seek'; L.tx = s.x; L.ty = s.y; L.hunt = false; L.fld = null; L.why = 'It came up the slope to the wrong song.';
      emit({ e: 'stir', x: L.x, y: L.y, d: 'sea' });
      return false;
    };
    R.rhythms = RHYTHMS;

    // ---- the end: what goes up in the basket
    R.basket = () => {
      const o = [];
      if (has('answered')) o.push({ id: 'come', label: 'Come home', end: 'answer' });
      if (s.inv.strongbox) o.push({ id: 'strongbox', label: has('cut:line') ? 'Send up the strongbox, to Augie' : 'Send up the strongbox', end: has('cut:line') ? 'deadline' : 'salvage' });
      if (s.inv.cylinders) o.push({ id: 'cylinders', label: 'Send up the wax cylinders', end: 'recording' });
      return o;
    };
    R.finish = end => { meta.ends[end] = meta.ends[end] || Date.now(); if (end === 'answer' && s.inv.tag_lunde && s.inv.tag_brennan && s.inv.tag_howe) meta.ends.tags = meta.ends.tags || Date.now(); return end; };

    function wakeLodger() {
      if (s.f.lodger) return;
      s.f.lodger = 1; L.mode = 'ring'; L.deck = 'wx'; L.x = 15.5; L.y = 12.6; L.t = 0; L.rings = 0; L.hidden = false;
      s.bellAt = s.time + 200; trigger('ev:firstbell');
    }
    R.wakeLodger = wakeLodger;

    function die(why) {
      if (R.dead) return;
      R.dead = { why: why || 'It found you.', t: s.time };
      s.deaths++; cancelAct(); R.holding = false;
      emit({ e: 'death', why: R.dead.why });
    }
    R.die = die;
    R.respawn = () => {
      const r = opt.save === 'bell' ? { deck: 'sea', x: W.start.x, y: W.start.y } : s.respawn;
      R.dead = null; moveTo(r.deck, r.x, r.y); s.air = R.airMax(); R.held = 0; R.winded = 0; R.pulses = []; R.thrown = null; R.flareAt = null;
      // it goes elsewhere
      if (!L.gone && L.mode !== 'off') { const far = r.deck === 'lo' ? 'wx' : r.deck === 'sea' ? 'mn' : 'lo'; const ls = W.links.filter(m => m.to === far && !m.need); const m = ls[0]; if (m) { L.deck = far; L.x = m.at[0] + 0.5; L.y = m.at[1] + 0.5; } L.mode = 'roam'; L.t = 0; L.pause = 8; L.answerAt = 0; L.fld = null; L.hidden = false; }
      C.x = 18.5; C.y = 49.5; C.mode = 'roam'; R.hags.forEach(h => { h.stir = 0; });
      trigger('ev:death');
    };

    // ---- one step of time
    R.step = (dt, inp) => {
      inp = inp || {};
      if (R.dead) return;
      s.time += dt;
      if (sinking) { sinking += dt; if (sinking > 0.7) { sinking = 0; const D = W.decks.wx, p = landSea(s.x + D.ox, s.y + D.oy); moveTo('sea', p[0], p[1]); emit({ e: 'snd', n: 'land', x: s.x, y: s.y, d: 'sea' }); } return; }
      physics(dt, inp);
      stepAct(dt);
      if (R.thrown && s.time >= R.thrown.land) landShot();
      if (R.later && s.time >= R.later.t) { const f = R.later.f; R.later = null; f(); }
      if (R.flareAt && s.time - R.flareAt.t > 8) R.flareAt = null;
      if (s.engine > 0) s.engine = Math.max(0, s.engine - dt);
      if (s.time > s.tideAt && !s.f.tide1) { s.f.tide1 = 1; trigger('ev:tide'); }
      // air
      const air = airHere();
      if (air) {
        if (R.inAir !== air) { R.inAir = air; emit({ e: 'air', m: air }); if (opt.save !== 'bell' || air.t === 'bell') { if (s.respawn.id !== air.id) emit({ e: 'saved', m: air }); s.respawn = { deck: s.deck, x: air.x + 0.5, y: air.y + 0.5, id: air.id }; } if (air.t === 'bell' && s.f['got:strongbox'] && !s.f.bellback) { s.f.bellback = 1; trigger('ev:bellback'); } }
        s.air = Math.min(R.airMax(), s.air + 45 * dt); R.held = 0; R.holding = false;
      } else {
        R.inAir = null;
        s.air -= dt * (R.holding ? 0.4 : 1) * (R.speed > 1.85 ? 1.25 : 1);
        if (s.air < R.airMax() * 0.22 && !s.f.lowair) { s.f.lowair = 1; trigger('ev:lowair'); }
        if (s.air > R.airMax() * 0.5) s.f.lowair = 0;
        if (s.air <= 0) { s.air = 0; die('Your air ran out.'); return; }
        // breath: bubbles every few seconds, unless held
        if (R.winded > 0) R.winded -= dt;
        if (R.holding) { R.held += dt; if (R.held >= R.holdMax()) { R.holding = false; R.held = 0; R.winded = 3; gasp(8); } }
        else if ((bub -= dt) <= 0) { bub = 4.2; noise('bubbles', 3, s.x, s.y, s.deck, 'It followed your bubbles, %m away.'); emit({ e: 'snd', n: 'bubbles', x: s.x, y: s.y, d: s.deck }); emit({ e: 'bub' }); }
      }
      // places
      const a = areaAt(s.deck, s.x, s.y);
      if (a && a !== wasArea) { wasArea = a; if (!s.areas[a.id]) { s.areas[a.id] = 1; emit({ e: 'area', a, first: true }); trigger('area:' + a.id); } else emit({ e: 'area', a }); if (a.id === 'wx_hatches' && !s.f.lodger) wakeLodger(); }
      // set pieces
      deck().list.forEach(m => { if (m.t === 'collapse' && !has('collapsed') && Math.hypot(m.x + 0.5 - s.x, m.y + 0.5 - s.y) < 0.95) { flag('collapsed'); noise('collapse', 16, s.x, s.y, s.deck, 'It heard the deck give way.'); emit({ e: 'snd', n: 'collapse', x: s.x, y: s.y, d: s.deck }); emit({ e: 'cap', text: 'the plating gives way', x: s.x, y: s.y, d: s.deck }); trigger('ev:collapse'); moveTo(m.to, m.at[0] + 0.5, m.at[1] + 0.5); } });
      stepLodger(dt); stepCalf(dt); stepHags(dt);
      // caught
      if (!R.inAir) {
        if (L.deck === s.deck && !L.hidden && L.mode !== 'off' && !L.gone) { L.near = Math.hypot(L.x - s.x, L.y - s.y); if (L.near < 0.85) die((L.mode === 'seek' || L.mode === 'wait' || L.mode === 'go') && L.why ? L.why : L.mode === 'circle' || L.mode === 'wait' ? 'It was still circling where it last heard you.' : 'It was only passing. You were in its way.'); } else L.near = 99;
        if (s.deck === 'lo' && !L.gone && Math.hypot(C.x - s.x, C.y - s.y) < 0.65) die(C.why || 'The young one found you.');
      } else L.near = L.deck === s.deck ? Math.hypot(L.x - s.x, L.y - s.y) : 99;
      if (C.mode === 'seek' && R.flareAt && R.flareAt.d === 'lo' && calfHome(R.flareAt.x, R.flareAt.y)) { C.tx = R.flareAt.x; C.ty = R.flareAt.y; }
      s.lod = { deck: L.deck, x: L.x, y: L.y, gone: L.gone }; s.calf = { x: C.x, y: C.y };
    };
    R.begin = () => { if (!s.calls.hello && s.callq.indexOf('hello') < 0) trigger('start'); const a = areaAt(s.deck, s.x, s.y); if (a) { wasArea = a; if (!s.areas[a.id]) { s.areas[a.id] = 1; trigger('area:' + a.id); } } };
    // question by question, the papers found that bear on it
    R.pieces = qid => Object.keys(ST.docs).filter(d => ST.docs[d].q.indexOf(qid) >= 0);
    return R;
  }

  // What lies where, for the test: every mark and item by id; and the way through, solved by flood-filling with what you carry
  function reach(W, ST) {
    const R = newRun(W, ST, freshRun(W), cleanMeta({}, ST), {});
    const s = R.s, order = [], gotAll = {};
    for (let round = 0; round < 60; round++) {
      let did = false;
      const at = {}; Object.keys(W.decks).forEach(d => { at[d] = null; });
      // flood each deck from every place you can be, through links you can use
      const reached = {}, todo = [[s.deck, Math.floor(s.x), Math.floor(s.y)]];
      Object.keys(W.decks).forEach(d => { reached[d] = new Uint8Array(W.decks[d].w * W.decks[d].h); });
      while (todo.length) {
        const [d, x, y] = todo.pop(), D = W.decks[d];
        if (reached[d][y * D.w + x]) continue;
        const f = R.field(d, x + 0.5, y + 0.5, 2000, (ch, k, dd) => !solid(ch) || ((ch === '+' || ch === 'W') && !R.shut(dd, k)), s.inv.weights ? null : W.decks[d]);
        for (let k = 0; k < f.length; k++) if (f[k] >= 0) reached[d][k] = 1;
        W.links.forEach(m => { if (m.deck === d && reached[d][m.y * D.w + m.x] && (!m.need || R.has(m.need))) { const T = W.decks[m.to]; if (!reached[m.to][m.at[1] * T.w + m.at[0]]) todo.push([m.to, m.at[0], m.at[1]]); } });
        // over the side of the weather deck
        if (d === 'wx') for (let k = 0; k < f.length; k++) if (f[k] >= 0 && D.base[k] === 'v') { const xx = k % D.w + D.ox, yy = Math.floor(k / D.w) + D.oy, S = W.decks.sea; for (let r = 0; r < 4; r++) { const q = (yy) * S.w + xx + r; if (!solid(R.cells.sea[q]) && !reached.sea[q]) { todo.push(['sea', xx + r, yy]); break; } } }
      }
      const near = m => { const D = W.decks[m.deck]; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const x = m.x + i, y = m.y + j; if (x >= 0 && y >= 0 && x < D.w && y < D.h && reached[m.deck][y * D.w + x]) return true; } return false; };
      // the walls of a lock or door count as reached when a cell beside them is
      for (const m of W.marks) {
        if (!near(m)) continue;
        if (m.t === 'item' && !s.taken[m.id]) { s.taken[m.id] = 1; R.take(m.item, m.n); order.push(m.item); did = true; }
        else if (m.t === 'lock' && !R.has('open:' + m.id) && s.inv[m.key]) { R.flag('open:' + m.id); R.setTile(m.deck, m.x, m.y, '/'); order.push('open:' + m.id); did = true; }
        else if (m.t === 'press' && !R.has('open:' + m.id) && s.inv.pump) { R.flag('open:' + m.id); R.setTile(m.deck, m.x, m.y, 'V'); order.push('open:' + m.id); did = true; }
        else if (m.t === 'cut' && !R.has('cut:' + m.id) && s.inv.cutter) { R.flag('cut:' + m.id); m.tiles.forEach(([d, x, y]) => R.setTile(d, x, y, '.')); order.push('cut:' + m.id); did = true; }
        else if (m.t === 'hollow' && !R.has('open:' + m.id) && s.inv.fork) { R.flag('open:' + m.id); m.tiles.forEach(([d, x, y]) => R.setTile(d, x, y, '.')); order.push('open:' + m.id); did = true; }
        else if (m.t === 'safe' && !R.has('open:safe') && s.inv.horn) { R.flag('open:safe'); R.take('strongbox'); R.take('keyring'); order.push('open:safe'); did = true; }
        else if (m.t === 'collapse' && !R.has('collapsed')) { R.flag('collapsed'); order.push('collapsed'); did = true; }
        else if (m.t === 'cablehead' && !R.has('cut:line') && s.inv.cutter) { R.flag('cut:line'); order.push('cut:line'); did = true; }
        else if (m.t === 'shelf' && !R.has('answered') && s.inv.fork) { R.flag('answered'); order.push('answered'); did = true; }
        if (near(m)) gotAll[m.id] = 1;
      }
      if (!did) return { order, reached: gotAll, R };
    }
    return { order, reached: gotAll, R };
  }

  const Game = { World, newRun, freshRun, cleanRun, cleanMeta, cleanAll, mergeAll, reach, solid, MAT, RHYTHMS, DIFF, packBits, unpackBits };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  window.__belldiverGame = Game;
    // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('belldiver.css');
  const ID = 'belldiver';
  const SVG = p => '<svg class="ck-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  const IC = {
    ping: SVG('<circle cx="12" cy="12" r="1.6" fill="currentColor"/><path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8"/>'),
    breath: SVG('<circle cx="9" cy="15" r="3.2"/><circle cx="15.5" cy="9" r="2.2"/><circle cx="12.5" cy="4.2" r="1.2"/><path d="M4 20h16" stroke-dasharray="2 3"/>'),
    use: SVG('<path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12M11 11V5a1.5 1.5 0 0 1 3 0v6M14 11V6.5a1.5 1.5 0 0 1 3 0V14a6 6 0 0 1-6 6h-.5a6 6 0 0 1-4.6-2.2L4.4 15a1.6 1.6 0 0 1 2.4-2.1L8 14"/>'),
    toss: SVG('<path d="M4 18c3-9 9-12 15-11"/><path d="m16 4 3 3-3 3"/><rect x="2.5" y="17" width="4" height="4" rx="1"/>'),
    tools: SVG('<path d="M9 3v7a3 3 0 0 0 6 0V3M12 13v8"/><path d="M5 6.5c-1 1.6-1 3.4 0 5M19 6.5c1 1.6 1 3.4 0 5"/>'),
    chart: SVG('<path d="M3.5 6.5 9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5L3.5 20z"/><path d="M9 4v13.5M15 6.5V20"/>'),
    log: SVG('<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3"/><path d="M9 7.5h6M9 11h4"/>')
  };
  // where something is, from you: words for captions
  const DIRW = (dx, dy) => { const a = Math.atan2(dy, dx) * 180 / Math.PI; return a > -135 && a < -45 ? 'forward' : a >= -45 && a <= 45 ? 'to starboard' : a > 45 && a < 135 ? 'aft' : 'to port'; };
  const DECK_ORDER = ['br', 'wx', 'mn', 'lo', 'sea'];
  const LEVEL = { br: 0, wx: 1, mn: 2, lo: 3, sea: 4 };

  function open() {
    const F = K.panel({
      id: ID, title: '🤿 Bell Diver', game: true, sound: true, size: [980, 720],
      html: `
        <div class="ck-stage bd-stage">
          <canvas class="ck-hold bd-cv" role="img" aria-label="Sonar"></canvas>
          <div class="bd-line" hidden role="status"><b class="bd-who"></b><span class="bd-say"></span><i class="bd-next" aria-hidden="true"></i></div>
          <div class="bd-place" aria-hidden="true"></div>
          <div class="bd-caps" aria-live="polite"></div>
          <div class="bd-prompt" aria-hidden="true"></div>
          <div class="bd-pause" hidden><b>Paused</b><span>Tap to dive on</span></div>
        </div>
        <button type="button" class="bd-mini" aria-label="Open the chart"><canvas aria-hidden="true"></canvas><span class="bd-minik"></span></button>
        <div class="ck-bar bd-bar">
          <button class="ck-tool" data-act="tools" type="button">${IC.tools}<span>Tools</span></button>
          <button class="ck-tool" data-act="toss" type="button">${IC.toss}<span>Throw</span><sup hidden></sup></button>
          <button class="ck-tool bd-use" data-act="use" type="button" disabled>${IC.use}<span>Use</span></button>
          <button class="ck-tool bd-breath" data-act="breath" type="button" aria-pressed="false">${IC.breath}<span>Breath</span></button>
          <button class="ck-tool go bd-ping" type="button">${IC.ping}<span>Ping</span><i class="bd-charge"></i></button>
        </div>`,
      head: [{ id: 'chart', icon: 'compass', title: 'Chart (M)', run: () => chart() }, { id: 'log', icon: 'book', title: 'Journal (J)', run: () => journal() }],
      more: () => [
        { label: 'Settings', icon: 'sliders', run: () => settings() },
        { label: 'Journal', icon: 'book', run: () => journal() },
        { label: 'Chart', icon: 'compass', run: () => chart() }],
      help: `<p><b>Drag</b> anywhere to swim; a short drag is slow and silent, a long one fast and heard.</p>
        <p><b>Tap</b> the water for a small click. Hold <b>Ping</b> and let go for a long look; the longer you hold, the farther and louder.</p>
        <p>Every sound you make is heard. It goes to where the sound <b>was</b>. Hold your <b>Breath</b> to stop the bubbles.</p>
        <p>Air runs out. Pockets of air and the bell refill it, and you come back to the last one.</p>
        <p><b>Use</b> what is in reach. <b>Tools</b>: flares, the fork, the horn. <b>Throw</b> a tin of shot to lead it away.</p>
        <p>Keys: <kbd>WASD</kbd> swim, <kbd>Shift</kbd> slow, <kbd>C</kbd> click, hold <kbd>Space</kbd> ping, <kbd>B</kbd> breath, <kbd>E</kbd> use, <kbd>T</kbd> throw, <kbd>F</kbd> flare, <kbd>G</kbd> fork, <kbd>H</kbd> horn, <kbd>M</kbd> chart, <kbd>J</kbd> journal.</p>`,
      layout: () => layout(), save: () => save(true), pause: () => { held = {}; joy = null; if (A) A.hush(); }, resume: () => { last = 0; },
      close: () => { save(true); if (A) A.end(); },
      back: () => (paused ? (unpause(), true) : false),
      keys(k) { return key(k, true); }
    });
    if (!F) return;
    const P = K.prefs(ID, { air: 'normal', hear: 'keen', save: 'air', bright: 3, caps: 1, amb: 1, left: 0, big: 0, memory: 1, jtab: 'log' });
    const C = F.canvas(F.q('canvas')), stage = F.q('.bd-stage');
    let LP = null, W = null, ST = null, D = null, R = null, A = null, Z = 18, cam = { x: 0, y: 0 }, last = 0, joy = null, held = {}, charge = 0, charging = false, idle = 0, paused = false;
    let fx = { bubs: [], blips: [], dark: 0, flash: 0, beat: 0, rumble: 0, noise: 0, sink: 0 }, prompt = null, area = null, saveT = 0;
    const lineEl = F.q('.bd-line'), capsEl = F.q('.bd-caps'), placeEl = F.q('.bd-place'), promptEl = F.q('.bd-prompt');
    const miniEl = F.q('.bd-mini'), MC = F.canvas(miniEl.querySelector('canvas')); let miniT = 0;
    F.on(miniEl, 'click', () => chart());
    // the small chart in the side column, when there is a side column with room for it
    function mini() {
      if (!R || !F.root.classList.contains('ck-wide')) return;
      const w = miniEl.clientWidth, h = miniEl.clientHeight;
      miniEl.classList.toggle('bd-tiny', h < 110);
      if (w < 60 || h < 110) return;
      MC.size(w, h); const g = MC.clear(), d = R.s.deck, sc = Math.max(4, Math.min(9, w / 26));
      paintChart(g, w, h, d, sc, { x: w / 2 - R.s.x * sc, y: h / 2 - R.s.y * sc }, true);
    }
    function applyPrefs() { F.root.classList.toggle('bd-left', !!P.left); F.root.classList.toggle('bd-big', !!P.big); }
    applyPrefs();

    // ---- the world and the words come in their own files
    const need = [];
    if (!window.__belldiverWorld) need.push(K.load('./txt/widgets/belldiver/belldiver-world.js'));
    if (!window.__belldiverStory) need.push(K.load('./txt/widgets/belldiver/belldiver-story.js'));
    Promise.all(need).then(() => { if (!F.open) return; start(); }, () => { if (F.open) F.root.querySelector('.bd-place').textContent = 'The wreck could not be loaded.'; });

    function start() {
      W = Game.World(window.__belldiverWorld); ST = window.__belldiverStory;
      D = F.follow(K.data(ID, { clean: raw => Game.cleanAll(raw, W, ST), merge: Game.mergeAll }), () => { if (!F.busy && D.state.run !== (R && R.s)) begin(); });
      A = Sound(F, P); A.cap = (t, x, y) => cap(t, x, y, false, R && R.s.deck);
      begin();
      LP = F.loop(frame, true);
      F.on(F.panel.ownerDocument, 'keyup', e => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; key(k, false); });
      F.on(F.panel.ownerDocument.defaultView || window, 'blur', () => { held = {}; if (charging) releasePing(); });
    }
    function begin() {
      R = Game.newRun(W, ST, D.state.run, D.state.meta, { air: P.air, hear: P.hear, save: P.save });
      cam.x = R.s.x; cam.y = R.s.y; area = null; fx.bubs = []; fx.blips = [];
      R.begin(); layout(); drain(); hud();
      { const a = R.areaAt(R.s.deck, R.s.x, R.s.y); miniEl.querySelector('.bd-minik').textContent = W.decks[R.s.deck].name + (a ? ' · ' + a.name : ''); }
      if (!R.s.calls.hello) F.coach('Drag to swim. Tap for a click. Hold Ping to see far.', 'swim');
    }
    function save(now) {
      if (!R) return;
      R.packChart(); R.s.u = Date.now();
      if (now) D.save(); else D.saveSoon(2500);
    }

    // ---- input: a thumb that swims, a tap that clicks
    F.off(K.drag(C.el, {
      down(p) { if (paused) { unpause(); return false; } joy = { x0: p.x, y0: p.y, x: p.x, y: p.y }; nudge(); return true; },
      move(p) { if (joy) { joy.x = p.x; joy.y = p.y; } },
      up(p) { const j = joy; joy = null; if (!p.moved && j) tapBoard(p.x, p.y); },
      cancel() { joy = null; }
    }));
    function tapBoard(x, y) {
      if (!R || R.dead) return;
      // a tap on what is in reach uses it; elsewhere, a click
      if (prompt && prompt.ok) { const sx = (prompt.x + 0.5 - cam.x) * Z + C.w / 2, sy = (prompt.y + 0.5 - cam.y) * Z + C.h / 2 + top(); if (Math.hypot(x - sx, y - sy) < Math.max(26, Z * 1.2)) { doUse(); return; } }
      R.click(); F.coach.done(); drain();
    }
    const nudge = () => { idle = 0; if (A) A.up(); };
    function key(k, down) {
      if (!R) return false;
      const moveK = { w: 'u', arrowup: 'u', ArrowUp: 'u', s: 'd', ArrowDown: 'd', a: 'l', ArrowLeft: 'l', d: 'r', ArrowRight: 'r', Shift: 'slow' }[k];
      if (moveK) { held[moveK] = down; if (down) nudge(); return true; }
      if (k === ' ') { if (down && !charging && !F.busy) startPing(); else if (!down && charging) releasePing(); return true; }
      if (!down) return false;
      nudge();
      if (paused) { unpause(); return true; }
      const map = { c: () => { R.click(); drain(); }, e: doUse, Enter: doUse, b: () => breath(!R.holding), t: () => acts.toss(), f: () => tool('flare'), g: () => tool('fork'), h: () => tool('horn'), m: chart, j: journal };
      if (map[k]) { map[k](); return true; }
      return false;
    }
    // Ping: press to charge, let go to send
    const pingB = F.q('.bd-ping');
    F.on(pingB, 'pointerdown', e => { e.preventDefault(); nudge(); if (paused) unpause(); startPing(); try { pingB.setPointerCapture(e.pointerId); } catch (x) {} });
    F.on(pingB, 'pointerup pointercancel lostpointercapture', () => { if (charging) releasePing(); });
    F.on(pingB, 'keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (!charging) startPing(); } });
    F.on(pingB, 'keyup', e => { if (e.key === 'Enter' && charging) releasePing(); });
    function startPing() { if (!R || R.dead) return; charging = true; charge = 0; pingB.classList.add('on'); }
    function releasePing() { charging = false; pingB.classList.remove('on'); pingB.style.setProperty('--c', 0); if (!R || R.dead) return; R.ping(0.15 + Math.min(1, charge / 1.1) * 0.85); F.coach.done(); drain(); }
    function breath(on) { if (!R) return; R.breath(on); F.q('.bd-breath').setAttribute('aria-pressed', R.holding ? 'true' : 'false'); }
    const acts = {
      use: () => doUse(),
      breath: () => breath(!R.holding),
      toss: () => { if (!R) return; if (!R.toss()) F.flash('No shot left', 1100, 0.3); drain(); },
      tools: b => { if (!R) return; F.menu(b, [
        { label: 'Light a flare' + (R.s.inv.flare ? ' (' + R.s.inv.flare + ')' : ''), icon: 'flame', off: !R.s.inv.flare, run: () => tool('flare') },
        { label: 'Strike the fork', icon: 'bell', off: !R.s.inv.fork, run: () => tool('fork') },
        { label: 'Listen with the horn', icon: 'sound', off: !R.s.inv.horn, run: () => tool('horn') },
        '-', { label: 'Chart', icon: 'compass', run: chart }, { label: 'Journal', icon: 'book', run: journal }]); }
    };
    F.acts(acts);
    function tool(t) {
      if (!R || R.dead) return;
      if (t === 'flare' && !R.flare()) F.flash('No flares', 1100, 0.3);
      if (t === 'fork' && !R.strike()) F.flash('You have no fork', 1100, 0.3);
      if (t === 'horn') { const got = R.listen(); if (!got) F.flash('You have no horn', 1100, 0.3); else heardHorn(got); }
      drain();
    }
    function heardHorn(got) {
      if (!got.length) { cap('only the hull, ticking', 0, 0, true); return; }
      got.forEach(g => {
        if (g.deck === R.s.deck && !g.hidden) { fx.blips.push({ x: g.x, y: g.y, t: 0, kind: g.kind }); const dx = g.x - R.s.x, dy = g.y - R.s.y; cap((g.kind === 'calf' ? 'something small' : 'it') + ', ' + Math.round(Math.hypot(dx, dy) * 1.5) + ' m ' + DIRW(dx, dy), 0, 0, true); }
        else { const up = LEVEL[g.deck] < LEVEL[R.s.deck]; cap(g.kind === 'calf' ? 'something small, elsewhere' : g.hidden ? 'it is moving between decks' : 'it is ' + (up ? 'above you' : 'below you') + ', on the ' + W.decks[g.deck].name.toLowerCase(), 0, 0, true); }
      });
    }
    function doUse() {
      if (!R || R.dead) return;
      if (R.act) { R.cancelAct(); return; }
      const n = R.use();
      if (n && !n.ok) { F.flash(n.label, 1600, 0.3); F.play('bad'); }
      drain();
    }
    function unpause() { paused = false; F.q('.bd-pause').hidden = true; idle = 0; last = 0; if (LP) LP.start(); if (A) A.up(); }

    // ---- what happened, for the eyes and ears
    function drain() {
      if (!R) return;
      const out = R.out.splice(0);
      for (const o of out) {
        switch (o.e) {
          case 'snd': if (A) A.play(o.n, o, R); soundCap(o); break;
          case 'pulse': if (A && o.p.k === 'ping') A.echoes(o.p, R); break;
          case 'cap': cap(o.text, o.x, o.y, false, o.d); break;
          case 'call': if (!lineOn) nextCall(); break;
          case 'take': { const it = ST.items[o.item]; F.flash((o.n > 1 ? o.n + ' × ' : '') + it.name, 1600, 0.32); F.play('coin'); if (!D.state.meta.calls['kit:' + o.item]) {} break; }
          case 'read': if (!o.quiet || o.first) readDoc(o.id); if (o.first) F.later(() => answered(), 50); break;
          case 'area': place(o.a, o.first); break;
          case 'deck': fx.sink = 0; place(R.areaAt(R.s.deck, R.s.x, R.s.y) || { name: W.decks[o.d].name }, false, W.decks[o.d].name); cam.x = R.s.x; cam.y = R.s.y; break;
          case 'death': dying(o.why); break;
          case 'saved': F.flash('Air · you will come back here', 1500, 0.3); F.play('go'); save(true); break;
          case 'air': break;
          case 'flash': F.flash(o.text, 1700, 0.32); break;
          case 'noise': fx.noise = Math.max(fx.noise, Math.min(1, o.loud / 24)); break;
          case 'bub': fx.bubs.push({ x: R.s.x, y: R.s.y, t: 0, k: Math.random() }); break;
          case 'stir': if (A) A.play(o.calf ? 'chitter' : 'stir', o, R); if (!o.calf && o.d === R.s.deck) cap('something turns toward the sound', o.x, o.y, false, o.d); break;
          case 'sink': fx.sink = 0.01; if (A) A.play('sink', {}, R); break;
          case 'act': actOn(o.kind); break;
          case 'actoff': actOn(null); break;
          case 'actdone': actOn(null); save(); break;
          case 'rhythm': rhythm(); break;
          case 'basket': basket(); break;
        }
      }
    }
    function actOn(kind) { promptEl.classList.toggle('busy', !!kind); }
    const CAPS = { click: '', ping: '', bubbles: '', swim: '', bell: 'the ship’s bell', answer: 'your ping, answered', door: 'a door', shut: 'a door slams', hatch: 'a hatch, somewhere', bang: 'something strikes iron', rattle: '', fork: 'the fork sings', clang: 'the panel falls', engine: '', collapse: '', whoosh: '', hags: '', nip: '' };
    function soundCap(o) {
      if (!P.caps || o.n === 'cut' || o.n === 'pump' || o.n === 'safe') return;
      const t = CAPS[o.n]; if (!t) return;
      if (o.n === 'door' && !o.far) return;
      cap(t, o.x, o.y, false, o.d);
    }
    // captions: the sound, and where it came from
    function cap(text, x, y, plain, d) {
      if (!text || (!P.caps && !plain)) return;
      let where = '';
      if (!plain && R) {
        if (d && d !== R.s.deck) where = LEVEL[d] < LEVEL[R.s.deck] ? ', above' : ', below';
        else if (x != null && Math.hypot(x - R.s.x, y - R.s.y) > 2.5) where = ', ' + DIRW(x - R.s.x, y - R.s.y);
      }
      const el = K.el('div', { class: 'bd-cap' }, '[' + text + where + ']');
      capsEl.append(el); while (capsEl.children.length > 3) capsEl.firstChild.remove();
      F.later(() => { el.classList.add('out'); F.later(() => el.remove(), 400); }, 3600);
    }
    function place(a, first, deckName) {
      miniEl.querySelector('.bd-minik').textContent = (W.decks[R.s.deck].name) + (a && a.name && a.id ? ' · ' + a.name : '');
      placeBelow();
      placeEl.innerHTML = (deckName && deckName !== a.name ? '<i>' + K.esc(deckName) + '</i>' : '') + '<b>' + K.esc(a.name) + '</b>' + (first && a.id ? '<i>new</i>' : '');
      placeEl.classList.remove('on'); void placeEl.offsetWidth; placeEl.classList.add('on');
      hud();
    }

    // the place title sits under the line's box whenever the box is open
    function placeBelow() { placeEl.style.top = lineEl.hidden ? '' : (lineEl.offsetTop + lineEl.offsetHeight + 10) + 'px'; }
    // ---- the telephone line
    let lineOn = null, lineI = 0, lineT = 0;
    function nextCall() {
      lineOn = null;
      const id = R.s.callq[0]; if (!id) { lineEl.hidden = true; placeBelow(); return; }
      const c = ST.calls.find(x => x.id === id); if (!c) { R.s.callq.shift(); nextCall(); return; }
      lineOn = c; lineI = 0; showLine(); if (A) A.play('phone', {}, R);
    }
    function showLine() {
      const c = lineOn, text = c.l[lineI];
      lineEl.hidden = false; lineEl.className = 'bd-line who-' + c.who;
      F.q('.bd-who').textContent = ST.who[c.who];
      F.q('.bd-say').textContent = text;
      F.q('.bd-next').textContent = lineI < c.l.length - 1 ? '›' : '×';
      lineT = 2.6 + text.split(' ').length * 0.42;
      F.say(ST.who[c.who] + ': ' + text);
      placeBelow();
    }
    function lineNext() {
      if (!lineOn) return;
      if (lineI < lineOn.l.length - 1) { lineI++; showLine(); return; }
      const id = lineOn.id; D.state.meta.calls[id] = D.state.meta.calls[id] || Date.now(); R.heard(id); lineOn = null; lineEl.hidden = true; placeBelow(); save();
      F.later(() => { if (!lineOn) nextCall(); }, 600);
    }
    F.on(lineEl, 'click', e => { e.stopPropagation(); lineNext(); });
    F.on(lineEl, 'pointerdown', e => e.stopPropagation());

    // ---- papers: worn paper by lamp light
    const KIND = { tag: 'Brass tag', slate: 'Slate', log: 'Log', letter: 'Letter', telegram: 'Telegram', note: 'Note', plate: 'Engraved', chalk: 'Chalk', report: 'Typed', chart: 'Chart' };
    function paper(d, i) {
      return '<div class="bd-paper k-' + d.k + '"><div class="bd-kind">' + K.esc(KIND[d.k] || '') + (d.by ? ' · ' + K.esc(d.by) : '') + '</div><div class="bd-text">' + K.esc(d.p[i]).replace(/\n/g, '<br>') + '</div>' + (d.p.length > 1 ? '<div class="bd-pg">' + (i + 1) + ' / ' + d.p.length + '</div>' : '') + '</div>';
    }
    function readDoc(id, page) {
      const d = ST.docs[id]; if (!d) return;
      let i = page || 0;
      const sh = F.sheet({ title: d.t, cls: 'bd-docsheet', html: paper(d, i), buttons: d.p.length > 1 ? [{ label: 'Back', icon: 'prev', run: s => { i = Math.max(0, i - 1); s.body.innerHTML = paper(d, i); return false; } }, { label: 'Next', icon: 'next', go: true, run: s => { if (i >= d.p.length - 1) return true; i++; s.body.innerHTML = paper(d, i); return false; } }] : [{ label: 'Done', go: true }] });
      F.play('card');
      return sh;
    }
    // the log book: once enough papers bear on a question, it is answered
    function qState(q) { const pcs = R.pieces(q.id), got = pcs.filter(p => D.state.meta.docs[p]); return { pcs, got, done: got.length >= q.need }; }
    function answered() {
      ST.questions.forEach(q => { const k = 'q:' + q.id; if (!D.state.meta.calls[k] && qState(q).done) { D.state.meta.calls[k] = Date.now(); F.flash('In the log: ' + q.q, 2200, 0.24); F.play('star'); } });
    }

    // ---- dying, and coming back
    function dying(why) {
      fx.dark = 0.01; if (A) A.play('taken', {}, R); F.buzz(40); save(true);
      F.later(() => {
        F.result({ title: 'Taken', html: '<p class="bd-why">' + K.esc(why) + '</p>', rows: [['Times taken', R.s.deaths]], buttons: [{ label: 'Back to the air', go: true }], closed: () => { R.respawn(); fx.dark = 0; drain(); cam.x = R.s.x; cam.y = R.s.y; save(true); } });
      }, K.still() ? 50 : 1100);
    }

    // ---- the Shelf, the basket, the endings
    function rhythm() {
      const pick = K.rng('rh' + R.s.deaths).shuffle(R.rhythms.slice());
      F.sheet({ title: 'Strike the fork', html: '<p class="ck-p bd-rh">How do you strike it?</p>', mid: true, buttons: pick.map(r => ({ label: r[1], run: () => { const ok = R.answer(r[0]); drain(); if (ok) { F.flash('Eleven seconds…', 3000, 0.3); save(true); } } })) });
    }
    function basket() {
      const o = R.basket();
      const btns = o.map(x => ({ label: x.label, go: x.end === 'answer', run: () => { endIt(x); } }));
      F.sheet({ title: 'The bell', html: '<p class="ck-p">' + (o.length ? 'The basket hangs under the bell. What goes up?' : 'Air, and the basket on its line. Nothing to send up yet.') + '</p>', mid: true, buttons: btns.concat([{ label: 'Stay down' }]) });
    }
    function endIt(x) {
      F.confirm({ title: 'End the dive?', text: x.end === 'answer' ? 'Augie will winch you up.' : 'Augie will winch you up with it.', ok: 'Go up' }).then(yes => {
        if (!yes) return;
        const end = R.finish(x.end); save(true);
        let pages = ST.endings[end].p.slice();
        if (end === 'answer' && D.state.meta.ends.tags) pages.splice(3, 0, ST.endings.tags.p[0]);
        let i = 0;
        const show = s => { s.body.innerHTML = '<div class="bd-paper k-end"><div class="bd-kind">Ending · ' + K.esc(ST.endings[end].t) + '</div><div class="bd-text">' + K.esc(pages[i]) + '</div><div class="bd-pg">' + (i + 1) + ' / ' + pages.length + '</div></div>'; };
        const sh = F.sheet({ title: ST.endings[end].t, cls: 'bd-docsheet', stay: true, html: '', buttons: [{ label: 'Next', go: true, icon: 'next', run: s => { if (i < pages.length - 1) { i++; show(s); return false; } F.later(after, 60); return true; } }] });
        show(sh); if (A) A.play('surface', {}, R);
        function after() {
          const found = ['salvage', 'recording', 'deadline', 'answer'].filter(k => D.state.meta.ends[k]).length;
          F.result({ title: ST.endings[end].t, stars: found >= 4 ? 3 : found >= 2 ? 2 : 1, rows: [['Endings found', found + ' of 4'], ['Papers', Object.keys(D.state.meta.docs).length + ' of ' + Object.keys(ST.docs).length], ['Times taken', R.s.deaths]], party: end === 'answer', buttons: [{ label: 'Go back down', icon: 'down' }, { label: 'Dive again', go: true, icon: 'restart', run: () => { newDive(); } }] });
        }
      });
    }
    function newDive() { D.state.run = Game.freshRun(W); D.state.meta.dives++; D.save(); begin(); }

    // ---- the journal
    function journal() {
      if (!R) return;
      const tabs = [['log', 'Log'], ['papers', 'Papers'], ['line', 'Line'], ['places', 'Places'], ['kit', 'Kit']];
      const body = K.el('div', { class: 'bd-journal' }), list = K.el('div', { class: 'bd-jlist' });
      let tab = P.jtab;
      const seg = K.seg({ options: tabs, value: tab, onChange: v => { tab = v; P.set('jtab', v); fill(); } });
      seg.classList.add('tabs'); body.append(seg, list);
      const meta = D.state.meta;
      function fill() {
        let h = '';
        if (tab === 'log') {
          h = ST.questions.map(q => {
            const st = qState(q);
            return '<div class="bd-q' + (st.done ? ' done' : '') + '"><div class="bd-qh"><b>' + K.esc(q.q) + '</b><span>' + st.got.length + ' / ' + st.pcs.length + '</span></div>' +
              (st.got.length ? '<ul>' + st.got.map(p => '<li><button type="button" data-doc="' + p + '">' + K.esc(ST.docs[p].n) + '</button></li>').join('') + '</ul>' : '<p class="bd-none">Nothing yet.</p>') +
              (st.done ? '<p class="bd-a">' + K.esc(q.a) + '</p>' : '') + '</div>';
          }).join('');
          const ends = ['salvage', 'recording', 'deadline', 'answer'];
          h += '<div class="bd-q"><div class="bd-qh"><b>Endings</b><span>' + ends.filter(e => meta.ends[e]).length + ' / 4</span></div><ul>' + ends.map(e => '<li>' + (meta.ends[e] ? K.esc(ST.endings[e].t) : '<span class="bd-none">—</span>') + '</li>').join('') + '</ul></div>';
        } else if (tab === 'papers') {
          const by = {}; W.marks.forEach(m => { if (m.t === 'doc') by[m.id] = W.decks[m.deck].name; }); by.strongbox_ledger = W.decks.mn.name;
          const ids = Object.keys(ST.docs).filter(i => meta.docs[i]).sort((a, b) => meta.docs[a] - meta.docs[b]);
          h = ids.length ? '<div class="ck-list">' + ids.map(i => '<button type="button" class="ck-row" data-doc="' + i + '"><span class="main">' + K.esc(ST.docs[i].t) + '<span class="sub">' + K.esc(by[i] || '') + ' · ' + K.esc(KIND[ST.docs[i].k]) + '</span></span></button>').join('') + '</div>' : '<p class="bd-none">No papers yet.</p>';
          h += '<p class="bd-count">' + ids.length + ' of ' + Object.keys(ST.docs).length + '</p>';
        } else if (tab === 'line') {
          const ids = ST.calls.filter(c => meta.calls[c.id]).sort((a, b) => meta.calls[a.id] - meta.calls[b.id]);
          h = ids.length ? ids.map(c => '<div class="bd-call who-' + c.who + '"><b>' + K.esc(ST.who[c.who]) + '</b>' + c.l.map(x => '<p>' + K.esc(x) + '</p>').join('') + '</div>').join('') : '<p class="bd-none">Nothing on the line yet.</p>';
        } else if (tab === 'places') {
          h = DECK_ORDER.map(d => { const as = W.areas.filter(a => a.deck === d), got = as.filter(a => R.s.areas[a.id]); return '<div class="bd-q"><div class="bd-qh"><b>' + K.esc(W.decks[d].name) + '</b><span>' + got.length + ' / ' + as.length + '</span></div><p class="bd-places">' + as.map(a => R.s.areas[a.id] ? K.esc(a.name) : '<span class="bd-none">?</span>').join(' · ') + '</p></div>'; }).join('');
        } else {
          const inv = R.s.inv, ids = Object.keys(inv).filter(k => ST.items[k]);
          h = ids.length ? '<div class="ck-list">' + ids.map(k => '<div class="ck-row"><span class="main">' + K.esc(ST.items[k].name) + (inv[k] > 1 ? ' × ' + inv[k] : '') + '<span class="sub">' + K.esc(ST.items[k].text) + '</span></span></div>').join('') + '</div>' : '<p class="bd-none">Nothing.</p>';
        }
        list.innerHTML = h;
      }
      fill();
      list.addEventListener('click', e => { const b = e.target.closest('[data-doc]'); if (b) readDoc(b.dataset.doc); });
      F.sheet({ title: 'Journal', node: body, full: true });
    }

    // ---- the chart: what you have heard, drawn by your own ears
    // the chart on paper: grid, the heard outline, things heard, names; small: for the side column
    function paintChart(g, w, h, d, s, off, small) {
      const D2 = W.decks[d];
      g.fillStyle = '#e9dfc4'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(120,90,50,.13)'; g.lineWidth = 1;
      for (let x = 0; x <= D2.w; x += 5) { g.beginPath(); g.moveTo(off.x + x * s, off.y); g.lineTo(off.x + x * s, off.y + D2.h * s); g.stroke(); }
      for (let y = 0; y <= D2.h; y += 5) { g.beginPath(); g.moveTo(off.x, off.y + y * s); g.lineTo(off.x + D2.w * s, off.y + y * s); g.stroke(); }
      // walls you heard: the same outline the sonar draws, in ink
      g.strokeStyle = '#3b2a17'; g.lineWidth = Math.max(1, s * 0.16); g.lineCap = 'round';
      heardPath(g, d, x => off.x + x * s, y => off.y + y * s); g.stroke();
      // things heard
      W.marks.forEach(m => {
        if (m.deck !== d || !R.s.seen[m.id]) return;
        const X = off.x + (m.x + 0.5) * s, Y = off.y + (m.y + 0.5) * s, r = Math.max(3, s * 0.42);
        g.fillStyle = g.strokeStyle = '#7a2e12'; g.lineWidth = 1.4;
        if (m.t === 'air' || m.t === 'bell') { g.beginPath(); g.arc(X, Y, r * 1.2, 0, 7); g.stroke(); g.beginPath(); g.moveTo(X - r * 0.7, Y); g.quadraticCurveTo(X - r * 0.35, Y - r * 0.5, X, Y); g.quadraticCurveTo(X + r * 0.35, Y + r * 0.5, X + r * 0.7, Y); g.stroke(); }
        else if (m.t === 'link') { const up = LEVEL[m.to] < LEVEL[m.deck]; g.beginPath(); g.moveTo(X - r, Y + (up ? r * 0.5 : -r * 0.5)); g.lineTo(X, Y + (up ? -r * 0.5 : r * 0.5)); g.lineTo(X + r, Y + (up ? r * 0.5 : -r * 0.5)); g.stroke(); }
        else if (m.t === 'item' && !R.s.taken[m.id]) { g.beginPath(); g.moveTo(X, Y - r); g.lineTo(X + r, Y); g.lineTo(X, Y + r); g.lineTo(X - r, Y); g.closePath(); g.stroke(); }
        else if (m.t === 'doc' && !D.state.meta.docs[m.id]) { g.strokeRect(X - r * 0.7, Y - r * 0.9, r * 1.4, r * 1.8); }
        else if (m.t === 'shipbell') { g.beginPath(); g.arc(X, Y, r, Math.PI, 0); g.lineTo(X + r, Y + r * 0.6); g.lineTo(X - r, Y + r * 0.6); g.closePath(); g.stroke(); }
      });
      // names of the places you have been
      if (small) { if (d === R.s.deck) { const X = off.x + R.s.x * s, Y = off.y + R.s.y * s; g.fillStyle = '#b3261e'; g.beginPath(); g.arc(X, Y, 4, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); } return; }
      g.font = '600 ' + Math.max(11, Math.min(14, s * 0.9)) + 'px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      W.areas.forEach(a => { if (a.deck !== d || !R.s.areas[a.id]) return; const r = a.r[0], tw = g.measureText(a.name).width, X = K.clamp(off.x + (r[0] + r[2] / 2) * s, tw / 2 + 6, w - tw / 2 - 6), Y = K.clamp(off.y + (r[1] + r[3] / 2) * s, 12, h - 12); g.fillStyle = 'rgba(233,223,196,.75)'; g.fillRect(X - tw / 2 - 3, Y - 8, tw + 6, 16); g.fillStyle = '#5a3d1e'; g.fillText(a.name, X, Y); });
      if (d === R.s.deck) { const X = off.x + R.s.x * s, Y = off.y + R.s.y * s; g.fillStyle = '#b3261e'; g.beginPath(); g.arc(X, Y, Math.max(4, s * 0.5), 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); }
        }
    function chart() {
      if (!R) return;
      const decks = DECK_ORDER.filter(d => d === R.s.deck || R.known[d].some(Boolean));
      let d = R.s.deck, zoom = 1, pan = null, fit = 1;
      const body = K.el('div', { class: 'bd-chart' }), cv = K.el('canvas', { class: 'ck-hold', role: 'img', 'aria-label': 'Your chart' });
      const seg = K.seg({ options: decks.map(x => [x, W.decks[x].name.replace(' Deck', '').replace('The ', '')]), value: d, onChange: v => { d = v; pan = null; zoom = 1; draw2(); } });
      seg.classList.add('tabs');
      const wrap = K.el('div', { class: 'bd-chartwrap' }, cv);
      body.append(seg, wrap);
      const sh = F.sheet({ title: 'Chart', node: body, full: true });
      const CC = F.canvas(cv);
      let off = { x: 0, y: 0 };
      function draw2() {
        const w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h) return;
        CC.size(w, h); const g = CC.clear(), D2 = W.decks[d], kn = R.known[d];
        let s = Math.min(w / (D2.w + 2), h / (D2.h + 2)) * fit * zoom;
        if (!pan) {
          // fit what has been heard (and where you are), not the whole deck
          let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
          for (let k = 0; k < kn.length; k++) if (kn[k]) { const x = k % D2.w, y = (k / D2.w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          if (d === R.s.deck) { x0 = Math.min(x0, R.s.x - 3); x1 = Math.max(x1, R.s.x + 3); y0 = Math.min(y0, R.s.y - 3); y1 = Math.max(y1, R.s.y + 3); }
          if (x1 < 0) { x0 = 0; y0 = 0; x1 = D2.w; y1 = D2.h; }
          const bw = Math.max(18, x1 - x0 + 4), bh = Math.max(18, y1 - y0 + 4);
          fit = Math.max(1, Math.min(w / bw, h / bh) / Math.min(w / (D2.w + 2), h / (D2.h + 2)));
          s = Math.min(w / (D2.w + 2), h / (D2.h + 2)) * fit * zoom;
          off.x = w / 2 - (x0 + x1 + 1) / 2 * s; off.y = h / 2 - (y0 + y1 + 1) / 2 * s; pan = 1;
        }
        paintChart(g, w, h, d, s, off, false);
      }
      const zb = K.el('div', { class: 'bd-zoom' }, [K.el('button', { type: 'button', class: 'ck-b sq', 'aria-label': 'Zoom in', html: K.icon('zoomin'), onclick: () => { zoom = Math.min(4, zoom * 1.5); pan = null; draw2(); } }), K.el('button', { type: 'button', class: 'ck-b sq', 'aria-label': 'Zoom out', html: K.icon('zoomout'), onclick: () => { zoom = Math.max(1 / fit, zoom / 1.5); pan = null; draw2(); } })]);
      wrap.append(zb);
      let st = null;
      const offD = K.drag(cv, { down(p) { st = { x: off.x, y: off.y }; return true; }, move(p) { if (st) { off.x = st.x + p.dx; off.y = st.y + p.dy; pan = 1; draw2(); } }, up() { st = null; } });
      F.later(draw2, 30);
      const ro = new ResizeObserver(() => draw2()); ro.observe(wrap);
      const was = sh.close; sh.close = h => { ro.disconnect(); offD(); was(h); };
    }

    // ---- settings
    function settings() {
      const body = K.el('div', { class: 'bd-set' });
      const row = (label, node) => { const r = K.el('div', { class: 'bd-srow' }, [K.el('span', { class: 'bd-sk' }, label), node]); body.append(r); };
      const head = t => body.append(K.el('div', { class: 'ck-k bd-shead' }, t));
      const reRun = () => { if (R) { R.opt.air = P.air; R.opt.hear = P.hear; R.opt.save = P.save; } };
      head('Sound and sight');
      body.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => { F.setSound(v); if (A) { if (v) A.up(); else A.hush(); } } }));
      body.append(K.toggle({ label: 'Ambience', value: !!P.amb, onChange: v => { P.set('amb', v ? 1 : 0); if (A) A.ambience(); } }));
      body.append(K.toggle({ label: 'Captions for sounds', value: !!P.caps, onChange: v => P.set('caps', v ? 1 : 0) }));
      row('Brightness', K.stepper({ value: P.bright, min: 1, max: 5, step: 1, show: v => ['Dim', 'Low', 'Normal', 'Bright', 'Daylight'][v - 1], onChange: v => P.set('bright', v) }));
      body.append(K.toggle({ label: 'Show your chart under the sonar', value: !!P.memory, onChange: v => P.set('memory', v ? 1 : 0) }));
      head('How hard');
      row('Air', K.seg({ options: [['plenty', 'Plenty'], ['normal', 'Normal'], ['tight', 'Tight']], value: P.air, onChange: v => { P.set('air', v); reRun(); } }));
      row('Its hearing', K.seg({ options: [['dull', 'Dull'], ['keen', 'Keen'], ['sharp', 'Sharp']], value: P.hear, onChange: v => { P.set('hear', v); reRun(); } }));
      row('Come back at', K.seg({ options: [['air', 'Any air'], ['bell', 'The bell only']], value: P.save, onChange: v => { P.set('save', v); reRun(); } }));
      head('Hands and eyes');
      body.append(K.toggle({ label: 'Left hand', value: !!P.left, onChange: v => { P.set('left', v ? 1 : 0); applyPrefs(); } }));
      body.append(K.toggle({ label: 'Larger text', value: !!P.big, onChange: v => { P.set('big', v ? 1 : 0); applyPrefs(); } }));
      const again = K.el('button', { type: 'button', class: 'ck-b no full', html: K.icon('restart') + '<span>Start over</span>' });
      again.onclick = () => F.confirm({ title: 'Start over?', text: 'A fresh dive from the bell: the chart, the kit and every door start new. Papers and endings stay in the journal.', ok: 'Start over', no: true }).then(y => { if (y) { F.unsheet(); newDive(); } });
      body.append(again);
      F.sheet({ title: 'Settings', node: body });
    }

    // ---- size
    const top = () => 0;
    function layout() {
      const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
      C.size(w, h); F.root.classList.toggle('bd-short', h < 380);
      Z = K.clamp(Math.min(w, h * 0.85) / 23, 13, 30);
      if (R) { draw(); mini(); placeBelow(); }
    }

    // ---- the frame
    function frame(dt) {
      if (!R) return;
      if (paused) return;
      idle += dt;
      if (idle > 150 && !joy && !charging) { paused = true; F.q('.bd-pause').hidden = false; save(true); draw(); if (A) A.hush(); LP.stop(); return; }
      if (charging) { charge += dt; pingB.style.setProperty('--c', Math.min(1, charge / 1.1)); }
      let mx = 0, my = 0;
      if (joy) { const dx = joy.x - joy.x0, dy = joy.y - joy.y0, l = Math.hypot(dx, dy), m = Math.min(1, Math.max(0, l - 6) / 64); if (l > 1) { mx = dx / l * m; my = dy / l * m; } }
      if (held.u) my -= 1; if (held.d) my += 1; if (held.l) mx -= 1; if (held.r) mx += 1;
      if (held.slow && (mx || my)) { const l = Math.hypot(mx, my); mx = mx / l * 0.5; my = my / l * 0.5; }
      R.step(dt, { mx, my });
      drain();
      // the camera glides after you
      const k = Math.min(1, dt * 5); cam.x += (R.s.x - cam.x) * k; cam.y += (R.s.y - cam.y) * k;
      if (A) A.tick(dt, R);
      if (lineOn && (lineT -= dt) <= 0) lineNext();
      if ((saveT += dt) > 6) { saveT = 0; save(); }
      if ((miniT += dt) > 0.25) { miniT = 0; mini(); }
      fx.noise = Math.max(0, fx.noise - dt * 0.6);
      fx.bubs = fx.bubs.filter(b => (b.t += dt) < 2.2);
      fx.blips = fx.blips.filter(b => (b.t += dt) < 4);
      if (fx.dark) fx.dark = Math.min(1, fx.dark + dt * 1.2);
      if (fx.sink) fx.sink = Math.min(1, fx.sink + dt * 1.6);
      hud(); draw();
    }

    // ---- the HUD in the bar and on the board
    let hudKey = '';
    function hud() {
      if (!R) return;
      const n = R.near(), s = R.s;
      prompt = n && n.x != null ? n : n && n.m ? Object.assign({}, n, { x: n.m.x, y: n.m.y }) : null;
      const use = F.q('.bd-use');
      const verb = !n ? 'Use' : { take: 'Take', read: 'Read', link: 'Go', door: n.label.startsWith('Open') ? 'Open' : 'Close', unlock: 'Unlock', pump: 'Pump', cut: 'Cut', push: 'Push', bell: 'Bell', ring: 'Ring', safe: 'Listen', valve: 'Turn', cablehead: 'Cut', shelf: 'Strike' }[n.kind] || 'Use';
      const key = (n ? n.kind + n.label + n.ok : '') + '|' + (R.act ? 1 : 0) + '|' + (s.inv.shot || 0) + R.holding;
      if (key !== hudKey) {
        hudKey = key;
        use.disabled = !n; use.querySelector('span').textContent = R.act ? 'Stop' : verb; use.classList.toggle('hot', !!(n && n.ok));
        promptEl.textContent = R.act ? '…' : n ? n.label : ''; promptEl.classList.toggle('off', !!(n && !n.ok)); promptEl.hidden = !n && !R.act;
        const sup = F.q('[data-act="toss"] sup'); sup.hidden = !s.inv.shot; sup.textContent = s.inv.shot || '';
        F.q('[data-act="toss"]').disabled = !s.inv.shot;
        F.q('.bd-breath').setAttribute('aria-pressed', R.holding ? 'true' : 'false');
      }
    }

    // ---- drawing: only what sound shows
    const COL = { iron: [176, 255, 222], stone: [150, 228, 204], wood: [242, 200, 128], soft: [178, 176, 255], hollow: [255, 226, 150], lodger: [255, 120, 104], calf: [220, 150, 255], hag: [200, 220, 255] };
    const KCOL = { answer: [255, 168, 84], bell: [255, 206, 120], flare: [255, 238, 205], fork: [255, 236, 170] };
    const KB = { click: 0.85, ping: 1, answer: 0.85, bell: 0.85, fork: 0.9, flare: 1.15, shot: 0.85 };
    const rgba = (c, a) => 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a.toFixed(3) + ')';
    // ---- outlines: marching squares over the tiles, for the eyes only (walking, hearing and the solver stay on the tiles).
    // A square joins four cell centers; its line runs between edge midpoints, so steps become slopes and plating stays straight.
    // Rock and sand shiver a little, the same way every time (by position).
    const CONT = {}, JIT = { stone: 0.17, soft: 0.09 };
    const hh = (x, y, k) => { let n = Math.imul(Math.round(x * 2) + 7919 * k, 73856093) ^ Math.imul(Math.round(y * 2) + 104729, 19349663); n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16; return (n & 0xffff) / 32767.5 - 1; };
    function contour(d) {
      const key = R.rev || 0;
      if (CONT[d] && CONT[d].key === key && CONT[d].R === R) return CONT[d];
      const D = W.decks[d], w = D.w, h = D.h, SW = w + 1, segs = new Array(SW * (h + 1)), list = [];
      const sol = (x, y) => Game.solid(R.tile(d, x, y)) ? 1 : 0;
      const matAt = (x, y) => { const c = R.tile(d, x, y); return Game.MAT[c] || (c === 'X' ? (d === 'sea' ? 'stone' : 'iron') : null); };
      const pt = (x, y, amp, out) => { out.push(amp ? x + hh(x, y, 1) * amp : x, amp ? y + hh(x, y, 2) * amp : y); };
      // edges of the square at (i, j): T R B L, and its middle
      const E = [[1, 0.5], [1.5, 1], [1, 1.5], [0.5, 1], [1, 1]];
      const CASES = [[], [3, 2], [2, 1], [3, 1], [0, 1], [0, 1, 3, 2], [0, 2], [0, 3], [0, 3], [0, 2], [3, 0, 2, 1], [0, 1], [3, 1], [1, 2], [3, 2], []];
      const kind = new Uint8Array(SW * (h + 1)), n4 = [[0, -1], [1, 0], [0, 1], [-1, 0]], ones = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4];
      for (let j = -1; j < h; j++) for (let i = -1; i < w; i++) kind[(i + 1) + (j + 1) * SW] = sol(i, j) * 8 + sol(i + 1, j) * 4 + sol(i + 1, j + 1) * 2 + sol(i, j + 1);
      for (let j = -1; j < h; j++) for (let i = -1; i < w; i++) {
        const c = kind[(i + 1) + (j + 1) * SW], tl = c & 8, tr = c & 4, br = c & 2, bl = c & 1;
        if (!c || c === 15) continue;
        let m = null; [[i, j, tl], [i + 1, j, tr], [i + 1, j + 1, br], [i, j + 1, bl]].forEach(q => { if (q[2] && !m) m = matAt(q[0], q[1]); });
        const amp = JIT[m] || 0, ls = CASES[c], out = [];
        // what was built has square corners, except where one step follows another: that is a slope
        const step = amp || ls.length !== 2 || ones[c] === 2 || ls.some(e => { const x = i + 1 + n4[e][0], y = j + 1 + n4[e][1]; return x >= 0 && y >= 0 && x < SW && y <= h && ones[kind[x + y * SW]] === 4 - ones[c]; });
        const way = step ? ls : [ls[0], 4, 4, ls[1]];
        for (let k = 0; k < way.length; k++) pt(i + E[way[k]][0], j + E[way[k]][1], amp, out);
        const idx = (i + 1) + (j + 1) * SW; segs[idx] = out; list.push(idx);
      }
      const at = (x, y) => { const i = Math.floor(x - 0.5), j = Math.floor(y - 0.5); if (i < -1 || j < -1 || i >= w || j >= h) return -1; const idx = (i + 1) + (j + 1) * SW; return segs[idx] ? idx : -1; };
      return (CONT[d] = { key, R, segs, list, SW, at });
    }
    // the outline of what has been heard, as one path (the chart, the memory under the sonar, the small chart)
    function heardPath(g, d, X, Y) {
      const CT = contour(d), kn = R.known[d], D = W.decks[d], w = D.w, h = D.h;
      const k = (x, y) => x >= 0 && y >= 0 && x < w && y < h && kn[y * w + x];
      g.beginPath();
      for (const idx of CT.list) {
        const i = idx % CT.SW - 1, j = Math.floor(idx / CT.SW) - 1;
        if (!(k(i, j) || k(i + 1, j) || k(i, j + 1) || k(i + 1, j + 1))) continue;
        const sg = CT.segs[idx]; for (let q = 0; q < sg.length; q += 4) { g.moveTo(X(sg[q]), Y(sg[q + 1])); g.lineTo(X(sg[q + 2]), Y(sg[q + 3])); }
      }
    }
    let memo = null;
    function memory(d) {
      // the chart, very faint, under the sonar: a cached picture per deck, remade when it grows
      const rev = R.chartRev + ':' + d + ':' + (R.rev || 0);
      if (memo && memo.rev === rev) return memo;
      if (memo && memo.d === d && memo.t > performance.now() - 900) return memo;
      const D2 = W.decks[d], S = 6, cv = memo && memo.d === d ? memo.cv : document.createElement('canvas');
      cv.width = D2.w * S; cv.height = D2.h * S;
      const g = cv.getContext('2d');
      g.clearRect(0, 0, cv.width, cv.height); g.strokeStyle = 'rgba(120,230,200,1)'; g.lineWidth = 1.2; g.lineCap = 'round';
      heardPath(g, d, x => x * S, y => y * S); g.stroke();
      memo = { rev, d, cv, S, t: performance.now() };
      return memo;
    }
    function draw() {
      if (!R || !C.w) return;
      const g = C.clear(), w = C.w, h = C.h, s = R.s, now = s.time, br = [0.55, 0.75, 1, 1.25, 1.55][P.bright - 1] || 1, life = 4 + P.bright * 1.4;
      const X = x => (x - cam.x) * Z + w / 2, Y = y => (y - cam.y) * Z + h / 2;
      g.fillStyle = '#010706'; g.fillRect(0, 0, w, h);
      // faint grain of the water near you
      const grd = g.createRadialGradient(X(s.x), Y(s.y), 0, X(s.x), Y(s.y), Z * 6);
      grd.addColorStop(0, 'rgba(30,70,64,.22)'); grd.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = grd; g.fillRect(0, 0, w, h);
      if (P.memory) { const M = memory(s.deck); g.globalAlpha = 0.11 + P.bright * 0.035; g.imageSmoothingEnabled = true; g.drawImage(M.cv, X(0), Y(0), W.decks[s.deck].w * Z, W.decks[s.deck].h * Z); g.globalAlpha = 1; }
      // the flare: warm light where it burns
      if (R.flareAt && R.flareAt.d === s.deck) { const a = 1 - (now - R.flareAt.t) / 8, fl = 0.85 + Math.sin(now * 23) * 0.08 + Math.sin(now * 7) * 0.07; const rg = g.createRadialGradient(X(R.flareAt.x), Y(R.flareAt.y), 0, X(R.flareAt.x), Y(R.flareAt.y), Z * 8); rg.addColorStop(0, 'rgba(255,214,160,' + (0.34 * a * fl).toFixed(3) + ')'); rg.addColorStop(1, 'rgba(255,160,80,0)'); g.fillStyle = rg; g.fillRect(0, 0, w, h); }
      // echoes
      g.lineCap = 'round';
      const buckets = {};
      const add = (key, col, a, fn) => { const b = buckets[key] || (buckets[key] = { col, a, p: [] }); b.p.push(fn); };
      for (const p of R.pulses) {
        if (p.d !== s.deck) continue;
        const kc = KCOL[p.k], kb = (KB[p.k] || 1) * br, pl = p.k === 'flare' ? 10 : life;
        const CT = contour(p.d), lit = new Map();
        for (const hp of p.hits) {
          const at = p.t0 + hp.t / p.sp + (hp.late || 0), age = now - at;
          if (age < 0 || age > pl) continue;
          let a = (age < 0.1 ? 1 : 0.32 + 0.68 * Math.exp(-(age - 0.1) * 2.6)) * (1 - age / pl) * kb * (1 - 0.5 * hp.t / p.rg) * (hp.e ? 0.6 : 1) * ((hp.m && { soft: 0.42, wood: 0.82, stone: 0.9, iron: 1, hollow: 1.1 }[hp.m]) || 1);
          if (hp.e === 'lodger') { if (hp.i % 6) continue; a *= 0.7; }
          a = Math.min(1, a);
          if (a < 0.02) continue;
          const col = hp.e ? COL[hp.e] : kc && p.k !== 'fork' ? kc : COL[hp.m] || COL.iron;
          // a wall lights the outline that runs through it; things that move stay points
          const sq = hp.e ? -1 : CT.at(hp.x, hp.y);
          if (sq >= 0) { const o = lit.get(sq); if (!o || o.a < a) lit.set(sq, { a, col, m: hp.m || 'iron', door: hp.door, x: hp.x, y: hp.y }); continue; }
          const q = Math.min(7, Math.floor(a * 8)), x1 = X(hp.x), y1 = Y(hp.y);
          add((hp.e || hp.m) + (kc ? p.k : '') + q, col, (q + 1) / 8, b => { b.moveTo(x1 + 0.01, y1); b.lineTo(x1, y1); });
        }
        lit.forEach((o, sq) => {
          const q = Math.min(7, Math.floor(o.a * 8)), sg = CT.segs[sq];
          add(o.m + (kc ? p.k : '') + q, o.col, (q + 1) / 8, b => { for (let k = 0; k < sg.length; k += 4) { b.moveTo(X(sg[k]), Y(sg[k + 1])); b.lineTo(X(sg[k + 2]), Y(sg[k + 3])); } });
          if (o.door) { const x1 = X(o.x), y1 = Y(o.y); add('door' + q, o.col, (q + 1) / 8, b => { b.moveTo(x1 - 2, y1 - 2); b.lineTo(x1 + 2, y1 + 2); b.moveTo(x1 + 2, y1 - 2); b.lineTo(x1 - 2, y1 + 2); }); }
        });
        // the wave front, where it hasn't met anything yet
        const age = now - p.t0, r = age * p.sp;
        if (r < p.rg && p.k !== 'flare') {
          const fa = (0.32 * (1 - r / p.rg) * br).toFixed(3), col = kc || [150, 255, 225];
          g.fillStyle = rgba(col, +fa);
          const hit = new Float32Array(p.n).fill(1e9); p.hits.forEach(hp => { hit[hp.i] = hp.t; });
          const step = p.n > 200 ? 2 : 1, dash = p.k === 'answer' || p.k === 'bell';
          for (let i = 0; i < p.n; i += step) { if (hit[i] < r || (dash && (i >> 2) % 2)) continue; const a2 = (p.a0 || 0) + Math.PI * 2 * i / p.n; g.fillRect(X(p.x + Math.cos(a2) * r) - 0.7, Y(p.y + Math.sin(a2) * r) - 0.7, 1.4, 1.4); }
        }
      }
      Object.keys(buckets).forEach(k => {
        const b = buckets[k]; g.beginPath(); b.p.forEach(f => f(g));
        g.strokeStyle = rgba(b.col, b.a * 0.22); g.lineWidth = 4.2; g.stroke();
        g.strokeStyle = rgba(b.col, b.a); g.lineWidth = k.indexOf('soft') === 0 ? 1.6 : 1.5;
        if (k.indexOf('wood') === 0) g.setLineDash([4, 3]); else if (k.indexOf('soft') === 0) g.setLineDash([1.5, 3.5]);
        g.stroke(); g.setLineDash([]);
      });
      // things echoes found: drawn small, in their own shapes
      for (const p of R.pulses) {
        if (p.d !== s.deck) continue;
        for (const mh of p.marks) { const age = now - (p.t0 + mh.t / p.sp); if (age < 0 || age > life + 2) continue; glyph(g, mh.m, X(mh.m.x + 0.5), Y(mh.m.y + 0.5), Math.min(1, (age < 0.12 ? 1 : 0.4 + 0.6 * Math.exp(-age * 1.4)) * (1 - age / (life + 2)) * br)); }
      }
      // within arm's reach you can feel what is there
      const Dk = W.decks[s.deck];
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const ms = Dk.marks.get((Math.floor(s.y) + j) * Dk.w + Math.floor(s.x) + i); if (ms) ms.forEach(m => { const d = Math.hypot(m.x + 0.5 - s.x, m.y + 0.5 - s.y); if (d < 2.2) glyph(g, m, X(m.x + 0.5), Y(m.y + 0.5), 0.55 * (1 - d / 2.2) + 0.2); }); }
      // the horn: where it is, for a moment
      fx.blips.forEach(b => { const a = Math.max(0, 1 - b.t / 4); g.strokeStyle = rgba(b.kind === 'calf' ? COL.calf : [255, 150, 90], a * 0.8); g.lineWidth = 1.5; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(X(b.x), Y(b.y), Z * (0.6 + k * 0.5 + b.t * 0.3), 0, 7); g.stroke(); } });
      // the thrown shot, in the air
      if (R.thrown && R.thrown.d === s.deck) { const t = R.thrown, k = K.clamp((now - t.t) / (t.land - t.t), 0, 1); g.fillStyle = 'rgba(255,230,180,.9)'; g.beginPath(); g.arc(X(t.x0 + (t.x - t.x0) * k), Y(t.y0 + (t.y - t.y0) * k) - Math.sin(k * Math.PI) * Z * 0.8, 2.5, 0, 7); g.fill(); }
      // bubbles, rising past you
      fx.bubs.forEach(b => { const a = 1 - b.t / 2.2; g.strokeStyle = 'rgba(210,245,255,' + (a * 0.7).toFixed(3) + ')'; g.lineWidth = 1; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(X(b.x) + Math.sin(b.t * 5 + k * 2 + b.k * 6) * 4 + (k - 1) * 3, Y(b.y) - b.t * Z * 1.6 - k * 5, 1.5 + k * 0.8, 0, 7); g.stroke(); } });
      // you: the helmet, its window toward where you swim
      const px = X(s.x), py = Y(s.y), hr = Math.max(5, Z * 0.32), ha = Math.atan2(s.hy || 0, s.hx || -1);
      g.fillStyle = 'rgba(255,236,200,.12)'; g.beginPath(); g.arc(px, py, hr * 2.2, 0, 7); g.fill();
      g.strokeStyle = '#ffe9c4'; g.lineWidth = 1.8; if (R.holding) g.setLineDash([3, 3]);
      g.beginPath(); g.arc(px, py, hr, 0, 7); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#ffe9c4'; g.beginPath(); g.arc(px + Math.cos(ha) * hr * 0.45, py + Math.sin(ha) * hr * 0.45, hr * 0.34, 0, 7); g.fill();
      if (joy) { g.strokeStyle = 'rgba(255,236,200,.18)'; g.lineWidth = 1.5; g.beginPath(); g.arc(joy.x0, joy.y0, 70, 0, 7); g.stroke(); g.beginPath(); g.arc(joy.x0 + K.clamp(joy.x - joy.x0, -70, 70), joy.y0 + K.clamp(joy.y - joy.y0, -70, 70), 9, 0, 7); g.stroke(); }
      // what is in reach: a ring
      if (prompt && Math.hypot(prompt.x + 0.5 - s.x, prompt.y + 0.5 - s.y) < 2) { const a = 0.55 + 0.25 * Math.sin(performance.now() / 260); g.strokeStyle = prompt.ok ? 'rgba(255,214,150,' + a.toFixed(2) + ')' : 'rgba(200,200,200,.35)'; g.lineWidth = 1.4; g.setLineDash([4, 4]); g.beginPath(); g.arc(X(prompt.x + 0.5), Y(prompt.y + 0.5), Z * 0.7, 0, 7); g.stroke(); g.setLineDash([]); }
      // a timed job: a ring that fills
      if (R.act) { g.strokeStyle = 'rgba(255,214,150,.9)'; g.lineWidth = 3; g.beginPath(); g.arc(px, py, hr * 2.4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * R.act.t / R.act.dur); g.stroke(); }
      // it is near: the dark closes in, in time with your heart
      const L = R.lod, near = L.near;
      if (near < 11 && !R.dead) {
        const k2 = 1 - near / 11, beat = 0.5 + 0.5 * Math.max(0, Math.sin(performance.now() / (160 + near * 30)));
        const vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * (0.25 + 0.25 * (1 - k2)), w / 2, h / 2, Math.max(w, h) * 0.75);
        vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(60,4,6,' + (k2 * (0.55 + 0.3 * beat)).toFixed(3) + ')');
        g.fillStyle = vg; g.fillRect(0, 0, w, h);
      }
      gauges(g, w, h);
      if (fx.sink) { g.fillStyle = 'rgba(0,0,0,' + (Math.sin(fx.sink * Math.PI) * 0.8).toFixed(3) + ')'; g.fillRect(0, 0, w, h); }
      if (fx.dark) { g.fillStyle = 'rgba(0,0,0,' + fx.dark.toFixed(3) + ')'; g.fillRect(0, 0, w, h); }
      C.el.setAttribute('aria-label', 'Sonar. ' + (area ? area.name + '. ' : '') + 'Air ' + Math.ceil(s.air) + ' seconds.');
    }
    // small shapes for what the echoes found
    function glyph(g, m, x, y, a) {
      if (a <= 0.02) return;
      const r = Math.max(4, Z * 0.32);
      g.lineWidth = 1.5; g.strokeStyle = g.fillStyle = 'rgba(255,224,170,' + Math.min(1, a).toFixed(3) + ')';
      switch (m.t) {
        case 'item': if (R.s.taken[m.id]) return; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); g.stroke(); g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); break;
        case 'doc': g.strokeRect(x - r * 0.65, y - r * 0.85, r * 1.3, r * 1.7); g.beginPath(); for (let k = 0; k < 3; k++) { g.moveTo(x - r * 0.4, y - r * 0.4 + k * r * 0.4); g.lineTo(x + r * 0.4, y - r * 0.4 + k * r * 0.4); } g.stroke(); if (!D.state.meta.docs[m.id]) { g.beginPath(); g.arc(x + r * 0.9, y - r * 0.9, 2, 0, 7); g.fill(); } break;
        case 'air': if (m.need && !R.has(m.need)) return; // fall through
        case 'bell': g.beginPath(); g.arc(x, y, r * 1.25, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x - r * 0.8, y); g.quadraticCurveTo(x - r * 0.4, y - r * 0.55, x, y); g.quadraticCurveTo(x + r * 0.4, y + r * 0.55, x + r * 0.8, y); g.stroke(); if (m.t === 'bell') { g.beginPath(); g.arc(x, y, r * 1.8, 0, 7); g.stroke(); } break;
        case 'link': { if (m.need && !R.has(m.need)) { g.setLineDash([2, 3]); } const up = LEVEL[m.to] < LEVEL[m.deck]; for (let k = 0; k < 2; k++) { const o = (k - 0.5) * r * 0.8 * (up ? -1 : 1); g.beginPath(); g.moveTo(x - r, y + o + (up ? r * 0.45 : -r * 0.45)); g.lineTo(x, y + o + (up ? -r * 0.45 : r * 0.45)); g.lineTo(x + r, y + o + (up ? r * 0.45 : -r * 0.45)); g.stroke(); } g.setLineDash([]); break; }
        case 'shipbell': g.beginPath(); g.moveTo(x - r, y + r * 0.7); g.quadraticCurveTo(x - r * 0.8, y - r, x, y - r); g.quadraticCurveTo(x + r * 0.8, y - r, x + r, y + r * 0.7); g.closePath(); g.stroke(); g.beginPath(); g.arc(x, y + r, 2, 0, 7); g.fill(); break;
        case 'lock': if (R.has('open:' + m.id)) return; g.strokeRect(x - r * 0.55, y - r * 0.1, r * 1.1, r * 0.9); g.beginPath(); g.arc(x, y - r * 0.1, r * 0.38, Math.PI, 0); g.stroke(); break;
        case 'press': if (R.has('open:' + m.id)) return; g.beginPath(); g.arc(x, y, r * 0.8, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x - r * 0.8, y); g.lineTo(x + r * 0.8, y); g.moveTo(x, y - r * 0.8); g.lineTo(x, y + r * 0.8); g.stroke(); break;
        case 'cut': if (R.has('cut:' + m.id)) return; g.beginPath(); for (let k = -1; k <= 1; k++) { g.moveTo(x - r, y + k * r * 0.5); g.lineTo(x + r, y + k * r * 0.5); g.moveTo(x + k * r * 0.5, y - r); g.lineTo(x + k * r * 0.5, y + r); } g.stroke(); break;
        case 'hollow': if (!R.has('heard:' + m.id) || R.has('open:' + m.id)) return; g.beginPath(); g.arc(x + Z * 0.5, y, r * 1.1, 0, 7); g.stroke(); break;
        case 'safe': case 'valve': case 'cablehead': case 'shelf': g.beginPath(); g.arc(x, y, r * 0.9, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + r * 0.6, y - r * 0.5); g.stroke(); break;
      }
    }
    // brass gauges along the top: depth, air, your own noise
    function gauges(g, w) {
      const s = R.s, hH = P.big ? 50 : 44, big = P.big ? 1.15 : 1;
      const lg = g.createLinearGradient(0, 0, 0, hH); lg.addColorStop(0, '#2a2114'); lg.addColorStop(1, '#16110a');
      g.fillStyle = lg; g.fillRect(0, 0, w, hH);
      g.fillStyle = '#8a6a3c'; g.fillRect(0, hH - 1.5, w, 1.5);
      const dial = (cx, label, v, txt, warn) => {
        const r = 15 * big, cy = hH / 2;
        const bg = g.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, r + 3); bg.addColorStop(0, '#e9d6a3'); bg.addColorStop(1, '#8c6a36');
        g.fillStyle = bg; g.beginPath(); g.arc(cx, cy, r + 2.5, 0, 7); g.fill();
        g.fillStyle = '#efe5cc'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
        g.strokeStyle = '#3a2c18'; g.lineWidth = 1; for (let k = 0; k <= 8; k++) { const a = Math.PI * 0.75 + Math.PI * 1.5 * k / 8; g.beginPath(); g.moveTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78); g.lineTo(cx + Math.cos(a) * r * 0.95, cy + Math.sin(a) * r * 0.95); g.stroke(); }
        if (warn) { g.strokeStyle = '#b3261e'; g.lineWidth = 2.5; g.beginPath(); g.arc(cx, cy, r * 0.86, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * 0.22); g.stroke(); }
        const a = Math.PI * 0.75 + Math.PI * 1.5 * K.clamp(v, 0, 1);
        g.strokeStyle = '#1b130a'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82); g.stroke();
        g.fillStyle = '#1b130a'; g.beginPath(); g.arc(cx, cy, 2, 0, 7); g.fill();
        g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#c9a66b'; g.font = '700 ' + Math.round(12 * big) + 'px ' + (K.colors().font || 'sans-serif'); g.fillText(label, cx + r + 7, cy - 7 * big);
        g.fillStyle = '#f3e6c4'; g.font = '700 ' + Math.round(13 * big) + 'px ' + (K.colors().mono || 'monospace'); g.fillText(txt, cx + r + 7, cy + 6 * big);
      };
      const depth = W.depth(s.deck, s.x, s.y), am = R.airMax(), col = Math.max(84, Math.min(116, w / 3.6));
      dial(20 * big, 'DEPTH', depth / 80, Math.round(depth) + ' m', false);
      dial(20 * big + col, 'AIR', s.air / am, K.clock(Math.ceil(s.air) * 1000), s.air < am * 0.22);
      // noise: a row of lamps; held breath: a thin band under them
      const nx = 20 * big + col * 2 - 8, nw = Math.max(44, w - nx - 12);
      g.fillStyle = '#c9a66b'; g.font = '700 ' + Math.round(12 * big) + 'px ' + (K.colors().font || 'sans-serif'); g.textAlign = 'left'; g.fillText(R.holding ? 'BREATH HELD' : R.inAir ? 'IN AIR' : 'NOISE', nx, hH / 2 - 8 * big);
      const lamps = 8, lw = Math.min(14, (nw - 4) / lamps - 3);
      for (let k = 0; k < lamps; k++) { const on = fx.noise * lamps > k; g.fillStyle = on ? (k > 5 ? '#ff6a4d' : k > 2 ? '#ffc35c' : '#9be8b0') : '#3a2f1c'; g.fillRect(nx + k * (lw + 3), hH / 2 + 1, lw, 7 * big); }
      if (R.holding) { g.fillStyle = '#9fd8ff'; g.fillRect(nx, hH / 2 + 10 * big, (lamps * (lw + 3) - 3) * (1 - R.held / R.holdMax()), 2.5); }
      if (R.tide() && (s.deck === 'sea' || s.deck === 'wx')) { g.fillStyle = '#9fd8ff'; g.font = '700 ' + Math.round(12 * big) + 'px ' + (K.colors().font || 'sans-serif'); g.textAlign = 'right'; g.fillText('TIDE', w - 8, hH / 2 - 8 * big); }
      if (s.engine > 0 && s.deck === 'lo') { g.fillStyle = '#ffc35c'; g.font = '700 ' + Math.round(12 * big) + 'px ' + (K.colors().font || 'sans-serif'); g.textAlign = 'right'; g.fillText('ENGINE ' + Math.ceil(s.engine), w - 8, hH / 2 - 8 * big); }
    }

    F.peek = () => ({ R, s: R && R.s, W, ST, ready: !!R, line: lineOn && lineOn.id, Z, cam, near: R && R.near(), toScreen: (x, y) => { const r = C.el.getBoundingClientRect(); return [r.left + (x - cam.x) * Z + C.w / 2, r.top + (y - cam.y) * Z + C.h / 2]; } });
  }

  // =========================================================================
  // Sound: every voice made here with WebAudio, placed left or right, with the room's reverb
  // =========================================================================
  function Sound(F, P) {
    let ctx = null, out = null, dry = null, wet = null, verb = null, noiseB = null, amb = null, room = 0.4, creakT = 6, dragT = 0, beatT = 0, ok = false;
    const S = {};
    S.up = () => {
      if (!F.soundOn) return null;
      ctx = ctx || K.audio(); if (!ctx) return null;
      if (!out) {
        try {
          out = ctx.createGain(); out.gain.value = 0.85;
          const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4; out.connect(comp); comp.connect(ctx.destination);
          dry = ctx.createGain(); dry.connect(out);
          verb = ctx.createConvolver(); verb.buffer = impulse(3.4); wet = ctx.createGain(); wet.gain.value = 0.3; verb.connect(wet); wet.connect(out);
          noiseB = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
          ok = true;
        } catch (e) { ok = false; }
      }
      S.ambience();
      return ok ? ctx : null;
    };
    function impulse(sec) { const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.6) * (i < 300 ? i / 300 : 1); } return b; }
    // one voice. o: { w: wave | 'noise', f, f2, q, ft (filter type), at (s from now), a, d, g, pan, rev }
    function voice(o) {
      if (!ok || !F.soundOn) return;
      try {
        const t = ctx.currentTime + 0.005 + (o.at || 0), end = t + (o.a || 0.005) + o.d;
        let src;
        if (o.w === 'noise') { src = ctx.createBufferSource(); src.buffer = noiseB; src.loop = true; src.playbackRate.value = o.rate || 1; }
        else { src = ctx.createOscillator(); src.type = o.w || 'sine'; src.frequency.setValueAtTime(o.f, t); if (o.f2) src.frequency.exponentialRampToValueAtTime(o.f2, end); }
        let node = src;
        if (o.ft || o.w === 'noise') { const fl = ctx.createBiquadFilter(); fl.type = o.ft || 'bandpass'; fl.frequency.setValueAtTime(o.ff || o.f || 800, t); if (o.ff2) fl.frequency.exponentialRampToValueAtTime(o.ff2, end); fl.Q.value = o.q || 1; node.connect(fl); node = fl; }
        const gn = ctx.createGain(); gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.g), t + (o.a || 0.005)); gn.gain.exponentialRampToValueAtTime(0.0001, end);
        node.connect(gn); node = gn;
        if (ctx.createStereoPanner) { const pn = ctx.createStereoPanner(); pn.pan.value = K.clamp(o.pan || 0, -1, 1); node.connect(pn); node = pn; }
        node.connect(dry);
        if (o.rev !== 0) { const sg = ctx.createGain(); sg.gain.value = o.rev == null ? 0.5 : o.rev; node.connect(sg); sg.connect(verb); }
        src.start(t, o.w === 'noise' ? Math.random() : undefined); src.stop(end + 0.05);
      } catch (e) {}
    }
    // where a sound sits: left or right, near or far, through decks
    function place(o, R) {
      if (!R || o.x == null) return { pan: 0, k: 1, far: false };
      const s = R.s, other = o.d && o.d !== s.deck, dx = o.x - s.x, dy = o.y - s.y, dist = Math.hypot(dx, dy);
      return { pan: K.clamp(dx / 9, -0.95, 0.95), k: (other ? 0.3 : 1) / (1 + dist * 0.09), far: other || dist > 14, dist };
    }
    S.play = (n, o, R) => {
      if (!S.up()) return;
      const p = place(o, R), pan = p.pan, k = p.k;
      switch (n) {
        case 'click': voice({ w: 'noise', ff: 4200, q: 3, d: 0.02, g: 0.16, rev: 0.25 }); voice({ f: 2900, d: 0.03, g: 0.05, rev: 0.3 }); break;
        case 'ping': { const pw = o.power || 0.5; voice({ f: 1480, f2: 1420, a: 0.004, d: 0.32 + pw * 0.4, g: 0.12 + pw * 0.1, rev: 0.7 }); voice({ f: 2960, d: 0.12, g: 0.02 }); break; }
        case 'answer': voice({ f: 1410, f2: 1385, a: 0.18, d: 1.4, g: 0.1 * k + 0.02, pan, rev: 0.9 }); voice({ f: 705, a: 0.3, d: 1.6, g: 0.03 * k, pan, rev: 1 }); break;
        case 'bell': { const base = 330, kk = p.far ? 0.35 : 1; [[1, 4.5, 0.12], [2, 3.2, 0.06], [2.76, 2.6, 0.05], [3.0, 3, 0.03], [4.07, 1.8, 0.03], [5.43, 1.2, 0.02], [0.5, 5, 0.05]].forEach(([m, d, g]) => voice({ f: base * m, d, g: g * k * kk + 0.004, pan, rev: 0.9, ft: p.far ? 'lowpass' : null, ff: 900 })); break; }
        case 'bubbles': for (let i = 0; i < 4; i++) voice({ at: i * 0.07 + Math.random() * 0.05, f: 300 + Math.random() * 300, f2: 700 + Math.random() * 500, d: 0.06, g: 0.035, rev: 0.3 }); break;
        case 'gasp': voice({ w: 'noise', ff: 700, ff2: 1800, q: 1.2, a: 0.05, d: 0.5, g: 0.12 }); for (let i = 0; i < 8; i++) voice({ at: 0.3 + i * 0.05, f: 250 + Math.random() * 400, f2: 900, d: 0.06, g: 0.05 }); break;
        case 'swim': voice({ w: 'noise', ff: 500, ff2: 300, q: 0.8, a: 0.08, d: 0.3, g: 0.03, rev: 0.2 }); break;
        case 'bump': voice(o.mat === 'iron' ? { f: 180, f2: 120, d: 0.5, g: 0.14, rev: 0.8, w: 'triangle' } : { w: 'noise', ff: 300, q: 2, d: 0.12, g: 0.15 }); break;
        case 'door': case 'shut': voice({ w: 'noise', ff: 260, ff2: 180, q: 6, a: 0.1, d: 0.6, g: 0.08 * k + 0.005, pan, rev: 0.6 }); voice({ at: 0.55, f: 90, f2: 60, d: 0.3, g: (n === 'shut' ? 0.2 : 0.1) * k, pan, w: 'triangle' }); break;
        case 'hatch': voice({ f: 70, f2: 50, d: 0.6, g: 0.1 * k + 0.01, pan, ft: 'lowpass', ff: 300, rev: 0.8 }); break;
        case 'bang': for (let i = 0; i < 3; i++) voice({ at: i * 0.35, f: 110, f2: 70, d: 0.4, g: 0.2 * k + 0.02, pan, w: 'triangle', rev: 0.9 }); break;
        case 'climb': for (let i = 0; i < 3; i++) voice({ at: i * 0.18, f: 420, f2: 380, d: 0.05, g: 0.04, w: 'triangle' }); break;
        case 'take': voice({ f: 880, d: 0.08, g: 0.04, w: 'triangle' }); voice({ at: 0.07, f: 1320, d: 0.12, g: 0.03, w: 'triangle' }); break;
        case 'flare': voice({ w: 'noise', ff: 2500, q: 0.6, a: 0.02, d: 0.25, g: 0.14 }); voice({ w: 'noise', ff: 1500, q: 0.4, at: 0.2, a: 0.3, d: 7.5, g: 0.035, rev: 0.3 }); break;
        case 'throw': voice({ w: 'noise', ff: 900, ff2: 2000, q: 1, d: 0.2, g: 0.05 }); break;
        case 'rattle': for (let i = 0; i < 9; i++) voice({ at: i * 0.05 + Math.random() * 0.03, w: 'noise', ff: 2600 + Math.random() * 1500, q: 4, d: 0.03, g: 0.12 * k + 0.01, pan, rev: 0.6 }); break;
        case 'fork': voice({ f: 440, a: 0.01, d: 4, g: 0.1, rev: 0.7 }); voice({ f: 880, d: 1.2, g: 0.015 }); break;
        case 'evensong': [0, 1.6, 1.8, 3.4].forEach(t => { voice({ at: t, f: 440, a: 0.01, d: 3.5, g: 0.09, rev: 0.9 }); voice({ at: t, f: 880, d: 1, g: 0.012 }); }); break;
        case 'going': voice({ f: 55, f2: 30, a: 2, d: 9, g: 0.12, ft: 'lowpass', ff: 200, rev: 1 }); voice({ w: 'noise', ff: 200, ff2: 60, q: 2, a: 2, d: 8, g: 0.05, rev: 1 }); break;
        case 'cut': case 'cablehead': for (let i = 0; i < 4; i++) voice({ at: i * 0.22, w: 'noise', ff: 1800, ff2: 900, q: 5, d: 0.16, g: 0.09, rev: 0.6 }); break;
        case 'snap': voice({ w: 'noise', ff: 3000, q: 2, d: 0.08, g: 0.18 }); voice({ f: 200, f2: 90, d: 0.4, g: 0.12, w: 'triangle', rev: 0.8 }); break;
        case 'pump': voice({ w: 'noise', ff: 400, ff2: 900, q: 3, a: 0.2, d: 0.6, g: 0.05 }); break;
        case 'safe': for (let i = 0; i < 4; i++) voice({ at: i * 0.21, f: 2400, d: 0.015, g: 0.05 }); voice({ at: 0.6, f: 1600, d: 0.02, g: 0.06 }); break;
        case 'unlock': voice({ f: 1200, d: 0.03, g: 0.05 }); voice({ at: 0.25, f: 700, d: 0.05, g: 0.06, w: 'triangle' }); break;
        case 'whoosh': voice({ w: 'noise', ff: 300, ff2: 1600, q: 0.8, a: 0.2, d: 1.6, g: 0.15, rev: 0.8 }); for (let i = 0; i < 14; i++) voice({ at: 0.2 + i * 0.06, f: 200 + Math.random() * 300, f2: 900, d: 0.08, g: 0.04 }); break;
        case 'clang': voice({ f: 140, d: 1.6, g: 0.2, w: 'triangle', rev: 1 }); voice({ f: 377, d: 1.1, g: 0.06, rev: 1 }); break;
        case 'collapse': for (let i = 0; i < 6; i++) voice({ at: i * 0.12, f: 90 + Math.random() * 60, f2: 45, d: 0.7, g: 0.18, w: 'triangle', rev: 1 }); voice({ w: 'noise', ff: 400, q: 0.7, d: 1.4, g: 0.12, rev: 1 }); break;
        case 'engine': voice({ f: 38, d: 6, a: 0.8, g: 0.14, w: 'sawtooth', ft: 'lowpass', ff: 160 }); break;
        case 'hags': for (let i = 0; i < 12; i++) voice({ at: i * 0.04, w: 'noise', ff: 1400 + Math.random() * 1200, q: 6, d: 0.05, g: 0.06 * k + 0.01, pan }); break;
        case 'nip': voice({ w: 'noise', ff: 3500, q: 4, d: 0.05, g: 0.08 }); break;
        case 'stir': voice({ f: 62, f2: 44, a: 0.4, d: 1.8, g: 0.12 * k + 0.02, pan, ft: 'lowpass', ff: 220, rev: 1 }); break;
        case 'chitter': for (let i = 0; i < 6; i++) voice({ at: i * 0.07, f: 3000 + Math.random() * 900, d: 0.02, g: 0.025 * k + 0.004, pan }); break;
        case 'phone': voice({ f: 1100, d: 0.05, g: 0.025, rev: 0 }); voice({ at: 0.09, f: 1100, d: 0.05, g: 0.025, rev: 0 }); break;
        case 'sink': voice({ w: 'noise', ff: 600, ff2: 200, q: 0.7, a: 0.2, d: 0.8, g: 0.06 }); break;
        case 'land': voice({ f: 80, f2: 50, d: 0.3, g: 0.08, ft: 'lowpass', ff: 300 }); break;
        case 'taken': voice({ f: 50, f2: 30, a: 0.05, d: 2, g: 0.3, ft: 'lowpass', ff: 200, rev: 1 }); voice({ w: 'noise', ff: 300, ff2: 80, q: 1, a: 0.05, d: 1.4, g: 0.2, rev: 1 }); break;
        case 'surface': voice({ w: 'noise', ff: 500, ff2: 3000, q: 0.5, a: 0.8, d: 2.5, g: 0.06 }); break;
        case 'horn': voice({ w: 'noise', ff: 200, q: 3, a: 0.3, d: 1.6, g: 0.03 }); break;
        case 'valve': voice({ w: 'noise', ff: 600, q: 4, d: 0.3, g: 0.05 }); break;
      }
    };
    // echoes of a ping: each direction answers in its own time, and its material says what it is
    S.echoes = (p, R) => {
      if (!S.up()) return;
      const secs = 20, best = [];
      let sum = 0, n = 0;
      p.hits.forEach(h => { if (h.e === 'lodger') return; sum += h.t; n++; const sct = Math.floor(h.i / p.n * secs); if (!best[sct] || h.t < best[sct].t) best[sct] = h; });
      room = n ? K.clamp(sum / n / 18, 0, 1) : 1;
      if (wet) wet.gain.setTargetAtTime(0.18 + room * 0.45, ctx.currentTime, 0.3);
      const s = R.s;
      best.forEach(h => {
        if (!h) return;
        const at = h.t / p.sp + (h.late || 0), g = 0.05 * (1 - h.t / p.rg) * ({ soft: 0.25, wood: 0.7, stone: 0.8, iron: 1, hollow: 1 }[h.m] || 0.5), pan = K.clamp((h.x - s.x) / 8, -0.95, 0.95);
        if (g < 0.003) return;
        if (h.m === 'iron') { voice({ at, f: 1450, d: 0.28, g, pan, rev: 0.7 }); voice({ at, f: 3915, d: 0.5, g: g * 0.2, pan }); }
        else if (h.m === 'wood') voice({ at, w: 'noise', ff: 900, q: 3, d: 0.07, g: g * 1.4, pan, rev: 0.3 });
        else if (h.m === 'stone') voice({ at, f: 1300, d: 0.12, g, pan, rev: 0.5 });
        else if (h.m === 'hollow') { voice({ at, f: 880, d: 1, g: g * 1.2, pan, rev: 0.8 }); voice({ at: at + 0.2, f: 440, d: 1.3, g: g * 0.6, pan }); }
        else voice({ at, w: 'noise', ff: 500, q: 1, d: 0.06, g: g * 0.8, pan, ft: 'lowpass' });
      });
    };
    // the wreck itself: creaks, its drag when it is near, your heart
    S.tick = (dt, R) => {
      if (!ok || !F.soundOn || !R) return;
      const s = R.s, L = R.lod;
      if ((creakT -= dt) <= 0) { creakT = 8 + Math.random() * 14; const pan = Math.random() * 1.6 - 0.8; voice({ w: 'noise', ff: 190, ff2: 95, q: 9, a: 0.3, d: 1.4 + Math.random(), g: 0.07, pan, rev: 0.9 }); voice({ f: 44, f2: 38, a: 0.4, d: 1.6, g: 0.05, pan, rev: 0.9 }); if (S.cap && Math.random() < 0.5) S.cap('the hull creaks', s.x + pan * 8, s.y); }
      if (L.deck === s.deck && !L.hidden && L.mode !== 'off' && !L.gone) {
        const d = Math.hypot(L.x - s.x, L.y - s.y);
        if (d < 20 && L.sp > 0.2 && (dragT -= dt) <= 0) { dragT = 1.8 + Math.random(); const pan = K.clamp((L.x - s.x) / 9, -0.95, 0.95); voice({ w: 'noise', ff: 240, ff2: 120, q: 2, a: 0.3, d: 1.1, g: 0.09 / (1 + d * 0.15), pan, rev: 0.8 }); if (S.cap && d < 14) S.cap('something drags', L.x, L.y); }
        if (d < 11 && (beatT -= dt) <= 0) { beatT = 0.38 + d * 0.06; voice({ f: 62, f2: 44, d: 0.11, g: 0.16 * (1 - d / 11) + 0.02, rev: 0 }); voice({ at: 0.17, f: 58, f2: 42, d: 0.1, g: 0.1 * (1 - d / 11) + 0.01, rev: 0 }); }
      }
    };
    S.ambience = () => {
      if (!ok) return;
      const want = F.soundOn && P.amb;
      if (want && !amb) {
        try {
          const g = ctx.createGain(); g.gain.value = 0; g.connect(out);
          const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220; lp.connect(g);
          const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(); o1.frequency.value = 49; o2.frequency.value = 49.7; o1.connect(lp); o2.connect(lp);
          const ns = ctx.createBufferSource(); ns.buffer = noiseB; ns.loop = true; const nl = ctx.createBiquadFilter(); nl.type = 'lowpass'; nl.frequency.value = 180; const ng = ctx.createGain(); ng.gain.value = 0.5; ns.connect(nl); nl.connect(ng); ng.connect(lp);
          const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 0.012; lfo.connect(lg); lg.connect(g.gain);
          [o1, o2, ns, lfo].forEach(x => x.start());
          g.gain.setTargetAtTime(0.03, ctx.currentTime, 1.5);
          amb = { g, nodes: [o1, o2, ns, lfo] };
        } catch (e) {}
      } else if (!want && amb) { const a = amb; amb = null; try { a.g.gain.setTargetAtTime(0, ctx.currentTime, 0.3); setTimeout(() => a.nodes.forEach(x => { try { x.stop(); } catch (e) {} }), 1200); } catch (e) {} }
    };
    S.hush = () => { if (amb) { const a = amb; amb = null; try { a.g.gain.setTargetAtTime(0, ctx.currentTime, 0.2); setTimeout(() => a.nodes.forEach(x => { try { x.stop(); } catch (e) {} }), 900); } catch (e) {} } };
    S.end = () => { S.hush(); try { if (out) out.disconnect(); } catch (e) {} out = null; ok = false; };
    return S;
  }

  Cade.registerWidget({
    name: 'Bell Diver',
    description: 'Sound is sight: dive a black wreck by sonar while something listens — a long mystery with a chart you draw by ear, four endings',
    icon: '🤿',
    tags: 'game,adventure,horror,mystery,sonar,underwater,story,exploration,stealth,wreck,diving,echo,lore,endings',
    open
  });

})();
