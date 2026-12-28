/* Checks for the Inbox widget: the inbox as text (window.__cadeInbox, lifted out of txt.html with
 * CodeMirror's own document), the bookmark, the page for the phone, the shortcut that goes with it,
 * and that the manifest entry is what the widget registers.
 * Not loaded by the app. Run: node txt/widgets/inbox/inbox.test.js */
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..', '..', '..'), read = (...p) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');
let passed = 0, all = 0;
function test(name, fn) { all++; try { fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; } }

// ---- the core's part, as it is in txt.html ----------------------------------
const html = read('txt.html');
function cut(from, to) {
  const i = html.indexOf('\n' + from);
  assert.ok(i >= 0, from + ' not found in txt.html');
  return html.slice(i + 1, html.indexOf(to, i + 1) + to.length);
}
const fun = (name) => cut('function ' + name + '(', '\n}\n'), line = (name) => cut('const ' + name + ' = ', '\n');
const cm = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]).find(s => s.includes('window.__CM6__ = {}'));
const page = { __CM6__: null };
vm.runInNewContext(cm, { window: page, console });
const kept = {}, outbox = { list: [] };
const X = new Function('window', 'EditorState', 'store', 'outbox', 'document', [
  'const _clipInboxRoom = () => "inbox", roomIsUnlocked = () => true, roomHasPassword = () => outbox.locked, inboxViewRender = () => {}, _clipFlush = () => {}, _clipFileAway = () => {}, _inboxUnsent = () => false;',
  'const _clipOutboxLoad = () => outbox.list, _clipOutboxSave = (l) => { outbox.list = l; }, _syncConfigured = () => true, _clipQueueUrl = (f) => "https://db.example/rooms/__cade_clips_" + f + ".json", _clipFp = async () => "abc", _clipCatsPut = (names) => names;',
  'let _clipAway = null, _clipCats = null; const tagSentinel = () => "#", _clipGoToInbox = async () => {}, _ibxShowInText = () => {}, editor = null;',
  ...['CLIP_UNSORTED', 'CLIP_HEAD_RE', 'CLIP_CATS_TAIL', '_PUSH_CHARS', 'INBOX_FOLDS_KEY', '_IBX_ENTRY_RE', '_IBX_BARE_URL_RE', '_IBX_QUOTE_RE', '_IBX_LEADER', '_IBX_RULE', '_IBX_DOTS', '_IBX_CHEV'].map(line),
  ...['escapeHtml', '_clipLabelFromUrl', '_clipEntry', '_clipCat', '_clipHeading', '_clipSections', '_clipTimeFromId', '_clipDateStr', '_clipInsertPos', '_clipChangesFor', '_clipGroups', '_clipRecEntry', '_clipAlreadyIn',
    '_clipCatNames', '_ibxLinkParts', '_ibxItemFromLine', '_ibxParse', '_ibxDate', '_ibxTerms', '_ibxMatches', '_ibxMark', '_ibxFolds', '_ibxRowHtml', '_ibxBuild', '_ibxLocate', '_ibxLineSpan', '_ibxMoveChanges', '_ibxNormUrl', '_ibxInsert'].map(fun),
  cut('const _ibxText = ', '\n};\n'),
  'window.__cadeInbox.tail = CLIP_CATS_TAIL; return window.__cadeInbox;',
].join('\n'))({}, page.__CM6__.EditorState, { get: (k) => kept[k], set: (k, v) => { kept[k] = v; } }, outbox, undefined);

const AT = new Date(2026, 4, 17, 9, 30).getTime();
const TEXT = `[ CODE ]
- [Temporal: the new date API](https://tc39.es/proposal-temporal/) (2026-05-02)
- [View transitions](https://developer.chrome.com/docs/view-transitions) (2026-05-03) #css

[ READING ]
- [How buildings learn](https://example.org/buildings) (2026-05-10)
  > What happens after they're built:
  > the parts that change.
- [Notes on slowness](https://example.net/slow) (2025-11-02)

[ UNSORTED ]
- call the bike shop (2026-05-11)
`;
const rows = (t) => X.parse(t).flatMap(s => s.items), row = (t, what) => rows(t).find(i => i.title.includes(what)), where = (t, what) => row(t, what).sec;
const draw = (t, o) => X.build(X.parse(t), Object.assign({ query: '', filter: '', folded: () => false, seen: null }, o));

test('the text is read into rows', () => {
  assert.deepStrictEqual(X.parse(TEXT).map(s => s.name + ' ' + s.items.length), ['CODE 2', 'READING 2', 'UNSORTED 1']);
  const it = row(TEXT, 'buildings');
  assert.strictEqual(it.host, 'example.org');
  assert.strictEqual(it.date, '2026-05-10');
  assert.strictEqual(it.quote, "What happens after they're built: the parts that change.");
  assert.deepStrictEqual(row(TEXT, 'View').tags, ['css']);
  assert.strictEqual(row(TEXT, 'bike').kind, 'note');
});

test('a new link goes to the end of its category', () => {
  const t = X.add(TEXT, { url: 'https://a.example/x_(y)?q=1&r=2#z', title: 'Brackets [in] a title', cat: 'code', at: AT });
  const it = row(t, 'Brackets');
  assert.strictEqual(it.sec, 'CODE');
  assert.strictEqual(it.title, 'Brackets in a title');
  assert.strictEqual(it.url, 'https://a.example/x_(y)?q=1&r=2#z');
  assert.strictEqual(it.date, '2026-05-17');
  assert.strictEqual(rows(t).length, 6);
  assert.deepStrictEqual(X.parse(t).find(s => s.name === 'CODE').items.map(i => i.title.slice(0, 4)), ['Temp', 'View', 'Brac']);
  assert.strictEqual(X.remove(t, it), TEXT, 'and taking it out again leaves the text as it was');
});

test('a new category comes before UNSORTED, with a line between', () => {
  const t = X.add(TEXT, { url: 'https://a.example/', title: 'A', cat: 'trip ideas', at: AT });
  assert.deepStrictEqual(X.parse(t).map(s => s.name), ['CODE', 'READING', 'TRIP IDEAS', 'UNSORTED']);
  assert.ok(/\n\n\[ TRIP IDEAS \]\n- \[A\]\(https:\/\/a\.example\/\) \(2026-05-17\)\n\n\[ UNSORTED \]\n/.test(t), t);
  const first = X.add('', { url: 'https://a.example/', title: 'A', cat: '', at: AT });
  assert.strictEqual(first.trim(), '[ UNSORTED ]\n- [A](https://a.example/) (2026-05-17)', 'the first link of all');
});

test('the same link on the same day is there once', () => {
  const t = X.add(TEXT, { url: 'https://a.example/', title: 'A', cat: 'CODE', at: AT });
  assert.strictEqual(X.add(t, { url: 'https://a.example/', title: 'Another name', cat: 'READING', at: AT }), null);
  assert.ok(X.add(t, { url: 'https://a.example/', title: 'A', cat: 'CODE', at: AT + 864e5 }), 'the next day it may');
});

test('a link moves with its quote, into a category there is or a new one', () => {
  const t = X.move(TEXT, row(TEXT, 'buildings'), 'code'), it = row(t, 'buildings');
  assert.strictEqual(it.sec, 'CODE');
  assert.strictEqual(it.quote, "What happens after they're built: the parts that change.");
  assert.strictEqual(rows(t).length, 5);
  const back = X.move(t, it, 'Later');
  assert.strictEqual(where(back, 'buildings'), 'LATER');
  assert.strictEqual(rows(back).length, 5);
});

test('a link that another device changed meanwhile is found again, or left alone', () => {
  const it = row(TEXT, 'slowness'), moved = X.add(TEXT, { url: 'https://first.example/', title: 'First', cat: 'CODE', at: AT });
  assert.ok(!/slowness/.test(X.remove(moved, it)), 'further down than it was');
  assert.strictEqual(X.remove(moved.replace('Notes on slowness', 'Notes on speed'), it), null, 'renamed: not there any more');
  assert.strictEqual(X.move(moved.replace('Notes on slowness', 'Notes on speed'), it, 'CODE'), null);
  assert.strictEqual(X.remove(it.raw + '\n\n' + it.raw + '\n', Object.assign({}, it, { from: 900, to: 950 })), null, 'there twice: nobody guesses');
});

test('search looks at title, site, category, tag and quote', () => {
  const n = (q, f) => draw(TEXT, { query: q, filter: f || '' }).items.map(i => i.title.slice(0, 4));
  assert.deepStrictEqual(n('temporal'), ['Temp']);
  assert.deepStrictEqual(n('CHROME'), ['View']);
  assert.deepStrictEqual(n('reading slow'), ['Note']);
  assert.deepStrictEqual(n('css'), ['View']);
  assert.deepStrictEqual(n('parts change'), ['How ']);
  assert.deepStrictEqual(n('', 'READING'), ['How ', 'Note']);
  assert.strictEqual(draw(TEXT, { query: 'zzz' }).matched, 0);
  assert.strictEqual(draw(TEXT, { filter: 'GONE' }).filter, '', 'a category that is gone hides nothing');
});

test('nothing in the inbox becomes part of the page, and only web addresses are links', () => {
  const t = '[ <IMG SRC=X> ]\n- [<img src=x onerror=alert(1)>](https://a.example/"><script>1</script>) (2026-05-02)\n- [Run](javascript:alert(1)) (2026-05-02)\n- <b>note</b>\n  > <i>quote</i>\n', r = draw(t);
  const tags = new Set([...(r.html + r.chips).matchAll(/<\/?([a-z0-9]+)/gi)].map(m => m[1].toLowerCase()));
  ['img', 'script', 'b', 'i'].forEach(x => assert.ok(!tags.has(x), '<' + x + '>'));
  assert.ok(!/href="javascript/i.test(r.html));
  assert.ok(!/href="[^"]*"[^ >]/.test(r.html), 'no attribute is left early');
});

test('what the share menu and the bookmark send becomes a proper link', () => {
  const r = (rec) => X.row(Object.assign({ id: 'x', ts: AT }, rec));
  assert.strictEqual(r({ u: 'https://a.example/how-to-fix-css', t: '' }).title, 'How to fix css');
  assert.strictEqual(r({ u: 'Look at this: https://app.example/post/1?s=20.', l: 'https://app.example/post/1?s=20', t: 'Look at this: https://app.example/post/1?s=20.', c: 'Reading' }).title, 'Look at this');
  assert.strictEqual(r({ u: 'a.example/page', t: 'Bare' }).url, 'https://a.example/page');
  assert.deepStrictEqual([r({ u: 'Buy milk\nand eggs', t: 'Buy milk and eggs' }).kind, r({ u: 'Buy milk\nand eggs', t: 'Buy milk and eggs' }).title], ['note', 'Buy milk and eggs']);
  assert.strictEqual(r({ u: 'https://a.example/', t: 'T', x: 'one\ntwo', c: 'reading' }).quote, 'one two');
  assert.strictEqual(r({ u: 'https://a.example/', t: 'T', c: ' reading  list ' }).sec, 'READING LIST');
});

test('the share menu gets the categories, unless the inbox has a password', () => {
  assert.deepStrictEqual(X.share(TEXT), ['CODE', 'READING']);
  outbox.locked = true;
  assert.deepStrictEqual(X.share(TEXT), []);
  outbox.locked = false;
});

test('one of this device’s own can still change its category while it waits', () => {
  outbox.list = [{ id: 'q1', u: 'https://a.example/', c: 'CODE' }];
  assert.ok(X.holds('q1'));
  assert.ok(X.recat('q1', 'READING'));
  assert.strictEqual(outbox.list[0].c, 'READING');
  assert.ok(!X.recat('gone', 'READING'));
});

// ---- the bookmark and the page for the phone ----------------------------------
const setup = {};
vm.runInNewContext(read('txt/widgets/inbox/inbox-setup.js'), { window: setup, navigator: { userAgent: '', platform: '' }, matchMedia: () => ({ matches: false }), location: {}, URL, document: {} });
const S = setup.__cadeInboxSetup;

test('the bookmark opens the small window with the page’s address, title and selection', () => {
  const click = (base, href, title, picked, blocked) => {
    const mark = S.bookmark(base), loc = { href };
    assert.ok(mark.startsWith('javascript:') && !/[\n"<>]/.test(mark.slice(11)), 'fits into an attribute and into a bookmark');
    let opened = null;
    new Function('location', 'document', 'getSelection', 'window', decodeURIComponent(mark.slice(11)))(loc, { title }, () => picked, { open: (u, to, how) => { opened = [u, to, how]; return blocked ? null : {}; } });
    assert.strictEqual(loc.href, blocked ? opened[0] : href, 'a blocked window: in this one');
    const u = new URL(opened[0]);
    assert.strictEqual(u.origin + u.pathname, new URL(base).href.split('?')[0]);
    assert.strictEqual(u.searchParams.get('widget'), 'inbox');
    assert.ok(/popup/.test(opened[2]));
    return ['clip', 'title', 'text'].map(k => u.searchParams.get(k));
  };
  const base = 'https://me.example/txt.html', odd = "https://a.example/it's%20100%25?a=1&b=%27x%27#top/é";
  assert.deepStrictEqual(click(base, odd, 'Tom & "Jerry" 100% #1', 'picked\nlines'), [odd, 'Tom & "Jerry" 100% #1', 'picked\nlines']);
  assert.deepStrictEqual(click(base, odd, '', null, true), [odd, '', '']);
  assert.strictEqual(click("https://me.example/it's%20100%25%20here/txt.html", 'https://a.example/', 'A', 'x'.repeat(5000))[2].length, 1500);
});

test('the page for the phone gets the address where no server sees it', () => {
  const a = 'https://db.example/rooms/__cade_clips_0123abcd', u = new URL(S.phonePage('https://me.example/txt/widgets/inbox/', a));
  assert.strictEqual(u.origin + u.pathname + u.search, 'https://me.example/txt/widgets/inbox/phone.html');
  assert.strictEqual(decodeURIComponent(u.hash.slice(1)), a);
});

test('the shortcut is there, signed, and speaks of the same things', () => {
  const at = read('txt/widgets/inbox/phone.html').match(/id="get" href="([^"]+)"/), build = read('tools/inbox-shortcut/build.py');
  const file = fs.readFileSync(path.join(__dirname, decodeURIComponent(at[1])));
  assert.strictEqual(file.toString('latin1', 0, 4), 'AEA1', 'signed shortcuts start like this');
  assert.ok(build.includes("NEW = '" + X.tail[1] + "'"), 'the last row of the list, in the shortcut and in txt.html');
  assert.strictEqual(path.basename(decodeURIComponent(at[1]), '.shortcut'), /NAME = '([^']+)'/.exec(build)[1]);
  assert.strictEqual(/NAME = '([^']+)'/.exec(read('txt/widgets/inbox/inbox-setup.js'))[1], /NAME = '([^']+)'/.exec(build)[1]);
});

// ---- manifest -----------------------------------------------------------------
test('the manifest entry is what the widget registers', () => {
  const m = JSON.parse(read('txt/manifest.json')).modules.find(x => x.id === 'inbox');
  let reg = null;
  const win = { __cadeInbox: X, Cade: { roomsApi: {}, baseURL: () => '', loadCSS() {}, registerWidget(w) { reg = w; }, Settings: { onChange() {} } } };
  vm.runInNewContext(read('txt/widgets/inbox/inbox.js'), { window: win, document: { documentElement: { classList: { contains: () => false } } } });
  ['name', 'description', 'icon', 'tags'].forEach(k => assert.strictEqual(reg[k], m[k], k));
  [m.entry].concat(m.css || [], m.precache || []).forEach(f => assert.ok(fs.existsSync(path.join(ROOT, 'txt', f)), f));
});

console.log(passed + '/' + all + ' inbox tests passed');
