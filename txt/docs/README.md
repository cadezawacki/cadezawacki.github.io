# Cade.txt — Module Developer Guide

This guide explains **exactly** how to build and integrate a new **script**,
**widget**, **plugin**, or **config** for Cade.txt. It is written so that an
agent with **no prior context** can create a fully working, fully integrated
module by following it top to bottom.

> TL;DR for the impatient: copy a template from `txt/docs/templates/`, drop it
> under `txt/<kind>/<id>/`, add one entry to `txt/manifest.json`, syntax-check,
> and run `node tools/release.js`. Details + examples below.

---

## 1. What Cade.txt is (the 30-second model)

Cade.txt is a **single-file** static web app: the entire core (the CodeMirror 6
editor, Firebase sync, local storage, settings, the command palette) lives in
**`txt.html`** and is hosted as static files on GitLab Pages (`*.gitlab.io`).
There is **no build step** and **no server** — everything is plain static files
loaded directly by the browser, and a service worker (`sw.js`) makes it work
offline as a PWA.

To keep `txt.html` from growing forever, **leaf features live in external files**
under `txt/` and are loaded at runtime. The app discovers them through a single
index file, **`txt/manifest.json`**, and exposes a small global API,
**`window.Cade`**, that modules use to register themselves and talk to the core.

Four kinds of feature module, plus a data/config kind:

| Kind | Lives in | Appears as | Loads |
| --- | --- | --- | --- |
| **widget** | `txt/widgets/<id>/` | a row in the **Ctrl+K** command palette | lazily, on first open |
| **script** | `txt/scripts/<id>/` | a row in the **Ctrl+K** palette (text transforms) | lazily, on first run |
| **script-pack** | `txt/scripts/<id>/` | MANY rows in the **Ctrl+K** palette from ONE file | lazily, when any of its rows first runs |
| **plugin** | `txt/plugins/<id>/` | a toggle in **Settings** | lazily, when enabled |
| **config** | `txt/configs/<id>/` | data / settings only (no palette row) | at boot (json) or on demand (js) |

**Eager metadata, lazy code:** the manifest carries each module's name/icon/etc.
so the palette can list it **without** downloading its code. The code is fetched
only when the user actually opens/runs/enables it.

**Hard rule:** the app must still launch from `txt.html` if `manifest.json` is
missing or broken. The loader fails silently in that case. Never make core depend
on a module.

---

## 2. File map (where everything is)

```
txt.html                      ← CORE. You rarely edit this. Defines window.Cade,
                                 the loader (bootModules), and buildEditorExtensions.
sw.js                         ← service worker (offline, updates).
tools/release.js              ← run it before you push: a new version of the app.
txt/
  manifest.json               ← THE INDEX. Add one entry per module. (you edit this)
  files.json                  ← what each file is, for updates. Written by tools/release.js.
  docs/
    README.md                 ← this file
    cade-api.md               ← exhaustive window.Cade + __CM6__ reference
    templates/                ← copy these to start a module
      widget-template.js
      plugin-template.js
      script-template.js
  widgets/<id>/<id>.js (+.css)   ← your widget modules
  plugins/<id>/<id>.js (+.css)   ← your plugin modules
  scripts/<id>/<id>.js           ← your script modules
  configs/<id>/...               ← config json / settings js
```

Each module is a **folder** named by its `id` (e.g. `txt/widgets/snake/`),
containing `<id>.js` and an optional `<id>.css`, plus any assets (images, etc.)
in subfolders. Single-file modules are allowed but a folder is the convention.

Real, working examples to read and copy from:
- Widget: `txt/widgets/breakout/breakout.js`, `txt/widgets/snake/snake.js`
- Widget on the widget kit (phone first): `txt/widgets/colorpour/colorpour.js` (a game),
  `txt/widgets/flashcards/flashcards.js` (a utility)
- Widget using the room system (`Cade.roomsApi`) + a synced blob: `txt/widgets/calendar/calendar.js`
- Widget with core shims + module-registered settings: `txt/widgets/timer/timer.js`
- Script pack (many scripts, one file): `txt/scripts/pack-lines/pack-lines.js`
- Plugin: `txt/plugins/code-highlight/code-highlight.js`
- Game with HUD/log: `txt/widgets/crawler/crawler.js`
- Multi-file app in an isolated iframe, sharded synced storage, own router: `txt/widgets/arg/` (see its README.md)
- Widget that edits a room which isn't open, together with core: `txt/widgets/inbox/inbox.js`
  (its iPhone shortcut is made by `tools/inbox-shortcut/build.py`, which says how to renew it)

---

## 3. The universal integration checklist

Every module, regardless of kind, is integrated by these **four steps**:

1. **Create the module file(s)** under `txt/<kind>/<id>/<id>.js` (+ optional
   `<id>.css`). The file is a single IIFE that calls a `Cade.register*` function.
2. **Add one entry** to the `"modules"` array in `txt/manifest.json` describing it.
3. **Validate**: `node -e "new Function(require('fs').readFileSync('txt/<path>/<id>.js','utf8'))"`
   and `node -e "JSON.parse(require('fs').readFileSync('txt/manifest.json','utf8'))"`.
4. **Make it a new version**: `node tools/release.js`. *Required* — installed apps
   only bring their files up to date when `sw.js` changes. It raises
   `CACHE_VERSION` in `sw.js` and `version` in the manifest, and writes
   `txt/files.json`, by which an update downloads only what changed. After a later
   edit in the same change, or a merge: `node tools/release.js --list`.

That's it. No `txt.html` edit is needed for a normal module.

---

## 4. Module anatomy (rules that apply to all kinds)

A module file **must** be:

```js
(function () {
  'use strict';
  if (typeof window.Cade === 'undefined') return;   // safety: core not present
  var Cade = window.Cade;

  // 1) If you have a stylesheet, load it HERE (at module-load time):
  Cade.loadCSS('<id>.css');

  // 2) ...define your feature...

  // 3) Register exactly once:
  Cade.registerWidget({ /* ... */ });   // or registerScript / registerPlugin / registerSetting
})();
```

**Critical rules (these cause real bugs if ignored):**

- **Wrap everything in an IIFE.** Modules share the global scope. A top-level
  `function main(){}` or `var x` would collide with another module. Keep all
  names inside the IIFE.
- **Call `Cade.loadCSS('<id>.css')` at the top of the IIFE, NOT inside a deferred
  callback** like a widget's `open()`. `loadCSS` resolves the path against the
  module's own folder using a context that is only valid **during synchronous
  module load**. By the time `open()` runs (later), that context has moved to
  another module and the CSS path would be wrong. (If you truly must load CSS
  later, capture `var BASE = Cade.baseURL()` at the top and build an absolute
  `<link>` yourself.)
- **Reach the core only through `window.Cade`.** Do not assume other globals
  exist. See the API in §9 / `cade-api.md`.
- **Clean up.** If you add `document`-level listeners or `requestAnimationFrame`
  loops, remove/cancel them when your panel closes (use the panel's `_onClose`).

---

## 5. How to build a WIDGET (step by step)

A widget is a launchable tool — usually a floating panel. It shows up in the
Ctrl+K palette and opens when selected.

The steps below show what a widget is made of. A new one is best built on the
**widget kit** (`"kit": true`; `cade-api.md`, “The widget kit”): its panel fits a
phone, a desktop, its own window and its own page, and sheets, buttons, icons,
sounds, saving and dragging are there and look the same everywhere. Start from
`widgets/colorpour` (a game) or `widgets/flashcards` (a utility).

### 5.1 Create `txt/widgets/hello/hello.js`

```js
/* Hello widget — minimal example. */
(function () {
  'use strict';
  if (typeof window.Cade === 'undefined') return;
  var Cade = window.Cade;
  Cade.loadCSS('hello.css');               // optional

  function open() {
    Cade.closeAllMenus();
    // Toggle: if already open, close it.
    if (document.getElementById('hello-panel')) { document.getElementById('hello-panel').remove(); return; }
    // Cade.mkPanel(id, title, innerHTML) returns a draggable, closeable panel.
    var p = Cade.mkPanel('hello-panel', '👋 Hello', '<div class="hello-body">Hi from a module!</div>');
    // p._onClose runs when the user closes the panel — clean up here.
    p._onClose = function () { /* stop timers / remove listeners */ };
    // Use the editor if you want:
    // Cade.editor.dispatch({ ... });
  }

  Cade.registerWidget({
    name: 'Hello',                          // shown in palette + used for dedupe
    description: 'A tiny example widget',   // shown in palette
    icon: '👋',                             // emoji or inline <svg> string
    tags: 'example,hello,demo',             // comma list, used for fuzzy search
    open: open,                             // REQUIRED: called when selected
  });
})();
```

### 5.2 Optional `txt/widgets/hello/hello.css`

```css
.hello-body { padding: 12px; font-size: var(--text-sm); color: var(--text); }
#hello-panel { top: 60px; right: 12px; width: 220px; }
```

CSS uses the app's theme variables (`--text`, `--surface`, `--accent`,
`--text-muted`, `--border`, `--surface-hover`, …). The panel chrome (title bar,
drag, close ×) is provided by `Cade.mkPanel`; you only style the body.

A widget's own link (`txt.html?widget=<id>`) shows its panel and hides the rest of
the page. What a widget puts on `document.body` itself is hidden there as well
unless it is marked: `data-cade-full` on the element of a widget that has no panel
and fills the page (removed or `hidden` = closed), `data-cade-layer` on anything
beside the panel (the copy of a card being dragged, a full-screen view, a frame to
print). Dialogs and menus of `CadeDialog` need nothing. There a panel is as tall as
its content; one whose CSS gives it a height of its own (or both `top` and `bottom`)
fills the window. A widget that works on the note itself has `"solo": false` in the
manifest: its link opens the whole app. `node tools/widget-links/test.js` opens such
links on a phone (`all`: every widget's).

### 5.3 Add to `txt/manifest.json`

```json
{
  "id": "hello",
  "type": "widget",
  "name": "Hello",
  "description": "A tiny example widget",
  "icon": "👋",
  "tags": "example,hello,demo",
  "category": "home",
  "since": "2026-12-29",
  "entry": "widgets/hello/hello.js",
  "css": "widgets/hello/hello.css"
}
```

The `name/description/icon/tags` **must match** what your `registerWidget` uses
(the manifest version powers the palette before code loads; the registered
version replaces it after load — they dedupe by `name`).

### 5.4 Finish

Validate, then `node tools/release.js`. Done — the widget now appears in Ctrl+K
and in the Widget Library, and loads on first open.

> Patterns worth copying from the games: persistent high score via
> `Cade.store.get/set`, a `requestAnimationFrame` loop that self-stops when
> `panel`/`canvas.isConnected` is false, an `Escape`-to-close `keydown` handler
> registered with `{ capture:true }` and removed in `_onClose`, and touch
> support via `pointerdown`/`pointerup` swipe deltas.

---

## 6. How to build a SCRIPT (step by step)

A script is a **text transform** in the Ctrl+K palette. It receives the current
selection (or current line, or whole doc) and rewrites it. Scripts are the same
format whether inline or external.

A script module calls `Cade.registerScript(source)` where `source` is a **string**
beginning with a `/** … **/` JSON metadata header, followed by a `function main(ctx)`.

### 6.1 Create `txt/scripts/shout/shout.js`

```js
(function () {
  'use strict';
  if (typeof window.Cade === 'undefined') return;
  window.Cade.registerScript(`/**
    {
      "name": "Shout",
      "description": "UPPERCASE the selection (or whole document)",
      "icon": "📣",
      "tags": "uppercase,shout,caps"
    }
  **/
  function main(ctx) {
    var text = ctx.selection || ctx.fullText;
    var out = text.toUpperCase();
    if (ctx.selection) ctx.selection = out; else ctx.fullText = out;
  }`);
})();
```

### 6.2 The `ctx` API your `main(ctx)` receives

| Member | Meaning |
| --- | --- |
| `ctx.fullText` (get/set) | the entire document. Setting it replaces the whole doc. |
| `ctx.selection` (get/set) | the user's selected text; if there's no selection it is the current non-empty line; if the cursor is on an empty line, `ctx.selection` is `''` (so the idiom `ctx.selection || ctx.fullText` targets the whole doc). Setting it writes back to that range. |
| `ctx.text` (get) | convenience: the effective input (`selection` if present else `fullText`). |

**Idiom:** read with `var t = ctx.selection || ctx.fullText;`, then write with
`if (ctx.selection) ctx.selection = out; else ctx.fullText = out;`.

**Available globals inside `main`:** `window`, `document`, `ctx`, `showToast`.
If you declare it as `async function main(ctx)`, you additionally get
`secureKeywordPrompt`, `encryptText`, `decryptText`, and the host awaits it.

### 6.3 Add to `txt/manifest.json`

```json
{
  "id": "shout",
  "type": "script",
  "name": "Shout",
  "description": "UPPERCASE the selection (or whole document)",
  "icon": "📣",
  "tags": "uppercase,shout,caps",
  "entry": "scripts/shout/shout.js"
}
```

Then validate and run `node tools/release.js` as usual.

### 6.4 SCRIPT PACKS — many scripts in one module

When you have a family of related transforms, don't create one folder per
script. A **script-pack** is a single module file that calls
`Cade.registerScript(...)` once per script, with ONE manifest entry that lists
each script's palette metadata (the palette shows all rows before the code
loads; selecting any row loads the pack once and every script becomes live).

`txt/scripts/mypack/mypack.js`:
```js
(function () {
  'use strict';
  if (typeof window.Cade === 'undefined') return;
  var registerScript = function (src) { window.Cade.registerScript(src); };

  registerScript(`/** {"name": "One", "description": "…", "icon": "1️⃣", "tags": "a,b"} **/
  function main(ctx) { /* … */ }`);

  registerScript(`/** {"name": "Two", "description": "…", "icon": "2️⃣", "tags": "c,d"} **/
  function main(ctx) { /* … */ }`);
})();
```

Manifest entry — `type: "script-pack"` plus a `scripts` array whose
`name/description/icon/tags` **must match** each registered script:
```json
{
  "id": "mypack",
  "type": "script-pack",
  "name": "My Pack",
  "description": "What the pack groups together",
  "entry": "scripts/mypack/mypack.js",
  "scripts": [
    { "name": "One", "description": "…", "icon": "1️⃣", "tags": "a,b" },
    { "name": "Two", "description": "…", "icon": "2️⃣", "tags": "c,d" }
  ]
}
```

Real examples: `txt/scripts/pack-lines/`, `pack-case/`, `pack-convert/`,
`pack-data/`, `pack-tools/`, `pack-fancy/`, `pack-clean/` — the bulk of the
built-in transform catalogue lives in these packs.

> Scripts that must stay INSIDE `txt.html` (do not move them into packs):
> `Bold (…)` / `Italic (…)` / `Underline (…)` (bound to Ctrl+B/I/U in core),
> the `Add Color` family + `Migrate Highlights` (core highlight sentinel),
> `Insert Image`, `Encode (AES)` / `Decode (AES)`, `Download`, `Select All`
> (each is welded to a core subsystem).

---

## 7. How to build a PLUGIN (editor injection, step by step)

A plugin injects a **CodeMirror 6 extension** (a `ViewPlugin`, a set of
decorations, a keymap, etc.) into the live editor. Plugins are **gated by a
Settings toggle** and load only when enabled. The core's plugin registry keeps
your extension alive **across room switches** (the editor state is rebuilt on
every room change) and lets the user toggle it on/off.

### 7.1 Create `txt/plugins/marker/marker.js`

```js
/* Example plugin: underline every TODO occurrence. */
(function () {
  'use strict';
  if (typeof window.Cade === 'undefined') return;
  var Cade = window.Cade;
  var CM = Cade.CM;                                   // = window.__CM6__
  if (!CM || !CM.ViewPlugin || !CM.Decoration) return;
  Cade.loadCSS('marker.css');

  var ViewPlugin = CM.ViewPlugin, Decoration = CM.Decoration;

  function build(view) {
    var ranges = [], doc = view.state.doc, re = /TODO/g;
    for (var r = 0; r < view.visibleRanges.length; r++) {       // VIEWPORT ONLY = fast
      var from = view.visibleRanges[r].from, to = view.visibleRanges[r].to;
      var s = doc.lineAt(from).number, e = doc.lineAt(to).number;
      for (var i = s; i <= e; i++) {
        var line = doc.line(i), m;
        re.lastIndex = 0;
        while ((m = re.exec(line.text)) !== null) {
          ranges.push(Decoration.mark({ class: 'cm-todo-mark' })
            .range(line.from + m.index, line.from + m.index + m[0].length));
        }
      }
    }
    ranges.sort(function (a, b) { return a.from - b.from || a.startSide - b.startSide; });
    return Decoration.set(ranges, true);
  }

  function P(view) { this.decorations = build(view); }
  P.prototype.update = function (u) {
    if (u.docChanged || u.viewportChanged) this.decorations = build(u.view);
  };
  var ext = ViewPlugin.fromClass(P, { decorations: function (v) { return v.decorations; } });

  // id MUST equal the manifest id (the on/off toggle re-activates by this id).
  Cade.registerPlugin({ id: 'marker', ext: ext });
})();
```

`txt/plugins/marker/marker.css`:
```css
.cm-todo-mark { text-decoration: underline wavy var(--accent); }
```

### 7.2 Add to `txt/manifest.json` (note the plugin-only fields)

```json
{
  "id": "marker",
  "type": "plugin",
  "name": "Highlight TODOs",
  "description": "Underline every TODO in the document",
  "entry": "plugins/marker/marker.js",
  "css": "plugins/marker/marker.css",
  "settingKey": "plugins.marker",
  "section": "Editor",
  "default": false
}
```

- `settingKey` (required for a togglable plugin): the loader auto-registers a
  toggle Setting under this key. When ON, your module is loaded; when OFF, your
  extension is removed from the editor.
- `section`: which Settings section the toggle appears in (`Appearance` /
  `Editor` / `Behavior` / `Plugins` / any custom string). Defaults to `Plugins`.
- `default`: initial toggle value (usually `false`).
- `eager` (rare): if `true` and there's no `settingKey`, load the plugin at boot.

### 7.3 Plugin rules

- `ext` is **any** CM6 extension: a `ViewPlugin`, `Cade.CM.keymap.of([...])`,
  a state field, or an array of these.
- **`id` must equal the manifest `id`.** Toggling the Setting off calls
  `__unregisterPlugin(id)`; toggling back on re-activates the stored extension by
  the same `id` (the module script itself is load-deduped and won't re-run).
- Build decorations from `view.visibleRanges` only (viewport) so large documents
  stay fast. Skip lines longer than ~2000 chars (embedded-image/data lines).
- Always-on, foundational editor behavior should stay in core. Plugins are for
  **optional/toggleable** editor features.

---

## 8. How to build a CONFIG (data or settings)

`txt/configs/` holds two flavors, dispatched by file extension:

- **JSON data** (`"entry": "configs/foo/foo.json"`): fetched at boot and stored
  at `window.Cade._configs["<id>"]` for the core/other modules to read.
- **Settings code** (`"entry": "configs/foo/foo.js"`): loaded like any module;
  inside, call `Cade.registerSetting({...})` to add grouped settings.

Manifest entry:
```json
{ "id": "mytheme", "type": "config", "entry": "configs/mytheme/mytheme.json" }
```

A settings `.js` config example:
```js
(function () {
  'use strict';
  var Cade = window.Cade;
  Cade.registerSetting({
    key: 'myfeature.enabled', label: 'Enable my feature', type: 'toggle',
    default: false, section: 'Behavior', hint: 'What this does.',
    apply: function (on) { /* react to the value */ }
  });
})();
```

---

## 9. `window.Cade` API (quick reference)

Full reference in `txt/docs/cade-api.md`. The essentials:

**Registration**
- `Cade.registerWidget({ name, description, icon, tags, open })`
- `Cade.registerScript(sourceString)` — `/** {json} **/ function main(ctx){}`
- `Cade.registerPlugin({ id, ext })` — `ext` = CM6 extension
- `Cade.registerSetting({ key, label, type, default, section, hint, options, apply, getState })`

**Core handles**
- `Cade.editor` — the CodeMirror `EditorView`
- `Cade.CM` — the CodeMirror exports (`= window.__CM6__`): `EditorView`,
  `EditorState`, `ViewPlugin`, `Decoration`, `WidgetType`, `Compartment`,
  `keymap`, `lineNumbers`, `history`, `undo`, `redo`, `basicSetup`, …
- `Cade.store` — synchronous key/value (localStorage-backed): `.get(k)`,
  `.set(k,v)`, `.remove(k)`, `.keys()`, `.sizeOf(k)`
- `Cade.idbStore` — async IndexedDB store for big blobs: `.get`/`.set`/`.remove`/`.keys` (Promises)
- `Cade.Settings` — `.get(key)`, `.set(key,val)`, `.onChange(key,cb)`

**UI helpers**
- `Cade.mkPanel(id, title, innerHTML)` → draggable/closeable panel element (set
  `panel._onClose` for cleanup)
- `Cade.showToast(message, type, durationMs)` — `type` ∈ `'info'|'success'|'error'`
- `Cade.haptic(ms)` — vibrate on supported devices (never shorter than 20 ms: shorter isn't felt on many phones)
- `Cade.escapeHtml(str)` — HTML-escape for safe innerHTML
- `Cade.closeAllMenus()` — close any open header menus/dropdowns

**Lifecycle + assets**
- `Cade.onEditorUpdate(cb)` — `cb(viewUpdate)` on every editor change (for live
  panels like the outline). Check `update.docChanged` / `update.selectionSet`.
- `Cade.loadCSS(relPath)` — inject your module's stylesheet (call at load time)
- `Cade.asset(relPath)` / `Cade.baseURL()` — resolve a file inside your module folder

---

## 10. `manifest.json` schema

```jsonc
{
  "schema": 1,
  "version": "2026.06.26-5",        // raised by tools/release.js on EVERY change
  "modules": [
    {
      "id": "snake",                 // REQUIRED, unique. = folder name + cache/dedupe key
      "type": "widget",              // REQUIRED: widget | script | script-pack | plugin | config
      "name": "Snake",               // widget/script: REQUIRED (palette label + dedupe)
      "description": "…",            // palette description
      "icon": "🐍",                  // emoji or inline <svg> string
      "tags": "game,snake,arcade",   // comma list, fuzzy-search keywords
      "category": "action",          // widget: its shelf in the Widget Library, and for a
                                     // game in the Arcade (the ids: CATS in
                                     // widgets/library/library.js; “command”: not listed)
      "since": "2026-12-29",         // widget: the day it came; shown under New for a while (a second lot on the same day: "2026-12-29T18:00")
      "entry": "widgets/snake/snake.js",   // REQUIRED. path RELATIVE to ./txt/
      "css": "widgets/snake/snake.css",    // optional, precached for offline
      "precache": ["widgets/snake/assets/x.png"], // optional extra files for offline
      "needs": true,                 // widget: every script and style in `precache` is
                                     // asked for as soon as it opens, so fetch them along
                                     // with the entry (a list: only these are)
      "kit": true,                   // widget: built on the widget kit (window.CadeKit),
                                     // which is loaded before its entry
      "settingKey": "plugins.foo",   // plugin only: gates load behind a toggle
      "section": "Editor",           // plugin only: Settings section for the toggle
      "default": false,              // plugin only: initial toggle value
      "eager": false,                // plugin/other: load after every start, once the
                                     // page is idle (rare)
      "offline": "always",           // widget: download with the app, so it works
                                     // offline even if never opened (important widgets)
      "pictures": "widgets/foo/img/",// widget: a folder with hundreds of .webp pictures that
                                     // aren't in `precache` (section 11)
      "offlineNote": "…",            // widget: a few words behind its row in Storage Insights
      "solo": false,                 // widget: it works on the note itself, so its own link
                                     // (?widget=<id>) opens the whole app with it switched on
      "scripts": [                   // script-pack only: one palette row per entry;
        { "name": "…", "description": "…", "icon": "…", "tags": "…" }
      ]
    }
  ]
}
```

> No directory listing exists on static hosting, so the manifest is the **only**
> way the app (and the service worker) discover modules. If it isn't in the
> manifest, it does not exist. List concrete asset files in `precache` for
> offline (folders can't be auto-walked).

---

## 11. Offline / service worker

The service worker (`sw.js`) reads `txt/manifest.json` on install and downloads
the `entry`, `css`, and `precache` files of the modules **kept offline**:

- the app's own modules: scripts, script packs, plugins and config modules;
- the boot file (`entry`) of each `eager` widget, which runs at every start;
  the rest of an eager widget (core, panel, styles) is cached when it's used
  and can be cleared like any other widget's;
- widgets marked `"offline": "always"`: use it for an important widget that
  must work offline even if it has never been opened (Storage Insights, the
  Widget Library, and Reminders, whose alert screen shows every module's alerts);
- widgets the user pinned ("Keep offline" in Storage Insights), or all of them, new
  ones included ("Keep all widgets" there); one unticked by hand stays out;
- on an update, widgets the previous version had cached that were opened in the
  last 90 days.

Any other widget is cached the first time it's opened: what it loads right away,
and a few seconds later the rest of what it lists, so list every file it needs in
`css` / `precache`. Pins and last-opened times live in the page
(`Cade.offline`) and are mirrored to the `cade-meta` cache for the worker.
What is kept and not all here (a download cut short, something the browser threw
out) is brought soon after the next start.

A widget with **a folder full of pictures** (Birding, Crystals) names it in
`"pictures"`, its `list.json` in `precache`, and the folder in `PICTURES_PATH`
(`sw.js`). `node tools/release.js` writes that list. The pictures live in
`cade-pictures-v1`, which updates leave alone: those looked at, and all of them
when the widget is kept. A picture of another version is brought again.

**Force reload** empties the app cache and downloads again only what is kept
offline; Storage Insights lists what is cached, its size, and clears one widget
or all of them (`Cade.offline.scan / keep / keepAll / download / clear / clearAll`).

**Everything is answered from the cache, at once; the network never holds up a
page.** What is new comes in afterwards:

- **An update** (`node tools/release.js` before the push: `sw.js` has to change).
  The new worker waits until the page that noticed it has started, then takes
  over every file that is still the same and downloads the others, by the hashes
  in `txt/files.json`. The next start runs the new version. When a file doesn't come
  (no connection, a server that is too busy), or isn't what the list says (GitLab
  Pages hands out older files too for a few minutes after a release), the version at
  hand stays and the next start tries again. After a quarter of an hour it is the list
  that must be wrong (numbers raised by hand, a merge): then what comes will do, and
  without a list for exactly this `CACHE_VERSION` and manifest version every file is
  downloaded again.
- **Pages** are compared with the server a few seconds after each start. For
  `txt.html`, `ppc.html` and `mine.html` one copy answers every address, whatever
  follows the `?`.
- **An older copy never replaces a newer one**: an answer whose `Last-Modified` is
  older than that of the copy at hand comes from a server that is still behind.
- **Files under `txt/`** are checked when they are used and the last check is a
  day old; the site's other files at every use; libraries with a version in
  their address never again.
- **Back online**: is there a new version, and is anything missing that is kept
  offline? Nothing else.
- On `localhost` and the local network everything is checked at every use, so a
  change shows on the second reload.

**A page that is opened** comes from a second copy of `txt.html` that the worker
makes for the first frame's sake: the start page (section 15). It and its files exist
only in the cache. Whenever one of them is missing, the page is served whole.

---

## 12. Validate & test

**Syntax-check (do this before every commit):**
```bash
# module JS parses?
node -e "new Function(require('fs').readFileSync('txt/widgets/<id>/<id>.js','utf8')); console.log('OK')"
# manifest is valid JSON?
node -e "JSON.parse(require('fs').readFileSync('txt/manifest.json','utf8')); console.log('OK')"
# do sw.js, the manifest and txt/files.json fit the files? (else: node tools/release.js)
node tools/release.js --check
# (if you DID edit sw.js) offline copies and updates
node txt/core/sw-offline.test.js
# (…or Storage Insights) in a browser: keep all widgets, take the server away, open them
node tools/widgets-offline/test.js [all | <id>,<id>…]
# (a widget with text fields) on an iPhone: can what is typed be seen above the keyboard, does the
# page stay where it is, can the panel be closed while typing and afterwards?
node tools/keyboard/test.js <id>,<id>…
# (if you DID edit the bars, the classes of <body> or the start) the start picture
node txt/core/startpic.test.js
# (if you DID edit how rooms are synced, section 16) two devices, bad connections
node txt/core/sync.test.js
# (if you DID edit the widget kit) its part without a page
node txt/core/widget-kit.test.js
# (if you DID edit the spelling) the dictionary
node txt/core/spell.test.js
# (if you DID edit txt.html) every inline <script> still parses?
node -e "const h=require('fs').readFileSync('txt.html','utf8');[...h.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].forEach((m,i)=>{try{new Function(m[1])}catch(e){console.log('ERR',i,e.message)}});console.log('checked')"
```

**Manual test in the browser:**
- **Widget/script:** open Ctrl+K, type the name → it appears (from manifest
  metadata, before code loads). Select it → code fetches once (watch Network) →
  it runs. Reopen → no second fetch.
- **Plugin:** Settings → your section → toggle on → effect appears live; switch
  rooms → effect persists; toggle off → effect removed.
- **Offline:** load online once and open the module (or mark it `"offline": "always"`),
  then go offline and reload → the module still works, and Storage Insights lists it as cached.
- **Fallback:** temporarily rename `manifest.json` → the app still launches with
  built-in features intact (proves you didn't couple core to your module).

---

## 13. Common mistakes (read this!)

1. **Forgot `node tools/release.js`** → existing users keep the old files, or
   download all of them again.
2. **`Cade.loadCSS` inside `open()`** instead of at module top → wrong CSS path /
   no styles. Load CSS at the top of the IIFE.
3. **No IIFE / top-level globals** → collisions with other modules. Wrap everything.
4. **Plugin `id` ≠ manifest `id`** → the on/off toggle can't re-activate the plugin.
5. **Manifest `name` ≠ registered `name`** (widgets/scripts) → duplicate palette rows.
6. **Building decorations over the whole doc** instead of `view.visibleRanges` →
   slow on big files. Viewport only; skip >2000-char lines.
7. **Leaking rAF loops / listeners** → set `panel._onClose` to cancel them and
   remove any `document`-level `keydown` handlers you added.
8. **Editing `txt.html` for a normal module** → unnecessary; only the manifest and
   `tools/release.js` are needed. Core only changes if you need a *new* Cade API.
9. **Work at the start** that could wait → see §15.

---

## 14. If you genuinely need a new core capability

If your module needs something `window.Cade` doesn't expose yet (a new lifecycle
hook, a new core handle), add it to the `window.Cade` object in `txt.html` (near
the top of the main `<script>`) using a **late-bound** getter or a thin wrapper
around an existing internal, then document it in `cade-api.md`. Keep core
additions minimal and generic. Example precedent: `Cade.onEditorUpdate` was added
so panel modules (outline) could rebuild on edits.

---

## 15. Keep the start fast

The note is on the screen, ready to type in, before anything else happens. The
order (search `txt.html` for "STARTING UP"):

1. the page, from the worker's cache; nothing from another site holds it up. Its
   first frame is the **start picture**: the app as it looked last time;
2. the editor with the open note (`_firstPaint`);
3. the plugins that change the editor, together, in one step. Now the page looks
   like the picture, and the picture goes (`_startShown`);
4. the sync library, when sync is set up; then the room connects;
5. once the page is idle (`_whenIdle`): eager widgets, device plugins, spelling.

**The start page.** A browser may run all of a page's scripts before it draws anything
(Safari does, unless reading the page takes it longer than a frame). So `sw.js` ("the
start page") makes another one of `txt.html`, which the first frame needs nothing but:

- of the `<head>` everything but its script, and of the app's style (`<style data-app>`)
  only the rules above the mark `up to here before the first frame`: the colors, `<html>`,
  `<body>`. A rule that says something about `<html>` or `<body>` themselves goes above it,
  or everything is laid out twice;
- the start picture, ready to be drawn, with the fonts it uses;
- all the rest in a `<template>`, put in place piece by piece once that frame is on the
  screen; the two big scripts as files (`./__cade/txt-<hash>.js`), of which Chrome keeps
  the compiled code.

It lies in a small cache of its own (`cade-start`), from which Chrome and newer Safaris
take the plain address without waking the worker. `sw-offline.test.js` puts the real one
together again and compares it with `txt.html`.

**The start picture.** The scripts need a moment, on a phone half a second and more.
`txt/core/startpic.js` saves what is on the screen (markup, the style rules it uses,
the first lines of the note) once the page is idle, after changes and when the app is
put away: into the start page, and into `localStorage`. The first script in `<body>`
looks at the next start whether it is still right (the room, the theme, the note's text
as it is now), and otherwise puts up another. It should look exactly like the page
underneath, so:

- a bar or button that is always on the screen and sits directly in `<body>` belongs
  in `PARTS`, a class of `<body>` that is still there after the next start in
  `LASTING`; with any other class on `<body>` no picture is taken;
- what a start can't know yet looks in it as it does when the app starts (`FRESH`);
- rooms with a password, and rooms that keep no copy on this device, are in it
  without a word of their text. Whatever takes a room's text off the device calls
  `_startPicDrop(name)`, which clears that room's picture whichever tab made it;
- nothing depends on it: without a picture the app starts as it would anyway.

What keeps it that way:

- **A library is loaded by what needs it, when it needs it.** The database:
  `await _fbOpen(url)` in core, `await window.__fbReady()` in a module. Zip files:
  `await Cade.zipLib()`. Never a `<script src>` in the `<head>`.
- **An eager widget's `entry` is a small boot file.** The rest loads when the
  widget is opened.
- **Memory counts as well.** A phone closes the apps that need the most first, and the
  next look at the app is a cold start. Big data is kept in the form that is used, not in
  the one it came in (`txt/core/spell.js`: a dictionary in 2 MB instead of 60).
- **Don't ask for sizes while the page starts** (`innerWidth`, `offsetHeight`,
  `getBoundingClientRect`, `visualViewport.height`, `document.fonts.ready`): each
  makes the browser lay out a half-built page. Wait for `_firstPaint` or a
  `requestAnimationFrame`.
- **Read `localStorage` once**, and draw a list once, after all it needs is known
  (`_booting`).
- **Measure on a slow machine**: Chrome DevTools → Performance → CPU 4× slowdown,
  with a long note and many rooms. Look at the pictures of the frames, too: a first
  frame that comes early and is blank helps nobody.

And what is opened later:

- **A widget's files are fetched together.** Its entry asks for its style and its
  other parts, and those for more: over a phone's connection each step takes about a
  tenth of a second. `css` is fetched along with the entry; `"needs"` in the
  manifest names the scripts and styles that go with them.
- **A widget opens in its own style**: its first `open()` waits for the styles its
  entry asked for (`_cssReady`), so nothing shows unstyled, and a size it takes
  while opening is the right one.
- **A list that can get long makes only the rows in sight** (the command list:
  `_pickerMake`). One that isn't on screen isn't made at all (the room manager's
  tabs: `_rmShows`). When something in it changes it stays where it was scrolled to:
  rows that are only estimated (`content-visibility`) would let it jump.

---

## 16. How a room's text gets to the server

Rooms are edited on several devices, often one that was offline for hours, over
connections that go in the middle of a write, and in several windows of one device.
What keeps every line:

- **No write goes over a text of the server that isn't in it.** Each one names the
  server's text node it was made from by its signature (`expect`, `_nodeSig`); when the
  server has another one by now, it refuses (`push-stale`), and that text is merged in
  first. While somebody types, the other device's text isn't put into the editor: it
  waits (`pendingRemoteText`), and goes along with what is sent.
- **A room's text is written by `_fbPutText`, never by `ref.set()`.** The database
  library keeps a `set()` that wasn't answered when the connection went and sends it
  again on reconnect, over whatever another device wrote meanwhile. `_fbPutText` gives
  the write up as soon as the connection goes (`push-dropped`), and the room is compared
  with the server afresh. Only a room that no other device can have changed (a new copy,
  a new name) and a room's new key may wait for the connection (`{ keep: true }`).
- **The base** (`loadRoomSynced`) is the text both sides had last. One that is newer
  than what the text here was made from makes its lines look deleted; an older one is
  safe, at worst a line is there twice. So a room's text, its base and the note of what
  was sent are read at one moment (`_openText`), each window has the base of its own text
  in memory (`_inHere`), and the base is moved only when a write was answered or was
  found on the server.
- **Nothing at all under a room's name is no empty note** (that one is an encrypted empty
  text). The database is another one now, or was emptied, and the copy here may be the
  last; or the room was just deleted on another device, which says so a moment later. So
  the text here stays, and goes up after some seconds if the account still has the room
  (`_sendGone`). Copies of idle rooms are only dropped here after the server was asked
  which rooms it has (`_askServerRooms`); one it lacks stays, and can't be made sync-only.
- **A write that arrived without an answer** is found by `_sentArrived`: by its
  signature or its text, or because every line it changed is there as it is
  (`_mergeHas`). A longer line that has it as a part doesn't count: that may be another
  entry ("milk", "oat milk"). What was sent is in `_ours`, and in a note next to the
  stored version number, for when the app is closed before the answer comes.
- **The text says whether the server moved on, not the version number** `v`: that is
  raised a moment after the text is written, and whoever reads in between sees new
  text under the old number. The number counts where there's no base, and when the
  server's is lower than the one stored here (read before the server is asked).
- **Both changed something**: the merge keeps both. While typing, that goes for the same
  line too (`_mergeClash`): it is merged word by word (`_mergeWords`), with what each of the
  two put in, and once each. A line that Enter cut in two, or that became one with the next,
  is still that line (`_mergeSameLines`). Two new lines at the same place are two entries and
  both stay, also when one looks like a part of the other. So are two that were put into the
  same empty line, whether there's a bullet, a number or a box in it (`_lineIsEmpty`).
  When a room is compared after being offline and the same line was changed two ways, the
  merge screen asks (about a room that isn't open: when it is opened); until then the
  server keeps its text and this device its own. Closed without an answer, the other
  text becomes a room of its own.
- **Merged again, nothing changes**: `_mergeHas` sees by that whether the server's text has
  what was typed here. If it doesn't see it, the base stays older than it could be, and the
  same words count as typed twice. For what is sent, `_mergeHere` looks after that: a line
  that is new on the server isn't put in again when it was in a text that went up from this
  device after the base (`had` in `_ours`; the window that sent it tells the others) and was
  changed or taken out here since. It has to be the same one for sure: next to the same line,
  there once, and without it no word of the base may be gone. So "- milk", typed into two
  lists on two devices, stays in both. And it is merged from the last text of this device
  that the server got (`_oursFrom`), also when another window sent that: what is written goes
  over the server's text of that moment only, which was made from it. Otherwise a word that
  was half typed then ("w1") stays next to the whole one.
- **A text from elsewhere goes into the editor as one small change per place**
  (`_remoteChanges`). A single one, from the first to the last difference, takes the
  caret to its start when somebody is typing in between, and the rest of the word lands
  there. Lines that come in where the caret is go above and below its own line
  (`_aroundCaret`), and the empty line somebody is about to fill stays (`_keepCaretLine`):
  two people who add to a list at the same time both start from the same empty line.
- **A room that isn't open** goes the same way (`_roomPushOther`), and what couldn't
  go up is sent once the connection is back (`_roomSendUnsent`).
- **Two windows of one device** share what is stored, and each has its own connection.
  They hand each other what was changed (`tabSync`), with the keys of the texts it was
  made from (`_ours`, oldest first; the text here now is always the last one). The other
  one merges from the last text both know, and takes over the later one of the two bases.
  When both hand over something at the same moment, each puts the two together and comes to
  the same text: that one counts as known to both (`made`), before it is passed on. (With
  letters typed here since, it is worked out without them.)

A device with a version of the app from before this still overwrites when both come back
at the same moment.

`txt/core/sync.test.js` plays these with two devices with one or two windows each, a
stand-in for the database, delays in every order and connections that go at any moment;
`people()` types words meanwhile, whole ones or letter by letter, into lines of their own or
all into the same one, and looks for each of them at the end. With one window on each device
none was there twice. With two windows on one of them, a new line that is typed on in one of
the two can be (1 to 2 of 100 rounds in which everybody types into the same line at the same
time; before `_mergeWords`: more than 60). `filing()` types in one window while links are filed
in the other one and on another device: in 2,000 rounds nothing was there twice and no letter
was left over (before `_mergeHere` and `_oursFrom`: in 44). `adding()` has two people add to
the same list at the same place: in 3,000 rounds each item was on a line of its own, once
(before `_keepCaretLine`: in 882). With a second window open an item was there twice in 27 of
3,000. With connections that keep dropping, a copy of the room can be made that wasn't
needed. No word was lost.
