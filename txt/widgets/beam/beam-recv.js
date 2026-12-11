/* Beam — receiver (plugin "Receive files from my other devices").
 *
 * Keeps this copy of the app findable by Beam on the account's other devices
 * and takes what they send. Same Sync key = same owner, so offers are accepted
 * on their own. Tiny and lazy: nothing happens without Sync; while the page is
 * hidden it goes offline (no presence, no listener — a transfer already under
 * way is allowed to finish); while visible it holds one presence entry
 * (refreshed once a minute) and one listener for offers. beam-core.js and
 * beam-link.js load when the page first goes online; the stylesheet only when
 * something arrives.
 *
 * Incoming files show in a small card (bottom-left, above the footer): who
 * from, progress, speed and path; then a thumbnail for images and Save ·
 * Attach to note · Open · ×. Received files go to the Inbox (IndexedDB, this
 * browser only, 7 days — see beam-link.js); the Beam widget lists them too.
 * The screen stays awake while a transfer runs. A file that arrives gzipped
 * (z 'gzip': a Beam folder's big file) is unpacked before it is kept.
 *
 * Beam folder (beam-drop.js, loaded with the rest when the page goes online):
 * files offered by your other devices' linked folders show at the top of the
 * same card with Accept / ×, for 24 h. On a computer with a linked folder this
 * plugin also keeps the folder watched while the Beam widget is closed (and,
 * after a reload that needs the folder permission again, asks for it here).
 * Beam drive (beam-drive.js, desktop only): a folder shared as a drive (the
 * Drive widget) stays shared the same way — its index kept up to date, its
 * files sent on request, uploads written into it — with the same "needs your
 * OK" line when Chrome wants the folder allowed again. (Files fetched with the
 * Drive widget stay in the widget, not the Inbox.)
 *
 * Lifetime is tied to the plugin's editor extension (a ViewPlugin): turning
 * the setting off removes the extension, which cancels incoming transfers and
 * takes the receiver offline. A room switch rebuilds the extension, so stopping
 * waits a moment to see whether it comes straight back. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || !window.Cade || window.__cadeBeamRecv) return;
  var Cade = window.Cade, CM = Cade.CM;
  // resolve now, while the loader context is ours
  var CORE_URL = Cade.asset('beam-core.js'), LINK_URL = Cade.asset('beam-link.js'), CSS_URL = Cade.asset('beam.css');
  var DROP_CORE_URL = Cade.asset('beam-drop-core.js'), DROP_URL = Cade.asset('beam-drop.js'), DRIVE_URL = Cade.asset('beam-drive.js');
  var esc = function (s) { return Cade.escapeHtml(String(s == null ? '' : s)); };
  var loads = {};
  function load(url) {
    if (loads[url]) return loads[url];
    return (loads[url] = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = url; s.async = true;
      s.onload = function () { res(); };
      s.onerror = function () { delete loads[url]; rej(new Error('Beam failed to load (offline?)')); };
      document.head.appendChild(s);
    }));
  }
  function loadLink() {
    if (window.__cadeBeamLink) return Promise.resolve(window.__cadeBeamLink);
    return (window.__cadeBeamCore ? Promise.resolve() : load(CORE_URL)).then(function () { return load(LINK_URL); }).then(function () { return window.__cadeBeamLink; });
  }
  function loadDrop() {
    if (window.__cadeBeamDrop) return Promise.resolve(window.__cadeBeamDrop);
    return loadLink().then(function () { return window.__cadeBeamDropCore ? null : load(DROP_CORE_URL); })
      .then(function () { return load(DROP_URL); }).then(function () { return window.__cadeBeamDrop || null; });
  }
  function loadDrive() {
    if (window.__cadeBeamDrive) return Promise.resolve(window.__cadeBeamDrive);
    return loadDrop().then(function (D) { return D ? load(DRIVE_URL) : null; }).then(function () { return window.__cadeBeamDrive || null; });
  }
  function css() {
    if (document.querySelector('link[rel="stylesheet"][href="' + CSS_URL + '"]')) return;
    var l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = CSS_URL;
    document.head.appendChild(l);
  }

  // ---- lifecycle ---------------------------------------------------------------------------------
  var refs = 0, alive = false, stopT = 0, bootT = 0, online = false, stopSig = null, touchT = 0, retryT = 0, gen = 0, pruned = false;
  var hosting = false, offHost = null, stopOffers = null, offers = [], hostSt = null, chipHidden = false;
  var driving = false, offDrive = null, driveSt = null, driveHidden = false;
  function acquire() {
    refs++;
    clearTimeout(stopT); stopT = 0;
    if (alive) return;
    alive = true;
    document.addEventListener('visibilitychange', onVis);
    bootT = setTimeout(onVis, 1200); // after boot settles
  }
  function release() {
    if (--refs > 0) return;
    refs = 0;
    clearTimeout(stopT);
    stopT = setTimeout(shutdown, 400);
  }
  function shutdown() {
    stopT = 0;
    if (!alive || refs > 0) return;
    alive = false;
    clearTimeout(bootT); bootT = 0;
    document.removeEventListener('visibilitychange', onVis);
    goOffline(false);
    clearTimeout(retryT); retryT = 0;
    var L = window.__cadeBeamLink;
    if (L) L.endAll('in', 'Receiving is turned off on ' + Cade.cloud.device.name);
    if (card) card.classList.remove('has-offers');
    closeCard();
    opened.forEach(function (o) { clearTimeout(o.t); try { URL.revokeObjectURL(o.u); } catch (e) {} });
    opened = [];
    if (stopSig) { stopSig(); stopSig = null; }
    var D = window.__cadeBeamDrop;
    if (offHost) { offHost(); offHost = null; }
    if (hosting && D) D.stop('plugin');
    hosting = false; hostSt = null; offers = [];
    var V = window.__cadeBeamDrive;
    if (offDrive) { offDrive(); offDrive = null; }
    if (driving && V) V.stop('plugin');
    driving = false; driveSt = null;
  }
  function onVis() {
    if (!alive) return;
    if (document.visibilityState === 'visible' && Cade.cloud.configured()) goOnline();
    else goOffline(document.visibilityState !== 'visible');
  }
  // Using this tab marks it as the one this device's beams should land in (see groupDevices).
  var USE_EVENTS = ['focus', 'pointerdown', 'keydown'];
  function onUse() { var L = window.__cadeBeamLink; if (L && online) L.used(); }
  function goOnline() {
    clearTimeout(retryT); retryT = 0;
    if (online) return;
    online = true;
    var g = ++gen;
    loadLink().then(function (L) {
      if (!online || g !== gen || !L) return;
      return L.announce().then(function (ok) {
        if (!online || g !== gen) return;
        if (!ok) { online = false; retryT = setTimeout(onVis, 30000); return; } // Firebase not ready yet
        if (!stopSig) stopSig = L.listenSig('r', onSig);
        touchT = setInterval(function () { L.touch(); }, window.__cadeBeamCore.C.TOUCH_EVERY);
        USE_EVENTS.forEach(function (t) { window.addEventListener(t, onUse, true); });
        if (!pruned) { pruned = true; L.inbox.list().catch(function () {}); }   // drops week-old files
        dropOn(g);
      });
    }).catch(function () { online = false; });
  }
  function goOffline(hidden) {
    clearTimeout(retryT); retryT = 0;
    if (!online) { if (alive && !hidden && !Cade.cloud.configured()) retryT = setTimeout(onVis, 30000); return; }
    online = false; gen++;
    clearInterval(touchT); touchT = 0;
    USE_EVENTS.forEach(function (t) { window.removeEventListener(t, onUse, true); });
    if (stopOffers) { stopOffers(); stopOffers = null; }
    var L = window.__cadeBeamLink;
    if (L) L.withdraw();
    // a transfer under way still needs its messages (cancel, switch to relay)
    if (stopSig && !(L && L.active('in').length)) { stopSig(); stopSig = null; }
  }
  function onSig(from, msg) {
    var L = window.__cadeBeamLink;
    if (!L || !msg) return;
    if (msg.t !== 'offer') { L.onSigR(from, msg); return; }
    if (!online) return;                      // hidden: let the sender time out
    css();
    var J = L.receive(from, msg, { onUpdate: paintJob, onFile: onFile, onEnd: onJobEnd });
    if (!J) return;
    if (!sections[J.x]) { addSection(J); try { Cade.haptic(12); } catch (e) {} }
  }
  function onFile(J, i) {
    var F = J.files[i], L = window.__cadeBeamLink;
    if (!L || !F.blob) return;
    (F.z === 'gzip' && L.gunzip ? unpack(F) : Promise.resolve()).then(function () {
      return L.inbox.add({ name: F.n, mime: F.t, blob: F.blob, from: J.peer, via: J.path });
    }).then(function (id) { F.inboxId = id; paintJob(J); });
  }
  function onJobEnd(J) {
    paintJob(J);
    if (J.state === 'done') { try { Cade.haptic(20); } catch (e) {} }
    // went hidden mid-transfer: now nothing needs the listener
    var L = window.__cadeBeamLink;
    if (!online && stopSig && !(L && L.active('in').length)) { stopSig(); stopSig = null; }
  }

  // ---- Beam folder: offers from other devices, and this computer's own folder --------------------------
  function dropOn(g) {
    loadDrop().then(function (D) {
      if (!D || !alive) return;
      // the folder keeps being watched while hidden (only the offers list goes with the page)
      if (!hosting && D.supported()) {
        hosting = true;
        offHost = D.subscribe(function (s) { hostSt = s; paintOffers(); });
        D.start('plugin');
        driveOn();
      }
      if (!online || g !== gen || stopOffers) return;
      stopOffers = D.watch(function (v) { offers = v.offers; paintOffers(); });
    }).catch(function () {});
  }
  // A folder shared as a drive stays shared while the widget is closed (desktop only, like the folder).
  function driveOn() {
    if (driving) return;
    driving = true;
    loadDrive().then(function (V) {
      if (!V || !alive || !driving || offDrive) return;
      offDrive = V.subscribe(function (s) { driveSt = s; paintOffers(); });
      V.start('plugin');
    }).catch(function () { driving = false; });
  }
  // The offers (and a "Reconnect" line when the folder or the drive needs permission again) at the top of the card.
  function paintOffers() {
    var D = window.__cadeBeamDrop;
    var ask = !!(hostSt && hostSt.state === 'permission' && !chipHidden);
    var askDrive = !!(driveSt && driveSt.state === 'permission' && !driveHidden);
    if (!offers.length && !ask && !askDrive) {
      if (card) { var o = card.querySelector('.beam-offers'); if (o) { o.innerHTML = ''; o.__html = ''; } card.classList.remove('has-offers'); if (!Object.keys(sections).length) closeCard(); }
      paintPill();
      return;
    }
    if (!D) return;
    css();
    ensureCard();
    card.classList.add('has-offers');
    var box = card.querySelector('.beam-offers');
    var html = '';
    if (ask) html += '<div class="beam-of-ask"><span>🗂 Beam needs your OK to keep watching “' + esc(hostSt.folder) + '”</span>' +
      '<button type="button" class="beam-btn beam-sm" data-act="drop-reconnect">Reconnect</button><button type="button" class="beam-x" data-act="drop-hide" aria-label="Hide">×</button></div>';
    if (askDrive) html += '<div class="beam-of-ask"><span>💽 Drive needs your OK to keep sharing “' + esc(driveSt.folder) + '” — choose “Allow on every visit” so it keeps working while this computer is locked</span>' +
      '<button type="button" class="beam-btn beam-sm" data-act="drive-reconnect">Reconnect</button><button type="button" class="beam-x" data-act="drive-hide" aria-label="Hide">×</button></div>';
    if (offers.length) html += '<div class="beam-card-h"><span class="beam-card-t">📂 New on your other devices</span><span class="beam-card-n">· ' + offers.length + '</span></div>' +
      '<ul class="beam-files beam-of-list">' + offers.slice(0, 6).map(D.offerRow).join('') + '</ul>' +
      (offers.length > 6 ? '<div class="beam-of-more">+' + (offers.length - 6) + ' more in 📡 Beam › Folder</div>' : '');
    if (box.__html !== html) { box.__html = html; box.innerHTML = html; }   // unchanged: keep the buttons under the pointer
    paintPill();
  }

  // ---- unpacking a gzipped file -----------------------------------------------------------------------
  function unpack(F) {
    var L = window.__cadeBeamLink, D = window.__cadeBeamDropCore;
    F.unpacking = true;
    var type = F.ot || '';
    return L.gunzip(F.blob, type).then(function (b) {
      if (!b) return;   // no DecompressionStream here: keep the .gz
      F.blob = b; F.s = b.size; F.t = type; F.z = '';
      F.n = D ? D.unwireName(F.n) : F.n.replace(/\.gz$/i, '');
    }, function () { /* not valid gzip after all: keep it as it came */ }).then(function () { F.unpacking = false; });
  }

  // ---- the receive card ------------------------------------------------------------------------------
  // The card can fold into a small live pill (bottom-left) — it remembers that
  // for the rest of the session, so later beams arrive folded too.
  var card = null, sections = {}, urls = [], opened = [], cardMin = false;
  try { cardMin = sessionStorage.getItem('cade-beam-card-min') === '1'; } catch (e) {}
  function K() { return window.__cadeBeamCore; }
  function ensureCard() {
    if (card) return card;
    card = document.createElement('div');
    card.className = 'beam-card';
    card.setAttribute('role', 'region');            // not a live region: progress changes 4× a second
    card.setAttribute('aria-label', 'Beam: incoming files');
    card.innerHTML = '<div class="beam-card-bar"><span class="beam-card-cap">📡 Beam</span><button type="button" class="beam-min-btn" data-act="min" title="Minimize" aria-label="Minimize">–</button></div>' +
      '<div class="beam-offers"></div><div class="beam-card-list"></div><div class="beam-card-foot beam-card-keep">Kept in 📡 Beam › Inbox for 7 days</div>' +
      '<button type="button" class="beam-pill" data-act="restore" title="Show Beam transfers"><span class="beam-pill-t"></span><span class="beam-pill-c" aria-hidden="true">▴</span></button>';
    card.addEventListener('click', onCardClick);
    document.body.appendChild(card);
    setMin(cardMin);
    return card;
  }
  function setMin(on) {
    cardMin = !!on;
    try { sessionStorage.setItem('cade-beam-card-min', cardMin ? '1' : '0'); } catch (e) {}
    if (!card) return;
    card.classList.toggle('beam-min', cardMin);
    card.setAttribute('aria-label', cardMin ? 'Beam (minimized)' : 'Beam: incoming files');
    paintPill();
    try { document.dispatchEvent(new CustomEvent('cade-pill-change')); } catch (e) {}
  }
  // "📡 2 receiving · 45%" / "📡 3 received" / "📂 4 offers" — what the pill says.
  function paintPill() {
    if (!card) return;
    var t = card.querySelector('.beam-pill-t');
    if (!t) return;
    var live = 0, done = 0, bad = 0, got = 0, total = 0;
    Object.keys(sections).forEach(function (x) {
      var J = sections[x].J;
      if (!J.over) { live++; got += J.done || 0; total += (J.man && J.man.total) || 0; }
      else if (J.state === 'done') done++;
      else if (J.state === 'error') bad++;
    });
    var parts = [];
    if (live) parts.push(live + ' receiving' + (total ? ' · ' + Math.floor(got * 100 / total) + '%' : ''));
    if (done) parts.push(done + ' received');
    if (bad) parts.push(bad + ' failed');
    if (offers.length) parts.push(offers.length + ' offer' + (offers.length === 1 ? '' : 's'));
    if (card.querySelector('.beam-of-ask')) parts.push('needs your OK');   // the folder or the drive wants permission again
    t.textContent = '📡 ' + (parts.join(' · ') || 'Beam');
    card.classList.toggle('beam-pill-live', live > 0);
  }
  function closeCard() {
    if (card && card.classList.contains('has-offers')) {
      // the offers stay up: only the transfers go
      card.querySelector('.beam-card-list').innerHTML = '';
      card.classList.remove('has-jobs');
      sections = {};
      urls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} });
      urls = [];
      return;
    }
    if (card) { card.remove(); card = null; }
    sections = {};
    urls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} });
    urls = [];
  }
  function addSection(J) {
    ensureCard();
    var el = document.createElement('section');
    el.className = 'beam-sec';
    el.setAttribute('data-x', J.x);
    el.innerHTML = '<div class="beam-card-h"><button type="button" class="beam-card-t" data-act="fold"><span></span></button><span class="beam-card-n"></span><button type="button" class="beam-x" data-act="close" aria-label="Cancel">×</button></div>' +
      '<div class="beam-bar"><i></i></div><div class="beam-card-sub"></div><ul class="beam-files"></ul>';
    var list = card.querySelector('.beam-card-list');
    // newest on top; earlier beams fold to their header line (tap it to unfold)
    for (var c = list.firstElementChild; c; c = c.nextElementSibling) c.classList.add('old');
    list.insertBefore(el, list.firstChild);
    // at most five: the oldest finished ones drop off the card (their files stay in the Inbox)
    var all = list.children;
    for (var i = all.length - 1; i >= 5; i--) { var o = sections[all[i].getAttribute('data-x')]; if (o && o.J.over) removeSection(o, true); }
    el.classList.toggle('one', J.files.length === 1);
    card.classList.add('has-jobs');
    sections[J.x] = { J: J, el: el, t: el.querySelector('.beam-card-t span'), n: el.querySelector('.beam-card-n'), bar: el.querySelector('.beam-bar'), fill: el.querySelector('.beam-bar i'), sub: el.querySelector('.beam-card-sub'), list: el.querySelector('.beam-files'), rows: [] };
    paintJob(J);
  }
  function what(J) { return J.files.length === 1 ? J.files[0].n : J.files.length + ' files'; }
  function paintJob(J) {
    var S = sections[J.x], k = K();
    if (!S || !k) return;
    var p = J.prog || { pct: 0, bps: 0, eta: null };
    var live = !J.over;
    // "📡 From <device> · <name> · 45% · 2.1 MB/s" — the numbers in their own span so a long name can't push them out
    S.t.textContent = '📡 From ' + J.peer + ' · ' + what(J);
    S.n.textContent = live ? '· ' + k.fmtPct(p.pct) + (p.bps ? ' · ' + k.fmtRate(p.bps) : '')
      : J.state === 'done' ? '· ✓' : J.state === 'cancelled' ? '· cancelled' : '· failed';
    S.el.classList.toggle('live', live);
    S.el.classList.toggle('bad', J.state === 'error');
    S.fill.style.width = (J.state === 'done' ? 100 : p.pct) + '%';
    S.bar.hidden = !live;
    S.sub.textContent = live ? J.label() + ' · ' + k.fmtBytes(J.done) + ' / ' + k.fmtBytes(J.man.total) + (p.eta != null ? ' · ' + k.fmtEta(p.eta) : '')
      : J.err ? J.err : J.state === 'done' ? J.label() + ' · ' + k.fmtBytes(J.man.total) + ' · checked' : '';
    var x = S.el.querySelector('[data-act="close"]');
    x.setAttribute('aria-label', live ? 'Cancel' : 'Close');
    x.title = live ? 'Cancel' : 'Close';
    J.files.forEach(function (F, i) { paintRow(S, J, F, i); });
    if (cardMin) paintPill();
  }
  function rowState(J, F) {
    if (F.ok === true) return F.unpacking ? 'unpack' : F.inboxId ? 'kept' : 'done';
    if (F.ok === false) return 'bad';
    if (J.over) return 'gone';
    return F.got > 0 ? 'recv' : 'wait';
  }
  function paintRow(S, J, F, i) {
    var k = K(), st = rowState(J, F), row = S.rows[i];
    if (st === 'gone' && !row) return;
    if (!row) {
      row = S.rows[i] = { el: document.createElement('li'), st: '' };
      row.el.className = 'beam-cf';
      row.el.setAttribute('data-i', i);
      S.list.appendChild(row.el);
    }
    if (row.st === st) {
      if (st === 'recv') { var pc = row.el.querySelector('.beam-cf-s'); if (pc) pc.textContent = k.fmtPct(F.s ? F.got * 100 / F.s : 100) + ' of ' + k.fmtBytes(F.s); }
      return;
    }
    row.st = st;
    var ok = st === 'done' || st === 'kept', ic = '📄', th = '';
    if (ok && k.isImage(F.t, F.n)) {
      var u = URL.createObjectURL(F.blob);
      urls.push(u);
      th = '<img class="beam-th" alt="" src="' + esc(u) + '">';
    }
    var open = ok && k.openKind(F.t, F.n);
    var big = ok && F.blob.size > Cade.files.MAX_BYTES;
    var sub = st === 'wait' ? k.fmtBytes(F.s) + ' · waiting' : st === 'unpack' ? k.fmtBytes(F.s) + ' · unpacking…' : st === 'recv' ? k.fmtPct(F.got * 100 / (F.s || 1)) + ' of ' + k.fmtBytes(F.s)
      : st === 'bad' ? (F.err || 'damaged') : st === 'gone' ? 'not received' : k.fmtBytes(F.s);
    row.el.className = 'beam-cf ' + st;
    row.el.innerHTML = (th || '<span class="beam-ic" aria-hidden="true">' + (st === 'bad' ? '⚠' : ic) + '</span>') +
      '<span class="beam-cf-n"><b>' + esc(F.n) + '</b><small class="beam-cf-s">' + esc(sub) + '</small></span>' +
      (ok ? '<span class="beam-acts">' +
        '<button type="button" data-act="save">Save</button>' +
        (Cade.files.copyAsText ? '<button type="button" data-act="copytxt" title="Copy as encoded text — paste it anywhere; restore with the “Decode Encoded Text” script">Copy as text</button>' : '') +
        '<button type="button" data-act="attach"' + (big ? ' class="dim" title="Over 25 MB — too big to attach to a note"' : '') + '>Attach</button>' +
        (open ? '<button type="button" data-act="open">Open</button>' : '') +
        '<button type="button" class="beam-x" data-act="dismiss" title="Remove from Inbox" aria-label="Remove from Inbox">×</button></span>' : '');
    var img = row.el.querySelector('img');
    if (img) img.onerror = function () { img.replaceWith(Object.assign(document.createElement('span'), { className: 'beam-ic', textContent: '🖼' })); };
  }
  function onCardClick(e) {
    var b = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!b) return;
    var D = window.__cadeBeamDrop, da = b.getAttribute('data-act');
    if (D && D.onOfferClick(b)) return;
    if (da === 'drop-hide') { chipHidden = true; paintOffers(); return; }
    if (da === 'min') { setMin(true); return; }
    if (da === 'restore') { setMin(false); var mb = card && card.querySelector('.beam-min-btn'); if (mb) mb.focus(); return; }
    if (da === 'drive-hide') { driveHidden = true; paintOffers(); return; }
    if (da === 'drive-reconnect') {
      var V = window.__cadeBeamDrive;
      if (V) V.reconnect().then(function (ok) { Cade.showToast(ok ? 'Drive reconnected' : 'The drive stays offline until the folder is allowed', ok ? 'success' : 'info', 2500); });
      return;
    }
    if (da === 'drop-reconnect') {
      // requestPermission needs this click — call it straight away
      if (D) D.reconnect().then(function (ok) { Cade.showToast(ok ? 'Beam folder reconnected' : 'The folder stays unwatched until it is allowed', ok ? 'success' : 'info', 2500); });
      return;
    }
    var secEl = b.closest('.beam-sec'), S = secEl && sections[secEl.getAttribute('data-x')];
    if (!S) return;
    var a = b.getAttribute('data-act'), J = S.J;
    if (a === 'fold') { if (S.el.classList.contains('old')) S.el.classList.toggle('open'); return; }
    if (a === 'close') {
      if (!J.over) { J.cancel(); return; }
      removeSection(S);
      return;
    }
    var li = b.closest('.beam-cf'), i = li ? +li.getAttribute('data-i') : -1, F = J.files[i];
    if (!F || !F.blob) return;
    if (a === 'save') Cade.files.save(F.blob, F.n);
    else if (a === 'copytxt') Cade.files.copyAsText(F.blob, F.n, F.t);
    else if (a === 'attach') attach(F.blob, F.n, F.t);
    else if (a === 'open') openBlob(F.blob, F.n, F.t);
    else if (a === 'dismiss') {
      var L = window.__cadeBeamLink;
      if (L && F.inboxId) L.inbox.remove(F.inboxId);
      F.blob = null; F.inboxId = null;
      li.remove();
      S.rows[i] = { el: li, st: 'dismissed' };
      if (!S.list.children.length) removeSection(S);
    }
  }
  function removeSection(S, keepCard) {
    S.el.remove();
    delete sections[S.J.x];
    S.el.querySelectorAll('img.beam-th').forEach(function (img) {
      var i = urls.indexOf(img.src);
      if (i >= 0) { try { URL.revokeObjectURL(img.src); } catch (e) {} urls.splice(i, 1); }
    });
    if (!keepCard && !Object.keys(sections).length) closeCard();
    else if (card && !Object.keys(sections).length) card.classList.remove('has-jobs');
  }
  function attach(blob, name, mime) {
    if (blob.size > Cade.files.MAX_BYTES) { Cade.showToast(name + ' is ' + K().fmtBytes(blob.size) + ' — notes take files up to 25 MB. Use Save instead.', 'error', 4000); return; }
    var f;
    try { f = new File([blob], name, { type: mime || blob.type || '' }); } catch (e) { f = blob; f.name = name; }
    Cade.files.attach(f);
  }
  function openBlob(blob, name, mime) {
    var k = K(), kind = k.openKind(mime || blob.type, name);
    if (!kind) { Cade.files.save(blob, name); return; }
    var u = URL.createObjectURL(new Blob([blob], { type: k.openType(kind, mime || blob.type, name) }));
    var w = window.open(u, '_blank');
    if (!w) Cade.showToast('Pop-up blocked — use Save instead', 'error', 2500);
    // the new tab needs the URL for a while; let it go after two minutes
    var o = { u: u, t: 0 };
    o.t = setTimeout(function () { try { URL.revokeObjectURL(u); } catch (e) {} opened = opened.filter(function (x) { return x !== o; }); }, 120000);
    opened.push(o);
  }

  window.__cadeBeamRecv = {
    status: function () { return { enabled: alive, online: online, configured: Cade.cloud.configured(), receiving: !!(window.__cadeBeamLink && window.__cadeBeamLink.active('in').length) }; },
    refresh: function () { if (!alive) return; goOffline(false); onVis(); }
  };

  var ext = [];
  if (CM && CM.ViewPlugin) ext = CM.ViewPlugin.define(function () { acquire(); return { destroy: release }; });
  else acquire();
  Cade.registerPlugin({ id: 'beam-recv', ext: ext });
})();
