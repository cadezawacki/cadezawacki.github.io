/* Checks for AI Hub: the manifest entry, registration without side effects,
 * and the pure helpers (list items → tasks, cost, links in a note, stored
 * data after a reload). The effort rules live in ai-core.js and are checked
 * by txt/widgets/ai/ai.test.js.
 * Not loaded by the app. Run: node txt/widgets/aihub/aihub.test.js */
'use strict';
var assert = require('assert');
var fs = require('fs'), path = require('path');

var PROPOSED = {
  id: 'aihub', type: 'widget', name: 'AI Hub',
  description: 'A workspace for your AI models: many chats, agents with their own model and effort level, a task queue with dependencies and links, and a live monitor of every run, its tokens and cost. Uses the AI widget’s services and keys',
  icon: '🧭',
  tags: 'ai hub,ai,hub,agents,agent,tasks,task queue,monitor,effort,reasoning effort,thinking,extended thinking,chat,llm,claude,anthropic,openai,gemini,ollama,openrouter,links,bookmarks,cost,usage,tokens,dashboard,prompt,workflow',
  entry: 'widgets/aihub/aihub.js', css: 'widgets/aihub/aihub.css',
  precache: ['widgets/ai/ai-core.js', 'widgets/ai/ai-service.js', 'widgets/ai/ai-scores.js']
};
var tests = [];
function test(n, f) { tests.push([n, f]); }

function loadWidget() {
  var reg = null, css = [], timers = 0, listens = 0;
  var fake = {
    Cade: {
      loadCSS: function (c) { css.push(c); }, baseURL: function () { return './txt/widgets/aihub/'; },
      registerWidget: function (o) { reg = o; }, escapeHtml: String
    },
    document: { addEventListener: function () { listens++; }, removeEventListener: function () {}, getElementById: function () { return null; } }
  };
  var st = function () { timers++; };
  new Function('window', 'module', 'document', 'setTimeout', 'setInterval', fs.readFileSync(path.join(__dirname, 'aihub.js'), 'utf8'))(fake, undefined, fake.document, st, st);
  return { reg: reg, css: css, timers: timers, listens: listens, Cade: fake.Cade };
}

test('manifest: txt/manifest.json has the entry, and its files exist', function () {
  var mods = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'manifest.json'), 'utf8')).modules;
  var m = mods.filter(function (x) { return x.id === 'aihub'; })[0];
  assert.ok(m, 'aihub is in the manifest');
  Object.keys(PROPOSED).forEach(function (k) { assert.deepStrictEqual(m[k], PROPOSED[k], 'manifest "aihub".' + k); });
  [PROPOSED.entry, PROPOSED.css].concat(PROPOSED.precache).forEach(function (f) { assert.ok(fs.existsSync(path.join(__dirname, '..', '..', f)), f + ' exists'); });
  var icons = mods.filter(function (x) { return x.id !== 'aihub'; }).map(function (x) { return x.icon; });
  assert.ok(icons.indexOf(PROPOSED.icon) < 0, 'icon not taken');
  assert.ok(mods.some(function (x) { return x.id === 'ai'; }), 'the AI widget stays');
});
test('registers as the manifest says; nothing runs at load', function () {
  var w = loadWidget();
  ['name', 'description', 'icon', 'tags'].forEach(function (k) { assert.strictEqual(w.reg[k], PROPOSED[k], k); });
  assert.deepStrictEqual(w.css, ['aihub.css']);
  assert.strictEqual(w.timers + w.listens, 0, 'no timers or listeners until opened');
  assert.ok(w.Cade.aiHub && typeof w.Cade.aiHub.addTask === 'function', 'Cade.aiHub for other modules');
});
test('the AI widget’s files are loaded from its own folder (shared service, shared keys)', function () {
  var src = fs.readFileSync(path.join(__dirname, 'aihub.js'), 'utf8');
  assert.ok(/BASE \+ '\.\.\/ai\/ai-service\.js'/.test(src));
  assert.ok(!/localStorage|apiKey\s*:/.test(src.replace(/apiKey\)/g, '')), 'keys are never stored by the hub');
});
test('answers → tasks: checklist items first, else list items', function () {
  var T = loadWidget().reg._test;
  assert.deepStrictEqual(T.extractItems('Plan:\n- [ ] Write **intro**\n- [x] Pick a title\n- note\n'), ['Write intro', 'Pick a title']);
  assert.deepStrictEqual(T.extractItems('1. One\n2) Two\n* Three'), ['One', 'Two', 'Three']);
  assert.deepStrictEqual(T.extractItems('<think>- hidden</think>No list here.'), []);
});
test('cost and money', function () {
  var T = loadWidget().reg._test;
  assert.strictEqual(T.costOf({ in: 4, out: 20 }, { prompt: 1e6, output: 5e5 }), 14);
  assert.strictEqual(T.costOf(null, { prompt: 1, output: 1 }), null);
  assert.strictEqual(T.fmtUsd(0), '$0');
  assert.strictEqual(T.fmtUsd(0.00123), '$0.0012');
  assert.strictEqual(T.fmtUsd(1.5), '$1.50');
  assert.strictEqual(T.fmtUsd(null), '');
});
test('links found in a note', function () {
  var T = loadWidget().reg._test;
  assert.deepStrictEqual(T.urlsIn('see https://a.com/x, and (http://b.org/y) https://a.com/x.'), ['https://a.com/x', 'http://b.org/y']);
});
test('stored data: runs cut short by a reload go back to the list', function () {
  var T = loadWidget().reg._test;
  var d = T.normData({ tasks: [{ id: 'a', status: 'running', links: [] }, { id: 'b', status: 'done', links: [] }], sessions: [{ id: 's', msgs: [{ role: 'user', content: 'x' }, { role: 'assistant', pending: true }] }] });
  assert.strictEqual(d.tasks[0].status, 'todo');
  assert.strictEqual(d.tasks[1].status, 'done');
  assert.strictEqual(d.sessions[0].msgs.length, 1);
  assert.ok(d.agents.length >= 1 && d.settings.concurrency >= 1);
  assert.ok(T.normData(null).agents.some(function (a) { return a.effort === 'high'; }), 'a default agent thinks harder');
});

var ok = 0;
tests.forEach(function (t) {
  try { t[1](); ok++; } catch (e) { console.error('✗ ' + t[0] + '\n  ' + (e && e.stack || e)); process.exitCode = 1; }
});
console.log('aihub: ' + ok + ' passed' + (ok < tests.length ? ', ' + (tests.length - ok) + ' failed' : ''));
