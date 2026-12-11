// node txt/widgets/railyard/tools/gen.js [onlyIdPrefix]  — drafts.js → railyard-levels.js (solutions found by the solver, cached)
var fs = require('fs');
var E = require(__dirname + '/../railyard.js');
var DR = require('./drafts.js');
var only = process.argv[2] || '';
var CACHE_F = __dirname + '/gen-cache' + (only ? '-' + only : '') + '.json';
var cache = {};
function saveCache() { fs.writeFileSync(CACHE_F + '.tmp', JSON.stringify(cache)); fs.renameSync(CACHE_F + '.tmp', CACHE_F); }
fs.readdirSync(__dirname).filter(function (f) { return /^gen-cache.*\.json$/.test(f); }).forEach(function (f) {
  var c = JSON.parse(fs.readFileSync(__dirname + '/' + f, 'utf8'));
  for (var k in c) if (!cache[k] || (c[k].ext && !cache[k].ext)) cache[k] = c[k];
});
var CAP = +(process.env.CAP || 3000000);
function trackOf(L, W) { var tr = new Uint8Array(L.n); for (var k = 0; k < L.n; k++) if (L.kind[k] === E.EMPTY) tr[k] = W.tiles[k]; return tr; }
function work(d) {
  var key = JSON.stringify(d) + '|v7';
  if (cache[key]) return cache[key];
  if (only && d.id.indexOf(only) !== 0) return null;
  var L = E.parseLevel(d);
  if (L.err) return { err: L.err };
  var t0 = Date.now();
  var m, proven = true;
  if (E.countPieces(L.ref)) {
    // a hand-made reference: check it, then let the solver try to beat it
    var rs = E.simulate(L, L.ref, { frames: false });
    if (!rs.ok) return { err: 'hand reference fails ' + JSON.stringify(rs.res) };
    m = { ok: true, track: L.ref, pieces: E.countPieces(L.ref), t: rs.res.t, nodes: 0 };
    proven = false;
    for (var tries = 0; tries < 6; tries++) {
      var better = E.solve(L, { max: m.pieces - 1, nodes: Math.min(CAP, 600000) });
      if (!better.ok) break;
      m = better;
    }
  } else m = E.minPieces(L, { max: d.maxTry || 30, nodes: CAP });
  if (!m.ok && m.aborted) {
    // proof too expensive: take the first solution found with a little more room
    for (var extra = 0; extra <= 8 && !m.ok; extra += 2) {
      var r1 = E.solve(L, { max: m.at + extra, nodes: CAP });
      if (r1.ok) { m = r1; proven = false; }
    }
  }
  if (!m.ok) return { err: 'no solution ' + JSON.stringify(m) };
  var par = m.pieces, budget = par + (d.slack == null ? 1 : d.slack);
  var out = { par: par, budget: budget, rows: E.levelRows(L, m.track, true), t: m.t, nodes: m.nodes, proven: proven };
  var bonus = d.bonus;
  function fastest(limitT) {
    // fastest finish found within the budget (stops when a search fails or gives up)
    var T = limitT, best = null;
    for (var i = 0; i < 30; i++) {
      var r = E.solve(L, { max: budget, nodes: CAP, accept: function (W) { return W.res.t <= T - 1; } });
      if (!r.ok) break;
      T = r.t; best = r;
    }
    return { T: T, sol: best };
  }
  function meets(b, track) {
    var Lb = E.parseLevel(Object.assign({}, d, { bonus: b, par: par, budget: budget }));
    var r0 = E.simulate(Lb, track, { frames: false });
    return E.bonusMet(Lb, track, r0.res);
  }
  if (bonus !== 'fast' && meets(bonus, m.track)) {
    var f0 = fastest(m.t);
    if (f0.sol) { bonus = 'fast:' + f0.T; out.alt = E.levelRows(L, f0.sol.track, true); out.altN = f0.sol.pieces; out.altT = f0.sol.t; out.switched = d.bonus; }
    else out.trivialBonus = true;
  } else if (bonus === 'fast') {
    var f1 = fastest(m.t);
    bonus = 'fast:' + f1.T;
    if (f1.sol) { out.alt = E.levelRows(L, f1.sol.track, true); out.altN = f1.sol.pieces; out.altT = f1.sol.t; }
    else out.trivialBonus = true;
  } else {
    var Lb = E.parseLevel(Object.assign({}, d, { bonus: bonus, par: par, budget: budget }));
    var acc = function (W) { return E.bonusMet(Lb, trackOf(Lb, W), W.res); };
    var mb = E.minPieces(Lb, { max: budget, nodes: CAP, accept: acc });
    if (!mb.ok) mb = E.solve(Lb, { max: budget, nodes: CAP, accept: acc });
    if (!mb.ok) out.warn = 'bonus not reachable within budget';
    else { out.alt = E.levelRows(Lb, mb.track, true); out.altN = mb.pieces; out.altT = mb.t; }
  }
  out.bonus = bonus;
  out.ms = Date.now() - t0;
  cache[key] = out;
  saveCache();
  return out;
}
// A bonus the par solution already earns is no goal at all: look for a faster
// layout with a few more pieces and make that the bonus (the budget grows to fit).
function extend(d, out) {
  if (!out.trivialBonus || d.keepBonus || (out.ext && out.ext.v2)) return out;
  var L = E.parseLevel(d), EXTRA = d.extra == null ? 3 : d.extra, T = out.t, best = null, NODES = Math.min(CAP, 400000);
  var prev = out.ext && !out.ext.none ? out.ext : null;
  if (prev) { out.ext = Object.assign({}, prev, { v2: true }); saveCache(); return out; }
  for (var i = 0; i < 30; i++) {
    var r = E.solve(L, { max: out.par + EXTRA, nodes: NODES, accept: function (W) { return W.res.t <= T - 1; } });
    if (!r.ok) break;
    T = r.t; best = r;
  }
  if (best) out.ext = { v2: true, bonus: 'fast:' + T, alt: E.levelRows(L, best.track, true), altN: best.pieces, altT: best.t };
  else {
    // no faster layout: ask for one without the par layout's crossings / signals instead
    var Lr = E.parseLevel(Object.assign({}, d, { rows: out.rows.map(function (x) { return x.replace(/\s+/g, ''); }) }));
    var ref = Lr.ref, tries = [];
    if (E.countKind(ref, E.CROSS) && L.allow.x) tries.push(['nocross', E.CROSS]);
    if (E.countKind(ref, E.SIGNAL) && L.allow.s) tries.push(['nosignal', E.SIGNAL]);
    out.ext = { v2: true, none: true };
    for (var q = 0; q < tries.length; q++) {
      var kind = tries[q][1];
      var r2 = E.solve(L, { max: out.par + EXTRA, nodes: NODES, accept: function (W) { for (var k = 0; k < L.n; k++) if (L.kind[k] === E.EMPTY && W.tiles[k] && (W.tiles[k] >> 3) === kind) return false; return true; } });
      if (r2.ok) { out.ext = { v2: true, bonus: tries[q][0], alt: E.levelRows(L, r2.track, true), altN: r2.pieces, altT: r2.t }; break; }
    }
  }
  saveCache();
  return out;
}
var lines = [];
var outLevels = [];
DR.levels.forEach(function (d) {
  if (d.drop) { console.log(d.id, '(dropped)'); return; }
  var r = work(d);
  if (!r) { console.log(d.id, '(skipped)'); return; }
  if (r.err) { console.log(d.id, 'ERR', r.err); return; }
  if (!only || d.id.indexOf(only) === 0) extend(d, r);
  if (r.ext && !r.ext.none) {
    r = Object.assign({}, r, { bonus: r.ext.bonus, alt: r.ext.alt, altN: r.ext.altN, altT: r.ext.altT, budget: Math.max(r.budget, r.ext.altN), trivialBonus: false, extended: true });
  }
  console.log(d.id.padEnd(4), (d.name || '').padEnd(18), r.proven ? 'par' : 'PAR?', r.par, 'budget', r.budget, 't', r.t, 'bonus', r.bonus, (r.extended ? '[extended] ' : '') + (r.switched ? '[was ' + r.switched + '] ' : '') + (r.alt ? 'alt n=' + r.altN + ' t=' + r.altT : (r.trivialBonus ? '(TRIVIAL bonus)' : '')), r.warn || '', (r.ms || 0) + 'ms', r.nodes + 'n');
  if (process.env.SHOW) { console.log(r.rows.map(function (x) { return '   ' + x; }).join('\n')); if (r.alt) console.log('   alt:\n' + r.alt.map(function (x) { return '   ' + x; }).join('\n')); }
  if (r.alt && r.altN < r.par) {
    // the bonus layout is also cheaper (the par search gave up early): it becomes the reference
    console.log('   ' + d.id + ': bonus layout has fewer pieces, par ' + r.par + ' → ' + r.altN);
    r = Object.assign({}, r, { par: r.altN, rows: r.alt, t: r.altT, alt: null });
  }
  var o = { id: d.id, name: d.name, allow: d.allow, budget: r.budget, par: r.par, bonus: r.bonus };
  if (d.dwell) o.dwell = d.dwell;
  o.tip = d.tip; o.sched = d.sched; o.rows = r.rows;
  if (r.alt) o.alt = r.alt;
  outLevels.push(o);
});
function q(s) { return JSON.stringify(s).replace(/\\u2019/g, '’'); }
var txt = '/* Rail Yard levels — original designs for Cade.txt (loaded on demand by railyard.js).\n' +
  ' * Rows: two characters per cell (see parseLevel in railyard.js). Pieces marked\n' +
  ' * \'*\' are a reference solution using par pieces, found by the solver (a few\n' +
  ' * were drawn by hand and then checked) and re-checked by railyard.test.js; they\n' +
  ' * are cleared when a level is played.\n' +
  ' * alt: a solution that also meets the bonus goal, when the par one doesn\'t. */\n' +
  '(function () {\n  \'use strict\';\n  var D = {\n    chapters: [\n' +
  DR.chapters.map(function (c) { return '      { id: ' + q(c.id) + ', name: ' + q(c.name) + ', blurb: ' + q(c.blurb) + ' }'; }).join(',\n') +
  '\n    ],\n    levels: [\n' +
  outLevels.map(function (o) {
    var head = '      { id: ' + q(o.id) + ', name: ' + q(o.name) + ', allow: ' + q(o.allow || '') + ', budget: ' + o.budget + ', par: ' + o.par + ', bonus: ' + q(o.bonus || '') + (o.dwell ? ', dwell: ' + o.dwell : '') + ',\n';
    var s = head + '        tip: ' + q(o.tip || '') + ',\n        sched: ' + q(o.sched) + ', rows: [\n' + o.rows.map(function (r) { return '          ' + q(r); }).join(',\n') + ']';
    if (o.alt) s += ',\n        alt: [\n' + o.alt.map(function (r) { return '          ' + q(r); }).join(',\n') + ']';
    return s + ' }';
  }).join(',\n') +
  '\n    ]\n  };\n  if (typeof module !== \'undefined\' && module.exports) module.exports = D;\n  if (typeof window !== \'undefined\') window.__RailyardLevels = D;\n})();\n';
if (!only) fs.writeFileSync(__dirname + '/../railyard-levels.js', txt);
console.log(only ? '(partial run: levels file not written)' : 'wrote ' + outLevels.length + ' levels');
