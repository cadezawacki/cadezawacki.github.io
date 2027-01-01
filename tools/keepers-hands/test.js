/* Every puzzle and brain teaser of the Keepers, solved by hand: opened on a phone's screen, in a sheet as the game
 * shows it, and done with real presses (hands.js). Run with Playwright and Chromium installed:
 *
 *   node tools/keepers-hands/test.js                     with a finger, dragging and tapping
 *   node tools/keepers-hands/test.js tap                 by taps alone
 *   node tools/keepers-hands/test.js mouse nutshell      one story, with a mouse (several: name them all)
 *   … only=paper,develop   just these    w=320 h=568   another size of screen    pics=<folder>   what went wrong, drawn
 *
 * Set CHROMIUM to use an existing Chromium binary. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const hands = require('./hands.js');

const dir = path.resolve(__dirname, '../../txt/widgets/keepers');
const args = process.argv.slice(2);
const opt = (k, d) => { const x = args.find(a => a.startsWith(k + '=')); return x ? x.slice(k.length + 1) : d; };
const touch = !args.includes('mouse'), way = args.includes('tap') ? 'tap' : 'drag';
const size = { width: +opt('w', 390), height: +opt('h', 844) }, only = opt('only', '').split(',').filter(Boolean), pics = opt('pics', '');
const read = f => fs.readFileSync(path.join(dir, f), 'utf8');
const storyFile = id => id === 'ambry' ? 'keepers-story.js' : 'keepers-story-' + id + '.js';
const every = fs.readdirSync(dir).map(f => (/^keepers-story(?:-(\w+))?\.js$/.exec(f) || [])).filter(m => m[0]).map(m => m[1] || 'ambry');
const named = args.filter(a => !/=|^(tap|mouse)$/.test(a)), stories = named.length ? named : every;
const riddles = require(path.join(dir, 'keepers-riddles.js'));

// a word that the players choose themselves, and that is asked for later
const WORD = 'marigold', kept = s => s.kept ? JSON.parse(JSON.stringify(s).split('{kept:word}').join(WORD)) : s;
// what there is to solve: { story, id, spec, at: where the page finds it }
function list(story) {
  const out = [], S = require(path.join(dir, storyFile(story))), P = S.puzzles || {};
  for (const id in P) {
    const z = P[id];
    if (z.spec) out.push({ id, spec: z.spec, at: ['puzzle', id] });
    (z.specs || []).forEach((x, i) => { if (x.spec) out.push({ id: id + '.' + i, spec: x.spec, at: ['puzzle', id, i] }); });
  }
  (riddles.of(story) || []).forEach((r, i) => out.push({ id: '? ' + r.id, spec: r.spec, at: ['riddle', i] }));
  (S.riddles || []).forEach((r, i) => out.push({ id: '? ' + r.id, spec: r.spec, at: ['own', i] }));
  return out.map(x => Object.assign({ story }, x, { spec: kept(x.spec) })).filter(x => !only.length || only.some(o => x.id === o || x.id.startsWith(o + '.') || x.id === '? ' + o));
}
// some can't be finished as they stand, and say so: a picture with a piece missing, a clock to be set to any hour, any word one likes
const waits = s => s.kind === 'jigsaw' && s.missing != null && !s.havePiece ? /One piece is missing/ : (s.kind === 'clock' || s.kind === 'keys') && s.answer == null ? /^/ : null;

async function solveAll(browser, jobs, tell) {
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch, reducedMotion: 'no-preference' });
  const page = await context.newPage(), errors = [], loaded = {};
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const fresh = async () => {
    await page.setContent('<!doctype html><html data-theme="light"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><style>' +
      ['keepers.css', 'keepers-mini.css', 'keepers-games.css'].map(read).join('') +
      'body{margin:0}</style><div class="kp kp-game"><div class="kp-sheet-wrap is-puzzle is-in"><div class="kp-sheet"><div class="kp-sheet-head"><div class="kp-sheet-t"><span class="kp-micro">Puzzle</span><b>&nbsp;</b></div></div>' +
      '<div class="kp-sheet-body"><div class="kp-pz"><div class="kp-pz-host" id="x"></div><div class="kp-pz-notes"><textarea class="kp-input" rows="3"></textarea></div></div></div></div></div></div>');
    for (const f of ['keepers-games.js', 'keepers-mini.js', 'keepers-scene.js', 'keepers-art.js', 'keepers-riddles.js']) await page.addScriptTag({ content: read(f) });
  };
  await fresh();
  const H = await hands(page, { touch, way });
  for (const j of jobs) {
    if (!loaded[j.story]) {
      for (const f of ['keepers-art-' + j.story + '.js', storyFile(j.story)]) if (fs.existsSync(path.join(dir, f))) await page.addScriptTag({ content: read(f) });
      loaded[j.story] = true;
    }
    const t0 = Date.now(), notes = [];
    await page.evaluate(([story, at, word]) => {
      if (window.ctl) window.ctl.destroy();
      const el = document.getElementById('x'), own = window.__KeepersStories[story], z = at[0] === 'riddle' ? window.__KeepersRiddles.of(story)[at[1]] : at[0] === 'own' ? own.riddles[at[1]] : own.puzzles[at[1]];
      el.innerHTML = ''; el.closest('.kp-sheet-body').scrollTop = 0; window.told = 0; window.missed = 0;
      const Mini = window.__KeepersMini; let spec = at.length > 2 ? z.specs[at[2]].spec : z.spec; if (spec.kept) spec = JSON.parse(JSON.stringify(spec).split('{kept:word}').join(word));
      window.ctl = Mini.open(el, spec.layout ? Object.assign({}, Mini.layouts[spec.layout], spec, { layout: undefined }) : spec, {   // (as keepers.js does)
        solved() { window.told++; }, wrong() { window.missed++; }, change() {}, sfx() {}, note() {}, tune() {}, haptic() {}, soundOn() { return false; }
      });
    }, [j.story, j.at, WORD]);
    await page.waitForTimeout(120);
    // does anything stick out of the sheet? (not a crate that has left its box: it's out of sight; nor what scrolls sideways by itself)
    const wide = () => page.evaluate(() => {
      const b = document.querySelector('.kp-sheet-body'), edge = b.getBoundingClientRect(), own = e => { for (e = e.parentElement; e && e !== b; e = e.parentElement) if (getComputedStyle(e).overflowX !== 'visible') return true; return false; };
      const out = [...b.querySelectorAll('*')].filter(e => !e.classList.contains('is-out')).map(e => [e, e.getBoundingClientRect()]).filter(([e, r]) => r.width && (r.right > edge.right + 1 || r.left < edge.left - 1) && !own(e) && !e.closest('.is-out')).map(([, r]) => Math.max(r.right - edge.right, edge.left - r.left));
      return Math.round(Math.max(0, ...out, document.documentElement.scrollWidth - innerWidth));
    });
    const wide0 = await wide(), wait = waits(j.spec), r = await H.solve(j.spec, wait ? 900 : 2600), now = await page.evaluate(() => ({ told: window.told, missed: window.missed }));
    now.wide = Math.max(wide0, await wide());
    notes.push(...r.notes.filter(n => !(wait && /^it says: /.test(n) && wait.test(n.slice(9)))));
    if (now.missed) notes.push('told wrong ' + now.missed + ' times');
    if (now.wide > 0) notes.push('sticks out of the sheet: ' + now.wide + ' px');
    if (now.told > 1) notes.push('told solved ' + now.told + ' times');
    if (errors.length) notes.push(...errors.splice(0).map(e => 'error: ' + e));
    const ok = wait ? !r.ok && !notes.length : r.ok && now.told === 1;
    if (!ok && pics) { fs.mkdirSync(pics, { recursive: true }); await page.screenshot({ path: path.join(pics, j.story + '-' + j.id.replace(/\W+/g, '-') + '.png') }); }
    tell(j, ok, notes, Date.now() - t0, r.swipes);
  }
  await context.close();
}

(async () => {
  const jobs = stories.flatMap(list), at = { done: 0, bad: 0, noted: 0, swipes: 0 }, t0 = Date.now();
  if (!jobs.length) throw new Error('nothing to solve: ' + args.join(' '));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
  const tell = (j, ok, notes, ms, swipes) => {
    at.done++; at.swipes += swipes; if (!ok) at.bad++; else if (notes.length) at.noted++;
    if (!ok || notes.length || named.length) console.log((ok ? 'solved  ' : 'NOT     ') + j.story + ' · ' + j.id + ' · ' + j.spec.kind + ' · ' + (ms / 1000).toFixed(1) + ' s' + (swipes ? ', ' + swipes + ' swipes' : '') + notes.map(n => '\n           ' + n).join(''));
  };
  // a few pages side by side; each takes the next that nobody has
  const queue = jobs.slice(), pages = Math.min(+opt('pages', 3), jobs.length);
  try { await Promise.all(Array.from({ length: pages }, () => solveAll(browser, { *[Symbol.iterator]() { while (queue.length) yield queue.shift(); } }, tell))); }
  finally { await browser.close(); }
  console.log((touch ? 'by finger, ' : 'with a mouse, ') + (way === 'tap' ? 'taps alone' : 'dragging and tapping') + ', ' + size.width + ' × ' + size.height + ': ' + (at.done - at.bad) + ' of ' + jobs.length + ' solved' +
    (at.noted ? ', ' + at.noted + ' with a remark' : '') + (at.swipes ? ', ' + at.swipes + ' swipes to scroll' : '') + ' · ' + Math.round((Date.now() - t0) / 1000) + ' s');
  if (at.bad || at.done < jobs.length) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
