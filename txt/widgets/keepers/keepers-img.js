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
 *   hands(d, mins, box) → an <svg> to lay over a picture with a clock in it: the hands of its dial, at mins (minutes
 *                    past midnight), or '' without either. d says where the dial is in the picture (below);
 *                    box ([x, y, w, h], in the picture's own units) when only that part of it is shown
 *   turn(svg, d, mins) → moves the hands of such an <svg> on to mins
 *   plate(s, what)  → an <img>, three to two, of a chapter as it opens ('chapter-0' is the prologue) or of
 *                    the ending that was chosen ('end-<choice>'), or '' when that has no picture
 *   offline.mb(story)     how much its own pictures weigh, at once (null: the list isn't there yet)
 *   offline.status(story) → Promise<{ story, total, have, mb, busy }>: its own pictures on this device
 *   offline.get(story, onProgress(have, total, n)) → Promise<{ total, have, failed, stopped, full }>; n: the bytes
 *                    that came since the last call. Asked for again while it runs, it is the same download, and
 *                    both are told how far it is; after a stop it is a new one (see keepers-load.js)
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
  var PATIENCE = 2000, patience = PATIENCE;   // ms

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  // { files: { key: 'key.webp?hash' }, bytes: { key: n }, when: { key: 'condition' }, miss: the same } → the entries
  // that look right; anything else is left out
  function use(j, later) {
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
    files = f; bytes = n; when = w; miss = m;
    if (!later) { rev = {}; bad = {}; }   // (what is on screen was drawn with these)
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
    var F = fetchFn || (Load() && Load().fetch) || (root && root.fetch && root.fetch.bind(root));
    if (!F) { use(null); return (loadP = Promise.resolve(files)); }
    var url = base + 'img/index.json', there = false, timer = 0;
    var json = function (r) { if (!r || !r.ok) throw new Error('HTTP ' + (r && r.status)); return r.json(); };
    // fresh from the network when there is one (a new picture shows on the next visit), kept for
    // when there is none; else the copy kept on this device, else whatever the browser has.
    // A network that takes its time isn't waited for where there is a copy: its list is taken when it comes.
    loadP = new Promise(function (ok) {
      var take = function (j, fresh) {
        clearTimeout(timer);
        if (there && !fresh) return;
        use(j, there); there = true;
        if (fresh) sweep();
        ok(files);
      };
      var copy = function () { return Promise.race([kept(url), new Promise(function (ok2, no) { setTimeout(no, 3 * patience, new Error('no answer')); })]).then(json).then(function (j) { take(j); }); };
      timer = setTimeout(function () { copy().then(null, function () { /* none here */ }); }, patience);
      F(url, { cache: 'no-store' }).then(function (r) {
        var c2 = r && r.ok && r.clone ? r.clone() : null;
        return json(r).then(function (j) {
          if (c2) store().then(function (c) { return c.put(abs(url), c2); }).then(null, function () { /* not kept */ });
          take(j, true);
        });
      }).then(null, function () { return there ? null : copy(); })
        .then(null, function () { return F(url).then(json).then(function (j) { take(j); }); })
        .then(null, function () { clearTimeout(timer); if (!there) { loadP = null; ok(use(null)); } });   // (the next one to ask tries again)
    });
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
    var s = Math.max(1, Math.round(+size || 40)), c = 'kp-img' + (cls ? ' ' + esc(cls) : '') + (cls === 'kp-img-face' && s <= 64 && /\/people\//.test(k) ? ' is-near' : '');   // (a photo shown small is taken closer: keepers.css)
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
  // ---------------------------------------------------------------- the hands of painted clocks
  // A dial is painted without hands, and the game puts them on. d, in the picture's own units:
  //   w, h: the size of the picture (960 × 640, or 480 × 480 for a thing);  c: [x, y] the middle of the dial
  //   up, side: [dx, dy] from there to the XII, and to the III (on the left, on a dial seen from behind); or
  //   n: { 12: [x, y], 1: … } where the painted numbers stand: the hands point at those, and one that would point
  //      between two that are not there (beyond the edge of the picture) is left out
  //   look: 'iron', 'cherry' (cut out of red wood), or 'shadow' (seen through the glass);  fat, long: how many times as wide and as long they are;
  //   marks: what to put on a dial that was painted bare: 'strokes', twelve of them, or 'roman', the numbers
  //   face: [color in the middle, color at the edge] of a dial that was painted with hands, at another hour: it is painted over first
  var HAND = {
    h: 'M-.03 .16L-.036-.33Q-.12-.39-.09-.47Q-.06-.53 0-.66Q.06-.53 .09-.47Q.12-.39 .036-.33L.03 .16Z',
    m: 'M-.02 .2L-.032 0L-.024-.62Q-.054-.72 0-.97Q.054-.72 .024-.62L.032 0L.02 .2Q0 .23-.02 .2Z'
  };
  var INK = { iron: ['#261a12', 0.94, 0], cherry: ['#8a2b22', 0.96, 0], shadow: ['#5d4838', 0.62, 1] }, soft = 0;
  var ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'], WIDE = { I: 0.055, V: 0.125, X: 0.125 };
  function n3(v) { return String(Math.round(v * 1000) / 1000); }
  // from the middle of the dial to where a hand points at part t of its round, or null: there is no telling
  function toward(d, t) {
    var a = t * 2 * Math.PI;
    if (!d.n) return [Math.sin(a) * d.side[0] + Math.cos(a) * d.up[0], Math.sin(a) * d.side[1] + Math.cos(a) * d.up[1]];
    var h = t * 12, i = Math.floor(h + 1e-9), f = Math.max(0, h - i), p = d.n[i % 12 || 12], q = d.n[(i + 1) % 12 || 12];
    if (!p || (!q && f > 1e-6)) return null;
    if (f <= 1e-6) return [p[0] - d.c[0], p[1] - d.c[1]];
    var pa = Math.atan2(p[1] - d.c[1], p[0] - d.c[0]), qa = Math.atan2(q[1] - d.c[1], q[0] - d.c[0]), da = qa - pa;
    if (da > Math.PI) da -= 2 * Math.PI; else if (da < -Math.PI) da += 2 * Math.PI;
    var pr = Math.hypot(p[0] - d.c[0], p[1] - d.c[1]), qr = Math.hypot(q[0] - d.c[0], q[1] - d.c[1]), r = pr + (qr - pr) * f, w = pa + da * f;
    return [Math.cos(w) * r, Math.sin(w) * r];
  }
  // the matrix that lays a hand (drawn pointing up, one unit to the XII) on the dial
  function lay(d, t, fat, long) {
    var a = toward(d, t), b, k = fat || 1, l = long || 1;
    if (!a) return null;
    if (d.n) b = [-a[1], a[0]]; else b = toward(d, t + 0.25);
    return 'matrix(' + [b[0] * k, b[1] * k, -a[0] * l, -a[1] * l, d.c[0], d.c[1]].map(n3).join(',') + ')';
  }
  function turns(d, mins) {
    var m = ((mins % 720) + 720) % 720;
    return { h: lay(d, m / 720, d.fat, d.long), m: lay(d, (m % 60) / 60, d.fat, d.long) };
  }
  function hands(d, mins, box) {
    if (!d || !d.c || typeof mins !== 'number' || !isFinite(mins)) return '';
    var t = turns(d, mins), lk = INK[d.look] || INK.iron, id = 'kpd' + (++soft), b = box || [0, 0, d.w, d.h], marks = '';
    var one = function (k) { return '<g class="kp-dial-' + k + '" style="' + (t[k] ? 'transform:' + t[k] : 'display:none') + '"><path d="' + HAND[k] + '"/></g>'; };
    if (d.marks && !d.n) {
      for (var i = 0; i < 12; i++) marks += d.marks === 'roman' ? number(i) : '<path d="M0-1V-' + (i % 3 ? '.9' : '.82') + '" stroke-width="' + (i % 3 ? '.026' : '.05') + '" transform="rotate(' + i * 30 + ')"/>';
      marks = '<g fill="none" stroke="' + lk[0] + '" opacity=".78" transform="' + lay(d, 0, 1) + '">' + marks + '</g>';
    }
    if (d.face && !d.n) marks = '<radialGradient id="' + id + 'f"><stop offset=".4" stop-color="' + d.face[0] + '"/><stop offset="1" stop-color="' + d.face[1] + '"/></radialGradient><circle class="kp-dial-f" r=".98" fill="url(#' + id + 'f)" transform="' + lay(d, 0, 1) + '"/>' + marks;
    return '<svg class="kp-dial" viewBox="' + b.map(n3).join(' ') + '" preserveAspectRatio="xMidYMid ' + (d.w === d.h || box ? 'meet' : 'slice') + '" aria-hidden="true" focusable="false">' +
      (lk[2] ? '<filter id="' + id + '" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.7"/></filter>' : '') + marks +
      '<g fill="' + lk[0] + '" opacity="' + lk[1] + '"' + (lk[2] ? ' filter="url(#' + id + ')"' : '') + '>' + one('h') + one('m') +
      '<circle r=".07" transform="' + (d.n ? 'translate(' + d.c.map(n3).join(',') + ') scale(' + n3(reach(d)) + ')' : lay(d, 0, 1)) + '"/></g></svg>';
  }
  // one of the numbers, upright in its place, in strokes
  function number(i) {
    var s = ROMAN[i], w = 0, p = '', a = i * Math.PI / 6;
    s.split('').forEach(function (c) { w += WIDE[c]; });
    w /= -2;
    s.split('').forEach(function (c) {
      var x = w + WIDE[c] / 2, l = n3(x - 0.045) + ' ', r = n3(x + 0.045) + ' ';
      p += c === 'I' ? 'M' + n3(x) + '-.1V.1' : c === 'V' ? 'M' + l + '-.1L' + n3(x) + ' .1L' + r + '-.1' : 'M' + l + '-.1L' + r + '.1M' + r + '-.1L' + l + '.1';
      w += WIDE[c];
    });
    return '<path d="' + p + '" stroke-width=".034" transform="translate(' + n3(Math.sin(a) * 0.9) + ',' + n3(-Math.cos(a) * 0.9) + ')"/>';
  }
  function reach(d) { var ks = Object.keys(d.n), r = 0; ks.forEach(function (k) { r += Math.hypot(d.n[k][0] - d.c[0], d.n[k][1] - d.c[1]); }); return ks.length ? r / ks.length : 1; }
  function turn(svg, d, mins) {
    var t = turns(d, mins);
    ['h', 'm'].forEach(function (k) {
      var g = svg.querySelector('.kp-dial-' + k); if (!g) return;
      g.style.display = t[k] ? '' : 'none';
      if (t[k]) g.style.transform = t[k];
    });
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
  function Load() { return root && root.__KeepersLoad; }
  function abs(u) { try { return new root.URL(u, root.location.href).href; } catch (e) { return u; } }
  function store() {
    try { if (root && root.caches) return Promise.resolve(root.caches.open(CACHE)); } catch (e) { /* fall through */ }
    return Promise.reject(new Error('no cache storage'));
  }
  function kept(u) { return store().then(function (c) { return c.match(abs(u)); }).then(function (r) { if (!r) throw new Error('not kept'); return r; }); }
  // copies of pictures the list no longer names (a picture made again) go
  function sweep() {
    var want = {}, dir = abs(base + 'img/');
    want[dir + 'index.json'] = 1;
    Object.keys(files).forEach(function (k) { want[dir + files[k]] = 1; });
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
  // → Promise<{ 'ambry/cover.webp?hash': 1 }>: what is in the cache. Those who ask in the same breath
  // (the list of all stories does) share one look; the next one to ask gets a new one.
  var looking = null;
  function names() {
    if (looking) return looking;
    var dir = abs(base + 'img/');
    looking = store().then(function (c) { return c.keys(); }).then(function (rs) {
      var got = {};
      rs.forEach(function (q) { var u = q.url; if (u.indexOf(dir) === 0) got[u.slice(dir.length)] = 1; });
      return got;
    });
    Promise.resolve().then(function () { looking = null; });
    return looking;
  }
  function haveOf(keys) {   // → Promise<{ total, have, missing }>
    return names().then(function (got) {
      var missing = keys.filter(function (k) { return !got[files[k]]; });
      return { total: keys.length, have: keys.length - missing.length, missing: missing };
    });
  }
  function listed() { for (var k in files) return true; return false; }
  function mbOf(keys) { var n = 0; keys.forEach(function (k) { n += bytes[k] || 0; }); return Math.max(n ? 0.1 : 0, Math.round(n / 1e5) / 10); }
  var jobs = {};
  function status(story) {
    var keys = ownOf(story), out = function (h) { return { story: story, total: keys.length, have: h ? h.have : 0, mb: mbOf(keys), busy: !!jobs[story] }; };
    var no = function () { var o = out(null); o.unavailable = true; return o; };
    if (!keys.length) return Promise.resolve(listed() ? out(null) : no());
    return haveOf(keys).then(out, no);
  }
  // fetch what is missing straight into the cache (past the service worker)
  function get(story, onProgress, quiet) {
    var at = jobs[story];
    if (at) {   // (begun quietly when the story was opened, say)
      if (!quiet) at.job.loud();
      if (onProgress) { at.tell.push(onProgress); try { onProgress(at.have, at.total, 0); } catch (e) { /* ignore */ } }
      return at.done;
    }
    var L = Load(), own = {}, keys = ownOf(story);
    at = jobs[story] = { have: 0, total: keys.length, tell: onProgress ? [onProgress] : [], job: null, done: null };
    var tell = function (n) { at.tell.forEach(function (f) { try { f(at.have, at.total, n); } catch (e) { /* ignore */ } }); };
    var job = at.job = L.job(tell, quiet), out = function (r) { var o = { total: at.total, have: at.have, failed: r.failed, stopped: job.stopped }; if (r.full) o.full = true; return o; };
    keys.forEach(function (k) { own[abs(base + 'img/' + files[k])] = 1; });
    at.done = Promise.race([L.still(job).then(function () { return listed() ? haveOf(setOf(story)) : Promise.reject(new Error('no list')); }).then(function (h) {
      var q = h.missing.map(function (k) { return abs(base + 'img/' + files[k]); }), mine = q.filter(function (u) { return own[u]; });
      at.have = at.total - mine.length;
      tell(0);
      return store().then(function (c) {   // (the few shared ones first)
        return L.all(job, c, q.filter(function (u) { return !own[u]; }).concat(mine), function (u) { if (own[u]) { at.have++; tell(0); } }, function (u) { return !own[u]; });
      });
    }), job.over.then(function () { return { failed: 0 }; })]).then(out);
    var fin = function () { if (jobs[story] === at) delete jobs[story]; };
    at.done.then(fin, fin);
    return at.done;
  }
  function stop(story) { var at = jobs[story]; if (at) { delete jobs[story]; at.job.stop(); } }
  // its own pictures go (not the covers, nor what the stories share; and one that two stories show, because
  // the one is set in the other's rooms, stays while the other has more of its own here than that)
  function remove(story) {
    stop(story);
    var dir = abs(base + 'img/'), mine = {}, other = {};
    ownOf(story).forEach(function (k) { mine[files[k]] = 1; });
    Object.keys(files).forEach(function (k) { var s = k.slice(0, k.indexOf('/')); if (s !== story && mine[files[k]]) (other[s] = other[s] || []).push(files[k]); });
    return Promise.all([store(), names()]).then(function (r) {
      Object.keys(other).forEach(function (s) {
        if (ownOf(s).some(function (k) { return r[1][files[k]] && !mine[files[k]]; })) other[s].forEach(function (f) { delete mine[f]; });
      });
      return Promise.all(Object.keys(mine).map(function (f) { return r[0]['delete'](dir + f); }));
    }).then(function () { /* done */ });
  }
  // the rest of a story's pictures, quietly, once it has been open for a little while with a connection to
  // spare: one at a time, and none while one types or taps (keepers-load.js, job)
  var soonDone = {};
  function soon(story) {
    if (soonDone[story] || !setOf(story).length) return;
    var nav = root && root.navigator, cn = nav && nav.connection;
    if ((nav && nav.onLine === false) || (cn && cn.saveData)) return;
    soonDone[story] = true;
    setTimeout(function () { get(story, null, true).then(null, function () { soonDone[story] = false; }); }, 12000);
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
    scene: scene, closeup: closeup, plate: plate, hands: hands, turn: turn,
    offline: { mb: function (s) { return listed() ? mbOf(ownOf(s)) : null; }, status: status, get: get, stop: stop, remove: remove, soon: soon, CACHE: CACHE },
    // for tests: start over with this index (ms: how long a slow network is waited for)
    _reset: function (j, b, ms) { patience = ms || PATIENCE; loadP = null; datas = {}; warming = {}; jobs = {}; soonDone = {}; alts = {}; base = b == null ? '' : b; use(j); }
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.__KeepersImg = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null));
