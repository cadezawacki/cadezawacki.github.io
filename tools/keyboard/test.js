/* Run with Playwright and Chromium installed: node tools/keyboard/test.js [all | <widget id>,<widget id>…] [walks]
 * Set CHROMIUM to use an existing Chromium binary.
 * An iPhone's keyboard doesn't make the page smaller: it covers the lower part, and the phone moves the whole page
 * so far up that the field that was tapped is in the middle of the rest; and when the keyboard goes, it may leave the
 * page there. Here such a phone is played (see phone below): every text field a widget shows (at the start, and behind
 * its Add, New, Edit, Search … buttons) is tapped where it is hardest, at the lower edge, once with a finger and once
 * given the focus by the widget. A moment later what is typed there (in a long text: its last line) has to be in the
 * part of the screen that is left, the page not moved, and the panel's × in reach; without the keyboard the panel has
 * to be where and as high as it was, and its × in reach, not under the phone's clock.
 * Without arguments: some widgets of each kind. "all": every widget (some minutes). With a number of walks, that
 * often four buttons are pressed one after the other, any of them, which gets to forms further in. */
'use strict';
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../..');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png' };
const widgets = JSON.parse(fs.readFileSync(path.join(root, 'txt/manifest.json'), 'utf8')).modules.filter(m => m.type === 'widget');
const which = process.argv[2] || 'dnd,groceries,flashcards,scorekeeper,units,reminders,timetracker,adventure,wordwheel,storage,whoknows,trail,library';
const ids = which === 'all' ? widgets.map(m => m.id) : which.split(',');
const walks = +process.argv[3] || 0;
const W = 402, H = 874, KEYBOARD = 380, CLOCK = 62;   // (the keyboard and the bar above it; the clock and the camera)
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1';

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (url === '/sw.js' || url.includes('/.')) return res.writeHead(404).end();
  fs.readFile(path.join(root, url), (err, bytes) => {
    if (err) return res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': types[path.extname(url)] || 'application/octet-stream' }).end(bytes);
  });
});

// the phone: its visible part, and a keyboard that comes with a text field (as WebKit's source has it, and as it was
// seen on an iPhone with iOS 27). The page is moved for every field that gets the focus without preventScroll, with
// "put back" some time later put back by itself; and when the keyboard goes, that is told before the measures are
// there, the page stays moved up, and as much of its height is lost as the clock is high.
function phone([H, KEYBOARD, CLOCK]) {
  const vv = new EventTarget(), s = window.__phone = { top: 0, h: H, all: H, up: false, moved: 0 };
  Object.defineProperties(vv, { width: { get: () => innerWidth }, height: { get: () => s.h }, offsetTop: { get: () => s.top }, pageTop: { get: () => s.top }, offsetLeft: { value: 0 }, pageLeft: { value: 0 }, scale: { value: 1 } });
  Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => vv });
  Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => s.all });
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => s.top });
  Object.defineProperty(navigator, 'standalone', { value: true });
  const tell = n => vv.dispatchEvent(new Event(n));
  window.scrollTo = (x, y) => { const to = typeof x === 'object' ? x.top : y; if (to < s.top) { s.top = to; setTimeout(() => tell('scroll'), 16); } };
  const types = /^(text|search|number|tel|url|email|password|date|time|)$/;
  window.__types = el => !!el && !el.disabled && !el.readOnly && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && types.test(el.getAttribute('type') || '')) || el.isContentEditable) && el.getAttribute('inputmode') !== 'none';
  // where the typing goes on: the field, or the line of a text (14 short lines, see tapFields)
  window.__line = el => {
    const r = el.getBoundingClientRect();
    if (el.tagName !== 'TEXTAREA') return { top: r.top, bottom: r.bottom };
    const cs = getComputedStyle(el), h = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2;
    const top = r.top + parseFloat(cs.borderTopWidth) + parseFloat(cs.paddingTop) - el.scrollTop + h * (el.value.slice(0, el.selectionStart).split('\n').length - 1);
    return { top, bottom: top + h };
  };
  let t = 0, asked = null, touched = -1e9;
  window.__back = false;
  document.addEventListener('touchstart', () => { touched = performance.now(); }, true);
  const come = (el, still) => {
    if (!s.up && performance.now() - touched > 1000 && !window.__tap) return;   // (a keyboard comes with somebody's tap only)
    clearTimeout(t);
    t = setTimeout(() => {
      if (document.activeElement !== el || !__types(el)) return;
      const r = __line(el), left = H - KEYBOARD, was = s.top, up = s.up;
      s.up = true; s.h = left;
      if (!still) s.top = Math.round(Math.max(0, Math.min(KEYBOARD, (r.top + r.bottom) / 2 - left / 2)));
      s.moved += Math.abs(s.top - was);
      if (s.top !== was) tell('scroll');
      if (!up) tell('resize');
      if (__back && s.top) t = setTimeout(() => { s.top = 0; tell('scroll'); }, 250);
    }, 60);
  };
  const focus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (o) { const same = document.activeElement === this; asked = !!(o && o.preventScroll); try { focus.call(this, o); } finally { if (same && __types(this)) come(this, asked); asked = null; } };
  document.addEventListener('focusin', e => { if (__types(e.target)) come(e.target, asked === true); }, true);
  document.addEventListener('focusout', () => setTimeout(() => {
    if (!s.up || __types(document.activeElement)) return;
    clearTimeout(t); s.up = false;
    tell('resize');
    setTimeout(() => { s.h = s.all = H - CLOCK; }, 4);
  }, 120), true);
  window.__keyboardDown = () => { if (document.activeElement) document.activeElement.blur(); };
  // the part of an element that is really on the screen: [top, bottom], and whether something lies over it
  window.__seen = el => {
    const r = el.getBoundingClientRect(), l = __line(el);
    let a = Math.max(l.top, s.top + CLOCK), b = Math.min(l.bottom, s.top + s.h);
    for (let p = el.tagName === 'TEXTAREA' ? el : el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.overflowY !== 'visible' && p !== document.body) { const q = p.getBoundingClientRect(); a = Math.max(a, q.top); b = Math.min(b, q.bottom); }
      if (cs.position === 'fixed') break;
    }
    const x = r.left + Math.min(r.width / 2, 60), at = b > a ? document.elementFromPoint(x, (a + b) / 2) : null;
    return { px: Math.round(Math.max(0, b - a)), of: Math.round(l.bottom - l.top), over: !!at && at !== el && !el.contains(at) && !at.contains(el), top: Math.round(l.top), band: [s.top, s.top + s.h] };
  };
  // the panel the field is in: where it is on the screen, and whether its × can be tapped
  window.__panel = el => {
    const p = el.closest('.cade-panel'), x = p && p.querySelector('.cade-panel-x');
    if (!x || !x.offsetHeight) return null;
    const r = p.getBoundingClientRect(), q = x.getBoundingClientRect(), y = (q.top + q.bottom) / 2, at = document.elementFromPoint((q.left + q.right) / 2, y);
    return { top: Math.round(r.top - s.top), height: Math.round(r.height), x: Math.round(q.top - s.top), close: q.top - s.top >= CLOCK && q.bottom <= s.top + s.h && !!at && (at === x || x.contains(at)) };
  };
}

// every text field on the page that belongs to a widget; marked, so that it can be found again
const fields = page => page.evaluate(() => {
  const inside = el => el.closest('.cade-panel, [data-cade-full], .cade-solo-panel') || (() => { let p = el; while (p && p !== document.body) { if (getComputedStyle(p).position === 'fixed') return !p.closest('#toolbar, .modal, #app'); p = p.parentElement; } return false; })();
  return [...document.querySelectorAll('input, textarea, [contenteditable="true"], [contenteditable=""]')].filter(el => __types(el) && el.offsetWidth > 20 && el.offsetHeight > 10 && getComputedStyle(el).visibility !== 'hidden' && +getComputedStyle(el).opacity > 0.05 && !el.closest('.cm-editor') && inside(el))
    .map(el => { if (!el.__kb) el.__kb = window.__kbn = (window.__kbn || 0) + 1; el.setAttribute('data-kb', el.__kb); return { n: el.__kb, type: el.type, name: (el.getAttribute('aria-label') || el.placeholder || el.name || (el.labels && el.labels[0] && el.labels[0].innerText) || el.className || el.tagName).replace(/\s+/g, ' ').slice(0, 40) }; });
});

async function tapFields(page, id, where, told, bad) {
  for (const f of await fields(page)) for (const back of [false, true]) {
    const key = (walks ? '' : where) + '|' + f.name + '|' + back;
    if (told.has(key) || told.size > 60 + 10 * walks) continue;
    told.add(key);
    // once with a finger, once by the widget itself, as after a tap on a button
    const at = await page.evaluate(async ([n, back]) => {
      const el = document.querySelector('[data-kb="' + n + '"]');
      if (!el) return null;
      window.__back = back; window.__tap = back; __phone.moved = 0;
      if (el.tagName === 'TEXTAREA') { el.value = 'one\ntwo\nthree\nfour\nfive\nsix\nseven\neight\nnine\nten\neleven\ntwelve\nthirteen\nend'; el.setSelectionRange(el.value.length, el.value.length); el.scrollTop = el.scrollHeight; }
      el.scrollIntoView({ block: 'end' });
      await new Promise(d => setTimeout(d, 60));
      const before = __seen(el), r = el.getBoundingClientRect(), l = __line(el);
      if (before.px < 10 || before.over || document.activeElement === el) return null;   // (nobody could tap it)
      window.__was = __panel(el);
      if (back) el.focus();
      return [r.left + Math.min(r.width - 4, 60), Math.max(l.top + 4, Math.min(l.bottom - 4, (l.top + l.bottom) / 2))];
    }, [f.n, back]).catch(() => null);
    if (!at) continue;
    if (!back) await page.touchscreen.tap(at[0], at[1]).catch(() => {});
    const r = await page.evaluate(async n => {
      const el = document.querySelector('[data-kb="' + n + '"]'), nap = d => new Promise(r => setTimeout(r, d));
      await nap(900);
      if (!el || document.activeElement !== el) { __keyboardDown(); await nap(400); return null; }
      const s = __seen(el), typing = __panel(el), was = window.__was, moved = __phone.moved;
      __keyboardDown();
      for (let i = 0; i < 100 && __phone.up; i++) await nap(20);   // (on a busy computer the keyboard itself takes longer to go)
      await nap(500);
      return { s, typing, was, moved, after: el.isConnected && was ? __panel(el) : null, left: __phone.top };
    }, f.n).catch(() => null);
    if (!r) continue;
    let first = true;
    const s = r.s, say = x => { if (first) bad.taps = (bad.taps || 0) + 1; first = false; bad.push(id + ' ' + (where ? '(' + where + ') ' : '') + '"' + f.name + '"' + (back ? ', focus given by the widget' : '') + ': ' + x); };
    if (s.px < Math.min(s.of, 34) * 0.8 || s.over) say(s.px + ' of ' + s.of + ' px to be seen' + (s.over ? ', something lies over it' : '') + ' (at ' + s.top + ', seen ' + s.band.join(' to ') + ')');
    if (r.moved && f.type !== 'date' && f.type !== 'time') say('the page was moved by ' + r.moved + ' px');
    if (r.was && r.was.close && !r.typing.close) say('its panel can\u2019t be closed while typing (\u00d7 at ' + r.typing.x + ')');
    if (r.left) say('the page stays ' + r.left + ' px too high');
    if (r.after && !r.after.close) say('its panel can\u2019t be closed afterwards (\u00d7 at ' + r.after.x + ')');
    if (r.after && (r.after.height < r.was.height - CLOCK - 12 || Math.abs(r.after.top - r.was.top) > 4)) say('its panel was ' + r.was.height + ' px high at ' + r.was.top + ', afterwards ' + r.after.height + ' at ' + r.after.top);
  }
}
const press = (page, i) => page.evaluate(i => {
  const wants = /\b(add|new|edit|note|notes|search|find|name|rename|settings|create|write|log|enter|plan|import|custom|join|guess|title|about)\b|^\+|✎|🔍/i;
  const list = [...document.querySelectorAll('.cade-panel button, .cade-solo-panel button, [data-cade-full] button')].filter(b => b.offsetHeight && !b.disabled && !b.closest('.cade-panel-head') && wants.test((b.getAttribute('aria-label') || b.title || '') + ' ' + b.innerText));
  if (!list[i]) return '';
  const name = (list[i].innerText || list[i].getAttribute('aria-label') || list[i].title).replace(/\s+/g, ' ').trim().slice(0, 24) || 'button';
  list[i].click();
  return name;
}, i);

// any button of the widget: the next one of a fixed sequence, so that a walk can be repeated
const step = (page, r) => page.evaluate(r => {
  const box = document.querySelector('.ck-shade .ck-sheet') || document;
  const list = [...box.querySelectorAll('.cade-panel button, .cade-panel [role="tab"], .cade-panel [role="button"], .ck-sheet button')].filter(b => b.offsetHeight && !b.disabled && !b.closest('.cade-panel-head') && !/delete|remove|close|cancel|download|share|copy|export|print|start over|reset|link/i.test((b.getAttribute('aria-label') || '') + ' ' + (b.innerText || '') + ' ' + (b.title || '')));
  if (!list.length) return '';
  const b = list[Math.floor(r * list.length)];
  b.click();
  return (b.innerText || b.getAttribute('aria-label') || b.title).replace(/\s+/g, ' ').trim().slice(0, 20) || 'button';
}, r);

// Forms further in than the first buttons lead: what to press one after the other
// ("a > b": both, as often as there is an a; the character is made step by step).
const WAYS = {
  dnd: [   // (each way starts anew, with nothing kept)
    ['[data-tab="notes"]', '[data-na="camp"]'],
    ['[data-tab="notes"]', '[data-na="camp"]', '.ck-sheet .ck-b.go', '[data-na="add"]', '.ck-menu button'],
    ['[data-tab="dm"]', '[data-fa="addp"]'],
    ['[data-tab="dm"]', '[data-fa="addm"]'],
    ['[data-tab="chars"]', '[data-ca="new"]', '.dn-pk > [data-mk="next"]', '[data-ca="hp"]'],
    ['[data-tab="chars"]', '[data-ca="new"]', '.dn-pk > [data-mk="next"]', '[data-ca="more"]', '.ck-menu button'],
  ],
};
const pressAt = (page, way) => page.evaluate(async way => {
  const [pick, next] = way.split(' > '), find = x => [...document.querySelectorAll(x)].find(b => b.offsetHeight && !b.disabled), nap = d => new Promise(r => setTimeout(r, d));
  let b = null;
  for (let i = 0; i < 20 && !b; i++) { b = find(next || pick); if (!b) await nap(150); }
  if (!b) return false;
  if (!next) { b.click(); return true; }
  for (let i = 0; i < 60 && find(next); i++) {
    const step = find(next).closest('.cade-panel').innerText.slice(0, 200);
    find(next).click();
    await nap(120);
    if (!find(next) || find(next).closest('.cade-panel').innerText.slice(0, 200) !== step) continue;
    // (something has to be chosen first)
    const all = [...document.querySelectorAll('.dn-mkb [aria-pressed="false"]')].filter(x => x.offsetHeight), list = document.querySelectorAll(pick), on = document.querySelector(pick + '[aria-pressed="true"]');
    (list.length && !on ? list[0] : all.filter(x => !list.length || !x.matches(pick))[0] || all[i % (all.length || 1)] || document.body).click();
    await nap(80);
  }
  return !find(next);
}, way);

async function widget(context, url, m) {
  const bad = [], told = new Set(), page = await context.newPage(), cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: CLOCK, topMax: CLOCK, bottom: 34, bottomMax: 34, left: 0, leftMax: 0, right: 0, rightMax: 0 } });
  const start = async () => {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(n => !!document.querySelector('.cm-content') && window.Cade && Cade.commands().some(c => c.name === n), m.name, { timeout: 30000 });
    await page.evaluate(n => Cade.runCommand(n), m.name);
    await page.waitForFunction(() => !!document.querySelector('.cade-panel, [data-cade-full]:not([hidden])'), null, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(700);
  };
  try {
    await start();
    await tapFields(page, m.id, '', told, bad);
    for (let i = 0; i < 6; i++) {
      if (i) await start();
      const name = await press(page, i);
      if (!name) break;
      await page.waitForTimeout(450);
      await tapFields(page, m.id, name, told, bad);
    }
    for (const way of WAYS[m.id] || []) {
      await page.goto(new URL('/nothing', url).href);
      await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
      await start();
      for (const x of way) {
        if (!await pressAt(page, x)) { bad.push(m.id + ': no ' + x + ' after ' + way.slice(0, way.indexOf(x)).join(', ')); break; }
        await page.waitForTimeout(400);
      }
      await tapFields(page, m.id, way[way.length - 1], told, bad);
    }
    for (let w = 0, x = 7; w < walks; w++) {
      await start();
      let way = '';
      for (let i = 0; i < 4; i++) {
        x = (x * 1103515245 + 12345) % 2147483648;
        const name = await step(page, x / 2147483648);
        if (!name) break;
        way += (way ? ' > ' : '') + name;
        await page.waitForTimeout(350);
        await tapFields(page, m.id, way, told, bad);
      }
    }
  } catch (e) { bad.push(m.id + ': ' + String(e.message || e).split('\n')[0]); } finally { await page.close(); }
  return { bad, n: told.size };
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:' + server.address().port + '/txt.html';
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
  const todo = ids.map(id => widgets.find(m => m.id === id)), bad = [];
  let n = 0, wrong = 0;
  const lane = async () => {
    for (let m; (m = todo.shift());) {
      const context = await browser.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', userAgent: IPHONE });
      await context.addInitScript(phone, [H, KEYBOARD, CLOCK]);
      const r = await widget(context, url, m);
      n += r.n; wrong += r.bad.taps || 0;
      r.bad.forEach(b => { bad.push(b); console.error('not ok - ' + b); });
      await context.close();
    }
  };
  try { await Promise.all(Array.from({ length: +process.env.LANES || 6 }, lane)); } finally { await browser.close(); }
  console.log((bad.length ? 'not ok' : 'ok') + ' - ' + (n - wrong) + ' of ' + n + ' times a text field in ' + ids.length + ' widgets was tapped, all stays in sight and in reach');
  if (bad.length) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => server.close());
