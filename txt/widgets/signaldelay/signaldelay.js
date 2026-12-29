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
  // the battery for a site: a share above the least power, and never less than the shortest way needs with some to spare
  function battery(s, mult, plus) {
    let r = rover(s); r = stepWith(s, r, null); r = stepWith(s, r, null);
    for (const o of s.sol) r = stepWith(s, r, o);
    return Math.max(Math.ceil((s.par ? s.par[1] : r.used) * mult) + plus, r.used + plus);
  }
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
    if (!r.lost && r.t >= 1) world(s, r);                                    // the site starts at turn 1, whatever the delay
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

  // The old rover runs the same good line three turns ahead: where the shortest way stands at each clock turn, then straight on, off the map
  function sevenPath(s) {
    let r = rover(s); r = stepWith(s, r, null); r = stepWith(s, r, null);
    const cells = [s.start, s.start, s.start];
    let px = r.x, py = r.y, d = s.d;
    for (const o of s.sol) { r = stepWith(s, r, o); if (r.x !== px || r.y !== py) d = r.x > px ? 1 : r.x < px ? 3 : r.y > py ? 2 : 0; px = r.x; py = r.y; cells[r.t] = r.y * s.w + r.x; }
    for (let i = 1; i < cells.length; i++) if (cells[i] == null) cells[i] = cells[i - 1];
    let x = r.x, y = r.y;
    while (inside(s, x + DX[d], y + DY[d])) { x += DX[d]; y += DY[d]; cells.push(y * s.w + x); }
    cells.push(-1);
    return cells;
  }
  const sevenAt = (s, t) => (s.seven ? s.seven[clamp(t + 3, 0, s.seven.length - 1)] : -1);
  // which way the old rover faces at clock t: toward its next cell, or the way it came
  function sevenDir(s, t) {
    const L = s.seven, i = clamp(t + 3, 0, L.length - 1), c = L[i], dir = (a, b) => { const dx = b % s.w - a % s.w, dy = ((b / s.w) | 0) - ((a / s.w) | 0); return dx > 0 ? 1 : dx < 0 ? 3 : dy > 0 ? 2 : 0; };
    if (c < 0) return 0;
    for (let j = i + 1; j < L.length && L[j] >= 0; j++) if (L[j] !== c) return dir(c, L[j]);
    for (let j = i - 1; j >= 0; j--) if (L[j] !== c) return dir(L[j], c);
    return s.d;
  }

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
    solve, solvePower, sendsOf, play, sevenPath, sevenAt, sevenDir, battery, sight, make, orient, measure, recipe, neutral, judge, unknowns, pick, rng, clamp, devilAt, ventOn, stormLost, relayOn, clean, merge, progStops, inside };
  if (NODE) { module.exports = Rules; return; }
  // Loaded as a worker: make a site for the daily or the survey without stopping the page
  if (typeof window === 'undefined') {
    if (typeof self !== 'undefined') self.onmessage = e => { const q = e.data || {}; let raw = null; try { raw = pick(recipe(q.part, q.i), q.seed, q.tries || 24, q.part); } catch (x) { raw = null; } self.postMessage({ seed: q.seed, raw }); };
    return;
  }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // The page
  // =========================================================================
  Cade.loadCSS('signaldelay.css');
  const ID = 'signaldelay', BASE = './txt/widgets/signaldelay/';
  let WORKER_URL = null; try { WORKER_URL = Cade.asset('signaldelay.js'); } catch (e) { WORKER_URL = null; }
  let SITES = null, STORY = null;
  const BYID = {};
  const load = () => Promise.all([K.load(BASE + 'signaldelay-sites.js'), K.load(BASE + 'signaldelay-story.js')]).then(() => {
    SITES = window.__signaldelaySites; STORY = window.__signaldelayStory;
    SITES.forEach(x => { BYID[x.id] = x; });
  });
  function open() {
    if (SITES && STORY) return openNow();
    load().then(openNow, () => K.toast('Signal Delay could not load', 'error'));
  }

  // the console's own colors: a monitor, the same in both themes
  const BG = '#0c110f', BG2 = '#121a16', INK = '#d9ddcc', DIM = '#7f8c80', FAINT = 'rgba(190,205,185,.13)', AMBER = '#f2a93b', CYAN = '#79cfd4', RED = '#ee6a5b', ROSE = '#e48fb0', GREEN = '#9fd38a';
  const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  const GLYPH = { F: '↑', B: '↓', L: '⟲', R: '⟳', H: '·', A: 'A', D: 'D', M: '☼', C: '◐', P: '◎', X: '✕', G: '▸' };
  const ORDER = { F: 'Forward', B: 'Back', L: 'Turn left', R: 'Turn right', H: 'Hold', A: 'Arm', D: 'Drill', M: 'Lamp', C: 'Tilt camera', P: 'Ping', X: 'Abort', G: 'Program' };
  const RULE = { n: 'no stop', b: 'stop if blocked', f: 'stop if not flat' };
  const label = o => (o[0] === 'G' ? 'Drive ×' + o[1] + ', ' + RULE[o[2]] : ORDER[o[0]] || o);
  const short = o => (o[0] === 'G' ? '▸' + o[1] + o[2] : GLYPH[o] || o);
  const cellName = (s, i) => String.fromCharCode(65 + (i % s.w)) + (((i / s.w) | 0) + 1);
  const PARTS = ['First Light', 'The Dune Sea', 'Devil Country', 'The Shade Line', 'Storm', 'The Glass Fen', 'The Relay', 'The Bell'];
  // what may be ordered from which site on (the daily and the survey have everything)
  const FROM = { A: 3, C: 9, D: 13, P: 17, M: 25, G: 33, X: 33 };
  const DIFF = [{ name: 'Relaxed', mult: 1.8, plus: 8, d: 0 }, { name: 'Normal', mult: 1.35, plus: 5, d: 0 }, { name: 'Hard', mult: 1.12, plus: 2, d: 1 }];

  // =========================================================================
  // The camera: a heightfield seen from the rover, at low resolution, dithered to five grays.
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
  // view: { x, y, d, cam, lamp, t, r (map state), dark, mule: cell (draw the rover there), seven: cell, ruts: { cell: dir }, other: { cell: dir }, glow, k (grain) }
  // A frame is made in pieces, a few columns at a time, so that nothing holds the page up: job.run(ms) → true when done, job.out
  function renderJob(s, view) {
    const lum = new Float32Array(CW * CH), col = new Int32Array(CW * CH).fill(-1), sky = new Uint8Array(CW * CH);
    const r = view.r, ex = view.x + 0.5 - DX[view.d] * 0.3, ey = view.y + 0.5 - DY[view.d] * 0.3, ang = [-Math.PI / 2, 0, Math.PI / 2, Math.PI][view.d];
    const fwx = Math.cos(ang), fwy = Math.sin(ang), rtx = -fwy, rty = fwx, focal = (CW / 2) / Math.tan(FOV / 2), fv = focal * 0.9;
    const eyeH = view.cam ? 0.75 : 0.36, horizon = view.cam ? -CH * 0.55 : CH * 0.38, night = view.dark ? 0.14 : 1, cache = {};
    const tileAt = (cx, cy) => { const i = cy * s.w + cx; return cache[i] || (cache[i] = tile(s, r, i)); };
    const pebble = (wx, wy) => { const gx = Math.floor(wx * 3), gy = Math.floor(wy * 3), q = hash2(gx, gy); if (q < 0.86) return 0; const fx = wx * 3 - gx - 0.5, fy = wy * 3 - gy - 0.5, rr = (fx * fx + fy * fy) * 6; return Math.max(0, 1 - rr) * (q - 0.86) * 0.5; };
    const hAt = (wx, wy) => {
      const cx = Math.floor(wx), cy = Math.floor(wy);
      if (!inside(s, cx, cy)) { const out = Math.max(cx < 0 ? -cx : cx >= s.w ? cx - s.w + 1 : 0, cy < 0 ? -cy : cy >= s.h ? cy - s.h + 1 : 0); return vnoise(wx * 0.9, wy * 0.9) * 0.08 + Math.max(0, out - 2) * 0.1 * vnoise(wx * 0.3 + 5, wy * 0.3); }
      const c = tileAt(cx, cy), fx = wx - cx - 0.5, fy = wy - cy - 0.5, base = vnoise(wx * 1.3, wy * 1.3) * 0.06;
      if (c === '#') { const k = 0.6 + hash2(cx, cy) * 0.5, ox = (hash2(cy, cx) - 0.5) * 0.22, oy = (hash2(cx + 9, cy) - 0.5) * 0.22, r1 = ((fx - ox) * (fx - ox) + (fy - oy) * (fy - oy)) * 4.4, r2 = ((fx + ox) * (fx + ox) + (fy + oy * 0.5) * (fy + oy * 0.5)) * 7; return base + Math.max(Math.pow(Math.max(0, 1 - r1), 0.55) * 0.4 * k, Math.pow(Math.max(0, 1 - r2), 0.6) * 0.26 * k) + vnoise(wx * 3, wy * 3) * 0.04 * (r1 < 1 ? 1 : 0); }
      if (c === 'X') return Math.abs(fx) < 0.42 && Math.abs(fy) < 0.42 ? -3 : base;
      if (c === '~') return base + 0.04 + Math.sin((wx * 0.7 + wy) * 11 + vnoise(wx * 2, wy * 2) * 5) * 0.012;
      if (SLOPE[c] != null) { const d = SLOPE[c], along = DX[d] * fx + DY[d] * fy; let n = 0; while (n < 4 && inside(s, cx - DX[d] * (n + 1), cy - DY[d] * (n + 1)) && tileAt(cx - DX[d] * (n + 1), cy - DY[d] * (n + 1)) === c) n++; return base + (n + 0.5 - along) * 0.16; }
      if (c === 'V') return base - 0.06 * Math.max(0, 1 - (fx * fx + fy * fy) * 7);
      return base + pebble(wx, wy);
    };
    const SUN = [-0.62, -0.45, 0.5];
    const albedo = (wx, wy, h) => {
      const cx = Math.floor(wx), cy = Math.floor(wy);
      let a = 0.6;
      if (inside(s, cx, cy)) {
        const i = cy * s.w + cx, c = tileAt(cx, cy), fx = wx - cx - 0.5, fy = wy - cy - 0.5;
        a = c === '#' ? 0.62 : c === ',' ? 0.78 : c === 'i' ? 0.92 : c === '~' ? 0.8 : c === 'X' ? 0 : c === 'V' ? 0.35 : 0.6;
        if (c === 'i' && Math.abs(Math.sin(wx * 13 + wy * 7 + Math.sin(wy * 5) * 2)) < 0.07) a = 0.45;     // the cracks in thin ice
        const rut = (map, off) => { const d = map[i]; if (d == null) return 0; const across = d % 2 ? fy : fx; return Math.abs(Math.abs(across) - off) < 0.05 ? 1 : 0; };
        if (view.ruts && rut(view.ruts, 0.16)) a *= 0.6;
        if (view.other && rut(view.other, 0.31)) a *= 0.62;
        if (c === ':' && Math.abs(Math.abs(fx) - 0.22) < 0.05) a *= 0.6;
        if (s.shade[i] && !view.dark) a *= 0.32;
      }
      if (h < 0.1 && hAt(wx - SUN[0] * 0.3, wy - SUN[1] * 0.3) > h + 0.12) a *= 0.5;            // in the lee of a rock
      return a;
    };
    const ybufZ = new Float32Array(CW * 48);                                                    // for each column: how high the ground reached by each depth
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
          if (view.lamp) v += 0.75 * Math.max(0, 1 - z / 3.4) * Math.max(0, 1 - Math.abs(a) * 1.3) * Math.min(1, albedo(wx, wy, h) * 1.4);
          v = v * (1 - Math.min(0.5, z / 30)) + 0.16 * Math.min(0.5, z / 30);                  // the far haze
          if (h < -1) v = 0.02;
          for (let y = Math.max(0, sy); y < ybuf; y++) lum[y * CW + x] = v;
          ybuf = Math.max(0, sy);
        }
        while (zi < 48 && zi * 0.3 <= z) { ybufZ[x * 48 + zi] = ybuf; zi++; }
        z += 0.025 + z * 0.02;
      }
      while (zi < 48) { ybufZ[x * 48 + zi] = ybuf; zi++; }
      // far ridges, then the sky: the gas giant Oram low in the east-northeast, stars at night
      const az = Math.atan2(dyr, dxr), rh = 0.006 + 0.07 * Math.pow(vnoise(az * 3 + 10, 1), 2) + 0.025 * vnoise(az * 11, 2) + 0.008 * vnoise(az * 40, 3), ridge = horizon - rh * fv;
      for (let y = 0; y < ybuf; y++) {
        if (y >= ridge) { const q = (y - ridge) / Math.max(1, horizon - ridge); lum[y * CW + x] = (0.3 + 0.14 * vnoise(az * 25, y * 0.3) - q * 0.08) * (view.dark ? 0.25 : 1); continue; }
        const el = (horizon - y) / fv;
        let v = view.dark ? 0.02 : 0.02 + 0.16 * Math.exp(-Math.max(0, el) * 9);
        const oa = -0.32, oe = 0.11, da = ((az - oa + 3 * Math.PI) % (2 * Math.PI)) - Math.PI, dd = Math.hypot(da, el - oe), R0 = 0.15;
        if (dd < R0) { const band = Math.sin((el - oe) * 70 + Math.sin(da * 12) * 0.6) * 0.5 + 0.5, lit = clamp(0.55 - (da + (el - oe) * 0.4) / R0 * 0.8, 0, 1); v = 0.06 + (0.2 + band * 0.25) * (0.2 + lit * 1.1); }
        else if (hash2(x * 7 + 3, y * 13 + 1) > (view.dark ? 0.985 : 0.997)) v = 0.8;
        lum[y * CW + x] = v; sky[y * CW + x] = 2;
      }
    };
    const finish = () => {
    // things standing on the ground, far ones first
    const things = [];
    const put = (cx, cy, kind, o) => things.push(Object.assign({ wx: cx + 0.5, wy: cy + 0.5, kind }, o || {}));
    s.g.forEach((c, i) => { const cx = i % s.w, cy = (i / s.w) | 0, t2 = tileAt(cx, cy); if (t2 === 'P' || t2 === 'T' || t2 === 'L' || t2 === 'M' || t2 === 'G' || t2 === '*' || t2 === 'x' || t2 === 'p') put(cx, cy, t2); });
    s.vents.forEach(v => { if (ventOn(v, view.t)) put(v.c % s.w, (v.c / s.w) | 0, 'plume'); });
    s.devils.forEach(v => { const c = devilAt(v, view.t); put(c % s.w, (c / s.w) | 0, 'devil', { ph: view.t }); });
    if (view.seven >= 0) put(view.seven % s.w, (view.seven / s.w) | 0, 'rover', { amber: 1, face: view.sevenD || 0 });
    if (view.mule != null && view.mule >= 0) put(view.mule % s.w, (view.mule / s.w) | 0, 'rover', { amber: view.muleAmber ? 1 : 0, face: view.muleD || 0 });
    if (view.sled != null && view.sled >= 0) put(view.sled % s.w, (view.sled / s.w) | 0, 'T');
    things.forEach(t => { const vx = t.wx - ex, vy = t.wy - ey; t.z = vx * fwx + vy * fwy; t.l = vx * rtx + vy * rty; });
    things.filter(t => t.z > (t.kind === 'rover' ? 0.6 : 0.85) && t.z < 14).sort((a, b) => b.z - a.z).forEach(t => sprite(t));
    function sprite(t) {
      const sx = CW / 2 + (t.l / t.z) * focal, k = fv / t.z, base = horizon + (eyeH - hAt(t.wx, t.wy)) * k, zi = Math.min(47, Math.floor(t.z / 0.3));
      const step2 = 0.7 / Math.max(2, k);
      const dot = (u, v, val, c) => {                                                          // u, v in ground units around the thing; v up from the ground
        const px = Math.round(sx + u * k), py = Math.round(base - v * k);
        if (px < 0 || px >= CW || py < 0 || py >= CH || py >= ybufZ[px * 48 + zi]) return;
        lum[py * CW + px] = val * (view.dark ? 0.3 : 1) + (view.lamp ? 0.35 * Math.max(0, 1 - t.z / 3) : 0); sky[py * CW + px] = 0; if (c != null) col[py * CW + px] = c;
      };
      const box = (u0, v0, u1, v1, val, c) => { for (let v = v0; v < v1; v += step2) for (let u = u0; u < u1; u += step2) dot(u, v, val, c); };
      // a rover side-on or end-on, as it faces against the camera
      const side = t.face != null ? Math.abs(Math.sin(([-Math.PI / 2, 0, Math.PI / 2, Math.PI][t.face]) - ang)) > 0.5 : true, L2 = side ? 0.34 : 0.22;
      switch (t.kind) {
        case 'rover':
          box(-L2, 0.1, L2, 0.24, 0.62); box(-L2 - 0.02, 0.22, L2 + 0.02, 0.26, 0.92);
          if (side) { [-0.26, 0, 0.26].forEach(w => box(w - 0.07, 0, w + 0.07, 0.12, 0.08)); } else { box(-0.24, 0, -0.14, 0.12, 0.08); box(0.14, 0, 0.24, 0.12, 0.08); }
          box(-0.025, 0.26, 0.025, 0.5, 0.5); box(-0.09, 0.47, 0.09, 0.57, 0.78); box(-0.05, 0.5, 0.01, 0.54, 0.1);
          if (side) box(-L2, 0.27, -0.06, 0.3, 0.35);
          if (t.amber) { box(0.04, 0.5, 0.08, 0.545, 1, 0xf2a93b); box(L2 - 0.06, 0.15, L2 - 0.02, 0.19, 1, 0xf2a93b); }
          break;
        case 'devil':
          for (let v = 0; v < 1.7; v += step2 * 0.6) { const wdt = 0.06 + v * 0.2, sw = Math.sin(v * 4 + t.ph * 1.7) * 0.1; for (let u = -wdt; u < wdt; u += step2 * 0.8) if (hash2(Math.round((u + sw) * 30 + t.ph * 7) + Math.round(v * 30) * 9, t.ph) > 0.42) dot(u + sw, v, 0.55 + 0.3 * Math.abs(u / wdt)); }
          break;
        case 'plume': for (let v = 0; v < 2.4; v += step2 * 0.6) { const wdt = 0.05 + v * 0.14; for (let u = -wdt; u < wdt; u += step2) if (hash2(Math.round(u * 50), Math.round(v * 50)) > 0.3) dot(u, v, 0.95); } break;
        case 'P': box(-0.015, 0, 0.015, 0.42, 0.6); box(-0.2, 0, -0.17, 0.26, 0.45); box(0.17, 0, 0.2, 0.26, 0.45); box(-0.24, 0.4, 0.24, 0.45, 0.85); box(-0.08, 0.45, 0.08, 0.58, 0.8); break;
        case 'T': box(-0.3, 0.04, 0.3, 0.17, 0.66); box(-0.34, 0, 0.34, 0.035, 0.3); box(-0.22, 0.17, 0.22, 0.24, 0.85); break;
        case 'L': box(-0.38, 0.18, 0.38, 0.5, 0.62); box(-0.44, 0, -0.37, 0.22, 0.4); box(0.37, 0, 0.44, 0.22, 0.4); box(-0.48, 0.5, 0.48, 0.55, 0.85); break;
        case 'M': box(-0.025, 0, 0.025, 1.3, 0.66); box(-0.22, 1.15, 0.22, 1.2, 0.85); box(-0.15, 0.9, 0.15, 0.94, 0.7); break;
        case 'G': box(-0.012, 0, 0.012, 0.75, 0.95); box(0.012, 0.58, 0.2, 0.74, 0.82); break;
        case '*': box(-0.1, 0, 0.1, 0.08, 0.92); break;
        case 'x': box(-0.012, 0, 0.012, 0.35, 0.85); box(0.012, 0.26, 0.1, 0.35, 0.95); break;
        case 'p': box(-0.09, 0, 0.09, 0.12, 0.78); box(-0.04, 0.12, 0.04, 0.17, 0.92); break;
      }
    }
    if (view.glint) { const gx = Math.round(CW * 0.71), gy = Math.round(horizon - 3); [[0, 0], [1, 0]].forEach(([a, b2]) => { const i = (gy + b2) * CW + gx + a; if (i >= 0 && i < lum.length) { col[i] = 0xf2a93b; } }); }
    if (view.glow) for (let i = 0; i < lum.length; i++) { const x = i % CW, y = (i / CW) | 0; const dd = Math.hypot((x - CW * 0.55) / 46, (y - horizon - 9) / 5); if (dd < 1 && !sky[i] && hash2(x, y) > dd * 0.7) col[i] = 0x55c6c0; }
    return { lum, col, sky, k: view.k || 0 };
    };
    let x = 0;
    const clock = typeof performance !== 'undefined' ? () => performance.now() : () => Date.now();
    const job = { out: null, run(ms) {
      if (job.out) return true;
      const t0 = clock();
      while (x < CW) { column(x++); if ((x & 7) === 0 && clock() - t0 > ms) return false; }
      job.out = finish(); return true;
    } };
    return job;
  }
  function renderFrame(s, view) { const j = renderJob(s, view); j.run(1e9); return j.out; }
  // the low frame into an image: grain, dither, five grays, the odd colored pixel
  function develop(img, f) {
    const d = img.data, R2 = rng('grain:' + f.k);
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
  // A frame in words (captions): what stands where, from the rover's eyes
  function describe(s, r, cells, extra) {
    const out = [], here = r.y * s.w + r.x, seen = {};
    const rel = i => { const dx = (i % s.w) - r.x, dy = ((i / s.w) | 0) - r.y, f = dx * DX[r.d] + dy * DY[r.d], l = dx * DX[(r.d + 1) % 4] + dy * DY[(r.d + 1) % 4]; return { f, l, d: Math.abs(f) + Math.abs(l) }; };
    const word = { '#': 'rock', '~': 'dust drift', X: 'crevasse', i: 'thin ice', V: 'vent', G: 'the waypoint', '*': 'a sample', x: 'a core site', p: 'a spare part', P: 'the old probe', T: 'the sled', ':': 'old tracks', '^': 'slope', '>': 'slope', v: 'slope', '<': 'slope' };
    cells.filter(i => i !== here).map(i => ({ i, c: tile(s, r, i), q: rel(i) })).filter(x => word[x.c]).sort((a, b) => a.q.d - b.q.d).forEach(x => {
      if (seen[word[x.c]] || out.length >= 3) return; seen[word[x.c]] = 1;
      const where = x.q.f > 0 && Math.abs(x.q.l) <= x.q.f / 2 ? x.q.f + ' ahead' : x.q.l < 0 ? 'left' : x.q.l > 0 ? 'right' : 'behind';
      out.push(word[x.c] + ' ' + where);
    });
    (extra || []).forEach(e => out.unshift(e));
    return out.length ? out.join(' · ') : 'open ground';
  }

  // =========================================================================
  // The widget
  // =========================================================================
  const HELP = `<p>You drive <b>Mule</b> across a far moon. Every order takes <b>three turns</b> to arrive; every picture is three turns old.</p>
    <p>Queue orders with the buttons, then <b>Send</b>: one goes out each turn. With nothing queued, Send holds for a turn.</p>
    <p>The map shows the last <b>confirmed</b> position and its time. Gray tags on the line are orders still on their way; faded ones were carried out but not seen yet.</p>
    <p>The dashed ghost is the console’s reckoning: where Mule must be now, and where your queue takes it. It assumes flat ground where nothing was seen.</p>
    <p>Dust and slopes slide you. Thin ice breaks behind you. Devils push. Vents erupt on a cycle. Shade and the lamp cost power.</p>
    <p>Tap the map to read a cell; tap the picture to look closer and keep it.</p>
    <p>Keys: arrows drive, <kbd>Enter</kbd> sends, <kbd>Backspace</kbd> takes back, <kbd>H</kbd> hold, <kbd>A</kbd> arm, <kbd>D</kbd> drill, <kbd>P</kbd> ping, <kbd>L</kbd> lamp, <kbd>C</kbd> camera.</p>`;

  function openNow() {
    const P = K.prefs(ID, { help: 2, diff: 1, big: 0, cap: 0, hum: 0, speed: 1, left: 0, game: null, miss: {}, made: {} });
    let G = null, sending = false, stopAsked = false, confirming = false, anim = 0, telling = false;
    const F = K.panel({
      id: ID, title: '🤖 Signal Delay', game: true, sound: true, size: [1000, 720], cls: P.big ? 'sd-big' : '',
      html: `
        <div class="sd-tapebox"><canvas class="sd-tape" role="img" aria-label="The link"></canvas></div>
        <div class="sd-cambox"><canvas class="sd-cam" role="img" aria-label="Camera"></canvas><div class="sd-cap" hidden></div></div>
        <div class="sd-feed" aria-label="What came down the line"></div>
        <div class="sd-mapbox"><canvas class="sd-map ck-hold" role="img" aria-label="Map"></canvas><div class="sd-info" aria-live="polite"></div></div>
        <div class="sd-q"><div class="sd-chips"></div><button class="sd-del" data-act="del" aria-label="Take back the last order">${K.icon('undo')}</button></div>
        <div class="ck-bar sd-bar">
          <button class="ck-tool" data-act="L"><span class="sd-g">⟲</span>Left</button>
          <button class="ck-tool" data-act="F"><span class="sd-g">↑</span>Fwd</button>
          <button class="ck-tool" data-act="R"><span class="sd-g">⟳</span>Right</button>
          <button class="ck-tool" data-act="B"><span class="sd-g">↓</span>Back</button>
          <button class="ck-tool" data-act="tools">${K.icon('grid')}Tools</button>
          <button class="ck-tool go" data-act="send"><span class="sd-g">▶</span><span class="sd-sl">Send</span></button>
        </div>`,
      head: [{ id: 'sites', icon: 'route', title: 'Sites', run: () => sitesSheet() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: 'Mission map', icon: 'globe', run: () => missionMap() },
        { label: 'Log', icon: 'book', run: () => logSheet() },
        { label: 'Pictures', icon: 'image', run: () => album() },
        { label: 'Casebook', icon: 'search', run: () => casebook() },
        '-',
        G && G.mode !== 'site' ? { label: 'Back to the mission', icon: 'left', run: () => startSite(missionId()) } : { label: D.state.d[K.dayKey()] ? 'Daily site: done' : 'Daily site', icon: 'calendar', run: () => startMade('day', K.dayKey()) },
        { label: 'Survey (endless) · ' + D.state.sv, icon: 'compass', run: () => startMade('sv', D.state.sv) },
        { label: 'Restart this site', icon: 'restart', run: () => restart() }],
      help: HELP,
      layout, save, back: () => (G && G.queue.length ? (unqueue(), true) : false),
      keys(k) {
        const map = { ArrowUp: 'F', ArrowDown: 'B', ArrowLeft: 'L', ArrowRight: 'R', h: 'H', w: 'H', a: 'A', d: 'D', l: 'M', c: 'C', p: 'P', x: 'X' };
        if (map[k]) { order(map[k]); return true; }
        if (k === 'Enter' || k === ' ') { sendAll(); return true; }
        if (k === 'Backspace' || k === 'undo') { unqueue(); return true; }
        if (k === 'r') { restart(); return true; }
        if (k === 'm') { missionMap(); return true; }
        if (k === 'j') { logSheet(); return true; }
        if (k === 'g') { programSheet(); return true; }
        return false;
      },
      close() { hum(false); if (worker) try { worker.terminate(); } catch (e) {} }
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean, merge }), () => { if (!sending) draw(); });
    const TC = F.canvas(F.q('.sd-tape')), CC = F.canvas(F.q('.sd-cam')), MC = F.canvas(F.q('.sd-map'));
    const L = F.loop(step, false);
    let worker = null;
    const big = () => (P.big ? 1.18 : 1);

    // ---- which site
    const missionId = () => { const n = clamp(D.state.at, 1, SITES.length); return SITES[n - 1].id; };
    const siteNo = id => (BYID[id] ? BYID[id].n : 99);
    const unlocked = (o, mode) => mode !== 'site' || siteNo(G ? G.id : '') >= FROM[o[0]] || !FROM[o[0]];
    function rawOf(id) { if (BYID[id]) return BYID[id]; const m = P.made[id]; return m || null; }
    function Deff(raw) { return (raw.D || 3) + DIFF[P.diff].d; }
    function budgetOf2(raw, s) { const d = DIFF[P.diff]; return battery(s || parse(raw), d.mult, d.plus); }

    // ---- a game on a site. sends: what was sent already (to go on where it was left)
    function startSite(id, was) {
      const raw = rawOf(id);
      if (!raw) { startSite(missionId()); return; }
      if (sending) stopSending();
      F.unsheet(); confirming = false;
      const s = parse(raw);
      s.budget = budgetOf2(raw, s);
      const mode = BYID[id] ? 'site' : /^day-/.test(id) ? 'daily' : 'survey';
      G = { id, raw, s, mode, run: link(s, Deff(raw)), queue: [], marks: [], known: new Uint8Array(s.w * s.h), seenK: new Set(), own: [], devSeen: {}, other: {}, ruts: {}, sevenSeen: -1, last: 0, over: '', info: -1, frame: null, prev: null, dev: 1, shown: {}, pinged: {}, cue: 0 };
      s.g.forEach((c, i) => { G.known[i] = s.unk[i] ? 0 : 1; });
      if (was && Array.isArray(was.sends)) { for (const o of was.sends) { if (typeof o !== 'string' || !o) break; send(G.run, o); } if (Array.isArray(was.queue)) G.queue = was.queue.filter(o => typeof o === 'string').slice(0, 30); if (Array.isArray(was.marks)) G.marks = was.marks.filter(i => i >= 0 && i < s.g.length).slice(0, 40); }
      look(true);
      layout(); hud(); save();
      if (!was) intro();
      coachNow();
    }
    function restart() {
      if (!G) return;
      const was = { sends: G.run.sent.slice(), queue: G.queue.slice(), marks: G.marks.slice() }, id = G.id;
      startSite(id, null);
      if (was.sends.length) F.snack('Site restarted', 'Undo', () => startSite(id, was));
    }
    function save() { if (G) P.set('game', { id: G.id, sends: G.run.sent.slice(), queue: G.queue.slice(), marks: G.marks.slice() }); }

    // ---- made sites: the daily and the survey come from the site maker, in a worker
    function startMade(kind, key) {
      const id = kind === 'day' ? 'day-' + key : 'sv-' + key;
      if (rawOf(id)) { startSite(id); return; }
      const R2 = rng(id), part = kind === 'day' ? 2 + R2.int(7) : 1 + ((key - 1) % 8), i = kind === 'day' ? 2 + R2.int(3) : Math.min(5, 1 + Math.floor((key - 1) / 8));
      F.flash('Plotting a site…', 2500);
      const got = raw => {
        if (!raw) { F.flash('No site came out of that. Try again.', 2000); return; }
        raw.id = id; raw.name = kind === 'day' ? 'Daily · ' + new Date(key + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Survey ' + key; raw.part = part;
        const made = {}; Object.keys(P.made).filter(k => k !== id && (/^sv-/.test(k) ? k === 'sv-' + D.state.sv : k === 'day-' + K.dayKey())).forEach(k => { made[k] = P.made[k]; });
        made[id] = raw; P.set('made', made);
        F.flash(raw.name, 700); startSite(id);
      };
      const q = { part, i, seed: 'signaldelay:' + id, tries: 16 };
      try {
        if (!WORKER_URL) throw new Error('no worker');
        if (!worker) worker = new Worker(WORKER_URL);
        worker.onmessage = e => { if (F.open && e.data && e.data.seed === q.seed) got(e.data.raw); };
        worker.onerror = () => { worker = null; F.later(() => got(pick(recipe(part, 1), q.seed, 4, part)), 30); };
        worker.postMessage(q);
      } catch (e) { F.later(() => got(pick(recipe(part, 1), q.seed, 4, part)), 30); }
    }

    // ---- what has come down the line: pictures, telemetry
    const darkAt = t => !!(G.s.night && t >= G.s.night - 4);
    function look(quiet) {
      const run = G.run, s = G.s;
      let fresh = false;
      for (let k = 0; k <= run.c; k++) {
        if (G.seenK.has(k) || arrives(run, k) > run.c || frameLost(run, k)) continue;
        G.seenK.add(k); fresh = true;
        const r = run.hist[k], t = r.t, cells = sight(s, r, darkAt(t));
        cells.forEach(i => { G.known[i] = 1; });
        G.own.push({ k, c: r.y * s.w + r.x, d: r.d });
        s.devils.forEach((v, j) => { if (cells.indexOf(devilAt(v, t)) >= 0) G.devSeen[j] = Math.max(G.devSeen[j] || 0, k + 1); });
        if (s.seven) { const at = sevenAt(s, t); if (at >= 0 && cells.indexOf(at) >= 0) { G.sevenSeen = k; if (!quiet) trigger('see7'); } for (let q = 0; q < t + 3 && q < s.seven.length; q++) { const c = s.seven[q]; let nx = q + 1; while (nx < s.seven.length - 1 && s.seven[nx] === c) nx++; if (c >= 0 && nx <= t + 3 && s.seven[nx] !== c && cells.indexOf(c) >= 0 && G.other[c] == null) G.other[c] = dirBetween(s, c, s.seven[nx]); } }
        if (r.ev && r.ev.some(e => e.k === 'ping')) {
          G.pinged[k] = 1;
          for (let i = 0; i < s.g.length; i++) { const dx = i % s.w - r.x, dy = ((i / s.w) | 0) - r.y; if (dx * dx + dy * dy > 36) continue; const c = tile(s, r, i); if (isSolid(c) || c === 'X' || c === 'V') G.known[i] = 1; }
          s.devils.forEach((v, j) => { const c = devilAt(v, t), dx = c % s.w - r.x, dy = ((c / s.w) | 0) - r.y; if (dx * dx + dy * dy <= 36) G.devSeen[j] = Math.max(G.devSeen[j] || 0, k + 1); });
          if (s.seven) { const at = sevenAt(s, t), dx = at % s.w - r.x, dy = ((at / s.w) | 0) - r.y; if (at >= 0 && dx * dx + dy * dy <= 36) { G.sevenSeen = k; if (!quiet) trigger('see7'); } }
        }
      }
      const k = newest(run);
      if (k !== G.last || !G.frame) {
        G.last = k;
        // own ruts on the ground, from what is confirmed
        G.ruts = {}; for (let q = 1; q <= k; q++) { const a = run.hist[q - 1], b = run.hist[q], ca = a.y * s.w + a.x, cb = b.y * s.w + b.x; if (ca !== cb) { G.ruts[ca] = G.ruts[ca] == null ? dirBetween(s, ca, cb) : G.ruts[ca]; G.ruts[cb] = dirBetween(s, ca, cb); } }
        if (G.frame && !G.frame.ready) readyNow(G.frame);
        G.prev = G.frame; G.frame = frameOf(k); G.frame.quiet = !!(quiet || K.still()); G.dev = 1; L.start();
        if (!quiet) { snd('frame'); if (run.hist[k].ev && run.hist[k].ev.some(e => e.k === 'do' && /[FB]/.test(e.o) || e.k === 'prog' || e.k === 'push')) snd('motor'); }
      }
      if (fresh && !quiet) anim = 1;
      const r = run.hist[k];
      if (!G.over && r.won) { G.over = 'won'; F.later(finish, K.still() ? 60 : 700); }
      else if (!G.over && r.lost) { G.over = 'lost'; snd('lost'); F.later(lostSheet, K.still() ? 60 : 900); }
    }
    function dirBetween(s, a, b) { if (b == null || b < 0) return 0; const dx = b % s.w - a % s.w, dy = ((b / s.w) | 0) - ((a / s.w) | 0); return dx > 0 ? 1 : dx < 0 ? 3 : dy > 0 ? 2 : 0; }
    function frameOf(k) {
      const run = G.run, s = G.s, r = run.hist[k], t = r.t;
      const job = renderJob(s, { x: r.x, y: r.y, d: r.d, cam: r.cam, lamp: r.lamp, t, r, dark: darkAt(t), seven: s.seven ? sevenAt(s, t) : -1, sevenD: s.seven ? sevenDir(s, t) : 0, sled: r.sled, ruts: Object.assign({}, G.ruts), other: s.seven ? Object.assign({}, G.other) : null, k: G.id + k });
      const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
      const cells = sight(s, r, darkAt(t)), extra = [];
      if (s.seven && cells.indexOf(sevenAt(s, t)) >= 0) extra.push('a second rover');
      s.devils.forEach(v => { if (cells.indexOf(devilAt(v, t)) >= 0 && extra.indexOf('a dust devil') < 0) extra.push('a dust devil'); });
      return { k, t, cv, job, ready: false, cap: describe(s, r, cells, extra), lost: r.lost, won: r.won };
    }
    // a few columns of the newest picture per animation frame; → true while there is more to do
    function pump(ms) {
      const f = G && G.frame; if (!f || f.ready) return false;
      if (!f.job.run(ms)) return true;
      const g = f.cv.getContext('2d'); g.putImageData(develop(g.createImageData(CW, CH), f.job.out), 0, 0);
      f.ready = true; f.job = null; G.dev = f.quiet ? 1 : 0; drawCam();
      return G.dev < 1;
    }
    const readyNow = f => { if (f && !f.ready) { const was = G.frame; G.frame = f; pump(1e9); G.frame = was; } return f; };

    // ---- the console's reckoning: from the last picture, the orders on the way and the queue, on the ground as far as it is known
    function believed() {
      const s = G.s, b = Object.assign({}, s);
      b.g = s.g.map((c, i) => (G.known[i] ? c : c === 'G' ? 'G' : '.'));
      b.devils = s.devils.filter((v, j) => G.devSeen[j]);
      b.itemAt = {}; b.items = []; s.items.forEach((it, j) => { b.items.push(G.known[it.c] ? it : { c: it.c, k: '*' }); b.itemAt[it.c] = j; });
      return b;
    }
    function reckon() {
      const run = G.run, s = G.s, k = G.last, b = believed();
      let r = clone(run.hist[k]); const inbox = run.ibx[k].slice(), path = [{ k, x: r.x, y: r.y, d: r.d, lost: r.lost }];
      const end = run.c + run.D - 1 + G.queue.length;
      let now = null;
      for (let j = k + 1; j <= end; j++) {
        const st = j - run.D, p = st < 0 ? null : st < run.sent.length ? run.sent[st] : G.queue[st - run.sent.length] || null;
        r = linkStep(b, r, inbox, p, st >= 0 && stormLost(s, st + 3));
        path.push({ k: j, x: r.x, y: r.y, d: r.d, lost: r.lost, won: r.won, used: r.used });
        if (j === run.c) now = path[path.length - 1];
        if (r.lost) break;
      }
      if (!now) now = path[path.length - 1];
      return { path, now, end: path[path.length - 1] };
    }

    // ---- orders
    function order(o) {
      if (!G || G.over || confirming || telling) return;
      if (!unlocked(o, G.mode)) return;
      if (G.queue.length >= 24) { F.flash('The queue is full', 900); return; }
      G.queue.push(o); F.play('tap', { up: 3 }); F.buzz(5);
      chips(); drawMap(); save(); coachNow();
    }
    function unqueue(i) {
      if (!G || !G.queue.length) return;
      if (i == null) i = G.queue.length - 1;
      G.queue.splice(i, 1); F.play('slide'); chips(); drawMap(); save();
    }
    function sendOne() {
      const o = G.queue.length ? G.queue.shift() : 'H';
      send(G.run, o); snd('chirp');
      look(false);
      chips(); hud(); anim = 1; L.start();
      trigger('t');
      coachNow(); save();
    }
    function sendAll() {
      if (!G || G.over || confirming || telling) return;
      if (sending) { stopAsked = true; return; }
      sending = true; stopAsked = false; hud();
      const tick = () => {
        if (!F.open || !G) return;
        if (G.over || telling) { stopSending(); return; }
        sendOne();
        if (G.run.hist[G.run.c].won && !G.over) { stopSending(); awaitConfirm(); return; }
        if (!G.queue.length || stopAsked || G.over) { stopSending(); return; }
        F.later(tick, turnMs());
      };
      tick();
    }
    function stopSending() { sending = false; stopAsked = false; hud(); }
    const turnMs = () => (K.still() ? 120 : P.speed ? 300 : 560);
    // Mule is through: wait for the picture that says so
    function awaitConfirm() {
      if (confirming || G.over) return;
      confirming = true; hud(); F.flash('Waiting for confirmation', 1200, 0.3);
      const tick = () => { if (!F.open || !G || G.over) { confirming = false; hud(); return; } sendOne(); if (!G.over) F.later(tick, K.still() ? 60 : 230); else { confirming = false; hud(); } };
      F.later(tick, 200);
    }

    F.acts({
      F: () => order('F'), B: () => order('B'), L: () => order('L'), R: () => order('R'),
      send: () => sendAll(), del: () => unqueue(),
      tools: b => {
        if (!G) return;
        const it = (o, icon) => (unlocked(o, G.mode) ? { label: label(o) + '  ' + short(o), icon, run: () => order(o) } : null);
        F.menu(b, [it('H', 'pause'), it('A', 'hand'), it('D', 'target'), it('P', 'scan'), it('M', 'sun'), it('C', 'camera'),
          unlocked('G', G.mode) ? { label: 'Program…', icon: 'list', run: () => programSheet() } : null, it('X', 'x'), '-',
          { label: 'Pencil on the map', icon: 'edit', on: !!G.pencil, run: () => { G.pencil = !G.pencil; F.flash(G.pencil ? 'Tap cells to mark a route' : 'Pencil away', 1000); drawMap(); } },
          G.marks.length ? { label: 'Rub out the pencil', icon: 'trash', run: () => { G.marks = []; save(); drawMap(); } } : null]);
      }
    });
    function programSheet() {
      if (!G || !unlocked('G', G.mode)) return;
      let n = 4, rule = 'f';
      const sh = F.sheet({ title: 'Program', html: '<div class="sd-prog"><div class="ck-k">Drive forward</div><div class="sd-n"></div><div class="ck-k">Stop</div><div class="sd-r"></div><p class="ck-p sd-pv"></p></div>',
        buttons: [{ label: 'Cancel' }, { label: 'Queue it', go: true, run: () => { order('G' + n + rule); } }] });
      const pv = () => { sh.q('.sd-pv').textContent = 'One packet: Mule drives up to ' + n + ' cells and checks the ground itself before each one.'; };
      sh.q('.sd-n').append(K.stepper({ value: n, min: 2, max: 8, step: 1, show: v => '× ' + v, onChange: v => { n = v; pv(); } }));
      sh.q('.sd-r').append(K.seg({ options: [['n', 'Never'], ['b', 'If blocked'], ['f', 'If not flat']], value: rule, onChange: v => { rule = v; pv(); } }));
      pv();
    }

    // ---- the queue as chips (tap one to take it out)
    function chips() {
      const box = F.q('.sd-chips');
      if (!G) return;
      box.innerHTML = G.queue.length ? G.queue.map((o, i) => `<button class="sd-chip" data-i="${i}" aria-label="${K.esc(label(o))}: take out">${K.esc(short(o))}</button>`).join('') : `<span class="sd-empty">${G.over ? '' : sending ? '' : 'Queue orders, then Send'}</span>`;
      F.q('.sd-del').disabled = !G.queue.length;
      const last = box.lastElementChild; if (last && last.scrollIntoView && G.queue.length > 6) box.scrollLeft = box.scrollWidth;
    }
    F.on(F.q('.sd-chips'), 'click', e => { const b = e.target.closest('[data-i]'); if (b) unqueue(+b.dataset.i); });

    function hud() {
      if (!G) return;
      const sl = F.q('.sd-sl'), btn = F.q('[data-act="send"]');
      sl.textContent = sending ? 'Stop' : confirming ? '…' : G.queue.length ? 'Send' : 'Hold';
      btn.querySelector('.sd-g').textContent = sending ? '■' : G.queue.length ? '▶' : '·';
      btn.disabled = !!G.over || confirming || telling;
      ['F', 'B', 'L', 'R', 'tools'].forEach(a => { F.q('[data-act="' + a + '"]').disabled = !!G.over || confirming; });
      F.panel.querySelector('.cade-panel-title') && (F.panel.querySelector('.cade-panel-title').textContent = '🤖 ' + (G.mode === 'site' ? G.raw.n + ' · ' + G.raw.name : G.raw.name));
      chips(); drawTape(); drawCam(); drawMap();
    }

    // ---- story
    const cast = who => (STORY.cast[who] || { name: who, role: '' });
    const fits = b => !b.if || Object.keys(b.if).every(k => (b.if[k] === '*' ? !!D.state.ch[k] : String(b.if[k]).split('|').indexOf(D.state.ch[k] || '-') >= 0)) && (!b.ifp || proofs() >= b.ifp) && (!b.ifnp || proofs() < b.ifnp);
    const proofs = () => Object.keys(D.state.pf).length;
    function beats(id, at) { return STORY.beats.filter(b => b.site === id && b.at === at && fits(b)); }
    function intro() { if (G.mode !== 'site') return; const list = beats(G.id, 'in').filter(b => !D.state.seen[b.id]); if (list.length) tell(list); }
    function trigger(kind) {
      if (!G || G.mode !== 'site') return;
      const list = STORY.beats.filter(b => b.site === G.id && !D.state.seen[b.id] && !G.shown[b.id] && fits(b) && (kind === 'see7' ? b.at === 'see7' : /^t\d+$/.test(b.at) && G.run.c >= +b.at.slice(1)));
      // telemetry while driving comes in as a line that doesn't stop the sending; the rest is a card
      const quiet = list.filter(b => b.kind === 'tel' && kind !== 'see7'), loud = list.filter(b => quiet.indexOf(b) < 0);
      quiet.forEach(b => { G.shown[b.id] = 1; D.state.seen[b.id] = 1; D.save(); F.snack(cast(b.who).name + ': ' + b.text.split('\n')[0], 'Read', () => readBeat(b)); F.play('tick'); });
      if (loud.length) { if (sending) stopAsked = true; tell(loud); }
    }
    // cards one after the other; a choice holds until it is made
    function tell(list, then) {
      list = list.slice();
      if (!list.length) { if (then) then(); return; }
      telling = true; hud();
      const b = list.shift();
      G && (G.shown[b.id] = 1);
      D.state.seen[b.id] = 1;
      if (b.pic && BYID[b.site]) keepPic([b.site].concat(b.pic));
      D.save();
      const who = cast(b.who), stamp = b.stamp || '';
      const html = `<div class="sd-card sd-${b.kind || 'log'}"><div class="sd-from"><b>${K.esc(KIND[b.kind] || 'LOG')}</b><span>${K.esc(who.name)}${who.role ? ' · ' + K.esc(who.role) : ''}${stamp ? ' · ' + K.esc(stamp) : ''}</span></div>${b.pic ? '<canvas class="sd-pic"></canvas>' : ''}<div class="sd-text">${b.text.split('\n').map(p => '<p>' + K.esc(p) + '</p>').join('')}</div></div>`;
      const next = () => { telling = false; hud(); tell(list, then); };
      let picked = null;
      const opts = b.choice ? STORY.choices[b.choice].opts.filter(o => !o[2] || proofs() >= o[2]) : null;
      const sh = F.sheet({ title: PARTS[(b.part || partOf(b.site)) - 1] || '', html, stay: !!opts, cls: 'sd-story',
        buttons: opts ? opts.map(o => ({ label: o[1], go: o === opts[opts.length - 1] && false, run: () => { picked = o[0]; } }))
          : [{ label: 'Skip', run: () => { list.forEach(x => { D.state.seen[x.id] = 1; if (x.pic && BYID[x.site]) keepPic([x.site].concat(x.pic)); }); D.save(); list = []; } }, { label: list.length ? 'Next' : 'Go on', go: true }],
        closed: () => { if (opts && picked) { D.state.ch[b.choice] = picked; D.save(); F.flash('Logged', 900); } next(); } });
      if (b.pic) { const cv = sh.q('.sd-pic'); drawPic(cv, [b.site].concat(b.pic)); }
      F.play('card');
    }
    const KIND = { log: 'SHIFT LOG', mail: 'MAIL', memo: 'OUTREACH', tel: 'TELEMETRY', frame: 'FRAME', print: 'PRINTOUT', end: 'END OF MISSION' };
    const partOf = id => (BYID[id] ? BYID[id].part : 1);

    // ---- the end of a site
    function finish() {
      if (!G || G.over !== 'won') return;
      const run = G.run, s = G.s, raw = G.raw, kw = run.hist.findIndex(r => r.won), rw = run.hist[kw];
      const t = rw.t, used = rw.used, tm = t <= raw.par[0] + 2 + Math.round(raw.par[0] * 0.1), pm = used <= raw.par[1] + 2 + Math.round(raw.par[1] * 0.1), stars = 1 + tm + pm;
      const was = D.state.st[G.id], better = !was || t < was[0];
      D.state.st[G.id] = was ? [Math.min(was[0], t), Math.min(was[1], used), Math.max(was[2], stars)] : [t, used, stars];
      if (G.mode === 'site' && raw.n >= D.state.at) D.state.at = Math.min(SITES.length, raw.n + 1);
      if (G.mode === 'survey' && G.id === 'sv-' + D.state.sv) D.state.sv++;
      if (G.mode === 'daily') { const day = G.id.slice(4); D.state.d[day] = Math.min(D.state.d[day] || 1e9, t); K.daily(ID, t + ' turns', { day }); }
      D.save(); P.set('game', null);
      snd('win'); F.play('win');
      const ends = G.mode === 'site' && raw.n === SITES.length;
      const show = () => F.result({
        title: G.mode === 'site' ? raw.name + ': done' : raw.name + ': done', stars, party: stars === 3,
        rows: [['Turns', t + ' / ' + raw.par[0], better && !!was], ['Power', used + ' / ' + raw.par[1]], ['Medals', tm && pm ? 'Turns, power' : tm ? 'Turns' : pm ? 'Power' : 'None']],
        buttons: [{ label: 'Again', icon: 'restart', run: () => { startSite(G.id); return false; } }, { label: ends ? 'The end' : 'Next', icon: 'next', go: true, run: () => { if (ends || G.mode === 'survey') { F.later(next, 0); return; } next(); return false; } }]
      });
      const next = () => {
        if (G.mode === 'survey') { startMade('sv', D.state.sv); return; }
        if (G.mode === 'daily') { startSite(missionId()); return; }
        if (ends) { ending(); return; }
        const id = SITES[Math.min(SITES.length - 1, raw.n)].id;
        F.unsheet(); startSite(id);
      };
      const out = G.mode === 'site' ? beats(G.id, 'out').filter(b => !D.state.seen[b.id]) : [];
      if (out.length) tell(out, show); else show();
    }
    function lostSheet() {
      if (!G || G.over !== 'lost') return;
      const k = G.last, r = G.run.hist[k], why = { fell: 'Mule went over the edge of a crevasse.', sled: 'The sled went through the ice.', vent: 'A vent erupted under Mule.', power: 'The battery ran flat.', night: 'Night fell with Mule out in the open.' }[r.lost] || 'The signal stopped.';
      F.play('lose'); hud();
      F.result({ title: 'Signal lost at T+' + k, html: '<p class="ck-p">' + why + ' The picture is the last one that came down.</p>', buttons: [{ label: 'Look back' }, { label: 'Restart', icon: 'restart', go: true, run: () => { startSite(G.id); return false; } }] });
    }
    function ending() {
      const c = D.state.ch.final || 'filter', n = proofs();
      const id = c === 'answer' && n >= 6 ? 'step38' : c === 'abort' ? (n >= 4 ? 'abort' : 'glass') : c === 'let' ? 'glass' : 'filed';
      const list = STORY.beats.filter(b => b.at === 'end:' + id && fits(b));
      tell(list, () => {
        D.state.end[id] = 1; D.save();
        const e = STORY.endings[id], seen = Object.keys(D.state.end).length;
        F.result({ title: e.title, party: id !== 'filed', html: '<p class="ck-p">' + K.esc(e.line) + '</p>', rows: [['Endings', seen + ' of 4'], ['Proofs', n + ' of ' + STORY.proofs.length]],
          buttons: [{ label: 'Choose again', icon: 'restart', run: () => { delete D.state.ch.final; Object.keys(D.state.seen).forEach(b => { if (/^e-|^c3/.test(b)) delete D.state.seen[b]; }); D.save(); startSite(SITES[56].id); return false; } }, { label: 'Mission map', go: true, run: () => { F.later(missionMap, 0); } }] });
      });
    }

    // ---- coaching on the first sites: one line at a time
    function coachNow() {
      if (!G || G.mode !== 'site') return;
      const n = G.raw.n, c = G.run.c;
      if (n === 1 && c === 0 && G.queue.length < 3) F.coach('Tap Fwd three times: that is your queue', 'q');
      else if (n === 1 && c === 0) { F.coach.done(); F.coach('Send. One order goes out each turn', 's'); }
      else if (n === 1 && c > 0 && c < 7) { F.coach.done(); F.coach('The picture is three turns old. The dashed ghost is where Mule is now', 'g'); }
      else if (n === 1 && c >= 9 && !G.queue.length && !G.over) { F.coach.done(); F.coach('Nothing queued: Hold until a picture shows Mule there', 'h'); }
      else if (n === 1 && c >= 7) F.coach.done();
      else if (n === 3 && c === 0) F.coach('Stand on the sample, then Tools › Arm', 'arm');
      else if (n === 9 && c === 0) F.coach('Dust slides you on until something stops you', 'dust');
      else if (n === 17 && c === 0) F.coach('Devils keep to their course: one cell a turn. Ping shows them', 'devil');
      else if (n === 33 && c === 0) F.coach('The storm tears out packets on the hatched turns: hold there', 'storm');
      else if (n > 3) F.coach.done();
    }

    // ---- pictures kept: [site, x, y, d, cam + lamp·2, t, flags (1 Mule seen from outside, 2 the other one, 4 glow, 8 static)]
    function keepPic(p) {
      const key = p.join(',');
      if (D.state.pics.some(q => q.join(',') === key)) return false;
      D.state.pics.push(p); if (D.state.pics.length > 120) D.state.pics.shift(); D.save(); return true;
    }
    function picFrame(p) {
      const raw = BYID[p[0]]; if (!raw) return null;
      const s = parse(raw), r = rover(s); r.x = p[1]; r.y = p[2]; r.d = p[3]; r.cam = p[4] & 1; r.lamp = p[4] & 2 ? 1 : 0;
      const t = p[5], fl = p[6];
      let mule = -1, muleD = 0;
      if (fl & 1) { let q = rover(s); q = stepWith(s, q, null); q = stepWith(s, q, null); for (const o of s.sol) { if (q.t >= t) break; q = stepWith(s, q, o); } mule = q.y * s.w + q.x; muleD = q.d; }
      const seven = s.seven ? sevenAt(s, t) : -1;
      return renderJob(s, { x: r.x, y: r.y, d: r.d, cam: r.cam, lamp: r.lamp, t, r, dark: !!(s.night && t >= s.night - 4), seven: fl & 1 ? -1 : seven, sevenD: s.seven ? sevenDir(s, t) : 0, mule, muleD, muleAmber: 0, glow: !!(fl & 4), glint: !!(fl & 16), k: p.join('') });
    }
    // a kept picture, made a few columns at a time; done() when it is on the canvas
    function drawPic(cv, p, w, done) {
      const job = picFrame(p); if (!job) return;
      const W0 = w || cv.parentNode.clientWidth || 300; F.canvas(cv).size(W0, Math.round(W0 / (CW / CH)));
      const go = () => { if (!F.open || !cv.isConnected) return; if (!job.run(8)) { F.later(go, 16); return; } show(job.out); if (done) done(); };
      go();
      function show(f) {
      const off = document.createElement('canvas'); off.width = CW; off.height = CH;
      const g0 = off.getContext('2d'); g0.putImageData(develop(g0.createImageData(CW, CH), f), 0, 0);
      const W = w || cv.parentNode.clientWidth || 300, H = Math.round(W / (CW / CH));
      const C = F.canvas(cv).size(W, H), g = C.g;
      g.imageSmoothingEnabled = false; g.drawImage(off, 0, 0, W, H);
      if (p[6] & 8) { g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, 0, W, H); }
      if (W < 260) return;
      g.font = '600 ' + 12 * big() + 'px ' + MONO; g.fillStyle = 'rgba(230,228,215,.85)'; g.textBaseline = 'top';
      g.fillText((BYID[p[0]] ? BYID[p[0]].name.toUpperCase() : '') + ' · T+' + p[5], 6, 5);
      }
    }

    // =========================================================================
    // Drawing: the tape (the line between desk and rover), the camera, the map
    // =========================================================================
    function layout() {
      if (!G) return;
      const tb = F.q('.sd-tapebox'), cb = F.q('.sd-cambox'), mb = F.q('.sd-mapbox');
      TC.size(tb.clientWidth, tb.clientHeight); CC.size(cb.clientWidth, cb.clientHeight); MC.size(mb.clientWidth, mb.clientHeight);
      F.q('.sd-cap').hidden = !P.cap;
      drawTape(); drawCam(); drawMap();
    }
    function step(dt) {
      let busy = pump(7);
      if (anim < 1) { anim = Math.min(1, anim + dt / (turnMs() / 1000 * 0.9)); busy = true; }
      if (G && G.dev < 1) { G.dev = Math.min(1, G.dev + dt / 0.55); busy = true; }
      drawTape(); if (G && (G.dev < 1 || busy)) drawCam();
      if (!busy) { L.stop(); drawMap(); }
    }
    const ease = k => 1 - Math.pow(1 - k, 3);
    function tag(g, x, y, text, o) {
      o = o || {};
      g.font = '600 ' + Math.round(12 * big()) + 'px ' + MONO;
      const w = Math.max(18, g.measureText(text).width + 8) * (o.s || 1), h = 17 * big() * (o.s || 1);
      g.globalAlpha = o.a == null ? 1 : o.a;
      K.rr(g, x - w / 2, y - h / 2, w, h, 4);
      g.fillStyle = o.fill || BG2; g.fill();
      g.strokeStyle = o.line || INK; g.lineWidth = 1; if (o.dash) g.setLineDash([3, 2]); g.stroke(); g.setLineDash([]);
      g.fillStyle = o.ink || INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + 1);
      if (o.cross) { g.strokeStyle = RED; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - w / 2 + 2, y + h / 2 - 2); g.lineTo(x + w / 2 - 2, y - h / 2 + 2); g.stroke(); }
      g.globalAlpha = 1;
      return w;
    }
    function drawTape() {
      if (!G || !TC.w) return;
      const g = TC.clear(), W = TC.w, H = TC.h, run = G.run, s = G.s, c = run.c, Dl = run.D, b = big(), p = ease(anim);
      g.fillStyle = BG; K.rr(g, 0, 0, W, H, 10); g.fill();
      // room on the left for the clock and the next order, on the right for the orders carried out and not seen yet
      g.font = '700 ' + Math.round(17 * b) + 'px ' + MONO;
      const low = H < 72 * b, slots = Math.min(4, Dl), x0 = Math.max(64 * b, g.measureText('T+' + Math.max(10, c)).width + 28 * b), x1 = W - (40 + (slots - 1) * 20) * b;
      const yU = H * (low ? 0.34 : 0.36), yD = H * (low ? 0.585 : 0.63), len = x1 - x0;
      g.font = '600 ' + Math.round(12 * b) + 'px ' + MONO; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = DIM;
      g.fillText('DESK', 10, yU - 12 * b);
      g.font = '700 ' + Math.round(17 * b) + 'px ' + MONO; g.fillStyle = INK; g.fillText('T+' + c, 10, yU + 8 * b);
      g.textAlign = 'right'; g.font = '600 ' + Math.round(12 * b) + 'px ' + MONO; g.fillStyle = DIM; g.fillText('MULE', W - 10, yU - 12 * b);
      // the lanes
      g.strokeStyle = FAINT; g.lineWidth = 1; g.setLineDash([2, 4]);
      g.beginPath(); g.moveTo(x0, yU); g.lineTo(x1, yU); g.moveTo(x0, yD); g.lineTo(x1, yD); g.stroke(); g.setLineDash([]);
      g.fillStyle = DIM; g.beginPath(); g.moveTo(x1 + 4, yU); g.lineTo(x1 - 2, yU - 4); g.lineTo(x1 - 2, yU + 4); g.fill(); g.beginPath(); g.moveTo(x0 - 4, yD); g.lineTo(x0 + 2, yD - 4); g.lineTo(x0 + 2, yD + 4); g.fill();
      g.font = '600 ' + Math.round(12 * b) + 'px ' + MONO; g.fillStyle = DIM; if (W >= 390 && H >= 88 * b) { g.globalAlpha = 0.6; g.textAlign = 'left'; g.fillText('ORDERS OUT', x0 + 14 * b, yU - 16 * b); g.textAlign = 'right'; g.fillText('FRAMES BACK', x1 - 2, yD + 14 * b); g.globalAlpha = 1; }
      const tNow = tauOf(run, c); let word = null;
      if (s.storm && tNow >= s.storm[0] - 2 && tNow <= s.storm[1]) {                    // the storm sits between us
        g.save(); g.beginPath(); g.rect(x0 + len * 0.3, yU - 12, len * 0.4, yD - yU + 24); g.clip();
        g.strokeStyle = 'rgba(238,106,91,.35)'; g.lineWidth = 1; for (let x = x0; x < x1 + 40; x += 7) { g.beginPath(); g.moveTo(x, yU - 14); g.lineTo(x - 30, yD + 14); g.stroke(); }
        g.restore();
        word = ['STORM', RED];
      }
      if (relayOn(s, tNow)) word = ['RELAY', CYAN];
      // orders on their way out: a packet stamped st reaches Mule at st + D
      for (let st = Math.max(0, c - Dl); st < c; st++) {
        const fr = clamp((c - st - (1 - p)) / Dl, 0, 1), o = run.sent[st];
        if (o === 'H') { g.fillStyle = DIM; g.beginPath(); g.arc(x0 + len * fr, yU, 2.5, 0, 7); g.fill(); continue; }
        tag(g, x0 + len * fr, yU, short(o), { fill: '#1b2620' });
      }
      if (G.queue.length) tag(g, x0 - 2, yU, short(G.queue[0]), { dash: 1, line: AMBER, ink: AMBER, a: 0.9 });
      // carried out, not seen yet (or seen missing: torn out by the storm)
      const done2 = [];
      for (let st = Math.max(0, c - 2 * Dl - 2); st <= c - Dl; st++) { const k = st + Dl, o = run.sent[st]; if (o === 'H') continue; if (k > G.last) done2.push({ o, gone: false }); else if (stormLost(s, st + 3) && k > G.last - 3) done2.push({ o, gone: true }); }
      done2.slice(-slots).forEach((q, i, a) => tag(g, W - 16 * b - (a.length - 1 - i) * 20 * b, yU + 14 * b, short(q.o), { a: 0.5, s: 0.82, cross: q.gone }));
      // pictures on their way down
      for (let k = Math.max(1, c - Dl - 1); k <= c; k++) {
        const ar = arrives(run, k); if (ar <= c - (1 - p) * 0 && ar <= c) continue;
        const fr = clamp((c - k - (1 - p)) / (ar - k), 0, 1), x = x1 - len * fr;
        if (frameLost(run, k)) { if (fr < 0.5) { g.strokeStyle = 'rgba(238,106,91,.55)'; g.strokeRect(x - 6, yD - 5, 12, 10); } continue; }
        g.fillStyle = '#2a3530'; g.fillRect(x - 7, yD - 6, 14, 12); g.strokeStyle = DIM; g.strokeRect(x - 7.5, yD - 6.5, 15, 13);
        g.fillStyle = INK; g.fillRect(x - 4, yD - 3, 8, 6);
      }
      // the numbers
      const r = run.hist[G.last], left = s.budget - r.used, yS = H - 10 * b;
      g.font = '600 ' + Math.round(12 * b) + 'px ' + MONO; g.textAlign = 'left'; g.textBaseline = 'middle';
      const bits = [['PWR', left + '/' + s.budget, left < s.budget * 0.2 ? RED : INK], ['TASKS', tasks(r), INK], ['DLY', Dl + (relayOn(s, tNow) ? '·1' : ''), INK]];
      if (s.night) bits.push(['DARK', 'T+' + Math.max(0, s.night + Dl - 3), darkAt(tNow) ? AMBER : INK]);
      if (r.prog) bits.push(['PROG', '×' + r.prog[0], AMBER]);
      let x = 10;
      bits.forEach(q => { g.fillStyle = DIM; g.fillText(q[0], x, yS); x += g.measureText(q[0] + ' ').width; g.fillStyle = q[2]; g.fillText(q[1], x, yS); x += g.measureText(q[1]).width + 12 * b; });
      if (word && x + g.measureText(word[0]).width <= W - 10) { g.textAlign = 'right'; g.fillStyle = word[1]; g.fillText(word[0], W - 10, yS); }
      TC.el.setAttribute('aria-label', 'Clock T+' + c + '. ' + Math.max(0, Math.min(Dl, c)) + ' orders on the way. Power ' + left + ' of ' + s.budget + '. Tasks ' + tasks(r) + '.');
    }
    function tasks(r) {
      const s = G.s; let n = 1, d = r.won ? 1 : 0;
      s.items.forEach((it, j) => { n++; if (r.got & (1 << j)) d++; });
      if (s.probe >= 0) { n++; d += r.fix; } if (s.sled >= 0) { n++; d += r.sled >= 0 ? 1 : 0; }
      if (s.track.length) { n++; d += r.vis === (1 << s.track.length) - 1 ? 1 : 0; }
      return d + '/' + n;
    }
    function drawCam() {
      if (!G || !CC.w) return;
      const g = CC.clear(), W = CC.w, H = CC.h, f = G.frame, b = big();
      g.fillStyle = '#050606'; K.rr(g, 0, 0, W, H, 10); g.fill();
      g.save(); K.rr(g, 0, 0, W, H, 10); g.clip();
      g.imageSmoothingEnabled = false;
      const sc = Math.max(W / CW, H / CH), fw = CW * sc, fh = CH * sc, ox = (W - fw) / 2, oy = (H - fh) / 2;   // fill the box, cut the edges
      if (G.prev && G.prev.ready && (G.dev < 1 || (f && !f.ready))) g.drawImage(G.prev.cv, ox, oy, fw, fh);
      if (f && f.ready) {
        const rows = Math.max(1, Math.round(CH * (G.dev >= 1 ? 1 : G.dev)));
        g.drawImage(f.cv, 0, 0, CW, rows, ox, oy, fw, fh * rows / CH);
        if (G.dev < 1) { g.fillStyle = 'rgba(235,235,220,.55)'; g.fillRect(0, oy + fh * rows / CH - 1, W, 2); }
      }
      if (f && f.lost && G.dev >= 1) { const R2 = rng('static' + f.k); for (let i = 0; i < 900; i++) { g.fillStyle = R2() > 0.5 ? 'rgba(230,230,220,.5)' : 'rgba(0,0,0,.6)'; g.fillRect(R2() * W, R2() * H, 2, 1.5); } }
      g.restore();
      g.font = '600 ' + Math.round(12 * b) + 'px ' + MONO; g.textBaseline = 'top'; g.textAlign = 'left';
      const r = f ? G.run.hist[f.k] : null, hudTxt = f ? 'CAM T+' + f.k + ' · ' + (r.cam ? 'GROUND' : 'FAR') + (r.lamp ? ' · LAMP' : '') : 'NO FRAME';
      g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(4, 4, g.measureText(hudTxt).width + 8, 15 * b);
      g.fillStyle = 'rgba(235,232,220,.92)'; g.fillText(hudTxt, 8, 6);
      if (f) {
        const age = G.run.c - f.k, t2 = age ? '−' + age : 'NOW';
        g.textAlign = 'right'; g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(W - g.measureText(t2).width - 12, 4, g.measureText(t2).width + 8, 15 * b);
        g.fillStyle = age > G.run.D ? AMBER : 'rgba(235,232,220,.92)'; g.fillText(t2, W - 8, 6);
        if (f.lost) { g.textAlign = 'center'; g.font = '700 ' + Math.round(15 * b) + 'px ' + MONO; g.fillStyle = RED; g.fillText('SIGNAL LOST', W / 2, H / 2 - 8); }
      }
      if (P.cap && f) F.q('.sd-cap').textContent = f.cap;
      CC.el.setAttribute('aria-label', f ? 'Camera, turn ' + f.k + ': ' + f.cap : 'No picture yet');
    }

    // ---- the map: fine lines on a dark plotter
    let MAP = null;                                                                    // { u, ox, oy } where the cells are
    function drawMap() {
      if (!G || !MC.w) return;
      const g = MC.clear(), W = MC.w, H = MC.h, s = G.s, b = big();
      g.fillStyle = BG; K.rr(g, 0, 0, W, H, 10); g.fill();
      const lab = 15 * b, u = Math.max(8, Math.floor(Math.min((W - lab - 10) / s.w, (H - lab - 26 * b) / s.h))), ox = Math.round((W - u * s.w + lab) / 2), oy = Math.round(lab + 4 + (H - lab - 26 * b - u * s.h) / 2);
      MAP = { u, ox, oy };
      const run = G.run, k = G.last, r = run.hist[k], t = r.t, cx = i => ox + (i % s.w) * u, cy = i => oy + ((i / s.w) | 0) * u;
      // coordinates: letters across, numbers down
      g.font = '600 ' + Math.round(12 * b) + 'px ' + MONO; g.fillStyle = DIM; g.textAlign = 'center'; g.textBaseline = 'middle';
      if (u >= 20) { for (let x = 0; x < s.w; x++) g.fillText(String.fromCharCode(65 + x), ox + x * u + u / 2, oy - lab / 2 - 1); for (let y = 0; y < s.h; y++) g.fillText(String(y + 1), ox - lab / 2 - 1, oy + y * u + u / 2); }
      // the grid
      g.strokeStyle = FAINT; g.lineWidth = 1; g.beginPath();
      for (let x = 0; x <= s.w; x++) { g.moveTo(ox + x * u + 0.5, oy); g.lineTo(ox + x * u + 0.5, oy + s.h * u); }
      for (let y = 0; y <= s.h; y++) { g.moveTo(ox, oy + y * u + 0.5); g.lineTo(ox + s.w * u, oy + y * u + 0.5); }
      g.stroke();
      // the ground, as far as it is known (from the newest picture)
      for (let i = 0; i < s.g.length; i++) {
        const x = cx(i), y = cy(i);
        if (!G.known[i]) { g.fillStyle = 'rgba(190,205,185,.05)'; g.fillRect(x + 1, y + 1, u - 1, u - 1); g.fillStyle = 'rgba(190,205,185,.35)'; g.font = '600 ' + Math.max(12, Math.round(u * 0.42)) + 'px ' + MONO; if (u >= 18) g.fillText('?', x + u / 2, y + u / 2 + 1); continue; }
        cellArt(g, s, r, i, x, y, u, t);
      }
      // the shade, hatched
      g.save(); g.beginPath(); Object.keys(s.shade).forEach(i => { if (G.known[i]) g.rect(cx(+i), cy(+i), u, u); }); g.clip();
      g.strokeStyle = 'rgba(120,140,170,.35)'; g.lineWidth = 1; for (let d = -H; d < W + H; d += 5) { g.beginPath(); g.moveTo(d, 0); g.lineTo(d + H, H); g.stroke(); }
      g.restore();
      if (darkAt(t)) { g.fillStyle = 'rgba(10,16,40,.35)'; g.fillRect(ox, oy, s.w * u, s.h * u); }
      // the old rover's tracks, where a camera saw them
      if (s.seven) {
        g.strokeStyle = ROSE; g.lineWidth = 1.3; g.setLineDash([2, 3]);
        Object.keys(G.other).forEach(i => { const d = G.other[i], x = cx(+i) + u / 2, y = cy(+i) + u / 2, o = u * 0.3; g.beginPath(); if (d % 2) { g.moveTo(x - u / 2, y - o); g.lineTo(x + u / 2, y - o); g.moveTo(x - u / 2, y + o); g.lineTo(x + u / 2, y + o); } else { g.moveTo(x - o, y - u / 2); g.lineTo(x - o, y + u / 2); g.moveTo(x + o, y - u / 2); g.lineTo(x + o, y + u / 2); } g.stroke(); });
        g.setLineDash([]);
        if (G.sevenSeen >= 0) { const tt = run.hist[G.sevenSeen].t, at = sevenAt(s, tt); if (at >= 0) { roverGlyph(g, cx(at) + u / 2, cy(at) + u / 2, u, sevenDir(s, tt), ROSE, true); tinyLabel(g, 'T+' + G.sevenSeen, cx(at) + u / 2, cy(at) - 2, ROSE); } }
      }
      // devils: their courses (known from orbit), where they were last seen, and (console) where they are now
      s.devils.forEach((v, j) => {
        g.strokeStyle = 'rgba(121,207,212,.45)'; g.lineWidth = 1; g.setLineDash([1, 3]); g.beginPath();
        v.path.forEach((c, q) => { const x = cx(c) + u / 2, y = cy(c) + u / 2; if (q) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); g.stroke(); g.setLineDash([]);
        if (G.devSeen[j]) {
          const at = devilAt(v, t); devilGlyph(g, cx(at) + u / 2, cy(at) + u / 2, u * 0.36, CYAN, 1);
          if (P.help) { const nowT = tauOf(run, run.c), at2 = devilAt(v, nowT); if (at2 !== at) devilGlyph(g, cx(at2) + u / 2, cy(at2) + u / 2, u * 0.32, CYAN, 0.45); }
        }
      });
      // vents: a ring of ticks, the filled one erupts next
      s.vents.forEach(v => { if (!G.known[v.c]) return; const x = cx(v.c) + u / 2, y = cy(v.c) + u / 2; for (let q = 0; q < v.p; q++) { const a = -Math.PI / 2 + q / v.p * Math.PI * 2, on = mod(t + q + v.ph, v.p) === 0; g.fillStyle = on ? AMBER : DIM; g.beginPath(); g.arc(x + Math.cos(a) * u * 0.36, y + Math.sin(a) * u * 0.36, on ? u * 0.07 + 1 : u * 0.045 + 0.6, 0, 7); g.fill(); } if (ventOn(v, t)) { g.strokeStyle = AMBER; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, u * 0.2, 0, 7); g.stroke(); } });
      // our own tracks, confirmed
      g.strokeStyle = 'rgba(217,221,204,.55)'; g.lineWidth = 1.4; g.beginPath();
      for (let q = 0; q <= k; q++) { const h2 = run.hist[q], x = ox + h2.x * u + u / 2, y = oy + h2.y * u + u / 2; if (q) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke();
      // the pencil
      if (G.marks.length) { g.strokeStyle = AMBER; g.globalAlpha = 0.75; g.setLineDash([2, 3]); g.beginPath(); G.marks.forEach((c, q) => { const x = cx(c) + u / 2, y = cy(c) + u / 2; if (q) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); g.setLineDash([]); G.marks.forEach((c, q) => { g.fillStyle = BG; g.beginPath(); g.arc(cx(c) + u / 2, cy(c) + u / 2, u * 0.2, 0, 7); g.fill(); g.strokeStyle = AMBER; g.stroke(); g.fillStyle = AMBER; g.font = '600 ' + Math.max(12, Math.round(u * 0.36)) + 'px ' + MONO; g.fillText(String(q + 1), cx(c) + u / 2, cy(c) + u / 2 + 1); }); g.globalAlpha = 1; }
      // the console's reckoning
      if (P.help && !G.over) {
        const rk = reckon(), pth = rk.path;
        if (P.help === 2 && pth.length > 1) {
          g.strokeStyle = AMBER; g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath();
          pth.forEach((q, i) => { const x = ox + q.x * u + u / 2, y = oy + q.y * u + u / 2; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); g.setLineDash([]);
          const e = rk.end;
          if (e.x !== rk.now.x || e.y !== rk.now.y || e.d !== rk.now.d) { roverGlyph(g, ox + e.x * u + u / 2, oy + e.y * u + u / 2, u, e.d, AMBER, true, 0.6); tinyLabel(g, 'END', ox + e.x * u + u / 2, oy + e.y * u - 2, AMBER); }
          if (e.lost) { g.strokeStyle = RED; g.lineWidth = 2.5; const x = ox + e.x * u + u / 2, y = oy + e.y * u + u / 2, q = u * 0.3; g.beginPath(); g.moveTo(x - q, y - q); g.lineTo(x + q, y + q); g.moveTo(x + q, y - q); g.lineTo(x - q, y + q); g.stroke(); }
        }
        const n = rk.now;
        if (n.x !== r.x || n.y !== r.y || n.d !== r.d) { roverGlyph(g, ox + n.x * u + u / 2, oy + n.y * u + u / 2, u, n.d, AMBER, true); tinyLabel(g, 'NOW', ox + n.x * u + u / 2, oy + n.y * u - 2, AMBER); }
      }
      // Mule as last confirmed
      roverGlyph(g, ox + r.x * u + u / 2, oy + r.y * u + u / 2, u, r.d, INK, false);
      if (r.sled >= 0) { const x = cx(r.sled), y = cy(r.sled); g.strokeStyle = INK; g.lineWidth = 1.4; g.strokeRect(x + u * 0.22, y + u * 0.25, u * 0.56, u * 0.5); g.beginPath(); g.moveTo(x + u / 2, y + u / 2); g.lineTo(ox + r.x * u + u / 2, oy + r.y * u + u / 2); g.stroke(); }
      tinyLabel(g, 'T+' + k, ox + r.x * u + u / 2, oy + r.y * u - 2, INK);
      { const av = [{ x: ox + r.x * u + u / 2, y: oy + r.y * u + u / 2 }]; if (P.help && !G.over) { const rk = reckon(); av.push({ x: ox + rk.now.x * u + u / 2, y: oy + rk.now.y * u + u / 2 }, { x: ox + rk.end.x * u + u / 2, y: oy + rk.end.y * u + u / 2 }); } flushLabels(g, u, av); }
      // the cell being read
      if (G.info >= 0) { g.strokeStyle = AMBER; g.lineWidth = 1.5; g.strokeRect(cx(G.info) + 1, cy(G.info) + 1, u - 2, u - 2); }
      feed();
      MC.el.setAttribute('aria-label', 'Map. Mule confirmed at ' + cellName(s, r.y * s.w + r.x) + ' facing ' + 'north east south west'.split(' ')[r.d] + ' at turn ' + k + '.');
      info();
    }
    // the desk printout (wide screens): what each confirmed turn did, newest first
    function feed() {
      const box = F.q('.sd-feed'); if (!box || !G || !box.offsetParent) return;
      const run = G.run, s = G.s, lines = [];
      const say = e => ({ slide: 'slid', bump: 'blocked', push: 'pushed by a devil', crack: 'ice cracked behind', take: 'sample stowed', core: 'core drilled', fix: 'probe repaired', hitch: 'sled hitched', miss: 'arm found nothing', ping: 'ping', lostup: 'order torn out', halt: 'program halted', abort: 'abort', prog: 'program step' }[e.k]);
      for (let k = G.last; k >= 1 && lines.length < 14; k--) {
        const r = run.hist[k], ev = (r.ev || []).filter(e => e.k !== 'do' && say(e)).map(say);
        const did = (r.ev || []).find(e => e.k === 'do'), st = k - run.D, o = did ? did.o : st >= 0 ? run.sent[st] : null;
        if (frameLost(run, k)) { lines.push(`<p class="sd-lost"><b>T+${k}</b> no picture</p>`); continue; }
        const what = did ? label(did.o) : (r.ev || []).some(e => e.k === 'prog') ? 'Program' : o && o !== 'H' ? '' : 'Hold';
        const pos = cellName(s, r.y * s.w + r.x);
        lines.push(`<p${r.lost ? ' class="sd-lost"' : r.won ? ' class="sd-won"' : ''}><b>T+${k}</b> ${K.esc(what)}${ev.length ? ' · ' + K.esc([...new Set(ev)].join(', ')) : ''} <i>${pos}</i>${r.lost ? ' · lost' : r.won ? ' · done' : ''}</p>`);
      }
      box.innerHTML = '<div class="sd-fh">DOWNLINK</div>' + (lines.join('') || '<p><i>Waiting for the first picture</i></p>');
    }

    // labels of things on the map: each tries above, below, right, left of its cell, and never covers another label or rover
    let LABELS = [];
    function tinyLabel(g, text, x, y, color) { LABELS.push({ text, cx: x, cy: y, color }); }
    function flushLabels(g, u, avoid) {
      const b = big(), h = 12 * b, taken = avoid.map(a => ({ x: a.x - u * 0.36, y: a.y - u * 0.36, w: u * 0.72, h: u * 0.72 }));
      g.font = '700 ' + Math.round(12 * b) + 'px ' + MONO; g.textAlign = 'center'; g.textBaseline = 'middle';
      const hit = (a, c) => a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h;
      LABELS.forEach(l => {
        const w = g.measureText(l.text).width + 6, cx2 = l.cx, cy2 = l.cy + u / 2 + 2;            // l.cy was the cell's top edge
        const tries = [[cx2, cy2 - u / 2 - h / 2 - 1], [cx2, cy2 + u / 2 + h / 2], [cx2 + u / 2 + w / 2, cy2], [cx2 - u / 2 - w / 2, cy2], [cx2, cy2 - u / 2 - h * 1.5 - 2], [cx2, cy2 + u / 2 + h * 1.5 + 1]];
        let best = tries[0];
        for (const t of tries) { const box = { x: t[0] - w / 2, y: t[1] - h / 2, w, h }; if (!taken.some(c => hit(box, c))) { best = t; break; } }
        const box = { x: best[0] - w / 2, y: best[1] - h / 2, w, h }; taken.push(box);
        g.fillStyle = 'rgba(12,17,15,.85)'; g.fillRect(box.x, box.y, w, h); g.fillStyle = l.color; g.fillText(l.text, best[0], best[1] + 0.5);
      });
      LABELS = [];
    }
    function roverGlyph(g, x, y, u, d, color, hollow, alpha) {
      const a = [-Math.PI / 2, 0, Math.PI / 2, Math.PI][d], q = u * 0.34;
      g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2); g.globalAlpha = alpha || 1;
      g.beginPath(); g.moveTo(0, -q * 1.15); g.lineTo(q * 0.85, q * 0.55); g.lineTo(q * 0.85, q); g.lineTo(-q * 0.85, q); g.lineTo(-q * 0.85, q * 0.55); g.closePath();
      if (hollow) { g.setLineDash([3, 2]); g.strokeStyle = color; g.lineWidth = 1.8; g.stroke(); g.setLineDash([]); }
      else { g.fillStyle = color; g.fill(); g.fillStyle = BG; g.fillRect(-q * 0.5, q * 0.25, q, q * 0.3); }
      g.restore();
    }
    function devilGlyph(g, x, y, rr, color, alpha) {
      g.save(); g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = 1.6; g.beginPath();
      for (let a = 0; a < 12; a += 0.25) { const q = rr * a / 12, px = x + Math.cos(a) * q, py = y + Math.sin(a) * q; if (a) g.lineTo(px, py); else g.moveTo(px, py); }
      g.stroke(); g.restore();
    }
    // One cell in ink: hatching, stipple, hachures
    function cellArt(g, s, r, i, x, y, u, t) {
      const c = tile(s, r, i), R2 = rng('cell' + i), mx = x + u / 2, my = y + u / 2;
      g.lineWidth = 1; g.strokeStyle = INK; g.fillStyle = INK;
      switch (c) {
        case '.': case 'V': g.fillStyle = 'rgba(217,221,204,.18)'; g.fillRect(mx - 0.5, my - 0.5, 1, 1); break;
        case ',': g.strokeStyle = 'rgba(160,200,215,.28)'; g.beginPath(); for (let q = 1; q < 4; q++) { g.moveTo(x + u * 0.2, y + u * q / 4); g.lineTo(x + u * 0.8, y + u * q / 4); } g.stroke(); break;
        case '#': {
          g.beginPath(); const n = 7;
          for (let q = 0; q < n; q++) { const a = q / n * Math.PI * 2, rr = u * (0.3 + R2() * 0.12); if (q) g.lineTo(mx + Math.cos(a) * rr, my + Math.sin(a) * rr); else g.moveTo(mx + Math.cos(a) * rr, my + Math.sin(a) * rr); }
          g.closePath(); g.fillStyle = '#26302a'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.3; g.stroke();
          g.save(); g.clip(); g.strokeStyle = 'rgba(217,221,204,.4)'; g.lineWidth = 1; for (let d = -u; d < u; d += 3.5) { g.beginPath(); g.moveTo(mx + d, my - u); g.lineTo(mx + d + u, my); g.stroke(); } g.restore();
          break;
        }
        case '~': g.fillStyle = 'rgba(232,212,160,.55)'; for (let q = 0; q < 9; q++) g.fillRect(x + u * (0.12 + R2() * 0.76), y + u * (0.12 + R2() * 0.76), 1.3, 1.3); g.strokeStyle = 'rgba(232,212,160,.5)'; g.beginPath(); for (let q = 0; q < 2; q++) { const yy = y + u * (0.35 + q * 0.3); g.moveTo(x + u * 0.15, yy); g.quadraticCurveTo(mx, yy - u * 0.12, x + u * 0.85, yy); } g.stroke(); break;
        case '^': case '>': case 'v': case '<': {
          const d = SLOPE[c]; g.save(); g.translate(mx, my); g.rotate([-Math.PI / 2, 0, Math.PI / 2, Math.PI][d]);
          g.strokeStyle = 'rgba(217,221,204,.6)'; g.lineWidth = 1; g.beginPath(); for (let q = -1; q <= 1; q++) { g.moveTo(-u * 0.32, q * u * 0.26); g.lineTo(u * 0.05, q * u * 0.26); } g.stroke();
          g.lineWidth = 1.6; g.strokeStyle = INK; g.beginPath(); g.moveTo(u * 0.12, -u * 0.18); g.lineTo(u * 0.32, 0); g.lineTo(u * 0.12, u * 0.18); g.stroke(); g.restore(); break;
        }
        case 'X': g.fillStyle = '#030404'; g.fillRect(x + 1, y + 1, u - 1, u - 1); g.strokeStyle = 'rgba(238,106,91,.7)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x + u * 0.15, y + u * 0.2); for (let q = 1; q <= 4; q++) g.lineTo(x + u * (0.15 + q * 0.175), y + u * (q % 2 ? 0.75 : 0.3)); g.stroke(); break;
        case 'i': g.strokeStyle = 'rgba(160,215,235,.65)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + u * 0.2, y + u * 0.3); g.lineTo(x + u * 0.5, y + u * 0.55); g.lineTo(x + u * 0.8, y + u * 0.35); g.moveTo(x + u * 0.5, y + u * 0.55); g.lineTo(x + u * 0.45, y + u * 0.85); g.stroke(); g.strokeRect(x + u * 0.12, y + u * 0.12, u * 0.76, u * 0.76); break;
        case 'G': g.strokeStyle = GREEN; g.lineWidth = 1.6; const q2 = u * 0.32; g.beginPath(); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(p => { g.moveTo(mx + p[0] * q2, my + p[1] * q2 * 0.4); g.lineTo(mx + p[0] * q2, my + p[1] * q2); g.lineTo(mx + p[0] * q2 * 0.4, my + p[1] * q2); }); g.stroke(); if (s.shelter) { g.beginPath(); g.arc(mx, my + u * 0.12, u * 0.2, Math.PI, 0); g.stroke(); } else { g.fillStyle = GREEN; g.beginPath(); g.arc(mx, my, u * 0.07, 0, 7); g.fill(); } break;
        case '*': g.fillStyle = AMBER; g.beginPath(); g.moveTo(mx, my - u * 0.2); g.lineTo(mx + u * 0.16, my); g.lineTo(mx, my + u * 0.2); g.lineTo(mx - u * 0.16, my); g.closePath(); g.fill(); break;
        case 'x': g.strokeStyle = AMBER; g.lineWidth = 1.5; g.beginPath(); g.arc(mx, my, u * 0.22, 0, 7); g.moveTo(mx - u * 0.13, my - u * 0.13); g.lineTo(mx + u * 0.13, my + u * 0.13); g.moveTo(mx + u * 0.13, my - u * 0.13); g.lineTo(mx - u * 0.13, my + u * 0.13); g.stroke(); break;
        case 'p': g.strokeStyle = AMBER; g.lineWidth = 1.5; g.beginPath(); for (let q = 0; q < 8; q++) { const a = q / 8 * Math.PI * 2, rr = q % 2 ? u * 0.13 : u * 0.2; if (q) g.lineTo(mx + Math.cos(a) * rr, my + Math.sin(a) * rr); else g.moveTo(mx + rr, my); } g.closePath(); g.stroke(); break;
        case 'P': g.strokeStyle = r.fix ? GREEN : INK; g.lineWidth = 1.5; g.beginPath(); g.moveTo(mx, my - u * 0.05); g.lineTo(mx - u * 0.25, my + u * 0.3); g.moveTo(mx, my - u * 0.05); g.lineTo(mx + u * 0.25, my + u * 0.3); g.moveTo(mx, my - u * 0.05); g.lineTo(mx, my + u * 0.3); g.stroke(); g.beginPath(); g.ellipse(mx, my - u * 0.18, u * 0.26, u * 0.1, 0, 0, 7); g.stroke(); break;
        case 'T': g.strokeStyle = INK; g.lineWidth = 1.5; g.strokeRect(x + u * 0.22, y + u * 0.28, u * 0.56, u * 0.36); g.beginPath(); g.moveTo(x + u * 0.15, y + u * 0.74); g.lineTo(x + u * 0.85, y + u * 0.74); g.stroke(); break;
        case ':': g.strokeStyle = ROSE; g.lineWidth = 1.3; g.setLineDash([2, 2]); g.beginPath(); g.moveTo(x + u * 0.3, y + u * 0.15); g.lineTo(x + u * 0.3, y + u * 0.85); g.moveTo(x + u * 0.7, y + u * 0.15); g.lineTo(x + u * 0.7, y + u * 0.85); g.stroke(); g.setLineDash([]); if (r.vis & (1 << s.trackAt[i])) { g.fillStyle = ROSE; g.beginPath(); g.arc(mx, my, u * 0.08, 0, 7); g.fill(); } break;
        case 'L': case 'M': g.strokeStyle = INK; g.lineWidth = 1.4; g.strokeRect(x + u * 0.2, y + u * 0.2, u * 0.6, u * 0.6); g.beginPath(); g.moveTo(x + u * 0.2, y + u * 0.2); g.lineTo(x + u * 0.8, y + u * 0.8); g.stroke(); break;
      }
      if (s.g[i] === 'V') { g.strokeStyle = 'rgba(242,169,59,.6)'; g.lineWidth = 1; g.beginPath(); g.arc(mx, my, u * 0.12, 0, 7); g.stroke(); }
    }
    function info() {
      const el = F.q('.sd-info'); if (!G) return;
      if (G.info < 0) { el.textContent = G.over === 'lost' ? 'Signal lost' : G.pencil ? 'Pencil: tap cells to mark a route' : ''; return; }
      const s = G.s, i = G.info, r = G.run.hist[G.last];
      let t = cellName(s, i) + ' · ' + (G.known[i] ? NAMES[tile(s, r, i)] || '' : 'Not seen yet');
      if (s.shade[i] && G.known[i]) t += ' · in shade';
      const v = s.vents.find(q => q.c === i); if (v && G.known[i]) t += ' · erupts every ' + v.p + ' turns';
      el.textContent = t;
    }
    // tap a cell: read it (or pencil it)
    F.off(K.drag(MC.el, {
      up(p) {
        if (!G || !MAP || p.moved) return;
        const x = Math.floor((p.x - MAP.ox) / MAP.u), y = Math.floor((p.y - MAP.oy) / MAP.u);
        if (!inside(G.s, x, y)) { G.info = -1; drawMap(); return; }
        const i = y * G.s.w + x;
        if (G.pencil) { const q = G.marks.indexOf(i); if (q >= 0) G.marks.splice(q, 1); else if (G.marks.length < 40) G.marks.push(i); save(); F.play('tick'); }
        G.info = G.info === i && !G.pencil ? -1 : i; drawMap();
      }
    }));
    F.on(F.q('.sd-cambox'), 'click', () => bigCam());
    function bigCam() {
      if (!G || !G.frame) return;
      const f = readyNow(G.frame), r = G.run.hist[f.k], s = G.s, can = G.mode === 'site';
      const sh = F.sheet({ title: 'Frame T+' + f.k, html: '<canvas class="sd-pic"></canvas><p class="ck-p sd-capline">' + K.esc(f.cap) + '</p>',
        buttons: can ? [{ label: 'Keep', icon: 'star', go: true, run: () => { const ok = keepPic([G.id, r.x, r.y, r.d, r.cam + (r.lamp ? 2 : 0), r.t, 0]); F.flash(ok ? 'Kept in Pictures' : 'Already kept', 900); } }] : [] });
      const cv = sh.q('.sd-pic'), W = Math.min(sh.body.clientWidth || 340, 900), H = Math.round(W / (CW / CH)), C = F.canvas(cv).size(W, H);
      C.g.imageSmoothingEnabled = false; C.g.drawImage(f.cv, 0, 0, W, H);
    }

    // =========================================================================
    // Sheets: sites, settings, log, pictures, casebook, mission map
    // =========================================================================
    function sitesSheet() {
      const html = PARTS.map((name, p) => {
        const list = SITES.filter(x => x.part === p + 1);
        if (list[0].n > D.state.at) return `<div class="sd-ph">${p + 1} · ${K.esc(name)}</div><div class="sd-locked">${K.icon('lock')} ${list.length} sites</div>`;
        return `<div class="sd-ph">${p + 1} · ${K.esc(name)}</div><div class="sd-sites">` + list.map(x => {
          const st = D.state.st[x.id], locked = x.n > D.state.at;
          return `<button class="sd-site${st ? ' done' : ''}" data-id="${x.id}"${G && x.id === G.id ? ' aria-current="true"' : ''}${locked ? ' disabled' : ''}><b>${x.n}</b><span>${locked ? '' : K.esc(x.name)}</span>${st ? K.stars(st[2]) : locked ? K.icon('lock') : ''}</button>`;
        }).join('') + '</div>';
      }).join('');
      const sh = F.sheet({ title: 'Sites', html, full: true });
      sh.body.addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b && !b.disabled) { F.unsheet(); startSite(b.dataset.id); } });
      const here = sh.q('[aria-current]'); if (here) here.scrollIntoView({ block: 'center' });
    }
    function settings() {
      const body = K.el('div', { class: 'sd-set' });
      const row = (name, node) => body.append(K.el('div', { class: 'sd-row sd-segrow' }, [K.el('span', { class: 'sd-lab' }, name), node]));
      const sw = node => body.append(K.el('div', { class: 'sd-row' }, [node]));
      sw(K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => { F.setSound(v); hum(!!v); } }));
      sw(K.toggle({ label: 'Carrier hum', value: !!P.hum, onChange: v => { P.set('hum', v ? 1 : 0); hum(!!v); } }));
      row('Console reckoning', K.seg({ options: [[2, 'Full'], [1, 'Where now'], [0, 'Off']], value: P.help, onChange: v => { P.set('help', v); drawMap(); } }));
      row('Difficulty', K.seg({ options: [[0, 'Relaxed'], [1, 'Normal'], [2, 'Hard']], value: P.diff, onChange: v => {
        const old = P.diff, was = G && { sends: G.run.sent.slice(), queue: G.queue.slice(), marks: G.marks.slice() }, id = G && G.id;
        P.set('diff', v); if (!G) return; F.unsheet(); startSite(id, null);
        F.snack(DIFF[v].name + (v === 2 ? ': four turns of delay' : '') + ', site restarted', 'Undo', () => { P.set('diff', old); startSite(id, was); });
      } }));
      row('Turn speed', K.seg({ options: [[0, 'Calm'], [1, 'Quick']], value: P.speed, onChange: v => P.set('speed', v) }));
      sw(K.toggle({ label: 'Larger text', value: !!P.big, onChange: v => { P.set('big', v ? 1 : 0); F.root.classList.toggle('sd-big', !!v); F.layout(); } }));
      sw(K.toggle({ label: 'Captions on pictures', value: !!P.cap, onChange: v => { P.set('cap', v ? 1 : 0); layout(); } }));
      sw(K.toggle({ label: 'Send button on the left', value: !!P.left, onChange: v => { P.set('left', v ? 1 : 0); F.root.classList.toggle('sd-left', !!v); } }));
      body.append(K.el('button', { class: 'ck-b no full sd-over', type: 'button', onclick: () => {
        F.confirm({ title: 'Start over?', text: 'All sites, medals, pictures, proofs and choices on every device go back to the first night.', ok: 'Start over', no: true }).then(yes => {
          if (!yes) return;
          D.state = clean({}); D.save(); P.set('game', null); P.set('made', {}); P.set('miss', {}); F.unsheet(); startSite(SITES[0].id);
        });
      } }, 'Start over'));
      F.sheet({ title: 'Settings', node: body });
    }
    function readBeat(b) {
      const who = cast(b.who);
      const sh = F.sheet({ title: PARTS[(b.part || partOf(b.site)) - 1] || '', cls: 'sd-story', html: `<div class="sd-card sd-${b.kind || 'log'}"><div class="sd-from"><b>${K.esc(KIND[b.kind] || 'LOG')}</b><span>${K.esc(who.name)}${who.role ? ' · ' + K.esc(who.role) : ''}${b.stamp ? ' · ' + K.esc(b.stamp) : ''}</span></div>${b.pic ? '<canvas class="sd-pic"></canvas>' : ''}<div class="sd-text">${b.text.split('\n').map(p => '<p>' + K.esc(p) + '</p>').join('')}</div>${b.choice && D.state.ch[b.choice] ? '<p class="ck-p sd-chose">You chose: ' + K.esc((STORY.choices[b.choice].opts.find(o => o[0] === D.state.ch[b.choice]) || ['', '—'])[1]) + '</p>' : ''}</div>`, buttons: [{ label: 'Close', go: true }] });
      if (b.pic) drawPic(sh.q('.sd-pic'), [b.site].concat(b.pic));
    }
    function logSheet() {
      const seen = STORY.beats.filter(b => D.state.seen[b.id]);
      if (!seen.length) { F.sheet({ title: 'Log', html: '<div class="ck-empty">' + K.icon('book') + '<b>Nothing logged yet</b></div>' }); return; }
      const parts = {};
      seen.forEach(b => { const p = /^end:/.test(b.at) ? 9 : b.part || partOf(b.site); (parts[p] = parts[p] || []).push(b); });
      const html = Object.keys(parts).sort((a, b) => a - b).map(p => `<div class="sd-ph">${p == 9 ? 'Endings' : p + ' · ' + K.esc(PARTS[p - 1])}</div>` + parts[p].map(b => `<button class="sd-logrow" data-b="${b.id}"><b>${K.esc(cast(b.who).name)}</b><span>${K.esc(b.text.slice(0, 160))}</span></button>`).join('')).join('');
      const sh = F.sheet({ title: 'Log · ' + seen.length + ' entries', html, full: true });
      sh.body.addEventListener('click', e => { const q = e.target.closest('[data-b]'); if (q) readBeat(STORY.beats.find(b => b.id === q.dataset.b)); });
      const last = sh.body.lastElementChild; if (last) last.scrollIntoView({ block: 'end' });
    }
    function album() {
      const pics = D.state.pics.filter(p => BYID[p[0]]);
      if (!pics.length) { F.sheet({ title: 'Pictures', html: '<div class="ck-empty">' + K.icon('image') + '<b>No pictures kept</b></div>' }); return; }
      const sh = F.sheet({ title: 'Pictures · ' + pics.length, full: true, html: '<div class="sd-album">' + pics.map((p, i) => `<button class="sd-thumb" data-i="${i}" aria-label="${K.esc(BYID[p[0]].name)}, turn ${p[5]}"><canvas></canvas><span>${K.esc(BYID[p[0]].name)} · T+${p[5]}</span></button>`).join('') + '</div>' });
      const cvs = sh.qa('.sd-thumb canvas');
      let i = 0;
      const more = () => { if (!sh.open || i >= cvs.length) return; const j = i++; drawPic(cvs[j], pics[j], cvs[j].parentNode.clientWidth || 150, () => F.later(more, 0)); };
      more();
      sh.body.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; const p = pics[+b.dataset.i], s2 = F.sheet({ title: BYID[p[0]].name + ' · T+' + p[5], html: '<canvas class="sd-pic"></canvas>', buttons: [{ label: 'Close', go: true }] }); drawPic(s2.q('.sd-pic'), p, Math.min(s2.body.clientWidth || 340, 900)); });
    }
    function casebook() {
      const open2 = STORY.proofs.filter(q => D.state.seen[q.after]);
      if (!open2.length) { F.sheet({ title: 'Casebook', html: '<div class="ck-empty">' + K.icon('search') + '<b>Nothing to prove yet</b></div>' }); return; }
      const html = open2.map(q => {
        const ok = D.state.pf[q.id], miss = P.miss[q.id] && P.miss[q.id] >= D.state.at;
        return `<div class="sd-proof${ok ? ' ok' : ''}" data-q="${q.id}"><p class="sd-qq">${K.esc(q.q)}</p>` + (ok ? `<p class="sd-why">${K.icon('check')} ${K.esc(q.why)}</p>` : miss ? `<p class="sd-why">That doesn’t add up. Look again after the next site.</p>` : '<div class="sd-opts">' + q.opts.map((o, i) => `<button class="ck-b soft" data-a="${i}">${K.esc(o)}</button>`).join('') + '</div>') + '</div>';
      }).join('');
      const sh = F.sheet({ title: 'Casebook · ' + proofs() + ' of ' + STORY.proofs.length + ' proved', html, full: true });
      sh.body.addEventListener('click', e => {
        const b = e.target.closest('[data-a]'); if (!b) return;
        const q = STORY.proofs.find(x => x.id === b.closest('[data-q]').dataset.q);
        if (+b.dataset.a === q.a) { D.state.pf[q.id] = 1; D.save(); F.play('star'); F.flash('Proved', 900); }
        else { const m = Object.assign({}, P.miss); m[q.id] = D.state.at; P.set('miss', m); F.play('bad'); }
        sh.close(); casebook();
      });
    }
    // the mission map: one strip of ground per part, the sites side by side, filling in as they are driven
    function missionMap() {
      const sh = F.sheet({ title: 'Mission map', full: true, html: '<canvas class="sd-mission ck-hold" role="img" aria-label="Mission map"></canvas><p class="ck-p sd-mm"></p>' });
      const cv = sh.q('canvas'), cs = getComputedStyle(sh.body), W = Math.min(960, Math.floor((sh.body.clientWidth || 340) - parseFloat(cs.paddingLeft || 0) - parseFloat(cs.paddingRight || 0)));
      const lab = Math.round(16 * big()), tw = Math.floor((W - 8) / 8), th = Math.round(tw * 1.1), rowH = th + lab;
      const C = F.canvas(cv).size(W, rowH * 8 + 6), g = C.g, boxes = [], R2 = rng('mission');
      g.fillStyle = BG; K.rr(g, 0, 0, C.w, C.h, 10); g.fill();
      const centers = [];
      SITES.forEach(x => {
        const p = x.part - 1, j = (x.n - 1) % 8, col = p % 2 ? 7 - j : j, bx = 4 + col * tw, by = 3 + p * rowH + lab;   // a snake: the road turns at each end
        const st = D.state.st[x.id], here = G && G.id === x.id, locked = x.n > D.state.at, s = parse(x);
        if (j === 0) { g.font = '700 ' + Math.round(12 * big()) + 'px ' + MONO; g.fillStyle = DIM; g.textAlign = p % 2 ? 'right' : 'left'; g.textBaseline = 'middle'; g.fillText((p + 1) + ' · ' + PARTS[p].toUpperCase(), p % 2 ? W - 8 : 8, 3 + p * rowH + lab / 2); }
        boxes.push({ id: x.id, x: bx, y: by, w: tw, h: th, locked });
        // the ground: each site's cells scaled into its tile
        const q = Math.min(tw / s.w, th / s.h), ox = bx + (tw - q * s.w) / 2, oy = by + (th - q * s.h) / 2;
        if (st || here) {
          s.g.forEach((c, i) => { g.fillStyle = c === '#' ? '#4d5a51' : c === 'X' ? '#020303' : c === '~' ? '#6d6448' : c === ',' || c === 'i' ? '#4b626c' : SLOPE[c] != null ? '#34403a' : s.shade[i] ? '#121815' : '#1d2723'; g.fillRect(ox + (i % s.w) * q, oy + ((i / s.w) | 0) * q, q + 0.5, q + 0.5); });
          if (s.seven && st) { g.fillStyle = ROSE; s.seven.forEach(c => { if (c >= 0) g.fillRect(ox + (c % s.w) * q + q * 0.3, oy + ((c / s.w) | 0) * q + q * 0.3, Math.max(1, q * 0.4), Math.max(1, q * 0.4)); }); }
          const gc = s.goal >= 0 ? s.goal : s.start; centers.push([ox + (gc % s.w) * q + q / 2, oy + ((gc / s.w) | 0) * q + q / 2, ox + (s.start % s.w) * q + q / 2, oy + ((s.start / s.w) | 0) * q + q / 2]);
        } else {
          for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(217,221,204,' + (0.03 + R2() * 0.04) + ')'; g.fillRect(bx + R2() * tw, by + R2() * th, 1.5, 1.5); }   // unread ground
        }
        g.strokeStyle = here ? AMBER : 'rgba(217,221,204,.08)'; g.lineWidth = here ? 2 : 1; g.strokeRect(bx + 0.5, by + 0.5, tw - 1, th - 1);
        if (st) { for (let k = 0; k < 3; k++) { g.fillStyle = k < st[2] ? AMBER : 'rgba(217,221,204,.25)'; g.beginPath(); g.arc(bx + tw - 8 - k * 7, by + th - 7, 2.4, 0, 7); g.fill(); } }
        if (locked) { g.fillStyle = 'rgba(217,221,204,.16)'; g.font = '600 ' + Math.round(12 * big()) + 'px ' + MONO; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(x.n), bx + tw / 2, by + th / 2); }
      });
      // Mule's road across the sites driven
      g.strokeStyle = 'rgba(217,221,204,.55)'; g.lineWidth = 1.2; g.setLineDash([3, 3]); g.beginPath();
      centers.forEach((c, i) => { if (i) g.lineTo(c[2], c[3]); else g.moveTo(c[2], c[3]); g.lineTo(c[0], c[1]); }); g.stroke(); g.setLineDash([]);
      const done = Object.keys(D.state.st).filter(k => BYID[k]).length;
      sh.q('.sd-mm').textContent = done + ' of ' + SITES.length + ' sites · ' + Object.values(D.state.st).reduce((a, v) => a + v[2], 0) + ' stars · ' + proofs() + ' proofs · ' + Object.keys(D.state.end).length + ' of 4 endings';
      K.drag(cv, { up(p) { if (p.moved) return; const b = boxes.find(z => p.x >= z.x && p.x <= z.x + z.w && p.y >= z.y && p.y <= z.y + z.h); if (b && !b.locked) { F.unsheet(); startSite(b.id); } } });
    }

    // =========================================================================
    // Sounds, made here: carrier hum, packet chirps, the motor three turns late
    // =========================================================================
    let humN = null;
    function hum(on) {
      const a = K.audio && on ? K.audio() : null;
      if (!on || !F.soundOn || !P.hum || !a) { if (humN) { const n = humN; humN = null; try { n.g.gain.setTargetAtTime(0, n.a.currentTime, 0.15); setTimeout(() => { try { n.src.stop(); n.o.stop(); } catch (e) {} }, 600); } catch (e) {} } return; }
      if (humN) return;
      try {
        const buf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), o = a.createOscillator(), og = a.createGain();
        src.buffer = buf; src.loop = true; f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.8; g.gain.value = 0; g.gain.setTargetAtTime(0.018, a.currentTime, 0.4);
        o.frequency.value = 57; og.gain.value = 0.008; src.connect(f); f.connect(g); o.connect(og); og.connect(g); g.connect(a.destination); src.start(); o.start();
        humN = { a, g, src, o };
      } catch (e) { humN = null; }
    }
    function snd(kind) {
      if (!F.soundOn) return;
      const a = K.audio(); if (!a) return;
      try {
        const t = a.currentTime + 0.005, g = a.createGain(); g.connect(a.destination);
        const tone = (type, f0, f1, at, len, vol) => { const o = a.createOscillator(), gg = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t + at); o.frequency.exponentialRampToValueAtTime(f1, t + at + len); gg.gain.setValueAtTime(0.0001, t + at); gg.gain.exponentialRampToValueAtTime(vol, t + at + 0.008); gg.gain.exponentialRampToValueAtTime(0.0001, t + at + len); o.connect(gg); gg.connect(g); o.start(t + at); o.stop(t + at + len + 0.02); };
        g.gain.value = 1;
        if (kind === 'chirp') { tone('square', 1500, 2300, 0, 0.045, 0.018); tone('square', 2300, 1800, 0.05, 0.03, 0.012); }
        if (kind === 'frame') { tone('sine', 880, 620, 0, 0.07, 0.03); tone('sine', 660, 520, 0.08, 0.07, 0.025); }
        if (kind === 'motor') { const o = a.createOscillator(), f = a.createBiquadFilter(), gg = a.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(62, t); o.frequency.linearRampToValueAtTime(96, t + 0.18); o.frequency.linearRampToValueAtTime(70, t + 0.42); f.type = 'lowpass'; f.frequency.value = 320; gg.gain.setValueAtTime(0.0001, t); gg.gain.exponentialRampToValueAtTime(0.05, t + 0.05); gg.gain.exponentialRampToValueAtTime(0.0001, t + 0.45); o.connect(f); f.connect(gg); gg.connect(g); o.start(t); o.stop(t + 0.5); }
        if (kind === 'lost' || kind === 'win') {
          const buf = a.createBuffer(1, a.sampleRate * 0.6, a.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
          const src = a.createBufferSource(), f = a.createBiquadFilter(), gg = a.createGain(); src.buffer = buf; f.type = 'bandpass'; f.frequency.value = kind === 'lost' ? 1300 : 3000; gg.gain.value = kind === 'lost' ? 0.06 : 0.02; src.connect(f); f.connect(gg); gg.connect(g); src.start(t);
        }
      } catch (e) {}
    }
    F.on(F.root, 'pointerdown', () => { if (P.hum && F.soundOn) hum(true); }, { passive: true });

    F.onTheme(() => { if (G) { drawTape(); drawCam(); drawMap(); } });
    F.peek = () => G && ({ id: G.id, n: G.raw.n, c: G.run.c, last: G.last, over: G.over, queue: G.queue.slice(), now: G.run.hist[G.run.c], seen: G.run.hist[G.last], sol: G.raw.sol, D: G.run.D, telling, sending, confirming, known: Array.from(G.known).reduce((a, v) => a + v, 0), map: MAP && { u: MAP.u, ox: MAP.ox, oy: MAP.oy, w: G.s.w } });

    if (P.big) F.root.classList.add('sd-big');
    if (P.left) F.root.classList.add('sd-left');
    const was = P.game;
    if (was && was.id && rawOf(was.id)) startSite(was.id, was); else startSite(missionId());
  }

  Cade.registerWidget({
    name: 'Signal Delay',
    description: 'Drive a rover on a far moon with a three-turn delay on every order and every picture — 64 sites in eight parts, a second set of tracks, four endings',
    icon: '🤖',
    tags: 'game,strategy,space,rover,mystery,turn-based,story,puzzle,delay,planning,camera,daily,endless',
    open
  });
})();
