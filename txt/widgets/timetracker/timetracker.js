/* Time Tracker for Cade.txt — the boot file, the only part loaded at app start.
 *
 * The widget is three files:
 *   timetracker.js       this file: registers the widget and decides when the rest is needed;
 *   timetracker-core.js  the model, sync and merge, the footer chip for a running timer and
 *                        idle detection (the design notes are in its header; tested by
 *                        timetracker.test.js);
 *   timetracker-ui.js    the panel (+ timetracker.css), loaded by the core on the first open.
 *
 * The core loads only when it has work to do:
 *   - a timer is running at startup: this device's run flag ('cade-timetracker-run', kept by
 *     the core) is set, or the local copy of the synced blob holds a running entry;
 *   - a synced copy from another device arrives with a running timer (the blob's onChange,
 *     which the core takes over once it's loaded);
 *   - the panel is opened (the widget command, the footer chip, a minimized panel).
 * Otherwise a cold start costs this file and one Cade.syncedBlob registration, which reads
 * the local copy the app already keeps and listens for remote starts.
 */
(function () {
  'use strict';
  var RUN_KEY = 'cade-timetracker-run';

  // Serialized entries are arrays [id, start, length, ...]; length -1 is the running timer.
  function isRunning(data) {
    var en = data && data.en;
    if (!Array.isArray(en)) return false;
    for (var i = en.length - 1; i >= 0; i--) if (Array.isArray(en[i]) && en[i][2] === -1) return true;
    return false;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { isRunning: isRunning, RUN_KEY: RUN_KEY };
  var Cade = typeof window !== 'undefined' && window.Cade;
  if (!Cade || window.__cadeTimeTrackerBoot) return;

  var BASE = (typeof Cade.baseURL === 'function' && Cade.baseURL()) || './txt/widgets/timetracker/';
  var coreLoad = null;

  function core() { return window.__cadeTimeTracker || null; }
  function loadCore() {
    if (core()) return Promise.resolve(core());
    if (coreLoad) return coreLoad;
    coreLoad = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = BASE + 'timetracker-core.js';
      s.async = true;
      s.onload = function () { if (core()) resolve(core()); else reject(new Error('core missing')); };
      s.onerror = function () { reject(new Error('load failed')); };
      document.head.appendChild(s);
    }).catch(function (e) { coreLoad = null; throw e; });
    return coreLoad;
  }
  function quiet() {}
  // Until the core is loaded: a newer synced copy with a running timer (started elsewhere).
  function onBlob(data) { if (isRunning(data)) loadCore().catch(quiet); }
  function open() {
    loadCore().then(function (c) { c.open(); }, function () {
      try { Cade.showToast('Couldn’t load Time Tracker — check the connection', 'error', 3000); } catch (e) {}
    });
  }
  function close() { var c = core(); if (c) c.close(); }

  window.__cadeTimeTrackerBoot = { base: BASE, loadCore: loadCore, isRunning: isRunning };

  var blob = null, flag = '';
  try { blob = Cade.syncedBlob('timetracker', { onChange: onBlob }); } catch (e) {}
  try { flag = Cade.store.get(RUN_KEY) || ''; } catch (e) {}
  if (flag || (blob && isRunning(blob.get()))) loadCore().catch(quiet);

  Cade.registerWidget({
    name: 'Time Tracker',
    description: 'Timers per client and project, a weekly timesheet, reports with charts, rounding, earnings and CSV; synced',
    icon: '⌚',
    tags: 'time tracker,time tracking,timesheet,timer,hours,billable,billing,invoice,clients,projects,tasks,freelance,work log,report,rounding,csv,earnings,stopwatch',
    open: open,
    close: close,
  });
})();
