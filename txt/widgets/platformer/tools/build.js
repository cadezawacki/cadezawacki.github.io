// Build platformer-levels.js from levels-src.js: join sections, check, find routes.
// node txt/widgets/platformer/tools/build.js [only-id-prefix] [--noroute]
const fs = require('fs');
const path = require('path');
const E = require(path.join(__dirname, '..', 'platformer.js'));
delete require.cache[require.resolve('./levels-src.js')];
const SRC = require('./levels-src.js');
const OUT = path.join(__dirname, '..', 'platformer-levels.js');
const CACHE = path.join(__dirname, 'routes.json');
const only = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : '';
const noroute = process.argv.includes('--noroute');
let cache = {};
try { cache = JSON.parse(fs.readFileSync(CACHE, 'utf8')); } catch (e) {}

function sec(str) {
  let rows = str.replace(/\r/g, '').split('\n');
  while (rows.length && !rows[0].trim()) rows.shift();
  while (rows.length && !rows[rows.length - 1].trim()) rows.pop();
  const ind = Math.min(...rows.filter(r => r.trim()).map(r => r.match(/^\s*/)[0].length));
  rows = rows.map(r => r.slice(ind).replace(/\s+$/, ''));
  const w = Math.max(...rows.map(r => r.length));
  return rows.map(r => r.padEnd(w, '.'));
}
function join(sections, minH) {
  const secs = sections.map(sec);
  const H = Math.max(minH || 12, ...secs.map(s => s.length));
  const rows = Array(H).fill('');
  for (const s of secs) {
    const w = s[0].length, pad = H - s.length;
    for (let y = 0; y < H; y++) rows[y] += y < pad ? '.'.repeat(w) : s[y - pad];
  }
  return rows;
}
const out = { worlds: SRC.worlds, levels: [] };
let fail = 0;
for (const lv of SRC.levels) {
  const rows = join(lv.sections, lv.minH);
  const L = E.parseLevel({ rows, flags: lv.flags });
  const rec = { id: lv.id, name: lv.name, flags: lv.flags, tip: lv.tip || '', rows };
  if (lv.boss) rec.boss = lv.boss;
  if (only && !lv.id.startsWith(only)) {
    const c = cache[lv.id];
    if (c && c.rows === rows.join('|') && c.flags === lv.flags) rec.route = c.route, rec.par = c.par;
    out.levels.push(rec);
    continue;
  }
  if (L.err) { console.log(lv.id, 'PARSE', L.err); fail++; continue; }
  const gems = L.gems.length;
  let t = Date.now();
  const R = E.reach(L, { full: true }); // full search: the quick one under-reports gems
  const tr = Date.now() - t;
  let msg = `${lv.id} ${lv.name.padEnd(18)} ${L.w}x${L.h} gems ${gems} reach ${R.ok ? 'ok' : 'NO'} (${R.nodes} nodes, ${tr}ms) gemsReach ${(R.gems >>> 0).toString(2).padStart(gems, '0')}`;
  const c = cache[lv.id];
  if (c && c.rows === rows.join('|') && c.flags === lv.flags && E.runRoute(L, c.route).done) {
    rec.route = c.route; rec.par = c.par;
    msg += ` route cached ${(c.par / 120).toFixed(2)}s`;
  } else if (!noroute) {
    t = Date.now();
    let S = null;
    for (const o of (lv.solve || [{ weight: 6, budget: 150000 }, { weight: 12, budget: 150000 }, { weight: 2.5, budget: 200000 }, { macro: 4, weight: 6, budget: 200000 }])) {
      S = E.solve(L, o);
      if (S) break;
    }
    if (S) {
      const route = E.encodeRoute(S.bits);
      const r = E.runRoute(L, route);
      rec.route = route; rec.par = r.ticks;
      cache[lv.id] = { rows: rows.join('|'), flags: lv.flags, route, par: r.ticks };
      msg += ` route ${r.done ? 'ok' : 'BAD'} ${(r.ticks / 120).toFixed(2)}s (${S.expanded} exp, ${Date.now() - t}ms, ${route.length} ch)`;
    } else { msg += ` ROUTE NOT FOUND (${Date.now() - t}ms)`; fail++; }
  }
  if (!R.ok) fail++;
  if (R.gems !== (1 << gems) - 1) msg += ' <-- GEM UNREACHED';
  console.log(msg);
  out.levels.push(rec);
}
{ let disk = {}; try { disk = JSON.parse(fs.readFileSync(CACHE, 'utf8')); } catch (e) {}
  for (const lv of SRC.levels) if (!only || lv.id.startsWith(only)) { if (cache[lv.id]) disk[lv.id] = cache[lv.id]; }
  fs.writeFileSync(CACHE, JSON.stringify(disk)); }
if (only && process.argv.includes('--nowrite')) process.exit(0);
const body = [];
body.push('/* Tildewood levels — original maps for the platformer widget (loaded on demand).');
body.push(' * Legend: . air  # ground  = leafy ledge (one-way)  ^ v spikes  % crumbling stone  { } conveyors');
body.push(' * ! switch  A B gates (A shut while the switch is off, B shut while it is on)  < > wind  u updraft');
body.push(' * M moving platform on - (sideways) or : (up and down) rails  o spring  * gem  S start  E lantern (exit)');
body.push(' * C checkpoint  t turret  w walker  h hopper  f F flyers  X warden (boss)  " grass');
body.push(' * flags: w wall jump, d dash, g low gravity. route: a recorded input replay that finishes the level');
body.push(' * (checked by platformer.test.js); par: its time in 1/120 s ticks. */');
body.push('(function () {');
body.push('  var D = { worlds: ' + JSON.stringify(out.worlds) + ', levels: [] };');
for (const l of out.levels) {
  const o = Object.assign({}, l); delete o.rows;
  body.push('  D.levels.push(' + JSON.stringify(o).replace(/}$/, ', rows: [') );
  body.push(l.rows.map(r => '    ' + JSON.stringify(r)).join(',\n'));
  body.push('  ]});');
}
body.push("  if (typeof module !== 'undefined' && module.exports) module.exports = D;");
body.push("  if (typeof window !== 'undefined') window.__TildewoodLevels = D;");
body.push('})();');
fs.writeFileSync(OUT, body.join('\n') + '\n');
console.log(fail ? `FAILURES: ${fail}` : 'all ok', out.levels.length, 'levels');
