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
    // spread to cells: value = min over nodes of (node value + 20 ticks per tile of grid distance through open cells)
    var C = new Float32Array(n), q = [], head = 0;
    for (i = 0; i < n; i++) C[i] = INF;
    for (var kk in Dn) {
      var cell = (+kk) >> 1;
      if (Dn[kk] < C[cell]) { C[cell] = Dn[kk]; q.push(cell); }
    }
    if (L.exit) { C[L.exit.k] = 0; q.push(L.exit.k); }
    while (head < q.length) {
      var c = q[head++], cx = c % w, cy = (c / w) | 0;
      for (var j = 0; j < 4; j++) {
        var nx = cx + (j === 0 ? -1 : j === 1 ? 1 : 0), ny = cy + (j === 2 ? -1 : j === 3 ? 1 : 0);
        if (nx < 0 || ny < 0 || nx >= w || ny >= L.h) continue;
        var nc = ny * w + nx, t = L.tiles[nc];
        if (t === T_SOLID || t === T_CONVL || t === T_CONVR || t === T_TURRET) continue;
        var v = C[c] + (t === T_SPIKE || t === T_SPIKED ? 200 : 20);
        if (v < C[nc] - 1e-6) { C[nc] = v; q.push(nc); }
      }
    }
    return { cells: C, ok: R.ok, nodes: R.nodes };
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
      if (cx < 0 || cy < 0 || cx >= w || cy >= L.h) d = cy < 0 && cx >= 0 && cx < w ? D[cx] + 20 * -cy : 1e6;
      else d = D[cy * w + cx];
      if (d > 1e8) d = 1e6;
      return d * scale;
    }
    // state key: Tibb (quantized) plus whatever moves nearby, so far-off motion doesn't multiply states
    function key(G) {
      var p = G.p, i, s;
      if (p.plat >= 0 && p.ground) s = 'P' + p.plat + ',' + Math.round((p.x - G.plat[p.plat].x) * 4) + ',' + Math.round(p.vx / 2.5);   // riding: only the spot on the plank matters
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
      if (opts.debug) { var hx = Math.floor(nd.G.p.x); opts.debug.hist = opts.debug.hist || {}; opts.debug.hist[hx] = (opts.debug.hist[hx] || 0) + 1; }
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
        if (opts.debug && (!opts.debug.best || hh < opts.debug.best.h)) opts.debug.best = { h: hh, x: C.p.x, y: C.p.y, t: C.t, ex: expanded, node: { par: nd, a: a } };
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
})();
