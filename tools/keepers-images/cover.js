#!/usr/bin/env node
/* A story's drawn cover as a picture file, so that the lobby need not load the story's drawings for it:
 *
 *   node tools/keepers-images/cover.js longquiet nutshell
 *
 * It draws the scene called `cover` in keepers-art-<story>.js, puts it in the game with build.py, and
 * notes it in DRAWN.txt with its size. A painted cover put in later takes its place; until then
 * block.js still asks for one. Needs Playwright. */
'use strict';
var fs = require('fs'), os = require('os'), path = require('path'), run = require('child_process').execFileSync;
var HERE = __dirname, KEEP = path.join(HERE, '..', '..', 'txt', 'widgets', 'keepers'), LIST = path.join(HERE, 'DRAWN.txt');
var ids = process.argv.slice(2);
if (!ids.length) { console.log('node cover.js <story> …'); process.exit(1); }

(async function () {
  var browser = await require('playwright').chromium.launch(), page = await browser.newPage({ viewport: { width: 1024, height: 1024 } });
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'covers-')), files = [];
  for (var i = 0; i < ids.length; i++) {
    await page.setContent('<style>html,body{margin:0}svg{display:block;width:1024px;height:1024px}</style><div id="c"></div>');
    await page.addScriptTag({ path: path.join(KEEP, 'keepers-scene.js') });
    await page.addScriptTag({ path: path.join(KEEP, 'keepers-art.js') });
    await page.addScriptTag({ path: path.join(KEEP, 'keepers-art-' + ids[i] + '.js') });
    var ok = await page.evaluate(function (id) {
      var S = window.__KeepersScene, c = S.get(id, 'cover'); if (!c) return false;
      document.getElementById('c').innerHTML = S.draw(c, { pre: 'cv' }).replace('xMidYMax meet', 'xMidYMid slice');
      return true;
    }, ids[i]);
    if (!ok) { console.log(ids[i] + ': has no drawn cover'); continue; }
    fs.mkdirSync(path.join(dir, ids[i]));
    await page.screenshot({ path: path.join(dir, ids[i], 'cover.png') });
    files.push(ids[i]);
  }
  await browser.close();
  if (!files.length) return;
  console.log(String(run('python3', [path.join(HERE, 'build.py'), dir])).trim());
  var bytes = JSON.parse(fs.readFileSync(path.join(KEEP, 'img', 'index.json'), 'utf8')).bytes, was = fs.existsSync(LIST) ? fs.readFileSync(LIST, 'utf8').split('\n').filter(function (l) { return l && l[0] !== '#'; }) : [];
  files.forEach(function (id) { was = was.filter(function (l) { return l.indexOf(id + '/cover ') !== 0; }); was.push(id + '/cover ' + bytes[id + '/cover']); });
  fs.writeFileSync(LIST, '# pictures the game drew itself, or that were made out of the paintings, or that don’t fit their story, and stand in for painted ones, with their size in bytes (cover.js writes the covers here, block.js reads it)\n' + was.sort().join('\n') + '\n');
  fs.rmSync(dir, { recursive: true });
})();
