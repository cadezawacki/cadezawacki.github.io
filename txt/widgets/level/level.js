/* Level & Protractor for Cade.txt — a bubble level, an edge level, an inclinometer
 * and three protractors (tilt, camera, on screen).
 *
 * Sensors. DeviceOrientation's beta/gamma give the world's "up" direction in device
 * coordinates (x right, y toward the top, z out of the screen). With the W3C rotation
 * R = Rz(α)·Rx(β)·Ry(γ), up is R's third row:  u = (−cos β sin γ, sin β, cos β cos γ).
 * DeviceMotion's accelerationIncludingGravity is the fallback (at rest it points up on
 * browsers that follow the spec; iOS reports it the other way round, so the sign is
 * learned from orientation whenever both arrive). The vector is low-pass filtered with a
 * time constant taken from the event timestamps — adaptive, so a real move catches up
 * quickly while a phone at rest reads steady — then corrected by the mode's zero (a
 * rotation in DEVICE coordinates, so it survives the screen turning) and finally turned
 * into screen coordinates with screen.orientation.angle.
 *
 * Modes: Surface (2D bubble, X/Y tilt = slope of each screen axis), Edge (tube bubble,
 * slope of the edge it stands on), Incline (bottom-edge angle 0–90° and rotation 0–360°),
 * Protractor: Tilt (angle between two placements), Camera (rear camera or a photo with
 * two draggable arms) and On screen (a dial with two arms, for things laid on the glass).
 *
 * Device-only prefs in Cade.store 'cade-level': mode, units, smoothing, feedback,
 * per-mode zero, the tilt protractor's reference and the arms.
 *
 * Dev / test hook while the panel is open (no sensors needed):
 *   window.__cadeLevelSim = { orient(beta, gamma), up(x, y, z), motion(x, y, z),
 *     screen(angle | null), instant(on), mode(id, sub), flush(), read() }
 *
 * The Model below is DOM-free and unit-tested by level.test.js.
 */
(function () {
  'use strict';

  // =========================================================================
  // Pure model — no DOM, no Cade.
  // =========================================================================
  var Model = (function () {
    var D2R = Math.PI / 180, R2D = 180 / Math.PI;
    var MODES = ['surface', 'edge', 'incl', 'prot'];
    var SUBS = ['tilt', 'cam', 'screen'];
    var UNITS = ['deg', 'pct', 'ratio'];
    var SMOOTH = { steady: 0.45, bal: 0.2, quick: 0.07 };   // filter time constants, seconds
    var FAST_TAU = 0.035, JUMP_DEG = 2.5;                   // a move bigger than ~2.5° catches up fast
    var LEVEL_ON = 0.5, LEVEL_OFF = 0.7;                    // ±0.5° counts as level (hysteresis to 0.7°)
    var MINUS = '−';

    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function fin(v) { return typeof v === 'number' && isFinite(v); }
    function len3(v) { return Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]); }
    function unit3(v) {
      if (!v || v.length < 3) return null;
      var l = len3(v);
      return l > 1e-9 && isFinite(l) ? [v[0] / l, v[1] / l, v[2] / l] : null;
    }
    function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    function cross3(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
    function angle3(a, b) { return Math.acos(clamp(dot3(a, b), -1, 1)) * R2D; }
    function asinD(x) { return Math.asin(clamp(x, -1, 1)) * R2D; }
    function acosD(x) { return Math.acos(clamp(x, -1, 1)) * R2D; }
    // [0, 360) and [−180, 180), never −0
    function norm360(d) { d %= 360; if (d < 0) d += 360; if (d >= 360) d -= 360; return d + 0; }
    function norm180(d) { return norm360(d + 180) - 180 + 0; }

    // ---- sensors → "up" in device coordinates ---------------------------------------
    function upFromOrientation(beta, gamma) {
      if (!fin(beta) || !fin(gamma)) return null;
      var b = beta * D2R, g = gamma * D2R, cb = Math.cos(b);
      return unit3([-cb * Math.sin(g), Math.sin(b), cb * Math.cos(g)]);
    }
    // The inverse (beta in [−180, 180), gamma in [−90, 90]) — for the simulator and tests.
    function orientationFromUp(u) {
      u = unit3(u);
      if (!u) return null;
      var h = Math.sqrt(u[0] * u[0] + u[2] * u[2]), cb = u[2] < 0 ? -h : h;
      var beta = Math.atan2(u[1], cb) * R2D;
      var gamma = h < 1e-12 ? 0 : Math.atan2(-u[0] / cb, u[2] / cb) * R2D;
      return { beta: beta + 0, gamma: gamma + 0 };
    }
    // accelerationIncludingGravity (m/s²) → up. sign −1 for browsers that report it inverted.
    function upFromMotion(x, y, z, sign) {
      if (!fin(x) || !fin(y) || !fin(z)) return null;
      var l = Math.sqrt(x * x + y * y + z * z);
      if (l < 3 || l > 25) return null;        // free fall or a shake: not a gravity reading
      var s = sign < 0 ? -1 : 1;
      return [s * x / l, s * y / l, s * z / l];
    }

    // ---- screen rotation ------------------------------------------------------------
    // screen.orientation.angle: how far the device is turned counter-clockwise from its
    // natural orientation (0, 90, 180, 270); the content counter-rotates to stay upright.
    function screenAngle(a) { return fin(a) ? norm360(Math.round(a / 90) * 90) : 0; }
    function toScreen(u, angle) {
      var t = screenAngle(angle) * D2R, c = Math.round(Math.cos(t)), s = Math.round(Math.sin(t));
      return [u[0] * c - u[1] * s + 0, u[0] * s + u[1] * c + 0, u[2]];
    }
    function fromScreen(us, angle) {
      var t = screenAngle(angle) * D2R, c = Math.round(Math.cos(t)), s = Math.round(Math.sin(t));
      return [us[0] * c + us[1] * s + 0, -us[0] * s + us[1] * c + 0, us[2]];
    }
    function screenUpInDevice(angle) { return fromScreen([0, 1, 0], angle); }

    // ---- smoothing ----------------------------------------------------------------------
    // One-pole low-pass weight for a step of dt seconds with time constant tau.
    function lpfAlpha(dt, tau) {
      if (!(tau > 0)) return 1;
      if (!(dt > 0)) return 0;
      return 1 - Math.exp(-dt / tau);
    }
    // The time constant used for a step: tau at rest, sliding toward FAST_TAU as the new
    // reading moves away from the filtered one (so a real move is not left lagging).
    function adaptiveTau(tau, jumpDeg) {
      if (!(tau > FAST_TAU)) return tau;
      var k = jumpDeg / JUMP_DEG;
      return FAST_TAU + (tau - FAST_TAU) / (1 + k * k);
    }
    function smoothUp(prev, next, dt, tau) {
      if (!next) return prev;
      if (!prev || !(tau > 0)) return next.slice();
      dt = clamp(dt, 0, 0.5);
      var a = lpfAlpha(dt, adaptiveTau(tau, angle3(prev, next)));
      return unit3([prev[0] + (next[0] - prev[0]) * a, prev[1] + (next[1] - prev[1]) * a, prev[2] + (next[2] - prev[2]) * a]) || next.slice();
    }

    // ---- readings (us = up in SCREEN coordinates: +x right, +y up, +z toward you) --------
    // Surface: the true slope of each screen axis (+x: the right edge is high; +y: the top is high).
    function surface(us) {
      return { x: asinD(us[0]), y: asinD(us[1]), total: acosD(us[2]), faceDown: us[2] < 0 };
    }
    // Edge: the phone stands on an edge. roll = in-plane rotation (+ = turned counter-clockwise,
    // i.e. its right end rises); quad = which edge is down (0 bottom, 1 left, 2 top, 3 right);
    // angle = the true slope of that edge (+ = its right end, as seen upright, is high).
    function edge(us) {
      var h = Math.sqrt(us[0] * us[0] + us[1] * us[1]);
      if (h < 1e-6) return { angle: 0, roll: 0, quad: 0, dev: 0, offVert: 90, h: 0 };
      var roll = Math.atan2(us[0], us[1]) * R2D, q = Math.round(roll / 90), dev = roll - q * 90;
      return { angle: asinD(h * Math.sin(dev * D2R)), roll: norm360(roll), quad: ((q % 4) + 4) % 4, dev: dev, offVert: asinD(Math.abs(us[2])), h: h };
    }
    // Incline: edge = the bottom edge's slope 0–90; side = the side edge's; rot = rotation 0–360
    // (counter-clockwise from upright); slope = the screen plane's own slope (lying flat).
    function incline(us) {
      var h = Math.sqrt(us[0] * us[0] + us[1] * us[1]);
      return {
        edge: asinD(Math.abs(us[0])), side: asinD(Math.abs(us[1])),
        rot: h < 1e-6 ? 0 : norm360(Math.atan2(us[0], us[1]) * R2D),
        offVert: asinD(Math.abs(us[2])), slope: acosD(Math.abs(us[2])), flat: h < 0.5, h: h,
      };
    }
    // Tilt protractor: the angle between two placements (device coordinates, no zero applied).
    function relAngle(u0, u) { return u0 && u ? angle3(u0, u) : 0; }

    // Bubble travel: degrees → the unit disk, sensitive near level and never quite pinned.
    function bubble(x, y, k) {
      var m = Math.sqrt(x * x + y * y);
      if (!(m > 1e-12)) return [0, 0];
      var r = (2 / Math.PI) * Math.atan(m / (k || 4));
      return [x / m * r, y / m * r];
    }
    function tube(a, k) { return (2 / Math.PI) * Math.atan(a / (k || 3)); }

    // ---- zero (calibration) as a rotation in device coordinates ------------------------
    // Rotation vector (axis × angle, radians) that turns unit vector a onto b.
    function rotBetween(a, b) {
      a = unit3(a); b = unit3(b);
      if (!a || !b) return null;
      var c = cross3(a, b), s = len3(c), d = dot3(a, b), ang = Math.atan2(s, d);
      if (ang < 1e-12) return [0, 0, 0];
      var axis;
      if (s < 1e-9) axis = unit3(Math.abs(a[0]) < 0.9 ? cross3(a, [1, 0, 0]) : cross3(a, [0, 1, 0]));
      else axis = [c[0] / s, c[1] / s, c[2] / s];
      return [axis[0] * ang, axis[1] * ang, axis[2] * ang];
    }
    // Rodrigues' rotation of v by rotation vector r.
    function rotate(v, r) {
      if (!r) return v;
      var ang = len3(r);
      if (!(ang > 1e-12)) return v.slice();
      var k = [r[0] / ang, r[1] / ang, r[2] / ang], c = Math.cos(ang), s = Math.sin(ang);
      var kv = cross3(k, v), kd = dot3(k, v) * (1 - c);
      return [v[0] * c + kv[0] * s + k[0] * kd, v[1] * c + kv[1] * s + k[1] * kd, v[2] * c + kv[2] * s + k[2] * kd];
    }
    function rotDeg(r) { return r ? len3(r) * R2D : 0; }
    // Where "up" should point once zeroed, in device coordinates (null: this pose doesn't fit the mode).
    function calTarget(mode, u, angle) {
      var h = Math.sqrt(u[0] * u[0] + u[1] * u[1]);
      if (mode === 'surface') return [0, 0, u[2] < 0 ? -1 : 1];
      if (mode === 'edge') {
        if (h < 0.5) return null;
        return Math.abs(u[0]) > Math.abs(u[1]) ? [u[0] < 0 ? -1 : 1, 0, 0] : [0, u[1] < 0 ? -1 : 1, 0];
      }
      if (mode === 'incl') return h < 0.5 ? [0, 0, u[2] < 0 ? -1 : 1] : screenUpInDevice(angle);
      return null;
    }
    function calibrate(mode, uDev, angle) {
      var u = unit3(uDev), t = u && calTarget(mode, u, angle);
      return t ? rotBetween(u, t) : null;
    }
    function applyCal(uDev, r) { return r ? unit3(rotate(uDev, r)) || uDev : uDev; }

    // ---- level detection ------------------------------------------------------------------
    // Degrees away from the nearest "level" for the mode (Infinity when it doesn't apply).
    function levelError(kind, rd) {
      if (!rd) return Infinity;
      if (kind === 'surface') return rd.faceDown ? Infinity : Math.max(Math.abs(rd.x), Math.abs(rd.y));
      if (kind === 'edge') return rd.h < 0.5 ? Infinity : Math.abs(rd.angle);
      if (kind === 'incl') return rd.flat ? rd.slope : Math.min(rd.edge, 90 - rd.edge);   // level or plumb
      if (kind === 'tilt') return rd.set ? Math.min(rd.angle, Math.abs(90 - rd.angle), 180 - rd.angle) : Infinity;
      return Infinity;
    }
    function isLevel(prev, err, on, off) {
      on = on == null ? LEVEL_ON : on; off = off == null ? LEVEL_OFF : off;
      return prev ? err <= off : err <= on;
    }

    // ---- units ------------------------------------------------------------------------------
    function grade(deg) { return 100 * Math.tan(deg * D2R); }
    function fmtDeg(v, signed, d) {
      if (!fin(v)) return '–';
      d = d == null ? 1 : d;
      var r = Number(Math.abs(v).toFixed(d));
      return (r === 0 ? '' : v < 0 ? MINUS : signed ? '+' : '') + r.toFixed(d) + '°';
    }
    function fmtAngle(deg, unit, signed) {
      if (!fin(deg)) return '–';
      if (unit === 'pct') {
        if (Math.abs(deg) >= 89.95) return (deg < 0 ? MINUS : signed ? '+' : '') + '∞%';
        var g = grade(deg), a = Math.abs(g), d = Number(a.toFixed(1)) >= 100 ? 0 : 1, r = Number(a.toFixed(d));
        return (r === 0 ? '' : g < 0 ? MINUS : signed ? '+' : '') + r.toFixed(d) + '%';
      }
      if (unit === 'ratio') {
        var t = Math.abs(Math.tan(deg * D2R));
        if (t < 1e-4) return '1 : ∞';
        var run = 1 / t;
        return '1 : ' + (run >= 100 ? String(Math.round(run)) : run >= 10 ? run.toFixed(1) : run.toFixed(2));
      }
      return fmtDeg(deg, signed, 1);
    }

    // ---- protractor arms (screen pixels, y grows downward) -------------------------------
    function dirOf(v, p) { return norm360(Math.atan2(-(p.y - v.y), p.x - v.x) * R2D); }  // CCW from +x
    function between(v, a, b) { return Math.abs(norm180(dirOf(v, b) - dirOf(v, a))); } // 0–180
    function sweep(v, a, b) { return norm360(dirOf(v, b) - dirOf(v, a)); }             // CCW a → b
    function pointAt(v, deg, r) { return { x: v.x + Math.cos(deg * D2R) * r, y: v.y - Math.sin(deg * D2R) * r }; }
    function dist(a, b) { var dx = a.x - b.x, dy = a.y - b.y; return Math.sqrt(dx * dx + dy * dy); }
    // Index of the nearest point within maxR (later points win ties), −1 if none.
    function nearest(pts, x, y, maxR) {
      var best = -1, bd = maxR, p = { x: x, y: y };
      for (var i = 0; i < pts.length; i++) { var d = dist(pts[i], p); if (d <= bd) { bd = d; best = i; } }
      return best;
    }
    function rotateAbout(v, p, deg) { return pointAt(v, dirOf(v, p) + deg, dist(v, p)); }
    function fromHorizontal(deg) { var x = norm360(deg) % 180; return x > 90 ? 180 - x : x; } // 0–90
    // The arm (index 0 = a, 1 = b) whose direction is closer to the pointer's direction.
    function closerArm(v, a, b, p) {
      var d = dirOf(v, p);
      return Math.abs(norm180(d - dirOf(v, a))) <= Math.abs(norm180(d - dirOf(v, b))) ? 0 : 1;
    }

    // ---- prefs ------------------------------------------------------------------------------
    function defaultArms(kind) {
      return kind === 'screen'
        ? { v: { x: 0.5, y: 0.56 }, a: 0, b: 60 }
        : { v: { x: 0.3, y: 0.72 }, a: { x: 0.82, y: 0.72 }, b: { x: 0.64, y: 0.24 } };
    }
    function normPt(p) {
      return p && fin(p.x) && fin(p.y) ? { x: clamp(p.x, 0, 1), y: clamp(p.y, 0, 1) } : null;
    }
    function normArms(o, kind) {
      var d = defaultArms(kind);
      if (!o || typeof o !== 'object') return d;
      var v = normPt(o.v);
      if (kind === 'screen') {
        if (!v || !fin(o.a) || !fin(o.b)) return d;
        return { v: v, a: norm360(o.a), b: norm360(o.b) };
      }
      var a = normPt(o.a), b = normPt(o.b);
      return v && a && b ? { v: v, a: a, b: b } : d;
    }
    function normRot(r) {
      return Array.isArray(r) && r.length === 3 && fin(r[0]) && fin(r[1]) && fin(r[2]) && len3(r) <= Math.PI + 1e-9 ? [r[0], r[1], r[2]] : null;
    }
    function normPrefs(o) {
      var p = { mode: 'surface', sub: 'tilt', unit: 'deg', smooth: 'bal', haptic: true, sound: false, cal: {}, ref: null, arms: { cam: defaultArms('cam'), screen: defaultArms('screen') } };
      if (!o || typeof o !== 'object') return p;
      if (MODES.indexOf(o.mode) >= 0) p.mode = o.mode;
      if (SUBS.indexOf(o.sub) >= 0) p.sub = o.sub;
      if (UNITS.indexOf(o.unit) >= 0) p.unit = o.unit;
      if (Object.prototype.hasOwnProperty.call(SMOOTH, o.smooth)) p.smooth = o.smooth;
      if (typeof o.haptic === 'boolean') p.haptic = o.haptic;
      if (typeof o.sound === 'boolean') p.sound = o.sound;
      if (o.cal && typeof o.cal === 'object') ['surface', 'edge', 'incl'].forEach(function (m) { var r = normRot(o.cal[m]); if (r) p.cal[m] = r; });
      var ref = Array.isArray(o.ref) ? unit3(o.ref) : null;
      if (ref) p.ref = ref;
      if (o.arms && typeof o.arms === 'object') { p.arms.cam = normArms(o.arms.cam, 'cam'); p.arms.screen = normArms(o.arms.screen, 'screen'); }
      return p;
    }

    return {
      MODES: MODES, SUBS: SUBS, UNITS: UNITS, SMOOTH: SMOOTH, LEVEL_ON: LEVEL_ON, LEVEL_OFF: LEVEL_OFF,
      clamp: clamp, unit3: unit3, dot3: dot3, cross3: cross3, angle3: angle3, norm360: norm360, norm180: norm180,
      upFromOrientation: upFromOrientation, orientationFromUp: orientationFromUp, upFromMotion: upFromMotion,
      screenAngle: screenAngle, toScreen: toScreen, fromScreen: fromScreen, screenUpInDevice: screenUpInDevice,
      lpfAlpha: lpfAlpha, adaptiveTau: adaptiveTau, smoothUp: smoothUp,
      surface: surface, edge: edge, incline: incline, relAngle: relAngle, bubble: bubble, tube: tube,
      rotBetween: rotBetween, rotate: rotate, rotDeg: rotDeg, calTarget: calTarget, calibrate: calibrate, applyCal: applyCal,
      levelError: levelError, isLevel: isLevel, grade: grade, fmtDeg: fmtDeg, fmtAngle: fmtAngle,
      dirOf: dirOf, between: between, sweep: sweep, pointAt: pointAt, dist: dist, nearest: nearest,
      rotateAbout: rotateAbout, fromHorizontal: fromHorizontal, closerArm: closerArm,
      defaultArms: defaultArms, normArms: normArms, normPrefs: normPrefs,
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =========================================================================
  // Panel UI
  // =========================================================================
  var Cade = window.Cade;
  Cade.loadCSS('level.css');

  var NAME = 'Level & Protractor', PANEL_ID = 'level-panel', TITLE = '📏 Level & Protractor', KEY = 'cade-level';
  var MODE_TABS = [
    ['surface', 'Surface', 'Phone flat: a bubble with the X and Y tilt'],
    ['edge', 'Edge', 'Phone standing on an edge: the angle from level'],
    ['incl', 'Incline', 'The angle of the phone’s edge, 0–90° and 0–360°'],
    ['prot', 'Protractor', 'Measure an angle by tilting, on camera or on the screen'],
  ];
  var SUB_TABS = [
    ['tilt', 'Tilt', 'Zero on one surface, then tilt onto the second'],
    ['cam', 'Camera', 'Two arms over the live camera or a photo'],
    ['screen', 'On screen', 'A dial for something laid on the screen'],
  ];
  var UNIT_OPTS = [['deg', '°', 'Degrees'], ['pct', '%', 'Percent grade'], ['ratio', '1:n', 'Rise : run']];
  var SMOOTH_OPTS = [['steady', 'Steady'], ['bal', 'Balanced'], ['quick', 'Quick']];
  var MODE_NAMES = { surface: 'Surface', edge: 'Edge', incl: 'Incline' };
  var GEAR_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.5-2-3.4-2.3.9a7.5 7.5 0 0 0-2.6-1.5L14 2.6h-4l-.5 2.4A7.5 7.5 0 0 0 6.9 6.5l-2.3-.9-2 3.4 2 1.5a7.6 7.6 0 0 0 0 3l-2 1.5 2 3.4 2.3-.9a7.5 7.5 0 0 0 2.6 1.5l.5 2.4h4l.5-2.4a7.5 7.5 0 0 0 2.6-1.5l2.3.9 2-3.4-2-1.5Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  var IS_IOS = /iP(hone|od|ad)/.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);

  var prefs = null, P = null, saveT = 0, granted = false;

  // ---- small utils ----------------------------------------------------------------------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 1800); } catch (e) {} }
  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  function isMin() { return !!(P && Cade.isMinimized && Cade.isMinimized(P.el)); }
  function asleep() { return !P || document.hidden || isMin(); }
  function armsMode() { return prefs.mode === 'prot' && prefs.sub !== 'tilt'; }
  function sensorMode() { return !armsMode(); }
  function kind() { return prefs.mode === 'prot' ? prefs.sub : prefs.mode; }
  function curAngle() {
    if (P && P.simAngle != null) return Model.screenAngle(P.simAngle);
    var o = window.screen && screen.orientation;
    if (o && typeof o.angle === 'number') return Model.screenAngle(o.angle);
    return Model.screenAngle(typeof window.orientation === 'number' ? window.orientation : 0);
  }

  // ---- prefs (device-only, debounced, flushed on pagehide) ------------------------------
  function loadPrefs() {
    var o = null;
    try { o = JSON.parse(Cade.store.get(KEY) || 'null'); } catch (e) {}
    prefs = Model.normPrefs(o);
  }
  function writePrefs() { clearTimeout(saveT); saveT = 0; try { Cade.store.set(KEY, JSON.stringify(prefs)); } catch (e) {} }
  function savePrefs() { clearTimeout(saveT); saveT = setTimeout(writePrefs, 400); }
  function flushPrefs() { if (saveT) writePrefs(); }

  // ---- theme colors for the canvas -------------------------------------------------------
  function readColors() {
    var cs = getComputedStyle(P.el);
    function v(n, d) { var x = cs.getPropertyValue(n).trim(); return x || d; }
    P.col = {
      text: v('--text', '#1c1917'), muted: v('--text-muted', '#78716c'), faint: v('--text-faint', '#a8a29e'),
      border: v('--border', '#e2e0dc'), surface: v('--surface', '#ffffff'), surface2: v('--surface-2', '#f5f5f4'),
      accent: v('--accent', '#0f9598'), ok: v('--success', '#16a34a'),
      a: v('--ws-teal-fg', '#0d9488'), b: v('--ws-purple-fg', '#7c3aed'), sky: v('--ws-blue-fg', '#0284c7'),
      dark: document.documentElement.getAttribute('data-theme') === 'dark',
    };
  }
  function rgba(c, a) {
    var m, r = 0, g = 0, b = 0;
    c = String(c || '').trim();
    if ((m = /^#([0-9a-f]{3})$/i.exec(c))) { r = parseInt(m[1][0] + m[1][0], 16); g = parseInt(m[1][1] + m[1][1], 16); b = parseInt(m[1][2] + m[1][2], 16); }
    else if ((m = /^#([0-9a-f]{6})/i.exec(c))) { r = parseInt(m[1].slice(0, 2), 16); g = parseInt(m[1].slice(2, 4), 16); b = parseInt(m[1].slice(4, 6), 16); }
    else if ((m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(c))) { r = +m[1]; g = +m[2]; b = +m[3]; }
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }

  // =========================================================================
  // Sensors
  // =========================================================================
  function canAsk() { var D = window.DeviceOrientationEvent; return !!D && typeof D.requestPermission === 'function'; }
  function touchy() { return (navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in window; }
  function setSensorState(st) {
    if (!P || P.sn.st === st) return;
    P.sn.st = st;
    renderNote();
    renderLine();
  }
  function startSensors() {
    if (!P || asleep() || !sensorMode()) return;
    if (P.sn.on) return;
    if (window.isSecureContext === false) { setSensorState('insecure'); return; }
    if (!('DeviceOrientationEvent' in window) && !('DeviceMotionEvent' in window)) { setSensorState(P.sn.up ? 'live' : 'none'); return; }
    // iOS sends nothing until asked (from a tap); elsewhere readings simply start.
    if (IS_IOS && canAsk() && !granted && !P.sn.up) { setSensorState('ask'); return; }
    attachSensors();
  }
  function attachSensors() {
    if (!P) return;
    if (!P.sn.on) {
      P.sn.on = true;
      window.addEventListener('deviceorientation', onOrient);
      window.addEventListener('devicemotion', onMotion);
    }
    if (P.sn.st !== 'live') setSensorState('wait');
    P.sn.fresh = false;
    clearTimeout(P.sn.timer);
    P.sn.timer = setTimeout(function () {
      if (!P || !P.sn.on || P.sn.fresh) return;
      // Silent: a touch device that may still need asking, or no sensor at all.
      setSensorState(P.sn.up ? 'live' : canAsk() && touchy() && !granted && !P.sn.asked ? 'ask' : 'none');
    }, 1600);
  }
  function detachSensors() {
    if (!P) return;
    clearTimeout(P.sn.timer);
    if (!P.sn.on) return;
    P.sn.on = false;
    window.removeEventListener('deviceorientation', onOrient);
    window.removeEventListener('devicemotion', onMotion);
  }
  function askPermission() {
    var D = window.DeviceOrientationEvent, M = window.DeviceMotionEvent, ps = [];
    if (!P) return;
    P.sn.asked = true;
    if (!canAsk()) { attachSensors(); return; }
    // Both asks start inside the same tap (iOS shows one prompt).
    try { ps.push(D.requestPermission()); } catch (e) { ps.push(Promise.reject(e)); }
    if (M && typeof M.requestPermission === 'function') { try { ps.push(M.requestPermission().catch(function () { return 'denied'; })); } catch (e) {} }
    setSensorState('wait');
    Promise.all(ps).then(function (r) {
      if (!P) return;
      if (r[0] === 'denied') { setSensorState('denied'); return; }
      if (r[0] === 'granted') granted = true;
      attachSensors();
    }, function () { if (P) setSensorState('denied'); });
  }
  function onOrient(e) {
    if (!P || e.beta == null || e.gamma == null) return;
    var u = Model.upFromOrientation(e.beta, e.gamma);
    if (!u) return;
    P.sn.lastO = now();
    P.sn.oUp = u;
    feed(u, e.timeStamp);
  }
  function onMotion(e) {
    if (!P) return;
    var g = e.accelerationIncludingGravity;
    if (!g || g.x == null || g.y == null || g.z == null) return;
    var raw = Model.upFromMotion(g.x, g.y, g.z, 1);
    if (!raw) return;
    var t = now();
    if (P.sn.lastO && t - P.sn.lastO < 600) {
      // Orientation is flowing: just learn which way this browser reports gravity.
      if (P.sn.oUp) { var d = Model.dot3(raw, P.sn.oUp); if (Math.abs(d) > 0.8) P.sn.msign = d < 0 ? -1 : 1; }
      return;
    }
    feed([raw[0] * P.sn.msign, raw[1] * P.sn.msign, raw[2] * P.sn.msign], e.timeStamp);
  }
  function feed(u, ts) {
    var sn = P.sn, t = typeof ts === 'number' && ts > 0 ? ts : now();
    var dt = sn.t ? (t - sn.t) / 1000 : 0;
    if (dt < 0 || dt > 1) dt = 0.05;
    sn.t = t;
    sn.raw = u;
    sn.up = Model.smoothUp(sn.up, u, dt, P.instant ? 0 : Model.SMOOTH[prefs.smooth]);
    sn.fresh = true;
    if (sn.st !== 'live') setSensorState('live');
    requestDraw();
  }

  // =========================================================================
  // Readings
  // =========================================================================
  function liveReading() {
    var m = prefs.mode, up = P.sn.up;
    if (armsMode()) return armsReading();
    if (!up) return null;
    if (m === 'prot') return { kind: 'tilt', angle: prefs.ref ? Model.relAngle(prefs.ref, up) : 0, set: !!prefs.ref };
    var us = Model.toScreen(Model.applyCal(up, prefs.cal[m]), curAngle()), rd;
    if (m === 'surface') rd = Model.surface(us);
    else if (m === 'edge') rd = Model.edge(us);
    else rd = Model.incline(us);
    rd.kind = m;
    rd.us = us;
    return rd;
  }
  function reading() { return P.held || liveReading(); }

  // ---- arms geometry (stage pixels) ----
  function dialR() { return Math.max(48, Math.min(P.w, P.h) * 0.42); }
  function armsGeom() {
    var A = prefs.arms[prefs.sub], v = { x: A.v.x * P.w, y: A.v.y * P.h };
    if (prefs.sub === 'screen') { var R = dialR(); return { v: v, a: Model.pointAt(v, A.a, R), b: Model.pointAt(v, A.b, R), R: R }; }
    return { v: v, a: { x: A.a.x * P.w, y: A.a.y * P.h }, b: { x: A.b.x * P.w, y: A.b.y * P.h } };
  }
  function armsReading() {
    if (!P.w) return null;
    var g = armsGeom();
    return { kind: prefs.sub, angle: Model.between(g.v, g.a, g.b), da: Model.dirOf(g.v, g.a), db: Model.dirOf(g.v, g.b), g: g };
  }

  // =========================================================================
  // Drawing
  // =========================================================================
  function requestDraw() {
    if (P && !P.raf && !asleep()) P.raf = requestAnimationFrame(frame);
  }
  function frame() {
    if (!P) return;
    P.raf = 0;
    if (asleep()) return;
    var rd = reading();
    draw(rd);
    var t = now();
    if (t - P.txtT >= 90 || P.txtDirty) { P.txtT = t; P.txtDirty = false; renderValues(rd); }
    else if (!P.raf) P.raf = requestAnimationFrame(frame);   // pick up the throttled text next frame
    feedback(rd);
  }
  function resize() {
    if (!P) return;
    var w = Math.max(1, P.stage.clientWidth), h = Math.max(1, P.stage.clientHeight), dpr = Math.min(3, window.devicePixelRatio || 1);
    if (w === P.w && h === P.h && dpr === P.dpr) return;
    P.w = w; P.h = h; P.dpr = dpr;
    P.cv.width = Math.round(w * dpr); P.cv.height = Math.round(h * dpr);
    P.txtDirty = true;
    requestDraw();
  }
  function draw(rd) {
    var c = P.cx, w = P.w, h = P.h;
    if (!c || !w) return;
    c.setTransform(P.dpr, 0, 0, P.dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    var k = kind();
    if (k === 'surface') drawSurface(c, rd, w, h, false);
    else if (k === 'edge') drawEdge(c, rd, w, h);
    else if (k === 'incl') drawIncline(c, rd, w, h);
    else if (k === 'tilt') drawGauge(c, rd, w, h);
    else drawArms(c, rd, w, h);
  }
  function circle(c, x, y, r) { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, Math.PI * 2); }
  function rrect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.arcTo(x + w, y, x + w, y + r, r); c.lineTo(x + w, y + h - r);
    c.arcTo(x + w, y + h, x + w - r, y + h, r); c.lineTo(x + r, y + h); c.arcTo(x, y + h, x, y + h - r, r);
    c.lineTo(x, y + r); c.arcTo(x, y, x + r, y, r); c.closePath();
  }
  function label(c, s, x, y, size, color, align, weight) {
    c.font = (weight || 600) + ' ' + size + 'px ' + (P.font || 'system-ui, sans-serif');
    c.fillStyle = color; c.textAlign = align || 'center'; c.textBaseline = 'middle';
    c.fillText(s, x, y);
  }
  function levelInk() { return P.level ? P.col.ok : P.col.accent; }

  // Surface: a dish with a bullseye ring at ±0.5°, guide rings and the bubble.
  function drawSurface(c, rd, w, h, inset) {
    var C = P.col, cx = w / 2, cy = h / 2, R = Math.max(40, Math.min(w, h) / 2 - 12), br = Math.max(14, Math.round(R * 0.13)), travel = R - br - 3;
    var live = !!rd && !(rd.faceDown && !inset);
    c.fillStyle = C.surface; circle(c, cx, cy, R); c.fill();
    c.lineWidth = 1; c.strokeStyle = C.border; c.stroke();
    // crosshair
    c.strokeStyle = rgba(C.muted, 0.22); c.beginPath();
    c.moveTo(cx - R + 6, cy); c.lineTo(cx + R - 6, cy); c.moveTo(cx, cy - R + 6); c.lineTo(cx, cy + R - 6); c.stroke();
    // guide rings (bubble-center positions) with labels
    [2, 5, 15].forEach(function (d) {
      var r = Model.bubble(d, 0)[0] * travel;
      c.setLineDash([2, 4]); c.strokeStyle = rgba(C.muted, 0.35); circle(c, cx, cy, r); c.stroke(); c.setLineDash([]);
      label(c, d + '°', cx + r * 0.7071 + 2, cy - r * 0.7071 - 2, 9, rgba(C.muted, 0.8), 'left', 600);
    });
    // the target: the bubble sits fully inside this ring when within ±0.5°
    var tr = Model.bubble(Model.LEVEL_ON, 0)[0] * travel + br + 2;
    c.lineWidth = 1.5; c.strokeStyle = P.level ? C.ok : rgba(C.text, 0.55); circle(c, cx, cy, tr); c.stroke();
    // bubble
    var bp = live ? Model.bubble(rd.x, rd.y) : [0, 0], bx = cx + bp[0] * travel, by = cy - bp[1] * travel, ink = live ? levelInk() : C.faint;
    c.fillStyle = rgba(ink, live ? 0.24 : 0.14); circle(c, bx, by, br); c.fill();
    c.lineWidth = 2; c.strokeStyle = ink; c.stroke();
    c.fillStyle = rgba('#ffffff', C.dark ? 0.25 : 0.7); circle(c, bx - br * 0.35, by - br * 0.38, br * 0.26); c.fill();
  }

  // Edge: a tube along whichever edge is down, turned so it reads level in the world.
  function drawEdge(c, rd, w, h) {
    var C = P.col, live = !!rd && rd.h >= 0.5, q = live ? rd.quad : 0;
    var along = q % 2 ? h : w, across = q % 2 ? w : h;
    var L = Math.max(120, Math.min(along - 28, 560)), T = Math.max(40, Math.min(64, across * 0.26)), bw = T * 1.7, travel = L / 2 - bw / 2 - 4;
    c.save(); c.translate(w / 2, h / 2); c.rotate(q * Math.PI / 2);
    rrect(c, -L / 2, -T / 2, L, T, T / 2); c.fillStyle = C.surface; c.fill(); c.lineWidth = 1; c.strokeStyle = C.border; c.stroke();
    // ticks at 1°, 2°, 5°, 10°, 30° each side (bubble-center positions)
    c.strokeStyle = rgba(C.muted, 0.45); c.lineWidth = 1;
    var lastX = -1e9;
    [1, 2, 5, 10, 30].forEach(function (d) {
      var x = Model.tube(d) * travel, s = d >= 10 ? 0.22 : 0.3;
      [-1, 1].forEach(function (sg) { c.beginPath(); c.moveTo(sg * x, -T / 2 + 4); c.lineTo(sg * x, -T / 2 + 4 + T * s); c.moveTo(sg * x, T / 2 - 4); c.lineTo(sg * x, T / 2 - 4 - T * s); c.stroke(); });
      if (x - lastX < 24) return;   // too close to the previous label
      lastX = x;
      label(c, d + '°', x, T / 2 + 10, 9, rgba(C.muted, 0.85));
      label(c, d + '°', -x, T / 2 + 10, 9, rgba(C.muted, 0.85));
    });
    // the target window: the bubble fits between these when within ±0.5°
    var gx = Model.tube(Model.LEVEL_ON) * travel + bw / 2 + 2;
    c.lineWidth = 1.5; c.strokeStyle = P.level ? C.ok : rgba(C.text, 0.55);
    [-1, 1].forEach(function (sg) { c.beginPath(); c.moveTo(sg * gx, -T / 2 + 2); c.lineTo(sg * gx, T / 2 - 2); c.stroke(); });
    var bx = live ? Model.tube(rd.angle) * travel : 0, ink = live ? levelInk() : C.faint;
    rrect(c, bx - bw / 2, -T / 2 + 5, bw, T - 10, (T - 10) / 2);
    c.fillStyle = rgba(ink, live ? 0.24 : 0.14); c.fill(); c.lineWidth = 2; c.strokeStyle = ink; c.stroke();
    c.fillStyle = rgba('#ffffff', C.dark ? 0.25 : 0.7); rrect(c, bx - bw / 2 + 8, -T / 2 + 9, bw * 0.45, 5, 2.5); c.fill();
    c.restore();
  }

  // Incline: a dial fixed to the phone; the ground half and the horizon stay with the world.
  function drawIncline(c, rd, w, h) {
    if (rd && rd.flat) { drawSurface(c, Model.surface(rd.us), w, h, true); return; }
    var C = P.col, cx = w / 2, cy = h / 2, R = Math.max(40, Math.min(w, h) / 2 - 14), i;
    c.fillStyle = C.surface; circle(c, cx, cy, R); c.fill();
    var ux = 0, uy = -1;  // world up in canvas coordinates
    if (rd) { var m = Math.sqrt(rd.us[0] * rd.us[0] + rd.us[1] * rd.us[1]) || 1; ux = rd.us[0] / m; uy = -rd.us[1] / m; }
    var up = Math.atan2(uy, ux);
    // the ground half (tinted), then the horizon line
    c.save(); circle(c, cx, cy, R); c.clip();
    c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R + 2, up + Math.PI / 2, up + Math.PI * 1.5); c.closePath();
    c.fillStyle = rgba(rd ? levelInk() : C.faint, 0.12); c.fill();
    c.restore();
    var hx = -uy, hy = ux;
    c.lineWidth = 2; c.strokeStyle = rd ? levelInk() : C.faint;
    c.beginPath(); c.moveTo(cx - hx * R, cy - hy * R); c.lineTo(cx + hx * R, cy + hy * R); c.stroke();
    // dial ticks fixed to the screen: the value d sits where "down" points after turning d°
    c.lineWidth = 1;
    for (i = 0; i < 360; i += 5) {
      var a = i * Math.PI / 180, dx = -Math.sin(a), dy = Math.cos(a), big = i % 30 === 0;
      c.strokeStyle = rgba(C.muted, big ? 0.7 : 0.35);
      c.beginPath(); c.moveTo(cx + dx * R, cy + dy * R); c.lineTo(cx + dx * (R - (big ? 10 : 5)), cy + dy * (R - (big ? 10 : 5))); c.stroke();
      if (i % 90 === 0) label(c, i + '°', cx + dx * (R - 22), cy + dy * (R - 22), 10, C.muted);
    }
    c.lineWidth = 1; c.strokeStyle = C.border; circle(c, cx, cy, R); c.stroke();
    // the screen's own horizontal (the bottom edge's direction)
    c.setLineDash([4, 4]); c.strokeStyle = rgba(C.text, 0.35);
    c.beginPath(); c.moveTo(cx - R * 0.55, cy); c.lineTo(cx + R * 0.55, cy); c.stroke(); c.setLineDash([]);
    // plumb pointer on the rim
    var px = cx - ux * (R - 2), py = cy - uy * (R - 2), nx = -uy, ny = ux;
    c.fillStyle = rd ? levelInk() : C.faint;
    c.beginPath(); c.moveTo(px, py); c.lineTo(px + ux * 14 + nx * 7, py + uy * 14 + ny * 7); c.lineTo(px + ux * 14 - nx * 7, py + uy * 14 - ny * 7); c.closePath(); c.fill();
    circle(c, cx, cy, 3); c.fill();
  }

  // Tilt protractor: a half dial 0–180 with the needle at the angle from the zero placement.
  function drawGauge(c, rd, w, h) {
    var C = P.col, R = Math.max(50, Math.min(w / 2 - 18, h - 50)), cx = w / 2, cy = Math.min(h - 22, h / 2 + R / 2), i;
    var set = !!(rd && rd.set), ang = set ? Model.clamp(rd.angle, 0, 180) : 0, ink = set ? levelInk() : C.faint;
    c.fillStyle = C.surface; c.beginPath(); c.arc(cx, cy, R, Math.PI, 0); c.closePath(); c.fill();
    c.lineWidth = 1; c.strokeStyle = C.border; c.stroke();
    if (set && ang > 0.05) {
      c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R * 0.62, -0, -ang * Math.PI / 180, true); c.closePath();
      c.fillStyle = rgba(ink, 0.16); c.fill();
    }
    for (i = 0; i <= 180; i += 5) {
      var a = i * Math.PI / 180, dx = Math.cos(a), dy = -Math.sin(a), big = i % 30 === 0, mid = i % 10 === 0;
      c.strokeStyle = rgba(C.muted, big ? 0.75 : 0.4); c.lineWidth = 1;
      var r0 = R - (big ? 12 : mid ? 8 : 5);
      c.beginPath(); c.moveTo(cx + dx * R, cy + dy * R); c.lineTo(cx + dx * r0, cy + dy * r0); c.stroke();
      if (big) label(c, String(i), cx + dx * (R - 24), cy + dy * (R - 24), 10, C.muted);
    }
    c.strokeStyle = rgba(C.muted, 0.5); c.beginPath(); c.moveTo(cx - R, cy); c.lineTo(cx + R, cy); c.stroke();
    var na = ang * Math.PI / 180;
    c.lineWidth = 3; c.lineCap = 'round'; c.strokeStyle = ink;
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(na) * (R - 6), cy - Math.sin(na) * (R - 6)); c.stroke();
    c.lineCap = 'butt'; c.fillStyle = ink; circle(c, cx, cy, 5); c.fill();
  }

  // Camera / on-screen protractor: two arms from a vertex, an arc, handles.
  function drawArms(c, rd, w, h) {
    if (!rd) return;
    var C = P.col, g = rd.g, scr = prefs.sub === 'screen', overImage = !scr && (P.cam.st === 'live' || !!P.cam.photo);
    var i, held = !!P.held;
    if (scr) {
      // the dial
      var R = g.R;
      c.fillStyle = rgba(C.surface, 0.9); circle(c, g.v.x, g.v.y, R + 2); c.fill();
      c.lineWidth = 1; c.strokeStyle = C.border; c.stroke();
      for (i = 0; i < 360; i++) {
        var a = i * Math.PI / 180, big = i % 10 === 0, mid = i % 5 === 0;
        if (!mid && R < 110) continue;
        var r0 = R - (big ? 13 : mid ? 8 : 4);
        c.strokeStyle = rgba(C.muted, big ? 0.75 : mid ? 0.5 : 0.3);
        c.beginPath(); c.moveTo(g.v.x + Math.cos(a) * R, g.v.y - Math.sin(a) * R); c.lineTo(g.v.x + Math.cos(a) * r0, g.v.y - Math.sin(a) * r0); c.stroke();
        if (i % 30 === 0) label(c, String(i), g.v.x + Math.cos(a) * (R - 24), g.v.y - Math.sin(a) * (R - 24), 10, C.muted);
      }
    } else if (!overImage) {
      // no image: a quiet grid, so the arms have something to sit on
      c.strokeStyle = rgba(C.muted, 0.12); c.lineWidth = 1; c.beginPath();
      for (i = 24; i < w; i += 24) { c.moveTo(i + 0.5, 0); c.lineTo(i + 0.5, h); }
      for (i = 24; i < h; i += 24) { c.moveTo(0, i + 0.5); c.lineTo(w, i + 0.5); }
      c.stroke();
    }
    // the arc between the arms (the smaller angle)
    var da = rd.da * Math.PI / 180, sw = Model.norm180(rd.db - rd.da) * Math.PI / 180;
    var ar = Math.max(22, Math.min(56, Math.min(Model.dist(g.v, g.a), Model.dist(g.v, g.b)) * 0.4));
    c.beginPath(); c.moveTo(g.v.x, g.v.y); c.arc(g.v.x, g.v.y, ar, -da, -(da + sw), sw > 0); c.closePath();
    c.fillStyle = rgba(C.accent, overImage ? 0.32 : 0.16); c.fill();
    // the arms
    function arm(p, col) {
      if (overImage) { c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.moveTo(g.v.x, g.v.y); c.lineTo(p.x, p.y); c.stroke(); }
      c.lineWidth = 2.5; c.strokeStyle = overImage ? '#ffffff' : col; c.beginPath(); c.moveTo(g.v.x, g.v.y); c.lineTo(p.x, p.y); c.stroke();
    }
    arm(g.a, C.a); arm(g.b, C.b);
    // the angle label on the bisector
    var mid = da + sw / 2, lr = ar + 22, lx = g.v.x + Math.cos(mid) * lr, ly = g.v.y - Math.sin(mid) * lr, txt = Model.fmtDeg(rd.angle);
    c.font = '700 13px ' + (P.font || 'system-ui, sans-serif');
    var tw = c.measureText(txt).width + 12;
    rrect(c, lx - tw / 2, ly - 11, tw, 22, 11); c.fillStyle = overImage ? 'rgba(0,0,0,0.6)' : C.surface; c.fill();
    if (!overImage) { c.lineWidth = 1; c.strokeStyle = C.border; c.stroke(); }
    label(c, txt, lx, ly + 0.5, 13, overImage ? '#ffffff' : C.text, 'center', 700);
    // handles
    function handle(p, col, on, r) {
      if (held) return;
      c.fillStyle = rgba(col, on ? 0.34 : 0.2); circle(c, p.x, p.y, r + 7); c.fill();
      c.fillStyle = col; circle(c, p.x, p.y, r); c.fill();
      c.lineWidth = 2; c.strokeStyle = overImage ? '#ffffff' : C.surface; c.stroke();
    }
    handle(g.a, C.a, P.active === 'a', 8);
    handle(g.b, C.b, P.active === 'b', 8);
    handle(g.v, overImage ? '#222222' : C.text, false, 6);
  }

  // =========================================================================
  // Text: readouts, the hint line, the stage note, the status line
  // =========================================================================
  function cellsFor() {
    var k = kind();
    if (k === 'surface') return [['x', 'X tilt', 'The slope along the screen’s width (+ = right side high)'], ['y', 'Y tilt', 'The slope along the screen’s height (+ = top high)']];
    if (k === 'edge') return [['a', 'From level', 'The slope of the edge the phone stands on (+ = right end high)']];
    if (k === 'incl') return [['e', 'Edge angle', 'The bottom edge’s angle to horizontal, 0–90°'], ['r', 'Rotation', 'How far the phone is turned from upright, counter-clockwise, 0–360°']];
    if (k === 'tilt') return [['t', 'Angle', 'The angle between the zero placement and now'], ['s', 'Supplement', '180° minus the angle']];
    return [['t', 'Angle', 'The angle between the two arms'], ['s', 'Reflex', '360° minus the angle']];
  }
  function buildReadouts() {
    P.cells = {};
    P.read.innerHTML = cellsFor().map(function (c, i) {
      return '<div class="lv-cell' + (i === 0 || kind() === 'surface' ? ' k' : '') + '" data-k="' + c[0] + '" title="' + esc(c[2]) + '"><span class="lv-lbl">' + esc(c[1]) + '</span><span class="lv-val">–</span></div>';
    }).join('');
    P.read.classList.toggle('one', cellsFor().length === 1);
    [].forEach.call(P.read.querySelectorAll('.lv-cell'), function (el) { P.cells[el.getAttribute('data-k')] = el.querySelector('.lv-val'); });
    P.txtDirty = true;
  }
  function setText(el, s) { if (el && el.textContent !== s) el.textContent = s; }
  function valueTexts(rd) {
    var u = prefs.unit, k = kind(), o = {}, D = Model.fmtDeg, A = Model.fmtAngle;
    if (!rd) return o;
    if (k === 'surface') { if (!rd.faceDown) { o.x = A(rd.x, u, true); o.y = A(rd.y, u, true); } }
    else if (k === 'edge') { if (rd.h >= 0.5) o.a = A(rd.angle, u, true); }
    else if (k === 'incl') {
      if (rd.flat) o.e = A(rd.slope, u);
      else { o.e = A(rd.edge, u); o.r = D(rd.rot); }
    } else if (k === 'tilt') { if (rd.set) { o.t = D(rd.angle); o.s = D(180 - rd.angle); } }
    else { o.t = D(rd.angle); o.s = D(360 - rd.angle); }
    return o;
  }
  function hintText(rd) {
    var k = kind(), D = Model.fmtDeg, A = Model.fmtAngle, u = prefs.unit;
    if (armsMode()) {
      if (!rd) return '';
      return 'Arm A ' + D(Model.fromHorizontal(rd.da)) + ' · arm B ' + D(Model.fromHorizontal(rd.db)) + ' from horizontal';
    }
    if (P.sn.st !== 'live' && !P.held) return P.sn.st === 'wait' ? 'Waiting for the tilt sensor…' : '';
    if (!rd) return '';
    if (k === 'surface') return rd.faceDown ? 'Face down — turn the phone over' : rd.total > 35 ? 'Lay the phone flat — or try Edge' : 'Total tilt ' + D(rd.total);
    if (k === 'edge') return rd.h < 0.5 ? 'Stand the phone on one of its edges' : 'Screen ' + D(rd.offVert) + ' off vertical' + (Math.abs(rd.angle) > 30 ? ' · steeper than 30°? try Incline' : '');
    if (k === 'incl') return rd.flat ? 'Lying flat: showing the slope of the surface' : 'Side edge ' + A(rd.side, u) + ' · screen ' + D(rd.offVert) + ' off vertical';
    if (k === 'tilt') return rd.set ? 'Now move it onto the second surface' : 'Put the phone on the first surface, then tap Set zero';
    return '';
  }
  function renderValues(rd) {
    var o = valueTexts(rd);
    Object.keys(P.cells).forEach(function (k) {
      var el = P.cells[k];
      setText(el, o[k] || '–');
      if (el.classList.contains('empty') !== !o[k]) el.classList.toggle('empty', !o[k]);
    });
    var off = sensorMode() && !P.held && P.sn.st !== 'live';
    if (P.root.classList.contains('lv-off') !== off) P.root.classList.toggle('lv-off', off);
    setText(P.line, (P.held ? 'Held · tap the reading or press Space to release' : hintText(rd)) || ' ');
  }
  function renderLine() { if (!P) return; P.txtDirty = true; requestDraw(); }

  var NOTES = {
    ask: ['Use the tilt sensors', 'Your browser asks before sharing the phone’s motion sensors. Readings stay on this device.', '<button type="button" class="lv-btn primary" data-act="allow">Allow motion sensors</button>'],
    none: ['No tilt sensor here', 'The level, edge, incline and tilt modes need a phone or tablet with motion sensors. The camera and on-screen protractors work here with the mouse.', '<button type="button" class="lv-btn" data-act="go-screen">On-screen protractor</button><button type="button" class="lv-btn" data-act="go-cam">Camera protractor</button>'],
    denied: ['Motion access is off', 'Allow motion and orientation access for this site in the browser’s settings, then try again.', '<button type="button" class="lv-btn" data-act="allow">Try again</button>'],
    insecure: ['Sensors need a secure page', 'Open Cade.txt over https to use the tilt sensors. The camera and on-screen protractors work here.', '<button type="button" class="lv-btn" data-act="go-screen">On-screen protractor</button>'],
    'cam-idle': ['Measure on camera', 'Point the rear camera at an angle, then drag the arms onto its sides. Nothing is recorded or sent.', '<button type="button" class="lv-btn primary" data-act="cam-start">Start camera</button><button type="button" class="lv-btn" data-act="photo">Use a photo</button>'],
    'cam-wait': ['', 'Starting the camera…', ''],
    'cam-err': ['Camera unavailable', '', '<button type="button" class="lv-btn" data-act="cam-start">Try again</button><button type="button" class="lv-btn" data-act="photo">Use a photo</button>'],
  };
  function noteKey() {
    if (prefs.mode === 'prot' && prefs.sub === 'screen') return '';
    if (prefs.mode === 'prot' && prefs.sub === 'cam') {
      if (P.cam.photo || P.cam.st === 'live') return '';
      return P.cam.st === 'starting' ? 'cam-wait' : P.cam.st === 'error' ? 'cam-err' : 'cam-idle';
    }
    var st = P.sn.st;
    return st === 'live' || st === 'wait' || st === 'off' ? '' : st;
  }
  function renderNote() {
    if (!P) return;
    var k = noteKey(), key = k + '|' + (k === 'cam-err' ? P.cam.err : '');
    if (key === P.noteKey) return;
    P.noteKey = key;
    if (!k) { P.note.hidden = true; P.note.innerHTML = ''; return; }
    var n = NOTES[k], msg = k === 'cam-err' ? P.cam.err : n[1];
    P.note.className = 'lv-note' + (k.indexOf('cam') === 0 ? ' dark' : '');
    P.note.innerHTML = (n[0] ? '<b class="lv-note-t">' + esc(n[0]) + '</b>' : '') + '<span class="lv-note-m">' + esc(msg) + '</span>' + (n[2] ? '<span class="lv-note-b">' + n[2] + '</span>' : '');
    P.note.hidden = false;
  }
  function seg(act, opts, cur, cls) {
    return '<div class="lv-seg' + (cls ? ' ' + cls : '') + '" role="group">' + opts.map(function (o) {
      return '<button type="button" data-act="' + act + '" data-v="' + esc(o[0]) + '" class="' + (cur === o[0] ? 'on' : '') + '" aria-pressed="' + (cur === o[0]) + '"' + (o[2] ? ' title="' + esc(o[2]) + '"' : '') + '>' + esc(o[1]) + '</button>';
    }).join('') + '</div>';
  }
  function btn(act, text, title, extra, attrs) {
    return '<button type="button" class="lv-btn' + (extra || '') + '" data-act="' + act + '"' + (title ? ' title="' + esc(title) + '"' : '') + (attrs || '') + '>' + text + '</button>';
  }
  function renderBar() {
    var k = kind(), h = '', held = !!P.held;
    var holdB = btn('hold', held ? '▶ Release' : '❚❚ Hold', 'Freeze the reading (Space)', held ? ' on' : '');
    if (k === 'surface' || k === 'edge' || k === 'incl') {
      h = holdB + btn('zero', '⌖ Zero', 'Take this position as level for ' + MODE_NAMES[k]) + seg('unit', UNIT_OPTS, prefs.unit, 'units');
    } else if (k === 'tilt') {
      h = holdB + btn('ref', '⌖ Set zero', 'Take this placement as 0°');
    } else if (k === 'cam') {
      h = btn('hold', held ? '▶ Live' : '❚❚ Freeze', 'Freeze the picture and arms (Space)', held ? ' on' : '') +
        (P.cam.photo ? btn('photo-clear', '✕ Photo', 'Back to the camera') : btn('photo', '🖼 Photo', 'Measure on a photo instead')) +
        (P.cam.st === 'live' ? btn('cam-stop', '◼ Stop', 'Turn the camera off') : '') +
        btn('arms-reset', '↺ Arms', 'Put the arms back');
    } else {
      h = holdB + btn('arms-reset', '↺ Arms', 'Put the arms back');
    }
    P.bar.innerHTML = h;
    renderStatus();
  }
  function renderStatus() {
    var k = kind(), h = '';
    if ((k === 'surface' || k === 'edge' || k === 'incl') && prefs.cal[k]) {
      h = '<span class="lv-chip ok">Zeroed · ' + Model.fmtDeg(Model.rotDeg(prefs.cal[k]), false, 1) + ' correction</span>' + btn('zero-reset', 'Reset', 'Forget this mode’s zero', ' quiet');
    } else if (k === 'tilt' && prefs.ref) {
      h = '<span class="lv-chip ok">Zero set</span>' + btn('ref-clear', 'Clear', 'Forget the zero placement', ' quiet');
    }
    P.status.innerHTML = h;
    P.status.hidden = !h;
  }
  function renderTabs() {
    [].forEach.call(P.tabs.querySelectorAll('button'), function (b) { var on = b.getAttribute('data-v') === prefs.mode; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
    [].forEach.call(P.subs.querySelectorAll('button'), function (b) { var on = b.getAttribute('data-v') === prefs.sub; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
    P.subs.hidden = prefs.mode !== 'prot';
  }

  // =========================================================================
  // Feedback: haptic tick, color cue, optional sound
  // =========================================================================
  function feedback(rd) {
    var on = false;
    if (rd && !P.held && sensorMode() && P.sn.st === 'live') on = Model.isLevel(P.level, Model.levelError(kind(), rd));
    if (on === P.level) return;
    P.level = on;
    P.root.classList.toggle('lv-ok', on);
    if (on) {
      var t = now();
      if (t - P.tickT > 350) {
        P.tickT = t;
        if (prefs.haptic) { try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) {} }
        if (prefs.sound) beep();
      }
    }
    requestDraw();
  }
  function audioCtx() {
    if (P.audio) return P.audio;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { P.audio = new AC(); } catch (e) { P.audio = null; }
    return P.audio;
  }
  function beep() {
    var a = audioCtx();
    if (!a) return;
    try {
      if (a.state === 'suspended') a.resume();
      var o = a.createOscillator(), g = a.createGain(), t = a.currentTime + 0.005;
      o.type = 'sine'; o.frequency.value = 1320;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + 0.1);
    } catch (e) {}
  }

  // =========================================================================
  // Hold, zero, reference
  // =========================================================================
  function toggleHold() {
    if (!P) return;
    if (P.held) {
      P.held = null;
      if (prefs.sub === 'cam' && armsMode() && P.cam.st === 'live') { try { var r = P.video.play(); if (r && r.catch) r.catch(function () {}); } catch (e) {} }
    } else {
      var rd = liveReading();
      if (!rd) { toast(sensorMode() ? 'Nothing to hold yet' : 'Nothing to hold', 'info', 1400); return; }
      P.held = rd;
      if (prefs.sub === 'cam' && armsMode()) { try { P.video.pause(); } catch (e) {} }
      try { if (prefs.haptic && navigator.vibrate) navigator.vibrate(8); } catch (e) {}
    }
    P.badge.hidden = !P.held;
    P.root.classList.toggle('lv-held', !!P.held);
    renderBar();
    P.txtDirty = true;
    requestDraw();
  }
  function release() { if (P && P.held) toggleHold(); }
  function zero() {
    var k = kind();
    if (!P.sn.up) { toast('No tilt reading yet', 'error', 1600); return; }
    var r = Model.calibrate(k, P.sn.up, curAngle());
    if (!r) { toast('Stand the phone on an edge first', 'error', 1800); return; }
    release();
    prefs.cal[k] = r;
    savePrefs();
    renderStatus();
    toast(MODE_NAMES[k] + ' zeroed (' + Model.fmtDeg(Model.rotDeg(r)) + ' correction)', 'success', 1800);
    P.txtDirty = true; requestDraw();
  }
  function zeroReset(k) {
    k = k || kind();
    if (!prefs.cal[k]) return;
    delete prefs.cal[k];
    savePrefs();
    renderStatus();
    if (P.sheet && !P.sheet.hidden) renderSheet();
    toast(MODE_NAMES[k] + ' zero reset', 'info', 1400);
    P.txtDirty = true; requestDraw();
  }
  function setRef() {
    if (!P.sn.up) { toast('No tilt reading yet', 'error', 1600); return; }
    release();
    prefs.ref = P.sn.up.slice();
    savePrefs();
    renderStatus();
    toast('Zero set — now move to the second surface', 'success', 1800);
    P.txtDirty = true; requestDraw();
  }
  function clearRef() { prefs.ref = null; savePrefs(); renderStatus(); P.txtDirty = true; requestDraw(); }

  // =========================================================================
  // Camera and photo
  // =========================================================================
  function startCamera() {
    if (!P || P.cam.st === 'starting' || P.cam.st === 'live') return;
    var md = navigator.mediaDevices;
    if (!md || !md.getUserMedia) { camError('This browser can’t use the camera here — use a photo instead.'); return; }
    P.cam.st = 'starting'; P.cam.want = true;
    renderNote();
    var tok = P.cam.tok = (P.cam.tok || 0) + 1;
    md.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }).then(function (stream) {
      if (!P || tok !== P.cam.tok || !(prefs.mode === 'prot' && prefs.sub === 'cam') || asleep() || P.cam.photo) { stopTracks(stream); if (P && tok === P.cam.tok) { P.cam.st = 'idle'; renderNote(); } return; }
      P.cam.stream = stream; P.cam.st = 'live';
      P.video.srcObject = stream; P.video.hidden = false;
      try { var r = P.video.play(); if (r && r.catch) r.catch(function () {}); } catch (e) {}
      renderNote(); renderBar(); requestDraw();
    }, function (err) {
      if (!P || tok !== P.cam.tok) return;
      var n = err && err.name;
      camError(n === 'NotAllowedError' || n === 'SecurityError' ? 'Camera access was declined. Allow it for this site, or use a photo.'
        : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'No camera found — use a photo instead.'
          : n === 'NotReadableError' ? 'The camera is busy in another app.' : 'The camera didn’t start.');
    });
  }
  function camError(msg) { P.cam.st = 'error'; P.cam.err = msg; P.cam.want = false; renderNote(); renderBar(); }
  function stopTracks(s) { try { s.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} }
  function stopCamera(keepWant) {
    if (!P) return;
    P.cam.tok = (P.cam.tok || 0) + 1;
    if (P.cam.stream) stopTracks(P.cam.stream);
    P.cam.stream = null;
    try { P.video.pause(); } catch (e) {}
    P.video.srcObject = null; P.video.hidden = true;
    if (P.cam.st !== 'error') P.cam.st = 'idle';
    if (!keepWant) P.cam.want = false;
  }
  function pickPhoto() { if (P) { P.file.value = ''; P.file.click(); } }
  function onFile() {
    var f = P.file.files && P.file.files[0];
    if (!f) return;
    if (!/^image\//.test(f.type || 'image/')) { toast('That isn’t an image', 'error', 1600); return; }
    clearPhoto(true);
    stopCamera();
    P.cam.photo = URL.createObjectURL(f);
    P.photo.src = P.cam.photo; P.photo.hidden = false;
    release();
    if (prefs.mode !== 'prot' || prefs.sub !== 'cam') setMode('prot', 'cam');
    renderNote(); renderBar(); requestDraw();
  }
  function clearPhoto(quiet) {
    if (!P || !P.cam.photo) return;
    try { URL.revokeObjectURL(P.cam.photo); } catch (e) {}
    P.cam.photo = null; P.photo.hidden = true; P.photo.removeAttribute('src');
    if (!quiet) { release(); renderNote(); renderBar(); requestDraw(); }
  }

  // =========================================================================
  // Arms: drag, keys
  // =========================================================================
  function localPt(e) { var r = P.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function onStageDown(e) {
    if (!P || (e.button && e.button !== 0)) return;
    if (e.target !== P.cv) return;
    try { P.stage.focus({ preventScroll: true }); } catch (x) {}
    if (!armsMode()) { P.tapDown = { x: e.clientX, y: e.clientY, t: now() }; return; }
    if (P.held) return;
    e.preventDefault();
    var pt = localPt(e), g = armsGeom(), scr = prefs.sub === 'screen';
    var idx = Model.nearest([g.v, g.a, g.b], pt.x, pt.y, e.pointerType === 'mouse' ? 18 : 30), k;
    if (idx === 0) k = 'v';
    else if (idx > 0) k = idx === 1 ? 'a' : 'b';
    else if (scr) k = Model.dist(g.v, pt) < 24 ? 'v' : (Model.closerArm(g.v, g.a, g.b, pt) ? 'b' : 'a');
    else k = 'all';
    if (k === 'a' || k === 'b') P.active = k;
    var A = prefs.arms[prefs.sub];
    P.drag = { id: e.pointerId, k: k, x0: pt.x, y0: pt.y, start: JSON.parse(JSON.stringify(A)) };
    try { P.cv.setPointerCapture(e.pointerId); } catch (x) {}
    P.stage.classList.add('dragging');
    if (scr && (k === 'a' || k === 'b')) dragTo(pt);
    requestDraw();
  }
  function dragTo(pt) {
    var d = P.drag, A = prefs.arms[prefs.sub], scr = prefs.sub === 'screen', w = P.w, h = P.h, cl = Model.clamp;
    if (d.k === 'v' || d.k === 'all') {
      var dx = (pt.x - d.x0) / w, dy = (pt.y - d.y0) / h;
      if (d.k === 'all' && !scr) {
        // keep the whole tool on the stage
        var xs = [d.start.v.x, d.start.a.x, d.start.b.x], ys = [d.start.v.y, d.start.a.y, d.start.b.y];
        dx = cl(dx, -Math.min.apply(null, xs), 1 - Math.max.apply(null, xs));
        dy = cl(dy, -Math.min.apply(null, ys), 1 - Math.max.apply(null, ys));
        A.a = { x: d.start.a.x + dx, y: d.start.a.y + dy };
        A.b = { x: d.start.b.x + dx, y: d.start.b.y + dy };
      }
      A.v = { x: cl(d.start.v.x + dx, 0, 1), y: cl(d.start.v.y + dy, 0, 1) };
    } else if (scr) {
      var v = { x: A.v.x * w, y: A.v.y * h };
      if (Model.dist(v, pt) > 4) A[d.k] = Math.round(Model.dirOf(v, pt) * 10) / 10;
    } else {
      A[d.k] = { x: cl(pt.x / w, 0, 1), y: cl(pt.y / h, 0, 1) };
    }
  }
  function onStageMove(e) {
    if (!P || !P.drag || e.pointerId !== P.drag.id) return;
    e.preventDefault();
    dragTo(localPt(e));
    requestDraw();
  }
  function onStageUp(e) {
    if (!P) return;
    if (P.tapDown && !armsMode()) {
      var t = P.tapDown; P.tapDown = null;
      if (e.type === 'pointerup' && Math.abs(e.clientX - t.x) + Math.abs(e.clientY - t.y) < 10 && now() - t.t < 600 && P.note.hidden) toggleHold();
      return;
    }
    if (!P.drag || e.pointerId !== P.drag.id) return;
    try { P.cv.releasePointerCapture(P.drag.id); } catch (x) {}
    P.drag = null;
    P.stage.classList.remove('dragging');
    savePrefs();
    requestDraw();
  }
  function nudgeArm(deg) {
    var A = prefs.arms[prefs.sub], k = P.active || 'b';
    if (prefs.sub === 'screen') A[k] = Model.norm360(Math.round((A[k] + deg) * 10) / 10);
    else {
      var g = armsGeom(), p = Model.rotateAbout(g.v, g[k], deg);
      A[k] = { x: Model.clamp(p.x / P.w, 0, 1), y: Model.clamp(p.y / P.h, 0, 1) };
    }
    savePrefs();
    requestDraw();
  }
  function resetArms() {
    prefs.arms[prefs.sub] = Model.defaultArms(prefs.sub);
    release();
    savePrefs();
    requestDraw();
  }

  // =========================================================================
  // Settings sheet
  // =========================================================================
  function renderSheet() {
    var cal = ['surface', 'edge', 'incl'].map(function (m) {
      var r = prefs.cal[m];
      return '<div class="lv-srow"><span>' + MODE_NAMES[m] + '</span><span class="lv-sval">' + (r ? Model.fmtDeg(Model.rotDeg(r)) + ' correction' : '<i>not zeroed</i>') + '</span>' +
        (r ? btn('zero-reset', 'Reset', 'Forget the ' + MODE_NAMES[m] + ' zero', ' quiet', ' data-m="' + m + '"') : '') + '</div>';
    }).join('');
    P.sheet.innerHTML =
      '<div class="lv-sh-head"><b>Level settings</b>' + btn('sheet-close', '✕', 'Close (Esc)', ' quiet icon') + '</div>' +
      '<div class="lv-sgrp"><span class="lv-lbl">Units</span>' + seg('unit', UNIT_OPTS, prefs.unit) + '</div>' +
      '<div class="lv-sgrp"><span class="lv-lbl">Smoothing</span>' + seg('smooth', SMOOTH_OPTS, prefs.smooth) + '</div>' +
      '<div class="lv-sgrp"><span class="lv-lbl">At level (±0.5°)</span><div class="lv-checks">' +
      '<label class="lv-ck"><input type="checkbox" data-pref="haptic"' + (prefs.haptic ? ' checked' : '') + '> Haptic tick</label>' +
      '<label class="lv-ck"><input type="checkbox" data-pref="sound"' + (prefs.sound ? ' checked' : '') + '> Sound</label></div></div>' +
      '<div class="lv-sgrp"><span class="lv-lbl">Zero, per mode (this device)</span>' + cal + '</div>' +
      '<p class="lv-help"><b>Zeroing.</b> Put the phone on a surface you trust to be level and tap Zero. No such surface? Zero, then turn the phone end for end on the same spot: half of the new reading is the surface’s own slope.</p>' +
      '<p class="lv-help">Readings are as good as the phone’s motion sensors — usually a few tenths of a degree once zeroed. Not a substitute for a calibrated instrument.</p>';
  }
  function openSheet() {
    if (!P) return;
    if (!P.sheet.hidden) { closeSheet(); return; }
    renderSheet();
    P.sheet.hidden = false; P.scrim.hidden = false;
    P.gear.classList.add('on');
    var f = P.sheet.querySelector('button.on, button');
    if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
  }
  function closeSheet() {
    if (!P || P.sheet.hidden) return;
    P.sheet.hidden = true; P.scrim.hidden = true; P.sheet.innerHTML = '';
    P.gear.classList.remove('on');
    try { P.gear.focus({ preventScroll: true }); } catch (e) {}
  }

  // =========================================================================
  // Modes
  // =========================================================================
  function setMode(m, sub) {
    var was = kind();
    if (Model.MODES.indexOf(m) >= 0) prefs.mode = m;
    if (Model.SUBS.indexOf(sub) >= 0) prefs.sub = sub;
    if (kind() === was && P.built) return;
    P.built = true;
    savePrefs();
    if (P.held) { P.held = null; P.badge.hidden = true; P.root.classList.remove('lv-held'); }
    P.drag = null;
    P.level = false; P.root.classList.remove('lv-ok');
    P.root.setAttribute('data-k', kind());
    renderTabs();
    buildReadouts();
    activate();
    renderBar();
    renderNote();
    // the stage may change height between modes
    resize();
    requestDraw();
  }
  // Start what the current mode needs, stop what it doesn't.
  function activate() {
    if (!P) return;
    if (asleep()) return;
    if (sensorMode()) startSensors(); else detachSensors();
    var cam = prefs.mode === 'prot' && prefs.sub === 'cam';
    if (!cam) { if (P.cam.stream || P.cam.st === 'starting') stopCamera(true); }
    else if (P.cam.want && !P.cam.photo && P.cam.st !== 'live') startCamera();
    P.photo.hidden = !(cam && P.cam.photo);
    wakeAcquire();
  }
  function sleep() {
    if (!P) return;
    detachSensors();
    if (P.cam.stream || P.cam.st === 'starting') stopCamera(true);
    if (P.drag) { P.drag = null; P.stage.classList.remove('dragging'); savePrefs(); }
    if (P.raf) { cancelAnimationFrame(P.raf); P.raf = 0; }
    wakeRelease();
    flushPrefs();
  }
  function wake() {
    if (!P || asleep()) return;
    P.sn.t = 0;
    readColors();
    activate();
    renderNote(); renderBar();
    resize();
    P.txtDirty = true;
    requestDraw();
  }

  // ---- wake lock ----
  function wakeAcquire() {
    if (!P || P.wake || P.wakeP || !navigator.wakeLock || !navigator.wakeLock.request || document.visibilityState !== 'visible') return;
    var me = P;
    P.wakeP = true;
    try {
      navigator.wakeLock.request('screen').then(function (lock) {
        me.wakeP = false;
        if (P !== me || asleep()) { try { lock.release(); } catch (e) {} return; }
        me.wake = lock;
        lock.addEventListener('release', function () { if (me.wake === lock) me.wake = null; });
      }, function () { me.wakeP = false; });
    } catch (e) { P.wakeP = false; }
  }
  function wakeRelease() {
    if (P && P.wake) { var l = P.wake; P.wake = null; try { var r = l.release(); if (r && r.catch) r.catch(function () {}); } catch (e) {} }
  }

  // =========================================================================
  // Events
  // =========================================================================
  function onClick(e) {
    if (!P) return;
    var b = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!b || !P.el.contains(b)) {
      if (e.target.closest && e.target.closest('.lv-read')) toggleHold();
      return;
    }
    var a = b.getAttribute('data-act'), v = b.getAttribute('data-v');
    switch (a) {
      case 'mode': setMode(v, v === 'prot' ? prefs.sub : null); break;
      case 'sub': setMode('prot', v); break;
      case 'unit': prefs.unit = v; savePrefs(); [].forEach.call(P.el.querySelectorAll('[data-act="unit"]'), function (x) { var on = x.getAttribute('data-v') === v; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }); P.txtDirty = true; requestDraw(); break;
      case 'smooth': prefs.smooth = v; savePrefs(); renderSheet(); break;
      case 'hold': toggleHold(); break;
      case 'zero': zero(); break;
      case 'zero-reset': zeroReset(b.getAttribute('data-m')); break;
      case 'ref': setRef(); break;
      case 'ref-clear': clearRef(); break;
      case 'allow': askPermission(); break;
      case 'go-screen': setMode('prot', 'screen'); break;
      case 'go-cam': setMode('prot', 'cam'); break;
      case 'cam-start': clearPhoto(true); P.photo.hidden = true; startCamera(); break;
      case 'cam-stop': stopCamera(); release(); renderNote(); renderBar(); requestDraw(); break;
      case 'photo': pickPhoto(); break;
      case 'photo-clear': clearPhoto(); break;
      case 'arms-reset': resetArms(); break;
      case 'settings': openSheet(); break;
      case 'sheet-close': closeSheet(); break;
    }
  }
  function onChange(e) {
    var t = e.target, k = t.getAttribute && t.getAttribute('data-pref');
    if (t === P.file) { onFile(); return; }
    if (k === 'haptic' || k === 'sound') {
      prefs[k] = !!t.checked;
      savePrefs();
      if (k === 'sound' && prefs.sound) { audioCtx(); beep(); }
      if (k === 'haptic' && prefs.haptic) { try { if (navigator.vibrate) navigator.vibrate(12); } catch (x) {} }
    }
  }
  function onKey(e) {
    if (!P || isMin() || e.defaultPrevented) return;
    var t = e.target, tag = t.tagName, k = e.key;
    if (k === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (!P.sheet.hidden) closeSheet();
      else if (P.drag) { P.drag = null; P.stage.classList.remove('dragging'); }
      else close();
      return;
    }
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === ' ' && tag !== 'BUTTON') { e.preventDefault(); e.stopPropagation(); toggleHold(); return; }
    if (armsMode() && t === P.stage && !P.held && (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown')) {
      e.preventDefault(); e.stopPropagation();
      var step = e.shiftKey ? 0.1 : 1;
      nudgeArm(k === 'ArrowLeft' || k === 'ArrowUp' ? step : -step);
      return;
    }
    if (armsMode() && t === P.stage && (k === 'a' || k === 'b')) { P.active = k; requestDraw(); }
  }
  function onVis() { if (!P) return; if (document.hidden) sleep(); else wake(); }
  function onMinimize() { sleep(); }
  function onRestore() { setTimeout(wake, 0); }
  function onPageHide() { flushPrefs(); }
  function onScreenTurn() { if (P) { P.txtDirty = true; setTimeout(resize, 60); requestDraw(); } }

  // ---- dev / test hook ----
  function installSim() {
    window.__cadeLevelSim = {
      orient: function (beta, gamma) { if (P) onOrient({ beta: beta, gamma: gamma, timeStamp: now() }); },
      up: function (x, y, z) { var o = Model.orientationFromUp([x, y, z]); if (o) this.orient(o.beta, o.gamma); },
      motion: function (x, y, z) { if (P) { P.sn.lastO = 0; onMotion({ accelerationIncludingGravity: { x: x, y: y, z: z }, timeStamp: now() }); } },
      screen: function (a) { if (P) { P.simAngle = a == null ? null : a; P.txtDirty = true; requestDraw(); } },
      instant: function (on) { if (P) P.instant = on !== false; },
      mode: function (m, sub) { if (P) setMode(m, sub); },
      flush: function () { if (P) { if (P.raf) { cancelAnimationFrame(P.raf); P.raf = 0; } P.txtDirty = true; frame(); } },
      read: function () {
        if (!P) return null;
        var rd = reading(), o = {};
        if (rd) Object.keys(rd).forEach(function (k) { if (typeof rd[k] === 'number' || typeof rd[k] === 'boolean' || typeof rd[k] === 'string') o[k] = rd[k]; });
        return { mode: prefs.mode, sub: prefs.sub, kind: kind(), sensor: P.sn.st, held: !!P.held, level: P.level, reading: rd ? o : null, texts: valueTexts(rd), hint: P.line.textContent };
      },
    };
  }

  // =========================================================================
  // Open / close
  // =========================================================================
  function cleanup() {
    if (!P) return;
    var me = P;
    sleep();
    stopCamera();
    clearPhoto(true);
    clearTimeout(me.resizeT);
    if (me.ro) try { me.ro.disconnect(); } catch (e) {}
    if (me.mo) try { me.mo.disconnect(); } catch (e) {}
    if (me.audio) { try { me.audio.close(); } catch (e) {} me.audio = null; }
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('pagehide', onPageHide);
    window.removeEventListener('resize', onWinResize);
    window.removeEventListener('orientationchange', onScreenTurn);
    if (window.screen && screen.orientation && screen.orientation.removeEventListener) screen.orientation.removeEventListener('change', onScreenTurn);
    if (window.__cadeLevelSim) try { delete window.__cadeLevelSim; } catch (e) { window.__cadeLevelSim = undefined; }
    writePrefs();
    P = null;
  }
  function onWinResize() { if (P) { clearTimeout(P.resizeT); P.resizeT = setTimeout(resize, 60); } }
  function close() {
    var el = document.getElementById(PANEL_ID);
    if (el) el.remove();
    cleanup();
  }
  function open() {
    Cade.closeAllMenus();
    var ex = document.getElementById(PANEL_ID);
    if (ex) {
      if (Cade.isMinimized && Cade.isMinimized(ex) && Cade.restorePanel) { Cade.restorePanel(ex); return; }
      close(); return;
    }
    loadPrefs();
    var body =
      '<div class="lv" data-k="">' +
      '<div class="lv-tabs" role="tablist" aria-label="Mode">' + MODE_TABS.map(function (t) { return '<button type="button" role="tab" data-act="mode" data-v="' + t[0] + '" title="' + esc(t[2]) + '">' + esc(t[1]) + '</button>'; }).join('') + '</div>' +
      '<div class="lv-subs" role="tablist" aria-label="Protractor" hidden>' + SUB_TABS.map(function (t) { return '<button type="button" role="tab" data-act="sub" data-v="' + t[0] + '" title="' + esc(t[2]) + '">' + esc(t[1]) + '</button>'; }).join('') + '</div>' +
      '<div class="lv-stage" tabindex="0" aria-label="Level display — Space holds the reading">' +
      '<video class="lv-video" playsinline muted autoplay hidden></video><img class="lv-photo" alt="" hidden>' +
      '<canvas class="lv-cv"></canvas><span class="lv-badge" hidden>Held</span><div class="lv-note" hidden></div></div>' +
      '<div class="lv-read" title="Tap to hold the reading (Space)"></div>' +
      '<div class="lv-line" aria-live="polite"> </div>' +
      '<div class="lv-bar"></div>' +
      '<div class="lv-status" hidden></div>' +
      '<input type="file" accept="image/*" class="lv-file" hidden>' +
      '</div><div class="lv-scrim" hidden></div><div class="lv-sheet" role="dialog" aria-label="Level settings" hidden></div>';
    var el = Cade.mkPanel(PANEL_ID, TITLE, body);
    var tools = document.createElement('div');
    tools.className = 'lv-tools';
    tools.innerHTML = '<button type="button" class="lv-hbtn" data-act="settings" title="Settings: units, smoothing, feedback, zero" aria-label="Settings">' + GEAR_SVG + '</button>';
    var head = el.querySelector('.cade-panel-head');
    if (head) head.insertBefore(tools, el.querySelector('.cade-panel-popbtn') || el.querySelector('.cade-panel-minbtn') || el.querySelector('.cade-panel-x'));
    tools.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    var root = el.querySelector('.lv');
    P = {
      el: el, root: root, tabs: root.querySelector('.lv-tabs'), subs: root.querySelector('.lv-subs'), stage: root.querySelector('.lv-stage'),
      cv: root.querySelector('.lv-cv'), cx: null, video: root.querySelector('.lv-video'), photo: root.querySelector('.lv-photo'),
      note: root.querySelector('.lv-note'), badge: root.querySelector('.lv-badge'), read: root.querySelector('.lv-read'), line: root.querySelector('.lv-line'),
      bar: root.querySelector('.lv-bar'), status: root.querySelector('.lv-status'), file: root.querySelector('.lv-file'),
      sheet: el.querySelector('.lv-sheet'), scrim: el.querySelector('.lv-scrim'), gear: tools.querySelector('.lv-hbtn'),
      w: 0, h: 0, dpr: 1, raf: 0, txtT: 0, txtDirty: true, cells: {}, noteKey: null, built: false,
      sn: { st: 'off', on: false, up: null, raw: null, oUp: null, t: 0, lastO: 0, msign: IS_IOS ? -1 : 1, timer: 0, fresh: false, asked: false },
      cam: { st: 'idle', stream: null, photo: null, want: false, err: '', tok: 0 },
      held: null, level: false, tickT: 0, drag: null, active: 'b', tapDown: null,
      wake: null, wakeP: false, audio: null, simAngle: null, instant: false, col: {}, font: '',
    };
    P.cx = P.cv.getContext('2d');
    P.font = getComputedStyle(el).getPropertyValue('--font-body').trim() || 'system-ui, sans-serif';
    readColors();
    el._onClose = cleanup;
    el.addEventListener('click', onClick);
    el.addEventListener('change', onChange);
    el.addEventListener('keydown', onKey);
    P.scrim.addEventListener('pointerdown', function (e) { e.preventDefault(); closeSheet(); });
    P.stage.addEventListener('pointerdown', onStageDown);
    P.stage.addEventListener('pointermove', onStageMove);
    P.stage.addEventListener('pointerup', onStageUp);
    P.stage.addEventListener('pointercancel', onStageUp);
    el.addEventListener('cade-panel-minimize', onMinimize);
    el.addEventListener('cade-panel-restore', onRestore);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('resize', onWinResize);
    window.addEventListener('orientationchange', onScreenTurn);
    if (window.screen && screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', onScreenTurn);
    if (window.ResizeObserver) { P.ro = new ResizeObserver(function () { resize(); }); P.ro.observe(P.stage); }
    if (window.MutationObserver) {
      P.mo = new MutationObserver(function () { if (P) { readColors(); requestDraw(); } });
      P.mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    }
    installSim();
    setMode(prefs.mode, prefs.sub);
    resize();
  }

  Cade.registerWidget({
    name: NAME,
    description: 'Bubble & edge level, inclinometer and protractor (tilt, camera, on screen) — zero, hold, ° % or rise:run',
    icon: '📏',
    tags: 'level,spirit level,bubble level,bubble,edge level,inclinometer,clinometer,angle,slope,tilt,grade,pitch,protractor,camera protractor,measure angle,plumb,carpentry,diy,shelf,picture frame,tools,sensor',
    open: open,
    close: close,
  });
})();
