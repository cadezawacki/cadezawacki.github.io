/* Plants & Garden for Cade.txt: the boot file, the only part loaded at app start.
 * garden-core.js (model, sync, the daily reminder; tested by garden.test.js) loads
 * only when there is work: the panel opens; today's reminder could be due (on for
 * this device, its hour passed, not yet shown here today, and the first due day,
 * from this device's hint for the blob's revision or else the one its writer
 * stored, is today or earlier); or a synced copy arrives while this device has
 * edits it may lack, or one that makes the reminder due. The core then takes over
 * the blob's onChange and loads the panel (garden-ui.js, garden.css) on open.
 */
(function () {
  'use strict';
  var LOCAL_KEY = 'cade-garden-local', HINT_KEY = 'cade-garden-hint', KEY_RE = /^\d{4}-\d\d-\d\d$/;

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dayKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parse(s) { try { return JSON.parse(s || 'null'); } catch (e) { return null; } }
  // This device's reminder settings, as the core reads them.
  function prefs(l) {
    var p = { rem: true, hour: 9, remDay: '' };
    if (l && typeof l === 'object') {
      if (typeof l.rem === 'boolean') p.rem = l.rem;
      if (typeof l.hour === 'number' && l.hour >= 0 && l.hour <= 23) p.hour = Math.floor(l.hour);
      if (typeof l.remDay === 'string') p.remDay = l.remDay;
    }
    return p;
  }
  // Could anything be due by `today`? Not knowing counts as yes: the core decides.
  function dueBy(data, hint, today) {
    if (!data || !Array.isArray(data.plants) || !data.plants.length) return false;
    var nd = hint && hint.r && hint.r === data.r ? hint.nd : data.nd;
    return typeof nd === 'string' && KEY_RE.test(nd) ? nd <= today : true;
  }
  // → { load: true }, or { wait: ms } until the next look.
  function plan(data, p, hint, now) {
    var t = dayKey(now), y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
    var next = new Date(y, m, d + 1, 0, 0, 5) - now;
    if (p.rem && p.remDay !== t && dueBy(data, hint, t)) {
      if (now.getHours() >= p.hour) return { load: true };
      next = Math.min(next, new Date(y, m, d, p.hour, 0, 5) - now);
    }
    return { wait: Math.max(5000, Math.min(next, 3600e3)) };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { dayKey: dayKey, prefs: prefs, dueBy: dueBy, plan: plan };
  var Cade = typeof window !== 'undefined' && window.Cade;
  if (!Cade || window.__cadeGardenBoot) return;

  var BASE = (typeof Cade.baseURL === 'function' && Cade.baseURL()) || './txt/widgets/garden/';
  var coreLoad = null, blob = null, timer = 0;

  function core() { return window.__cadeGarden || null; }
  function get(k) { try { return Cade.store.get(k); } catch (e) { return null; } }
  function loadCore() {
    if (core()) return Promise.resolve(core());
    if (coreLoad) return coreLoad;
    clearTimeout(timer);
    coreLoad = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = BASE + 'garden-core.js';
      s.async = true;
      s.onload = function () { if (core()) resolve(core()); else reject(new Error('core missing')); };
      s.onerror = function () { reject(new Error('load failed')); };
      document.head.appendChild(s);
    }).then(function (c) {
      document.removeEventListener('visibilitychange', onVis);
      return c;
    }, function (e) { coreLoad = null; timer = setTimeout(check, 3600e3); throw e; });
    return coreLoad;
  }
  function quiet() {}
  function check() {
    clearTimeout(timer); timer = 0;
    if (core() || coreLoad) return;
    var r = plan(blob && blob.get(), prefs(parse(get(LOCAL_KEY))), parse(get(HINT_KEY)), new Date());
    if (r.load) loadCore().catch(quiet);
    else timer = setTimeout(check, r.wait);
  }
  // Until the core is loaded: a newer synced copy replaced the local one.
  function onBlob() {
    var h = parse(get(HINT_KEY));
    if (h && h.d) { api.remote = 1; loadCore().catch(quiet); } else check();
  }
  function onVis() { if (!document.hidden) check(); }
  function open() {
    loadCore().then(function (c) { c.open(); }, function () {
      try { Cade.showToast('Couldn’t load Plants & Garden — check the connection', 'error', 3000); } catch (e) {}
    });
  }
  function close() { var c = core(); if (c) c.close(); }

  var api = window.__cadeGardenBoot = { base: BASE, loadCore: loadCore, remote: 0 };
  try { blob = Cade.syncedBlob('garden', { onChange: onBlob }); } catch (e) {}
  document.addEventListener('visibilitychange', onVis);
  check();

  Cade.registerWidget({
    name: 'Plants & Garden',
    description: 'Plant care schedules, a “water today” list, life cycles, a sowing calendar, beds and harvests; synced',
    icon: '🪴',
    tags: 'plants,plant,garden,gardening,houseplant,houseplants,water,watering,fertilize,care,schedule,seeds,sowing,frost,calendar,harvest,vegetables,herbs,flowers,beds,grow,growth log',
    open: open,
    close: close,
  });
})();
