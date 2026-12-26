/* Turn a story's recorded takes into the clips the game plays.
 *
 *   node tools/keepers-vo/build.js <story> <takes-dir>
 *   node tools/keepers-vo/build.js <story> <takes-dir> --add   only the lines with a take there; every
 *                                                            other line keeps the clip it has, and
 *                                                            lines not yet scripted wait their turn
 *
 * <takes-dir> holds one recording per scripted line, named <key>.mp3 (or .wav, .flac),
 * as it came from the voice: see script.js for the lines and their keys.
 * Each take is trimmed of the silence around it, brought to the level of the
 * game's other voices, and written small: mono 24 kHz MP3, about 40 kbit/s.
 * A clip is named for its own contents, so a clip that changes gets a new name
 * and a device that holds the old one fetches the new.
 *
 *   txt/widgets/keepers/vo/<story>/<clip>.mp3
 *   txt/widgets/keepers/vo/<story>/index.json     { clips: { <key>: <clip> } }
 *
 * A person who is only ever heard over a wire has "tone": "wire" in cast.json, and their
 * takes are given that sound here (the takes themselves stay as they were spoken).
 *
 * Lines with no take yet are left out of index.json: the game reads those with
 * its own voice. Needs ffmpeg. */
'use strict';
var fs = require('fs');
var path = require('path');
var crypto = require('crypto');
var cp = require('child_process');
var script = require('./script.js');

var LEVEL = -21;     // level of the speech, dBFS: where the game's built-in voices sit
var PEAK = -3;       // and no louder than this at the top (the encoding overshoots a little)
var QUIET = '-50dB'; // below this, at either end of a take, is silence

function ff(args) {
  var r = cp.spawnSync('ffmpeg', ['-hide_banner', '-nostdin'].concat(args), { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.error) throw r.error;
  return r;
}
var TRIM = 'silenceremove=start_periods=1:start_threshold=' + QUIET + ':start_silence=0.04,areverse,' +
           'silenceremove=start_periods=1:start_threshold=' + QUIET + ':start_silence=0.12,areverse';
// How loud the speech itself is: the pauses inside a take are left out, so a
// line with long silences is not turned up further than one without.
var SPEECH = 'silenceremove=stop_periods=-1:stop_threshold=' + QUIET + ':stop_duration=0.15';
function measure(src, tone) {
  var r = ff(['-i', src, '-af', TRIM + ',' + (tone ? TONES[tone] + ',' : '') + SPEECH + ',volumedetect', '-f', 'null', '-']);
  var mean = /mean_volume:\s*(-?[\d.]+) dB/.exec(r.stderr), max = /max_volume:\s*(-?[\d.]+) dB/.exec(r.stderr);
  if (r.status !== 0 || !mean || !max) throw new Error('cannot read ' + src + '\n' + r.stderr.slice(-400));
  return { mean: +mean[1], max: +max[1] };
}
// How a voice sounds that comes out of something. wire: a small old loudspeaker, no depth, no top, a
// little nose, and a tape that does not run quite true. horn: a wax cylinder played into a tin horn,
// which could just as well be somebody calling from behind a sheet of canvas.
var TONES = {
  wire: 'highpass=f=190,highpass=f=190,lowpass=f=4300,lowpass=f=5200,equalizer=f=1500:t=q:w=1.1:g=4,vibrato=f=0.7:d=0.035,acompressor=threshold=-24dB:ratio=2.5:attack=8:release=120',
  horn: 'highpass=f=240,highpass=f=240,lowpass=f=3400,lowpass=f=4600,equalizer=f=850:t=q:w=1.2:g=3,equalizer=f=2100:t=q:w=1.3:g=3,vibrato=f=1.1:d=0.03,aecho=0.9:0.35:14:0.3,acompressor=threshold=-24dB:ratio=2.5:attack=8:release=120'
};
// Snippets, played one right after another, are trimmed closer.
var CLOSE = 'silenceremove=start_periods=1:start_threshold=' + QUIET + ':start_silence=0.01,areverse,' +
            'silenceremove=start_periods=1:start_threshold=' + QUIET + ':start_silence=0.03,areverse';
// Every line is brought to the same level; a stray peak is held down rather
// than left to keep the whole line quiet.
function encode(src, gain, dst, trim, tone) {
  var r = ff(['-y', '-i', src, '-af', (trim || TRIM) + (tone ? ',' + TONES[tone] : '') + ',volume=' + gain.toFixed(2) + 'dB,alimiter=limit=' + Math.pow(10, PEAK / 20).toFixed(3) + ':attack=3:release=60:level=disabled,afade=t=in:d=0.008',
    '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-q:a', '7', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', dst]);
  if (r.status !== 0) throw new Error('cannot encode ' + src + '\n' + r.stderr.slice(-400));
}
function seconds(f) {
  var r = cp.spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' });
  return parseFloat(r.stdout) || 0;
}

function build(story, takes, outDir, add) {
  var s = script.load(story);
  // adding takes, the lines still to be scripted wait their turn; any other problem stops it
  var probs = add ? s.problems.filter(function (p) { return !/^no block for /.test(p); }) : s.problems;
  if (probs.length) throw new Error('the script has problems; run: node tools/keepers-vo/script.js ' + story);
  var cast = ((JSON.parse(fs.readFileSync(path.join(__dirname, 'cast.json'), 'utf8'))[story] || {}).voices) || {};
  outDir = outDir || path.join(__dirname, '..', '..', 'txt', 'widgets', 'keepers', 'vo', story);
  fs.mkdirSync(outDir, { recursive: true });
  var tmp = path.join(outDir, '.tmp.mp3'), clips = {}, missing = [], secs = 0, bytes = 0, kept = 0;
  var before = add && fs.existsSync(path.join(outDir, 'index.json')) ? JSON.parse(fs.readFileSync(path.join(outDir, 'index.json'), 'utf8')).clips || {} : {};
  s.lines.forEach(function (l) {
    var src = ['.mp3', '.wav', '.flac'].map(function (e) { return path.join(takes, l.key + e); }).filter(fs.existsSync)[0];
    if (!src && before[l.key] && fs.existsSync(path.join(outDir, before[l.key] + '.mp3'))) {
      var f = path.join(outDir, before[l.key] + '.mp3');
      clips[l.key] = before[l.key]; kept++; secs += seconds(f); bytes += fs.statSync(f).size;
      return;
    }
    if (!src) { missing.push(l.key); return; }
    var tone = l.tone || (cast[l.who] || {}).tone || '';
    if (tone && !TONES[tone]) throw new Error('no tone called ' + tone + ' (' + l.who + ' in cast.json)');
    var gain = gainOf(measure(src, tone));
    encode(src, gain, tmp, null, tone);
    var buf = fs.readFileSync(tmp), name = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 10);
    fs.writeFileSync(path.join(outDir, name + '.mp3'), buf);
    clips[l.key] = name; secs += seconds(tmp); bytes += buf.length;
  });
  if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
  var keep = new Set(Object.keys(clips).map(function (k) { return clips[k] + '.mp3'; }));
  fs.readdirSync(outDir).forEach(function (f) { if (/\.mp3$/.test(f) && !keep.has(f)) fs.unlinkSync(path.join(outDir, f)); });
  var sorted = {}; Object.keys(clips).sort().forEach(function (k) { sorted[k] = clips[k]; });
  fs.writeFileSync(path.join(outDir, 'index.json'), JSON.stringify({ clips: sorted }) + '\n');
  return { clips: Object.keys(clips).length, kept: kept, lines: s.lines.length, missing: missing, seconds: secs, bytes: bytes, out: outDir };
}

// the gain that brings a take to the level of the others
function gainOf(m) { return Math.max(-12, Math.min(18, LEVEL - m.mean)); }

module.exports = { build: build, measure: measure, encode: encode, seconds: seconds, gainOf: gainOf, CLOSE: CLOSE };

if (require.main === module) {
  var story = process.argv[2], takes = process.argv[3];
  if (!story || !takes) { console.error('usage: node tools/keepers-vo/build.js <story> <takes-dir>'); process.exit(2); }
  var r = build(story, takes, null, process.argv.indexOf('--add') > 0);
  console.log(story + ': ' + r.clips + ' of ' + r.lines + ' lines recorded' + (r.kept ? ' (' + r.kept + ' kept as they were)' : '') + ', ' + Math.round(r.seconds / 6) / 10 + ' minutes, ' + (r.bytes / 1048576).toFixed(1) + ' MB → ' + path.relative(process.cwd(), r.out));
  if (r.missing.length) console.log('  no take yet for ' + r.missing.length + ': ' + r.missing.slice(0, 12).join(' ') + (r.missing.length > 12 ? ' …' : ''));
}
