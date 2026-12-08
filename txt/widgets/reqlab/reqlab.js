/* Request Lab for Cade.txt — a small API client in a panel.
 *
 * Edit a request (method, URL with {{variables}}, a params table kept in sync
 * with the URL, headers, a body — none / JSON / form-urlencoded / multipart /
 * raw — and auth helpers: Bearer, Basic, API key in a header or the query),
 * send it with fetch (timeout + cancel) and read the response: a pastel status
 * chip, time, size, headers, and the body as a collapsible JSON tree with
 * search, pretty or raw text, an HTML preview in a sandboxed iframe or an
 * image. Copy or save the body, or insert the response / the request into the
 * note as a fenced code block.
 *
 * Browsers only let a page read another site's response when that site allows
 * it (CORS), and they drop some headers (Host, Cookie, Sec-*…). A failed fetch
 * with no status is explained in plain words with what to do next; there is
 * deliberately no proxy.
 *
 * Collections (named folders of saved requests) and environments (sets of
 * variables, one active per device) follow the account through
 * Cade.syncedBlob('reqlab'). Core sync is whole-blob last-write-wins, so this
 * module merges: every collection, request and environment carries an edit
 * time (u, ms) and the newest copy of each wins; deletions leave a tombstone
 * (gone[id] = ms) so they don't come back. A local shadow copy catches edits a
 * remote copy overwrote while the widget wasn't loaded. Variables marked
 * "secret" keep their value on this device only (Cade.store) — the synced copy
 * holds the name and an empty value, and inserting a request into a note
 * leaves them as {{name}}. The last ~100 sends are kept on this device only
 * (Cade.idbStore).
 *
 * Import a cURL command (quotes, -H, -d, --data-raw, --json, -u, -X, -F, -G,
 * multiline backslashes, $VARS → {{VARS}}) or a fetch() snippet; copy a
 * request as cURL, fetch() or Python requests code; import / export a
 * collection as JSON (this widget's format, or the common "v2.1 collection"
 * JSON other API clients export).
 *
 * Blob shape (v1):
 *   { v: 1,
 *     cols: [ { id, n: name, u } ],
 *     reqs: [ { id, n, c: collection id, u, m: method, url, p: params, h: headers,
 *               b: { m: mode, t: text, ct: raw type, f: form rows, mp: parts },
 *               a: { t: type, tk, us, pw, k, v, in }, x: { to: timeout s, cr: 1 } } ],
 *     envs: [ { id, n, u, v: [ [name, value, secret?1:0] ] } ],
 *     gone: { <id>: ms } }
 *   Rows are [key, value] or [key, value, 0] when switched off; a param written
 *   without "=" has value null.
 *
 * The Model below is DOM-free and unit-tested by reqlab.test.js.
 */
(function () {
  'use strict';

  // =========================================================================
  // Pure model — no DOM, no Cade.
  // =========================================================================
  var Model = (function () {
    var METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];
    var MODES = ['none', 'json', 'form', 'multipart', 'raw'];
    var AUTHS = ['none', 'bearer', 'basic', 'apikey'];
    var LIM = {
      url: 8000, key: 400, val: 8000, rows: 100, name: 120, body: 400000, syncBody: 16000,
      blob: 180000, hist: 100, histBody: 8000, envs: 50, vars: 200, cols: 100, reqs: 500, gone: 2000,
    };
    var GONE_KEEP = 180 * 864e5;
    var ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
    var hasOwn = Object.prototype.hasOwnProperty;

    function own(o, k) { return o != null && hasOwn.call(o, k); }
    function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function str(v, max) {
      if (v == null || typeof v === 'object' || typeof v === 'function') return '';
      v = String(v);
      return max && v.length > max ? v.slice(0, max) : v;
    }
    function line1(v, max) { return str(v, max).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim(); }
    function pick(o, a, b) { return own(o, a) && o[a] !== undefined ? o[a] : o[b]; }
    function ts(v) { v = typeof v === 'number' || typeof v === 'string' ? Math.floor(+v) : 0; return v > 0 && isFinite(v) ? v : 0; }
    function clampInt(v, lo, hi, def) {
      if (typeof v !== 'number' && typeof v !== 'string') return def;
      v = Math.floor(+v);
      return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def;
    }
    function dict() { return Object.create(null); }
    function lc(s) { return String(s).toLowerCase(); }
    function byName(a, b) {
      var x = lc(a.name), y = lc(b.name);
      return x < y ? -1 : x > y ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    }
    function newId(prefix, rand) {
      rand = rand || Math.random;
      return (prefix || 'x') + Date.now().toString(36) + Math.floor(rand() * 1679616).toString(36);
    }

    // ---- UTF-8 + base64 (no btoa / Buffer, so it runs the same in node) ---------------
    function utf8(s) {
      var out = [];
      for (var i = 0; i < s.length; i++) {
        var c = s.charCodeAt(i);
        if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
          var d = s.charCodeAt(i + 1);
          if (d >= 0xdc00 && d <= 0xdfff) { c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00); i++; }
        }
        if (c < 0x80) out.push(c);
        else if (c < 0x800) out.push(0xc0 | c >> 6, 0x80 | c & 63);
        else if (c < 0x10000) out.push(0xe0 | c >> 12, 0x80 | c >> 6 & 63, 0x80 | c & 63);
        else out.push(0xf0 | c >> 18, 0x80 | c >> 12 & 63, 0x80 | c >> 6 & 63, 0x80 | c & 63);
      }
      return out;
    }
    function utf8Len(s) {
      var n = 0;
      for (var i = 0; i < s.length; i++) {
        var c = s.charCodeAt(i);
        if (c < 0x80) n += 1;
        else if (c < 0x800) n += 2;
        else if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) { n += 4; i++; }
        else n += 3;
      }
      return n;
    }
    // Bytes → string; null when they aren't valid UTF-8.
    function fromUtf8(b) {
      var s = '', i = 0;
      while (i < b.length) {
        var c = b[i++], n = 0, cp;
        if (c < 0x80) { s += String.fromCharCode(c); continue; }
        if (c >= 0xc2 && c < 0xe0) { n = 1; cp = c & 31; }
        else if (c >= 0xe0 && c < 0xf0) { n = 2; cp = c & 15; }
        else if (c >= 0xf0 && c < 0xf5) { n = 3; cp = c & 7; }
        else return null;
        if (i + n > b.length) return null;
        for (var j = 0; j < n; j++) { var x = b[i++]; if ((x & 0xc0) !== 0x80) return null; cp = cp << 6 | x & 63; }
        if (cp >= 0x10000) { cp -= 0x10000; s += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 1023)); }
        else s += String.fromCharCode(cp);
      }
      return s;
    }
    var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    function b64(s) {
      var b = utf8(s), out = '';
      for (var i = 0; i < b.length; i += 3) {
        var n = b[i] << 16 | (b[i + 1] || 0) << 8 | (b[i + 2] || 0);
        out += B64.charAt(n >> 18 & 63) + B64.charAt(n >> 12 & 63) +
          (i + 1 < b.length ? B64.charAt(n >> 6 & 63) : '=') + (i + 2 < b.length ? B64.charAt(n & 63) : '=');
      }
      return out;
    }
    function unb64(s) {
      s = String(s).replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
      if (!/^[A-Za-z0-9+/]*$/.test(s) || s.length % 4 === 1) return null;
      var bytes = [], acc = 0, bits = 0;
      for (var i = 0; i < s.length; i++) {
        acc = acc << 6 | B64.indexOf(s.charAt(i)); bits += 6;
        if (bits >= 8) { bits -= 8; bytes.push(acc >> bits & 255); }
      }
      return fromUtf8(bytes);
    }
    function isLatin1(s) { return !/[^\u0000-ÿ]/.test(s); }

    // ---- rows (params, headers, form fields) --------------------------------------------
    // { k, v, on } — params may also carry eq: false ("?flag" written without "=").
    function normKV(list, params) {
      var out = [];
      if (!Array.isArray(list)) return out;
      for (var i = 0; i < list.length && out.length < LIM.rows; i++) {
        var r = list[i], k, v, on = true, eq = true;
        if (Array.isArray(r)) {
          k = r[0]; v = r[1];
          if (r[2] === 0 || r[2] === false) on = false;
          if (params && r[1] === null) { eq = false; v = ''; }
        } else if (isObj(r)) {
          k = r.k; v = r.v;
          if (r.on === false) on = false;
          if (params && r.eq === false) eq = false;
        } else continue;
        k = str(k, LIM.key); v = str(v, LIM.val);
        if (!k && !v) continue;
        var row = { k: k, v: v, on: on };
        if (params && !eq && v === '') row.eq = false;
        out.push(row);
      }
      return out;
    }
    function serKV(list, params) {
      return list.filter(function (r) { return r.k || r.v; }).map(function (r) {
        var a = [r.k, params && r.eq === false && r.v === '' ? null : r.v];
        if (!r.on) a.push(0);
        return a;
      });
    }
    function cloneKV(list) {
      return list.map(function (r) { var c = { k: r.k, v: r.v, on: r.on }; if (r.eq === false) c.eq = false; return c; });
    }
    function normParts(list) {
      var out = [];
      if (!Array.isArray(list)) return out;
      for (var i = 0; i < list.length && out.length < LIM.rows; i++) {
        var r = list[i];
        if (!isObj(r)) continue;
        var file = r.file === true || (typeof r.f === 'string' && !own(r, 'v'));
        var p = { k: str(r.k, LIM.key), v: file ? '' : str(r.v, LIM.val), on: r.on !== false && r.off !== 1, file: file, fname: file ? line1(pick(r, 'fname', 'f'), 200) : '' };
        if (file && typeof r.fid === 'string' && ID_RE.test(r.fid)) p.fid = r.fid;
        if (!p.k && !p.v && !p.fname) continue;
        out.push(p);
      }
      return out;
    }
    function serParts(list) {
      return list.filter(function (p) { return p.k || p.v || p.fname; }).map(function (p) {
        var o = { k: p.k };
        if (p.file) o.f = p.fname || ''; else o.v = p.v;
        if (!p.on) o.off = 1;
        return o;
      });
    }

    // ---- requests -----------------------------------------------------------------------
    function blankReq() {
      return {
        method: 'GET', url: '', params: [], headers: [],
        body: { mode: 'none', text: '', ctype: 'text/plain', form: [], parts: [] },
        auth: { type: 'none', token: '', user: '', pass: '', key: '', value: '', in: 'header' },
        opt: { timeout: 30, cred: false },
      };
    }
    function normMethod(m) {
      m = line1(m, 20).toUpperCase();
      return /^[A-Z][A-Z0-9_-]*$/.test(m) ? m : 'GET';
    }
    // Accepts the in-memory shape ({ method, url, body: { mode … } }) and the
    // compact synced one ({ m, url, b: { m … } }).
    function normReq(r) {
      r = isObj(r) ? r : {};
      var q = blankReq();
      q.method = normMethod(pick(r, 'method', 'm'));
      q.url = str(r.url, LIM.url).replace(/[\r\n]+/g, '');
      q.params = normKV(pick(r, 'params', 'p'), true);
      q.headers = normKV(pick(r, 'headers', 'h'));
      var b = pick(r, 'body', 'b');
      if (isObj(b)) {
        var mode = str(pick(b, 'mode', 'm'));
        q.body.mode = MODES.indexOf(mode) >= 0 ? mode : 'none';
        q.body.text = str(pick(b, 'text', 't'), LIM.body);
        q.body.ctype = line1(pick(b, 'ctype', 'ct'), 120) || 'text/plain';
        q.body.form = normKV(pick(b, 'form', 'f'));
        q.body.parts = normParts(pick(b, 'parts', 'mp'));
      }
      var a = pick(r, 'auth', 'a');
      if (isObj(a)) {
        var t = str(pick(a, 'type', 't'));
        q.auth.type = AUTHS.indexOf(t) >= 0 ? t : 'none';
        q.auth.token = str(pick(a, 'token', 'tk'), 4000);
        q.auth.user = str(pick(a, 'user', 'us'), 400);
        q.auth.pass = str(pick(a, 'pass', 'pw'), 400);
        q.auth.key = str(pick(a, 'key', 'k'), 400);
        q.auth.value = str(pick(a, 'value', 'v'), 4000);
        q.auth.in = pick(a, 'in', 'in') === 'query' ? 'query' : 'header';
      }
      var x = pick(r, 'opt', 'x');
      if (isObj(x)) {
        q.opt.timeout = clampInt(pick(x, 'timeout', 'to'), 1, 600, 30);
        q.opt.cred = !!pick(x, 'cred', 'cr');
      }
      return q;
    }
    // The editable content in compact form (no id / name / edit time).
    function serContent(q) {
      var o = { m: q.method, url: q.url };
      if (q.params.length) o.p = serKV(q.params, true);
      if (q.headers.length) o.h = serKV(q.headers);
      var b = q.body;
      if (b.mode !== 'none' || b.text || b.form.length || b.parts.length) {
        var ob = { m: b.mode };
        if (b.text) ob.t = b.text;
        if (b.ctype && b.ctype !== 'text/plain') ob.ct = b.ctype;
        if (b.form.length) ob.f = serKV(b.form);
        if (b.parts.length) ob.mp = serParts(b.parts);
        o.b = ob;
      }
      var a = q.auth;
      if (a.type !== 'none' || a.token || a.user || a.pass || a.key || a.value) {
        var oa = { t: a.type };
        if (a.token) oa.tk = a.token;
        if (a.user) oa.us = a.user;
        if (a.pass) oa.pw = a.pass;
        if (a.key) oa.k = a.key;
        if (a.value) oa.v = a.value;
        if (a.in === 'query') oa.in = 'query';
        o.a = oa;
      }
      if (q.opt.timeout !== 30 || q.opt.cred) {
        o.x = {};
        if (q.opt.timeout !== 30) o.x.to = q.opt.timeout;
        if (q.opt.cred) o.x.cr = 1;
      }
      return o;
    }
    function contentKey(q) { return JSON.stringify(serContent(q)); }
    function cloneReq(q) {
      var c = normReq(JSON.parse(JSON.stringify(serContent(q))));
      // file picks live only in memory: keep their handles on a copy
      c.body.parts.forEach(function (p, i) { var o = q.body.parts[i]; if (p.file && o && o.fid) p.fid = o.fid; });
      return c;
    }
    function reqEqual(a, b) { return contentKey(a) === contentKey(b); }

    // ---- URL ↔ params ----------------------------------------------------------------------
    function splitUrl(url) {
      url = String(url || '');
      var h = url.indexOf('#'), hash = h >= 0 ? url.slice(h) : '', rest = h >= 0 ? url.slice(0, h) : url;
      var q = rest.indexOf('?');
      return { base: q >= 0 ? rest.slice(0, q) : rest, query: q >= 0 ? rest.slice(q + 1) : null, hash: hash };
    }
    // Rows exactly as written in the URL (no decoding: what you see is what is sent).
    function parseQuery(q) {
      var out = [];
      if (!q) return out;
      var parts = q.split('&');
      for (var i = 0; i < parts.length && out.length < LIM.rows; i++) {
        var s = parts[i];
        if (s === '') continue;
        var e = s.indexOf('=');
        if (e < 0) out.push({ k: s, v: '', on: true, eq: false });
        else out.push({ k: s.slice(0, e), v: s.slice(e + 1), on: true });
      }
      return out;
    }
    // Only escape what would break the query's structure.
    function escQ(s, key) {
      s = String(s).replace(/%(?![0-9A-Fa-f]{2})/g, '%25').replace(/&/g, '%26').replace(/#/g, '%23');
      return key ? s.replace(/=/g, '%3D') : s;
    }
    function buildQuery(params) {
      var out = [];
      for (var i = 0; i < params.length; i++) {
        var p = params[i];
        if (!p.on || (!p.k && !p.v)) continue;
        out.push(escQ(p.k, true) + (p.v === '' && p.eq === false ? '' : '=' + escQ(p.v)));
      }
      return out.join('&');
    }
    function urlWithParams(url, params) {
      var s = splitUrl(url), q = buildQuery(params);
      return s.base + (q ? '?' + q : '') + s.hash;
    }
    // New rows for an edited URL; switched-off rows keep their places, the
    // enabled slots are refilled in order by what the URL now says.
    function paramsFromUrl(url, old) {
      var parsed = parseQuery(splitUrl(url).query), out = [], pi = 0;
      (old || []).forEach(function (p) {
        if (!p.on) out.push(p);
        else if (pi < parsed.length) out.push(parsed[pi++]);
      });
      while (pi < parsed.length) out.push(parsed[pi++]);
      return out;
    }

    // ---- variables ------------------------------------------------------------------------
    var VAR_RE = /\{\{\s*([^{}]+?)\s*\}\}/g;
    var DYN = ['$timestamp', '$isoTimestamp', '$randomInt', '$uuid'];
    function findVars(s) {
      var out = [], seen = dict(), m;
      VAR_RE.lastIndex = 0;
      while ((m = VAR_RE.exec(String(s || '')))) if (!seen[m[1]]) { seen[m[1]] = 1; out.push(m[1]); }
      return out;
    }
    function reqVars(q) {
      var all = [q.url, q.auth.token, q.auth.user, q.auth.pass, q.auth.key, q.auth.value];
      q.headers.forEach(function (r) { if (r.on) all.push(r.k, r.v); });
      if (q.body.mode === 'json' || q.body.mode === 'raw') all.push(q.body.text);
      if (q.body.mode === 'form') q.body.form.forEach(function (r) { if (r.on) all.push(r.k, r.v); });
      if (q.body.mode === 'multipart') q.body.parts.forEach(function (r) { if (r.on) all.push(r.k, r.v); });
      return findVars(all.join('\n'));
    }
    function uuid(rand) {
      var h = '';
      for (var i = 0; i < 32; i++) {
        var n = Math.floor(rand() * 16);
        if (i === 12) n = 4;
        else if (i === 16) n = n & 3 | 8;
        h += n.toString(16);
      }
      return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
    }
    function dynVar(name, o) {
      var now = o.now || Date.now(), rand = o.rand || Math.random;
      switch (name) {
        case '$timestamp': return String(Math.floor(now / 1000));
        case '$isoTimestamp': return new Date(now).toISOString();
        case '$randomInt': return String(Math.floor(rand() * 1001));
        case '$uuid': case '$guid': return uuid(rand);
      }
      return null;
    }
    // {{name}} → value. o.keep: names left as written (secrets in shared text);
    // o.missing collects unknown names. Values may use other variables (4 deep).
    function subst(s, vars, o) {
      s = s == null ? '' : String(s);
      if (s.indexOf('{{') < 0) return s;
      o = o || {};
      vars = vars || {};
      function one(text, depth) {
        return text.replace(VAR_RE, function (all, name) {
          if (o.keep && own(o.keep, name)) return all;
          if (own(vars, name)) {
            var v = String(vars[name]);
            return depth < 4 && v.indexOf('{{') >= 0 ? one(v, depth + 1) : v;
          }
          var d = name.charAt(0) === '$' ? dynVar(name, o) : null;
          if (d != null) return d;
          if (o.missing) o.missing[name] = 1;
          return all;
        });
      }
      return one(s, 0);
    }

    // ---- environments + secrets -------------------------------------------------------------
    // env.vars: [{ k, v, secret }] — a secret's v is always '' here; its value
    // lives in the device-only map secrets[envId][name].
    function envVars(env, secrets) {
      var out = dict();
      if (!env) return out;
      var sec = secrets && own(secrets, env.id) && isObj(secrets[env.id]) ? secrets[env.id] : {};
      env.vars.forEach(function (r) {
        if (!r.k) return;
        out[r.k] = r.secret ? (own(sec, r.k) ? str(sec[r.k]) : '') : r.v;
      });
      return out;
    }
    function secretNames(env) {
      var out = dict();
      if (env) env.vars.forEach(function (r) { if (r.secret && r.k) out[r.k] = 1; });
      return out;
    }
    // The editor's rows (secret values included) → env.vars (secrets blanked) +
    // this device's secret map for that environment.
    function applyEnvRows(env, rows, secrets, now) {
      var vars = [], sec = {};
      (rows || []).forEach(function (r) {
        var k = line1(r.k, LIM.key), v = str(r.v, LIM.val);
        if (!k && !v) return;
        if (vars.length >= LIM.vars) return;
        if (r.secret) { vars.push({ k: k, v: '', secret: true }); if (k) sec[k] = v; }
        else vars.push({ k: k, v: v, secret: false });
      });
      env.vars = vars;
      env.u = now;
      if (secrets) { if (Object.keys(sec).length) secrets[env.id] = sec; else delete secrets[env.id]; }
      return env;
    }
    function envRows(env, secrets) {
      var sec = secrets && own(secrets, env.id) && isObj(secrets[env.id]) ? secrets[env.id] : {};
      return env.vars.map(function (r) { return { k: r.k, v: r.secret ? (own(sec, r.k) ? str(sec[r.k]) : '') : r.v, secret: r.secret }; });
    }
    // Another device marked a variable secret: keep the value this device had.
    function keepSecrets(before, after, secrets) {
      var moved = 0;
      after.envs.forEach(function (e) {
        var old = null;
        before.envs.forEach(function (x) { if (x.id === e.id) old = x; });
        if (!old) return;
        e.vars.forEach(function (r) {
          if (!r.secret || !r.k) return;
          var cur = secrets[e.id] && own(secrets[e.id], r.k) ? secrets[e.id][r.k] : '';
          if (cur) return;
          old.vars.forEach(function (o) {
            if (o.k === r.k && !o.secret && o.v) {
              if (!isObj(secrets[e.id])) secrets[e.id] = {};
              secrets[e.id][r.k] = o.v; moved++;
            }
          });
        });
      });
      return moved;
    }

    // ---- headers the browser won't set -------------------------------------------------------
    var FORBIDDEN = ['accept-charset', 'accept-encoding', 'access-control-request-headers', 'access-control-request-method',
      'connection', 'content-length', 'cookie', 'cookie2', 'date', 'dnt', 'expect', 'host', 'keep-alive', 'origin',
      'referer', 'set-cookie', 'te', 'trailer', 'transfer-encoding', 'upgrade', 'via', 'user-agent'];
    function forbiddenHeader(name) {
      var n = lc(String(name).trim());
      return FORBIDDEN.indexOf(n) >= 0 || n.indexOf('proxy-') === 0 || n.indexOf('sec-') === 0;
    }
    var TOKEN_RE = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
    function findHeader(list, name) {
      var n = lc(name);
      for (var i = 0; i < list.length; i++) if (lc(list[i][0]) === n) return i;
      return -1;
    }
    function setHeader(list, name, value) {
      var n = lc(name);
      for (var i = list.length - 1; i >= 0; i--) if (lc(list[i][0]) === n) list.splice(i, 1);
      list.push([name, value]);
    }

    // ---- build: template + variables → what is actually sent -------------------------------------
    function ensureScheme(url) {
      if (!url || /^[a-z][a-z0-9+.-]*:\/\//i.test(url) || url.indexOf('{{') === 0 || /^(data|about|blob|javascript|mailto):/i.test(url)) return url;
      if (url.indexOf('//') === 0) return 'https:' + url;
      var host = url.replace(/^\/+/, '');
      return (/^(localhost|127\.|\[::1\]|0\.0\.0\.0)/i.test(host) ? 'http://' : 'https://') + host;
    }
    function encForm(s) {
      return encodeURIComponent(s).replace(/%20/g, '+')
        .replace(/%7B%7B(.*?)%7D%7D/g, function (m, n) { try { return '{{' + decodeURIComponent(n.replace(/\+/g, ' ')) + '}}'; } catch (e) { return m; } });
    }
    function formEncode(fields) {
      return fields.map(function (f) { return encForm(f[0]) + '=' + encForm(f[1]); }).join('&');
    }
    function build(req, vars, o) {
      o = o || {};
      var miss = dict(), so = { keep: o.keep, missing: miss, now: o.now, rand: o.rand };
      var S = function (s) { return subst(s, vars, so); };
      var warnings = [], method = normMethod(req.method), headers = [], body = null, basic = null;
      var url = ensureScheme(S(String(req.url || '').trim()));
      req.headers.forEach(function (r) {
        if (!r.on) return;
        var k = S(r.k).trim();
        if (k) headers.push([k, S(r.v)]);
      });
      var a = req.auth;
      if (a.type === 'bearer') {
        var tok = S(a.token).trim();
        if (tok) setHeader(headers, 'Authorization', 'Bearer ' + tok);
      } else if (a.type === 'basic') {
        var us = S(a.user), pw = S(a.pass);
        if (us || pw) { basic = { user: us, pass: pw }; setHeader(headers, 'Authorization', 'Basic ' + b64(us + ':' + pw)); }
      } else if (a.type === 'apikey') {
        var ak = S(a.key).trim(), av = S(a.value);
        if (ak) {
          if (a.in === 'query') {
            var su = splitUrl(url), add = encForm(ak).replace(/\+/g, '%20') + '=' + encForm(av).replace(/\+/g, '%20');
            url = su.base + '?' + (su.query ? su.query + '&' : '') + add + su.hash;
          } else setHeader(headers, ak, av);
        }
      }
      var bm = req.body.mode, hasCT = function () { return findHeader(headers, 'content-type') >= 0; };
      if (bm === 'json' || bm === 'raw') {
        var text = S(req.body.text);
        if (text !== '') {
          body = { kind: 'text', text: text, json: bm === 'json' };
          if (!hasCT()) headers.push(['Content-Type', bm === 'json' ? 'application/json' : (req.body.ctype || 'text/plain')]);
        }
      } else if (bm === 'form') {
        var fields = [];
        req.body.form.forEach(function (r) { if (r.on && (r.k || r.v)) fields.push([S(r.k), S(r.v)]); });
        body = { kind: 'form', fields: fields };
        if (!hasCT()) headers.push(['Content-Type', 'application/x-www-form-urlencoded']);
      } else if (bm === 'multipart') {
        var parts = [];
        req.body.parts.forEach(function (p) {
          if (!p.on || !(p.k || p.v || p.fname)) return;
          parts.push(p.file ? { k: S(p.k), file: true, fname: p.fname, fid: p.fid } : { k: S(p.k), v: S(p.v) });
        });
        body = { kind: 'multipart', parts: parts };
        if (hasCT()) {
          for (var i = headers.length - 1; i >= 0; i--) if (lc(headers[i][0]) === 'content-type') headers.splice(i, 1);
          warnings.push('multipart-ct');
        }
      }
      if (body && (method === 'GET' || method === 'HEAD')) warnings.push('get-body');
      return {
        method: method, url: url, headers: headers, body: body, basic: basic,
        cred: !!req.opt.cred, timeout: req.opt.timeout, missing: Object.keys(miss), warnings: warnings,
      };
    }
    // Something fetch can't send → a sentence, else ''.
    function check(b) {
      if (!b.url) return 'Enter a URL to send the request to.';
      var u = null;
      try { u = new URL(b.url); } catch (e) { u = null; }
      if (!u) return b.url.indexOf('{{') >= 0 ? 'The URL still has a {{variable}} with no value — pick an environment or define it.' : 'That URL isn’t valid.';
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return 'Only http:// and https:// addresses can be sent.';
      if (/^(CONNECT|TRACE|TRACK)$/.test(b.method)) return 'Browsers don’t allow ' + b.method + ' requests.';
      for (var i = 0; i < b.headers.length; i++) {
        var k = b.headers[i][0], v = b.headers[i][1];
        if (!TOKEN_RE.test(k)) return 'The header name “' + k + '” isn’t valid (no spaces or symbols like : or @).';
        if (/[\r\n\u0000]/.test(v)) return 'The “' + k + '” header’s value can’t contain a line break.';
      }
      return '';
    }

    // ---- why a fetch failed --------------------------------------------------------------------
    var SAFE_CT = ['application/x-www-form-urlencoded', 'multipart/form-data', 'text/plain'];
    function preflightReasons(b) {
      var out = [];
      if (['GET', 'HEAD', 'POST'].indexOf(b.method) < 0) out.push('the ' + b.method + ' method');
      b.headers.forEach(function (h) {
        var n = lc(h[0]);
        if (forbiddenHeader(n) || n === 'accept' || n === 'accept-language' || n === 'content-language') return;
        if (n === 'content-type') {
          var mime = lc(String(h[1]).split(';')[0].trim());
          if (SAFE_CT.indexOf(mime) < 0) out.push('`Content-Type: ' + mime.replace(/`/g, '') + '`');
          return;
        }
        out.push('the ' + h[0] + ' header');
      });
      return out;
    }
    function isLocalHost(host) { return /^(localhost|127(\.\d+){3}|\[::1\])$/i.test(host) || /\.localhost$/i.test(host); }
    // e: { name, message, timedOut, cancelled, online, pageOrigin, pageProtocol }
    function diagnose(e, b) {
      var name = e.name || '', msg = e.message || '', u = null;
      try { u = new URL(b.url); } catch (x) { u = null; }
      if (e.cancelled) return { kind: 'cancel', chip: 'Canceled', title: 'Request canceled', text: 'You stopped it before a response came back.', tips: [] };
      if (e.timedOut) {
        return { kind: 'timeout', chip: 'Timed out', title: 'No response after ' + b.timeout + ' s',
          text: 'The server didn’t answer in time.', tips: ['Raise the timeout under More if the server is just slow.', 'Check that the address is right and the server is running.'] };
      }
      if (e.online === false) {
        return { kind: 'offline', chip: 'Offline', title: 'You’re offline', text: 'This device has no connection right now.', tips: ['Try again once you’re back online.'] };
      }
      if (name !== 'TypeError' && name !== 'NetworkError') {
        return { kind: 'error', chip: 'Error', title: 'The request failed', text: msg || name || 'Unknown error.', tips: [] };
      }
      if (u && e.pageProtocol === 'https:' && u.protocol === 'http:' && !isLocalHost(u.hostname)) {
        return { kind: 'mixed', chip: 'Blocked', title: 'The browser blocked a plain http:// request',
          text: 'This page is loaded over https, and browsers don’t let it call http:// addresses (mixed content).',
          tips: ['Use https:// if the API offers it.', 'Or copy it as cURL and run it in a terminal.'] };
      }
      var origin = e.pageOrigin || 'this page';
      var reasons = preflightReasons(b), tips = [];
      tips.push('The API has to allow this origin: its response needs `Access-Control-Allow-Origin: ' + origin + '` (or `*`).' +
        (reasons.length ? ' Because of ' + reasons.join(', ') + ', the browser first sends an `OPTIONS` “preflight” request, and the API must answer that too.' : ''));
      if (b.cred) tips.push('With “Send cookies” on, the API must name this origin exactly (not `*`) and send `Access-Control-Allow-Credentials: true`.');
      tips.push('Try an endpoint that allows requests from any site (many public APIs do).');
      tips.push('Copy it as cURL and run it in a terminal — CORS only applies inside browsers.');
      tips.push('Or the server couldn’t be reached: check the address, and that it’s up.');
      return { kind: 'cors', chip: 'Blocked', title: 'The browser couldn’t read a response',
        text: 'There was no HTTP status at all. Usually that means the API doesn’t allow requests from other sites (CORS), so the browser hid the answer — or the server couldn’t be reached.',
        tips: tips, reasons: reasons };
    }

    // ---- responses -----------------------------------------------------------------------
    var REASONS = {
      100: 'Continue', 101: 'Switching Protocols', 103: 'Early Hints', 200: 'OK', 201: 'Created', 202: 'Accepted',
      203: 'Non-Authoritative Information', 204: 'No Content', 205: 'Reset Content', 206: 'Partial Content', 207: 'Multi-Status',
      300: 'Multiple Choices', 301: 'Moved Permanently', 302: 'Found', 303: 'See Other', 304: 'Not Modified',
      307: 'Temporary Redirect', 308: 'Permanent Redirect', 400: 'Bad Request', 401: 'Unauthorized', 402: 'Payment Required',
      403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 406: 'Not Acceptable', 407: 'Proxy Authentication Required',
      408: 'Request Timeout', 409: 'Conflict', 410: 'Gone', 411: 'Length Required', 412: 'Precondition Failed',
      413: 'Content Too Large', 414: 'URI Too Long', 415: 'Unsupported Media Type', 416: 'Range Not Satisfiable',
      417: 'Expectation Failed', 418: 'I’m a teapot', 421: 'Misdirected Request', 422: 'Unprocessable Content', 423: 'Locked',
      424: 'Failed Dependency', 425: 'Too Early', 426: 'Upgrade Required', 428: 'Precondition Required', 429: 'Too Many Requests',
      431: 'Request Header Fields Too Large', 451: 'Unavailable For Legal Reasons', 500: 'Internal Server Error',
      501: 'Not Implemented', 502: 'Bad Gateway', 503: 'Service Unavailable', 504: 'Gateway Timeout',
      505: 'HTTP Version Not Supported', 507: 'Insufficient Storage', 508: 'Loop Detected', 511: 'Network Authentication Required',
    };
    function statusText(code, given) { return given || REASONS[code] || ''; }
    function statusClass(code) {
      code = +code || 0;
      return code >= 500 ? 'server' : code >= 400 ? 'client' : code >= 300 ? 'redir' : code >= 200 ? 'ok' : code >= 100 ? 'info' : 'none';
    }
    function fmtBytes(n) {
      n = +n || 0;
      if (n < 1024) return n + ' B';
      if (n < 1048576) { var k = n / 1024; return (k < 100 ? k.toFixed(1) : Math.round(k)) + ' KB'; }
      if (n < 1073741824) return (n / 1048576).toFixed(1) + ' MB';
      return (n / 1073741824).toFixed(2) + ' GB';
    }
    function fmtMs(ms) {
      ms = Math.max(0, Math.round(+ms || 0));
      if (ms < 1000) return ms + ' ms';
      if (ms < 10000) return (ms / 1000).toFixed(2) + ' s';
      if (ms < 60000) return (ms / 1000).toFixed(1) + ' s';
      return Math.floor(ms / 60000) + 'm ' + Math.round(ms % 60000 / 1000) + 's';
    }
    function mimeOf(ct) { return lc(String(ct || '').split(';')[0].trim()); }
    // 'json' | 'html' | 'xml' | 'image' | 'text' | 'binary' | '' (unknown — sniff the bytes)
    function kindOf(ct) {
      var m = mimeOf(ct);
      if (!m) return '';
      if (/[/+]json$/.test(m) || m === 'text/json') return 'json';
      if (m === 'text/html' || m === 'application/xhtml+xml') return 'html';
      if (m.indexOf('image/') === 0) return 'image';
      if (/[/+]xml$/.test(m)) return 'xml';
      if (m.indexOf('text/') === 0 || /javascript|ecmascript|x-www-form-urlencoded|csv|yaml|toml|graphql|ndjson/.test(m)) return 'text';
      return 'binary';
    }
    function looksJson(s) {
      var t = String(s).trim();
      if (!/^[[{]/.test(t)) return false;
      try { JSON.parse(t); return true; } catch (e) { return false; }
    }
    var EXT = {
      'application/json': 'json', 'text/html': 'html', 'application/xhtml+xml': 'html', 'application/xml': 'xml', 'text/xml': 'xml',
      'text/plain': 'txt', 'text/csv': 'csv', 'text/css': 'css', 'text/javascript': 'js', 'application/javascript': 'js',
      'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg', 'image/avif': 'avif',
      'image/x-icon': 'ico', 'image/vnd.microsoft.icon': 'ico', 'application/pdf': 'pdf', 'application/zip': 'zip',
      'text/markdown': 'md', 'application/yaml': 'yaml', 'text/yaml': 'yaml', 'application/octet-stream': 'bin',
    };
    function fileNameFor(url, ct, disp) {
      var name = '', m;
      if (disp) {
        if ((m = /filename\*\s*=\s*(?:UTF-8|utf-8)?''([^;]+)/.exec(disp))) { try { name = decodeURIComponent(m[1].trim()); } catch (e) { name = m[1]; } }
        else if ((m = /filename\s*=\s*"([^"]*)"/.exec(disp)) || (m = /filename\s*=\s*([^;]+)/.exec(disp))) name = m[1].trim();
      }
      if (!name) {
        try {
          var segs = new URL(url).pathname.split('/').filter(Boolean);
          name = segs.length ? decodeURIComponent(segs[segs.length - 1]) : '';
        } catch (e) { name = ''; }
      }
      name = name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/^\.+/, '').slice(0, 120) || 'response';
      var mime = mimeOf(ct), ext = EXT[mime] || (/[/+]json$/.test(mime) ? 'json' : /[/+]xml$/.test(mime) ? 'xml' : mime.indexOf('text/') === 0 ? 'txt' : '');
      if (ext && !/\.[A-Za-z0-9]{1,8}$/.test(name)) name += '.' + ext;
      return name;
    }
    // Paths (arrays of keys / indexes) whose key or plain value contains q.
    function jsonSearch(value, q, max) {
      var out = [], needle = lc(String(q || '').trim()), seen = 0;
      max = max || 2000;
      if (!needle) return out;
      (function walk(v, path, key) {
        if (out.length >= max || ++seen > 300000) return;
        var hit = key != null && typeof key === 'string' && lc(key).indexOf(needle) >= 0;
        if (v === null || typeof v !== 'object') {
          if (!hit) hit = lc(v === null ? 'null' : String(v)).indexOf(needle) >= 0;
          if (hit) out.push(path);
          return;
        }
        if (hit) out.push(path);
        if (Array.isArray(v)) for (var i = 0; i < v.length; i++) walk(v[i], path.concat(i), null);
        else for (var k in v) if (own(v, k)) walk(v[k], path.concat(k), k);
      })(value, [], null);
      return out;
    }
    function pathKey(path) { return JSON.stringify(path); }

    // ---- JSON body: validate / pretty-print around bare {{variables}} ---------------------------
    function protectVars(text) {
      var out = '', list = [], i = 0, n = text.length, inStr = false, salt = 'q' + (text.length % 997);
      while (i < n) {
        var c = text.charAt(i);
        if (inStr) {
          out += c;
          if (c === '\\' && i + 1 < n) { out += text.charAt(i + 1); i += 2; continue; }
          if (c === '"') inStr = false;
          i++; continue;
        }
        if (c === '"') { inStr = true; out += c; i++; continue; }
        if (c === '{' && text.charAt(i + 1) === '{') {
          var end = text.indexOf('}}', i + 2), inner = end > 0 ? text.slice(i + 2, end) : '';
          if (end > 0 && inner.trim() && !/[{}\n"]/.test(inner)) {
            out += '"__rlv_' + list.length + '_' + salt + '__"';
            list.push(text.slice(i, end + 2));
            i = end + 2; continue;
          }
        }
        out += c; i++;
      }
      return {
        text: out,
        restore: function (s) {
          for (var j = 0; j < list.length; j++) s = s.split('"__rlv_' + j + '_' + salt + '__"').join(list[j]);
          return s;
        },
      };
    }
    function jsonError(err, text) {
      var msg = String(err && err.message || err || 'Invalid JSON'), line = 0, m;
      if ((m = /line (\d+) column (\d+)/i.exec(msg))) line = +m[1];
      else if ((m = /position (\d+)/i.exec(msg))) line = text.slice(0, +m[1]).split('\n').length;
      msg = msg.replace(/^JSON\.parse:\s*/i, '').replace(/^JSON Parse error:\s*/i, '')
        .replace(/\s*\(line \d+ column \d+\)/i, '').replace(/\s+in JSON at position \d+.*$/i, '')
        .replace(/\s+at line \d+ column \d+ of the JSON data$/i, '').replace(/^SyntaxError:\s*/, '');
      if (/^"[\s\S]*" is not valid JSON$/.test(msg)) msg = 'Not valid JSON';
      msg = msg.charAt(0).toUpperCase() + msg.slice(1);
      return { ok: false, error: msg, line: line };
    }
    function checkJson(text) {
      if (!String(text).trim()) return { ok: true, empty: true };
      var p = protectVars(String(text));
      try { JSON.parse(p.text); return { ok: true }; } catch (e) { return jsonError(e, p.text); }
    }
    function prettyJson(text, indent) {
      var p = protectVars(String(text));
      try {
        var v = JSON.parse(p.text);
        return { ok: true, text: p.restore(JSON.stringify(v, null, indent == null ? 2 : indent)) };
      } catch (e) { return jsonError(e, p.text); }
    }

    // ---- shell words (for cURL) -------------------------------------------------------------------
    function readVar(s, i) {
      var m = /^\$(?:\{([A-Za-z_][A-Za-z0-9_]*)\}|([A-Za-z_][A-Za-z0-9_]*))/.exec(s.slice(i, i + 200));
      return m ? { name: m[1] || m[2], end: i + m[0].length } : null;
    }
    function ansiEsc(s, i) { // s[i] === '\\' inside $'…'
      var c = s.charAt(i + 1), m;
      var simple = { n: '\n', t: '\t', r: '\r', a: '\u0007', b: '\b', e: '\u001b', E: '\u001b', f: '\f', v: '\v', '\\': '\\', "'": "'", '"': '"', '?': '?' };
      if (own(simple, c)) return { s: simple[c], n: 2 };
      if (c === 'x' && (m = /^[0-9A-Fa-f]{1,2}/.exec(s.slice(i + 2)))) return { s: String.fromCharCode(parseInt(m[0], 16)), n: 2 + m[0].length };
      if (c === 'u' && (m = /^[0-9A-Fa-f]{1,4}/.exec(s.slice(i + 2)))) return { s: String.fromCharCode(parseInt(m[0], 16)), n: 2 + m[0].length };
      if (/[0-7]/.test(c) && (m = /^[0-7]{1,3}/.exec(s.slice(i + 1)))) return { s: String.fromCharCode(parseInt(m[0], 8)), n: 1 + m[0].length };
      return { s: '\\' + c, n: 2 };
    }
    // Split a shell command into words like bash would (quotes, escapes,
    // line continuations; $VAR / ${VAR} become {{VAR}}). Stops at an unquoted
    // | ; && or a redirection. Also takes Windows cmd (^) and PowerShell (`)
    // continuations.
    function shellSplit(input) {
      var s = String(input || ''), cmd = false;
      if (/\^\s*\r?\n/.test(s) || /\^"/.test(s)) { cmd = true; s = s.replace(/\^[ \t]*\r?\n/g, ' ').replace(/\^([\s\S])/g, '$1'); }
      if (/`\r?\n/.test(s) && !/\\\r?\n/.test(s)) s = s.replace(/`\r?\n/g, ' ');
      var out = [], cur = '', has = false, i = 0, n = s.length, c, r;
      function flush() { if (has) out.push(cur); cur = ''; has = false; }
      while (i < n) {
        c = s.charAt(i);
        if (c === '\\' && !cmd) {
          var nx = s.charAt(i + 1);
          if (nx === '\n') { i += 2; continue; }
          if (nx === '\r' && s.charAt(i + 2) === '\n') { i += 3; continue; }
          if (i + 1 < n) { cur += nx; has = true; i += 2; continue; }
          i++; continue;
        }
        if (c === "'" && !cmd) {
          var e = s.indexOf("'", i + 1);
          if (e < 0) e = n;
          cur += s.slice(i + 1, e); has = true; i = e + 1; continue;
        }
        if (c === '$' && s.charAt(i + 1) === "'" && !cmd) {
          i += 2; has = true;
          while (i < n && s.charAt(i) !== "'") {
            if (s.charAt(i) === '\\') { var a = ansiEsc(s, i); cur += a.s; i += a.n; }
            else cur += s.charAt(i++);
          }
          i++; continue;
        }
        if (c === '"') {
          i++; has = true;
          while (i < n && s.charAt(i) !== '"') {
            var d = s.charAt(i);
            if (d === '\\' && i + 1 < n) {
              var x = s.charAt(i + 1);
              if (x === '\n' && !cmd) { i += 2; continue; }
              if ('$`"\\'.indexOf(x) >= 0) { cur += x; i += 2; continue; }
              cur += d; i++; continue;
            }
            if (d === '$' && !cmd && (r = readVar(s, i))) { cur += '{{' + r.name + '}}'; i = r.end; continue; }
            cur += d; i++;
          }
          i++; continue;
        }
        if (c === '$' && !cmd && (r = readVar(s, i))) { cur += '{{' + r.name + '}}'; has = true; i = r.end; continue; }
        if (c === ' ' || c === '\t' || c === '\n' || c === '\r') { flush(); i++; continue; }
        if (c === '#' && !has) { while (i < n && s.charAt(i) !== '\n') i++; continue; }
        if (c === '|' || c === ';' || (c === '&' && (s.charAt(i + 1) === '&' || !has))) { flush(); break; }
        if ((c === '>' || c === '<') && (!has || /^\d$/.test(cur))) {
          cur = ''; has = false; i++;
          if (s.charAt(i) === '>' || s.charAt(i) === '&') i++;
          while (i < n && /[ \t]/.test(s.charAt(i))) i++;
          while (i < n && !/[\s]/.test(s.charAt(i))) i++;   // the redirection target
          continue;
        }
        cur += c; has = true; i++;
      }
      flush();
      return out;
    }
    function shq(s) { s = String(s); return /^[A-Za-z0-9_\/.:,=@%+-]+$/.test(s) ? s : "'" + s.replace(/'/g, "'\\''") + "'"; }

    // ---- request bodies from text (shared by the cURL and fetch importers) ------------------------
    function parseForm(text) {
      if (text === '' || /[\r\n]/.test(text) || /^\s*[[{<]/.test(text)) return null;
      var out = [], parts = text.split('&');
      for (var i = 0; i < parts.length; i++) {
        var s = parts[i];
        if (s === '') continue;
        var e = s.indexOf('=');
        if (e < 1) return null;          // "flag" or "=x" — keep the text exactly as written
        var k = s.slice(0, e), v = s.slice(e + 1);
        try { k = decodeURIComponent(k.replace(/\+/g, ' ')); v = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (x) { return null; }
        out.push({ k: k, v: v, on: true });
      }
      return out.length ? out : null;
    }
    function classifyBody(text, ct) {
      var mime = mimeOf(ct);
      if (/json/.test(mime)) return { mode: 'json', text: text };
      if (!mime || mime === 'application/x-www-form-urlencoded') {
        if (!mime && looksJson(text)) return { mode: 'json', text: text, note: 'json-no-ct' };
        var f = parseForm(text);
        if (f) return { mode: 'form', form: f };
        return { mode: 'raw', text: text, ctype: mime || 'application/x-www-form-urlencoded' };
      }
      return { mode: 'raw', text: text, ctype: mime };
    }
    // Authorization headers become the auth helper (Bearer / Basic).
    function liftAuth(q) {
      for (var i = 0; i < q.headers.length; i++) {
        var h = q.headers[i], m;
        if (!h.on || lc(h.k) !== 'authorization') continue;
        if ((m = /^Bearer\s+(\S[\s\S]*)$/i.exec(h.v))) {
          q.auth.type = 'bearer'; q.auth.token = m[1].trim(); q.headers.splice(i, 1); return;
        }
        if ((m = /^Basic\s+(\S+)$/i.exec(h.v))) {
          var dec = unb64(m[1]);
          if (dec != null && dec.indexOf(':') >= 0) {
            q.auth.type = 'basic'; q.auth.user = dec.slice(0, dec.indexOf(':')); q.auth.pass = dec.slice(dec.indexOf(':') + 1);
            q.headers.splice(i, 1); return;
          }
        }
      }
    }
    function applyBody(q, text, ct, warnings) {
      var c = classifyBody(text, ct);
      q.body.mode = c.mode;
      if (c.mode === 'form') q.body.form = c.form;
      else q.body.text = c.text;
      if (c.ctype) q.body.ctype = c.ctype;
      if (c.note === 'json-no-ct') warnings.push('The body is JSON but had no Content-Type header, so it will be sent as application/json.');
    }
    function headerVal(rows, name) {
      for (var i = 0; i < rows.length; i++) if (rows[i].on && lc(rows[i].k) === lc(name)) return rows[i].v;
      return '';
    }

    // ---- cURL → request ------------------------------------------------------------------------------
    var CURL = {
      request: ['X', 1, 'method'], header: ['H', 1, 'header'], data: ['d', 1, 'data'], 'data-ascii': [0, 1, 'data'],
      'data-binary': [0, 1, 'data'], 'data-raw': [0, 1, 'raw'], 'data-urlencode': [0, 1, 'urlenc'], json: [0, 1, 'json'],
      form: ['F', 1, 'form'], 'form-string': [0, 1, 'formstr'], user: ['u', 1, 'user'], get: ['G', 0, 'get'], head: ['I', 0, 'head'],
      'user-agent': ['A', 1, 'ua'], referer: ['e', 1, 'referer'], cookie: ['b', 1, 'cookie'], url: [0, 1, 'url'],
      'oauth2-bearer': [0, 1, 'bearer'], 'max-time': ['m', 1, 'timeout'], range: ['r', 1, 'range'], 'upload-file': ['T', 1, 'upload'],
      digest: [0, 0, 'otherauth'], ntlm: [0, 0, 'otherauth'], negotiate: [0, 0, 'otherauth'], anyauth: [0, 0, 'otherauth'],
      'aws-sigv4': [0, 1, 'otherauth'],
    };
    ['location', 'insecure', 'silent', 'show-error', 'verbose', 'include', 'compressed', 'fail', 'fail-with-body', 'no-buffer',
      'http1.0', 'http1.1', 'http2', 'http2-prior-knowledge', 'http3', 'globoff', 'progress-bar', 'basic', 'ipv4', 'ipv6',
      'tlsv1', 'tlsv1.2', 'tlsv1.3', 'raw', 'no-keepalive', 'path-as-is', 'location-trusted', 'remote-name', 'remote-name-all',
      'remote-header-name', 'create-dirs', 'no-progress-meter', 'styled-output', 'no-styled-output', 'ssl-no-revoke', 'ssl',
      'tcp-nodelay', 'no-sessionid', 'disable', 'junk-session-cookies', 'list-only', 'no-alpn', 'no-npn', 'post301', 'post302',
      'post303', 'proxy-insecure', 'suppress-connect-headers', 'trace-time', 'xattr'].forEach(function (k) { CURL[k] = [0, 0, '']; });
    ['output', 'proxy', 'cacert', 'capath', 'cert', 'key', 'write-out', 'cookie-jar', 'resolve', 'retry', 'retry-delay',
      'retry-max-time', 'connect-timeout', 'max-redirs', 'config', 'interface', 'limit-rate', 'dump-header', 'proxy-user',
      'trace', 'trace-ascii', 'stderr', 'unix-socket', 'abstract-unix-socket', 'cert-type', 'key-type', 'pass', 'ciphers',
      'output-dir', 'request-target', 'time-cond', 'continue-at', 'connect-to', 'dns-servers', 'expect100-timeout',
      'keepalive-time', 'local-port', 'max-filesize', 'noproxy', 'proxy-header', 'socks5', 'socks5-hostname', 'speed-limit',
      'speed-time', 'tls-max', 'netrc-file', 'variable', 'url-query'].forEach(function (k) { CURL[k] = [0, 1, '']; });
    ['parallel', 'proxytunnel', 'remote-time', 'use-ascii', 'manual', 'netrc', 'next'].forEach(function (k) { CURL[k] = [0, 0, '']; });
    var CURL_SHORT = {
      X: 'request', H: 'header', d: 'data', F: 'form', u: 'user', G: 'get', I: 'head', A: 'user-agent', e: 'referer',
      b: 'cookie', m: 'max-time', r: 'range', T: 'upload-file', L: 'location', k: 'insecure', s: 'silent', S: 'show-error',
      v: 'verbose', i: 'include', N: 'no-buffer', g: 'globoff', '#': 'progress-bar', 4: 'ipv4', 6: 'ipv6', O: 'remote-name',
      J: 'remote-header-name', f: 'fail', Z: 'parallel', 0: 'http1.0', q: 'disable', l: 'list-only', j: 'junk-session-cookies',
      p: 'proxytunnel', R: 'remote-time', B: 'use-ascii', M: 'manual', n: 'netrc', o: 'output', x: 'proxy', E: 'cert',
      w: 'write-out', c: 'cookie-jar', K: 'config', D: 'dump-header', U: 'proxy-user', y: 'speed-time', Y: 'speed-limit',
      z: 'time-cond', C: 'continue-at',
    };

    function dataUrlencode(v, warnings) {
      if (v.charAt(0) === '=') return encodeURIComponent(v.slice(1));
      var eq = v.indexOf('='), at = v.indexOf('@');
      if (eq > 0 && (at < 0 || eq < at)) return v.slice(0, eq) + '=' + encodeURIComponent(v.slice(eq + 1));
      if (at >= 0) { warnings.push('--data-urlencode ' + v + ': files can’t be read here — paste the content instead.'); return at > 0 ? v.slice(0, at) + '=' : ''; }
      return encodeURIComponent(v);
    }
    function parseCurl(text) {
      var warnings = [], t = shellSplit(String(text || '').replace(/^\s*[$>%#]\s+(?=curl)/i, ''));
      var start = -1;
      for (var s = 0; s < t.length; s++) if (/^curl(\.exe)?$/i.test(t[s]) || /[\/\\]curl(\.exe)?$/i.test(t[s])) { start = s + 1; break; }
      if (start < 0) return { ok: false, error: 'That doesn’t look like a curl command.' };
      var q = blankReq(), method = '', url = '', data = [], dataSeen = false, json = false, form = [], get = false, head = false, extra = [];
      var hdrs = [];
      function handle(f, v, flag) {
        switch (f) {
          case 'method': method = line1(v, 20).toUpperCase(); break;
          case 'header':
            if (v.charAt(0) === '@') { warnings.push('-H ' + v + ': header files can’t be read here.'); break; }
            var c = v.indexOf(':'), sc = v.indexOf(';');
            if (c > 0 && (sc < 0 || c < sc)) {
              var hv = v.slice(c + 1).trim();
              if (hv === '') break;          // "Name:" removes a header curl would add
              hdrs.push({ k: v.slice(0, c).trim(), v: hv, on: true });
            } else if (sc > 0 && v.slice(sc + 1).trim() === '') hdrs.push({ k: v.slice(0, sc).trim(), v: '', on: true });
            else warnings.push('Skipped the header “' + v + '”.');
            break;
          case 'data': case 'raw': case 'urlenc': case 'json':
            dataSeen = true;
            if (f === 'json') json = true;
            if ((f === 'data' || f === 'json') && v.charAt(0) === '@') { warnings.push(flag + ' ' + v + ': files can’t be read here — paste the body instead.'); break; }
            data.push({ v: f === 'urlenc' ? dataUrlencode(v, warnings) : v, json: f === 'json' });
            break;
          case 'form': case 'formstr':
            var e = v.indexOf('=');
            if (e < 1) { warnings.push('Skipped the form field “' + v + '”.'); break; }
            var k = v.slice(0, e), val = v.slice(e + 1);
            if (f === 'form' && val.charAt(0) === '@') {
              var fn = val.slice(1).split(';')[0].replace(/^"|"$/g, '');
              form.push({ k: k, v: '', on: true, file: true, fname: fn.split(/[\\/]/).pop() });
            } else if (f === 'form' && val.charAt(0) === '<') {
              warnings.push('-F ' + k + '=<file: file contents can’t be read here.');
              form.push({ k: k, v: '', on: true, file: false, fname: '' });
            } else form.push({ k: k, v: f === 'form' ? val.replace(/;type=[^;]*$/, '') : val, on: true, file: false, fname: '' });
            break;
          case 'user':
            var cu = v.indexOf(':');
            q.auth.type = 'basic'; q.auth.user = cu < 0 ? v : v.slice(0, cu); q.auth.pass = cu < 0 ? '' : v.slice(cu + 1);
            break;
          case 'bearer': q.auth.type = 'bearer'; q.auth.token = v; break;
          case 'get': get = true; break;
          case 'head': head = true; break;
          case 'ua': hdrs.push({ k: 'User-Agent', v: v, on: true }); break;
          case 'referer': hdrs.push({ k: 'Referer', v: v.replace(/;auto$/, ''), on: true }); break;
          case 'cookie':
            if (v.indexOf('=') >= 0) hdrs.push({ k: 'Cookie', v: v, on: true });
            else warnings.push('-b ' + v + ': cookie files can’t be read here.');
            break;
          case 'range': hdrs.push({ k: 'Range', v: 'bytes=' + v, on: true }); break;
          case 'url': if (!url) url = v; else extra.push(v); break;
          case 'timeout': var to = parseFloat(v); if (to > 0) q.opt.timeout = Math.max(1, Math.min(600, Math.ceil(to))); break;
          case 'upload': warnings.push(flag + ' ' + v + ': uploading a file isn’t supported here.'); break;
          case 'otherauth': warnings.push(flag + ' isn’t supported — only Basic, Bearer and API keys.'); break;
        }
      }
      for (var i = start; i < t.length; i++) {
        var a = t[i];
        if (a === '--') { for (i++; i < t.length; i++) if (!url) url = t[i]; else extra.push(t[i]); break; }
        if (a.indexOf('--') === 0 && a.length > 2) {
          var name = a.slice(2), val = null, eqi = name.indexOf('=');
          if (!own(CURL, name) && eqi > 0 && own(CURL, name.slice(0, eqi))) { val = name.slice(eqi + 1); name = name.slice(0, eqi); }
          if (!own(CURL, name)) {
            if (!/^no-/.test(name)) warnings.push('Ignored --' + name + '.');
            continue;
          }
          var spec = CURL[name];
          if (spec[1] && val == null) {
            if (i + 1 >= t.length) { warnings.push('--' + name + ' has no value.'); continue; }
            val = t[++i];
          }
          handle(spec[2], val, '--' + name);
        } else if (a.charAt(0) === '-' && a.length > 1) {
          for (var j = 1; j < a.length; j++) {
            var ch = a.charAt(j), ln = CURL_SHORT[ch];
            if (!ln) { warnings.push('Ignored -' + ch + '.'); continue; }
            var sp = CURL[ln];
            if (sp[1]) {
              var v2 = j + 1 < a.length ? a.slice(j + 1) : t[++i];
              if (v2 == null) { warnings.push('-' + ch + ' has no value.'); break; }
              handle(sp[2], v2, '-' + ch);
              break;
            }
            handle(sp[2], null, '-' + ch);
          }
        } else if (!url) url = a;
        else extra.push(a);
      }
      if (extra.length) warnings.push('Only the first URL is used (also given: ' + extra.join(', ') + ').');
      if (!url) return { ok: false, error: 'No URL found in that curl command.' };
      url = url.replace(/[\r\n]+/g, '');
      if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url) && url.indexOf('{{') !== 0) url = 'http://' + url;
      var text2 = '';
      if (data.length) {
        text2 = data.map(function (d) { return d.v; }).join(json && data.every(function (d) { return d.json; }) ? '' : '&');
      }
      if (get && (data.length || dataSeen)) {
        if (text2) url = url.replace(/#.*$/, '') + (url.indexOf('?') >= 0 ? (/[?&]$/.test(url) ? '' : '&') : '?') + text2;
        data = []; text2 = ''; dataSeen = false;
      }
      if (json) {
        if (!headerVal(hdrs, 'content-type')) hdrs.push({ k: 'Content-Type', v: 'application/json', on: true });
        if (!headerVal(hdrs, 'accept')) hdrs.push({ k: 'Accept', v: 'application/json', on: true });
      }
      q.url = url;
      q.params = parseQuery(splitUrl(url).query);
      q.headers = hdrs;
      if (form.length) {
        q.body.mode = 'multipart';
        q.body.parts = form;
        if (dataSeen) warnings.push('Both -d and -F were given; only the form fields are used.');
      } else if (dataSeen) applyBody(q, text2, headerVal(hdrs, 'content-type'), warnings);
      q.method = method || (head ? 'HEAD' : (form.length || dataSeen) ? 'POST' : 'GET');
      if (!/^[A-Z][A-Z0-9_-]*$/.test(q.method)) q.method = 'GET';
      liftAuth(q);
      return { ok: true, req: normReq(q), warnings: warnings };
    }

    // ---- fetch() snippet → request --------------------------------------------------------------------
    // A tolerant reader for the literal subset such snippets use: strings,
    // template literals, numbers, objects, arrays, + concatenation,
    // JSON.stringify, btoa, encodeURIComponent, new Headers / URLSearchParams /
    // FormData (+ .append), const / let / var. Unknown names become {{name}}.
    function jsLex(src) {
      var toks = [], i = 0, n = src.length, m;
      while (i < n) {
        var c = src.charAt(i);
        if (/\s/.test(c)) { i++; continue; }
        if (c === '/' && src.charAt(i + 1) === '/') { while (i < n && src.charAt(i) !== '\n') i++; continue; }
        if (c === '/' && src.charAt(i + 1) === '*') { var e = src.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; continue; }
        if (c === '"' || c === "'") {
          var s = '', j = i + 1;
          while (j < n && src.charAt(j) !== c) {
            if (src.charAt(j) === '\\') { var r = jsEsc(src, j); s += r.s; j += r.n; }
            else s += src.charAt(j++);
          }
          toks.push({ t: 'str', v: s }); i = j + 1; continue;
        }
        if (c === '`') {
          var parts = [], lit = '', k = i + 1;
          while (k < n && src.charAt(k) !== '`') {
            if (src.charAt(k) === '\\') { var r2 = jsEsc(src, k); lit += r2.s; k += r2.n; continue; }
            if (src.charAt(k) === '$' && src.charAt(k + 1) === '{') {
              var depth = 1, x = k + 2;
              while (x < n && depth) {
                var cx = src.charAt(x);
                if (cx === '{') depth++;
                else if (cx === '}') depth--;
                else if (cx === '"' || cx === "'" || cx === '`') { var close = src.indexOf(cx, x + 1); x = close < 0 ? n : close; }
                x++;
              }
              parts.push(lit); lit = '';
              parts.push({ src: src.slice(k + 2, x - 1) });
              k = x; continue;
            }
            lit += src.charAt(k++);
          }
          parts.push(lit);
          toks.push({ t: 'tpl', parts: parts }); i = k + 1; continue;
        }
        if ((m = /^(?:0[xX][0-9a-fA-F]+|\d+(?:\.\d*)?(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)/.exec(src.slice(i, i + 64)))) {
          toks.push({ t: 'num', v: Number(m[0]) }); i += m[0].length; continue;
        }
        if ((m = /^[A-Za-z_$][\w$]*/.exec(src.slice(i, i + 200)))) { toks.push({ t: 'id', v: m[0] }); i += m[0].length; continue; }
        if ((m = /^(?:\.\.\.|=>|===|!==|==|!=|\?\?|\|\||&&|\?\.)/.exec(src.slice(i, i + 3)))) { toks.push({ t: 'p', v: m[0] }); i += m[0].length; continue; }
        toks.push({ t: 'p', v: c }); i++;
      }
      return toks;
    }
    function jsEsc(src, j) {
      var c = src.charAt(j + 1), m;
      var simple = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\u0000' };
      if (c === '\n') return { s: '', n: 2 };
      if (own(simple, c) && !(c === '0' && /[0-9]/.test(src.charAt(j + 2)))) return { s: simple[c], n: 2 };
      if (c === 'x' && (m = /^[0-9A-Fa-f]{2}/.exec(src.slice(j + 2)))) return { s: String.fromCharCode(parseInt(m[0], 16)), n: 4 };
      if (c === 'u' && src.charAt(j + 2) === '{' && (m = /^\{([0-9A-Fa-f]{1,6})\}/.exec(src.slice(j + 2)))) {
        var cp = parseInt(m[1], 16);
        return { s: cp > 0xffff ? String.fromCharCode(0xd800 + (cp - 0x10000 >> 10), 0xdc00 + (cp - 0x10000 & 1023)) : String.fromCharCode(cp), n: 2 + m[0].length };
      }
      if (c === 'u' && (m = /^[0-9A-Fa-f]{4}/.exec(src.slice(j + 2)))) return { s: String.fromCharCode(parseInt(m[0], 16)), n: 6 };
      return { s: c, n: 2 };
    }
    function PH(name) { return { __ph: String(name) }; }
    function jsStr(v) {
      if (v == null) return v === null ? 'null' : '';
      if (typeof v !== 'object') return String(v);
      if (own(v, '__ph')) return '{{' + v.__ph + '}}';
      if (own(v, '__usp')) return formEncode(v.__usp);
      if (own(v, '__fd') || own(v, '__hd')) return '';
      return JSON.stringify(jsJson(v));
    }
    function jsJson(v) {
      if (v === undefined) return undefined;
      if (v === null || typeof v !== 'object') return typeof v === 'number' && !isFinite(v) ? null : v;
      if (own(v, '__ph')) return '{{' + v.__ph + '}}';
      if (own(v, '__usp') || own(v, '__fd') || own(v, '__hd')) return {};
      if (Array.isArray(v)) return v.map(function (x) { var j = jsJson(x); return j === undefined ? null : j; });
      var o = {};
      for (var k in v) if (own(v, k)) { var j2 = jsJson(v[k]); if (j2 !== undefined) o[k] = j2; }
      return o;
    }
    function pairsOf(v) {
      var out = [];
      if (v == null) return out;
      if (own(v, '__hd')) return v.__hd.slice();
      if (own(v, '__usp')) return v.__usp.slice();
      if (Array.isArray(v)) { v.forEach(function (p) { if (Array.isArray(p) && p.length >= 2) out.push([jsStr(p[0]), jsStr(p[1])]); }); return out; }
      if (typeof v === 'string') { (parseForm(v.replace(/^\?/, '')) || []).forEach(function (r) { out.push([r.k, r.v]); }); return out; }
      if (typeof v === 'object' && !own(v, '__ph')) for (var k in v) if (own(v, k) && v[k] !== undefined) out.push([k, jsStr(v[k])]);
      return out;
    }
    function JsP(toks, env, warn) { this.t = toks; this.i = 0; this.env = env; this.warn = warn; this.calls = []; }
    JsP.prototype.peek = function (o) { return this.t[this.i + (o || 0)]; };
    JsP.prototype.is = function (v, o) { var x = this.t[this.i + (o || 0)]; return !!x && x.t === 'p' && x.v === v; };
    JsP.prototype.isId = function (v, o) { var x = this.t[this.i + (o || 0)]; return !!x && x.t === 'id' && x.v === v; };
    JsP.prototype.eat = function (v) { if (!this.is(v)) throw new Error('expected ' + v); this.i++; };
    JsP.prototype.expr = function () {
      var v = this.unary();
      for (;;) {
        if (this.is('+')) { this.i++; var b = this.unary(); v = typeof v === 'number' && typeof b === 'number' ? v + b : jsStr(v) + jsStr(b); }
        else if (this.is('||') || this.is('??')) { this.i++; var r = this.unary(); if (v == null || v === '' || (v && own(v, '__ph') && r != null && !own(r, '__ph'))) v = r; }
        else break;
      }
      if (this.is('?')) { this.i++; var y = this.expr(); this.eat(':'); this.expr(); v = y; }
      return v;
    };
    JsP.prototype.unary = function () {
      if (this.isId('await') || this.isId('void')) { this.i++; return this.unary(); }
      if (this.is('-')) { this.i++; var n = this.unary(); return typeof n === 'number' ? -n : n; }
      if (this.is('!')) { this.i++; return !this.unary(); }
      return this.postfix(this.primary());
    };
    JsP.prototype.postfix = function (v) {
      for (;;) {
        if (this.is('.') || this.is('?.')) {
          this.i++;
          var id = this.peek();
          if (!id || id.t !== 'id') throw new Error('name');
          this.i++;
          if (this.is('(')) { var args = this.args(); v = this.call(v, id.v, args); continue; }
          v = v && typeof v === 'object' && !own(v, '__ph') && own(v, id.v) ? v[id.v] : PH(id.v);
        } else if (this.is('[')) {
          this.i++; var k = this.expr(); this.eat(']');
          v = v && typeof v === 'object' && !own(v, '__ph') && own(v, jsStr(k)) ? v[jsStr(k)] : (v && own(v, '__ph') ? v : PH('value'));
        } else if (this.is('(')) {
          this.args(); v = v && own(v, '__ph') ? v : PH('value');
        } else return v;
      }
    };
    JsP.prototype.call = function (target, name, args) {
      if (target && own(target, '__fd') && (name === 'append' || name === 'set')) {
        var k = jsStr(args[0]), val = args[1], fn = args.length > 2 ? jsStr(args[2]) : '';
        if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') target.__fd.push({ k: k, v: String(val), on: true, file: false, fname: '' });
        else target.__fd.push({ k: k, v: '', on: true, file: true, fname: fn || (val && own(val, '__ph') ? '' : '') });
        return undefined;
      }
      if (target && (own(target, '__usp') || own(target, '__hd')) && (name === 'append' || name === 'set')) {
        var list = target.__usp || target.__hd;
        if (name === 'set') for (var i = list.length - 1; i >= 0; i--) if (list[i][0] === jsStr(args[0])) list.splice(i, 1);
        list.push([jsStr(args[0]), jsStr(args[1])]);
        return undefined;
      }
      if (target && own(target, '__ph') && target.__ph === 'JSON' && name === 'stringify') {
        var j = jsJson(args[0]);
        if (j === undefined) return '';
        var ind = typeof args[2] === 'number' ? args[2] : typeof args[2] === 'string' ? args[2] : undefined;
        return JSON.stringify(j, null, ind);
      }
      if (target && own(target, '__ph') && target.__ph === 'Object' && name === 'entries') return pairsOf(args[0]);
      if (name === 'toString' || name === 'trim') return typeof target === 'string' ? (name === 'trim' ? target.trim() : target) : jsStr(target);
      if (name === 'toISOString') return PH('$isoTimestamp');
      return PH(name);
    };
    JsP.prototype.args = function () {
      this.eat('(');
      var out = [];
      while (!this.is(')')) {
        if (this.is('...')) { this.i++; this.expr(); }
        else out.push(this.expr());
        if (this.is(',')) this.i++;
        else break;
      }
      this.eat(')');
      return out;
    };
    JsP.prototype.primary = function () {
      var tk = this.peek();
      if (!tk) throw new Error('end');
      if (tk.t === 'str') { this.i++; return tk.v; }
      if (tk.t === 'num') { this.i++; return tk.v; }
      if (tk.t === 'tpl') {
        this.i++;
        var s = '', self = this;
        tk.parts.forEach(function (p) {
          if (typeof p === 'string') s += p;
          else {
            try { var sub = new JsP(jsLex(p.src), self.env, self.warn); s += jsStr(sub.expr()); }
            catch (e) { s += '{{' + p.src.trim().replace(/[^\w$.]+/g, '_').split('.').pop() + '}}'; }
          }
        });
        return s;
      }
      if (this.is('(')) { this.i++; var v = this.expr(); this.eat(')'); return v; }
      if (this.is('{')) return this.object();
      if (this.is('[')) {
        this.i++;
        var arr = [];
        while (!this.is(']')) {
          if (this.is('...')) { this.i++; var sp = this.expr(); if (Array.isArray(sp)) arr = arr.concat(sp); }
          else arr.push(this.expr());
          if (this.is(',')) this.i++; else break;
        }
        this.eat(']');
        return arr;
      }
      if (tk.t === 'id') {
        this.i++;
        switch (tk.v) {
          case 'true': return true;
          case 'false': return false;
          case 'null': return null;
          case 'undefined': return undefined;
          case 'new': return this.ctor();
          case 'btoa': if (this.is('(')) { var a = this.args(); return b64(jsStr(a[0])); } break;
          case 'encodeURIComponent': if (this.is('(')) { var a2 = this.args(); return encodeURIComponent(jsStr(a2[0])).replace(/%7B%7B(.*?)%7D%7D/g, '{{$1}}'); } break;
          case 'String': if (this.is('(')) { var a3 = this.args(); return jsStr(a3[0]); } break;
          case 'fetch':
            if (this.is('(')) { var fa = this.args(); this.calls.push(fa); return PH('response'); }
            break;
        }
        if (own(this.env, tk.v)) return this.env[tk.v];
        return PH(tk.v);
      }
      throw new Error('unexpected ' + (tk.v || tk.t));
    };
    JsP.prototype.ctor = function () {
      var name = this.peek();
      if (!name || name.t !== 'id') throw new Error('ctor');
      this.i++;
      while (this.is('.')) { this.i++; name = this.peek(); this.i++; }
      var args = this.is('(') ? this.args() : [];
      switch (name.v) {
        case 'Headers': return { __hd: pairsOf(args[0]) };
        case 'URLSearchParams': return { __usp: pairsOf(args[0]) };
        case 'FormData': return { __fd: [] };
        case 'URL': return jsStr(args[0]);
        case 'Date': return PH('$isoTimestamp');
      }
      return PH(name.v.charAt(0).toLowerCase() + name.v.slice(1));
    };
    JsP.prototype.object = function () {
      this.eat('{');
      var o = {};
      while (!this.is('}')) {
        if (this.is('...')) {
          this.i++; var sp = this.expr();
          if (sp && typeof sp === 'object' && !Array.isArray(sp) && !own(sp, '__ph')) for (var k0 in sp) if (own(sp, k0)) o[k0] = sp[k0];
        } else {
          var kt = this.peek(), key;
          if (!kt) throw new Error('end');
          if (kt.t === 'str' || kt.t === 'id') { key = String(kt.v); this.i++; }
          else if (kt.t === 'num') { key = String(kt.v); this.i++; }
          else if (this.is('[')) { this.i++; key = jsStr(this.expr()); this.eat(']'); }
          else throw new Error('key');
          if (this.is(':')) { this.i++; o[key] = this.expr(); }
          else if (this.is('(')) { this.args(); if (this.is('{')) this.skipBlock(); }   // method shorthand
          else o[key] = own(this.env, key) ? this.env[key] : PH(key);       // { headers } shorthand
        }
        if (this.is(',')) this.i++; else break;
      }
      this.eat('}');
      return o;
    };
    JsP.prototype.skipBlock = function () {
      var d = 0;
      do { if (this.is('{')) d++; else if (this.is('}')) d--; this.i++; } while (d > 0 && this.i < this.t.length);
    };
    function parseFetch(text) {
      var warnings = [], toks = jsLex(String(text || '')), env = dict(), p = new JsP(toks, env, warnings);
      while (p.i < toks.length && !p.calls.length) {
        var tk = p.peek(), start = p.i;
        try {
          if (tk.t === 'id' && /^(const|let|var)$/.test(tk.v) && p.peek(1) && p.peek(1).t === 'id' && p.is('=', 2)) {
            var nm = p.peek(1).v; p.i += 3;
            env[nm] = p.expr();
            continue;
          }
          if (tk.t === 'id' && p.peek(1) && p.peek(1).t === 'p' && p.peek(1).v === '=' && own(env, tk.v)) {
            p.i += 2; env[tk.v] = p.expr(); continue;
          }
          if (tk.t === 'id' && own(env, tk.v) && env[tk.v] && typeof env[tk.v] === 'object' && p.is('.', 1)) {
            var save = p.i; p.i++;
            try { p.postfix(env[tk.v]); } catch (e) { p.i = save + 1; }
            continue;
          }
          if (tk.t === 'id' && tk.v === 'fetch' && p.is('(', 1)) { p.expr(); continue; }
        } catch (e) { /* not something we read — move on */ }
        if (p.i === start) p.i++;
        else if (!p.calls.length) p.i = start + 1;
      }
      var call = p.calls[0];
      if (!call) return { ok: false, error: 'No fetch(…) call found.' };
      var url = call[0];
      if (url && typeof url === 'object' && !own(url, '__ph')) url = url.url || '';
      url = jsStr(url).trim().replace(/[\r\n]+/g, '');
      if (!url) return { ok: false, error: 'The fetch call has no URL.' };
      var init = call[1] && typeof call[1] === 'object' && !Array.isArray(call[1]) && !own(call[1], '__ph') ? call[1] : {};
      var q = blankReq();
      q.url = url;
      q.params = parseQuery(splitUrl(url).query);
      q.method = own(init, 'method') ? normMethod(jsStr(init.method)) : 'GET';
      pairsOf(init.headers).forEach(function (h) { if (h[0]) q.headers.push({ k: h[0], v: h[1], on: true }); });
      var body = init.body;
      if (body != null) {
        if (typeof body === 'object' && own(body, '__usp')) {
          q.body.mode = 'form';
          q.body.form = body.__usp.map(function (x) { return { k: x[0], v: x[1], on: true }; });
        } else if (typeof body === 'object' && own(body, '__fd')) {
          q.body.mode = 'multipart';
          q.body.parts = body.__fd;
          for (var i = q.headers.length - 1; i >= 0; i--) if (lc(q.headers[i].k) === 'content-type' && /multipart/i.test(q.headers[i].v)) q.headers.splice(i, 1);
          if (body.__fd.some(function (x) { return x.file; })) warnings.push('Pick the files for the form’s file fields again.');
        } else if (typeof body === 'object' && !own(body, '__ph') && !own(body, '__hd')) {
          q.body.mode = 'json'; q.body.text = JSON.stringify(jsJson(body), null, 2);
        } else applyBody(q, jsStr(body), headerVal(q.headers, 'content-type'), warnings);
        if (q.body.mode === 'json') { var pj = prettyJson(q.body.text); if (pj.ok) q.body.text = pj.text; }
        if (!own(init, 'method')) q.method = 'POST';
      }
      if (jsStr(init.credentials) === 'include') q.opt.cred = true;
      liftAuth(q);
      return { ok: true, req: normReq(q), warnings: warnings };
    }
    function parseImport(text) {
      var t = String(text || '').trim();
      if (!t) return { ok: false, error: 'Paste a curl command or a fetch() call first.' };
      if (/^(?:[$>%#]\s*)?curl(\.exe)?\b/i.test(t) || (/\bcurl(\.exe)?\s/.test(t) && !/\bfetch\s*\(/.test(t))) return parseCurl(t);
      if (/\bfetch\s*\(/.test(t)) return parseFetch(t);
      if (/^https?:\/\/\S+$/i.test(t)) { var q = blankReq(); q.url = t; q.params = parseQuery(splitUrl(t).query); return { ok: true, req: q, warnings: [] }; }
      return { ok: false, error: 'That isn’t a curl command or a fetch() call.' };
    }

    // ---- request → code ----------------------------------------------------------------------------
    function headerLines(b) {
      return b.headers.filter(function (h) { return !(b.basic && lc(h[0]) === 'authorization'); });
    }
    function toCurl(b) {
      var args = [];
      var bodyless = !b.body || (b.body.kind === 'form' && !b.body.fields.length) || (b.body.kind === 'multipart' && !b.body.parts.length);
      if (b.method === 'HEAD') args.push('--head');
      else if (!(b.method === 'GET' && bodyless) && !(b.method === 'POST' && !bodyless)) args.push('-X ' + b.method);
      args.push(shq(b.url));
      headerLines(b).forEach(function (h) { args.push('-H ' + shq(h[1] === '' ? h[0] + ';' : h[0] + ': ' + h[1])); });
      if (b.basic) args.push('-u ' + shq(b.basic.user + ':' + b.basic.pass));
      if (b.body && b.method !== 'HEAD') {
        if (b.body.kind === 'text') args.push('--data-raw ' + shq(b.body.text));
        else if (b.body.kind === 'form') { if (b.body.fields.length) args.push('--data-raw ' + shq(formEncode(b.body.fields))); }
        else if (b.body.kind === 'multipart') {
          b.body.parts.forEach(function (p) {
            if (p.file) args.push('-F ' + shq(p.k + '=@' + (p.fname || 'file')));
            else if (/^[@<]/.test(p.v) || /[;"]/.test(p.v)) args.push('--form-string ' + shq(p.k + '=' + p.v));
            else args.push('-F ' + shq(p.k + '=' + p.v));
          });
        }
      }
      var one = 'curl ' + args.join(' ');
      if (one.length <= 90 && one.indexOf('\n') < 0) return one;
      return 'curl ' + args.join(' \\\n  ');
    }
    function jsq(s) { return JSON.stringify(String(s)).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029'); }
    function indentLines(s, pad) { return s.split('\n').join('\n' + pad); }
    function toFetch(b) {
      var lines = [], opts = [], pre = [];
      var hs = headerLines(b).slice();
      var basicExpr = null;
      if (b.basic) {
        var up = b.basic.user + ':' + b.basic.pass;
        basicExpr = isLatin1(up) ? '"Basic " + btoa(' + jsq(up) + ')' : jsq('Basic ' + b64(up));
      }
      if (b.method !== 'GET') opts.push('method: ' + jsq(b.method));
      var noBody = b.method === 'GET' || b.method === 'HEAD';
      if (b.body && b.body.kind === 'multipart' && !noBody) {
        pre.push('const form = new FormData();');
        b.body.parts.forEach(function (p) {
          if (p.file) pre.push('form.append(' + jsq(p.k) + ', fileInput.files[0], ' + jsq(p.fname || 'file') + '); // pick the file');
          else pre.push('form.append(' + jsq(p.k) + ', ' + jsq(p.v) + ');');
        });
      }
      if (hs.length || basicExpr) {
        var hl = hs.map(function (h) { return '    ' + jsq(h[0]) + ': ' + jsq(h[1]); });
        if (basicExpr) hl.push('    "Authorization": ' + basicExpr);
        opts.push('headers: {\n' + hl.join(',\n') + '\n  }');
      }
      if (b.body && !noBody) {
        if (b.body.kind === 'text') {
          var pj = b.body.json ? prettyJson(b.body.text) : null, val = null;
          if (pj && pj.ok && pj.text.indexOf('{{') < 0) { try { val = JSON.parse(pj.text); } catch (e) { val = null; } }
          if (val !== null && typeof val === 'object') opts.push('body: JSON.stringify(' + indentLines(JSON.stringify(val, null, 2), '  ') + ')');
          else opts.push('body: ' + jsq(b.body.text));
        } else if (b.body.kind === 'form') {
          var keys = {}, dup = false;
          b.body.fields.forEach(function (f) { if (keys[f[0]]) dup = true; keys[f[0]] = 1; });
          if (dup) opts.push('body: new URLSearchParams([\n' + b.body.fields.map(function (f) { return '    [' + jsq(f[0]) + ', ' + jsq(f[1]) + ']'; }).join(',\n') + '\n  ])');
          else opts.push('body: new URLSearchParams({\n' + b.body.fields.map(function (f) { return '    ' + jsq(f[0]) + ': ' + jsq(f[1]); }).join(',\n') + '\n  })');
        } else if (b.body.kind === 'multipart') opts.push('body: form');
      }
      if (b.cred) opts.push('credentials: "include"');
      lines = lines.concat(pre);
      var call = 'fetch(' + jsq(b.url) + (opts.length ? ', {\n  ' + opts.join(',\n  ') + '\n}' : '') + ')';
      lines.push('const response = await ' + call + ';');
      lines.push(b.method === 'HEAD' ? 'console.log(response.status);' : 'console.log(response.status, await response.text());');
      return lines.join('\n');
    }
    function pyStr(s) { return JSON.stringify(String(s)).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029'); }
    function pyLit(v, ind) {
      ind = ind || '';
      if (v === null || v === undefined) return 'None';
      if (v === true) return 'True';
      if (v === false) return 'False';
      if (typeof v === 'number') return isFinite(v) ? String(v) : 'None';
      if (typeof v === 'string') return pyStr(v);
      var inner = ind + '    ';
      if (Array.isArray(v)) {
        if (!v.length) return '[]';
        return '[\n' + v.map(function (x) { return inner + pyLit(x, inner); }).join(',\n') + ',\n' + ind + ']';
      }
      var ks = Object.keys(v);
      if (!ks.length) return '{}';
      return '{\n' + ks.map(function (k) { return inner + pyStr(k) + ': ' + pyLit(v[k], inner); }).join(',\n') + ',\n' + ind + '}';
    }
    function pyPairs(list) {
      var keys = {}, dup = false;
      list.forEach(function (f) { if (keys[f[0]]) dup = true; keys[f[0]] = 1; });
      if (dup) return '[\n' + list.map(function (f) { return '    (' + pyStr(f[0]) + ', ' + pyStr(f[1]) + '),'; }).join('\n') + '\n]';
      return '{\n' + list.map(function (f) { return '    ' + pyStr(f[0]) + ': ' + pyStr(f[1]) + ','; }).join('\n') + '\n}';
    }
    // Headers as a dict (repeated names are joined with ", " as HTTP allows).
    function pyDict(list) {
      var order = [], map = dict();
      list.forEach(function (h) { if (own(map, h[0])) map[h[0]] += ', ' + h[1]; else { map[h[0]] = h[1]; order.push(h[0]); } });
      return '{\n' + order.map(function (k) { return '    ' + pyStr(k) + ': ' + pyStr(map[k]) + ','; }).join('\n') + '\n}';
    }
    function toPython(b) {
      var L = ['import requests', '', 'url = ' + pyStr(b.url)], args = ['url'];
      var hs = headerLines(b);
      var m = lc(b.method), fn = METHODS.indexOf(b.method) >= 0 ? 'requests.' + m : 'requests.request';
      if (fn === 'requests.request') args.unshift(pyStr(b.method));
      if (hs.length) { L.push('headers = ' + pyDict(hs)); args.push('headers=headers'); }
      if (b.body) {
        if (b.body.kind === 'text') {
          var val;
          if (b.body.json) { try { val = JSON.parse(b.body.text); } catch (e) { val = undefined; } }
          if (val !== undefined) { L.push('payload = ' + pyLit(val)); args.push('json=payload'); }
          else { L.push('payload = ' + pyStr(b.body.text)); args.push('data=payload.encode("utf-8")'); }
        } else if (b.body.kind === 'form') {
          L.push('payload = ' + pyPairs(b.body.fields)); args.push('data=payload');
        } else if (b.body.kind === 'multipart') {
          var texts = [], files = [];
          b.body.parts.forEach(function (p) { if (p.file) files.push(p); else texts.push([p.k, p.v]); });
          if (texts.length) { L.push('data = ' + pyPairs(texts)); args.push('data=data'); }
          L.push('files = {\n' + files.map(function (p) { return '    ' + pyStr(p.k) + ': open(' + pyStr(p.fname || 'file') + ', "rb"),'; }).join('\n') + (files.length ? '\n' : '') + '}');
          args.push('files=files');
        }
      }
      if (b.basic) args.push('auth=(' + pyStr(b.basic.user) + ', ' + pyStr(b.basic.pass) + ')');
      args.push('timeout=' + (b.timeout || 30));
      L.push('');
      L.push('response = ' + fn + '(' + args.join(', ') + ')');
      L.push('print(response.status_code)');
      if (b.method !== 'HEAD') L.push('print(response.text)');
      return L.join('\n');
    }
    function toHttp(b) {
      var L = [b.method + ' ' + b.url];
      b.headers.forEach(function (h) {
        var v = h[1];
        // a {{secret}} left in Basic credentials: show what gets encoded, not base64 of the braces
        if (b.basic && lc(h[0]) === 'authorization' && (b.basic.user + b.basic.pass).indexOf('{{') >= 0) v = 'Basic base64(' + b.basic.user + ':' + b.basic.pass + ')';
        L.push(h[0] + ': ' + v);
      });
      if (b.body) {
        if (b.body.kind === 'text') { L.push(''); L.push(b.body.text); }
        else if (b.body.kind === 'form') { L.push(''); L.push(formEncode(b.body.fields)); }
        else if (b.body.kind === 'multipart') {
          L.push('Content-Type: multipart/form-data; boundary=----form');
          b.body.parts.forEach(function (p) {
            L.push(''); L.push('------form');
            L.push('Content-Disposition: form-data; name="' + p.k + '"' + (p.file ? '; filename="' + (p.fname || 'file') + '"' : ''));
            L.push(''); L.push(p.file ? '< ' + (p.fname || 'file') : p.v);
          });
          L.push('------form--');
        }
      }
      return L.join('\n');
    }

    // ---- notes: fences + where to insert --------------------------------------------------------------
    function fence(lang, text) {
      text = String(text == null ? '' : text).replace(/\r\n?/g, '\n').replace(/\n+$/, '');
      var run = 0, m, re = /`+/g;
      while ((m = re.exec(text))) run = Math.max(run, m[0].length);
      var f = new Array(Math.max(3, run + 1) + 1).join('`');
      return f + (lang || '') + '\n' + text + '\n' + f;
    }
    function langFor(kind, ct) {
      if (kind === 'json') return 'json';
      if (kind === 'html') return 'html';
      if (kind === 'xml') return 'xml';
      var m = mimeOf(ct);
      if (/javascript/.test(m)) return 'js';
      if (/css/.test(m)) return 'css';
      if (/csv/.test(m)) return 'csv';
      if (/yaml/.test(m)) return 'yaml';
      return 'text';
    }
    function insertPlan(lineText, lineFrom, lineTo, prevText, nextText, block) {
      var blank = function (s) { return s != null && !/\S/.test(s); };
      if (blank(lineText)) {
        var pre = prevText != null && !blank(prevText) ? '\n' : '';
        var post = nextText != null && !blank(nextText) ? '\n' : '';
        return { from: lineFrom, to: lineTo, insert: pre + block + post, cursor: pre.length + block.length };
      }
      var tail = nextText != null && !blank(nextText) ? '\n' : '';
      return { from: lineTo, to: lineTo, insert: '\n\n' + block + tail, cursor: 2 + block.length };
    }

    // ---- collections + environments (the synced state) -------------------------------------------------
    function emptyState() { return { cols: [], reqs: [], envs: [], gone: {} }; }
    function normVars(list) {
      var out = [];
      if (!Array.isArray(list)) return out;
      for (var i = 0; i < list.length && out.length < LIM.vars; i++) {
        var r = list[i], k, v, sec;
        if (Array.isArray(r)) { k = r[0]; v = r[1]; sec = r[2] === 1 || r[2] === true; }
        else if (isObj(r)) { k = r.k; v = r.v; sec = !!r.secret; }
        else continue;
        k = line1(k, LIM.key);
        v = sec ? '' : str(v, LIM.val);
        if (!k && !v) continue;
        out.push({ k: k, v: v, secret: sec });
      }
      return out;
    }
    function listOf(v) {
      if (Array.isArray(v)) return v;
      if (isObj(v)) return Object.keys(v).map(function (k) { return v[k]; });
      return [];
    }
    function normalize(data, now) {
      var st = emptyState();
      if (!isObj(data)) return st;
      now = now || Date.now();
      var gone = isObj(data.gone) ? data.gone : {}, ids = [];
      for (var g in gone) if (own(gone, g) && ID_RE.test(g)) { var t = ts(gone[g]); if (t && t > now - GONE_KEEP) ids.push([g, t]); }
      ids.sort(function (a, b) { return b[1] - a[1]; });
      ids.slice(0, LIM.gone).forEach(function (x) { st.gone[x[0]] = x[1]; });
      function take(list, max, mk) {
        var seen = dict(), out = [];
        listOf(list).forEach(function (r) {
          if (!isObj(r) || typeof r.id !== 'string' || !ID_RE.test(r.id)) return;
          var x = mk(r);
          if (own(st.gone, x.id) && st.gone[x.id] >= x.u) return;
          if (seen[x.id]) { if (x.u > seen[x.id].u) out[out.indexOf(seen[x.id])] = x, seen[x.id] = x; return; }
          seen[x.id] = x; out.push(x);
        });
        out.sort(byName);
        return out.slice(0, max);
      }
      st.cols = take(data.cols, LIM.cols, function (r) { return { id: r.id, name: line1(pick(r, 'name', 'n'), LIM.name) || 'Collection', u: ts(r.u) }; });
      st.reqs = take(data.reqs, LIM.reqs, function (r) {
        var q = normReq(r);
        q.id = r.id; q.name = line1(pick(r, 'name', 'n'), LIM.name) || 'Request'; q.u = ts(r.u);
        var c = pick(r, 'col', 'c');
        q.col = typeof c === 'string' && ID_RE.test(c) ? c : '';
        return q;
      });
      st.envs = take(data.envs, LIM.envs, function (r) {
        return { id: r.id, name: line1(pick(r, 'name', 'n'), LIM.name) || 'Environment', u: ts(r.u), vars: normVars(pick(r, 'vars', 'v')) };
      });
      return st;
    }
    function serReq(q) {
      var o = serContent(q);
      o.id = q.id; o.n = q.name; o.u = q.u;
      if (q.col) o.c = q.col;
      return o;
    }
    function serialize(st) {
      return {
        v: 1,
        cols: st.cols.map(function (c) { return { id: c.id, n: c.name, u: c.u }; }),
        reqs: st.reqs.map(serReq),
        envs: st.envs.map(function (e) {
          return { id: e.id, n: e.name, u: e.u, v: e.vars.map(function (r) { return r.secret ? [r.k, '', 1] : [r.k, r.v]; }) };
        }),
        gone: (function () { var g = {}; Object.keys(st.gone).sort().forEach(function (k) { g[k] = st.gone[k]; }); return g; })(),
      };
    }
    function same(a, b) { return JSON.stringify(serialize(a)) === JSON.stringify(serialize(b)); }
    function blobSize(st) { return JSON.stringify(serialize(st)).length; }
    // Newest edit wins per collection / request / environment; ties go to `remote`.
    function merge(local, remote) {
      var out = emptyState();
      [local.gone, remote.gone].forEach(function (g) { for (var x in g) if (own(g, x) && !(out.gone[x] >= g[x])) out.gone[x] = g[x]; });
      ['cols', 'reqs', 'envs'].forEach(function (kind) {
        var L = dict(), R = dict(), ids = [];
        local[kind].forEach(function (x) { L[x.id] = x; ids.push(x.id); });
        remote[kind].forEach(function (x) { R[x.id] = x; if (!L[x.id]) ids.push(x.id); });
        ids.forEach(function (id) {
          var a = L[id], b = R[id], w = a && b ? (a.u > b.u ? a : b) : (a || b);
          if (own(out.gone, id) && out.gone[id] >= w.u) return;
          out[kind].push(JSON.parse(JSON.stringify(w)));
        });
        out[kind].sort(byName);
      });
      return out;
    }
    function findById(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
    function tomb(st, id, now) { st.gone[id] = Math.max(st.gone[id] || 0, now); }
    function uniqueName(list, name, skipId) {
      var base = name, n = 2, taken = function (s) { return list.some(function (x) { return x.id !== skipId && lc(x.name) === lc(s); }); };
      while (taken(name)) name = base + ' (' + (n++) + ')';
      return name;
    }
    function addCol(st, name, now, id) {
      var c = { id: id || newId('c'), name: uniqueName(st.cols, line1(name, LIM.name) || 'Collection'), u: now };
      st.cols.push(c); st.cols.sort(byName);
      return c;
    }
    function renameCol(st, id, name, now) {
      var c = findById(st.cols, id);
      if (!c) return null;
      c.name = uniqueName(st.cols, line1(name, LIM.name) || c.name, id); c.u = now;
      st.cols.sort(byName);
      return c;
    }
    function deleteCol(st, id, now) {
      st.cols = st.cols.filter(function (c) { return c.id !== id; });
      tomb(st, id, now);
      st.reqs = st.reqs.filter(function (q) { if (q.col === id) { tomb(st, q.id, now); return false; } return true; });
    }
    // Upsert a request (content + name + collection) — returns the stored copy.
    function saveReq(st, q, now) {
      var s = cloneReq(q);
      s.id = q.id || newId('r'); s.name = line1(q.name, LIM.name) || 'Request'; s.col = q.col || ''; s.u = now;
      s.body.parts.forEach(function (p) { delete p.fid; });
      st.reqs = st.reqs.filter(function (x) { return x.id !== s.id; });
      st.reqs.push(s); st.reqs.sort(byName);
      delete st.gone[s.id];
      return s;
    }
    function deleteReq(st, id, now) { st.reqs = st.reqs.filter(function (q) { return q.id !== id; }); tomb(st, id, now); }
    function addEnv(st, name, now, id) {
      var e = { id: id || newId('e'), name: uniqueName(st.envs, line1(name, LIM.name) || 'Environment'), u: now, vars: [] };
      st.envs.push(e); st.envs.sort(byName);
      return e;
    }
    function deleteEnv(st, id, now, secrets) {
      st.envs = st.envs.filter(function (e) { return e.id !== id; });
      tomb(st, id, now);
      if (secrets) delete secrets[id];
    }
    // Why a save can't sync (too big), else ''.
    function saveProblem(st, q) {
      if (q && q.body && utf8Len(q.body.text || '') > LIM.syncBody) return 'The body is too big to save in a synced collection (' + Math.round(LIM.syncBody / 1000) + ' KB at most). Shorten it, or keep it as an unsaved request.';
      if (blobSize(st) > LIM.blob) return 'Your collections are full (' + Math.round(LIM.blob / 1000) + ' KB in all). Delete some requests or history-sized bodies first.';
      return '';
    }

    // ---- collection files ---------------------------------------------------------------------------
    function exportCol(st, colId, now) {
      var c = colId ? findById(st.cols, colId) : null;
      var reqs = st.reqs.filter(function (q) { return colId ? q.col === colId : !q.col || !findById(st.cols, q.col); });
      return {
        format: 'reqlab-collection', v: 1, name: c ? c.name : 'Unsorted', exported: new Date(now || Date.now()).toISOString(),
        requests: reqs.map(function (q) { var o = serContent(q); o.n = q.name; return o; }),
      };
    }
    function kvFrom(list, keyName, valName) {
      return listOf(list).filter(isObj).map(function (x) { return { k: str(x[keyName || 'key']), v: str(x[valName || 'value']), on: !x.disabled }; });
    }
    function authFrom(a) {
      var out = { type: 'none' };
      if (!isObj(a)) return out;
      var get = function (list, k) { var r = ''; listOf(list).forEach(function (x) { if (isObj(x) && x.key === k) r = str(x.value); }); return r; };
      if (a.type === 'bearer') { out.type = 'bearer'; out.token = get(a.bearer, 'token'); }
      else if (a.type === 'basic') { out.type = 'basic'; out.user = get(a.basic, 'username'); out.pass = get(a.basic, 'password'); }
      else if (a.type === 'apikey') { out.type = 'apikey'; out.key = get(a.apikey, 'key'); out.value = get(a.apikey, 'value'); out.in = get(a.apikey, 'in') === 'query' ? 'query' : 'header'; }
      return out;
    }
    // The common "v2.1 collection" JSON (info + item[], folders nested in item).
    function fromV21(data, warnings) {
      var out = [];
      (function walk(items, prefix) {
        listOf(items).forEach(function (it) {
          if (!isObj(it)) return;
          if (Array.isArray(it.item)) { walk(it.item, prefix + line1(it.name, 60) + ' / '); return; }
          var r = it.request;
          if (typeof r === 'string') r = { url: r, method: 'GET' };
          if (!isObj(r)) return;
          var q = blankReq();
          q.method = normMethod(r.method || 'GET');
          q.url = typeof r.url === 'string' ? r.url : isObj(r.url) ? str(r.url.raw) : '';
          q.params = parseQuery(splitUrl(q.url).query);
          q.headers = kvFrom(r.header);
          var b = r.body;
          if (isObj(b)) {
            if (b.mode === 'raw') {
              var lang = isObj(b.options) && isObj(b.options.raw) ? b.options.raw.language : '';
              q.body.text = str(b.raw);
              q.body.mode = lang === 'json' || looksJson(q.body.text) || /json/i.test(headerVal(q.headers, 'content-type')) ? 'json' : 'raw';
              if (q.body.mode === 'raw') q.body.ctype = lang === 'xml' ? 'application/xml' : lang === 'html' ? 'text/html' : lang === 'javascript' ? 'application/javascript' : 'text/plain';
            } else if (b.mode === 'urlencoded') { q.body.mode = 'form'; q.body.form = kvFrom(b.urlencoded); }
            else if (b.mode === 'formdata') {
              q.body.mode = 'multipart';
              q.body.parts = listOf(b.formdata).filter(isObj).map(function (x) {
                var file = x.type === 'file';
                var src = Array.isArray(x.src) ? x.src[0] : x.src;
                return { k: str(x.key), v: file ? '' : str(x.value), on: !x.disabled, file: file, fname: file ? str(src).split(/[\\/]/).pop() : '' };
              });
            } else if (b.mode === 'graphql' && isObj(b.graphql)) {
              q.body.mode = 'json';
              var vars = b.graphql.variables;
              try { vars = typeof vars === 'string' && vars.trim() ? JSON.parse(vars) : vars || undefined; } catch (e) { vars = undefined; }
              q.body.text = JSON.stringify({ query: str(b.graphql.query), variables: vars }, null, 2);
            } else if (b.mode && b.mode !== 'none') warnings.push('“' + line1(it.name, 60) + '”: a ' + b.mode + ' body can’t be imported.');
          }
          var au = authFrom(r.auth);
          if (au.type !== 'none') { var a = q.auth; Object.keys(au).forEach(function (k) { a[k] = au[k]; }); }
          var nq = normReq(q);
          nq.name = line1(prefix + (it.name || 'Request'), LIM.name);
          out.push(nq);
        });
      })(data.item, '');
      return out;
    }
    function importCollection(text) {
      var data;
      try { data = typeof text === 'string' ? JSON.parse(text) : text; } catch (e) { return { ok: false, error: 'That file isn’t valid JSON.' }; }
      var warnings = [], reqs = [], name = '', vars = [];
      if (isObj(data) && isObj(data.info) && Array.isArray(data.item)) {
        name = line1(data.info.name, LIM.name);
        reqs = fromV21(data, warnings);
        vars = listOf(data.variable).filter(isObj).map(function (x) { return { k: line1(x.key, LIM.key), v: str(x.value, LIM.val), secret: false }; }).filter(function (x) { return x.k; });
      } else {
        var list = Array.isArray(data) ? data : isObj(data) && Array.isArray(data.requests) ? data.requests : null;
        if (!list) return { ok: false, error: 'That JSON isn’t a collection.' };
        name = isObj(data) ? line1(data.name, LIM.name) : '';
        list.forEach(function (r) {
          if (!isObj(r)) return;
          var q = normReq(r);
          q.name = line1(pick(r, 'name', 'n'), LIM.name) || q.method + ' ' + q.url.replace(/^https?:\/\//, '').slice(0, 60);
          reqs.push(q);
        });
      }
      if (!reqs.length) return { ok: false, error: 'No requests found in that file.' };
      if (reqs.length > LIM.reqs) { reqs.length = LIM.reqs; warnings.push('Only the first ' + LIM.reqs + ' requests were imported.'); }
      return { ok: true, name: name || 'Imported', reqs: reqs, vars: vars, warnings: warnings };
    }

    // ---- history (device only) ------------------------------------------------------------------------
    function histEntry(q, res, now, id) {
      var c = serContent(q);
      if (c.b && c.b.t && c.b.t.length > LIM.histBody) { c.b.t = c.b.t.slice(0, LIM.histBody); c.b.cut = 1; }
      return { id: id || newId('h'), t: now, q: c, st: res.status || 0, ms: Math.round(res.ms || 0), sz: res.size || 0, err: res.err || '' };
    }
    function histAdd(list, e) {
      var out = [e].concat(Array.isArray(list) ? list : []);
      if (out.length > LIM.hist) out.length = LIM.hist;
      return out;
    }
    function normHist(list) {
      return (Array.isArray(list) ? list : []).filter(function (e) { return isObj(e) && isObj(e.q) && ts(e.t); }).slice(0, LIM.hist);
    }
    function timeAgo(t, now) {
      var s = Math.max(0, Math.round((now - t) / 1000));
      if (s < 45) return 'just now';
      if (s < 3600) return Math.max(1, Math.round(s / 60)) + 'm ago';
      if (s < 86400) return Math.round(s / 3600) + 'h ago';
      if (s < 86400 * 7) return Math.round(s / 86400) + 'd ago';
      var d = new Date(t);
      return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + ' ' + d.getDate();
    }
    function shortUrl(url) {
      var s = String(url || '').replace(/^https?:\/\//i, '');
      return s.length > 80 ? s.slice(0, 79) + '…' : s;
    }

    return {
      METHODS: METHODS, MODES: MODES, AUTHS: AUTHS, LIM: LIM,
      utf8Len: utf8Len, b64: b64, unb64: unb64, newId: newId,
      normKV: normKV, serKV: serKV, cloneKV: cloneKV, blankReq: blankReq, normReq: normReq, serContent: serContent, contentKey: contentKey,
      cloneReq: cloneReq, reqEqual: reqEqual,
      splitUrl: splitUrl, parseQuery: parseQuery, buildQuery: buildQuery, urlWithParams: urlWithParams, paramsFromUrl: paramsFromUrl,
      findVars: findVars, reqVars: reqVars, subst: subst, DYN: DYN,
      envVars: envVars, secretNames: secretNames, applyEnvRows: applyEnvRows, envRows: envRows, keepSecrets: keepSecrets,
      forbiddenHeader: forbiddenHeader, ensureScheme: ensureScheme, formEncode: formEncode, build: build, check: check,
      preflightReasons: preflightReasons, diagnose: diagnose,
      statusText: statusText, statusClass: statusClass, fmtBytes: fmtBytes, fmtMs: fmtMs, mimeOf: mimeOf, kindOf: kindOf,
      looksJson: looksJson, fileNameFor: fileNameFor, jsonSearch: jsonSearch, pathKey: pathKey,
      checkJson: checkJson, prettyJson: prettyJson,
      shellSplit: shellSplit, parseCurl: parseCurl, parseFetch: parseFetch, parseImport: parseImport, classifyBody: classifyBody,
      toCurl: toCurl, toFetch: toFetch, toPython: toPython, toHttp: toHttp,
      fence: fence, langFor: langFor, insertPlan: insertPlan,
      emptyState: emptyState, normalize: normalize, serialize: serialize, same: same, merge: merge, blobSize: blobSize,
      findById: findById, addCol: addCol, renameCol: renameCol, deleteCol: deleteCol, saveReq: saveReq, deleteReq: deleteReq,
      addEnv: addEnv, deleteEnv: deleteEnv, uniqueName: uniqueName, saveProblem: saveProblem,
      exportCol: exportCol, importCollection: importCollection,
      histEntry: histEntry, histAdd: histAdd, normHist: normHist, timeAgo: timeAgo, shortUrl: shortUrl,
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =========================================================================
  // Panel UI
  // =========================================================================
  var Cade = window.Cade;
  Cade.loadCSS('reqlab.css');

  var PANEL_ID = 'reqlab-panel';
  var TITLE = '🔌 Request Lab';
  var KEY = { draft: 'cade-reqlab-draft', prefs: 'cade-reqlab-prefs', secrets: 'cade-reqlab-secrets', shadow: 'cade-reqlab-shadow' };
  var HIST_KEY = 'cade-reqlab-history';
  var MAX_READ = 25 * 1048576;      // bytes read from one response
  var MAX_TEXT = 2 * 1048576;       // characters shown as text
  var MAX_HL = 400000;              // characters syntax-colored
  var MAX_INSERT = 64000;           // characters inserted into a note
  var TREE_PAGE = 100;              // children shown per container before "show more"

  var ICON = {
    lib: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 4.5h4v15h-4zM10.5 4.5h4v15h-4zM16.3 5.3l3.6-.9 3 13.9-3.6.9z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    more: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5.5" cy="12" r="1.7" fill="currentColor"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/><circle cx="18.5" cy="12" r="1.7" fill="currentColor"/></svg>',
    copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
    save: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5v10m-4-4 4 4 4-4M5 16.5v2A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    note: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 20H6.5A1.5 1.5 0 0 1 5 18.5v-13A1.5 1.5 0 0 1 6.5 4h11A1.5 1.5 0 0 1 19 5.5V13M8.5 8.5h7M8.5 12h4.5M18 15.5v5M15.5 18h5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5.5" y="10.5" width="13" height="9.5" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
    eye: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.8" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
    clip: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m19 11.5-7.1 7.1a4.5 4.5 0 0 1-6.4-6.4l7.4-7.4a3 3 0 0 1 4.2 4.2l-7.3 7.3a1.5 1.5 0 0 1-2.1-2.1l6.6-6.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };
  var HEADER_NAMES = ['Accept', 'Accept-Language', 'Authorization', 'Cache-Control', 'Content-Type', 'If-Match', 'If-None-Match',
    'If-Modified-Since', 'Idempotency-Key', 'Origin', 'Prefer', 'Range', 'X-API-Key', 'X-Requested-With', 'X-Request-ID'];
  var CTYPES = ['text/plain', 'application/xml', 'text/xml', 'text/html', 'text/csv', 'application/javascript', 'application/x-www-form-urlencoded', 'application/graphql', 'application/x-ndjson'];
  var MODE_LABEL = { none: 'None', json: 'JSON', form: 'Form', multipart: 'Multipart', raw: 'Raw' };
  var AUTH_LABEL = { none: 'None', bearer: 'Bearer token', basic: 'Basic', apikey: 'API key' };

  var blob = null, state = null, secrets = {}, hist = null, histLoading = null, P = null;
  var draft = null;                  // { req, link, base }
  var prefs = { env: '', tab: 'params', rtab: 'body', jview: 'tree', hview: 'raw', lib: 'cols', open: {}, code: 'curl' };
  var files = {};                    // fid → File picked for a multipart field (memory only)

  // ---- small utils ------------------------------------------------------------------------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 2000); } catch (e) {} }
  function haptic(ms) { try { if (Cade.haptic) Cade.haptic(ms); } catch (e) {} }
  function now() { return Date.now(); }
  function q1(sel) { return P ? P.el.querySelector(sel) : null; }
  function isMin() { return !!(P && Cade.isMinimized && Cade.isMinimized(P.el)); }
  function doc() { return P ? P.el.ownerDocument : document; }
  function readJSON(k, def) { try { var v = JSON.parse(Cade.store.get(k) || 'null'); return v == null ? def : v; } catch (e) { return def; } }
  function writeJSON(k, v) { try { Cade.store.set(k, JSON.stringify(v)); } catch (e) {} }
  function mcls(m) { return Model.METHODS.indexOf(m) >= 0 ? m.toLowerCase() : 'other'; }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function activeEnv() { return prefs.env ? Model.findById(state.envs, prefs.env) : null; }
  function curVars() { return Model.envVars(activeEnv(), secrets); }
  function maskSet() { return Model.secretNames(activeEnv()); }
  function linked() { return draft && draft.link ? Model.findById(state.reqs, draft.link) : null; }
  function isDirty() { var s = linked(); return !!s && Model.contentKey(draft.req) !== Model.contentKey(s); }
  function colName(id) { var c = id ? Model.findById(state.cols, id) : null; return c ? c.name : ''; }
  function fid() { return 'f' + Math.random().toString(36).slice(2, 10); }
  function inPanelInput() {
    var a = doc().activeElement;
    return !!(P && a && P.el.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
  }

  // A re-render removed the focused element: keep focus in the panel so Escape and the shortcuts still work.
  function keepFocus() {
    if (!P) return;
    var a = doc().activeElement;
    if (a && a !== doc().body && a.isConnected && P.el.contains(a)) return;
    if (a && a !== doc().body && a.isConnected) return;   // focus moved elsewhere on purpose
    var t = P.sheet ? q1('.rl-sheet .rl-back') : q1('.rl-root');
    if (t) try { t.focus({ preventScroll: true }); } catch (e) {}
  }
  function copyText(text, what) {
    var done = function () { toast((what || 'Copied') + ' — on the clipboard', 'success', 1600); };
    var fallback = function () {
      var d = doc(), ta = d.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; ta.style.top = '0';
      d.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = d.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      if (ok) done(); else toast('Couldn’t copy — select the text and copy it by hand', 'error', 2600);
    };
    try {
      var nav = doc().defaultView.navigator;
      if (nav.clipboard && nav.clipboard.writeText) nav.clipboard.writeText(text).then(done, fallback);
      else fallback();
    } catch (e) { fallback(); }
  }
  function download(bytesOrText, name, type) {
    try {
      var d = doc(), w = d.defaultView;
      var b = new w.Blob([bytesOrText], { type: type || 'application/octet-stream' });
      var url = w.URL.createObjectURL(b), a = d.createElement('a');
      a.href = url; a.download = name; a.rel = 'noopener'; a.style.display = 'none';
      d.body.appendChild(a); a.click();
      setTimeout(function () { a.remove(); w.URL.revokeObjectURL(url); }, 1500);
      toast('Saved ' + name, 'success', 1800);
    } catch (e) { toast('Couldn’t save the file', 'error'); }
  }
  function insertIntoNote(block, what) {
    var ed = Cade.editor;
    if (!ed) { toast('Open a note first', 'error'); return false; }
    if (ed.state.readOnly) { toast('Read-only mode — editing is locked', 'error', 2000); return false; }
    var d = ed.state.doc, line = d.lineAt(ed.state.selection.main.head);
    var prev = line.number > 1 ? d.line(line.number - 1).text : null, next = line.number < d.lines ? d.line(line.number + 1).text : null;
    var plan = Model.insertPlan(line.text, line.from, line.to, prev, next, block);
    ed.dispatch({ changes: { from: plan.from, to: plan.to, insert: plan.insert }, selection: { anchor: plan.from + plan.cursor }, scrollIntoView: true, userEvent: 'input.reqlab' });
    toast((what || 'Inserted') + ' into the note — Ctrl+Z to undo', 'success', 2000);
    return true;
  }

  // ---- data: synced blob + shadow, secrets, prefs, draft, history ----------------------------------------------
  function load() {
    if (state) return;
    var shadow = readJSON(KEY.shadow, null), t = now();
    blob = Cade.syncedBlob('reqlab', { onChange: onRemote });
    var cur = Model.normalize(blob.get(), t);
    state = shadow ? Model.merge(Model.normalize(shadow, t), cur) : cur;
    if (shadow && !Model.same(state, cur)) persist();
    var s = readJSON(KEY.secrets, {});
    secrets = s && typeof s === 'object' && !Array.isArray(s) ? s : {};
    var p = readJSON(KEY.prefs, {});
    if (p && typeof p === 'object') Object.keys(prefs).forEach(function (k) { if (p[k] != null && typeof p[k] === typeof prefs[k]) prefs[k] = p[k]; });
    if (prefs.env && !Model.findById(state.envs, prefs.env)) prefs.env = '';
    var d = readJSON(KEY.draft, null);
    draft = { req: Model.normReq(d && d.q), link: d && typeof d.link === 'string' ? d.link : '', base: d && typeof d.base === 'string' ? d.base : '' };
    if (draft.link && !linked()) draft.link = '';
  }
  function persist() {
    var ser = Model.serialize(state);
    try { blob.set(ser); } catch (e) {}
    writeJSON(KEY.shadow, ser);
  }
  function saveSecrets() { writeJSON(KEY.secrets, secrets); }
  function savePrefs() { writeJSON(KEY.prefs, prefs); }
  function saveDraftSoon() {
    if (!P) { saveDraftNow(); return; }
    clearTimeout(P.draftT);
    P.draftT = setTimeout(saveDraftNow, 300);
  }
  function saveDraftNow() {
    if (P) { clearTimeout(P.draftT); P.draftT = 0; }
    if (!draft) return;
    var c = Model.serContent(draft.req);
    if (c.b && c.b.t && c.b.t.length > 200000) c.b.t = c.b.t.slice(0, 200000);
    writeJSON(KEY.draft, { q: c, link: draft.link, base: draft.base });
  }
  function onRemote(data) {
    var remote = Model.normalize(data, now()), before = state || Model.emptyState();
    state = Model.merge(before, remote);
    if (Model.keepSecrets(before, state, secrets)) saveSecrets();
    if (!Model.same(state, remote)) persist(); else writeJSON(KEY.shadow, Model.serialize(state));
    if (prefs.env && !Model.findById(state.envs, prefs.env)) { prefs.env = ''; savePrefs(); }
    if (draft && draft.link) {
      var s = linked();
      if (!s) { draft.link = ''; draft.base = ''; saveDraftNow(); toast('The saved request was deleted on another device — your copy stays here, unsaved', 'info', 3200); }
      else if (Model.contentKey(draft.req) === draft.base && Model.contentKey(s) !== draft.base && !inPanelInput()) {
        draft.req = Model.cloneReq(s); draft.base = Model.contentKey(s); saveDraftNow();
        if (P) renderReq();
      }
    }
    if (!P) return;
    renderMeta();
    if (P.sheet && P.sheet !== 'code' && P.sheet !== 'import' && !(P.sheet === 'env' && inPanelInput())) renderSheet();
  }
  function loadHist() {
    if (hist) return Promise.resolve(hist);
    if (histLoading) return histLoading;
    histLoading = Promise.resolve().then(function () { return Cade.idbStore ? Cade.idbStore.get(HIST_KEY) : null; })
      .then(function (v) { hist = Model.normHist(v); return hist; }, function () { hist = []; return hist; });
    return histLoading;
  }
  function saveHist() {
    try { if (Cade.idbStore) Cade.idbStore.set(HIST_KEY, hist || []); } catch (e) {}
  }

  // ---- the request editor ------------------------------------------------------------------------------
  function methodOptions(m) {
    var list = Model.METHODS.slice();
    if (list.indexOf(m) < 0) list.push(m);
    return list.map(function (x) { return '<option value="' + esc(x) + '"' + (x === m ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') +
      '<option value="__custom">Other…</option>';
  }
  function envOptions() {
    var h = '<option value="">None</option>';
    state.envs.forEach(function (e) { h += '<option value="' + esc(e.id) + '"' + (e.id === prefs.env ? ' selected' : '') + '>' + esc(e.name) + '</option>'; });
    return h + '<option value="__manage">Edit environments…</option>';
  }
  function metaHtml() {
    var s = linked(), dirty = isDirty(), cn = s ? colName(s.col) : '';
    var crumb = s ? (cn ? '<span class="rl-crumb-c">' + esc(cn) + ' /</span> ' : '') + '<b>' + esc(s.name) + '</b>' : '<b class="rl-unsaved">Unsaved request</b>';
    return '<button type="button" class="rl-crumb" data-act="lib" title="Collections and history">' + crumb +
      (dirty ? '<i class="rl-dot" title="Unsaved changes" aria-label="unsaved changes"></i>' : '') + '</button>' +
      '<button type="button" class="rl-btn sm' + (dirty || !s ? '' : ' quiet') + '" data-act="save" title="Save (Ctrl+S)">' + (s ? (dirty ? 'Save' : 'Saved') : 'Save…') + '</button>' +
      '<label class="rl-envwrap" title="Active environment"><span class="rl-micro">Env</span>' +
      '<select class="rl-env" data-f="env" aria-label="Environment">' + envOptions() + '</select></label>';
  }
  function renderMeta() {
    var m = q1('.rl-meta');
    if (m) m.innerHTML = metaHtml();
  }
  function tabInfo(id) {
    var q = draft.req;
    if (id === 'params') { var n = q.params.filter(function (r) { return r.on && (r.k || r.v); }).length; return n ? String(n) : ''; }
    if (id === 'headers') { var h = q.headers.filter(function (r) { return r.on && r.k; }).length; return h ? String(h) : ''; }
    if (id === 'body') return q.body.mode === 'none' ? '' : MODE_LABEL[q.body.mode];
    if (id === 'auth') return q.auth.type === 'none' ? '' : { bearer: 'Bearer', basic: 'Basic', apikey: 'Key' }[q.auth.type];
    return '';
  }
  function tabsHtml() {
    return [['params', 'Params'], ['headers', 'Headers'], ['body', 'Body'], ['auth', 'Auth'], ['more', 'More']].map(function (t) {
      var info = tabInfo(t[0]), on = prefs.tab === t[0];
      return '<button type="button" role="tab" class="rl-tab' + (on ? ' on' : '') + '" data-act="tab" data-v="' + t[0] + '" aria-selected="' + on + '">' +
        t[1] + (info ? '<span class="rl-cnt">' + esc(info) + '</span>' : '') + '</button>';
    }).join('');
  }
  function renderTabs() { var t = q1('.rl-tabs'); if (t) t.innerHTML = tabsHtml(); }

  function kvRow(kind, r, i, opts) {
    var isNew = i === 'new';
    var h = '<div class="rl-kvr' + (isNew ? ' new' : '') + (r.on || isNew ? '' : ' off') + '" data-i="' + i + '">' +
      '<label class="rl-ck" title="' + (isNew ? '' : 'Include this row') + '"><input type="checkbox" data-kvf="on"' + (r.on || isNew ? ' checked' : '') + (isNew ? ' disabled tabindex="-1"' : '') + ' aria-label="Include"></label>' +
      '<input class="rl-in rl-k" data-kvf="k" value="' + esc(r.k) + '" placeholder="' + esc(opts.kp || 'Key') + '" autocomplete="off" autocapitalize="off" spellcheck="false"' + (opts.list ? ' list="' + opts.list + '"' : '') + ' aria-label="' + esc(opts.kp || 'Key') + '">';
    if (kind === 'parts' && r.file) {
      h += '<button type="button" class="rl-file' + (r.fid && files[r.fid] ? ' got' : '') + '" data-act="mp-pick">' + ICON.clip +
        '<span>' + esc(r.fid && files[r.fid] ? r.fname : r.fname ? r.fname + ' — pick again' : 'Choose a file') + '</span></button>';
    } else {
      h += '<input class="rl-in rl-v" data-kvf="v" value="' + esc(r.v) + '" placeholder="' + esc(opts.vp || 'Value') + '" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="' + esc(opts.vp || 'Value') + '">';
    }
    if (kind === 'parts') {
      h += '<select class="rl-ptype" data-kvf="type" aria-label="Field type"' + (isNew ? ' tabindex="-1"' : '') + '><option value="text"' + (r.file ? '' : ' selected') + '>Text</option><option value="file"' + (r.file ? ' selected' : '') + '>File</option></select>';
    }
    h += isNew ? '<span class="rl-x ghost" aria-hidden="true"></span>' : '<button type="button" class="rl-x" data-act="kv-del" title="Remove" aria-label="Remove row">' + ICON.x + '</button>';
    if (kind === 'headers' && !isNew && r.k && Model.forbiddenHeader(r.k)) h += '<div class="rl-kvwarn">The browser won’t send “' + esc(r.k) + '” — it sets that header itself.</div>';
    return h + '</div>';
  }
  function kvTable(kind, rows, opts) {
    opts = opts || {};
    var h = '<div class="rl-kv" data-kv="' + kind + '">';
    rows.forEach(function (r, i) { h += kvRow(kind, r, i, opts); });
    h += kvRow(kind, { k: '', v: '', on: true, file: false }, 'new', opts);
    return h + '</div>';
  }
  function kvList(kind) {
    var q = draft.req;
    return kind === 'params' ? q.params : kind === 'headers' ? q.headers : kind === 'form' ? q.body.form : q.body.parts;
  }
  function autoHeadersHtml() {
    var b = Model.build(draft.req, curVars(), { keep: maskSet() }), mine = {};
    draft.req.headers.forEach(function (r) { if (r.on && r.k) mine[r.k.trim().toLowerCase() + '=' + r.v] = 1; });
    var extra = b.headers.filter(function (h) { return !mine[h[0].toLowerCase() + '=' + h[1]]; }).map(function (h) {
      var v = h[0].toLowerCase() === 'authorization' ? h[1].split(' ')[0] + ' …' : h[1];
      return '<code>' + esc(h[0]) + ': ' + esc(v.length > 60 ? v.slice(0, 59) + '…' : v) + '</code>';
    });
    return extra.length ? '<div class="rl-help">Also sent, from Body / Auth: ' + extra.join(' ') + '</div>' : '';
  }
  function jsonStatusHtml() {
    var r = Model.checkJson(draft.req.body.text);
    if (r.empty) return '<span class="rl-jst">Empty — nothing will be sent</span>';
    if (r.ok) return '<span class="rl-jst ok">✓ Valid JSON</span>';
    return '<span class="rl-jst bad">' + (r.line ? 'Line ' + r.line + ': ' : '') + esc(r.error) + '</span>';
  }
  function bodyHtml() {
    var b = draft.req.body, h = '<div class="rl-seg rl-modes" role="radiogroup" aria-label="Body type">';
    Model.MODES.forEach(function (m) {
      h += '<button type="button" role="radio" aria-checked="' + (b.mode === m) + '" class="' + (b.mode === m ? 'on' : '') + '" data-act="mode" data-v="' + m + '">' + MODE_LABEL[m] + '</button>';
    });
    h += '</div>';
    if (b.mode === 'none') h += '<div class="rl-help">No body. GET and HEAD requests can’t carry one in a browser.</div>';
    else if (b.mode === 'json') {
      h += '<textarea class="rl-code" data-f="body.text" rows="9" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder=\'{ "name": "value", "id": {{id}} }\' aria-label="JSON body">' + esc(b.text) + '</textarea>' +
        '<div class="rl-jbar"><span class="rl-jstw">' + jsonStatusHtml() + '</span><span class="rl-sp"></span>' +
        '<button type="button" class="rl-btn sm" data-act="json-min">Minify</button><button type="button" class="rl-btn sm" data-act="json-pretty">Pretty</button></div>';
    } else if (b.mode === 'raw') {
      h += '<textarea class="rl-code" data-f="body.text" rows="9" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Body text">' + esc(b.text) + '</textarea>' +
        '<label class="rl-field"><span class="rl-micro">Content-Type</span><input class="rl-in" data-f="body.ctype" list="rl-ctypes" value="' + esc(b.ctype) + '" autocomplete="off" autocapitalize="off" spellcheck="false"></label>';
    } else if (b.mode === 'form') {
      h += kvTable('form', b.form, { kp: 'Field', vp: 'Value' }) + '<div class="rl-help">Sent as application/x-www-form-urlencoded.</div>';
    } else {
      h += kvTable('parts', b.parts, { kp: 'Field', vp: 'Value' }) +
        '<div class="rl-help">Sent as multipart/form-data. Picked files stay in memory only — saved requests remember the file name, so pick it again next time.</div>';
    }
    if (b.mode !== 'none' && (draft.req.method === 'GET' || draft.req.method === 'HEAD')) h += '<div class="rl-warn">' + draft.req.method + ' requests can’t carry a body in a browser — pick POST, PUT or PATCH, or this body is left out.</div>';
    return h;
  }
  function pwField(f, val, label) {
    return '<label class="rl-field"><span class="rl-micro">' + label + '</span><span class="rl-pw"><input class="rl-in" type="password" data-f="' + f + '" value="' + esc(val) + '" autocomplete="off" autocapitalize="off" spellcheck="false">' +
      '<button type="button" class="rl-ib" data-act="reveal" title="Show" aria-label="Show">' + ICON.eye + '</button></span></label>';
  }
  function authHtml() {
    var a = draft.req.auth, h = '<label class="rl-field"><span class="rl-micro">Type</span><select class="rl-sel" data-f="auth.type">';
    Model.AUTHS.forEach(function (t) { h += '<option value="' + t + '"' + (a.type === t ? ' selected' : '') + '>' + AUTH_LABEL[t] + '</option>'; });
    h += '</select></label>';
    if (a.type === 'bearer') h += pwField('auth.token', a.token, 'Token') + '<div class="rl-help">Sent as <code>Authorization: Bearer …</code></div>';
    else if (a.type === 'basic') {
      h += '<label class="rl-field"><span class="rl-micro">Username</span><input class="rl-in" data-f="auth.user" value="' + esc(a.user) + '" autocomplete="off" autocapitalize="off" spellcheck="false"></label>' +
        pwField('auth.pass', a.pass, 'Password') + '<div class="rl-help">Sent as <code>Authorization: Basic …</code> (base64 of user:password).</div>';
    } else if (a.type === 'apikey') {
      h += '<label class="rl-field"><span class="rl-micro">Key name</span><input class="rl-in" data-f="auth.key" value="' + esc(a.key) + '" placeholder="X-API-Key" autocomplete="off" autocapitalize="off" spellcheck="false"></label>' +
        pwField('auth.value', a.value, 'Value') +
        '<div class="rl-field"><span class="rl-micro">Add to</span><div class="rl-seg" role="radiogroup" aria-label="Add the key to">' +
        '<button type="button" role="radio" class="' + (a.in !== 'query' ? 'on' : '') + '" aria-checked="' + (a.in !== 'query') + '" data-act="key-in" data-v="header">Header</button>' +
        '<button type="button" role="radio" class="' + (a.in === 'query' ? 'on' : '') + '" aria-checked="' + (a.in === 'query') + '" data-act="key-in" data-v="query">Query</button></div></div>';
    } else h += '<div class="rl-help">No auth helper. You can still add an Authorization header by hand.</div>';
    if (a.type !== 'none') h += '<div class="rl-tip">' + ICON.lock + '<span>Keep tokens out of synced collections: write <code>{{token}}</code> here and mark that variable <b>secret</b> in an environment — its value then stays on this device.</span></div>';
    return h;
  }
  function moreHtml() {
    var o = draft.req.opt;
    return '<label class="rl-field row"><span class="rl-micro">Timeout</span><span class="rl-numw"><input class="rl-in rl-num" type="number" inputmode="numeric" min="1" max="600" step="1" data-f="opt.timeout" value="' + o.timeout + '"> <span class="rl-unit">seconds</span></span></label>' +
      '<label class="rl-check"><input type="checkbox" data-f="opt.cred"' + (o.cred ? ' checked' : '') + '><span><b>Send cookies</b> — include this browser’s cookies for that site (the API must allow credentials for this origin).</span></label>' +
      '<div class="rl-help">Requests go straight from this browser with fetch — there’s no proxy. Another site’s API answers only if it allows requests from <code>' + esc(location.origin) + '</code> (CORS); otherwise copy the request as cURL and run it in a terminal.</div>';
  }
  function tabBodyHtml() {
    var q = draft.req;
    switch (prefs.tab) {
      case 'headers': return kvTable('headers', q.headers, { kp: 'Header', vp: 'Value', list: 'rl-hnames' }) + '<div class="rl-autoh">' + autoHeadersHtml() + '</div>';
      case 'body': return bodyHtml();
      case 'auth': return authHtml();
      case 'more': return moreHtml();
      default: return kvTable('params', q.params, { kp: 'Param', vp: 'Value' }) + '<div class="rl-help">Rows and the URL stay in sync — edit either one. Untick a row to leave it out without deleting it.</div>';
    }
  }
  function renderTabBody() {
    var t = q1('.rl-tabbody');
    if (t) { t.innerHTML = tabBodyHtml(); t.setAttribute('data-tab', prefs.tab); keepFocus(); }
  }
  function resolvedHtml() {
    var q = draft.req, url = q.url.trim();
    if (!url) return '';
    var b = Model.build(q, curVars(), { keep: maskSet() }), h = '';
    var showUrl = url.indexOf('{{') >= 0 || b.url !== url || q.auth.type === 'apikey' && q.auth.in === 'query';
    if (showUrl) h += '<div class="rl-resurl"><span class="rl-micro">Sends to</span> <code>' + esc(b.url) + '</code></div>';
    var miss = b.missing.filter(function (n) { return n.charAt(0) !== '$'; });
    if (miss.length) {
      h += '<div class="rl-miss">' + miss.map(function (n) { return '<span class="rl-chip warn">{{' + esc(n) + '}}</span>'; }).join(' ') +
        ' <span>' + (miss.length === 1 ? 'isn’t' : 'aren’t') + ' set' + (activeEnv() ? ' in “' + esc(activeEnv().name) + '”' : ' — pick an environment') + '</span></div>';
    }
    if (P && P.reqErr) h += '<div class="rl-reqerr" role="alert">' + esc(P.reqErr) + '</div>';
    return h;
  }
  function renderResolved() { var r = q1('.rl-resolved'); if (r) r.innerHTML = resolvedHtml(); }
  function sendBtnHtml() {
    return P && P.sending ? '<button type="button" class="rl-send stop" data-act="send" title="Cancel">Cancel</button>'
      : '<button type="button" class="rl-send" data-act="send" title="Send (Ctrl+Enter)">Send</button>';
  }
  function renderReq() {
    var box = q1('.rl-req');
    if (!box) return;
    var q = draft.req;
    box.innerHTML = '<div class="rl-meta">' + metaHtml() + '</div>' +
      '<div class="rl-bar">' +
      '<select class="rl-method rl-m-' + mcls(q.method) + '" data-f="method" aria-label="Method">' + methodOptions(q.method) + '</select>' +
      '<input class="rl-url" data-f="url" type="text" inputmode="url" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="https://api.example.com/items?page=1" value="' + esc(q.url) + '" aria-label="Request URL">' +
      '<span class="rl-sendw">' + sendBtnHtml() + '</span>' +
      '</div>' +
      '<div class="rl-resolved" aria-live="polite">' + resolvedHtml() + '</div>' +
      '<div class="rl-tabs" role="tablist" aria-label="Request parts">' + tabsHtml() + '</div>' +
      '<div class="rl-tabbody" data-tab="' + prefs.tab + '">' + tabBodyHtml() + '</div>';
  }
  function edited(opts) {
    opts = opts || {};
    if (P) P.reqErr = '';
    saveDraftSoon();
    renderTabs();
    if (!opts.noResolved) renderResolved();
    var m = q1('.rl-meta');
    if (m && !(m.contains(doc().activeElement) && doc().activeElement.tagName === 'SELECT')) renderMeta();
    if (prefs.tab === 'headers' && !opts.keepAuto) { var a = q1('.rl-autoh'); if (a) a.innerHTML = autoHeadersHtml(); }
  }

  // field edits (data-f)
  function setField(f, el) {
    var q = draft.req, v = el.type === 'checkbox' ? el.checked : el.value;
    switch (f) {
      case 'url':
        q.url = String(v).replace(/[\r\n]+/g, '');
        q.params = Model.paramsFromUrl(q.url, q.params);
        if (prefs.tab === 'params') renderTabBody();
        break;
      case 'body.text':
        q.body.text = v;
        if (q.body.mode === 'json') { var st = q1('.rl-jstw'); if (st) st.innerHTML = jsonStatusHtml(); }
        break;
      case 'body.ctype': q.body.ctype = String(v).trim() || 'text/plain'; break;
      case 'auth.token': case 'auth.user': case 'auth.pass': case 'auth.key': case 'auth.value':
        q.auth[f.slice(5)] = v; break;
      case 'opt.timeout': q.opt.timeout = Math.max(1, Math.min(600, Math.round(+v) || 30)); break;
      case 'opt.cred': q.opt.cred = !!v; break;
      default: return;
    }
    edited();
  }
  function onFieldChange(f, el) {
    var q = draft.req;
    if (f === 'method') {
      if (el.value === '__custom') {
        el.value = q.method;
        ask({ title: 'Custom method', label: 'Method', value: q.method === 'GET' ? '' : q.method, placeholder: 'PURGE', ok: 'Use' }).then(function (m) {
          if (m == null || !P) return;
          m = String(m).trim().toUpperCase();
          if (!/^[A-Z][A-Z0-9_-]{0,19}$/.test(m)) { toast('A method is one word of letters, like PURGE', 'error'); return; }
          q.method = m; renderReq(); edited();
        });
        return;
      }
      q.method = el.value;
      el.className = 'rl-method rl-m-' + mcls(q.method);
      if (prefs.tab === 'body') renderTabBody();
      edited();
    } else if (f === 'env') {
      if (el.value === '__manage') { el.value = prefs.env; openSheet('envs'); return; }
      prefs.env = el.value; savePrefs();
      renderResolved();
      if (prefs.tab === 'headers') { var a = q1('.rl-autoh'); if (a) a.innerHTML = autoHeadersHtml(); }
    } else if (f === 'auth.type') {
      q.auth.type = el.value; renderTabBody(); edited();
    } else if (f === 'opt.timeout') {
      el.value = q.opt.timeout;
    }
  }

  // key / value rows
  function kvInput(el) {
    var tbl = el.closest('[data-kv]'), row = el.closest('[data-i]');
    if (!tbl || !row) return;
    var kind = tbl.getAttribute('data-kv'), list = kvList(kind), f = el.getAttribute('data-kvf'), i = row.getAttribute('data-i');
    var r;
    if (i === 'new') {
      if (f !== 'k' && f !== 'v') return;
      r = { k: '', v: '', on: true };
      if (kind === 'parts') { r.file = false; r.fname = ''; }
      list.push(r);
      i = String(list.length - 1);
      row.setAttribute('data-i', i);
      row.classList.remove('new');
      var ck = row.querySelector('[data-kvf="on"]');
      if (ck) { ck.disabled = false; ck.removeAttribute('tabindex'); }
      var ps = row.querySelector('[data-kvf="type"]');
      if (ps) ps.removeAttribute('tabindex');
      var gx = row.querySelector('.rl-x.ghost');
      if (gx) gx.outerHTML = '<button type="button" class="rl-x" data-act="kv-del" title="Remove" aria-label="Remove row">' + ICON.x + '</button>';
      var opts = kind === 'headers' ? { kp: 'Header', vp: 'Value', list: 'rl-hnames' } : kind === 'params' ? { kp: 'Param', vp: 'Value' } : { kp: 'Field', vp: 'Value' };
      tbl.insertAdjacentHTML('beforeend', kvRow(kind, { k: '', v: '', on: true, file: false }, 'new', opts));
    } else r = list[+i];
    if (!r) return;
    if (f === 'k') r.k = el.value;
    else if (f === 'v') { r.v = el.value; if (r.eq === false) delete r.eq; }
    else if (f === 'on') { r.on = el.checked; row.classList.toggle('off', !r.on); }
    else if (f === 'type') { r.file = el.value === 'file'; if (!r.file) { r.fname = ''; delete r.fid; } else r.v = ''; renderTabBody(); }
    if (kind === 'params') {
      draft.req.url = Model.urlWithParams(draft.req.url, draft.req.params);
      var u = q1('.rl-url');
      if (u && u !== doc().activeElement) u.value = draft.req.url;
    }
    if (kind === 'headers' && f === 'k') {
      var w = row.querySelector('.rl-kvwarn'), bad = r.k && Model.forbiddenHeader(r.k);
      if (bad && !w) row.insertAdjacentHTML('beforeend', '<div class="rl-kvwarn"></div>');
      w = row.querySelector('.rl-kvwarn');
      if (w) { if (bad) w.textContent = 'The browser won’t send “' + r.k + '” — it sets that header itself.'; else w.remove(); }
    }
    edited();
  }
  function kvDelete(btn) {
    var tbl = btn.closest('[data-kv]'), row = btn.closest('[data-i]');
    if (!tbl || !row) return;
    var kind = tbl.getAttribute('data-kv'), list = kvList(kind), i = +row.getAttribute('data-i');
    if (!(i >= 0 && i < list.length)) return;
    list.splice(i, 1);
    if (kind === 'params') { draft.req.url = Model.urlWithParams(draft.req.url, draft.req.params); var u = q1('.rl-url'); if (u) u.value = draft.req.url; }
    renderTabBody();
    var rows = q1('[data-kv="' + kind + '"]');
    var next = rows && (rows.querySelector('[data-i="' + Math.min(i, list.length - 1) + '"] .rl-x') || rows.querySelector('.rl-kvr.new .rl-k'));
    if (next) try { next.focus({ preventScroll: true }); } catch (e) {}
    edited();
  }
  function pickFile(btn) {
    var row = btn.closest('[data-i]'), r = draft.req.body.parts[+row.getAttribute('data-i')];
    if (!r) return;
    var inp = doc().createElement('input');
    inp.type = 'file'; inp.style.display = 'none';
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0];
      inp.remove();
      if (!f || !P) return;
      var id = r.fid || fid();
      files[id] = f; r.fid = id; r.fname = f.name; r.file = true;
      renderTabBody(); edited();
    });
    P.el.appendChild(inp);
    inp.click();
  }

  // ---- sending -----------------------------------------------------------------------------------------
  function decode(bytes, ct) {
    var cs = (/charset\s*=\s*"?([\w.:-]+)/i.exec(ct || '') || [])[1] || 'utf-8';
    try { return new TextDecoder(cs).decode(bytes); } catch (e) { return new TextDecoder('utf-8').decode(bytes); }
  }
  function sniffText(bytes) {
    var n = Math.min(bytes.length, 4096);
    for (var i = 0; i < n; i++) if (bytes[i] === 0) return null;
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch (e) { return null; }
  }
  function readBody(res, run) {
    if (!res.body || !res.body.getReader) return res.arrayBuffer().then(function (ab) { return { bytes: new Uint8Array(ab), cut: false }; });
    var reader = res.body.getReader(), chunks = [], n = 0;
    run.reader = reader;
    function step() {
      return reader.read().then(function (r) {
        if (r.done) return false;
        chunks.push(r.value); n += r.value.length; run.got = n;
        if (n > MAX_READ) { try { reader.cancel(); } catch (e) {} return true; }
        return step();
      });
    }
    return step().then(function (cut) {
      var out = new Uint8Array(Math.min(n, MAX_READ + 65536)), o = 0;
      for (var i = 0; i < chunks.length && o < out.length; i++) { var c = chunks[i]; if (o + c.length > out.length) c = c.subarray(0, out.length - o); out.set(c, o); o += c.length; }
      return { bytes: o < out.length ? out.subarray(0, o) : out, cut: cut };
    });
  }
  function clearResp() {
    if (P && P.resp && P.resp.imgUrl) { try { URL.revokeObjectURL(P.resp.imgUrl); } catch (e) {} }
    if (P) P.resp = null;
  }
  function send() {
    if (!P) return;
    if (P.sending) { cancel(); return; }
    var env = activeEnv(), vars = Model.envVars(env, secrets), q = draft.req;
    var b = Model.build(q, vars), problem = Model.check(b);
    if (problem) { P.reqErr = problem; renderResolved(); haptic(20); return; }
    P.reqErr = '';
    var init = { method: b.method, headers: new Headers(), credentials: b.cred ? 'include' : 'omit', cache: 'no-store', redirect: 'follow', referrerPolicy: 'no-referrer' };
    b.headers.forEach(function (h) { if (!Model.forbiddenHeader(h[0])) init.headers.append(h[0], h[1]); });
    var noBody = b.method === 'GET' || b.method === 'HEAD';
    if (b.body && !noBody) {
      if (b.body.kind === 'text') init.body = b.body.text;
      else if (b.body.kind === 'form') init.body = Model.formEncode(b.body.fields);
      else if (b.body.kind === 'multipart') {
        var fd = new FormData();
        for (var i = 0; i < b.body.parts.length; i++) {
          var p = b.body.parts[i];
          if (p.file) {
            var f = p.fid && files[p.fid];
            if (!f) { P.reqErr = 'Choose the file for the “' + p.k + '” field again (Body tab) — files aren’t kept between sessions.'; renderResolved(); return; }
            fd.append(p.k, f, f.name);
          } else fd.append(p.k, p.v);
        }
        init.body = fd;
      }
    }
    var miss = b.missing.filter(function (n) { return n.charAt(0) !== '$'; });
    if (miss.length) toast('Not set: ' + miss.map(function (n) { return '{{' + n + '}}'; }).join(', ') + ' — sent as written', 'info', 2600);
    clearResp();
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    if (ctrl) init.signal = ctrl.signal;
    var run = { ctrl: ctrl, t0: performance.now(), got: 0, cancelled: false, timedOut: false, built: b, masked: Model.build(q, vars, { keep: Model.secretNames(env) }), snap: Model.cloneReq(q) };
    run.timer = setTimeout(function () { run.timedOut = true; if (ctrl) ctrl.abort(); }, b.timeout * 1000);
    run.ticker = setInterval(function () { if (P && P.sending === run) paintProgress(); }, 100);
    P.sending = run;
    paintSend();
    renderResp();
    var tHead = 0, res = null;
    fetch(b.url, init).then(function (r) {
      res = r; tHead = performance.now();
      return readBody(r, run);
    }).then(function (body) {
      if (!P || P.sending !== run) return;
      finish(run, makeResp(res, body, run, tHead), null);
    }).catch(function (e) {
      if (!P || P.sending !== run) return;
      var diag = Model.diagnose({
        name: e && e.name, message: e && e.message, timedOut: run.timedOut, cancelled: run.cancelled,
        online: (Cade.net && Cade.net.online === false) || navigator.onLine === false ? false : true,
        pageOrigin: location.origin, pageProtocol: location.protocol,
      }, b);
      finish(run, null, diag);
    });
  }
  function cancel() {
    var run = P && P.sending;
    if (!run) return;
    run.cancelled = true;
    if (run.ctrl) run.ctrl.abort();
    else finish(run, null, Model.diagnose({ cancelled: true }, run.built));
  }
  function stopRun(run) {
    clearTimeout(run.timer); clearInterval(run.ticker);
    if (run.reader) { try { run.reader.cancel(); } catch (e) {} }
  }
  function finish(run, resp, diag) {
    stopRun(run);
    var ms = performance.now() - run.t0;
    P.sending = null;
    if (diag) P.resp = { err: diag, ms: ms, built: run.built, masked: run.masked };
    else P.resp = resp;
    P.rsearch = '';
    paintSend();
    renderResp();
    // history (device only)
    loadHist().then(function () {
      var e = Model.histEntry(run.snap, diag ? { err: diag.chip, ms: ms } : { status: resp.status, ms: resp.ms, size: resp.size }, now());
      hist = Model.histAdd(hist, e);
      saveHist();
      if (P && P.sheet === 'lib' && prefs.lib === 'hist') renderSheet();
    });
    haptic(diag ? 25 : 8);
    // bring the response into view on small screens
    var r = q1('.rl-resp'), main = q1('.rl-main');
    if (r && main && main.scrollHeight > main.clientHeight + 40) {
      var top = r.getBoundingClientRect().top - main.getBoundingClientRect().top;
      if (top > main.clientHeight * 0.6) main.scrollTo({ top: main.scrollTop + top - 8, behavior: 'smooth' });
    }
  }
  function makeResp(res, body, run, tHead) {
    var t1 = performance.now(), headers = [];
    res.headers.forEach(function (v, k) { headers.push([k, v]); });
    headers.sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });
    var ct = res.headers.get('content-type') || '', kind = Model.kindOf(ct), bytes = body.bytes, text = null, json, note = '';
    if (bytes.length === 0) kind = 'empty';
    else if (kind === '' || kind === 'binary') {
      text = sniffText(bytes);
      kind = text == null ? 'binary' : Model.looksJson(text) ? 'json' : 'text';
    } else if (kind !== 'image') text = decode(bytes, ct);
    if (kind === 'text' && text != null && Model.looksJson(text)) kind = 'json';
    if (kind === 'json') {
      try { json = JSON.parse(text); } catch (e) { kind = 'text'; note = 'The response says it’s JSON, but it doesn’t parse: ' + Model.prettyJson(text).error; }
    }
    var r = {
      status: res.status, statusText: Model.statusText(res.status, res.statusText), ok: res.ok, type: res.type,
      url: res.url || run.built.url, redirected: !!res.redirected, headers: headers, ct: ct, kind: kind,
      bytes: bytes, text: text, json: json, size: bytes.length, cut: body.cut, note: note,
      ms: t1 - run.t0, ttfb: tHead - run.t0, built: run.built, masked: run.masked,
      cross: (function () { try { return new URL(run.built.url).origin !== location.origin; } catch (e) { return true; } })(),
      disp: res.headers.get('content-disposition') || '',
    };
    if (kind === 'image') { try { r.imgUrl = URL.createObjectURL(new Blob([bytes], { type: Model.mimeOf(ct) || 'image/png' })); } catch (e) { r.imgUrl = ''; } }
    return r;
  }
  function paintSend() { var w = q1('.rl-sendw'); if (w) w.innerHTML = sendBtnHtml(); }
  function paintProgress() {
    var run = P && P.sending, el = q1('.rl-prog');
    if (!run || !el) return;
    var t = performance.now() - run.t0;
    el.textContent = Model.fmtMs(t) + (run.got ? ' · ' + Model.fmtBytes(run.got) + ' received' : '');
  }

  // ---- the response view -------------------------------------------------------------------------------
  function statusChip(r) {
    var cls = Model.statusClass(r.status);
    return '<span class="rl-chip s-' + cls + '" title="HTTP status">' + r.status + (r.statusText ? ' ' + esc(r.statusText) : '') + '</span>';
  }
  function viewsFor(r) {
    switch (r.kind) {
      case 'json': return [['tree', 'Tree'], ['pretty', 'Pretty'], ['raw', 'Raw']];
      case 'html': return [['raw', 'Source'], ['preview', 'Preview']];
      default: return [];
    }
  }
  function curView(r) {
    if (r.kind === 'json') return prefs.jview;
    if (r.kind === 'html') return prefs.hview;
    return r.kind === 'image' ? 'image' : r.kind === 'binary' ? 'binary' : r.kind === 'empty' ? 'empty' : 'raw';
  }
  function respHeadHtml(r) {
    var h = '<div class="rl-rhead"><span class="rl-micro">Response</span>' + statusChip(r) +
      '<span class="rl-stat" title="' + esc('Total ' + Model.fmtMs(r.ms) + ' · first byte after ' + Model.fmtMs(r.ttfb)) + '"><b>' + esc(Model.fmtMs(r.ms)) + '</b></span>' +
      '<span class="rl-stat" title="Body size"><b>' + esc(Model.fmtBytes(r.size)) + '</b></span>' +
      '<span class="rl-sp"></span>' +
      '<button type="button" class="rl-ib" data-act="r-copy" title="Copy body" aria-label="Copy body"' + (r.text == null ? ' disabled' : '') + '>' + ICON.copy + '</button>' +
      '<button type="button" class="rl-ib" data-act="r-save" title="Save body to a file" aria-label="Save body to a file"' + (r.size ? '' : ' disabled') + '>' + ICON.save + '</button>' +
      '<button type="button" class="rl-ib" data-act="r-insert" title="Insert into the note" aria-label="Insert into the note">' + ICON.note + '</button></div>';
    if (r.redirected) h += '<div class="rl-help">Redirected to <code>' + esc(r.url) + '</code></div>';
    return h;
  }
  function respHtml() {
    var r = P.resp, run = P.sending;
    if (run) {
      return '<div class="rl-rhead"><span class="rl-micro">Response</span><span class="rl-chip s-wait"><i class="rl-spin" aria-hidden="true"></i>Sending</span>' +
        '<span class="rl-stat rl-prog">0 ms</span><span class="rl-sp"></span><button type="button" class="rl-btn sm" data-act="cancel">Cancel</button></div>';
    }
    if (!r) {
      return '<div class="rl-rhead"><span class="rl-micro">Response</span></div><div class="rl-empty">' +
        '<p>Send a request to see the response here.</p><p class="rl-keys"><kbd>Ctrl</kbd> <kbd>Enter</kbd> sends · <kbd>Ctrl</kbd> <kbd>S</kbd> saves</p></div>';
    }
    if (r.err) {
      var d = r.err;
      return '<div class="rl-rhead"><span class="rl-micro">Response</span><span class="rl-chip s-' + (d.kind === 'cancel' ? 'none' : 'fail') + '">' + esc(d.chip) + '</span>' +
        '<span class="rl-stat"><b>' + esc(Model.fmtMs(r.ms)) + '</b></span><span class="rl-sp"></span>' +
        '<button type="button" class="rl-ib" data-act="r-insert" title="Insert the request into the note" aria-label="Insert into the note">' + ICON.note + '</button></div>' +
        '<div class="rl-err rl-err-' + d.kind + '"><div class="rl-err-t">' + esc(d.title) + '</div><p>' + esc(d.text) + '</p>' +
        (d.tips.length ? '<ul>' + d.tips.map(function (t) { return '<li>' + esc(t).replace(/`([^`]+)`/g, '<code>$1</code>') + '</li>'; }).join('') + '</ul>' : '') +
        '<div class="rl-err-act">' + (d.kind === 'cancel' ? '' : '<button type="button" class="rl-btn sm" data-act="copy-curl">Copy as cURL</button>') +
        '<button type="button" class="rl-btn sm" data-act="send">Try again</button></div></div>';
    }
    var views = viewsFor(r), v = curView(r), h = respHeadHtml(r);
    h += '<div class="rl-rbar"><div class="rl-seg" role="tablist" aria-label="Response parts">' +
      '<button type="button" role="tab" class="' + (prefs.rtab === 'body' ? 'on' : '') + '" aria-selected="' + (prefs.rtab === 'body') + '" data-act="rtab" data-v="body">Body</button>' +
      '<button type="button" role="tab" class="' + (prefs.rtab === 'headers' ? 'on' : '') + '" aria-selected="' + (prefs.rtab === 'headers') + '" data-act="rtab" data-v="headers">Headers <span class="rl-cnt">' + r.headers.length + '</span></button></div>';
    if (prefs.rtab === 'body' && views.length) {
      h += '<span class="rl-sp"></span><div class="rl-seg sm" role="radiogroup" aria-label="Body view">' + views.map(function (x) {
        return '<button type="button" role="radio" class="' + (v === x[0] ? 'on' : '') + '" aria-checked="' + (v === x[0]) + '" data-act="rview" data-v="' + x[0] + '">' + x[1] + '</button>';
      }).join('') + '</div>';
    }
    h += '</div>';
    if (prefs.rtab === 'headers') return h + respHeadersHtml(r);
    if (r.note) h += '<div class="rl-warn">' + esc(r.note) + '</div>';
    if (r.cut) h += '<div class="rl-warn">The response is bigger than ' + Model.fmtBytes(MAX_READ) + ' — only the start was read.</div>';
    if (v === 'tree' || v === 'pretty' || v === 'raw') {
      h += '<div class="rl-rsearch"><input type="search" class="rl-in rl-q" placeholder="Search the ' + (v === 'tree' ? 'tree' : 'text') + '" value="' + esc(P.rsearch || '') + '" aria-label="Search the response" autocomplete="off" autocapitalize="off" spellcheck="false"><span class="rl-qn" aria-live="polite"></span></div>';
    }
    return h + '<div class="rl-rbody" data-view="' + v + '"></div>';
  }
  function respHeadersHtml(r) {
    var h = '<div class="rl-htable" role="table">';
    r.headers.forEach(function (x) { h += '<div class="rl-hrow2" role="row"><span class="rl-hk" role="cell">' + esc(x[0]) + '</span><span class="rl-hv" role="cell">' + esc(x[1]) + '</span></div>'; });
    if (!r.headers.length) h += '<div class="rl-help">No headers were readable.</div>';
    h += '</div>';
    if (r.cross) h += '<div class="rl-help">From another site, the browser only shows the headers the API lists in <code>Access-Control-Expose-Headers</code> (plus a few basic ones).</div>';
    return h;
  }
  function renderResp() {
    var box = q1('.rl-resp');
    if (!box) return;
    box.innerHTML = respHtml();
    if (P.resp && !P.resp.err && prefs.rtab === 'body') renderRespBody();
    keepFocus();
  }
  function renderRespBody() {
    var r = P.resp, el = q1('.rl-rbody');
    if (!r || !el) return;
    var v = curView(r), q = P.rsearch || '';
    el.innerHTML = '';
    var count = -1;
    if (v === 'tree') count = renderTree(el, r.json, q);
    else if (v === 'pretty' || v === 'raw') {
      var text = v === 'pretty' && r.kind === 'json' ? (r.pretty || (r.pretty = JSON.stringify(r.json, null, 2))) : r.text || '';
      var cut = text.length > MAX_TEXT;
      if (cut) text = text.slice(0, MAX_TEXT);
      var pre = doc().createElement('pre');
      pre.className = 'rl-pre';
      var res = textHtml(text, q, v === 'pretty' || (r.kind === 'json' && text.length <= MAX_HL) ? 'json' : '');
      pre.innerHTML = res.html;
      count = res.count;
      el.appendChild(pre);
      if (cut) el.insertAdjacentHTML('beforeend', '<div class="rl-help">Showing the first ' + Model.fmtBytes(MAX_TEXT) + ' — save the body to see it all.</div>');
    } else if (v === 'preview') {
      var fr = doc().createElement('iframe');
      fr.className = 'rl-frame';
      fr.setAttribute('sandbox', '');
      fr.setAttribute('referrerpolicy', 'no-referrer');
      fr.setAttribute('title', 'HTML preview (scripts off)');
      var base = '<base href="' + esc(r.url) + '">';
      var html = r.text || '';
      fr.srcdoc = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, function (m) { return m + base; }) : base + html;
      el.appendChild(fr);
      el.insertAdjacentHTML('beforeend', '<div class="rl-help">Preview with scripts and forms turned off.</div>');
    } else if (v === 'image') {
      el.innerHTML = r.imgUrl ? '<div class="rl-img"><img alt="Image response" src="' + esc(r.imgUrl) + '"></div><div class="rl-help rl-imgdim">' + esc(Model.mimeOf(r.ct)) + '</div>' : '<div class="rl-help">Couldn’t show this image.</div>';
      var img = el.querySelector('img');
      if (img) img.addEventListener('load', function () { var d = el.querySelector('.rl-imgdim'); if (d) d.textContent = Model.mimeOf(r.ct) + ' · ' + img.naturalWidth + ' × ' + img.naturalHeight; });
    } else if (v === 'binary') {
      el.innerHTML = '<div class="rl-help">Binary data' + (r.ct ? ' (' + esc(Model.mimeOf(r.ct)) + ')' : '') + ' — use Save to keep it. First bytes:</div><pre class="rl-pre rl-hex">' + esc(hexDump(r.bytes, 256)) + '</pre>';
    } else if (v === 'empty') {
      el.innerHTML = '<div class="rl-help">No body' + (r.status === 204 ? ' (204 No Content)' : r.built.method === 'HEAD' ? ' — HEAD requests only return headers' : '') + '.</div>';
    }
    var qn = q1('.rl-qn');
    if (qn) qn.textContent = q && count >= 0 ? (count ? plural(count, 'match') + (count >= 2000 ? '+' : '') : 'No matches') : '';
    P.hit = -1;
  }
  function hexDump(bytes, max) {
    var out = [], n = Math.min(bytes.length, max);
    for (var i = 0; i < n; i += 16) {
      var hex = '', asc = '';
      for (var j = i; j < i + 16; j++) {
        if (j < n) { var b = bytes[j]; hex += (b < 16 ? '0' : '') + b.toString(16) + ' '; asc += b >= 32 && b < 127 ? String.fromCharCode(b) : '.'; }
        else hex += '   ';
      }
      out.push(('0000' + i.toString(16)).slice(-4) + '  ' + hex + ' ' + asc);
    }
    return out.join('\n');
  }
  // Text → html with search marks and (for JSON) light syntax colors.
  function markText(s, q) {
    if (!q) return { html: esc(s), n: 0 };
    var low = s.toLowerCase(), ql = q.toLowerCase(), out = '', i = 0, n = 0, j;
    while ((j = low.indexOf(ql, i)) >= 0 && n < 5000) { out += esc(s.slice(i, j)) + '<mark>' + esc(s.slice(j, j + q.length)) + '</mark>'; i = j + q.length; n++; }
    return { html: out + esc(s.slice(i)), n: n };
  }
  function textHtml(text, q, lang) {
    if (lang !== 'json') { var m = markText(text, q); return { html: m.html, count: m.n }; }
    var re = /("(?:[^"\\]|\\.)*")(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false|null)\b/g, out = '', i = 0, n = 0, mm;
    var add = function (s, cls) { var x = markText(s, q); n += x.n; out += cls ? '<span class="' + cls + '">' + x.html + '</span>' : x.html; };
    while ((mm = re.exec(text))) {
      if (mm.index > i) add(text.slice(i, mm.index));
      if (mm[1]) { add(mm[1], mm[2] ? 'j-k' : 'j-s'); if (mm[2]) add(mm[2]); }
      else if (mm[3]) add(mm[3], 'j-n');
      else add(mm[4], 'j-b');
      i = re.lastIndex;
    }
    add(text.slice(i));
    return { html: out, count: n };
  }

  // JSON tree: built lazily (children only once a node is opened).
  function treeSummary(v) {
    if (Array.isArray(v)) return '[' + v.length + ']';
    return '{' + Object.keys(v).length + '}';
  }
  function countNodes(v, cap) {
    var n = 0;
    (function walk(x) {
      if (n > cap) return;
      n++;
      if (x && typeof x === 'object') { if (Array.isArray(x)) for (var i = 0; i < x.length && n <= cap; i++) walk(x[i]); else for (var k in x) { if (n > cap) break; walk(x[k]); } }
    })(v);
    return n;
  }
  function renderTree(el, value, q) {
    var d = doc(), paths = q ? Model.jsonSearch(value, q) : [], open = {}, hits = {};
    paths.forEach(function (p) {
      hits[Model.pathKey(p)] = 1;
      for (var i = 0; i < p.length; i++) open[Model.pathKey(p.slice(0, i))] = 1;
    });
    var depth = q ? -1 : countNodes(value, 600) < 600 ? 2 : 1;
    var root = d.createElement('div');
    root.className = 'rl-tree';
    root.setAttribute('role', 'tree');
    function leaf(v) {
      var s = d.createElement('span');
      if (typeof v === 'string') { s.className = 'rl-tv j-s'; s.textContent = JSON.stringify(v); }
      else if (typeof v === 'number') { s.className = 'rl-tv j-n'; s.textContent = String(v); }
      else { s.className = 'rl-tv j-b'; s.textContent = String(v); }
      return s;
    }
    function keyEl(k, isIdx) {
      var s = d.createElement('span');
      s.className = isIdx ? 'rl-tk idx' : 'rl-tk';
      s.textContent = isIdx ? k : JSON.stringify(k).slice(1, -1);
      return s;
    }
    function mark(span) {
      if (!q || !span) return;
      var m = markText(span.textContent, q);
      if (m.n) span.innerHTML = m.html;
    }
    function node(k, v, path, lvl, isIdx) {
      var row = d.createElement('div'), line = d.createElement('div'), pk = Model.pathKey(path);
      var isCont = v !== null && typeof v === 'object';
      row.className = 'rl-tn' + (isCont ? ' br' : '');
      row.setAttribute('role', 'treeitem');
      line.className = 'rl-tl' + (hits[pk] ? ' hit' : '');
      if (isCont) {
        var size = Array.isArray(v) ? v.length : Object.keys(v).length;
        var tog = d.createElement('button');
        tog.type = 'button'; tog.className = 'rl-tt';
        tog.setAttribute('aria-label', 'Expand');
        line.appendChild(tog);
        if (k != null) { var ke = keyEl(k, isIdx); if (hits[pk]) mark(ke); line.appendChild(ke); }
        var sm = d.createElement('span');
        sm.className = 'rl-ts';
        sm.textContent = treeSummary(v);
        line.appendChild(sm);
        row.appendChild(line);
        var kids = null, shown = 0;
        var fill = function () {
          var keys = Array.isArray(v) ? null : Object.keys(v), total = keys ? keys.length : v.length, end = Math.min(total, shown + TREE_PAGE);
          var more = kids.querySelector(':scope > .rl-tmore');
          if (more) more.remove();
          for (var i = shown; i < end; i++) {
            var ck = keys ? keys[i] : i;
            kids.appendChild(node(keys ? ck : String(i), v[ck], path.concat(ck), lvl + 1, !keys));
          }
          shown = end;
          if (shown < total) {
            var mb = d.createElement('button');
            mb.type = 'button'; mb.className = 'rl-tmore';
            mb.textContent = 'Show ' + Math.min(TREE_PAGE, total - shown) + ' more of ' + (total - shown);
            mb.addEventListener('click', function (e) { e.stopPropagation(); fill(); });
            kids.appendChild(mb);
          }
        };
        var setOpen = function (on) {
          row.classList.toggle('open', on);
          tog.setAttribute('aria-expanded', on ? 'true' : 'false');
          tog.setAttribute('aria-label', on ? 'Collapse' : 'Expand');
          if (on && !kids) {
            kids = d.createElement('div');
            kids.className = 'rl-tc';
            kids.setAttribute('role', 'group');
            // make sure search hits deep in big arrays are rendered
            if (q) {
              var need = 0;
              paths.forEach(function (p) { if (p.length > path.length && Model.pathKey(p.slice(0, path.length)) === pk) { var ix = Array.isArray(v) ? p[path.length] : Object.keys(v).indexOf(p[path.length]); if (ix + 1 > need) need = ix + 1; } });
              while (shown < need) { var before = shown; shown = Math.max(0, Math.ceil(need / TREE_PAGE) * TREE_PAGE - TREE_PAGE); if (shown <= before) { shown = before; break; } }
              shown = 0;
              if (need > TREE_PAGE) { var keys0 = Array.isArray(v) ? null : Object.keys(v); for (var j = 0; j < need; j++) { var ck0 = keys0 ? keys0[j] : j; kids.appendChild(node(keys0 ? ck0 : String(j), v[ck0], path.concat(ck0), lvl + 1, !keys0)); } shown = need; }
            }
            fill();
            row.appendChild(kids);
          }
          if (kids) kids.hidden = !on;
        };
        line.addEventListener('click', function (e) { e.stopPropagation(); setOpen(!row.classList.contains('open')); });
        if (size && (q ? open[pk] : lvl < depth)) setOpen(true);
        else { tog.setAttribute('aria-expanded', 'false'); if (!size) tog.disabled = true; }
      } else {
        var sp = d.createElement('span');
        sp.className = 'rl-tt leaf';
        line.appendChild(sp);
        if (k != null) { var ke2 = keyEl(k, isIdx); if (hits[pk]) mark(ke2); line.appendChild(ke2); }
        var lv = leaf(v);
        if (hits[pk]) mark(lv);
        line.appendChild(lv);
        row.appendChild(line);
      }
      return row;
    }
    root.appendChild(node(null, value, [], 0, false));
    el.appendChild(root);
    return paths.length;
  }
  function nextHit(dir) {
    var body = q1('.rl-rbody');
    if (!body) return;
    var marks = body.querySelectorAll('mark');
    if (!marks.length) return;
    [].forEach.call(marks, function (m) { m.classList.remove('cur'); });
    P.hit = ((P.hit == null ? -1 : P.hit) + (dir || 1) + marks.length) % marks.length;
    var m = marks[P.hit];
    m.classList.add('cur');
    try { m.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { m.scrollIntoView(); }
    var qn = q1('.rl-qn');
    if (qn) qn.textContent = (P.hit + 1) + ' / ' + marks.length;
  }

  // response actions
  function bodyText(r) {
    if (r.kind === 'json') return r.pretty || (r.pretty = JSON.stringify(r.json, null, 2));
    return r.text || '';
  }
  function cutForNote(s) {
    return s.length > MAX_INSERT ? s.slice(0, MAX_INSERT) + '\n… (cut: ' + Model.fmtBytes(Model.utf8Len(s)) + ' in all — save the body to keep it)' : s;
  }
  function insertMenu(anchor) {
    var r = P.resp, items = [];
    var textual = r && !r.err && r.text != null;
    if (r && !r.err) {
      items.push({ label: 'Response body', value: 'body', disabled: !textual });
      items.push({ label: 'Response with headers', value: 'full' });
      items.push('-');
    }
    items.push({ label: 'Request as cURL', value: 'curl' });
    items.push({ label: 'Request as HTTP', value: 'http' });
    openMenu(anchor, items, function (v) {
      var masked = r ? r.masked : Model.build(draft.req, curVars(), { keep: maskSet() });
      if (v === 'body') insertIntoNote(Model.fence(Model.langFor(r.kind, r.ct), cutForNote(bodyText(r))), 'Response body inserted');
      else if (v === 'full') {
        var head = 'HTTP ' + r.status + (r.statusText ? ' ' + r.statusText : '') + '\n' + r.headers.map(function (h) { return h[0] + ': ' + h[1]; }).join('\n');
        var block = '`' + masked.method + ' ' + masked.url.replace(/`/g, '') + '` → **' + r.status + (r.statusText ? ' ' + r.statusText : '') + '** · ' + Model.fmtMs(r.ms) + ' · ' + Model.fmtBytes(r.size) + '\n\n' + Model.fence('http', head);
        if (textual && r.size) block += '\n\n' + Model.fence(Model.langFor(r.kind, r.ct), cutForNote(bodyText(r)));
        insertIntoNote(block, 'Response inserted');
      } else if (v === 'curl') insertIntoNote(Model.fence('bash', Model.toCurl(masked)), 'Request inserted');
      else if (v === 'http') insertIntoNote(Model.fence('http', cutForNote(Model.toHttp(masked))), 'Request inserted');
    });
  }
  function saveBody() {
    var r = P.resp;
    if (!r || r.err || !r.size) return;
    download(r.bytes, Model.fileNameFor(r.url, r.ct, r.disp), Model.mimeOf(r.ct) || 'application/octet-stream');
  }

  // ---- menus + small dialogs inside the panel (they follow it into a pop-out window) -----------------------
  function closeMenu() {
    if (!P || !P.menu) return false;
    var m = P.menu;
    P.menu = null;
    doc().removeEventListener('pointerdown', m.outside, true);
    m.el.remove();
    if (m.anchor && m.anchor.isConnected) try { m.anchor.focus({ preventScroll: true }); } catch (e) {}
    return true;
  }
  function openMenu(anchor, items, onPick) {
    closeMenu();
    var root = q1('.rl-root'), d = doc();
    var el = d.createElement('div');
    el.className = 'rl-menu';
    el.setAttribute('role', 'menu');
    items.forEach(function (it) {
      if (it === '-') { el.insertAdjacentHTML('beforeend', '<div class="rl-msep" role="separator"></div>'); return; }
      if (it.head) { el.insertAdjacentHTML('beforeend', '<div class="rl-mhead">' + esc(it.head) + '</div>'); return; }
      var b = d.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'menuitem');
      b.className = 'rl-mi' + (it.danger ? ' danger' : '') + (it.on ? ' on' : '');
      b.textContent = it.label;
      if (it.hint) b.insertAdjacentHTML('beforeend', '<span class="rl-mhint">' + esc(it.hint) + '</span>');
      if (it.disabled) b.disabled = true;
      b.addEventListener('click', function (e) { e.stopPropagation(); closeMenu(); onPick(it.value); });
      el.appendChild(b);
    });
    root.appendChild(el);
    var rr = root.getBoundingClientRect(), ar = anchor.getBoundingClientRect();
    var w = el.offsetWidth, h = el.offsetHeight;
    var left = Math.min(Math.max(4, ar.right - rr.left - w), rr.width - w - 4);
    var top = ar.bottom - rr.top + 4;
    if (top + h > rr.height - 4 && ar.top - rr.top - h - 4 >= 0) top = ar.top - rr.top - h - 4;
    el.style.left = Math.max(4, left) + 'px';
    el.style.top = Math.max(4, Math.min(top, rr.height - h - 4)) + 'px';
    var m = { el: el, anchor: anchor, outside: function (e) { if (!el.contains(e.target) && !anchor.contains(e.target)) closeMenu(); } };
    P.menu = m;
    setTimeout(function () { if (P && P.menu === m) d.addEventListener('pointerdown', m.outside, true); }, 0);
    el.addEventListener('keydown', function (e) {
      var bs = [].slice.call(el.querySelectorAll('.rl-mi:not(:disabled)')), i = bs.indexOf(d.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); var n = bs[(i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length]; if (n) n.focus(); }
    });
    var first = el.querySelector('.rl-mi:not(:disabled)');
    if (first) setTimeout(function () { try { first.focus({ preventScroll: true }); } catch (e) {} }, 0);
  }
  // A small in-panel prompt / confirm → Promise of the text (prompt), true (confirm) or null.
  function ask(o) {
    closeDlg();
    return new Promise(function (resolve) {
      var root = q1('.rl-root'), d = doc();
      if (!root) { resolve(null); return; }
      var wrap = d.createElement('div');
      wrap.className = 'rl-dlg';
      var hasInput = o.label != null;
      wrap.innerHTML = '<div class="rl-dlgc" role="dialog" aria-modal="true" aria-label="' + esc(o.title) + '"><div class="rl-dlgt">' + esc(o.title) + '</div>' +
        (o.message ? '<p class="rl-dlgm">' + esc(o.message) + '</p>' : '') +
        (hasInput ? '<label class="rl-field"><span class="rl-micro">' + esc(o.label) + '</span><input class="rl-in rl-dlgi" value="' + esc(o.value || '') + '" placeholder="' + esc(o.placeholder || '') + '" autocomplete="off" spellcheck="false"></label>' : '') +
        '<div class="rl-dlgb"><button type="button" class="rl-btn" data-v="no">Cancel</button><button type="button" class="rl-btn ' + (o.danger ? 'danger solid' : 'primary') + '" data-v="ok">' + esc(o.ok || 'OK') + '</button></div></div>';
      var done = function (v) { if (!P || P.dlg !== dlg) return; P.dlg = null; wrap.remove(); resolve(v); };
      var dlg = { el: wrap, cancel: function () { done(null); } };
      P.dlg = dlg;
      root.appendChild(wrap);
      var inp = wrap.querySelector('.rl-dlgi');
      wrap.addEventListener('click', function (e) {
        var b = e.target.closest('[data-v]');
        if (b) { e.stopPropagation(); done(b.getAttribute('data-v') === 'ok' ? (hasInput ? inp.value : true) : null); }
        else if (e.target === wrap) done(null);
      });
      wrap.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.isComposing && (e.target === inp || !hasInput)) { e.preventDefault(); e.stopPropagation(); done(hasInput ? inp.value : true); }
      });
      setTimeout(function () { var f = inp || wrap.querySelector('[data-v="ok"]'); try { f.focus(); if (inp) inp.select(); } catch (e) {} }, 0);
    });
  }
  function closeDlg() { if (P && P.dlg) { P.dlg.cancel(); return true; } return false; }

  // ---- loading requests into the editor -------------------------------------------------------------------
  function confirmDiscard() {
    var dirty = isDirty() || (!draft.link && (draft.req.url.trim() || draft.req.body.text.trim()) && !P.fresh);
    if (!dirty) return Promise.resolve(true);
    return ask({ title: 'Replace the current request?', message: draft.link ? 'It has unsaved changes.' : 'It isn’t saved in a collection.', ok: 'Replace', danger: true });
  }
  function loadReq(q, link) {
    draft = { req: Model.cloneReq(q), link: link || '', base: link ? Model.contentKey(q) : '' };
    P.reqErr = '';
    P.fresh = !link;
    saveDraftNow();
    clearResp();
    renderReq();
    renderResp();
  }
  function newRequest() {
    confirmDiscard().then(function (ok) {
      if (!ok || !P) return;
      loadReq(Model.blankReq(), '');
      P.fresh = true;
      closeSheet();
      var u = q1('.rl-url'); if (u) u.focus();
    });
  }

  // ---- saving ----------------------------------------------------------------------------------------------
  function trySave(mut) {
    var trial = Model.normalize(Model.serialize(state), now());
    var res = mut(trial);
    var problem = Model.saveProblem(trial, res && res.req);
    if (problem) { toast(problem, 'error', 4200); return null; }
    var out = mut(state);
    persist();
    return out;
  }
  function saveCurrent() {
    var s = linked();
    if (!s) { openSheet('save'); return; }
    if (!isDirty()) { toast('Already saved'); return; }
    var q = Model.cloneReq(draft.req);
    q.id = s.id; q.name = s.name; q.col = s.col;
    var saved = trySave(function (st) { return { req: Model.saveReq(st, q, now()) }; });
    if (!saved) return;
    draft.base = Model.contentKey(saved.req);
    saveDraftNow();
    renderMeta();
    toast('Saved “' + s.name + '”', 'success', 1400);
  }
  function suggestName(q) {
    try {
      var u = new URL(Model.ensureScheme(Model.subst(q.url, curVars())));
      var segs = u.pathname.split('/').filter(Boolean);
      return (q.method + ' ' + (segs.length ? segs.slice(-2).join('/') : u.hostname)).slice(0, 60);
    } catch (e) { return q.method + ' request'; }
  }

  // ---- sheets: library, environments, import, code, save ------------------------------------------------------
  function openSheet(kind, arg) {
    closeMenu();
    P.sheet = kind; P.sheetArg = arg;
    var root = q1('.rl-root');
    root.classList.add('sheet-open');
    var sh = q1('.rl-sheet');
    sh.hidden = false;
    renderSheet();
    sh.scrollTop = 0;
    var f = sh.querySelector('[autofocus]') || sh.querySelector('.rl-back');
    if (f) setTimeout(function () { try { f.focus({ preventScroll: true }); } catch (e) {} }, 0);
    if (kind === 'lib') loadHist().then(function () { if (P && P.sheet === 'lib' && prefs.lib === 'hist') renderSheet(); });
  }
  function closeSheet() {
    if (!P || !P.sheet) return false;
    var was = P.sheet;
    if (was === 'env') { flushEnv(); P.sheet = 'envs'; renderSheet(); var eb = q1('.rl-sheet [data-act="env-edit"][data-id="' + P.sheetArg + '"]') || q1('.rl-sheet .rl-back'); if (eb) eb.focus({ preventScroll: true }); return true; }
    P.sheet = null;
    var root = q1('.rl-root');
    root.classList.remove('sheet-open');
    var sh = q1('.rl-sheet');
    sh.hidden = true; sh.innerHTML = '';
    renderMeta();
    renderResolved();
    var focus = q1(was === 'envs' ? '.rl-env' : '.rl-crumb');
    if (focus) try { focus.focus({ preventScroll: true }); } catch (e) {}
    keepFocus();
    return true;
  }
  function sheetHead(title, right) {
    return '<div class="rl-shead"><button type="button" class="rl-back" data-act="back" title="Back (Esc)" aria-label="Back">' + ICON.back + '</button>' +
      '<div class="rl-stitle">' + title + '</div><span class="rl-sp"></span>' + (right || '') + '</div>';
  }
  function renderSheet() {
    var sh = q1('.rl-sheet');
    if (!sh || !P.sheet) return;
    var top = sh.scrollTop;
    switch (P.sheet) {
      case 'lib': sh.innerHTML = libHtml(); break;
      case 'envs': sh.innerHTML = envsHtml(); break;
      case 'env': sh.innerHTML = envHtml(); break;
      case 'import': sh.innerHTML = importHtml(); break;
      case 'code': sh.innerHTML = codeHtml(); break;
      case 'save': sh.innerHTML = saveHtml(); break;
    }
    sh.scrollTop = top;
    keepFocus();
  }

  // library: collections + history
  function reqRow(q) {
    var cur = draft.link === q.id;
    return '<div class="rl-rq' + (cur ? ' cur' : '') + '"><button type="button" class="rl-rqb" data-act="req-open" data-id="' + esc(q.id) + '">' +
      '<span class="rl-m rl-m-' + mcls(q.method) + '">' + esc(q.method) + '</span><span class="rl-rqn">' + esc(q.name) + '</span>' +
      '<span class="rl-rqu">' + esc(Model.shortUrl(q.url)) + '</span></button>' +
      '<button type="button" class="rl-ib" data-act="req-menu" data-id="' + esc(q.id) + '" title="More" aria-label="More for ' + esc(q.name) + '">' + ICON.more + '</button></div>';
  }
  function libHtml() {
    var tab = prefs.lib === 'hist' ? 'hist' : 'cols';
    var h = sheetHead('Library') + '<div class="rl-sbody"><div class="rl-seg wide" role="tablist" aria-label="Library">' +
      '<button type="button" role="tab" class="' + (tab === 'cols' ? 'on' : '') + '" aria-selected="' + (tab === 'cols') + '" data-act="lib-tab" data-v="cols">Collections</button>' +
      '<button type="button" role="tab" class="' + (tab === 'hist' ? 'on' : '') + '" aria-selected="' + (tab === 'hist') + '" data-act="lib-tab" data-v="hist">History</button></div>';
    if (tab === 'hist') return h + histHtml() + '</div>';
    h += '<div class="rl-lbar"><button type="button" class="rl-btn sm" data-act="col-add">+ Collection</button><button type="button" class="rl-btn sm" data-act="new-req">+ Request</button><span class="rl-sp"></span>' +
      '<button type="button" class="rl-btn sm" data-act="open-import">Import…</button></div>';
    var byCol = {}, orphans = [];
    state.reqs.forEach(function (q) { if (q.col && Model.findById(state.cols, q.col)) (byCol[q.col] = byCol[q.col] || []).push(q); else orphans.push(q); });
    if (!state.cols.length && !orphans.length) {
      h += '<div class="rl-empty"><p>No saved requests yet.</p><p>Make a collection, then use <b>Save</b> on a request to keep it — collections follow you to your other devices.</p></div>';
    }
    state.cols.forEach(function (c) {
      var list = byCol[c.id] || [], open = !!prefs.open[c.id];
      h += '<div class="rl-col' + (open ? ' open' : '') + '"><div class="rl-colh"><button type="button" class="rl-colt" data-act="col-tog" data-id="' + esc(c.id) + '" aria-expanded="' + open + '">' +
        '<span class="rl-car" aria-hidden="true"></span><span class="rl-coln">' + esc(c.name) + '</span><span class="rl-cnt">' + list.length + '</span></button>' +
        '<button type="button" class="rl-ib" data-act="col-menu" data-id="' + esc(c.id) + '" title="Collection actions" aria-label="Actions for ' + esc(c.name) + '">' + ICON.more + '</button></div>';
      if (open) h += '<div class="rl-reqs">' + (list.length ? list.map(reqRow).join('') : '<div class="rl-help pad">Empty — save a request here.</div>') + '</div>';
      h += '</div>';
    });
    if (orphans.length) {
      var oo = !!prefs.open.__unsorted;
      h += '<div class="rl-col' + (oo ? ' open' : '') + '"><div class="rl-colh"><button type="button" class="rl-colt" data-act="col-tog" data-id="__unsorted" aria-expanded="' + oo + '"><span class="rl-car" aria-hidden="true"></span><span class="rl-coln">Unsorted</span><span class="rl-cnt">' + orphans.length + '</span></button>' +
        '<button type="button" class="rl-ib" data-act="col-menu" data-id="" title="Actions" aria-label="Actions for Unsorted">' + ICON.more + '</button></div>' +
        (oo ? '<div class="rl-reqs">' + orphans.map(reqRow).join('') + '</div>' : '') + '</div>';
    }
    var kb = Math.round(Model.blobSize(state) / 1000);
    h += '<div class="rl-foot">Collections and environments sync with your account when Sync is on · ' + kb + ' of ' + Math.round(Model.LIM.blob / 1000) + ' KB used</div>';
    return h + '</div>';
  }
  function histHtml() {
    if (!hist) return '<div class="rl-help pad">Loading…</div>';
    if (!hist.length) return '<div class="rl-empty"><p>Nothing sent yet.</p><p>The last ' + Model.LIM.hist + ' requests you send are kept here, on this device only.</p></div>';
    var f = (P.hfilter || '').toLowerCase(), t = now(), shown = 0;
    var h = '<div class="rl-lbar"><input type="search" class="rl-in rl-hf" placeholder="Filter" value="' + esc(P.hfilter || '') + '" aria-label="Filter history" autocomplete="off" spellcheck="false"><button type="button" class="rl-btn sm" data-act="hist-clear">Clear</button></div><div class="rl-hist">';
    hist.forEach(function (e) {
      var q = e.q, m = Model.normReq(q).method, url = String(q.url || '');
      if (f && (m + ' ' + url).toLowerCase().indexOf(f) < 0) return;
      shown++;
      var chip = e.st ? '<span class="rl-chip s-' + Model.statusClass(e.st) + '">' + e.st + '</span>' : '<span class="rl-chip s-fail">' + esc(e.err || 'Failed') + '</span>';
      h += '<button type="button" class="rl-hrow" data-act="hist-open" data-id="' + esc(e.id) + '">' + chip +
        '<span class="rl-m rl-m-' + mcls(m) + '">' + esc(m) + '</span><span class="rl-hurl">' + esc(Model.shortUrl(url)) + '</span>' +
        '<span class="rl-hmeta">' + esc(Model.timeAgo(e.t, t)) + (e.ms ? ' · ' + esc(Model.fmtMs(e.ms)) : '') + (e.sz ? ' · ' + esc(Model.fmtBytes(e.sz)) : '') + '</span></button>';
    });
    if (!shown) h += '<div class="rl-help pad">No matches.</div>';
    return h + '</div><div class="rl-foot">Kept on this device only.</div>';
  }
  function reqMenu(anchor, id) {
    var q = Model.findById(state.reqs, id);
    if (!q) return;
    openMenu(anchor, [
      { label: 'Open', value: 'open' }, { label: 'Rename…', value: 'rename' }, { label: 'Duplicate', value: 'dup' }, { label: 'Move to…', value: 'move' },
      { label: 'Copy as cURL', value: 'curl' }, '-', { label: 'Delete', value: 'del', danger: true },
    ], function (v) {
      if (v === 'open') openSaved(id);
      else if (v === 'rename') ask({ title: 'Rename request', label: 'Name', value: q.name, ok: 'Rename' }).then(function (n) {
        if (n == null || !P || !String(n).trim()) return;
        var x = Model.findById(state.reqs, id); if (!x) return;
        x.name = String(n).trim().slice(0, Model.LIM.name); x.u = now();
        state.reqs.sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; });
        persist(); renderSheet(); renderMeta();
      });
      else if (v === 'dup') {
        var c = Model.cloneReq(q); c.name = Model.uniqueName(state.reqs, q.name + ' copy'); c.col = q.col;
        if (trySave(function (st) { return { req: Model.saveReq(st, c, now()) }; })) renderSheet();
      } else if (v === 'move') moveMenu(anchor, id);
      else if (v === 'curl') copyText(Model.toCurl(Model.build(q, curVars())), 'cURL command copied');
      else if (v === 'del') ask({ title: 'Delete “' + q.name + '”?', message: 'It’s removed from your collections on every device.', ok: 'Delete', danger: true }).then(function (ok) {
        if (!ok || !P) return;
        Model.deleteReq(state, id, now()); persist();
        if (draft.link === id) { draft.link = ''; draft.base = ''; saveDraftNow(); }
        renderSheet(); renderMeta();
      });
    });
  }
  function moveMenu(anchor, id) {
    var q = Model.findById(state.reqs, id);
    if (!q || !anchor.isConnected) return;
    var items = [{ head: 'Move to' }];
    state.cols.forEach(function (c) { items.push({ label: c.name, value: c.id, on: c.id === q.col, disabled: c.id === q.col }); });
    if (!state.cols.length) items.push({ label: 'No collections yet', value: '', disabled: true });
    openMenu(anchor, items, function (cid) {
      var x = Model.findById(state.reqs, id);
      if (!x || !cid) return;
      x.col = cid; x.u = now(); persist();
      prefs.open[cid] = true; savePrefs();
      renderSheet(); renderMeta();
    });
  }
  function colMenu(anchor, id) {
    var c = id ? Model.findById(state.cols, id) : null;
    var items = c ? [{ label: 'New request here', value: 'new' }, { label: 'Rename…', value: 'rename' }, { label: 'Export as JSON', value: 'export' }, '-', { label: 'Delete…', value: 'del', danger: true }]
      : [{ label: 'Export as JSON', value: 'export' }];
    openMenu(anchor, items, function (v) {
      if (v === 'new') {
        confirmDiscard().then(function (ok) {
          if (!ok || !P) return;
          var q = Model.blankReq(); q.name = Model.uniqueName(state.reqs, 'New request'); q.col = id;
          var saved = trySave(function (st) { return { req: Model.saveReq(st, q, now()) }; });
          if (!saved) return;
          loadReq(saved.req, saved.req.id);
          closeSheet();
          var u = q1('.rl-url'); if (u) u.focus();
        });
      } else if (v === 'rename') ask({ title: 'Rename collection', label: 'Name', value: c.name, ok: 'Rename' }).then(function (n) {
        if (n == null || !P || !String(n).trim()) return;
        Model.renameCol(state, id, n, now()); persist(); renderSheet(); renderMeta();
      });
      else if (v === 'export') {
        var data = Model.exportCol(state, id, now()), name = (c ? c.name : 'unsorted').replace(/[\\/:*?"<>|]+/g, '-').trim() || 'collection';
        download(JSON.stringify(data, null, 2), name + '.reqlab.json', 'application/json');
      } else if (v === 'del') {
        var n = state.reqs.filter(function (q) { return q.col === id; }).length;
        ask({ title: 'Delete “' + c.name + '”?', message: n ? 'Its ' + plural(n, 'request') + ' are deleted too, on every device.' : 'It’s empty.', ok: 'Delete', danger: true }).then(function (ok) {
          if (!ok || !P) return;
          Model.deleteCol(state, id, now()); persist();
          if (draft.link && !linked()) { draft.link = ''; draft.base = ''; saveDraftNow(); }
          renderSheet(); renderMeta();
        });
      }
    });
  }
  function openSaved(id) {
    var q = Model.findById(state.reqs, id);
    if (!q) return;
    if (draft.link === id && !isDirty()) { closeSheet(); return; }
    confirmDiscard().then(function (ok) {
      if (!ok || !P) return;
      loadReq(q, id);
      closeSheet();
    });
  }
  function openHist(id) {
    var e = (hist || []).filter(function (x) { return x.id === id; })[0];
    if (!e) return;
    confirmDiscard().then(function (ok) {
      if (!ok || !P) return;
      loadReq(Model.normReq(e.q), '');
      P.fresh = true;
      closeSheet();
      if (e.q.b && e.q.b.cut) toast('The body was cut to ' + Model.fmtBytes(Model.LIM.histBody) + ' in history', 'info', 2600);
    });
  }

  // environments
  function envsHtml() {
    var h = sheetHead('Environments') + '<div class="rl-sbody"><div class="rl-envs" role="radiogroup" aria-label="Active environment">' +
      '<div class="rl-envr' + (!prefs.env ? ' on' : '') + '"><button type="button" class="rl-envb" role="radio" aria-checked="' + !prefs.env + '" data-act="env-use" data-id=""><span class="rl-radio" aria-hidden="true"></span><span class="rl-envn">No environment</span></button></div>';
    state.envs.forEach(function (e) {
      var on = prefs.env === e.id, sec = e.vars.filter(function (r) { return r.secret; }).length;
      h += '<div class="rl-envr' + (on ? ' on' : '') + '"><button type="button" class="rl-envb" role="radio" aria-checked="' + on + '" data-act="env-use" data-id="' + esc(e.id) + '"><span class="rl-radio" aria-hidden="true"></span>' +
        '<span class="rl-envn">' + esc(e.name) + '</span><span class="rl-envm">' + plural(e.vars.length, 'variable') + (sec ? ' · ' + sec + ' secret' : '') + '</span></button>' +
        '<button type="button" class="rl-btn sm" data-act="env-edit" data-id="' + esc(e.id) + '">Edit</button></div>';
    });
    h += '</div><div class="rl-lbar"><button type="button" class="rl-btn sm" data-act="env-add">+ Environment</button></div>' +
      '<div class="rl-help">Write <code>{{name}}</code> in the URL, params, headers, body or auth, and switch environments to fill them in (say, a test server and the real one). ' +
      'Built in: <code>{{$timestamp}}</code> <code>{{$isoTimestamp}}</code> <code>{{$uuid}}</code> <code>{{$randomInt}}</code>.</div>' +
      '<div class="rl-tip">' + ICON.lock + '<span>Variables marked secret keep their value on this device only — other devices get the name with an empty value, and inserting a request into a note leaves them as <code>{{name}}</code>.</span></div></div>';
    return h;
  }
  function envHtml() {
    var e = Model.findById(state.envs, P.sheetArg);
    if (!e) { P.sheet = 'envs'; return envsHtml(); }
    if (!P.envRows || P.envRows.id !== e.id) P.envRows = { id: e.id, rows: Model.envRows(e, secrets) };
    var rows = P.envRows.rows;
    var h = sheetHead('Environment', '<button type="button" class="rl-btn sm' + (prefs.env === e.id ? ' quiet' : '') + '" data-act="env-use" data-id="' + esc(e.id) + '">' + (prefs.env === e.id ? 'Active' : 'Use') + '</button>') +
      '<div class="rl-sbody"><label class="rl-field"><span class="rl-micro">Name</span><input class="rl-in" data-envname value="' + esc(e.name) + '" autocomplete="off" spellcheck="false"></label>' +
      '<div class="rl-micro rl-vh"><span>Variable</span><span>Value</span><span title="Secret: stays on this device">Secret</span></div><div class="rl-vars">';
    rows.forEach(function (r, i) { h += varRow(r, i); });
    h += varRow({ k: '', v: '', secret: false }, 'new') + '</div>' +
      '<div class="rl-tip">' + ICON.lock + '<span>Secret values stay on this device and are never synced.</span></div>' +
      '<div class="rl-lbar"><button type="button" class="rl-btn sm" data-act="env-dup">Duplicate</button><span class="rl-sp"></span><button type="button" class="rl-btn sm danger" data-act="env-del">Delete…</button></div></div>';
    return h;
  }
  function varRow(r, i) {
    var isNew = i === 'new';
    return '<div class="rl-vr' + (isNew ? ' new' : '') + (r.secret ? ' secret' : '') + '" data-vi="' + i + '">' +
      '<input class="rl-in rl-k" data-vf="k" value="' + esc(r.k) + '" placeholder="name" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Variable name">' +
      '<span class="rl-pw"><input class="rl-in rl-v" data-vf="v"' + (r.secret ? ' type="password"' : '') + ' value="' + esc(r.v) + '" placeholder="value" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Value">' +
      (r.secret ? '<button type="button" class="rl-ib" data-act="reveal" title="Show" aria-label="Show value">' + ICON.eye + '</button>' : '') + '</span>' +
      '<button type="button" class="rl-sec' + (r.secret ? ' on' : '') + '" data-act="var-secret" aria-pressed="' + !!r.secret + '" title="' + (r.secret ? 'Secret — stays on this device' : 'Synced — tap to make it secret') + '" aria-label="Secret"' + (isNew ? ' tabindex="-1" disabled' : '') + '>' + ICON.lock + '</button>' +
      (isNew ? '<span class="rl-x ghost" aria-hidden="true"></span>' : '<button type="button" class="rl-x" data-act="var-del" title="Remove" aria-label="Remove variable">' + ICON.x + '</button>') + '</div>';
  }
  function envEdited() {
    clearTimeout(P.envT);
    P.envT = setTimeout(flushEnv, 400);
  }
  function flushEnv() {
    if (!P) return;
    clearTimeout(P.envT); P.envT = 0;
    if (!P.envRows) return;
    var e = Model.findById(state.envs, P.envRows.id);
    if (!e) return;
    var before = JSON.stringify(Model.envRows(e, secrets));
    if (before === JSON.stringify(P.envRows.rows.filter(function (r) { return r.k || r.v; }))) return;
    Model.applyEnvRows(e, P.envRows.rows, secrets, now());
    saveSecrets(); persist();
    renderResolved();
  }
  function varInput(el) {
    var row = el.closest('[data-vi]'), rows = P.envRows && P.envRows.rows;
    if (!row || !rows) return;
    var i = row.getAttribute('data-vi'), f = el.getAttribute('data-vf'), r;
    if (i === 'new') {
      r = { k: '', v: '', secret: false };
      rows.push(r);
      i = String(rows.length - 1);
      row.setAttribute('data-vi', i); row.classList.remove('new');
      var sb = row.querySelector('.rl-sec');
      if (sb) { sb.disabled = false; sb.removeAttribute('tabindex'); }
      var gx = row.querySelector('.rl-x.ghost');
      if (gx) gx.outerHTML = '<button type="button" class="rl-x" data-act="var-del" title="Remove" aria-label="Remove variable">' + ICON.x + '</button>';
      row.parentNode.insertAdjacentHTML('beforeend', varRow({ k: '', v: '', secret: false }, 'new'));
    } else r = rows[+i];
    if (!r) return;
    r[f] = el.value;
    envEdited();
  }

  // import
  function importHtml() {
    return sheetHead('Import') + '<div class="rl-sbody">' +
      '<label class="rl-field"><span class="rl-micro">Paste a curl command, a fetch() call or a URL</span>' +
      '<textarea class="rl-code rl-imp" rows="8" spellcheck="false" autocapitalize="off" autocomplete="off" autofocus placeholder="curl \'https://api.example.com/items\' \\&#10;  -H \'Accept: application/json\'">' + esc(P.impText || '') + '</textarea></label>' +
      '<div class="rl-lbar"><span class="rl-help">Becomes a new, unsaved request. $VARS turn into {{VARS}}.</span><span class="rl-sp"></span><button type="button" class="rl-btn primary" data-act="do-import">Import request</button></div>' +
      (P.impMsg ? '<div class="' + (P.impMsg.bad ? 'rl-reqerr' : 'rl-warn') + '">' + P.impMsg.lines.map(esc).join('<br>') + '</div>' : '') +
      '<div class="rl-sec2"><div class="rl-micro">Collection file</div><p class="rl-help">A collection exported from here, or a “v2.1 collection” JSON file from another API client. It’s added as a new collection.</p>' +
      '<div class="rl-lbar"><button type="button" class="rl-btn sm" data-act="import-file">Choose a JSON file…</button></div></div></div>';
  }
  function doImport() {
    var ta = q1('.rl-imp'), text = ta ? ta.value : '';
    P.impText = text;
    var t = text.trim();
    if (/^[[{]/.test(t)) { importCollectionText(t); return; }
    var r = Model.parseImport(t);
    if (!r.ok) { P.impMsg = { bad: true, lines: [r.error] }; renderSheet(); return; }
    confirmDiscard().then(function (ok) {
      if (!ok || !P) return;
      loadReq(r.req, '');
      P.fresh = true;
      P.impText = ''; P.impMsg = null;
      closeSheet();
      prefs.tab = r.req.body.mode !== 'none' ? 'body' : r.req.headers.length ? 'headers' : 'params'; savePrefs();
      renderReq();
      if (r.warnings.length) toast(r.warnings[0] + (r.warnings.length > 1 ? ' (+' + (r.warnings.length - 1) + ' more)' : ''), 'info', 4200);
      else toast('Imported — check it, then Send', 'success', 1800);
    });
  }
  function importCollectionText(text) {
    var r = Model.importCollection(text);
    if (!r.ok) { P.impMsg = { bad: true, lines: [r.error] }; if (P.sheet === 'import') renderSheet(); else toast(r.error, 'error'); return; }
    var t = now(), colId = '';
    var ok = trySave(function (st) {
      var c = Model.addCol(st, r.name, t, colId || (colId = Model.newId('c')));
      var last = null;
      r.reqs.forEach(function (q) { var x = Model.cloneReq(q); x.name = q.name; x.col = c.id; x.id = Model.newId('r'); last = Model.saveReq(st, x, t); });
      if (r.vars.length) {
        var e = Model.addEnv(st, r.name + ' variables', t, 'e' + colId.slice(1));
        Model.applyEnvRows(e, r.vars, null, t);
      }
      return { req: last };
    });
    if (!ok) return;
    prefs.open[colId] = true; prefs.lib = 'cols'; savePrefs();
    P.impText = ''; P.impMsg = null;
    toast('Imported ' + plural(r.reqs.length, 'request') + ' into “' + (Model.findById(state.cols, colId) || {}).name + '”' + (r.vars.length ? ' (+ an environment with its variables)' : ''), 'success', 3000);
    if (r.warnings.length) setTimeout(function () { toast(r.warnings[0], 'info', 3600); }, 1200);
    openSheet('lib');
  }
  function pickCollectionFile() {
    var inp = doc().createElement('input');
    inp.type = 'file'; inp.accept = '.json,application/json'; inp.style.display = 'none';
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0];
      inp.remove();
      if (!f || !P) return;
      if (f.size > 4 * 1048576) { toast('That file is too big for a collection', 'error'); return; }
      f.text().then(function (t) { if (P) importCollectionText(t); }, function () { toast('Couldn’t read that file', 'error'); });
    });
    P.el.appendChild(inp);
    inp.click();
  }

  // code snippets
  function codeFor(kind, reveal) {
    var b = Model.build(draft.req, curVars(), reveal ? {} : { keep: maskSet() });
    return kind === 'fetch' ? Model.toFetch(b) : kind === 'python' ? Model.toPython(b) : Model.toCurl(b);
  }
  function codeHtml() {
    var k = prefs.code, hasSecret = Object.keys(maskSet()).length > 0;
    var h = sheetHead('Code') + '<div class="rl-sbody"><div class="rl-seg wide" role="tablist" aria-label="Language">' +
      [['curl', 'cURL'], ['fetch', 'fetch()'], ['python', 'Python']].map(function (x) {
        return '<button type="button" role="tab" class="' + (k === x[0] ? 'on' : '') + '" aria-selected="' + (k === x[0]) + '" data-act="code-kind" data-v="' + x[0] + '">' + x[1] + '</button>';
      }).join('') + '</div>';
    if (hasSecret) h += '<label class="rl-check"><input type="checkbox" data-act="code-reveal"' + (P.codeReveal ? ' checked' : '') + '><span>Show secret values (otherwise they stay as <code>{{name}}</code>)</span></label>';
    h += '<pre class="rl-pre rl-codeview">' + esc(codeFor(k, P.codeReveal)) + '</pre>' +
      '<div class="rl-lbar"><button type="button" class="rl-btn sm" data-act="code-insert">Insert into note</button><span class="rl-sp"></span><button type="button" class="rl-btn primary" data-act="code-copy">Copy</button></div>' +
      (k === 'python' ? '<div class="rl-help">Uses the <code>requests</code> package (<code>pip install requests</code>).</div>' : k === 'fetch' ? '<div class="rl-help">For a browser console or Node 18+. Browsers apply CORS; Node doesn’t.</div>' : '<div class="rl-help">Runs in a terminal — no CORS there.</div>');
    return h + '</div>';
  }

  // save as
  function saveHtml() {
    var s = linked(), name = P.saveName != null ? P.saveName : (s ? s.name + ' copy' : suggestName(draft.req));
    var col = P.saveCol != null ? P.saveCol : (s ? s.col : (state.cols[0] ? state.cols[0].id : '__new'));
    var h = sheetHead(s ? 'Save as' : 'Save request') + '<div class="rl-sbody">' +
      '<label class="rl-field"><span class="rl-micro">Name</span><input class="rl-in" data-save="name" value="' + esc(name) + '" autofocus autocomplete="off" spellcheck="false"></label>' +
      '<label class="rl-field"><span class="rl-micro">Collection</span><select class="rl-sel" data-save="col">';
    state.cols.forEach(function (c) { h += '<option value="' + esc(c.id) + '"' + (col === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; });
    h += '<option value="__new"' + (col === '__new' || !state.cols.length ? ' selected' : '') + '>New collection…</option></select></label>';
    if (col === '__new' || !state.cols.length) h += '<label class="rl-field"><span class="rl-micro">New collection name</span><input class="rl-in" data-save="newcol" value="' + esc(P.saveNew || 'My API') + '" autocomplete="off" spellcheck="false"></label>';
    h += '<div class="rl-lbar"><span class="rl-sp"></span><button type="button" class="rl-btn primary" data-act="do-save">Save</button></div>' +
      '<div class="rl-help">Saved requests sync to your other devices (no responses, no secret values).</div></div>';
    return h;
  }
  function doSave() {
    var nameEl = q1('[data-save="name"]'), colEl = q1('[data-save="col"]'), newEl = q1('[data-save="newcol"]');
    var name = (nameEl && nameEl.value.trim()) || suggestName(draft.req), col = colEl ? colEl.value : '__new';
    var t = now(), newCol = col === '__new' ? Model.newId('c') : '';
    var q = Model.cloneReq(draft.req);
    q.id = ''; q.name = name;
    var res = trySave(function (st) {
      var cid = col;
      if (newCol) cid = Model.addCol(st, (newEl && newEl.value.trim()) || 'My API', t, newCol).id;
      var x = Model.cloneReq(q); x.name = name; x.col = cid; x.id = q.id || (q.id = Model.newId('r'));
      return { req: Model.saveReq(st, x, t) };
    });
    if (!res) return;
    draft.link = res.req.id; draft.base = Model.contentKey(res.req);
    saveDraftNow();
    prefs.open[res.req.col] = true; savePrefs();
    P.saveName = P.saveCol = P.saveNew = null;
    closeSheet();
    renderMeta();
    toast('Saved “' + res.req.name + '”', 'success', 1600);
  }

  // ---- the “⋯” menu ----------------------------------------------------------------------------------------
  function mainMenu(anchor) {
    var s = linked();
    openMenu(anchor, [
      { label: 'New request', value: 'new' },
      { label: s ? 'Save as…' : 'Save…', value: 'saveas' },
      '-',
      { label: 'Import cURL / fetch…', value: 'import' },
      { label: 'Copy as cURL', value: 'curl' },
      { label: 'Code: cURL, fetch, Python…', value: 'code' },
      '-',
      { label: 'Environments…', value: 'envs' },
      { label: 'Collections & history', value: 'lib' },
    ], function (v) {
      if (v === 'new') newRequest();
      else if (v === 'saveas') { P.saveName = P.saveCol = P.saveNew = null; openSheet('save'); }
      else if (v === 'import') { P.impMsg = null; openSheet('import'); }
      else if (v === 'curl') copyText(codeFor('curl', true), 'cURL command copied');
      else if (v === 'code') openSheet('code');
      else if (v === 'envs') openSheet('envs');
      else if (v === 'lib') openSheet('lib');
    });
  }

  // ---- events ------------------------------------------------------------------------------------------------
  function onClick(e) {
    if (!P) return;
    var b = e.target.closest('[data-act]');
    if (!b || !P.el.contains(b) || b.disabled) return;
    var act = b.getAttribute('data-act'), v = b.getAttribute('data-v'), id = b.getAttribute('data-id');
    if (b.tagName === 'INPUT') return;   // checkboxes are handled on change
    switch (act) {
      case 'lib': openSheet('lib'); break;
      case 'menu': mainMenu(b); break;
      case 'back': closeSheet(); break;
      case 'send': send(); break;
      case 'cancel': cancel(); break;
      case 'save': saveCurrent(); break;
      case 'tab':
        prefs.tab = v; savePrefs(); renderTabs(); renderTabBody();
        var tb = q1('.rl-tab.on'); if (tb) tb.focus({ preventScroll: true });
        break;
      case 'kv-del': kvDelete(b); break;
      case 'mp-pick': pickFile(b); break;
      case 'mode':
        draft.req.body.mode = v;
        if (v !== 'none' && (draft.req.method === 'GET' || draft.req.method === 'HEAD')) { draft.req.method = 'POST'; var ms = q1('.rl-method'); if (ms) { ms.innerHTML = methodOptions('POST'); ms.className = 'rl-method rl-m-post'; } }
        renderTabBody(); edited();
        break;
      case 'json-pretty': case 'json-min':
        var pj = Model.prettyJson(draft.req.body.text, act === 'json-min' ? 0 : 2);
        if (!pj.ok) { toast('Fix the JSON first: ' + (pj.line ? 'line ' + pj.line + ', ' : '') + pj.error, 'error', 3000); break; }
        draft.req.body.text = pj.text;
        var ta = q1('[data-f="body.text"]'); if (ta) ta.value = pj.text;
        var st = q1('.rl-jstw'); if (st) st.innerHTML = jsonStatusHtml();
        edited();
        break;
      case 'key-in': draft.req.auth.in = v; renderTabBody(); edited(); break;
      case 'reveal':
        var inp = b.parentNode.querySelector('input');
        if (inp) { var show = inp.type === 'password'; inp.type = show ? 'text' : 'password'; b.classList.toggle('on', show); b.setAttribute('title', show ? 'Hide' : 'Show'); }
        break;
      case 'rtab': prefs.rtab = v; savePrefs(); renderResp(); break;
      case 'rview':
        if (P.resp && P.resp.kind === 'html') prefs.hview = v; else prefs.jview = v;
        savePrefs(); renderResp();
        break;
      case 'r-copy': if (P.resp && !P.resp.err) copyText(bodyText(P.resp), 'Body copied'); break;
      case 'r-save': saveBody(); break;
      case 'r-insert': insertMenu(b); break;
      case 'copy-curl': copyText(codeFor('curl', true), 'cURL command copied'); break;
      // library
      case 'lib-tab': prefs.lib = v; savePrefs(); renderSheet(); if (v === 'hist') loadHist().then(function () { if (P && P.sheet === 'lib') renderSheet(); }); break;
      case 'col-tog': prefs.open[id] = !prefs.open[id]; if (!prefs.open[id]) delete prefs.open[id]; savePrefs(); renderSheet(); break;
      case 'col-menu': colMenu(b, id); break;
      case 'col-add':
        ask({ title: 'New collection', label: 'Name', value: '', placeholder: 'My API', ok: 'Create' }).then(function (n) {
          if (n == null || !P) return;
          var c = trySave(function (st) { return { col: Model.addCol(st, String(n).trim() || 'My API', now(), P.newColId || (P.newColId = Model.newId('c'))) }; });
          P.newColId = null;
          if (c) { prefs.open[c.col.id] = true; savePrefs(); renderSheet(); }
        });
        break;
      case 'new-req': newRequest(); break;
      case 'open-import': P.impMsg = null; openSheet('import'); break;
      case 'req-open': openSaved(id); break;
      case 'req-menu': reqMenu(b, id); break;
      case 'hist-open': openHist(id); break;
      case 'hist-clear':
        ask({ title: 'Clear history?', message: 'Removes the ' + plural((hist || []).length, 'request') + ' kept on this device.', ok: 'Clear', danger: true }).then(function (ok) {
          if (!ok || !P) return;
          hist = []; saveHist(); renderSheet();
        });
        break;
      // environments
      case 'env-use':
        prefs.env = id || ''; savePrefs();
        renderSheet();
        renderMeta(); renderResolved();
        break;
      case 'env-edit': P.envRows = null; P.sheetArg = id; P.sheet = 'env'; renderSheet(); q1('.rl-sheet').scrollTop = 0; break;
      case 'env-add':
        ask({ title: 'New environment', label: 'Name', value: '', placeholder: 'Staging', ok: 'Create' }).then(function (n) {
          if (n == null || !P) return;
          var r = trySave(function (st) { return { env: Model.addEnv(st, String(n).trim() || 'Environment', now(), P.newEnvId || (P.newEnvId = Model.newId('e'))) }; });
          P.newEnvId = null;
          if (!r) return;
          if (!prefs.env) { prefs.env = r.env.id; savePrefs(); }
          P.envRows = null; P.sheetArg = r.env.id; P.sheet = 'env'; renderSheet();
          var k = q1('.rl-vr.new .rl-k'); if (k) k.focus();
        });
        break;
      case 'env-dup':
        flushEnv();
        var src = Model.findById(state.envs, P.sheetArg);
        if (!src) break;
        var nid = Model.newId('e');
        var rr = trySave(function (st) {
          var e2 = Model.addEnv(st, src.name + ' copy', now(), nid);
          var x = Model.findById(st.envs, src.id);
          Model.applyEnvRows(e2, Model.envRows(x || src, secrets), st === state ? secrets : JSON.parse(JSON.stringify(secrets)), now());
          return { env: e2 };
        });
        if (rr) { saveSecrets(); P.envRows = null; P.sheetArg = nid; renderSheet(); toast('Duplicated', 'success', 1200); }
        break;
      case 'env-del':
        var ed = Model.findById(state.envs, P.sheetArg);
        if (!ed) break;
        ask({ title: 'Delete “' + ed.name + '”?', message: 'Its variables are removed on every device.', ok: 'Delete', danger: true }).then(function (ok) {
          if (!ok || !P) return;
          clearTimeout(P.envT); P.envRows = null;
          Model.deleteEnv(state, ed.id, now(), secrets); saveSecrets(); persist();
          if (prefs.env === ed.id) { prefs.env = ''; savePrefs(); }
          P.sheet = 'envs'; renderSheet(); renderResolved();
        });
        break;
      case 'var-secret':
        var row = b.closest('[data-vi]'), vr = P.envRows && P.envRows.rows[+row.getAttribute('data-vi')];
        if (!vr) break;
        vr.secret = !vr.secret;
        flushEnv();
        renderSheet();
        toast(vr.secret ? '“' + (vr.k || 'variable') + '” is secret — its value stays on this device' : '“' + (vr.k || 'variable') + '” syncs again', 'info', 2200);
        break;
      case 'var-del':
        var row2 = b.closest('[data-vi]');
        if (!row2 || !P.envRows) break;
        P.envRows.rows.splice(+row2.getAttribute('data-vi'), 1);
        flushEnv(); renderSheet();
        break;
      // import / code / save
      case 'do-import': doImport(); break;
      case 'import-file': pickCollectionFile(); break;
      case 'code-kind': prefs.code = v; savePrefs(); renderSheet(); break;
      case 'code-copy': copyText(codeFor(prefs.code, P.codeReveal), ({ curl: 'cURL command', fetch: 'fetch() code', python: 'Python code' })[prefs.code] + ' copied'); break;
      case 'code-insert':
        insertIntoNote(Model.fence(prefs.code === 'python' ? 'python' : prefs.code === 'fetch' ? 'js' : 'bash', codeFor(prefs.code, false)), 'Code inserted');
        break;
      case 'do-save': doSave(); break;
    }
  }
  function onInput(e) {
    if (!P) return;
    var t = e.target, f;
    if ((f = t.getAttribute('data-f')) && t.tagName !== 'SELECT' && t.type !== 'checkbox') { setField(f, t); return; }
    if (t.getAttribute('data-kvf') && t.tagName === 'INPUT' && t.type !== 'checkbox') { kvInput(t); return; }
    if (t.getAttribute('data-vf')) { varInput(t); return; }
    if (t.hasAttribute('data-envname')) {
      var en = Model.findById(state.envs, P.sheetArg);
      if (en) { clearTimeout(P.envNameT); P.envNameT = setTimeout(function () { if (!P) return; var x = Model.findById(state.envs, en.id); if (x && t.value.trim()) { x.name = Model.uniqueName(state.envs, t.value.trim().slice(0, Model.LIM.name), x.id); x.u = now(); state.envs.sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; }); persist(); renderMeta(); } }, 500); }
      return;
    }
    if (t.classList.contains('rl-q')) {
      clearTimeout(P.qT);
      P.qT = setTimeout(function () { if (!P) return; P.rsearch = t.value; renderRespBody(); }, 160);
      return;
    }
    if (t.classList.contains('rl-hf')) {
      P.hfilter = t.value;
      clearTimeout(P.hfT);
      P.hfT = setTimeout(function () { if (!P || P.sheet !== 'lib') return; var at = t.selectionStart; renderSheet(); var n = q1('.rl-hf'); if (n) { n.focus(); try { n.setSelectionRange(at, at); } catch (x) {} } }, 160);
      return;
    }
    if (t.classList.contains('rl-imp')) { P.impText = t.value; return; }
    if (t.getAttribute('data-save') === 'name') P.saveName = t.value;
    if (t.getAttribute('data-save') === 'newcol') P.saveNew = t.value;
  }
  function onChange(e) {
    if (!P) return;
    var t = e.target, f;
    if ((f = t.getAttribute('data-f'))) {
      if (t.tagName === 'SELECT' || f === 'opt.timeout') onFieldChange(f, t);
      else if (t.type === 'checkbox') setField(f, t);
      return;
    }
    if (t.getAttribute('data-kvf') && (t.type === 'checkbox' || t.tagName === 'SELECT')) { kvInput(t); return; }
    if (t.getAttribute('data-act') === 'code-reveal') { P.codeReveal = t.checked; renderSheet(); return; }
    if (t.getAttribute('data-save') === 'col') { P.saveCol = t.value; var n = q1('[data-save="name"]'); if (n) P.saveName = n.value; renderSheet(); }
  }
  function onFocusOut(e) {
    if (!P) return;
    if (e.target.getAttribute && e.target.getAttribute('data-vf')) flushEnv();
  }
  function onKey(e) {
    if (!P || isMin()) return;   // parked in the dock: keys belong to the editor
    var k = e.key, t = e.target, mod = e.ctrlKey || e.metaKey;
    if (k === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (closeMenu() || closeDlg() || closeSheet()) return;
      close();
      return;
    }
    if (mod && k === 'Enter' && !e.altKey) { e.preventDefault(); e.stopPropagation(); if (!P.sheet) send(); else if (P.sheet === 'import') doImport(); else if (P.sheet === 'save') doSave(); return; }
    if (mod && (k === 's' || k === 'S') && !e.altKey && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); if (!P.sheet) saveCurrent(); else if (P.sheet === 'save') doSave(); return; }
    if (!mod && k === 'Enter' && !e.isComposing) {
      if (t.classList.contains('rl-url')) { e.preventDefault(); send(); }
      else if (t.classList.contains('rl-q')) { e.preventDefault(); clearTimeout(P.qT); if (P.rsearch !== t.value) { P.rsearch = t.value; renderRespBody(); } nextHit(e.shiftKey ? -1 : 1); }
      else if (t.getAttribute('data-save')) { e.preventDefault(); doSave(); }
    }
    if (!mod) e.stopPropagation();   // typing here must not reach the editor's shortcuts
  }
  function onMinimize() { closeMenu(); }

  // ---- open / close --------------------------------------------------------------------------------------------
  function cleanup() {
    if (!P) return;
    var p = P;
    if (p.sending) { p.sending.cancelled = true; stopRun(p.sending); if (p.sending.ctrl) try { p.sending.ctrl.abort(); } catch (e) {} }
    closeMenu();
    flushEnv();
    saveDraftNow();
    clearTimeout(p.draftT); clearTimeout(p.envT); clearTimeout(p.qT); clearTimeout(p.hfT); clearTimeout(p.envNameT);
    if (p.resp && p.resp.imgUrl) { try { URL.revokeObjectURL(p.resp.imgUrl); } catch (e) {} }
    P = null;
  }
  function close() {
    var el = document.getElementById(PANEL_ID);
    if (el) el.remove();
    cleanup();
  }
  function open() {
    Cade.closeAllMenus();
    if (document.getElementById(PANEL_ID)) { close(); return; }
    load();
    var el = Cade.mkPanel(PANEL_ID, TITLE,
      '<div class="rl-root" tabindex="-1"><div class="rl-main"><section class="rl-req" aria-label="Request"></section><section class="rl-resp" aria-label="Response"></section></div>' +
      '<div class="rl-sheet" hidden></div>' +
      '<datalist id="rl-hnames">' + HEADER_NAMES.map(function (n) { return '<option value="' + n + '">'; }).join('') + '</datalist>' +
      '<datalist id="rl-ctypes">' + CTYPES.map(function (n) { return '<option value="' + n + '">'; }).join('') + '</datalist></div>');
    var tools = document.createElement('div');
    tools.className = 'rl-tools';
    tools.innerHTML = '<button type="button" class="rl-hbtn" data-act="lib" title="Collections and history" aria-label="Collections and history">' + ICON.lib + '</button>' +
      '<button type="button" class="rl-hbtn" data-act="menu" title="More" aria-label="More actions">' + ICON.more + '</button>';
    var head = el.querySelector('.cade-panel-head');
    if (head) head.insertBefore(tools, el.querySelector('.cade-panel-popbtn') || el.querySelector('.cade-panel-minbtn') || el.querySelector('.cade-panel-x'));
    tools.addEventListener('pointerdown', function (e) { e.stopPropagation(); });   // controls, not a drag handle
    P = { el: el, sheet: null, resp: null, sending: null, menu: null, dlg: null, reqErr: '', rsearch: '', fresh: !draft.link };
    el._onClose = cleanup;
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    el.addEventListener('change', onChange);
    el.addEventListener('focusout', onFocusOut);
    el.addEventListener('keydown', onKey);
    el.addEventListener('cade-panel-minimize', onMinimize);
    renderReq();
    renderResp();
    if (!draft.req.url) setTimeout(function () { var u = q1('.rl-url'); if (u && !('ontouchstart' in window)) u.focus(); }, 30);
  }

  Cade.registerWidget({
    name: 'Request Lab',
    description: 'A small API client: send HTTP requests, read JSON responses, save collections, import and copy cURL',
    icon: '🔌',
    tags: 'api,http,rest,request,requests,curl,fetch,json,client,headers,endpoint,webhook,graphql,cors,developer,dev,test api,environment,variables',
    open: open,
    close: close,
  });
})();
