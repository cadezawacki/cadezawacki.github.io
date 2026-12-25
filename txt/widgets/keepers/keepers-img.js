/* The pictures made for the stories, wherever one exists: covers, people (painted, and
 * graphic for the chat), things, and the photographs and postcards. They are image files
 * under img/, listed in img/index.json (tools/keepers-images/build.py writes both). Anything
 * without a file yet is drawn as before (keepers-art*.js, keepers-pics.js), so the files
 * can arrive one at a time.
 * Plain browser script (UMD), registers window.__KeepersImg:
 *   load(base)     → Promise, never rejected: reads <base>img/index.json once (none is the same as empty)
 *   has(key)       → whether key has a file; keys are the list's file names without .png:
 *                    'ambry/cover', 'ambry/people/ida', 'ambry/avatars/ida-graphic', 'ambry/things/glove',
 *                    'ambry/pictures/photo', 'shared/avatars/stranger-graphic'
 *   pick(keys)     → the first of keys that has a file, or null
 *   url(key)       → its address, or null
 *   tag(key, size, cls, alt) → an <img> filling a size × size square, or '' when key has no file;
 *                    alt is the drawing (html, or a function making it) for if the picture won't load
 *   failed(img)    → when one of these <img> won't load: the drawing to put in its place ('' for
 *                    none; null when it isn't ours); the key counts as having no file until online
 *   data(key)      → the file as a data: address, once warm(key) has fetched it; else null
 *   warm(key)      → Promise of data(key) (null when it can't be had)
 *   warmAll(prefix, ms) → Promise, settled within ms: warms every key that starts with prefix
 *   cover(s), person(s, id), avatar(s, id), thing(s, id), picture(s, id) → keys
 *   thingNow(s, id, looks, test) → the key of a thing's picture as it is now: the first of its looks
 *                    (the world's states, best first: 'open', 'lit', 'empty' …) with a picture
 *                    (<story>/things/<id>_<look>), else of its variants (<id>-<variant>) the one whose
 *                    condition holds (test: the game's conditions, as for a room), else its own, unless
 *                    that has a condition too and it doesn't hold (it was painted as it is at first);
 *                    null when none of them will do
 *   moment(s, keys) → the picture of a moment in the story, the first of keys ('things/<id>_inside' …,
 *                    without the story) that has a file, or null
 *   views(s, id)   → a thing's other views that have files, to look at closely: one of them
 *                    (_single), a part of it (_single_<part>), its inside, unwrapped, the back of a
 *                    picture: [{ key, v }]
 *   scene(s, room, test, drawn) → the key of a room's picture as things stand now (test: the
 *                    game's conditions; a variant's is in the list's when), or null. drawn: the
 *                    game can draw this room itself; then it is null, too, while the room is
 *                    changed in a way that has not been painted yet (the list's miss)
 *   closeup(s, id, test) → the key of a thing's picture from close to (<story>/closeups/<id>, or a variant
 *                    of it, as for a room), or null: it has none, or none now (its own condition)
 *   plate(s, what)  → an <img>, three to two, of a chapter as it opens ('chapter-0' is the prologue) or of
 *                    the ending that was chosen ('end-<choice>'), or '' when that has no picture
 *   offline.status(story) → Promise<{ story, total, have, mb, busy }>: its own pictures on this device
 *   offline.get(story, onProgress(have, total)) → Promise<{ total, have, failed, stopped }>
 *   offline.stop(story), offline.remove(story) → Promise
 *   offline.soon(story)  fetches the rest of a story's pictures in the background, once
 * The data: addresses are for drawings that embed a picture (an svg shown as an image
 * can't fetch anything itself): the photographs, and what the image editor opens.
 * Kept on this device: every picture shown is kept by the service worker (sw.js) in a cache
 * of its own, which an update of the app leaves alone (an address names one version of a
 * picture, so a copy never goes stale); the list is kept there too, so that with no
 * connection the pictures still show. A story's whole set can be fetched at once. */
(function (root) {
  'use strict';

  var KEY = /^[a-z0-9_-]+(\/[a-z0-9_-]+){0,2}$/, FILE = /^[a-z0-9_\/-]+\.(webp|png|jpg)\?[0-9a-f]{6,16}$/;
  var files = {}, bytes = {}, when = {}, miss = {}, base = '', loadP = null, datas = {}, warming = {};
  var rev = {}, bad = {}, alts = {};   // address → key; pictures that would not load; the drawings in their place
  var CACHE = 'cade-keepers-img-v1';   // must match sw.js

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  // { files: { key: 'key.webp?hash' }, bytes: { key: n }, when: { key: 'condition' }, miss: the same } → the entries
  // that look right; anything else is left out
  function use(j) {
    var f = {}, n = {}, w = {}, m = {}, ok = j && typeof j === 'object', src = ok && j.files && typeof j.files === 'object' ? j.files : {};
    var sz = ok && j.bytes && typeof j.bytes === 'object' ? j.bytes : {}, wh = ok && j.when && typeof j.when === 'object' ? j.when : {}, ms = ok && j.miss && typeof j.miss === 'object' ? j.miss : {};
    Object.keys(src).forEach(function (k) {
      if (!KEY.test(k) || typeof src[k] !== 'string' || !FILE.test(src[k])) return;
      f[k] = src[k];
      if (typeof sz[k] === 'number' && sz[k] >= 0 && sz[k] < 5e7) n[k] = sz[k];
    });
    // conditions in their own order (see scene): only for pictures there are
    Object.keys(wh).forEach(function (k) { if (own(f, k) && typeof wh[k] === 'string' && wh[k].length < 200) w[k] = wh[k].trim(); });
    Object.keys(ms).forEach(function (k) { if (KEY.test(k) && !own(f, k) && typeof ms[k] === 'string' && ms[k].length < 200) m[k] = ms[k].trim(); });
    files = f; bytes = n; when = w; miss = m; rev = {}; bad = {};
    return f;
  }
  // A room's picture: '<story>/scenes/<room>', or one of its variants ('<room>-night', '<room>-lamp' …),
  // each shown while its condition holds (test(condition) → true or false: the game's own
  // conditions). Of the variants that hold, the one with more to its condition wins, then the
  // first listed; with none, the room's own picture. → a key, or null when the room has none.
  function scene(s, room, test, drawn) { return shown(s + '/scenes/' + room, test, drawn); }
  function closeup(s, id, test) {
    var head = s + '/closeups/' + id;
    return own(when, head) && !(test && test(when[head])) ? null : shown(head, test);
  }
  function shown(head, test, drawn) {
    var best = has(head) ? head : null, score = -1, view = function (k) { return k.indexOf(head + '-') === 0 && /^[a-z]+$/.test(k.slice(head.length + 1)); };
    // in SCENES.txt's order (index.json keeps it), so a tie goes to the variant listed first
    Object.keys(when).forEach(function (k) {
      if (!view(k) || !has(k)) return;
      var n = when[k].split(/\s+/).length;
      if (n > score && test && test(when[k])) { best = k; score = n; }
    });
    // changed since, with no painting of that yet: a drawing of it is truer
    if (best && drawn && test) Object.keys(miss).forEach(function (k) { if (view(k) && miss[k].split(/\s+/).length > score && test(miss[k])) best = null; });
    return best;
  }
  function load(b, fetchFn) {
    if (loadP) return loadP;
    base = String(b || '');
    var F = fetchFn || (root && root.fetch && root.fetch.bind(root));
    if (!F) { use(null); return (loadP = Promise.resolve(files)); }
    var url = base + 'img/index.json', fresh = false;
    var json = function (r) { if (!r || !r.ok) throw new Error('HTTP ' + (r && r.status)); return r.json(); };
    // fresh from the network when there is one (a new picture shows on the next visit), kept for
    // when there is none; else the copy kept on this device, else whatever the browser has
    loadP = F(url, { cache: 'no-store' }).then(function (r) {
      var copy = r && r.ok && r.clone ? r.clone() : null;
      return json(r).then(function (j) {
        fresh = true;
        if (copy) store().then(function (c) { return c.put(abs(url), copy); }).then(null, function () { /* not kept */ });
        return j;
      });
    }).then(null, function () { return kept(url).then(json); }).then(null, function () { return F(url).then(json); })
      .then(use, function () { return use(null); })
      .then(function (f) { if (fresh) sweep(); return f; });
    return loadP;
  }
  function has(k) { return own(files, k) && !bad[k]; }
  var LOOK = /^[a-z]+(_[a-z]+)*$/, MOMENT = /^(things|pictures)\/[a-z0-9_]+$/;
  function thingNow(s, id, looks, test) {
    var head = s + '/things/' + id, ls = Array.isArray(looks) ? looks : [];
    for (var i = 0; i < ls.length; i++) if (typeof ls[i] === 'string' && LOOK.test(ls[i]) && has(head + '_' + ls[i])) return head + '_' + ls[i];
    var k = shown(head, test);
    return k === head && own(when, head) && !(test && test(when[head])) ? null : k;
  }
  function moment(s, keys) {
    var ks = Array.isArray(keys) ? keys : [];
    for (var i = 0; i < ks.length && i < 32; i++) if (typeof ks[i] === 'string' && MOMENT.test(ks[i]) && has(s + '/' + ks[i])) return s + '/' + ks[i];
    return null;
  }
  // the closer looks, in this order: one of them, its parts (_single_<part>), inside it, inside its
  // parts (_inside_<part>), unwrapped, the back of a part (<part>_back), the back of a photograph
  var PART = /^[a-z]+(_[a-z]+)*$/;
  function views(s, id) {
    var out = [], head = s + '/things/' + id + '_', parts = { single: [], inside: [], back: [] };
    Object.keys(files).forEach(function (k) {
      if (k.indexOf(head) !== 0 || !has(k)) return;
      var v = k.slice(head.length), m = /^(single|inside)_(.+)$/.exec(v), b = /^(.+)_back$/.exec(v);
      if (m && PART.test(m[2])) parts[m[1]].push({ key: k, v: v });
      else if (b && PART.test(b[1])) parts.back.push({ key: k, v: v });
    });
    var by = function (a, b) { return a.v < b.v ? -1 : a.v > b.v ? 1 : 0; };
    var add = function (v) { if (has(head + v)) out.push({ key: head + v, v: v }); };
    add('single'); out = out.concat(parts.single.sort(by));
    add('inside'); out = out.concat(parts.inside.sort(by));
    add('unwrapped'); out = out.concat(parts.back.sort(by));
    if (has(s + '/pictures/' + id + '_back')) out.push({ key: s + '/pictures/' + id + '_back', v: 'back' });
    return out;
  }
  function pick(keys) { for (var i = 0; i < keys.length; i++) if (keys[i] && has(keys[i])) return keys[i]; return null; }
  function url(k) { return has(k) ? base + 'img/' + files[k] : null; }
  // alt: the drawing (html, or a function that makes it) to put in its place if the picture won't load
  function tag(k, size, cls, alt) {
    var u = url(k);
    if (!u) return '';
    var s = Math.max(1, Math.round(+size || 40)), c = 'kp-img' + (cls ? ' ' + esc(cls) : '');
    rev[u] = k;
    if (alt != null) alts[k + '|' + s + '|' + c] = alt;
    return '<img class="' + c + '" src="' + esc(u) + '" width="' + s + '" height="' + s + '" alt="" decoding="async" draggable="false">';
  }
  function plate(s, what) {
    var k = s + '/moments/' + what, u = /^(chapter-\d+|end-[a-z0-9_]+)$/.test(what) ? url(k) : null;
    if (!u) return '';
    rev[u] = k;
    return '<img class="kp-img kp-moment" src="' + esc(u) + '" width="960" height="640" alt="" decoding="async" draggable="false">';
  }
  // a picture that would not load (no connection, and not on this device): drawn from now on,
  // and → the drawing to put in its place ('' when there is none), or null if it isn't one of ours
  function failed(el) {
    var src = el && el.getAttribute && el.getAttribute('src'), k = src && own(rev, src) ? rev[src] : null;
    if (!k) return null;
    bad[k] = 1;
    var a = alts[k + '|' + el.getAttribute('width') + '|' + el.getAttribute('class')];
    try { return String((typeof a === 'function' ? a() : a) || ''); } catch (e) { return ''; }
  }
  function data(k) { return has(k) && own(datas, k) ? datas[k] : null; }
  function warm(k) {
    if (!has(k)) return Promise.resolve(null);
    if (own(datas, k)) return Promise.resolve(datas[k]);
    if (warming[k]) return warming[k];
    var F = root && root.fetch, FR = root && root.FileReader, u = url(k);
    if (!F || !FR) return Promise.resolve(null);
    warming[k] = F.call(root, u).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); }).then(function (b) {
      return new Promise(function (ok, no) { var fr = new FR(); fr.onload = function () { ok(String(fr.result)); }; fr.onerror = no; fr.readAsDataURL(b); });
    }).then(function (d) {
      delete warming[k];
      if (!/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(d)) return null;
      datas[k] = d;
      return d;
    }, function () { delete warming[k]; return null; });
    return warming[k];
  }
  function warmAll(prefix, ms) {
    var ks = Object.keys(files).filter(function (k) { return k.indexOf(prefix) === 0; });
    if (!ks.length) return Promise.resolve();
    var all = Promise.all(ks.map(warm));
    return Promise.race([all, new Promise(function (ok) { setTimeout(ok, ms || 4000); })]).then(function () { /* settled */ });
  }

  // ---------------------------------------------------------------- kept on this device
  function abs(u) { try { return new root.URL(u, root.location.href).href; } catch (e) { return u; } }
  function store() {
    try { if (root && root.caches) return Promise.resolve(root.caches.open(CACHE)); } catch (e) { /* fall through */ }
    return Promise.reject(new Error('no cache storage'));
  }
  function kept(u) { return store().then(function (c) { return c.match(abs(u)); }).then(function (r) { if (!r) throw new Error('not kept'); return r; }); }
  // copies of pictures the list no longer names (a picture made again) go
  function sweep() {
    var want = {}, dir = abs(base + 'img/');
    want[abs(base + 'img/index.json')] = 1;
    Object.keys(files).forEach(function (k) { want[abs(url(k))] = 1; });
    store().then(function (c) {
      return c.keys().then(function (rs) { rs.forEach(function (q) { if (q.url.indexOf(dir) === 0 && !want[q.url]) c['delete'](q); }); });
    }).then(null, function () { /* ignore */ });
  }
  // what a story needs: its own pictures, the shared ones, and every cover (the library).
  // Only its own are counted: the rest come along with whichever story is fetched first.
  function setOf(story) {
    if (!KEY.test(story) || story === 'shared') return [];
    return Object.keys(files).filter(function (k) { return k.indexOf(story + '/') === 0 || k.indexOf('shared/') === 0 || /^[a-z0-9_-]+\/cover$/.test(k); });
  }
  function ownOf(story) { return setOf(story).filter(function (k) { return k.indexOf(story + '/') === 0 && k !== story + '/cover'; }); }
  function haveOf(keys) {   // → Promise<{ total, have, missing }>
    return store().then(function (c) { return c.keys(); }).then(function (rs) {
      var got = {}; rs.forEach(function (q) { got[q.url] = 1; });
      var missing = keys.filter(function (k) { return !got[abs(url(k))]; });
      return { total: keys.length, have: keys.length - missing.length, missing: missing };
    });
  }
  function mbOf(keys) { var n = 0; keys.forEach(function (k) { n += bytes[k] || 0; }); return Math.max(n ? 0.1 : 0, Math.round(n / 1e5) / 10); }
  var jobs = {};
  function status(story) {
    var keys = ownOf(story), out = function (h) { return { story: story, total: keys.length, have: h ? h.have : 0, mb: mbOf(keys), busy: !!jobs[story] }; };
    if (!keys.length) return Promise.resolve(out(null));
    return haveOf(keys).then(out, function () { var o = out(null); o.unavailable = true; return o; });
  }
  // fetch what is missing, four at a time, straight into the cache (past the service worker)
  function get(story, onProgress) {
    if (jobs[story]) return jobs[story].done;
    var job = jobs[story] = { stop: false, done: null }, F = root && root.fetch;
    var tell = function (a, b) { try { if (onProgress) onProgress(a, b); } catch (e) { /* ignore */ } };
    var mine = {};
    ownOf(story).forEach(function (k) { mine[k] = 1; });
    job.done = (F ? haveOf(setOf(story)) : Promise.reject(new Error('no fetch'))).then(function (h) {
      var total = 0, have = 0, failed = 0, q = [];
      Object.keys(mine).forEach(function (k) { total++; if (h.missing.indexOf(k) < 0) have++; });
      h.missing.forEach(function (k) { if (mine[k]) q.push(k); else q.unshift(k); });   // the few shared ones first
      tell(have, total);
      return store().then(function (c) {
        function next() {
          if (job.stop || !q.length) return Promise.resolve();
          var k = q.shift(), u = url(k);
          return F.call(root, u, { cache: 'no-store' }).then(function (r) {
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return c.put(abs(u), r);
          }).then(function () { if (mine[k]) have++; }, function () { failed++; }).then(function () { tell(have, total); return next(); });
        }
        return Promise.all([next(), next(), next(), next()]).then(function () { return { total: total, have: have, failed: failed, stopped: job.stop }; });
      });
    });
    var fin = function () { if (jobs[story] === job) delete jobs[story]; };
    job.done.then(fin, fin);
    return job.done;
  }
  function stop(story) { if (jobs[story]) jobs[story].stop = true; }
  // its own pictures go (not the covers, nor what the stories share)
  function remove(story) {
    stop(story);
    var keys = ownOf(story);
    return store().then(function (c) { return Promise.all(keys.map(function (k) { return c['delete'](abs(url(k))); })); }).then(function () { /* done */ });
  }
  // the rest of a story's pictures, quietly, when it is opened with a connection to spare
  var soonDone = {};
  function soon(story) {
    if (soonDone[story] || !setOf(story).length) return;
    var nav = root && root.navigator, cn = nav && nav.connection;
    if ((nav && nav.onLine === false) || (cn && cn.saveData)) return;
    soonDone[story] = true;
    setTimeout(function () { get(story).then(null, function () { soonDone[story] = false; }); }, 4000);
  }

  // with a connection again, every picture is worth another try
  if (root && typeof root.addEventListener === 'function') root.addEventListener('online', function () { bad = {}; });

  var api = {
    load: load, has: has, pick: pick, url: url, tag: tag, failed: failed, data: data, warm: warm, warmAll: warmAll,
    cover: function (s) { return s + '/cover'; },
    person: function (s, id) { return s + '/people/' + id; },
    avatar: function (s, id) { return s + '/avatars/' + id + '-graphic'; },
    thing: function (s, id) { return s + '/things/' + id; },
    picture: function (s, id) { return s + '/pictures/' + id; },
    thingNow: thingNow, moment: moment, views: views,
    scene: scene, closeup: closeup, plate: plate,
    offline: { status: status, get: get, stop: stop, remove: remove, soon: soon, CACHE: CACHE },
    // for tests: start over with this index
    _reset: function (j, b) { loadP = null; datas = {}; warming = {}; jobs = {}; soonDone = {}; alts = {}; base = b == null ? '' : b; use(j); }
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.__KeepersImg = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null));
