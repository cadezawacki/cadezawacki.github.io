/* Cipher Lab core — the registry every cipher family adds itself to, the glyph
 * sets that pictorial ciphers draw with, and small shared helpers.
 *
 * Loaded before the family files (cl-*.js). Every family is an IIFE that calls
 * CipherLab.add(def) for each cipher and CipherLab.addGlyphs(id, set) for each
 * glyph set. Works in the browser (window.CipherLab) and in node
 * (globalThis.CipherLab after require('./cl-core.js')). ES5 style, no DOM.
 *
 * A cipher definition:
 *   id      'kebab-case', unique
 *   name    display name
 *   cat     one of CATS ids
 *   blurb   one line (≤ 110 chars): what it is
 *   how     optional: 1–3 sentences on how it works, shown in Translate
 *   tags    optional comma list for search
 *   encode(text, opts) → output (or a Promise of one when async: true);
 *           opts holds the current value of each option below
 *   decode(input) → text (or a Promise); leave out for a one-way cipher and
 *           set oneWay: 'why it can't be reversed'
 *   norm(text) → what decode(encode(text)) gives back (case folded, letters
 *           only, …). Optional; identity when absent. Tests hold you to it.
 *   lossy   optional one line on what the round trip drops ("Letters only")
 *   fuzzy   optional one line when decode can only guess ("Word splits are
 *           ambiguous"); the round trip is then not held to norm()
 *   mono    true when the output reads best in monospace (codes, hashes, bytes)
 *   pre     true when the output is line art that must not wrap (banners);
 *           shown unwrapped with sideways scroll
 *   async   true when encode / decode return Promises
 *   maxIn   optional cap on input characters (slow encoders)
 *   glyphs  glyph set id, for ciphers whose output is drawn
 *   options optional settings the user can change, each
 *           { id, label, def, choices: [...], max }: a short text value
 *           with suggested choices; the user may also type their own (up to
 *           max characters). Only encode() reads them: decode must work
 *           whatever was chosen. Keep the choices few (a row of chips).
 *
 * Output kinds:
 *   'text'                       a string
 *   { tokens: [...] }            glyph ciphers (with def.glyphs): each token is
 *                                a key of the glyph set, ' ' (word gap), '\n',
 *                                or any other string, shown as plain text.
 *                                decode() then takes such a token array.
 *   { svg: '<svg…>', w, h }      a whole picture (barcodes); always one-way.
 *
 * A glyph set:
 *   name    display name
 *   w, h    viewBox of one glyph
 *   keys    the keyboard, in order (what decode can be typed with)
 *   svg(key) → inner SVG markup for that glyph ('' if unknown)
 *   label(key) → caption under the glyph on the keyboard (default: the key)
 *   paint   'stroke' (default: currentColor lines, no fill), 'fill'
 *           (currentColor shapes) or 'color' (the markup sets its own colors)
 *   stroke  stroke width in viewBox units for 'stroke' sets (default 1.6)
 *   join    true when glyphs touch with no gap (a shared wire or baseline)
 *   has(key) optional, for tokens drawn that are not on the keyboard */
(function (root) {
  'use strict';
  if (root.CipherLab) return;

  var CATS = [
    { id: 'classical', name: 'Classical' },
    { id: 'codes', name: 'Codes & signals' },
    { id: 'pictorial', name: 'Pictorial' },
    { id: 'scripts', name: 'Scripts' },
    { id: 'wordplay', name: 'Wordplay' },
    { id: 'encoding', name: 'Encodings' },
    { id: 'hidden', name: 'Hidden text' },
    { id: 'barcode', name: 'Barcodes' },
    { id: 'hash', name: 'Hashes' }
  ];
  var CAT_IDS = {};
  CATS.forEach(function (c) { CAT_IDS[c.id] = true; });

  var list = [], byId = {}, glyphSets = {};

  function fail(msg) { throw new Error('CipherLab: ' + msg); }

  function add(def) {
    if (!def || typeof def !== 'object') fail('add() needs a definition');
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(def.id || '')) fail('bad id ' + def.id);
    if (byId[def.id]) fail('duplicate id ' + def.id);
    if (!def.name) fail(def.id + ': no name');
    if (!CAT_IDS[def.cat]) fail(def.id + ': unknown cat ' + def.cat);
    if (typeof def.encode !== 'function') fail(def.id + ': no encode');
    if (def.decode != null && typeof def.decode !== 'function') fail(def.id + ': decode is not a function');
    if (!def.decode && !def.oneWay) fail(def.id + ': one-way ciphers need oneWay: "why"');
    if (def.options != null) {
      if (!Array.isArray(def.options)) fail(def.id + ': options must be a list');
      def.options.forEach(function (o) {
        if (!o || !/^[a-z0-9-]+$/.test(o.id || '') || !o.label || typeof o.def !== 'string' || !Array.isArray(o.choices)) fail(def.id + ': each option needs id, label, def and choices');
      });
    }
    list.push(def);
    byId[def.id] = def;
    return def;
  }

  // The value of each option: the saved one when it is a usable string,
  // else the default.
  function opts(def, saved) {
    var o = {};
    (def.options || []).forEach(function (x) {
      var v = saved && saved[x.id];
      o[x.id] = typeof v === 'string' && v.trim() ? v : x.def;
    });
    return o;
  }

  function addGlyphs(id, set) {
    if (!/^[a-z0-9-]+$/.test(id || '')) fail('bad glyph set id ' + id);
    if (glyphSets[id]) fail('duplicate glyph set ' + id);
    if (!set || !(set.w > 0) || !(set.h > 0) || !Array.isArray(set.keys) || typeof set.svg !== 'function') fail('glyph set ' + id + ' needs w, h, keys, svg()');
    set.id = id;
    if (!set.paint) set.paint = 'stroke';
    if (!set.label) set.label = function (k) { return k; };
    if (!set.has) {
      var known = {};
      set.keys.forEach(function (k) { known[k] = true; });
      set.has = function (k) { return !!known[k]; };
    }
    glyphSets[id] = set;
    return set;
  }

  // ------------------------------------------------------------------ helpers
  var TE = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
  var TD = typeof TextDecoder !== 'undefined' ? new TextDecoder('utf-8', { ignoreBOM: true }) : null;

  // String → UTF-8 bytes.
  function utf8(s) {
    s = String(s);
    if (TE) return TE.encode(s);
    var out = [];
    for (var i = 0; i < s.length; i++) {
      var c = s.codePointAt(i);
      if (c > 0xffff) i++;
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | c >> 6, 0x80 | c & 63);
      else if (c < 0x10000) out.push(0xe0 | c >> 12, 0x80 | c >> 6 & 63, 0x80 | c & 63);
      else out.push(0xf0 | c >> 18, 0x80 | c >> 12 & 63, 0x80 | c >> 6 & 63, 0x80 | c & 63);
    }
    return new Uint8Array(out);
  }
  // UTF-8 bytes → string (invalid sequences become U+FFFD).
  function utf8d(b) {
    b = b instanceof Uint8Array ? b : new Uint8Array(b);
    if (TD) return TD.decode(b);
    var s = '', i = 0;
    while (i < b.length) {
      var c = b[i++], n = 0, cp;
      if (c < 0x80) { s += String.fromCharCode(c); continue; }
      if (c >= 0xf0 && c < 0xf8) { n = 3; cp = c & 7; }
      else if (c >= 0xe0) { n = 2; cp = c & 15; }
      else if (c >= 0xc0) { n = 1; cp = c & 31; }
      else { s += '�'; continue; }
      if (i + n > b.length) { s += '�'; break; }
      for (var j = 0; j < n; j++) cp = cp << 6 | b[i++] & 63;
      s += String.fromCodePoint(cp);
    }
    return s;
  }
  function hex(b, sep) {
    var a = [];
    for (var i = 0; i < b.length; i++) a.push((b[i] < 16 ? '0' : '') + b[i].toString(16));
    return a.join(sep || '');
  }
  function unhex(s) {
    s = String(s).replace(/0x/gi, '').replace(/[^0-9a-f]/gi, '');
    if (s.length % 2) s = '0' + s;
    var out = new Uint8Array(s.length / 2);
    for (var i = 0; i < out.length; i++) out[i] = parseInt(s.substr(i * 2, 2), 16);
    return out;
  }
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function b64(b) {
    var s = '', i;
    for (i = 0; i + 2 < b.length; i += 3) {
      var n = b[i] << 16 | b[i + 1] << 8 | b[i + 2];
      s += B64[n >> 18] + B64[n >> 12 & 63] + B64[n >> 6 & 63] + B64[n & 63];
    }
    if (i < b.length) {
      var m = b[i] << 16 | (i + 1 < b.length ? b[i + 1] << 8 : 0);
      s += B64[m >> 18] + B64[m >> 12 & 63] + (i + 1 < b.length ? B64[m >> 6 & 63] : '=') + '=';
    }
    return s;
  }
  function unb64(s) {
    s = String(s).replace(/-/g, '+').replace(/_/g, '/').replace(/[^A-Za-z0-9+/]/g, '');
    var out = [], buf = 0, bits = 0;
    for (var i = 0; i < s.length; i++) {
      buf = buf << 6 | B64.indexOf(s[i]); bits += 6;
      if (bits >= 8) { bits -= 8; out.push(buf >> bits & 255); }
    }
    return new Uint8Array(out);
  }
  function invert(map) {
    var out = {};
    for (var k in map) if (Object.prototype.hasOwnProperty.call(map, k)) out[map[k]] = k;
    return out;
  }
  // Replace each letter through `table` (keys: 'A'–'Z'; values: strings),
  // keeping lower case when the source letter was lower case and the value is
  // a letter string. Characters not in the table pass through.
  function mapLetters(text, table) {
    var out = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text[i], up = ch.toUpperCase(), v = table[up];
      if (v == null) { out += ch; continue; }
      out += ch !== up && /^[A-Za-z]+$/.test(v) ? v.toLowerCase() : v;
    }
    return out;
  }
  // Text → glyph tokens: letters (upper-cased) the set knows, ' ' between
  // words, '\n' for line breaks, anything else passes through as itself.
  function glyphTokens(text, set, fold) {
    var out = [], prevGap = true;
    var chars = Array.from(String(text));
    for (var i = 0; i < chars.length; i++) {
      var ch = chars[i], key = fold === false ? ch : ch.toUpperCase();
      if (ch === '\n') { out.push('\n'); prevGap = true; continue; }
      if (/\s/.test(ch)) { if (!prevGap) out.push(' '); prevGap = true; continue; }
      out.push(set.has(key) ? key : ch);
      prevGap = false;
    }
    while (out.length && out[out.length - 1] === ' ') out.pop();
    return out;
  }
  // Glyph tokens → text: keys map through `back` (default: the key itself).
  function tokensText(tokens, back) {
    var s = '';
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      s += t === ' ' || t === '\n' ? t : back && back[t] != null ? back[t] : t;
    }
    return s;
  }

  var api = {
    CATS: CATS,
    add: add,
    addGlyphs: addGlyphs,
    get: function (id) { return byId[id] || null; },
    list: function () { return list.slice(); },
    glyphs: function (id) { return glyphSets[id] || null; },
    opts: opts,
    glyphList: function () { return Object.keys(glyphSets).map(function (k) { return glyphSets[k]; }); },
    // Shared primitives one family provides for others (looked up at call
    // time, never at load time): the hash family sets sha256, sha1, md5,
    // sha512 (Uint8Array → Uint8Array) and crc32 (Uint8Array → uint32).
    lib: {},
    util: {
      utf8: utf8, utf8d: utf8d, hex: hex, unhex: unhex, b64: b64, unb64: unb64,
      invert: invert, mapLetters: mapLetters, glyphTokens: glyphTokens, tokensText: tokensText,
      ALPHA: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
    },
    // Output kind of a value encode() returned.
    kind: function (out) {
      if (typeof out === 'string') return 'text';
      if (out && Array.isArray(out.tokens)) return 'glyphs';
      if (out && typeof out.svg === 'string') return 'picture';
      return 'unknown';
    }
  };
  root.CipherLab = api;
})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this);
