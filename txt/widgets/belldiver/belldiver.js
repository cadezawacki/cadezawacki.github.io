/* Bell Diver: a black wreck, seen only by sound. Drag to swim; a click or a ping lights the walls for a moment and leaves a
 * faint chalk trace; something blind in the wreck hears every sound you make. Take what knocks and bring it to the bell.
 * The rules below need no page: node txt/widgets/belldiver/belldiver.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // The dives. # wall, space water, B the bell, K what knocks (the find), g a glint, L a locker, b a bottle,
  // P one that roams (1-9 its round, r-u the second one's round), Z one that sleeps, T a table, D a scratched door, c a cot.
  // =========================================================================
  const LEVELS = [
    { name: 'The rail', air: 60, chalk: 1, radio: 'Knocking, just aft of the bell.', find: ['Brass tag', 'R. PENHALE, cable hand.', 'Wired to the rail from the inside.'], map: [
      '############',
      '#####g######',
      '####   #####',
      '#B        K#',
      '####   #####',
      '############'] },
    { name: 'Lamp room', air: 60, radio: 'Dark in there. Click to see.', find: ['Lantern', 'The lamp room lantern, glass whole.', 'Burned dry. The wick bitten to the brass.'], map: [
      '##############',
      '#B   #########',
      '#    #########',
      '###  #########',
      '###        ###',
      '######## #g###',
      '#######    K##',
      '##############'] },
    { name: 'Chart room', air: 70, radio: 'Hold the ping. See the whole room.', find: ['Log page', 'Day 9. The new line answers our test tone.', 'Eleven seconds late. Every time.'], map: [
      '#################',
      '#B  #     #    g#',
      '#   #  #  #  ####',
      '#   #  #        #',
      '##  ####  ###  ##',
      '#      #  #     #',
      '#  ##  #  #  ####',
      '#  #      #    K#',
      '#################'] },
    { name: 'Galley', air: 48, radio: 'Long way round. Mind your air.', find: ['Plate', 'The galley table is laid for thirteen.', 'The Pellucid sailed with twelve.'], map: [
      '##################',
      '#B     ####      #',
      '#      ####  TT  #',
      '####  #####  TT  #',
      '####  #####  TT  #',
      '####         TT  #',
      '##########       #',
      '#g    ######## ###',
      '#     ######## ###',
      '#  #           ###',
      '#  #  ############',
      '#  #     K #######',
      '##################'] },
    { name: 'Forward hold', air: 70, radio: 'Something big sleeps there. Keep it quiet.', find: ['Tooth', 'A tooth as long as a hand.', 'Bitten off in the hull plating.'], map: [
      '####################',
      '#B      ###        #',
      '#       ###   Z    #',
      '####  #####        #',
      '####  #####        #',
      '####          ######',
      '#########  #########',
      '#########  ####  K #',
      '#########         g#',
      '####################'] },
    { name: 'Crew deck', air: 80, radio: 'It roams. Lockers, if it comes.', find: ['Tally', 'Scratched inside a locker door:', 'forty days, counted in fours.'], map: [
      '######################',
      '#B    L#####L       g#',
      '#      #####   ###   #',
      '#   4             1  #',
      '#      #####   ###   #',
      '###  ######L       P #',
      '###  ##########  #####',
      '###  L      3   2  K #',
      '###                  #',
      '######################'] },
    { name: 'Radio shack', air: 90, radio: 'It guards the door. Bottles make noise.', find: ['Tuning fork', 'The test tone fork.', 'Somebody filed the prongs down.'], map: [
      '####################',
      '#B  b    ##########',
      '#        ##########',
      '####  #######   K  #',
      '####  #######      #',
      '#        1 P 2     #',
      '#  ####L######     #',
      '#  #   ##########g #',
      '#  # D ########## ##',
      '#                  #',
      '####################'] },
    { name: 'Wardroom', air: 85, mimic: 1, radio: 'Hold on. That knocking moved.', find: ['Wrench', 'A wrench, worn flat on one side.', 'Somebody knocked with it for weeks.'], map: [
      '######################',
      '#B     #####     L   #',
      '#      #####  1    2 #',
      '###  #######     P   #',
      '###           4    3 #',
      '#####  ############  #',
      '#####  #####g      L #',
      '#   L      ####  ##  #',
      '#  K  c    ####      #',
      '######################'] },
    { name: 'Cable tank', air: 85, mimic: 1, radio: 'They sleep light. Swim slow.', find: ['Listening set', 'The listening set, still plugged in.', 'The last sound on its wax: knocking.'], map: [
      '####################',
      '#B     ###        g#',
      '#      ###  ########',
      '####  ####  ########',
      '####        Z     ##',
      '##########  ####  ##',
      '###    ###  #### ###',
      '###  K       Z     #',
      '###    #############',
      '####################'] },
    { name: 'Officers', air: 95, mimic: 1, radio: 'Two of them now, going round.', find: ['Crew list', 'Twelve names. A thirteenth in other ink:', 'yours.'], map: [
      '######################',
      '#B   #################',
      '#    #################',
      '###  ######L##########',
      '###4s    P    1t######',
      '###  #########  ######',
      '#L   #########  ######',
      '###  #########     K##',
      '###  #########  ######',
      '###  #########  ######',
      '###r3    P    u2######',
      '########g##L##########',
      '######################'] },
    { name: 'The den', air: 100, mimic: 1, radio: 'Something shines in its den. Your call.', find: ['Helmet', 'A brass helmet like yours.', 'The last diver they sent down.'], map: [
      '#######################',
      '#B   L    ####   ######',
      '#         ####   ######',
      '####  #####      ######',
      '####  #####  ##########',
      '#      b     ####  #  #',
      '#  ######L        Z g #',
      '#  ######   ####  #   #',
      '#       1   ##### #####',
      '#####   P   #####  K  #',
      '#####   2           L #',
      '#######################'] },
    { name: 'The bell', air: 130, mimic: 1, radio: 'The bell is ringing below. Bring the clapper.', find: ['Clapper', 'The ship\'s bell clapper.', 'Nothing calls the next one down now.'], map: [
      '########################',
      '#B    b ###            #',
      '#       ###  r     s   #',
      '####  #####  #######   #',
      '####  ####L  #######L  #',
      '#           1  P   2   #',
      '#  #########  ######   #',
      '#  #########  ######u t#',
      '#  ######     Z   ######',
      '#  ###### ######  ######',
      '#    c    ######  #   K#',
      '########  ######      ##',
      '########g ##############',
      '########################'] }
  ];
  const ENDLINE = 'Quiet at last. Come up.';
  // Difficulty: how fast it swims, how well it hears, how long the air lasts
  const DIFF = [{ sp: 0.8, ear: 0.75, air: 1.3, name: 'Gentle' }, { sp: 1, ear: 1, air: 1, name: 'Normal' }, { sp: 1.18, ear: 1.25, air: 0.85, name: 'Hard' }];
  const SPEED = 3.4, QUIET = 0.62, RAD = 0.28, CARRY = 3;

  // ---- a map from its rows
  function parse(L) {
    const rows = L.map, h = rows.length, w = Math.max.apply(null, rows.map(r => r.length));
    const cell = new Uint8Array(w * h), deco = {}, items = [], preds = [], routes = [[], []];
    let bell = null;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = rows[y][x] || '#', i = y * w + x, at = { x: x + 0.5, y: y + 0.5 };
      if (c === '#' || c === 'T' || c === 'D' || c === 'c') { cell[i] = 1; if (c !== '#') deco[i] = c; continue; }
      if (c === 'L') { cell[i] = 2; continue; }
      if (c === 'B') bell = at;
      else if (c === 'K') items.push(Object.assign({ k: 'find' }, at));
      else if (c === 'g') items.push(Object.assign({ k: 'glint' }, at));
      else if (c === 'b') items.push(Object.assign({ k: 'bottle' }, at));
      else if (c === 'P') preds.push(Object.assign({ sleep: false }, at));
      else if (c === 'Z') preds.push(Object.assign({ sleep: true }, at));
      else if (c >= '1' && c <= '9') routes[0][+c - 1] = at;
      else if (c >= 'r' && c <= 'u') routes[1]['rstu'.indexOf(c)] = at;
    }
    let ri = 0;
    preds.forEach(p => { if (!p.sleep) { p.route = (routes[ri] || []).filter(Boolean); ri++; } });
    return { w, h, cell, deco, items, preds, bell, air: L.air, mimic: !!L.mimic, chalk: !!L.chalk };
  }

  // ---- a new small wreck for the salvage run, from a seed
  function salvageMap(seed) {
    const r = K.rng('salvage' + seed), w = 30, h = 30, cell = new Uint8Array(w * h).fill(1), rooms = [];
    for (let k = 0; k < 120 && rooms.length < 8; k++) {
      const rw = 3 + r.int(5), rh = 3 + r.int(4), rx = 1 + r.int(w - rw - 2), ry = 1 + r.int(h - rh - 2);
      if (rooms.some(o => rx < o.x + o.w + 2 && rx + rw + 2 > o.x && ry < o.y + o.h + 2 && ry + rh + 2 > o.y)) continue;
      rooms.push({ x: rx, y: ry, w: rw, h: rh, cx: Math.floor(rx + rw / 2), cy: Math.floor(ry + rh / 2) });
    }
    const dig = (x, y) => { if (x > 0 && y > 0 && x < w - 1 && y < h - 1) cell[y * w + x] = 0; };
    rooms.forEach(o => { for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) dig(x, y); });
    const hall = (a, b) => {
      const wide = r() < 0.3, sx = Math.sign(b.cx - a.cx), sy = Math.sign(b.cy - a.cy), flip = r() < 0.5;
      let x = a.cx, y = a.cy;
      const step = (ax) => { if (ax) x += sx; else y += sy; dig(x, y); if (wide) dig(x + (ax ? 0 : 1), y + (ax ? 1 : 0)); };
      if (flip) { while (x !== b.cx) step(1); while (y !== b.cy) step(0); } else { while (y !== b.cy) step(0); while (x !== b.cx) step(1); }
    };
    for (let i = 1; i < rooms.length; i++) {
      let best = 0, bd = 1e9;
      for (let j = 0; j < i; j++) { const d = Math.abs(rooms[i].cx - rooms[j].cx) + Math.abs(rooms[i].cy - rooms[j].cy); if (d < bd) { bd = d; best = j; } }
      hall(rooms[best], rooms[i]);
    }
    if (rooms.length > 4) hall(rooms[rooms.length - 1], rooms[1 + r.int(2)]);
    const items = [], preds = [], deco = {}, b = rooms[0], bell = { x: b.cx + 0.5, y: b.cy + 0.5 }, used = {};
    used[b.cy * w + b.cx] = 1;
    const free = o => { for (let k = 0; k < 30; k++) { const x = o.x + r.int(o.w), y = o.y + r.int(o.h), i = y * w + x; if (!used[i] && !cell[i]) { used[i] = 1; return { x: x + 0.5, y: y + 0.5, i }; } } return null; };
    const far = o => Math.abs(o.cx - b.cx) + Math.abs(o.cy - b.cy);
    rooms.slice(1).forEach((o, k) => {
      const n = 1 + (r() < 0.5 ? 1 : 0);
      for (let j = 0; j < n; j++) { const p = free(o); if (p) items.push({ k: 'loot', x: p.x, y: p.y, v: 10 + 5 * Math.round(far(o) / 4) }); }
      const corner = [[o.x, o.y], [o.x + o.w - 1, o.y], [o.x, o.y + o.h - 1], [o.x + o.w - 1, o.y + o.h - 1]][r.int(4)], ci = corner[1] * w + corner[0];
      if (!used[ci] && r() < 0.8) { used[ci] = 1; cell[ci] = 2; }
      if (k % 3 === 1) { const p = free(o); if (p) items.push({ k: 'bottle', x: p.x, y: p.y }); }
      if (r() < 0.35) { const x = o.x - 1 + r.int(o.w + 2), y = r() < 0.5 ? o.y - 1 : o.y + o.h; if (x > 0 && y > 0 && x < w - 1 && y < h - 1 && cell[y * w + x] === 1) deco[y * w + x] = 'cTD'[r.int(3)]; }
    });
    const byFar = rooms.slice(1).sort((a, c) => far(c) - far(a));
    const den = byFar[0] || b, p = free(den) || { x: den.cx + 0.5, y: den.cy + 0.5 };
    preds.push({ x: p.x, y: p.y, sleep: false, route: [] });
    if (byFar.length > 4) { const o = byFar[2], q = free(o); if (q) preds.push({ x: q.x, y: q.y, sleep: true }); }
    return { w, h, cell, deco, items, preds, bell, air: 150, mimic: false, chalk: false, salvage: true };
  }

  // =========================================================================
  // A dive: the rules, step by step. D.out collects what happened, for the looks and the sounds.
  // =========================================================================
  function Dive(M, o) {
    o = o || {};
    const X = DIFF[o.diff == null ? 1 : o.diff] || DIFF[1], w = M.w, h = M.h, N = w * h, cell = M.cell, rng = K.rng('dive' + (o.seed || 0));
    const airMax = M.air * X.air;
    const s = {
      t: 0, x: M.bell.x, y: M.bell.y, vx: 0, vy: 0, fx: 1, fy: 0, sp: 0, air: airMax, airMax, has: false, glint: 0, bottles: 0, carry: [], score: 0,
      hidden: false, heard: 0, dead: null, won: false, over: null, hose: [[M.bell.x, M.bell.y]], pings: [], flying: [], bumpT: 0, noiseT: 0
    };
    const seen = o.seen && o.seen.length === N ? o.seen : new Uint8Array(N), lit = new Float32Array(N);
    if (M.chalk) for (let i = 0; i < N; i++) if (cell[i] && edge(i)) seen[i] = 1;
    const items = M.items.map((it, i) => Object.assign({ id: i, taken: false, lit: 0, seen: false }, it));
    const preds = M.preds.map((p, i) => ({ i, x: p.x, y: p.y, sleep: p.sleep, mode: p.sleep ? 'sleep' : 'roam', route: p.route || [], ri: 0, path: [], wait: 0, flash: 0,
      clickT: 0.6 + i * 0.7, trail: [], knock: M.mimic && !p.sleep, tx: p.x, ty: p.y, heardAt: -9 }));
    const out = [];
    const dist = new Int16Array(N), queue = new Int32Array(N);
    function edge(i) { const x = i % w, y = (i / w) | 0; return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(d => { const a = x + d[0], b = y + d[1]; return a >= 0 && b >= 0 && a < w && b < h && cell[b * w + a] !== 1; }); }
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 1 : cell[(y | 0) * w + (x | 0)]);
    const idx = (x, y) => (y | 0) * w + (x | 0);
    // breadth first over what lets sound (or it) through, from one cell; → dist (cells), -1 not reached
    function flood(from, max, ok) {
      dist.fill(-1); if (from < 0 || from >= N) return; let a = 0, b = 0; dist[from] = 0; queue[b++] = from;
      while (a < b) {
        const i = queue[a++], d = dist[i]; if (d >= max) continue;
        const x = i % w;
        for (const j of [i - 1, i + 1, i - w, i + w]) { if (j < 0 || j >= N || (j === i - 1 && x === 0) || (j === i + 1 && x === w - 1) || dist[j] >= 0 || !ok(cell[j])) continue; dist[j] = d + 1; queue[b++] = j; }
      }
    }
    const water = c => c === 0, sound = c => c !== 1;
    // its way to a place: the reachable cell nearest to it, along the shortest path
    function route(P, tx, ty) {
      const from = idx(P.x, P.y); flood(from, 200, water);
      let goal = idx(tx, ty);
      if (dist[goal] < 0) { let bd = 1e9; for (let i = 0; i < N; i++) if (dist[i] >= 0) { const d = Math.hypot(i % w + 0.5 - tx, ((i / w) | 0) + 0.5 - ty); if (d < bd) { bd = d; goal = i; } } }
      const path = []; let i = goal;
      while (i !== from && dist[i] > 0) { path.push(i); const x = i % w; let nx = -1; for (const j of [i - 1, i + 1, i - w, i + w]) { if (j < 0 || j >= N || (j === i - 1 && x === 0) || (j === i + 1 && x === w - 1)) continue; if (dist[j] === dist[i] - 1) { nx = j; break; } } if (nx < 0) break; i = nx; }
      P.path = path.reverse().map(j => [j % w + 0.5, ((j / w) | 0) + 0.5]);
      P.tx = tx; P.ty = ty;
    }
    // a sound: who hears it, through the wreck (walls stop it, the way round counts)
    function noise(x, y, loud, mine, kind) {
      if (mine) loud *= X.ear; if (loud <= 0) return;
      flood(idx(x, y), Math.ceil(loud), sound);
      preds.forEach(P => {
        const d = dist[idx(P.x, P.y)]; if (d < 0) return;
        if (P.mode === 'sleep' && d > loud * 0.72) return;
        const was = P.mode;
        P.mode = 'hunt'; P.heardAt = s.t; route(P, x, y);
        if (mine) s.heard++;
        out.push({ e: 'heard', i: P.i, x: P.x, y: P.y, tx: x, ty: y, woke: was === 'sleep', kind });
      });
      out.push({ e: 'noise', x, y, loud, kind });
    }
    // one ray across the grid from (x, y): the first wall or locker, its cell and how far
    function ray(x, y, dx, dy, max) {
      let cx = Math.floor(x), cy = Math.floor(y);
      const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, tdx = Math.abs(1 / (dx || 1e-9)), tdy = Math.abs(1 / (dy || 1e-9));
      let tx = (dx > 0 ? cx + 1 - x : x - cx) * tdx, ty = (dy > 0 ? cy + 1 - y : y - cy) * tdy, d = 0;
      while (d <= max) {
        if (tx < ty) { d = tx; tx += tdx; cx += sx; } else { d = ty; ty += tdy; cy += sy; }
        if (d > max) break;
        const c = at(cx, cy); if (c) return { i: cy * w + cx, d, x: x + dx * d, y: y + dy * d, m: c };
      }
      return null;
    }
    function clear(x0, y0, x1, y1) { const d = Math.hypot(x1 - x0, y1 - y0); if (d < 0.01) return true; const r = ray(x0, y0, (x1 - x0) / d, (y1 - y0) / d, d - 0.05); return !r || (r.m === 2 && r.i === idx(x1, y1)); }
    // a click (power 0) or a ping (0 … 1): a ring that runs out and lights what it meets
    function ping(power, x, y, quiet) {
      x = x == null ? s.x : x; y = y == null ? s.y : y;
      const big = power > 0, range = big ? 7 + 11 * power : 4.6, n = big ? 180 : 90, hits = [];
      for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, r = ray(x, y, Math.cos(a), Math.sin(a), range); if (r) hits.push(r); }
      const P = { x, y, r: 0, range, sp: big ? 15 : 22, hits, k: 0, big, power, seen: {} };
      hits.sort((a, b) => a.d - b.d);
      s.pings.push(P);
      out.push({ e: 'ping', x, y, big, power, range, hits, quiet: !!quiet });
      if (!quiet) noise(x, y, big ? 6 + 12 * power : 4, true, big ? 'ping' : 'click');
      return P;
    }
    function wave(P, dt) {
      P.r += P.sp * dt;
      while (P.k < P.hits.length && P.hits[P.k].d <= P.r) { const hit = P.hits[P.k++]; lit[hit.i] = 1; seen[hit.i] = 1; }
      items.forEach(it => { if (it.taken || P.seen['i' + it.id]) return; const d = Math.hypot(it.x - P.x, it.y - P.y); if (d <= P.r && d <= P.range && clear(P.x, P.y, it.x, it.y)) { P.seen['i' + it.id] = 1; it.lit = 1; it.seen = true; } });
      preds.forEach(Q => { if (P.seen['p' + Q.i]) return; const d = Math.hypot(Q.x - P.x, Q.y - P.y); if (d <= P.r && d <= P.range && clear(P.x, P.y, Q.x, Q.y)) { P.seen['p' + Q.i] = 1; Q.flash = 1; out.push({ e: 'shape', i: Q.i, x: Q.x, y: Q.y }); } });
      return P.r < P.range;
    }
    function throwTo(tx, ty) {
      if (s.bottles <= 0 || s.dead || s.won || s.over) return false;
      let dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy);
      if (d < 0.5) { dx = s.fx; dy = s.fy; d = 1; tx = s.x + dx * 5; ty = s.y + dy * 5; }
      // from a locker it leaves by the door: the open cell beside it that faces the target
      let ox = s.x, oy = s.y;
      if (at(ox, oy) === 2) { let best = -9; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(q => { const x = Math.floor(s.x) + q[0] + 0.5, y = Math.floor(s.y) + q[1] + 0.5; if (at(x, y) !== 0) return; const v = (q[0] * dx + q[1] * dy) / d; if (v > best) { best = v; ox = x; oy = y; } }); }
      dx = tx - ox; dy = ty - oy; d = Math.hypot(dx, dy) || 1;
      dx /= d; dy /= d; d = Math.min(d, 8);
      const r = ray(ox, oy, dx, dy, d); if (r) d = Math.max(0, r.d - 0.35);
      s.bottles--;
      s.flying.push({ x0: s.x, y0: s.y, x: ox + dx * d, y: oy + dy * d, t: 0, T: 0.25 + d * 0.05 });
      out.push({ e: 'throw' });
      return true;
    }
    // a step of the world. inp: { mx, my } the wanted swim, -1 … 1 each, length 1 is full speed
    function step(dt, inp) {
      if (s.dead || s.won || s.over) return;
      s.t += dt;
      inp = inp || {};
      let mx = inp.mx || 0, my = inp.my || 0; const m = Math.hypot(mx, my); if (m > 1) { mx /= m; my /= m; }
      const slow = 1 - 0.13 * s.carry.length, want = Math.min(1, m);
      // swimming: a little glide
      const k = Math.min(1, dt * 8);
      s.vx += (mx * SPEED * slow - s.vx) * k; s.vy += (my * SPEED * slow - s.vy) * k;
      s.sp = Math.hypot(s.vx, s.vy);
      if (m > 0.05) { s.fx = mx / Math.max(m, 1e-6); s.fy = my / Math.max(m, 1e-6); }
      move(s.vx * dt, s.vy * dt);
      s.hidden = at(s.x, s.y) === 2;
      // fast is heard
      s.noiseT -= dt;
      if (want > QUIET && s.sp > SPEED * QUIET * 0.9 && !s.hidden && s.noiseT <= 0) { s.noiseT = 0.38; noise(s.x, s.y, 5.5, true, 'swim'); }
      // the hose follows you; a loop you swim is pulled straight
      const hl = s.hose[s.hose.length - 1];
      if (Math.hypot(s.x - hl[0], s.y - hl[1]) > 0.45) {
        let cut = -1; for (let i = 0; i < s.hose.length - 4; i++) if (Math.hypot(s.hose[i][0] - s.x, s.hose[i][1] - s.y) < 0.5) { cut = i; break; }
        if (cut >= 0) s.hose.length = cut + 1;
        s.hose.push([s.x, s.y]); if (s.hose.length > 600) s.hose.splice(1, 1);
      }
      // air: a ring that closes; the bell fills it again (not in a salvage run)
      s.air -= dt * (1 + 0.7 * Math.max(0, want - QUIET) / (1 - QUIET));
      const atBell = Math.hypot(s.x - M.bell.x, s.y - M.bell.y) < 1.1;
      if (atBell && !M.salvage) s.air = Math.min(airMax, s.air + dt * airMax * 0.3);
      // what is in reach
      items.forEach(it => {
        if (it.taken || Math.hypot(it.x - s.x, it.y - s.y) > 0.62) return;
        if (it.k === 'loot' && s.carry.length >= CARRY) { if (!it.full || s.t - it.full > 2) { it.full = s.t; out.push({ e: 'full' }); } return; }
        it.taken = true;
        if (it.k === 'find') s.has = true; else if (it.k === 'glint') s.glint++; else if (it.k === 'bottle') s.bottles++; else if (it.k === 'loot') s.carry.push(it.v);
        out.push({ e: 'take', k: it.k, x: it.x, y: it.y, v: it.v });
      });
      if (atBell && s.carry.length) { const v = s.carry.reduce((a, b) => a + b, 0); s.score += v; s.carry = []; out.push({ e: 'bank', v, x: M.bell.x, y: M.bell.y }); }
      if (atBell && s.has && !M.salvage) { s.won = true; out.push({ e: 'won' }); return; }
      // the waves, the bottles in the air
      s.pings = s.pings.filter(P => wave(P, dt));
      s.flying = s.flying.filter(B => { B.t += dt; if (B.t < B.T) return true; out.push({ e: 'clink', x: B.x, y: B.y }); ping(0, B.x, B.y, true); noise(B.x, B.y, 14, false, 'bottle'); return false; });
      for (let i = 0; i < N; i++) if (lit[i] > 0) lit[i] = Math.max(0, lit[i] - dt * 0.75);
      items.forEach(it => { if (it.lit > 0) it.lit = Math.max(0, it.lit - dt * 0.7); });
      preds.forEach(P => think(P, dt));
      if (s.air <= 0) { s.air = 0; end('air'); }
    }
    function end(why) {
      if (M.salvage) { s.over = why; s.carry = []; } else s.dead = why;
      out.push({ e: 'dead', why });
    }
    function move(dx, dy) {
      const free = (x, y) => [[-RAD, -RAD], [RAD, -RAD], [-RAD, RAD], [RAD, RAD]].every(c => at(x + c[0], y + c[1]) !== 1);
      let hit = null;
      if (free(s.x + dx, s.y)) s.x += dx; else { hit = [s.x + Math.sign(dx) * (RAD + 0.1), s.y]; s.vx *= 0.2; }
      if (free(s.x, s.y + dy)) s.y += dy; else { hit = [s.x, s.y + Math.sign(dy) * (RAD + 0.1)]; s.vy *= 0.2; }
      s.bumpT -= Math.hypot(dx, dy) > 0 ? 0 : 0;
      if (hit && s.t - s.bumpT > 0.45 && Math.hypot(dx, dy) > 0.035) {
        s.bumpT = s.t; const i = idx(hit[0], hit[1]); if (cell[i] === 1) { lit[i] = Math.max(lit[i], 0.8); seen[i] = 1; }
        out.push({ e: 'bump', x: hit[0], y: hit[1], hard: Math.hypot(dx, dy) > 0.05 });
        if (Math.hypot(dx, dy) > 0.05) noise(s.x, s.y, 3, true, 'bump');
      }
    }
    // the one who listens
    function think(P, dt) {
      P.flash = Math.max(0, P.flash - dt * 2.5);
      if ((P.clickT -= dt) <= 0) { P.clickT = { sleep: 3.4, roam: 1.7, hunt: 0.75, search: 1.1 }[P.mode] + rng() * 0.6; out.push({ e: 'pclick', i: P.i, x: P.x, y: P.y, mode: P.mode }); }
      if (P.mode === 'sleep') return;
      const sp = { roam: 1.35, hunt: 2.75, search: 1.6 }[P.mode] * X.sp;
      if (!P.path.length) {
        if (P.mode === 'hunt') { P.mode = 'search'; P.wait = 2.4; }
        if (P.mode === 'search') {
          if ((P.wait -= dt) <= 0) P.mode = 'roam';
          else if (rng() < dt * 1.4) wander(P, 2.5);
        }
        if (P.mode === 'roam') {
          if ((P.wait -= dt) > 0) return;
          if (P.route.length) { const q = P.route[P.ri % P.route.length]; P.ri++; route(P, q.x, q.y); }
          else wander(P, 9);
          P.wait = 0.4 + rng() * 0.6;
        }
      }
      // along its way
      let left = sp * dt;
      while (left > 0 && P.path.length) {
        const q = P.path[0], dx = q[0] - P.x, dy = q[1] - P.y, d = Math.hypot(dx, dy);
        if (d <= left) { P.x = q[0]; P.y = q[1]; P.path.shift(); left -= d; } else { P.x += dx / d * left; P.y += dy / d * left; left = 0; }
      }
      const tl = P.trail[0]; if (!tl || Math.hypot(tl[0] - P.x, tl[1] - P.y) > 0.3) { P.trail.unshift([P.x, P.y]); if (P.trail.length > 9) P.trail.pop(); }
      // it touches you
      const d = Math.hypot(P.x - s.x, P.y - s.y);
      if (!s.hidden && d < 0.72) { end('caught'); out.push({ e: 'caught', i: P.i, x: P.x, y: P.y }); return; }
      // it feels you move close by
      if (!s.hidden && d < 2.3 * X.ear && s.sp > 0.55 && P.mode !== 'hunt' && clear(P.x, P.y, s.x, s.y)) { P.mode = 'hunt'; P.heardAt = s.t; route(P, s.x, s.y); s.heard++; out.push({ e: 'heard', i: P.i, x: P.x, y: P.y, tx: s.x, ty: s.y, kind: 'near' }); }
    }
    function wander(P, r) {
      for (let k = 0; k < 24; k++) { const x = Math.floor(P.x + (rng() * 2 - 1) * r), y = Math.floor(P.y + (rng() * 2 - 1) * r); if (at(x, y) === 0 && (x !== (P.x | 0) || y !== (P.y | 0))) { route(P, x + 0.5, y + 0.5); return; } }
    }
    // a star for coming back with it, one for every glint, one for never being heard
    function stars() { const n = M.items.filter(i => i.k === 'glint').length; return s.won ? 1 + (s.glint >= n ? 1 : 0) + (s.heard ? 0 : 1) : 0; }
    return { s, M, items, preds, seen, lit, out, step, ping, throwTo, noise, stars, clear, at, idx, flood, dist, ray };
  }

  // ---- what is kept: stars by level, the finds, the best salvage, the dailies
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const num = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, v)) : d);
  function clean(raw) {
    raw = isObj(raw) ? raw : {};
    const o = { v: 2, st: {}, at: 1, best: 0, runs: 0, d: {} };
    if (raw.v !== 2) return o;                                   // the old long dive (v1: run + meta) has no levels: it starts afresh
    if (isObj(raw.st)) Object.keys(raw.st).forEach(k => { const n = +k; if (n >= 1 && n <= LEVELS.length && String(n) === k) { const v = num(raw.st[k], 0, 3, 0) | 0; if (v) o.st[k] = v; } });
    o.at = Math.min(LEVELS.length + 1, Math.max(1, num(raw.at, 1, 99, 1) | 0));
    Object.keys(o.st).forEach(k => { o.at = Math.max(o.at, Math.min(LEVELS.length + 1, +k + 1)); });
    o.best = num(raw.best, 0, 1e6, 0) | 0; o.runs = num(raw.runs, 0, 1e7, 0) | 0;
    if (isObj(raw.d)) Object.keys(raw.d).filter(k => /^\d{4}-\d\d-\d\d$/.test(k)).sort().slice(-60).forEach(k => { const v = num(raw.d[k], 0, 1e6, -1); if (v >= 0) o.d[k] = v | 0; });
    return o;
  }
  function merge(a, b) {
    const o = clean(a), q = clean(b);
    Object.keys(q.st).forEach(k => { o.st[k] = Math.max(o.st[k] || 0, q.st[k]); });
    o.at = Math.max(o.at, q.at); o.best = Math.max(o.best, q.best); o.runs = Math.max(o.runs, q.runs);
    Object.keys(q.d).forEach(k => { o.d[k] = Math.max(o.d[k] == null ? -1 : o.d[k], q.d[k]); });
    return o;
  }

  const Game = { LEVELS, DIFF, ENDLINE, parse, salvageMap, Dive, clean, merge, SPEED, QUIET, CARRY };
  if (NODE) { module.exports = Game; return; }
  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('belldiver.css');
  const ID = 'belldiver';
  const SVG = p => '<svg class="ck-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  const IC = {
    ping: SVG('<circle cx="12" cy="12" r="2.2"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M4.9 4.9a10 10 0 0 0 0 14.2M19.1 4.9a10 10 0 0 1 0 14.2"/>'),
    bottle: SVG('<path d="M10 3h4M10.5 3v4.2L8.4 10a3 3 0 0 0-.6 1.8V20a1 1 0 0 0 1 1h6.4a1 1 0 0 0 1-1v-8.2a3 3 0 0 0-.6-1.8l-2.1-2.8V3"/><path d="M8 14h8"/>')
  };
  const COACH = { 1: ['Drag to swim to the light', 'swim'], 2: ['Tap Ping to see the walls', 'click'], 3: ['Hold Ping for a wave that shows all', 'wave'],
    4: ['The ring around you is your air', 'air'], 5: ['Loud pings wake it. Stay quiet', 'loud'], 6: ['Swim into a locker to hide', 'hide'], 7: ['Drag from Throw to toss the bottle', 'throw'] };
  const WATER = '#020a0b', CHALK = '169,196,188', GLOW = '111,255,210', BRASS = '#d8b46a', AMBER = '255,196,107', PALE = '241,226,220';

  function open() {
    const F = K.panel({
      id: ID, title: '🤿 Bell Diver', game: true, sound: true, size: [760, 720],
      html: `
        <div class="ck-stats bd-stats">
          <div class="ck-stat"><span class="ck-k" data-k="a"></span><b class="ck-v" data-v="a"></b></div>
          <div class="ck-stat"><span class="ck-k" data-k="b"></span><b class="ck-v" data-v="b"></b></div>
          <div class="ck-stat"><span class="ck-k" data-k="c"></span><b class="ck-v" data-v="c"></b></div>
        </div>
        <div class="ck-stage bd-stage"><canvas class="ck-hold" role="img" aria-label="The wreck"></canvas><div class="bd-say" aria-live="polite"></div></div>
        <div class="ck-bar bd-bar">
          <button class="ck-tool bd-throw ck-hold" type="button" hidden>${IC.bottle}<span>Throw</span><sup></sup></button>
          <button class="ck-tool go bd-ping ck-hold" type="button">${IC.ping}<span>Ping</span><i class="bd-charge"></i></button>
        </div>`,
      head: [{ id: 'levels', icon: 'grid', title: 'Dives (L)', run: () => levels() }],
      more: () => [{ label: 'Settings', icon: 'sliders', run: () => settings() }, { label: 'Salvage run', icon: 'target', run: () => salvage() }, { label: 'Daily wreck', icon: 'calendar', run: () => salvage(K.dayKey()) }],
      help: `<p><b>Drag</b> anywhere to swim. Drag far to swim fast: fast is loud.</p>
        <p><b>Tap Ping</b> for a click that shows the walls near you. <b>Hold</b> it for a wave that shows all, and is heard far.</p>
        <p>Bring what knocks back to the <b>bell</b>. Your hose shows the way; the ring around you is your air.</p>
        <p>It hunts by sound. Stop, hide in a <b>locker</b>, or throw a <b>bottle</b> to send it away.</p>
        <p>Keys: arrows or WASD swim, Shift fast, hold Space to ping, C click, T throw.</p>`,
      layout: () => layout(), save: () => {}, pause: () => { held = {}; joy = null; stopCharge(false); }, resume: () => {},
      close: () => { if (A) A.end(); },
      back: () => (charging ? (stopCharge(false), true) : false),
      keys(k) { return key(k, true); }
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean: Game.clean, merge: Game.merge }), () => { if (!F.busy) hud(); });
    const P = K.prefs(ID, { diff: 1, last: 0 });
    const C = F.canvas(F.q('canvas')), stage = F.q('.bd-stage'), pingB = F.q('.bd-ping'), throwB = F.q('.bd-throw'), sayEl = F.q('.bd-say');
    let mode = null, M = null, dv = null, keepSeen = null, tries = 0, Z = 30, cam = { x: 0, y: 0 }, W = 0, H = 0;
    let joy = null, held = {}, charging = false, charge = 0, aim = null, black = 0, stopT = 0, shake = 0, run = 0, runT = 0, slow = 1, beatT = 0, beat = 0, over = false;
    const fx = { rings: [], arcs: [], rips: [], bubs: [], sparks: [], nums: [] }, snow = Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), z: 0.3 + Math.random() * 0.7 }));
    const A = Sound(F);

    // ---- a dive begins
    function startLevel(n) { n = K.clamp(n | 0, 1, Game.LEVELS.length); mode = { kind: 'level', n }; keepSeen = null; tries = 0; P.set('last', n); begin(); }
    function salvage(day) { mode = { kind: 'salvage', day: day || '', seed: day ? 'day' + day : String(Date.now() % 1e9) }; keepSeen = null; tries = 0; begin(); }
    function begin() {
      F.unsheet(); over = false; black = 0;
      const L = mode.kind === 'level' ? Game.LEVELS[mode.n - 1] : null;
      M = L ? Game.parse(L) : Game.salvageMap(mode.seed);
      dv = Game.Dive(M, { diff: P.diff, seed: (mode.n || mode.seed) + ':' + tries, seen: keepSeen });
      keepSeen = dv.seen;
      cam.x = dv.s.x; cam.y = dv.s.y; Object.keys(fx).forEach(k => { fx[k] = []; }); joy = null; aim = null; stopCharge(false);
      layout(); hud();
      if (!tries) {
        if (L) { say(L.radio, 3600); const c = COACH[mode.n]; if (c) F.coach(c[0], c[1], { at: 'top' }); else F.coach.done(); }
        else { say(mode.day ? 'Today\'s wreck. Same for everyone.' : 'A new wreck. Take what you can carry.', 3200); F.coach('Bank loot at the bell before air ends', 'bank', { at: 'top' }); }
      }
      if (L && L.chalk) camFit();
      LP.start();
    }
    function retry() { tries++; begin(); }
    function camFit() { cam.x = dv.s.x; cam.y = dv.s.y; }

    // ---- what kept data says
    const stars = n => D.state.st[n] || 0;
    function hud() {
      if (!dv) return;
      const set = (k, a, b) => { F.q('[data-k="' + k + '"]').textContent = a; F.q('[data-v="' + k + '"]').innerHTML = b; };
      if (mode.kind === 'level') {
        const g = M.items.filter(i => i.k === 'glint').length;
        set('a', 'Dive', mode.n + '<small>/' + Game.LEVELS.length + '</small>');
        set('b', 'Glint', dv.s.glint + '/' + g);
        set('c', 'Best', stars(mode.n) ? K.stars(stars(mode.n)) : '–');
      } else {
        set('a', mode.day ? 'Daily' : 'Salvage', String(dv.s.score));
        set('b', 'Carrying', dv.s.carry.length + '<small>/' + Game.CARRY + '</small>');
        set('c', 'Best', String(mode.day ? Math.max(D.state.d[mode.day] || 0, 0) : D.state.best));
      }
      throwB.hidden = !dv.s.bottles; throwB.querySelector('sup').textContent = dv.s.bottles > 1 ? dv.s.bottles : '';
      C.el.setAttribute('aria-label', mode.kind === 'level' ? (dv.s.has ? 'Back to the bell' : 'Find what knocks') : 'Salvage');
    }
    let sayT = 0;
    function say(text, ms) { sayEl.innerHTML = text; sayEl.classList.add('on'); F.stop(sayT); sayT = F.later(() => sayEl.classList.remove('on'), ms || 3000); }

    // ---- input: a thumb that swims anywhere, a tap that clicks
    F.off(K.drag(C.el, {
      down(p) { if (!dv || over) return false; A.up(); joy = { x0: p.x, y0: p.y, x: p.x, y: p.y, t: performance.now() }; },
      move(p) { if (!joy) return; joy.x = p.x; joy.y = p.y; const R = jr(), dx = p.x - joy.x0, dy = p.y - joy.y0, d = Math.hypot(dx, dy); if (d > R * 1.35) { joy.x0 = p.x - dx / d * R * 1.35; joy.y0 = p.y - dy / d * R * 1.35; } },
      up(p) { const j = joy; joy = null; if (j && !p.moved && performance.now() - j.t < 300) doPing(0); },
      cancel() { joy = null; }
    }));
    const jr = () => Math.max(40, Math.min(56, Math.min(W, H) * 0.12));
    F.off(K.drag(pingB, {
      down() { if (!dv || over) return false; A.up(); charging = true; charge = 0; pingB.classList.add('on'); },
      up(p) { stopCharge(!p.lost || charge > 0.05); },
      cancel() { stopCharge(false); }
    }));
    function stopCharge(fire) {
      if (!charging) return; charging = false; pingB.classList.remove('on'); pingB.style.setProperty('--c', 0);
      if (fire) doPing(charge < 0.12 ? 0 : Math.min(1, (charge - 0.05) / 0.85));
      charge = 0;
    }
    function doPing(power) {
      if (!dv || over || dv.s.dead || dv.s.won) return;
      dv.ping(power);
      if (mode.kind === 'level' && ((mode.n === 2 && !power) || (mode.n === 3 && power > 0.3))) F.coach.done();
    }
    // a bottle: drag from the button to a place, or tap for a throw ahead
    F.off(K.drag(throwB, {
      down() { if (!dv || !dv.s.bottles || over) return false; A.up(); aim = null; },
      move(p) { const r = throwB.getBoundingClientRect(), c = C.el.getBoundingClientRect(), x = r.left + p.x - c.left, y = r.top + p.y - c.top; aim = (x >= 0 && y >= 0 && x <= W && y <= H) ? toWorld(x, y) : null; },
      up(p) { const a = aim; aim = null; if (p.lost) return; if (a) dv.throwTo(a[0], a[1]); else if (!p.moved) dv.throwTo(dv.s.x + dv.s.fx * 5, dv.s.y + dv.s.fy * 5); else return; if (mode.kind === 'level' && mode.n === 7) F.coach.done(); hud(); },
      cancel() { aim = null; }
    }));
    function key(k, down) {
      if (!dv) return false;
      const dir = { ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowUp: 'u', w: 'u', ArrowDown: 'n', s: 'n' }[k];
      if (dir) { held[dir] = down; if (down) A.up(); return true; }
      if (k === 'Shift') { held.fast = down; return true; }
      if (k === ' ') { if (down && !charging && !over) { A.up(); charging = true; charge = 0; pingB.classList.add('on'); } else if (!down) stopCharge(true); return true; }
      if (!down) return false;
      if (k === 'c') { A.up(); doPing(0); return true; }
      if (k === 't') { if (dv.throwTo(dv.s.x + dv.s.fx * 5, dv.s.y + dv.s.fy * 5)) hud(); return true; }
      if (k === 'l') { levels(); return true; }
      if (k === 'Enter' && over) return false;
      return false;
    }
    F.on(F.panel.ownerDocument, 'keyup', e => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; key(k, false); });
    F.on(F.panel.ownerDocument.defaultView || window, 'blur', () => { held = {}; stopCharge(false); });
    function want() {
      if (joy) { const R = jr(); let x = (joy.x - joy.x0) / R, y = (joy.y - joy.y0) / R; const m = Math.hypot(x, y); if (m < 0.12) return { mx: 0, my: 0 }; if (m > 1) { x /= m; y /= m; } return { mx: x, my: y }; }
      let x = (held.r ? 1 : 0) - (held.l ? 1 : 0), y = (held.n ? 1 : 0) - (held.u ? 1 : 0); const m = Math.hypot(x, y) || 1, f = held.fast ? 1 : 0.55;
      return { mx: x / m * f, my: y / m * f };
    }

    // ---- the frame
    const LP = F.loop(frame, false);
    function frame(dt) {
      if (!dv) return;
      const t = performance.now() / 1000;
      if (charging) { charge = Math.min(1, charge + dt / 0.9); pingB.style.setProperty('--c', charge.toFixed(3)); }
      // a close call goes slow
      let near = 99; dv.preds.forEach(Q => { if (Q.mode === 'hunt' || Q.mode === 'search') near = Math.min(near, Math.hypot(Q.x - dv.s.x, Q.y - dv.s.y)); });
      slow += ((near < 2.2 && dv.s.hidden && !K.still() ? 0.45 : 1) - slow) * Math.min(1, dt * 6);
      const inp = want();
      if (inp.mx || inp.my) { if (mode.kind === 'level' && mode.n === 1) F.coach.done(); }
      if (stopT > 0) stopT -= dt;
      else if (!over) { const st = dt * slow, n = st > 0.026 ? 2 : 1; for (let i = 0; i < n; i++) dv.step(st / n, inp); }
      if (mode.kind === 'level' && ((dv.s.hidden && mode.n === 6) || ((mode.n === 4 || mode.n === 5) && dv.s.t > 7))) F.coach.done();
      events(t);
      // the camera: ahead of you a little, as far as the wreck goes
      const lx = dv.s.x + dv.s.vx * 0.35, ly = dv.s.y + dv.s.vy * 0.35;
      cam.x += (lx - cam.x) * Math.min(1, dt * 4); cam.y += (ly - cam.y) * Math.min(1, dt * 4);
      const vw = W / Z, vh = H / Z;
      cam.x = M.w <= vw ? M.w / 2 : K.clamp(cam.x, vw / 2 - 0.5, M.w - vw / 2 + 0.5);
      cam.y = M.h <= vh ? M.h / 2 : K.clamp(cam.y, vh / 2 - 0.5, M.h - vh / 2 + 0.5);
      // the heart: faster when it is near
      let pd = 99; dv.preds.forEach(Q => { if (Q.mode !== 'sleep') pd = Math.min(pd, Math.hypot(Q.x - dv.s.x, Q.y - dv.s.y)); });
      if (pd < 7 && !over) { if ((beatT -= dt) <= 0) { beatT = 0.32 + pd * 0.08; beat = 1 - pd / 7; A.play('beat', { g: beat }); } } else beatT = 0;
      beat = Math.max(0, beat - dt * 2.2);
      shake = Math.max(0, shake - dt * 3);
      if (runT > 0 && (runT -= dt) <= 0) run = 0;
      // bubbles: none while you are still or hidden (you hold your breath)
      if (dv.s.sp > 0.3 && !dv.s.hidden && !over && Math.random() < dt * (3 + dv.s.sp * 3)) fx.bubs.push({ x: dv.s.x + (Math.random() - 0.5) * 0.2, y: dv.s.y - 0.15, t: 0, r: 1 + Math.random() * 2.2 });
      age(dt);
      if (black > 0 && !over) black = Math.max(0, black - dt * 1.5);
      draw(t);
      A.tick(dt, dv);
    }
    function age(dt) {
      ['rings', 'arcs', 'rips', 'bubs', 'sparks', 'nums'].forEach(k => { fx[k] = fx[k].filter(f => (f.t += dt) < (f.T || 1)); });
      fx.bubs.forEach(b => { b.y -= dt * 1.4; b.x += Math.sin(b.t * 9 + b.r) * dt * 0.3; });
      fx.sparks.forEach(b => { b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 0.9; b.vy *= 0.9; });
    }
    function events(t) {
      const s = dv.s;
      dv.out.splice(0).forEach(e => {
        switch (e.e) {
          case 'ping': A.play(e.big ? 'ping' : 'click', { power: e.power, x: e.x, y: e.y, quiet: e.quiet }); A.echoes(e, dv); break;
          case 'noise': if (e.kind === 'swim') { fx.rings.push({ x: e.x, y: e.y, t: 0, T: 0.5, r: 1.2, c: AMBER }); A.play('swim'); } break;
          case 'heard': fx.rips.push({ x: e.x, y: e.y, tx: e.tx, ty: e.ty, t: 0, T: 1.1 }); A.play('stir', { x: e.x, y: e.y }); if (e.woke) say('It woke.', 1600); break;
          case 'pclick': { const Q = dv.preds[e.i], d = Math.hypot(e.x - s.x, e.y - s.y); fx.rings.push({ x: e.x, y: e.y, t: 0, T: e.mode === 'sleep' ? 1.6 : 0.9, r: e.mode === 'sleep' ? 1.4 : e.mode === 'hunt' ? 3.2 : 2.4, c: '255,110,90' }); fx.arcs.push({ a: Math.atan2(e.y - s.y, e.x - s.x), d, t: 0, T: 0.7, sleep: e.mode === 'sleep', i: e.i }); A.play('chitter', { x: e.x, y: e.y, sleep: Q && Q.mode === 'sleep' }); break; }
          case 'shape': A.play('shape', { x: e.x, y: e.y }); break;
          case 'take': {
            run++; runT = 6; stopT = 0.06; shake = Math.max(shake, 0.15);
            for (let i = 0; i < 12; i++) { const a = Math.random() * 6.28, v = 1 + Math.random() * 2; fx.sparks.push({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, T: 0.6, c: e.k === 'bottle' ? GLOW : AMBER }); }
            A.play('take', { up: Math.min(10, run * 2) });
            if (e.k === 'find') { const f = Game.LEVELS[mode.n - 1].find; say('<b>' + K.esc(f[0]) + '</b> ' + K.esc(f[1]) + '<br>' + K.esc(f[2]), 5200); fx.nums.push({ x: e.x, y: e.y, t: 0, T: 1, text: f[0] }); }
            else if (e.k === 'glint') fx.nums.push({ x: e.x, y: e.y, t: 0, T: 1, text: '★' });
            else if (e.k === 'loot') fx.nums.push({ x: e.x, y: e.y, t: 0, T: 1, text: '+' + e.v });
            else if (e.k === 'bottle') { fx.nums.push({ x: e.x, y: e.y, t: 0, T: 1, text: 'Bottle' }); if (mode.kind === 'level' && mode.n !== 7) F.coach('Drag from Throw to toss the bottle', 'throw', { at: 'top' }); }
            hud(); break;
          }
          case 'bank': A.play('bank'); fx.nums.push({ x: e.x, y: e.y - 0.6, t: 0, T: 1.2, text: '+' + e.v }); hud(); break;
          case 'full': F.flash('Hands full', 900, 0.3); break;
          case 'throw': A.play('throw'); break;
          case 'clink': A.play('clink', { x: e.x, y: e.y }); fx.rings.push({ x: e.x, y: e.y, t: 0, T: 0.9, r: 3, c: GLOW }); break;
          case 'bump': A.play('bump', { hard: e.hard }); if (e.hard) shake = Math.max(shake, 0.25); break;
          case 'caught': case 'dead': if (e.e === 'dead') died(e.why); break;
          case 'won': won(); break;
        }
      });
    }
    function died(why) {
      A.play(why === 'air' ? 'gasp' : 'taken'); black = 1; run = 0;
      if (mode.kind === 'salvage') { over = true; F.later(() => endRun(why), 450); return; }
      F.flash(why === 'air' ? 'Out of air' : 'Caught', 700, 0.42);
      F.later(() => { if (F.open && dv && dv.s.dead) retry(); }, 420);
    }

    // ---- the end of a dive
    function won() {
      over = true; A.play('won');
      const n = mode.n, st = dv.stars(), was = stars(n), g = M.items.filter(i => i.k === 'glint').length, last = n === Game.LEVELS.length;
      if (st > was) D.state.st[n] = st;
      D.state.at = Math.max(D.state.at, Math.min(Game.LEVELS.length + 1, n + 1)); D.save();
      hud();
      const f = Game.LEVELS[n - 1].find;
      F.later(() => {
        if (!F.open) return;
        F.result({
          title: last ? 'The bell is quiet' : 'Dive ' + n, stars: st, party: st === 3 || last,
          html: '<p class="bd-found">' + K.icon('tag') + '<b>' + K.esc(f[0]) + '</b>' + (last ? ' · ' + K.esc(Game.ENDLINE) : '') + '</p>',
          rows: [['Time', K.clock(dv.s.t * 1000)], ['Glint', dv.s.glint + '/' + g], ['Heard', dv.s.heard ? K.plural(dv.s.heard, 'time') : 'never']],
          buttons: [{ label: 'Again', icon: 'restart', run: () => { startLevel(n); return false; } },
            last ? { label: 'Salvage run', icon: 'target', go: true, run: () => { salvage(); return false; } } : { label: 'Next', icon: 'next', go: true, run: () => { startLevel(n + 1); return false; } }]
        });
      }, 380);
    }
    function endRun(why) {
      const sc = dv.s.score, day = mode.day;
      let better = false;
      if (day) { better = sc > (D.state.d[day] == null ? -1 : D.state.d[day]); if (better) D.state.d[day] = sc; K.daily(ID, sc + ' salvaged', { day }); }
      else { better = sc > D.state.best; if (better) D.state.best = sc; }
      D.state.runs++; D.save(); hud();
      F.result({
        title: why === 'air' ? 'Air gone' : 'Caught', stars: null, party: better && sc > 0,
        rows: [['Salvage', sc, better && sc > 0], ['Best', day ? D.state.d[day] : D.state.best]],
        buttons: [{ label: 'Dives', icon: 'grid', run: () => { levels(); return false; } }, { label: day ? 'Again' : 'New wreck', icon: 'restart', go: true, run: () => { day ? salvage(day) : salvage(); return false; } }]
      });
    }

    // ---- the dives, the salvage run, and what hangs in the bell
    function levels() {
      const at = D.state.at, today = K.dayKey(), dd = D.state.d[today];
      const cells = Game.LEVELS.map((L, i) => { const n = i + 1, st = stars(n), locked = n > at; return `<button class="ck-cell${st ? ' done' : ''}" data-n="${n}"${mode && mode.n === n ? ' aria-current="true"' : ''}${locked ? ' disabled' : ''} aria-label="Dive ${n}">${n}${st ? K.stars(st) : locked ? K.icon('lock') : ''}</button>`; }).join('');
      const finds = Game.LEVELS.map((L, i) => (stars(i + 1) ? `<li><b>${K.esc(L.find[0])}</b><span>${K.esc(L.find[1])} ${K.esc(L.find[2])}</span></li>` : '')).join('');
      const s = F.sheet({ title: 'Dives', html: `<div class="ck-cells bd-cells">${cells}</div>
        <div class="bd-modes"><button type="button" class="ck-b go" data-run="salvage">${K.icon('target')}Salvage run<small>Best ${D.state.best}</small></button>
        <button type="button" class="ck-b" data-run="daily">${K.icon('calendar')}Daily wreck<small>${dd == null ? 'Today' : 'Today ' + dd}</small></button></div>
        ${finds ? '<h4 class="bd-h">In the bell</h4><ul class="bd-finds">' + finds + '</ul>' : ''}` });
      s.body.addEventListener('click', e => {
        const b = e.target.closest('[data-n]'), r = e.target.closest('[data-run]');
        if (b && !b.disabled) startLevel(+b.dataset.n);
        else if (r) r.dataset.run === 'daily' ? salvage(today) : salvage();
      });
    }
    function settings() {
      const box = K.el('div', { class: 'bd-set' });
      box.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => { F.setSound(v); if (v) A.up(); } }));
      const lab = K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, 'Difficulty'), K.seg({ options: Game.DIFF.map((d, i) => [i, d.name]), value: P.diff, onChange: v => { P.set('diff', +v); } })]);
      box.append(lab);
      box.append(K.el('button', { type: 'button', class: 'ck-b no', onclick: async () => {
        if (!(await F.confirm({ title: 'Start over?', text: 'All stars, finds and bests are wiped.', ok: 'Start over', no: true }))) return;
        const f = Game.clean({}); Object.keys(D.state).forEach(k => { delete D.state[k]; }); Object.assign(D.state, f); D.save(); F.unsheet(); startLevel(1);
      } }, 'Start over'));
      F.sheet({ title: 'Settings', node: box, buttons: [{ label: 'Done', go: true }], closed: () => { if (dv && mode.kind === 'level' && dv.s.t < 0.5) begin(); } });
    }

    // ---- sizes
    function layout() {
      W = stage.clientWidth; H = stage.clientHeight; if (!W || !H) return;
      C.size(W, H);
      Z = Math.round(K.clamp(Math.min(W, H) / 11, 26, 44));
      if (M && M.w * Z > W && M.w * Z < W * 1.12) Z = Math.floor(W / M.w);
      if (dv) draw(performance.now() / 1000);
    }
    const toScreen = (x, y) => [(x - cam.x) * Z + W / 2, (y - cam.y) * Z + H / 2];
    const toWorld = (x, y) => [(x - W / 2) / Z + cam.x, (y - H / 2) / Z + cam.y];

    // ---- drawing
    function draw(t) {
      const g = C.clear(), s = dv.s, still = K.still();
      g.fillStyle = WATER; g.fillRect(0, 0, W, H);
      g.save();
      if (shake > 0 && !still) g.translate((Math.random() - 0.5) * shake * 10, (Math.random() - 0.5) * shake * 10);
      // marine snow drifts past
      g.fillStyle = 'rgba(180,210,200,.16)';
      snow.forEach(p => { let x = (p.x * W - cam.x * Z * p.z * 0.35 + (still ? 0 : t * 4 * p.z)) % W, y = (p.y * H - cam.y * Z * p.z * 0.35 + (still ? 0 : t * 7 * p.z)) % H; if (x < 0) x += W; if (y < 0) y += H; g.fillRect(x, y, 1.4 * p.z, 1.4 * p.z); });
      const x0 = Math.max(0, Math.floor(cam.x - W / 2 / Z) - 1), x1 = Math.min(M.w - 1, Math.ceil(cam.x + W / 2 / Z) + 1), y0 = Math.max(0, Math.floor(cam.y - H / 2 / Z) - 1), y1 = Math.min(M.h - 1, Math.ceil(cam.y + H / 2 / Z) + 1);
      walls(g, x0, x1, y0, y1, t);
      // the hose, from the bell to you
      g.beginPath(); s.hose.forEach((p, i) => { const q = toScreen(p[0], p[1]); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); { const q = toScreen(s.x, s.y); g.lineTo(q[0], q[1]); }
      g.strokeStyle = 'rgba(216,180,106,.38)'; g.lineWidth = Math.max(2, Z * 0.07); g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke();
      bell(g, t);
      dv.items.forEach(it => item(g, it, t));
      // the pings: rings that run out, sparks where they meet a wall
      s.pings.forEach(Pg => {
        const q = toScreen(Pg.x, Pg.y), k = 1 - Pg.r / Pg.range;
        g.beginPath(); g.arc(q[0], q[1], Math.max(1, Pg.r * Z), 0, 6.283); g.strokeStyle = 'rgba(' + GLOW + ',' + (0.5 * k).toFixed(3) + ')'; g.lineWidth = Pg.big ? 2 : 1.2; g.stroke();
        g.fillStyle = 'rgba(' + GLOW + ',.95)';
        for (let i = Math.max(0, Pg.k - 60); i < Pg.k; i++) { const h = Pg.hits[i], a = 1 - (Pg.r - h.d) / 0.9; if (a <= 0) continue; const p = toScreen(h.x, h.y); g.globalAlpha = a; g.fillRect(p[0] - 1.5, p[1] - 1.5, 3, 3); }
        g.globalAlpha = 1;
      });
      s.flying.forEach(B => { const k = B.t / B.T, p = toScreen(B.x0 + (B.x - B.x0) * k, B.y0 + (B.y - B.y0) * k - Math.sin(k * Math.PI) * 0.8); g.fillStyle = 'rgba(' + GLOW + ',.9)'; g.beginPath(); g.arc(p[0], p[1], Z * 0.1, 0, 6.283); g.fill(); });
      fx.rings.forEach(f => { const p = toScreen(f.x, f.y), k = f.t / f.T; g.beginPath(); g.arc(p[0], p[1], Z * f.r * (0.3 + k * 0.7), 0, 6.283); g.strokeStyle = 'rgba(' + f.c + ',' + (0.5 * (1 - k)).toFixed(3) + ')'; g.lineWidth = 1.5; g.stroke(); });
      preds(g, t);
      diver(g, t);
      fx.bubs.forEach(b => { const p = toScreen(b.x, b.y); g.beginPath(); g.arc(p[0], p[1], b.r, 0, 6.283); g.strokeStyle = 'rgba(200,240,255,' + (0.5 * (1 - b.t)).toFixed(3) + ')'; g.lineWidth = 1; g.stroke(); });
      fx.sparks.forEach(b => { const p = toScreen(b.x, b.y); g.fillStyle = 'rgba(' + b.c + ',' + (1 - b.t / b.T).toFixed(3) + ')'; g.fillRect(p[0] - 1.5, p[1] - 1.5, 3, 3); });
      g.textAlign = 'center'; g.font = '700 14px ' + (K.colors().font || 'sans-serif');
      fx.nums.forEach(f => { const p = toScreen(f.x, f.y), k = f.t / f.T; g.fillStyle = 'rgba(255,230,170,' + (1 - k * k).toFixed(3) + ')'; g.fillText(f.text, p[0], p[1] - Z * 0.5 - k * Z); });
      // what you aim a bottle at, what a held ping will reach
      if (aim) { const a = toScreen(s.x, s.y), b = toScreen(aim[0], aim[1]); g.setLineDash([4, 5]); g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo((a[0] + b[0]) / 2, Math.min(a[1], b[1]) - Z, b[0], b[1]); g.strokeStyle = 'rgba(' + GLOW + ',.7)'; g.lineWidth = 1.5; g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(b[0], b[1], Z * 0.35, 0, 6.283); g.stroke(); }
      if (charging && charge >= 0.12) { const a = toScreen(s.x, s.y), p = Math.min(1, (charge - 0.05) / 0.85); g.setLineDash([3, 6]); g.beginPath(); g.arc(a[0], a[1], (7 + 11 * p) * Z, 0, 6.283); g.strokeStyle = 'rgba(' + GLOW + ',' + (0.25 + 0.2 * p).toFixed(3) + ')'; g.lineWidth = 1.5; g.stroke(); g.setLineDash([]); }
      g.restore();
      pointer(g, t);
      stick(g);
      // the heart, the dark
      if (beat > 0.02 && !still) { const r = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75); r.addColorStop(0, 'rgba(120,0,0,0)'); r.addColorStop(1, 'rgba(150,10,10,' + (0.45 * beat).toFixed(3) + ')'); g.fillStyle = r; g.fillRect(0, 0, W, H); }
      if (black > 0) { g.fillStyle = 'rgba(0,0,0,' + Math.min(1, black * 1.4).toFixed(3) + ')'; g.fillRect(0, 0, W, H); }
    }
    function walls(g, x0, x1, y0, y1) {
      const w = M.w, cell = M.cell, seen = dv.seen, lit = dv.lit, sol = (x, y) => x < 0 || y < 0 || x >= w || y >= M.h || cell[y * w + x] === 1;
      const chalk = new Path2D(), hot = [new Path2D(), new Path2D(), new Path2D(), new Path2D()], boxes = [];
      g.fillStyle = 'rgba(' + CHALK + ',.03)';
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i = y * w + x, c = cell[i]; if (!c || !seen[i]) continue;
        const p = toScreen(x, y);
        if (c === 2) { boxes.push([p, lit[i]]); continue; }
        g.fillRect(p[0], p[1], Z, Z);
        const L = lit[i] > 0.03 ? hot[Math.min(3, Math.floor(lit[i] * 4))] : null;
        const seg = (ax, ay, bx, by) => { chalk.moveTo(ax, ay); chalk.lineTo(bx, by); if (L) { L.moveTo(ax, ay); L.lineTo(bx, by); } };
        if (!sol(x, y - 1)) seg(p[0], p[1], p[0] + Z, p[1]);
        if (!sol(x, y + 1)) seg(p[0], p[1] + Z, p[0] + Z, p[1] + Z);
        if (!sol(x - 1, y)) seg(p[0], p[1], p[0], p[1] + Z);
        if (!sol(x + 1, y)) seg(p[0] + Z, p[1], p[0] + Z, p[1] + Z);
        const d = M.deco[i]; if (d) deco(g, d, p, lit[i]);
      }
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(' + CHALK + ',.26)'; g.lineWidth = 1.5; g.stroke(chalk);
      hot.forEach((path, k) => { const a = (k + 1) / 4; g.strokeStyle = 'rgba(' + GLOW + ',' + (a * 0.22).toFixed(3) + ')'; g.lineWidth = 6; g.stroke(path); g.strokeStyle = 'rgba(' + GLOW + ',' + a.toFixed(3) + ')'; g.lineWidth = 2; g.stroke(path); });
      // lockers: a tall box with slats, a place to hide
      boxes.forEach(b => { const p = b[0], a = 0.45 + b[1] * 0.55, m = Z * 0.12; g.strokeStyle = 'rgba(216,180,106,' + a.toFixed(3) + ')'; g.fillStyle = 'rgba(216,180,106,' + (a * 0.12).toFixed(3) + ')'; g.lineWidth = 1.6; g.fillRect(p[0] + m, p[1] + m * 0.5, Z - 2 * m, Z - m); g.strokeRect(p[0] + m, p[1] + m * 0.5, Z - 2 * m, Z - m); g.beginPath(); g.moveTo(p[0] + Z / 2, p[1] + m * 0.5); g.lineTo(p[0] + Z / 2, p[1] + Z - m * 0.5); for (let k = 0; k < 3; k++) { const y = p[1] + Z * (0.24 + k * 0.08); g.moveTo(p[0] + Z * 0.22, y); g.lineTo(p[0] + Z * 0.42, y); g.moveTo(p[0] + Z * 0.58, y); g.lineTo(p[0] + Z * 0.78, y); } g.stroke(); });
    }
    function deco(g, d, p, l) {
      g.save(); g.strokeStyle = 'rgba(' + (l > 0.05 ? GLOW : CHALK) + ',' + (0.35 + l * 0.6).toFixed(3) + ')'; g.lineWidth = 1.2;
      if (d === 'T') { g.strokeRect(p[0] + 1, p[1] + 1, Z - 2, Z - 2); for (let k = 0; k < 2; k++) { g.beginPath(); g.arc(p[0] + Z * (0.3 + k * 0.4), p[1] + Z * 0.5, Z * 0.13, 0, 6.283); g.stroke(); } }
      else if (d === 'D') { g.strokeRect(p[0] + Z * 0.1, p[1] + Z * 0.1, Z * 0.8, Z * 0.8); g.beginPath(); for (let k = 0; k < 4; k++) { g.moveTo(p[0] + Z * (0.22 + k * 0.15), p[1] + Z * 0.25); g.lineTo(p[0] + Z * (0.3 + k * 0.15), p[1] + Z * 0.8); } g.stroke(); }
      else if (d === 'c') { g.strokeRect(p[0] + Z * 0.08, p[1] + Z * 0.25, Z * 0.84, Z * 0.5); g.beginPath(); g.arc(p[0] + Z * 0.24, p[1] + Z * 0.5, Z * 0.1, 0, 6.283); g.stroke(); }
      g.restore();
    }
    function bell(g, t) {
      const p = toScreen(M.bell.x, M.bell.y - 0.38), s = dv.s, call = (s.has || s.carry.length) ? 0.5 + 0.5 * Math.sin(t * 5) : 0;
      const r = g.createRadialGradient(p[0], p[1], 2, p[0], p[1], Z * (1.6 + call * 0.6)); r.addColorStop(0, 'rgba(255,200,120,' + (0.32 + call * 0.25).toFixed(3) + ')'); r.addColorStop(1, 'rgba(255,200,120,0)');
      g.fillStyle = r; g.fillRect(p[0] - Z * 2.4, p[1] - Z * 2.4, Z * 4.8, Z * 4.8);
      const u = Z * 0.42;
      g.beginPath(); g.moveTo(p[0] - u * 1.1, p[1] + u * 0.7); g.quadraticCurveTo(p[0] - u * 0.9, p[1] + u * 0.2, p[0] - u * 0.75, p[1] - u * 0.3); g.quadraticCurveTo(p[0], p[1] - u * 1.35, p[0] + u * 0.75, p[1] - u * 0.3); g.quadraticCurveTo(p[0] + u * 0.9, p[1] + u * 0.2, p[0] + u * 1.1, p[1] + u * 0.7); g.closePath();
      g.fillStyle = '#7a5a26'; g.fill(); g.strokeStyle = BRASS; g.lineWidth = 2; g.stroke();
      g.strokeStyle = 'rgba(255,230,170,.75)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(p[0] - u * 0.45, p[1] + u * 0.45); g.quadraticCurveTo(p[0] - u * 0.5, p[1] - u * 0.35, p[0] - u * 0.1, p[1] - u * 0.75); g.stroke();
      g.beginPath(); g.moveTo(p[0] - u * 1.15, p[1] + u * 0.72); g.lineTo(p[0] + u * 1.15, p[1] + u * 0.72); g.strokeStyle = BRASS; g.lineWidth = 2.5; g.stroke();
      g.beginPath(); g.moveTo(p[0], p[1] - u * 1.05); g.lineTo(p[0], p[1] - u * 1.6); g.strokeStyle = 'rgba(216,180,106,.6)'; g.lineWidth = 1.5; g.stroke();
      // what was found hangs under it
      const n = mode.kind === 'level' ? Object.keys(D.state.st).length : 0;
      for (let k = 0; k < Math.min(12, n); k++) { const x = p[0] + (k - (Math.min(12, n) - 1) / 2) * u * 0.24, l = u * (0.35 + (k % 3) * 0.12) + Math.sin(t * 1.3 + k) * 1.5; g.strokeStyle = 'rgba(216,180,106,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, p[1] + u * 0.7); g.lineTo(x, p[1] + u * 0.7 + l); g.stroke(); g.fillStyle = BRASS; g.fillRect(x - 1.5, p[1] + u * 0.7 + l, 3, 4); }
    }
    // the light that knocks, or what an echo showed
    function item(g, it, t) {
      if (it.taken) return;
      const p = toScreen(it.x, it.y), off = p[0] < -Z || p[1] < -Z || p[0] > W + Z || p[1] > H + Z;
      if (it.k === 'find') {
        knock(g, p, t, 0);
        if (off) return;
        const r = g.createRadialGradient(p[0], p[1], 1, p[0], p[1], Z * 0.9); r.addColorStop(0, 'rgba(' + AMBER + ',.55)'); r.addColorStop(1, 'rgba(' + AMBER + ',0)'); g.fillStyle = r; g.fillRect(p[0] - Z, p[1] - Z, Z * 2, Z * 2);
        g.fillStyle = 'rgba(255,226,170,.95)'; g.beginPath(); g.moveTo(p[0], p[1] - Z * 0.2); g.lineTo(p[0] + Z * 0.16, p[1]); g.lineTo(p[0], p[1] + Z * 0.2); g.lineTo(p[0] - Z * 0.16, p[1]); g.closePath(); g.fill();
        return;
      }
      // loot glimmers now and then in the dark, so a wreck has places to go; an echo shows it plainly
      const glim = it.k === 'loot' && !it.seen ? Math.max(0, Math.sin(t * 1.3 + it.id * 2.1)) ** 8 * 0.5 : 0;
      const a = Math.max(it.lit, it.seen ? 0.3 : 0, glim); if (a <= 0.01 || off) return;
      g.globalAlpha = a;
      if (it.k === 'glint' || it.k === 'loot') {
        const r = Z * (it.k === 'loot' ? 0.2 + Math.min(0.12, (it.v || 10) / 400) : 0.16), tw = 0.75 + 0.25 * Math.sin(t * 6 + it.id);
        g.fillStyle = it.k === 'loot' ? 'rgba(255,214,120,1)' : 'rgba(235,250,255,1)';
        g.beginPath(); for (let k = 0; k < 8; k++) { const ang = k * Math.PI / 4, rr = k % 2 ? r * 0.35 : r * tw; g.lineTo(p[0] + Math.cos(ang) * rr, p[1] + Math.sin(ang) * rr); } g.closePath(); g.fill();
      } else if (it.k === 'bottle') {
        g.strokeStyle = 'rgba(' + GLOW + ',1)'; g.lineWidth = 1.6; g.save(); g.translate(p[0], p[1]); g.rotate(0.5);
        K.rr(g, -Z * 0.1, -Z * 0.08, Z * 0.2, Z * 0.32, Z * 0.06); g.stroke(); g.strokeRect(-Z * 0.04, -Z * 0.22, Z * 0.08, Z * 0.14); g.restore();
      }
      g.globalAlpha = 1;
    }
    function knock(g, p, t, ph) {
      const k = ((t + ph) % 2.4) / 2.4; if (k > 0.55) return;
      const q = k / 0.55;
      for (let j = 0; j < 2; j++) { const qq = q - j * 0.18; if (qq <= 0) continue; g.beginPath(); g.arc(p[0], p[1], Z * (0.3 + qq * 1.5), 0, 6.283); g.strokeStyle = 'rgba(' + AMBER + ',' + (0.55 * (1 - qq)).toFixed(3) + ')'; g.lineWidth = 2; g.stroke(); }
    }
    function preds(g, t) {
      const s = dv.s;
      dv.preds.forEach(Q => {
        const p = toScreen(Q.x, Q.y);
        if (Q.knock) knock(g, p, t, 1.1 + Q.i * 0.7);
        // a shape that crosses your echo
        if (Q.flash > 0.02) {
          const pts = [[Q.x, Q.y]].concat(Q.trail).slice(0, 8).map(q => toScreen(q[0], q[1])), a = Math.min(1, Q.flash * 1.3);
          for (let k = pts.length - 1; k > 0; k--) { g.beginPath(); g.moveTo(pts[k][0], pts[k][1]); g.lineTo(pts[k - 1][0], pts[k - 1][1]); g.strokeStyle = 'rgba(' + PALE + ',' + (a * (1 - k / 9)).toFixed(3) + ')'; g.lineWidth = Z * (0.55 - k * 0.055); g.lineCap = 'round'; g.stroke(); }
          // a blind head: no eyes, a long mouth
          const d = pts[1] ? Math.atan2(p[1] - pts[1][1], p[0] - pts[1][0]) : 0;
          g.save(); g.translate(p[0], p[1]); g.rotate(d);
          g.fillStyle = 'rgba(' + PALE + ',' + a.toFixed(3) + ')'; g.beginPath(); g.ellipse(0, 0, Z * 0.42, Z * 0.3, 0, 0, 6.283); g.fill();
          g.strokeStyle = 'rgba(120,20,20,' + a.toFixed(3) + ')'; g.lineWidth = 2; g.beginPath(); g.moveTo(Z * 0.4, 0); g.quadraticCurveTo(Z * 0.1, Z * 0.12, -Z * 0.12, Z * 0.06); g.stroke();
          g.restore();
        }
      });
      // its clicks, felt from where they come
      const me = toScreen(s.x, s.y);
      fx.arcs.forEach(f => { const k = f.t / f.T, near = K.clamp(1 - f.d / 14, 0.12, 1) * (f.sleep ? 0.5 : 1), R = Z * (1.05 + k * 0.5); g.beginPath(); g.arc(me[0], me[1], R, f.a - 0.32, f.a + 0.32); g.strokeStyle = 'rgba(255,110,90,' + (near * (1 - k)).toFixed(3) + ')'; g.lineWidth = 2.5; g.stroke(); });
      // a ripple runs to where it heard you
      fx.rips.forEach(f => { const k = f.t / f.T, x = f.x + (f.tx - f.x) * k, y = f.y + (f.ty - f.y) * k, p = toScreen(x, y), a = Math.atan2(f.ty - f.y, f.tx - f.x); for (let j = 0; j < 3; j++) { g.beginPath(); g.arc(p[0] - Math.cos(a) * j * Z * 0.3, p[1] - Math.sin(a) * j * Z * 0.3, Z * (0.5 + j * 0.15), a - 0.8, a + 0.8); g.strokeStyle = 'rgba(255,120,100,' + (0.45 * (1 - k) * (1 - j * 0.3)).toFixed(3) + ')'; g.lineWidth = 1.5; g.stroke(); } });
    }
    function diver(g, t) {
      const s = dv.s, p = toScreen(s.x, s.y), u = Z, ang = Math.atan2(s.fy, s.fx), kick = Math.sin(t * (4 + s.sp * 4)) * Math.min(1, s.sp / 1.5) * 0.5;
      // air: one ring round the diver
      const f = s.air / s.airMax, low = f < 0.25, blink = low && Math.sin(t * 10) < 0 ? 0.45 : 1;
      g.beginPath(); g.arc(p[0], p[1], u * 0.6, 0, 6.283); g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 3; g.stroke();
      g.beginPath(); g.arc(p[0], p[1], u * 0.6, -Math.PI / 2, -Math.PI / 2 + f * 6.283); g.strokeStyle = low ? 'rgba(255,90,80,' + blink + ')' : f < 0.45 ? 'rgba(' + AMBER + ',.95)' : 'rgba(150,235,255,.85)'; g.lineWidth = 3; g.lineCap = 'round'; g.stroke();
      g.save(); g.translate(p[0], p[1]); g.rotate(ang); g.globalAlpha = s.hidden ? 0.45 : 1;
      g.fillStyle = '#4b5d61'; g.strokeStyle = '#9fb3b0'; g.lineWidth = 1;
      for (let k = -1; k <= 1; k += 2) { g.save(); g.translate(-u * 0.34, k * u * 0.08); g.rotate(k * (0.25 + kick * k)); g.beginPath(); g.moveTo(0, 0); g.lineTo(-u * 0.24, k * u * 0.09); g.lineTo(-u * 0.22, -k * u * 0.03); g.closePath(); g.fill(); g.restore(); }
      g.beginPath(); g.ellipse(-u * 0.12, 0, u * 0.25, u * 0.15, 0, 0, 6.283); g.fill(); g.stroke();
      g.beginPath(); g.arc(u * 0.12, 0, u * 0.17, 0, 6.283); g.fillStyle = BRASS; g.fill(); g.strokeStyle = '#7a5a26'; g.stroke();
      g.beginPath(); g.arc(u * 0.17, 0, u * 0.08, 0, 6.283); g.fillStyle = '#123'; g.fill();
      if (s.has || s.carry.length) { g.fillStyle = 'rgba(255,226,170,.95)'; g.beginPath(); g.arc(u * 0.05, u * 0.2, u * 0.07, 0, 6.283); g.fill(); }
      g.restore();
      if (s.carry.length > 1) { g.fillStyle = 'rgba(255,214,120,.9)'; for (let k = 0; k < s.carry.length; k++) g.fillRect(p[0] - 7 + k * 6, p[1] + u * 0.72, 4, 4); }
    }
    // where to go when it is out of sight: an arrow at the edge
    function pointer(g, t) {
      const s = dv.s, f = dv.items.find(i => i.k === 'find' && !i.taken), goal = (s.has || s.carry.length >= Game.CARRY || (M.salvage && s.carry.length && s.air < s.airMax * 0.3)) ? M.bell : f;
      if (!goal) return;
      const p = toScreen(goal.x, goal.y), m = 22; if (p[0] > m && p[1] > m && p[0] < W - m && p[1] < H - m) return;
      const cx = W / 2, cy = H / 2, dx = p[0] - cx, dy = p[1] - cy, k = Math.min((W / 2 - m) / Math.abs(dx || 1e-6), (H / 2 - m) / Math.abs(dy || 1e-6)), x = cx + dx * k, y = cy + dy * k, a = Math.atan2(dy, dx);
      g.save(); g.translate(x, y); g.rotate(a); g.globalAlpha = 0.55 + 0.35 * Math.sin(t * 4);
      g.fillStyle = goal === M.bell ? BRASS : 'rgb(' + AMBER + ')'; g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, -8); g.lineTo(-2, 0); g.lineTo(-6, 8); g.closePath(); g.fill(); g.restore();
    }
    function stick(g) {
      if (!joy) return;
      const R = jr(), dx = joy.x - joy.x0, dy = joy.y - joy.y0, d = Math.min(R, Math.hypot(dx, dy)), a = Math.atan2(dy, dx), loud = Math.hypot(dx, dy) / R > Game.QUIET;
      g.beginPath(); g.arc(joy.x0, joy.y0, R, 0, 6.283); g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 1.5; g.stroke();
      g.beginPath(); g.arc(joy.x0, joy.y0, R * Game.QUIET, 0, 6.283); g.strokeStyle = 'rgba(255,255,255,.07)'; g.stroke();
      g.beginPath(); g.arc(joy.x0 + Math.cos(a) * d, joy.y0 + Math.sin(a) * d, 13, 0, 6.283); g.fillStyle = loud ? 'rgba(' + AMBER + ',.6)' : 'rgba(255,255,255,.28)'; g.fill();
    }

    F.peek = () => ({ ready: !!dv, dv, M, mode, Z, W, H, cam, over, D: D.state, at: (x, y) => { const r = C.el.getBoundingClientRect(), q = toScreen(x, y); return [r.left + q[0], r.top + q[1]]; } });

    // ---- go on where it was left: the dive one was at
    const last = P.last && P.last <= D.state.at ? P.last : Math.min(D.state.at, Game.LEVELS.length);
    startLevel(last);
  }

  // =========================================================================
  // Sound: every voice placed left or right, near or far, in a wet room
  // =========================================================================
  function Sound(F) {
    let ctx = null, out = null, dry = null, wet = null, verb = null, noiseB = null, amb = null, ok = false, knockT = 0, R = null;
    const S = {};
    S.up = () => {
      if (!F.soundOn) return null;
      ctx = ctx || K.audio(); if (!ctx) return null;
      if (!out) {
        try {
          out = ctx.createGain(); out.gain.value = 0.85;
          const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4; out.connect(comp); comp.connect(ctx.destination);
          dry = ctx.createGain(); dry.connect(out);
          verb = ctx.createConvolver(); verb.buffer = impulse(2.8); wet = ctx.createGain(); wet.gain.value = 0.35; verb.connect(wet); wet.connect(out);
          noiseB = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
          ok = true;
        } catch (e) { ok = false; }
      }
      ambience();
      return ok ? ctx : null;
    };
    function impulse(sec) { const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.6) * (i < 300 ? i / 300 : 1); } return b; }
    // one voice. o: { w: wave | 'noise', f, f2, q, ft (filter type), ff, ff2, at (s from now), a, d, g, pan, rev }
    function voice(o) {
      if (!ok || !F.soundOn) return;
      try {
        const t = ctx.currentTime + 0.005 + (o.at || 0), end = t + (o.a || 0.005) + o.d;
        let src;
        if (o.w === 'noise') { src = ctx.createBufferSource(); src.buffer = noiseB; src.loop = true; }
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
    const place = o => { if (!R || !o || o.x == null) return { pan: 0, k: 1 }; const dx = o.x - R.s.x, d = Math.hypot(dx, o.y - R.s.y); return { pan: K.clamp(dx / 8, -0.95, 0.95), k: 1 / (1 + d * 0.12), d }; };
    S.play = (n, o) => {
      if (!F.soundOn || !ok) return;
      o = o || {}; const p = place(o), pan = p.pan, k = p.k;
      switch (n) {
        case 'click': voice({ w: 'noise', ff: 4200, q: 3, d: 0.02, g: o.quiet ? 0.05 : 0.16, rev: 0.25, pan: o.quiet ? pan : 0 }); voice({ f: 2900, d: 0.03, g: 0.05, rev: 0.3 }); break;
        case 'ping': { const pw = o.power || 0.5; voice({ f: 1480, f2: 1420, a: 0.004, d: 0.32 + pw * 0.5, g: 0.12 + pw * 0.1, rev: 0.8 }); voice({ f: 2960, d: 0.12, g: 0.02 }); break; }
        case 'swim': voice({ w: 'noise', ff: 500, ff2: 300, q: 0.8, a: 0.06, d: 0.28, g: 0.035, rev: 0.2 }); break;
        case 'stir': voice({ f: 62, f2: 44, a: 0.3, d: 1.5, g: 0.16 * k + 0.03, pan, ft: 'lowpass', ff: 240, rev: 1 }); voice({ w: 'noise', ff: 240, ff2: 120, q: 2, a: 0.2, d: 0.9, g: 0.07 * k + 0.01, pan, rev: 0.8 }); break;
        case 'chitter': { const g = (o.sleep ? 0.012 : 0.03) * k + 0.004; for (let i = 0; i < 5; i++) voice({ at: i * 0.06, f: 2600 + Math.random() * 900, d: 0.02, g, pan, rev: 0.6 }); break; }
        case 'shape': voice({ f: 90, f2: 60, d: 0.35, g: 0.08, pan, ft: 'lowpass', ff: 300, rev: 0.8 }); break;
        case 'take': { const up = Math.pow(2, (o.up || 0) / 12); voice({ f: 880 * up, d: 0.08, g: 0.05, w: 'triangle' }); voice({ at: 0.07, f: 1320 * up, d: 0.16, g: 0.04, w: 'triangle' }); break; }
        case 'bank': for (let i = 0; i < 4; i++) voice({ at: i * 0.07, f: 1200 + i * 220, d: 0.12, g: 0.04, w: 'triangle', rev: 0.4 }); break;
        case 'throw': voice({ w: 'noise', ff: 900, ff2: 2000, q: 1, d: 0.2, g: 0.05 }); break;
        case 'clink': voice({ f: 2400, d: 0.25, g: 0.07 * k + 0.02, pan, rev: 0.9 }); voice({ at: 0.06, f: 3100, d: 0.2, g: 0.04 * k + 0.01, pan, rev: 0.9 }); voice({ at: 0.03, w: 'noise', ff: 3500, q: 3, d: 0.08, g: 0.08 * k, pan }); break;
        case 'bump': voice({ f: 160, f2: 110, d: o.hard ? 0.45 : 0.2, g: o.hard ? 0.14 : 0.05, rev: 0.7, w: 'triangle' }); break;
        case 'knock': for (let i = 0; i < 2; i++) voice({ at: i * 0.16, w: 'noise', ff: 420, q: 5, d: 0.09, g: 0.12 * k + 0.01, pan, rev: 0.8 }); break;
        case 'beat': { const g = 0.05 + 0.15 * (o.g || 0); voice({ f: 62, f2: 44, d: 0.11, g, rev: 0 }); voice({ at: 0.16, f: 58, f2: 42, d: 0.1, g: g * 0.6, rev: 0 }); break; }
        case 'taken': voice({ f: 50, f2: 30, a: 0.03, d: 1.2, g: 0.3, ft: 'lowpass', ff: 200, rev: 1 }); voice({ w: 'noise', ff: 300, ff2: 80, q: 1, a: 0.02, d: 0.9, g: 0.22, rev: 1 }); break;
        case 'gasp': voice({ w: 'noise', ff: 700, ff2: 1800, q: 1.2, a: 0.05, d: 0.5, g: 0.12 }); for (let i = 0; i < 8; i++) voice({ at: 0.3 + i * 0.05, f: 250 + Math.random() * 400, f2: 900, d: 0.06, g: 0.05 }); break;
        case 'won': [[1, 3, 0.1], [2, 2.2, 0.05], [2.76, 1.8, 0.04], [4.07, 1.2, 0.02]].forEach(([m, d, g]) => voice({ f: 392 * m, d, g, rev: 0.9 })); break;
      }
    };
    // the echoes of a ping: each direction answers in its own time
    S.echoes = (e, D) => {
      if (!F.soundOn || !ok) return;
      R = D; const best = [], secs = 16;
      e.hits.forEach((h, i) => { const sct = Math.floor(Math.atan2(h.y - e.y, h.x - e.x) / 6.2832 * secs + secs) % secs; if (!best[sct] || h.d < best[sct].d) best[sct] = h; });
      best.forEach(h => { if (!h) return; const at = h.d / (e.big ? 15 : 22) * 1.6, g = 0.045 * (1 - h.d / e.range) * (h.m === 2 ? 0.7 : 1), pan = K.clamp((h.x - D.s.x) / 8, -0.95, 0.95); if (g < 0.003) return; voice({ at, f: h.m === 2 ? 900 : 1450, d: e.big ? 0.3 : 0.12, g, pan, rev: 0.7 }); });
    };
    // the knocking you follow, from where it is
    S.tick = (dt, D) => {
      R = D; if (!ok || !F.soundOn) return;
      if ((knockT -= dt) > 0) return; knockT = 2.4;
      const f = D.items.find(i => i.k === 'find' && !i.taken); if (f) S.play('knock', { x: f.x, y: f.y });
      D.preds.forEach(Q => { if (Q.knock) F.later(() => S.play('knock', { x: Q.x, y: Q.y }), (0.6 + Q.i * 0.35) * 1000); });
    };
    function ambience() {
      if (!ok || amb || !F.soundOn) return;
      try {
        const g = ctx.createGain(); g.gain.value = 0; g.connect(out);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220; lp.connect(g);
        const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(); o1.frequency.value = 49; o2.frequency.value = 49.7; o1.connect(lp); o2.connect(lp);
        const ns = ctx.createBufferSource(); ns.buffer = noiseB; ns.loop = true; const nl = ctx.createBiquadFilter(); nl.type = 'lowpass'; nl.frequency.value = 180; ns.connect(nl); nl.connect(lp);
        [o1, o2, ns].forEach(x => x.start());
        g.gain.setTargetAtTime(0.025, ctx.currentTime, 1.5);
        amb = { g, nodes: [o1, o2, ns] };
      } catch (e) {}
    }
    S.end = () => { if (amb) { const a = amb; amb = null; try { a.g.gain.setTargetAtTime(0, ctx.currentTime, 0.2); setTimeout(() => a.nodes.forEach(x => { try { x.stop(); } catch (e) {} }), 900); } catch (e) {} } try { if (out) out.disconnect(); } catch (e) {} out = null; ok = false; };
    return S;
  }

  Cade.registerWidget({
    name: 'Bell Diver',
    description: 'Swim a black wreck by sonar, bring what knocks back to the bell, and stay quiet: something in there hunts by sound',
    icon: '🤿',
    tags: 'game,stealth,sonar,underwater,wreck,diving,echo,horror,mystery,levels,daily,salvage',
    open
  });
})();
