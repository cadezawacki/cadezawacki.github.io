/* A new version of the app: run this before pushing a change to txt.html, txt/ or sw.js.
 *
 *   node tools/release.js           raise CACHE_VERSION (sw.js) and "version" (txt/manifest.json)
 *                                   by one and write txt/files.json
 *   node tools/release.js --list    only write txt/files.json again, for the versions as they are
 *                                   (a file was changed once more before the push)
 *   node tools/release.js --check   is txt/files.json right for the files as they are? (exit code 1: no)
 *
 * txt/files.json names every file the service worker may keep, each with the start of its SHA-256.
 * By it an update downloads the files that changed and takes the others over from the version
 * before, and waits until the server has all of them as the list says. A list that isn't for
 * exactly these two versions, or not right, holds it up for a quarter of an hour; then every file
 * is downloaded again. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const SW = 'sw.js', MANIFEST = 'txt/manifest.json', LIST = 'txt/files.json';

// The lists at the top of sw.js, by running it: it only registers its handlers.
function worker() {
  const self = { location: new URL('https://app.invalid/sw.js'), addEventListener() {} };
  const ctx = vm.createContext({ self, URL, console });
  vm.runInContext(read(SW) + '\n;self.out = { PRECACHE, moduleFiles, CACHE_VERSION };', ctx);
  return self.out;
}
function build() {
  const w = worker(), manifest = JSON.parse(read(MANIFEST)), files = {}, missing = [];
  const urls = new Set(w.PRECACHE);
  for (const m of manifest.modules) {
    const own = w.moduleFiles(m);
    for (const u of own) urls.add(u);
    // ("needs" picks from the files the entry lists: what isn't listed isn't kept offline either)
    for (const f of Array.isArray(m.needs) ? m.needs : []) if (!own.includes('./txt/' + f)) missing.push(`txt/${f} ("needs" of ${m.id}, not in its "precache")`);
  }
  for (const u of [...urls].sort()) {
    const f = path.join(ROOT, u.replace(/[?#].*$/, ''));
    if (!fs.existsSync(f)) { missing.push(u); continue; }
    files[u] = crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 12);
  }
  // (one file a line: a release shows as the lines of the files it changed)
  return { missing, count: Object.keys(files).length, sw: w.CACHE_VERSION, version: manifest.version, text: JSON.stringify({ sw: w.CACHE_VERSION, version: manifest.version, files }, null, 1) + '\n' };
}
function raise() {
  const sw = read(SW).replace(/^const CACHE_VERSION = (\d+);/m, (_, n) => `const CACHE_VERSION = ${+n + 1};`);
  const d = new Date(), day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('.');
  const manifest = read(MANIFEST).replace(/^(\s*"version":\s*")([^"]*)(")/m, (_, a, v, b) => {
    const m = /^(\d{4}\.\d\d\.\d\d)-(\d+)$/.exec(v);
    return a + (m && m[1] >= day ? m[1] + '-' + (+m[2] + 1) : day + '-1') + b;
  });
  fs.writeFileSync(path.join(ROOT, SW), sw);
  fs.writeFileSync(path.join(ROOT, MANIFEST), manifest);
}

module.exports = { build, LIST };
if (require.main === module) {
  const what = process.argv[2] || '';
  if (what && what !== '--list' && what !== '--check') { console.error('node tools/release.js [--list | --check]'); process.exit(2); }
  if (!what) raise();
  const now = build();
  if (now.missing.length) { console.error('Listed, but not there:\n  ' + now.missing.join('\n  ')); process.exitCode = 1; }
  if (what === '--check') {
    let old = ''; try { old = read(LIST); } catch (e) { /* none yet */ }
    if (old === now.text) console.log(LIST + ' is right for these files');
    else { console.error(LIST + ' is out of date: node tools/release.js --list (or without --list for a new version)'); process.exitCode = 1; }
  } else {
    fs.writeFileSync(path.join(ROOT, LIST), now.text);
    console.log(`cade-v${now.sw}, ${now.version}: ${now.count} files in ${LIST}`);
  }
}
