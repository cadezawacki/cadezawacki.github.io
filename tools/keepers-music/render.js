/* Record the Keepers' music for the music player (music.html).
 *
 *   node tools/keepers-music/render.js [theme ...] [--secs 150] [--out playlists/keepers]
 *
 * The game makes its music as it plays (txt/widgets/keepers/keepers-audio.js: no
 * audio files). This plays each theme into an offline audio context in headless
 * Chromium, with the dice loaded the same way every time (so a re-run gives the
 * same recording), then fades the end, evens the loudness and writes an MP3:
 *
 *   playlists/keepers/<Title>.mp3        one per theme, in TRACKS order
 *
 * The playlist in music.html lists them in the same order. Needs Playwright's
 * Chromium and ffmpeg (with libmp3lame). */
'use strict';
var fs = require('fs');
var path = require('path');
var cp = require('child_process');
var { chromium } = require('playwright');

var ROOT = path.join(__dirname, '..', '..');
var AUDIO = path.join(ROOT, 'txt', 'widgets', 'keepers', 'keepers-audio.js');

// theme → title, in playlist order (every theme the stories play); a third entry sets
// the length and fade for a theme with an ending of its own (epilogue slows, holds and rests)
var TRACKS = [
  ['title', 'Forgotten Things'],
  ['village', 'Market Day'],
  ['road', 'The Long Road'],
  ['evening', 'Lamplight'],
  ['mystery', 'Footprints'],
  ['past', 'Old Photographs'],
  ['night', 'After Hours'],
  ['cold', 'Cold City'],
  ['intrigue', 'Dead Drop'],
  ['rails', 'Night Train'],
  ['sleeper', 'Sleeper Car'],
  ['tension', 'Something Is Wrong'],
  ['finale', 'Every Piece in Place'],
  ['epilogue', 'Goodnight', { secs: 105, fade: 2.5 }]
];
var RATE = 44100;
var LOUD = -11;     // integrated loudness, LUFS (the other playlists sit near -8)
var PEAK = -1;      // true peak, dBTP
var FADE = 8;       // seconds of fade at the end

function fileOf(title) { return title.replace(/[^A-Za-z0-9 ]/g, '').trim().replace(/ +/g, '_') + '.mp3'; }
function seedOf(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

function wav(int16, channels, rate) {
  var data = Buffer.from(int16.buffer, int16.byteOffset, int16.byteLength), h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(channels, 22); h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * channels * 2, 28); h.writeUInt16LE(channels * 2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

async function main() {
  var args = process.argv.slice(2), secs = 150, out = path.join(ROOT, 'playlists', 'keepers'), only = [];
  for (var i = 0; i < args.length; i++) {
    if (args[i] === '--secs') secs = +args[++i];
    else if (args[i] === '--out') out = path.resolve(args[++i]);
    else only.push(args[i]);
  }
  var list = TRACKS.filter(function (t) { return !only.length || only.indexOf(t[0]) >= 0; });
  if (!list.length) throw new Error('no such theme: ' + only.join(', '));
  fs.mkdirSync(out, { recursive: true });
  var tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'keepers-music-'));

  var browser = await chromium.launch();
  try {
    var page = await browser.newPage();
    var got = null;
    await page.route('http://capture.invalid/**', function (route) { got = route.request().postDataBuffer(); route.fulfill({ status: 204 }); });
    await page.setContent('<!doctype html><title>render</title>');
    for (var k = 0; k < list.length; k++) {
      var theme = list[k][0], title = list[k][1], t0 = Date.now(), own = list[k][2] || {};
      var len = own.secs || secs, fade = own.fade || FADE;
      // a fresh page each time, so nothing carries over between themes
      await page.setContent('<!doctype html><title>render</title>');
      await page.evaluate(function (seed) {
        var a = seed >>> 0;
        Math.random = function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      }, seedOf(theme));
      await page.addScriptTag({ path: AUDIO });
      got = null;
      var info = await page.evaluate(async function (o) {
        var len = Math.ceil(o.rate * o.secs);
        var ctx = new OfflineAudioContext(2, len, o.rate);
        var eng = window.__KeepersAudio.create({ context: ctx, music: 1, sfx: 0 });
        await eng.unlock();
        eng.music(o.theme);
        for (var t = 0.25; t < o.secs + 0.25; t += 0.25) eng._pump(t);   // as its timer would, a little at a time
        var buf = await ctx.startRendering();
        var L = buf.getChannelData(0), R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L, n = L.length;
        var pcm = new Int16Array(n * 2), peak = 0;
        for (var i = 0; i < n; i++) {
          var l = L[i], r = R[i];
          if (Math.abs(l) > peak) peak = Math.abs(l); if (Math.abs(r) > peak) peak = Math.abs(r);
          pcm[2 * i] = Math.max(-32768, Math.min(32767, Math.round(l * 32767)));
          pcm[2 * i + 1] = Math.max(-32768, Math.min(32767, Math.round(r * 32767)));
        }
        await fetch('http://capture.invalid/pcm', { method: 'POST', body: pcm.buffer });
        return { n: n, peak: peak };
      }, { theme: theme, secs: len, rate: RATE });
      if (!got || got.length !== info.n * 4) throw new Error(theme + ': the recording did not come back whole');
      var pcm = new Int16Array(got.buffer.slice(got.byteOffset, got.byteOffset + got.length));
      var w = path.join(tmp, theme + '.wav');
      fs.writeFileSync(w, wav(pcm, 2, RATE));
      var mp3 = path.join(out, fileOf(title));
      var r = cp.spawnSync('ffmpeg', ['-hide_banner', '-nostdin', '-loglevel', 'error', '-y', '-i', w,
        '-af', 'afade=t=out:st=' + (len - fade) + ':d=' + fade + ',loudnorm=I=' + LOUD + ':TP=' + PEAK + ':LRA=11,aresample=' + RATE,
        '-c:a', 'libmp3lame', '-q:a', '6', '-ac', '2',
        '-metadata', 'title=' + title, '-metadata', 'album=The Keepers of Forgotten Things', '-metadata', 'track=' + (TRACKS.indexOf(list[k]) + 1) + '/' + TRACKS.length,
        mp3], { encoding: 'utf8' });
      if (r.status !== 0) throw new Error('ffmpeg: ' + (r.stderr || r.error));
      fs.unlinkSync(w);
      console.log(theme.padEnd(9) + ' → ' + path.relative(ROOT, mp3) + '  ' + (fs.statSync(mp3).size / 1048576).toFixed(2) + ' MB  peak ' + info.peak.toFixed(2) + '  ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
    }
  } finally {
    await browser.close();
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* ignore */ }
  }
}

module.exports = { TRACKS: TRACKS, fileOf: fileOf };
if (require.main === module) main().catch(function (e) { console.error(e.stack || e); process.exit(1); });
