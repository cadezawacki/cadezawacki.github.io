/* The Keepers of Forgotten Things: bringing a story's files to this device.
 *
 * A story is hundreds or thousands of small files (pictures, recordings, scripts), often fetched on a
 * phone on the move. Three things follow, and this file is where they are seen to:
 *   - A request can get lost: the phone changes cells or sleeps for a moment, and no answer ever comes,
 *     nor an error. One that has been silent for a while is dropped and asked again.
 *   - With no connection a download waits, and goes on by itself when there is one again. Only a file
 *     that can't be had from a server that does answer counts as failed.
 *   - Stop means stop: nothing it was waiting for holds it, and the next download starts afresh.
 * The app is on two addresses. On GitHub's, recordings come from GitLab's as well, which makes it
 * faster. Never the other way round: on GitLab's nothing may be asked of GitHub.
 * Plain browser script (UMD), registers window.__KeepersLoad:
 *   job(moved, quiet) → what a download belongs to: { stopped, stop(), loud() }; moved(n) is told of every
 *                    n bytes. quiet: nobody asked for it, so it brings one file at a time, and none while
 *                    somebody types, taps or scrolls; loud(): now somebody did ask
 *   still(job)     → Promise, once a quiet download may go on (at once for another)
 *   file(job, cache, url, look) → Promise, once url is in the cache. look: another download may have
 *                    brought it meanwhile, so the cache is asked first. Rejected when the job is stopped,
 *                    when there is no room (QuotaExceededError), or when it can't be had
 *   all(job, cache, urls, each(url), look(url)) → Promise<{ failed, full }>, a few at a time
 *   back(job)      → Promise<whether the server answers>, asked until it does (false: stopped)
 *   fetch(url, o)  → Promise<Response>, whole; like fetch, but rejected when nothing comes for a while,
 *                    and for an answer that isn't a good one */
(function (root) {
  'use strict';
  var SLOTS = 12, EACH = 4;     // requests at a time: of all downloads together, and of one list of files
  var TRIES = 4, ROW = 12;      // for one file; so many files in a row that can't be had, and the rest isn't asked for
  var T = { quiet: 15000, rest: 500, away: 10000, busy: 8000, store: 30000, probe: 8000, stale: 4000, twin: 60000, still: 1600 };   // ms

  // The second address, only when this is the first. Only for recordings: they are named after what is
  // in them, so a copy that is a version behind has the right one or none.
  var HERE = 'https://cadezawacki.github.io/', TWIN = 'https://cadezawacki-github-io-019f55.gitlab.io/';
  var two = !!(root && root.location && String(root.location.href).indexOf(HERE) === 0), lent = 0, off = 0, miss = 0;
  if (two) { SLOTS = 20; EACH = 8; }
  function twin(url) {
    if (!two || Date.now() < off || lent * 2 >= busy) return '';   // (the quicker of the two gets more to do)
    var u = new URL(url, root.location.href).href;
    return u.indexOf(HERE) === 0 && /\/vo\/\w+\/[0-9a-f]{10}\.mp3$/.test(u) ? TWIN + u.slice(HERE.length) : '';
  }
  function bring(j, url) {
    var u = twin(url);
    if (!u) return ask(j, url);
    lent++;
    return ask(j, u, { credentials: 'omit', referrerPolicy: 'no-referrer' }).then(function (r) {
      if (!/^audio\//.test(r.headers.get('content-type') || '')) throw err('not a recording');
      lent--; miss = 0;
      return r;
    }).catch(function (e) {
      lent--;
      if (j.stopped) throw e;
      off = Date.now() + (T.twin << Math.min(miss++, 5));   // it is left alone for a while
      return ask(j, url);
    });
  }

  function err(text, name) { var e = new Error(text); if (name) e.name = name; return e; }
  // storage can take its time, too, or never answer
  function within(p, ms) { return new Promise(function (ok, no) { var t = setTimeout(function () { no(err('no answer')); }, ms); p.then(function (v) { clearTimeout(t); ok(v); }, function (e) { clearTimeout(t); no(e); }); }); }

  // ---------------------------------------------------------------- a download
  function job(moved, quiet) {
    var j = { stopped: false, moved: moved || null, quiet: !!quiet, asks: [], naps: [] };
    j.loud = function () { j.quiet = false; j.naps.slice().forEach(function (wake) { wake(); }); };
    if (quiet) mind();
    j.over = new Promise(function (ok) {
      j.stop = function () {
        if (j.stopped) return;
        j.stopped = true;
        j.asks.slice().forEach(function (a) { a.drop(err('stopped')); });
        j.naps.slice().forEach(function (wake) { wake(); });
        line = line.filter(function (w) { if (w.job === j) w.go(false); return w.job !== j; });
        ok();
      };
    });
    return j;
  }
  var jobs = [];   // those with something under way (see wake)
  function under(j) { if (jobs.indexOf(j) < 0) jobs.push(j); }
  function idle(j) { if (!j.asks.length && !j.naps.length) jobs = jobs.filter(function (x) { return x !== j; }); }

  // ---------------------------------------------------------------- quietly
  // On a phone even one small file on its way in is felt under the fingers: a letter typed just then is
  // late. So what nobody asked for waits until the hands have been still for a moment.
  var touched = 0, minding = false;
  function mind() {
    if (minding || !root || !root.addEventListener) return;
    minding = true;
    ['pointerdown', 'pointermove', 'touchmove', 'scroll', 'wheel', 'keydown', 'input'].forEach(function (n) {
      root.addEventListener(n, function () { touched = Date.now(); }, { capture: true, passive: true });
    });
  }
  function still(j) {
    var ms = j.quiet && !j.stopped ? touched + T.still - Date.now() : 0;
    return ms > 0 ? nap(j, ms).then(function () { return still(j); }) : Promise.resolve();
  }

  // ---------------------------------------------------------------- taking turns
  var busy = 0, line = [], hold = 0, holdT = 0;   // hold: until then the server wants to be left alone
  function turn(j) { return new Promise(function (go) { line.push({ job: j, go: go }); next(); }); }
  function next() {
    var ms = hold - Date.now();
    if (ms > 0) { if (!holdT) holdT = setTimeout(function () { holdT = 0; next(); }, ms); return; }
    while (busy < SLOTS && line.length) { busy++; line.shift().go(true); }
  }
  function leave() { busy--; next(); }

  // ---------------------------------------------------------------- one request
  function ask(j, url, o) {
    return new Promise(function (ok, no) {
      var ctl = root.AbortController ? new root.AbortController() : null, t = 0, over = false, me = { at: 0, drop: null }, opt = { cache: 'no-store' };
      Object.keys(o || {}).forEach(function (k) { opt[k] = o[k]; });
      if (ctl) opt.signal = ctl.signal;
      var end = function (e, r) {
        if (over) return;
        over = true; clearTimeout(t);
        j.asks.splice(j.asks.indexOf(me), 1); idle(j);
        if (!e) { ok(r); return; }
        if (ctl) try { ctl.abort(); } catch (x) { /* it is over */ }
        no(e);
      };
      var beat = function () { me.at = Date.now(); clearTimeout(t); if (!over) t = setTimeout(function () { end(err('no answer')); }, T.quiet); };
      me.drop = end;
      j.asks.push(me); under(j); beat();
      root.fetch(url, opt).then(function (r) {
        beat();
        if (!r.ok) {
          var e = err('HTTP ' + r.status);
          e.status = r.status; e.after = +(r.headers && r.headers.get && r.headers.get('retry-after')) || 0;
          throw e;
        }
        return opt.method === 'HEAD' ? r : whole(r, function (n) { beat(); if (j.moved && !over) j.moved(n); });
      }).then(function (r) { end(null, r); }, function (e) { end(e || err('no answer')); });
    });
  }
  // The answer, read to its end: what is stored is a file that is all here, and nothing is left waiting in memory.
  function whole(r, moved) {
    var make = function (b) {
      var h = {};
      if (r.headers && r.headers.forEach) r.headers.forEach(function (v, k) { if (!/^(content-(encoding|length)|transfer-encoding)$/i.test(k)) h[k] = v; });
      return new Response(b, { status: 200, headers: h });
    };
    if (!r.body || !r.body.getReader) return r.arrayBuffer().then(function (b) { moved(b.byteLength); return make(b); });
    var rd = r.body.getReader(), parts = [], n = 0;
    return (function more() {
      return rd.read().then(function (x) {
        if (!x.done) { parts.push(x.value); n += x.value.length; moved(x.value.length); return more(); }
        var b = new Uint8Array(n), at = 0;
        parts.forEach(function (p) { b.set(p, at); at += p.length; });
        return make(b);
      });
    })();
  }

  // ---------------------------------------------------------------- when it doesn't come
  function nap(j, ms) {
    return new Promise(function (ok) {
      var wake = function () { clearTimeout(t); var i = j.naps.indexOf(wake); if (i >= 0) j.naps.splice(i, 1); idle(j); ok(); }, t = setTimeout(wake, ms);
      if (j.stopped) wake(); else { j.naps.push(wake); under(j); }
    });
  }
  // A connection again, or the app in sight again: what was asked before that is probably lost.
  function wake() {
    var old = Date.now() - T.stale;
    jobs.slice().forEach(function (j) {
      j.asks.slice().forEach(function (a) { if (a.at < old) a.drop(err('no answer')); });
      j.naps.slice().forEach(function (w) { w(); });
    });
  }
  if (root && root.addEventListener) root.addEventListener('online', wake);
  if (root && root.document && root.document.addEventListener) root.document.addEventListener('visibilitychange', function () { if (root.document.visibilityState === 'visible') wake(); });
  // Does the site answer at all? (with whatever it is; those who ask meanwhile share the answer)
  var probe = null;
  function up() {
    if (probe) return probe;
    var j = job(), yes = function () { return true; };
    var p = within(ask(j, String(root.location.href).replace(/[^\/]*([?#].*)?$/, ''), { method: 'HEAD' }), T.probe).then(yes, function (e) { return !!e.status; });
    p.then(function () { probe = null; j.stop(); });
    return (probe = p);
  }
  function back(j) {
    if (j.stopped) return Promise.resolve(false);
    return up().then(function (yes) { return j.stopped ? false : yes || nap(j, T.away).then(function () { return back(j); }); });
  }

  // ---------------------------------------------------------------- files
  var flying = {};   // address → settled once whoever fetches it now is done with it, one way or the other
  function file(j, cache, url, look) {
    var tries = 0;
    function sorry(e) {
      if (j.stopped) throw err('stopped');
      if (e.name === 'QuotaExceededError') throw e;
      if (e.status === 429) { hold = Math.max(hold, Date.now() + (Math.min(60, e.after) * 1000 || T.busy)); return again(); }   // (too many, too fast)
      if (e.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 425) throw e;
      if (++tries < TRIES) return nap(j, T.rest << (tries - 1)).then(again);
      return up().then(function (yes) {
        if (yes) throw e;
        tries = 0;
        return back(j).then(again);
      });
    }
    function again() {
      if (j.stopped) return Promise.reject(err('stopped'));
      if (flying[url]) { look = true; return flying[url].then(again); }
      var land;
      flying[url] = new Promise(function (ok) { land = function () { delete flying[url]; ok(); }; });
      return turn(j).then(function (go) {
        if (!go) throw err('stopped');
        return (look ? within(cache.match(url), T.store) : Promise.resolve()).then(function (hit) {
          return hit ? null : bring(j, url).then(function (r) { return within(Promise.resolve(cache.put(url, r)), T.store); });
        }).then(leave, function (e) { leave(); throw e; });
      }).then(land, function (e) { land(); return sorry(e); });
    }
    return again();
  }
  function all(j, cache, urls, each, look) {
    var q = urls.slice(), failed = 0, row = 0, full = false, at = 0, end = null, done = new Promise(function (ok) { end = ok; });
    var over = function () { return j.stopped || full || row >= ROW || !q.length; };
    var worker = function () { return over() ? Promise.resolve() : j.quiet ? still(j).then(take) : take(); };
    var take = function () {
      if (over()) return Promise.resolve();
      var u = q.shift();
      return file(j, cache, u, !!look && look(u)).then(function () {
        row = 0;
        if (!j.stopped && each) each(u);
      }, function (e) {
        if (j.stopped) return;
        failed++; row++;
        if (e && e.name === 'QuotaExceededError') full = true;
      }).then(worker);
    };
    var more = function (n) { while (n--) { at++; worker().then(function () { if (!--at) end(); }); } }, loud = j.loud;
    if (j.quiet) j.loud = function () { var was = j.quiet; loud(); if (was) more(EACH - 1); };
    more(j.quiet ? 1 : EACH);
    return Promise.race([done, j.over]).then(function () { return { failed: failed, full: full }; });
  }

  var api = { job: job, still: still, file: file, all: all, back: back, fetch: function (url, o) { return ask(job(), url, o); }, _t: T, _wake: wake };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.__KeepersLoad = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null));
