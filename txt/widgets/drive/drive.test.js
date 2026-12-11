/* Checks for the Drive widget: it registers as the manifest says, loads Beam's
 * parts from ../beam/, and — run against a stand-in page and a stand-in drive
 * (no browser) — lists a folder, filters (by kind, by how recently it
 * changed — the past hour unless chosen otherwise, kept —, and "on this
 * device", which splits the list in two), sorts, searches (with date
 * conditions), shows Get / Download · Copy · × / Insert by what's on this
 * device, ticks rows (shift ranges, folders, everything shown — following the
 * filters), acts on what's ticked (get, zip, insert, remove, hide in this
 * browser), shows one progress bar for fetching — with what came, to copy —
 * and one for uploading, and asks before an upload overwrites: Replace ·
 * Keep both · Skip · Cancel. Not loaded by the app.
 * Run: node txt/widgets/drive/drive.test.js */
'use strict';
var assert = require('assert');
var fs = require('fs'), path = require('path');
var K = require('../beam/beam-core.js');
var D = require('../beam/beam-drop-core.js');
var SRC = fs.readFileSync(path.join(__dirname, 'drive.js'), 'utf8');
var passed = 0, queue = [];
function test(name, fn) { queue.push({ name: name, fn: fn }); }
function tick() { return new Promise(function (r) { setTimeout(r, 0); }); }

// ---- a stand-in page: elements that keep what's set on them --------------------------------------------
function El(sel) {
  var on = {};
  var e = {
    sel: sel, innerHTML: '', hidden: false, value: '', checked: false, open: false, disabled: false, title: '', files: [],
    classList: { toggle: function () {}, add: function () {}, remove: function () {}, contains: function () { return false; } },
    addEventListener: function (t, fn) { (on[t] = on[t] || []).push(fn); },
    fire: function (t, ev) { (on[t] || []).forEach(function (fn) { fn(ev || { target: e }); }); },
    setAttribute: function () {}, getAttribute: function () { return null; }, hasAttribute: function () { return false; },
    querySelector: function () { return null; }, querySelectorAll: function () { return []; },
    focus: function () {}, scrollIntoView: function () {}, contains: function () { return false; }, click: function () { e.clicked = (e.clicked || 0) + 1; },
    closest: function () { return null; }, remove: function () {}
  };
  return e;
}
function page() {
  var els = {}, P = El('#drive-panel');
  P.isConnected = true;
  P.querySelector = function (s) { return els[s] || (els[s] = El(s)); };
  P.contains = function (x) { return !!(x && x.inPanel); };
  return { P: P, el: function (s) { return P.querySelector(s); } };
}
// A clicked thing inside the panel: attrs as on the element; parent for closest().
function Hit(attrs, parent) {
  var h = {
    inPanel: true, checked: !!attrs.checked, parent: parent || null,
    getAttribute: function (n) { return Object.prototype.hasOwnProperty.call(attrs, n) ? attrs[n] : null; },
    hasAttribute: function (n) { return Object.prototype.hasOwnProperty.call(attrs, n); },
    closest: function (sel) {
      var me = sel.split(',').some(function (x) { var m = /^\[([\w-]+)\]$/.exec(x.trim()); return m && Object.prototype.hasOwnProperty.call(attrs, m[1]); });
      return me ? h : h.parent ? h.parent.closest(sel) : null;
    }
  };
  return h;
}
function click(t, target, extra) { t.pg.el('.dv').fire('click', Object.assign({ target: target }, extra || {})); }
// a row's tick (its index on screen), as the browser would leave it after the click
function tickRow(t, i, on, shift) { click(t, Hit({ 'data-act': 'sel', checked: on }, Hit({ 'data-i': String(i) })), { shiftKey: !!shift }); }
function act(t, a, row) { click(t, Hit({ 'data-act': a }, row || null)); }
// A stand-in drive (what beam-drive.js offers the widget).
function Drive() {
  var V = {
    calls: [], watchFn: null, subFn: null, pulls: {},
    watch: function (fn) { V.watchFn = fn; return function () { V.watchFn = null; }; },
    subscribe: function (fn) { V.subFn = fn; return function () {}; },
    load: function () { return Promise.resolve({ supported: true, configured: false, sync: true, state: 'setup', jobs: [], log: [] }); },
    start: function (o) { V.calls.push(['start', o]); }, stop: function (o) { V.calls.push(['stop', o]); },
    pullOf: function (k) { return V.pulls[k] || null; }, forget: function () {},
    get: function (did, key) { V.calls.push(['get', did, key]); return ''; },
    put: function (did, dir, files, choices) { V.calls.push(['put', did, dir, files.map(function (f) { return f.name; }), choices]); return ''; },
    heldBlob: function (id) { return Promise.resolve(new Blob(['bytes of ' + id], { type: 'text/plain' })); },
    localFile: function (key) { return Promise.resolve(new Blob(['local ' + key])); },
    unhold: function (id) { V.calls.push(['unhold', id]); return Promise.resolve(); },
    getMany: function (did, keys) { V.calls.push(['getMany', did, keys.slice()]); return ''; },
    cancelFetch: function () { V.calls.push(['cancelFetch']); }, clearFetch: function () { V.calls.push(['clearFetch']); },
    editIgnore: function () { V.calls.push(['editIgnore']); return Promise.resolve(); },
    addLink: function (did, dir, url, o) { V.calls.push(['addLink', did, dir, url, o]); return Promise.resolve('lnk000000001'); },
    dropLink: function (did, id) { V.calls.push(['dropLink', did, id]); return Promise.resolve(); },
    proxyT: '', proxy: function () { return V.proxyT; }, setProxy: function (t) { V.calls.push(['setProxy', t]); V.proxyT = t; },
    mkdir: function () { return Promise.resolve('x'); }, cancelUpload: function (id) { V.calls.push(['cancelUpload', id]); }, clearUploads: function () {}, clearHeld: function () {}
  };
  return V;
}
function load(store) {
  var pg = page(), reg = null, toasts = [], V = Drive(), out = { saved: [], copied: [], imported: [] };
  // JSZip as the app loads it: file(name, blob, opts), generateAsync(opts, onUpdate) → Blob
  function FakeZip() { this.files = {}; FakeZip.last = this; }
  FakeZip.prototype.file = function (n, b, o) { this.files[n] = { b: b, o: o }; };
  FakeZip.prototype.generateAsync = function (o, cb) {
    var me = this; if (cb) cb({ percent: 50 });
    return Promise.all(Object.keys(me.files).sort().map(function (n) { return me.files[n].b.text().then(function (x) { return n + '=' + x; }); }))
      .then(function (parts) { return new Blob([parts.join('|')], { type: o.mimeType }); });
  };
  var win = {
    Cade: {
      loadCSS: function () {}, baseURL: function () { return './txt/widgets/drive/'; }, registerWidget: function (o) { reg = o; },
      escapeHtml: function (s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); },
      store: { get: function (k) { return store[k] == null ? null : store[k]; }, set: function (k, v) { store[k] = v; } },
      mkPanel: function (id, title, body) { pg.body = body; return pg.P; }, closeAllMenus: function () {}, showToast: function (m) { toasts.push(m); },
      files: { save: function (b, n) { out.saved.push([b, n]); }, copyAsText: function (b, n, m) { out.copied.push([b, n, m]); } },
      importText: function (files) { out.imported.push(files); return Promise.resolve(); }
    },
    JSZip: FakeZip,
    __cadeBeamDrive: V, __cadeBeamCore: K, __cadeBeamDropCore: D
  };
  new Function('window', 'document', SRC)(win, {});
  return { reg: reg, pg: pg, V: V, toasts: toasts, out: out, Zip: FakeZip, store: store };
}
var E = function (key, p, s, m, mime) { return { key: key, path: p, name: p.split('/').pop(), size: s, mtime: m, mime: mime || '', fp: 'f' + key }; };
function driveView(held) {
  var entries = [E('k00000001', 'top.txt', 30, Date.now() - 3600e3, 'text/plain'), E('k00000002', 'photo.jpg', 5000, Date.now() - 40 * 864e5, 'image/jpeg'),
    E('k00000003', 'docs/readme.md', 120, Date.now() - 864e5, 'text/markdown'), { key: 'k00000004', path: 'empty', name: 'empty', dir: true, size: 0, mtime: 0 },
    { key: 'k00000005', path: 'docs', name: 'docs', dir: true, size: 0, mtime: 0 }];
  return {
    drives: [{ did: 'pc', folder: 'Projects', host: 'Desktop PC', kind: 'desktop', online: true, ready: true, needsOk: false, entries: entries, count: 3, bytes: 5150 }],
    uploads: [], held: held || [], saving: {}, fstate: {}, fetch: null, sync: true
  };
}
function rowsHtml(t) { return t.pg.el('.dv-rows').innerHTML; }
// prefs as saved: all time (the default is the past hour), plus whatever else
function ALL(p) { return { 'cade-drive-prefs': JSON.stringify(Object.assign({ age: 'any' }, p || {})) }; }
function place(t, v) { click(t, Hit({ 'data-place': v })); }
function setTick(t, sel, on) { var x = t.pg.el(sel); x.checked = on; x.fire('change'); }
function names(t) { return (rowsHtml(t).match(/<b title="[^"]*">[^<]*<\/b>|<b>[^<]*<\/b>/g) || []).map(function (b) { return b.replace(/<[^>]+>/g, ''); }); }

test('registers as the manifest says, and loads Beam’s parts from ../beam/', function () {
  var w = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'manifest.json'), 'utf8')).modules.filter(function (x) { return x.id === 'drive'; })[0];
  var t = load(ALL());
  ['name', 'description', 'icon', 'tags'].forEach(function (k) { assert.strictEqual(t.reg[k], w[k], k); });
  assert.strictEqual(w.entry, 'widgets/drive/drive.js'); assert.strictEqual(w.css, 'widgets/drive/drive.css');
  w.precache.forEach(function (f) { assert.ok(SRC.indexOf("'" + f.split('/').pop() + "'") >= 0, 'drive.js loads ' + f); assert.ok(fs.existsSync(path.join(__dirname, '..', '..', f))); });
});
test('a folder: folders first, Get for files not here, Download · Copy · × for files that are', async function () {
  var t = load(ALL());
  t.reg.open();
  await tick();
  assert.deepStrictEqual(t.V.calls[0], ['start', 'widget']);
  t.V.watchFn(driveView([{ id: 'pc:k00000001', did: 'pc', key: 'k00000001', path: 'top.txt', name: 'top.txt', size: 30, mime: 'text/plain', fp: 'fk00000001', at: Date.now(), host: 'Desktop PC', folder: 'Projects' }]));
  assert.deepStrictEqual(names(t), ['docs', 'empty', 'photo.jpg'], 'folders first, then by name — and not what’s on this device already');
  var html = rowsHtml(t), photo = html.slice(html.indexOf('data-key="k00000002"'));
  assert.ok(/data-act="get"/.test(photo) && !/data-act="save"/.test(photo), 'not here: Get');
  assert.ok(/empty<\/small>/.test(html), 'an empty folder says so');
  assert.ok(/2 folders · 1 file .*\(of 2\)/.test(t.pg.el('.dv-sum').innerHTML), t.pg.el('.dv-sum').innerHTML);
  // “On this device” On: only what's here — Download · Copy · ×
  place(t, 'here');
  assert.deepStrictEqual(names(t), ['top.txt']);
  var top = rowsHtml(t);
  assert.ok(/data-act="save"/.test(top) && /data-act="copy"/.test(top) && /data-act="unhold"/.test(top) && !/data-act="get"/.test(top), 'on this device: Download · Copy · ×');
  assert.ok(/title="Copy its text"/.test(top), 'a text file copies as text');
  // All: both, each with its own actions
  place(t, 'all');
  assert.deepStrictEqual(names(t), ['docs', 'empty', 'photo.jpg', 'top.txt'], 'All: here or not');
  var both = rowsHtml(t);
  assert.ok(/data-key="k00000001"[\s\S]*data-act="unhold"/.test(both) && /data-key="k00000002"[\s\S]*?data-act="get"/.test(both));
  assert.strictEqual(JSON.parse(t.store['cade-drive-prefs']).place, 'all', 'kept');
  place(t, 'away');
  // a newer version on the drive than the copy here: listed, to update
  var v = driveView([{ id: 'pc:k00000001', did: 'pc', key: 'k00000001', path: 'top.txt', name: 'top.txt', size: 30, mime: 'text/plain', fp: 'OLD', at: Date.now(), host: 'Desktop PC', folder: 'Projects' }]);
  t.V.watchFn(v);
  assert.ok(/An older copy is on this device/.test(rowsHtml(t)) && /↻/.test(rowsHtml(t)));
  // fetching: one bar for all of it; rows only say where they are
  v.fstate = { k00000002: { state: 'coming' }, k00000003: { state: 'queued' } };
  v.fetch = { active: true, files: 3, bytes: 5150, done: 1, failed: 0, got: 2163, pct: 42, state: 'coming', prep: 0, host: 'Desktop PC', errors: [] };
  t.V.watchFn(v);
  var fb = t.pg.el('.dv-fetch-bar').innerHTML;
  assert.ok(!t.pg.el('.dv-fetch').hidden && /Getting 1 of 3 files<\/b> · 42%/.test(fb), fb);
  assert.strictEqual((fb.match(/class="dv-meter"/g) || []).length, 1, 'one progress bar, not one per file');
  assert.ok(/>Coming</.test(rowsHtml(t)) && !/42%/.test(rowsHtml(t)), 'rows: no bars of their own');
  v.fetch = { active: false, files: 3, bytes: 5150, done: 2, failed: 1, got: 5150, pct: 100, state: 'over', errors: [{ name: 'photo.jpg', why: 'No longer in the drive' }] };
  v.fstate = { k00000002: { state: 'error', err: 'No longer in the drive' } };
  t.V.watchFn(v);
  assert.ok(/✓ Got 2 files/.test(t.pg.el('.dv-fetch-bar').innerHTML) && /1 failed: photo\.jpg \(No longer in the drive\)/.test(t.pg.el('.dv-fetch-bar').innerHTML));
  assert.ok(/<small class="dv-err">No longer in the drive<\/small>/.test(rowsHtml(t)));
  t.reg.close();
  assert.ok(t.V.calls.some(function (c) { return c[0] === 'stop' && c[1] === 'widget'; }));
});
test('filters, subfolders, search and sorting', async function () {
  var store = {};
  store['cade-drive-prefs'] = JSON.stringify({ kind: 'image', age: 'any' });
  var t = load(store);
  t.reg.open(); await tick();
  t.V.watchFn(driveView());
  assert.deepStrictEqual(names(t), ['photo.jpg'], 'images only (folders without any left out)');
  assert.ok(/1 file · .* <span>\(of 2\)<\/span>/.test(t.pg.el('.dv-sum').innerHTML));
  t.reg.close();
  t = load(ALL({ deep: true, sort: 'size', desc: true }));
  t.reg.open(); await tick();
  t.V.watchFn(driveView());
  assert.deepStrictEqual(names(t), ['photo.jpg', 'readme.md', 'top.txt'], 'everything below, biggest first');
  assert.ok(/<small class="dv-where">docs<\/small>/.test(rowsHtml(t)), 'with the folder it’s in');
  t.reg.close();
  t = load(ALL({ age: 'week' }));
  t.reg.open(); await tick();
  t.V.watchFn(driveView());
  assert.deepStrictEqual(names(t), ['docs', 'top.txt'], 'changed in the past week (and the folder that holds one)');
  t.reg.close();
  t = load(ALL({ scope: 'all' }));
  t.reg.open(); await tick();
  t.V.watchFn(driveView());
  var q = t.pg.el('.dv-q');
  q.value = 'READ'; q.fire('input');
  assert.deepStrictEqual(names(t), ['readme.md'], 'search: the whole drive, any case');
  q.value = 'doc'; q.fire('input');
  assert.deepStrictEqual(names(t), ['docs', 'readme.md'], 'folders match too');
  q.value = 'nope'; q.fire('input');
  assert.ok(/Nothing matches “nope”/.test(rowsHtml(t)));
  t.reg.close();
});
test('an upload into a name that’s there asks first: Replace · Keep both · Skip · Cancel', async function () {
  var t = load(ALL());
  t.reg.open(); await tick();
  t.V.watchFn(driveView());
  var file = t.pg.el('.dv-picker'), dlg = t.pg.el('.dv-dialog');
  function pick(p) { dlg.fire('click', { target: { closest: function () { return { disabled: false, getAttribute: function () { return p; } }; } } }); }
  // no clash: straight up
  file.files = [new File(['n'], 'new.txt')]; file.fire('change');
  assert.deepStrictEqual(t.V.calls.filter(function (c) { return c[0] === 'put'; }).pop(), ['put', 'pc', '', ['new.txt'], {}]);
  // a clash: the question, then the answer goes with the upload
  file.files = [new File(['x'], 'TOP.txt'), new File(['y'], 'other.txt')]; file.fire('change');
  assert.ok(!dlg.hidden && /“TOP\.txt” is already in the top of Projects/.test(dlg.innerHTML));
  assert.ok(/data-pick="replace"/.test(dlg.innerHTML) && /data-pick="keep"/.test(dlg.innerHTML) && /data-pick="skip"/.test(dlg.innerHTML) && /data-pick="cancel"/.test(dlg.innerHTML));
  assert.ok(/title="Upload it as “TOP \(2\)\.txt”"/.test(dlg.innerHTML), 'Keep both says what it’ll be called');
  pick('replace'); await tick();
  assert.ok(dlg.hidden);
  assert.deepStrictEqual(t.V.calls.filter(function (c) { return c[0] === 'put'; }).pop(), ['put', 'pc', '', ['TOP.txt', 'other.txt'], { 'top.txt': 'replace' }]);
  // Cancel: nothing at all
  var n = t.V.calls.length;
  file.files = [new File(['x'], 'top.txt')]; file.fire('change');
  pick('cancel'); await tick();
  assert.strictEqual(t.V.calls.length, n, 'cancelled: no upload');
  // a folder of that name can't be replaced
  file.files = [new File(['x'], 'docs')]; file.fire('change');
  assert.ok(/A folder there has this name/.test(dlg.innerHTML) && /data-pick="replace" disabled/.test(dlg.innerHTML));
  pick('keep'); await tick();
  assert.deepStrictEqual(t.V.calls.filter(function (c) { return c[0] === 'put'; }).pop()[4], { docs: 'keep' });
  t.reg.close();
});
test('nothing a row is made of is hidden by the stylesheet (a file row once shared the hidden input’s class)', async function () {
  var t = load(ALL());
  t.reg.open(); await tick();
  t.V.watchFn(driveView([{ id: 'pc:k00000001', did: 'pc', key: 'k00000001', path: 'top.txt', name: 'top.txt', size: 30, mime: 'text/plain', fp: 'fk00000001', at: Date.now(), host: 'Desktop PC', folder: 'Projects' }]));
  var html = rowsHtml(t), used = {};
  (html.match(/class="[^"]*"/g) || []).forEach(function (c) { c.slice(7, -1).split(/\s+/).forEach(function (x) { if (x) used[x] = 1; }); });
  assert.ok(used['dv-row'] && used['dv-file'] && used['dv-dir'], 'file and folder rows rendered');
  // top-level rules (outside @container / @media) that hide or shrink what they match
  var css = fs.readFileSync(path.join(__dirname, 'drive.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  var depth = 0, top = '';
  for (var i = 0; i < css.length; i++) {
    var ch = css[i];
    if (ch === '@') { var j = css.indexOf('{', i), k = j + 1, n = 1; while (n && k < css.length) { if (css[k] === '{') n++; else if (css[k] === '}') n--; k++; } i = k - 1; continue; }
    top += ch;
  }
  var bad = [];
  top.replace(/([^{}]+)\{([^}]*)\}/g, function (m, sel, decl) {
    if (!/width:\s*1px|display:\s*none/.test(decl)) return m;
    sel.split(',').map(function (x) { return x.trim(); }).forEach(function (one) {
      var cls = /^\.([\w-]+)$/.exec(one);   // a bare class: it would hide anything carrying it
      if (cls && used[cls[1]]) bad.push(one);
    });
    return m;
  });
  assert.deepStrictEqual(bad, [], 'rows use a class the stylesheet hides');
  assert.ok(/\.dv-picker\s*\{[^}]*width:\s*1px/.test(top) && !used['dv-picker'], 'the hidden input has a class of its own');
  t.reg.close();
});
test('size and modified line up on the right, header and rows alike', function () {
  var css = fs.readFileSync(path.join(__dirname, 'drive.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  var right = {};
  css.replace(/([^{}]+)\{([^}]*text-align:\s*right[^}]*)\}/g, function (m, sel) { sel.split(',').forEach(function (x) { right[x.trim()] = 1; }); return m; });
  ['.dv-head .dv-c-size', '.dv-row .dv-c-size', '.dv-head .dv-c-time', '.dv-row .dv-c-time'].forEach(function (sel) { assert.ok(right[sel], sel + ' is right-aligned'); });
  assert.ok(/\.dv-head button\s*\{[^}]*width:\s*100%/.test(css), 'header buttons fill their column, so their text sits over the cells');
});
test('this computer’s own drive: listed first, its files offer Download · Copy straight away (no Get), all count as here', async function () {
  var t = load(ALL());
  t.reg.open(); await tick();
  var v = driveView();
  v.drives[0].mine = true; v.drives[0].host = 'This PC';
  t.V.watchFn(v);
  var top = t.pg.el('.dv-top').innerHTML, html = rowsHtml(t);
  assert.ok(/on this computer, shared with your other devices/.test(top) && />shared</.test(top));
  assert.ok(/data-act="lsave"/.test(html) && /data-act="lcopy"/.test(html));
  assert.ok(!/data-act="get"/.test(html) && !/data-act="unhold"/.test(html), 'nothing to fetch or remove: it’s here');
  t.reg.close();
  assert.deepStrictEqual(names(t), ['docs', 'empty', 'photo.jpg', 'top.txt'], '“On this device” Off hides none of them');
  t.reg.close();
  t = load(ALL({ place: 'here' }));
  t.reg.open(); await tick();
  t.V.watchFn(v);
  assert.deepStrictEqual(names(t), ['photo.jpg', 'readme.md', 'top.txt'], '“On this device” keeps them all');
  t.reg.close();
});
function heldOf(key, path, name, mime, size) { return { id: 'pc:' + key, did: 'pc', key: key, path: path, name: name, size: size || 3, mime: mime || 'text/plain', fp: 'f' + key, at: Date.now(), host: 'Desktop PC', folder: 'Projects' }; }
function selBar(t) { return t.pg.el('.dv-selbar'); }
test('ticks: one row, a shift range, a folder takes what’s in it; the header’s box takes everything shown — following the filters', async function () {
  var t = load(ALL());
  t.reg.open(); await tick();
  var v = driveView();
  t.V.watchFn(v);
  // on screen: 0 docs/, 1 empty/, 2 photo.jpg, 3 top.txt
  assert.ok(selBar(t).hidden, 'nothing ticked: no bar');
  tickRow(t, 3, true);
  assert.ok(!selBar(t).hidden && /<b>1 file selected<\/b> · 30 B/.test(selBar(t).innerHTML), selBar(t).innerHTML);
  assert.ok(/class="dv-row dv-file picked"[^>]*data-key="k00000001"/.test(rowsHtml(t)), 'the row shows it');
  tickRow(t, 0, true, true);   // shift: docs/ … top.txt, docs/ standing for readme.md
  assert.ok(/<b>3 files selected<\/b>/.test(selBar(t).innerHTML));
  assert.ok(/data-act="sel" checked[^>]*aria-label="Select docs"/.test(rowsHtml(t)), 'a folder whose files are all ticked is ticked');
  assert.ok(/data-act="sel" disabled|aria-label="Select empty" disabled/.test(rowsHtml(t)), 'an empty folder has nothing to tick');
  // everything shown is ticked: the header box unticks it all
  assert.strictEqual(t.pg.el('.dv-allsel').checked, true);
  act(t, 'selall');
  assert.ok(selBar(t).hidden);
  // filters in place: the header box takes only what they show
  click(t, Hit({ 'data-kind': 'image' }));
  assert.deepStrictEqual(names(t), ['photo.jpg']);
  act(t, 'selall');
  click(t, Hit({ 'data-kind': 'all' }));
  assert.ok(/<b>1 file selected<\/b> · 4\.9 KB/.test(selBar(t).innerHTML), 'only the image: ' + selBar(t).innerHTML);
  assert.strictEqual(t.pg.el('.dv-allsel').indeterminate, true, 'some of what’s shown');
  // a search too
  act(t, 'sel-clear');
  var q = t.pg.el('.dv-q');
  q.value = '.md'; q.fire('input');
  act(t, 'selall');
  q.value = ''; q.fire('input');
  assert.ok(/<b>1 file selected<\/b> · 120 B/.test(selBar(t).innerHTML));
  // Get: only those not here yet, all in one go
  tickRow(t, 2, true);
  assert.ok(/⬇ Get 2/.test(selBar(t).innerHTML) && /2 not on this device/.test(selBar(t).innerHTML));
  act(t, 'sel-get');
  var gm = t.V.calls.filter(function (c) { return c[0] === 'getMany'; }).pop();
  assert.deepStrictEqual([gm[1], gm[2].slice().sort()], ['pc', ['k00000002', 'k00000003']]);
  t.reg.close();
});
test('ticked files zip into one .zip — downloaded or copied as encoded text; ones not here are got first', async function () {
  var t = load(ALL());
  t.reg.open(); await tick();
  var held = [heldOf('k00000001', 'top.txt', 'top.txt'), heldOf('k00000003', 'docs/readme.md', 'readme.md', 'text/markdown')];
  var v = driveView(held);
  t.V.watchFn(v);
  place(t, 'here');   // what's here: 0 readme.md, 1 top.txt
  tickRow(t, 0, true);
  tickRow(t, 1, true);
  assert.ok(!/⬇ Get/.test(selBar(t).innerHTML), 'all here: nothing to get');
  act(t, 'sel-zip');
  await tick(); await tick(); await tick();
  var z = t.pg.el('.dv-zip').innerHTML;
  assert.ok(/<b>Projects\.zip<\/b><small>2 files · /.test(z), z);
  assert.deepStrictEqual(Object.keys(t.Zip.last.files).sort(), ['docs/readme.md', 'top.txt'], 'paths kept below what they share');
  assert.strictEqual(t.Zip.last.files['top.txt'].o.compression, 'DEFLATE');
  act(t, 'zip-copy');
  assert.strictEqual(t.out.copied.length, 1);
  assert.deepStrictEqual([t.out.copied[0][1], t.out.copied[0][2]], ['Projects.zip', 'application/zip'], 'as encoded text, still a .zip once decoded');
  assert.strictEqual(await t.out.copied[0][0].text(), 'docs/readme.md=bytes of pc:k00000003|top.txt=bytes of pc:k00000001');
  act(t, 'zip-save');
  assert.strictEqual(t.out.saved[0][1], 'Projects.zip');
  act(t, 'zip-clear');
  assert.ok(t.pg.el('.dv-zip').hidden);
  // one not here: got first, then zipped
  act(t, 'sel-clear');
  tickRow(t, 1, true);   // top.txt
  place(t, 'away');   // what isn't: 0 empty/, 1 photo.jpg (docs/ holds nothing that isn't here)
  assert.deepStrictEqual(names(t), ['empty', 'photo.jpg']);
  tickRow(t, 1, true);   // photo.jpg (not here)
  act(t, 'sel-zip');
  assert.deepStrictEqual(t.V.calls.filter(function (c) { return c[0] === 'getMany'; }).pop(), ['getMany', 'pc', ['k00000002']]);
  assert.ok(/Getting 2 files here first, then zipping them/.test(t.pg.el('.dv-zip').innerHTML));
  v.fstate = { k00000002: { state: 'coming' } };
  v.fetch = { active: true, files: 1, bytes: 5000, done: 0, failed: 0, got: 0, pct: 10, state: 'coming', errors: [] };
  t.V.watchFn(v);
  assert.ok(/Getting 2 files here first/.test(t.pg.el('.dv-zip').innerHTML), 'still waiting');
  v.held = held.concat([heldOf('k00000002', 'photo.jpg', 'photo.jpg', 'image/jpeg', 5000)]);
  v.fstate = {}; v.fetch = { active: false, files: 1, bytes: 5000, done: 1, failed: 0, got: 5000, pct: 100, state: 'over', errors: [] };
  t.V.watchFn(v);
  await tick(); await tick(); await tick(); await tick();
  assert.ok(/<b>Projects\.zip<\/b><small>2 files/.test(t.pg.el('.dv-zip').innerHTML), t.pg.el('.dv-zip').innerHTML);
  assert.deepStrictEqual(Object.keys(t.Zip.last.files).sort(), ['photo.jpg', 'top.txt']);
  assert.strictEqual(t.Zip.last.files['photo.jpg'].o.compression, 'STORE', 'already compressed: stored as is');
  t.reg.close();
});
test('text and code files go into the open room as code blocks — like Import Text — fetched first if need be', async function () {
  var t = load(ALL());
  t.reg.open(); await tick();
  var v = driveView([heldOf('k00000001', 'top.txt', 'top.txt')]);
  t.V.watchFn(v);
  place(t, 'here');
  assert.ok(/data-key="k00000001"[\s\S]*?data-act="insert"/.test(rowsHtml(t)), 'a text file offers Insert');
  setTick(t, '.dv-deep', true); place(t, 'away');   // everything below that isn't here: photo.jpg, readme.md
  var html = rowsHtml(t);
  assert.ok(/data-key="k00000003"[\s\S]*?data-act="insert"[^>]*gets it first/.test(html), 'one not here yet: Insert gets it first');
  assert.ok(!/data-key="k00000002"(?:(?!dv-row)[\s\S])*data-act="insert"/.test(html), 'an image doesn’t');
  act(t, 'insert', Hit({ 'data-key': 'k00000001', 'data-id': 'pc:k00000001' }));
  await tick(); await tick();
  assert.strictEqual(t.out.imported.length, 1);
  var f = t.out.imported[0][0];
  assert.deepStrictEqual([f.name, f.relativePath, f.type], ['top.txt', 'top.txt', 'text/plain']);
  assert.strictEqual(await f.text(), 'bytes of pc:k00000001');
  // not here yet: fetched, then inserted
  act(t, 'insert', Hit({ 'data-key': 'k00000003' }));
  assert.deepStrictEqual(t.V.calls.filter(function (c) { return c[0] === 'getMany'; }).pop(), ['getMany', 'pc', ['k00000003']]);
  v.held = v.held.concat([heldOf('k00000003', 'docs/readme.md', 'readme.md', 'text/markdown')]);
  t.V.watchFn(v);
  await tick(); await tick(); await tick();
  assert.strictEqual(t.out.imported.length, 2);
  assert.strictEqual(t.out.imported[1][0].relativePath, 'docs/readme.md');
  // ticked: only the text ones go in
  assert.deepStrictEqual(names(t), ['photo.jpg'], 'readme.md is here now: out of this list');
  tickRow(t, 0, true);
  place(t, 'here');
  assert.deepStrictEqual(names(t), ['readme.md', 'top.txt']);
  tickRow(t, 0, true); tickRow(t, 1, true);
  assert.ok(/<b>3 files selected<\/b>/.test(selBar(t).innerHTML) && /📝 Insert 2/.test(selBar(t).innerHTML));
  act(t, 'sel-insert');
  await tick(); await tick(); await tick();
  assert.deepStrictEqual(t.out.imported[2].map(function (x) { return x.relativePath; }).sort(), ['docs/readme.md', 'top.txt']);
  t.reg.close();
});
test('search with dates: > >= < <= = and a date (space optional) — said back under the box; a bad date says so', async function () {
  var t = load(ALL());
  t.reg.open(); await tick();
  t.V.watchFn(driveView());
  var q = t.pg.el('.dv-q'), hint = t.pg.el('.dv-qhint');
  var d = new Date(Date.now() - 2 * 864e5), ymd = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  q.value = '>= ' + ymd; q.fire('input');
  assert.deepStrictEqual(names(t), ['readme.md', 'top.txt'], 'changed in the last two days, anywhere below');
  assert.ok(!hint.hidden && /modified from /.test(hint.innerHTML));
  q.value = 'top <' + ymd; q.fire('input');
  assert.ok(/Nothing matches/.test(rowsHtml(t)));
  q.value = '<' + ymd; q.fire('input');
  assert.deepStrictEqual(names(t), ['photo.jpg']);
  q.value = '>2026-02-30'; q.fire('input');
  assert.ok(/Not a date: &#62;2026-02-30/.test(rowsHtml(t)) && /Not a date/.test(hint.innerHTML));
  q.value = ''; q.fire('input');
  assert.ok(hint.hidden);
  t.reg.close();
});
test('uploads: one progress bar for all of them, the files folded under it', async function () {
  var t = load(ALL());
  t.reg.open(); await tick();
  var v = driveView();
  v.uploads = [
    { id: 3, name: 'c.bin', size: 300, dir: '', did: 'pc', state: 'sending', pct: 50, err: '', path: '' },
    { id: 2, name: 'b.txt', size: 100, dir: 'docs', did: 'pc', state: 'placed', pct: 100, err: '', path: 'docs/b.txt' },
    { id: 1, name: 'a.txt', size: 100, dir: '', did: 'pc', state: 'error', pct: 0, err: 'Disk full', path: '' }
  ];
  t.V.watchFn(v);
  var u = t.pg.el('.dv-ups').innerHTML;
  assert.ok(/Uploading 2 of 3 files<\/b> · 70%/.test(u), u);
  assert.strictEqual((u.match(/class="dv-meter"/g) || []).length, 1, 'one bar');
  assert.ok(/<details class="dv-upd" open><summary>3 files<\/summary>/.test(u) && /Disk full/.test(u), 'the files underneath (open: one failed)');
  act(t, 'up-stop');
  assert.deepStrictEqual(t.V.calls.filter(function (c) { return c[0] === 'cancelUpload'; }), [['cancelUpload', 3]], 'Stop cancels what’s still going');
  v.uploads[0].state = 'placed'; v.uploads[0].path = 'c.bin';
  t.V.watchFn(v);
  assert.ok(/✓ Uploaded 2 files<\/b> · <span class="dv-err">1 failed/.test(t.pg.el('.dv-ups').innerHTML));
  t.reg.close();
});
test('driveignore: said in the sharing section, and opened from there', async function () {
  var t = load(ALL());
  t.reg.open(); await tick(); await tick();
  t.V.watchFn(driveView());
  t.V.subFn({ supported: true, configured: true, sync: true, state: 'running', folder: 'Projects', files: 3, bytes: 5150, dirs: 2, jobs: [], log: [], ignoreRules: 2, ignored: 4 });
  var h = t.pg.el('.dv-host-body').innerHTML;
  assert.ok(/driveignore<\/b> — 2 rules · 4 files \/ folders left out here/.test(h), h);
  act(t, 'ignore');
  assert.deepStrictEqual(t.V.calls.filter(function (c) { return c[0] === 'editIgnore'; }), [['editIgnore']]);
  t.reg.close();
});
test('from link: the drive’s computer is asked to download it into the folder on screen; one bar for the links under way', async function () {
  var t = load(ALL());
  t.reg.open(); await tick();
  var v = driveView();
  t.V.watchFn(v);
  var dlg = t.pg.el('.dv-dialog');
  function pick(p) { dlg.fire('click', { target: { closest: function () { return { disabled: false, getAttribute: function () { return p; } }; } } }); }
  act(t, 'link-add');
  assert.ok(!dlg.hidden && /Download a link into the top of Projects on Desktop PC/.test(dlg.innerHTML) && /doesn’t pass through this device/.test(dlg.innerHTML));
  // a bad link: said in the dialog, which stays
  var err = { hidden: true, textContent: '' }, fields = { '.dv-url': { value: 'javascript:x' }, '.dv-lname': { value: '' }, '.dv-lrep': { checked: false }, '.dv-dlg-err': err };
  dlg.querySelector = function (sel) { return fields[sel] || null; };
  pick('go');
  assert.ok(!dlg.hidden && !err.hidden && /Only http and https/.test(err.textContent));
  assert.ok(!t.V.calls.some(function (c) { return c[0] === 'addLink'; }));
  fields['.dv-url'].value = 'https://files.test/a.zip'; fields['.dv-lname'].value = 'b.zip'; fields['.dv-lrep'].checked = true;
  pick('go'); await tick();
  assert.ok(dlg.hidden);
  assert.deepStrictEqual(t.V.calls.filter(function (c) { return c[0] === 'addLink'; }).pop(), ['addLink', 'pc', '', 'https://files.test/a.zip', { name: 'b.zip', replace: true }]);
  // one bar for those under way, each folded under it
  v.drives[0].links = [
    { id: 'l1', url: 'https://files.test/a.zip', site: 'files.test', name: 'a.zip', dir: '', by: 'iPhone', at: 4, state: 'downloading', got: 50, total: 100, path: '', why: '' },
    { id: 'l2', url: 'https://files.test/b.iso', site: 'files.test', name: '', dir: 'isos', by: 'iPhone', at: 3, state: 'downloading', got: 25, total: 100, path: '', why: '' },
    { id: 'l3', url: 'https://files.test/c.txt', site: 'files.test', name: 'c.txt', dir: '', by: 'iPhone', at: 2, state: 'done', got: 9, total: 9, path: 'c.txt', why: '' },
    { id: 'l4', url: 'https://nocors.test/d', site: 'nocors.test', name: '', dir: '', by: 'iPhone', at: 1, state: 'error', got: 0, total: 0, path: '', why: 'nocors.test doesn’t let web pages download its files (no CORS permission)' }
  ];
  t.V.watchFn(v);
  var lb = t.pg.el('.dv-links').innerHTML;
  assert.ok(!t.pg.el('.dv-links').hidden && /Desktop PC is downloading 2 links<\/b> · 37% · 75 B of 200 B/.test(lb), lb);
  assert.strictEqual((lb.match(/class="dv-meter/g) || []).length, 1, 'one bar');
  assert.ok(/<summary>4 links<\/summary>/.test(lb) && /Saved as c\.txt/.test(lb) && /no CORS permission/.test(lb) && /<b title="https:\/\/files\.test\/b\.iso">b\.iso<\/b>/.test(lb));
  act(t, 'link-drop', Hit({ 'data-link': 'l2' }));
  assert.deepStrictEqual(t.V.calls.filter(function (c) { return c[0] === 'dropLink'; }).pop(), ['dropLink', 'pc', 'l2'], '× stops it');
  act(t, 'links-clear');
  assert.deepStrictEqual(t.V.calls.filter(function (c) { return c[0] === 'dropLink'; }).slice(-2).map(function (c) { return c[2]; }), ['l3', 'l4'], 'finished ones cleared');
  // waiting for a computer that's away
  v.drives[0].online = v.drives[0].ready = false;
  v.drives[0].links = [{ id: 'l5', url: 'https://files.test/e', site: 'files.test', name: '', dir: '', by: '', at: 5, state: 'queued', got: 0, total: 0, path: '', why: '' }];
  t.V.watchFn(v);
  assert.ok(/1 link waiting for Desktop PC<\/b> \(offline — they’ll go when it’s back\)/.test(t.pg.el('.dv-links').innerHTML));
  assert.strictEqual(t.pg.el('[data-act="link-add"]').disabled, false, 'still possible: it waits');
  // a link dropped on the panel: the same question, link filled in
  var drop = { type: 'drop', preventDefault: function () {}, stopPropagation: function () {}, target: { closest: function () { return null; } },
    dataTransfer: { types: ['text/uri-list', 'text/plain'], getData: function (k) { return k === 'text/uri-list' ? '# a comment\nhttps://files.test/dropped.pdf\n' : ''; } } };
  t.pg.P.fire('drop', drop);
  assert.ok(/value="https:\/\/files\.test\/dropped\.pdf"/.test(dlg.innerHTML));
  t.reg.close();
});
test('the download proxy for links is this computer’s own setting, in its sharing section', async function () {
  var t = load(ALL());
  t.reg.open(); await tick(); await tick();
  t.V.watchFn(driveView());
  t.V.subFn({ supported: true, configured: true, sync: true, state: 'running', folder: 'Projects', files: 3, bytes: 5150, dirs: 2, log: [], ignoreRules: 0, ignored: 0,
    jobs: [{ link: true, name: 'big.iso', site: 'files.test', got: 50, total: 200, pct: 25, state: 'downloading' }] });
  assert.ok(/Downloading big\.iso from files\.test · 25/.test(t.pg.el('.dv-host-body').innerHTML), 'what it’s downloading, in its log');
  var adv = t.pg.el('.dv-host-adv');
  assert.ok(/Download proxy for links \(optional\)/.test(adv.innerHTML) && /\{url\}/.test(adv.innerHTML));
  t.pg.el('.dv-proxy').value = 'https://p.test/?u={url}';
  act(t, 'proxy-save');
  assert.deepStrictEqual(t.V.calls.filter(function (c) { return c[0] === 'setProxy'; }).pop(), ['setProxy', 'https://p.test/?u={url}']);
  t.V.subFn({ supported: true, configured: true, sync: true, state: 'running', folder: 'Projects', files: 3, bytes: 5150, dirs: 2, jobs: [], log: [] });
  assert.ok(/Download proxy for links · on/.test(adv.innerHTML) && /value="https:\/\/p\.test\/\?u=\{url\}"/.test(adv.innerHTML) && /data-act="proxy-off"/.test(adv.innerHTML));
  t.reg.close();
});
test('when it changed: 5, 15, 30 minutes … all time — the past hour unless chosen, and the choice kept', async function () {
  var store = {}, t = load(store);
  t.reg.open(); await tick();
  var when = t.pg.body.slice(t.pg.body.indexOf('class="dv-when"'));
  when = when.slice(0, when.indexOf('</select>'));
  assert.deepStrictEqual((when.match(/<option value="[^"]*">[^<]*/g) || []).map(function (o) { return o.replace(/<option value="([^"]*)">/, '$1='); }),
    ['5m=Past 5 minutes', '15m=Past 15 minutes', '30m=Past 30 minutes', '1h=Past hour', '3h=Past 3 hours', '6h=Past 6 hours', '24h=Past 24 hours', 'week=Past week', 'month=Past month', 'any=All time']);
  assert.strictEqual(t.pg.el('.dv-when').value, '1h', 'the past hour by default');
  var now = Date.now(), m = 6e4, h = 36e5, dy = 864e5, v = driveView();
  v.drives[0].entries = [
    E('k10000001', 'a2m.txt', 1, now - 2 * m), E('k10000002', 'b10m.txt', 1, now - 10 * m), E('k10000003', 'c20m.txt', 1, now - 20 * m),
    E('k10000004', 'd45m.txt', 1, now - 45 * m), E('k10000005', 'e2h.txt', 1, now - 2 * h), E('k10000006', 'f5h.txt', 1, now - 5 * h),
    E('k10000007', 'g12h.txt', 1, now - 12 * h), E('k10000008', 'h3d.txt', 1, now - 3 * dy), E('k10000009', 'i20d.txt', 1, now - 20 * dy),
    E('k10000010', 'j90d.txt', 1, now - 90 * dy), E('k10000011', 'logs/new.log', 7, now - 4 * m), E('k10000012', 'logs/old.log', 9, now - 9 * dy),
    E('k10000013', 'old/x.txt', 1, now - 40 * dy), { key: 'k10000014', path: 'blank', name: 'blank', dir: true, size: 0, mtime: 0 }
  ];
  t.V.watchFn(v);
  assert.deepStrictEqual(names(t), ['logs', 'a2m.txt', 'b10m.txt', 'c20m.txt', 'd45m.txt'], 'changed in the past hour — and the folder holding one');
  assert.ok(/<b>logs<\/b><small class="dv-meta-d">1 file<\/small>/.test(rowsHtml(t)), 'a folder counts what gets through');
  // a folder's tick takes what gets through, not everything in it
  tickRow(t, 0, true);
  assert.ok(/<b>1 file selected<\/b> · 7 B/.test(selBar(t).innerHTML), selBar(t).innerHTML);
  act(t, 'sel-clear');
  var sel = t.pg.el('.dv-when'), seen = {};
  [['5m', 2], ['15m', 3], ['30m', 4], ['1h', 5], ['3h', 6], ['6h', 7], ['24h', 8], ['week', 9], ['month', 10], ['any', 13]].forEach(function (x) {
    sel.value = x[0]; sel.fire('change');
    seen[x[0]] = names(t).length;
    assert.strictEqual(JSON.parse(store['cade-drive-prefs']).age, x[0], 'kept');
  });
  assert.deepStrictEqual(seen, { '5m': 2, '15m': 3, '30m': 4, '1h': 5, '3h': 6, '6h': 7, '24h': 8, week: 9, month: 10, any: 13 });
  assert.ok(/<b>blank<\/b><small class="dv-meta-d">empty<\/small>/.test(rowsHtml(t)), 'an empty folder: only at all time');
  t.reg.close();
  // the choice holds the next time
  t = load(store); t.reg.open(); await tick();
  assert.strictEqual(t.pg.el('.dv-when').value, 'any');
  t.V.watchFn(v);
  assert.strictEqual(names(t).length, 13);
  t.reg.close();
  // nothing in the folder changed lately: said, with a way to all time
  store['cade-drive-prefs'] = JSON.stringify({ age: '1h' });
  t = load(store); t.reg.open(); await tick();
  t.V.watchFn(v);
  click(t, Hit({ 'data-act': 'cd', 'data-path': 'old' }));
  assert.ok(/Nothing here matches the filters \(past hour · not on this device yet\)\. <button type="button" class="dv-link" data-act="age-any">Show all time<\/button>/.test(rowsHtml(t)), rowsHtml(t));
  act(t, 'age-any');
  assert.deepStrictEqual(names(t), ['..', 'x.txt'], 'the way up, and the file');
  assert.strictEqual(t.pg.el('.dv-when').value, 'any');
  assert.strictEqual(JSON.parse(store['cade-drive-prefs']).age, 'any');
  t.reg.close();
  // the old setting carries over — but not "any time", which was the old default
  [['day', '24h'], ['week', 'week'], ['month', 'month'], ['year', 'any'], ['any', '1h']].forEach(function (x) {
    var t2 = load({ 'cade-drive-prefs': JSON.stringify({ when: x[0] }) });
    t2.reg.open();
    assert.strictEqual(t2.pg.el('.dv-when').value, x[1], x[0]);
    t2.reg.close();
  });
  var t3 = load({ 'cade-drive-prefs': JSON.stringify({ age: 'fortnight' }) });
  t3.reg.open();
  assert.strictEqual(t3.pg.el('.dv-when').value, '1h', 'an unknown one: the default');
  t3.reg.close();
});
test('“On this device” Off leaves out what’s here; what a fetch brought sits on its bar — Copy · Download · Insert', async function () {
  var t = load(ALL());
  t.reg.open(); await tick();
  var v = driveView();
  t.V.watchFn(v);
  assert.deepStrictEqual(names(t), ['docs', 'empty', 'photo.jpg', 'top.txt']);
  // top.txt on its way: still listed, and nothing on the bar to copy yet
  v.fstate = { k00000001: { state: 'coming' } };
  v.fetch = { active: true, files: 1, bytes: 30, done: 0, failed: 0, got: 0, pct: 0, state: 'coming', errors: [], arrived: [] };
  t.V.watchFn(v);
  assert.ok(/>Coming</.test(rowsHtml(t)) && t.pg.el('.dv-got').hidden);
  // here: its row goes, the bar has it
  v.held = [heldOf('k00000001', 'top.txt', 'top.txt', 'text/plain', 30), heldOf('k0000000b', 'bin/blob.bin', 'blob.bin', 'application/octet-stream', 4)];
  v.fstate = {};
  v.fetch = { active: false, files: 2, bytes: 34, done: 2, failed: 0, got: 34, pct: 100, state: 'over', errors: [], arrived: ['pc:k00000001', 'pc:k0000000b'] };
  t.V.watchFn(v);
  assert.deepStrictEqual(names(t), ['docs', 'empty', 'photo.jpg'], 'top.txt is here now: out of the list');
  var g = t.pg.el('.dv-got'), items = g.innerHTML.split('<li').slice(1);
  assert.ok(!g.hidden && items.length === 2, g.innerHTML);
  assert.ok(/data-id="pc:k0000000b"/.test(items[0]) && /data-id="pc:k00000001"/.test(items[1]), 'newest first');
  assert.ok(/data-act="insert"/.test(items[1]) && /data-act="copy" title="Copy its text"/.test(items[1]) && /data-act="save"/.test(items[1]), 'Insert · Copy · Download for a text file');
  assert.ok(!/data-act="insert"/.test(items[0]) && /data-act="copy"/.test(items[0]), 'no Insert for the rest');
  assert.ok(/<small>4 B · bin<\/small>/.test(items[0]), 'with the folder it came from');
  await tick();
  act(t, 'copy', Hit({ 'data-id': 'pc:k0000000b' }));
  await tick();
  assert.deepStrictEqual(t.out.copied.map(function (c) { return c[1]; }), ['blob.bin'], 'copied as encoded text');
  act(t, 'save', Hit({ 'data-id': 'pc:k00000001' }));
  await tick();
  assert.strictEqual(t.out.saved.pop()[1], 'top.txt');
  act(t, 'insert', Hit({ 'data-id': 'pc:k00000001' }));
  await tick(); await tick();
  assert.strictEqual(t.out.imported.pop()[0].name, 'top.txt');
  // removed from this device: off the bar (and back in the list)
  v.held = v.held.slice(1);
  t.V.watchFn(v);
  assert.strictEqual(t.pg.el('.dv-got').innerHTML.split('<li').length - 1, 1);
  assert.deepStrictEqual(names(t), ['docs', 'empty', 'photo.jpg', 'top.txt']);
  // many: the newest few, and where the rest are
  var many = [];
  for (var i = 10; i < 22; i++) { many.push(heldOf('k000000' + i, 'f' + i + '.bin', 'f' + i + '.bin', 'application/octet-stream')); }
  v.held = many; v.fetch.arrived = many.map(function (x) { return x.id; });
  t.V.watchFn(v);
  var gl = t.pg.el('.dv-got').innerHTML;
  assert.strictEqual((gl.match(/data-act="copy"/g) || []).length, 8);
  assert.ok(/data-id="pc:k00000021"/.test(gl) && !/data-id="pc:k00000013"/.test(gl) && /\+4 more — under “On this device” below/.test(gl), gl);
  // dismissed: gone
  v.fetch = null;
  t.V.watchFn(v);
  assert.ok(t.pg.el('.dv-fetch').hidden && t.pg.el('.dv-got').hidden);
  t.reg.close();
});
test('hide: ticked files leave the list in this browser (kept by path, per drive); “Show hidden” lists them again, to unhide', async function () {
  var store = ALL(), t = load(store);
  t.reg.open(); await tick();
  var v = driveView();
  v.drives.push({ did: 'mac', folder: 'Other', host: 'Mac', kind: 'desktop', online: true, ready: true, needsOk: false, entries: [E('k20000001', 'top.txt', 1, Date.now())], count: 1, bytes: 1 });
  t.V.watchFn(v);
  assert.ok(t.pg.el('.dv-hidt').hidden, 'nothing hidden: no “Show hidden”');
  // on screen: 0 docs/, 1 empty/, 2 photo.jpg, 3 top.txt
  tickRow(t, 0, true); tickRow(t, 3, true);
  assert.ok(/🙈 Hide 2/.test(selBar(t).innerHTML) && !/Unhide/.test(selBar(t).innerHTML), selBar(t).innerHTML);
  act(t, 'sel-hide');
  assert.ok(selBar(t).hidden, 'the ticks go with them');
  assert.deepStrictEqual(names(t), ['empty', 'photo.jpg'], 'docs/ held only readme.md');
  assert.deepStrictEqual(JSON.parse(store['cade-drive-hidden']), { pc: { 'docs/readme.md': 1, 'top.txt': 1 } });
  assert.ok(/Hid 2 files in this browser/.test(t.toasts.pop()));
  assert.ok(!t.pg.el('.dv-hidt').hidden && t.pg.el('.dv-hidn').innerHTML === '2');
  assert.deepStrictEqual(t.V.calls.filter(function (c) { return c[0] === 'unhold' || c[0] === 'put'; }), [], 'nothing done to the drive or this device');
  t.reg.close();
  // kept: the next time, everywhere in the list
  t = load(store); t.reg.open(); await tick();
  t.V.watchFn(v);
  assert.deepStrictEqual(names(t), ['empty', 'photo.jpg']);
  setTick(t, '.dv-deep', true);
  assert.deepStrictEqual(names(t), ['photo.jpg'], 'subfolders too');
  setTick(t, '.dv-deep', false);
  var q = t.pg.el('.dv-q');
  q.value = 'top'; q.fire('input');
  assert.ok(/Nothing matches “top”/.test(rowsHtml(t)), 'a search too');
  q.value = ''; q.fire('input');
  // another drive: its own list
  click(t, Hit({ 'data-act': 'drive', 'data-did': 'mac' }));
  assert.deepStrictEqual(names(t), ['top.txt']);
  assert.ok(t.pg.el('.dv-hidt').hidden);
  click(t, Hit({ 'data-act': 'drive', 'data-did': 'pc' }));
  // Show hidden: listed again, marked — Unhide for those
  setTick(t, '.dv-showhid', true);
  assert.deepStrictEqual(names(t), ['docs', 'empty', 'photo.jpg', 'top.txt']);
  var html = rowsHtml(t);
  assert.ok(/class="dv-row dv-file dv-hid"[^>]*data-key="k00000001"/.test(html) && /Hidden here/.test(html), html);
  assert.ok(!/dv-hid"[^>]*data-key="k00000002"/.test(html), 'the others as they were');
  tickRow(t, 3, true); tickRow(t, 2, true);
  assert.ok(/🙈 Hide 1/.test(selBar(t).innerHTML) && /👁 Unhide 1/.test(selBar(t).innerHTML), selBar(t).innerHTML);
  act(t, 'sel-unhide');
  assert.deepStrictEqual(JSON.parse(store['cade-drive-hidden']), { pc: { 'docs/readme.md': 1 } });
  assert.ok(/Unhid 1 file/.test(t.toasts.pop()));
  // out of view again: those ticked among them leave the selection
  tickRow(t, 0, true);
  assert.ok(/<b>1 file selected<\/b>/.test(selBar(t).innerHTML));
  setTick(t, '.dv-showhid', false);
  assert.ok(selBar(t).hidden);
  assert.deepStrictEqual(names(t), ['empty', 'photo.jpg', 'top.txt']);
  // the last one unhidden: “Show hidden” goes, and the drive's entry with it
  setTick(t, '.dv-showhid', true);
  tickRow(t, 0, true);
  act(t, 'sel-unhide');
  assert.deepStrictEqual(JSON.parse(store['cade-drive-hidden']), {});
  assert.ok(t.pg.el('.dv-hidt').hidden && !t.pg.el('.dv-showhid').checked);
  assert.deepStrictEqual(names(t), ['docs', 'empty', 'photo.jpg', 'top.txt']);
  t.reg.close();
});
test('“On this device” was a tick: ticked carries over as On, unticked as Off', async function () {
  [[true, 'here'], [false, 'away']].forEach(function (x) {
    var t = load({ 'cade-drive-prefs': JSON.stringify({ here: x[0], age: 'any' }) });
    t.reg.open();
    click(t, Hit({ 'data-kind': 'all' }));
    assert.strictEqual(JSON.parse(t.store['cade-drive-prefs']).place, x[1], String(x[0]));
    t.reg.close();
  });
});
test('a drive that needs your OK, or is offline, says why and turns Get / Upload off', async function () {
  var t = load(ALL());
  t.reg.open(); await tick();
  var v = driveView();
  v.drives[0].ready = false; v.drives[0].needsOk = true;
  t.V.watchFn(v);
  assert.ok(/needs your OK there/.test(t.pg.el('.dv-top').innerHTML) && /Allow on every visit/.test(t.pg.el('.dv-top').innerHTML));
  assert.ok(t.pg.el('[data-act="up"]').disabled && t.pg.el('[data-act="mkdir"]').disabled);
  assert.ok(/data-act="get" disabled/.test(rowsHtml(t)));
  v.drives[0].online = false; v.drives[0].needsOk = false;
  t.V.watchFn(v);
  assert.ok(/offline/.test(t.pg.el('.dv-top').innerHTML) && /locked is fine/.test(t.pg.el('.dv-top').innerHTML));
  t.reg.close();
});

(async function () {
  for (var i = 0; i < queue.length; i++) {
    try { await queue[i].fn(); passed++; } catch (e) { console.error('FAIL ' + queue[i].name + '\n' + (e.stack || e)); process.exitCode = 1; }
  }
  console.log((process.exitCode ? 'FAILED, ' : '') + 'drive: ' + passed + ' passed');
  process.exit();
})();
