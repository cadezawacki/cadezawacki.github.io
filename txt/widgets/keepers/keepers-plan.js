/* A room's floorplan, sketched in pencil on squared paper.
 * Plain browser script (UMD), registers window.__KeepersPlan:
 *   svg(plan) → an <svg> string, or '' for nothing to draw
 *     plan: what game.plan(player, room) gives (keepers-engine.js): { name, open, now,
 *           doors: [{ d, name, known }], things: [{ id, name, k, shape, size, on, near, lit }],
 *           people: [name] }. k is where a thing is: 'wall' (along a wall: windows, shelves,
 *           the chart on its frame), 'floor' (tables, beds, the great lamp) or 'small' (what
 *           lies about, or in or on something (on), or by it (near): listed under that).
 * The room is laid out, not surveyed: doors go on the side they lead off, things along the
 * walls in turn, the rest packed into the middle at their size. What lies about with nothing
 * to say where is listed under the room, in a hand, not dotted about at random. Every line
 * wobbles a little, the same way each time it is drawn. Each thing is a <g data-thing="id">. */
(function (root) {
  'use strict';

  var W = 420, H = 320, X0 = 58, Y0 = 50, X1 = W - 58, Y1 = H - 40;
  var CM = 0.5;                            // pixels to a centimeter, before anything is squeezed to fit
  var FONT = "'Segoe Print','Bradley Hand','Chalkboard SE','Comic Sans MS','Patrick Hand',cursive";
  var SIDE = { n: ['top', 0.5], s: ['bottom', 0.5], e: ['right', 0.5], w: ['left', 0.5], ne: ['top', 0.84], nw: ['top', 0.16], se: ['bottom', 0.84], sw: ['bottom', 0.16], out: ['bottom', 0.34], in: ['right', 0.3] };
  var DIR = { n: 'north', s: 'south', e: 'east', w: 'west', ne: 'northeast', nw: 'northwest', se: 'southeast', sw: 'southwest', u: 'up', d: 'down', in: 'in', out: 'out' };

  // the sketch keeps its own look: paper and pencil, whatever the page around it
  var STYLE = '<style>' +
    '.kpp-paper{fill:#fbf7ec}.kpp-grid{stroke:#c9d8e6;stroke-width:.5;opacity:.7}' +
    '.kpp-ln,.kpp-wall,.kpp-edge{fill:none;stroke:#3b3a36;stroke-width:1.1;stroke-linecap:round;opacity:.82}' +
    '.kpp-wall{stroke-width:2.4}.kpp-edge{stroke-dasharray:5 4;stroke-width:1.2}' +
    '.kpp-ln.is-2,.kpp-wall.is-2,.kpp-edge.is-2{opacity:.38;stroke-width:.8}.kpp-ln.is-soft{opacity:.5}' +
    '.kpp-glass{fill:#e6eff6;stroke:none}.kpp-glow{fill:#f3d98a;opacity:.45}' +
    '.kpp-t{fill:#34332f}.kpp-title{font-weight:700}.kpp-sub{fill:#6b6960;font-size:8px}.kpp-door{fill:#4b4a44;font-size:8.6px}.kpp-door.is-new{fill:#8a877c}' +
    '.kpp-dot{fill:#3b3a36}.kpp-you{fill:#c2553d}.kpp-who{fill:none;stroke:#3b3a36;stroke-width:1.2}.kpp-name{font-weight:700}' +
    '.kpp-thing{cursor:pointer}.kpp-hit{fill:#000;fill-opacity:0}' +
    '</style>';
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  // a wobble that is the same every time for the same seed
  function rnd(seed) { var x = hash(seed) || 1; return function () { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 10000) / 10000 - 0.5; }; }
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var f1 = function (n) { return (Math.round(n * 10) / 10).toString(); };
  var short = function (s, n) { s = String(s); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  var tw = function (s, size) { return String(s).length * (size || 9.5) * 0.52; };      // a hand's width per letter, near enough

  // pencil: each line twice, a little apart, the second fainter
  function line(r, x1, y1, x2, y2, cls) {
    var out = '';
    for (var k = 0; k < 2; k++) {
      var j = k ? 0.9 : 0.5, mx = (x1 + x2) / 2 + r() * j * 2, my = (y1 + y2) / 2 + r() * j * 2;
      out += '<path class="' + (cls || 'kpp-ln') + (k ? ' is-2' : '') + '" d="M' + f1(x1 + r() * j) + ' ' + f1(y1 + r() * j) + ' Q' + f1(mx) + ' ' + f1(my) + ' ' + f1(x2 + r() * j) + ' ' + f1(y2 + r() * j) + '"/>';
    }
    return out;
  }
  function box(r, x, y, w, h, cls) { return line(r, x, y, x + w, y, cls) + line(r, x + w, y, x + w, y + h, cls) + line(r, x + w, y + h, x, y + h, cls) + line(r, x, y + h, x, y, cls); }
  function ring(r, cx, cy, rad, cls) {
    var out = '';
    for (var k = 0; k < 2; k++) {
      var d = '', n = 14;
      for (var i = 0; i <= n; i++) { var a = i / n * Math.PI * 2 + k * 0.3, q = rad + r() * (k ? 1.2 : 0.6); d += (i ? ' L' : 'M') + f1(cx + Math.cos(a) * q) + ' ' + f1(cy + Math.sin(a) * q); }
      out += '<path class="' + (cls || 'kpp-ln') + (k ? ' is-2' : '') + '" d="' + d + '"/>';
    }
    return out;
  }
  // somewhere to tap: the whole of a thing, not only its pencil lines
  function hitArea(x, y, w, h) { return '<rect class="kpp-hit" x="' + f1(x) + '" y="' + f1(y) + '" width="' + f1(Math.max(w, 12)) + '" height="' + f1(Math.max(h, 12)) + '"/>'; }
  function text(x, y, s, o) {
    o = o || {};
    return '<text class="kpp-t' + (o.cls ? ' ' + o.cls : '') + '" x="' + f1(x) + '" y="' + f1(y) + '"' + (o.anchor ? ' text-anchor="' + o.anchor + '"' : '') +
      (o.rot ? ' transform="rotate(' + o.rot + ' ' + f1(x) + ' ' + f1(y) + ')"' : '') + (o.size ? ' font-size="' + o.size + '"' : '') + '>' + esc(s) + '</text>';
  }

  // where along the walls there is room: each side a list of [from, to] that is taken
  function Walls(doors) {
    var len = { top: X1 - X0, bottom: X1 - X0, left: Y1 - Y0, right: Y1 - Y0 }, used = { top: [], bottom: [], left: [], right: [] };
    doors.forEach(function (d) { if (d.side) used[d.side].push([d.at - 22, d.at + 22]); });
    // the stairs' corners: up at the top right, down at the bottom left
    if (doors.some(function (d) { return d.d === 'u'; })) { used.top.push([len.top - 56, len.top]); used.right.push([0, 70]); }
    if (doors.some(function (d) { return d.d === 'd'; })) { used.bottom.push([0, 56]); used.left.push([len.left - 70, len.left]); }
    return {
      len: len, used: used,
      // the first place on the emptiest wall where `w` fits
      take: function (w) {
        var sides = ['top', 'left', 'right', 'bottom'].map(function (s) {
          var free = len[s] - used[s].reduce(function (n, u) { return n + (u[1] - u[0]); }, 0);
          return { s: s, free: free };
        }).sort(function (a, b) { return b.free - a.free; });
        for (var i = 0; i < sides.length; i++) {
          var s = sides[i].s, u = used[s].slice().sort(function (a, b) { return a[0] - b[0]; }), at = 10;
          for (var k = 0; k <= u.length; k++) {
            var end = k < u.length ? u[k][0] : len[s] - 10;
            if (end - at >= w) { used[s].push([at - 6, at + w + 6]); return { side: s, at: at, w: w }; }
            if (k < u.length) at = Math.max(at, u[k][1] + 6);
          }
        }
        return null;
      }
    };
  }

  function svg(plan) {
    if (!plan || !plan.things) return '';
    var r = rnd(plan.room || plan.name || 'room'), out = [], labels = [], placed = [];
    var hit = function (x, y, w, h) { for (var i = 0; i < placed.length; i++) { var p = placed[i]; if (x < p[0] + p[2] && x + w > p[0] && y < p[1] + p[3] && y + h > p[1]) return true; } return false; };
    var things = plan.things.slice(), byId = {};
    things.forEach(function (t) { byId[t.id] = t; t.kids = []; });
    // in it or on it, or by it: listed under it
    things.forEach(function (t) { var at = t.on && byId[t.on] ? t.on : t.near && byId[t.near] ? t.near : null; if (at && at !== t.id) { t.at = at; byId[at].kids.push(t); } });

    // the paper
    out.push('<rect class="kpp-paper" x="0" y="0" width="' + W + '" height="' + H + '"/>');
    for (var gx = 12; gx < W; gx += 12) out.push('<line class="kpp-grid" x1="' + gx + '" y1="0" x2="' + gx + '" y2="' + H + '"/>');
    for (var gy = 12; gy < H; gy += 12) out.push('<line class="kpp-grid" x1="0" y1="' + gy + '" x2="' + W + '" y2="' + gy + '"/>');
    out.push(text(14, 26, plan.name || '', { cls: 'kpp-title', size: 15 }));
    out.push(line(r, 14, 31, 14 + Math.min(W - 28, tw(plan.name || '', 15)), 31, 'kpp-ln is-soft'));

    // doors, on the side they lead off; up and down are stairs in a corner
    var doors = (plan.doors || []).map(function (d) {
      var sd = SIDE[d.d], o = { d: d.d, name: d.known ? d.name : '?', known: d.known };
      if (sd) { o.side = sd[0]; o.at = (sd[0] === 'top' || sd[0] === 'bottom' ? X1 - X0 : Y1 - Y0) * sd[1]; }
      return o;
    });
    // two doors on one spot: the second moves along
    doors.forEach(function (d, i) { doors.slice(0, i).forEach(function (e) { if (d.side && e.side === d.side && Math.abs(e.at - d.at) < 50) d.at = Math.min(e.at + 56, (d.side === 'top' || d.side === 'bottom' ? X1 - X0 : Y1 - Y0) - 26); }); });
    var gaps = { top: [], bottom: [], left: [], right: [] };
    doors.forEach(function (d) { if (d.side) gaps[d.side].push(d.at); });
    var wall = function (side, x1, y1, x2, y2, horiz) {
      var g = gaps[side].slice().sort(function (a, b) { return a - b; }), from = 0, len = horiz ? x2 - x1 : y2 - y1;
      g.forEach(function (at) {
        if (at - 18 > from) out.push(horiz ? line(r, x1 + from, y1, x1 + at - 18, y1, plan.open ? 'kpp-edge' : 'kpp-wall') : line(r, x1, y1 + from, x1, y1 + at - 18, plan.open ? 'kpp-edge' : 'kpp-wall'));
        from = at + 18;
      });
      if (len > from) out.push(horiz ? line(r, x1 + from, y1, x2, y2, plan.open ? 'kpp-edge' : 'kpp-wall') : line(r, x1, y1 + from, x2, y2, plan.open ? 'kpp-edge' : 'kpp-wall'));
    };
    wall('top', X0, Y0, X1, Y0, true); wall('bottom', X0, Y1, X1, Y1, true); wall('left', X0, Y0, X0, Y1, false); wall('right', X1, Y0, X1, Y1, false);
    doors.forEach(function (d) {
      var nm = short(d.name, 22);
      if (d.side === 'top') { var x = X0 + d.at; if (!plan.open) out.push(line(r, x - 18, Y0, x - 18, Y0 + 16, 'kpp-ln is-soft')); out.push(text(x, Y0 - 7, '↑ ' + nm, { anchor: 'middle', cls: 'kpp-door' + (d.known ? '' : ' is-new') })); }
      else if (d.side === 'bottom') { var xb = X0 + d.at; if (!plan.open) out.push(line(r, xb - 18, Y1, xb - 18, Y1 - 16, 'kpp-ln is-soft')); out.push(text(xb, Y1 + 15, '↓ ' + nm, { anchor: 'middle', cls: 'kpp-door' + (d.known ? '' : ' is-new') })); }
      else if (d.side === 'left') { var yl = Y0 + d.at; if (!plan.open) out.push(line(r, X0, yl - 18, X0 + 16, yl - 18, 'kpp-ln is-soft')); out.push(text(X0 - 8, yl, '← ' + nm, { anchor: 'middle', rot: -90, cls: 'kpp-door' + (d.known ? '' : ' is-new') })); }
      else if (d.side === 'right') { var yr = Y0 + d.at; if (!plan.open) out.push(line(r, X1, yr - 18, X1 - 16, yr - 18, 'kpp-ln is-soft')); out.push(text(X1 + 8, yr, nm + ' →', { anchor: 'middle', rot: 90, cls: 'kpp-door' + (d.known ? '' : ' is-new') })); }
    });
    // stairs up (top right) and down (bottom left): a staircase in the room is drawn there, once
    var stairs = things.filter(function (t) { return t.shape === 'stair'; });
    doors.filter(function (d) { return d.d === 'u' || d.d === 'd'; }).forEach(function (d) {
      var up = d.d === 'u', x = up ? X1 - 44 : X0 + 6, y = up ? Y0 + 6 : Y1 - 40, st = stairs.shift();
      if (st) things.splice(things.indexOf(st), 1);
      var g = st ? '<g class="kpp-thing" data-thing="' + esc(st.id) + '">' + hitArea(x - 4, up ? y - 2 : y - 14, 46, 52) : '<g>';
      g += box(r, x, y, 38, 34, 'kpp-ln');
      for (var k = 1; k < 5; k++) g += line(r, x, y + k * 6.8, x + 38, y + k * 6.8, 'kpp-ln is-soft');
      g += text(up ? x + 40 : x - 2, up ? y + 46 : y - 5, (up ? 'up · ' : 'down · ') + short(d.known ? d.name : st ? st.name : '?', 18), { anchor: up ? 'end' : 'start', cls: 'kpp-door' + (d.known ? '' : ' is-new') });
      out.push(g + '</g>');
      placed.push([x - 4, y - 14, 46, 64]);
    });

    // along the walls
    var walls = Walls(doors);
    var onWall = things.filter(function (t) { return t.k === 'wall'; }).sort(function (a, b) { return b.size[0] - a.size[0]; });
    onWall.forEach(function (t) {
      var len = clamp(t.size[0] * CM, 28, 120), dep = t.shape === 'window' ? 0 : clamp(t.size[1] * CM, 5, 34), spot = walls.take(len);
      if (!spot) { t.k = 'floor'; return; }
      var s = spot.side, a = spot.at, x, y, w, h, lx, ly, anchor = 'middle';
      if (s === 'top') { x = X0 + a; y = Y0; w = len; h = dep; lx = x + w / 2; ly = y + h + 11; }
      else if (s === 'bottom') { x = X0 + a; y = Y1 - dep; w = len; h = dep; lx = x + w / 2; ly = y - 5; }
      else if (s === 'left') { x = X0; y = Y0 + a; w = dep; h = len; lx = x + w + 5; ly = y + h / 2 + 3; anchor = 'start'; }
      else { x = X1 - dep; y = Y0 + a; w = dep; h = len; lx = x - 5; ly = y + h / 2 + 3; anchor = 'end'; }
      var kids = t.kids.map(function (k) { return k.name; });
      var hb = s === 'top' || s === 'bottom' ? [x - 4, Math.min(y, ly - 10), w + 8, Math.abs(ly - y) + (kids.length ? 22 : 12)] : [Math.min(x, anchor === 'end' ? lx - tw(t.name) : lx), y - 2, Math.abs(lx - x) + Math.min(tw(short(t.name, 22)), 120) + 6, h + 4];
      var g = '<g class="kpp-thing" data-thing="' + esc(t.id) + '">' + hitArea(hb[0], hb[1], hb[2], hb[3]);
      if (t.shape === 'window') {
        // a window is a break in the wall, glazed
        if (s === 'top' || s === 'bottom') g += '<rect class="kpp-glass" x="' + f1(x) + '" y="' + f1(y - 3) + '" width="' + f1(w) + '" height="6"/>' + line(r, x, y - 3, x + w, y - 3) + line(r, x, y + 3, x + w, y + 3);
        else g += '<rect class="kpp-glass" x="' + f1(x - 3) + '" y="' + f1(y) + '" width="6" height="' + f1(h) + '"/>' + line(r, x - 3, y, x - 3, y + h) + line(r, x + 3, y, x + 3, y + h);
      } else {
        g += box(r, x, y, w, h);
        if (t.shape === 'fire') g += ring(r, x + w / 2, y + h / 2, Math.min(w, h) / 2 - 3, 'kpp-ln is-soft');
        else if (dep <= 6) g += line(r, x, y + h / 2, x + w, y + h / 2, 'kpp-ln is-soft');
      }
      g += text(lx, ly, short(t.name, 22), { anchor: anchor });
      if (kids.length) g += text(lx, ly + 10, short('— ' + kids.join(', '), 30), { anchor: anchor, cls: 'kpp-sub' });
      out.push(g + '</g>');
      placed.push(hb);
    });

    // the floor: the rest, packed into the middle at their size, squeezed until they fit
    var onFloor = things.filter(function (t) { return t.k === 'floor'; }).sort(function (a, b) { return b.size[1] - a.size[1]; });
    var IX0 = X0 + 40, IY0 = Y0 + 40, IX1 = X1 - 40, IY1 = Y1 - 34, rows = null, sc = 1;
    for (var tries = 0; tries < 8 && onFloor.length; tries++) {
      rows = []; var row = { items: [], w: 0, h: 0 }, ok = true;
      onFloor.forEach(function (t) {
        var w = clamp(t.size[0] * CM * sc, 20, 150), h = clamp(t.size[1] * CM * sc, 16, 110);
        if (t.shape === 'round') w = h = Math.max(20, Math.min(w, h));
        var slot = Math.max(w, Math.min(tw(short(t.name, 20)), 110), t.kids.length ? Math.min(tw(short(t.kids.map(function (k) { return k.name; }).join(', '), 34), 8), 150) : 0);
        if (row.items.length && row.w + 14 + slot > IX1 - IX0) { rows.push(row); row = { items: [], w: 0, h: 0 }; }
        row.items.push({ t: t, w: w, h: h, slot: slot }); row.w += (row.items.length > 1 ? 14 : 0) + slot; row.h = Math.max(row.h, h);
      });
      rows.push(row);
      var total = rows.reduce(function (n, rw) { return n + rw.h + 24; }, -24);
      if (total <= IY1 - IY0 && rows.every(function (rw) { return rw.w <= IX1 - IX0; })) break;
      ok = false; sc *= 0.8;
      if (!ok && tries === 7) break;
    }
    if (rows && onFloor.length) {
      var th = rows.reduce(function (n, rw) { return n + rw.h + 24; }, -24), yy = IY0 + Math.max(0, (IY1 - IY0 - th) / 2);
      rows.forEach(function (rw) {
        var xx = IX0 + Math.max(0, (IX1 - IX0 - rw.w) / 2);
        rw.items.forEach(function (it) {
          var t = it.t, x = xx + (it.slot - it.w) / 2, y = yy + (rw.h - it.h) / 2, w = it.w, h = it.h, nm = short(t.name, 20);
          var inside = w > tw(nm) + 6 && h > 22, tall = h + (inside ? 8 : 16) + (t.kids.length ? 10 : 0), wide = Math.max(w, tw(nm)) + 8;
          var g = '<g class="kpp-thing" data-thing="' + esc(t.id) + '">' + hitArea(x + w / 2 - wide / 2, y - 4, wide, tall);
          if (t.shape === 'round') g += ring(r, x + w / 2, y + h / 2, w / 2);
          else g += box(r, x, y, w, h);
          if (t.shape === 'bed') g += box(r, x + 3, y + 3, w - 6, Math.min(12, h / 4), 'kpp-ln is-soft') + line(r, x, y + h * 0.45, x + w, y + h * 0.45, 'kpp-ln is-soft');
          else if (t.shape === 'seat') g += line(r, x, y + 2.5, x + w, y + 2.5, 'kpp-ln');
          else if (t.shape === 'stair') for (var k = 1; k < 6; k++) g += line(r, x, y + k * h / 6, x + w, y + k * h / 6, 'kpp-ln is-soft');
          else if (t.shape === 'light') { g += ring(r, x + w / 2, y + h / 2, Math.min(w, h) / 4, 'kpp-ln'); if (t.lit) g += '<circle class="kpp-glow" cx="' + f1(x + w / 2) + '" cy="' + f1(y + h / 2) + '" r="' + f1(Math.min(w, h) / 2.2) + '"/>'; }
          else if (t.shape === 'fire') g += ring(r, x + w / 2, y + h / 2, Math.min(w, h) / 3, 'kpp-ln is-soft');
          // what is on it, as dots across it
          t.kids.forEach(function (k, i) { g += '<circle class="kpp-dot" cx="' + f1(x + w * (i + 1) / (t.kids.length + 1)) + '" cy="' + f1(y + h / 2 + (i % 2 ? 3 : -3)) + '" r="1.9"/>'; });
          g += inside ? text(x + w / 2, y + h / 2 + (t.kids.length ? 11 : 3.5), nm, { anchor: 'middle' }) : text(x + w / 2, y + h + 10, nm, { anchor: 'middle' });
          if (t.kids.length) g += text(x + w / 2, inside ? y + h + 10 : y + h + 20, short(t.kids.map(function (k) { return k.name; }).join(', '), 34), { anchor: 'middle', cls: 'kpp-sub' });
          out.push(g + '</g>');
          placed.push([x - 4, y - 4, wide, tall]);
          xx += it.slot + 14;
        });
        yy += rw.h + 24;
      });
    }

    // who is here (you, and the people): a ring and a name each, along the floor from the near wall
    var who = [];
    if (plan.now) who.push({ name: 'you', cls: 'kpp-you' });
    (plan.people || []).forEach(function (p) { who.push({ name: p, cls: 'kpp-who' }); });
    var cells = [];
    for (var cy = Y1 - 14; cy > Y0 + 14; cy -= 19) for (var cx = X0 + 14; cx < X1 - 40; cx += 12) cells.push([cx, cy]);
    who.forEach(function (o) {
      var w = Math.min(tw(short(o.name, 18)), 104) + 12;
      for (var i = 0; i < cells.length; i++) {
        var c = cells[i];
        if (c[0] + w > X1 - 6 || hit(c[0] - 6, c[1] - 10, w + 8, 15)) continue;
        placed.push([c[0] - 6, c[1] - 10, w + 8, 15]);
        labels.push('<g><circle class="' + o.cls + '" cx="' + f1(c[0]) + '" cy="' + f1(c[1] - 3) + '" r="4.2"/>' + text(c[0] + 7, c[1], short(o.name, 18), { cls: 'kpp-name' }) + '</g>');
        return;
      }
    });

    // what lies about, with nothing to say where: a list in a hand under the room, each name its own
    // (the line runs on in the hand's own spacing; where it breaks is reckoned generously)
    var loose = things.filter(function (t) { return t.k === 'small' && !t.at; });
    var HH = H;
    if (loose.length) {
      var lines = [[]], lw = tw('About the room: ', 9.5), LW = W - 40;
      loose.forEach(function (t, i) {
        var nm = short(t.name, 24) + (i < loose.length - 1 ? ', ' : ''), w = tw(nm, 10.5);
        if (lw + w > LW && lines[lines.length - 1].length) { lines.push([]); lw = 12; }
        lines[lines.length - 1].push([t, nm]); lw += w;
      });
      lines.forEach(function (ln, i) {
        var y = H + 4 + i * 14;
        labels.push('<text class="kpp-t" x="' + (i ? 26 : 14) + '" y="' + y + '">' + (i ? '' : '<tspan class="kpp-sub" font-size="9">About the room: </tspan>') +
          ln.map(function (p) { var nm = p[1].replace(/, $/, ''); return '<tspan class="kpp-thing" data-thing="' + esc(p[0].id) + '">' + esc(nm) + '</tspan>' + (nm !== p[1] ? ', ' : ''); }).join('') + '</text>');
      });
      HH = H + 4 + (lines.length - 1) * 14 + 12;
    }

    if (HH > H) {
      var ext = '<rect class="kpp-paper" x="0" y="' + H + '" width="' + W + '" height="' + (HH - H) + '"/>';
      for (var ex = 12; ex < W; ex += 12) ext += '<line class="kpp-grid" x1="' + ex + '" y1="' + H + '" x2="' + ex + '" y2="' + HH + '"/>';
      for (var ey = Math.ceil(H / 12) * 12; ey < HH; ey += 12) ext += '<line class="kpp-grid" x1="0" y1="' + ey + '" x2="' + W + '" y2="' + ey + '"/>';
      out.splice(1, 0, ext);
    }
    return '<svg class="kpp" viewBox="0 0 ' + W + ' ' + HH + '" font-family="' + esc(FONT) + '" font-size="9.5" role="img" aria-label="' + esc('Floorplan of ' + (plan.name || 'the room')) + '">' + STYLE + out.join('') + labels.join('') + '</svg>';
  }

  var api = { svg: svg, W: W, H: H, DIR: DIR };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.__KeepersPlan = api;
})(typeof window !== 'undefined' ? window : null);
