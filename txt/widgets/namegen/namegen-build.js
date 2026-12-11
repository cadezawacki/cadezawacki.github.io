#!/usr/bin/env node
/* Name Generator — builds namegen-data.txt (a node tool; the app never loads this file).
 *
 * Usage:
 *   node namegen-build.js <babynames.rda> <Names_2010Census.csv> [out]
 *
 * Inputs (download into a scratch folder, not the repo):
 *   - Given names: the US Social Security Administration's national baby-name data (every name
 *     given to at least 5 babies of a sex in a year, 1880–2017), as packaged in the CRAN package
 *     "babynames" 1.0.1 (https://cran.r-project.org/src/contrib/babynames_1.0.1.tar.gz →
 *     babynames/data/babynames.rda). SSA data is a work of the US government (public domain);
 *     the package is released under CC0. (The same table is at https://www.ssa.gov/oact/babynames/names.zip.)
 *     The .rda is xz-compressed R serialization; this script runs `xz -dc` on it (or pass an already
 *     decompressed file) and reads it with the small XDR reader below — no R needed.
 *   - Surnames: the US Census Bureau's 2010 surname file
 *     (https://www2.census.gov/topics/genealogy/2010surnames/names.zip → Names_2010Census.csv),
 *     every surname held by 100+ people. A work of the US government (public domain).
 *
 * What it keeps (see the header written by header() below for the output format):
 *   - given names, per sex, whose share of that sex's births reached PEAK_PPM in at least one decade,
 *     with a log-scale popularity level for each decade 1880s–2010s;
 *   - the TOP_SURNAMES most common surnames, grouped by a log-scale frequency level and put back
 *     into title case (McDonald, O'Brien for a short list of O' roots, Smith-Jones stays as is).
 *   Names that trip the widget's own blocklist are dropped here as well as at run time.
 */
'use strict';
var fs = require('fs');
var path = require('path');
var cp = require('child_process');

// SSA records for unnamed babies, not real given names
var PLACEHOLDER = /^(Unknown|Baby|Babygirl|Babyboy|Infant|Female|Male|Son|Sister|Notnamed|Unnamed|Girl|Boy)$/;
var PEAK_PPM = 40;          // keep a given name if some decade gave it ≥ 40 per million births of its sex
var TOP_SURNAMES = 9000;
var DECADES = [1880, 1890, 1900, 1910, 1920, 1930, 1940, 1950, 1960, 1970, 1980, 1990, 2000, 2010];

// ---------------------------------------------------------------------------
// R serialization (XDR, versions 2 and 3) — just enough for data frames.
// ---------------------------------------------------------------------------
function readRData(buf) {
  var pos = 0;
  var magic = buf.toString('latin1', 0, 5);
  if (magic !== 'RDX2\n' && magic !== 'RDX3\n') throw new Error('not an RData file (magic ' + JSON.stringify(magic) + ')');
  pos = 5;
  if (buf.toString('latin1', pos, pos + 2) !== 'X\n') throw new Error('only the XDR format is supported');
  pos += 2;
  function int() { var v = buf.readInt32BE(pos); pos += 4; return v; }
  function dbl() { var v = buf.readDoubleBE(pos); pos += 8; return v; }
  function len() { var n = int(); if (n !== -1) return n; var hi = int(), lo = int(); return hi * 4294967296 + (lo >>> 0); }
  var version = int(); int(); int();
  if (version === 3) { var nl = int(); pos += nl; }
  var refs = [];
  var NA_INT = -2147483648;

  function item() {
    var flags = int(), type = flags & 0xff, hasattr = !!(flags & 512), hastag = !!(flags & 1024), i, n, out, s;
    switch (type) {
      case 254: return null;                                               // NILVALUE
      case 242: case 241: case 253: case 252: case 251: case 250: return { sx: type };
      case 255: { var ix = flags >> 8; if (!ix) ix = int(); return refs[ix - 1]; }   // REFSXP
      case 247: case 248: case 249:                                        // PERSIST / PACKAGE / NAMESPACE
        int(); n = int(); out = []; for (i = 0; i < n; i++) out.push(item()); s = { sx: type, v: out }; refs.push(s); return s;
      case 1: s = { sym: item() }; refs.push(s); return s;                 // SYMSXP
      case 4: {                                                            // ENVSXP
        int(); s = { sx: 4 }; refs.push(s); s.enclos = item(); s.frame = item(); s.hash = item(); s.attr = item(); return s;
      }
      case 2: case 3: case 5: case 6: case 17: case 239: case 240: {     // pairlist-like
        var attr = hasattr ? item() : null, tag = hastag ? item() : null, car = item(), cdr = item();
        return { sx: 2, attr: attr, tag: tag, car: car, cdr: cdr };
      }
      case 238: {                                                          // ALTREP
        var info = item(), state = item(), aattr = item();
        var cls = info && info.car && info.car.sym;
        if (cls === 'compact_intseq' || cls === 'compact_realseq') {
          n = state.v[0]; var st = state.v[1], inc = state.v[2]; out = [];
          for (i = 0; i < n; i++) out.push(st + i * inc);
          return { sx: cls === 'compact_intseq' ? 13 : 14, v: out, attr: aattr };
        }
        if (/^wrap_/.test(cls) || cls === 'deferred_string') { s = state.sx === 19 ? state.v[0] : state; return s; }
        throw new Error('unsupported ALTREP class ' + cls);
      }
      case 9: n = int(); s = n === -1 ? null : buf.toString('utf8', pos, pos + n); if (n > 0) pos += n; if (hasattr) item(); return s;
      case 10: case 13: n = len(); out = new Array(n); for (i = 0; i < n; i++) { var x = int(); out[i] = x === NA_INT ? null : x; } break;
      case 14: n = len(); out = new Float64Array(n); for (i = 0; i < n; i++) out[i] = dbl(); break;
      case 15: n = len(); out = []; for (i = 0; i < n; i++) out.push([dbl(), dbl()]); break;
      case 16: case 19: case 20: n = len(); out = new Array(n); for (i = 0; i < n; i++) out[i] = item(); break;
      case 24: n = len(); out = buf.slice(pos, pos + n); pos += n; break;
      case 25: out = null; break;
      default: throw new Error('unsupported SEXP type ' + type + ' at byte ' + (pos - 4));
    }
    s = { sx: type, v: out };
    if (hasattr) s.attr = item();
    return s;
  }
  // Top level: a pairlist of name → object.
  var top = item(), objs = {};
  for (var node = top; node && node.sx === 2; node = node.cdr) objs[node.tag && node.tag.sym] = node.car;
  return objs;
}
function attrOf(obj, name) {
  for (var a = obj && obj.attr; a && a.sx === 2; a = a.cdr) if (a.tag && a.tag.sym === name) return a.car;
  return null;
}
function dataFrame(obj) {
  var names = attrOf(obj, 'names').v, cols = {};
  for (var i = 0; i < names.length; i++) cols[names[i]] = obj.v[i].v;
  return cols;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function level(ppm) {           // log-scale popularity: 0 = unused, 1..35 ≈ √2 steps of parts per million
  if (!(ppm > 0)) return 0;
  return Math.max(1, Math.min(35, Math.round(2 * Math.log2(ppm)) + 2));
}
var O_ROOTS = ['BRIEN', 'BRYAN', 'BRYANT', 'CONNOR', 'CONNELL', 'CONNER', 'NEIL', 'NEILL', 'NEAL', 'NEILL', 'DONNELL', 'DONNELL',
  'HARA', 'REILLY', 'RILEY', 'SULLIVAN', 'KEEFE', 'LEARY', 'MALLEY', 'ROURKE', 'SHEA', 'TOOLE', 'DELL', 'CALLAGHAN', 'GRADY',
  'HALLORAN', 'DWYER', 'MARA', 'DAY', 'DOWD', 'FARRELL', 'FLAHERTY', 'GORMAN', 'HAGAN', 'HANLON', 'KANE', 'KELLY', 'LOUGHLIN',
  'MEARA', 'QUINN', 'REAR', 'SHAUGHNESSY', 'BANNON', 'CAIN', 'CONNELL', 'DONOGHUE', 'DONOVAN', 'GARA', 'HEARN', 'HERN', 'KEEFFE',
  'LEARY', 'MAHONEY', 'NEALL', 'BOYLE', 'BRIAN', 'CARROLL', 'CONNELLY', 'DANIEL', 'DONNELLY', 'DRISCOLL', 'FALLON', 'GRADY', 'HALLORAN',
  'KEEFE', 'MALLEY', 'NEILL', 'SHEA', 'SULLIVAN', 'TOOLE'];
var O_SET = {};
O_ROOTS.forEach(function (r) { O_SET[r] = 1; });
function titleCase(up) {
  var s = up.toLowerCase().replace(/(^|[\s-])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); });
  if (/^MC[A-Z]{2,}/.test(up)) s = 'Mc' + up.charAt(2) + up.slice(3).toLowerCase();
  if (up.length > 3 && up.charAt(0) === 'O' && O_SET[up.slice(1)]) s = "O'" + up.charAt(1) + up.slice(2).toLowerCase();
  return s;
}
function header(stats) {
  return [
    '# Name Generator — real-world name data. Built by namegen-build.js; do not edit by hand.',
    '#',
    '# Given names: US Social Security Administration national baby-name data, 1880–2017 (names given',
    '# to at least 5 babies of a sex in a year), via the CRAN package "babynames" 1.0.1 (CC0).',
    '# Surnames: US Census Bureau, 2010 Census surname file (surnames held by 100+ people).',
    '# Both are works of the United States government and in the public domain.',
    '#',
    '# Format: "@D" lists the decades. "@F" / "@M" start the female / male given names: one per line,',
    '# "Name" + space + one base-36 digit per decade = its popularity level L that decade (0 = not',
    '# used; else about 2^((L-2)/2) babies per million of that sex). "@S" starts the surnames: lines',
    '# "L Name Name …" where L (base 36) is the frequency level of every surname on the line',
    '# (about 2^((L-2)/2) people per million in 2010); lines run from common to rare.',
    '# ' + stats,
  ].join('\n');
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
function main() {
  var args = process.argv.slice(2);
  if (args.length < 2) {
    console.error('usage: node namegen-build.js <babynames.rda> <Names_2010Census.csv> [out]');
    process.exit(2);
  }
  var OUT = args[2] || path.join(__dirname, 'namegen-data.txt');
  var Engine = require('./namegen.js').Engine;

  // ---- given names ----
  var raw = fs.readFileSync(args[0]);
  if (raw[0] === 0xfd && raw.toString('latin1', 1, 6) === '7zXZ\u0000') raw = cp.execFileSync('xz', ['-dc', args[0]], { maxBuffer: 1 << 30 });
  var df = dataFrame(readRData(raw).babynames);
  var years = df.year, sexes = df.sex, names = df.name, ns = df.n;
  var N = names.length, i, d;
  var tot = { F: new Float64Array(DECADES.length), M: new Float64Array(DECADES.length) };
  var per = { F: {}, M: {} };
  for (i = 0; i < N; i++) {
    d = Math.floor((years[i] - 1880) / 10);
    if (d < 0 || d >= DECADES.length) continue;
    var sx = sexes[i], nm = names[i], c = ns[i];
    if (sx !== 'F' && sx !== 'M') continue;
    tot[sx][d] += c;
    var row = per[sx][nm] || (per[sx][nm] = new Float64Array(DECADES.length));
    row[d] += c;
  }
  var lines = ['@D ' + DECADES.join(' ')], kept = { F: 0, M: 0 }, blocked = [];
  ['F', 'M'].forEach(function (sx) {
    var list = [];
    Object.keys(per[sx]).forEach(function (nm) {
      var row = per[sx][nm], peak = 0, sum = 0, lv = '';
      for (var k = 0; k < DECADES.length; k++) {
        var ppm = row[k] / tot[sx][k] * 1e6;
        if (ppm > peak) peak = ppm;
        sum += ppm;
        lv += level(ppm).toString(36);
      }
      if (peak < PEAK_PPM || nm.length < 2 || !/^[A-Z][a-z]+$/.test(nm)) return;
      if (PLACEHOLDER.test(nm)) return;
      if (Engine.isBlocked(nm)) { blocked.push(nm); return; }
      list.push({ nm: nm, lv: lv, sum: sum });
    });
    list.sort(function (a, b) { return b.sum - a.sum || (a.nm < b.nm ? -1 : 1); });
    lines.push('@' + sx);
    list.forEach(function (e) { lines.push(e.nm + ' ' + e.lv); });
    kept[sx] = list.length;
  });

  // ---- surnames ----
  var csv = fs.readFileSync(args[1], 'utf8').split(/\r?\n/), total = 0, sur = [];
  for (i = 1; i < csv.length; i++) {
    var f = csv[i].split(',');
    if (f.length < 3 || !/^[A-Z][A-Z' -]*$/.test(f[0]) || f[0] === 'ALL OTHER NAMES') continue;
    var cnt = +f[2];
    total += cnt;
    sur.push({ up: f[0], n: cnt, rank: +f[1] });
  }
  sur.sort(function (a, b) { return a.rank - b.rank; });
  var groups = {}, order = [], sKept = 0;
  for (i = 0; i < sur.length && sKept < TOP_SURNAMES; i++) {
    if (sur[i].up.length < 2) continue;
    var tc = titleCase(sur[i].up);
    if (Engine.isBlocked(tc)) { blocked.push(tc); continue; }
    var L = level(sur[i].n / total * 1e6);
    if (!groups[L]) { groups[L] = []; order.push(L); }
    groups[L].push(tc);
    sKept++;
  }
  lines.push('@S');
  order.sort(function (a, b) { return b - a; });
  order.forEach(function (L) {
    var g = groups[L];
    for (var j = 0; j < g.length; j += 40) lines.push(L.toString(36) + ' ' + g.slice(j, j + 40).join(' '));
  });

  var stats = kept.F + ' female and ' + kept.M + ' male given names (peak ≥ ' + PEAK_PPM + ' per million in a decade); ' +
    sKept + ' surnames (top by count). ' + blocked.length + ' blocked by the widget\'s filter.';
  fs.writeFileSync(OUT, header(stats) + '\n' + lines.join('\n') + '\n');
  console.log('wrote ' + OUT + ' — ' + stats + ' ' + fs.statSync(OUT).size + ' bytes');
  if (blocked.length) console.log('blocked: ' + blocked.join(', '));
}

if (require.main === module) main();
module.exports = { readRData: readRData, dataFrame: dataFrame, level: level, titleCase: titleCase };
