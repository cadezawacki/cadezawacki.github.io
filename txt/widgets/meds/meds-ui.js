/* Meds & Doses — the panel (loaded on first open by meds.js, which owns the data,
 * the merge and the background reminders; see the header there).
 *
 * Views: Today (next-dose banner, a timeline of the day's doses with one-tap
 * Take / Skip / Snooze and undo, as-needed doses with interval and 24-hour
 * checks), Meds (cards with supply countdowns; a detail page with the per-med
 * log, refills and counts), History (a month calendar tinted by adherence and
 * the day's doses), Charts (adherence per week / month, dose timing, as-needed
 * use with the rolling 24-hour total, supply over time) and Report (a printable
 * summary for a date range that can also go into the note as Markdown).
 *
 * Rendering: each view is a list of keyed blocks; a redraw patches the panel by
 * key and leaves unchanged blocks (and their focus) alone, so the once-a-minute
 * refresh only touches what moved. Clicks, input and keys are delegated from
 * the panel. Charts are SVG strings sized to the panel; one tooltip follows the
 * pointer (nearest point) or the arrow keys. Sheets sit over the panel; Escape
 * or a tap outside closes them, then the panel.
 */
(function () {
  'use strict';
  var A = window.__cadeMeds, Cade = window.Cade;
  if (!A || !Cade) return;
  var M = A.Model, MIN = M.MIN, HOUR = M.HOUR, DAY = M.DAY;
  var PANEL_ID = 'meds-panel', TITLE = '💊 Meds & Doses';
  var VIEWS = [['today', 'Today'], ['meds', 'Meds'], ['history', 'History'], ['charts', 'Charts'], ['report', 'Report']];
  var CATS = ['teal', 'blue', 'purple', 'pink', 'orange', 'green', 'amber'];
  var RANGES = [[30, '30 d'], [90, '90 d'], [182, '6 mo'], [365, '1 yr']];
  var P = null;

  // ---- small utils --------------------------------------------------------------------------------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function S() { return A.state(); }
  function nowS() { return Math.floor(Date.now() / 1000); }
  function Z() { return A.zone(); }
  function todayK() { return Z().key(Date.now()); }
  function find(id) { return id ? M.findMed(S(), id) : null; }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 2000); } catch (e) {} }
  function haptic(ms) { try { if (Cade.haptic) Cade.haptic(ms); } catch (e) {} }
  function isMin() { return !!(P && Cade.isMinimized && Cade.isMinimized(P.el)); }
  function doc() { return (P && P.el && P.el.ownerDocument) || document; }
  function plural(n, w, ws) { return n + ' ' + (n === 1 ? w : (ws || w + 's')); }
  function hashNum(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h; }
  function cat(m) { return m && m.color ? M.COLORS[m.color].cat : CATS[hashNum(m ? m.id : '') % CATS.length]; }
  function clock(ms) { return M.fmtMin(M.LOCAL.min(ms), P.h12); }
  function rel(ms, now) {
    var d = ms - now;
    if (Math.abs(d) < MIN) return 'now';
    return d > 0 ? 'in ' + M.fmtDur(d) : M.fmtDur(d) + ' ago';
  }
  function dayWord(k, t) {
    var d = M.diffDays(k, t);
    return d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : d === -1 ? 'Yesterday' : M.fmtDay(k, k.slice(0, 4) !== t.slice(0, 4));
  }
  // When a time falls on another local day than the one shown, say which.
  function clockOn(ms, k) { var lk = M.LOCAL.key(ms); return lk === k ? clock(ms) : M.fmtMD(lk) + ', ' + clock(ms); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dtVal(ms) { var d = new Date(ms); return M.localKey(d) + 'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function dtParse(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(v || '');
    return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime() : NaN;
  }
  function hmVal(m) { return pad2(Math.floor(m / 60)) + ':' + pad2(m % 60); }
  function num(v, def) { v = parseFloat(String(v).replace(',', '.')); return isFinite(v) ? v : def; }
  function newId(p) { return (p || 'm') + Date.now().toString(36).slice(-6) + Math.floor(Math.random() * 1296).toString(36); }
  function activeMeds() { return S().meds.filter(function (m) { return !m.arch; }); }
  function schedOf(m) { return M.curSched(m, P ? P.today : todayK()); }
  function isPrnMed(m) { var s = schedOf(m); return !!s && s.t === 'prn'; }

  // A small pill glyph by form, shape and physical color (data, like an emoji) on a pastel chip.
  function glyph(m, cls) {
    var F = m.color ? M.COLORS[m.color].hex : '', fill = F ? 'fill="' + F + '"' : 'class="nf"', b;
    var kind = m.form === 'tab' || m.form === 'cap' ? (m.shape || (m.form === 'cap' ? 'capsule' : 'round')) : m.form;
    switch (kind) {
      case 'oval': b = '<ellipse cx="12" cy="12" rx="9" ry="6" ' + fill + '/>'; break;
      case 'capsule': b = '<g transform="rotate(-35 12 12)"><path d="M12 7.5H8.5a4.5 4.5 0 0 0 0 9H12z" ' + fill + '/><path d="M12 7.5h3.5a4.5 4.5 0 0 1 0 9H12z" class="hf"/></g>'; break;
      case 'oblong': b = '<rect x="3.5" y="8" width="17" height="8" rx="3" ' + fill + '/><path d="M12 8v8" class="sc"/>'; break;
      case 'square': b = '<rect x="5.5" y="5.5" width="13" height="13" rx="3" ' + fill + '/>'; break;
      case 'diamond': b = '<path d="M12 3.5 20.5 12 12 20.5 3.5 12z" ' + fill + '/>'; break;
      case 'liq': b = '<path d="M9.5 3.5h5v3l2 2.5v10.5a1.5 1.5 0 0 1-1.5 1.5H9a1.5 1.5 0 0 1-1.5-1.5V9l2-2.5z" class="hf"/><path d="M7.5 13h9v6.5a1.5 1.5 0 0 1-1.5 1.5H9a1.5 1.5 0 0 1-1.5-1.5z" ' + fill + '/>'; break;
      case 'drop': b = '<path d="M12 3.5c3.2 4.2 5.5 7.1 5.5 10.2a5.5 5.5 0 0 1-11 0c0-3.1 2.3-6 5.5-10.2z" ' + fill + '/>'; break;
      case 'inh': b = '<path d="M8 3.5h6v8.5h3.5A1.5 1.5 0 0 1 19 13.5v5a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 8 18.5z" ' + fill + '/><path d="M10 6h2" class="sc"/>'; break;
      case 'inj': b = '<g transform="rotate(45 12 12)"><rect x="9" y="6.5" width="6" height="10" rx="1.2" ' + fill + '/><path d="M12 16.5v5M9.5 4h5M12 4v2.5" class="ln"/></g>'; break;
      case 'patch': b = '<rect x="4.5" y="4.5" width="15" height="15" rx="4" ' + fill + '/><rect x="9" y="9" width="6" height="6" rx="1.5" class="hf"/>'; break;
      case 'cream': b = '<path d="M7 9h10l-1.6 11.5H8.6z" ' + fill + '/><rect x="9.5" y="4" width="5" height="5" rx="1" class="hf"/>'; break;
      case 'other': b = '<circle cx="12" cy="12" r="7" ' + fill + '/>'; break;
      default: b = '<circle cx="12" cy="12" r="7.5" ' + fill + '/><path d="M7.5 12h9" class="sc"/>';
    }
    return '<span class="mz-gl mz-c-' + cat(m) + (cls ? ' ' + cls : '') + '" aria-hidden="true"><svg viewBox="0 0 24 24">' + b + '</svg></span>';
  }
  function kindTag(m) { return m.kind === 'rx' ? '' : '<span class="mz-tag">' + (m.kind === 'sup' ? 'Supplement' : 'OTC') + '</span>'; }

  // ---- keyed block patching -----------------------------------------------------------------------
  // blocks: [[key, html]] — html is ONE root element. Unchanged blocks keep their DOM (and focus).
  function patch(box, blocks) {
    var old = {}, ch = box.children, i, k;
    for (i = 0; i < ch.length; i++) { k = ch[i].getAttribute('data-bk'); if (k) old[k] = ch[i]; }
    var prev = null, seen = {};
    for (i = 0; i < blocks.length; i++) {
      k = blocks[i][0];
      if (seen[k]) continue;
      seen[k] = 1;
      var html = blocks[i][1], el = old[k];
      if (el && el.__mzh === html) delete old[k];
      else {
        var t = document.createElement('div');
        t.innerHTML = html;
        var n = t.firstElementChild || document.createElement('div');
        n.setAttribute('data-bk', k);
        n.__mzh = html;
        if (el) { box.replaceChild(n, el); delete old[k]; }
        el = n;
      }
      var want = prev ? prev.nextSibling : box.firstChild;
      if (el !== want) box.insertBefore(el, want);
      prev = el;
    }
    for (k in old) if (Object.prototype.hasOwnProperty.call(old, k)) old[k].remove();
  }
  function focusKey(el) {
    if (!P || !el || !el.getAttribute || !P.root.contains(el)) return null;
    var a = el.getAttribute('data-act') || el.getAttribute('data-f') || el.getAttribute('data-cid');
    return a ? [a, el.getAttribute('data-id') || '', el.getAttribute('data-v') || '', el.getAttribute('data-i') || '', el.getAttribute('data-j') || ''].join('|') : null;
  }
  function restoreFocus(fk, scope) {
    if (!fk) return;
    var ae = doc().activeElement;
    if (ae && ae !== document.body && P.root.contains(ae)) return;
    var els = (scope || P.root).querySelectorAll('[data-act],[data-f],[data-cid]');
    for (var i = 0; i < els.length; i++) if (focusKey(els[i]) === fk) { try { els[i].focus({ preventScroll: true }); } catch (e) {} return; }
    try { P.main.focus({ preventScroll: true }); } catch (e) {}
  }

  // =====================================================================================================
  // Today
  // =====================================================================================================
  function slotById(id) {
    var pid = M.parseId(id);
    if (!pid || !pid.k) return null;
    var list = M.expand(S(), pid.k, pid.k, Z(), pid.m);
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    // a record whose slot moved off the schedule: rebuild it from the record
    var r = S().log[id];
    return r ? { id: id, m: r.m, k: r.k, h: r.h, q: r.q, p: r.p || Z().at(r.k, r.h), nx: 0 } : null;
  }
  function hasSchedules() { return activeMeds().some(function (m) { return !isPrnMed(m); }); }

  function emptyHtml() {
    var demo = [{ id: 'a', form: 'tab', color: 'white', shape: 'round' }, { id: 'b', form: 'cap', color: 'blue' }, { id: 'c', form: 'liq', color: 'pink' }, { id: 'd', form: 'inh', color: 'teal' }, { id: 'e', form: 'tab', color: 'yellow', shape: 'oval' }];
    return '<div class="mz-empty">' +
      '<div class="mz-empty-art">' + demo.map(function (m) { return glyph(m); }).join('') + '</div>' +
      '<p class="mz-lead">Your medications, one tap at a time.</p>' +
      '<p class="mz-sub">Add what you take — prescriptions, over-the-counter medicines and supplements. Check doses off as you take them, see what’s due next, get a heads-up before you run out, and print a summary for your doctor.</p>' +
      '<div class="mz-ml">Start from</div>' +
      '<div class="mz-presets">' +
        '<button type="button" class="mz-pre" data-act="preset" data-v="once"><b>Once a day</b><span>8:00 AM</span></button>' +
        '<button type="button" class="mz-pre" data-act="preset" data-v="twice"><b>Twice a day</b><span>8 AM · 8 PM</span></button>' +
        '<button type="button" class="mz-pre" data-act="preset" data-v="prn"><b>As needed</b><span>with a safe gap</span></button>' +
        '<button type="button" class="mz-pre" data-act="preset" data-v="sup"><b>Supplement</b><span>daily vitamin</span></button>' +
      '</div>' +
      '<button type="button" class="mz-btn primary wide" data-act="add">＋ Add a medication</button>' +
      '<p class="mz-fine">A personal log, not medical advice. Reminders show only while Cade.txt is open. <button type="button" class="mz-link" data-act="settings">About &amp; privacy</button></p>' +
    '</div>';
  }

  function travelHtml(tr, now) {
    var s = S(), next = null;
    // Show what each choice means for the next scheduled dose.
    var t = M.zone(tr.to).key(now), cand = [];
    ['', tr.from].forEach(function (tz) {
      var z = tz ? M.zone(tz) : M.zone(tr.to), list = M.expand(s, M.addDays(z.key(now), 0), M.addDays(z.key(now), 1), z), best = null;
      list.forEach(function (sl) { if (!M.liveRec(s, sl.id) && sl.p > now && (!best || sl.p < best.p)) best = sl; });
      cand.push(best);
    });
    next = cand;
    var fromL = M.zoneLabel(tr.from), toL = M.zoneLabel(tr.to);
    var diff = (M.offsetMin(tr.to, now) - M.offsetMin(tr.from, now)) / 60;
    var dTxt = (diff > 0 ? '+' : '−') + M.fmtNum(Math.abs(diff)) + ' h';
    var hint = function (sl) { return sl ? 'next dose ' + clock(sl.p) + ' here (' + rel(sl.p, now) + ')' : ''; };
    return '<section class="mz-note warn" role="status">' +
      '<div class="mz-note-h"><span class="mz-ml">Time zone changed</span><span class="mz-mono">' + esc(fromL) + ' → ' + esc(toL) + ' · ' + dTxt + '</span></div>' +
      '<p>How should your doses follow? Clock times keep 8:00 at 8:00 local time. Interval timing keeps the same hours between doses by staying on ' + esc(fromL) + ' time.</p>' +
      '<div class="mz-choice">' +
        '<button type="button" class="mz-btn" data-act="travel" data-v="clock"><b>Keep clock times</b><small>' + esc(hint(next[0])) + '</small></button>' +
        '<button type="button" class="mz-btn" data-act="travel" data-v="interval"><b>Keep interval timing</b><small>' + esc(hint(next[1])) + '</small></button>' +
      '</div></section>';
  }
  function permHtml() {
    return '<section class="mz-note">' +
      '<div class="mz-note-h"><span class="mz-ml">Reminders</span></div>' +
      '<p>Want a nudge when a dose is due? Your browser will ask first. Reminders only appear while Cade.txt is open in a tab — keep your phone’s own alarm for doses you can’t miss.</p>' +
      '<div class="mz-row-btns"><button type="button" class="mz-btn" data-act="perm-no">Not now</button><button type="button" class="mz-btn accent" data-act="perm-yes">Allow notifications</button></div></section>';
  }
  function refillAlerts(now, z) {
    var s = S(), out = [];
    activeMeds().forEach(function (m) { var fc = M.forecast(s, m, now, z); if (M.refillDue(m, fc)) out.push({ m: m, fc: fc }); });
    return out;
  }
  function refillHtml(list) {
    return '<section class="mz-note caut">' +
      '<div class="mz-note-h"><span class="mz-ml">Refill soon</span></div>' +
      list.map(function (x) {
        var d = x.fc.days, txt = d <= 0 ? (x.fc.n > 0 ? 'not enough for the next dose' : 'out') : plural(d, 'day') + ' left · ' + M.fmtNum(x.fc.n) + ' on hand';
        return '<div class="mz-alert">' + glyph(x.m, 'sm') + '<span class="mz-tx"><span class="mz-name">' + esc(M.medLabel(x.m)) + '</span><span class="mz-meta">' + esc(txt) + (x.m.rl >= 0 ? ' · ' + plural(x.m.rl, 'refill') + ' left' : '') + '</span></span>' +
          '<button type="button" class="mz-btn sm" data-act="refill" data-id="' + x.m.id + '">Log refill</button></div>';
      }).join('') + '</section>';
  }

  // The banner: what's due (or overdue) now, else the next dose.
  function heroData(now, z, dv) {
    var s = S(), t = P.today, items = [];
    M.dayView(s, M.addDays(t, -1), now, z).slots.concat(dv.slots).forEach(function (x) { if (x.s === 'due' || x.s === 'late') items.push(x); });
    if (items.length) return { mode: items.some(function (x) { return x.s === 'due'; }) ? 'due' : 'late', items: items };
    var best = null, at = function (x) { return x.s === 'snoozed' ? x.rec.t : x.slot.p; };
    dv.slots.forEach(function (x) { if ((x.s === 'upcoming' || x.s === 'snoozed') && (best === null || at(x) < best)) best = at(x); });
    var pool = dv.slots, when = 'today';
    if (best === null) {
      pool = M.dayView(s, M.addDays(t, 1), now, z).slots;
      when = 'tomorrow';
      pool.forEach(function (x) { if (x.s === 'upcoming' && (best === null || x.slot.p < best)) best = x.slot.p; });
    }
    var group = pool.filter(function (x) { return (x.s === 'upcoming' || x.s === 'snoozed') && at(x) === best; });
    return { mode: best === null ? 'none' : 'next', at: best, when: when, items: group, done: dv.slots.length > 0 && dv.tally.pending === 0 };
  }
  function heroList(items) {
    var show = items.slice(0, 4), more = items.length - show.length;
    return '<ul class="mz-hero-list">' + show.map(function (x) {
      var m = find(x.slot.m);
      return m ? '<li>' + glyph(m, 'sm') + '<span class="mz-name">' + esc(M.medLabel(m)) + '</span><span class="mz-meta">' + esc(M.amount(m.form, x.slot.q)) + '</span></li>' : '';
    }).join('') + (more > 0 ? '<li class="mz-more">+ ' + more + ' more</li>' : '') + '</ul>';
  }
  function heroHtml(now, z, dv) {
    var h = heroData(now, z, dv);
    if (h.mode === 'none') {
      if (!dv.slots.length) return '<div class="mz-hero is-quiet"><span class="mz-ml">Nothing scheduled</span><p class="mz-hero-msg">' + (activeMeds().some(isPrnMed) ? 'Only as-needed medicines — log them below when you take them.' : 'No doses on the schedule today.') + '</p></div>';
      return '<div class="mz-hero is-done"><span class="mz-ml">Today</span><p class="mz-hero-msg">✓ All done for today</p></div>';
    }
    if (h.mode === 'due' || h.mode === 'late') {
      var first = h.items[0].slot.p, ids = h.items.map(function (x) { return x.slot.id; }).join(',');
      var label = h.mode === 'due' ? 'Due now' : 'Overdue';
      return '<div class="mz-hero is-' + h.mode + '">' +
        '<div class="mz-hero-top"><span class="mz-ml">' + label + '</span><span class="mz-hero-when">' + esc(clockOn(first, P.today)) + ' · ' + esc(rel(first, now)) + '</span></div>' +
        heroList(h.items) +
        '<button type="button" class="mz-btn primary wide" data-act="take-group" data-v="' + ids + '">✓ ' + (h.items.length === 1 ? 'Take it now' : 'Take all ' + h.items.length + ' now') + '</button></div>';
    }
    return '<div class="mz-hero is-next">' +
      '<div class="mz-hero-top"><span class="mz-ml">Next dose' + (h.when === 'tomorrow' ? ' · tomorrow' : '') + '</span>' + (h.done ? '<span class="mz-hero-done">✓ today done</span>' : '') + '</div>' +
      '<div class="mz-hero-big"><b>' + esc(clock(h.at)) + '</b><span>' + esc(rel(h.at, now)) + '</span></div>' + heroList(h.items) + '</div>';
  }
  function dayNavHtml(dv) {
    var k = P.day, t = P.today, tl = dv.tally;
    var sum = dv.slots.length ? tl.taken + ' of ' + dv.slots.length + ' taken' + (tl.missed ? ' · ' + tl.missed + ' missed' : '') : 'no scheduled doses';
    return '<div class="mz-daynav">' +
      '<button type="button" class="mz-ib" data-act="day" data-v="-1" aria-label="Previous day" title="Previous day">‹</button>' +
      '<div class="mz-dayt"><b>' + esc(dayWord(k, t)) + '</b><small>' + (k === t || Math.abs(M.diffDays(k, t)) === 1 ? esc(M.fmtDay(k)) + ' · ' : '') + esc(sum) + '</small></div>' +
      (k !== t ? '<button type="button" class="mz-link" data-act="day" data-v="0">Today</button>' : '') +
      '<button type="button" class="mz-ib" data-act="day" data-v="1" aria-label="Next day" title="Next day"' + (M.diffDays(k, t) >= 14 ? ' disabled' : '') + '>›</button></div>';
  }
  function btn(act, id, label, cls, aria) {
    return '<button type="button" class="mz-b ' + (cls || '') + '" data-act="' + act + '" data-id="' + id + '"' + (aria ? ' aria-label="' + esc(aria) + '"' : '') + '>' + label + '</button>';
  }
  function rowHtml(x, k, now) {
    var sl = x.slot, m = find(sl.m), r = x.rec, s = x.s;
    if (!m) return '<div class="mz-row"></div>';
    var name = M.medLabel(m), meta = [M.amount(m.form, r && r.st === 't' ? r.q : sl.q)], ins = M.instrText(m), pill = '', acts = '';
    if (ins) meta.push(ins);
    var fut = k > P.today, id = sl.id;
    switch (s) {
      case 'taken': {
        var tm = x.tm, off = tm && tm.c !== 'on';
        pill = '<span class="mz-pill ' + (off ? 'caut' : 'ok') + '" title="' + (tm ? esc(M.signedMin(tm.d) + ' from planned') : '') + '">✓ ' + esc(clockOn(r.t, k)) + (off ? ' · ' + (tm.c === 'early' ? 'early' : 'late') : '') + '</span>';
        acts = btn('undo', id, '↶<span>Undo</span>', 'q', 'Undo ' + name);
        if (r.r) meta.push('“' + r.r + '”');
        break;
      }
      case 'skipped':
        pill = '<span class="mz-pill">Skipped</span>';
        if (r.r) meta.push(r.r);
        acts = btn('undo', id, '↶<span>Undo</span>', 'q', 'Undo skip of ' + name);
        break;
      case 'missed':
        pill = '<span class="mz-pill bad">Missed</span>';
        acts = btn('took', id, 'Took it…', 'q', 'I took ' + name + ' — set the time') + btn('skip', id, 'Skip', 'q', 'Skip ' + name);
        break;
      case 'snoozed':
        pill = '<span class="mz-pill info">Snoozed · ' + esc(clock(r.t)) + '</span>';
        acts = btn('take', id, '✓<span>Take</span>', 'take', 'Take ' + name) + btn('skip', id, 'Skip', 'q', 'Skip ' + name);
        break;
      case 'late':
      case 'due':
        pill = '<span class="mz-pill ' + (s === 'late' ? 'warn' : 'acc') + '">' + (s === 'late' ? 'Late' : 'Due') + '</span>';
        acts = btn('take', id, '✓<span>Take</span>', 'take', 'Take ' + name) + btn('skip', id, 'Skip', 'q', 'Skip ' + name) + btn('snooze', id, 'Snooze', 'q', 'Snooze ' + name);
        break;
      default:
        acts = fut ? '' : btn('take', id, '✓<span>Take</span>', 'take quiet', 'Take ' + name + ' early') + btn('skip', id, 'Skip', 'q', 'Skip ' + name);
    }
    return '<div class="mz-row s-' + s + ' mz-c-' + cat(m) + '">' +
      '<button type="button" class="mz-rinfo" data-act="dose" data-id="' + id + '" title="Details, time and note">' + glyph(m) +
        '<span class="mz-tx"><span class="mz-name">' + esc(name) + kindTag(m) + '</span><span class="mz-meta">' + esc(meta.join(' · ')) + '</span></span></button>' +
      '<div class="mz-ract">' + pill + '<span class="mz-acts">' + acts + '</span></div></div>';
  }
  function groupHead(g, k, now) {
    var pend = g.items.filter(function (x) { return x.s === 'due' || x.s === 'late' || x.s === 'snoozed'; });
    var all = pend.length > 1 && k <= P.today ? '<button type="button" class="mz-link" data-act="take-group" data-v="' + pend.map(function (x) { return x.slot.id; }).join(',') + '">Take all ' + pend.length + '</button>' : '';
    var lk = M.LOCAL.key(g.p);
    return '<div class="mz-gh"><span class="mz-gt">' + esc(clock(g.p)) + (lk !== k ? ' <small>' + esc(M.fmtMD(lk)) + '</small>' : '') + '</span><span class="mz-gl-line"></span>' + all + '</div>';
  }
  function prnRowHtml(m, now, dv) {
    var s = schedOf(m), chk = M.prnCheck(S(), m, now, s.q, s), last = chk.last, meta = [];
    meta.push(last ? 'Last ' + rel(last.t, now) : 'Not taken yet');
    if (s.max) meta.push(M.fmtNum(chk.total - s.q) + ' of ' + M.amount(m.form, s.max) + ' in 24 h');
    else meta.push(M.amount(m.form, s.q) + ' a dose');
    var todays = dv.prn.filter(function (r) { return r.m === m.id; });
    var pill = '';
    if (!chk.gapOk || !chk.maxOk) pill = '<span class="mz-pill warn" title="' + esc(!chk.gapOk ? 'At least ' + M.fmtDur(s.gap * MIN) + ' between doses' : 'Max ' + M.amount(m.form, s.max) + ' in 24 h') + '">' + (chk.okAt === Infinity ? 'Over the 24 h max' : 'OK after ' + esc(clockOn(chk.okAt, P.today))) + '</span>';
    return '<div class="mz-row mz-prn mz-c-' + cat(m) + '">' +
      '<button type="button" class="mz-rinfo" data-act="prn" data-id="' + m.id + '" title="Log a dose with a time, amount or note">' + glyph(m) +
        '<span class="mz-tx"><span class="mz-name">' + esc(M.medLabel(m)) + kindTag(m) + '</span><span class="mz-meta">' + esc(meta.join(' · ')) + '</span>' +
        (todays.length ? '<span class="mz-meta mz-today">Today: ' + todays.map(function (r) { return esc(clock(r.t)) + (r.q !== s.q ? ' (' + M.fmtNum(r.q) + ')' : ''); }).join(', ') + '</span>' : '') + '</span></button>' +
      '<div class="mz-ract">' + pill + '<span class="mz-acts">' + btn('prn-take', m.id, '✓<span>Take now</span>', 'take', 'Take ' + M.medLabel(m) + ' now') + '</span></div></div>';
  }
  function recRowHtml(r, k, label) {
    var m = find(r.m);
    if (!m) return '<div class="mz-row"></div>';
    var meta = [M.amount(m.form, r.q)];
    if (r.r) meta.push('“' + r.r + '”');
    if (label) meta.push(label);
    return '<div class="mz-row s-' + (r.st === 't' ? 'taken' : 'skipped') + ' mz-c-' + cat(m) + '">' +
      '<button type="button" class="mz-rinfo" data-act="rec" data-id="' + r.id + '">' + glyph(m) +
        '<span class="mz-tx"><span class="mz-name">' + esc(M.medLabel(m)) + '</span><span class="mz-meta">' + esc(meta.join(' · ')) + '</span></span></button>' +
      '<div class="mz-ract"><span class="mz-pill ' + (r.st === 't' ? 'ok' : '') + '">' + (r.st === 't' ? '✓ ' + esc(clockOn(r.t, k)) : 'Skipped') + '</span>' +
      '<span class="mz-acts">' + btn('rec-del', r.id, '✕', 'q', 'Delete this entry') + '</span></div></div>';
  }
  function todayBlocks() {
    var s = S(), now = Date.now(), z = Z(), t = P.today, k = P.day, out = [], loc = A.local();
    if (!s.meds.length) return [['empty', emptyHtml()]];
    if (loc.travel && k === t) out.push(['travel', travelHtml(loc.travel, now)]);
    if (k === t && A.notifyPerm() === 'default' && !loc.ask && s.cfg.rem && hasSchedules()) out.push(['perm', permHtml()]);
    var dv = M.dayView(s, k, now, z);
    if (k === t) {
      var al = refillAlerts(now, z);
      if (al.length) out.push(['refill', refillHtml(al)]);
      out.push(['hero', heroHtml(now, z, dv)]);
    }
    out.push(['daynav', dayNavHtml(dv)]);
    var groups = [], cur = null, nowPlaced = k !== t;
    dv.slots.forEach(function (x) {
      if (!cur || cur.p !== x.slot.p) { cur = { p: x.slot.p, items: [] }; groups.push(cur); }
      cur.items.push(x);
    });
    var nowLine = '<div class="mz-now" aria-hidden="true"><span>Now · ' + esc(clock(now)) + '</span></div>';
    groups.forEach(function (g) {
      if (!nowPlaced && g.p > now) { out.push(['now', nowLine]); nowPlaced = true; }
      out.push(['gh:' + g.p, groupHead(g, k, now)]);
      g.items.forEach(function (x) { out.push(['r:' + x.slot.id, rowHtml(x, k, now)]); });
    });
    if (!nowPlaced && groups.length) out.push(['now', nowLine]);
    if (!groups.length) out.push(['none', '<div class="mz-none">' + (k > t ? 'Nothing scheduled that day.' : 'No scheduled doses on this day.') + '</div>']);
    if (dv.extra.length) {
      out.push(['xh', '<div class="mz-sec">Off the current schedule</div>']);
      dv.extra.forEach(function (r) { out.push(['x:' + r.id, recRowHtml(r, k, 'planned ' + M.fmtMin(r.h, P.h12))]); });
    }
    var prn = k === t ? activeMeds().filter(function (m) { return isPrnMed(m) && m.start <= t; }) : [];
    if (prn.length || dv.prn.length) {
      out.push(['ph', '<div class="mz-sec">As needed</div>']);
      prn.forEach(function (m) { out.push(['p:' + m.id, prnRowHtml(m, now, dv)]); });
      if (k !== t) dv.prn.forEach(function (r) { out.push(['pr:' + r.id, recRowHtml(r, k)]); });
    }
    out.push(['foot', '<p class="mz-fine">A personal log, not medical advice. Reminders show only while Cade.txt is open' +
      (s.cfg.tz ? ' · times follow ' + esc(M.zoneLabel(s.cfg.tz)) + ' (interval timing)' : '') + '. <button type="button" class="mz-link" data-act="settings">Settings &amp; privacy</button></p>']);
    return out;
  }

  // =====================================================================================================
  // Meds list + detail
  // =====================================================================================================
  function supplyText(m, fc) {
    if (!fc) return 'Supply not tracked';
    if (fc.days === Infinity) return M.fmtNum(fc.n) + ' on hand' + (fc.until ? ' · enough through ' + M.fmtMD(fc.until) : '');
    if (fc.days <= 0) return M.fmtNum(fc.n) + ' on hand · runs out today';
    return M.fmtNum(fc.n) + ' on hand · ' + plural(fc.days, 'day') + ' left';
  }
  function meter(m, fc) {
    if (!fc) return '';
    var d = fc.days === Infinity ? 30 : fc.days, f = Math.max(0, Math.min(1, d / 30)), low = M.refillDue(m, fc);
    return '<span class="mz-meter' + (low ? ' low' : '') + '" aria-hidden="true"><i style="width:' + Math.round(f * 100) + '%"></i></span>';
  }
  function medCard(m, now, z) {
    var s = schedOf(m), fc = M.forecast(S(), m, now, z), due = M.refillDue(m, fc);
    var when = m.start > P.today ? ' · starts ' + M.fmtMD(m.start) : m.end && m.end >= P.today ? ' · until ' + M.fmtMD(m.end) : '';
    return '<button type="button" class="mz-card mz-c-' + cat(m) + (m.arch ? ' dim' : '') + '" data-act="med" data-id="' + m.id + '">' + glyph(m, 'lg') +
      '<span class="mz-tx"><span class="mz-name">' + esc(M.medLabel(m)) + kindTag(m) + '</span>' +
      '<span class="mz-meta">' + esc(M.schedText(m, s, P.h12) + when) + '</span>' +
      (m.arch ? '<span class="mz-meta">Stopped' + (m.end ? ' ' + esc(M.fmtMD(m.end, true)) : '') + '</span>' :
        '<span class="mz-sup">' + meter(m, fc) + '<span>' + esc(supplyText(m, fc)) + '</span></span>') + '</span>' +
      (due ? '<span class="mz-pill caut">Refill</span>' : '') + '<span class="mz-chev" aria-hidden="true">›</span></button>';
  }
  function medsBlocks() {
    var s = S(), now = Date.now(), z = Z(), act = [], arch = [], out = [];
    if (!s.meds.length) return [['empty', emptyHtml()]];
    s.meds.forEach(function (m) { (m.arch ? arch : act).push(m); });
    out.push(['mh', '<div class="mz-mhead"><span class="mz-ml">' + plural(act.length, 'medication') + '</span><button type="button" class="mz-btn sm accent" data-act="add">＋ Add</button></div>']);
    if (!act.length) out.push(['none', '<div class="mz-none">No current medications.</div>']);
    act.forEach(function (m) { out.push(['m:' + m.id, medCard(m, now, z)]); });
    if (arch.length) {
      out.push(['ah', '<button type="button" class="mz-tog" data-act="arch-tog" aria-expanded="' + !!P.showArch + '"><span aria-hidden="true">' + (P.showArch ? '▾' : '▸') + '</span>Stopped · ' + arch.length + '</button>']);
      if (P.showArch) arch.forEach(function (m) { out.push(['a:' + m.id, medCard(m, now, z)]); });
    }
    return out;
  }
  function fact(label, value, wide) {
    return value ? '<div class="mz-fact' + (wide ? ' wide' : '') + '"><span class="mz-ml">' + label + '</span><span class="mz-fv">' + value + '</span></div>' : '';
  }
  function medDetailBlocks() {
    var m = find(P.med), s = S(), now = Date.now(), z = Z(), out = [];
    if (!m) { P.med = null; return medsBlocks(); }
    var sc = schedOf(m), fc = M.forecast(s, m, now, z), t = P.today;
    out.push(['dh', '<div class="mz-vhead mz-c-' + cat(m) + '"><button type="button" class="mz-ib" data-act="back" aria-label="Back to medications" title="Back">‹</button>' + glyph(m, 'lg') +
      '<div class="mz-tx"><span class="mz-name big">' + esc(M.medLabel(m)) + kindTag(m) + '</span><span class="mz-meta">' + esc((M.FORMS[m.form] || M.FORMS.other).label + (m.color ? ' · ' + M.COLORS[m.color].label.toLowerCase() : '') + (m.shape && (m.form === 'tab' || m.form === 'cap') ? ' ' + M.SHAPES[m.shape].toLowerCase() : '')) + (m.arch ? ' · stopped' : '') + '</span></div>' +
      '<button type="button" class="mz-btn sm" data-act="edit" data-id="' + m.id + '">Edit</button></div>']);
    var stepTxt = '';
    if (sc && sc.t === 'taper') {
      var stp = M.taperStep(sc, t);
      stepTxt = stp ? 'Now step ' + (stp.i + 1) + ' of ' + sc.steps.length + (stp.to ? ', until ' + M.fmtMD(stp.to) : ' (holding)') : t < sc.a ? 'Starts ' + M.fmtMD(sc.a) : 'Taper finished ' + M.fmtMD(M.taperEnd(sc));
    }
    var dates = M.fmtMD(m.start, true) + (m.end ? ' – ' + M.fmtMD(m.end, true) : ' · ongoing');
    out.push(['df', '<div class="mz-facts">' +
      fact('Schedule', esc(M.schedText(m, sc, P.h12)) + (stepTxt ? '<small>' + esc(stepTxt) + '</small>' : ''), true) +
      fact('Instructions', esc(M.instrText(m)), true) +
      fact('Dates', esc(dates)) +
      fact('Reminders', m.rem ? (S().cfg.rem ? 'On' : 'Off for all') : 'Off') +
      fact('Prescriber', esc(m.pr)) + fact('Pharmacy', esc(m.ph)) + fact('Rx number', m.rx ? '<span class="mz-mono">' + esc(m.rx) + '</span>' : '') +
      fact('Refills left', m.rl >= 0 ? String(m.rl) : '') + '</div>']);
    // supply
    var fills = M.fillsOf(s, m.id).slice(-4).reverse();
    var supHtml = '<section class="mz-box"><div class="mz-box-h"><span class="mz-ml">Supply</span>' + (M.refillDue(m, fc) ? '<span class="mz-pill caut">Refill soon</span>' : '') + '</div>';
    if (fc) {
      var big = fc.days === Infinity ? (fc.until ? 'through ' + M.fmtMD(fc.until) : '—') : fc.days <= 0 ? 'today' : plural(fc.days, 'day');
      supHtml += '<div class="mz-readouts">' +
        '<div class="mz-ro"><span class="mz-ml">On hand</span><b>' + M.fmtNum(fc.n) + '</b><small>' + esc(M.unitWord(m.form, fc.n)) + '</small></div>' +
        '<div class="mz-ro"><span class="mz-ml">' + (fc.days === Infinity ? 'Lasts' : 'Days left') + '</span><b>' + esc(big) + '</b><small>' + (fc.out ? 'runs out ' + esc(M.fmtMD(fc.out)) : fc.perDay ? '' : 'no recent use') + '</small></div>' +
        '<div class="mz-ro"><span class="mz-ml">Uses</span><b>' + (fc.perDay ? M.fmtNum(fc.perDay) : '–') + '</b><small>a day' + (fc.prn ? ' (14-day avg)' : '') + '</small></div></div>' +
        meter(m, fc);
    } else supHtml += '<p class="mz-help">Enter how many you have and the countdown starts: each dose you take is subtracted, refills are added.</p>';
    supHtml += '<div class="mz-row-btns"><button type="button" class="mz-btn sm" data-act="count" data-id="' + m.id + '">' + (fc ? 'Recount' : 'Set count') + '</button>' +
      '<button type="button" class="mz-btn sm accent" data-act="refill" data-id="' + m.id + '">＋ Log refill</button></div>';
    if (fills.length) {
      supHtml += '<ul class="mz-fills">' + fills.map(function (f) {
        return '<li><span class="mz-mono">' + esc(M.fmtMD(M.LOCAL.key(f.t), true)) + '</span><span>' + (f.k === 'r' ? 'Refill +' + M.fmtNum(f.q) : 'Count set to ' + M.fmtNum(f.q)) + (f.r ? ' · ' + esc(f.r) : '') + '</span>' +
          (f.u === 1 ? '' : '<button type="button" class="mz-ib sm" data-act="fill-del" data-id="' + f.id + '" aria-label="Delete this entry" title="Delete">✕</button>') + '</li>';
      }).join('') + '</ul>';
    }
    out.push(['ds', supHtml + '</section>']);
    if (m.notes) out.push(['dn', '<section class="mz-box"><div class="mz-box-h"><span class="mz-ml">Notes</span></div><p class="mz-notes">' + esc(m.notes) + '</p></section>']);
    // the per-med log
    var days = P.logDays || 14, from = M.addDays(t, -(days - 1)), list = medLog(m, from, t, now, z);
    var html = '<section class="mz-box"><div class="mz-box-h"><span class="mz-ml">Log · last ' + days + ' days</span>' +
      '<button type="button" class="mz-link" data-act="hist-med" data-id="' + m.id + '">Calendar</button></div>';
    if (!list.length) html += '<p class="mz-help">Nothing logged in this period.</p>';
    else {
      var lastK = '';
      html += '<div class="mz-log">' + list.map(function (e) {
        var head = e.k !== lastK ? '<div class="mz-log-d">' + esc(dayWord(e.k, t)) + (Math.abs(M.diffDays(e.k, t)) <= 1 ? ' · ' + esc(M.fmtMD(e.k)) : '') + '</div>' : '';
        lastK = e.k;
        return head + logLine(m, e);
      }).join('') + '</div>';
    }
    if (M.diffDays(t, m.start) >= days) html += '<button type="button" class="mz-btn sm wide" data-act="log-more">Show 30 more days</button>';
    out.push(['dl', html + '</section>']);
    out.push(['da', medActionsHtml(m)]);
    return out;
  }
  // Every dose of one med in a range, newest first: scheduled slots (with status) and as-needed records.
  function medLog(m, from, to, now, z) {
    var s = S(), out = [];
    M.expand(s, from, to, z, m.id).forEach(function (sl) {
      var r = M.liveRec(s, sl.id), st = M.status(sl, r, now, s.cfg);
      if (st === 'upcoming') return;
      out.push({ k: sl.k, at: sl.p, slot: sl, rec: r, s: st, tm: M.timing(r, s.cfg) });
    });
    for (var id in s.log) {
      if (!Object.prototype.hasOwnProperty.call(s.log, id)) continue;
      var r = s.log[id];
      if (r.m !== m.id || r.st !== 't' || r.h >= 0) continue;
      var k = z.key(r.t);
      if (k >= from && k <= to) out.push({ k: k, at: r.t, rec: r, s: 'prn' });
    }
    out.sort(function (a, b) { return b.at - a.at; });
    return out;
  }
  function logLine(m, e) {
    var r = e.rec, right, act = e.slot ? 'dose' : 'rec', id = e.slot ? e.slot.id : r.id;
    var plan = e.slot ? M.fmtMin(e.slot.h, P.h12) : 'as needed';
    switch (e.s) {
      case 'taken': right = '<span class="mz-pill ' + (e.tm && e.tm.c !== 'on' ? 'caut' : 'ok') + '">✓ ' + esc(clock(r.t)) + (e.tm && e.tm.c !== 'on' ? ' · ' + esc(M.signedMin(e.tm.d)) : '') + '</span>'; break;
      case 'prn': right = '<span class="mz-pill ok">✓ ' + esc(clock(r.t)) + '</span>'; break;
      case 'skipped': right = '<span class="mz-pill">Skipped</span>'; break;
      case 'missed': right = '<span class="mz-pill bad">Missed</span>'; break;
      case 'snoozed': right = '<span class="mz-pill info">Snoozed</span>'; break;
      default: right = '<span class="mz-pill ' + (e.s === 'late' ? 'warn' : 'acc') + '">' + (e.s === 'late' ? 'Late' : 'Due') + '</span>';
    }
    var note = r && r.r ? ' · ' + esc(r.r) : '';
    return '<button type="button" class="mz-logl" data-act="' + act + '" data-id="' + id + '"><span class="mz-mono">' + esc(plan) + '</span><span class="mz-meta">' +
      esc(M.amount(m.form, r && r.st === 't' ? r.q : e.slot ? e.slot.q : 1)) + note + '</span>' + right + '</button>';
  }

  //__PART2__
})();
