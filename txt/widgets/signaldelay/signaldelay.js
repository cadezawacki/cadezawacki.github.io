/* Signal Delay: draw a way for a rover on a far moon. Every step you send lands a few turns later,
 * and every picture you get is that many turns old.
 * Rules, link, solver and the site maker need no page: node txt/widgets/signaldelay/signaldelay.test.js
 * Sites: signaldelay-sites.js (each one solved by the solver below).
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mod = (a, m) => ((a % m) + m) % m;

  // =========================================================================
  // The ground. A site is a grid, one character per cell:
  //   . ground   # rock   X crevasse   = ice (slides on)   G beacon   g beacon on ice (stop on it, don't slide over it)   @ rover   & second rover
  //   o r x  the same as . # X, but under haze: the map shows "?" until a picture shows the cell
  //   t old tracks (ground)   P a wreck (solid)   f ground where somebody stands in some pictures   s solar cell (endless)
  // =========================================================================
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], DIRS = 'NESW';
  const solid = c => c === '#' || c === 'P';
  const FOG = { o: '.', r: '#', x: 'X' };

  // raw: { id, name, map: 'row|row', D, dv: [[x0, y0, x1, y1, phase]], pk: turns the trailer keeps behind, dark, line }
  function parse(raw) {
    const rows = String(raw.map).split('|'), h = rows.length, w = rows[0].length;
    const g = [], fog = [], deco = [], starts = [], goals = [];
    let two = -1;
    rows.forEach((r, y) => { for (let x = 0; x < w; x++) {
      let c = r[x] || '.'; const i = y * w + x;
      deco[i] = c === 't' || c === 'f' || c === 'P' ? c : '';
      fog[i] = FOG[c] ? 1 : 0;
      if (c === '@') starts.unshift(i); if (c === '&') two = i;
      if (FOG[c]) c = FOG[c]; else if (c === '@' || c === '&' || c === 't' || c === 'f') c = '.';
      if (c === 'G' || c === 'g') goals.push(i);
      g.push(c);
    } });
    if (two >= 0) starts.push(two);
    const s = { id: raw.id, name: raw.name || '', w, h, g, fog, deco, starts, goals, D: raw.D || 3, pk: raw.pk | 0, dark: raw.dark | 0, line: raw.line || '', raw,
      devils: (raw.dv || []).map(v => devil(w, v)), bat: raw.bat || 999, cell: raw.cell || 8, par: raw.par || 0, sol: raw.sol || '' };
    s.timed = s.devils.length > 0;
    s.cycle = s.devils.reduce((a, v) => lcm(a, v.path.length), 1);
    return s;
  }
  const gcd = (a, b) => (b ? gcd(b, a % b) : a), lcm = (a, b) => (a / gcd(a, b)) * b;
  // a dust devil goes from one end of its line to the other and back
  function devil(w, v) {
    const [x0, y0, x1, y1] = v, n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), sx = Math.sign(x1 - x0), sy = Math.sign(y1 - y0), line = [];
    for (let k = 0; k <= n; k++) line.push((y0 + sy * k) * w + x0 + sx * k);
    const path = line.concat(line.slice(1, -1).reverse());
    return { path, ph: v[4] | 0 };
  }
  const devilAt = (v, t) => v.path[mod(t + v.ph, v.path.length)];
  const inside = (s, x, y) => x >= 0 && y >= 0 && x < s.w && y < s.h;
  const truth = s => i => s.g[i];

  // The world at one turn: rovers' cells and faces, the trail the trailer follows (the last cells of the first rover)
  function start(s) {
    const tr = []; for (let k = 0; k < s.pk + 2; k++) tr.push(s.starts[0]);
    return { t: 0, pos: s.starts.slice(), dir: s.starts.map(() => 0), lost: '', at: -1, won: false, tr, m0: -1, got: null, bat: 0, ev: null };
  }
  const copy = a => ({ t: a.t, pos: a.pos.slice(), dir: a.dir.slice(), lost: a.lost, at: a.at, won: a.won, tr: a.tr.slice(), m0: a.m0, got: a.got, bat: a.bat, ev: null });
  // where the trailer is at this turn (-1: not out yet). It drives the first rover's own cells, pk turns behind.
  const trailAt = (s, a, back) => { back = back || 0; const j = a.t - back - s.pk; return s.pk && a.m0 >= 0 && j >= a.m0 - 1 ? a.tr[a.tr.length - 1 - s.pk - back] : -1; };

  // One turn: the order that lands now is carried out, then the world moves. look(i): the ground as the one who asks believes it.
  function step(s, a, o, look, keep) {
    const n = copy(a); n.t = a.t + 1; if (keep) n.ev = [];
    if (a.lost || a.won) return n;
    look = look || truth(s);
    const ev = e => { if (n.ev) n.ev.push(e); };
    const d = DIRS.indexOf(o);
    if (d >= 0) {
      const order = n.pos.map((p, i) => i).sort((i, j) => (n.pos[j] % s.w * DX[d] + ((n.pos[j] / s.w) | 0) * DY[d]) - (n.pos[i] % s.w * DX[d] + ((n.pos[i] / s.w) | 0) * DY[d]));
      for (const i of order) {
        n.dir[i] = d;
        const free = c => { const x = c % s.w + DX[d], y = ((c / s.w) | 0) + DY[d], j = y * s.w + x; return inside(s, x, y) && !solid(look(j)) && n.pos.indexOf(j) < 0 ? j : -1; };
        let j = free(n.pos[i]);
        if (j < 0) { ev({ k: 'bump', i }); continue; }
        let slid = 0;
        for (;;) {
          n.pos[i] = j;
          if (look(j) === 'X') { n.lost = 'fell'; n.at = j; ev({ k: 'fell', i }); return n; }
          if (look(j) === 's' && !(n.got && n.got[j])) { n.got = Object.assign({}, n.got); n.got[j] = 1; n.bat += s.cell; ev({ k: 'cell', c: j }); }
          if (look(j) !== '=' && look(j) !== 'g') break;
          const q = free(j); if (q < 0) break;
          j = q; slid++;
        }
        ev({ k: 'move', i, slid });
      }
    }
    // the devils
    for (const v of s.devils) {
      const b = devilAt(v, n.t), p = devilAt(v, n.t - 1);
      for (let i = 0; i < n.pos.length; i++) if (n.pos[i] === b || (n.pos[i] === p && a.pos[i] === b)) { n.lost = 'devil'; n.at = n.pos[i]; ev({ k: 'devil', i }); return n; }
    }
    // the trailer
    if (s.pk) {
      n.tr.push(n.pos[0]); n.tr.shift();
      if (n.m0 < 0 && n.pos[0] !== a.pos[0]) n.m0 = n.t;
      const c = trailAt(s, n), back = trailAt(s, n, 1);
      if (c >= 0 && (c === n.pos[0] || (back === n.pos[0] && a.pos[0] === c))) { n.lost = 'trail'; n.at = n.pos[0]; ev({ k: 'trail' }); return n; }
    }
    if (s.goals.length && n.pos.every(p => s.g[p] === 'G' || s.g[p] === 'g')) { n.won = true; ev({ k: 'won' }); return n; }
    if (n.t >= s.bat + n.bat) { n.lost = 'battery'; n.at = n.pos[0]; ev({ k: 'battery' }); }
    return n;
  }

  // =========================================================================
  // The link. The clock moves one turn at a time; on each turn one order goes up (a wait when nothing is drawn).
  // The order sent at turn c is carried out at turn c + D; the picture of turn c arrives at turn c + D.
  // run: { s, D, t, sent: [order by turn], S: [world by turn], queue: [orders not sent yet] }
  // =========================================================================
  function link(s, D) { return { s, D: D || s.D, t: 0, sent: ['.'], S: [start(s)], queue: [] }; }
  function tick(run) {
    const t = ++run.t, o = run.queue.length ? run.queue.shift() : '.';
    run.sent[t] = o;
    run.S[t] = step(run.s, run.S[t - 1], t - run.D >= 1 ? run.sent[t - run.D] : '.', null, true);
    return run.S[t];
  }
  const seenT = run => Math.max(0, run.t - run.D);
  const seen = run => run.S[seenT(run)];
  // is there anything still to come? (orders on the way, pictures of what they did, an end not yet seen)
  function busy(run) {
    if (run.queue.length) return true;
    for (let c = Math.max(1, run.t - 2 * run.D + 1); c <= run.t; c++) if (run.sent[c] !== '.') return true;
    const a = run.S[run.t], b = seen(run);
    if ((a.lost || a.won) && !(b.lost || b.won)) return true;
    return !!(run.s.pk && a.m0 >= 0 && !a.lost && !a.won);          // the trailer doesn't stop while you do
  }
  // The reckoning: from the last picture, over the ground as it is known, through every order sent and drawn.
  // → { now, ghost, steps: [{ t, pos, kind: 'done' | 'fly' | 'queue', o, lost }] }
  function reckon(run, look) {
    const s = run.s, t0 = seenT(run);
    let a = run.S[t0];
    const steps = [];
    let now = a;
    for (let t = t0 + 1; t <= run.t + run.D + run.queue.length; t++) {
      const c = t - run.D, o = c < 1 ? '.' : c <= run.t ? run.sent[c] : run.queue[c - run.t - 1];
      a = step(s, a, o, look);
      steps.push({ t, pos: a.pos.slice(), dir: a.dir.slice(), kind: t <= run.t ? 'done' : c <= run.t ? 'fly' : 'queue', o, lost: a.lost, won: a.won, tr: trailAt(s, a) });
      if (t === run.t) now = a;
    }
    return { now, ghost: a, steps };
  }

  // =========================================================================
  // The solver: the fewest turns, every state of the rovers turn by turn. Orders land from turn D + 1 on.
  // → { sol: 'NNE.…' (the orders, from the first send), t: the turn of arrival } | null
  // =========================================================================
  function keyOf(s, a) {
    let k = a.pos.join(',');
    if (s.timed) k += '|' + mod(a.t, s.cycle);
    if (s.pk) k += '|' + (a.m0 < 0 ? '-' : Math.min(a.t - a.m0, s.pk + 2) + ':' + a.tr.join(','));
    return k;
  }
  function solve(s, o) {
    o = o || {};
    const max = o.max || 90, cap = o.cap || 400000, D = o.D || s.D, look = o.look || null;
    let a = start(s);
    const bat = s.bat; s.bat = 999;
    try {
      for (let k = 0; k < D; k++) { a = step(s, a, '.', look); if (a.lost) return null; }
      const seenK = new Set([keyOf(s, a)]);
      let layer = [{ a, up: null, o: '' }], count = 0;
      const wait = s.timed || s.pk;
      while (layer.length && layer[0].a.t < max) {
        const next = [];
        for (const n of layer) {
          for (const c of wait ? ['N', 'E', 'S', 'W', '.'] : ['N', 'E', 'S', 'W']) {
            const m = step(s, n.a, c, look);
            if (m.lost) continue;
            const x = { a: m, up: n, o: c };
            if (m.won) { let sol = ''; for (let y = x; y.up; y = y.up) sol = y.o + sol; return { sol, t: m.t }; }
            const k = keyOf(s, m);
            if (seenK.has(k)) continue;
            seenK.add(k); next.push(x);
            if (++count > cap) return null;
          }
        }
        layer = next;
      }
      return null;
    } finally { s.bat = bat; }
  }
  // Plays orders through the real link (sent one a turn), then lets it run out. → the run
  function play(s, orders, D) {
    const run = link(s, D);
    run.queue = orders.split('');
    let guard = 0;
    while (busy(run) && guard++ < 400) { tick(run); const b = seen(run); if (b.lost || b.won) break; }
    return run;
  }

  // What a picture shows: around the rover, and a cone ahead (shorter in the dark); rock hides what is behind it.
  function sight(s, pos, dir, dark) {
    const out = [], x0 = pos % s.w, y0 = (pos / s.w) | 0, R = dark ? 1 : 4;
    const blocked = (x, y) => {
      const n = Math.max(Math.abs(x - x0), Math.abs(y - y0)) * 2;
      for (let k = 1; k < n; k++) { const px = Math.round(x0 + (x - x0) * k / n), py = Math.round(y0 + (y - y0) * k / n), j = py * s.w + px; if (j !== pos && (px !== x || py !== y) && solid(s.g[j])) return true; }
      return false;
    };
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const x = x0 + dx, y = y0 + dy; if (!inside(s, x, y)) continue;
      const f = dx * DX[dir] + dy * DY[dir], l = Math.abs(dx * DX[(dir + 1) % 4] + dy * DY[(dir + 1) % 4]);
      const near = Math.abs(dx) <= 1 && Math.abs(dy) <= 1;
      if (near || (f >= 1 && f <= R && l <= Math.ceil(f * 0.7) && !blocked(x, y))) out.push(y * s.w + x);
    }
    return out;
  }

  // =========================================================================
  // The site maker, for the daily, the endless traverse and the sites file.
  // rc: { w, h, D, rock, crev, ice, fog, dv, pk, two, dark, len: [least, most turns] }
  // =========================================================================
  function make(rc, seed) {
    const r = K.rng(seed), w = rc.w, h = rc.h, g = [];
    for (let i = 0; i < w * h; i++) g.push('.');
    const at = (x, y) => y * w + x, put = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < h) g[at(x, y)] = c; };
    // ice in sheets (or a whole field of it), crevasses in cracks, rock scattered and in ridges
    if (rc.field) for (let y = 1; y < h - 2; y++) for (let x = 0; x < w; x++) g[at(x, y)] = '=';
    for (let k = 0; k < (rc.ice || 0); k++) { const x = r.int(w - 1), y = 1 + r.int(h - 3), a = 2 + r.int(3), b = 1 + r.int(3); for (let u = 0; u < a; u++) for (let v = 0; v < b; v++) put(x + u, y + v, '='); }
    for (let k = 0; k < (rc.crev || 0); k++) { const x = r.int(w), y = 1 + r.int(h - 2), d = r.int(2), n = 2 + r.int(3); for (let u = 0; u < n; u++) put(x + (d ? 0 : u), y + (d ? u : 0), 'X'); }
    for (let k = 0; k < (rc.ridge || 0); k++) { const y = 1 + r.int(h - 2), gap = r.int(w); for (let x = 0; x < w; x++) if (Math.abs(x - gap) > (rc.gap || 0)) put(x, y, r() < 0.8 ? '#' : 'X'); }
    for (let i = 0; i < w * h; i++) if ((g[i] === '.' || g[i] === '=') && r() < (rc.rock || 0)) g[i] = '#';
    if (rc.holes) for (let i = 0; i < w * h; i++) if (g[i] === '=' && r() < rc.holes) g[i] = 'X';
    // the rovers start low, the beacons stand high
    const sx = r.int(w), gx = r.int(w);
    put(sx, h - 1, '@'); if (rc.field) put(r.int(w), 2 + r.int(h - 5), 'g'); else put(gx, 0, 'G');
    if (rc.two) { let x2 = r.int(w); while (x2 === sx) x2 = r.int(w); put(x2, h - 1 - r.int(2), '&'); let g2 = r.int(w); while (g2 === gx) g2 = r.int(w); put(g2, r.int(2), 'G'); }
    // keep the starts clear around
    [[sx, h - 2], [sx - 1, h - 1], [sx + 1, h - 1]].forEach(([x, y]) => { if (x >= 0 && x < w && g[at(x, y)] !== '@' && g[at(x, y)] !== '&' && g[at(x, y)] !== 'G') g[at(x, y)] = '.'; });
    const dv = [];
    for (let k = 0; k < (rc.dv || 0); k++) {
      const y = 1 + r.int(h - 3), x0 = r.int(Math.max(1, w - 3)), n = 2 + r.int(Math.min(4, w - x0 - 1)), vert = r() < 0.3;
      const v = vert ? [x0 + 1, Math.max(0, y - 1), x0 + 1, Math.min(h - 2, y - 1 + n)] : [x0, y, Math.min(w - 1, x0 + n), y];
      v.push(r.int(8));
      dv.push(v);
      // a devil's own line is open ground
      const d0 = devil(w, v); d0.path.forEach(i => { if (g[i] !== '@' && g[i] !== '&' && g[i] !== 'G') g[i] = '.'; });
    }
    let raw = { map: rows(g, w), D: rc.D || 3, dv, pk: rc.pk || 0, dark: rc.dark || 0 };
    // haze over a few cells near the shortest way
    if (rc.fog) {
      const s0 = Object.assign(parse(raw), { pk: 0 }), sol = solve(s0, { max: 60, cap: 60000 });
      if (!sol) return null;
      const way = cellsOf(s0, sol.sol), pool = [];
      way.forEach(c => { const x = c % w, y = (c / w) | 0; if (y > h - 5) return; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = at(x + dx, y + dy); if (x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < h && pool.indexOf(j) < 0) pool.push(j); } });
      r.shuffle(pool);
      let n = 0;
      for (const j of pool) {
        if (n >= rc.fog) break;
        const c = g[j]; if (c !== '.' && c !== '#' && c !== 'X') continue;
        // under the haze: what was there, or a surprise
        const q = r();
        g[j] = c === '.' ? (q < (rc.trap || 0.35) ? 'x' : q < 0.55 ? 'r' : 'o') : c === '#' ? (q < 0.5 ? 'r' : 'o') : 'x';
        n++;
      }
      raw = Object.assign(raw, { map: rows(g, w) });
    }
    return raw;
  }
  const rows = (g, w) => { const out = []; for (let i = 0; i < g.length; i += w) out.push(g.slice(i, i + w).join('')); return out.join('|'); };
  // the cells a solution drives over
  function cellsOf(s, sol) {
    let a = start(s); const out = [a.pos[0]];
    for (let k = 0; k < s.D; k++) a = step(s, a, '.');
    for (const o of sol) { a = step(s, a, o); a.pos.forEach(p => { if (out.indexOf(p) < 0) out.push(p); }); }
    return out;
  }
  // How a site plays: the least turns, and whether the obvious way (straight on, as the map believes) fails
  function judge(raw, cap) {
    const s = parse(raw), best = solve(s, { max: 70, cap: cap || 150000 });
    if (!best) return null;
    const look = i => (s.fog[i] ? '.' : s.g[i]), blind = solve(Object.assign(parse(raw), { devils: [], timed: false, pk: 0 }), { look, max: 70, cap: 60000 });
    let naive = 'none';
    if (blind) { const run = play(s, blind.sol); naive = seen(run).won ? 'wins' : seen(run).lost || 'stuck'; }
    return { t: best.t, sol: best.sol, naive, waits: (best.sol.match(/\./g) || []).length, moves: best.sol.replace(/\./g, '').length };
  }
  // The best of a few tries at a recipe: a fair length, and the obvious way must not simply work when the recipe has a trick
  function pick(rc, seed, tries) {
    let best = null;
    for (let k = 0; k < (tries || 12); k++) {
      const raw = make(rc, seed + ':' + k); if (!raw) continue;
      const j = judge(raw, rc.cap); if (!j) continue;
      const len = rc.len || [8, 40];
      if (j.t < len[0] || j.t > len[1]) continue;
      let score = j.t;
      if (rc.trick && j.naive === 'wins') score -= 30;
      if (rc.dv && !j.waits) score -= 8;
      if (!best || score > best.score) best = { raw: Object.assign(raw, { par: j.t, sol: j.sol }), score };
    }
    return best ? best.raw : null;
  }

  // =========================================================================
  // What is kept, on all devices: { at: next site, st: { id: [turns, stars] }, d: { day: turns }, far: best distance on the traverse }
  // =========================================================================
  function clean(raw, ids) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const o = { at: 1, st: {}, d: {}, far: 0 };
    const n = Math.floor(raw.at) || 1;
    // the old version had 64 sites in eight parts; a place there becomes the same share of the new ones
    o.at = clamp(raw.v === 2 ? n : Math.ceil(n * 40 / 64), 1, ids ? ids.length : 999);
    Object.keys(raw.v === 2 ? raw.st || {} : {}).forEach(k => { const v = raw.st[k]; if ((!ids || ids.indexOf(k) >= 0) && Array.isArray(v) && v.length >= 2 && v[0] > 0) o.st[k] = [Math.max(1, v[0] | 0), clamp(v[1] | 0, 1, 3)]; });
    Object.keys(raw.d || {}).forEach(d => { const v = raw.d[d]; if (/^\d{4}-\d\d-\d\d$/.test(d) && v > 0) o.d[d] = Math.min(999, v | 0); });
    o.far = clamp(Math.floor(raw.far) || 0, 0, 99999);
    o.v = 2;
    return o;
  }
  function merge(a, b, ids) {
    const o = clean(a, ids), q = clean(b, ids);
    o.at = Math.max(o.at, q.at); o.far = Math.max(o.far, q.far);
    Object.keys(q.st).forEach(k => { const x = o.st[k], y = q.st[k]; o.st[k] = !x ? y : [Math.min(x[0], y[0]), Math.max(x[1], y[1])]; });
    Object.keys(q.d).forEach(d => { o.d[d] = Math.min(o.d[d] || 1e9, q.d[d]); });
    return o;
  }
  // stars for a site: the least turns (from the solver) earn three
  const stars = (s, t, slack) => (t <= s.par + (slack || 0) ? 3 : t <= s.par + (slack || 0) + 2 * s.D + 2 ? 2 : 1);

  const Rules = { DX, DY, DIRS, solid, parse, devil, devilAt, start, step, trailAt, link, tick, seen, seenT, busy, reckon, solve, play, sight, make, judge, pick, cellsOf, clean, merge, stars, rows, clamp, mod };
  if (NODE) { module.exports = Rules; return; }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // The page
  // =========================================================================
  const R = Rules;
  Cade.loadCSS('signaldelay.css');
  const ID = 'signaldelay', BASE = './txt/widgets/signaldelay/';
  let SITES = null;
  function open() {
    if (SITES) return openNow();
    K.load(BASE + 'signaldelay-sites.js').then(() => { SITES = window.__signaldelaySites; openNow(); }, () => K.toast('Signal Delay could not load', 'error'));
  }
  // the moon's own colors, the same in both themes
  const BG = '#0b100f', GROUND = '#1a201e', GROUND2 = '#1d2421', LINE = 'rgba(200,215,200,.07)', ROCK = '#686d64', ROCK2 = '#9a9e92', ICE = '#33494d', ICE2 = '#8fb3b8',
    HAZE = '#2a322f', INK = '#e6e4d6', DIM = '#86918a', CYAN = '#7fd6dc', AMBER = '#f2a93b', RED = '#ff6b5b', GREEN = '#a3dc8a';
  const DIFF = [{ name: 'Relaxed', ms: 720, bat: 10, slack: 2 }, { name: 'Normal', ms: 540, bat: 4, slack: 0 }, { name: 'Hard', ms: 420, bat: 0, slack: 0 }];
  const WHY = { fell: 'Into a crevasse', devil: 'Caught by a dust devil', trail: 'It caught up', battery: 'Battery flat' };
  const DAY = { w: 7, h: 9, D: 3, rock: 0.13, crev: 2, ice: 1, fog: 4, dv: 1, len: [14, 30], trick: 1 };

  // =========================================================================
  // The camera: the ground as a heightfield seen from the rover, small, dithered to five grays.
  // Color only where something should not be.
  // =========================================================================
  const CW = 208, CH = 80, FOV = 1.15;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
  const GRAYS = [[9, 10, 10], [46, 48, 47], [96, 97, 92], [152, 151, 142], [222, 219, 207]];
  const hash2 = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function vnoise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  // view: { s, pos, dir, t, ruts: { cell: dir }, things: [{ c, kind, face, amber }], dark, k }
  // Made a few columns at a time: job.run(ms) → true when done, then job.out
  function renderJob(view) {
    const s = view.s, lum = new Float32Array(CW * CH), col = new Int32Array(CW * CH).fill(-1), sky = new Uint8Array(CW * CH);
    const px0 = view.pos % s.w, py0 = (view.pos / s.w) | 0, d0 = view.dir;
    const ex = px0 + 0.5 - DX[d0] * 0.3, ey = py0 + 0.5 - DY[d0] * 0.3, ang = [-Math.PI / 2, 0, Math.PI / 2, Math.PI][d0];
    const fwx = Math.cos(ang), fwy = Math.sin(ang), rtx = -fwy, rty = fwx, focal = (CW / 2) / Math.tan(FOV / 2), fv = focal * 0.9;
    const eyeH = 0.4, horizon = CH * 0.36, night = view.dark ? 0.12 : 1, lamp = !!view.dark;
    const tileAt = (cx, cy) => s.g[cy * s.w + cx];
    const pebble = (wx, wy) => { const gx = Math.floor(wx * 3), gy = Math.floor(wy * 3), q = hash2(gx, gy); if (q < 0.86) return 0; const fx = wx * 3 - gx - 0.5, fy = wy * 3 - gy - 0.5, rr = (fx * fx + fy * fy) * 6; return Math.max(0, 1 - rr) * (q - 0.86) * 0.5; };
    const hAt = (wx, wy) => {
      const cx = Math.floor(wx), cy = Math.floor(wy);
      if (!inside(s, cx, cy)) { const out = Math.max(cx < 0 ? -cx : cx >= s.w ? cx - s.w + 1 : 0, cy < 0 ? -cy : cy >= s.h ? cy - s.h + 1 : 0); return vnoise(wx * 0.9, wy * 0.9) * 0.08 + Math.max(0, out - 2) * 0.1 * vnoise(wx * 0.3 + 5, wy * 0.3); }
      const c = tileAt(cx, cy), fx = wx - cx - 0.5, fy = wy - cy - 0.5, base = vnoise(wx * 1.3, wy * 1.3) * 0.06;
      if (c === '#') { const k = 0.6 + hash2(cx, cy) * 0.5, ox = (hash2(cy, cx) - 0.5) * 0.22, oy = (hash2(cx + 9, cy) - 0.5) * 0.22, r1 = ((fx - ox) * (fx - ox) + (fy - oy) * (fy - oy)) * 4.4, r2 = ((fx + ox) * (fx + ox) + (fy + oy * 0.5) * (fy + oy * 0.5)) * 7; return base + Math.max(Math.pow(Math.max(0, 1 - r1), 0.55) * 0.4 * k, Math.pow(Math.max(0, 1 - r2), 0.6) * 0.26 * k) + vnoise(wx * 3, wy * 3) * 0.04 * (r1 < 1 ? 1 : 0); }
      if (c === 'X') return Math.abs(fx) < 0.42 && Math.abs(fy) < 0.42 ? -3 : base;
      if (c === '=' || c === 'g') return base * 0.3 + 0.01;
      return base + pebble(wx, wy);
    };
    const SUN = [-0.62, -0.45, 0.5];
    const albedo = (wx, wy, h) => {
      const cx = Math.floor(wx), cy = Math.floor(wy);
      let a = 0.6;
      if (inside(s, cx, cy)) {
        const i = cy * s.w + cx, c = tileAt(cx, cy), fx = wx - cx - 0.5, fy = wy - cy - 0.5;
        a = c === '#' ? 0.62 : c === '=' || c === 'g' ? 0.86 : c === 'X' ? 0 : 0.6;
        if ((c === '=' || c === 'g') && Math.abs(Math.sin(wx * 9 + wy * 4 + Math.sin(wy * 3) * 2)) < 0.05) a = 0.5;
        const rut = (d, off) => { const across = d % 2 ? fy : fx; return Math.abs(Math.abs(across) - off) < 0.05; };
        if (view.ruts && view.ruts[i] != null && rut(view.ruts[i], 0.16)) a *= 0.6;
        if (s.deco[i] === 't' && rut(1, 0.3)) a *= 0.55;
      }
      if (h < 0.1 && hAt(wx - SUN[0] * 0.3, wy - SUN[1] * 0.3) > h + 0.12) a *= 0.5;
      return a;
    };
    const ybufZ = new Float32Array(CW * 48);
    const column = x => {
      const a = (x - CW / 2) / focal, dxr = fwx + rtx * a, dyr = fwy + rty * a;
      let ybuf = CH, z = 0.15, zi = 0;
      while (z < 16 && ybuf > 0) {
        const wx = ex + dxr * z, wy = ey + dyr * z, h = hAt(wx, wy);
        const sy = Math.floor(horizon + (eyeH - h) / z * fv);
        if (sy < ybuf) {
          const e = 0.05, gx = (hAt(wx + e, wy) - h) / e, gy = (hAt(wx, wy + e) - h) / e, nl = Math.hypot(gx, gy, 1);
          const l = Math.max(0, (-gx * SUN[0] - gy * SUN[1] + SUN[2]) / nl);
          let v = albedo(wx, wy, h) * (0.2 + 0.95 * l) * night;
          if (lamp) v += 0.8 * Math.max(0, 1 - z / 2.2) * Math.max(0, 1 - Math.abs(a) * 1.4) * Math.min(1, albedo(wx, wy, h) * 1.4);
          v = v * (1 - Math.min(0.5, z / 30)) + 0.16 * Math.min(0.5, z / 30) * night;
          if (h < -1) v = 0.02;
          for (let y = Math.max(0, sy); y < ybuf; y++) lum[y * CW + x] = v;
          ybuf = Math.max(0, sy);
        }
        while (zi < 48 && zi * 0.3 <= z) { ybufZ[x * 48 + zi] = ybuf; zi++; }
        z += 0.025 + z * 0.02;
      }
      while (zi < 48) { ybufZ[x * 48 + zi] = ybuf; zi++; }
      // far ridges, then the sky: a striped giant planet low in the northeast, stars
      const az = Math.atan2(dyr, dxr), rh = 0.006 + 0.07 * Math.pow(vnoise(az * 3 + 10, 1), 2) + 0.025 * vnoise(az * 11, 2) + 0.008 * vnoise(az * 40, 3), ridge = horizon - rh * fv;
      for (let y = 0; y < ybuf; y++) {
        if (y >= ridge) { const q = (y - ridge) / Math.max(1, horizon - ridge); lum[y * CW + x] = (0.3 + 0.14 * vnoise(az * 25, y * 0.3) - q * 0.08) * (view.dark ? 0.2 : 1); continue; }
        const el = (horizon - y) / fv;
        let v = view.dark ? 0.02 : 0.02 + 0.16 * Math.exp(-Math.max(0, el) * 9);
        const oa = -0.95, oe = 0.12, da = ((az - oa + 3 * Math.PI) % (2 * Math.PI)) - Math.PI, dd = Math.hypot(da, el - oe), R0 = 0.17;
        if (dd < R0) { const band = Math.sin((el - oe) * 70 + Math.sin(da * 12) * 0.6) * 0.5 + 0.5, lit = clamp(0.55 - (da + (el - oe) * 0.4) / R0 * 0.8, 0, 1); v = 0.06 + (0.2 + band * 0.25) * (0.2 + lit * 1.1); }
        else if (hash2(x * 7 + 3, y * 13 + 1) > (view.dark ? 0.985 : 0.997)) v = 0.8;
        lum[y * CW + x] = v; sky[y * CW + x] = 2;
      }
    };
    const finish = () => {
      const things = [];
      s.g.forEach((c, i) => { if (c === 'G' || c === 'g' || c === 's' || s.deco[i] === 'P') things.push({ c: i, kind: s.deco[i] === 'P' ? 'P' : c === 'g' ? 'G' : c }); });
      (view.things || []).forEach(t => things.push(t));
      things.forEach(t => { t.wx = t.c % s.w + 0.5; t.wy = ((t.c / s.w) | 0) + 0.5; const vx = t.wx - ex, vy = t.wy - ey; t.z = vx * fwx + vy * fwy; t.l = vx * rtx + vy * rty; });
      things.filter(t => t.z > 0.6 && t.z < 14).sort((a, b) => b.z - a.z).forEach(sprite);
      function sprite(t) {
        const sx = CW / 2 + (t.l / t.z) * focal, k = fv / t.z, base = horizon + (eyeH - hAt(t.wx, t.wy)) * k, zi = Math.min(47, Math.floor(t.z / 0.3));
        const step2 = 0.7 / Math.max(2, k);
        const dot = (u, v, val, c) => {
          const px = Math.round(sx + u * k), py = Math.round(base - v * k);
          if (px < 0 || px >= CW || py < 0 || py >= CH || py >= ybufZ[px * 48 + zi]) return;
          lum[py * CW + px] = val * (view.dark ? 0.3 : 1) + (lamp ? 0.5 * Math.max(0, 1 - t.z / 2.5) : 0); sky[py * CW + px] = 0; if (c != null) col[py * CW + px] = c;
        };
        const box = (u0, v0, u1, v1, val, c) => { for (let v = v0; v < v1; v += step2) for (let u = u0; u < u1; u += step2) dot(u, v, val, c); };
        const side = t.face != null ? Math.abs(Math.sin(([-Math.PI / 2, 0, Math.PI / 2, Math.PI][t.face]) - ang)) > 0.5 : true, L2 = side ? 0.34 : 0.22;
        switch (t.kind) {
          case 'rover':
            box(-L2, 0.1, L2, 0.24, 0.62); box(-L2 - 0.02, 0.22, L2 + 0.02, 0.26, 0.92);
            if (side) { [-0.26, 0, 0.26].forEach(w => box(w - 0.07, 0, w + 0.07, 0.12, 0.08)); } else { box(-0.24, 0, -0.14, 0.12, 0.08); box(0.14, 0, 0.24, 0.12, 0.08); }
            box(-0.025, 0.26, 0.025, 0.5, 0.5); box(-0.09, 0.47, 0.09, 0.57, 0.78); box(-0.05, 0.5, 0.01, 0.54, 0.1);
            if (t.amber) { box(0.04, 0.5, 0.08, 0.545, 1, 0xf2a93b); box(L2 - 0.06, 0.15, L2 - 0.02, 0.19, 1, 0xf2a93b); }
            break;
          case 'P':                                                                  // a wreck, half sunk, one lamp still amber
            box(-0.36, 0, 0.3, 0.16, 0.5); box(-0.3, 0.16, 0.12, 0.22, 0.78); box(0.18, 0, 0.24, 0.36, 0.45); box(0.1, 0.33, 0.3, 0.4, 0.7);
            box(-0.3, 0, -0.18, 0.08, 0.08); box(0.2, 0.36, 0.24, 0.39, 1, 0xf2a93b);
            break;
          case 'devil':
            for (let v = 0; v < 1.7; v += step2 * 0.6) { const wdt = 0.06 + v * 0.2, sw = Math.sin(v * 4 + t.ph * 1.7) * 0.1; for (let u = -wdt; u < wdt; u += step2 * 0.8) if (hash2(Math.round((u + sw) * 30 + t.ph * 7) + Math.round(v * 30) * 9, t.ph) > 0.42) dot(u + sw, v, 0.55 + 0.3 * Math.abs(u / wdt)); }
            break;
          case 'fig':                                                                // somebody, standing, facing the camera
            box(-0.06, 0, -0.02, 0.42, 0.2); box(0.02, 0, 0.06, 0.42, 0.2); box(-0.09, 0.4, 0.09, 0.78, 0.25); box(-0.13, 0.42, -0.09, 0.72, 0.22); box(0.09, 0.42, 0.13, 0.72, 0.22);
            box(-0.07, 0.8, 0.07, 0.96, 0.3); box(-0.045, 0.86, 0.045, 0.9, 1, 0xf2a93b);
            break;
          case 'G': box(-0.012, 0, 0.012, 0.75, 0.95); box(0.012, 0.58, 0.2, 0.74, 0.82); box(0.03, 0.62, 0.17, 0.7, 1, 0xa3dc8a); break;
          case 's': box(-0.22, 0, 0.22, 0.06, 0.35); box(-0.2, 0.06, 0.2, 0.1, 0.92); box(-0.02, 0.06, 0.02, 0.12, 0.5); break;
        }
      }
      return { lum, col, sky, k: view.k || 0 };
    };
    let x = 0;
    const clock = () => performance.now();
    const job = { out: null, run(ms) {
      if (job.out) return true;
      const t0 = clock();
      while (x < CW) { column(x++); if ((x & 7) === 0 && clock() - t0 > ms) return false; }
      job.out = finish(); return true;
    } };
    return job;
  }
  // the frame into pixels: grain, dither, five grays, the odd colored pixel
  function develop(img, f) {
    const d = img.data, R2 = K.rng('grain:' + f.k);
    for (let i = 0, n = CW * CH; i < n; i++) {
      const x = i % CW, y = (i / CW) | 0;
      let v = f.lum[i];
      if (!f.sky[i]) v = Math.pow(Math.max(0, v), 0.85) + (R2() - 0.5) * 0.06;
      const q = clamp(Math.floor(v * 4 + BAYER[(y & 3) * 4 + (x & 3)]), 0, 4);
      let c = GRAYS[q];
      if (f.col[i] >= 0) c = [(f.col[i] >> 16) & 255, (f.col[i] >> 8) & 255, f.col[i] & 255];
      d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255;
    }
    return img;
  }
  // static, for a lost signal
  function snow(img, seed) {
    const d = img.data, R2 = K.rng(seed);
    for (let i = 0, n = CW * CH; i < n; i++) { const y = (i / CW) | 0, band = ((y + seed * 7) % 23) < 2 ? 60 : 0, v = Math.min(255, (R2() * 170 + band) | 0); d[i * 4] = v; d[i * 4 + 1] = v; d[i * 4 + 2] = v * 0.96; d[i * 4 + 3] = 255; }
    return img;
  }

  // =========================================================================
  // The endless traverse: a long strip northward. A lane that always goes through is kept open.
  // =========================================================================
  function traverse(seed) {
    const r = K.rng('far:' + seed), w = 7, h = 160, g = [], dv = [];
    for (let i = 0; i < w * h; i++) g.push('.');
    const at = (x, y) => y * w + x;
    for (let y = 1; y < h - 2; y++) {
      const hard = Math.min(1, (h - y) / 90);
      for (let x = 0; x < w; x++) { const q = r(); if (q < 0.1 + 0.08 * hard) g[at(x, y)] = '#'; else if (q < 0.15 + 0.12 * hard) g[at(x, y)] = 'X'; }
      if (r() < 0.12) { const x0 = r.int(w - 2), n = 2 + r.int(3); for (let k = 0; k < n && x0 + k < w; k++) g[at(x0 + k, y)] = '='; }
    }
    // the lane: a walk from the bottom to the top that is kept clear
    let x = 3;
    for (let y = h - 1; y >= 0; y--) {
      g[at(x, y)] = '.';
      if (y % 3 === 0) { const nx = clamp(x + (r.int(3) - 1) * (1 + r.int(2)), 0, w - 1); for (let k = Math.min(x, nx); k <= Math.max(x, nx); k++) g[at(k, y)] = '.'; x = nx; }
    }
    // solar cells along it, devils across it, haze over some of it
    for (let y = h - 9; y > 2; y -= 7 + r.int(4)) { let cx = r.int(w); while (g[at(cx, y)] !== '.') cx = (cx + 1) % w; g[at(cx, y)] = 's'; }
    for (let y = h - 14; y > 4; y -= 9 + r.int(6)) { for (let k = 0; k < w; k++) if (g[at(k, y)] === '#' || g[at(k, y)] === 'X') g[at(k, y)] = '.'; const x0 = r.int(3); dv.push([x0, y, x0 + 3 + r.int(w - x0 - 3), y, r.int(8)]); }
    for (let i = 0; i < w * h; i++) if (i < w * (h - 4) && r() < 0.06 && (g[i] === '.' || g[i] === '#' || g[i] === 'X')) g[i] = g[i] === '.' ? 'o' : g[i] === '#' ? 'r' : 'x';
    g[at(3, h - 1)] = '@';
    return { id: 'far', name: 'Traverse', map: rows(g, w), D: 3, dv, bat: 30, cell: 10 };
  }

  // =========================================================================
  // The widget
  // =========================================================================
  function openNow() {
    const today = K.dayKey();
    const IDS = SITES.map(x => x.id);
    const P = K.prefs(ID, { diff: 1, game: null });
    let G = null;                                       // the drive at hand
    const F = K.panel({
      id: ID, title: '🤖 Signal Delay', game: true, sound: true, size: [460, 760],
      html: `
        <div class="ck-stats">
          <div class="ck-stat"><span class="ck-k" data-k="what">Site</span><b class="ck-v" data-v="what"></b></div>
          <div class="ck-stat sd-batst"><span class="ck-k">Battery</span><b class="ck-v sd-bat"><i class="sd-fill"></i><i class="sd-star"></i><span data-v="bat"></span></b></div>
        </div>
        <div class="ck-stage"><canvas class="ck-hold" role="img" aria-label="Map and camera"></canvas></div>
        <div class="ck-bar">
          <button class="ck-tool" data-act="undo">${K.icon('undo')}Undo</button>
          <button class="ck-tool" data-act="wait">${K.icon('pause')}Wait</button>
          <button class="ck-tool" data-act="again">${K.icon('restart')}Again</button>
        </div>`,
      head: [{ id: 'sites', icon: 'grid', title: 'Sites', run: () => sitesSheet() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: D.state.d[today] ? 'Daily site: done' : 'Daily site', icon: 'calendar', run: () => startDay() },
        { label: 'Endless traverse', icon: 'compass', run: () => startFar() },
        G && G.mode !== 'site' ? { label: 'Back to site ' + D.state.at, icon: 'left', run: () => startSite(D.state.at) } : null],
      help: `<p>Draw a way from the <b>faint</b> rover. Each step lands a few turns later, and each picture is that old.</p>
        <p><b>Solid</b> rover: last seen. <b>Dashed</b>: where it is now. <b>Faint</b>: where it will be. A red cross marks where the way ends badly.</p>
        <p>Tap the faint rover (or Wait) to stand still a turn. Undo takes back steps not sent yet.</p>
        <p><b>?</b> is haze until a picture shows it. Ice slides you on; crevasses, dust devils and the amber rover on your track end the drive.</p>
        <p>Keys: arrows draw, Space waits, Backspace undoes, R starts again.</p>`,
      layout, save,
      keys(k) {
        if (!G) return false;
        const d = { ArrowUp: 'N', ArrowRight: 'E', ArrowDown: 'S', ArrowLeft: 'W', w: 'N', d: 'E', s: 'S', a: 'W' }[k];
        if (d) { if (G.over === 'lost') again(); else if (!G.over) add([d]); return true; }
        if (k === ' ' || k === 'Enter') { if (G.over === 'lost') again(); else if (!G.over) add(['H']); return true; }
        if (k === 'Backspace' || k === 'undo') { undo(); return true; }
        if (k === 'r') { again(); return true; }
        return false;
      }
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean: q => clean(q, IDS), merge: (a, b) => merge(a, b, IDS) }), () => hud());
    const C = F.canvas(F.q('canvas')), L = F.loop(frame, false);
    const pic = document.createElement('canvas'); pic.width = CW; pic.height = CH;
    const pg = pic.getContext('2d'), img = pg.createImageData(CW, CH);
    let LAY = null, acc = 0, job = null, jobT = -1, shake = 0, sparks = [], held = null, run2 = 0;

    // ---- a drive
    function setUp(o, was) {
      let raw = o.mode === 'day' ? dayRaw(o.day) : o.mode === 'far' ? traverse(o.seed) : SITES[o.n - 1];
      const s = parse(raw), diff = DIFF[P.diff] || DIFF[1];
      if (o.mode !== 'far') s.bat = s.par + Math.max(6, 2 * s.D + 4) + (s.fog.some(Boolean) ? 4 : 0) + diff.bat;
      G = { mode: o.mode, n: o.n || 0, day: o.day || '', seed: o.seed || 0, s, run: link(s), known: new Uint8Array(s.w * s.h), over: false, rk: null,
        figT: -1, said: {}, ruts: {}, shown: -1, seenAt: 0, far: 0, line: '', lineAt: 0, view: 0, pos: [], ghostPos: null, streak: 0 };
      s.starts.forEach(p => sight(s, p, 0, s.dark).forEach(i => { G.known[i] = 1; }));
      G.line = s.line || (o.mode === 'day' ? 'Daily site. Same ground for everybody today.' : o.mode === 'far' ? 'North, as far as the battery goes.' : '');
      G.lineAt = performance.now();
      if (was && typeof was.sent === 'string') {                         // go on where it was left: the same orders through the same link
        for (const c of was.sent.slice(1)) { if ('NESWH.'.indexOf(c) < 0) break; G.run.queue.push(c); R_tick(true); if (G.over) break; }
        if (G.over) { setUp(o); return; }
        if (typeof was.queue === 'string') G.run.queue = was.queue.split('').filter(c => 'NESWH.'.indexOf(c) >= 0).slice(0, 48);
      }
      G.rk = null; acc = 0; job = null; jobT = -1; sparks = []; shake = 0;
      F.unsheet(); layout(); hud(); newPicture(true);
      if (o.mode === 'site' && o.n <= 2) F.coach('Draw from the rover to the beacon', 'draw', { at: 'top' });
      else if (s.timed && o.mode === 'site') F.coach('Tap the faint rover to wait a turn', 'wait', { at: 'top' });
      else F.coach.done();
      L.start();
    }
    // the daily site is made from the date (the same for everybody), once a day on this device
    function dayRaw(day) {
      if (P.dayRaw && P.dayRaw.day === day && P.dayRaw.raw && P.dayRaw.raw.map) return P.dayRaw.raw;
      const raw = pick(DAY, 'day:' + day, 6) || pick(Object.assign({}, DAY, { dv: 0 }), 'day2:' + day, 6) || SITES[(K.hash(day) >>> 0) % SITES.length];
      const out = Object.assign({}, raw, { id: 'day', name: 'Daily', line: '' });
      P.set('dayRaw', { day, raw: out });
      return out;
    }
    const startSite = n => { setUp({ mode: 'site', n: clamp(n, 1, SITES.length) }); save(); };
    const startDay = () => { setUp({ mode: 'day', day: today }); save(); };
    const startFar = () => { setUp({ mode: 'far', seed: (Date.now() / 1000) | 0 }); save(); };
    function again() { if (!G) return; setUp({ mode: G.mode, n: G.n, day: G.day, seed: G.seed }); F.play('go'); save(); }
    function save() { if (G && !G.over) P.set('game', { mode: G.mode, n: G.n, day: G.day, seed: G.seed, sent: G.run.sent.join(''), queue: G.run.queue.join('') }); }
    function reach(n) { if (n > D.state.at) { D.state.at = Math.min(n, SITES.length); D.save(); } }

    // ---- drawing the way
    const look = i => (G.known[i] || !G.s.fog[i] ? G.s.g[i] : '.');
    function rk() { if (!G.rk) G.rk = reckon(G.run, look); return G.rk; }
    const ghost = () => rk().ghost.pos[0];
    function add(list) {
      if (!G || G.over) return;
      if (G.run.queue.length + list.length > 48) { F.play('bad'); return; }
      const was = R.busy(G.run);
      list.forEach(o => G.run.queue.push(o)); G.rk = null; G.drawn = (G.drawn || 0) + list.length;
      F.play(list[0] === 'H' ? 'tock' : 'tick', { up: Math.min(12, G.run.queue.length) });
      F.coach.done();
      if (!was) { acc = 0; R_tick(); }
      hud(); save(); L.start();
    }
    function undo() {
      if (!G || G.over || !G.run.queue.length) { F.play('bad'); return; }
      G.run.queue.pop(); G.rk = null; F.play('put'); hud(); save(); L.start();
    }
    // one step from the end of the drawn way toward a cell, the longer side first; back over the last step takes it back
    const OPP = { N: 'S', S: 'N', E: 'W', W: 'E' };
    function toward(c) {
      const s = G.s;
      for (let guard = 0; guard < 14; guard++) {
        const R0 = rk(), end = R0.ghost.pos[0];
        if (end === c || R0.ghost.lost) return;
        const q = G.run.queue, st = R0.steps;
        if (q.length && st.length >= 2 && q[q.length - 1] !== 'H' && st[st.length - 2].pos[0] === c) { q.pop(); G.rk = null; F.play('put'); continue; }
        if (q.length && st.length === 1 && q[q.length - 1] !== 'H' && G.run.S[R.seenT(G.run)].pos[0] === c) { q.pop(); G.rk = null; F.play('put'); continue; }
        const dx = c % s.w - end % s.w, dy = ((c / s.w) | 0) - ((end / s.w) | 0);
        const pref = Math.abs(dx) >= Math.abs(dy) ? [dx > 0 ? 'E' : 'W', dy > 0 ? 'S' : dy < 0 ? 'N' : ''] : [dy > 0 ? 'S' : 'N', dx > 0 ? 'E' : dx < 0 ? 'W' : ''];
        let moved = false;
        for (const o of pref) {
          if (!o || (q.length && OPP[q[q.length - 1]] === o)) continue;
          const t = step(s, R0.ghost, o, look);
          if (t.pos[0] === end) continue;
          add([o]); moved = true;
          if (rk().ghost.lost) { F.play('bad'); F.buzz(12); }
          break;
        }
        if (!moved) return;
        if (Math.abs(dx) + Math.abs(dy) > 1) continue;
      }
    }
    function cellAt(x, y) {
      if (!LAY) return -1;
      const m = LAY.map, cx = Math.floor((x - m.x) / m.u), cy = Math.floor((y - m.y) / m.u + G.view);
      return inside(G.s, cx, cy) && x >= m.x && y >= m.y && y < m.y + m.h ? cy * G.s.w + cx : -1;
    }
    F.off(K.drag(C.el, {
      down(p) {
        if (!G) return;
        if (G.over === 'lost') { again(); return false; }
        if (G.over) { if (G.final && G.mode !== 'far' && !F.busy) won(G.final[0], G.final[1]); return false; }
        const c = cellAt(p.x, p.y);
        held = { c, drew: false, t: performance.now(), first: c };
        if (c >= 0 && c === ghost()) held.onGhost = true;
      },
      move(p) {
        if (!held || G.over) return;
        const c = cellAt(p.x, p.y);
        if (c < 0 || c === held.c) return;
        if (!held.drew && !held.onGhost && held.first >= 0 && held.first !== ghost()) toward(held.first);
        held.drew = true; held.c = c; toward(c);
      },
      up(p) {
        const h = held; held = null;
        if (!h || !G || G.over || h.drew) return;
        const c = cellAt(p.x, p.y);
        if (c < 0) return;
        if (c === ghost()) { add(['H']); return; }
        const was = G.drawn;
        toward(c);
        if (G.drawn === was) { F.play('bad'); flashCell(c); }
      }
    }));
    let bad = null;
    function flashCell(c) { bad = { c, t: 0.5 }; L.start(); }

    F.acts({
      undo, wait: () => { if (G && !G.over) add(['H']); },
      again: () => again()
    });

    // ---- the clock
    function turnMs() { const ms = (DIFF[P.diff] || DIFF[1]).ms; return G.run.queue.length || G.held ? ms : ms * 0.55; }
    function R_tick(quiet) {
      const run = G.run;
      const sentNow = run.queue.length ? run.queue[0] : '.';
      R.tick(run);
      G.rk = null;
      const a = R.seen(run), tS = R.seenT(run);
      // what the new picture shows
      if (!quiet) {
        if (DIRS.indexOf(sentNow) >= 0) F.play('tick', { up: 7, loud: 0.5 });
        const land = run.sent[run.t - run.D];
        if (DIRS.indexOf(land) >= 0 && !run.S[run.t].lost) { G.streak++; F.play('move', { up: Math.min(14, G.streak) }); } else if (land !== 'H') G.streak = 0;
      }
      if (tS !== G.shown) {
        G.shown = tS;
        const st = run.S[tS];
        st.pos.forEach((p, i) => { if (i === 0) { const prev = tS > 0 ? run.S[tS - 1].pos[0] : p; if (prev !== p) G.ruts[prev] = st.dir[0]; } });
        st.pos.forEach((p, i) => sight(G.s, p, st.dir[i], G.s.dark).forEach(c => { if (!G.known[c]) { G.known[c] = 1; if (!quiet && G.s.fog[c]) reveal(c); } }));
        const saw = sight(G.s, st.pos[0], st.dir[0], G.s.dark);
        if (G.figT >= 0 && tS > G.figT && !G.said.gone) { G.said.gone = 1; if (!quiet) say('Nobody there now.'); }
        if (G.figT < 0 && saw.some(c => G.s.deco[c] === 'f')) { G.figT = tS; if (!quiet) say('Somebody is standing out there.'); }
        if (!G.said.t && saw.some(c => G.s.deco[c] === 't')) { G.said.t = 1; if (!quiet) say('Tracks. Six wheels. Not ours.'); }
        if (!G.said.P && saw.some(c => G.s.deco[c] === 'P')) { G.said.P = 1; if (!quiet) say('A wreck. Unit seven markings.'); }
        if (!G.said.pk && trailAt(G.s, st) >= 0) { G.said.pk = 1; if (!quiet && G.n <= 18 && G.mode === 'site') say('Amber lamp behind us. On our track.'); }
        if (!quiet) seenEvents(st);
        if (G.mode === 'far') { const y = (st.pos[0] / G.s.w) | 0, far = G.s.h - 1 - y; if (far > G.far) G.far = far; }
        if (!quiet) newPicture();
      }
      if (a.won || a.lost) end(a, quiet);
      else if (!quiet) save();
      hud();
    }
    function say(text) { G.line = text; G.lineAt = performance.now(); L.start(); }
    function seenEvents(st) {
      (st.ev || []).forEach(e => {
        if (e.k === 'bump') { F.play('thud'); shake = 0.25; }
        if (e.k === 'move' && e.slid) F.play('slide');
        if (e.k === 'cell') { F.play('coin'); burst(e.c, GREEN); }
      });
    }
    const revealed = [];
    function reveal(c) { revealed.push({ c, t: 0.6 }); if (G.s.g[c] === 'X' || G.s.g[c] === '#') F.play('hit', { up: -5, loud: 0.6 }); }
    function burst(c, color) { if (K.still() || !LAY) return; const p = center(c); for (let k = 0; k < 14; k++) sparks.push({ x: p[0], y: p[1], vx: (Math.random() - 0.5) * 180, vy: (Math.random() - 0.7) * 180, t: 0.6, c: color }); }

    function frame(dt) {
      if (!G) { L.stop(); return; }
      const run = G.run;
      let busy = false;
      if (!G.over && (R.busy(run))) {
        acc += dt * 1000; busy = true;
        const ms = turnMs();
        while (acc >= ms && !G.over) { acc -= ms; R_tick(); }
      } else acc = 0;
      if (job && !job.run(7)) busy = true; else if (job) { develop(img, job.out); pg.putImageData(img, 0, 0); G.wipe = 0; job = null; }
      if (G.wipe != null && G.wipe < 1) { G.wipe = Math.min(1, G.wipe + dt * 7); busy = true; }
      if (G.over === 'lost' && !K.still()) busy = true;
      if (shake > 0) { shake -= dt; busy = true; }
      if (bad) { bad.t -= dt; if (bad.t <= 0) bad = null; busy = true; }
      for (let i = revealed.length - 1; i >= 0; i--) { revealed[i].t -= dt; if (revealed[i].t <= 0) revealed.splice(i, 1); else busy = true; }
      sparks = sparks.filter(s => { s.t -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 300 * dt; return s.t > 0; });
      if (sparks.length) busy = true;
      if (ease(dt)) busy = true;
      if (performance.now() - G.lineAt < 4000) busy = true;
      draw();
      if (!busy) L.stop();
    }
    // the drawn rovers glide to where they belong
    function ease(dt) {
      if (!LAY) return false;
      const want = drawnRovers();
      let moving = false;
      want.forEach((w, i) => {
        const p = G.pos[i];
        if (!p || K.still() || Math.hypot(p[0] - w[0], p[1] - w[1]) > LAY.map.u * 3.2) { G.pos[i] = w.slice(); return; }
        const k = Math.min(1, dt * 14);
        p[0] += (w[0] - p[0]) * k; p[1] += (w[1] - p[1]) * k;
        if (Math.hypot(p[0] - w[0], p[1] - w[1]) > 0.5) moving = true; else { p[0] = w[0]; p[1] = w[1]; }
      });
      G.pos.length = want.length;
      // the traverse follows the rover north
      if (G.mode === 'far') {
        const m = LAY.map, rows = m.h / m.u, y = (rk().now.pos[0] / G.s.w) | 0, target = clamp(y - rows * 0.55, 0, G.s.h - rows), v = G.view + (target - G.view) * Math.min(1, dt * 4);
        if (Math.abs(v - target) > 0.01) { G.view = v; moving = true; } else G.view = target;
      }
      return moving;
    }
    // seen rovers, then rovers now, then the ghosts
    function drawnRovers() {
      const run = G.run, a = R.seen(run), R0 = rk(), out = [];
      a.pos.forEach(p => out.push(center(p)));
      R0.now.pos.forEach(p => out.push(center(p)));
      return out;
    }
    function center(c) { const m = LAY.map; return [m.x + (c % G.s.w + 0.5) * m.u, m.y + (((c / G.s.w) | 0) - G.view + 0.5) * m.u]; }

    // ---- the end of a drive, as the picture shows it
    function end(a, quiet) {
      if (G.over) return;
      const s = G.s;
      if (a.won) {
        G.over = 'won';
        const t = a.t, st = G.mode === 'far' ? 0 : stars(s, t, (DIFF[P.diff] || DIFF[1]).slack);
        P.set('game', null); G.final = [t, st];
        if (quiet) return;
        F.play('win'); s.goals.forEach(c => burst(c, GREEN));
        F.later(() => won(t, st), K.still() ? 50 : 650);
      } else {
        G.over = 'lost';
        P.set('game', null);
        if (quiet) return;
        F.play('lose'); F.play('slide', { up: -12, loud: 2 }); shake = 0.35;
        if (G.mode === 'far') F.later(() => farDone(), K.still() ? 50 : 900);
      }
      hud();
    }
    function won(t, st) {
      if (!G || G.over !== 'won') return;
      const s = G.s;
      if (G.mode === 'day') {
        const was = D.state.d[G.day], better = !was || t < was;
        if (better) D.state.d[G.day] = t; D.save();
        K.daily(ID, t + ' turns', { day: G.day });
        F.result({ title: 'Daily site reached', stars: st, rows: [['Turns', t, better && !!was], ['Streak', K.plural(K.streak(D.state.d, today).cur, 'day')]], party: st === 3,
          buttons: [{ label: 'Share', icon: 'share', run: () => { K.share({ text: 'Signal Delay ' + G.day + ': ' + t + ' turns ' + '★'.repeat(st) + '☆'.repeat(3 - st) }); return false; } }, { label: 'Again', icon: 'restart', run: () => { again(); return false; } }, { label: 'Site ' + D.state.at, go: true, run: () => startSite(D.state.at) }] });
        return;
      }
      const id = s.id, best = D.state.st[id], better = !best || t < best[0];
      D.state.st[id] = [best ? Math.min(best[0], t) : t, Math.max(best ? best[1] : 0, st)]; D.save(); reach(G.n + 1);
      const last = G.n >= SITES.length;
      F.result({ title: last ? 'The rim' : s.name, stars: st, rows: [['Turns', t, better && !!best], ['Three stars', 'by turn ' + (s.par + (DIFF[P.diff] || DIFF[1]).slack)]], party: st === 3,
        buttons: [{ label: 'Again', icon: 'restart', run: () => { again(); return false; } }, last ? { label: 'Traverse', go: true, run: () => startFar() } : { label: 'Next', go: true, run: () => startSite(G.n + 1) }] });
    }
    function farDone() {
      if (!G || G.mode !== 'far') return;
      const far = G.far, better = far > D.state.far;
      if (better) { D.state.far = far; D.save(); }
      F.result({ title: WHY[R.seen(G.run).lost] || 'Signal lost', rows: [['Distance', far, better && far > 0], ['Best', D.state.far]], party: better && far > 10,
        buttons: [{ label: 'Site ' + D.state.at, run: () => startSite(D.state.at) }, { label: 'Again', go: true, icon: 'restart', run: () => startFar() }] });
    }

    // ---- the picture
    function newPicture(first) {
      const run = G.run, tS = R.seenT(run), a = run.S[tS], s = G.s;
      if (a.lost) { G.lost = 1; return; }
      const things = [];
      s.devils.forEach(v => things.push({ c: devilAt(v, a.t), kind: 'devil', ph: a.t }));
      a.pos.forEach((p, i) => { if (i) things.push({ c: p, kind: 'rover', face: a.dir[i], amber: 1 }); });
      const tc = trailAt(s, a); if (tc >= 0 && tc !== a.pos[0]) things.push({ c: tc, kind: 'rover', face: a.dir[0], amber: 1 });
      if (G.figT === tS) s.deco.forEach((d, i) => { if (d === 'f') things.push({ c: i, kind: 'fig' }); });
      job = renderJob({ s, pos: a.pos[0], dir: a.dir[0], t: a.t, ruts: G.ruts, things, dark: s.dark, k: s.id + ':' + tS });
      if (K.still()) { while (!job.run(1e9)); develop(img, job.out); pg.putImageData(img, 0, 0); job = null; G.wipe = 1; }
      L.start();
    }

    // ---- the readouts
    function hud() {
      if (!G) return;
      const s = G.s, run = G.run, now = G.over ? R.seen(run) : run.S[run.t], left = Math.max(0, s.bat + now.bat - now.t), full = s.bat + now.bat;
      F.q('[data-k="what"]').textContent = G.mode === 'far' ? 'Distance' : G.mode === 'day' ? 'Daily' : 'Site ' + G.n;
      F.q('[data-v="what"]').textContent = G.mode === 'far' ? String(G.far) : G.mode === 'day' ? new Date(G.day + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : s.name;
      F.q('[data-v="bat"]').textContent = String(left);
      const fill = F.q('.sd-fill'), star = F.q('.sd-star');
      fill.style.width = clamp(left / Math.max(1, G.mode === 'far' ? 40 : full), 0, 1) * 100 + '%';
      fill.classList.toggle('low', left <= 5);
      const three = G.mode === 'far' ? -1 : s.bat - s.par - (DIFF[P.diff] || DIFF[1]).slack;
      star.style.display = three > 0 && left > three ? '' : 'none';
      star.style.left = clamp(three / full, 0, 1) * 100 + '%';
      F.q('[data-act="undo"]').disabled = !run.queue.length || !!G.over;
      F.q('[data-act="wait"]').disabled = !!G.over;
      F.q('[data-act="again"]').classList.toggle('sd-hot', G.over === 'lost');
      C.el.setAttribute('aria-label', (G.mode === 'site' ? 'Site ' + G.n + ', ' + s.name : 'Drive') + '. Battery ' + left + '. ' + (G.over === 'lost' ? WHY[R.seen(run).lost] : ''));
    }

    // ---- where things go
    function layout() {
      if (!G) return;
      const st = F.q('.ck-stage'), w = st.clientWidth, h = st.clientHeight;
      if (!w || !h) return;
      C.size(w, h);
      const wide = w > h * 1.15, gap = 8, s = G.s;
      let cam, link, map;
      if (wide) {
        const cw = Math.min(w * 0.5, (h - 48) * 2.6);
        cam = { x: 0, y: 0, w: cw, h: Math.round(cw / 2.6) };
        link = { x: 0, y: cam.h + gap, w: cw, h: 40 };
        map = { x: cw + gap * 1.5, y: 0, w: w - cw - gap * 1.5, h };
      } else {
        const low = h < 460, ch = Math.round(Math.min(w / 2.6, h * (low ? 0.17 : 0.25))), lh = low ? 30 : 38;
        cam = { x: 0, y: 0, w: Math.round(ch * 2.6), h: ch }; cam.x = Math.round((w - cam.w) / 2);
        link = { x: 0, y: ch + 4, w, h: lh };
        map = { x: 0, y: ch + lh + 8, w, h: h - ch - lh - 8 };
      }
      const far = G.mode === 'far', u = Math.floor(Math.min(map.w / s.w, far ? map.w / s.w : map.h / s.h, 72));
      const mw = u * s.w, mh = far ? Math.floor(map.h / u) * u : u * s.h;
      LAY = { cam, link, map: { x: Math.round(map.x + (map.w - mw) / 2), y: Math.round(map.y + (far ? 0 : (map.h - mh) / 2)), u, w: mw, h: mh } };
      if (far) { LAY.map.h = map.h; if (!G.viewSet) { G.viewSet = 1; G.view = clamp(((G.s.starts[0] / s.w) | 0) - map.h / u * 0.55, 0, s.h - map.h / u); } }
      G.pos = [];
      draw();
    }

    // ---- the picture of it all
    function draw() {
      if (!G || !LAY) return;
      const g = C.clear(), s = G.s, run = G.run, m = LAY.map, u = m.u, R0 = rk(), a = R.seen(run), now = performance.now();
      const sh = shake > 0 && !K.still() ? Math.sin(now / 18) * 3 * shake / 0.3 : 0;
      g.save(); g.translate(sh, 0);
      drawCam(g, a, now);
      drawLink(g, now);
      // the ground
      g.save(); g.beginPath(); g.rect(m.x - 2, m.y - 2, m.w + 4, m.h + 4); g.clip();
      g.fillStyle = BG; K.rr(g, m.x - 2, m.y - 2, m.w + 4, m.h + 4, 8); g.fill();
      const y0 = Math.floor(G.view), y1 = Math.min(s.h, Math.ceil(G.view + m.h / u) + 1);
      for (let y = y0; y < y1; y++) for (let x = 0; x < s.w; x++) cell(g, y * s.w + x, x, y);
      // devil lines, as known
      s.devils.forEach(v => {
        g.strokeStyle = 'rgba(214,196,160,.22)'; g.lineWidth = 2; g.setLineDash([2, 5]); g.beginPath();
        const ends = [v.path[0], v.path[Math.floor(v.path.length / 2)]].map(center); g.moveTo(ends[0][0], ends[0][1]); g.lineTo(ends[1][0], ends[1][1]); g.stroke(); g.setLineDash([]);
      });
      // the way: done but not seen (thin), on the way up (pulsing), drawn (bright)
      way(g, R0, a);
      // devils: where seen (solid), where they will be when the ghost gets there (faint)
      s.devils.forEach(v => {
        swirl(g, center(devilAt(v, a.t)), u, 1, now);
        if (R0.steps.length) swirl(g, center(devilAt(v, R0.ghost.t)), u, 0.28, now);
      });
      // the trailer
      const tc = trailAt(s, a); if (tc >= 0) rover(g, center(tc), u, a.dir[0], 'amber', 1);
      if (s.pk && R0.steps.length) { const t2 = R0.steps[R0.steps.length - 1].tr; if (t2 >= 0) rover(g, center(t2), u, a.dir[0], 'amber', 0.3); }
      // the rovers: faint (will be), dashed (now), solid (seen)
      const n = a.pos.length;
      R0.ghost.pos.forEach((p, i) => { if (R0.steps.length && p !== R0.now.pos[i]) rover(g, center(p), u, R0.ghost.dir[i], i ? 'amber' : 'white', 0.32); });
      R0.now.pos.forEach((p, i) => { if (p !== a.pos[i] || R0.now.lost) rover(g, G.pos[n + i] || center(p), u, R0.now.dir[i], i ? 'amber' : 'white', 'dash'); });
      a.pos.forEach((p, i) => rover(g, G.pos[i] || center(p), u, a.dir[i], i ? 'amber' : 'white', 1, a.lost && a.at === p));
      if (bad) { const p = center(bad.c); g.strokeStyle = K.alpha(RED, bad.t * 2); g.lineWidth = 3; g.strokeRect(p[0] - u / 2 + 3, p[1] - u / 2 + 3, u - 6, u - 6); }
      sparks.forEach(q => { g.globalAlpha = Math.min(1, q.t * 2); g.fillStyle = q.c; g.fillRect(q.x - 2, q.y - 2, 4, 4); }); g.globalAlpha = 1;
      g.restore();
      if (G.over === 'lost') band(g, WHY[a.lost] || 'Signal lost', G.mode === 'far' ? '' : 'Tap to try again');
      g.restore();
    }
    function cell(g, i, x, y) {
      const s = G.s, m = LAY.map, u = m.u, px = m.x + x * u, py = m.y + (y - G.view) * u, c = s.g[i], hazed = s.fog[i] && !G.known[i];
      g.fillStyle = (x + y) & 1 ? GROUND : GROUND2; g.fillRect(px, py, u, u);
      g.strokeStyle = LINE; g.lineWidth = 1; g.strokeRect(px + 0.5, py + 0.5, u - 1, u - 1);
      const r = hash2(x, y);
      if (hazed) {
        g.fillStyle = HAZE; K.rr(g, px + 2, py + 2, u - 4, u - 4, u * 0.2); g.fill();
        g.strokeStyle = 'rgba(200,210,200,.12)'; g.lineWidth = 1; for (let k = -u; k < u; k += 6) { g.beginPath(); g.moveTo(px + Math.max(0, k), py + Math.max(0, -k)); g.lineTo(px + Math.min(u, u + k), py + Math.min(u, u - k)); g.stroke(); }
        g.fillStyle = DIM; g.font = '700 ' + Math.max(13, Math.round(u * 0.42)) + 'px ' + K.colors().font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', px + u / 2, py + u / 2 + 1);
        return;
      }
      const fresh = revealed.find(q => q.c === i);
      if (c === '.' || c === 'G' || c === 's') { g.fillStyle = 'rgba(220,225,210,.07)'; for (let k = 0; k < 3; k++) { const a = hash2(x * 3 + k, y * 5 - k); g.fillRect(px + a * (u - 4) + 2, py + hash2(y + k, x * 7) * (u - 4) + 2, 2, 2); } }
      if (s.deco[i] === 't' && G.known[i]) { g.strokeStyle = 'rgba(242,169,59,.35)'; g.lineWidth = 2; g.setLineDash([3, 3]); [0.3, 0.7].forEach(f => { g.beginPath(); g.moveTo(px + u * f, py); g.lineTo(px + u * f, py + u); g.stroke(); }); g.setLineDash([]); }
      if (G.ruts[i] != null) { g.strokeStyle = 'rgba(230,228,214,.13)'; g.lineWidth = 2; const d = G.ruts[i]; [0.36, 0.64].forEach(f => { g.beginPath(); if (d % 2) { g.moveTo(px, py + u * f); g.lineTo(px + u, py + u * f); } else { g.moveTo(px + u * f, py); g.lineTo(px + u * f, py + u); } g.stroke(); }); }
      if (c === '#' || s.deco[i] === 'P') {
        const cx = px + u / 2, cy = py + u / 2, rr = u * (0.3 + r * 0.08);
        g.beginPath(); for (let k = 0; k < 7; k++) { const an = k / 7 * Math.PI * 2 + r * 3, q = rr * (0.8 + hash2(x + k, y - k) * 0.3); g[k ? 'lineTo' : 'moveTo'](cx + Math.cos(an) * q, cy + Math.sin(an) * q * 0.9); } g.closePath();
        g.fillStyle = s.deco[i] === 'P' ? '#4b4136' : ROCK; g.fill(); g.strokeStyle = s.deco[i] === 'P' ? AMBER : ROCK2; g.lineWidth = 1.5; g.stroke();
        g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(cx + k * rr * 0.3 - rr * 0.2, cy - rr * 0.3); g.lineTo(cx + k * rr * 0.3 + rr * 0.2, cy + rr * 0.4); g.stroke(); }
      } else if (c === 'X') {
        g.fillStyle = '#030505'; g.beginPath();
        const vert = hash2(y, x) < 0.5, n = 6;
        for (let k = 0; k <= n; k++) { const f = k / n, j = (hash2(x * 9 + k, y * 3) - 0.5) * u * 0.2, wd = u * (0.16 + 0.12 * Math.sin(f * Math.PI)); if (vert) g.lineTo(px + u / 2 + j - wd, py + f * u); else g.lineTo(px + f * u, py + u / 2 + j - wd); }
        for (let k = n; k >= 0; k--) { const f = k / n, j = (hash2(x * 9 + k, y * 3) - 0.5) * u * 0.2, wd = u * (0.16 + 0.12 * Math.sin(f * Math.PI)); if (vert) g.lineTo(px + u / 2 + j + wd, py + f * u); else g.lineTo(px + f * u, py + u / 2 + j + wd); }
        g.closePath(); g.fill(); g.strokeStyle = 'rgba(255,107,91,.55)'; g.lineWidth = 1.5; g.stroke();
      }
      if (c === '=' || c === 'g') {
        g.fillStyle = ICE; g.fillRect(px + 1, py + 1, u - 2, u - 2);
        g.strokeStyle = K.alpha(ICE2, 0.55); g.lineWidth = 1.5; g.beginPath(); g.moveTo(px + u * 0.2, py + u * 0.75); g.lineTo(px + u * 0.55, py + u * 0.25); g.moveTo(px + u * 0.5, py + u * 0.85); g.lineTo(px + u * 0.8, py + u * 0.45); g.stroke();
      }
      if (c === 'G' || c === 'g') {
        const cx = px + u / 2, cy = py + u / 2, k = u * 0.34, beat = K.still() ? 1 : 0.75 + 0.25 * Math.sin(performance.now() / 300);
        g.strokeStyle = K.alpha(GREEN, beat); g.lineWidth = 2.5;
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => { g.beginPath(); g.moveTo(cx + sx * k, cy + sy * k * 0.45); g.lineTo(cx + sx * k, cy + sy * k); g.lineTo(cx + sx * k * 0.45, cy + sy * k); g.stroke(); });
        g.fillStyle = GREEN; g.beginPath(); g.arc(cx, cy, u * 0.08, 0, 7); g.fill();
      } else if (c === 's') {
        if (!(R.seen(G.run).got && R.seen(G.run).got[i])) { const cx = px + u / 2, cy = py + u / 2; g.fillStyle = '#2d4a5a'; g.strokeStyle = CYAN; g.lineWidth = 1.5; g.beginPath(); g.rect(cx - u * 0.26, cy - u * 0.18, u * 0.52, u * 0.36); g.fill(); g.stroke(); g.beginPath(); g.moveTo(cx, cy - u * 0.18); g.lineTo(cx, cy + u * 0.18); g.moveTo(cx - u * 0.26, cy); g.lineTo(cx + u * 0.26, cy); g.stroke(); }
      }
      if (fresh) { g.strokeStyle = K.alpha('#ffffff', fresh.t * 1.2); g.lineWidth = 2; g.strokeRect(px + 2, py + 2, u - 4, u - 4); }
    }
    // the way the rover is told to go
    function way(g, R0, a) {
      const s = G.s, u = LAY.map.u, st = R0.steps;
      if (!st.length) return;
      const fly = performance.now() / 1000;
      let prev = center(a.pos[0]), dead = false;
      st.forEach((q, k) => {
        const p = center(q.pos[0]);
        if (q.pos[0] !== (k ? st[k - 1].pos[0] : a.pos[0])) {
          g.lineCap = 'round';
          if (dead) { g.strokeStyle = 'rgba(160,160,160,.25)'; g.lineWidth = 3; g.setLineDash([]); }
          else if (q.kind === 'done') { g.strokeStyle = 'rgba(127,214,220,.35)'; g.lineWidth = 2; g.setLineDash([3, 5]); }
          else if (q.kind === 'fly') { g.strokeStyle = 'rgba(127,214,220,.6)'; g.lineWidth = 4; g.setLineDash([]); }
          else { g.strokeStyle = CYAN; g.lineWidth = Math.max(4, u * 0.11); g.setLineDash([]); }
          g.beginPath(); g.moveTo(prev[0], prev[1]); g.lineTo(p[0], p[1]); g.stroke(); g.setLineDash([]);
          if (q.kind === 'fly' && !dead && !K.still()) { const f = (fly * 2 + k * 0.3) % 1; g.fillStyle = '#ffffff'; g.beginPath(); g.arc(prev[0] + (p[0] - prev[0]) * f, prev[1] + (p[1] - prev[1]) * f, 2.5, 0, 7); g.fill(); }
          if (q.kind === 'queue' && !dead) { const an = Math.atan2(p[1] - prev[1], p[0] - prev[0]), mx = (prev[0] + p[0]) / 2, my = (prev[1] + p[1]) / 2, z = u * 0.13; g.fillStyle = BG; g.beginPath(); g.moveTo(mx + Math.cos(an) * z, my + Math.sin(an) * z); g.lineTo(mx + Math.cos(an + 2.4) * z, my + Math.sin(an + 2.4) * z); g.lineTo(mx + Math.cos(an - 2.4) * z, my + Math.sin(an - 2.4) * z); g.closePath(); g.fill(); }
        } else if (q.o === 'H' && q.kind !== 'done' && !dead) {
          g.strokeStyle = q.kind === 'queue' ? CYAN : 'rgba(127,214,220,.6)'; g.lineWidth = 2; g.beginPath(); g.arc(p[0], p[1], u * 0.3 + (k % 3) * 2, 0, 7); g.stroke();
        }
        if (q.lost && !dead) { dead = true; cross(g, p, u * 0.28, RED); }
        prev = p;
      });
      // the second rover's way, thin
      if (a.pos.length > 1) {
        let p0 = center(a.pos[1]);
        g.strokeStyle = 'rgba(242,169,59,.55)'; g.lineWidth = 3; g.lineCap = 'round';
        st.forEach(q => { const p = center(q.pos[1]); if (p[0] !== p0[0] || p[1] !== p0[1]) { g.setLineDash(q.kind === 'done' ? [3, 5] : []); g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p[0], p[1]); g.stroke(); } p0 = p; });
        g.setLineDash([]);
      }
    }
    function cross(g, p, z, c) { g.strokeStyle = c; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(p[0] - z, p[1] - z); g.lineTo(p[0] + z, p[1] + z); g.moveTo(p[0] + z, p[1] - z); g.lineTo(p[0] - z, p[1] + z); g.stroke(); }
    function swirl(g, p, u, alpha, now) {
      const sp = K.still() ? 0 : now / 220;
      g.strokeStyle = K.alpha('#d6c4a0', 0.85 * alpha); g.lineWidth = 2;
      for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(p[0], p[1], u * (0.14 + k * 0.1), sp + k * 2, sp + k * 2 + 3.6); g.stroke(); }
      g.fillStyle = K.alpha('#d6c4a0', 0.3 * alpha); g.beginPath(); g.arc(p[0], p[1], u * 0.4, 0, 7); g.fill();
    }
    // a rover from above: style 1 solid, 'dash' outline, a number: faint
    function rover(g, p, u, dir, tint, style, dead) {
      const z = u * 0.34, col = tint === 'amber' ? AMBER : INK;
      g.save(); g.translate(p[0], p[1]); g.rotate([0, Math.PI / 2, Math.PI, -Math.PI / 2][dir || 0]);
      const body = () => { g.beginPath(); K.rr(g, -z * 0.72, -z, z * 1.44, z * 2, z * 0.3); };
      if (style === 'dash') {
        g.setLineDash([4, 3]); g.strokeStyle = col; g.lineWidth = 2; body(); g.stroke(); g.setLineDash([]);
        g.beginPath(); g.moveTo(0, -z * 0.7); g.lineTo(z * 0.35, -z * 0.15); g.lineTo(-z * 0.35, -z * 0.15); g.closePath(); g.fillStyle = col; g.fill();
      } else {
        g.globalAlpha = style === 1 ? 1 : style;
        g.fillStyle = '#111'; [-1, 1].forEach(sx => [-0.7, 0, 0.7].forEach(sy => { g.fillRect(sx * z * 0.95 - z * 0.18, sy * z - z * 0.2, z * 0.36, z * 0.4); }));
        body(); g.fillStyle = col; g.fill();
        g.fillStyle = '#222'; g.fillRect(-z * 0.4, -z * 0.55, z * 0.8, z * 0.32);
        g.beginPath(); g.arc(0, z * 0.35, z * 0.22, 0, 7); g.fill();
        g.globalAlpha = 1;
      }
      g.restore();
      if (dead) cross(g, p, z * 0.8, RED);
    }
    function band(g, title, sub) {
      const m = LAY.map, w = Math.min(m.w - 24, 300), x = m.x + (m.w - w) / 2, y = m.y + m.h * 0.42, h = sub ? 62 : 44, f = K.colors().font;
      g.fillStyle = 'rgba(8,10,10,.88)'; K.rr(g, x, y, w, h, 12); g.fill(); g.strokeStyle = 'rgba(255,107,91,.6)'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 17px ' + f; g.fillText(title, x + w / 2, y + (sub ? 22 : h / 2));
      if (sub) { g.fillStyle = DIM; g.font = '500 14px ' + f; g.fillText(sub, x + w / 2, y + 44); }
    }
    // the camera, with the line from the desk at its foot
    function drawCam(g, a, now) {
      const c = LAY.cam;
      g.save(); K.rr(g, c.x, c.y, c.w, c.h, 10); g.clip();
      g.imageSmoothingEnabled = false;
      if (G.over === 'lost' || (a.lost && !G.over)) { snow(img, (now / 70) | 0); pg.putImageData(img, 0, 0); g.drawImage(pic, c.x, c.y, c.w, c.h); }
      else {
        g.drawImage(pic, c.x, c.y, c.w, c.h);
        if (G.wipe != null && G.wipe < 1) { const y = c.y + c.h * G.wipe; g.fillStyle = 'rgba(200,220,210,.18)'; g.fillRect(c.x, y - 3, c.w, 3); }
      }
      g.imageSmoothingEnabled = true;
      // the line of the story, typed out
      const text = G.line, n = K.still() ? text.length : Math.min(text.length, Math.floor((now - G.lineAt) / 45));
      if (text) {
        const f = K.colors().font; g.font = '600 13px ' + f; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
        const grd = g.createLinearGradient(0, c.y + c.h - 30, 0, c.y + c.h); grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(0,0,0,.72)');
        g.fillStyle = grd; g.fillRect(c.x, c.y + c.h - 30, c.w, 30);
        g.fillStyle = '#e8e2c8'; g.fillText(text.slice(0, n) + (n < text.length && ((now / 250) | 0) % 2 ? '▌' : ''), c.x + 10, c.y + c.h - 9);
      }
      g.restore();
      g.strokeStyle = 'rgba(200,215,200,.18)'; g.lineWidth = 1; K.rr(g, c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1, 10); g.stroke();
    }
    // the link: orders go up the top lane, pictures come down the bottom one, D steps each way
    function drawLink(g, now) {
      const L0 = LAY.link, run = G.run, D0 = run.D, x0 = L0.x + 26, x1 = L0.x + L0.w - 26, yU = L0.y + L0.h * 0.3, yD = L0.y + L0.h * 0.72;
      const f = G.over || !R.busy(run) ? 0 : clamp(acc / turnMs(), 0, 1);
      // the dish and the rover at the ends
      g.strokeStyle = DIM; g.lineWidth = 1.5;
      g.beginPath(); g.arc(L0.x + 12, L0.y + L0.h / 2 + 2, 8, Math.PI * 1.05, Math.PI * 1.95); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(L0.x + 12, L0.y + L0.h / 2 - 2); g.lineTo(L0.x + 17, L0.y + L0.h / 2 - 9); g.stroke();
      g.fillStyle = DIM; K.rr(g, x1 + 8, L0.y + L0.h / 2 - 5, 16, 10, 3); g.fill(); g.fillRect(x1 + 14, L0.y + L0.h / 2 - 11, 2, 6);
      // the lanes and their D marks
      g.strokeStyle = 'rgba(160,175,165,.25)'; g.lineWidth = 1;
      [yU, yD].forEach(y => { g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); });
      for (let k = 0; k <= D0; k++) { const x = x0 + (x1 - x0) * k / D0; g.fillStyle = 'rgba(160,175,165,.35)'; g.fillRect(x - 1, yU - 3, 2, 6); g.fillRect(x - 1, yD - 3, 2, 6); }
      // orders on the way up
      for (let c = Math.max(1, run.t - D0 + 1); c <= run.t; c++) {
        const o = run.sent[c], p = (run.t - c + f) / D0;
        if (p > 1) continue;
        const x = x0 + (x1 - x0) * p;
        if (o === '.' || o === 'H') { g.fillStyle = o === 'H' ? CYAN : 'rgba(127,214,220,.4)'; g.beginPath(); g.arc(x, yU, o === 'H' ? 4 : 2.5, 0, 7); g.fill(); continue; }
        g.save(); g.translate(x, yU); g.rotate([-Math.PI / 2, 0, Math.PI / 2, Math.PI][DIRS.indexOf(o)]);
        g.fillStyle = CYAN; g.shadowColor = CYAN; g.shadowBlur = 8; g.beginPath(); g.moveTo(7, 0); g.lineTo(-5, -6); g.lineTo(-5, 6); g.closePath(); g.fill(); g.restore();
      }
      // pictures on the way down
      for (let t = Math.max(0, run.t - D0 + 1); t <= run.t; t++) {
        const p = (run.t - t + f) / D0; if (p > 1) continue;
        const x = x1 - (x1 - x0) * p;
        g.fillStyle = run.S[t].lost ? RED : 'rgba(230,228,214,.75)'; g.fillRect(x - 6, yD - 4, 12, 8); g.fillStyle = BG; g.fillRect(x - 4, yD - 2, 8, 4);
      }
    }

    F.peek = () => ({ G, run: G && G.run, rk: G && rk(), at: c => { const r = C.el.getBoundingClientRect(), p = center(c); return [r.left + p[0], r.top + p[1]]; }, ghost: () => ghost(), lay: LAY });

    // ---- sheets
    function sitesSheet() {
      const at = D.state.at;
      const sh = F.sheet({ title: 'Sites', html: `<div class="ck-btns sd-modes"><button class="ck-b" data-m="day">${K.icon('calendar')}Daily${D.state.d[today] ? ' ✓' : ''}</button><button class="ck-b" data-m="far">${K.icon('compass')}Traverse${D.state.far ? ' · ' + D.state.far : ''}</button></div>` +
        '<div class="ck-cells">' + SITES.map((x, k) => {
          const n = k + 1, st = D.state.st[x.id], locked = n > at;
          return `<button class="ck-cell${st ? ' done' : ''}" data-n="${n}"${G && G.mode === 'site' && n === G.n ? ' aria-current="true"' : ''}${locked ? ' disabled' : ''} aria-label="Site ${n}">${n}${st ? K.stars(st[1]) : locked ? K.icon('lock') : ''}</button>`;
        }).join('') + '</div>' });
      sh.body.addEventListener('click', e => { const b = e.target.closest('[data-n]'), mm = e.target.closest('[data-m]'); if (b) startSite(+b.dataset.n); else if (mm) { if (mm.dataset.m === 'day') startDay(); else startFar(); } });
      const here = sh.q('[aria-current]') || sh.q('[data-n="' + at + '"]'); if (here) here.scrollIntoView({ block: 'center' });
    }
    function settings() {
      const box = K.el('div', { class: 'sd-set' });
      box.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => F.setSound(v) }));
      box.append(K.el('div', { class: 'ck-field' }, [K.el('label', {}, 'Difficulty'), K.seg({ options: DIFF.map((d, i) => [i, d.name]), value: P.diff, onChange: v => { P.set('diff', +v); if (G && G.mode !== 'far' && !G.run.t) again(); hud(); } })]));
      box.append(K.el('button', { class: 'ck-b no full', type: 'button', onclick: async () => {
        if (!(await F.confirm({ title: 'Start over?', text: 'All sites, stars and bests are cleared.', ok: 'Start over', no: true }))) return;
        D.state = clean({ v: 2 }, IDS); D.save(); P.set('game', null); F.unsheet(); startSite(1);
      } }, 'Start over'));
      F.sheet({ title: 'Settings', node: box });
    }

    // ---- go on where it was left
    const was = P.game;
    try {
      if (was && was.mode === 'site' && was.n >= 1 && was.n <= D.state.at && was.n <= SITES.length) setUp({ mode: 'site', n: was.n }, was);
      else if (was && was.mode === 'day' && was.day === today) setUp({ mode: 'day', day: today }, was);
      else if (was && was.mode === 'far' && was.seed) setUp({ mode: 'far', seed: was.seed }, was);
      else setUp({ mode: 'site', n: D.state.at });
    } catch (e) { P.set('game', null); setUp({ mode: 'site', n: D.state.at }); }
  }

  Cade.registerWidget({
    name: 'Signal Delay',
    description: 'Draw a way for a far-off rover whose orders and pictures both run a few turns late — 40 sites, a daily and an endless traverse',
    icon: '🤖',
    tags: 'game,puzzle,space,rover,mystery,delay,planning,camera,daily,endless',
    open
  });
})();
