/* Map Table — run a tabletop adventure from a private map; the players see only what was explored.
 * Two views of one table: the keeper's (everything: secret doors, notes, hidden tokens, fog dim) and the
 * table's (a second window, tab, TV or tablet: only what was uncovered, full screen, no controls).
 * Same browser: BroadcastChannel; another device: PartyNet (host = keeper; its state holds only what the
 * table may see; pictures go out in tiles, and a tile only once something on it was uncovered).
 * Rules without a page (cells, sight, fog, what the table gets, generator, dice, kept data):
 *   node txt/widgets/maptable/maptable.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // Cells. One character each; a scene keeps them as an array, stored run-length coded.
  // =========================================================================
  const ROCK = ' ', WALL = '#', FLOOR = '.', RUBBLE = ',', WATER = '~', WOOD = '=', GRASS = '"', TREE = 'T', DOOR = 'D', OPEN = 'd', SECRET = 'S', UP = '<', DOWN = '>';
  const CELLS = ' #.,~="TDdS<>';
  const blocks = c => c === ROCK || c === WALL || c === TREE || c === DOOR || c === SECRET;     // sight
  const walk = c => c !== ROCK && c !== WALL;                                                     // feet (a secret door too: it is a way)
  const solid = c => c === ROCK || c === WALL;
  const isDoor = c => c === DOOR || c === OPEN || c === SECRET;
  const MAXW = 60, MAXH = 60;

  function rle(cells) {                                     // ['.', '.', '#'] → '2.#'
    let out = '', i = 0;
    while (i < cells.length) { const c = cells[i]; let n = 1; while (cells[i + n] === c) n++; out += (n > 1 ? n : '') + c; i += n; }
    return out;
  }
  function unrle(s, len, fill) {
    const out = [], re = /(\d*)(\D)/g; let m;
    s = String(s || '');
    while ((m = re.exec(s)) && out.length < len) { const n = Math.min(m[1] ? +m[1] : 1, len - out.length); for (let i = 0; i < n; i++) out.push(m[2]); }
    while (out.length < len) out.push(fill);
    return out;
  }
  // fog and light as bytes 0…2 ↔ letters
  const bytesOut = b => rle(Array.from(b, v => 'abc'[v] || 'a'));
  const bytesIn = (s, len) => Uint8Array.from(unrle(s, len, 'a'), c => Math.max(0, 'abc'.indexOf(c)));

  // =========================================================================
  // Sight. A cell is seen when a ray from the eye reaches one of five points in it without passing a cell
  // that blocks sight (the cell itself may block: walls and doors are seen).
  // =========================================================================
  const SAMPLES = [[0.5, 0.5], [0.12, 0.12], [0.88, 0.12], [0.12, 0.88], [0.88, 0.88]];
  function clear(sc, x0, y0, x1, y1) {
    let cx = Math.floor(x0), cy = Math.floor(y0);
    const tx = Math.floor(x1), ty = Math.floor(y1), dx = x1 - x0, dy = y1 - y0, sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
    const ddx = dx ? Math.abs(1 / dx) : Infinity, ddy = dy ? Math.abs(1 / dy) : Infinity;
    let mx = dx ? (dx > 0 ? cx + 1 - x0 : x0 - cx) * ddx : Infinity, my = dy ? (dy > 0 ? cy + 1 - y0 : y0 - cy) * ddy : Infinity;
    const w = sc.w, c = sc.c;
    for (let n = 0; n < 400; n++) {
      if (cx === tx && cy === ty) return true;
      if (mx < my) { mx += ddx; cx += sx; } else { my += ddy; cy += sy; }
      if (cx === tx && cy === ty) return true;
      if (cx < 0 || cy < 0 || cx >= w || cy >= sc.h || blocks(c[cy * w + cx])) return false;
    }
    return false;
  }
  function sees(sc, ex, ey, x, y) {
    if (Math.floor(ex) === x && Math.floor(ey) === y) return true;
    for (const s of SAMPLES) if (clear(sc, ex, ey, x + s[0], y + s[1])) return true;
    return false;
  }
  // into out (bytes): 2 within the bright part of r, 1 in the dim rim; with mask only where mask says light
  function look(sc, ex, ey, r, out, mask) {
    const x0 = Math.max(0, Math.floor(ex - r)), x1 = Math.min(sc.w - 1, Math.floor(ex + r)), y0 = Math.max(0, Math.floor(ey - r)), y1 = Math.min(sc.h - 1, Math.floor(ey + r));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * sc.w + x, d = Math.hypot(x + 0.5 - ex, y + 0.5 - ey);
      if (d > r + 0.5) continue;
      const lv = mask ? mask[i] : d > r * 0.66 ? 1 : 2;
      if (!lv || out[i] >= lv) continue;
      if (sees(sc, ex, ey, x, y)) out[i] = lv;
    }
  }
  const LIGHTS = [['none', 'None', 0], ['torch', 'Torch', 6], ['lantern', 'Lantern', 9], ['dark', 'Darkvision', 12]];
  const lightR = t => (LIGHTS.find(l => l[0] === t.li) || LIGHTS[0])[2];
  const DAY = 26, GLOW = 4;                                 // how far one sees by day; the light of a fire on the map
  // What the party sees now: its own light, map fires it can see, everything by day.
  function lit(sc) {
    const n = sc.w * sc.h, out = new Uint8Array(n), eyes = sc.tk.filter(t => t.k === 'pc' && !t.out);
    if (!eyes.length) return out;
    let lamps = null;
    const fires = sc.mk.filter(m => m.k === 'fire');
    if (fires.length && !sc.day) { lamps = new Uint8Array(n); fires.forEach(f => look(sc, f.x + 0.5, f.y + 0.5, GLOW, lamps)); }
    eyes.forEach(t => {
      const r = sc.day ? DAY : lightR(t);
      if (r) look(sc, t.x, t.y, r, out);
      if (lamps) look(sc, t.x, t.y, DAY, out, lamps);
      out[cellAt(sc, t.x, t.y)] = 2;
    });
    return out;
  }
  const cellAt = (sc, x, y) => K.clamp(Math.floor(y), 0, sc.h - 1) * sc.w + K.clamp(Math.floor(x), 0, sc.w - 1);

  // =========================================================================
  // Fog: uncover a room, a brush, a shape; cover again.
  // =========================================================================
  const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  // A room: what is reached from (x, y) without passing a door or a wall, with the walls and doors around it.
  // A big open area (a cave, a field) is split between its room labels, or else a circle around the tap.
  function region(sc, x, y) {
    const w = sc.w, h = sc.h, c = sc.c, start = y * w + x;
    if (x < 0 || y < 0 || x >= w || y >= h) return [];
    if (!walk(c[start]) || isDoor(c[start])) return border(sc, [start]);
    const inn = new Uint8Array(w * h), list = [start]; inn[start] = 1;
    for (let k = 0; k < list.length; k++) {
      const i = list[k], ix = i % w, iy = (i - ix) / w;
      for (let d = 0; d < 4; d++) { const nx = ix + N8[d][0], ny = iy + N8[d][1]; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const j = ny * w + nx; if (inn[j] || !walk(c[j]) || isDoor(c[j])) continue; inn[j] = 1; list.push(j); }
    }
    let pick = list;
    if (list.length > 260) {
      const anchors = sc.rm.filter(r => inn[r.y * w + r.x]);
      if (anchors.length > 1) {                              // the nearest label by walking owns each cell
        const own = new Int16Array(w * h).fill(-1), q = [];
        anchors.forEach((r, a) => { const i = r.y * w + r.x; own[i] = a; q.push(i); });
        for (let k = 0; k < q.length; k++) { const i = q[k], ix = i % w, iy = (i - ix) / w; for (let d = 0; d < 4; d++) { const nx = ix + N8[d][0], ny = iy + N8[d][1]; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const j = ny * w + nx; if (!inn[j] || own[j] >= 0) continue; own[j] = own[i]; q.push(j); } }
        const mine = own[start];
        pick = list.filter(i => own[i] === mine);
      }
      if (pick.length > 260) pick = pick.filter(i => Math.hypot(i % w - x, Math.floor(i / w) - y) <= 7.5);
    }
    return border(sc, pick);
  }
  function border(sc, list) {
    const w = sc.w, h = sc.h, inn = new Set(list), out = list.slice();
    list.forEach(i => { const ix = i % w, iy = (i - ix) / w; N8.forEach(d => { const nx = ix + d[0], ny = iy + d[1]; if (nx < 0 || ny < 0 || nx >= w || ny >= h) return; const j = ny * w + nx; if (!inn.has(j) && (!walk(sc.c[j]) || isDoor(sc.c[j]))) { inn.add(j); out.push(j); } }); });
    return out;
  }
  function setFog(sc, list, on) { let n = 0; list.forEach(i => { const v = on ? 1 : 0; if (sc.f[i] !== v) { sc.f[i] = v; n++; } }); return n; }
  function disc(sc, x, y, r) { const out = []; for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) if (i >= 0 && j >= 0 && i < sc.w && j < sc.h && Math.hypot(i + 0.5 - x, j + 0.5 - y) <= r + 0.15) out.push(j * sc.w + i); return out; }
  function inPoly(pts, x, y) { let on = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) on = !on; } return on; }
  function poly(sc, pts) { const out = []; if (pts.length < 3) return out; for (let y = 0; y < sc.h; y++) for (let x = 0; x < sc.w; x++) if (inPoly(pts, x + 0.5, y + 0.5)) out.push(y * sc.w + x); return out; }

  // =========================================================================
  // Measuring: squares walked → feet (5-5-5, or every second diagonal 10)
  // =========================================================================
  const UNITS = { ft: [5, 'ft'], m: [1.5, 'm'], sq: [1, 'sq'] };
  function steps(path, rule) {                              // path: [[x, y], …] cells
    let n = 0, diag = 0;
    for (let i = 1; i < path.length; i++) {
      const dx = Math.abs(path[i][0] - path[i - 1][0]), dy = Math.abs(path[i][1] - path[i - 1][1]), d = Math.max(dx, dy), dd = Math.min(dx, dy);
      if (rule === '5105') { for (let k = 0; k < dd; k++) { diag++; n += diag % 2 ? 1 : 2; } n += d - dd; } else n += d;
    }
    return n;
  }
  function hexSteps(path) {                                 // odd rows shifted (pointy hexes)
    const cube = p => { const q = p[0] - (p[1] - (p[1] & 1)) / 2, r = p[1]; return [q, r, -q - r]; };
    let n = 0;
    for (let i = 1; i < path.length; i++) { const a = cube(path[i - 1]), b = cube(path[i]); n += Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])); }
    return n;
  }
  const say = (n, unit) => { const u = UNITS[unit] || UNITS.ft; return K.num(Math.round(n * u[0] * 10) / 10) + ' ' + u[1]; };

  // =========================================================================
  // Dice: "2d6+3", "d20", "4d6kh3", "2d20kl1", "1d8+1d6+2", "d%"
  // =========================================================================
  function roll(expr, r) {
    r = r || Math.random;
    const src = String(expr || '').toLowerCase().replace(/\s+/g, '').replace(/d%/g, 'd100');
    if (!src || src.length > 60 || !/^[-+]?(\d*d\d+(k[hl]\d+)?|\d+)([-+](\d*d\d+(k[hl]\d+)?|\d+))*$/.test(src)) return null;
    const parts = src.match(/[-+]?[^-+]+/g), out = { e: src, dice: [], total: 0 };
    for (const p of parts) {
      const sign = p[0] === '-' ? -1 : 1, t = p.replace(/^[-+]/, ''), m = /^(\d*)d(\d+)(?:k([hl])(\d+))?$/.exec(t);
      if (!m) { out.total += sign * +t; continue; }
      const n = Math.min(40, Math.max(1, m[1] ? +m[1] : 1)), s = Math.min(1000, Math.max(2, +m[2])), got = [];
      for (let i = 0; i < n; i++) got.push(1 + Math.floor(r() * s));
      let keep = got.map((v, i) => i);
      if (m[3]) { const k = Math.min(n, +m[4]); keep = keep.sort((a, b) => (m[3] === 'h' ? got[b] - got[a] : got[a] - got[b])).slice(0, k); }
      got.forEach((v, i) => { const on = keep.includes(i); out.dice.push({ s, v, off: !on }); if (on) out.total += sign * v; });
    }
    out.crit = out.dice.some(d => d.s === 20 && d.v === 20 && !d.off) ? 'hi' : out.dice.some(d => d.s === 20 && d.v === 1 && !d.off) ? 'lo' : '';
    return out;
  }

  // =========================================================================
  // A scene: { id, n, w, h, st (style), c (cells), f (fog), rm (rooms), mk (marks), tk (tokens), tp (templates),
  //            pic, day, auto (light by sight), turn, u }
  // =========================================================================
  const STYLES = [['ink', 'Parchment'], ['blue', 'Blueprint'], ['stone', 'Dark stone']];
  const KINDS = [['pc', 'Hero'], ['npc', 'Person'], ['mon', 'Creature'], ['obj', 'Thing']];
  const DECOR = ['chest', 'fire', 'table', 'bed', 'statue', 'barrel', 'shelf', 'well', 'crate', 'altar', 'throne', 'rug'];
  const KEEPER = ['trap', 'note'];                            // marks the table never gets
  const CONDS = [['bli', 'Blinded', 'Bl'], ['cha', 'Charmed', 'Ch'], ['fri', 'Frightened', 'Fr'], ['gra', 'Grappled', 'Gr'], ['inv', 'Invisible', 'In'], ['par', 'Paralyzed', 'Pa'], ['poi', 'Poisoned', 'Po'], ['pro', 'Prone', 'Pr'], ['res', 'Restrained', 'Re'], ['stu', 'Stunned', 'St'], ['unc', 'Unconscious', 'Un'], ['con', 'Concentrating', 'Co'], ['bls', 'Blessed', 'Bs'], ['bur', 'Burning', 'Bu']];
  const TEMPLATES = ['circle', 'cone', 'line', 'square'];

  function newScene(o) {
    o = o || {};
    const w = K.clamp(o.w | 0 || 24, 6, MAXW), h = K.clamp(o.h | 0 || 18, 6, MAXH);
    return { id: o.id || K.uid(), n: String(o.n || 'Map'), w, h, st: o.st || 'ink', c: o.c || new Array(w * h).fill(o.fill || ROCK), f: new Uint8Array(w * h), rm: o.rm || [], mk: o.mk || [], tk: o.tk || [], tp: [], pic: o.pic || null, day: o.day ? 1 : 0, auto: o.auto == null ? 1 : o.auto ? 1 : 0, turn: null, u: o.u || 0 };
  }
  const str = (v, n, d) => String(v == null ? (d || '') : v).slice(0, n);
  const num = (v, a, b, d) => { v = +v; return isFinite(v) ? K.clamp(v, a, b) : d; };
  const FACE = { b: 7, sk: 7, hs: 9, hc: 9, bd: 5, hat: 8, ear: 3, ey: 4, mk: 4 };
  function cleanFace(f) { if (!f || typeof f !== 'object') return null; const o = {}; Object.keys(FACE).forEach(k => { o[k] = num(f[k] | 0, 0, FACE[k] - 1, 0); }); return o; }
  function cleanToken(t, sc) {
    if (!t || typeof t !== 'object') return null;
    const k = KINDS.some(x => x[0] === t.k) ? t.k : 'mon', s = num(t.s | 0, 1, 4, 1);
    const x = { id: str(t.id || K.uid(), 20), n: str(t.n, 40, 'Token'), k, c: num(t.c | 0, 0, 11, 0), s, x: num(t.x, 0, sc.w, s / 2), y: num(t.y, 0, sc.h, s / 2) };
    x.hp = num(t.hp, -999, 9999, 0) | 0; x.mhp = num(t.mhp, 0, 9999, 0) | 0;
    x.hb = t.hb === 0 ? 0 : 1; x.tn = t.tn == null ? (k === 'pc' || k === 'npc' ? 1 : 0) : t.tn ? 1 : 0;
    x.hid = t.hid ? 1 : 0; x.li = LIGHTS.some(l => l[0] === t.li) ? t.li : 'none';
    x.cd = (Array.isArray(t.cd) ? t.cd : []).filter(c => CONDS.some(d => d[0] === c)).slice(0, 8);
    x.f = cleanFace(t.f); x.p = t.p ? str(t.p, 40) : ''; x.g = t.g ? str(t.g, 2) : ''; x.ini = num(t.ini, -50, 99, 0); x.out = t.out ? 1 : 0;
    x.note = str(t.note, 600);
    return x;
  }
  function cleanScene(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const w = num(raw.w | 0, 6, MAXW, 24), h = num(raw.h | 0, 6, MAXH, 18), sc = newScene({ id: str(raw.id || K.uid(), 20), n: str(raw.n, 60, 'Map'), w, h, st: STYLES.some(s => s[0] === raw.st) ? raw.st : 'ink' });
    const cells = Array.isArray(raw.c) ? raw.c.slice(0, w * h) : unrle(raw.c, w * h, ROCK);
    sc.c = cells.map(c => (CELLS.includes(c) && c.length === 1 ? c : ROCK)); while (sc.c.length < w * h) sc.c.push(ROCK);
    sc.f = raw.f instanceof Uint8Array && raw.f.length === w * h ? raw.f.slice() : bytesIn(raw.f, w * h);
    const xy = o => { o.x = num(o.x | 0, 0, w - 1, 0); o.y = num(o.y | 0, 0, h - 1, 0); return o; };
    sc.rm = (Array.isArray(raw.rm) ? raw.rm : []).filter(r => r && typeof r === 'object').slice(0, 80).map(r => xy({ id: str(r.id || K.uid(), 20), l: str(r.l, 3), n: str(r.n, 60), t: str(r.t, 2000), x: r.x, y: r.y }));
    sc.mk = (Array.isArray(raw.mk) ? raw.mk : []).filter(m => m && (DECOR.includes(m.k) || KEEPER.includes(m.k) || m.k === 'link')).slice(0, 600).map(m => { const o = xy({ id: str(m.id || K.uid(), 20), k: m.k, x: m.x, y: m.y }); if (m.t) o.t = str(m.t, 600); if (m.k === 'link') { o.to = str(m.to, 20); o.tx = num(m.tx | 0, 0, MAXW - 1, 0); o.ty = num(m.ty | 0, 0, MAXH - 1, 0); } return o; });
    sc.tk = (Array.isArray(raw.tk) ? raw.tk : []).map(t => cleanToken(t, sc)).filter(Boolean).slice(0, 200);
    sc.tp = (Array.isArray(raw.tp) ? raw.tp : []).filter(t => t && TEMPLATES.includes(t.k)).slice(0, 40).map(t => ({ id: str(t.id || K.uid(), 20), k: t.k, x: num(t.x, 0, w, 0), y: num(t.y, 0, h, 0), r: num(t.r, 0.5, 40, 4), a: num(t.a, -7, 7, 0), c: num(t.c | 0, 0, 11, 1) }));
    const p = raw.pic;
    sc.pic = p && typeof p === 'object' && p.key ? { key: str(p.key, 60), pw: num(p.pw | 0, 1, 8192, 1), ph: num(p.ph | 0, 1, 8192, 1), cs: num(p.cs, 4, 2000, 50), ox: num(p.ox, -2000, 2000, 0), oy: num(p.oy, -2000, 2000, 0) } : null;
    sc.day = raw.day ? 1 : 0; sc.auto = raw.auto === 0 ? 0 : 1;
    const tu = raw.turn;
    sc.turn = tu && Array.isArray(tu.ids) ? { ids: tu.ids.map(String).filter(id => sc.tk.some(t => t.id === id)), at: num(tu.at | 0, 0, 200, 0), round: num(tu.round | 0, 1, 9999, 1) } : null;
    if (sc.turn && !sc.turn.ids.length) sc.turn = null;
    sc.u = +raw.u || 0;
    return sc;
  }
  function packScene(sc) {
    return { id: sc.id, n: sc.n, w: sc.w, h: sc.h, st: sc.st, c: rle(sc.c), f: bytesOut(sc.f), rm: sc.rm, mk: sc.mk, tk: sc.tk, tp: sc.tp, pic: sc.pic, day: sc.day, auto: sc.auto, turn: sc.turn, u: sc.u };
  }
  // An adventure: { id, u, o, n (name), sc: [scenes], at (scene shown) }
  function cleanAdv(raw) {
    if (!raw || typeof raw !== 'object' || !raw.id) return null;
    const sc = (Array.isArray(raw.sc) ? raw.sc : []).map(cleanScene).filter(Boolean).slice(0, 40);
    if (!sc.length) sc.push(newScene({ n: 'Map' }));
    const ids = new Set(sc.map(s => s.id));
    sc.forEach(s => s.mk.forEach(m => { if (m.k === 'link' && !ids.has(m.to)) m.to = ''; }));
    return { id: str(raw.id, 20), u: +raw.u || 0, o: +raw.o || 0, n: str(raw.n, 60, 'Adventure'), sc, at: ids.has(raw.at) ? raw.at : sc[0].id };
  }
  const packAdv = a => ({ id: a.id, u: a.u, o: a.o, n: a.n, sc: a.sc.map(packScene), at: a.at });
  function clean(raw) {
    const advs = (Array.isArray(raw.advs) ? raw.advs : []).map(a => { const x = cleanAdv(a); return x && packAdv(x); }).filter(Boolean);
    const gone = {}; Object.keys(raw.gone || {}).forEach(k => { if (isFinite(+raw.gone[k])) gone[k] = +raw.gone[k]; });
    const log = (Array.isArray(raw.log) ? raw.log : []).filter(d => d && typeof d.e === 'string').slice(-40).map(d => ({ e: str(d.e, 60), t: num(d.t, -1e6, 1e6, 0), d: str(d.d, 160), at: +d.at || 0, s: d.s ? 1 : 0 }));
    return { advs, gone, log, seen: !!raw.seen };
  }
  function merge(a, b) {
    const m = K.mergeRows(a.advs, b.advs, a.gone, b.gone), log = a.log.concat(b.log).sort((x, y) => x.at - y.at || (x.e < y.e ? -1 : 1));
    const seenAt = new Set(), outLog = log.filter(d => { const k = d.at + d.e; if (seenAt.has(k)) return false; seenAt.add(k); return true; }).slice(-40);
    return { advs: m.rows, gone: m.gone, log: outLog, seen: a.seen || b.seen };
  }

  // Scenes of another adventure into this one: new ids, stairs kept pointing at their own scenes.
  function mergeScenes(adv, scenes) {
    const map = {}, out = scenes.map(s => { const c = cleanScene(packScene(cleanScene(s) || newScene())); map[s.id] = c.id = K.uid(); c.tk.forEach(t => { t.id = K.uid(); }); c.turn = null; return c; });
    out.forEach(s => s.mk.forEach(m => { if (m.k === 'link') m.to = map[m.to] || ''; }));
    adv.sc.push(...out.slice(0, Math.max(0, 40 - adv.sc.length)));
    return out;
  }

  // =========================================================================
  // What the table may see. Everything that leaves the keeper's device is made here, and only from
  // what was uncovered: never a note, a trap, a hidden token, a secret door, or a cell still in the dark.
  // =========================================================================
  const TILE = 4;                                            // a picture goes out in tiles of 4 × 4 cells
  function tableView(sc, o) {
    o = o || {};
    if (o.blackout) return { v: 1, bo: 1 };
    const n = sc.w * sc.h, light = sc.auto ? (o.lit || lit(sc)) : null, seen = sc.f;
    if (light) for (let i = 0; i < n; i++) if (light[i] && !seen[i]) seen[i] = 1;   // what is seen now is explored from now on
    const cells = sc.c.map((c, i) => (!seen[i] ? ROCK : c === SECRET ? WALL : c));
    const vis = i => (light ? light[i] > 0 : seen[i] > 0);
    const out = { v: 1, s: sc.id, w: sc.w, h: sc.h, st: sc.st, c: rle(cells), f: bytesOut(seen), day: sc.day, g: o.grid || 'sq' };
    if (light) out.l = bytesOut(light);
    out.mk = sc.mk.filter(m => DECOR.includes(m.k) && seen[m.y * sc.w + m.x]).map(m => [m.x, m.y, m.k]);
    const showHp = t => o.hp === 'all' ? t.hb : o.hp === 'pc' ? t.hb && t.k === 'pc' : 0;
    const shown = t => !t.hid && !t.out && (t.k === 'pc' || vis(cellAt(sc, t.x, t.y)));
    const cur = sc.turn && sc.turn.ids[sc.turn.at];
    out.tk = sc.tk.filter(shown).map(t => {
      const x = { id: t.id, k: t.k, c: t.c, s: t.s, x: Math.round(t.x * 100) / 100, y: Math.round(t.y * 100) / 100 };
      if (o.names !== false && t.tn) x.n = t.n;
      if (t.p) x.p = t.p; else if (t.f) x.f = t.f; else x.i = initials(t.n, t.k);
      if (showHp(t) && t.mhp) x.hp = Math.round(K.clamp(t.hp / t.mhp, 0, 1) * 100) / 100;
      if (t.cd.length) x.cd = t.cd.filter(c => c !== 'inv');
      if (t.id === cur) x.cur = 1;
      if (t.k === 'pc' && (t.li === 'torch' || t.li === 'lantern')) x.lt = lightR(t);
      return x;
    });
    out.tp = sc.tp.map(t => ({ id: t.id, k: t.k, x: t.x, y: t.y, r: t.r, a: t.a, c: t.c }));
    if (sc.turn) {
      const ids = sc.turn.ids.map(id => sc.tk.find(t => t.id === id)).filter(t => t && shown(t));
      out.turn = { r: sc.turn.round, list: ids.map(t => ({ id: t.id, n: t.tn && o.names !== false ? t.n : '', c: t.c, i: t.p || t.f ? '' : initials(t.n, t.k), cur: t.id === cur ? 1 : 0 })) };
    }
    if (sc.pic) {
      const tw = Math.ceil(sc.w / TILE), th = Math.ceil(sc.h / TILE), tiles = [];
      for (let ty = 0; ty < th; ty++) for (let tx = 0; tx < tw; tx++) { let any = false; for (let y = ty * TILE; y < Math.min(sc.h, ty * TILE + TILE) && !any; y++) for (let x = tx * TILE; x < Math.min(sc.w, tx * TILE + TILE); x++) if (seen[y * sc.w + x]) { any = true; break; } if (any) tiles.push(tx + ',' + ty); }
      out.pic = { key: sc.pic.key, tiles };
    }
    out.opt = { gr: o.gridOn === false ? 0 : 1, fl: o.flicker === false ? 0 : 1 };
    return out;
  }
  function initials(n, k) {
    const w = String(n || '').trim().split(/\s+/).filter(Boolean);
    if (!w.length) return k === 'mon' ? '?' : '';
    return (w.length > 1 ? w[0][0] + w[w.length - 1][0] : w[0].slice(0, 2)).toUpperCase();
  }

  // =========================================================================
  // Links between the keeper and the table
  // =========================================================================
  const tableLink = (base, chan) => String(base || '').replace(/[?#].*$/, '') + '?widget=maptable#table=' + chan;
  function readTable(hash) { const m = /[#&]table=([a-z0-9]{6,24})(?:&|$)/.exec(String(hash || '')); return m ? m[1] : null; }

  // =========================================================================
  // Ready-made maps: drawn in letters (maptable-maps.js)
  //   ' ' rock  # wall  . floor  , rubble  ~ water  = planks  " grass  T tree  + door  / open door  S secret door
  //   < > stairs  ^ trap  0 pillar  & chest  * fire  % table  _ bed  ! statue  o barrel  | shelf  $ well  x crate
  //   1–9 A–F room labels  @ the party  other small letters: creatures of the map
  // =========================================================================
  const GLYPH = { ' ': ROCK, '#': WALL, '.': FLOOR, ',': RUBBLE, '~': WATER, '=': WOOD, '"': GRASS, T: TREE, '+': DOOR, '/': OPEN, S: SECRET, '<': UP, '>': DOWN, '0': WALL };
  const DECO_G = { '&': 'chest', '*': 'fire', '%': 'table', _: 'bed', '!': 'statue', o: 'barrel', '|': 'shelf', $: 'well', x: 'crate' };
  const LABELS = '123456789ABCDEF';
  const PARTY = [['Brannoch', 0, { b: 0, sk: 2, hs: 2, hc: 1, bd: 2, hat: 2, ear: 0, ey: 0, mk: 0 }, 'torch', 24], ['Wren', 3, { b: 0, sk: 0, hs: 5, hc: 3, bd: 0, hat: 0, ear: 1, ey: 1, mk: 0 }, 'dark', 18], ['Ostler Pim', 2, { b: 0, sk: 4, hs: 1, hc: 0, bd: 0, hat: 1, ear: 0, ey: 2, mk: 1 }, 'lantern', 15], ['Sister Ama', 5, { b: 0, sk: 5, hs: 7, hc: 2, bd: 0, hat: 3, ear: 0, ey: 0, mk: 0 }, 'torch', 20]];
  function fromMap(def, o) {
    o = o || {};
    const rows = def.rows || String(def.map || '').replace(/^\n/, '').split('\n'), h = Math.min(MAXH, rows.length), w = Math.min(MAXW, Math.max(...rows.map(r => r.length))), pad = def.pad || ' ';
    const sc = newScene({ n: def.name, w, h, st: def.style || 'ink', day: def.day, auto: 1 });
    let traps = 0, party = 0;
    const who = def.who || {}, count = {};
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const g = rows[y][x] || pad, i = y * w + x;
      if (GLYPH[g] != null) { sc.c[i] = GLYPH[g]; continue; }
      sc.c[i] = def.ground || FLOOR;
      if (g === '"' || g === 'T') continue;
      if (DECO_G[g]) { sc.mk.push({ id: K.uid(), k: DECO_G[g], x, y }); continue; }
      if (g === '^') { sc.mk.push({ id: K.uid(), k: 'trap', x, y, t: (def.traps || [])[traps++] || 'A trap.' }); continue; }
      const L = LABELS.indexOf(g);
      if (L >= 0) { const r = (def.rooms || {})[g] || ['Room ' + g, '']; sc.rm.push({ id: K.uid(), l: g, n: r[0], t: r[1] || '', x, y }); continue; }
      if (g === '@') { const p = PARTY[party++ % PARTY.length]; if (o.party !== false) sc.tk.push(cleanToken({ n: p[0], k: 'pc', c: p[1], f: p[2], li: p[3], hp: p[4], mhp: p[4], x: x + 0.5, y: y + 0.5 }, sc)); continue; }
      const c = who[g];
      if (c) { count[g] = (count[g] || 0) + 1; sc.tk.push(cleanToken({ n: c[0] + (c[5] ? '' : (rows.join('').split(g).length > 2 ? ' ' + count[g] : '')), k: c[1] || 'mon', f: typeof c[2] === 'number' ? faceOf(c[0] + count[g], c[2]) : c[2], hp: c[3], mhp: c[3], c: c[4] == null ? 1 : c[4], s: c[6] || 1, x: x + (c[6] || 1) / 2, y: y + (c[6] || 1) / 2, hid: c[7] ? 1 : 0, tn: c[1] === 'npc' ? 1 : 0, note: c[8] || '' }, sc)); }
    }
    return sc;
  }
  // a map without heroes gets them by its way in (stairs up), or where its ground starts
  function placeParty(sc) {
    if (sc.tk.some(t => t.k === 'pc')) return 0;
    let i = sc.c.indexOf(UP); if (i < 0) i = sc.c.findIndex(c => walk(c) && !isDoor(c)); if (i < 0) return 0;
    const spots = flood(sc, i % sc.w, Math.floor(i / sc.w), walk).filter(j => sc.c[j] !== UP && sc.c[j] !== DOWN && !isDoor(sc.c[j]) && !sc.tk.some(t => cellAt(sc, t.x, t.y) === j)).slice(0, PARTY.length);
    spots.forEach((j, k) => { const p = PARTY[k]; sc.tk.push(cleanToken({ n: p[0], k: 'pc', c: p[1], f: p[2], li: p[3], hp: p[4], mhp: p[4], x: j % sc.w + 0.5, y: Math.floor(j / sc.w) + 0.5 }, sc)); });
    return spots.length;
  }
  function faceOf(seed, b) { const r = K.rng('face:' + seed); return { b, sk: r.int(FACE.sk), hs: r.int(FACE.hs), hc: r.int(FACE.hc), bd: r() < 0.4 ? 1 + r.int(FACE.bd - 1) : 0, hat: r() < 0.5 ? r.int(FACE.hat) : 0, ear: r.int(FACE.ear), ey: r.int(FACE.ey), mk: r() < 0.3 ? 1 + r.int(FACE.mk - 1) : 0 }; }
  // An adventure of several maps: the n-th '>' of a map leads to the n-th '<' of the next one, and back.
  function linkStairs(scenes) {
    const at = (sc, ch) => { const out = []; sc.c.forEach((c, i) => { if (c === ch) out.push([i % sc.w, Math.floor(i / sc.w)]); }); return out; };
    for (let i = 0; i + 1 < scenes.length; i++) {
      const a = scenes[i], b = scenes[i + 1], down = at(a, DOWN), up = at(b, UP);
      down.forEach((d, k) => { const u = up[k]; if (!u) return; a.mk.push({ id: K.uid(), k: 'link', x: d[0], y: d[1], to: b.id, tx: u[0], ty: u[1] }); b.mk.push({ id: K.uid(), k: 'link', x: u[0], y: u[1], to: a.id, tx: d[0], ty: d[1] }); });
    }
  }

  // =========================================================================
  // The generator: dungeon, cave, town, tavern, ship deck, wilderness — from a seed, a style and a size
  // =========================================================================
  const GEN = [['dungeon', 'Dungeon'], ['cave', 'Cave'], ['town', 'Town'], ['tavern', 'Tavern'], ['ship', 'Ship deck'], ['wild', 'Wilderness']];
  const SIZES = { S: [30, 24], M: [44, 34], L: [60, 60] };
  const WORDS = {
    dungeon: { names: ['Guardroom', 'Well chamber', 'Collapsed chapel', 'Larder', 'Barracks', 'Armory', 'Shrine of the Lamp', 'Cistern', 'Kennel', 'Prison cells', 'Scriptorium', 'Bone pit', 'Forge', 'Throne hall', 'Mushroom cellar', 'Torture room', 'Vestry', 'Baths', 'Map room', 'Treasury'],
      what: ['Bunks with damp straw; someone left a half-carved die on a blanket.', 'A dry well; a rope tied to the winch goes down 30 feet into the dark.', 'Pews kicked over; the altar has a fresh candle on it.', 'Smoked hams hang from the ceiling. One of them is not a ham.', 'Old weapon racks, mostly empty; a rusted halberd still stands.', 'Water drips into a stone basin; the basin is warm.', 'Chains on the wall, and chalk tally marks: 212 of them.', 'A long table set for nine, plates thick with dust, one plate clean.', 'Moss covers the floor; it glows faintly when stepped on.', 'Shelves of clay jars, each sealed with wax and a thumbprint.', 'A cold forge; the anvil has a dent shaped like a hand.', 'Piles of bones sorted by size with great care.', 'A carved map of the level on the floor, slightly wrong.', 'A copper bath tub, full, and a towel folded beside it.'],
      secret: ['A loose flagstone hides 30 silver coins and a love letter.', 'The north wall sounds hollow when knocked.', 'A lever behind the tapestry opens the floor.', 'One jar holds a vial of healing.', 'Scratched into the doorframe: "it counts you as you pass".', 'Under the table, a key on a nail.'],
      who: [['Goblin', 7, 1], ['Skeleton', 13, 11], ['Giant rat', 7, 10], ['Cultist', 9, 5], ['Orc', 15, 4], ['Zombie', 22, 11], ['Kobold', 5, 2], ['Gnoll', 22, 10]] },
    cave: { names: ['Dripping hall', 'Bat roost', 'Crystal pocket', 'Underground pool', 'Fungus garden', 'Narrow squeeze', 'Old campsite', 'Echoing gallery', 'Bear den', 'Collapsed shaft', 'Glow-worm grotto', 'Flowstone stair'],
      what: ['Stalactites drip in a slow rhythm, like someone counting.', 'Guano everywhere; the ceiling moves.', 'Purple crystals hum when a light is brought near.', 'Black water, perfectly still, and very cold.', 'Mushrooms as tall as a person; some have been harvested.', 'A cold fire ring and a forgotten boot.', 'Every word comes back three times, the third one wrong.', 'Gnawed bones and a smell of wet fur.', 'Tiny blue lights on the ceiling go dark when anyone speaks.'],
      secret: ['A crack in the wall leads to a hidden pocket with an old pickaxe and a gold nugget.', 'The pool hides a drowned satchel with a map.', 'Behind the flowstone, someone carved a door that was never finished.'],
      who: [['Giant bat', 4, 6], ['Cave bear', 34, 10], ['Gray ooze', 22, 7], ['Troglodyte', 13, 4], ['Giant spider', 26, 11], ['Darkling', 13, 5]] },
    town: { names: ['Smithy', 'Bakery', 'Chandler', 'Town hall', 'Shrine', 'Apothecary', 'Tannery', 'Cooper', 'Weaver', 'Inn', 'Granary', 'Watch house', 'Moneylender', 'Bookbinder', 'Fishmonger', 'Stables'],
      what: ['The owner is arguing with a customer about a bent nail.', 'Warm bread smell; the baker is up since three and says so.', 'Candles of every length, and one with a coin melted into it.', 'Notices on the door: a lost goat, a tax, a wedding.', 'A quiet shrine; the offering bowl holds a single shoe.', 'Jars of leeches labeled with names, not species.', 'The smell reaches the street. Nobody lingers.', 'Barrels in every stage of being a barrel.', 'Looms clatter; the weaver hums the same four notes.', 'The watch captain is asleep at the desk.'],
      secret: ['A trapdoor under the counter leads to a smugglers\u2019 crawlspace.', 'The ledger shows a debt the mayor owes.', 'A loose brick hides a letter signed with a crow.'],
      who: [['Townsfolk', 4, 7, 'npc'], ['Guard', 11, 3, 'npc'], ['Thug', 32, 1], ['Urchin', 3, 6, 'npc'], ['Merchant', 9, 2, 'npc']] },
    tavern: { names: ['Common room', 'Bar', 'Kitchen', 'Storeroom', 'Snug', 'Privy', 'Owner\u2019s room', 'Cellar stairs', 'Back room', 'Guest room'],
      what: ['A fire, a dog asleep in front of it, and a dartboard with one dart.', 'Taps of three ales; the third tap is labeled in a hand nobody recognizes.', 'A stew that has been going for a week, improved daily.', 'Sacks of oats and a cat guarding them on principle.', 'Two old men play a game with rules they invent as they go.', 'Smells of lavender, which is suspicious.', 'Ledgers, a strongbox, and a portrait of a stern goose.', 'Cards on the table; a game left unfinished, with real money.'],
      secret: ['The strongbox has a false bottom with a forged deed.', 'Behind the barrels, a passage to the river.', 'The owner pays a protection fee every Thursday.'],
      who: [['Patron', 4, 7, 'npc'], ['Barkeep', 9, 2, 'npc'], ['Bruiser', 32, 1], ['Bard', 9, 8, 'npc']] },
    ship: { names: ['Bowsprit', 'Forecastle', 'Main deck', 'Mast', 'Quarterdeck', 'Captain\u2019s cabin', 'Hatch to the hold', 'Galley'],
      what: ['Ropes coiled with care, except one, coiled with spite.', 'The ship\u2019s bell has a crack; it rings flat.', 'Barrels of fresh water, two marked "not water".', 'The wheel is lashed in place.', 'Charts weighted down with an apple core.', 'A cook\u2019s pot over a sand-box fire.'],
      secret: ['The captain\u2019s bunk lifts: inside, a second log with different numbers.', 'A cask in the hold breathes.', 'A stowaway hides in the sailbag.'],
      who: [['Sailor', 9, 3, 'npc'], ['Pirate', 11, 1], ['Bosun', 16, 2, 'npc'], ['Sea devil', 22, 4]] },
    wild: { names: ['Crossroads', 'Old ruin', 'Ford', 'Clearing', 'Hunter\u2019s blind', 'Standing stone', 'Burnt farm', 'Shepherd\u2019s hut', 'Hilltop', 'Bramble thicket'],
      what: ['A wooden signpost; every arm points to the same town.', 'Four walls and no roof; ivy holds them up.', 'The river is shallow here, and full of very interested fish.', 'Wildflowers in a perfect ring.', 'A hide made of branches; still warm.', 'A stone as tall as two people, warm on the north side.', 'Ash, a chimney, and a swing still hanging from the oak.'],
      secret: ['A cache under the stone: rope, rations, a silver arrow.', 'Tracks lead away from the ford, then simply stop.', 'Buried in the ruin: a bell with a name on it.'],
      who: [['Wolf', 11, 11], ['Bandit', 11, 1], ['Boar', 11, 10], ['Owlbear', 59, 10], ['Wild dog', 5, 11]] }
  };
  function generate(o) {
    const kind = GEN.some(g => g[0] === o.kind) ? o.kind : 'dungeon', size = SIZES[o.size] ? o.size : 'M', seed = String(o.seed == null ? 'seed' : o.seed);
    const r = K.rng('maptable:' + kind + ':' + size + ':' + seed), [W, H] = SIZES[size];
    const sc = newScene({ w: W, h: H, st: o.st || (kind === 'cave' ? 'stone' : kind === 'town' || kind === 'tavern' ? 'ink' : kind === 'ship' ? 'blue' : 'ink'), n: o.name || GEN.find(g => g[0] === kind)[1] + ' ' + seed, day: kind === 'town' || kind === 'wild' || kind === 'ship' });
    ({ dungeon: genDungeon, cave: genCave, town: genTown, tavern: genTavern, ship: genShip, wild: genWild })[kind](sc, r, size);
    fill(sc, r, WORDS[kind], kind);
    return sc;
  }
  const at = (sc, x, y) => (x < 0 || y < 0 || x >= sc.w || y >= sc.h ? ROCK : sc.c[y * sc.w + x]);
  const put = (sc, x, y, ch) => { if (x >= 0 && y >= 0 && x < sc.w && y < sc.h) sc.c[y * sc.w + x] = ch; };
  const box = (sc, x, y, w, h, ch) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) put(sc, i, j, ch); };
  function walls(sc, from, to) {                              // rock next to what is open becomes wall
    const add = [];
    for (let y = 0; y < sc.h; y++) for (let x = 0; x < sc.w; x++) if (at(sc, x, y) === (from || ROCK) && N8.some(d => { const c = at(sc, x + d[0], y + d[1]); return walk(c); })) add.push([x, y]);
    add.forEach(p => put(sc, p[0], p[1], to || WALL));
  }
  function genDungeon(sc, r, size) {
    const want = { S: 7, M: 11, L: 18 }[size], rooms = [];
    for (let t = 0; t < 500 && rooms.length < want; t++) {
      const w = 4 + r.int(size === 'S' ? 4 : 6), h = 3 + r.int(size === 'S' ? 4 : 5), x = 2 + r.int(sc.w - w - 4), y = 2 + r.int(sc.h - h - 4);
      if (rooms.some(o => x < o.x + o.w + 3 && o.x < x + w + 3 && y < o.y + o.h + 3 && o.y < y + h + 3)) continue;
      rooms.push({ x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1) });
    }
    rooms.forEach(o => box(sc, o.x, o.y, o.w, o.h, FLOOR));
    const inRoom = (x, y) => rooms.findIndex(o => x >= o.x && y >= o.y && x < o.x + o.w && y < o.y + o.h);
    // every room joined to the tree (nearest first), plus a few loops
    const done = [0], edges = [];
    while (done.length < rooms.length) {
      let best = null;
      done.forEach(a => rooms.forEach((o, b) => { if (done.includes(b)) return; const d = Math.abs(rooms[a].cx - o.cx) + Math.abs(rooms[a].cy - o.cy); if (!best || d < best[2]) best = [a, b, d]; }));
      done.push(best[1]); edges.push(best);
    }
    for (let k = 0; k < Math.ceil(rooms.length / 5); k++) { const a = r.int(rooms.length), b = r.int(rooms.length); if (a !== b) edges.push([a, b]); }
    const dig = (x, y) => { if (at(sc, x, y) === ROCK) put(sc, x, y, FLOOR); };
    edges.forEach(([a, b]) => {
      const A = rooms[a], B = rooms[b];
      if (r() < 0.5) { for (let x = Math.min(A.cx, B.cx); x <= Math.max(A.cx, B.cx); x++) dig(x, A.cy); for (let y = Math.min(A.cy, B.cy); y <= Math.max(A.cy, B.cy); y++) dig(B.cx, y); }
      else { for (let y = Math.min(A.cy, B.cy); y <= Math.max(A.cy, B.cy); y++) dig(A.cx, y); for (let x = Math.min(A.cx, B.cx); x <= Math.max(A.cx, B.cx); x++) dig(x, B.cy); }
    });
    walls(sc);
    // doors where a corridor meets a room, between two walls
    for (let y = 1; y < sc.h - 1; y++) for (let x = 1; x < sc.w - 1; x++) {
      if (at(sc, x, y) !== FLOOR || inRoom(x, y) >= 0) continue;
      const lr = at(sc, x - 1, y) === WALL && at(sc, x + 1, y) === WALL, ud = at(sc, x, y - 1) === WALL && at(sc, x, y + 1) === WALL;
      const nextTo = (lr ? [[0, -1], [0, 1]] : ud ? [[-1, 0], [1, 0]] : []).some(d => inRoom(x + d[0], y + d[1]) >= 0);
      if ((lr || ud) && nextTo) put(sc, x, y, r() < 0.1 ? SECRET : r() < 0.2 ? OPEN : DOOR);
    }
    rooms.forEach((o, i) => { if (r() < 0.25) for (let k = 0; k < 3; k++) put(sc, o.x + r.int(o.w), o.y + r.int(o.h), RUBBLE); if (i && r() < 0.15) { box(sc, o.x + 1, o.y + 1, Math.max(1, o.w - 2), Math.max(1, o.h - 2), WATER); } });
    const far = rooms.reduce((b, o, i) => (Math.abs(o.cx - rooms[0].cx) + Math.abs(o.cy - rooms[0].cy) > Math.abs(rooms[b].cx - rooms[0].cx) + Math.abs(rooms[b].cy - rooms[0].cy) ? i : b), 0);
    put(sc, rooms[0].x, rooms[0].y, UP); put(sc, rooms[far].x + rooms[far].w - 1, rooms[far].y + rooms[far].h - 1, DOWN);
    sc._rooms = rooms.map(o => ({ x: o.cx, y: o.cy, box: o }));
    sc._party = [rooms[0].x + 1, rooms[0].y + 1];
  }
  function flood(sc, x, y, ok) { const seen = new Uint8Array(sc.w * sc.h), list = [y * sc.w + x]; seen[list[0]] = 1; for (let k = 0; k < list.length; k++) { const i = list[k], ix = i % sc.w, iy = (i - ix) / sc.w; for (let d = 0; d < 4; d++) { const nx = ix + N8[d][0], ny = iy + N8[d][1]; if (nx < 0 || ny < 0 || nx >= sc.w || ny >= sc.h) continue; const j = ny * sc.w + nx; if (!seen[j] && ok(sc.c[j])) { seen[j] = 1; list.push(j); } } } return list; }
  function spread(sc, r, n, ok) {                              // n cells far apart from each other
    const cand = []; sc.c.forEach((c, i) => { if (ok(c)) cand.push(i); });
    if (!cand.length) return [];
    const out = [cand[r.int(cand.length)]];
    while (out.length < n) { let best = -1, bd = -1; for (let k = 0; k < cand.length; k += 3) { const i = cand[k], d = Math.min(...out.map(j => Math.hypot(i % sc.w - j % sc.w, Math.floor(i / sc.w) - Math.floor(j / sc.w)))); if (d > bd) { bd = d; best = i; } } if (bd < 4) break; out.push(best); }
    return out.map(i => ({ x: i % sc.w, y: Math.floor(i / sc.w) }));
  }
  function genCave(sc, r, size) {
    let g = sc.c.map((c, i) => { const x = i % sc.w, y = Math.floor(i / sc.w); return x < 1 || y < 1 || x >= sc.w - 1 || y >= sc.h - 1 || r() < 0.45; });
    for (let k = 0; k < 5; k++) g = g.map((v, i) => { const x = i % sc.w, y = Math.floor(i / sc.w); if (x < 1 || y < 1 || x >= sc.w - 1 || y >= sc.h - 1) return true; let n = 0; N8.forEach(d => { if (g[(y + d[1]) * sc.w + x + d[0]]) n++; }); return n >= 5 || (n <= 1 && k < 2); });
    sc.c = g.map(v => (v ? ROCK : FLOOR));
    // keep the largest open part
    let best = []; const done = new Uint8Array(sc.w * sc.h);
    sc.c.forEach((c, i) => { if (c !== FLOOR || done[i]) return; const part = flood(sc, i % sc.w, Math.floor(i / sc.w), walk); part.forEach(j => { done[j] = 1; }); if (part.length > best.length) best = part; });
    const keep = new Set(best); sc.c = sc.c.map((c, i) => (keep.has(i) ? c : ROCK));
    const rough = K.rng(r.int(1e9) + ':n');
    sc.c = sc.c.map((c, i) => { if (c !== FLOOR) return c; const v = rough(); return v < 0.05 ? RUBBLE : c; });
    const pools = spread(sc, r, size === 'L' ? 4 : 2, c => c === FLOOR);
    pools.forEach(p => disc(sc, p.x + 0.5, p.y + 0.5, 1.6 + r() * 1.5).forEach(i => { if (sc.c[i] === FLOOR) sc.c[i] = WATER; }));
    sc._rooms = spread(sc, r, { S: 6, M: 9, L: 14 }[size], c => c === FLOOR);
    if (sc._rooms.length) { put(sc, sc._rooms[sc._rooms.length - 1].x, sc._rooms[sc._rooms.length - 1].y + 0, DOWN); sc._party = [sc._rooms[0].x, sc._rooms[0].y]; }
  }
  function genTown(sc, r, size) {
    box(sc, 0, 0, sc.w, sc.h, GRASS);
    const sx = [], sy = [];
    for (let x = 2 + r.int(4); x < sc.w - 3; x += 9 + r.int(5)) sx.push(x);
    for (let y = 2 + r.int(3); y < sc.h - 3; y += 8 + r.int(4)) sy.push(y);
    sx.forEach(x => box(sc, x, 0, 2, sc.h, FLOOR)); sy.forEach(y => box(sc, 0, y, sc.w, 2, FLOOR));
    const rooms = [];
    const xs = [0].concat(sx.map(x => x + 2)), ys = [0].concat(sy.map(y => y + 2)), xe = sx.concat([sc.w]), ye = sy.concat([sc.h]);
    for (let a = 0; a < xs.length; a++) for (let b = 0; b < ys.length; b++) {
      const bx = xs[a] + 1, by = ys[b] + 1, bw = xe[a] - xs[a] - 2, bh = ye[b] - ys[b] - 2;
      if (bw < 5 || bh < 4) continue;
      if (r() < 0.14) { const c = disc(sc, bx + bw / 2, by + bh / 2, Math.min(bw, bh) / 2.2); c.forEach(i => { sc.c[i] = FLOOR; }); sc.mk.push({ id: K.uid(), k: 'well', x: Math.floor(bx + bw / 2), y: Math.floor(by + bh / 2) }); rooms.push({ x: Math.floor(bx + bw / 2) - 1, y: Math.floor(by + bh / 2), name: 'Market square' }); continue; }
      // one or two houses in the block, each with a door to a street
      const two = bw >= 11 && r() < 0.7, parts = two ? [[bx, Math.floor(bw / 2) - 1], [bx + Math.floor(bw / 2), bw - Math.floor(bw / 2)]] : [[bx, bw]];
      parts.forEach(([hx, hw]) => {
        const hh = Math.max(4, bh - r.int(2)), hy = by + (bh - hh);
        box(sc, hx, hy, hw, hh, WALL); box(sc, hx + 1, hy + 1, hw - 2, hh - 2, WOOD);
        const dx = hx + 1 + r.int(Math.max(1, hw - 2)), downSide = ye[b] < sc.h;
        put(sc, dx, downSide ? hy + hh - 1 : hy, DOOR);
        if (!downSide) put(sc, dx, hy + hh - 1, DOOR);
        rooms.push({ x: hx + 1 + ((hw - 2) >> 1), y: hy + 1 + ((hh - 2) >> 1), box: { x: hx + 1, y: hy + 1, w: hw - 2, h: hh - 2 } });
      });
    }
    // trees in what is left of the grass
    for (let i = 0; i < sc.w * sc.h; i++) if (sc.c[i] === GRASS && r() < 0.07) { const x = i % sc.w, y = Math.floor(i / sc.w); if (N8.every(d => at(sc, x + d[0], y + d[1]) !== DOOR)) sc.c[i] = TREE; }
    sc._rooms = rooms; sc._party = [sx[0] || 3, (sy[0] || 3)];
  }
  function genTavern(sc, r, size) {
    box(sc, 0, 0, sc.w, sc.h, GRASS);
    const bw = Math.min(sc.w - 6, { S: 22, M: 30, L: 40 }[size]), bh = Math.min(sc.h - 6, { S: 15, M: 20, L: 28 }[size]), bx = 3, by = 3;
    box(sc, bx, by, bw, bh, WALL); box(sc, bx + 1, by + 1, bw - 2, bh - 2, WOOD);
    // split the house into rooms (each split gets a door), the biggest is the common room
    const parts = [{ x: bx + 1, y: by + 1, w: bw - 2, h: bh - 2 }], out = [];
    while (parts.length) {
      const p = parts.pop();
      const can = p.w * p.h > 60 && (p.w > 8 || p.h > 7) && out.length + parts.length < { S: 5, M: 8, L: 11 }[size];
      if (!can) { out.push(p); continue; }
      if (p.w >= p.h) { const cut = p.x + 3 + r.int(p.w - 6); for (let y = p.y; y < p.y + p.h; y++) put(sc, cut, y, WALL); put(sc, cut, p.y + 1 + r.int(p.h - 2), DOOR); parts.push({ x: p.x, y: p.y, w: cut - p.x, h: p.h }, { x: cut + 1, y: p.y, w: p.x + p.w - cut - 1, h: p.h }); }
      else { const cut = p.y + 3 + r.int(p.h - 6); for (let x = p.x; x < p.x + p.w; x++) put(sc, x, cut, WALL); put(sc, p.x + 1 + r.int(p.w - 2), cut, DOOR); parts.push({ x: p.x, y: p.y, w: p.w, h: cut - p.y }, { x: p.x, y: cut + 1, w: p.w, h: p.y + p.h - cut - 1 }); }
    }
    // a wall may have cut through an earlier door: open the way again
    for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) if (at(sc, x, y) === DOOR && !(((at(sc, x - 1, y) === WOOD) && (at(sc, x + 1, y) === WOOD)) || ((at(sc, x, y - 1) === WOOD) && (at(sc, x, y + 1) === WOOD)))) put(sc, x, y, WALL);
    out.sort((a, b) => b.w * b.h - a.w * a.h);
    // doors again between rooms that have none left: through any shared wall
    const roomOf = (x, y) => out.findIndex(p => x >= p.x && y >= p.y && x < p.x + p.w && y < p.y + p.h);
    for (let pass = 0; pass < 3; pass++) {
      const reach = new Set(flood(sc, out[0].x, out[0].y, walk));
      out.forEach((p, k) => {
        if (reach.has(p.y * sc.w + p.x)) return;
        for (let y = p.y - 1; y <= p.y + p.h; y++) for (let x = p.x - 1; x <= p.x + p.w; x++) {
          if (at(sc, x, y) !== WALL) continue;
          const a = [[x - 1, y], [x + 1, y]], b = [[x, y - 1], [x, y + 1]];
          for (const pr of [a, b]) { const i = roomOf(pr[0][0], pr[0][1]), j = roomOf(pr[1][0], pr[1][1]); if (i >= 0 && j >= 0 && i !== j && (reach.has(pr[0][1] * sc.w + pr[0][0]) || reach.has(pr[1][1] * sc.w + pr[1][0]))) { put(sc, x, y, DOOR); return; } }
        }
      });
    }
    const main = out[0];
    put(sc, main.x + (main.w >> 1), by + bh - 1, DOOR); put(sc, main.x + (main.w >> 1), by + bh, FLOOR);
    for (let y = by + bh + 1; y < sc.h; y++) put(sc, main.x + (main.w >> 1), y, FLOOR);
    for (let k = 0; k < Math.floor(main.w * main.h / 14); k++) { const x = main.x + 1 + r.int(Math.max(1, main.w - 2)), y = main.y + 1 + r.int(Math.max(1, main.h - 2)); if (!sc.mk.some(m => Math.abs(m.x - x) < 2 && Math.abs(m.y - y) < 2)) sc.mk.push({ id: K.uid(), k: 'table', x, y }); }
    sc.mk.push({ id: K.uid(), k: 'fire', x: main.x, y: main.y });
    const names = ['Common room', 'Bar', 'Kitchen', 'Storeroom', 'Snug', 'Back room', 'Owner\u2019s room', 'Guest room', 'Guest room', 'Pantry', 'Washroom'];
    out.forEach((p, k) => { if (k === 2) sc.mk.push({ id: K.uid(), k: 'barrel', x: p.x, y: p.y }); if (k === 3) put(sc, p.x + p.w - 1, p.y + p.h - 1, DOWN); if (k >= 6) sc.mk.push({ id: K.uid(), k: 'bed', x: p.x, y: p.y }); });
    for (let i = 0; i < sc.w * sc.h; i++) if (sc.c[i] === GRASS && r() < 0.05) sc.c[i] = TREE;
    sc._rooms = out.map((p, k) => ({ x: p.x + (p.w >> 1), y: p.y + (p.h >> 1), name: names[k] || 'Room', box: p }));
    sc._party = [main.x + (main.w >> 1), Math.min(sc.h - 1, by + bh + 1)];
  }
  function genShip(sc, r, size) {
    box(sc, 0, 0, sc.w, sc.h, WATER);
    const len = sc.w - 6, mid = sc.h >> 1, beam = Math.min(mid - 3, { S: 5, M: 7, L: 11 }[size]), x0 = 3;
    for (let i = 0; i < len; i++) {
      const t = i / len, half = Math.round(beam * (t < 0.7 ? Math.min(1, 0.55 + t * 1.2) : Math.max(0.12, (1 - t) / 0.3)));
      for (let y = mid - half; y <= mid + half; y++) put(sc, x0 + i, y, Math.abs(y - mid) === half || i === 0 ? WALL : WOOD);
    }
    put(sc, x0 + len, mid, WALL);
    const cab = Math.floor(len * 0.18);                       // the cabin at the stern
    for (let y = mid - beam + 1; y <= mid + beam - 1; y++) put(sc, x0 + cab, y, WALL);
    put(sc, x0 + cab, mid, DOOR);
    [0.38, 0.62].forEach(t => put(sc, x0 + Math.floor(len * t), mid, WALL));
    put(sc, x0 + Math.floor(len * 0.5), mid - 2, DOWN); put(sc, x0 + Math.floor(len * 0.8), mid + 1, DOWN);
    for (let k = 0; k < 6; k++) sc.mk.push({ id: K.uid(), k: r() < 0.5 ? 'barrel' : 'crate', x: x0 + cab + 2 + r.int(len - cab - 8), y: mid + (r() < 0.5 ? -1 : 1) * (2 + r.int(Math.max(1, beam - 3))) });
    sc.mk.push({ id: K.uid(), k: 'table', x: x0 + 2, y: mid }); sc.mk.push({ id: K.uid(), k: 'chest', x: x0 + 1, y: mid - 1 });
    // a plank to a little pier at the bottom
    const px = x0 + Math.floor(len * 0.45);
    for (let y = mid + beam; y < sc.h; y++) put(sc, px, y, WOOD);
    put(sc, px, mid + beam, OPEN);
    box(sc, px - 3, sc.h - 2, 7, 2, WOOD);
    sc._rooms = [{ x: x0 + 2, y: mid + 1, name: 'Captain\u2019s cabin' }, { x: x0 + Math.floor(len * 0.3), y: mid + 2, name: 'Quarterdeck' }, { x: x0 + Math.floor(len * 0.5), y: mid + 2 }, { x: x0 + Math.floor(len * 0.75), y: mid - 2, name: 'Forecastle' }, { x: x0 + len - 3, y: mid, name: 'Bowsprit' }];
    sc._party = [px, sc.h - 2];
  }
  function genWild(sc, r, size) {
    // value noise: a few octaves on a coarse grid
    const noise = (sx, salt) => { const g = {}, R = K.rng(r.int(1e9) + ':' + salt), v = (i, j) => { const k = i + ',' + j; if (g[k] == null) g[k] = R(); return g[k]; }; return (x, y) => { const fx = x / sx, fy = y / sx, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, w = fy - j, s = t => t * t * (3 - 2 * t); const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1); return a + (b - a) * s(u) + (c - a) * s(w) + (a - b - c + d) * s(u) * s(w); }; };
    const trees = noise(7, 't'), rocks = noise(4, 'r');
    for (let y = 0; y < sc.h; y++) for (let x = 0; x < sc.w; x++) { const t = trees(x, y), k = rocks(x, y); put(sc, x, y, t > 0.66 ? TREE : k > 0.82 ? RUBBLE : GRASS); }
    // a river from top to bottom, a road from left to right, a bridge where they meet
    let rx = Math.floor(sc.w * (0.3 + r() * 0.4));
    const road = Math.floor(sc.h * (0.35 + r() * 0.3));
    for (let y = 0; y < sc.h; y++) { rx = K.clamp(rx + r.int(3) - 1, 4, sc.w - 6); for (let k = 0; k < 3; k++) put(sc, rx + k, y, WATER); if (y === road) sc._bridge = rx; }
    let ry = road;
    for (let x = 0; x < sc.w; x++) { if (x % 4 === 0) ry = K.clamp(ry + r.int(3) - 1, 3, sc.h - 4); for (let k = 0; k < 2; k++) put(sc, x, ry + k, at(sc, x, ry + k) === WATER ? WOOD : FLOOR); }
    // a ruin: four broken walls
    const ux = r() < 0.5 ? 3 + r.int(Math.max(1, sc._bridge - 12)) : sc._bridge + 5 + r.int(Math.max(1, sc.w - sc._bridge - 14)), uy = road > sc.h / 2 ? 3 + r.int(4) : sc.h - 11 + r.int(3);
    box(sc, ux, uy, 8, 7, FLOOR); for (let i = 0; i < 8; i++) { if (r() < 0.75) put(sc, ux + i, uy, WALL); if (r() < 0.75) put(sc, ux + i, uy + 6, WALL); } for (let j = 0; j < 7; j++) { if (r() < 0.75) put(sc, ux, uy + j, WALL); if (r() < 0.75) put(sc, ux + 7, uy + j, WALL); }
    put(sc, ux + 3, uy + 6, FLOOR); put(sc, ux + 4, uy + 6, FLOOR);
    sc.mk.push({ id: K.uid(), k: 'statue', x: ux + 4, y: uy + 3 });
    const camp = spread(sc, r, 1, c => c === GRASS)[0];
    if (camp) sc.mk.push({ id: K.uid(), k: 'fire', x: camp.x, y: camp.y });
    sc._rooms = [{ x: ux + 2, y: uy + 2, name: 'Old ruin' }, { x: sc._bridge + 1, y: road, name: 'Ford' }].concat(spread(sc, r, { S: 3, M: 5, L: 8 }[size], c => c === GRASS));
    sc._party = [1, road];
  }
  // names, notes, creatures, traps and the party for what was generated
  function fill(sc, r, words, kind) {
    const names = r.shuffle(words.names.slice()), what = r.shuffle(words.what.slice()), secret = r.shuffle(words.secret.slice());
    (sc._rooms || []).forEach((o, k) => {
      if (!walk(at(sc, o.x, o.y))) return;
      const n = o.name || names[k % names.length], note = what[k % what.length] + (k % 3 === 1 && secret.length ? ' Secret: ' + secret[(k / 3 | 0) % secret.length] : '');
      sc.rm.push({ id: K.uid(), l: LABELS[k] || String(k + 1), n, t: note, x: o.x, y: o.y });
      if (k && r() < 0.55 && words.who.length) {
        const w = r.pick(words.who), many = 1 + r.int(kind === 'town' ? 2 : 3), bx = o.box || { x: o.x - 1, y: o.y - 1, w: 3, h: 3 };
        for (let i = 0; i < many; i++) { const x = bx.x + r.int(bx.w), y = bx.y + r.int(bx.h); if (!walk(at(sc, x, y))) continue; sc.tk.push(cleanToken({ n: w[0] + (many > 1 ? ' ' + (i + 1) : ''), k: w[3] || 'mon', hp: w[1], mhp: w[1], f: faceOf(w[0] + r.int(1e6), kindFace(w[0])), c: w[2], x: x + 0.5, y: y + 0.5, tn: w[3] === 'npc' ? 1 : 0 }, sc)); }
      }
      if (k && kind === 'dungeon' && r() < 0.3) { const x = o.x + (r() < 0.5 ? 1 : -1), y = o.y; if (at(sc, x, y) === FLOOR) sc.mk.push({ id: K.uid(), k: r() < 0.5 ? 'chest' : 'statue', x, y }); }
    });
    if (kind === 'dungeon' || kind === 'cave') {
      const spots = []; sc.c.forEach((c, i) => { if (c === FLOOR && !sc.rm.some(x => x.y * sc.w + x.x === i)) spots.push(i); });
      const traps = ['Pressure plate: darts from the walls (DC 13 Dex, 2d6).', 'Hidden pit, 10 feet, spikes at the bottom (DC 12 Dex, 1d10).', 'A tripwire rings a bell somewhere ahead: whoever listens is coming.', 'Loose ceiling: the next loud noise brings it down (DC 14 Dex, 3d6).', 'Slick moss: DC 11 Dex or fall prone and slide 10 feet.'];
      for (let k = 0; k < { S: 2, M: 3, L: 5 }[Object.keys(SIZES).find(s => SIZES[s][0] === sc.w) || 'M']; k++) { const i = spots[r.int(spots.length)]; if (i != null) sc.mk.push({ id: K.uid(), k: 'trap', x: i % sc.w, y: Math.floor(i / sc.w), t: traps[k % traps.length] }); }
    }
    if (sc._party) { const [px, py] = sc._party; PARTY.forEach((p, k) => { const x = px + (k % 2), y = py + (k >> 1); const ok = walk(at(sc, x, y)) ? [x, y] : [px, py]; sc.tk.push(cleanToken({ n: p[0], k: 'pc', c: p[1], f: p[2], li: p[3], hp: p[4], mhp: p[4], x: ok[0] + 0.5, y: ok[1] + 0.5 }, sc)); }); }
    delete sc._rooms; delete sc._party; delete sc._bridge;
  }
  const kindFace = n => (/skelet|zombie|ghoul|ghost|lich|mummy/i.test(n) ? 2 : /rat|wolf|dog|bear|boar|bat|owlbear/i.test(n) ? 1 : /ooze|slime|jelly/i.test(n) ? 3 : /spider|beetle|centipede/i.test(n) ? 4 : /devil|demon|imp|darkling|troglodyte/i.test(n) ? 6 : 0);
  // all ground reached from the first walkable cell (doors, secret ones too, are ways)
  function connected(sc) {
    const i = sc.c.findIndex(walk);
    if (i < 0) return true;
    return flood(sc, i % sc.w, Math.floor(i / sc.w), walk).length === sc.c.filter(walk).length;
  }

  // =========================================================================
  // Monsters to pick from: name, hit points, face, color, size
  // =========================================================================
  const BEASTS = [['Goblin', 7, 0, 4], ['Hobgoblin', 11, 0, 1], ['Kobold', 5, 6, 2], ['Orc', 15, 0, 4], ['Ogre', 59, 0, 10, 2], ['Troll', 84, 0, 9, 2], ['Skeleton', 13, 2, 11], ['Zombie', 22, 2, 11], ['Ghoul', 22, 2, 9], ['Wight', 45, 2, 5], ['Ghost', 45, 2, 8], ['Giant rat', 7, 1, 10], ['Wolf', 11, 1, 11], ['Dire wolf', 37, 1, 11, 2], ['Brown bear', 34, 1, 10, 2], ['Owlbear', 59, 1, 10, 2], ['Giant spider', 26, 4, 11, 2], ['Swarm of bats', 22, 1, 11], ['Gray ooze', 22, 3, 7], ['Gelatinous cube', 84, 3, 9, 3], ['Bandit', 11, 0, 1], ['Bandit captain', 65, 0, 1], ['Cultist', 9, 0, 5], ['Cult fanatic', 33, 0, 5], ['Guard', 11, 0, 3], ['Knight', 52, 0, 3], ['Mage', 40, 0, 5], ['Imp', 10, 6, 1], ['Mimic', 58, 5, 10], ['Young dragon', 136, 5, 1, 3], ['Basilisk', 52, 5, 9, 2], ['Will-o\u2019-wisp', 22, 3, 8]];

  const Model = { ROCK, WALL, FLOOR, RUBBLE, WATER, WOOD, GRASS, TREE, DOOR, OPEN, SECRET, UP, DOWN, CELLS, blocks, walk, solid, isDoor, rle, unrle, bytesIn, bytesOut, clear, sees, look, lit, lightR, LIGHTS, region, border, setFog, disc, poly, inPoly, steps, hexSteps, say, UNITS, roll, newScene, cleanScene, packScene, cleanToken, cleanAdv, packAdv, clean, merge, mergeScenes, tableView, initials, TILE, tableLink, readTable, fromMap, linkStairs, generate, connected, flood, GEN, SIZES, STYLES, KINDS, DECOR, CONDS, TEMPLATES, BEASTS, FACE, kindFace, faceOf, placeParty, cellAt, MAXW, MAXH, PARTY, LABELS };
  if (NODE) { module.exports = Model; return; }
  if (typeof window.Cade === 'undefined') return;
  // =========================================================================
  // Drawing: a map at B pixels a cell, in one of three styles. Keeper and table share it.
  // =========================================================================
  Cade.loadCSS('maptable.css');
  const ID = 'maptable', BASE = './txt/widgets/maptable/', MAPS_URL = BASE + 'maptable-maps.js', NET_URL = './txt/widgets/partynet/partynet.js', QR_URL = './txt/widgets/qr/qr-core.js';
  const PAL = {
    ink: { bg: '#e6d7b6', floor: '#f6eedb', line: '#3b2a1a', grid: 'rgba(59,42,26,.17)', water: '#a7c9cf', wave: 'rgba(38,82,96,.5)', wood: '#e3c89e', plank: 'rgba(98,64,30,.33)', grass: '#d8e0b4', blade: 'rgba(84,104,44,.55)', tree: '#88a160', treeEdge: '#3d4d28', rubble: 'rgba(59,42,26,.55)', wall: '#c9b791', hatch: 'rgba(59,42,26,.5)', fog: [43, 33, 24], label: '#8a2f1c', deco: '#5b4128', decoFill: '#ead9b5', glow: [255, 170, 80] },
    blue: { bg: '#163a62', floor: '#1e4b7c', line: '#eaf2ff', grid: 'rgba(234,242,255,.2)', water: '#245d93', wave: 'rgba(200,225,255,.45)', wood: '#24578a', plank: 'rgba(234,242,255,.22)', grass: '#1f5578', blade: 'rgba(200,240,220,.38)', tree: '#2a6b78', treeEdge: '#cfe6ff', rubble: 'rgba(234,242,255,.55)', wall: '#183f69', hatch: 'rgba(234,242,255,.32)', fog: [8, 20, 36], label: '#ffd27a', deco: '#eaf2ff', decoFill: '#2a5c90', glow: [160, 210, 255] },
    stone: { bg: '#121215', floor: '#4a4a50', line: '#a7a9b2', grid: 'rgba(255,255,255,.07)', water: '#1d3b4d', wave: 'rgba(140,190,215,.35)', wood: '#56412e', plank: 'rgba(0,0,0,.35)', grass: '#2e3a28', blade: 'rgba(150,180,120,.35)', tree: '#1f3020', treeEdge: '#5d7a4f', rubble: 'rgba(170,170,180,.5)', wall: '#6c6e77', hatch: 'rgba(0,0,0,.4)', fog: [4, 4, 6], label: '#f2c46b', deco: '#c9cbd2', decoFill: '#4a4b52', glow: [255, 160, 70] }
  };
  const openCell = c => !M.solid(c);
  // the picture of the ground, in tiles of TS × TS cells (a stroke paints again only the tiles it touched)
  const TS = 8;
  function paintBase(m, o) {
    const B = K.clamp(Math.floor(Math.sqrt(3.4e6 / (m.w * m.h))), 14, 40), tw = Math.ceil(m.w / TS), th = Math.ceil(m.h / TS), tiles = [];
    for (let ty = 0; ty < th; ty++) for (let tx = 0; tx < tw; tx++) { const c = document.createElement('canvas'); c.width = Math.min(TS, m.w - tx * TS) * B; c.height = Math.min(TS, m.h - ty * TS) * B; tiles.push(c); }
    const base = { B, tw, th, tiles, todo: { i: 0, o } };
    if (o.now) { paintArea(base, m, o, 0, 0, m.w - 1, m.h - 1); base.todo = null; }
    return base;
  }
  // a large map is painted a few tiles a frame, so that nothing waits for it
  function stepBase(base, m, ms) {
    const t0 = performance.now(), td = base.todo;
    while (td && td.i < base.tiles.length && performance.now() - t0 < ms) { const tx = td.i % base.tw, ty = (td.i / base.tw) | 0; paintArea(base, m, td.o, tx * TS, ty * TS, Math.min(m.w - 1, tx * TS + TS - 1), Math.min(m.h - 1, ty * TS + TS - 1)); td.i++; }
    if (td && td.i >= base.tiles.length) base.todo = null;
  }
  function paintArea(base, m, o, ax, ay, bx, by) {
    ax = Math.max(0, ax); ay = Math.max(0, ay); bx = Math.min(m.w - 1, bx); by = Math.min(m.h - 1, by);
    for (let ty = Math.floor(ay / TS); ty <= Math.floor(by / TS); ty++) for (let tx = Math.floor(ax / TS); tx <= Math.floor(bx / TS); tx++) {
      const g = base.tiles[ty * base.tw + tx].getContext('2d');
      g.save(); g.translate(-tx * TS * base.B, -ty * TS * base.B);
      paintPart(g, base.B, m, o, Math.max(ax, tx * TS), Math.max(ay, ty * TS), Math.min(bx, tx * TS + TS - 1), Math.min(by, ty * TS + TS - 1));
      g.restore();
    }
  }
  function paintPart(g, B, m, o, ax, ay, bx, by) {
    const w = m.w, h = m.h, pal = PAL[m.st] || PAL.ink, c = m.c, keeper = o.keeper;
    const R = i => K.rng('cell:' + i), cell = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? M.ROCK : c[y * w + x]);
    const x0 = Math.max(0, ax - 2), y0 = Math.max(0, ay - 2), x1 = Math.min(w - 1, bx + 2), y1 = Math.min(h - 1, by + 2);
    const each = fn => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fn(x, y, c[y * w + x], x * B, y * B); };
    g.save(); g.beginPath(); g.rect(ax * B, ay * B, (bx - ax + 1) * B, (by - ay + 1) * B); g.clip();
    g.fillStyle = pal.bg; g.fillRect(ax * B, ay * B, (bx - ax + 1) * B, (by - ay + 1) * B);
    // the rock: parchment stains, blueprint lines, dark grain
    if (m.st === 'ink') each((x, y, ch, X, Y) => { const r = R(y * w + x + 99); if (r() < 0.12) { g.fillStyle = 'rgba(120,90,50,' + (0.03 + r() * 0.05) + ')'; g.beginPath(); g.arc(X + r() * B, Y + r() * B, B * (0.4 + r() * 0.8), 0, 7); g.fill(); } });
    if (m.st === 'blue') { g.strokeStyle = 'rgba(234,242,255,.05)'; g.lineWidth = 1; g.beginPath(); for (let k = -h * B; k < w * B; k += B / 3) { g.moveTo(k, 0); g.lineTo(k + h * B, h * B); } g.stroke(); }
    if (m.st === 'stone') each((x, y, ch, X, Y) => { const r = R(y * w + x + 98); for (let k = 0; k < 3; k++) { g.fillStyle = 'rgba(255,255,255,' + (r() * 0.03) + ')'; g.fillRect(X + r() * B, Y + r() * B, 2, 2); } });
    if (o.pic) cutDraw(g, o.pic, o.picRect || [0, 0, o.pic.width, o.pic.height], 0, 0, w * B, h * B);
    // the ground
    each((x, y, ch, X, Y) => {
      if (!openCell(ch)) { if (o.pic && ch === M.WALL && keeper) { g.fillStyle = 'rgba(200,40,40,.3)'; g.fillRect(X, Y, B, B); } else if (o.pic && !keeper) { g.fillStyle = pal.bg; g.globalAlpha = 0.0; } return; }
      if (o.pic) return;
      const fill = ch === M.WATER ? pal.water : ch === M.WOOD ? pal.wood : ch === M.GRASS || ch === M.TREE ? pal.grass : pal.floor;
      g.fillStyle = fill; g.fillRect(X - 0.5, Y - 0.5, B + 1, B + 1);
      if (m.st === 'stone' && (ch === M.FLOOR || ch === M.RUBBLE || M.isDoor(ch) || ch === M.UP || ch === M.DOWN)) { const r = R(y * w + x); g.fillStyle = 'rgba(' + (r() < 0.5 ? '255,255,255,' : '0,0,0,') + (r() * 0.07) + ')'; g.fillRect(X + 1, Y + 1, B - 2, B - 2); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; g.strokeRect(X + 1.5, Y + 1.5, B - 3, B - 3); }
      if (m.st === 'ink' && ch === M.FLOOR && R(y * w + x)() < 0.08) { g.fillStyle = 'rgba(120,90,50,.08)'; g.fillRect(X, Y, B, B); }
    });
    g.globalAlpha = 1;
    // what grows and flows
    if (!o.pic) each((x, y, ch, X, Y) => {
      const r = R(y * w + x + 7);
      if (ch === M.WATER) { g.strokeStyle = pal.wave; g.lineWidth = Math.max(1, B / 18); for (let k = 0; k < 2; k++) { const yy = Y + B * (0.3 + k * 0.4) + (r() - 0.5) * B * 0.1, xx = X + B * (0.1 + r() * 0.2); g.beginPath(); g.moveTo(xx, yy); g.quadraticCurveTo(xx + B * 0.15, yy - B * 0.1, xx + B * 0.3, yy); g.quadraticCurveTo(xx + B * 0.45, yy + B * 0.1, xx + B * 0.6, yy); g.stroke(); } }
      else if (ch === M.WOOD) { g.strokeStyle = pal.plank; g.lineWidth = 1; g.beginPath(); for (let k = 1; k < 3; k++) { g.moveTo(X, Y + k * B / 3); g.lineTo(X + B, Y + k * B / 3); } const s = (x + y * 3) % 3; g.moveTo(X + B * (0.3 + s * 0.2), Y); g.lineTo(X + B * (0.3 + s * 0.2), Y + B / 3); g.stroke(); }
      else if (ch === M.GRASS) { g.strokeStyle = pal.blade; g.lineWidth = Math.max(1, B / 20); g.beginPath(); for (let k = 0; k < 3; k++) { const gx = X + r() * B, gy = Y + B * 0.3 + r() * B * 0.6; g.moveTo(gx, gy); g.lineTo(gx - B * 0.05, gy - B * 0.18); g.moveTo(gx, gy); g.lineTo(gx + B * 0.06, gy - B * 0.16); } g.stroke(); }
      else if (ch === M.RUBBLE) { g.fillStyle = pal.rubble; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(X + r() * B, Y + r() * B, B * (0.04 + r() * 0.06), 0, 7); g.fill(); } }
    });
    // the grid, only on open ground
    if (o.grid !== false) {
      g.save(); g.beginPath();
      each((x, y, ch, X, Y) => { if (openCell(ch)) g.rect(X, Y, B, B); });
      g.clip(); g.strokeStyle = o.pic ? 'rgba(255,255,255,.4)' : pal.grid; g.lineWidth = 1; g.beginPath();
      if (o.hex) each((x, y, ch) => { if (openCell(ch)) hexPath(g, (x + 0.5 + (y & 1) * 0.5) * B, (y + 0.5) * B, B); });
      else { for (let x = x0; x <= x1 + 1; x++) { g.moveTo(x * B + 0.5, y0 * B); g.lineTo(x * B + 0.5, (y1 + 1) * B); } for (let y = y0; y <= y1 + 1; y++) { g.moveTo(x0 * B, y * B + 0.5); g.lineTo((x1 + 1) * B, y * B + 0.5); } }
      g.stroke(); g.restore();
    }
    if (!o.pic) {
      // stone that touches the ground: hatching (ink, blue) or raised blocks (stone)
      each((x, y, ch, X, Y) => {
        if (openCell(ch)) return;
        let near = false; for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) if (openCell(cell(x + d[0], y + d[1]))) { near = true; break; }
        if (ch !== M.WALL && !near) return;
        const r = R(y * w + x + 3);
        if (m.st === 'stone') {
          g.fillStyle = K.mix(pal.wall, r() < 0.5 ? '#000000' : '#ffffff', r() * 0.12); g.fillRect(X, Y, B, B);
          g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = Math.max(1, B / 24); g.beginPath();
          for (let k = 0; k < 3; k++) { const yy = Y + k * B / 3; g.moveTo(X, yy + 0.5); g.lineTo(X + B, yy + 0.5); const off = ((y * 3 + k) % 2) * B / 2; for (let bx = off; bx < B; bx += B) { g.moveTo(X + bx + 0.5, yy); g.lineTo(X + bx + 0.5, yy + B / 3); } }
          g.stroke(); g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(X, Y, B, Math.max(1, B / 16));
          return;
        }
        if (ch === M.WALL) { g.fillStyle = pal.wall; g.fillRect(X, Y, B, B); }
        g.save(); g.beginPath(); g.rect(X, Y, B, B); g.clip(); g.strokeStyle = pal.hatch; g.lineWidth = Math.max(1, B / 22);
        for (let k = 0; k < 2; k++) {
          const a = r() * Math.PI, cx = X + B * (0.25 + r() * 0.5), cy = Y + B * (0.25 + r() * 0.5), dx = Math.cos(a), dy = Math.sin(a), L = B * 0.55;
          g.beginPath(); for (let s = -2; s <= 2; s++) { const qx = -dy * s * B * 0.11, qy = dx * s * B * 0.11; g.moveTo(cx + qx - dx * L / 2, cy + qy - dy * L / 2); g.lineTo(cx + qx + dx * L / 2, cy + qy + dy * L / 2); } g.stroke();
        }
        g.restore();
      });
      // the line between ground and stone
      g.strokeStyle = pal.line; g.lineCap = 'round'; g.lineWidth = Math.max(2, B * (m.st === 'blue' ? 0.1 : 0.14)); g.beginPath();
      each((x, y, ch, X, Y) => {
        if (!openCell(ch)) return;
        if (!openCell(cell(x, y - 1))) { g.moveTo(X, Y); g.lineTo(X + B, Y); }
        if (!openCell(cell(x, y + 1))) { g.moveTo(X, Y + B); g.lineTo(X + B, Y + B); }
        if (!openCell(cell(x - 1, y))) { g.moveTo(X, Y); g.lineTo(X, Y + B); }
        if (!openCell(cell(x + 1, y))) { g.moveTo(X + B, Y); g.lineTo(X + B, Y + B); }
      });
      g.stroke();
    }
    // trees, doors, stairs, things
    each((x, y, ch, X, Y) => {
      if (ch === M.TREE) { const r = R(y * w + x + 11), rr = B * (0.42 + r() * 0.12), cx = X + B / 2 + (r() - 0.5) * B * 0.15, cy = Y + B / 2 + (r() - 0.5) * B * 0.15; g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.arc(cx + B * 0.08, cy + B * 0.1, rr, 0, 7); g.fill(); g.fillStyle = pal.tree; g.strokeStyle = pal.treeEdge; g.lineWidth = Math.max(1, B / 20); g.beginPath(); for (let k = 0; k <= 9; k++) { const a = k / 9 * Math.PI * 2, q = rr * (0.86 + 0.14 * Math.cos(k * 2.7 + x)); g[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * q, cy + Math.sin(a) * q); } g.closePath(); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(cx - rr * 0.3, cy - rr * 0.3, rr * 0.35, 0, 7); g.fill(); }
      else if (M.isDoor(ch)) drawDoor(g, X, Y, B, ch, openCell(cell(x - 1, y)) && openCell(cell(x + 1, y)) ? 'v' : 'h', pal, keeper);
      else if (ch === M.UP || ch === M.DOWN) drawStairs(g, X, Y, B, ch === M.DOWN, pal, openCell(cell(x - 1, y)) && openCell(cell(x + 1, y)) ? 'h' : 'v');
    });
    (m.mk || []).forEach(k => { if (k[0] >= x0 && k[0] <= x1 && k[1] >= y0 && k[1] <= y1) drawDeco(g, k[0] * B, k[1] * B, B, k[2], pal); });
    g.restore();
  }
  // a part of a picture, kept inside the picture (Safari draws nothing for a part that reaches outside it)
  function cutDraw(g, img, r, dx, dy, dw, dh) {
    const iw = img.width, ih = img.height, x0 = Math.max(0, r[0]), y0 = Math.max(0, r[1]), x1 = Math.min(iw, r[0] + r[2]), y1 = Math.min(ih, r[1] + r[3]);
    if (x1 <= x0 || y1 <= y0) return;
    const kx = dw / r[2], ky = dh / r[3];
    g.drawImage(img, x0, y0, x1 - x0, y1 - y0, dx + (x0 - r[0]) * kx, dy + (y0 - r[1]) * ky, (x1 - x0) * kx, (y1 - y0) * ky);
  }
  function hexPath(g, cx, cy, B) { for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3, x = cx + Math.cos(a) * B * 0.577, y = cy + Math.sin(a) * B * 0.62; g[k ? 'lineTo' : 'moveTo'](x, y); } g.closePath(); }
  function drawDoor(g, X, Y, B, ch, way, pal, keeper) {
    g.save(); g.translate(X + B / 2, Y + B / 2); if (way === 'v') g.rotate(Math.PI / 2);
    const fill = pal === PAL.stone ? '#7a5a3a' : pal === PAL.blue ? '#1e4b7c' : '#c79a5e';
    if (ch === M.SECRET) {
      if (keeper) { g.setLineDash([B * 0.12, B * 0.08]); g.strokeStyle = pal.label; g.lineWidth = Math.max(1.5, B / 14); g.strokeRect(-B * 0.42, -B * 0.2, B * 0.84, B * 0.4); g.setLineDash([]); g.fillStyle = pal.label; g.font = '700 ' + Math.round(B * 0.36) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('S', 0, 1); }
    } else if (ch === M.OPEN) {
      g.strokeStyle = pal.line; g.lineWidth = Math.max(1.5, B / 14); g.fillStyle = fill;
      g.fillRect(-B * 0.5, -B * 0.5, B * 0.16, B * 0.8); g.strokeRect(-B * 0.5, -B * 0.5, B * 0.16, B * 0.8);
      g.setLineDash([B * 0.06, B * 0.08]); g.beginPath(); g.arc(-B * 0.42, -B * 0.1, B * 0.8, -0.1, Math.PI / 2.4); g.stroke(); g.setLineDash([]);
    } else { g.fillStyle = fill; g.strokeStyle = pal.line; g.lineWidth = Math.max(1.5, B / 12); g.fillRect(-B * 0.44, -B * 0.2, B * 0.88, B * 0.4); g.strokeRect(-B * 0.44, -B * 0.2, B * 0.88, B * 0.4); g.beginPath(); g.moveTo(0, -B * 0.2); g.lineTo(0, B * 0.2); g.lineWidth = 1; g.stroke(); }
    g.restore();
  }
  function drawStairs(g, X, Y, B, down, pal, way) {
    g.save(); g.translate(X + B / 2, Y + B / 2); if (way === 'h') g.rotate(Math.PI / 2);
    g.strokeStyle = pal.line; g.lineWidth = Math.max(1, B / 16);
    for (let k = 0; k < 5; k++) { const yy = -B * 0.4 + k * B * 0.2, ww = down ? B * (0.42 - k * 0.06) : B * (0.18 + k * 0.06); g.beginPath(); g.moveTo(-ww, yy); g.lineTo(ww, yy); g.stroke(); }
    g.fillStyle = pal.line; g.beginPath(); if (down) { g.moveTo(-B * 0.14, B * 0.3); g.lineTo(B * 0.14, B * 0.3); g.lineTo(0, B * 0.46); } else { g.moveTo(-B * 0.14, -B * 0.3); g.lineTo(B * 0.14, -B * 0.3); g.lineTo(0, -B * 0.46); } g.fill();
    g.restore();
  }
  function drawDeco(g, X, Y, B, k, pal) {
    g.save(); g.translate(X + B / 2, Y + B / 2); g.strokeStyle = pal.deco; g.fillStyle = pal.decoFill; g.lineWidth = Math.max(1.2, B / 16); g.lineJoin = 'round';
    const rect = (x, y, w, h, r) => { K.rr(g, x, y, w, h, r || 0); g.fill(); g.stroke(); }, s = B;
    if (k === 'chest') { rect(-s * 0.32, -s * 0.2, s * 0.64, s * 0.42, s * 0.05); g.beginPath(); g.moveTo(-s * 0.32, -s * 0.05); g.lineTo(s * 0.32, -s * 0.05); g.stroke(); g.fillStyle = pal.deco; g.fillRect(-s * 0.05, -s * 0.1, s * 0.1, s * 0.12); }
    else if (k === 'fire') { g.fillStyle = 'rgba(255,170,60,.25)'; g.beginPath(); g.arc(0, 0, s * 0.46, 0, 7); g.fill(); g.fillStyle = '#e8742c'; g.beginPath(); g.moveTo(0, -s * 0.36); g.quadraticCurveTo(s * 0.3, -s * 0.02, s * 0.18, s * 0.22); g.quadraticCurveTo(0, s * 0.36, -s * 0.18, s * 0.22); g.quadraticCurveTo(-s * 0.3, -s * 0.02, 0, -s * 0.36); g.fill(); g.fillStyle = '#f7d046'; g.beginPath(); g.moveTo(0, -s * 0.12); g.quadraticCurveTo(s * 0.14, s * 0.06, 0, s * 0.22); g.quadraticCurveTo(-s * 0.14, s * 0.06, 0, -s * 0.12); g.fill(); }
    else if (k === 'table') { rect(-s * 0.36, -s * 0.28, s * 0.72, s * 0.56, s * 0.08); g.fillStyle = pal.deco; [[-0.46, 0], [0.46, 0]].forEach(p => { g.beginPath(); g.arc(p[0] * s, p[1] * s, s * 0.08, 0, 7); g.fill(); }); }
    else if (k === 'bed') { rect(-s * 0.3, -s * 0.42, s * 0.6, s * 0.84, s * 0.06); g.fillStyle = pal.deco; g.globalAlpha = 0.35; g.fillRect(-s * 0.3, s * 0.02, s * 0.6, s * 0.4); g.globalAlpha = 1; g.fillStyle = pal.decoFill; rect(-s * 0.22, -s * 0.36, s * 0.44, s * 0.18, s * 0.06); }
    else if (k === 'statue' || k === 'altar') { g.beginPath(); g.arc(0, 0, s * 0.38, 0, 7); g.fill(); g.stroke(); g.fillStyle = pal.deco; g.beginPath(); g.arc(0, -s * 0.12, s * 0.1, 0, 7); g.fill(); g.beginPath(); g.moveTo(-s * 0.14, s * 0.2); g.lineTo(0, -s * 0.04); g.lineTo(s * 0.14, s * 0.2); g.closePath(); g.fill(); }
    else if (k === 'barrel') { g.beginPath(); g.arc(0, 0, s * 0.3, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.arc(0, 0, s * 0.18, 0, 7); g.stroke(); g.beginPath(); g.moveTo(-s * 0.3, 0); g.lineTo(s * 0.3, 0); g.stroke(); }
    else if (k === 'shelf') { rect(-s * 0.46, -s * 0.2, s * 0.92, s * 0.4); g.beginPath(); for (let i = -3; i <= 3; i++) { g.moveTo(i * s * 0.12, -s * 0.2); g.lineTo(i * s * 0.12, s * 0.2); } g.stroke(); }
    else if (k === 'well') { g.beginPath(); g.arc(0, 0, s * 0.42, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#2f5f78'; g.beginPath(); g.arc(0, 0, s * 0.26, 0, 7); g.fill(); g.stroke(); }
    else if (k === 'crate') { rect(-s * 0.32, -s * 0.32, s * 0.64, s * 0.64); g.beginPath(); g.moveTo(-s * 0.32, -s * 0.32); g.lineTo(s * 0.32, s * 0.32); g.moveTo(s * 0.32, -s * 0.32); g.lineTo(-s * 0.32, s * 0.32); g.stroke(); }
    else if (k === 'throne') { rect(-s * 0.3, -s * 0.38, s * 0.6, s * 0.3, s * 0.06); rect(-s * 0.3, -s * 0.08, s * 0.6, s * 0.42, s * 0.06); }
    else if (k === 'rug') { g.globalAlpha = 0.8; rect(-s * 0.46, -s * 0.3, s * 0.92, s * 0.6, s * 0.04); g.strokeRect(-s * 0.34, -s * 0.18, s * 0.68, s * 0.36); g.globalAlpha = 1; }
    g.restore();
  }

  // ---- portraits from parts (and the glyphs of creatures), drawn once into a small canvas each
  const SKIN = ['#f3d2b5', '#e5b48e', '#c98d62', '#9c6643', '#6e4430', '#b5c98f', '#a8b4c8'], HAIR = ['#2b2420', '#6b4426', '#b8752e', '#e0c27a', '#d8d4cc', '#8e2f22', '#3d4f8a', '#2f6b48', '#7a3f8e'];
  const faces = new Map();
  function portrait(f, hue, size) {
    const key = JSON.stringify(f) + hue + ':' + size;
    if (faces.has(key)) return faces.get(key);
    if (faces.size > 400) faces.clear();
    const cv = document.createElement('canvas'); cv.width = cv.height = size; const g = cv.getContext('2d'), s = size / 100;
    g.scale(s, s); g.lineJoin = 'round'; g.lineCap = 'round';
    const col = K.hues[hue] || K.hues[0];
    g.fillStyle = K.mix(col, '#ffffff', 0.55); g.beginPath(); g.arc(50, 50, 50, 0, 7); g.fill();
    g.save(); g.beginPath(); g.arc(50, 50, 49, 0, 7); g.clip();
    const ink = 'rgba(30,20,15,.85)', sk = SKIN[f.sk] || SKIN[0], hc = HAIR[f.hc] || HAIR[0];
    g.strokeStyle = ink; g.lineWidth = 2.6;
    const ell = (x, y, rx, ry, fill, stroke) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke !== false) g.stroke(); };
    const eyes = (y, sp, kind, color) => { [-1, 1].forEach(d => { const x = 50 + d * sp; if (kind === 3) { g.fillStyle = color || '#ffd34d'; g.beginPath(); g.arc(x, y, 4.5, 0, 7); g.fill(); g.fillStyle = 'rgba(255,240,180,.5)'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); } else if (kind === 1) { g.fillStyle = '#fff'; ell(x, y, 5.5, 3.6, '#fff'); g.fillStyle = ink; g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill(); } else if (kind === 2) { g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x + 5, y); g.lineWidth = 3; g.stroke(); g.lineWidth = 2.6; } else { g.fillStyle = ink; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); } }); };
    if (f.b === 0) {                                           // a person
      g.fillStyle = K.mix(col, '#000000', 0.25); g.beginPath(); g.moveTo(14, 104); g.quadraticCurveTo(18, 76, 50, 74); g.quadraticCurveTo(82, 76, 86, 104); g.fill(); g.stroke();
      if (f.hs === 3 || f.hs === 5) { g.fillStyle = hc; g.beginPath(); g.moveTo(26, 40); g.quadraticCurveTo(20, 70, 28, 84); g.lineTo(72, 84); g.quadraticCurveTo(80, 70, 74, 40); g.fill(); }
      if (f.ear === 1) { [-1, 1].forEach(d => { g.fillStyle = sk; g.beginPath(); g.moveTo(50 + d * 20, 46); g.lineTo(50 + d * 36, 30); g.lineTo(50 + d * 22, 56); g.closePath(); g.fill(); g.stroke(); }); }
      else if (f.ear === 2) { [-1, 1].forEach(d => ell(50 + d * 24, 50, 7, 9, sk)); }
      else [-1, 1].forEach(d => ell(50 + d * 22, 50, 5, 7, sk));
      g.fillStyle = sk; g.beginPath(); g.ellipse(50, 48, 22, 26, 0, 0, 7); g.fill(); g.stroke();
      eyes(47, 9, f.ey);
      g.beginPath(); g.moveTo(50, 50); g.lineTo(48, 57); g.lineTo(51, 58); g.lineWidth = 1.8; g.stroke(); g.lineWidth = 2.6;
      if (f.bd === 2 || f.bd === 3) { g.fillStyle = hc; g.beginPath(); g.moveTo(29, 52); g.quadraticCurveTo(32, f.bd === 3 ? 92 : 78, 50, f.bd === 3 ? 96 : 80); g.quadraticCurveTo(68, f.bd === 3 ? 92 : 78, 71, 52); g.quadraticCurveTo(60, 62, 50, 62); g.quadraticCurveTo(40, 62, 29, 52); g.fill(); g.stroke(); }
      else if (f.bd === 1) { g.fillStyle = 'rgba(40,30,25,.22)'; g.beginPath(); g.ellipse(50, 62, 16, 10, 0, 0, Math.PI); g.fill(); }
      if (f.bd === 4 || f.bd === 2 || f.bd === 3) { g.fillStyle = hc; g.beginPath(); g.moveTo(38, 63); g.quadraticCurveTo(50, 56, 62, 63); g.quadraticCurveTo(50, 60, 38, 63); g.fill(); g.stroke(); }
      else { g.beginPath(); g.moveTo(43, 64); g.quadraticCurveTo(50, 68, 57, 64); g.stroke(); }
      if (f.mk === 1) { g.strokeStyle = '#8a2f22'; g.beginPath(); g.moveTo(58, 36); g.lineTo(64, 56); g.stroke(); g.strokeStyle = ink; }
      else if (f.mk === 2) { g.fillStyle = 'rgba(60,110,190,.55)'; g.fillRect(29, 50, 42, 5); }
      else if (f.mk === 3) { g.fillStyle = ink; ell(59, 47, 6, 5, ink); g.beginPath(); g.moveTo(29, 38); g.lineTo(71, 52); g.lineWidth = 1.6; g.stroke(); g.lineWidth = 2.6; }
      // hair
      g.fillStyle = hc;
      const hs = f.hs;
      if (hs === 1) { g.beginPath(); g.moveTo(28, 42); g.quadraticCurveTo(30, 20, 50, 20); g.quadraticCurveTo(70, 20, 72, 42); g.quadraticCurveTo(62, 30, 50, 30); g.quadraticCurveTo(38, 30, 28, 42); g.fill(); g.stroke(); }
      else if (hs === 2) { g.beginPath(); g.moveTo(27, 46); for (let k = 0; k <= 8; k++) { const a = Math.PI + k / 8 * Math.PI, q = k % 2 ? 30 : 25; g.lineTo(50 + Math.cos(a) * q, 44 + Math.sin(a) * q); } g.quadraticCurveTo(60, 32, 50, 34); g.quadraticCurveTo(38, 32, 27, 46); g.fill(); g.stroke(); }
      else if (hs === 3 || hs === 5 || hs === 8) { g.beginPath(); g.moveTo(26, 50); g.quadraticCurveTo(24, 18, 50, 19); g.quadraticCurveTo(76, 18, 74, 50); g.quadraticCurveTo(70, 34, hs === 8 ? 40 : 50, 30); g.quadraticCurveTo(34, 32, 26, 50); g.fill(); g.stroke(); if (hs === 5) { [-1, 1].forEach(d => { for (let k = 0; k < 4; k++) ell(50 + d * 27, 60 + k * 8, 4, 4.5, hc); }); } }
      else if (hs === 4) { ell(50, 18, 10, 9, hc); g.beginPath(); g.moveTo(28, 44); g.quadraticCurveTo(28, 22, 50, 22); g.quadraticCurveTo(72, 22, 72, 44); g.quadraticCurveTo(60, 30, 50, 30); g.quadraticCurveTo(40, 30, 28, 44); g.fill(); g.stroke(); }
      else if (hs === 6) { g.beginPath(); g.moveTo(44, 30); g.lineTo(46, 10); g.lineTo(54, 10); g.lineTo(56, 30); g.closePath(); g.fill(); g.stroke(); }
      else if (hs === 7) { for (let k = 0; k < 7; k++) ell(30 + k * 6.7, 27 + Math.abs(k - 3) * 2.5, 6.5, 6.5, hc); }
      // what is worn on the head
      const hat = f.hat;
      if (hat === 1) { g.fillStyle = K.mix(col, '#000', 0.35); g.beginPath(); g.moveTo(26, 36); g.quadraticCurveTo(50, 8, 74, 36); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(22, 37); g.lineTo(80, 37); g.lineWidth = 4; g.stroke(); g.lineWidth = 2.6; }
      else if (hat === 2) { g.fillStyle = '#a9adb5'; g.beginPath(); g.moveTo(25, 46); g.quadraticCurveTo(25, 14, 50, 14); g.quadraticCurveTo(75, 14, 75, 46); g.lineTo(66, 46); g.lineTo(66, 36); g.lineTo(34, 36); g.lineTo(34, 46); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(50, 36); g.lineTo(50, 54); g.lineWidth = 4; g.stroke(); g.lineWidth = 2.6; }
      else if (hat === 3) { g.fillStyle = K.mix(col, '#000', 0.3); g.beginPath(); g.moveTo(20, 80); g.quadraticCurveTo(18, 14, 50, 12); g.quadraticCurveTo(82, 14, 80, 80); g.lineTo(70, 80); g.quadraticCurveTo(74, 30, 50, 28); g.quadraticCurveTo(26, 30, 30, 80); g.closePath(); g.fill(); g.stroke(); }
      else if (hat === 4) { g.fillStyle = '#e8b93a'; g.beginPath(); g.moveTo(30, 30); g.lineTo(32, 14); g.lineTo(41, 23); g.lineTo(50, 10); g.lineTo(59, 23); g.lineTo(68, 14); g.lineTo(70, 30); g.closePath(); g.fill(); g.stroke(); }
      else if (hat === 5) { g.fillStyle = K.mix(col, '#1a1040', 0.5); g.beginPath(); g.moveTo(18, 34); g.lineTo(82, 34); g.lineTo(60, 28); g.lineTo(58, -2); g.lineTo(38, 28); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#ffe58a'; g.beginPath(); g.arc(52, 18, 2.5, 0, 7); g.fill(); }
      else if (hat === 6) { g.fillStyle = '#efe6d2'; [-1, 1].forEach(d => { g.beginPath(); g.moveTo(50 + d * 14, 28); g.quadraticCurveTo(50 + d * 34, 22, 50 + d * 30, 4); g.quadraticCurveTo(50 + d * 26, 18, 50 + d * 8, 24); g.closePath(); g.fill(); g.stroke(); }); }
      else if (hat === 7) { g.fillStyle = '#b33a2e'; g.beginPath(); g.moveTo(27, 36); g.quadraticCurveTo(50, 18, 73, 36); g.lineTo(73, 30); g.quadraticCurveTo(50, 14, 27, 30); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(73, 33); g.lineTo(84, 42); g.lineTo(80, 30); g.fill(); g.stroke(); }
    } else if (f.b === 1) {                                    // a beast
      const fur = HAIR[f.hc] || HAIR[1];
      g.fillStyle = fur; [-1, 1].forEach(d => { g.beginPath(); g.moveTo(50 + d * 12, 34); g.lineTo(50 + d * 30, 8); g.lineTo(50 + d * 32, 40); g.closePath(); g.fill(); g.stroke(); });
      g.beginPath(); g.ellipse(50, 52, 30, 28, 0, 0, 7); g.fill(); g.stroke();
      g.fillStyle = K.mix(fur, '#ffffff', 0.45); g.beginPath(); g.ellipse(50, 66, 16, 13, 0, 0, 7); g.fill(); g.stroke();
      g.fillStyle = ink; g.beginPath(); g.ellipse(50, 60, 6, 4, 0, 0, 7); g.fill();
      eyes(46, 12, f.ey === 3 ? 3 : 0, '#f0c040');
      g.beginPath(); g.moveTo(50, 64); g.lineTo(50, 70); g.moveTo(42, 72); g.quadraticCurveTo(50, 76, 58, 72); g.stroke();
      g.fillStyle = '#fff'; [-1, 1].forEach(d => { g.beginPath(); g.moveTo(50 + d * 5, 73); g.lineTo(50 + d * 7, 80); g.lineTo(50 + d * 9, 72); g.fill(); });
    } else if (f.b === 2) {                                    // the dead
      g.fillStyle = '#ece6d6'; g.beginPath(); g.moveTo(24, 46); g.quadraticCurveTo(24, 14, 50, 14); g.quadraticCurveTo(76, 14, 76, 46); g.quadraticCurveTo(76, 62, 66, 66); g.lineTo(66, 80); g.lineTo(34, 80); g.lineTo(34, 66); g.quadraticCurveTo(24, 62, 24, 46); g.fill(); g.stroke();
      g.fillStyle = '#2a2420'; [-1, 1].forEach(d => { g.beginPath(); g.ellipse(50 + d * 12, 46, 8, 9, d * 0.2, 0, 7); g.fill(); });
      if (f.ey === 3) { g.fillStyle = '#9ef0d0'; [-1, 1].forEach(d => { g.beginPath(); g.arc(50 + d * 12, 47, 3, 0, 7); g.fill(); }); }
      g.fillStyle = '#2a2420'; g.beginPath(); g.moveTo(50, 54); g.lineTo(45, 63); g.lineTo(55, 63); g.closePath(); g.fill();
      g.beginPath(); for (let k = 0; k < 5; k++) { g.moveTo(38 + k * 6, 70); g.lineTo(38 + k * 6, 79); } g.lineWidth = 1.8; g.stroke();
    } else if (f.b === 3) {                                    // an ooze, a ghostly light
      const goo = ['#7fc46a', '#8fb8e8', '#c48fe0', '#e0b04f', '#9ad8c8'][f.hc % 5];
      g.fillStyle = K.alpha(goo, 0.9); g.beginPath(); g.moveTo(14, 84); g.quadraticCurveTo(10, 40, 34, 26); g.quadraticCurveTo(50, 14, 66, 26); g.quadraticCurveTo(90, 40, 86, 84); g.quadraticCurveTo(70, 76, 60, 86); g.quadraticCurveTo(50, 78, 40, 86); g.quadraticCurveTo(28, 76, 14, 84); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.45)'; ell(36, 36, 8, 5, 'rgba(255,255,255,.45)', false); ell(66, 64, 4, 4, 'rgba(255,255,255,.3)', false);
      eyes(50, 11, 1);
    } else if (f.b === 4) {                                    // a bug, a spider
      g.strokeStyle = ink; g.lineWidth = 3.4;
      [-1, 1].forEach(d => { for (let k = 0; k < 4; k++) { const y = 38 + k * 10; g.beginPath(); g.moveTo(50 + d * 14, y); g.quadraticCurveTo(50 + d * 34, y - 16, 50 + d * 44, y + 12); g.stroke(); } });
      g.lineWidth = 2.6; const shell = HAIR[f.hc] || HAIR[0];
      ell(50, 64, 20, 22, shell); ell(50, 38, 14, 12, K.mix(shell, '#000', 0.2));
      g.fillStyle = '#d33'; [[-6, 34], [6, 34], [-3, 40], [3, 40]].forEach(p => { g.beginPath(); g.arc(50 + p[0], p[1], 2.6, 0, 7); g.fill(); });
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(42, 60); g.lineTo(50, 70); g.lineTo(58, 60); g.stroke();
    } else if (f.b === 5) {                                    // a lizard, a dragon, a frog
      const sc2 = ['#5f9a4e', '#b84a3a', '#3f6fb0', '#c9a23a', '#7a5aa8', '#4e8a7a'][f.sk % 6];
      g.fillStyle = K.mix(sc2, '#fff', 0.2); [-1, 1].forEach(d => { g.beginPath(); g.moveTo(50 + d * 16, 30); g.quadraticCurveTo(50 + d * 30, 14, 50 + d * 36, 6); g.quadraticCurveTo(50 + d * 30, 26, 50 + d * 24, 36); g.closePath(); g.fill(); g.stroke(); });
      g.fillStyle = sc2; g.beginPath(); g.moveTo(24, 40); g.quadraticCurveTo(50, 18, 76, 40); g.quadraticCurveTo(84, 66, 66, 78); g.quadraticCurveTo(50, 86, 34, 78); g.quadraticCurveTo(16, 66, 24, 40); g.fill(); g.stroke();
      g.fillStyle = '#ffe07a'; [-1, 1].forEach(d => { g.beginPath(); g.ellipse(50 + d * 14, 44, 6, 5, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = ink; g.fillRect(50 + d * 14 - 1, 40, 2.4, 8); g.fillStyle = '#ffe07a'; });
      g.beginPath(); g.moveTo(34, 66); g.quadraticCurveTo(50, 74, 66, 66); g.stroke(); g.fillStyle = ink; [[-6, 58], [6, 58]].forEach(p => { g.beginPath(); g.arc(50 + p[0], p[1], 1.8, 0, 7); g.fill(); });
      g.fillStyle = 'rgba(0,0,0,.15)'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(36 + k * 7, 30 + (k % 2) * 4, 2.4, 0, 7); g.fill(); }
    } else {                                                   // a fiend
      const red = ['#b53b30', '#7c3ea8', '#3a3f55', '#c46a2a', '#2f6b48'][f.sk % 5];
      g.fillStyle = '#2b2420'; [-1, 1].forEach(d => { g.beginPath(); g.moveTo(50 + d * 14, 28); g.quadraticCurveTo(50 + d * 28, 18, 50 + d * 26, 2); g.quadraticCurveTo(50 + d * 36, 22, 50 + d * 22, 36); g.closePath(); g.fill(); g.stroke(); });
      g.fillStyle = red; g.beginPath(); g.moveTo(26, 34); g.quadraticCurveTo(50, 20, 74, 34); g.lineTo(70, 62); g.quadraticCurveTo(50, 86, 30, 62); g.closePath(); g.fill(); g.stroke();
      eyes(46, 11, 3, '#ffd34d');
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(36, 62); g.quadraticCurveTo(50, 74, 64, 62); g.quadraticCurveTo(50, 68, 36, 62); g.fill(); g.stroke();
    }
    g.restore();
    g.strokeStyle = K.mix(col, '#000000', 0.3); g.lineWidth = 5; g.beginPath(); g.arc(50, 50, 47.5, 0, 7); g.stroke();
    faces.set(key, cv);
    return cv;
  }
  // =========================================================================
  // A board: one map on a canvas, with a camera (cells → pixels), fog, tokens, templates, pings and a laser.
  // m = { w, h, st, c, f, l, deco: [[x, y, k]], tk, tp, turn, pic, keeper: { rm, mk, secret } }
  // =========================================================================
  function board(F, stage, role) {
    const cv = K.el('canvas', { class: 'mt-cv' }); stage.prepend(cv);
    const C = F.canvas(cv), fogCv = document.createElement('canvas');
    const B = { m: null, cam: { x: 10, y: 10, z: 28 }, base: null, key: '', fogKey: '', fx: [], laser: [], path: null, sel: '', drag: null, ruler: null, shape: null, brush: null, hover: null, pics: {}, grid: 'sq', gridOn: true, big: false, flick: 0, W: 0, H: 0 };
    const keeper = role === 'keeper';
    B.size = (w, h) => { B.W = w; B.H = h; C.size(w, h); };
    B.toWorld = (x, y) => [(x - B.W / 2) / B.cam.z + B.cam.x, (y - B.H / 2) / B.cam.z + B.cam.y];
    B.toScreen = (x, y) => [(x - B.cam.x) * B.cam.z + B.W / 2, (y - B.cam.y) * B.cam.z + B.H / 2];
    B.zoomAt = (px, py, k) => { const a = B.toWorld(px, py); B.cam.z = K.clamp(B.cam.z * k, 6, 120); const b = B.toWorld(px, py); B.cam.x += a[0] - b[0]; B.cam.y += a[1] - b[1]; clampCam(); };
    B.pan = (dx, dy) => { B.cam.x -= dx / B.cam.z; B.cam.y -= dy / B.cam.z; clampCam(); };
    function clampCam() { if (!B.m) return; B.cam.x = K.clamp(B.cam.x, -2, B.m.w + 2); B.cam.y = K.clamp(B.cam.y, -2, B.m.h + 2); }
    // the camera to show a box of cells, gliding there
    let glide = null;
    B.fit = (box, now) => {
      if (!B.m || !B.W) return;
      box = box || [0, 0, B.m.w, B.m.h];
      const pad = keeper ? 0.6 : 1.2, z = K.clamp(Math.min(B.W / (box[2] - box[0] + pad * 2), B.H / (box[3] - box[1] + pad * 2)), 6, keeper ? 60 : 90);
      const to = { x: (box[0] + box[2]) / 2, y: (box[1] + box[3]) / 2, z }, from = Object.assign({}, B.cam);
      if (glide) glide.end();
      if (now) { Object.assign(B.cam, to); B.need(); return; }
      glide = F.tween(420, k => { B.cam.x = from.x + (to.x - from.x) * k; B.cam.y = from.y + (to.y - from.y) * k; B.cam.z = from.z * Math.pow(to.z / from.z, k); B.draw(); }, () => { glide = null; });
    };
    // ---- the picture is drawn when something asks for it, and goes on while something moves
    const L = F.loop(() => { B.draw(); if (!busy()) L.stop(); }, false);
    B.need = () => L.start();
    function busy() { const t = performance.now(); if (B.base && B.base.todo) return true; B.fx = B.fx.filter(f => t - f.at < 1400); B.laser = B.laser.filter(p => t - p[2] < 1300); return B.fx.length || B.laser.length; }

    // the ground is painted again when its look changes, or only where a stroke changed it
    let cvWas = -1;
    function refresh() {
      const m = B.m, kp = keeper && !B.asTable;
      const key = m.st + '|' + m.w + 'x' + m.h + '|' + B.grid + B.gridOn + kp + '|' + (m.picKey || '') + (m.picN || 0) + (m.picImg ? 1 : 0);
      const o = { keeper: kp, grid: B.gridOn, hex: B.grid === 'hex', pic: m.picImg || null, picRect: m.picRect };
      const d = m.dirty;
      const mm = { w: m.w, h: m.h, st: m.st, c: m.c, mk: m.deco };
      if (key !== B.key || !B.base) { B.key = key; cvWas = m.cv; B.base = paintBase(mm, o); }
      else if (m.cv !== cvWas) { cvWas = m.cv; if (d) paintArea(B.base, mm, o, d[0], d[1], d[2], d[3]); else B.base.todo = { i: 0, o }; }
      m.dirty = null;
      if (B.base.todo) stepBase(B.base, mm, 5);
      const fk = m.fv + '|' + (m.l ? 1 : 0) + (m.day ? 'd' : '') + B.flick + kp + m.w;
      if (fk !== B.fogKey) { B.fogKey = fk; paintFog(); }
    }
    function paintFog() {
      const m = B.m, n = m.w * m.h; fogCv.width = m.w; fogCv.height = m.h;
      const fg = fogCv.getContext('2d'), img = fg.createImageData(m.w, m.h), d = img.data, col = (PAL[m.st] || PAL.ink).fog, fl = B.flick ? K.rng('fl' + B.flick) : null;
      for (let i = 0; i < n; i++) {
        const seen = m.f[i], lv = m.l ? m.l[i] : 2;
        let a;
        if (keeper && !B.asTable) a = !seen && !lv ? 0.42 : m.l ? (lv === 2 ? 0 : lv === 1 ? 0.12 : 0.3) : 0;
        else { a = !seen ? 1 : !m.l ? 0 : lv === 2 ? 0 : lv === 1 ? 0.32 : 0.64; if (fl && m.l && lv) { a = K.clamp(a + (fl() - 0.5) * (lv === 1 ? 0.16 : 0.05), 0, 1); } }
        d[i * 4] = col[0]; d[i * 4 + 1] = col[1]; d[i * 4 + 2] = col[2]; d[i * 4 + 3] = Math.round(a * 255);
      }
      fg.putImageData(img, 0, 0);
    }

    B.draw = () => {
      const m = B.m, g = C.g; if (!m || !B.W) return;
      refresh();
      const pal = PAL[m.st] || PAL.ink, z = B.cam.z, [ox, oy] = B.toScreen(0, 0), t = performance.now();
      g.setTransform(C.k, 0, 0, C.k, 0, 0);
      g.fillStyle = keeper && !B.asTable ? K.mix(pal.bg, '#000000', 0.25) : 'rgb(' + pal.fog.join(',') + ')'; g.fillRect(0, 0, B.W, B.H);
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      const bs = B.base;
      for (let ty = 0; ty < bs.th; ty++) for (let tx = 0; tx < bs.tw; tx++) {
        const x0 = Math.floor(ox + tx * TS * z), y0 = Math.floor(oy + ty * TS * z), x1 = Math.floor(ox + Math.min(m.w, tx * TS + TS) * z), y1 = Math.floor(oy + Math.min(m.h, ty * TS + TS) * z);
        if (x1 < 0 || y1 < 0 || x0 > B.W || y0 > B.H) continue;
        g.drawImage(bs.tiles[ty * bs.tw + tx], x0, y0, x1 - x0, y1 - y0);
      }
      const X = x => ox + x * z, Y = y => oy + y * z;
      // templates under the fog's edge, tokens over it
      (m.tp || []).forEach(tp => drawTemplate(g, tp, X, Y, z, pal));
      if (B.shape) drawTemplate(g, B.shape, X, Y, z, pal, true);
      if (m.l && !m.day) glow(g, m, X, Y, z, pal, t);
      g.drawImage(fogCv, ox, oy, m.w * z, m.h * z);
      if (keeper && !B.asTable && m.keeper) drawKeeperMarks(g, m, X, Y, z, pal);
      // the turn order lights the current token
      const tks = (m.tk || []).slice().sort((a, b) => (a.id === B.sel) - (b.id === B.sel) || (a.k === 'pc') - (b.k === 'pc'));
      labels = [];
      tks.forEach(tk => { if (B.drag && B.drag.id === tk.id) return; drawToken(g, tk, X(tk.x), Y(tk.y), tk.s * z / 2, z, pal, t); });
      drawLabels(g);
      if (B.path) drawPath(g, B.path, X, Y, z, pal);
      if (B.drag) { const tk = B.drag; drawToken(g, tk, X(tk.x), Y(tk.y) - (B.drag.lift || 0), tk.s * z / 2 * 1.08, z, pal, t, true); drawLabels(g); }
      if (B.ruler) drawRuler(g, B.ruler, X, Y, z, pal);
      if (B.brush) { g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath(); g.arc(X(B.brush.x), Y(B.brush.y), B.brush.r * z, 0, 7); g.stroke(); g.setLineDash([]); }
      if (B.poly && B.poly.length) { g.strokeStyle = '#fff'; g.fillStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 2; g.beginPath(); B.poly.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1]))); g.closePath(); g.fill(); g.stroke(); B.poly.forEach(p => { g.fillStyle = '#fff'; g.beginPath(); g.arc(X(p[0]), Y(p[1]), 5, 0, 7); g.fill(); }); }
      if (B.rect) { const r = B.rect; g.strokeStyle = pal.label; g.lineWidth = 2.5; g.setLineDash([6, 4]); g.strokeRect(X(Math.min(r[0], r[2])), Y(Math.min(r[1], r[3])), (Math.abs(r[2] - r[0]) + 1) * z, (Math.abs(r[3] - r[1]) + 1) * z); g.setLineDash([]); }
      // pings and the laser fade
      B.fx.forEach(f => { const k = (t - f.at) / 1400; if (k < 0 || k > 1) return; const col = K.hues[f.c || 2]; for (let r = 0; r < 3; r++) { const kk = k - r * 0.18; if (kk < 0) continue; g.strokeStyle = K.alpha(col, (1 - kk) * 0.95); g.lineWidth = 4 * (1 - kk) + 1; g.beginPath(); g.arc(X(f.x), Y(f.y), z * (0.3 + kk * 2.2), 0, 7); g.stroke(); } g.fillStyle = K.alpha(col, 1 - k); g.beginPath(); g.arc(X(f.x), Y(f.y), z * 0.18, 0, 7); g.fill(); });
      if (B.laser.length > 1) { g.lineCap = 'round'; g.lineJoin = 'round'; for (let i = 1; i < B.laser.length; i++) { const a = B.laser[i - 1], b = B.laser[i]; if (b[3] !== a[3]) continue; const k = 1 - (t - b[2]) / 1300; if (k <= 0) continue; g.strokeStyle = 'rgba(255,60,60,' + k + ')'; g.lineWidth = Math.max(3, z * 0.14) * (0.5 + k * 0.5); g.shadowColor = 'rgba(255,40,40,.9)'; g.shadowBlur = 10; g.beginPath(); g.moveTo(X(a[0]), Y(a[1])); g.lineTo(X(b[0]), Y(b[1])); g.stroke(); } g.shadowBlur = 0; }
    };

    function glow(g, m, X, Y, z, pal, t) {
      const c = pal.glow, src = [];
      (m.tk || []).forEach(tk => { const r = tk.lt || (tk.li === 'torch' ? 6 : tk.li === 'lantern' ? 9 : 0); if (r && tk.k === 'pc') src.push([tk.x, tk.y, r]); });
      (m.deco || []).forEach(d => { if (d[2] === 'fire') src.push([d[0] + 0.5, d[1] + 0.5, 4]); });
      g.save(); g.globalCompositeOperation = m.st === 'stone' ? 'lighter' : 'source-over';
      src.forEach((s2, i) => {
        const wob = B.flick ? 1 + Math.sin(B.flick * 1.7 + i * 2.3) * 0.04 : 1, x = X(s2[0]), y = Y(s2[1]), r = s2[2] * z * wob, a = m.st === 'stone' ? 0.2 : 0.14;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(' + c.join(',') + ',' + a + ')'); gr.addColorStop(0.6, 'rgba(' + c.join(',') + ',' + a * 0.45 + ')'); gr.addColorStop(1, 'rgba(' + c.join(',') + ',0)');
        g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
      });
      g.restore();
    }
    function drawKeeperMarks(g, m, X, Y, z, pal) {
      const fs = Math.max(12, Math.min(16, z * 0.42)) * (B.big ? 1.2 : 1);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      (m.keeper.mk || []).forEach(k => {
        const x = X(k.x + 0.5), y = Y(k.y + 0.5);
        if (k.k === 'trap') { const r = Math.max(8, z * 0.32); g.fillStyle = 'rgba(200,40,30,.9)'; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 0.95, y + r * 0.7); g.lineTo(x - r * 0.95, y + r * 0.7); g.closePath(); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); g.fillStyle = '#fff'; g.font = '800 ' + Math.round(r * 1.05) + 'px system-ui, sans-serif'; g.fillText('!', x, y + r * 0.12); }
        else if (k.k === 'note') { const r = Math.max(8, z * 0.28); g.fillStyle = 'rgba(240,180,60,.95)'; K.rr(g, x - r, y - r, r * 2, r * 2, 3); g.fill(); g.strokeStyle = 'rgba(80,50,10,.8)'; g.lineWidth = 1.5; g.beginPath(); for (let i = -1; i <= 1; i++) { g.moveTo(x - r * 0.55, y + i * r * 0.45); g.lineTo(x + r * 0.55, y + i * r * 0.45); } g.stroke(); }
        else if (k.k === 'link') { const r = Math.max(7, z * 0.22); g.fillStyle = k.to ? 'rgba(76,132,230,.95)' : 'rgba(125,138,147,.9)'; g.beginPath(); g.arc(x + z * 0.32, y - z * 0.32, r, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(x + z * 0.32 - r * 0.45, y - z * 0.32); g.lineTo(x + z * 0.32 + r * 0.45, y - z * 0.32); g.moveTo(x + z * 0.32 + r * 0.1, y - z * 0.32 - r * 0.4); g.lineTo(x + z * 0.32 + r * 0.45, y - z * 0.32); g.lineTo(x + z * 0.32 + r * 0.1, y - z * 0.32 + r * 0.4); g.stroke(); }
      });
      (m.keeper.rm || []).forEach(r => {
        const x = X(r.x + 0.5), y = Y(r.y + 0.5), rr = Math.max(10, Math.min(15, z * 0.45)) * (B.big ? 1.15 : 1);
        g.fillStyle = pal.label; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.5; g.stroke();
        g.fillStyle = '#fff'; g.font = '700 ' + Math.round(rr * 1.05) + 'px system-ui, sans-serif'; g.fillText(r.l || '•', x, y + 0.5);
        if (z >= 24 && r.n) roomLabels.push({ name: r.n, x, y: y + rr + fs + 6, pri: -1, room: 1 });
      });
    }
    function drawToken(g, tk, x, y, r, z, pal, t, lifted) {
      const hue = K.hues[tk.c] || K.hues[0], hidden = tk.hid, kp = keeper && !B.asTable;
      g.save();
      if (hidden) g.globalAlpha = 0.5;
      if (tk.cur) { g.fillStyle = 'rgba(255,215,90,.32)'; g.beginPath(); g.arc(x, y, r * 1.38, 0, 7); g.fill(); g.strokeStyle = '#ffd35a'; g.lineWidth = Math.max(3, r * 0.14); g.beginPath(); g.arc(x, y, r * 1.18, 0, 7); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(x + r * 0.06, y + r * (lifted ? 0.3 : 0.1), r * 0.96, 0, 7); g.fill();
      const px = Math.max(32, Math.min(256, Math.ceil(r * 2 * (window.devicePixelRatio || 1) / 32) * 32));
      const pic = tk.p && B.pics[tk.p];
      if (pic) { g.save(); g.beginPath(); g.arc(x, y, r * 0.94, 0, 7); g.clip(); const s = Math.max(r * 2 / pic.width, r * 2 / pic.height); g.drawImage(pic, x - pic.width * s / 2, y - pic.height * s / 2, pic.width * s, pic.height * s); g.restore(); g.strokeStyle = hue; g.lineWidth = Math.max(2, r * 0.12); g.beginPath(); g.arc(x, y, r * 0.94, 0, 7); g.stroke(); }
      else if (tk.f) g.drawImage(portrait(tk.f, tk.c, px), x - r * 0.96, y - r * 0.96, r * 1.92, r * 1.92);
      else { g.fillStyle = hue; g.beginPath(); g.arc(x, y, r * 0.94, 0, 7); g.fill(); g.strokeStyle = K.mix(hue, '#000', 0.35); g.lineWidth = Math.max(2, r * 0.1); g.stroke(); g.fillStyle = '#fff'; g.font = '800 ' + Math.max(10, Math.round(r * 0.8)) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(tk.i != null ? tk.i : M.initials(tk.n, tk.k), x, y + r * 0.04); }
      if (tk.k === 'mon') { g.strokeStyle = 'rgba(190,30,30,.9)'; g.lineWidth = Math.max(1.5, r * 0.08); g.setLineDash([r * 0.3, r * 0.16]); g.beginPath(); g.arc(x, y, r * 1.02, 0, 7); g.stroke(); g.setLineDash([]); }
      if (tk.k === 'pc') { g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = Math.max(1.5, r * 0.07); g.beginPath(); g.arc(x, y, r * 1.03, 0, 7); g.stroke(); }
      if (kp && B.sel === tk.id) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.setLineDash([6, 4]); g.beginPath(); g.arc(x, y, r * 1.22, 0, 7); g.stroke(); g.setLineDash([]); }
      // conditions: rings outside, each with its letters
      (tk.cd || []).slice(0, 6).forEach((c, i) => {
        const cond = M.CONDS.find(d => d[0] === c); if (!cond) return;
        const a = -Math.PI / 2 + 0.55 + i * 0.62, cx = x + Math.cos(a) * r * 1.02, cy = y + Math.sin(a) * r * 1.02, cr = Math.max(7, Math.min(11, r * 0.34)), col = K.hues[M.CONDS.indexOf(cond) % 12];
        g.fillStyle = col; g.beginPath(); g.arc(cx, cy, cr, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke();
        if (cr >= 8) { g.fillStyle = '#fff'; g.font = '800 ' + Math.round(cr * 0.95) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(cond[2], cx, cy + 0.5); }
      });
      // hit points: a bar under it (and the numbers for the keeper)
      const hp = kp ? (tk.mhp ? K.clamp(tk.hp / tk.mhp, 0, 1) : null) : tk.hp;
      if (hp != null && (kp ? tk.mhp : true)) {
        const bw = r * 1.6, bh = Math.max(4, r * 0.16), bx = x - bw / 2, by = y + r * 0.98;
        g.fillStyle = 'rgba(0,0,0,.65)'; K.rr(g, bx - 1, by - 1, bw + 2, bh + 2, bh / 2); g.fill();
        g.fillStyle = hp > 0.5 ? '#58b15c' : hp > 0.25 ? '#f0b43c' : '#e5533f'; K.rr(g, bx, by, Math.max(bh, bw * hp), bh, bh / 2); g.fill();
        if (kp && z >= 30) { const fs = Math.max(12, Math.min(14, r * 0.42)); g.font = '700 ' + fs + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.75)'; const s = tk.hp + '/' + tk.mhp; g.strokeText(s, x, by + bh + 2); g.fillStyle = '#fff'; g.fillText(s, x, by + bh + 2); }
      }
      const name = kp ? (z >= 22 || B.sel === tk.id ? tk.n : '') : tk.n;
      if (name) labels.push({ name, x, y: y - r * 1.06 - 2, pri: (B.sel === tk.id || lifted ? 4 : 0) + (tk.cur ? 3 : 0) + (tk.k === 'pc' ? 1 : 0) });
      if (kp && hidden) { g.globalAlpha = 1; g.strokeStyle = '#fff'; g.lineWidth = 2; g.setLineDash([4, 4]); g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.setLineDash([]); }
      g.restore();
    }
    // names over tokens: the most important first, none on top of another
    let labels = [], roomLabels = [];
    function drawLabels(g) {
      const fs = Math.round(13 * (B.big ? 1.2 : 1)), put = [];
      labels = labels.concat(roomLabels); roomLabels = [];
      g.font = '700 ' + fs + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'bottom';
      labels.sort((a, b) => b.pri - a.pri).forEach(l => {
        const w = g.measureText(l.name).width + 10, box = [l.x - w / 2, l.y - fs - 3, w, fs + 5];
        if (put.some(q => box[0] < q[0] + q[2] && q[0] < box[0] + box[2] && box[1] < q[1] + q[3] && q[1] < box[1] + box[3])) return;
        put.push(box); g.fillStyle = l.room ? 'rgba(90,30,20,.78)' : 'rgba(15,12,10,.74)'; K.rr(g, box[0], box[1], box[2], box[3], 4); g.fill(); g.fillStyle = '#fff'; g.fillText(l.name, l.x, l.y);
      });
      labels = [];
    }
    function drawPath(g, p, X, Y, z, pal) {
      if (p.cells.length < 2) return;
      g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = Math.max(3, z * 0.12); g.lineCap = 'round'; g.lineJoin = 'round'; g.setLineDash([z * 0.25, z * 0.18]);
      g.beginPath(); p.cells.forEach((c, i) => g[i ? 'lineTo' : 'moveTo'](X(c[0] + 0.5), Y(c[1] + 0.5))); g.stroke(); g.setLineDash([]);
      p.cells.forEach(c => { g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(X(c[0] + 0.5), Y(c[1] + 0.5), Math.max(2.5, z * 0.08), 0, 7); g.fill(); });
      const e = p.cells[p.cells.length - 1]; pill(g, p.label, X(e[0] + 0.5), Y(e[1] + 0.5) + z * 0.9 + 10);
    }
    function drawRuler(g, r, X, Y, z) {
      g.strokeStyle = '#ffd35a'; g.lineWidth = 3; g.setLineDash([8, 5]); g.beginPath(); g.moveTo(X(r[0]), Y(r[1])); g.lineTo(X(r[2]), Y(r[3])); g.stroke(); g.setLineDash([]);
      [[r[0], r[1]], [r[2], r[3]]].forEach(p => { g.fillStyle = '#ffd35a'; g.beginPath(); g.arc(X(p[0]), Y(p[1]), 5, 0, 7); g.fill(); });
      pill(g, r.label, X(r[2]), Y(r[3]) - 26);
    }
    function pill(g, s, x, y) { g.font = '800 14px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(s).width; g.fillStyle = 'rgba(15,12,10,.85)'; K.rr(g, x - w / 2 - 8, y - 12, w + 16, 24, 12); g.fill(); g.fillStyle = '#fff'; g.fillText(s, x, y + 0.5); }
    function drawTemplate(g, tp, X, Y, z, pal, live) {
      const col = K.hues[tp.c] || K.hues[1], x = X(tp.x), y = Y(tp.y), r = tp.r * z;
      g.save(); g.fillStyle = K.alpha(col, 0.26); g.strokeStyle = K.alpha(col, 0.95); g.lineWidth = 2.5; if (live) g.setLineDash([7, 5]);
      g.beginPath();
      if (tp.k === 'circle') g.arc(x, y, r, 0, 7);
      else if (tp.k === 'cone') { const h = Math.atan(0.5); g.moveTo(x, y); g.lineTo(x + Math.cos(tp.a - h) * r / Math.cos(h), y + Math.sin(tp.a - h) * r / Math.cos(h)); g.arc(x, y, r / Math.cos(h), tp.a - h, tp.a + h); g.closePath(); }
      else if (tp.k === 'line') { const dx = Math.cos(tp.a), dy = Math.sin(tp.a), w = z / 2; g.moveTo(x - dy * w, y + dx * w); g.lineTo(x - dy * w + dx * r, y + dx * w + dy * r); g.lineTo(x + dy * w + dx * r, y - dx * w + dy * r); g.lineTo(x + dy * w, y - dx * w); g.closePath(); }
      else { g.rect(x - r / 2, y - r / 2, r, r); }
      g.fill(); g.stroke(); g.restore();
      if (live && tp.label) pill(g, tp.label, x, y - Math.max(30, (tp.k === 'circle' || tp.k === 'square' ? r * (tp.k === 'square' ? 0.5 : 1) : 0) + 22));
    }
    // what is under a point: a token (the top one), else nothing
    B.tokenAt = (wx, wy) => { const list = (B.m && B.m.tk) || []; for (let i = list.length - 1; i >= 0; i--) { const t = list[i]; if (Math.hypot(t.x - wx, t.y - wy) <= Math.max(0.55, t.s / 2)) return t; } return null; };
    B.templateAt = (wx, wy) => { const list = (B.m && B.m.tp) || []; for (let i = list.length - 1; i >= 0; i--) { const t = list[i]; if (Math.hypot(t.x - wx, t.y - wy) <= Math.max(0.7, t.k === 'circle' ? t.r : 0.7)) return t; } return null; };
    B.ping = (x, y, c) => { B.fx.push({ x, y, c, at: performance.now() }); B.need(); };
    B.addLaser = (x, y, id) => { B.laser.push([x, y, performance.now(), id]); if (B.laser.length > 400) B.laser.splice(0, 100); B.need(); };
    return B;
  }
  // =========================================================================
  // Shared pieces of the page
  // =========================================================================
  const M = Model, PIC = 'cade-maptable-pic-';
  let MAPS = null, PN = null, QR = null;
  const loadMaps = () => (MAPS ? Promise.resolve(MAPS) : K.load(MAPS_URL).then(() => (MAPS = window.__maptableMaps)));
  const loadNet = () => (PN ? Promise.resolve(PN) : K.load(NET_URL).then(() => (PN = window.__PartyNet)));
  const loadQR = () => (QR ? Promise.resolve(QR) : K.load(QR_URL).then(() => (QR = window.__cadeQRCore)));
  const idb = () => (window.Cade && Cade.idbStore) || null;
  const picGet = key => { const s = idb(); return s ? s.get(PIC + key).catch(() => null) : Promise.resolve(null); };
  const picSet = (key, v) => { const s = idb(); return s ? s.set(PIC + key, v).catch(() => {}) : Promise.resolve(); };
  const imgOf = src => new Promise(done => { if (!src) return done(null); const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = src; });
  const chanId = () => Array.from({ length: 12 }, () => '0123456789abcdefghijklmnopqrstuvwxyz'[Math.random() * 36 | 0]).join('');
  const now = () => Date.now();
  // a small picture of a map: one dot of color a cell
  function mini(sc, px) {
    const pal = PAL[sc.st] || PAL.ink, k = Math.max(1, Math.floor(px / Math.max(sc.w, sc.h))), cv = document.createElement('canvas'); cv.width = sc.w * k; cv.height = sc.h * k;
    const g = cv.getContext('2d'); g.fillStyle = pal.bg; g.fillRect(0, 0, cv.width, cv.height);
    const col = { '#': pal.line, '~': pal.water, '=': pal.wood, '"': pal.grass, T: pal.tree, D: '#a0703c', d: '#a0703c', S: pal.floor, '<': pal.label, '>': pal.label };
    for (let y = 0; y < sc.h; y++) for (let x = 0; x < sc.w; x++) { const c = sc.c[y * sc.w + x]; if (c === ' ') continue; g.fillStyle = col[c] || pal.floor; g.fillRect(x * k, y * k, k, k); }
    cv.className = 'mt-mini'; return cv;
  }
  // the picture of a face, as a canvas node (for sheets and strips)
  function faceNode(t, px) {
    const c = document.createElement('canvas'), k = Math.min(3, window.devicePixelRatio || 1); c.width = c.height = Math.round(px * k); c.style.width = c.style.height = px + 'px'; c.className = 'mt-face';
    const g = c.getContext('2d');
    if (t.f) g.drawImage(portrait(t.f, t.c, c.width), 0, 0, c.width, c.height);
    else { g.fillStyle = K.hues[t.c] || K.hues[0]; g.beginPath(); g.arc(c.width / 2, c.height / 2, c.width / 2 - 1, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '800 ' + Math.round(c.width * 0.42) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t.i != null ? t.i : M.initials(t.n, t.k), c.width / 2, c.height / 2 + 1); }
    return c;
  }
  const CHIP = (act, label, o) => '<button type="button" class="ck-chip' + (o && o.cls ? ' ' + o.cls : '') + '" data-act="' + act + '"' + (o && o.v != null ? ' data-v="' + K.esc(o.v) + '"' : '') + (o && o.on != null ? ' aria-pressed="' + !!o.on + '"' : '') + '>' + (o && o.icon ? K.icon(o.icon) : '') + '<span>' + K.esc(label) + '</span></button>';

  // =========================================================================
  // The keeper: the private map
  // =========================================================================
  function openKeeper() {
    const P = K.prefs(ID, { units: 'ft', diag: '555', grid: 'sq', tNames: 1, tGrid: 1, tHp: 'pc', flick: 1, calm: 0, big: 0, left: 0, help: 1, adv: '', tool: 'move', chan: '', party: '' });
    if (!P.chan) P.set('chan', chanId());
    const F = K.panel({
      id: ID, title: '🧙 Map Table', size: [980, 720], cls: 'mt mt-keeper', game: true, sound: true,
      head: [
        { id: 'look', icon: 'eye', title: 'What the table sees (T)', run: () => preview(!B.asTable) },
        { id: 'table', icon: 'expand', title: 'Show the table', run: () => tableSheet() }
      ],
      more: () => [
        { label: 'Maps of this adventure', icon: 'layers', run: scenesSheet },
        { label: 'New map', icon: 'plus', run: () => newMapSheet() },
        { label: 'Turn order', icon: 'list', run: turnSheet },
        { label: 'Adventures', icon: 'book', run: advSheet },
        '-',
        { label: 'Undo', icon: 'undo', run: undo, off: !undos.length },
        { label: 'Redo', icon: 'redo', run: redo, off: !redos.length },
        '-',
        { label: 'Save to a file', icon: 'download', run: exportFile },
        { label: 'Open a file', icon: 'upload', run: importFile },
        { label: 'Settings', icon: 'sliders', run: settings }
      ],
      help: `<p>This map is yours alone. Players see only what you uncover, on a second screen: <b>Show the table</b> at the top.</p>
        <p><b>Move</b> drag tokens; a tap on a door opens it. <b>Fog</b> tap a room to uncover it, or brush, or draw a shape; with <b>Sight</b> on, what the heroes see is uncovered by itself. <b>Draw</b> rooms, walls, doors, water. <b>Add</b> heroes and creatures. <b>Aim</b> ping, laser, measure, spell areas. <b>Dice</b> roll for all, or in secret.</p>
        <p><b>Hold</b> keeps changes from the table until you let go. <b>Black out</b> hides everything at once.</p>
        <p><kbd>1</kbd>–<kbd>6</kbd> tools &nbsp; arrows move a token &nbsp; <kbd>+</kbd> <kbd>−</kbd> zoom &nbsp; <kbd>T</kbd> table view &nbsp; <kbd>H</kbd> hold &nbsp; <kbd>B</kbd> black out &nbsp; <kbd>R</kbd> d20 &nbsp; <kbd>N</kbd> next turn &nbsp; <kbd>Z</kbd> undo</p>`,
      helpTitle: 'How it works',
      keys, back,
      layout: (w, h) => { fitStage(); sideKey = ''; if (sc) side(); },
      save: () => { saveNow(); },
      close: () => { saveNow(); if (bc) try { bc.close(); } catch (e) {} if (net) try { net.close(); } catch (e) {} if (tableWin && !tableWin.closed) { /* the table window stays: it is the players' */ } }
    });
    if (!F) return;
    F.panel.classList.add('mt-panel');
    const D = F.follow(K.data(ID, { clean: M.clean, merge: M.merge }), fromElsewhere);
    const root = F.root;
    root.classList.toggle('mt-left', !!P.left); root.classList.toggle('mt-big', !!P.big);
    root.insertAdjacentHTML('beforeend', `
      <div class="ck-stage ck-hold mt-stage">
        <div class="mt-top">
          <div class="mt-scene"><button type="button" class="mt-pill" data-act="scenes"><span class="mt-sn"></span>${K.icon('down')}</button></div>
          <div class="mt-turns" hidden></div>
          <div class="mt-corner">
            <button type="button" class="mt-sq" data-act="undo" aria-label="Undo">${K.icon('undo')}</button>
            <button type="button" class="mt-sq" data-act="hold" aria-pressed="false" aria-label="Hold the table">${K.icon('pause')}<span>Hold</span></button>
            <button type="button" class="mt-sq" data-act="black" aria-pressed="false" aria-label="Black out the table">${K.icon('moon')}<span>Dark</span></button>
          </div>
        </div>
        <div class="mt-badge" hidden></div>
        <div class="mt-zoom"><button type="button" class="mt-sq" data-act="zin" aria-label="Zoom in">${K.icon('zoomin')}</button><button type="button" class="mt-sq" data-act="zout" aria-label="Zoom out">${K.icon('zoomout')}</button><button type="button" class="mt-sq" data-act="fit" aria-label="Show it all">${K.icon('shrink')}</button></div>
      </div>
      <div class="mt-side ck-scroll"></div>
      <div class="mt-foot">
        <div class="mt-sel" hidden></div>
        <div class="ck-chips line mt-sub"></div>
        <div class="ck-bar mt-bar">
          <button type="button" class="ck-tool" data-act="tool" data-v="move">${K.icon('hand')}<span>Move</span></button>
          <button type="button" class="ck-tool" data-act="tool" data-v="fog">${K.icon('eye')}<span>Fog</span></button>
          <button type="button" class="ck-tool" data-act="tool" data-v="draw">${K.icon('edit')}<span>Draw</span></button>
          <button type="button" class="ck-tool" data-act="tool" data-v="add">${K.icon('users')}<span>Add</span></button>
          <button type="button" class="ck-tool" data-act="tool" data-v="aim">${K.icon('target')}<span>Aim</span></button>
          <button type="button" class="ck-tool" data-act="dice">${K.icon('dice')}<span>Dice</span></button>
        </div>
      </div>`);
    const stage = F.q('.mt-stage'), B = board(F, stage, 'keeper');
    B.big = !!P.big;

    // ---- the adventure and the map in front
    let adv = null, sc = null, light = null, picImg = null, picFor = '';
    const m = { cv: 0, fv: 0 };
    B.m = null;
    function packedOf(id) { return D.state.advs.find(a => a.id === id); }
    function firstOpen() {
      let a = packedOf(P.adv) || D.state.advs.slice().sort((x, y) => y.u - x.u)[0];
      if (!a) return null;
      return M.cleanAdv(a);
    }
    function sample() {
      const s = MAPS.SAMPLE, defs = s.maps.map(id => MAPS.MAPS.find(d => d.id === id)).filter(Boolean);
      const scenes = defs.map(d => M.fromMap(d));
      M.linkStairs(scenes);
      // the first map starts uncovered where the heroes stand
      const first = scenes[0], pc = first.tk.filter(t => t.k === 'pc');
      if (pc.length) { const r = M.region(first, Math.floor(pc[0].x), Math.floor(pc[0].y)); M.setFog(first, r, 1); }
      const a = { id: K.uid(), u: now(), o: now(), n: s.name, sc: scenes, at: scenes[0].id };
      return a;
    }
    function useAdv(a, at) {
      adv = a; P.set('adv', a.id);
      useScene(at || a.at, true);
    }
    function useScene(id, fit) {
      sc = adv.sc.find(s => s.id === id) || adv.sc[0];
      adv.at = sc.id;
      B.sel = ''; path = null; B.path = null; pend = null; B.poly = null;
      m.cv++; m.fv++;
      if (!sc.pic) picImg = null;
      rebuild(); updateTop(); sub(); selStrip();
      if (fit) F.later(() => { B.fit(null, true); B.need(); }, 0);
      loadPic();
      publish(true);
    }
    function loadPic() {
      if (!sc.pic) { picImg = null; picFor = ''; return; }
      if (picFor === sc.pic.key && picImg) return;
      const key = sc.pic.key; picFor = key;
      picGet(key).then(imgOf).then(img => { if (picFor !== key) return; picImg = img; tilesSent.clear(); m.cv++; rebuild(); B.need(); publish(true); if (!img) F.flash('The picture of this map is not on this device', 2200); });
    }
    // what the board shows comes from the map in front
    function rebuild() {
      if (!sc) return;
      light = sc.auto ? M.lit(sc) : null;
      if (light) { let more = 0; for (let i = 0; i < light.length; i++) if (light[i] && !sc.f[i]) { sc.f[i] = 1; more++; } if (more) m.fv++; }
      Object.assign(m, { w: sc.w, h: sc.h, st: sc.st, c: sc.c, f: sc.f, l: light, day: sc.day, tk: sc.tk, tp: sc.tp,
        deco: sc.mk.filter(k => M.DECOR.includes(k.k)).map(k => [k.x, k.y, k.k]), keeper: { rm: sc.rm, mk: sc.mk.filter(k => !M.DECOR.includes(k.k)) },
        picImg: sc.pic ? picImg : null, picKey: sc.pic ? sc.pic.key : '', picRect: sc.pic && picImg ? picRect(sc.pic) : null });
      m.fv++;
      B.m = m; B.cur = sc.turn ? sc.turn.ids[sc.turn.at] : '';
      sc.tk.forEach(t => { t.cur = t.id === B.cur ? 1 : 0; });
      B.grid = P.grid; B.gridOn = true;
      if (B.asTable) B.m = tableModel(viewNow(), picImg && sc.pic ? { img: picImg, rect: picRect(sc.pic) } : null);
      loadTokenPics();
      B.need();
    }
    // the part of the picture that the grid covers, in the picture's pixels
    function picRect(p) { return [p.ox, p.oy, sc.w * p.cs, sc.h * p.cs]; }

    // ---- what is kept: the adventure goes into D.state a moment after each change
    let saveT = 0;
    function saveSoon() { F.stop(saveT); saveT = F.later(saveNow, 600); }
    function saveNow() {
      F.stop(saveT); saveT = 0;
      if (!adv) return;
      sc.tk.forEach(t => { delete t.cur; });
      const packed = M.packAdv(adv);
      sc.tk.forEach(t => { t.cur = t.id === B.cur ? 1 : 0; });
      const i = D.state.advs.findIndex(a => a.id === adv.id);
      if (i >= 0) D.state.advs[i] = packed; else D.state.advs.push(packed);
      D.save();
    }
    // another device or tab changed what is kept: take it in when nothing is in the hand
    function fromElsewhere() {
      if (!adv || drag) return;
      const a = packedOf(adv.id);
      if (!a) { const next = firstOpen(); if (next) useAdv(next); return; }
      if (a.u <= adv.u) return;
      const at = sc.id; adv = M.cleanAdv(a); useScene(adv.sc.some(s => s.id === at) ? at : adv.at);
    }
    // a change of the map: kept, sent to the table, drawn
    function touch(what) {
      const t = now(); sc.u = adv.u = Math.max(t, adv.u + 1);
      if (what === 'cells') m.cv++;
      rebuild(); saveSoon(); publish(); updateTop();
    }

    // ---- undo: the whole map before each change
    const undos = [], redos = [];
    function snap() { sc.tk.forEach(t => { delete t.cur; }); const s = JSON.stringify(M.packScene(sc)); sc.tk.forEach(t => { t.cur = t.id === B.cur ? 1 : 0; }); return { id: sc.id, s }; }
    function remember() { undos.push(snap()); if (undos.length > 80) undos.shift(); redos.length = 0; }
    function restore(from, to) {
      const x = from.pop(); if (!x) { F.flash('Nothing to undo', 900); return; }
      const i = adv.sc.findIndex(s => s.id === x.id); if (i < 0) return;
      if (sc.id !== x.id) useScene(x.id);
      to.push(snap());
      adv.sc[i] = M.cleanScene(JSON.parse(x.s)); sc = adv.sc[i];
      if (!sc.tk.some(t => t.id === B.sel)) B.sel = '';
      m.cv++; touch(); selStrip(); F.play('slide');
    }
    const undo = () => restore(undos, redos), redo = () => restore(redos, undos);

    // =========================================================================
    // The table: a window of this browser, and (with Sync) other devices
    // =========================================================================
    let bc = null, net = null, netStatus = '', tableWin = null, hold = false, black = false, sentKey = '', heldMore = false, pubT = 0, seenTable = 0;
    const tilesSent = new Set();
    try { bc = new BroadcastChannel('cade-maptable-' + P.chan); bc.onmessage = e => { const d = e.data || {}; if (d.t === 'hello') { seenTable = now(); sentKey = ''; tilesSent.clear(); publish(true); updateTop(); } }; } catch (e) { bc = null; }
    function send(msg) { if (bc) try { bc.postMessage(msg); } catch (e) {} }
    function viewNow() {
      return M.tableView(sc, { blackout: black, lit: light, grid: P.grid, hp: P.tHp, names: !!P.tNames, gridOn: !!P.tGrid, flicker: !!P.flick });
    }
    function publish(now2) {
      if (!sc) return;
      if (hold && !black) { heldMore = true; updateTop(); return; }
      F.stop(pubT);
      if (!now2) { pubT = F.later(() => publish(true), 70); return; }
      const v = viewNow(), key = JSON.stringify(v);
      if (key === sentKey) return;
      sentKey = key;
      send({ t: 'state', v });
      if (net && net.isHost) try { net.setState(v); } catch (e) { console.warn(e); }
      if (v.pic && picImg) sendTiles(v.pic);
      heldMore = false;
    }
    // a picture goes to the table in pieces, and only the pieces of what was uncovered
    function sendTiles(pv) {
      const p = sc.pic, out = [];
      pv.tiles.forEach(id => { const k = p.key + ':' + id; if (tilesSent.has(k)) return; tilesSent.add(k); out.push(id); });
      if (!out.length) return;
      const cut = document.createElement('canvas'), size = M.TILE * p.cs, px = Math.min(192, Math.max(48, Math.round(size)));
      cut.width = cut.height = px; const g = cut.getContext('2d');
      out.forEach(id => {
        const [tx, ty] = id.split(',').map(Number);
        g.fillStyle = '#000'; g.fillRect(0, 0, px, px);
        cutDraw(g, picImg, [p.ox + tx * size, p.oy + ty * size, size, size], 0, 0, px, px);
        const d = cut.toDataURL('image/jpeg', 0.62), msg = { t: 'tile', key: p.key, id, d };
        send(msg);
        if (net && net.isHost) try { net.push('tile', { key: p.key, id, d }); } catch (e) { console.warn(e); }
      });
    }
    function fx(msg) { send(msg); if (net && net.isHost) try { net.push('fx', msg); } catch (e) {} }
    function setHold(on) {
      hold = on; F.q('[data-act="hold"]').setAttribute('aria-pressed', on);
      if (!on) publish(true); else F.flash('The table waits', 1100);
      updateTop();
    }
    function setBlack(on) {
      black = on; F.q('[data-act="black"]').setAttribute('aria-pressed', on);
      sentKey = ''; publish(true); F.flash(on ? 'The table is dark' : 'The table sees again', 1100); updateTop(); F.play(on ? 'thud' : 'pop');
    }
    function openTableWindow() {
      const url = M.tableLink(location.href, P.chan);
      try { tableWin = window.open(url, 'maptable-' + P.chan); } catch (e) { tableWin = null; }
      if (!tableWin) { K.copy(url, 'The link to the table is copied'); }
      F.later(() => publish(true), 900);
    }
    // another device: a party of PartyNet where this one is the host and the table only reads
    function startNet(fresh, db) {
      return loadNet().then(() => {
        const h = PN.hosting();
        let party = !fresh && P.party ? PN.decodeLink(P.party, ID) : null;
        if (!party) { if (!h.can && !db) return null; party = PN.newParty({ game: ID, db: db || h.db }); P.set('party', PN.joinUrl(party, location.origin + location.pathname)); }
        if (net) { try { net.close(); } catch (e) {} net = null; }
        net = PN.connect({ party, role: 'host', name: 'Keeper', mode: 'host', meta: { max: 16, title: adv ? adv.n : 'Map Table' },
          onStatus: s => { netStatus = s; updateNet(); }, onRoster: () => updateNet(), onIntent: () => false });
        return net.start().then(() => { sentKey = ''; tilesSent.clear(); publish(true); updateNet(); return net; }, e => { console.warn(e); netStatus = 'offline'; updateNet(); return null; });
      }, () => null);
    }
    let netSheet = null;
    function updateNet() { if (netSheet && netSheet.open && netSheet.draw) netSheet.draw(); updateTop(); }

    // =========================================================================
    // Tools
    // =========================================================================
    const SUB = {
      move: [],
      fog: [['room', 'Room'], ['brush', 'Brush'], ['shape', 'Shape']],
      draw: [['box', 'Room'], ['floor', 'Floor'], ['wall', 'Wall'], ['door', 'Door'], ['water', 'Water'], ['grass', 'Grass'], ['tree', 'Trees'], ['rubble', 'Rubble'], ['wood', 'Planks'], ['down', 'Stairs down'], ['up', 'Stairs up'], ['erase', 'Erase'], ['thing', 'Thing'], ['trap', 'Trap'], ['note', 'Note'], ['label', 'Room label']],
      add: [['pc', 'Hero'], ['npc', 'Person'], ['mon', 'Creature'], ['obj', 'Thing'], ['list', 'From the list']],
      aim: [['ping', 'Ping'], ['laser', 'Laser'], ['ruler', 'Ruler'], ['circle', 'Circle'], ['cone', 'Cone'], ['line', 'Line'], ['square', 'Square']]
    };
    const PAINT = { floor: M.FLOOR, wall: M.WALL, water: M.WATER, grass: M.GRASS, tree: M.TREE, rubble: M.RUBBLE, wood: M.WOOD, erase: M.ROCK, down: M.DOWN, up: M.UP, door: M.DOOR };
    let tool = SUB[P.tool] ? P.tool : 'move';
    const pick = { fog: 'room', draw: 'box', add: 'mon', aim: 'ping' };
    let cover = false, thing = 'chest', pend = null, path = null, drag = null;
    function setTool(t) {
      tool = t; P.set('tool', t); B.poly = null; B.rect = null; B.shape = null; B.ruler = null; B.brush = null;
      F.qa('.mt-bar [data-act="tool"]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === t));
      sub(); F.play('tap');
      if (t === 'fog') F.coach('Tap a room to uncover it for the table', 'fog');
      else if (t === 'draw') F.coach('Drag to draw; pick what with the chips', 'draw');
      else if (t === 'aim') F.coach('Tap to ping the table; drag for the laser', 'aim');
    }
    function sub() {
      const box = F.q('.mt-sub'), list = SUB[tool] || [];
      let html = list.map(x => CHIP('sub', x[1], { v: x[0], on: pick[tool] === x[0] })).join('');
      if (tool === 'move') html = CHIP('sight', 'Sight', { on: !!(sc && sc.auto), icon: 'eye' }) + CHIP('day', 'Daylight', { on: !!(sc && sc.day), icon: 'sun' }) + CHIP('turns', sc && sc.turn ? 'Next turn' : 'Turn order', { icon: sc && sc.turn ? 'next' : 'list' }) + CHIP('dice', 'Roll d20', { icon: 'dice' });
      if (tool === 'fog') html += CHIP('cover', 'Cover', { on: cover, icon: 'hidden' }) + CHIP('sight', 'Sight', { on: !!(sc && sc.auto), icon: 'eye' }) + CHIP('fogall', 'Uncover all', { icon: 'sun' }) + CHIP('fognone', 'Cover all', { icon: 'moon' });
      if (tool === 'fog' && pick.fog === 'shape' && B.poly && B.poly.length > 2) html = CHIP('shapego', cover ? 'Cover the shape' : 'Uncover the shape', { icon: 'check', cls: 'mt-go' }) + CHIP('shapeno', 'Clear', { icon: 'x' }) + html;
      if (tool === 'draw' && pick.draw === 'thing') html += '<span class="mt-sep"></span>' + M.DECOR.map(k => CHIP('thing', DECOR_NAMES[k], { v: k, on: thing === k })).join('');
      if (tool === 'aim' && sc && sc.tp.length) html += CHIP('aimclear', 'Clear areas', { icon: 'trash' });
      box.innerHTML = html;
      box.hidden = !html;
    }
    const DECOR_NAMES = { chest: 'Chest', fire: 'Fire', table: 'Table', bed: 'Bed', statue: 'Statue', barrel: 'Barrel', shelf: 'Shelf', well: 'Well', crate: 'Crate', altar: 'Altar', throne: 'Throne', rug: 'Rug' };

    // ---- the top: the map's name, turn order, what the table gets
    function updateTop() {
      if (!sc) return;
      F.q('.mt-sn').textContent = sc.n + (adv.sc.length > 1 ? ' · ' + (adv.sc.indexOf(sc) + 1) + '/' + adv.sc.length : '');
      const badge = F.q('.mt-badge'), words = black ? 'Table dark' : hold ? (heldMore ? 'Held · changes wait' : 'Held') : B.asTable ? 'What the table sees' : '';
      badge.hidden = !words; badge.textContent = words; badge.classList.toggle('mt-warn', black || hold);
      const tu = F.q('.mt-turns');
      if (sc.turn) {
        tu.hidden = false; tu.innerHTML = '';
        tu.append(K.el('span', { class: 'mt-round' }, 'Round ' + sc.turn.round));
        sc.turn.ids.forEach((id, i) => { const t = sc.tk.find(x => x.id === id); if (!t) return; const b = K.el('button', { type: 'button', class: 'mt-turn' + (i === sc.turn.at ? ' on' : ''), 'data-act': 'turnpick', 'data-v': id, 'aria-label': t.n + (i === sc.turn.at ? ', now' : '') }, [faceNode(t, 28), i === sc.turn.at ? K.el('b', {}, 'Now') : null]); tu.append(b); });
        tu.append(K.el('button', { type: 'button', class: 'mt-turn mt-next', 'data-act': 'next', 'aria-label': 'Next turn', html: K.icon('next') }));
        const on = tu.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
      } else tu.hidden = true;
      F.q('[data-act="undo"]').disabled = !undos.length;
      side();
    }
    // a wide window: the rooms of the map beside it, with what only the keeper knows a tap away
    let sideKey = '';
    function side() {
      const box = F.q('.mt-side'); if (!root.classList.contains('ck-wide')) { if (sideKey) { box.innerHTML = ''; sideKey = ''; } return; }
      const rooms = sc.rm.slice().sort((a, b) => (parseInt(a.l, 36) || 99) - (parseInt(b.l, 36) || 99));
      const open2 = r => sc.f[r.y * sc.w + r.x] > 0, key = sc.id + rooms.map(r => r.id + r.l + r.n + open2(r)).join();
      if (key === sideKey) return; sideKey = key;
      box.innerHTML = '';
      box.append(K.el('h4', { class: 'mt-h' }, rooms.length ? 'Rooms' : 'No rooms named yet'));
      rooms.forEach(r => box.append(K.el('button', { type: 'button', class: 'mt-room', 'data-act': 'room', 'data-v': r.id }, [K.el('i', {}, r.l || '•'), K.el('span', {}, r.n || 'Room'), K.el('small', {}, open2(r) ? 'seen' : '')])));
    }

    // ---- the token in the hand: a strip of what one does with it
    function selected() { return sc && sc.tk.find(t => t.id === B.sel) || null; }
    function select(id) { B.sel = id || ''; selStrip(); B.need(); if (id) F.coach('Drag a token; the path shows how far', 'drag'); }
    function selStrip() {
      const box = F.q('.mt-sel'), t = selected();
      if (!t) { box.hidden = true; box.innerHTML = ''; return; }
      box.hidden = false; box.innerHTML = '';
      const name = K.el('button', { type: 'button', class: 'mt-who', 'data-act': 'edit' }, [faceNode(t, 34), K.el('span', {}, [K.el('b', {}, t.n), K.el('small', {}, (M.KINDS.find(k => k[0] === t.k) || [, ''])[1] + (t.hid ? ' · hidden' : '') + (t.cd.length ? ' · ' + t.cd.map(c => (M.CONDS.find(x => x[0] === c) || [, c])[1]).join(', ') : ''))])]);
      box.append(name);
      if (t.mhp) box.append(K.el('div', { class: 'mt-hp' }, [K.el('button', { type: 'button', class: 'mt-sq', 'data-act': 'hp', 'data-v': '-1', 'aria-label': 'Lose a hit point', html: K.icon('minus') }), K.el('output', { 'aria-label': 'Hit points' }, t.hp + '/' + t.mhp), K.el('button', { type: 'button', class: 'mt-sq', 'data-act': 'hp', 'data-v': '1', 'aria-label': 'Gain a hit point', html: K.icon('plus') })]));
      box.append(K.el('button', { type: 'button', class: 'mt-sq', 'data-act': 'hide', 'aria-pressed': !!t.hid, 'aria-label': t.hid ? 'Show to the table' : 'Hide from the table', html: K.icon(t.hid ? 'hidden' : 'eye') }));
      box.append(K.el('button', { type: 'button', class: 'mt-sq mt-wideonly', 'data-act': 'conds', 'aria-label': 'Conditions', html: K.icon('flag') }));
      box.append(K.el('button', { type: 'button', class: 'mt-sq', 'data-act': 'edit', 'aria-label': 'Edit', html: K.icon('edit') }));
      box.append(K.el('button', { type: 'button', class: 'mt-sq mt-wideonly', 'data-act': 'deltk', 'aria-label': 'Remove', html: K.icon('trash') }));
    }
    function setHp(t, d) { remember(); t.hp = K.clamp(t.hp + d, -99, 9999); touch(); selStrip(); F.play(d < 0 ? 'hit' : 'tick'); }
    function removeToken(t) {
      remember(); const i = sc.tk.indexOf(t); sc.tk.splice(i, 1); if (sc.turn) { sc.turn.ids = sc.turn.ids.filter(id => id !== t.id); if (!sc.turn.ids.length) sc.turn = null; else sc.turn.at %= sc.turn.ids.length; }
      select(''); touch(); sub(); F.snack(t.n + ' removed', 'Undo', undo);
    }

    // =========================================================================
    // Fingers on the map
    // =========================================================================
    const fingers = new Map();
    let pinch = null, wasTap = true;
    const cellOf = (wx, wy) => [Math.floor(wx), Math.floor(wy)];
    const inside = (x, y) => x >= 0 && y >= 0 && x < sc.w && y < sc.h;
    const lift = p => (p.type === 'touch' ? 44 : 0);
    K.drag(stage, {
      many: true,
      down(p, e) {
        if (e.target.closest('button, .mt-turns, input')) return false;
        fingers.set(p.id, p);
        if (fingers.size === 2) { endOne(true); const [a, b] = [...fingers.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; return; }
        if (fingers.size > 2) return;
        startOne(p);
      },
      move(p) {
        if (!fingers.has(p.id)) return;
        if (pinch && fingers.size >= 2) {
          const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
          B.pan(x - pinch.x, y - pinch.y); if (pinch.d > 10) B.zoomAt(x, y, d / pinch.d); pinch = { d, x, y }; B.need(); return;
        }
        moveOne(p);
      },
      up(p) { const was = fingers.has(p.id); fingers.delete(p.id); if (!was) return; if (pinch) { if (!fingers.size) pinch = null; return; } upOne(p); },
      cancel(p) { fingers.delete(p.id); if (!fingers.size) pinch = null; endOne(true); }
    });
    F.on(stage, 'wheel', e => { e.preventDefault(); const r = stage.getBoundingClientRect(); B.zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0022))); B.need(); }, { passive: false });
    let one = null;                                 // what one finger does: { kind, … }
    function startOne(p) {
      const [wx, wy] = B.toWorld(p.x, p.y), [cx, cy] = cellOf(wx, wy), t = B.tokenAt(wx, wy);
      one = { kind: 'pan', p, wx, wy, cx, cy, last: [p.x, p.y] };
      if (B.asTable) return;
      if (tool === 'move' || tool === 'add') { if (t) { one.kind = 'token'; one.t = t; one.from = [t.x, t.y]; } return; }
      if (tool === 'fog' && pick.fog === 'brush') { one.kind = 'brush'; remember(); brushAt(wx, wy); return; }
      if (tool === 'draw') {
        const d = pick.draw;
        if (PAINT[d] != null && d !== 'door' && d !== 'up' && d !== 'down') { one.kind = 'paint'; remember(); paintAt(cx, cy, PAINT[d]); return; }
        if (d === 'box') { one.kind = 'box'; B.rect = [cx, cy, cx, cy]; return; }
        return;
      }
      if (tool === 'aim') {
        const a = pick.aim;
        if (a === 'laser') { one.kind = 'laser'; one.lid = K.uid(); one.buf = []; laserAt(wx, wy); return; }
        if (a === 'ruler') { one.kind = 'ruler'; B.ruler = [snapH(wx), snapH(wy), snapH(wx), snapH(wy)]; B.ruler.label = M.say(0, P.units); return; }
        if (M.TEMPLATES.includes(a)) { one.kind = 'shape'; B.shape = { k: a, x: a === 'square' ? cx + 0.5 : snapH(wx), y: a === 'square' ? cy + 0.5 : snapH(wy), r: 0.5, a: 0, c: 1 }; return; }
      }
    }
    const snapH = v => Math.round(v * 2) / 2;
    function moveOne(p) {
      if (!one) return;
      const [wx, wy] = B.toWorld(p.x, p.y);
      const k = one.kind;
      if (k === 'pan') { if (p.moved) { B.pan(p.x - one.last[0], p.y - one.last[1]); one.last = [p.x, p.y]; B.need(); } return; }
      if (k === 'token') {
        if (!p.moved) return;
        const t = one.t, ly = lift(p) / B.cam.z;
        if (!drag) { drag = t; remember(); select(t.id); B.drag = t; path = { cells: [[Math.floor(t.x), Math.floor(t.y)]] }; F.play('pick'); }
        t.x = K.clamp(wx, 0, sc.w); t.y = K.clamp(wy - ly, 0, sc.h);
        B.drag.lift = 0;
        const c = [Math.floor(t.x), Math.floor(t.y)], last = path.cells[path.cells.length - 1];
        if (c[0] !== last[0] || c[1] !== last[1]) { stepPath(path.cells, c); if (!sc.day) { rebuildLight(); } }
        path.label = distance(path.cells);
        B.path = path; B.need(); return;
      }
      if (k === 'brush') { brushAt(wx, wy); return; }
      if (k === 'paint') { const [cx, cy] = cellOf(wx, wy); lineCells(one.cx, one.cy, cx, cy).forEach(q => paintAt(q[0], q[1], PAINT[pick.draw])); one.cx = cx; one.cy = cy; return; }
      if (k === 'box') { const [cx, cy] = cellOf(wx, wy); B.rect[2] = cx; B.rect[3] = cy; B.need(); return; }
      if (k === 'laser') { laserAt(wx, wy); return; }
      if (k === 'ruler') { B.ruler[2] = snapH(wx); B.ruler[3] = snapH(wy); const n = rulerCells(B.ruler); B.ruler.label = M.say(n, P.units); B.need(); return; }
      if (k === 'shape') {
        const s = B.shape, dx = wx - s.x, dy = wy - s.y, d = Math.hypot(dx, dy);
        if (s.k === 'square') s.r = Math.max(1, Math.round(d * 2) ); else s.r = Math.max(1, Math.round(d));
        s.a = Math.atan2(dy, dx); if (s.k !== 'circle' && s.k !== 'square') s.a = Math.round(s.a / (Math.PI / 8)) * (Math.PI / 8);
        s.label = s.k === 'circle' ? M.say(s.r, P.units) + ' radius' : s.k === 'square' ? M.say(s.r, P.units) + ' side' : M.say(s.r, P.units);
        B.need();
      }
    }
    function upOne(p) {
      if (!one) return;
      const o = one; one = null;
      const [wx, wy] = B.toWorld(p.x, p.y), [cx, cy] = cellOf(wx, wy);
      if (o.kind === 'token' && drag) { dropToken(drag); F.coach.done(); return; }
      if (o.kind === 'brush') { B.brush = null; touch(); return; }
      if (o.kind === 'paint') { touch(); F.coach.done(); return; }
      if (o.kind === 'box') { const r = B.rect; B.rect = null; if (Math.abs(r[2] - r[0]) >= 1 && Math.abs(r[3] - r[1]) >= 1) { remember(); boxRoom(r); m.dirty = [Math.min(r[0], r[2]) - 1, Math.min(r[1], r[3]) - 1, Math.max(r[0], r[2]) + 1, Math.max(r[1], r[3]) + 1]; touch('cells'); F.play('put'); } else B.need(); return; }
      if (o.kind === 'laser') { flushLaser(o, true); F.coach.done(); return; }
      if (o.kind === 'ruler') { F.later(() => { B.ruler = null; B.need(); }, 1600); return; }
      if (o.kind === 'shape') { const s = B.shape; B.shape = null; if (s.r >= 1 && p.moved) { remember(); sc.tp.push({ id: K.uid(), k: s.k, x: s.x, y: s.y, r: s.r, a: s.a, c: 1 }); touch(); sub(); F.play('put'); } else B.need(); return; }
      if (!p.moved) tapAt(wx, wy, cx, cy, o);
    }
    function endOne(lost) {
      if (!one) return;
      if (drag) { const t = drag; t.x = one.from[0]; t.y = one.from[1]; drag = null; B.drag = null; path = null; B.path = null; undos.pop(); rebuild(); }
      if (one.kind === 'box') B.rect = null;
      if (one.kind === 'shape') B.shape = null;
      if (one.kind === 'brush' || one.kind === 'paint') touch();
      one = null; B.need();
    }
    function rebuildLight() { if (!sc.auto) return; light = M.lit(sc); m.l = light; m.fv++; B.need(); }
    // cells from a to b (the walk of a finger, no gaps)
    function lineCells(x0, y0, x1, y1) { const out = [], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 1; i <= n; i++) out.push([Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n)]); return n ? out : [[x1, y1]]; }
    function stepPath(cells, c) { const l = cells[cells.length - 1]; lineCells(l[0], l[1], c[0], c[1]).forEach(q => { const back = cells.length > 1 && cells[cells.length - 2][0] === q[0] && cells[cells.length - 2][1] === q[1]; if (back) cells.pop(); else cells.push(q); }); }
    function distance(cells) { const n = P.grid === 'hex' ? M.hexSteps(cells) : M.steps(cells, P.diag); return M.say(n, P.units); }
    function rulerCells(r) { const a = [Math.floor(r[0]), Math.floor(r[1])], b = [Math.floor(r[2]), Math.floor(r[3])]; return P.grid === 'hex' ? M.hexSteps([a].concat(lineCells(a[0], a[1], b[0], b[1]))) : M.steps([a].concat(lineCells(a[0], a[1], b[0], b[1])), P.diag); }
    function dropToken(t) {
      drag = null; B.drag = null;
      const s = t.s, half = s / 2;
      let x = Math.round(t.x - half) + half, y = Math.round(t.y - half) + half;
      if (P.grid === 'hex' && s === 1) { const row = Math.floor(y); const off = row & 1 ? 0.5 : 0; x = Math.floor(t.x - off) + 0.5 + off; y = row + 0.5; }
      x = K.clamp(x, half, sc.w - half); y = K.clamp(y, half, sc.h - half);
      const ox = x, oy = y;
      F.tween(K.still() || P.calm ? 0 : 140, k => { t.x = t.x + (ox - t.x) * k; t.y = t.y + (oy - t.y) * k; B.need(); }, () => { t.x = ox; t.y = oy; });
      t.x = ox; t.y = oy;
      F.play('put');
      const moved = path ? path.label : '';
      path = null; F.later(() => { B.path = null; B.need(); }, 900);
      // stairs with a way: where the token stands
      const cell = sc.c[M.cellAt(sc, ox, oy)];
      if ((cell === M.UP || cell === M.DOWN) && t.k === 'pc') { const l = sc.mk.find(k => k.k === 'link' && k.x === Math.floor(ox) && k.y === Math.floor(oy) && k.to); if (l) { const to = adv.sc.find(s2 => s2.id === l.to); if (to) F.snack('Stairs to ' + to.n, 'Go with the party', () => goStairs(l)); } }
      touch(); if (moved) F.say(t.n + ' moved ' + moved);
    }
    function brushAt(wx, wy) {
      const r = 1.6; B.brush = { x: wx, y: wy, r };
      const n = M.setFog(sc, M.disc(sc, wx, wy, r), !cover);
      if (n) { m.fv++; publish(); }
      B.need();
    }
    function paintAt(x, y, ch) {
      if (!inside(x, y)) return;
      const i = y * sc.w + x; if (sc.c[i] === ch) return;
      sc.c[i] = ch;
      if (ch === M.ROCK || ch === M.WALL) sc.mk = sc.mk.filter(k => !(k.x === x && k.y === y && M.DECOR.includes(k.k)));
      // the walls follow the floor: rock next to new ground becomes wall
      if (ch !== M.ROCK && ch !== M.WALL && !sc.pic) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (inside(nx, ny) && sc.c[ny * sc.w + nx] === M.ROCK) sc.c[ny * sc.w + nx] = M.WALL; }
      m.cv++; m.dirty = m.dirty ? [Math.min(m.dirty[0], x - 1), Math.min(m.dirty[1], y - 1), Math.max(m.dirty[2], x + 1), Math.max(m.dirty[3], y + 1)] : [x - 1, y - 1, x + 1, y + 1];
      B.need();
    }
    function boxRoom(r) {
      const x0 = Math.min(r[0], r[2]), x1 = Math.max(r[0], r[2]), y0 = Math.min(r[1], r[3]), y1 = Math.max(r[1], r[3]);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (!inside(x, y)) continue; const i = y * sc.w + x, edge = x === x0 || x === x1 || y === y0 || y === y1; if (edge) { if (sc.c[i] === M.ROCK) sc.c[i] = M.WALL; } else if (!M.walk(sc.c[i]) || sc.c[i] === M.ROCK) sc.c[i] = M.FLOOR; else if (sc.c[i] === M.WALL) sc.c[i] = M.FLOOR; }
      // a room drawn against another: the shared wall gets a door in its middle
      F.flash('Room drawn; add a door where it meets the rest', 1600);
    }
    // ---- a tap
    function tapAt(wx, wy, cx, cy, o) {
      const t = B.tokenAt(wx, wy);
      if (B.asTable) { preview(false); return; }
      if (tool === 'move') {
        if (t) { select(B.sel === t.id ? '' : t.id); F.play('tap'); return; }
        if (!inside(cx, cy)) { select(''); return; }
        const ch = sc.c[cy * sc.w + cx];
        const mark = markAt(cx, cy);
        if (mark) { markSheet(mark); return; }
        if (M.isDoor(ch)) { remember(); sc.c[cy * sc.w + cx] = ch === M.OPEN ? M.DOOR : M.OPEN; m.cv++; m.dirty = [cx - 1, cy - 1, cx + 1, cy + 1]; touch('cells'); F.play(ch === M.OPEN ? 'thud' : 'slide'); F.flash(ch === M.OPEN ? 'Door closed' : ch === M.SECRET ? 'Secret door found' : 'Door open', 800); return; }
        if (ch === M.UP || ch === M.DOWN) { const l = sc.mk.find(k => k.k === 'link' && k.x === cx && k.y === cy); linkSheet(l, cx, cy); return; }
        const room = roomAt(wx, wy); if (room) { roomSheet(room); return; }
        if (B.sel) { select(''); return; }
        return;
      }
      if (tool === 'fog') {
        if (!inside(cx, cy)) return;
        if (pick.fog === 'room') { remember(); const n = M.setFog(sc, M.region(sc, cx, cy), !cover); if (n) { touch(); F.play(cover ? 'thud' : 'flip'); F.coach.done(); } else { undos.pop(); F.flash(cover ? 'Covered already' : 'Uncovered already', 800); } return; }
        if (pick.fog === 'shape') { B.poly = B.poly || []; const f = B.poly[0]; if (f && B.poly.length > 2 && Math.hypot((f[0] - wx) * B.cam.z, (f[1] - wy) * B.cam.z) < 22) { shapeGo(); return; } B.poly.push([wx, wy]); sub(); B.need(); return; }
        return;
      }
      if (tool === 'draw') {
        if (!inside(cx, cy)) return;
        const d = pick.draw;
        if (d === 'door' || d === 'up' || d === 'down') { remember(); paintAt(cx, cy, PAINT[d]); if (d === 'door') { const i = cy * sc.w + cx; if (sc.c[i] !== M.DOOR) sc.c[i] = M.DOOR; } touch('cells'); F.play('put'); return; }
        if (d === 'thing') { const was = sc.mk.find(k => k.x === cx && k.y === cy && M.DECOR.includes(k.k)); remember(); if (was) sc.mk.splice(sc.mk.indexOf(was), 1); else if (M.walk(sc.c[cy * sc.w + cx])) sc.mk.push({ id: K.uid(), k: thing, x: cx, y: cy }); else { undos.pop(); return; } m.dirty = [cx - 1, cy - 1, cx + 1, cy + 1]; touch('cells'); F.play('put'); return; }
        if (d === 'trap' || d === 'note') { const was = markAt(cx, cy); if (was) { markSheet(was); return; } remember(); const k = { id: K.uid(), k: d, x: cx, y: cy, t: '' }; sc.mk.push(k); touch(); markSheet(k, true); return; }
        if (d === 'label') { remember(); const used = new Set(sc.rm.map(r => r.l)), l = M.LABELS.split('').find(c => !used.has(c)) || String(sc.rm.length + 1); const r = { id: K.uid(), l, n: 'Room ' + l, t: '', x: cx, y: cy }; sc.rm.push(r); touch(); roomSheet(r, true); return; }
        return;
      }
      if (tool === 'add') {
        if (t) { select(t.id); editToken(t); return; }
        if (!inside(cx, cy) || !M.walk(sc.c[cy * sc.w + cx])) { F.flash('Put it on open ground', 900); return; }
        if (pick.add === 'list') { beastSheet(cx, cy); return; }
        addToken(pick.add, cx, cy);
        return;
      }
      if (tool === 'aim') {
        const tp = B.templateAt(wx, wy);
        if (tp && pick.aim !== 'ping') { remember(); sc.tp.splice(sc.tp.indexOf(tp), 1); touch(); sub(); F.snack('Area removed', 'Undo', undo); return; }
        if (pick.aim === 'ping' || pick.aim === 'laser') { const c = 2; B.ping(wx, wy, c); F.coach.done(); fx({ t: 'fx', k: 'ping', x: wx, y: wy, c }); F.play('ring'); return; }
      }
    }
    function markAt(x, y) { return sc.mk.find(k => (k.k === 'trap' || k.k === 'note') && k.x === x && k.y === y) || null; }
    function roomAt(wx, wy) { return sc.rm.find(r => Math.hypot(r.x + 0.5 - wx, r.y + 0.5 - wy) < Math.max(0.6, 15 / B.cam.z)) || null; }
    function shapeGo() { if (!B.poly || B.poly.length < 3) return; remember(); const n = M.setFog(sc, M.poly(sc, B.poly), !cover); B.poly = null; if (n) { touch(); F.play('flip'); } else undos.pop(); sub(); B.need(); }
    // ---- the laser: points go to the table in small bunches
    let laserT = 0;
    function laserAt(wx, wy) { B.addLaser(wx, wy, one ? one.lid : ''); if (one) one.buf.push([Math.round(wx * 100) / 100, Math.round(wy * 100) / 100]); if (!laserT) laserT = F.later(() => { laserT = 0; flushLaser(one); }, 60); }
    function flushLaser(o, end) { if (!o || !o.buf || !o.buf.length) return; fx({ t: 'fx', k: 'laser', id: o.lid, pts: o.buf.splice(0) }); }
    function addToken(kind, cx, cy, from) {
      remember();
      const r = K.rng('tk' + now() + Math.random()), base = from || {};
      const n = base.n || { pc: 'Hero', npc: 'Person', mon: 'Creature', obj: 'Thing' }[kind];
      const same = sc.tk.filter(t => t.n.replace(/ \d+$/, '') === n).length;
      const f = kind === 'obj' && !base.f ? null : base.f || M.faceOf(n + r(), base.b != null ? base.b : kind === 'mon' ? r.pick([0, 1, 2, 3, 4, 5, 6]) : 0);
      const s = base.s || 1;
      const t = M.cleanToken({ n: same ? n + ' ' + (same + 1) : n, k: kind, c: base.c != null ? base.c : kind === 'pc' ? r.int(12) : kind === 'mon' ? 1 : kind === 'npc' ? 3 : 11, s, x: cx + s / 2, y: cy + s / 2, hp: base.hp || (kind === 'obj' ? 0 : 10), mhp: base.hp || (kind === 'obj' ? 0 : 10), f, li: kind === 'pc' ? 'torch' : 'none', hid: kind === 'mon' && !visibleCell(cx, cy) ? 1 : 0 }, sc);
      sc.tk.push(t); select(t.id); touch(); F.play('pop');
      if (t.hid) F.flash('Hidden until you show it', 1100);
      return t;
    }
    const visibleCell = (x, y) => { const i = y * sc.w + x; return light ? light[i] > 0 : sc.f[i] > 0; };
    function goStairs(l) {
      const to = adv.sc.find(s => s.id === l.to); if (!to) return;
      const party = sc.tk.filter(t => t.k === 'pc');
      remember();
      sc.tk = sc.tk.filter(t => t.k !== 'pc'); touch();
      party.forEach((t, i) => { const c = M.cleanToken(Object.assign({}, t, { id: K.uid(), x: l.tx + 0.5 + (i % 2), y: l.ty + 0.5 + (i >> 1) }), to); const ok = M.walk(to.c[M.cellAt(to, c.x, c.y)]); if (!ok) { c.x = l.tx + 0.5; c.y = l.ty + 0.5; } to.tk = to.tk.filter(x => x.n !== t.n || x.k !== 'pc'); to.tk.push(c); });
      useScene(to.id, false);
      F.later(() => { const p = sc.tk.find(t => t.k === 'pc'); if (p) { B.cam.x = p.x; B.cam.y = p.y; B.cam.z = Math.max(B.cam.z, 30); } rebuild(); publish(true); }, 0);
      F.play('go'); F.flash(sc.n, 1200);
    }

    // =========================================================================
    // Buttons
    // =========================================================================
    F.acts({
      tool: b => setTool(b.dataset.v),
      sub: b => { pick[tool] = b.dataset.v; B.poly = null; sub(); F.play('tap'); },
      thing: b => { thing = b.dataset.v; sub(); },
      cover: () => { cover = !cover; sub(); },
      sight: () => { remember(); sc.auto = sc.auto ? 0 : 1; touch(); sub(); F.flash(sc.auto ? 'The heroes uncover what they see' : 'Only you uncover', 1300); },
      day: () => { remember(); sc.day = sc.day ? 0 : 1; touch(); sub(); F.flash(sc.day ? 'Daylight' : 'Darkness: only lights show the way', 1300); },
      fogall: () => { remember(); M.setFog(sc, sc.c.map((c, i) => i), 1); touch(); F.play('flip'); },
      fognone: () => { remember(); M.setFog(sc, sc.c.map((c, i) => i), 0); touch(); F.play('thud'); },
      shapego: shapeGo,
      shapeno: () => { B.poly = null; sub(); B.need(); },
      aimclear: () => { remember(); sc.tp = []; touch(); sub(); F.snack('Areas cleared', 'Undo', undo); },
      dice: (b) => b.closest('.mt-sub') ? quickRoll('1d20') : diceSheet(),
      turns: () => (sc.turn ? nextTurn() : turnSheet()),
      next: () => nextTurn(),
      turnpick: b => { const t = sc.tk.find(x => x.id === b.dataset.v); if (t) { select(t.id); B.cam.x = t.x; B.cam.y = t.y; B.need(); } },
      scenes: scenesSheet,
      room: b => { const r = sc.rm.find(x => x.id === b.dataset.v); if (!r) return; const from = Object.assign({}, B.cam); F.tween(P.calm ? 0 : 240, k => { B.cam.x = from.x + (r.x + 0.5 - from.x) * k; B.cam.y = from.y + (r.y + 0.5 - from.y) * k; B.need(); }); roomSheet(r); },
      undo, hold: () => setHold(!hold), black: () => setBlack(!black),
      zin: () => { B.zoomAt(B.W / 2, B.H / 2, 1.3); B.need(); }, zout: () => { B.zoomAt(B.W / 2, B.H / 2, 1 / 1.3); B.need(); }, fit: () => B.fit(),
      hp: b => { const t = selected(); if (t) setHp(t, +b.dataset.v); },
      hide: () => { const t = selected(); if (!t) return; remember(); t.hid = t.hid ? 0 : 1; touch(); selStrip(); F.flash(t.hid ? t.n + ' is hidden' : t.n + ' is shown', 900); },
      conds: () => { const t = selected(); if (t) condSheet(t); },
      edit: () => { const t = selected(); if (t) editToken(t); },
      deltk: () => { const t = selected(); if (t) removeToken(t); }
    });
    function back() { if (B.asTable) { preview(false); return true; } if (B.sel) { select(''); return true; } if (B.poly) { B.poly = null; sub(); B.need(); return true; } if (tool !== 'move') { setTool('move'); return true; } return false; }
    function keys(k, e) {
      if (k === 'undo' || k === 'z') { undo(); return true; }
      if (k === 'redo' || k === 'y') { redo(); return true; }
      const tools = ['move', 'fog', 'draw', 'add', 'aim'];
      if (/^[1-5]$/.test(k)) { setTool(tools[+k - 1]); return true; }
      if (k === '6') { diceSheet(); return true; }
      if (k === '+' || k === '=') { B.zoomAt(B.W / 2, B.H / 2, 1.25); B.need(); return true; }
      if (k === '-' || k === '_') { B.zoomAt(B.W / 2, B.H / 2, 0.8); B.need(); return true; }
      if (k === '0') { B.fit(); return true; }
      if (k === 't') { preview(!B.asTable); return true; }
      if (k === 'h') { setHold(!hold); return true; }
      if (k === 'b') { setBlack(!black); return true; }
      if (k === 'r') { quickRoll('1d20'); return true; }
      if (k === 'n') { nextTurn(); return true; }
      if (k === 'f') { setTool('fog'); return true; }
      const t = selected(), d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
      if (d && t) { remember(); t.x = K.clamp(t.x + d[0], t.s / 2, sc.w - t.s / 2); t.y = K.clamp(t.y + d[1], t.s / 2, sc.h - t.s / 2); touch(); return true; }
      if (d) { B.pan(-d[0] * 60, -d[1] * 60); B.need(); return true; }
      if ((k === 'Delete' || k === 'Backspace') && t) { removeToken(t); return true; }
      if (k === 'Enter' && t) { editToken(t); return true; }
      if (k === 'Tab' && sc.tk.length) { const i = sc.tk.findIndex(x => x.id === B.sel); const n = sc.tk[(i + (e && e.shiftKey ? sc.tk.length - 1 : 1)) % sc.tk.length]; select(n.id); B.cam.x = n.x; B.cam.y = n.y; B.need(); return true; }
      return false;
    }
    function preview(on) {
      B.asTable = on; F.head.look.setAttribute('aria-pressed', on); root.classList.toggle('mt-asTable', on);
      if (on) { const v = viewNow(); B.m = tableModel(v, B.m && B.m.picImg ? { img: picImg, rect: picRect(sc.pic) } : null); B.sel = ''; selStrip(); }
      else rebuild();
      B.key = ''; updateTop(); B.need();
    }
    // the table's view as the board's model, for the preview
    function tableModel(v, pic) {
      if (v.bo) return { w: sc.w, h: sc.h, st: sc.st, c: new Array(sc.w * sc.h).fill(M.ROCK), f: new Uint8Array(sc.w * sc.h), l: null, tk: [], tp: [], deco: [], fv: -1, cv: -1 };
      const n = v.w * v.h;
      return { w: v.w, h: v.h, st: v.st, c: M.unrle(v.c, n, M.ROCK), f: M.bytesIn(v.f, n), l: v.l ? M.bytesIn(v.l, n) : null, tk: v.tk, tp: v.tp, deco: v.mk, day: v.day, fv: 'p' + now(), cv: 'p' + now(), picImg: pic ? pic.img : null, picRect: pic ? pic.rect : null, picKey: v.pic ? v.pic.key : '' };
    }
    function fitStage() { B.size(stage.clientWidth, stage.clientHeight); if (!fitted && B.m) { fitted = true; B.fit(null, true); } B.need(); }
    let fitted = false;

    // ---- dice
    function quickRoll(e, secret) {
      const r = M.roll(e, Math.random);
      if (!r) { F.flash('Write it like 2d6+3', 1200); return null; }
      D.state.log.push({ e: r.e, t: r.total, d: r.dice.map(x => x.v).join(' '), at: now(), s: secret ? 1 : 0 }); if (D.state.log.length > 40) D.state.log.shift(); D.save();
      if (!secret) fx({ t: 'fx', k: 'dice', e: r.e, total: r.total, dice: r.dice.slice(0, 20), crit: r.crit || '' });
      F.flash(r.e + ' → ' + r.total + (r.crit === 'hi' ? ' · natural 20' : r.crit === 'lo' ? ' · natural 1' : '') + (secret ? ' (secret)' : ''), 1800, 0.18);
      F.play('roll');
      return r;
    }
    function nextTurn() {
      if (!sc.turn) { turnSheet(); return; }
      remember(); const tu = sc.turn; tu.at++; if (tu.at >= tu.ids.length) { tu.at = 0; tu.round++; F.flash('Round ' + tu.round, 1000); }
      const t = sc.tk.find(x => x.id === tu.ids[tu.at]);
      touch(); sub(); F.play('tock');
      if (t) { select(t.id); if (!K.still()) { const from = Object.assign({}, B.cam); F.tween(P.calm ? 0 : 260, k => { B.cam.x = from.x + (t.x - from.x) * k; B.cam.y = from.y + (t.y - from.y) * k; B.need(); }); } F.say(t.n + '’s turn'); }
    }

    // =========================================================================
    // Sheets
    // =========================================================================
    const field = (label, node) => K.el('label', { class: 'ck-field' }, [K.el('span', {}, label), node]);
    const input = (v, o) => K.el('input', Object.assign({ class: 'ck-in', value: v == null ? '' : v, autocomplete: 'off' }, o || {}));
    const area = (v, o) => { const t = K.el('textarea', Object.assign({ class: 'ck-in mt-area', rows: 4 }, o || {})); t.value = v || ''; return t; };
    const group = (label, kids) => K.el('div', { class: 'mt-group' }, [label ? K.el('h4', {}, label) : null].concat(kids));
    const btn = (label, icon, run, cls) => K.el('button', { type: 'button', class: 'ck-b ' + (cls || 'soft'), onclick: run, html: (icon ? K.icon(icon) : '') + '<span>' + K.esc(label) + '</span>' });

    // ---- a token, all of it
    function editToken(t) {
      remember();
      const was = JSON.stringify(t), node = K.el('div', { class: 'mt-edit' });
      const prev = K.el('div', { class: 'mt-prev' }), draw = () => { prev.innerHTML = ''; prev.append(faceNode(t, 96)); B.need(); };
      const name = input(t.n, { maxlength: 40, 'aria-label': 'Name' });
      name.addEventListener('input', () => { t.n = name.value.trim() || 'Token'; B.need(); });
      const kinds = K.seg({ cls: 'mt-kinds', options: M.KINDS, value: t.k, label: 'Kind', onChange: v => { t.k = v; draw(); } });
      const size = K.seg({ options: [[1, 'Small'], [2, 'Large'], [3, 'Huge'], [4, 'Giant']], value: t.s, label: 'Size', onChange: v => { t.x += (v - t.s) / 2; t.y += (v - t.s) / 2; t.s = v; B.need(); } });
      const colors = K.el('div', { class: 'mt-colors', role: 'radiogroup', 'aria-label': 'Color' });
      K.hues.forEach((h, i) => colors.append(K.el('button', { type: 'button', role: 'radio', 'aria-checked': t.c === i, 'aria-label': 'Color ' + (i + 1), style: 'background:' + h, onclick: e => { t.c = i; colors.querySelectorAll('button').forEach((b, j) => b.setAttribute('aria-checked', j === i)); draw(); } })));
      // the face from parts
      const PARTS = [['b', 'Kind of face', ['Person', 'Beast', 'Undead', 'Ooze', 'Bug', 'Reptile', 'Fiend']], ['sk', 'Skin'], ['hs', 'Hair'], ['hc', 'Hair color'], ['bd', 'Beard'], ['hat', 'Headwear'], ['ear', 'Ears'], ['ey', 'Eyes'], ['mk', 'Mark']];
      const parts = K.el('div', { class: 'mt-parts' });
      function partsDraw() {
        parts.innerHTML = '';
        if (!t.f) { parts.append(btn('Draw a face', 'palette', () => { t.f = M.faceOf(t.n + now(), t.k === 'mon' ? 1 : 0); partsDraw(); draw(); })); return; }
        PARTS.forEach(p => { if (t.f.b && !['b', 'sk', 'hc', 'ey'].includes(p[0])) return; parts.append(K.el('div', { class: 'mt-part' }, [K.el('span', {}, p[1]), K.stepper({ value: t.f[p[0]], min: 0, max: M.FACE[p[0]] - 1, label: p[1], show: v => (p[2] ? p[2][v] : String(v + 1)), onChange: v => { t.f[p[0]] = v; if (p[0] === 'b') partsDraw(); draw(); } })])); });
        parts.append(K.el('div', { class: 'ck-btns' }, [btn('Shuffle', 'shuffle', () => { t.f = M.faceOf(t.n + now() + Math.random(), t.f.b); partsDraw(); draw(); }), btn('Initials instead', 'x', () => { t.f = null; partsDraw(); draw(); })]));
      }
      partsDraw();
      const own = btn(t.p ? 'Another picture' : 'Own picture', 'image', () => ownPicture(t, () => { own.querySelector('span').textContent = 'Another picture'; draw(); }));
      const hp = K.stepper({ value: t.hp, min: -99, max: 9999, label: 'Hit points', onChange: v => { t.hp = v; } }), mhp = K.stepper({ value: t.mhp, min: 0, max: 9999, label: 'Most hit points', onChange: v => { t.mhp = v; if (t.hp > v) { t.hp = v; hp.set(v); } } });
      const lights = K.seg({ options: M.LIGHTS.map(l => [l[0], l[1]]), value: t.li, label: 'Light', onChange: v => { t.li = v; } });
      const tog = (label, k) => K.toggle({ label, value: !!t[k], onChange: on => { t[k] = on ? 1 : 0; B.need(); } });
      const groups = K.seg({ options: [['', 'None'], ['A', 'A'], ['B', 'B'], ['C', 'C'], ['D', 'D']], value: t.g || '', label: 'Group', onChange: v => { t.g = v; } });
      const note = area(t.note, { maxlength: 600, 'aria-label': 'Note for you' });
      note.addEventListener('input', () => { t.note = note.value; });
      node.append(
        K.el('div', { class: 'mt-head2' }, [prev, K.el('div', { class: 'mt-grow' }, [field('Name', name)])]), kinds,
        group('Look', [colors, parts, own]),
        group('Size', [size]),
        t.k !== 'obj' || t.mhp ? group('Hit points', [K.el('div', { class: 'mt-two' }, [field('Now', hp), field('Most', mhp)])]) : null,
        group('At the table', [tog('Name shown', 'tn'), tog('Hit points shown', 'hb'), tog('Hidden', 'hid')]),
        t.k === 'pc' ? group('Light', [lights]) : group('Light it carries', [lights]),
        group('Conditions', [condChips(t)]),
        group('Group: moves and hides together', [groups, K.el('div', { class: 'ck-btns' }, [btn('Hide the group', 'hidden', () => groupDo(t, 1)), btn('Show the group', 'eye', () => groupDo(t, 0))])]),
        group('Only for you', [note])
      );
      draw();
      F.sheet({ title: 'Token', node, full: true, buttons: [{ label: 'Remove', icon: 'trash', no: true, run: () => { F.later(() => removeToken(t), 0); } }, { label: 'Copy', icon: 'copy', run: () => { const c = M.cleanToken(Object.assign({}, t, { id: K.uid(), x: Math.min(sc.w - t.s / 2, t.x + 1) }), sc); sc.tk.push(c); F.later(() => select(c.id), 0); } }, { label: 'Done', go: true }],
        closed: () => { if (JSON.stringify(t) === was) undos.pop(); touch(); selStrip(); } });
    }
    function groupDo(t, hid) { if (!t.g) { F.flash('Give it a group first', 1000); return; } sc.tk.forEach(x => { if (x.g === t.g) x.hid = hid; }); touch(); F.flash(hid ? 'Group hidden' : 'Group shown', 900); }
    function condChips(t) {
      const box = K.el('div', { class: 'ck-chips mt-conds' });
      M.CONDS.forEach((c, i) => box.append(K.el('button', { type: 'button', class: 'ck-chip', 'aria-pressed': t.cd.includes(c[0]), onclick: e => { const on = !t.cd.includes(c[0]); t.cd = on ? t.cd.concat(c[0]).slice(0, 8) : t.cd.filter(x => x !== c[0]); e.currentTarget.setAttribute('aria-pressed', on); B.need(); }, html: '<i class="mt-cd" style="background:' + K.hues[i % 12] + '">' + c[2] + '</i><span>' + c[1] + '</span>' })));
      return box;
    }
    function condSheet(t) {
      remember(); const was = t.cd.join();
      F.sheet({ title: 'Conditions of ' + t.n, node: condChips(t), buttons: [{ label: 'None', run: () => { t.cd = []; } }, { label: 'Done', go: true }], closed: () => { if (t.cd.join() === was) undos.pop(); touch(); selStrip(); } });
    }
    function ownPicture(t, done) {
      K.pick({ accept: 'image/*' }).then(files => {
        const f = files[0]; if (!f) return;
        const url = URL.createObjectURL(f);
        imgOf(url).then(img => {
          URL.revokeObjectURL(url); if (!img) { F.flash('That picture cannot be read', 1200); return; }
          const c = document.createElement('canvas'), s = Math.min(img.width, img.height); c.width = c.height = 256;
          c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 256, 256);
          const d = c.toDataURL('image/jpeg', 0.85), key = 'tk' + K.uid();
          picSet(key, d); t.p = key; B.pics[key] = c; done();
        });
      });
    }
    // pictures of tokens, from this device's store
    function loadTokenPics() { sc.tk.forEach(t => { if (t.p && !(t.p in B.pics)) { B.pics[t.p] = null; picGet(t.p).then(imgOf).then(i => { if (i) { B.pics[t.p] = i; B.need(); } }); } }); }

    // ---- a room: its name and what only the keeper reads
    function roomSheet(r, fresh) {
      remember(); const was = JSON.stringify(r);
      const name = input(r.n, { maxlength: 60 }), label = input(r.l, { maxlength: 3, class: 'ck-in mt-short' }), text = area(r.t, { maxlength: 2000, rows: 7 });
      name.addEventListener('input', () => { r.n = name.value; }); label.addEventListener('input', () => { r.l = label.value.trim().slice(0, 3); B.need(); }); text.addEventListener('input', () => { r.t = text.value; });
      const reg = () => M.region(sc, r.x, r.y);
      const node = K.el('div', {}, [K.el('div', { class: 'mt-two' }, [field('Label', label), field('Name', name)]), field('What only you know', text),
        K.el('div', { class: 'ck-btns' }, [btn('Uncover the room', 'eye', () => { M.setFog(sc, reg(), 1); touch(); F.play('flip'); s.close(); }), btn('Cover it', 'hidden', () => { M.setFog(sc, reg(), 0); touch(); s.close(); })])]);
      const s = F.sheet({ title: (r.l ? r.l + ' · ' : '') + (r.n || 'Room'), node, buttons: [{ label: 'Remove the label', no: true, run: () => { sc.rm.splice(sc.rm.indexOf(r), 1); } }, { label: 'Done', go: true }], closed: () => { if (JSON.stringify(r) === was && sc.rm.includes(r) && !fresh) undos.pop(); touch(); } });
      if (fresh) F.later(() => { name.focus(); name.select(); }, 50);
    }
    function markSheet(k, fresh) {
      if (!fresh) remember(); const was = k.t;
      const text = area(k.t, { maxlength: 600, rows: 5 }); text.addEventListener('input', () => { k.t = text.value; });
      F.sheet({ title: k.k === 'trap' ? 'Trap' : 'Note', node: K.el('div', {}, [field(k.k === 'trap' ? 'What it does' : 'What it says', text)]), buttons: [{ label: 'Remove', icon: 'trash', no: true, run: () => { sc.mk.splice(sc.mk.indexOf(k), 1); } }, { label: 'Done', go: true }],
        closed: () => { if (!fresh && k.t === was && sc.mk.includes(k)) undos.pop(); touch(); } });
      if (fresh) F.later(() => text.focus(), 50);
    }
    // stairs: where they lead
    function linkSheet(l, x, y) {
      const others = adv.sc.filter(s => s !== sc), node = K.el('div', {});
      if (!others.length) { node.append(K.el('p', { class: 'ck-p' }, 'Add another map to lead these stairs there.')); F.sheet({ title: 'Stairs', node, buttons: [{ label: 'New map', run: () => { F.later(() => newMapSheet(), 0); } }, { label: 'Done', go: true }] }); return; }
      const to = l && adv.sc.find(s => s.id === l.to);
      if (to) node.append(K.el('p', { class: 'ck-p' }, 'These stairs lead to ' + to.n + '.'));
      const list = K.el('div', { class: 'ck-list' });
      others.forEach(o => list.append(K.el('button', { type: 'button', class: 'ck-row' + (to === o ? ' on' : ''), onclick: () => { remember(); linkTo(x, y, o); s.close(); touch(); F.flash('The stairs lead to ' + o.n, 1100); } }, [mini(o, 48), K.el('span', {}, o.n), to === o ? K.el('small', {}, 'now') : null])));
      node.append(K.el('h4', { class: 'mt-h' }, 'Lead to'), list);
      const s = F.sheet({ title: 'Stairs', node, buttons: to ? [{ label: 'Look there', run: () => { F.later(() => useScene(to.id, true), 0); } }, { label: 'Go with the party', go: true, run: () => { F.later(() => goStairs(l), 0); } }] : [{ label: 'Done' }] });
    }
    function linkTo(x, y, o) {
      sc.mk = sc.mk.filter(k => !(k.k === 'link' && k.x === x && k.y === y));
      const back = sc.c[y * sc.w + x] === M.DOWN ? M.UP : M.DOWN;
      let i = o.c.indexOf(back); if (i < 0) i = o.c.findIndex(M.walk);
      const tx = i % o.w, ty = Math.floor(i / o.w);
      sc.mk.push({ id: K.uid(), k: 'link', x, y, to: o.id, tx, ty });
      if (!o.mk.some(k => k.k === 'link' && k.x === tx && k.y === ty)) o.mk.push({ id: K.uid(), k: 'link', x: tx, y: ty, to: sc.id, tx: x, ty: y });
    }
    // creatures to pick from
    function beastSheet(cx, cy) {
      const list = K.el('div', { class: 'ck-list mt-beasts' });
      M.BEASTS.forEach(b => {
        const f = M.faceOf(b[0], b[2]), t = { f, c: b[3], n: b[0], k: 'mon' };
        list.append(K.el('button', { type: 'button', class: 'ck-row', onclick: () => { s.close(); addToken('mon', cx, cy, { n: b[0], hp: b[1], b: b[2], c: b[3], s: b[4] || 1, f }); } }, [faceNode(t, 36), K.el('span', {}, b[0]), K.el('small', {}, b[1] + ' HP' + (b[4] > 1 ? ' · large' : ''))]));
      });
      const s = F.sheet({ title: 'Creatures', node: list, full: true });
    }

    // ---- dice
    function diceSheet() {
      let count = 1, mod = 0, mode = 'n', secret = false;
      const node = K.el('div', { class: 'mt-dice' }), out = K.el('div', { class: 'mt-roll', 'aria-live': 'polite' }), log = K.el('div', { class: 'mt-log' });
      const dice = K.el('div', { class: 'mt-dies' });
      [4, 6, 8, 10, 12, 20, 100].forEach(n => dice.append(K.el('button', { type: 'button', class: 'mt-die', onclick: () => go((count > 1 ? count : 1) + 'd' + (n === 100 ? '%' : n) + (n === 20 && count === 1 && mode !== 'n' ? (mode === 'a' ? 'kh1' : 'kl1') : '') + (mod ? (mod > 0 ? '+' : '') + mod : '')), html: dieSvg(n) + '<span>d' + n + '</span>' })));
      const cnt = K.stepper({ value: 1, min: 1, max: 20, label: 'How many', onChange: v => { count = v; } }), md = K.stepper({ value: 0, min: -20, max: 30, label: 'Plus', show: v => (v > 0 ? '+' + v : String(v)), onChange: v => { mod = v; } });
      const adv2 = K.seg({ options: [['n', 'Normal'], ['a', 'Advantage'], ['d', 'Disadvantage']], value: 'n', label: 'd20', onChange: v => { mode = v; } });
      const expr = input('', { placeholder: '3d6+2', 'aria-label': 'Dice to roll', enterkeyhint: 'go' });
      expr.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(expr.value); } });
      const sec = K.toggle({ label: 'In secret (the table sees nothing)', value: false, onChange: on => { secret = on; } });
      function go(e) {
        if (mode !== 'n' && /^1?d20/.test(e) && !/k[hl]/.test(e)) e = e.replace(/^1?d20/, '2d20' + (mode === 'a' ? 'kh1' : 'kl1'));
        else if (mode !== 'n') e = e.replace(/^1d20kh1|^1d20kl1/, '2d20' + (mode === 'a' ? 'kh1' : 'kl1')).replace(/^d20(k[hl]1)/, '2d20$1');
        const r = quickRoll(e, secret); if (!r) return;
        out.innerHTML = ''; out.append(K.el('small', {}, r.e + (secret ? ' · secret' : '')), K.el('b', { class: r.crit ? 'mt-crit-' + r.crit : '' }, String(r.total)), K.el('span', {}, r.dice.map(d => d.off ? '(' + d.v + ')' : String(d.v)).join(' · ') + (r.crit === 'hi' ? ' · natural 20' : r.crit === 'lo' ? ' · natural 1' : '')));
        if (!K.still() && !P.calm) { out.classList.remove('mt-pop'); void out.offsetWidth; out.classList.add('mt-pop'); }
        showLog();
      }
      function showLog() { log.innerHTML = ''; D.state.log.slice(-6).reverse().forEach(d => log.append(K.el('div', {}, [K.el('span', {}, d.e + (d.s ? ' · secret' : '')), K.el('b', {}, String(d.t))]))); }
      showLog();
      node.append(out, dice, K.el('div', { class: 'mt-two' }, [field('How many', cnt), field('Plus', md)]), adv2, K.el('div', { class: 'mt-expr' }, [expr, btn('Roll', 'dice', () => go(expr.value), 'go')]), sec, log);
      F.sheet({ title: 'Dice', node, cls: 'mt-dicesheet' });
    }
    function dieSvg(n) {
      const pts = { 4: '12,3 22,20 2,20', 6: '4,4 20,4 20,20 4,20', 8: '12,2 22,12 12,22 2,12', 10: '12,2 22,10 17,22 7,22 2,10', 12: '12,2 21,8 19,19 5,19 3,8', 20: '12,2 21,7 21,17 12,22 3,17 3,7', 100: '12,2 21,7 21,17 12,22 3,17 3,7' }[n];
      return '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="' + pts + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>' + (n === 100 ? '<circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.5"/>' : '') + '</svg>';
    }

    // ---- turn order
    function turnSheet() {
      remember(); const was = JSON.stringify([sc.turn, sc.tk.map(t => t.ini)]);
      const list = K.el('div', { class: 'ck-list mt-ini' }), inTurn = new Set(sc.turn ? sc.turn.ids : sc.tk.filter(t => t.k !== 'obj' && (!t.hid || t.k === 'mon')).map(t => t.id));
      function draw() {
        list.innerHTML = '';
        sc.tk.filter(t => t.k !== 'obj' || inTurn.has(t.id)).slice().sort((a, b) => b.ini - a.ini).forEach(t => {
          const on = inTurn.has(t.id);
          list.append(K.el('div', { class: 'ck-row mt-inirow' + (on ? '' : ' off') }, [
            K.el('button', { type: 'button', class: 'mt-sq', 'aria-pressed': on, 'aria-label': (on ? 'Take out ' : 'Put in ') + t.n, onclick: () => { if (on) inTurn.delete(t.id); else inTurn.add(t.id); draw(); }, html: K.icon(on ? 'check' : 'plus') }),
            faceNode(t, 30), K.el('span', { class: 'mt-grow' }, t.n),
            K.stepper({ value: t.ini, min: -10, max: 40, label: 'Initiative of ' + t.n, onChange: v => { t.ini = v; } })]));
        });
      }
      draw();
      const node = K.el('div', {}, [K.el('div', { class: 'ck-btns' }, [btn('Roll for creatures', 'dice', () => { sc.tk.forEach(t => { if ((t.k === 'mon' || t.k === 'npc') && inTurn.has(t.id)) t.ini = 1 + (Math.random() * 20 | 0); }); draw(); F.play('roll'); }), btn('Roll for all', 'dice', () => { sc.tk.forEach(t => { if (inTurn.has(t.id)) t.ini = 1 + (Math.random() * 20 | 0); }); draw(); F.play('roll'); })]), list]);
      F.sheet({ title: 'Turn order', node, full: true, buttons: [sc.turn ? { label: 'End', no: true, run: () => { sc.turn = null; } } : null, { label: sc.turn ? 'Sort again' : 'Start', go: true, run: () => {
        const ids = sc.tk.filter(t => inTurn.has(t.id)).sort((a, b) => b.ini - a.ini || (a.k === 'pc' ? -1 : 1)).map(t => t.id);
        if (!ids.length) { F.flash('Put someone in first', 1000); return false; }
        const cur = sc.turn && sc.turn.ids[sc.turn.at];
        sc.turn = { ids, at: Math.max(0, ids.indexOf(cur)), round: sc.turn ? sc.turn.round : 1 };
        F.play('go');
      } }].filter(Boolean), closed: () => { if (JSON.stringify([sc.turn, sc.tk.map(t => t.ini)]) === was) undos.pop(); rebuild(); touch(); sub(); } });
    }

    // ---- the maps of the adventure
    function scenesSheet() {
      const list = K.el('div', { class: 'ck-list mt-scenes' });
      adv.sc.forEach((o, i) => list.append(K.el('div', { class: 'ck-row' + (o === sc ? ' on' : '') }, [
        K.el('button', { type: 'button', class: 'mt-rowgo', onclick: () => { s.close(); if (o !== sc) { useScene(o.id, true); F.play('slide'); } } }, [mini(o, 56), K.el('span', {}, [K.el('b', {}, o.n), K.el('small', {}, o.w + ' × ' + o.h + ' · ' + (M.STYLES.find(x => x[0] === o.st) || [, ''])[1] + (o === sc ? ' · open' : ''))])]),
        K.el('button', { type: 'button', class: 'mt-sq', 'aria-label': 'Change ' + o.n, onclick: () => { s.close(); sceneEdit(o); }, html: K.icon('edit') })])));
      const s = F.sheet({ title: adv.n, node: list, full: adv.sc.length > 4, buttons: [{ label: 'New map', icon: 'plus', go: true, run: () => { F.later(() => newMapSheet(), 0); } }] });
    }
    function sceneEdit(o) {
      const name = input(o.n, { maxlength: 60 }); let st = o.st;
      const style = K.seg({ options: M.STYLES, value: o.st, label: 'Look', onChange: v => { st = v; } });
      const i = adv.sc.indexOf(o);
      F.sheet({ title: 'Map', node: K.el('div', {}, [field('Name', name), group('Look', [style]), K.el('div', { class: 'ck-btns' }, [i > 0 ? btn('Earlier', 'up', () => { adv.sc.splice(i, 1); adv.sc.splice(i - 1, 0, o); touch(); F.unsheet(); scenesSheet(); }) : null, btn('Copy', 'copy', () => { const c = M.cleanScene(M.packScene(o)); c.id = K.uid(); c.n = o.n + ' (copy)'; c.mk.forEach(k => { if (k.k === 'link') k.to = ''; }); c.turn = null; adv.sc.splice(i + 1, 0, c); touch(); F.unsheet(); scenesSheet(); })].filter(Boolean))]),
        buttons: [{ label: 'Remove', icon: 'trash', no: true, run: () => { if (adv.sc.length < 2) { F.flash('An adventure needs one map', 1100); return false; } F.later(() => F.confirm({ title: 'Remove ' + o.n + '?', text: 'Its tokens and notes go with it.', ok: 'Remove', no: true }).then(y => { if (!y) return; adv.sc.splice(adv.sc.indexOf(o), 1); adv.sc.forEach(s2 => s2.mk.forEach(k => { if (k.k === 'link' && k.to === o.id) k.to = ''; })); undos.length = redos.length = 0; useScene(adv.sc[Math.max(0, i - 1)].id, true); touch(); }), 0); } },
          { label: 'Done', go: true, run: () => { if (st !== o.st) { remember(); } o.n = name.value.trim() || 'Map'; o.st = st; o.u = now(); if (o === sc) { m.cv++; B.key = ''; } touch(); updateTop(); } }] });
    }
    function addScene(s2, go) {
      if (adv.sc.length >= 40) { F.flash('Forty maps is the most', 1200); return; }
      M.placeParty(s2); adv.sc.push(s2); touch(); if (go !== false) { useScene(s2.id, true); F.play('go'); F.flash(s2.n, 1200); }
    }
    // ---- a new map: ready-made, generated, drawn, or a picture
    function newMapSheet(what) {
      what = what || 'ready';
      const node = K.el('div', { class: 'mt-new' }), body = K.el('div', {});
      const seg = K.seg({ options: [['ready', 'Ready-made'], ['gen', 'Generate'], ['draw', 'Draw'], ['pic', 'Picture']], value: what, label: 'Kind of map', onChange: v => { what = v; fill(); } });
      node.append(seg, body);
      let gen = { kind: 'dungeon', size: 'M', st: 'ink', seed: String(1000 + (Math.random() * 9000 | 0)) }, blank = { w: 30, h: 22, st: 'ink', ground: 'rock' };
      function fill() {
        body.innerHTML = '';
        if (what === 'ready') {
          const list = K.el('div', { class: 'ck-list mt-ready' });
          body.append(list);
          loadMaps().then(() => MAPS.MAPS.forEach(d => { const o = M.fromMap(d, { party: false }); list.append(K.el('button', { type: 'button', class: 'ck-row', onclick: () => { s.close(); const n = M.fromMap(d); placeParty(n); addScene(n); } }, [mini(o, 64), K.el('span', {}, [K.el('b', {}, d.name), K.el('small', {}, o.rm.length + ' rooms · ' + (d.blurb || (M.STYLES.find(x => x[0] === o.st) || [, ''])[1]))])])); }));
        } else if (what === 'gen') {
          const prev = K.el('div', { class: 'mt-genprev' }), seed = input(gen.seed, { maxlength: 20, 'aria-label': 'Seed' });
          const show = () => { const g = M.generate(gen); prev.innerHTML = ''; prev.append(mini(g, 280)); prev.append(K.el('small', {}, g.rm.length + ' places · ' + g.tk.filter(t => t.k !== 'pc').length + ' others · ' + g.w + ' × ' + g.h)); };
          seed.addEventListener('input', () => { gen.seed = seed.value.trim() || '1'; show(); });
          body.append(group('Kind', [K.seg({ options: M.GEN, value: gen.kind, label: 'Kind', cls: 'mt-wrap', onChange: v => { gen.kind = v; gen.st = v === 'cave' ? 'stone' : v === 'ship' ? 'blue' : 'ink'; fill(); } })]),
            group('Size', [K.seg({ options: [['S', 'Small'], ['M', 'Middle'], ['L', 'Large']], value: gen.size, label: 'Size', onChange: v => { gen.size = v; show(); } })]),
            group('Look', [K.seg({ options: M.STYLES, value: gen.st, label: 'Look', onChange: v => { gen.st = v; show(); } })]),
            K.el('div', { class: 'mt-expr' }, [field('Seed', seed), btn('Another', 'shuffle', () => { gen.seed = String(1000 + (Math.random() * 9000 | 0)); seed.value = gen.seed; show(); })]), prev);
          show();
        } else if (what === 'draw') {
          body.append(K.el('div', { class: 'mt-two' }, [field('Wide', K.stepper({ value: blank.w, min: 8, max: M.MAXW, label: 'Wide', onChange: v => { blank.w = v; } })), field('High', K.stepper({ value: blank.h, min: 8, max: M.MAXH, label: 'High', onChange: v => { blank.h = v; } }))]),
            group('Look', [K.seg({ options: M.STYLES, value: blank.st, label: 'Look', onChange: v => { blank.st = v; } })]),
            group('It starts as', [K.seg({ options: [['rock', 'Solid rock'], ['floor', 'Open floor'], ['grass', 'Open field']], value: blank.ground, label: 'Ground', onChange: v => { blank.ground = v; } })]));
        } else {
          body.append(K.el('p', { class: 'ck-p' }, 'A picture of a map from your device. Then you set its squares.'), btn('Choose a picture', 'image', () => { s.close(); pictureMap(); }, 'go'));
        }
        s && s.go && (s.go.hidden = what === 'ready' || what === 'pic');
      }
      const s = F.sheet({ title: 'New map', node, full: true, buttons: [{ label: 'Add', go: true, run: () => {
        if (what === 'gen') { const g = M.generate(gen); addScene(g); return; }
        if (what === 'draw') { const fillc = blank.ground === 'floor' ? M.FLOOR : blank.ground === 'grass' ? M.GRASS : M.ROCK; const n = M.newScene({ n: 'New map', w: blank.w, h: blank.h, st: blank.st, fill: fillc, day: blank.ground === 'grass' }); if (fillc !== M.ROCK) for (let x = 0; x < n.w; x++) for (let y = 0; y < n.h; y++) if (!x || !y || x === n.w - 1 || y === n.h - 1) n.c[y * n.w + x] = fillc === M.GRASS ? M.TREE : M.WALL; addScene(n); setTool('draw'); return; }
      } }] });
      fill();
    }
    // the heroes of this map come along when a ready-made map has none
    const placeParty = n => M.placeParty(n);

    // ---- a picture as the map: its grid is set by two crossings
    function pictureMap() {
      K.pick({ accept: 'image/*' }).then(files => {
        const f = files[0]; if (!f) return;
        const url = URL.createObjectURL(f);
        imgOf(url).then(img => {
          URL.revokeObjectURL(url);
          if (!img) { F.flash('That picture cannot be read', 1200); return; }
          const k = Math.min(1, 2400 / Math.max(img.width, img.height), Math.sqrt(4e6 / (img.width * img.height))), c = document.createElement('canvas');
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          calibrate(c);
        });
      });
    }
    function calibrate(pic) {
      const pw = pic.width, ph = pic.height, wrap = K.el('div', { class: 'mt-cal ck-hold' }), cv = K.el('canvas'), C = F.canvas(cv);
      let n = 5, a = [pw * 0.3, ph * 0.3], b = [pw * 0.3 + Math.min(pw, ph) * 0.25, ph * 0.3 + Math.min(pw, ph) * 0.25], fitK = 1, ox0 = 0, oy0 = 0;
      const hA = K.el('button', { type: 'button', class: 'mt-handle', 'aria-label': 'First crossing' }, 'A'), hB = K.el('button', { type: 'button', class: 'mt-handle', 'aria-label': 'Second crossing' }, 'B'), say = K.el('p', { class: 'mt-calsay' });
      wrap.append(cv, hA, hB);
      // a column cut by the edge counts when at least half of it is there
      const grid = () => { const cs = Math.max(4, Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) / n), m0 = v => { const o = ((v % cs) + cs) % cs; return o > cs / 2 ? o - cs : o; }, ox = m0(a[0]), oy = m0(a[1]); return { cs, ox, oy, w: Math.max(6, Math.min(M.MAXW, Math.round((pw - ox) / cs))), h: Math.max(6, Math.min(M.MAXH, Math.round((ph - oy) / cs))) }; };
      function draw() {
        const W = wrap.clientWidth, H = wrap.clientHeight; if (!W) return;
        C.size(W, H); fitK = Math.min(W / pw, H / ph); ox0 = (W - pw * fitK) / 2; oy0 = (H - ph * fitK) / 2;
        const g = C.g, q = grid(); g.clearRect(0, 0, W, H); g.drawImage(pic, ox0, oy0, pw * fitK, ph * fitK);
        g.strokeStyle = 'rgba(255,60,60,.85)'; g.lineWidth = 1; g.beginPath();
        for (let i = 0; i <= q.w; i++) { const x = ox0 + (q.ox + i * q.cs) * fitK; g.moveTo(x, oy0 + q.oy * fitK); g.lineTo(x, oy0 + (q.oy + q.h * q.cs) * fitK); }
        for (let j = 0; j <= q.h; j++) { const y = oy0 + (q.oy + j * q.cs) * fitK; g.moveTo(ox0 + q.ox * fitK, y); g.lineTo(ox0 + (q.ox + q.w * q.cs) * fitK, y); }
        g.stroke();
        [[a, hA], [b, hB]].forEach(([p, h]) => { h.style.left = ox0 + p[0] * fitK + 'px'; h.style.top = oy0 + p[1] * fitK + 'px'; });
        say.textContent = q.w + ' × ' + q.h + ' squares';
      }
      [[hA, a], [hB, b]].forEach(([h, p]) => K.drag(h, { down: pp => { h.classList.add('on'); }, move: pp => { const r = wrap.getBoundingClientRect(), hr = h.getBoundingClientRect(); const cx = hr.left - r.left + pp.x, cy = hr.top - r.top + pp.y - (pp.type === 'touch' ? 40 : 0); p[0] = K.clamp((cx - ox0) / fitK, 0, pw); p[1] = K.clamp((cy - oy0) / fitK, 0, ph); draw(); }, up: () => h.classList.remove('on') }));
      const steps = K.stepper({ value: n, min: 1, max: 30, label: 'Squares from A to B', onChange: v => { n = v; draw(); } });
      const node = K.el('div', { class: 'mt-calbox' }, [K.el('p', { class: 'ck-p' }, 'Put A and B on two crossings of the grid.'), wrap, K.el('div', { class: 'mt-expr' }, [field('Squares from A to B', steps), say])]);
      F.sheet({ title: 'Squares of the picture', node, full: true, buttons: [{ label: 'Cancel' }, { label: 'Make the map', go: true, run: () => {
        const q = grid(), key = K.uid(), d = pic.toDataURL('image/jpeg', 0.85);
        const s2 = M.newScene({ n: 'Picture map', w: q.w, h: q.h, st: 'stone', fill: M.FLOOR, pic: { key, pw, ph, cs: q.cs, ox: q.ox, oy: q.oy }, auto: 0 });
        s2.auto = 0;
        picSet(key, d).then(() => { addScene(s2); setTool('draw'); pick.draw = 'wall'; sub(); F.flash('Paint the walls that block sight', 1800); });
      } }] });
      F.later(draw, 30); F.later(draw, 300);
    }

    // ---- adventures
    function advSheet() {
      saveNow();
      const list = K.el('div', { class: 'ck-list' });
      D.state.advs.slice().sort((x, y) => y.u - x.u).forEach(a => list.append(K.el('div', { class: 'ck-row' + (a.id === adv.id ? ' on' : '') }, [
        K.el('button', { type: 'button', class: 'mt-rowgo', onclick: () => { s.close(); if (a.id !== adv.id) { undos.length = redos.length = 0; useAdv(M.cleanAdv(a)); } } }, [K.el('span', {}, [K.el('b', {}, a.n), K.el('small', {}, a.sc.length + (a.sc.length === 1 ? ' map' : ' maps') + (a.id === adv.id ? ' · open' : ''))])]),
        K.el('button', { type: 'button', class: 'mt-sq', 'aria-label': 'Change ' + a.n, onclick: () => { s.close(); advEdit(a); }, html: K.icon('edit') })])));
      const s = F.sheet({ title: 'Adventures', node: list, buttons: [{ label: 'New, empty', icon: 'plus', run: () => { const n = M.newScene({ n: 'First map', w: 30, h: 22 }); const a = { id: K.uid(), u: now(), o: now(), n: 'New adventure', sc: [n], at: n.id }; undos.length = 0; useAdv(a); saveNow(); F.later(() => newMapSheet(), 0); } }, { label: 'The sample', icon: 'book', go: true, run: () => { undos.length = 0; useAdv(sample()); saveNow(); } }] });
    }
    function advEdit(a) {
      const name = input(a.n, { maxlength: 60 });
      F.sheet({ title: 'Adventure', node: field('Name', name), buttons: [{ label: 'Remove', icon: 'trash', no: true, run: () => { F.later(() => F.confirm({ title: 'Remove ' + a.n + '?', text: 'All its maps go with it.', ok: 'Remove', no: true }).then(y => { if (!y) return; D.state.advs = D.state.advs.filter(x => x.id !== a.id); D.state.gone[a.id] = now(); D.save(); if (a.id === adv.id) { const next = firstOpen(); undos.length = redos.length = 0; useAdv(next || sample()); saveNow(); } }), 0); } },
        { label: 'Done', go: true, run: () => { const v = name.value.trim() || 'Adventure'; if (a.id === adv.id) { adv.n = v; touch(); } else { a.n = v; a.u = now(); D.save(); } } }] });
    }

    // ---- the table: this browser's window, other devices
    function tableSheet() {
      const node = K.el('div', { class: 'mt-tablesheet' });
      const s = F.sheet({ title: 'The table', node, closed: () => { netSheet = null; } });
      netSheet = s;
      s.draw = () => {
        node.innerHTML = '';
        const here = now() - seenTable < 8000 && seenTable;
        node.append(group('In this browser', [K.el('p', { class: 'ck-p' }, here ? 'A table window is open and follows.' : 'A window to put on a second screen, a TV, or a tablet in this browser.'), btn('Open the table window', 'expand', () => { openTableWindow(); F.later(() => s.draw && s.open && s.draw(), 1200); }, 'go')]));
        const other = [];
        const h = PN && PN.hosting();
        if (net && P.party) {
          const link = P.party, qr = QR ? (() => { try { return QR.encode(link, 'L'); } catch (e) { return null; } })() : null;
          const players = net.roster ? net.roster().filter(p => !p.host && p.on).length : 0;
          other.push(K.el('p', { class: 'ck-p mt-net' }, netStatus === 'online' ? (players ? 'Online · ' + players + (players === 1 ? ' table follows' : ' tables follow') : 'Online · open the link on the other device') : netStatus === 'offline' ? 'Offline · it reconnects by itself' : 'Connecting…'));
          if (qr) other.push(K.el('div', { class: 'mt-qr', html: QR.toSVG(qr, 3, '#111', '#fff', 220).replace('<svg ', '<svg role="img" aria-label="QR code of the table link" ') }));
          other.push(K.el('div', { class: 'ck-btns' }, [btn('Copy the link', 'copy', () => K.copy(link, 'Link copied')), navigator.share ? btn('Share', 'share', () => K.share({ url: link, title: 'Map Table' })) : null, btn('New link', 'refresh', () => { startNet(true).then(() => s.draw && s.open && s.draw()); })].filter(Boolean)));
        } else if (h && h.can) {
          other.push(K.el('p', { class: 'ck-p' }, 'A link for a phone, a tablet, or a laptop elsewhere.'), btn('Make a link', 'link', () => { Promise.all([startNet(false), loadQR()]).then(() => s.draw && s.open && s.draw()); }));
        } else other.push(K.el('p', { class: 'ck-p' }, PN ? 'For a table on another device, turn on Sync in the app’s settings; the window above works without it.' : 'Loading…'));
        node.append(group('On another device', other));
        node.append(group('', [K.toggle({ label: 'Hold: changes wait until you let go', value: hold, onChange: on => setHold(on) }), K.toggle({ label: 'Dark: the table sees nothing', value: black, onChange: on => setBlack(on) })]));
      };
      s.draw();
      if (!PN) loadNet().then(() => s.open && s.draw());
      if (P.party && !QR) loadQR().then(() => s.open && s.draw());
    }

    // ---- settings, all at once
    function settings() {
      const set = (k, v) => { P.set(k, v); sentKey = ''; publish(true); B.key = ''; B.need(); };
      const node = K.el('div', { class: 'mt-settings' }, [
        K.toggle({ label: 'Sound', value: F.soundOn, onChange: on => F.setSound(on) }),
        group('Distances', [K.seg({ options: [['ft', 'Feet'], ['m', 'Meters'], ['sq', 'Squares']], value: P.units, label: 'Units', onChange: v => set('units', v) }), K.seg({ options: [['555', 'Diagonal 5'], ['5105', 'Diagonal 5–10']], value: P.diag, label: 'Diagonals', onChange: v => set('diag', v) })]),
        group('Grid', [K.seg({ options: [['sq', 'Squares'], ['hex', 'Hexes']], value: P.grid, label: 'Grid', onChange: v => { set('grid', v); rebuild(); } })]),
        group('The table shows', [K.toggle({ label: 'Names', value: !!P.tNames, onChange: on => set('tNames', on ? 1 : 0) }), K.toggle({ label: 'The grid', value: !!P.tGrid, onChange: on => set('tGrid', on ? 1 : 0) }), K.seg({ options: [['off', 'No HP'], ['pc', 'Heroes’ HP'], ['all', 'Everyone’s HP']], value: P.tHp, label: 'Hit points', onChange: v => set('tHp', v) }), K.toggle({ label: 'Flicker of torchlight', value: !!P.flick, onChange: on => set('flick', on ? 1 : 0) })]),
        group('Here', [K.toggle({ label: 'Calm: fewer movements', value: !!P.calm, onChange: on => set('calm', on ? 1 : 0) }), K.toggle({ label: 'Larger labels', value: !!P.big, onChange: on => { set('big', on ? 1 : 0); B.big = on; root.classList.toggle('mt-big', on); } }), K.toggle({ label: 'Left hand', value: !!P.left, onChange: on => { set('left', on ? 1 : 0); root.classList.toggle('mt-left', on); } })]),
        K.el('div', { class: 'ck-btns' }, [btn('How it works', 'help', () => F.help()), btn('Start over', 'restart', () => startOver(), 'no')])
      ]);
      F.sheet({ title: 'Settings', node, full: true });
    }
    function startOver() {
      F.confirm({ title: 'Start over?', text: 'Every adventure on all your devices goes, and the sample comes back.', ok: 'Start over', no: true }).then(y => {
        if (!y) return;
        D.state.advs.forEach(a => { D.state.gone[a.id] = now(); }); D.state.advs = []; D.state.log = []; D.save();
        undos.length = redos.length = 0; F.unsheet(); useAdv(sample()); saveNow(); setTool('move');
      });
    }

    // ---- a file: the adventure, its pictures included
    function exportFile() {
      saveNow();
      const keys2 = new Set(); adv.sc.forEach(s2 => { if (s2.pic) keys2.add(s2.pic.key); s2.tk.forEach(t => { if (t.p) keys2.add(t.p); }); });
      Promise.all([...keys2].map(k => picGet(k).then(v => [k, v]))).then(list => {
        const pics = {}; list.forEach(([k, v]) => { if (v) pics[k] = v; });
        const blob = new Blob([JSON.stringify({ app: 'maptable', v: 1, adv: M.packAdv(adv), pics })], { type: 'application/json' });
        K.give(blob, adv.n.replace(/[^\w -]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() + '.maptable.json');
      });
    }
    function importFile() {
      K.pick({ accept: '.json,application/json' }).then(files => {
        const f = files[0]; if (!f) return;
        f.text().then(txt => {
          let o = null; try { o = JSON.parse(txt); } catch (e) {}
          const a = o && o.app === 'maptable' && M.cleanAdv(o.adv);
          if (!a) { F.flash('That is not a Map Table file', 1400); return; }
          Object.keys(o.pics || {}).forEach(k => { if (typeof o.pics[k] === 'string' && /^data:image\//.test(o.pics[k])) picSet(k, o.pics[k]); });
          F.sheet({ title: a.n, html: '<p class="ck-p">' + a.sc.length + (a.sc.length === 1 ? ' map' : ' maps') + '.</p>', buttons: [{ label: 'Add its maps here', run: () => { remember(); const added = M.mergeScenes(adv, a.sc); touch(); if (added[0]) useScene(added[0].id, true); F.flash(added.length + ' added', 1200); } }, { label: 'Open it', go: true, run: () => { const exists = D.state.advs.some(x => x.id === a.id); if (exists) a.id = K.uid(); a.u = now(); undos.length = redos.length = 0; useAdv(a); saveNow(); } }] });
        });
      });
    }

    // ---- the start
    F.peek = () => ({ adv, sc, B, tool, pick, hold, black, undos: undos.length, state: D.state, P, view: viewNow, chan: P.chan, net: () => net && { status: netStatus, party: P.party } });
    F.test = { setTool, tapAt: (x, y) => { const [wx, wy] = [x + 0.5, y + 0.5]; tapAt(wx, wy, x, y, {}); }, toScreen: (x, y) => B.toScreen(x, y), startNet, addToken, quickRoll };
    setTool(tool);
    loadMaps().then(() => {
      if (!F.open) return;
      const a = firstOpen();
      useAdv(a || sample());
      if (!a) saveNow();
      sub();
      if (P.party) startNet(false);
      F.coach('Drag a hero; the table sees what they see', 'start');
    }, () => {
      const a = firstOpen();
      if (a) useAdv(a); else F.flash('The maps could not be loaded', 2400);
    });
  }

  // =========================================================================
  // The table: what the players see, on a second screen
  // =========================================================================
  function openTable(chan, link) {
    const F = K.panel({ id: ID, title: '🧙 Map Table', size: [980, 720], cls: 'mt mt-tableview', game: true, sound: true,
      keys: k => { if (k === 'f') { full(); return true; } if (k === '0' || k === ' ') { follow = true; fitSeen(); return true; } return false; },
      layout: () => { B.size(stage.clientWidth, stage.clientHeight); fitSeen(true); B.need(); },
      close: () => { if (bc) try { bc.close(); } catch (e) {} if (net) try { net.close(); } catch (e) {} F.awake(false); } });
    if (!F) return;
    F.panel.classList.add('mt-panel', 'mt-tablepanel');
    F.root.insertAdjacentHTML('beforeend', `<div class="ck-stage ck-hold mt-stage mt-tstage">
        <div class="mt-tturns" hidden></div>
        <div class="mt-wait"><b>Map Table</b><span>Waiting for the keeper…</span></div>
        <div class="mt-dark" hidden></div>
        <div class="mt-tdice" hidden></div>
        <div class="mt-tbar" hidden>
          <button type="button" class="mt-sq" data-act="full" aria-label="Full screen">${K.icon('expand')}<span>Full screen</span></button>
          <button type="button" class="mt-sq" data-act="fit" aria-label="Fit">${K.icon('shrink')}<span>Fit</span></button>
          <button type="button" class="mt-sq" data-act="sound" aria-label="Sound">${K.icon('sound')}<span>Sound</span></button>
        </div>
        <div class="mt-tstat" hidden></div>
      </div>`);
    const stage = F.q('.mt-stage'), B = board(F, stage, 'table');
    let bc = null, net = null, view = null, follow = true, picCv = null, picKey = '', tiles = new Map(), status = '', lastAt = 0;
    const seen = new Set();
    F.awake(true);
    // ---- what arrives
    function take(v) {
      if (!v || v.v !== 1) return;
      lastAt = now();
      F.q('.mt-wait').hidden = true;
      F.q('.mt-dark').hidden = !v.bo;
      if (v.bo) { view = v; return; }
      const n = v.w * v.h, first = !view || view.s !== v.s || view.bo;
      const m = { w: v.w, h: v.h, st: v.st, c: M.unrle(v.c, n, M.ROCK), f: M.bytesIn(v.f, n), l: v.l ? M.bytesIn(v.l, n) : null, tk: v.tk || [], tp: v.tp || [], deco: v.mk || [], day: v.day, cv: v.c + (v.pic ? 'p' : ''), fv: v.f + '|' + (v.l || ''), picKey: v.pic ? v.pic.key : '' };
      if (v.pic) { if (picKey !== v.pic.key) { picKey = v.pic.key; picCv = null; } placeTiles(v); m.picImg = picCv; m.picN = tiles.size; m.picRect = picCv ? [0, 0, picCv.width, picCv.height] : null; }
      const was = B.m;
      if (was && !first && was.w === m.w && was.h === m.h && was.st === m.st && !v.pic) {
        let x0 = m.w, y0 = m.h, x1 = -1, y1 = -1;
        const grow = (x, y) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; };
        for (let i = 0; i < n; i++) if (was.c[i] !== m.c[i]) grow(i % m.w, (i / m.w) | 0);
        const dk = d => d.join(','), a = new Set((was.deco || []).map(dk)), b2 = new Set(m.deco.map(dk));
        m.deco.forEach(d => { if (!a.has(dk(d))) grow(d[0], d[1]); }); (was.deco || []).forEach(d => { if (!b2.has(dk(d))) grow(d[0], d[1]); });
        if (x1 < 0) m.cv = was.cv; else m.dirty = [x0 - 1, y0 - 1, x1 + 1, y1 + 1];
      }
      // pictures of tokens come as tiles too: their keys only are known here
      const prevTk = view && view.tk ? new Map(view.tk.map(t => [t.id, t])) : new Map();
      view = v;
      B.grid = v.g || 'sq'; B.gridOn = !(v.opt && v.opt.gr === 0); B.flickOn = !(v.opt && v.opt.fl === 0) && !K.still();
      if (B.m && !first && !K.still()) glideTokens(prevTk, m.tk);
      B.m = m;
      turns(v.turn);
      flickLoop();
      if (first) { follow = true; B.fit(box(m), true); } else if (follow) fitSeen();
      B.need();
    }
    // tokens glide to where they went
    function glideTokens(prev, list) {
      const moves = list.map(t => { const p = prev.get(t.id); return p && (p.x !== t.x || p.y !== t.y) ? [t, p.x, p.y, t.x, t.y] : null; }).filter(Boolean);
      if (!moves.length) return;
      moves.forEach(q => { q[0].x = q[1]; q[0].y = q[2]; });
      F.tween(240, k => { moves.forEach(q => { q[0].x = q[1] + (q[3] - q[1]) * k; q[0].y = q[2] + (q[4] - q[2]) * k; }); B.need(); });
    }
    function placeTiles(v) {
      const list = v.pic.tiles.map(id => tiles.get(v.pic.key + ':' + id)).filter(Boolean);
      if (!list.length) return;
      const px = list[0].width, size = px / M.TILE;
      if (!picCv || picCv.width !== v.w * size) { picCv = document.createElement('canvas'); picCv.width = Math.round(v.w * size); picCv.height = Math.round(v.h * size); picCv.dataset.n = ''; }
      const g = picCv.getContext('2d');
      v.pic.tiles.forEach(id => { const t = tiles.get(v.pic.key + ':' + id); if (!t || t.placed === picCv) return; const [tx, ty] = id.split(',').map(Number); g.drawImage(t, tx * px, ty * px, px, px); t.placed = picCv; });
    }
    function tile(d) {
      const k = d.key + ':' + d.id; if (tiles.has(k) || typeof d.d !== 'string' || !/^data:image\/jpeg/.test(d.d)) return;
      tiles.set(k, null);
      imgOf(d.d).then(img => { if (!img) return; tiles.set(k, img); if (view && view.pic && view.pic.key === d.key) { tiles.delete(k); tiles.set(k, img); const v = view; view = null; take(v); } });
    }
    function event(d) {
      if (!d || !B.m) return;
      if (d.k === 'ping') { B.ping(+d.x, +d.y, d.c | 0); F.play('ring'); }
      else if (d.k === 'laser' && Array.isArray(d.pts)) d.pts.slice(0, 200).forEach(p => B.addLaser(+p[0], +p[1], d.id));
      else if (d.k === 'dice') dice(d);
    }
    let diceT = 0;
    function dice(d) {
      const box2 = F.q('.mt-tdice'); box2.hidden = false; box2.innerHTML = '';
      box2.append(K.el('small', {}, String(d.e || '').slice(0, 40)), K.el('b', { class: d.crit ? 'mt-crit-' + d.crit : '' }, String(d.total | 0)), K.el('span', {}, (Array.isArray(d.dice) ? d.dice : []).slice(0, 20).map(x => x.off ? '(' + (x.v | 0) + ')' : String(x.v | 0)).join(' · ') + (d.crit === 'hi' ? ' · natural 20' : d.crit === 'lo' ? ' · natural 1' : '')));
      box2.classList.remove('mt-pop'); void box2.offsetWidth; if (!K.still()) box2.classList.add('mt-pop');
      F.play('roll'); F.stop(diceT); diceT = F.later(() => { box2.hidden = true; }, 4200);
    }
    function turns(tu) {
      const box2 = F.q('.mt-tturns');
      if (!tu || !tu.list || !tu.list.length) { box2.hidden = true; return; }
      box2.hidden = false; box2.innerHTML = '';
      box2.append(K.el('span', { class: 'mt-round' }, 'Round ' + (tu.r | 0)));
      tu.list.forEach(t => { const tk = view.tk.find(x => x.id === t.id) || t; box2.append(K.el('div', { class: 'mt-turn' + (t.cur ? ' on' : '') }, [faceNode({ f: tk.f, c: t.c, i: t.i, n: t.n }, 34), t.n ? K.el('span', {}, t.n) : null, t.cur ? K.el('b', {}, 'Now') : null])); });
      const on = box2.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
    // the camera follows what was uncovered
    function box(m) {
      let x0 = m.w, y0 = m.h, x1 = -1, y1 = -1;
      for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.f[y * m.w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0) return [0, 0, m.w, m.h];
      const cx = (x0 + x1 + 1) / 2, cy = (y0 + y1 + 1) / 2, w = Math.max(10, x1 - x0 + 1), h = Math.max(8, y1 - y0 + 1);
      return [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2];
    }
    let lastBox = '';
    function fitSeen(now2) { if (!B.m || !follow) return; const b = box(B.m), k = b.map(v => Math.round(v)).join(); if (k === lastBox && !now2) return; lastBox = k; B.fit(b, now2 || K.still()); }
    // torchlight breathes a little (a few times a second, and only where it is dim)
    let flickT = 0;
    function flickLoop() {
      F.stop(flickT); flickT = 0;
      if (!B.flickOn || !B.m || !B.m.l || B.m.day) { if (B.flick) { B.flick = 0; B.need(); } return; }
      flickT = F.every(() => { if (document.hidden) return; B.flick = (B.flick % 997) + 1; B.need(); }, 260);
    }
    // ---- fingers: pinch and pan (the camera then stays), a tap shows the bar
    const fingers = new Map(); let pinch = null;
    K.drag(stage, { many: true,
      down(p, e) { if (e.target.closest('button')) return false; fingers.set(p.id, p); if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; } p.last = [p.x, p.y]; },
      move(p) { if (!fingers.has(p.id)) return; if (pinch && fingers.size >= 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; B.pan(x - pinch.x, y - pinch.y); if (pinch.d > 10) B.zoomAt(x, y, d / pinch.d); pinch = { d, x, y }; follow = false; B.need(); return; } if (p.moved && fingers.size === 1) { B.pan(p.x - p.last[0], p.y - p.last[1]); p.last = [p.x, p.y]; follow = false; B.need(); } },
      up(p) { fingers.delete(p.id); if (fingers.size < 2) pinch = null; if (!p.moved && !fingers.size) bar(); },
      cancel(p) { fingers.delete(p.id); pinch = null; } });
    F.on(stage, 'wheel', e => { e.preventDefault(); const r = stage.getBoundingClientRect(); B.zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0022)); follow = false; B.need(); }, { passive: false });
    let barT = 0;
    function bar() { const b = F.q('.mt-tbar'); b.hidden = !b.hidden; F.q('[data-act="sound"]').setAttribute('aria-pressed', F.soundOn); F.stop(barT); if (!b.hidden) barT = F.later(() => { b.hidden = true; }, 5000); }
    function full() { const d = F.panel.ownerDocument, el2 = d.documentElement; try { if (d.fullscreenElement) d.exitFullscreen(); else if (el2.requestFullscreen) el2.requestFullscreen().catch(() => {}); } catch (e) {} }
    F.acts({ full, fit: () => { follow = true; lastBox = ''; fitSeen(); }, sound: b => { F.setSound(!F.soundOn); b.setAttribute('aria-pressed', F.soundOn); } });
    function stat(text) { const s = F.q('.mt-tstat'); s.hidden = !text; s.textContent = text || ''; }
    // ---- this browser
    if (chan) {
      try {
        bc = new BroadcastChannel('cade-maptable-' + chan);
        bc.onmessage = e => { const d = e.data || {}; if (d.t === 'state') take(d.v); else if (d.t === 'tile') tile(d); else if (d.t === 'fx') event(d); };
        const hello = () => { try { bc.postMessage({ t: 'hello' }); } catch (e) {} };
        hello(); F.every(() => { if (now() - lastAt > 6000) hello(); }, 3000);
      } catch (e) { stat('This browser cannot follow another window'); }
    }
    // ---- another device: a guest of the keeper's party that only reads
    if (link) {
      stat('Connecting…');
      loadNet().then(() => {
        const party = PN.decodeLink(link, ID);
        if (!party) { stat('This link is not for Map Table'); return; }
        net = PN.connect({ party, role: 'guest', name: 'Table', mode: 'host', listen: 'all',
          onStatus: s => { status = s; stat(s === 'online' ? '' : s === 'offline' ? 'Offline · reconnecting…' : 'Connecting…'); },
          onState: v => take(v),
          onEvents: (evs, src) => (evs || []).forEach(ev => { if (!ev || ev.by !== PN.HOST || seen.has(ev.n)) return; seen.add(ev.n); if (ev.type === 'tile') tile(ev.d || {}); else if (ev.type === 'fx' && src === 'net') event(ev.d); }),
          onEnd: () => stat('The keeper ended this table'), onKicked: () => stat('The keeper ended this table'), onError: () => stat('This table cannot join') });
        net.start().catch(() => stat('Offline · reconnecting…'));
      }, () => stat('Could not load the connection'));
    }
    F.peek = () => ({ view, B, follow, status });
    F.coach('Tap for full screen', 'table');
  }

  function open() {
    const h = location.hash || '', chan = M.readTable(h), party = /[#&]party=maptable\./.test(h) ? h.slice(1) : '';
    if (chan || party) return openTable(chan, party ? location.href : '');
    return openKeeper();
  }
  Cade.registerWidget({
    name: 'Map Table',
    description: 'Run a tabletop adventure from a private map — move tokens and uncover only what was explored on a second screen',
    icon: '🧙',
    tags: 'dnd,rpg,tabletop,map,fog of war,dungeon,tokens,battle map,second screen,game master,dungeon master,initiative,dice,vtt,party',
    open
  });
})();
