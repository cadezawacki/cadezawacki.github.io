/* The Keepers — a compact on-screen keyboard for phones.
 *
 * The phone's own keyboard is tall, brings a suggestion bar, emoji and a
 * microphone, and opening and closing it shakes the whole page. This one is
 * part of the page: it stays put under the story and the chat, it is about
 * two thirds of the height, and it never moves anything.
 *
 *   var k = __KeepersKeys.mount(container, { onHide(), haptics })   haptics: false for keys that aren't felt
 *   k.target(input, { enter(), label, autoCap })   the input the keys type into (null: none);
 *                                         autoCap: a capital to start each sentence (chat)
 *   k.show(bool)                          show or hide the keys
 *   k.haptics(bool)                       keys that are felt, or not
 *   k.isTarget(input) → bool
 *   k.destroy()
 *
 * Keys type at the input's selection (or at its end when it isn't focused),
 * fire 'input' events like real typing, and Enter calls enter(). The inputs
 * themselves carry inputmode="none" (the host sets it), so tapping one moves
 * the caret without calling up the phone's keyboard.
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
  // → { value, caret } after typing t (or deleting, for t === null) at [a, b) in v.
  function edit(v, a, b, t, max) {
    v = String(v == null ? '' : v);
    if (a == null || b == null) { a = b = v.length; }
    a = Math.max(0, Math.min(a, v.length)); b = Math.max(a, Math.min(b, v.length));
    if (t === null) {
      if (a !== b) return { value: v.slice(0, a) + v.slice(b), caret: a };
      if (!a) return { value: v, caret: 0 };
      // a whole surrogate pair at once
      var n = a >= 2 && /[\uDC00-\uDFFF]/.test(v.charAt(a - 1)) && /[\uD800-\uDBFF]/.test(v.charAt(a - 2)) ? 2 : 1;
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

  // How a key can be felt here. 'buzz': the browser vibrates (Android), as the key goes down.
  // 'tick': an iPhone's has no such call. It ticks when a finger lets go of a switch, and only
  // for the finger itself, never for a click made by a script (WebKit: CheckboxSwitch.cpp,
  // CheckboxInputType::willDispatchClick). So each key has a switch lying over it, unseen.
  function feel(win) {
    win = win || root;
    var n = win && win.navigator, I = win && win.HTMLInputElement;
    if (!n) return '';
    if (typeof n.vibrate === 'function') return 'buzz';
    return I && 'switch' in I.prototype && n.maxTouchPoints > 0 ? 'tick' : '';
  }

  function mount(box, opts) {
    opts = opts || {};
    var how = feel(), felt = opts.haptics !== false, touched = 0;
    var doc = box.ownerDocument, layer = 'abc', shift = 0, T = { el: null, enter: null, label: 'Go', cap: false }, rep = null, held = {};
    var wrap = doc.createElement('div');
    wrap.className = 'kpk';
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', 'Keyboard');
    var pop = doc.createElement('div');
    pop.className = 'kpk-pop';
    pop.hidden = true;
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
    // Where each key sits, relative to the strip: measured once per layer and
    // size, so a key press never has to ask the page for its layout (which,
    // between two quick taps, would make it lay the whole page out again).
    var rects = null, rectsOf = '', measureRaf = 0;
    function draw() {
      layers.abc.hidden = layer !== 'abc';
      layers.num.hidden = layer !== 'num';
      wrap.classList.toggle('is-shift', shift > 0);
      wrap.classList.toggle('is-caps', shift === 2);
      if (rectsOf !== layer) invalidate();
    }
    function setLabel() { for (var i = 0; i < enters.length; i++) enters[i].textContent = T.label || 'Go'; }
    function setFelt() { wrap.classList.toggle('is-felt', felt); }
    function isTick(t) { return !!(t && t.classList && t.classList.contains('kpk-tick')); }
    function measure() {
      measureRaf = 0;
      if (box.hidden) return;
      var br = box.getBoundingClientRect();
      if (!br.width) return;
      rects = []; rectsOf = layer;
      var ks = layers[layer].querySelectorAll('[data-k]');
      for (var i = 0; i < ks.length; i++) {
        var r = ks[i].getBoundingClientRect();
        rects.push({ k: ks[i], l: r.left - br.left, t: r.top - br.top, r: r.right - br.left, b: r.bottom - br.top });
      }
    }
    // measured again on the next frame, when the page is being laid out anyway
    function invalidate() {
      rects = null; rectsOf = '';
      if (!measureRaf && !box.hidden && root && root.requestAnimationFrame) measureRaf = root.requestAnimationFrame(measure);
    }
    function rectOf(btn) {
      if (!rects) measure();
      if (rects) for (var i = 0; i < rects.length; i++) if (rects[i].k === btn) return rects[i];
      return null;
    }
    function keyAt(e) {
      var btn = e.target.closest && e.target.closest('[data-k]');
      if (btn && wrap.contains(btn)) return btn;
      if (!rects) measure();
      if (!rects) return null;
      var br = box.getBoundingClientRect();   // only for a tap in a gap between keys
      var q = nearest(rects, e.clientX - br.left, e.clientY - br.top);
      return q ? q.k : null;
    }
    function onResize() { invalidate(); }
    if (root && root.addEventListener) root.addEventListener('resize', onResize);
    var ro = root && root.ResizeObserver ? new root.ResizeObserver(onResize) : null;
    if (ro) ro.observe(wrap);

    // Where the caret is. Asking a focused box makes the browser lay the page
    // out first, so the keys remember where their own last edit left it, and
    // ask only once the box has been touched some other way.
    var mark = null, scrollRaf = 0;
    function caretOf(el) {
      if (mark && mark.el === el && mark.value === el.value) return mark.caret;
      try { return el.selectionStart; } catch (e) { return null; }
    }
    function forget(e) { if (!T.el || e.target === T.el) mark = null; }
    doc.addEventListener('pointerdown', forget, true);
    doc.addEventListener('keydown', forget, true);
    doc.addEventListener('select', forget, true);
    // unfocused, the box would show its start: scroll it to the end, once a frame
    function showEnd() {
      scrollRaf = 0;
      var el = T.el;
      if (el && doc.activeElement !== el) el.scrollLeft = el.scrollWidth;
    }
    function insert(t) {
      var el = T.el; if (!el) return;
      var focused = doc.activeElement === el, a = null, b = null;
      if (focused) {
        a = caretOf(el);
        if (!(mark && mark.el === el && mark.value === el.value)) { try { b = el.selectionEnd; } catch (e) { b = a; } }
        else b = a;
      }
      var r = edit(el.value, a, b, t, el.maxLength);
      if (r.value === el.value && t !== null) return;
      el.value = r.value;   // which leaves the caret at the end
      if (focused && r.caret !== r.value.length) { try { el.setSelectionRange(r.caret, r.caret); } catch (e) { /* ignore */ } }
      mark = { el: el, value: el.value, caret: r.caret };
      if (!focused && !scrollRaf) scrollRaf = root && root.requestAnimationFrame ? root.requestAnimationFrame(showEnd) : (showEnd(), 0);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      autoShift();
    }
    // A capital to start a sentence, as a phone's keyboard does (only where asked: chat).
    function autoShift() {
      if (!T.cap || !T.el || shift === 2 || layer !== 'abc') return;
      var want = /(^|[.!?]\s+)$/.test(T.el.value) ? 1 : 0;
      if (want !== shift) { shift = want; draw(); }
    }
    function press(k) {
      if (k === 'shift') { shift = shift === 1 ? 2 : shift === 2 ? 0 : 1; draw(); return; }
      if (k === 'num') { layer = 'num'; draw(); return; }
      if (k === 'abc') { layer = 'abc'; draw(); return; }
      if (k === 'hide') { if (opts.onHide) opts.onHide(); return; }
      if (k === 'enter') { if (T.enter) T.enter(); if (shift === 1) { shift = 0; draw(); } autoShift(); return; }
      if (k === 'bksp') { insert(null); return; }
      var ch = k === 'space' ? ' ' : k;
      if (layer === 'abc' && shift && ch.length === 1) ch = ch.toUpperCase();
      insert(ch);
      if (shift === 1 && !T.cap) { shift = 0; draw(); }   // with autoCap, autoShift() has decided
      // after a space or a closing mark the marks go back to letters, like a phone's
      if (layer === 'num' && (k === 'space' || k === '\'')) { layer = 'abc'; draw(); autoShift(); }
    }
    function showPop(btn) {
      if (!/is-char/.test(btn.className)) return;
      var r = rectOf(btn); if (!r) return;
      var t = btn.textContent;
      pop.textContent = shift && layer === 'abc' ? t.toUpperCase() : t;
      pop.hidden = false;
      pop.style.left = (r.l + (r.r - r.l) / 2) + 'px';
      pop.style.top = r.t + 'px';
      pop.style.minWidth = Math.round(r.r - r.l + 12) + 'px';
    }
    function stopRep() { if (rep) { clearTimeout(rep.t); clearInterval(rep.i); rep = null; } }

    function down(e) {
      e.preventDefault();   // keep the input's focus and caret; no text selection, no zoom
      var btn = keyAt(e);
      if (!btn) return;
      var k = btn.getAttribute('data-k');
      held[e.pointerId] = btn;
      btn.classList.add('is-down');
      touched = Date.now();
      if (felt && how === 'buzz') { try { navigator.vibrate(10); } catch (x) { /* ignore */ } }
      showPop(btn);
      if (k === 'hide') return;   // on letting go: the rest of the tap would land on what is under the keys, and a switch that is gone doesn't tick
      press(k);
      if (k === 'bksp') {
        stopRep();
        rep = { t: setTimeout(function () { rep.i = setInterval(function () { insert(null); }, 55); }, 380) };
      }
    }
    function up(e) {
      var btn = held[e.pointerId];
      delete held[e.pointerId];
      if (btn) {
        btn.classList.remove('is-down');
        touched = Date.now();
        if (btn.getAttribute('data-k') === 'hide') setTimeout(function () { press('hide'); }, 0);   // (the touch's own end comes after this)
      }
      stopRep();
      if (!Object.keys(held).length) pop.hidden = true;
    }
    // On the whole strip, edges and gaps included: every touch lands on a key.
    box.addEventListener('pointerdown', down);
    box.addEventListener('pointerup', up);
    box.addEventListener('pointercancel', up);
    box.addEventListener('pointerleave', function (e) { if (held[e.pointerId]) up(e); });
    box.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    // A key must never take the focus from the input (that would bring up the
    // phone's own keyboard, or drop the caret): no mouse default, no touch default.
    box.addEventListener('mousedown', function (e) { e.preventDefault(); });
    // (a switch does that by itself, and would not tick if it were done for it)
    box.addEventListener('touchstart', function (e) { if (e.cancelable && !isTick(e.target)) e.preventDefault(); }, { passive: false });
    // what becomes of the switches is nobody's business
    ['input', 'change'].forEach(function (n) { wrap.addEventListener(n, function (e) { if (isTick(e.target)) e.stopPropagation(); }); });
    // a stray click (keyboard users, assistive tech) still types
    wrap.addEventListener('click', function (e) {
      if (isTick(e.target)) e.stopPropagation();
      if (e.detail !== 0 || Date.now() - touched < 700) return;   // pointer clicks, and a switch's own, were handled on pointerdown
      var btn = e.target.closest && e.target.closest('[data-k]');
      if (btn) press(btn.getAttribute('data-k'));
    });
    draw();

    return {
      el: box,
      target: function (el, o) {
        o = o || {};
        var label = o.label || 'Go';
        var changed = T.el !== el || T.label !== label;
        if (T.el && T.el !== el) T.el.classList.remove('is-kbd');
        T.el = el || null; T.enter = o.enter || null; T.label = label; T.cap = !!o.autoCap;
        if (T.el) T.el.classList.add('is-kbd');
        if (changed) { if (shift === 1) shift = 0; setLabel(); draw(); autoShift(); }
      },
      isTarget: function (el) { return !!el && T.el === el && !box.hidden; },
      haptics: function (on) { felt = !!on; setFelt(); },
      show: function (on) { var was = !box.hidden; box.hidden = !on; if (on && !was) invalidate(); if (!on) { pop.hidden = true; stopRep(); } },
      destroy: function () {
        stopRep(); if (root && root.removeEventListener) root.removeEventListener('resize', onResize);
        if (ro) ro.disconnect();
        doc.removeEventListener('pointerdown', forget, true); doc.removeEventListener('keydown', forget, true); doc.removeEventListener('select', forget, true);
        if (T.el) T.el.classList.remove('is-kbd'); box.innerHTML = ''; }
    };
  }

  var api = { mount: mount, feel: feel, edit: edit, nearest: nearest, LETTERS: LETTERS, NUMBERS: NUMBERS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.__KeepersKeys = api;
})(typeof window !== 'undefined' ? window : null);
