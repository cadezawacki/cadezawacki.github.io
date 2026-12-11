/* node txt/widgets/level/level.test.js — unit tests for the Level & Protractor model. */
'use strict';
var M = require('./level.js');

var checks = 0, failed = 0;
function ok(cond, msg) { checks++; if (!cond) { failed++; console.error('FAIL: ' + msg); } }
function near(a, b, tol, msg) { ok(typeof a === 'number' && Math.abs(a - b) <= (tol == null ? 1e-6 : tol), msg + ' (got ' + a + ', want ' + b + ')'); }
function nearV(a, b, tol, msg) { ok(!!a && a.length === b.length && a.every(function (x, i) { return Math.abs(x - b[i]) <= (tol || 1e-6); }), msg + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')'); }
var D2R = Math.PI / 180;
function upRot(rollDeg) { return [Math.sin(rollDeg * D2R), Math.cos(rollDeg * D2R), 0]; } // upright phone turned CCW by roll

// ---- angle helpers ----
near(M.norm360(-90), 270, 1e-9, 'norm360 negative');
near(M.norm360(720.5), 0.5, 1e-9, 'norm360 wraps');
ok(Object.is(M.norm360(-0), 0), 'norm360 never −0');
near(M.norm180(190), -170, 1e-9, 'norm180 wraps');
near(M.norm180(-180), -180, 1e-9, 'norm180 range [−180, 180)');

// ---- orientation → up vector ----
nearV(M.upFromOrientation(0, 0), [0, 0, 1], 1e-12, 'flat face up: up is out of the screen');
nearV(M.upFromOrientation(90, 0), [0, 1, 0], 1e-12, 'upright portrait: up is the top');
nearV(M.upFromOrientation(10, 0), [0, Math.sin(10 * D2R), Math.cos(10 * D2R)], 1e-12, 'beta +10: top raised');
nearV(M.upFromOrientation(0, 10), [-Math.sin(10 * D2R), 0, Math.cos(10 * D2R)], 1e-12, 'gamma +10: right side lowered');
nearV(M.upFromOrientation(180, 0), [0, 0, -1], 1e-12, 'beta 180: face down');
ok(M.upFromOrientation(null, 3) === null && M.upFromOrientation(NaN, 0) === null, 'missing beta → null');
// round trips through beta/gamma for many directions (incl. near the gimbal pole)
[[0, 0, 1], [0.3, 0.2, 0.93], [-0.5, 0.7, 0.2], [0.9, -0.1, -0.4], [0, 1, 0], [Math.sin(10 * D2R), Math.cos(10 * D2R), 0], [-1, 0, 0], [0.2, -0.3, -0.93]].forEach(function (v) {
  var u = M.unit3(v), o = M.orientationFromUp(u);
  ok(o.beta >= -180 && o.beta < 180.0001 && o.gamma >= -90.0001 && o.gamma <= 90.0001, 'orientationFromUp in range for ' + v);
  nearV(M.upFromOrientation(o.beta, o.gamma), u, 1e-9, 'round trip for ' + v);
});
// upright phone rolled 10° CCW is reported as beta 80, gamma −90 (Euler quirk) — still the right vector
nearV(M.upFromOrientation(80, -90), upRot(10), 1e-9, 'upright + 10° roll via beta 80 / gamma −90');

// ---- motion ----
nearV(M.upFromMotion(0, 0, 9.81, 1), [0, 0, 1], 1e-12, 'motion: spec sign, face up');
nearV(M.upFromMotion(0, 0, -9.81, -1), [0, 0, 1], 1e-12, 'motion: inverted sign');
nearV(M.upFromMotion(0, 9.81, 0, 1), [0, 1, 0], 1e-12, 'motion: upright');
ok(M.upFromMotion(0, 0, 0.5, 1) === null, 'motion: free fall rejected');
ok(M.upFromMotion(0, 0, 40, 1) === null, 'motion: shake rejected');
ok(M.upFromMotion(null, 0, 9.8, 1) === null, 'motion: missing axis rejected');

// ---- screen rotation compensation ----
near(M.screenAngle(-90), 270, 0, 'screenAngle −90 → 270');
near(M.screenAngle(91), 90, 0, 'screenAngle snaps to a quadrant');
near(M.screenAngle(undefined), 0, 0, 'screenAngle default 0');
// device turned CCW 90° (landscape, top to the left): device +x is world up → screen up
nearV(M.toScreen([1, 0, 0], 90), [0, 1, 0], 1e-12, 'angle 90: device +x is screen up');
nearV(M.toScreen([0, 1, 0], 90), [-1, 0, 0], 1e-12, 'angle 90: device top is screen left');
nearV(M.toScreen([-1, 0, 0], 270), [0, 1, 0], 1e-12, 'angle 270: device −x is screen up');
nearV(M.toScreen([0, -1, 0], 180), [0, 1, 0], 1e-12, 'angle 180: device bottom is screen up');
nearV(M.toScreen([0.1, 0.2, 0.97], 0), [0.1, 0.2, 0.97], 1e-12, 'angle 0: unchanged');
[0, 90, 180, 270].forEach(function (a) {
  var v = [0.3, -0.4, 0.866];
  nearV(M.fromScreen(M.toScreen(v, a), a), v, 1e-12, 'fromScreen inverts toScreen at ' + a);
  nearV(M.toScreen(M.screenUpInDevice(a), a), [0, 1, 0], 1e-12, 'screenUpInDevice is screen up at ' + a);
});

// ---- low-pass filter ----
near(M.lpfAlpha(0.1, 0), 1, 0, 'tau 0: no smoothing');
near(M.lpfAlpha(0, 0.2), 0, 0, 'dt 0: no change');
near(M.lpfAlpha(0.2, 0.2), 1 - Math.exp(-1), 1e-12, 'one time constant → 63.2%');
near(M.adaptiveTau(0.2, 0), 0.2, 1e-12, 'adaptive tau at rest is the base tau');
ok(M.adaptiveTau(0.2, 10) < 0.05, 'adaptive tau after a big jump is fast');
ok(M.adaptiveTau(0.2, 1) < 0.2 && M.adaptiveTau(0.2, 1) > M.adaptiveTau(0.2, 3), 'adaptive tau shrinks as the jump grows');
(function () {
  // a small step (0.4°) settles like a one-pole filter with the base tau, sampled at 60 Hz
  var a = [0, 0, 1], b = M.unit3([Math.sin(0.4 * D2R), 0, Math.cos(0.4 * D2R)]), u = a, i;
  for (i = 0; i < 12; i++) u = M.smoothUp(u, b, 1 / 60, 0.2);   // 0.2 s
  var frac = M.angle3(a, u) / 0.4;
  ok(frac > 0.55 && frac < 0.72, 'small step after one tau ≈ 63% (got ' + frac.toFixed(3) + ')');
  // jitter is attenuated: alternating ±0.3° noise around level stays within ±0.05°
  u = [0, 0, 1];
  var worst = 0;
  for (i = 0; i < 240; i++) {
    var s = (i % 2 ? 1 : -1) * 0.3 * D2R;
    u = M.smoothUp(u, [Math.sin(s), 0, Math.cos(s)], 1 / 60, 0.2);
    if (i > 60) worst = Math.max(worst, Math.abs(M.surface(u).x));
  }
  ok(worst < 0.05, 'jitter ±0.3° filtered to < 0.05° (got ' + worst.toFixed(4) + ')');
  // a real 30° move catches up within ~0.25 s
  u = [0, 0, 1];
  var tgt = M.unit3([Math.sin(30 * D2R), 0, Math.cos(30 * D2R)]);
  for (i = 0; i < 15; i++) u = M.smoothUp(u, tgt, 1 / 60, 0.2);
  ok(M.angle3(u, tgt) < 1.5, 'a 30° move is followed within 0.25 s (left ' + M.angle3(u, tgt).toFixed(2) + '°)');
  nearV(M.smoothUp(null, tgt, 0.016, 0.2), tgt, 1e-12, 'first sample passes straight through');
  ok(Math.abs(Math.hypot.apply(null, M.smoothUp([0, 0, 1], [1, 0, 0], 0.1, 0.2)) - 1) < 1e-12, 'filtered vector stays unit length');
})();

// ---- surface ----
(function () {
  var r = M.surface([0, 0, 1]);
  near(r.x, 0, 1e-12, 'surface flat x'); near(r.y, 0, 1e-12, 'surface flat y'); near(r.total, 0, 1e-12, 'surface flat total');
  r = M.surface(M.toScreen(M.upFromOrientation(0, -3), 0));          // right edge raised 3°
  near(r.x, 3, 1e-9, 'surface: right edge up 3° → X +3'); near(r.y, 0, 1e-9, 'surface: Y 0');
  r = M.surface(M.toScreen(M.upFromOrientation(2, 0), 0));
  near(r.y, 2, 1e-9, 'surface: top up 2° → Y +2');
  // the same physical tilt read in landscape: the screen's X follows the content
  var u = M.upFromOrientation(0, -3);   // device's right edge (+x) raised
  r = M.surface(M.toScreen(u, 90));     // landscape: device +x is screen up
  near(r.y, 3, 1e-9, 'landscape 90: device right edge up → screen top up'); near(r.x, 0, 1e-9, 'landscape 90: X 0');
  r = M.surface(M.toScreen(u, 270));
  near(r.y, -3, 1e-9, 'landscape 270: device right edge up → screen bottom up');
  r = M.surface([0, 0, -1]);
  ok(r.faceDown && Math.abs(r.total - 180) < 1e-9, 'surface: face down flagged');
  var b = M.bubble(3, 0);
  ok(b[0] > 0 && b[1] === 0, 'bubble moves toward the high side');
  ok(M.bubble(100, 0)[0] < 1 && M.bubble(100, 0)[0] > 0.95, 'bubble never leaves the dish');
  ok(M.bubble(0.5, 0)[0] < M.bubble(1, 0)[0], 'bubble travel grows with tilt');
  nearV(M.bubble(0, 0), [0, 0], 0, 'bubble centered when level');
  near(Math.hypot.apply(null, M.bubble(3, 4)), M.bubble(5, 0)[0], 1e-12, 'bubble radius depends on the total tilt');
})();

// ---- edge ----
(function () {
  var r = M.edge(upRot(0));
  near(r.angle, 0, 1e-12, 'edge upright: 0'); ok(r.quad === 0, 'edge upright: bottom edge down');
  r = M.edge(upRot(2));                 // turned CCW 2°: right end rises
  near(r.angle, 2, 1e-9, 'edge: CCW 2° → +2'); ok(r.quad === 0, 'edge: still the bottom edge');
  r = M.edge(upRot(-1.5));
  near(r.angle, -1.5, 1e-9, 'edge: CW 1.5° → −1.5');
  r = M.edge(upRot(91));                // resting on the left edge, screen not rotated
  ok(r.quad === 1, 'edge: left edge down → quad 1'); near(r.angle, 1, 1e-9, 'edge: quad 1 deviation');
  r = M.edge(upRot(178));
  ok(r.quad === 2, 'edge: upside down → quad 2'); near(r.angle, -2, 1e-9, 'edge: quad 2 deviation');
  r = M.edge(upRot(-89));
  ok(r.quad === 3, 'edge: right edge down → quad 3'); near(r.angle, 1, 1e-9, 'edge: quad 3 deviation');
  // the true slope of the edge when the screen leans back 30°
  var lean = M.unit3([Math.sin(4 * D2R) * Math.cos(30 * D2R), Math.cos(4 * D2R) * Math.cos(30 * D2R), Math.sin(30 * D2R)]);
  r = M.edge(lean);
  near(r.angle, Math.asin(lean[0]) / D2R, 1e-9, 'edge: slope = asin of the edge’s up component');
  near(r.offVert, 30, 1e-9, 'edge: screen off vertical');
  // physical check: same pose, screen auto-rotated to landscape → quad 0 again
  var dev = [1, 0.02, 0];  // device lying on its left edge, a hair off
  r = M.edge(M.toScreen(M.unit3(dev), 90));
  ok(r.quad === 0, 'edge: landscape screen sees the bottom edge');
  ok(M.edge([0, 0, 1]).h === 0, 'edge: flat phone has no edge');
})();

// ---- incline ----
(function () {
  var r = M.incline(upRot(0));
  near(r.edge, 0, 1e-9, 'incline upright: edge 0'); near(r.rot, 0, 1e-9, 'incline upright: rotation 0');
  r = M.incline(upRot(30));
  near(r.edge, 30, 1e-9, 'incline 30: edge 30'); near(r.rot, 30, 1e-9, 'incline 30: rotation 30'); near(r.side, 60, 1e-9, 'incline 30: side edge 60');
  r = M.incline(upRot(120));
  near(r.edge, 60, 1e-9, 'incline 120: edge folds to 60'); near(r.rot, 120, 1e-9, 'incline 120: rotation 120');
  r = M.incline(upRot(-45));
  near(r.edge, 45, 1e-9, 'incline −45: edge 45'); near(r.rot, 315, 1e-9, 'incline −45: rotation 315');
  r = M.incline(upRot(200));
  near(r.rot, 200, 1e-9, 'incline 200: rotation 200'); near(r.edge, 20, 1e-9, 'incline 200: edge 20');
  ok(!r.flat, 'incline upright is not flat');
  r = M.incline(M.unit3([0.1, 0, 1]));
  ok(r.flat, 'incline: lying flat'); near(r.slope, Math.atan(0.1) / D2R, 1e-9, 'incline flat: surface slope');
  // rotations in every screen orientation agree when the content rotates with the phone
  [0, 90, 180, 270].forEach(function (a) {
    var dev = M.fromScreen(upRot(25), a);   // the pose that reads 25° on a screen at angle a
    near(M.incline(M.toScreen(dev, a)).rot, 25, 1e-9, 'incline rotation at screen angle ' + a);
  });
})();

// ---- calibration (zero) ----
(function () {
  var a = M.unit3([0.2, -0.1, 0.97]), b = [0, 0, 1];
  var r = M.rotBetween(a, b);
  nearV(M.rotate(a, r), b, 1e-12, 'rotBetween turns a onto b');
  near(M.rotDeg(r), M.angle3(a, b), 1e-9, 'rotation size = angle between');
  nearV(M.rotate(a, M.rotBetween(a, a)), a, 1e-12, 'identity rotation');
  var opp = M.rotBetween([0, 0, 1], [0, 0, -1]);
  nearV(M.rotate([0, 0, 1], opp), [0, 0, -1], 1e-12, 'opposite vectors');
  near(M.rotDeg(opp), 180, 1e-9, 'opposite → 180°');
  nearV(M.rotate([1, 0, 0], [0, 0, Math.PI / 2]), [0, 1, 0], 1e-12, 'rotate 90° about z');

  // surface: a phone whose sensor reads 0.8° / −0.3° on a level table → zero makes it read 0
  var bias = M.unit3([Math.sin(0.8 * D2R), Math.sin(-0.3 * D2R), 1]);
  var cal = M.calibrate('surface', bias, 0);
  var s = M.surface(M.toScreen(M.applyCal(bias, cal), 0));
  near(s.x, 0, 1e-9, 'surface zero: X reads 0'); near(s.y, 0, 1e-9, 'surface zero: Y reads 0');
  // …and a real 2° tilt still reads ~2° afterwards
  var tilted = M.unit3(M.rotate(bias, [0, 2 * D2R, 0]));    // up turning toward +x: the right edge rises
  near(M.surface(M.toScreen(M.applyCal(tilted, cal), 0)).x, 2, 0.02, 'surface zero: 2° tilt still reads 2°');
  // the correction lives in device coordinates: still right after the screen turns
  var s90 = M.surface(M.toScreen(M.applyCal(bias, cal), 90));
  near(s90.x, 0, 1e-9, 'surface zero survives a screen turn (x)'); near(s90.y, 0, 1e-9, 'surface zero survives a screen turn (y)');
  // edge: nearest edge axis; flat phone refused
  var e = M.unit3([Math.sin(0.6 * D2R), Math.cos(0.6 * D2R), 0.05]);
  cal = M.calibrate('edge', e, 0);
  near(M.edge(M.toScreen(M.applyCal(e, cal), 0)).angle, 0, 1e-9, 'edge zero: reads 0');
  ok(M.calibrate('edge', [0, 0, 1], 0) === null, 'edge zero refused when flat');
  nearV(M.calTarget('edge', M.unit3([0.98, 0.1, 0]), 0), [1, 0, 0], 0, 'edge target: nearest axis');
  // incline: the current pose reads 0 (even a big one)
  var p = upRot(37);
  cal = M.calibrate('incl', p, 0);
  near(M.incline(M.toScreen(M.applyCal(p, cal), 0)).rot, 0, 1e-9, 'incline zero: rotation reads 0');
  near(M.incline(M.toScreen(M.applyCal(upRot(47), cal), 0)).rot, 10, 1e-9, 'incline zero: +10° reads 10');
  // incline zero in landscape uses that screen's up
  var pl = M.fromScreen(upRot(3), 90);
  cal = M.calibrate('incl', pl, 90);
  near(M.incline(M.toScreen(M.applyCal(pl, cal), 90)).edge, 0, 1e-9, 'incline zero in landscape');
  ok(M.calibrate('prot', [0, 0, 1], 0) === null, 'no zero for the protractor');
  ok(M.applyCal([0, 0, 1], null)[2] === 1, 'no zero → unchanged');
})();

// ---- tilt protractor ----
near(M.relAngle([0, 0, 1], upRot(0)), 90, 1e-9, 'tilt: flat → upright is 90°');
near(M.relAngle([0, 0, 1], M.unit3([Math.sin(35 * D2R), 0, Math.cos(35 * D2R)])), 35, 1e-9, 'tilt: 35°');
near(M.relAngle([0, 0, 1], [0, 0, -1]), 180, 1e-9, 'tilt: flipped is 180°');
near(M.relAngle(null, [0, 0, 1]), 0, 0, 'tilt: no zero yet → 0');

// ---- level detection with hysteresis ----
ok(M.levelError('surface', { x: 0.3, y: -0.4, faceDown: false }) === 0.4, 'surface error is the worse axis');
ok(M.levelError('surface', { x: 0, y: 0, faceDown: true }) === Infinity, 'face down is never level');
ok(M.levelError('edge', { angle: -0.2, h: 1 }) === 0.2, 'edge error');
ok(M.levelError('edge', { angle: 0, h: 0.1 }) === Infinity, 'edge flat: not level');
near(M.levelError('incl', { edge: 89.7, flat: false }), 0.3, 1e-9, 'incline: plumb counts');
near(M.levelError('tilt', { angle: 90.2, set: true }), 0.2, 1e-9, 'tilt: square counts');
ok(M.levelError('tilt', { angle: 0, set: false }) === Infinity, 'tilt without zero: no level');
ok(M.isLevel(false, 0.5) && !M.isLevel(false, 0.55), 'enter level at ≤ 0.5°');
ok(M.isLevel(true, 0.65) && !M.isLevel(true, 0.75), 'stay level until > 0.7°');

// ---- units ----
ok(M.fmtAngle(1.234, 'deg', true) === '+1.2°', 'deg signed');
ok(M.fmtAngle(-1.25, 'deg', true) === '−1.3°', 'deg negative uses a true minus');
ok(M.fmtAngle(-0.04, 'deg', true) === '0.0°', 'deg: rounds to an unsigned zero');
ok(M.fmtAngle(45, 'pct') === '100%', 'grade: 45° = 100%');
ok(M.fmtAngle(1, 'pct', true) === '+1.7%', 'grade: 1° ≈ 1.7%');
ok(M.fmtAngle(-5.71, 'pct', true) === '−10.0%', 'grade: −5.71° ≈ −10%');
ok(M.fmtAngle(90, 'pct') === '∞%', 'grade: vertical');
ok(M.fmtAngle(0, 'ratio') === '1 : ∞', 'ratio: level');
ok(M.fmtAngle(45, 'ratio') === '1 : 1.00', 'ratio: 45°');
ok(M.fmtAngle(1, 'ratio') === '1 : 57.3', 'ratio: 1° ≈ 1:57.3');
ok(M.fmtAngle(0.2, 'ratio') === '1 : 286', 'ratio: big runs are whole numbers');
ok(M.fmtAngle(NaN, 'deg') === '–', 'not a number → dash');
near(M.grade(30), 57.735, 1e-3, 'grade(30°)');

// ---- protractor arms (y down) ----
(function () {
  var v = { x: 100, y: 100 };
  near(M.dirOf(v, { x: 200, y: 100 }), 0, 1e-9, 'dir: right is 0°');
  near(M.dirOf(v, { x: 100, y: 0 }), 90, 1e-9, 'dir: up is 90°');
  near(M.dirOf(v, { x: 0, y: 100 }), 180, 1e-9, 'dir: left is 180°');
  near(M.dirOf(v, { x: 100, y: 200 }), 270, 1e-9, 'dir: down is 270°');
  near(M.between(v, { x: 200, y: 100 }, { x: 100, y: 0 }), 90, 1e-9, 'between: right angle');
  near(M.between(v, { x: 200, y: 100 }, { x: 100 + 100 * Math.cos(30 * D2R), y: 100 - 100 * Math.sin(30 * D2R) }), 30, 1e-9, 'between: 30°');
  near(M.between(v, { x: 200, y: 100 }, { x: 100, y: 200 }), 90, 1e-9, 'between: takes the smaller side');
  near(M.between(v, { x: 200, y: 100 }, { x: 0, y: 101 }), 180 - Math.atan(1 / 100) / D2R, 1e-9, 'between: near straight');
  near(M.sweep(v, { x: 200, y: 100 }, { x: 100, y: 200 }), 270, 1e-9, 'sweep: CCW from a to b');
  var p = M.pointAt(v, 60, 50);
  near(M.dirOf(v, p), 60, 1e-9, 'pointAt direction'); near(M.dist(v, p), 50, 1e-9, 'pointAt radius');
  var q = M.rotateAbout(v, { x: 150, y: 100 }, 90);
  near(q.x, 100, 1e-9, 'rotateAbout x'); near(q.y, 50, 1e-9, 'rotateAbout y (CCW on screen = up)');
  ok(M.nearest([{ x: 0, y: 0 }, { x: 10, y: 0 }], 9, 1, 5) === 1, 'nearest handle');
  ok(M.nearest([{ x: 0, y: 0 }], 50, 50, 20) === -1, 'nothing within reach');
  ok(M.nearest([{ x: 0, y: 0 }, { x: 0, y: 0 }], 0, 0, 5) === 1, 'later handles win ties');
  near(M.fromHorizontal(170), 10, 1e-9, 'from horizontal folds 170 → 10');
  near(M.fromHorizontal(-30), 30, 1e-9, 'from horizontal folds −30 → 30');
  near(M.fromHorizontal(90), 90, 1e-9, 'from horizontal: vertical');
  ok(M.closerArm(v, { x: 200, y: 100 }, { x: 100, y: 0 }, { x: 180, y: 90 }) === 0, 'closer arm: a');
  ok(M.closerArm(v, { x: 200, y: 100 }, { x: 100, y: 0 }, { x: 110, y: 20 }) === 1, 'closer arm: b');
})();

// ---- prefs ----
(function () {
  var d = M.normPrefs(null);
  ok(d.mode === 'surface' && d.unit === 'deg' && d.smooth === 'bal' && d.haptic && !d.sound, 'default prefs');
  ok(d.arms.screen.a === 0 && d.arms.cam.v.x > 0, 'default arms');
  var p = M.normPrefs({ mode: 'prot', sub: 'cam', unit: 'pct', smooth: 'steady', haptic: false, sound: true,
    cal: { surface: [0.01, -0.02, 0], edge: [1, 2], incl: [9, 9, 9], bogus: [0, 0, 0] }, ref: [0, 0, 2],
    arms: { cam: { v: { x: 2, y: -1 }, a: { x: 0.5, y: 0.5 }, b: { x: 0.1, y: 0.2 } }, screen: { v: { x: 0.5, y: 0.5 }, a: 400, b: -30 } } });
  ok(p.mode === 'prot' && p.sub === 'cam' && p.unit === 'pct' && p.smooth === 'steady' && !p.haptic && p.sound, 'prefs kept');
  ok(p.cal.surface && !p.cal.edge && !p.cal.incl && !p.cal.bogus, 'bad zero rotations dropped');
  nearV(p.ref, [0, 0, 1], 1e-12, 'reference normalized');
  ok(p.arms.cam.v.x === 1 && p.arms.cam.v.y === 0, 'arm points clamped to the stage');
  ok(p.arms.screen.a === 40 && p.arms.screen.b === 330, 'dial arm angles wrapped');
  var bad = M.normPrefs({ mode: 'x', sub: 'y', unit: 'z', smooth: 'toString', arms: { cam: { v: null } } });
  ok(bad.mode === 'surface' && bad.sub === 'tilt' && bad.unit === 'deg' && bad.smooth === 'bal' && bad.arms.cam.a.x > 0, 'garbage falls back to defaults');
  var rt = M.normPrefs(JSON.parse(JSON.stringify(p)));
  ok(JSON.stringify(rt) === JSON.stringify(p), 'prefs survive a JSON round trip');
})();

if (failed) { console.error('level: ' + failed + ' of ' + checks + ' checks failed'); process.exit(1); }
console.log('level: ok — ' + checks + ' checks');
