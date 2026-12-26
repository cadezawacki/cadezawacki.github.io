/* Node test for keepers-night.js (the Night Desk) and its bank of cases: node keepers-night.test.js
 * Every case has one evening that fits what was said, and in it the one who took it was alone with it at the hour it
 * went. In the Small Hours that one's every word is false, and nobody else's is. The hints are true, a night never goes
 * twice to the same place, and the night is the same for everybody. */
'use strict';
var fs = require('fs'), N = require('./keepers-night.js'), P = require('./keepers-games.js')._pure, bank = N.bank(), n = 0, bad = 0;
function ok(c, m) { n++; if (!c) { bad++; if (bad < 25) console.error('FAIL: ' + m); } }
function eq(a, b, m) { ok(JSON.stringify(a) === JSON.stringify(b), (m || '') + ' ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b)); }

// ---------------------------------------------------------------- the bank
eq(bank.length, 3, 'three levels');
bank.forEach(function (list, lv) {
  var L = N.LEVELS[lv], seen = {};
  ok(list.length >= 120, 'months of cases at ' + L.name + ' (' + list.length + ')');
  list.forEach(function (line) {
    var c = N.parse(line); ok(!seen[line], 'the same case twice: ' + line); seen[line] = 1;
    ok(c.g.length === L.who * 3 && c.g.every(function (p) { return p >= 0 && p < L.at; }) && c.thief < L.who && c.hour < 3 && c.say.length >= L.who, 'a whole case: ' + line);
  });
});

// ---------------------------------------------------------------- the nights
var start = '2026-12-20', nights = 140, faces = {}, places = {}, took = {};
for (var i = 0; i < nights; i++) {
  var date = N.addDays(start, i), night = [0, 1, 2].map(function (lv) { return N.make(date, lv); });
  eq(night.map(function (c) { return c.set; }).filter(function (s, j, a) { return a.indexOf(s) === j; }).length, 3, date + ': three different places');
  night.forEach(function (c, lv) {
    var w = c.id + ': ', spec = c.spec, g = spec.answer, found = P.alibiSolve(spec, 3), when = spec.when, at = c.at;
    eq(found.length, 1, w + 'one evening');
    ok(found[0] && Object.keys(g).every(function (k) { return found[0][k] === g[k]; }), w + 'and it is the answer');
    // the hour it went and the place: from the words, as a player would
    var set = N.SETS.filter(function (s) { return s.id === c.set; })[0], pl = set.at.filter(function (p) { return p[2] === at; })[0], T = when.filter(function (t) { return { nine: 'nine', ten: 'ten', eleven: 'eleven', twelve: 'midnight' }[t.id] === c.hour; })[0];
    ok(pl && T, w + 'the question names an hour and a place there is');
    ok(spec.where.some(function (p) { return p.id === pl[0]; }), w + 'the place is on the grid');
    eq(spec.who.filter(function (p) { return g[p.id + '@' + T.id] === pl[0]; }).map(function (p) { return p.id; }), [c.thief], w + 'who took it was alone with it');
    eq(spec.where.length, N.LEVELS[lv].at, w + 'places'); eq(spec.who.length, N.LEVELS[lv].who, w + 'people'); eq(!!spec.liar, lv === 2, w + 'a liar only in the Small Hours');
    spec.notes.forEach(function (q) {
      var v = P.alibiTest(spec, q.is, g), lies = lv === 2 && q.who === c.thief;
      eq(v, lies ? -1 : 1, w + '“' + q.text + '”');
      ok(/^[A-Z].*\.$/.test(q.text) && !/undefined|NaN|[{}]/.test(q.text + q.by), w + 'a sentence: ' + q.text);
    });
    if (lv === 2) ok(spec.notes.some(function (q) { return q.who === c.thief; }), w + 'the liar says something');
    ok(!/undefined|NaN|[{}]/.test([c.name, c.setting, c.brief, c.ask, c.why].concat(c.hints).join(' ')), w + 'nothing left open: ' + c.why);
    ok(c.name.charAt(0) === c.name.charAt(0).toUpperCase() && c.brief.indexOf(c.hour) > 0, w + 'the brief names the hour');
    ok(c.why.indexOf(c.who.filter(function (p) { return p.id === c.thief; })[0].name) >= 0, w + 'the reason names who');
    // hints: a square of the answer each, or somebody who can be trusted; never the one who took it
    var th = c.who.filter(function (p) { return p.id === c.thief; })[0].name;
    eq(c.hints.length, 3, w + 'hints');
    c.hints.forEach(function (h) {
      ok(h.indexOf(th) < 0, w + 'a hint doesn’t give the name away: ' + h);
      var who = c.who.filter(function (p) { return h.indexOf(p.name + ' ') === 0; })[0]; ok(who, w + h);
      if (/telling the truth/.test(h)) return;
      var hp = set.at.filter(function (p) { return h.indexOf(' ' + p[2] + ' ') > 0; })[0], ht = when.filter(function (t) { return h.indexOf('at ' + { nine: 'nine', ten: 'ten', eleven: 'eleven', twelve: 'midnight' }[t.id] + '.') > 0; })[0];
      ok(hp && ht && who && g[who.id + '@' + ht.id] === hp[0], w + 'a true hint: ' + h);
    });
    c.who.forEach(function (p) { faces[p.id] = 1; }); places[c.set] = 1; took[c.name] = 1;
  });
  eq(night[0].no + 2, night[2].no, 'numbered in a row'); ok(night[0].no > 0, 'from one up');
}
eq(N.make('2026-12-25', 1), N.make('2026-12-25', 1), 'the same for everybody');
eq(Object.keys(faces).length, N.CAST.length, 'everyone gets a turn'); eq(Object.keys(places).length, N.SETS.length, 'every place too');
ok(Object.keys(took).length >= N.SETS.length * 3 - 4, 'and nearly everything goes missing sooner or later (' + Object.keys(took).length + ')');
N.SETS.forEach(function (s) { ok(s.at.length === 4 && s.things.length >= 3 && s.things.every(function (t) { return s.at.some(function (p) { return p[0] === t[1]; }) && /\{N\}/.test(t[2]); }), s.id + ': four places, and each thing was in one of them'); });

// ---------------------------------------------------------------- the calendar
eq(N.addDays('2026-12-31', 1), '2027-01-01'); eq(N.addDays('2028-03-01', -1), '2028-02-29');
eq(N.tonight(new Date(2026, 11, 25, 5, 59)), '2026-12-24', 'before six it is still last night'); eq(N.tonight(new Date(2026, 11, 25, 6, 1)), '2026-12-25');
ok(Math.abs(N.moon('2026-12-24') - 0.5) < 0.04, 'the full moon of December 24, 2026'); var m = N.moon('2027-01-07'); ok(m < 0.04 || m > 0.96, 'and the new one of January 7');

ok(!/colour|\bgrey\b|neighbour|harbour|theatre/i.test(fs.readFileSync(__dirname + '/keepers-night.js', 'utf8')), 'American spelling');
if (bad) { console.error('keepers-night: ' + bad + ' of ' + n + ' checks FAILED'); process.exit(1); }
console.log('keepers-night: ok — ' + n + ' checks, ' + bank.map(function (b) { return b.length; }).join('+') + ' cases');
