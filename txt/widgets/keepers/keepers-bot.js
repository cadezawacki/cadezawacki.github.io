/* The Keepers — a tiny scripted partner ("bot") for one-player stories (the practice case).
 *
 * A story that can be played alone carries a `bot`:
 *   S.bot = { player: 'B', name: 'Sam', join: 'Sam', rules: [ rule, … ] }
 * Each rule does one thing, once (unless `repeat: true`), when its `if` holds:
 *   { id, if: '<condition, evaluated as the bot via game.cond(player, …)>', after: 900,
 *     cmd: 'take lamp' }                         a command, parsed with game.parse(player, cmd)
 *     chat: 'Over here!'                         a chat line ({them} = the human's name, {me} = the bot's)
 *     ping: 'here' | 'emote:wave' | 'look', target: { t: 'item', id: 'x' }    a signal
 *     ev: { type: 'go', to: 'room' } | function (game, story) { return {…} }   a raw event body
 * `if` may be a condition string (the engine's vocabulary) or a function (state, ctx) → bool.
 * A `repeat` rule fires each time its condition becomes true again (it re-arms while false).
 *
 *   __KeepersBot.next(game, story, fired, opts) → [{ id, delay, ev }]
 * Call it after every change to the game (the human's events and the bot's own). It returns the
 * bot's due moves, in rule order, at most opts.max (default 2) per call, and marks them in `fired`
 * as pending (keep one object per game; it can be saved as JSON). `delay` is in ms from now and
 * grows along the list, so the moves arrive in order. Push each `ev` as the bot's player after its delay.
 *   __KeepersBot.ok(game, story, move, fired) → call just before pushing a move: true if its rule
 *     still holds (the move is then marked done); false if not: drop the move, and the rule re-arms.
 *   __KeepersBot.resume(fired) → call once after loading a saved `fired`: moves that were waiting
 *     when the page closed were never pushed, so their rules re-arm and come again.
 *   __KeepersBot.join(story) → the bot's join event body, to send once at the start.
 * A command that does not parse is skipped (not marked), and reported to opts.onError(rule, error).
 * Deterministic: the same game state and `fired` always give the same moves.
 *
 * UMD: window.__KeepersBot in the page, module.exports in node. */
(function (root) {
  'use strict';

  var DEFAULT_AFTER = { cmd: 1100, chat: 900, ping: 700, ev: 1000 };

  function rulesOf(story) { return (story && story.bot && story.bot.rules) || []; }
  function who(story) { return (story && story.bot && story.bot.player) || 'B'; }
  function other(pl) { return pl === 'A' ? 'B' : 'A'; }
  function holds(game, pl, r) { return !r.if || !!game.cond(pl, r.if); }
  function fill(game, story, pl, text) {
    var S = game.state;
    return String(text).replace(/\{them\}/g, S.p[other(pl)].name).replace(/\{me\}/g, S.p[pl].name || (story.bot && story.bot.name) || '');
  }
  function kindOf(r) { return r.cmd != null ? 'cmd' : r.chat != null ? 'chat' : r.ping != null ? 'ping' : r.ev != null ? 'ev' : null; }

  // The event body for one rule, or { error }.
  function build(game, story, pl, r) {
    switch (kindOf(r)) {
      case 'cmd': {
        var p = game.parse(pl, fill(game, story, pl, r.cmd));
        return p && p.ev ? { ev: p.ev } : { error: (p && p.error) || 'no event for "' + r.cmd + '"' };
      }
      case 'chat': return { ev: { type: 'chat', text: fill(game, story, pl, r.chat) } };
      case 'ping': { var e = { type: 'ping', what: r.ping }; if (r.target) e.target = { t: r.target.t, id: r.target.id }; return { ev: e }; }
      case 'ev': {
        var x = typeof r.ev === 'function' ? r.ev(game, story) : r.ev;
        return x && x.type ? { ev: JSON.parse(JSON.stringify(x)) } : { error: 'rule ' + r.id + ' made no event' };
      }
    }
    return { error: 'rule ' + r.id + ' has nothing to do' };
  }

  function next(game, story, fired, opts) {
    opts = opts || {};
    var pl = who(story), S = game && game.state, out = [];
    if (!S || !S.p[pl] || !S.p[pl].joined || S.ended) return out;
    fired = fired || {};
    var max = opts.max || 2, t = 0, list = rulesOf(story);
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (!r || !r.id) continue;
      var on = holds(game, pl, r);
      if (r.repeat && fired[r.id] && !on) { delete fired[r.id]; continue; }
      if (fired[r.id] || !on || out.length >= max) continue;
      var b = build(game, story, pl, r);
      if (!b.ev) { if (opts.onError) opts.onError(r, b.error); continue; }
      fired[r.id] = 'p';
      t += r.after != null ? +r.after : DEFAULT_AFTER[kindOf(r)];
      out.push({ id: r.id, delay: t, ev: b.ev });
    }
    return out;
  }
  // bot: true marks lane B as the scripted partner (stories test B.bot / !B.bot).
  function join(story) { var b = story && story.bot; return { type: 'join', name: (b && (b.join || b.name)) || 'Partner', bot: true }; }
  function ok(game, story, move, fired) {
    var list = rulesOf(story);
    for (var i = 0; i < list.length; i++) {
      if (list[i].id !== move.id) continue;
      var on = !game.state.ended && holds(game, who(story), list[i]);
      if (fired) { if (on) fired[move.id] = 1; else delete fired[move.id]; }
      return on;
    }
    return false;
  }
  function resume(fired) {
    if (fired) for (var id in fired) if (fired[id] === 'p') delete fired[id];
    return fired;
  }

  var api = { next: next, join: join, ok: ok, resume: resume };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.__KeepersBot = api;
})(typeof window !== 'undefined' ? window : null);
