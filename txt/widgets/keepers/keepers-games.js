/* The Keepers of Forgotten Things: more mini-games, added to keepers-mini.js (Mini.add).
 *
 *   deduce    fill the gaps in an account of what happened with the words you have earned
 *   diorama   a model house: put the figures where they were, one hour at a time
 *   beam      turn mirrors until the light falls where it should
 *   lockpick  a lock in section: lift the stiff pin to the line, then find the next
 *   wave      tune a trace on a screen until it lies on another
 *   gears     hang wheels on pegs until the last one turns the right way
 *   pour      jugs and water: measure out what is asked
 *   lens      a glass to move over a picture, and what it shows
 *   film      frames to run back and forth, and the one that gives it away
 *   overlay   a tracing to slide and turn over a chart until the marks meet
 *   stars     lines from star to star
 *   weave     a pattern from the counts along its edges
 *   alibi     who was where, and when; every statement answers as you go
 * and seven for brain teasers:
 *   answer    a question with one answer: a number, a word, one of a few, or a place in a picture
 *   matches   matchsticks to move, or take away
 *   ferry     everyone over the water, and nobody left with the wrong company
 *   blocks    slide them until one can get out
 *   trace     every line once, without lifting the pen
 *   weigh     the odd one out, on a balance that never helps more than it must
 *   divide    a piece of land cut into equal pieces
 * and for stories where somebody else has half of the answer:
 *   keys      a word, letter by letter: one of your own, or the one that is wanted
 *   walk      the one safe way over, square by square, in the dark
 *
 * Every spec takes the common fields (title, prompt, doneText, seed). What each kind needs is over
 * its builder. The logic is pure and in Mini._pure, so a story's test can prove its puzzle has an
 * answer: node keepers-games.test.js. */
(function (root) {
  'use strict';

  function install(Mini) {
    if (!Mini || !Mini.add || Mini._games) return;
    Mini._games = true;
    var K = Mini.kit, h = K.h, esc = K.esc, clamp = K.clamp, mod = K.mod, dragger = K.dragger;
    var arr = function (x) { return x == null ? [] : Array.isArray(x) ? x : [x]; };
    var r1 = function (n) { return Math.round(n * 10) / 10; };
    var has = function (o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); };
    var still = function () { try { return !!window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
    var NUM = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
    var num = function (n) { return NUM[n] || String(n); };
    // a pointer in the units of an svg's viewBox
    function at(svg, e) {
      var r = svg.getBoundingClientRect(), v = svg.viewBox.baseVal;
      return [v.x + (e.clientX - r.left) * v.width / (r.width || 1), v.y + (e.clientY - r.top) * v.height / (r.height || 1)];
    }
    function svgIn(ctx, cls, w, h0, inner, label) {
      var d = h('div', 'kpm-board ' + cls);
      d.style.setProperty('--ar', (w / h0).toFixed(3));   // (so that CSS can fit it to a height)
      d.innerHTML = '<svg viewBox="0 0 ' + w + ' ' + h0 + '" class="kpm-svg" xmlns="http://www.w3.org/2000/svg"' + (label ? ' role="group" aria-label="' + esc(label) + '"' : '') + '>' + inner + '</svg>';
      ctx.body.appendChild(d);
      return d.firstChild;
    }
    // Enter and Space work what has the focus, as a tap does
    function keys(ctx, el, sel, fn) {
      ctx.on(el, 'keydown', function (e) {
        var t = e.target.closest ? e.target.closest(sel) : null;
        if (!t || (e.key !== 'Enter' && e.key !== ' ')) return;
        e.preventDefault(); if (!ctx.locked) fn(t, e);
      });
    }

    /* ---------------------------------------------------------------- */
    /* deduce                                                            */
    /*   lines: ['{who} loosened {what} at {when}.']                     */
    /*   blanks: { who: { t: 'who', a: 'lisle' }, … } (a: a word, or any of several) */
    /*   words: [{ id, text, t: who|what|where|when|why|how|did, if }]   */
    /*   swap: [['x', 'y']] gaps whose words may change places           */
    /*   reuse: true — a word may fill more than one gap                 */
    /*   cats: { what: ['Years of a life', 'how old?'] } — other headings */
    /* ---------------------------------------------------------------- */
    var CATS = { who: ['People', 'who?'], what: ['Things', 'what?'], where: ['Places', 'where?'], when: ['Times', 'when?'], why: ['Reasons', 'why?'], how: ['Ways', 'how?'], did: ['Deeds', 'did what?'] };
    function deduceBlanks(spec) {
      var out = [];
      arr(spec.lines).forEach(function (ln) { String(ln).replace(/\{(\w+)\}/g, function (_, b) { if (out.indexOf(b) < 0) out.push(b); return _; }); });
      return out;
    }
    function deduceWrong(spec, fill) {
      var ids = deduceBlanks(spec), bad = function (f) { return ids.filter(function (b) { return !f[b] || arr(spec.blanks[b].a).indexOf(f[b]) < 0; }).length; };
      var best = bad(fill);
      arr(spec.swap).forEach(function (pr) {
        var f = {}; ids.forEach(function (b) { f[b] = fill[b]; });
        f[pr[0]] = fill[pr[1]]; f[pr[1]] = fill[pr[0]];
        best = Math.min(best, bad(f));
      });
      return best;
    }
    function deduceAnswer(spec) { var f = {}; deduceBlanks(spec).forEach(function (b) { f[b] = arr(spec.blanks[b].a)[0]; }); return f; }
    Mini.add('deduce', function (ctx, spec) {
      var cats = {}; [CATS, spec.cats || {}].forEach(function (from) { Object.keys(from).forEach(function (k) { cats[k] = from[k]; }); });
      var ids = deduceBlanks(spec), fill = {}, sel = ids[0], last = ids[0], word = {}, checked = '';   // last: the gap that a word was put in last
      var words = K.shuffled(arr(spec.words), K.rng(K.seedFor({ kind: 'deduce', seed: spec.seed != null ? spec.seed : spec.lines }, 'words')));
      words.forEach(function (w) { word[w.id] = w; });
      var wrap = ctx.body.appendChild(h('div', 'kpm-ded'));
      var text = wrap.appendChild(h('div', 'kpm-ded-text')), tray = wrap.appendChild(h('div', 'kpm-ded-tray'));
      text.innerHTML = arr(spec.lines).map(function (ln) {
        // a comma after a gap stays with it at the end of a line
        return '<p>' + esc(ln).replace(/([^\s{}]*)\{(\w+)\}([^\s{}]*)/g, function (_, pre, b, post) { var g = '<button type="button" class="kpm-ded-gap" data-b="' + b + '" data-t="' + esc(spec.blanks[b].t || 'what') + '"></button>'; return pre || post ? '<span class="kpm-ded-one">' + pre + g + post + '</span>' : g; }) + '</p>';
      }).join('');
      var cats = [];
      ids.forEach(function (b) { var t = spec.blanks[b].t || 'what'; if (cats.indexOf(t) < 0) cats.push(t); });
      words.forEach(function (w) { if (cats.indexOf(w.t || 'what') < 0) cats.push(w.t || 'what'); });
      tray.innerHTML = cats.map(function (t) {
        var ws = words.filter(function (w) { return (w.t || 'what') === t; });
        return '<div class="kpm-ded-cat" data-t="' + esc(t) + '"><div class="kpm-ml">' + esc((cats[t] || [t])[0]) + '</div><div class="kpm-ded-chips">' +
          (ws.length ? ws.map(function (w) { return '<button type="button" class="kpm-ded-chip" data-w="' + esc(w.id) + '" data-t="' + esc(t) + '">' + esc(w.text) + '</button>'; }).join('') : '<span class="kpm-empty">Nothing yet.</span>') + '</div></div>';
      }).join('');
      var gaps = {}, chips = {};
      Array.prototype.forEach.call(text.querySelectorAll('.kpm-ded-gap'), function (g) { var b = g.getAttribute('data-b'); (gaps[b] = gaps[b] || []).push(g); });
      Array.prototype.forEach.call(tray.querySelectorAll('.kpm-ded-chip'), function (c) { chips[c.getAttribute('data-w')] = c; });
      var typeOf = function (b) { return spec.blanks[b].t || 'what'; };
      function used(w) { return ids.filter(function (b) { return fill[b] === w; }); }
      function draw() {
        ids.forEach(function (b) {
          (gaps[b] || []).forEach(function (g) {
            var w = fill[b] && word[fill[b]];
            g.textContent = w ? w.text : (cats[typeOf(b)] || ['', '…'])[1];
            g.classList.toggle('is-full', !!w); g.classList.toggle('is-on', sel === b && !ctx.solved);
            g.setAttribute('aria-pressed', sel === b ? 'true' : 'false');
            g.setAttribute('aria-label', w ? w.text + ', tap to change' : 'A gap: ' + (cats[typeOf(b)] || ['', 'what?'])[1]);
          });
        });
        Object.keys(chips).forEach(function (w) { chips[w].classList.toggle('is-used', used(w).length > 0); });
        var out = sel ? typeOf(sel) : most ? typeOf(last) : null;
        Array.prototype.forEach.call(tray.children, function (c) { c.classList.toggle('is-off', !!out && c.getAttribute('data-t') !== out); });
      }
      // Where the whole of it can't be seen at once, only the words for the chosen gap are out, over the foot of the
      // sheet. It keeps the height it has with the most words out, so that nothing jumps from one gap to the next.
      var most = 0;
      function fit(tall) {
        var kids = Array.prototype.slice.call(tray.children);
        most = 0; wrap.style.minHeight = '';
        if (tall) kids.forEach(function (c) { kids.forEach(function (d) { d.classList.toggle('is-off', d !== c); }); most = Math.max(most, wrap.offsetHeight); });
        wrap.style.minHeight = most ? most + 'px' : '';
        draw();
      }
      function show() { if (sel) ctx.show(gaps[sel][0]); }
      function nextGap(from) {
        var i = ids.indexOf(from);
        for (var k = 1; k <= ids.length; k++) { var b = ids[(i + k) % ids.length]; if (!fill[b]) return b; }
        return null;
      }
      function put(w, b) {
        var t = word[w].t || 'what';
        if (b == null) b = sel && typeOf(sel) === t ? sel : ids.filter(function (x) { return !fill[x] && typeOf(x) === t; })[0] || [last].concat(ids).filter(function (x) { return typeOf(x) === t; })[0];
        if (b == null) { ctx.status('No gap wants that kind of word.'); return; }
        if (typeOf(b) !== t) { ctx.shake(gaps[b][0]); ctx.sfx('tick'); ctx.status('That gap wants ' + ({ who: 'a person', what: 'a thing', where: 'a place', when: 'a time', why: 'a reason', how: 'a way', did: 'a deed' }[typeOf(b)] || 'another kind of word') + '.'); return; }
        if (!spec.reuse) used(w).forEach(function (x) { delete fill[x]; });
        fill[b] = w; last = b; sel = nextGap(b); changed();
        ctx.sfx('pin'); ctx.haptic(6); draw(); show(); check();
      }
      function check() {
        if (ids.some(function (b) { return !fill[b]; })) { checked = ''; ctx.status(''); return; }
        var key = JSON.stringify(fill); if (key === checked) return;
        if (ctx.gate(check)) return;
        checked = key;
        var bad = deduceWrong(spec, fill);
        if (!bad) { sel = null; draw(); ctx.win({ fill: fill }, spec.winSfx || 'reveal'); return; }
        ctx.fail(bad > 2 ? 'Not yet. More than two of these are wrong.' : num(bad) + ' of these ' + (bad === 1 ? 'is' : 'are') + ' wrong.', text);
      }
      function gap(b) {
        if (sel === b && fill[b]) { delete fill[b]; checked = ''; changed(); ctx.sfx('drop'); } else { sel = b; ctx.sfx('tick'); }
        draw(); show(); ctx.status('');
      }
      var held = null, over = null;
      dragger(ctx, wrap, {
        down: function (e) {
          var c = e.target.closest ? e.target.closest('.kpm-ded-chip, .kpm-ded-gap') : null; if (!c) return false;
          held = { el: c, w: c.getAttribute('data-w') || fill[c.getAttribute('data-b')] || null, b: c.getAttribute('data-b') };
        },
        move: function (e, dx, dy, mv) {
          if (!held || !held.w || !mv) return;
          held.el.classList.add('is-drag'); held.el.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
          var u = document.elementFromPoint(e.clientX, e.clientY), g = u && u.closest ? u.closest('.kpm-ded-gap') : null;
          if (over && over !== g) over.classList.remove('is-over');
          over = g; if (g) g.classList.add('is-over');
        },
        up: function (e, dx, dy, mv, cancelled) {
          var H = held, o = over; held = null; over = null;
          if (!H) return;
          H.el.classList.remove('is-drag'); H.el.style.transform = ''; if (o) o.classList.remove('is-over');
          if (cancelled) return;
          if (!mv) { if (H.b) gap(H.b); else put(H.w); return; }
          if (o && H.w) { var to = o.getAttribute('data-b'); if (H.b && H.b !== to) delete fill[H.b]; put(H.w, to); }
          else if (H.b && H.w) { delete fill[H.b]; sel = H.b; checked = ''; changed(); ctx.sfx('drop'); draw(); ctx.status(''); }
        }
      });
      keys(ctx, wrap, '.kpm-ded-chip, .kpm-ded-gap', function (t) { if (t.getAttribute('data-b')) gap(t.getAttribute('data-b')); else put(t.getAttribute('data-w')); });
      function refill(f) { fill = f; sel = ids.filter(function (b) { return !f[b]; })[0] || null; checked = ''; draw(); }
      var changed = ctx.clearBtn(function () { return Object.keys(fill).length ? fill : null; }, refill, function () { refill({}); });
      draw(); ctx.dock(tray, fit);
      return {
        reset: function () { changed(); refill({}); },
        reveal: function () { fill = deduceAnswer(spec); sel = null; draw(); },
        _t: { put: put, gap: gap, fill: function () { return fill; } }
      };
    }, { deduceBlanks: deduceBlanks, deduceWrong: deduceWrong, deduceAnswer: deduceAnswer });

    /* ---------------------------------------------------------------- */
    /* diorama                                                           */
    /*   w, h, svg: the model, cut away                                  */
    /*   zones: [{ id, x, y, w, h, label, floor }]                       */
    /*   pieces: [{ id, label, svg (a 40x48 box, feet at 48) | doll: { c, hair, hat, skirt, lie }, wide, if }] */
    /*   scenes: [{ id, label, answer: { piece: zone }, say }]           */
    /*   given: { piece: zone } fixed in every scene                     */
    /* ---------------------------------------------------------------- */
    // a peg doll: a turned wooden figure, painted
    function dollSvg(o) {
      o = o || {};
      var c = o.c || '#8fa7d8', hr = o.hair || '#5b4636', skin = o.skin || '#ecd0b2', body = o.skirt
        ? 'M20 17C14.5 17 13.4 21 12.4 28L9.4 45.5C9.2 47 10 48 11.6 48H28.4C30 48 30.8 47 30.6 45.5L27.6 28C26.6 21 25.5 17 20 17Z'
        : 'M20 17C14 17 13 20.5 13 26V45.5C13 47.2 13.8 48 15.4 48H24.6C26.2 48 27 47.2 27 45.5V26C27 20.5 26 17 20 17Z';
      var g = '<path d="' + body + '" fill="' + c + '" stroke="#2c2620" stroke-opacity=".55" stroke-width="1"/>' +
        '<path d="M20 17V48" stroke="#fff" stroke-opacity=".22" stroke-width="3"/>' +
        (o.apron ? '<path d="M15.6 27h8.8l1.6 17h-12z" fill="#fff" fill-opacity=".85"/>' : '') +
        (o.sash ? '<path d="M13.6 30h12.8" stroke="' + o.sash + '" stroke-width="2.6"/>' : '') +
        '<circle cx="20" cy="10.5" r="7.2" fill="' + skin + '" stroke="#2c2620" stroke-opacity=".55" stroke-width="1"/>' +
        (o.bald ? '' : '<path d="M12.9 11C12.4 5.4 15.6 2.6 20 2.6S27.6 5.4 27.1 11C25.6 8 23 6.8 20 6.8S14.4 8 12.9 11Z" fill="' + hr + '"/>') +
        (o.bun ? '<circle cx="20" cy="2.6" r="2.7" fill="' + hr + '"/>' : '') +
        '<circle cx="17.6" cy="11.6" r=".9" fill="#2c2620"/><circle cx="22.4" cy="11.6" r=".9" fill="#2c2620"/>' +
        (o.beard ? '<path d="M14.6 12.6C14.6 17 17 18.6 20 18.6S25.4 17 25.4 12.6C23.8 14.6 16.2 14.6 14.6 12.6Z" fill="' + hr + '"/>' : '') +
        (o.specs ? '<g fill="none" stroke="#2c2620" stroke-width=".8"><circle cx="17.5" cy="11.6" r="2"/><circle cx="22.5" cy="11.6" r="2"/></g>' : '') +
        (o.hat === 'bowler' ? '<path d="M11 6.2h18M14.2 6C14.2 1.6 25.8 1.6 25.8 6Z" fill="' + (o.hatc || '#3a3530') + '" stroke="' + (o.hatc || '#3a3530') + '" stroke-width="1.6"/>'
          : o.hat === 'cap' ? '<path d="M13 6.4C13 1.6 27 1.6 27 6.4Z M25.4 6.4h5" fill="' + (o.hatc || '#46566e') + '" stroke="' + (o.hatc || '#46566e') + '" stroke-width="1.6"/>'
          : o.hat === 'wide' ? '<path d="M8.6 6.4h22.8M14 6.2C14.6 1.8 25.4 1.8 26 6.2Z" fill="' + (o.hatc || '#8a5a6a') + '" stroke="' + (o.hatc || '#8a5a6a') + '" stroke-width="1.8" stroke-linecap="round"/>'
          : o.hat === 'top' ? '<path d="M12 5.6h16M15 5.4V-2.4h10V5.4Z" fill="' + (o.hatc || '#2f2b28') + '" stroke="' + (o.hatc || '#2f2b28') + '" stroke-width="1.6"/>' : '');
      return o.lie ? '<g transform="translate(-3 57) rotate(-90)">' + g + '</g>' : g;
    }
    function dioramaScore(scene, placed, given) {
      var ans = scene.answer || {}, right = 0, extra = 0, of = 0, k;
      for (k in ans) { if (given && has(given, k)) continue; of++; if (placed[k] === ans[k]) right++; }
      for (k in placed) if (placed[k] && !has(ans, k) && !(given && has(given, k))) extra++;
      return { right: right, of: of, extra: extra, ok: right === of && !extra };
    }
    Mini.add('diorama', function (ctx, spec) {
      var W = spec.w || 360, H = spec.h || 230, CW = 52, CH = 66, per = Math.floor(W / CW), given = spec.given || {};
      var scenes = arr(spec.scenes).length ? spec.scenes : [{ id: 'one', answer: spec.answer || {}, say: spec.say }];
      var pieces = arr(spec.pieces), zones = arr(spec.zones), cur = 0, sel = null, done = {}, opened = { 0: 1 };
      var loose = pieces.filter(function (p) { return !has(given, p.id); }), rows = Math.ceil(loose.length / per), TH = rows * CH + 6;
      var place = scenes.map(function () { return {}; });
      var tabs = null;
      if (scenes.length > 1) {
        tabs = ctx.body.appendChild(h('div', 'kpm-dio-tabs')); tabs.setAttribute('role', 'tablist');
        scenes.forEach(function (s, i) { var b = ctx.btn(s.label || num(i + 1), function () { go(i); }, 'kpm-dio-tab', tabs); b.setAttribute('role', 'tab'); });
      }
      var svg = svgIn(ctx, 'kpm-dio', W, H + TH,
        '<g class="kpm-dio-house">' + (spec.svg || '') + '</g>' +
        zones.map(function (z) { return '<rect class="kpm-dio-z" data-z="' + esc(z.id) + '" x="' + z.x + '" y="' + z.y + '" width="' + z.w + '" height="' + z.h + '" rx="3" tabindex="0" role="button" aria-label="' + esc(z.label || z.id) + '"/>'; }).join('') +
        '<rect class="kpm-dio-box" x="0" y="' + H + '" width="' + W + '" height="' + TH + '"/>' +
        '<g class="kpm-dio-ps"></g>', spec.title || 'The model');
      var layer = svg.querySelector('.kpm-dio-ps'), els = {};
      pieces.forEach(function (p) {
        var g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        g.setAttribute('class', 'kpm-dio-p' + (has(given, p.id) ? ' is-given' : '')); g.setAttribute('data-p', p.id);
        g.setAttribute('tabindex', has(given, p.id) ? '-1' : '0'); g.setAttribute('role', 'button'); g.setAttribute('aria-label', p.label || p.id);
        g.innerHTML = '<g class="kpm-dio-pi"><rect x="-4" y="-2" width="' + ((p.wide || 40) + 8) + '" height="54" fill="transparent"/>' + (p.svg || dollSvg(p.doll)) + '</g><text x="' + (p.wide || 40) / 2 + '" y="59" text-anchor="middle">' + esc(p.label || p.id) + '</text>';
        layer.appendChild(g); els[p.id] = g;
      });
      var say = ctx.body.appendChild(h('p', 'kpm-dio-say')); say.hidden = true;
      var zone = function (id) { return zones.filter(function (z) { return z.id === id; })[0]; };
      function spots() {
        var P = place[cur], out = {}, by = {};
        pieces.forEach(function (p) { var z = has(given, p.id) ? given[p.id] : P[p.id]; if (z) (by[z] = by[z] || []).push(p); });
        Object.keys(by).forEach(function (zid) {
          var z = zone(zid), list = by[zid]; if (!z) return;
          var n = list.length, need = list.reduce(function (s, p) { return s + (p.wide || 40); }, 0), k = Math.min(1, z.w / need, (z.h - 2) / 50, z.scale || 1), step = z.w / n;
          list.forEach(function (p, i) { var w = (p.wide || 40) * k; out[p.id] = [z.x + step * (i + 0.5) - w / 2, (z.floor || z.y + z.h - 2) - 48 * k, k]; });
        });
        loose.forEach(function (p, i) { if (!out[p.id]) { var c = i % per, r = Math.floor(i / per), kb = Math.min(1, 44 / (p.wide || 40)); out[p.id] = [(W - per * CW) / 2 + c * CW + (CW - (p.wide || 40) * kb) / 2, H + 8 + r * CH + 48 * (1 - kb), kb]; } });
        return out;
      }
      function draw(skip) {
        var sp = spots(), P = place[cur];
        pieces.forEach(function (p) {
          var s = sp[p.id], g = els[p.id]; if (p.id === skip || !s) return;
          g.setAttribute('transform', 'translate(' + r1(s[0]) + ' ' + r1(s[1]) + ') scale(' + Math.round(s[2] * 100) / 100 + ')');
          g.classList.toggle('is-in', !!P[p.id] || has(given, p.id)); g.classList.toggle('is-sel', sel === p.id);
        });
        svg.classList.toggle('is-lit', !!done[cur]);
        svg.classList.toggle('is-picking', !!sel);
        if (tabs) Array.prototype.forEach.call(tabs.children, function (b, i) { b.classList.toggle('is-on', i === cur); b.classList.toggle('is-done', !!done[i]); b.setAttribute('aria-selected', i === cur ? 'true' : 'false'); });
        var tx = done[cur] && scenes[cur].say; say.hidden = !tx; say.textContent = tx || '';
      }
      function go(i) {
        if (!opened[i]) { opened[i] = 1; for (var k in place[i - 1] || {}) if (place[i - 1][k]) place[i][k] = place[i - 1][k]; }
        cur = i; sel = null; ctx.status(''); ctx.sfx('tick'); draw();
      }
      function put(id, z) {
        if (done[cur] || has(given, id)) return;
        if (z) place[cur][id] = z; else delete place[cur][id];
        sel = null; ctx.sfx(z ? 'pin' : 'drop'); ctx.haptic(6); ctx.status(z && zone(z).label ? (pieceOf(id).label || '') + ': ' + zone(z).label : ''); draw();
      }
      var pieceOf = function (id) { return pieces.filter(function (p) { return p.id === id; })[0] || {}; };
      function zoneAt(pt) { return zones.filter(function (z) { return pt[0] >= z.x - 3 && pt[0] <= z.x + z.w + 3 && pt[1] >= z.y - 6 && pt[1] <= z.y + z.h + 8; }).sort(function (a, b) { return a.w * a.h - b.w * b.h; })[0] || null; }
      function check() {
        var s = dioramaScore(scenes[cur], place[cur], given);
        if (!s.ok) { ctx.fail((s.right ? s.right + ' of ' + s.of + (s.right === 1 ? ' is' : ' are') + ' where they were.' : 'None of them is where they were.') + (s.extra ? ' And something is in there that wasn’t.' : ''), svg.parentNode); return; }
        done[cur] = 1; ctx.sfx('reveal'); ctx.haptic(20); draw();
        var left = scenes.map(function (_, i) { return i; }).filter(function (i) { return !done[i]; });
        if (!left.length) { ctx.locked = true; ctx.status(''); ctx.later(function () { ctx.locked = false; ctx.win({ scenes: place }, spec.winSfx || 'solve'); }, still() ? 0 : 700); return; }
        ctx.status('That is how it was.', 'pos');
        ctx.later(function () { if (done[cur]) go(left[0]); }, 2600);
      }
      var held = null;
      dragger(ctx, svg, {
        down: function (e) {
          var g = e.target.closest ? e.target.closest('.kpm-dio-p') : null, z = e.target.closest ? e.target.closest('.kpm-dio-z') : null, p = at(svg, e);
          if (g && !g.classList.contains('is-given') && !done[cur]) { var m = /translate\(([-\d.]+) ([-\d.]+)\) scale\(([\d.]+)\)/.exec(g.getAttribute('transform')) || [0, 0, 0, 1]; held = { id: g.getAttribute('data-p'), g: g, x: +m[1], y: +m[2], p: p, w: pieceOf(g.getAttribute('data-p')).wide || 40 }; layer.appendChild(g); return; }
          if (g && sel && !done[cur]) { put(sel, given[g.getAttribute('data-p')]); return false; }
          if (z && sel) { put(sel, z.getAttribute('data-z')); return false; }
          return false;
        },
        move: function (e, dx, dy, mv) {
          if (!held || !mv) return;
          var p = at(svg, e), x = held.x + p[0] - held.p[0], y = held.y + p[1] - held.p[1];
          held.g.classList.add('is-drag'); held.g.setAttribute('transform', 'translate(' + r1(x) + ' ' + r1(y) + ') scale(1)');
          var z = zoneAt([x + held.w / 2, y + 30]);
          Array.prototype.forEach.call(svg.querySelectorAll('.kpm-dio-z'), function (q) { q.classList.toggle('is-over', !!z && q.getAttribute('data-z') === z.id); });
          held.z = z ? z.id : null;
        },
        up: function (e, dx, dy, mv, cancelled) {
          var H0 = held; held = null; if (!H0) return;
          H0.g.classList.remove('is-drag');
          Array.prototype.forEach.call(svg.querySelectorAll('.is-over'), function (q) { q.classList.remove('is-over'); });
          if (cancelled) { draw(); return; }
          // one in hand, and a tap on somebody who stands in a room: into that room, beside them
          if (!mv && sel && sel !== H0.id && place[cur][H0.id]) { put(sel, place[cur][H0.id]); return; }
          if (!mv) { sel = sel === H0.id ? null : H0.id; ctx.sfx('tick'); ctx.status(sel ? 'Now tap where ' + (pieceOf(sel).label || 'it') + ' goes.' : ''); draw(); return; }
          put(H0.id, H0.z || null);
        }
      });
      keys(ctx, svg, '.kpm-dio-p, .kpm-dio-z', function (t) {
        if (t.classList.contains('kpm-dio-z')) { if (sel) put(sel, t.getAttribute('data-z')); return; }
        if (t.classList.contains('is-given') || done[cur]) return;
        var id = t.getAttribute('data-p'); sel = sel === id ? null : id; draw();
      });
      ctx.btn('Empty it', function () { if (done[cur]) return; place[cur] = {}; sel = null; draw(); ctx.status(''); ctx.sfx('click'); }, '', ctx.footL);
      ctx.checkBtn(spec.check || 'Look inside', function () { if (!done[cur]) check(); });
      draw();
      ctx.status(spec.startText || 'Drag the pieces out of the box.');
      return {
        reset: function () { place = scenes.map(function () { return {}; }); done = {}; opened = { 0: 1 }; cur = 0; sel = null; draw(); },
        reveal: function () { scenes.forEach(function (s, i) { place[i] = {}; for (var k in s.answer) place[i][k] = s.answer[k]; done[i] = 1; opened[i] = 1; }); cur = scenes.length - 1; draw(); },
        _t: { put: put, go: go, check: check, cur: function () { return cur; } }
      };
    }, { dollSvg: dollSvg, dioramaScore: dioramaScore });

    /* ---------------------------------------------------------------- */
    /* beam                                                              */
    /*   w, h: cells; src: { x, y, d } (d: n|e|s|w, may stand one off the board) */
    /*   cells: [{ x, y, t: mirror|split|stand|glass|wall|goal|dark, r: 0 '/' | 1 '\', c, fixed, label }] */
    /*   mirrors: how many loose ones there are for the stands           */
    /* A goal wants light (of its color, if it has one); a dark cell must have none. */
    /* ---------------------------------------------------------------- */
    var STEP = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
    var TURN = [{ e: 'n', n: 'e', w: 's', s: 'w' }, { e: 's', s: 'e', w: 'n', n: 'w' }];
    function beamTrace(spec, turn) {
      var by = {}, segs = [], lit = {}, dark = [], seen = {}, srcs = arr(spec.src), q = [];
      arr(spec.cells).forEach(function (c, i) { by[c.x + ',' + c.y] = i; });
      srcs.forEach(function (s) { q.push({ x: s.x, y: s.y, d: s.d, c: s.c || 'white' }); });
      var guard = 0;
      while (q.length && guard++ < 400) {
        var a = q.shift(), x = a.x, y = a.y, d = a.d, n = 0;
        while (n++ < 60) {
          x += STEP[d][0]; y += STEP[d][1];
          var out = x < 0 || y < 0 || x >= spec.w || y >= spec.h, i = by[x + ',' + y], cell = i == null ? null : spec.cells[i];
          if (out) { segs.push([a.x, a.y, x - STEP[d][0] * 0.5, y - STEP[d][1] * 0.5, a.c]); break; }
          if (!cell || (cell.t === 'stand' && turn[i] == null)) continue;
          if (cell.t === 'dark') { if (dark.indexOf(i) < 0) dark.push(i); continue; }
          segs.push([a.x, a.y, x, y, a.c]);
          var key = i + d + a.c; if (seen[key]) break; seen[key] = 1;
          if (cell.t === 'goal') { if (!cell.c || cell.c === a.c) lit[i] = 1; break; }
          if (cell.t === 'wall') break;
          if (cell.t === 'glass') { if (a.c === 'white' || a.c === cell.c) q.push({ x: x, y: y, d: d, c: cell.c }); break; }
          var r = turn[i] == null ? cell.r || 0 : turn[i];
          q.push({ x: x, y: y, d: TURN[r][d], c: a.c });
          if (cell.t === 'split') q.push({ x: x, y: y, d: d, c: a.c });
          break;
        }
      }
      var goals = arr(spec.cells).filter(function (c) { return c.t === 'goal'; }).length;
      return { segs: segs, lit: lit, dark: dark, ok: Object.keys(lit).length === goals && !dark.length };
    }
    function beamStart(spec) { var t = {}; arr(spec.cells).forEach(function (c, i) { if (c.t === 'mirror' || c.t === 'split') t[i] = c.r || 0; else if (c.t === 'stand' && c.r != null) t[i] = c.r; }); return t; }
    // every path of the light that does it (mirrors it never meets don't count): { n, first }
    function beamSolve(spec, most) {
      var cells = arr(spec.cells), free = [], paths = {}, n = 0, first = null, t0 = beamStart(spec), hand = spec.mirrors == null ? 99 : spec.mirrors;
      cells.forEach(function (c, i) { if (!c.fixed && (c.t === 'mirror' || c.t === 'split' || c.t === 'stand')) free.push(i); });
      (function rec(k, t, left) {
        if (n >= (most || 1e6)) return;
        if (k === free.length) {
          var T = beamTrace(spec, t), key = JSON.stringify(T.segs);
          if (T.ok && !paths[key]) { paths[key] = 1; n++; if (!first) { first = {}; for (var q in t) first[q] = t[q]; } }
          return;
        }
        var i = free[k], c = cells[i];
        if (c.t === 'stand') { delete t[i]; rec(k + 1, t, left); if (left > 0) [0, 1].forEach(function (r) { t[i] = r; rec(k + 1, t, left - 1); delete t[i]; }); return; }
        [0, 1].forEach(function (r) { t[i] = r; rec(k + 1, t, left); });
        t[i] = t0[i];
      })(0, beamStart(spec), hand);
      return { n: n, first: first };
    }
    var HUE = { white: '#fff3c4', red: '#ff7a6b', blue: '#7fb4ff', green: '#86dc9a', gold: '#ffcf5c', violet: '#c7a2ff' };
    Mini.add('beam', function (ctx, spec) {
      var C = 46, W = spec.w * C, H = spec.h * C, M = 20, turn = beamStart(spec), cells = arr(spec.cells), hand = spec.mirrors || 0;
      var mid = function (v) { return M + v * C + C / 2; };
      var free = function (c) { return !c.fixed && (c.t === 'mirror' || c.t === 'split' || c.t === 'stand'); };
      var name = { mirror: 'mirror', split: 'half-silvered mirror', stand: 'stand', glass: 'colored glass', wall: 'something solid', goal: 'where the light should fall', dark: 'keep this dark' };
      var svg = svgIn(ctx, 'kpm-beam', W + M * 2, H + M * 2,
        '<g class="kpm-beam-grid">' + Array.apply(null, Array(spec.w * spec.h)).map(function (_, i) { return '<rect x="' + (M + (i % spec.w) * C + 1) + '" y="' + (M + Math.floor(i / spec.w) * C + 1) + '" width="' + (C - 2) + '" height="' + (C - 2) + '" rx="5"/>'; }).join('') + '</g>' +
        '<g class="kpm-beam-rays"></g><g class="kpm-beam-cells"></g>', spec.title);
      var rays = svg.querySelector('.kpm-beam-rays'), layer = svg.querySelector('.kpm-beam-cells');
      layer.innerHTML = arr(spec.src).map(function (s) {
        return '<g transform="translate(' + mid(s.x) + ' ' + mid(s.y) + ') rotate(' + { n: 270, e: 0, s: 90, w: 180 }[s.d] + ')"><rect x="-13" y="-10" width="18" height="20" rx="4" class="kpm-beam-lamp"/><path d="M5 -8L13 -12V12L5 8Z" class="kpm-beam-lamp"/><circle cx="12" r="5" fill="' + (HUE[s.c] || HUE.white) + '"/></g>';
      }).join('') + cells.map(function (c, i) {
        var g = '<g class="kpm-beam-c is-' + c.t + (free(c) ? ' is-free' : '') + '" data-i="' + i + '" transform="translate(' + mid(c.x) + ' ' + mid(c.y) + ')"' + (free(c) ? ' tabindex="0" role="button"' : '') + ' aria-label="' + esc(c.label || name[c.t] || c.t) + '"><rect class="kpm-beam-hit" x="-21" y="-21" width="42" height="42" rx="7"/>';
        if (c.t === 'mirror' || c.t === 'split' || c.t === 'stand') g += (c.t === 'stand' ? '<circle r="6" class="kpm-beam-stand"/>' : '') + '<g class="kpm-beam-m"><path d="M-14 0H14" class="kpm-beam-back"/><path d="M-14 -2.4H14" class="kpm-beam-face"/></g>' + (c.fixed ? '<circle r="2.4" class="kpm-beam-nail"/>' : '');
        else if (c.t === 'glass') g += '<rect x="-5" y="-17" width="10" height="34" rx="3" fill="' + HUE[c.c] + '" fill-opacity=".55" stroke="' + HUE[c.c] + '"/>';
        else if (c.t === 'wall') g += c.svg || '<rect x="-17" y="-17" width="34" height="34" rx="4" class="kpm-beam-wall"/>';
        else if (c.t === 'dark') g += c.svg || '<path d="M-9 0q9-9 18 0q-9 9-18 0zM-11 10L11-10" class="kpm-beam-dark"/>';
        else if (c.t === 'goal') g += c.svg || '<circle r="13" class="kpm-beam-goal"' + (c.c ? ' style="stroke:' + HUE[c.c] + '"' : '') + '/><circle r="6" class="kpm-beam-eye"' + (c.c ? ' style="--hue:' + HUE[c.c] + '"' : '') + '/>';
        return g + '</g>';
      }).join('');
      var tally = hand ? ctx.body.appendChild(h('div', 'kpm-beam-hand')) : null;
      var out = function () { return cells.filter(function (c, i) { return c.t === 'stand' && turn[i] != null; }).length; };
      function draw() {
        var T = beamTrace(spec, turn);
        rays.innerHTML = T.segs.map(function (s) { var a = 'x1="' + mid(s[0]) + '" y1="' + mid(s[1]) + '" x2="' + mid(s[2]) + '" y2="' + mid(s[3]) + '" stroke="' + HUE[s[4]] + '"'; return '<line ' + a + ' class="kpm-beam-glow"/><line ' + a + ' class="kpm-beam-core"/>'; }).join('');
        Array.prototype.forEach.call(layer.querySelectorAll('.kpm-beam-c'), function (g) {
          var i = +g.getAttribute('data-i'), c = cells[i], m = g.querySelector('.kpm-beam-m');
          if (m) { m.style.transform = 'rotate(' + (turn[i] === 1 ? 45 : -45) + 'deg)'; m.style.opacity = turn[i] == null ? 0 : 1; }
          g.classList.toggle('is-lit', !!T.lit[i] || T.dark.indexOf(i) >= 0);
          if (free(c)) g.setAttribute('aria-pressed', turn[i] === 1 ? 'true' : 'false');
        });
        if (tally) tally.textContent = 'Mirrors in hand: ' + (hand - out());
        return T;
      }
      function tap(i) {
        var c = cells[i]; if (!free(c) || ctx.locked) return;
        if (c.t === 'stand') {
          if (turn[i] == null) { if (out() >= hand) { ctx.status('No more mirrors. Lift one from another stand.'); ctx.sfx('tick'); ctx.shake(tally); return; } turn[i] = 0; }
          else if (turn[i] === 0) turn[i] = 1; else delete turn[i];
        } else turn[i] = turn[i] ? 0 : 1;
        ctx.sfx('dial'); ctx.haptic(5); ctx.status('');
        var T = draw();
        if (T.ok) { ctx.locked = true; ctx.later(function () { ctx.locked = false; ctx.win({ turn: turn }, spec.winSfx || 'reveal'); }, still() ? 0 : 700); }
        else if (T.dark.length) ctx.status(cells[T.dark[0]].say || 'The light falls where it mustn’t.', 'warn');
      }
      ctx.on(svg, 'click', function (e) { var g = e.target.closest('.kpm-beam-c'); if (g) tap(+g.getAttribute('data-i')); });
      keys(ctx, svg, '.kpm-beam-c', function (g) { tap(+g.getAttribute('data-i')); });
      ctx.btn('Start over', function () { turn = beamStart(spec); draw(); ctx.status(''); ctx.sfx('click'); }, '', ctx.footL);
      draw();
      ctx.status(spec.startText || (hand ? 'Tap a stand to set a mirror on it; tap again to turn it.' : 'Tap a mirror to turn it.'));
      return {
        reset: function () { turn = beamStart(spec); draw(); },
        reveal: function () { var s = beamSolve(spec, 1); if (s.first) turn = s.first; draw(); },
        _t: { tap: tap, turn: function () { return turn; } }
      };
    }, { beamTrace: beamTrace, beamStart: beamStart, beamSolve: beamSolve });

    /* ---------------------------------------------------------------- */
    /* lockpick                                                          */
    /*   pins: [0.4, 0.7, …] how high each must go (0–1); order: which binds first, second, … ; tol */
    /* ---------------------------------------------------------------- */
    function lockNew(spec) { return { lift: spec.pins.map(function () { return 0; }), set: spec.pins.map(function () { return false; }), k: 0 }; }
    function lockBinds(spec, st) { return spec.order[st.k] == null ? -1 : spec.order[st.k]; }
    // let go of pin i at a height: 'set', 'loose' (it was not the one holding), 'low' or 'high'
    function lockRelease(spec, st, i, height) {
      var tol = spec.tol || 0.08;
      if (st.set[i]) return 'done';
      if (i !== lockBinds(spec, st)) { st.lift[i] = 0; return 'loose'; }
      if (Math.abs(height - spec.pins[i]) <= tol + 1e-9) { st.set[i] = true; st.lift[i] = spec.pins[i]; st.k++; return 'set'; }
      st.lift[i] = 0;
      if (height > spec.pins[i]) { if (st.k > 0) { st.k--; var b = spec.order[st.k]; st.set[b] = false; st.lift[b] = 0; } return 'high'; }
      return 'low';
    }
    Mini.add('lockpick', function (ctx, spec) {
      var n = spec.pins.length, PW = 40, X0 = 28, W = X0 * 2 + n * PW, LINE = 66, TRAVEL = 40, H = 158, tol = spec.tol || 0.08;
      var st = lockNew(spec), held = null, pick = 0;
      var ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'];
      ctx.noCool = true;
      var svg = svgIn(ctx, 'kpm-lock', W, H,
        '<rect class="kpm-lock-body" x="4" y="6" width="' + (W - 8) + '" height="' + (H - 12) + '" rx="12"/><rect class="kpm-lock-plug" x="4" y="' + LINE + '" width="' + (W - 8) + '" height="' + (H - 6 - LINE) + '" rx="10"/>' +
        '<path class="kpm-lock-way" d="M4 126H' + (W - 20) + 'V140H4Z"/>' +
        spec.pins.map(function (_, i) {
          var x = X0 + i * PW + PW / 2;
          return '<g class="kpm-lock-pin" data-i="' + i + '" tabindex="0" role="slider" aria-label="The ' + ORD[i] + ' pin" aria-valuemin="0" aria-valuemax="100"><rect x="' + (x - 19) + '" y="8" width="38" height="140" fill="transparent"/><rect class="kpm-lock-hole" x="' + (x - 9) + '" y="12" width="18" height="116"/>' +
            '<path class="kpm-lock-spring"/><g class="kpm-lock-stack"><rect class="kpm-lock-drv" x="' + (x - 7.5) + '" width="15" height="24" rx="2.5"/><path class="kpm-lock-key"/></g></g>';
        }).join('') +
        '<path class="kpm-lock-line" d="M4 ' + LINE + 'H' + (W - 4) + '"/><path class="kpm-lock-tool" d="M-2 146H10"/>', spec.title);
      var pins = Array.prototype.slice.call(svg.querySelectorAll('.kpm-lock-pin')), tool = svg.querySelector('.kpm-lock-tool');
      // the break between the two halves of a pin rests at LINE + pins[i] * TRAVEL, and is lifted up to the line
      function draw() {
        pins.forEach(function (g, i) {
          var x = X0 + i * PW + PW / 2, up = st.lift[i] * TRAVEL, brk = LINE + spec.pins[i] * TRAVEL - up, top = (st.set[i] ? LINE : brk) - 24, foot = 132 - up;
          g.querySelector('.kpm-lock-drv').setAttribute('y', r1(top));
          g.querySelector('.kpm-lock-key').setAttribute('d', 'M' + (x - 7.5) + ' ' + r1(brk + 0.8) + 'H' + (x + 7.5) + 'V' + r1(foot - 7) + 'L' + x + ' ' + r1(foot) + 'L' + (x - 7.5) + ' ' + r1(foot - 7) + 'Z');
          var s = 'M' + x + ' 12', len = Math.max(4, top - 12); for (var k = 1; k <= 8; k++) s += 'L' + (x + (k % 2 ? 6 : -6)) + ' ' + r1(12 + len * k / 8.5); g.querySelector('.kpm-lock-spring').setAttribute('d', s + 'L' + x + ' ' + r1(top));
          g.classList.toggle('is-set', st.set[i]); g.classList.toggle('is-held', held === i || (held == null && pick === i && document.activeElement === g));
          g.classList.toggle('is-at', held === i && !st.set[i] && i === lockBinds(spec, st) && Math.abs(st.lift[i] - spec.pins[i]) <= tol);
          g.setAttribute('aria-valuenow', Math.round(st.lift[i] * 100));
        });
        var px = X0 + pick * PW + PW / 2, py = 133 - st.lift[pick] * TRAVEL;
        tool.setAttribute('d', 'M-2 146H' + (px - 14) + 'Q' + (px - 4) + ' 146 ' + px + ' ' + r1(py + 2));
      }
      var was = false;
      function lift(i, v) {
        if (st.set[i]) return;
        st.lift[i] = clamp(v, 0, 1); pick = i;
        var on = i === lockBinds(spec, st) && Math.abs(st.lift[i] - spec.pins[i]) <= tol;
        if (on && !was) { ctx.sfx('tick'); ctx.haptic(12); }
        was = on; draw();
      }
      function release(i) {
        var r = lockRelease(spec, st, i, st.lift[i]); was = false; held = null;
        if (r === 'set') { ctx.sfx('lock'); ctx.haptic(18); ctx.status(st.k === n ? '' : num(st.k) + ' set. Another pin is holding now.', 'pos'); }
        else if (r === 'loose') { ctx.sfx('tick'); ctx.status('It drops straight back. Another pin is holding.'); }
        else if (r === 'high') { ctx.sfx('fail'); ctx.haptic(30); ctx.status('Too far' + (st.k + 1 > 1 || spec.order.length ? ': it slips, and takes the last one with it.' : '.'), 'neg'); }
        else if (r === 'low') { ctx.sfx('tick'); ctx.status('This is the one: it’s stiff. Bring its break up to the line.'); }
        draw();
        if (st.k === n) { ctx.locked = true; svg.classList.add('is-open'); ctx.later(function () { ctx.locked = false; ctx.win(null, 'unlock'); }, still() ? 0 : 450); }
      }
      dragger(ctx, svg, {
        down: function (e) {
          var g = e.target.closest ? e.target.closest('.kpm-lock-pin') : null; if (!g) return false;
          held = +g.getAttribute('data-i'); pick = held; if (st.set[held]) { held = null; return false; } ctx.sfx('click'); draw();
          ctx.status(held === lockBinds(spec, st) ? 'Stiff. This one is holding the lock.' : 'It moves freely.');
        },
        move: function (e) {
          if (held == null) return;
          var p = at(svg, e), i = held, want = clamp((132 - p[1]) / TRAVEL, 0, 1);
          // the pin that holds is stiff: it comes a little after the hand
          lift(i, i === lockBinds(spec, st) ? st.lift[i] + (want - st.lift[i]) * 0.45 : want);
        },
        up: function () { if (held != null) release(held); }
      });
      ctx.on(svg, 'keydown', function (e) {
        var g = e.target.closest ? e.target.closest('.kpm-lock-pin') : null; if (!g || ctx.locked) return;
        var i = +g.getAttribute('data-i'), k = K.arrowKey(e);
        if (k === 'up' || k === 'down') { e.preventDefault(); held = i; lift(i, st.lift[i] + (k === 'up' ? 0.04 : -0.04)); }
        else if (k === 'left' || k === 'right') { e.preventDefault(); var j = clamp(i + (k === 'left' ? -1 : 1), 0, n - 1); pins[j].focus(); pick = j; draw(); }
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); release(i); }
      });
      draw();
      ctx.status(spec.startText || 'Lift the pins one at a time. One of them is stiff: start there.');
      return {
        reset: function () { st = lockNew(spec); held = null; pick = 0; svg.classList.remove('is-open'); draw(); },
        reveal: function () { st = lockNew(spec); st.set = spec.pins.map(function () { return true; }); st.lift = spec.pins.slice(); st.k = n; svg.classList.add('is-open'); draw(); },
        _t: { lift: function (i, v) { held = i; st.lift[i] = v; release(i); }, state: function () { return st; } }
      };
    }, { lockNew: lockNew, lockBinds: lockBinds, lockRelease: lockRelease });

    /* ---------------------------------------------------------------- */
    /* wave                                                              */
    /*   parts: [{ f, a, p }] the trace to match (f: waves across, a: 0–1, p: 0–1 of a turn) */
    /*   knobs: [{ part, key: f|a|p, label, min, max, step, from }]      */
    /* ---------------------------------------------------------------- */
    function waveY(parts, t) { return parts.reduce(function (s, q) { return s + q.a * Math.sin(2 * Math.PI * (q.f * t + (q.p || 0))); }, 0); }
    function waveDiff(a, b) { var s = 0, n = 120; for (var i = 0; i < n; i++) { var d = waveY(a, i / n) - waveY(b, i / n); s += d * d; } return Math.sqrt(s / n); }
    function waveSet(spec, vals) {
      var ps = spec.parts.map(function (q) { return { f: q.f, a: q.a, p: q.p || 0 }; });
      arr(spec.knobs).forEach(function (k, i) { ps[k.part || 0][k.key] = vals[i]; });
      return ps;
    }
    Mini.add('wave', function (ctx, spec) {
      var W = 340, H = 150, knobs = arr(spec.knobs), vals = knobs.map(function (k) { return k.from; }), near = spec.near || 0.07, wonT = 0;
      var svg = svgIn(ctx, 'kpm-wave', W, H, '<g class="kpm-wave-grid">' + [1, 2, 3, 4, 5, 6, 7].map(function (i) { return '<path d="M' + i * W / 8 + ' 0V' + H + '"/>'; }).join('') + [1, 2, 3].map(function (i) { return '<path d="M0 ' + i * H / 4 + 'H' + W + '"/>'; }).join('') + '</g><path class="kpm-wave-want"/><path class="kpm-wave-you"/>', spec.title);
      var want = svg.querySelector('.kpm-wave-want'), you = svg.querySelector('.kpm-wave-you');
      var path = function (parts, fuzz, seed) { var r = K.rng(seed || 1), d = ''; for (var i = 0; i <= 170; i++) d += (i ? 'L' : 'M') + i * 2 + ' ' + r1(clamp(H / 2 - waveY(parts, i / 170) * H * 0.4 + (r() - 0.5) * (fuzz || 0), 3, H - 3)); return d; };
      var bar = ctx.body.appendChild(h('div', 'kpm-wave-near')); bar.innerHTML = '<i></i>'; bar.setAttribute('aria-hidden', 'true');
      var deck = ctx.body.appendChild(h('div', 'kpm-wave-deck')), ins = [];
      knobs.forEach(function (k, i) {
        var l = deck.appendChild(h('label', 'kpm-wave-knob')); l.appendChild(h('span', 'kpm-ml', k.label || k.key));
        var inp = l.appendChild(h('input', 'kpm-range')); inp.type = 'range'; inp.min = k.min; inp.max = k.max; inp.step = k.step || 0.01; inp.value = vals[i];
        ins.push(inp);
        ctx.on(inp, 'input', function () { if (ctx.locked) return; vals[i] = +inp.value; ctx.sfx('tick'); draw(); });
      });
      function draw() {
        var mine = waveSet(spec, vals), d = waveDiff(mine, spec.parts), close = clamp(1 - d / 0.9, 0, 1);
        want.setAttribute('d', path(spec.parts)); you.setAttribute('d', path(mine, d < near ? 0 : 1.5 + d * 9, Math.round(d * 1000)));
        bar.firstChild.style.width = Math.round(close * 100) + '%'; svg.classList.toggle('is-on', d < near);
        if (wonT) { ctx.cancel(wonT); wonT = 0; }
        if (d < near && !ctx.solved) wonT = ctx.later(function () { ctx.win({ vals: vals }, spec.winSfx || 'reveal'); }, 450);
        return d;
      }
      draw();
      ctx.status(spec.startText || 'Move the sliders until your trace lies on the other.');
      return {
        reset: function () { vals = knobs.map(function (k) { return k.from; }); ins.forEach(function (x, i) { x.value = vals[i]; }); draw(); },
        reveal: function () { vals = knobs.map(function (k) { return spec.parts[k.part || 0][k.key]; }); ins.forEach(function (x, i) { x.value = vals[i]; }); draw(); },
        _t: { set: function (v) { vals = v.slice(); return draw(); } }
      };
    }, { waveY: waveY, waveDiff: waveDiff, waveSet: waveSet });

    /* ---------------------------------------------------------------- */
    /* gears                                                             */
    /*   w, h; pegs: [[x, y]]; drive: { peg, r, dir }; out: { peg, r, dir }; fixed: [{ peg, r }] */
    /*   tray: [r, …] loose wheels (r: radius); marks: { drive, out } what they are */
    /* Two wheels mesh when their rims touch; closer, they clash. */
    /* ---------------------------------------------------------------- */
    var SLACK = 2.5;
    function gearTrain(spec, placed) {   // placed: { peg: r }
      var all = {}, k, dirs = {}, clash = [], jam = false, q = [spec.drive.peg], ids;
      for (k in placed) if (placed[k]) all[k] = placed[k];
      arr(spec.fixed).forEach(function (f) { all[f.peg] = f.r; });
      all[spec.drive.peg] = spec.drive.r; all[spec.out.peg] = spec.out.r;
      ids = Object.keys(all);
      var dist = function (a, b) { var p = spec.pegs[a], o = spec.pegs[b]; return Math.sqrt((p[0] - o[0]) * (p[0] - o[0]) + (p[1] - o[1]) * (p[1] - o[1])); };
      var mesh = {};
      ids.forEach(function (a, i) { ids.slice(i + 1).forEach(function (b) {
        var gap = dist(a, b) - all[a] - all[b];
        if (gap < -SLACK) clash.push([+a, +b]); else if (gap <= SLACK) { (mesh[a] = mesh[a] || []).push(b); (mesh[b] = mesh[b] || []).push(a); }
      }); });
      dirs[spec.drive.peg] = spec.drive.dir || 1;
      while (q.length) { var g = q.shift(); (mesh[g] || []).forEach(function (o) { if (dirs[o] == null) { dirs[o] = -dirs[g]; q.push(o); } else if (dirs[o] === dirs[g]) jam = true; }); }
      var turning = dirs[spec.out.peg] != null;
      return { dirs: dirs, clash: clash, jam: jam, all: all, turning: turning && !jam && !clash.length, ok: turning && !jam && !clash.length && dirs[spec.out.peg] === spec.out.dir };
    }
    function gearSolve(spec, most) {
      var taken = [spec.drive.peg, spec.out.peg].concat(arr(spec.fixed).map(function (f) { return f.peg; }));
      var free = spec.pegs.map(function (_, i) { return i; }).filter(function (i) { return taken.indexOf(i) < 0; }), sols = [], seen = {};
      (function rec(k, placed, tray) {
        if (sols.length >= (most || 1e6)) return;
        if (k === free.length) { if (gearTrain(spec, placed).ok) { var key = JSON.stringify(placed); if (!seen[key]) { seen[key] = 1; sols.push(JSON.parse(key)); } } return; }
        rec(k + 1, placed, tray);
        var tried = {};
        tray.forEach(function (r, i) { if (tried[r]) return; tried[r] = 1; placed[free[k]] = r; if (!gearTrain(spec, placed).clash.length) rec(k + 1, placed, tray.slice(0, i).concat(tray.slice(i + 1))); delete placed[free[k]]; });
      })(0, {}, arr(spec.tray));
      return sols;
    }
    function gearPath(r) {
      var n = Math.max(8, Math.round(r / 1.9)), d = '', step = Math.PI * 2 / n, ro = r + 2.2, ri = r - 2.6;
      for (var i = 0; i < n; i++) {
        [[ri, -0.32], [ro, -0.17], [ro, 0.17], [ri, 0.32]].forEach(function (q, k) { var a = (i + q[1]) * step; d += (i || k ? 'L' : 'M') + r1(Math.cos(a) * q[0]) + ' ' + r1(Math.sin(a) * q[0]); });
      }
      return d + 'Z';
    }
    function gearArt(r, cls) {
      var hub = Math.max(4, r * 0.24), n = r > 24 ? 5 : r > 16 ? 4 : 0, s = '', i;
      for (i = 0; i < n; i++) { var a = i * Math.PI * 2 / n; s += '<circle cx="' + r1(Math.cos(a) * r * 0.55) + '" cy="' + r1(Math.sin(a) * r * 0.55) + '" r="' + r1(r * 0.17) + '" class="kpm-gear-hole"/>'; }
      return '<g class="kpm-gear-w ' + (cls || '') + '"><path d="' + gearPath(r) + '"/>' + s + '<circle r="' + r1(hub) + '" class="kpm-gear-hub"/><path d="M0 ' + r1(-hub) + 'V' + r1(-r * 0.78) + '" class="kpm-gear-tick"/></g>';
    }
    // a paper tag by a wheel: readable on whatever plate the story draws under it
    function gearTag(text, x, y, W) {
      var w = String(text).length * 5.7 + 14;
      return '<g class="kpm-gear-label" transform="translate(' + r1(clamp(x, w / 2 + 4, W - w / 2 - 4)) + ' ' + r1(y) + ')"><rect x="' + r1(-w / 2) + '" y="-10.5" width="' + r1(w) + '" height="15" rx="4"/><text text-anchor="middle">' + esc(text) + '</text></g>';
    }
    Mini.add('gears', function (ctx, spec) {
      var W = spec.w || 340, H = spec.h || 220, tray = arr(spec.tray), placed = {}, where = tray.map(function () { return null; });
      var big = Math.max.apply(null, tray.concat([12])), TH = big * 2 + 22, held = null, ang = {}, last = 0, wonT = 0, dead = false, sel = null;
      var fixedPeg = function (p) { return p === spec.drive.peg || p === spec.out.peg || arr(spec.fixed).some(function (f) { return f.peg === p; }); };
      var tx = [], x = 10; tray.forEach(function (r) { tx.push(x + r + 3); x += r * 2 + 12; });
      var k0 = Math.min(1, (W - 8) / x);
      var home = function (i) { return [4 + tx[i] * k0, H + TH / 2, k0]; };
      var svg = svgIn(ctx, 'kpm-gears', W, H + TH, (spec.svg || '') + '<rect class="kpm-gear-tray" y="' + H + '" width="' + W + '" height="' + TH + '"/>' +
        spec.pegs.map(function (p, i) { return fixedPeg(i) ? '' : '<g class="kpm-gear-peg" data-peg="' + i + '" transform="translate(' + p[0] + ' ' + p[1] + ')" tabindex="0" role="button" aria-label="A peg"><circle r="15" fill="transparent"/><circle r="4.4"/></g>'; }).join('') +
        '<g class="kpm-gear-fix"></g><g class="kpm-gear-all"></g>', spec.title);
      var fix = svg.querySelector('.kpm-gear-fix'), all = svg.querySelector('.kpm-gear-all');
      var fx = [{ peg: spec.drive.peg, r: spec.drive.r, cls: 'is-drive', label: (spec.marks || {}).drive }, { peg: spec.out.peg, r: spec.out.r, cls: 'is-out', label: (spec.marks || {}).out }].concat(arr(spec.fixed).map(function (f) { return { peg: f.peg, r: f.r, cls: 'is-fixed' }; }));
      fix.innerHTML = fx.map(function (f) { var p = spec.pegs[f.peg]; return '<g transform="translate(' + p[0] + ' ' + p[1] + ')"><g data-spin="' + f.peg + '">' + gearArt(f.r, f.cls) + '</g></g>'; }).join('') +
        fx.slice(0, 2).map(function (f, i) {
          var p = spec.pegs[f.peg], R0 = f.r * 0.5, dir = i ? spec.out.dir : spec.drive.dir || 1, s = dir > 0 ? 1 : 0;
          return '<g transform="translate(' + p[0] + ' ' + p[1] + ')" class="kpm-gear-arrow ' + (i ? 'is-out' : '') + '"><path d="M' + r1(-R0 * 0.87) + ' ' + r1(dir > 0 ? R0 * 0.5 : -R0 * 0.5) + 'A' + r1(R0) + ' ' + r1(R0) + ' 0 1 ' + s + ' ' + r1(R0 * 0.87) + ' ' + r1(dir > 0 ? R0 * 0.5 : -R0 * 0.5) + '"/><path d="M' + r1(R0 * 0.87 - 5) + ' ' + r1((dir > 0 ? R0 * 0.5 : -R0 * 0.5) - dir * 5) + 'l5 ' + dir * 5 + 'l4 ' + -dir * 6 + '"/></g>' +
            (f.label ? gearTag(f.label, p[0], clamp(p[1] + (p[1] > H / 2 ? f.r + 15 : -f.r - 8), 12, H - 6), W) : '');
        }).join('');
      var els = tray.map(function (r, i) {
        var g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        g.setAttribute('class', 'kpm-gear'); g.setAttribute('data-i', i); g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button'); g.setAttribute('aria-label', 'A wheel, size ' + r);
        g.innerHTML = '<g class="kpm-gear-s"><circle r="' + (r + 4) + '" fill="transparent"/><g class="kpm-gear-r">' + gearArt(r) + '</g></g>';
        all.appendChild(g); return g;
      });
      function pos(i, q) { els[i].setAttribute('transform', 'translate(' + r1(q[0]) + ' ' + r1(q[1]) + ') scale(' + (q[2] || 1) + ')'); }
      function draw() {
        placed = {}; where.forEach(function (p, i) { if (p != null) placed[p] = tray[i]; });
        var T = gearTrain(spec, placed), bad = {};
        T.clash.forEach(function (c) { bad[c[0]] = bad[c[1]] = 1; });
        els.forEach(function (g, i) { if (held && held.i === i) return; pos(i, where[i] == null ? home(i) : spec.pegs[where[i]]); g.classList.toggle('is-bad', where[i] != null && !!bad[where[i]]); g.classList.toggle('is-sel', sel === i); });
        svg.classList.toggle('is-jam', T.jam || T.clash.length > 0);
        return T;
      }
      function settle(quiet) {
        var T = draw(); if (wonT) { ctx.cancel(wonT); wonT = 0; }
        if (T.clash.length) ctx.status('Those two are biting each other.', 'warn');
        else if (T.jam) ctx.status('They lock each other: a ring of three can’t turn.', 'warn');
        else if (T.ok) { ctx.status(''); ctx.sfx('clock'); wonT = ctx.later(function () { ctx.win({ placed: placed }, spec.winSfx || 'solve'); }, still() ? 0 : 1300); }
        else if (T.turning) ctx.status('It turns, but the wrong way.', 'warn');
        else if (!quiet) ctx.status('');
        run();
      }
      function put(i, peg) {
        if (peg != null) where.forEach(function (p, j) { if (p === peg && j !== i) where[j] = null; });
        where[i] = peg; sel = null; ctx.sfx(peg == null ? 'click' : 'lock'); ctx.haptic(6); settle();
      }
      var going = false;
      function run() {
        if (going || still()) return; going = true;
        (function tick() {
          if (dead) return;
          var T = gearTrain(spec, placed), now = Date.now(), dt = last ? Math.min(50, now - last) : 16; last = now;
          if (T.jam || T.clash.length) { going = false; last = 0; return; }
          Object.keys(T.dirs).forEach(function (p) {
            ang[p] = (ang[p] || 0) + T.dirs[p] * dt * 0.9 / T.all[p];
            var i = where.indexOf(+p), el = i >= 0 ? els[i].querySelector('.kpm-gear-r') : svg.querySelector('[data-spin="' + p + '"]');
            if (el) el.setAttribute('transform', 'rotate(' + r1(mod(ang[p], 360)) + ')');
          });
          ctx.frame(tick);
        })();
      }
      dragger(ctx, svg, {
        down: function (e) {
          var g = e.target.closest ? e.target.closest('.kpm-gear') : null, pg = e.target.closest ? e.target.closest('.kpm-gear-peg') : null;
          if (!g) { if (pg && sel != null) put(sel, +pg.getAttribute('data-peg')); return false; }
          var i = +g.getAttribute('data-i'), q = where[i] == null ? home(i) : spec.pegs[where[i]]; held = { i: i, o: q, p: at(svg, e) }; all.appendChild(g);
        },
        move: function (e, dx, dy, mv) {
          if (!held || !mv) return;
          var p = at(svg, e), q = [held.o[0] + p[0] - held.p[0], held.o[1] + p[1] - held.p[1]]; held.q = q; els[held.i].classList.add('is-drag'); pos(held.i, q);
          var best = near(q); Array.prototype.forEach.call(svg.querySelectorAll('.kpm-gear-peg'), function (g) { g.classList.toggle('is-over', best != null && +g.getAttribute('data-peg') === best); });
        },
        up: function (e, dx, dy, mv, cancelled) {
          var H1 = held; held = null; if (!H1) return;
          els[H1.i].classList.remove('is-drag'); Array.prototype.forEach.call(svg.querySelectorAll('.is-over'), function (g) { g.classList.remove('is-over'); });
          if (cancelled) { draw(); return; }
          if (!mv && sel != null && sel !== H1.i && where[H1.i] != null) { put(sel, where[H1.i]); return; }   // the peg under that wheel: it makes way
          if (!mv) { sel = sel === H1.i ? null : H1.i; ctx.sfx('tick'); ctx.status(sel == null ? '' : 'Now tap a peg.'); draw(); return; }
          put(H1.i, near(H1.q));
        }
      });
      function near(q) {
        var best = null, bd = 24;
        spec.pegs.forEach(function (p, i) { if (fixedPeg(i)) return; var d = Math.sqrt((p[0] - q[0]) * (p[0] - q[0]) + (p[1] - q[1]) * (p[1] - q[1])); if (d < bd) { bd = d; best = i; } });
        return best;
      }
      keys(ctx, svg, '.kpm-gear, .kpm-gear-peg', function (t) {
        if (t.classList.contains('kpm-gear-peg')) { if (sel != null) put(sel, +t.getAttribute('data-peg')); return; }
        var i = +t.getAttribute('data-i'); if (where[i] != null) { put(i, null); return; } sel = sel === i ? null : i; draw();
      });
      ctx.btn('Take them off', function () { where = tray.map(function () { return null; }); settle(); ctx.sfx('click'); }, '', ctx.footL);
      settle(true);
      ctx.status(spec.startText || 'Hang the wheels on the pegs. Rims must touch.');
      return {
        reset: function () { where = tray.map(function () { return null; }); settle(true); },
        reveal: function () { var s = gearSolve(spec, 1)[0] || {}, left = tray.slice(); where = tray.map(function () { return null; }); Object.keys(s).forEach(function (p) { for (var i = 0; i < left.length; i++) if (left[i] === s[p]) { where[i] = +p; left[i] = null; break; } }); draw(); run(); },
        destroy: function () { dead = true; },
        _t: { put: put, where: function () { return where; } }
      };
    }, { gearTrain: gearTrain, gearSolve: gearSolve, gearPath: gearPath });

    /* ---------------------------------------------------------------- */
    /* pour                                                              */
    /*   jugs: [{ cap, have, name }]; goal: { 0: 4 } or { any: 4 }; tap, drain: true to fill and empty */
    /*   color, unit                                                     */
    /* ---------------------------------------------------------------- */
    function pourMove(spec, st, a, b) {   // a, b: jug numbers, or 'tap' / 'drain'
      var s = st.slice(), J = spec.jugs;
      if (a === 'tap') { if (!spec.tap || s[b] >= J[b].cap) return null; s[b] = J[b].cap; return s; }
      if (b === 'drain') { if (!spec.drain || !s[a]) return null; s[a] = 0; return s; }
      var n = Math.min(s[a], J[b].cap - s[b]); if (a === b || !n) return null;
      s[a] -= n; s[b] += n; return s;
    }
    function pourDone(spec, st) { var g = spec.goal || {}; if (g.any != null) return st.indexOf(g.any) >= 0; return Object.keys(g).every(function (k) { return st[+k] === g[k]; }); }
    function pourSolve(spec) {
      var st = spec.jugs.map(function (j) { return j.have || 0; }), q = [[st, []]], seen = {}; seen[st.join()] = 1;
      while (q.length) {
        var c = q.shift(); if (pourDone(spec, c[0])) return c[1];
        for (var a = 0; a < st.length; a++) {
          var opts = [['tap', a], [a, 'drain']]; for (var b = 0; b < st.length; b++) opts.push([a, b]);
          opts.forEach(function (o) { var n = pourMove(spec, c[0], o[0], o[1]); if (n && !seen[n.join()]) { seen[n.join()] = 1; q.push([n, c[1].concat([o])]); } });
        }
      }
      return null;
    }
    Mini.add('pour', function (ctx, spec) {
      var J = spec.jugs, st = J.map(function (j) { return j.have || 0; }), sel = null, back = [], moves = 0;
      var top = Math.max.apply(null, J.map(function (j) { return j.cap; }));
      var wrap = ctx.body.appendChild(h('div', 'kpm-pour')); wrap.style.setProperty('--liquid', spec.color || '#7fb4d8');
      var els = [];
      function vessel(kind, label, inner) { var b = h('button', 'kpm-jug is-' + kind); b.type = 'button'; b.innerHTML = inner; b.setAttribute('aria-label', label); wrap.appendChild(b); return b; }
      var tapEl = spec.tap ? vessel('tap', 'The tap', '<svg viewBox="0 0 40 44" width="40" height="44"><path d="M6 16H24a8 8 0 0 1 8 8v4h-8v-4H6zM14 16V8M8 8h12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/><path d="M28 34v5" stroke="var(--liquid)" stroke-width="3" stroke-linecap="round"/></svg><span>' + esc(spec.tapName || 'Tap') + '</span>') : null;
      J.forEach(function (j, i) {
        var hh = 54 + 74 * j.cap / top, ww = 46 + 22 * j.cap / top;
        els.push(vessel('glass', j.name || 'A jug', '<span class="kpm-jug-g" style="height:' + r1(hh) + 'px;width:' + r1(ww) + 'px"><i class="kpm-jug-l"></i>' + Array.apply(null, Array(Math.max(0, Math.min(12, j.cap) - 1))).map(function (_, k) { return '<u style="bottom:' + r1((k + 1) * 100 / j.cap) + '%"></u>'; }).join('') + '<b></b></span><span>' + esc(j.name || '') + '<em>' + j.cap + (spec.unit ? ' ' + esc(spec.unit) : '') + '</em></span>'));
      });
      var drainEl = spec.drain ? vessel('drain', 'The drain', '<svg viewBox="0 0 40 44" width="40" height="44"><path d="M5 22h30c0 9-6 13-15 13S5 31 5 22zM20 35v7M13 28h14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span>' + esc(spec.drainName || 'Drain') + '</span>') : null;
      function draw() {
        els.forEach(function (b, i) { b.querySelector('.kpm-jug-l').style.height = 100 * st[i] / J[i].cap + '%'; b.querySelector('b').textContent = st[i]; b.classList.toggle('is-sel', sel === i); b.setAttribute('aria-label', (J[i].name || 'A jug') + ': ' + st[i] + ' of ' + J[i].cap); });
        if (tapEl) tapEl.classList.toggle('is-sel', sel === 'tap');
        undo.disabled = !back.length;
      }
      function pour(a, b) {
        var n = pourMove(spec, st, a, b); sel = null;
        if (!n) { ctx.sfx('tick'); ctx.status(a === b ? '' : a === 'tap' || (typeof b === 'number' && st[b] >= J[b].cap) ? 'It’s full.' : 'There’s nothing to pour.'); draw(); return; }
        back.push(st); st = n; moves++; ctx.sfx('water'); ctx.haptic(5); ctx.status(''); draw();
        if (pourDone(spec, st)) { ctx.locked = true; ctx.later(function () { ctx.locked = false; ctx.win({ moves: moves }, spec.winSfx || 'solve'); }, still() ? 0 : 600); }
      }
      function tap(k) {
        if (ctx.locked) return;
        if (sel == null) { if (k === 'drain') { ctx.status('Pick a jug first.'); return; } if (k !== 'tap' && !st[k]) { ctx.status('That one is empty.'); ctx.sfx('tick'); return; } sel = k; ctx.sfx('tick'); ctx.status('Pour it into…'); draw(); return; }
        if (sel === k) { sel = null; ctx.status(''); draw(); return; }
        if (sel === 'tap' && k === 'drain') { sel = null; draw(); return; }
        if (k === 'tap') { sel = 'tap'; draw(); return; }
        pour(sel, k);
      }
      ctx.on(wrap, 'click', function (e) { var b = e.target.closest('.kpm-jug'); if (!b) return; tap(b === tapEl ? 'tap' : b === drainEl ? 'drain' : els.indexOf(b)); });
      var undo = ctx.btn('Undo', function () { if (back.length) { st = back.pop(); sel = null; ctx.sfx('click'); draw(); ctx.status(''); } }, '', ctx.footL);
      ctx.btn('Start over', function () { st = J.map(function (j) { return j.have || 0; }); back = []; sel = null; moves = 0; draw(); ctx.status(''); ctx.sfx('click'); }, '', ctx.footL);
      draw();
      ctx.status(spec.startText || 'Tap one, then tap where to pour it.');
      return {
        reset: function () { st = J.map(function (j) { return j.have || 0; }); back = []; sel = null; moves = 0; draw(); },
        reveal: function () { (pourSolve(spec) || []).forEach(function (m) { st = pourMove(spec, st, m[0], m[1]) || st; }); back = []; draw(); },
        _t: { pour: pour, tap: tap, state: function () { return st; } }
      };
    }, { pourMove: pourMove, pourDone: pourDone, pourSolve: pourSolve });

    var U = { arr: arr, r1: r1, has: has, still: still, num: num, at: at, svgIn: svgIn, keys: keys };
    GAMES2(Mini, K, U);
    GAMES3(Mini, K, U);
    GAMES4(Mini, K, U);
  }

  // ------------------------------------------------------------------ the other half
  function GAMES2(Mini, K, U) {
    var h = K.h, esc = K.esc, clamp = K.clamp, mod = K.mod, dragger = K.dragger, arr = U.arr, r1 = U.r1, still = U.still, num = U.num, at = U.at, svgIn = U.svgIn, keys = U.keys;

    /* ---------------------------------------------------------------- */
    /* lens                                                              */
    /*   w, h, svg: the picture; under: what the glass shows (in place of the picture); zoom; r */
    /*   look: 'glass' | 'lamp' | 'uv' (how the glass is drawn)          */
    /*   finds: [{ id, x, y, r, label, say }]; need: how many (all of them) */
    /* ---------------------------------------------------------------- */
    function lensFind(spec, x, y, got) {
      var best = null, bd = 1e9;
      arr(spec.finds).forEach(function (f) { if (got && got[f.id]) return; var d = Math.sqrt((f.x - x) * (f.x - x) + (f.y - y) * (f.y - y)); if (d <= (f.r || 14) && d < bd) { bd = d; best = f; } });
      return best;
    }
    var lensN = 0;
    Mini.add('lens', function (ctx, spec) {
      var W = spec.w || 360, H = spec.h || 240, R0 = spec.r || 44, z = spec.zoom || 1, id = 'kpml' + (++lensN), got = {}, miss = 0, dragged = false, pos = spec.at || [W / 2, H / 2];
      var need = spec.need || arr(spec.finds).length;
      ctx.noCool = true;
      var svg = svgIn(ctx, 'kpm-lens is-' + (spec.look || 'glass'), W, H,
        '<defs><clipPath id="' + id + '"><circle class="kpm-lens-clip" r="' + R0 + '"/></clipPath></defs><g class="kpm-lens-base">' + (spec.svg || '') + '</g>' +
        '<g clip-path="url(#' + id + ')"><rect class="kpm-lens-bg" width="' + W + '" height="' + H + '"/><g class="kpm-lens-in">' + (spec.under || spec.svg || '') + '</g></g>' +
        '<g class="kpm-lens-marks"></g><g class="kpm-lens-ring" tabindex="0" role="application" aria-label="The glass: arrow keys move it, Enter marks what is under it"><circle r="' + R0 + '"/><path d="M' + r1(R0 * 0.74) + ' ' + r1(R0 * 0.74) + 'L' + r1(R0 * 1.22) + ' ' + r1(R0 * 1.22) + '"/></g>', spec.title);
      var clip = svg.querySelector('.kpm-lens-clip'), inner = svg.querySelector('.kpm-lens-in'), ring = svg.querySelector('.kpm-lens-ring'), marks = svg.querySelector('.kpm-lens-marks');
      var list = ctx.body.appendChild(h('ul', 'kpm-lens-list')); list.hidden = true;
      function move(x, y) {
        pos = [clamp(x, 0, W), clamp(y, 0, H)];
        clip.setAttribute('cx', r1(pos[0])); clip.setAttribute('cy', r1(pos[1])); ring.setAttribute('transform', 'translate(' + r1(pos[0]) + ' ' + r1(pos[1]) + ')');
        inner.setAttribute('transform', z === 1 ? '' : 'translate(' + r1(pos[0] * (1 - z)) + ' ' + r1(pos[1] * (1 - z)) + ') scale(' + z + ')');
      }
      function show() {
        marks.innerHTML = arr(spec.finds).filter(function (f) { return got[f.id]; }).map(function (f) { return '<g transform="translate(' + f.x + ' ' + f.y + ')"><circle r="' + Math.max(9, (f.r || 14) * 0.8) + '"/></g>'; }).join('');
        var fs = arr(spec.finds).filter(function (f) { return got[f.id]; });
        list.hidden = !fs.length; list.innerHTML = fs.map(function (f) { return '<li><b>' + esc(f.label || '') + '</b>' + (f.say ? ' ' + esc(f.say) : '') + '</li>'; }).join('');
      }
      function mark() {
        if (ctx.locked) return;
        var f = lensFind(spec, pos[0], pos[1], got), n;
        if (!f) { miss++; ctx.sfx('tick'); if (miss % 4 === 0) ctx.fail(spec.missText || 'Nothing out of place just there.', svg.parentNode); else ctx.status(spec.missText || 'Nothing out of place just there.'); return; }
        got[f.id] = 1; miss = 0; show(); ctx.haptic(12); n = Object.keys(got).length;
        if (n >= need) { ctx.locked = true; ctx.sfx('reveal'); ctx.status(''); ctx.later(function () { ctx.locked = false; ctx.win({ found: Object.keys(got) }, spec.winSfx || 'solve'); }, still() ? 0 : 900); return; }
        ctx.sfx('reveal'); ctx.status(num(n) + ' found. ' + num(need - n) + ' to go.', 'pos');
      }
      dragger(ctx, svg, {
        down: function (e) { var p = at(svg, e), up = e.pointerType === 'touch' ? R0 * 0.55 : 0; move(p[0], p[1] - up); },
        move: function (e) { var p = at(svg, e), up = e.pointerType === 'touch' ? R0 * 0.55 : 0; move(p[0], p[1] - up); },
        up: function (e, dx, dy, mv) { dragged = mv; }
      });
      if (!still()) ctx.on(svg, 'pointermove', function (e) { if (e.pointerType === 'mouse' && !e.buttons && !ctx.locked) { var p = at(svg, e); move(p[0], p[1]); } });
      // a click marks what the mouse is on; a finger has the button, since the glass sits above it
      ctx.on(svg, 'click', function (e) { var p = at(svg, e); if (e.detail && !dragged && Math.abs(p[0] - pos[0]) < 3 && Math.abs(p[1] - pos[1]) < 3) mark(); });
      ctx.on(ring, 'keydown', function (e) {
        var k = K.arrowKey(e); if (k) { e.preventDefault(); var s = e.shiftKey ? 20 : 7; move(pos[0] + (k === 'left' ? -s : k === 'right' ? s : 0), pos[1] + (k === 'up' ? -s : k === 'down' ? s : 0)); }
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); mark(); }
      });
      ctx.btn(spec.markText || 'Mark this spot', mark, 'kpm-btn-p', ctx.footR);
      move(pos[0], pos[1]); show();
      ctx.status(spec.startText || 'Move the glass over the picture.');
      return {
        reset: function () { got = {}; miss = 0; show(); },
        reveal: function () { arr(spec.finds).forEach(function (f) { got[f.id] = 1; }); show(); var f = arr(spec.finds)[0]; if (f) move(f.x, f.y); },
        _t: { mark: function (x, y) { move(x, y); mark(); }, got: function () { return got; } }
      };
    }, { lensFind: lensFind });

    /* ---------------------------------------------------------------- */
    /* film                                                              */
    /*   w, h; frames: [svg, …] | n and frame: function (i) → svg        */
    /*   labels: [text for each frame] ; fps                             */
    /*   spots: [{ from, to, x, y, r, label, say }] (no x: the frame itself is the find) */
    /* ---------------------------------------------------------------- */
    function filmCount(spec) { return spec.n || arr(spec.frames).length; }
    function filmFind(spec, i, x, y, got) {
      var hit = null;
      arr(spec.spots).forEach(function (s, k) {
        if (hit != null || (got && got[k]) || i < s.from || i > (s.to == null ? s.from : s.to)) return;
        if (s.x == null || (x != null && Math.sqrt((s.x - x) * (s.x - x) + (s.y - y) * (s.y - y)) <= (s.r || 16))) hit = k;
      });
      return hit;
    }
    Mini.add('film', function (ctx, spec) {
      var W = spec.w || 340, H = spec.h || 210, n = filmCount(spec), cur = 0, got = {}, playT = 0, miss = 0, spots = arr(spec.spots);
      var pic = function (i) { return typeof spec.frame === 'function' ? spec.frame(i) : spec.frames[i]; };
      ctx.noCool = true;
      var svg = svgIn(ctx, 'kpm-film', W, H, '<g class="kpm-film-pic"></g><g class="kpm-film-marks"></g>', spec.title);
      var box = svg.querySelector('.kpm-film-pic'), marks = svg.querySelector('.kpm-film-marks');
      var bar = ctx.body.appendChild(h('div', 'kpm-film-bar'));
      var playB = ctx.btn(K.ICONS.play, function () { if (playT) stop(); else play(); }, 'kpm-btn-i', bar); playB.setAttribute('aria-label', 'Run it');
      var name = function (i) { return (spec.labels && spec.labels[i]) || (i + 1) + ' / ' + n; }, inp = null, lab = null, pair = [];
      // two pictures to compare: one button each; more: a slider, with what the frame is called
      if (n === 2) {
        var seg = bar.appendChild(h('div', 'kpm-seg kpm-film-pair'));
        pair = [0, 1].map(function (i) { return ctx.btn(esc(name(i)), function () { if (ctx.locked) return; stop(); go(i); ctx.sfx('page'); }, '', seg); });
      } else {
        var prevB = ctx.btn(K.ICONS.left, function () { stop(); go(cur - 1); }, 'kpm-btn-i', bar); prevB.setAttribute('aria-label', 'One frame back');
        inp = bar.appendChild(h('input', 'kpm-range')); inp.type = 'range'; inp.min = 0; inp.max = n - 1; inp.step = 1; inp.value = 0; inp.setAttribute('aria-label', 'Frame');
        var nextB = ctx.btn(K.ICONS.right, function () { stop(); go(cur + 1); }, 'kpm-btn-i', bar); nextB.setAttribute('aria-label', 'One frame on');
        // (a long caption has a line of its own, over the slider)
        lab = arr(spec.labels).some(function (x) { return String(x).length > 8; }) ? ctx.body.insertBefore(h('div', 'kpm-film-n is-line'), bar) : bar.appendChild(h('span', 'kpm-film-n'));
      }
      var list = ctx.body.appendChild(h('ul', 'kpm-lens-list')); list.hidden = true;
      function draw() {
        box.innerHTML = pic(cur) || '';
        if (inp) { inp.value = cur; lab.textContent = name(cur); inp.setAttribute('aria-valuetext', name(cur)); }
        pair.forEach(function (b, i) { b.setAttribute('aria-pressed', i === cur); });
        marks.innerHTML = spots.map(function (s, k) { return got[k] && s.x != null && cur >= s.from && cur <= (s.to == null ? s.from : s.to) ? '<circle cx="' + s.x + '" cy="' + s.y + '" r="' + (s.r || 16) + '"/>' : ''; }).join('');
        var gs = spots.filter(function (s, k) { return got[k]; }); list.hidden = !gs.length;
        list.innerHTML = gs.map(function (s) { return '<li><b>' + esc(s.label || '') + '</b>' + (s.say ? ' ' + esc(s.say) : '') + '</li>'; }).join('');
      }
      function go(i, wrap) { cur = wrap ? mod(i, n) : clamp(i, 0, n - 1); draw(); }
      function stop() { if (playT) { ctx.cancel(playT); playT = 0; } playB.classList.remove('is-on'); }
      function play() { playB.classList.add('is-on'); (function tick() { playT = ctx.later(function () { go(cur + 1, true); tick(); }, 1000 / (spec.fps || 5)); })(); }
      function mark(x, y) {
        if (ctx.locked) return; stop();
        var k = filmFind(spec, cur, x, y, got);
        if (k == null) { miss++; ctx.sfx('tick'); if (miss % 4 === 0) ctx.fail(spec.missText || 'Nothing wrong there, in this frame.', svg.parentNode); else ctx.status(spec.missText || 'Nothing wrong there, in this frame.'); return; }
        got[k] = 1; miss = 0; ctx.sfx('reveal'); ctx.haptic(12); draw();
        var left = spots.length - Object.keys(got).length;
        if (!left) { ctx.locked = true; ctx.status(''); ctx.later(function () { ctx.locked = false; ctx.win({ frame: cur }, spec.winSfx || 'solve'); }, still() ? 0 : 900); }
        else ctx.status(num(left) + ' more to find.', 'pos');
      }
      ctx.on(svg, 'click', function (e) { var p = at(svg, e); mark(p[0], p[1]); });
      if (inp) ctx.on(inp, 'input', function () { if (ctx.locked) return; stop(); go(+inp.value); ctx.sfx('page'); });
      if (spots.some(function (s) { return s.x == null; })) ctx.btn(spec.markText || 'It’s this frame', function () { mark(null, null); }, 'kpm-btn-p', ctx.footR);
      draw();
      ctx.status(spec.startText || 'Run it, stop it, and tap what is wrong.');
      return {
        reset: function () { stop(); got = {}; cur = 0; miss = 0; draw(); },
        reveal: function () { stop(); spots.forEach(function (_, k) { got[k] = 1; }); if (spots[0]) cur = spots[0].from; draw(); },
        _t: { go: go, mark: mark, cur: function () { return cur; } }
      };
    }, { filmCount: filmCount, filmFind: filmFind });

    /* ---------------------------------------------------------------- */
    /* overlay                                                           */
    /*   w, h; base: svg; top: svg (the tracing, drawn as it lies when right) */
    /*   start: { x, y, r } how far off it starts; tol: { d, r }; turn: false to only slide; reveal: svg */
    /* ---------------------------------------------------------------- */
    function overlayOff(spec, p) { var t = spec.tol || {}, d = Math.sqrt(p.x * p.x + p.y * p.y), a = Math.abs(K.angDiff(p.r || 0, 0)); return { d: d, r: a, ok: d <= (t.d || 7) && a <= (t.r || 5) }; }
    Mini.add('overlay', function (ctx, spec) {
      var W = spec.w || 340, H = spec.h || 260, S0 = spec.start || { x: 60, y: -30, r: 40 }, p = { x: S0.x, y: S0.y, r: S0.r || 0 }, turn = spec.turn !== false, held = null;
      var cx = spec.cx || W / 2, cy = spec.cy || H / 2, RH = Math.min(W, H) * 0.42;
      var svg = svgIn(ctx, 'kpm-over', W, H, '<g class="kpm-over-base">' + (spec.base || '') + '</g><g class="kpm-over-show">' + (spec.reveal || '') + '</g><g class="kpm-over-top"><rect class="kpm-over-sheet" x="' + r1(W * 0.06) + '" y="' + r1(H * 0.06) + '" width="' + r1(W * 0.88) + '" height="' + r1(H * 0.88) + '" rx="4"/>' + (spec.top || '') +
        (turn ? '<g class="kpm-over-turn" transform="translate(' + cx + ' ' + r1(cy - RH) + ')"><circle r="16" fill="transparent"/><circle r="10"/><path d="M-4.4 1.6a4.8 4.8 0 1 1 4.4 3.2M-4.4 1.6l-1.6-3M-4.4 1.6l3.2-.6"/></g>' : '') + '</g>', spec.title);
      var top = svg.querySelector('.kpm-over-top');
      svg.setAttribute('tabindex', '0');
      function draw() { top.setAttribute('transform', 'translate(' + r1(p.x) + ' ' + r1(p.y) + ') rotate(' + r1(p.r) + ' ' + cx + ' ' + cy + ')'); }
      function test() {
        if (ctx.locked || !overlayOff(spec, p).ok) return false;
        p = { x: 0, y: 0, r: 0 }; ctx.locked = true; svg.classList.add('is-right'); draw(); ctx.sfx('lock'); ctx.haptic(18); ctx.status('');
        ctx.later(function () { ctx.locked = false; ctx.win(null, spec.winSfx || 'reveal'); }, still() ? 0 : 800); return true;
      }
      dragger(ctx, svg, {
        down: function (e) { var q = at(svg, e), t = e.target.closest ? e.target.closest('.kpm-over-turn') : null; held = { t: !!t, x: p.x, y: p.y, r: p.r, q: q, a: Math.atan2(q[1] - cy - p.y, q[0] - cx - p.x) }; svg.classList.add('is-held'); },
        move: function (e) {
          if (!held) return; var q = at(svg, e);
          if (held.t) p.r = K.angDiff(held.r + (Math.atan2(q[1] - cy - p.y, q[0] - cx - p.x) - held.a) * 180 / Math.PI, 0);
          else { p.x = clamp(held.x + q[0] - held.q[0], -W * 0.8, W * 0.8); p.y = clamp(held.y + q[1] - held.q[1], -H * 0.8, H * 0.8); }
          draw();
        },
        up: function () { held = null; svg.classList.remove('is-held'); if (!test()) ctx.sfx('page'); }
      });
      ctx.on(svg, 'keydown', function (e) {
        var k = K.arrowKey(e); if (!k || ctx.locked) return; e.preventDefault();
        if (e.shiftKey && turn) p.r = K.angDiff(p.r + (k === 'left' || k === 'up' ? -3 : 3), 0); else { p.x += k === 'left' ? -4 : k === 'right' ? 4 : 0; p.y += k === 'up' ? -4 : k === 'down' ? 4 : 0; }
        draw(); test();
      });
      if (turn) [[K.ICONS.ccw, -5, 'Turn it left'], [K.ICONS.cw, 5, 'Turn it right']].forEach(function (b) { ctx.btn(b[0], function () { p.r = K.angDiff(p.r + b[1], 0); ctx.sfx('tick'); draw(); test(); }, 'kpm-btn-i', ctx.footL).setAttribute('aria-label', b[2]); });
      draw();
      ctx.status(spec.startText || (turn ? 'Drag the tracing to slide it. Its handle turns it.' : 'Drag the tracing until it fits.'));
      return {
        reset: function () { p = { x: S0.x, y: S0.y, r: S0.r || 0 }; svg.classList.remove('is-right'); draw(); },
        reveal: function () { p = { x: 0, y: 0, r: 0 }; svg.classList.add('is-right'); draw(); },
        _t: { set: function (q) { p = { x: q.x, y: q.y, r: q.r || 0 }; draw(); return test(); } }
      };
    }, { overlayOff: overlayOff });

    /* ---------------------------------------------------------------- */
    /* stars                                                             */
    /*   w, h; dots: [[x, y, n, label]] (n: how many lines meet there)   */
    /*   lines: [[a, b]] the figure (when it must be that one); without it, any figure with the right */
    /*   counts, in one piece, no line crossing another; reach: the longest a line may be;          */
    /*   svg: a backdrop; reveal: what it turns out to be               */
    /* ---------------------------------------------------------------- */
    var ek = function (a, b) { return Math.min(a, b) + '-' + Math.max(a, b); };
    // may these two be joined: near enough, and with no other star on the way
    function starsJoin(spec, a, b) {
      var D = spec.dots, dx = D[b][0] - D[a][0], dy = D[b][1] - D[a][1], L = Math.sqrt(dx * dx + dy * dy);
      if (a === b || (spec.reach && L > spec.reach)) return false;
      return D.every(function (d, i) {
        if (i === a || i === b) return true;
        var t = ((d[0] - D[a][0]) * dx + (d[1] - D[a][1]) * dy) / (L * L); if (t <= 0 || t >= 1) return true;
        var px = d[0] - D[a][0] - t * dx, py = d[1] - D[a][1] - t * dy; return Math.sqrt(px * px + py * py) > 6;
      });
    }
    function starsCheck(spec, edges) {   // edges: { 'a-b': 1 }
      var D = spec.dots, list = Object.keys(edges).filter(function (k) { return edges[k]; }).map(function (k) { return k.split('-').map(Number); }), deg = D.map(function () { return 0; });
      list.forEach(function (e) { deg[e[0]]++; deg[e[1]]++; });
      if (spec.lines) {
        var want = {}, right = 0; spec.lines.forEach(function (e) { want[ek(e[0], e[1])] = 1; });
        list.forEach(function (e) { if (want[ek(e[0], e[1])]) right++; });
        return { deg: deg, cross: [], ok: right === spec.lines.length && list.length === right, right: right, extra: list.length - right };
      }
      var cross = [];
      list.forEach(function (a, i) { list.slice(i + 1).forEach(function (b) { if (a[0] === b[0] || a[0] === b[1] || a[1] === b[0] || a[1] === b[1]) return; if (Mini._pure.segCross(D[a[0]], D[a[1]], D[b[0]], D[b[1]])) cross.push([ek(a[0], a[1]), ek(b[0], b[1])]); }); });
      var full = D.every(function (d, i) { return d[2] == null || deg[i] === d[2]; }), seen = {}, q = [0]; seen[0] = 1;
      while (q.length) { var x = q.shift(); list.forEach(function (e) { var o = e[0] === x ? e[1] : e[1] === x ? e[0] : null; if (o != null && !seen[o]) { seen[o] = 1; q.push(o); } }); }
      var whole = D.every(function (d, i) { return d[2] === 0 || seen[i]; });
      return { deg: deg, cross: cross, whole: whole, full: full, ok: full && whole && !cross.length };
    }
    // how many figures the counts allow (stops at `most`), and the first of them
    function starsSolve(spec, most) {
      var D = spec.dots, n = D.length, pairs = [], sols = [];
      for (var a = 0; a < n; a++) for (var b = a + 1; b < n; b++) if (starsJoin(spec, a, b)) pairs.push([a, b]);
      var need = D.map(function (d) { return d[2] || 0; }), on = [];
      (function rec(i) {
        if (sols.length >= (most || 2)) return;
        if (need.every(function (x) { return !x; })) { var e = {}; on.forEach(function (p) { e[ek(p[0], p[1])] = 1; }); if (starsCheck({ dots: D }, e).ok) sols.push(e); return; }
        if (i >= pairs.length) return;
        var p = pairs[i], later = pairs.slice(i);
        for (var k = 0; k < n; k++) if (need[k] > later.filter(function (x) { return x[0] === k || x[1] === k; }).length) return;
        if (need[p[0]] > 0 && need[p[1]] > 0 && !on.some(function (o) { return o[0] !== p[0] && o[0] !== p[1] && o[1] !== p[0] && o[1] !== p[1] && Mini._pure.segCross(D[o[0]], D[o[1]], D[p[0]], D[p[1]]); })) {
          need[p[0]]--; need[p[1]]--; on.push(p); rec(i + 1); on.pop(); need[p[0]]++; need[p[1]]++;
        }
        rec(i + 1);
      })(0);
      return sols;
    }
    Mini.add('stars', function (ctx, spec) {
      var W = spec.w || 340, H = spec.h || 260, D = spec.dots, edges = {}, sel = null, held = null;
      var svg = svgIn(ctx, 'kpm-stars', W, H, '<g class="kpm-stars-back">' + (spec.svg || '') + '</g><g class="kpm-stars-show">' + (spec.reveal || '') + '</g><g class="kpm-stars-lines"></g><line class="kpm-stars-band" x1="0" y1="0" x2="0" y2="0"/>' +
        D.map(function (d, i) { return '<g class="kpm-star" data-i="' + i + '" transform="translate(' + d[0] + ' ' + d[1] + ')" tabindex="0" role="button" aria-label="' + esc((d[3] || 'Star ' + (i + 1)) + (d[2] != null ? ', ' + d[2] + ' lines' : '')) + '"><circle r="17" fill="transparent"/><path d="M0-8L2-2L8 0L2 2L0 8L-2 2L-8 0L-2-2Z"/>' + (d[2] != null ? '<text x="10" y="-7">' + d[2] + '</text>' : '') + (d[3] ? '<text class="is-name" x="0" y="20" text-anchor="middle">' + esc(d[3]) + '</text>' : '') + '</g>'; }).join(''), spec.title);
      var lines = svg.querySelector('.kpm-stars-lines'), band = svg.querySelector('.kpm-stars-band'), els = Array.prototype.slice.call(svg.querySelectorAll('.kpm-star'));
      function draw() {
        var c = starsCheck(spec, edges), bad = {}; c.cross.forEach(function (x) { bad[x[0]] = bad[x[1]] = 1; });
        lines.innerHTML = Object.keys(edges).map(function (k) { var e = k.split('-').map(Number), a = D[e[0]], b = D[e[1]], xy = 'x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '"'; return '<g data-e="' + k + '" class="' + (bad[k] ? 'is-bad' : '') + '"><line ' + xy + ' class="kpm-stars-hit"/><line ' + xy + '/></g>'; }).join('');
        els.forEach(function (g, i) { g.classList.toggle('is-sel', sel === i); g.classList.toggle('is-full', D[i][2] != null && c.deg[i] === D[i][2]); g.classList.toggle('is-over', D[i][2] != null && c.deg[i] > D[i][2]); });
        return c;
      }
      function join(a, b) {
        if (a === b) return; var k = ek(a, b);
        if (!spec.lines && !edges[k] && !starsJoin(spec, a, b)) { sel = null; draw(); ctx.sfx('tick'); ctx.status(spec.reach && Math.pow(D[a][0] - D[b][0], 2) + Math.pow(D[a][1] - D[b][1], 2) > spec.reach * spec.reach ? 'Those two are too far apart.' : 'There’s another star in the way.'); return; }
        if (edges[k]) { delete edges[k]; ctx.sfx('drop'); } else { edges[k] = 1; ctx.sfx('string'); }
        ctx.haptic(5); sel = null; var c = draw();
        if (c.ok) { ctx.locked = true; svg.classList.add('is-right'); ctx.status(''); ctx.later(function () { ctx.locked = false; ctx.win({ edges: Object.keys(edges) }, spec.winSfx || 'reveal'); }, still() ? 0 : 900); }
        else if (c.cross.length) ctx.status('Two lines cross.', 'warn');
        else if (c.full && !c.whole) ctx.status('Every count is right, but it’s in more than one piece.', 'warn');
        else ctx.status('');
      }
      var near = function (q) { var best = null, bd = 20; D.forEach(function (d, i) { var x = Math.sqrt((d[0] - q[0]) * (d[0] - q[0]) + (d[1] - q[1]) * (d[1] - q[1])); if (x < bd) { bd = x; best = i; } }); return best; };
      dragger(ctx, svg, {
        down: function (e) {
          var g = e.target.closest ? e.target.closest('.kpm-star') : null, l = e.target.closest ? e.target.closest('[data-e]') : null;
          if (!g) { if (l) { delete edges[l.getAttribute('data-e')]; ctx.sfx('drop'); draw(); ctx.status(''); } else if (sel != null) { sel = null; draw(); } return false; }
          held = +g.getAttribute('data-i');
        },
        move: function (e, dx, dy, mv) { if (held == null || !mv) return; var q = at(svg, e), n = near(q), t = n != null && n !== held ? D[n] : q; band.setAttribute('x1', D[held][0]); band.setAttribute('y1', D[held][1]); band.setAttribute('x2', r1(t[0])); band.setAttribute('y2', r1(t[1])); svg.classList.add('is-drawing'); },
        up: function (e, dx, dy, mv, cancelled) {
          var a = held; held = null; svg.classList.remove('is-drawing'); if (a == null || cancelled) return;
          if (mv) { var n = near(at(svg, e)); if (n != null) join(a, n); return; }
          if (sel == null) { sel = a; ctx.sfx('tick'); draw(); } else if (sel === a) { sel = null; draw(); } else join(sel, a);
        }
      });
      keys(ctx, svg, '.kpm-star', function (g) { var i = +g.getAttribute('data-i'); if (sel == null) { sel = i; draw(); } else join(sel, i); });
      ctx.btn('Clear', function () { edges = {}; sel = null; draw(); ctx.status(''); ctx.sfx('click'); }, '', ctx.footL);
      if (spec.lines) ctx.checkBtn('Is that it?', function () { var c = starsCheck(spec, edges); ctx.fail(c.right + ' of ' + spec.lines.length + ' lines are right' + (c.extra ? ', and ' + c.extra + ' shouldn’t be there.' : '.')); });
      draw();
      ctx.status(spec.startText || 'Drag from star to star.');
      return {
        reset: function () { edges = {}; sel = null; svg.classList.remove('is-right'); draw(); },
        reveal: function () { edges = {}; (spec.lines ? spec.lines.map(function (e) { return ek(e[0], e[1]); }) : Object.keys(starsSolve(spec, 1)[0] || {})).forEach(function (k) { edges[k] = 1; }); svg.classList.add('is-right'); draw(); },
        _t: { join: join, edges: function () { return edges; } }
      };
    }, { starsCheck: starsCheck, starsSolve: starsSolve, starsJoin: starsJoin });

    /* ---------------------------------------------------------------- */
    /* weave                                                             */
    /*   rows: ['..##.', …] ('.' blank; '#' or a letter of the palette)  */
    /*   palette: { a: '#b33' } the colors it is seen in once done; ink  */
    /* ---------------------------------------------------------------- */
    function weaveRuns(line) { var out = [], n = 0; line.forEach(function (x) { if (x) n++; else if (n) { out.push(n); n = 0; } }); if (n) out.push(n); return out.length ? out : [0]; }
    function weaveClues(rows) {
      var g = rows.map(function (r) { return r.split('').map(function (c) { return c !== '.' && c !== ' '; }); }), w = g[0].length;
      return { rows: g.map(weaveRuns), cols: Array.apply(null, Array(w)).map(function (_, c) { return weaveRuns(g.map(function (r) { return r[c]; })); }), w: w, h: g.length };
    }
    // the ways a line of n can be filled for its counts
    function weaveLines(runs, n) {
      if (runs[0] === 0) return [Array.apply(null, Array(n)).map(function () { return false; })];
      var out = [];
      (function rec(i, at0, acc) {
        if (i === runs.length) { var l = acc.slice(); while (l.length < n) l.push(false); out.push(l); return; }
        var rest = runs.slice(i).reduce(function (s, x) { return s + x + 1; }, -1);
        for (var p = at0; p + rest <= n; p++) { var l2 = acc.slice(); while (l2.length < p) l2.push(false); for (var k = 0; k < runs[i]; k++) l2.push(true); if (l2.length < n) l2.push(false); rec(i + 1, l2.length, l2); }
      })(0, 0, []);
      return out;
    }
    function weaveSolve(rows, most) {   // how many patterns the counts allow (stops at `most`)
      var c = weaveClues(rows), opts = c.rows.map(function (r) { return weaveLines(r, c.w); }), n = 0, grid = [];
      var fits = function (upto) {
        for (var x = 0; x < c.w; x++) {
          var runs = c.cols[x], k = 0, run = 0;
          for (var y = 0; y <= upto; y++) { if (grid[y][x]) { run++; if (runs[0] === 0 || k >= runs.length || run > runs[k]) return false; } else if (run) { if (run !== runs[k]) return false; k++; run = 0; } }
          if (upto === c.h - 1) { if (run) { if (run !== runs[k]) return false; k++; } if (runs[0] !== 0 && k !== runs.length) return false; }
          else { var left = runs.slice(k).reduce(function (s, q) { return s + q + 1; }, -1) - run; if (runs[0] !== 0 && k < runs.length && left > c.h - upto - 1) return false; }
        }
        return true;
      };
      (function rec(y) { if (n >= (most || 2)) return; if (y === c.h) { n++; return; } opts[y].forEach(function (l) { grid[y] = l; if (n < (most || 2) && fits(y)) rec(y + 1); }); grid.length = y; })(0);
      return n;
    }
    Mini.add('weave', function (ctx, spec) {
      var rows = spec.rows, c = weaveClues(rows), g = [], pen = 1, x, y;
      for (y = 0; y < c.h; y++) { g.push([]); for (x = 0; x < c.w; x++) g[y].push(0); }   // 0 blank, 1 filled, 2 crossed
      ctx.noCool = true;
      var wrap = ctx.body.appendChild(h('div', 'kpm-weave')), deep = Math.max.apply(null, c.cols.map(function (q) { return q.length; })), wide = Math.max.apply(null, c.rows.map(function (q) { return q.length; }));
      wrap.style.setProperty('--n', c.w); wrap.style.setProperty('--m', c.h); wrap.style.setProperty('--lab', wide); wrap.style.setProperty('--deep', deep); if (spec.ink) wrap.style.setProperty('--thread', spec.ink);
      var html = '<div class="kpm-wv-k"></div>' + c.cols.map(function (q, i) { return '<div class="kpm-wv-c" data-c="' + i + '">' + q.map(function (v) { return '<i>' + v + '</i>'; }).join('') + '</div>'; }).join('');
      for (y = 0; y < c.h; y++) { html += '<div class="kpm-wv-r" data-r="' + y + '">' + c.rows[y].map(function (v) { return '<i>' + v + '</i>'; }).join('') + '</div>'; for (x = 0; x < c.w; x++) html += '<button type="button" class="kpm-wv-x' + (x % 5 === 0 && x ? ' is-l' : '') + (y % 5 === 0 && y ? ' is-t' : '') + '" data-x="' + x + '" data-y="' + y + '" tabindex="' + (x || y ? -1 : 0) + '" aria-label="Row ' + (y + 1) + ', column ' + (x + 1) + '"></button>'; }
      wrap.innerHTML = html;
      var cells = Array.prototype.slice.call(wrap.querySelectorAll('.kpm-wv-x')), cell = function (a, b) { return cells[b * c.w + a]; };
      var same = function (a, b) { return a.length === b.length && a.every(function (v, i) { return v === b[i]; }); };
      function draw(only) {
        (only ? [only] : cells.map(function (_, i) { return [i % c.w, Math.floor(i / c.w)]; })).forEach(function (p) { var b = cell(p[0], p[1]), v = g[p[1]][p[0]]; b.classList.toggle('is-on', v === 1); b.classList.toggle('is-x', v === 2); b.setAttribute('aria-pressed', v === 1 ? 'true' : 'false'); });
        var ok = true, i, line;
        for (i = 0; i < c.h; i++) { line = same(weaveRuns(g[i].map(function (v) { return v === 1; })), c.rows[i]); ok = ok && line; wrap.querySelector('[data-r="' + i + '"]').classList.toggle('is-done', line); }
        for (i = 0; i < c.w; i++) { line = same(weaveRuns(g.map(function (r) { return r[i] === 1; })), c.cols[i]); ok = ok && line; wrap.querySelector('[data-c="' + i + '"]').classList.toggle('is-done', line); }
        return ok;
      }
      function color() { if (!spec.palette) return; rows.forEach(function (r, b) { r.split('').forEach(function (ch, a) { cell(a, b).style.setProperty('--w', spec.palette[ch] || 'transparent'); }); }); wrap.classList.add('is-seen'); }
      function set(a, b, v) {
        if (g[b][a] === v) return; g[b][a] = v; ctx.sfx('tick');
        if (draw([a, b])) { ctx.locked = true; paint = null; color(); ctx.later(function () { ctx.locked = false; ctx.win(null, spec.winSfx || 'reveal'); }, still() ? 0 : 700); }
      }
      var paint = null, last = null;
      dragger(ctx, wrap, {
        down: function (e) { var b = e.target.closest ? e.target.closest('.kpm-wv-x') : null; if (!b) return false; var a = +b.getAttribute('data-x'), d = +b.getAttribute('data-y'); paint = g[d][a] === pen ? 0 : pen; last = [a, d]; set(a, d, paint); },
        move: function (e) {
          if (paint == null) return;
          var u = document.elementFromPoint(e.clientX, e.clientY), b = u && u.closest ? u.closest('.kpm-wv-x') : null; if (!b || !wrap.contains(b)) return;
          // a quick hand skips squares: fill in the ones on the way
          var to = [+b.getAttribute('data-x'), +b.getAttribute('data-y')], n = Math.max(Math.abs(to[0] - last[0]), Math.abs(to[1] - last[1])), from = last; last = to;
          for (var i = 1; i <= n && paint != null; i++) { var a = Math.round(from[0] + (to[0] - from[0]) * i / n), d = Math.round(from[1] + (to[1] - from[1]) * i / n); if (paint === 0 ? g[d][a] === pen : g[d][a] === 0) set(a, d, paint); }
        },
        up: function () { paint = null; }
      });
      ctx.on(wrap, 'keydown', function (e) {
        var b = e.target.closest ? e.target.closest('.kpm-wv-x') : null, k = K.arrowKey(e); if (!b || ctx.locked) return;
        var a = +b.getAttribute('data-x'), d = +b.getAttribute('data-y');
        if (k) { e.preventDefault(); a = clamp(a + (k === 'left' ? -1 : k === 'right' ? 1 : 0), 0, c.w - 1); d = clamp(d + (k === 'up' ? -1 : k === 'down' ? 1 : 0), 0, c.h - 1); cells.forEach(function (q) { q.tabIndex = -1; }); cell(a, d).tabIndex = 0; cell(a, d).focus(); }
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set(a, d, g[d][a] === pen ? 0 : pen); }
        else if (e.key === 'x') set(a, d, g[d][a] === 2 ? 0 : 2);
      });
      var seg = ctx.footL.appendChild(h('div', 'kpm-seg')), segs = [[1, 'Fill'], [2, 'Rule out']].map(function (q) { return ctx.btn(q[1], function () { pen = q[0]; segs.forEach(function (b, i) { b.setAttribute('aria-pressed', (i + 1 === pen) ? 'true' : 'false'); }); ctx.sfx('tick'); }, 'kpm-btn-sm', seg); });
      segs[0].setAttribute('aria-pressed', 'true'); segs[1].setAttribute('aria-pressed', 'false');
      ctx.btn('Clear', function () { g = g.map(function (r) { return r.map(function () { return 0; }); }); draw(); ctx.sfx('click'); }, 'kpm-btn-sm', ctx.footR);
      draw();
      ctx.status(spec.startText || '');
      return {
        reset: function () { g = g.map(function (r) { return r.map(function () { return 0; }); }); wrap.classList.remove('is-seen'); draw(); },
        reveal: function () { g = rows.map(function (r) { return r.split('').map(function (ch) { return ch !== '.' && ch !== ' ' ? 1 : 0; }); }); draw(); color(); },
        _t: { set: set, grid: function () { return g; } }
      };
    }, { weaveClues: weaveClues, weaveSolve: weaveSolve, weaveRuns: weaveRuns });

    /* ---------------------------------------------------------------- */
    /* alibi                                                             */
    /*   who: [{ id, name, face (svg) }], when: [{ id, name }], where: [{ id, name, short }] */
    /*   notes: [{ text, is: rule, by, if, who (one of the people: said by them) }]; given: { 'who@when': where }; */
    /*   answer: { 'who@when': where }; liar: true (one of the speakers lies about everything, the others about nothing) */
    /* A rule: [kind, …] (see alibiTest). Each note says as you go whether it holds, breaks or waits. */
    /* It is done when every square is filled and every note holds.      */
    /* ---------------------------------------------------------------- */
    var PEN_IC = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1.2-4.6L16.4 4.2a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L8.6 18.8z"/></svg>';
    // rule kinds, over a grid { 'who@when': where }: 1 it holds, -1 it is broken, 0 not settled yet
    //   at who when where | not who when where | with a b when | apart a b when | alone who when
    //   empty where when | only who when where (there, and nobody else) | count where when n
    //   never who where | once who where | stay who when when | moved who when when | meet a b | nomeet a b
    //   before who where where | all [rule, …] | any [rule, …] | none [rule, …]
    function alibiTest(spec, r, g) {
      var W = spec.who.map(function (x) { return x.id || x; }), T = spec.when.map(function (x) { return x.id || x; }), k = r[0];
      var v = function (a, t) { return g[a + '@' + t]; };
      var tri = function (yes, no) { return yes ? 1 : no ? -1 : 0; };
      if (k === 'at') return tri(v(r[1], r[2]) === r[3], v(r[1], r[2]) && v(r[1], r[2]) !== r[3]);
      if (k === 'not') return -alibiTest(spec, ['at', r[1], r[2], r[3]], g);
      if (k === 'with') return tri(v(r[1], r[3]) && v(r[1], r[3]) === v(r[2], r[3]), v(r[1], r[3]) && v(r[2], r[3]) && v(r[1], r[3]) !== v(r[2], r[3]));
      if (k === 'apart') return -alibiTest(spec, ['with', r[1], r[2], r[3]], g);
      if (k === 'alone') { var me = v(r[1], r[2]), rest = W.filter(function (a) { return a !== r[1]; }); return tri(me && rest.every(function (a) { return v(a, r[2]) && v(a, r[2]) !== me; }), me && rest.some(function (a) { return v(a, r[2]) === me; })); }
      if (k === 'only') { var a1 = alibiTest(spec, ['at', r[1], r[2], r[3]], g), a2 = alibiTest(spec, ['alone', r[1], r[2]], g); return Math.min(a1, a2) < 0 ? -1 : Math.min(a1, a2); }
      if (k === 'count' || k === 'empty') {
        var n = k === 'empty' ? 0 : r[3], here = W.filter(function (a) { return v(a, r[2]) === r[1]; }).length, open = W.filter(function (a) { return !v(a, r[2]); }).length;
        return tri(here === n && !open, here > n || here + open < n);
      }
      if (k === 'never') return tri(T.every(function (t) { return v(r[1], t) && v(r[1], t) !== r[2]; }), T.some(function (t) { return v(r[1], t) === r[2]; }));
      if (k === 'once') return -alibiTest(spec, ['never', r[1], r[2]], g);
      if (k === 'stay') return tri(v(r[1], r[2]) && v(r[1], r[2]) === v(r[1], r[3]), v(r[1], r[2]) && v(r[1], r[3]) && v(r[1], r[2]) !== v(r[1], r[3]));
      if (k === 'moved') return -alibiTest(spec, ['stay', r[1], r[2], r[3]], g);
      if (k === 'meet') return tri(T.some(function (t) { return alibiTest(spec, ['with', r[1], r[2], t], g) > 0; }), T.every(function (t) { return alibiTest(spec, ['with', r[1], r[2], t], g) < 0; }));
      if (k === 'nomeet') return -alibiTest(spec, ['meet', r[1], r[2]], g);
      if (k === 'before') { var full = T.every(function (t) { return v(r[1], t); }), i = T.map(function (t) { return v(r[1], t); }), a = i.indexOf(r[2]), b = i.lastIndexOf(r[3]); return tri(full && a >= 0 && b > a, full && !(a >= 0 && b > a)); }
      if (k === 'any') { var xs = r[1].map(function (q) { return alibiTest(spec, q, g); }); return tri(xs.some(function (q) { return q > 0; }), xs.every(function (q) { return q < 0; })); }
      if (k === 'none') return -alibiTest(spec, ['any', r[1]], g);
      if (k === 'all') { var ys = r[1].map(function (q) { return alibiTest(spec, q, g); }); return tri(ys.every(function (q) { return q > 0; }), ys.some(function (q) { return q < 0; })); }
      return 0;
    }
    // the squares a rule speaks of: { 'who@when': 1 }
    function alibiAbout(spec, r) {
      var W = spec.who.map(function (x) { return x.id || x; }), T = spec.when.map(function (x) { return x.id || x; }), k = r[0], o = {};
      var row = function (a) { T.forEach(function (t) { o[a + '@' + t] = 1; }); }, col = function (t) { W.forEach(function (a) { o[a + '@' + t] = 1; }); };
      if (k === 'at' || k === 'not') o[r[1] + '@' + r[2]] = 1;
      else if (k === 'with' || k === 'apart') { o[r[1] + '@' + r[3]] = 1; o[r[2] + '@' + r[3]] = 1; }
      else if (k === 'alone' || k === 'only' || k === 'empty' || k === 'count') col(r[2]);
      else if (k === 'stay' || k === 'moved') { o[r[1] + '@' + r[2]] = 1; o[r[1] + '@' + r[3]] = 1; }
      else if (k === 'meet' || k === 'nomeet') { row(r[1]); row(r[2]); }
      else if (k === 'any' || k === 'none' || k === 'all') r[1].forEach(function (q) { var x = alibiAbout(spec, q); for (var i in x) o[i] = 1; });
      else row(r[1]);
      return o;
    }
    // spec.liar: who it would be, and what can't be: { liar: id | null, bad: '' | 'place' | 'mixed' | 'two' | 'none', who, by }
    function alibiLiar(spec, g) {
      var st = {}, place = null, open = false;
      arr(spec.notes).forEach(function (n) {
        if (!n.is) return;
        var r = alibiTest(spec, n.is, g); if (!r) open = true;
        if (!n.who) { if (r < 0) place = n; return; }
        var s = st[n.who] = st[n.who] || [0, 0]; if (r) s[r > 0 ? 0 : 1]++;
      });
      var ids = Object.keys(st), mixed = ids.filter(function (w) { return st[w][0] && st[w][1]; }), liars = ids.filter(function (w) { return st[w][1] && !st[w][0]; });
      if (place) return { liar: null, bad: 'place', by: place.by || '' };
      if (mixed.length) return { liar: null, bad: 'mixed', who: mixed[0] };
      if (liars.length > 1) return { liar: null, bad: 'two' };
      if (!liars.length && !open) return { liar: null, bad: 'none' };
      return { liar: liars[0] || null, bad: '' };
    }
    // every full grid under which all the notes hold (stops at `most`); rules: other rules than the notes'
    function alibiSolve(spec, most, rules) {
      if (spec.liar && !rules) {
        var found = [], ns = arr(spec.notes).filter(function (n) { return n.is; }), sp = [];
        ns.forEach(function (n) { if (n.who && sp.indexOf(n.who) < 0) sp.push(n.who); });
        sp.forEach(function (w) { if (found.length < (most || 2)) found = found.concat(alibiSolve(spec, (most || 2) - found.length, ns.map(function (n) { return n.who === w ? ['none', [n.is]] : n.is; }))); });
        return found;
      }
      var W = spec.who.map(function (x) { return x.id || x; }), T = spec.when.map(function (x) { return x.id || x; }), P = spec.where.map(function (x) { return x.id || x; });
      var R = rules || arr(spec.notes).filter(function (n) { return n.is; }).map(function (n) { return n.is; }), given = spec.given || {}, slots = [], out = [], g = {};
      T.forEach(function (t) { W.forEach(function (a) { var k = a + '@' + t; if (given[k]) g[k] = given[k]; else slots.push(k); }); });
      // the squares the notes speak of most come first
      var weight = function (k) { var p = k.split('@'); return -R.reduce(function (s, r) { var j = JSON.stringify(r); return s + (j.indexOf('"' + p[0] + '"') >= 0 ? 1 : 0) + (j.indexOf('"' + p[1] + '"') >= 0 ? 1 : 0); }, 0); };
      slots.sort(function (a, b) { return weight(a) - weight(b); });
      (function rec(i) {
        if (out.length >= (most || 2)) return;
        if (i === slots.length) { if (R.every(function (r) { return alibiTest(spec, r, g) > 0; })) { var c = {}; for (var k in g) c[k] = g[k]; out.push(c); } return; }
        P.forEach(function (p) { if (out.length >= (most || 2)) return; g[slots[i]] = p; if (R.every(function (r) { return alibiTest(spec, r, g) >= 0; })) rec(i + 1); delete g[slots[i]]; });
      })(0);
      return out;
    }
    Mini.add('alibi', function (ctx, spec) {
      var W = spec.who, T = spec.when, P = spec.where, given = spec.given || {}, g = {}, no = {}, sel = null, pen = false, notes = arr(spec.notes);
      var key = function (a, t) { return a.id + '@' + t.id; }, short = function (n) { return n.split(' ').length > 2 ? n.split(' ').slice(-2).join(' ') : n; };
      for (var gk in given) g[gk] = given[gk];
      ctx.noCool = true;
      var hue = {}, name = {}; P.forEach(function (p, i) { hue[p.id] = i % 8; }); W.forEach(function (a) { name[a.id] = a.name; });
      var item = function (n) { return '<li data-n="' + notes.indexOf(n) + '" tabindex="0"><i aria-hidden="true"></i><span>' + (n.by && !n.who ? '<b>' + esc(n.by) + '</b> ' : '') + esc(n.text) + '</span></li>'; };
      // what one person says stands together, under their face; what nobody in the grid says stands by itself
      var says = notes.some(function (n) { return n.who; }), list = function (l) { return l.length ? '<ul class="kpm-al-notes">' + l.map(item).join('') + '</ul>' : ''; };
      var wrap = ctx.body.appendChild(h('div', 'kpm-alibi' + (says ? ' is-says' : ''))); wrap.style.setProperty('--cols', T.length);
      wrap.innerHTML = '<div class="kpm-al-top"><div class="kpm-al-grid"><span></span>' + T.map(function (t) { return '<span class="kpm-ml">' + esc(t.name) + '</span>'; }).join('') +
        W.map(function (a) { return '<span class="kpm-al-who" data-who="' + esc(a.id) + '">' + (a.face ? '<i>' + a.face + '</i>' : '') + '<b>' + esc(a.short || short(a.name)) + '</b></span>' + T.map(function (t) { return '<button type="button" class="kpm-al-x' + (given[key(a, t)] ? ' is-given' : '') + '" data-k="' + esc(key(a, t)) + '" aria-label="' + esc(a.name + ', ' + t.name) + '"></button>'; }).join(''); }).join('') + '</div>' +
        '<div class="kpm-al-pick" role="group" aria-label="Places">' + P.map(function (p) { return '<button type="button" class="kpm-al-p" data-p="' + esc(p.id) + '" data-h="' + hue[p.id] + '">' + esc(p.name) + '</button>'; }).join('') +
        '<button type="button" class="kpm-al-pen" aria-pressed="false">' + PEN_IC + '<span>Rule out</span></button></div></div>' +
        (says ? '<div class="kpm-al-says">' + W.map(function (a) { var l = notes.filter(function (n) { return n.who === a.id; }); return l.length ? '<div class="kpm-al-say" data-who="' + esc(a.id) + '">' + (a.face ? '<i class="kpm-al-face">' + a.face + '</i>' : '') + '<div><b>' + esc(a.name) + '</b>' + list(l) + '</div></div>' : ''; }).join('') + list(notes.filter(function (n) { return !n.who; })) + '</div>' : list(notes));
      var cells = Array.prototype.slice.call(wrap.querySelectorAll('.kpm-al-x')), pick = wrap.querySelector('.kpm-al-pick'), penB = wrap.querySelector('.kpm-al-pen');
      var nameOf = function (id) { var p = P.filter(function (q) { return q.id === id; })[0]; return p ? p.short || p.name : ''; };
      function dots(k) { var x = no[k]; return x && Object.keys(x).length ? '<span class="kpm-al-dots">' + P.map(function (p) { return '<i data-h="' + hue[p.id] + '"' + (x[p.id] ? ' class="is-out"' : '') + '></i>'; }).join('') + '</span>' : ''; }
      function draw() {
        cells.forEach(function (b) { var k = b.getAttribute('data-k'), v = g[k]; if (v) b.textContent = nameOf(v); else b.innerHTML = dots(k); b.classList.toggle('is-long', !!v && nameOf(v).split(' ').some(function (w) { return w.length > 8; })); b.setAttribute('data-h', v ? hue[v] : ''); b.classList.toggle('is-sel', sel === k); b.classList.toggle('is-full', !!v); });
        pick.classList.toggle('is-on', !!sel); pick.classList.toggle('is-pen', pen); penB.setAttribute('aria-pressed', pen);
        Array.prototype.forEach.call(pick.querySelectorAll('.kpm-al-p'), function (b) { var p = b.getAttribute('data-p'); b.classList.toggle('is-now', !!sel && g[sel] === p); b.classList.toggle('is-out', !!(sel && no[sel] && no[sel][p])); });
        var bad = 0, open = 0;
        Array.prototype.forEach.call(wrap.querySelectorAll('.kpm-al-notes li'), function (li) { var n = notes[+li.getAttribute('data-n')], r = n.is ? alibiTest(spec, n.is, g) : 0; if (n.is) { if (r < 0) bad++; else if (!r) open++; } li.className = r > 0 ? 'is-ok' : r < 0 ? 'is-no' : n.is ? '' : 'is-plain'; });
        var lie = spec.liar ? alibiLiar(spec, g) : null;
        if (lie) Array.prototype.forEach.call(wrap.querySelectorAll('[data-who]'), function (d) { d.classList.toggle('is-liar', lie.liar === d.getAttribute('data-who')); });
        return { full: cells.every(function (b) { return g[b.getAttribute('data-k')]; }), bad: bad, open: open, lie: lie };
      }
      function told(s) {
        if (!s.lie) return s.bad ? [num(s.bad) + (s.bad === 1 ? ' statement doesn’t' : ' statements don’t') + ' fit.', 'warn'] : [''];
        var l = s.lie;
        return l.bad === 'place' ? ['That can’t be: ' + (l.by || 'the place itself') + ' doesn’t lie.', 'warn'] : l.bad === 'mixed' ? [name[l.who] + ' lies about everything, or about nothing.', 'warn'] : l.bad === 'two' ? ['Only one of them lies.', 'warn'] : l.bad === 'none' ? ['Somebody has to be lying.', 'warn'] : [l.liar ? 'Then it’s ' + name[l.liar] + ' who lies.' : ''];
      }
      function put(k, p) {
        if (given[k]) return;
        changed();
        if (pen && p != null && !g[k]) { var x = no[k] = no[k] || {}; if (x[p]) delete x[p]; else x[p] = 1; ctx.sfx('tick'); ctx.haptic(4); draw(); return; }
        if (g[k] === p || p == null) delete g[k]; else g[k] = p;
        ctx.sfx(g[k] ? 'pin' : 'drop'); ctx.haptic(5);
        if (g[k] && !pen) { var i = cells.map(function (b) { return b.getAttribute('data-k'); }).indexOf(k), n = null; for (var q = 1; q < cells.length; q++) { var kk = cells[(i + q) % cells.length].getAttribute('data-k'); if (!g[kk]) { n = kk; break; } } sel = n; }
        var s = draw(), t = told(s);
        if (sel) ctx.show(cells.filter(function (b) { return b.getAttribute('data-k') === sel; })[0], [pick]);
        if (s.full && (s.lie ? !s.lie.bad && s.lie.liar : !s.bad)) { ctx.locked = true; sel = null; draw(); ctx.later(function () { ctx.locked = false; ctx.win({ grid: g }, spec.winSfx || 'reveal'); }, still() ? 0 : 700); }
        else ctx.status(t[0], t[1] || '');
      }
      // a statement shows which squares it speaks of
      var litT = 0;
      function light(n) {
        var on = n && n.is ? alibiAbout(spec, n.is) : {};
        cells.forEach(function (b) { b.classList.toggle('is-lit', !!on[b.getAttribute('data-k')]); });
        clearTimeout(litT); if (n) litT = setTimeout(function () { light(null); }, 2200);
      }
      ctx.on(wrap, 'click', function (e) {
        if (ctx.locked) return;
        var x = e.target.closest('.kpm-al-x'), p = e.target.closest('.kpm-al-p'), li = e.target.closest('.kpm-al-notes li');
        if (x) { var k = x.getAttribute('data-k'); if (given[k]) { ctx.status('That much is certain.'); return; } sel = sel === k ? null : k; ctx.sfx('tick'); draw(); }
        if (p) { if (!sel) { ctx.status('Tap a square first.'); return; } put(sel, p.getAttribute('data-p')); }
        if (e.target.closest('.kpm-al-pen')) { pen = !pen; ctx.sfx('click'); draw(); ctx.status(pen ? 'Strike out the places it can’t have been.' : ''); }
        if (li) light(notes[+li.getAttribute('data-n')]);
      });
      ctx.on(wrap, 'keydown', function (e) { var li = e.target.closest('.kpm-al-notes li'); if (li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); light(notes[+li.getAttribute('data-n')]); } });
      function first() { return cells.map(function (b) { return b.getAttribute('data-k'); }).filter(function (k) { return !g[k]; })[0] || null; }   // the first square is ready: a place can be tapped at once
      function clear() { g = {}; no = {}; for (var q in given) g[q] = given[q]; sel = first(); draw(); }
      var changed = ctx.clearBtn(function () { return Object.keys(g).length > Object.keys(given).length || Object.keys(no).length ? [g, no] : null; }, function (was) { g = was[0]; no = was[1]; sel = first(); draw(); }, clear);
      ctx.pin(wrap.querySelector('.kpm-al-top'));
      sel = first();
      draw();
      ctx.status(spec.startText || 'Tap a square, then a place.');
      return {
        reset: function () { changed(); clear(); },
        reveal: function () { var a = spec.answer || alibiSolve(spec, 1)[0] || {}; for (var q in a) g[q] = a[q]; sel = null; pen = false; draw(); },
        destroy: function () { clearTimeout(litT); },
        _t: { put: put, grid: function () { return g; }, pen: function (v) { pen = v; } }
      };
    }, { alibiTest: alibiTest, alibiSolve: alibiSolve, alibiAbout: alibiAbout, alibiLiar: alibiLiar });
  }

  // ------------------------------------------------------------------ brain teasers
  function GAMES3(Mini, K, U) {
    var h = K.h, esc = K.esc, clamp = K.clamp, dragger = K.dragger, arr = U.arr, r1 = U.r1, still = U.still, num = U.num, at = U.at, svgIn = U.svgIn, keys = U.keys;
    var soon = function (ctx, fn, ms) { ctx.locked = true; ctx.later(function () { ctx.locked = false; fn(); }, still() ? 0 : ms || 600); };

    /* ---------------------------------------------------------------- */
    /* answer: one question, one answer                                  */
    /*   svg, w, h: a picture over it (none is fine); ask: the question in a few words */
    /*   type: 'number'  answer: 14, unit: 'steps', max: 999 (how long a number can be), neg: true */
    /*         'choice'  options: [{ id, label, svg (64 × 48) }], answer: 'b', cols: 2 (short ones, side by side) */
    /*         'spot'    spots: [{ id, x, y, r, label }] on the picture, answer: 'id' */
    /*         'word'    answer: 'candle' (or several that will do), letters: 'xyz' more letters to pick from */
    /*   near: { '12': 'what to say to that wrong answer' }              */
    /* ---------------------------------------------------------------- */
    function answerRight(spec, a) {
      var norm = function (x) { return String(x).toLowerCase().replace(/[^a-z0-9.-]/g, ''); };
      return arr(spec.answer).some(function (r) { return spec.type === 'number' ? +r === +a && String(a) !== '' : norm(r) === norm(a); });
    }
    // how many figures there is room for: what `max` (the largest number that makes sense) takes, and never fewer than the answer
    function answerMost(spec) { return Math.max.apply(null, [String(spec.max || 999).length + (spec.dot ? 2 : 0)].concat(arr(spec.answer).map(function (a) { return String(a).replace(/\D/g, '').length; }))); }
    Mini.add('answer', function (ctx, spec) {
      var type = spec.type || (spec.options ? 'choice' : spec.spots ? 'spot' : typeof spec.answer === 'number' ? 'number' : 'word');
      var wrap = ctx.body.appendChild(h('div', 'kpm-ans is-' + type)), svg = null, val = type === 'number' || type === 'word' ? '' : null, tried = {};
      var W = spec.w || 340, H = spec.h || 200, ctxIn = { body: wrap };
      if (spec.svg || type === 'spot') svg = svgIn(ctxIn, 'kpm-ans-pic', W, H, (spec.svg || '') + (type === 'spot' ? spec.spots.map(function (s) { return '<circle class="kpm-ans-spot" data-s="' + esc(s.id) + '" cx="' + s.x + '" cy="' + s.y + '" r="' + (s.r || 18) + '" tabindex="0" role="button" aria-label="' + esc(s.label || s.id) + '"/>'; }).join('') : ''), spec.ask || spec.title);
      if (spec.ask) wrap.appendChild(h('div', 'kpm-ans-q', spec.ask));
      var out, pad, opts, check;
      function show() {
        if (type === 'number') { out.innerHTML = '<b>' + (val === '' ? '<i></i>' : esc(val.replace('-', '−'))) + '</b>' + (spec.unit ? '<span>' + esc(spec.unit) + '</span>' : ''); }
        if (type === 'word') Array.prototype.forEach.call(out.children, function (c, i) { c.textContent = val.charAt(i); c.classList.toggle('is-next', i === val.length); });
        if (type === 'choice') Array.prototype.forEach.call(opts.children, function (b) { var on = b.getAttribute('data-o') === val; b.setAttribute('aria-pressed', on); b.classList.toggle('is-tried', !!tried[b.getAttribute('data-o')]); });
        if (type === 'spot') Array.prototype.forEach.call(svg.querySelectorAll('.kpm-ans-spot'), function (c) { c.classList.toggle('is-on', c.getAttribute('data-s') === val); });
        if (type === 'word') Array.prototype.forEach.call(pad.children, function (b) { if (b.hasAttribute('data-i')) b.classList.toggle('is-used', used.indexOf(+b.getAttribute('data-i')) >= 0); });
        check.disabled = type === 'word' ? val.length < len : val == null || val === '' || val === '-';
      }
      var used = [], len = 0;
      if (type === 'number') {
        out = wrap.appendChild(h('div', 'kpm-ans-out')); out.setAttribute('aria-live', 'polite');
        pad = wrap.appendChild(h('div', 'kpm-ans-pad'));
        ('1234567890'.split('').concat(spec.dot ? ['.'] : [], spec.neg ? ['−'] : [], ['⌫'])).forEach(function (k) { ctx.btn(k, function () { type_(k); }, 'kpm-ans-k', pad).setAttribute('aria-label', k === '⌫' ? 'Rub out' : k); });
      }
      function type_(k) {
        var most = answerMost(spec);
        if (type === 'number') {
          if (k === '⌫') val = val.slice(0, -1);
          else if (k === '−') val = val.charAt(0) === '-' ? val.slice(1) : '-' + val;
          else if (k === '.') { if (val.indexOf('.') < 0) val = (val || '0') + '.'; }
          else if (val.replace(/\D/g, '').length < most) val = (val === '0' ? '' : val) + k;
        } else {
          if (k === '⌫') { val = val.slice(0, -1); used.pop(); }
          else { var L = pad.querySelectorAll('[data-i]'), f = -1; Array.prototype.some.call(L, function (b) { var i = +b.getAttribute('data-i'); if (used.indexOf(i) < 0 && b.textContent.toLowerCase() === k.toLowerCase()) { f = i; return true; } return false; }); if (f < 0 || val.length >= len) return; used.push(f); val += k.toLowerCase(); }
        }
        ctx.sfx('tick'); ctx.status(''); show();
      }
      if (type === 'word') {
        var w0 = String(arr(spec.answer)[0]).toLowerCase(); len = w0.length;
        out = wrap.appendChild(h('div', 'kpm-ans-word')); for (var i = 0; i < len; i++) out.appendChild(h('span', ''));
        pad = wrap.appendChild(h('div', 'kpm-ans-pad is-letters'));
        var bank = w0.split('').concat(String(spec.letters || 'aeinorst').toLowerCase().split('')).slice(0, Math.max(len + 2, 14)), g = K.rng(K.seedFor({ kind: 'answer', seed: spec.seed != null ? spec.seed : w0 }, 'bank'));
        K.shuffled(bank, g).forEach(function (c, i) { var b = ctx.btn(c.toUpperCase(), function () { if (used.indexOf(i) >= 0 || val.length >= len) return; used.push(i); val += c; ctx.sfx('tick'); ctx.status(''); show(); }, 'kpm-ans-k', pad); b.setAttribute('data-i', i); });
        ctx.btn('⌫', function () { type_('⌫'); }, 'kpm-ans-k', pad).setAttribute('aria-label', 'Rub out');
      }
      if (type === 'choice') {
        opts = wrap.appendChild(h('div', 'kpm-ans-opts' + (spec.options.some(function (o) { return o.svg; }) ? ' has-pics' : spec.cols === 2 ? ' is-two' : '')));
        spec.options.forEach(function (o) {
          var b = ctx.btn('<span class="kpm-ans-o">' + (o.svg ? '<svg viewBox="0 0 64 48" aria-hidden="true">' + o.svg + '</svg>' : '') + (o.label ? '<b>' + esc(o.label) + '</b>' : '') + '</span>', function () { val = o.id; ctx.sfx('tick'); ctx.status(''); show(); }, 'kpm-ans-b', opts);
          b.setAttribute('data-o', o.id);
        });
      }
      if (type === 'spot') {
        var pickS = function (c) { val = c.getAttribute('data-s'); ctx.sfx('tick'); ctx.status(''); show(); };
        ctx.on(svg, 'click', function (e) { if (ctx.locked) return; var q = at(svg, e), best = null, bd = 1e9; spec.spots.forEach(function (s) { var d = Math.hypot(s.x - q[0], s.y - q[1]); if (d < (s.r || 18) + 8 && d < bd) { bd = d; best = s.id; } }); if (best) pickS(svg.querySelector('[data-s="' + best + '"]')); });
        keys(ctx, svg, '.kpm-ans-spot', pickS);
      }
      check = ctx.checkBtn('That’s my answer', function () {
        if (val == null || val === '') return;
        if (answerRight(spec, val)) { ctx.win({ answer: val }, spec.winSfx || 'solve'); return; }
        tried[val] = 1; var near = spec.near && (spec.near[val] || spec.near[String(val).replace('-', '')]);
        ctx.fail(near || 'That isn’t it.', type === 'choice' ? opts : out || (svg && svg.parentNode));
        if (type === 'number' || type === 'word') { val = ''; used = []; } else val = null;
        show();
      });
      // typed answers, wherever the focus is (a wrong try rests the button that had it)
      ctx.on(document, 'keydown', function (e) {
        if (ctx.locked || e.ctrlKey || e.metaKey || e.altKey || !ctx.root.offsetParent) return;
        if (/^(input|textarea|select)$/i.test(e.target.tagName || '') || e.target.isContentEditable) return;
        if (type === 'number' && /^[0-9.-]$/.test(e.key)) { type_(e.key === '-' ? '−' : e.key); e.preventDefault(); e.stopPropagation(); }
        else if (type === 'word' && /^[a-z]$/i.test(e.key)) { type_(e.key); e.preventDefault(); e.stopPropagation(); }
        else if ((type === 'number' || type === 'word') && e.key === 'Backspace') { type_('⌫'); e.preventDefault(); e.stopPropagation(); }
        else if (e.key === 'Enter' && !check.disabled && !(e.target.closest && e.target.closest('button'))) { check.click(); e.preventDefault(); e.stopPropagation(); }
      }, true);
      show();
      return {
        reset: function () { val = type === 'number' || type === 'word' ? '' : null; used = []; tried = {}; show(); },
        reveal: function () { val = String(arr(spec.answer)[0]); if (type === 'number' || type === 'word') used = []; show(); },
        _t: { set: function (v) { val = v; show(); }, check: function () { check.click(); } }
      };
    }, { answerRight: answerRight, answerMost: answerMost });

    /* ---------------------------------------------------------------- */
    /* matches: matchsticks                                              */
    /*   w, h; slots: [[x1, y1, x2, y2], …] every place a match may lie (the head at the second end) */
    /*   on: [which have one at the start]; moves: how many to move; take: true to take away instead */
    /*   goals: [[which have one at the end], …] any of these will do; svg: anything else in the picture */
    /* ---------------------------------------------------------------- */
    function matchesOff(spec, set) {   // → how many moves from the start to each goal (null: can't be done in that many)
      var a = {}; arr(set || spec.on).forEach(function (i) { a[i] = 1; });
      return spec.goals.map(function (g) {
        var b = {}, out = 0, inn = 0; g.forEach(function (i) { b[i] = 1; if (!a[i]) inn++; }); Object.keys(a).forEach(function (i) { if (!b[i]) out++; });
        return spec.take ? (inn ? null : out) : (inn === out ? out : null);
      });
    }
    function matchesDone(spec, set) { return matchesOff(spec, set).indexOf(0) >= 0; }
    Mini.add('matches', function (ctx, spec) {
      var S = spec.slots, on = {}, back = [], held = null, sel = null; spec.on.forEach(function (i) { on[i] = 1; });
      var W = spec.w || 340, H = spec.h || 200;
      var stick = '<g class="kpm-mt-s"><rect x="-1" y="-2.6" width="100" height="5.2" rx="1.6"/><ellipse cx="99" cy="0" rx="4.4" ry="3.7"/></g>';
      var svg = svgIn(ctx, 'kpm-mt', W, H, '<rect width="' + W + '" height="' + H + '" rx="10" class="kpm-mt-bg"/>' + (spec.svg || '') + '<g class="kpm-mt-slots">' + S.map(function (s, i) { return '<line data-s="' + i + '" x1="' + s[0] + '" y1="' + s[1] + '" x2="' + s[2] + '" y2="' + s[3] + '"/>'; }).join('') + '</g><g class="kpm-mt-all"></g>', spec.title || 'Matches');
      var all = svg.querySelector('.kpm-mt-all'), left = function () { return spec.moves - back.length; };
      function put(g, s) { var dx = s[2] - s[0], dy = s[3] - s[1], L = Math.sqrt(dx * dx + dy * dy); g.setAttribute('transform', 'translate(' + r1(s[0]) + ' ' + r1(s[1]) + ') rotate(' + r1(Math.atan2(dy, dx) * 180 / Math.PI) + ') scale(' + (L / 104).toFixed(3) + ' ' + Math.min(1, L / 60).toFixed(3) + ')'); }
      function draw() {
        all.innerHTML = Object.keys(on).map(function (i) { return '<g class="kpm-mt-m' + (sel === +i ? ' is-sel' : '') + '" data-m="' + i + '" tabindex="0" role="button" aria-label="Match ' + (+i + 1) + '">' + stick + '<rect class="kpm-hit" x="-6" y="-13" width="116" height="26"/></g>'; }).join('');
        Array.prototype.forEach.call(all.children, function (g) { put(g, S[+g.getAttribute('data-m')]); });
        svg.classList.toggle('is-moving', sel != null || held != null);
        undo.disabled = again.disabled = !back.length;
        ctx.status(left() ? (spec.take ? 'Take away ' : 'Move ') + (back.length ? num(left()).toLowerCase() + ' more.' : num(left()).toLowerCase() + '.') : '');
      }
      function free(q, most) { var b = null, bd = most || 40; S.forEach(function (s, i) { if (on[i]) return; var d = Math.hypot((s[0] + s[2]) / 2 - q[0], (s[1] + s[3]) / 2 - q[1]); if (d < bd) { bd = d; b = i; } }); return b; }
      function move(a, b) {
        if (!left()) { ctx.shake(svg); ctx.sfx('tick'); ctx.status('That’s all your moves. Undo one, or start over.', 'warn'); return; }
        back.push([a, b]); delete on[a]; if (b != null) on[b] = 1; sel = null; ctx.sfx(b == null ? 'pickup' : 'drop'); ctx.haptic(6); draw();
        if (!left()) { if (matchesDone(spec, Object.keys(on).map(Number))) soon(ctx, function () { ctx.win({ on: Object.keys(on).map(Number) }, spec.winSfx || 'solve'); }, 500); else { ctx.status('Not quite. Undo, or start over.', 'warn'); } }
      }
      dragger(ctx, svg, {
        down: function (e) { var m = e.target.closest ? e.target.closest('.kpm-mt-m') : null; if (!m && sel == null) return false; held = m ? { i: +m.getAttribute('data-m'), g: m, p: at(svg, e) } : null; },
        move: function (e, dx, dy, mv) {
          if (!held || !mv || spec.take) return;
          var q = at(svg, e), s = S[held.i], ox = q[0] - held.p[0], oy = q[1] - held.p[1], f = free([(s[0] + s[2]) / 2 + ox, (s[1] + s[3]) / 2 + oy]);
          svg.classList.add('is-moving'); held.g.classList.add('is-drag'); held.to = f;
          put(held.g, f != null ? S[f] : [s[0] + ox, s[1] + oy, s[2] + ox, s[3] + oy]);
        },
        up: function (e, dx, dy, mv, cancel) {
          var x = held, q = at(svg, e); held = null;
          if (cancel) { draw(); return; }
          if (x && mv && !spec.take) { if (x.to != null) move(x.i, x.to); else draw(); return; }
          if (x) { if (spec.take) { move(x.i, null); return; } sel = sel === x.i ? null : x.i; ctx.sfx('tick'); draw(); if (sel != null) ctx.status('Now tap where it goes.'); return; }
          var f = free(q, 30); if (sel != null && f != null) move(sel, f); else { sel = null; draw(); }
        }
      });
      keys(ctx, svg, '.kpm-mt-m', function (m) { var i = +m.getAttribute('data-m'); if (spec.take) move(i, null); else { sel = sel === i ? null : i; draw(); } });
      var undo = ctx.btn('Undo', function () { var b = back.pop(); if (!b) return; if (b[1] != null) delete on[b[1]]; on[b[0]] = 1; sel = null; ctx.sfx('click'); draw(); }, '', ctx.footL);
      var again = ctx.btn('Start over', function () { reset(); ctx.sfx('click'); }, '', ctx.footL);
      function reset() { on = {}; spec.on.forEach(function (i) { on[i] = 1; }); back = []; sel = null; draw(); }
      draw();
      return { reset: reset, reveal: function () { on = {}; spec.goals[0].forEach(function (i) { on[i] = 1; }); back = []; sel = null; draw(); }, _t: { move: move, on: function () { return Object.keys(on).map(Number); } } };
    }, { matchesOff: matchesOff, matchesDone: matchesDone });

    /* ---------------------------------------------------------------- */
    /* ferry: over the water                                             */
    /*   who: [{ id, name, svg (40 × 40) }]; seats: 2 (the rower counts); rowers: ['id', …] (all of them) */
    /*   never: [['wolf', 'goat', 'farmer', 'what happens']] the first two, left without the third */
    /*   times: { id: minutes } (a boat goes at the slowest one’s pace), limit: 17, unit: 'minutes' */
    /*   banks: ['the near bank', 'the far bank'], boat: 'Row' (the word on the button), water: color */
    /*   look: 'lamp' (a footbridge, and the light of the one lamp in place of a boat) */
    /* ---------------------------------------------------------------- */
    function ferryBad(spec, side, id) {   // side: { id: 0 | 1 }, → the rule broken on a bank, or null
      return arr(spec.never).filter(function (r) { var a = side[r[0]], b = side[r[1]]; return a === b && a !== 2 && !(r[2] && side[r[2]] === a); })[0] || null;
    }
    function ferrySolve(spec) {   // → { trips: [[ids], …], cost, ways: how many shortest answers }
      var ids = spec.who.map(function (w) { return w.id; }), n = ids.length, rowers = spec.rowers || ids, full = (1 << n) - 1, best = {}, q = [[0, 0, 0, []]], found = null, ways = 0;
      var key = function (m, b) { return m + ':' + b; }, cost = function (g) { return spec.times ? Math.max.apply(null, g.map(function (i) { return spec.times[ids[i]]; })) : 1; };
      best[key(0, 0)] = 0;
      while (q.length) {
        q.sort(function (a, b) { return a[2] - b[2]; }); var c = q.shift();
        if (found && c[2] > found.cost) break;
        if (c[0] === full && c[1] === 1) { ways++; if (!found) found = { trips: c[3], cost: c[2] }; continue; }
        if (c[2] > best[key(c[0], c[1])]) continue;
        for (var g = 1; g <= full; g++) {
          var L = [], good = true, i; for (i = 0; i < n; i++) if (g >> i & 1) { L.push(i); if ((c[0] >> i & 1) !== c[1]) good = false; }
          if (!good || L.length > (spec.seats || 2) || !L.some(function (i) { return rowers.indexOf(ids[i]) >= 0; })) continue;
          var m = c[0] ^ g, sd = {}; ids.forEach(function (id, i) { sd[id] = m >> i & 1; });
          if (ferryBad(spec, sd)) continue;
          var k = key(m, 1 - c[1]), cc = c[2] + cost(L);
          if (best[k] == null || cc <= best[k]) { best[k] = cc; q.push([m, 1 - c[1], cc, c[3].concat([L.map(function (i) { return ids[i]; })])]); }
        }
      }
      return found ? { trips: found.trips, cost: found.cost, ways: ways } : null;
    }
    Mini.add('ferry', function (ctx, spec) {
      var ids = spec.who.map(function (w) { return w.id; }), byId = {}, side, boat, load, used, trips, rowers = spec.rowers || ids, seats = spec.seats || 2;
      spec.who.forEach(function (w) { byId[w.id] = w; });
      var wrap = ctx.body.appendChild(h('div', 'kpm-fy')); if (spec.water) wrap.style.setProperty('--water', spec.water);
      if (spec.look) wrap.classList.add('is-' + spec.look);
      wrap.innerHTML = '<div class="kpm-fy-bank" data-b="0"><div class="kpm-ml">' + esc(arr(spec.banks)[0] || 'This side') + '</div><div class="kpm-fy-row"></div></div><div class="kpm-fy-water"><div class="kpm-fy-boat"><div class="kpm-fy-row"></div></div></div><div class="kpm-fy-bank" data-b="1"><div class="kpm-ml">' + esc(arr(spec.banks)[1] || 'The far side') + '</div><div class="kpm-fy-row"></div></div>';
      var rows = wrap.querySelectorAll('.kpm-fy-row'), bEl = wrap.querySelector('.kpm-fy-boat');
      function face(id) { var w = byId[id]; return '<button type="button" class="kpm-fy-p" data-p="' + esc(id) + '" aria-label="' + esc(w.name) + (spec.times ? ', ' + spec.times[id] + ' ' + esc(spec.unit || 'minutes') : '') + '"><svg viewBox="0 0 40 40" aria-hidden="true">' + (w.svg || '<circle cx="20" cy="20" r="15" fill="' + (w.c || '#8fb0a4') + '"/><text x="20" y="25.5" text-anchor="middle" font-size="15" font-weight="700" fill="#fff">' + esc(w.name.replace(/^(the|a|an)\s+/i, '').charAt(0).toUpperCase()) + '</text>') + '</svg><span>' + esc(w.name) + '</span>' + (spec.times ? '<em>' + spec.times[id] + '</em>' : '') + '</button>'; }
      function draw() {
        [0, 1].forEach(function (b) { rows[b ? 2 : 0].innerHTML = ids.filter(function (id) { return side[id] === b && load.indexOf(id) < 0; }).map(face).join('') || '<span class="kpm-empty"></span>'; });
        rows[1].innerHTML = load.map(face).join('') + new Array(Math.max(0, seats - load.length) + 1).join('<i class="kpm-fy-seat"></i>');
        bEl.classList.toggle('is-over', boat === 1);
        go.disabled = !load.some(function (id) { return rowers.indexOf(id) >= 0; });
        ctx.status(spec.times ? used + ' of ' + spec.limit + ' ' + (spec.unit || 'minutes') : trips ? num(trips) + (trips === 1 ? ' crossing' : ' crossings') : spec.startText || 'Tap who gets in.');
      }
      function tap(id) {
        var i = load.indexOf(id);
        if (i >= 0) load.splice(i, 1);
        else if (side[id] !== boat) { ctx.status('The ' + (spec.boatName || 'boat') + ' is on the other side.', 'warn'); ctx.sfx('tick'); return; }
        else if (load.length >= seats) { ctx.status('It holds ' + num(seats).toLowerCase() + '.', 'warn'); ctx.sfx('tick'); return; }
        else load.push(id);
        ctx.sfx('tick'); ctx.haptic(5); draw();
      }
      function cross() {
        if (!load.some(function (id) { return rowers.indexOf(id) >= 0; })) return;
        var was = JSON.stringify([side, boat, used, trips]), ld = load.slice();
        load.forEach(function (id) { side[id] = 1 - boat; }); boat = 1 - boat; trips++; if (spec.times) used += Math.max.apply(null, load.map(function (id) { return spec.times[id]; }));
        var bad = ferryBad(spec, side); load = bad ? ld : []; ctx.sfx('water'); ctx.haptic(8); draw();
        if (bad) { ctx.locked = true; ctx.later(function () { ctx.locked = false; var w = JSON.parse(was); side = w[0]; boat = w[1]; used = w[2]; trips = w[3]; load = []; draw(); ctx.sfx('fail'); ctx.shake(wrap); ctx.status(bad[3] || 'Those two can’t be left together.', 'neg'); }, still() ? 0 : 650); return; }
        if (ids.every(function (id) { return side[id] === 1; })) {
          if (spec.limit && used > spec.limit) { soon(ctx, function () { ctx.fail('Everyone is over, but it took ' + used + ' ' + (spec.unit || 'minutes') + '.', wrap); reset(true); }, 500); return; }
          soon(ctx, function () { ctx.win({ trips: trips, used: used }, spec.winSfx || 'solve'); }, 650);
        }
      }
      ctx.on(wrap, 'click', function (e) { if (ctx.locked) return; var p = e.target.closest('.kpm-fy-p'); if (p) tap(p.getAttribute('data-p')); else if (e.target.closest('.kpm-fy-boat') && load.length) cross(); });
      function reset(keep) { side = {}; ids.forEach(function (id) { side[id] = 0; }); boat = 0; load = []; used = 0; trips = 0; if (go) { var s = ctx.statusEl.textContent, c = ctx.statusEl.className; draw(); if (keep) { ctx.statusEl.textContent = s; ctx.statusEl.className = c; } } }
      var go; reset();
      ctx.btn('Start over', function () { reset(); ctx.sfx('click'); }, '', ctx.footL);
      go = ctx.checkBtn(spec.boat || 'Row across', cross);
      draw();
      return { reset: reset, reveal: function () { ids.forEach(function (id) { side[id] = 1; }); boat = 1; load = []; draw(); }, _t: { tap: tap, cross: cross, side: function () { return side; } } };
    }, { ferryBad: ferryBad, ferrySolve: ferrySolve });

    /* ---------------------------------------------------------------- */
    /* blocks: slide them out of the way                                 */
    /*   w, h (squares); pieces: [{ id, x, y, w, h, c, label, svg, way: 'h' | 'v' | 'both' }]; walls: [[x, y], …] */
    /*   or rows: ['..a.', 'CCa.', …]: one letter for each piece ('#' a wall); long ones slide along their length; */
    /*      looks: { C: { c, label, svg, way } }                          */
    /*   goal: { id, x, y }: where that one must get to; door: 'e' | 'w' | 'n' | 's' (where it leaves the box) */
    /* ---------------------------------------------------------------- */
    function blocksOf(spec) {
      if (!spec.rows) return spec;
      var by = {}, walls = [], o = {}, k; for (k in spec) o[k] = spec[k];
      spec.rows.forEach(function (r, y) { r.split('').forEach(function (c, x) { if (c === '#') walls.push([x, y]); else if (c !== '.') { var p = by[c] = by[c] || { id: c, x: x, y: y, X: x, Y: y }; p.x = Math.min(p.x, x); p.y = Math.min(p.y, y); p.X = Math.max(p.X, x); p.Y = Math.max(p.Y, y); } }); });
      o.w = spec.rows[0].length; o.h = spec.rows.length; o.walls = walls;
      o.pieces = Object.keys(by).sort().map(function (id) { var p = by[id], w = p.X - p.x + 1, hh = p.Y - p.y + 1, q = { id: id, x: p.x, y: p.y, w: w, h: hh, way: w > 1 && hh === 1 ? 'h' : hh > 1 && w === 1 ? 'v' : 'both' }, l = (spec.looks || {})[id] || {}; for (var j in l) q[j] = l[j]; return q; });
      return o;
    }
    function blocksGrid(spec, at_) {
      var g = {}; arr(spec.walls).forEach(function (w) { g[w[0] + ',' + w[1]] = '#'; });
      spec.pieces.forEach(function (p, i) { for (var a = 0; a < (p.w || 1); a++) for (var b = 0; b < (p.h || 1); b++) g[(at_[i][0] + a) + ',' + (at_[i][1] + b)] = i; });
      return g;
    }
    function blocksFree(spec, at_, i, dx, dy, g) {   // may piece i take one step that way?
      var p = spec.pieces[i], way = p.way || 'both'; g = g || blocksGrid(spec, at_);
      if ((dx && way === 'v') || (dy && way === 'h')) return false;
      for (var a = 0; a < (p.w || 1); a++) for (var b = 0; b < (p.h || 1); b++) { var x = at_[i][0] + a + dx, y = at_[i][1] + b + dy, v = g[x + ',' + y]; if (x < 0 || y < 0 || x >= spec.w || y >= spec.h || (v != null && v !== i)) return false; }
      return true;
    }
    function blocksSolve(spec, most) {   // → the fewest slides, or null: { n, path: [[piece, dx, dy], …] }
      spec = blocksOf(spec);
      var P0 = spec.pieces.map(function (p) { return [p.x, p.y]; }), gi = spec.pieces.map(function (p) { return p.id; }).indexOf(spec.goal.id);
      // where everything is, as a word: pieces of one kind are all the same to it, but for the one that has to get out
      var kinds = {}, nk = 0, kind = spec.pieces.map(function (p) { var k = (p.w || 1) + 'x' + (p.h || 1) + (p.way || ''); return (kinds[k] = kinds[k] || ++nk) * 1024; });
      var key = function (A) { var c = []; for (var i = 0; i < A.length; i++) if (i !== gi) c.push(kind[i] + A[i][1] * 32 + A[i][0]); c.sort(function (a, b) { return a - b; }); c.push(A[gi][1] * 32 + A[gi][0]); return String.fromCharCode.apply(null, c); };
      var q = [[P0, null, null]], seen = {}, i = 0; seen[key(P0)] = 1; most = most || 60000;
      while (i < q.length && i < most) {
        var c = q[i++], A = c[0];
        if (A[gi][0] === spec.goal.x && A[gi][1] === spec.goal.y) { var path = []; for (var k = c; k[1]; k = k[2]) path.unshift(k[1]); return { n: path.length, path: path, seen: q.length }; }
        var g = blocksGrid(spec, A);   // (one for all that can be done from here: only the piece that slides moves)
        for (var p = 0; p < A.length; p++) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
          for (var s = 1; blocksFree(spec, A, p, d[0] * s, d[1] * s, g); s++) { var B = A.slice(); B[p] = [A[p][0] + d[0] * s, A[p][1] + d[1] * s]; var kk = key(B); if (!seen[kk]) { seen[kk] = 1; q.push([B, [p, d[0] * s, d[1] * s], c]); } }
        });
      }
      return null;
    }
    Mini.add('blocks', function (ctx, spec) {
      spec = blocksOf(spec);
      var A, back = [], n = 0, U_ = 48, W = spec.w * U_, H = spec.h * U_, gi = spec.pieces.map(function (p) { return p.id; }).indexOf(spec.goal.id), gp = spec.pieces[gi], sel = null;
      var door = spec.door || (spec.goal.x + (gp.w || 1) >= spec.w ? 'e' : spec.goal.x <= 0 && (gp.way || '') !== 'v' ? 'w' : spec.goal.y <= 0 ? 'n' : 's'), pd = 12;
      var dr = { e: [W, spec.goal.y * U_ + 3, pd, (gp.h || 1) * U_ - 6], w: [-pd, spec.goal.y * U_ + 3, pd, (gp.h || 1) * U_ - 6], n: [spec.goal.x * U_ + 3, -pd, (gp.w || 1) * U_ - 6, pd], s: [spec.goal.x * U_ + 3, H, (gp.w || 1) * U_ - 6, pd] }[door];
      var arrow = { e: 'M-4 -4l4 4-4 4', w: 'M4 -4l-4 4 4 4', n: 'M-4 4l4-4 4 4', s: 'M-4 -4l4 4 4-4' }[door];
      var svg = svgIn(ctx, 'kpm-bl', W + pd * 2, H + pd * 2, '<g transform="translate(' + pd + ' ' + pd + ')"><rect class="kpm-bl-box" x="-' + (pd - 2) + '" y="-' + (pd - 2) + '" width="' + (W + pd * 2 - 4) + '" height="' + (H + pd * 2 - 4) + '" rx="10"/><rect class="kpm-bl-in" width="' + W + '" height="' + H + '" rx="4"/><rect class="kpm-bl-door" x="' + dr[0] + '" y="' + dr[1] + '" width="' + dr[2] + '" height="' + dr[3] + '"/><path class="kpm-bl-arrow" transform="translate(' + (dr[0] + dr[2] / 2) + ' ' + (dr[1] + dr[3] / 2) + ')" d="' + arrow + '"/>' + arr(spec.walls).map(function (w) { return '<rect class="kpm-bl-wall" x="' + (w[0] * U_ + 1) + '" y="' + (w[1] * U_ + 1) + '" width="' + (U_ - 2) + '" height="' + (U_ - 2) + '" rx="3"/>'; }).join('') + '<g class="kpm-bl-all"></g></g>', spec.title || 'Blocks');
      var all = svg.querySelector('.kpm-bl-all'), TONES = ['#c9a878', '#b6c4b4', '#a9bcc9', '#cbb2c4', '#d3bd8c', '#a7c2b8'];
      spec.pieces.forEach(function (p, i) {
        var w = (p.w || 1) * U_ - 4, hh = (p.h || 1) * U_ - 4, g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        g.setAttribute('class', 'kpm-bl-p' + (i === gi ? ' is-goal' : '')); g.setAttribute('data-i', i); g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button'); g.setAttribute('aria-label', (p.label || 'Block ' + (i + 1)) + ', move it with the arrow keys');
        g.innerHTML = '<rect x="2" y="2" width="' + w + '" height="' + hh + '" rx="7" style="fill:' + (p.c || (i === gi ? '#df8a5a' : TONES[i % 6])) + '"/>' + (p.svg ? '<g transform="translate(' + (2 + w / 2) + ' ' + (2 + hh / 2) + ')">' + p.svg + '</g>' : p.label ? '<text x="' + (2 + w / 2) + '" y="' + (6 + hh / 2) + '" text-anchor="middle">' + esc(p.label) + '</text>' : '');
        all.appendChild(g);
      });
      function pos(i, x, y) { all.children[i].setAttribute('transform', 'translate(' + r1(x * U_) + ' ' + r1(y * U_) + ')'); }
      function draw() { A.forEach(function (a, i) { pos(i, a[0], a[1]); }); undo.disabled = again.disabled = !back.length; ctx.status(n ? n + (n === 1 ? ' slide' : ' slides') : spec.startText || ''); }
      function done() { if (A[gi][0] === spec.goal.x && A[gi][1] === spec.goal.y) { soon(ctx, function () { ctx.win({ slides: n }, spec.winSfx || 'solve'); }, 550); all.children[gi].classList.add('is-out'); all.children[gi].style.setProperty('--out', ({ e: '56px,0', w: '-56px,0', n: '0,-56px', s: '0,56px' })[door]); return true; } return false; }
      function step(i, dx, dy) { if (!blocksFree(spec, A, i, dx, dy)) return false; A = A.map(function (a, j) { return j === i ? [a[0] + dx, a[1] + dy] : a; }); return true; }
      var held = null;
      dragger(ctx, svg, {
        down: function (e) { var g = e.target.closest ? e.target.closest('.kpm-bl-p') : null; if (!g) return false; held = { i: +g.getAttribute('data-i'), q: at(svg, e), from: A, last: [0, 0] }; g.classList.add('is-held'); },
        move: function (e) {
          if (!held) return; var q = at(svg, e), i = held.i, a0 = held.from[i], tx = a0[0] + (q[0] - held.q[0]) / U_, ty = a0[1] + (q[1] - held.q[1]) / U_, k = 0;
          // as far as it will go toward the finger, one square at a time
          while (k++ < 24) { var dx = tx - A[i][0], dy = ty - A[i][1], ax = Math.abs(dx) > 0.5, ay = Math.abs(dy) > 0.5; if (!ax && !ay) break; if (Math.abs(dx) >= Math.abs(dy)) { if (ax && step(i, dx > 0 ? 1 : -1, 0)) continue; if (ay && step(i, 0, dy > 0 ? 1 : -1)) continue; } else { if (ay && step(i, 0, dy > 0 ? 1 : -1)) continue; if (ax && step(i, dx > 0 ? 1 : -1, 0)) continue; } break; }
          var fx = clamp(tx - A[i][0], -0.5, 0.5), fy = clamp(ty - A[i][1], -0.5, 0.5);
          if (!blocksFree(spec, A, i, fx > 0 ? 1 : -1, 0)) fx = 0; if (!blocksFree(spec, A, i, 0, fy > 0 ? 1 : -1)) fy = 0;
          if (Math.abs(fx) >= Math.abs(fy)) fy = 0; else fx = 0;
          pos(i, A[i][0] + fx, A[i][1] + fy);
        },
        up: function () { var x = held; held = null; if (!x) return; all.children[x.i].classList.remove('is-held'); if (String(A[x.i]) !== String(x.from[x.i])) { back.push(x.from); n++; ctx.sfx('slide'); ctx.haptic(6); } draw(); done(); }
      });
      ctx.on(svg, 'keydown', function (e) { var g = e.target.closest ? e.target.closest('.kpm-bl-p') : null, k = K.arrowKey(e); if (!g || !k || ctx.locked) return; e.preventDefault(); var was = A, i = +g.getAttribute('data-i'); if (step(i, k === 'left' ? -1 : k === 'right' ? 1 : 0, k === 'up' ? -1 : k === 'down' ? 1 : 0)) { back.push(was); n++; ctx.sfx('slide'); draw(); done(); } else ctx.sfx('tick'); });
      function reset() { A = spec.pieces.map(function (p) { return [p.x, p.y]; }); back = []; n = 0; all.children[gi].classList.remove('is-out'); draw(); }
      var undo = ctx.btn('Undo', function () { if (back.length) { A = back.pop(); n = Math.max(0, n - 1); ctx.sfx('click'); draw(); } }, '', ctx.footL), again = ctx.btn('Start over', function () { reset(); ctx.sfx('click'); }, '', ctx.footL);
      reset();
      return { reset: reset, reveal: function () { var s = blocksSolve(spec); if (s) s.path.forEach(function (m) { A[m[0]] = [A[m[0]][0] + m[1], A[m[0]][1] + m[2]]; }); draw(); all.children[gi].classList.add('is-out'); }, _t: { at: function () { return A; } } };
    }, { blocksSolve: blocksSolve, blocksFree: blocksFree, blocksOf: blocksOf });

    /* ---------------------------------------------------------------- */
    /* trace: every line once, without lifting the pen                    */
    /*   w, h; pts: [[x, y, label], …]; lines: [[a, b, bend, r], …] (bend: how far the line bows out; r: as part of a circle of that size); start: a point */
    /*   svg: behind it; ends: true to have to finish where it began      */
    /* ---------------------------------------------------------------- */
    function traceSolve(spec) {   // → the points in order, or null
      var n = spec.pts.length, E = spec.lines, deg = spec.pts.map(function (_, i) { return E.filter(function (e) { return e[0] === i || e[1] === i; }).length; });
      var odd = deg.map(function (d, i) { return d % 2 ? i : -1; }).filter(function (i) { return i >= 0; });
      if (odd.length > 2 || (spec.ends && odd.length)) return null;
      var s = spec.start != null ? spec.start : odd.length ? odd[0] : E[0][0];
      if (spec.start != null && odd.length && odd.indexOf(s) < 0) return null;
      var left = E.map(function () { return true; }), st = [s], out = [];
      while (st.length) { var v = st[st.length - 1], k = -1; for (var i = 0; i < E.length; i++) if (left[i] && (E[i][0] === v || E[i][1] === v)) { k = i; break; } if (k < 0) out.push(st.pop()); else { left[k] = false; st.push(E[k][0] === v ? E[k][1] : E[k][0]); } }
      return out.length === E.length + 1 ? out.reverse() : null;
    }
    Mini.add('trace', function (ctx, spec) {
      var D = spec.pts, E = spec.lines, W = spec.w || 340, H = spec.h || 240, path = [], used = [], down = false, last = null;
      function bend(e, q) { var a = D[e[0]], b = q || D[e[1]], c = e[2] || 0, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dx * dx + dy * dy) || 1; if (e[3] && !q) return 'M' + a[0] + ' ' + a[1] + 'A' + e[3] + ' ' + e[3] + ' 0 ' + (Math.abs(c) > e[3] ? 1 : 0) + ' ' + (c < 0 ? 1 : 0) + ' ' + b[0] + ' ' + b[1]; return 'M' + a[0] + ' ' + a[1] + (c ? 'Q' + r1(mx - dy / L * c * 2) + ' ' + r1(my + dx / L * c * 2) + ' ' : 'L') + b[0] + ' ' + b[1]; }
      var svg = svgIn(ctx, 'kpm-tr', W, H, (spec.svg || '<rect width="' + W + '" height="' + H + '" rx="10" class="kpm-mt-bg"/>') + E.map(function (e, i) { return '<path class="kpm-tr-l" data-l="' + i + '" d="' + bend(e) + '"/>'; }).join('') + E.map(function (e, i) { return '<path class="kpm-tr-i" data-i="' + i + '" d="' + bend(e) + '" pathLength="1"/>'; }).join('') + '<line class="kpm-tr-b"/>' + D.map(function (d, i) { return '<g class="kpm-tr-p" data-p="' + i + '" tabindex="0" role="button" aria-label="' + esc(d[2] || 'Point ' + (i + 1)) + '"><circle cx="' + d[0] + '" cy="' + d[1] + '" r="7"/><circle class="kpm-hit" cx="' + d[0] + '" cy="' + d[1] + '" r="20"/></g>'; }).join(''), spec.title || 'A figure');
      var ink = svg.querySelectorAll('.kpm-tr-i'), dots = svg.querySelectorAll('.kpm-tr-p'), band = svg.querySelector('.kpm-tr-b');
      function between(a, b) { var f = -1; E.forEach(function (e, i) { if (f < 0 && used.indexOf(i) < 0 && ((e[0] === a && e[1] === b) || (e[0] === b && e[1] === a))) f = i; }); return f; }
      function draw() {
        Array.prototype.forEach.call(ink, function (p, i) { p.classList.toggle('is-on', used.indexOf(i) >= 0); });
        var me = path[path.length - 1]; Array.prototype.forEach.call(dots, function (g, i) { g.classList.toggle('is-me', i === me); g.classList.toggle('is-next', me != null && between(me, i) >= 0); });
        undo.disabled = again.disabled = !path.length;
        if (path.length && used.length < E.length && !D.some(function (_, i) { return between(me, i) >= 0; })) ctx.status('No way on from here. Undo, or start over.', 'warn');
        else ctx.status(path.length ? (E.length - used.length ? num(E.length - used.length) + ' to go.' : '') : spec.startText || (spec.start != null ? 'Start at the ringed point.' : 'Start anywhere.'));
      }
      function visit(i) {
        if (!path.length) { if (spec.start != null && i !== spec.start) { ctx.sfx('tick'); ctx.status('Start at the ringed point.', 'warn'); return false; } path = [i]; ctx.sfx('pin'); draw(); return true; }
        var me = path[path.length - 1]; if (i === me) return false;
        // back over the last line: takes it up again
        if (path.length > 1 && path[path.length - 2] === i && between(me, i) < 0) { path.pop(); used.pop(); ctx.sfx('tick'); draw(); return true; }
        var l = between(me, i); if (l < 0) return false;
        used.push(l); path.push(i); ctx.sfx('string'); ctx.haptic(5); draw();
        if (used.length === E.length) { if (spec.ends && i !== path[0]) { ctx.status('Every line, but it should end where it began.', 'warn'); return true; } soon(ctx, function () { ctx.win({ path: path }, spec.winSfx || 'solve'); }, 500); }
        return true;
      }
      function near(q, most) { var b = null, bd = most || 20; D.forEach(function (d, i) { var x = Math.hypot(d[0] - q[0], d[1] - q[1]); if (x < bd) { bd = x; b = i; } }); return b; }
      dragger(ctx, svg, {
        down: function (e) { var i = near(at(svg, e), 26); if (i == null) return false; down = true; last = i; visit(i); svg.classList.add('is-drawing'); },
        move: function (e, dx, dy, mv) { if (!down || !mv || !path.length) return; var q = at(svg, e), i = near(q, 18), me = D[path[path.length - 1]]; if (i != null && i !== last) { last = i; visit(i); me = D[path[path.length - 1]]; } band.setAttribute('x1', me[0]); band.setAttribute('y1', me[1]); band.setAttribute('x2', r1(q[0])); band.setAttribute('y2', r1(q[1])); },
        up: function () { down = false; last = null; svg.classList.remove('is-drawing'); band.setAttribute('x2', band.getAttribute('x1') || 0); band.setAttribute('y2', band.getAttribute('y1') || 0); }
      });
      keys(ctx, svg, '.kpm-tr-p', function (g) { visit(+g.getAttribute('data-p')); });
      var undo = ctx.btn('Undo', function () { path.pop(); used.pop(); if (!path.length) used = []; ctx.sfx('click'); draw(); }, '', ctx.footL), again = ctx.btn('Start over', function () { path = []; used = []; ctx.sfx('click'); draw(); }, '', ctx.footL);
      if (spec.start != null) dots[spec.start].classList.add('is-start');
      draw();
      return { reset: function () { path = []; used = []; draw(); }, reveal: function () { used = E.map(function (_, i) { return i; }); path = []; draw(); }, _t: { visit: visit } };
    }, { traceSolve: traceSolve });

    /* ---------------------------------------------------------------- */
    /* weigh: the odd one out, on a balance                              */
    /*   n: how many; odd: 'heavy' | 'light' | 'either' (one is off, and you must say only which one) */
    /*   tries: how many weighings; name: 'coin'; svg: one of them (24 × 24); lift: 4 (its number, so much higher); real: a known good one is there to use */
    /* ---------------------------------------------------------------- */
    // what is still possible: [[which one, 1 heavy | -1 light], …]
    function weighAll(spec) { var o = []; for (var i = 0; i < spec.n; i++) { if (spec.odd !== 'light') o.push([i, 1]); if (spec.odd === 'light' || spec.odd === 'either') o.push([i, -1]); } return o; }
    function weighTry(cands, left, right) {   // the balance never helps more than it must: → { tip: -1 left down | 0 | 1 right down, cands }
      var by = { '-1': [], 0: [], 1: [] };
      cands.forEach(function (c) { var l = left.indexOf(c[0]) >= 0, r = right.indexOf(c[0]) >= 0; by[l ? -c[1] : r ? c[1] : 0].push(c); });
      var who = function (L) { var s = {}; L.forEach(function (c) { s[c[0]] = 1; }); return Object.keys(s).length; };
      var tip = [0, -1, 1].sort(function (a, b) { return (who(by[b]) - who(by[a])) || (by[b].length - by[a].length) || (Math.abs(a) - Math.abs(b)); })[0];
      return { tip: tip, cands: by[tip] };
    }
    function weighMost(spec) { return Math.pow(3, spec.tries); }   // more than this many can’t be told apart in so many weighings
    Mini.add('weigh', function (ctx, spec) {
      var n = spec.n, name = spec.name || 'coin', cands, where, left, log, sel, tip;
      var coin = spec.svg || '<circle cx="12" cy="12" r="10.4" fill="#d9b25a" stroke="#9c7a2e" stroke-width="1.6"/><circle cx="12" cy="12" r="7" fill="none" stroke="#9c7a2e" stroke-width=".9" opacity=".7"/>';
      var wrap = ctx.body.appendChild(h('div', 'kpm-wg'));
      wrap.innerHTML = '<div class="kpm-wg-bal"><i class="kpm-wg-post"></i><div class="kpm-wg-beam"><button type="button" class="kpm-wg-pan" data-w="L" aria-label="The left pan"></button><button type="button" class="kpm-wg-pan" data-w="R" aria-label="The right pan"></button></div></div><div class="kpm-wg-tray" data-w=""></div><ol class="kpm-wg-log"></ol>';
      var beam = wrap.querySelector('.kpm-wg-beam'), pans = wrap.querySelectorAll('.kpm-wg-pan'), tray = wrap.querySelector('.kpm-wg-tray'), logEl = wrap.querySelector('.kpm-wg-log');
      var disc = function (i) { return '<span class="kpm-wg-c' + (sel === i ? ' is-sel' : '') + '" data-c="' + i + '" tabindex="0" role="button" aria-label="' + esc(name) + ' ' + (i + 1) + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + coin + '</svg><b' + (spec.lift ? ' style="padding-bottom:' + spec.lift * 2 + 'px"' : '') + '>' + (i + 1) + '</b></span>'; };
      var on = function (w) { return where.map(function (x, i) { return x === w ? i : -1; }).filter(function (i) { return i >= 0; }); };
      function draw() {
        pans[0].innerHTML = on('L').map(disc).join(''); pans[1].innerHTML = on('R').map(disc).join(''); tray.innerHTML = on('').map(disc).join('') || '<span class="kpm-empty"></span>';
        beam.style.setProperty('--tip', tip * 7 + 'deg'); wrap.classList.toggle('is-picking', !left);
        logEl.innerHTML = log.map(function (l) { var t = function (a) { return a.map(function (i) { return i + 1; }).join(' '); }; return '<li><b>' + t(l[0]) + '</b><span>' + (l[2] === 0 ? 'balance' : l[2] < 0 ? 'outweigh' : 'are lighter than') + '</span><b>' + t(l[1]) + '</b></li>'; }).join('');
        go.textContent = left ? 'Weigh' : 'It’s this one'; go.disabled = left ? !on('L').length && !on('R').length : sel == null;
        ctx.status(left ? num(left) + (left === 1 ? ' weighing left.' : ' weighings left.') : 'Which one is it?');
      }
      function put(i, w) { if (where[i] === w) return; where[i] = w; sel = null; tip = 0; ctx.sfx(w ? 'drop' : 'pickup'); ctx.haptic(5); draw(); }
      function weigh() {
        if (!left) {
          if (sel == null) return; var last = cands.map(function (c) { return c[0]; }), pick = sel;
          if (last.every(function (i) { return i === pick; })) { ctx.win({ odd: pick }, spec.winSfx || 'solve'); return; }
          var o = last.filter(function (i) { return i !== pick; })[0]; ctx.fail('It was number ' + (o + 1) + '. Your weighings couldn’t tell them apart.', wrap); var s = ctx.statusEl.textContent, c = ctx.statusEl.className; reset(); ctx.statusEl.textContent = s; ctx.statusEl.className = c; return;
        }
        var L = on('L'), R = on('R');
        if (L.length !== R.length) { ctx.status('Put as many in one pan as in the other.', 'warn'); ctx.shake(beam); ctx.sfx('tick'); return; }
        var r = weighTry(cands, L, R); cands = r.cands; left--; log.push([L, R, r.tip]); tip = r.tip; sel = null; ctx.sfx('balance'); ctx.haptic(12); draw();
        ctx.locked = true; ctx.later(function () { ctx.locked = false; where = where.map(function () { return ''; }); tip = 0; draw(); }, still() ? 300 : 1300);
      }
      var held = null;
      dragger(ctx, wrap, {
        down: function (e) { var c = e.target.closest ? e.target.closest('.kpm-wg-c') : null, p = e.target.closest ? e.target.closest('[data-w]') : null; if (!c && !(p && sel != null)) return false; held = c ? { i: +c.getAttribute('data-c'), el: c } : { p: p }; },
        move: function (e, dx, dy, mv) { if (held && held.el && mv && left) { held.el.classList.add('is-drag'); held.el.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; } },
        up: function (e, dx, dy, mv, cancel) {
          var x = held; held = null; if (!x || cancel) { draw(); return; }
          if (x.p) { if (left) put(sel, x.p.getAttribute('data-w')); return; }
          if (mv && left) { x.el.style.visibility = 'hidden'; var u = document.elementFromPoint(e.clientX, e.clientY), w = u && u.closest ? u.closest('.kpm-wg [data-w]') : null; if (w && where[x.i] !== w.getAttribute('data-w')) put(x.i, w.getAttribute('data-w')); else draw(); return; }
          if (!left) { sel = sel === x.i ? null : x.i; ctx.sfx('tick'); draw(); return; }
          // a tap sends it to the pan with fewer in it, and from a pan back to the table
          put(x.i, where[x.i] ? '' : on('L').length <= on('R').length ? 'L' : 'R');
        }
      });
      ctx.on(wrap, 'keydown', function (e) { var c = e.target.closest ? e.target.closest('.kpm-wg-c') : null; if (!c || ctx.locked) return; var i = +c.getAttribute('data-c'), k = K.arrowKey(e); if (!left && (e.key === 'Enter' || e.key === ' ')) { sel = i; draw(); e.preventDefault(); } else if (left && k) { put(i, k === 'left' ? 'L' : k === 'right' ? 'R' : ''); e.preventDefault(); } else if (left && (e.key === 'Enter' || e.key === ' ')) { put(i, where[i] ? '' : on('L').length <= on('R').length ? 'L' : 'R'); e.preventDefault(); } });
      function reset() { cands = weighAll(spec); where = []; for (var i = 0; i < n; i++) where.push(''); left = spec.tries; log = []; sel = null; tip = 0; draw(); }
      ctx.btn('Start over', function () { reset(); ctx.sfx('click'); }, '', ctx.footL);
      var go = ctx.checkBtn('Weigh', weigh); reset();
      return { reset: reset, reveal: function () { reset(); left = 0; draw(); ctx.status(''); }, _t: { put: put, weigh: weigh, cands: function () { return cands; }, pick: function (i) { sel = i; draw(); } } };
    }, { weighAll: weighAll, weighTry: weighTry, weighMost: weighMost });

    /* ---------------------------------------------------------------- */
    /* divide: cut it into equal pieces                                  */
    /*   rows: ['A..B', '.#..', …] ('#' no land, '.' plain, a letter: something standing there) */
    /*   parts: 4; each: 'AB' (every piece holds one of each letter; 'AAB' two A’s); same: true (one shape, turned or flipped) */
    /*   marks: { A: { svg (24 × 24), label } }; colors                  */
    /* ---------------------------------------------------------------- */
    function divCells(spec) { var o = []; spec.rows.forEach(function (r, y) { r.split('').forEach(function (c, x) { if (c !== '#') o.push([x, y, c]); }); }); return o; }
    function divShape(cs) {   // one name for a shape, however it is turned or flipped
      var best = null;
      for (var t = 0; t < 8; t++) {
        var L = cs.map(function (c) { var x = c[0], y = c[1], k; if (t & 4) x = -x; for (k = 0; k < (t & 3); k++) { var z = x; x = -y; y = z; } return [x, y]; });
        var mx = Math.min.apply(null, L.map(function (c) { return c[0]; })), my = Math.min.apply(null, L.map(function (c) { return c[1]; }));
        var s = L.map(function (c) { return (c[1] - my) * 32 + c[0] - mx; }).sort(function (a, b) { return a - b; }).join(); if (best == null || s < best) best = s;
      }
      return best;
    }
    function divWhole(cs) { var k = {}, seen = {}, q = [cs[0]], n = 0; cs.forEach(function (c) { k[c[0] + ',' + c[1]] = c; }); seen[cs[0][0] + ',' + cs[0][1]] = 1; while (q.length) { var c = q.pop(); n++; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var j = (c[0] + d[0]) + ',' + (c[1] + d[1]); if (k[j] && !seen[j]) { seen[j] = 1; q.push(k[j]); } }); } return n === cs.length; }
    function divHolds(spec, cs) { var want = String(spec.each || '').split('').sort().join(''), got = cs.map(function (c) { return c[2]; }).filter(function (c) { return c !== '.'; }).sort().join(''); return !spec.each || want === got; }
    // map: { 'x,y': part number } → '' when right, else what is wrong with it
    function divCheck(spec, map) {
      var P = {}, cells = divCells(spec), size = cells.length / spec.parts;
      for (var i = 0; i < cells.length; i++) { var v = map[cells[i][0] + ',' + cells[i][1]]; if (v == null) return 'Some of it belongs to nobody yet.'; (P[v] = P[v] || []).push(cells[i]); }
      var L = Object.keys(P).map(function (k) { return P[k]; });
      if (L.length !== spec.parts) return 'There should be ' + num(spec.parts).toLowerCase() + ' pieces.';
      if (L.some(function (c) { return c.length !== size; })) return 'The pieces aren’t the same size.';
      if (L.some(function (c) { return !divWhole(c); })) return 'One piece is in two parts.';
      if (spec.same !== false && L.some(function (c) { return divShape(c) !== divShape(L[0]); })) return 'The pieces aren’t the same shape.';
      if (L.some(function (c) { return !divHolds(spec, c); })) return 'One piece doesn’t have what it should.';
      return '';
    }
    function divSolve(spec, most) {   // → answers, each a map like divCheck’s
      var cells = divCells(spec), size = cells.length / spec.parts, by = {}, out = [], steps = 0; most = most || 2; if (size % 1) return out;
      cells.forEach(function (c) { by[c[0] + ',' + c[1]] = c; });
      var need = {}; String(spec.each || '').split('').forEach(function (c) { need[c] = (need[c] || 0) + 1; });
      function pieces(first, map) {   // every connected piece of the right size that holds `first`, from what is free
        var got = [], seen = {};
        (function grow(cur, edge, count) {
          if (++steps > 4e6) return;
          if (cur.length === size) { if (!spec.each || divHolds(spec, cur)) got.push(cur.slice()); return; }
          for (var i = 0; i < edge.length; i++) {
            var c = edge[i], k = c[0] + ',' + c[1], m = c[2]; if (seen[k]) continue;
            if (spec.each && m !== '.' && (count[m] || 0) >= (need[m] || 0)) continue;
            var cn = count; if (m !== '.') { cn = {}; for (var z in count) cn[z] = count[z]; cn[m] = (cn[m] || 0) + 1; }
            var more = edge.slice(i + 1); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var j = (c[0] + d[0]) + ',' + (c[1] + d[1]); if (by[j] && map[j] == null && !seen[j] && !cur.some(function (q) { return q === by[j]; }) && more.indexOf(by[j]) < 0 && edge.indexOf(by[j]) < 0) more.push(by[j]); });
            seen[k] = 1; cur.push(c); seen[k] = 1; grow(cur, more, cn); cur.pop();
            // tried with this square; now without it
          }
          for (i = 0; i < edge.length; i++) delete seen[edge[i][0] + ',' + edge[i][1]];
        })([], [first], {});
        return got;
      }
      (function next(map, part, shape) {
        if (out.length >= most || steps > 4e6) return;
        var f = cells.filter(function (c) { return map[c[0] + ',' + c[1]] == null; })[0]; if (!f) { out.push(map); return; }
        pieces(f, map).forEach(function (cs) { var s = spec.same === false ? '' : divShape(cs); if (shape != null && s !== shape) return; var m = {}; for (var k in map) m[k] = map[k]; cs.forEach(function (c) { m[c[0] + ',' + c[1]] = part; }); next(m, part + 1, s); });
      })({}, 0, null);
      return out;
    }
    var DIV_C = ['#e3a18f', '#93bfae', '#a9b7e0', '#e5c878', '#c6a6cf', '#a8c98c', '#d8b08a', '#9cc8d4'];
    var DIV_M = { A: '<path d="M12 3l6 9h-3.4l4 6H5.4l4-6H6zM10.6 18h2.8v3.4h-2.8z" fill="#3f6b4a"/>', B: '<circle cx="12" cy="12" r="7" fill="#4a78a8"/><path d="M8 11q2-2 4 0t4 0M8 14.4q2-2 4 0t4 0" fill="none" stroke="#fff" stroke-width="1.4"/>', C: '<path d="M4 12l8-7 8 7v8H4z" fill="#8f4a3c"/><path d="M10 20v-5h4v5z" fill="#f3e6d0"/>', D: '<path d="M12 3.4l2.7 5.6 6.1.8-4.5 4.2 1.2 6.1L12 17.1l-5.5 3 1.2-6.1L3.2 9.8l6.1-.8z" fill="#b8860b"/>' };
    Mini.add('divide', function (ctx, spec) {
      var cells = divCells(spec), W = Math.max.apply(null, spec.rows.map(function (r) { return r.length; })), H = spec.rows.length, map = {}, cur = 0, back = [], cs = arr(spec.colors).length ? spec.colors : DIV_C, U_ = 40;
      var svg = svgIn(ctx, 'kpm-dv', W * U_ + 6, H * U_ + 6, '<g transform="translate(3 3)">' + cells.map(function (c) { var m = c[2] !== '.' && (((spec.marks || {})[c[2]] || {}).svg || DIV_M[c[2]] || ''); return '<g class="kpm-dv-c" data-k="' + c[0] + ',' + c[1] + '" tabindex="0" role="button" aria-label="' + esc('Row ' + (c[1] + 1) + ', column ' + (c[0] + 1) + (m ? ', ' + (((spec.marks || {})[c[2]] || {}).label || c[2]) : '')) + '"><rect x="' + c[0] * U_ + '" y="' + c[1] * U_ + '" width="' + U_ + '" height="' + U_ + '"/>' + (m ? '<g transform="translate(' + (c[0] * U_ + 8) + ' ' + (c[1] * U_ + 8) + ')">' + m + '</g>' : '') + '</g>'; }).join('') + '<path class="kpm-dv-w"/></g>', spec.title || 'A piece of land');
      var pal = ctx.body.appendChild(h('div', 'kpm-dv-pal')), wall = svg.querySelector('.kpm-dv-w'), size = cells.length / spec.parts;
      for (var i = 0; i < spec.parts; i++) (function (i) { var b = ctx.btn('<i style="background:' + cs[i % cs.length] + '"></i><b></b>', function () { cur = i; ctx.sfx('tick'); draw(); }, 'kpm-dv-p', pal); b.setAttribute('aria-label', 'Piece ' + (i + 1)); })(i);
      function draw() {
        Array.prototype.forEach.call(svg.querySelectorAll('.kpm-dv-c'), function (g) { var v = map[g.getAttribute('data-k')]; g.firstChild.style.fill = v == null ? '' : cs[v % cs.length]; });
        var d = ''; cells.forEach(function (c) { var k = c[0] + ',' + c[1], v = map[k]; [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(function (q, j) { var o = (c[0] + q[0]) + ',' + (c[1] + q[1]), there = cells.some(function (z) { return z[0] + ',' + z[1] === o; }); if (there && (map[o] === v || j > 1)) return; var x = c[0] * U_, y = c[1] * U_; d += j === 0 ? 'M' + (x + U_) + ' ' + y + 'v' + U_ : j === 1 ? 'M' + x + ' ' + (y + U_) + 'h' + U_ : j === 2 ? 'M' + x + ' ' + y + 'v' + U_ : 'M' + x + ' ' + y + 'h' + U_; }); });
        wall.setAttribute('d', d);
        Array.prototype.forEach.call(pal.children, function (b, i) { var n = 0; for (var k in map) if (map[k] === i) n++; b.classList.toggle('is-on', cur === i); b.setAttribute('aria-pressed', cur === i); b.lastChild.textContent = n + '/' + size; b.classList.toggle('is-full', n === size); });
        undo.disabled = again.disabled = !back.length;
      }
      var last = '';
      function check() {
        if (cells.some(function (c) { return map[c[0] + ',' + c[1]] == null; })) { ctx.status(''); last = ''; return; }
        var w = divCheck(spec, map), k = JSON.stringify(map); if (k === last) return; last = k;
        if (!w) soon(ctx, function () { ctx.win({ map: map }, spec.winSfx || 'solve'); }, 450); else ctx.status(w, 'warn');
      }
      var held = null;
      function paint(k) { if (!k || !held) return; if (held.off) { if (map[k] === held.v) { delete map[k]; draw(); } return; } if (map[k] === cur) return; map[k] = cur; ctx.sfx('tick'); ctx.haptic(3); draw(); }
      var cellAt = function (e) { var q = at(svg, e), x = Math.floor((q[0] - 3) / U_), y = Math.floor((q[1] - 3) / U_), k = x + ',' + y; return cells.some(function (c) { return c[0] === x && c[1] === y; }) ? k : null; };
      dragger(ctx, svg, {
        down: function (e) { var k = cellAt(e); if (!k) return false; back.push(JSON.stringify(map)); held = { off: map[k] === cur, v: map[k], q: at(svg, e) }; paint(k); },
        move: function (e) { if (!held) return; var q = at(svg, e), n = Math.max(1, Math.ceil(Math.hypot(q[0] - held.q[0], q[1] - held.q[1]) / 14)); for (var i = 1; i <= n; i++) { var x = Math.floor((held.q[0] + (q[0] - held.q[0]) * i / n - 3) / U_), y = Math.floor((held.q[1] + (q[1] - held.q[1]) * i / n - 3) / U_); if (cells.some(function (c) { return c[0] === x && c[1] === y; })) paint(x + ',' + y); } held.q = q; },
        up: function () {
          held = null; if (back[back.length - 1] === JSON.stringify(map)) back.pop();
          // a full piece moves the brush on to one that isn't
          var n = 0; for (var k in map) if (map[k] === cur) n++;
          if (n >= size) for (var i = 1; i < spec.parts; i++) { var j = (cur + i) % spec.parts, m = 0; for (k in map) if (map[k] === j) m++; if (m < size) { cur = j; break; } }
          draw(); check();
        }
      });
      keys(ctx, svg, '.kpm-dv-c', function (g) { var k = g.getAttribute('data-k'); back.push(JSON.stringify(map)); if (map[k] === cur) delete map[k]; else map[k] = cur; ctx.sfx('tick'); draw(); check(); });
      var undo = ctx.btn('Undo', function () { if (back.length) { map = JSON.parse(back.pop()); ctx.sfx('click'); draw(); check(); } }, '', ctx.footL), again = ctx.btn('Start over', function () { map = {}; back = []; cur = 0; ctx.sfx('click'); ctx.status(''); draw(); }, '', ctx.footL);
      draw();
      ctx.status(spec.startText || 'Pick a color and paint a piece.');
      return { reset: function () { map = {}; back = []; cur = 0; draw(); }, reveal: function () { map = divSolve(spec, 1)[0] || {}; back = []; draw(); }, _t: { set: function (m) { map = m; draw(); check(); }, map: function () { return map; } } };
    }, { divCheck: divCheck, divSolve: divSolve, divShape: divShape });
  }

  // ------------------------------------------------------------------ what one knows and another does
  function GAMES4(Mini, K, U) {
    var h = K.h, esc = K.esc, arr = U.arr, still = U.still, at = U.at, svgIn = U.svgIn, keys = U.keys;

    /* ---------------------------------------------------------------- */
    /* keys: a word, letter by letter                                    */
    /*   ask: the question over it; min: 3, max: 14 letters              */
    /*   answer: 'marigold' (or several): it is checked (near: as in answer) */
    /*   no answer: it is any word you like, and the game hands it on (cmd: 'whisper {value}', commitLabel) */
    /* ---------------------------------------------------------------- */
    var ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
    var bare = function (x) { return String(x == null ? '' : x).toLowerCase().replace(/[^a-z]/g, ''); };
    function keysRight(spec, v) { return !!bare(v) && arr(spec.answer).some(function (a) { return bare(a) === bare(v); }); }
    Mini.add('keys', function (ctx, spec) {
      var val = '', min = spec.min || 3, max = spec.max || 14, asks = spec.answer != null, check = null;
      var wrap = ctx.body.appendChild(h('div', 'kpm-ky' + (spec.look ? ' is-' + spec.look : '')));
      if (spec.ask) wrap.appendChild(h('div', 'kpm-ans-q', spec.ask));
      var out = wrap.appendChild(h('div', 'kpm-ky-out')); out.setAttribute('role', 'status'); out.setAttribute('aria-live', 'polite');
      var pad = wrap.appendChild(h('div', 'kpm-ky-pad'));
      function show() {
        out.innerHTML = val.split('').map(function (c) { return '<span>' + c.toUpperCase() + '</span>'; }).join('') + (val.length < max && !ctx.solved ? '<i></i>' : '');
        out.setAttribute('aria-label', val || 'Nothing yet');
        if (check) check.disabled = val.length < min;
        else ctx.call('change', val.length >= min ? val : null);
      }
      function type(k) {
        if (ctx.locked || ctx.solved) return;
        if (k === '⌫') { if (!val) return; val = val.slice(0, -1); } else if (val.length >= max) { ctx.status('That’s as long as it can be.'); return; } else val += k;
        ctx.sfx('tick'); ctx.haptic(4); ctx.status(''); show();
      }
      ROWS.forEach(function (r, i) {
        var row = pad.appendChild(h('div', 'kpm-ky-row'));
        r.split('').forEach(function (c) { ctx.btn(c.toUpperCase(), function () { type(c); }, 'kpm-ky-k', row); });
        if (i === 2) ctx.btn('⌫', function () { type('⌫'); }, 'kpm-ky-k is-back', row).setAttribute('aria-label', 'Rub out');
      });
      if (asks) check = ctx.checkBtn(spec.checkLabel || 'That’s the word', function () {
        if (val.length < min) return;
        if (keysRight(spec, val)) { ctx.win({ answer: val }, spec.winSfx || 'solve'); return; }
        var near = spec.near && spec.near[val];
        ctx.fail(near || spec.failText || 'That isn’t it.', out); val = ''; show();
      });
      ctx.on(document, 'keydown', function (e) {
        if (ctx.locked || e.ctrlKey || e.metaKey || e.altKey || !ctx.root.offsetParent) return;
        if (/^(input|textarea|select)$/i.test(e.target.tagName || '') || e.target.isContentEditable) return;
        if (/^[a-z]$/i.test(e.key)) type(e.key.toLowerCase());
        else if (e.key === 'Backspace') type('⌫');
        else if (e.key === 'Enter' && check && !check.disabled && !(e.target.closest && e.target.closest('button'))) check.click();
        else return;
        e.preventDefault(); e.stopPropagation();
      }, true);
      show();
      if (spec.startText) ctx.status(spec.startText);
      return {
        reset: function () { val = ''; show(); },
        reveal: function () { if (asks) val = bare(arr(spec.answer)[0]); show(); },
        _t: { type: type, set: function (v) { val = bare(v); show(); }, val: function () { return val; }, check: function () { if (check) check.click(); } }
      };
    }, { keysRight: keysRight });

    /* ---------------------------------------------------------------- */
    /* walk: the one safe way over, square by square                     */
    /*   cols: 7, rows: 8; a square is a letter and a number, 'A1' the top left */
    /*   start, goal: 'A8', 'F1'; walls: ['C3', …] stop you; deep: ['B1', …] let you in, and you begin again */
    /*   closed: squares that are seen to be shut (the tower's own wall)  */
    /*   svg: the picture under it (cols × 44 by rows × 44); look: 'ice'  */
    /*   deepText, wallText, goalLabel, startText                        */
    /* ---------------------------------------------------------------- */
    var AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', STEP = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    function sq(name) { return [AZ.indexOf(String(name).charAt(0)), +String(name).slice(1) - 1]; }
    function sqName(x, y) { return AZ.charAt(x) + (y + 1); }
    function walkBad(spec) { var o = {}; [['walls', 'wall'], ['deep', 'deep'], ['closed', 'shut']].forEach(function (k) { arr(spec[k[0]]).forEach(function (s) { o[s] = k[1]; }); }); return o; }
    // every way over that never steps on a square twice, up to `most` of them (the shortest first is not promised)
    function walkSolve(spec, most) {
      var bad = walkBad(spec), W = spec.cols, H = spec.rows, out = [], seen = {}, s = sq(spec.start);
      (function rec(x, y, p) {
        if (out.length >= (most || 2)) return;
        if (sqName(x, y) === spec.goal) { out.push(p); return; }
        STEP.forEach(function (d) { var X = x + d[0], Y = y + d[1], k = sqName(X, Y); if (X < 0 || Y < 0 || X >= W || Y >= H || bad[k] || seen[k]) return; seen[k] = 1; rec(X, Y, p.concat(k)); delete seen[k]; });
      })(s[0], s[1], (seen[spec.start] = 1, [spec.start]));
      return out;
    }
    Mini.add('walk', function (ctx, spec) {
      var C = 44, M = 16, W = spec.cols, H = spec.rows, bad = walkBad(spec), me = spec.start, known = {}, trail = [me], falls = 0, ids = [];
      for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) ids.push(sqName(x, y));
      ctx.noCool = true;
      var pos = function (k) { var p = sq(k); return [M + p[0] * C, M + p[1] * C]; }, mid = function (k) { var p = pos(k); return [p[0] + C / 2, p[1] + C / 2]; };
      var svg = svgIn(ctx, 'kpm-wk' + (spec.look ? ' is-' + spec.look : ''), W * C + M + 4, H * C + M + 4,
        '<g transform="translate(' + M + ' ' + M + ')" class="kpm-wk-pic">' + (spec.svg || '') + '</g>' +
        ids.slice(0, W).map(function (k) { return '<text class="kpm-wk-ax" x="' + mid(k)[0] + '" y="11">' + k.charAt(0) + '</text>'; }).join('') +
        ids.filter(function (k) { return k.charAt(0) === 'A'; }).map(function (k) { return '<text class="kpm-wk-ax" x="7" y="' + (mid(k)[1] + 3.5) + '">' + k.slice(1) + '</text>'; }).join('') +
        ids.map(function (k) { var p = pos(k); return '<g class="kpm-wk-c" data-k="' + k + '" transform="translate(' + p[0] + ' ' + p[1] + ')" tabindex="-1" role="button" aria-label="' + k + '"><rect x="1" y="1" width="' + (C - 2) + '" height="' + (C - 2) + '" rx="5"/><g class="kpm-wk-m"></g></g>'; }).join('') +
        '<path class="kpm-wk-trail"/><g class="kpm-wk-me"><circle class="kpm-wk-glow" r="70"/><circle class="kpm-wk-lamp" r="8"/></g>', spec.title);
      var cell = {}, path = svg.querySelector('.kpm-wk-trail'), lamp = svg.querySelector('.kpm-wk-me');
      Array.prototype.forEach.call(svg.querySelectorAll('.kpm-wk-c'), function (g) { cell[g.getAttribute('data-k')] = g; });
      var MARK = { deep: '<path d="M10 25q4-4 8 0t8 0 8 0M10 32q4-4 8 0t8 0 8 0M10 18q4-4 8 0t8 0 8 0"/>', wall: '<path d="M8 14h28v7H8zM8 21h28v7H8zM8 28h28v7H8zM18 14v7M28 14v7M13 21v7M23 21v7M32 21v7M18 28v7M28 28v7"/>' };
      var beside = function (k) { var a = sq(k), b = sq(me); return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1; };
      function draw() {
        ids.forEach(function (k) {
          var g = cell[k], open = beside(k) && bad[k] !== 'shut' && !ctx.solved, c = 'kpm-wk-c' + (k === me ? ' is-me' : '') + (open ? ' is-by' : '') + (known[k] ? ' is-' + known[k] : '') + (bad[k] === 'shut' ? ' is-shut' : '') + (k === spec.goal ? ' is-goal' : '') + (trail.indexOf(k) >= 0 ? ' is-trod' : '');
          g.setAttribute('class', c); g.setAttribute('tabindex', open || k === me ? '0' : '-1');
          g.lastChild.innerHTML = known[k] ? MARK[known[k]] : '';
          g.setAttribute('aria-label', k + (k === me ? ', where you stand' : known[k] === 'deep' ? ', deep' : known[k] === 'wall' ? ', stone' : k === spec.goal ? ', ' + (spec.goalLabel || 'the other side') : ''));
        });
        path.setAttribute('d', trail.length > 1 ? 'M' + trail.map(function (k) { return mid(k).join(' '); }).join('L') : '');
        lamp.setAttribute('transform', 'translate(' + mid(me).join(' ') + ')');
      }
      function step(k) {
        if (ctx.locked || ctx.solved || k === me) return;
        if (!beside(k)) { ctx.status('One step at a time.'); ctx.sfx('tick'); return; }
        if (bad[k] === 'shut') return;
        if (bad[k] === 'wall') { known[k] = 'wall'; draw(); ctx.sfx('drop'); ctx.haptic(14); ctx.status(spec.wallText || 'Stone, under the surface. Not that way.', 'warn'); return; }
        if (bad[k] === 'deep') {
          known[k] = 'deep'; falls++; me = k; draw(); ctx.sfx('water'); ctx.haptic(30); ctx.locked = true;
          ctx.shake(svg.parentNode); ctx.status(arr(spec.deepText)[(falls - 1) % (arr(spec.deepText).length || 1)] || 'In to the waist. You get yourself out, and begin again.', 'neg');
          ctx.later(function () { ctx.locked = false; me = spec.start; trail = [me]; draw(); }, still() ? 0 : 900);
          return;
        }
        var i = trail.indexOf(k); if (i >= 0) trail = trail.slice(0, i + 1); else trail.push(k);
        me = k; ctx.sfx('tick'); ctx.haptic(5); draw(); ctx.status('');
        if (k === spec.goal) { ctx.locked = true; ctx.later(function () { ctx.locked = false; ctx.win({ path: trail }, spec.winSfx || 'solve'); }, still() ? 0 : 500); }
      }
      ctx.on(svg, 'click', function (e) { if (ctx.locked) return; var q = at(svg, e), X = Math.floor((q[0] - M) / C), Y = Math.floor((q[1] - M) / C); if (X < 0 || Y < 0 || X >= W || Y >= H) return; step(sqName(X, Y)); });
      ctx.on(ctx.root, 'keydown', function (e) {
        var a = K.arrowKey(e); if (!a || ctx.locked || /^(input|textarea|select)$/i.test(e.target.tagName || '')) return;
        var p = sq(me), d = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[a], X = p[0] + d[0], Y = p[1] + d[1];
        e.preventDefault(); if (X < 0 || Y < 0 || X >= W || Y >= H) return;
        step(sqName(X, Y)); if (cell[me]) try { cell[me].focus({ preventScroll: true }); } catch (x) { /* ignore */ }
      });
      keys(ctx, svg, '.kpm-wk-c', function (g) { step(g.getAttribute('data-k')); });
      draw();
      ctx.status(spec.startText || 'Tap the next square.');
      return {
        reset: function () { me = spec.start; trail = [me]; known = {}; falls = 0; draw(); },
        reveal: function () { trail = walkSolve(spec, 1)[0] || [spec.start]; me = trail[trail.length - 1]; draw(); },
        _t: { step: step, me: function () { return me; }, known: function () { return known; }, falls: function () { return falls; } }
      };
    }, { walkSolve: walkSolve });
  }

  if (typeof module !== 'undefined' && module.exports) { var M0 = require('./keepers-mini.js'); install(M0); module.exports = M0; }
  if (root) {
    root.__KeepersGames = { install: install };
    if (root.__KeepersMini) install(root.__KeepersMini); else (root.__KeepersMiniMore = root.__KeepersMiniMore || []).push(install);
  }
})(typeof window !== 'undefined' ? window : null);
