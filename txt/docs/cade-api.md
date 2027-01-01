# `window.Cade` — full API reference

The single global that feature modules use. Defined at the top of the main
`<script>` in `txt.html`. All accessors are **late-bound** (they resolve core
handles at call time), so a module may call any of these from inside its
callbacks even though it loaded before/after various core pieces.

## Registration

### `Cade.registerWidget(widget)`
Adds a launchable widget to the Ctrl+K palette.
```ts
widget = {
  name: string,          // REQUIRED. palette label; also the dedupe key
  description?: string,  // palette subtitle
  icon?: string,         // emoji or inline "<svg ...>...</svg>" string
  tags?: string,         // comma-separated fuzzy-search keywords
  category?: string,     // only without a manifest entry: its shelf in the Widget
                         // Library; 'command' for one that does something at once
  open: () => void,      // REQUIRED. invoked when the user selects it
}
```
Typical `open()` toggles a `Cade.mkPanel(...)`. The widget object may carry extra
fields freely.

### `Cade.registerScript(source: string)`
Registers a Ctrl+K text-transform. `source` is a string:
```
/**
  { "name": "...", "description": "...", "icon": "...", "tags": "..." }
**/
function main(ctx) { /* read/write ctx.fullText / ctx.selection */ }
```
`main` may be `async function main(ctx)`. Inside `main` you have globals:
`window`, `document`, `ctx`, `showToast` (and for async: `secureKeywordPrompt`,
`encryptText`, `decryptText`).

**`ctx`:** `ctx.fullText` (get/set whole doc), `ctx.selection` (get/set the
selection / current line; `''` when the cursor is on an empty line), `ctx.text`
(get effective input).

### `Cade.registerPlugin({ id, ext })`
Injects a CodeMirror 6 extension into the live editor and keeps it across room
switches.
- `id: string` — **must equal the module's manifest `id`** (used by the on/off
  toggle to re-activate).
- `ext` — any CM6 extension: a `ViewPlugin`, `Cade.CM.keymap.of([...])`, a state
  field, or an array of these.

The plugins that load with the page take effect together, in one step once all of
them have registered; one that is switched on later takes effect right away.

### `Cade.registerSetting(def)`
Adds a Settings entry. (Plugins usually get one auto-created from `settingKey`.)
```ts
def = {
  key: string,                 // storage key, e.g. "myfeature.enabled"
  label: string,
  type: 'toggle'|'select'|'text'|'number'|'range'|'color',
  default?: any,
  section?: 'Appearance'|'Editor'|'Behavior'|'Storage'|'Devices'|'Plugins'|string,
  group?: string,               // sub-heading inside the category
  tags?: string,                // extra search words, e.g. 'font size zoom'
  hint?: string,
  options?: { value, label }[], // for type:'select' (≤4 short options render as a segmented control)
  min?, max?, step?, unit?,     // for 'number' / 'range'
  apply?: (value) => void,      // called on change AND once at registration
  getState?: () => any,         // proxy a value owned elsewhere (then not persisted here)
}
```
The Settings dialog (`txt/core/settings-ui.js`) files each entry under a
category (Appearance, Editor, Markdown & typing, Behavior, Rooms & sidebar,
Mobile, Storage & snapshots, Devices & sync, Editor plugins) — `section` maps
onto these, an unknown section gets a category of its own — and searches the
label, hint, `tags`, category, group and key with fuzzy matching.

### Dragging list rows between sections (`Cade.rowDrag`)
The clip inbox and the todo list use one helper: mouse = press a row and move
it; touch = press and hold (~0.35s) until it lifts, then drag (a quick swipe
still scrolls, a tap still taps). Returns `{ active() }`, or null if missing.
```js
Cade.rowDrag({
  box, scroller,                 // rows' container; what auto-scrolls near its edges
  row: '.my-row', ignore: '.my-btn',   // draggable rows; parts that never start a drag
  target: '.my-sec[data-sec]', keyOf: el => el.dataset.sec,   // drop targets → section key
  from: row => sectionKeyOf(row),      // null = this row can't be dragged
  payload: row => itemOf(row),         // read when the drag starts
  onDrop: (payload, key) => move(payload, key),
  enabled: () => true,
});
```
Classes while dragging: `body.row-dragging`, `.row-drag-src`, `.row-drag-ghost`, `.row-drop-on`.

### The todo room — `Cade.todo` (Digest & Todo plugin, when enabled)
How to read the todo room the way its list does. Kanban and Eisenhower use it
when the open room is the todo room.
| Call / event | Does |
| --- | --- |
| `isTodoRoom(name?)` | is this (default: the open room) the todo room |
| `room()` / `digestRoom()` | the room names |
| `sectionHead(line)` | `{name, key, style}` for a `[ GROUP ]` (or `# Group`) line, else `null` |
| `heading(name)` | the heading line for a new group: `[ NAME ]` |
| `splitBody(body)` | an item's text after its checkbox → `{text, suffix}`; `suffix` is the `" (2026-11-04 14:32 · Home › digest)"` metadata (keep it at the end) |
| `toggleLine(line)` | the line ticked / unticked the todo room's way (`[x]` + a done stamp, no strike-through) |
| `stamp(text)` | `text` + a fresh metadata suffix, for a new item |
| `add(text, texts, group?)` | the room's text with new items filed like the list files them, or `null` |
| `filterOn()` / `filterLabel()` | is the list's search / filter / All-Open-Done narrowing it; a short description |
| `visibleLines(text)` | `{ line: 1 }` (0-based) for each todo item the filters leave, or `null` when nothing is filtered |
| `clearFilters()` / `openList()` | reset the list's filters; show the list (in the room, or floating) |
| `cade-todo-filter` (on `document`) | fired when the list's filters change |

### Hotkeys and macros (`window.CadeKeymap`, `txt/core/keymap.js`)
Built-in commands, user hotkeys (each a list of steps: command, script, widget,
macro, wait, insert text…) and named conditional macros. A module can run one:
`CadeKeymap.runMacro(id)`, `CadeKeymap.runSteps([{ t: 'action', id: 'docEnd' }, { t: 'wait', ms: 200 }])`,
`CadeKeymap.runCommand(name)` (a palette row by name, loading lazy modules).
The legacy stores `cade-hotkeys` / `cade-script-hotkeys` are still written as
read-only views.

### Dialogs and controls (`window.CadeDialog`, `assets/cade-dialog.js`)
A small reusable library in the Cades design language — use it instead of
`prompt()` / `confirm()`:
`CadeDialog.confirm({ title, message, buttons })`, `CadeDialog.prompt({ title, label, value })`,
`CadeDialog.open({ title, tabs, search, footer })` (a modal with a tab rail),
`CadeDialog.combo(anchor, { items })` (fuzzy searchable dropdown),
`CadeDialog.menu(anchor, items)`, `CadeDialog.sortable(list, { onReorder })`,
`CadeDialog.ui.{toggle, select, segmented, number, range, text, color, keycap}`.
Elements with `data-cd-tip` get tooltips. See the file header for the full API.

## Core handles

| Accessor | Is |
| --- | --- |
| `Cade.editor` | the CodeMirror `EditorView` (live editor) |
| `Cade.CM` | `window.__CM6__`, the CodeMirror exports (see below) |
| `Cade.store` | synchronous KV store (localStorage-backed, chunked) |
| `Cade.idbStore` | async IndexedDB store for large blobs |
| `Cade.Settings` | settings registry/get/set/onChange |

### `Cade.store` (sync)
`get(key) -> string|null`, `set(key, val)`, `remove(key)`,
`keys() -> string[]`, `sizeOf(key) -> bytes`. Values are strings — JSON-encode
objects yourself. Namespacing convention: `cade-<feature>-<thing>`.

### `Cade.idbStore` (async, Promises)
`get(key)`, `set(key, value) -> Promise<boolean durable>`, `remove(key)`,
`keys()`. Use for image/byte payloads, not small prefs.

### `Cade.Settings`
`get(key)`, `set(key, value)`, `onChange(key, cb) -> unsubscribe`. See
`registerSetting` for adding entries.

### `Cade.CM` exports (`window.__CM6__`)
`Decoration`, `WidgetType`, `ViewPlugin`, `Compartment`, `EditorState`,
`EditorView`, `basicSetup`, `highlightActiveLine`, `highlightActiveLineGutter`,
`history`, `keymap`, `lineNumbers`, `redo`, `undo`.

State, range and gutter primitives (same API as `@codemirror/state` /
`@codemirror/view`):
`StateField`, `StateEffect`, `Facet`, `Prec`, `RangeSet`, `MapMode`,
`GutterMarker`, `gutter`, `gutterLineClass`. They are the inlined bundle's
minified identifiers, so feature-detect them (`if (CM.StateField) …`) and
keep a fallback where cheap. Notes:
- A `StateField` can hold decorations that must map through edits or replace
  line breaks (`provide: f => EditorView.decorations.from(f, v => v.deco)`).
- `gutterLineClass.from(field, v => rangeSetOfMarkers)` adds a marker's
  `elementClass` to every gutter element of a line — the way to tag line
  numbers without adding a gutter column. A new `gutter({...})` column lives
  inside `.cm-gutters`, which the core hides wholesale when line numbers are
  off, so give such features a non-gutter fallback.
- ES5 subclass of `GutterMarker`: `var M = function () {}; M.prototype =
  Object.create(CM.GutterMarker.prototype); M.prototype.constructor = M;
  M.prototype.elementClass = 'x'; M.prototype.eq = function (o) { return o instanceof M; };`

Common usage:
- Decorations: `Cade.CM.Decoration.mark({ class })`, `.replace({})`,
  `Decoration.set(ranges, true)`.
- View plugin: `Cade.CM.ViewPlugin.fromClass(Class, { decorations: v => v.decorations })`.
- Keymap extension: `Cade.CM.keymap.of([{ key: 'Mod-k', run: view => {...} }])`.
- Scroll: `Cade.editor.dispatch({ effects: Cade.CM.EditorView.scrollIntoView(pos, { y:'start' }) })`.

## UI helpers

| Call | Does |
| --- | --- |
| `Cade.mkPanel(id, title, innerHTML)` | create/return a draggable, closeable floating panel; set `panel._onClose = fn` for cleanup. Calling again with the same `id` returns the existing panel. |
| `Cade.showToast(msg, type, ms)` | toast; `type` ∈ `'info'`/`'success'`/`'error'` |
| `Cade.haptic(ms, more?)` | vibrate (no-op where unsupported), `more` ms longer than asked for (14), 20 at least: shorter isn't felt on many phones |
| `Cade.escapeHtml(s)` | HTML-escape a string |
| `Cade.closeAllMenus()` | close open header menus / workspace dropdown |

## Lifecycle + assets

| Call | Does |
| --- | --- |
| `Cade.onEditorUpdate(cb)` | register `cb(viewUpdate)` run on every editor update. Inspect `update.docChanged`, `update.selectionSet`, `update.viewportChanged`, `update.view`, `update.state`. |
| `Cade.offEditorUpdate(cb)` | unregister a callback added with `onEditorUpdate` |
| `Cade.roomText(name)` | Promise of another room's text (this device's copy, else the server's) — the active room returns the editor's text |
| `Cade.readOnlyExtensions()` | extensions for a read-only `EditorView` styled like the editor (wrapping, theme; no gutters) — Origami's mirror panes |
| `cade-room-switched` (event on `document`, `detail.room`) | fired after every room switch commits locally |
| `Cade.loadCSS(rel)` | inject `<link>` to `rel` resolved against the module folder. **Call at module-load time** (the folder context is only valid then). Deduped. A widget's first `open()` waits for the styles asked for by then (0.8 s at most), so it can measure itself right away. |
| `Cade.baseURL()` | the current module's folder URL, e.g. `./txt/widgets/snake/` |
| `Cade.asset(rel)` | `baseURL() + rel` — URL for an image/font/etc. in your folder |
| `Cade.part(id, name)` | another module's shared code: loads module `id` if it isn't yet → Promise of `window[name]`, e.g. `Cade.part('kitchen-pack', '__cadeKitchen')` (recipes, amounts, aisles). List its file in your `precache`. |
| `Cade.zipLib()` | Promise of JSZip, loaded when first asked for; `null` when it can't be had (offline and never used) |
| `window.__fbReady(ms?)` | Promise: `true` once the sync library (`window.firebase`, with its database) can be used, `false` when it couldn't be loaded (or not within `ms`). It isn't there when the page starts: a module that opens a database of its own awaits this first. |

## Commands & editor context

For alternative launchers (e.g. the `slash` plugin's "/" menu) and editor
plugins that need the core's own view of the document.

| Call | Does |
| --- | --- |
| `Cade.commands()` | array of `{ name, description, icon, tags, kind: 'widget'\|'script' }` — exactly the Ctrl+K palette's rows (deduped, lazy manifest stubs included). A widget's row also has `id` (its manifest id, `''` for a built-in one), `category`, and where the manifest says so `since` and `prefs: true`. A fresh copy per call; cache it while a menu is open. |
| `Cade.runCommand(name)` | run a palette row by name (case-insensitive) with the palette's own semantics: a widget opens, a lazy module loads first, a script applies to the selection → current non-empty line → whole doc. Returns `false` if no row has that name. |
| `Cade.inCodeFence(pos)` | `true` when `pos` is inside a ``` fenced block (fence lines included), from the core's tracked fence state — O(log n), no doc scan. Current as of the last view update (plugins in the plugin compartment see this transaction's state). |
| `Cade.slashCodes()` | copy of the core's `"/code"` → symbol map (`{ '->': '➞', check: '✓', … }`). Codes are case-sensitive. |
| `Cade.claimSlash(fn)` | register `fn() → boolean`; while it returns `true` the core's `/code` autocomplete dropdown stays closed (so a module's own "/" menu doesn't get a second popup stacked on it). One claimant; pass `null` to release. |
| `Cade.addAtItem({ name, insert?, desc, kind?, when? })` | offer an `@name` directive in the core's `@` autocomplete (beside `@todo`, `@date`…). Accepting it only inserts the text (`kind` `'block'` — the default — or `'text'`; never an inline macro); the module acts on the directive itself. `when()` returning `false` hides it (e.g. while the module's toggle is off). Deduped by `name`; returns `false` for a bad name. Used by `plugins/digest` for `@digest`. |

## Widget preferences — `Cade.prefs(id)`

Per-widget / per-feature settings belong here, not in `registerSetting` (that
long Preferences list keeps only on/off toggles). The "Widget preferences…"
modal (View menu, or "Widget preferences" in Ctrl+K) shows one page per
module whose manifest entry has `"prefs"`, plus pages added with
`Cade.prefs.define`; it opens on the widget panel you touched last.

```jsonc
// manifest entry
"prefs": { "title": "Speed Reader", "fields": [
  { "key": "wpm", "type": "slider", "label": "Speed", "default": 350, "min": 100, "max": 1000, "step": 25, "unit": "wpm" },
  { "key": "ctx", "type": "toggle", "label": "Show surrounding text", "default": true, "hint": "…" },
  { "key": "dim", "type": "slider", "label": "Opacity around it", "default": 25, "min": 0, "max": 100, "step": 5, "unit": "%", "showIf": "ctx" }
] }
```
Field types: `text`, `textarea`, `number`, `slider`, `toggle`, `checkbox`
(multi → array), `radio`, `select`, `date` (`YYYY-MM-DD`), `time` (`HH:MM`),
`color` (`#rrggbb`), `heading` (no value). Keys: `key`, `type`, `label`,
`hint`, `default`; `min`/`max`/`step`/`unit`; `options: [{value,label}]`;
`placeholder`, `maxLength`; `showIf: "key"` / `"!key"` (a toggle).

```js
var P = Cade.prefs('speedreader');
P.get('wpm');                 // stored value, else the default — always valid for the schema
P.all();                      // { key: value } with defaults filled in
P.set('wpm', 400);            // validated (clamped / stepped / option-checked); false if rejected
var off = P.on(function (key, value, all) { … });   // set(), modal edits, reset, sync — call off() on close
Cade.prefs.open('speedreader');                     // the modal on that page (e.g. a ⚙ in your panel)
Cade.prefs.define('codeblocks', { title: 'Code blocks', icon: '⌨', description: '…', fields: [ … ] });
window.addEventListener('cade-prefs-change', e => e.detail /* { id, key, value } */);
```
Stored per device in `Cade.store` `cade-prefs:<id>` (only non-default values).
Each page has a "Keep in sync on all my devices" toggle (needs Sync): it is
account-wide (on/off on one device switches the others), synced pages travel
in `Cade.syncedBlob('prefs')`, last writer wins per page, and remote changes
fire `P.on` live. The panel→page match uses the widget name the panel was
opened under, else `panel.dataset.prefs`, else the panel id (`<id>` /
`<id>-panel`).

## Per-account synced JSON — `Cade.syncedBlob(id, {onChange})`

A small offline-first store that syncs across the account's devices when sync
is configured — the engine behind managed reminders, Calendar Events and RSS
subscriptions. Each blob is encrypted with the sync key and stored at
`rooms/__cade_blob_<id>_<keyFp>/blob` (under `rooms/*`, so **no Firebase
rules change is ever needed**). Whole-blob last-write-wins by timestamp,
echo-suppressed, 256 KB cap, fresh clients pull-before-push.

```js
var blobStore = Cade.syncedBlob('myfeature', {
  onChange(data, source) { /* a newer copy arrived from another device */ },
});
var data = blobStore.get();     // last known data (null if none yet)
blobStore.set({ ... });          // persists locally now, syncs debounced
```

Rules: `id` is a short `[a-z0-9-]` slug (unique per feature); keep the data
SMALL (encrypt+push runs on every set, debounced 800ms) and normalize
defensively in `onChange` — another device may run older code. Works fully
offline; catches up when creds + network appear.

## Connectivity — `Cade.net`

`navigator.onLine` only says a network interface is up (a phone with bars but
no data, a dead Wi-Fi or a captive portal all read as online). The core
measures reachability instead: a tiny uncached request (a HEAD of the site's
favicon, then the sync database, then Google's 204 endpoint) every 30 s while
online and every 10 s while offline, on `online` / `offline` / visibility /
network-change events, and when a sync write goes unacknowledged. A fresh
Firebase handshake or an acknowledged write counts as proof and skips a probe.
The header's sync dot follows it (hollow red ring = no connection).

| Member | What |
| --- | --- |
| `Cade.net.online` | `true` / `false`, or `null` before the first measurement |
| `Cade.net.state` | `'unknown'` \| `'online'` \| `'offline'` |
| `Cade.net.check()` | measure now → `Promise<boolean>` (deduped while one is in flight) |
| `Cade.net.on(fn)` | `fn(online)` on every change; returns an unsubscribe function. The same change fires a `'cade-net'` window event (`detail: { online, state }`) |

## Offline readiness — `Cade.offline`

Whether a widget's files (manifest `entry`, `css` and `precache` list) are in
the service worker's offline cache yet; an inline (built-in) widget is ready
when `txt.html` is. The Ctrl+K picker and the Arcade show it as a small dot
(filled = saved, hollow ring = not yet) and dim unsaved widgets while offline.
List every file a widget needs in its manifest `precache` so the dot is honest.

| Member | What |
| --- | --- |
| `Cade.offline.status(idOrName)` | `'ready'` \| `'missing'` \| `null` (not read yet / no Cache Storage) |
| `Cade.offline.refresh(force)` | re-read the cache → `Promise` (at most every 8 s unless `force`) |
| `Cade.offline.on(fn)` | called after each read; returns an unsubscribe function |
| `Cade.offline.keep(id, on)` | keep a widget offline (downloads it) or no longer → `Promise` |
| `Cade.offline.keepAll(on, onProgress?)` | keep every widget offline, also those still to come, or no longer → `Promise` of `{ ok, failed, widgets }` |
| `Cade.offline.always(id)` | is it kept offline? |
| `Cade.offline.used()` | `{ id: when it was last opened on this device }` (ms); `~name` for a widget without a module |

## Room system — `Cade.roomsApi`

Late-bound surface over the live room/workspace state (never hold stale
copies; call again when you need fresh values). Used by e.g. the `calendar`
widget (daily-note rooms + per-day room activity). Room TEXT goes through
`read` / `write` / `onChange` / `watch` — the only safe way for a module to
change a room other than the open one.

| Call | Does |
| --- | --- |
| `roomsApi.list()` | array of room names (the tab list, copy) |
| `roomsApi.meta(name)` | `{pinned, archived, created, modified}` (may be `{}`) |
| `roomsApi.workspaceIds(name)` | workspace ids the room belongs to (array) |
| `roomsApi.workspaceById(id)` | workspace object `{id, name, color, …}` or `null` |
| `roomsApi.workspaces()` | all workspaces as `[{id, name, color}]` (copy) |
| `roomsApi.inWorkspace(name, wsId)` | membership test |
| `roomsApi.isPinned(name)` / `isArchived(name)` | flag tests |
| `roomsApi.modifiedAt(name)` / `createdAt(name)` | sort timestamps (ms, 0 if unknown) |
| `roomsApi.orderRooms(list)` | apply the user's room-sort preference to a list |
| `roomsApi.activeRoom()` / `activeWorkspace()` | current context |
| `roomsApi.setActiveWorkspace(id)` | switch workspace context (persists) |
| `roomsApi.switchRoom(name)` | switch to a room (async, may prompt for lock) |
| `roomsApi.ensureRoom(name)` | add a room to the tab list without switching (no-op if it exists / invalid; joins the active workspace) |
| `roomsApi.read(name, opts?)` | Promise of the room's text: the editor for the open room, else this device's copy, else the server's (`{ fresh: true }`: compared with the server first, for at most 8 seconds). `null` when there's no such room or the text can't be read right now (offline and not on this device, a locked room) — `''` is a real, empty room |
| `roomsApi.write(name, text, opts?)` | Promise: change a room as if the user edited it (see below) → `{ text, changed, merged, open?, pushed?, pending? }` |
| `roomsApi.onChange(cb)` | `cb(name, text, info)` after a room's text changes here or arrives from another device, debounced (~400 ms per room). Returns `off()`. Costs nothing while nobody listens |
| `roomsApi.watch(names)` | keep this device's copies of these rooms fresh while you need them (follows each room's server version; a remote edit is fetched and reported through `onChange`). Returns `off()` — call it when hidden / closed |
| `roomsApi.WS_ALL` / `roomsApi.WS_UNLABELED` | sentinel workspace ids |

### Changing room text — `roomsApi.write(name, text, { reason, create, workspace, base, stored })`

- **The open room** gets ONE editor transaction (`userEvent: 'input.api'`): the
  smallest change (common start and end kept, so the caret and scroll stay put),
  its own undo step, then the normal persist + broadcast path.
- **Any other room**: its local cache is updated at once (dirty against its synced
  base), and then it is pushed — but only after reading the server copy: unchanged
  since the synced base → pushed; moved on → three-way merged (the merge lands in
  the cache first); a real conflict stays local and dirty, and the room's next
  reconcile (when it is opened) shows the merge screen. Nothing bypasses
  conflict handling. A sibling tab showing the room adopts it. What can't go up
  now is sent once the connection is back (README, section 16).
- The Promise waits for the server. `stored(result)` is called as soon as the text
  is safe on this device: show the change then, and start the next one.
- `base` (optional) makes it a compare-and-swap: the text you last saw. Edits
  made since are merged with yours; if both changed the same lines it rejects
  with `code: 'conflict'` (and `err.current`, the room's text now).
- `create: true` makes the room if it doesn't exist (`workspace`: an id, `null`
  for none; omitted = the active workspace, like adding a room).
- `reason` is passed back in `onChange`'s `info.reason`, so you can tell your
  own writes from other changes.
- Text is stored with `\n` line ends (as the editor would).
- Rejects with `err.code`: `'invalid'` (bad name), `'no-room'`, `'locked'`
  (password room not unlocked here), `'read-only'` (open room, Read-only mode),
  `'busy'` (the open room is mid-reconcile — retry shortly), `'offline'`
  (a sync-only room, or text that only the unreachable server has),
  `'conflict'` (see `base`).

`onChange` info: `{ kind: 'text' | 'rename' | 'delete', source: 'editor' |
'api' | 'remote', reason?, from? }` — `'editor'` is the open room's own
persist (typing, and remote edits that landed in it), `'api'` a `write()`,
`'remote'` another device's edit to a room that isn't open (via `watch`) or a
reconcile result. A rename fires `(newName, text, { kind: 'rename', from })`
and then `(oldName, null, { kind: 'delete' })`; removing a room (here or on
another device) fires `kind: 'delete'` with `text` null. Used by the Folder
Mirror widget (`txt/widgets/mirror/`).

## Cross-module hooks (globals set by modules; feature-detect them)

| Hook | Set by | Does |
| --- | --- | --- |
| `window.__calAddEventFor(dateKey, title, 'HH:MM'?)` | `widgets/calendar` (on load) | opens Calendar Events on that day with the add form prefilled; the user reviews + saves. `false` for a bad `YYYY-MM-DD`. The widget is lazy: when the hook is missing, `Cade.runCommand('Calendar Events')` loads + opens it, then the hook exists. |
| `window.__calAgenda(dateKey)` | `widgets/calendar` | that day's events (copies) |
| `window.__cadeDateParse(text, now?)` | `plugins/datechips` | natural-language / absolute dates in `text` → `[{from, to, y, mo, d, time:{h,mi}\|null, rel, …}]` |
| `window.__cadeSpoilerToggle()` | `plugins/spoiler` | wrap / unwrap the editor selection in `\|\|…\|\|` |
| `window.__cadeTrInline` | `widgets/decodelab/decodelab-inline.js` (lazy: loaded by the `translate-blocks` chips and the "Translate to English" script) | on-device translation into a ```English block below the source (or ```Spanish … for a pair fence: ```English to Spanish, ```en>es, ```to Spanish): `translateAtCursor()` → Promise (rejects with a readable Error); chip API `statusAt / pressAt / consentAt / cancelAt(openFrom)`, `version` bumps on state changes |
| `window.__cadeHtmlPreview` | `widgets/htmlpreview/htmlpreview.js` (Live Preview, once loaded) | `openAt(pos)` opens / retargets the preview at an html / css block (the Code Runner's Preview chip — shows the page even when the view is set to Markdown), `isOpen()` |
| `window.__cadeMdPreview` | `widgets/htmlpreview/htmlpreview-md.js` (lazy, with marked) | Live Preview's Markdown renderer: `create(marked)` → `render(src, {embed, image})` → keyed blocks `{k, l, h}`, `shellDoc`, `staticDoc` |
| `window.__cadeInbox` | core (`txt.html`, INBOX LIST VIEW) | the clip inbox as text in, text out: `room()`, `parse(text)`, `build(sections, {query, filter, folded, seen})` (chips and rows as HTML), `add / remove / move(text, …)` → the new text or `null`; the links on their way in (`flush`, `file`, `row`, `holds`, `recat`; the event `cade-clips-waiting` on `document` says that some wait) and the share menu's categories (`address`, `shared`, `share`). For the Inbox widget |
| `window.__cadeInboxWidget` | `widgets/inbox/inbox.js` (lazy: the palette's “Inbox”) | `open()`, `setup('phone' \| 'mark')`: the widget with its “Save from anywhere” page |
| `window.sendLinkToDevice({url, title?, to?})` | core (`txt.html`, lazy-loads `widgets/linksend`) | opens the Send to device sheet for that link: sends to `to` (device id or name) or the only receiver online, otherwise lets the user pick; same path as `txt.html?send=` |
| `window.__DecodeLabTranslate` | `widgets/decodelab/decodelab-translate.js` (lazy: Decode Lab, the Translate widget, the inline runtime) | the translator: `create({workerUrl, core})` → manager with `status(code, to)`, `download(code, onProgress, to)`, `translate(text, code, onProgress, to)` (`to` defaults to `'en'`; X → Y goes through English), `downloaded()`, `usage()`, `remove(code, 'from'\|'to'\|'both')`, `detect(text)`, `dispose()`; helpers `route`, `pairFromInfo`, `langFromName`, `LANGS` |
| `window.CipherLab` | `widgets/cipherlab/cl-core.js` (lazy: Cipher Lab) | the cipher registry: `list()`, `get(id)`, `CATS`, `glyphs(id)`; each cipher has `encode(text, opts)` → text, `{tokens}` (drawn glyphs) or `{svg, w, h}` (barcodes, Gallifreyan circles) and, unless `oneWay`, `decode(input)`. Families add themselves with `add(def)` / `addGlyphs(id, set)`; the contract is in the file's header. A cipher may declare `options` (e.g. the hidden-emoji carrier); `opts(def, saved)` gives their current values. `lib` holds shared primitives (`sha256`, `md5`, `crc32`…) once `cl-hash.js` has loaded |
| `window.__cadeKeepers` | `widgets/keepers/keepers.js` (lazy: the palette entry, or core when the page opens with `#keepers=…` — core strips the hash, then calls `openLink`) | the two-player story game: `open()` shows the lobby, `openLink(payloadOrUrl)` joins an invite, `close()`. Game lists ride `Cade.syncedBlob('keepers')`; play goes through the user's Firebase (`rooms/__cade_keepers_<id>`, every value sealed with the key in the link) or, with `Cade.store` `cade-keepers-local` = `'1'`, a same-device test transport. The engine (`keepers-engine.js`) is story-agnostic. A story is a `keepers-story-<id>.js` data file (registering `window.__KeepersStories[<id>]`, with its own wording in `S.ui`), optionally a `keepers-art-<id>.js` that adds its portraits and items via `__KeepersArt.add(<id>, …)`, an entry in `STORIES` in `keepers.js` (lobby card: title, kicker, blurb, art, `length`, `level` 1–5), a walkthrough test built on `keepers-testkit.js`, and its files in the manifest's `keepers` precache list. Stories: `ambry` (`keepers-story.js`), `linden`, `aurelia`. The practice case (`keepers-story-practice.js`, `openLink('practice')`) runs on a local in-memory session with a scripted partner from `S.bot` (`keepers-bot.js`); its events live in `Cade.store` `cade-keepers-practice`. The case board is `keepers-board.js` (`__KeepersBoard.mount(el, host)`) and the Tools tab is `keepers-tools.js` (`__KeepersTools.mount(el, host)`); both are plain modules the game mounts into a pane, and the tools' per-game state is `Cade.store` `cade-keepers-tools-<game>-<role>`. On a touch phone the story and the chat type through `keepers-keys.js` (`__KeepersKeys.mount(el, {onHide})`, then `target(input, {enter, label, autoCap})`): a built-in keyboard that stays open under them, with the inputs set to `inputmode="none"`; the `keys` pref (`built`/`phone`) switches back to the phone's keyboard, which then stays up between commands. The story's corner holds a compass of the room's exits (`compass` pref `on`/`off`); a tap sends `go <direction>`. |

## Internal (loader-only — don't call from modules)
`Cade._setCurrent(ctx)`, `Cade._ctx()`, `Cade._configs`. The loader sets the
per-module context right before injecting your script; that's why `loadCSS` /
`asset` must be used during synchronous module load.

## The widget kit — `window.CadeKit` (`txt/core/widget-kit.js` + `.css`)

For widgets made for the phone first: a panel that fills the screen under the menu
bar on a phone and has its own size on a desktop, sheets, menus, buttons, sounds,
icons, saving that merges, dragging, camera and microphone. A manifest entry with
`"kit": true` has it: core loads both files before the widget's own (`K` is there when
the widget's file runs; its styles come later and win). Nothing of it loads at a start
of the app. Models to copy: `widgets/colorpour` (a game on a canvas) and
`widgets/flashcards` (a utility with pages and forms).

```js
const NODE = typeof module === 'object' && !!module.exports;
const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;
// … rules without a page … then: if (NODE) { module.exports = Game; return; }
```

### Without a page (also in node)

| | |
|---|---|
| `K.clamp(v, a, b)`, `K.pad(7)` → `'07'`, `K.fit(w, h, cols, rows, max)` | the largest square (px) of which cols × rows fit |
| `K.rng(seed)` | repeatable chance from a text or number: `r()` 0 … 1, `r.int(n)`, `r.pick(list)`, `r.shuffle(list)`; `K.hash(text)`, `K.uid()` |
| `K.dayKey(date?)` | `'2026-12-29'`, the local day; `K.dayNo(key)` ↔ `K.dayOf(no)`; `K.streak({ day: true … }, today?)` → `{ cur, best }` |
| `K.clock(ms, tenths?)` `K.num(n, digits?)` `K.plural(3, 'move')` `K.ago(time)` | `1:05`, `1,234.5`, `3 moves`, `5 min ago` |
| `K.same(a, b)` | equal content |
| `K.mergeRows(a, b, goneA, goneB)` | records `{ id, u: time of the last edit, o: place }` of two devices → `{ rows, gone }`: the newer edit wins, a deleted one (`gone[id] = when`) stays deleted |

### The panel: `const F = K.panel({ … }); if (!F) return;`

`null` means it was open (now closed) or minimized (now back). Options:

| | |
|---|---|
| `id`, `title`, `html`, `cls` | the panel is `#<id>-panel`; `html` goes into its root `div.ck.<id>` |
| `size: [430, 660]` | on a desktop; on a phone it takes the screen |
| `game: true` | the panel owns the screen (`Cade.markGamePanel`): no editor, no selecting. Not with text fields |
| `head: [{ id, icon, title, run }]` | buttons in the title bar: two at most, a phone is narrow. `F.head.<id>` is the button |
| `more: () => [{ label, icon, run, on, off, danger }, '-', null]` | behind ⋯ (`on`: a switch; `off`: greyed) |
| `help: '<p>…</p>'`, `helpTitle` | “How to play” behind ⋯; `F.help()` opens it |
| `sound: true` | a sound switch behind ⋯, off until turned on; `F.play('pop')` obeys it |
| `keys(k, e)` → true if used | `'a'`, `' '`, `'Enter'`, `'ArrowUp'`, and `'undo'`/`'redo'` for Ctrl+Z/Ctrl+Y; not while typing, a sheet is open or the panel is minimized |
| `back()` → true if used | Escape when nothing is open; otherwise it closes the panel. In a text field Escape first leaves the field, with `data-esc="back"` on the field it asks `back()` at once |
| `layout(w, h)` | the root has this size now: place and draw. First called just before the first picture, then on rotation, keyboard, resizing, snapping, its own window |
| `save()`, `pause()`, `resume()`, `close()` | save: minimized, hidden or closed. pause/resume: also while a sheet is open |

What comes with the frame is gone when the panel closes:

| | |
|---|---|
| `F.root`, `F.panel`, `F.q(sel)`, `F.qa(sel)`, `F.w`, `F.h`, `F.touch`, `F.open`, `F.min`, `F.busy` (a sheet is open) | |
| `F.on(target, 'a b', fn, opt)`, `F.later(fn, ms)`, `F.every(fn, ms)`, `F.stop(timer)`, `F.off(fn)`, `F.onTheme(fn)` | listeners, timers, anything to undo at the end |
| `F.acts({ undo() {}, … })` | clicks on `data-act="undo"` |
| `L = F.loop((dt, t) => …, start?)`, `L.start()`, `L.stop()` | a picture loop (dt in seconds, 0.05 at most); stands still while minimized, hidden or under a sheet. Stop it when nothing moves |
| `F.tween(ms, k => …, done)` → `{ end() }` | one movement, k from 0 to 1, eased; at once with reduced motion |
| `F.sheet({ title, html \| node, buttons, mid, full, stay, live, closed })` → `{ body, q, qa, go, close() }` | from the bottom on a phone, in the middle elsewhere. `buttons: [{ label, icon, go, no, run(sheet) }]`: `go` the main one, `no` a dangerous one, `run` returning false keeps it open. A tap beside it or on a button of the title bar closes it, not a `stay` one. `F.unsheet()` closes all |
| `F.confirm({ title, text, ok, no })` → Promise(true/false) | only for what can't be taken back; otherwise do it and offer Undo: |
| `F.snack('Milk removed', 'Undo', fn)` | at the bottom, above the bar, for 5 s |
| `F.flash(text, ms, y)` | a word over the widget for a moment; `y` (0 to 1): how far down |
| `F.coach(text, key, { at: 'top' })`, `F.coach.done()` | one line of help until it was understood, once in a lifetime; without `at` above the buttons |
| `F.result({ title, stars, rows: [[name, value, newBest]], html, buttons, party })` | the end of a game; `party`: confetti until the sheet closes |
| `F.menu(button, items)`, `F.help()`, `F.confetti()`, `F.say(text)` (screen readers), `F.buzz(ms)`, `F.close()` | |
| `C = F.canvas(node)`, `C.size(w, h)`, `C.clear()` → 2D context | sharp on every screen; draw in CSS pixels |
| `F.awake(true)` | the screen stays on |
| `F.camera(video, { front })`, `F.mic()` → Promise | the error's `.say` is a sentence for the user |
| `F.follow(data, fn)` | see `K.data`: fn when another device changed it |
| `F.peek = () => ({ … })` | what tests may look at: `CadeKit.frame('hello').peek()` |

### Keeping things

- `D = K.data(id, { clean(raw), merge(a, b) })`: the same on all devices (`Cade.syncedBlob`,
  up to about 190 KB) and in all open tabs. `clean` makes a sound state of anything, `{}`
  included; `merge` puts two states together, the same for (a, b) and (b, a) (`K.mergeRows`,
  or the better of both). Change `D.state`, then `D.save()` (`D.saveSoon()` while something
  moves; it is kept at the latest when the app is put away). `{ sync: false }`: only on this
  device. Pictures go to `Cade.idbStore`.
  When something arrives from another device or tab, `D.state` is a new object: don't hold on
  to a row across a sheet, a question or an Undo, look it up again by its id when you write.
- `P = K.prefs(id, { size: 5 })`: small choices and the game at hand, on this device: `P.size`, `P.set('size', 6)`.
- `K.daily(id, '2:31')`: a daily is done, for the Daily Hub (`{ failed: true }`: not solved).

### On the page

- `K.icon(name)` (names: `K.icons`), `K.stars(2)`, `K.el(tag, attrs, children)`, `K.esc(text)`.
- `K.seg({ options: [[value, label, icon?]], value, onChange })`, `K.toggle({ label, value, onChange })`,
  `K.stepper({ value, min, max, step, show, onChange })` (repeats while held) → nodes; `.value`, `.set(v)`.
- `K.drag(el, { down(p), move(p), up(p), cancel(p), many })` → `off()`: finger or mouse, `p` = `{ x, y, dx, dy, vx, vy, t, moved }`,
  `moved` false: a tap. Give `el` the class `ck-hold` (`touch-action: none`).
- `K.colors()`: the theme's colors for a canvas (`dark, bg, surface, text, muted, border, accent, error, success, font, blue.bg …`);
  `K.hues`: twelve that can be told apart in both themes; `K.mix(a, b, t)`, `K.alpha(c, a)`, `K.rr(g, x, y, w, h, r)`.
- `K.sound(name, { up, loud, after })`: `tap pick put move pop clear combo bad card flip slide pour roll thud hit tick tock coin star go ring goal win lose`.
- `K.load(url)`: a script that is no module, once (`'./txt/widgets/qr/qr-core.js'`, a pinned CDN address) → Promise.
- `K.toast(text, kind)`, `K.copy(text)`, `K.share({ title, text, url, files })`, `K.give(blob, name)` (a file for the
  user), `K.pick({ accept, camera, many })` → files; `K.motion()` (from a tap: iOS asks) → `'granted'`; `K.still()`
  (no motion wanted), `K.coarse()` (a finger).
- A link that opens a widget with something in it is `…/txt.html?widget=<id>#<letters of its own>=<data>`. Read
  `location.hash` when the panel opens, then take it out of the address with
  `window.history.replaceState(null, '', location.pathname + location.search)`. Write `window.history`: in `txt.html`
  the plain name `history` is the editor's, the call fails, and a `try` around it hides that.

### Classes

Root: a column. `ck-stage` (a board) or `ck-scroll` (a list) takes the room that is left; sideways on a
phone the parts around the stage stand beside it. `ck-stats` > `ck-stat` > `ck-k` (small label) + `ck-v` (value);
`ck-bar` > `ck-tool` (icon over a word, at the bottom, for the thumb); `ck-b` (`go`, `no`, `soft`, `bare`, `sq`, `sm`,
`full`), `ck-btns` (a row of them), `ck-seg` (`tabs`: pages), `ck-chips` (`line`: scrolls sideways) > `ck-chip`,
`ck-in` (fields: 16px on a phone, or iOS zooms), `ck-field`, `ck-fields`, `ck-range`, `ck-list` > `ck-row` > `main` + `sub`,
`ck-card`, `ck-empty`, `ck-cells` > `ck-cell` (`done`, `aria-current`), `ck-cut`, `ck-num`, `ck-hold`. On the root:
`ck-wide` (sideways), `ck-low` (little height); on the panel `ck-touch`; on `<html>` `cade-typing` (something is typed on a phone, the keyboard is open: hide what isn't needed for it). Pressed: `aria-pressed="true"`. Colors `--ck-1` … `--ck-12`.

---

## Theme CSS variables (use these in module CSS)
`--bg`, `--surface`, `--surface-hover`, `--surface-2`, `--text`, `--text-muted`,
`--text-faint`, `--border`, `--accent`, `--accent-bg`, `--success`,
`--text-base`, `--text-sm`, `--text-xs`, `--font-mono`, `--space-1..4`. Theme is
toggled via `[data-theme="light"]` on `<html>` — scope light overrides with that
prefix.

## Game panels — `Cade.markGamePanel(panel)`
Call right after `Cade.mkPanel(...)` for arcade/action games. While any marked panel is
open the core blocks pointer input aimed at the editor, blurs the editor (the iOS soft
keyboard retracts) and disables text selection inside the panel. Released automatically
when the last marked panel is removed. Text-input games (e.g. the text adventure) and
puzzles that let you keep writing beside them should not use it.

## Minimized panels — `Cade.isMinimized(el)`
Every `mkPanel` panel has a Minimize button (–) beside ×: the panel is hidden (still in
the DOM, class `cade-minimized`) and waits as a chip in a dock at the bottom; the chip,
or running the widget's command again, restores it. While a game panel is minimized the
editor is usable again.
| Call / event | Does |
| --- | --- |
| `Cade.isMinimized(el)` | `true` when `el` (a panel or anything inside one) is minimized |
| `Cade.minimizePanel(p)` / `Cade.restorePanel(p)` | do it from code |
| `cade-panel-minimize` / `cade-panel-restore` | bubbling events dispatched on the panel |
| `panel.__cadeMinTo = 'footer'` | minimize into the footer as a live chip instead of the dock (falls back to the dock while the footer is hidden, e.g. zen); optional `panel.__cadeMinLabel = () => text` labels it, and the module may update `panel.__dockChip.textContent` while minimized (Weather shows the temperature) |
| `panel.__cadeMinimize = fn` | take minimizing over entirely (the Timer removes its panel and keeps running as its own footer chip) |

Modules with GLOBAL key handlers must return early (no `preventDefault`) while their panel
is minimized — otherwise they steal the user's typing — and real-time games should pause
on `cade-panel-minimize`. Guard with `Cade.isMinimized && Cade.isMinimized(panel)` (an
older cached core may load a newer module).

## Room lock — panels that show the open note
Panels whose content *is* the open note (Kanban, Eisenhower, Outline, Text Stats, Live
Preview) can be locked to one room. A lock button appears in the header in Origami (and
stays once locked); it pins the panel to the room open now. While another room is open
(another Origami pane is live, Ctrl+P…), a locked panel keeps showing its room, a bar says
so, input to it is held back (so nothing edits the wrong note), and a tap brings its room
back — in Origami by making that room's pane live, without focusing the editor. The lock
is remembered per widget; reopened while its room isn't open, the panel's content stays
hidden until it is.
| Call / event | Does |
| --- | --- |
| `Cade.roomLock(panel)` | opt a panel in (call right after `mkPanel`) |
| `Cade.roomAway(panel)` | `true` while locked to a room that isn't open — skip refreshes then |
| `Cade.lockedRoom(panel)` | the locked room, or `null` |
| `Cade.focusRoom(name)` | bring a room up to edit (Origami pane, else a room switch) → `Promise<boolean>` |
| `cade-panel-room` | dispatched on an opted-in panel whenever its room is the open one again (a room switch while unlocked, its room coming back, unlocking) — refresh on it |

## Pop out — a panel in its own window (desktop)
Every panel header has a pop-out button on desktop (hidden on touch screens and game
panels). While the Layouts float window is open (see below) it sends the panel there instead. Chrome / Edge open an always-on-top Picture-in-Picture window; other browsers a
pop-up window. The panel's DOM moves there with its listeners and state; stylesheets
(including ones loaded later) and the theme are mirrored. Closing that window, or the
button again, brings it back; the panel's × closes both. `document.getElementById` also
finds a popped-out panel and its contents. Caveats for modules: handlers on the app's
`document` / `window` (keys, resize) don't see events in the other window, and an iframe
reloads when it moves (listen for `message` on `panel.ownerDocument.defaultView`).
| Call / event | Does |
| --- | --- |
| `Cade.popOut(panel)` / `Cade.popIn(panel)` | do it from code (`popOut` needs a user gesture) |
| `Cade.isPoppedOut(panel)` | `true` while it lives in its own window |
| `cade-panel-popout` / `cade-panel-popin` | bubbling events dispatched on the panel after the move |

## Layouts — `Cade.layouts` (snap, float window, saved arrangements)
Driven by the **Layouts** widget (`txt/widgets/layouts/`); not to be confused with room
workspaces (`?ws=`). Desktop widths only; `supported()` says what's available.
- **Snap:** drag a panel's title bar to the left / right edge (half), a corner (quarter) or
  the top (fill); a preview shows the target. Dragging a snapped panel away restores its old
  size; double-click a title bar to fill / restore. Snapped panels follow window resizes.
- **Float window:** one extra window that tiles up to 8 panels. Its tiles are a split tree
  (like a tiling window manager): every split has its own divider, so columns can break at
  different heights. Start from a preset, then drag a title bar onto another tile — the middle
  swaps them, an edge docks the panel there (that tile splits; the one it left closes up) — or
  use **Edit tiles** to split / remove tiles. Double-click a divider to even it out. In Chrome / Edge it is the page's
  Document Picture-in-Picture window, so it **stays on top of other windows**; browsers allow
  only one per page, hence one shared window. Elsewhere it's a normal pop-up. While it's open,
  a panel's pop-out button (and `Cade.popOut`) sends the panel there. Floating panels count as
  popped out (`Cade.isPoppedOut`, `.cade-popped`, plus `.cade-lay-panel`); the same pop-out
  caveats apply (keys / resize on the app's `document` / `window` aren't seen there).
- **Arrangements:** `capture()` records the widget panels (by widget name and panel id):
  open (snap zone, or position / size as fractions of the work area), minimized or floating
  (tile), plus the float window's tile tree. `apply()` reopens missing widgets via
  `Cade.runCommand`, closes others (unless `{ replace: false }`) and restores everything.

| Call | Does |
| --- | --- |
| `Cade.layouts.supported()` | `{ snap, float, onTop }` |
| `Cade.layouts.snapping(on?)` | get / set snapping (persisted) |
| `Cade.layouts.snap(panel, zone)` | `left right max tl tr bl br top bottom l3 c3 r3`; falsy zone unsnaps |
| `Cade.layouts.tile()` / `.cascade()` | arrange the app window's panels; returns how many |
| `Cade.layouts.open({ layout, colFr, rowFr, w, h })` | open the float window (**needs a user gesture**); Promise → `true` |
| `Cade.layouts.close()` | close the float window **and the widgets in it** (as each one's × would) — also what closing the window itself does |
| `Cade.layouts.backInApp()` | every floating panel back into the app window, then the window closes (the bar's "Back in app") |
| `Cade.layouts.isOpen()` / `.onTop()` | float window state |
| `Cade.layouts.layouts()` / `.layout(id?)` | preset list `{ id, name, slots }` / get (`'custom'` once edited) or apply one |
| `Cade.layouts.shape(tree?)` | get / set the tile tree: `'L'` (a tile) or `['h' \| 'v', ratio, a, b]` (`h`: a left of b) |
| `Cade.layouts.split(slot, side)` / `.removeTile(slot)` | split tile `slot` (tiles in tree order), a new one on `left right top bottom` / remove a tile |
| `Cade.layouts.add(panel, slot?)` / `.remove(panel)` / `.floating()` | move panels in / out; list them |
| `Cade.layouts.capture()` / `.apply(arr, { replace })` | arrangement object / restore it (call `apply` from a click if it has floating panels) → Promise `{ opened, missing, floated }` |
| `cade-layouts` (event on `document`, `detail.open`) | the float window opened / closed |

## Storage — `Cade.storage`
| Call | Does |
| --- | --- |
| `Cade.storage.openManager()` | open the core "Manage Storage" dialog (per-room offline cleanup) |
| `Cade.storage.openFileManager()` | open the core "Attached Files" manager |
| `Cade.storage.keyFingerprint()` | `Promise<string\|null>` — the sync key's Firebase path fingerprint (`images/<fp>`, `files/<fp>`), `null` without sync |

Core modals (`.modal-overlay`) render below floating panels — close your panel before
opening them.

## Service worker: `cache: 'no-store'`
`fetch(url, { cache: 'no-store' })` bypasses the service worker entirely (nothing is
stored in the versioned `cade-vN` cache). Use it for live data and for assets a module
keeps in its own Cache Storage bucket (e.g. `cade-convert-v1`, `cade-tts-hd-v1`).

## Cade.ai — your own model, from any device (opt-in)

Registered by the AI widget (`txt/widgets/ai/`) once it has loaded; `Cade.ai.version` is `2`. Nothing answers until the user has set AI up: either "This computer" (one or more services — local Ollama / LM Studio / OpenAI-compatible servers, or cloud APIs such as OpenAI, Anthropic, Gemini or OpenRouter with the user's own key) or "Another of my devices" (a device sharing its services through Sync, end-to-end encrypted with the sync key). A device set up as "Another of my devices" never contacts a model service itself, and API keys never leave the device they were entered on.

- `Cade.ai.status({ model }?)` → Promise `{ available, via: 'local' | 'host' | null, host, provider, model, reason, message, setup }`
- `Cade.ai.chat(messages, { model, temperature, maxTokens, signal, onToken(delta, full) })` → Promise of the full answer. `model` is `"service:model"` (e.g. `"ollama:llama3.2"`, `"anthropic:claude-opus-5-5"`); left out, the note's pick or the default is used. `messages` may be a string; the AI preferences' system prompt is added when none is given. Rejects with an Error carrying `.code`, `.info { title, steps }` and `.partial` (text received so far).
- `Cade.ai.models()` → Promise of `[{ id: "service:model", provider, model, name, via, host, where, price, ctx, score }]` — every model that can answer here, with its badge data (`price` per million tokens, `ctx` context window, `score` LMArena rating; `null`/`0` when no source has the model).
- `Cade.ai.open()` opens the AI panel.
- Effort: `Cade.ai.chat` also takes `effort` (`'none' | 'minimal' | 'low' | 'medium' | 'high' | 'xhigh' | 'max'`) and `think` (`'show'` streams a readable thinking summary where the model offers one, `'off'` turns thinking off where it can be). They are checked per model against `window.__cadeAiCore.effortSpec(provider, model)` — Anthropic `output_config.effort` / `thinking`, OpenAI-style `reasoning_effort`, OpenRouter `reasoning.effort`, Ollama `think` — and a level the model doesn't take is dropped, never sent. They travel to another device through the relay too.

### Cade.aiHub — the AI Hub widget

Registered by `txt/widgets/aihub/` once loaded (it uses the AI widget's service, so the same services and keys).

- `Cade.aiHub.addTask({ title, prompt, agent, ctx: 'none' | 'note', links: [urls], run })` → Promise of the new task's id. `agent` is an agent id (`'assistant'`, `'thinker'`, `'quick'`, `'planner'` or the user's own); `run: true` queues it at once.
- `Cade.aiHub.open()` opens the hub.
