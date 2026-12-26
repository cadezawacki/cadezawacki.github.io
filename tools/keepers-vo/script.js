/* A Keepers story's recording script: the game's spoken lines, with directions
 * for the voice that only the recording ever sees.
 *
 *   node tools/keepers-vo/script.js <story>           check the script against the game
 *   node tools/keepers-vo/script.js <story> --draft   print a script with no directions yet
 *   node tools/keepers-vo/script.js <story> --json    the lines as the voice is sent them
 *   require('./script.js').load('<story>')            → { lines, problems, says }
 *
 * tools/keepers-vo/scripts/<story>.txt holds one block per line:
 *
 *   === <key> <who> [tone]        (a tone: how the line sounds in the game, build.js TONES)
 *   [Quiet, measured narration] The words, as the game has them. [pause] More words.
 *
 *   [square brackets]  a direction: tone, pace, a pause, a breath. Never shown, never spoken.
 *   {shown|spoken}     the game shows the left; the voice is given the right ("{1974|nineteen seventy-four}")
 *   say Word = Wurd    at the top of the file: how a name is spelled for the voice, wherever it comes up
 *   # ...              a note
 *
 * Capitals (emphasis), punctuation and line breaks (pauses) may differ from the
 * game. The words may not: a block whose words aren't the game's is a problem,
 * and so is a line with no block, or a block with no line.
 *
 * Of a story listed in keepers-voice.js's SCENES only the big scenes are recorded: its script
 * holds the lines of those, and the rest of the game's lines need no block. A scene is played
 * whole or not at all, so every piece of its message must be there (keepers-voice.js: piecesOf,
 * with the people SCENES names). */
'use strict';
var fs = require('fs');
var path = require('path');
var linesOf = require('./lines.js').linesOf;

var DIR = path.join(__dirname, 'scripts');
var TAG = /\[[^\[\]]*\]/g, ALIAS = /\{([^{}|]*)\|([^{}|]*)\}/g;

// the stories with only their big scenes recorded
function some(story) { return !!require('../../txt/widgets/keepers/keepers-voice.js').SCENES[story]; }
function file(story) { return path.join(DIR, story + '.txt'); }
// the words alone: what must not change between the game and the script
function words(s) { return String(s).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, ''); }
function tidy(s) { return s.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\s+([.,;:!?…])/g, '$1').trim(); }
// what the game shows of a block, and what the voice is sent
function shown(body) { return tidy(body.replace(TAG, ' ').replace(ALIAS, '$1')); }
function spoken(body, says) {
  var s = body.replace(ALIAS, '$2');
  (says || []).forEach(function (r) {
    var re = new RegExp('(^|[^A-Za-z])' + r[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![A-Za-z])', 'g');
    s = s.split(/(\[[^\[\]]*\])/).map(function (part, i) { return i % 2 ? part : part.replace(re, '$1' + r[1]); }).join('');
  });
  return s.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').trim();
}

function parse(text) {
  var blocks = [], says = [], cur = null, problems = [];
  text.split(/\r?\n/).forEach(function (l, n) {
    var m;
    if (/^#/.test(l)) return;
    if ((m = l.match(/^===\s*(\S+)\s+(\S+)(?:\s+(\S+))?\s*$/))) { cur = { key: m[1], who: m[2] === 'narrator' ? null : m[2], tone: m[3] || '', body: [], at: n + 1 }; blocks.push(cur); return; }
    if (!cur && (m = l.match(/^say\s+(\S.*?)\s*=\s*(\S.*?)\s*$/))) { says.push([m[1], m[2]]); return; }
    if (!l.trim()) return;
    if (!cur) { problems.push('line ' + (n + 1) + ': text before the first block'); return; }
    cur.body.push(l.trim());
  });
  blocks.forEach(function (b) { b.body = b.body.join('\n'); });
  return { blocks: blocks, says: says, problems: problems };
}

function load(story) {
  var game = linesOf(story), byKey = new Map(game.map(function (l) { return [l.key, l]; }));
  var src = fs.existsSync(file(story)) ? fs.readFileSync(file(story), 'utf8') : '';
  var p = parse(src), problems = p.problems.slice(), seen = new Set(), lines = [];
  p.blocks.forEach(function (b) {
    var g = byKey.get(b.key), where = 'block ' + b.key + ' (line ' + b.at + ')';
    if (seen.has(b.key)) { problems.push(where + ': a second block for this line'); return; }
    seen.add(b.key);
    if (!g) { problems.push(where + ': the game has no such line now: ' + JSON.stringify(shown(b.body).slice(0, 70))); return; }
    if (g.who !== b.who) problems.push(where + ': the game gives this line to ' + (g.who || 'narrator'));
    var a = words(shown(b.body)), w = words(g.said);
    if (a !== w) {
      var i = 0; while (i < a.length && a[i] === w[i]) i++;
      problems.push(where + ': the words differ from the game’s at “…' + w.slice(Math.max(0, i - 20), i + 20) + '…” (script: “…' + a.slice(Math.max(0, i - 20), i + 20) + '…”)');
    }
    if (/[\[\]{}]/.test(b.body.replace(TAG, '').replace(ALIAS, ''))) problems.push(where + ': a stray bracket or brace');
    lines.push({ key: b.key, who: b.who, tone: b.tone, said: g.said, body: b.body, text: spoken(b.body, p.says) });
  });
  if (!some(story)) game.forEach(function (g) { if (!seen.has(g.key)) problems.push('no block for ' + (g.who || 'narrator') + ' ' + g.key + ': ' + JSON.stringify(g.said.slice(0, 70))); });
  return { lines: lines, problems: problems, says: p.says, game: game };
}

// a script with every line and no directions: where a new story's script starts
function draft(story) {
  var KV = require('../../txt/widgets/keepers/keepers-voice.js');
  return linesOf(story).map(function (l) {
    var paras = l.text.split(/\n+/).map(KV.clean).filter(Boolean).join('\n');
    return '=== ' + l.key + ' ' + (l.who || 'narrator') + '\n' + (words(paras) === words(l.said) ? paras : l.said) + '\n';
  }).join('\n');
}

module.exports = { load: load, some: some, draft: draft, parse: parse, shown: shown, spoken: spoken, words: words, file: file };

if (require.main === module) {
  var story = process.argv[2];
  if (!story) { console.error('usage: node tools/keepers-vo/script.js <story> [--draft]'); process.exit(2); }
  if (process.argv.indexOf('--draft') > 0) { fs.writeFileSync(1, draft(story)); process.exit(0); }
  var r = load(story), by = {};
  if (process.argv.indexOf('--json') > 0) { fs.writeFileSync(1, JSON.stringify(r.lines.map(function (l) { return { key: l.key, who: l.who || 'narrator', said: l.said, text: l.text }; }), null, 1) + '\n'); process.exit(r.problems.length ? 1 : 0); }
  r.lines.forEach(function (l) {
    var v = by[l.who || 'narrator'] || (by[l.who || 'narrator'] = { n: 0, said: 0, sent: 0 });
    v.n++; v.said += l.said.length; v.sent += l.text.length;
  });
  var tot = { n: 0, said: 0, sent: 0 };
  Object.keys(by).forEach(function (k) {
    var v = by[k]; tot.n += v.n; tot.said += v.said; tot.sent += v.sent;
    console.log('  ' + (k + '          ').slice(0, 10) + String(v.n).padStart(4) + ' lines' + String(v.said).padStart(8) + ' spoken' + String(v.sent).padStart(8) + ' sent');
  });
  console.log(story + ': ' + tot.n + ' of ' + r.game.length + ' lines scripted' + (some(story) ? ' (its big scenes)' : '') + ', ' + tot.said + ' characters spoken, ' + tot.sent + ' sent (directions are billed too)');
  var digits = r.lines.filter(function (l) { return /\d/.test(l.text.replace(TAG, '')); });
  if (digits.length) console.log('  ' + digits.length + ' line(s) leave figures to the voice’s own reading: ' + digits.map(function (l) { return l.key; }).join(' '));
  r.problems.forEach(function (p) { console.log('  ! ' + p); });
  process.exit(r.problems.length ? 1 : 0);
}
