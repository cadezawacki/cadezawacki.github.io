/* The Keepers — keeping the players' games in step (no DOM).
 *
 * A game lives at rooms/__cade_keepers_<id> in the HOST's database (the
 * existing rules cover rooms/*, like self-destructing links). <id> is 128
 * random bits and the AES-GCM key 256; both, with the database URL, travel
 * only in the link's fragment (#keepers=…), which browsers never send to a
 * server. The node holds:
 *   meta      { v, at (server time), h: sealed { story, mode, created } }   (AAD …/meta)
 *   ev/A/<n>  sealed event of player A (the host)                        (AAD …/ev/A/<n>)
 *   ev/B/<n>  sealed event of player B (whoever opens the link)          (AAD …/ev/B/<n>)
 *             (a story for three or four has lanes C and D as well)
 *   pres/<lane> { on, at }  present now / last seen (set off on disconnect)
 *   seat/<lane> { w, at }   three or four: who has that seat, w being a random word of their device's
 *             for this game. Whoever opens the link takes a free one (a transaction, so two people
 *             never sit down in the same), or one whose player has gone.
 *   tomb      { why: 'cancelled', at }  the host ended the game; events are gone
 *
 * Each player only ever appends to their own lane, so two people (or one
 * person on two devices) never write the same key: n = t·1000 + a random
 * per-session salt, where t is a Lamport time — the server clock (from
 * .info/serverTimeOffset, remembered for offline use), but always past every
 * event this device has already seen. keepers-engine merges the lanes in
 * (t, by, n) order; an event that lands in the past (a partner who played
 * offline) makes it replay from the start, which is deterministic.
 *
 * Offline: every event is written to the local cache before it is sent, and
 * stays "pending" until the database acknowledges it — a reload while offline
 * loses nothing; pending events are re-sent (same ciphertext) on reconnect.
 *
 * db 'local' is a same-device transport (localStorage + BroadcastChannel) for
 * trying the game in two tabs and for tests.
 *
 * UMD: window.__KeepersNet in the page, module.exports in node. */
(function (root) {
  'use strict';

  var V = 1;
  var PREFIX = 'rooms/__cade_keepers_';
  var MAX_EV = 16000;         // bytes of JSON an event may have (board sketches are the big ones)
  var C = root.crypto;
  var enc = new TextEncoder(), dec = new TextDecoder();

  // ---------------------------------------------------------------- encoding
  function rand(n) { var a = new Uint8Array(n); C.getRandomValues(a); return a; }
  function b64u(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64u(s) {
    s = String(s).replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var b = atob(s), out = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
    return out;
  }
  function newId() { return b64u(rand(16)); }     // 22 chars
  function newKey() { return b64u(rand(32)); }    // 43 chars
  function validId(s) { return typeof s === 'string' && /^[A-Za-z0-9_-]{22}$/.test(s); }
  function validKey(s) { return typeof s === 'string' && /^[A-Za-z0-9_-]{43}$/.test(s); }
  function validDb(s) {
    if (s === 'local') return true;
    if (typeof s !== 'string' || s.length > 300) return false;
    try {
      var u = new URL(s);
      return (u.protocol === 'https:' || u.protocol === 'http:') && !u.username && !u.password && !!u.hostname;
    } catch (e) { return false; }
  }
  function validStory(s) { return typeof s === 'string' && /^[a-z0-9_-]{1,24}$/.test(s); }

  // A link: base URL + '#keepers=' + b64u(JSON { v, d: db, i: id, k: key, m: mode, s: story }).
  function encodeLink(base, g) {
    var o = { v: V, d: g.db, i: g.id, k: g.key, m: g.mode === 'turns' ? 'turns' : 'free', s: g.story || 'ambry' };
    return String(base || '').replace(/#.*$/, '') + '#keepers=' + b64u(enc.encode(JSON.stringify(o)));
  }
  // Accepts a whole link, a hash, or the bare payload. → { db, id, key, mode, story } or null.
  function decodeLink(str) {
    str = String(str || '').trim();
    var m = str.match(/[#&]keepers=([A-Za-z0-9_-]+)/);
    var p = m ? m[1] : (/^[A-Za-z0-9_-]+$/.test(str) ? str : null);
    if (!p || p.length > 2000) return null;
    var o;
    try { o = JSON.parse(dec.decode(unb64u(p))); } catch (e) { return null; }
    if (!o || o.v !== V || !validDb(o.d) || !validId(o.i) || !validKey(o.k)) return null;
    return { db: o.d, id: o.i, key: o.k, mode: o.m === 'turns' ? 'turns' : 'free', story: validStory(o.s) ? o.s : 'ambry' };
  }
  function nodePath(id) { return PREFIX + id; }
  function newGame(o) {
    o = o || {};
    return { db: o.db, id: newId(), key: newKey(), mode: o.mode === 'turns' ? 'turns' : 'free', story: o.story || 'ambry' };
  }

  // ---------------------------------------------------------------- crypto
  var keyCache = {};
  function cryptoKey(k) {
    if (!keyCache[k]) keyCache[k] = C.subtle.importKey('raw', unb64u(k), 'AES-GCM', false, ['encrypt', 'decrypt']);
    return keyCache[k];
  }
  function aad(id, what) { return enc.encode('cade-keepers/' + id + '/' + what); }
  function seal(k, id, what, obj) {
    var iv = rand(12);
    return cryptoKey(k).then(function (ck) {
      return C.subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: aad(id, what) }, ck, enc.encode(JSON.stringify(obj)));
    }).then(function (ct) {
      var c = new Uint8Array(ct), out = new Uint8Array(12 + c.length);
      out.set(iv); out.set(c, 12);
      return '1.' + b64u(out);
    });
  }
  function open(k, id, what, str) {
    if (typeof str !== 'string' || str.slice(0, 2) !== '1.' || str.length > MAX_EV * 2) return Promise.resolve(null);
    var b;
    try { b = unb64u(str.slice(2)); } catch (e) { return Promise.resolve(null); }
    if (b.length < 29) return Promise.resolve(null);
    return cryptoKey(k).then(function (ck) {
      return C.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12), additionalData: aad(id, what) }, ck, b.slice(12));
    }).then(function (pt) { return JSON.parse(dec.decode(pt)); }).catch(function () { return null; });
  }

  // ---------------------------------------------------------------- events
  function evKey(ev) { return ev.by + ':' + ev.n; }
  // A decrypted event must sit in the slot it was sealed for.
  function validEvent(ev, lane, n) {
    if (!ev || typeof ev !== 'object' || Array.isArray(ev)) return false;
    if (ev.by !== lane || String(ev.n) !== String(n) || typeof ev.n !== 'number') return false;
    if (typeof ev.t !== 'number' || !isFinite(ev.t) || ev.t <= 0) return false;
    if (typeof ev.type !== 'string' || ev.type.length > 24) return false;
    try { if (JSON.stringify(ev).length > MAX_EV) return false; } catch (e) { return false; }
    return true;
  }
  // Lamport time: the (server) clock, but always after everything seen here.
  function Clock(off) { this.off = off || 0; this.last = 0; }
  Clock.prototype.now = function () { return Math.round(Date.now() + this.off); };
  Clock.prototype.see = function (t) { if (t > this.last && t < this.now() + 86400000) this.last = t; };
  Clock.prototype.next = function () { var t = Math.max(this.now(), this.last + 1); this.last = t; return t; };

  // ---------------------------------------------------------------- storage
  // A small async key/value cache: Cade.idbStore in the page, else localStorage, else memory.
  function defaultStore() {
    var Cade = root.Cade;
    if (Cade && Cade.idbStore && typeof Cade.idbStore.get === 'function') {
      return {
        get: function (k) { return Promise.resolve(Cade.idbStore.get(k)).catch(function () { return null; }); },
        set: function (k, v) { return Promise.resolve(Cade.idbStore.set(k, v)).catch(function () { return false; }); },
        remove: function (k) { return Promise.resolve(Cade.idbStore.remove(k)).catch(function () { return false; }); }
      };
    }
    return memStore(root.localStorage);
  }
  function memStore(ls) {
    var m = {};
    return {
      get: function (k) { try { return Promise.resolve(ls ? ls.getItem(k) : (k in m ? m[k] : null)); } catch (e) { return Promise.resolve(null); } },
      set: function (k, v) { try { if (ls) ls.setItem(k, v); else m[k] = v; } catch (e) { /* full */ } return Promise.resolve(true); },
      remove: function (k) { try { if (ls) ls.removeItem(k); else delete m[k]; } catch (e) { /* ignore */ } return Promise.resolve(true); }
    };
  }
  function lsGet(k) { try { return root.localStorage ? root.localStorage.getItem(k) : null; } catch (e) { return null; } }
  function lsSet(k, v) { try { if (root.localStorage) root.localStorage.setItem(k, v); } catch (e) { /* ignore */ } }

  // ---------------------------------------------------------------- firebase
  function waitFirebase(ms) {
    var t0 = Date.now();
    if (root.__fbReady) root.__fbReady();   // the app loads the library only where sync is set up, or when asked
    return new Promise(function (res, rej) {
      (function poll() {
        var fb = root.firebase;
        if (fb && typeof fb.initializeApp === 'function' && typeof fb.database === 'function') return res(fb);
        if (Date.now() - t0 > ms) return rej(new Error('offline'));
        setTimeout(poll, 150);
      })();
    });
  }
  var ownApps = {};
  // A Firebase app of our own, so a guest's page never touches the user's sync connection.
  function ownRoot(db) {
    if (!ownApps[db]) {
      ownApps[db] = waitFirebase(15000).then(function (fb) {
        var app = fb.initializeApp({ databaseURL: db }, 'cade-keepers-' + Math.random().toString(36).slice(2, 8));
        return fb.database(app).ref();
      }).catch(function (e) { delete ownApps[db]; throw e; });
    }
    return ownApps[db];
  }
  function TS() {
    var fb = root.firebase;
    return fb && fb.database && fb.database.ServerValue ? fb.database.ServerValue.TIMESTAMP : Date.now();
  }

  // ---------------------------------------------------------------- session
  /* connect({ db, id, key, role: 'A'|'B', root?: Promise<db root ref>, store?,
   *           onEvents(evs, src), onStatus(status), onPresence(partner), onGone(tomb), onMeta(meta) })
   *   src: 'cache' | 'self' | 'net'. status: 'connecting' | 'online' | 'offline'.
   *   partner: { on: bool, at: ms }.
   * → session { start() → Promise, push(ev) → ev, status, partner, pendingCount(), close() }
   *
   * For three or four: connect({ …, lanes: ['A', 'B', 'C'], mine: ['A'], who: 'x7…', onSeats(seats) }),
   * mine being the seats this device plays (none yet, for somebody who has just opened the link), and
   * who the word its seats are marked with. onPresence(presence, lane) tells of each of the others.
   *   session.seats                  { A: { w, at }, … } as the node has them
   *   session.claim(lane, force)     → Promise: true (it is ours), false (somebody has it), null (no connection);
   *                                  force takes a seat whose player has gone
   *   session.sit(lanes)             the seats this device plays from now on
   *   session.pres                   { B: { on, at }, … }
   *   session.push(ev, lane)         an event of one of our seats (the first, if not said) */
  function connect(o) {
    var many = Array.isArray(o.lanes) && o.lanes.length > 2, LN = many ? o.lanes.slice() : ['A', 'B'];
    var S = {
      id: o.id, key: o.key, role: many ? null : o.role === 'B' ? 'B' : 'A', db: o.db,
      mine: many ? (o.mine || []).filter(function (x) { return LN.indexOf(x) >= 0; }) : [o.role === 'B' ? 'B' : 'A'],
      who: String(o.who || ''), seats: {}, pres: {},
      known: {}, evs: [], pending: {}, status: 'connecting', partner: { on: false, at: 0 }, gone: null,
      salt: (function () { var r = rand(2); return ((r[0] << 8) | r[1]) % 1000; })(),
      clock: new Clock(+(lsGet('cade-keepers-off') || 0) || 0),
      closed: false, offs: [], store: o.store || defaultStore(),
      cacheKey: 'cade-keepers-cache-' + o.id, saveT: null, syncedRes: null
    };
    if (many) S.role = S.mine[0] || null;
    function theirs() { return LN.filter(function (x) { return S.mine.indexOf(x) < 0; }); }
    S.syncedP = new Promise(function (res) { S.syncedRes = res; });
    // Resolves once the events already in the database have been read and applied.
    function settle() {
      (function wait() {
        if (S.closed) return S.syncedRes(false);
        if (inflight) { setTimeout(wait, 30); return; }
        clearTimeout(flushT); flush();
        S.syncedRes(true);
      })();
    }
    var cb = function (name) { var f = o[name]; return typeof f === 'function' ? f : function () {}; };
    var onEvents = cb('onEvents'), onStatus = cb('onStatus'), onPresence = cb('onPresence'), onGone = cb('onGone'), onMeta = cb('onMeta'), onSeats = cb('onSeats');
    // one of the others is there, or has gone
    function presence(lane, p) { S.pres[lane] = p; if (!many) S.partner = p; onPresence(p, lane); }
    function seated(v) { S.seats = v && typeof v === 'object' ? v : {}; onSeats(S.seats); }

    function setStatus(s) { if (S.status !== s) { S.status = s; onStatus(s); } }
    function remember(ev) {
      var k = evKey(ev);
      if (S.known[k]) return false;
      S.known[k] = 1; S.evs.push(ev); S.clock.see(ev.t);
      return true;
    }
    function saveSoon() {
      if (S.saveT) return;
      S.saveT = setTimeout(function () { S.saveT = null; save(); }, 400);
    }
    function save() {
      var pend = {};
      for (var k in S.pending) pend[k] = S.pending[k].ct;
      return S.store.set(S.cacheKey, JSON.stringify({ v: 1, evs: S.evs, pending: pend }));
    }

    // ---- incoming: a sealed event from lane / slot n
    var inbox = [], inflight = 0, flushT = null;
    function incoming(lane, n, ct) {
      if (S.closed || LN.indexOf(lane) < 0 || S.known[lane + ':' + n]) return;
      inflight++;
      open(S.key, S.id, 'ev/' + lane + '/' + n, ct).then(function (ev) {
        inflight--;
        if (ev && validEvent(ev, lane, n) && remember(ev)) inbox.push(ev);
        if (!inflight) { clearTimeout(flushT); flushT = setTimeout(flush, 20); }
      });
    }
    function flush() {
      if (S.closed || !inbox.length) return;
      var batch = inbox; inbox = [];
      saveSoon();
      onEvents(batch, 'net');
    }

    // ---- outgoing
    function send(k) {
      var p = S.pending[k];
      if (!p || !T) return;
      T.write(p.ev.by, p.ev.n, p.ct, function (ok) {
        if (ok && S.pending[k]) { delete S.pending[k]; saveSoon(); }
      });
    }
    function flushPending() { Object.keys(S.pending).forEach(send); }

    // ---- transports
    var T = null;
    function fbTransport() {
      var rootP = o.root ? Promise.resolve(o.root).then(function (r) { return r || ownRoot(S.db); }) : ownRoot(S.db);
      var node = null, live = true, up = false, told = {};
      // say we are there, in each of our seats, and that we are not as soon as the connection goes
      function here() {
        if (!node || !up) return;
        S.mine.forEach(function (lane) {
          var me = node.child('pres/' + lane);
          me.onDisconnect().set({ on: false, at: TS() });
          me.set({ on: true, at: TS() });
          told[lane] = 1;
        });
      }
      function away(lane) {
        try { node.child('pres/' + lane).set({ on: false, at: TS() }); } catch (e) { /* ignore */ }
        try { node.child('pres/' + lane).onDisconnect().cancel(); } catch (e) { /* ignore */ }
        delete told[lane];
      }
      var t = {
        seats: function () { Object.keys(told).forEach(function (lane) { if (S.mine.indexOf(lane) < 0) { delete told[lane]; try { node.child('pres/' + lane).onDisconnect().cancel(); } catch (e) { /* ignore */ } } }); here(); },
        claim: function (lane, force) {
          if (!node || !up) return Promise.resolve(null);
          return new Promise(function (res) {
            node.child('seat/' + lane).transaction(function (v) {
              if (v && v.w && v.w !== S.who && !force) return;      // somebody sits there
              return { w: S.who, at: TS() };
            }, function (err, ok, snap) { var v = snap && snap.val(); res(err ? null : !!ok && !!v && v.w === S.who); }, false);
          });
        },
        start: function () {
          return rootP.then(function (dbRoot) {
            if (!live) return;
            node = dbRoot.child(nodePath(S.id));
            var base = dbRoot.root;
            var conn = base.child('.info/connected'), off = base.child('.info/serverTimeOffset');
            var onConn = conn.on('value', function (s) {
              up = s.val() === true;
              if (up) {
                setStatus('online');
                here();
                flushPending();
              } else setStatus('offline');
            });
            var onOff = off.on('value', function (s) { var v = +s.val() || 0; S.clock.off = v; lsSet('cade-keepers-off', String(v)); });
            S.offs.push(function () { conn.off('value', onConn); off.off('value', onOff); });
            var lanes = LN.map(function (lane) {
              var ref = node.child('ev/' + lane);
              var add = ref.on('child_added', function (s) { incoming(lane, s.key, s.val()); }, function () {});
              S.offs.push(function () { ref.off('child_added', add); });
              return ref.once('value');
            });
            Promise.all(lanes).then(settle, function () {});
            (many ? LN : theirs()).forEach(function (lane) {
              var pref = node.child('pres/' + lane);
              var onP = pref.on('value', function (s) {
                var v = s.val() || {};
                if (S.mine.indexOf(lane) < 0) presence(lane, { on: !!v.on, at: +v.at || 0 });
              }, function () {});
              S.offs.push(function () { pref.off('value', onP); });
            });
            if (many) {
              var sref = node.child('seat'), onS = sref.on('value', function (s) { seated(s.val()); }, function () {});
              S.offs.push(function () { sref.off('value', onS); });
            }
            var tref = node.child('tomb');
            var onT = tref.on('value', function (s) { var v = s.val(); if (v && !S.gone) { S.gone = v; onGone(v); } }, function () {});
            node.child('meta').once('value').then(function (s) {
              var m = s.val();
              if (m && m.h) open(S.key, S.id, 'meta', m.h).then(function (h) { if (h) onMeta(h); });
            }).catch(function () {});
            S.offs.push(function () { tref.off('value', onT); });
          });
        },
        write: function (lane, n, ct, done) {
          if (!node) { done(false); return; }
          node.child('ev/' + lane + '/' + n).set(ct, function (err) { done(!err); });
        },
        stop: function () {
          live = false;
          if (node) S.mine.forEach(away);
        }
      };
      return t;
    }
    // Same device, several tabs: localStorage holds the "database", BroadcastChannel carries changes.
    function localTransport() {
      var key = 'cade-keepers-local-' + S.id, bc = null;
      function db() { try { return JSON.parse(lsGet(key) || '{}') || {}; } catch (e) { return {}; } }
      function post(m) { try { if (bc) bc.postMessage(m); } catch (e) { /* ignore */ } }
      function tell(on, ask) { S.mine.forEach(function (lane) { var m = { k: 'pres', role: lane, on: on, at: Date.now() }; if (ask) m.ask = true; post(m); }); if (ask && !S.mine.length) post({ k: 'pres', role: null, ask: true }); }
      // Tests simulate the Hush with cade-keepers-local-offline (everyone) or …-offline-<A|B> (one player).
      function offline() { return lsGet('cade-keepers-local-offline') === '1' || lsGet('cade-keepers-local-offline-' + S.role) === '1'; }
      function pull() {
        var d = db();
        if (d.tomb && !S.gone) { S.gone = d.tomb; onGone(d.tomb); }
        if (many) seated(d.seat);
        LN.forEach(function (lane) { var l = (d.ev && d.ev[lane]) || {}; Object.keys(l).forEach(function (n) { incoming(lane, n, l[n]); }); });
        return d;
      }
      var hb = null, seen = {}, wasOff = false;
      return {
        seats: function () { tell(true); },
        claim: function (lane, force) {
          if (offline()) return Promise.resolve(null);
          var d = db(), v = d.seat && d.seat[lane];
          if (v && v.w && v.w !== S.who && !force) { seated(d.seat); return Promise.resolve(false); }
          d.seat = d.seat || {}; d.seat[lane] = { w: S.who, at: Date.now() };
          lsSet(key, JSON.stringify(d));
          seated(d.seat); post({ k: 'seat' });
          return Promise.resolve(true);
        },
        start: function () {
          if (typeof BroadcastChannel === 'function') {
            bc = new BroadcastChannel('cade-keepers-' + S.id);
            bc.onmessage = function (e) {
              var m = e.data || {};
              if (offline()) return;
              if (m.k === 'ev') incoming(m.lane, m.n, m.ct);
              else if (m.k === 'pres' && m.role == null && m.ask) tell(true);
              else if (m.k === 'pres' && theirs().indexOf(m.role) >= 0) {
                seen[m.role] = Date.now();
                presence(m.role, { on: !!m.on, at: m.at || Date.now() });
                if (m.on && m.ask) tell(true);
              } else if (m.k === 'seat') seated(db().seat);
              else if (m.k === 'tomb' && !S.gone) { S.gone = { why: 'cancelled', at: Date.now() }; onGone(S.gone); }
            };
          }
          wasOff = offline();
          var d = wasOff ? db() : pull();
          if (!wasOff) settle();
          if (d.meta && d.meta.h) open(S.key, S.id, 'meta', d.meta.h).then(function (h) { if (h) onMeta(h); });
          setStatus(wasOff ? 'offline' : 'online');
          if (!wasOff) tell(true, true);
          hb = setInterval(function () {
            var offl = offline();
            setStatus(offl ? 'offline' : 'online');
            if (!offl) {
              if (wasOff) { pull(); settle(); tell(true, true); }
              tell(true); flushPending();
            }
            wasOff = offl;
            theirs().forEach(function (lane) { var p = S.pres[lane]; if (p && p.on && (offl || Date.now() - (seen[lane] || 0) > 7000)) presence(lane, { on: false, at: seen[lane] || 0 }); });
          }, 1500);
          return Promise.resolve();
        },
        write: function (lane, n, ct, done) {
          if (offline()) { done(false); return; }
          var d = db();
          d.ev = d.ev || {}; d.ev[lane] = d.ev[lane] || {};
          d.ev[lane][n] = ct;
          lsSet(key, JSON.stringify(d));
          post({ k: 'ev', lane: lane, n: String(n), ct: ct });
          done(true);
        },
        stop: function () { clearInterval(hb); tell(false); try { if (bc) bc.close(); } catch (e) { /* ignore */ } }
      };
    }

    // Connect; if the database can't be reached at all (no Firebase script offline), try again later.
    function startT() {
      if (S.closed) return;
      T = S.db === 'local' ? localTransport() : fbTransport();
      Promise.resolve(T.start()).then(function () { flushPending(); }).catch(function () {
        setStatus('offline');
        T = null;
        if (!S.closed) setTimeout(startT, 15000);
      });
    }

    var api = {
      get status() { return S.status; },
      get partner() { return S.partner; },
      get gone() { return S.gone; },
      get role() { return S.role; },
      get mine() { return S.mine.slice(); },
      get seats() { return S.seats; },
      get pres() { return S.pres; },
      claim: function (lane, force) { return S.closed || !T || LN.indexOf(lane) < 0 ? Promise.resolve(null) : T.claim(lane, !!force); },
      sit: function (list) {
        S.mine = (list || []).filter(function (x) { return LN.indexOf(x) >= 0; }); S.role = S.mine[0] || null;
        S.mine.forEach(function (x) { delete S.pres[x]; });
        if (T && T.seats) T.seats();
      },
      now: function () { return S.clock.now(); },
      pendingCount: function () { return Object.keys(S.pending).length; },
      // → Promise<bool>: true once the database's events are in, false after ms (offline).
      synced: function (ms) {
        return Promise.race([S.syncedP, new Promise(function (res) { setTimeout(function () { res(false); }, ms || 8000); })]);
      },
      // Load the cache (delivered as 'cache'), then connect.
      start: function () {
        return S.store.get(S.cacheKey).then(function (raw) {
          var c = null;
          try { c = raw ? JSON.parse(raw) : null; } catch (e) { c = null; }
          var evs = [];
          if (c && Array.isArray(c.evs)) c.evs.forEach(function (ev) { if (ev && LN.indexOf(ev.by) >= 0 && validEvent(ev, ev.by, ev.n) && remember(ev)) evs.push(ev); });
          if (c && c.pending) {
            Object.keys(c.pending).forEach(function (k) {
              var ev = null;
              for (var i = 0; i < S.evs.length; i++) if (evKey(S.evs[i]) === k) { ev = S.evs[i]; break; }
              if (ev) S.pending[k] = { ev: ev, ct: c.pending[k] };
            });
          }
          if (evs.length) onEvents(evs, 'cache');
          startT();
        });
      },
      // Append an event to my lane. It is applied locally at once (onEvents 'self').
      push: function (partial, lane) {
        if (S.closed || (many && S.mine.indexOf(lane || S.role) < 0)) return null;
        var ev = {};
        for (var x in partial) if (Object.prototype.hasOwnProperty.call(partial, x)) ev[x] = partial[x];
        ev.by = (many && lane) || S.role;
        ev.t = S.clock.next();
        ev.n = ev.t * 1000 + S.salt;
        var k = evKey(ev);
        remember(ev);
        onEvents([ev], 'self');
        seal(S.key, S.id, 'ev/' + ev.by + '/' + ev.n, ev).then(function (ct) {
          S.pending[k] = { ev: ev, ct: ct };
          save();
          send(k);
        });
        return ev;
      },
      flush: function () { return save(); },
      close: function () {
        if (S.closed) return;
        S.closed = true;
        clearTimeout(S.saveT); save();
        S.offs.forEach(function (f) { try { f(); } catch (e) { /* ignore */ } });
        if (T) T.stop();
      }
    };
    return api;
  }

  // ---------------------------------------------------------------- host-side node operations
  // Write the meta of a new game (fire and forget: it is queued while offline).
  function createNode(g, dbRoot) {
    return seal(g.key, g.id, 'meta', { story: g.story, mode: g.mode, created: Date.now() }).then(function (h) {
      if (g.db === 'local') {
        var key = 'cade-keepers-local-' + g.id, d = {};
        try { d = JSON.parse(lsGet(key) || '{}') || {}; } catch (e) { d = {}; }
        d.meta = { v: V, at: Date.now(), h: h };
        lsSet(key, JSON.stringify(d));
        return true;
      }
      return Promise.resolve(dbRoot || ownRoot(g.db)).then(function (r) {
        r.child(nodePath(g.id)).child('meta').set({ v: V, at: TS(), h: h });
        return true;
      });
    });
  }
  // End a game: drop the events, leave a tombstone so the partner learns why.
  function cancelNode(g, dbRoot) {
    if (g.db === 'local') {
      lsSet('cade-keepers-local-' + g.id, JSON.stringify({ tomb: { why: 'cancelled', at: Date.now() } }));
      try { var bc = new BroadcastChannel('cade-keepers-' + g.id); bc.postMessage({ k: 'tomb' }); bc.close(); } catch (e) { /* ignore */ }
      return Promise.resolve(true);
    }
    return Promise.resolve(dbRoot || ownRoot(g.db)).then(function (r) {
      return r.child(nodePath(g.id)).set({ tomb: { why: 'cancelled', at: TS() } });
    });
  }
  function dropCache(id, store) { return (store || defaultStore()).remove('cade-keepers-cache-' + id); }

  var api = {
    V: V, newId: newId, newKey: newKey, newGame: newGame, validId: validId, validKey: validKey, validDb: validDb,
    encodeLink: encodeLink, decodeLink: decodeLink, nodePath: nodePath,
    seal: seal, open: open, validEvent: validEvent, Clock: Clock,
    connect: connect, createNode: createNode, cancelNode: cancelNode, dropCache: dropCache, memStore: memStore, ownRoot: ownRoot
  };
  root.__KeepersNet = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
