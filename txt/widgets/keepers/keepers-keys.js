/* The Keepers: typing on a phone. The keys, and the line they type into.
 *
 * The phone's own keyboard is tall, brings a suggestion bar, emoji and a microphone, and opening and
 * closing it shakes the whole page. These keys are part of the page: they stay put under the story and
 * the chat, and never move anything. What they type goes into a line of their own, not into a field the
 * browser edits: a field with the focus is the browser's, which looks after its caret, scrolls the page
 * for it and lays out around it at every letter.
 *
 *   var l = __KeepersKeys.line(input)      a line in the place of an <input>, which keeps the text
 *     l.el, l.input, l.get(), l.at()       what is in it, and where its caret is
 *     l.put(text, at)                      written by the keys: the input's 'input' event follows once it is on the screen
 *     l.use(bool)                          this, or the input itself
 *     l.live(bool)                         its caret shows
 *     l.hint(text)                         what it says while nothing is in it
 *     l.onTap = function () {}             it was tapped (the caret goes there by itself)
 *   input.value can be set as ever: the line shows it.
 *
 *   var k = __KeepersKeys.mount(container, { onHide(), haptics, next(text, at) })
 *        haptics: false for keys that aren't felt; else how long a key's pulse is, in ms (Android; 40 if it isn't said)
 *        next: { letter: 0…1 }, how likely each is to come next: a touch between two keys goes to the likelier one
 *   k.target(line, { enter(), label, autoCap })   the line the keys type into (null: none);
 *                                         autoCap: a capital to start each sentence (chat)
 *   k.show(bool)                          show or hide the keys
 *   k.haptics(false | ms)                 the same, later
 *   k.isTarget(input) → bool              the keys are there, and type into this
 *   k.destroy()
 *
 * As on the phone's own keyboard: a letter shows over its key as the finger comes down and is typed as it
 * lets go, so one can slide to the right key first; a second finger types the first one's letter; space,
 * held, moves the caret; delete, held, goes on, soon by words.
 * UMD: window.__KeepersKeys in the page, module.exports in node (pure parts). */
(function (root) {
  'use strict';

  var LETTERS = [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
    ['shift', 'z', 'x', 'c', 'v', 'b', 'n', 'm', 'bksp'],
    ['num', '"', 'space', '\'', 'hide', 'enter']
  ];
  var NUMBERS = [
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
    ['-', '/', ':', ';', '(', ')', '&', '@', '?', '!'],
    ['.', ',', '#', '%', '+', '=', '*', '\'', 'bksp'],
    ['abc', '"', 'space', '.', 'hide', 'enter']
  ];
  var WIDE = { shift: 1.45, bksp: 1.45, num: 1.4, abc: 1.4, space: 4, hide: 1.15, enter: 2 };
  // these do what they do as the finger comes down; the rest as it lets go
  var AT_ONCE = { shift: 1, num: 1, abc: 1, bksp: 1 };
  var IC = {
    shift: '<path d="M12 5l7 7.5h-4V19H9v-6.5H5z"/>',
    caps: '<path d="M12 4.5l7 7h-4V16H9v-4.5H5z"/><path d="M9 19.5h6"/>',
    bksp: '<path d="M9 6h10.5a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H9l-6-6z"/><path d="M12.5 9.5l5 5M17.5 9.5l-5 5"/>',
    hide: '<rect x="3" y="4" width="18" height="11" rx="2"/><path d="M7 8h.01M10.5 8h.01M14 8h.01M17 8h.01M8 11.5h8"/><path d="M9 18.5l3 2.5 3-2.5"/>'
  };
  function svg(name) {
    return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[name] + '</svg>';
  }
  var LABEL = { shift: 'Shift', bksp: 'Delete', num: 'Numbers and marks', abc: 'Letters', space: 'Space', hide: 'Hide the keyboard', enter: 'Enter', '"': 'Quote', '\'': 'Apostrophe' };

  // ---- the text edit itself (pure: tested in node)
  // → { value, caret } after typing t (or deleting, for t === null; a word at once, for t === false) at [a, b) in v.
  function edit(v, a, b, t, max) {
    v = String(v == null ? '' : v);
    if (a == null || b == null) { a = b = v.length; }
    a = Math.max(0, Math.min(a, v.length)); b = Math.max(a, Math.min(b, v.length));
    if (t === null || t === false) {
      if (a !== b) return { value: v.slice(0, a) + v.slice(b), caret: a };
      if (!a) return { value: v, caret: 0 };
      // a whole surrogate pair at once
      var n = t === false ? a - v.slice(0, a).replace(/\S+\s*$/, '').length || a
        : a >= 2 && /[\uDC00-\uDFFF]/.test(v.charAt(a - 1)) && /[\uD800-\uDBFF]/.test(v.charAt(a - 2)) ? 2 : 1;
      return { value: v.slice(0, a - n) + v.slice(b), caret: a - n };
    }
    var nv = v.slice(0, a) + t + v.slice(b);
    if (max > 0 && nv.length > max) return { value: v, caret: b };
    return { value: nv, caret: a + t.length };
  }

  // The key under a point: the one touched, or else the nearest in the layer
  // showing, so a tap in the gap between two keys still types (pure: tested in node).
  // rects: [{ k, l, t, r, b }]
  function nearest(rects, x, y) {
    var best = null, bd = Infinity;
    for (var i = 0; i < rects.length; i++) {
      var q = rects[i];
      var dx = x < q.l ? q.l - x : x > q.r ? x - q.r : 0, dy = y < q.t ? q.t - y : y > q.b ? y - q.b : 0;
      var d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = q; }
    }
    return best;
  }

  // The key a finger meant: the one under it, except near the edge of a letter that can hardly come next,
  // beside one that most likely does (pure: tested in node). In the middle of a key it is always that key.
  // rects: with c, the letter it types, or '' for one that types none; like: { letter: 0…1 } or null
  var PULL = 0.24;
  function aim(rects, x, y, like) {
    var q = nearest(rects, x, y);
    if (!q || !q.c || !like) return q;
    var far = function (k) { var dx = (x - (k.l + k.r) / 2) / (k.r - k.l), dy = (y - (k.t + k.b) / 2) / (k.b - k.t); return dx * dx + dy * dy; };
    var own = far(q) - PULL * (like[q.c] || 0), best = q;
    for (var i = 0; i < rects.length; i++) {
      var n = rects[i];
      if (n === q || !n.c || !like[n.c] || Math.abs(n.l - q.l) > (q.r - q.l) * 1.6 || Math.abs(n.t - q.t) > (q.b - q.t) * 1.6) continue;
      var d = far(n) - PULL * like[n.c];
      if (d < own - 1e-9) { own = d; best = n; }
    }
    return best;
  }

  // How likely each letter is to come next in a word begun, by the words it may be (pure: tested in node).
  // → { letter: 0…1 }, or null when none of them begins like that
  function likely(words, part) {
    var n = {}, top = 0, p = String(part || '').toLowerCase();
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      if (w.length <= p.length || w.lastIndexOf(p, 0) !== 0) continue;
      var c = w.charAt(p.length);
      if (!/[a-z]/.test(c)) continue;
      n[c] = (n[c] || 0) + 1;
      if (n[c] > top) top = n[c];
    }
    if (!top) return null;
    for (var k in n) n[k] = 0.5 + n[k] / top / 2;
    return n;
  }

  // ---- what there is to see of the page, and where the game goes in it (pure: tested in node)
  // m: { ih: the window's height; vh, vt, scale: what is seen of it (the visual viewport); tall: how tall the
  //   window is when nothing is wrong with it, if known; app: opened from the Home Screen; typing: a box has the
  //   phone's own keyboard }
  // → { kb: the phone's keyboard is up; h: the game's height in px (0: the window's, by CSS); top: how far down it
  //     goes; low: how much of the screen is left empty under the window }
  // On the Home Screen an iPhone may take its window for as much too low as the clock is high, once a keyboard was
  // there or another app, and keep to that until the app is closed. Whatever is made taller than the window is cut
  // off at its edge then, and can't be tapped there: below it there is only the page's own color.
  // (Zoomed in on, what is seen of it says nothing about the keyboard.)
  function frame(m) {
    var full = Math.max(m.ih, m.tall || 0), seen = m.scale > 1.05 ? full : m.vh, short = full - m.ih;
    if (m.typing && full - seen > 120) return { kb: true, h: Math.round(seen), top: Math.max(0, Math.round(m.vt)), low: 0 };
    return { kb: false, h: 0, top: 0, low: m.app && short > 4 && short <= 120 ? Math.round(short) : 0 };
  }

  // How a key can be felt here. 'buzz': the browser vibrates (Android), as the key goes down. (So can a browser on a
  // computer, as far as it knows: without a touch screen there is nothing to feel it with.)
  // 'tick': an iPhone's has no such call. It ticks when a finger lets go of a switch, and only
  // for the finger itself, never for a click made by a script (WebKit: CheckboxSwitch.cpp,
  // CheckboxInputType::willDispatchClick). So each key has a switch lying over it, unseen.
  function feel(win) {
    win = win || root;
    var n = win && win.navigator, I = win && win.HTMLInputElement;
    if (!n) return '';
    if (!(n.maxTouchPoints > 0)) return '';
    if (typeof n.vibrate === 'function') return 'buzz';
    return I && 'switch' in I.prototype ? 'tick' : '';
  }

  // once what was just written is on the screen
  function shown(f) {
    var done = false, go = function () { if (done) return; done = true; clearTimeout(t); f(); };
    var t = setTimeout(go, 120);   // (a page in the background draws nothing)
    if (root && root.requestAnimationFrame) root.requestAnimationFrame(function () { setTimeout(go, 0); });
  }

  // ---------------------------------------------------------------- the line
  function line(input) {
    var doc = input.ownerDocument, own = Object.getOwnPropertyDescriptor(root.HTMLInputElement.prototype, 'value');
    var el = doc.createElement('div'), at = 0, used = false, on = false, telling = false, look = 0, drag = null, blinkT = 0;
    el.className = input.className + ' kp-line';
    el.setAttribute('role', 'textbox'); el.setAttribute('aria-multiline', 'false'); el.tabIndex = 0;
    el.setAttribute('aria-label', input.getAttribute('aria-label') || input.placeholder || '');
    el.innerHTML = '<span class="kp-line-ph"></span><div class="kp-line-v"><span></span><i></i><span></span></div>';
    var ph = el.firstChild, view = el.lastChild, caret = view.children[1];
    var a = view.firstChild.appendChild(doc.createTextNode('')), b = view.lastChild.appendChild(doc.createTextNode(''));
    ph.textContent = input.placeholder || '';
    function get() { return own.get.call(input); }
    function paint() {
      var v = get(), x = v.slice(0, at), y = v.slice(at);
      if (a.data !== x) a.data = x;
      if (b.data !== y) b.data = y;
      if (ph.hidden !== !!v) ph.hidden = !!v;
      if (on) { if (!blinkT) caret.classList.add('is-still'); clearTimeout(blinkT); blinkT = setTimeout(function () { blinkT = 0; caret.classList.remove('is-still'); }, 420); }   // it doesn't blink while one types
      if (!look && (v.length > 18 || view.scrollLeft)) look = root.requestAnimationFrame(reveal);
    }
    // in a text longer than the line, the caret stays in sight
    function reveal() {
      look = 0;
      var x = caret.offsetLeft, w = view.clientWidth, s = view.scrollLeft, end = at >= get().length;
      if (!w) return;
      if (x > s + w - (end ? 4 : 28)) view.scrollLeft = x - w + (end ? 4 : 60);
      else if (x < s + 24) view.scrollLeft = Math.max(0, x - 60);
      else if (end && x < w) view.scrollLeft = 0;
    }
    function put(v, c) {
      if (v === get() && c === at) return;
      own.set.call(input, v);
      at = Math.max(0, Math.min(c == null ? v.length : c, v.length));
      if (menu) shut();
      paint();
      if (telling) return;
      telling = true;
      shown(function () { telling = false; input.dispatchEvent(new Event('input', { bubbles: true })); });
    }
    Object.defineProperty(input, 'value', {
      configurable: true, enumerable: true,
      get: get,
      set: function (v) { own.set.call(input, v); at = get().length; paint(); }
    });
    // where in the text a finger is: between the two letters it is nearest to
    function place(x) {
      var v = get(), n = v.length; if (!n) return;
      var r = doc.createRange(), lo = 0, hi = n;
      var edge = function (i) {   // (how far the text before i goes; it is in two pieces, on either side of the caret)
        var t = i <= at ? a : b, j = i <= at ? i : i - at;
        if (!j) return (i <= at ? view.firstChild : view.lastChild).getBoundingClientRect().left;
        r.setStart(t, 0); r.setEnd(t, j);
        return r.getBoundingClientRect().right;
      };
      while (lo < hi) { var mid = (lo + hi) >> 1; if (edge(mid) < x) lo = mid + 1; else hi = mid; }
      if (lo > 0 && x - edge(lo - 1) < edge(lo) - x) lo--;
      go(lo);
    }
    function go(i) { i = Math.max(0, Math.min(i, get().length)); if (i !== at) { at = i; paint(); } }
    // held for a moment: paste, copy and clear. The phone's own menu knows nothing of this line.
    var clip = (root.navigator && root.navigator.clipboard) || {}, menu = null, holdT = 0, held = 0;
    function shut() { clearTimeout(holdT); if (!menu) return; menu.remove(); menu = null; doc.removeEventListener('pointerdown', away, true); }
    function away(e) { if (menu && !menu.contains(e.target)) shut(); }
    function offer(x) {
      shut();
      var v = get(), acts = (clip.readText ? ['Paste'] : []).concat(v && clip.writeText ? ['Copy'] : [], v ? ['Clear'] : []), p = el.parentNode;
      if (!acts.length || !p) return;
      drag = null;
      menu = doc.createElement('div'); menu.className = 'kp-line-menu'; menu.setAttribute('role', 'menu');
      acts.forEach(function (t) { var q = menu.appendChild(doc.createElement('button')); q.type = 'button'; q.setAttribute('role', 'menuitem'); q.textContent = t; });
      p.appendChild(menu);
      var r = p.getBoundingClientRect(), w = menu.offsetWidth;
      menu.style.left = Math.max(8, Math.min(x - r.left - w / 2, r.width - w - 8)) + 'px';
      menu.addEventListener('mousedown', function (e) { e.preventDefault(); });
      menu.addEventListener('click', function (e) {
        var q = e.target.closest('button'), t = q && q.textContent; if (!t) return;
        shut();
        if (t === 'Paste') clip.readText().then(paste, function () { /* not allowed: as it was */ });
        else if (t === 'Copy') clip.writeText(get()).catch(function () { /* not allowed */ });
        else put('', 0);
      });
      doc.addEventListener('pointerdown', away, true);
    }
    // (in one line, and no more of it than fits)
    function paste(t) {
      var v = get(), n = input.maxLength > 0 ? input.maxLength - v.length : 1e4;
      t = String(t || '').replace(/\s+/g, ' ').replace(at ? /\s$/ : /^\s|\s$/g, '').slice(0, Math.max(0, n));
      if (!t) return;
      var r = edit(v, at, at, t, input.maxLength);
      put(r.value, r.caret);
    }
    el.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      e.preventDefault();
      drag = e.pointerId; held = e.clientX;
      if (api.onTap) api.onTap();
      place(e.clientX);
      clearTimeout(holdT); holdT = setTimeout(function () { offer(held); }, 460);
    });
    el.addEventListener('pointermove', function (e) {
      if (drag !== e.pointerId) return;
      if (Math.abs(e.clientX - held) > 8) clearTimeout(holdT);
      place(e.clientX);
    });
    ['pointerup', 'pointercancel'].forEach(function (k) { el.addEventListener(k, function () { drag = null; clearTimeout(holdT); }); });
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    el.addEventListener('mousedown', function (e) { e.preventDefault(); });
    el.addEventListener('click', function (e) { if (!e.detail && api.onTap) api.onTap(); });   // (a screen reader's)
    var api = {
      el: el, input: input, onTap: null, get: get, at: function () { return at; }, put: put, go: go,
      max: input.maxLength,
      use: function (yes) {
        if (used === !!yes) return;
        used = !!yes;
        if (used) { if (!el.parentNode) input.parentNode.insertBefore(el, input); at = get().length; paint(); }
        el.hidden = !used; input.hidden = used;
        if (!used) shut();
      },
      hint: function (t) { input.placeholder = t; ph.textContent = t; },
      live: function (yes) { if (on === !!yes) return; on = !!yes; el.classList.toggle('is-kbd', on); if (on) paint(); },
      paste: paste,
      destroy: function () { shut(); delete input.value; input.hidden = false; clearTimeout(blinkT); if (look) root.cancelAnimationFrame(look); el.remove(); }
    };
    return api;
  }

  // ---------------------------------------------------------------- the keys
  function mount(box, opts) {
    opts = opts || {};
    var how = feel(), felt = opts.haptics !== false, ms = +opts.haptics || 40, owed = false, touched = 0;
    var doc = box.ownerDocument, layer = 'abc', shift = 0, T = { line: null, enter: null, label: 'Go', cap: false }, rep = null, held = {}, order = [];
    var wrap = doc.createElement('div');
    wrap.className = 'kpk';
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', 'Keyboard');
    var pop = doc.createElement('div'), popT = 0;
    pop.className = 'kpk-pop';
    box.innerHTML = '';
    box.appendChild(wrap);
    box.appendChild(pop);

    function keyHtml(k) {
      var lab, cls = 'kpk-k', flex = WIDE[k] || 1;
      if (k === 'shift') { lab = '<span class="kpk-i-shift">' + svg('shift') + '</span><span class="kpk-i-caps">' + svg('caps') + '</span>'; cls += ' is-fn is-shiftkey'; }
      else if (k === 'bksp') { lab = svg('bksp'); cls += ' is-fn'; }
      else if (k === 'hide') { lab = svg('hide'); cls += ' is-fn'; }
      else if (k === 'num') { lab = '123'; cls += ' is-fn is-word'; }
      else if (k === 'abc') { lab = 'ABC'; cls += ' is-fn is-word'; }
      else if (k === 'space') { lab = 'space'; cls += ' is-space is-word'; }
      else if (k === 'enter') { lab = '<span class="kpk-go"></span>'; cls += ' is-enter is-word'; }
      else { lab = k; cls += ' is-char'; }
      return '<button type="button" tabindex="-1" class="' + cls + '" data-k="' + (k === '"' ? '&quot;' : k) + '" style="flex:' + flex + '" aria-label="' + (LABEL[k] || k).replace(/"/g, '&quot;') + '">' + lab +
        (how === 'tick' ? '<input type="checkbox" switch class="kpk-tick" tabindex="-1" aria-hidden="true">' : '') + '</button>';
    }
    function layerHtml(name, rows) {
      return '<div class="kpk-layer" data-layer="' + name + '">' + rows.map(function (r, i) {
        return '<div class="kpk-row' + (name === 'abc' && i === 1 ? ' is-inset' : '') + '">' + r.map(keyHtml).join('') + '</div>';
      }).join('') + '</div>';
    }
    // Both layers are built once; shift, the layer and the Enter label only flip classes and text.
    wrap.innerHTML = layerHtml('abc', LETTERS) + layerHtml('num', NUMBERS);
    var layers = { abc: wrap.children[0], num: wrap.children[1] };
    var enters = wrap.querySelectorAll('.kpk-go');
    setLabel(); setFelt();
    // Where each key is: asked once per layer and size, so a key press never has to ask the page for its
    // layout (which, between two quick taps, would make it lay the whole page out again).
    var rects = null, rectsOf = '', org = { x: 0, y: 0, w: 0 }, measureRaf = 0;
    function draw() {
      layers.abc.hidden = layer !== 'abc';
      layers.num.hidden = layer !== 'num';
      wrap.classList.toggle('is-shift', shift > 0);
      wrap.classList.toggle('is-caps', shift === 2);
      if (rectsOf !== layer) invalidate();
    }
    function setLabel() { for (var i = 0; i < enters.length; i++) enters[i].textContent = T.label || 'Go'; }
    function setFelt() { wrap.classList.toggle('is-felt', felt); }
    // false: not yet. A page may not vibrate before the first tap on it has ended.
    function buzz() { try { return navigator.vibrate(ms) !== false; } catch (x) { return true; } }
    function isTick(t) { return !!(t && t.classList && t.classList.contains('kpk-tick')); }
    function measure() {
      measureRaf = 0;
      if (box.hidden) return;
      var br = box.getBoundingClientRect();
      if (!br.width) return;
      rects = []; rectsOf = layer; org = { x: br.left, y: br.top, w: br.width };
      var ks = layers[layer].querySelectorAll('[data-k]');
      for (var i = 0; i < ks.length; i++) {
        var r = ks[i].getBoundingClientRect(), k = ks[i].getAttribute('data-k');
        rects.push({ k: ks[i], n: k, c: layer === 'abc' && /^[a-z]$/.test(k) ? k : '', l: r.left - br.left, t: r.top - br.top, r: r.right - br.left, b: r.bottom - br.top });
      }
    }
    // measured again on the next frame, when the page is being laid out anyway
    function invalidate() {
      rects = null; rectsOf = '';
      if (!measureRaf && !box.hidden && root && root.requestAnimationFrame) measureRaf = root.requestAnimationFrame(measure);
    }
    function rectOf(btn) {
      if (rects) for (var i = 0; i < rects.length; i++) if (rects[i].k === btn) return rects[i];
      return null;
    }
    // the key a touch means: [the one under it, as the browser says, when the keys have moved since they were measured]
    function keyAt(e, like) {
      var btn = e.target.closest && e.target.closest('[data-k]');
      if (!rects) measure();
      var r = btn && rectOf(btn), x = e.clientX - org.x, y = e.clientY - org.y;
      if (btn && e.type === 'pointerdown' && (!r || x < r.l - 4 || x > r.r + 4 || y < r.t - 6 || y > r.b + 6)) { measure(); x = e.clientX - org.x; y = e.clientY - org.y; }
      return rects ? aim(rects, x, y, like) : null;
    }
    function onResize() { invalidate(); }
    if (root && root.addEventListener) root.addEventListener('resize', onResize);
    var ro = root && root.ResizeObserver ? new root.ResizeObserver(onResize) : null;
    if (ro) ro.observe(wrap);

    // what may come next, worked out between two letters
    // (only once there is a pause: between two quick letters there is no time for it)
    var like = null, guessT = 0;
    function guess() {
      if (!opts.next) return;
      clearTimeout(guessT);
      guessT = setTimeout(function () { like = null; if (T.line && layer === 'abc' && !box.hidden) { try { like = opts.next(T.line.get(), T.line.at(), T.line) || null; } catch (x) { like = null; } } }, 140);
    }
    function insert(t) {
      var l = T.line; if (!l) return;
      var r = edit(l.get(), l.at(), l.at(), t, l.max);
      like = null;
      l.put(r.value, r.caret);
      autoShift();
      guess();
    }
    // A capital to start a sentence, as a phone's keyboard does (only where asked: chat).
    function autoShift() {
      if (!T.cap || !T.line || shift === 2 || layer !== 'abc') return;
      var want = /(^|[.!?]\s+)$/.test(T.line.get().slice(0, T.line.at())) ? 1 : 0;
      if (want !== shift) { shift = want; draw(); }
    }
    var spaceAt = 0;
    function press(k) {
      if (k === 'shift') { shift = shift === 1 ? 2 : shift === 2 ? 0 : 1; draw(); return; }
      if (k === 'num') { layer = 'num'; draw(); return; }
      if (k === 'abc') { layer = 'abc'; draw(); return; }
      if (k === 'hide') { if (opts.onHide) opts.onHide(); return; }
      if (k === 'enter') { if (T.enter) T.enter(); if (shift === 1) { shift = 0; draw(); } autoShift(); guess(); return; }
      if (k === 'bksp') { insert(null); return; }
      // where one writes sentences, two spaces end one
      var l = T.line, now = Date.now();
      if (k === 'space' && T.cap && l && now - spaceAt < 600 && /[\w)’'"] $/.test(l.get().slice(0, l.at())) && l.at() === l.get().length) { spaceAt = 0; insert(null); insert('. '); return; }
      spaceAt = k === 'space' ? now : 0;
      var ch = k === 'space' ? ' ' : k;
      if (layer === 'abc' && shift && ch.length === 1) ch = ch.toUpperCase();
      insert(ch);
      if (shift === 1 && !T.cap) { shift = 0; draw(); }   // with autoCap, autoShift() has decided
      // after a space or a closing mark the marks go back to letters, like a phone's
      if (layer === 'num' && (k === 'space' || k === '\'')) { layer = 'abc'; draw(); autoShift(); }
    }
    function isChar(q) { return !!q && /is-char/.test(q.k.className); }
    // the letter over the key: on a layer of its own, which only ever moves
    function showPop(q) {
      clearTimeout(popT); popT = 0;
      var t = q.n, w = Math.round(q.r - q.l + 12), x = Math.max(w / 2 + 2, Math.min(org.w - w / 2 - 2, (q.l + q.r) / 2));
      t = shift && layer === 'abc' ? t.toUpperCase() : t;
      if (pop.textContent !== t) pop.textContent = t;
      if (pop._w !== w) { pop._w = w; pop.style.width = w + 'px'; }
      pop.style.transform = 'translate3d(' + (x - w / 2) + 'px,' + (q.t - 48) + 'px,0)';
      pop.classList.add('is-on');
    }
    function hidePop(soon) { clearTimeout(popT); popT = setTimeout(function () { popT = 0; pop.classList.remove('is-on'); }, soon ? 0 : 50); }
    function stopRep() { if (rep) { clearTimeout(rep.t); rep = null; } }

    // what a finger holds: { q: the key, x, y: where it came down, done: it is typed, lead: the caret is being led }
    function commit(h) {
      if (h.done) return;
      h.done = true; clearTimeout(h.t);
      press(h.q.n);
    }
    function lit(h, on) { if (h.q && !isChar(h.q)) h.q.k.classList.toggle('is-down', on); }
    function down(e) {
      e.preventDefault();   // no text selection, no zoom
      for (var i = 0; i < order.length; i++) if (order[i].q.n !== 'hide') commit(order[i]);   // the letter under the first finger comes before this one's
      var q = keyAt(e, like);
      if (!q) return;
      var h = held[e.pointerId] = { q: q, x: e.clientX, y: e.clientY, done: false, lead: null };
      order.push(h);
      touched = Date.now();
      owed = felt && how === 'buzz' && !buzz();
      if (isChar(q)) showPop(q); else { lit(h, true); hidePop(true); }
      if (AT_ONCE[q.n]) { h.done = true; press(q.n); }
      if (q.n === 'bksp') {
        stopRep();
        var n = 0, again = function () { n++; insert(n > 14 ? false : null); rep.t = setTimeout(again, n > 14 ? 130 : 55); };
        rep = { t: setTimeout(again, 380) };
      }
      if (q.n === 'space') h.t = setTimeout(function () { lead(h); }, 340);
    }
    // space, held: the finger leads the caret along the line
    function lead(h) { if (h.done || !T.line) return; h.lead = { x: h.cx == null ? h.x : h.cx, at: T.line.at() }; wrap.classList.add('is-lead'); }
    function move(e) {
      var h = held[e.pointerId]; if (!h) return;
      h.cx = e.clientX;
      if (h.lead) { T.line.go(h.lead.at + Math.round((e.clientX - h.lead.x) / 9)); return; }
      if (h.done) return;
      var far = Math.abs(e.clientX - h.x) + Math.abs(e.clientY - h.y);
      if (h.q.n === 'space') { if (far > 22 && Math.abs(e.clientX - h.x) > 18) { clearTimeout(h.t); lead(h); } return; }
      // another letter under the finger now: that one
      if (far < 9 || !isChar(h.q)) return;
      var q = keyAt(e, null);
      if (q && q !== h.q && isChar(q)) { h.q = q; showPop(q); }
    }
    function up(e) {
      var h = held[e.pointerId];
      if (!h) return;
      delete held[e.pointerId];
      order.splice(order.indexOf(h), 1);
      clearTimeout(h.t);
      touched = Date.now();
      if (owed && e.type === 'pointerup') { owed = false; buzz(); }
      lit(h, false);
      if (h.lead) wrap.classList.remove('is-lead');
      else if (h.q.n === 'hide') { if (e.type === 'pointerup') setTimeout(function () { press('hide'); }, 0); }   // the rest of the tap would land on what is under the keys, and a switch that is gone doesn't tick
      else if (e.type !== 'pointercancel' || Date.now() - touched < 250) commit(h);
      if (h.q.n === 'bksp') stopRep();
      if (!order.length) hidePop();
    }
    // On the whole strip, edges and gaps included: every touch lands on a key.
    box.addEventListener('pointerdown', down);
    box.addEventListener('pointermove', move);
    box.addEventListener('pointerup', up);
    box.addEventListener('pointercancel', up);
    box.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    box.addEventListener('mousedown', function (e) { e.preventDefault(); });
    // (a switch does that by itself, and would not tick if it were done for it)
    box.addEventListener('touchstart', function (e) { if (e.cancelable && !isTick(e.target)) e.preventDefault(); }, { passive: false });
    // what becomes of the switches is nobody's business
    ['input', 'change'].forEach(function (n) { wrap.addEventListener(n, function (e) { if (isTick(e.target)) e.stopPropagation(); }); });
    // a stray click (keyboard users, assistive tech) still types
    wrap.addEventListener('click', function (e) {
      if (isTick(e.target)) e.stopPropagation();
      if (e.detail !== 0 || Date.now() - touched < 700) return;   // pointer clicks, and a switch's own, were handled as the finger came and went
      var btn = e.target.closest && e.target.closest('[data-k]');
      if (btn) press(btn.getAttribute('data-k'));
    });
    draw();

    return {
      el: box,
      target: function (l, o) {
        o = o || {};
        var label = o.label || 'Go', changed = T.line !== l || T.label !== label;
        if (T.line && T.line !== l) T.line.live(false);
        T.line = l || null; T.enter = o.enter || null; T.label = label; T.cap = !!o.autoCap;
        if (T.line) T.line.live(!box.hidden);
        if (changed) { if (shift === 1) shift = 0; setLabel(); draw(); autoShift(); guess(); }
      },
      line: function () { return T.line; },
      isTarget: function (input) { return !!input && !!T.line && T.line.input === input && !box.hidden; },
      haptics: function (on) { felt = !!on; if (+on > 1) ms = +on; setFelt(); },
      // a keyboard of keys, beside the phone: what it types goes into the same line
      type: function (t) { insert(t); },
      show: function (on) {
        var was = !box.hidden;
        box.hidden = !on;
        if (T.line) T.line.live(!!on);
        if (on && !was) { invalidate(); guess(); }
        if (!on) { hidePop(true); stopRep(); held = {}; order = []; wrap.classList.remove('is-lead'); }
      },
      destroy: function () {
        stopRep(); clearTimeout(popT); clearTimeout(guessT); if (root && root.removeEventListener) root.removeEventListener('resize', onResize);
        if (ro) ro.disconnect();
        if (T.line) T.line.live(false); T.line = null; box.innerHTML = ''; }
    };
  }

  var api = { mount: mount, line: line, feel: feel, edit: edit, nearest: nearest, aim: aim, likely: likely, frame: frame, LETTERS: LETTERS, NUMBERS: NUMBERS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.__KeepersKeys = api;
})(typeof window !== 'undefined' ? window : null);
