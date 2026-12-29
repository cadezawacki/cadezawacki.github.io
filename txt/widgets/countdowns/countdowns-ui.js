/* Countdowns — the panel and the full-screen focus view. Loaded by
 * countdowns.js on the first open (it reads window.__cadeCountdowns: the
 * Model, the synced state and the background helpers).
 *
 * Views: home (pinned → coming up → counting up → past, with a note about
 * today and tomorrow), a card's detail (big count, facts, insert / copy /
 * share, pin, reminder), the add / edit form and settings. The focus view is a
 * fixed overlay with huge ticking numbers, ‹ › to page through the cards,
 * fullscreen and a screen wake lock — for a TV or a phone on the desk.
 *
 * Ticking: one timeout per second only while something on screen shows
 * seconds (else every 30 s), paused while hidden or minimized; it rewrites the
 * [data-tick] values in place and redraws the whole view only when the order
 * or a card's state changes (a day rolls over, an event arrives). */
(function () {
  'use strict';
  var api = window.__cadeCountdowns, Cade = window.Cade;
  if (!api || !Cade) return;
  var M = api.Model;

  var PANEL_ID = 'countdowns-panel';
  var TITLE = '⌛ Countdowns';
  var PREFS_KEY = 'cade-countdowns-ui';
  var COLOR_NAMES = { teal: 'Teal', blue: 'Blue', green: 'Green', amber: 'Amber', orange: 'Orange', pink: 'Pink', purple: 'Purple', gray: 'Gray' };
  var EMOJIS = ['🏖️', '✈️', '🎂', '🎉', '🎄', '🎆', '💍', '👶', '💰', '🚀', '🌱', '📅'];
  var UNIT_OPTS = [['auto', 'Auto'], ['d', 'Days'], ['w', 'Weeks + days'], ['s', 'D h m s'], ['wd', 'Workdays']];
  var WEEKEND_OPTS = [['ss', 'Sat & Sun'], ['fs', 'Fri & Sat'], ['s', 'Sun only']];
  var FALLBACK_ZONES = ['UTC', 'Pacific/Honolulu', 'America/Anchorage', 'America/Los_Angeles', 'America/Denver', 'America/Phoenix', 'America/Chicago',
    'America/New_York', 'America/Halifax', 'America/Sao_Paulo', 'America/Mexico_City', 'America/Bogota', 'America/Santiago', 'America/Argentina/Buenos_Aires',
    'Atlantic/Reykjavik', 'Europe/London', 'Europe/Lisbon', 'Europe/Dublin', 'Europe/Paris', 'Europe/Berlin', 'Europe/Madrid', 'Europe/Rome', 'Europe/Amsterdam',
    'Europe/Stockholm', 'Europe/Warsaw', 'Europe/Athens', 'Europe/Helsinki', 'Europe/Istanbul', 'Europe/Kyiv', 'Europe/Moscow', 'Africa/Cairo', 'Africa/Lagos',
    'Africa/Johannesburg', 'Africa/Nairobi', 'Asia/Dubai', 'Asia/Tehran', 'Asia/Karachi', 'Asia/Kolkata', 'Asia/Kathmandu', 'Asia/Dhaka', 'Asia/Bangkok',
    'Asia/Jakarta', 'Asia/Singapore', 'Asia/Hong_Kong', 'Asia/Shanghai', 'Asia/Taipei', 'Asia/Manila', 'Asia/Seoul', 'Asia/Tokyo', 'Australia/Perth',
    'Australia/Adelaide', 'Australia/Brisbane', 'Australia/Sydney', 'Pacific/Auckland', 'Pacific/Fiji'];
  var PIN_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3.5h6l-1 6 3.5 3v1.5h-11V12.5l3.5-3z M12 15v5.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  var FOCUS_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var REPEAT_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a7 7 0 0 1 12-5l2 2M20 12a7 7 0 0 1-12 5l-2-2M18 4v5h-5M6 20v-5h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var BELL_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2.2 2.2 0 0 0 4 0" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"/></svg>';

  var P = null;   // the open panel
  var F = null;   // the open focus view
  var prefs = { past: false };

  // ---- small utils ---------------------------------------------------------------------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function S() { return api.state(); }
  function cfg() { return S().cfg; }
  function nowS() { return Math.floor(Date.now() / 1000); }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 1800); } catch (e) {} }
  function haptic(ms) { try { if (Cade.haptic) Cade.haptic(ms); } catch (e) {} }
  function find(id) { return id ? M.findCard(S(), id) : null; }
  function isMin() { return !!(P && Cade.isMinimized && Cade.isMinimized(P.el)); }
  function localToday() { return M.dayIn('', Date.now()); }
  function newId() { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function h12() { return api.h12(); }
  function coarse() { return !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); }
  function deviceZone() { try { return new Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } }
  function loadPrefs() { try { var p = JSON.parse(Cade.store.get(PREFS_KEY) || 'null'); if (p && typeof p.past === 'boolean') prefs.past = p.past; } catch (e) {} }
  function savePrefs() { try { Cade.store.set(PREFS_KEY, JSON.stringify(prefs)); } catch (e) {} }
  function chip(c) {
    return '<span class="cdw-chip" aria-hidden="true">' + esc(c.e || (c.t || '•').charAt(0).toUpperCase()) + '</span>';
  }
  function yearOf(k) { return k.slice(0, 4); }
  function showYear(k) { return yearOf(k) !== localToday().slice(0, 4); }

  // ---- values ----------------------------------------------------------------------------
  // The body font has no tabular figures, so ticking digits get fixed-width cells (no jitter).
  function tab(n) { return esc(n).replace(/\d/g, function (d) { return '<span class="cdw-dg">' + d + '</span>'; }); }
  function segsHtml(segs, cls, fixed) {
    return segs.map(function (s) {
      return '<span class="' + cls + '"><b>' + (fixed ? tab(s.n) : esc(s.n)) + '</b>' + (s.u ? '<i>' + s.u + '</i>' : '') + '</span>';
    }).join('');
  }
  // The value column of a card / the hero: number(s) + micro-label.
  function valueInner(c, st, big) {
    var d = M.display(c, st, cfg());
    return '<span class="cdw-num' + (d.segs.length > 1 ? ' multi' : '') + (st.kind === 'today' ? ' today' : '') + '">' + segsHtml(d.segs, 'cdw-vs', d.tick) + '</span>' +
      '<span class="cdw-unit">' + esc(big ? heroLabel(c, st, d) : d.label) + '</span>';
  }
  function heroLabel(c, st, d) {
    if (st.kind === 'today' || st.kind === 'past') return d.label;
    if (st.kind === 'up') return d.label + (d.label === 'so far' || d.label === 'since' ? '' : ' since');
    return d.label + (/(to go|left)$/.test(d.label) ? '' : ' until');
  }
  function ticks(c, st) { return M.display(c, st, cfg()).tick; }

  // "Sat, Jan 2 · 8:00 AM Lisbon" for cards (with the year when it isn't this year).
  function whenFor(c, st) { return M.whenLine(c, st.occ, h12(), showYear(st.occ)); }
  function subFor(c, st) {
    var bits = [], ys = M.yearSuffix(c, st), ms = M.milestone(c, st);
    if (ys) bits.push(ys);
    if (ms) bits.push('🎉 ' + ms + ' today');
    if (c.rep !== 'n' && !c.up) bits.push(REPEAT_SVG + ({ y: 'yearly', m: 'monthly', w: 'weekly' })[c.rep]);
    if (c.up) bits.push(st.kind === 'soon' ? 'counts up from then' : 'counting up');
    if (c.rem && st.kind !== 'past') bits.push(BELL_SVG);
    return bits;
  }

  // ---- home -------------------------------------------------------------------------------
  function cardHtml(x, pinned) {
    var c = x.card, st = x.st, sub = subFor(c, st), label = M.phrase(c, st, cfg());
    var cls = 'cdw-card cdw-c-' + c.col + (st.kind === 'today' ? ' is-today' : '') + (st.kind === 'past' ? ' is-past' : '') + (pinned ? ' pinned' : '');
    return '<div class="' + cls + '" data-id="' + c.id + '">' +
      (pinned ? '<button type="button" class="cdw-grip" data-drag="' + c.id + '" aria-label="Move ' + esc(c.t) + ' (arrow keys)" title="Drag to reorder">⠿</button>' : '') +
      '<button type="button" class="cdw-cmain" data-act="open" data-id="' + c.id + '" aria-label="' + esc(label) + '">' + chip(c) +
        '<span class="cdw-tx"><span class="cdw-when">' + esc(whenFor(c, st)) + '</span>' +
        '<span class="cdw-title">' + esc(c.t) + '</span>' +
        (sub.length ? '<span class="cdw-sub">' + sub.join('<i> · </i>') + '</span>' : '') + '</span>' +
        '<span class="cdw-val" data-tick="' + c.id + '" data-tk="card">' + valueInner(c, st, false) + '</span></button>' +
      (st.prog != null ? '<i class="cdw-prog" aria-hidden="true" style="--p:' + st.prog.toFixed(4) + '"></i>' : '') +
    '</div>';
  }
  function noteSig(list) { return localToday() + '|' + list.map(function (n) { return n.id + n.when; }).join(','); }
  function noteHtml() {
    var list = M.notes(S(), Date.now());
    if (!list.length) return '';
    var sig = noteSig(list);
    if (api.local().note === sig) return '';
    P.noteSig = sig;
    return '<div class="cdw-note" role="status"><span class="cdw-note-ic" aria-hidden="true">✦</span><div class="cdw-note-tx">' +
      list.map(function (n) {
        return '<button type="button" class="cdw-note-row" data-act="open" data-id="' + n.id + '"><b>' + (n.when === 'today' ? 'Today' : 'Tomorrow') + '</b>' +
          (n.e ? '<span aria-hidden="true">' + esc(n.e) + '</span>' : '') + '<span>' + esc(n.text) + '</span></button>';
      }).join('') + '</div><button type="button" class="cdw-ib sm" data-act="note-x" aria-label="Dismiss for today" title="Dismiss for today">×</button></div>';
  }
  function presets() {
    var t = localToday(), y = +t.slice(0, 4), fri = M.addDays(t, (5 - M.dow(t) + 7) % 7 || 7);
    var pay = t.slice(8) < '15' ? t.slice(0, 8) + '15' : M.addDays(t.slice(0, 8) + '01', 45).slice(0, 8) + '15';
    return [
      { t: 'Vacation', e: '🏖️', col: 'blue', d: M.addDays(t, 30), sub: 'once · in 30 days' },
      { t: 'Birthday', e: '🎂', col: 'pink', d: '', rep: 'y', yk: 'age', sub: 'every year · “turns 30”' },
      { t: 'New Year', e: '🎆', col: 'purple', d: (y + 1) + '-01-01', rep: 'y', un: 's', sub: 'ticking to midnight' },
      { t: 'Anniversary', e: '💍', col: 'amber', d: '', rep: 'y', yk: 'anniv', sub: 'every year · “10th”' },
      { t: 'Payday', e: '💰', col: 'green', d: pay, rep: 'm', sub: 'every month' },
      { t: 'The weekend', e: '🎉', col: 'orange', d: fri, tm: '17:00', rep: 'w', un: 's', sub: 'every Friday at 5' },
      { t: 'Days since…', e: '🌱', col: 'teal', d: t, up: true, sub: 'counts up from a day' },
    ];
  }
  function emptyHtml() {
    return '<div class="cdw-empty">' +
      '<div class="cdw-art" aria-hidden="true"><span>12</span><i>days</i></div>' +
      '<p class="cdw-lead">Count down to what matters.</p>' +
      '<p class="cdw-help center">Trips, birthdays, paydays — or count up from a day. Start from one of these or make your own:</p>' +
      '<div class="cdw-presets">' + presets().map(function (p, i) {
        return '<button type="button" class="cdw-pre cdw-c-' + p.col + '" data-act="preset" data-v="' + i + '">' + chip(p) +
          '<span class="cdw-tx"><span class="cdw-title">' + esc(p.t) + '</span><span class="cdw-when lc">' + esc(p.sub) + '</span></span></button>';
      }).join('') + '</div>' +
      '<button type="button" class="cdw-btn primary wide" data-act="add">＋ New countdown</button></div>';
  }
  function homeHtml() {
    var s = S(), now = Date.now();
    if (!s.cards.length) return emptyHtml();
    var sec = M.sections(s, now), html = noteHtml();
    if (sec.pinned.length) {
      html += '<div class="cdw-sec">Pinned' + (sec.pinned.length > 1 ? '<small>drag ⠿ to reorder</small>' : '') + '</div>' +
        '<div class="cdw-list cdw-pins">' + sec.pinned.map(function (x) { return cardHtml(x, true); }).join('') + '</div>';
    }
    if (sec.upcoming.length) {
      html += (sec.pinned.length ? '<div class="cdw-sec">Coming up</div>' : '') +
        '<div class="cdw-list">' + sec.upcoming.map(function (x) { return cardHtml(x, false); }).join('') + '</div>';
    } else if (!sec.pinned.length && !sec.counting.length) {
      html += '<div class="cdw-none">Nothing coming up. ＋ adds a countdown.</div>';
    }
    if (sec.counting.length) {
      html += '<div class="cdw-sec">Counting up</div><div class="cdw-list">' + sec.counting.map(function (x) { return cardHtml(x, false); }).join('') + '</div>';
    }
    if (sec.past.length) {
      html += '<button type="button" class="cdw-past-tog" data-act="past" aria-expanded="' + prefs.past + '"><span aria-hidden="true">' + (prefs.past ? '▾' : '▸') + '</span>Past · ' + sec.past.length + '</button>';
      if (prefs.past) {
        html += '<div class="cdw-list">' + sec.past.map(function (x) { return cardHtml(x, false); }).join('') + '</div>' +
          '<p class="cdw-help">One-off countdowns move here the day after. Open one to count up since, or delete it.</p>';
      }
    }
    return html;
  }

  // ---- detail ------------------------------------------------------------------------------
  function fact(label, value, attrs) { return '<div class="cdw-fact"><span>' + label + '</span><b' + (attrs || '') + '>' + value + '</b></div>'; }
  function factsHtml(c, st) {
    var out = [], we = M.weekendOf(cfg()), now = Date.now(), t = st.today, n;
    if (st.kind === 'future' || st.kind === 'soon') {
      if (c.un !== 's') out.push(fact('Exact', esc(M.hmWords(st.ms)), ' data-tick="' + c.id + '" data-tk="exact"'));
      if (st.days >= 7 && c.un !== 'w') out.push(fact('In weeks', esc(M.weeksWords(st.days))));
      if (st.days >= 45) out.push(fact('In months', esc(M.ymdWords(M.ymd(t, st.occ)))));
      if (c.un !== 'wd') { n = M.workdaysLeft(t, st.occ, we); out.push(fact('Workdays left', n + '<small> incl. today</small>')); }
      if (c.un !== 'd' && c.un !== 'auto' || c.wdo) out.push(fact('Days', String(st.days)));
    } else if (st.kind === 'up') {
      if (c.un !== 's') out.push(fact('Exact', esc(M.hmWords(st.ms)), ' data-tick="' + c.id + '" data-tk="exact"'));
      if (st.days >= 7 && c.un !== 'w') out.push(fact('In weeks', esc(M.weeksWords(st.days))));
      if (st.days >= 30) out.push(fact('In months', esc(M.ymdWords(M.ymd(st.occ, t)))));
      if (c.un !== 'wd') out.push(fact('Workdays', String(M.weekdaysBetween(M.addDays(st.occ, -1), M.addDays(t, -1), we))));
      if (c.un !== 'd' && c.un !== 'auto' || c.wdo) out.push(fact('Days', String(st.days)));
    } else if (st.kind === 'past') {
      if (st.days >= 7) out.push(fact('Weeks ago', esc(M.weeksWords(st.days))));
    }
    var dz = c.tz ? deviceZone() : '';
    if (c.tz && M.offsetAt(c.tz, st.at) !== M.offsetAt('', st.at)) {
      var loc = new Date(st.at), lk = M.dayIn('', st.at);
      var lt = ('0' + loc.getHours()).slice(-2) + ':' + ('0' + loc.getMinutes()).slice(-2);
      out.push(fact('Your time', esc(M.fmtDate(lk) + ' · ' + M.fmtTime(lt, h12())) + (dz ? '<small> ' + esc(M.zoneCity(dz)) + '</small>' : '')));
    }
    out.push(fact('Repeats', esc(M.repeatLabel(c))));
    if (st.n) out.push(fact(c.yk === 'age' ? 'Turns' : 'Anniversary', c.yk === 'age' ? String(st.n) : esc(M.ordinal(st.n))));
    if (c.tz) out.push(fact('Time zone', esc(M.zoneCity(c.tz)) + '<small> ' + esc(M.fmtOffset(M.offsetAt(c.tz, st.at))) + '</small>'));
    void now;
    return out.join('');
  }
  function detailHtml() {
    var c = find(P.detail);
    if (!c) { P.view = 'home'; return homeHtml(); }
    var st = M.status(c, Date.now()), when = M.whenLine(c, st.occ, h12(), true);
    var html = '<div class="cdw-vhead cdw-c-' + c.col + '"><button type="button" class="cdw-back" data-act="back" aria-label="Back" title="Back">‹</button>' + chip(c) +
      '<div class="cdw-tx"><span class="cdw-title big">' + esc(c.t) + '</span><span class="cdw-when lc">' + esc(c.up ? 'Counting up' : M.repeatLabel(c)) + '</span></div>' +
      '<button type="button" class="cdw-ib" data-act="edit" data-id="' + c.id + '" aria-label="Edit" title="Edit">✎</button></div>';
    var prog = st.prog != null ? '<div class="cdw-bar" role="img" aria-label="' + Math.round(st.prog * 100) + '% of the wait done"><i style="width:' + (st.prog * 100).toFixed(2) + '%"></i></div>' +
      '<div class="cdw-bar-l">' + Math.round(st.prog * 100) + '% of the wait done</div>' : '';
    var ys = M.yearSuffix(c, st), ms = M.milestone(c, st);
    html += '<div class="cdw-hero cdw-c-' + c.col + (st.kind === 'today' ? ' is-today' : '') + (st.kind === 'past' ? ' is-past' : '') + '">' +
      '<div class="cdw-hval" data-tick="' + c.id + '" data-tk="hero">' + valueInner(c, st, true) + '</div>' +
      (ys || ms ? '<div class="cdw-hextra">' + esc(ys || ('🎉 ' + ms + ' today')) + '</div>' : '') +
      '<div class="cdw-hwhen">' + esc(when) + '</div>' + prog + '</div>';
    html += '<div class="cdw-facts">' + factsHtml(c, st) + '</div>';
    html += '<button type="button" class="cdw-btn primary wide" data-act="focus" data-id="' + c.id + '">' + FOCUS_SVG + ' Focus view</button>';
    html += '<div class="cdw-sec">Into the note</div><div class="cdw-acts">' +
      '<button type="button" class="cdw-btn" data-act="ins-text" title="Insert “' + esc(M.plainLine(c, Date.now(), cfg())) + '” at the cursor">Insert text</button>' +
      '<button type="button" class="cdw-btn" data-act="ins-live" title="A line that keeps itself up to date">Insert live line</button>' +
      '<button type="button" class="cdw-btn" data-act="copy">Copy</button>' +
      (navigator.share ? '<button type="button" class="cdw-btn" data-act="share">Share…</button>' : '') + '</div>' +
      '<p class="cdw-help">A live line ends in <code>@countdown!' + esc(c.id) + '</code>; while Countdowns is loaded it rewrites the words before the tag when the day changes.</p>';
    html += '<div class="cdw-sec">Options</div><div class="cdw-opts">' +
      toggleHtml('pin', c.pin, PIN_SVG + ' Pinned', 'Pinned cards stay on top, in your order') +
      (st.kind !== 'past' ? toggleHtml('rem', c.rem, BELL_SVG + ' Remind me on the day', remHint(c)) : '') + '</div>';
    if (st.kind === 'past') {
      html += '<div class="cdw-acts"><button type="button" class="cdw-btn" data-act="to-up">Count up since</button>' +
        '<button type="button" class="cdw-btn danger" data-act="del-now">Delete</button></div>';
    }
    return html;
  }
  function remHint(c) {
    var at = c.tm && c.tm < '09:00' ? M.fmtTime(c.tm, h12()) : M.fmtTime('09:00', h12());
    var perm = notifState();
    return 'At ' + at + (c.tz ? ' ' + M.zoneCity(c.tz) + ' time' : '') + ', while the app is open' +
      (perm === 'denied' ? ' — notifications are blocked, so a note shows instead' : perm === 'granted' ? '' : ' — as a notification once you allow them');
  }
  function toggleHtml(act, on, label, hint) {
    return '<button type="button" class="cdw-tog' + (on ? ' on' : '') + '" data-act="' + act + '" role="switch" aria-checked="' + !!on + '">' +
      '<span class="cdw-tog-tx"><span class="cdw-tog-l">' + label + '</span>' + (hint ? '<span class="cdw-tog-h">' + esc(hint) + '</span>' : '') + '</span>' +
      '<span class="cdw-sw" aria-hidden="true"><i></i></span></button>';
  }

  // ---- add / edit form ---------------------------------------------------------------------
  function nextColor() {
    var used = {};
    S().cards.forEach(function (c) { used[c.col] = (used[c.col] || 0) + 1; });
    var best = M.PALETTE[0];
    M.PALETTE.forEach(function (c) { if ((used[c] || 0) < (used[best] || 0)) best = c; });
    return best;
  }
  function formFrom(c, preset) {
    var src = c || preset || {};
    return {
      id: c ? c.id : null, t: c ? c.t : (preset ? preset.t : ''), e: src.e || '', col: src.col || nextColor(),
      d: src.d != null ? src.d : M.addDays(localToday(), 7), tm: src.tm || '', tz: src.tz || '', rep: src.rep || 'n', up: !!src.up,
      un: src.un || 'auto', wdo: !!src.wdo, yk: src.yk != null ? src.yk : '', rem: !!src.rem, pin: !!src.pin, del: false,
    };
  }
  function seg(act, opts, cur, cls) {
    return '<div class="cdw-seg' + (cls ? ' ' + cls : '') + '" role="group">' + opts.map(function (o) {
      var on = String(o[0]) === String(cur);
      return '<button type="button" class="' + (on ? 'on' : '') + '" data-act="' + act + '" data-v="' + o[0] + '" aria-pressed="' + on + '">' + o[1] + '</button>';
    }).join('') + '</div>';
  }
  function formCard(f) {
    return { id: f.id || 'preview', t: M.cleanText(f.t, 80) || 'Countdown', e: M.cleanText(f.e, 16), col: f.col, d: f.d, tm: M.isTime(f.tm) ? f.tm : '',
      tz: M.validZone(f.tz) ? f.tz : '', rep: f.rep, up: f.up, un: f.un, wdo: f.wdo && (f.un === 'auto' || f.un === 'd'), yk: f.rep === 'y' ? f.yk : '',
      rem: f.rem, pin: f.pin, o: 0, c: nowS(), u: 0, pu: 0 };
  }
  function previewText(f) {
    if (!M.isKey(f.d)) return 'Pick a date';
    var c = formCard(f);
    return M.lineBody(c, Date.now(), cfg(), false);
  }
  function zoneHint(f) {
    var tz = (f.tz || '').trim();
    if (!tz) return 'Follows your device’s clock, wherever you are.';
    if (!M.validZone(tz)) return '<span class="bad">Unknown time zone — try a city like “Europe/Lisbon”.</span>';
    var now = Date.now(), p = M.partsIn(tz, now), t = ('0' + p.h).slice(-2) + ':' + ('0' + p.mi).slice(-2);
    var s = 'Now ' + M.fmtTime(t, h12()) + ' in ' + M.zoneCity(tz) + ' (' + M.fmtOffset(M.offsetAt(tz, now)) + ')';
    if (M.isKey(f.d) && M.isTime(f.tm)) {
      var at = M.wallToMs(f.d, f.tm, tz), lk = M.dayIn('', at), l = new Date(at);
      var lt = ('0' + l.getHours()).slice(-2) + ':' + ('0' + l.getMinutes()).slice(-2);
      if (M.offsetAt(tz, at) !== M.offsetAt('', at)) s += ' · ' + M.fmtTime(f.tm, h12()) + ' there is ' + M.fmtDate(lk) + ', ' + M.fmtTime(lt, h12()) + ' here';
    }
    return esc(s);
  }
  function zoneList() {
    var z = null;
    try { if (Intl.supportedValuesOf) z = Intl.supportedValuesOf('timeZone'); } catch (e) {}
    if (!z || !z.length) z = FALLBACK_ZONES;
    return z;
  }
  function ensureZones() {
    if (!P || P.el.querySelector('#cdw-zones')) return;
    var dl = document.createElement('datalist');
    dl.id = 'cdw-zones';
    var now = Date.now();
    dl.innerHTML = zoneList().map(function (z) {
      return '<option value="' + esc(z) + '">' + esc(M.zoneCity(z) + ' · ' + M.fmtOffset(M.offsetAt(z, now))) + '</option>';
    }).join('');
    P.el.appendChild(dl);
  }
  function editHtml() {
    var f = P.form, c = f.id ? find(f.id) : null;
    var html = '<div class="cdw-vhead"><button type="button" class="cdw-back" data-act="back" aria-label="Back" title="Back">‹</button>' +
      '<div class="cdw-tx"><span class="cdw-title big">' + (c ? 'Edit countdown' : 'New countdown') + '</span></div></div>';
    html += '<div class="cdw-preview cdw-c-' + f.col + '" aria-live="polite">' + esc(previewText(f)) + '</div>';
    html += '<div class="cdw-form cdw-c-' + f.col + '">' +
      '<label class="cdw-lbl" for="cdw-f-t">Title</label>' +
      '<input id="cdw-f-t" class="cdw-in" data-f="t" maxlength="80" autocomplete="off" enterkeyhint="done" placeholder="e.g. Lisbon trip" value="' + esc(f.t) + '">' +
      '<div class="cdw-lbl">Emoji</div><div class="cdw-icons">' +
        '<input class="cdw-in cdw-icon-in" data-f="e" maxlength="16" autocomplete="off" aria-label="Emoji — type any" title="Type any emoji" placeholder="🙂" value="' + esc(f.e) + '">' +
        EMOJIS.map(function (ic) { return '<button type="button" class="cdw-ic' + (ic === f.e ? ' on' : '') + '" data-act="f-e" data-v="' + esc(ic) + '" aria-label="' + esc(ic) + '">' + esc(ic) + '</button>'; }).join('') +
      '</div>' +
      '<div class="cdw-lbl">Color</div><div class="cdw-sw-row">' + M.PALETTE.map(function (col) {
        return '<button type="button" class="cdw-swb cdw-c-' + col + (col === f.col ? ' on' : '') + '" data-act="f-col" data-v="' + col + '" aria-pressed="' + (col === f.col) + '" aria-label="' + COLOR_NAMES[col] + '" title="' + COLOR_NAMES[col] + '"><span></span></button>';
      }).join('') + '</div>' +
      '<div class="cdw-row2">' +
        '<label class="cdw-fld"><span class="cdw-lbl">' + (f.rep === 'y' && f.yk === 'age' ? 'Date (birth date)' : f.up ? 'Since' : 'Date') + '</span>' +
          '<input class="cdw-in" type="date" data-f="d" min="1000-01-01" max="9999-12-31" value="' + esc(M.isKey(f.d) ? f.d : '') + '"></label>' +
        '<label class="cdw-fld"><span class="cdw-lbl">Time <small>optional</small></span><span class="cdw-inrow">' +
          '<input class="cdw-in" type="time" data-f="tm" value="' + esc(f.tm) + '">' +
          '<button type="button" class="cdw-ib sm" data-act="f-tm-x" aria-label="All day (clear the time)" title="All day"' + (f.tm ? '' : ' hidden') + '>×</button></span></label>' +
      '</div>' +
      '<label class="cdw-lbl" for="cdw-f-tz">Time zone</label><div class="cdw-inrow">' +
        '<input id="cdw-f-tz" class="cdw-in" data-f="tz" list="cdw-zones" autocomplete="off" spellcheck="false" placeholder="Your local time" value="' + esc(f.tz) + '">' +
        '<button type="button" class="cdw-ib sm" data-act="f-tz-x" aria-label="Use local time" title="Local time"' + (f.tz ? '' : ' hidden') + '>×</button>' +
        '<button type="button" class="cdw-btn sm" data-act="f-tz-me" title="Pin it to this zone"' + (f.tz ? ' hidden' : '') + '>Mine</button>' +
      '</div><p class="cdw-help" data-hint="tz">' + zoneHint(f) + '</p>' +
      '<div class="cdw-lbl">Repeats</div>' + seg('f-rep', [['n', 'Once'], ['y', 'Yearly'], ['m', 'Monthly'], ['w', 'Weekly']], f.rep);
    if (f.rep === 'y') {
      html += '<div class="cdw-lbl">Year count</div>' + seg('f-yk', [['age', 'Age · “turns 30”'], ['anniv', '“10th anniversary”'], ['', 'None']], f.yk);
      if (f.yk) html += '<p class="cdw-help">Counted from the year of the date' + (f.yk === 'age' ? ' — use the birth date.' : '.') + '</p>';
    }
    html += '<div class="cdw-lbl">Direction</div>' + seg('f-up', [['0', 'Count down to it'], ['1', 'Count up since']], f.up ? '1' : '0');
    html += '<div class="cdw-lbl">Show as</div>' + seg('f-un', UNIT_OPTS, f.un, 'wrap');
    if (f.un === 'auto' || f.un === 'd') html += toggleHtml('f-wdo', f.wdo, 'Only count weekdays', 'Skips ' + weekendWords() + ' in the day count');
    if (f.un === 'wd') html += '<p class="cdw-help">Workdays left, counting today, up to the day before.</p>';
    html += toggleHtml('f-rem', f.rem, BELL_SVG + ' Remind me on the day', 'At 9:00' + (f.tm && f.tm < '09:00' ? ' (or at ' + M.fmtTime(f.tm, h12()) + ')' : '') + ' while the app is open') +
      toggleHtml('f-pin', f.pin, PIN_SVG + ' Pinned', 'Pinned cards stay on top');
    html += '<div class="cdw-frow">' +
      (c ? '<button type="button" class="cdw-btn danger" data-act="f-del">Delete</button>' : '') +
      '<span class="cdw-sp"></span><button type="button" class="cdw-btn" data-act="back">Cancel</button>' +
      '<button type="button" class="cdw-btn primary" data-act="f-save">' + (c ? 'Save' : 'Add') + '</button></div>';
    if (c && f.del) {
      html += '<div class="cdw-confirm" role="alert"><p>Delete “' + esc(c.t) + '”? This can’t be undone.</p>' +
        '<div class="cdw-frow"><span class="cdw-sp"></span><button type="button" class="cdw-btn" data-act="f-del-no">Keep it</button>' +
        '<button type="button" class="cdw-btn danger solid" data-act="f-del-yes">Delete</button></div></div>';
    }
    return html + '</div>';
  }
  function weekendWords() { return ({ ss: 'Saturdays and Sundays', fs: 'Fridays and Saturdays', s: 'Sundays' })[cfg().we] || 'weekends'; }

  // ---- settings ----------------------------------------------------------------------------
  function notifState() {
    try { return window.Notification ? Notification.permission : 'unsupported'; } catch (e) { return 'unsupported'; }
  }
  function settingsHtml() {
    var s = S(), loc = api.local(), perm = notifState();
    var size = JSON.stringify(M.serialize(s)).length;
    var html = '<div class="cdw-vhead"><button type="button" class="cdw-back" data-act="back" aria-label="Back" title="Back">‹</button>' +
      '<div class="cdw-tx"><span class="cdw-title big">Settings</span></div></div>';
    html += '<div class="cdw-lbl">Weekend</div>' + seg('cfg-we', WEEKEND_OPTS, s.cfg.we) +
      '<p class="cdw-help">For workdays and “only count weekdays”. Synced.</p>';
    html += '<div class="cdw-sec">Live lines</div>' +
      toggleHtml('live', loc.live, 'Keep live lines up to date', 'In the open note, when the day changes or you switch notes (this device)') +
      '<button type="button" class="cdw-btn wide" data-act="refresh">Update live lines in this note now</button>';
    html += '<div class="cdw-sec">Reminders</div><p class="cdw-help">' +
      (perm === 'granted' ? '✓ Notifications are on for this site. Reminders show while the app is open.'
        : perm === 'denied' ? 'Notifications are blocked for this site, so reminders show as a note in the app.'
        : perm === 'unsupported' ? 'This browser can’t show notifications; reminders show as a note in the app.'
        : 'Reminders show as a note in the app. Allow notifications to see them while you’re elsewhere in the app.') + '</p>' +
      (perm === 'default' ? '<button type="button" class="cdw-btn wide" data-act="notify">Allow notifications</button>' : '');
    html += '<p class="cdw-help foot">Saved on this device and synced to your other devices when sync is on. ' +
      M.plural(s.cards.length, 'countdown') + ' · ' + (size < 1024 ? size + ' B' : (size / 1024).toFixed(1) + ' KB') + '.</p>';
    return html;
  }

  // ---- render --------------------------------------------------------------------------------
  function sigOf() {
    var now = Date.now();
    return localToday() + '|' + S().cards.map(function (c) { var st = M.status(c, now); return c.id + st.kind + st.occ; }).join(',');
  }
  function focusKey(el) {
    if (!el || !el.getAttribute) return null;
    var act = el.getAttribute('data-act') || el.getAttribute('data-drag') && 'drag';
    return act ? act + '|' + (el.getAttribute('data-id') || el.getAttribute('data-drag') || '') + '|' + (el.getAttribute('data-v') || '') : null;
  }
  function render() {
    if (!P) return;
    P.dirty = false;
    if (P.view === 'edit' && !P.form) P.view = 'home';
    var ae = document.activeElement, fk = ae && ae !== P.main && P.main.contains(ae) ? focusKey(ae) : null;
    var hadFocus = !!(ae && P.main.contains(ae)), moved = false;
    var html = P.view === 'detail' ? detailHtml() : P.view === 'edit' ? editHtml() : P.view === 'settings' ? settingsHtml() : homeHtml();
    var keep = P.shown === P.view ? P.main.scrollTop : 0;
    P.main.innerHTML = html;
    P.main.scrollTop = keep;
    P.shown = P.view;
    P.sig = sigOf(); P.sigAt = Date.now();
    var sb = P.el.querySelector('.cdw-hbtn[data-act="settings"]');
    if (sb) sb.classList.toggle('on', P.view === 'settings');
    if (P.view === 'edit') ensureZones();
    if (fk) {
      var els = P.main.querySelectorAll('[data-act],[data-drag]');
      for (var i = 0; i < els.length; i++) if (focusKey(els[i]) === fk) { try { els[i].focus({ preventScroll: true }); moved = true; } catch (e) {} break; }
    }
    // The focused control went away with the old view: keep focus (and Escape) in the panel.
    if (hadFocus && !moved && !P.el.contains(document.activeElement)) try { P.main.focus({ preventScroll: true }); } catch (e) {}
    armTick();
  }
  function go(view) {
    if (!P) return;
    if (view !== 'edit') P.form = null;
    P.view = view;
    render();
  }
  // Rewrite the ticking values in place (no re-render).
  function tickValues() {
    if (!P) return false;
    var now = Date.now(), any = false, els = P.main.querySelectorAll('[data-tick]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i], c = find(el.getAttribute('data-tick'));
      if (!c) continue;
      var st = M.status(c, now), kind = el.getAttribute('data-tk'), html;
      if (kind === 'exact') html = esc(M.hmWords(st.ms));
      else html = valueInner(c, st, kind === 'hero');
      if (el.innerHTML !== html) el.innerHTML = html;
      if (ticks(c, st)) any = true;
    }
    return any;
  }
  function needsSeconds() {
    if (!P) return false;
    var now = Date.now(), els = P.main.querySelectorAll('[data-tick]');
    for (var i = 0; i < els.length; i++) {
      var c = find(els[i].getAttribute('data-tick'));
      if (c && els[i].getAttribute('data-tk') !== 'exact' && ticks(c, M.status(c, now))) return true;
    }
    return false;
  }
  function armTick() {
    if (!P) return;
    clearTimeout(P.tickT); P.tickT = 0;
    if (document.hidden || isMin()) return;
    var sec = needsSeconds(), ms = sec ? 1000 - (Date.now() % 1000) + 15 : 30000 - (Date.now() % 30000) + 50;
    P.tickT = setTimeout(onTick, ms);
  }
  function onTick() {
    if (!P) return;
    P.tickT = 0;
    if (document.hidden || isMin()) return;
    var busy = P.view === 'edit' || P.drag || P.ptr, now = Date.now();
    // The order / states only change at day boundaries and event times: check every ~15 s.
    if (!busy && (P.dirty || (now - (P.sigAt || 0) > 15000 && sigOf() !== P.sig))) { render(); return; }
    if (now - (P.sigAt || 0) > 15000) P.sigAt = now;
    tickValues();
    armTick();
  }

  // ---- actions ---------------------------------------------------------------------------------
  function openDetail(id) {
    if (!find(id)) return;
    P.detail = id; P.view = 'detail';
    render();
    P.main.scrollTop = 0;
  }
  function openForm(c, preset) {
    if (!c && S().cards.length >= M.MAX_CARDS) { toast('That’s ' + M.MAX_CARDS + ' countdowns — delete some first', 'error', 2600); return; }
    P.back = P.view === 'detail' ? 'detail' : P.view === 'settings' ? 'settings' : 'home';
    P.form = formFrom(c, preset);
    P.view = 'edit';
    render();
    P.main.scrollTop = 0;
    if (!coarse()) {
      var inp = P.main.querySelector(preset && !preset.d ? '[data-f="d"]' : '[data-f="t"]');
      if (inp) try { inp.focus(); } catch (e) {}
    }
  }
  function formBack() {
    var b = P.back || 'home';
    if (b === 'detail' && !find(P.detail)) b = 'home';
    go(b);
  }
  function saveForm() {
    var f = P.form;
    if (!f) return;
    var t = M.cleanText(f.t, 80);
    if (!t) { toast('Give it a name', 'error', 1800); focusField('t'); return; }
    if (!M.isKey(f.d)) { toast('Pick a date', 'error', 1800); focusField('d'); return; }
    var tz = (f.tz || '').trim();
    if (tz && !M.validZone(tz)) { toast('Unknown time zone', 'error', 1800); focusField('tz'); return; }
    var fields = { t: t, e: f.e, col: f.col, d: f.d, tm: M.isTime(f.tm) ? f.tm : '', tz: tz, rep: f.rep, up: f.up, un: f.un,
      wdo: f.wdo, yk: f.rep === 'y' ? f.yk : '', rem: f.rem };
    var ns = nowS(), s = S(), c = f.id ? find(f.id) : null;
    if (f.id && !c) { toast('That countdown no longer exists', 'error'); go('home'); return; }
    if (c) {
      M.updateCard(c, fields, ns);
      if (!!f.pin !== c.pin) M.setPin(s, c.id, f.pin, ns);
      toast('Saved', 'success', 1200);
    } else {
      c = M.makeCard(fields, newId(), ns, localToday());
      if (!c) return;
      s.cards.push(c);
      if (f.pin) M.setPin(s, c.id, true, ns);
      toast('Added “' + c.t + '”', 'success', 1400);
    }
    api.persist();
    if (c.rem) askNotify();
    api.refreshOpenNote(false);
    if (!f.id) { P.detail = c.id; P.back = 'detail'; }
    formBack();
  }
  function focusField(k) { var el = P.main.querySelector('[data-f="' + k + '"]'); if (el) try { el.focus(); } catch (e) {} }
  function deleteCard(c) {
    M.removeCard(S(), c.id, nowS());
    api.persist();
    toast('Deleted “' + c.t + '”', 'info', 1800);
    if (F && F.id === c.id) closeFocus();
    P.form = null;
    go('home');
  }
  function togglePin(c) {
    M.setPin(S(), c.id, !c.pin, nowS());
    api.persist();
    haptic(8);
    render();
  }
  function toggleRem(c) {
    M.updateCard(c, { rem: !c.rem }, nowS());
    api.persist();
    if (c.rem) askNotify();
    render();
  }
  function askNotify(cb) {
    try {
      if (!window.Notification || Notification.permission !== 'default') { if (cb) cb(); return; }
      Promise.resolve(Notification.requestPermission()).then(function (p) {
        toast(p === 'granted' ? 'Notifications on — you’ll get a reminder on the day' : 'Notifications off — a note shows in the app instead', p === 'granted' ? 'success' : 'info', 2600);
        if (cb) cb(); else if (P) render();
      }, function () {});
    } catch (e) { if (cb) cb(); }
  }
  function editorOk() {
    var ed = Cade.editor;
    if (!ed) return null;
    if (ed.state.readOnly) { toast('Read-only mode — editing is locked', 'error', 2000); return null; }
    return ed;
  }
  function insertText(c) {
    var ed = editorOk();
    if (!ed) return;
    var text = M.plainLine(c, Date.now(), cfg()), sel = ed.state.selection.main;
    ed.dispatch({ changes: { from: sel.from, to: sel.to, insert: text }, selection: { anchor: sel.from + text.length }, scrollIntoView: true, userEvent: 'input.countdowns' });
    toast('Inserted — Ctrl+Z to undo', 'success', 1600);
  }
  function insertLive(c) {
    var ed = editorOk();
    if (!ed) return;
    var text = M.liveLine(c, Date.now(), cfg()), doc = ed.state.doc, line = doc.lineAt(ed.state.selection.main.head);
    var plan = M.insertPlan(line.text, line.from, line.to, text);
    ed.dispatch({ changes: { from: plan.from, to: plan.to, insert: plan.insert }, selection: { anchor: plan.from + plan.cursor }, scrollIntoView: true, userEvent: 'input.countdowns' });
    toast(api.local().live ? 'Live line inserted — it updates itself' : 'Live line inserted — turn on “Keep live lines up to date” in ⚙', 'success', 2400);
  }
  function copyText(text) {
    var done = function () { toast('Copied', 'success', 1200); };
    var fallback = function () {
      try {
        var ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        var okc = document.execCommand('copy');
        ta.remove();
        if (okc) done(); else toast('Couldn’t copy', 'error');
      } catch (e) { toast('Couldn’t copy', 'error'); }
    };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
      else fallback();
    } catch (e) { fallback(); }
  }
  function shareCard(c) {
    var text = M.shareText(c, Date.now(), cfg(), h12());
    try { navigator.share({ text: text }).catch(function () {}); } catch (e) { copyText(text); }
  }
  function toUp(c) {
    M.updateCard(c, { up: true }, nowS());
    api.persist();
    toast('Now counting up since ' + M.fmtDate(c.d, true), 'success', 2000);
    render();
  }
  function movePin(id, d) {
    var ids = M.sections(S(), Date.now()).pinned.map(function (x) { return x.card.id; }), i = ids.indexOf(id), j = i + d;
    if (i < 0 || j < 0 || j >= ids.length) return;
    ids[i] = ids[j]; ids[j] = id;
    M.setPinOrder(S(), ids, nowS());
    api.persist();
    render();
    var g = P.main.querySelector('[data-drag="' + id + '"]');
    if (g) try { g.focus({ preventScroll: false }); } catch (e) {}
  }

  // ---- events -------------------------------------------------------------------------------------
  function onClick(e) {
    if (!P) return;
    var b = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
    if (!b || !P.el.contains(b) || b.disabled) return;
    var act = b.getAttribute('data-act'), id = b.getAttribute('data-id'), v = b.getAttribute('data-v'), f = P.form, c;
    switch (act) {
      case 'open': openDetail(id); break;
      case 'back': if (P.view === 'edit') formBack(); else go('home'); break;
      case 'add': openForm(null); break;
      case 'settings': go(P.view === 'settings' ? 'home' : 'settings'); break;
      case 'preset': openForm(null, presets()[+v]); break;
      case 'past': prefs.past = !prefs.past; savePrefs(); render(); break;
      case 'note-x': api.local().note = P.noteSig || ''; api.saveLocal(); render(); break;
      case 'edit': if ((c = find(id))) openForm(c); break;
      case 'focus': openFocus(id || P.detail); break;
      case 'ins-text': if ((c = find(P.detail))) insertText(c); break;
      case 'ins-live': if ((c = find(P.detail))) insertLive(c); break;
      case 'copy': if ((c = find(P.detail))) copyText(M.shareText(c, Date.now(), cfg(), h12())); break;
      case 'share': if ((c = find(P.detail))) shareCard(c); break;
      case 'pin': if ((c = find(P.detail))) togglePin(c); break;
      case 'rem': if ((c = find(P.detail))) toggleRem(c); break;
      case 'to-up': if ((c = find(P.detail))) toUp(c); break;
      case 'del-now': if ((c = find(P.detail))) deleteCard(c); break;
      // settings
      case 'cfg-we': M.setCfg(S(), { we: v }, nowS()); api.persist(); render(); break;
      case 'live': api.local().live = !api.local().live; api.saveLocal(); if (api.local().live) api.refreshOpenNote(false); render(); break;
      case 'refresh':
        api.refreshOpenNote(true).then(function (n) { toast(n ? 'Updated ' + M.plural(n, 'live line') : 'No live lines to update in this note', n ? 'success' : 'info', 1800); });
        break;
      case 'notify': askNotify(); break;
      // form
      case 'f-e': if (f) { f.e = v; render(); } break;
      case 'f-col': if (f) { f.col = v; render(); } break;
      case 'f-tm-x': if (f) { f.tm = ''; render(); } break;
      case 'f-tz-x': if (f) { f.tz = ''; render(); } break;
      case 'f-tz-me': if (f) { f.tz = deviceZone(); render(); } break;
      case 'f-rep': if (f) { f.rep = v; if (v === 'y' && f.yk === '' && !f.id) f.yk = 'age'; render(); } break;
      case 'f-yk': if (f) { f.yk = v; render(); } break;
      case 'f-up': if (f) { f.up = v === '1'; render(); } break;
      case 'f-un': if (f) { f.un = v; render(); } break;
      case 'f-wdo': if (f) { f.wdo = !f.wdo; render(); } break;
      case 'f-rem': if (f) { f.rem = !f.rem; render(); } break;
      case 'f-pin': if (f) { f.pin = !f.pin; render(); } break;
      case 'f-save': saveForm(); break;
      case 'f-del': if (f) { f.del = true; render(); var cf = P.main.querySelector('.cdw-confirm'); if (cf && cf.scrollIntoView) cf.scrollIntoView({ block: 'nearest' }); } break;
      case 'f-del-no': if (f) { f.del = false; render(); } break;
      case 'f-del-yes': if (f && (c = find(f.id))) deleteCard(c); break;
    }
  }
  function onInput(e) {
    var t = e.target, f = P && P.form, k;
    if (!P || !f || !(k = t.getAttribute('data-f'))) return;
    f[k] = t.value;
    if (k === 'e') {
      var ics = P.main.querySelectorAll('.cdw-ic');
      for (var i = 0; i < ics.length; i++) ics[i].classList.toggle('on', ics[i].getAttribute('data-v') === t.value.trim());
    }
    var pv = P.main.querySelector('.cdw-preview');
    if (pv) pv.textContent = previewText(f);
    if (k === 'tz' || k === 'tm' || k === 'd') {
      var h = P.main.querySelector('[data-hint="tz"]');
      if (h) h.innerHTML = zoneHint(f);
      syncClears(f);
    }
  }
  // Show / hide the × and “Mine” buttons in place. Never re-render here: a
  // change event fires on blur, between the mousedown and the click on
  // whatever was tapped next, and a re-render would swallow that click.
  function syncClears(f) {
    var q = function (a) { return P.main.querySelector('[data-act="' + a + '"]'); }, set = function (el, hide) { if (el && el.hidden !== hide) el.hidden = hide; };
    set(q('f-tm-x'), !f.tm);
    set(q('f-tz-x'), !f.tz);
    set(q('f-tz-me'), !!f.tz);
  }
  function onChange(e) {
    var t = e.target, f = P && P.form, k = t && t.getAttribute && t.getAttribute('data-f');
    if (!f || !k) return;
    if (f[k] !== t.value) onInput(e);   // some pickers only fire change
  }
  function onKey(e) {
    if (!P || isMin() || F) return;
    var t = e.target, tag = t.tagName, k = e.key;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      e.stopPropagation();   // typing here must not reach the editor's shortcuts
      if (k === 'Enter' && tag === 'INPUT' && !e.isComposing) { e.preventDefault(); if (P.view === 'edit') saveForm(); else t.blur(); }
      else if (k === 'Escape') { e.preventDefault(); t.blur(); try { P.main.focus({ preventScroll: true }); } catch (x) {} }
      return;
    }
    if (t.getAttribute && t.getAttribute('data-drag') && (k === 'ArrowUp' || k === 'ArrowDown')) {
      e.preventDefault(); e.stopPropagation();
      movePin(t.getAttribute('data-drag'), k === 'ArrowUp' ? -1 : 1);
      return;
    }
    if (k === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (P.view === 'edit') { if (P.form && P.form.del) { P.form.del = false; render(); } else formBack(); }
      else if (P.view !== 'home') go('home');
      else close();
    }
  }

  // ---- drag to reorder pinned cards (the grip captures the pointer) ----
  function onPointerDown(e) {
    if (!P) return;
    P.ptr = true;
    var g = e.target && e.target.closest ? e.target.closest('[data-drag]') : null;
    if (!g || P.view !== 'home' || P.drag || (e.button && e.button !== 0)) return;
    var row = g.closest('.cdw-card'), list = row && row.parentNode;
    if (!list) return;
    e.preventDefault();
    var rows = [].slice.call(list.querySelectorAll('.cdw-card')), from = rows.indexOf(row);
    var pitch = rows.length > 1 ? rows[1].getBoundingClientRect().top - rows[0].getBoundingClientRect().top : row.offsetHeight;
    P.drag = { g: g, row: row, rows: rows, from: from, to: from, y0: e.clientY, s0: P.main.scrollTop, pitch: pitch || 64, pid: e.pointerId };
    try { g.setPointerCapture(e.pointerId); } catch (x) {}
    row.classList.add('lift');
    P.el.classList.add('cdw-dragging');
    g.addEventListener('pointermove', onDragMove);
    g.addEventListener('pointerup', onDragEnd);
    g.addEventListener('pointercancel', onDragEnd);
    haptic(8);
  }
  function onPointerUp() { if (P) P.ptr = false; }
  function onDragMove(e) {
    var d = P && P.drag;
    if (!d || e.pointerId !== d.pid) return;
    e.preventDefault();
    var mr = P.main.getBoundingClientRect();
    if (e.clientY < mr.top + 28) P.main.scrollTop -= 8;
    else if (e.clientY > mr.bottom - 28) P.main.scrollTop += 8;
    var dy = e.clientY - d.y0 + (P.main.scrollTop - d.s0);
    var to = Math.max(0, Math.min(d.rows.length - 1, d.from + Math.round(dy / d.pitch)));
    d.row.style.transform = 'translateY(' + dy + 'px)';
    if (to === d.to) return;
    d.to = to;
    d.rows.forEach(function (r, i) {
      if (r === d.row) return;
      var s = d.from < to && i > d.from && i <= to ? -d.pitch : to < d.from && i >= to && i < d.from ? d.pitch : 0;
      r.style.transform = s ? 'translateY(' + s + 'px)' : '';
    });
    haptic(4);
  }
  function endDrag() {
    var d = P && P.drag;
    if (!d) return null;
    P.drag = null;
    d.g.removeEventListener('pointermove', onDragMove);
    d.g.removeEventListener('pointerup', onDragEnd);
    d.g.removeEventListener('pointercancel', onDragEnd);
    try { d.g.releasePointerCapture(d.pid); } catch (x) {}
    P.el.classList.remove('cdw-dragging');
    return d;
  }
  function onDragEnd(e) {
    var d = endDrag();
    if (!d) return;
    P.ptr = false;
    if (e.type === 'pointerup' && d.to !== d.from) {
      var ids = d.rows.map(function (r) { return r.getAttribute('data-id'); });
      ids.splice(d.to, 0, ids.splice(d.from, 1)[0]);
      M.setPinOrder(S(), ids, nowS());
      api.persist();
    }
    render();
  }

  // ---- data changes from elsewhere (another device, the day rolling over, a reminder) ----
  function onData() {
    if (!P) { if (F) focusRender(); return; }
    if (P.view === 'edit' && P.form && P.form.id && !find(P.form.id)) {
      P.form = null; P.view = 'home';
      toast('That countdown was deleted on another device');
    }
    if (P.view === 'detail' && !find(P.detail)) P.view = 'home';
    if (F && !find(F.id)) closeFocus();
    else if (F) focusRender();
    if (isMin() || document.hidden || P.drag || P.view === 'edit') { P.dirty = true; return; }
    render();
  }
  function onVis() {
    if (!P) return;
    if (document.hidden) { clearTimeout(P.tickT); P.tickT = 0; }
    else if (!isMin()) { if (P.dirty || sigOf() !== P.sig) { if (P.view !== 'edit' && !P.drag) render(); else armTick(); } else { tickValues(); armTick(); } }
  }
  function onMinimize() {
    if (!P) return;
    clearTimeout(P.tickT); P.tickT = 0;
    if (P.drag) { endDrag(); P.dirty = true; }
  }
  function onRestore() { if (P) { if (P.view !== 'edit') render(); else armTick(); } }

  // =========================================================================
  // Focus view
  // =========================================================================
  function fsEl() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  function canFs() { return !!(document.fullscreenEnabled || document.webkitFullscreenEnabled); }
  function wakeAcquire() {
    if (!F || !navigator.wakeLock || !navigator.wakeLock.request || F.wake || document.visibilityState !== 'visible') return;
    var f = F;
    try {
      navigator.wakeLock.request('screen').then(function (lock) {
        if (F !== f) { try { lock.release(); } catch (e) {} return; }
        f.wake = lock;
        lock.addEventListener('release', function () { if (f.wake === lock) f.wake = null; });
      }, function () {});
    } catch (e) {}
  }
  function wakeRelease(f) {
    if (f && f.wake) { var l = f.wake; f.wake = null; try { var r = l.release(); if (r && r.catch) r.catch(function () {}); } catch (e) {} }
  }
  function toggleFs() {
    if (!F) return;
    try {
      if (fsEl()) { var x = document.exitFullscreen || document.webkitExitFullscreen; if (x) { var r = x.call(document); if (r && r.catch) r.catch(function () {}); } }
      else { var fn = F.el.requestFullscreen || F.el.webkitRequestFullscreen; if (fn) { var r2 = fn.call(F.el); if (r2 && r2.catch) r2.catch(function () {}); } }
    } catch (e) {}
  }
  function unitBox(n, label, cls) { return '<div class="cdw-fv-u' + (cls ? ' ' + cls : '') + '"><b>' + n + '</b><span>' + label + '</span></div>'; }
  function clockHtml(c, st) {
    var t = M.dhms(st.ms), p = function (n) { return (n < 10 ? '0' : '') + n; };
    if (st.kind === 'today' && !(st.timed && st.ms > 0)) return '<div class="cdw-fv-today">Today!</div>';
    if (st.kind === 'past') return '<div class="cdw-fv-clock one">' + unitBox(st.days, st.days === 1 ? 'day ago' : 'days ago') + '</div>';
    var parts = [];
    if (t.d) parts.push(unitBox(t.d, t.d === 1 ? 'day' : 'days', 'd'));
    parts.push(unitBox(tab(p(t.h)), t.h === 1 ? 'hour' : 'hours'));
    parts.push(unitBox(tab(p(t.m)), t.m === 1 ? 'minute' : 'minutes'));
    parts.push(unitBox(tab(p(t.s)), t.s === 1 ? 'second' : 'seconds', 's'));
    return '<div class="cdw-fv-clock n' + parts.length + '">' + parts.join('') + '</div>';
  }
  function focusSub(c, st) {
    var when = M.whenLine(c, st.occ, h12(), true), ys = M.yearSuffix(c, st), ms = M.milestone(c, st), lead;
    if (st.kind === 'today') lead = st.timed && st.ms > 0 ? 'today · until' : 'it’s the day';
    else if (st.kind === 'past') lead = 'was';
    else if (st.kind === 'up') lead = 'since';
    else lead = 'until';
    return '<span>' + lead + '</span> ' + esc(when) + (ys ? ' · <b>' + esc(ys) + '</b>' : '') + (ms ? ' · <b>🎉 ' + esc(ms) + '</b>' : '');
  }
  function focusRender() {
    if (!F) return;
    var c = find(F.id);
    if (!c) { closeFocus(); return; }
    F.order = M.flatOrder(S(), Date.now());
    var i = F.order.indexOf(c.id), n = F.order.length, st = M.status(c, Date.now());
    F.el.className = 'cdw-fv cdw-c-' + c.col + (st.kind === 'today' ? ' is-today' : '') + (F.idle ? ' idle' : '');
    F.el.setAttribute('aria-label', c.t + ' — focus view');
    F.el.querySelector('.cdw-fv-emoji').textContent = c.e || '⏳';
    F.el.querySelector('.cdw-fv-title').textContent = c.t;
    F.el.querySelector('.cdw-fv-count').textContent = n > 1 ? (i + 1) + ' / ' + n : '';
    F.el.querySelector('[data-fv="prev"]').disabled = n < 2;
    F.el.querySelector('[data-fv="next"]').disabled = n < 2;
    var fsb = F.el.querySelector('[data-fv="fs"]');
    fsb.hidden = !canFs();
    focusTick(true);
  }
  function focusTick(full) {
    if (!F) return;
    clearTimeout(F.t); F.t = 0;
    var c = find(F.id);
    if (!c) return;
    var st = M.status(c, Date.now()), html = clockHtml(c, st), box = F.el.querySelector('.cdw-fv-num');
    if (box.innerHTML !== html) box.innerHTML = html;
    var sub = focusSub(c, st), sb = F.el.querySelector('.cdw-fv-sub');
    if (full || sb.innerHTML !== sub) sb.innerHTML = sub;
    var bar = F.el.querySelector('.cdw-fv-bar');
    bar.hidden = st.prog == null;
    if (st.prog != null) bar.firstChild.style.width = (st.prog * 100).toFixed(3) + '%';
    var k = (st.kind === 'today' ? 't' : st.kind) + st.occ;
    if (F.kind && F.kind !== k && !full) { F.kind = k; focusRender(); return; }
    F.kind = k;
    if (!document.hidden) F.t = setTimeout(function () { focusTick(false); }, 1000 - (Date.now() % 1000) + 15);
  }
  function focusStep(d) {
    if (!F || F.order.length < 2) return;
    var i = F.order.indexOf(F.id);
    F.id = F.order[(i + d + F.order.length) % F.order.length];
    F.kind = '';
    haptic(6);
    focusRender();
  }
  function focusIdle() {
    if (!F) return;
    clearTimeout(F.idleT);
    if (F.idle) { F.idle = false; F.el.classList.remove('idle'); }
    F.idleT = setTimeout(function () { if (F) { F.idle = true; F.el.classList.add('idle'); } }, 3500);
  }
  function onFocusKey(e) {
    if (!F) return;
    var k = e.key;
    if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); if (fsEl()) toggleFs(); else closeFocus(); return; }
    if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); focusStep(k === 'ArrowLeft' ? -1 : 1); focusIdle(); return; }
    if ((k === 'f' || k === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); e.stopPropagation(); toggleFs(); return; }
    // keep everything else away from the editor underneath (Tab still moves between the buttons)
    if (k !== 'Tab' && k !== 'Enter' && k !== ' ') e.stopPropagation();
    focusIdle();
  }
  function onFocusClick(e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-fv]') : null;
    focusIdle();
    if (!b || !F) return;
    var a = b.getAttribute('data-fv');
    if (a === 'close') closeFocus();
    else if (a === 'prev') focusStep(-1);
    else if (a === 'next') focusStep(1);
    else if (a === 'fs') toggleFs();
  }
  function onFocusDown(e) {
    if (!F) return;
    focusIdle();
    if (e.target.closest && e.target.closest('button')) return;
    F.sx = e.clientX; F.sy = e.clientY; F.st = Date.now();
  }
  function onFocusUp(e) {
    if (!F || F.sx == null) return;
    var dx = e.clientX - F.sx, dy = e.clientY - F.sy;
    F.sx = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4 && Date.now() - F.st < 800) focusStep(dx < 0 ? 1 : -1);
  }
  function onFocusVis() {
    if (!F) return;
    if (document.hidden) { clearTimeout(F.t); F.t = 0; }
    else { wakeAcquire(); focusTick(true); }
  }
  function openFocus(id) {
    if (!find(id)) return;
    if (F) { F.id = id; focusRender(); return; }
    var el = document.createElement('div');
    el.className = 'cdw-fv';
    el.setAttribute('data-cade-layer', '');   // (shown on this widget's own link, too)
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.tabIndex = -1;
    el.innerHTML =
      '<div class="cdw-fv-bar-top"><span class="cdw-fv-count"></span><span class="cdw-sp"></span>' +
        '<button type="button" class="cdw-fv-b" data-fv="fs" aria-label="Full screen (F)" title="Full screen (F)">' + FOCUS_SVG + '</button>' +
        '<button type="button" class="cdw-fv-b" data-fv="close" aria-label="Close (Esc)" title="Close (Esc)">×</button></div>' +
      '<button type="button" class="cdw-fv-b cdw-fv-nav prev" data-fv="prev" aria-label="Previous countdown (←)" title="Previous (←)">‹</button>' +
      '<button type="button" class="cdw-fv-b cdw-fv-nav next" data-fv="next" aria-label="Next countdown (→)" title="Next (→)">›</button>' +
      '<div class="cdw-fv-body"><div class="cdw-fv-emoji" aria-hidden="true"></div><div class="cdw-fv-title"></div>' +
        '<div class="cdw-fv-num" role="timer" aria-live="off"></div><div class="cdw-fv-sub"></div>' +
        '<div class="cdw-fv-bar" aria-hidden="true"><i></i></div></div>';
    document.body.appendChild(el);
    F = { el: el, id: id, order: [], t: 0, idle: false, idleT: 0, wake: null, kind: '', sx: null, prevFocus: document.activeElement };
    el.addEventListener('click', onFocusClick);
    el.addEventListener('pointerdown', onFocusDown);
    el.addEventListener('pointerup', onFocusUp);
    el.addEventListener('pointermove', function () { if (F && F.idle) focusIdle(); });
    document.addEventListener('keydown', onFocusKey, true);
    document.addEventListener('visibilitychange', onFocusVis);
    focusRender();
    focusIdle();
    wakeAcquire();
    try { el.focus({ preventScroll: true }); } catch (e) {}
  }
  function closeFocus() {
    var f = F;
    if (!f) return;
    F = null;
    clearTimeout(f.t); clearTimeout(f.idleT);
    wakeRelease(f);
    document.removeEventListener('keydown', onFocusKey, true);
    document.removeEventListener('visibilitychange', onFocusVis);
    if (fsEl() === f.el) { try { var x = document.exitFullscreen || document.webkitExitFullscreen; if (x) { var r = x.call(document); if (r && r.catch) r.catch(function () {}); } } catch (e) {} }
    f.el.remove();
    if (f.prevFocus && f.prevFocus.isConnected) try { f.prevFocus.focus({ preventScroll: true }); } catch (e) {}
    if (P) { if (P.view !== 'edit') render(); }
  }

  // =========================================================================
  // Open / close
  // =========================================================================
  function cleanup() {
    if (!P) return;
    endDrag();
    clearTimeout(P.tickT);
    if (P.off) P.off();
    document.removeEventListener('visibilitychange', onVis);
    P = null;
    if (F) closeFocus();
  }
  function close() {
    var el = document.getElementById(PANEL_ID);
    if (el) el.remove();
    cleanup();
  }
  function open() {
    Cade.closeAllMenus();
    if (document.getElementById(PANEL_ID)) { close(); return; }
    loadPrefs();
    var el = Cade.mkPanel(PANEL_ID, TITLE, '<div class="cdw-main"></div>');
    var tools = document.createElement('div');
    tools.className = 'cdw-tools';
    tools.innerHTML = '<button type="button" class="cdw-hbtn" data-act="add" title="New countdown" aria-label="New countdown">＋</button>' +
      '<button type="button" class="cdw-hbtn" data-act="settings" title="Settings" aria-label="Settings">⚙</button>';
    var head = el.querySelector('.cade-panel-head');
    if (head) head.insertBefore(tools, el.querySelector('.cade-panel-popbtn') || el.querySelector('.cade-panel-minbtn') || el.querySelector('.cade-panel-x'));
    tools.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    var main = el.querySelector('.cdw-main');
    main.tabIndex = -1;   // keeps keys (Escape) inside the panel after an input blurs
    P = { el: el, main: main, view: 'home', shown: '', detail: null, form: null, back: 'home', sig: '', noteSig: '',
      dirty: false, drag: null, ptr: false, tickT: 0, off: null };
    el._onClose = cleanup;
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    el.addEventListener('change', onChange);
    el.addEventListener('keydown', onKey);
    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointerup', onPointerUp);
    el.addEventListener('pointercancel', onPointerUp);
    el.addEventListener('cade-panel-minimize', onMinimize);
    el.addEventListener('cade-panel-restore', onRestore);
    document.addEventListener('visibilitychange', onVis);
    P.off = api.onChange(onData);
    render();
    api.checkReminders();
    api.refreshOpenNote(false);
  }

  api.ui = { open: open, close: close, focus: openFocus, closeFocus: closeFocus };
})();
