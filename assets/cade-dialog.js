/* CadeDialog — a small, dependency-free dialog + control library in the Cades
 * design language (calm, dense, sage-framed, pastel-semantic). Plain script:
 * include it and use window.CadeDialog. Styles inject themselves once.
 *
 * Theming: it reads the host page's tokens when present (--surface,
 * --surface-2, --surface-hover, --border, --text, --text-muted, --text-faint,
 * --accent, --error, --success, --font-body, --font-mono), so it follows a
 * page's light/dark theme; on a page without them it falls back to the Cades
 * palette. Override any --cd-* variable on .cd-root to restyle.
 *
 * API (all promise-returning helpers resolve null/undefined on dismiss):
 *   CadeDialog.open(opts)            → Dialog — a modal shell
 *       opts: { title, subtitle, icon, width, height, className, search: {placeholder, onInput},
 *               tabs: [{ id, label, icon, badge, accent, group, render(body, dlg) }],
 *               body: Node|html|fn(body, dlg), footer: [{label, kind, onClick, left}],
 *               onClose(), closeOnBackdrop (default true), returnFocus }
 *       Dialog: { el, body, nav, searchInput, close(), selectTab(id), refresh(), setTabs(tabs),
 *                 setFooter(btns), activeTab, isOpen }
 *   CadeDialog.confirm({ title, message, html, buttons:[{label, value, kind}], cancelValue })
 *   CadeDialog.prompt({ title, message, label, value, placeholder, type, validate(v)→err|'' , okLabel })
 *   CadeDialog.combo(anchor, { items:[{value,label,icon,desc,group,keywords,accent,disabled}],
 *                              placeholder, value, width, footer:[{label, value}] })   → item
 *   CadeDialog.menu(anchor, [{label, value, icon, danger, disabled} | '-'])            → value
 *   CadeDialog.sortable(container, { items: '.row', handle: '.cd-grip', onReorder(from, to) }) → { destroy }
 *   CadeDialog.fuzzy.match(query, text) → { score, idx } | null
 *   CadeDialog.fuzzy.rank(items, query, fieldsFn(item) → [[text, weight], …]) → [{ item, score, hits }]
 *   CadeDialog.fuzzy.mark(text, idx) → html with <mark>
 *   CadeDialog.ui.{ toggle, select, segmented, number, range, text, textarea, color, keycap, button }
 *   CadeDialog.esc(s)
 *   Tooltips: any element with data-cd-tip="text" (newlines allowed) gets one on hover/focus.
 */
(function () {
  'use strict';
  if (window.CadeDialog) return;

  var esc = function (s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };
  var IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform || '');

  // ---------------------------------------------------------------- styles
  var CSS = [
    '.cd-root{--cd-bg:var(--surface,#fff);--cd-bg2:var(--surface-2,#f4f6f5);--cd-hover:var(--surface-hover,#edf1ef);',
    '--cd-line:var(--border,#e2e8e5);--cd-ink:var(--text,#1b2522);--cd-ink2:var(--text-muted,#55635d);--cd-ink3:var(--text-faint,#93a09a);',
    '--cd-accent:var(--accent,#288672);--cd-accent-tint:color-mix(in srgb,var(--cd-accent) 13%,var(--cd-bg));',
    '--cd-accent-soft:color-mix(in srgb,var(--cd-accent) 7%,var(--cd-bg));--cd-accent-line:color-mix(in srgb,var(--cd-accent) 38%,var(--cd-bg));',
    '--cd-accent-ink:color-mix(in srgb,var(--cd-accent) 78%,var(--cd-ink));',
    '--cd-vio:#8a6ade;--cd-vio-tint:color-mix(in srgb,var(--cd-vio) 14%,var(--cd-bg));--cd-vio-line:color-mix(in srgb,var(--cd-vio) 40%,var(--cd-bg));--cd-vio-ink:color-mix(in srgb,var(--cd-vio) 72%,var(--cd-ink));',
    '--cd-neg:var(--error,#df6b6b);--cd-neg-tint:color-mix(in srgb,var(--cd-neg) 12%,var(--cd-bg));--cd-neg-line:color-mix(in srgb,var(--cd-neg) 40%,var(--cd-bg));--cd-neg-ink:color-mix(in srgb,var(--cd-neg) 80%,var(--cd-ink));',
    '--cd-warn:#ef9f45;--cd-warn-tint:color-mix(in srgb,var(--cd-warn) 15%,var(--cd-bg));--cd-warn-line:color-mix(in srgb,var(--cd-warn) 45%,var(--cd-bg));--cd-warn-ink:color-mix(in srgb,var(--cd-warn) 62%,var(--cd-ink));',
    '--cd-info:#5a85e3;--cd-info-tint:color-mix(in srgb,var(--cd-info) 13%,var(--cd-bg));--cd-info-line:color-mix(in srgb,var(--cd-info) 40%,var(--cd-bg));--cd-info-ink:color-mix(in srgb,var(--cd-info) 72%,var(--cd-ink));',
    '--cd-pos:var(--success,#5db562);--cd-pos-tint:color-mix(in srgb,var(--cd-pos) 13%,var(--cd-bg));--cd-pos-line:color-mix(in srgb,var(--cd-pos) 40%,var(--cd-bg));--cd-pos-ink:color-mix(in srgb,var(--cd-pos) 70%,var(--cd-ink));',
    '--cd-caut:#e2b93b;--cd-caut-tint:color-mix(in srgb,var(--cd-caut) 16%,var(--cd-bg));--cd-caut-line:color-mix(in srgb,var(--cd-caut) 45%,var(--cd-bg));--cd-caut-ink:color-mix(in srgb,var(--cd-caut) 55%,var(--cd-ink));',
    '--cd-shadow:0 8px 24px -6px rgba(27,37,34,.22),0 2px 6px rgba(27,37,34,.08);--cd-lift:0 1px 2px rgba(27,37,34,.06),0 2px 8px -2px rgba(27,37,34,.1);',
    '--cd-ring:0 0 0 2px var(--cd-bg),0 0 0 4px var(--cd-accent-line);--cd-ease:cubic-bezier(.2,.8,.2,1);',
    '--cd-font:var(--font-body,"Inter",ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif);--cd-mono:var(--font-mono,"JetBrains Mono",ui-monospace,monospace);',
    'font-family:var(--cd-font);font-size:12px;line-height:1.45;color:var(--cd-ink);-webkit-font-smoothing:antialiased}',
    '.cd-root *,.cd-root *::before,.cd-root *::after{box-sizing:border-box}',
    // overlay + dialog
    '.cd-overlay{position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;padding:16px;',
    'background:color-mix(in srgb,#22352f 42%,transparent);animation:cd-fade .18s var(--cd-ease)}',
    '.cd-overlay.cd-out{animation:cd-fade-out .12s ease forwards}',
    '.cd-dialog{position:relative;display:flex;flex-direction:column;width:100%;max-width:var(--cd-w,520px);max-height:min(88vh,var(--cd-h,760px));',
    'background:var(--cd-bg);border:1px solid var(--cd-line);border-radius:14px;box-shadow:var(--cd-shadow);overflow:hidden;',
    'animation:cd-float .18s var(--cd-ease)}',
    '.cd-dialog.cd-tall{height:min(88vh,var(--cd-h,760px))}',
    '@keyframes cd-fade{from{opacity:0}}@keyframes cd-fade-out{to{opacity:0}}',
    '@keyframes cd-float{from{opacity:0;transform:translateY(-4px) scale(.98)}}',
    '.cd-head{display:flex;align-items:center;gap:10px;padding:12px 12px 12px 16px;border-bottom:1px solid var(--cd-line);background:var(--cd-bg);flex:0 0 auto}',
    '.cd-head-ic{width:28px;height:28px;border-radius:8px;display:grid;place-items:center;background:var(--cd-accent-tint);color:var(--cd-accent-ink);font-size:14px;flex:0 0 auto}',
    '.cd-titles{min-width:0;flex:0 1 auto}',
    '.cd-title{font-size:15px;font-weight:700;letter-spacing:-.01em;color:var(--cd-ink);line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.cd-sub{font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:.08em;color:var(--cd-ink2);margin-top:2px}',
    '.cd-head-slot{flex:1 1 auto;display:flex;justify-content:flex-end;min-width:0}',
    '.cd-x{flex:0 0 auto}',
    '.cd-main{display:flex;flex:1 1 auto;min-height:0}',
    '.cd-nav{flex:0 0 188px;overflow:auto;padding:10px 8px;border-right:1px solid var(--cd-line);background:var(--cd-bg2);display:flex;flex-direction:column;gap:1px}',
    '.cd-nav-group{font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:.08em;color:var(--cd-ink2);padding:10px 8px 4px}',
    '.cd-nav-group:first-child{padding-top:2px}',
    '.cd-tab{display:flex;align-items:center;gap:8px;width:100%;min-height:30px;padding:0 8px;border:0;border-radius:6px;background:transparent;',
    'color:var(--cd-ink2);font:500 12.5px/1.2 var(--cd-font);text-align:left;cursor:pointer;transition:background-color .14s var(--cd-ease),color .14s}',
    '.cd-tab:hover{background:var(--cd-hover);color:var(--cd-ink)}',
    '.cd-tab[aria-selected=true]{background:var(--cd-bg);color:var(--cd-ink);font-weight:600;box-shadow:var(--cd-lift),inset 2px 0 0 var(--cd-accent)}',
    '.cd-tab[data-accent=vio][aria-selected=true]{box-shadow:var(--cd-lift),inset 2px 0 0 var(--cd-vio)}',
    '.cd-tab-ic{width:18px;text-align:center;flex:0 0 auto;opacity:.8}',
    '.cd-tab-l{flex:1 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.cd-tab-b{flex:0 0 auto;min-width:18px;height:16px;padding:0 5px;border-radius:999px;font-size:10px;font-weight:600;line-height:16px;text-align:center;',
    'background:var(--cd-bg);border:1px solid var(--cd-line);color:var(--cd-ink2);font-variant-numeric:tabular-nums}',
    '.cd-tab[data-accent=vio] .cd-tab-b{background:var(--cd-vio-tint);border-color:var(--cd-vio-line);color:var(--cd-vio-ink)}',
    '.cd-tab:focus-visible,.cd-btn:focus-visible,.cd-iconbtn:focus-visible,.cd-keycap:focus-visible,.cd-select-btn:focus-visible,.cd-seg button:focus-visible{outline:none;box-shadow:var(--cd-ring)}',
    '.cd-body{flex:1 1 auto;min-width:0;overflow:auto;padding:16px;overscroll-behavior:contain}',
    '.cd-foot{display:flex;align-items:center;gap:6px;padding:10px 12px;border-top:1px solid var(--cd-line);background:var(--cd-bg2);flex:0 0 auto}',
    '.cd-foot .cd-spacer{flex:1 1 auto}',
    // buttons
    '.cd-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:28px;padding:0 12px;border-radius:6px;cursor:pointer;',
    'font:500 12.5px/1 var(--cd-font);white-space:nowrap;background:var(--cd-bg);color:var(--cd-ink);border:1px solid var(--cd-line);',
    'transition:background-color .14s var(--cd-ease),border-color .14s,color .14s,box-shadow .14s,transform 80ms;-webkit-tap-highlight-color:transparent}',
    '.cd-btn:hover{background:var(--cd-hover);border-color:color-mix(in srgb,var(--cd-line) 60%,var(--cd-ink3))}',
    '.cd-btn:active{transform:translateY(1px)}',
    '.cd-btn[disabled]{opacity:.45;pointer-events:none;filter:saturate(.6)}',
    '.cd-btn.cd-primary{background:var(--cd-accent);border-color:var(--cd-accent);color:#fff;font-weight:600}',
    '.cd-btn.cd-primary:hover{background:color-mix(in srgb,var(--cd-accent) 88%,#000)}',
    '.cd-btn.cd-danger{background:var(--cd-neg-tint);border-color:var(--cd-neg-line);color:var(--cd-neg-ink);font-weight:600}',
    '.cd-btn.cd-danger:hover{background:color-mix(in srgb,var(--cd-neg-line) 40%,var(--cd-neg-tint))}',
    '.cd-btn.cd-ghost{border-color:transparent;background:transparent;color:var(--cd-ink2)}',
    '.cd-btn.cd-ghost:hover{background:var(--cd-hover);color:var(--cd-ink)}',
    '.cd-btn.cd-vio{background:var(--cd-vio-tint);border-color:var(--cd-vio-line);color:var(--cd-vio-ink);font-weight:600}',
    '.cd-btn.cd-vio:hover{background:color-mix(in srgb,var(--cd-vio-line) 40%,var(--cd-vio-tint))}',
    '.cd-btn.cd-sm{height:24px;padding:0 8px;font-size:11.5px}',
    '.cd-iconbtn{display:inline-grid;place-items:center;width:28px;height:28px;padding:0;border-radius:6px;border:1px solid transparent;background:transparent;',
    'color:var(--cd-ink2);cursor:pointer;font-size:14px;line-height:1;transition:background-color .14s,color .14s,border-color .14s,transform 80ms}',
    '.cd-iconbtn:hover{background:var(--cd-hover);color:var(--cd-ink)}',
    '.cd-iconbtn:active{transform:scale(.94)}',
    '.cd-iconbtn.cd-round{width:22px;height:22px;border-radius:999px;font-size:12px}',
    '.cd-iconbtn.cd-danger:hover{background:var(--cd-neg-tint);color:var(--cd-neg-ink)}',
    '.cd-iconbtn svg{width:15px;height:15px}',
    // search
    '.cd-search{display:flex;align-items:center;gap:6px;height:30px;width:100%;max-width:340px;padding:0 10px;border-radius:999px;',
    'background:var(--cd-accent-tint);border:1px solid transparent;color:var(--cd-accent-ink);transition:background-color .14s,border-color .14s,box-shadow .14s}',
    '.cd-search:focus-within{background:var(--cd-bg);border-color:var(--cd-accent-line);box-shadow:var(--cd-ring)}',
    '.cd-search svg{width:14px;height:14px;flex:0 0 auto}',
    '.cd-search input{all:unset;flex:1 1 auto;min-width:0;font:500 12.5px var(--cd-font);color:var(--cd-ink)}',
    '.cd-search input::placeholder{color:var(--cd-ink3)}',
    '.cd-search kbd{font:600 10px var(--cd-font);color:var(--cd-ink3);border:1px solid var(--cd-line);border-radius:4px;padding:1px 4px;background:var(--cd-bg)}',
    // typography + layout primitives
    '.cd-micro{font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:.08em;color:var(--cd-ink2);line-height:1.15}',
    '.cd-intro{margin:0 0 14px;color:var(--cd-ink2);font-size:12px;line-height:1.5}',
    '.cd-intro b{color:var(--cd-ink);font-weight:700}',
    '.cd-h{display:flex;align-items:center;gap:8px;margin:0 0 4px;font-size:15px;font-weight:700;letter-spacing:-.01em;color:var(--cd-ink)}',
    '.cd-sec{margin:0 0 16px}',
    '.cd-sec:last-child{margin-bottom:0}',
    '.cd-sec-h{display:flex;align-items:center;gap:6px;padding:0 2px 6px;border-bottom:1px solid var(--cd-line);margin-bottom:2px}',
    '.cd-sec-h .cd-micro{flex:1 1 auto}',
    '.cd-card{border:1px solid var(--cd-line);border-radius:10px;background:var(--cd-bg)}',
    '.cd-card.cd-tint{background:var(--cd-bg2)}',
    '.cd-row{display:flex;align-items:center;gap:12px;padding:9px 4px;border-bottom:1px solid color-mix(in srgb,var(--cd-line) 65%,transparent);',
    'transition:background-color 80ms}',
    '.cd-row:last-child{border-bottom:0}',
    '.cd-row.cd-flash{animation:cd-flash 1.4s var(--cd-ease)}',
    '@keyframes cd-flash{0%,30%{background:var(--cd-accent-tint)}}',
    '.cd-row-info{flex:1 1 auto;min-width:0}',
    '.cd-row-label{font-size:13px;font-weight:500;color:var(--cd-ink);display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
    '.cd-row-hint{font-size:11.5px;color:var(--cd-ink2);margin-top:2px;line-height:1.45}',
    '.cd-row-ctl{flex:0 0 auto;display:flex;align-items:center;gap:6px;max-width:58%}',
    '.cd-row.cd-stack{flex-direction:column;align-items:stretch;gap:6px}',
    '.cd-row.cd-stack .cd-row-ctl{max-width:none}',
    '.cd-row mark,.cd-combo mark,.cd-hit mark{background:color-mix(in srgb,var(--cd-caut) 35%,transparent);color:inherit;border-radius:2px;padding:0}',
    '.cd-chip{display:inline-flex;align-items:center;gap:4px;height:20px;padding:0 8px;border-radius:999px;font:600 10.5px/1 var(--cd-font);white-space:nowrap;',
    'background:var(--cd-accent-tint);color:var(--cd-accent-ink);border:1px solid var(--cd-accent-line)}',
    '.cd-chip[data-fam=vio]{background:var(--cd-vio-tint);color:var(--cd-vio-ink);border-color:var(--cd-vio-line)}',
    '.cd-chip[data-fam=neg]{background:var(--cd-neg-tint);color:var(--cd-neg-ink);border-color:var(--cd-neg-line)}',
    '.cd-chip[data-fam=warn]{background:var(--cd-warn-tint);color:var(--cd-warn-ink);border-color:var(--cd-warn-line)}',
    '.cd-chip[data-fam=info]{background:var(--cd-info-tint);color:var(--cd-info-ink);border-color:var(--cd-info-line)}',
    '.cd-chip[data-fam=pos]{background:var(--cd-pos-tint);color:var(--cd-pos-ink);border-color:var(--cd-pos-line)}',
    '.cd-chip[data-fam=caut]{background:var(--cd-caut-tint);color:var(--cd-caut-ink);border-color:var(--cd-caut-line)}',
    '.cd-chip[data-fam=neutral]{background:var(--cd-bg2);color:var(--cd-ink2);border-color:var(--cd-line)}',
    '.cd-tag{font-size:10px;font-weight:600;color:var(--cd-ink3);letter-spacing:.04em}',
    '.cd-empty{padding:28px 12px;text-align:center;color:var(--cd-ink2);font-size:12px}',
    '.cd-empty b{display:block;color:var(--cd-ink);font-size:13px;margin-bottom:4px}',
    '.cd-info{display:inline-grid;place-items:center;width:13px;height:13px;border-radius:50%;border:1px solid var(--cd-ink3);color:var(--cd-ink3);font:700 8.5px/1 var(--cd-font);cursor:help;flex:0 0 auto}',
    // controls
    '.cd-switch{appearance:none;-webkit-appearance:none;width:30px;height:16px;border-radius:999px;background:color-mix(in srgb,var(--cd-line) 70%,var(--cd-ink3));',
    'position:relative;cursor:pointer;transition:background-color .14s var(--cd-ease);margin:0;flex:0 0 auto}',
    '.cd-switch::after{content:"";position:absolute;top:2px;left:2px;width:12px;height:12px;border-radius:50%;background:#fff;box-shadow:var(--cd-lift);transition:transform .14s var(--cd-ease)}',
    '.cd-switch:checked{background:var(--cd-accent)}',
    '.cd-switch:checked::after{transform:translateX(14px)}',
    '.cd-switch:focus-visible{outline:none;box-shadow:var(--cd-ring)}',
    '.cd-switch.cd-vio:checked{background:var(--cd-vio)}',
    '.cd-input,.cd-select,.cd-textarea{height:28px;padding:0 8px;border-radius:6px;border:1px solid var(--cd-line);background:var(--cd-bg);color:var(--cd-ink);',
    'font:500 12.5px var(--cd-font);min-width:0;transition:border-color .14s,box-shadow .14s}',
    '.cd-textarea{height:auto;min-height:64px;padding:6px 8px;font-family:var(--cd-mono);font-size:12px;resize:vertical;width:100%}',
    '.cd-input:focus,.cd-select:focus,.cd-textarea:focus{outline:none;border-color:var(--cd-accent-line);box-shadow:var(--cd-ring)}',
    '.cd-input.cd-invalid{border-color:var(--cd-neg-line);background:var(--cd-neg-tint)}',
    '.cd-input[type=number]{width:84px;font-variant-numeric:tabular-nums;text-align:right}',
    '.cd-select{padding-right:24px;appearance:none;-webkit-appearance:none;cursor:pointer;max-width:240px;',
    'background-image:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2710%27 height=%276%27%3E%3Cpath d=%27M1 1l4 4 4-4%27 fill=%27none%27 stroke=%27%23718079%27 stroke-width=%271.5%27 stroke-linecap=%27round%27/%3E%3C/svg%3E");',
    'background-repeat:no-repeat;background-position:right 8px center}',
    '.cd-select option{background:var(--cd-bg);color:var(--cd-ink)}',
    '.cd-select-btn{display:inline-flex;align-items:center;gap:6px;height:28px;max-width:100%;padding:0 8px;border-radius:6px;border:1px solid var(--cd-line);',
    'background:var(--cd-bg);color:var(--cd-ink);font:500 12.5px var(--cd-font);cursor:pointer;text-align:left;transition:border-color .14s,background-color .14s}',
    '.cd-select-btn:hover{background:var(--cd-hover)}',
    '.cd-select-btn .cd-sb-l{flex:1 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.cd-select-btn .cd-sb-c{flex:0 0 auto;color:var(--cd-ink3);font-size:9px}',
    '.cd-select-btn.cd-placeholder .cd-sb-l{color:var(--cd-ink3)}',
    '.cd-seg{display:inline-grid;grid-auto-flow:column;grid-auto-columns:1fr;padding:2px;gap:2px;background:var(--cd-bg2);border:1px solid var(--cd-line);border-radius:7px}',
    '.cd-seg button{border:0;background:transparent;color:var(--cd-ink2);height:22px;padding:0 9px;border-radius:5px;font:500 11.5px/1 var(--cd-font);cursor:pointer;white-space:nowrap;',
    'transition:background-color .14s,color .14s,box-shadow .14s}',
    '.cd-seg button:hover{color:var(--cd-ink)}',
    '.cd-seg button[aria-pressed=true]{background:var(--cd-bg);color:var(--cd-ink);font-weight:600;box-shadow:var(--cd-lift)}',
    '.cd-range{display:inline-flex;align-items:center;gap:8px}',
    '.cd-range input{width:120px;accent-color:var(--cd-accent)}',
    '.cd-range output{min-width:44px;text-align:right;font:600 12px var(--cd-font);font-variant-numeric:tabular-nums;color:var(--cd-ink)}',
    '.cd-color{display:inline-flex;align-items:center;gap:6px}',
    '.cd-color input[type=color]{width:28px;height:28px;padding:0;border:1px solid var(--cd-line);border-radius:6px;background:var(--cd-bg);cursor:pointer}',
    '.cd-keycap{display:inline-flex;align-items:center;justify-content:center;gap:3px;min-width:96px;height:26px;padding:0 8px;border-radius:6px;cursor:pointer;',
    'border:1px solid var(--cd-line);background:var(--cd-bg2);color:var(--cd-ink);font:600 11.5px var(--cd-font);white-space:nowrap;transition:border-color .14s,background-color .14s}',
    '.cd-keycap:hover{border-color:var(--cd-accent-line);background:var(--cd-bg)}',
    '.cd-keycap.cd-empty-k{color:var(--cd-ink3);font-weight:500;border-style:dashed;background:transparent}',
    '.cd-keycap.cd-rec{border-color:var(--cd-accent);background:var(--cd-accent-tint);color:var(--cd-accent-ink);animation:cd-pulse 1.2s ease-in-out infinite}',
    '@keyframes cd-pulse{50%{box-shadow:0 0 0 3px color-mix(in srgb,var(--cd-accent) 20%,transparent)}}',
    '.cd-keycap kbd{font:inherit;padding:1px 5px;border-radius:4px;background:var(--cd-bg);border:1px solid var(--cd-line);box-shadow:0 1px 0 var(--cd-line)}',
    '.cd-keycap.cd-rec kbd{background:transparent;border-color:var(--cd-accent-line)}',
    '.cd-keycap .cd-plus{color:var(--cd-ink3);font-weight:500}',
    '.cd-keycap[data-ov]{border-color:var(--ov,var(--cd-warn));box-shadow:inset 3px 0 0 var(--ov,var(--cd-warn))}',
    // sortable
    '.cd-grip{display:inline-grid;place-items:center;width:18px;height:24px;cursor:grab;color:var(--cd-ink3);border:0;background:transparent;border-radius:4px;padding:0;touch-action:none;flex:0 0 auto}',
    '.cd-grip:hover{color:var(--cd-ink);background:var(--cd-hover)}',
    '.cd-grip:focus-visible{outline:none;box-shadow:var(--cd-ring)}',
    '.cd-grip svg{width:10px;height:14px}',
    '.cd-dragging{position:relative;z-index:2;box-shadow:var(--cd-shadow)!important;background:var(--cd-bg)!important;cursor:grabbing;opacity:.97}',
    '.cd-sorting{user-select:none;-webkit-user-select:none}',
    '.cd-sorting *{cursor:grabbing!important}',
    // popovers (combo + menu)
    '.cd-pop{position:fixed;z-index:9600;display:flex;flex-direction:column;min-width:200px;max-width:min(420px,calc(100vw - 16px));max-height:min(420px,70vh);',
    'background:var(--cd-bg);border:1px solid var(--cd-line);border-radius:10px;box-shadow:var(--cd-shadow);overflow:hidden;animation:cd-float .16s var(--cd-ease)}',
    '.cd-pop .cd-search{max-width:none;margin:8px 8px 4px;width:auto;height:28px}',
    '.cd-pop-list{overflow:auto;padding:4px;flex:1 1 auto;overscroll-behavior:contain}',
    '.cd-pop-g{padding:8px 8px 3px;font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:.08em;color:var(--cd-ink2);display:flex;gap:6px;align-items:center}',
    '.cd-pop-g::after{content:"";flex:1;height:1px;background:var(--cd-line)}',
    '.cd-opt{display:flex;align-items:center;gap:8px;width:100%;min-height:30px;padding:4px 8px;border:0;border-radius:6px;background:transparent;color:var(--cd-ink);',
    'font:500 12.5px/1.25 var(--cd-font);text-align:left;cursor:pointer}',
    '.cd-opt.cd-act{background:var(--cd-accent-soft);box-shadow:inset 2px 0 0 var(--cd-accent)}',
    '.cd-opt[data-accent=vio].cd-act{background:var(--cd-vio-tint);box-shadow:inset 2px 0 0 var(--cd-vio)}',
    '.cd-opt.cd-cur{font-weight:700}',
    '.cd-opt.cd-danger{color:var(--cd-neg-ink)}',
    '.cd-opt.cd-danger.cd-act{background:var(--cd-neg-tint);box-shadow:inset 2px 0 0 var(--cd-neg)}',
    '.cd-opt[disabled]{opacity:.45;pointer-events:none}',
    '.cd-opt-ic{width:18px;text-align:center;flex:0 0 auto;display:inline-grid;place-items:center}',
    '.cd-opt-ic svg{width:14px;height:14px}',
    '.cd-opt[data-accent=vio] .cd-opt-ic{color:var(--cd-vio)}',
    '.cd-opt-t{flex:1 1 auto;min-width:0}',
    '.cd-opt-l{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.cd-opt-d{display:block;font-size:11px;color:var(--cd-ink2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:400}',
    '.cd-opt-k{flex:0 0 auto;font:600 10px var(--cd-font);color:var(--cd-ink3)}',
    '.cd-pop-sep{height:1px;background:var(--cd-line);margin:4px 6px}',
    '.cd-pop-foot{display:flex;gap:4px;padding:6px;border-top:1px solid var(--cd-line);background:var(--cd-bg2);flex-wrap:wrap}',
    '.cd-pop-empty{padding:14px 10px;color:var(--cd-ink3);text-align:center}',
    // confirm / prompt
    '.cd-msg{font-size:13px;line-height:1.5;color:var(--cd-ink)}',
    '.cd-msg p{margin:0 0 8px}',
    '.cd-field{display:flex;flex-direction:column;gap:4px;margin-top:10px}',
    '.cd-field .cd-input{width:100%;height:32px}',
    '.cd-err{font-size:11.5px;color:var(--cd-neg-ink);min-height:15px}',
    // tooltip
    '.cd-tip{position:fixed;z-index:9900;max-width:280px;padding:5px 8px;border-radius:4px;background:#2d4540;color:#eaf2ef;font:500 11.5px/1.4 var(--cd-font,system-ui);',
    'pointer-events:none;white-space:pre-line;animation:cd-float .12s var(--cd-ease);box-shadow:0 4px 12px rgba(0,0,0,.2)}',
    // phones: full-screen sheet; the tab rail becomes a horizontal strip
    '@media (max-width:640px){.cd-overlay{padding:0;align-items:stretch}.cd-dialog,.cd-dialog.cd-tall{max-width:none;max-height:none;height:100%;height:100dvh;border-radius:0;border:0}.cd-x{margin-left:auto}',
    '.cd-main{flex-direction:column}.cd-nav{flex:0 0 auto;flex-direction:row;overflow-x:auto;overflow-y:hidden;border-right:0;border-bottom:1px solid var(--cd-line);padding:6px;gap:4px;scrollbar-width:none}',
    '.cd-nav::-webkit-scrollbar{display:none}.cd-nav-group{display:none}.cd-tab{width:auto;flex:0 0 auto;min-height:32px;padding:0 10px}',
    '.cd-tab[aria-selected=true]{box-shadow:var(--cd-lift),inset 0 -2px 0 var(--cd-accent)}.cd-head{flex-wrap:wrap}.cd-head-slot{flex-basis:100%;order:5}',
    '.cd-overlay:has(.cd-compact){align-items:center;padding:12px}.cd-dialog.cd-compact{height:auto;border-radius:14px;border:1px solid var(--cd-line)}',
    '.cd-search{max-width:none}.cd-row{flex-wrap:wrap}.cd-row-ctl{max-width:100%}.cd-btn,.cd-iconbtn,.cd-keycap,.cd-select,.cd-input,.cd-select-btn{min-height:34px}}',
    '@media (prefers-reduced-motion:reduce){.cd-root *,.cd-root{animation-duration:1ms!important;transition-duration:1ms!important}}'
  ].join('\n');
  function injectCSS() {
    if (document.getElementById('cd-style')) return;
    var s = document.createElement('style');
    s.id = 'cd-style';
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }
  injectCSS();

  var ICONS = {
    search: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5 14 14"/></svg>',
    x: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>',
    grip: '<svg viewBox="0 0 10 14" fill="currentColor"><circle cx="2.5" cy="2.5" r="1.2"/><circle cx="7.5" cy="2.5" r="1.2"/><circle cx="2.5" cy="7" r="1.2"/><circle cx="7.5" cy="7" r="1.2"/><circle cx="2.5" cy="11.5" r="1.2"/><circle cx="7.5" cy="11.5" r="1.2"/></svg>'
  };

  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    if (kids != null) (Array.isArray(kids) ? kids : [kids]).forEach(function (c) {
      if (c == null || c === false) return;
      el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return el;
  }

  // ---------------------------------------------------------------- fuzzy
  // Subsequence match with bonuses for consecutive runs, word starts and an
  // early first hit. Returns { score, idx } or null.
  function fuzzyMatch(q, text) {
    q = String(q || '').toLowerCase(); text = String(text || '');
    if (!q) return { score: 0, idx: [] };
    var t = text.toLowerCase();
    var at = t.indexOf(q);
    if (at >= 0) {
      var idx = []; for (var i = 0; i < q.length; i++) idx.push(at + i);
      var boundary = at === 0 || /[\s\-_./:(]/.test(t[at - 1]);
      return { score: 100 + q.length * 6 + (boundary ? 40 : 0) + (at === 0 ? 30 : 0) - Math.min(at, 20) + (t.length === q.length ? 50 : 0), idx: idx };
    }
    var ti = 0, score = 0, run = 0, out = [], prev = -2;
    for (var qi = 0; qi < q.length; qi++) {
      var ch = q[qi];
      if (ch === ' ') continue;
      var found = -1;
      for (var j = ti; j < t.length; j++) if (t[j] === ch) { found = j; break; }
      if (found < 0) return null;
      var start = found === 0 || /[\s\-_./:(A-Z]/.test(text[found - 1]) || (text[found] !== t[found] && text[found - 1] === t[found - 1]);
      run = found === prev + 1 ? run + 1 : 0;
      score += 2 + run * 4 + (start ? 8 : 0) - Math.min((found - ti), 6) * .5;
      out.push(found); prev = found; ti = found + 1;
    }
    // A subsequence has to stay compact (or hit word starts) to count — "font"
    // must not match "f-l-o-ati-n-g t-oolbar".
    var span = out[out.length - 1] - out[0] + 1, qn = q.replace(/ /g, '').length;
    var starts = out.filter(function (i) { return i === 0 || /[\s\-_./:(]/.test(t[i - 1]); }).length;
    if (span > Math.max(qn * 2, qn + 3) && starts < Math.ceil(qn * .6)) return null;
    if (out.length && out[0] > 12) score -= 4;
    return score > 0 ? { score: score, idx: out } : null;
  }
  function substr(q, text) {
    var at = String(text || '').toLowerCase().indexOf(q);
    if (at < 0) return null;
    var idx = []; for (var i = 0; i < q.length; i++) idx.push(at + i);
    return { score: 60 + q.length * 4 - Math.min(at, 30) * .3, idx: idx };
  }
  // Rank items by a multi-token query: every token must hit some field.
  function fuzzyRank(items, query, fieldsFn) {
    var tokens = String(query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    var res = [];
    items.forEach(function (item) {
      var fields = fieldsFn(item) || [];
      if (!tokens.length) { res.push({ item: item, score: 0, hits: {} }); return; }
      var total = 0, hits = {};
      for (var ti = 0; ti < tokens.length; ti++) {
        var best = null, bestF = -1;
        for (var fi = 0; fi < fields.length; fi++) {
          var f = fields[fi]; if (!f || !f[0]) continue;
          // Secondary fields (weight < 2: hints, tags, groups) match whole substrings only.
          var m = (f[1] || 1) >= 2 ? fuzzyMatch(tokens[ti], f[0]) : substr(tokens[ti], f[0]);
          if (m && (!best || m.score * (f[1] || 1) > best.score)) { best = { score: m.score * (f[1] || 1), idx: m.idx }; bestF = fi; }
        }
        if (!best) return;
        total += best.score;
        if (!hits[bestF]) hits[bestF] = [];
        hits[bestF].push.apply(hits[bestF], best.idx);
      }
      // the whole query as one string against the first field: a phrase hit beats scattered tokens
      if (tokens.length > 1 && fields[0] && fields[0][0] && String(fields[0][0]).toLowerCase().indexOf(tokens.join(' ')) >= 0) total += 80;
      res.push({ item: item, score: total, hits: hits });
    });
    if (tokens.length) res.sort(function (a, b) { return b.score - a.score; });
    return res;
  }
  function fuzzyMark(text, idx) {
    text = String(text == null ? '' : text);
    if (!idx || !idx.length) return esc(text);
    var set = {}; idx.forEach(function (i) { set[i] = 1; });
    var out = '', open = false;
    for (var i = 0; i < text.length; i++) {
      if (set[i] && !open) { out += '<mark>'; open = true; }
      if (!set[i] && open) { out += '</mark>'; open = false; }
      out += esc(text[i]);
    }
    return out + (open ? '</mark>' : '');
  }

  // ---------------------------------------------------------------- layer stack (Esc closes the top one)
  var stack = [];
  function pushLayer(layer) { stack.push(layer); }
  function popLayer(layer) { var i = stack.indexOf(layer); if (i >= 0) stack.splice(i, 1); }
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !stack.length) return;
    var top = stack[stack.length - 1];
    if (top.capturingKeys && top.capturingKeys()) return;
    e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    top.close(null);
  }, true);

  // ---------------------------------------------------------------- dialog shell
  function open(opts) {
    opts = opts || {};
    var prevFocus = document.activeElement;
    var overlay = h('div', { class: 'cd-root cd-overlay' });
    var dlg = h('div', { class: 'cd-dialog' + (opts.tabs ? ' cd-tall' : '') + (opts.className ? ' ' + opts.className : ''), role: 'dialog', 'aria-modal': 'true', tabindex: '-1' });
    if (opts.width) dlg.style.setProperty('--cd-w', typeof opts.width === 'number' ? opts.width + 'px' : opts.width);
    if (opts.height) dlg.style.setProperty('--cd-h', typeof opts.height === 'number' ? opts.height + 'px' : opts.height);
    var titleId = 'cd-t-' + Math.random().toString(36).slice(2, 8);
    dlg.setAttribute('aria-labelledby', titleId);
    var head = h('div', { class: 'cd-head' });
    if (opts.icon) head.appendChild(h('div', { class: 'cd-head-ic', 'aria-hidden': 'true', html: opts.icon }));
    var titles = h('div', { class: 'cd-titles' }, [h('div', { class: 'cd-title', id: titleId, text: opts.title || '' }), opts.subtitle ? h('div', { class: 'cd-sub', text: opts.subtitle }) : null]);
    head.appendChild(titles);
    var slot = h('div', { class: 'cd-head-slot' });
    head.appendChild(slot);
    var api = { el: dlg, overlay: overlay, isOpen: true, activeTab: null, tabs: [], searchInput: null };
    if (opts.search) {
      var sw = h('label', { class: 'cd-search', html: ICONS.search });
      var si = h('input', { type: 'search', placeholder: opts.search.placeholder || 'Search…', 'aria-label': opts.search.placeholder || 'Search', autocomplete: 'off', spellcheck: 'false' });
      sw.appendChild(si);
      sw.appendChild(h('kbd', { text: '/' }));
      slot.appendChild(sw);
      si.addEventListener('input', function () { if (opts.search.onInput) opts.search.onInput(si.value, api); });
      si.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && si.value) { e.preventDefault(); e.stopPropagation(); si.value = ''; if (opts.search.onInput) opts.search.onInput('', api); }
        if (e.key === 'ArrowDown' && opts.search.onArrow) { e.preventDefault(); opts.search.onArrow(1, api); }
        if (e.key === 'Enter' && opts.search.onEnter) { e.preventDefault(); opts.search.onEnter(si.value, api); }
      });
      api.searchInput = si;
    }
    var xb = h('button', { type: 'button', class: 'cd-iconbtn cd-x', 'aria-label': 'Close', 'data-cd-tip': 'Close (Esc)', html: ICONS.x });
    xb.addEventListener('click', function () { api.close(); });
    head.appendChild(xb);
    dlg.appendChild(head);

    var main = h('div', { class: 'cd-main' });
    var nav = null;
    if (opts.tabs) { nav = h('nav', { class: 'cd-nav', role: 'tablist', 'aria-orientation': 'vertical' }); main.appendChild(nav); }
    var body = h('div', { class: 'cd-body', role: opts.tabs ? 'tabpanel' : null });
    main.appendChild(body);
    dlg.appendChild(main);
    var foot = h('div', { class: 'cd-foot' });
    dlg.appendChild(foot);
    overlay.appendChild(dlg);
    api.body = body; api.nav = nav; api.foot = foot; api.head = head;

    api.setFooter = function (btns) {
      foot.innerHTML = '';
      if (!btns || !btns.length) { foot.style.display = 'none'; return; }
      foot.style.display = '';
      var left = btns.filter(function (b) { return b.left; }), right = btns.filter(function (b) { return !b.left; });
      left.forEach(function (b) { foot.appendChild(mkBtn(b)); });
      foot.appendChild(h('div', { class: 'cd-spacer' }));
      right.forEach(function (b) { foot.appendChild(mkBtn(b)); });
    };
    function mkBtn(b) {
      if (b.node) return b.node;
      var el = h('button', { type: 'button', class: 'cd-btn' + (b.kind ? ' cd-' + b.kind : ''), 'data-cd-tip': b.tip || null, text: b.label });
      el.addEventListener('click', function () { if (b.onClick) b.onClick(api, el); });
      return el;
    }
    api.setFooter(opts.footer);

    api.setTabs = function (tabs) {
      api.tabs = tabs || [];
      if (!nav) return;
      nav.innerHTML = '';
      var lastGroup = null;
      api.tabs.forEach(function (t) {
        if (t.group && t.group !== lastGroup) { nav.appendChild(h('div', { class: 'cd-nav-group', text: t.group })); lastGroup = t.group; }
        var b = h('button', { type: 'button', class: 'cd-tab', role: 'tab', 'data-tab': t.id, 'data-accent': t.accent || null, 'aria-selected': String(api.activeTab === t.id), title: t.label },
          [h('span', { class: 'cd-tab-ic', 'aria-hidden': 'true', html: t.icon || '' }), h('span', { class: 'cd-tab-l', text: t.label }),
           t.badge != null && t.badge !== '' ? h('span', { class: 'cd-tab-b', text: String(t.badge) }) : null]);
        b.addEventListener('click', function () { api.selectTab(t.id); });
        nav.appendChild(b);
      });
    };
    nav && nav.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      var tabs = [].slice.call(nav.querySelectorAll('.cd-tab'));
      var i = tabs.indexOf(document.activeElement); if (i < 0) return;
      e.preventDefault();
      var n = tabs[(i + (e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
      n.focus(); api.selectTab(n.getAttribute('data-tab'));
    });
    api.selectTab = function (id, keepScroll) {
      var t = api.tabs.filter(function (x) { return x.id === id; })[0] || api.tabs[0];
      if (!t) return;
      api.activeTab = t.id;
      if (nav) [].forEach.call(nav.querySelectorAll('.cd-tab'), function (b) {
        var on = b.getAttribute('data-tab') === t.id;
        b.setAttribute('aria-selected', String(on));
        if (on && b.scrollIntoView && nav.scrollWidth > nav.clientWidth) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      });
      var st = body.scrollTop;
      body.innerHTML = '';
      try { t.render(body, api); } catch (err) { console.error(err); body.appendChild(h('div', { class: 'cd-empty', text: 'This page failed to render: ' + (err && err.message) })); }
      body.scrollTop = keepScroll ? st : 0;
      if (opts.onTab) opts.onTab(t.id, api);
    };
    api.refresh = function () { if (api.activeTab) api.selectTab(api.activeTab, true); };
    api.close = function (v) {
      if (!api.isOpen) return;
      if (opts.beforeClose && opts.beforeClose(api) === false) return;
      api.isOpen = false;
      popLayer(layer);
      overlay.classList.add('cd-out');
      setTimeout(function () { overlay.remove(); }, 120);
      try { if (opts.onClose) opts.onClose(v, api); } catch (e) { console.error(e); }
      var rf = opts.returnFocus !== false && prevFocus && prevFocus.focus ? prevFocus : null;
      if (rf) try { rf.focus({ preventScroll: true }); } catch (e) {}
    };
    var layer = { close: function (v) { api.close(v); }, capturingKeys: function () { return !!dlg.querySelector('.cd-keycap.cd-rec'); } };
    pushLayer(layer);

    if (opts.closeOnBackdrop !== false) {
      var downOnBackdrop = false;
      overlay.addEventListener('pointerdown', function (e) { downOnBackdrop = e.target === overlay; });
      overlay.addEventListener('click', function (e) { if (e.target === overlay && downOnBackdrop) api.close(); });
    }
    // "/" focuses the search (when not typing elsewhere); Tab stays inside.
    dlg.addEventListener('keydown', function (e) {
      if (e.key === '/' && api.searchInput && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && !e.target.isContentEditable && !dlg.querySelector('.cd-keycap.cd-rec')) {
        e.preventDefault(); api.searchInput.focus(); api.searchInput.select();
      }
      if (e.key === 'Tab') {
        var f = [].filter.call(dlg.querySelectorAll('button,input,select,textarea,[tabindex]:not([tabindex="-1"])'), function (x) { return !x.disabled && x.offsetParent !== null; });
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
    document.body.appendChild(overlay);
    if (opts.tabs) { api.setTabs(opts.tabs); api.selectTab(opts.initialTab || (opts.tabs[0] && opts.tabs[0].id)); }
    else if (opts.body) {
      if (typeof opts.body === 'function') opts.body(body, api);
      else if (typeof opts.body === 'string') body.innerHTML = opts.body;
      else body.appendChild(opts.body);
    }
    setTimeout(function () {
      var af = opts.autofocus === false ? null : (opts.search && api.searchInput && matchMedia('(pointer:fine)').matches ? api.searchInput : dlg.querySelector('[autofocus]'));
      try { (af || dlg).focus({ preventScroll: true }); } catch (e) {}
    }, 20);
    return api;
  }

  // ---------------------------------------------------------------- confirm / prompt
  function confirmDlg(o) {
    o = o || {};
    return new Promise(function (resolve) {
      var done = false;
      var buttons = o.buttons || [{ label: 'Cancel', value: false, kind: 'ghost' }, { label: o.okLabel || 'OK', value: true, kind: o.danger ? 'danger' : 'primary' }];
      var d = open({
        title: o.title || 'Confirm', subtitle: o.subtitle, icon: o.icon, width: o.width || 440, className: 'cd-confirm cd-compact',
        body: function (b) {
          var m = h('div', { class: 'cd-msg' });
          if (o.html) m.innerHTML = o.html; else m.textContent = o.message || '';
          b.appendChild(m);
        },
        footer: buttons.map(function (btn) {
          return { label: btn.label, kind: btn.kind, left: btn.left, tip: btn.tip, onClick: function () { done = true; d.close(); resolve(btn.value); } };
        }),
        onClose: function () { if (!done) resolve(o.cancelValue === undefined ? null : o.cancelValue); }
      });
      setTimeout(function () { var p = d.foot.querySelector('.cd-primary,.cd-danger'); if (p) p.focus(); }, 30);
    });
  }
  function promptDlg(o) {
    o = o || {};
    return new Promise(function (resolve) {
      var done = false, input, err;
      var ok = function () {
        var v = input.value;
        var msg = o.validate ? o.validate(v) : '';
        if (msg) { err.textContent = msg; input.classList.add('cd-invalid'); input.focus(); return; }
        done = true; d.close(); resolve(o.type === 'number' ? Number(v) : v);
      };
      var d = open({
        title: o.title || 'Enter a value', icon: o.icon, width: o.width || 420, className: 'cd-compact',
        body: function (b) {
          if (o.message) b.appendChild(h('div', { class: 'cd-msg', text: o.message }));
          input = h('input', { class: 'cd-input', type: o.type || 'text', value: o.value == null ? '' : String(o.value), placeholder: o.placeholder || '', autofocus: true, spellcheck: 'false', autocomplete: 'off' });
          err = h('div', { class: 'cd-err' });
          b.appendChild(h('label', { class: 'cd-field' }, [o.label ? h('span', { class: 'cd-micro', text: o.label }) : null, input, err]));
          input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); ok(); } });
          input.addEventListener('input', function () { err.textContent = ''; input.classList.remove('cd-invalid'); });
          setTimeout(function () { input.focus(); input.select(); }, 30);
        },
        footer: [{ label: 'Cancel', kind: 'ghost', onClick: function () { d.close(); } }, { label: o.okLabel || 'OK', kind: 'primary', onClick: ok }],
        onClose: function () { if (!done) resolve(null); }
      });
    });
  }

  // ---------------------------------------------------------------- popovers
  function place(pop, anchor, width) {
    var r = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { left: innerWidth / 2 - 150, right: innerWidth / 2 + 150, top: innerHeight / 3, bottom: innerHeight / 3, width: 300 };
    if (width) pop.style.width = (width === 'anchor' ? Math.max(r.width, 220) : width) + 'px';
    pop.style.visibility = 'hidden';
    document.body.appendChild(pop);
    var pw = pop.offsetWidth, ph = pop.offsetHeight;
    var left = Math.min(Math.max(8, r.left), innerWidth - pw - 8);
    var below = innerHeight - r.bottom - 8, above = r.top - 8;
    var top = (below >= ph || below >= above) ? r.bottom + 4 : Math.max(8, r.top - ph - 4);
    if (below < ph && below >= above) pop.style.maxHeight = Math.max(160, below - 4) + 'px';
    pop.style.left = left + 'px'; pop.style.top = top + 'px';
    pop.style.visibility = '';
  }
  function popover(anchor, build, o) {
    o = o || {};
    return new Promise(function (resolve) {
      var pop = h('div', { class: 'cd-root cd-pop', role: o.role || 'listbox' });
      var settled = false;
      var finish = function (v) {
        if (settled) return; settled = true;
        popLayer(layer);
        document.removeEventListener('pointerdown', outside, true);
        window.removeEventListener('resize', onResize);
        pop.remove();
        if (anchor && anchor.focus && o.returnFocus !== false) try { anchor.focus({ preventScroll: true }); } catch (e) {}
        resolve(v == null ? null : v);
      };
      var layer = { close: function () { finish(null); } };
      var outside = function (e) { if (!pop.contains(e.target) && !(anchor && anchor.contains && anchor.contains(e.target))) finish(null); };
      var onResize = function () { finish(null); };
      build(pop, finish);
      place(pop, anchor, o.width);
      pushLayer(layer);
      setTimeout(function () { document.addEventListener('pointerdown', outside, true); window.addEventListener('resize', onResize); }, 0);
      if (o.onOpen) o.onOpen(pop);
    });
  }
  function combo(anchor, o) {
    o = o || {};
    var items = o.items || [];
    return popover(anchor, function (pop, finish) {
      var sw = h('label', { class: 'cd-search', html: ICONS.search });
      var si = h('input', { type: 'search', placeholder: o.placeholder || 'Type to filter…', autocomplete: 'off', spellcheck: 'false', 'aria-label': o.placeholder || 'Filter' });
      sw.appendChild(si);
      if (o.search !== false) pop.appendChild(sw);
      var list = h('div', { class: 'cd-pop-list' });
      pop.appendChild(list);
      if (o.footer && o.footer.length) {
        var f = h('div', { class: 'cd-pop-foot' });
        o.footer.forEach(function (b) {
          var el = h('button', { type: 'button', class: 'cd-btn cd-sm' + (b.kind ? ' cd-' + b.kind : ''), text: b.label });
          el.addEventListener('click', function () { finish(b.value != null ? b.value : b); });
          f.appendChild(el);
        });
        pop.appendChild(f);
      }
      var shown = [], act = 0;
      function render() {
        var q = si.value;
        var ranked = fuzzyRank(items.filter(function (x) { return !x.hidden; }), q, function (x) {
          return [[x.label, 3], [x.keywords || '', 1.2], [x.desc || '', 1], [x.group || '', .6]];
        });
        shown = ranked.map(function (r) { return r; });
        list.innerHTML = '';
        if (!shown.length) { list.appendChild(h('div', { class: 'cd-pop-empty', text: o.emptyText || 'No matches' })); return; }
        var lastG = null;
        // keep group order when not searching; flat by score when searching
        var groups = q.trim() ? null : true;
        shown.forEach(function (r, i) {
          var x = r.item;
          if (groups && x.group && x.group !== lastG) { list.appendChild(h('div', { class: 'cd-pop-g', text: x.group })); lastG = x.group; }
          var lbl = h('span', { class: 'cd-opt-l', html: fuzzyMark(x.label, r.hits[0]) });
          var b = h('button', { type: 'button', class: 'cd-opt' + (o.value != null && x.value === o.value ? ' cd-cur' : ''), role: 'option', 'data-i': i, 'data-accent': x.accent || null, disabled: x.disabled || null },
            [h('span', { class: 'cd-opt-ic', 'aria-hidden': 'true', html: x.icon || '' }),
             h('span', { class: 'cd-opt-t' }, [lbl, x.desc ? h('span', { class: 'cd-opt-d', text: x.desc }) : null]),
             q.trim() && x.group ? h('span', { class: 'cd-opt-k', text: x.group }) : (x.hint ? h('span', { class: 'cd-opt-k', text: x.hint }) : null)]);
          b.addEventListener('click', function () { finish(x); });
          b.addEventListener('mousemove', function () { if (act !== i) { act = i; paintAct(false); } });
          list.appendChild(b);
        });
        act = Math.min(act, shown.length - 1);
        if (!q.trim() && o.value != null) { var ci = shown.findIndex(function (r) { return r.item.value === o.value; }); if (ci >= 0) act = ci; }
        paintAct(true);
      }
      function paintAct(scroll) {
        [].forEach.call(list.querySelectorAll('.cd-opt'), function (b) {
          var on = +b.getAttribute('data-i') === act;
          b.classList.toggle('cd-act', on);
          if (on && scroll) b.scrollIntoView({ block: 'nearest' });
        });
      }
      si.addEventListener('input', function () { act = 0; render(); });
      si.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown') { e.preventDefault(); act = Math.min(act + 1, shown.length - 1); paintAct(true); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); act = Math.max(act - 1, 0); paintAct(true); }
        else if (e.key === 'Enter') { e.preventDefault(); if (shown[act] && !shown[act].item.disabled) finish(shown[act].item); }
        else if (e.key === 'Tab') { e.preventDefault(); }
      });
      render();
      setTimeout(function () { try { si.focus({ preventScroll: true }); } catch (e) {} }, 10);
    }, { width: o.width || 'anchor' });
  }
  function menu(anchor, items, o) {
    return popover(anchor, function (pop, finish) {
      pop.setAttribute('role', 'menu');
      var list = h('div', { class: 'cd-pop-list' });
      pop.appendChild(list);
      var btns = [];
      items.forEach(function (it) {
        if (it === '-') { list.appendChild(h('div', { class: 'cd-pop-sep' })); return; }
        var b = h('button', { type: 'button', role: 'menuitem', class: 'cd-opt' + (it.danger ? ' cd-danger' : ''), disabled: it.disabled || null },
          [h('span', { class: 'cd-opt-ic', html: it.icon || '' }), h('span', { class: 'cd-opt-t' }, [h('span', { class: 'cd-opt-l', text: it.label })]), it.hint ? h('span', { class: 'cd-opt-k', text: it.hint }) : null]);
        b.addEventListener('click', function () { finish(it.value); });
        b.addEventListener('mouseenter', function () { b.focus({ preventScroll: true }); });
        b.addEventListener('focus', function () { btns.forEach(function (x) { x.classList.toggle('cd-act', x === b); }); });
        list.appendChild(b); btns.push(b);
      });
      pop.addEventListener('keydown', function (e) {
        var i = btns.indexOf(document.activeElement);
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); var n = btns[(i + (e.key === 'ArrowDown' ? 1 : -1) + btns.length) % btns.length]; if (n) n.focus(); }
      });
      setTimeout(function () { if (btns[0]) btns[0].focus({ preventScroll: true }); }, 10);
    }, Object.assign({ width: 200 }, o || {}));
  }

  // ---------------------------------------------------------------- sortable (pointer + keyboard)
  function sortable(container, o) {
    o = o || {};
    var itemSel = o.items || '[data-sort]', handleSel = o.handle || '.cd-grip';
    var drag = null;
    function itemsNow() { return [].filter.call(container.children, function (c) { return c.matches(itemSel); }); }
    function onDown(e) {
      var hd = e.target.closest(handleSel);
      if (!hd || !container.contains(hd) || e.button > 0) return;
      var it = hd.closest(itemSel);
      if (!it || it.parentNode !== container) return;
      e.preventDefault();
      var list = itemsNow();
      drag = { el: it, from: list.indexOf(it), startY: e.clientY, baseTop: it.getBoundingClientRect().top, pid: e.pointerId };
      it.classList.add('cd-dragging');
      document.documentElement.classList.add('cd-sorting');
      try { hd.setPointerCapture(e.pointerId); } catch (err) {}
      hd.addEventListener('pointermove', onMove);
      hd.addEventListener('pointerup', onUp);
      hd.addEventListener('pointercancel', onUp);
      drag.hd = hd;
    }
    function onMove(e) {
      if (!drag) return;
      var y = e.clientY, el = drag.el;
      var sibs = itemsNow().filter(function (x) { return x !== el; });
      var before = null;
      for (var i = 0; i < sibs.length; i++) { var r = sibs[i].getBoundingClientRect(); if (y < r.top + r.height / 2) { before = sibs[i]; break; } }
      if (before) { if (el.nextElementSibling !== before) container.insertBefore(el, before); }
      else { var last = sibs[sibs.length - 1]; if (last && last.nextElementSibling !== el) last.after(el); }
      // auto-scroll the nearest scroller
      var sc = container.closest('.cd-body') || container.parentNode;
      if (sc && sc.getBoundingClientRect) { var sr = sc.getBoundingClientRect(); if (y < sr.top + 30) sc.scrollTop -= 8; else if (y > sr.bottom - 30) sc.scrollTop += 8; }
    }
    function onUp() {
      if (!drag) return;
      var d = drag; drag = null;
      d.hd.removeEventListener('pointermove', onMove); d.hd.removeEventListener('pointerup', onUp); d.hd.removeEventListener('pointercancel', onUp);
      d.el.classList.remove('cd-dragging');
      document.documentElement.classList.remove('cd-sorting');
      var to = itemsNow().indexOf(d.el);
      if (to !== d.from && o.onReorder) o.onReorder(d.from, to);
    }
    function onKey(e) {
      var hd = e.target.closest && e.target.closest(handleSel);
      if (!hd || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
      var it = hd.closest(itemSel), list = itemsNow(), from = list.indexOf(it);
      var to = from + (e.key === 'ArrowUp' ? -1 : 1);
      if (from < 0 || to < 0 || to >= list.length) return;
      e.preventDefault();
      if (o.onReorder) o.onReorder(from, to, { keyboard: true });
    }
    container.addEventListener('pointerdown', onDown);
    container.addEventListener('keydown', onKey);
    return { destroy: function () { container.removeEventListener('pointerdown', onDown); container.removeEventListener('keydown', onKey); } };
  }
  function grip(label) { return h('button', { type: 'button', class: 'cd-grip', 'aria-label': label || 'Drag to reorder (or focus and use ↑ ↓)', 'data-cd-tip': 'Drag to reorder · ↑ ↓ when focused', html: ICONS.grip }); }

  // ---------------------------------------------------------------- controls
  var ui = {
    button: function (label, onClick, kind, tip) {
      var b = h('button', { type: 'button', class: 'cd-btn' + (kind ? ' ' + kind.split(' ').map(function (k) { return 'cd-' + k; }).join(' ') : ''), text: label, 'data-cd-tip': tip || null });
      if (onClick) b.addEventListener('click', onClick);
      return b;
    },
    iconButton: function (icon, label, onClick, cls) {
      var b = h('button', { type: 'button', class: 'cd-iconbtn' + (cls ? ' ' + cls : ''), 'aria-label': label, 'data-cd-tip': label, html: icon });
      if (onClick) b.addEventListener('click', onClick);
      return b;
    },
    toggle: function (value, onChange, o) {
      var i = h('input', { type: 'checkbox', class: 'cd-switch' + (o && o.accent ? ' cd-' + o.accent : ''), role: 'switch', 'aria-label': (o && o.label) || null });
      i.checked = !!value;
      i.addEventListener('change', function () { onChange(i.checked); });
      return i;
    },
    select: function (value, options, onChange, o) {
      var s = h('select', { class: 'cd-select', 'aria-label': (o && o.label) || null });
      (options || []).forEach(function (op) {
        var opt = h('option', { value: String(op.value), text: op.label });
        if (String(op.value) === String(value)) opt.selected = true;
        s.appendChild(opt);
      });
      s.addEventListener('change', function () { onChange(s.value); });
      return s;
    },
    // A button that opens the fuzzy combo (good for long option lists).
    comboSelect: function (value, items, onChange, o) {
      o = o || {};
      var list = function () { return typeof items === 'function' ? items() : items; };
      var cur = value == null || value === '' ? null : list().filter(function (x) { return x.value === value; })[0];
      var b = h('button', { type: 'button', class: 'cd-select-btn' + (cur ? '' : ' cd-placeholder'), 'aria-haspopup': 'listbox' },
        [h('span', { class: 'cd-opt-ic', html: cur && cur.icon || '' }), h('span', { class: 'cd-sb-l', text: cur ? cur.label : (o.placeholder || 'Choose…') }), h('span', { class: 'cd-sb-c', text: '▼' })]);
      b.addEventListener('click', function () {
        combo(b, { items: list(), value: value, placeholder: o.searchPlaceholder, width: o.width }).then(function (it) {
          if (!it) return;
          value = it.value;
          b.classList.remove('cd-placeholder');
          b.querySelector('.cd-opt-ic').innerHTML = it.icon || '';   // icons are trusted markup (callers escape user text)
          b.querySelector('.cd-sb-l').textContent = it.label;
          onChange(it.value, it);
        });
      });
      return b;
    },
    segmented: function (value, options, onChange, o) {
      var seg = h('div', { class: 'cd-seg', role: 'group', 'aria-label': (o && o.label) || null });
      options.forEach(function (op) {
        var b = h('button', { type: 'button', 'aria-pressed': String(String(op.value) === String(value)), text: op.label, 'data-cd-tip': op.tip || null });
        b.addEventListener('click', function () {
          [].forEach.call(seg.children, function (x) { x.setAttribute('aria-pressed', String(x === b)); });
          onChange(op.value);
        });
        seg.appendChild(b);
      });
      return seg;
    },
    number: function (value, onChange, o) {
      o = o || {};
      var i = h('input', { type: 'number', class: 'cd-input', value: value == null ? '' : String(value), min: o.min, max: o.max, step: o.step, 'aria-label': o.label || null });
      if (o.width) i.style.width = o.width + 'px';
      i.addEventListener(o.live ? 'input' : 'change', function () {
        var n = Number(i.value);
        if (i.value === '' || isNaN(n)) return;
        if (o.min != null && n < o.min) n = o.min;
        if (o.max != null && n > o.max) n = o.max;
        onChange(n);
      });
      return i;
    },
    range: function (value, onChange, o) {
      o = o || {};
      var wrap = h('span', { class: 'cd-range' });
      var i = h('input', { type: 'range', min: o.min != null ? o.min : 0, max: o.max != null ? o.max : 100, step: o.step || 1, value: value, 'aria-label': o.label || null });
      var out = h('output', { text: (o.format || String)(value) });
      i.addEventListener('input', function () { out.textContent = (o.format || String)(Number(i.value)); if (o.live !== false) onChange(Number(i.value)); });
      i.addEventListener('change', function () { onChange(Number(i.value)); });
      wrap.appendChild(i); wrap.appendChild(out);
      return wrap;
    },
    text: function (value, onChange, o) {
      o = o || {};
      var i = h('input', { type: 'text', class: 'cd-input', value: value == null ? '' : String(value), placeholder: o.placeholder || '', spellcheck: 'false', 'aria-label': o.label || null });
      i.style.width = (o.width || 200) + 'px';
      var t;
      i.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { onChange(i.value); }, o.debounce != null ? o.debounce : 250); });
      i.addEventListener('change', function () { clearTimeout(t); onChange(i.value); });
      return i;
    },
    textarea: function (value, onChange, o) {
      o = o || {};
      var i = h('textarea', { class: 'cd-textarea', placeholder: o.placeholder || '', spellcheck: 'false', rows: o.rows || 3, 'aria-label': o.label || null });
      i.value = value == null ? '' : String(value);
      var t;
      i.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { onChange(i.value); }, 300); });
      i.addEventListener('change', function () { clearTimeout(t); onChange(i.value); });
      return i;
    },
    color: function (value, onChange, o) {
      var wrap = h('span', { class: 'cd-color' });
      var i = h('input', { type: 'color', value: value || '#288672', 'aria-label': (o && o.label) || 'Color' });
      i.addEventListener('input', function () { onChange(i.value); });
      wrap.appendChild(i);
      if (o && o.clearable) wrap.appendChild(ui.button('Default', function () { onChange(''); }, 'ghost sm'));
      return wrap;
    },
    // Key-combo recorder. o.fromEvent(e) → combo string|null (required for
    // app-specific normalisation; a sensible default is used otherwise),
    // o.format(combo) → display parts. Esc cancels, Backspace/Delete clears.
    keycap: function (value, onChange, o) {
      o = o || {};
      var b = h('button', { type: 'button', class: 'cd-keycap', 'aria-label': (o.label || 'Hotkey') + ': ' + (value || 'none') + '. Click to record.' });
      var fmt = o.format || function (s) { return String(s).split('+'); };
      function paint(v, rec) {
        b.classList.toggle('cd-empty-k', !v && !rec);
        b.classList.toggle('cd-rec', !!rec);
        b.innerHTML = '';
        if (rec) { b.textContent = 'Press keys…'; return; }
        if (!v) { b.textContent = o.emptyText || 'Click to set'; return; }
        fmt(v).forEach(function (p, i) { if (i) b.appendChild(h('span', { class: 'cd-plus', text: '+' })); b.appendChild(h('kbd', { text: p })); });
      }
      var recording = false;
      function stop() { recording = false; document.removeEventListener('keydown', onKey, true); document.removeEventListener('pointerdown', onOut, true); paint(value, false); }
      function onOut(e) { if (e.target !== b) stop(); }
      function onKey(e) {
        e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        var mods = e.ctrlKey || e.metaKey || e.altKey;
        if (e.key === 'Escape' && !mods && !e.shiftKey) { stop(); return; }
        if ((e.key === 'Backspace' || e.key === 'Delete') && !mods && !e.shiftKey) { stop(); value = ''; paint('', false); onChange(''); return; }
        var combo = (o.fromEvent || defaultFromEvent)(e);
        if (!combo) return;
        stop();
        if (combo === value) return;
        Promise.resolve(onChange(combo)).then(function (accepted) { if (accepted !== false) { value = combo; paint(value, false); } });
      }
      b.addEventListener('click', function () {
        if (recording) { stop(); return; }
        recording = true; paint(value, true);
        document.addEventListener('keydown', onKey, true);
        setTimeout(function () { document.addEventListener('pointerdown', onOut, true); }, 0);
      });
      b.setValue = function (v) { value = v; paint(v, false); };
      paint(value, false);
      return b;
    }
  };
  function defaultFromEvent(e) {
    if (['Control', 'Shift', 'Alt', 'Meta'].indexOf(e.key) >= 0) return null;
    var p = [];
    if (e.ctrlKey || e.metaKey) p.push('Ctrl');
    if (e.shiftKey) p.push('Shift');
    if (e.altKey) p.push('Alt');
    p.push(e.key.length === 1 ? e.key.toUpperCase() : e.key);
    return p.join('+');
  }

  // A labelled settings row: label + hint on the left, control on the right.
  function row(o) {
    var r = h('div', { class: 'cd-row' + (o.stack ? ' cd-stack' : ''), 'data-key': o.key || null });
    var info = h('div', { class: 'cd-row-info' });
    var lab = h('div', { class: 'cd-row-label' });
    if (o.labelHtml) lab.innerHTML = o.labelHtml; else lab.textContent = o.label || '';
    (o.tags || []).forEach(function (t) { lab.appendChild(h('span', { class: 'cd-chip', 'data-fam': t.fam || 'neutral', text: t.text })); });
    info.appendChild(lab);
    if (o.hint || o.hintHtml) { var hn = h('div', { class: 'cd-row-hint' }); if (o.hintHtml) hn.innerHTML = o.hintHtml; else hn.textContent = o.hint; info.appendChild(hn); }
    r.appendChild(info);
    var ctl = h('div', { class: 'cd-row-ctl' });
    (Array.isArray(o.control) ? o.control : [o.control]).forEach(function (c) { if (c) ctl.appendChild(c); });
    r.appendChild(ctl);
    return r;
  }
  function section(title, o) {
    o = o || {};
    var s = h('section', { class: 'cd-sec' });
    var hd = h('div', { class: 'cd-sec-h' }, [h('span', { class: 'cd-micro', text: title })]);
    (o.actions || []).forEach(function (a) { hd.appendChild(a); });
    s.appendChild(hd);
    var body = h('div', { class: 'cd-sec-b' });
    s.appendChild(body);
    s.body = body;
    return s;
  }

  // ---------------------------------------------------------------- tooltips ([data-cd-tip])
  (function () {
    var tip = null, t = null, warm = false, cur = null;
    function show(el) {
      var text = el.getAttribute('data-cd-tip');
      if (!text) return;
      if (!tip) { tip = h('div', { class: 'cd-root cd-tip', role: 'tooltip' }); }
      tip.textContent = text;
      document.body.appendChild(tip);
      var r = el.getBoundingClientRect();
      var top = r.bottom + 6;
      if (top + tip.offsetHeight > innerHeight - 6) top = r.top - tip.offsetHeight - 6;
      tip.style.top = top + 'px';
      tip.style.left = Math.max(6, Math.min(innerWidth - tip.offsetWidth - 6, r.left + r.width / 2 - tip.offsetWidth / 2)) + 'px';
      warm = true; cur = el;
    }
    function hide() { clearTimeout(t); if (tip) tip.remove(); cur = null; setTimeout(function () { if (!cur) warm = false; }, 300); }
    [['pointerover', 'pointerout'], ['focusin', 'focusout']].forEach(function (pair) {
      document.addEventListener(pair[0], function (e) {
        if (e.pointerType === 'touch') return;
        var el = e.target.closest && e.target.closest('[data-cd-tip]');
        if (!el) return;
        clearTimeout(t); t = setTimeout(function () { if (el.isConnected) show(el); }, warm ? 0 : 400);
      });
      document.addEventListener(pair[1], function (e) { if (e.target.closest && e.target.closest('[data-cd-tip]')) hide(); });
    });
    document.addEventListener('pointerdown', hide, true);
  })();

  window.CadeDialog = {
    version: 1,
    open: open, confirm: confirmDlg, prompt: promptDlg, combo: combo, menu: menu, sortable: sortable,
    fuzzy: { match: fuzzyMatch, rank: fuzzyRank, mark: fuzzyMark },
    ui: ui, row: row, section: section, grip: grip, h: h, esc: esc, icons: ICONS, isMac: IS_MAC
  };
})();
