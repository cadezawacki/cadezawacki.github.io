/* Meds & Doses for Cade.txt — the boot file, the only part loaded at start. It registers
 * the widget and loads meds-core.js (model, sync, reminders, zone watch; it loads meds-ui.js
 * on the first open) only when needed: the panel opens; the core's flag in this device's
 * store ('cade-meds-bg' = { on, at: when next needed, z: zone }) says reminders are on —
 * a little before `at`, or at once if the zone changed; a scan of the synced blob's
 * local copy finds an active med with reminders (needsCore mirrors Model.bgWanted);
 * or a synced copy or another tab turns them on. With no medications a cold start costs
 * just this file and a Cade.syncedBlob registration. */
(function () {
  'use strict';
  var FLAG_KEY = 'cade-meds-bg', MARGIN = 120e3, MAX_WAIT = 6 * 36e5;

  // Could a med in this raw blob need reminders? fromK: earliest day that matters.
  function needsCore(data, fromK) {
    var meds = data && Array.isArray(data.meds) ? data.meds : [], cfg = (data && data.cfg) || {}, fills = (data && data.fills) || {};
    var doses = cfg.rem !== 0 && cfg.rem !== false;
    for (var i = 0; i < meds.length; i++) {
      var m = meds[i], sv = m && Array.isArray(m.sv) ? m.sv : [];
      if (!m || m.arch === 1 || m.arch === true || m.rem === 0 || m.rem === false || (m.end && m.end < fromK)) continue;
      if (doses) for (var j = sv.length - 1; j >= 0; j--) {
        if (sv[j] && sv[j].s && sv[j].s.t !== 'prn') return true;
        if (sv[j] && sv[j].f <= fromK) break;
      }
      if (!(m.rd <= 0)) for (var id in fills) if (id.indexOf(m.id + '.') === 0 && String(fills[id]).charAt(0) !== 'x') return true;
    }
    return false;
  }
  // Load the core: 0 now, n > 0 in n ms, -1 not needed.
  function plan(flag, data, now, zone, fromK) {
    var on = !!(flag && flag.on);
    if (!on && !needsCore(data, fromK)) return -1;
    if (!on || flag.z !== zone || !(flag.at > 0)) return 0;
    return Math.max(0, Math.min(flag.at - MARGIN - now, MAX_WAIT));
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { needsCore: needsCore, plan: plan, FLAG_KEY: FLAG_KEY, MARGIN: MARGIN };
  var Cade = typeof window !== 'undefined' && window.Cade;
  if (!Cade || window.__cadeMedsBoot) return;

  var BASE = (typeof Cade.baseURL === 'function' && Cade.baseURL()) || './txt/widgets/meds/';
  var blob = null, coreLoad = null, timer = 0;

  function core() { return window.__cadeMeds || null; }
  function quiet() {}
  function loadCore() {
    if (core()) return Promise.resolve(core());
    if (coreLoad) return coreLoad;
    stop();
    coreLoad = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = BASE + 'meds-core.js';
      s.async = true;
      s.onload = function () { if (core()) resolve(core()); else reject(new Error('core missing')); };
      s.onerror = function () { reject(new Error('load failed')); };
      document.head.appendChild(s);
    }).catch(function (e) { coreLoad = null; listen(); throw e; });
    return coreLoad;
  }
  function fromK() { var d = new Date(); d.setDate(d.getDate() - 2); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function zone() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } }
  function decide(data) {
    clearTimeout(timer); timer = 0;
    if (core() || coreLoad) return;
    var flag = null;
    try { flag = JSON.parse(Cade.store.get(FLAG_KEY) || 'null'); } catch (e) {}
    var w = plan(flag, data || (blob && blob.get()), Date.now(), zone(), fromK());
    if (w === 0) loadCore().catch(quiet);
    else if (w > 0) timer = setTimeout(decide, w);
  }
  function onVis() { if (!document.hidden) decide(); }
  function onStore(e) { if (!e.key || e.key === FLAG_KEY) decide(); }
  function listen() { document.addEventListener('visibilitychange', onVis); window.addEventListener('storage', onStore); }
  function stop() { clearTimeout(timer); timer = 0; document.removeEventListener('visibilitychange', onVis); window.removeEventListener('storage', onStore); }
  function open(keep) {
    loadCore().then(function (c) { c.open(keep); }, function () {
      try { Cade.showToast('Couldn’t load Meds & Doses — check the connection', 'error', 3000); } catch (e) {}
    });
  }
  function close() { var c = core(); if (c) c.close(); }

  window.__cadeMedsBoot = { base: BASE, loadCore: loadCore, needsCore: needsCore };
  // until the core takes over: a newer synced copy may need it
  try { blob = Cade.syncedBlob('meds', { onChange: function (d) { decide(d); } }); } catch (e) {}
  listen();
  decide();

  Cade.registerWidget({
    name: 'Meds & Doses',
    description: 'Medication schedule, one-tap dose check-off, refill countdown, charts and a printable report for your doctor',
    icon: '💊',
    tags: 'meds,medication,medications,medicine,pills,pill,dose,doses,drug,prescription,rx,supplement,vitamins,refill,pharmacy,reminder,schedule,adherence,as needed,prn,taper,inhaler,health,doctor,report',
    open: open,
    close: close,
  });
})();
