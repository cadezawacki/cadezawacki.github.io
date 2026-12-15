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
 *   tag(key, size, cls) → an <img> filling a size × size square, or '' when key has no file
 *   data(key)      → the file as a data: address, once warm(key) has fetched it; else null
 *   warm(key)      → Promise of data(key) (null when it can't be had)
 *   warmAll(prefix, ms) → Promise, settled within ms: warms every key that starts with prefix
 *   cover(s), person(s, id), avatar(s, id), thing(s, id), picture(s, id) → keys
 * The data: addresses are for drawings that embed a picture (an svg shown as an image
 * can't fetch anything itself): the photographs, and what the image editor opens. */
(function (root) {
  'use strict';

  var KEY = /^[a-z0-9_-]+(\/[a-z0-9_-]+){0,2}$/, FILE = /^[a-z0-9_\/-]+\.(webp|png|jpg)\?[0-9a-f]{6,16}$/;
  var files = {}, base = '', loadP = null, datas = {}, warming = {};

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  // { files: { key: 'key.webp?hash' } } → the entries that look right; anything else is left out
  function use(j) {
    var f = {}, src = j && typeof j === 'object' && j.files && typeof j.files === 'object' ? j.files : {};
    Object.keys(src).forEach(function (k) { if (KEY.test(k) && typeof src[k] === 'string' && FILE.test(src[k])) f[k] = src[k]; });
    files = f;
    return f;
  }
  function load(b, fetchFn) {
    if (loadP) return loadP;
    base = String(b || '');
    var F = fetchFn || (root && root.fetch && root.fetch.bind(root));
    if (!F) { use(null); return (loadP = Promise.resolve(files)); }
    var url = base + 'img/index.json';
    var json = function (r) { if (!r || !r.ok) throw new Error('HTTP ' + (r && r.status)); return r.json(); };
    // fresh from the network when there is one (a new picture shows on the next visit), else this device's copy
    loadP = F(url, { cache: 'no-store' }).then(json).then(null, function () { return F(url).then(json); })
      .then(use, function () { return use(null); });
    return loadP;
  }
  function has(k) { return own(files, k); }
  function pick(keys) { for (var i = 0; i < keys.length; i++) if (keys[i] && has(keys[i])) return keys[i]; return null; }
  function url(k) { return has(k) ? base + 'img/' + files[k] : null; }
  function tag(k, size, cls) {
    var u = url(k);
    if (!u) return '';
    var s = Math.max(1, Math.round(+size || 40));
    return '<img class="kp-img' + (cls ? ' ' + esc(cls) : '') + '" src="' + esc(u) + '" width="' + s + '" height="' + s + '" alt="" decoding="async" draggable="false">';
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

  var api = {
    load: load, has: has, pick: pick, url: url, tag: tag, data: data, warm: warm, warmAll: warmAll,
    cover: function (s) { return s + '/cover'; },
    person: function (s, id) { return s + '/people/' + id; },
    avatar: function (s, id) { return s + '/avatars/' + id + '-graphic'; },
    thing: function (s, id) { return s + '/things/' + id; },
    picture: function (s, id) { return s + '/pictures/' + id; },
    // for tests: start over with this index
    _reset: function (j, b) { loadP = null; datas = {}; warming = {}; base = b == null ? '' : b; use(j); }
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.__KeepersImg = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null));
