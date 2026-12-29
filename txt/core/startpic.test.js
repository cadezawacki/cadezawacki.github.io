/* Tests of the start picture: node txt/core/startpic.test.js
 * The saving half is txt/core/startpic.js, the showing half the first script in txt.html's <body>. How it
 * gets into the page the worker hands out is in sw-offline.test.js. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const tests = [], test = (name, fn) => tests.push([name, fn]);

// ---- saving: which style rules, and in what words ----
const win = {}; vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'startpic.js'), 'utf8'), { window: win, console });
const { split, plain, renamed, onlyNames, used, kind, esc, decls, shorthands, written } = win.__cadeStartPic._test, same = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m);
// A style as the browser hands it out: props = what each longhand says ('' = part of a shorthand with
// variables that was overridden in part), wholes = the shorthands it still knows.
function style(props, wholes, text) {
  const s = Object.keys(props); s.getPropertyValue = p => props[p] || (wholes || {})[p] || ''; s.getPropertyPriority = p => /!/.test(props[p + '!'] || '') ? 'important' : '';
  s.cssText = text !== undefined ? text : s.map(p => p + ': ' + props[p] + ';').join(' ');
  return s;
}
const rule = (sel, props, wholes) => ({ selectorText: sel, style: style(props, wholes) });
const opts = has => ({ own: true, live: () => null, computed: () => null, name: null, supports: () => true, has });
const collect = (rules, has, o) => used(rules, s => (has.includes(s) ? {} : null), Object.assign(opts(), o));

test('a list of selectors is taken apart only where it is one', () => {
  same(split('.a, .b:is(.c, .d) , [x="1,2"]'), ['.a', '.b:is(.c, .d)', '[x="1,2"]']);
});
test('the page is asked for the element, whatever hangs on it and in whichever theme', () => {
  same(['.a::before', '.b:after', '.c::placeholder', '.d::-webkit-scrollbar', '.e > ::before', '::selection'].map(plain), ['.a', '.b', '.c', '.d', '.e >*', '*']);
  same(['[data-theme="dark"] .a', ':root[data-theme=dark] .a', 'html[data-theme="dark"] > body', '.a:not([data-theme="dark"])', '[data-theme="dark"]'].map(plain), ['html .a', 'html .a', 'html > body', '.a', 'html']);
});
test('<html> and <body> have names of their own in the picture', () => {
  same([':root', 'html > body', 'body.inbox-room .a', '.a:not(body)', '[data-theme="dark"] .a', '.body, .html-note', '#html-x body:not(.y)'].map(renamed), ['cade-html', 'cade-html > cade-body', 'cade-body.inbox-room .a', '.a:not(cade-body)', '[data-theme="dark"] .a', '.body, .html-note', '#html-x cade-body:not(.y)']);
});
test('only rules with something to style; the page\'s color lists stay outside', () => {
  const css = collect([rule(':root', { '--bg': '#fff' }), rule('[data-theme="dark"]', { '--bg': '#000' }), rule(':root', { 'font-size': '15px' }), rule('.here, .gone', { color: 'var(--text)' }), rule('.gone', { color: 'red' })], [':root', 'html', '.here']);
  assert.strictEqual(css, 'cade-html{font-size: 15px;}\n.here{color: var(--text);}\n');
  assert.ok(onlyNames(rule('[data-theme="dark"]', { '--bg': '#000' }))); assert.ok(!onlyNames(rule('.a', { '--bg': '#000' }))); assert.ok(!onlyNames(rule(':root', { '--bg': '#000', color: 'red' })));
  assert.ok(collect([rule(':root', { '--x': '1px' })], [':root'], { own: false }).includes('--x'), 'those of a module come along');
});
test('media rules with their condition, print never, @supports when it holds', () => {
  const media = (c, rules) => ({ media: {}, conditionText: c, cssRules: rules, cssText: '@media ' + c }), sup = (c, rules) => ({ conditionText: c, cssRules: rules, cssText: '@supports ' + c }), r = [rule('.a', { color: 'red' })];
  assert.strictEqual(collect([media('(max-width: 768px)', r), media('print', r), media('(min-width: 1px)', [rule('.b', { color: 'red' })])], ['.a']), '@media (max-width: 768px){.a{color: red;}\n}\n');
  assert.strictEqual(collect([sup('(x: y)', r)], ['.a'], { supports: () => false }), '');
  assert.strictEqual(collect([sup('(x: y)', r)], ['.a']), '.a{color: red;}\n');
});
test('a rule the browser hands out with holes: other shorthands whole, colors by their names', () => {
  // .bar { background: var(--surface); border: 1px solid var(--border); border-bottom: none; }
  const holes = style({ 'background-color': '', 'background-image': '', 'border-top-width': '', 'border-top-color': '', 'border-bottom-style': 'none', 'border-image': '' }, { background: 'var(--surface)' }, 'background: var(--surface); border-top-color: ; border-bottom-style: none;');
  const live = { getPropertyValue: p => ({ 'border-top-width': '1px', 'border-top-color': 'rgb(1, 2, 3)' })[p] || '' };
  const o = { computed: () => live, name: (v, p) => v === 'rgb(1, 2, 3)' && p === 'border-top-color' ? 'var(--border)' : '' };
  assert.strictEqual(decls(holes, {}, o), 'background:var(--surface);border-top-width:1px;border-top-color:var(--border);border-bottom-style:none;');
  const fine = style({ color: 'red' }); assert.strictEqual(decls(fine, null, {}), 'color: red;', 'one without holes stays as it is written');
  same(shorthands('border-top-color'), ['border-top', 'border-color', 'border']); same(shorthands('padding-left'), ['padding']); same(shorthands('border-top-left-radius'), ['border-radius']); same(shorthands('left'), ['inset']); same(shorthands('row-gap'), ['gap']);
});
test('the rules are collected again only when there are other elements or classes', () => {
  const doc = { styleSheets: [1, 2] }, w = {}; vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'startpic.js'), 'utf8'), { window: w, document: doc, console });
  const k = w.__cadeStartPic._test.kind, a = k('<div class="cm-line" style="height:3px">one</div><div class="cm-line">two</div>');
  assert.strictEqual(a, k('<div class="cm-line">other words</div>')); assert.notStrictEqual(a, k('<div class="cm-line cm-h1">one</div>'));
  doc.styleSheets.push(3); assert.notStrictEqual(a, k('<div class="cm-line">one</div>'), 'or another style sheet');
});
test('a room that was locked: its picture goes, whichever tab made it', async () => {
  // Two tabs of one browser: the same localStorage and the same page in the cache, each with a picture of its own.
  const store = new Map(), url = 'https://cade.test/txt.html', html = 'top<!--start picture 2--><!--/start picture 2-->end', ROOM = 'x-cade-room';
  let page = new Response(html, { headers: { 'x-cade-version': '9' } });
  const caches = { has: async () => true, open: async () => ({ match: async () => page.clone(), put: async (u, r) => { page = r; } }) }, tabs = [];
  const localStorage = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { store.set(k, v); }, removeItem: k => { store.delete(k); } };
  const tab = () => {
    const on = {}, later = [], w = { caches, addEventListener: (t, f) => { (on[t] = on[t] || []).push(f); }, __cadeStart: null }, doc = { baseURI: url, styleSheets: [], getElementById: () => null, addEventListener() {}, querySelector: () => null };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'startpic.js'), 'utf8'), { window: w, document: doc, navigator: {}, console, caches, localStorage, URL, Headers, Response, setTimeout: f => { later.push(f); return later.length; }, clearTimeout() {} });
    const pic = w.__cadeStartPic.start({ idle() {}, secret: () => false }); tabs.push({ pic, on, w }); return tabs[tabs.length - 1];
  };
  const text = async () => page.clone().text(), saved = room => ({ v: 1, room, secret: false }), put = async (room, words, bare) => { page = new Response(html.replace('2--><', () => '2-->' + words + '<'), { headers: { 'x-cade-version': '9', [ROOM]: encodeURIComponent(room), ...(bare ? { 'x-cade-bare': '1' } : {}) } }); store.set('cade-start', JSON.stringify(Object.assign(saved(room), { secret: !!bare }))); };
  const still = () => new Promise(r => setTimeout(r, 20));
  await put('yard', 'YARD'); const a = tab();                      // this tab shows "yard" …
  await put('vault', 'SECRET');                                    // … another one has put "vault" there
  a.pic.drop('yard'); await still(); assert.ok(/SECRET/.test(await text()) && store.has('cade-start'), 'not the one that is meant');
  a.pic.drop('vault'); await still(); assert.strictEqual(await text(), html); assert.ok(!store.has('cade-start') && !page.headers.has(ROOM)); assert.strictEqual(page.headers.get('x-cade-version'), '9');
  await put('vault', 'NO WORDS', true); a.pic.drop('vault'); await still(); assert.ok(/NO WORDS/.test(await text()), 'one without any words can stay');
  // before the saving half has started: the page alone
  await put('a/ü', 'SECRET'); a.w.__cadeStartPic.clear('b'); await still(); assert.ok(/SECRET/.test(await text())); a.w.__cadeStartPic.clear('a/ü'); await still(); assert.strictEqual(await text(), html);
  await put('x', 'SECRET'); a.pic.drop(); await still(); assert.strictEqual(await text(), html, 'any'); assert.strictEqual(a.pic.save(), false, 'and for good');
});
test('text can\'t become markup', () => { assert.strictEqual(esc('<b a="1">&</b>'), '&lt;b a=&quot;1&quot;&gt;&amp;&lt;/b&gt;'); });

// ---- as a part of the page ----
test('written into the page: complete, in the theme of the day, and nothing in it can end its style or run', () => {
  const pic = { v: 2, at: 'abc', room: 'one', narrow: true, css: '.a::before{content:"</style><b>"}', html: { lang: 'en' }, body: { class: 'inbox-room' }, page: '<div><!--gutter--><b><!--lines--></b></div>', gutter: '<i>1</i>', lines: [['x$&\n', '<p>x$&amp;</p>'], ['y', '<p>y</p>']], rest: 40 };
  const t = written(pic, 'dark'), style = t.slice(t.indexOf('<style>'), t.indexOf('</style>'));
  assert.ok(t.startsWith('<div id="start-pic" aria-hidden="true" inert data-at="abc" ')); assert.ok(/pointer-events:none/.test(t) && /<template shadowrootmode="open"><style>/.test(t));
  assert.ok(style.includes('<\\/style><b>"}'), 'the rules to their end'); assert.strictEqual(t.split('</style>').length, 2);
  assert.ok(t.includes('<cade-html lang="en" data-theme="dark"><cade-body class="inbox-room"><div><i>1</i><b><p>x$&amp;</p><p>y</p><div style="height:40px"></div></b></div></cade-body></cade-html></template></div>'), 'the note as it is written');
  assert.strictEqual(t.split('<script').length, 2, 'one script, its own');
});
test('its little script: the theme of the day, a browser without such templates, another width', () => {
  const run = (theme, narrow, old) => {
    const inner = { attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } }, shadow = { got: null, appendChild(x) { this.got = x; }, querySelector: () => inner };
    const template = old ? { content: 'all', remove() { this.gone = true; } } : null, host = { shadowRoot: old ? null : shadow, gone: false, remove() { this.gone = true; }, querySelector: () => template, attachShadow() { return this.shadowRoot = shadow; } };
    const root = { attrs: {}, cls: [], setAttribute(k, v) { this.attrs[k] = v; }, classList: { add: c => root.cls.push(c) } };
    const code = written({ v: 2, at: '1', narrow: true, css: '', html: {}, body: {}, page: '', gutter: '', lines: [], rest: 0 }, theme), js = code.slice(code.indexOf('<script>') + 8, code.lastIndexOf('</script>'));
    vm.runInNewContext(js, { document: { documentElement: root, getElementById: () => host }, matchMedia: q => ({ matches: /dark/.test(q) ? true : narrow }) });
    return { root, host, inner, shadow, template };
  };
  let r = run('light', true); same([r.root.attrs['data-theme'], r.inner.attrs['data-theme'], r.root.cls, r.host.gone], ['light', 'light', ['start-pic'], false]);
  r = run(null, true); same([r.root.attrs['data-theme'], r.inner.attrs['data-theme']], ['dark', 'dark'], 'none chosen: the one of the device');
  r = run('dark', false); assert.ok(r.host.gone); same(r.root.cls, []); assert.strictEqual(r.root.attrs['data-theme'], 'dark');
  r = run('dark', true, true); assert.strictEqual(r.shadow.got, 'all'); assert.ok(r.template.gone && !r.host.gone);
});

// ---- showing ----
const html = fs.readFileSync(path.join(__dirname, '../../txt.html'), 'utf8'), show = /<body>\s*<script>([\s\S]*?)<\/script>/.exec(html)[1];
assert.ok(/START PICTURE/.test(show), 'the first script of the page');
function el(tag) {
  const cls = new Set(), e = { tag, attrs: {}, children: [], style: {}, innerHTML: '', textContent: '', removed: false, asked: [],
    classList: { add: (...c) => c.forEach(x => cls.add(x)), remove: (...c) => c.forEach(x => cls.delete(x)), contains: c => cls.has(c) },
    setAttribute(k, v) { e.attrs[k] = v; if (k === 'class') v.split(' ').forEach(c => cls.add(c)); }, getAttribute: k => e.attrs[k] === undefined ? null : e.attrs[k],
    appendChild(c) { e.children.push(c); return c; }, attachShadow() { return e.shadow = el('shadow'); }, remove() { e.removed = true; }, querySelectorAll(s) { e.asked.push(s); return []; } };
  return e;
}
const PIC = { v: 1, room: 'one', secret: false, narrow: true, css: '.x{}', html: { lang: 'en' }, body: { class: 'inbox-room' }, page: '<div><!--gutter--><b><!--lines--></b></div>', gutter: '<i>1 2 3</i>', lines: [['first\n', '<p>FIRST</p>'], ['second\n', '<p>SECOND</p>'], ['third\n', '<p>THIRD</p>']], rest: 500 };
function open(o) {
  o = Object.assign({ store: {}, search: '', narrow: true, pic: PIC }, o);
  const store = Object.assign({ 'cade-active-room': 'one', 'cade-room-cache:one': 'first\nsecond\nthird\nand more' }, o.pic ? { 'cade-start': JSON.stringify(o.pic) } : {}, o.store), root = el('html'), body = el('body'), on = {};
  root.attrs['data-theme'] = 'dark'; if (o.solo) root.classList.add('cade-solo');
  const came = o.came ? Object.assign(el('div'), { came: true }) : null;   // the one that came with the page
  if (came) { came.attrs['data-at'] = o.came; if (o.theme) root.attrs['data-theme'] = o.theme; }
  const w = { document: { documentElement: root, body, createElement: el, getElementById: id => id === 'start-pic' ? came : null }, localStorage: { getItem: k => store[k] === undefined ? null : store[k] }, location: { search: o.search }, matchMedia: () => ({ matches: o.narrow }), URLSearchParams, setTimeout: () => 0,
    addEventListener: (t, f) => { on[t] = f; }, removeEventListener: t => { delete on[t]; } };
  w.window = w; vm.runInNewContext(show, w);
  const host = body.children[0], b = host && host.shadow.children[1].children[0];
  return { w, host, came, root, on, b, page: b ? b.innerHTML : null, h: host && host.shadow.children[1], text: b ? b.innerHTML.replace(/<i>.*?<\/i>/, '') : null };
}
test('the note as it was: every line in its look, and the height of the rest', () => {
  const r = open({}); assert.strictEqual(r.page, '<div><i>1 2 3</i><b><p>FIRST</p><p>SECOND</p><p>THIRD</p><div style="height:500px"></div></b></div>');
  assert.ok(r.root.classList.contains('start-pic')); assert.strictEqual(r.h.attrs['data-theme'], 'dark', 'in the theme of the day'); assert.strictEqual(r.h.attrs.lang, 'en');
  assert.strictEqual(r.host.attrs['aria-hidden'], 'true'); assert.ok(/pointer-events:none/.test(r.host.style.cssText));
});
test('changed since: from there on the text of now, plain', () => {
  const r = open({ store: { 'cade-room-cache:one': 'first\nse<b>cond\n\nx & y' } });
  assert.strictEqual(r.text, '<div><b><p>FIRST</p><div class="cm-line">se&lt;b>cond</div><div class="cm-line"><br></div><div class="cm-line">x &amp; y</div></b></div>');
});
test('the picture that came with the page stays as long as it is right', () => {
  const pic = Object.assign({}, PIC, { v: 2, at: 'abc' }), store = { 'cade-theme': 'dark' }, base = { pic, came: 'abc', store };
  let r = open(base); assert.ok(!r.host && !r.came.removed); assert.strictEqual(r.w.__cadeStart.el, r.came); assert.strictEqual(r.w.__cadeStart.at, 'abc dark'); assert.ok(r.root.classList.contains('start-pic'));
  r.w.__cadeStart.done(); assert.ok(r.came.removed && !r.root.classList.contains('start-pic'));
  for (const o of [{ came: 'older' }, { store: { 'cade-theme': 'light' } }, { store: Object.assign({ 'cade-room-cache:one': 'first\nnew words' }, store) }, { search: '?room=two', store: Object.assign({ 'cade-room-cache:two': 'of two' }, store) }, { store: Object.assign({ 'cade-room-pw-hash:one': 'x' }, store) }]) {
    r = open(Object.assign({}, base, o)); assert.ok(r.came.removed, JSON.stringify(o)); assert.ok(r.host, 'another one instead'); assert.strictEqual(r.w.__cadeStart.at, undefined); assert.strictEqual(r.w.__cadeStart.el, r.host);
  }
  assert.ok(!/first|FIRST/.test(r.page), 'without a word of a locked room');
  for (const o of [{ pic: null }, { narrow: false }, { search: '?fb=x' }]) { r = open(Object.assign({}, base, o)); assert.ok(r.came.removed && !r.host, JSON.stringify(o)); }
});
test('<html> and <body> go by other names since version 2', () => {
  let r = open({}); same([r.h.tag, r.b.tag], ['html', 'body']); r = open({ pic: Object.assign({}, PIC, { v: 2 }) }); same([r.h.tag, r.b.tag], ['cade-html', 'cade-body']); assert.ok(/FIRST/.test(r.page));
});
test('a note that lost its text altogether shows nothing of the old one', () => {
  assert.ok(!/FIRST|SECOND/.test(open({ store: { 'cade-room-cache:one': '' } }).page)); assert.ok(!/FIRST|SECOND/.test(open({ store: { 'cade-room-cache:one': undefined } }).page));
});
test('another room: its text, its name, no list view', () => {
  const r = open({ search: '?room=two', store: { 'cade-room-cache:two': 'first\nof two' } });
  assert.strictEqual(r.text, '<div><b><div class="cm-line">first</div><div class="cm-line">of two</div></b></div>');
  assert.ok(!r.b.classList.contains('inbox-room')); assert.ok(r.b.asked.some(s => /room-mobile-select/.test(s)));
});
test('a locked room: the frame without a word of it', () => {
  for (const k of ['cade-room-pw-hash:one', 'cade-room-pw-remote:one']) { const r = open({ store: { [k]: 'x' }, pic: Object.assign({}, PIC, { secret: true, lines: [], gutter: '' }) }); assert.ok(r.host); assert.ok(!/first|FIRST/.test(r.page)); }
  const two = open({ search: '?room=two', store: { 'cade-room-cache:two': 'hidden words', 'cade-room-pw-hash:two': 'x' } }); assert.ok(!/hidden/.test(two.page));
});
test('a long note is kept in pieces: the first one is enough', () => {
  const r = open({ store: { 'cade-room-cache:one': '\0CHUNKED\0' + 2, ['cade-room-cache:one\0chunk\0' + 0]: 'first\nsecond\nthird\nand', ['cade-room-cache:one\0chunk\0' + 1]: ' more' } }); assert.ok(/THIRD/.test(r.page));
});
test('the note outside of any room', () => {
  const r = open({ store: { 'cade-active-room': undefined, 'cade-content': 'first\nx' }, pic: Object.assign({}, PIC, { room: '' }) }); assert.ok(/FIRST/.test(r.page) && !/SECOND/.test(r.page));
});
test('no picture: none saved, of another kind of screen, of an older make, a widget\'s own page, a link that brings settings, a broken one', () => {
  for (const o of [{ pic: null }, { narrow: false }, { pic: Object.assign({}, PIC, { v: 0 }) }, { solo: true }, { search: '?fb=x' }, { store: { 'cade-start': '{"v":1' } }]) { const r = open(o); assert.ok(!r.host, JSON.stringify(o)); assert.ok(!r.root.classList.contains('start-pic')); if (!o.solo) r.w.__cadeStart.done(); }
});
test('a saved or shared link that is on its way: no text of the room', () => {
  for (const search of ['?clip=https%3A%2F%2Fexample.com', '?send=x']) assert.ok(!/first|FIRST/.test(open({ search }).page));
});
test('it goes when the app says so, or at the first touch once there is an editor', () => {
  let r = open({}); r.w.__cadeStart.done(); assert.ok(r.host.removed); assert.ok(!r.root.classList.contains('start-pic')); assert.ok(!r.on.keydown); r.w.__cadeStart.done();
  r = open({}); r.on.pointerdown(); assert.ok(!r.host.removed, 'nothing to touch yet'); r.w.editor = {}; r.on.pointerdown(); assert.ok(r.host.removed);
});

(async () => {
  let ok = 0;
  for (const [name, fn] of tests) { try { await fn(); ok++; } catch (e) { console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; } }
  console.log(ok + '/' + tests.length + ' start picture tests passed');
})();
