/* AI Hub — a workspace on top of the AI widget's service: the same services
 * and API keys (ai-service.js keeps them on this device; nothing is copied),
 * with more control and more to do.
 *
 *   Chat     many conversations, each with its own agent, model, EFFORT and
 *            thinking settings; streamed answers with the model's thinking
 *            (where the provider shows it), cost and timing per answer;
 *            answers → note, new note, or a list of tasks.
 *   Tasks    a queue of prompts run by agents, with context (a note, a
 *            selection, another note), reference links, dependencies (“after
 *            task X” — its result becomes this one's context) and a
 *            concurrency limit; results kept, re-runnable.
 *   Agents   named presets: model, effort, thinking, temperature, answer
 *            length, system prompt.
 *   Monitor  every run, live: queued / running / done, elapsed, time to the
 *            first word, tokens, cost, the effort actually sent (and what a
 *            model didn't take); this device's services and the devices
 *            sharing models; spend per service and day.
 *   Links    a link shelf (provider key pages included), links found in the
 *            current note, links attached to tasks.
 *   Keys     the service list of the AI widget — add, test, switch off or
 *            remove a service; the AI widget sees the same list.
 *
 * Effort: ai-core.js effortSpec(provider, model) says which levels a model
 * takes (Anthropic output_config.effort, OpenAI-style reasoning_effort,
 * OpenRouter reasoning.effort, Ollama think) and how its thinking is shown or
 * turned off; a level a model doesn't take is never sent — the run says so.
 *
 * Runs live in this module, not in the panel: closing the panel keeps them
 * going (the page must stay open). Data: Cade.idbStore "aihub:data" on this
 * device (conversations, tasks, agents, links, run history, spend). */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;
  var Cade = window.Cade;
  var BASE = Cade.baseURL();
  Cade.loadCSS('aihub.css');
  var CORE_URL = BASE + '../ai/ai-core.js', SVC_URL = BASE + '../ai/ai-service.js';
  var PANEL_ID = 'aihub-panel', DATA_KEY = 'aihub:data';
  var MAX_SESSIONS = 80, MAX_MSGS = 200, MAX_TASKS = 400, MAX_HISTORY = 120, MAX_RESULT = 80000, LEDGER_DAYS = 90;

  var META = {
    name: 'AI Hub',
    description: 'A workspace for your AI models: many chats, agents with their own model and effort level, a task queue with dependencies and links, and a live monitor of every run, its tokens and cost. Uses the AI widget’s services and keys',
    icon: '🧭',
    tags: 'ai hub,ai,hub,agents,agent,tasks,task queue,monitor,effort,reasoning effort,thinking,extended thinking,chat,llm,claude,anthropic,openai,gemini,ollama,openrouter,links,bookmarks,cost,usage,tokens,dashboard,prompt,workflow'
  };

  var esc = function (s) { return Cade.escapeHtml(String(s == null ? '' : s)); };
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 2200); } catch (e) {} }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function now() { return Date.now(); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function coarse() { try { return window.matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } }

  // ---- loading the shared service -----------------------------------------------------------------
  var loads = {};
  function load(url) {
    if (loads[url]) return loads[url];
    return (loads[url] = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = url; s.async = true;
      s.onload = function () { res(); };
      s.onerror = function () { delete loads[url]; rej(new Error('AI failed to load (offline?)')); };
      document.head.appendChild(s);
    }));
  }
  function loadSvc() {
    if (window.__cadeAi) return Promise.resolve(window.__cadeAi);
    return (window.__cadeAiCore ? Promise.resolve() : load(CORE_URL)).then(function () { return load(SVC_URL); }).then(function () {
      if (!window.__cadeAi) throw new Error('AI did not start');
      return window.__cadeAi;
    });
  }

  // ---- data ------------------------------------------------------------------------------------------
  var DEFAULT_AGENTS = [
    { id: 'assistant', name: 'Assistant', icon: '💬', ref: '', effort: '', think: '', temperature: null, maxTokens: 0, system: '' },
    { id: 'thinker', name: 'Deep thinker', icon: '🧠', ref: '', effort: 'high', think: 'show', temperature: null, maxTokens: 0,
      system: 'Think the problem through carefully before answering. State your assumptions, consider alternatives, and check your work. Use Markdown when it helps.' },
    { id: 'quick', name: 'Quick', icon: '⚡', ref: '', effort: 'low', think: 'off', temperature: null, maxTokens: 0,
      system: 'Answer briefly and directly. No preamble.' },
    { id: 'planner', name: 'Planner', icon: '🗂', ref: '', effort: 'medium', think: '', temperature: null, maxTokens: 0,
      system: 'Turn the request into a concrete plan: a Markdown checklist ("- [ ] " items), one actionable step per line, in order. Add a one-line note under a step only when it is needed.' }
  ];
  function freshData() {
    return { v: 1, sessions: [], tasks: [], agents: clone(DEFAULT_AGENTS), links: [], history: [], ledger: {},
      settings: { concurrency: 2, agent: 'assistant', tab: 'chat', session: '', taskFilter: 'open' } };
  }
  var D = null, saveT = 0, loading = null;
  function idb() { return Cade.idbStore || null; }
  function loadData() {
    if (D) return Promise.resolve(D);
    if (loading) return loading;
    var st = idb();
    var p = st ? Promise.resolve(st.get(DATA_KEY)).catch(function () { return null; })
      : Promise.resolve((function () { try { return Cade.store.get(DATA_KEY); } catch (e) { return null; } })());
    return (loading = p.then(function (raw) {
      var d = null;
      try { d = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { d = null; }
      D = normData(d);
      loading = null;
      return D;
    }));
  }
  function normData(d) {
    var f = freshData();
    if (!d || typeof d !== 'object') return f;
    ['sessions', 'tasks', 'agents', 'links', 'history'].forEach(function (k) { if (!Array.isArray(d[k])) d[k] = f[k]; });
    if (!d.agents.length) d.agents = f.agents;
    if (!d.ledger || typeof d.ledger !== 'object') d.ledger = {};
    d.settings = Object.assign(f.settings, d.settings || {});
    // runs don't survive a reload: what was running or queued goes back to the list
    d.tasks.forEach(function (t) {
      if (t.status === 'running' || t.status === 'queued' || t.status === 'waiting') { t.status = 'todo'; t.note = 'Interrupted by a reload'; }
    });
    d.sessions.forEach(function (s) { s.msgs = (s.msgs || []).filter(function (m) { return !m.pending; }); });
    return d;
  }
  function save() {
    clearTimeout(saveT);
    saveT = setTimeout(flush, 400);
  }
  function flush() {
    clearTimeout(saveT); saveT = 0;
    if (!D) return;
    trim();
    var s = JSON.stringify(D), st = idb();
    if (st) Promise.resolve(st.set(DATA_KEY, s)).catch(function () { toast('AI Hub couldn’t save', 'error'); });
    else { try { Cade.store.set(DATA_KEY, s); } catch (e) {} }
  }
  function trim() {
    D.sessions.sort(function (a, b) { return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.at - a.at; });
    if (D.sessions.length > MAX_SESSIONS) D.sessions.length = MAX_SESSIONS;
    D.sessions.forEach(function (s) { if (s.msgs.length > MAX_MSGS) s.msgs = s.msgs.slice(-MAX_MSGS); });
    if (D.tasks.length > MAX_TASKS) {
      var keep = D.tasks.filter(function (t) { return t.status !== 'done'; }), done = D.tasks.filter(function (t) { return t.status === 'done'; });
      D.tasks = keep.concat(done.slice(0, Math.max(0, MAX_TASKS - keep.length)));
    }
    if (D.history.length > MAX_HISTORY) D.history.length = MAX_HISTORY;
    var days = Object.keys(D.ledger).sort();
    if (days.length > LEDGER_DAYS) days.slice(0, days.length - LEDGER_DAYS).forEach(function (k) { delete D.ledger[k]; });
  }
  function agentById(id) { return D.agents.filter(function (a) { return a.id === id; })[0] || D.agents[0]; }
  function sessionById(id) { return D.sessions.filter(function (s) { return s.id === id; })[0] || null; }
  function taskById(id) { return D.tasks.filter(function (t) { return t.id === id; })[0] || null; }
  function linkById(id) { return D.links.filter(function (l) { return l.id === id; })[0] || null; }

  // ---- money and time --------------------------------------------------------------------------------
  function costOf(price, usage) {
    if (!price || !usage) return null;
    if (!isFinite(+price.in) || !isFinite(+price.out)) return null;
    return ((+usage.prompt || 0) * price.in + (+usage.output || 0) * price.out) / 1e6;
  }
  function fmtUsd(n) {
    if (n == null || !isFinite(n)) return '';
    if (n === 0) return '$0';
    if (n < 0.0001) return '<$0.0001';
    if (n < 0.01) return '$' + n.toFixed(4);
    if (n < 10) return '$' + n.toFixed(3).replace(/0$/, '');
    return '$' + n.toFixed(2);
  }
  function kTok(n) { n = +n || 0; return n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1) + 'k' : String(n); }
  function dur(ms) { ms = +ms || 0; if (ms < 1000) return Math.round(ms) + ' ms'; var s = ms / 1000; if (s < 60) return s.toFixed(s < 10 ? 1 : 0) + ' s'; return Math.floor(s / 60) + 'm ' + Math.round(s % 60) + 's'; }
  function ago(ts) {
    var s = Math.max(0, (now() - (+ts || 0)) / 1000);
    if (s < 45) return 'just now';
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' h ago';
    if (s < 86400 * 7) return Math.round(s / 86400) + ' d ago';
    return new Date(+ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }
  function dayKey(ts) { var d = new Date(ts || now()); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function addLedger(label, usage, cost) {
    if (!usage) return;
    var k = dayKey(), day = D.ledger[k] = D.ledger[k] || {}, e = day[label] = day[label] || { n: 0, in: 0, out: 0, cost: 0, unpriced: 0 };
    e.n++; e.in += +usage.prompt || 0; e.out += +usage.output || 0;
    if (cost == null) e.unpriced++; else e.cost += cost;
  }
  function ledgerSum(days) {
    var keys = Object.keys(D.ledger).sort().slice(-days), by = {}, tot = { n: 0, in: 0, out: 0, cost: 0, unpriced: 0 };
    keys.forEach(function (k) {
      var day = D.ledger[k];
      for (var l in day) {
        var e = day[l], b = by[l] = by[l] || { n: 0, in: 0, out: 0, cost: 0, unpriced: 0 };
        ['n', 'in', 'out', 'cost', 'unpriced'].forEach(function (f) { b[f] += e[f] || 0; tot[f] += e[f] || 0; });
      }
    });
    return { by: by, tot: tot };
  }

  // ---- the engine: runs ------------------------------------------------------------------------------
  // run: { id, kind ('chat' | 'task' | 'test'), title, agentId, ref, effort, think, temperature, maxTokens,
  //        build(route) → messages, status ('queued' | 'running' | 'done' | 'error' | 'stopped'), at, startedAt,
  //        firstAt, endedAt, text, thinking, usage, cost, model, modelName, epLabel, via, host, plan, error, ctl, onDone }
  var E = { svc: null, C: null, runs: [], unuse: null, ticks: [], rafId: 0, dirty: {} };
  function active() { return E.runs.filter(function (r) { return r.status === 'running' || r.status === 'queued'; }); }
  function emit(run) {
    if (run) E.dirty[run.id] = 1;
    if (E.rafId) return;
    var raf = window.requestAnimationFrame || function (f) { return setTimeout(f, 16); };
    E.rafId = raf(function () {
      E.rafId = 0;
      var d = E.dirty; E.dirty = {};
      E.ticks.slice().forEach(function (f) { try { f(d); } catch (e) { console.error('aihub', e); } });
    });
  }
  function holdService() {
    if (!E.unuse && E.svc) E.unuse = E.svc.use();
  }
  function maybeRelease() {
    if (E.unuse && !active().length && !U) { E.unuse(); E.unuse = null; }
  }
  function enqueue(spec) {
    var r = {
      id: uid(), kind: spec.kind || 'chat', title: String(spec.title || 'Question').slice(0, 120), agentId: spec.agentId || '', agentName: spec.agentName || '',
      ref: spec.ref || '', effort: spec.effort || '', think: spec.think || '', temperature: spec.temperature, maxTokens: spec.maxTokens || 0,
      build: spec.build, status: 'queued', at: now(), startedAt: 0, firstAt: 0, endedAt: 0, text: '', thinking: '', usage: null, cost: null,
      model: '', modelName: '', epLabel: '', via: '', host: '', plan: null, error: null, ctl: null, onDone: spec.onDone || null, sessionId: spec.sessionId || '', taskId: spec.taskId || '', relay: ''
    };
    E.runs.unshift(r);
    if (E.runs.length > 60) E.runs = E.runs.filter(function (x, i) { return i < 60 || x.status === 'running' || x.status === 'queued'; });
    holdService();
    emit(r);
    pump();
    return r;
  }
  function pump() {
    var lim = Math.max(1, Math.min(8, +(D && D.settings.concurrency) || 2));
    var running = E.runs.filter(function (r) { return r.status === 'running'; }).length;
    var queued = E.runs.filter(function (r) { return r.status === 'queued'; }).reverse();   // oldest first
    while (running < lim && queued.length) { exec(queued.shift()); running++; }
  }
  function stopRun(id) {
    var r = E.runs.filter(function (x) { return x.id === id; })[0];
    if (!r) return;
    if (r.status === 'queued') { r.status = 'stopped'; r.endedAt = now(); finish(r); return; }
    if (r.ctl) { try { r.ctl.abort(); } catch (e) {} }
  }
  function exec(r) {
    var svc = E.svc, C = E.C;
    r.status = 'running'; r.startedAt = now();
    r.ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    emit(r);
    svc.route(r.ref || null).then(function (rt) {
      if (r.status !== 'running') throw C.AiError('aborted', 'Stopped');
      if (!rt.available) throw rt.error;
      var g = rt.group, m = rt.model;
      r.model = m.id; r.modelName = m.name || m.id; r.epLabel = g.label + (g.src !== 'local' ? ' on ' + g.srcName : ''); r.via = rt.via; r.host = rt.host ? rt.host.name : '';
      r.price = m.price || null; r.where = m.where || g.where;
      var spec = C.effortSpec(g.provider, m.id, m);
      r.plan = C.effortPlan(spec, r.effort, r.think);
      r.spec = spec;
      var msgs = r.build ? r.build(rt) : [];
      return Promise.resolve(msgs).then(function (messages) {
        r.sent = messages;
        emit(r);
        return svc.chat(messages, {
          model: C.refKey(g.src, g.ep, m.id), effort: r.plan.effort, think: r.plan.think,
          temperature: r.temperature != null && r.temperature !== '' ? +r.temperature : undefined, maxTokens: +r.maxTokens || undefined,
          signal: r.ctl ? r.ctl.signal : undefined,
          onToken: function (d, full) { if (!r.firstAt) r.firstAt = now(); r.text = full != null ? full : r.text + d; emit(r); },
          onThinking: function (t) { r.thinking += t || ''; if (!t) r.thinkingHidden = true; emit(r); },
          onEvent: function (msg) { if (msg && msg.t) { r.relay = msg.t; emit(r); } }
        });
      });
    }).then(function (res) {
      r.status = 'done';
      r.text = res.text; r.usage = res.usage || null; r.reason = res.reason;
      if (res.thinking) r.thinking = res.thinking;
      if (res.model) r.model = res.model;
      r.cost = r.where === 'local' ? 0 : costOf(r.price, r.usage);
      addLedger(r.epLabel || 'Unknown', r.usage, r.cost);
    }, function (e) {
      r.status = e && e.code === 'aborted' ? 'stopped' : 'error';
      r.error = { code: (e && e.code) || 'server', title: (e && e.info && e.info.title) || (e && e.message) || 'Failed', steps: (e && e.info && e.info.steps) || [], detail: (e && e.detail) || '' };
      if (e && e.partial) r.text = e.partial;
    }).then(function () {
      r.endedAt = now();
      finish(r);
    });
  }
  function finish(r) {
    r.ctl = null;
    if (D && r.kind !== 'test') {
      D.history.unshift({ id: r.id, kind: r.kind, title: r.title, agentName: r.agentName, model: r.modelName || r.model, epLabel: r.epLabel, status: r.status,
        at: r.at, ms: r.endedAt - (r.startedAt || r.at), first: r.firstAt ? r.firstAt - r.startedAt : 0, usage: r.usage, cost: r.cost,
        effort: r.plan ? r.plan.effort : '', think: r.plan ? r.plan.think : '', dropped: r.plan ? r.plan.dropped : [], error: r.error ? r.error.title : '',
        text: String(r.text || '').slice(0, 2000) });
    }
    try { if (r.onDone) r.onDone(r); } catch (e) { console.error('aihub', e); }
    if (D) save();
    emit(r);
    pump();
    maybeRelease();
    if (!U && r.kind === 'task' && (r.status === 'done' || r.status === 'error') && !active().length) toast('AI Hub: tasks finished', r.status === 'done' ? 'success' : 'error', 2500);
  }

  // ---- messages ------------------------------------------------------------------------------------
  function stripThink(t) { return String(t || '').replace(/<think>[\s\S]*?(<\/think>|$)/g, '').replace(/^\s+/, ''); }
  function systemFor(agent) {
    var s = String((agent && agent.system) || '').trim();
    if (s) return s;
    return String(E.svc.pref('system') || '').trim();
  }
  function budgetFor(rt, agent) {
    var C = E.C, m = rt.model || {};
    var local = rt.group && rt.group.provider === 'ollama';
    return C.budget({ contextWindow: local ? E.svc.pref('contextWindow') : 0, maxTokens: (agent && agent.maxTokens) || E.svc.pref('maxTokens'), modelCtx: m.ctx || (rt.group && rt.group.where === 'cloud' ? 128000 : 0) });
  }
  function currentRoom() { try { return (Cade.roomsApi && Cade.roomsApi.activeRoom()) || ''; } catch (e) { return ''; } }
  function selectionText() {
    var ed = Cade.editor;
    if (!ed) return '';
    var r = ed.state.selection.main;
    return r.empty ? '' : ed.state.sliceDoc(r.from, r.to);
  }
  function noteText() { var ed = Cade.editor; return ed ? ed.state.doc.toString() : ''; }
  function roomText(name) {
    if (!name || name === currentRoom()) return Promise.resolve(noteText());
    return Promise.resolve(Cade.roomText ? Cade.roomText(name) : '').then(function (t) { return String(t || ''); }, function () { return ''; });
  }
  function linksBlock(ids) {
    var ls = (ids || []).map(linkById).filter(Boolean);
    if (!ls.length) return '';
    return 'Reference links:\n' + ls.map(function (l) { return '- ' + (l.title ? l.title + ': ' : '') + l.url + (l.note ? ' — ' + l.note : ''); }).join('\n');
  }

  // ---- tasks -----------------------------------------------------------------------------------------
  // task: { id, title, prompt, agentId, effort ('' = the agent's), ctx ('none' | 'note' | 'sel' | 'room'), ctxRoom, ctxText (sel snapshot),
  //         after (task id), links: [ids], status ('todo' | 'waiting' | 'queued' | 'running' | 'done' | 'failed'), runId, result, thinking,
  //         meta { model, epLabel, usage, cost, ms, effort, dropped }, error, note, at, doneAt }
  function newTask(o) {
    var t = {
      id: uid(), title: String(o.title || '').trim() || String(o.prompt || '').trim().split('\n')[0].slice(0, 80) || 'Task',
      prompt: String(o.prompt || ''), agentId: o.agentId || D.settings.agent || 'assistant', effort: o.effort || '', ctx: o.ctx || 'none', ctxRoom: o.ctxRoom || '',
      ctxText: o.ctxText || '', after: o.after || '', links: (o.links || []).slice(), status: 'todo', runId: '', result: '', thinking: '', meta: null, error: '', note: '',
      at: now(), doneAt: 0
    };
    D.tasks.unshift(t);
    save();
    return t;
  }
  function runTask(t) {
    if (!t || t.status === 'running' || t.status === 'queued') return;
    if (t.after) {
      var dep = taskById(t.after);
      if (dep && dep.status !== 'done') {
        if (dep.status === 'failed') { t.status = 'failed'; t.error = 'It runs after “' + dep.title + '”, which failed'; save(); emit(); return; }
        t.status = 'waiting'; t.note = 'Waits for “' + dep.title + '”';
        if (dep.status === 'todo') runTask(dep);
        save(); emit();
        return;
      }
    }
    var agent = agentById(t.agentId);
    t.status = 'queued'; t.error = ''; t.note = '';
    var run = enqueue({
      kind: 'task', title: t.title, agentId: agent.id, agentName: agent.name, ref: agent.ref, effort: t.effort || agent.effort, think: agent.think,
      temperature: agent.temperature, maxTokens: agent.maxTokens, taskId: t.id,
      build: function (rt) {
        var dep = t.after ? taskById(t.after) : null;
        var ctxP = t.ctx === 'note' ? Promise.resolve({ label: 'Note “' + currentRoom() + '”', text: noteText() })
          : t.ctx === 'room' ? roomText(t.ctxRoom).then(function (x) { return { label: 'Note “' + t.ctxRoom + '”', text: x }; })
          : t.ctx === 'sel' ? Promise.resolve({ label: 'Selected text', text: t.ctxText })
          : Promise.resolve(null);
        return ctxP.then(function (ctx) {
          var parts = [];
          if (dep && dep.result) parts.push('Result of the previous task “' + dep.title + '”:\n' + stripThink(dep.result));
          if (ctx && ctx.text) parts.push('--- ' + ctx.label + ' ---\n' + ctx.text);
          var text = parts.join('\n\n');
          var lb = linksBlock(t.links);
          var instr = t.prompt + (lb ? '\n\n' + lb : '');
          return E.C.assemble({ system: systemFor(agent), history: [], instruction: instr, ctx: text ? { label: 'Context', text: text } : null, budget: budgetFor(rt, agent) }).messages;
        });
      },
      onDone: function (r) {
        var cur = taskById(t.id);
        if (!cur) return;
        cur.runId = '';
        cur.meta = { model: r.modelName || r.model, epLabel: r.epLabel, usage: r.usage, cost: r.cost, ms: r.endedAt - r.startedAt, effort: r.plan ? r.plan.effort : '', think: r.plan ? r.plan.think : '', dropped: r.plan ? r.plan.dropped : [] };
        if (r.status === 'done') {
          cur.status = 'done'; cur.result = String(r.text || '').slice(0, MAX_RESULT); cur.thinking = String(r.thinking || '').slice(0, 20000); cur.doneAt = now();
          D.tasks.filter(function (x) { return x.after === cur.id && x.status === 'waiting'; }).forEach(function (x) { x.status = 'todo'; runTask(x); });
        } else {
          cur.status = r.status === 'stopped' ? 'todo' : 'failed';
          cur.error = r.status === 'stopped' ? '' : (r.error ? r.error.title : 'Failed');
          cur.note = r.status === 'stopped' ? 'Stopped' : '';
          if (r.text) cur.result = String(r.text).slice(0, MAX_RESULT);
          D.tasks.filter(function (x) { return x.after === cur.id && x.status === 'waiting'; }).forEach(function (x) {
            x.status = r.status === 'stopped' ? 'todo' : 'failed'; x.error = r.status === 'stopped' ? '' : 'It runs after “' + cur.title + '”, which failed'; x.note = '';
          });
        }
      }
    });
    t.runId = run.id;
    save(); emit();
  }
  function runAllTodo() {
    var todo = D.tasks.filter(function (t) { return t.status === 'todo'; }).reverse();
    if (!todo.length) { toast('Nothing to run'); return; }
    todo.forEach(runTask);
  }
  // Markdown list items (checklists first) of an answer → task titles.
  function extractItems(text) {
    var lines = stripThink(text).split('\n'), items = [], checks = [];
    lines.forEach(function (l) {
      var m = /^\s*[-*+]\s+\[[ xX]\]\s+(.+)$/.exec(l);
      if (m) { checks.push(m[1].trim()); return; }
      m = /^\s*(?:[-*+]|\d{1,3}[.)])\s+(.+)$/.exec(l);
      if (m) items.push(m[1].trim());
    });
    var out = (checks.length ? checks : items).map(function (s) { return s.replace(/\*\*|__|`/g, '').replace(/\s+/g, ' ').trim(); }).filter(function (s) { return s.length > 1; });
    return out.slice(0, 40);
  }

  // ---- chat ------------------------------------------------------------------------------------------
  // session: { id, title, agentId, ref, effort, think, ctx ('none' | 'sel' | 'note'), msgs: [{ role, content, ctxLabel, meta, runId, pending, thinking }], at, pinned }
  function newSession(agentId) {
    var a = agentById(agentId || D.settings.agent);
    var s = { id: uid(), title: 'New chat', agentId: a.id, ref: a.ref, effort: a.effort, think: a.think, ctx: 'none', msgs: [], at: now(), pinned: false };
    D.sessions.unshift(s);
    D.settings.session = s.id;
    save();
    return s;
  }
  function sendChat(s, text) {
    text = String(text || '').trim();
    if (!text) return;
    if (s.msgs.some(function (m) { return m.pending; })) { toast('Wait for the answer, or Stop it'); return; }
    var ctx = null;
    if (s.ctx === 'sel') { var st = selectionText(); if (st) ctx = { label: 'Selected text', text: st }; else toast('Nothing selected — sent without it'); }
    else if (s.ctx === 'note') ctx = { label: 'Note “' + currentRoom() + '”', text: noteText() };
    var user = { role: 'user', content: text, ctxLabel: ctx ? ctx.label : '', at: now() };
    var history = s.msgs.filter(function (m) { return !m.pending && !m.error && m.content; }).map(function (m) { return { role: m.role, content: m.role === 'assistant' ? stripThink(m.content) : m.content }; });
    s.msgs.push(user);
    if (s.title === 'New chat') s.title = text.replace(/\s+/g, ' ').slice(0, 60);
    var a = agentById(s.agentId), asst = { role: 'assistant', content: '', pending: true, runId: '', at: now() };
    s.msgs.push(asst);
    s.at = now();
    var run = enqueue({
      kind: 'chat', title: text.replace(/\s+/g, ' ').slice(0, 100), agentId: a.id, agentName: a.name, ref: s.ref, effort: s.effort, think: s.think, temperature: a.temperature, maxTokens: a.maxTokens, sessionId: s.id,
      build: function (rt) {
        var r = E.C.assemble({ system: systemFor(a), history: history, instruction: text, ctx: ctx, budget: budgetFor(rt, a) });
        if (r.trimmed) user.trimmed = true;
        return r.messages;
      },
      onDone: function (r) {
        asst.pending = false; asst.runId = '';
        asst.content = r.text || '';
        asst.thinking = String(r.thinking || '').slice(0, 20000);
        asst.meta = { model: r.modelName || r.model, epLabel: r.epLabel, usage: r.usage, cost: r.cost, ms: r.endedAt - r.startedAt, first: r.firstAt ? r.firstAt - r.startedAt : 0,
          effort: r.plan ? r.plan.effort : '', think: r.plan ? r.plan.think : '', dropped: r.plan ? r.plan.dropped : [], status: r.status };
        if (r.status !== 'done') asst.error = r.status === 'stopped' ? 'Stopped' : (r.error ? r.error.title : 'Failed');
        if (r.error && r.error.steps) asst.steps = r.error.steps.map(function (x) { return x.t || x.cmd || x.label || ''; }).filter(Boolean).slice(0, 4);
      }
    });
    asst.runId = run.id;
    save();
    emit();
  }

  // ---- the panel ---------------------------------------------------------------------------------------
  var U = null;   // the open panel's state
  var TABS = [['chat', 'Chat'], ['tasks', 'Tasks'], ['agents', 'Agents'], ['monitor', 'Monitor'], ['links', 'Links'], ['keys', 'Keys']];

  function open() {
    try { Cade.closeAllMenus(); } catch (e) {}
    var ex = document.getElementById(PANEL_ID);
    if (ex) {
      if (Cade.isMinimized && Cade.isMinimized(ex)) { Cade.restorePanel(ex); return; }
      close();
      if (ex.isConnected) ex.remove();
      return;
    }
    Promise.all([loadSvc(), loadData()]).then(function (r) {
      if (document.getElementById(PANEL_ID)) return;
      E.svc = r[0]; E.C = r[0].core;
      build();
    }, function (e) { toast((e && e.message) || 'AI Hub failed to load', 'error', 3000); });
  }
  function close() {
    var p = U && U.panel;
    cleanup();
    if (p && p.isConnected) p.remove();
  }
  function cleanup() {
    var u = U;
    if (!u) return;
    U = null;
    var i = E.ticks.indexOf(onTick); if (i >= 0) E.ticks.splice(i, 1);
    clearInterval(u.clock);
    u.offs.forEach(function (f) { try { f(); } catch (e) {} });
    flush();
    var n = active().length;
    if (n) toast(n + ' AI run' + (n > 1 ? 's' : '') + ' still going — open AI Hub to watch', 'info', 2600);
    maybeRelease();
  }
  function build() {
    var tabs = TABS.map(function (t) { return '<button type="button" class="ah-tab" role="tab" data-tab="' + t[0] + '">' + esc(t[1]) + '<span class="ah-badge" data-badge="' + t[0] + '"></span></button>'; }).join('');
    var html = '<div class="ah-root"><div class="ah-tabs" role="tablist">' + tabs + '</div>' +
      TABS.map(function (t) { return '<div class="ah-pane" data-pane="' + t[0] + '" role="tabpanel" hidden></div>'; }).join('') + '</div>';
    var panel = Cade.mkPanel(PANEL_ID, META.icon + ' AI Hub', html);
    U = { panel: panel, q: function (s) { return panel.querySelector(s); }, tab: '', offs: [], clock: 0, models: null, modelsAt: 0, edit: null, taskForm: null, openTask: '', openRun: '', linkQ: '', keyDraft: null, hosts: [], monitorInfo: null, vals: {} };
    panel._onClose = cleanup;
    panel.addEventListener('click', onClick);
    panel.addEventListener('change', onChange);
    panel.addEventListener('input', onInput);
    panel.addEventListener('keydown', onKey);
    E.ticks.push(onTick);
    holdService();
    U.offs.push(E.svc.on('config', function () { U && (U.models = null); if (U && (U.tab === 'keys' || U.tab === 'monitor')) render(); }));
    U.offs.push(E.svc.on('host', function () { if (U && U.tab === 'monitor') render(); }));
    try { U.offs.push(E.svc.watchHosts(function (h) { if (!U) return; U.hosts = h || []; U.models = null; if (U.tab === 'monitor') render(); })); } catch (e) {}
    U.clock = setInterval(function () { if (U && active().some(function (r) { return r.status === 'running'; }) && (U.tab === 'monitor' || U.tab === 'chat' || U.tab === 'tasks')) paintLive(); }, 1000);
    setTab(D.settings.tab || 'chat');
    if (!E.svc.endpoints(true).length && E.svc.local().role !== 'remote' && !(U.hosts || []).length) {
      if (D.settings.tab !== 'keys') toast('Add a service in Keys (or use the AI widget’s setup) to start', 'info', 3200);
    }
  }
  function setTab(t) {
    if (!U) return;
    if (!TABS.some(function (x) { return x[0] === t; })) t = 'chat';
    U.tab = t; D.settings.tab = t;
    U.panel.querySelectorAll('.ah-tab').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === t); b.setAttribute('aria-selected', b.dataset.tab === t ? 'true' : 'false'); });
    U.panel.querySelectorAll('.ah-pane').forEach(function (p) { p.hidden = p.dataset.pane !== t; });
    render();
  }
  function pane() { return U.q('.ah-pane[data-pane="' + U.tab + '"]'); }
  function render() {
    if (!U) return;
    var p = pane(), keep = keepFocus(p);
    if (U.taskForm && p.querySelector('[data-k="tf-prompt"]')) readTaskForm();
    if (U.edit && p.querySelector('[data-k="ag-name"]')) readAgentForm();
    switch (U.tab) {
      case 'chat': renderChat(p); break;
      case 'tasks': renderTasks(p); break;
      case 'agents': renderAgents(p); break;
      case 'monitor': renderMonitor(p); break;
      case 'links': renderLinks(p); break;
      case 'keys': renderKeys(p); break;
    }
    restoreVals(p);
    restoreFocus(p, keep);
    paintBadges();
  }
  // What is typed in a text field (by data-k + data-id) until it is used; forms read it back.
  function vkey(el) { return el.dataset.k + (el.dataset.id ? '|' + el.dataset.id : ''); }
  function restoreVals(p) {
    p.querySelectorAll('input[data-k],textarea[data-k]').forEach(function (el) {
      if (el.type === 'checkbox') return;
      var k = vkey(el);
      if (Object.prototype.hasOwnProperty.call(U.vals, k)) el.value = U.vals[k];
    });
  }
  function forget(prefix) { Object.keys(U.vals).forEach(function (k) { if (k.indexOf(prefix) === 0) delete U.vals[k]; }); }
  // Re-rendering a pane must not throw away what is being typed.
  function keepFocus(p) {
    var a = document.activeElement;
    if (!a || !p.contains(a) || !a.dataset || !a.dataset.k) return null;
    return { k: a.dataset.k, v: a.value, s: a.selectionStart, e: a.selectionEnd };
  }
  function restoreFocus(p, f) {
    if (!f) return;
    var el = p.querySelector('[data-k="' + f.k + '"]');
    if (!el) return;
    if ('value' in el && el.value !== f.v && el.tagName !== 'SELECT') el.value = f.v;
    el.focus({ preventScroll: true });
    try { if (f.s != null) el.setSelectionRange(f.s, f.e); } catch (e) {}
  }
  function paintBadges() {
    if (!U) return;
    var run = E.runs.filter(function (r) { return r.status === 'running'; }).length, q = E.runs.filter(function (r) { return r.status === 'queued'; }).length;
    var mb = U.q('[data-badge="monitor"]');
    if (mb) { mb.textContent = run + q ? String(run + q) : ''; mb.classList.toggle('live', !!run); }
    var tb = U.q('[data-badge="tasks"]');
    if (tb) { var n = D.tasks.filter(function (t) { return t.status !== 'done'; }).length; tb.textContent = n ? String(n) : ''; }
  }
  function onTick(dirty) {
    if (!U) return;
    paintBadges();
    if (U.tab === 'chat') {
      var s = sessionById(D.settings.session), needFull = false;
      if (s) s.msgs.forEach(function (m) { if (m.runId && dirty[m.runId]) { if (!paintStreaming(m)) needFull = true; } });
      if (needFull || Object.keys(dirty).some(function (id) { var r = E.runs.filter(function (x) { return x.id === id; })[0]; return r && r.sessionId === D.settings.session && r.status !== 'running' && r.status !== 'queued'; })) render();
    } else if (U.tab === 'tasks') {
      var openRun = U.openTask && taskById(U.openTask);
      if (openRun && openRun.runId && dirty[openRun.runId] && paintTaskLive(openRun)) { paintTaskRows(); return; }
      render();
    } else if (U.tab === 'monitor') {
      if (Object.keys(dirty).every(function (id) { return paintRunCard(id); })) return;
      render();
    }
  }
  function paintLive() {
    if (!U) return;
    E.runs.forEach(function (r) { if (r.status === 'running') E.dirty[r.id] = 1; });
    emit();
  }

  // ---- shared pieces ------------------------------------------------------------------------------------
  function svgIcon(name) {
    var P = {
      send: '<line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/>',
      stop: '<rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor" stroke="none"/>',
      plus: '<path d="M12 5v14M5 12h14"/>', copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
      play: '<polygon points="7 5 19 12 7 19 7 5" fill="currentColor" stroke="none"/>', trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/>',
      ext: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
      refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.5 15a9 9 0 1 1-2.1-9.4L23 10"/>'
    };
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || '') + '</svg>';
  }
  function md(t) { return E.C.mdToHtml(stripThink(t)); }
  // Every model of this device's services and of the devices that share theirs (cached a minute).
  function models(force) {
    if (!force && U && U.models && now() - U.modelsAt < 60000) return Promise.resolve(U.models);
    return E.svc.available(!!force).then(function (av) {
      if (U) { U.models = av.groups; U.modelsAt = now(); }
      return av.groups;
    }, function () { return []; });
  }
  function findModel(ref) {
    var C = E.C, p = C.parseRef(ref);
    if (!p || !U || !U.models) return null;
    for (var i = 0; i < U.models.length; i++) {
      var g = U.models[i];
      if (g.src !== p.src || g.ep !== p.ep) continue;
      for (var j = 0; j < g.models.length; j++) if (g.models[j].id === p.model) return { group: g, model: g.models[j] };
    }
    return null;
  }
  function modelOptions(sel, autoLabel) {
    var out = '<option value=""' + (!sel ? ' selected' : '') + '>' + esc(autoLabel || 'Automatic (AI preferences)') + '</option>', found = !sel;
    (U.models || []).forEach(function (g) {
      if (!g.ok || !g.models.length) return;
      var lbl = g.label + (g.src !== 'local' ? ' — ' + g.srcName : '') + (g.where === 'cloud' ? ' (cloud)' : ' (local)');
      out += '<optgroup label="' + esc(lbl) + '">' + g.models.map(function (m) {
        var v = E.C.refKey(g.src, g.ep, m.id), on = v === sel;
        if (on) found = true;
        var extra = [m.price && g.where === 'cloud' ? E.C.fmtPrice(m.price) : '', E.C.effortSpec(g.provider, m.id, m) ? 'effort' : ''].filter(Boolean).join(' · ');
        return '<option value="' + esc(v) + '"' + (on ? ' selected' : '') + '>' + esc(m.name || m.id) + (extra ? '  ·  ' + esc(extra) : '') + '</option>';
      }).join('') + '</optgroup>';
    });
    if (!found) { var p = E.C.parseRef(sel); out += '<option value="' + esc(sel) + '" selected>' + esc((p ? p.model : sel) + ' (not available now)') + '</option>'; }
    return out;
  }
  // The effort control for the model behind ref (or every level when the model is picked at run time).
  function specFor(ref) {
    var hit = ref ? findModel(ref) : null;
    if (hit) return { spec: E.C.effortSpec(hit.group.provider, hit.model.id, hit.model), known: true, name: hit.model.name || hit.model.id };
    return { spec: null, known: false, name: '' };
  }
  function effortSeg(k, ref, val) {
    var C = E.C, sf = specFor(ref), levels = sf.known ? (sf.spec ? sf.spec.levels : []) : ['low', 'medium', 'high', 'xhigh', 'max'];
    if (sf.known && !levels.length) {
      return '<div class="ah-seg ah-seg-none"><span class="ah-muted">' + esc(sf.spec ? 'No effort levels — thinking only' : 'This model has no effort setting') + '</span></div>';
    }
    var def = sf.spec && sf.spec.def ? ' (' + (C.EFFORT_LABELS[sf.spec.def] || sf.spec.def) + ')' : '';
    var bad = val && levels.indexOf(val) < 0;
    var b = '<button type="button" class="ah-segb' + (!val ? ' on' : '') + '" data-act="seg" data-seg="' + k + '" data-v="" title="Send nothing: the model’s own default' + esc(def) + '">Auto</button>';
    levels.forEach(function (l) {
      b += '<button type="button" class="ah-segb ah-e-' + l + (val === l ? ' on' : '') + '" data-act="seg" data-seg="' + k + '" data-v="' + l + '">' + esc(C.EFFORT_LABELS[l] || l) + '</button>';
    });
    if (bad) b += '<button type="button" class="ah-segb on ah-bad" data-act="seg" data-seg="' + k + '" data-v="' + esc(val) + '" title="The chosen model doesn’t take this level — it won’t be sent">' + esc(C.EFFORT_LABELS[val] || val) + ' ⚠</button>';
    var note = !sf.known ? 'Checked against the model when it runs' : (sf.spec && sf.spec.note) || '';
    return '<div class="ah-seg" role="group" aria-label="Effort">' + b + '</div>' + (note ? '<div class="ah-hint">' + esc(note) + '</div>' : '');
  }
  function thinkSelect(k, ref, val) {
    var sf = specFor(ref), sp = sf.spec;
    var canShow = !sf.known || (sp && sp.show), canOff = !sf.known || (sp && sp.off);
    function o(v, t, ok, why) { return '<option value="' + v + '"' + (val === v ? ' selected' : '') + (ok ? '' : ' disabled') + (why ? ' title="' + esc(why) + '"' : '') + '>' + esc(t) + (ok ? '' : ' — n/a') + '</option>'; }
    return '<select class="ah-in ah-sm" data-k="' + k + '" aria-label="Thinking">' +
      o('', 'Thinking: model default', true) + o('show', 'Thinking: show summary', canShow, 'Streams a readable summary of the model’s reasoning') +
      o('off', 'Thinking: off', canOff, sp && sp.note ? sp.note : 'Not offered by this model') + '</select>';
  }
  function agentOptions(sel) {
    return D.agents.map(function (a) { return '<option value="' + esc(a.id) + '"' + (a.id === sel ? ' selected' : '') + '>' + esc((a.icon ? a.icon + ' ' : '') + a.name) + '</option>'; }).join('');
  }
  function effortBadge(meta) {
    if (!meta) return '';
    var C = E.C, b = [];
    if (meta.effort) b.push('<span class="ah-chip ah-e-' + esc(meta.effort) + '" title="Effort sent">' + esc(C.EFFORT_LABELS[meta.effort] || meta.effort) + '</span>');
    if (meta.think === 'show') b.push('<span class="ah-chip" title="Thinking summary asked for">💭</span>');
    if (meta.think === 'off') b.push('<span class="ah-chip" title="Thinking turned off">no thinking</span>');
    if (meta.dropped && meta.dropped.length) b.push('<span class="ah-chip ah-warn" title="' + esc('Not sent: ' + meta.dropped.join('; ')) + '">⚠ not sent</span>');
    return b.join('');
  }
  function metaLine(meta) {
    if (!meta) return '';
    var u = meta.usage, bits = [meta.model, meta.epLabel].filter(Boolean);
    if (meta.ms) bits.push(dur(meta.ms) + (meta.first ? ' (first word ' + dur(meta.first) + ')' : ''));
    if (u) bits.push(kTok(u.prompt) + ' in · ' + kTok(u.output) + ' out');
    if (meta.cost != null) bits.push(fmtUsd(meta.cost));
    return esc(bits.join(' · ')) + ' ' + effortBadge(meta);
  }
  function fixHtml(lines) { return lines && lines.length ? '<ul class="ah-fix">' + lines.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>' : ''; }
  function copyText(t) {
    var ok = function () { toast('Copied', 'success', 1200); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, function () { toast('Copy failed', 'error'); });
    else toast('Copy isn’t available here', 'error');
  }
  function editable() {
    var ed = Cade.editor;
    if (!ed) { toast('No note is open', 'error'); return null; }
    if (ed.state.readOnly) { toast('This note is read-only', 'error'); return null; }
    return ed;
  }
  function insertText(t) {
    var ed = editable();
    if (!t || !ed) return;
    var at = ed.state.selection.main.to, line = ed.state.doc.lineAt(at), ins = t;
    if (/\n/.test(t)) { if (at > line.from) ins = '\n\n' + ins; if (at < line.to) ins += '\n\n'; }
    ed.dispatch({ changes: { from: at, insert: ins }, selection: { anchor: at + ins.length }, scrollIntoView: true, userEvent: 'input.ai' });
    toast('Inserted', 'success', 1200);
  }
  function newNoteWith(t) {
    var ra = Cade.roomsApi;
    if (!t) return;
    if (!ra || typeof ra.ensureRoom !== 'function' || typeof ra.switchRoom !== 'function') { toast('Notes can’t be created from here', 'error'); return; }
    var name = E.C.roomNameFrom(t, ra.list());
    ra.ensureRoom(name);
    Promise.resolve(ra.switchRoom(name)).then(function () {
      var ed = Cade.editor;
      if (!ed || ra.activeRoom() !== name || ed.state.readOnly) throw new Error('“' + name + '” didn’t open');
      ed.dispatch({ changes: { from: 0, to: ed.state.doc.length, insert: t }, selection: { anchor: t.length }, userEvent: 'input.ai' });
      toast('New note “' + name + '”', 'success', 2000);
    }).catch(function (e) { toast('New note failed: ' + ((e && e.message) || e), 'error', 3000); });
  }
  function roomOptions(sel) {
    var l = [];
    try { l = (Cade.roomsApi && Cade.roomsApi.list()) || []; } catch (e) {}
    return l.map(function (n) { return '<option value="' + esc(n) + '"' + (n === sel ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('');
  }
  function ensureModels() {
    if (U.models) return;
    models(false).then(function () { if (U) render(); });
  }

  // ---- Chat pane -------------------------------------------------------------------------------------------
  function renderChat(p) {
    ensureModels();
    var s = sessionById(D.settings.session);
    if (!s && D.sessions.length) { s = D.sessions[0]; D.settings.session = s.id; }
    var list = D.sessions.map(function (x) {
      var busy = x.msgs.some(function (m) { return m.pending; });
      return '<button type="button" class="ah-sess' + (s && x.id === s.id ? ' on' : '') + '" data-act="session" data-id="' + x.id + '" title="' + esc(x.title) + '">' +
        (x.pinned ? '📌 ' : '') + (busy ? '<span class="ah-live-dot"></span>' : '') + '<span class="ah-sess-t">' + esc(x.title) + '</span><span class="ah-sess-s">' + esc(ago(x.at)) + '</span></button>';
    }).join('') || '<div class="ah-muted ah-pad">No chats yet</div>';
    var head = '<div class="ah-chat-side"><button type="button" class="ah-btn ah-primary ah-block" data-act="newchat">' + svgIcon('plus') + 'New chat</button><div class="ah-sess-list">' + list + '</div></div>';
    if (!s) {
      p.innerHTML = '<div class="ah-chat">' + head + '<div class="ah-chat-main ah-empty"><div class="ah-empty-ic">🧭</div><p><b>Start a chat</b></p><p class="ah-muted">Each chat keeps its own agent, model and effort. Pick them above the box once it’s open.</p></div></div>';
      return;
    }
    var busy = s.msgs.some(function (m) { return m.pending; });
    var bar = '<div class="ah-chat-bar">' +
      '<select class="ah-in ah-sm" data-k="s-agent" aria-label="Agent" title="Agent — sets the model, effort, thinking and system prompt">' + agentOptions(s.agentId) + '</select>' +
      '<select class="ah-in ah-sm ah-model" data-k="s-ref" aria-label="Model">' + modelOptions(s.ref, 'Automatic model') + '</select>' +
      '<button type="button" class="ah-ic" data-act="refreshmodels" title="Refresh model lists">' + svgIcon('refresh') + '</button>' +
      thinkSelect('s-think', s.ref, s.think) +
      '<div class="ah-chat-eff"><span class="ah-lbl">Effort</span>' + effortSeg('s-effort', s.ref, s.effort) + '</div>' +
      '</div>';
    var log = s.msgs.map(function (m, i) { return msgHtml(s, m, i); }).join('') ||
      '<div class="ah-empty"><p class="ah-muted">Ask anything. “Reads” below adds the selection or the note.</p></div>';
    var ctxChips = [['none', 'Nothing'], ['sel', 'Selection'], ['note', 'This note']].map(function (c) {
      return '<button type="button" class="ah-chipb' + (s.ctx === c[0] ? ' on' : '') + '" data-act="ctx" data-v="' + c[0] + '">' + c[1] + '</button>';
    }).join('');
    p.innerHTML = '<div class="ah-chat">' + head + '<div class="ah-chat-main">' + bar +
      '<div class="ah-log" tabindex="-1">' + log + '</div>' +
      '<div class="ah-dock"><div class="ah-row"><span class="ah-lbl">Reads</span>' + ctxChips +
        '<span class="ah-sp"></span><button type="button" class="ah-link" data-act="pinchat">' + (s.pinned ? 'Unpin' : 'Pin') + '</button>' +
        '<button type="button" class="ah-link" data-act="renamechat">Rename</button><button type="button" class="ah-link ah-danger" data-act="delchat">Delete</button></div>' +
        '<div class="ah-compose"><textarea class="ah-in ah-ta" data-k="chat-in" rows="2" placeholder="Message ' + esc(agentById(s.agentId).name) + '…  (Enter sends, Shift+Enter for a new line)"></textarea>' +
        (busy ? '<button type="button" class="ah-send ah-stop" data-act="stopchat" title="Stop">' + svgIcon('stop') + '</button>'
              : '<button type="button" class="ah-send" data-act="send" title="Send">' + svgIcon('send') + '</button>') + '</div></div>' +
      '</div></div>';
    var lg = p.querySelector('.ah-log');
    lg.scrollTop = lg.scrollHeight;
  }
  function msgHtml(s, m, i) {
    if (m.role === 'user') {
      return '<div class="ah-msg ah-u"><div class="ah-bub">' + esc(m.content) + '</div>' +
        (m.ctxLabel ? '<div class="ah-meta">+ ' + esc(m.ctxLabel) + (m.trimmed ? ' (shortened to fit)' : '') + '</div>' : '') + '</div>';
    }
    var run = m.runId ? E.runs.filter(function (r) { return r.id === m.runId; })[0] : null;
    if (m.pending && !run) { m.pending = false; m.error = 'Interrupted'; }
    if (m.pending) return '<div class="ah-msg ah-a" data-run="' + run.id + '">' + streamingInner(run) + '</div>';
    var th = m.thinking ? '<details class="ah-think"><summary>Thinking</summary><div class="ah-md">' + md(m.thinking) + '</div></details>' : '';
    var err = m.error ? '<div class="ah-err">' + esc(m.error) + fixHtml(m.steps) + '</div>' : '';
    var tools = m.content ? '<div class="ah-tools">' +
      '<button type="button" class="ah-tool" data-act="mcopy" data-i="' + i + '">' + svgIcon('copy') + 'Copy</button>' +
      '<button type="button" class="ah-tool" data-act="minsert" data-i="' + i + '">Insert</button>' +
      '<button type="button" class="ah-tool" data-act="mnote" data-i="' + i + '">New note</button>' +
      '<button type="button" class="ah-tool" data-act="mtasks" data-i="' + i + '" title="Make a task of every list item in this answer">→ Tasks</button>' +
      (i === s.msgs.length - 1 ? '<button type="button" class="ah-tool" data-act="mretry" data-i="' + i + '">Retry</button>' : '') + '</div>' : (m.error && i === s.msgs.length - 1 ? '<div class="ah-tools"><button type="button" class="ah-tool" data-act="mretry" data-i="' + i + '">Retry</button></div>' : '');
    return '<div class="ah-msg ah-a">' + th + (m.content ? '<div class="ah-md">' + md(m.content) + '</div>' : '') + err +
      '<div class="ah-meta">' + metaLine(m.meta) + '</div>' + tools + '</div>';
  }
  function streamingInner(run) {
    var st = run.status === 'queued' ? 'Queued — waiting for a free slot…' : run.relay === 'w' ? 'Waiting for the other device to say yes…' :
      !run.model ? 'Finding the model…' : (run.text ? '' : (run.thinking ? 'Thinking…' : 'Waiting for the first word…'));
    var th = run.thinking ? '<details class="ah-think" open><summary>Thinking…</summary><div class="ah-think-live">' + esc(run.thinking.slice(-3000)) + '</div></details>' : '';
    return th + (run.text ? '<div class="ah-md">' + md(run.text) + '<span class="ah-caret"></span></div>' : '') +
      '<div class="ah-meta"><span class="ah-live-dot"></span>' + esc([st, run.modelName, run.epLabel, run.startedAt ? dur(now() - run.startedAt) : ''].filter(Boolean).join(' · ')) + ' ' + effortBadge(run.plan) + '</div>';
  }
  function paintStreaming(m) {
    var el = U.q('.ah-msg[data-run="' + m.runId + '"]');
    var run = E.runs.filter(function (r) { return r.id === m.runId; })[0];
    if (!el || !run || !m.pending) return false;
    var lg = U.q('.ah-log'), stick = lg && lg.scrollHeight - lg.scrollTop - lg.clientHeight < 60;
    var det = el.querySelector('details.ah-think'), wasOpen = det ? det.open : true;
    el.innerHTML = streamingInner(run);
    var d2 = el.querySelector('details.ah-think'); if (d2) d2.open = wasOpen;
    if (lg && stick) lg.scrollTop = lg.scrollHeight;
    return true;
  }

  // ---- Tasks pane ------------------------------------------------------------------------------------------
  var STATUS = { todo: 'To do', waiting: 'Waiting', queued: 'Queued', running: 'Running', done: 'Done', failed: 'Failed' };
  function renderTasks(p) {
    var f = D.settings.taskFilter || 'open';
    // "Open" keeps what just finished in view (and the task that is open) for a while
    var recent = function (t) { return t.status === 'done' && (t.id === U.openTask || now() - (t.doneAt || 0) < 10 * 60000); };
    var list = D.tasks.filter(function (t) { return f === 'all' || (f === 'open' ? t.status !== 'done' || recent(t) : f === 'done' ? t.status === 'done' : t.status === 'failed'); });
    var counts = { open: 0, done: 0, failed: 0, all: D.tasks.length };
    D.tasks.forEach(function (t) { if (t.status === 'done') counts.done++; else counts.open++; if (t.status === 'failed') counts.failed++; });
    var filters = [['open', 'Open'], ['done', 'Done'], ['failed', 'Failed'], ['all', 'All']].map(function (x) {
      return '<button type="button" class="ah-chipb' + (f === x[0] ? ' on' : '') + '" data-act="tfilter" data-v="' + x[0] + '">' + x[1] + ' <span class="ah-muted">' + counts[x[0]] + '</span></button>';
    }).join('');
    var form = U.taskForm ? taskFormHtml(U.taskForm) : '';
    var rows = list.map(taskRowHtml).join('') || '<div class="ah-empty ah-muted">' + (f === 'open' ? 'No open tasks. Add one, or turn an AI answer’s list into tasks with “→ Tasks”.' : 'Nothing here.') + '</div>';
    p.innerHTML = '<div class="ah-scroll"><div class="ah-toolbar">' +
      '<button type="button" class="ah-btn ah-primary" data-act="newtask">' + svgIcon('plus') + 'New task</button>' +
      '<button type="button" class="ah-btn" data-act="runall" title="Run every “To do” task (dependencies first)">' + svgIcon('play') + 'Run all to do</button>' +
      '<span class="ah-sp"></span>' + filters + '</div>' + form + '<div class="ah-tasks">' + rows + '</div>' +
      (counts.done ? '<div class="ah-foot"><button type="button" class="ah-link ah-danger" data-act="cleardone">Clear done tasks</button></div>' : '') + '</div>';
  }
  function taskFormHtml(t) {
    var deps = D.tasks.filter(function (x) { return x.id !== t.id; }).map(function (x) { return '<option value="' + x.id + '"' + (t.after === x.id ? ' selected' : '') + '>' + esc(x.title) + '</option>'; }).join('');
    var a = agentById(t.agentId);
    var levels = ['', 'none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'];
    var eff = levels.map(function (l) { return '<option value="' + l + '"' + (t.effort === l ? ' selected' : '') + '>' + (l ? 'Effort: ' + E.C.EFFORT_LABELS[l] : 'Effort: the agent’s (' + (a.effort ? E.C.EFFORT_LABELS[a.effort] : 'Auto') + ')') + '</option>'; }).join('');
    var links = D.links.length ? '<div class="ah-field"><span class="ah-lbl">Links</span><div class="ah-checks">' + D.links.map(function (l) {
      return '<label class="ah-check"><input type="checkbox" data-k="tf-link" value="' + l.id + '"' + (t.links.indexOf(l.id) >= 0 ? ' checked' : '') + '> ' + esc(l.title || l.url) + '</label>';
    }).join('') + '</div></div>' : '';
    return '<div class="ah-card ah-form">' +
      '<input class="ah-in" data-k="tf-title" placeholder="Title (optional — the prompt’s first line otherwise)" value="' + esc(t.title) + '">' +
      '<textarea class="ah-in ah-ta" data-k="tf-prompt" rows="4" placeholder="What should the agent do?">' + esc(t.prompt) + '</textarea>' +
      '<div class="ah-grid">' +
        '<label class="ah-field"><span class="ah-lbl">Agent</span><select class="ah-in" data-k="tf-agent">' + agentOptions(t.agentId) + '</select></label>' +
        '<label class="ah-field"><span class="ah-lbl">Effort</span><select class="ah-in" data-k="tf-effort">' + eff + '</select></label>' +
        '<label class="ah-field"><span class="ah-lbl">Reads</span><select class="ah-in" data-k="tf-ctx">' +
          [['none', 'Nothing'], ['note', 'The open note (when it runs)'], ['sel', 'The current selection (kept now)'], ['room', 'Another note…']].map(function (c) {
            return '<option value="' + c[0] + '"' + (t.ctx === c[0] ? ' selected' : '') + '>' + c[1] + '</option>'; }).join('') + '</select></label>' +
        (t.ctx === 'room' ? '<label class="ah-field"><span class="ah-lbl">Note</span><select class="ah-in" data-k="tf-room">' + roomOptions(t.ctxRoom) + '</select></label>' : '') +
        '<label class="ah-field"><span class="ah-lbl">Runs after</span><select class="ah-in" data-k="tf-after"><option value="">— nothing (start any time)</option>' + deps + '</select></label>' +
      '</div>' + (t.ctx === 'sel' && t.ctxText ? '<div class="ah-hint">Keeps ' + t.ctxText.length + ' selected characters</div>' : '') + links +
      '<div class="ah-actions"><button type="button" class="ah-btn ah-primary" data-act="tfsave" data-run="1">' + svgIcon('play') + (t.id ? 'Save & run' : 'Add & run') + '</button>' +
      '<button type="button" class="ah-btn" data-act="tfsave">' + (t.id ? 'Save' : 'Add') + '</button><button type="button" class="ah-btn" data-act="tfcancel">Cancel</button></div></div>';
  }
  function taskRowHtml(t) {
    var open = U.openTask === t.id, a = agentById(t.agentId), dep = t.after ? taskById(t.after) : null;
    var right = (t.status === 'running' || t.status === 'queued') ? '<button type="button" class="ah-ic" data-act="tstop" data-id="' + t.id + '" title="Stop">' + svgIcon('stop') + '</button>'
      : '<button type="button" class="ah-ic" data-act="trun" data-id="' + t.id + '" title="' + (t.status === 'done' ? 'Run again' : 'Run') + '">' + svgIcon('play') + '</button>';
    var sub = [a ? (a.icon || '') + ' ' + a.name : '', t.effort ? 'effort ' + t.effort : '', dep ? 'after “' + dep.title + '”' : '', t.links.length ? '🔗 ' + t.links.length : '',
      t.meta && t.meta.cost != null ? fmtUsd(t.meta.cost) : '', t.status === 'done' ? ago(t.doneAt) : ago(t.at)].filter(Boolean).join(' · ');
    var body = '';
    if (open) {
      var run = t.runId ? E.runs.filter(function (r) { return r.id === t.runId; })[0] : null;
      body = '<div class="ah-tbody" data-tbody="' + t.id + '"><div class="ah-tprompt">' + esc(t.prompt) + '</div>' +
        (t.links.length ? '<div class="ah-tlinks">' + t.links.map(linkById).filter(Boolean).map(function (l) { return '<a href="' + esc(E.C.safeUrl(l.url)) + '" target="_blank" rel="noopener noreferrer">' + esc(l.title || l.url) + '</a>'; }).join(' · ') + '</div>' : '') +
        '<div class="ah-tlive">' + taskLiveHtml(t, run) + '</div>' +
        '<div class="ah-tools">' +
          (t.result ? '<button type="button" class="ah-tool" data-act="tcopy" data-id="' + t.id + '">' + svgIcon('copy') + 'Copy</button>' +
            '<button type="button" class="ah-tool" data-act="tinsert" data-id="' + t.id + '">Insert</button>' +
            '<button type="button" class="ah-tool" data-act="tnote" data-id="' + t.id + '">New note</button>' +
            '<button type="button" class="ah-tool" data-act="tchat" data-id="' + t.id + '">Continue in chat</button>' +
            '<button type="button" class="ah-tool" data-act="tsplit" data-id="' + t.id + '" title="Make a task of every list item in the result">→ Tasks</button>' : '') +
          '<button type="button" class="ah-tool" data-act="tedit" data-id="' + t.id + '">Edit</button>' +
          '<button type="button" class="ah-tool" data-act="tdup" data-id="' + t.id + '">Duplicate</button>' +
          (t.status !== 'done' ? '<button type="button" class="ah-tool" data-act="tdone" data-id="' + t.id + '">Mark done</button>' : '<button type="button" class="ah-tool" data-act="treopen" data-id="' + t.id + '">Reopen</button>') +
          '<button type="button" class="ah-tool ah-danger" data-act="tdel" data-id="' + t.id + '">' + svgIcon('trash') + 'Delete</button></div></div>';
    }
    return '<div class="ah-task ah-st-' + t.status + (open ? ' open' : '') + '" data-task="' + t.id + '">' +
      '<div class="ah-trow"><button type="button" class="ah-tmain" data-act="topen" data-id="' + t.id + '">' +
        '<span class="ah-sdot" title="' + esc(STATUS[t.status] || t.status) + '"></span><span class="ah-ttitle">' + esc(t.title) + '</span>' +
        '<span class="ah-tstat">' + esc(STATUS[t.status] || t.status) + '</span></button>' + right + '</div>' +
      '<div class="ah-tsub">' + esc(sub) + (t.error ? ' · <span class="ah-errt">' + esc(t.error) + '</span>' : '') + (t.note ? ' · <span class="ah-muted">' + esc(t.note) + '</span>' : '') + '</div>' + body + '</div>';
  }
  function taskLiveHtml(t, run) {
    if (run && (run.status === 'running' || run.status === 'queued')) return streamingInner(run);
    if (!t.result) return t.status === 'todo' ? '<div class="ah-muted">Not run yet.</div>' : '';
    return (t.thinking ? '<details class="ah-think"><summary>Thinking</summary><div class="ah-md">' + md(t.thinking) + '</div></details>' : '') +
      '<div class="ah-md ah-result">' + md(t.result) + '</div><div class="ah-meta">' + metaLine(t.meta) + '</div>';
  }
  function paintTaskLive(t) {
    var el = U.q('[data-tbody="' + t.id + '"] .ah-tlive'), run = E.runs.filter(function (r) { return r.id === t.runId; })[0];
    if (!el || !run) return false;
    el.innerHTML = taskLiveHtml(t, run);
    return true;
  }
  function paintTaskRows() {
    D.tasks.forEach(function (t) {
      var el = U.q('.ah-task[data-task="' + t.id + '"]');
      if (!el) return;
      el.className = 'ah-task ah-st-' + t.status + (U.openTask === t.id ? ' open' : '');
      var s = el.querySelector('.ah-tstat'); if (s) s.textContent = STATUS[t.status] || t.status;
    });
  }

  // ---- Agents pane -------------------------------------------------------------------------------------------
  function renderAgents(p) {
    ensureModels();
    var cards = D.agents.map(function (a) {
      var hit = a.ref ? findModel(a.ref) : null, pr = a.ref ? E.C.parseRef(a.ref) : null;
      var mdl = a.ref ? (hit ? hit.model.name || hit.model.id : (pr ? pr.model : a.ref) + ' (not available now)') : 'Automatic model';
      var editing = U.edit && U.edit.id === a.id;
      return '<div class="ah-card ah-agent' + (editing ? ' editing' : '') + '">' + (editing ? agentFormHtml(U.edit) :
        '<div class="ah-agent-h"><span class="ah-agent-ic">' + esc(a.icon || '🤖') + '</span><div class="ah-agent-n"><b>' + esc(a.name) + '</b>' +
          (D.settings.agent === a.id ? ' <span class="ah-chip">default</span>' : '') + '<div class="ah-muted">' + esc(mdl) + '</div></div></div>' +
        '<div class="ah-agent-c">' + effortBadge({ effort: a.effort, think: a.think }) + (a.effort ? '' : '<span class="ah-chip">effort: auto</span>') +
          (a.temperature != null && a.temperature !== '' ? '<span class="ah-chip">temp ' + esc(a.temperature) + '</span>' : '') + (a.maxTokens ? '<span class="ah-chip">≤ ' + kTok(a.maxTokens) + ' tokens</span>' : '') + '</div>' +
        (a.system ? '<div class="ah-agent-sys">' + esc(a.system.slice(0, 220)) + (a.system.length > 220 ? '…' : '') + '</div>' : '<div class="ah-agent-sys ah-muted">System prompt from AI preferences</div>') +
        '<div class="ah-tools"><button type="button" class="ah-tool" data-act="achat" data-id="' + a.id + '">Chat</button>' +
          '<button type="button" class="ah-tool" data-act="atask" data-id="' + a.id + '">New task</button>' +
          '<button type="button" class="ah-tool" data-act="aedit" data-id="' + a.id + '">Edit</button>' +
          '<button type="button" class="ah-tool" data-act="adup" data-id="' + a.id + '">Duplicate</button>' +
          (D.settings.agent !== a.id ? '<button type="button" class="ah-tool" data-act="adefault" data-id="' + a.id + '">Make default</button>' : '') +
          (D.agents.length > 1 ? '<button type="button" class="ah-tool ah-danger" data-act="adel" data-id="' + a.id + '">Delete</button>' : '') + '</div>') + '</div>';
    }).join('');
    var neu = U.edit && !D.agents.some(function (a) { return a.id === U.edit.id; }) ? '<div class="ah-card ah-agent editing">' + agentFormHtml(U.edit) + '</div>' : '';
    p.innerHTML = '<div class="ah-scroll"><div class="ah-toolbar"><button type="button" class="ah-btn ah-primary" data-act="anew">' + svgIcon('plus') + 'New agent</button>' +
      '<span class="ah-muted">An agent is a preset: model, effort, thinking and instructions. Chats and tasks use one.</span></div>' +
      '<div class="ah-agents">' + neu + cards + '</div></div>';
  }
  function agentFormHtml(a) {
    return '<div class="ah-form">' +
      '<div class="ah-grid"><label class="ah-field ah-narrow"><span class="ah-lbl">Icon</span><input class="ah-in" data-k="ag-icon" maxlength="4" value="' + esc(a.icon) + '"></label>' +
      '<label class="ah-field"><span class="ah-lbl">Name</span><input class="ah-in" data-k="ag-name" maxlength="40" value="' + esc(a.name) + '"></label></div>' +
      '<label class="ah-field"><span class="ah-lbl">Model</span><span class="ah-inline"><select class="ah-in ah-model" data-k="ag-ref">' + modelOptions(a.ref, 'Automatic (AI preferences)') + '</select>' +
        '<button type="button" class="ah-ic" data-act="refreshmodels" title="Refresh model lists">' + svgIcon('refresh') + '</button></span></label>' +
      '<div class="ah-field"><span class="ah-lbl">Effort</span>' + effortSeg('ag-effort', a.ref, a.effort) + '</div>' +
      '<div class="ah-grid"><label class="ah-field"><span class="ah-lbl">Thinking</span>' + thinkSelect('ag-think', a.ref, a.think) + '</label>' +
      '<label class="ah-field"><span class="ah-lbl">Temperature</span><input class="ah-in" data-k="ag-temp" type="number" min="0" max="2" step="0.1" placeholder="default" value="' + (a.temperature == null ? '' : esc(a.temperature)) + '"></label>' +
      '<label class="ah-field"><span class="ah-lbl">Longest answer</span><input class="ah-in" data-k="ag-max" type="number" min="0" step="256" placeholder="default" value="' + (a.maxTokens || '') + '"></label></div>' +
      '<label class="ah-field"><span class="ah-lbl">Instructions (system prompt)</span><textarea class="ah-in ah-ta" data-k="ag-sys" rows="4" maxlength="8000" placeholder="Empty = the system prompt from AI preferences">' + esc(a.system) + '</textarea></label>' +
      '<div class="ah-hint">Temperature isn’t sent where a model only takes its own (Anthropic, OpenAI reasoning models).</div>' +
      '<div class="ah-actions"><button type="button" class="ah-btn ah-primary" data-act="asave">Save</button><button type="button" class="ah-btn" data-act="acancel">Cancel</button></div></div>';
  }

  // ---- Monitor pane ------------------------------------------------------------------------------------------
  function runCardHtml(r) {
    var live = r.status === 'running' || r.status === 'queued';
    var el = r.startedAt ? (r.endedAt || now()) - r.startedAt : 0;
    var toks = r.usage ? r.usage.output : E.C.estTokens(r.text), approx = r.usage ? '' : '~';
    var stat = r.status === 'running' ? (r.relay === 'w' ? 'Waiting for OK' : !r.model ? 'Routing' : r.text ? 'Writing' : r.thinking || r.thinkingHidden ? 'Thinking' : 'Waiting') : r.status;
    var bits = [r.agentName, r.modelName, r.epLabel, el ? dur(el) : '', r.firstAt ? 'first word ' + dur(r.firstAt - r.startedAt) : '', toks ? approx + kTok(toks) + ' tokens out' : '', r.cost != null ? fmtUsd(r.cost) : ''].filter(Boolean);
    var open = U.openRun === r.id;
    return '<div class="ah-run ah-rs-' + r.status + (open ? ' open' : '') + '" data-runcard="' + r.id + '">' +
      '<div class="ah-trow"><button type="button" class="ah-tmain" data-act="ropen" data-id="' + r.id + '"><span class="ah-sdot"></span>' +
        '<span class="ah-kind">' + esc(r.kind) + '</span><span class="ah-ttitle">' + esc(r.title) + '</span><span class="ah-tstat">' + esc(stat) + '</span></button>' +
        (live ? '<button type="button" class="ah-ic" data-act="rstop" data-id="' + r.id + '" title="Stop">' + svgIcon('stop') + '</button>' : '') + '</div>' +
      '<div class="ah-tsub">' + esc(bits.join(' · ')) + ' ' + effortBadge(r.plan) + '</div>' +
      (r.error ? '<div class="ah-errt">' + esc(r.error.title) + '</div>' : '') +
      (open || live ? '<div class="ah-preview">' + (r.thinking ? '<div class="ah-think-live">💭 ' + esc(r.thinking.slice(-400)) + '</div>' : '') + esc(String(r.text || '').slice(open ? -6000 : -240)) + '</div>' : '') + '</div>';
  }
  function paintRunCard(id) {
    var r = E.runs.filter(function (x) { return x.id === id; })[0], el = U.q('[data-runcard="' + id + '"]');
    if (!r || !el) return false;
    if (r.status !== 'running') return false;   // queued → running → done changes the lists: full render
    var tmp = document.createElement('div');
    tmp.innerHTML = runCardHtml(r);
    el.replaceWith(tmp.firstChild);
    return true;
  }
  function renderMonitor(p) {
    var svc = E.svc, act = active(), live = act.filter(function (r) { return r.status === 'running'; }), q = act.filter(function (r) { return r.status === 'queued'; });
    var today = ledgerSum(1), week = ledgerSum(7);
    var sum = '<div class="ah-stats">' +
      stat('Running', live.length, live.length ? 'live' : '') + stat('Queued', q.length) +
      stat('Today', spendVal(today.tot), '', today.tot.n + ' requests · ' + kTok(today.tot.in + today.tot.out) + ' tokens' + (today.tot.unpriced ? ' · ' + today.tot.unpriced + ' without a price' : '')) +
      stat('7 days', spendVal(week.tot), '', week.tot.n + ' requests' + (week.tot.unpriced ? ' · ' + week.tot.unpriced + ' without a price' : '')) +
      '<div class="ah-stat"><span class="ah-lbl">At once</span><span class="ah-stepper"><button type="button" class="ah-ic" data-act="conc" data-v="-1">−</button><b>' + D.settings.concurrency + '</b><button type="button" class="ah-ic" data-act="conc" data-v="1">+</button></span><span class="ah-muted">runs in parallel</span></div>' +
      '</div>';
    var runs = E.runs.filter(function (r) { return r.kind !== 'test'; });
    var liveHtml = runs.length ? runs.slice(0, 30).map(runCardHtml).join('') : '<div class="ah-muted ah-pad">No runs since the page loaded. Chats and tasks show up here while they run.</div>';
    var inMem = {}; runs.forEach(function (r) { inMem[r.id] = 1; });
    var hist = D.history.filter(function (h) { return !inMem[h.id]; }).slice(0, 40).map(function (h) {
      return '<tr class="ah-rs-' + h.status + '"><td><span class="ah-sdot"></span></td><td class="ah-ht" title="' + esc(h.text) + '">' + esc(h.title) + '</td><td>' + esc(h.agentName || '') + '</td><td>' + esc(h.model || '') +
        '</td><td>' + effortBadge(h) + '</td><td>' + (h.ms ? dur(h.ms) : '') + '</td><td>' + (h.usage ? kTok(h.usage.prompt) + '/' + kTok(h.usage.output) : '') + '</td><td>' + (h.cost != null ? fmtUsd(h.cost) : '') + '</td><td class="ah-muted">' + esc(ago(h.at)) + '</td></tr>';
    }).join('');
    // services and devices
    var role = svc.local().role, hs = svc.host.status(), eps = svc.endpoints(true);
    var info = U.monitorInfo || {};
    var epRows = eps.map(function (e) {
      var g = (info.groups || []).filter(function (x) { return x.ep === e.id; })[0];
      var st = !e.on ? '<span class="ah-muted">off</span>' : !g ? '<span class="ah-muted">…</span>' : g.ok ? '<span class="ah-ok">● ' + g.models.length + ' models' + (g.ms ? ' · ' + g.ms + ' ms' : '') + '</span>' : '<span class="ah-errt">● ' + esc((g.error && g.error.info && g.error.info.title) || 'not answering') + '</span>';
      return '<tr><td>' + esc(e.label) + '</td><td class="ah-muted">' + esc(e.where) + '</td><td>' + st + '</td></tr>';
    }).join('');
    var share = role !== 'local' ? (role === 'remote' ? 'This device uses another device’s models.' : 'Not set up yet.') :
      !hs.enabled ? 'Not sharing with your other devices.' : hs.phase === 'live' ? 'Sharing with your other devices' + (hs.busy ? ' — answering ' + ((hs.current && hs.current.name) || 'a device') : '') + (hs.served ? ' · ' + hs.served + ' answered' : '') + (hs.queued ? ' · ' + hs.queued + ' waiting' : '') :
      'Sharing: ' + hs.phase;
    var hosts = (U.hosts || []).map(function (h) {
      return '<tr><td>' + esc(h.name || 'Device') + '</td><td class="ah-muted">' + esc(h.kind || '') + '</td><td>' + (h.ok === false ? '<span class="ah-errt">● not ready</span>' : '<span class="ah-ok">● ' + (h.busy ? 'busy' : 'online') + '</span>') + ' · ' +
        esc(h.providers.map(function (x) { return x.label + ' (' + x.models.length + ')'; }).join(', ')) + '</td></tr>';
    }).join('');
    var spend = Object.keys(week.by).sort(function (a, b) { return week.by[b].cost - week.by[a].cost; }).map(function (l) {
      var e = week.by[l];
      return '<tr><td>' + esc(l) + '</td><td>' + e.n + '</td><td>' + kTok(e.in) + '</td><td>' + kTok(e.out) + '</td><td>' + (fmtUsd(e.cost) || '$0') + (e.unpriced ? ' <span class="ah-muted" title="Requests whose price isn’t known">+' + e.unpriced + '?</span>' : '') + '</td></tr>';
    }).join('');
    p.innerHTML = '<div class="ah-scroll">' + sum +
      '<h4 class="ah-h">Runs <span class="ah-sp"></span>' + (act.length ? '<button type="button" class="ah-link ah-danger" data-act="stopall">Stop all</button>' : '') + '</h4><div class="ah-runs">' + liveHtml + '</div>' +
      (hist ? '<h4 class="ah-h">Earlier <span class="ah-sp"></span><button type="button" class="ah-link" data-act="clearhist">Clear</button></h4><div class="ah-tablewrap"><table class="ah-table"><tbody>' + hist + '</tbody></table></div>' : '') +
      '<h4 class="ah-h">Services on this device <span class="ah-sp"></span><button type="button" class="ah-link" data-act="checkeps">' + svgIcon('refresh') + 'Check</button></h4>' +
      (eps.length ? '<div class="ah-tablewrap"><table class="ah-table"><tbody>' + epRows + '</tbody></table></div>' : '<div class="ah-muted ah-pad">None — add one in Keys.</div>') +
      '<div class="ah-hint">' + esc(share) + '</div>' +
      '<h4 class="ah-h">Your other devices sharing models</h4>' + (hosts ? '<div class="ah-tablewrap"><table class="ah-table"><tbody>' + hosts + '</tbody></table></div>' : '<div class="ah-muted ah-pad">' + (svc.synced() ? 'None online right now.' : 'Needs Sync.') + '</div>') +
      '<h4 class="ah-h">Spend, last 7 days</h4>' + (spend ? '<div class="ah-tablewrap"><table class="ah-table"><thead><tr><th>Service</th><th>Requests</th><th>In</th><th>Out</th><th>Cost</th></tr></thead><tbody>' + spend + '</tbody></table></div>' +
        '<div class="ah-hint">Estimated from each model’s list price (the AI widget’s price badges) and the tokens the service reported. Your provider’s bill is the real number.</div>' : '<div class="ah-muted ah-pad">Nothing yet.</div>') +
      '</div>';
    if (!U.monitorInfo && eps.length) checkEndpoints(false);
  }
  // "—" when nothing that ran has a known price (a $0 would claim it was free)
  function spendVal(t) { return t.n && t.unpriced === t.n ? '—' : (fmtUsd(t.cost) || '$0'); }
  function stat(label, val, cls, sub) {
    return '<div class="ah-stat' + (cls ? ' ' + cls : '') + '"><span class="ah-lbl">' + esc(label) + '</span><b>' + esc(val) + '</b>' + (sub ? '<span class="ah-muted">' + esc(sub) + '</span>' : '') + '</div>';
  }
  function checkEndpoints(force) {
    U.monitorInfo = U.monitorInfo || { groups: [] };
    E.svc.localGroups(!!force, true).then(function (g) { if (!U) return; U.monitorInfo = { groups: g, at: now() }; if (U.tab === 'monitor') render(); }, function () {});
  }

  // ---- Links pane ------------------------------------------------------------------------------------------
  function urlsIn(text) {
    var seen = {}, out = [], re = /\bhttps?:\/\/[^\s<>"'`)\]]+/gi, m;
    while ((m = re.exec(text)) && out.length < 100) {
      var u = m[0].replace(/[.,;:!?]+$/, '');
      if (!seen[u]) { seen[u] = 1; out.push(u); }
    }
    return out;
  }
  function renderLinks(p) {
    var qv = String(U.linkQ || '').toLowerCase();
    var list = D.links.filter(function (l) { return !qv || (l.title + ' ' + l.url + ' ' + (l.tags || '') + ' ' + (l.note || '')).toLowerCase().indexOf(qv) >= 0; });
    var used = {}; D.tasks.forEach(function (t) { t.links.forEach(function (id) { used[id] = (used[id] || 0) + 1; }); });
    var rows = list.map(function (l) {
      var u = E.C.safeUrl(l.url);
      return '<div class="ah-link-row"><div class="ah-link-main"><a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer" class="ah-link-t">' + esc(l.title || l.url) + '</a>' +
        '<div class="ah-muted ah-link-u">' + esc(l.url) + (l.tags ? ' · ' + esc(l.tags) : '') + (used[l.id] ? ' · in ' + used[l.id] + ' task' + (used[l.id] > 1 ? 's' : '') : '') + '</div>' +
        (l.note ? '<div class="ah-link-n">' + esc(l.note) + '</div>' : '') + '</div>' +
        '<div class="ah-link-a"><button type="button" class="ah-tool" data-act="ltask" data-id="' + l.id + '" title="A new task with this link attached">Task</button>' +
        '<button type="button" class="ah-tool" data-act="lins" data-id="' + l.id + '" title="Insert as a Markdown link">Insert</button>' +
        '<button type="button" class="ah-tool" data-act="lcopy" data-id="' + l.id + '">' + svgIcon('copy') + '</button>' +
        '<button type="button" class="ah-tool ah-danger" data-act="ldel" data-id="' + l.id + '">' + svgIcon('trash') + '</button></div></div>';
    }).join('') || '<div class="ah-muted ah-pad">' + (D.links.length ? 'No match.' : 'No links yet. Add one above, or pick some from the open note.') + '</div>';
    var found = urlsIn(noteText()).filter(function (u) { return !D.links.some(function (l) { return l.url === u; }); });
    var foundHtml = found.length ? '<h4 class="ah-h">In the open note <span class="ah-sp"></span><button type="button" class="ah-link" data-act="laddall">Add all ' + found.length + '</button></h4><div class="ah-found">' +
      found.slice(0, 30).map(function (u) { return '<div class="ah-found-r"><span class="ah-link-u" title="' + esc(u) + '">' + esc(u) + '</span><button type="button" class="ah-tool" data-act="ladd1" data-url="' + esc(u) + '">' + svgIcon('plus') + 'Add</button></div>'; }).join('') + '</div>' : '';
    var prov = E.C.PROVIDER_ORDER.map(function (id) { return E.C.PROVIDERS[id]; }).filter(function (P) { return P.keyUrl; }).map(function (P) {
      return '<a class="ah-pchip" href="' + esc(P.keyUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(P.label) + svgIcon('ext') + '</a>';
    }).join('');
    p.innerHTML = '<div class="ah-scroll"><div class="ah-card ah-form ah-linkform">' +
      '<div class="ah-grid"><input class="ah-in" data-k="l-url" placeholder="https://…" inputmode="url"><input class="ah-in" data-k="l-title" placeholder="Title (optional)"></div>' +
      '<div class="ah-grid"><input class="ah-in" data-k="l-tags" placeholder="Tags, comma separated (optional)"><input class="ah-in" data-k="l-note" placeholder="Note (optional — goes with the link into a task)"></div>' +
      '<div class="ah-actions"><button type="button" class="ah-btn ah-primary" data-act="ladd">' + svgIcon('plus') + 'Add link</button></div></div>' +
      '<div class="ah-toolbar"><input class="ah-in" data-k="l-q" placeholder="Search links…" value="' + esc(U.linkQ || '') + '"></div>' +
      '<div class="ah-links">' + rows + '</div>' + foundHtml +
      '<h4 class="ah-h">API keys and accounts</h4><div class="ah-pchips">' + prov + '</div></div>';
  }
  function addLink(url, title, tags, note) {
    url = String(url || '').trim();
    if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) url = 'https://' + url;
    if (!E.C.safeUrl(url) || !/^https?:\/\/[^\s/]+\.[^\s]+/i.test(url)) { toast('That doesn’t look like a web address', 'error'); return null; }
    var ex = D.links.filter(function (l) { return l.url === url; })[0];
    if (ex) { toast('Already in Links'); return ex; }
    var l = { id: uid(), url: url, title: String(title || '').trim() || url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '').slice(0, 80), tags: String(tags || '').trim(), note: String(note || '').trim(), at: now() };
    D.links.unshift(l);
    save();
    return l;
  }

  // ---- Keys pane ------------------------------------------------------------------------------------------
  function maskKey(k) { k = String(k || ''); return k ? (k.length > 8 ? k.slice(0, 3) + '…' + k.slice(-4) : '••••') : ''; }
  function renderKeys(p) {
    var svc = E.svc, C = E.C, role = svc.local().role, eps = svc.endpoints(true), dr = U.keyDraft;
    var banner = role === 'remote' ? '<div class="ah-card ah-warnbox">This device is set to use <b>another of your devices</b>’ models (AI widget setup). Services added here are used only after switching it to “This device”. <button type="button" class="ah-btn" data-act="rolelocal">Use this device’s services</button></div>' : '';
    var rows = eps.map(function (e) {
      var P = C.providerOf(e.provider), t = (U.keyTest || {})[e.id];
      return '<div class="ah-card ah-ep">' +
        '<div class="ah-ep-h"><b>' + esc(e.label) + '</b><span class="ah-chip">' + esc(e.where) + '</span><span class="ah-sp"></span>' +
          '<label class="ah-switch" title="Use this service"><input type="checkbox" data-k="ep-on" data-id="' + esc(e.id) + '"' + (e.on ? ' checked' : '') + '><span></span></label></div>' +
        '<div class="ah-grid">' +
          (P.where === 'local' || e.provider === 'custom' ? '<input class="ah-in" data-k="ep-url" data-id="' + esc(e.id) + '" placeholder="' + esc(P.url) + '" value="' + esc(e.url) + '">' : '') +
          (P.key !== 'none' ? '<input class="ah-in" data-k="ep-key" data-id="' + esc(e.id) + '" type="password" autocomplete="off" placeholder="' + esc(e.apiKey ? 'Key saved: ' + maskKey(e.apiKey) + ' — paste to replace' : (P.keyHint || 'API key')) + '">' : '') +
        '</div>' +
        '<div class="ah-tools"><button type="button" class="ah-tool" data-act="epsave" data-id="' + esc(e.id) + '">Save</button>' +
          '<button type="button" class="ah-tool" data-act="eptest" data-id="' + esc(e.id) + '">Test</button>' +
          (P.keyUrl ? '<a class="ah-tool" href="' + esc(P.keyUrl) + '" target="_blank" rel="noopener noreferrer">Get a key' + svgIcon('ext') + '</a>' : '') +
          '<span class="ah-sp"></span><button type="button" class="ah-tool ah-danger" data-act="epdel" data-id="' + esc(e.id) + '">Remove</button></div>' +
        (t ? '<div class="ah-test ' + (t.ok ? 'ok' : t.busy ? '' : 'bad') + '">' + esc(t.msg) + '</div>' : '') + '</div>';
    }).join('');
    var have = {}; eps.forEach(function (e) { have[e.id] = 1; });
    var opts = C.PROVIDER_ORDER.filter(function (id) { return id === 'custom' || !have[id]; }).map(function (id) {
      var P = C.PROVIDERS[id]; return '<option value="' + id + '"' + (dr && dr.p === id ? ' selected' : '') + '>' + esc(P.label + ' — ' + P.sub) + '</option>';
    }).join('');
    var dP = dr ? C.providerOf(dr.p) : null;
    var add = '<div class="ah-card ah-form"><b>Add a service</b>' +
      '<select class="ah-in" data-k="kd-p"><option value="">Choose…</option>' + opts + '</select>' +
      (dP ? '<div class="ah-grid">' + (dP.where === 'local' || dr.p === 'custom' ? '<input class="ah-in" data-k="kd-url" placeholder="' + esc(dP.url) + '" value="' + esc(dr.url || '') + '">' : '') +
        (dP.key !== 'none' ? '<input class="ah-in" data-k="kd-key" type="password" autocomplete="off" placeholder="' + esc(dP.keyHint || (dP.key === 'optional' ? 'API key (if it asks for one)' : 'API key')) + '" value="' + esc(dr.key || '') + '">' : '') + '</div>' +
        '<div class="ah-actions"><button type="button" class="ah-btn ah-primary" data-act="kdsave">Test & add</button>' +
        (dP.keyUrl ? '<a class="ah-btn" href="' + esc(dP.keyUrl) + '" target="_blank" rel="noopener noreferrer">Get a key' + svgIcon('ext') + '</a>' : '') + '</div>' +
        (dr.msg ? '<div class="ah-test ' + (dr.ok ? 'ok' : dr.busy ? '' : 'bad') + '">' + esc(dr.msg) + '</div>' : '') : '') + '</div>';
    p.innerHTML = '<div class="ah-scroll">' + banner +
      '<div class="ah-hint ah-lead">🔒 These are the AI widget’s services and keys: one list on this device, used by both. Keys stay on this device — never synced, never shared with your other devices.</div>' +
      (rows || '<div class="ah-muted ah-pad">No services yet.</div>') + add +
      '<div class="ah-foot"><button type="button" class="ah-link" data-act="openai">Open the AI widget’s setup (find local servers, sharing with your devices) →</button></div></div>';
  }
  function testMsg(r) {
    if (!r) return '';
    if (r.genError) return 'Models listed (' + r.models.length + '), but asking “' + r.model + '” failed: ' + ((r.genError.info && r.genError.info.title) || r.genError.message);
    return '✓ ' + r.models.length + ' models · ' + r.ms + ' ms' + (r.reply ? ' · “' + r.reply + '” from ' + r.model + ' in ' + dur(r.genMs) : '');
  }
  function errMsg(e) { return '✗ ' + ((e && e.info && e.info.title) || (e && e.message) || 'Failed') + (e && e.info && e.info.steps && e.info.steps[0] && e.info.steps[0].t ? ' — ' + e.info.steps[0].t : ''); }
  function testEp(id) {
    var e = E.svc.endpoint(id);
    if (!e) return;
    U.keyTest = U.keyTest || {};
    U.keyTest[id] = { busy: true, msg: 'Testing…' };
    render();
    E.svc.testEndpoint({ id: e.id, p: e.provider, url: e.url, key: e.apiKey }, null, null, false).then(function (r) {
      if (!U) return; U.keyTest[id] = { ok: !r.genError, msg: testMsg(r) }; U.models = null; render();
    }, function (err) { if (!U) return; U.keyTest[id] = { ok: false, msg: errMsg(err) }; render(); });
  }

  // ---- events -----------------------------------------------------------------------------------------------
  function val(k) { var el = U.q('[data-k="' + k + '"]'); return el ? el.value : ''; }
  function onClick(e) {
    if (!U) return;
    var t = e.target.closest('[data-tab],[data-act]');
    if (!t || !U.panel.contains(t)) return;
    if (t.dataset.tab) { setTab(t.dataset.tab); return; }
    var a = t.dataset.act, id = t.dataset.id, s = sessionById(D.settings.session);
    switch (a) {
      // chat
      case 'newchat': newSession(); render(); focusChat(); break;
      case 'session': D.settings.session = id; render(); break;
      case 'send': if (s) { var tx = val('chat-in'); if (tx.trim()) { sendChat(s, tx); forget('chat-in'); render(); focusChat(); } } break;
      case 'stopchat': if (s) s.msgs.forEach(function (m) { if (m.pending && m.runId) stopRun(m.runId); }); break;
      case 'ctx': if (s) { s.ctx = t.dataset.v; save(); render(); } break;
      case 'pinchat': if (s) { s.pinned = !s.pinned; save(); render(); } break;
      case 'renamechat': if (s) { var n = window.prompt('Rename chat', s.title); if (n && n.trim()) { s.title = n.trim().slice(0, 80); save(); render(); } } break;
      case 'delchat':
        if (s && window.confirm('Delete “' + s.title + '”?')) {
          s.msgs.forEach(function (m) { if (m.pending && m.runId) stopRun(m.runId); });
          D.sessions = D.sessions.filter(function (x) { return x !== s; }); D.settings.session = D.sessions[0] ? D.sessions[0].id : ''; save(); render();
        }
        break;
      case 'mcopy': if (s) copyText(stripThink(s.msgs[+t.dataset.i].content)); break;
      case 'minsert': if (s) insertText(stripThink(s.msgs[+t.dataset.i].content)); break;
      case 'mnote': if (s) newNoteWith(stripThink(s.msgs[+t.dataset.i].content)); break;
      case 'mtasks': if (s) itemsToTasks(s.msgs[+t.dataset.i].content); break;
      case 'mretry':
        if (s) {
          var i = +t.dataset.i, u = s.msgs[i - 1];
          if (u && u.role === 'user') { s.msgs.splice(i - 1, 2); var prevCtx = s.ctx; if (!u.ctxLabel) s.ctx = 'none'; sendChat(s, u.content); s.ctx = prevCtx; render(); }
        }
        break;
      case 'seg': onSeg(t.dataset.seg, t.dataset.v); break;
      case 'refreshmodels': U.models = null; models(true).then(function () { if (U) { render(); toast('Model lists refreshed', 'success', 1200); } }); break;
      // tasks
      case 'newtask': forget('tf-'); U.taskForm = { id: '', title: '', prompt: '', agentId: D.settings.agent, effort: '', ctx: 'none', ctxRoom: currentRoom(), ctxText: '', after: '', links: [] }; render(); focusK('tf-prompt'); break;
      case 'tfcancel': U.taskForm = null; forget('tf-'); render(); break;
      case 'tfsave': saveTaskForm(!!t.dataset.run); break;
      case 'runall': runAllTodo(); render(); break;
      case 'tfilter': D.settings.taskFilter = t.dataset.v; render(); break;
      case 'topen': U.openTask = U.openTask === id ? '' : id; render(); break;
      case 'trun': runTask(taskById(id)); U.openTask = id; render(); break;
      case 'tstop': { var tk = taskById(id); if (tk && tk.runId) stopRun(tk.runId); else if (tk && tk.status === 'waiting') { tk.status = 'todo'; tk.note = ''; save(); render(); } } break;
      case 'tedit': { var te = taskById(id); if (te) { forget('tf-'); U.taskForm = clone(te); render(); focusK('tf-prompt'); } } break;
      case 'tdup': { var td = taskById(id); if (td) { var c = newTask(Object.assign(clone(td), { title: td.title + ' (copy)' })); U.openTask = c.id; render(); } } break;
      case 'tdone': { var tm = taskById(id); if (tm) { tm.status = 'done'; tm.doneAt = now(); save(); render(); } } break;
      case 'treopen': { var tr = taskById(id); if (tr) { tr.status = 'todo'; save(); render(); } } break;
      case 'tdel': { var tx2 = taskById(id); if (tx2 && window.confirm('Delete “' + tx2.title + '”?')) { if (tx2.runId) stopRun(tx2.runId); D.tasks = D.tasks.filter(function (x) { return x !== tx2; }); D.tasks.forEach(function (x) { if (x.after === id) x.after = ''; }); save(); render(); } } break;
      case 'tcopy': { var tc = taskById(id); if (tc) copyText(stripThink(tc.result)); } break;
      case 'tinsert': { var ti = taskById(id); if (ti) insertText(stripThink(ti.result)); } break;
      case 'tnote': { var tn = taskById(id); if (tn) newNoteWith(stripThink(tn.result)); } break;
      case 'tsplit': { var tsp = taskById(id); if (tsp) itemsToTasks(tsp.result); } break;
      case 'tchat': {
        var tt = taskById(id);
        if (tt) {
          var ns = newSession(tt.agentId);
          ns.title = tt.title;
          ns.msgs.push({ role: 'user', content: tt.prompt, at: tt.at }, { role: 'assistant', content: tt.result, thinking: tt.thinking, meta: tt.meta, at: tt.doneAt || now() });
          save(); setTab('chat'); focusChat();
        }
        break;
      }
      case 'cleardone': if (window.confirm('Delete every done task?')) { D.tasks = D.tasks.filter(function (x) { return x.status !== 'done'; }); save(); render(); } break;
      // agents
      case 'anew': forget('ag-'); U.edit = { id: uid(), name: 'New agent', icon: '🤖', ref: '', effort: '', think: '', temperature: null, maxTokens: 0, system: '' }; render(); break;
      case 'aedit': { var ae = D.agents.filter(function (x) { return x.id === id; })[0]; if (ae) { forget('ag-'); U.edit = clone(ae); render(); } } break;
      case 'adup': { var ad = D.agents.filter(function (x) { return x.id === id; })[0]; if (ad) { var cp = clone(ad); cp.id = uid(); cp.name = ad.name + ' copy'; D.agents.push(cp); save(); forget('ag-'); U.edit = clone(cp); render(); } } break;
      case 'acancel': U.edit = null; forget('ag-'); render(); break;
      case 'asave': saveAgent(); break;
      case 'adel': if (D.agents.length > 1 && window.confirm('Delete this agent? Chats and tasks that use it switch to the default agent.')) {
        D.agents = D.agents.filter(function (x) { return x.id !== id; });
        if (D.settings.agent === id) D.settings.agent = D.agents[0].id;
        save(); render();
      } break;
      case 'adefault': D.settings.agent = id; save(); render(); break;
      case 'achat': { newSession(id); setTab('chat'); focusChat(); } break;
      case 'atask': forget('tf-'); U.taskForm = { id: '', title: '', prompt: '', agentId: id, effort: '', ctx: 'none', ctxRoom: currentRoom(), ctxText: '', after: '', links: [] }; setTab('tasks'); focusK('tf-prompt'); break;
      // monitor
      case 'ropen': U.openRun = U.openRun === id ? '' : id; render(); break;
      case 'rstop': stopRun(id); break;
      case 'stopall': active().forEach(function (r) { stopRun(r.id); }); break;
      case 'conc': D.settings.concurrency = Math.max(1, Math.min(8, D.settings.concurrency + (+t.dataset.v))); save(); pump(); render(); break;
      case 'clearhist': D.history = []; save(); render(); break;
      case 'checkeps': checkEndpoints(true); toast('Checking…', 'info', 1000); break;
      // links
      case 'ladd': { var l = addLink(val('l-url'), val('l-title'), val('l-tags'), val('l-note')); if (l) { ['l-url', 'l-title', 'l-tags', 'l-note'].forEach(forget); render(); } } break;
      case 'ladd1': if (addLink(t.dataset.url)) render(); break;
      case 'laddall': urlsIn(noteText()).forEach(function (u) { if (!D.links.some(function (x) { return x.url === u; })) addLink(u); }); render(); break;
      case 'ldel': { var ld = linkById(id); if (ld && window.confirm('Remove this link?')) { D.links = D.links.filter(function (x) { return x !== ld; }); D.tasks.forEach(function (x) { x.links = x.links.filter(function (y) { return y !== id; }); }); save(); render(); } } break;
      case 'lcopy': { var lc = linkById(id); if (lc) copyText(lc.url); } break;
      case 'lins': { var li = linkById(id); if (li) insertText('[' + (li.title || li.url).replace(/[\[\]]/g, '') + '](' + li.url + ')'); } break;
      case 'ltask': { var lt = linkById(id); if (lt) { forget('tf-'); U.taskForm = { id: '', title: '', prompt: '', agentId: D.settings.agent, effort: '', ctx: 'none', ctxRoom: currentRoom(), ctxText: '', after: '', links: [lt.id] }; setTab('tasks'); focusK('tf-prompt'); } } break;
      // keys
      case 'epsave': saveEp(id, false); break;
      case 'eptest': saveEp(id, true); break;
      case 'epdel': { var ep = E.svc.endpoint(id); if (ep && window.confirm('Remove ' + ep.label + ' and its key from this device? The AI widget loses it too.')) { E.svc.removeEndpoint(id); U.models = null; render(); } } break;
      case 'kdsave': addDraft(); break;
      case 'rolelocal': E.svc.setLocal({ role: 'local' }); U.models = null; render(); break;
      case 'openai': try { Cade.runCommand('AI'); } catch (x) { toast('Open “AI” from the palette (Ctrl+K)'); } break;
    }
  }
  function onSeg(k, v) {
    if (k === 's-effort') { var s = sessionById(D.settings.session); if (s) { s.effort = v; save(); render(); } }
    else if (k === 'ag-effort' && U.edit) { readAgentForm(); U.edit.effort = v; render(); }
  }
  function onChange(e) {
    if (!U) return;
    var t = e.target, k = t.dataset && t.dataset.k;
    if (!k) return;
    var s = sessionById(D.settings.session);
    switch (k) {
      case 's-agent':
        if (s) { var a = agentById(t.value); s.agentId = a.id; s.ref = a.ref; s.effort = a.effort; s.think = a.think; save(); render(); }
        break;
      case 's-ref': if (s) { s.ref = t.value; save(); render(); } break;
      case 's-think': if (s) { s.think = t.value; save(); } break;
      case 'ag-ref': if (U.edit) { readAgentForm(); render(); } break;
      case 'tf-ctx': case 'tf-agent':
        if (U.taskForm) { readTaskForm(); if (k === 'tf-ctx' && U.taskForm.ctx === 'sel') { U.taskForm.ctxText = selectionText(); if (!U.taskForm.ctxText) toast('Select some text in the note first', 'info'); } render(); }
        break;
      case 'kd-p': U.keyDraft = t.value ? { p: t.value, url: '', key: '' } : null; render(); break;
      case 'ep-on': E.svc.saveEndpoint({ id: t.dataset.id, on: t.checked }); U.models = null; break;
    }
  }
  function onInput(e) {
    if (!U) return;
    var t = e.target, k = t.dataset && t.dataset.k;
    if (k && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && t.type !== 'checkbox'))) U.vals[vkey(t)] = t.value;
    if (k === 'l-q') { U.linkQ = t.value; render(); }
    else if (k === 'kd-url' && U.keyDraft) U.keyDraft.url = t.value;
    else if (k === 'kd-key' && U.keyDraft) U.keyDraft.key = t.value;
    else if (k === 'chat-in') { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 180) + 'px'; }
  }
  function onKey(e) {
    if (!U) return;
    var k = e.target && e.target.dataset && e.target.dataset.k;
    if (k === 'chat-in' && e.key === 'Enter' && !e.shiftKey && !e.isComposing && !coarse()) {
      e.preventDefault();
      var s = sessionById(D.settings.session);
      if (s && e.target.value.trim() && !s.msgs.some(function (m) { return m.pending; })) { sendChat(s, e.target.value); forget('chat-in'); e.target.value = ''; render(); focusChat(); }
    } else if (k === 'tf-prompt' && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); saveTaskForm(true); }
    else if (k === 'l-url' && e.key === 'Enter') { e.preventDefault(); if (addLink(val('l-url'), val('l-title'), val('l-tags'), val('l-note'))) { ['l-url', 'l-title', 'l-tags', 'l-note'].forEach(forget); render(); } }
    else if (e.key === 'Escape') {
      var s2 = sessionById(D.settings.session);
      if (U.tab === 'chat' && s2 && s2.msgs.some(function (m) { return m.pending; })) { e.preventDefault(); e.stopPropagation(); s2.msgs.forEach(function (m) { if (m.pending && m.runId) stopRun(m.runId); }); }
      else if (U.taskForm || U.edit) { e.preventDefault(); e.stopPropagation(); U.taskForm = null; U.edit = null; forget('tf-'); forget('ag-'); render(); }
    }
  }
  function focusK(k) { setTimeout(function () { if (!U) return; var el = U.q('[data-k="' + k + '"]'); if (el && !coarse()) el.focus(); }, 0); }
  function focusChat() { focusK('chat-in'); }
  function readTaskForm() {
    var f = U.taskForm;
    f.title = val('tf-title'); f.prompt = val('tf-prompt'); f.agentId = val('tf-agent') || f.agentId; f.effort = val('tf-effort');
    f.ctx = val('tf-ctx') || 'none'; f.ctxRoom = val('tf-room') || f.ctxRoom; f.after = val('tf-after');
    f.links = Array.prototype.map.call(U.panel.querySelectorAll('[data-k="tf-link"]:checked'), function (x) { return x.value; });
  }
  function saveTaskForm(andRun) {
    readTaskForm();
    var f = U.taskForm;
    if (!f.prompt.trim()) { toast('Write what the task should do', 'error'); focusK('tf-prompt'); return; }
    var t;
    if (f.id && (t = taskById(f.id))) {
      ['title', 'prompt', 'agentId', 'effort', 'ctx', 'ctxRoom', 'ctxText', 'after', 'links'].forEach(function (k) { t[k] = f[k]; });
      if (!t.title.trim()) t.title = t.prompt.trim().split('\n')[0].slice(0, 80);
      if (t.status === 'failed') { t.status = 'todo'; t.error = ''; }
      save();
    } else t = newTask(f);
    if (t.after === t.id) t.after = '';
    U.taskForm = null; forget('tf-'); U.openTask = t.id;
    if (andRun) runTask(t);
    render();
  }
  // Each list item becomes a task for the default agent (a planner's items are work, not more plans).
  function itemsToTasks(text) {
    var agentId = D.settings.agent === 'planner' ? (D.agents.filter(function (a) { return a.id !== 'planner'; })[0] || {}).id : D.settings.agent;
    var items = extractItems(text);
    if (!items.length) { toast('No list items in that answer', 'info'); return; }
    if (!window.confirm('Add ' + items.length + ' task' + (items.length > 1 ? 's' : '') + '?\n\n' + items.slice(0, 8).map(function (x) { return '• ' + x; }).join('\n') + (items.length > 8 ? '\n…' : ''))) return;
    items.slice().reverse().forEach(function (it) { newTask({ title: it.slice(0, 100), prompt: it, agentId: agentId, after: '' }); });
    D.settings.taskFilter = 'open';
    toast(items.length + ' tasks added', 'success');
    setTab('tasks');
  }
  function readAgentForm() {
    var a = U.edit;
    a.icon = val('ag-icon').trim().slice(0, 4); a.name = val('ag-name').trim().slice(0, 40) || 'Agent'; a.ref = val('ag-ref');
    a.think = val('ag-think'); var tp = val('ag-temp'); a.temperature = tp === '' ? null : Math.max(0, Math.min(2, +tp));
    a.maxTokens = Math.max(0, Math.floor(+val('ag-max') || 0)); a.system = val('ag-sys');
  }
  function saveAgent() {
    readAgentForm();
    var a = U.edit, i = -1;
    D.agents.forEach(function (x, j) { if (x.id === a.id) i = j; });
    if (i >= 0) D.agents[i] = clone(a); else D.agents.push(clone(a));
    U.edit = null; forget('ag-'); save(); render();
    toast('Agent saved', 'success', 1200);
  }
  function saveEp(id, test) {
    var e = E.svc.endpoint(id);
    if (!e) return;
    var patch = { id: id }, url = U.q('[data-k="ep-url"][data-id="' + id + '"]'), key = U.q('[data-k="ep-key"][data-id="' + id + '"]');
    if (url) patch.url = url.value.trim();
    if (key && key.value.trim()) patch.key = key.value.trim();
    E.svc.saveEndpoint(patch);
    forget('ep-url|' + id); forget('ep-key|' + id);
    U.models = null;
    if (test) testEp(id); else { toast('Saved', 'success', 1200); render(); }
  }
  function addDraft() {
    var dr = U.keyDraft, C = E.C;
    if (!dr || !dr.p) return;
    var P = C.providerOf(dr.p);
    if (P.key === 'required' && !String(dr.key || '').trim()) { dr.msg = 'Paste the API key first'; dr.ok = false; render(); return; }
    var id = E.svc.newEndpointId(dr.p), draft = { id: id, p: dr.p, url: String(dr.url || '').trim(), key: String(dr.key || '').trim(), on: true };
    dr.busy = true; dr.msg = 'Testing…'; render();
    E.svc.testEndpoint(draft, null, null, true).then(function (r) {
      if (!U) return;
      E.svc.saveEndpoint(draft);
      if (!E.svc.local().role) E.svc.setLocal({ role: 'local' });
      U.keyDraft = null; U.models = null;
      U.keyTest = U.keyTest || {}; U.keyTest[id] = { ok: true, msg: '✓ Added — ' + r.models.length + ' models · ' + r.ms + ' ms' };
      render();
    }, function (err) {
      if (!U) return;
      dr.busy = false; dr.ok = false; dr.msg = errMsg(err) + ' — not added.';
      render();
    });
  }

  // ---- registration -------------------------------------------------------------------------------------------
  // Other modules: Cade.aiHub.addTask({ title, prompt, agent, ctx, links: [urls] }) → Promise<task id>.
  Cade.aiHub = {
    open: function () { if (!document.getElementById(PANEL_ID)) open(); },
    addTask: function (o) {
      o = o || {};
      return Promise.all([loadSvc(), loadData()]).then(function (r) {
        E.svc = r[0]; E.C = r[0].core;
        var ids = (o.links || []).map(function (u) { var l = addLink(u); return l && l.id; }).filter(Boolean);
        var t = newTask({ title: o.title, prompt: o.prompt, agentId: o.agent, ctx: o.ctx, links: ids });
        if (o.run) runTask(t);
        emit();
        return t.id;
      });
    }
  };
  var W = {
    name: META.name, description: META.description, icon: META.icon, tags: META.tags,
    open: open, close: close,
    _state: function () { return { U: U, D: D, E: E }; },
    _test: { extractItems: extractItems, costOf: costOf, fmtUsd: fmtUsd, urlsIn: urlsIn, normData: normData }
  };
  Cade.registerWidget(W);
})();
