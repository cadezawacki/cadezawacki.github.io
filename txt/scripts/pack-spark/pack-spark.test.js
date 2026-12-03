/* Tests for the Sparkcharts Pack: delimiter inference, every chart style on a
 * range of series (no NaN, sane widths), and the three palette scripts run
 * the way the palette runs them. Not loaded by the app.
 * Run: node txt/scripts/pack-spark/pack-spark.test.js */
'use strict';
var assert = require('assert');
var fs = require('fs'), path = require('path'), vm = require('vm');
var passed = 0;
function test(name, fn) { try { fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; } }

var sources = [], toasts = [];
var store = {};
var win = {
  Cade: { registerScript: function (s) { sources.push(s); } },
  showToast: function (m, t) { toasts.push([m, t]); },
  localStorage: { getItem: function (k) { return k in store ? store[k] : null; }, setItem: function (k, v) { store[k] = String(v); } }
};
win.window = win;
var sandbox = { window: win, localStorage: win.localStorage, navigator: {}, console: console };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'pack-spark.js'), 'utf8'), sandbox);
var S = win.__CADE_SPARK__;

test('delimiter inference', function () {
  var cases = [
    ['1, 2, 3, 4', [1, 2, 3, 4], 'comma'],
    ['1 2 3 4', [1, 2, 3, 4], 'space'],
    ['1\n2\n3', [1, 2, 3], 'one per line'],
    ['1\t2\t3', [1, 2, 3], 'tab'],
    ['1;2;3', [1, 2, 3], 'semicolon'],
    ['1 | 2 | 3', [1, 2, 3], 'pipe'],
    ['1,5; 2,25; 3', [1.5, 2.25, 3], 'semicolon'],
    ['1,234 5,678 9', [1234, 5678, 9], 'space'],
    ['[3, -1, 4.5]', [3, -1, 4.5], 'comma'],
    ['$10, $20, 30%', [10, 20, 30], 'comma'],
    ['1.2k 3M -4', [1200, 3000000, -4], 'space'],
    ['1, 2, 3\n4, 5', [1, 2, 3, 4, 5], 'mixed separators'],
    ['temps were 12 then 15 and later 9', [12, 15, 9], 'numbers found in text'],
    ['−3 4', [-3, 4], 'space']
  ];
  cases.forEach(function (c) {
    var p = S.parse(c[0]);
    assert.deepStrictEqual(Array.from(p.values), c[1], c[0]);
    assert.strictEqual(p.delim, c[2], c[0] + ' delim');
  });
});

test('labelled lines', function () {
  var p = S.parse('Mon: 12\nTue: 7\nWed 3,500\nThu = -2');
  assert.deepStrictEqual(Array.from(p.values), [12, 7, 3500, -2]);
  assert.deepStrictEqual(Array.from(p.labels), ['Mon', 'Tue', 'Wed', 'Thu']);
  var q = S.parse('2024-01 5\n2024-02 8');
  assert.deepStrictEqual(Array.from(q.labels), ['2024-01', '2024-02']);
  assert.strictEqual(S.parse('1 2\n3 4').labels, null, 'two numbers per line is not labelled');
});

var SERIES = {
  rising: [1, 2, 3, 4, 5, 6, 7, 8],
  mixed: [3, -2, 7, 0, -5, 9, 4, -1, 6],
  flat: [5, 5, 5, 5],
  single: [42],
  long: Array.from({ length: 300 }, function (_, i) { return Math.sin(i / 10) * 50 + i / 3; }),
  big: [1200000, 3400000, 900000, 5100000],
  tiny: [0.01, 0.03, 0.02, 0.05]
};
test('every style renders every series', function () {
  assert.ok(S.STYLES.length >= 40, 'wide catalogue (' + S.STYLES.length + ')');
  var ids = {};
  S.STYLES.forEach(function (st) {
    assert.ok(!ids[st.id], 'duplicate id ' + st.id); ids[st.id] = 1;
    Object.keys(SERIES).forEach(function (k) {
      [{}, { annotate: true, zero: true, width: 12, height: 3 }, { width: 60, height: 8 }].forEach(function (o) {
        var out = S.render(st.id, SERIES[k], o);
        assert.ok(typeof out === 'string' && out.trim().length, st.id + ' / ' + k + ' empty');
        assert.ok(!/NaN|undefined|Infinity/.test(out), st.id + ' / ' + k + ': ' + out);
      });
    });
  });
});

test('width caps one-line sparklines', function () {
  ['blocks', 'shades', 'ascii', 'digits', 'circles', 'winloss'].forEach(function (id) {
    var out = S.render(id, SERIES.long, { width: 24 });
    assert.strictEqual(Array.from(out).length, 24, id);
  });
  assert.strictEqual(Array.from(S.render('braille-line', SERIES.long, { width: 20 })).length, 20);
});

test('known shapes', function () {
  assert.strictEqual(S.render('blocks', [1, 2, 3, 4, 5, 6, 7, 8]), '▁▂▃▄▅▆▇█');
  assert.strictEqual(S.render('updown', [1, 3, 2, 2]), '▲▼▬');
  assert.strictEqual(S.render('winloss', [1, -1, 0]), '▀▄─');
  assert.strictEqual(S.render('digits', [0, 9]), '09');
  var cols = S.render('columns', [0, 4, 8], { height: 2 }).split('\n');
  assert.deepStrictEqual(cols, ['  █', ' ██']);
  var bars = S.render('hbars', 'a: 2\nbb: 4');
  assert.ok(/^a  │█+ +2$/m.test(bars) && /^bb │█+ 4$/m.test(bars), bars);
  var stem = S.render('stem', [12, 15, 21, 27, 33]);
  assert.ok(/1 │ 25/.test(stem) && /2 │ 17/.test(stem) && /3 │ 3/.test(stem), stem);
  var box = S.render('boxplot', [1, 2, 3, 4, 5, 6, 7, 8, 9], { width: 17 });
  assert.ok(box.charAt(0) === '├' && box.slice(-1) === '┤' && box.indexOf('┃') > 0, box);
  var line = S.render('line', [1, 5, 1], { height: 3, width: 3 });
  assert.ok(/╭/.test(line) && /╰/.test(line), line);
});

// ---------------------------------------------------------------- the palette scripts
var scripts = {};
sources.forEach(function (src) {
  var m = src.match(/\/\*\*\s*([\s\S]*?)\s*\*\*\//);
  var meta = JSON.parse(m[1]);
  var code = src.slice(m[0].length).trim();
  scripts[meta.name] = { meta: meta, code: code };
});
function ctxFor(text) {
  var sel = text, changed = null;
  return { get text() { return sel; }, get selection() { return sel; }, set selection(v) { changed = v; sel = v; }, result: function () { return changed; } };
}
function run(name, text) {
  var s = scripts[name];
  var AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  var c = ctxFor(text);
  var fn = new AsyncFunction('window', 'document', 'ctx', 'showToast', s.code + '\nawait main(ctx);');
  return fn(win, undefined, c, win.showToast).then(function () { return c.result(); });
}

test('manifest metadata matches the registered scripts', function () {
  var man = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'manifest.json'), 'utf8'));
  var entry = man.modules.filter(function (m) { return m.id === 'pack-spark'; })[0];
  assert.ok(entry, 'manifest entry');
  assert.strictEqual(entry.type, 'script-pack');
  assert.strictEqual(entry.entry, 'scripts/pack-spark/pack-spark.js');
  assert.strictEqual(entry.scripts.length, Object.keys(scripts).length);
  entry.scripts.forEach(function (m) {
    var s = scripts[m.name];
    assert.ok(s, 'registered: ' + m.name);
    ['description', 'icon', 'tags'].forEach(function (k) { assert.strictEqual(m[k], s.meta[k], m.name + ' ' + k); });
    assert.ok(/main\(ctx\)/.test(s.code));
  });
});

var pending = [];
pending.push(run('Sparkline (quick)', '3, 1, 4, 1, 5, 9, 2, 6').then(function (out) {
  assert.strictEqual(out, '3, 1, 4, 1, 5, 9, 2, 6  ▃▁▄▁▅█▂▅'); passed++;
}));
pending.push(run('Sparkline (quick)', 'no numbers here').then(function (out) {
  assert.strictEqual(out, null); assert.ok(toasts.some(function (t) { return t[1] === 'error'; })); passed++;
}));
// "repeat last" with a saved style; and the gallery falls back to a prompt without CadeDialog
pending.push(Promise.resolve().then(function () {
  store['cade-spark-last'] = JSON.stringify({ id: 'hbars', opts: { width: 10, height: 4 }, where: 'below', fenced: true });
  return run('Sparkchart (repeat last style)', 'x: 1\ny: 2').then(function (out) {
    assert.ok(/^x: 1\ny: 2\n```\nx │█+ +1\ny │█+ 2\n```$/.test(out), out); passed++;
  });
}).then(function () {
  win.prompt = function () { return String(S.STYLES.map(function (s) { return s.id; }).indexOf('digits') + 1); };
  store['cade-spark-last'] = JSON.stringify({ id: 'blocks', opts: {}, where: 'replace' });
  return run('Sparkcharts…', '0 9').then(function (out) { assert.strictEqual(out, '09'); passed++; });
}));

Promise.all(pending).catch(function (e) { console.error('FAIL scripts\n' + (e.stack || e)); process.exitCode = 1; }).then(function () {
  console.log((process.exitCode ? 'FAILED, ' : '') + 'pack-spark: ' + passed + ' passed');
});
