/* START PICTURE, the saving half (the showing half is the first thing in txt.html's <body>).
 *
 * The scripts need a moment before the note is drawn. So that nobody looks at a blank page
 * meanwhile, the app's look is kept from the last time: the markup of what was on screen (menu bar,
 * toolbar, the first lines of the note, footer) with the style rules it uses. The next start puts
 * that up with its first frame and takes it away once the real thing is drawn underneath.
 *
 * Kept twice. In the page that the worker hands out ("the start page" in sw.js), between its two
 * marks, ready to be drawn: that is what a start shows first. And in localStorage under
 * 'cade-start', from which the first script of the page then sees whether it is still right, or,
 * without a worker or for another room, puts it up itself. One picture, about 60 KB:
 *   { v, at, room, secret, narrow, css, k, html: {attributes}, body: {attributes}, page, gutter, lines: [[text, markup], …], rest }
 *   at      a number for all of the rest: the same in both places when they are the same
 *   secret  a room whose text must not be in it (below)
 *   narrow  taken on a narrow screen (the app puts other things in its bars there)
 *   k       what the style rules were collected for: as long as that is the same they are kept
 *   page    the markup, with LINES where the note's lines go and GUTTER where their numbers go
 *   lines   the note's first lines: the text each piece stands for (line ends included) and its
 *           markup. The start uses them only as far as the text is still what the note begins with;
 *           from there on the note's present text is shown plain.
 *   rest    the height of everything below the kept lines (so the scroll bar has its size)
 * Rooms with a password and rooms that keep no copy on this device: no lines, ever.
 *
 * Loaded by txt.html when the page is idle. Nothing depends on it: without a picture the app
 * starts as it always did. */
(function () {
  'use strict';
  const KEY = 'cade-start', V = 2, LINES = '<!--lines-->', GUTTER = '<!--gutter-->', NARROW = '(max-width: 768px)';
  const PARTS = '.menubar, .mobile-toolbar, .find-panel, .editor-wrap, .mobile-scroll-btns, .footer, #side-nav, #readonly-badge, .cade-tp, .cade-mk';
  // What the body may be marked with while its picture is taken: things that are still so after the
  // next start. Anything else (a dialog mode, zen, a split view, a drag …): not now.
  const LASTING = /^(sidebar-on|sidebar-slim|inbox-room|inbox-list|readonly|ed-capped|no-activeline|dg-todo-room|dg-list-on|cade-tp-on|cade-mk-on)$/;
  const PASSING = /^(game-open|kb-noselect|em-noselect)$/;
  const TAGS = new Set(('a abbr address article aside b bdi blockquote br button caption circle cite clippath code col colgroup dd defs del details dfn div dl dt ellipse em fieldset figcaption figure form '
    + 'footer g h1 h2 h3 h4 h5 h6 header hr i img input ins kbd label legend li line lineargradient main mark meter nav ol option output p path polygon polyline pre progress q '
    + 'radialgradient rect s samp section select small span stop strong sub summary sup svg table tbody td text textarea tfoot th thead time tr tspan u ul var wbr').split(' '));
  const VOID = /^(br|col|hr|img|input|wbr)$/;
  const ATTR = /^(class|id|style|hidden|type|role|dir|lang|disabled|placeholder|colspan|rowspan|viewbox|d|fill|stroke|points|transform|width|height|preserveaspectratio|opacity|offset|[xyr]|[xy][12]|[cr][xy])$|^(aria|data|stroke|fill|font|text|clip|stop)-/i;
  const DOT = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // ---- the markup ------------------------------------------------------------
  function attributes(el, extra) {
    let out = '';
    for (const a of el.attributes) {
      let v = a.value;
      if (!ATTR.test(a.name)) continue;
      if (a.name === 'class') { v = v.replace(LATER, ''); if (extra && extra.cls) v = extra.cls(v); }
      if (a.name === 'style') { if (/url\(/i.test(v)) v = v.replace(/url\((?:"[^"]*"|'[^']*'|[^)]*)\)/gi, 'none'); if (extra && extra.style) v = v.replace(/;?\s*$/, ';') + extra.style; }
      out += ' ' + a.name + (v === '' ? '' : '="' + esc(v) + '"');
    }
    if (extra && extra.style && !el.hasAttribute('style')) out += ' style="' + esc(extra.style) + '"';
    return out + (extra && extra.more || '');
  }
  const px = n => Math.round(n * 100) / 100 + 'px';
  const size = el => { const r = el.getBoundingClientRect(); return 'width:' + px(r.width) + ';height:' + px(r.height) + ';'; };
  // What a start can't know yet looks in the picture as it does when the app starts.
  const FRESH = { 'sync-dot': v => v.replace(/(^|\s)(connected|connecting|offline)(?=\s|$)/g, '') };
  const noOpen = v => v.replace(/(^|\s)open(?=\s|$)/g, '');
  const noActive = v => v.replace(/(^|\s)cm-active(Line|LineGutter)(?=\s|$)/g, '');
  const LATER = /(^|\s)cm-misspelled(?=\s|$)/g;   // marked long after the start

  // One element as markup. Hidden ones stay as empty shells (the style rules may count them);
  // what is far below the screen becomes one block of its height.
  function put(el, ctx) {
    const tag = el.localName, cs = getComputedStyle(el);
    if (el.classList.contains('cm-tooltip')) return '';
    if (cs.display === 'none') return shell(el, tag);
    if (el.classList.contains('open') && /dropdown|find-panel|menu/.test(el.className)) { ctx.passing = true; return ''; }
    if (!TAGS.has(tag.toLowerCase())) return '<span' + attributes(el, { style: 'display:' + (cs.display === 'inline' ? 'inline-block' : cs.display) + ';' + size(el) }) + '></span>';
    if (tag === 'img') { const src = el.getAttribute('src') || ''; return '<img' + attributes(el, { style: size(el), more: ' src="' + (/^data:image\//.test(src) && src.length < 3000 ? esc(src) : DOT) + '"' }) + '>'; }
    if (tag === 'input' && /^(checkbox|radio)$/.test(el.type)) return '<input' + attributes(el, { more: el.checked ? ' checked' : '' }) + '>';
    if (tag === 'input' || tag === 'textarea') {
      const first = el.defaultValue || '';
      if (el.value !== first) ctx.passing = true;
      return '<' + tag + attributes(el, { style: size(el), more: tag === 'input' && first ? ' value="' + esc(first) + '"' : '' }) + '>' + (tag === 'input' ? '' : esc(first) + '</textarea>');
    }
    if (VOID.test(tag)) return '<' + tag + attributes(el) + '>';
    if (tag === 'select') { const o = el.selectedOptions[0]; return '<select' + attributes(el, { style: size(el) }) + '>' + (o ? '<option selected>' + esc(o.textContent) + '</option>' : '') + '</select>'; }
    if (el.classList.contains('cm-content')) return '<' + tag + attributes(el) + '>' + LINES + '</' + tag + '>';
    if (el.classList.contains('cm-cursorLayer') || el.classList.contains('cm-selectionLayer')) return shell(el, tag);
    if (ctx.secret && el.parentNode.classList.contains('editor-wrap') && !el.classList.contains('cm-editor')) return shell(el, tag);
    let extra = null;
    if (el.classList.contains('cm-gutters')) {
      if (!ctx.secret) ctx.gutter = '<' + tag + attributes(el, { style: 'min-height:' + px(el.offsetHeight) + ';' }) + '>' + kids(el, ctx, cs) + '</' + tag + '>';
      return GUTTER;
    }
    if (el.classList.contains('cm-gutterElement')) extra = { cls: firstNumber(el) ? v => noActive(v) + ' cm-activeLineGutter' : noActive };
    else if (FRESH[el.id]) extra = { cls: FRESH[el.id] };
    return '<' + tag + attributes(el, extra) + '>' + kids(el, ctx, cs) + '</' + tag + '>';
  }
  // (a gutter begins with an unseen element that gives it its width)
  const firstNumber = el => el.parentNode.classList.contains('cm-lineNumbers') && el === el.parentNode.children[1];
  function shell(el, tag) {
    const t = TAGS.has(tag.toLowerCase()) ? tag : 'span';
    return '<' + t + attributes(el, { cls: noOpen }) + '>' + (VOID.test(t) ? '' : '</' + t + '>');
  }
  function kids(el, ctx, cs) {
    let out = '';
    const long = el.childElementCount > 8 && (cs.display === 'block' || (cs.display === 'flex' && cs.flexDirection === 'column')), shift = ctx.shift;
    ctx.shift += el.scrollTop || 0;   // (it starts at its top)
    for (let n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3) { out += esc(n.data); continue; }
      if (n.nodeType !== 1) continue;
      if (long) {
        const top = n.getBoundingClientRect().top;
        if (top + ctx.shift > ctx.low) { out += '<div style="flex:none;height:' + px(Math.max(0, el.lastElementChild.getBoundingClientRect().bottom - top)) + '"></div>'; break; }
      }
      out += put(n, ctx);
    }
    ctx.shift = shift;
    return out;
  }

  // The note's first lines, each with the text it stands for. A piece begins where a line of the
  // page begins at a line of the note; blocks between lines (a picture, a table) go with the piece
  // before them.
  function lines(editor, ctx) {
    const box = editor.contentDOM, doc = editor.state.doc, out = [];
    if (editor.viewport.from !== 0) return null;
    const boxRect = box.getBoundingClientRect(), low = boxRect.top + ctx.high * 1.35;
    let from = 0, html = '', end = boxRect.bottom;
    const close = to => { if (html) out.push([doc.sliceString(from, to), html]); from = to; html = ''; };
    for (const el of box.children) {
      if (el.classList.contains('cm-gap')) { close(posAt(editor, el)); end = el.getBoundingClientRect().top; return { list: out, rest: boxRect.bottom - end }; }
      const at = posAt(editor, el), r = el.getBoundingClientRect();
      if (at > from && doc.lineAt(at).from === at) {
        close(at);
        if (r.top > low) return { list: out, rest: boxRect.bottom - r.top };
      }
      const line = el.classList.contains('cm-line'), first = line && at === 0;
      html += line ? '<' + el.localName + attributes(el, { cls: first ? v => noActive(v) + ' cm-activeLine' : noActive }) + '>' + kids(el, ctx, { display: 'inline' }) + '</' + el.localName + '>' : put(el, ctx);
    }
    close(doc.length);
    return { list: out, rest: 0 };
  }
  function posAt(editor, el) { try { return editor.posAtDOM(el, 0); } catch (e) { return editor.state.doc.length; } }

  // ---- the style rules it uses -------------------------------------------------
  // `find` answers whether a selector matches anything in the picture. Rules of the page's own style
  // that only name the colors are left out: they reach into the picture from outside, in the colors
  // of the day.
  function split(sel) {
    const out = []; let depth = 0, from = 0;
    for (let i = 0; i < sel.length; i++) { const c = sel[i]; if (c === '(' || c === '[') depth++; else if (c === ')' || c === ']') depth--; else if (c === ',' && !depth) { out.push(sel.slice(from, i)); from = i + 1; } }
    out.push(sel.slice(from));
    return out.map(s => s.trim()).filter(Boolean);
  }
  // In the picture <html> and <body> have names of their own: a page can be given only one of each.
  const renamed = s => s.replace(/:root\b/g, 'html').replace(/(^|[\s>+~(,])(html|body)(?![\w-])/g, '$1cade-$2');
  // The selector for asking the page: without its pseudo-elements, and for either theme (the next
  // start may have the other one).
  function plain(sel) {
    const s = sel.replace(/::?(before|after|first-line|first-letter)\b/gi, '').replace(/::[\w-]+(\([^)]*\))?/g, '')
      .replace(/:not\(\s*\[data-theme[^\]]*\]\s*\)/g, '').replace(/(^|[\s>+~(,])(?::root|html)?\[data-theme[^\]]*\]/g, '$1html').replace(/\[data-theme[^\]]*\]/g, '').trim();
    return s.replace(/([>+~\s])$/, '$1*') || '*';
  }
  // The shorthands a property may have come from.
  function shorthands(p) {
    const m = /^border-(top|right|bottom|left)-(color|width|style)$/.exec(p);
    if (m) return ['border-' + m[1], 'border-' + m[2], 'border'];
    if (/^border-.*-radius$/.test(p)) return ['border-radius'];
    if (/^(top|right|bottom|left)$/.test(p)) return ['inset'];
    if (/^(row|column)-gap$/.test(p)) return ['gap'];
    return [p.split('-')[0]];   // (background-color: background, padding-left: padding, …)
  }
  function decls(style, el, o) {
    let css = style.cssText;
    if (!/:\s*;/.test(css)) return css;
    // A shorthand made of variables that a later line overrides in part: the browser hands its
    // parts back empty. The other shorthands are there whole; of this one take what it came to on
    // the element, a color by the name it has (the next start may be in the other theme).
    const live = el && o.computed(el), done = new Set();
    css = '';
    for (let i = 0; i < style.length; i++) {
      const p = style[i], end = (style.getPropertyPriority(p) ? '!important' : '') + ';';
      let v = style.getPropertyValue(p);
      if (!v) {
        const s = shorthands(p).find(x => done.has(x) || style.getPropertyValue(x));
        if (s) { if (!done.has(s)) css += s + ':' + style.getPropertyValue(s) + end; done.add(s); continue; }
        v = live ? live.getPropertyValue(p) : '';
        if (v && /color$/.test(p) && o.name) v = o.name(v, p) || v;
      }
      if (v) css += p + ':' + v + end;
    }
    return css;
  }
  // A rule of the page's own style that only gives the colors and sizes their names.
  function onlyNames(r) {
    if (!r.style || !/^(:root|\[data-theme="?\w+"?\])$/.test(r.selectorText || '')) return false;
    for (let i = 0; i < r.style.length; i++) if (!r.style[i].startsWith('--')) return false;
    return true;
  }
  function used(rules, find, o) {
    let out = '';
    for (const r of rules) {
      if (r.selectorText !== undefined && r.style) {
        if (o.own && onlyNames(r)) continue;
        const keep = [], hit = [];
        for (const s of split(r.selectorText)) { const p = plain(s); let el = null; try { el = find(p); } catch (e) {} if (el) { keep.push(renamed(s)); hit.push(p); } }
        if (!keep.length) continue;
        const css = decls(r.style, hit[0] && o.live(hit[0]), o);
        if (css) out += keep.join(',') + '{' + css + '}\n';
      } else if (r.cssRules && r.conditionText !== undefined && r.media) {
        if (/^\s*print\b/.test(r.conditionText)) continue;
        const inner = used(r.cssRules, find, o);
        if (inner) out += '@media ' + r.conditionText + '{' + inner + '}\n';
      } else if (r.cssRules && r.conditionText !== undefined && /^@supports/.test(r.cssText)) {
        if (o.supports(r.conditionText)) out += used(r.cssRules, find, o);
      }
    }
    return out;
  }
  function styles(pic, markup) {
    const d = document.implementation.createHTMLDocument('');
    for (const k in pic.html) d.documentElement.setAttribute(k, pic.html[k]);
    for (const k in pic.body) d.body.setAttribute(k, pic.body[k]);
    d.body.innerHTML = markup;
    const known = new Map(), find = s => { let v = known.get(s); if (v === undefined) known.set(s, v = d.querySelector(s)); return v; };
    const live = s => { try { return document.querySelector(s); } catch (e) { return null; } };
    let css = '', names = null;
    const own = ownStyles();
    // Which of the page's variables has this color? Of several, the one whose name fits best.
    const name = (color, p) => {
      if (!names) {
        names = [];
        const probe = document.body.appendChild(document.createElement('i')), cs = getComputedStyle(probe), all = new Set();
        probe.hidden = true;
        for (const s of own) for (const r of s.sheet ? s.sheet.cssRules : []) if (/^(:root|\[data-theme="?\w+"?\])$/.test(r.selectorText || '')) for (let i = 0; i < r.style.length; i++) if (r.style[i].startsWith('--')) all.add(r.style[i]);
        for (const n of all) { probe.style.color = ''; const none = cs.color; probe.style.color = 'var(' + n + ')'; if (cs.color !== none) names.push([cs.color, n]); }
        probe.remove();
      }
      const fit = names.filter(x => x[0] === color).map(x => x[1]), like = /^(border|outline)/.test(p) ? /border|divider|line/ : /^background/.test(p) ? /bg|surface/ : /text/;
      const best = fit.find(n => like.test(n)) || fit[0];
      return best ? 'var(' + best + ')' : '';
    };
    for (const sh of [...document.styleSheets, ...(document.adoptedStyleSheets || [])]) {
      let rules; try { if (sh.disabled || (sh.media && /^print$/.test(sh.media.mediaText))) continue; rules = sh.cssRules; } catch (e) { continue; }
      css += used(rules, find, { own: own.includes(sh.ownerNode), live, name, computed: el => getComputedStyle(el), supports: c => CSS.supports(c) });
    }
    return css;
  }
  // Which elements, classes and attributes there are: while that stays the same, so do the rules.
  function kind(markup) {
    const seen = new Set();
    for (const t of markup.match(/<[a-z][^>]*/g) || []) seen.add(t.replace(/ (?:style|value|src|d|points|title|placeholder|data-(?:i|id|room|sec|url|pos|line)|aria-label(?:ledby)?)="[^"]*"/g, ''));
    return document.styleSheets.length + ' ' + [...seen].sort().join('');
  }
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); }
  const ownStyles = () => [...document.querySelectorAll('style[data-app]')];   // (two in the start page)

  // ---- taking it -------------------------------------------------------------
  function attrs(el, cls) {
    const o = {};
    for (const a of el.attributes) if (/^(class|style|lang|dir|data-[\w-]+)$/.test(a.name) && a.name !== 'data-theme') o[a.name] = a.value;
    if (o.class !== undefined) { o.class = o.class.split(/\s+/).filter(cls).join(' '); if (!o.class) delete o.class; }
    return o;
  }
  // host: { editor, room(), secret(name) } from txt.html. last: the picture before this one.
  function take(host, last) {
    const b = document.body, marks = [...b.classList].filter(c => !PASSING.test(c));
    if (document.documentElement.classList.contains('cade-solo') || !marks.every(c => LASTING.test(c)) || document.querySelector('body > .modal-overlay.open')) return null;
    const room = host.room() || '', high = window.innerHeight, secret = !!host.secret(room), ctx = { high, low: high * 1.35, shift: 0, secret, gutter: '', passing: false };
    if (!high || !b.offsetWidth) return null;
    const pic = { v: V, room, secret, narrow: matchMedia(NARROW).matches, css: '', k: '', html: attrs(document.documentElement, c => !/^(cade-|cd-|start-pic$)/.test(c)), body: attrs(b, c => LASTING.test(c)), page: '', gutter: '', lines: [], rest: 0 };
    // The app pins the body to what the keyboard leaves of the screen: not part of the look.
    if (pic.body.style) { pic.body.style = pic.body.style.replace(/(^|;)\s*(height|top)\s*:[^;]*/g, ''); if (!/\S/.test(pic.body.style.replace(/;/g, ''))) delete pic.body.style; }
    for (const el of b.children) if (el.matches(PARTS)) pic.page += put(el, ctx);
    if (ctx.passing) return null;   // (an open menu, a filter that is set: the next start doesn't have them)
    if (secret) return pic;
    pic.gutter = ctx.gutter;
    const l = lines(host.editor, ctx), doc = host.editor.state.doc, before = last && last.room === room ? last.lines : [];
    if (l) {
      pic.lines = l.list; pic.rest = Math.round(l.rest);
      // Where the caret is, some things show as they were typed (a table, a picture's address). The
      // next start has it on line one: a piece seen that way before is kept as it was seen.
      const caret = host.editor.state.selection.main.head;
      let pos = 0;
      pic.lines.forEach((x, i) => {
        const here = caret >= pos && (caret < pos + x[0].length || i === pic.lines.length - 1);
        pos += x[0].length;
        if (here === (i === 0)) return;
        const seen = i ? before.find((y, k) => k && y[0] === x[0]) : before[0] && before[0][0] === x[0] && before[0];
        if (seen) x[1] = seen[1];
      });
    } else if (before.length) {   // scrolled down: the top as it was, if it still is
      const t = before.map(x => x[0]).join('');
      if (doc.sliceString(0, t.length) === t) { pic.lines = before; pic.rest = last.rest; pic.gutter = last.gutter; } else pic.gutter = '';
    } else pic.gutter = '';
    return pic;
  }
  const whole = (pic, end) => pic.page.replace(GUTTER, () => pic.gutter).replace(LINES, () => pic.lines.map(l => l[1]).join('') + (end || ''));

  // ---- as a part of the page -----------------------------------------------------
  // What the first script of the page would make of it (txt.html, START PICTURE), written down: the
  // browser draws it as it reads it.
  const HOST = 'all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none;overflow:hidden;contain:strict;background:var(--bg);color:var(--text)';
  const STILL = '\n*,*::before,*::after{animation:none!important;transition:none!important}';
  function written(pic, theme) {
    const at = o => Object.keys(o).map(k => ' ' + k + '="' + esc(o[k]) + '"').join('');
    return '<div id="start-pic" aria-hidden="true" inert data-at="' + esc(pic.at) + '" style="' + HOST + '"><template shadowrootmode="open"><style>cade-html,cade-body{display:block}'
      + (pic.css + STILL).replace(/<\//g, '<\\/') + '</style><cade-html' + at(pic.html) + ' data-theme="' + esc(theme || 'light') + '"><cade-body' + at(pic.body) + '>'
      + whole(pic, pic.rest > 0 ? '<div style="height:' + pic.rest + 'px"></div>' : '') + '</cade-body></cade-html></template></div><script>(' + PUT_UP + ')(document.documentElement,document.getElementById("start-pic"),' + pic.narrow + ',' + JSON.stringify(theme || '').replace(/</g, '') + ')</script>';
  }
  // (runs in the page: the theme of the day when none is chosen; a browser that doesn't know this
  // kind of template; a window that is no longer as narrow, or as wide, as it was)
  const PUT_UP = `function(r,h,n,d,t){try{
if(!d){d=matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'}
r.setAttribute('data-theme',d);
if(matchMedia('${NARROW}').matches!==n)return h.remove();
if(t=h.querySelector('template')){h.attachShadow({mode:'open'}).appendChild(t.content);t.remove()}
h.shadowRoot.querySelector('cade-html').setAttribute('data-theme',d);
r.classList.add('start-pic')}catch(e){h.remove()}}`.replace(/\n/g, '');
  // The letters come from another site, after the page. Without them the first frame would be in
  // others, and each time some arrive the browser lays out everything anew. So the fonts that are
  // in use go into the start page, too (all their weights: then it needs nothing from there).
  let letters = { of: null, css: '' };
  async function fonts() {
    const link = document.querySelector('link[data-fonts]'), name = f => (f || '').replace(/["']/g, '').trim();
    const here = new Set(link && document.fonts ? [...document.fonts].filter(f => f.status === 'loaded').map(f => name(f.family)) : []), of = [...here].sort().join();
    if (letters.of === of) return letters.css;
    let css = '';
    if (here.size) for (const m of (await (await fetch(link.href)).text()).matchAll(/@font-face\s*\{([^}]*)\}/g)) {
      const say = p => (new RegExp('(?:^|[;\\s])' + p + '\\s*:\\s*([^;]+)').exec(m[1]) || [])[1] || '', file = /url\(\s*["']?([^"')]+)["']?\s*\)\s*format\(\s*["']?woff2/.exec(m[1]);
      if (!file || !here.has(name(say('font-family')))) continue;
      const b = new Uint8Array(await (await fetch(new URL(file[1], link.href))).arrayBuffer());
      let s = '';
      for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192));
      css += "@font-face{font-family:'" + name(say('font-family')) + "';font-weight:" + (say('font-weight').trim() || '400') + ';font-style:' + (say('font-style').trim() || 'normal') + ';src:url(data:font/woff2;base64,' + btoa(s) + ") format('woff2')}\n";
    }
    letters = { of, css: css.length < 200000 ? css : '' };
    return letters.css;
  }
  // The start page with this picture in it, or without any (null). One after the other, also with
  // the worker, which makes the page anew at an update.
  const START = 'cade-start', FROM = '<!--start picture 2-->', TO = '<!--/start picture 2-->', ROOM = 'x-cade-room', BARE = 'x-cade-bare';   // (headers: whose note is in the picture; it has no words in it)
  function inTurn(fn) {
    const locks = navigator.locks;
    if (!locks) return fn();
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 4000);
    let mine = false;
    return locks.request(START, { signal: stop.signal }, () => { mine = true; clearTimeout(timer); return fn(); }).catch(e => { if (mine) throw e; return fn(); });
  }
  // With `room`: only if the picture in the page has the words of that one. `still`: asked again just
  // before it is written (the room may have been locked meanwhile). → true when it was written.
  let turn = Promise.resolve();
  function intoPage(pic, room, still) {
    if (!window.caches || !caches.has) return turn;
    let block = pic ? written(pic, localStorage.getItem('cade-theme')) : '';
    return turn = turn.then(async () => {
      if (!await caches.has(START)) return;
      const css = pic ? await fonts().catch(() => '') : '';
      if (css) block = '<style id="start-fonts">' + css + '</style>' + block;
      return inTurn(async () => {
        const c = await caches.open(START), url = new URL('./txt.html', document.baseURI).href, r = await c.match(url);
        if (!r || (room !== undefined && (r.headers.get(ROOM) !== encodeURIComponent(room) || r.headers.has(BARE)))) return;
        const t = await r.text(), i = t.indexOf(FROM), j = t.indexOf(TO, i);
        if (i < 0 || j < i || (still && !still())) return;
        if (t.slice(i + FROM.length, j) === block && (!pic || r.headers.get(ROOM) === encodeURIComponent(pic.room))) return;
        const headers = new Headers(r.headers);
        if (pic) headers.set(ROOM, encodeURIComponent(pic.room)); else headers.delete(ROOM);
        if (pic && pic.secret) headers.set(BARE, '1'); else headers.delete(BARE);
        await c.put(url, new Response(t.slice(0, i + FROM.length) + block + t.slice(j), { headers }));
        return true;
      });
    }).catch(e => { console.warn('start page:', e); });
  }

  // Opened from an iPhone's Home Screen, the app stands on a picture until there is a page: iOS took
  // it from the page the icon was made on, in the screen's exact size, and shows plain white if there
  // was none. So, in Safari, the page offers one in the app's own color.
  function launchPicture() {
    if (navigator.standalone !== false || document.querySelector('link[rel="apple-touch-startup-image"]')) return;
    const c = document.createElement('canvas'), x = c.getContext('2d'), set = localStorage.getItem('cade-theme');
    const [short, long] = [screen.width, screen.height].map(n => Math.round(n * (window.devicePixelRatio || 1))).sort((a, b) => a - b);
    for (const theme of ['light', 'dark']) for (const way of ['portrait', 'landscape']) {
      c.width = way === 'portrait' ? short : long; c.height = way === 'portrait' ? long : short;
      x.fillStyle = (set || theme) === 'dark' ? '#111110' : '#fafaf9'; x.fillRect(0, 0, c.width, c.height);
      const l = document.createElement('link');
      l.rel = 'apple-touch-startup-image'; l.media = '(prefers-color-scheme: ' + theme + ') and (orientation: ' + way + ')'; l.href = c.toDataURL('image/png');
      document.head.appendChild(l);
    }
    c.width = c.height = 0;
  }

  function start(host) {
    let last = null, timer = 0, stored = '', dirty = true, off = false, own = '', inPage = document.getElementById('start-fonts') && window.__cadeStart && window.__cadeStart.at || '';
    try { stored = localStorage.getItem(KEY) || ''; last = JSON.parse(stored); if (!last || last.v !== V) last = null; } catch (e) { last = null; }
    function save() {
      clearTimeout(timer); timer = 0;
      if (off) return false;
      let pic;
      try {
        if (!(pic = take(host, last))) return false;
        const markup = whole(pic);
        own = own || hash(ownStyles().map(s => s.textContent).join());   // (another version of the app: other rules)
        pic.k = hash(own + JSON.stringify(pic.html) + kind(markup));
        pic.css = last && last.k === pic.k ? last.css : styles(pic, markup);
      } catch (e) { console.warn('start picture:', e); return false; }
      dirty = false; last = pic;
      pic.at = hash(JSON.stringify(pic));
      const s = JSON.stringify(pic), look = pic.at + ' ' + (localStorage.getItem('cade-theme') || '');
      if (s !== stored) { try { localStorage.setItem(KEY, s); stored = s; } catch (e) { drop(); return true; } }   // full: the notes come first
      if (look !== inPage) { inPage = look; intoPage(pic, undefined, () => pic.secret || !host.secret(pic.room)); }
      return true;
    }
    // The picture of a room (it was locked, or its text leaves this device), or any, for good. What
    // is kept may be another tab's: that is what counts, not what this one took last.
    function drop(room) {
      const any = room === undefined, its = p => !!p && (any || (p.room === room && !p.secret));
      let kept = null;
      if (any) off = true;
      try { kept = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
      if (any || its(kept)) try { localStorage.removeItem(KEY); stored = ''; } catch (e) {}
      if (its(last)) last = null;
      if (any || !stored) soon();
      intoPage(null, room).then(gone => { if (gone && !any) { inPage = ''; soon(); } });
    }
    // Another tab has put its own there, or taken it away: this one's next goes over it.
    window.addEventListener('storage', e => { if (e.key === KEY || e.key === null) stored = inPage = ''; });
    // After a change: once things have been quiet for a moment, and the browser has nothing to do.
    function soon(ms) { dirty = true; clearTimeout(timer); timer = setTimeout(() => host.idle(() => { if (dirty) save(); }), ms || 2500); }
    window.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && dirty) save(); }, true);
    window.addEventListener('pagehide', () => { if (dirty) save(); }, true);
    // (a button may have changed what the bars show)
    ['pointerup', 'keyup'].forEach(t => window.addEventListener(t, () => soon(4000), { capture: true, passive: true }));
    window.addEventListener('resize', () => soon(3000));
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { inPage = ''; soon(1000); });
    document.addEventListener('cade-room-switched', () => soon(1500));
    soon(600);
    host.idle(() => { try { launchPicture(); } catch (e) {} });
    return { save, soon, drop };
  }

  window.__cadeStartPic = { start, take, clear: room => intoPage(null, room), _test: { split, plain, renamed, onlyNames, used, kind, esc, decls, shorthands, written, intoPage } };
})();
