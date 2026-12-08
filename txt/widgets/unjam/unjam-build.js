#!/usr/bin/env node
/* Builds unjam-levels.js — the five shipped Unjam packs — with the generator
 * and solver in unjam.js. Every lot is made here (no level is copied from
 * anywhere): a seeded random lot, its hardest position, a hill climb for the
 * hard ones, then vehicles the solution doesn't need are taken away while the
 * par stays the same. Each level's par is re-checked by the breadth-first
 * solver before it is written. Deterministic: the same script makes the same
 * file, whatever --jobs is.
 *
 *   node unjam-build.js            build all packs (4 processes)
 *   node unjam-build.js --jobs 1   one process
 *   node unjam-build.js --cache F  keep finished lots in F and reuse them on a rerun
 *   node unjam-build.js --check    only re-verify the current file
 */
'use strict';
var fs = require('fs'), path = require('path');
var U = require('./unjam.js');

var OUT = path.join(__dirname, 'unjam-levels.js');

// Each group: how many lots, the lot recipe, and the par range. A group with
// `pars` makes one lot per listed par (exact), otherwise `count` lots in [lo, hi].
var P6 = { n: 6, trucks: 0.3 };
function g(base, extra) { var o = {}, k; for (k in base) o[k] = base[k]; for (k in extra) o[k] = extra[k]; return o; }
function rep(v, k) { var a = []; for (var i = 0; i < k; i++) a.push(v); return a; }
var PACKS = [
  { id: 'beginner', name: 'Beginner', groups: [
    g(P6, { cars: [4, 8], trucks: 0.25, keep: 5, climb: 0, pars: [].concat(rep(3, 4), rep(4, 4), rep(5, 5), rep(6, 5), rep(7, 5), rep(8, 6), rep(9, 5), rep(10, 6)) })
  ] },
  { id: 'easy', name: 'Easy', groups: [
    g(P6, { cars: [7, 11], keep: 6, climb: 15, pars: [].concat(rep(11, 6), rep(12, 6), rep(13, 6), rep(14, 6), rep(15, 6), rep(16, 5), rep(17, 5)) })
  ] },
  { id: 'medium', name: 'Medium', groups: [
    g(P6, { cars: [8, 12], keep: 7, climb: 25, pars: [].concat(rep(18, 3), rep(19, 3), rep(20, 3), rep(21, 3), rep(22, 3), rep(23, 3), rep(24, 2), rep(25, 2)) }),
    g(P6, { cars: [8, 12], keep: 7, climb: 25, walls: [1, 2], count: 10, lo: 18, hi: 25 }),
    { n: 7, cars: [10, 14], trucks: 0.35, keep: 9, climb: 25, walls: [1, 2], count: 8, lo: 18, hi: 25 }
  ] },
  { id: 'hard', name: 'Hard', groups: [
    g(P6, { cars: [9, 13], keep: 7, climb: 30, count: 6, lo: 26, hi: 28 }),
    g(P6, { cars: [9, 13], keep: 7, climb: 30, count: 6, lo: 29, hi: 31 }),
    g(P6, { cars: [9, 13], keep: 7, climb: 30, count: 4, lo: 32, hi: 34 }),
    g(P6, { cars: [9, 13], keep: 7, climb: 30, walls: [1, 2], count: 10, lo: 26, hi: 34 }),
    { n: 7, cars: [11, 15], trucks: 0.35, keep: 9, climb: 30, walls: [1, 3], count: 14, lo: 26, hi: 34 }
  ] },
  { id: 'expert', name: 'Expert', groups: [
    g(P6, { cars: [10, 14], keep: 8, climb: 40, count: 5, lo: 35, hi: 38 }),
    g(P6, { cars: [11, 15], keep: 8, climb: 150, count: 5, lo: 39, hi: 43, chunk: 1 }),
    g(P6, { cars: [11, 15], keep: 8, climb: 150, count: 4, lo: 44, hi: 70, chunk: 1 }),
    g(P6, { cars: [10, 14], keep: 8, climb: 40, walls: [1, 2], count: 8, lo: 35, hi: 70 }),
    { n: 7, cars: [12, 16], trucks: 0.35, keep: 10, climb: 40, walls: [1, 3], count: 10, lo: 35, hi: 70 },
    { n: 8, cars: [16, 19], trucks: 0.5, keep: 13, climb: 40, walls: [4, 7], count: 8, lo: 35, hi: 70, limit: 150000 }
  ] }
];

// A unit of work: some slots of one group → [{ code, par, n }]. Seeds depend
// only on (pack, group, slot, attempt), so the split doesn't change the result.
function slotsOf(gr) { return gr.pars ? gr.pars.map(function (p) { return [p, p]; }) : rep([gr.lo, gr.hi], gr.count); }
// `pre` holds slots finished by an earlier, interrupted run (see --cache).
function slotKey(pk, gi, si) { return pk.id + ':' + gi + ':' + si + ':' + JSON.stringify(pk.groups[gi]); }
function buildUnit(pk, gi, from, to, log, pre, onLevel, avoid) {
  var gr = pk.groups[gi], slots = slotsOf(gr), seen = {}, got = [];
  for (var si = from; si < to; si++) {
    var rg = slots[si], old = pre && pre[slotKey(pk, gi, si)];
    if (old) { seen[old.code] = 1; got.push(old); continue; }
    for (var attempt = 0; attempt < 50; attempt++) {
      var spec = g(gr, { lo: rg[0], hi: rg[1], budget: 6000 });
      var t0 = Date.now(), res = U.generate('unjam:' + pk.id + ':' + gi + ':' + si + ':' + attempt, spec);
      if (res.fail) { log(pk.id + ' g' + gi + ' #' + si + ' attempt ' + attempt + ' failed'); continue; }
      var code = U.encode(res.P);
      if (seen[code] || (avoid && avoid(code))) continue;
      seen[code] = 1;
      got.push({ code: code, par: res.moves, n: res.P.n, si: si });
      if (onLevel) onLevel(slotKey(pk, gi, si), got[got.length - 1]);
      log(pk.id + ' g' + gi + ' #' + si + ' par ' + res.moves + ' (' + Math.round((Date.now() - t0) / 100) / 10 + ' s, ' + res.tries + ' tries) ' + code);
      break;
    }
  }
  return got;
}
function units() {
  var out = [];
  PACKS.forEach(function (pk) {
    pk.groups.forEach(function (gr, gi) {
      var n = slotsOf(gr).length, chunk = gr.chunk || (gr.n === 8 ? 1 : gr.n === 7 ? 2 : 10);
      for (var a = 0; a < n; a += chunk) out.push({ pack: pk.id, gi: gi, from: a, to: Math.min(n, a + chunk), cost: (gr.n === 8 ? 40 : gr.n === 7 || gr.chunk ? 6 : 1) * (gr.lo || 0) });
    });
  });
  return out.sort(function (a, b) { return b.cost - a.cost; });
}
// How alike two lots are: the pieces of one that aren't in the other, both
// ways (a vehicle moved counts 2). NEAR or fewer is "the same lot" here.
var NEAR = 3;
function pieces(code) {
  var P = U.decode(code), o = { n: P.n, set: {} };
  P.cars.forEach(function (c) { o.set[(c.h ? 'h' : 'v') + c.len + ':' + c.r + ',' + c.c] = 1; });
  P.walls.forEach(function (w) { o.set['w' + w] = 1; });
  return o;
}
function near(a, b) {
  if (a.n !== b.n) return false;
  var d = 0, k;
  for (k in a.set) if (!b.set[k] && ++d > NEAR) return false;
  for (k in b.set) if (!a.set[k] && ++d > NEAR) return false;
  return true;
}

// Put a pack together: groups in order, each sorted by par; duplicates dropped.
function assemble(pk, results) {
  var seen = {}, out = [];
  pk.groups.forEach(function (gr, gi) {
    var got = results.filter(function (r) { return r.gi === gi; }).reduce(function (a, r) { return a.concat(r.levels); }, []);
    got = got.filter(function (l) { if (seen[l.code]) return false; seen[l.code] = 1; return true; });
    got.sort(function (a, b) { return a.par - b.par || a.si - b.si; });
    out = out.concat(got);
  });
  return out;
}

function verify(packs) {
  var codes = {}, errs = [], kept = [];
  packs.forEach(function (pk) {
    pk.levels.forEach(function (s, i) {
      var m = /^([A-Za-z0-9_-]+):(\d+)$/.exec(s), where = pk.id + ' #' + (i + 1);
      if (!m) { errs.push(where + ': bad entry'); return; }
      if (codes[m[1]]) errs.push(where + ': duplicate of ' + codes[m[1]]);
      codes[m[1]] = where;
      var P = U.decode(m[1]);
      if (P.err) { errs.push(where + ': ' + P.err); return; }
      var pc = pieces(m[1]), twin = kept.filter(function (k) { return near(k.p, pc); })[0];
      if (twin && twin.code !== m[1]) errs.push(where + ': nearly the same as ' + twin.where);
      kept.push({ p: pc, code: m[1], where: where });
      var r = U.solvePuzzle(P);
      if (r.status !== 'solved' || r.dist !== +m[2]) errs.push(where + ': stored par ' + m[2] + ', solver says ' + r.status + ' ' + r.dist);
    });
  });
  return errs;
}

function write(packs) {
  var body = JSON.stringify({ v: 1, packs: packs });
  var src = '/* Unjam level packs — made by unjam-build.js from its own generator (do not edit by hand).\n' +
    ' * Each level is "code:par": the lot code (see encode() in unjam.js) and the fewest moves,\n' +
    ' * proven by the breadth-first solver. Original data, part of Cade.txt. */\n' +
    'window.__UnjamLevels = ' + body.replace(/\],\{/g, ']},\n{').replace(/","/g, '","') + ';\n';
  fs.writeFileSync(OUT, src);
}

function readFile() {
  var src = fs.readFileSync(OUT, 'utf8'), win = {};
  new Function('window', src)(win);
  return win.__UnjamLevels;
}

if (require.main === module) {
  var args = process.argv.slice(2);
  if (args.indexOf('--check') >= 0) {
    var D = readFile(), errs = verify(D.packs);
    console.log(errs.length ? errs.join('\n') : 'unjam levels ok: ' + D.packs.map(function (p) { return p.id + ' ' + p.levels.length; }).join(', '));
    process.exit(errs.length ? 1 : 0);
  }
  if (args.indexOf('--unit') >= 0) {                // a worker: build one unit, send it back
    var u = JSON.parse(args[args.indexOf('--unit') + 1]);
    var pk = PACKS.filter(function (p) { return p.id === u.pack; })[0];
    var lv = buildUnit(pk, u.gi, u.from, u.to, function (s) { process.stderr.write(s + '\n'); }, u.pre,
      function (k, l) { if (process.send) process.send({ slot: k, level: l }); });
    if (process.send) process.send({ levels: lv }); else console.log(JSON.stringify(lv));
    return;
  }
  var jobs = args.indexOf('--jobs') >= 0 ? +args[args.indexOf('--jobs') + 1] : 4;
  // --cache FILE keeps every finished slot, so an interrupted build picks up where it stopped.
  var cacheFile = args.indexOf('--cache') >= 0 ? args[args.indexOf('--cache') + 1] : null, cache = {};
  if (cacheFile && fs.existsSync(cacheFile)) cache = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
  function keep(k, l) { if (!cacheFile) return; cache[k] = l; fs.writeFileSync(cacheFile, JSON.stringify(cache)); }
  var t0 = Date.now(), done = [], queue = units(), running = 0, cp = require('child_process');
  // Separate units can land on the same lot, or nearly (hill climbs meet at
  // the same peak). Keep the first, in pack/group/slot order, and remake any
  // lot that is within NEAR vehicle changes of one kept before it.
  function dedupe() {
    var kept = [];
    function repeats(code) { var a = pieces(code); return kept.some(function (b) { return near(a, b); }); }
    PACKS.forEach(function (pk) {
      pk.groups.forEach(function (gr, gi) {
        var lv = done.filter(function (r) { return r.pack === pk.id && r.gi === gi; })
          .reduce(function (a, r) { return a.concat(r.levels); }, []).sort(function (a, b) { return a.si - b.si; });
        lv.forEach(function (l) {
          if (!repeats(l.code)) { kept.push(pieces(l.code)); return; }
          var k = slotKey(pk, gi, l.si) + ':again', r = cache[k] && !repeats(cache[k].code) ? cache[k] : null;
          if (!r) {
            console.log(pk.id + ' g' + gi + ' #' + l.si + ' is (nearly) an earlier lot; making another');
            r = buildUnit(pk, gi, l.si, l.si + 1, function (s) { console.log(s); }, null, null, repeats)[0];
            if (r) keep(k, r);
          }
          if (r) { l.code = r.code; l.par = r.par; l.n = r.n; kept.push(pieces(r.code)); }
        });
      });
    });
  }
  function finish() {
    dedupe();
    var lists = {};
    var packs = PACKS.map(function (p) {
      lists[p.id] = assemble(p, done.filter(function (r) { return r.pack === p.id; }));
      return { id: p.id, name: p.name, levels: lists[p.id].map(function (l) { return l.code + ':' + l.par; }) };
    });
    var errs = verify(packs);
    if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
    write(packs);
    packs.forEach(function (p) {
      var L = lists[p.id], pars = L.map(function (l) { return l.par; });
      console.log(p.id + ': ' + L.length + ' levels, par ' + Math.min.apply(null, pars) + '–' + Math.max.apply(null, pars) +
        ', sizes ' + Object.keys(L.reduce(function (a, l) { a[l.n] = (a[l.n] || 0) + 1; return a; }, {})).join('/'));
    });
    console.log('wrote ' + OUT + ' (' + fs.statSync(OUT).size + ' bytes) in ' + Math.round((Date.now() - t0) / 1000) + ' s');
  }
  function next() {
    if (!queue.length) { if (!running) finish(); return; }
    var u = queue.shift();
    running++;
    if (jobs <= 1) {
      var pk = PACKS.filter(function (p) { return p.id === u.pack; })[0];
      done.push({ pack: u.pack, gi: u.gi, levels: buildUnit(pk, u.gi, u.from, u.to, function (s) { console.log(s); }, cache, keep) });
      running--; next(); return;
    }
    var pre = {}, pk2 = PACKS.filter(function (p) { return p.id === u.pack; })[0];
    for (var si = u.from; si < u.to; si++) { var k = slotKey(pk2, u.gi, si); if (cache[k]) pre[k] = cache[k]; }
    u.pre = pre;
    var got = null, ch = cp.fork(__filename, ['--unit', JSON.stringify(u)], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
    ch.on('message', function (m) { if (m.slot) keep(m.slot, m.level); else got = m.levels; });
    ch.on('exit', function (code) {
      running--;
      if (code || !got) { console.error('unit ' + JSON.stringify(u) + ' failed'); process.exit(1); }
      done.push({ pack: u.pack, gi: u.gi, levels: got });
      next();
    });
  }
  for (var j = 0; j < Math.max(1, jobs); j++) next();
}

module.exports = { PACKS: PACKS, slotKey: slotKey, pieces: pieces, near: near, buildUnit: buildUnit, units: units, assemble: assemble, verify: verify, readFile: readFile };
