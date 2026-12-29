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
    out.crit = out.dice.some(d => d.s === 20 && d.v === 20 && !d.off) ? 1 : out.dice.some(d => d.s === 20 && d.v === 1 && !d.off) ? -1 : 0;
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

  const Model = { ROCK, WALL, FLOOR, RUBBLE, WATER, WOOD, GRASS, TREE, DOOR, OPEN, SECRET, UP, DOWN, CELLS, blocks, walk, solid, isDoor, rle, unrle, bytesIn, bytesOut, clear, sees, look, lit, lightR, LIGHTS, region, border, setFog, disc, poly, inPoly, steps, hexSteps, say, UNITS, roll, newScene, cleanScene, packScene, cleanToken, cleanAdv, packAdv, clean, merge, mergeScenes, tableView, initials, TILE, tableLink, readTable, fromMap, linkStairs, generate, connected, flood, GEN, SIZES, STYLES, KINDS, DECOR, CONDS, TEMPLATES, BEASTS, FACE, kindFace, faceOf, cellAt, MAXW, MAXH, PARTY, LABELS };
  if (NODE) { module.exports = Model; return; }
  if (typeof window.Cade === 'undefined') return;
  //@@UI@@
})();
