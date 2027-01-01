/* Shared helpers for Keepers story tests (node only).
 *   var K = require('./keepers-testkit.js');
 *   var t = K.tester();                       // t.ok(cond, msg), t.done(label) → exits non-zero on failure
 *   var s = new K.Session(STORY, t, { mode: 'free' });
 *   s.cmd('A', 'look'); s.walk('B', 'room_id'); s.go('A', 'room_id'); s.solve('A', 'puzzle_id');
 *   s.has('A', 'item'), s.flag('f'), s.clue('c'), s.room('A'), s.saw('A', /re/), s.last('A')
 *   s.seat('A', 'B', 'C')                      // three or four players: these seats are taken (a join event each)
 *   s.all('look')  s.each(function (pl) { … }) // … and something every one of them does
 *   K.dump(s, file)                           // the playthrough as event bodies, for the browser test
 * Set VERBOSE (-v on the command line) to print every exchange. */
'use strict';
var E = require('./keepers-engine.js');
var VERBOSE = process.argv.indexOf('-v') >= 0;
var NAMES = { A: 'Ann', B: 'Ben', C: 'Cleo', D: 'Dan' };

function tester() {
  var t = { failures: 0, checks: 0 };
  t.ok = function (c, msg) { t.checks++; if (!c) { t.failures++; console.error('FAIL: ' + msg); } };
  t.done = function (label) {
    if (t.failures) { console.error(label + ': ' + t.failures + ' of ' + t.checks + ' checks FAILED'); process.exit(1); }
    console.log(label + ': ok — ' + t.checks + ' checks');
  };
  return t;
}

function Session(story, t, opts) {
  this.story = story; this.t0 = t;
  this.g = new E.Game(story, Object.assign({ debug: true }, opts || {}));
  this.n = {}; this.lanes = {};
  this.t = 1000;
  var self = this; this.seats = E.lanes(story);
  this.seats.forEach(function (pl) { self.n[pl] = 0; self.lanes[pl] = []; });
}
Session.prototype.seat = function () {
  var self = this, list = arguments.length ? [].slice.call(arguments) : this.seats;
  list.forEach(function (pl) { self.t0.ok(self.ev(pl, { type: 'join', name: NAMES[pl] }), pl + ' could not sit down'); });
};
Session.prototype.each = function (fn) { this.seats.forEach(fn); };
Session.prototype.ev = function (pl, body, at) {
  var e = Object.assign({ by: pl, n: ++this.n[pl], t: at != null ? at : (this.t += 10) }, body);
  this.lanes[pl].push(e);
  this.g.add([e]);
  var good = this.g.results[pl + ':' + e.n];
  if (VERBOSE) this.g.log.filter(function (m) { return m.ev === pl + ':' + e.n && m.to === pl && m.k !== 'fx'; }).forEach(function (m) { console.log('   [' + pl + ' ' + m.k + '] ' + (m.npc ? m.npc + ': ' : '') + String(m.text).slice(0, 160).replace(/\n/g, ' / ')); });
  return good;
};
Session.prototype.cmd = function (pl, text, expectFail) {
  if (VERBOSE) console.log(pl + '> ' + text);
  var p = this.g.parse(pl, text);
  if (!p.ev) { this.t0.ok(!!expectFail, pl + ' could not parse "' + text + '": ' + (p.error || JSON.stringify(p))); return false; }
  var good = this.ev(pl, p.ev);
  if (!expectFail) this.t0.ok(good, pl + ' "' + text + '" was refused: ' + this.last(pl));
  return good;
};
Session.prototype.solve = function (pl, pid) { var good = this.ev(pl, { type: 'solve', pid: pid }); this.t0.ok(good && this.g.state.solved[pid], pl + ' could not solve ' + pid); };
Session.prototype.last = function (pl) { var m = this.g.msgsFor(pl).filter(function (x) { return x.k !== 'fx'; }); return m.slice(-3).map(function (x) { return x.text; }).join(' | ').slice(0, 300); };
Session.prototype.saw = function (pl, re) { return this.g.msgsFor(pl).some(function (m) { return re.test(m.text); }); };
Session.prototype.room = function (pl) { return this.g.state.p[pl].room; };
// Walk room by room (typing directions), over any exits the player may use now.
Session.prototype.walk = function (pl, roomId) {
  var st = this.g.state, story = this.story, from = st.p[pl].room, self = this;
  if (from === roomId) return;
  var prev = {}, q = [from], seen = {}; seen[from] = 1;
  while (q.length) {
    var r = q.shift(), ex = story.rooms[r].exits || {};
    Object.keys(ex).forEach(function (d) {
      var x = ex[d], to = typeof x === 'string' ? x : x.to;
      if (seen[to]) return;
      if (typeof x === 'object' && x.if) { var save = st.p[pl].room; st.p[pl].room = r; var okx = self.g.cond(pl, x.if); st.p[pl].room = save; if (!okx) return; }
      seen[to] = 1; prev[to] = [r, d]; q.push(to);
    });
  }
  if (!prev[roomId]) { this.t0.ok(false, pl + ' has no way from ' + from + ' to ' + roomId); return; }
  var path = [], cur = roomId;
  while (cur !== from) { path.unshift(prev[cur][1]); cur = prev[cur][0]; }
  path.forEach(function (d) { self.cmd(pl, d); });
  this.t0.ok(this.room(pl) === roomId, pl + ' walked to ' + roomId + ' (at ' + this.room(pl) + ')');
};
Session.prototype.go = function (pl, roomId) {
  var name = this.story.rooms[roomId].name;
  var good = this.ev(pl, { type: 'go', to: roomId, text: 'go to ' + name });
  this.t0.ok(good && this.room(pl) === roomId, pl + ' could not travel to ' + roomId + ' (at ' + this.room(pl) + '): ' + this.last(pl));
};
Session.prototype.has = function (pl, item) { return this.g.state.items[item] === pl; };
Session.prototype.flag = function (f) { return !!this.g.state.flags[f]; };
Session.prototype.clue = function (c) { return !!this.g.state.clues[c]; };
// every event so far; with a command, everyone who is in the game types it
Session.prototype.all = function (text) {
  var self = this;
  if (text != null) { this.seats.forEach(function (pl) { if (self.g.state.p[pl].joined) self.cmd(pl, text); }); return; }
  return Object.keys(this.lanes).reduce(function (a, pl) { return a.concat(self.lanes[pl]); }, []);
};


function dump(s, file) {
  var bodies = s.all().slice().sort(E.order).map(function (e) { var o = {}; for (var k in e) if (k !== 'n' && k !== 't') o[k] = e[k]; return o; });
  require('fs').writeFileSync(file, JSON.stringify(bodies));
}
module.exports = { E: E, tester: tester, Session: Session, dump: dump, VERBOSE: VERBOSE };
