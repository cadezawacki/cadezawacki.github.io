/* Inbox: "Save from anywhere", the page over the list (see inbox.js; loaded when it is first opened).
 *
 *  - Browser: a bookmark with this app's address in it. It opens ?widget=inbox&clip=…, the small
 *    window of inbox.js, on whatever page one is reading.
 *  - iPhone: the share menu. One ready-made shortcut for everybody (tools/inbox-shortcut/) asks for
 *    the queue's address once, while it is being added. What it needs from here: the names of the
 *    categories next to the queue (__cadeInbox.share), because it asks for them at each share.
 *    phone.html takes it from there in Safari, which can hand the file to Shortcuts (an app on the
 *    Home Screen can't): on the iPhone itself by a tap, from a computer by a QR code.
 *  - Build your own: the address and what can be sent to it. */
(function () {
  'use strict';
  if (window.__cadeInboxSetup) return;
  const NAME = 'Save to Inbox';
  const nav = navigator;
  const IOS = /iPhone|iPad|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
  const MAC = /Mac/.test(nav.platform || '');
  const INSTALLED = nav.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const app = () => location.origin + location.pathname;

  // The bookmark. (A browser decodes a javascript: address once before it runs it, so what goes in
  // literally is escaped for that; the page's own address and title are encoded when it is used.)
  function bookmark(base) {
    const lit = (s) => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/%/g, '%25');
    return "javascript:(function(){var e=encodeURIComponent,u='" + lit(base) + "?widget=inbox&clip='+e(location.href)+'&title='+e(document.title)"
      + "+'&text='+e(String(getSelection()||'').slice(0,1500));window.open(u,'_blank','popup,width=420,height=480')||(location.href=u)})()";
  }
  // The page for the phone. What comes after the # isn't sent to any server.
  const phonePage = (base, address) => new URL('phone.html', base).href + '#' + encodeURIComponent(address);

  let C = null, box = null, on = false;
  const $ = (s) => box.querySelector(s);
  const html = (o) => {
    const { I, esc } = C;
    const mark = '<section class="ibxw-way" data-way="mark"><h3>' + I.mark + 'Browser</h3>' + (o.touch
      ? '<div class="ibxw-line"><button class="ibxw-btn" type="button" data-do="mark">' + I.copy + 'Copy the bookmark</button></div>'
      : '<div class="ibxw-line"><a class="ibxw-mark" href="' + esc(bookmark(app())) + '">' + NAME + '</a><button class="ibxw-btn" type="button" data-do="mark">' + I.copy + 'Copy</button></div>'
        + '<p>Drag it to your bookmarks bar. <kbd>' + (MAC ? '⌘ ⇧ B' : 'Ctrl Shift B') + '</kbd> shows the bar.</p>') + '</section>';
    const phone = '<section class="ibxw-way" data-way="phone"><h3>' + I.phone + (IOS ? 'Share menu' : 'iPhone') + '</h3><div class="ibxw-phone"></div><div class="ibxw-bad" role="alert" hidden></div></section>';
    return (IOS || o.which === 'phone' ? phone + mark : mark + phone)
      + '<details class="ibxw-own"><summary><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>Build your own</summary>'
      + '<label class="ibxw-field"><span class="ibxw-l">Inbox room</span><input type="text" data-room-name autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(C.X.room()) + '"></label>'
      + '<div class="ibxw-field" data-synced hidden><span class="ibxw-l">Post JSON to</span><div class="ibxw-copyrow"><input type="text" readonly data-address aria-label="Address"><button class="ibxw-btn" type="button" data-do="address">Copy</button></div></div>'
      + '<div class="ibxw-field"><span class="ibxw-l">Or open</span><div class="ibxw-copyrow"><input type="text" readonly data-link aria-label="Link" value="' + esc(app() + '?clip=URL&title=TITLE&c=CATEGORY') + '"><button class="ibxw-btn" type="button" data-do="link">Copy</button></div></div>'
      + '<div class="ibxw-field"><span class="ibxw-l">Fields</span><dl class="ibxw-fields"><dt>u</dt><dd>link (in an address: clip)</dd><dt>t</dt><dd>title</dd><dt>c</dt><dd>category</dd><dt>x</dt><dd>text under it</dd><dt>g</dt><dd>tag</dd></dl></div>'
      + '<div class="ibxw-field" data-synced hidden><div class="ibxw-status"></div><div class="ibxw-line" data-stop hidden><button class="ibxw-btn" type="button" data-do="stop">Stop sharing the category names</button></div></div>'
      + '</details>';
  };

  // ---------------------------------------------------------------- the iPhone
  function drawPhone() {
    const at = $('.ibxw-phone'), { I, X } = C;
    if (!X.synced()) {
      at.innerHTML = '<div class="ibxw-line"><button class="ibxw-btn main" type="button" data-do="sync">Turn on Sync</button></div><p>The iPhone sends links through Sync.</p>';
      return;
    }
    if (IOS) {
      at.innerHTML = '<div class="ibxw-line"><button class="ibxw-btn main" type="button" data-do="here">' + I.share + 'Add to the share menu</button></div>';
      return;
    }
    if (!X.shared()) {
      at.innerHTML = '<div class="ibxw-line"><button class="ibxw-btn main" type="button" data-do="code">' + I.phone + 'Set up an iPhone</button></div>';
      return;
    }
    at.innerHTML = '<div class="ibxw-scan"><div class="ibxw-qr" role="img" aria-label="QR code"></div><ol class="ibxw-steps"><li>Point the iPhone’s camera at the code and open the link.</li><li>Follow the three steps there.</li><li>Then, in any app: Share, ' + NAME + '.</li></ol></div>';
    Promise.all([C.part('../qr/qr-core.js', '__cadeQRCore'), X.address()]).then(([Q, address]) => {
      const q = Q.encode(phonePage(C.BASE, address), 'M'), n = q.size;
      let d = '';
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.modules[y][x]) d += 'M' + x + ' ' + y + 'h1v1h-1z';
      const el = $('.ibxw-qr');
      if (el) el.innerHTML = '<svg viewBox="0 0 ' + n + ' ' + n + '" shape-rendering="crispEdges"><path d="' + d + '"/></svg>';
    }).catch(() => bad('The code couldn’t be drawn. Are you offline?'));
  }
  function bad(msg) { const b = $('.ibxw-bad'); if (b) { b.textContent = msg || ''; b.hidden = !msg; } }

  // The categories next to the queue, and read back the way the iPhone will read them.
  async function publish() {
    await C.X.share(C.text(), true);
    const address = await C.X.address();
    const r = await fetch(address + '_c.json', { cache: 'no-store' });
    const v = r.ok ? await r.json() : null;
    if (!v || !Array.isArray(v.c)) throw new Error('The sync database doesn’t let the iPhone read the categories' + (r.ok ? '' : ' (' + r.status + ')'));
    return address;
  }
  function busy(b, on) { b.disabled = on; }
  async function here(b) {
    bad('');
    busy(b, true);
    let address;
    try { address = await publish(); } catch (e) { bad(why(e)); busy(b, false); return; }
    busy(b, false);
    const page = phonePage(C.BASE, address);
    if (!INSTALLED) { location.href = page; return; }
    // From the Home Screen: Safari has its own kind of address for that. If nothing happened, a link to paste there.
    const row = document.createElement('div');
    location.href = page.replace(/^http/, 'x-safari-http');
    setTimeout(() => {
      if (document.visibilityState === 'hidden' || !$('.ibxw-phone') || $('[data-do="page"]')) return;
      row.innerHTML = '<p>Safari didn’t open? Copy the link and open it there.</p><div class="ibxw-line"><button class="ibxw-btn" type="button" data-do="page">' + C.I.copy + 'Copy the link</button></div>';
      row.style.marginTop = '12px';
      $('.ibxw-phone').appendChild(row);
    }, 1600);
  }
  const why = (e) => (!nav.onLine ? 'You’re offline.' : ((e && e.message) || 'It didn’t work') + '.').replace(/\.\.$/, '.');

  // ---------------------------------------------------------------- build your own
  async function own() {
    const { X } = C, synced = X.synced();
    box.querySelectorAll('[data-synced]').forEach(x => { x.hidden = !synced; });
    if (!synced) return;
    $('[data-stop]').hidden = !X.shared();
    try { $('.ibxw-status').textContent = window.clipStatusText(); } catch {}
    const a = await X.address();
    if ($('[data-address]')) $('[data-address]').value = a + '.json';
  }
  function rename(input) {
    const v = input.value.trim().toLowerCase();
    try { C.Cade.Settings.set('capture.inbox', v || 'inbox'); } catch {}
    input.value = C.X.room();
  }

  function click(e) {
    const m = e.target.closest('.ibxw-mark');
    if (m) { e.preventDefault(); C.Cade.showToast('Drag it to your bookmarks bar', 'info', 2200); return; }   // here it would save this page
    const b = e.target.closest('[data-do]'), { X, copy } = C;
    if (!b) return;
    switch (b.getAttribute('data-do')) {
      case 'mark': copy(bookmark(app()), 'Copied: paste it as a new bookmark’s address'); break;
      case 'address': copy($('[data-address]').value); break;
      case 'link': copy($('[data-link]').value); break;
      case 'page': X.address().then(a => copy(phonePage(C.BASE, a))); break;
      case 'sync': window.openSyncModal(); break;
      case 'here': here(b); break;
      case 'code':
        bad('');
        busy(b, true);
        publish().then(drawPhone, (err) => { bad(why(err)); busy(b, false); }).then(own);
        break;
      case 'stop': X.share(null, true).then(() => { drawPhone(); own(); }, (err) => bad(why(err))); break;
    }
  }

  function show(el, ctx) {
    C = ctx;
    box = el;
    if (!on) {
      on = true;
      el.addEventListener('click', click);
      el.addEventListener('change', (e) => { if (e.target.matches('[data-room-name]')) rename(e.target); });
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('[data-room-name]')) e.target.blur(); });
      el.addEventListener('focusin', (e) => { if (e.target.readOnly) e.target.select(); });
      el.addEventListener('toggle', (e) => { if (e.target.open) own(); }, true);
      // Sync was set up meanwhile, in the window over this one.
      window.addEventListener('focus', () => { if (el.childNodes.length && $('[data-do="sync"]') && C.X.synced()) drawPhone(); });
      document.addEventListener('click', () => setTimeout(() => { if (el.childNodes.length && $('[data-do="sync"]') && C.X.synced()) drawPhone(); }, 400), true);
    }
    el.innerHTML = html({ which: ctx.which, touch: matchMedia('(pointer: coarse)').matches });
    el.scrollTop = 0;
    drawPhone();
  }

  window.__cadeInboxSetup = { show, bookmark, phonePage };
})();
