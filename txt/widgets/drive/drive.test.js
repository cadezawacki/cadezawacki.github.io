/* Checks for the Drive widget: it registers as the manifest says, loads Beam's
 * parts from ../beam/, and — run against a stand-in page and a stand-in drive
 * (no browser) — lists a folder, filters, sorts, searches, shows Get / Download
 * · Copy · × by what's on this device, and asks before an upload overwrites:
 * Replace · Keep both · Skip · Cancel. Not loaded by the app.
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
  return { P: P, el: function (s) { return P.querySelector(s); } };
}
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
    heldBlob: function () { return Promise.resolve(new Blob(['x'])); },
    unhold: function (id) { V.calls.push(['unhold', id]); return Promise.resolve(); },
    mkdir: function () { return Promise.resolve('x'); }, cancelUpload: function () {}, clearUploads: function () {}, clearHeld: function () {}
  };
  return V;
}
function load(store) {
  var pg = page(), reg = null, toasts = [], V = Drive();
  var win = {
    Cade: {
      loadCSS: function () {}, baseURL: function () { return './txt/widgets/drive/'; }, registerWidget: function (o) { reg = o; },
      escapeHtml: function (s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); },
      store: { get: function (k) { return store[k] == null ? null : store[k]; }, set: function (k, v) { store[k] = v; } },
      mkPanel: function () { return pg.P; }, closeAllMenus: function () {}, showToast: function (m) { toasts.push(m); },
      files: { save: function () {}, copyAsText: function () {} }
    },
    __cadeBeamDrive: V, __cadeBeamCore: K, __cadeBeamDropCore: D
  };
  new Function('window', 'document', SRC)(win, {});
  return { reg: reg, pg: pg, V: V, toasts: toasts };
}
var E = function (key, p, s, m, mime) { return { key: key, path: p, name: p.split('/').pop(), size: s, mtime: m, mime: mime || '', fp: 'f' + key }; };
function driveView(held) {
  var entries = [E('k00000001', 'top.txt', 30, Date.now() - 3600e3, 'text/plain'), E('k00000002', 'photo.jpg', 5000, Date.now() - 40 * 864e5, 'image/jpeg'),
    E('k00000003', 'docs/readme.md', 120, Date.now() - 864e5, 'text/markdown'), { key: 'k00000004', path: 'empty', name: 'empty', dir: true, size: 0, mtime: 0 },
    { key: 'k00000005', path: 'docs', name: 'docs', dir: true, size: 0, mtime: 0 }];
  return {
    drives: [{ did: 'pc', folder: 'Projects', host: 'Desktop PC', kind: 'desktop', online: true, ready: true, needsOk: false, entries: entries, count: 3, bytes: 5150 }],
    uploads: [], held: held || [], saving: {}, sync: true
  };
}
function rowsHtml(t) { return t.pg.el('.dv-rows').innerHTML; }
function names(t) { return (rowsHtml(t).match(/<b title="[^"]*">[^<]*<\/b>|<b>[^<]*<\/b>/g) || []).map(function (b) { return b.replace(/<[^>]+>/g, ''); }); }

test('registers as the manifest says, and loads Beam’s parts from ../beam/', function () {
  var w = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'manifest.json'), 'utf8')).modules.filter(function (x) { return x.id === 'drive'; })[0];
  var t = load({});
  ['name', 'description', 'icon', 'tags'].forEach(function (k) { assert.strictEqual(t.reg[k], w[k], k); });
  assert.strictEqual(w.entry, 'widgets/drive/drive.js'); assert.strictEqual(w.css, 'widgets/drive/drive.css');
  w.precache.forEach(function (f) { assert.ok(SRC.indexOf("'" + f.split('/').pop() + "'") >= 0, 'drive.js loads ' + f); assert.ok(fs.existsSync(path.join(__dirname, '..', '..', f))); });
});
test('a folder: folders first, Get for files not here, Download · Copy · × for files that are', async function () {
  var t = load({});
  t.reg.open();
  await tick();
  assert.deepStrictEqual(t.V.calls[0], ['start', 'widget']);
  t.V.watchFn(driveView([{ id: 'pc:k00000001', did: 'pc', key: 'k00000001', path: 'top.txt', name: 'top.txt', size: 30, mime: 'text/plain', fp: 'fk00000001', at: Date.now(), host: 'Desktop PC', folder: 'Projects' }]));
  assert.deepStrictEqual(names(t), ['docs', 'empty', 'photo.jpg', 'top.txt'], 'folders first, then by name');
  var html = rowsHtml(t);
  var top = html.slice(html.indexOf('data-key="k00000001"')), photo = html.slice(html.indexOf('data-key="k00000002"'), html.indexOf('data-key="k00000001"'));
  assert.ok(/data-act="save"/.test(top) && /data-act="copy"/.test(top) && /data-act="unhold"/.test(top) && !/data-act="get"/.test(top.slice(0, top.indexOf('</div>'))), 'on this device: Download · Copy · ×');
  assert.ok(/data-act="get"/.test(photo) && !/data-act="save"/.test(photo), 'not here: Get');
  assert.ok(/title="Copy its text"/.test(top), 'a text file copies as text');
  assert.ok(/empty<\/small>/.test(html), 'an empty folder says so');
  assert.ok(/3 files/.test(t.pg.el('.dv-sum').innerHTML) === false && /2 folders · 2 files/.test(t.pg.el('.dv-sum').innerHTML));
  // a newer version on the drive than the copy here
  var v = driveView([{ id: 'pc:k00000001', did: 'pc', key: 'k00000001', path: 'top.txt', name: 'top.txt', size: 30, mime: 'text/plain', fp: 'OLD', at: Date.now(), host: 'Desktop PC', folder: 'Projects' }]);
  t.V.watchFn(v);
  assert.ok(/An older copy is on this device/.test(rowsHtml(t)) && /↻/.test(rowsHtml(t)));
  // fetching: the row says how far
  t.V.pulls.k00000002 = { state: 'coming', pct: 42 };
  t.V.watchFn(v);
  assert.ok(/Coming · 42%/.test(rowsHtml(t)));
  t.reg.close();
  assert.ok(t.V.calls.some(function (c) { return c[0] === 'stop' && c[1] === 'widget'; }));
});
test('filters, subfolders, search and sorting', async function () {
  var store = {};
  store['cade-drive-prefs'] = JSON.stringify({ kind: 'image' });
  var t = load(store);
  t.reg.open(); await tick();
  t.V.watchFn(driveView());
  assert.deepStrictEqual(names(t), ['photo.jpg'], 'images only (folders hidden while filtering)');
  assert.ok(/1 file · .* <span>\(of 2\)<\/span>/.test(t.pg.el('.dv-sum').innerHTML));
  t.reg.close();
  t = load({ 'cade-drive-prefs': JSON.stringify({ deep: true, sort: 'size', desc: true }) });
  t.reg.open(); await tick();
  t.V.watchFn(driveView());
  assert.deepStrictEqual(names(t), ['photo.jpg', 'readme.md', 'top.txt'], 'everything below, biggest first');
  assert.ok(/<small class="dv-where">docs<\/small>/.test(rowsHtml(t)), 'with the folder it’s in');
  t.reg.close();
  t = load({ 'cade-drive-prefs': JSON.stringify({ when: 'week' }) });
  t.reg.open(); await tick();
  t.V.watchFn(driveView());
  assert.deepStrictEqual(names(t), ['top.txt'], 'changed in the past week (at the top level)');
  t.reg.close();
  t = load({ 'cade-drive-prefs': JSON.stringify({ scope: 'all' }) });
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
  var t = load({});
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
  var t = load({});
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
test('this computer’s own drive: listed first, its files offer Download · Copy straight away (no Get), all count as here', async function () {
  var t = load({});
  t.reg.open(); await tick();
  var v = driveView();
  v.drives[0].mine = true; v.drives[0].host = 'This PC';
  t.V.watchFn(v);
  var top = t.pg.el('.dv-top').innerHTML, html = rowsHtml(t);
  assert.ok(/on this computer, shared with your other devices/.test(top) && />shared</.test(top));
  assert.ok(/data-act="lsave"/.test(html) && /data-act="lcopy"/.test(html));
  assert.ok(!/data-act="get"/.test(html) && !/data-act="unhold"/.test(html), 'nothing to fetch or remove: it’s here');
  t.reg.close();
  t = load({ 'cade-drive-prefs': JSON.stringify({ here: true }) });
  t.reg.open(); await tick();
  t.V.watchFn(v);
  assert.deepStrictEqual(names(t), ['photo.jpg', 'readme.md', 'top.txt'], '“On this device” keeps them all');
  t.reg.close();
});
test('a drive that needs your OK, or is offline, says why and turns Get / Upload off', async function () {
  var t = load({});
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
