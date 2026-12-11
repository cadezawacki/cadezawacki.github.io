/* node excorpse.test.js — the game rules: settings, turn rotation, who sees what of
 * the turn before, rounds and papers, timers, players leaving and joining, strokes,
 * undo / clear, the guide strip, the reveal; then whole games (a story and a drawing)
 * played by three simulated players over PartyNet's same-device transport. */
'use strict';
var mem = {};
globalThis.localStorage = {
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; },
  setItem: function (k, v) { mem[k] = String(v); },
  removeItem: function (k) { delete mem[k]; },
  key: function (i) { return Object.keys(mem)[i] || null; },
  get length() { return Object.keys(mem).length; }
};
var M = require('./excorpse.js');
var PN = require('../partynet/partynet.js');

var checks = 0;
function ok(c, msg) { checks++; if (!c) { console.error('FAIL: ' + msg); process.exit(1); } }
function eq(a, b, msg) { ok(JSON.stringify(a) === JSON.stringify(b), msg + ' — got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b)); }
function until(fn, ms, what) {
  var t0 = Date.now();
  return new Promise(function (res, rej) {
    (function poll() {
      var v; try { v = fn(); } catch (e) { v = false; }
      if (v) return res(v);
      if (Date.now() - t0 > (ms || 6000)) return rej(new Error('timeout: ' + what));
      setTimeout(poll, 20);
    })();
  });
}
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
var A = { id: 'H', name: 'Ada', hex: '#2a8a7e', host: true }, B = { id: 'bbbbbbbb', name: 'Bea', hex: '#c8693a' }, C = { id: 'cccccccc', name: 'Cy', hex: '#3f78b5' }, D = { id: 'dddddddd', name: 'Dee', hex: '#c0567f' };
var T0 = 1700000000000;

// ---------------------------------------------------------------- settings
var d = M.defaults();
ok(d.mode === 'story' && d.rounds === 2 && d.show === 'line' && d.timer === 0, 'defaults');
var c = M.cleanCfg({ mode: 'draw', rounds: 99, words: 1, sections: 7, papers: 0, timer: 60 });
ok(c.mode === 'draw' && c.rounds === 6 && c.words === 2 && c.sections === 4 && c.papers === 1, 'settings clamped');
ok(c.timer === 90, 'a story timer snaps to the nearest drawing choice (' + c.timer + ')');
ok(M.cleanCfg({ mode: 'story', timer: 33 }).timer === 60 && M.cleanCfg({ timer: 0 }).timer === 0 && M.cleanCfg({ sections: 3 }).sections === 3, 'timers and sections');
ok(M.cleanCfg({ rounds: 3 }, M.cleanCfg({ mode: 'draw' })).mode === 'draw', 'a partial change keeps the rest');
ok(M.cleanCfg('junk').mode === 'story', 'junk settings');

// ---------------------------------------------------------------- what the next writer sees
ok(M.tailOf('The cat sat. Then it rained! Who knew?', { show: 'line' }) === '…Who knew?', 'last line of several');
ok(M.tailOf('Only one sentence here', { show: 'line' }) === 'Only one sentence here', 'a single line has no ellipsis');
ok(M.tailOf('He said “stop.” Then left.', { show: 'line' }) === '…Then left.', 'closing quotes stay with their sentence');
ok(M.tailOf('First line\nsecond line here', { show: 'line' }) === '…second line here', 'a new line is a new line');
ok(M.tailOf('one two three four five six', { show: 'words', words: 3 }) === '…four five six', 'last N words');
ok(M.tailOf('one two', { show: 'words', words: 5 }) === 'one two', 'short text, no ellipsis');
ok(M.tailOf('   ', { show: 'line' }) === '', 'empty');
ok(M.sentences('A. B? C! d').length === 4 && M.sentences('').length === 0, 'sentence count');
ok(M.cleanText('  a \t b \n\n\n c  ') === 'a b\nc', 'text cleaned');

// ---------------------------------------------------------------- a story, by the rules
var G = M.create({ mode: 'story', rounds: 3 });
ok(M.start(G, [A], T0) === 'needs 2 players', 'one player cannot start');
ok(M.handle(G, { type: 'start' }, B, [A, B, C], T0) === 'host only', 'only the host starts');
ok(M.handle(G, { type: 'cfg', data: { rounds: 3, show: 'words', words: 3 } }, A, [A, B, C], T0) === true && G.cfg.show === 'words', 'the host changes settings in the lobby');
ok(M.handle(G, { type: 'start' }, A, [A, B, C], T0) === true && G.phase === 'play', 'started');
ok(M.handle(G, { type: 'cfg', data: { rounds: 1 } }, A, [A, B, C], T0) === 'only in the lobby', 'settings fixed once playing');
eq(G.slots.map(function (s) { return s.a; }), ['H', B.id, C.id], 'round 1 order');
ok(M.privateFor(G, 'H').tail === null && M.privateFor(G, B.id) === null, 'only the writer gets a prompt; the first has none');
ok(M.write(G, B.id, 0, 'Nope.', T0, [A, B, C]) === 'not your turn', 'out of turn refused');
ok(M.write(G, 'H', 1, 'Nope.', T0, [A, B, C]) === 'stale', 'wrong turn number refused');
ok(M.write(G, 'H', 0, '   ', T0, [A, B, C]) === 'empty', 'empty refused');
ok(M.write(G, 'H', 0, 'x'.repeat(241), T0, [A, B, C]) === 'too long', 'too long refused');
ok(M.write(G, 'H', 0, 'The moon fell into the well. Nobody minded the splash at all.', T0, [A, B, C]) === true, 'turn 1');
eq(M.privateFor(G, B.id), { g: 1, k: 1, tail: '…splash at all.' }, 'Bea sees only the last 3 words');
ok(M.privateFor(G, 'H') === null && M.privateFor(G, C.id) === null, 'nobody else sees anything');
var v = JSON.stringify(M.view(G));
ok(v.indexOf('moon') < 0 && v.indexOf('splash') < 0, 'the public view never carries the text');
ok(M.handle(G, { type: 'write', data: { k: 1, g: 0, text: 'From an old game.' } }, B, [A, B, C], T0 + 1) === 'stale', 'a turn from another game is stale');
ok(M.handle(G, { type: 'write', data: { k: 1, g: 1, text: 'A fish wore it as a hat.' } }, B, [A, B, C], T0 + 1) === true, 'turn 2');
ok(M.handle(G, { type: 'write', data: { k: 2, text: 'The hat sang at weddings.' } }, C, [A, B, C], T0 + 2) === true, 'turn 3');
eq(G.slots.map(function (s) { return s.a; }).slice(3), [B.id, C.id, 'H'], 'round 2 rotates');
ok(M.view(G).round === 1 && M.view(G).total === 3, 'view: round 2 of 3');
// a late joiner plays from the next round; a player who left is skipped
ok(M.handle(G, { type: 'write', data: { k: 3, text: 'Weddings were never the same.' } }, B, [A, B, C, D], T0 + 3) === true, 'turn 4');
ok(M.drop(G, C.id, [A, B, D], T0 + 4) === true && G.slots[4].a === D.id, 'Cy leaves mid-turn: the turn passes on (not back to the last writer)');
ok(M.privateFor(G, D.id).tail === '…never the same.', 'the new writer gets the prompt');
ok(M.write(G, D.id, 4, 'Dee wrote this.', T0 + 5, [A, B, D]) === true && M.write(G, 'H', 5, 'Ada too.', T0 + 6, [A, B, D]) === true, 'round 2 done');
eq(G.slots.slice(6).map(function (s) { return s.a; }), [D.id, 'H', B.id], 'round 3 is planned from who plays now, rotated');
ok(new Set(G.slots.map(function (s) { return s.a; })).size === 4, 'everyone wrote');
G.slots.forEach(function (s, i) { if (i > 0) ok(s.a !== G.slots[i - 1].a, 'never twice in a row (' + i + ')'); });
// the timer
var G2 = M.create({ mode: 'story', rounds: 1, timer: 60 });
M.start(G2, [A, B], T0);
ok(G2.deadline === T0 + 60000, 'deadline set');
ok(!M.tick(G2, T0 + 60000 + M.GRACE - 1, [A, B]), 'no skip before the grace');
ok(M.tick(G2, T0 + 60000 + M.GRACE, [A, B]) && G2.slots[0].d === 2 && G2.cur === 1, 'timer runs out: the turn is passed');
ok(G2.deadline === T0 + 60000 + M.GRACE + 60000, 'the next turn gets its own deadline');
ok(M.privateFor(G2, B.id).tail === null, 'after a passed turn there is nothing to see');
ok(M.handle(G2, { type: 'skip', data: { k: 1 } }, A, [A, B], T0 + 2) === true && G2.phase === 'reveal', 'the host skips the last turn → reveal');
eq(M.revealOf(G2).lines.map(function (l) { return l.s; }), [1, 1], 'passed turns are marked in the reveal');
ok(!M.tick(M.create({}), T0, [A]), 'no timer, no tick');
// finishing the story
['Round three begins.', 'And goes on.', 'And ends here.'].forEach(function (t, i) {
  var s = M.current(G);
  ok(M.write(G, s.a, G.cur, t, T0 + 10 + i, [A, B, D]) === true, 'round 3 turn ' + (i + 1));
});
ok(G.phase === 'reveal' && G.cur === -1 && G.deadline === 0, 'reveal after the last round');
var rv = M.view(G).reveal;
ok(rv.lines.length === 9 && rv.lines[0].t.indexOf('The moon') === 0 && rv.lines[8].t === 'And ends here.', 'the whole story, in order');
ok(rv.lines[0].a === 'H' && rv.lines[4].a === D.id && M.view(G).names[D.id].n === 'Dee' && M.view(G).names.H.c === '#2a8a7e', 'with authors, names and colors');
var txt = M.storyText(rv.lines, M.view(G).names, 'Dec 8');
ok(/^Exquisite Corpse · Dec 8\nAda: The moon fell/.test(txt) && txt.indexOf('Dee: Dee wrote this.') > 0, 'story as text for the note');
ok(M.handle(G, { type: 'again' }, B, [A, B], T0) === 'host only' && M.handle(G, { type: 'again' }, A, [A, B], T0) === true && G.phase === 'lobby' && G.game === 2 && !G.slots.length, 'play again');
// reveal now (host), mid-game
var G3 = M.create({ mode: 'story', rounds: 2 });
M.start(G3, [A, B, C], T0);
M.write(G3, 'H', 0, 'Only line.', T0, [A, B, C]);
ok(M.handle(G3, { type: 'finish' }, A, [A, B, C], T0) === true && G3.phase === 'reveal' && M.revealOf(G3).lines.length === 1, 'reveal now keeps only the written turns');
ok(M.handle(G3, { type: 'nope' }, A, [A], T0) === 'unknown', 'unknown intent');

// ---------------------------------------------------------------- a drawing, by the rules
var DG = M.create({ mode: 'draw', sections: 3, papers: 2 });
ok(M.start(DG, [A, B], T0) === true, 'drawing started');
eq(DG.slots.map(function (s) { return [s.a, s.x]; }), [['H', 0], [B.id, 1], ['H', 2]], 'paper 1: sections take turns');
var priv0 = M.privateFor(DG, 'H');
ok(priv0.sec === 0 && priv0.guide === null && !priv0.blank, 'the head starts on fresh paper');
function chunk(id, seq, pts, end, meta) { return { id: id, seq: seq, pts: pts, end: end, meta: meta }; }
ok(M.stroke(DG, B.id, chunk('b/1', 0, [1, 2], false, { k: 0, c: 1, w: 1 })) === false, 'not your section: ignored');
ok(M.stroke(DG, 'H', chunk('H/1', 0, [10, 280, 20, 290], false, { k: 0, c: 2, w: 1 })) === true, 'stroke begins');
ok(M.stroke(DG, 'H', chunk('H/1', 2, [99, 99], true)) === 'end' && DG.slots[0].st[0].p.length === 6, 'chunks append in order');
ok(M.stroke(DG, 'H', chunk('H/1', 1, [5, 5], false)) === false, 'an old chunk is dropped');
M.stroke(DG, 'H', chunk('H/2', 0, [100, 20, 150, 30, 200, 40], true, { k: 0, c: 0, w: 2 }));
M.stroke(DG, 'H', chunk('H/3', 0, [300, 250, 310, 299, 320, 300], true, { k: 0, c: 4, w: 0 }));
ok(M.stroke(DG, 'H', chunk('H/9', 0, [1, 1], true, { k: 5, c: 0, w: 0 })) === false, 'a stroke for another turn is refused');
ok(M.view(DG).count === 3 && JSON.stringify(M.view(DG)).indexOf('"st"') < 0, 'the view counts strokes but carries none');
ok(M.undo(DG, B.id, 0) === 'not your turn' && M.undo(DG, 'H', 0) === true && DG.slots[0].st.length === 2, 'undo removes the last stroke');
M.stroke(DG, 'H', chunk('H/4', 0, [400, 290, 420, 296], true, { k: 0, c: 3, w: 1 }));
ok(M.done(DG, B.id, 0, T0, [A, B]) === 'not your turn', 'only the drawer folds');
ok(M.done(DG, 'H', 0, T0 + 1, [A, B]) === true && DG.cur === 1, 'fold and pass');
var g1 = M.privateFor(DG, B.id);
ok(g1.sec === 1 && Array.isArray(g1.guide) && M.privateFor(DG, 'H') === null, 'the body drawer gets the guide strip');
var gys = [].concat.apply([], g1.guide.map(function (s) { return s.p.filter(function (_, i) { return i % 2; }); }));
ok(gys.length && gys.every(function (y) { return y >= -30 && y <= M.GUIDE + 20; }), 'the strip holds only the bottom edge, moved up');
ok(!JSON.stringify(g1.guide).match(/\b(100|150|200),/), 'the drawing above the strip stays hidden');
ok(g1.guide.length === 2 && g1.guide[0].c === 2, 'strokes reaching the fold are in the strip, with their ink');
M.stroke(DG, B.id, chunk(B.id + '/1', 0, [50, 50, 60, 60], true, { k: 1, c: 0, w: 0 }));
ok(M.handle(DG, { type: 'clear', data: { k: 1 } }, B, [A, B], T0) === true && DG.slots[1].st.length === 0, 'clear');
ok(M.handle(DG, { type: 'skip', data: { k: 1 } }, A, [A, B], T0 + 2) === true && DG.slots[1].d === 2, 'an empty section passed by the host');
ok(M.privateFor(DG, 'H').blank === true && M.privateFor(DG, 'H').guide === null, 'after a blank section the next starts fresh');
ok(M.done(DG, 'H', 2, T0 + 3, [A, B]) === true && DG.round === 1 && DG.slots[3].x === 0, 'paper 2 begins');
eq(DG.slots.slice(3).map(function (s) { return s.a; }), [B.id, 'H', B.id], 'paper 2 continues the rotation');
ok(DG.slots[3].a !== DG.slots[2].a, 'not the same drawer across the papers');
// size cap
var big = []; for (var i = 0; i < 30000; i++) big.push(i % 600);
M.stroke(DG, B.id, chunk(B.id + '/big', 0, big, true, { k: 3, c: 0, w: 0 }));
ok(DG.slots[3].st[0].p.length <= 24000, 'a section holds at most 24000 numbers');
M.handle(DG, { type: 'done', data: { k: 3 } }, B, [A, B], T0);
M.handle(DG, { type: 'done', data: { k: 4 } }, A, [A, B], T0);
M.handle(DG, { type: 'done', data: { k: 5 } }, B, [A, B], T0);
ok(DG.phase === 'reveal', 'drawing revealed after the last paper');
var papers = M.view(DG).reveal.papers;
ok(papers.length === 2 && papers[0].length === 3 && papers[0][1].s === 1 && papers[0][0].st.length === 3, 'reveal: papers of sections');
eq(M.unpack(papers[0][0].st).map(function (s) { return s.p; }), DG.slots[0].st.map(function (s) { return s.p; }), 'packed strokes unpack to the same points');
ok(JSON.stringify(papers).length < JSON.stringify(DG.slots).length, 'packing is smaller');
// own section rebuilt from own events, exactly as the host sees it
var evs = [
  { type: '~', by: 'me', d: { s: 'a', q: 0, k: 'ink', m: { k: 2, c: 1, w: 2 }, p: [1, 1, 2, 2] } },
  { type: '~', by: 'me', d: { s: 'a', q: 1, p: [3, 3], e: 1 } },
  { type: '~', by: 'me', d: { s: 'b', q: 0, m: { k: 2, c: 0, w: 0 }, p: [9, 9], e: 1 } },
  { type: 'undo', by: 'me', d: { k: 2 } },
  { type: '~', by: 'me', d: { s: 'c', q: 0, m: { k: 1, c: 0, w: 0 }, p: [7, 7], e: 1 } },
  { type: '~', by: 'me', d: { s: 'd', q: 0, m: { k: 2, c: 5, w: 1 }, p: [4, 4, 5, 6], e: 1 } }
];
var mine = M.replayMine(evs, 2);
eq(mine.map(function (s) { return [s.c, s.w, s.p]; }), [[1, 2, [1, 1, 2, 2, 3, 3]], [5, 1, [4, 4, 5, 6]]], 'replay of my own section');
ok(M.replayMine(evs.concat([{ type: 'clear', by: 'me', d: { k: 2 } }]), 2).length === 0, 'replayed clear');
// a turn of another game with the same number is not mine now
var evs2 = [
  { type: '~', by: 'me', d: { s: 'e', q: 0, m: { k: 2, g: 1, c: 0, w: 0 }, p: [1, 1, 5, 5], e: 1 } },
  { type: 'clear', by: 'me', d: { k: 2, g: 1 } },
  { type: '~', by: 'me', d: { s: 'f', q: 0, m: { k: 2, g: 2, c: 3, w: 1 }, p: [8, 8, 9, 9], e: 1 } },
  { type: 'clear', by: 'me', d: { k: 2, g: 1 } }
];
eq(M.replayMine(evs2, 2, 2).map(function (s) { return s.c; }), [3], 'replay keeps only this game’s strokes and clears');
ok(M.replayMine(evs2, 2).length === 0, 'without a game number, everything replays');
// simplify
var line = []; for (var x = 0; x <= 100; x++) line.push(x, 50 + (x % 2 ? 0.3 : -0.3));
var sl = M.simplify(line, 0.8);
ok(sl.length === 4 && sl[0] === 0 && sl[2] === 100, 'a nearly straight line becomes two points');
var loop = [0, 0, 50, 0, 50, 50, 0, 50, 0, 0];
ok(M.simplify(loop, 0.8).length === 10, 'a closed loop keeps its corners');
ok(M.rotate([1, 2, 3], 4).join() === '2,3,1' && M.rotate([], 2).length === 0, 'rotate');

// ---------------------------------------------------------------- whole games over PartyNet (same device)
function host(party, opts) {
  var P = { G: M.create(opts.cfg), roster: [], name: 'Ada', state: null, priv: null };
  function players() { return P.roster.filter(function (p) { return !p.left; }).map(function (p) { return { id: p.id, name: p.name, hex: p.hex, host: p.host }; }); }
  function commit() {
    P.s.setSecret(P.G);
    P.s.setState(M.view(P.G));
    var s = M.current(P.G), key = s ? P.G.game + ':' + P.G.cur + ':' + s.a : '';
    if (s && P.lastK !== key) { P.lastK = key; P.s.setPrivate(s.a, M.privateFor(P.G, s.a)); }
  }
  P.s = PN.connect({
    party: party, role: 'host', name: 'Ada', mode: 'host', store: PN.memStore(null), tab: 'tH', meta: { max: 8 }, throttle: 40,
    onRoster: function (l) { P.roster = l; },
    onIntent: function (it, pl) {
      var r = M.handle(P.G, it, pl, players(), P.s.now());
      if (r === true) commit();
      return r;
    },
    onStream: function (ch, pl) { var r = M.stroke(P.G, pl.id, ch); if (r === 'end') commit(); else if (r) P.s.setSecret(P.G); }
  });
  P.commit = commit;
  P.priv = function () { return M.privateFor(P.G, 'H'); };
  return P;
}
function guest(party, name) {
  var P = { name: name, state: null, priv: null, roster: [], own: [] };
  P.s = PN.connect({
    party: party, role: 'guest', name: name, mode: 'host', store: PN.memStore(null), tab: 't' + name,
    onRoster: function (l) { P.roster = l; },
    onState: function (s) { P.state = s; },
    onPrivate: function (p) { P.priv = p; }
  });
  return P;
}
(async function () {
  // ---- a story for three
  var party = PN.newParty({ game: 'excorpse', db: 'local' });
  var H = host(party, { cfg: { mode: 'story', rounds: 2, show: 'line' } });
  await H.s.start();
  H.commit();
  var Gb = guest(party, 'Bea'), Gc = guest(party, 'Cy');
  await Gb.s.start(); await Gc.s.start();
  await until(function () { return H.roster.length === 3 && Gb.state && Gc.state && Gc.state.phase === 'lobby'; }, 5000, 'lobby of three');
  ok((await Gb.s.intent('start')).why === 'host only', 'a guest cannot start');
  ok((await H.s.intent('start')).ok, 'the host starts');
  await until(function () { return Gb.state.phase === 'play' && Gc.state.phase === 'play'; }, 4000, 'everyone sees play');
  var who = { H: H }; who[Gb.s.me] = Gb; who[Gc.s.me] = Gc;
  var lines = ['The kettle left home at dawn. It wanted to see the sea.', 'Gulls mistook it for a lighthouse.', 'By noon it had a small following of crabs.',
    'The crabs elected it mayor.', 'Its first act was to ban cold tea.', 'Everyone agreed, except the moon.'];
  for (var t = 0; t < 6; t++) {
    var st = H.G.cur, author = who[H.G.slots[st].a];
    // the writer — and only the writer — has the prompt
    if (author !== H) await until(function () { return author.priv && author.priv.k === st; }, 4000, 'prompt for turn ' + st);
    var prompt = author === H ? H.priv() : author.priv;
    var expect = t === 0 ? null : M.tailOf(lines[t - 1], { show: 'line' });
    ok(prompt.tail === expect, 'turn ' + (t + 1) + ' sees only “' + expect + '” (got “' + prompt.tail + '”)');
    [Gb, Gc].forEach(function (g) { if (g !== author) ok(!g.priv || g.priv.k !== st, 'no prompt for the others on turn ' + (t + 1)); });
    var r = await author.s.intent('write', { k: st, text: lines[t] }, { private: true });
    ok(r.ok, 'turn ' + (t + 1) + ' accepted');
  }
  await until(function () { return Gb.state.phase === 'reveal' && Gc.state.phase === 'reveal'; }, 4000, 'reveal reaches everyone');
  eq(Gc.state.reveal.lines.map(function (l) { return l.t; }), lines, 'the guests get the whole story, in order');
  ok(Gc.state.reveal.lines.every(function (l) { return Gc.state.names[l.a]; }), 'every line has its author');
  eq(H.G.slots.map(function (s) { return s.a; }).slice(0, 3).concat(H.G.slots.map(function (s) { return s.a; }).slice(3)).length, 6, 'six turns');
  ok(H.G.slots[3].a === H.G.slots[1].a, 'round 2 starts with round 1’s second writer');
  // a guest can't read another's sealed text from the wire
  var raw = Object.keys(mem).filter(function (k) { return k.indexOf('cade-pn-L-' + party.id + '/ev/' + Gb.s.me + '/') === 0; });
  var opened = await Promise.all(raw.map(function (k) { return PN.open(party, k.split('/').slice(1).join('/'), JSON.parse(mem[k])); }));
  ok(opened.length && opened.every(function (e) { return JSON.stringify(e).indexOf('Gulls') < 0 && JSON.stringify(e).indexOf('mayor') < 0; }), 'turn text is sealed to the host on the wire');
  ok((await H.s.intent('again')).ok, 'play again');
  await until(function () { return Gb.state.phase === 'lobby' && Gb.state.game === 2; }, 4000, 'back to the lobby');

  // ---- a drawing for three, with a guest reload mid-section
  ok((await H.s.intent('cfg', { mode: 'draw', sections: 3, papers: 1 })).ok, 'switch to drawing');
  ok((await H.s.intent('start')).ok, 'drawing starts');
  await until(function () { return Gb.state.phase === 'play' && Gb.state.cfg.mode === 'draw'; }, 4000, 'drawing play');
  for (var sct = 0; sct < 3; sct++) {
    var k = H.G.cur, drawer = who[H.G.slots[k].a];
    if (drawer !== H) await until(function () { return drawer.priv && drawer.priv.k === k; }, 4000, 'drawer prompt ' + k);
    var pv = drawer === H ? H.priv() : drawer.priv;
    ok(pv.sec === sct && (sct === 0 ? pv.guide === null : pv.guide.length > 0), 'section ' + sct + ' guide');
    var s1 = drawer.s.stream({ kind: 'ink', meta: { k: k, c: sct, w: 1 }, private: true, every: 40 });
    for (var y = 10; y <= 300; y += 10) s1.add(100 + sct * 50, y);
    s1.end();
    var s2 = drawer.s.stream({ kind: 'ink', meta: { k: k, c: 0, w: 0 }, private: true, every: 40 });
    s2.add(10, 10, 20, 20); s2.end();
    ok((await drawer.s.intent('undo', { k: k }, { private: true })).ok, 'undo ' + sct);
    if (drawer !== H && sct > 0) {
      // reload: the drawer's own section comes back from its own events
      var store = drawer.s; var me = store.me;
      await store.flush();
      var events = store.events();
      ok(M.replayMine(events, k).length === 1, 'the drawer can rebuild its section after a reload');
    }
    await until(function () { return H.G.slots[k].st.length === 1 && H.G.slots[k].st[0].e; }, 4000, 'host has the stroke ' + sct);
    var rr = await drawer.s.intent('done', { k: k }, { private: true });
    ok(rr.ok, 'fold ' + sct);
  }
  await until(function () { return Gc.state.phase === 'reveal'; }, 4000, 'drawing reveal');
  var pp = Gc.state.reveal.papers;
  ok(pp.length === 1 && pp[0].length === 3 && pp[0].every(function (s) { return s.st.length === 1; }), 'three sections, one stroke each (the undone one is gone)');
  ok(M.unpack(pp[0][1].st)[0].c === 1, 'inks survive');
  await H.s.end();
  await until(function () { return Gb.s.gone && Gc.s.gone; }, 4000, 'host ends');
  console.log('excorpse: ok — ' + checks + ' checks');
  process.exit(0);
})().catch(function (e) { console.error('FAIL:', e && e.stack || e); process.exit(1); });
