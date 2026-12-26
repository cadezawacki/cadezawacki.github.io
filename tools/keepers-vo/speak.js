/* Record a story's lines straight from the ElevenLabs API, as takes for build.js.
 *
 *   node tools/keepers-vo/speak.js <story> <takes-dir> --who gus,eskil   every line of these speakers
 *   node tools/keepers-vo/speak.js <story> <takes-dir> --awaiting        every line with no clip yet
 *   node tools/keepers-vo/speak.js <story> <takes-dir> --keys k1,k2      these lines
 *   … --dry       only say how many lines and characters (what it would cost), and send nothing
 *   … --max N     stop after N lines
 *   … --at N      send N at a time (3)
 *
 * Each line goes to the voice cast.json gives its speaker, with the script's directions and
 * respellings (script.js), in the story's model, and is saved as <takes-dir>/<key>.mp3. A take
 * already there is kept, so a run that stops can be started again and only does what is left.
 * Then:  node tools/keepers-vo/build.js <story> <takes-dir> --add
 *
 * The key is read from ELEVENLABS_API_KEY. Where a proxy adds it on the way (a cloud session with
 * the key saved for api.elevenlabs.io), leave that unset. Every line is one request and spends
 * credits once; a failed request is logged and not sent again, except when the account only says
 * too many are running at once (nothing was made, so nothing was spent). Needs curl. */
'use strict';
var fs = require('fs');
var path = require('path');
var cp = require('child_process');
var script = require('./script.js');
var CAST = require('./cast.json');

var CONCURRENT = 0;   // how many at once: a Starter account runs three, a Creator account five (--at N)

function arg(name) { var i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; }
function has(name) { return process.argv.indexOf(name) > 0; }

function pickLines(story) {
  var r = script.load(story), lines = r.lines;
  if (r.problems.length) throw new Error(story + ': the script does not match the game; run node tools/keepers-vo/script.js ' + story);
  var who = arg('--who'), keys = arg('--keys');
  if (who) { var w = who.split(','); lines = lines.filter(function (l) { return w.indexOf(l.who || 'narrator') >= 0; }); }
  if (keys) { var k = keys.split(','); lines = lines.filter(function (l) { return k.indexOf(l.key) >= 0; }); }
  if (has('--awaiting')) { var a = (CAST[story] && CAST[story].awaiting) || []; lines = lines.filter(function (l) { return a.indexOf(l.key) >= 0; }); }
  if (!who && !keys && !has('--awaiting')) throw new Error('say which lines: --who, --keys or --awaiting');
  var max = +arg('--max');
  return max > 0 ? lines.slice(0, max) : lines;
}

function one(story, l, dir, done) {
  var c = CAST[story], v = c.voices[l.who || 'narrator'];
  if (!v) return done(new Error('no voice cast for ' + (l.who || 'narrator')));
  var out = path.join(dir, l.key + '.mp3'), part = out + '.part';
  var body = JSON.stringify({ text: l.text, model_id: c.model });
  var p = cp.spawn('curl', ['-sS', '-m', '180', '-o', part, '-w', '%{http_code}', '-X', 'POST',
    'https://api.elevenlabs.io/v1/text-to-speech/' + encodeURIComponent(v.id) + '?output_format=mp3_44100_128',
    '-H', 'xi-api-key: ' + (process.env.ELEVENLABS_API_KEY || 'proxy-injected'),
    '-H', 'Content-Type: application/json', '-H', 'Accept: audio/mpeg', '--data-binary', '@-']);
  var code = '', err = '';
  p.stdout.on('data', function (d) { code += d; });
  p.stderr.on('data', function (d) { err += d; });
  p.on('close', function () {
    var http = +code.trim();
    if (http === 200 && fs.existsSync(part) && fs.statSync(part).size > 1000) { fs.renameSync(part, out); return done(null); }
    var said = fs.existsSync(part) ? fs.readFileSync(part, 'utf8').slice(0, 400) : err.trim();
    try { fs.unlinkSync(part); } catch (e) { /* none */ }
    var e = new Error('HTTP ' + (http || '?') + ': ' + said);
    // nothing was made: too many at once, or the voice still being added to the workspace on its first use
    e.busy = (http === 429 && /concurrent/i.test(said)) || (http === 409 && /already_running/.test(said));
    done(e);
  });
  p.stdin.end(body);
}

function main() {
  var story = process.argv[2], dir = process.argv[3];
  if (!story || !dir || !CAST[story]) { console.error('usage: node tools/keepers-vo/speak.js <story> <takes-dir> (--who a,b | --keys k1,k2 | --awaiting) [--dry] [--max N]'); process.exit(2); }
  CONCURRENT = Math.max(1, Math.min(5, +arg('--at') || 3));
  var lines = pickLines(story), chars = 0;
  lines.forEach(function (l) { chars += l.text.length; });
  fs.mkdirSync(dir, { recursive: true });
  var todo = lines.filter(function (l) { return !fs.existsSync(path.join(dir, l.key + '.mp3')); });
  var left = 0; todo.forEach(function (l) { left += l.text.length; });
  console.log(story + ': ' + lines.length + ' line(s), ' + chars + ' characters; ' + todo.length + ' to record (' + left + ' characters, about as many credits)');
  if (has('--dry') || !todo.length) return;
  var i = 0, running = 0, ok = 0, failed = [], tries = {};
  var log = path.join(dir, 'speak-failed.txt');
  (function next() {
    while (running < CONCURRENT && i < todo.length) {
      (function (l) {
        running++;
        one(story, l, dir, function (e) {
          if (e && e.busy && (tries[l.key] = (tries[l.key] || 0) + 1) < 6) { todo.push(l); }   // nothing was made: try it again later
          else if (e) { failed.push(l.key + ' ' + (l.who || 'narrator') + ' ' + e.message.replace(/\s+/g, ' ')); }
          else { ok++; if (ok % 10 === 0) console.log('  ' + ok + ' recorded'); }
          running--;
          if (e && e.busy && tries[l.key] < 6) setTimeout(next, 3000); else next();
        });
      })(todo[i++]);
    }
    if (!running && i >= todo.length) {
      if (failed.length) fs.writeFileSync(log, failed.join('\n') + '\n');
      console.log(story + ': ' + ok + ' recorded' + (failed.length ? ', ' + failed.length + ' failed (not sent again; see ' + log + ')' : ''));
      process.exitCode = failed.length ? 1 : 0;
    }
  })();
}

if (require.main === module) {
  try { main(); } catch (e) { console.error(e.message); process.exit(1); }
}
module.exports = { pickLines: pickLines };
