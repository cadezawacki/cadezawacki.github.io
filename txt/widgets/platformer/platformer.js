/* Tildewood — an ASCII platformer for Cade.txt.
 *
 * Tibb, a small lamp-keeper, climbs through four worlds of Tildewood (Fernfold
 * Meadow, Cinder Quarry, Gale Steeples, Moonmoss Hollow) relighting the great
 * lanterns. Eight levels a world; each world brings a new mechanic (springs and
 * moving rails, wall jumps with crumbling stone and conveyors, wind, updrafts and
 * switch gates, low gravity and the dash), three hidden gems a level, a level
 * timer for speedruns, and a boss or gauntlet at the end of every world. A level
 * editor paints tiles and creatures, checks that the exit can be reached, test-
 * plays instantly and shares levels as short codes (TW1:…).
 *
 * Play: arrows / WASD move, Space / Z / Up jump (hold for height), X dash (world
 * 4), P / Esc pause. Touch: a left/right pad and Jump / Dash buttons (swap sides
 * for left-handed play). Gamepad: stick or d-pad, A jump, B / X dash, Start.
 *
 * The engine below is DOM-free and exported for node (platformer.test.js): a
 * fixed 120 Hz step (acceleration and friction, variable jump height, coyote
 * time, jump buffering, corner correction, ledge assist, wall slide and wall
 * jump, dash), tiles and creatures, the level parser and share-code codec, a
 * reachability check over simulated jump arcs, an input-replay codec, a search
 * bot that finds a route through a level (used offline to record the shipped
 * routes) and the progress merge. The sim uses only + − × ÷, floor and sqrt,
 * so a replay plays out identically in every browser.
 *
 * Saves: best time and gems per level in Cade.syncedBlob('platformer') (merged
 * by best), your own levels and preferences on this device (Cade.store
 * cade-platformer-*). Level maps live in platformer-levels.js, loaded on demand.
 * All levels, art, names and sounds are original. */
(function () {
  'use strict';

  // =====================================================================
  // ENGINE (pure: no DOM — unit-checked in node by platformer.test.js)
  // =====================================================================
  var TPS = 120, DT = 1 / TPS, EPS = 1e-6;
  var PW = 0.62, PH = 0.82;                     // Tibb's hitbox, in tiles
  var K = {
    run: 7.4, acc: 78, dec: 92, turn: 150, airAcc: 54, airDec: 20, airTurn: 80,
    g: 56, fallMul: 1.5, cutMul: 2.9, apexMul: 0.55, apexV: 2.6, maxFall: 18.5,
    jumpV: 19.2, coyote: 12, buffer: 14,
    slideMax: 3.6, wjVx: 8.8, wjVy: 17.4, wjLock: 11, wallCoyote: 7,
    dashV: 21, dashT: 15, dashEndMul: 0.45,
    springV: 25.5, stompV: 12.5, stompHiV: 17.5,
    corner: 0.36, ledge: 0.32,
    conv: 3.4, windV: 3.6, windRamp: 16, updraft: 120, upMax: 9.5, lowG: 0.6,
    platV: 2.6, platPause: 54,
    respawn: 54
  };
  var MAX_W = 240, MAX_H = 64;

  // input bits
  var IN_L = 1, IN_R = 2, IN_U = 4, IN_D = 8, IN_J = 16, IN_X = 32;

  // tile codes
  var T_EMPTY = 0, T_SOLID = 1, T_ONEWAY = 2, T_SPIKE = 3, T_SPIKED = 4, T_CRUMBLE = 5, T_CONVL = 6, T_CONVR = 7,
    T_GATEA = 8, T_GATEB = 9, T_WINDL = 10, T_WINDR = 11, T_UP = 12, T_RAILH = 13, T_RAILV = 14, T_SPRING = 15,
    T_SWITCH = 16, T_EXIT = 17, T_CHECK = 18, T_TURRET = 19, T_DECOR = 20;
  var CHAR_TILE = {
    '.': T_EMPTY, ' ': T_EMPTY, '#': T_SOLID, '=': T_ONEWAY, '^': T_SPIKE, 'v': T_SPIKED, '%': T_CRUMBLE,
    '{': T_CONVL, '}': T_CONVR, 'A': T_GATEA, 'B': T_GATEB, '<': T_WINDL, '>': T_WINDR, 'u': T_UP,
    '-': T_RAILH, ':': T_RAILV, 'o': T_SPRING, '!': T_SWITCH, 'E': T_EXIT, 'C': T_CHECK, 't': T_TURRET, '"': T_DECOR
  };
  // every character a map may hold (the codec's alphabet; order is part of the TW1 format — append only)
  var CHARS = '.#=^v%{}AB<>u-:o!ECt"*SMwhfFX';
  var ENT_CH = { '*': 'gem', 'S': 'start', 'M': 'plat', 'w': 'walker', 'h': 'hopper', 'f': 'flyer', 'F': 'flyerv', 'X': 'boss' };

  // events (for sound and particles)
  var EV = { JUMP: 1, LAND: 2, GEM: 3, STOMP: 4, DIE: 5, SPRING: 6, CHECK: 7, DASH: 8, WALLJUMP: 9, SWITCH: 10,
    CRUMBLE: 11, FINISH: 12, BOSSHIT: 13, BOSSDOWN: 14, SHOOT: 15, RESPAWN: 16, BOSSLAND: 17, LOCKED: 18, WAKE: 19 };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function approach(v, t, d) { return v < t ? (v + d > t ? t : v + d) : (v - d < t ? t : v - d); }
  function ease(s) { return s * s * (3 - 2 * s); }

  // ---------- levels ----------
  // A level source: { name, flags, rows: [string] } or a text map. flags: 'w' wall jump, 'd' dash, 'g' low gravity.
  // Rows may use run-length counts ("12." → twelve dots).
  function expandRle(row) {
    if (!/\d/.test(row)) return row;
    var out = '', n = '';
    for (var i = 0; i < row.length; i++) {
      var c = row.charAt(i);
      if (c >= '0' && c <= '9') { n += c; continue; }
      var k = n ? Math.min(parseInt(n, 10), MAX_W) : 1;
      for (var j = 0; j < k; j++) out += c;
      n = '';
    }
    return out;
  }
  function cleanFlags(f) {
    f = String(f || '');
    return (f.indexOf('w') >= 0 ? 'w' : '') + (f.indexOf('d') >= 0 ? 'd' : '') + (f.indexOf('g') >= 0 ? 'g' : '');
  }
  function normRows(src) {
    var rows = Array.isArray(src) ? src.slice() : String(src == null ? '' : src).replace(/\r/g, '').split(/\n|\|/);
    rows = rows.map(function (r) { return String(r).replace(/\t/g, ' ').replace(/\s+$/, ''); });
    while (rows.length && !rows[0].trim()) rows.shift();          // blank lines around pasted text (rows of dots are kept)
    while (rows.length && !rows[rows.length - 1].trim()) rows.pop();
    rows = rows.map(function (r) { return expandRle(r.replace(/ /g, '.')); });
    var w = 0, i;
    for (i = 0; i < rows.length; i++) w = Math.max(w, rows[i].length);
    for (i = 0; i < rows.length; i++) while (rows[i].length < w) rows[i] += '.';
    return rows;
  }

  // parseLevel(src) → level object L, or { err }.
  function parseLevel(src, meta) {
    var lv = src && typeof src === 'object' && !Array.isArray(src) ? src : { rows: src };
    meta = meta || {};
    var rows = normRows(lv.rows != null ? lv.rows : lv.map);
    var h = rows.length, w = h ? rows[0].length : 0;
    if (!h || !w) return { err: 'The level is empty.' };
    if (w > MAX_W || h > MAX_H) return { err: 'Too big: at most ' + MAX_W + ' × ' + MAX_H + ' tiles.' };
    var flags = cleanFlags(meta.flags != null ? meta.flags : lv.flags);
    var n = w * h;
    var L = {
      w: w, h: h, n: n, rows: rows, name: String(lv.name || meta.name || ''), flags: flags,
      wj: flags.indexOf('w') >= 0, dash: flags.indexOf('d') >= 0, lowg: flags.indexOf('g') >= 0,
      tiles: new Uint8Array(n), start: null, exit: null, gems: [], checks: [], enemies: [], plats: [], boss: -1,
      crumbles: [], gates: [], switches: [], springs: [], fields: 0, dynamic: false
    };
    var x, y, k, c;
    for (y = 0; y < h; y++) {
      for (x = 0; x < w; x++) {
        c = rows[y].charAt(x); k = y * w + x;
        if (Object.prototype.hasOwnProperty.call(CHAR_TILE, c)) {
          var t = CHAR_TILE[c];
          L.tiles[k] = t;
          if (t === T_CRUMBLE) L.crumbles.push(k);
          else if (t === T_GATEA || t === T_GATEB) L.gates.push(k);
          else if (t === T_SWITCH) L.switches.push(k);
          else if (t === T_SPRING) L.springs.push(k);
          else if (t === T_CHECK) L.checks.push(k);
          else if (t === T_EXIT) { if (!L.exit) L.exit = { x: x, y: y, k: k }; }
          else if (t === T_TURRET) L.enemies.push({ k: 'turret', x: x, y: y });
          else if (t === T_WINDL || t === T_WINDR || t === T_UP) L.fields++;
          continue;
        }
        var e = ENT_CH[c];
        if (!e) return { err: 'Unknown character “' + c + '” in row ' + (y + 1) + '.' };
        if (e === 'gem') L.gems.push({ x: x, y: y });
        else if (e === 'start') { if (L.start) return { err: 'Only one start (S), please.' }; L.start = { x: x, y: y }; }
        else if (e === 'plat') { /* collected below */ }
        else if (e === 'boss') { if (L.boss >= 0) return { err: 'Only one boss (X), please.' }; L.boss = L.enemies.length; L.enemies.push({ k: 'boss', x: x, y: y }); }
        else L.enemies.push({ k: e, x: x, y: y });
      }
    }
    if (L.gems.length > 31) return { err: 'At most 31 gems in a level.' };
    // moving platforms: runs of M (1–4 wide); '-' rails beside the run make it slide sideways, ':' rails above or below make it lift.
    for (y = 0; y < h; y++) {
      for (x = 0; x < w; x++) {
        if (rows[y].charAt(x) !== 'M' || (x > 0 && rows[y].charAt(x - 1) === 'M')) continue;
        var len = 1;
        while (x + len < w && rows[y].charAt(x + len) === 'M' && len < 4) len++;
        var P = { x: x, y: y, len: len, axis: 0, a: x, b: x };
        var l = x, r = x + len - 1;
        while (l - 1 >= 0 && rows[y].charAt(l - 1) === '-') l--;
        while (r + 1 < w && rows[y].charAt(r + 1) === '-') r++;
        if (l < x || r > x + len - 1) { P.axis = 1; P.a = l; P.b = r - len + 1; }
        else {
          var t0 = y, t1 = y, cx;
          for (cx = x; cx < x + len; cx++) {
            var u = y, d = y;
            while (u - 1 >= 0 && rows[u - 1].charAt(cx) === ':') u--;
            while (d + 1 < h && rows[d + 1].charAt(cx) === ':') d++;
            if (u < t0) t0 = u;
            if (d > t1) t1 = d;
          }
          if (t0 < y || t1 > y) { P.axis = 2; P.a = t0; P.b = t1; }
        }
        if (P.axis) {
          var dist = P.b - P.a;
          P.T = Math.max(1, Math.round(dist / K.platV * TPS));
          P.cycle = 2 * (P.T + K.platPause);
          var s = P.axis === 1 ? P.x : P.y;
          // a plank leaves as soon as it wakes: toward the far end of its rail
          P.off = s >= P.b ? 2 * K.platPause + P.T : K.platPause + Math.round((s - P.a) / (dist || 1) * P.T);
          L.dynamic = true;
        }
        L.plats.push(P);
      }
    }
    if (L.enemies.length || L.crumbles.length || L.gates.length) L.dynamic = true;
    // creature setup that depends on the map
    L.enemies.forEach(function (en) {
      if (en.k === 'flyer' || en.k === 'flyerv') {
        var dx = en.k === 'flyer' ? 1 : 0, dy = en.k === 'flyer' ? 0 : 1, lo = 0, hi = 0;
        while (lo < 3 && passable(L, en.x - dx * (lo + 1), en.y - dy * (lo + 1))) lo++;
        while (hi < 3 && passable(L, en.x + dx * (hi + 1), en.y + dy * (hi + 1))) hi++;
        en.lo = lo; en.hi = hi;
        en.per = Math.max(60, Math.round((lo + hi) / 2.2 * TPS) * 2);
        en.ph = (en.x * 29 + en.y * 13) % en.per;
      }
    });
    return L;
  }
  function passable(L, x, y) {
    if (x < 0 || y < 0 || x >= L.w || y >= L.h) return false;
    var t = L.tiles[y * L.w + x];
    return t !== T_SOLID && t !== T_CRUMBLE && t !== T_CONVL && t !== T_CONVR && t !== T_GATEA && t !== T_GATEB && t !== T_TURRET && t !== T_SPIKE && t !== T_SPIKED;
  }
  // Level problems the editor reports before anything else.
  function basicCheck(L) {
    if (L.err) return L.err;
    if (!L.start) return 'Put a start (S) somewhere.';
    if (!L.exit) return 'Put an exit lantern (E) somewhere.';
    return '';
  }
  function levelRows(L) { return L.rows.slice(); }

  // ---------- moving platforms (pure functions of the tick) ----------
  function platPos(P, t) {
    if (!P.axis) return P.axis === 0 ? (P.y) : 0;
    var u = (t + P.off) % P.cycle, d = P.b - P.a, pz = K.platPause;
    if (u < pz) return P.a;
    if (u < pz + P.T) return P.a + (u - pz) / P.T * d;
    if (u < 2 * pz + P.T) return P.b;
    return P.b - (u - 2 * pz - P.T) / P.T * d;
  }
  function platRect(P, t, out) {
    if (P.axis === 1) { out.x = platPos(P, t); out.y = P.y; }
    else if (P.axis === 2) { out.x = P.x; out.y = platPos(P, t); }
    else { out.x = P.x; out.y = P.y; }
    out.w = P.len;
    return out;
  }

  // ---------- game state ----------
  var CR_FALL = 48, CR_BACK = 48 + 260;
  function newGame(L, opts) {
    opts = opts || {};
    var G = {
      L: L, t: 0, done: false, deaths: 0, gate: 0, ghost: [], gems: 0, check: -1, cpGate: 0,
      crList: [], crV: [], ev: [], quiet: !!opts.quiet, noFoes: !!opts.noFoes,
      bossDown: L.boss < 0, p: null, en: [], bolts: [], plat: [], gemCount: 0, finishT: 0, springHit: -1
    };
    var i;
    for (i = 0; i < L.plats.length; i++) G.plat.push({ x: 0, y: 0, w: 1, px: 0, py: 0, wake: -1 });
    if (!G.noFoes) L.enemies.forEach(function (e) { G.en.push(makeFoe(L, e)); });
    G.p = makePlayer();
    placeAtStart(G);
    updatePlats(G);
    for (i = 0; i < G.plat.length; i++) { G.plat[i].px = G.plat[i].x; G.plat[i].py = G.plat[i].y; }
    return G;
  }
  function makePlayer() {
    return { x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, face: 1, ground: false, coyote: 0, buf: 0, cut: false, pb: 0,
      wall: 0, lastWall: 0, wallCoy: 0, lock: 0, lockDir: 0, dashT: 0, dashOk: true, surf: 0, plat: -1,
      dead: false, deadT: 0, onSw: false, landV: 0, airT: 0, slide: false, dropT: 0, lockedT: 0, wv: 0 };
  }
  function makeFoe(L, e) {
    var f = { k: e.k, x0: e.x, y0: e.y, x: e.x, y: e.y, px: e.x, py: e.y, w: 0.8, h: 0.7, vx: 0, vy: 0, dir: -1, t: 0, alive: true, hp: 1, inv: 0, st: 0, lo: e.lo || 0, hi: e.hi || 0, per: e.per || 120, ph: e.ph || 0, ground: true };
    if (e.k === 'walker') { f.w = 0.8; f.h = 0.66; f.x = e.x + 0.1; f.y = e.y + 1 - f.h; f.dir = ((e.x + e.y) & 1) ? 1 : -1; }
    else if (e.k === 'hopper') { f.w = 0.78; f.h = 0.74; f.x = e.x + 0.11; f.y = e.y + 1 - f.h; f.base = f.y; f.t = (e.x * 17 + e.y * 5) % 90; f.dir = 1; }
    else if (e.k === 'flyer' || e.k === 'flyerv') { f.w = 0.78; f.h = 0.62; }
    else if (e.k === 'turret') { f.w = 1; f.h = 1; f.x = e.x; f.y = e.y; f.t = (e.x * 37 + e.y * 11) % 170; }
    else if (e.k === 'boss') { f.w = 1.8; f.h = 1.62; f.x = e.x + 0.1; f.y = e.y + 1 - f.h; f.hp = 3; f.st = 0; f.t = 0; f.dir = -1; }
    if (e.k === 'flyer' || e.k === 'flyerv') flyerPos(f, 0);
    f.px = f.x; f.py = f.y;
    return f;
  }
  function placeAtStart(G) {
    var L = G.L, p = G.p, sx, sy;
    if (G.check >= 0) { sx = G.check % L.w; sy = (G.check / L.w) | 0; }
    else if (L.start) { sx = L.start.x; sy = L.start.y; }
    else { sx = 1; sy = 1; }
    p.x = sx + (1 - PW) / 2; p.y = sy + 1 - PH; p.px = p.x; p.py = p.y;
    p.vx = 0; p.vy = 0; p.ground = false; p.coyote = 0; p.buf = 0; p.dashT = 0; p.dashOk = true; p.plat = -1;
    p.lock = 0; p.wall = 0; p.wallCoy = 0; p.surf = 0; p.wv = 0; p.dead = false; p.deadT = 0; p.cut = false; p.airT = 0; p.dropT = 0;
  }
  function cloneGame(G) {
    var C = {
      L: G.L, t: G.t, done: G.done, deaths: G.deaths, gate: G.gate, ghost: G.ghost.slice(), gems: G.gems, check: G.check, cpGate: G.cpGate,
      crList: G.crList.slice(), crV: G.crV.slice(), ev: [], quiet: G.quiet, noFoes: G.noFoes, bossDown: G.bossDown,
      p: null, en: [], bolts: [], plat: [], gemCount: G.gemCount, finishT: G.finishT, springHit: G.springHit
    };
    var k, i;
    var p = {}; for (k in G.p) p[k] = G.p[k];
    C.p = p;
    for (i = 0; i < G.en.length; i++) { var e = {}, s = G.en[i]; for (k in s) e[k] = s[k]; C.en.push(e); }
    for (i = 0; i < G.bolts.length; i++) { var b = G.bolts[i]; if (b.on) C.bolts.push({ on: true, x: b.x, y: b.y, vx: b.vx, t: b.t, px: b.px, py: b.py }); }
    for (i = 0; i < G.plat.length; i++) { var q = G.plat[i]; C.plat.push({ x: q.x, y: q.y, w: q.w, px: q.px, py: q.py, wake: q.wake }); }
    return C;
  }
  function emit(G, e, x, y, a) { if (!G.quiet) G.ev.push({ e: e, x: x, y: y, a: a || 0 }); }

  // ---------- tiles ----------
  function tileAt(L, x, y) { return x < 0 || y < 0 || x >= L.w || y >= L.h ? T_EMPTY : L.tiles[y * L.w + x]; }
  function isGhost(G, k) { return G.ghost.length > 0 && G.ghost.indexOf(k) >= 0; }
  // solid for bodies (walls and floors)
  function solid(G, x, y) {
    var L = G.L;
    if (x < 0 || x >= L.w) return true;
    if (y < 0 || y >= L.h) return false;
    var k = y * L.w + x, t = L.tiles[k];
    if (t === T_SOLID || t === T_CONVL || t === T_CONVR || t === T_TURRET) return true;
    if (t === T_CRUMBLE) return crumbleV(G, k) < CR_FALL;
    if (t === T_GATEA) return G.gate === 0 && !isGhost(G, k);
    if (t === T_GATEB) return G.gate === 1 && !isGhost(G, k);
    return false;
  }
  // something you can stand on from above (solid or one-way)
  function floorAt(G, x, y) {
    if (solid(G, x, y)) return true;
    return tileAt(G.L, x, y) === T_ONEWAY;
  }
  function boxSolid(G, x, y, w, h) {
    var c0 = Math.floor(x + EPS), c1 = Math.floor(x + w - EPS), r0 = Math.floor(y + EPS), r1 = Math.floor(y + h - EPS);
    for (var r = r0; r <= r1; r++) for (var c = c0; c <= c1; c++) if (solid(G, c, r)) return true;
    return false;
  }

  // ---------- platforms ----------
  var tmpR = { x: 0, y: 0, w: 0 };
  function updatePlats(G) {
    var L = G.L;
    for (var i = 0; i < L.plats.length; i++) {
      var P = L.plats[i], q = G.plat[i];
      q.px = q.x; q.py = q.y;
      platRect(P, q.wake < 0 ? 0 : G.t - q.wake, tmpR);
      q.x = tmpR.x; q.y = tmpR.y; q.w = tmpR.w;
    }
  }

  // ---------- the player ----------
  function moveX(G, dx) {
    var p = G.p;
    if (!dx) return 0;
    var nx = p.x + dx, r0 = Math.floor(p.y + EPS), r1 = Math.floor(p.y + PH - EPS), r, c, blocked = false, low = true;
    if (dx > 0) {
      c = Math.floor(nx + PW - EPS);
      if (c !== Math.floor(p.x + PW - EPS)) {
        for (r = r0; r <= r1; r++) if (solid(G, c, r)) { blocked = true; if (r !== r1) low = false; }
        if (blocked) {
          if (low && ledgeAssist(G, nx, r1)) return 0;
          p.x = c - PW; return 1;
        }
      }
    } else {
      c = Math.floor(nx + EPS);
      if (c !== Math.floor(p.x + EPS)) {
        for (r = r0; r <= r1; r++) if (solid(G, c, r)) { blocked = true; if (r !== r1) low = false; }
        if (blocked) {
          if (low && ledgeAssist(G, nx, r1)) return 0;
          p.x = c + 1; return -1;
        }
      }
    }
    p.x = nx;
    return 0;
  }
  // Feet clipping the top corner of a block while airborne: hop up onto it.
  function ledgeAssist(G, nx, r) {
    var p = G.p;
    if (p.ground || p.vy < -3 || p.dashT > 0) return false;
    var bot = p.y + PH;
    if (bot - r > K.ledge) return false;
    var ny = r - PH;
    if (boxSolid(G, nx, ny, PW, PH)) return false;
    p.x = nx; p.y = ny;
    if (p.vy > 0) p.vy = 0;
    return true;
  }
  function moveY(G, dy, drop) {
    var p = G.p, L = G.L, c0, c1, c, r, i;
    if (!dy) return 0;
    var ny = p.y + dy;
    c0 = Math.floor(p.x + EPS); c1 = Math.floor(p.x + PW - EPS);
    if (dy > 0) {
      var ob = p.y + PH, nb = ny + PH;
      r = Math.ceil(ob - EPS);
      var land = -1;
      if (nb > r) {
        for (c = c0; c <= c1; c++) {
          if (solid(G, c, r) || (!drop && tileAt(L, c, r) === T_ONEWAY && ob <= r + EPS)) { land = r; break; }
        }
      }
      // moving platforms (one-way from above)
      var best = land >= 0 ? land : 1e9, bi = -1;
      for (i = 0; i < G.plat.length; i++) {
        var q = G.plat[i];
        if (drop) break;
        if (p.x + PW <= q.x + EPS || p.x >= q.x + q.w - EPS) continue;
        var top = q.y;
        if (ob <= Math.max(top, q.py) + 0.05 && nb >= top && top < best) { best = top; bi = i; }
      }
      if (bi >= 0) { p.y = best - PH; p.plat = bi; if (G.plat[bi].wake < 0 && L.plats[bi].axis) { G.plat[bi].wake = G.t; emit(G, EV.WAKE, p.x + PW / 2, best, bi); } return 1; }
      if (land >= 0) { p.y = land - PH; return 1; }
      p.y = ny;
      return 0;
    }
    // moving up
    var ot = p.y;
    r = Math.floor(ot + EPS) - 1;
    if (ny < r + 1) {
      var hitL = false, hitR = false, hitM = false;
      for (c = c0; c <= c1; c++) {
        if (solid(G, c, r)) { if (c === c0) hitL = true; if (c === c1) hitR = true; if (c !== c0 && c !== c1) hitM = true; }
      }
      if (hitL || hitR || hitM) {
        // corner correction: slide around a corner that only clips the head's edge
        if (!hitM && c0 !== c1 && !(hitL && hitR)) {
          var shift = hitL ? (c0 + 1) - p.x + 1e-4 : -((p.x + PW) - c1 + 1e-4);
          if (Math.abs(shift) <= K.corner && !boxSolid(G, p.x + shift, ny, PW, PH)) { p.x += shift; p.y = ny; return 0; }
        }
        p.y = r + 1;
        return -1;
      }
    }
    p.y = ny;
    return 0;
  }
  function wallSide(G) {
    var p = G.p, r0 = Math.floor(p.y + 0.15), r1 = Math.floor(p.y + PH - 0.15), r, d = 0;
    var cr = Math.floor(p.x + PW + 0.06), cl = Math.floor(p.x - 0.06);
    for (r = r0; r <= r1; r++) {
      if (cr !== Math.floor(p.x + PW - EPS) && solid(G, cr, r)) d = 1;
      if (cl !== Math.floor(p.x + EPS) && solid(G, cl, r)) d = d === 1 ? d : -1;
    }
    return d;
  }
  function fieldAt(G, x, y) {
    var t = tileAt(G.L, Math.floor(x), Math.floor(y));
    return t === T_WINDL || t === T_WINDR || t === T_UP ? t : 0;
  }
  function support(G) {
    // what's under the feet: returns tile code of the main support (for conveyors / crumble)
    var p = G.p, r = Math.round(p.y + PH), c0 = Math.floor(p.x + EPS), c1 = Math.floor(p.x + PW - EPS), c, t, best = 0;
    if (Math.abs(p.y + PH - r) > 1e-3) return 0;
    for (c = c0; c <= c1; c++) {
      if (!floorAt(G, c, r)) continue;
      t = tileAt(G.L, c, r);
      if (t === T_CRUMBLE) startCrumble(G, r * G.L.w + c);
      if (t === T_CONVL || t === T_CONVR) best = t;
      else if (!best) best = t || T_SOLID;
    }
    return best;
  }
  function onOneway(G) {
    var p = G.p, r = Math.round(p.y + PH), c0 = Math.floor(p.x + EPS), c1 = Math.floor(p.x + PW - EPS), c, any = false;
    if (Math.abs(p.y + PH - r) > 1e-3) return p.plat >= 0;
    for (c = c0; c <= c1; c++) { if (solid(G, c, r)) return false; if (tileAt(G.L, c, r) === T_ONEWAY) any = true; }
    return any || p.plat >= 0;
  }
  function startCrumble(G, k) {
    if (G.crList.indexOf(k) < 0) { G.crList.push(k); G.crV.push(1); emit(G, EV.CRUMBLE, k % G.L.w + 0.5, ((k / G.L.w) | 0) + 0.5); }
  }

  function playerStep(G, bits) {
    var p = G.p, L = G.L, i;
    var dir = ((bits & IN_R) ? 1 : 0) - ((bits & IN_L) ? 1 : 0);
    var jump = !!(bits & IN_J), jPress = jump && !(p.pb & IN_J), xPress = !!(bits & IN_X) && !(p.pb & IN_X);
    var down = !!(bits & IN_D), up = !!(bits & IN_U);
    var wasGround = p.ground;
    p.px = p.x; p.py = p.y;
    if (jPress && down && p.ground && onOneway(G)) { p.dropT = 10; p.ground = false; p.coyote = 0; p.plat = -1; jPress = false; }
    if (jPress) p.buf = K.buffer; else if (p.buf > 0) p.buf--;
    if (dir) p.face = dir;
    var lowg = L.lowg ? K.lowG : 1;

    // carried by a moving platform
    if (p.plat >= 0) {
      var q = G.plat[p.plat];
      var pdx = q.x - q.px;
      if (pdx) moveX(G, pdx);
      if (p.x + PW > q.x && p.x < q.x + q.w) {
        var ny = q.y - PH;
        if (ny < p.y && boxSolid(G, p.x, ny, PW, PH)) p.plat = -1;
        else p.y = ny;
      } else p.plat = -1;
    }

    // dash
    if (xPress && L.dash && p.dashOk && p.dashT === 0) {
      var dx = dir, dy = (down ? 1 : 0) - (up ? 1 : 0);
      if (!dx && !dy) dx = p.face;
      var nrm = dx && dy ? 0.70710678 : 1;
      p.vx = dx * K.dashV * nrm; p.vy = dy * K.dashV * nrm;
      p.dashT = K.dashT; p.dashOk = false; p.plat = -1; p.lock = 0; p.buf = 0;
      if (dx) p.face = dx;
      emit(G, EV.DASH, p.x + PW / 2, p.y + PH / 2, dx);
    }

    var cell = fieldAt(G, p.x + PW / 2, p.y + PH / 2);
    // wind: a drift that eases in and out on top of Tibb's own speed
    p.wv = approach(p.wv, cell === T_WINDR ? K.windV : cell === T_WINDL ? -K.windV : 0, K.windRamp * DT);
    p.wall = (L.wj && !p.ground) ? wallSide(G) : 0;
    if (p.wall) { p.lastWall = p.wall; p.wallCoy = K.wallCoyote; } else if (p.wallCoy > 0) p.wallCoy--;

    if (p.dashT > 0) {
      p.dashT--;
      if (p.dashT === 0) {
        if (p.vy < 0) p.vy *= K.dashEndMul;
        p.vx = clamp(p.vx, -K.run * 1.15, K.run * 1.15);
      }
    } else {
      // run
      var d2 = dir, ctl = true;
      if (p.lock > 0) { p.lock--; if (dir === p.lockDir) ctl = false; }
      if (ctl) {
        var tgt = d2 * K.run, a;
        if (p.ground) a = !d2 ? K.dec : (p.vx * d2 < 0 ? K.turn : K.acc);
        else a = !d2 ? K.airDec : (p.vx * d2 < 0 ? K.airTurn : K.airAcc);
        if (d2 && p.vx * d2 > K.run) a = p.ground ? K.dec * 0.5 : K.airDec;   // overspeed bleeds off gently
        p.vx = approach(p.vx, tgt, a * DT);
      }
      // gravity
      var mul;
      if (p.vy < 0) mul = (p.cut && !jump) ? K.cutMul : (jump && p.vy > -K.apexV ? K.apexMul : 1);
      else mul = (jump && p.vy < K.apexV) ? K.apexMul : K.fallMul;
      p.vy += K.g * lowg * mul * DT;
      if (cell === T_UP && p.vy > -K.upMax) { p.vy -= K.updraft * DT; if (p.vy < -K.upMax) p.vy = -K.upMax; p.cut = false; }
      // wall slide
      p.slide = false;
      if (p.wall && dir === p.wall && p.vy > K.slideMax) { p.vy = K.slideMax + (p.vy - K.slideMax) * 0.8; p.slide = true; }
      else if (p.wall && dir === p.wall && p.vy > 0) p.slide = true;
      if (p.vy > K.maxFall) p.vy = K.maxFall;
      // jumps (buffered press + coyote time; wall jump)
      if (p.buf > 0) {
        if (p.ground || p.coyote > 0) {
          p.vy = -K.jumpV; p.cut = true; p.buf = 0; p.coyote = 0; p.ground = false;
          if (p.surf) { p.vx = clamp(p.vx + p.surf, -K.run * 1.4, K.run * 1.4); }
          p.plat = -1;
          emit(G, EV.JUMP, p.x + PW / 2, p.y + PH, 0);
        } else if (L.wj && (p.wall || p.wallCoy > 0) && p.lastWall) {
          var away = -p.lastWall;
          p.vx = away * K.wjVx; p.vy = -K.wjVy; p.cut = true; p.buf = 0; p.lock = K.wjLock; p.lockDir = p.lastWall;
          p.face = away; p.wallCoy = 0; p.plat = -1;
          emit(G, EV.WALLJUMP, p.lastWall > 0 ? p.x + PW : p.x, p.y + PH / 2, away);
        }
      }
    }

    // move
    var hx = moveX(G, (p.vx + (p.ground ? p.surf + p.wv * 0.6 : p.wv)) * DT);
    if (hx) {
      if (p.dashT > 0) { p.vx = 0; }
      else if (p.vx * hx > 0) p.vx = 0;
    }
    var onPlat = p.plat;
    p.plat = -1;
    var vy0 = p.vy;
    if (p.dropT > 0) p.dropT--;
    var hy = moveY(G, p.vy * DT, p.dropT > 0);
    if (hy > 0) {
      if (!wasGround && vy0 > 4) { p.landV = vy0; emit(G, EV.LAND, p.x + PW / 2, p.y + PH, vy0); }
      p.vy = 0; p.ground = true; p.cut = false; p.airT = 0;
      if (p.dashT === 0) p.dashOk = true;
    } else {
      if (hy < 0 && p.vy < 0) p.vy = 0;
      if (p.vy === 0 && p.dashT > 0 && onPlat < 0) {
        // a dash along the ground keeps its footing
        var r = Math.round(p.y + PH);
        p.ground = Math.abs(p.y + PH - r) < 1e-3 && (floorAt(G, Math.floor(p.x + EPS), r) || floorAt(G, Math.floor(p.x + PW - EPS), r));
      } else p.ground = false;
      if (!p.ground) p.airT++;
    }
    if (p.ground) {
      p.coyote = K.coyote;
      var sup = p.plat >= 0 ? 0 : support(G);
      p.surf = sup === T_CONVL ? -K.conv : sup === T_CONVR ? K.conv : 0;
    } else {
      if (p.coyote > 0) p.coyote--;
      p.surf = 0;
    }
    p.pb = bits;
    // fell out of the world
    if (p.y > L.h + 1.5) kill(G);
  }

  function kill(G) {
    var p = G.p;
    if (p.dead || G.done) return;
    p.dead = true; p.deadT = 0; G.deaths++;
    emit(G, EV.DIE, p.x + PW / 2, p.y + PH / 2);
  }
  function respawn(G) {
    var L = G.L, i;
    placeAtStart(G);
    G.gate = G.cpGate; G.ghost.length = 0;
    for (i = 0; i < G.plat.length; i++) G.plat[i].wake = -1;
    updatePlats(G);
    for (i = 0; i < G.plat.length; i++) { G.plat[i].px = G.plat[i].x; G.plat[i].py = G.plat[i].y; }
    G.crList.length = 0; G.crV.length = 0;
    for (i = 0; i < G.bolts.length; i++) G.bolts[i].on = false;
    for (i = 0; i < G.en.length; i++) {
      var f = G.en[i];
      if (f.k === 'boss' && f.alive) { var nf = makeFoe(L, L.enemies[i]); for (var k in nf) f[k] = nf[k]; }
    }
    emit(G, EV.RESPAWN, G.p.x + PW / 2, G.p.y + PH / 2);
  }

  // ---------- creatures ----------
  function flyerPos(f, t) {
    var per = f.per, u = (t + f.ph) % per, s = u < per / 2 ? u / (per / 2) : 2 - u / (per / 2);
    var span = f.lo + f.hi, off = -f.lo + ease(s) * span;
    var bu = (t + f.ph * 3) % 96, bs = bu < 48 ? bu / 48 : 2 - bu / 48, bob = (ease(bs) - 0.5) * 0.36;
    if (f.k === 'flyer') { f.x = f.x0 + 0.11 + off; f.y = f.y0 + 0.2 + bob; f.dir = s < 1 && u < per / 2 ? 1 : -1; }
    else { f.x = f.x0 + 0.11 + bob * 0.5; f.y = f.y0 + 0.2 + off; f.dir = 1; }
  }
  function groundAhead(G, f, dir) {
    var lead = dir > 0 ? f.x + f.w + 0.02 : f.x - 0.02, c = Math.floor(lead), r = Math.floor(f.y + f.h - 0.5);
    if (solid(G, c, r)) return false;
    return floorAt(G, c, r + 1);
  }
  function fireBolt(G, x, y, vx) {
    var b = null, i;
    for (i = 0; i < G.bolts.length; i++) if (!G.bolts[i].on) { b = G.bolts[i]; break; }
    if (!b) { if (G.bolts.length >= 24) return null; b = { on: false }; G.bolts.push(b); }
    b.on = true; b.x = x; b.y = y; b.px = x; b.py = y; b.vx = vx; b.t = 0;
    return b;
  }
  function foesStep(G) {
    var L = G.L, p = G.p, i, lowg = L.lowg ? K.lowG : 1;
    for (i = 0; i < G.en.length; i++) {
      var f = G.en[i];
      f.px = f.x; f.py = f.y;
      if (!f.alive) continue;
      if (f.inv > 0) f.inv--;
      switch (f.k) {
        case 'walker':
          if (!groundAhead(G, f, f.dir)) f.dir = -f.dir;
          f.x += f.dir * 1.6 * DT;
          break;
        case 'hopper':
          if (f.ground) {
            f.t++;
            if (f.t >= 96) {
              f.t = 0; f.ground = false; f.vy = -11.5 * (L.lowg ? 0.8 : 1);
              f.dir = -f.dir;
              f.vx = groundAhead(G, f, f.dir) && groundAhead2(G, f, f.dir) ? f.dir * 1.5 : 0;
            }
          } else {
            f.vy += 42 * lowg * DT;
            f.y += f.vy * DT;
            var nx = f.x + f.vx * DT;
            if (!boxSolid(G, nx, f.y, f.w, f.h)) f.x = nx; else f.vx = 0;
            if (f.vy > 0 && f.y >= f.base) { f.y = f.base; f.vy = 0; f.ground = true; f.vx = 0; }
          }
          break;
        case 'flyer': case 'flyerv':
          flyerPos(f, G.t);
          break;
        case 'turret':
          f.t = (f.t + 1) % 170;
          if (f.t === 0 && !p.dead) {
            var dxp = (p.x + PW / 2) - (f.x + 0.5), dyp = (p.y + PH / 2) - (f.y + 0.5);
            if (Math.abs(dxp) < 15 && Math.abs(dyp) < 7) {
              var sd = dxp < 0 ? -1 : 1;
              if (!solid(G, f.x0 + sd, f.y0)) { fireBolt(G, f.x + 0.5 + sd * 0.55 - 0.15, f.y + 0.35, sd * 5.5); f.dir = sd; emit(G, EV.SHOOT, f.x + 0.5, f.y + 0.5, sd); }
            }
          }
          break;
        case 'boss':
          bossStep(G, f, lowg);
          break;
      }
    }
    for (i = 0; i < G.bolts.length; i++) {
      var b = G.bolts[i];
      if (!b.on) continue;
      b.px = b.x; b.py = b.y;
      b.x += b.vx * DT; b.t++;
      if (b.t > 720 || solid(G, Math.floor(b.x + 0.15), Math.floor(b.y + 0.15)) || b.x < -1 || b.x > L.w + 1) b.on = false;
    }
  }
  function groundAhead2(G, f, dir) {
    var c = Math.floor(f.x + f.w / 2 + dir * 1.0), r = Math.floor(f.base + f.h - 0.5);
    return !solid(G, c, r) && floorAt(G, c, r + 1);
  }
  // The world's warden: rests, then hops at you; after each stomp it rests less and,
  // when hurt, sends a pair of sparks skittering along the floor as it lands.
  function bossStep(G, f, lowg) {
    var p = G.p;
    if (f.st === 0) {                               // resting
      f.t++;
      var rest = f.hp === 3 ? 84 : f.hp === 2 ? 64 : 48;
      if (f.t >= rest && !p.dead) {
        f.t = 0; f.st = 1;
        var sd = (p.x + PW / 2) < (f.x + f.w / 2) ? -1 : 1;
        f.dir = sd;
        f.vx = sd * (f.hp === 3 ? 3.6 : 4.6); f.vy = -14.5 * (G.L.lowg ? 0.8 : 1); f.ground = false;
      }
    } else {                                        // in the air
      f.vy += 44 * lowg * DT;
      if (f.vy > 18) f.vy = 18;
      var nx = f.x + f.vx * DT;
      if (boxSolid(G, nx, f.y, f.w, f.h)) { f.vx = -f.vx * 0.5; nx = f.x; }
      f.x = nx;
      var ny = f.y + f.vy * DT;
      if (f.vy > 0 && boxSolid(G, f.x, ny, f.w, f.h)) {
        f.y = Math.ceil(f.y + f.h - EPS) - f.h;
        if (boxSolid(G, f.x, f.y, f.w, f.h)) f.y = Math.floor(ny + f.h) - f.h;
        f.vy = 0; f.vx = 0; f.st = 0; f.t = 0; f.ground = true;
        emit(G, EV.BOSSLAND, f.x + f.w / 2, f.y + f.h, f.hp);
        if (f.hp < 3) {
          fireBolt(G, f.x - 0.35, f.y + f.h - 0.36, -4.6);
          fireBolt(G, f.x + f.w + 0.05, f.y + f.h - 0.36, 4.6);
        }
      } else if (f.vy < 0 && boxSolid(G, f.x, ny, f.w, f.h)) { f.vy = 0; }
      else f.y = ny;
    }
  }

  // ---------- touching things ----------
  function overlap(ax, ay, aw, ah, bx, by, bw, bh) { return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by; }
  function interact(G) {
    var p = G.p, L = G.L, w = L.w, i, x, y, k, t;
    if (p.dead) return;
    var hx = p.x + 0.08, hy = p.y + 0.1, hw = PW - 0.16, hh = PH - 0.16;     // forgiving hurt box
    var c0 = Math.floor(p.x), c1 = Math.floor(p.x + PW - EPS), r0 = Math.floor(p.y), r1 = Math.floor(p.y + PH - EPS);
    var onSw = false;
    for (y = r0; y <= r1; y++) {
      if (y < 0 || y >= L.h) continue;
      for (x = c0; x <= c1; x++) {
        if (x < 0 || x >= w) continue;
        k = y * w + x; t = L.tiles[k];
        if (!t || t === T_SOLID) continue;
        if (t === T_SPIKE) { if (overlap(hx, hy, hw, hh, x + 0.12, y + 0.5, 0.76, 0.5)) { kill(G); return; } }
        else if (t === T_SPIKED) { if (overlap(hx, hy, hw, hh, x + 0.12, y, 0.76, 0.5)) { kill(G); return; } }
        else if (t === T_SPRING) {
          if (p.vy >= -1 && overlap(p.x, p.y, PW, PH, x + 0.08, y + 0.45, 0.84, 0.55)) {
            p.vy = -K.springV * (L.lowg ? 0.85 : 1); p.y = Math.min(p.y, y + 0.45 - PH); p.ground = false; p.coyote = 0; p.cut = false;
            p.dashOk = true; p.dashT = 0; p.plat = -1; p.buf = 0;
            G.springHit = k;
            emit(G, EV.SPRING, x + 0.5, y + 0.6, k);
          }
        } else if (t === T_SWITCH) {
          onSw = true;
          if (!p.onSw) toggleGates(G, x, y);
        } else if (t === T_CHECK) {
          if (G.check !== k) { G.check = k; G.cpGate = G.gate; emit(G, EV.CHECK, x + 0.5, y + 0.5, k); }
        } else if (t === T_EXIT) {
          if (G.bossDown) { G.done = true; G.finishT = G.t; emit(G, EV.FINISH, x + 0.5, y + 0.5); return; }
          if (!p.lockedT) emit(G, EV.LOCKED, x + 0.5, y + 0.5);
          p.lockedT = 30;
        }
      }
    }
    if (p.lockedT > 0) p.lockedT--;
    p.onSw = onSw;
    // ghost gate tiles turn solid again once Tibb is out of them
    if (G.ghost.length) {
      for (i = G.ghost.length - 1; i >= 0; i--) {
        k = G.ghost[i];
        if (!overlap(p.x, p.y, PW, PH, k % w, (k / w) | 0, 1, 1)) G.ghost.splice(i, 1);
      }
    }
    // gems
    for (i = 0; i < L.gems.length; i++) {
      if (G.gems & (1 << i)) continue;
      var gm = L.gems[i];
      if (overlap(p.x, p.y, PW, PH, gm.x + 0.15, gm.y + 0.15, 0.7, 0.7)) { G.gems |= 1 << i; G.gemCount++; emit(G, EV.GEM, gm.x + 0.5, gm.y + 0.5, i); }
    }
    // creatures
    for (i = 0; i < G.en.length; i++) {
      var f = G.en[i];
      if (!f.alive || f.k === 'turret') continue;
      if (!overlap(hx, hy, hw, hh, f.x + 0.06, f.y + 0.06, f.w - 0.12, f.h - 0.1)) continue;
      if (p.vy > 0 && p.py + PH <= f.py + 0.4) {
        if (f.k === 'boss') {
          if (f.inv > 0) { bounce(G, f); continue; }
          f.hp--; f.inv = 84;
          bounce(G, f);
          if (f.hp <= 0) { f.alive = false; G.bossDown = true; emit(G, EV.BOSSDOWN, f.x + f.w / 2, f.y + f.h / 2); }
          else emit(G, EV.BOSSHIT, f.x + f.w / 2, f.y, f.hp);
        } else {
          f.alive = false;
          bounce(G, f);
          emit(G, EV.STOMP, f.x + f.w / 2, f.y + f.h / 2, i);
        }
      } else if (!(f.k === 'boss' && f.inv > 0)) { kill(G); return; }
    }
    for (i = 0; i < G.bolts.length; i++) {
      var b = G.bolts[i];
      if (b.on && overlap(hx, hy, hw, hh, b.x, b.y, 0.3, 0.3)) { b.on = false; kill(G); return; }
    }
  }
  function bounce(G, f) {
    var p = G.p, jump = !!(p.pb & IN_J);
    p.vy = -(jump ? K.stompHiV : K.stompV) * (G.L.lowg ? 0.85 : 1);
    p.y = Math.min(p.y, f.y - PH);
    p.cut = true; p.dashOk = true; p.ground = false; p.coyote = 0;
  }
  function toggleGates(G, x, y) {
    var L = G.L, p = G.p;
    G.gate = 1 - G.gate;
    for (var i = 0; i < L.gates.length; i++) {
      var k = L.gates[i], gx = k % L.w, gy = (k / L.w) | 0;
      if (overlap(p.x, p.y, PW, PH, gx, gy, 1, 1) && G.ghost.indexOf(k) < 0) G.ghost.push(k);
    }
    emit(G, EV.SWITCH, x + 0.5, y + 0.5, G.gate);
  }
  // crumble timers live in two short parallel lists (only the blocks that are breaking)
  function crumbleV(G, k) {
    var l = G.crList;
    if (!l.length) return 0;
    for (var i = 0; i < l.length; i++) if (l[i] === k) return G.crV[i];
    return 0;
  }
  function crumbleStep(G) {
    var p = G.p, L = G.L;
    for (var i = G.crList.length - 1; i >= 0; i--) {
      var k = G.crList[i], v = G.crV[i] + 1;
      if (v >= CR_BACK) {
        var x = k % L.w, y = (k / L.w) | 0;
        if (overlap(p.x, p.y, PW, PH, x, y, 1, 1) || boxFoe(G, x, y)) { G.crV[i] = CR_BACK - 1; continue; }
        G.crList.splice(i, 1); G.crV.splice(i, 1);
        continue;
      }
      G.crV[i] = v;
    }
  }
  function boxFoe(G, x, y) {
    for (var i = 0; i < G.en.length; i++) { var f = G.en[i]; if (f.alive && overlap(f.x, f.y, f.w, f.h, x, y, 1, 1)) return true; }
    return false;
  }

  // One fixed tick. bits: IN_L | IN_R | IN_U | IN_D | IN_J | IN_X.
  function step(G, bits) {
    if (!G.quiet) G.ev.length = 0;
    if (G.done) return G;
    G.t++;
    updatePlats(G);
    crumbleStep(G);
    foesStep(G);
    var p = G.p;
    if (p.dead) {
      p.px = p.x; p.py = p.y;
      p.deadT++;
      if (p.deadT >= K.respawn) respawn(G);
      p.pb = bits;
      return G;
    }
    playerStep(G, bits | 0);
    interact(G);
    return G;
  }

  // ---------- replays: one input state per tick, run-length encoded ----------
  var RB = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+,;<=>?@[]^_{|}~';
  function encodeRoute(bits) {
    var s = '', i = 0;
    while (i < bits.length) {
      var b = bits[i] & 63, n = 1;
      while (i + n < bits.length && (bits[i + n] & 63) === b) n++;
      s += RB.charAt(b) + (n > 1 ? n : '');
      i += n;
    }
    return s;
  }
  function decodeRoute(s) {
    var out = [], re = /([^0-9])(\d*)/g, m;
    s = String(s || '');
    while ((m = re.exec(s))) {
      var b = RB.indexOf(m[1]);
      if (b < 0) return null;
      var n = m[2] ? parseInt(m[2], 10) : 1;
      for (var j = 0; j < n; j++) out.push(b);
    }
    return out;
  }
  // Play a route from the start; returns { done, ticks, gems, deaths, G }.
  function runRoute(L, route, opts) {
    var bits = typeof route === 'string' ? decodeRoute(route) : route;
    var G = newGame(L, { quiet: true }), i;
    for (i = 0; i < bits.length && !G.done; i++) step(G, bits[i]);
    var extra = (opts && opts.extra) || 0;
    for (i = 0; i < extra && !G.done; i++) step(G, 0);
    return { done: G.done, ticks: G.done ? G.finishT : G.t, gems: G.gemCount, deaths: G.deaths, G: G };
  }
  function stateHash(G) {
    var p = G.p, s = [G.t, p.x, p.y, p.vx, p.vy, p.ground ? 1 : 0, p.dashOk ? 1 : 0, G.gems, G.gate, G.deaths, G.done ? 1 : 0];
    for (var i = 0; i < G.en.length; i++) { var f = G.en[i]; s.push(f.alive ? 1 : 0, f.x, f.y, f.hp); }
    var h = 2166136261, str = s.join(',');
    for (var j = 0; j < str.length; j++) { h ^= str.charCodeAt(j); h = Math.imul(h, 16777619) >>> 0; }
    return h.toString(16);
  }

  // ---------- reachability over jump arcs ----------
  // Every place Tibb can stand is a node. From each reached node we simulate a fan of
  // moves with the real physics — walks, falls, jumps of several heights with and
  // without a run-up, wall-jump chains and dashes when the level allows them — and
  // follow where each one lands. Moving platforms count as standable anywhere along
  // their rails, creatures are left out (they can be stomped or dodged), and a
  // switch flips the gates for the rest of that path (the gate state is part of a
  // node). Returns { ok, exit, gems: bitmask of gems some move touched, nodes, cells }.
  function railLevel(L) {
    var rows = L.rows.map(function (r) { return r.replace(/[-:M]/g, '=').replace(/[whfFX]/g, '.'); });
    var V = parseLevel({ rows: rows, flags: L.flags });
    return V;
  }
  function standCell(G) {
    var p = G.p;
    return { c: Math.floor(p.x + PW / 2), r: Math.floor(p.y + PH - 0.5) };
  }
  function reachPolicies(V) {
    var pol = [], holds = [0, 2, 6, 11, 18, 30, 400];
    holds.forEach(function (h) {
      if (h) pol.push({ d: 0, hold: h });
      [-1, 1].forEach(function (d) {
        pol.push({ d: d, hold: h });
        if (h) pol.push({ d: d, hold: h, run: 1 });
        if (h === 0 || h === 11 || h === 30 || h === 400) {
          [6, 12, 20, 32].forEach(function (st) { pol.push({ d: d, hold: h, stop: st }); });
          [16, 28].forEach(function (rv) { pol.push({ d: d, hold: h, rev: rv }); });
        }
      });
    });
    if (V.wj) [-1, 1].forEach(function (d) {
      pol.push({ d: d, hold: 400, wj: 1 }); pol.push({ d: d, hold: 400, wj: 2 }); pol.push({ d: d, hold: 400, wj: 1, run: 1 });
      pol.push({ d: d, hold: 0, wj: 2 }); pol.push({ d: d, hold: 0, wj: 1 });
    });
    if (V.dash) [-1, 1].forEach(function (d) {
      [1, 12, 26, 40].forEach(function (a) { pol.push({ d: d, hold: a === 1 ? 0 : 400, dash: a }); pol.push({ d: d, hold: a === 1 ? 0 : 400, dash: a, run: 1 }); });
      pol.push({ d: d, hold: 400, dash: 26, stop: 40 });
      if (V.wj) pol.push({ d: d, hold: 400, wj: 1, dash: 30 });
    });
    return pol;
  }
  // after a spring: steer only
  var SPRING_POL = (function () {
    var pol = [{ d: 0 }];
    [-1, 1].forEach(function (d) {
      pol.push({ d: d });
      [6, 12, 20, 32, 48].forEach(function (st) { pol.push({ d: d, stop: st }); });
      [20, 36].forEach(function (rv) { pol.push({ d: d, rev: rv }); });
      [10, 24].forEach(function (st) { pol.push({ d: d, start: st }); });
    });
    return pol;
  })();
  function reach(L, opts) {
    opts = opts || {};
    var V = railLevel(L);
    if (V.err) return { ok: false, err: V.err };
    var bc = basicCheck(V);
    if (bc) return { ok: false, err: bc };
    var w = V.w, G = newGame(V, { quiet: true, noFoes: true });
    G.bossDown = true;
    var seen = {}, queue = [], cells = new Uint8Array(V.n), gems = 0, exit = false, sims = 0, maxT = V.lowg ? 420 : 300;
    var maxSims = opts.maxSims || 600000, full = !!opts.full, edges = full ? [] : null, exits = full ? [] : null;
    var pol = reachPolicies(V);
    function push(c, r, gate) {
      if (c < 0 || r < 0 || c >= w || r >= V.h) return -1;
      var key = (r * w + c) * 2 + gate;
      if (!seen[key]) { seen[key] = 1; cells[r * w + c] = 1; queue.push(key); }
      return key;
    }
    push(V.start.x, V.start.y, 0);
    var qh = 0;
    while (qh < queue.length && (full || !exit)) {
      var key = queue[qh++], gate = key & 1, k = key >> 1, c0 = k % w, r0 = (k / w) | 0;
      var onSpring = V.tiles[k] === T_SPRING, list = onSpring ? SPRING_POL : pol;
      for (var pi = 0; pi < list.length && (full || !exit); pi++) {
        var P = list[pi];
        if (P.run && (!floorAt(G, c0 - P.d, r0 + 1) || solid(G, c0 - P.d, r0))) continue;     // a run-up needs floor behind us
        if (++sims > maxSims) return { ok: false, err: 'The level is too big to check.', cells: cells, gems: gems, nodes: qh };
        // reset the sim to this node
        G.t = 0; G.done = false; G.gate = gate; G.ghost.length = 0; G.crList.length = 0; G.crV.length = 0; G.gems = 0; G.check = -1; G.springHit = -1;
        var p = G.p;
        placeAtStart(G);
        p.x = c0 + (1 - PW) / 2; p.px = p.x; p.pb = 0; p.face = P.d || 1;
        if (onSpring) { p.y = r0 + 0.45 - PH; p.vy = -K.springV * (V.lowg ? 0.85 : 1); p.ground = false; p.coyote = 0; p.onSw = false; }
        else { p.y = r0 + 1 - PH; p.ground = true; p.coyote = K.coyote; p.onSw = tileAt(V, c0, r0) === T_SWITCH; }
        p.py = p.y;
        if (P.run) p.vx = P.d * K.run;
        var air = onSpring, wjs = 0, rel = false, d = P.d, lastWallT = -99;
        for (var t = 0; t < maxT; t++) {
          var b = 0, dd = d;
          if (P.stop && t >= P.stop) dd = 0;
          if (P.rev && t >= P.rev) dd = -d;
          if (P.start && t < P.start) dd = 0;
          if (dd > 0) b |= IN_R; else if (dd < 0) b |= IN_L;
          if (t < (P.hold || 0)) b |= IN_J;
          if (P.wj && air && p.wall && wjs < 8 && t - lastWallT > 4) {
            if (!rel) { b &= ~IN_J; rel = true; }
            else { b |= IN_J; rel = false; wjs++; lastWallT = t; d = P.wj === 1 ? -p.wall : p.wall; }
          } else if (P.wj && air && wjs > 0 && t - lastWallT < 200) b |= IN_J;
          if (P.wj === 2 && wjs > 0 && p.lock === 0 && t - lastWallT > 1) { b &= ~(IN_L | IN_R); b |= p.lastWall > 0 ? IN_R : IN_L; }
          if (P.dash && t === P.dash) b |= IN_X;
          step(G, b);
          if (G.gems) gems |= G.gems;
          if (G.done) { exit = true; if (exits) exits.push(key, t + 1); break; }
          if (p.dead) break;
          if (G.springHit >= 0 && (G.springHit !== k || t > 3)) {
            var sk = push(G.springHit % w, (G.springHit / w) | 0, G.gate);
            if (edges && sk >= 0) edges.push(key, sk, t + 1);
            break;
          }
          if (!p.ground) air = true;
          if (p.ground) {
            var sc = Math.floor(p.x + PW / 2), sr = Math.floor(p.y + PH - 0.5);
            if (air || (!P.hold && !P.dash && (sc !== c0 || sr !== r0))) {
              if (air && t < 2 && sc === c0 && sr === r0) continue;
              var nk = push(sc, sr, G.gate);
              if (edges && nk >= 0 && nk !== key) edges.push(key, nk, t + 1);
              break;
            }
          }
        }
      }
    }
    return { ok: exit, exit: exit, gems: gems, nodes: qh, cells: cells, sims: sims, edges: edges, exits: exits, w: w };
  }
  // Ticks-to-exit for every open cell, from the jump-arc graph: graph distance at each
  // standable spot, spread to the cells around it. Guides the bot.
  function guideField(L) {
    var R = reach(L, { full: true });
    var w = L.w, n = L.n, i, INF = 1e9;
    var Dn = {}, adj = {};
    if (!R.edges) return null;
    for (i = 0; i < R.edges.length; i += 3) {
      var to = R.edges[i + 1];
      (adj[to] = adj[to] || []).push(R.edges[i], R.edges[i + 2]);
    }
    // Dijkstra backward from the exit-touching nodes (small graph: simple array queue)
    var open = [];
    for (i = 0; i < R.exits.length; i += 2) {
      var kx = R.exits[i], tx = R.exits[i + 1];
      if (Dn[kx] == null || tx < Dn[kx]) { Dn[kx] = tx; open.push(kx); }
    }
    while (open.length) {
      var bi = 0;
      for (i = 1; i < open.length; i++) if (Dn[open[i]] < Dn[open[bi]]) bi = i;
      var cur = open[bi]; open.splice(bi, 1);
      var lst = adj[cur];
      if (!lst) continue;
      for (i = 0; i < lst.length; i += 2) {
        var fr = lst[i], nd = Dn[cur] + lst[i + 1];
        if (Dn[fr] == null || nd < Dn[fr] - 1e-9) { if (Dn[fr] == null) open.push(fr); Dn[fr] = nd; }
      }
    }
    // spread to cells, one layer per gate state: value = min over nodes of (node value +
    // 20 ticks per tile of grid distance through cells open in that layer)
    var C = new Float32Array(n * 2), q = [], head = 0;
    for (i = 0; i < n * 2; i++) C[i] = INF;
    for (var kk in Dn) { if (Dn[kk] < C[+kk]) { C[+kk] = Dn[kk]; q.push(+kk); } }
    if (L.exit) { C[L.exit.k * 2] = 0; C[L.exit.k * 2 + 1] = 0; q.push(L.exit.k * 2, L.exit.k * 2 + 1); }
    while (head < q.length) {
      var ck = q[head++], g = ck & 1, c = ck >> 1, cx = c % w, cy = (c / w) | 0;
      for (var j = 0; j < 4; j++) {
        var nx = cx + (j === 0 ? -1 : j === 1 ? 1 : 0), ny = cy + (j === 2 ? -1 : j === 3 ? 1 : 0);
        if (nx < 0 || ny < 0 || nx >= w || ny >= L.h) continue;
        var nc = ny * w + nx, t = L.tiles[nc];
        if (t === T_SOLID || t === T_CONVL || t === T_CONVR || t === T_TURRET || (t === T_GATEA && g === 0) || (t === T_GATEB && g === 1)) continue;
        // from nc to c: falling is quick, climbing is hard, running is in between
        var v = C[ck] + (t === T_SPIKE || t === T_SPIKED ? 200 : j === 2 ? 6 : j === 3 ? (t === T_UP ? 8 : 30) : 16), nk = nc * 2 + g;
        if (v < C[nk] - 1e-6) { C[nk] = v; q.push(nk); }
      }
    }
    return { cells: C, layers: 2, ok: R.ok, nodes: R.nodes };
  }

  // ---------- the route-finding bot (offline; records the shipped routes) ----------
  // A rough "how far, in tiles" field toward a goal cell: open cells, where going up
  // is only allowed near something to jump from (or a wall, a spring, an updraft).
  function distField(L, gx, gy) {
    var w = L.w, h = L.h, n = w * h, D = new Float32Array(n), i;
    for (i = 0; i < n; i++) D[i] = 1e9;
    var lift = L.lowg ? 6 : 4;
    function open(x, y) {
      if (x < 0 || x >= w || y < 0 || y >= h) return false;
      var t = L.tiles[y * w + x];
      return !(t === T_SOLID || t === T_CONVL || t === T_CONVR || t === T_TURRET || t === T_SPIKE || t === T_SPIKED);
    }
    function base(x, y) {
      if (x < 0 || x >= w || y < 0 || y >= h) return false;
      var t = L.tiles[y * w + x], ch = L.rows[y].charAt(x);
      return t === T_SOLID || t === T_ONEWAY || t === T_CRUMBLE || t === T_CONVL || t === T_CONVR || t === T_GATEA || t === T_GATEB || t === T_TURRET || t === T_RAILH || t === T_RAILV || ch === 'M';
    }
    var climb = new Uint8Array(n);
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      if (!open(x, y)) continue;
      var ok = false, dy;
      for (dy = 1; dy <= lift && !ok; dy++) ok = base(x, y + dy) || base(x - 1, y + dy) || base(x + 1, y + dy);
      if (!ok && L.wj) ok = !open(x - 1, y) || !open(x + 1, y) || !open(x - 2, y) || !open(x + 2, y);
      for (dy = 0; dy <= 8 && !ok; dy++) { var tt = tileAt(L, x, y + dy); if (tt === T_SPRING || (tt === T_UP && dy <= 3)) ok = true; if (!open(x, y + dy)) break; }
      if (ok) climb[y * w + x] = 1;
    }
    // cost of being in a cell: cheap near footing, dearer in open air, very dear just above thistles
    var cost = new Float32Array(n);
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var ck = y * w + x, sup = false, dd;
      for (dd = 1; dd <= lift && !sup; dd++) sup = base(x, y + dd) || tileAt(L, x, y + dd) === T_SPRING || tileAt(L, x, y + dd) === T_UP;
      var tb = tileAt(L, x, y + 1);
      cost[ck] = tb === T_SPIKE || tileAt(L, x, y - 1) === T_SPIKED ? 6 : sup ? 1 : 2.5;
    }
    // Dijkstra (label-correcting queue; the grid is small)
    var q = [gy * w + gx];
    D[gy * w + gx] = 0;
    var head = 0;
    while (head < q.length) {
      var k = q[head++], cx = k % w, cy = (k / w) | 0, dk = D[k];
      if (head > 4096 && head * 2 > q.length) { q = q.slice(head); head = 0; }
      var nb = [cx - 1, cy, cx + 1, cy, cx, cy - 1, cx, cy + 1];
      for (var j = 0; j < 8; j += 2) {
        var nx = nb[j], ny = nb[j + 1];
        if (!open(nx, ny)) continue;
        var nk = ny * w + nx;
        // the move goes from (nx,ny) to (cx,cy): going up into (cx,cy) needs (cx,cy) climbable
        if (ny === cy + 1 && !climb[k]) continue;
        var c2 = (ny === cy - 1 ? 0.7 : 1) * cost[k];
        if (dk + c2 < D[nk] - 1e-6) { D[nk] = dk + c2; q.push(nk); }
      }
    }
    return D;
  }
  // A* over short held inputs (one choice every `macro` ticks), with only the inputs a
  // phone has (left, right, jump, dash). Returns the per-tick input list or null.
  function solve(L, opts) {
    opts = opts || {};
    var budget = opts.budget || 300000, M = opts.macro || 6, W = opts.weight || 2.5;
    var G0 = newGame(L, { quiet: true });
    if (!L.start || !L.exit) return null;
    var GF = opts.guide || guideField(L), w = L.w, D = GF ? GF.cells : distField(L, L.exit.x, L.exit.y), scale = GF ? 1 : TPS / K.run;
    var acts = [0, IN_L, IN_R, IN_J, IN_L | IN_J, IN_R | IN_J, -1];       // -1: stand still for a while
    if (L.dash) acts.push(IN_X | IN_L, IN_X | IN_R, IN_X | IN_L | IN_J, IN_X | IN_R | IN_J);
    var LONG = 4 * M;
    function hOf(G) {
      var p = G.p, cx = Math.floor(p.x + PW / 2), cy = Math.floor(p.y + PH / 2), d;
      if (L.boss >= 0 && !G.bossDown) {
        var f = G.en[L.boss];
        var bx = f.x + f.w / 2, by = f.y - 0.5;
        return (Math.abs(bx - (p.x + PW / 2)) + Math.abs(by - (p.y + PH)) * 0.6 + f.hp * 14 + 60) * 16;
      }
      var ly = GF && GF.layers ? 2 : 1, lg = ly === 2 ? G.gate : 0;
      if (cx < 0 || cy < 0 || cx >= w || cy >= L.h) d = cy < 0 && cx >= 0 && cx < w ? D[cx * ly + lg] + 20 * -cy : 1e6;
      else d = D[(cy * w + cx) * ly + lg];
      if (d > 1e8) d = 1e6;
      return d * scale;
    }
    // state key: Tibb (quantized) plus whatever moves nearby, so far-off motion doesn't multiply states
    function key(G) {
      var p = G.p, i, s;
      if (p.plat >= 0 && p.ground) {      // riding: the spot on the plank and where the plank is in its trip
        var RP = L.plats[p.plat], rq = G.plat[p.plat];
        s = 'P' + p.plat + ',' + Math.round((p.x - rq.x) * 4) + ',' + Math.round(p.vx / 2.5) + ',' + (RP.axis && rq.wake >= 0 ? Math.floor(((G.t - rq.wake + RP.off) % RP.cycle) / (opts.tq || 24)) : 's');
      }
      else s = Math.round(p.x * 5) + ',' + Math.round(p.y * 5) + ',' + Math.round(p.vx / 1.5) + ',' + Math.round(p.vy / 2);
      s += ',' + (p.ground ? 1 : 0) + (p.dashOk ? 1 : 0) + ((p.pb & IN_J) ? 1 : 0) + ',' + G.gate + (L.fields ? ',' + Math.round(p.wv) : '');
      var tq = opts.tq || 24;
      for (i = 0; i < L.plats.length; i++) {
        var P = L.plats[i], q = G.plat[i];
        if (P.axis && Math.abs(q.x - p.x) < 9 && Math.abs(q.y - p.y) < 8) s += '|' + i + ':' + (q.wake < 0 ? 's' : Math.floor(((G.t - q.wake + P.off) % P.cycle) / tq));
      }
      for (i = 0; i < G.en.length; i++) {
        var f = G.en[i];
        if (Math.abs(f.x - p.x) > 9 || Math.abs(f.y - p.y) > 8) continue;
        if (!f.alive) { s += '|d' + i; continue; }
        if (f.k === 'walker') s += '|' + i + 'w' + Math.round(f.x * 2) + f.dir;
        else if (f.k === 'hopper') s += '|' + i + 'h' + Math.floor(f.t / tq) + (f.ground ? 'g' : Math.round(f.y * 2));
        else if (f.k === 'flyer' || f.k === 'flyerv') s += '|' + i + 'f' + Math.floor(((G.t + f.ph) % f.per) / tq);
        else if (f.k === 'turret') s += '|' + i + 't' + Math.floor(f.t / tq);
        else if (f.k === 'boss') s += '|b' + f.hp + ',' + Math.round(f.x) + ',' + Math.round(f.y) + ',' + f.st + ',' + Math.floor(f.t / tq);
      }
      for (i = 0; i < G.bolts.length; i++) { var b = G.bolts[i]; if (b.on && Math.abs(b.x - p.x) < 8) s += '|o' + Math.round(b.x) + ',' + Math.round(b.y); }
      for (i = 0; i < G.crList.length; i++) s += '|c' + G.crList[i] + ':' + (G.crV[i] < CR_FALL ? Math.floor(G.crV[i] / 12) : 'x' + Math.floor(G.crV[i] / 60));
      return s;
    }
    // binary heap on f
    var heap = [];
    function hpush(n) { heap.push(n); var i = heap.length - 1; while (i > 0) { var pa = (i - 1) >> 1; if (heap[pa].f <= n.f) break; heap[i] = heap[pa]; i = pa; } heap[i] = n; }
    function hpop() {
      var top = heap[0], last = heap.pop();
      if (heap.length) {
        var i = 0, n = heap.length;
        for (;;) { var l = 2 * i + 1, r = l + 1, m = i; if (l < n && heap[l].f < (m === i ? last.f : heap[m].f)) m = l; if (r < n && heap[r].f < (m === i ? last.f : heap[m].f)) m = r; if (m === i) break; heap[i] = heap[m]; i = m; }
        heap[i] = last;
      }
      return top;
    }
    var seen = {}, expanded = 0, root = { G: G0, g: 0, f: 0, par: null, a: 0 };
    hpush(root);
    while (heap.length && expanded < budget) {
      var nd = hpop();
      expanded++;
      for (var ai = 0; ai < acts.length; ai++) {
        var a = acts[ai], C = cloneGame(nd.G), dead = false, t, len = a < 0 ? LONG : M, ab = a < 0 ? 0 : a;
        if (a < 0 && !L.dynamic) continue;
        for (t = 0; t < len; t++) {
          step(C, ab);
          if (C.done) break;
          if (C.p.dead) { dead = true; break; }
        }
        if (dead) continue;
        if (C.done) {
          var seq = [], z = nd;
          for (var q = 0; q <= t; q++) seq.push(ab);
          while (z.par) { for (q = 0; q < (z.a < 0 ? LONG : M); q++) seq.push(z.a < 0 ? 0 : z.a); z = z.par; }
          seq.reverse();
          return { bits: seq, expanded: expanded };
        }
        var kk = key(C);
        if (seen[kk]) continue;
        seen[kk] = 1;
        var g = nd.g + len, hh = hOf(C);
        hpush({ G: C, g: g, f: g + W * hh, par: nd, a: a });
      }
      nd.G = null;
    }
    return null;
  }

  // ---------- share codes ----------
  // "TW1:" + base64url( 1, w, h, flag bits, name length, name UTF-8…, run-length cells…, Fletcher-16 ).
  // A run is one byte: char index << 3 | (run − 1) for runs up to 7; | 7 plus a byte (run − 8) for longer ones.
  var CODE_PREFIX = 'TW1:';
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function b64enc(bytes) {
    var s = '', i;
    for (i = 0; i < bytes.length; i += 3) {
      var a = bytes[i], b = i + 1 < bytes.length ? bytes[i + 1] : 0, c = i + 2 < bytes.length ? bytes[i + 2] : 0, v = (a << 16) | (b << 8) | c;
      s += B64.charAt((v >> 18) & 63) + B64.charAt((v >> 12) & 63);
      if (i + 1 < bytes.length) s += B64.charAt((v >> 6) & 63);
      if (i + 2 < bytes.length) s += B64.charAt(v & 63);
    }
    return s;
  }
  function b64dec(s) {
    var out = [], bits = 0, acc = 0;
    for (var i = 0; i < s.length; i++) {
      var v = B64.indexOf(s.charAt(i));
      if (v < 0) return null;
      acc = (acc << 6) | v; bits += 6;
      if (bits >= 8) { bits -= 8; out.push((acc >> bits) & 255); acc &= (1 << bits) - 1; }
    }
    return out;
  }
  function utf8(s) {
    var out = [];
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c >= 0xd800 && c < 0xdc00 && i + 1 < s.length) c = 0x10000 + ((c - 0xd800) << 10) + (s.charCodeAt(++i) - 0xdc00);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }
  function unutf8(b) {
    var s = '', i = 0;
    while (i < b.length) {
      var c = b[i++];
      if (c >= 0xf0) c = ((c & 7) << 18) | ((b[i++] & 63) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
      else if (c >= 0xe0) c = ((c & 15) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
      else if (c >= 0xc0) c = ((c & 31) << 6) | (b[i++] & 63);
      if (c >= 0x10000) { c -= 0x10000; s += String.fromCharCode(0xd800 + (c >> 10), 0xdc00 + (c & 1023)); } else s += String.fromCharCode(c);
    }
    return s;
  }
  function fletcher(b, n) {
    var s1 = 0, s2 = 0;
    for (var i = 0; i < n; i++) { s1 = (s1 + b[i]) % 255; s2 = (s2 + s1) % 255; }
    return [s1, s2];
  }
  function cleanName(s, max) {
    s = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
    var b = utf8(s);
    while (b.length > (max || 40)) { s = s.slice(0, -1); b = utf8(s); }
    return s;
  }
  // { rows, flags, name } → code, or null when the map can't be read.
  function encodeCode(lv) {
    var L = parseLevel(lv);
    if (L.err) return null;
    var fl = (L.wj ? 1 : 0) | (L.dash ? 2 : 0) | (L.lowg ? 4 : 0);
    var nb = utf8(cleanName(lv.name));
    var bytes = [1, L.w, L.h, fl, nb.length].concat(nb);
    var cells = L.rows.join(''), i = 0;
    while (i < cells.length) {
      var ci = CHARS.indexOf(cells.charAt(i)), n = 1;
      if (ci < 0) ci = 0;
      while (i + n < cells.length && n < 263 && CHARS.indexOf(cells.charAt(i + n)) === ci) n++;
      if (n <= 7) bytes.push((ci << 3) | (n - 1));
      else bytes.push((ci << 3) | 7, n - 8);
      i += n;
    }
    var ck = fletcher(bytes, bytes.length);
    bytes.push(ck[0], ck[1]);
    return CODE_PREFIX + b64enc(bytes);
  }
  // Code (or a pasted text map) → { rows, flags, name } or { err }. The code may wrap over lines and sit among other words.
  function decodeCode(code) {
    var s = String(code == null ? '' : code).trim();
    var m = /TW1:\s*([A-Za-z0-9_\-]+(?:\s+[A-Za-z0-9_\-]+)*)/.exec(s);
    if (!m) {
      if (/S/.test(s) && /E/.test(s) && /#/.test(s)) {
        var P = parseLevel({ rows: s });
        return P.err ? { err: P.err } : { rows: P.rows, flags: '', name: '' };
      }
      return { err: 'That doesn’t look like a level code (they start with TW1:).' };
    }
    var parts = m[1].split(/\s+/), first = null;
    for (var n = parts.length; n >= 1; n--) {
      var r = decodeBytes(b64dec(parts.slice(0, n).join('')));
      if (!r.err) return r;
      if (!first) first = r;
    }
    return first;
  }
  function decodeBytes(b) {
    if (!b || b.length < 8) return { err: 'The code is cut short.' };
    var ck = fletcher(b, b.length - 2);
    if (ck[0] !== b[b.length - 2] || ck[1] !== b[b.length - 1]) return { err: 'The code is damaged (a character is missing or changed).' };
    if (b[0] !== 1) return { err: 'That code is from a newer version.' };
    var w = b[1], h = b[2], fl = b[3], nl = b[4];
    if (!w || !h || w > MAX_W || h > MAX_H || 5 + nl > b.length - 2) return { err: 'The code is damaged.' };
    var name = cleanName(unutf8(b.slice(5, 5 + nl))), p = 5 + nl, end = b.length - 2, cells = '', total = w * h;
    while (p < end) {
      var v = b[p++], ci = v >> 3, n = (v & 7) + 1;
      if (n === 8) { if (p >= end) return { err: 'The code is damaged.' }; n = 8 + b[p++]; }
      if (ci >= CHARS.length) return { err: 'The code is damaged.' };
      for (var j = 0; j < n; j++) cells += CHARS.charAt(ci);
      if (cells.length > total) return { err: 'The code is damaged.' };
    }
    if (cells.length !== total) return { err: 'The code is damaged.' };
    var rows = [];
    for (var y = 0; y < h; y++) rows.push(cells.slice(y * w, y * w + w));
    return { rows: rows, flags: (fl & 1 ? 'w' : '') + (fl & 2 ? 'd' : '') + (fl & 4 ? 'g' : ''), name: name };
  }

  // ---------- progress (synced; merged by best) ----------
  // { v: 1, best: { <levelId>: { t: best time in ticks, g: gem bitmask (any run), n: clears, d: first clear (s) } } }
  function num(v, lo, hi) { v = +v; return isFinite(v) && v >= lo && v <= hi ? Math.round(v) : null; }
  function normalizeData(d) {
    var out = { v: 1, best: {} }, k;
    if (!d || typeof d !== 'object' || !d.best || typeof d.best !== 'object') return out;
    for (k in d.best) {
      if (!Object.prototype.hasOwnProperty.call(d.best, k) || !/^[\w:-]{1,48}$/.test(k)) continue;
      var b = d.best[k];
      if (!b || typeof b !== 'object') continue;
      var t = num(b.t, 1, 1e9);
      if (t == null) continue;
      out.best[k] = { t: t, g: num(b.g, 0, 0x7fffffff) || 0, n: num(b.n, 1, 1e7) || 1, d: num(b.d, 0, 1e11) || 0 };
    }
    return out;
  }
  function mergeData(a, b) {
    a = normalizeData(a); b = normalizeData(b);
    var out = { v: 1, best: {} };
    [a, b].forEach(function (src) {
      for (var k in src.best) {
        var x = src.best[k], y = out.best[k];
        out.best[k] = y ? { t: Math.min(x.t, y.t), g: (x.g | y.g) >>> 0, n: Math.max(x.n, y.n), d: x.d && y.d ? Math.min(x.d, y.d) : (x.d || y.d) }
          : { t: x.t, g: x.g, n: x.n, d: x.d };
      }
    });
    return out;
  }
  function canon(v) {
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + canon(v[k]); }).join(',') + '}';
    return JSON.stringify(v);
  }
  function sameData(a, b) { return canon(normalizeData(a)) === canon(normalizeData(b)); }
  // Record a finished run; returns { first, newBest, newGems, best }.
  function recordClear(data, id, ticks, gemMask, nowS) {
    var b = data.best[id];
    var nb = b ? { t: Math.min(b.t, ticks), g: (b.g | gemMask) >>> 0, n: b.n + 1, d: b.d || nowS } : { t: ticks, g: gemMask >>> 0, n: 1, d: nowS };
    data.best[id] = nb;
    return { first: !b, newBest: !b || ticks < b.t, newGems: b ? (nb.g & ~b.g) >>> 0 : gemMask >>> 0, best: nb };
  }
  function popcount(m) { var n = 0; m >>>= 0; while (m) { n += m & 1; m >>>= 1; } return n; }
  function fmtTime(ticks, short) {
    var cs = Math.floor(ticks * 100 / TPS), m = Math.floor(cs / 6000), sec = Math.floor(cs / 100) % 60, c = cs % 100;
    if (short) return (m ? m + ':' + (sec < 10 ? '0' : '') : '') + sec + '.' + Math.floor(c / 10);
    return (m ? m + ':' + (sec < 10 ? '0' : '') : '') + sec + '.' + (c < 10 ? '0' : '') + c;
  }

  var api = {
    TPS: TPS, DT: DT, K: K, PW: PW, PH: PH, MAX_W: MAX_W, MAX_H: MAX_H, CHARS: CHARS, EV: EV,
    IN: { L: IN_L, R: IN_R, U: IN_U, D: IN_D, J: IN_J, X: IN_X },
    T: { EMPTY: T_EMPTY, SOLID: T_SOLID, ONEWAY: T_ONEWAY, SPIKE: T_SPIKE, SPIKED: T_SPIKED, CRUMBLE: T_CRUMBLE, CONVL: T_CONVL, CONVR: T_CONVR,
      GATEA: T_GATEA, GATEB: T_GATEB, WINDL: T_WINDL, WINDR: T_WINDR, UP: T_UP, RAILH: T_RAILH, RAILV: T_RAILV, SPRING: T_SPRING,
      SWITCH: T_SWITCH, EXIT: T_EXIT, CHECK: T_CHECK, TURRET: T_TURRET, DECOR: T_DECOR },
    CR_FALL: CR_FALL, CR_BACK: CR_BACK, crumbleV: crumbleV,
    parseLevel: parseLevel, normRows: normRows, basicCheck: basicCheck, levelRows: levelRows, cleanFlags: cleanFlags,
    newGame: newGame, cloneGame: cloneGame, step: step, solid: solid, floorAt: floorAt, tileAt: tileAt, platPos: platPos, platRect: platRect,
    flyerPos: flyerPos, kill: kill,
    encodeRoute: encodeRoute, decodeRoute: decodeRoute, runRoute: runRoute, stateHash: stateHash,
    reach: reach, railLevel: railLevel, distField: distField, guideField: guideField, solve: solve,
    encodeCode: encodeCode, decodeCode: decodeCode, cleanName: cleanName,
    normalizeData: normalizeData, mergeData: mergeData, sameData: sameData, recordClear: recordClear, popcount: popcount, fmtTime: fmtTime
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =====================================================================
  // UI (browser only)
  // =====================================================================
  var Cade = window.Cade;
  Cade.loadCSS('platformer.css');
  var DATA_URL = Cade.asset('platformer-levels.js');

  var PANEL_ID = 'platformer-panel', NAME = 'Tildewood';
  var K_DATA = 'cade-platformer-data', K_SOUND = 'cade-platformer-sound', K_LEFTY = 'cade-platformer-lefty',
    K_MINE = 'cade-platformer-mine', K_DRAFT = 'cade-platformer-draft', K_LAST = 'cade-platformer-last',
    K_SEEN = 'cade-platformer-seen', K_TOUCH = 'cade-platformer-touch';
  var SKIP = 2;                 // uncleared levels you may skip past
  var CHUNK = 8;                // tiles per cached chunk side
  var CHUNK_MAX = 28;           // cached chunk canvases kept
  var NPART = 220;              // particle pool
  var STEP_MS = 1000 / TPS;
  var ED_MIN_W = 16, ED_MIN_H = 8, MINE_MAX = 60;
  var HUES = ['green', 'amber', 'blue', 'purple'];
  var S = null;                 // the live session (one panel at a time)
  var PACK = null, packLoading = null, blob = null, data = null;
  // test hook (browser tests): the live session, the engine, and a way to feed recorded inputs tick by tick
  if (window.__CADE_UNIT__) window.__CADE_UNIT__.platformer = { live: function () { return S; }, api: api, pack: function () { return PACK; },
    draw: function () { if (S && S.view !== 'map') drawScene(1); },
    script: function (route) { if (S && S.ref) { restartLevel(); S.script = typeof route === 'string' ? decodeRoute(route) : route; S.scriptI = 0; } } };

  function sget(k) { try { return Cade.store.get(k); } catch (e) { return null; } }
  function sset(k, v) { try { Cade.store.set(k, String(v)); } catch (e) {} }
  function readJSON(k, d) { try { var v = sget(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function nowMs() { return window.performance && performance.now ? performance.now() : Date.now(); }
  function nowS() { return Math.floor(Date.now() / 1000); }
  function esc(t) { return Cade.escapeHtml ? Cade.escapeHtml(String(t)) : String(t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function toast(msg, type) { if (Cade.showToast) Cade.showToast(msg, type || 'info', 2000); }
  function reduced() { try { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
  function coarse() { try { return !!(window.matchMedia && matchMedia('(pointer: coarse)').matches); } catch (e) { return false; } }
  function isMin() { return !!(S && Cade.isMinimized && Cade.isMinimized(S.panel)); }
  function haptic(ms) { if (S && S.coarse && Cade.haptic) { try { Cade.haptic(ms); } catch (e) {} } }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

  // ---------- the level pack (lazy) ----------
  function loadScript(url, test) {
    return new Promise(function (res, rej) {
      if (test()) { res(); return; }
      var s = document.createElement('script');
      s.src = url; s.async = true;
      s.onload = function () { test() ? res() : rej(new Error('load ' + url)); };
      s.onerror = function () { rej(new Error('load ' + url)); };
      document.head.appendChild(s);
    });
  }
  function ensurePack() {
    if (PACK) return Promise.resolve(PACK);
    if (!packLoading) {
      packLoading = loadScript(DATA_URL, function () { return !!window.__TildewoodLevels; }).then(function () {
        var D = window.__TildewoodLevels, lv = [], count = {};
        D.levels.forEach(function (l, i) {
          var wi = Math.max(0, parseInt(l.id, 10) - 1);
          count[wi] = (count[wi] || 0) + 1;
          lv.push({ kind: 'pack', id: l.id, name: l.name, flags: l.flags || '', tip: l.tip || '', route: l.route || '', par: l.par || 0,
            boss: l.boss || '', rows: l.rows, wi: wi, n: count[wi], idx: i, L: null });
        });
        PACK = { worlds: D.worlds, levels: lv };
        return PACK;
      }, function (e) { packLoading = null; throw e; });
    }
    return packLoading;
  }
  function levelOf(ref) {
    if (!ref.L) ref.L = parseLevel({ rows: ref.rows, flags: ref.flags, name: ref.name });
    return ref.L;
  }

  // ---------- progress: synced blob merged by best, with a local shadow ----------
  function saveShadow() { sset(K_DATA, JSON.stringify(data)); }
  function persist() {
    data = normalizeData(data);
    saveShadow();
    if (blob) { try { blob.set(data); } catch (e) {} }
  }
  function onRemote(remote) {
    var merged = mergeData(data || readJSON(K_DATA, null), remote);
    data = merged;
    if (!sameData(merged, remote)) persist(); else saveShadow();
    if (S && S.view === 'map') renderMap();
  }
  function loadData() {
    if (!blob && Cade.syncedBlob) { try { blob = Cade.syncedBlob('platformer', { onChange: onRemote }); } catch (e) { blob = null; } }
    var shadow = readJSON(K_DATA, null), remote = null;
    try { remote = blob ? blob.get() : null; } catch (e) { remote = null; }
    data = mergeData(shadow, remote);
    if (blob && !sameData(data, remote)) persist(); else saveShadow();
  }
  function bestOf(id) { return data && data.best[id] ? data.best[id] : null; }
  function unlocked(i) {
    var miss = 0;
    for (var j = 0; j < i; j++) if (!bestOf(PACK.levels[j].id)) miss++;
    return miss <= SKIP;
  }
  function nextLevelIdx() {
    if (!PACK) return 0;
    var last = sget(K_LAST), li = -1, i;
    for (i = 0; i < PACK.levels.length; i++) if (PACK.levels[i].id === last) li = i;
    if (li >= 0 && !bestOf(PACK.levels[li].id)) return li;
    for (i = Math.max(0, li); i < PACK.levels.length; i++) if (!bestOf(PACK.levels[i].id) && unlocked(i)) return i;
    for (i = 0; i < PACK.levels.length; i++) if (!bestOf(PACK.levels[i].id) && unlocked(i)) return i;
    return li >= 0 ? li : 0;
  }

  // ---------- your own levels (this device) ----------
  function loadMine() {
    var a = readJSON(K_MINE, []);
    if (!Array.isArray(a)) return [];
    return a.filter(function (m) { return m && typeof m.id === 'string' && Array.isArray(m.rows) && m.rows.length; }).slice(0, MINE_MAX);
  }
  function saveMine() { sset(K_MINE, JSON.stringify(S.mine)); }
  function mineById(id) { for (var i = 0; i < S.mine.length; i++) if (S.mine[i].id === id) return S.mine[i]; return null; }

  // ---------- sound: tiny synthesized voices, made on a gesture, closed with the panel ----------
  function Snd(on) { this.on = !!on; this.ac = null; this.nz = null; this.last = {}; }
  Snd.prototype.ensure = function () {
    if (!this.on) return;
    if (!this.ac) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { this.ac = new AC(); } catch (e) { this.ac = null; return; }
      try {
        var n = Math.floor(this.ac.sampleRate * 0.4), b = this.ac.createBuffer(1, n, this.ac.sampleRate), d = b.getChannelData(0), seed = 12345;
        for (var i = 0; i < n; i++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; d[i] = seed / 0x3fffffff - 1; }
        this.nz = b;
      } catch (e) { this.nz = null; }
    }
    if (this.ac.state === 'suspended') { try { this.ac.resume(); } catch (e) {} }
  };
  Snd.prototype.ok = function () { return this.on && this.ac && this.ac.state !== 'closed'; };
  Snd.prototype.tone = function (f, dur, type, vol, slide, delay) {
    if (!this.ok()) return;
    var ac = this.ac;
    try {
      var t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(f, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.04, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(ac.destination);
      o.start(t); o.stop(t + dur + 0.03);
    } catch (e) {}
  };
  Snd.prototype.noise = function (dur, vol, freq, q, delay) {
    if (!this.ok() || !this.nz) return;
    var ac = this.ac;
    try {
      var t = ac.currentTime + (delay || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = this.nz;
      f.type = 'bandpass'; f.frequency.setValueAtTime(freq || 1200, t); f.Q.value = q || 0.8;
      g.gain.setValueAtTime(vol || 0.05, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(ac.destination);
      s.start(t); s.stop(t + dur + 0.02);
    } catch (e) {}
  };
  // one call per game event (rate-limited per kind so a busy screen stays pleasant)
  Snd.prototype.ev = function (e, a) {
    if (!this.ok()) return;
    var now = this.ac.currentTime, gap = e === EV.SHOOT ? 0.12 : 0.03;
    if (this.last[e] && now - this.last[e] < gap) return;
    this.last[e] = now;
    switch (e) {
      case EV.JUMP: this.tone(392, 0.11, 'square', 0.022, 620); break;
      case EV.WALLJUMP: this.tone(466, 0.1, 'square', 0.022, 740); this.noise(0.05, 0.02, 2400); break;
      case EV.LAND: if (a > 12) { this.tone(150, 0.08, 'triangle', 0.05, 80); this.noise(0.05, 0.025, 500); } break;
      case EV.GEM: this.tone(988, 0.12, 'sine', 0.04); this.tone(1319, 0.12, 'sine', 0.035, 0, 0.07); this.tone(1976, 0.22, 'sine', 0.03, 0, 0.14); break;
      case EV.STOMP: this.tone(330, 0.12, 'square', 0.03, 110); this.noise(0.06, 0.03, 900); break;
      case EV.DIE: this.tone(392, 0.4, 'sawtooth', 0.03, 70); this.noise(0.25, 0.04, 700, 0.6); break;
      case EV.SPRING: this.tone(220, 0.22, 'sine', 0.05, 880); break;
      case EV.CHECK: this.tone(659, 0.1, 'triangle', 0.04); this.tone(988, 0.18, 'triangle', 0.04, 0, 0.09); break;
      case EV.DASH: this.noise(0.16, 0.05, 1800, 0.7); this.tone(600, 0.12, 'sine', 0.02, 300); break;
      case EV.SWITCH: this.tone(1200, 0.04, 'square', 0.025); this.tone(800, 0.06, 'square', 0.025, 0, 0.05); break;
      case EV.CRUMBLE: this.noise(0.18, 0.03, 380, 1.2); break;
      case EV.FINISH: [523, 659, 784, 1047].forEach(function (f, i) { this.tone(f, 0.3, 'triangle', 0.045, 0, i * 0.09); }, this); break;
      case EV.BOSSHIT: this.tone(196, 0.3, 'square', 0.04, 82); this.noise(0.2, 0.05, 300); break;
      case EV.BOSSDOWN: [392, 330, 262, 523, 784].forEach(function (f, i) { this.tone(f, 0.28, 'triangle', 0.045, 0, i * 0.11); }, this); break;
      case EV.SHOOT: this.tone(880, 0.08, 'triangle', 0.015, 520); break;
      case EV.LOCKED: this.tone(150, 0.1, 'square', 0.03); this.tone(140, 0.12, 'square', 0.03, 0, 0.12); break;
      case EV.RESPAWN: this.tone(330, 0.16, 'sine', 0.03, 660); break;
      case EV.BOSSLAND: this.noise(0.2, 0.05, 160, 0.9); this.tone(90, 0.18, 'sine', 0.05, 50); break;
      case EV.WAKE: this.tone(294, 0.1, 'triangle', 0.02, 262); break;
    }
  };
  Snd.prototype.close = function () { if (this.ac) { try { this.ac.close(); } catch (e) {} this.ac = null; } };

  // ---------- icons ----------
  function svg(path) {
    return '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>';
  }
  var IC = {
    map: svg('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'),
    help: svg('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.6 2.6 0 0 1 5 .9c0 1.7-2.5 2.2-2.5 3.9"/><path d="M12 17h.01"/>'),
    sndOn: svg('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'),
    sndOff: svg('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6M16 9l6 6"/>'),
    pause: svg('<path d="M9 5v14M15 5v14"/>'),
    play: svg('<path d="M7 4v16l13-8z"/>'),
    left: svg('<path d="m15 18-6-6 6-6"/>'),
    right: svg('<path d="m9 18 6-6-6-6"/>'),
    undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
    redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
    hand: svg('<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12"/><path d="M11 11.5v-8a1.5 1.5 0 0 1 3 0V12"/><path d="M14 11.5V6a1.5 1.5 0 0 1 3 0v8"/><path d="M17 9.5a1.5 1.5 0 0 1 3 0V15a7 7 0 0 1-7 7h-1.5a6 6 0 0 1-4.6-2.2L4 16.3a1.6 1.6 0 0 1 2.4-2.1L8 16"/>'),
    edit: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
    lock: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    trash: svg('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>'),
    share: svg('<path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><path d="m16 6-4-4-4 4"/><path d="M12 2v13"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    minus: svg('<path d="M5 12h14"/>'),
    check: svg('<path d="m5 12 5 5 9-10"/>'),
    restart: svg('<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>'),
    eye: svg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    back: svg('<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>'),
    fit: svg('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>')
  };

  // ---------- theme colors (only from the app's CSS variables) ----------
  function parseCol(str, d) {
    str = (str || '').trim();
    var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(str);
    if (m) {
      var h = m[1];
      if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    }
    m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(str);
    return m ? [+m[1], +m[2], +m[3]] : d;
  }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rgb(c, a) {
    var r = Math.round(c[0]), g = Math.round(c[1]), b = Math.round(c[2]);
    return a == null ? 'rgb(' + r + ',' + g + ',' + b + ')' : 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }
  var HUE_DEF = {
    green: [[22, 128, 61], [220, 252, 231]], amber: [[180, 83, 9], [254, 243, 199]], blue: [[29, 78, 216], [219, 234, 254]],
    purple: [[109, 40, 217], [237, 233, 254]], teal: [[15, 118, 110], [204, 251, 241]], pink: [[190, 24, 93], [252, 231, 243]],
    orange: [[194, 65, 12], [255, 237, 213]], neutral: [[82, 82, 91], [244, 244, 245]]
  };
  function readTheme() {
    var cs = getComputedStyle(S.panel);
    function v(n, d) { return parseCol(cs.getPropertyValue(n), d); }
    var bg = v('--bg', [250, 250, 249]), tx = v('--text', [28, 25, 23]);
    var dark = (0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2]) / 255 < 0.45;
    var hue = {};
    Object.keys(HUE_DEF).forEach(function (k) { hue[k] = { fg: v('--ws-' + k + '-fg', HUE_DEF[k][0]), bg: v('--ws-' + k + '-bg', HUE_DEF[k][1]) }; });
    S.dark = dark;
    S.font = (cs.getPropertyValue('--font-mono') || '').trim() || 'ui-monospace, monospace';
    S.c = {
      bg: bg, text: tx, muted: v('--text-muted', mix(bg, tx, 0.6)), faint: v('--text-faint', mix(bg, tx, 0.4)),
      border: v('--border', mix(bg, tx, 0.15)), accent: v('--accent', [15, 149, 152]), err: v('--error', [220, 38, 38]),
      ok: v('--success', [22, 163, 74]), surface: v('--surface', bg), hue: hue
    };
    S.chunkGen++;
    setPal();
  }
  // Colors for the world in view (strings, ready for the canvas).
  function setPal() {
    if (!S || !S.c) return;
    var c = S.c, bg = c.bg, dk = S.dark, hn = S.hueName || 'green', h = c.hue[hn].fg, H = c.hue;
    function m(col, t) { return rgb(mix(bg, col, t)); }
    S.p = {
      bg: rgb(bg), text: rgb(c.text), muted: rgb(c.muted), faint: rgb(c.faint), accent: rgb(c.accent),
      sky: m(h, dk ? 0.05 : 0.035), skyDot: m(h, dk ? 0.2 : 0.16),
      ground: m(h, dk ? 0.2 : 0.13), groundTop: m(h, dk ? 0.72 : 0.62), groundInk: m(h, dk ? 0.36 : 0.3), groundEdge: m(h, dk ? 0.3 : 0.24),
      ledge: m(H.amber.fg, dk ? 0.55 : 0.5), ledgeBg: m(H.amber.fg, dk ? 0.18 : 0.12),
      spike: m(c.err, dk ? 0.8 : 0.72), spikeBg: m(c.err, dk ? 0.14 : 0.08),
      crumble: m(H.orange.fg, dk ? 0.24 : 0.16), crumbleInk: m(H.orange.fg, dk ? 0.66 : 0.6),
      belt: m(H.neutral.fg, dk ? 0.3 : 0.22), beltInk: m(H.neutral.fg, dk ? 0.85 : 0.75),
      gateA: m(H.teal.fg, dk ? 0.28 : 0.18), gateAInk: m(H.teal.fg, dk ? 0.85 : 0.8), gateB: m(H.pink.fg, dk ? 0.28 : 0.18), gateBInk: m(H.pink.fg, dk ? 0.85 : 0.8),
      wind: m(H.blue.fg, dk ? 0.08 : 0.05), windInk: m(H.blue.fg, dk ? 0.42 : 0.34), up: m(H.teal.fg, dk ? 0.08 : 0.05), upInk: m(H.teal.fg, dk ? 0.42 : 0.34),
      rail: m(c.text, dk ? 0.26 : 0.2), plank: m(H.amber.fg, dk ? 0.38 : 0.28), plankInk: m(H.amber.fg, dk ? 0.9 : 0.8),
      spring: m(H.green.fg, dk ? 0.6 : 0.55), springBg: m(H.green.fg, dk ? 0.22 : 0.14),
      sw: m(H.teal.fg, dk ? 0.75 : 0.7), swB: m(H.pink.fg, dk ? 0.75 : 0.7),
      gem: m(H.pink.fg, dk ? 0.85 : 0.75), gemBg: m(H.pink.fg, dk ? 0.35 : 0.22), gemGhost: m(H.pink.fg, dk ? 0.4 : 0.3),
      lantern: m(H.amber.fg, dk ? 0.9 : 0.85), lanternBg: m(H.amber.fg, dk ? 0.3 : 0.2), glow: rgb(mix(bg, H.amber.fg, 0.6), dk ? 0.28 : 0.22),
      flag: m(c.accent, 0.85), flagOff: m(c.text, dk ? 0.35 : 0.3),
      turret: m(H.neutral.fg, dk ? 0.34 : 0.24), turretInk: m(c.err, dk ? 0.85 : 0.75),
      walker: m(H.orange.fg, dk ? 0.5 : 0.4), walkerInk: m(H.orange.fg, dk ? 0.95 : 0.9),
      hopper: m(H.green.fg, dk ? 0.5 : 0.4), hopperInk: m(H.green.fg, dk ? 0.95 : 0.9),
      flyer: m(H.purple.fg, dk ? 0.5 : 0.36), flyerInk: m(H.purple.fg, dk ? 0.95 : 0.9),
      boss: m(H.amber.fg, dk ? 0.5 : 0.42), bossInk: m(H.amber.fg, dk ? 0.98 : 0.95),
      bolt: m(c.err, dk ? 0.85 : 0.8), boltGlow: rgb(c.err, 0.25),
      tibb: m(c.accent, dk ? 0.5 : 0.36), tibbInk: rgb(c.text), eye: rgb(c.text),
      dust: m(c.text, dk ? 0.4 : 0.3), grass: m(H.green.fg, dk ? 0.5 : 0.45),
      grid: m(c.text, dk ? 0.12 : 0.08), reach: rgb(c.accent, 0.22), shade: rgb(bg, 0.6)
    };
  }

  // ---------- drawing ----------
  // Tiles are glyph cells on a canvas at devicePixelRatio. The still parts of the map
  // (ground, ledges, spikes, rails, field tints) are painted once into small chunk
  // canvases and blitted; things that move or change state are drawn each frame.
  function font(px, weight) { return (weight || 700) + ' ' + px.toFixed(1) + 'px ' + S.font; }
  function isSolidT(t) { return t === T_SOLID || t === T_CONVL || t === T_CONVR || t === T_TURRET; }
  function staticT(t) { return t === T_SOLID || t === T_ONEWAY || t === T_SPIKE || t === T_SPIKED || t === T_RAILH || t === T_RAILV || t === T_DECOR || t === T_WINDL || t === T_WINDR || t === T_UP || t === T_CONVL || t === T_CONVR || t === T_TURRET; }
  function tri(c, x0, y0, x1, y1, x2, y2) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineTo(x2, y2); c.closePath(); c.fill(); }
  function rrect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }
  // a still tile, into a chunk canvas (device pixels; s = tile size)
  function paintTile(c, L, x, y, X, Y, s) {
    var P = S.p, t = L.tiles[y * L.w + x];
    if (!t || !staticT(t)) return;
    var up = y > 0 ? L.tiles[(y - 1) * L.w + x] : T_EMPTY;
    switch (t) {
      case T_SOLID: case T_CONVL: case T_CONVR: case T_TURRET:
        c.fillStyle = t === T_TURRET ? P.turret : P.ground;
        c.fillRect(X, Y, s + 0.5, s + 0.5);
        if (t === T_SOLID) {
          if (!isSolidT(up) && up !== T_CRUMBLE) { c.fillStyle = P.groundTop; c.fillRect(X, Y, s + 0.5, Math.max(2, Math.round(s * 0.14))); }
          else if (((x * 7 + y * 13) % 5) === 0) { c.fillStyle = P.groundInk; c.font = font(s * 0.46, 500); c.fillText('#', X + s / 2, Y + s / 2 + s * 0.03); }
        } else if (t === T_TURRET) {
          c.strokeStyle = P.turretInk; c.lineWidth = Math.max(1, s * 0.06);
          rrect(c, X + s * 0.12, Y + s * 0.12, s * 0.76, s * 0.76, s * 0.14); c.stroke();
        } else {
          c.fillStyle = P.belt; c.fillRect(X, Y, s + 0.5, Math.round(s * 0.3));
        }
        break;
      case T_ONEWAY:
        c.fillStyle = P.ledgeBg; c.fillRect(X, Y + s * 0.18, s + 0.5, s * 0.16);
        c.fillStyle = P.ledge; c.fillRect(X, Y, s + 0.5, Math.max(2, Math.round(s * 0.18)));
        c.font = font(s * 0.5, 600); c.fillText('=', X + s / 2, Y + s * 0.42);
        break;
      case T_SPIKE:
        c.fillStyle = P.spikeBg; c.fillRect(X, Y + s * 0.5, s + 0.5, s * 0.5 + 0.5);
        c.fillStyle = P.spike;
        tri(c, X + s * 0.08, Y + s, X + s * 0.29, Y + s * 0.5, X + s * 0.5, Y + s);
        tri(c, X + s * 0.5, Y + s, X + s * 0.71, Y + s * 0.5, X + s * 0.92, Y + s);
        break;
      case T_SPIKED:
        c.fillStyle = P.spikeBg; c.fillRect(X, Y, s + 0.5, s * 0.5);
        c.fillStyle = P.spike;
        tri(c, X + s * 0.08, Y, X + s * 0.29, Y + s * 0.5, X + s * 0.5, Y);
        tri(c, X + s * 0.5, Y, X + s * 0.71, Y + s * 0.5, X + s * 0.92, Y);
        break;
      case T_RAILH:
        c.fillStyle = P.rail;
        for (var i = 0; i < 4; i++) c.fillRect(X + s * (i * 0.25 + 0.06), Y + s * 0.47, s * 0.13, Math.max(1, s * 0.06));
        break;
      case T_RAILV:
        c.fillStyle = P.rail;
        for (var j = 0; j < 4; j++) c.fillRect(X + s * 0.47, Y + s * (j * 0.25 + 0.06), Math.max(1, s * 0.06), s * 0.13);
        break;
      case T_DECOR:
        c.fillStyle = P.grass; c.font = font(s * 0.62, 700); c.fillText('"', X + s / 2, Y + s * 0.78);
        break;
      case T_WINDL: case T_WINDR:
        c.fillStyle = P.wind; c.fillRect(X, Y, s + 0.5, s + 0.5);
        break;
      case T_UP:
        c.fillStyle = P.up; c.fillRect(X, Y, s + 0.5, s + 0.5);
        break;
    }
  }
  function getChunk(cx, cy) {
    var key = cx + ',' + cy, ch = S.chunks[key];
    if (ch && ch.gen === S.chunkGen) { ch.used = S.frameNo; return ch; }
    var L = S.RL, s = S.ts * S.dpr, size = Math.ceil(CHUNK * s);
    if (!ch) {
      var keys = Object.keys(S.chunks);
      if (keys.length >= CHUNK_MAX) {          // recycle the least recently used canvas
        var lru = null;
        keys.forEach(function (k) { if (!lru || S.chunks[k].used < S.chunks[lru].used) lru = k; });
        ch = S.chunks[lru]; delete S.chunks[lru];
      } else {
        var cv = document.createElement('canvas');
        ch = { cv: cv, ctx: cv.getContext('2d') };
      }
      S.chunks[key] = ch;
    }
    if (ch.cv.width !== size || ch.cv.height !== size) { ch.cv.width = size; ch.cv.height = size; }
    var c = ch.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, size, size);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    var any = false;
    for (var y = cy * CHUNK; y < Math.min(L.h, cy * CHUNK + CHUNK); y++) {
      for (var x = cx * CHUNK; x < Math.min(L.w, cx * CHUNK + CHUNK); x++) {
        if (!L.tiles[y * L.w + x]) continue;
        paintTile(c, L, x, y, Math.round((x - cx * CHUNK) * s), Math.round((y - cy * CHUNK) * s), s);
        any = true;
      }
    }
    ch.gen = S.chunkGen; ch.used = S.frameNo; ch.empty = !any;
    return ch;
  }
  function dropChunks() { S.chunkGen++; }
  function dirtyChunkAt(x, y) {
    var key = Math.floor(x / CHUNK) + ',' + Math.floor(y / CHUNK);
    if (S.chunks[key]) S.chunks[key].gen = -1;
  }

  // ---------- particles (pooled) ----------
  function makeFx() {
    S.fx = { x: new Float32Array(NPART), y: new Float32Array(NPART), vx: new Float32Array(NPART), vy: new Float32Array(NPART),
      life: new Float32Array(NPART), max: new Float32Array(NPART), kind: new Uint8Array(NPART), g: new Float32Array(NPART), n: 0, next: 0 };
  }
  // kinds: 1 dust, 2 sparkle, 3 puff (glyph *), 4 leaf, 5 ember
  function spawn(kind, x, y, vx, vy, life, g) {
    var f = S.fx, i = f.next;
    f.next = (i + 1) % NPART;
    f.x[i] = x; f.y[i] = y; f.vx[i] = vx; f.vy[i] = vy; f.life[i] = life; f.max[i] = life; f.kind[i] = kind; f.g[i] = g || 0;
  }
  function rnd() { S.seed = (S.seed * 1664525 + 1013904223) >>> 0; return S.seed / 4294967296; }
  function burst(kind, x, y, n, sp, up, life, g) {
    for (var i = 0; i < n; i++) {
      var a = rnd() * 6.283, v = sp * (0.35 + rnd() * 0.65);
      spawn(kind, x, y, Math.cos(a) * v, Math.sin(a) * v - (up || 0), life * (0.7 + rnd() * 0.6), g);
    }
  }
  function stepFx(dt) {
    var f = S.fx;
    for (var i = 0; i < NPART; i++) {
      if (f.life[i] <= 0) continue;
      f.life[i] -= dt;
      f.vy[i] += f.g[i] * dt;
      f.vx[i] *= 1 - Math.min(1, dt * 2.2);
      f.x[i] += f.vx[i] * dt; f.y[i] += f.vy[i] * dt;
    }
  }
  function drawFx(c, ox, oy, ts) {
    var f = S.fx, P = S.p;
    for (var i = 0; i < NPART; i++) {
      if (f.life[i] <= 0) continue;
      var a = Math.max(0, Math.min(1, f.life[i] / f.max[i])), X = (f.x[i] - ox) * ts, Y = (f.y[i] - oy) * ts;
      if (X < -20 || Y < -20 || X > S.cw + 20 || Y > S.ch + 20) continue;
      c.globalAlpha = a;
      switch (f.kind[i]) {
        case 1: c.fillStyle = P.dust; var d = ts * (0.07 + 0.1 * a); c.fillRect(X - d / 2, Y - d / 2, d, d); break;
        case 2: c.fillStyle = P.gem; c.font = font(ts * (0.3 + 0.25 * a), 700); c.fillText('+', X, Y); break;
        case 3: c.fillStyle = P.tibbInk; c.font = font(ts * (0.28 + 0.3 * a), 700); c.fillText('*', X, Y); break;
        case 4: c.fillStyle = P.grass; c.font = font(ts * 0.4, 700); c.fillText('.', X, Y); break;
        case 5: c.fillStyle = P.lantern; var e = ts * 0.1 * (0.5 + a); c.fillRect(X - e / 2, Y - e / 2, e, e); break;
        case 6: c.fillStyle = P.accent; var q = ts * 0.12 * a; c.fillRect(X - q / 2, Y - q / 2, q, q); break;
      }
    }
    c.globalAlpha = 1;
  }

  // ---------- the scene ----------
  function lerp(a, b, t) { return a + (b - a) * t; }
  function drawScene(alpha) {
    var c = S.ctx, L = S.RL, ts = S.ts, G = S.G, ed = S.view === 'edit';
    if (!L || !S.p) return;
    S.frameNo++;
    var P = S.p, vw = S.cw / ts, vh = S.ch / ts;
    var ox = ed ? S.ed.x : S.cam.x, oy = ed ? S.ed.y : S.cam.y;
    if (!ed && S.shake > 0 && !S.rm) { ox += (rnd() - 0.5) * S.shake * 0.5; oy += (rnd() - 0.5) * S.shake * 0.5; }
    // snap the origin to device pixels so tiles stay crisp
    var k = ts * S.dpr;
    ox = Math.round(ox * k) / k; oy = Math.round(oy * k) / k;
    c.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    var lx = -ox * ts, ly = -oy * ts;
    if (ed) {
      c.fillStyle = P.bg; c.fillRect(0, 0, S.cw, S.ch);
      c.fillStyle = P.sky; c.fillRect(lx, ly, L.w * ts, L.h * ts);
    } else {
      // open sky everywhere; the world's side walls continue as ground
      c.fillStyle = P.sky; c.fillRect(0, 0, S.cw, S.ch);
      c.fillStyle = P.ground;
      if (lx > 0) c.fillRect(0, 0, Math.ceil(lx), S.ch);
      if (lx + L.w * ts < S.cw) c.fillRect(Math.floor(lx + L.w * ts), 0, S.cw, S.ch);
      // a calm field of far dots (parallax)
      c.fillStyle = P.skyDot;
      var par = 0.35, gx = 64, px0 = ox * ts * par, py0 = oy * ts * par;
      for (var sy = Math.floor(py0 / gx) - 1; sy * gx - py0 < S.ch + gx; sy++) {
        for (var sx = Math.floor(px0 / gx) - 1; sx * gx - px0 < S.cw + gx; sx++) {
          var hsh = ((sx * 73856093) ^ (sy * 19349663)) >>> 0;
          if (hsh % 3) continue;
          var dx = (hsh >>> 4) % gx, dy = (hsh >>> 12) % gx, sz = 1 + ((hsh >>> 20) & 1);
          c.fillRect(Math.round(sx * gx - px0 + dx), Math.round(sy * gx - py0 + dy), sz, sz);
        }
      }
    }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    // chunks
    var cx0 = Math.max(0, Math.floor(ox / CHUNK)), cy0 = Math.max(0, Math.floor(oy / CHUNK));
    var cx1 = Math.min(Math.ceil(L.w / CHUNK) - 1, Math.floor((ox + vw) / CHUNK)), cy1 = Math.min(Math.ceil(L.h / CHUNK) - 1, Math.floor((oy + vh) / CHUNK));
    c.setTransform(1, 0, 0, 1, 0, 0);
    for (var cy = cy0; cy <= cy1; cy++) {
      for (var cx = cx0; cx <= cx1; cx++) {
        var ch = getChunk(cx, cy);
        if (ch.empty) continue;
        c.drawImage(ch.cv, Math.round((cx * CHUNK - ox) * k), Math.round((cy * CHUNK - oy) * k));
      }
    }
    c.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    var x0 = Math.max(0, Math.floor(ox) - 1), y0 = Math.max(0, Math.floor(oy) - 1), x1 = Math.min(L.w - 1, Math.ceil(ox + vw) + 1), y1 = Math.min(L.h - 1, Math.ceil(oy + vh) + 1);
    var tt = G ? G.t + alpha : S.edT;
    drawLive(c, L, G, x0, y0, x1, y1, ox, oy, ts, tt);
    if (ed) { drawEditorOver(c, L, ox, oy, ts, x0, y0, x1, y1); return; }
    // planks
    var i, X, Y;
    if (G) {
      for (i = 0; i < G.plat.length; i++) {
        var q = G.plat[i];
        X = (lerp(q.px, q.x, alpha) - ox) * ts; Y = (lerp(q.py, q.y, alpha) - oy) * ts;
        drawPlank(c, X, Y, q.w * ts, ts, q.wake >= 0 || !L.plats[i].axis);
      }
      // creatures and sparks
      for (i = 0; i < G.en.length; i++) {
        var f = G.en[i];
        if (!f.alive || f.k === 'turret') continue;
        X = (lerp(f.px, f.x, alpha) - ox) * ts; Y = (lerp(f.py, f.y, alpha) - oy) * ts;
        if (X < -3 * ts || X > S.cw + ts || Y < -3 * ts || Y > S.ch + ts) continue;
        drawFoe(c, f, X, Y, ts, tt);
      }
      for (i = 0; i < G.bolts.length; i++) {
        var b = G.bolts[i];
        if (!b.on) continue;
        X = (lerp(b.px, b.x, alpha) + 0.15 - ox) * ts; Y = (lerp(b.py, b.y, alpha) + 0.15 - oy) * ts;
        c.fillStyle = P.boltGlow; c.beginPath(); c.arc(X, Y, ts * 0.32, 0, 6.283); c.fill();
        c.fillStyle = P.bolt; c.beginPath(); c.arc(X, Y, ts * 0.15, 0, 6.283); c.fill();
      }
      drawTibb(c, G, alpha, ox, oy, ts);
    } else if (L.start) {
      drawTibbAt(c, (L.start.x + (1 - PW) / 2 - ox) * ts, (L.start.y + 1 - PH - oy) * ts, ts, 1, 0, 0, 1);
    }
    drawFx(c, ox, oy, ts);
    if (S.flash > 0 && !S.rm) { c.fillStyle = rgb(S.c.err, S.flash * 0.18); c.fillRect(0, 0, S.cw, S.ch); }
  }
  // things that change: crumbles, gates, switches, springs, flags, lantern, belts, wind, gems, turrets
  function drawLive(c, L, G, x0, y0, x1, y1, ox, oy, ts, tt) {
    var P = S.p, w = L.w, x, y, k, t, X, Y, i;
    var ph = tt / TPS;
    for (y = y0; y <= y1; y++) {
      for (x = x0; x <= x1; x++) {
        k = y * w + x; t = L.tiles[k];
        if (!t) continue;
        X = (x - ox) * ts; Y = (y - oy) * ts;
        switch (t) {
          case T_CRUMBLE: {
            var v = G ? crumbleV(G, k) : 0;
            if (v >= CR_FALL) {
              var back = (v - CR_FALL) / (CR_BACK - CR_FALL);
              c.strokeStyle = P.crumbleInk; c.globalAlpha = 0.25 + back * 0.4; c.lineWidth = 1;
              c.setLineDash([3, 3]); c.strokeRect(X + 2.5, Y + 2.5, ts - 5, ts - 5); c.setLineDash([]); c.globalAlpha = 1;
            } else {
              var jx = v > 0 && !S.rm ? ((v >> 1) & 1 ? 1 : -1) * ts * 0.04 : 0;
              c.fillStyle = P.crumble; c.fillRect(X + jx, Y, ts + 0.5, ts + 0.5);
              c.fillStyle = P.crumbleInk; c.font = font(ts * 0.56, 700); c.globalAlpha = v > 0 ? 1 - v / CR_FALL * 0.6 : 1;
              c.fillText('%', X + jx + ts / 2, Y + ts / 2 + ts * 0.03); c.globalAlpha = 1;
            }
            break;
          }
          case T_GATEA: case T_GATEB: {
            var shut = G ? solid(G, x, y) : t === T_GATEA;
            var fill = t === T_GATEA ? P.gateA : P.gateB, ink = t === T_GATEA ? P.gateAInk : P.gateBInk;
            if (shut) { c.fillStyle = fill; c.fillRect(X, Y, ts + 0.5, ts + 0.5); c.fillStyle = ink; c.font = font(ts * 0.52, 700); c.fillText(t === T_GATEA ? 'A' : 'B', X + ts / 2, Y + ts / 2 + ts * 0.03); }
            else { c.strokeStyle = ink; c.globalAlpha = 0.45; c.lineWidth = 1; c.setLineDash([2, 3]); c.strokeRect(X + 1.5, Y + 1.5, ts - 3, ts - 3); c.setLineDash([]); c.globalAlpha = 1; }
            break;
          }
          case T_SWITCH: {
            var on = G ? G.gate === 1 : false;
            c.fillStyle = on ? P.swB : P.sw;
            rrect(c, X + ts * 0.2, Y + ts * 0.3, ts * 0.6, ts * 0.7, ts * 0.12); c.fill();
            c.fillStyle = P.bg; c.font = font(ts * 0.5, 800); c.fillText('!', X + ts / 2, Y + ts * 0.66);
            break;
          }
          case T_SPRING: {
            var sq = 0;
            if (G && S.springT[k] != null) { var dtk = tt - S.springT[k]; if (dtk >= 0 && dtk < 24) sq = 1 - dtk / 24; }
            c.fillStyle = P.springBg; c.fillRect(X + ts * 0.12, Y + ts * 0.82, ts * 0.76, ts * 0.18);
            var top = Y + ts * (0.42 + sq * 0.3);
            c.strokeStyle = P.spring; c.lineWidth = Math.max(1.5, ts * 0.07);
            c.beginPath(); c.moveTo(X + ts * 0.3, Y + ts * 0.82);
            var segs = 3, hgt = Y + ts * 0.82 - top - ts * 0.08;
            for (i = 1; i <= segs; i++) c.lineTo(X + ts * (i & 1 ? 0.7 : 0.3), Y + ts * 0.82 - hgt * i / segs);
            c.stroke();
            c.fillStyle = P.spring; rrect(c, X + ts * 0.1, top - ts * 0.04, ts * 0.8, ts * 0.14, ts * 0.06); c.fill();
            break;
          }
          case T_CHECK: {
            var act = G && G.check === k;
            c.fillStyle = P.flagOff; c.fillRect(X + ts * 0.3, Y + ts * 0.12, Math.max(1.5, ts * 0.07), ts * 0.88);
            c.fillStyle = act ? P.flag : P.flagOff;
            var wv = act && !S.rm ? Math.sin(ph * 6) * ts * 0.05 : 0;
            c.beginPath(); c.moveTo(X + ts * 0.36, Y + ts * 0.14); c.lineTo(X + ts * 0.82, Y + ts * 0.26 + wv); c.lineTo(X + ts * 0.36, Y + ts * 0.42); c.closePath(); c.fill();
            break;
          }
          case T_EXIT: drawLantern(c, X, Y, ts, G, ph); break;
          case T_CONVL: case T_CONVR: {
            var dir = t === T_CONVR ? 1 : -1, off = ((ph * K.conv * 0.5) % 1 + 1) % 1;
            c.fillStyle = P.beltInk; c.font = font(ts * 0.42, 800);
            c.save(); c.beginPath(); c.rect(X, Y, ts, ts * 0.32); c.clip();
            for (i = -1; i <= 1; i++) c.fillText(dir > 0 ? '›' : '‹', X + (i + 0.5 + dir * off) * ts * 0.5 + ts * 0.25, Y + ts * 0.16);
            c.restore();
            break;
          }
          case T_WINDL: case T_WINDR: {
            if ((x + y * 2) % 3) break;
            var dw = t === T_WINDR ? 1 : -1, u = ((ph * 1.4 + ((x * 7 + y * 3) % 10) / 10) % 1);
            c.fillStyle = P.windInk; c.globalAlpha = Math.sin(u * 3.1416) * 0.8;
            var wx = X + ts * (dw > 0 ? u : 1 - u), wy = Y + ts * 0.5;
            c.fillRect(wx - ts * 0.25, wy, ts * 0.5, Math.max(1, ts * 0.06));
            c.globalAlpha = 1;
            break;
          }
          case T_UP: {
            if ((x * 2 + y) % 3) break;
            var uu = ((ph * 1.6 + ((x * 5 + y * 11) % 10) / 10) % 1);
            c.fillStyle = P.upInk; c.globalAlpha = Math.sin(uu * 3.1416) * 0.8;
            c.fillRect(X + ts * 0.47, Y + ts * (1 - uu) - ts * 0.2, Math.max(1, ts * 0.06), ts * 0.4);
            c.globalAlpha = 1;
            break;
          }
          case T_TURRET: {
            var ex = 0;
            if (G) { var pp = G.p; ex = (pp.x + PW / 2) < x + 0.5 ? -1 : 1; }
            var cool = 0;
            if (G) { for (i = 0; i < G.en.length; i++) { var tf = G.en[i]; if (tf.k === 'turret' && tf.x0 === x && tf.y0 === y) { cool = tf.t; break; } } }
            var warm = cool > 130 ? (cool - 130) / 40 : 0;
            c.fillStyle = P.turretInk; c.globalAlpha = 0.55 + warm * 0.45;
            c.beginPath(); c.arc(X + ts * (0.5 + ex * 0.14), Y + ts * 0.5, ts * (0.12 + warm * 0.06), 0, 6.283); c.fill();
            c.globalAlpha = 1;
            break;
          }
        }
      }
    }
    // gems
    var have = S.gemHave || 0;
    for (i = 0; i < L.gems.length; i++) {
      if (G && (G.gems & (1 << i))) continue;
      var gm = L.gems[i];
      if (gm.x < x0 || gm.x > x1 || gm.y < y0 || gm.y > y1) continue;
      X = (gm.x + 0.5 - ox) * ts; Y = (gm.y + 0.5 - oy) * ts + (S.rm ? 0 : Math.sin(ph * 3 + i) * ts * 0.06);
      var r = ts * 0.3, ghost = have & (1 << i);
      c.beginPath(); c.moveTo(X, Y - r); c.lineTo(X + r * 0.8, Y); c.lineTo(X, Y + r); c.lineTo(X - r * 0.8, Y); c.closePath();
      if (ghost) { c.strokeStyle = P.gemGhost; c.lineWidth = 1.5; c.stroke(); }
      else { c.fillStyle = P.gemBg; c.fill(); c.strokeStyle = P.gem; c.lineWidth = Math.max(1.5, ts * 0.07); c.stroke(); }
    }
  }
  function drawLantern(c, X, Y, ts, G, ph) {
    var P = S.p, lit = G && G.done, locked = G && !G.bossDown;
    var cx = X + ts / 2, top = Y - ts * 0.15;
    if (!locked) {
      var gr = ts * (lit ? 1.4 : 0.85 + (S.rm ? 0 : Math.sin(ph * 2.4) * 0.06));
      c.fillStyle = P.glow; c.beginPath(); c.arc(cx, Y + ts * 0.45, gr, 0, 6.283); c.fill();
    }
    c.fillStyle = P.flagOff; c.fillRect(cx - ts * 0.04, top, ts * 0.08, ts * 0.2);
    c.fillStyle = locked ? P.flagOff : P.lanternBg;
    rrect(c, cx - ts * 0.3, Y + ts * 0.05, ts * 0.6, ts * 0.8, ts * 0.14); c.fill();
    c.strokeStyle = locked ? P.flagOff : P.lantern; c.lineWidth = Math.max(1.5, ts * 0.07);
    rrect(c, cx - ts * 0.3, Y + ts * 0.05, ts * 0.6, ts * 0.8, ts * 0.14); c.stroke();
    c.fillStyle = locked ? P.flagOff : P.lantern; c.font = font(ts * 0.5, 800);
    c.fillText(locked ? '·' : lit ? '*' : 'o', cx, Y + ts * 0.47);
    c.fillRect(cx - ts * 0.36, Y + ts * 0.86, ts * 0.72, Math.max(1.5, ts * 0.08));
  }
  function drawPlank(c, X, Y, W, ts, awake) {
    var P = S.p;
    c.fillStyle = P.plank; rrect(c, X, Y, W, ts * 0.42, ts * 0.1); c.fill();
    c.fillStyle = P.plankInk; c.font = font(ts * 0.42, 700);
    for (var i = 0; i < Math.round(W / ts); i++) c.fillText(awake ? '=' : '-', X + (i + 0.5) * ts, Y + ts * 0.22);
  }
  function eyes(c, X, Y, w, ts, dir, ink, blink) {
    c.fillStyle = ink;
    var ex = X + w / 2 + dir * w * 0.14, gap = w * 0.16, r = Math.max(1.2, ts * 0.055);
    if (blink) { c.fillRect(ex - gap - r, Y, r * 2, Math.max(1, r * 0.6)); c.fillRect(ex + gap - r, Y, r * 2, Math.max(1, r * 0.6)); return; }
    c.beginPath(); c.arc(ex - gap, Y, r, 0, 6.283); c.arc(ex + gap, Y, r, 0, 6.283); c.fill();
  }
  function drawFoe(c, f, X, Y, ts, tt) {
    var P = S.p, w = f.w * ts, h = f.h * ts;
    switch (f.k) {
      case 'walker': {
        var step = S.rm ? 0 : Math.sin(tt / TPS * 10 + f.x0) * ts * 0.03;
        c.fillStyle = P.walker; rrect(c, X, Y + step, w, h - step, h * 0.45); c.fill();
        c.strokeStyle = P.walkerInk; c.lineWidth = Math.max(1, ts * 0.05); rrect(c, X, Y + step, w, h - step, h * 0.45); c.stroke();
        c.fillStyle = P.walkerInk; c.font = font(ts * 0.34, 700); c.fillText('ww', X + w / 2, Y + h * 0.95);
        eyes(c, X, Y + h * 0.38, w, ts, f.dir, P.walkerInk, false);
        break;
      }
      case 'hopper': {
        var crouch = f.ground ? Math.min(1, f.t / 96) : 0, sqh = f.ground ? h * (1 - crouch * 0.18) : h * 1.08;
        c.fillStyle = P.hopper; rrect(c, X, Y + h - sqh, w, sqh, w * 0.4); c.fill();
        c.strokeStyle = P.hopperInk; c.lineWidth = Math.max(1, ts * 0.05); rrect(c, X, Y + h - sqh, w, sqh, w * 0.4); c.stroke();
        eyes(c, X, Y + h - sqh * 0.62, w, ts, f.dir, P.hopperInk, false);
        c.fillStyle = P.hopperInk; c.font = font(ts * 0.3, 700); c.fillText('^^', X + w / 2, Y + h * 0.98);
        break;
      }
      case 'flyer': case 'flyerv': {
        var flap = S.rm ? 0.5 : (Math.sin(tt / TPS * 18 + f.x0) + 1) / 2;
        c.fillStyle = P.flyerInk; c.font = font(ts * 0.5, 800);
        c.fillText(flap > 0.5 ? 'v' : '^', X - ts * 0.08, Y + h * 0.35); c.fillText(flap > 0.5 ? 'v' : '^', X + w + ts * 0.08, Y + h * 0.35);
        c.fillStyle = P.flyer; c.beginPath(); c.ellipse(X + w / 2, Y + h / 2, w / 2, h / 2, 0, 0, 6.283); c.fill();
        c.strokeStyle = P.flyerInk; c.lineWidth = Math.max(1, ts * 0.05); c.stroke();
        eyes(c, X, Y + h * 0.45, w, ts, f.dir, P.flyerInk, false);
        break;
      }
      case 'boss': {
        var hurt = f.inv > 0 && ((f.inv >> 3) & 1);
        var crouch2 = f.st === 0 ? Math.min(1, f.t / 60) * 0.08 : -0.04, bh = h * (1 - crouch2);
        c.globalAlpha = hurt ? 0.5 : 1;
        c.fillStyle = P.boss; rrect(c, X, Y + h - bh, w, bh, w * 0.28); c.fill();
        c.strokeStyle = P.bossInk; c.lineWidth = Math.max(1.5, ts * 0.08); rrect(c, X, Y + h - bh, w, bh, w * 0.28); c.stroke();
        c.fillStyle = P.bossInk; c.font = font(ts * 0.5, 800);
        c.fillText('/\\/\\', X + w / 2, Y + h - bh - ts * 0.08);
        eyes(c, X, Y + h - bh * 0.62, w, ts * 1.5, f.dir, P.bossInk, f.st === 0 && f.t < 8);
        c.font = font(ts * 0.38, 700); c.fillText('=====', X + w / 2, Y + h - bh * 0.22);
        // hit points: three pips above
        for (var hp = 0; hp < 3; hp++) {
          c.fillStyle = hp < f.hp ? P.bossInk : P.flagOff;
          c.fillRect(X + w / 2 + (hp - 1) * ts * 0.34 - ts * 0.1, Y + h - bh - ts * 0.5, ts * 0.2, ts * 0.1);
        }
        c.globalAlpha = 1;
        break;
      }
    }
  }
  function drawTibb(c, G, alpha, ox, oy, ts) {
    var p = G.p;
    if (p.dead) return;
    var X = (lerp(p.px, p.x, alpha) - ox) * ts, Y = (lerp(p.py, p.y, alpha) - oy) * ts;
    var blink = ((G.t + 40) % 260) < 7;
    drawTibbAt(c, X, Y, ts, p.face, S.sq, p.dashT > 0 ? 1 : p.slide ? 2 : 0, blink ? 0 : 1, p);
  }
  // Tibb: a small round lamp-keeper with a lantern on a stick. sq > 0 squashes, < 0 stretches.
  function drawTibbAt(c, X, Y, ts, face, sq, mode, open, p) {
    var P = S.p, w = PW * ts, h = PH * ts;
    var sx = 1 + (sq || 0) * 0.6, sy = 1 - (sq || 0);
    var bw = w * sx, bh = h * sy, bx = X + (w - bw) / 2, by = Y + h - bh;
    // lantern on a stick, behind
    var lx = bx + bw / 2 - face * bw * 0.62, ly = by - ts * 0.06;
    c.strokeStyle = P.tibbInk; c.lineWidth = Math.max(1, ts * 0.05);
    c.beginPath(); c.moveTo(bx + bw / 2 - face * bw * 0.2, by + bh * 0.45); c.lineTo(lx, ly); c.stroke();
    c.fillStyle = P.glow; c.beginPath(); c.arc(lx, ly + ts * 0.12, ts * 0.26, 0, 6.283); c.fill();
    c.fillStyle = P.lantern; rrect(c, lx - ts * 0.08, ly + ts * 0.02, ts * 0.16, ts * 0.2, ts * 0.04); c.fill();
    // body
    if (mode === 1) { c.globalAlpha = 0.35; c.fillStyle = P.tibb; rrect(c, bx - face * bw * 0.5, by, bw, bh, bw * 0.42); c.fill(); c.globalAlpha = 1; }
    c.fillStyle = P.tibb; rrect(c, bx, by, bw, bh, bw * 0.42); c.fill();
    c.strokeStyle = P.tibbInk; c.lineWidth = Math.max(1.2, ts * 0.06); rrect(c, bx, by, bw, bh, bw * 0.42); c.stroke();
    // hat brim + tip
    c.fillStyle = P.tibbInk;
    c.fillRect(bx + bw * 0.08, by + bh * 0.08, bw * 0.84, Math.max(1, ts * 0.05));
    tri(c, bx + bw * 0.25, by + bh * 0.1, bx + bw * (0.5 + face * 0.1), by - bh * 0.22, bx + bw * 0.75, by + bh * 0.1);
    // face
    eyes(c, bx, by + bh * 0.46, bw, ts, face, P.eye, !open);
    if (mode === 2) { c.fillStyle = P.tibbInk; c.font = font(ts * 0.3, 700); c.fillText(face > 0 ? '|' : '|', bx + (face > 0 ? bw + ts * 0.06 : -ts * 0.06), by + bh * 0.5); }
  }

  // ---------- play ----------
  function hueOf(ref) { return ref && ref.kind === 'pack' ? HUES[ref.wi % HUES.length] : 'teal'; }
  function setRenderLevel(L, hue) {
    S.RL = L; S.chunks = S.chunks || {};
    if (S.hueName !== hue) { S.hueName = hue; setPal(); }
    dropChunks();
  }
  function startLevel(ref, opts) {
    opts = opts || {};
    var L = ref.kind === 'pack' ? levelOf(ref) : ref.L;
    if (!L || L.err) { toast(L && L.err ? L.err : 'That level can’t be played.', 'error'); return; }
    S.ref = ref;
    S.demo = opts.demo ? decodeRoute(ref.route) : null; S.demoI = 0; S.script = null;
    S.G = newGame(L);
    S.gemHave = ref.kind === 'pack' && bestOf(ref.id) ? bestOf(ref.id).g : 0;
    setRenderLevel(L, hueOf(ref));
    S.springT = {};
    S.sq = 0; S.sqV = 0; S.shake = 0; S.flash = 0; S.acc = 0; S.last = 0; S.paused = false; S.card = null;
    S.keys = {}; S.ptrs = {}; S.latch = 0; S.padBits = 0; S.gpBits = 0;
    if (ref.kind === 'pack' && !S.demo) sset(K_LAST, ref.id);
    setView('play');
    camSnap();
    hideCard();
    S.tipUntil = ref.tip && !S.demo ? nowMs() + 5200 : 0;
    syncHud(true);
    syncPadBar();
    setBanner(S.demo ? 'Watching the lamp-keeper’s route — tap or press any key to stop' : ref.tip || '');
    drawScene(1);
    kick();
  }
  function restartLevel() { if (S.ref) startLevel(S.ref, { demo: !!S.demo }); }

  // camera: smooth follow with look-ahead, clamped to the level
  function camTarget(out) {
    var G = S.G, p = G.p, L = G.L, vw = S.cw / S.ts, vh = S.ch / S.ts;
    var tx = p.x + PW / 2 + S.look - vw / 2, ty = p.y + PH / 2 - vh * 0.56;
    out.x = L.w <= vw ? (L.w - vw) / 2 : Math.max(0, Math.min(L.w - vw, tx));
    out.y = L.h <= vh ? L.h - vh : Math.max(0, Math.min(L.h - vh, ty));       // short levels sit on the bottom, sky above
    return out;
  }
  var camT = { x: 0, y: 0 };
  function camSnap() { S.look = 0; camTarget(camT); S.cam.x = camT.x; S.cam.y = camT.y; }
  function camStep(dt) {
    var G = S.G, p = G.p, vw = S.cw / S.ts;
    var want = Math.max(-1, Math.min(1, p.vx / K.run)) * Math.min(3, vw * 0.14);
    S.look += (want - S.look) * Math.min(1, dt * 1.6);
    camTarget(camT);
    var kx = 1 - Math.exp(-dt * 7), ky = 1 - Math.exp(-dt * (p.ground || p.vy > 8 ? 6 : 2.6));
    S.cam.x += (camT.x - S.cam.x) * kx;
    S.cam.y += (camT.y - S.cam.y) * ky;
  }

  // input bits for this tick
  var KEYMAP = { ArrowLeft: IN_L, KeyA: IN_L, ArrowRight: IN_R, KeyD: IN_R, ArrowUp: IN_U | IN_J, KeyW: IN_U | IN_J, ArrowDown: IN_D, KeyS: IN_D,
    Space: IN_J, KeyZ: IN_J, KeyK: IN_J, KeyX: IN_X, KeyJ: IN_X, KeyC: IN_X, ShiftLeft: IN_X, ShiftRight: IN_X };
  function keyBits() { var b = 0; for (var k in S.keys) if (S.keys[k]) b |= KEYMAP[k] || 0; return b; }
  function inputBits() { return keyBits() | S.padBits | S.gpBits; }

  // gamepad (standard mapping)
  function readPad() {
    try {
      var list = navigator.getGamepads ? navigator.getGamepads() : null;
      if (!list) return null;
      for (var i = 0; i < list.length; i++) if (list[i] && list[i].connected) return list[i];
    } catch (e) {}
    return null;
  }
  function btn(p, i) { var b = p.buttons[i]; return !!(b && (b.pressed || b.value > 0.5)); }
  function pollPad() {
    var p = readPad();
    if (!p) { S.gpBits = 0; return; }
    var ax = p.axes[0] || 0, ay = p.axes[1] || 0, b = 0;
    if (ax < -0.4 || btn(p, 14)) b |= IN_L;
    if (ax > 0.4 || btn(p, 15)) b |= IN_R;
    if (ay < -0.5 || btn(p, 12)) b |= IN_U;
    if (ay > 0.5 || btn(p, 13)) b |= IN_D;
    if (btn(p, 0)) b |= IN_J;
    if (btn(p, 1) || btn(p, 2) || btn(p, 5) || btn(p, 7)) b |= IN_X;
    var st = btn(p, 9);
    if (st && !S.gpStart) { if (S.view === 'play') { if (S.paused) resume(); else pause(); } }
    S.gpStart = st;
    if (S.view === 'play' && S.paused && btn(p, 0) && !S.gpA) resume();
    S.gpA = btn(p, 0);
    if ((b & (IN_J | IN_X)) & ~S.gpBits) S.latch |= b & (IN_J | IN_X);
    S.gpBits = b;
  }

  function running() {
    return !!S && S.view === 'play' && !!S.G && !S.paused && !S.card && !document.hidden && !isMin();
  }
  function kick() { if (S && !S.raf && running()) { S.last = 0; S.raf = requestAnimationFrame(frame); } }
  function stopLoop() { if (S && S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; } }
  function frame(ts) {
    if (!S) return;
    S.raf = 0;
    if (!S.panel.isConnected) { teardown(); return; }
    if (!running()) { drawScene(1); return; }
    var dt = S.last ? Math.min(100, ts - S.last) : STEP_MS;
    S.last = ts;
    if (readPad() || S.gpBits) pollPad();
    S.acc += dt;
    var G = S.G, n = 0;
    while (S.acc >= STEP_MS && n < 12) {
      var bits;
      if (S.demo) bits = S.demoI < S.demo.length ? S.demo[S.demoI++] : 0;
      else if (S.script) { bits = S.scriptI < S.script.length ? S.script[S.scriptI++] : 0; }
      else { bits = inputBits() | S.latch; S.latch = 0; }
      step(G, bits);
      if (G.ev.length) handleEvents(G);
      S.acc -= STEP_MS; n++;
      if (G.done) break;
    }
    if (n >= 12) S.acc = 0;
    var sec = dt / 1000;
    // squash and stretch ease back (a soft spring)
    S.sqV += (-S.sq * 180 - S.sqV * 16) * sec; S.sq += S.sqV * sec;
    if (Math.abs(S.sq) < 0.002 && Math.abs(S.sqV) < 0.01) { S.sq = 0; S.sqV = 0; }
    if (S.shake > 0) S.shake = Math.max(0, S.shake - sec * 3.2);
    if (S.flash > 0) S.flash = Math.max(0, S.flash - sec * 2.5);
    trail(G);
    stepFx(sec);
    camStep(sec);
    drawScene(G.done ? 1 : S.acc / STEP_MS);
    syncHud(false);
    if (S.tipUntil && nowMs() > S.tipUntil) { S.tipUntil = 0; setBanner(''); }
    if (G.done) { finish(); return; }
    S.raf = requestAnimationFrame(frame);
  }
  // little touches that depend on the state, not on an event
  function trail(G) {
    var p = G.p;
    if (p.dead) return;
    if (p.dashT > 0 && (G.t & 1)) spawn(6, p.x + PW / 2, p.y + PH / 2, 0, 0, 0.25);
    if (p.slide && (G.t % 6) === 0) spawn(1, p.x + (p.wall > 0 ? PW : 0), p.y + PH * 0.7, -p.wall * 0.5, -0.4, 0.35);
    if (p.ground && Math.abs(p.vx) > K.run * 0.8 && (G.t % 14) === 0) spawn(1, p.x + PW / 2, p.y + PH, -p.vx * 0.06, -0.5, 0.3);
  }
  function addShake(a) { if (!S.rm) S.shake = Math.min(1.2, S.shake + a); }
  function handleEvents(G) {
    var p = G.p;
    for (var i = 0; i < G.ev.length; i++) {
      var e = G.ev[i];
      S.snd.ev(e.e, e.a);
      switch (e.e) {
        case EV.JUMP: S.sq = -0.22; S.sqV = 0; burst(1, e.x, e.y, 5, 1.6, 0.6, 0.35, 2); break;
        case EV.WALLJUMP: S.sq = -0.18; burst(1, e.x, e.y, 6, 1.8, 0.4, 0.35, 2); break;
        case EV.LAND: S.sq = Math.min(0.3, e.a / 60); S.sqV = 0; if (e.a > 9) burst(1, e.x, e.y, Math.min(10, Math.round(e.a / 3)), 2, 0.8, 0.4, 3); break;
        case EV.GEM: burst(2, e.x, e.y, 12, 4, 0, 0.6, 0); S.gemFlash = nowMs(); syncHud(true); say('Gem!'); break;
        case EV.STOMP: burst(3, e.x, e.y, 8, 4, 1, 0.5, 4); addShake(0.25); haptic(10); break;
        case EV.DIE: burst(3, e.x, e.y, 16, 6, 1, 0.7, 5); addShake(0.7); S.flash = 1; haptic(28); syncHud(true); break;
        case EV.SPRING: S.springT[e.a] = G.t; S.sq = -0.3; burst(4, e.x, e.y, 6, 2.5, 1, 0.4, 3); break;
        case EV.CHECK: burst(6, e.x, e.y, 10, 3, 1, 0.6, 2); say('Checkpoint'); break;
        case EV.DASH: addShake(0.12); break;
        case EV.SWITCH: burst(6, e.x, e.y, 6, 2, 0.5, 0.4, 0); haptic(6); break;
        case EV.CRUMBLE: burst(1, e.x, e.y + 0.4, 4, 1, 0, 0.5, 3); break;
        case EV.BOSSHIT: burst(3, e.x, e.y, 14, 6, 2, 0.7, 4); addShake(0.9); haptic(20); syncHud(true); break;
        case EV.BOSSDOWN: burst(5, e.x, e.y, 30, 7, 2, 1.1, 3); addShake(1.1); haptic(30); say('The lantern can be lit!'); syncHud(true); break;
        case EV.BOSSLAND: if (Math.abs(e.x - p.x) < 14) addShake(0.35); burst(1, e.x, e.y, 10, 3, 0.5, 0.5, 2); break;
        case EV.LOCKED: say('The lantern won’t light while the warden is awake.'); break;
        case EV.RESPAWN: burst(6, e.x, e.y, 8, 2, 0.5, 0.5, -1); break;
        case EV.FINISH: burst(5, e.x, e.y, 26, 5, 1.5, 1.2, 1); break;
      }
    }
  }
  function say(msg) { if (S.liveEl) S.liveEl.textContent = msg; if (msg && S.banner && !S.tipUntil && !S.demo) setBanner(msg, 1500); }
  function setBanner(msg, ms) {
    if (!S.banner) return;
    clearTimeout(S.bannerT);
    S.banner.textContent = msg || '';
    S.banner.classList.toggle('on', !!msg);
    if (msg && ms) S.bannerT = setTimeout(function () { if (S && !S.tipUntil) { S.banner.classList.remove('on'); } }, ms);
  }

  function pause() {
    if (!S || S.view !== 'play' || S.paused || S.card) return;
    S.paused = true; S.keys = {}; S.ptrs = {}; S.padBits = 0; syncPadUI();
    stopLoop();
    showCard('pause');
    syncHead();
  }
  function resume() {
    if (!S || !S.paused) return;
    S.paused = false;
    hideCard();
    syncHead();
    kick();
  }
  function finish() {
    stopLoop();
    var G = S.G, ref = S.ref, res = null;
    if (S.demo) { S.demo = null; showCard('demo-done'); return; }
    if (ref.kind === 'pack') {
      res = recordClear(data, ref.id, G.finishT, G.gems, nowS());
      persist();
    } else if (ref.kind === 'mine') {
      var m = mineById(ref.id);
      if (m) { m.best = m.best ? Math.min(m.best, G.finishT) : G.finishT; saveMine(); }
    }
    S.lastRes = res;
    haptic(16);
    showCard('done');
  }

  // ---------- HUD ----------
  function syncHud(force) {
    if (!S.hud || !S.G) return;
    var G = S.G, ref = S.ref, L = G.L;
    var tcs = Math.floor(G.t / 12);
    if (!force && tcs === S.hudT) return;
    S.hudT = tcs;
    S.hudTime.textContent = fmtTime(G.t, true);
    if (force) {
      var gems = '';
      for (var i = 0; i < L.gems.length; i++) gems += '<i class="' + (G.gems & (1 << i) ? 'on' : (S.gemHave & (1 << i)) ? 'had' : '') + '"></i>';
      S.hudGems.innerHTML = gems;
      S.hudDeaths.textContent = G.deaths ? '×' + G.deaths : '';
      S.hudName.innerHTML = '<b>' + esc(ref.kind === 'pack' ? ref.id : ref.kind === 'test' ? 'TEST' : 'MINE') + '</b> ' + esc(ref.name || L.name || 'Untitled');
      var boss = null;
      for (var j = 0; j < G.en.length; j++) if (G.en[j].k === 'boss') boss = G.en[j];
      S.hudBoss.textContent = boss && boss.alive ? '♥♥♥'.slice(0, boss.hp) + '♡♡♡'.slice(boss.hp) : '';
      S.hudBoss.title = boss && boss.alive ? (ref.boss || 'The warden') + ': ' + plural(boss.hp, 'bop') + ' to go' : '';
    }
  }

  // ---------- cards over the stage ----------
  function gemPips(mask, n, cls) {
    var s = '<span class="tw-pips' + (cls ? ' ' + cls : '') + '" aria-label="' + popcount(mask) + ' of ' + n + ' gems">';
    for (var i = 0; i < n; i++) s += '<i class="' + (mask & (1 << i) ? 'on' : '') + '"></i>';
    return s + '</span>';
  }
  function hideCard() { S.card = null; S.ovl.innerHTML = ''; S.ovl.hidden = true; S.stage.classList.remove('dim'); }
  function showCard(kind) {
    S.card = kind;
    var G = S.G, ref = S.ref, h = '', L = G ? G.L : null, isPack = ref && ref.kind === 'pack', isTest = ref && ref.kind === 'test';
    if (kind === 'pause') {
      h = '<div class="tw-ml">Paused</div><div class="tw-ct">' + esc(isPack ? ref.id + ' · ' + ref.name : ref.name || 'Untitled') + '</div>' +
        '<div class="tw-kv"><span><span class="tw-ml">Time</span><b>' + fmtTime(G.t) + '</b></span><span><span class="tw-ml">Gems</span>' + gemPips(G.gems, L.gems.length) + '</span>' +
        '<span><span class="tw-ml">Falls</span><b>' + G.deaths + '</b></span></div>' +
        '<div class="tw-btns"><button type="button" class="tw-go" data-act="resume">' + IC.play + 'Resume</button></div>' +
        '<div class="tw-btns"><button type="button" class="tw-b" data-act="restart">' + IC.restart + 'Restart</button>' +
        (isPack && ref.route ? '<button type="button" class="tw-b" data-act="demo">' + IC.eye + 'Watch a route</button>' : '') +
        '<button type="button" class="tw-b" data-act="' + (isTest ? 'to-edit' : 'to-map') + '">' + (isTest ? IC.edit + 'Editor' : IC.map + 'Levels') + '</button></div>' +
        optsHtml();
    } else if (kind === 'done') {
      var res = S.lastRes, b = isPack ? bestOf(ref.id) : null, next = isPack ? ref.idx + 1 : -1, hasNext = isPack && next < PACK.levels.length;
      var parTxt = isPack && ref.par ? (G.finishT < ref.par ? '<span class="tw-good">under par ' + fmtTime(ref.par) + '</span>' : G.finishT === ref.par ? '<span class="tw-good">right on par</span>' : 'par ' + fmtTime(ref.par)) : '';
      h = '<div class="tw-ml">' + (ref.boss ? 'Warden asleep · lantern lit' : 'Lantern lit') + '</div><div class="tw-ct">' + esc(isPack ? ref.id + ' · ' + ref.name : ref.name || 'Untitled') + '</div>' +
        '<div class="tw-big">' + fmtTime(G.finishT) + '</div>' +
        '<div class="tw-sub">' + (res && res.newBest && !res.first ? '<span class="tw-good">New best!</span> ' : '') +
        (b ? 'best ' + fmtTime(b.t) : '') + (parTxt ? (b ? ' · ' : '') + parTxt : '') + '</div>' +
        '<div class="tw-kv"><span><span class="tw-ml">Gems</span>' + gemPips(G.gems, L.gems.length) + '</span>' +
        (isPack ? '<span><span class="tw-ml">Found</span>' + gemPips(b ? b.g : G.gems, L.gems.length, 'had') + '</span>' : '') +
        '<span><span class="tw-ml">Falls</span><b>' + G.deaths + '</b></span></div>' +
        (res && res.newGems ? '<div class="tw-note">' + plural(popcount(res.newGems), 'new gem') + ' found.</div>' : '') +
        (isPack && ref.n === 8 && hasNext ? '<div class="tw-note">World ' + (ref.wi + 2) + ' is open: ' + esc(PACK.worlds[ref.wi + 1].name) + '.</div>' : '') +
        (isPack && !hasNext ? '<div class="tw-note">That’s every lantern in Tildewood. Thank you for playing!</div>' : '') +
        '<div class="tw-btns">' + (isTest ? '<button type="button" class="tw-go" data-act="to-edit">' + IC.edit + 'Back to the editor</button>'
          : hasNext ? '<button type="button" class="tw-go" data-act="next">Next · ' + esc(PACK.levels[next].id) + IC.right + '</button>'
          : '<button type="button" class="tw-go" data-act="to-map">' + IC.map + 'Levels</button>') + '</div>' +
        '<div class="tw-btns"><button type="button" class="tw-b" data-act="restart">' + IC.restart + 'Play again</button>' +
        (isTest || !hasNext ? '' : '<button type="button" class="tw-b" data-act="to-map">' + IC.map + 'Levels</button>') + '</div>';
    } else if (kind === 'demo-done') {
      h = '<div class="tw-ml">Route finished</div><div class="tw-ct">That’s one way through.</div>' +
        '<p>Gems are often off the quick path — look high, low and behind things.</p>' +
        '<div class="tw-btns"><button type="button" class="tw-go" data-act="restart">' + IC.play + 'Play it yourself</button></div>' +
        '<div class="tw-btns"><button type="button" class="tw-b" data-act="to-map">' + IC.map + 'Levels</button></div>';
    } else if (kind === 'help') {
      h = helpHtml() + '<div class="tw-btns"><button type="button" class="tw-go" data-act="close-help">Got it</button></div>';
    }
    S.ovl.innerHTML = '<div class="tw-card" role="dialog" aria-label="' + esc(kind) + '">' + h + '</div>';
    S.ovl.hidden = false;
    S.stage.classList.add('dim');
    var go = S.ovl.querySelector('.tw-go');
    if (go && !S.coarse) { try { go.focus({ preventScroll: true }); } catch (e) {} }
    drawScene(1);
  }
  function optsHtml() {
    return '<div class="tw-opts"><button type="button" class="tw-chip" data-act="sound" aria-pressed="' + S.snd.on + '">Sound</button>' +
      '<button type="button" class="tw-chip" data-act="touch" aria-pressed="' + S.touch + '">Touch buttons</button>' +
      (S.touch ? '<button type="button" class="tw-chip" data-act="lefty" aria-pressed="' + S.lefty + '">Left-handed</button>' : '') + '</div>';
  }
  function helpHtml() {
    return '<div class="tw-ml">How to play</div><div class="tw-ct">Light every lantern in Tildewood</div>' +
      '<p>Guide Tibb the lamp-keeper to the lantern <b>E</b> at the end of each level. Three gems hide in every level; your best time and every gem you’ve found are kept.</p>' +
      '<div class="tw-keys">' +
      '<div><b>← →</b> or <b>A D</b> run</div><div><b>Space</b>, <b>Z</b> or <b>↑</b> jump — hold for height</div>' +
      '<div><b>X</b> dash (Moonmoss Hollow) — aim with the arrows</div><div><b>↓ + jump</b> drop through a ledge</div>' +
      '<div><b>P</b> or <b>Esc</b> pause · <b>R</b> restart</div><div>Gamepads work too: stick, <b>A</b> jump, <b>B</b> dash</div></div>' +
      '<div class="tw-legend">' +
      '<span><code>=</code>ledge</span><span><code>^</code>spikes</span><span><code>%</code>crumbles</span><span><code>o</code>spring</span>' +
      '<span><code>›</code>wind</span><span><code>!</code>switch</span><span><code>A B</code>gates</span><span><code>C</code>checkpoint</span></div>' +
      '<p class="tw-note">Hug a wall to slide, then jump off it (from Cinder Quarry on). Bop creatures on the head; avoid their sides.</p>';
  }

  // ---------- views ----------
  function setView(v) {
    S.view = v;
    S.root.className = 'tw tw-v-' + v + (S.touch ? ' tw-touch' : '') + (S.lefty ? ' tw-lefty' : '');
    if (v !== 'play') { stopLoop(); hideCard(); setBanner(''); }
    if (v === 'map') { S.G = null; renderMap(); }
    syncHead();
    layout();
  }
  function syncHead() {
    if (!S || !S.head) return;
    var hb = S.head;
    hb.querySelector('[data-h="sound"]').innerHTML = S.snd.on ? IC.sndOn : IC.sndOff;
    hb.querySelector('[data-h="sound"]').setAttribute('aria-label', S.snd.on ? 'Sound on' : 'Sound off');
    hb.querySelector('[data-h="sound"]').title = S.snd.on ? 'Sound on' : 'Sound off';
    var pb = hb.querySelector('[data-h="pause"]');
    pb.hidden = S.view !== 'play';
    pb.innerHTML = S.paused ? IC.play : IC.pause;
    pb.setAttribute('aria-label', S.paused ? 'Resume' : 'Pause');
    pb.title = S.paused ? 'Resume (P)' : 'Pause (P)';
    hb.querySelector('[data-h="map"]').hidden = S.view === 'map';
  }
  function syncPadBar() {
    if (!S.padDash) return;
    var L = S.G ? S.G.L : null;
    S.padDash.hidden = !(L && L.dash);
  }

  // ---------- the level map ----------
  function renderMap() {
    if (!S || S.view !== 'map') return;
    if (!PACK) {
      S.map.innerHTML = '<div class="tw-empty">Loading the woods…</div>';
      ensurePack().then(function () { if (S && S.view === 'map') renderMap(); }, function () {
        if (S) S.map.innerHTML = '<div class="tw-empty">The level pack couldn’t load. Check your connection and reopen Tildewood.</div>';
      });
      return;
    }
    var lv = PACK.levels, cleared = 0, gems = 0, gemTot = 0, tot = 0, all = true, i;
    for (i = 0; i < lv.length; i++) {
      var b = bestOf(lv[i].id);
      gemTot += 3;
      if (b) { cleared++; gems += popcount(b.g); tot += b.t; } else all = false;
    }
    var nx = nextLevelIdx(), nref = lv[nx];
    var h = '<div class="tw-sum">' +
      '<div class="tw-stat"><span class="tw-ml">Lanterns</span><b>' + cleared + '<small>/' + lv.length + '</small></b></div>' +
      '<div class="tw-stat"><span class="tw-ml">Gems</span><b>' + gems + '<small>/' + gemTot + '</small></b></div>' +
      (all ? '<div class="tw-stat"><span class="tw-ml">All levels</span><b>' + fmtTime(tot, true) + '</b></div>' : '') +
      '<button type="button" class="tw-go" data-act="play" data-lv="' + nx + '">' + IC.play + (bestOf(nref.id) ? 'Play ' : cleared ? 'Continue · ' : 'Start · ') + esc(nref.id) + '</button></div>';
    PACK.worlds.forEach(function (w, wi) {
      var hue = HUES[wi % HUES.length], wc = 0, wg = 0, first = -1, cells = '';
      for (var j = 0; j < lv.length; j++) {
        var l = lv[j];
        if (l.wi !== wi) continue;
        if (first < 0) first = j;
        var bb = bestOf(l.id), open = unlocked(j);
        if (bb) { wc++; wg += popcount(bb.g); }
        cells += '<button type="button" class="tw-lv' + (bb ? ' clear' : '') + (open ? '' : ' locked') + (j === nx ? ' next' : '') + '" data-lv="' + j + '"' +
          ' aria-label="' + esc(l.id + ' ' + l.name + (bb ? ', cleared in ' + fmtTime(bb.t) + ', ' + popcount(bb.g) + ' of 3 gems' : open ? '' : ', locked')) + '">' +
          '<span class="tw-n">' + l.n + '</span>' + (open ? gemPips(bb ? bb.g : 0, 3) : '<span class="tw-lk">' + IC.lock + '</span>') +
          '<span class="tw-nm">' + esc(l.name) + '</span><span class="tw-t">' + (bb ? fmtTime(bb.t, true) : open ? '—' : '') + '</span></button>';
      }
      var wopen = first >= 0 && unlocked(first);
      h += '<section class="tw-world' + (wopen ? '' : ' shut') + '" data-hue="' + hue + '">' +
        '<header><span class="tw-ml">World ' + (wi + 1) + '</span><b>' + esc(w.name) + '</b><span class="tw-wsum">' + wc + '/8 · ' + wg + '/24 gems</span></header>' +
        '<p>' + esc(w.blurb) + '</p><div class="tw-grid">' + cells + '</div></section>';
    });
    // your own levels
    h += '<section class="tw-mine"><header><span class="tw-ml">My levels</span><b>Workshop</b>' +
      '<span class="tw-hbtns"><button type="button" class="tw-b sm" data-act="import">Import code</button><button type="button" class="tw-b sm" data-act="build">' + IC.edit + 'Editor</button></span></header>';
    if (!S.mine.length) {
      h += '<div class="tw-empty">Build your own level: paint ground, drop a start <code>S</code> and a lantern <code>E</code>, check that it can be finished, then share it as a short code.</div>';
    } else {
      h += '<ul class="tw-list">';
      S.mine.forEach(function (m) {
        h += '<li data-id="' + esc(m.id) + '"><span class="tw-mn"><b>' + esc(m.name || 'Untitled') + '</b><small>' + m.rows[0].length + '×' + m.rows.length +
          (m.best ? ' · best ' + fmtTime(m.best, true) : '') + '</small></span>' +
          '<button type="button" class="tw-ib" data-act="m-play" title="Play" aria-label="Play">' + IC.play + '</button>' +
          '<button type="button" class="tw-ib" data-act="m-edit" title="Edit" aria-label="Edit">' + IC.edit + '</button>' +
          '<button type="button" class="tw-ib" data-act="m-share" title="Share code" aria-label="Share code">' + IC.share + '</button>' +
          '<button type="button" class="tw-ib" data-act="m-del" title="Delete" aria-label="Delete">' + IC.trash + '</button></li>';
      });
      h += '</ul>';
    }
    h += '</section><div class="tw-foot">' + (S.coarse ? 'Tap a level to play.' : 'Arrows / WASD run · Space jump · X dash · P pause') + '</div>';
    var st = S.map.scrollTop;
    S.map.innerHTML = h;
    S.map.scrollTop = st;
  }
  function playIdx(i, demo) {
    if (!PACK || !PACK.levels[i]) return;
    if (!unlocked(i)) {
      var need = [];
      for (var j = 0; j < i && need.length < 3; j++) if (!bestOf(PACK.levels[j].id)) need.push(PACK.levels[j].id);
      toast('Light ' + need.join(', ') + ' first — you may skip ' + SKIP + ' at a time.');
      return;
    }
    S.snd.ensure();
    startLevel(PACK.levels[i], { demo: demo });
  }

  // ---------- sheets (share / import / confirm) ----------
  function openSheet(kind, arg) {
    S.sheetKind = kind;
    var h = '';
    if (kind === 'share') {
      h = '<div class="tw-ml">Share code</div><div class="tw-ct">' + esc(arg.name || 'Untitled') + '</div>' +
        '<textarea class="tw-code" readonly rows="4" spellcheck="false">' + esc(arg.code) + '</textarea>' +
        '<p class="tw-note">Anyone with Tildewood can paste it under My levels → Import code.</p>' +
        '<div class="tw-btns"><button type="button" class="tw-go" data-act="copy">Copy code</button><button type="button" class="tw-b" data-act="sheet-x">Done</button></div>';
    } else if (kind === 'help') {
      h = helpHtml() + (S.view === 'edit' ? '<div class="tw-ml">Editor</div><p>Pick a tile or creature and paint on the grid; drag to paint lines. Two fingers, the hand, a right-drag or Space + drag move the view; pinch, Ctrl + wheel or + − zoom. <b>Check</b> finds where Tibb can stand and whether the lantern can be reached; <b>Test</b> plays it at once.</p>' +
        '<p class="tw-note">Planks <code>M</code> ride rails: <code>-</code> beside them slides, <code>:</code> above or below lifts. Gates <code>A</code> are shut until a switch <code>!</code> is touched; <code>B</code> the other way round.</p>' : '') +
        '<div class="tw-btns"><button type="button" class="tw-go" data-act="sheet-x">Got it</button></div>';
    } else if (kind === 'import') {
      h = '<div class="tw-ml">Import a level</div><div class="tw-ct">Paste a share code</div>' +
        '<textarea class="tw-code" rows="4" spellcheck="false" placeholder="TW1:…"></textarea><div class="tw-err" aria-live="polite"></div>' +
        '<div class="tw-btns"><button type="button" class="tw-go" data-act="do-import">Open in the editor</button><button type="button" class="tw-b" data-act="sheet-x">Cancel</button></div>';
    }
    S.sheet.innerHTML = '<div class="tw-card" role="dialog" aria-label="' + esc(kind) + '">' + h + '</div>';
    S.sheet.hidden = false;
    var ta = S.sheet.querySelector('textarea');
    if (ta) { try { ta.focus({ preventScroll: true }); if (kind === 'share') ta.select(); } catch (e) {} }
  }
  function closeSheet() { if (!S.sheetKind) return false; S.sheetKind = null; S.sheet.hidden = true; S.sheet.innerHTML = ''; return true; }
  function copyText(t) {
    function fallback() {
      var ta = S.sheet.querySelector('textarea');
      if (ta) { try { ta.select(); document.execCommand('copy'); toast('Copied'); } catch (e) { toast('Select the code and copy it'); } }
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { toast('Copied'); }, fallback);
      else fallback();
    } catch (e) { fallback(); }
  }

  // ---------- the editor ----------
  var TOOLS = [
    ['#', 'Ground'], ['=', 'Ledge'], ['^', 'Spikes'], ['v', 'Spikes ↓'], ['%', 'Crumble'], ['{', 'Belt ←'], ['}', 'Belt →'],
    ['o', 'Spring'], ['M', 'Plank'], ['-', 'Rail ↔'], [':', 'Rail ↕'], ['<', 'Wind ←'], ['>', 'Wind →'], ['u', 'Updraft'],
    ['!', 'Switch'], ['A', 'Gate A'], ['B', 'Gate B'], ['*', 'Gem'], ['C', 'Flag'], ['S', 'Start'], ['E', 'Lantern'],
    ['w', 'Walker'], ['h', 'Hopper'], ['f', 'Flyer ↔'], ['F', 'Flyer ↕'], ['t', 'Turret'], ['X', 'Warden'], ['"', 'Grass'], ['.', 'Eraser']
  ];
  var TOOL_GLYPH = { '<': '‹', '>': '›', '{': '‹#', '}': '#›', '.': '×', 'M': '==', 'v': 'v' };
  function starterRows(w, h) {
    var rows = [];
    for (var y = 0; y < h; y++) rows.push(y >= h - 2 ? '#'.repeat(w) : '.'.repeat(w));
    rows[h - 3] = '..S' + '.'.repeat(w - 7) + 'E...';
    return rows;
  }
  function edFrom(rows, flags, name, id) {
    return { rows: rows.map(function (r) { return r.split(''); }), w: rows[0].length, h: rows.length, flags: cleanFlags(flags || ''), name: name || '',
      id: id || null, tool: '#', undo: [], redo: [], dirty: false, L: null, parsed: false, err: '', reach: null, x: 0, y: 0, z: 0, foes: null };
  }
  function edRows() { return S.ed.rows.map(function (r) { return r.join(''); }); }
  function edLevel() {
    var ed = S.ed;
    if (!ed.parsed) {
      var L = parseLevel({ rows: edRows(), flags: ed.flags, name: ed.name });
      ed.parsed = true;
      if (L.err) ed.err = L.err;
      else {
        ed.err = ''; ed.L = L;
        ed.foes = L.enemies.filter(function (e) { return e.k !== 'turret'; }).map(function (e) { return makeFoe(L, e); });
      }
    }
    return ed.L;
  }
  function saveDraft() {
    if (!S || !S.ed) return;
    clearTimeout(S.draftT); S.draftT = 0;
    var ed = S.ed;
    sset(K_DRAFT, JSON.stringify({ rows: edRows(), flags: ed.flags, name: ed.name, id: ed.id, dirty: ed.dirty }));
  }
  function draftSoon() { if (S.draftT) clearTimeout(S.draftT); S.draftT = setTimeout(saveDraft, 500); }
  function openEditor(src) {
    var d = src || readJSON(K_DRAFT, null), ed;
    if (d && Array.isArray(d.rows) && d.rows.length && !parseLevel({ rows: d.rows }).err) ed = edFrom(d.rows, d.flags, d.name, d.id), ed.dirty = !!d.dirty;
    else ed = edFrom(starterRows(40, 12), '', '', null);
    if (src && src.fresh) ed.dirty = true;
    S.ed = ed;
    setView('edit');
    edLevel();
    setRenderLevel(ed.L, 'teal');
    edFit();
    edSyncBar();
    edMsg(ed.L && !ed.dirty && !ed.id ? 'Pick a tool below and paint on the grid. Two fingers (or the hand) move the view.' : '');
    draftSoon();
    edDraw();
  }
  function leaveEditor() {
    var ed = S.ed;
    if (ed && ed.dirty) saveToMine(true);
    saveDraft();
    setView('map');
  }
  function edFit() {
    var ed = S.ed, z = Math.floor(Math.min(S.cw / (ed.w + 1), S.ch / (ed.h + 1)));
    ed.z = Math.max(10, Math.min(40, z));
    if (ed.z * ed.w > S.cw) ed.z = Math.max(ed.z, Math.min(28, Math.floor(S.ch / (ed.h + 1))));
    S.ts = ed.z; dropChunks();
    var vw = S.cw / ed.z, vh = S.ch / ed.z;
    ed.x = ed.w <= vw ? (ed.w - vw) / 2 : (S.ed.L && S.ed.L.start ? Math.max(-1, Math.min(ed.w + 1 - vw, S.ed.L.start.x - 3)) : -0.5);
    ed.y = ed.h <= vh ? (ed.h - vh) / 2 : ed.h + 0.5 - vh;
  }
  function edClampView() {
    var ed = S.ed, vw = S.cw / ed.z, vh = S.ch / ed.z;
    ed.x = Math.max(-vw * 0.5, Math.min(ed.w - vw * 0.5, ed.x));
    ed.y = Math.max(-vh * 0.5, Math.min(ed.h - vh * 0.5, ed.y));
  }
  function edZoom(z, ax, ay) {
    var ed = S.ed;
    z = Math.max(10, Math.min(48, Math.round(z)));
    if (z === ed.z) return;
    if (ax == null) { ax = S.cw / 2; ay = S.ch / 2; }
    var wx = ed.x + ax / ed.z, wy = ed.y + ay / ed.z;
    ed.z = z; S.ts = z; dropChunks();
    ed.x = wx - ax / z; ed.y = wy - ay / z;
    edClampView();
    edDraw();
  }
  function edDraw() {
    if (!S || S.view !== 'edit' || S.edRaf) return;
    S.edRaf = requestAnimationFrame(function () {
      if (!S) return;
      S.edRaf = 0;
      if (S.view !== 'edit' || isMin()) return;
      var L = edLevel();
      if (L && S.RL !== L) S.RL = L;
      S.ts = S.ed.z;
      drawScene(1);
    });
  }
  function edSnapshot() {
    var ed = S.ed;
    ed.undo.push({ rows: edRows(), w: ed.w, h: ed.h });
    if (ed.undo.length > 80) ed.undo.shift();
    ed.redo.length = 0;
  }
  function edRestore(st) {
    var ed = S.ed;
    ed.rows = st.rows.map(function (r) { return r.split(''); });
    ed.w = st.w; ed.h = st.h;
    edChanged(true);
  }
  function edChanged(all) {
    var ed = S.ed;
    ed.parsed = false; ed.dirty = true; ed.reach = null;
    if (all) dropChunks();
    edLevel();
    if (ed.L) S.RL = ed.L;
    edSyncBar();
    draftSoon();
    edDraw();
  }
  function edUndo() { var ed = S.ed; if (!ed.undo.length) return; ed.redo.push({ rows: edRows(), w: ed.w, h: ed.h }); edRestore(ed.undo.pop()); }
  function edRedo() { var ed = S.ed; if (!ed.redo.length) return; ed.undo.push({ rows: edRows(), w: ed.w, h: ed.h }); edRestore(ed.redo.pop()); }
  function edCount(ch) { var n = 0; S.ed.rows.forEach(function (r) { r.forEach(function (c) { if (c === ch) n++; }); }); return n; }
  function edPaint(x, y) {
    var ed = S.ed, ch = ed.tool;
    if (x < 0 || y < 0 || x >= ed.w || y >= ed.h) return false;
    if (ed.rows[y][x] === ch) return false;
    if (ch === '*' && edCount('*') >= 31) { if (!S.gemWarned) toast('At most 31 gems in a level.'); S.gemWarned = true; return false; }
    if (ch === 'S' || ch === 'X') {       // only one of each: move it
      for (var yy = 0; yy < ed.h; yy++) for (var xx = 0; xx < ed.w; xx++) if (ed.rows[yy][xx] === ch) { ed.rows[yy][xx] = '.'; dirtyChunkAt(xx, yy); dirtyChunkAt(xx, yy + 1); }
    }
    ed.rows[y][x] = ch;
    dirtyChunkAt(x, y); dirtyChunkAt(x, y + 1);
    return true;
  }
  function edLine(x0, y0, x1, y1) {
    var dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx + dy, any = false, n = 0;
    while (n++ < 600) {
      if (edPaint(x0, y0)) any = true;
      if (x0 === x1 && y0 === y1) break;
      var e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
    return any;
  }
  function edResize(dw, dh) {
    var ed = S.ed, nw = Math.max(ED_MIN_W, Math.min(MAX_W, ed.w + dw)), nh = Math.max(ED_MIN_H, Math.min(MAX_H, ed.h + dh));
    if (nw === ed.w && nh === ed.h) return;
    edSnapshot();
    var rows = ed.rows;
    // height grows and shrinks at the top (the ground stays put); width at the right
    if (nh > ed.h) for (var i = 0; i < nh - ed.h; i++) rows.unshift(Array(ed.w).fill('.'));
    else rows.splice(0, ed.h - nh);
    rows.forEach(function (r) { if (nw > r.length) { while (r.length < nw) r.push('.'); } else r.length = nw; });
    ed.y += nh - ed.h;
    ed.w = nw; ed.h = nh;
    edChanged(true);
  }
  function edMsg(html, kind) {
    if (!S.edMsgEl) return;
    S.edMsgEl.innerHTML = html || '';
    S.edMsgEl.className = 'tw-edmsg' + (kind ? ' ' + kind : '');
  }
  function edSyncBar() {
    var ed = S.ed;
    if (!ed || !S.edTop) return;
    var nm = S.edTop.querySelector('.tw-edname');
    if (nm && document.activeElement !== nm) nm.value = ed.name;
    Array.prototype.forEach.call(S.edTop.querySelectorAll('[data-flag]'), function (b) { b.setAttribute('aria-pressed', ed.flags.indexOf(b.getAttribute('data-flag')) >= 0); });
    S.edTop.querySelector('.tw-szw').textContent = ed.w;
    S.edTop.querySelector('.tw-szh').textContent = ed.h;
    Array.prototype.forEach.call(S.tools.querySelectorAll('[data-tool]'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-tool') === ed.tool && !S.hand); });
    S.edBar.querySelector('[data-act="ed-undo"]').disabled = !ed.undo.length;
    S.edBar.querySelector('[data-act="ed-redo"]').disabled = !ed.redo.length;
    S.edBar.querySelector('[data-act="ed-hand"]').setAttribute('aria-pressed', !!S.hand);
    if (ed.err) edMsg(esc(ed.err), 'bad');
  }
  function edCheck() {
    var ed = S.ed, L = edLevel(), bad = ed.err || (L ? basicCheck(L) : 'The level is empty.');
    if (bad) { edMsg(esc(bad), 'bad'); return; }
    edMsg('Checking…');
    setTimeout(function () {
      if (!S || S.ed !== ed) return;
      var R = reach(L, { full: true }), g = popcount(R.gems);
      ed.reach = R.cells;
      if (R.ok) edMsg('<b>✓ The lantern can be reached.</b> ' + (L.gems.length ? g + ' of ' + L.gems.length + ' gems reachable. ' : '') + (L.boss >= 0 ? 'Remember: the warden must be bopped three times. ' : '') + 'Tinted cells show where Tibb can stand.', 'good');
      else edMsg('<b>Tibb can’t reach the lantern yet.</b> The tinted cells show where Tibb can stand — bridge the gap from there.', 'bad');
      edDraw();
    }, 30);
  }
  function edTest() {
    var ed = S.ed, L = edLevel(), bad = ed.err || (L ? basicCheck(L) : 'The level is empty.');
    if (bad) { edMsg(esc(bad), 'bad'); toast(bad, 'error'); return; }
    saveDraft();
    S.snd.ensure();
    startLevel({ kind: 'test', name: ed.name || 'Untitled', L: parseLevel({ rows: edRows(), flags: ed.flags, name: ed.name }), tip: '' });
  }
  function saveToMine(quiet) {
    var ed = S.ed, rows = edRows();
    if (ed.err) { if (!quiet) toast(ed.err, 'error'); return; }
    var m = ed.id ? mineById(ed.id) : null;
    if (!m) {
      if (S.mine.length >= MINE_MAX) { toast('My levels is full (' + MINE_MAX + '). Delete one first.', 'error'); return; }
      m = { id: 'm' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36) };
      S.mine.unshift(m);
      ed.id = m.id;
    }
    if (m.rows && m.rows.join('|') !== rows.join('|')) delete m.best;
    m.rows = rows; m.flags = ed.flags; m.name = cleanName(ed.name) || 'Untitled'; m.at = nowS();
    saveMine();
    ed.dirty = false;
    saveDraft();
    toast(quiet ? 'Saved to My levels' : 'Saved');
  }
  function shareRows(rows, flags, name) {
    var code = encodeCode({ rows: rows, flags: flags, name: name });
    openSheet('share', { code: code, name: name });
  }
  function doImport() {
    var ta = S.sheet.querySelector('textarea'), er = S.sheet.querySelector('.tw-err');
    var r = decodeCode(ta ? ta.value : '');
    if (r.err) { if (er) er.textContent = r.err; return; }
    var L = parseLevel({ rows: r.rows, flags: r.flags });
    if (L.err) { if (er) er.textContent = L.err; return; }
    closeSheet();
    if (S.ed && S.ed.dirty) saveToMine(true);
    openEditor({ rows: r.rows, flags: r.flags, name: r.name || 'Imported level', id: null, fresh: true });
    edMsg('Imported “' + esc(r.name || 'a level') + '”. Test it, or save it to My levels.', 'good');
  }
  // overlay in edit mode: grid, creatures, start, reach tint, bounds
  function drawEditorOver(c, L, ox, oy, ts, x0, y0, x1, y1) {
    var P = S.p, ed = S.ed, x, y, i;
    if (ed.reach && L) {
      c.fillStyle = P.reach;
      for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) if (ed.reach[y * L.w + x]) c.fillRect((x - ox) * ts, (y - oy) * ts, ts, ts);
    }
    if (ts >= 12) {
      c.fillStyle = P.grid;
      for (x = Math.max(0, x0); x <= Math.min(ed.w, x1 + 1); x++) c.fillRect(Math.round((x - ox) * ts), (Math.max(0, y0) - oy) * ts, 1, (Math.min(ed.h, y1 + 1) - Math.max(0, y0)) * ts);
      for (y = Math.max(0, y0); y <= Math.min(ed.h, y1 + 1); y++) c.fillRect((Math.max(0, x0) - ox) * ts, Math.round((y - oy) * ts), (Math.min(ed.w, x1 + 1) - Math.max(0, x0)) * ts, 1);
    }
    c.strokeStyle = P.muted; c.lineWidth = 1;
    c.strokeRect(Math.round(-ox * ts) - 0.5, Math.round(-oy * ts) - 0.5, ed.w * ts + 1, ed.h * ts + 1);
    if (L) {
      for (i = 0; i < L.plats.length; i++) { var q = L.plats[i]; drawPlank(c, (q.x - ox) * ts, (q.y - oy) * ts, q.len * ts, ts, true); }
      if (ed.foes) for (i = 0; i < ed.foes.length; i++) { var f = ed.foes[i]; drawFoe(c, f, (f.x - ox) * ts, (f.y - oy) * ts, ts, 0); }
      if (L.start) drawTibbAt(c, (L.start.x + (1 - PW) / 2 - ox) * ts, (L.start.y + 1 - PH - oy) * ts, ts, 1, 0, 0, 1);
    }
    if (S.edHover && !S.coarse) {
      c.strokeStyle = P.accent; c.lineWidth = 1.5;
      c.strokeRect((S.edHover[0] - ox) * ts + 0.75, (S.edHover[1] - oy) * ts + 0.75, ts - 1.5, ts - 1.5);
    }
  }

  // ---------- layout ----------
  function layout() {
    if (!S || isMin()) return;
    var vw = window.innerWidth || 800, vh = window.innerHeight || 600, vv = window.visualViewport;
    if (vv && vv.height && vv.scale <= 1.01) vh = Math.min(vh, vv.height);
    var phone = vw <= 560, solo = S.panel.classList.contains('cade-solo-panel');
    S.coarse = coarse();
    var head = S.panel.querySelector('.cade-panel-head'), hh = head ? head.offsetHeight : 40;
    var r = S.panel.getBoundingClientRect(), top = solo ? 0 : Math.min(Math.max(0, r.top), 140);
    var room = vh - top - hh - (phone ? 18 : 26);
    S.map.style.maxHeight = Math.max(260, room) + 'px';
    if (S.view === 'map') return;
    var cw = Math.floor(S.root.clientWidth || (phone ? vw - 44 : 760));
    var other = 0;
    Array.prototype.forEach.call(S.root.children, function (el) {
      if (el === S.stage || el === S.sheet || el === S.liveEl || el === S.map) return;
      if (getComputedStyle(el).display === 'none') return;
      other += el.offsetHeight + 6;
    });
    var avail = room - other, ts;
    var ch = phone || solo ? avail : Math.min(avail, Math.round(cw * 0.62));
    if (S.view === 'edit') ts = S.ed ? S.ed.z || 24 : 24;
    else {
      ts = phone ? Math.max(20, Math.min(30, Math.floor(cw / 13.5))) : Math.max(20, Math.min(38, Math.round(Math.min(cw / 24, ch / 14))));
      // a short level gets a shorter stage (no tall empty sky); tall ones use all the room
      var LL = S.G ? S.G.L : null;
      if (LL && !solo) ch = Math.min(ch, Math.max(phone ? 300 : 260, (LL.h + 3) * ts));
    }
    ch = Math.max(200, Math.floor(ch));
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var changed = cw !== S.cw || ch !== S.ch || dpr !== S.dpr;
    S.cw = cw; S.ch = ch; S.dpr = dpr;
    S.stage.style.height = ch + 'px';
    if (S.cv.width !== Math.round(cw * dpr) || S.cv.height !== Math.round(ch * dpr)) { S.cv.width = Math.round(cw * dpr); S.cv.height = Math.round(ch * dpr); }
    S.cv.style.width = cw + 'px'; S.cv.style.height = ch + 'px';
    if (ts !== S.ts || changed) { S.ts = ts; dropChunks(); }
    if (S.view === 'play' && S.G) { camSnap(); }
  }
  function refit() {
    if (!S || isMin()) return;
    layout();
    if (S.view === 'play' && S.G) drawScene(1);
    else if (S.view === 'edit') { edClampView(); edDraw(); }
  }

  // ---------- open / close ----------
  function teardown() {
    if (!S) return;
    var s = S;
    try { if (s.ed) saveDraft(); } catch (e) {}
    S = null;
    if (s.raf) cancelAnimationFrame(s.raf);
    if (s.edRaf) cancelAnimationFrame(s.edRaf);
    clearTimeout(s.resizeT); clearTimeout(s.bannerT); clearTimeout(s.draftT); clearInterval(s.gpT);
    document.removeEventListener('keydown', s.onKey, true);
    document.removeEventListener('keyup', s.onKeyUp, true);
    document.removeEventListener('visibilitychange', s.onVis);
    window.removeEventListener('blur', s.onBlur);
    window.removeEventListener('resize', s.onResize);
    window.removeEventListener('pagehide', s.onHide);
    window.removeEventListener('gamepadconnected', s.onPad);
    if (window.visualViewport) window.visualViewport.removeEventListener('resize', s.onResize);
    if (s.themeObs) s.themeObs.disconnect();
    s.snd.close();
    Object.keys(s.chunks || {}).forEach(function (k) { var cv = s.chunks[k].cv; cv.width = 0; cv.height = 0; });
    s.chunks = {};
    s.cv.width = 0; s.cv.height = 0;
  }
  function closePanel() {
    var p = document.getElementById(PANEL_ID);
    teardown();
    if (p) p.remove();
    try { if (!coarse()) Cade.editor.focus(); } catch (e) {}
  }

  function padHtml() {
    return '<div class="tw-stick" data-z="stick" aria-label="Move: slide left and right, up and down to aim the dash">' +
      '<span class="tw-a l">' + IC.left + '</span><span class="tw-a r">' + IC.right + '</span><span class="tw-a u"></span><span class="tw-a d"></span></div>' +
      '<div class="tw-acts"><button type="button" class="tw-pb tw-dash" data-z="X" aria-label="Dash">Dash</button>' +
      '<button type="button" class="tw-pb tw-jump" data-z="J" aria-label="Jump">Jump</button></div>';
  }
  function edTopHtml() {
    return '<input class="tw-edname" type="text" maxlength="40" placeholder="Untitled level" aria-label="Level name" autocomplete="off" spellcheck="false">' +
      '<div class="tw-flags" role="group" aria-label="Abilities"><button type="button" class="tw-chip" data-flag="w" title="Wall jump">Wall jump</button>' +
      '<button type="button" class="tw-chip" data-flag="d" title="Dash">Dash</button><button type="button" class="tw-chip" data-flag="g" title="Low gravity">Moon</button></div>' +
      '<div class="tw-size"><span class="tw-ml">W</span><button type="button" class="tw-ib sm" data-sz="w-" aria-label="Narrower">' + IC.minus + '</button><span class="tw-szw tw-num"></span>' +
      '<button type="button" class="tw-ib sm" data-sz="w+" aria-label="Wider">' + IC.plus + '</button>' +
      '<span class="tw-ml">H</span><button type="button" class="tw-ib sm" data-sz="h-" aria-label="Shorter">' + IC.minus + '</button><span class="tw-szh tw-num"></span>' +
      '<button type="button" class="tw-ib sm" data-sz="h+" aria-label="Taller">' + IC.plus + '</button></div>';
  }
  function toolsHtml() {
    return TOOLS.map(function (t) {
      return '<button type="button" class="tw-tool" data-tool="' + esc(t[0]) + '" title="' + esc(t[1]) + ' (' + esc(t[0]) + ')"><code>' + esc(TOOL_GLYPH[t[0]] || t[0]) + '</code><span>' + esc(t[1]) + '</span></button>';
    }).join('');
  }
  function edBarHtml() {
    return '<button type="button" class="tw-ib" data-act="ed-undo" title="Undo" aria-label="Undo">' + IC.undo + '</button>' +
      '<button type="button" class="tw-ib" data-act="ed-redo" title="Redo" aria-label="Redo">' + IC.redo + '</button>' +
      '<button type="button" class="tw-ib" data-act="ed-hand" title="Move the view" aria-label="Move the view">' + IC.hand + '</button>' +
      '<button type="button" class="tw-ib" data-act="ed-fit" title="Fit the level" aria-label="Fit the level">' + IC.fit + '</button>' +
      '<span class="tw-sp"></span>' +
      '<button type="button" class="tw-b" data-act="ed-check">' + IC.check + 'Check</button>' +
      '<button type="button" class="tw-b" data-act="ed-share">' + IC.share + '<span class="tw-hide-sm">Share</span></button>' +
      '<button type="button" class="tw-b" data-act="ed-save">Save</button>' +
      '<button type="button" class="tw-go" data-act="ed-test">' + IC.play + 'Test</button>';
  }

  function open() {
    Cade.closeAllMenus();
    var ex = document.getElementById(PANEL_ID);
    if (ex) {
      if (Cade.isMinimized && Cade.isMinimized(ex) && Cade.restorePanel) { Cade.restorePanel(ex); return; }
      closePanel();
      return;
    }
    var body = '<div class="tw tw-v-map">' +
      '<div class="tw-map"></div>' +
      '<div class="tw-hud"><span class="tw-hname"></span><span class="tw-hboss"></span><span class="tw-hgems"></span><span class="tw-hdeaths"></span><span class="tw-htime tw-num"></span></div>' +
      '<div class="tw-edtop">' + edTopHtml() + '</div>' +
      '<div class="tw-stage"><canvas class="tw-cv"></canvas><div class="tw-banner" aria-hidden="true"></div><div class="tw-ovl" hidden></div></div>' +
      '<div class="tw-tools" role="toolbar" aria-label="Tiles and creatures">' + toolsHtml() + '</div>' +
      '<div class="tw-edbar">' + edBarHtml() + '</div>' +
      '<div class="tw-edmsg"></div>' +
      '<div class="tw-pad">' + padHtml() + '</div>' +
      '<div class="tw-sheet" hidden></div>' +
      '<div class="tw-live" aria-live="polite"></div></div>';
    var p = Cade.mkPanel(PANEL_ID, '🏮 ' + NAME, body);
    if (Cade.markGamePanel) Cade.markGamePanel(p);
    else { try { Cade.editor.contentDOM.blur(); } catch (e) {} }
    var head = p.querySelector('.cade-panel-head'), hb = document.createElement('div');
    hb.className = 'tw-hb';
    hb.innerHTML = '<button type="button" data-h="map" title="Levels" aria-label="Levels">' + IC.map + '</button>' +
      '<button type="button" data-h="help" title="How to play" aria-label="How to play">' + IC.help + '</button>' +
      '<button type="button" data-h="sound"></button><button type="button" data-h="pause"></button>';
    if (head) head.insertBefore(hb, p.querySelector('.cade-panel-minbtn') || p.querySelector('.cade-panel-x'));
    var root = p.querySelector('.tw');
    var touchPref = sget(K_TOUCH);
    S = {
      panel: p, head: hb, root: root, map: root.querySelector('.tw-map'), hud: root.querySelector('.tw-hud'), stage: root.querySelector('.tw-stage'),
      cv: root.querySelector('.tw-cv'), ovl: root.querySelector('.tw-ovl'), banner: root.querySelector('.tw-banner'), pad: root.querySelector('.tw-pad'),
      edTop: root.querySelector('.tw-edtop'), tools: root.querySelector('.tw-tools'), edBar: root.querySelector('.tw-edbar'), edMsgEl: root.querySelector('.tw-edmsg'),
      sheet: root.querySelector('.tw-sheet'), liveEl: root.querySelector('.tw-live'),
      hudName: root.querySelector('.tw-hname'), hudBoss: root.querySelector('.tw-hboss'), hudGems: root.querySelector('.tw-hgems'),
      hudDeaths: root.querySelector('.tw-hdeaths'), hudTime: root.querySelector('.tw-htime'),
      snd: new Snd(sget(K_SOUND) !== '0'), rm: reduced(), coarse: coarse(),
      touch: touchPref === 'on' ? true : touchPref === 'off' ? false : coarse(), lefty: sget(K_LEFTY) === '1',
      view: 'map', G: null, ref: null, RL: null, ed: null, mine: loadMine(), raf: 0, edRaf: 0, last: 0, acc: 0,
      cam: { x: 0, y: 0 }, look: 0, sq: 0, sqV: 0, shake: 0, flash: 0, seed: 7, frameNo: 0, chunkGen: 0, chunks: {},
      keys: {}, ptrs: {}, padBits: 0, gpBits: 0, latch: 0, gpStart: false, gpA: false, springT: {}, edT: 0,
      cw: 300, ch: 200, dpr: 1, ts: 24, hueName: '', card: null, paused: false, sheetKind: null, hand: false
    };
    S.padDash = S.pad.querySelector('.tw-dash');
    S.ctx = S.cv.getContext('2d');
    p._onClose = teardown;
    loadData();
    makeFx();
    readTheme();
    wire(p);
    setView('map');
    requestAnimationFrame(function () { if (S && S.panel === p) refit(); });
    try {
      if (document.fonts && document.fonts.load) document.fonts.load('700 12px ' + S.font).then(function () { if (S && S.panel === p) { dropChunks(); refit(); } }, function () {});
    } catch (e) {}
    if (!sget(K_SEEN)) { sset(K_SEEN, '1'); setTimeout(function () { if (S && S.panel === p && S.view === 'map') openSheet('help'); }, 60); }
  }

  // ---------- events ----------
  function wire(p) {
    S.onKey = onKey; S.onKeyUp = onKeyUp;
    document.addEventListener('keydown', S.onKey, true);
    document.addEventListener('keyup', S.onKeyUp, true);
    S.onVis = function () { if (!S) return; if (document.hidden) { pause(); saveDraft(); } else kick(); };
    document.addEventListener('visibilitychange', S.onVis);
    S.onBlur = function () { if (!S) return; S.keys = {}; S.ptrs = {}; S.padBits = 0; syncPadUI(); if (S.view === 'play' && !S.demo) pause(); };
    window.addEventListener('blur', S.onBlur);
    S.onHide = function () { if (S) { if (S.ed) saveDraft(); if (data) saveShadow(); } };
    window.addEventListener('pagehide', S.onHide);
    p.addEventListener('cade-panel-minimize', function () { if (!S || S.panel !== p) return; pause(); stopLoop(); });
    p.addEventListener('cade-panel-restore', function () {
      if (!S || S.panel !== p) return;
      requestAnimationFrame(function () { if (!S || S.panel !== p) return; if (S.themeDirty) { S.themeDirty = false; readTheme(); } refit(); });
    });
    S.onResize = function () {
      if (!S) return;
      clearTimeout(S.resizeT);
      S.resizeT = setTimeout(refit, 120);
    };
    window.addEventListener('resize', S.onResize);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', S.onResize);
    S.onPad = function () { if (S && !S.gpT) S.gpT = setInterval(function () { if (S && !running()) pollPad(); }, 100); };
    window.addEventListener('gamepadconnected', S.onPad);
    if (readPad()) S.onPad();
    try {
      S.themeObs = new MutationObserver(function () {
        if (!S) return;
        if (isMin()) { S.themeDirty = true; return; }
        readTheme(); refit();
      });
      S.themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    } catch (e) {}

    // header buttons (the header drags the panel — these are controls)
    S.head.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    S.head.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b || !S) return;
      var h = b.getAttribute('data-h');
      if (h === 'sound') toggleSound();
      else if (h === 'pause') { if (S.paused) resume(); else pause(); }
      else if (h === 'help') { if (S.view === 'play') pause(); openSheet('help'); }
      else if (h === 'map') { if (S.view === 'edit') leaveEditor(); else setView('map'); }
      try { b.blur(); } catch (er) {}
    });

    // no zoom / select / callout on the play surfaces
    function noTouch(e) { if (e.cancelable) e.preventDefault(); }
    [S.cv, S.pad].forEach(function (el) {
      el.addEventListener('touchstart', noTouch, { passive: false });
      el.addEventListener('touchmove', noTouch, { passive: false });
    });
    ['gesturestart', 'gesturechange', 'dblclick'].forEach(function (t) { S.stage.addEventListener(t, noTouch, { passive: false }); S.pad.addEventListener(t, noTouch, { passive: false }); });

    // touch pad: every finger is tracked, the stick reads its position
    S.pad.addEventListener('pointerdown', padDown);
    S.pad.addEventListener('pointermove', padMove);
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { S.pad.addEventListener(t, padUp); });
    S.pad.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    // the stage: editor painting / panning; in play a tap stops a replay
    S.cv.addEventListener('pointerdown', stageDown);
    S.cv.addEventListener('pointermove', stageMove);
    ['pointerup', 'pointercancel'].forEach(function (t) { S.cv.addEventListener(t, stageUp); });
    S.cv.addEventListener('pointerleave', function () { if (S && S.edHover) { S.edHover = null; edDraw(); } });
    S.cv.addEventListener('wheel', stageWheel, { passive: false });
    S.cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    S.root.addEventListener('click', onClick);
    S.edTop.addEventListener('input', function (e) {
      if (!S || !S.ed || !e.target.classList.contains('tw-edname')) return;
      S.ed.name = e.target.value.slice(0, 40); S.ed.dirty = true; draftSoon();
    });
  }
  function backToEditor() {
    if (!S.ed) { setView('map'); return; }
    setView('edit');
    setRenderLevel(edLevel(), 'teal');
    S.ts = S.ed.z; dropChunks();
    edSyncBar(); edDraw();
  }
  function toggleSound() {
    S.snd.on = !S.snd.on;
    sset(K_SOUND, S.snd.on ? '1' : '0');
    S.snd.ensure(); S.snd.tone(880, 0.07, 'sine', 0.04);
    syncHead();
    if (S.card === 'pause') showCard('pause');
  }
  function onClick(e) {
    if (!S) return;
    var b = e.target.closest ? e.target.closest('button') : null;
    if (!b || !S.root.contains(b)) {
      if (S.sheetKind && e.target === S.sheet) closeSheet();          // tap outside the sheet's card
      return;
    }
    S.snd.ensure();
    var act = b.getAttribute('data-act'), lv = b.getAttribute('data-lv'), tool = b.getAttribute('data-tool'), flag = b.getAttribute('data-flag'), sz = b.getAttribute('data-sz');
    if (lv != null && b.classList.contains('tw-lv')) { playIdx(+lv); return; }
    if (tool != null) { S.ed.tool = tool; S.hand = false; edSyncBar(); return; }
    if (flag) {
      var f = S.ed.flags;
      S.ed.flags = cleanFlags(f.indexOf(flag) >= 0 ? f.replace(flag, '') : f + flag);
      edChanged(false); return;
    }
    if (sz) { edResize(sz === 'w-' ? -4 : sz === 'w+' ? 4 : 0, sz === 'h-' ? -2 : sz === 'h+' ? 2 : 0); return; }
    var li = b.closest('li[data-id]'), m = li ? mineById(li.getAttribute('data-id')) : null;
    switch (act) {
      case 'play': playIdx(+lv); break;
      case 'resume': resume(); break;
      case 'restart': S.demo = null; restartLevel(); break;
      case 'demo': S.paused = false; startLevel(S.ref, { demo: true }); break;
      case 'next': if (PACK && S.ref && S.ref.kind === 'pack') playIdx(S.ref.idx + 1); break;
      case 'to-map': setView('map'); break;
      case 'to-edit': backToEditor(); break;
      case 'close-help': hideCard(); break;
      case 'sound': toggleSound(); break;
      case 'touch': S.touch = !S.touch; sset(K_TOUCH, S.touch ? 'on' : 'off'); setView(S.view); showCard('pause'); break;
      case 'lefty': S.lefty = !S.lefty; sset(K_LEFTY, S.lefty ? '1' : '0'); setView(S.view); showCard('pause'); break;
      case 'build': openEditor(); break;
      case 'import': openSheet('import'); break;
      case 'do-import': doImport(); break;
      case 'copy': { var ta = S.sheet.querySelector('textarea'); copyText(ta ? ta.value : ''); break; }
      case 'sheet-x': closeSheet(); break;
      case 'm-play': if (m) { var L = parseLevel({ rows: m.rows, flags: m.flags, name: m.name }); startLevel({ kind: 'mine', id: m.id, name: m.name, L: L, tip: '' }); } break;
      case 'm-edit': if (m) { if (S.ed && S.ed.dirty && S.ed.id !== m.id) saveToMine(true); openEditor({ rows: m.rows, flags: m.flags, name: m.name, id: m.id }); } break;
      case 'm-share': if (m) shareRows(m.rows, m.flags, m.name); break;
      case 'm-del':
        if (!m) break;
        if (b.getAttribute('data-arm') !== '1') {
          b.setAttribute('data-arm', '1'); b.classList.add('arm'); b.title = 'Tap again to delete';
          setTimeout(function () { if (b.isConnected) { b.removeAttribute('data-arm'); b.classList.remove('arm'); b.title = 'Delete'; } }, 2600);
          toast('Tap the bin again to delete “' + (m.name || 'Untitled') + '”');
          break;
        }
        S.mine = S.mine.filter(function (x) { return x !== m; }); saveMine();
        if (S.ed && S.ed.id === m.id) { S.ed.id = null; S.ed.dirty = true; saveDraft(); }
        renderMap();
        break;
      case 'ed-undo': edUndo(); break;
      case 'ed-redo': edRedo(); break;
      case 'ed-hand': S.hand = !S.hand; edSyncBar(); break;
      case 'ed-fit': edFit(); edDraw(); break;
      case 'ed-check': edCheck(); break;
      case 'ed-test': edTest(); break;
      case 'ed-save': saveToMine(false); break;
      case 'ed-share': { var L2 = edLevel(); if (S.ed.err || !L2) { toast(S.ed.err || 'Nothing to share yet', 'error'); break; } shareRows(edRows(), S.ed.flags, cleanName(S.ed.name) || 'Untitled'); break; }
    }
  }

  // touch pad
  function stickBits(el, x, y) {
    var r = el.getBoundingClientRect(), dx = (x - (r.left + r.width / 2)) / (r.width / 2), dy = (y - (r.top + r.height / 2)) / (r.height / 2), b = 0;
    if (dx < -0.16) b |= IN_L; else if (dx > 0.16) b |= IN_R;
    if (dy < -0.5) b |= IN_U; else if (dy > 0.5) b |= IN_D;
    return b;
  }
  function padDown(e) {
    if (!S) return;
    var z = e.target.closest ? e.target.closest('[data-z]') : null;
    if (!z) return;
    e.preventDefault();
    S.snd.ensure();
    if (S.demo) { S.demo = null; restartLevel(); return; }
    if (S.view !== 'play' || S.paused || S.card) return;
    try { z.setPointerCapture(e.pointerId); } catch (x) {}
    var k = z.getAttribute('data-z');
    S.ptrs[e.pointerId] = { z: k, el: z, b: k === 'stick' ? stickBits(z, e.clientX, e.clientY) : k === 'J' ? IN_J : IN_X };
    syncPadBits(true);
  }
  function padMove(e) {
    var p = S && S.ptrs[e.pointerId];
    if (!p || p.z !== 'stick') return;
    var b = stickBits(p.el, e.clientX, e.clientY);
    if (b !== p.b) { p.b = b; syncPadBits(false); }
  }
  function padUp(e) {
    if (!S || !S.ptrs[e.pointerId]) return;
    delete S.ptrs[e.pointerId];
    syncPadBits(false);
  }
  function syncPadBits(press) {
    var b = 0;
    for (var id in S.ptrs) b |= S.ptrs[id].b;
    var fresh = b & ~S.padBits & (IN_J | IN_X);
    if (fresh) { S.latch |= fresh; if (press) haptic(4); }
    S.padBits = b;
    syncPadUI();
  }
  function syncPadUI() {
    if (!S || !S.pad) return;
    var b = S.padBits;
    S.pad.querySelector('.tw-a.l').classList.toggle('on', !!(b & IN_L));
    S.pad.querySelector('.tw-a.r').classList.toggle('on', !!(b & IN_R));
    S.pad.querySelector('.tw-a.u').classList.toggle('on', !!(b & IN_U));
    S.pad.querySelector('.tw-a.d').classList.toggle('on', !!(b & IN_D));
    S.pad.querySelector('.tw-jump').classList.toggle('on', !!(b & IN_J));
    S.padDash.classList.toggle('on', !!(b & IN_X));
  }

  // stage pointer: editor painting, panning and pinching
  function cellAt(e) {
    var r = S.cv.getBoundingClientRect(), ed = S.ed;
    return [Math.floor(ed.x + (e.clientX - r.left) / ed.z), Math.floor(ed.y + (e.clientY - r.top) / ed.z)];
  }
  function stageDown(e) {
    if (!S) return;
    if (S.view === 'play') {
      if (S.demo) { e.preventDefault(); S.demo = null; restartLevel(); }
      return;
    }
    if (S.view !== 'edit') return;
    e.preventDefault();
    try { S.cv.setPointerCapture(e.pointerId); } catch (x) {}
    var g = S.edG || (S.edG = { ptrs: {}, n: 0 });
    g.ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
    g.n = Object.keys(g.ptrs).length;
    var pan = S.hand || e.button === 1 || e.button === 2 || S.keys.Space;
    if (g.n === 1 && !pan) {
      var c = cellAt(e);
      g.snap = { rows: edRows(), w: S.ed.w, h: S.ed.h };
      g.mode = 'paint'; g.last = c; g.painted = false;
      if (edPaint(c[0], c[1])) strokePainted(g);
    } else if (g.n === 1) {
      g.mode = 'pan'; g.ax = e.clientX; g.ay = e.clientY; g.x0 = S.ed.x; g.y0 = S.ed.y;
    } else if (g.n === 2) {
      // a second finger: undo the stroke the first one started, then pinch
      if (g.mode === 'paint' && g.painted) { S.ed.undo.pop(); edRestore(g.snap); }
      var ids = Object.keys(g.ptrs), a = g.ptrs[ids[0]], b = g.ptrs[ids[1]];
      g.mode = 'pinch'; g.d0 = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)); g.z0 = S.ed.z;
      g.mx = (a.x + b.x) / 2; g.my = (a.y + b.y) / 2; g.x0 = S.ed.x; g.y0 = S.ed.y;
    }
  }
  function strokePainted(g) {
    var ed = S.ed;
    if (!g.painted) { ed.undo.push(g.snap); if (ed.undo.length > 80) ed.undo.shift(); ed.redo.length = 0; g.painted = true; }
    edChanged(false);
  }
  function stageMove(e) {
    if (!S || S.view !== 'edit') return;
    var g = S.edG;
    if (!g || !g.ptrs[e.pointerId]) {
      if (e.pointerType === 'mouse') { var hc = cellAt(e); if (!S.edHover || hc[0] !== S.edHover[0] || hc[1] !== S.edHover[1]) { S.edHover = hc; edDraw(); } }
      return;
    }
    g.ptrs[e.pointerId].x = e.clientX; g.ptrs[e.pointerId].y = e.clientY;
    var ed = S.ed, r = S.cv.getBoundingClientRect();
    if (g.mode === 'paint') {
      var c = cellAt(e);
      S.edHover = c;
      if (c[0] !== g.last[0] || c[1] !== g.last[1]) {
        if (edLine(g.last[0], g.last[1], c[0], c[1])) strokePainted(g);
        g.last = c;
      }
    } else if (g.mode === 'pan') {
      ed.x = g.x0 - (e.clientX - g.ax) / ed.z; ed.y = g.y0 - (e.clientY - g.ay) / ed.z;
      edClampView(); edDraw();
    } else if (g.mode === 'pinch') {
      var ids = Object.keys(g.ptrs);
      if (ids.length < 2) return;
      var a = g.ptrs[ids[0]], b = g.ptrs[ids[1]], d = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y));
      var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      var z = Math.max(10, Math.min(48, Math.round(g.z0 * d / g.d0)));
      var wx = g.x0 + (g.mx - r.left) / g.z0, wy = g.y0 + (g.my - r.top) / g.z0;
      if (z !== ed.z) { ed.z = z; S.ts = z; dropChunks(); }
      ed.x = wx - (mx - r.left) / z; ed.y = wy - (my - r.top) / z;
      edClampView(); edDraw();
    }
  }
  function stageUp(e) {
    if (!S || !S.edG || !S.edG.ptrs[e.pointerId]) return;
    var g = S.edG;
    delete g.ptrs[e.pointerId];
    g.n = Object.keys(g.ptrs).length;
    if (g.n === 0) {
      g.mode = null; edSyncBar();
    } else if (g.mode === 'pinch' && g.n === 1) {
      var id = Object.keys(g.ptrs)[0];
      g.mode = 'pan'; g.ax = g.ptrs[id].x; g.ay = g.ptrs[id].y; g.x0 = S.ed.x; g.y0 = S.ed.y;
    }
  }
  function stageWheel(e) {
    if (!S || S.view !== 'edit') return;
    e.preventDefault();
    var r = S.cv.getBoundingClientRect(), ed = S.ed;
    if (e.ctrlKey || e.metaKey) edZoom(ed.z * Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top);
    else {
      var k = e.deltaMode === 1 ? 16 : 1;
      ed.x += (e.shiftKey ? e.deltaY : e.deltaX) * k / ed.z;
      ed.y += (e.shiftKey ? 0 : e.deltaY) * k / ed.z;
      edClampView(); edDraw();
    }
  }

  // keyboard
  var GAME_KEYS = { ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1, Space: 1, KeyA: 1, KeyD: 1, KeyW: 1, KeyS: 1, KeyZ: 1, KeyX: 1, KeyK: 1, KeyJ: 1, KeyC: 1, ShiftLeft: 1, ShiftRight: 1 };
  function keyCode(e) {
    if (e.code) return e.code;
    var k = e.key;
    if (k === ' ' || k === 'Spacebar') return 'Space';
    if (k === 'Esc') return 'Escape';
    if (/^[a-z]$/i.test(k)) return 'Key' + k.toUpperCase();
    if (/^Arrow/.test(k)) return k;
    return k;
  }
  function onKey(e) {
    if (!S) return;
    if (!S.panel.isConnected) { teardown(); return; }
    if (isMin()) return;
    var t = e.target, inField = t && t.tagName && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
    if (inField && !S.panel.contains(t)) return;
    var code = keyCode(e);
    if (code === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (S.sheetKind) { closeSheet(); return; }
      if (inField) { try { t.blur(); } catch (er) {} return; }
      if (S.view === 'play') {
        if (S.demo) { S.demo = null; setView('map'); return; }
        if (!S.paused && !S.card) { pause(); return; }
        if (S.ref && S.ref.kind === 'test') { backToEditor(); return; }
        setView('map'); return;
      }
      if (S.view === 'edit') { leaveEditor(); return; }
      closePanel();
      return;
    }
    if (inField || e.ctrlKey && S.view !== 'edit' || e.metaKey && S.view !== 'edit' || e.altKey) return;
    if (S.sheetKind) return;
    if (S.view === 'play') {
      if (S.demo) { if (!e.repeat && code !== 'KeyP') { e.preventDefault(); S.demo = null; restartLevel(); } return; }
      if (code === 'KeyP') { e.preventDefault(); if (!e.repeat) { if (S.paused) resume(); else pause(); } return; }
      if (code === 'KeyR' && !e.repeat) { e.preventDefault(); S.demo = null; restartLevel(); return; }
      if (S.card) {
        if ((code === 'Enter' || code === 'Space') && !(t && t.tagName === 'BUTTON' && S.panel.contains(t))) {
          e.preventDefault();
          var go = S.ovl.querySelector('.tw-go');
          if (go && !e.repeat) go.click();
        }
        return;
      }
      if (GAME_KEYS[code]) {
        e.preventDefault();
        if (!S.keys[code]) { S.keys[code] = true; S.latch |= (KEYMAP[code] || 0) & (IN_J | IN_X); }
      }
      return;
    }
    if (S.view === 'edit') {
      if ((e.ctrlKey || e.metaKey) && code === 'KeyZ') { e.preventDefault(); if (e.shiftKey) edRedo(); else edUndo(); return; }
      if ((e.ctrlKey || e.metaKey) && code === 'KeyY') { e.preventDefault(); edRedo(); return; }
      if (e.ctrlKey || e.metaKey) return;
      if (code === 'Space') { e.preventDefault(); S.keys.Space = true; return; }
      var ed = S.ed, step = 3;
      if (code === 'ArrowLeft') { e.preventDefault(); ed.x -= step; edClampView(); edDraw(); return; }
      if (code === 'ArrowRight') { e.preventDefault(); ed.x += step; edClampView(); edDraw(); return; }
      if (code === 'ArrowUp') { e.preventDefault(); ed.y -= step; edClampView(); edDraw(); return; }
      if (code === 'ArrowDown') { e.preventDefault(); ed.y += step; edClampView(); edDraw(); return; }
      if (e.key === '+' || e.key === '=') { e.preventDefault(); edZoom(ed.z + 4); return; }
      if (e.key === '-' || e.key === '_') { e.preventDefault(); edZoom(ed.z - 4); return; }
      if (code === 'Enter' && !(t && t.tagName === 'BUTTON')) { e.preventDefault(); edTest(); return; }
      return;
    }
    if (S.view === 'map' && (code === 'Enter' || code === 'Space') && !(t && t.tagName === 'BUTTON' && S.panel.contains(t))) {
      e.preventDefault();
      if (!e.repeat && PACK) playIdx(nextLevelIdx());
    }
  }
  function onKeyUp(e) {
    if (!S) return;
    var code = keyCode(e);
    if (S.keys[code]) delete S.keys[code];
  }

  Cade.registerWidget({
    name: NAME,
    description: 'An ASCII platformer: guide Tibb through four worlds to light the lanterns — gems, best times and a level editor',
    icon: '🏮',
    tags: 'game,arcade,platformer,jump,run,levels,editor,ascii,action,retro',
    open: open,
    _engine: api
  });
})();
