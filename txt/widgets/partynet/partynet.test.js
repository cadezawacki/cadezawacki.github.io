/* node partynet.test.js — links and the game guard, sealing (shared and per-pair),
 * ordering, streams, identities, and simulated players over the same-device
 * transport (BroadcastChannel + a localStorage stand-in) and over an in-memory
 * stand-in for the Firebase API: event-sourced and host-authoritative play,
 * versions and throttling, intent validation and acks, private state, presence,
 * kick / leave / end, offline and resend, reloads, the host's vault, size caps. */
'use strict';
var mem = {};
function lsShim(m) {
  return {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
    setItem: function (k, v) { m[k] = String(v); },
    removeItem: function (k) { delete m[k]; },
    key: function (i) { return Object.keys(m)[i] || null; },
    get length() { return Object.keys(m).length; }
  };
}
globalThis.localStorage = lsShim(mem);
var N = require('./partynet.js');

var checks = 0;
function ok(c, msg) { checks++; if (!c) { console.error('FAIL: ' + msg); process.exit(1); } }
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function until(fn, ms, what) {
  var t0 = Date.now();
  return new Promise(function (res, rej) {
    (function poll() {
      var v; try { v = fn(); } catch (e) { v = false; }
      if (v) return res(v);
      if (Date.now() - t0 > (ms || 5000)) return rej(new Error('timeout: ' + what));
      setTimeout(poll, 20);
    })();
  });
}

// ---------------------------------------------------------------- a stand-in for the Firebase API
function parts(p) { return String(p || '').split('/').filter(Boolean); }
function clone(v) { return v == null ? null : JSON.parse(JSON.stringify(v)); }
function getIn(t, ps) { for (var i = 0; i < ps.length; i++) { if (!t || typeof t !== 'object') return null; t = t[ps[i]]; if (t === undefined) return null; } return t === undefined ? null : t; }
function setIn(r, ps, v) {
  if (!ps.length) return clone(v);
  r = r && typeof r === 'object' ? r : {};
  var c = setIn(r[ps[0]], ps.slice(1), v);
  if (c == null || (typeof c === 'object' && !Object.keys(c).length)) delete r[ps[0]]; else r[ps[0]] = c;
  return Object.keys(r).length ? r : null;
}
function FakeServer() { this.data = null; this.clients = []; this.writes = 0; }
FakeServer.prototype.write = function (path, v) {
  this.writes++;
  this.data = setIn(this.data, parts(path), v);
  this.clients.forEach(function (c) { if (c.connected) c.notify(path); });
};
FakeServer.prototype.client = function () { var c = new FakeClient(this); this.clients.push(c); return c; };
function FakeClient(s) { this.s = s; this.connected = true; this.ls = []; this.q = []; this.disc = {}; }
FakeClient.prototype.root = function () { return new Ref(this, '', null); };
FakeClient.prototype.val = function (path) {
  if (path === '.info/connected') return this.connected;
  if (path === '.info/serverTimeOffset') return 0;
  return clone(getIn(this.s.data, parts(path)));
};
FakeClient.prototype.deliver = function (l) {
  if (l.off) return;
  var info = l.path.indexOf('.info') === 0;
  if (!this.connected && !info) return;
  var v = this.val(l.path);
  if (l.type === 'value') { l.cb(new Snap(l.path, v)); return; }
  var kids = v && typeof v === 'object' ? Object.keys(v).sort() : [];
  kids.forEach(function (k) {
    if (l.seen[k] || (l.start && k < l.start)) return;
    l.seen[k] = 1;
    l.cb(new Snap(l.path + '/' + k, v[k]));
  });
};
FakeClient.prototype.notify = function (path) {
  var self = this;
  this.ls.forEach(function (l) {
    if (l.path === path || path.indexOf(l.path + '/') === 0 || l.path.indexOf(path + '/') === 0 || path === '') setTimeout(function () { self.deliver(l); }, 0);
  });
};
FakeClient.prototype.goOffline = function () {
  var self = this;
  this.connected = false;
  Object.keys(this.disc).forEach(function (p) { self.s.write(p, self.disc[p]); });
  this.disc = {};
  this.ls.forEach(function (l) { if (l.path === '.info/connected') setTimeout(function () { self.deliver(l); }, 0); });
};
FakeClient.prototype.goOnline = function () {
  var self = this;
  this.connected = true;
  var q = this.q; this.q = [];
  q.forEach(function (w) { self.s.write(w.path, w.v); if (w.cb) w.cb(null); w.res(); });
  this.ls.forEach(function (l) { setTimeout(function () { self.deliver(l); }, 0); });
};
function Snap(path, v) { this.key = parts(path).pop() || null; this.v = v; }
Snap.prototype.val = function () { return clone(this.v); };
function Ref(c, path, start) { this.c = c; this.path = path; this.start = start; this.key = parts(path).pop() || null; }
Object.defineProperty(Ref.prototype, 'root', { get: function () { return new Ref(this.c, '', null); } });
Ref.prototype.child = function (p) { return new Ref(this.c, parts(this.path).concat(parts(p)).join('/'), null); };
Ref.prototype.orderByKey = function () { return new Ref(this.c, this.path, null); };
Ref.prototype.startAt = function (k) { return new Ref(this.c, this.path, String(k)); };
Ref.prototype.on = function (type, cb) {
  var l = { type: type, path: this.path, cb: cb, start: this.start, seen: {}, off: false }, c = this.c;
  c.ls.push(l);
  setTimeout(function () { c.deliver(l); }, 0);
  return cb;
};
Ref.prototype.off = function (type, cb) { this.c.ls.forEach(function (l) { if (l.cb === cb) l.off = true; }); this.c.ls = this.c.ls.filter(function (l) { return !l.off; }); };
Ref.prototype.once = function () { var c = this.c, p = this.path; return new Promise(function (r) { setTimeout(function () { r(new Snap(p, c.val(p))); }, 0); }); };
Ref.prototype.set = function (v, cb) {
  var c = this.c, p = this.path;
  return new Promise(function (res) {
    if (!c.connected) { c.q.push({ path: p, v: v, cb: cb, res: res }); return; }
    setTimeout(function () { c.s.write(p, v); if (cb) cb(null); res(); }, 0);
  });
};
Ref.prototype.onDisconnect = function () {
  var c = this.c, p = this.path;
  return { set: function (v) { c.disc[p] = v; }, cancel: function () { delete c.disc[p]; } };
};

(async function () {
  // ---------------------------------------------------------------- links
  var DB = 'https://example-default-rtdb.firebaseio.com';
  var pty = N.newParty({ game: 'excorpse', db: DB });
  ok(N.validId(pty.id) && N.validKey(pty.key) && pty.game === 'excorpse' && pty.db === DB, 'new party');
  var link = N.joinUrl(pty, 'https://cade.example/txt.html?x=1#old');
  ok(/^https:\/\/cade\.example\/txt\.html\?widget=excorpse#party=excorpse\.[A-Za-z0-9_-]+$/.test(link), 'link shape ' + link);
  ok(/^https:\/\/c\.ex\/t#party=excorpse\./.test(N.joinUrl(pty, 'https://c.ex/t', { solo: false })), 'link without ?widget=');
  var r = N.parseLink(link, 'excorpse');
  ok(r.ok && r.party.id === pty.id && r.party.key === pty.key && r.party.db === DB && r.party.game === 'excorpse', 'link round trip');
  ok(N.decodeLink(link).id === pty.id, 'decode without a game check');
  ok(N.decodeLink(link.split('#party=')[1], 'excorpse').id === pty.id, 'bare payload decodes');
  ok(N.decodeLink(link, 'quiz') === null, 'another game’s link is refused');
  r = N.parseLink(link, 'quiz');
  ok(!r.ok && r.why === 'game' && r.game === 'excorpse', 'the refusal names the game');
  ok(N.linkGame(link) === 'excorpse' && N.linkGame('nope') === null, 'linkGame');
  ok(N.parseLink('#party=excorpse.abc').why === 'bad' && N.parseLink('').why === 'bad' && N.decodeLink('#party=x') === null, 'junk rejected');
  var future = 'excorpse.' + Buffer.from(JSON.stringify({ v: 9, d: DB, i: pty.id, k: pty.key })).toString('base64url');
  ok(N.parseLink(future).why === 'version', 'a newer link version says so');
  var badDb = 'excorpse.' + Buffer.from(JSON.stringify({ v: 1, d: 'javascript:alert(1)', i: pty.id, k: pty.key })).toString('base64url');
  ok(N.decodeLink(badDb) === null, 'a bad database URL is refused');
  ok(!N.validDb('https://u:p@x.com') && N.validDb('local') && !N.validGame('Ex.corpse') && N.validGame('quiz2'), 'validators');
  var threw = false;
  try { N.newParty({ game: 'Bad Game' }); } catch (e) { threw = true; }
  ok(threw, 'bad game id throws');
  ok(N.cleanName('  Ada\n  Lovelace  the  Count of Everything ') === 'Ada Lovelace the Count o', 'names cleaned and capped');

  // ---------------------------------------------------------------- sealing
  var ct = await N.seal(pty, 'ev/H/5', { a: 1 });
  ok(/^1\.[A-Za-z0-9_-]+$/.test(ct), 'sealed form');
  ok((await N.open(pty, 'ev/H/5', ct)).a === 1, 'opens in its slot');
  ok((await N.open(pty, 'ev/H/6', ct)) === null, 'moved ciphertext does not open');
  ok((await N.open({ game: 'excorpse', db: DB, id: pty.id, key: N.newKey() }, 'ev/H/5', ct)) === null, 'wrong key does not open');
  ok((await N.open({ game: 'quiz', db: DB, id: pty.id, key: pty.key }, 'ev/H/5', ct)) === null, 'another game (same key) does not open');
  ok((await N.open({ game: 'excorpse', db: DB, id: N.newId(), key: pty.key }, 'ev/H/5', ct)) === null, 'another party does not open');
  ok((await N.open(pty, 'x', 'garbage')) === null && (await N.open(pty, 'x', '1.' + 'A'.repeat(500000))) === null && (await N.open(pty, 'x', 42)) === null, 'junk ciphertext');
  var tam = ct.slice(0, -3) + (ct.slice(-3) === 'AAA' ? 'BBB' : 'AAA');
  ok((await N.open(pty, 'ev/H/5', tam)) === null, 'tampered ciphertext');

  // ---- pairs (ECDH)
  var kA = await N.newPair(), kB = await N.newPair(), kC = await N.newPair();
  ok(N.validPid('H') && /^[A-Za-z0-9_-]{87}$/.test(kA.pub), 'pair public key form');
  var pc = await N.sealPair(pty, kA, kB.pub, 'priv/x', { w: 'apple' });
  ok((await N.openPair(pty, kB, kA.pub, 'priv/x', pc)).w === 'apple', 'the other end opens');
  ok((await N.openPair(pty, kA, kB.pub, 'priv/x', pc)).w === 'apple', 'the sender opens too');
  ok((await N.openPair(pty, kC, kA.pub, 'priv/x', pc)) === null && (await N.openPair(pty, kC, kB.pub, 'priv/x', pc)) === null, 'a third player cannot');
  ok((await N.open(pty, 'priv/x', pc)) === null, 'the shared key cannot');
  ok((await N.openPair(pty, kB, kA.pub, 'priv/y', pc)) === null, 'pair seal bound to its slot');
  var kB2 = await N.loadPair({ jwk: kB.jwk, pub: kB.pub });
  ok((await N.openPair(pty, kB2, kA.pub, 'priv/x', pc)).w === 'apple', 'a reloaded pair still opens');
  ok((await N.openPair(pty, kB, 'not-a-key', 'priv/x', pc)) === null, 'bad public key');

  // ---------------------------------------------------------------- ordering
  var evs = [{ t: 5, by: 'b', n: 2 }, { t: 5, by: 'a', n: 9 }, { t: 3, by: 'z', n: 1 }, { t: 5, by: 'a', n: 4 }];
  ok(evs.slice().sort(N.cmp).map(function (e) { return e.by + e.n; }).join(',') === 'z1,a4,a9,b2', 'merge order (t, by, n)');
  var log = new N.Log();
  var a1 = log.add([{ t: 2, by: 'a', n: 1, type: 'x' }, { t: 1, by: 'b', n: 1, type: 'x' }]);
  ok(a1.added.length === 2 && !a1.replay && log.events[0].by === 'b', 'log sorts a batch');
  ok(!log.add([{ t: 3, by: 'a', n: 2 }]).replay, 'a later event appends');
  var a3 = log.add([{ t: 1.5, by: 'c', n: 1 }, { t: 3, by: 'a', n: 2 }]);
  ok(a3.replay && a3.added.length === 1 && log.events.map(function (e) { return e.by; }).join('') === 'bcaa', 'a late event asks for a replay; duplicates dropped');
  ok(N.validEvent({ by: 'H', n: 7, t: 1, type: 'go' }, 'H', '7') && !N.validEvent({ by: 'H', n: 7, t: 1, type: 'go' }, 'abcdefgh', '7'), 'event slot check');
  ok(!N.validEvent({ by: 'H', n: 7, t: 1, type: '' }, 'H', '7') && !N.validEvent({ by: 'H', n: 7, t: 1, type: 'x', x: 5 }, 'H', '7') && !N.validEvent([1], 'H', '7'), 'event shape check');
  ok(!N.validEvent({ by: 'H', n: 7, t: 1, type: 'x', d: 'y'.repeat(30000) }, 'H', '7'), 'oversized event rejected');
  var clk = new N.Clock(0);
  var t1 = clk.next(); clk.see(t1 + 5000); var t2 = clk.next();
  ok(t2 > t1 + 5000, 'lamport after seen');
  clk.see(Date.now() + 10 * 86400000);
  ok(clk.next() < Date.now() + 86400000, 'far-future times ignored');

  // ---- stream assembly
  var ss = new N.StreamSet();
  ss.add({ id: 'a/1', by: 'a', seq: 1, pts: [3, 4], end: false });
  ok(ss.get('a/1').pts.length === 0, 'a chunk waits for the ones before it');
  ss.add({ id: 'a/1', by: 'a', seq: 0, kind: 'ink', meta: { c: 2 }, pts: [1, 2], end: false });
  ss.add({ id: 'a/1', by: 'a', seq: 0, kind: 'ink', meta: { c: 2 }, pts: [1, 2], end: false });
  ss.add({ id: 'a/1', by: 'a', seq: 2, pts: [5, 6], end: true });
  var st0 = ss.get('a/1');
  ok(st0.pts.join() === '1,2,3,4,5,6' && st0.done && st0.meta.c === 2 && st0.kind === 'ink', 'stream rebuilt in order, once');
  ss.add({ id: 'b/1', by: 'b', seq: 0, pts: [9], end: true });
  ok(ss.list().map(function (x) { return x.id; }).join() === 'a/1,b/1', 'streams listed in start order');
  ss.remove('a/1');
  ok(ss.list().length === 1 && !ss.get('a/1'), 'stream removed');

  // ---------------------------------------------------------------- identities (tabs)
  var lp = N.newParty({ game: 'testgame', db: 'local' });
  var ssA = {}, ssB = {};
  globalThis.sessionStorage = lsShim(ssA);
  var pA = N.resolvePid(lp, { tab: 'tabA' });
  globalThis.localStorage.setItem('cade-pn-ids-' + lp.id, JSON.stringify([pA]));
  globalThis.sessionStorage.setItem('cade-pn-tab-' + lp.id, pA);
  globalThis.localStorage.setItem('cade-pn-lock-' + lp.id + '-' + pA, JSON.stringify({ tab: 'tabA', at: Date.now() }));
  ok(N.resolvePid(lp, { tab: 'tabA' }) === pA, 'a reloaded tab is the same player');
  globalThis.sessionStorage = lsShim(ssB);
  var pB = N.resolvePid(lp, { tab: 'tabB' });
  ok(N.validPid(pB) && pB !== pA, 'another tab is another player while the first is open');
  ok(N.inUse(lp, pA, 'tabB') === true && N.inUse(lp, pA, 'tabA') === false, 'inUse: another tab is that player, not this one');
  ok(N.knownPid(lp, { tab: 'tabB' }) === null, 'knownPid: a tab beside the open one is a new player (ask a name)');
  globalThis.localStorage.removeItem('cade-pn-lock-' + lp.id + '-' + pA);
  ok(N.resolvePid(lp, { tab: 'tabB' }) === pA, 'reopening later on this device rejoins as the same player');
  ok(N.knownPid(lp, { tab: 'tabB' }) === pA && N.inUse(lp, pA, 'tabB') === false, 'knownPid finds it once it is free');
  globalThis.localStorage.setItem('cade-pn-lock-' + lp.id + '-' + pA, JSON.stringify({ tab: 'tabA', at: Date.now() - 20000 }));
  ok(N.resolvePid(lp, { tab: 'tabB' }) === pA, 'a stale lock is free');
  ok(N.resolvePid(lp, { role: 'host' }) === 'H' && N.resolvePid(lp, { pid: 'zzzzzzzz' }) === 'zzzzzzzz', 'host and explicit ids');
  globalThis.localStorage.setItem('cade-pn-ids-' + lp.id, JSON.stringify(['H', pA, pB]));
  ok(N.idsHere(lp).join() === ['H', pA, pB].join() && N.hostHere(lp), 'idsHere lists the device’s players');
  ok(await N.forgetPid(lp, pB) === 2 && N.idsHere(lp).join() === ['H', pA].join() && N.hostHere(lp), 'forgetPid drops one player and keeps the host');
  ok(await N.forgetPid(lp, 'nope!') === 0 && N.idsHere(lp).length === 2, 'forgetPid ignores a bad id');
  delete globalThis.sessionStorage;
  await N.forget(lp);
  ok(globalThis.localStorage.getItem('cade-pn-ids-' + lp.id) === null, 'forget drops the device’s ids');

  // ---------------------------------------------------------------- events mode, same device, 4 players
  var ep = N.newParty({ game: 'testgame', db: 'local' });
  function mk(party, role, name, extra) {
    var P = { name: name, evs: [], roster: [], status: null, gone: null, kicked: false, err: null, states: [], privs: [], intents: [], chunks: [], cacheEvs: 0, meta: null };
    var o = {
      party: party, role: role, name: name, tab: 'tab-' + name, store: (extra && extra.store) || N.memStore(null), mode: 'events',
      onEvents: function (evs, src) { if (src === 'cache') P.cacheEvs += evs.length; evs.forEach(function (e) { P.evs.push(e); }); },
      onRoster: function (l) { P.roster = l; },
      onStatus: function (s) { P.status = s; },
      onEnd: function (t) { P.gone = t; },
      onKicked: function () { P.kicked = true; },
      onError: function (c) { P.err = c; },
      onMeta: function (m) { P.meta = m; },
      onState: function (s, i) { P.states.push({ s: s, v: i.v, src: i.src }); },
      onPrivate: function (s, i) { P.privs.push({ s: s, v: i.v, src: i.src }); },
      onStream: function (c, pl, src) { P.chunks.push({ c: c, by: pl.id, src: src }); }
    };
    for (var k in extra || {}) if (k !== 'store') o[k] = extra[k];
    P.store = o.store;
    P.s = N.connect(o);
    return P;
  }
  var EH = mk(ep, 'host', 'Ada', { meta: { max: 4, title: 'Test' } });
  await EH.s.start();
  var E1 = mk(ep, 'guest', 'Bea'), E2 = mk(ep, 'guest', 'Cy'), E3 = mk(ep, 'guest', 'Dee');
  await E1.s.start(); await E2.s.start(); await E3.s.start();
  ok(EH.s.me === 'H' && EH.s.isHost && N.validPid(E1.s.me) && E1.s.me !== E2.s.me, 'ids: host H, guests random');
  var all4 = [EH, E1, E2, E3];
  await until(function () { return all4.every(function (P) { return P.roster.length === 4; }); }, 5000, 'roster of 4');
  var ro = E2.roster;
  ok(ro[0].host && ro[0].name === 'Ada' && ro.filter(function (p) { return p.me; })[0].name === 'Cy', 'roster: host first, me marked');
  ok(new Set(ro.map(function (p) { return p.color; })).size === 4, 'four different colors');
  ok(ro.every(function (p) { return /^#[0-9a-f]{6}$/.test(p.hex) && p.css.indexOf('var(') === 0; }), 'colors carry hex and css');
  await until(function () { return E3.meta && E3.meta.max === 4 && E3.meta.title === 'Test' && E3.meta.game === 'testgame'; }, 3000, 'meta for guests');
  await until(function () { return all4.every(function (P) { return P.roster.every(function (p) { return p.on; }); }); }, 5000, 'presence all on');
  EH.s.push('say', 'hi'); E1.s.push('say', 'one'); E2.s.push('say', 'two'); E3.s.push('say', 'three'); E1.s.push('say', 'four');
  await until(function () { return all4.every(function (P) { return P.evs.length === 5; }); }, 4000, 'events everywhere');
  var order = function (P) { return P.s.events().map(function (e) { return e.d; }).join(','); };
  ok(all4.every(function (P) { return order(P) === order(EH); }), 'same merged order everywhere: ' + order(EH));
  ok(EH.evs.filter(function (e) { return e.by === 'H'; })[0].d === 'hi', 'events carry data');
  E2.s.setActivity('drawing');
  await until(function () { return EH.roster.some(function (p) { return p.name === 'Cy' && p.act === 'drawing'; }); }, 4000, 'activity shows');
  var E4 = mk(ep, 'guest', 'Eve');
  await E4.s.start();
  await until(function () { return E4.err === 'full'; }, 4000, 'fifth player refused (max 4)');
  ok(E4.s.closed, 'the refused session closed');

  // ---- one player offline: events wait, then merge
  mem['cade-pn-local-offline-' + E3.s.me] = '1';
  await until(function () { return E3.status === 'offline'; }, 4000, 'E3 offline');
  await until(function () { return EH.roster.some(function (p) { return p.name === 'Dee' && !p.on; }); }, 9000, 'host sees Dee gone');
  E3.s.push('say', 'offline-1'); E3.s.push('say', 'offline-2'); EH.s.push('say', 'meanwhile');
  await wait(300);
  ok(E3.s.pendingCount() === 2, 'offline events wait');
  ok(!EH.evs.some(function (e) { return e.d === 'offline-1'; }), 'not delivered while offline');
  delete mem['cade-pn-local-offline-' + E3.s.me];
  await until(function () { return E3.status === 'online' && E3.s.pendingCount() === 0; }, 5000, 'back and flushed');
  await until(function () { return all4.every(function (P) { return P.evs.length === 8; }); }, 5000, 'merge after offline');
  ok(all4.every(function (P) { return order(P) === order(EH); }), 'same order after the merge');

  // ---- reload from the cache (same store, same id)
  var e1me = E1.s.me, e1store = E1.store;
  E1.s.close();
  var E1b = mk(ep, 'guest', 'Bea', { store: e1store, pid: e1me });
  mem['cade-pn-local-offline-' + e1me] = '1';
  await E1b.s.start();
  ok(E1b.cacheEvs === 8 && E1b.s.me === e1me, 'reload: the cache brings the game back offline');
  delete mem['cade-pn-local-offline-' + e1me];
  E1b.s.push('say', 'after reload');
  await until(function () { return EH.evs.some(function (e) { return e.d === 'after reload'; }); }, 5000, 'reloaded player writes again');

  // ---- kick, leave, end
  EH.s.kick(E3.s.me);
  await until(function () { return E3.kicked; }, 4000, 'kicked player told');
  await until(function () { return EH.roster.length === 3 && !EH.roster.some(function (p) { return p.name === 'Dee'; }); }, 4000, 'kicked player gone from the roster');
  ok(N.hostHere(ep) && N.idsHere(ep).indexOf(E3.s.me) < 0, 'a removed tab forgets only its own player (the host on this device stays)');
  await E2.s.leave();
  await until(function () { return EH.roster.some(function (p) { return p.name === 'Cy' && p.left && !p.on; }); }, 4000, 'leaver marked left');
  ok(N.hostHere(ep) && N.idsHere(ep).indexOf(E2.s.me) < 0, 'a leaving tab forgets only its own player');
  await EH.s.end();
  await until(function () { return E1b.gone && E1b.gone.why === 'ended'; }, 4000, 'end reaches guests');
  ok(Object.keys(mem).filter(function (k) { return k.indexOf('cade-pn-L-' + ep.id + '/') === 0 && !/\/(tomb|pres\/.*)$/.test(k); }).length === 0, 'ended party wiped (tomb left)');
  E1b.s.close();

  // ---------------------------------------------------------------- host-authoritative, same device
  var hp = N.newParty({ game: 'testgame', db: 'local' });
  var vaultBox = {};
  var vault = { seal: function (o) { return Promise.resolve('V:' + JSON.stringify(o)); }, open: function (s) { return Promise.resolve(JSON.parse(String(s).slice(2))); } };
  var intentsSeen = 0, model = { total: 0, by: {}, words: [] };
  var hostStore = N.memStore(null);
  function hostOpts(HHolder) {
    return {
      mode: 'host', meta: { max: 6 }, throttle: 60, vault: vault, store: hostStore,
      onIntent: function (it, pl) {
        intentsSeen++;
        if (it.type === 'add') {
          if (typeof it.data !== 'number') return false;
          model.total += it.data; model.by[pl.name] = (model.by[pl.name] || 0) + it.data;
          HHolder.s.setState({ total: model.total, by: model.by, words: model.words.length });
          return true;
        }
        if (it.type === 'word') { model.words.push(it.data); HHolder.s.setState({ total: model.total, by: model.by, words: model.words.length }); return; }
        return 'nope';
      }
    };
  }
  var HH = {};
  Object.assign(HH, mk(hp, 'host', 'Ada', hostOpts(HH)));
  await HH.s.start();
  HH.s.setState({ total: 0, by: {}, words: 0 });
  var G1 = mk(hp, 'guest', 'Bea', { mode: 'host' }), G2 = mk(hp, 'guest', 'Cy', { mode: 'host', listen: 'none' });
  await G1.s.start(); await G2.s.start();
  await until(function () { return G1.states.length && G2.states.length; }, 4000, 'guests get the state');
  ok(G1.states[0].s.total === 0 && G1.states[0].src === 'net', 'first state');
  var res = await G1.s.intent('add', 2);
  ok(res.ok && res.why === null, 'accepted intent acked');
  ok((await G1.s.intent('bad', 1)).why === 'nope', 'rejected with a reason');
  ok((await G2.s.intent('add', 'x')).why === 'invalid', 'false → invalid');
  ok((await HH.s.intent('add', 5)).ok, 'the host’s own intent goes the same way');
  await until(function () { return G2.states.length && G2.states[G2.states.length - 1].s.total === 7; }, 4000, 'state reaches guests');
  ok(intentsSeen === 4, 'each intent processed once (' + intentsSeen + ')');
  var vs = G1.states.map(function (x) { return x.v; });
  ok(vs.every(function (v, i) { return i === 0 || v > vs[i - 1]; }), 'versions only go up');
  var before = G2.states.length;
  for (var i = 0; i < 20; i++) HH.s.setState({ total: model.total, by: model.by, words: model.words.length, tick: i });
  await until(function () { var l = G2.states[G2.states.length - 1]; return l && l.s.tick === 19; }, 4000, 'last of a burst arrives');
  ok(G2.states.length - before <= 3, 'a burst of 20 states is throttled to ' + (G2.states.length - before));
  ok(G1.s.state.tick === 19 && G1.s.version === HH.s.version, 'session.state and version');

  // ---- private state: only its player can read it
  HH.s.setPrivate(G1.s.me, { secret: 'apple' });
  await until(function () { return G1.privs.length && G1.privs[0].s.secret === 'apple'; }, 4000, 'private state arrives');
  await wait(200);
  ok(G2.privs.length === 0 && G1.s.priv.secret === 'apple', 'only to its player');
  var rawPriv = JSON.parse(mem['cade-pn-L-' + hp.id + '/priv/' + G1.s.me]);
  ok((await N.open(hp, 'priv/' + G1.s.me, rawPriv.h)) === null, 'the shared key cannot open private state');
  var hostPl = await N.open(hp, 'pl/H', JSON.parse(mem['cade-pn-L-' + hp.id + '/pl/H']));
  ok(hostPl && /^[A-Za-z0-9_-]{87}$/.test(hostPl.pub), 'the host’s public key is in its player record');
  ok((await N.openPair(hp, kC, hostPl.pub, 'priv/' + G1.s.me, rawPriv.h)) === null, 'a stranger’s key cannot');

  // ---- private intents and streams: only the host can read them
  var pres = await G1.s.intent('word', 'zebra', { private: true });
  ok(pres.ok && model.words[0] === 'zebra', 'private intent reaches the host');
  var laneKeys = Object.keys(mem).filter(function (k) { return k.indexOf('cade-pn-L-' + hp.id + '/ev/' + G1.s.me + '/') === 0; });
  var wires = await Promise.all(laneKeys.map(function (k) { return N.open(hp, k.split('/').slice(1).join('/'), JSON.parse(mem[k])); }));
  var wireWord = wires.filter(function (w) { return w && w.type === 'word'; })[0];
  ok(wireWord && wireWord.x && wireWord.d === undefined && JSON.stringify(wireWord).indexOf('zebra') < 0, 'on the wire the word is sealed to the host');
  var st = G1.s.stream({ kind: 'ink', meta: { c: 3 }, private: true, every: 40, max: 10 });
  for (var j = 0; j < 25; j++) st.add(j, j + 0.4);
  st.end();
  ok(!st.add(1), 'an ended stream takes no more');
  var hostSet = new N.StreamSet();
  await until(function () { HH.chunks.forEach(function (c) { hostSet.add(c.c); }); var s = hostSet.get(st.id); return s && s.done; }, 4000, 'host assembles the stream');
  var hs0 = hostSet.get(st.id);
  ok(hs0.pts.length === 50 && hs0.pts[1] === 0 && hs0.pts[3] === 1 && hs0.meta.c === 3 && hs0.kind === 'ink', 'stream points (rounded) and meta');
  ok(HH.chunks.filter(function (c) { return c.c.id === st.id; }).length >= 5, 'batched into several chunks (max 10 numbers each)');
  var capped = G2.s.stream({ total: 6, max: 6 });
  ok(capped.add(1, 2, 3) && capped.add(4, 5, 6) && !capped.add(7) && capped.full, 'stream total cap');
  capped.end();

  // ---- guest reload: cached state at once, own events back (listen 'own')
  var g1me = G1.s.me, g1store = G1.store, g1last = JSON.stringify(G1.s.state);
  G1.s.close();
  var G1b = mk(hp, 'guest', 'Bea', { mode: 'host', store: g1store, pid: g1me });
  await G1b.s.start();
  ok(G1b.states.length && G1b.states[0].src === 'cache' && JSON.stringify(G1b.states[0].s) === g1last, 'guest reload shows the cached state at once');
  ok(G1b.privs.length && G1b.privs[0].src === 'cache' && G1b.privs[0].s.secret === 'apple', 'and the cached private state');
  ok(G1b.cacheEvs >= 5 && G1b.evs.some(function (e) { return e.type === 'word' && e.d === 'zebra'; }), 'own events (even private ones) come back');

  // ---- host reload from its cache: nothing processed twice
  var seenBefore = intentsSeen, hhLast = JSON.stringify(HH.s.state);
  await HH.s.flush();
  HH.s.close();
  await wait(50);
  G1b.s.intent('add', 10);   // sent while the host is away
  await wait(150);
  var HH2 = {};
  Object.assign(HH2, mk(hp, 'host', 'Ada', hostOpts(HH2)));
  await HH2.s.start();
  ok(HH2.states.length && HH2.states[0].src === 'cache' && JSON.stringify(HH2.states[0].s) === hhLast, 'host reload restores its state');
  await until(function () { return model.total === 17; }, 5000, 'the intent sent while away is processed');
  await wait(400);
  ok(intentsSeen === seenBefore + 1, 'nothing processed twice after the host reloads (' + (intentsSeen - seenBefore) + ')');
  await until(function () { var l = G2.states[G2.states.length - 1]; return l && l.s.total === 17; }, 4000, 'guests follow the reloaded host');

  // ---- rate limit and size caps
  var rejected = 0, accepted = 0;
  var burst = [];
  for (var b = 0; b < 90; b++) burst.push(G2.s.intent('add', 0).then(function (x) { if (x.ok) accepted++; else if (x.why === 'rate') rejected++; }));
  await Promise.all(burst);
  ok(rejected >= 20 && accepted >= 50, 'a flood is rate limited (' + accepted + ' ok, ' + rejected + ' refused)');
  threw = false;
  try { G2.s.push('big', 'x'.repeat(20000)); } catch (e) { threw = /too big/.test(e.message); }
  ok(threw, 'oversized event throws');
  ok((await G2.s.intent('big', 'x'.repeat(20000))).why === 'too big', 'oversized intent is refused');
  threw = false;
  try { HH2.s.setState({ blob: 'x'.repeat(300000) }); } catch (e) { threw = /too big/.test(e.message); }
  ok(threw, 'oversized state throws');
  threw = false;
  try { G2.s.setState({}); } catch (e) { threw = true; }
  ok(threw, 'only the host sets state');

  // ---- the host on a new device: the vault brings the game back
  await wait(2800);   // the vault write is debounced
  ok(typeof JSON.parse(mem['cade-pn-L-' + hp.id + '/hs']) === 'string', 'host snapshot in the vault');
  await HH2.s.flush();
  HH2.s.close();
  await wait(50);
  hostStore = N.memStore(null);   // a fresh device
  var seen2 = intentsSeen;
  var HH3 = {};
  Object.assign(HH3, mk(hp, 'host', 'Ada', hostOpts(HH3)));
  await HH3.s.start();
  ok(HH3.s.state && HH3.s.state.total === 17 && HH3.states.some(function (x) { return x.src === 'vault'; }), 'vault restores the host state');
  await wait(600);
  ok(intentsSeen === seen2, 'nothing reprocessed after the vault restore');
  ok((await G1b.s.intent('add', 1)).ok && model.total === 18, 'play goes on with the restored host');
  HH3.s.setPrivate(G1b.s.me, { secret: 'pear' });
  await until(function () { return G1b.s.priv && G1b.s.priv.secret === 'pear'; }, 4000, 'private state after the move (same host key)');
  await HH3.s.end();
  await until(function () { return G1b.gone && G2.gone; }, 4000, 'host-mode end');
  G1b.s.close(); G2.s.close();

  // ---------------------------------------------------------------- over the Firebase API (stand-in)
  var server = new FakeServer();
  var fp = N.newParty({ game: 'testgame', db: DB });
  var cH = server.client(), c1 = server.client(), c2 = server.client();
  var FH = mk(fp, 'host', 'Ada', { root: cH.root(), mode: 'host', meta: { max: 8 }, throttle: 40, onIntent: function (it, pl) { if (it.type !== 'ping') return 'no'; FH.s.setState({ last: pl.name + ':' + it.data }); } });
  await FH.s.start();
  var F1 = mk(fp, 'guest', 'Bea', { root: c1.root(), mode: 'host', listen: 'all' }), F2 = mk(fp, 'guest', 'Cy', { root: c2.root(), mode: 'host' });
  await F1.s.start(); await F2.s.start();
  await until(function () { return [FH, F1, F2].every(function (P) { return P.roster.length === 3 && P.status === 'online'; }); }, 4000, 'firebase: roster and online');
  ok(server.data.rooms['__cade_party_testgame_' + fp.id].pl.H.indexOf('1.') === 0, 'firebase: node path and sealed player');
  ok((await F1.s.intent('ping', 1)).ok, 'firebase: intent acked');
  await until(function () { return F2.s.state && F2.s.state.last === 'Bea:1'; }, 3000, 'firebase: state reaches the other guest');
  ok((await F2.s.intent('pong', 1)).why === 'no', 'firebase: rejection');
  F2.s.push('chat', 'seen by listen-all');
  await until(function () { return F1.evs.some(function (e) { return e.d === 'seen by listen-all'; }); }, 3000, 'firebase: listen all sees other lanes');
  ok(!F2.evs.some(function (e) { return e.by === F1.s.me; }), 'listen own does not');
  c2.goOffline();
  await until(function () { return F2.status === 'offline'; }, 3000, 'firebase: offline status');
  await until(function () { return FH.roster.some(function (p) { return p.name === 'Cy' && !p.on; }); }, 3000, 'firebase: onDisconnect presence');
  var late = F2.s.intent('ping', 2);
  await wait(200);
  ok(F2.s.pendingCount() === 1, 'firebase: intent pending while offline');
  c2.goOnline();
  ok((await late).ok, 'firebase: pending intent acked after reconnect');
  await until(function () { return F1.s.state && F1.s.state.last === 'Cy:2' && F2.s.pendingCount() === 0; }, 4000, 'firebase: reconnect merges');
  await until(function () { return FH.roster.every(function (p) { return p.on; }); }, 3000, 'firebase: presence back');
  FH.s.kick(F2.s.me);
  await until(function () { return F2.kicked; }, 3000, 'firebase: kick');
  await FH.s.end();
  await until(function () { return F1.gone; }, 3000, 'firebase: end');
  F1.s.close();
  await wait(50);
  ok(Object.keys(server.data.rooms['__cade_party_testgame_' + fp.id]).join() === 'tomb', 'firebase: only the tomb is left: ' + Object.keys(server.data.rooms['__cade_party_testgame_' + fp.id]));
  F1.s.close();

  // ---- events mode over Firebase, three players
  var ep2 = N.newParty({ game: 'testgame', db: DB });
  var d1 = server.client(), d2 = server.client(), d3 = server.client();
  var X = mk(ep2, 'host', 'Ada', { root: d1.root(), meta: { max: 3 } }), Y = mk(ep2, 'guest', 'Bea', { root: d2.root() }), Z = mk(ep2, 'guest', 'Cy', { root: d3.root() });
  await X.s.start(); await Y.s.start(); await Z.s.start();
  ok(await Z.s.synced(3000), 'synced resolves');
  [X, Y, Z].forEach(function (P, i) { P.s.push('n', i); P.s.push('n', i + 10); });
  await until(function () { return [X, Y, Z].every(function (P) { return P.evs.length === 6; }); }, 4000, 'firebase events everywhere');
  ok(order(X) === order(Y) && order(Y) === order(Z), 'firebase: one order everywhere');
  [X, Y, Z].forEach(function (P) { P.s.close(); });

  console.log('partynet: ok — ' + checks + ' checks');
  process.exit(0);
})().catch(function (e) { console.error('FAIL:', e && e.stack || e); process.exit(1); });
