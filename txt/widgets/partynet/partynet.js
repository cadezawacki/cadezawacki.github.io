/* PartyNet — the shared multiplayer layer for Cade.txt party games (2–16 players). No DOM.
 *
 * A library, not a widget: a game lists 'widgets/partynet/partynet.js' in its manifest
 * precache and loads it (a <script> from its own module, see excorpse.js `loadNet`).
 * UMD: window.__PartyNet in the page, module.exports in node (partynet.test.js).
 * Grown from keepers-net.js (two players) — same wire ideas, N players, two styles.
 *
 * ─── Where a party lives ─────────────────────────────────────────────────────────
 * In the HOST's own Firebase database (the one Sync uses; the existing rules cover
 * rooms/*), at  rooms/__cade_party_<game>_<id>.  <id> is 128 random bits and the
 * AES-GCM key 256; both, with the database URL, travel only in the invite link's
 * fragment, which browsers never send to a server:
 *     https://…/txt.html?widget=<game>#party=<game>.<payload>
 * (?widget= is the core's solo-widget link: it opens the game full-window at once).
 * Every value is sealed; the AAD binds it to its game, party and slot, so a
 * ciphertext can't be moved to another slot, party or game. The node:
 *   meta          { v, at, h: sealed { game, max, title, created, … } }       host
 *   pl/<pid>      sealed player { pid, name, color, pub, at, left }    that player
 *   pres/<pid>    { on, at, a }  online / last seen / activity ("drawing")   each
 *   ev/<pid>/<n>  sealed event; a player only ever APPENDS to their own lane  each
 *   state         { v, at, h: sealed { s: state, a: acks } }                 host
 *   priv/<pid>    { v, h: sealed for that player alone (ECDH P-256) }         host
 *   hs            the host's snapshot, sealed with the host's Sync key (vault) host
 *   kick/<pid>    { at }  removed by the host        lock  true: no new players
 *   tomb          { why: 'ended', at }  the host ended it; everything else is gone
 * pid: 'H' is the host; a guest is 8 random [a-z0-9]. Event n = t·1000 + a random
 * per-session salt, t a Lamport time (the server clock, always past every event seen).
 * Events merge in (t, by, n) order. Each player has an ECDH key pair; its public half
 * is in pl/<pid>, so the host can seal to one player (priv/<pid>, private intents and
 * streams). Everyone with the link can read the shared-key parts: keep secrets in
 * setPrivate / private intents / setSecret.
 *
 * db 'local' is a same-device transport (localStorage + BroadcastChannel): several
 * tabs of one browser are several players — for trying a game alone and for tests.
 * Tests: localStorage 'cade-pn-local-offline' = '1' takes every tab offline,
 * 'cade-pn-local-offline-<pid>' one player.
 *
 * ─── API ─────────────────────────────────────────────────────────────────────────
 *   var PN = window.__PartyNet;
 *   PN.hosting()                 → { can, db, local, why: null | 'no-sync' }   (reads Cade)
 *   PN.newParty({ game, db })    → party { game, db, id, key }   (db: URL or 'local')
 *   PN.joinUrl(party, base?)     → 'https://…/txt.html?widget=<game>#party=<game>.<payload>'
 *   PN.parseLink(str, game?)     → { ok: true, party } | { ok: false, why: 'bad'|'game'|'version', game }
 *   PN.decodeLink(str, game?)    → party | null   (a link for another game → null)
 *   PN.takeLink(game)            → parseLink of location.hash, clearing it when it's ours; null if none
 *   PN.connect(opts)             → session (below)        PN.forget(party) drops this device's copy
 *   PN.forgetPid(party, pid)     → drops one player of this device (→ how many remain)
 *   PN.idsHere(party)            → the player ids this device has been in it (PN.HOST if it hosts)
 *   PN.hostHere(party)           → this device hosts it     PN.inUse(party, pid) → another open tab is pid
 *   PN.knownPid(party)           → the guest this tab would rejoin as, or null (a new player: ask a name)
 *   PN.StreamSet, PN.Log, PN.COLORS, PN.HOST, PN.seal/open/… (lower level, see the export list)
 *
 *   connect({ party, role: 'host'|'guest', name, mode: 'host'|'events',
 *             listen: 'own'|'all'|'none'   (guests in host mode; default 'own'),
 *             meta: { max, title, … }    (host: written once),
 *             throttle: 100 (ms between state publishes), timeout: 20000 (intent acks),
 *             store, root, vault, pid, tab  (tests / advanced),
 *             onStatus(s)  'connecting' | 'online' | 'offline'
 *             onRoster(players)   [{ id, name, color, hex, css, host, me, on, at, act, left, joined }]
 *             onMeta(meta), onEnd(tomb), onKicked(), onError(code: 'full'|'locked'|'busy')
 *             onEvents(evs, src)  every event this session knows; src 'cache'|'self'|'net'
 *             onState(state, { v, src })   host mode: the host's public state (host gets 'cache')
 *             onPrivate(obj, { v, src })   host mode: what the host sealed for me
 *             onIntent(intent, player)     host mode, HOST ONLY: each intent exactly once, ever
 *                                          (persisted) → return false or 'reason' to reject
 *             onStream(chunk, player, src) live stream chunks (host: once, ever) })
 *   session:
 *     start() → Promise (resolves once the cache — or the host's vault — is loaded)
 *     me, isHost, status, roster(), player(pid), meta, state, priv, secret, now()
 *     push(type, data, { private }) → event        (events mode: everyone gets it)
 *     intent(type, data, { private }) → Promise<{ ok, why }>   resolved by the host's ack
 *     stream({ kind, meta, private, every: 80, max: 400, total: 40000 })
 *           → { id, add(x, y, …) → bool, flush(), end(), full }
 *     setActivity('drawing' | '')                 presence detail others see
 *     host: setState(obj, { now }), setPrivate(pid, obj), privateOf(pid), setSecret(obj) (host-only
 *           data, by reference, cached + vaulted, never published), kick(pid),
 *           lock(bool), end()          everyone: leave(), synced(ms), flush(), close()
 *
 * Example (host-authoritative):
 *   var party = PN.newParty({ game: 'quiz', db: PN.hosting().db || 'local' });
 *   var s = PN.connect({ party, role: 'host', name: 'Ada', mode: 'host', meta: { max: 8 },
 *     onIntent: function (it, p) { if (it.type !== 'answer') return false; score(p.id, it.data); s.setState(view()); } });
 *   s.start(); share(PN.joinUrl(party));
 *   // guest:  var g = PN.connect({ party: PN.decodeLink(link, 'quiz'), role: 'guest', name: 'Bea', mode: 'host',
 *   //            onState: render });  g.start();  g.intent('answer', 2).then(function (r) { … r.ok … });
 */
(function (root) {
  'use strict';

  var V = 1;
  var HOST = 'H';
  var LOCAL = 'local';
  var PREFIX = 'rooms/__cade_party_';
  var MAX_EV = 16000;          // bytes of JSON one event may have
  var MAX_STATE = 256000;      // bytes of JSON of a state, a private state or a secret
  var MAX_PLAYERS = 16;
  var LOCK_STALE = 6500;       // ms: a tab that stopped refreshing its lock has gone
  var WINDOW = 600000 * 1000;  // n units (10 min): the host re-reads lanes from (watermark − WINDOW)
  var C = root.crypto;
  var enc = new TextEncoder(), dec = new TextDecoder();
  var hasOwn = Object.prototype.hasOwnProperty;

  // Calm categorical colors: the app's workspace pastels (css) with a hex for canvases.
  var COLORS = [
    { id: 'teal', css: 'var(--ws-teal-fg, #0f766e)', hex: '#2a8a7e' },
    { id: 'orange', css: 'var(--ws-orange-fg, #c2410c)', hex: '#c8693a' },
    { id: 'blue', css: 'var(--ws-blue-fg, #0369a1)', hex: '#3f78b5' },
    { id: 'pink', css: 'var(--ws-pink-fg, #be185d)', hex: '#c0567f' },
    { id: 'green', css: 'var(--ws-green-fg, #15803d)', hex: '#4f8a3c' },
    { id: 'purple', css: 'var(--ws-purple-fg, #6d28d9)', hex: '#7a5bb5' },
    { id: 'amber', css: 'var(--ws-amber-fg, #b45309)', hex: '#b5852a' },
    { id: 'slate', css: 'var(--ws-neutral-fg, #57534e)', hex: '#6b7280' },
    { id: 'rust', css: 'var(--error, #b23a3a)', hex: '#a8473f' },
    // No theme variable of their own (blue / green / purple would make them look the same): fixed mid tones.
    { id: 'indigo', css: '#4b55a8', hex: '#4b55a8' },
    { id: 'olive', css: '#6f7a33', hex: '#6f7a33' },
    { id: 'plum', css: '#8a4a7c', hex: '#8a4a7c' }
  ];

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
  function newPid() {
    var a = rand(8), s = '';
    for (var i = 0; i < 8; i++) s += 'abcdefghijklmnopqrstuvwxyz0123456789'.charAt(a[i] % 36);
    return s;
  }
  function validId(s) { return typeof s === 'string' && /^[A-Za-z0-9_-]{22}$/.test(s); }
  function validKey(s) { return typeof s === 'string' && /^[A-Za-z0-9_-]{43}$/.test(s); }
  function validPid(p) { return p === HOST || (typeof p === 'string' && /^[a-z0-9]{8}$/.test(p)); }
  function validGame(g) { return typeof g === 'string' && /^[a-z0-9]{1,24}$/.test(g); }
  function validPub(s) { return typeof s === 'string' && /^[A-Za-z0-9_-]{87}$/.test(s); }
  function validDb(s) {
    if (s === LOCAL) return true;
    if (typeof s !== 'string' || s.length > 300) return false;
    try {
      var u = new URL(s);
      return (u.protocol === 'https:' || u.protocol === 'http:') && !u.username && !u.password && !!u.hostname;
    } catch (e) { return false; }
  }
  function cleanName(s) { return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24); }
  function jsonLen(o) { try { return JSON.stringify(o).length; } catch (e) { return Infinity; } }
  function TS() {
    var fb = root.firebase;
    return fb && fb.database && fb.database.ServerValue ? fb.database.ServerValue.TIMESTAMP : Date.now();
  }

  // ---------------------------------------------------------------- links
  function newParty(o) {
    o = o || {};
    if (!validGame(o.game)) throw new Error('PartyNet: a game id is [a-z0-9]{1,24}');
    var db = o.db || LOCAL;
    if (!validDb(db)) throw new Error('PartyNet: bad database URL');
    return { game: o.game, db: db, id: newId(), key: newKey() };
  }
  function validParty(p) { return !!p && validGame(p.game) && validDb(p.db) && validId(p.id) && validKey(p.key); }
  function payloadOf(p) { return p.game + '.' + b64u(enc.encode(JSON.stringify({ v: V, d: p.db, i: p.id, k: p.key }))); }
  // The invite link. Without base, the page's own address. opts.solo false: no ?widget=.
  function joinUrl(p, base, opts) {
    if (!validParty(p)) throw new Error('PartyNet: bad party');
    if (base == null && root.location) base = root.location.origin + root.location.pathname;
    base = String(base || '').replace(/[?#].*$/, '');
    return base + (opts && opts.solo === false ? '' : '?widget=' + p.game) + '#party=' + payloadOf(p);
  }
  // Accepts a whole link, a hash, or the bare '<game>.<payload>'.
  function parseLink(str, game) {
    str = String(str == null ? '' : str).trim();
    var m = str.match(/[#&]party=([a-z0-9]{1,24})\.([A-Za-z0-9_-]+)/) || str.match(/^([a-z0-9]{1,24})\.([A-Za-z0-9_-]+)$/);
    if (!m || m[2].length > 2400) return { ok: false, why: 'bad', game: null };
    var g = m[1], o;
    try { o = JSON.parse(dec.decode(unb64u(m[2]))); } catch (e) { return { ok: false, why: 'bad', game: g }; }
    if (!o || typeof o !== 'object') return { ok: false, why: 'bad', game: g };
    if (o.v !== V) return { ok: false, why: typeof o.v === 'number' && o.v > V ? 'version' : 'bad', game: g };
    var p = { game: g, db: o.d, id: o.i, key: o.k };
    if (!validParty(p)) return { ok: false, why: 'bad', game: g };
    if (game && game !== g) return { ok: false, why: 'game', game: g };
    return { ok: true, party: p };
  }
  function decodeLink(str, game) { var r = parseLink(str, game); return r.ok ? r.party : null; }
  function linkGame(str) { var m = String(str || '').match(/[#&]party=([a-z0-9]{1,24})\./); return m ? m[1] : null; }
  // In the page: the #party= in the address bar (cleared when it is this game's: it holds the key).
  function takeLink(game) {
    var loc = root.location;
    if (!loc || String(loc.hash || '').indexOf('party=') < 0) return null;
    var r = parseLink(loc.hash, game);
    if (r.ok || r.game === game || !r.game) {
      try { root.history.replaceState(null, '', loc.pathname + loc.search); } catch (e) { /* ignore */ }
    }
    return r;
  }
  function nodePath(p) { return PREFIX + p.game + '_' + p.id; }

  // ---------------------------------------------------------------- crypto
  var keyCache = {};
  function sharedKey(k) {
    if (!keyCache[k]) keyCache[k] = C.subtle.importKey('raw', unb64u(k), 'AES-GCM', false, ['encrypt', 'decrypt']);
    return keyCache[k];
  }
  function aadOf(p, what) { return enc.encode('cade-party/' + p.game + '/' + p.id + '/' + what); }
  function sealWith(ckP, aad, obj) {
    var iv = rand(12);
    return Promise.resolve(ckP).then(function (ck) {
      return C.subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: aad }, ck, enc.encode(JSON.stringify(obj)));
    }).then(function (ct) {
      var c = new Uint8Array(ct), out = new Uint8Array(12 + c.length);
      out.set(iv); out.set(c, 12);
      return '1.' + b64u(out);
    });
  }
  function openWith(ckP, aad, str) {
    if (typeof str !== 'string' || str.slice(0, 2) !== '1.' || str.length > MAX_STATE * 1.4 + 64) return Promise.resolve(null);
    var b;
    try { b = unb64u(str.slice(2)); } catch (e) { return Promise.resolve(null); }
    if (b.length < 29) return Promise.resolve(null);
    return Promise.resolve(ckP).then(function (ck) {
      return C.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12), additionalData: aad }, ck, b.slice(12));
    }).then(function (pt) { return JSON.parse(dec.decode(pt)); }).catch(function () { return null; });
  }
  function seal(p, what, obj) { return sealWith(sharedKey(p.key), aadOf(p, what), obj); }
  function open(p, what, str) { return openWith(sharedKey(p.key), aadOf(p, what), str); }

  // ECDH P-256 pairs: { priv: CryptoKey, pub: b64u raw (87 chars), jwk }.
  var EC = { name: 'ECDH', namedCurve: 'P-256' };
  function newPair() {
    return C.subtle.generateKey(EC, true, ['deriveBits']).then(function (kp) {
      return Promise.all([C.subtle.exportKey('jwk', kp.privateKey), C.subtle.exportKey('raw', kp.publicKey)]).then(function (r) {
        return { priv: kp.privateKey, pub: b64u(new Uint8Array(r[1])), jwk: r[0] };
      });
    });
  }
  function loadPair(saved) {
    if (!saved || !saved.jwk || !validPub(saved.pub)) return Promise.reject(new Error('no pair'));
    return C.subtle.importKey('jwk', saved.jwk, EC, true, ['deriveBits']).then(function (priv) {
      return { priv: priv, pub: saved.pub, jwk: saved.jwk };
    });
  }
  var pairCache = {};
  // The AES key two players share: ECDH(mine, theirs) → HKDF(salt = the party).
  function pairKey(p, mine, theirPub) {
    var ck = p.id + '|' + mine.pub + '|' + theirPub;
    if (!pairCache[ck]) {
      pairCache[ck] = C.subtle.importKey('raw', unb64u(theirPub), EC, false, []).then(function (pub) {
        return C.subtle.deriveBits({ name: 'ECDH', public: pub }, mine.priv, 256);
      }).then(function (bits) {
        return C.subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
      }).then(function (hk) {
        return C.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('cade-party/' + p.game + '/' + p.id), info: enc.encode('pair') },
          hk, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      });
      pairCache[ck].catch(function () { delete pairCache[ck]; });
    }
    return pairCache[ck];
  }
  function sealPair(p, mine, theirPub, what, obj) { return sealWith(pairKey(p, mine, theirPub), aadOf(p, 'pair/' + what), obj); }
  function openPair(p, mine, theirPub, what, str) {
    if (!validPub(theirPub)) return Promise.resolve(null);
    return openWith(pairKey(p, mine, theirPub).catch(function () { return null; }), aadOf(p, 'pair/' + what), str).catch(function () { return null; });
  }

  // ---------------------------------------------------------------- events
  function evKey(ev) { return ev.by + ':' + ev.n; }
  function cmp(a, b) { return (a.t - b.t) || (a.by < b.by ? -1 : a.by > b.by ? 1 : 0) || (a.n - b.n); }
  // A decrypted event must sit in the slot it was sealed for.
  function validEvent(ev, lane, n) {
    if (!ev || typeof ev !== 'object' || Array.isArray(ev)) return false;
    if (ev.by !== lane || !validPid(lane) || typeof ev.n !== 'number' || String(ev.n) !== String(n)) return false;
    if (typeof ev.t !== 'number' || !isFinite(ev.t) || ev.t <= 0) return false;
    if (typeof ev.type !== 'string' || !ev.type || ev.type.length > 24) return false;
    if (ev.x != null && typeof ev.x !== 'string') return false;
    return jsonLen(ev) <= MAX_EV * 1.5 + 256;
  }
  // Lamport time: the (server) clock, but always after everything seen here.
  function Clock(off) { this.off = off || 0; this.last = 0; }
  Clock.prototype.now = function () { return Math.round(Date.now() + this.off); };
  Clock.prototype.see = function (t) { if (t > this.last && t < this.now() + 86400000) this.last = t; };
  Clock.prototype.next = function () { var t = Math.max(this.now(), this.last + 1); this.last = t; return t; };

  // An ordered event log for event-sourced games: add() says whether a late event
  // landed in the past (then replay from the start; replays are deterministic).
  function Log() { this.events = []; this.keys = {}; }
  Log.prototype.add = function (evs) {
    var fresh = [], self = this;
    (evs || []).forEach(function (ev) { var k = evKey(ev); if (!self.keys[k]) { self.keys[k] = 1; fresh.push(ev); } });
    if (!fresh.length) return { added: [], replay: false };
    fresh.sort(cmp);
    var last = this.events[this.events.length - 1];
    var replay = !!last && cmp(fresh[0], last) < 0;
    this.events = this.events.concat(fresh);
    if (replay) this.events.sort(cmp);
    return { added: fresh, replay: replay };
  };
  Log.prototype.has = function (k) { return !!this.keys[k]; };

  // Rebuilds live streams (strokes) from their chunks, in order, once each.
  function StreamSet() { this.map = {}; this.order = []; }
  StreamSet.prototype.add = function (c) {
    if (!c || typeof c.id !== 'string') return null;
    var s = this.map[c.id];
    if (!s) {
      s = this.map[c.id] = { id: c.id, by: c.by, kind: c.kind || '', meta: null, pts: [], next: 0, buf: {}, done: false, t: c.t || 0 };
      this.order.push(c.id);
    }
    if (c.seq < s.next || s.buf[c.seq]) return s;
    s.buf[c.seq] = c;
    while (s.buf[s.next]) {
      var x = s.buf[s.next];
      delete s.buf[s.next];
      if (x.meta) s.meta = x.meta;
      if (x.kind) s.kind = x.kind;
      for (var i = 0; i < x.pts.length; i++) s.pts.push(x.pts[i]);
      if (x.end) s.done = true;
      s.next++;
    }
    return s;
  };
  StreamSet.prototype.get = function (id) { return this.map[id] || null; };
  StreamSet.prototype.list = function () { var m = this.map; return this.order.map(function (id) { return m[id]; }).filter(Boolean); };
  StreamSet.prototype.remove = function (id) { if (this.map[id]) { delete this.map[id]; this.order = this.order.filter(function (x) { return x !== id; }); } };
  StreamSet.prototype.clear = function () { this.map = {}; this.order = []; };
  function chunkOf(ev) {
    var d = ev.d || {};
    return { id: ev.by + '/' + d.s, by: ev.by, s: d.s, kind: d.k || '', seq: +d.q || 0, meta: d.m || null,
      pts: Array.isArray(d.p) ? d.p : [], end: !!d.e, t: ev.t, n: ev.n };
  }

  // ---------------------------------------------------------------- storage
  function memStore(ls) {
    var m = {};
    return {
      get: function (k) { try { return Promise.resolve(ls ? ls.getItem(k) : (hasOwn.call(m, k) ? m[k] : null)); } catch (e) { return Promise.resolve(null); } },
      set: function (k, v) { try { if (ls) ls.setItem(k, v); else m[k] = v; } catch (e) { /* full */ } return Promise.resolve(true); },
      remove: function (k) { try { if (ls) ls.removeItem(k); else delete m[k]; } catch (e) { /* ignore */ } return Promise.resolve(true); }
    };
  }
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
    return memStore(root.localStorage || null);
  }
  function lsGet(k) { try { return root.localStorage ? root.localStorage.getItem(k) : null; } catch (e) { return null; } }
  function lsSet(k, v) { try { if (root.localStorage) root.localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  function lsDel(k) { try { if (root.localStorage) root.localStorage.removeItem(k); } catch (e) { /* ignore */ } }
  function lsKeys(prefix) {
    var out = [], ls = root.localStorage;
    if (!ls) return out;
    try { for (var i = 0; i < ls.length; i++) { var k = ls.key(i); if (k && k.indexOf(prefix) === 0) out.push(k); } } catch (e) { /* ignore */ }
    return out;
  }
  function jget(k) { try { return JSON.parse(lsGet(k) || 'null'); } catch (e) { return null; } }
  function ssGet(k) { try { return root.sessionStorage ? root.sessionStorage.getItem(k) : null; } catch (e) { return null; } }
  function ssSet(k, v) { try { if (root.sessionStorage) root.sessionStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  function ssDel(k) { try { if (root.sessionStorage) root.sessionStorage.removeItem(k); } catch (e) { /* ignore */ } }

  // ---------------------------------------------------------------- who am I (per tab)
  // A tab keeps its player across reloads (sessionStorage); a device remembers the players
  // it has been, so reopening the link later rejoins as the same one — unless another tab
  // of this browser is that player right now (each tab is its own player, for testing).
  var TAB = newPid();
  function idsKey(p) { return 'cade-pn-ids-' + p.id; }
  function tabKey(p) { return 'cade-pn-tab-' + p.id; }
  function lockKey(p, pid) { return 'cade-pn-lock-' + p.id + '-' + pid; }
  function cacheKey(p, pid) { return 'cade-pn-c-' + p.id + '-' + pid; }
  // A synchronous copy of the snapshot written as the page hides: the async store (IndexedDB)
  // may not finish before a reload, and the reloaded page would read an older snapshot.
  // The newer of the two (by save count) wins on restore; the next regular save drops it.
  function hideKey(p, pid) { return 'cade-pn-x-' + p.id + '-' + pid; }
  var HIDE_COPY_MAX = 300000;
  function lockFree(p, pid, tab) { var v = jget(lockKey(p, pid)); return !v || v.tab === tab || Date.now() - (+v.at || 0) > LOCK_STALE; }
  // The guest this tab would rejoin as (this tab's, else one this device has been that no
  // other open tab is right now), or null: a new player.
  function knownPid(p, o) {
    o = o || {};
    var tab = o.tab || TAB;
    var t = ssGet(tabKey(p));
    if (validPid(t) && t !== HOST && lockFree(p, t, tab)) return t;
    var ids = jget(idsKey(p));
    if (Array.isArray(ids)) for (var i = ids.length - 1; i >= 0; i--) if (validPid(ids[i]) && ids[i] !== HOST && lockFree(p, ids[i], tab)) return ids[i];
    return null;
  }
  function resolvePid(p, o) {
    if (o.role === 'host') return HOST;
    if (validPid(o.pid) && o.pid !== HOST) return o.pid;
    return knownPid(p, o) || newPid();
  }
  // Is another open tab of this browser that player (HOST: the host) right now?
  function inUse(p, pid, tab) { return validParty(p) && validPid(pid) && !lockFree(p, pid, tab || TAB); }
  function rememberPid(p, pid) {
    var ids = jget(idsKey(p));
    if (!Array.isArray(ids)) ids = [];
    if (ids.indexOf(pid) < 0) { ids.push(pid); lsSet(idsKey(p), JSON.stringify(ids.slice(-8))); }
    ssSet(tabKey(p), pid);
  }
  // Is this device the host of the party? (It created it, or restored it from the vault.)
  function hostHere(p) { var ids = jget(idsKey(p)); return Array.isArray(ids) && ids.indexOf(HOST) >= 0; }
  // Drop everything this device keeps about a party.
  function forget(p, store) {
    if (!p || !validId(p.id)) return Promise.resolve(false);
    var st = store || defaultStore(), ids = jget(idsKey(p)) || [];
    if (ids.indexOf(HOST) < 0) ids.push(HOST);
    lsDel(idsKey(p)); ssDel(tabKey(p));
    return Promise.all(ids.map(function (pid) { lsDel(lockKey(p, pid)); lsDel(hideKey(p, pid)); return st.remove(cacheKey(p, pid)); })).then(function () { return true; });
  }

  // Drop one player this device has been (a guest who left or was removed), keeping the
  // others: in tab-by-tab play the host and other players share this device's storage.
  // Resolves to how many players this device still has in the party.
  function forgetPid(p, pid, store) {
    if (!p || !validId(p.id) || !validPid(pid)) return Promise.resolve(0);
    var st = store || defaultStore(), ids = idsHere(p).filter(function (x) { return x !== pid; });
    if (ids.length) lsSet(idsKey(p), JSON.stringify(ids)); else lsDel(idsKey(p));
    if (ssGet(tabKey(p)) === pid) ssDel(tabKey(p));
    lsDel(lockKey(p, pid)); lsDel(hideKey(p, pid));
    return Promise.resolve(st.remove(cacheKey(p, pid))).then(function () { return ids.length; }, function () { return ids.length; });
  }
  // The players this device has been in a party (HOST among them if it hosts).
  function idsHere(p) { var ids = p && validId(p.id) ? jget(idsKey(p)) : null; return Array.isArray(ids) ? ids.filter(validPid) : []; }

  // ---------------------------------------------------------------- the app's database
  // Where this device can host: the account's Sync database; 'local' when the store says
  // so (cade-party-local = '1', for tests); otherwise not at all (why: 'no-sync').
  function hosting() {
    var Cade = root.Cade;
    if (!Cade || !Cade.store) return { can: false, db: null, local: true, why: 'no-sync' };
    if (Cade.store.get('cade-party-local') === '1') return { can: true, db: LOCAL, local: true, why: null };
    var url = Cade.store.get('cade-firebase-url') || '';
    var ok = !!(Cade.cloud && typeof Cade.cloud.configured === 'function' && Cade.cloud.configured() && validDb(url) && url !== LOCAL);
    return ok ? { can: true, db: url, local: false, why: null } : { can: false, db: null, local: true, why: 'no-sync' };
  }
  // The app's own (signed-in) connection when the party is in the user's Sync database.
  function rootFor(db) {
    var Cade = root.Cade;
    try {
      if (db === LOCAL || !Cade || !Cade.cloud || !Cade.cloud.configured() || (Cade.store.get('cade-firebase-url') || '') !== db) return Promise.resolve(null);
      return Promise.resolve(Cade.cloud.ref('party')).then(function (r) { return r ? r.root : null; }).catch(function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  }
  // The host's snapshot is sealed with the account's Sync key, so it follows the host.
  function cloudVault() {
    var Cade = root.Cade;
    try {
      if (!Cade || !Cade.cloud || !Cade.cloud.configured()) return null;
      return { seal: function (o) { return Cade.cloud.seal(o); }, open: function (s) { return Cade.cloud.unseal(s); } };
    } catch (e) { return null; }
  }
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
  // A Firebase app of our own, so a guest's page never touches the user's own sync connection.
  function ownRoot(db) {
    if (!ownApps[db]) {
      ownApps[db] = waitFirebase(15000).then(function (fb) {
        var app = fb.initializeApp({ databaseURL: db }, 'cade-party-' + Math.random().toString(36).slice(2, 8));
        return fb.database(app).ref();
      }).catch(function (e) { delete ownApps[db]; throw e; });
    }
    return ownApps[db];
  }

  // ---------------------------------------------------------------- transports
  /* A transport: start() → Promise; put(path, value, done(ok)); value(path, cb(val)) → off;
   * lane(pid, fromKey, cb(n, ct), ready()) → off; presence(on, act); end(why) → Promise; stop().
   * Paths are relative to the party's node. It reports status through hooks.status(s). */
  function fbTransport(party, pid, rootP, hooks) {
    var node = null, base = null, live = true, offs = [], me = { on: false, a: '' }, everOn = false, connT = null;
    function wrap(ref, evt, fn) { var h = ref.on(evt, fn, function () { /* denied */ }); offs.push(function () { ref.off(evt, h); }); return function () { ref.off(evt, h); }; }
    return {
      start: function () {
        return Promise.resolve(rootP).then(function (r) { return r || ownRoot(party.db); }).then(function (dbRoot) {
          if (!live) return;
          base = dbRoot.root || dbRoot;
          node = base.child(nodePath(party));
          connT = setTimeout(function () { if (!everOn) hooks.status('offline'); }, 7000);
          wrap(base.child('.info/connected'), 'value', function (s) {
            if (s.val() === true) {
              everOn = true;
              if (me.on) writePres();
              hooks.status('online');
            } else hooks.status(everOn ? 'offline' : 'connecting');
          });
          wrap(base.child('.info/serverTimeOffset'), 'value', function (s) { hooks.offset(+s.val() || 0); });
        });
      },
      put: function (path, v, done) {
        if (!node) { if (done) done(false); return; }
        node.child(path).set(v === undefined ? null : v, function (err) { if (done) done(!err); });
      },
      value: function (path, cb) { if (!node) return function () {}; return wrap(node.child(path), 'value', function (s) { cb(s.val()); }); },
      lane: function (lane, from, cb, ready) {
        if (!node) return function () {};
        var ref = node.child('ev/' + lane), q = from ? ref.orderByKey().startAt(String(from)) : ref;
        var off = wrap(q, 'child_added', function (s) { cb(s.key, s.val()); });
        q.once('value').then(function () { ready(); }, function () { ready(); });
        return off;
      },
      presence: function (on, act) { me = { on: on, a: act || '' }; writePres(); },
      end: function (why) { return node ? node.set({ tomb: { why: why || 'ended', at: TS() } }) : Promise.resolve(); },
      stop: function (gone) {
        live = false; clearTimeout(connT);
        if (node && !gone) {
          var r = node.child('pres/' + pid);
          try { r.set({ on: false, at: TS() }); } catch (e) { /* ignore */ }
          try { r.onDisconnect().cancel(); } catch (e) { /* ignore */ }
        }
        offs.forEach(function (f) { try { f(); } catch (e) { /* ignore */ } });
        offs = [];
      }
    };
    function writePres() {
      if (!node) return;
      var r = node.child('pres/' + pid);
      try {
        if (me.on) { r.onDisconnect().set({ on: false, at: TS() }); r.set({ on: true, at: TS(), a: me.a }); }
        else { r.set({ on: false, at: TS() }); r.onDisconnect().cancel(); }
      } catch (e) { /* ignore */ }
    }
  }

  // Same device, several tabs: one localStorage key per value (no read-modify-write races
  // between tabs), a BroadcastChannel to tell the others; presence by heartbeat.
  function localTransport(party, pid, hooks) {
    var pre = 'cade-pn-L-' + party.id + '/', bc = null, hb = null, wasOff = false, closed = false;
    var vals = [], lanes = [], seen = {}, me = { on: false, a: '' }, lastPres = '';
    // The latest value of each path, as its message (or this tab's own put) carried it:
    // another tab's localStorage write can reach this tab after its BroadcastChannel
    // message does, so a message's own value wins over a read of the store.
    var recent = {};
    function offline() { return lsGet('cade-pn-local-offline') === '1' || lsGet('cade-pn-local-offline-' + pid) === '1'; }
    function post(m) { try { if (bc && !offline()) bc.postMessage(m); } catch (e) { /* ignore */ } }
    function copy(v) { return v == null ? null : JSON.parse(JSON.stringify(v)); }
    function noteVal(path, v) {
      if (/^ev\//.test(path)) return;
      if (v == null) Object.keys(recent).forEach(function (k) { if (k.indexOf(path + '/') === 0) delete recent[k]; });
      recent[path] = v == null ? null : v;
    }
    function read(path) {
      if (path === 'pres') return presMap();
      if (hasOwn.call(recent, path)) return copy(recent[path]);
      var raw = lsGet(pre + path);
      if (raw != null) { try { return JSON.parse(raw); } catch (e) { return null; } }
      var kids = lsKeys(pre + path + '/'), out = null;
      kids.forEach(function (k) {
        var rest = k.slice((pre + path + '/').length);
        if (!rest || rest.indexOf('/') >= 0) return;
        try { (out = out || {})[rest] = JSON.parse(lsGet(k)); } catch (e) { /* ignore */ }
      });
      Object.keys(recent).forEach(function (k) {
        var rest = k.indexOf(path + '/') === 0 ? k.slice(path.length + 1) : '';
        if (!rest || rest.indexOf('/') >= 0) return;
        if (recent[k] == null) { if (out) delete out[rest]; } else (out = out || {})[rest] = copy(recent[k]);
      });
      return out && Object.keys(out).length ? out : null;
    }
    function presMap() {
      var out = {}, now = Date.now();
      lsKeys(pre + 'pres/').forEach(function (k) { try { out[k.slice((pre + 'pres/').length)] = JSON.parse(lsGet(k)); } catch (e) { /* ignore */ } });
      Object.keys(seen).forEach(function (p) {
        var s = seen[p];
        out[p] = { on: !!s.on && now - s.t < 5000, at: s.on && now - s.t < 5000 ? now : s.at, a: s.a || '' };
      });
      if (me.on && !offline()) out[pid] = { on: true, at: now, a: me.a };
      return out;
    }
    function fire(path) {
      vals.forEach(function (s) {
        if (s.path === path || path.indexOf(s.path + '/') === 0) {
          var v = read(s.path);
          setTimeout(function () { if (!closed && !s.off) s.cb(v); }, 0);
        }
      });
    }
    function presChanged() {
      var m = presMap(), sig = JSON.stringify(Object.keys(m).sort().map(function (k) { return [k, m[k].on, m[k].a]; }));
      if (sig === lastPres) return;
      lastPres = sig;
      fire('pres');
    }
    function laneScan(s) {
      var p0 = pre + 'ev/' + s.lane + '/';
      lsKeys(p0).map(function (k) { return k.slice(p0.length); }).sort().forEach(function (n) {
        if (s.from && n < s.from) return;
        var raw = lsGet(p0 + n);
        try { s.cb(n, JSON.parse(raw)); } catch (e) { /* ignore */ }
      });
    }
    function onPut(path, v) {
      noteVal(path, v);
      var m = /^ev\/([A-Za-z0-9]+)\/(\d+)$/.exec(path);
      if (m) {
        lanes.forEach(function (s) { if (!s.off && s.lane === m[1] && (!s.from || m[2] >= s.from)) setTimeout(function () { if (!closed && !s.off) s.cb(m[2], v); }, 0); });
        return;
      }
      fire(path);
    }
    function beat(ask) { post({ k: 'hb', pid: pid, on: me.on, a: me.a, at: Date.now(), ask: !!ask }); }
    function persistPres(on) { lsSet(pre + 'pres/' + pid, JSON.stringify({ on: false, at: Date.now(), a: '' })); if (on) { /* live presence is the heartbeat */ } }
    return {
      start: function () {
        if (typeof BroadcastChannel === 'function') {
          bc = new BroadcastChannel('cade-pn-' + party.id);
          bc.onmessage = function (e) {
            var m = e.data || {};
            if (closed || offline()) return;
            if (m.k === 'put' && typeof m.p === 'string') onPut(m.p, m.v);
            else if (m.k === 'hb' && validPid(m.pid) && m.pid !== pid) {
              seen[m.pid] = { t: Date.now(), on: !!m.on, a: String(m.a || ''), at: +m.at || Date.now() };
              if (m.ask && me.on) beat(false);
              presChanged();
            } else if (m.k === 'end') fire('tomb');
          };
        }
        wasOff = offline();
        hooks.status(wasOff ? 'offline' : 'online');
        hb = setInterval(function () {
          var off = offline();
          hooks.status(off ? 'offline' : 'online');
          if (!off) {
            if (wasOff) {   // back: everything may have moved on — read it all again
              vals.forEach(function (s) { var v = read(s.path); if (!s.off) s.cb(v); });
              lanes.forEach(function (s) { if (!s.off) laneScan(s); });
              hooks.back();
              beat(true);
            } else beat(false);
          }
          wasOff = off;
          presChanged();
        }, 1500);
        return Promise.resolve();
      },
      put: function (path, v, done) {
        if (closed || offline()) { if (done) setTimeout(function () { done(false); }, 0); return; }
        if (v === null || v === undefined) {
          lsDel(pre + path);
          lsKeys(pre + path + '/').forEach(lsDel);
        } else lsSet(pre + path, JSON.stringify(v));
        post({ k: 'put', p: path, v: v === undefined ? null : v });
        onPut(path, v === undefined ? null : v);
        if (done) setTimeout(function () { done(true); }, 0);
      },
      value: function (path, cb) {
        var s = { path: path, cb: cb, off: false };
        vals.push(s);
        var v = read(path), first = JSON.stringify(v);
        setTimeout(function () { if (!closed && !s.off) cb(v); }, 0);
        // writes from just before this tab subscribed may not have reached it yet: look again
        [1200, 4000].forEach(function (ms) {
          setTimeout(function () {
            if (closed || s.off || offline() || path === 'pres') return;
            var w = read(path);
            if (JSON.stringify(w) !== first) cb(w);
          }, ms);
        });
        return function () { s.off = true; };
      },
      lane: function (lane, from, cb, ready) {
        var s = { lane: lane, from: from ? String(from) : '', cb: cb, off: false };
        lanes.push(s);
        setTimeout(function () { if (closed || s.off) return; if (!offline()) laneScan(s); ready(); }, 0);
        [1200, 4000].forEach(function (ms) { setTimeout(function () { if (!closed && !s.off && !offline()) laneScan(s); }, ms); });   // as above (events dedupe)
        return function () { s.off = true; };
      },
      presence: function (on, act) {
        me = { on: !!on, a: act || '' };
        if (!on) persistPres(false);
        beat(on);
        presChanged();
      },
      end: function (why) {
        lsKeys(pre).forEach(lsDel);
        var tomb = { why: why || 'ended', at: Date.now() };
        recent = { tomb: tomb };
        lsSet(pre + 'tomb', JSON.stringify(tomb));
        post({ k: 'put', p: 'tomb', v: tomb });
        fire('tomb');
        return Promise.resolve();
      },
      stop: function (gone) {
        if (closed) return;
        me.on = false;
        if (!gone) persistPres(false);
        beat(false);
        closed = true;
        clearInterval(hb);
        try { if (bc) bc.close(); } catch (e) { /* ignore */ }
      }
    };
  }
  // Local parties nobody has touched for days are swept (tests and tries leave them behind).
  function sweepLocal(maxAge) {
    var cut = Date.now() - (maxAge || 3 * 86400000), seenIds = {};
    lsKeys('cade-pn-L-').forEach(function (k) { var id = k.slice(10, 32); if (validId(id)) seenIds[id] = 1; });
    Object.keys(seenIds).forEach(function (id) {
      var pre = 'cade-pn-L-' + id + '/', newest = 0;
      lsKeys(pre + 'pres/').forEach(function (k) { var v = jget(k); if (v && +v.at > newest) newest = +v.at; });
      var m = jget(pre + 'meta'); if (m && +m.at > newest) newest = +m.at;
      var tb = jget(pre + 'tomb'); if (tb && +tb.at > newest) newest = +tb.at;
      if (newest && newest < cut) lsKeys(pre).forEach(lsDel);
    });
  }

  // ---------------------------------------------------------------- the session
  function connect(o) {
    o = o || {};
    var P = o.party;
    if (!validParty(P)) throw new Error('PartyNet: connect needs a valid party');
    var noop = function () {};
    function cb(name) { var f = o[name]; return typeof f === 'function' ? f : noop; }
    function safe(f) { return function () { try { return f.apply(null, arguments); } catch (e) { if (root.console) root.console.error(e); return undefined; } }; }
    var onStatus = safe(cb('onStatus')), onRoster = safe(cb('onRoster')), onMeta = safe(cb('onMeta')), onEnd = safe(cb('onEnd')),
      onKicked = safe(cb('onKicked')), onError = safe(cb('onError')), onEvents = safe(cb('onEvents')), onState = safe(cb('onState')),
      onPrivate = safe(cb('onPrivate')), onStream = safe(cb('onStream'));
    var onIntentF = typeof o.onIntent === 'function' ? o.onIntent : null;
    var isHost = o.role === 'host';
    var mode = o.mode === 'events' ? 'events' : 'host';
    var S = {
      pid: resolvePid(P, o), tab: o.tab || TAB, status: 'connecting', closed: false, started: false, gone: null, kickedMe: false, sq: 0, hideSq: 0,
      store: o.store || defaultStore(), clock: new Clock(+(lsGet('cade-pn-off') || 0) || 0),
      salt: (function () { var r = rand(2); return ((r[0] << 8) | r[1]) % 1000; })(),
      name: cleanName(o.name) || (isHost ? 'Host' : 'Player'), color: -1, joined: 0, pair: null,
      pl: {}, plCt: {}, pres: {}, kicked: {}, locked: false, meta: null, metaW: false,
      known: {}, evs: [], pending: {}, waits: [], streams: 0,
      st: { v: 0, s: null, a: null, at: 0 }, pv: { v: 0, s: null },
      H: { v: 0, state: null, secret: null, priv: {}, proc: {}, wm: {}, acks: {}, dirty: false, dirtyPriv: {}, lastPub: 0, rate: {}, res: {} },
      throttle: Math.max(16, +o.throttle || 100), timeout: Math.max(500, +o.timeout || 20000),
      listen: o.listen === 'all' || o.listen === 'none' ? o.listen : 'own',
      vault: o.vault !== undefined ? o.vault : (isHost && P.db !== LOCAL ? cloudVault() : null)
    };
    var T = null, offs = [], laneOff = {}, inbox = [], inflight = 0, flushT = 0, saveT = 0, vaultT = 0, pubT = 0, lockT = 0, rosterT = 0;
    var pubQ = Promise.resolve(), needPub = [], gateDone = false, holdLanes = false;
    var gateSeen = { pl: 0, lock: 0, meta: 0, kick: 0, tomb: 0, state: mode === 'host' ? 0 : 1 };
    var syncedRes, syncedP = new Promise(function (r) { syncedRes = r; }), lanesWaiting = 0, firstLanes = true;
    var H = S.H;

    function setStatus(s) { if (S.status !== s) { S.status = s; onStatus(s); } }
    function now() { return S.clock.now(); }
    function pubOf(pid) { var r = S.pl[pid]; return r && validPub(r.pub) ? r.pub : (pid === S.pid && S.pair ? S.pair.pub : null); }

    // ---- persistence
    function snapshot() {
      var pend = {};
      for (var k in S.pending) pend[k] = S.pending[k].ct;
      var c = { v: 1, sq: ++S.sq, pid: S.pid, name: S.name, color: S.color, joined: S.joined, pair: S.pair ? { jwk: S.pair.jwk, pub: S.pair.pub } : null,
        evs: S.evs.slice(-4000), pending: pend, metaW: S.metaW };
      if (isHost) c.host = hostSnap();
      else { c.st = S.st; c.pv = S.pv; }
      return c;
    }
    function hostSnap() { if (Object.keys(H.proc).length > 3000) pruneProc(); return { v: H.v, state: H.state, secret: H.secret, priv: H.priv, proc: H.proc, wm: H.wm, acks: H.acks }; }
    function save() {
      if (!S.started) return Promise.resolve();
      var snap = snapshot(), sq = snap.sq;
      return Promise.resolve(S.store.set(cacheKey(P, S.pid), JSON.stringify(snap))).then(function (r) {
        // The store now holds something newer than the page-hide copy: drop that copy.
        if (S.hideSq && sq > S.hideSq && r !== false) { lsDel(hideKey(P, S.pid)); S.hideSq = 0; }
        return r;
      });
    }
    // Save at once, with the synchronous copy (the page is going, or may be killed in the background).
    function saveNow() {
      if (!S.started || S.closed) return;
      clearTimeout(saveT); saveT = 0;
      var json = JSON.stringify(snapshot());
      Promise.resolve(S.store.set(cacheKey(P, S.pid), json)).catch(noop);
      if (json.length <= HIDE_COPY_MAX) { lsSet(hideKey(P, S.pid), json); S.hideSq = S.sq; }
    }
    function saveSoon() { if (!saveT && !S.closed) saveT = setTimeout(function () { saveT = 0; save(); }, 400); }
    function vaultSoon() {
      if (!isHost || !S.vault || vaultT || S.closed) return;
      vaultT = setTimeout(function () {
        vaultT = 0;
        var snap = hostSnap();
        snap.pair = S.pair ? { jwk: S.pair.jwk, pub: S.pair.pub } : null;
        snap.name = S.name; snap.color = S.color; snap.joined = S.joined;
        if (jsonLen(snap) > MAX_STATE * 4) return;   // too big for the vault: the local cache still has it
        Promise.resolve(S.vault.seal(snap)).then(function (str) { if (typeof str === 'string' && T) T.put('hs', str); }).catch(noop);
      }, 2500);
    }
    function pruneProc() {
      var keep = {};
      Object.keys(H.proc).forEach(function (k) {
        var i = k.lastIndexOf(':'), by = k.slice(0, i), n = +k.slice(i + 1);
        if (!H.wm[by] || n >= H.wm[by] - WINDOW) keep[k] = 1;
      });
      H.proc = keep;
    }
    function restoreHost(h) {
      if (!h || typeof h !== 'object') return false;
      H.v = Math.max(H.v, +h.v || 0);
      H.state = h.state === undefined ? null : h.state;
      H.secret = h.secret === undefined ? null : h.secret;
      H.priv = h.priv && typeof h.priv === 'object' ? h.priv : {};
      H.proc = h.proc && typeof h.proc === 'object' ? h.proc : {};
      H.wm = h.wm && typeof h.wm === 'object' ? h.wm : {};
      H.acks = h.acks && typeof h.acks === 'object' ? h.acks : {};
      return true;
    }

    // ---- roster
    function cleanPl(rec, pid) {
      if (!rec || typeof rec !== 'object' || rec.pid !== pid) return null;
      var c = Math.floor(+rec.color);
      return { pid: pid, name: cleanName(rec.name) || 'Player', color: c >= 0 && c < COLORS.length ? c : 0,
        pub: validPub(rec.pub) ? rec.pub : null, at: +rec.at || 0, left: !!rec.left };
    }
    function roster() {
      var ids = Object.keys(S.pl).filter(function (pid) { return !S.kicked[pid]; });
      ids.sort(function (a, b) {
        if (a === HOST) return -1;
        if (b === HOST) return 1;
        return (S.pl[a].at - S.pl[b].at) || (a < b ? -1 : 1);
      });
      var used = {};
      return ids.map(function (pid) {
        var r = S.pl[pid], c = r.color, pr = S.pres[pid] || {};
        if (used[c] && !r.left) for (var i = 0; i < COLORS.length; i++) if (!used[i]) { c = i; break; }
        if (!r.left) used[c] = 1;
        var on = pid === S.pid ? S.status === 'online' && !r.left : !!pr.on && !r.left;
        return { id: pid, name: r.name, color: c, hex: COLORS[c].hex, css: COLORS[c].css, host: pid === HOST, me: pid === S.pid,
          on: on, at: +pr.at || 0, act: on ? (pid === S.pid ? S.act || '' : String(pr.a || '')) : '', left: r.left, joined: r.at };
      });
    }
    function rosterChanged() {
      if (rosterT || S.closed) return;
      rosterT = setTimeout(function () { rosterT = 0; if (!S.closed) onRoster(roster()); }, 30);
    }
    function player(pid) {
      var list = roster();
      for (var i = 0; i < list.length; i++) if (list[i].id === pid) return list[i];
      return { id: pid, name: 'Player', color: 0, hex: COLORS[0].hex, css: COLORS[0].css, host: pid === HOST, me: pid === S.pid, on: false, at: 0, act: '', left: false, joined: 0 };
    }
    function freeColor() {
      var used = {};
      roster().forEach(function (p) { if (!p.left && !p.me) used[p.color] = 1; });
      for (var i = 0; i < COLORS.length; i++) if (!used[i]) return i;
      return Math.floor(Math.random() * COLORS.length);
    }
    function writePl(extra) {
      if (S.color < 0) S.color = freeColor();
      if (!S.joined) S.joined = now();
      var rec = { pid: S.pid, name: S.name, color: S.color, pub: S.pair.pub, at: S.joined, left: false };
      for (var k in extra || {}) rec[k] = extra[k];
      S.pl[S.pid] = cleanPl(rec, S.pid);
      rosterChanged();
      saveSoon();
      return seal(P, 'pl/' + S.pid, rec).then(function (ct) {
        S.plCt[S.pid] = ct;
        return new Promise(function (res) { if (T) T.put('pl/' + S.pid, ct, res); else res(false); });
      });
    }
    function onPl(map) {
      map = map && typeof map === 'object' ? map : {};
      var jobs = [];
      Object.keys(map).forEach(function (pid) {
        if (!validPid(pid) || S.plCt[pid] === map[pid]) return;
        var ct = map[pid];
        S.plCt[pid] = ct;
        jobs.push(open(P, 'pl/' + pid, ct).then(function (rec) {
          var r = cleanPl(rec, pid);
          if (r && S.plCt[pid] === ct) S.pl[pid] = r;
        }));
      });
      Promise.all(jobs).then(function () {
        gateSeen.pl = 1;
        rosterChanged();
        syncLanes();
        if (needPub.length) { var q = needPub; needPub = []; q.forEach(function (f) { f(); }); }
        if (isHost) Object.keys(H.dirtyPriv).length && schedulePublish();
        gate();
      });
    }

    // ---- joining: a guest is let in unless the party is locked or full
    function gate() {
      if (gateDone || S.closed) return;
      for (var g in gateSeen) if (!gateSeen[g]) return;
      gateDone = true;
      if (S.kickedMe || S.gone) return;
      var mine = S.pl[S.pid];
      if (!isHost && !mine) {
        var active = roster().filter(function (p) { return !p.left; }).length;
        var max = Math.min(MAX_PLAYERS, Math.max(2, +(S.meta && S.meta.max) || MAX_PLAYERS));
        if (S.locked) { fail('locked'); return; }
        if (active >= max) { fail('full'); return; }
      }
      rememberPid(P, S.pid);
      writePl(mine && mine.left ? { left: false } : null);
      if (isHost && !S.metaW && o.meta) writeMeta(o.meta);
      T.presence(true, S.act);
      if (isHost) {
        if (H.state !== null) H.dirty = true;
        Object.keys(H.priv).forEach(function (pid) { H.dirtyPriv[pid] = 1; });
        schedulePublish(true);
      }
    }
    function fail(code) {
      onError(code);
      api.close();
    }
    function writeMeta(m) {
      var meta = {};
      for (var k in m) meta[k] = m[k];
      meta.game = P.game; meta.created = meta.created || Date.now();
      meta.max = Math.min(MAX_PLAYERS, Math.max(2, Math.floor(+meta.max) || MAX_PLAYERS));
      S.meta = meta;
      return seal(P, 'meta', meta).then(function (h) {
        T.put('meta', { v: V, at: TS(), h: h }, function (ok) { if (ok) { S.metaW = true; saveSoon(); } });
      });
    }

    // ---- lanes
    function wantLane(pid) {
      if (mode === 'events' || isHost || S.listen === 'all') return true;
      return S.listen === 'own' && pid === S.pid;
    }
    function syncLanes() {
      if (!T || S.closed || holdLanes) return;
      var ids = Object.keys(S.pl).concat([HOST, S.pid]);
      ids.forEach(function (pid) {
        if (laneOff[pid] || !wantLane(pid) || !validPid(pid)) return;
        var from = isHost && mode === 'host' && H.wm[pid] ? String(Math.max(0, H.wm[pid] - WINDOW)) : '';
        lanesWaiting++;
        laneOff[pid] = T.lane(pid, from, function (n, ct) { incoming(pid, n, ct); }, function () {
          lanesWaiting--;
          settle();
        });
      });
    }
    function settle() {
      if (lanesWaiting > 0 || !firstLanes) return;
      (function wait() {
        if (S.closed) return syncedRes(false);
        if (inflight) { setTimeout(wait, 30); return; }
        firstLanes = false;
        clearTimeout(flushT); flush();
        if (!isHost && mode === 'host') { (function ws(t0) { if (S.st.v || Date.now() - t0 > 1500 || S.closed) syncedRes(true); else setTimeout(function () { ws(t0); }, 40); })(Date.now()); }
        else syncedRes(true);
      })();
    }
    function remember(ev) {
      var k = evKey(ev);
      if (S.known[k]) return false;
      S.known[k] = 1; S.evs.push(ev); S.clock.see(ev.t);
      return true;
    }
    // A private payload: sealed between the sender and the host (ECDH), so only they can read it.
    function unsealX(ev) {
      if (ev.x == null) return Promise.resolve(ev);
      var other = isHost ? ev.by : (ev.by === S.pid ? HOST : null);
      if (!other) { ev.sealed = true; return Promise.resolve(ev); }
      var pub = pubOf(other);
      if (!pub) return new Promise(function (res) { needPub.push(function () { unsealX(ev).then(res); }); });
      return openPair(P, S.pair, pub, 'ev/' + ev.by + '/' + ev.n, ev.x).then(function (d) {
        if (d && typeof d === 'object' && hasOwn.call(d, 'd')) ev.d = d.d; else ev.sealed = true;
        return ev;
      });
    }
    function incoming(lane, n, ct) {
      if (S.closed || S.known[lane + ':' + n] || (isHost && mode === 'host' && H.proc[lane + ':' + n])) return;
      inflight++;
      open(P, 'ev/' + lane + '/' + n, ct).then(function (ev) {
        if (!ev || !validEvent(ev, lane, n) || S.known[evKey(ev)]) return null;
        return unsealX(ev);
      }).then(function (ev) {
        inflight--;
        if (ev && remember(ev)) inbox.push(ev);
        if (!inflight) { clearTimeout(flushT); flushT = setTimeout(flush, 20); }
      }, function () { inflight--; });
    }
    function flush() {
      if (S.closed || !inbox.length) return;
      var batch = inbox.sort(cmp);
      inbox = [];
      deliver(batch, 'net');
      saveSoon();
    }
    function deliver(batch, src) {
      if (isHost && mode === 'host') batch.forEach(function (ev) { process(ev, src); });
      else batch.forEach(function (ev) { if (ev.type === '~' && !ev.sealed) onStream(chunkOf(ev), player(ev.by), src); });
      onEvents(batch, src);
    }

    // ---- host: each intent exactly once, ever
    // By the sender's own event times, so a queue flushed after a while offline isn't refused.
    function rateOk(pid, t) {
      var r = H.rate[pid] || (H.rate[pid] = { tok: 60, t: t });
      r.tok = Math.min(60, r.tok + Math.max(0, t - r.t) * 0.04);   // 40 a second, bursts of 60
      r.t = Math.max(r.t, t);
      if (r.tok < 1) return false;
      r.tok -= 1;
      return true;
    }
    function process(ev, src) {
      var k = evKey(ev);
      if (H.proc[k]) return;
      H.proc[k] = 1;
      H.wm[ev.by] = Math.max(H.wm[ev.by] || 0, ev.n);
      var ok = true, why = null, pl = player(ev.by);
      if (S.kicked[ev.by]) { ok = false; why = 'kicked'; }
      else if (ev.by !== HOST && !rateOk(ev.by, ev.t)) { ok = false; why = 'rate'; }
      else if (ev.sealed) { ok = false; why = 'sealed'; }
      else if (ev.type === '~') { onStream(chunkOf(ev), pl, src); saveSoon(); vaultSoon(); return; }
      else if (onIntentF) {
        var r;
        try { r = onIntentF({ type: ev.type, data: ev.d, by: ev.by, t: ev.t, n: ev.n, key: k, src: src }, pl); }
        catch (e) { if (root.console) root.console.error(e); r = 'error'; }
        if (r === false) { ok = false; why = 'invalid'; }
        else if (typeof r === 'string') { ok = false; why = r.slice(0, 80); }
      }
      var a = H.acks[ev.by] || (H.acks[ev.by] = { n: 0, r: [] });
      a.n = Math.max(a.n, ev.n);
      if (!ok) { a.r.push([ev.n, why]); if (a.r.length > 32) a.r.splice(0, a.r.length - 32); }
      if (ev.by === S.pid) H.res[k] = { ok: ok, why: why };
      H.dirty = true;
      schedulePublish();
      saveSoon(); vaultSoon();
    }
    function schedulePublish(fast) {
      if (!isHost || S.closed || pubT) return;
      var wait = fast ? 0 : Math.max(0, H.lastPub + S.throttle - Date.now());
      pubT = setTimeout(function () { pubT = 0; publish(); }, wait);
    }
    function publish() {
      if (S.closed || !T || !gateDone) return;
      H.lastPub = Date.now();
      if (H.dirty) {
        H.dirty = false;
        var v = ++H.v, env = { s: H.state, a: H.acks };
        pubQ = pubQ.then(function () {
          return seal(P, 'state', env).then(function (h) { return new Promise(function (res) { T.put('state', { v: v, at: TS(), h: h }, res); }); });
        }).catch(noop);
      }
      Object.keys(H.dirtyPriv).forEach(function (pid) {
        var pub = pubOf(pid), rec = H.priv[pid];
        if (!pub || !rec) return;
        delete H.dirtyPriv[pid];
        rec.v = ++H.v;
        var msg = { v: rec.v, s: rec.s };
        pubQ = pubQ.then(function () {
          return sealPair(P, S.pair, pub, 'priv/' + pid, msg).then(function (h) { return new Promise(function (res) { T.put('priv/' + pid, { v: msg.v, h: h }, res); }); });
        }).catch(noop);
      });
      saveSoon();
    }

    // ---- guest: the host's state and my private state
    function onStateVal(val) {
      if (!val || typeof val !== 'object' || typeof val.h !== 'string') return;
      var v = +val.v || 0;
      if (isHost) { if (v > H.v) H.v = v; return; }   // a restarted host continues the count
      if (v <= S.st.v) return;
      open(P, 'state', val.h).then(function (env) {
        if (!env || typeof env !== 'object' || v <= S.st.v || S.closed) return;
        S.st = { v: v, s: env.s === undefined ? null : env.s, a: env.a && typeof env.a === 'object' ? env.a : {}, at: +val.at || 0 };
        onState(S.st.s, { v: v, src: 'net' });
        checkWaits();
        saveSoon();
      });
    }
    function onPrivVal(val) {
      if (isHost || !val || typeof val !== 'object' || typeof val.h !== 'string') return;
      var v = +val.v || 0;
      if (v <= S.pv.v) return;
      var go = function () {
        var hp = pubOf(HOST);
        if (!hp) { needPub.push(go); return; }
        openPair(P, S.pair, hp, 'priv/' + S.pid, val.h).then(function (m) {
          if (!m || typeof m !== 'object' || v <= S.pv.v || S.closed) return;
          S.pv = { v: v, s: m.s === undefined ? null : m.s };
          onPrivate(S.pv.s, { v: v, src: 'net' });
          saveSoon();
        });
      };
      go();
    }
    function checkWaits() {
      var a = (S.st.a || {})[S.pid];
      if (!a) return;
      S.waits = S.waits.filter(function (w) {
        if (w.n > a.n) return true;
        var rej = null;
        (a.r || []).forEach(function (x) { if (x[0] === w.n) rej = x[1]; });
        clearTimeout(w.t);
        w.res({ ok: !rej, why: rej || null });
        return false;
      });
    }

    // ---- outgoing
    function send(k) {
      var p = S.pending[k];
      if (!p || !T || p.busy) return;
      p.busy = true;
      T.put('ev/' + p.ev.by + '/' + p.ev.n, p.ct, function (ok) {
        p.busy = false;
        if (ok && S.pending[k]) { delete S.pending[k]; saveSoon(); }
      });
    }
    function flushPending() { Object.keys(S.pending).forEach(send); }
    function push(type, data, opts) {
      if (S.closed || !S.started) return null;
      if (typeof type !== 'string' || !type || type.length > 24) throw new Error('PartyNet: event type must be 1–24 chars');
      var ev = { type: type, by: S.pid, t: S.clock.next() };
      ev.n = ev.t * 1000 + S.salt;
      if (data !== undefined) ev.d = data;
      var priv = !!(opts && opts.private);
      var size = jsonLen(ev) * (priv ? 1.4 : 1);
      if (size > MAX_EV) throw new Error('PartyNet: event too big (' + Math.round(size) + ' > ' + MAX_EV + ' bytes)');
      remember(ev);
      var k = evKey(ev);
      var wire = priv ? new Promise(function (res) {
        var go = function () { var hp = pubOf(HOST); if (hp) res(hp); else needPub.push(go); };
        go();
      }).then(function (hp) {
        return sealPair(P, S.pair, hp, 'ev/' + ev.by + '/' + ev.n, { d: ev.d }).then(function (x) { return { type: ev.type, by: ev.by, t: ev.t, n: ev.n, x: x }; });
      }) : Promise.resolve(ev);
      wire.then(function (w) { return seal(P, 'ev/' + ev.by + '/' + ev.n, w); }).then(function (ct) {
        S.pending[k] = { ev: ev, ct: ct };
        save();
        send(k);
      }).catch(function (e) { if (root.console) root.console.warn('PartyNet: not sent', e && e.message); });
      deliver([ev], 'self');
      return ev;
    }
    function waitAck(ev) {
      if (!ev) return Promise.resolve({ ok: false, why: S.closed ? 'closed' : 'not started' });
      if (isHost) { var k = evKey(ev), r = H.res[k] || { ok: true, why: null }; delete H.res[k]; return Promise.resolve(r); }
      return new Promise(function (res) {
        var w = { n: ev.n, res: res, t: 0 };
        w.t = setTimeout(function () { S.waits = S.waits.filter(function (x) { return x !== w; }); res({ ok: false, why: 'timeout' }); }, S.timeout);
        S.waits.push(w);
        checkWaits();
      });
    }

    // ---- streams: points batched into events every ~80 ms, with caps
    function stream(so) {
      so = so || {};
      var id = (++S.streams).toString(36) + S.salt.toString(36) + (S.clock.now() % 1296).toString(36);
      var every = Math.max(40, Math.min(500, +so.every || 80)), max = Math.max(2, Math.min(1500, +so.max || 400));
      var total = Math.max(max, Math.min(200000, +so.total || 40000));
      var st = { id: S.pid + '/' + id, full: false, closed: false, count: 0 };
      var seq = 0, buf = [], timer = 0, priv = !!so.private;
      function flushSt(end) {
        clearTimeout(timer); timer = 0;
        if (!buf.length && !end) return;
        var d = { s: id, q: seq++, p: buf };
        if (d.q === 0) { d.k = String(so.kind || '').slice(0, 24); if (so.meta !== undefined) d.m = so.meta; }
        if (end) d.e = 1;
        buf = [];
        try { push('~', d, { private: priv }); } catch (e) { st.full = true; st.closed = true; }
      }
      st.add = function () {
        if (st.closed || S.closed) return false;
        var a = arguments.length === 1 && Array.isArray(arguments[0]) ? arguments[0] : arguments;
        if (st.count + a.length > total) { st.full = true; return false; }
        for (var i = 0; i < a.length; i++) { var x = +a[i]; buf.push(isFinite(x) ? Math.round(x) : 0); }
        st.count += a.length;
        if (buf.length >= max) flushSt(false);
        else if (!timer) timer = setTimeout(function () { flushSt(false); }, every);
        return true;
      };
      st.flush = function () { if (!st.closed) flushSt(false); };
      st.end = function () { if (st.closed) return; st.closed = true; flushSt(true); };
      return st;
    }

    // ---- connecting
    function startT() {
      if (S.closed) return;
      var hooks = {
        status: function (s) {
          var was = S.status;
          setStatus(s);
          if (s === 'online' && was !== 'online') {
            flushPending();
            if (gateDone) T.presence(true, S.act);
            if (isHost && gateDone) { H.dirty = true; Object.keys(H.priv).forEach(function (pid) { H.dirtyPriv[pid] = 1; }); schedulePublish(true); }
          }
          rosterChanged();
        },
        offset: function (v) { S.clock.off = v; lsSet('cade-pn-off', String(v)); },
        back: function () { flushPending(); }
      };
      if (P.db === LOCAL) T = localTransport(P, S.pid, hooks);
      else {
        var rootP = o.root !== undefined ? Promise.resolve(o.root) : rootFor(P.db);
        T = fbTransport(P, S.pid, rootP, hooks);
      }
      return Promise.resolve(T.start()).then(function () {
        if (S.closed) return;
        offs.push(T.value('meta', function (m) {
          gateSeen.meta = 1;
          if (m && typeof m.h === 'string') open(P, 'meta', m.h).then(function (h) { if (h && !S.closed) { S.meta = h; if (isHost) S.metaW = true; onMeta(h); } gate(); });
          else gate();
        }));
        offs.push(T.value('lock', function (v) { gateSeen.lock = 1; S.locked = v === true; gate(); }));
        offs.push(T.value('kick', function (m) {
          gateSeen.kick = 1;
          var k = {};
          if (m && typeof m === 'object') Object.keys(m).forEach(function (pid) { if (validPid(pid) && pid !== HOST) k[pid] = 1; });
          S.kicked = k;
          if (k[S.pid] && !S.kickedMe) { S.kickedMe = true; api.close(); forgetPid(P, S.pid, S.store); onKicked(); return; }
          rosterChanged(); gate();
        }));
        offs.push(T.value('tomb', function (v) {
          gateSeen.tomb = 1;
          if (v && typeof v === 'object' && !S.gone) { S.gone = v; onEnd(v); }
          gate();
        }));
        offs.push(T.value('pl', onPl));
        offs.push(T.value('pres', function (m) {
          var pr = {};
          if (m && typeof m === 'object') Object.keys(m).forEach(function (pid) { var x = m[pid] || {}; if (validPid(pid)) pr[pid] = { on: !!x.on, at: +x.at || 0, a: String(x.a || '').slice(0, 24) }; });
          S.pres = pr;
          rosterChanged();
        }));
        if (mode === 'host') {
          if (!isHost) offs.push(T.value('priv/' + S.pid, onPrivVal));
          offs.push(T.value('state', function (v) { onStateVal(v); gateSeen.state = 1; gate(); }));
        }
        syncLanes();
        if (!lanesWaiting) settle();
        flushPending();
      }).catch(function () {
        setStatus('offline');
        T = null;
        if (!S.closed) setTimeout(startT, 15000);
      });
    }
    // The host on a device without its snapshot: the vault (its Sync key) brings it back.
    function fromVault() {
      return new Promise(function (res) {
        var done = false, off = null;
        var finish = function (v) { if (done) return; done = true; if (off) off(); res(v); };
        setTimeout(function () { finish(null); }, 6000);
        (function wait(t0) {
          if (T && T.value && S.status !== 'connecting') {
            off = T.value('hs', function (str) {
              if (typeof str !== 'string') { finish(null); return; }
              Promise.resolve(S.vault.open(str)).then(finish, function () { finish(null); });
            });
          } else if (Date.now() - t0 < 6000) setTimeout(function () { wait(t0); }, 50);
        })(Date.now());
      });
    }

    // Leaving the page (a reload too): save now, and let go of this tab's claim on the player
    // so the reloaded page is it again at once (a page back from the bfcache claims it again).
    var onHide = function () {
      if (!S.started || S.closed) return;
      saveNow();
      var lk = jget(lockKey(P, S.pid));
      if (lk && lk.tab === S.tab) lsDel(lockKey(P, S.pid));
    };
    var onVis = function () { if (root.document && root.document.visibilityState === 'hidden') saveNow(); };
    var api = {
      get me() { return S.pid; },
      get isHost() { return isHost; },
      get mode() { return mode; },
      get status() { return S.status; },
      get meta() { return S.meta; },
      get gone() { return S.gone; },
      get state() { return isHost ? H.state : S.st.s; },
      get version() { return isHost ? H.v : S.st.v; },
      get priv() { return isHost ? null : S.pv.s; },
      get secret() { return isHost ? H.secret : null; },
      get name() { return S.name; },
      get closed() { return S.closed; },
      now: now,
      roster: roster,
      player: player,
      events: function () { return S.evs.slice().sort(cmp); },
      pendingCount: function () { return Object.keys(S.pending).length; },
      synced: function (ms) {
        return Promise.race([syncedP, new Promise(function (res) { setTimeout(function () { res(false); }, ms || 8000); })]);
      },
      start: function () {
        if (S.started || S.closed) return Promise.resolve(api);
        if (!isHost && S.pid === HOST) return Promise.reject(new Error('guest cannot be H'));
        var lk = jget(lockKey(P, S.pid));
        if (isHost && lk && lk.tab !== S.tab && Date.now() - (+lk.at || 0) < LOCK_STALE) {
          var e = new Error('This party is open in another tab'); e.code = 'busy';
          onError('busy');
          return Promise.reject(e);
        }
        var holdLock = function () { lsSet(lockKey(P, S.pid), JSON.stringify({ tab: S.tab, at: Date.now() })); };
        holdLock();
        lockT = setInterval(holdLock, 2000);
        if (P.db === LOCAL) sweepLocal();
        return S.store.get(cacheKey(P, S.pid)).then(function (raw) {
          var c = null, x = null, xs = lsGet(hideKey(P, S.pid));
          try { c = raw ? JSON.parse(raw) : null; } catch (e) { c = null; }
          try { x = xs ? JSON.parse(xs) : null; } catch (e) { x = null; }
          if (c && c.pid !== S.pid) c = null;
          if (x && x.pid === S.pid && (!c || (+x.sq || 0) > (+c.sq || 0))) c = x;   // the page-hide copy is newer
          if (xs) S.hideSq = x && +x.sq > 0 ? +x.sq : 1;
          if (c) S.sq = Math.max(S.sq, +c.sq || 0);
          if (c) {
            if (c.name && !o.name) S.name = cleanName(c.name) || S.name;
            if (typeof c.color === 'number') S.color = c.color;
            S.joined = +c.joined || 0;
            S.metaW = !!c.metaW;
          }
          return (c && c.pair ? loadPair(c.pair).catch(function () { return newPair(); }) : newPair()).then(function (pair) {
            S.pair = pair;
            var evs = [];
            if (c && Array.isArray(c.evs)) c.evs.forEach(function (ev) { if (ev && validEvent(ev, ev.by, ev.n) && remember(ev)) evs.push(ev); });
            if (c && c.pending) Object.keys(c.pending).forEach(function (k) {
              for (var i = 0; i < S.evs.length; i++) if (evKey(S.evs[i]) === k) { S.pending[k] = { ev: S.evs[i], ct: c.pending[k] }; break; }
            });
            var hadHost = isHost && c && restoreHost(c.host);
            if (!isHost && c) {
              if (c.st && typeof c.st === 'object') S.st = { v: +c.st.v || 0, s: c.st.s === undefined ? null : c.st.s, a: c.st.a || {}, at: +c.st.at || 0 };
              if (c.pv && typeof c.pv === 'object') S.pv = { v: +c.pv.v || 0, s: c.pv.s === undefined ? null : c.pv.s };
            }
            S.started = true;
            if (root.addEventListener) root.addEventListener('pagehide', onHide);
            if (root.document && root.document.addEventListener) root.document.addEventListener('visibilitychange', onVis);
            evs.sort(cmp);
            if (evs.length) {
              if (isHost && mode === 'host') evs.forEach(function (ev) { if (!H.proc[evKey(ev)]) process(ev, 'cache'); });
              onEvents(evs, 'cache');
            }
            if (!isHost && S.st.v) onState(S.st.s, { v: S.st.v, src: 'cache' });
            if (!isHost && S.pv.v) onPrivate(S.pv.s, { v: S.pv.v, src: 'cache' });
            if (isHost && !hadHost && S.vault) holdLanes = true;
            startT();
            if (holdLanes) {
              var release = function () { holdLanes = false; syncLanes(); };
              return fromVault().then(function (snap) {
                if (snap && typeof snap === 'object' && !S.closed) {
                  restoreHost(snap);
                  if (H.state !== null) { H.dirty = true; schedulePublish(true); }
                  var after = function () { save(); release(); onState(H.state, { v: H.v, src: 'vault' }); };
                  if (snap.pair) return loadPair(snap.pair).then(function (pr) { S.pair = pr; if (snap.name && !o.name) S.name = cleanName(snap.name) || S.name; if (typeof snap.color === 'number') S.color = snap.color; S.joined = +snap.joined || S.joined; after(); }, after);
                  after();
                } else release();
              });
            }
            if (isHost && hadHost) onState(H.state, { v: H.v, src: 'cache' });
          });
        }).then(function () { return api; });
      },
      push: function (type, data, opts) { return push(type, data, opts); },
      intent: function (type, data, opts) {
        var ev;
        try { ev = push(type, data, opts); } catch (e) { return Promise.resolve({ ok: false, why: 'too big' }); }
        return waitAck(ev);
      },
      stream: stream,
      setActivity: function (a) {
        a = String(a || '').slice(0, 24);
        if (a === (S.act || '')) return;
        S.act = a;
        if (T && gateDone && !S.closed) T.presence(true, a);
        rosterChanged();
      },
      rename: function (name) {
        var n = cleanName(name);
        if (!n || n === S.name) return;
        S.name = n;
        if (gateDone) writePl();
      },
      // ---- host
      setState: function (s, opts) {
        if (!isHost) throw new Error('PartyNet: only the host sets the state');
        var size = jsonLen(s);
        if (size > MAX_STATE) throw new Error('PartyNet: state too big (' + size + ' > ' + MAX_STATE + ' bytes)');
        H.state = s === undefined ? null : JSON.parse(JSON.stringify(s));
        H.dirty = true;
        schedulePublish(opts && opts.now);
        saveSoon(); vaultSoon();
      },
      setPrivate: function (pid, obj) {
        if (!isHost) throw new Error('PartyNet: only the host sets private state');
        if (!validPid(pid)) return;
        var size = jsonLen(obj);
        if (size > MAX_STATE) throw new Error('PartyNet: private state too big (' + size + ' bytes)');
        H.priv[pid] = { v: (H.priv[pid] && H.priv[pid].v) || 0, s: obj === undefined ? null : JSON.parse(JSON.stringify(obj)) };
        H.dirtyPriv[pid] = 1;
        schedulePublish();
        saveSoon(); vaultSoon();
      },
      privateOf: function (pid) { return isHost && H.priv[pid] ? H.priv[pid].s : null; },
      // Kept by reference (the host's live model; call again after each change, it's cheap):
      // saved to the cache (debounced) and to the vault (if it fits) — never published.
      setSecret: function (obj) {
        if (!isHost) throw new Error('PartyNet: only the host keeps a secret');
        H.secret = obj === undefined ? null : obj;
        saveSoon(); vaultSoon();
      },
      kick: function (pid) {
        if (!isHost || !validPid(pid) || pid === HOST || !T) return;
        S.kicked[pid] = 1;
        T.put('kick/' + pid, { at: TS() });
        rosterChanged();
      },
      lock: function (on) { if (isHost && T) { S.locked = !!on; T.put('lock', on ? true : null); } },
      end: function () {
        if (!isHost) return Promise.resolve(false);
        var t = T;
        return Promise.race([Promise.resolve(t ? t.end('ended') : null).catch(noop), new Promise(function (r) { setTimeout(r, 2500); })]).then(function () {
          S.gone = { why: 'ended', at: Date.now() };
          api.close();
          return forget(P, S.store);
        });
      },
      // ---- everyone
      leave: function () {
        if (S.closed) return Promise.resolve(false);
        var w = gateDone && S.pair ? writePl({ left: true }) : Promise.resolve();
        return Promise.race([w, new Promise(function (r) { setTimeout(r, 1500); })]).then(function () {
          api.close();
          return isHost ? forget(P, S.store) : forgetPid(P, S.pid, S.store);
        });
      },
      flush: function () { clearTimeout(saveT); saveT = 0; return save(); },
      close: function () {
        if (S.closed) return;
        clearTimeout(saveT); saveT = 0;
        save();
        S.closed = true;
        clearTimeout(flushT); clearTimeout(pubT); clearTimeout(rosterT); clearTimeout(vaultT); clearInterval(lockT);
        var lk = jget(lockKey(P, S.pid));
        if (lk && lk.tab === S.tab) lsDel(lockKey(P, S.pid));
        offs.forEach(function (f) { try { f(); } catch (e) { /* ignore */ } });
        Object.keys(laneOff).forEach(function (k) { try { laneOff[k](); } catch (e) { /* ignore */ } });
        if (T) T.stop(!!S.gone);
        S.waits.forEach(function (w) { clearTimeout(w.t); w.res({ ok: false, why: 'closed' }); });
        S.waits = [];
        if (root.removeEventListener) root.removeEventListener('pagehide', onHide);
        if (root.document && root.document.removeEventListener) root.document.removeEventListener('visibilitychange', onVis);
        syncedRes(false);
      }
    };
    return api;
  }

  var api = {
    V: V, HOST: HOST, LOCAL: LOCAL, MAX_EV: MAX_EV, MAX_STATE: MAX_STATE, MAX_PLAYERS: MAX_PLAYERS, COLORS: COLORS,
    newId: newId, newKey: newKey, newPid: newPid, validId: validId, validKey: validKey, validPid: validPid, validGame: validGame,
    validDb: validDb, validParty: validParty, cleanName: cleanName,
    newParty: newParty, joinUrl: joinUrl, parseLink: parseLink, decodeLink: decodeLink, linkGame: linkGame, takeLink: takeLink, nodePath: nodePath,
    seal: seal, open: open, newPair: newPair, loadPair: loadPair, sealPair: sealPair, openPair: openPair,
    evKey: evKey, cmp: cmp, validEvent: validEvent, Clock: Clock, Log: Log, StreamSet: StreamSet,
    hosting: hosting, rootFor: rootFor, cloudVault: cloudVault, ownRoot: ownRoot, memStore: memStore,
    resolvePid: resolvePid, knownPid: knownPid, inUse: inUse, hostHere: hostHere, forget: forget, forgetPid: forgetPid, idsHere: idsHere, sweepLocal: sweepLocal,
    connect: connect
  };
  root.__PartyNet = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
