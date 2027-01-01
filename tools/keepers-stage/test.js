/* The picture of the room (keepers-stage.js) in a browser: leaning in to a thing that has a picture of its own from
 * close to, and all the ways back; the pictures a chapter opens with, where there are any; and in every room of every
 * story, on a phone, on its side and on a desktop, room for a finger on each thing of the story's own, in the picture or
 * in the row at its foot; and the map, room by room as one finds them: no name on it covers another. Run with
 * Playwright and Chromium installed:
 *
 *   node tools/keepers-stage/test.js                 all of it
 *   node tools/keepers-stage/test.js rooms beacon    the rooms of one story (several: name them all)
 *   node tools/keepers-stage/test.js maps beacon     its map (without a name: every story's)
 *
 * Set CHROMIUM to use an existing Chromium binary. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../..'), dir = path.join(root, 'txt/widgets/keepers'), args = process.argv.slice(2);
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (url.includes('/.')) return res.writeHead(404).end();
  fs.readFile(path.join(root, url), (err, b) => err ? res.writeHead(404).end() : res.writeHead(200, { 'Content-Type': types[path.extname(url)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(b));
});
let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); }, eq = (a, b, m) => { n++; assert.deepEqual(a, b, m); };

// a story just begun; list: what the list of pictures is changed to
async function begin(browser, story, o) {
  const context = await browser.newContext(Object.assign({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }, o.context));
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.setDefaultTimeout(15000);
  if (o.list) await page.route('**/keepers/img/index.json', r => { const j = JSON.parse(fs.readFileSync(path.join(root, 'txt/widgets/keepers/img/index.json'), 'utf8')); o.list(j); r.fulfill({ json: j }); });
  await page.addInitScript(() => localStorage.setItem('cade-keepers-prefs', JSON.stringify({ speed: 'instant', music: 0, sfx: 0, full: 'off', practice: 'skip' })));
  await page.goto('http://127.0.0.1:' + server.address().port + '/txt.html', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof _keepersModule === 'function' && window.Cade);
  await page.evaluate(async () => { (await _keepersModule()).open(); });
  await page.click('.kp-cover[data-key="' + story + '"]'); await page.click('.kp-story-go [data-a="go"]');
  await page.waitForSelector('.kp-sv-pic [data-th]'); await page.waitForTimeout(300);
  return { page, context, errors };
}
// what is on the stage: the picture shown (none of the ones on their way out), and what one can do
const now = page => page.evaluate(() => {
  const S = document.querySelector('.kp-stage'), all = q => [...S.querySelectorAll(q)].filter(e => e.offsetWidth), pic = [...S.querySelectorAll('.kp-sv-pic:not(.is-out):not(.is-leant) img')].pop();
  return { near: S.classList.contains('is-near'), pic: pic && pic.getAttribute('src').replace(/^.*\/img\/|\.webp.*$/g, ''), things: [...new Set(all('.kp-sv-pic:last-child [data-th]').map(e => e.getAttribute('data-th')))], ways: all('[data-dir]').length, back: all('[data-sv="back"]').length,
    row: all('.kp-sv-row [data-th], .kp-sv-row [data-npc]').length, more: all('.kp-sv-more').length, bar: (document.querySelector('.kp-dock b') || {}).textContent || '', at: document.activeElement && (document.activeElement.getAttribute('data-th') || document.activeElement.getAttribute('data-sv')) };
});
const until = async (page, test, what) => { for (let i = 0; i < 60; i++) { const s = await now(page); if (test(s)) { n++; return s; } await page.waitForTimeout(80); } assert.fail(what + ': ' + JSON.stringify(await now(page))); };
const still = page => page.waitForFunction(() => document.querySelectorAll('.kp-sv-pic').length === 1);   // the picture before this one is gone
const type = (page, t) => page.evaluate(x => window.__cadeKeepers._current()._submit(x), t);
const lastDone = page => page.evaluate(() => { const e = window.__cadeKeepers._current()._game.events; return e[e.length - 1].text; });

async function lean(browser, o) {
  const { page, context, errors } = await begin(browser, 'nutshell', o), press = q => o.context.hasTouch ? page.tap(q) : page.click(q);
  let s = await now(page);
  ok(!s.near && s.pic === 'nutshell/scenes/workshop-dark' && s.things.includes('model') && s.ways > 0 && !s.back, 'the room: ' + JSON.stringify(s));
  ok(await page.locator('.kp-sv [data-th="model"] .kp-sv-hl svg').count() === 1, 'a glass on the name of what one can lean in to');
  // in
  await press('.kp-sv [data-th="model"]');
  s = await until(page, x => x.near, 'a tap leans in');
  eq(await lastDone(page), 'examine model', 'and looks at it');
  ok(s.pic === 'nutshell/closeups/model-letter' && s.things.includes('envelope') && s.things.includes('m_kitchen') && !s.things.includes('tinydoor') && !s.things.includes('model'), 'what is in it: ' + JSON.stringify(s));
  ok(s.back === 1 && !s.ways && !s.row && !s.more, 'one way out, and nothing in between: ' + JSON.stringify(s));
  await still(page);
  // something in it, taken: the picture follows
  await press('.kp-sv [data-th="envelope"]');
  s = await until(page, x => x.near && x.pic === 'nutshell/closeups/model', 'opened, the letter is gone from the picture');
  await press('.kp-sv [data-th="m_kitchen"]');
  s = await until(page, x => /kitchen/i.test(x.bar), 'a little room: in the bar');
  ok(/nutshell\/things\/m_kitchen\./.test(await page.locator('.kp-dock').innerHTML()), 'with the picture it has of its own');
  // back, by the pill: and what was in it is let go of
  await press('.kp-sv [data-sv="back"]');
  s = await until(page, x => !x.near && x.pic === 'nutshell/scenes/workshop-dark', 'the pill steps back');
  ok(!/kitchen/i.test(s.bar) && s.ways > 0 && !s.back, 'and lets go: ' + JSON.stringify(s));
  // by Escape: first what is in the bar, then back
  await press('.kp-sv [data-th="model"]'); await until(page, x => x.near, 'in again');
  await press('.kp-sv [data-th="m_hall"]'); await until(page, x => /hall/i.test(x.bar), 'the little hall');
  await page.keyboard.press('Escape'); await until(page, x => x.near && !/hall/i.test(x.bar), 'Escape lets go of it');
  await page.keyboard.press('Escape'); await until(page, x => !x.near, 'and again: back');
  // by what is typed
  await type(page, 'examine little kitchen'); await until(page, x => x.near, 'typed: in, to what is in it');
  await type(page, 'examine box of figures'); await until(page, x => !x.near, 'typed: back, for something else in the room');
  // by the keys alone
  await still(page);
  await page.focus('.kp-sv [data-th="model"]'); await page.keyboard.press('Enter');
  await until(page, x => x.near && x.at === 'back', 'Enter leans in, and the way back has the focus');
  await page.keyboard.press('Enter');
  await until(page, x => !x.near && x.at === 'model', 'Enter steps back, and the thing has it again');
  eq(errors, [], 'no errors'); await context.close();
}

async function plates(browser) {
  // a picture for the prologue: it is what the story begins with
  const { page, context, errors } = await begin(browser, 'nutshell', { context: {} });
  const first = await page.evaluate(() => { const l = document.querySelector('.kp-log'), f = l.firstElementChild, i = f.querySelector('img.kp-moment'); return { opening: f.className, w: i && i.offsetWidth, h: i && i.offsetHeight, top: l.scrollTop }; });
  ok(first.opening === 'kp-m kp-opening' && first.w > 200 && Math.abs(first.w / first.h - 1.5) < 0.03 && first.top === 0, 'the prologue’s picture, whole, at the top: ' + JSON.stringify(first));
  eq(errors, [], 'no errors'); await context.close();
  // one that is on the list and won't load: the words alone
  const b = await begin(browser, 'nutshell', { context: {}, list: j => { j.files['nutshell/moments/chapter-0'] = 'nutshell/moments/not-there.webp?abcdef01'; } });
  await b.page.waitForFunction(() => !document.querySelector('.kp-log img.kp-moment')); n++;
  await b.context.close();
}

// every room of a story, as it is when the story begins: what of its own a finger can't get at
async function rooms(browser, story, size) {
  const { page, context, errors } = await begin(browser, story, { context: size }), S = require(path.join(dir, story === 'ambry' ? 'keepers-story.js' : 'keepers-story-' + story + '.js')), miss = [];
  const go = room => page.evaluate(r => { const G = window.__cadeKeepers._current(), p = G._game.state.p[G._sess.role || 'A']; if (r) { p.room = r; p.talking = null; } G._stage().clear(); G._stage().render(); }, room);
  await page.addStyleTag({ content: '.kp-toasts, .kp-turned-t, .lib-toast { display: none !important; } .kp *, .kp *::before, .kp *::after { animation: none !important; transition: none !important; }' });
  for (const room of Object.keys(S.rooms)) {
    await go(room);
    await page.waitForFunction(() => document.querySelectorAll('.kp-sv-pic').length === 1 && [...document.querySelectorAll('.kp-sv-img')].every(i => i.complete));
    (await page.evaluate(() => {
      const G = window.__cadeKeepers._current()._game.story, V = document.querySelector('.kp-sv').getBoundingClientRect(), row = document.querySelector('.kp-sv-row'), out = [];
      const wide = document.querySelector('.kp-sv-pic').offsetWidth - V.width > 8;   // the picture can be moved
      document.querySelectorAll('.kp-sv-pic .kp-sv-h').forEach(e => {
        const id = e.getAttribute('data-th'), it = G.items[id] || (G.features || {})[id] || { w: 1 }, b = e.getBoundingClientRect(); let free = 0, all = 0;
        if (it.w || row.querySelector('[data-th="' + id + '"]')) return;
        if (wide && (b.left < V.left + 20 || b.right > V.right - 20)) return;
        for (let x = b.left + 2; x < b.right; x += 4) for (let y = b.top + 2; y < b.bottom; y += 4) { all++; const h = document.elementFromPoint(x, y); if (h && (h === e || e.contains(h))) free++; }
        if (free < Math.min(18, all * .4)) out.push(id + ' (' + free + ' of ' + all + ')');
      });
      return out;
    })).forEach(x => miss.push(room + ': ' + x));
    n++;
  }
  eq(miss, [], story + ', ' + size.viewport.width + ' wide: nothing is out of reach'); eq(errors, [], story + ': no errors'); await context.close();
}

// the map of a story while its rooms are found, one after the other: the names of rooms and areas, side by side. Where
// each player has places of their own, each one's map; and, where all of it is everybody's in the end, that map too
async function map(browser, story) {
  const { page, context, errors } = await begin(browser, story, { context: { viewport: { width: 1280, height: 860 } } }), bad = [];
  const turns = await page.evaluate(() => { const g = window.__cadeKeepers._current()._game, L = g.state.lanes || ['A']; return L.map(x => [x, false]).concat(g.story.open != null ? [[L[0], true]] : []); });
  for (const [x, whole] of turns) {
    if (turns.length > 1 && !(await page.$('.kp-seat.is-on[data-seat="' + x + '"]'))) { await page.click('.kp-seat[data-seat="' + x + '"]'); await page.waitForSelector('.kp-seat.is-on[data-seat="' + x + '"]'); }
    const ids = await page.evaluate(([x, whole]) => {
      const g = window.__cadeKeepers._current()._game, R = g.story.rooms;
      if (whole) g.state.ch = g.story.open;
      return Object.keys(R).filter(r => R[r].pos && !g.state.p[x].seen[r] && (whole || !R[r].of || [].concat(R[r].of).includes(x)));
    }, [x, whole]);
    for (let i = -1; i < ids.length; i++) {
      if (i >= 0) await page.evaluate(([x, r]) => { window.__cadeKeepers._current()._game.state.p[x].seen[r] = 1; }, [x, ids[i]]);
      await page.click('.kp-tabs [data-tab="bag"]'); await page.click('.kp-tabs [data-tab="map"]');
      (await page.evaluate(() => {
        const box = e => { const b = e.getBoundingClientRect(); return { t: e.textContent || e.parentNode.textContent, l: b.left, r: b.right, o: b.top, u: b.bottom }; }, out = [];
        const areas = [...document.querySelectorAll('.kp-map-area')].map(box), rooms = [...document.querySelectorAll('.kp-mr > rect')].map(box), M = box(document.querySelector('.kp-map'));
        const hit = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.u, b.u) - Math.max(a.o, b.o) > 1;
        rooms.forEach((a, k) => rooms.slice(k + 1).forEach(b => { if (hit(a, b)) out.push(a.t + ' on ' + b.t); }));
        areas.forEach((a, k) => { areas.slice(k + 1).concat(rooms).forEach(b => { if (hit(a, b)) out.push(a.t + ' on ' + b.t); }); if (a.l < M.l - 1 || a.r > M.r + 1 || a.o < M.o - 1) out.push(a.t + ' off the map'); });
        if (!areas.length || !rooms.length) out.push('nothing on it');
        if (!document.querySelector('.kp-mr.is-me')) out.push('you aren’t on it');
        return out;
      })).forEach(q => bad.push((turns.length > 1 ? x + (whole ? ', all of it' : '') + ': ' : '') + (i + 1) + ' found: ' + q));
      n++;
    }
    if (process.env.SHOTS) await (await page.$('.kp-map')).screenshot({ path: path.join(process.env.SHOTS, 'map-' + story + (turns.length > 1 ? '-' + x + (whole ? '-all' : '') : '') + '.png') });
  }
  eq(bad, [], story + ': no name on the map covers another'); eq(errors, [], story + ': no errors'); await context.close();
}
const PHONE = { isMobile: true, hasTouch: true }, SIZES = [Object.assign({ viewport: { width: 390, height: 844 } }, PHONE), Object.assign({ viewport: { width: 844, height: 390 } }, PHONE), { viewport: { width: 1280, height: 860 } }];

server.listen(0, '127.0.0.1', async () => {
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  try {
    const what = args[0] === 'rooms' || args[0] === 'maps' ? args[0] : '', named = args.filter(a => a !== 'rooms' && a !== 'maps'), every = fs.readdirSync(dir).map(f => /^keepers-story(?:-(\w+))?\.js$/.exec(f)).filter(Boolean).map(m => m[1] || 'ambry');
    if (!args.length) await Promise.all([lean(browser, { context: PHONE }), lean(browser, { context: { viewport: { width: 1280, height: 860 }, reducedMotion: 'reduce' } }), plates(browser)]);
    const jobs = [].concat(...(named.length ? named : every).map(s => (what === 'maps' ? [] : SIZES.map(z => () => rooms(browser, s, z))).concat(what === 'rooms' ? [] : () => map(browser, s))));
    await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) await jobs.shift()(); }));
    console.log('keepers-stage: ok — ' + n + ' checks');
  } catch (e) { console.error(e); process.exitCode = 1; }
  await browser.close(); server.close();
});
