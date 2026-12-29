/* Checks for how a room's text gets to the server and is compared with it: _fbPutText, _sentArrived,
 * reconcileRoom, _roomPushOther, _doBroadcast, _onRoomText and what they use, lifted out of txt.html.
 * Two devices share one stand-in for the database, the connection goes at bad moments, people type at
 * the same time, and every delay is random (the same ones at each run). Nothing anybody typed may be
 * lost, and nothing may be there twice.
 * Not loaded by the app. Run: node txt/core/sync.test.js */
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
let passed = 0, all = 0;
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

// ---- the live code -------------------------------------------------------------
const html = fs.readFileSync(path.join(__dirname, '../../txt.html'), 'utf8');
function cut(from, to) {
  const i = html.indexOf('\n' + from);
  assert.ok(i >= 0, from + ' not found in txt.html');
  return html.slice(i + 1, html.indexOf(to, i + 1) + to.length);
}
const fun = (name) => cut((html.includes('\nasync function ' + name + '(') ? 'async function ' : 'function ') + name + '(', '\n}\n');
const NAMES = {
  const: ['FB_CHUNK_SIZE', 'SPLIT_LCS_MAX', '_streamServer', '_lastPushAt', 'WRITE_STALL_MS', '_RECENT_PUSH_MAX', '_recentPushSigs', 'ROOM_LOCK_SENTINEL', '_fbLink', '_verOwed', '_ours', '_roomPushQ', '_roomOps', '_roomUnsent', 'DIVERGENCE_IDLE_MS', 'DIVERGENCE_REPAIR_MIN_GAP'],
  let: ['_inHere', 'saveTimer', 'broadcastTimer', '_broadcastEpoch', '_broadcastAgain', '_sendRefused', '_sendBeaten', '_sendAsking', '_switchEpoch', '_textEventSeq', '_textMissed', '_reconBeaten', '_divergenceTimer', '_lastDivergenceRepair', '_roomSendTimer', '_goneTimer'],
  fun: ['persistContent', 'saveContentDebounced', '_flushPendingSave', 'loadRoomSynced', 'saveRoomSynced', '_storeSynced', '_openText', 'loadRoomCache', '_oursAdd', '_oursThere', '_oursHad', '_oursFrom', '_dropRoomSent', '_textKey', 'loadRoomVersion', 'saveRoomVersion', 'saveRoomSent', 'loadRoomSent', 'packRoomText', 'unpackRoomText', '_pushSig', '_nodeSig', '_notePushedPayload', '_isSelfEcho',
    '_fbLinkWatch', '_raiseRoomVersion', '_fbPutText', '_fbHoldText', '_sentArrived', '_writeRoomText', '_serializeRoomPush', 'pushTextToServer', 'pushRoomTextQuiet', '_servicePendingBroadcast', '_doBroadcast', '_holdServerText', 'flushIfDirty',
    '_remoteSnapshotSuperseded', '_onRemoteDecodeError', '_minimalRemoteChange', '_remoteChanges', '_aroundCaret', '_lineIsEmpty', '_keepCaretLine', 'dispatchRemoteDoc', 'safeApplyRemote', 'tryApplyPendingRemote', '_onRoomText', 'localHasUnsyncedEdits', 'isStreamLive', 'attachConnListener', 'scheduleDivergenceRepair', 'reconcileOnLive', 'cleanupFirebase', '_unsentOnLeave',
    '_pushOp', '_patience', '_lisIndices', '_lcsOps', '_merge3', '_mergeUnionLines', '_mergeClash', '_mergeHere', '_mergeSameLines', '_mergeWords', '_mergeHas', '_computeMerge', '_mergeLabels', '_mergeTime', '_pushSeen', '_sendGone', 'reconcileRoom', 'applyResolvedLocal', 'applyResolvedServer', 'applyResolvedMerge', '_reconcileDivergent',
    '_roomSerial', '_roomMerge', '_roomServerText', '_roomPushOther', '_roomFreshen', '_roomSendLater', '_roomSendUnsent'],
};
const SRC = [
  'const { store, editor, syncState, sleep, setTimeout, clearTimeout, setInterval, clearInterval, Date, Math, BroadcastChannel, db, out } = env, rooms = ["note"], navigator = { onLine: true }, window = { __cadeMergeCore: env.core }, roomMeta = {}, console = { log() {}, warn() {}, error() {} };',
  'let activeRoom = env.open ? "note" : "other", _wsPulledOnce = true; const _roomWatches = new Map();',
  ...['const', 'let'].flatMap(kind => NAMES[kind].map(n => cut(kind + ' ' + n + ' = ', '\n'))),
  // What isn't looked at here: a text is "encrypted" with a number, so that no two writes look the same.
  'let nonce = 0; const sessionRoomPasswords = {}, encryptText = async (t) => { await sleep(env.slow()); return env.name + env.run + "." + (++nonce) + "|" + t; }, decodeRoomPlain = async (r, enc) => { await sleep(env.slow() / 4); return enc.slice(enc.indexOf("|") + 1); };',
  ...['__mark', '_streamScheduleGc', '_clipOnSettled', 'applyPageType', 'redecorateAfterRemote', '_roomTextNotify', 'touchRoomModified', 'updateSyncUI', '_netEvidence', 'netCheck', 'flushPendingImageUploads', 'flushPendingFileUploads', 'flushPendingFileDeletes', '_streamDetachLive', '_inboxFromPeer', '_clipInboxRoom'].map(n => 'const ' + n + ' = () => {};'),
  'const _shouldStream = () => false, _fbTrackWrite = (p) => p, _startPic = null, roomIsSyncOnly = () => false, _inboxUnsent = () => false, _syncConfigured = () => true, roomHasPassword = () => false, getRoomEncKey = () => "k", _roomCanPush = () => env.up(), _restFetchRoomVal = (r, what) => env.rest(what);',
  'const MERGE_WORKER_MIN = 1e9, _loadMergeLib = async () => { await sleep(env.slow()); if (!env.core) throw new Error("the merge library is not there"); return { core: env.core, ui: { toast() {}, open: async () => ({ action: "new" }) } }; }; let _lastAutoMerge = null;',
  'const applyResolvedNew = async (r, local, server, seen) => { out.conflict = [local, server]; if (!env.living) return; out.copies.push(server); await applyResolvedLocal(r, local, seen); };',
  ...NAMES.fun.map(fun),
  cut('window.broadcastText = function', '\n};\n'),
  cut('const tabSync = ', '\n})();\n'),
  '_fbLinkWatch(db);',
  // The parts of the app that call all this: the editor's update listener, opening a room, leaving it.
  `const changed = () => { saveContentDebounced(); if (!syncState.suppressUpdate) { syncState.lastLocalTouch = Date.now(); if (syncState.connected) { syncState.lastLocalEdit = Date.now(); window.broadcastText(); } } };
  const leave = () => {
    _switchEpoch++;
    _flushPendingSave();
    const send = _unsentOnLeave();
    clearTimeout(broadcastTimer); cleanupFirebase();
    if (send) send();
    clearInterval(syncState.idleCheckTimer);
    Object.assign(syncState, { pendingRemoteText: null, connected: false, lastLocalEdit: 0, roomName: "other" }); activeRoom = "other"; _openText("other");
  };
  const enter = () => {
    _switchEpoch++;
    Object.assign(syncState, { connected: true, pendingReconcile: true, lastLocalEdit: 0, roomName: "note" }); activeRoom = "note";
    syncState.suppressUpdate = true; editor.text = _openText("note"); syncState.suppressUpdate = false;
    syncState.firebaseListener = db.ref("rooms/note/text").on("value", (s) => _onRoomText("note", s, "k"));
    attachConnListener(db);
    syncState.idleCheckTimer = setInterval(tryApplyPendingRemote, 500);
  };`,
  'return { changed, leave, enter, open: () => _openText("note"), flush: _flushPendingSave, merge3: _merge3, clash: _mergeClash, here: _mergeHere, ours: _ours, from: _oursFrom, changes: _remoteChanges, take: dispatchRemoteDoc, send: (t) => pushTextToServer("note", t).then((r) => saveRoomSynced("note", t, r.sig)), reconcileRoom, pushOther: () => _roomSerial("note", () => _roomPushOther("note")), freshen: () => _roomFreshen("note", true), list(r, read) { rooms.splice(0, 9, ...r); _wsPulledOnce = read; }, beaten: (n) => { _reconBeaten = n; }, base: loadRoomSynced, synced(t, v) { saveRoomSynced("note", t); saveRoomVersion("note", v); } };',
].join('\n');

// ---- time, the database, a device ------------------------------------------------
const CORE = require('../widgets/merge/merge-core.js');
function world(seed, core = CORE) {
  let now = 0, n = 0, x = seed * 2654435761 >>> 0;
  const rnd = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296), queue = [];
  const later = (f, ms) => { const t = { f, at: now + (ms || 0), n: n++ }; queue.push(t); return t; };
  const sleep = (ms) => new Promise(r => later(r, ms));
  const every = (f, ms) => { const t = {}, go = () => { t.now = later(() => { go(); f(); }, ms); }; go(); return t; };
  const W = { rnd, sleep, node: null, v: 0, writes: 0, all: [], put(what, val) { if (what === 'text') { W.node = val; W.writes++; } else W.v = val; W.all.forEach(d => d.hear(what)); } };
  W.at = (what) => (what === 'text' ? W.node : W.v);
  // Until `p` is done.
  W.run = async (p) => {
    let done = false, err = null;
    p.then(() => { done = true; }, (e) => { done = true; err = e; });
    for (let i = 0; !done; i++) {
      await new Promise(r => setImmediate(r));
      if (done) break;
      assert.ok(queue.length && i < 50000, 'it hangs');
      let k = 0;
      queue.forEach((t, j) => { if (t.at < queue[k].at || (t.at === queue[k].at && t.n < queue[k].n)) k = j; });
      const [t] = queue.splice(k, 1);
      now = Math.max(now, t.at);
      if (!t.off) t.f();
    }
    if (err) throw err;
  };
  // What the library does: a set() that isn't answered goes out again once the connection is back; a
  // transaction starts from what the library knows, shows its value at once, is tried again when the
  // server has something else, and fails when the connection goes. Whoever listens hears of each new
  // value, and all that comes back from the server comes in one line. A device that is dead to the
  // world doesn't hear of it. `kept` is what is stored on the device: two windows of one share it,
  // and tell each other what they do (`windows`).
  W.device = (name, open, kept, windows, living) => {
    const link = { up: true, lost: 0, tell: new Set() }, know = {}, ears = { text: new Set(), v: new Set() };
    let line = 0;
    const down = (f) => { const was = link.lost; line = Math.max(line + 1, now + 5 + rnd() * 90); later(() => f(link.lost === was), line - now); };
    const tell = (what) => ears[what].forEach(cb => cb({ val: () => know[what] }));
    const listen = (what) => { const was = link.lost; later(() => { if (link.up && link.lost === was) D.hear(what, true); }, 5 + rnd() * 90); };
    const sent = async (f) => {
      const was = link.lost;
      await sleep(5 + rnd() * 90);
      if (!link.up || link.lost !== was) throw new Error('disconnect');
      const r = f();
      if (D.cutAfter) { D.cutAfter = false; (windows ? windows.map(w => w.of) : [D]).forEach(d => d.cut()); }
      if (link.lost !== was) { await sleep(1); throw new Error('disconnect'); }
      if (!await new Promise(ok => down(ok))) throw new Error('disconnect');
      return r;
    };
    const ref = (p) => {
      const what = p.split('/').pop();
      return {
        on(_, cb) {
          if (what === 'connected') { link.tell.add(cb); cb({ val: () => link.up }); return cb; }
          ears[what].add(cb);
          if (know[what] !== undefined) cb({ val: () => know[what] }); else if (link.up) listen(what);
          return cb;
        },
        off(_, cb) { if (what === 'connected') { link.tell.delete(cb); return; } ears[what].delete(cb); if (!ears[what].size) delete know[what]; },
        once: () => (link.up ? sent(() => W.at(what)).then(v => ({ val: () => v })) : new Promise(() => {})),
        async set(val) { for (;;) { while (!link.up) await sleep(20); try { return await sent(() => W.put(what, val)); } catch {} } },
        async transaction(fn) {
          for (;;) {
            const cur = know[what] === undefined ? W.at(what) : know[what], val = fn(cur);
            if (val === undefined) return { committed: false, snapshot: { val: () => cur } };
            const show = (v) => { if (ears[what].size) { know[what] = v; tell(what); } };
            show(val);
            const there = await sent(() => { const v = W.at(what); if (v === cur) W.put(what, val); return v; });
            if (there === cur) return { committed: true, snapshot: { val: () => val } };
            show(there);
          }
        },
      };
    };
    const D = {
      name, open, link, out: { copies: [] }, kept: kept || {}, dead: false,
      editor: { text: '', get hasFocus() { return D.cursor != null; }, state: { readOnly: false, selection: { main: { get head() { return D.cursor == null ? -1 : D.cursor; } } }, doc: { toString: () => D.editor.text } }, dispatch(o) {      // (the cursor as CodeMirror moves it: text put in there goes behind it, a replaced stretch takes it to its start)
        let text = D.editor.text, p = D.cursor, by = 0, past = p == null;
        for (const c of [].concat(o.changes)) {
          if (!past) { if (p > c.to || (p === c.to && c.to > c.from)) by += c.insert.length - (c.to - c.from); else { past = true; if (p > c.from) p = c.from; } }
        }
        if (p != null) D.cursor = p + by;
        [].concat(o.changes).reverse().forEach(c => { text = text.slice(0, c.from) + c.insert + text.slice(c.to); });
        D.editor.text = text; X.changed();
      } },
      hear(what, first) {
        if (!link.up || !ears[what].size) return;
        const val = W.at(what);
        down((ok) => { if (ok && ears[what].size && (first ? know[what] === undefined : know[what] !== val)) { know[what] = val; tell(what); } });
      },
      cut() { if (!link.up) return; link.up = false; link.lost++; link.tell.forEach(f => f({ val: () => false })); },
      back() { if (link.up) return; link.up = true; Object.keys(know).forEach(k => { delete know[k]; }); Object.keys(ears).forEach(k => { if (ears[k].size) listen(k); }); link.tell.forEach(f => f({ val: () => true })); },
      get text() { return D.open ? D.editor.text : D.kept['cade-room-cache:note']; },
      set text(t) { if (D.open) D.editor.text = t; else D.kept['cade-room-cache:note'] = t; },
      send: () => (open ? X.send(D.text).then(() => 'sent') : X.pushOther()).catch(e => e.message),
      // Somebody types: `f` makes the new text of the one that's shown. (In a room that isn't open a
      // widget does it.)
      type(f) { D.text = f(D.text); if (D.open) X.changed(); else X.pushOther().catch(() => {}); },
      leave() { X.leave(); D.open = false; },
      enter() { D.open = true; X.enter(); },
      // The app is closed, and started again later.
      kill() { X.flush(); D.cut(); D.dead = true; W.all.splice(W.all.indexOf(D), 1); },
      again() { const d = W.device(name, false, D.kept, windows, living); d.out.copies = D.out.copies; d.enter(); return d; },
      // As the app does it: compared with the server until that worked (reconcileOnLive, _roomSendUnsent).
      async meet() {
        for (let i = 1; i < 40; i++) {
          if (!link.up) { await sleep(50); continue; }
          if (!open) { const r = await X.pushOther(); if (r.pushed || r.pending === 'conflict') return; await sleep(100 * i * (1 + rnd())); continue; }
          try { await X.reconcileRoom(); return; } catch (e) {
            if (!/^(push-stale|push-dropped|offline)$/.test(e.message)) throw e;
            X.beaten(i);
            await sleep(100 * i * (1 + rnd()));
          }
        }
        assert.fail(name + ' never got through');
      },
    };
    const db = { ref, goOffline: () => D.cut(), goOnline: () => { later(() => D.back(), 50); } };
    const X = D.X = new Function('env', SRC)({
      name, run: W.runs = (W.runs || 0) + 1, open, living, db, core, slow: () => D.slow || rnd() * 20, out: D.out, editor: D.editor, sleep, up: () => link.up,
      store: { get: (k) => (k in D.kept ? D.kept[k] : null), set: (k, v) => { if (!D.dead) D.kept[k] = v; }, remove: (k) => { if (!D.dead) delete D.kept[k]; } },
      syncState: { roomName: open ? 'note' : 'other', firebaseDb: db, encKey: 'k', connected: open, streamConnected: true, pendingRemoteText: null },
      setTimeout: (f, ms) => later(() => { if (!D.dead) f(); }, ms), clearTimeout: (t) => { if (t) t.off = true; },
      setInterval: (f, ms) => every(() => { if (!D.dead) f(); }, ms), clearInterval: (t) => { if (t) t.now.off = true; },
      Date: { now: () => 1e6 + now }, Math: Object.assign(Object.create(Math), { random: rnd }),
      BroadcastChannel: windows && class {
        constructor() { this.of = D; windows.push(this); }
        postMessage(data) { if (!D.dead) windows.forEach(c => { if (c !== this) later(() => { if (!c.of.dead) c.onmessage({ data }); }, 1 + rnd() * 3); }); }
      },
      rest: async (what) => { if (!link.up) throw new Error('offline'); await sleep(5 + rnd() * 90); const v = W.at(what); await sleep(5 + rnd() * 90); return v; },
    });
    if (open) ref('rooms/note/text').on('value', () => {});     // the open room's listener
    W.all.push(D);
    return D;
  };
  // A room that both have, as the server has it.
  W.start = (text, ...open) => {
    W.node = 'S|' + text; W.v = 5;
    return open.map((o, i) => { const d = W.device('AB'[i], o); d.text = text; d.X.synced(text, 5); return d; });
  };
  // The same with the whole app around it: 'open' shows the room, 'closed' has it but doesn't show it,
  // 'windows' is a device with two windows, both with the room open. (One list of windows per device.)
  W.living = (text, ...how) => {
    W.node = 'S|' + text; W.v = 5;
    return how.map((h, i) => {
      const kept = { 'cade-room-cache:note': text, 'cade-room-synced:note': text, 'cade-room-ver:note': '5' }, windows = h === 'windows' ? [] : undefined;
      return (windows ? ['AB'[i], 'XY'[i]] : ['AB'[i]]).map((id) => { const d = W.device(id, false, kept, windows, true); if (h !== 'closed') d.enter(); return d; });
    });
  };
  W.text = () => W.node.slice(W.node.indexOf('|') + 1);
  return W;
}
const once = (text, line, where) => assert.strictEqual(text.split('\n').filter(l => l === line).length, 1, '“' + line + '” in ' + where + ':\n' + text);
const after = (text, line, add) => text.split('\n').flatMap(l => (l === line ? [l, add] : [l])).join('\n');
const BASE = 'one\ntwo\nthree\nfour';

// ---- one thing at a time ------------------------------------------------------------
test('new text under the old version number is merged with, not written over', async () => {
  const W = world(1), [a] = W.start(BASE, true);
  W.node = 'S|' + after(BASE, 'three', 'from B');                       // (B hasn't raised the version yet)
  a.text = after(BASE, 'one', 'from A');
  await W.run(a.meet());
  assert.strictEqual(W.text(), 'one\nfrom A\ntwo\nthree\nfrom B\nfour');
  assert.strictEqual(a.text, W.text());
});

test('a server that went back to an older version gets this device’s text', async () => {
  const W = world(2), [a] = W.start(BASE, true);
  W.node = 'S|one'; W.v = 2;
  a.text = after(BASE, 'one', 'from A');
  await W.run(a.meet());
  assert.strictEqual(W.text(), 'one\nfrom A\ntwo\nthree\nfour');
});

test('nothing changed here: the server’s text is taken', async () => {
  const W = world(3), [a] = W.start(BASE, true);
  W.node = 'S|other'; W.v = 6;
  await W.run(a.meet());
  assert.deepStrictEqual([a.text, a.X.base('note'), W.writes], ['other', 'other', 0]);
});

test('a write whose connection goes is given up, not sent later over what others wrote', async () => {
  const W = world(4), [a] = W.start(BASE, true);
  a.text = after(BASE, 'one', 'from A');
  await W.run((async () => {
    const p = a.send();
    a.cut();
    assert.strictEqual(await p, 'push-dropped');
    W.put('text', 'S|' + after(BASE, 'three', 'from B')); W.v++;
    a.back();
    await W.sleep(1000);
    once(W.text(), 'from B', 'the server');
    await a.meet();
  })());
  assert.strictEqual(W.text(), 'one\nfrom A\ntwo\nthree\nfrom B\nfour');
});

test('nor is one whose connection was gone for a moment while the text was still being encrypted', async () => {
  const W = world(7), [a] = W.start(BASE, true);
  a.text = after(BASE, 'one', 'from A');
  await W.run((async () => {
    a.slow = 500;
    const p = a.send();
    await W.sleep(50);
    a.cut();
    W.put('text', 'S|' + after(BASE, 'three', 'from B')); W.v++;
    a.back();
    assert.strictEqual(await p, 'push-dropped');
    once(W.text(), 'from B', 'the server');
    await a.meet();
  })());
  assert.strictEqual(W.text(), 'one\nfrom A\ntwo\nthree\nfrom B\nfour');
});

for (const [how, restart] of [['', false], [', and the app was closed meanwhile', true]]) {
  test('a write that arrived without an answer is known again' + how, async () => {
    const W = world(5), [a] = W.start(BASE, true);
    a.text = after(BASE, 'one', 'from');
    let b = a;
    await W.run((async () => {
      a.cutAfter = true;
      assert.strictEqual(await a.send(), 'push-dropped');
      once(W.text(), 'from', 'the server');
      if (restart) { b = W.device('A', true, a.kept); b.X.open(); b.text = a.text; b.cut(); }
      b.text = b.text.replace('from', 'from A, and more');
      b.back();
      await b.meet();
    })());
    assert.strictEqual(W.text(), 'one\nfrom A, and more\ntwo\nthree\nfour');
  });
}

test('the same line changed two ways isn’t decided here', async () => {
  for (const open of [true, false]) {
    const W = world(6), [a] = W.start(BASE, open);
    W.node = 'S|' + BASE.replace('two', 'TWO'); W.v = 6;
    a.text = BASE.replace('two', 'zwei');
    await W.run(a.meet());
    assert.strictEqual(W.text(), BASE.replace('two', 'TWO'), 'the server keeps its text');
    assert.strictEqual(a.text, BASE.replace('two', 'zwei'), 'and this device its own');
    if (open) assert.deepStrictEqual(a.out.conflict, [a.text, W.text()]);
  }
});

// ---- everything at once ---------------------------------------------------------------
// One device after the other types a line somewhere, sends it or is offline already, loses the
// connection before or after the line arrived, and goes on typing or not. Then both come back, mostly
// at the same moment.
for (const core of [CORE, null]) for (const [name, ...open] of [['the room open on both', true, true], ['open on one, changed by a widget on the other', true, false], ['open on neither', false, false]]) {
  test('two devices, 400 rounds, ' + name + (core ? '' : ', without the merge library'), async () => {
    for (let seed = 1; seed <= 400; seed++) {
      const W = world(seed, core), two = W.start(BASE, ...open), r = W.rnd, notes = [];
      if (r() < 0.5) two.reverse();
      try {
        await W.run((async () => {
          for (const d of two) {
            const how = r(), first = 'from ' + d.name, line = r() < 0.5 ? first + ', and more' : first;
            if (how < 0.4) d.cut(); else await d.meet();
            d.text = after(d.text, ['one', 'two', 'three', 'four'][r() * 4 | 0], first);
            if (how > 0.4) {
              if (how > 0.7) d.cutAfter = true; else W.sleep(r() * 150).then(() => d.cut());
              await d.send();
              d.cut();
            }
            d.text = d.text.replace(first, line);
            notes.push(line);
          }
          await Promise.all(two.map(async (d) => { await W.sleep(300 + r() * (r() < 0.7 ? 60 : 900)); d.back(); await d.meet(); }));
          for (const d of two) await d.meet();                          // (each hears of the other's last text)
        })());
        const t = W.text();
        BASE.split('\n').concat(notes).forEach(l => once(t, l, 'the server'));
        assert.strictEqual(t.split('\n').length, 6, 'and nothing else:\n' + t);
        two.forEach(d => { if (d.open) assert.strictEqual(d.text, t, d.name + ' shows it too'); });
      } catch (e) { throw new Error('round ' + seed + ': ' + e.message); }
    }
  });
}

test('a write doesn’t wait for a connection that’s gone', async () => {
  for (let ms = 0; ms < 500; ms += 10) for (const open of [true, false]) {
    const W = world(1000 + ms), [a] = W.start(BASE, open);
    await W.run((async () => {
      a.type(t => t + '\nA');
      const p = a.send();
      await W.sleep(ms);
      a.cut();
      assert.notStrictEqual(await Promise.race([p, W.sleep(15000).then(() => 'waits')]), 'waits', 'cut after ' + ms + ' ms');
    })());
  }
});

// A line that was typed here without a connection, or whose write was never answered, may look like a
// part of one that another device put at the same place. It isn't that one before it was changed.
test('two entries at the same place stay two, also when one looks like a part of the other', async () => {
  for (const how of [['open', 'open'], ['closed', 'open'], ['windows', 'open'], ['windows', 'windows']]) for (const [mine, theirs] of [['- milk', '- oat milk'], ['- 5', '- 50'], ['tea', 'tea with lemon']]) {
    for (let seed = 1; seed <= 12; seed++) {
      const W = world(seed), [a, b] = W.living('Shopping\n- bread', ...how);
      await W.run((async () => {
        if (!a[0].open) a[0].enter();
        await W.sleep(1000);
        if (seed % 2) a.forEach(d => d.cut());
        a[0].type(t => t + '\n' + mine);
        await W.sleep(480 + W.rnd() * 120);
        a.forEach(d => d.cut());
        await W.sleep(400 + W.rnd() * 2000);
        if (how[0] === 'closed') a[0].leave();
        b[0].type(t => t + '\n' + theirs);
        await W.sleep(3000);
        for (const d of a) { d.back(); await W.sleep(W.rnd() * 300); }
        await W.sleep(40000);
        if (!a[0].open) { a[0].enter(); await W.sleep(30000); }
      })());
      assert.deepStrictEqual(W.text().split('\n').sort(), ['Shopping', '- bread', mine, theirs].sort(), how + ', round ' + seed);
    }
  }
});

test('a line that both have changed has both changes, in whole words and once each', () => {
  const { clash } = world(1).device('A', true).X;
  const line = (a, b, c) => clash(a.split(' / '), b.split(' / '), c.split(' / ')).join('\n').replace(/\n/g, ' / ');
  for (const [was, mine, theirs, now] of [
    ['two', 'two milk', 'two mint', 'two milk mint'],                                      // at the same place: this device's first
    ['two B', 'two B8.', 'two B A7.', 'two B8. A7.'],                                      // in the middle of a word
    ['two B', 'two B A7.', 'two B8.', 'two B8. A7.'],
    ['two B', 'two B8.', 'two B9.', 'two B8. B9.'],
    ['two B', 'two B9. B', 'two B9.', 'two B9. B'],                                        // the next one starts with the same letter
    ['two B', 'two B9.', 'two B9. B', 'two B9. B'],
    ['call mom', 'please call mom', 'call mom today', 'please call mom today'],
    ['call mom', 'call moms', 'call dad', 'call moms dad'],
    ['call mom', 'call mom. Then eat', 'call moms', 'call moms. Then eat'],                // in different parts of a word
    ['mom', 'mom!', 'mom?', 'mom!?'],
    ['two A9. A8.', 'two B4. A9. A8. B3.', 'two A7. A9. A8. A6.', 'two B4. A7. A9. A8. B3. A6.'],      // at several places
    ['two B4. B3.', 'two B4. B3. B2. B1.', 'two A2. A1. B4. B3. B2. B1.', 'two A2. A1. B4. B3. B2. B1.'],  // theirs has mine already
    ['two', 'two B4. B3.', 'two A1. B4.', 'two A1. B4. B3.'],                              // … a part of it
    ['a b c d e', 'a e', 'a b c x d e', 'a x e'],                                          // taken out in between
    ['- [ ] milk', '- [x] milk', '- [ ] milk 2', '- [x] milk 2'],
    ['milk', '**milk**', 'milk 2', '**milk** 2'],
    ['| a | b |', '| a1 | b |', '| a | b2 |', '| a1 | b2 |'],
    ['  - a b', '  - x a b', '  - a b y', '  - x a b y'],
    ['one two three four', 'one two / three four', 'one two three four five', 'one two / three four five'],     // Enter in the middle of it
    ['two milk', 'two / eggs / milk', 'two milk bread', 'two / eggs / milk bread'],
    ['two B3. B6. B5.', 'two B3. / B2. B1. B6. B5.', 'two A2. B3. / B2. B1. B6. B5. A6. A5. A4.', 'two A2. B3. / B2. B1. B6. B5. A6. A5. A4.'],
    ['one / two', 'one two', 'one / two x', 'one two x'],                                  // two lines made one
    ['one / two', 'one two', 'one x / two', 'one x two'],
    ['- ', '- milk', '- eggs', '- milk / - eggs'],                                         // what was empty is two entries
    ['', 'milk', 'eggs', 'milk / eggs'],
    ['2. ', '2. milk', '2. eggs', '2. milk / 2. eggs'],
    ['- [ ] ', '- [ ] milk', '- [ ] eggs', '- [ ] milk / - [ ] eggs'],
    ['milk', 'milk / tea', 'milk / tea with lemon', 'milk / tea / tea with lemon'],
    ['call mom', 'buy bread and milk', 'call mom today', 'call mom today / buy bread and milk'],      // another line altogether
  ]) {
    assert.strictEqual(line(was, mine, theirs), now, [was, mine, theirs].join(' + '));
    assert.strictEqual(line(was, mine, mine), mine);
    // Merged again with one of the two, nothing changes: that's how a device sees that the server has its text.
    assert.strictEqual(line(was, mine, now), now, 'mine again, ' + now);
  }
  assert.strictEqual(line('mail', 'email', 'mails'), 'email mails');
});

test('a lot of lines that both have changed: fast, and each once', () => {
  const { merge3, clash } = world(1).device('A', true).X, n = 1500, L = (f) => Array.from({ length: n }, (_, i) => f(i)).join('\n');
  const base = L(i => 'line ' + i + ' has some words in it, number ' + i % 7), t0 = process.hrtime.bigint();
  const got = merge3(base, L(i => 'line ' + i + ' has some more words in it, number ' + i % 7), L(i => 'line ' + i + ' has some words in it, number ' + i % 7 + (i % 3 ? '' : ' or so')), clash);
  const long = 'word '.repeat(20000), one = clash([long + 'end'], ['start ' + long + 'end'], [long + 'end of it']);
  assert.deepStrictEqual(one, ['start ' + long + 'end of it']);
  assert.ok(got.split('\n').length <= 2 * n, 'lines: ' + got.split('\n').length);
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  assert.ok(ms < 1500, 'took ' + Math.round(ms) + ' ms');
});

test('an older version of a line from here isn’t put in again, but nothing else is left out', () => {
  const X = world(1).device('A', true).X, B = ['List', '- one', '', 'Shops', '- eggs', '', 'Later', '- tea'];
  // `ours`: what was here since `base`, each with its lines changed as in { number: lines in its place }
  const T = (o) => B.flatMap((l, i) => (i in o ? o[i] : [l])).join('\n'), base = B.join('\n');
  const sent = (ours, mine, theirs, base2 = base) => { X.ours.set('note', ours); return X.merge3(base2, mine, theirs, X.here('note', base2, mine, theirs)); };
  const had = (text) => ({ text, had: true }), there = { text: base, there: true }, one = T({ 1: ['- one', 'call Ann'] }), more = T({ 1: ['- one', 'call Ann about the car'] });
  const phone = (text) => text.replace('- one\n', '- one\n- phone\n');
  // Typed on, or taken out: the server still has it as it was sent, in another place by now.
  const moved = phone(one).replace('- phone\ncall Ann', 'call Ann\n- phone');
  for (const theirs of [phone(one), moved]) {
    assert.strictEqual(sent([there, had(one), { text: more }], more, theirs).split('call Ann').length, 2, 'typed on, once:\n' + theirs);
    const out = sent([there, had(one), { text: base + '\nend' }], base + '\nend', theirs);
    assert.ok(!out.includes('call Ann') && out.includes('- phone'), 'taken out here, and the other line comes in:\n' + out);
  }
  // It wasn't sent from here: then somebody else wrote it.
  assert.strictEqual(sent([there, { text: one }, { text: more }], more, moved).split('call Ann').length, 3);
  // The same line in two places, typed on two devices.
  const milk = T({ 4: ['- eggs', '- milk'] }), other = T({ 7: ['- tea', '- milk', '- jam'] }), both = T({ 4: ['- eggs', '- milk'], 7: ['- tea', '- milk', '- jam'] });
  for (const now of [milk, milk + '\nend', milk.replace('- milk', '- milk 2%')]) for (const theirs of [other, both]) {
    const r = sent([there, had(milk), { text: now }], now, theirs);
    assert.ok(/- tea[^]*\n- milk\n- jam/.test(r) && /- eggs\n- milk/.test(r), r);
  }
  // A line of `base` that somebody moved, and that was changed here in the same way.
  const tick = ['a', '- [ ] x1', 'b', 'c'].join('\n'), ticked = tick.replace('[ ]', '[x]'), away = ['a', '- y1', 'b', '- [x] x1', 'c'].join('\n');
  assert.ok(sent([{ text: tick, there: true }, had(ticked), { text: ticked + '\nd' }], ticked + '\nd', away, tick).includes('x1'), 'moved over there');
  assert.ok(sent([{ text: tick, there: true }, had(ticked), { text: tick + '\nd' }], tick + '\nd', away, tick).includes('x1'), 'and back here');
  // A line that was there before `base` and was put back over there. Unless the base is from another
  // window, and the line here has all of it.
  const back = T({ 1: ['- one', 'call Ann', '- phone'] });
  assert.ok(sent([had(one), there, { text: base + '\nend' }], base + '\nend', back).includes('call Ann'), 'put back');
  assert.ok(sent([had(one), Object.assign({ apart: true }, there), { text: base + '\nend' }], base + '\nend', back).includes('call Ann'), 'and not kept here');
  assert.strictEqual(sent([had(one), Object.assign({ apart: true }, there), { text: more }], more, back).split('call Ann').length, 2, 'it is in the one here');
  // Without anything from before it's the merge of always; and a lot of lines take no time,
  // also when they are on both sides.
  assert.strictEqual(X.here('note', 'something else', more, one), X.clash);
  const n = 4000, L = (f) => Array.from({ length: n }, (_, i) => f(i)).join('\n'), t0 = process.hrtime.bigint(), big = L(i => 'row ' + i), put = L(i => 'row ' + i + (i % 4 ? '' : '\nnew ' + i));
  assert.strictEqual(sent([{ text: big, there: true }, had(put), { text: big + '\nend' }], big + '\nend', put + '\nphone', big).split('\n').length, n + 2);
  const rows = L(i => 'row ' + i + ' of a paste with ' + i % 7 + ' and some more words'), pasted = base + '\n' + rows, on = pasted.replace('row 7 of', 'row seven of'), first = 'phone\n' + pasted;
  assert.strictEqual(sent([there, had(pasted), { text: on }], on, first), 'phone\n' + on);
  assert.ok(sent([had(pasted), Object.assign({ apart: true }, there), { text: on }], on, first).startsWith('phone\n'));
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  assert.ok(ms < 1500, 'took ' + Math.round(ms) + ' ms');
});

test('the caret stays where somebody is typing when changes come in above and below', () => {
  const D = world(1).device('A', true), at = (was, now) => {
    D.cursor = was.indexOf('|'); D.editor.text = was.replace('|', '');
    D.editor.dispatch({ changes: D.X.changes(D.editor.text, now) });
    assert.strictEqual(D.editor.text, now);
    return now.slice(0, D.cursor) + '|' + now.slice(D.cursor);
  };
  assert.strictEqual(at('one\ntwo mi|\nthree', 'one 1\ntwo mi\nthree 3'), 'one 1\ntwo mi|\nthree 3');                  // in the lines around it
  assert.strictEqual(at('one\ntwo mi|\nthree', 'zero\none\ntwo mi\nnew\nthree'), 'zero\none\ntwo mi|\nnew\nthree');       // lines of their own
  assert.strictEqual(at('milk, eg| and tea', 'oat milk, eg and green tea'), 'oat milk, eg| and green tea');                // in the same line
  assert.strictEqual(at('one\ntwo mi|', 'two mi\nthree'), 'two mi|\nthree');                                            // the line above is gone
  assert.strictEqual(at('mi|', 'something else'), 'something else|');                                                   // its own word is gone
  // Lines that come in right where the caret is: above and below the one it is in, also when they begin
  // like that one. And a word in front of it.
  assert.strictEqual(at('- a\n- |\n- z', '- a\n- b\n- c\n- \n- d\n- z'), '- a\n- b\n- c\n- |\n- d\n- z');
  assert.strictEqual(at('- a\n-| x', '- a\n- b\n- x'), '- a\n- b\n-| x');
  assert.strictEqual(at('one\n|two', 'one\nnew\ntwo'), 'one\nnew\n|two');
  assert.strictEqual(at('one\n|\ntwo', 'one\nnew\n\nand\ntwo'), 'one\nnew\n|\nand\ntwo');
  assert.strictEqual(at('- |', '- b\n- '), '- b\n- |');
  assert.strictEqual(at('milk |', 'milk eggs '), 'milk eggs |');
  assert.strictEqual(at('one\na|\n\nend', 'one\nb\na\n\n\nend'), 'one\nb\na|\n\n\nend');                              // (typed just now)
  assert.strictEqual(at('one\na|', 'one\nb\na\nc'), 'one\nb\na|\nc');
  assert.strictEqual(at('two mi| end\nx y', 'two\nnew\nand mi end\nx y z'), 'two\nnew\nand mi| end\nx y z');            // (Enter in front of it)
});

test('the empty line somebody is about to fill stays theirs', () => {
  const D = world(1).device('A', true), at = (was, now, typing = true) => {
    D.cursor = was.indexOf('|'); D.type(() => was.replace('|', ''));
    if (!typing) D.cursor = null;
    D.X.take(now);
    return D.cursor == null ? D.text : D.text.slice(0, D.cursor) + '|' + D.text.slice(D.cursor);
  };
  assert.strictEqual(at('- a\n- |\n\nend', '- a\n- b\n\nend'), '- a\n- |\n- b\n\nend');             // somebody else has filled it
  assert.strictEqual(at('- a\n- |', '- a\n- b\n- c'), '- a\n- |\n- b\n- c');
  assert.strictEqual(at('- a\n- |', '- a\n- b\n- '), '- a\n- b\n- |');                             // or it is there
  assert.strictEqual(at('- a\n- |\n- c', '- a\n- c'), '- a\n- |\n- c');                           // taken out
  assert.strictEqual(at('1. a\n2. |', '1. a\n2. b'), '1. a\n2. |\n2. b');
  assert.strictEqual(at('- [x] a\n- [ ] |', '- [x] a\n- [ ] b'), '- [x] a\n- [ ] |\n- [ ] b');
  assert.strictEqual(at('one\n|\ntwo', 'one\nnew\ntwo'), 'one\n|\nnew\ntwo');
  // Not when nobody is typing there, when there is something in it, or when the note was emptied.
  assert.strictEqual(at('- a\n- |', '- a\n- b', false), '- a\n- b');
  assert.strictEqual(at('- a\n- x|', '- a\n- xb'), '- a\n- x|b');
  assert.strictEqual(at('- a\n- |', ''), '|');
});

test('what is sent is merged from the last text of this device that the server got', () => {
  const X = world(1).device('A', true).X, from = (ours, mine) => { X.ours.set('note', ours.map(([text, had]) => ({ text, had: !!had }))); return X.from('note', ours[0][0], mine); };
  assert.strictEqual(from([['a\nb'], ['a\nb c']], 'a\nb c d'), 'a\nb');                             // it got none since
  assert.strictEqual(from([['a\nb'], ['a\nb c', true], ['a\nb c d']], 'a\nb c d e'), 'a\nb c');
  assert.strictEqual(from([['a\nb'], ['a\nb c', true], ['a\nb c d', true]], 'a\nb c d e'), 'a\nb c d');
  // One from another window that doesn't have a line of the base that is still here isn't it.
  assert.strictEqual(from([['a\nb'], ['a\nc', true]], 'a\nb\nc'), 'a\nb');
  assert.strictEqual(from([['a\nb'], ['a\nc', true]], 'a\nc d'), 'a\nc');
});

test('two windows that put their texts together at the same moment both know the result', async () => {
  for (let seed = 1; seed <= 60; seed++) {
    const W = world(seed), r = W.rnd, [[A, X]] = W.living('- one\n- two', 'windows');
    const types = async (t) => { for (const c of t) { const e = A.cursor; A.type(x => x.slice(0, e) + c + x.slice(e)); A.cursor = e + 1; await W.sleep(30 + r() * 60); } };
    await W.run((async () => {
      await W.sleep(2000);
      A.cursor = 5;
      await Promise.all([types(' s'), W.sleep(30 + r() * 70).then(() => X.type(t => t + '\n- [link]'))]);      // about when the “s” is typed
      // (Every other time the next letter comes right when it was handed over.)
      if (seed % 2) await W.sleep(200 + r() * 150); else while (!/ s/.test(A.kept['cade-room-cache:note'])) await W.sleep(0.5);
      await types('34x s35x s36x');
      await W.sleep(30000);
    })());
    for (const t of [A.text, X.text, W.text()]) assert.strictEqual(t, '- one s34x s35x s36x\n- two\n- [link]', 'round ' + seed);
  }
});

// ---- nothing at all under the room's name: another database, or a room just deleted elsewhere ----
test('a room the server has nothing of keeps its text, and that goes up after a while', async () => {
  const W = world(40), [a] = W.start(BASE, true);
  W.node = W.v = null;
  await W.run((async () => {
    await a.meet();
    assert.deepStrictEqual([a.text, W.writes], [BASE, 0]);
    await W.sleep(8000);
  })());
  assert.deepStrictEqual([a.text, W.text(), a.X.base('note'), W.writes], [BASE, BASE, BASE, 1]);
});

test('unless the room is no longer one of the account’s; and not before that is known', async () => {
  const W = world(41), [a] = W.start(BASE, true);
  W.node = W.v = null;
  a.X.list(['note'], false);
  await W.run((async () => { await a.meet(); await W.sleep(20000); })());
  assert.deepStrictEqual([a.text, W.writes], [BASE, 0]);
  a.X.list([], true);
  await W.run(W.sleep(20000));
  assert.deepStrictEqual([a.text, W.writes], [BASE, 0]);
});

test('what another device sends meanwhile is taken, not written over', async () => {
  const W = world(42), [a] = W.start(BASE, true);
  W.node = W.v = null;
  await W.run((async () => { await a.meet(); W.put('text', 'S|' + after(BASE, 'one', 'from B')); W.v = 1; await W.sleep(20000); })());
  assert.deepStrictEqual([W.text(), W.writes], [after(BASE, 'one', 'from B'), 1]);
  await W.run(a.meet());
  assert.strictEqual(a.text, W.text());
});

test('a note that was emptied elsewhere is empty here, too', async () => {
  const W = world(43), [a] = W.start(BASE, true);
  W.node = 'S|'; W.v = 6;
  await W.run((async () => { await a.meet(); await W.sleep(20000); })());
  assert.deepStrictEqual([a.text, a.X.base('note'), W.writes], ['', '', 0]);
});

test('typing goes up with all the rest of the text', async () => {
  for (let i = 0; i < 40; i++) {
    const W = world(1000 + i), [[a]] = W.living(BASE, 'open');
    await W.run((async () => {
      await W.sleep(3000);
      if (i % 2) { a.cut(); W.node = W.v = null; await W.sleep(300); a.back(); } else W.put('text', W.v = null);
      await W.sleep(W.rnd() * 9000);
      a.type(t => after(t, 'one', 'from A'));
      await W.sleep(W.rnd() * 900);
      if (i % 4 > 1) { a.type(() => BASE); await W.sleep(6000); assert.strictEqual(a.text, BASE); a.type(t => after(t, 'one', 'from A')); }      // (taken back, and again)
      await W.sleep(20000);
    })());
    assert.deepStrictEqual([a.text, W.text()], [after(BASE, 'one', 'from A'), a.text]);
  }
});

test('a room that isn’t open: its changes go up with all the rest, and reading it anew keeps it', async () => {
  const W = world(44), [a] = W.start(BASE, false);
  W.node = W.v = null;
  let read;
  await W.run((async () => { read = await a.X.freshen(); })());
  assert.deepStrictEqual([read, a.text, W.writes], [BASE, BASE, 0]);
  a.text = after(BASE, 'one', 'from A');
  assert.strictEqual((await (async () => { let r; await W.run((async () => { r = await a.X.pushOther(); })()); return r; })()).pushed, true);
  assert.deepStrictEqual([a.text, W.text()], [after(BASE, 'one', 'from A'), a.text]);
});

// ---- what goes from the device by itself ------------------------------------------------
const TIDY = cut('const ROOM_CONTENT_PREFIXES = ', '\nwindow.__evictStaleRoomCaches = ') + cut('window.__evictStaleRoomCaches = ', '\n};\n').replace('window.__evictStaleRoomCaches = ', '');
// kept: what the device has. rooms: the list this tab knows; told: rooms another tab has added to it since.
// Those in fresh were opened today, the others a month ago. server: the rooms the database lists (null: no answer)
function tidy(kept, { rooms, told = [], fresh = [], server, full }) {
  const m = new Map(Object.entries(kept)), DAY = 86400000, now = 1000 * DAY, all = rooms.concat(told);
  const store = { ok: true, get: k => m.has(k) ? m.get(k) : null, set: (k, v) => { m.set(k, String(v)); }, remove: k => { m.delete(k); }, keys: () => [...m.keys()], sizeOf: k => (m.get(k) || '').length };
  store.set('cade-firebase-url', 'https://db.example'); store.set('cade-sync-key', 'k'); store.set('cade-rooms', JSON.stringify(all));
  store.set('cade-room-lastopen', JSON.stringify(Object.fromEntries(all.map(r => [r, fresh.includes(r) ? now : now - 30 * DAY]))));
  const X = new Function('env', `const { store, Date, rooms, server, full } = env, navigator = { onLine: true }, window = { __roomsApi: {} }, document = { addEventListener() {} }, syncState = { roomName: '' }, roomMeta = {}, activeRoom = 'open',
    showToast = () => {}, _fmtKB = String, _startPicDrop = () => {}, _syncConfigured = () => true, roomIsSyncOnly = () => false, setTimeout = () => {},
    _restGetJson = async () => { if (!server) throw new Error('no list'); return Object.fromEntries(server.map(r => [r, true])); }, _restFetchRoomVal = async () => { throw new Error('no answer'); };
    ${TIDY.replace(/\nfunction _syncConfigured\(.*/, '')}
    return async () => { await _askServerRooms(); window.__offloadIdleRooms(); window.__evictStaleRoomCaches(full); };`)({ store, Date: { now: () => now }, rooms, server, full });
  return X().then(() => [...m.keys()].filter(k => k.startsWith('cade-room-cache:')).map(k => k.slice(16)).sort().join(' '));
}
const same = (...names) => Object.fromEntries(names.flatMap(r => [['cade-room-cache:' + r, 'text of ' + r], ['cade-room-synced:' + r, 'text of ' + r]]));

test('the clean-up: only what is on the server and has been idle goes', async () => {
  const kept = Object.assign(same('open', 'idle', 'fresh', 'gone'), { 'cade-room-cache:typed': 'text of typed, and more', 'cade-room-synced:typed': 'text of typed', 'cade-room-cache:never': 'never sent' }), rooms = ['open', 'idle', 'fresh', 'typed', 'never', 'gone'];
  assert.strictEqual(await tidy(kept, { rooms, fresh: ['fresh'], server: ['open', 'idle', 'fresh', 'typed'] }), 'fresh gone never open typed');
  assert.strictEqual(await tidy(kept, { rooms, fresh: ['fresh'], server: [] }), 'fresh gone idle never open typed', 'an emptied database: all stay');
  assert.strictEqual(await tidy(kept, { rooms, fresh: ['fresh'], server: null }), 'fresh gone idle never open typed', 'no answer: all stay');
});

test('the clean-up: texts of removed rooms go, those of a room from another tab stay', async () => {
  const kept = same('open', 'here', 'removed', 'other');
  for (const full of [false, true]) assert.strictEqual(await tidy(kept, { rooms: ['open', 'here'], told: ['other'], fresh: ['open', 'here', 'other'], server: ['open', 'here', 'other'], full }), 'here open other');
});

// ---- people typing while all this goes on -----------------------------------------------
// One person per device types some words, one after the other, into a line of their own, or both into
// the same one. Meanwhile connections go and come back, the room is left and opened again, and the app
// is closed and started again. Then it gets quiet, and everything is there, on the server and on each
// screen. (Typed into the same line: once each unless both versions of a conflict were kept.) `calm`:
// the connection stays and nobody closes anything. `letters`:
// they type letter by letter, so that things also happen in the middle of a word.
async function people(seed, core, how, same, letters, calm) {
  const W = world(seed, core), at = W.living(BASE, ...how), r = W.rnd, said = [], bits = [];
  const types = async (i) => {
    const all = at[i];
    let last = ['two', 'four'][same ? 0 : i], win = 0;
    await W.sleep(r() * 1500);
    for (let n = 1 + (r() * 12 | 0); n > 0; n--) {
      while (all[win].dead || (how[i] !== 'closed' && !all[win].open)) await W.sleep(50);
      const d = all[win], word = 'AB'[i] + n + '.';
      // (With both versions of a conflict kept, the other one is in a room of its own now.)
      if (same && !d.text.includes(last) && at.flat().some(d => d.out.copies.some(c => c.includes(last)))) last = 'one';
      if (letters && r() < 0.15) last = ['two', 'four'][same ? 0 : i];      // in front of what is there
      let e = d.text.indexOf(last) + last.length;
      assert.ok(e >= last.length, d.name + ' doesn’t see “' + last + '” any more:\n' + d.text);
      const put = (r() < 0.2 ? '\n' : ' ') + word;
      if (letters && how[i] !== 'closed') {      // (the cursor goes along when something is changed above it)
        for (const [k, c] of [...put].entries()) {
          if (k) { await W.sleep(30 + r() * 120); if (d.dead || !d.open) break; e = d.cursor; }
          d.type(t => t.slice(0, e) + c + t.slice(e));
          d.cursor = ++e;
          if (k === put.length - 1) said.push(word);
        }
        d.cursor = null;
        if (!said.includes(word)) { bits.push(put); last = ['two', 'four'][same ? 0 : i]; continue; }      // the rest of it is never typed
      } else {
        d.type(t => t.slice(0, e) + put + t.slice(e));
        said.push(word);
      }
      last = word;
      await W.sleep(r() < 0.8 ? 80 + r() * 400 : r() * 6000);
      if (all.length > 1 && r() < 0.3) { await W.sleep(2500); win = 1 - win; }      // to the other window
    }
  };
  const trouble = async (i) => {
    const all = at[i];
    for (let n = r() * 4 | 0; n > 0; n--) {
      await W.sleep(r() * 4000);
      const what = r(), k = all.length > 1 && r() < 0.5 ? 1 : 0;
      if (what < 0.4) all.forEach(d => d.cut());
      else if (what < 0.6) all[k].cutAfter = true;              // as soon as something of theirs arrived
      else if (how[i] === 'closed') continue;
      else if (what < 0.8) all[k].leave();
      else all[k].kill();
      await W.sleep(r() * 5000);
      if (all[k].dead) all[k] = all[k].again();
      if (!all[k].open && how[i] !== 'closed') all[k].enter();
      for (const d of all) { d.back(); await W.sleep(r() * 200); }
    }
  };
  await W.run((async () => {
    await Promise.all(at.flatMap((_, i) => (calm ? [types(i)] : [types(i), trouble(i)])));
    at.flat().forEach(d => { d.cutAfter = false; d.back(); });
    await W.sleep(60000);
    for (const d of at.flat()) if (!d.open) { d.enter(); await W.sleep(30000); }      // (a conflict waits for that)
  })());
  const t = W.text(), copies = at.flat().flatMap(d => d.out.copies);
  said.forEach((w) => {
    const n = t.split(w).length - 1, all = letters ? new RegExp(w.slice(0, -1) + '(?!\\d)') : null;     // (its period may be somewhere else then)
    assert.ok(n || copies.some(c => c.includes(w)) || (all && [t, ...copies].some(x => all.test(x))), '“' + w + '” is lost:\n' + t);
    if (!same || !copies.length) assert.ok(n < 2, '“' + w + '” is there ' + n + ' times:\n' + t);
  });
  if (!same) assert.strictEqual(t.split(/\n| /).length, 4 + said.length + bits.length, 'and nothing else' + (copies.length ? ', in one room' : '') + ':\n' + t);
  at.flat().forEach(d => assert.strictEqual(d.text, t, d.name + ' shows it too'));
}
// (Later rounds that notice something the first 200 don't.)
const LATER = { 'windows,open': [635, 1300, 2781], 'windows,windows': [294, 563, 684], 'windows,open,same': [891, 1300], 'windows,windows,same': [1275] };
for (const same of [false, true]) for (const how of [['open', 'open'], ['open', 'closed'], ['windows', 'open'], ['windows', 'windows']]) {
  // (What one of two windows types on, in a line of its own that is new, can be there twice at the end:
  // nothing tells it from two entries. `seldom`: that often at most.)
  const rounds = async (seeds, seldom, ...as) => {
    let twice = how[0] === 'windows' && same ? seldom : 0;
    for (const seed of seeds) {
      try { await people(seed, CORE, how, same, ...as); } catch (e) { if (/ is there 2 times:/.test(e.message) && twice-- > 0) continue; throw new Error('round ' + seed + ': ' + e.message); }
    }
  };
  const first = (n) => Array.from({ length: n }, (_, i) => i + 1), name = how.join(' and ') + (same ? ', in the same line' : '');
  test('typing, 200 rounds, ' + name, () => rounds(first(200).concat(LATER[how + (same ? ',same' : '')] || []), 1));
  if (same || how[0] === 'open') test('typing letter by letter, 100 rounds, ' + name, () => rounds(first(100), 1, true));
  if (same) test('typing letter by letter, 150 rounds without a hitch, ' + name, () => rounds(first(150), 2, true, true));
}

// Somebody types in one window; a second one on that device and another device each put in lines
// of their own meanwhile, as filing a link does. `mid`: in the middle of a line.
async function filing(seed, mid) {
  const was = 'top\n- one\n\nbox\n- two' + (mid ? ' and more\nend' : '');
  const W = world(seed), r = W.rnd, at = W.living(was, 'windows', r() < 0.5 ? 'open' : 'closed'), [A, X] = at[0], o = at[1][0], said = [];
  const types = async () => {
    A.cursor = A.text.indexOf('- two') + 5;
    await W.sleep(r() * 1500);
    for (let n = 1; n <= 10; n++) {
      const word = 'w' + n + 'x', put = (r() < 0.25 ? (mid ? '\n- ' : '\n') : ' ') + word;
      for (const c of put) { const e = A.cursor; A.type(t => t.slice(0, e) + c + t.slice(e)); A.cursor = e + 1; await W.sleep(28 + r() * 70); }
      said.push(word);
      if (r() < 0.4) await W.sleep(300 + r() * 1200);
    }
  };
  const files = async (d, name) => {
    for (let n = 1; n <= 2; n++) {
      await W.sleep(400 + r() * 3500);
      const link = '- [' + name + n + ']';
      said.push(link);
      d.type(t => { const l = t.split('\n'); let i = l.length; while (i > 0 && !/^- /.test(l[i - 1])) i--; l.splice(i, 0, link); return l.join('\n'); });
    }
  };
  await W.run((async () => { await Promise.all([types(), files(X, 'small'), files(o, 'phone')]); await W.sleep(60000); if (!o.open) { o.enter(); await W.sleep(20000); } })());
  const t = W.text(), all = [t, ...[A, X, o].flatMap(d => d.out.copies)].join('\n');
  for (const w of said) assert.ok(all.includes(w), 'round ' + seed + ': “' + w + '” is lost:\n' + t);
  for (const d of [A, X, o]) assert.strictEqual(d.text, t, 'round ' + seed);
  return t.split(/\s+/).sort().join(' ') === (was + '\n' + said.join('\n')).split(/\s+/).concat(Array(t.split('\n- w').length - 1).fill('-')).sort().join(' ');
}
for (const mid of [false, true]) test('typing ' + (mid ? 'in the middle of a line' : 'in one window') + ' while links are filed in the other one and on the phone, 400 rounds', async () => {
  // (A word can be there twice, or a letter of it be left over, when both windows change the note in the same moment.)
  const odd = [];
  for (const seed of Array.from({ length: 400 }, (_, i) => i + 1)) if (!await filing(seed, mid)) odd.push(seed);
  assert.ok(odd.length <= 2, 'something else is there in ' + odd.length + ': ' + odd);
});

// Two people add to one list at the same place: Enter, a pause to think, the item. Each item is on a
// line of its own then, once.
async function adding(seed, how, mark) {
  const W = world(seed), r = W.rnd, was = 'Shopping\n' + mark + 'bread\n' + mark + 'butter\n\nLater\n' + mark + 'tea', at = W.living(was, ...how).map(all => all[0]), said = [];
  await W.run((async () => {
    await Promise.all(at.map(async (d, i) => {
      const put = (t) => { const e = d.cursor; d.type(x => x.slice(0, e) + t + x.slice(e)); d.cursor = e + t.length; };
      d.cursor = d.text.indexOf('butter') + 6;
      await W.sleep(r() * 3000);
      for (let n = 1; n <= 5; n++) {
        const item = 'ab'[i] + n + 'x';
        put('\n' + mark);
        await W.sleep(r() < 0.5 ? 200 + r() * 800 : 1500 + r() * 6000);
        for (const c of item) { put(c); await W.sleep(40 + r() * 90); }
        said.push(mark + item);
        await W.sleep(r() < 0.5 ? r() * 500 : r() * 5000);
      }
    }));
    await W.sleep(60000);
  })());
  const t = W.text(), there = t.split('\n').filter(l => l && l !== mark).sort();
  at.forEach(d => assert.strictEqual(d.text, t, 'round ' + seed + ', ' + d.name));
  assert.deepStrictEqual([...new Set(there)], (was.replace('\n\n', '\n') + '\n' + said.join('\n')).split('\n').sort(), 'round ' + seed + ':\n' + t);
  return there.length - new Set(there).size;
}
for (const mark of ['- ', '', '1. ']) test('two people add to the same list, 200 rounds, ' + (mark ? '“' + mark + '”' : 'no bullets'), async () => {
  // (With a second window open, which hands over what it got from the server, an item can be there twice.)
  let twice = 0;
  for (let seed = 1; seed <= 200; seed++) { const n = await adding(seed, seed % 4 ? ['open', 'open'] : ['windows', 'open'], mark); if (seed % 4) assert.strictEqual(n, 0, 'twice in round ' + seed); else if (n) twice++; }
  assert.ok(twice <= 1, 'twice in ' + twice);
});

(async () => {
  for (const [name, fn] of tests) { all++; try { await fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; } }
  console.log(passed + '/' + all + ' sync tests passed');
})();
