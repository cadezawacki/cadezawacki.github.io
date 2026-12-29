/* Signal Delay — drive a rover on a far moon through a link that takes three turns each way.
 * What you send now is carried out three turns later; what you see is three turns old.
 * Rules, link, solver and the site maker need no page: node txt/widgets/signaldelay/signaldelay.test.js
 * Sites: signaldelay-sites.js (made by the maker below, every one solved by the solver); story: signaldelay-story.js.
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : typeof window !== 'undefined' ? window.CadeKit : null;
  // the rules run in node, on the page and in a worker: their own chance and clamp
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  function rng(seed) {
    let h = 2166136261 >>> 0; const t = String(seed);
    for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    const r = () => { h = (h + 0x6D2B79F5) >>> 0; let z = h; z = Math.imul(z ^ (z >>> 15), z | 1); z ^= z + Math.imul(z ^ (z >>> 7), z | 61); return ((z ^ (z >>> 14)) >>> 0) / 4294967296; };
    r.int = n => Math.floor(r() * n);
    return r;
  }

  // =========================================================================
  // The ground. A site is a grid of characters, one per cell:
  //   . ground   , ice (solid)   # rock   ~ dust drift (slides on)   ^ > v < slope, downhill that way (no climbing; slides down)
  //   X crevasse   i thin ice (breaks when anything leaves it)   V vent (erupts on a cycle)   G the waypoint
  //   * sample (Arm)   x core site (Drill)   p spare part (Arm)   P old probe (Arm with the part, facing it)
  //   T sled (Arm with your back to it; then it trails)   : track to follow (drive over every one)   L lander, M mast (solid)
  // =========================================================================
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], DIRS = 'NESW';
  const SLOPE = { '^': 0, '>': 1, 'v': 2, '<': 3 };
  const isSolid = c => c === '#' || c === 'P' || c === 'T' || c === 'L' || c === 'M';
  const isFlat = c => c === '.' || c === ',' || c === 'G' || c === ':' || c === '*' || c === 'x' || c === 'p';
  const NAMES = { '.': 'Ground', ',': 'Hard ice', '#': 'Rock', '~': 'Dust drift: slides', '^': 'Slope, down to the north', '>': 'Slope, down to the east', 'v': 'Slope, down to the south', '<': 'Slope, down to the west',
    X: 'Crevasse', i: 'Thin ice: breaks behind you', V: 'Vent', G: 'Waypoint', '*': 'Loose sample: Arm', x: 'Core site: Drill', p: 'Spare part: Arm', P: 'Old probe', T: 'Sled', ':': 'Old track', L: 'Lander', M: 'Relay mast' };
  const COST = { F: 1, B: 2, L: 1, R: 1, H: 0, A: 1, D: 2, M: 0, C: 0, P: 2, X: 0 };

  // A site as the rules want it. raw: { id, name, part, map: 'row|row', d, D, night, devils: [[phase, 'x,y x,y …']], vents: [[x, y, period, phase]],
  //   storm: [from, to, every, at], relay: [[from, to]], shade: [i …], unk: [i …], par: [turns, power], sol: 'FFRF…', seven: 1 }
  function parse(raw) {
    const rows = String(raw.map).split('|'), h = rows.length, w = rows[0].length, g = [];
    let start = 0;
    rows.forEach((r, y) => { for (let x = 0; x < w; x++) { let c = r[x] || '.'; if (c === '@') { start = y * w + x; c = '.'; } g.push(c); } });
    const items = [], ice = [], track = [];
    g.forEach((c, i) => { if (c === '*' || c === 'x' || c === 'p') items.push({ c: i, k: c }); if (c === 'i') ice.push(i); if (c === ':') track.push(i); });
    const s = {
      id: raw.id, name: raw.name || '', part: raw.part | 0, n: raw.n | 0, w, h, g, start, d: raw.d | 0, D: raw.D || 3,
      night: raw.night | 0, items, ice, track, iceAt: {}, itemAt: {}, trackAt: {},
      probe: g.indexOf('P'), sled: g.indexOf('T'), goal: g.indexOf('G'),
      devils: (raw.devils || []).map(v => ({ ph: v[0] | 0, path: String(v[1]).trim().split(/\s+/).map(p => { const q = p.split(','); return (+q[1]) * w + (+q[0]); }) })),
      vents: (raw.vents || []).map(v => ({ c: v[1] * w + v[0], p: v[2], ph: v[3] | 0 })),
      storm: raw.storm || null, relay: raw.relay || [], shade: {}, unk: {}, par: raw.par || null, sol: raw.sol || '', seven: null, shelter: !!raw.shelter, raw
    };
    ice.forEach((c, k) => { s.iceAt[c] = k; }); items.forEach((it, k) => { s.itemAt[it.c] = k; }); track.forEach((c, k) => { s.trackAt[c] = k; });
    (raw.shade || []).forEach(i => { s.shade[i] = 1; });
    (raw.unk || []).forEach(i => { s.unk[i] = 1; });
    s.timed = !!(s.devils.length || s.vents.length || s.night || s.storm);
    if (raw.seven && s.sol) s.seven = sevenPath(s);
    return s;
  }
  const mod = (a, m) => ((a % m) + m) % m;
  const devilAt = (v, t) => v.path[mod(t + v.ph, v.path.length)];
  const ventOn = (v, t) => mod(t + v.ph, v.p) === 0;
  // The storm tears out what is sent for (and seen at) these turns
  const stormLost = (s, t) => !!(s.storm && t >= s.storm[0] && t <= s.storm[1] && s.storm.slice(3).indexOf(mod(t, s.storm[2])) >= 0);
  const relayOn = (s, t) => s.relay.some(r => t >= r[0] && t <= r[1]);

  // The rover. t: turn on the site's own clock (orders sent at clock 0 are carried out at t = 3), used: power so far
  function rover(s) { return { t: 0, x: s.start % s.w, y: (s.start / s.w) | 0, d: s.d, used: 0, got: 0, fix: 0, br: 0, vis: 0, sled: -1, lamp: 0, cam: 0, prog: null, lost: '', won: false, ev: null }; }
  const clone = r => ({ t: r.t, x: r.x, y: r.y, d: r.d, used: r.used, got: r.got, fix: r.fix, br: r.br, vis: r.vis, sled: r.sled, lamp: r.lamp, cam: r.cam, prog: r.prog ? r.prog.slice() : null, lost: r.lost, won: r.won, ev: null });
  // What is on a cell now (broken ice is a crevasse, what was taken is ground, the hitched sled is off its place)
  function tile(s, r, i) {
    const c = s.g[i];
    if (c === 'i') return r.br & (1 << s.iceAt[i]) ? 'X' : 'i';
    if (c === '*' || c === 'x' || c === 'p') return r.got & (1 << s.itemAt[i]) ? '.' : c;
    if (c === 'T') return r.sled >= 0 ? '.' : 'T';
    return c;
  }
  const inside = (s, x, y) => x >= 0 && y >= 0 && x < s.w && y < s.h;
  const ev = (r, e) => { if (r.ev) r.ev.push(e); };

  // One cell in direction dir, then whatever the ground does with it (slides). → true if it moved
  function drive(s, r, dir, pushed) {
    const nx = r.x + DX[dir], ny = r.y + DY[dir];
    if (!inside(s, nx, ny) || isSolid(tile(s, r, ny * s.w + nx)) || (r.sled >= 0 && ny * s.w + nx === r.sled)) { ev(r, { k: 'bump', x: nx, y: ny }); return false; }
    let mv = dir, guard = 0;
    const been = [ny * s.w + nx];
    step1(s, r, nx, ny);
    while (!r.lost && guard++ < 60) {
      const c = tile(s, r, r.y * s.w + r.x);
      if (SLOPE[c] != null) mv = SLOPE[c]; else if (c !== '~') break;
      const ax = r.x + DX[mv], ay = r.y + DY[mv];
      if (!inside(s, ax, ay) || isSolid(tile(s, r, ay * s.w + ax)) || (r.sled >= 0 && ay * s.w + ax === r.sled) || been.indexOf(ay * s.w + ax) >= 0) break;   // two slopes facing each other: it rests between them
      been.push(ay * s.w + ax);
      ev(r, { k: 'slide', d: mv });
      step1(s, r, ax, ay);
    }
    if (pushed) ev(r, { k: 'push', d: dir });
    return true;
  }
  function step1(s, r, nx, ny) {
    const from = r.y * s.w + r.x, to = ny * s.w + nx;
    r.x = nx; r.y = ny;
    if (s.g[from] === 'i' && !(r.br & (1 << s.iceAt[from]))) { r.br |= 1 << s.iceAt[from]; ev(r, { k: 'crack', c: from }); }
    if (r.sled >= 0) {                                 // the sled takes the place the rover left
      const sf = r.sled; r.sled = from;
      if (sf !== from && s.g[sf] === 'i' && !(r.br & (1 << s.iceAt[sf]))) r.br |= 1 << s.iceAt[sf];
      const under = tile(s, r, from);
      if (under === 'X') { r.lost = 'sled'; return; }
    }
    const c = tile(s, r, to);
    if (c === 'X') { r.lost = 'fell'; return; }
    if (s.trackAt[to] != null) r.vis |= 1 << s.trackAt[to];
  }

  // The rover carries out one order (or a step of its program, or nothing)
  function act(s, r, o) {
    const here = r.y * s.w + r.x, ahead = (r.y + DY[r.d]) * s.w + r.x + DX[r.d], bx = r.x - DX[r.d], by = r.y - DY[r.d];
    if (!o || o === 'H' || o === 'X') return;
    if (o === 'F' || o === 'f') { r.used += 1; drive(s, r, r.d); return; }
    r.used += COST[o[0]] || 0;
    switch (o[0]) {
      case 'B': if (r.sled >= 0) ev(r, { k: 'bump' }); else drive(s, r, (r.d + 2) % 4); break;
      case 'L': r.d = (r.d + 3) % 4; break;
      case 'R': r.d = (r.d + 1) % 4; break;
      case 'A': {
        const k = s.itemAt[here];
        if (k != null && s.items[k].k !== 'x' && !(r.got & (1 << k))) { r.got |= 1 << k; ev(r, { k: 'take', c: here, what: s.items[k].k }); break; }
        if (inside(s, r.x + DX[r.d], r.y + DY[r.d]) && ahead === s.probe && !r.fix && hasPart(s, r)) { r.fix = 1; ev(r, { k: 'fix' }); break; }
        if (inside(s, bx, by) && by * s.w + bx === s.sled && r.sled < 0) { r.sled = s.sled; ev(r, { k: 'hitch' }); break; }
        ev(r, { k: 'miss' }); break;
      }
      case 'D': {
        const k = s.itemAt[here];
        if (k != null && s.items[k].k === 'x' && !(r.got & (1 << k))) { r.got |= 1 << k; ev(r, { k: 'core', c: here }); } else ev(r, { k: 'miss' });
        break;
      }
      case 'M': r.lamp = r.lamp ? 0 : 1; break;
      case 'C': r.cam = r.cam ? 0 : 1; break;
      case 'P': ev(r, { k: 'ping' }); break;
      case 'G': r.prog = [+o[1] || 3, o[2] || 'n']; runProg(s, r); break;
    }
  }
  const hasPart = (s, r) => s.items.some((it, k) => it.k === 'p' && (r.got & (1 << k)));
  // A program step: look ahead (no delay, the rover's own eyes), stop or drive. → true if it drove
  function progStops(s, r) {
    const nx = r.x + DX[r.d], ny = r.y + DY[r.d], c = inside(s, nx, ny) ? tile(s, r, ny * s.w + nx) : '#';
    const blocked = isSolid(c) || (r.sled >= 0 && ny * s.w + nx === r.sled);
    return r.prog[1] === 'b' ? blocked : r.prog[1] === 'f' ? blocked || !isFlat(c) : false;
  }
  function runProg(s, r) {
    if (progStops(s, r)) { r.prog = null; ev(r, { k: 'halt' }); return false; }
    r.used += r.prog === null ? 0 : 1;
    drive(s, r, r.d);
    if (r.prog && --r.prog[0] <= 0) r.prog = null;
    return true;
  }

  // The world moves on: devils, vents, power, the night, the tasks
  function world(s, r) {
    const t = r.t;
    if (!r.lost) s.devils.forEach(v => {
      const a = devilAt(v, t - 1), b = devilAt(v, t);
      if (b !== r.y * s.w + r.x || a === b) return;
      const ax = a % s.w, ay = (a / s.w) | 0, bx = b % s.w, by = (b / s.w) | 0, dir = by < ay ? 0 : bx > ax ? 1 : by > ay ? 2 : 3;
      drive(s, r, dir, true);
    });
    const here = r.y * s.w + r.x;
    if (!r.lost && s.vents.some(v => v.c === here && ventOn(v, t))) r.lost = 'vent';
    if (!r.lost && s.shade[here]) r.used += 1;
    if (!r.lost && r.lamp) r.used += 1;
    if (!r.lost && done(s, r)) r.won = true;
    if (!r.lost && !r.won && r.used > budgetOf(s, r)) r.lost = 'power';
    if (!r.lost && !r.won && s.night && t >= s.night) r.lost = 'night';
  }
  const budgetOf = (s) => (s.budget != null ? s.budget : 1e9);
  function done(s, r) {
    const all = (1 << s.items.length) - 1;
    if ((r.got & all) !== all) return false;
    if (s.probe >= 0 && !r.fix) return false;
    if (s.sled >= 0 && r.sled < 0) return false;
    if (s.track.length && r.vis !== (1 << s.track.length) - 1) return false;
    return r.y * s.w + r.x === s.goal;
  }
  // One turn of the site's clock with order o carried out (no link): for the solver and the console
  function stepWith(s, r, o, keepEv) {
    const n = clone(r); n.t = r.t + 1; if (keepEv) n.ev = [];
    if (r.lost || r.won) { n.t = r.t; return n; }
    act(s, n, o);
    if (!n.lost) world(s, n);
    return n;
  }

  // =========================================================================
  // The link. One packet goes out on every turn of the clock (Hold when nothing is queued).
  // A packet stamped c is carried out on the site's turn c + 3, whatever the delay: with a longer delay the
  // site's clock starts earlier (turn 3 - D at clock 0), so every site plays the same at any delay.
  // =========================================================================
  // run: { s, D, c (clock), sent: [orders by stamp], hist: [rover after each world step k], inbox: [orders that arrived, waiting] }
  function link(s, D) {
    const r0 = rover(s); r0.t = 3 - D;
    return { s, D, c: 0, sent: [], hist: [r0], inbox: [], ibx: [[]] };
  }
  // One world step of the link: what arrived (p) joins the rover's inbox, then the rover acts. → the next rover (inbox changed in place)
  function linkStep(s, prev, inbox, p, lostUp) {
    const r = clone(prev); r.t = prev.t + 1; r.ev = [];
    if (prev.lost || prev.won) return r;
    if (lostUp) r.ev.push({ k: 'lostup', o: p }); else if (p && p !== 'H') inbox.push(p);
    let o2 = null;
    const ab = inbox.indexOf('X');
    if (ab >= 0) { inbox.splice(0, ab + 1); if (r.prog) r.ev.push({ k: 'abort' }); r.prog = null; o2 = 'X'; }   // an abort jumps the queue and clears what came before it
    if (!o2 && r.prog) {
      if (!progStops(s, r)) { r.used += 1; drive(s, r, r.d); r.ev.push({ k: 'prog' }); if (r.prog && --r.prog[0] <= 0) r.prog = null; o2 = 'g'; }
      else { r.prog = null; r.ev.push({ k: 'halt' }); }
    }
    if (!o2 && inbox.length) { o2 = inbox.shift(); r.ev.push({ k: 'do', o: o2 }); act(s, r, o2); }
    if (!r.lost) world(s, r);
    return r;
  }
  // Send one order: the clock moves on by one, and the world with it
  function send(run, o) {
    const c = run.c, st = c + 1 - run.D;
    run.sent.push(o || 'H'); run.c = c + 1;
    const r = linkStep(run.s, run.hist[c], run.inbox, st >= 0 ? run.sent[st] : null, st >= 0 && stormLost(run.s, st + 3));
    run.hist.push(r); run.ibx.push(run.inbox.slice());
    return r;
  }
  // The newest picture at clock c: the world step k, or -1
  function newest(run, c) {
    if (c == null) c = run.c;
    for (let k = Math.min(c, run.hist.length - 1); k >= 0; k--) { if (arrives(run, k) <= c && !frameLost(run, k)) return k; }
    return -1;
  }
  const tauOf = (run, k) => k + 3 - run.D;
  const arrives = (run, k) => (k === 0 ? 0 : k + (relayOn(run.s, tauOf(run, k)) ? 1 : run.D));
  const frameLost = (run, k) => k > 0 && stormLost(run.s, tauOf(run, k));

  // =========================================================================
  // The solver: the fewest turns, by looking at every state of the rover turn by turn (the site's own clock,
  // orders from turn 3 on, nothing where the storm tears the packet out). → { sol: 'FFR…', t, p } | null
  // =========================================================================
  function keyOf(s, r) { return r.x + r.y * s.w + ',' + r.d + ',' + r.got + ',' + r.fix + ',' + r.br + ',' + r.vis + ',' + r.sled + (s.timed ? ',' + r.t : ''); }
  function choices(s, r) {
    const out = ['F', 'L', 'R', 'B', 'H'], here = r.y * s.w + r.x;
    if (s.itemAt[here] != null && !(r.got & (1 << s.itemAt[here]))) out.push(s.items[s.itemAt[here]].k === 'x' ? 'D' : 'A');
    else if (s.probe >= 0 && !r.fix && (r.y + DY[r.d]) * s.w + r.x + DX[r.d] === s.probe && inside(s, r.x + DX[r.d], r.y + DY[r.d])) out.push('A');
    else if (s.sled >= 0 && r.sled < 0 && inside(s, r.x - DX[r.d], r.y - DY[r.d]) && (r.y - DY[r.d]) * s.w + r.x - DX[r.d] === s.sled) out.push('A');
    return out;
  }
  function solve(s, o) {
    o = o || {};
    const max = o.max || 160, cap = o.cap || 400000;
    let r = rover(s); r = stepWith(s, r, null); r = stepWith(s, r, null);   // turns 1 and 2: nothing has arrived yet
    if (r.lost) return null;
    // each state once; of two ways to it in the same number of turns the one with less power (driving forward rather than back) is kept
    const seen = new Map([[keyOf(s, r), { r, up: null, o: '', L: 0 }]]);
    let layer = [seen.values().next().value], count = 0, L = 0;
    while (layer.length && layer[0].r.t < max) {
      const next = [], wins = [];
      L++;
      for (const n of layer) {
        const lost = stormLost(s, n.r.t + 1);
        for (const c of lost ? ['H'] : choices(s, n.r)) {
          if (c === 'H' && !s.timed) continue;                         // waiting changes nothing where nothing moves
          const m = stepWith(s, n.r, c);
          if (m.lost) continue;
          const k = keyOf(s, m), was = seen.get(k);
          if (was) { if (was.L === L && m.used < was.r.used) { was.r = m; was.up = n; was.o = lost ? 'H' : c; } continue; }
          const x = { r: m, up: n, o: lost ? 'H' : c, L };
          seen.set(k, x);
          if (m.won) wins.push(x); else next.push(x);
          if (++count > cap) return null;
        }
      }
      if (wins.length) {
        const x = wins.reduce((a, b) => (b.r.used < a.r.used ? b : a));
        let sol = ''; for (let y = x; y.up; y = y.up) sol = y.o + sol;
        return { sol, t: x.r.t, p: x.r.used, states: seen.size };
      }
      layer = next;
    }
    return null;
  }
  // The least power (a little longer is fine): Dijkstra over power, then turns
  function solvePower(s, o) {
    o = o || {};
    const max = o.max || 160, cap = o.cap || 300000;
    let r = rover(s); r = stepWith(s, r, null); r = stepWith(s, r, null);
    const best = new Map(), open = [];
    const put = (p, x) => { (open[p] = open[p] || []).push(x); };
    best.set(keyOf(s, r), 0); put(r.used, { r });
    let count = 0;
    for (let p = 0; p < open.length; p++) {
      const q = open[p]; if (!q) continue;
      for (let i = 0; i < q.length; i++) {
        const n = q[i];
        if (n.r.won) return { t: n.r.t, p: n.r.used };
        if (n.r.t >= max || ++count > cap) continue;
        const lost = stormLost(s, n.r.t + 1);
        for (const c of lost ? ['H'] : choices(s, n.r)) {
          if (c === 'H' && !s.timed) continue;
          const m = stepWith(s, n.r, c);
          if (m.lost) continue;
          const k = keyOf(s, m), was = best.get(k);
          if (was != null && was <= m.used) continue;
          best.set(k, m.used); put(m.used, { r: m });
        }
      }
    }
    return null;
  }
  // The sends that carry out a solution at a delay: what is carried out at turn t was sent at clock t - 3
  const sendsOf = sol => sol.split('');
  // Plays a list of sends through the real link. → the run
  function play(s, sends, D) {
    const run = link(s, D || s.D);
    for (const o of sends) { send(run, o); if (run.hist[run.c].won || run.hist[run.c].lost) return run; }
    for (let k = 0; k < run.D + 2 && !run.hist[run.c].won && !run.hist[run.c].lost; k++) send(run, 'H');
    return run;
  }

  // Where the old rover goes: its plan is the shortest way, one cell a turn, three cells ahead; then on and out of sight
  function sevenPath(s) {
    let r = rover(s); r = stepWith(s, r, null); r = stepWith(s, r, null);
    const cells = [s.start];
    for (const o of s.sol) { r = stepWith(s, r, o); const c = r.y * s.w + r.x; if (c !== cells[cells.length - 1]) cells.push(c); }
    let x = r.x, y = r.y; const last = cells.length > 1 ? cells[cells.length - 1] - cells[cells.length - 2] : 1;
    const d = last === 1 ? 1 : last === -1 ? 3 : last > 0 ? 2 : 0;
    while (inside(s, x + DX[d], y + DY[d])) { x += DX[d]; y += DY[d]; cells.push(y * s.w + x); }
    cells.push(-1);
    return cells;
  }
  const sevenAt = (s, t) => (s.seven ? s.seven[clamp(t + 3, 0, s.seven.length - 1)] : -1);

  // =========================================================================
  // What the cameras see. → { cells: [i …] } from a rover pose
  // =========================================================================
  function sight(s, r, dark) {
    const out = new Set(), x0 = r.x, y0 = r.y, here = y0 * s.w + x0;
    const lit = i => !(dark || s.shade[i]) || (r.lamp && Math.abs(i % s.w - x0) + Math.abs(((i / s.w) | 0) - y0) <= 3);
    out.add(here);
    const look = (x, y) => {
      if (!inside(s, x, y)) return;
      const i = y * s.w + x;
      // line of sight: nothing solid on the way
      const n = Math.max(Math.abs(x - x0), Math.abs(y - y0)) * 3;
      for (let k = 1; k < n; k++) { const px = Math.round(x0 + (x - x0) * k / n), py = Math.round(y0 + (y - y0) * k / n), j = py * s.w + px; if (j !== here && j !== i && isSolid(s.g[j]) && s.g[j] !== 'T') return; }
      if (lit(i)) out.add(i);
    };
    if (r.cam) { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) look(x0 + dx, y0 + dy); }
    else {
      const f = r.d, sx = DX[(f + 1) % 4], sy = DY[(f + 1) % 4];
      for (let k = -1; k <= 1; k++) look(x0 + sx * k, y0 + sy * k);
      for (let a = 1; a <= 5; a++) { const wd = a < 3 ? 1 : a < 5 ? 2 : 3; for (let l = -wd; l <= wd; l++) look(x0 + DX[f] * a + sx * l, y0 + DY[f] * a + sy * l); }
    }
    return [...out];
  }

  // =========================================================================
  // The site maker: random ground by a recipe, then the solver; the dull ones are thrown away.
  // =========================================================================
  // recipe: { w, h, rock, dust, slopes, crev, ice, devils, vents, shade, samples, cores, repair, tow, track, night, storm, relay, D, min, max, need }
  function make(rc, seed) {
    const R = rng(seed), w = rc.w, h = rc.h, g = new Array(w * h).fill(rc.base || '.');
    const at = (x, y) => y * w + x, free = i => g[i] === '.' || g[i] === ',';
    const sx = 0 + R.int(2), sy = h - 1 - R.int(Math.max(1, h >> 1)), gx = w - 1 - R.int(2), gy = R.int(Math.max(1, h >> 1));
    const keep = new Set();
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (inside({ w, h }, sx + dx, sy + dy)) keep.add(at(sx + dx, sy + dy)); if (inside({ w, h }, gx + dx, gy + dy)) keep.add(at(gx + dx, gy + dy)); }
    const put = (i, c) => { if (!keep.has(i)) g[i] = c; };
    const blob = (c, n) => { let x = R.int(w), y = R.int(h); for (let k = 0; k < n; k++) { if (inside({ w, h }, x, y)) put(at(x, y), c); const d = R.int(4); x += DX[d]; y += DY[d]; } };
    // crevasses: lines across, with a few ways over (ground, or thin ice where there is ice)
    for (let k = 0; k < (rc.crev || 0); k++) {
      const vert = R() < 0.6, len = vert ? h : w, pos = 2 + R.int((vert ? w : h) - 4), gaps = new Set();
      const ng = 1 + R.int(2); for (let q = 0; q < ng; q++) gaps.add(R.int(len));
      let off = pos;
      for (let a = 0; a < len; a++) {
        if (R() < 0.3) off = clamp(off + (R() < 0.5 ? -1 : 1), 1, (vert ? w : h) - 2);
        const i = vert ? at(off, a) : at(a, off);
        if (gaps.has(a)) { if (rc.ice && R() < 0.75) put(i, 'i'); } else put(i, 'X');
      }
    }
    for (let k = 0; k < (rc.iceField || 0); k++) blob('i', 3 + R.int(4));
    for (let k = 0; k < (rc.slopes || 0); k++) {
      const d = R.int(4), c = '^>v<'[d], bw = 1 + R.int(3), bh = 2 + R.int(3), x0 = R.int(w - bw), y0 = R.int(h - bh);
      for (let y = 0; y < (d % 2 ? bh : bw); y++) for (let x = 0; x < (d % 2 ? bw : bh); x++) { const xx = x0 + x, yy = y0 + y; if (inside({ w, h }, xx, yy)) put(at(xx, yy), c); }
    }
    for (let k = 0; k < (rc.dust || 0); k++) blob('~', 3 + R.int(rc.dustSize || 6));
    const nRock = Math.round(w * h * (rc.rock || 0));
    for (let k = 0; k < nRock; k++) { const i = R.int(w * h); if (free(i)) put(i, '#'); }
    for (let k = 0; k < (rc.clusters || 0); k++) blob('#', 3 + R.int(4));
    const shade = [];
    for (let k = 0; k < (rc.shade || 0); k++) { const bw = 2 + R.int(4), bh = 2 + R.int(4), x0 = R.int(w - 1), y0 = R.int(h - 1); for (let y = y0; y < Math.min(h, y0 + bh); y++) for (let x = x0; x < Math.min(w, x0 + bw); x++) if (shade.indexOf(at(x, y)) < 0) shade.push(at(x, y)); }
    const devils = [];
    for (let k = 0; k < (rc.devils || 0); k++) {
      const bw = 1 + R.int(4), bh = 1 + R.int(3), x0 = 1 + R.int(Math.max(1, w - bw - 2)), y0 = R.int(Math.max(1, h - bh - 1)), path = [];
      if (R() < 0.35) { const vert = R() < 0.5, n = 3 + R.int(4); for (let a = 0; a < n; a++) path.push(vert ? [x0, clamp(y0 + a, 0, h - 1)] : [clamp(x0 + a, 0, w - 1), y0]); for (let a = n - 2; a > 0; a--) path.push(path[a]); }
      else { for (let x = x0; x < x0 + bw; x++) path.push([x, y0]); for (let y = y0; y < y0 + bh; y++) path.push([x0 + bw, y]); for (let x = x0 + bw; x > x0; x--) path.push([x, y0 + bh]); for (let y = y0 + bh; y > y0; y--) path.push([x0, y]); }
      const ok = path.filter(p => inside({ w, h }, p[0], p[1]));
      if (ok.length < 3) continue;
      ok.forEach(p => { const i = at(p[0], p[1]); if (isSolid(g[i])) g[i] = '.'; });
      devils.push([R.int(ok.length), ok.map(p => p[0] + ',' + p[1]).join(' ')]);
    }
    const vents = [];
    const spot = () => { for (let q = 0; q < 200; q++) { const i = R.int(w * h); if (free(i) && !keep.has(i)) return i; } return -1; };
    for (let k = 0; k < (rc.vents || 0); k++) { const i = spot(); if (i < 0) continue; g[i] = 'V'; vents.push([i % w, (i / w) | 0, 3 + R.int(3), R.int(5)]); }
    const place = (c, n) => { for (let k = 0; k < n; k++) { const i = spot(); if (i >= 0) g[i] = c; } };
    place('*', rc.samples || 0); place('x', rc.cores || 0);
    if (rc.repair) { place('p', 1); const i = spot(); if (i >= 0) g[i] = 'P'; }
    if (rc.tow) { const i = spot(); if (i >= 0) g[i] = 'T'; }
    if (rc.track) { let x = sx + 1, y = sy; for (let k = 0; k < rc.track; k++) { const d = R() < 0.5 ? 1 : (gy < y ? 0 : 2); x = clamp(x + DX[d] * (1 + R.int(2)), 0, w - 1); y = clamp(y + DY[d] * (1 + R.int(2)), 0, h - 1); const i = at(x, y); if (free(i) && !keep.has(i)) g[i] = ':'; } }
    g[at(sx, sy)] = '@'; g[at(gx, gy)] = 'G';
    const rows = []; for (let y = 0; y < h; y++) rows.push(g.slice(y * w, y * w + w).join(''));
    const raw = { map: rows.join('|'), d: [0, 1][R.int(2)], D: rc.D || 3, night: 0, devils, vents, shade, storm: rc.storm || null, relay: rc.relay || [] };
    // flip and turn for variety
    const t = R.int(8); return orient(raw, t);
  }
  // Mirror / rotate a raw site (t: 0..7)
  function orient(raw, t) {
    if (!t) return raw;
    const rows = raw.map.split('|'), h = rows.length, w = rows[0].length, tr = t & 4, fx = t & 1, fy = t & 2;
    const W = tr ? h : w, H = tr ? w : h;
    const to = (x, y) => { let a = x, b = y; if (fx) a = w - 1 - a; if (fy) b = h - 1 - b; return tr ? [b, a] : [a, b]; };
    const dmap = d => { let dx = DX[d], dy = DY[d]; if (fx) dx = -dx; if (fy) dy = -dy; if (tr) { const q = dx; dx = dy; dy = q; } return dy < 0 ? 0 : dx > 0 ? 1 : dy > 0 ? 2 : 3; };
    const g = Array.from({ length: H }, () => new Array(W).fill('.'));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let c = rows[y][x]; if (SLOPE[c] != null) c = '^>v<'[dmap(SLOPE[c])]; const p = to(x, y); g[p[1]][p[0]] = c; }
    const idx = i => { const p = to(i % w, (i / w) | 0); return p[1] * W + p[0]; };
    return Object.assign({}, raw, { map: g.map(r => r.join('')).join('|'), d: dmap(raw.d), shade: (raw.shade || []).map(idx), unk: (raw.unk || []).map(idx),
      devils: (raw.devils || []).map(v => [v[0], v[1].split(' ').map(p => { const q = p.split(','), z = to(+q[0], +q[1]); return z[0] + ',' + z[1]; }).join(' ')]),
      vents: (raw.vents || []).map(v => { const z = to(v[0], v[1]); return [z[0], z[1], v[2], v[3]]; }) });
  }
  // The recipes of the eight parts: part 1..8, i 0..7 (survey and daily use them too)
  function recipe(n, i) {
    const t = { target: 15 + 2 * n + 2 * i };
    const R = {
      1: () => Object.assign({ w: 9 + (i > 4), h: 10 + (i > 5), rock: 0.12 + i * 0.01, clusters: 1 + (i >> 1), samples: i === 3 || i === 6 ? 1 : i === 5 ? 2 : 0, min: 14 + i, max: 30 + i * 2, key: ['rock'] }, i === 7 ? { night: 6, shelter: 1 } : {}),
      2: () => ({ w: 9 + (i >> 1), h: 9 + (i >> 1), rock: 0.08, clusters: 1, dust: i === 1 ? 0 : 2 + (i >> 2), dustSize: 7, slopes: i === 1 ? 3 : i > 3 ? 1 + (i & 1) : 0, cores: i === 4 || i >= 6 ? 1 + (i === 7) : 0, min: 15 + i, max: 34 + i * 2, key: i === 1 ? ['slope'] : ['dust', 'slope'] }),
      3: () => ({ w: 9 + (i >> 1), h: 9 + (i >> 2), rock: 0.1, clusters: 1, devils: 1 + (i > 2) + (i > 5), dust: i > 3 ? 1 : 0, slopes: i > 4 ? 1 : 0, samples: i === 3 || i === 7 ? 1 : 0, min: 16 + i, max: 36 + i * 2, key: ['devils'] }),
      4: () => ({ w: 9 + (i >> 1), h: 10 + (i >> 2), rock: 0.11, clusters: 2, shade: 2 + (i > 3), repair: i === 2 || i === 5 || i === 7, devils: i > 4 ? 1 : 0, dust: i > 3 ? 1 : 0, night: i === 1 || i === 4 || i === 7 ? 8 : 0, min: 16 + i, max: 38 + i * 2, key: ['shade'], need: i === 2 || i === 5 || i === 7 ? [] : ['shade'] }),
      5: () => ({ w: 9 + (i >> 1), h: 10 + (i >> 2), rock: 0.12, clusters: 2, storm: [3 + (i & 1), 200, 3 + (i > 4), 1].concat(i > 5 ? [2] : []), D: i === 1 || i >= 4 ? 4 : 3, dust: i > 1 ? 1 : 0, slopes: i > 2 ? 1 : 0, devils: i > 5 ? 1 : 0, samples: i === 2 || i === 6 ? 1 : 0, min: 17 + i, max: 40 + i * 2, key: ['storm'] }),
      6: () => ({ w: 9 + (i >> 1), h: 10 + (i >> 2), base: ',', rock: 0.09, clusters: 1, crev: 1 + (i > 3), ice: true, iceField: i === 1 || i > 4 ? 2 : 0, tow: i === 2 || i === 4 || i === 6, dust: i > 5 ? 1 : 0, min: 17 + i, max: 40 + i * 2, key: ['ice'], need: i === 2 || i === 4 || i === 6 ? [] : ['ice'] }),
      7: () => ({ w: 10 + (i >> 1), h: 10 + (i >> 2), rock: 0.1, clusters: 2, track: i === 1 || i === 3 || i === 6 ? 6 : 0, vents: i === 2 || i === 4 || i === 7 ? 3 : i > 4 ? 1 : 0, relay: [[6, 12], [22, 30], [44, 54]], dust: i > 3 ? 1 : 0, slopes: 1, devils: i > 5 ? 1 : 0, min: 18 + i, max: 42 + i * 2, key: ['vents', 'rock'] }),
      8: () => ({ w: 11 + (i >> 1), h: 12 + (i >> 2), base: i > 1 ? ',' : '.', rock: 0.1, clusters: 2, dust: 1 + (i & 1), slopes: 1, devils: 1 + (i > 4), vents: i > 2 ? 1 : 0, crev: i > 1 ? 1 : 0, ice: true, shade: i > 3 ? 2 : 0, storm: i === 5 ? [6, 200, 4, 2] : null, D: i === 5 ? 4 : 3, samples: i === 1 || i === 6 ? 1 : 0, cores: i === 4 ? 1 : 0, night: i === 7 ? 9 : 0, min: 22 + i, max: 50 + i * 2, key: ['devils', 'ice', 'dust'] })
    };
    return Object.assign(R[clamp(n, 1, 8)](), t);
  }
  function neutral(raw, what) {
    const o = Object.assign({}, raw);
    if (what === 'dust') o.map = raw.map.replace(/~/g, '.');
    if (what === 'slope') o.map = raw.map.replace(/[\^><v]/g, '.');
    if (what === 'rock') o.map = raw.map.replace(/#/g, '.');
    if (what === 'ice') o.map = raw.map.replace(/i/g, 'X');
    if (what === 'vents') o.vents = [];
    if (what === 'devils') o.devils = [];
    if (what === 'shade') o.shade = [];
    if (what === 'storm') o.storm = null;
    return o;
  }
  // How good a made site is: the shortest way must need what the part is about. → { sol, m, delta, score } | null
  function judge(raw, rc) {
    const s = parse(raw), sol = solve(s, { max: 90, cap: 250000 });
    if (!sol || sol.t < rc.min || sol.t > rc.max) return null;
    const m = measure(s, sol.sol), deltas = {};
    let delta = 0;
    for (const k of rc.key) { const v = solve(parse(neutral(raw, k)), { max: 90, cap: 250000 }), dd = v ? Math.abs(v.t - sol.t) : 8; deltas[k] = dd; delta += Math.min(dd, 8); }
    const matters = k => deltas[k] || ((k === 'dust' || k === 'slope') && m.slides) || (k === 'devils' && (m.pushes || m.waits)) || (k === 'shade' && m.shade) || (k === 'ice' && m.cracks) || (k === 'storm' && m.waits);
    const need = rc.need || rc.key;
    if (need.length && !need.some(matters)) return null;
    if (rc.night) raw.night = sol.t + rc.night;
    const useful = m.slides + m.waits * 2 + m.pushes * 2 + m.cracks * 2;
    const score = -Math.abs(sol.t - (rc.target || 24)) * 1.3 + sol.t * 0.15 + delta * 3 + Math.min(useful, 10) * 1.5 + m.turnsLR * 0.4 - m.bumps * 2;
    return { sol, m, delta, score };
  }
  // Cells the orbiter could not make out: drifts, thin ice, some around them (and some anywhere from part 5 on)
  function unknowns(raw, seed, part) {
    const s = parse(raw), out = new Set(), R = rng(seed);
    s.g.forEach((c, i) => {
      if (c === '~' || c === 'i' || (part >= 5 && R() < 0.06 && c !== 'G')) {
        out.add(i);
        [-1, 1, -s.w, s.w].forEach(d => { const j = i + d; if (j >= 0 && j < s.g.length && R() < 0.45 && s.g[j] !== 'G' && Math.abs((j % s.w) - (i % s.w)) <= 1) out.add(j); });
      }
    });
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) out.delete(s.start + dx + dy * s.w);
    return [...out].sort((a, b) => a - b);
  }
  // The best of a few made sites, finished: → raw site with par and sol
  function pick(rc, seed, tries, part) {
    let best = null;
    for (let k = 0; k < tries; k++) { const r = make(rc, seed + ':' + k), j = judge(r, rc); if (j && (!best || j.score > best.score)) best = Object.assign({ raw: r }, j); }
    if (!best) return null;
    const raw = best.raw, s = parse(raw), pw = solvePower(s, { max: 120 });
    raw.unk = unknowns(raw, 'unk:' + seed, part || 1);
    if (rc.shelter) raw.shelter = 1;
    return Object.assign(raw, { par: [best.sol.t, pw ? Math.min(pw.p, best.sol.p) : best.sol.p], sol: best.sol.sol, score: +best.score.toFixed(1) });
  }

  // What the solution does: slides, waits, cracks, pushes … for the measure of a site
  function measure(s, sol) {
    let r = rover(s); r = stepWith(s, r, null); r = stepWith(s, r, null);
    const m = { turns: 0, slides: 0, waits: 0, cracks: 0, pushes: 0, shade: 0, bumps: 0, turnsLR: 0, cells: new Set() };
    for (const o of sol) {
      r = stepWith(s, r, o, true); m.turns++;
      if (o === 'H') m.waits++; if (o === 'L' || o === 'R') m.turnsLR++;
      r.ev.forEach(e => { if (e.k === 'slide') m.slides++; if (e.k === 'crack') m.cracks++; if (e.k === 'push') m.pushes++; if (e.k === 'bump') m.bumps++; });
      if (s.shade[r.y * s.w + r.x]) m.shade++;
      m.cells.add(r.y * s.w + r.x);
    }
    return m;
  }

  // =========================================================================
  // What is kept, on all devices: { at: next site to play, st: { id: [turns, power, medals] }, pf: { proof: 1 }, ch: { choice: value },
  //   seen: { beat: 1 }, pics: [[site, k-desc …]], end: { ending: 1 }, d: { day: turns }, sv: survey reached }
  // =========================================================================
  function clean(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const o = { at: clamp(Math.floor(raw.at) || 1, 1, 999), st: {}, pf: {}, ch: {}, seen: {}, pics: [], end: {}, d: {}, sv: clamp(Math.floor(raw.sv) || 1, 1, 9999) };
    Object.keys(raw.st || {}).forEach(k => { const v = raw.st[k]; if (/^[a-z0-9-]{1,24}$/.test(k) && Array.isArray(v) && v.length >= 3) o.st[k] = [Math.max(0, v[0] | 0), Math.max(0, v[1] | 0), clamp(v[2] | 0, 0, 3)]; });
    ['pf', 'seen', 'end'].forEach(f => Object.keys(raw[f] || {}).forEach(k => { if (/^[a-z0-9-]{1,32}$/.test(k) && raw[f][k]) o[f][k] = 1; }));
    Object.keys(raw.ch || {}).forEach(k => { const v = raw.ch[k]; if (/^[a-z0-9-]{1,24}$/.test(k) && typeof v === 'string' && v.length < 24) o.ch[k] = v; });
    (Array.isArray(raw.pics) ? raw.pics : []).forEach(p => { if (Array.isArray(p) && p.length === 7 && typeof p[0] === 'string' && p.slice(1).every(n => typeof n === 'number' && isFinite(n)) && o.pics.length < 120) o.pics.push(p.slice()); });
    Object.keys(raw.d || {}).forEach(d => { if (/^\d{4}-\d\d-\d\d$/.test(d) && raw.d[d] > 0) o.d[d] = raw.d[d] | 0; });
    return o;
  }
  function merge(a, b) {
    const o = clean(a), q = clean(b);
    o.at = Math.max(o.at, q.at); o.sv = Math.max(o.sv, q.sv);
    Object.keys(q.st).forEach(k => { const x = o.st[k], y = q.st[k]; o.st[k] = !x ? y : [Math.min(x[0], y[0]), Math.min(x[1], y[1]), Math.max(x[2], y[2])]; });
    ['pf', 'seen', 'end'].forEach(f => Object.assign(o[f], q[f]));
    Object.keys(q.ch).forEach(k => { if (!o.ch[k] || q.ch[k] < o.ch[k]) o.ch[k] = o.ch[k] && o.ch[k] < q.ch[k] ? o.ch[k] : q.ch[k]; });
    const key = p => p.join(','), have = new Set(o.pics.map(key));
    q.pics.forEach(p => { if (!have.has(key(p)) && o.pics.length < 120) { o.pics.push(p); have.add(key(p)); } });
    o.pics.sort((x, y) => (x.join(',') < y.join(',') ? -1 : 1));
    Object.keys(q.d).forEach(d => { o.d[d] = Math.min(o.d[d] || 1e9, q.d[d]); });
    return o;
  }

  const Rules = { linkStep, DX, DY, DIRS, SLOPE, NAMES, COST, isSolid, isFlat, parse, rover, clone, tile, act, world, stepWith, done, link, send, newest, arrives, frameLost, tauOf,
    solve, solvePower, sendsOf, play, sevenPath, sevenAt, sight, make, orient, measure, recipe, neutral, judge, unknowns, pick, rng, clamp, devilAt, ventOn, stormLost, relayOn, clean, merge, progStops, inside };
  if (NODE) { module.exports = Rules; return; }
})();
