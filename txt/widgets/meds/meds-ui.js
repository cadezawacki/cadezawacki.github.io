/* Meds & Doses — the panel (loaded on first open by meds-core.js, which owns the
 * data, the merge and the background reminders; see the header there).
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
    if (Math.abs(d) < MIN) return 'just now';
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
        var n = t.childNodes.length === 1 && t.firstElementChild ? t.firstElementChild : t;   // several roots: keep them together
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
    var cand = [];
    ['', tr.from].forEach(function (tz) {
      var z = tz ? M.zone(tz) : M.LOCAL, list = M.expand(s, M.addDays(z.key(now), 0), M.addDays(z.key(now), 1), z), best = null;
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
        acts = fut ? '' : btn('take', id, '✓<span>Take</span>', 'take quiet', 'Take ' + name + ' early');
    }
    var multi = (acts.match(/data-act=/g) || []).length > 1;
    return '<div class="mz-row s-' + s + ' mz-c-' + cat(m) + (multi ? ' multi' : '') + '">' +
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
    return '<div class="mz-row mz-prn mz-c-' + cat(m) + (pill ? ' multi' : '') + '">' +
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
    if (k === t && !loc.ask && s.cfg.rem && hasSchedules() && A.notifyPerm() === 'default') out.push(['perm', permHtml()]);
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

  function medActionsHtml(m) {
    return '<div class="mz-row-btns end">' +
      (m.arch ? '<button type="button" class="mz-btn sm" data-act="resume" data-id="' + m.id + '">Resume</button>' :
        '<button type="button" class="mz-btn sm" data-act="stop" data-id="' + m.id + '">Stop taking</button>') +
      '<button type="button" class="mz-btn sm danger" data-act="del" data-id="' + m.id + '">Delete…</button></div>';
  }

  // =====================================================================================================
  // History
  // =====================================================================================================
  function medSelect(f, sel, filter, allLabel) {
    var list = S().meds.filter(filter || function () { return true; });
    return '<select class="mz-sel" data-f="' + f + '" aria-label="Medication">' +
      '<option value="">' + esc(allLabel || 'All medications') + '</option>' +
      list.map(function (m) { return '<option value="' + m.id + '"' + (m.id === sel ? ' selected' : '') + '>' + esc(M.medLabel(m)) + (m.arch ? ' · stopped' : '') + '</option>'; }).join('') + '</select>';
  }
  function adhClass(t) {
    if (!t || !t.final) return t && t.pending ? ' a-p' : '';
    var p = t.taken / t.final;
    return p >= 1 ? ' a4' : p >= 0.8 ? ' a3' : p >= 0.5 ? ' a2' : p > 0 ? ' a1' : ' a0';
  }
  function firstDay() { var k = P.today; S().meds.forEach(function (m) { if (m.start < k) k = m.start; }); return k; }
  function prnDays(from, to, mid) {
    var out = {}, z = Z();
    S().meds.forEach(function (m) {
      if (mid && m.id !== mid) return;
      var d = M.prnDaily(S(), m.id, from, to, z);
      for (var k in d) if (Object.prototype.hasOwnProperty.call(d, k)) out[k] = (out[k] || 0) + d[k].n;
    });
    return out;
  }
  function historyBlocks() {
    var s = S(), now = Date.now(), z = Z(), t = P.today, out = [];
    if (!s.meds.length) return [['empty', emptyHtml()]];
    var mid = P.hMed && find(P.hMed) ? P.hMed : '';
    var mk = P.hMonth || M.monthStart(t), last = M.addDays(M.nextMonth(mk), -1);
    var g0 = M.weekStart(mk), g1 = M.addDays(M.weekStart(last), 6);
    var tl = M.tallies(s, g0, g1, now, z, mid), pd = prnDays(g0, g1, mid);
    var sum = M.sumTallies(tl, mk, last > t ? t : last), first = M.monthStart(firstDay());
    var title = M.MON[+mk.slice(5, 7) - 1] + ' ' + mk.slice(0, 4);
    out.push(['hf', '<div class="mz-filters">' + medSelect('hMed', mid) + '</div>']);
    var head = '<div class="mz-calnav"><button type="button" class="mz-ib" data-act="month" data-v="-1" aria-label="Previous month" title="Previous month"' + (mk <= first ? ' disabled' : '') + '>‹</button>' +
      '<div class="mz-calt"><b>' + esc(title) + '</b><small>' + (sum.final ? esc(M.pctText(M.pct(sum)) + ' · ' + sum.taken + ' of ' + sum.final + ' taken' + (sum.missed ? ' · ' + sum.missed + ' missed' : '') + (sum.skipped ? ' · ' + sum.skipped + ' skipped' : '')) : 'no finished doses yet') + '</small></div>' +
      '<button type="button" class="mz-ib" data-act="month" data-v="1" aria-label="Next month" title="Next month"' + (mk >= M.monthStart(t) ? ' disabled' : '') + '>›</button></div>';
    var cells = '', k = g0, sel = P.hDay || t;
    for (; k <= g1; k = M.addDays(k, 1)) {
      var x = tl[k], cls = 'mz-cd' + (k.slice(0, 7) !== mk.slice(0, 7) ? ' out' : '') + (k > t ? ' fut' : adhClass(x)) + (k === t ? ' today' : '') + (k === sel ? ' sel' : '');
      var lab = M.fmtDay(k) + ': ' + (x && x.final ? x.taken + ' of ' + x.final + ' taken' + (x.missed ? ', ' + x.missed + ' missed' : '') : x && x.pending ? plural(x.pending, 'dose') + ' to come' : 'no scheduled doses') + (pd[k] ? ', ' + plural(pd[k], 'as-needed dose') : '');
      cells += '<button type="button" class="' + cls + '" data-act="hday" data-v="' + k + '" aria-label="' + esc(lab) + '" aria-pressed="' + (k === sel) + '"><span>' + (+k.slice(8)) + '</span>' +
        (x && x.missed ? '<i class="mz-dot m" aria-hidden="true"></i>' : '') + (pd[k] ? '<i class="mz-dot p" aria-hidden="true"></i>' : '') + '</button>';
    }
    var dows = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(function (d) { return '<span>' + d + '</span>'; }).join('');
    out.push(['cal', '<section class="mz-box mz-cal">' + head + '<div class="mz-cal-dow" aria-hidden="true">' + dows + '</div><div class="mz-cal-grid">' + cells + '</div>' +
      '<div class="mz-legend" aria-hidden="true"><span><i class="sw a4"></i>All taken</span><span><i class="sw a3"></i>80%+</span><span><i class="sw a2"></i>50%+</span><span><i class="sw a1"></i>Less</span>' +
      '<span><i class="mz-dot m"></i>Missed</span><span><i class="mz-dot p"></i>As needed</span></div></section>']);
    // the selected day
    var dv = M.dayView(s, sel, now, z), keep = function (x) { return !mid || (x.slot ? x.slot.m : x.m) === mid; };
    var slots = dv.slots.filter(keep), extra = dv.extra.filter(keep), prn = dv.prn.filter(keep), tl2 = M.emptyTally();
    slots.forEach(function (x) { if (x.s === 'taken') { tl2.taken++; tl2.final++; } else if (x.s === 'skipped' || x.s === 'missed') { tl2[x.s]++; tl2.final++; } });
    var near = Math.abs(M.diffDays(sel, t)) <= 1;
    out.push(['hd', '<div class="mz-sec mz-sec-row"><span>' + esc(near ? dayWord(sel, t) + ' · ' + M.fmtDay(sel) : M.fmtDay(sel, sel.slice(0, 4) !== t.slice(0, 4))) + '</span>' +
      (tl2.final ? '<span class="mz-mono">' + tl2.taken + ' / ' + tl2.final + '</span>' : '') + '</div>']);
    if (!slots.length && !extra.length && !prn.length) out.push(['hn', '<div class="mz-none">' + (sel > t ? 'Nothing logged yet — this day is ahead.' : 'Nothing scheduled or logged.') + '</div>']);
    slots.forEach(function (x) { out.push(['r:' + x.slot.id, rowHtml(x, sel, now)]); });
    extra.forEach(function (r) { out.push(['x:' + r.id, recRowHtml(r, sel, 'planned ' + M.fmtMin(r.h, P.h12))]); });
    prn.forEach(function (r) { out.push(['pr:' + r.id, recRowHtml(r, sel, 'as needed')]); });
    return out;
  }

  // =====================================================================================================
  // Charts — SVG strings sized to the panel; one tooltip per chart follows the nearest point.
  // =====================================================================================================
  var PAD = { l: 36, r: 12, t: 12, b: 22 };
  function f1(n) { return String(Math.round(n * 10) / 10); }
  function cw() { return Math.max(260, Math.min(760, P.cw || 340)); }
  function niceMax(v) {
    if (!(v > 0)) return 1;
    var p = Math.pow(10, Math.floor(Math.log(v) / Math.LN10)), n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
  }
  function svg(W, H, body) {
    return '<svg class="mz-svg" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true" focusable="false">' + body + '<g class="mz-hl"></g></svg>';
  }
  function yGrid(W, ticks, y, fmt) {
    return ticks.map(function (v) {
      var yy = Math.round(y(v)) + 0.5;
      return '<line class="g' + (v === 0 ? ' z' : '') + '" x1="' + PAD.l + '" x2="' + (W - PAD.r) + '" y1="' + yy + '" y2="' + yy + '"/>' +
        '<text class="yl" x="' + (PAD.l - 6) + '" y="' + f1(yy + 3.5) + '">' + esc(fmt(v)) + '</text>';
    }).join('');
  }
  // Date labels for a time axis: Mondays for short ranges, month starts for long ones, never crowded.
  function xTicks(fromK, toK, x, H, W) {
    var n = M.diffDays(toK, fromK) + 1, out = '', lastX = -1e9, k = n > 70 ? M.nextMonth(M.monthStart(fromK)) : M.addDays(M.weekStart(fromK), 7);
    if (n <= 70 && M.diffDays(k, fromK) > 6) k = M.addDays(k, -7);
    var minGap = n > 70 ? 40 : 52;
    for (; k <= toK; k = n > 70 ? M.nextMonth(k) : M.addDays(k, 7)) {
      if (k < fromK) continue;
      var xx = x(k);
      if (xx - lastX < minGap || xx < PAD.l + 14 || xx > W - PAD.r - 14) continue;
      lastX = xx;
      var lab = n > 70 ? M.MON[+k.slice(5, 7) - 1] + (k.slice(5, 7) === '01' ? ' ’' + k.slice(2, 4) : '') : M.fmtMD(k);
      out += '<line class="tk" x1="' + f1(xx) + '" x2="' + f1(xx) + '" y1="' + (H - PAD.b) + '" y2="' + (H - PAD.b + 3) + '"/><text class="xl" x="' + f1(xx) + '" y="' + (H - 6) + '">' + esc(lab) + '</text>';
    }
    return out;
  }
  function barPath(x, base, w, h, cls) {
    var r = Math.min(4, w / 2, h);
    return '<path class="' + cls + '" d="M' + f1(x) + ' ' + f1(base) + 'V' + f1(base - h + r) + 'Q' + f1(x) + ' ' + f1(base - h) + ' ' + f1(x + r) + ' ' + f1(base - h) +
      'H' + f1(x + w - r) + 'Q' + f1(x + w) + ' ' + f1(base - h) + ' ' + f1(x + w) + ' ' + f1(base - h + r) + 'V' + f1(base) + 'Z"/>';
  }
  function legend(items) {
    return '<div class="mz-legend">' + items.map(function (it) { return '<span><i class="' + it[0] + '"></i>' + esc(it[1]) + '</span>'; }).join('') + '</div>';
  }
  function chartBox(key, title, ctrl, head, chart, leg, table) {
    var tb = !!P.tbl[key.split(':')[0]];
    return '<section class="mz-box mz-cbox"><div class="mz-box-h"><span class="mz-ml">' + esc(title) + '</span><span class="mz-sp"></span>' + (ctrl || '') +
      '<button type="button" class="mz-link" data-act="tbl" data-v="' + key.split(':')[0] + '" aria-pressed="' + tb + '">' + (tb ? 'Chart' : 'Table') + '</button></div>' +
      (head ? '<div class="mz-chead">' + head + '</div>' : '') +
      (tb ? '<div class="mz-tblw">' + table + '</div>' : chart ? '<div class="mz-chart" data-chart="' + key + '" tabindex="0" aria-label="' + esc(title + ' chart — use the arrow keys to read values, or switch to the table') + '">' + chart + '<div class="mz-tip" role="status" hidden></div></div>' + (leg || '') : '') + '</section>';
  }
  function tbl(head, rows, num) {
    return '<table class="mz-tbl"><thead><tr>' + head.map(function (h, i) { return '<th' + (num && num[i] ? ' class="n"' : '') + '>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      (rows.length ? rows.map(function (r) { return '<tr>' + r.map(function (c, i) { return '<td' + (num && num[i] ? ' class="n"' : '') + '>' + c + '</td>'; }).join('') + '</tr>'; }).join('') :
        '<tr><td colspan="' + head.length + '" class="mz-none">No data in this range.</td></tr>') + '</tbody></table>';
  }

  function adhChart(from, to, mid) {
    var s = S(), u = P.adhU, ser = M.adherenceSeries(s, from, to, Date.now(), Z(), mid, u), tot = M.emptyTally();
    ser.forEach(function (w) { tot.taken += w.taken; tot.final += w.final; tot.missed += w.missed; tot.skipped += w.skipped; });
    var W = cw(), H = 172, pw = W - PAD.l - PAD.r, ph = H - PAD.t - PAD.b, n = Math.max(1, ser.length), band = pw / n;
    var bw = Math.max(3, Math.min(24, band * 0.62)), y = function (v) { return PAD.t + ph * (1 - v); };
    var body = yGrid(W, [0, 0.5, 1], y, function (v) { return Math.round(v * 100) + '%'; }), pts = [], every = Math.max(1, Math.ceil(54 / band));
    var cc = mid ? ' mz-c-' + cat(find(mid)) : ' acc';
    ser.forEach(function (w, i) {
      var cx = PAD.l + band * (i + 0.5);
      if (w.final) body += barPath(cx - bw / 2, PAD.t + ph, bw, Math.max(2, ph * w.pct), 'bar' + cc + (w.pct === 0 ? ' zero' : ''));
      if (i % every === 0 && (n - i > 1 || every === 1)) body += '<text class="xl" x="' + f1(cx) + '" y="' + (H - 6) + '">' + esc(w.label) + '</text>';
      var name = u === 'm' ? M.MON[+w.k.slice(5, 7) - 1] + ' ' + w.k.slice(0, 4) : 'Week of ' + M.fmtMD(w.k);
      pts.push({ x: cx, y: w.final ? y(w.pct) : PAD.t + ph, tip: '<b>' + esc(name) + '</b>' + (w.final ? esc(M.pctText(w.pct) + ' · ' + w.taken + ' of ' + w.final + ' taken') + (w.missed ? '<br>' + w.missed + ' missed' : '') + (w.skipped ? (w.missed ? ' · ' : '<br>') + w.skipped + ' skipped' : '') : 'No finished doses') });
    });
    P.cinfo.adh = { W: W, H: H, pts: pts, mode: 'x' };
    var ctrl = '<div class="mz-seg sm" role="group" aria-label="Group by">' + [['w', 'Week'], ['m', 'Month']].map(function (o) {
      return '<button type="button" data-act="adhU" data-v="' + o[0] + '" aria-pressed="' + (u === o[0]) + '"' + (u === o[0] ? ' class="on"' : '') + '>' + o[1] + '</button>';
    }).join('') + '</div>';
    var head = tot.final ? '<b class="mz-big">' + M.pctText(M.pct(tot)) + '</b><span>' + tot.taken + ' of ' + tot.final + ' scheduled doses taken' + (tot.missed ? ' · ' + tot.missed + ' missed' : '') + (tot.skipped ? ' · ' + tot.skipped + ' skipped' : '') + '</span>' :
      '<span>No finished scheduled doses in this range yet.</span>';
    var rows = ser.filter(function (w) { return w.final; }).map(function (w) { return [esc(u === 'm' ? M.MON[+w.k.slice(5, 7) - 1] + ' ' + w.k.slice(0, 4) : M.fmtMD(w.k)), w.taken, w.missed, w.skipped, M.pctText(w.pct)]; });
    return chartBox('adh', 'Adherence', ctrl, head, tot.final ? svg(W, H, body) : '', '', tbl([u === 'm' ? 'Month' : 'Week of', 'Taken', 'Missed', 'Skipped', 'Adherence'], rows, [0, 1, 1, 1, 1]));
  }

  function timingChart(from, to, mid) {
    var s = S(), cfg = s.cfg, z = Z(), list = M.timingPoints(s, from, to, mid);
    var W = cw(), H = 184, pw = W - PAD.l - PAD.r, ph = H - PAD.t - PAD.b;
    var abs = list.map(function (p) { return Math.abs(p.d); }).sort(function (a, b) { return a - b; });
    var p95 = abs.length ? abs[Math.min(abs.length - 1, Math.floor(abs.length * 0.95))] : 0;
    var Y = Math.max(60, Math.min(240, Math.ceil(Math.max(p95, cfg.late + 15, cfg.early + 15) / 30) * 30));
    var t0 = z.at(from, 0), t1 = z.at(M.addDays(to, 1), 0);
    var x = function (t) { return PAD.l + (t - t0) / (t1 - t0) * pw; }, y = function (v) { return PAD.t + ph / 2 - Math.max(-Y, Math.min(Y, v)) / Y * ph / 2; };
    var body = '<rect class="band" x="' + PAD.l + '" width="' + pw + '" y="' + f1(y(cfg.late)) + '" height="' + f1(y(-cfg.early) - y(cfg.late)) + '"/>';
    body += yGrid(W, [Y, 0, -Y], y, function (v) { return v ? (v > 0 ? '+' : '−') + Math.abs(v) : '0'; });
    body += xTicks(from, to, function (k) { return x(z.at(k, 0)); }, H, W);
    var pts = [], seen = {}, on = 0;
    list.forEach(function (p) {
      var m = find(p.m), cx = x(p.p), cy = y(p.d), clip = Math.abs(p.d) > Y;
      if (!m) return;
      seen[m.id] = m;
      if (p.d >= -cfg.early && p.d <= cfg.late) on++;
      body += '<circle class="pt mz-c-' + cat(m) + (clip ? ' clip' : '') + '" cx="' + f1(cx) + '" cy="' + f1(cy) + '" r="3.5"/>';
      pts.push({ x: cx, y: cy, tip: '<b>' + esc(M.medLabel(m)) + '</b>' + esc(M.fmtDay(p.k)) + '<br>planned ' + esc(clock(p.p)) + ' · taken ' + esc(clockOn(p.t, M.LOCAL.key(p.p))) + '<br>' + esc(M.signedMin(p.d)) + (clip ? ' (off the chart)' : '') });
    });
    P.cinfo.tim = { W: W, H: H, pts: pts, mode: 'xy' };
    var ids = Object.keys(seen), med = M.median(list.map(function (p) { return p.d; }));
    var head = list.length ? '<b class="mz-big">' + Math.round(on / list.length * 100) + '%</b><span>on time · typically ' + esc(med === 0 ? 'right on time' : M.signedMin(med) + (med > 0 ? ' late' : ' early')) + ' · ' + plural(list.length, 'dose') + '</span>' :
      '<span>Take a scheduled dose and its timing shows up here.</span>';
    var leg = legend((ids.length > 1 ? ids.map(function (id) { return ['dot mz-c-' + cat(seen[id]), M.medLabel(seen[id])]; }) : []).concat([['band', 'On time (−' + cfg.early + ' to +' + cfg.late + ' min)'], ['', 'Minutes from planned · above 0 = late']]));
    var rows = list.slice(-60).reverse().map(function (p) { var m = find(p.m); return [esc(M.fmtMD(p.k)), esc(m ? M.medLabel(m) : ''), esc(clock(p.p)), esc(clock(p.t)), esc(M.signedMin(p.d))]; });
    var note = list.length > 60 ? '<p class="mz-help">The latest 60 of ' + list.length + '.</p>' : '';
    return chartBox('tim', 'Dose timing', '', head, list.length ? svg(W, H, body) : '', leg, tbl(['Day', 'Medication', 'Planned', 'Taken', 'Off by'], rows, [0, 0, 1, 1, 1]) + note);
  }

  function prnSched(m) { for (var i = m.sv.length - 1; i >= 0; i--) if (m.sv[i].s.t === 'prn') return m.sv[i].s; return null; }
  function prnChart(m, from, to) {
    var s = S(), z = Z(), now = Date.now(), sc = prnSched(m) || { q: m.dose, gap: 0, max: 0 };
    var daily = M.prnDaily(s, m.id, from, to, z), n = M.diffDays(to, from) + 1;
    var t0 = z.at(from, 0), tEnd = z.at(M.addDays(to, 1), 0), t1 = Math.min(now, tEnd);
    var roll = M.rolling24(s, m.id, t0, t1), peak = {}, i = 0, v = 0, k, doses = 0, used = 0, days = 0, top = 0;
    for (k = from; k <= to; k = M.addDays(k, 1)) {
      var ks = z.at(k, 0), ke = z.at(M.addDays(k, 1), 0), pk;
      while (i < roll.length && roll[i].t <= ks) { v = roll[i].v; i++; }
      pk = v;
      while (i < roll.length && roll[i].t < ke) { v = roll[i].v; if (v > pk) pk = v; i++; }
      peak[k] = pk;
      if (pk > top) top = pk;
      if (daily[k]) { doses += daily[k].n; used += daily[k].q; days++; if (daily[k].q > top) top = daily[k].q; }
    }
    var W = cw(), H = 168, pw = W - PAD.l - PAD.r, ph = H - PAD.t - PAD.b, band = pw / n, bw = Math.max(1, Math.min(24, band * 0.62));
    var ymax = niceMax(Math.max(top, sc.max || 0, sc.q) * 1.08);
    var y = function (q) { return PAD.t + ph * (1 - q / ymax); }, x = function (t) { return PAD.l + (t - t0) / (tEnd - t0) * pw; };
    var body = yGrid(W, [0, ymax / 2, ymax], y, function (q) { return M.fmtNum(q); }), c = cat(m), pts = [];
    body += xTicks(from, to, function (kk) { return x(z.at(kk, 0)); }, H, W);
    var di = 0;
    for (k = from; k <= to; k = M.addDays(k, 1), di++) {
      var cx = PAD.l + band * (di + 0.5), d = daily[k];
      if (d) body += barPath(cx - bw / 2, PAD.t + ph, bw, Math.max(1.5, ph * d.q / ymax), 'bar soft mz-c-' + c);
      if (k <= P.today) pts.push({ x: cx, y: y(Math.max(d ? d.q : 0, peak[k])), tip: '<b>' + esc(M.fmtDay(k)) + '</b>' + (d ? esc(plural(d.n, 'dose') + ' · ' + M.amount(m.form, d.q)) : 'None taken') + '<br>' + esc('Most in 24 h: ' + M.fmtNum(peak[k]) + (sc.max ? ' of ' + M.fmtNum(sc.max) : '')) });
    }
    if (sc.max) body += '<line class="lim" x1="' + PAD.l + '" x2="' + (W - PAD.r) + '" y1="' + f1(y(sc.max)) + '" y2="' + f1(y(sc.max)) + '"/><text class="liml" x="' + (W - PAD.r - 2) + '" y="' + f1(y(sc.max) - 4) + '">max ' + esc(M.fmtNum(sc.max)) + '</text>';
    if (roll.length && used) {
      var dpath = 'M' + f1(x(roll[0].t)) + ' ' + f1(y(roll[0].v));
      for (var j = 1; j < roll.length; j++) dpath += 'H' + f1(x(roll[j].t)) + 'V' + f1(y(roll[j].v));
      dpath += 'H' + f1(x(t1));
      body += '<path class="ln ink" d="' + dpath + '"/>';
    }
    P.cinfo['prn:' + m.id] = { W: W, H: H, pts: pts, mode: 'x' };
    var most = 0; for (k in peak) if (peak[k] > most) most = peak[k];
    var head = doses ? '<b class="mz-big">' + doses + '</b><span>' + (doses === 1 ? 'dose' : 'doses') + ' on ' + days + ' of ' + n + ' days · ' + esc(M.amount(m.form, M.round2(used))) + ' · most in 24 h: ' + esc(M.fmtNum(most) + (sc.max ? ' (limit ' + M.fmtNum(sc.max) + ')' : '')) + '</span>' :
      '<span>No as-needed doses in this range.</span>';
    var leg = legend([['sq soft mz-c-' + c, 'Taken per day'], ['ln2 ink', 'Rolling 24-hour total']].concat(sc.max ? [['lim', '24 h max']] : []));
    var rows = [];
    for (k = to; k >= from; k = M.addDays(k, -1)) if (daily[k]) rows.push([esc(M.fmtMD(k)), daily[k].n, esc(M.fmtNum(daily[k].q)), esc(M.fmtNum(peak[k]))]);
    return chartBox('prn:' + m.id, 'As needed · ' + M.medLabel(m), '', head, doses ? svg(W, H, body) : '', doses ? leg : '', tbl(['Day', 'Doses', 'Amount', 'Most in 24 h'], rows, [0, 1, 1, 1]));
  }

  function supplyChart(m, from, to) {
    var s = S(), z = Z(), now = Date.now(), t0 = z.at(from, 0), ser = M.supplySeries(s, m.id, t0, now);
    if (!ser) return '';
    var fc = M.forecast(s, m, now, z), n = M.diffDays(to, from) + 1, tEnd = now + Math.max(7, Math.round(n * 0.2)) * DAY;
    var W = cw(), H = 160, pw = W - PAD.l - PAD.r, ph = H - PAD.t - PAD.b, c = cat(m), top = 0;
    ser.forEach(function (p) { if (p.v > top) top = p.v; });
    var lvl = fc && fc.perDay && m.rd ? fc.perDay * m.rd : 0, proj = null;
    if (fc && fc.perDay > 0 && fc.n > 0 && fc.days !== Infinity) {
      var outT = fc.out ? z.at(fc.out, 12 * 60) : now + fc.n / fc.perDay * DAY, endT = Math.min(outT, tEnd);
      proj = { t: endT, v: endT >= outT ? 0 : Math.max(0, fc.n * (1 - (endT - now) / (outT - now))), out: outT };
    }
    var ymax = niceMax(Math.max(top, lvl, 1) * 1.08), x = function (t) { return PAD.l + (t - t0) / (tEnd - t0) * pw; }, y = function (v) { return PAD.t + ph * (1 - Math.max(0, v) / ymax); };
    var body = yGrid(W, [0, ymax / 2, ymax], y, function (v) { return M.fmtNum(v); });
    body += xTicks(from, z.key(tEnd), function (kk) { return x(z.at(kk, 0)); }, H, W);
    if (lvl) body += '<line class="ref" x1="' + PAD.l + '" x2="' + (W - PAD.r) + '" y1="' + f1(y(lvl)) + '" y2="' + f1(y(lvl)) + '"/><text class="liml st" x="' + (PAD.l + 4) + '" y="' + f1(y(lvl) - 4) + '">refill at ' + esc(M.fmtNum(Math.ceil(lvl))) + '</text>';
    var d = 'M' + f1(x(ser[0].t)) + ' ' + f1(y(ser[0].v)), pts = [];
    pts.push({ x: x(ser[0].t), y: y(ser[0].v), tip: '<b>' + esc(M.fmtMD(z.key(ser[0].t))) + '</b>' + esc(M.amount(m.form, ser[0].v)) + ' on hand' });
    for (var i = 1; i < ser.length; i++) {
      d += 'H' + f1(x(ser[i].t)) + 'V' + f1(y(ser[i].v));
      var up = ser[i].v > ser[i - 1].v;
      pts.push({ x: x(ser[i].t), y: y(ser[i].v), tip: '<b>' + esc(M.fmtMD(z.key(ser[i].t)) + ', ' + clock(ser[i].t)) + '</b>' + esc((up ? 'Refill / count · ' : 'Dose · ') + M.amount(m.form, ser[i].v)) + ' on hand' });
    }
    d += 'H' + f1(x(now));
    var area = d + 'V' + f1(y(0)) + 'H' + f1(x(ser[0].t)) + 'Z';
    body += '<path class="area mz-c-' + c + '" d="' + area + '"/><path class="ln mz-c-' + c + '" d="' + d + '"/>';
    body += '<line class="nowl" x1="' + f1(x(now)) + '" x2="' + f1(x(now)) + '" y1="' + PAD.t + '" y2="' + (H - PAD.b) + '"/>';
    pts.push({ x: x(now), y: y(fc ? fc.n : ser[ser.length - 1].v), tip: '<b>Now</b>' + esc(M.amount(m.form, fc ? fc.n : ser[ser.length - 1].v)) + ' on hand' });
    if (proj) {
      body += '<path class="proj mz-c-' + c + '" d="M' + f1(x(now)) + ' ' + f1(y(fc.n)) + 'L' + f1(x(proj.t)) + ' ' + f1(y(proj.v)) + '"/>';
      pts.push({ x: x(proj.t), y: y(proj.v), tip: '<b>Projected</b>' + (proj.v === 0 ? 'runs out ' + esc(fc.out ? M.fmtDay(fc.out) : M.fmtMD(z.key(proj.out))) : esc('about ' + M.fmtNum(Math.round(proj.v)) + ' left by ' + M.fmtMD(z.key(proj.t)))) });
    }
    P.cinfo['sup:' + m.id] = { W: W, H: H, pts: pts, mode: 'x' };
    var head = '<b class="mz-big">' + esc(M.fmtNum(fc ? fc.n : 0)) + '</b><span>' + esc(M.unitWord(m.form, fc ? fc.n : 0) + ' on hand' + (fc && fc.days !== Infinity ? ' · ' + (fc.days <= 0 ? 'runs out today' : plural(fc.days, 'day') + ' left' + (fc.out ? ', out ' + M.fmtMD(fc.out) : '')) : fc && fc.until ? ' · enough through ' + M.fmtMD(fc.until) : '')) + '</span>';
    var leg = legend([['ln2 mz-c-' + c, 'On hand']].concat(proj ? [['proj2 mz-c-' + c, 'Projected']] : []).concat(lvl ? [['ref', 'Refill reminder level']] : []));
    var rows = M.fillsOf(s, m.id).filter(function (f) { return f.t >= t0; }).reverse().map(function (f) {
      return [esc(M.fmtMD(z.key(f.t))), f.k === 'r' ? 'Refill +' + esc(M.fmtNum(f.q)) : 'Count ' + esc(M.fmtNum(f.q)), esc(M.fmtNum(M.onHand(s, m.id, f.t)))];
    });
    rows.unshift(['Now', '', esc(M.fmtNum(fc ? fc.n : 0))]);
    return chartBox('sup:' + m.id, 'Supply · ' + M.medLabel(m), '', head, svg(W, H, body), leg, tbl(['Day', 'Event', 'On hand'], rows, [0, 0, 1]));
  }

  function chartsBlocks() {
    var s = S(), out = [];
    if (!s.meds.length) return [['empty', emptyHtml()]];
    var t = P.today, n = P.cRange, from = M.addDays(t, -(n - 1)), mid = P.cMed && find(P.cMed) ? P.cMed : '';
    var sig = [A.rev(), t, n, mid, P.adhU, cw(), JSON.stringify(P.tbl), P.h12, Math.floor(Date.now() / (10 * MIN))].join('|');
    if (sig === P.csig && P.cblocks) return P.cblocks;
    P.cinfo = {};
    out.push(['cf', '<div class="mz-filters"><div class="mz-seg" role="group" aria-label="Range">' + RANGES.map(function (r) {
      return '<button type="button" data-act="range" data-v="' + r[0] + '" aria-pressed="' + (n === r[0]) + '"' + (n === r[0] ? ' class="on"' : '') + '>' + r[1] + '</button>';
    }).join('') + '</div>' + medSelect('cMed', mid) + '</div>']);
    out.push(['c-adh', adhChart(from, t, mid)]);
    out.push(['c-tim', timingChart(from, t, mid)]);
    var prn = s.meds.filter(function (m) { return (!mid || m.id === mid) && prnSched(m); });
    prn.slice(0, 6).forEach(function (m) { out.push(['c-prn:' + m.id, prnChart(m, from, t)]); });
    var sup = s.meds.filter(function (m) { return (!mid || m.id === mid) && M.fillsOf(s, m.id).length; });
    sup.slice(0, 6).forEach(function (m) { var h = supplyChart(m, from, t); if (h) out.push(['c-sup:' + m.id, h]); });
    if (prn.length > 6 || sup.length > 6) out.push(['c-more', '<p class="mz-help">Showing six of each — pick a medication above to see the rest.</p>']);
    if (!sup.length) out.push(['c-nosup', '<section class="mz-box"><div class="mz-box-h"><span class="mz-ml">Supply</span></div><p class="mz-help">Set a count on a medication (Meds → a medication → Set count) and its supply over time charts here, with a projection of when it runs out.</p></section>']);
    P.csig = sig;
    P.cblocks = out;
    return out;
  }

  // ---- tooltips: nearest point to the pointer, or the arrow keys ----------------------------------
  function chartOf(t) { return t && t.closest ? t.closest('.mz-chart') : null; }
  function showTip(ch, i) {
    var key = ch.getAttribute('data-chart'), info = P.cinfo[key], p = info && info.pts[i];
    if (!p) return;
    if (P.tip && P.tip.ch !== ch) hideTip();
    P.tip = { ch: ch, key: key, i: i };
    var sv = ch.querySelector('svg'), hl = sv.querySelector('.mz-hl'), tip = ch.querySelector('.mz-tip');
    hl.innerHTML = (info.mode === 'x' ? '<line class="cx" x1="' + f1(p.x) + '" x2="' + f1(p.x) + '" y1="' + PAD.t + '" y2="' + (info.H - PAD.b) + '"/>' : '') +
      '<circle class="ring" cx="' + f1(p.x) + '" cy="' + f1(p.y) + '" r="5"/>';
    tip.innerHTML = p.tip;
    tip.hidden = false;
    var r = sv.getBoundingClientRect(), cr = ch.getBoundingClientRect(), sc = r.width / info.W;
    var px = p.x * sc + r.left - cr.left, py = p.y * sc + r.top - cr.top, tw = tip.offsetWidth, th = tip.offsetHeight;
    var left = Math.max(0, Math.min(cr.width - tw, px - tw / 2)), top = py - th - 12;
    if (top < 0) top = Math.min(cr.height - th, py + 14);
    tip.style.transform = 'translate(' + Math.round(left) + 'px,' + Math.round(top) + 'px)';
  }
  function hideTip() {
    if (!P || !P.tip) return;
    var ch = P.tip.ch;
    P.tip = null;
    if (!ch) return;
    var hl = ch.querySelector('.mz-hl'), tip = ch.querySelector('.mz-tip');
    if (hl) hl.innerHTML = '';
    if (tip) tip.hidden = true;
  }
  function onPtr(e) {
    if (!P) return;
    var ch = chartOf(e.target);
    if (!ch) { if (P.tip) hideTip(); return; }
    P.ptrE = e;
    if (P.ptrF) return;
    P.ptrF = requestAnimationFrame(function () {
      P && (P.ptrF = 0);
      var ev = P && P.ptrE, c2 = ev && chartOf(ev.target);
      if (!c2) return;
      var info = P.cinfo[c2.getAttribute('data-chart')];
      if (!info || !info.pts.length) return;
      var sv = c2.querySelector('svg'), r = sv.getBoundingClientRect();
      if (!r.width) return;
      var sc = info.W / r.width, x = (ev.clientX - r.left) * sc, y = (ev.clientY - r.top) * sc, best = -1, bd = Infinity;
      for (var i = 0; i < info.pts.length; i++) {
        var p = info.pts[i], d = info.mode === 'xy' ? (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) : Math.abs(p.x - x);
        if (d < bd) { bd = d; best = i; }
      }
      var lim = 30 * sc;
      if (info.mode === 'xy' && bd > lim * lim) { hideTip(); return; }
      showTip(c2, best);
    });
  }
  function chartKey(ch, k) {
    var info = P.cinfo[ch.getAttribute('data-chart')];
    if (!info || !info.pts.length) return false;
    var cur = P.tip && P.tip.ch === ch ? P.tip.i : -1, n = info.pts.length, i;
    if (k === 'ArrowLeft' || k === 'ArrowDown') i = cur < 0 ? n - 1 : Math.max(0, cur - 1);
    else if (k === 'ArrowRight' || k === 'ArrowUp') i = cur < 0 ? n - 1 : Math.min(n - 1, cur + 1);
    else if (k === 'Home') i = 0;
    else if (k === 'End') i = n - 1;
    else return false;
    if (info.mode === 'xy' && (k === 'ArrowUp' || k === 'ArrowDown')) return false;
    showTip(ch, i);
    return true;
  }

  // =====================================================================================================
  // Report
  // =====================================================================================================
  function rpRange() {
    var t = P.today, r = P.rp, ms = M.monthStart(t);
    switch (r.preset) {
      case '90': return [M.addDays(t, -89), t];
      case 'month': return [ms, t];
      case 'last': return [M.monthStart(M.addDays(ms, -1)), M.addDays(ms, -1)];
      case 'custom': {
        var a = M.isKey(r.from) ? r.from : M.addDays(t, -29), b = M.isKey(r.to) ? r.to : t;
        if (b > t) b = t;
        if (a > b) { var x = a; a = b; b = x; }
        if (M.diffDays(b, a) > 730) a = M.addDays(b, -730);
        return [a, b];
      }
      default: return [M.addDays(t, -29), t];
    }
  }
  function rpTile(label, big, small) { return '<div class="mz-rp-tile"><span class="mz-ml">' + label + '</span><b>' + esc(big) + '</b><small>' + esc(small) + '</small></div>'; }
  function reportHtml(rep) {
    var o = rep.overall, h = [], byId = {};
    rep.meds.forEach(function (m) { byId[m.id] = m; });
    h.push('<header class="mz-rp-h"><h2>Medication report</h2><p>' + esc(M.fmtRange(rep.from, rep.to)) + ' · ' + plural(rep.days, 'day') + '</p></header>');
    if (o.final) {
      h.push('<div class="mz-rp-tiles">' + rpTile('Adherence', M.pctText(rep.pct), o.taken + ' of ' + o.final + ' doses taken') +
        rpTile('Missed', String(o.missed), o.skipped ? plural(o.skipped, 'dose') + ' skipped' : 'none skipped') +
        (o.taken ? rpTile('On time', Math.round(o.on / o.taken * 100) + '%', '−' + rep.early + ' to +' + rep.late + ' min') +
          rpTile('Typical timing', rep.med === 0 ? 'on time' : M.signedMin(rep.med), rep.med > 0 ? 'late (median)' : rep.med < 0 ? 'early (median)' : 'median') : '') + '</div>');
    }
    if (rep.meds.length) {
      h.push('<h3>Medications</h3><table class="mz-rp-t"><thead><tr><th>Medication</th><th>Schedule</th><th>Instructions</th><th class="n">Adherence</th></tr></thead><tbody>' +
        rep.meds.map(function (m) {
          var dates = m.end ? M.fmtMD(m.start) + ' – ' + M.fmtMD(m.end) : m.start > rep.from ? 'since ' + M.fmtMD(m.start) : '';
          return '<tr><td><b>' + esc(m.name) + '</b>' + (m.kind !== 'rx' ? ' <small>' + (m.kind === 'sup' ? 'supplement' : 'OTC') + '</small>' : '') + (dates ? '<br><small>' + esc(dates) + '</small>' : '') + '</td>' +
            '<td>' + esc(m.sched) + m.changes.map(function (c) { return '<br><small>from ' + esc(M.fmtMD(c.f)) + ': ' + esc(c.text) + '</small>'; }).join('') + '</td>' +
            '<td>' + esc(m.instr || '–') + '</td><td class="n">' + (m.tally.final ? esc(M.pctText(m.pct)) + '<br><small>' + m.tally.taken + '/' + m.tally.final + '</small>' : m.prn ? 'as needed' : '–') + '</td></tr>';
        }).join('') + '</tbody></table>');
      var det = rep.meds.filter(function (m) { return m.pr || m.ph || m.rx; });
      if (det.length) h.push('<table class="mz-rp-t"><thead><tr><th>Medication</th><th>Prescriber</th><th>Pharmacy</th><th>Rx #</th></tr></thead><tbody>' +
        det.map(function (m) { return '<tr><td>' + esc(m.name) + '</td><td>' + esc(m.pr || '–') + '</td><td>' + esc(m.ph || '–') + '</td><td class="mz-mono">' + esc(m.rx || '–') + '</td></tr>'; }).join('') + '</tbody></table>');
    }
    var timed = rep.meds.filter(function (m) { return m.tally.taken; });
    if (timed.length) {
      h.push('<h3>Dose timing</h3><table class="mz-rp-t"><thead><tr><th>Medication</th><th class="n">Taken</th><th class="n">On time</th><th class="n">Early</th><th class="n">Late</th><th class="n">Typical</th></tr></thead><tbody>' +
        timed.map(function (m) { var t = m.tally; return '<tr><td>' + esc(m.name) + '</td><td class="n">' + t.taken + '</td><td class="n">' + t.on + '</td><td class="n">' + t.early + '</td><td class="n">' + t.late + '</td><td class="n">' + esc(M.signedMin(m.med)) + '</td></tr>'; }).join('') + '</tbody></table>');
    }
    if (rep.prn.length) {
      h.push('<h3>As-needed use</h3><table class="mz-rp-t"><thead><tr><th>Medication</th><th class="n">Doses</th><th class="n">Total</th><th class="n">Days used</th><th class="n">Most in 24 h</th><th>Limit</th><th class="n">Too soon</th><th class="n">Over limit</th></tr></thead><tbody>' +
        rep.prn.map(function (p) {
          return '<tr><td>' + esc(p.name) + '</td><td class="n">' + p.doses + '</td><td class="n">' + esc(M.amount(p.form, p.total)) + '</td><td class="n">' + p.days + ' of ' + rep.days + '</td><td class="n">' + esc(M.amount(p.form, p.most)) + '</td>' +
            '<td>' + esc((p.max ? M.amount(p.form, p.max) + ' / 24 h' : '–') + (p.gap ? ', ' + M.fmtDur(p.gap * MIN) + ' apart' : '')) + '</td><td class="n">' + (p.gap ? p.soon : '–') + '</td><td class="n">' + (p.max ? p.over : '–') + '</td></tr>';
        }).join('') + '</tbody></table>');
    }
    if (rep.weeks.length > 1 && o.final) {
      h.push('<h3>Week by week</h3><table class="mz-rp-t mz-rp-weeks"><thead><tr><th>Week of</th><th class="n">Taken</th><th class="n">Scheduled</th><th class="n">Adherence</th><th class="bar" aria-hidden="true"></th></tr></thead><tbody>' +
        rep.weeks.filter(function (w) { return w.final; }).map(function (w) {
          return '<tr><td>' + esc(M.fmtMD(w.k)) + '</td><td class="n">' + w.taken + '</td><td class="n">' + w.final + '</td><td class="n">' + esc(M.pctText(w.pct)) + '</td><td class="bar" aria-hidden="true"><i style="width:' + Math.round(w.pct * 100) + '%"></i></td></tr>';
        }).join('') + '</tbody></table>');
    }
    if (rep.missed.length) {
      var show = rep.missed.slice(-30);
      h.push('<h3>Missed and skipped doses</h3>' + (rep.missed.length > show.length ? '<p class="mz-rp-note">The last ' + show.length + ' of ' + rep.missed.length + '.</p>' : '') + '<ul class="mz-rp-l">' +
        show.map(function (x) {
          var m = byId[x.m];
          return '<li><span class="mz-mono">' + esc(M.fmtDay(x.k) + ' ' + M.fmtMin(x.h, rep.h12)) + '</span> ' + esc(m ? m.name : 'Medication') + ' — ' + (x.s === 'missed' ? 'missed' : 'skipped' + (x.r ? ': ' + esc(x.r) : '')) + '</li>';
        }).join('') + '</ul>');
    }
    if (rep.notes.length) {
      h.push('<h3>Notes</h3><ul class="mz-rp-l">' + rep.notes.map(function (n) { return '<li>' + (n.k ? '<span class="mz-mono">' + esc(M.fmtMD(n.k)) + '</span> ' : '') + '<b>' + esc(n.name) + ':</b> ' + esc(n.text) + '</li>'; }).join('') + '</ul>');
    }
    if (!rep.meds.length) h.push('<p class="mz-rp-note">No medications in this period.</p>');
    h.push('<footer class="mz-rp-f">From my Meds &amp; Doses log, made ' + esc(M.fmtMD(M.LOCAL.key(rep.made), true)) + ' — a personal record, not medical advice.</footer>');
    return h.join('');
  }
  function reportBlocks() {
    var out = [];
    if (!S().meds.length) return [['empty', emptyHtml()]];
    var rg = rpRange(), notes = A.local().notes !== 0, r = P.rp, t = P.today;
    var sig = [A.rev(), rg[0], rg[1], notes, P.h12, Math.floor(Date.now() / (5 * MIN))].join('|');
    if (sig !== P.rsig) {
      P.rsig = sig;
      P.rep = M.report(S(), rg[0], rg[1], Date.now(), Z(), { h12: P.h12, notes: notes });
      P.rhtml = reportHtml(P.rep);
    }
    var presets = [['30', '30 days'], ['90', '90 days'], ['month', 'This month'], ['last', 'Last month'], ['custom', 'Custom']];
    out.push(['rc', '<section class="mz-box"><div class="mz-box-h"><span class="mz-ml">Report for your doctor</span></div>' +
      '<div class="mz-seg wrap" role="group" aria-label="Dates">' + presets.map(function (p) {
        return '<button type="button" data-act="rp-preset" data-v="' + p[0] + '" aria-pressed="' + (r.preset === p[0]) + '"' + (r.preset === p[0] ? ' class="on"' : '') + '>' + p[1] + '</button>';
      }).join('') + '</div>' +
      (r.preset === 'custom' ? '<div class="mz-grid2">' + field('From', '<input type="date" class="mz-in" data-f="rFrom" value="' + rg[0] + '" max="' + t + '">') + field('To', '<input type="date" class="mz-in" data-f="rTo" value="' + rg[1] + '" max="' + t + '">') + '</div>' : '') +
      '<label class="mz-check"><input type="checkbox" data-f="rNotes"' + (notes ? ' checked' : '') + '><span>Include notes</span></label>' +
      '<p class="mz-help">Medications, schedules, adherence, dose timing, as-needed use and notes for ' + esc(M.fmtRange(rg[0], rg[1])) + '. Print it, or add it to this note as Markdown.</p>' +
      '<div class="mz-row-btns end"><button type="button" class="mz-btn" data-act="rp-copy">Copy</button><button type="button" class="mz-btn" data-act="rp-insert">Insert into note</button><button type="button" class="mz-btn primary" data-act="rp-print">Print…</button></div></section>']);
    out.push(['rv', '<article class="mz-rp" aria-label="Report preview">' + P.rhtml + '</article>']);
    return out;
  }
  function printReport() {
    if (!P.rep) return;
    var d = document, box = d.getElementById('meds-print'), root = d.documentElement;
    if (!box) { box = d.createElement('div'); box.id = 'meds-print'; d.body.appendChild(box); }
    box.innerHTML = '<article class="mz-rp mz-rp-print">' + P.rhtml + '</article>';
    root.classList.add('meds-printing');
    var done = function () {
      window.removeEventListener('afterprint', done);
      root.classList.remove('meds-printing');
      if (box.parentNode) box.parentNode.removeChild(box);
    };
    window.addEventListener('afterprint', done);
    setTimeout(function () { try { window.print(); } catch (e) { done(); } }, 60);
  }
  function insertReport() {
    var ed = Cade.editor;
    if (!ed || !ed.state) { toast('Open a note first', 'error'); return; }
    if (ed.state.readOnly) { toast('Read-only mode — editing is locked', 'error', 2000); return; }
    var md = M.reportMd(P.rep), st = ed.state, doc0 = st.doc, line = doc0.lineAt(st.selection.main.head);
    var prev = line.number > 1 ? doc0.line(line.number - 1).text : null, next = line.number < doc0.lines ? doc0.line(line.number + 1).text : null;
    var pl = M.insertPlan(line.text, line.from, line.to, prev, next, md);
    ed.dispatch({ changes: { from: pl.from, to: pl.to, insert: pl.insert }, selection: { anchor: pl.from + pl.cursor }, scrollIntoView: true, userEvent: 'input' });
    say('Report added to the note at the cursor', 'success');
  }
  function copyText(s, okMsg) {
    var ok = function () { say(okMsg, 'success'); };
    var fallback = function () {
      var ta = document.createElement('textarea');
      ta.value = s; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; ta.style.top = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? ok() : toast('Couldn’t copy — try Insert into note', 'error'); } catch (e) { toast('Couldn’t copy — try Insert into note', 'error'); }
      ta.remove();
    };
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(s).then(ok, fallback); return; } } catch (e) {}
    fallback();
  }

  // =====================================================================================================
  // Sheets — one at a time over the panel; Escape or a tap outside closes.
  // =====================================================================================================
  function field(label, inner, cls) { return '<label class="mz-field' + (cls ? ' ' + cls : '') + '"><span class="mz-ml">' + label + '</span>' + inner + '</label>'; }
  function txt(f, v, attrs) { return '<input type="text" class="mz-in" data-f="' + f + '" value="' + esc(v) + '"' + (attrs || '') + '>'; }
  function amt(f, v, form, attrs) {
    var q = num(v, 1);
    return '<span class="mz-amt"><input type="number" inputmode="decimal" step="any" min="0" class="mz-in" data-f="' + f + '" value="' + esc(v) + '"' + (attrs || '') + '><span class="mz-unit">' + esc(M.unitWord(form, q)) + '</span></span>';
  }
  function who(m, meta) {
    return '<div class="mz-who mz-c-' + cat(m) + '">' + glyph(m) + '<span class="mz-tx"><span class="mz-name">' + esc(M.medLabel(m)) + '</span>' + (meta ? '<span class="mz-meta">' + esc(meta) + '</span>' : '') + '</span></div>';
  }
  function err(d) { return d.err ? ['~err', '<p class="mz-err" role="alert">' + esc(d.err) + '</p>'] : ['~err', '<i hidden></i>']; }
  function choice(act, f, opts, cur, cls) {
    return '<div class="mz-seg' + (cls ? ' ' + cls : '') + '" role="group">' + opts.map(function (o) {
      return '<button type="button" data-act="' + act + '" data-f="' + f + '" data-v="' + esc(o[0]) + '" aria-pressed="' + (String(cur) === String(o[0])) + '"' + (String(cur) === String(o[0]) ? ' class="on"' : '') + '>' + o[1] + '</button>';
    }).join('') + '</div>';
  }
  function sw(act, f, on, label, help) {
    return '<button type="button" class="mz-swrow" role="switch" aria-checked="' + !!on + '" data-act="' + act + '" data-f="' + f + '"><span class="mz-tx"><span class="mz-name">' + label + '</span>' + (help ? '<span class="mz-hint">' + help + '</span>' : '') + '</span><span class="mz-sw' + (on ? ' on' : '') + '" aria-hidden="true"><i></i></span></button>';
  }
  function foot(left, right) { return '<div class="mz-foot">' + (left || '') + '<span class="mz-sp"></span>' + (right || '') + '</div>'; }
  function bt(act, label, cls, extra) { return '<button type="button" class="mz-btn' + (cls ? ' ' + cls : '') + '" data-act="' + act + '"' + (extra || '') + '>' + label + '</button>'; }

  var SHEETS = {};
  SHEETS.dose = function (sh, d) {
    var slot = slotById(sh.id), m = slot && find(slot.m);
    if (!m) return null;
    var s = S(), now = Date.now(), rec = M.liveRec(s, slot.id), st = M.status(slot, rec, now, s.cfg), taken = st === 'taken';
    if (!d.init) {
      d.init = 1;
      var at = taken ? rec.t : sh.mode === 'took' || Math.abs(now - slot.p) > 12 * HOUR ? slot.p : now;
      d.t = dtVal(Math.min(at, now)); d.q = M.fmtNum(taken ? rec.q : slot.q); d.r = taken ? rec.r : '';
    }
    var stTxt = { taken: 'Taken', skipped: 'Skipped', missed: 'Missed', snoozed: 'Snoozed until ' + (rec && rec.st === 'z' ? clock(rec.t) : ''), due: 'Due now', late: 'Late', upcoming: 'Coming up' }[st];
    var blocks = [
      ['who', who(m, 'Planned ' + clock(slot.p) + ' · ' + M.fmtDay(slot.k) + ' · ' + stTxt)],
      st === 'skipped' ? ['sk', '<p class="mz-help">Skipped' + (rec.r ? ' — “' + esc(rec.r) + '”' : '') + '. If you did take it, log it below.</p>'] : null,
      ['f', '<div class="mz-grid2 dt">' + field(taken ? 'Taken at' : 'When you took it', '<input type="datetime-local" class="mz-in" data-f="t" value="' + d.t + '" max="' + dtVal(now) + '">') + field('Amount', amt('q', d.q, m.form)) + '</div>'],
      ['n', field('Note <i>optional</i>', txt('r', d.r, ' maxlength="200" placeholder="How you felt, a side effect…"'))],
      err(d),
    ].filter(Boolean);
    var left = (rec ? bt('d-clear', taken ? 'Not taken' : 'Clear') : '') + (!taken && st !== 'skipped' ? bt('d-skip', 'Skip…') : '') + (!taken && /^(due|late|snoozed|upcoming)$/.test(st) && slot.k <= P.today ? bt('d-snooze', 'Snooze…') : '');
    return { title: taken ? 'Edit dose' : 'Log dose', blocks: blocks, foot: foot(left, bt('d-save', taken ? 'Save' : '✓ Taken', 'primary')) };
  };
  SHEETS.skip = function (sh, d) {
    var slot = slotById(sh.id), m = slot && find(slot.m);
    if (!m) return null;
    if (!d.init) { d.init = 1; d.r = ''; }
    return { title: 'Skip this dose', blocks: [
      ['who', who(m, 'Planned ' + clock(slot.p) + ' · ' + M.fmtDay(slot.k))],
      ['why', '<div class="mz-ml">Why? <i>tap one</i></div><div class="mz-chips">' + M.SKIP_REASONS.map(function (r) { return '<button type="button" class="mz-chip" data-act="sk-r" data-v="' + esc(r) + '">' + esc(r) + '</button>'; }).join('') + '</div>'],
      ['o', field('Other reason', txt('r', d.r, ' maxlength="200" placeholder="Optional"'))],
    ], foot: foot(bt('sheet-x', 'Cancel'), bt('sk-go', 'Skip dose', 'primary')) };
  };
  SHEETS.snooze = function (sh) {
    var slot = slotById(sh.id), m = slot && find(slot.m), now = Date.now();
    if (!m) return null;
    return { title: 'Remind me again', blocks: [
      ['who', who(m, 'Planned ' + clock(slot.p))],
      ['o', '<div class="mz-chips big">' + [10, 30, 60, 120].map(function (n) {
        return '<button type="button" class="mz-chip" data-act="sn" data-v="' + n + '"><b>' + (n < 60 ? n + ' min' : n / 60 + ' h') + '</b><small>' + esc(clock(now + n * MIN)) + '</small></button>';
      }).join('') + '</div><p class="mz-help">The dose shows as snoozed and you’ll get one more reminder then — while Cade.txt is open.</p>'],
    ], foot: foot(bt('sheet-x', 'Cancel'), '') };
  };
  SHEETS.prn = function (sh, d) {
    var m = find(sh.id);
    if (!m) return null;
    var sc = schedOf(m);
    if (!sc || sc.t !== 'prn') sc = prnSched(m) || { t: 'prn', q: m.dose, gap: 0, max: 0 };
    var now = Date.now();
    if (!d.init) { d.init = 1; d.t = dtVal(now); d.q = M.fmtNum(sc.q); d.r = ''; }
    var at = dtParse(d.t), q = num(d.q, 0), chk = !isNaN(at) && q > 0 ? M.prnCheck(S(), m, at, q, sc) : null, warn = '';
    if (chk && chk.warn.length) {
      warn = '<div class="mz-warn" role="alert"><b>⚠ Check before you take this</b><ul>' +
        (!chk.gapOk ? '<li>The last dose was ' + esc(M.fmtDur(chk.since)) + ' before this (' + esc(clockOn(chk.last.t, M.LOCAL.key(at))) + '). The minimum gap is ' + esc(M.fmtDur(chk.gap * MIN)) + ' — OK from ' + esc(clockOn(chk.gapAt, P.today)) + '.</li>' : '') +
        (!chk.maxOk ? '<li>This makes ' + esc(M.amount(m.form, chk.total)) + ' in 24 hours; the limit is ' + esc(M.amount(m.form, chk.max)) + '.' + (chk.maxAt !== Infinity ? ' OK from ' + esc(clockOn(chk.maxAt, P.today)) + '.' : '') + '</li>' : '') +
        '</ul><p>Follow your prescriber’s directions — this log can’t judge what’s safe for you.</p></div>';
    } else if (chk) {
      warn = '<p class="mz-okline">✓ ' + esc(chk.last ? 'Last dose ' + M.fmtDur(chk.since) + ' before' : 'First logged dose') + (chk.max ? esc(' · ' + M.fmtNum(chk.total) + ' of ' + M.fmtNum(chk.max) + ' in 24 h') : '') + '</p>';
    }
    var rule = [M.amount(m.form, sc.q) + ' a dose'];
    if (sc.gap) rule.push('at least ' + M.fmtDur(sc.gap * MIN) + ' apart');
    if (sc.max) rule.push('max ' + M.amount(m.form, sc.max) + ' in 24 h');
    return { title: 'Log an as-needed dose', blocks: [
      ['who', who(m, rule.join(' · '))],
      ['f', '<div class="mz-grid2 dt">' + field('When', '<input type="datetime-local" class="mz-in" data-f="t" value="' + d.t + '" max="' + dtVal(now) + '">') + field('Amount', amt('q', d.q, m.form)) + '</div>'],
      ['n', field('Note <i>optional</i>', txt('r', d.r, ' maxlength="200" placeholder="What it was for, how it helped…"'))],
      ['~chk', '<div>' + warn + '</div>'],
      err(d),
    ], foot: foot(bt('sheet-x', 'Cancel'), chk && chk.warn.length ? bt('p-save', 'Log anyway', 'danger solid') : bt('p-save', '✓ Log dose', 'primary')) };
  };
  SHEETS.rec = function (sh, d) {
    var r = M.liveRec(S(), sh.id), m = r && find(r.m);
    if (!m) return null;
    if (!d.init) { d.init = 1; d.t = dtVal(r.t); d.q = M.fmtNum(r.q); d.r = r.r; }
    var meta = r.h >= 0 ? 'Planned ' + M.fmtMin(r.h, P.h12) + ' · ' + M.fmtDay(r.k) + ' · no longer on the schedule' : 'As needed';
    if (r.st !== 't') return { title: 'Skipped dose', blocks: [['who', who(m, meta)], ['sk', '<p class="mz-help">Skipped' + (r.r ? ' — “' + esc(r.r) + '”' : '') + '.</p>']], foot: foot(bt('r-del', 'Delete', 'danger'), bt('sheet-x', 'Done', 'primary')) };
    return { title: 'Edit dose', blocks: [
      ['who', who(m, meta)],
      ['f', '<div class="mz-grid2 dt">' + field('Taken at', '<input type="datetime-local" class="mz-in" data-f="t" value="' + d.t + '" max="' + dtVal(Date.now()) + '">') + field('Amount', amt('q', d.q, m.form)) + '</div>'],
      ['n', field('Note <i>optional</i>', txt('r', d.r, ' maxlength="200"'))],
      err(d),
    ], foot: foot(bt('r-del', 'Delete', 'danger'), bt('r-save', 'Save', 'primary')) };
  };
  SHEETS.refill = function (sh, d) {
    var m = find(sh.id), now = Date.now();
    if (!m) return null;
    var s = S(), fc = M.forecast(s, m, now, Z()), last = M.lastFill(s, m.id, 'r');
    if (!d.init) { d.init = 1; d.q = last ? M.fmtNum(last.q) : '30'; d.t = dtVal(now); d.r = ''; d.dec = m.rl > 0 ? 1 : 0; }
    var q = num(d.q, 0), after = (fc ? fc.n : 0) + q;
    return { title: 'Log a refill', blocks: [
      ['who', who(m, fc ? M.amount(m.form, fc.n) + ' on hand now' : 'Not counted yet')],
      ['f', '<div class="mz-grid2 dt">' + field('Quantity', amt('q', d.q, m.form, ' autofocus')) + field('Picked up', '<input type="datetime-local" class="mz-in" data-f="t" value="' + d.t + '" max="' + dtVal(now) + '">') + '</div>'],
      ['n', field('Note <i>optional</i>', txt('r', d.r, ' maxlength="200" placeholder="Pharmacy, cost…"'))],
      m.rl >= 0 ? ['rl', '<label class="mz-check"><input type="checkbox" data-f="dec"' + (d.dec ? ' checked' : '') + '><span>Count one refill as used <small>(' + plural(m.rl, 'refill') + ' left on the prescription)</small></span></label>'] : null,
      ['~after', '<p class="mz-help">' + (fc ? 'On hand after: <b class="mz-num">' + esc(M.fmtNum(after)) + '</b>' : 'This starts the count at <b class="mz-num">' + esc(M.fmtNum(q)) + '</b>. If you had some left, use Set count instead (or after).') + '</p>'],
      err(d),
    ].filter(Boolean), foot: foot(bt('sheet-x', 'Cancel'), bt('f-save', '＋ Add refill', 'primary')) };
  };
  SHEETS.count = function (sh, d) {
    var m = find(sh.id), now = Date.now();
    if (!m) return null;
    var fc = M.forecast(S(), m, now, Z());
    if (!d.init) { d.init = 1; d.q = fc ? M.fmtNum(Math.max(0, fc.n)) : ''; }
    return { title: fc ? 'Recount' : 'Set count', blocks: [
      ['who', who(m, fc ? 'The log says ' + M.amount(m.form, fc.n) + ' on hand' : 'Start the refill countdown')],
      ['f', field('How many do you have right now?', amt('q', d.q, m.form, ' autofocus'))],
      ['h', '<p class="mz-help">From here on each dose you check off is subtracted and refills are added, so the countdown stays right on every device.</p>'],
      err(d),
    ], foot: foot(bt('sheet-x', 'Cancel'), bt('c-save', 'Save count', 'primary')) };
  };
  SHEETS.confirm = function (sh) {
    return { title: sh.title, blocks: [['m', '<p class="mz-msg">' + sh.msg + '</p>']], foot: foot(bt('sheet-x', 'Cancel'), bt('cf-go', esc(sh.label), sh.danger ? 'danger solid' : 'primary')) };
  };

  // ---- the medication form ----------------------------------------------------------------------------
  function schedToDraft(d, s) {
    var dose = M.fmtNum(num(d.dose, 1));
    d.t = s.t; d.ts = [{ h: '08:00', q: dose }]; d.days = [1, 2, 3, 4, 5]; d.hn = '8'; d.hm = '08:00'; d.hq = dose; d.nd = '2'; d.a = P.today;
    d.on = '21'; d.off = '7'; d.steps = [{ d: '7', q: [dose] }]; d.hold = 0; d.pq = dose; d.gap = '4'; d.max = '';
    var tsOf = function (ts) { return ts.map(function (x) { return { h: hmVal(x.m), q: M.fmtNum(x.q) }; }); };
    switch (s.t) {
      case 'daily': d.ts = tsOf(s.ts); break;
      case 'week': d.ts = tsOf(s.ts); d.days = s.days.slice(); break;
      case 'ndays': d.ts = tsOf(s.ts); d.nd = String(s.n); d.a = s.a; break;
      case 'cycle': d.ts = tsOf(s.ts); d.on = String(s.on); d.off = String(s.off); d.a = s.a; break;
      case 'hours': d.hn = String(s.n); d.hm = hmVal(s.m); d.hq = M.fmtNum(s.q); d.a = s.a; break;
      case 'taper': {
        var mins = [];
        s.steps.forEach(function (st) { st.ts.forEach(function (x) { if (mins.indexOf(x.m) < 0) mins.push(x.m); }); });
        mins.sort(function (a, b) { return a - b; });
        d.ts = mins.map(function (mm) { return { h: hmVal(mm), q: '' }; });
        d.steps = s.steps.map(function (st) { return { d: String(st.d), q: mins.map(function (mm) { var hit = null; st.ts.forEach(function (x) { if (x.m === mm) hit = x; }); return hit ? M.fmtNum(hit.q) : '0'; }) }; });
        d.a = s.a; d.hold = s.hold;
        break;
      }
      case 'prn': d.pq = M.fmtNum(s.q); d.gap = s.gap ? M.fmtNum(s.gap / 60) : ''; d.max = s.max ? M.fmtNum(s.max) : ''; break;
    }
  }
  function medDraft(m, preset) {
    var d;
    if (m) {
      d = { id: m.id, name: m.name, str: m.str, su: m.su, kind: m.kind, form: m.form, dose: M.fmtNum(m.dose), color: m.color, shape: m.shape, ins: m.ins.slice(), it: m.it,
        pr: m.pr, ph: m.ph, rx: m.rx, start: m.start, end: m.end, notes: m.notes, rd: String(m.rd), rl: m.rl >= 0 ? String(m.rl) : '', rem: m.rem, count: '', eff: 'today',
        more: !!(m.pr || m.ph || m.rx || m.notes) };
      schedToDraft(d, M.curSched(m, P.today) || m.sv[m.sv.length - 1].s);
      d.orig = JSON.stringify(draftSched(d));
    } else {
      d = { id: '', name: '', str: '', su: 'mg', kind: 'rx', form: 'tab', dose: '1', color: '', shape: '', ins: [], it: '', pr: '', ph: '', rx: '', start: P.today, end: '',
        notes: '', rd: '7', rl: '', rem: 1, count: '', eff: 'today', more: false };
      schedToDraft(d, { t: 'daily', ts: [{ m: 480, q: 1 }] });
      if (preset === 'twice') d.ts = [{ h: '08:00', q: '1' }, { h: '20:00', q: '1' }];
      else if (preset === 'prn') { d.t = 'prn'; d.kind = 'otc'; d.rd = '0'; }
      else if (preset === 'sup') { d.kind = 'sup'; d.su = 'IU'; d.ins = ['food']; }
    }
    return d;
  }
  function draftSched(d) {
    var dose = num(d.dose, 1), ts = [];
    d.ts.forEach(function (x) { var mm = M.parseHM(x.h), q = num(x.q, dose); if (mm >= 0 && q > 0) ts.push({ m: mm, q: q }); });
    switch (d.t) {
      case 'week': return { t: 'week', days: d.days.slice(), ts: ts };
      case 'ndays': return { t: 'ndays', n: Math.round(num(d.nd, 2)), a: d.a, ts: ts };
      case 'cycle': return { t: 'cycle', on: Math.round(num(d.on, 21)), off: Math.round(num(d.off, 7)), a: d.a, ts: ts };
      case 'hours': return { t: 'hours', n: Math.round(num(d.hn, 8)), m: M.parseHM(d.hm), a: d.a, q: num(d.hq, dose) };
      case 'taper': return { t: 'taper', a: d.a, hold: d.hold ? 1 : 0, steps: d.steps.map(function (st) {
        var out = [];
        d.ts.forEach(function (x, i) { var mm = M.parseHM(x.h), q = num(st.q[i], 0); if (mm >= 0 && q > 0) out.push({ m: mm, q: q }); });
        return { d: Math.round(num(st.d, 7)), ts: out };
      }) };
      case 'prn': return { t: 'prn', q: num(d.pq, dose), gap: Math.round(num(d.gap, 0) * 60), max: d.max === '' ? 0 : num(d.max, 0) };
      default: return { t: 'daily', ts: ts };
    }
  }
  function draftCheck(d) {
    if (!M.cleanText(d.name, 60)) return ['name', 'Give it a name.'];
    if (!(num(d.dose, 0) > 0)) return ['dose', 'Enter the usual amount per dose.'];
    var s = draftSched(d);
    if (/^(daily|week|ndays|cycle)$/.test(s.t) && !s.ts.length) return ['tm', 'Add at least one time.'];
    if (s.t === 'week' && !s.days.length) return ['dow', 'Pick at least one day.'];
    if (s.t === 'hours' && s.m < 0) return ['hm', 'Pick the time of the first dose.'];
    if (s.t === 'taper') {
      if (!d.ts.some(function (x) { return M.parseHM(x.h) >= 0; })) return ['tm', 'Add at least one time.'];
      for (var i = 0; i < s.steps.length; i++) if (!s.steps[i].ts.length) return ['sq', 'Step ' + (i + 1) + ' needs an amount at one time at least.'];
    }
    if (!M.isKey(d.start)) return ['start', 'Pick a start date.'];
    if (d.end && (!M.isKey(d.end) || d.end < d.start)) return ['end', 'The end date is before the start.'];
    if (d.count !== '' && !(num(d.count, -1) >= 0)) return ['count', 'Enter how many you have, or leave it empty.'];
    return null;
  }
  function timesHtml(d, form, withQ) {
    return '<div class="mz-times">' + d.ts.map(function (x, i) {
      return '<div class="mz-trow"><input type="time" class="mz-in" data-f="tm" data-i="' + i + '" value="' + esc(x.h) + '" aria-label="Time ' + (i + 1) + '">' +
        (withQ ? amt('tq', x.q, form, ' data-i="' + i + '" aria-label="Amount at time ' + (i + 1) + '"') : '') +
        (d.ts.length > 1 ? '<button type="button" class="mz-ib" data-act="t-del" data-v="' + i + '" aria-label="Remove time ' + (i + 1) + '" title="Remove">✕</button>' : '<span class="mz-ib-sp"></span>') + '</div>';
    }).join('') + (d.ts.length < M.MAX_TIMES ? '<button type="button" class="mz-btn sm" data-act="t-add">＋ Add a time</button>' : '') + '</div>';
  }
  // The schedule editor as separate keyed blocks: typing a time re-renders only the '~' blocks
  // (the taper header and the preview), never the row holding the field being typed in.
  function schedBlocks(d) {
    var f = d.form, out = [], step = d.t === 'prn' || d.t === 'hours' || d.t === 'taper';
    out.push(['sc', '<div class="mz-grid2">' + field('How often', '<select class="mz-sel" data-f="t">' + M.TYPE_ORDER.map(function (k) { return '<option value="' + k + '"' + (k === d.t ? ' selected' : '') + '>' + M.TYPES[k] + '</option>'; }).join('') + '</select>') +
      (step ? '' : field('Usual dose', amt('dose', d.dose, f))) + '</div>']);
    switch (d.t) {
      case 'daily': out.push(['sce', timesHtml(d, f, true)]); break;
      case 'week':
        out.push(['dw', '<div class="mz-dows" role="group" aria-label="Days">' + [1, 2, 3, 4, 5, 6, 0].map(function (w) {
          var on = d.days.indexOf(w) >= 0;
          return '<button type="button" class="mz-dw' + (on ? ' on' : '') + '" data-act="dow" data-v="' + w + '" aria-pressed="' + on + '">' + M.DOW[w] + '</button>';
        }).join('') + '</div>']);
        out.push(['sce', timesHtml(d, f, true)]);
        break;
      case 'ndays':
        out.push(['sco', '<div class="mz-grid2">' + field('Every', '<span class="mz-amt"><input type="number" min="2" max="365" class="mz-in" data-f="nd" value="' + esc(d.nd) + '"><span class="mz-unit">days</span></span>') + field('Starting', '<input type="date" class="mz-in" data-f="a" value="' + d.a + '">') + '</div>']);
        out.push(['sce', timesHtml(d, f, true)]);
        break;
      case 'cycle':
        out.push(['sco', '<div class="mz-grid3">' + field('Days on', '<input type="number" min="1" max="365" class="mz-in" data-f="on" value="' + esc(d.on) + '">') + field('Days off', '<input type="number" min="1" max="365" class="mz-in" data-f="off" value="' + esc(d.off) + '">') +
          field('Cycle starts', '<input type="date" class="mz-in" data-f="a" value="' + d.a + '">') + '</div>']);
        out.push(['sce', timesHtml(d, f, true)]);
        break;
      case 'hours':
        out.push(['sco', '<div class="mz-grid2">' + field('Every', '<span class="mz-amt"><input type="number" min="1" max="72" class="mz-in" data-f="hn" value="' + esc(d.hn) + '"><span class="mz-unit">hours</span></span>') +
          field('Amount', amt('hq', d.hq, f)) + field('First dose at', '<input type="time" class="mz-in" data-f="hm" value="' + esc(d.hm) + '">') + field('Starting', '<input type="date" class="mz-in" data-f="a" value="' + d.a + '">') + '</div>']);
        out.push(['sch', '<p class="mz-help">Doses follow the clock: every 8 hours from 6:00 AM is 6 AM, 2 PM and 10 PM each day.</p>']);
        break;
      case 'taper':
        out.push(['sco', '<div class="mz-grid2">' + field('Taper starts', '<input type="date" class="mz-in" data-f="a" value="' + d.a + '">') + '</div>']);
        out.push(['tml', '<div class="mz-ml">Times of day</div>']);
        out.push(['sce', timesHtml(d, f, false)]);
        out.push(['tsl', '<div class="mz-ml">Steps <i>amount at each time, in ' + esc(M.unitWord(f, 2)) + '</i></div>']);
        out.push(['~tph', '<div class="mz-tp-r h" style="--cols:' + d.ts.length + '"><span>Days</span>' + d.ts.map(function (x) { var mm = M.parseHM(x.h); return '<span>' + esc(mm >= 0 ? M.fmtMin(mm, P.h12) : '–') + '</span>'; }).join('') + '<span></span></div>']);
        out.push(['tpr', '<div class="mz-taper" style="--cols:' + d.ts.length + '">' + d.steps.map(function (st, i) {
          return '<div class="mz-tp-r"><input type="number" min="1" max="365" class="mz-in" data-f="sd" data-i="' + i + '" value="' + esc(st.d) + '" aria-label="Step ' + (i + 1) + ' days">' +
            d.ts.map(function (x, j) { return '<input type="number" inputmode="decimal" step="any" min="0" class="mz-in" data-f="sq" data-i="' + i + '" data-j="' + j + '" value="' + esc(st.q[j] == null ? '0' : st.q[j]) + '" aria-label="Step ' + (i + 1) + ' amount at time ' + (j + 1) + '">'; }).join('') +
            (d.steps.length > 1 ? '<button type="button" class="mz-ib" data-act="s-del" data-v="' + i + '" aria-label="Remove step ' + (i + 1) + '" title="Remove">✕</button>' : '<span class="mz-ib-sp"></span>') + '</div>';
        }).join('') + (d.steps.length < M.MAX_STEPS ? '<button type="button" class="mz-btn sm" data-act="s-add">＋ Add a step</button>' : '') + '</div>']);
        out.push(['tph', '<label class="mz-check"><input type="checkbox" data-f="hold"' + (d.hold ? ' checked' : '') + '><span>Keep taking the last step after the taper</span></label>']);
        break;
      case 'prn':
        out.push(['sco', '<div class="mz-grid3">' + field('Amount', amt('pq', d.pq, f)) + field('Min gap', '<span class="mz-amt"><input type="number" inputmode="decimal" step="any" min="0" class="mz-in" data-f="gap" value="' + esc(d.gap) + '" placeholder="none"><span class="mz-unit">hours</span></span>') +
          field('Max in 24 h', amt('max', d.max, f, ' placeholder="none"')) + '</div>']);
        out.push(['sch', '<p class="mz-help">Log a dose too soon or over the 24-hour max and you’ll get a warning first.</p>']);
        break;
    }
    return out;
  }
  function schedPreview(d) {
    var s = draftSched(d), today = P.today;
    var tmp = M.makeMed({ name: d.name || 'x', form: d.form, dose: num(d.dose, 1), start: d.start, end: d.end, s: s }, 'tmp0', today, 0);
    if (!tmp) return '';
    var txt0 = M.schedText(tmp, tmp.sv[0].s, P.h12);
    if (s.t === 'prn') return txt0;
    var from = d.start > today ? d.start : today, list = [], st = { meds: [tmp], log: {}, cfg: S().cfg }, now = Date.now();
    M.expand(st, from, M.addDays(from, 40), Z()).forEach(function (sl) { if (sl.p > now - 30 * MIN && list.length < 4) list.push(sl); });
    return txt0 + (list.length ? '<br><span class="mz-faint">Next: ' + list.map(function (sl) { return esc(dayWord(sl.k, today) + ' ' + clock(sl.p)); }).join(', ') + '</span>' : '<br><span class="mz-faint">No doses in the next 40 days.</span>');
  }
  SHEETS.med = function (sh, d) {
    var m = d.id ? find(d.id) : null;
    if (d.id && !m) return null;
    var f = d.form, tab = f === 'tab' || f === 'cap', s = S();
    var schedChanged = m && d.orig !== JSON.stringify(draftSched(d)) && M.hasRecords(s, m.id);
    var blocks = [
      ['nm', '<div class="mz-grid-nm">' + field('Name', txt('name', d.name, ' maxlength="60" placeholder="e.g. Lisinopril" autocomplete="off" spellcheck="false"' + (m ? '' : ' autofocus'))) +
        field('Strength', '<span class="mz-strength">' + txt('str', d.str, ' maxlength="24" placeholder="10" inputmode="decimal" autocomplete="off"') +
          '<select class="mz-sel" data-f="su" aria-label="Unit">' + M.UNITS.concat(M.UNITS.indexOf(d.su) < 0 && d.su ? [d.su] : []).map(function (u) { return '<option' + (u === d.su ? ' selected' : '') + '>' + esc(u) + '</option>'; }).join('') + '<option value=""' + (!d.su ? ' selected' : '') + '>—</option></select></span>') + '</div>'],
      ['kd', choice('set', 'kind', [['rx', 'Prescription'], ['otc', 'Over the counter'], ['sup', 'Supplement']], d.kind, 'wrap')],
      ['fm', '<div class="mz-ml">Form</div><div class="mz-chips forms">' + M.FORM_ORDER.map(function (k) {
        var on = k === f;
        return '<button type="button" class="mz-chip' + (on ? ' on' : '') + '" data-act="set" data-f="form" data-v="' + k + '" aria-pressed="' + on + '">' + glyph({ id: 'x', form: k, color: d.color, shape: k === 'tab' || k === 'cap' ? d.shape : '' }, 'xs') + M.FORMS[k].label + '</button>';
      }).join('') + '</div>'],
      ['ap', '<div class="mz-ml">Looks like <i>optional — helps you tell pills apart</i></div><div class="mz-swatches" role="group" aria-label="Color">' +
        '<button type="button" class="mz-swc none' + (!d.color ? ' on' : '') + '" data-act="set" data-f="color" data-v="" aria-pressed="' + !d.color + '" aria-label="No color" title="No color"></button>' +
        M.COLOR_ORDER.map(function (c) { var on = d.color === c; return '<button type="button" class="mz-swc' + (on ? ' on' : '') + '" style="--sw:' + M.COLORS[c].hex + '" data-act="set" data-f="color" data-v="' + c + '" aria-pressed="' + on + '" aria-label="' + M.COLORS[c].label + '" title="' + M.COLORS[c].label + '"></button>'; }).join('') + '</div>' +
        (tab ? '<div class="mz-chips shapes" role="group" aria-label="Shape">' + M.SHAPE_ORDER.map(function (k) {
          var on = d.shape === k;
          return '<button type="button" class="mz-chip' + (on ? ' on' : '') + '" data-act="set" data-f="shape" data-v="' + (on ? '' : k) + '" aria-pressed="' + on + '">' + glyph({ id: 'x', form: 'tab', color: d.color, shape: k }, 'xs') + M.SHAPES[k] + '</button>';
        }).join('') + '</div>' : '')],
      ['h-sc', '<div class="mz-fh">Schedule</div>'],
    ].concat(schedBlocks(d), [
      ['~pv', '<p class="mz-preview">' + schedPreview(d) + '</p>'],
      schedChanged ? ['eff', '<div class="mz-ml">The new schedule starts</div>' + choice('set', 'eff', [['today', 'Today'], ['tomorrow', 'Tomorrow']], d.eff) + '<p class="mz-help">Earlier days keep the old schedule, so your history stays as it was.</p>'] : null,
      ['h-ins', '<div class="mz-fh">Instructions</div>'],
      ['ins', '<div><div class="mz-chips">' + M.INSTR_ORDER.map(function (k) {
        var on = d.ins.indexOf(k) >= 0;
        return '<button type="button" class="mz-chip' + (on ? ' on' : '') + '" data-act="ins" data-v="' + k + '" aria-pressed="' + on + '">' + esc(M.INSTR[k]) + '</button>';
      }).join('') + '</div>' + txt('it', d.it, ' maxlength="200" placeholder="Other directions (optional)" aria-label="Other directions"') + '</div>'],
      ['h-dt', '<div class="mz-fh">Dates</div>'],
      ['dt', '<div class="mz-grid2">' + field('Start', '<input type="date" class="mz-in" data-f="start" value="' + esc(d.start) + '">') + field('End <i>optional</i>', '<input type="date" class="mz-in" data-f="end" value="' + esc(d.end) + '" min="' + esc(d.start) + '">') + '</div>'],
      ['h-sp', '<div class="mz-fh">Supply, refills &amp; reminders</div>'],
      ['sp', '<div class="mz-grid3">' +
        (m ? '' : field('On hand now', amt('count', d.count, f, ' placeholder="skip"'))) +
        field('Remind me', '<select class="mz-sel" data-f="rd">' + [[0, 'Off'], [3, '3 days left'], [5, '5 days left'], [7, '7 days left'], [10, '10 days left'], [14, '14 days left'], [21, '21 days left']].map(function (o) { return '<option value="' + o[0] + '"' + (String(o[0]) === String(d.rd) ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>') +
        field('Refills left', '<input type="number" min="0" max="99" class="mz-in" data-f="rl" value="' + esc(d.rl) + '" placeholder="–">') + '</div>'],
      ['rm', sw('set-tog', 'rem', d.rem, 'Dose reminders for this medication', '')],
      d.more ? ['h-mo', '<div class="mz-fh">Details</div>'] : null,
      ['mo', d.more ? '<div class="mz-more"><div class="mz-grid2">' + field('Prescriber', txt('pr', d.pr, ' maxlength="80"')) + field('Pharmacy', txt('ph', d.ph, ' maxlength="80"')) + field('Rx number', txt('rx', d.rx, ' maxlength="40" autocomplete="off"')) + '</div>' +
        field('Notes', '<textarea class="mz-in" data-f="notes" rows="3" maxlength="1000" placeholder="Why you take it, side effects to watch for…">' + esc(d.notes) + '</textarea>') + '</div>' :
        '<button type="button" class="mz-tog" data-act="more" aria-expanded="false"><span aria-hidden="true">▸</span>Prescriber, pharmacy, Rx number, notes</button>'],
      err(d),
    ]).filter(Boolean);
    return { title: m ? 'Edit medication' : 'Add a medication', cls: 'tall', blocks: blocks,
      foot: foot(m ? bt('m-del', 'Delete…', 'danger') : '', bt('sheet-x', 'Cancel') + bt('m-save', m ? 'Save' : 'Add', 'primary')) };
  };
  function openMedForm(id, preset) {
    var m = id ? find(id) : null;
    if (!m && S().meds.length >= M.MAX_MEDS) { toast('That’s the limit of ' + M.MAX_MEDS + ' medications — delete a stopped one first', 'error', 3000); return; }
    openSheet('med', { draft: medDraft(m, preset) });
  }
  function saveMed() {
    var d = P.draft, bad = draftCheck(d);
    if (bad) { d.err = bad[1]; renderSheet(); focusField(bad[0]); return; }
    var s = S(), today = P.today, ns = nowS(), sched = draftSched(d);
    var fields = { name: d.name, str: d.str, su: d.su, kind: d.kind, form: d.form, dose: num(d.dose, 1), color: d.color, shape: d.form === 'tab' || d.form === 'cap' ? d.shape : '',
      ins: d.ins.slice(), it: d.it, pr: d.pr, ph: d.ph, rx: d.rx, start: d.start, end: d.end, notes: d.notes, rd: Math.round(num(d.rd, 0)), rl: d.rl === '' ? -1 : Math.round(num(d.rl, -1)), rem: d.rem ? 1 : 0, s: sched };
    var m;
    if (d.id) {
      var eff = d.eff === 'tomorrow' ? M.addDays(today, 1) : today;
      if (d.orig === JSON.stringify(sched)) delete fields.s;
      m = M.updateMed(s, d.id, fields, eff, today, ns);
    } else {
      m = M.addMed(s, fields, newId('m'), today, ns);
      if (m && d.count !== '') M.addFill(s, m.id, 's', Date.now(), num(d.count, 0), '', ns);
    }
    if (!m) { toast('Couldn’t save that medication', 'error'); return; }
    A.commit();
    closeSheet();
    say((d.id ? 'Saved ' : 'Added ') + M.medLabel(m), 'success');
    if (!d.id && P.view !== 'today' && P.view !== 'meds') setView('today');
    render();
  }
  function focusField(f) {
    var el = P.host.querySelector('[data-f="' + f + '"]') || P.host.querySelector('[data-act="' + f + '"]');
    if (el) { try { el.focus(); el.scrollIntoView({ block: 'center' }); } catch (e) {} }
  }

  // ---- settings & about -------------------------------------------------------------------------------
  SHEETS.settings = function () {
    var c = S().cfg, perm = A.notifyPerm(), dz = A.deviceZone(), dzl = M.zoneLabel(dz) || 'this device’s';
    var permTxt = { granted: 'Allowed — reminders appear as system notifications.', default: 'Not asked yet — reminders show inside the app for now.',
      denied: 'Blocked in the browser’s site settings — reminders show inside the app instead.', unsupported: 'Not available in this browser — reminders show inside the app.' }[perm] || '';
    var opt = function (list, cur, f) { return '<select class="mz-sel" data-f="' + f + '">' + list.map(function (n) { return '<option value="' + n + '"' + (n === cur ? ' selected' : '') + '>' + (n ? n + ' min' : 'none') + '</option>'; }).join('') + '</select>'; };
    return { title: 'Settings & privacy', cls: 'tall', blocks: [
      ['rem', '<section class="mz-fs"><div class="mz-ml">Reminders</div>' +
        sw('cfg', 'rem', c.rem, 'Remind me when a dose is due', 'While Cade.txt is open — in a tab or the installed app. When it’s closed nothing can remind you, so keep a phone alarm for doses that matter.') +
        sw('cfg', 'nag', c.nag, 'Follow up once if a dose isn’t checked off', 'One more nudge ' + c.late + ' min after the planned time.') +
        '<div class="mz-srow"><span class="mz-tx"><span class="mz-name">Notifications</span><span class="mz-hint">' + esc(permTxt) + '</span></span>' + (perm === 'default' ? bt('perm-yes', 'Allow', 'sm accent') : '') + '</div>' +
        '<div class="mz-row-btns">' + bt('test-rem', 'Show a test reminder', 'sm') + '</div></section>'],
      ['priv', '<section class="mz-fs"><div class="mz-ml">Privacy</div>' + sw('cfg', 'hide', c.hide, 'Hide medication names in notifications', 'Reminders say “A dose is due” instead, so names never show on a lock screen or over someone’s shoulder.') + '</section>'],
      ['win', '<section class="mz-fs"><div class="mz-ml">On time means</div><div class="mz-grid2">' + field('Up to … early', opt([0, 15, 30, 45, 60, 90, 120], c.early, 'early')) + field('Up to … late', opt([15, 30, 45, 60, 90, 120, 180, 240], c.late, 'late')) + '</div>' +
        '<p class="mz-help">A dose is “due” in that window, then “late”, and “missed” once the next dose of the same medication comes up (or 12 hours later).</p></section>'],
      ['tz', '<section class="mz-fs"><div class="mz-ml">Time zone</div>' + (c.tz ?
        '<p class="mz-help">Doses follow <b>' + esc(M.zoneLabel(c.tz)) + '</b> time (interval timing, chosen while traveling). This device is on ' + esc(dzl) + ' time.</p><div class="mz-row-btns">' + bt('tz-unpin', 'Follow this device’s clock', 'sm') + '</div>' :
        '<p class="mz-help">Doses follow this device’s clock (' + esc(dzl) + '): 8:00 AM stays 8:00 AM wherever you are. When your time zone changes, you’ll be asked whether to keep clock times or keep the hours between doses.</p>' +
        (dz ? '<div class="mz-row-btns">' + bt('tz-pin', 'Pin to ' + esc(dzl) + ' time', 'sm') + '</div>' : '')) + '</section>'],
      ['data', '<section class="mz-fs"><div class="mz-ml">Your data</div><div class="mz-row-btns">' + bt('backup', 'Download a backup', 'sm') + bt('restore', 'Restore from a backup…', 'sm') + bt('wipe', 'Delete everything…', 'sm danger') + '</div>' +
        '<input type="file" accept="application/json,.json" class="mz-file" data-f="file" hidden></section>'],
      ['about', '<section class="mz-fs mz-about"><div class="mz-ml">About</div>' +
        '<p><b>A personal log, not medical advice.</b> It doesn’t check doses or interactions. Follow your prescriber’s and pharmacist’s directions, and ask them if anything here looks wrong.</p>' +
        '<p><b>Reminders</b> work only while Cade.txt is open. Each one shows once, even across reloads and tabs.</p>' +
        '<p><b>Where it’s stored.</b> Your medications and log sync across your devices through your Cade account, encrypted with your sync key before they leave this device, so the server can’t read them. This browser also keeps a plain, unencrypted copy so it works offline — anyone who can use this browser profile could read it.</p>' +
        '<p><b>History</b> is kept for two years (less if the log grows very large); counts stay right when old entries are trimmed.</p></section>'],
    ], foot: foot('', bt('sheet-x', 'Done', 'primary')) };
  };
  function testReminder() {
    var hide = S().cfg.hide, title = '💊 ' + (hide ? 'Medication reminder' : 'Test reminder'), body = hide ? 'A dose is due.' : 'This is how a dose reminder looks.';
    var inApp = function () { say(title + ' — ' + body, 'info', 4000); };
    if (A.notifyPerm() === 'granted') A.sysNotify(title, { body: body, tag: 'cade-meds-test' }, function () { open(true); }, inApp);
    else inApp();
  }
  function backup() {
    var data = JSON.stringify(Object.assign({ app: 'cade-meds' }, M.serialize(S())), null, 1);
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    a.download = 'meds-backup-' + P.today + '.json';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    say('Backup downloaded — it isn’t encrypted, so keep it somewhere private', 'info', 5000);
  }
  function restore(file) {
    if (!file) return;
    if (file.size > 2e6) { toast('That file is too big to be a backup', 'error'); return; }
    var rd = new FileReader();
    rd.onload = function () {
      var data = null;
      try { data = JSON.parse(String(rd.result)); } catch (e) {}
      if (!data || typeof data !== 'object' || !Array.isArray(data.meds)) { toast('That doesn’t look like a Meds & Doses backup', 'error', 2600); return; }
      var inc = M.normalize(data, Date.now()), st = S(), before = st.meds.length, merged = M.merge(st, inc);
      st.cfg = merged.cfg; st.meds = merged.meds; st.gone = merged.gone; st.log = merged.log; st.fills = merged.fills;
      A.commit();
      render();
      if (P.sheet) renderSheet();
      say('Backup merged — ' + plural(inc.meds.length, 'medication') + ' in it, ' + (st.meds.length - before) + ' new here', 'success', 4000);
    };
    rd.readAsText(file);
  }

  function openSheet(kind, o) {
    hideTip();
    if (!P.undo) hideUndo();   // a plain message has been seen; it would sit over the sheet's title
    var ae = doc().activeElement;
    P.sheet = o || {};
    P.sheet.kind = kind;
    P.sheet.ret = ae && ae !== doc().body && P.el.contains(ae) ? ae : null;
    P.draft = P.sheet.draft || {};
    renderSheet(true);
  }
  function closeSheet() {
    if (!P || !P.sheet) return false;
    var ret = P.sheet.ret;
    P.sheet = null; P.draft = null;
    P.host.innerHTML = ''; P.host.hidden = true;
    P.el.classList.remove('mz-sheet-open');
    if (ret && ret.isConnected && P.el.contains(ret)) { try { ret.focus({ preventScroll: true }); } catch (e) {} }
    else { try { P.main.focus({ preventScroll: true }); } catch (e) {} }
    return true;
  }
  // live: only blocks whose key starts with '~' may change (typing must never rebuild its own field).
  function renderSheet(fresh, live) {
    var sh = P && P.sheet;
    if (!sh) return;
    var spec = SHEETS[sh.kind](sh, P.draft);
    if (!spec) { closeSheet(); return; }
    if (fresh || !P.host.firstChild) {
      P.host.innerHTML = '<div class="mz-scrim" data-act="sheet-x"></div><div class="mz-sheet" role="dialog" aria-modal="true"><div class="mz-sh-h"><div class="mz-sh-t"></div>' +
        '<button type="button" class="mz-ib" data-act="sheet-x" aria-label="Close" title="Close (Esc)">✕</button></div><div class="mz-sh-b"></div><div class="mz-sh-f"></div></div>';
      P.host.hidden = false;
      P.el.classList.add('mz-sheet-open');
    }
    var box = P.host.querySelector('.mz-sheet'), body = P.host.querySelector('.mz-sh-b'), ft = P.host.querySelector('.mz-sh-f'), tt = P.host.querySelector('.mz-sh-t');
    box.className = 'mz-sheet' + (spec.cls ? ' ' + spec.cls : '');
    box.setAttribute('aria-label', spec.title);
    var th = '<b>' + esc(spec.title) + '</b>';
    if (tt.__h !== th) { tt.innerHTML = th; tt.__h = th; }
    var fk = focusKey(doc().activeElement);
    if (live) {
      var have = {};
      for (var i = 0; i < body.children.length; i++) have[body.children[i].getAttribute('data-bk')] = body.children[i];
      spec.blocks = spec.blocks.map(function (b) { if (b[0].charAt(0) !== '~' && have[b[0]]) have[b[0]].__mzh = b[1]; return b; });
    }
    patch(body, spec.blocks);
    if (ft.__h !== spec.foot) { ft.innerHTML = spec.foot; ft.__h = spec.foot; }
    restoreFocus(fk, box);
    if (fresh) {
      body.scrollTop = 0;
      var af = box.querySelector('[autofocus]');
      var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      try { (af && !coarse ? af : box.querySelector('.mz-sh-h .mz-ib')).focus({ preventScroll: true }); } catch (e) {}
    }
  }

  // =====================================================================================================
  // Actions
  // =====================================================================================================
  function snap(id) { var r = S().log[id]; return r ? JSON.parse(JSON.stringify(r)) : null; }
  function restoreAll(list) { var ns = nowS(); list.forEach(function (x) { M.restoreRec(S(), x.prev, x.id, ns); }); A.commit(); render(); if (P.sheet) renderSheet(); }
  // The status bar at the foot of the panel: confirmations (with Undo when there is one) and, while
  // the panel is in view, reminders — so nothing piles up over the panel as app toasts.
  function showUndo(msg, fn, ms) {
    if (!P) return;
    P.undo = fn || null;
    if (fn) P.pend = '';   // a fresh action: a queued reminder may be stale now, and Today shows what's due
    P.undoEl.innerHTML = '<span class="mz-undo-t">' + esc(msg) + '</span>' + (fn ? '<button type="button" class="mz-btn sm" data-act="undo-bar">↶ Undo</button>' : '') +
      '<button type="button" class="mz-ib sm" data-act="undo-x" aria-label="Dismiss" title="Dismiss">✕</button>';
    P.undoEl.hidden = false;
    clearTimeout(P.undoT);
    P.undoT = setTimeout(hideUndo, ms || (fn ? 7000 : 3500));
  }
  function inView() { return !!(P && P.el && P.el.isConnected && !isMin() && !(P.el.ownerDocument || document).hidden); }
  // A message from the panel: its own status bar when it's in view, else an app toast.
  function say(msg, type, ms) {
    if (inView() && type !== 'error') showUndo(msg, null, ms);
    else toast(msg, type, ms);
  }
  // A reminder while the panel is in view; an Undo still on offer isn't replaced — the reminder follows it.
  function notify(msg) {
    if (!inView()) return false;
    if (P.undo) P.pend = msg; else showUndo(msg, null, 9000);
    render();
    return true;
  }
  function hideUndo() {
    if (!P) return;
    clearTimeout(P.undoT);
    P.undo = null; P.undoEl.hidden = true; P.undoEl.innerHTML = '';
    var q = P.pend; P.pend = '';
    if (q && inView()) showUndo(q, null, 9000);
  }
  function changed(msg, undo) {
    A.commit();
    render();
    if (P.sheet) renderSheet();
    if (msg) showUndo(msg, undo);
  }
  function takeIds(ids) {
    var now = Date.now(), ns = nowS(), done = [], names = [];
    ids.forEach(function (id) {
      var sl = slotById(id), m = sl && find(sl.m), r = sl && M.liveRec(S(), id);
      if (!m || (r && r.st === 't')) return;
      done.push({ id: id, prev: snap(id) });
      M.take(S(), sl, now, null, '', ns);
      names.push(m.name);
    });
    if (!done.length) return;
    haptic(30);
    changed((names.length === 1 ? 'Took ' + names[0] : 'Took ' + names.length + ' doses') + ' at ' + clock(now), function () { restoreAll(done); });
  }
  function setView(v) {
    if (!/^(today|meds|history|charts|report)$/.test(v)) v = 'today';
    hideTip();
    if (P.view === v && v === 'meds' && P.med) P.med = null;
    P.view = v;
    var loc = A.local();
    if (loc.view !== v) { loc.view = v; A.saveLocal(); }
    render();
  }
  function setDraft(f, v) {
    var d = P.draft;
    if (f === 'form' && v !== 'tab' && v !== 'cap') d.shape = '';
    if (f === 't' && v === 'taper' && d.t !== 'taper') { d.steps = [{ d: '7', q: d.ts.map(function () { return M.fmtNum(num(d.dose, 1)); }) }]; }
    d[f] = v;
  }
  function syncDose(d, v) {
    var old = String(d.dose);
    d.ts.forEach(function (x) { if (String(x.q) === old || x.q === '') x.q = v; });
    if (String(d.hq) === old) d.hq = v;
    if (String(d.pq) === old) d.pq = v;
  }
  function onClick(e) {
    if (!P) return;
    var b = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
    if (!b || !P.el.contains(b) || b.disabled) return;
    var act = b.getAttribute('data-act'), id = b.getAttribute('data-id') || '', v = b.getAttribute('data-v'), f = b.getAttribute('data-f');
    var s = S(), d = P.draft, now = Date.now(), sl, m, r, prev;
    switch (act) {
      // ---- navigation
      case 'view': setView(v); break;
      case 'add': openMedForm(null); break;
      case 'preset': openMedForm(null, v); break;
      case 'settings': openSheet('settings'); break;
      case 'day': P.day = v === '0' ? P.today : M.addDays(P.day, +v); render(); break;
      case 'med': P.med = id; P.logDays = 14; if (P.view !== 'meds') setView('meds'); else { render(); P.main.scrollTop = 0; } break;
      case 'back': P.med = null; render(); break;
      case 'edit': openMedForm(id); break;
      case 'arch-tog': P.showArch = !P.showArch; render(); break;
      case 'log-more': P.logDays = (P.logDays || 14) + 30; render(); break;
      case 'hist-med': P.hMed = id; P.hDay = P.today; P.hMonth = M.monthStart(P.today); setView('history'); break;
      case 'month': P.hMonth = +v < 0 ? M.monthStart(M.addDays(P.hMonth || M.monthStart(P.today), -1)) : M.nextMonth(P.hMonth || M.monthStart(P.today)); render(); break;
      case 'hday': P.hDay = v; render(); break;
      case 'range': P.cRange = +v; render(); break;
      case 'adhU': P.adhU = v; render(); break;
      case 'tbl': P.tbl[v] = !P.tbl[v]; hideTip(); render(); break;
      case 'rp-preset': P.rp.preset = v; if (v === 'custom') { var rg = rpRange(); P.rp.from = P.rp.from || M.addDays(P.today, -29); P.rp.to = P.rp.to || rg[1]; } render(); break;
      case 'rp-print': printReport(); break;
      case 'rp-insert': insertReport(); break;
      case 'rp-copy': if (P.rep) copyText(M.reportMd(P.rep), 'Report copied as Markdown'); break;
      // ---- banners
      case 'travel': A.resolveTravel(v === 'interval'); say(v === 'interval' ? 'Doses stay on ' + M.zoneLabel(S().cfg.tz) + ' time' : 'Doses follow the clock here', 'success'); render(); break;
      case 'perm-yes': A.askPermission(); render(); if (P.sheet) renderSheet(); break;
      case 'perm-no': A.local().ask = 1; A.saveLocal(); render(); break;
      // ---- doses
      case 'take': takeIds([id]); break;
      case 'take-group': takeIds((v || '').split(',').filter(Boolean)); break;
      case 'skip': openSheet('skip', { id: id }); break;
      case 'snooze': openSheet('snooze', { id: id }); break;
      case 'took': openSheet('dose', { id: id, mode: 'took' }); break;
      case 'dose': openSheet('dose', { id: id }); break;
      case 'undo':
        r = M.liveRec(s, id); m = r && find(r.m);
        if (!r) break;
        prev = snap(id);
        M.clearRec(s, id, nowS());
        changed((r.st === 't' ? 'Unchecked ' : 'Un-skipped ') + (m ? m.name : 'dose'), function () { restoreAll([{ id: id, prev: prev }]); });
        break;
      case 'prn-take': {
        m = find(id);
        if (!m) break;
        var sc = schedOf(m), chk = M.prnCheck(s, m, now, sc.q, sc);
        if (chk.warn.length) { openSheet('prn', { id: id }); break; }
        var nr = M.takePrn(s, m.id, now, sc.q, '', nowS());
        haptic(30);
        changed('Logged ' + m.name + ' at ' + clock(now), function () { restoreAll([{ id: nr.id, prev: null }]); });
        break;
      }
      case 'prn': openSheet('prn', { id: id }); break;
      case 'rec': openSheet('rec', { id: id }); break;
      case 'rec-del':
        prev = snap(id);
        if (!prev) break;
        M.clearRec(s, id, nowS());
        changed('Entry deleted', function () { restoreAll([{ id: id, prev: prev }]); });
        break;
      // ---- supply
      case 'refill': openSheet('refill', { id: id }); break;
      case 'count': openSheet('count', { id: id }); break;
      case 'fill-del': {
        var fl = s.fills[id];
        if (!fl) break;
        var fprev = JSON.parse(JSON.stringify(fl));
        M.removeFill(s, id, nowS());
        changed(fl.k === 'r' ? 'Refill deleted' : 'Count deleted', function () {
          var cur = S().fills[id];
          fprev.u = Math.max(nowS(), cur ? cur.u + 1 : 0);
          S().fills[id] = fprev;
          A.commit(); render();
        });
        break;
      }
      // ---- meds
      case 'stop':
        m = find(id);
        if (!m) break;
        var oldEnd = m.end;
        M.setArchived(s, id, true, P.today, nowS());
        changed('Stopped ' + m.name + ' — no doses after ' + M.fmtMD(m.end), function () { var mm = M.setArchived(S(), id, false, P.today, nowS()); if (mm) mm.end = oldEnd; A.commit(); render(); });
        break;
      case 'resume':
        m = find(id);
        if (!m) break;
        M.setArchived(s, id, false, P.today, nowS());
        changed('Resumed ' + m.name);
        break;
      case 'del': case 'm-del':
        m = find(id || (d && d.id));
        if (!m) break;
        openSheet('confirm', { title: 'Delete ' + m.name + '?', msg: 'This removes ' + esc(M.medLabel(m)) + ' and its whole history — every logged dose, refill and count — on all your devices. To keep the history, use <b>Stop taking</b> instead.', label: 'Delete', danger: true,
          fn: function () { var nm = m.name; M.removeMed(S(), m.id, nowS()); P.med = null; A.commit(); closeSheet(); render(); say(nm + ' deleted', 'info'); } });
        break;
      // ---- undo bar
      case 'undo-bar': { var fn = P.undo; hideUndo(); if (fn) fn(); break; }
      case 'undo-x': hideUndo(); break;
      // ---- sheets
      case 'sheet-x': closeSheet(); break;
      case 'cf-go': if (P.sheet && P.sheet.fn) P.sheet.fn(); break;
      case 'd-save': {
        sl = slotById(P.sheet.id); m = sl && find(sl.m);
        if (!m) { closeSheet(); break; }
        var at = dtParse(d.t), q = num(d.q, NaN);
        if (isNaN(at)) { d.err = 'Pick the time you took it.'; renderSheet(); break; }
        if (at > now + 5 * MIN) { d.err = 'That time hasn’t happened yet.'; renderSheet(); break; }
        if (!(q > 0)) { d.err = 'Enter the amount you took.'; renderSheet(); break; }
        r = M.liveRec(s, sl.id); prev = snap(sl.id);
        if (r && r.st === 't') M.editRec(s, sl.id, { t: at, q: q, r: d.r }, nowS());
        else M.take(s, sl, at, q, d.r, nowS());
        closeSheet();
        haptic(30);
        changed((r && r.st === 't' ? 'Updated ' : 'Took ') + m.name + ' at ' + clock(at), function () { restoreAll([{ id: sl.id, prev: prev }]); });
        break;
      }
      case 'd-clear': {
        var cid = P.sheet.id;
        prev = snap(cid);
        M.clearRec(s, cid, nowS());
        closeSheet();
        changed('Dose cleared', function () { restoreAll([{ id: cid, prev: prev }]); });
        break;
      }
      case 'd-skip': { var did = P.sheet.id; closeSheet(); openSheet('skip', { id: did }); break; }
      case 'd-snooze': { var nid = P.sheet.id; closeSheet(); openSheet('snooze', { id: nid }); break; }
      case 'sk-r': case 'sk-go': {
        sl = slotById(P.sheet.id); m = sl && find(sl.m);
        if (!m) { closeSheet(); break; }
        prev = snap(sl.id);
        M.skip(s, sl, act === 'sk-r' ? v : d.r, now, nowS());
        closeSheet();
        changed('Skipped ' + m.name, function () { restoreAll([{ id: sl.id, prev: prev }]); });
        break;
      }
      case 'sn': {
        sl = slotById(P.sheet.id); m = sl && find(sl.m);
        if (!m) { closeSheet(); break; }
        prev = snap(sl.id);
        var until = now + (+v) * MIN;
        M.snooze(s, sl, until, nowS());
        closeSheet();
        changed('Snoozed ' + m.name + ' until ' + clock(until), function () { restoreAll([{ id: sl.id, prev: prev }]); });
        break;
      }
      case 'p-save': {
        m = find(P.sheet.id);
        if (!m) { closeSheet(); break; }
        var pat = dtParse(d.t), pq = num(d.q, NaN);
        if (isNaN(pat)) { d.err = 'Pick when you took it.'; renderSheet(); break; }
        if (pat > now + 5 * MIN) { d.err = 'That time hasn’t happened yet.'; renderSheet(); break; }
        if (!(pq > 0)) { d.err = 'Enter the amount.'; renderSheet(); break; }
        var pr = M.takePrn(s, m.id, pat, pq, d.r, nowS());
        closeSheet();
        haptic(30);
        changed('Logged ' + m.name + ' at ' + clock(pat), function () { restoreAll([{ id: pr.id, prev: null }]); });
        break;
      }
      case 'r-save': {
        var rid = P.sheet.id, rat = dtParse(d.t), rq = num(d.q, NaN);
        if (isNaN(rat) || rat > now + 5 * MIN) { d.err = 'Pick a time that has passed.'; renderSheet(); break; }
        if (!(rq > 0)) { d.err = 'Enter the amount.'; renderSheet(); break; }
        prev = snap(rid);
        M.editRec(s, rid, { t: rat, q: rq, r: d.r }, nowS());
        closeSheet();
        changed('Dose updated', function () { restoreAll([{ id: rid, prev: prev }]); });
        break;
      }
      case 'r-del': {
        var xid = P.sheet.id;
        prev = snap(xid);
        M.clearRec(s, xid, nowS());
        closeSheet();
        changed('Entry deleted', function () { restoreAll([{ id: xid, prev: prev }]); });
        break;
      }
      case 'f-save': {
        m = find(P.sheet.id);
        if (!m) { closeSheet(); break; }
        var fq = num(d.q, NaN), ft = dtParse(d.t);
        if (!(fq > 0)) { d.err = 'Enter how many you picked up.'; renderSheet(); break; }
        if (isNaN(ft) || ft > now + 5 * MIN) { d.err = 'Pick a time that has passed.'; renderSheet(); break; }
        var nf = M.addFill(s, m.id, 'r', ft, fq, d.r, nowS());
        if (d.dec && m.rl > 0) M.updateMed(s, m.id, { rl: m.rl - 1 }, '', P.today, nowS());
        closeSheet();
        changed('Refill added: +' + M.fmtNum(fq), function () { M.removeFill(S(), nf.id, nowS()); A.commit(); render(); });
        break;
      }
      case 'c-save': {
        m = find(P.sheet.id);
        if (!m) { closeSheet(); break; }
        var cq = num(d.q, NaN);
        if (!(cq >= 0)) { d.err = 'Enter a count (0 or more).'; renderSheet(); break; }
        var cf = M.addFill(s, m.id, 's', now, cq, '', nowS());
        closeSheet();
        changed('Count set to ' + M.fmtNum(cq), function () { M.removeFill(S(), cf.id, nowS()); A.commit(); render(); });
        break;
      }
      // ---- the medication form
      case 'set': setDraft(f, v); renderSheet(); break;
      case 'set-tog': d[f] = d[f] ? 0 : 1; renderSheet(); break;
      case 'ins': { var ix = d.ins.indexOf(v); if (ix >= 0) d.ins.splice(ix, 1); else d.ins.push(v); renderSheet(); break; }
      case 'dow': { var w = +v, wi = d.days.indexOf(w); if (wi >= 0) d.days.splice(wi, 1); else d.days.push(w); d.days.sort(); renderSheet(); break; }
      case 't-add': {
        var lastM = d.ts.length ? M.parseHM(d.ts[d.ts.length - 1].h) : 420, nm = lastM >= 0 ? Math.min(1439, lastM + (lastM < 720 ? 720 : 120)) : 480;
        d.ts.push({ h: hmVal(nm), q: d.t === 'taper' ? '' : M.fmtNum(num(d.dose, 1)) });
        d.steps.forEach(function (st) { st.q.push('0'); });
        renderSheet();
        var tms = P.host.querySelectorAll('[data-f="tm"]');
        if (tms.length) try { tms[tms.length - 1].focus(); } catch (x) {}
        break;
      }
      case 't-del': { var ti = +v; d.ts.splice(ti, 1); d.steps.forEach(function (st) { st.q.splice(ti, 1); }); renderSheet(); break; }
      case 's-add': { var ls = d.steps[d.steps.length - 1]; d.steps.push({ d: ls ? ls.d : '7', q: ls ? ls.q.slice() : d.ts.map(function () { return '1'; }) }); renderSheet(); break; }
      case 's-del': d.steps.splice(+v, 1); renderSheet(); break;
      case 'more': d.more = true; renderSheet(); focusField('pr'); break;
      case 'm-save': saveMed(); break;
      // ---- settings
      case 'cfg': { var patchC = {}; patchC[f] = S().cfg[f] ? 0 : 1; M.setCfg(s, patchC, nowS()); A.commit(); renderSheet(); render(); break; }
      case 'test-rem': testReminder(); break;
      case 'tz-pin': M.setCfg(s, { tz: A.deviceZone() }, nowS()); A.commit(); renderSheet(); render(); say('Doses now stay on ' + M.zoneLabel(A.deviceZone()) + ' time', 'success'); break;
      case 'tz-unpin': M.setCfg(s, { tz: '' }, nowS()); A.local().travel = null; A.saveLocal(); A.commit(); renderSheet(); render(); say('Doses follow this device’s clock', 'success'); break;
      case 'backup': backup(); break;
      case 'restore': { var fi = P.host.querySelector('[data-f="file"]'); if (fi) { fi.value = ''; fi.click(); } break; }
      case 'wipe':
        openSheet('confirm', { title: 'Delete everything?', msg: 'Every medication, dose, refill and note is removed from all your devices. This can’t be undone — download a backup first if you might want it back.', label: 'Delete everything', danger: true,
          fn: function () { var ns = nowS(); S().meds.slice().forEach(function (mm) { M.removeMed(S(), mm.id, ns); }); P.med = null; A.commit(); closeSheet(); render(); say('Everything deleted', 'info'); } });
        break;
    }
  }
  function onInput(e) {
    if (!P) return;
    var t = e.target, f = t && t.getAttribute && t.getAttribute('data-f');
    if (!f) return;
    var structural = t.tagName === 'SELECT' || t.type === 'checkbox' || t.type === 'file';
    if (P.sheet && P.host.contains(t)) {
      if (e.type === 'change' && !structural) return;   // already stored on input; a re-render on blur would eat the next click
      if (f === 'file') { restore(t.files && t.files[0]); return; }
      var d = P.draft, v = t.type === 'checkbox' ? (t.checked ? 1 : 0) : t.value, i = +t.getAttribute('data-i'), j = +t.getAttribute('data-j');
      if (P.sheet.kind === 'settings') {
        if (f === 'early' || f === 'late') { var pc = {}; pc[f] = +v; M.setCfg(S(), pc, nowS()); A.commit(); render(); renderSheet(); }
        return;
      }
      if (f === 'tm') d.ts[i].h = v;
      else if (f === 'tq') d.ts[i].q = v;
      else if (f === 'sd') d.steps[i].d = v;
      else if (f === 'sq') d.steps[i].q[j] = v;
      else { if (f === 'dose') syncDose(d, v); setDraft(f, v); }
      if (d.err) d.err = '';
      renderSheet(false, !structural);
      return;
    }
    if (e.type !== 'change') return;
    switch (f) {
      case 'hMed': P.hMed = t.value; break;
      case 'cMed': P.cMed = t.value; break;
      case 'rFrom': P.rp.from = t.value; break;
      case 'rTo': P.rp.to = t.value; break;
      case 'rNotes': A.local().notes = t.checked ? 1 : 0; A.saveLocal(); break;
      default: return;
    }
    render();
  }
  function onKey(e) {
    if (!P || isMin()) return;
    var t = e.target, tag = t.tagName, k = e.key;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      e.stopPropagation();   // typing here must not reach the editor's shortcuts
      if (k === 'Escape') { e.preventDefault(); if (P.sheet) closeSheet(); else { t.blur(); try { P.main.focus({ preventScroll: true }); } catch (x) {} } }
      else if (k === 'Enter' && tag === 'INPUT' && !e.isComposing && P.sheet && t.type !== 'checkbox') {
        e.preventDefault();
        var pri = P.host.querySelector('.mz-sh-f .mz-btn.primary, .mz-sh-f .mz-btn.solid');
        if (pri) pri.click();
      }
      return;
    }
    if (k === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (P.tip) hideTip();
      else if (P.sheet) closeSheet();
      else if (P.view === 'meds' && P.med) { P.med = null; render(); }
      else if (P.view === 'today' && P.day !== P.today) { P.day = P.today; render(); }
      else if (P.view === 'history' && P.hDay && P.hDay !== P.today) { P.hDay = P.today; P.hMonth = M.monthStart(P.today); render(); }
      else close();
      return;
    }
    var ch = chartOf(t);
    if (ch && t === ch && chartKey(ch, k)) { e.preventDefault(); e.stopPropagation(); return; }
    if (P.sheet && k === 'Tab') trapTab(e);
  }
  function trapTab(e) {
    var box = P.host.querySelector('.mz-sheet');
    if (!box) return;
    var els = [].slice.call(box.querySelectorAll('button:not([disabled]), input:not([hidden]), select, textarea, [tabindex="0"]')).filter(function (x) { return x.offsetParent !== null; });
    if (!els.length) return;
    var first = els[0], last = els[els.length - 1], ae = doc().activeElement;
    if (e.shiftKey && (ae === first || !box.contains(ae))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (ae === last || !box.contains(ae))) { e.preventDefault(); first.focus(); }
  }

  // =====================================================================================================
  // Render, tick, open / close
  // =====================================================================================================
  function syncTabs() {
    var dueN = 0;
    if (S().meds.length) {
      var now = Date.now(), z = Z(), t = todayK();
      [M.addDays(t, -1), t].forEach(function (k) { M.dayView(S(), k, now, z).slots.forEach(function (x) { if (x.s === 'due' || x.s === 'late') dueN++; }); });
    }
    var html = VIEWS.map(function (v) {
      var on = v[0] === P.view;
      return '<button type="button" role="tab" class="mz-tab' + (on ? ' on' : '') + '" data-act="view" data-v="' + v[0] + '" aria-selected="' + on + '">' + v[1] + (v[0] === 'today' && dueN ? '<span class="mz-badge" aria-label="' + dueN + ' due">' + dueN + '</span>' : '') + '</button>';
    }).join('');
    if (P.tabs.__h !== html) {
      var fk = focusKey(doc().activeElement);
      P.tabs.innerHTML = html; P.tabs.__h = html;
      restoreFocus(fk, P.tabs);
    }
  }
  function viewBlocks() {
    switch (P.view) {
      case 'meds': return P.med ? medDetailBlocks() : medsBlocks();
      case 'history': return historyBlocks();
      case 'charts': return chartsBlocks();
      case 'report': return reportBlocks();
      default: return todayBlocks();
    }
  }
  function render() {
    if (!P) return;
    var t = todayK();
    if (t !== P.today) { if (P.day === P.today) P.day = t; if (P.hDay === P.today) P.hDay = t; P.today = t; }
    if (!P.day) P.day = t;
    var fk = focusKey(doc().activeElement), where = P.view + '|' + (P.med || '');
    var blocks = viewBlocks();
    if (P.shown !== where) { hideTip(); P.main.scrollTop = 0; P.shown = where; }
    patch(P.main, blocks);
    P.el.setAttribute('data-view', P.view);
    syncTabs();
    if (!P.sheet) restoreFocus(fk);
  }
  function schedTick() {
    if (!P) return;
    clearTimeout(P.tickT); P.tickT = 0;
    if (document.hidden || isMin()) return;
    P.tickT = setTimeout(tick, MIN - (Date.now() % MIN) + 300);
  }
  function tick() {
    if (!P) return;
    var day = todayK() !== P.today;
    if (P.view === 'today' || P.view === 'meds' || day) render(); else syncTabs();
    if (P.sheet && P.sheet.kind === 'prn') renderSheet(false, true);
    schedTick();
  }
  function onVis() { if (!P) return; if (!document.hidden) { A.checkZone(); render(); } schedTick(); }
  function onMinimize() { if (!P) return; clearTimeout(P.tickT); P.tickT = 0; hideTip(); }
  function onRestore() { if (!P) return; render(); schedTick(); }
  function onData(why) {
    if (!P) return;
    render();
    if (P.sheet) renderSheet();
    if (why === 'zone' && A.local().travel && P.view !== 'today') syncTabs();
  }
  function measure() {
    if (!P) return;
    var w = P.main.clientWidth - 24;
    if (w > 0 && Math.abs(w - (P.cw || 0)) > 6) {
      P.cw = w;
      if (P.view === 'charts') { clearTimeout(P.rsT); P.rsT = setTimeout(render, 120); }
    }
  }
  function cleanup() {
    if (!P) return;
    var p = P;
    clearTimeout(p.tickT); clearTimeout(p.undoT); clearTimeout(p.rsT);
    if (p.ptrF) cancelAnimationFrame(p.ptrF);
    document.removeEventListener('visibilitychange', onVis);
    if (p.ro) try { p.ro.disconnect(); } catch (e) {}
    else window.removeEventListener('resize', measure);
    if (p.off) p.off();
    P = null;
    try { A.flush(); } catch (e) {}
  }
  function close() {
    if (!P) return;
    var el = P.el;
    cleanup();
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }
  function open(keep) {
    if (P && P.el && P.el.isConnected) {
      if (Cade.isMinimized && Cade.isMinimized(P.el)) { try { Cade.restorePanel(P.el); } catch (e) {} render(); return; }
      if (keep) { render(); return; }
      close();
      return;
    }
    if (P) cleanup();
    try { Cade.closeAllMenus(); } catch (e) {}
    var el = Cade.mkPanel(PANEL_ID, TITLE, '<div class="mz-wrap"><div class="mz-tabs" role="tablist" aria-label="Views"></div><div class="mz-main" tabindex="-1"></div>' +
      '<div class="mz-undo" role="status" aria-live="polite" hidden></div><div class="mz-host" hidden></div></div>');
    var tools = document.createElement('div');
    tools.className = 'mz-tools';
    tools.innerHTML = '<button type="button" class="mz-hbtn" data-act="add" title="Add a medication" aria-label="Add a medication">＋</button>' +
      '<button type="button" class="mz-hbtn" data-act="settings" title="Settings &amp; privacy" aria-label="Settings and privacy">⚙</button>';
    var head = el.querySelector('.cade-panel-head');
    if (head) head.insertBefore(tools, el.querySelector('.cade-panel-popbtn') || el.querySelector('.cade-panel-minbtn') || el.querySelector('.cade-panel-x'));
    tools.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    var loc = A.local();
    P = { el: el, root: el, main: el.querySelector('.mz-main'), tabs: el.querySelector('.mz-tabs'), undoEl: el.querySelector('.mz-undo'), host: el.querySelector('.mz-host'),
      view: loc.view || 'today', today: todayK(), day: '', h12: A.h12(), med: null, logDays: 14, showArch: false,
      hMonth: '', hMed: '', hDay: '', cRange: 30, cMed: '', adhU: 'w', tbl: {}, cinfo: {}, csig: '', cblocks: null,
      rp: { preset: '30', from: '', to: '' }, rsig: '', rep: null, rhtml: '',
      sheet: null, draft: null, undo: null, undoT: 0, pend: '', tickT: 0, rsT: 0, tip: null, ptrF: 0, ptrE: null, shown: '', cw: 0, off: null, ro: null };
    P.day = P.today;
    el._onClose = cleanup;
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    el.addEventListener('change', onInput);
    el.addEventListener('keydown', onKey);
    el.addEventListener('pointermove', onPtr);
    el.addEventListener('pointerdown', onPtr);
    el.addEventListener('pointerleave', function () { hideTip(); });
    el.addEventListener('focusout', function (e) { if (P && P.tip && chartOf(e.target) && !chartOf(e.relatedTarget)) hideTip(); });
    el.addEventListener('cade-panel-minimize', onMinimize);
    el.addEventListener('cade-panel-restore', onRestore);
    document.addEventListener('visibilitychange', onVis);
    if (window.ResizeObserver) { P.ro = new ResizeObserver(measure); P.ro.observe(P.main); }
    else window.addEventListener('resize', measure);
    P.off = A.onChange(onData);
    A.checkZone();
    if (P.view === 'charts' || !P.ro) measure();   // else the ResizeObserver's first call sizes charts, without forcing a layout now
    render();
    schedTick();
    // focus once the first frame has laid the panel out (focusing now would force a layout)
    requestAnimationFrame(function () { if (P && P.el === el && !P.el.contains(doc().activeElement)) try { P.main.focus({ preventScroll: true }); } catch (e) {} });
  }

  A.ui = { open: open, close: close, say: function (m, ms) { if (!inView()) return false; showUndo(m, null, ms); return true; }, notify: notify, isOpen: inView };
})();
