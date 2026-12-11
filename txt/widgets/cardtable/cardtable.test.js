/* Headless checks for Card Table: the shell model (prefs, records, saves) and each game's engine
 * (ct-cribbage.test.js, ct-gin.test.js, ct-spades.test.js, ct-euchre.test.js).
 * Not loaded by the app (not in the manifest). Run: node txt/widgets/cardtable/cardtable.test.js
 * One game alone: node txt/widgets/cardtable/ct-gin.test.js */
'use strict';

function kit() {
  var T = { n: 0, fails: [], sec: '' };
  function fail(msg, extra) { T.fails.push((T.sec ? T.sec + ' › ' : '') + msg + (extra ? '\n    ' + extra : '')); }
  function show(v) { try { return JSON.stringify(v); } catch (e) { return String(v); } }
  T.section = function (name) { T.sec = name; };
  T.ok = function (v, msg) { T.n++; if (!v) fail(msg || 'expected truthy'); return !!v; };
  T.eq = function (a, b, msg) { T.n++; if (a !== b) { fail(msg || 'eq', 'got ' + show(a) + ', want ' + show(b)); return false; } return true; };
  T.deep = function (a, b, msg) { T.n++; if (show(a) !== show(b)) { fail(msg || 'deep', 'got ' + show(a) + '\n    want ' + show(b)); return false; } return true; };
  T.throws = function (fn, msg) { T.n++; try { fn(); } catch (e) { return true; } fail(msg || 'expected a throw'); return false; };
  T.run = function (fn, name) {
    try { fn(T); } catch (e) { fail((name || 'suite') + ' crashed: ' + (e && e.stack || e)); }
  };
  return T;
}
function report(T, label) {
  if (T.fails.length) {
    T.fails.forEach(function (f) { console.error('FAIL ' + f); });
    console.error(label + ': ' + T.fails.length + ' failed of ' + T.n + ' checks');
    process.exitCode = 1;
  } else console.log(label + ': ok — ' + T.n + ' checks');
}
function runOne(fn, name) { var T = kit(); T.run(fn, name); report(T, name); }

// ---------------- the shell's model ----------------
function shellTests(T) {
  var widget = null, css = [];
  global.window = { Cade: { loadCSS: function (p) { css.push(p); }, asset: function (p) { return 'widgets/cardtable/' + p; }, registerWidget: function (w) { widget = w; } } };
  delete require.cache[require.resolve('./cardtable.js')];
  var M = require('./cardtable.js');
  delete global.window;

  T.section('shell: registration');
  T.ok(widget && widget.name === 'Card Table', 'registers as “Card Table”');
  T.ok(widget && typeof widget.open === 'function', 'with an open()');
  T.ok(widget && widget.description.length <= 110, 'description fits in 110 characters');
  T.ok(widget && /(^|,)game(,|$)/.test(widget.tags), 'tagged game');
  T.deep(css, ['cardtable.css'], 'loads its stylesheet once');
  T.deep(M.GAMES.map(function (G) { return G.id; }), ['cribbage', 'gin', 'spades', 'euchre'], 'four games in order');

  T.section('shell: engines agree with the picker');
  M.GAMES.forEach(function (G) {
    var E = require('./' + G.file);
    T.eq(E.id, G.id, G.id + ': engine id');
    T.eq(E.seats, G.seats, G.id + ': seats');
    G.opts.forEach(function (spec) {
      spec.options.forEach(function (x) {
        var o = {}; o[spec.key] = x.v;
        T.eq(E.normOpts(o)[spec.key], x.v, G.id + ': engine accepts ' + spec.key + ' = ' + x.v);
      });
      T.eq(E.normOpts({})[spec.key], spec.def, G.id + ': same default for ' + spec.key);
    });
    T.ok(G.rules.length >= 4 && G.blurb.length > 40, G.id + ': has rules');
    T.ok(!/'/.test(G.blurb + G.rules.join('')), G.id + ': curly apostrophes in the rules');
    var g = E.newGame({}, 5), res = E.result(g);
    G.stats.forEach(function (f) { T.ok(typeof res.rec[f[0]] === 'number', G.id + ': result() reports ' + f[0]); });
    T.ok(typeof E.summary(g) === 'string' && E.summary(g).length > 3, G.id + ': summary');
  });

  T.section('shell: prefs');
  var p = M.normPrefs(null);
  T.eq(p.pace, 'brisk', 'default pace');
  T.eq(p.sound, false, 'sound off by default');
  T.eq(p.last, 'cribbage', 'starts on cribbage');
  T.eq(p.opts.cribbage.target, 121, 'cribbage to 121');
  T.eq(p.opts.spades.target, 500, 'spades to 500');
  T.eq(p.opts.euchre.stick, true, 'stick the dealer on');
  var p2 = M.normPrefs({ pace: 'warp', sound: 1, last: 'gin', opts: { gin: { target: 250, level: 'hard' }, euchre: { target: 3, stick: false }, cribbage: { manual: 'yes' } } });
  T.eq(p2.pace, 'brisk', 'unknown pace falls back');
  T.eq(p2.sound, true, 'sound on');
  T.eq(p2.last, 'gin', 'last game kept');
  T.deep(p2.opts.gin, { level: 'hard', target: 250 }, 'gin options kept');
  T.eq(p2.opts.euchre.target, 10, 'an unoffered target falls back');
  T.eq(p2.opts.euchre.stick, false, 'stick off kept');
  T.eq(p2.opts.cribbage.manual, false, 'a non-boolean option falls back');

  T.section('shell: records');
  var st = M.normStats({ gin: { games: 2, wins: 5, losses: 1, streak: 9, gins: -3, bestHand: 'x' }, bogus: {} });
  T.eq(st.gin.games, 6, 'games at least wins + losses');
  T.eq(st.gin.streak, 5, 'streak no longer than wins');
  T.eq(st.gin.bestStreak, 5, 'best streak at least the streak');
  T.eq(st.gin.gins, 0, 'negative counts dropped');
  T.eq(st.gin.bestHand, 0, 'junk dropped');
  T.ok(!st.bogus, 'unknown games dropped');
  T.ok(st.cribbage && st.spades && st.euchre, 'every game present');
  var s = M.normStats(null);
  var notes = M.recordGame(s, 'cribbage', { won: true, margin: 31, rec: { bestHand: 24, bestCrib: 8, bestPeg: 6, skunks: 1, skunked: 0 } }, 1);
  T.eq(s.cribbage.games, 1, 'one game'); T.eq(s.cribbage.wins, 1, 'one win'); T.eq(s.cribbage.streak, 1, 'streak 1');
  T.eq(s.cribbage.bestHand, 24, 'best hand'); T.eq(s.cribbage.skunks, 1, 'skunk counted'); T.eq(s.cribbage.bestMargin, 31, 'margin');
  T.eq(notes.length, 0, 'no “new best” notes on the very first game');
  M.recordGame(s, 'cribbage', { won: true, margin: 5, rec: { bestHand: 12, skunks: 0 } }, 2);
  notes = M.recordGame(s, 'cribbage', { won: true, margin: 40, rec: { bestHand: 29, skunks: 1 } }, 3);
  T.eq(s.cribbage.bestHand, 29, 'best hand is a maximum');
  T.eq(s.cribbage.skunks, 2, 'skunks add up');
  T.eq(s.cribbage.bestStreak, 3, 'streak of three');
  T.ok(notes.some(function (n) { return /29/.test(n); }), 'a note for the new best hand');
  T.ok(notes.some(function (n) { return /3 wins in a row/.test(n); }), 'a note for the streak');
  M.recordGame(s, 'cribbage', { won: false, margin: -20, rec: { bestHand: 4, skunked: 1 } }, 4);
  T.eq(s.cribbage.streak, 0, 'a loss ends the streak');
  T.eq(s.cribbage.bestStreak, 3, 'best streak kept');
  T.eq(s.cribbage.losses, 1, 'one loss');
  T.eq(s.cribbage.skunked, 1, 'skunked counted');
  T.deep(M.normStats(JSON.parse(JSON.stringify(s))).cribbage, s.cribbage, 'records survive a round trip');

  T.section('shell: saves');
  var E = require('./ct-gin.js'), g = E.newGame({ level: 'easy' }, 42);
  g.ev.push({ t: 'x' });
  var nev = g.ev.length, env = M.packSave('gin', g, E.summary(g), 7);
  T.ok(!('ev' in env.g), 'events are not saved');
  T.eq(g.ev.length, nev, 'the live game keeps its events');
  var back = JSON.parse(JSON.stringify(env));
  T.ok(M.readSave(back, 'gin'), 'a save reads back');
  T.ok(E.normGame(M.readSave(back, 'gin').g), 'and the engine accepts it');
  T.eq(M.readSave(back, 'spades'), null, 'a save for another game is refused');
  T.eq(M.readSave({ v: 2, gid: 'gin', g: back.g }, 'gin'), null, 'an unknown version is refused');
  T.eq(M.readSave(null, 'gin'), null, 'nothing saved');
  var over = JSON.parse(JSON.stringify(env)); over.g.phase = 'over';
  T.eq(M.readSave(over, 'gin'), null, 'a finished game is not offered to resume');
}

function main() {
  var T = kit();
  T.run(shellTests, 'shell');
  ['./ct-cribbage.test.js', './ct-gin.test.js', './ct-spades.test.js', './ct-euchre.test.js'].forEach(function (f) { T.run(require(f), f); });
  report(T, 'cardtable');
}

module.exports = { kit: kit, report: report, runOne: runOne };
if (require.main === module) main();
