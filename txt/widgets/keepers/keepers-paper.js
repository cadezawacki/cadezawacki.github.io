/* The Keepers of Forgotten Things: scratch paper, a sheet of tracing paper over a puzzle to draw on.
 *
 *   var p = window.__KeepersPaper.mount(host, { onDraw });   host: the box it lies over
 *   p.toggle(on); p.on(); p.undo(); p.wipe(); p.count(); p.destroy();
 *
 * While the pencil is up, what was drawn stays to be seen and the puzzle under it can be used.
 * Plain browser script (UMD), registers window.__KeepersPaper. */
(function (root) {
  'use strict';
  // a line's points thinned out: nothing nearer than min to the last one kept
  function thin(pts, min) { var out = []; pts.forEach(function (p) { var q = out[out.length - 1]; if (!q || Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) >= min) out.push(p); }); return out; }
  function mount(host, o) {
    o = o || {};
    var doc = host.ownerDocument, cv = doc.createElement('canvas'), g = null, lines = [], cur = null, on = false, W = 0, H = 0, dead = false;
    cv.className = 'kp-paper'; cv.setAttribute('aria-hidden', 'true');
    if (root.getComputedStyle && root.getComputedStyle(host).position === 'static') host.style.position = 'relative';
    host.appendChild(cv);
    function size() {
      if (dead) return;
      var w = host.clientWidth, h = Math.max(host.clientHeight, host.scrollHeight), d = Math.min(3, root.devicePixelRatio || 1);
      if (!w || (w === W && h === H)) return;
      W = w; H = h; cv.width = Math.round(w * d); cv.height = Math.round(h * d); cv.style.width = w + 'px'; cv.style.height = h + 'px';
      g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0);
      draw();
    }
    function draw() {
      if (!g) return;
      g.clearRect(0, 0, W, H);
      g.lineCap = g.lineJoin = 'round'; g.lineWidth = 2.6; g.strokeStyle = root.getComputedStyle(cv).color;
      lines.concat(cur ? [cur] : []).forEach(function (l) {
        g.beginPath();
        l.forEach(function (p, i) { var x = p[0] * W, y = p[1] * W; if (!i) g.moveTo(x, y); else g.lineTo(x, y); });
        if (l.length === 1) g.lineTo(l[0][0] * W + 0.1, l[0][1] * W);
        g.stroke();
      });
    }
    function at(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / W, (e.clientY - r.top) / W]; }
    cv.addEventListener('pointerdown', function (e) {
      if (!on || (e.pointerType === 'mouse' && e.button)) return;
      e.preventDefault(); e.stopPropagation();
      try { cv.setPointerCapture(e.pointerId); } catch (x) { /* not a live pointer */ }
      cur = [at(e)]; draw();
    });
    cv.addEventListener('pointermove', function (e) {
      if (!cur) return;
      (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e]).forEach(function (x) { cur.push(at(x)); });
      draw();
    });
    function up() { if (!cur) return; lines.push(thin(cur, 1.2 / Math.max(1, W))); cur = null; draw(); if (o.onDraw) o.onDraw(lines.length); }
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    var ro = root.ResizeObserver ? new root.ResizeObserver(size) : null;
    if (ro) ro.observe(host);
    size();
    return {
      toggle: function (v) { on = v == null ? !on : !!v; cv.classList.toggle('is-on', on); size(); return on; },
      on: function () { return on; },
      undo: function () { lines.pop(); draw(); if (o.onDraw) o.onDraw(lines.length); },
      wipe: function () { lines = []; cur = null; draw(); if (o.onDraw) o.onDraw(0); },
      count: function () { return lines.length; },
      destroy: function () { dead = true; if (ro) ro.disconnect(); if (cv.parentNode) cv.parentNode.removeChild(cv); }
    };
  }
  var api = { mount: mount, thin: thin };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.__KeepersPaper = api;
})(typeof window !== 'undefined' ? window : null);
