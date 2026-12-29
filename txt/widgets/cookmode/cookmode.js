/* Cook Mode — a recipe made large for a phone leaning on the kettle.
 * The recipe comes from the open note or from pasted text, whatever its form (headings or none,
 * numbered or not, all in one block); the ones cooked stay in a small collection. Ingredients:
 * a checklist that scales with the servings (kitchen-friendly fractions, US ↔ metric, from the
 * Kitchen Pack) and goes to the Grocery List. Steps: one a page in large type, with what the step
 * needs, and its times as buttons that start named timers (they ring while minimized and are
 * kept when the panel closes).
 * The parser, timers in text and matching need no page: node txt/widgets/cookmode/cookmode.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;
  let KP = NODE ? require('../../scripts/kitchen-pack/kitchen-pack.js') : null;
  const use = p => { KP = p; };

  // =========================================================================
  // A recipe from any text → { title, serves, ings: [{ t } | { h }], steps: [text], ok }
  // =========================================================================
  const clip = s => s.replace(/\*\*|__|`/g, '').replace(/^\s*#+\s*/, '').replace(/^\*(.+)\*$/, '$1').replace(/[ \t]+/g, ' ').trim();
  const bare = s => clip(s).replace(/^(?:[-*+•▢□☐◦·]\s*|\[[ xX]\]\s*)+/, '').trim();
  const ING_H = /^(?:ingredients?(?: list)?|what you(?:'|’)?ll need|you(?:'|’)?ll need|you will need|shopping list|zutaten)$/i;
  const STEP_H = /^(?:method|directions?|instructions?|steps?|preparation|how to (?:make|cook|prepare)(?: it)?|procedure|to make|cooking|recipe steps|zubereitung|anleitung)$/i;
  const END_H = /^(?:notes?|tips?|cook'?s notes?|nutrition(?: facts| info)?|storage|serving suggestions?|variations?|equipment)$/i;
  const NUMBERED = /^\s*(?:step\s*)?(\d{1,2})\s*[.):]\s+|^\s*step\s+(\d{1,2})\s*[-–:]?\s*/i;
  const VERB = /^(?:preheat|heat|warm|mix|combine|whisk|beat|stir|add|pour|place|put|bring|season|serve|chop|slice|cut|dice|mince|peel|grate|melt|fry|saute|sauté|simmer|boil|bake|roast|grill|broil|toast|blend|puree|purée|fold|knead|let|leave|set|remove|transfer|cover|drain|rinse|wash|toss|sprinkle|spread|line|grease|reduce|return|taste|garnish|cook|brown|sear|marinate|soak|cool|chill|refrigerate|freeze|steam|poach|braise|whip|cream|roll|shape|divide|form|top|layer|arrange|dust|brush|scatter|squeeze|meanwhile|once|when|while|in a|in another|using|turn|lower|increase|discard|strain|stand|rest|finish|enjoy|make|prepare|crack|break|tip|scrape|spoon|ladle|flip|wrap|unwrap|repeat|sift|press|fill|insert|allow|keep|check|carefully|gently|slowly|quickly|then|now|next|finally|first|start|begin|working|after)\b/i;
  const QTY = /^(?:\d|[½¼¾⅓⅔⅛⅜⅝⅞]|(?:a|an|one|two|three|four|five|six|half)\s+(?!hour|minute|while|few minutes)|(?:pinch|handful|dash|splash|knob|bunch|sprig|drizzle|few)\b)/i;
  const AMT = /^(?:\d|[½¼¾⅓⅔⅛⅜⅝⅞]|(?:one|two|three|four|five|six|half|a pinch|a handful|a dash|pinch|handful|dash)\b)/i;
  const SERVES = /^(?:serves|servings?|yields?|makes|portions?|feeds|for)\s*:?\s*(?:about\s*)?\d/i;
  const META = /^(?:prep(?:aration)?|cook(?:ing)?|total|active|inactive|rest(?:ing)?|ready in)\s*(?:time)?\s*:/i;

  function heading(line) {
    const raw = line.trim();
    if (!raw || raw.length > 60) return null;
    let t = clip(raw).replace(/[:：]\s*$/, '').trim();
    const caps = t.length > 2 && t === t.toUpperCase() && /[A-Z]/.test(t);
    if (caps) t = t.charAt(0) + t.slice(1).toLowerCase();                                  // GREEK SALAD → Greek salad
    const marked = /^#|^\*\*.*\*\*:?$|^__.*__:?$|:\s*$/.test(raw) || caps;
    if (ING_H.test(t)) return { k: 'ing', t };
    if (STEP_H.test(t)) return { k: 'step', t };
    if (END_H.test(t)) return { k: 'end', t };
    if ((marked || /^(?:for the \w+(?: \w+)?|to serve|to finish|for serving)$/i.test(t)) && /^(?:for (?:the )?|to serve|to finish|topping|filling|dough|sauce|dressing|glaze|frosting|icing|crust|marinade|garnish|base)/i.test(t) && t.split(' ').length <= 6) return { k: 'sub', t: t.replace(/^for (?:the )?/i, s => s[0].toUpperCase() + s.slice(1)) };
    if (/^#/.test(raw) || (marked && !/[.!?]$/.test(t) && t.split(' ').length <= 6 && !QTY.test(t))) return { k: 'other', t };
    return null;
  }
  const isIng = l => { const b = bare(l); if (!b || b.length > 110 || NUMBERED.test(l) && b.length > 40) return false; if (QTY.test(b) && !/[.!?]\s+[A-Z]/.test(b)) return true; return /^\s*[-*+•▢□☐]/.test(l) && b.length <= 60 && !VERB.test(b) && !/[.!?]$/.test(b); };
  const isStep = l => { const b = bare(l); if (!b) return false; if (NUMBERED.test(l)) return true; if (QTY.test(b) && b.length < 70) return false; return VERB.test(b) || b.length > 80 || (/[.!?]$/.test(b) && b.split(' ').length >= 6); };
  const sentences = t => t.replace(/([.!?])\s+(?=[A-Z0-9(“"])/g, '$1\u0001').split('\u0001').map(s => s.trim()).filter(Boolean);
  // a comma between pieces of a one-line list, not in "1,5" or "(chopped, peeled)"
  function commas(line) { const out = []; let cur = '', depth = 0; for (let i = 0; i < line.length; i++) { const c = line[i]; if (c === '(') depth++; if (c === ')') depth = Math.max(0, depth - 1); if ((c === ',' || c === ';') && !depth && !/\d/.test(line[i + 1] || '')) { out.push(cur); cur = ''; } else cur += c; } out.push(cur); return out.map(s => s.trim().replace(/^and\s+/i, '').replace(/\.$/, '')).filter(Boolean); }

  const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, ten: 10, twelve: 12 };
  const PEOPLE = /^(?:people|persons?|servings?|portions?|guests?|adults?|eaters?)$/i;
  // "Serves 4", "Makes 24 cookies", "Yield: 1 loaf (10 slices)" → { n, unit: '' | 'cookies' | 'loaf' }
  function yieldOf(lines) {
    for (const l of lines) {
      const m = /^(?:serves|servings?|yields?|makes|portions?|feeds)\s*:?\s*(?:about\s*)?(\d{1,3})(?:\s*(?:-|–|to)\s*\d{1,3})?\s*([a-z][a-z-]*(?: [a-z][a-z-]*)?)?/i.exec(bare(l));
      if (!m) continue;
      let unit = (m[2] || '').toLowerCase().replace(/ (?:of|each|in|with|and|about)\b.*$/, '').trim();
      if (PEOPLE.test(unit) || /^(?:x|as|to|a|an|the)$/.test(unit)) unit = '';
      return { n: +m[1], unit };
    }
    return null;
  }
  function parse(text) {
    let src = String(text || '').replace(/\r/g, '').replace(/\t/g, ' ');
    src = src.replace(/^([ \t]*)(\d{1,2})\uFE0F?\u20E3[ \t]*/gm, '$1$2. ')                                   // 1️⃣ Mix → 1. Mix
      .replace(/^([ \t]*(?:[-*+•][ \t]*)?)(?:[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}][\uFE0F\u200D]*)+[ \t]*/gmu, '$1');   // 🧈 100 g butter → 100 g butter
    // "Ingredients: a, b, c. Method: Do this." — headings inside a block go on their own lines
    src = src.replace(/(^|\n|[.!?]\s+)\s*(ingredients|method|directions|instructions|preparation|steps)\s*[:：]\s*(?=\S)/gi, (m, a, w) => a.replace(/\s+$/, '') + '\n' + w + ':\n');
    const lines = src.split('\n');
    let title = '', serves = null, unit = '';
    const y = yieldOf(lines);
    if (y) { serves = y.n; unit = y.unit; } else if (KP) serves = KP.findServings(src);
    const ings = [], steps = [], sec = [];
    lines.forEach((l, i) => { const h = heading(l); if (h) sec.push({ i, k: h.k, t: h.t }); });
    const ingAt = sec.find(s => s.k === 'ing'), stepAt = sec.find(s => s.k === 'step');
    const first = sec.find(s => s.k === 'other' && (!ingAt || s.i < ingAt.i) && (!stepAt || s.i < stepAt.i));
    const endAt = from => { const n = sec.find(s => s.i > from && (s.k === 'end' || s.k === 'ing' || s.k === 'step')); return n ? n.i : lines.length; };
    const skip = l => !bare(l) || SERVES.test(bare(l)) || META.test(bare(l)) || /^[-=_*]{3,}$/.test(l.trim());
    if (first) title = first.t;
    else {
      const k = lines.findIndex(l => bare(l)), t = lines[k], nx = lines.slice(k + 1).find(l => bare(l)), h = nx && heading(nx);
      let b = t ? bare(t) : '';
      if (h && h.k === 'ing' && /^[^.!?]{2,60}\.$/.test(b)) b = b.slice(0, -1);                  // "Garlic pasta. Ingredients: …"
      if (t && b.length <= 70 && !isIng(t) && !NUMBERED.test(t) && !heading(t) && !SERVES.test(b) && !/[.!?]$/.test(b)) title = b;
    }
    title = title.replace(/^recipe\s*[:\-–]\s*/i, '').replace(/[\s\uFE0F\u200D]*(?:\p{Extended_Pictographic}[\uFE0F\u200D]*)+\s*$/u, '');            // 🍪 Cookies 🍪 → Cookies
    // "Pancakes for 4", "Chili (serves 6)": the number is the servings, the title goes without it
    const fs = /\s*(?:\(\s*(?:serves|for)\s+(\d{1,2}|[a-z]+)\s*(?:people|persons|servings)?\s*\)|[-–,]?\s+(?:for|serves)\s+(\d{1,2}|two|three|four|five|six|eight|ten|twelve)(?:\s+(?:people|persons|servings))?)\s*$/i.exec(title);
    if (fs) { const v = WORDS[(fs[1] || fs[2]).toLowerCase()] || +(fs[1] || fs[2]); if (v > 0) { title = title.slice(0, fs.index).trim(); if (!serves) { serves = v; unit = ''; } } }
    title = title.slice(0, 80);
    const addIng = l => { const h = heading(l); if (h && h.k === 'sub') { ings.push({ h: h.t }); return; } if (h || skip(l)) return; const b = bare(l); const parts = commas(b); if (parts.length >= 3 && parts.filter(p => QTY.test(p)).length >= 2 || parts.length >= 3 && !/\d/.test(b) && b.length < 120 && ingLines === 1) parts.forEach(p => ings.push({ t: p })); else ings.push({ t: b }); };
    let ingLines = 0;
    const takeSteps = list => {
      let cur = null;
      list.forEach((l, k) => {
        if (skip(l) && bare(l) || heading(l)) { cur = null; return; }
        const b = bare(l);
        if (!b) { cur = null; return; }
        const many = b.split(/\s(?=(?:step\s*)?\d{1,2}[.)]\s)/i);
        if (many.length > 1 && many.every(x => NUMBERED.test(x))) { many.forEach(x => steps.push(x.replace(NUMBERED, '').trim())); cur = null; return; }
        const num = NUMBERED.test(l) || NUMBERED.test(b), item = num || /^\s*[-*+•]/.test(l);
        const t = b.replace(NUMBERED, '').trim();
        if (!t) return;
        if (cur != null && !item && !/[.!?:)]$/.test(steps[cur])) steps[cur] += ' ' + t;
        else { steps.push(t); cur = steps.length - 1; }
      });
    };
    if (ingAt) {
      const end = stepAt && stepAt.i > ingAt.i ? stepAt.i : endAt(ingAt.i), part = lines.slice(ingAt.i + 1, end);
      ingLines = part.filter(l => bare(l) && !heading(l)).length;
      if (stepAt && stepAt.i > ingAt.i) part.forEach(addIng);
      else { const k = part.findIndex(l => isStep(l) && !isIng(l)); (k < 0 ? part : part.slice(0, k)).forEach(addIng); if (k >= 0) takeSteps(part.slice(k)); }
    }
    if (stepAt) {
      let end = endAt(stepAt.i);
      if (end < lines.length && heading(lines[end]).k === 'ing') {           // a second recipe in the note: its title is no step
        let k = end - 1; while (k > stepAt.i && !bare(lines[k])) k--;
        const b = bare(lines[k] || '');
        if (k > stepAt.i && b.length <= 60 && !/[.!?:]$/.test(b) && !NUMBERED.test(lines[k]) && !bare(lines[k - 1] || '')) end = k;
      }
      takeSteps(lines.slice(stepAt.i + 1, end));
      if (!ingAt) { const before = lines.slice(first ? first.i + 1 : 0, stepAt.i).filter(l => isIng(l)); ingLines = before.length; before.forEach(addIng); }
    }
    if (!ingAt && !stepAt) {                                 // no headings: ingredients first, then the steps
      const body = lines.slice(first ? first.i + 1 : lines.findIndex(l => bare(l)) + (title ? 1 : 0));
      const stop = sec.find(s => s.k === 'end'), all = stop ? body.slice(0, Math.max(0, stop.i - (lines.length - body.length))) : body;
      let k = all.findIndex(l => isStep(l) && !isIng(l));
      if (k < 0) k = all.length;
      const pre = all.slice(0, k).filter(l => isIng(l) || heading(l) && heading(l).k === 'sub' || bare(l).length <= 40 && !/[.!?]$/.test(bare(l)) && !heading(l) && !SERVES.test(bare(l)) && !META.test(bare(l)));
      ingLines = pre.length; pre.forEach(addIng);
      takeSteps(all.slice(k));
    }
    // one long paragraph: a sentence or two a page
    if (steps.length === 1 && (steps[0].length > 200 || steps[0].length > 110 && sentences(steps[0]).length >= 3)) {
      const s = sentences(steps.pop()); let acc = '';
      s.forEach(x => { if (acc && (acc.length >= 30 || (acc + " " + x).length > 120)) { steps.push(acc); acc = x; } else acc = acc ? acc + ' ' + x : x; });
      if (acc) steps.push(acc);
    }
    const clean2 = ings.filter(x => x.h || x.t.length > 1);
    while (clean2.length && clean2[clean2.length - 1].h) clean2.pop();
    if (unit && serves < 2) { serves = null; unit = ''; }                       // "1 loaf": the ×1 stepper
    const hasHead = !!ingAt, amounts = clean2.filter(x => x.t && AMT.test(x.t)).length;
    return { title: title || 'Recipe', serves: serves > 0 && serves <= 100 ? serves : null, unit: serves > 0 && serves <= 100 ? unit : '', ings: clean2, steps: steps.map(s => s.replace(/\s+/g, ' ').trim()).filter(s => s.length > 2).slice(0, 60), ok: clean2.filter(x => x.t).length >= 2 && steps.length >= 1 && (hasHead || amounts >= 2) };
  }

  // =========================================================================
  // Amounts: scaled and in the units wanted
  // =========================================================================
  const system = text => (KP ? (KP.unitSystem(text).to === 'metric' ? 'us' : 'metric') : 'us');     // the one the recipe is written in
  function amount(line, f, sys) {
    if (!KP) return line;
    let t = Math.abs(f - 1) > 1e-9 ? KP.scaleLine(line, f).text : line;
    if (sys) t = KP.convertText(both(t, sys), sys).text;
    if (sys) t = t.replace(/^(\s*[\d½¼¾⅓⅔ /.-]{1,8}\s*)\((\d[^()]{0,14})\)(?=\s*(?:cans?|tins?|jars?|packages?|packs?|bags?|boxes|box|cartons?)\b)/i, (m, n, x) => n + '(' + KP.convertText(x, sys).text + ')');   // "2 (14.5 oz) cans": the size too
    return t;
  }
  // "1 cup (120g) flour", "500g/1lb 2oz mince", "300ml/½ pint milk" give both: in the other units it is the amount
  // given in them, alone ("120g flour", "1lb 2oz mince"), not "235 ml (120g)" or "500g/455 g 57 g"
  function both(line, sys) {
    const q = KP.scanLine(line).filter(x => x.unit), a = q[0];
    if (!a || a.start > 2 || q.length < 2) return line;
    const sep = /^\s*(\(|\/)\s*$/.exec(line.slice(a.unit.end, q[1].start));
    if (!sep) return line;
    let k = 1; while (q[k + 1] && !line.slice(q[k].unit.end, q[k + 1].start).trim()) k++;      // "1lb 2oz": one amount
    let end = q[k].unit.end;
    if (sep[1] === '(') { const close = line.indexOf(')', end); if (close < 0 || line.slice(end, close).trim()) return line; end = close + 1; }
    const of = s => KP.unitSystem(s), A = of(line.slice(a.start, a.unit.end)), B = of(line.slice(q[1].start, q[k].unit.end));
    const is = (x, y) => (sys === 'metric' ? x.metric && y.us : x.us && y.metric), rest = line.slice(end);
    return is(B, A) ? line.slice(0, a.start) + line.slice(q[1].start, q[k].unit.end) + rest : is(A, B) ? line.slice(0, a.unit.end) + rest : line;
  }
  // where the amount ends, to set it apart: "1 1/2 cups" | flour
  function split(line) {
    if (!KP) return ['', line];
    const q = KP.scanLine(line).filter(x => !x.skip)[0];
    if (!q || q.start > 2) return ['', line];
    let end = q.unit ? q.unit.end : q.end;
    const m = /^\s*\([^)]{1,24}\)/.exec(line.slice(end)); if (m) end += m[0].length;     // "1 can (28 oz)"
    return [line.slice(0, end), line.slice(end)];
  }

  // =========================================================================
  // What a step needs: the ingredients it names
  // =========================================================================
  const STOP = new Set('a an the of and or to for with into in on large small medium big extra virgin fresh freshly finely roughly thinly coarsely chopped diced sliced minced grated crushed ground peeled seeded halved quartered cubed shredded softened melted beaten cold warm hot room temperature packed heaping level whole ripe boneless skinless unsalted salted plus more about divided optional taste needed dried frozen canned tinned can cans tin tins jar cloves clove pieces piece stalks stalk sprigs sprig leaves bunch handful pinch dash cup cups tbsp tsp tablespoon tablespoons teaspoon teaspoons g kg ml l oz lb lbs pound pounds gram grams ounce ounces litre liter stick sticks good quality store bought homemade lightly well your favorite such as like inch cm thick thin juiced zested drained rinsed trimmed'.split(' '));
  const GENERIC = new Set('oil sauce powder juice seeds seed paste stock broth water sugar flour leaves cheese vinegar milk cream butter pepper salt'.split(' '));
  const one = w => (w.length > 3 ? w.replace(/ies$/, 'y').replace(/(ch|sh|x|ss|o)es$/, '$1').replace(/([^su])s$/, '$1') : w);
  const words = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\([^)]*\)/g, ' ').replace(/[^a-z ]+/g, ' ').split(' ').filter(Boolean).map(one);
  // the names of an ingredient: "2 large onions, chopped" → ['onion']; "salt and pepper" → ['salt', 'pepper']
  function names(t) {
    const base = String(t).replace(/,.*$/, '').replace(/\bto taste\b.*$/i, '');
    return base.split(/\band\b|\bor\b|&|\//i).map(p => words(p).filter(w => !STOP.has(w) && w.length > 1)).filter(w => w.length).map(w => w.slice(-2));
  }
  // → indexes of ings (in the recipe) that the step names
  function needs(step, ings) {
    const sw = words(step), has = (a, i) => sw[i] === a[0] && (a.length < 2 || sw[i + 1] === a[1]);
    const heads = {}; ings.forEach(x => { if (x.t) names(x.t).forEach(n => { const h = n[n.length - 1]; heads[h] = (heads[h] || 0) + 1; }); });
    const out = [];
    ings.forEach((x, k) => {
      if (!x.t) return;
      const ok = names(x.t).some(n => { const h = n[n.length - 1]; if (n.length > 1 && sw.some((w, i) => has(n, i))) return true; return sw.includes(h) && (!GENERIC.has(h) || heads[h] === 1 || n.length === 1); });
      if (ok) out.push(k);
    });
    return out;
  }

  // =========================================================================
  // Times in a step: "simmer for 10–12 minutes", "1 hour 20 min", "half an hour" → [{ at, len, s, s2, name }]
  // =========================================================================
  const WORD = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, 'forty-five': 45, fifty: 50, sixty: 60, ninety: 90, few: 3, couple: 2 };
  const FR = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };
  const N = '(\\d+(?:[.,]\\d+)?(?:\\s?[½¼¾⅓⅔])?|\\d+\\s\\d/\\d|[½¼¾⅓⅔]|half an?|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty-five|forty|fifty|sixty|ninety|a few|a couple of)';
  const U = '(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?)';
  const TIME = new RegExp('(?:^|[^\\w-])(' + N + '(?:\\s*(?:-|–|—|to|or)\\s*' + N + ')?\\s*' + U + '(?:\\s*(?:and\\s*)?(?:(a half)|' + N + '\\s*(minutes?|mins?|m|seconds?|secs?)))?)(?![\\w-])', 'gi');
  const num = t => { t = String(t || '').toLowerCase().trim().replace(/^a (few|couple of)$/, '$1').replace(/ of$/, ''); if (/^half/.test(t)) return 0.5; if (WORD[t] != null) return WORD[t]; let m = /^(\d+)\s(\d)\/(\d)$/.exec(t); if (m) return +m[1] + m[2] / m[3]; m = /^(\d+(?:[.,]\d+)?)?\s?([½¼¾⅓⅔])?$/.exec(t); return m ? (m[1] ? +m[1].replace(',', '.') : 0) + (m[2] ? FR[m[2]] : 0) : NaN; };
  const sec = u => (/^h/i.test(u) ? 3600 : /^m/i.test(u) ? 60 : 1);
  const TVERB = /\b(bake|warm|roast|simmer|boil|cook|fry|saute|sauté|rest|chill|marinate|steam|grill|broil|toast|brown|sear|stir|whisk|knead|rise|proof|prove|soak|cool|freeze|blanch|poach|braise|stew|reduce|microwave|mix|beat|blend|heat|preheat|caramelize|caramelise|steep|brew|refrigerate|set|leave|wait|stand|sweat|soften|melt|crisp|char|smoke|dry|thicken|infuse|cure|ferment)\w*/gi;
  const HM = /(?:^|[^\w:])((\d{1,2})\s?(?:h|hrs?|hours?)\s?(\d{1,2})(?:\s?(?:m|mins?|minutes?)\b)?|(\d{1,2}):([0-5]\d)\s?(?:h|hrs?|hours?)\b)(?![\w:]|\s*(?:-|–|to)\s*\d)/gi;
  function times(step, no) {
    const out = [], pre = [];
    let m;
    HM.lastIndex = 0;
    while ((m = HM.exec(step))) { const whole = m[1], at = m.index + m[0].indexOf(whole), s = m[2] ? m[2] * 3600 + m[3] * 60 : m[4] * 3600 + m[5] * 60; if (s > 0 && s <= 86400 && (!m[3] || +m[3] < 60)) pre.push({ at, len: whole.length, text: whole, s }); }
    const masked = pre.reduce((t, x) => t.slice(0, x.at) + ' '.repeat(x.len) + t.slice(x.at + x.len), step);
    const found = pre.map(x => ({ m: null, x }));
    TIME.lastIndex = 0;
    while ((m = TIME.exec(masked))) found.push({ m });
    found.sort((a, b) => (a.x ? a.x.at : a.m.index) - (b.x ? b.x.at : b.m.index));
    for (const f of found) {
      if (f.x) { out.push(Object.assign(f.x, { s2: null, name: nameAt(step, f.x.at, no) })); continue; }
      m = f.m;
      const whole = m[1], at = m.index + m[0].indexOf(whole), u = m[4];
      if (/^(h|m)$/i.test(u) && !/\d\s?[hm]$/i.test(whole.split(/\s*(?:and)\s*/)[0].replace(/\s+$/, ''))) continue;   // "a m" is no time
      let s = num(m[2]) * sec(u), s2 = m[3] ? num(m[3]) * sec(u) : null;
      if (m[5]) { s += 1800 * (sec(u) === 3600 ? 1 : 0); if (s2) s2 += 1800; }
      else if (m[6]) { const extra = num(m[6]) * sec(m[7]); s += extra; if (s2) s2 += extra; }
      if (!(s > 0) || s > 86400 || (s2 != null && !(s2 > s))) { if (!(s > 0) || s > 86400) continue; s2 = null; }
      out.push({ at, len: whole.length, text: whole, s: Math.round(s), s2: s2 && Math.round(s2), name: nameAt(step, at, no) });
    }
    return out;
  }
  // a timer's name: the verb before it, in its sentence
  function nameAt(step, at, no) {
    const head = step.slice(0, at), cut = Math.max(head.lastIndexOf('. '), head.lastIndexOf('; '), head.lastIndexOf('! ')), part = head.slice(cut + 1);
    let name = '', v;
    TVERB.lastIndex = 0;
    while ((v = TVERB.exec(part))) name = v[1];
    if (!name) { TVERB.lastIndex = 0; v = TVERB.exec(step.slice(at)); if (v && v.index < 40) name = v[1]; }
    name = name ? name.charAt(0).toUpperCase() + name.slice(1).toLowerCase() : 'Step ' + ((no || 0) + 1);
    return /^(Set|Leave|Wait|Stand)$/.test(name) ? 'Rest' : name;
  }
  // 600 → '10 min', 4800 → '1 h 20', 45 → '45 s'
  const span = s => (s < 120 && s % 60 ? Math.round(s) + ' s' : s < 3600 ? Math.round(s / 60) + ' min' : Math.floor(s / 3600) + ' h' + (Math.round(s % 3600 / 60) ? ' ' + Math.round(s % 3600 / 60) : ''));

  // =========================================================================
  // Timers: { id, n: name, end: ms, len: ms, p: ms left while paused, r: recipe, st: step }
  // =========================================================================
  const left = (t, now) => (t.p ? t.p : t.end - now);
  function timersClean(list, now) {
    return (Array.isArray(list) ? list : []).filter(t => t && t.id && isFinite(t.end) && t.len > 0).map(t => ({ id: String(t.id), n: String(t.n || 'Timer').slice(0, 40), end: +t.end, len: +t.len, p: t.p > 0 ? +t.p : 0, r: String(t.r || ''), st: t.st | 0, k: t.k | 0, rung: t.rung ? 1 : 0 }))
      .filter(t => t.p || t.end > now - 6 * 3600e3).slice(0, 12);
  }

  // =========================================================================
  // The collection, the same on all devices: { recipes: [{ id, u, o, t: title, x: text, c: last cooked }], gone }
  // =========================================================================
  const idOf = text => 'r' + K.hash(String(text).replace(/\s+/g, ' ').trim().toLowerCase()).toString(36);
  function clean(raw) {
    const seen = {};
    const recipes = (Array.isArray(raw.recipes) ? raw.recipes : []).filter(r => r && typeof r.x === 'string' && r.x.trim()).map(r => { const x = r.x.slice(0, 8000); return { id: idOf(x), u: +r.u || 0, o: +r.o || 0, t: (typeof r.t === 'string' && r.t.trim() ? r.t : parse(x).title).slice(0, 80), x, c: +r.c || 0 }; })
      .filter(r => { const was = seen[r.id]; if (was && was.u >= r.u) return false; if (was) was.dead = 1; seen[r.id] = r; return true; }).filter(r => !r.dead)
      .sort((a, b) => b.c - a.c || b.u - a.u || (a.id < b.id ? -1 : 1)).slice(0, 25);
    let size = 0;                                            // the synced blob ends at about 190 KB: the oldest go first
    while (recipes.length > 1 && (size = recipes.reduce((n, r) => n + JSON.stringify(r).length, 0)) > BUDGET) recipes.pop();
    const gone = {};
    Object.keys(raw.gone || {}).forEach(k => { if (+raw.gone[k] > 0) gone[k] = +raw.gone[k]; });
    return { recipes, gone };
  }
  const BUDGET = 150000;
  function merge(a, b) { const m = K.mergeRows(a.recipes, b.recipes, a.gone, b.gone); return { recipes: m.rows, gone: m.gone }; }
  // the same recipe, edited: the same title and most of the same ingredients
  const heads = r => new Set([].concat(...r.ings.filter(x => x.t).map(x => names(x.t).map(n => n.join(' ')))));
  // (two "Pancakes" share flour, milk and eggs: their lines are what tells them apart)
  const flat = t => String(t).toLowerCase().replace(/[^a-z0-9½¼¾⅓⅔⅛]+/g, ' ').trim();
  const share = (a, b) => { const B = new Set(b.map(flat)); let n = 0; new Set(a.map(flat)).forEach(x => { if (B.has(x)) n++; }); return n / Math.max(a.length, b.length, 1); };
  function alike(a, b) {
    if (a.title.trim().toLowerCase() !== b.title.trim().toLowerCase()) return false;
    const A = heads(a), B = heads(b); let both = 0;
    A.forEach(h => { if (B.has(h)) both++; });
    const la = a.ings.filter(x => x.t).map(x => x.t), lb = b.ings.filter(x => x.t).map(x => x.t);
    return share(la.concat(a.steps), lb.concat(b.steps)) >= 0.5 || both >= 0.8 * Math.max(A.size, B.size, 1) && share(a.steps, b.steps) >= 0.5;
  }
  // what is kept of a text: a pasted web page longer than 8,000 characters (a long story before the recipe)
  // is kept as the recipe alone, written plainly, or its steps would be cut off
  function prep(text) {
    text = String(text || '');
    if (text.length <= 8000) return text;
    const r = parse(text.slice(0, 40000));
    if (!r.ok) return text.slice(0, 8000);
    return ('# ' + r.title + '\n' + (r.serves ? 'Serves ' + r.serves + (r.unit ? ' ' + r.unit : '') + '\n' : '') + '\n## Ingredients\n' + r.ings.map(x => (x.h ? '**' + x.h + ':**' : '- ' + x.t)).join('\n') +
      '\n\n## Method\n' + r.steps.map((x, i) => (i + 1) + '. ' + x).join('\n')).slice(0, 8000);
  }
  // → { rec, was: the id of the older version it replaced, or '' }
  function keep(state, text, t) {
    text = prep(text);
    const id = idOf(text), r = parse(text), same = state.recipes.find(x => x.id === id);
    if (same) { same.c = t; same.u = Math.max(t, same.u + 1); return { rec: same, was: '' }; }
    const old = state.recipes.find(x => alike(parse(x.x), r));
    if (old) { state.recipes = state.recipes.filter(x => x !== old); state.gone[old.id] = t; }
    const x = { id, u: t, o: 0, t: r.title, x: text, c: t };
    delete state.gone[id];
    state.recipes.unshift(x);
    if (state.recipes.length > 25) state.recipes.sort((p, q) => q.c - p.c).slice(25).forEach(y => { state.recipes = state.recipes.filter(z => z !== y); state.gone[y.id] = t; });
    const size = () => state.recipes.reduce((n, y) => n + JSON.stringify(y).length, 0);
    while (state.recipes.length > 1 && size() > BUDGET) { const y = state.recipes.filter(z => z !== x).sort((p, q) => p.c - q.c)[0]; state.recipes = state.recipes.filter(z => z !== y); state.gone[y.id] = t; }
    return { rec: x, was: old ? old.id : '' };
  }

  const SAMPLE = `# Weeknight Tomato Soup
Serves 4

## Ingredients
- 2 tbsp olive oil
- 1 large onion, chopped
- 3 cloves garlic, minced
- 1 can (28 oz) whole tomatoes
- 2 cups vegetable stock
- 1 tsp sugar
- 1/2 cup heavy cream
- Salt and pepper
- Fresh basil, to serve

## Method
1. Heat the olive oil in a large pot over medium heat. Add the onion and cook for 8–10 minutes, until soft.
2. Stir in the garlic and cook for 1 minute.
3. Add the tomatoes, stock and sugar. Bring to a boil, then simmer for 20 minutes.
4. Blend until smooth, then stir in the cream.
5. Season with salt and pepper and warm through for 2 minutes.
6. Serve with torn basil.`;

  // for the eye: 1 1/2 → 1½ (the plain form stays in what is kept and sent)
  const VUL = { '1/2': '½', '1/3': '⅓', '2/3': '⅔', '1/4': '¼', '3/4': '¾', '1/8': '⅛', '3/8': '⅜', '5/8': '⅝', '7/8': '⅞' };
  const pretty = t => String(t).replace(/(^|[^\d/])(?:(\d+)[ \u00a0])?([1-7])\/([2348])(?![\d/])/g, (m, a, w, x, y) => { const v = VUL[x + '/' + y]; return v ? a + (w || '') + v : m; });
  const Model = { use, prep, pretty, alike, parse, amount, split, system, names, needs, times, span, left, timersClean, idOf, clean, merge, keep, SAMPLE };
  if (NODE) { module.exports = Model; return; }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('cookmode.css');
  const ID = 'cookmode';
  const pack = () => (KP ? Promise.resolve(KP) : Cade.part('kitchen-pack', '__cadeKitchen').then(p => { use(p); return p; }, () => null));
  const clock = ms => K.clock(Math.max(0, Math.ceil(ms / 1000) * 1000));

  function open() {
    const F = K.panel({
      id: ID, title: '🍳 Cook Mode', size: [440, 700], sound: true, cls: 'cm',
      head: [{ id: 'book', icon: 'book', title: 'Recipes', run: () => recipes() }],
      more: () => [
        { label: 'From the note', icon: 'file', run: () => fromNote(true) },
        { label: 'Paste a recipe', icon: 'copy', run: () => paste('') },
        { label: 'Edit this recipe', icon: 'edit', off: !R, run: () => paste(R.src, R.id) },
        { label: 'Start over', icon: 'restart', off: !R || !(pos().chk.length || pos().step), run: () => { const p = pos(), was = JSON.stringify(p); p.chk = []; p.step = 0; p.tab = 'ing'; savePos(); draw(); F.snack('Started over', 'Undo', () => { Object.assign(pos(), JSON.parse(was)); savePos(); draw(); }); } },
        '-',
        { label: 'Timer alarm', icon: 'bell', on: !!P.alarm, run: () => { P.set('alarm', P.alarm ? 0 : 1); if (P.alarm) K.sound('ring'); } },
        { label: 'Keep the screen on', icon: 'sun', on: !!P.awake, run: () => { P.set('awake', P.awake ? 0 : 1); F.awake(!!P.awake); } }],
      help: `<p>Open a note with a recipe, or paste one. Any form works: headings or none, numbered steps or a block of text.</p>
        <p><b>Ingredients</b>: tap one when it is ready. − and + change the servings, every amount follows.</p>
        <p><b>Steps</b>: tap the right half (or swipe) for the next step, the left half to go back. A time in the text starts a timer; it rings even when Cook Mode is minimized.</p>
        <p><kbd>←</kbd> <kbd>→</kbd> steps &nbsp; <kbd>I</kbd> ingredients &nbsp; <kbd>T</kbd> timer &nbsp; <kbd>+</kbd> <kbd>−</kbd> servings</p>`,
      helpTitle: 'How it works',
      keys, layout: () => fit(), back: () => { if (R && pos().tab === 'steps') { tab('ing'); return true; } return false; },
      close: () => { if (live().some(t => !t.rung)) K.toast(K.plural(live().filter(t => !t.rung).length, 'timer') + ' kept: open Cook Mode to hear them', 'info', 2600); }
    });
    if (!F) return;
    const P = K.prefs(ID, { cur: '', pos: {}, timers: [], alarm: 1, awake: 1 });
    if (!P.pos || typeof P.pos !== 'object' || Array.isArray(P.pos)) P.pos = {};
    const D = F.follow(K.data(ID, { clean, merge }), () => { if (!R) draw(); });
    let R = null;                                           // the recipe open: { id, src, r: parse(src), sys }
    let ringT = 0;
    const now = () => Date.now();
    const pos = () => { const p = P.pos[R.id] = P.pos[R.id] || {}; if (!Array.isArray(p.chk)) p.chk = []; p.tab = p.tab === 'steps' ? 'steps' : 'ing'; p.step = K.clamp(p.step | 0, 0, Math.max(0, R.r.steps.length - 1)); if (!(p.sv > 0)) p.sv = R.r.serves || 1; if (p.sys !== 'us' && p.sys !== 'metric') p.sys = R.sys; return p; };
    const savePos = () => { const keys2 = Object.keys(P.pos); if (keys2.length > 12) keys2.slice(0, keys2.length - 12).forEach(k => { if (!R || k !== R.id) delete P.pos[k]; }); P.set('pos', P.pos); };
    const factor = () => (R.r.serves ? pos().sv / R.r.serves : pos().sv);
    const show = line => amount(line, factor(), pos().sys === R.sys ? null : pos().sys);
    const live = () => P.timers;

    // ---- which recipe
    // asked (pasted, picked, "From the note"): kept at once; only found in the open note: kept at the first thing done with it
    function openText(text, quiet, found) {
      text = prep(text);
      const r = parse(text);
      if (!r.ok) return false;
      R = { id: idOf(text), src: text, r, sys: system(text), kept: false };
      if (found && !P.pos[R.id]) { const old = D.state.recipes.find(x => alike(parse(x.x), r)); if (old && P.pos[old.id]) { P.pos[R.id] = JSON.parse(JSON.stringify(P.pos[old.id])); R.moved = true; } }   // an edited note: where it was
      if (!found) own();
      P.set('cur', R.id); pos(); savePos(); draw();
      if (!quiet) F.say(r.title);
      return true;
    }
    function own() {
      if (!R || R.kept) return;
      const k = keep(D.state, R.src, now()); D.save(); R.kept = true;
      if (k.was) { if (P.pos[k.was] && !R.moved) P.pos[R.id] = P.pos[k.was]; delete P.pos[k.was]; savePos(); }
    }
    function noteText() { const e = Cade.editor; if (!e) return ''; const s = e.state.selection.main; return s.empty || s.to - s.from < 40 ? e.state.doc.toString() : e.state.sliceDoc(s.from, s.to); }
    function fromNote(said) { const t = noteText().slice(0, 40000); if (openText(t, false, !said)) return true; if (said) F.flash('No recipe in this note', 1400); return false; }
    function recipes() {
      const list = D.state.recipes, sh = F.sheet({ title: 'Recipes', html: `${list.length ? `<div class="ck-list">${list.map(x => `<div class="cm-rec"><button class="ck-row" data-r="${K.esc(x.id)}"${R && R.id === x.id ? ' aria-current="true"' : ''}><span class="main"><b class="ck-cut">${K.esc(x.t)}</b><span class="sub">${x.c ? K.ago(Math.min(x.c, now())) : ''}</span></span></button><button class="ck-b bare sq" data-del="${K.esc(x.id)}" aria-label="Remove ${K.esc(x.t)}">${K.icon('x')}</button></div>`).join('')}</div>` : '<p class="ck-p">The recipes you cook are kept here.</p>'}`,
        buttons: [{ label: 'Paste', icon: 'copy', run: () => { F.later(() => paste(''), 0); } }, { label: 'From the note', icon: 'file', go: true, run: () => fromNote(true) }] });
      sh.body.addEventListener('click', e => {
        const d = e.target.closest('[data-del]'), b = e.target.closest('[data-r]');
        if (d) { const x = D.state.recipes.find(y => y.id === d.dataset.del); if (!x) { d.parentNode.remove(); return; } D.state.recipes = D.state.recipes.filter(y => y !== x); D.state.gone[x.id] = now(); D.save(); d.parentNode.remove(); if (R && R.id === x.id) { R = null; P.set('cur', ''); draw(); } F.snack(x.t + ' removed', 'Undo', () => { delete D.state.gone[x.id]; x.u = now(); if (!D.state.recipes.some(y => y.id === x.id)) D.state.recipes.push(x); D.save(); draw(); }); return; }
        if (b) { const x = D.state.recipes.find(y => y.id === b.dataset.r); sh.close(); if (x) openText(x.x); else draw(); }
      });
    }
    function paste(text, editing) {
      const sh = F.sheet({ title: editing ? 'Edit the recipe' : 'Paste a recipe', full: true, html: `<textarea class="ck-in cm-paste" placeholder="Paste or type a recipe: a title, the ingredients, the steps" aria-label="Recipe">${K.esc(text)}</textarea><div class="ck-btns"><button class="ck-b" data-x="clip">${K.icon('copy')}Paste</button><button class="ck-b" data-x="sample">Sample recipe</button></div><div class="cm-found"></div>`,
        buttons: [{ label: 'Cancel' }, { label: 'Cook this', go: true, run() {
          const t = prep(field.value); if (!parse(t).ok) return false;
          if (editing && editing !== idOf(t)) { const old = D.state.recipes.find(y => y.id === editing); if (old) { D.state.recipes = D.state.recipes.filter(y => y !== old); D.state.gone[old.id] = now(); if (P.pos[old.id]) { P.pos[idOf(t)] = P.pos[old.id]; delete P.pos[old.id]; } } }
          openText(t);
        } }] });
      const field = sh.q('textarea'), found = () => { const r = parse(field.value); sh.q('.cm-found').innerHTML = field.value.trim() ? (r.ok ? `<b>${K.esc(r.title)}</b> · ${K.plural(r.ings.filter(x => x.t).length, 'ingredient')} · ${K.plural(r.steps.length, 'step')}` : 'Needs at least two ingredients and a step.') : ''; sh.go.disabled = !r.ok; };
      field.addEventListener('input', found); found();
      sh.q('[data-x="clip"]').onclick = () => navigator.clipboard.readText().then(t => { field.value = t; found(); }, () => field.focus());
      sh.q('[data-x="sample"]').onclick = () => { field.value = SAMPLE; found(); };
      if (!F.touch) field.focus();
    }

    // ---- pages
    function draw() {
      F.qa('.cm-page').forEach(n => n.remove());
      const page = K.el('div', { class: 'cm-page' });
      F.root.prepend(page);
      if (!R) { empty(page); strip(); return; }
      const p = pos();
      page.classList.add(p.tab === 'steps' ? 'cm-steps' : 'cm-ings');
      page.innerHTML = `<div class="ck-seg tabs" role="tablist"><button role="tab" data-tab="ing" aria-checked="${p.tab === 'ing'}"><span>Ingredients</span></button><button role="tab" data-tab="steps" aria-checked="${p.tab === 'steps'}"><span>Steps</span></button></div><div class="cm-strip ck-chips line" hidden></div>`;
      page.querySelector('.tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) tab(b.dataset.tab); });
      if (p.tab === 'steps') stepsPage(page); else ingPage(page);
      strip(); F.awake(!!P.awake);
    }
    function tab(t) { const p = pos(); if (p.tab === t) return; if (t === 'steps') own(); p.tab = t; savePos(); draw(); F.play('flip'); }
    function empty(page) {
      const list = D.state.recipes.slice(0, 6);
      page.innerHTML = `<div class="cm-strip ck-chips line" hidden></div><div class="ck-empty cm-none">${K.icon('pot')}<b>No recipe in this note</b><div class="cm-start"><button class="ck-b go" data-do="paste">${K.icon('copy')}Paste a recipe</button><button class="ck-b bare" data-do="sample">Try a sample: tomato soup</button></div></div>
        ${list.length ? `<div class="cm-before"><span class="ck-k">Cooked before</span><div class="ck-list">${list.map(x => `<button class="ck-row" data-r="${K.esc(x.id)}"><span class="main"><b class="ck-cut">${K.esc(x.t)}</b><span class="sub">${x.c ? K.ago(Math.min(x.c, now())) : ''}</span></span>${K.icon('next')}</button>`).join('')}</div></div>` : ''}`;
      page.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.r) { const x = D.state.recipes.find(y => y.id === b.dataset.r); if (x) openText(x.x); else draw(); } else if (b.dataset.do === 'paste') paste(''); else if (b.dataset.do === 'sample') openText(SAMPLE); });
    }

    function ingPage(page) {
      const p = pos(), r = R.r, sv = R.r.serves;
      const u = R.r.unit, amountOf = v => (u ? v + ' ' + (v === 1 ? (KP ? KP.singularize(u) : u) : (KP ? KP.pluralize(KP.singularize(u)) : u)) : K.plural(v, 'serving'));
      const fr = v => { const w = Math.floor(v), f = v - w; return (w || '') + (f ? (w ? ' ' : '') + '½' : '') || '0'; };
      page.insertAdjacentHTML('beforeend', `<div class="cm-head"><h2 class="cm-title">${K.esc(r.title)}</h2>
        <div class="cm-ctl"><div class="cm-serves"></div><div class="cm-sys"></div></div></div>
        <div class="ck-scroll"><div class="ck-list cm-ilist">${r.ings.map((x, i) => x.h ? `<h3 class="ck-k">${K.esc(x.h)}</h3>` : (() => { const t = show(x.t), sp = split(t).map(pretty); return `<button class="cm-ing" data-i="${i}" aria-pressed="${p.chk.includes(i)}"><i class="cm-box">${K.icon('check')}</i><span>${sp[0] ? `<b>${K.esc(sp[0])}</b>` : ''}${K.esc(sp[1])}</span></button>`; })()).join('')}</div></div>
        <div class="ck-bar"><button class="ck-tool" data-do="shop">${K.icon('cart')}Add to Grocery List</button><button class="ck-tool go" data-do="cook">${K.icon('play')}${p.step ? 'Back to step ' + (p.step + 1) : 'Start cooking'}</button></div>`);
      const st = K.stepper({ value: p.sv, min: sv ? 1 : 0.5, max: sv ? 60 : 8, step: sv ? 1 : 0.5, label: sv ? 'Servings' : 'Amount', show: v => (sv ? amountOf(v) : '×' + fr(v)), onChange: v => { own(); pos().sv = v; savePos(); const sc = F.q('.ck-scroll').scrollTop; draw(); F.q('.ck-scroll').scrollTop = sc; F.say(sv ? amountOf(v) : 'Times ' + v); } });
      page.querySelector('.cm-serves').append(st);
      page.querySelector('.cm-sys').append(K.seg({ label: 'Units', value: p.sys, options: [['us', 'US'], ['metric', 'Metric']], onChange: v => { own(); pos().sys = v; savePos(); const sc = F.q('.ck-scroll').scrollTop; draw(); F.q('.ck-scroll').scrollTop = sc; } }));
      page.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.i != null) { own(); const i = +b.dataset.i, c = pos().chk, on = !c.includes(i); if (on) c.push(i); else c.splice(c.indexOf(i), 1); savePos(); b.setAttribute('aria-pressed', on); F.buzz(6); F.play(on ? 'tick' : 'tock'); F.coach.done(); if (on && r.ings.filter(x => x.t).length === c.length) F.flash('All ready', 900); }
        else if (b.dataset.do === 'cook') tab('steps');
        else if (b.dataset.do === 'shop') shop();
      });
      F.coach('Tap an ingredient when it is ready', 'ing');
    }

    function stepsPage(page) {
      const p = pos(), n = R.r.steps.length;
      page.insertAdjacentHTML('beforeend', `<div class="cm-prog" aria-hidden="true">${R.r.steps.map((s, i) => `<i${i < p.step ? ' class="done"' : i === p.step ? ' class="on"' : ''}></i>`).join('')}</div>
        <div class="cm-stage ck-hold"><div class="cm-card"><div class="cm-text" aria-live="polite"></div><div class="cm-need"></div></div></div>
        <div class="ck-bar"><button class="ck-tool" data-do="prev" aria-label="Previous step"${p.step ? '' : ' disabled'}>${K.icon('prev')}Back</button><b class="cm-of"></b><button class="ck-tool${p.step === n - 1 ? ' go' : ''}" data-do="next" aria-label="${p.step === n - 1 ? 'Done' : 'Next step'}">${p.step === n - 1 ? K.icon('check') + 'Done' : K.icon('next') + 'Next'}</button></div>`);
      const stage = page.querySelector('.cm-stage'), card = page.querySelector('.cm-card');
      let swiped = 0;
      // the stage holds the pointer, so its clicks come here from the drag (and the click that follows is let go)
      const act = b => { if (b.dataset.t != null) timerFor(+b.dataset.t); else if (b.dataset.do === 'prev') go(-1); else if (b.dataset.do === 'next') go(1); };
      page.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || Date.now() - swiped < 500) return; act(b); });
      F.off(K.drag(stage, {
        down: (pp, e) => { pp.btn = e.target.closest('button'); },     // also on a time: a swipe from there still turns the page
        move(pp) { if (!pp.moved || Math.abs(pp.dx) < Math.abs(pp.dy)) return; card.style.transition = 'none'; card.style.transform = `translateX(${pp.dx * 0.6}px)`; card.style.opacity = 1 - Math.min(0.5, Math.abs(pp.dx) / 500); },
        up(pp) {
          card.style.transition = ''; card.style.transform = ''; card.style.opacity = '';
          if (!pp.moved) { if (pp.btn) { swiped = Date.now(); act(pp.btn); return; } go(pp.x < stage.clientWidth / 2 ? -1 : 1, true); return; }      // a tap on a time: its own click
          if (Math.abs(pp.dx) > 50 && Math.abs(pp.dx) > Math.abs(pp.dy)) { swiped = Date.now(); go(pp.dx < 0 ? 1 : -1, true); }
        }
      }));
      fillStep();
      if (!p.step) F.coach('Tap the right half for the next step', 'steps');
    }
    function fillStep(dir) {
      const p = pos(), s = R.r.steps[p.step], n = R.r.steps.length, ts = times(s, p.step);
      let html = '', last = 0;
      ts.forEach((t, k) => { html += K.esc(pretty(s.slice(last, t.at))) + `<button class="cm-time" data-t="${k}" aria-label="Start a timer: ${K.esc(t.name)}, ${span(t.s)}">${K.icon('timer')}${K.esc(t.text)}</button>`; last = t.at + t.len; });
      html += K.esc(pretty(s.slice(last)));
      const text = F.q('.cm-text'); if (!text) return;
      text.innerHTML = html;
      const need = needs(s, R.r.ings);
      F.q('.cm-need').innerHTML = need.length ? `<span class="ck-k">For this step</span><ul>${need.map(i => { const sp = split(show(R.r.ings[i].t)).map(pretty); return `<li>${sp[0] ? `<b>${K.esc(sp[0].trim())}</b> ` : ''}${K.esc(sp[1].replace(/,.*$/, '').trim())}</li>`; }).join('')}</ul>` : '';
      F.q('.cm-of').textContent = (p.step + 1) + ' of ' + n;
      F.qa('.cm-prog i').forEach((d, i) => { d.className = i < p.step ? 'done' : i === p.step ? 'on' : ''; });
      const card = F.q('.cm-card');
      if (dir && !K.still()) { card.classList.remove('in-l', 'in-r'); void card.offsetWidth; card.classList.add(dir > 0 ? 'in-r' : 'in-l'); }
      fit(); marks();
      F.say('Step ' + (p.step + 1) + ' of ' + n + '. ' + s);
    }
    // the largest type in which the step fits
    function fit() {
      const text = F.q('.cm-text'), card = F.q('.cm-card'), stage = F.q('.cm-stage');
      if (!text || !stage || !stage.clientHeight) return;
      const wide = F.root.classList.contains('ck-wide'), room = stage.clientHeight - 30 - (wide ? 0 : F.q('.cm-need').offsetHeight + 18);
      let lo = 17, hi = F.w > 520 ? 40 : 34;
      text.style.fontSize = hi + 'px';
      if (text.scrollHeight > room) { while (hi - lo > 1) { const m = (lo + hi) >> 1; text.style.fontSize = m + 'px'; if (text.scrollHeight > room) hi = m; else lo = m; } text.style.fontSize = lo + 'px'; }
      card.classList.toggle('long', text.scrollHeight > room);
    }
    function go(d, tapped) {
      const p = pos(), n = R.r.steps.length;
      if (p.step + d >= n) { finish(); return; }
      if (p.step + d < 0) { if (tapped) F.flash('The first step', 700); return; }
      p.step += d; savePos(); F.play('card'); F.buzz(5); F.coach.done();
      const bar = F.q('.cm-steps .ck-bar');
      bar.querySelector('[data-do="prev"]').disabled = !p.step;
      const nx = bar.querySelector('[data-do="next"]'), lastOne = p.step === n - 1; nx.className = 'ck-tool' + (lastOne ? ' go' : ''); nx.innerHTML = lastOne ? K.icon('check') + 'Done' : K.icon('next') + 'Next'; nx.setAttribute('aria-label', lastOne ? 'Done' : 'Next step');
      fillStep(d);
    }
    function finish() {
      own();
      const x = D.state.recipes.find(y => y.id === R.id); if (x) { x.c = now(); x.u = Math.max(now(), x.u + 1); D.save(); }
      F.play('win');
      F.result({ title: 'Enjoy your meal', html: `<p class="ck-p">${K.esc(R.r.title)}</p>`, party: true, buttons: [{ label: 'Back to the steps' }, { label: 'Recipes', go: true, run: () => { const p = pos(); p.step = 0; p.tab = 'ing'; p.chk = []; savePos(); draw(); F.later(recipes, 0); } }] });
    }

    // ---- to the Grocery List
    function shop() {
      const list = R.r.ings.map((x, i) => (x.t ? { i, t: show(x.t) } : null)).filter(Boolean), on = list.map(x => !pos().chk.includes(x.i));
      const sh = F.sheet({ title: 'Add to Grocery List', html: `<div class="ck-list cm-pick">${list.map((x, k) => `<button class="cm-ing" data-k="${k}" aria-pressed="${on[k]}"><i class="cm-box">${K.icon('check')}</i><span>${K.esc(pretty(x.t))}</span></button>`).join('')}</div>`,
        buttons: [{ label: 'Cancel' }, { label: 'Add', go: true, run() {
          const pick = list.filter((x, k) => on[k]); if (!pick.length) return false;
          own();
          Cade.part('groceries', '__cadeGroceries').then(G => G.pack().then(() => G.addTo(pick.map(x => G.ingredient(x.t)).filter(Boolean)))).then(r => {
            if (!F.open) return;
            F.snack(K.plural(r.added.length + r.merged.length, 'thing') + ' on ' + r.list, 'Open', () => Cade.runCommand('Grocery List'));
          }, () => F.flash('The Grocery List could not be opened', 1600));
        } }] });
      const label2 = () => { const k = on.filter(Boolean).length; sh.go.querySelector('span').textContent = k ? 'Add ' + k : 'Add'; sh.go.disabled = !k; };
      sh.body.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; const k = +b.dataset.k; on[k] = !on[k]; b.setAttribute('aria-pressed', on[k]); label2(); });
      label2();
    }

    // ---- timers: started from a time in a step; a strip that is always there
    function timerFor(k) {
      own();
      const p = pos(), t = times(R.r.steps[p.step], p.step)[k]; if (!t) return;
      const was = live().find(x => x.r === R.id && x.st === p.step && x.k === k);
      if (was) { timerSheet(was.id); return; }
      K.audio();                                              // iOS lets sound start only from a tap
      const x = { id: K.uid(), n: t.name, end: now() + t.s * 1000, len: t.s * 1000, p: 0, r: R.id, st: p.step, k };
      P.timers.push(x); P.set('timers', P.timers); F.buzz(10); F.play('go');
      F.flash(t.name + ' · ' + span(t.s), 1100); strip(); marks();
    }
    function timerSheet(id) {
      const t = live().find(x => x.id === id); if (!t) return;
      if (t.rung) { stopTimer(id); return; }
      const sh = F.sheet({ title: t.n, cls: 'cm-tsheet', html: `<div class="cm-big" data-left></div><div class="ck-btns"><button class="ck-b" data-x="-60">−1 min</button><button class="ck-b" data-x="60">+1 min</button><button class="ck-b" data-x="300">+5 min</button></div>`,
        buttons: [{ label: 'Stop', no: true, run: () => stopTimer(id) }, { label: t.p ? 'Go on' : 'Pause', go: true, run: () => { const x = live().find(y => y.id === id); if (!x) return; if (x.p) { x.end = now() + x.p; x.p = 0; } else x.p = Math.max(1000, x.end - now()); P.set('timers', P.timers); strip(); } }], live: true });
      const paint = () => { const x = live().find(y => y.id === id); if (!x || !sh.open) return; sh.q('[data-left]').textContent = clock(left(x, now())); };
      sh.body.addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (!b) return; const x = live().find(y => y.id === id); if (!x) return; const d = +b.dataset.x * 1000; if (x.p) x.p = Math.max(1000, x.p + d); else x.end = Math.max(now() + 1000, x.end + d); x.len = Math.max(x.len, left(x, now())); P.set('timers', P.timers); paint(); strip(); });
      paint(); sh.tick = paint; sheetTick = paint;
    }
    let sheetTick = null, ticker = 0;
    function stopTimer(id) { const t = live().find(x => x.id === id); P.timers = P.timers.filter(x => x.id !== id); P.set('timers', P.timers); strip(); marks(); if (t && !t.rung) F.snack(t.n + ' stopped', 'Undo', () => { P.timers.push(t); P.set('timers', P.timers); strip(); marks(); }); }
    function strip() {
      const box = F.q('.cm-strip'), list = live();
      if (list.length && !ticker) ticker = F.every(tick, 250);
      if (!list.length && ticker) { F.stop(ticker); ticker = 0; }
      if (!box) return;
      box.hidden = !list.length;
      const t0 = now();
      box.innerHTML = list.map(t => { const l = left(t, t0); return `<button class="cm-tm${t.rung ? ' ring' : ''}${t.p ? ' paused' : ''}" data-tm="${t.id}" aria-label="${K.esc(t.n)}: ${t.rung ? 'done, tap to stop' : clock(l) + ' left'}"><i style="--k:${t.rung ? 1 : K.clamp(1 - l / t.len, 0, 1)}"></i><b>${K.esc(t.n)}</b><span>${t.rung ? 'Done' : clock(l)}</span>${t.rung ? K.icon('x') : ''}</button>`; }).join('');
      if (!box.dataset.on) { box.dataset.on = 1; box.addEventListener('click', e => { const b = e.target.closest('[data-tm]'); if (b) timerSheet(b.dataset.tm); }); }
    }
    // the time buttons of the step show their running timer
    function marks() { if (!R) return; const p = pos(); F.qa('.cm-time').forEach(b => { const t = live().find(x => x.r === R.id && x.st === p.step && x.k === +b.dataset.t); b.classList.toggle('on', !!t); }); }
    function tick() {
      const t0 = now(); let changed = false;
      live().forEach(t => { if (!t.p && !t.rung && t.end <= t0) { t.rung = 1; changed = true; ring(t, t0 - t.end > 5000); } });
      if (changed) { P.set('timers', P.timers); strip(); } else F.qa('.cm-tm').forEach(b => { const t = live().find(x => x.id === b.dataset.tm); if (!t || t.rung) return; const l = left(t, t0); b.querySelector('span').textContent = clock(l); b.querySelector('i').style.setProperty('--k', K.clamp(1 - l / t.len, 0, 1)); });
      if (sheetTick) sheetTick();
      if (F.min && F.panel.__dockChip) F.panel.__dockChip.textContent = dockLabel();
      const ringing = live().some(t => t.rung);
      if (ringing && !ringT) { ringT = F.every(() => { if (!live().some(t => t.rung)) { F.stop(ringT); ringT = 0; return; } if (!live().some(t => t.rung && now() - t.end < 120000)) return; if (P.alarm) K.sound('ring', { loud: 1.4 }); F.buzz(200); }, 2600); }
    }
    function ring(t, late) {
      if (P.alarm) K.sound('ring', { loud: 1.4 });
      F.buzz(300);
      K.toast(t.n + (late ? ' finished ' + K.ago(t.end) : ' is done'), 'success');
      F.say(t.n + ' is done');
      F.later(() => { const x = live().find(y => y.id === t.id); if (x && x.rung && now() - x.end > 120000) { P.timers = P.timers.filter(y => y !== x); P.set('timers', P.timers); strip(); } }, 125000);
    }
    const dockLabel = () => { const l = live(); if (!l.length) return '🍳 Cook Mode'; if (l.some(t => t.rung)) return '🔔 ' + l.find(t => t.rung).n + ' done'; const t = l.slice().sort((a, b) => left(a, now()) - left(b, now()))[0]; return '🍳 ' + t.n + ' ' + clock(left(t, now())); };
    F.panel.__cadeMinTo = 'footer'; F.panel.__cadeMinLabel = dockLabel;

    function keys(k) {
      if (!R) { if (k === 'p') { paste(''); return true; } return false; }
      const p = pos();
      if (k === 'i') { tab('ing'); return true; }
      if (k === 's') { tab('steps'); return true; }
      if (p.tab === 'steps') {
        if (k === 'ArrowRight' || k === ' ' || k === 'Enter' || k === 'ArrowDown') { go(1); return true; }
        if (k === 'ArrowLeft' || k === 'ArrowUp') { go(-1); return true; }
        if (k === 't') { if (F.q('.cm-time')) timerFor(0); return true; }
      } else {
        if (k === '+' || k === '=' || k === '-') { const s = F.q('.ck-stepper button:' + (k === '-' ? 'first-child' : 'last-child')); if (s && !s.disabled) s.click(); return true; }
        if (k === 'u') { const b = F.q('.cm-sys [aria-checked="false"]'); if (b) b.click(); return true; }
        if (k === 'Enter') { tab('steps'); return true; }
      }
      return false;
    }
    F.peek = () => ({ R: R && { id: R.id, title: R.r.title, serves: R.r.serves, ings: R.r.ings.length, steps: R.r.steps.length }, pos: R && pos(), timers: live().map(t => ({ n: t.n, left: left(t, now()), rung: t.rung, p: t.p })), recipes: D.state.recipes.map(x => x.t), font: F.q('.cm-text') && parseFloat(F.q('.cm-text').style.fontSize) });

    // ---- start: the note's recipe, else the one cooked last, else a first step
    P.timers = timersClean(P.timers, now());
    pack().then(() => {
      if (!F.open) return;
      if (!fromNote(false)) { const x = D.state.recipes.find(y => y.id === P.cur); if (x) openText(x.x, true); else draw(); }
      if (live().length) { strip(); tick(); }
    });
  }

  Cade.registerWidget({
    name: 'Cook Mode',
    description: 'A recipe in large type for the kitchen: ingredients that scale, one step at a time, timers from the text',
    icon: '🍳',
    tags: 'recipe,cook,kitchen,timer,cooking,steps,ingredients,servings,scale,baking,meal,food',
    open
  });
})();
