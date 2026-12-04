/* The Keepers — a compact on-screen keyboard for phones.
 *
 * The phone's own keyboard is tall, brings a suggestion bar, emoji and a
 * microphone, and opening and closing it shakes the whole page. This one is
 * part of the page: it stays put under the story and the chat, it is about
 * two thirds of the height, and it never moves anything.
 *
 *   var k = __KeepersKeys.mount(container, { onHide(), haptics })
 *   k.target(input, { enter(), label, autoCap })   the input the keys type into (null: none);
 *                                         autoCap: a capital to start each sentence (chat)
 *   k.show(bool)                          show or hide the keys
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

  function mount(box, opts) {
    opts = opts || {};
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
      if (k === 'shift') { lab = svg(shift === 2 ? 'caps' : 'shift'); cls += ' is-fn' + (shift ? ' is-on' : ''); }
      else if (k === 'bksp') { lab = svg('bksp'); cls += ' is-fn'; }
      else if (k === 'hide') { lab = svg('hide'); cls += ' is-fn'; }
      else if (k === 'num') { lab = '123'; cls += ' is-fn is-word'; }
      else if (k === 'abc') { lab = 'ABC'; cls += ' is-fn is-word'; }
      else if (k === 'space') { lab = 'space'; cls += ' is-space is-word'; }
      else if (k === 'enter') { lab = T.label || 'Go'; cls += ' is-enter is-word'; }
      else { lab = shift && layer === 'abc' ? k.toUpperCase() : k; cls += ' is-char'; }
      var aria = LABEL[k] || (shift && layer === 'abc' ? k.toUpperCase() : k);
      return '<button type="button" tabindex="-1" class="' + cls + '" data-k="' + (k === '"' ? '&quot;' : k) + '" style="flex:' + flex + '" aria-label="' + aria.replace(/"/g, '&quot;') + '">' + lab + '</button>';
    }
    function draw() {
      var rows = layer === 'abc' ? LETTERS : NUMBERS;
      wrap.innerHTML = rows.map(function (r, i) {
        return '<div class="kpk-row' + (layer === 'abc' && i === 1 ? ' is-inset' : '') + '">' + r.map(keyHtml).join('') + '</div>';
      }).join('');
    }

    function insert(t) {
      var el = T.el; if (!el) return;
      var focused = doc.activeElement === el, a = null, b = null;
      if (focused) { try { a = el.selectionStart; b = el.selectionEnd; } catch (e) { a = b = null; } }
      var r = edit(el.value, a, b, t, el.maxLength);
      if (r.value === el.value && t !== null) return;
      el.value = r.value;
      if (focused) { try { el.setSelectionRange(r.caret, r.caret); } catch (e) { /* ignore */ } }
      else el.scrollLeft = el.scrollWidth;   // unfocused, the box would show its start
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
    function showPop(btn, k) {
      if (!/is-char/.test(btn.className)) return;
      var r = btn.getBoundingClientRect(), br = box.getBoundingClientRect();
      pop.textContent = btn.textContent;
      pop.hidden = false;
      pop.style.left = (r.left - br.left + r.width / 2) + 'px';
      pop.style.top = (r.top - br.top) + 'px';
      pop.style.minWidth = Math.round(r.width + 12) + 'px';
    }
    function stopRep() { if (rep) { clearTimeout(rep.t); clearInterval(rep.i); rep = null; } }

    function down(e) {
      var btn = e.target.closest && e.target.closest('[data-k]');
      e.preventDefault();   // keep the input's focus and caret; no text selection, no zoom
      if (!btn || !wrap.contains(btn)) return;
      var k = btn.getAttribute('data-k');
      held[e.pointerId] = btn;
      btn.classList.add('is-down');
      if (opts.haptics !== false && navigator.vibrate) { try { navigator.vibrate(4); } catch (x) { /* ignore */ } }
      showPop(btn, k);
      press(k);
      if (k === 'bksp') {
        stopRep();
        rep = { t: setTimeout(function () { rep.i = setInterval(function () { insert(null); }, 55); }, 380) };
      }
    }
    function up(e) {
      var btn = held[e.pointerId];
      delete held[e.pointerId];
      if (btn) btn.classList.remove('is-down');
      stopRep();
      if (!Object.keys(held).length) pop.hidden = true;
    }
    wrap.addEventListener('pointerdown', down);
    wrap.addEventListener('pointerup', up);
    wrap.addEventListener('pointercancel', up);
    wrap.addEventListener('pointerleave', function (e) { if (held[e.pointerId]) up(e); });
    wrap.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    // A key must never take the focus from the input (that would bring up the
    // phone's own keyboard, or drop the caret): no mouse default, no touch default.
    wrap.addEventListener('mousedown', function (e) { e.preventDefault(); });
    wrap.addEventListener('touchstart', function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false });
    // a stray click (keyboard users, assistive tech) still types
    wrap.addEventListener('click', function (e) {
      if (e.detail !== 0) return;   // pointer clicks were handled on pointerdown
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
        if (changed) { if (shift === 1) shift = 0; draw(); autoShift(); }
      },
      isTarget: function (el) { return !!el && T.el === el && !box.hidden; },
      show: function (on) { box.hidden = !on; if (!on) { pop.hidden = true; stopRep(); } },
      destroy: function () { stopRep(); if (T.el) T.el.classList.remove('is-kbd'); box.innerHTML = ''; }
    };
  }

  var api = { mount: mount, edit: edit, LETTERS: LETTERS, NUMBERS: NUMBERS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.__KeepersKeys = api;
})(typeof window !== 'undefined' ? window : null);
