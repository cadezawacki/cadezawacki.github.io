/* Checks for how a story's files are fetched (keepers-load.js), on a line that loses things.
 * Run: node keepers-load.test.js */
'use strict';
var assert = require('assert');
var f = require.resolve('./keepers-load.js');
function wait(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
// A page of its own: net(url, opts, n) answers a request (n: how often that address was asked for before)
function page(net, at) {
  var on = {}, n = {}, box = new Map(), w = { location: { href: at || 'https://h/a/txt.html?x=/y' }, AbortController: AbortController, asked: [], open: 0, most: 0, box: box, on: on };
  w.addEventListener = function (e, g) { on[e] = g; };
  w.document = { visibilityState: 'visible', addEventListener: w.addEventListener };
  w.fetch = function (u, o) {
    w.asked.push((o.method || 'GET') + ' ' + u); w.open++; w.most = Math.max(w.most, w.open);
    var k = (o.method || '') + u, p = net(u, o, n[k] = (n[k] || 0) + 1);
    var gone = new Promise(function (ok, no) { o.signal.addEventListener('abort', function () { no(Object.assign(new Error('aborted'), { name: 'AbortError' })); }); });
    p = Promise.race([p, gone]); p.then(function () { w.open--; }, function () { w.open--; });
    return p;
  };
  w.cache = { match: function (u) { return Promise.resolve(box.get(u)); }, put: function (u, r) { if (w.full) return Promise.reject(Object.assign(new Error('full'), { name: 'QuotaExceededError' })); return r.arrayBuffer().then(function (b) { box.set(u, b.byteLength); }); } };
  var was = global.window; global.window = w; delete require.cache[f];
  try { w.L = require(f); } finally { global.window = was; }
  Object.assign(w.L._t, { quiet: 60, rest: 5, away: 60, busy: 40, probe: 60, stale: 15 });
  return w;
}
var never = function () { return new Promise(function () { /* no answer */ }); }, fine = function (s) { return Promise.resolve(new Response(s || 'abc')); }, off = function () { return Promise.reject(new TypeError('Load failed')); };
function names(n) { var a = []; for (var i = 0; i < n; i++) a.push('f' + i); return a; }
var HUB = 'https://cadezawacki.github.io/', LAB = 'https://cadezawacki-github-io-019f55.gitlab.io/';
function clips(base, n) { return names(n).map(function (x, i) { return base + 'txt/widgets/keepers/vo/snip/' + (1e9 + i).toString(16).padStart(10, '0') + '.mp3'; }); }
var sound = function () { return Promise.resolve(new Response('abc', { headers: { 'content-type': 'audio/mp3' } })); };
function to(w, base) { return w.asked.filter(function (x) { return x.indexOf(' ' + base) > 0; }).length; }
var tests = {
  'on GitHub recordings come from GitLab, too, and are kept under their own address': function () {
    var w = page(function () { return wait(2).then(sound); }, HUB + 'txt.html'), l = clips(HUB, 60), pics = [HUB + 'txt/widgets/keepers/img/a/b.webp'];
    return w.L.all(w.L.job(), w.cache, l.concat(pics)).then(function (r) {
      assert.deepStrictEqual(r, { failed: 0, full: false }); assert.deepStrictEqual(Array.from(w.box.keys()).sort(), l.concat(pics).sort());
      assert.ok(to(w, LAB) >= 20 && to(w, HUB) >= 20, to(w, LAB) + ' and ' + to(w, HUB)); assert.strictEqual(w.asked.length, 61);
      assert.ok(!w.asked.some(function (x) { return x.indexOf(LAB) > 0 && !/\.mp3$/.test(x); }), 'only recordings');
    });
  },
  'on GitLab nothing is ever asked of GitHub': function () {
    var w = page(function (u, o, n) { return n === 1 ? off() : sound(); }, LAB + 'txt.html');
    return w.L.all(w.L.job(), w.cache, clips(LAB, 30)).then(function (r) { assert.deepStrictEqual(r, { failed: 0, full: false }); assert.strictEqual(to(w, LAB), w.asked.length); });
  },
  'GitLab gone, busy, silent or with a page instead: everything comes from GitHub': function () {
    return Promise.all([off, never, function () { return Promise.resolve(new Response('', { status: 429 })); }, function () { return Promise.resolve(new Response('<p>', { headers: { 'content-type': 'text/html' } })); }].map(function (bad) {
      var w = page(function (u) { return u.indexOf(LAB) ? sound() : bad(); }, HUB + 'txt.html');
      return w.L.all(w.L.job(), w.cache, clips(HUB, 60)).then(function (r) { assert.deepStrictEqual(r, { failed: 0, full: false }); assert.strictEqual(w.box.size, 60); assert.ok(to(w, LAB) < 9, 'left alone after that: ' + to(w, LAB)); });
    }));
  },
  'everything comes, a few at a time, and is told of': function () {
    var w = page(function () { return wait(2).then(function () { return fine(); }); }), bytes = 0, got = [], j = w.L.job(function (n) { bytes += n; });
    return w.L.all(j, w.cache, names(40), function (u) { got.push(u); }).then(function (r) {
      assert.deepStrictEqual(r, { failed: 0, full: false });
      assert.strictEqual(got.length, 40); assert.strictEqual(w.box.size, 40); assert.strictEqual(bytes, 120);
      assert.ok(w.most <= 4, 'at once: ' + w.most);
    });
  },
  'what nobody asked for comes one at a time, and waits while somebody types': function () {
    var w = page(function () { return wait(4).then(function () { return fine(); }); }), j = w.L.job(null, true), got = 0;
    w.L._t.still = 60;
    var done = w.L.all(j, w.cache, names(30), function () { got++; });
    return (function some() { return got > 2 ? Promise.resolve() : wait(2).then(some); })().then(function () {
      assert.ok(got < 30 && w.most === 1, 'quietly: ' + got + ' so far, ' + w.most + ' at once');
      w.on.keydown(); var had = got, n = 0, keys = setInterval(function () { w.on.input(); n++; }, 10);
      return wait(120).then(function () { clearInterval(keys); assert.ok(n > 5 && got <= had + 1, 'nothing while one types: ' + (got - had)); });
    }).then(function () { return done; }).then(function (r) {
      assert.deepStrictEqual(r, { failed: 0, full: false }); assert.strictEqual(got, 30); assert.strictEqual(w.most, 1);
    });
  },
  'asked for after all, it goes on at full speed, whatever one does': function () {
    var w = page(function () { return wait(3).then(function () { return fine(); }); }), j = w.L.job(null, true), got = 0;
    w.L._t.still = 1e6;
    w.on.pointerdown();
    var done = w.L.all(j, w.cache, names(30), function () { got++; });
    return wait(30).then(function () { assert.strictEqual(got, 0); j.loud(); j.loud(); return done; }).then(function (r) {
      assert.deepStrictEqual(r, { failed: 0, full: false }); assert.strictEqual(got, 30); assert.ok(w.most > 2 && w.most <= 4, 'at once: ' + w.most);
    });
  },
  'a quiet one can be stopped while it waits': function () {
    var w = page(function () { return fine(); }), j = w.L.job(null, true);
    w.L._t.still = 1e6; w.on.pointerdown();
    var done = w.L.all(j, w.cache, names(5));
    return wait(10).then(function () { j.stop(); return done; }).then(function () { assert.strictEqual(w.box.size, 0); });
  },
  'five stories at once share twelve requests': function () {
    var w = page(function () { return wait(3).then(function () { return fine(); }); });
    return Promise.all([1, 2, 3, 4, 5].map(function (s) { return w.L.all(w.L.job(), w.cache, names(20).map(function (x) { return s + x; })); })).then(function () {
      assert.strictEqual(w.box.size, 100); assert.ok(w.most > 6 && w.most <= 12, 'at once: ' + w.most);
    });
  },
  'a request that is never answered is asked again': function () {
    var w = page(function (u, o, n) { return /f[1-4]$/.test(u) && n === 1 ? never() : fine(); });
    return w.L.all(w.L.job(), w.cache, names(9)).then(function (r) { assert.deepStrictEqual(r, { failed: 0, full: false }); assert.strictEqual(w.box.size, 9); assert.strictEqual(w.open, 0); });
  },
  'so is one that stops half way': function () {
    var w = page(function (u, o, n) { return n > 1 ? fine() : Promise.resolve(new Response(new ReadableStream({ start: function (c) { c.enqueue(new Uint8Array(2)); } }))); });
    return w.L.file(w.L.job(), w.cache, 'x').then(function () { assert.strictEqual(w.box.get('x'), 3, 'nothing of the half one is kept'); });
  },
  'a slow one that keeps coming is left alone': function () {
    var w = page(function () { var n = 0; return Promise.resolve(new Response(new ReadableStream({ pull: function (c) { return wait(30).then(function () { if (n++ < 6) c.enqueue(new Uint8Array(5)); else c.close(); }); } }))); });
    return w.L.file(w.L.job(), w.cache, 'x').then(function () { assert.strictEqual(w.box.get('x'), 30); assert.strictEqual(w.asked.length, 1); });
  },
  'without a connection it waits, and goes on by itself': function () {
    var up = false, w = page(function () { return up ? fine() : off(); }), done = false, j = w.L.job();
    var p = w.L.all(j, w.cache, names(6)).then(function (r) { done = true; return r; });
    return wait(250).then(function () {
      assert.ok(!done); up = true; w.on.online();
      return p;
    }).then(function (r) { assert.deepStrictEqual(r, { failed: 0, full: false }); assert.strictEqual(w.box.size, 6); });
  },
  'in sight again, what was asked before that is asked anew at once': function () {
    var w = page(function (u, o, n) { return n === 1 ? never() : fine(); }), t = Date.now(); w.L._t.quiet = 5000;
    var p = w.L.file(w.L.job(), w.cache, 'x');
    return wait(150).then(function () { w.on.visibilitychange(); return p; }).then(function () { assert.ok(Date.now() - t < 1000); });
  },
  'a file that can’t be had fails, and holds nothing up': function () {
    var w = page(function (u) { return u === 'f2' ? off() : u === 'f3' ? Promise.resolve(new Response('', { status: 404 })) : fine(); });
    return w.L.all(w.L.job(), w.cache, names(8)).then(function (r) {
      assert.deepStrictEqual(r, { failed: 2, full: false }); assert.strictEqual(w.box.size, 6);
      assert.strictEqual(w.asked.filter(function (x) { return x === 'GET f2'; }).length, 4); assert.strictEqual(w.asked.filter(function (x) { return x === 'GET f3'; }).length, 1);
      assert.ok(w.asked.indexOf('HEAD https://h/a/') > 0, 'the server is asked whether it is there');
    });
  },
  'nothing but failures: the rest isn’t asked for': function () {
    var w = page(function () { return Promise.resolve(new Response('', { status: 404 })); });
    return w.L.all(w.L.job(), w.cache, names(500)).then(function (r) { assert.ok(r.failed >= 12 && r.failed < 20, 'failed: ' + r.failed); });
  },
  'a server that is asked too much is left alone for a while': function () {
    var w = page(function (u, o, n) { return n === 1 && /f[2-5]$/.test(u) ? Promise.resolve(new Response('', { status: 429 })) : fine(); }), t = Date.now();
    return w.L.all(w.L.job(), w.cache, names(12)).then(function (r) { assert.deepStrictEqual(r, { failed: 0, full: false }); assert.strictEqual(w.box.size, 12); assert.ok(Date.now() - t >= 38); });
  },
  'Stop lets go of everything, and the next one starts afresh': function () {
    var dead = true, w = page(function () { return dead ? never() : fine(); }), j = w.L.job(), t = Date.now(); w.L._t.quiet = 5000;
    var p = w.L.all(j, w.cache, names(30));
    return wait(10).then(function () { j.stop(); j.stop(); return p; }).then(function () {
      assert.ok(Date.now() - t < 500); assert.strictEqual(w.open, 0); assert.strictEqual(w.asked.length, 4);
      dead = false;
      return w.L.all(w.L.job(), w.cache, names(30));
    }).then(function (r) { assert.deepStrictEqual(r, { failed: 0, full: false }); assert.strictEqual(w.box.size, 30); });
  },
  'a file two stories need is fetched once; one of them stopped, the other goes on': function () {
    var w = page(function () { return wait(20).then(function () { return fine(); }); }), a = w.L.job(), b = w.L.job(), look = function () { return true; };
    var p = w.L.all(a, w.cache, names(4), null, look), q = w.L.all(b, w.cache, names(4), null, look);
    return Promise.all([p, q]).then(function () {
      assert.strictEqual(w.asked.length, 4);
      w.box.clear(); w.asked.length = 0; a = w.L.job();
      p = w.L.all(a, w.cache, names(4), null, look); q = w.L.all(w.L.job(), w.cache, names(4), null, look);
      return wait(5);
    }).then(function () { a.stop(); return q; }).then(function (r) { assert.deepStrictEqual(r, { failed: 0, full: false }); assert.strictEqual(w.box.size, 4); });
  },
  'no room: said so, and at once': function () {
    var w = page(function () { return fine(); }); w.full = true;
    return w.L.all(w.L.job(), w.cache, names(100)).then(function (r) { assert.ok(r.full && r.failed <= 4); });
  },
  'like fetch: whole, with its headers, and rejected for a bad answer': function () {
    var w = page(function (u) { return Promise.resolve(u === 'no' ? new Response('', { status: 503 }) : new Response('{"a":1}', { headers: { 'Content-Type': 'application/json', ETag: 'x', 'Content-Length': '7' } })); });
    return w.L.fetch('x').then(function (r) { assert.strictEqual(r.headers.get('etag'), 'x'); assert.strictEqual(r.headers.get('content-length'), null); return r.json(); })
      .then(function (j) { assert.strictEqual(j.a, 1); return w.L.fetch('no').then(function () { assert.fail(); }, function (e) { assert.strictEqual(e.status, 503); }); });
  }
};
var passed = 0, failed = 0;
Promise.all(Object.keys(tests).map(function (k) {
  return Promise.resolve().then(tests[k]).then(function () { passed++; }, function (e) { failed++; console.error('FAIL ' + k + '\n' + (e.stack || e)); });
})).then(function () { console.log((failed ? 'FAILED ' : 'ok - ') + passed + ' passed' + (failed ? ', ' + failed + ' failed' : '')); process.exit(failed ? 1 : 0); });
