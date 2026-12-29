/* Run with Playwright and Chromium installed: node tools/keyboard/test.js [all | <widget id>,<widget id>…] [walks]
 * Set CHROMIUM to use an existing Chromium binary.
 * An iPhone's keyboard doesn't make the page smaller: it covers the lower part, and the phone moves the picture
 * so far up that the field that was tapped can be seen; when the page then takes less room, it may put the picture
 * back. Here such a keyboard is played, both ways: every text field a widget shows (at the start, and behind its
 * Add, New, Edit, Search … buttons) is tapped where it is hardest, at the lower edge, and a moment later what is
 * typed there (in a long text: its last line) has to be in the part of the screen that is left.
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
const W = 390, H = 844, KEYBOARD = 380;   // (the keyboard, the bar above it, and Safari's own bar)

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (url === '/sw.js' || url.includes('/.')) return res.writeHead(404).end();
  fs.readFile(path.join(root, url), (err, bytes) => {
    if (err) return res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': types[path.extname(url)] || 'application/octet-stream' }).end(bytes);
  });
});

// the phone: its visible part, and a keyboard that comes with a text field
function phone([H, KEYBOARD]) {
  const vv = new EventTarget(), s = { top: 0, h: H };
  Object.defineProperties(vv, { width: { get: () => innerWidth }, height: { get: () => s.h }, offsetTop: { get: () => s.top }, pageTop: { get: () => s.top }, offsetLeft: { value: 0 }, pageLeft: { value: 0 }, scale: { value: 1 } });
  Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => vv });
  const types = /^(text|search|number|tel|url|email|password|date|time|)$/;
  window.__types = el => !!el && !el.disabled && !el.readOnly && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && types.test(el.getAttribute('type') || '')) || el.isContentEditable) && el.getAttribute('inputmode') !== 'none';
  let t = 0;
  const told = () => { vv.dispatchEvent(new Event('scroll')); vv.dispatchEvent(new Event('resize')); };
  // where the typing goes on: the field, or the line of a text (14 short lines, see tapFields)
  window.__line = el => {
    const r = el.getBoundingClientRect();
    if (el.tagName !== 'TEXTAREA') return { top: r.top, bottom: r.bottom };
    const cs = getComputedStyle(el), h = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2;
    const top = r.top + parseFloat(cs.borderTopWidth) + parseFloat(cs.paddingTop) - el.scrollTop + h * (el.value.slice(0, el.selectionStart).split('\n').length - 1);
    return { top, bottom: top + h };
  };
  window.__back = false;
  document.addEventListener('focusin', () => {
    clearTimeout(t);
    t = setTimeout(() => {
      const el = document.activeElement;
      if (!__types(el)) return;
      const r = __line(el), left = H - KEYBOARD, up = s.h < H;
      s.h = left;
      if (r.bottom > s.top + left - 12 || r.top < s.top) s.top = Math.round(Math.max(0, Math.min(KEYBOARD, (r.top + r.bottom) / 2 - left / 2)));
      if (!up || s.top) told();
      if (__back && s.top) t = setTimeout(() => { s.top = 0; vv.dispatchEvent(new Event('scroll')); }, 250);
    }, 60);
  });
  document.addEventListener('focusout', () => setTimeout(() => { if (s.h < H && !__types(document.activeElement)) { s.h = H; s.top = 0; told(); } }, 120));
  window.__keyboardDown = () => { if (document.activeElement) document.activeElement.blur(); clearTimeout(t); s.h = H; s.top = 0; told(); };
  // the part of an element that is really on the screen: [top, bottom], and whether something lies over it
  window.__seen = el => {
    const r = el.getBoundingClientRect(), l = __line(el);
    let a = Math.max(l.top, s.top), b = Math.min(l.bottom, s.top + s.h);
    for (let p = el.tagName === 'TEXTAREA' ? el : el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.overflowY !== 'visible' && p !== document.body) { const q = p.getBoundingClientRect(); a = Math.max(a, q.top); b = Math.min(b, q.bottom); }
      if (cs.position === 'fixed') break;
    }
    const x = r.left + Math.min(r.width / 2, 60), at = b > a ? document.elementFromPoint(x, (a + b) / 2) : null;
    return { px: Math.round(Math.max(0, b - a)), of: Math.round(l.bottom - l.top), over: !!at && at !== el && !el.contains(at) && !at.contains(el), top: Math.round(l.top), band: [s.top, s.top + s.h] };
  };
}

// every text field on the page that belongs to a widget; marked, so that it can be found again
const fields = page => page.evaluate(() => {
  const inside = el => el.closest('.cade-panel, [data-cade-full], .cade-solo-panel') || (() => { let p = el; while (p && p !== document.body) { if (getComputedStyle(p).position === 'fixed') return !p.closest('#toolbar, .modal, #app'); p = p.parentElement; } return false; })();
  return [...document.querySelectorAll('input, textarea, [contenteditable="true"], [contenteditable=""]')].filter(el => __types(el) && el.offsetWidth > 20 && el.offsetHeight > 10 && getComputedStyle(el).visibility !== 'hidden' && +getComputedStyle(el).opacity > 0.05 && !el.closest('.cm-editor') && inside(el))
    .map(el => { if (!el.__kb) el.__kb = window.__kbn = (window.__kbn || 0) + 1; el.setAttribute('data-kb', el.__kb); return { n: el.__kb, name: (el.getAttribute('aria-label') || el.placeholder || el.name || (el.labels && el.labels[0] && el.labels[0].innerText) || el.className || el.tagName).replace(/\s+/g, ' ').slice(0, 40) }; });
});

async function tapFields(page, id, where, told, bad) {
  for (const f of await fields(page)) for (const back of [false, true]) {
    const key = (walks ? '' : where) + '|' + f.name + '|' + back;
    if (told.has(key) || told.size > 60 + 10 * walks) continue;
    told.add(key);
    const r = await page.evaluate(async ([n, back]) => {
      const el = document.querySelector('[data-kb="' + n + '"]');
      if (!el) return null;
      window.__back = back;
      if (el.tagName === 'TEXTAREA') { el.value = 'one\ntwo\nthree\nfour\nfive\nsix\nseven\neight\nnine\nten\neleven\ntwelve\nthirteen\nend'; el.setSelectionRange(el.value.length, el.value.length); el.scrollTop = el.scrollHeight; }
      el.scrollIntoView({ block: 'end' });
      await new Promise(d => setTimeout(d, 60));
      const before = __seen(el);
      if (before.px < 10 || before.over) return null;   // (nobody could tap it)
      el.focus({ preventScroll: true });
      await new Promise(d => setTimeout(d, 900));
      if (document.activeElement !== el) { __keyboardDown(); return null; }
      const s = __seen(el);
      __keyboardDown();
      await new Promise(d => setTimeout(d, 250));
      return s;
    }, [f.n, back]).catch(() => null);
    if (r && (r.px < Math.min(r.of, 34) * 0.8 || r.over)) bad.push(id + ' ' + (where ? '(' + where + ') ' : '') + '"' + f.name + '"' + (back ? ', picture put back' : '') + ': ' + r.px + ' of ' + r.of + ' px to be seen' + (r.over ? ', something lies over it' : '') + ' ' + JSON.stringify([r.top, r.band]));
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
  const bad = [], told = new Set(), page = await context.newPage();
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
  let n = 0;
  const lane = async () => {
    for (let m; (m = todo.shift());) {
      const context = await browser.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
      await context.addInitScript(phone, [H, KEYBOARD]);
      const r = await widget(context, url, m);
      n += r.n;
      r.bad.forEach(b => { bad.push(b); console.error('not ok - ' + b); });
      await context.close();
    }
  };
  try { await Promise.all(Array.from({ length: +process.env.LANES || 6 }, lane)); } finally { await browser.close(); }
  console.log((bad.length ? 'not ok' : 'ok') + ' - ' + (n - bad.length) + ' of ' + n + ' times a text field in ' + ids.length + ' widgets was tapped, it can be seen above the keyboard');
  if (bad.length) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => server.close());
