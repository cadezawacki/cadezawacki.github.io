/* Checks for how a room's text gets to the server and is compared with it: _fbPutText, _sentArrived,
 * reconcileRoom, _roomPushOther and what they use, lifted out of txt.html. Two devices share one
 * stand-in for the database, the connection goes at bad moments, and every delay is random (the same
 * ones at each run). Nothing anybody typed may be lost, and nothing may be there twice.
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
const SRC = [
  'const { store, editor, syncState, sleep, setTimeout, clearTimeout, db, out } = env, rooms = ["note"], navigator = { onLine: true }, window = { __cadeMergeCore: env.core }, roomMeta = {}, console = { log() {}, warn() {}, error() {} };',
  'let activeRoom = env.open ? "note" : "other";',
  ...['FB_CHUNK_SIZE', 'SPLIT_LCS_MAX', '_streamServer', '_lastPushAt', 'WRITE_STALL_MS', '_RECENT_PUSH_MAX', '_recentPushSigs', 'ROOM_LOCK_SENTINEL', '_fbLink', '_verOwed', '_sentBlind', '_roomPushQ'].map(n => cut('const ' + n + ' = ', '\n')),
  'let _reconBeaten = 0;',
  // What isn't looked at here: a text is "encrypted" with a number, so that no two writes look the same.
  'let nonce = 0; const sessionRoomPasswords = {}, encryptText = async (t) => { await sleep(env.slow()); return env.name + (++nonce) + "|" + t; }, decodeRoomPlain = async (r, enc) => enc.slice(enc.indexOf("|") + 1);',
  'const __mark = () => {}, _shouldStream = () => false, _streamScheduleGc = () => {}, _servicePendingBroadcast = () => {}, _fbTrackWrite = (p) => p, _clipOnSettled = () => {}, tabSync = { postDoc() {} }, applyPageType = () => {}, persistContent = () => {}, redecorateAfterRemote = () => {}, _roomTextNotify = () => {}, _minimalRemoteChange = (a, b) => b;',
  'const MERGE_WORKER_MIN = 1e9, _loadMergeLib = async () => { if (!env.core) throw new Error("the merge library is not there"); return { core: env.core, ui: { toast() {}, open: async () => ({ action: "new" }) } }; }; let _lastAutoMerge = null;',
  'const dispatchRemoteDoc = (t) => { editor.text = t; }, _restFetchRoomVal = (r, what) => env.rest(what), _syncConfigured = () => true, roomHasPassword = () => false, getRoomEncKey = () => "k", _roomCanPush = () => env.up(), _roomSendLater = () => { out.later = true; }, _roomSendUnsent = () => { out.later = true; };',
  'const applyResolvedNew = async (r, local, server) => { out.conflict = [local, server]; };',
  ...['loadRoomSynced', 'saveRoomSynced', 'loadRoomVersion', 'saveRoomVersion', 'saveRoomSent', 'loadRoomSent', 'packRoomText', 'unpackRoomText', '_pushSig', '_notePushedPayload', '_fbLinkWatch', '_raiseRoomVersion', '_fbPutText', '_sentArrived', '_writeRoomText', '_serializeRoomPush',
    'pushTextToServer', 'pushRoomTextQuiet', 'localHasUnsyncedEdits', '_pushOp', '_patience', '_lisIndices', '_lcsOps', '_merge3', '_mergeUnionLines', '_mergeHas', '_computeMerge', '_mergeLabels', '_mergeTime', '_pushSeen', 'reconcileRoom', 'applyResolvedLocal', 'applyResolvedServer', 'applyResolvedMerge', '_reconcileDivergent', '_roomMerge', '_roomServerText', '_roomPushOther'].map(fun),
  '_fbLinkWatch(db);',
  'return { send: (t) => pushTextToServer("note", t).then(() => saveRoomSynced("note", t)), reconcileRoom, pushOther: () => _roomPushOther("note"), dirty: () => localHasUnsyncedEdits("note"), beaten: (n) => { _reconBeaten = n; }, base: loadRoomSynced, synced(t, v) { saveRoomSynced("note", t); saveRoomVersion("note", v); } };',
].join('\n');

// ---- time, the database, a device ------------------------------------------------
const CORE = require('../widgets/merge/merge-core.js');
function world(seed, core = CORE) {
  let now = 0, n = 0, x = seed * 2654435761 >>> 0;
  const rnd = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296), queue = [];
  const later = (f, ms) => { const t = { f, at: now + ms, n: n++ }; queue.push(t); return t; };
  const sleep = (ms) => new Promise(r => later(r, ms));
  const lag = () => sleep(5 + rnd() * 90);
  const W = { rnd, sleep, node: null, v: 0, writes: 0, hears: new Set(), put(what, val) { if (what === 'text') { W.node = val; W.writes++; } else W.v = val; } };
  W.at = (what) => (what === 'text' ? W.node : W.v);
  // Until nothing is left to happen; `limit`: or so long.
  W.run = async (p) => {
    let done = false, err = null;
    p.then(() => { done = true; }, (e) => { done = true; err = e; });
    for (let i = 0; !done; i++) {
      await new Promise(r => setImmediate(r));
      if (done) break;
      assert.ok(queue.length && i < 5000, 'it hangs');
      queue.sort((a, b) => a.at - b.at || a.n - b.n);
      const t = queue.shift();
      now = t.at;
      if (!t.off) t.f();
    }
    if (err) throw err;
  };
  // What the library does: a set() that isn't answered goes out again once the connection is back; a
  // transaction starts from what the library knows, is tried again when the server has something else,
  // and fails when the connection goes. A device that is dead to the world doesn't hear of it.
  W.device = (name, open, kept) => {
    const link = { up: true, lost: 0, tell: [] }, know = {};
    const sent = async (f) => { const was = link.lost; await lag(); if (!link.up || link.lost !== was) throw new Error('disconnect'); const r = f(); if (D.cutAfter) { D.cutAfter = false; D.cut(); } await lag(); if (link.lost !== was) throw new Error('disconnect'); return r; };
    const ref = (p) => {
      const what = p.split('/').pop();
      return {
        on(_, cb) { if (what === 'connected') { link.tell.push(cb); cb({ val: () => link.up }); } else lag().then(() => { know[what] = W.at(what); cb({ val: () => know[what] }); }); return cb; },
        off() {},
        async set(val) { for (;;) { while (!link.up) await sleep(20); try { return await sent(() => W.put(what, val)); } catch {} } },
        async transaction(fn) {
          for (;;) {
            const cur = know[what] === undefined ? W.at(what) : know[what], val = fn(cur);
            if (val === undefined) return { committed: false, snapshot: { val: () => cur } };
            const ok = await sent(() => { const same = W.at(what) === cur; if (same) W.put(what, val); return same; });
            know[what] = ok ? val : W.at(what);
            if (ok) return { committed: true, snapshot: { val: () => val } };
          }
        },
      };
    };
    const D = {
      name, open, link, out: {}, kept: kept || {}, editor: { text: '', state: { readOnly: false, doc: { toString: () => D.editor.text } }, dispatch(o) { D.editor.text = o.changes; } },
      cut() { if (!link.up) return; link.up = false; link.lost++; link.tell.forEach(f => f({ val: () => false })); },
      back() { link.up = true; Object.keys(know).forEach(k => { delete know[k]; }); link.tell.forEach(f => f({ val: () => true })); },
      get text() { return open ? D.editor.text : D.kept['cade-room-cache:note']; },
      set text(t) { if (open) D.editor.text = t; else D.kept['cade-room-cache:note'] = t; },
      send: () => (open ? X.send(D.text).then(() => 'sent') : X.pushOther()).catch(e => e.message),
      // As the app does it: compared with the server until that worked (reconcileOnLive, _roomSendUnsent).
      async meet() {
        for (let i = 1; i < 40; i++) {
          if (!link.up) { await sleep(50); continue; }
          if (!open) { D.out.later = false; const r = await X.pushOther(); if (r.pushed || r.pending === 'conflict') return; await sleep(100 * i * (1 + rnd())); continue; }
          try { await X.reconcileRoom(); return; } catch (e) {
            if (!/^(push-stale|push-dropped|offline)$/.test(e.message)) throw e;
            X.beaten(i);
            await sleep(100 * i * (1 + rnd()));
          }
        }
        assert.fail(name + ' never got through');
      },
    };
    const db = { ref, goOffline() {}, goOnline() {} };
    const X = D.X = new Function('env', SRC)({
      name, open, db, core, slow: () => D.slow || rnd() * 20, out: D.out, editor: D.editor, sleep, up: () => link.up,
      store: { get: (k) => (k in D.kept ? D.kept[k] : null), set: (k, v) => { D.kept[k] = v; } },
      syncState: { roomName: open ? 'note' : 'other', firebaseDb: db, encKey: 'k', connected: true, streamConnected: true },
      setTimeout: later, clearTimeout: (t) => { if (t) t.off = true; },
      rest: async (what) => { if (!link.up) throw new Error('offline'); await lag(); const v = W.at(what); await lag(); return v; },
    });
    return D;
  };
  // A room that both have, as the server has it.
  W.start = (text, ...open) => {
    W.node = 'S|' + text; W.v = 5;
    return open.map((o, i) => { const d = W.device('AB'[i], o); d.text = text; d.X.synced(text, 5); return d; });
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
      if (restart) { b = W.device('A', true, a.kept); b.text = a.text; b.cut(); }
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
// at the same moment. (Two that type at the same moment while both are connected are another matter:
// there the later one wins, see safeApplyRemote.)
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

(async () => {
  for (const [name, fn] of tests) { all++; try { await fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; } }
  console.log(passed + '/' + all + ' sync tests passed');
})();
