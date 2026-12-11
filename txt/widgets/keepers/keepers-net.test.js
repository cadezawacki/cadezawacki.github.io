/* node keepers-net.test.js — links, sealing, clocks, and two players over the
 * same-device transport (BroadcastChannel + a localStorage stand-in), with the
 * engine on both ends: live play, one player in the Hush, the merge after. */
'use strict';
var mem = {};
globalThis.localStorage = {
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; },
  setItem: function (k, v) { mem[k] = String(v); },
  removeItem: function (k) { delete mem[k]; }
};
var N = require('./keepers-net.js');
var E = require('./keepers-engine.js');
var story = require('./keepers-story.js');

var checks = 0;
function ok(c, msg) { checks++; if (!c) { console.error('FAIL: ' + msg); process.exit(1); } }
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function until(fn, ms, what) {
  var t0 = Date.now();
  return new Promise(function (res, rej) {
    (function poll() {
      if (fn()) return res();
      if (Date.now() - t0 > (ms || 5000)) return rej(new Error('timeout: ' + what));
      setTimeout(poll, 25);
    })();
  });
}

(async function () {
  // ---- links
  var g = N.newGame({ db: 'https://example-default-rtdb.firebaseio.com', mode: 'turns' });
  ok(N.validId(g.id) && N.validKey(g.key), 'ids and keys');
  var link = N.encodeLink('https://cade.example/txt.html#old', g);
  ok(/^https:\/\/cade\.example\/txt\.html#keepers=[A-Za-z0-9_-]+$/.test(link), 'link shape ' + link);
  var d = N.decodeLink(link);
  ok(d && d.id === g.id && d.key === g.key && d.db === g.db && d.mode === 'turns' && d.story === 'ambry', 'link round trip');
  ok(N.decodeLink(link.split('=')[1]).id === g.id, 'bare payload decodes');
  ok(N.decodeLink('#keepers=abc') === null && N.decodeLink('') === null, 'junk rejected');
  ok(!N.validDb('javascript:alert(1)') && !N.validDb('https://u:p@x.com') && N.validDb('local'), 'db urls checked');

  // ---- sealing
  var ct = await N.seal(g.key, g.id, 'ev/A/5', { a: 1 });
  ok(/^1\.[A-Za-z0-9_-]+$/.test(ct), 'sealed form');
  ok((await N.open(g.key, g.id, 'ev/A/5', ct)).a === 1, 'opens in its slot');
  ok((await N.open(g.key, g.id, 'ev/B/5', ct)) === null, 'moved ciphertext does not open');
  ok((await N.open(N.newKey(), g.id, 'ev/A/5', ct)) === null, 'wrong key does not open');
  ok(N.validEvent({ by: 'A', n: 7, t: 1, type: 'act' }, 'A', '7') && !N.validEvent({ by: 'A', n: 7, t: 1, type: 'act' }, 'B', '7'), 'event slot check');

  // ---- clock
  var c = new N.Clock(0);
  var t1 = c.next(); c.see(t1 + 5000); var t2 = c.next();
  ok(t2 > t1 + 5000, 'lamport after seen');
  c.see(Date.now() + 10 * 86400000);
  ok(c.next() < Date.now() + 86400000, 'far-future times ignored');

  // ---- two players, same device
  var lg = N.newGame({ db: 'local', mode: 'free' });
  await N.createNode(lg);
  function player(role) {
    var game = new E.Game(story, { mode: lg.mode });
    var P = { role: role, game: game, status: null, partner: null, meta: null, full: 0, gone: null };
    P.s = N.connect({
      db: 'local', id: lg.id, key: lg.key, role: role, store: N.memStore(null),
      onEvents: function (evs) { var r = game.add(evs); if (r.full) P.full++; },
      onStatus: function (s) { P.status = s; },
      onPresence: function (p) { P.partner = p; },
      onMeta: function (m) { P.meta = m; },
      onGone: function (t) { P.gone = t; }
    });
    P.cmd = function (text) {
      var r = game.parse(role, text);
      ok(r.ev, role + ' parses ' + text + ' → ' + (r.error || ''));
      P.s.push(r.ev);
    };
    return P;
  }
  var A = player('A'), B = player('B');
  await A.s.start(); await B.s.start();
  ok(await B.s.synced(3000), 'synced resolves');
  ok(A.status === 'online' && B.status === 'online', 'both online');
  await until(function () { return A.meta && B.meta; }, 3000, 'meta');
  ok(B.meta.mode === 'free' && B.meta.story === 'ambry', 'meta readable by the guest');
  A.s.push({ type: 'name', name: 'Ada' });
  B.s.push({ type: 'join', name: 'Bea' });
  await until(function () { return A.game.state.p.B.joined && B.game.state.p.A.name === 'Ada'; }, 3000, 'join');
  ok(A.game.state.p.B.name === 'Bea', 'A sees B joined');
  await until(function () { return A.partner && A.partner.on && B.partner && B.partner.on; }, 4000, 'presence');
  A.cmd('look'); B.cmd('look'); A.cmd('north'); B.cmd('say hello there');
  await until(function () { return A.game.events.length === B.game.events.length && A.game.events.length >= 6; }, 3000, 'live sync');
  ok(JSON.stringify(A.game.state) === JSON.stringify(B.game.state), 'same state live');
  ok(A.game.msgsFor('A').some(function (m) { return m.k === 'chat' && m.text === 'hello there'; }), 'chat arrives');

  // ---- B goes into the Hush; both keep playing
  mem['cade-keepers-local-offline-B'] = '1';
  await until(function () { return B.status === 'offline'; }, 4000, 'B offline');
  await until(function () { return A.partner && !A.partner.on; }, 9000, 'A sees B gone');
  var nA = A.game.events.length;
  B.cmd('look'); B.cmd('wait'); A.cmd('look'); A.cmd('south');
  await wait(400);
  ok(B.s.pendingCount() >= 2, 'B has pending events');
  ok(A.game.events.length === nA + 2, 'A did not get B’s Hush events');
  delete mem['cade-keepers-local-offline-B'];
  await until(function () { return B.status === 'online' && B.s.pendingCount() === 0; }, 5000, 'B back, flushed');
  await until(function () { return A.game.events.length === B.game.events.length && A.game.events.length === nA + 4; }, 5000, 'merge');
  ok(JSON.stringify(A.game.state) === JSON.stringify(B.game.state), 'same state after the Hush');
  ok(A.full + B.full >= 1, 'a late event replayed the story');

  // ---- reload: B's cache brings everything back without the network
  var store = N.memStore(null);
  var C2 = new E.Game(story, {});
  var s3 = N.connect({ db: 'local', id: lg.id, key: lg.key, role: 'B', store: store, onEvents: function (evs) { C2.add(evs); } });
  await s3.start();
  await until(function () { return C2.events.length === A.game.events.length; }, 4000, 'fresh device catches up');
  ok(JSON.stringify(C2.state) === JSON.stringify(A.game.state), 'second device agrees');
  s3.push({ type: 'chat', text: 'from my phone' });
  await until(function () { return A.game.msgsFor('A').some(function (m) { return m.text === 'from my phone'; }); }, 4000, 'second device writes');
  s3.close();
  var C3 = new E.Game(story, {});
  var s4 = N.connect({ db: 'local', id: lg.id, key: lg.key, role: 'B', store: store, onEvents: function (evs) { C3.add(evs); } });
  mem['cade-keepers-local-offline'] = '1';
  await s4.start();
  ok(C3.events.length === A.game.events.length, 'cache restores the game offline');
  delete mem['cade-keepers-local-offline'];
  s4.close();

  // ---- cancel
  await N.cancelNode(lg);
  await until(function () { return A.gone && B.gone; }, 3000, 'tomb');
  ok(A.gone.why === 'cancelled', 'cancel reaches both');
  A.s.close(); B.s.close();
  console.log('keepers-net: ok — ' + checks + ' checks');
  process.exit(0);
})().catch(function (e) { console.error('FAIL:', e && e.stack || e); process.exit(1); });
