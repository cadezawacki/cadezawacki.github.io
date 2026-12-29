/* Cook Mode without a page — run with: node txt/widgets/cookmode/cookmode.test.js
 * The parser on many very different recipes (headings or none, numbered or not, one block,
 * website pastes, checklists), scaling and units, what a step needs, times in the text,
 * timers kept across closing, and the collection on two devices. */
'use strict';
const assert = require('assert');
const K = require('../../core/widget-kit.js');
const C = require('./cookmode.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const P = t => { const r = C.parse(t); return { title: r.title, serves: r.serves, ok: r.ok, ings: r.ings.map(x => (x.h ? '# ' + x.h : x.t)), steps: r.steps }; };

const RECIPES = {
  markdown: [C.SAMPLE, { title: 'Weeknight Tomato Soup', serves: 4, ings: 9, steps: 6, first: '2 tbsp olive oil', step: 'Stir in the garlic and cook for 1 minute.' }],
  oneBlock: ['Pancakes\nIngredients: 1 cup flour, 2 eggs, 1 cup milk, 1 tbsp sugar, pinch of salt. Method: Whisk everything together until smooth. Heat a pan over medium heat. Pour in 1/4 cup batter and cook for 2 minutes per side. Serve warm with syrup.',
    { title: 'Pancakes', ings: 5, steps: 3, first: '1 cup flour', last: 'pinch of salt', step: 'Heat a pan over medium heat. Pour in 1/4 cup batter and cook for 2 minutes per side.' }],
  noHeadings: ['Guacamole\n\n3 ripe avocados\n1 lime\n1/2 red onion, finely diced\nhandful cilantro\nsalt\n\nMash the avocados in a bowl. Squeeze in the lime juice.\nStir in the onion and cilantro and season with salt.\nLet it rest for 10 minutes before serving.',
    { title: 'Guacamole', ings: 5, steps: 3, last: 'salt' }],
  allCaps: ['GREEK SALAD\nSERVES 2\n\nINGREDIENTS\n2 tomatoes, cut into wedges\n1 cucumber, sliced\n1/2 red onion\n100 g feta\nA handful of olives\nFOR THE DRESSING:\n3 tbsp olive oil\n1 tbsp red wine vinegar\n1 tsp dried oregano\n\nDIRECTIONS\nStep 1: Put the tomatoes, cucumber and onion in a bowl.\nStep 2: Whisk the oil, vinegar and oregano.\nStep 3: Pour the dressing over, top with feta and olives.',
    { title: 'Greek salad', serves: 2, ings: 8, steps: 3, sub: 'For the dressing', step: 'Whisk the oil, vinegar and oregano.' }],
  boldWrapped: ['**Chocolate Chip Cookies**\nMakes 24 cookies\n\n**Ingredients**\n• 225 g butter, softened\n• 200 g brown sugar\n• 2 eggs\n• 350 g flour\n• 1 tsp baking soda\n• 300 g chocolate chips\n\n**Instructions**\nPreheat the oven to 190°C. Cream the butter and sugar\nuntil light and fluffy, then beat in the eggs.\n\nFold in the flour and baking soda, then the chocolate\nchips.\n\nBake spoonfuls for 10 to 12 minutes until golden.',
    { title: 'Chocolate Chip Cookies', serves: 24, ings: 6, steps: 3, step: 'Fold in the flour and baking soda, then the chocolate chips.' }],
  website: ['Easy Chicken Fried Rice\nThis is the best fried rice you will ever make, and it is ready in no time at all.\nPrep Time: 10 mins\nCook Time: 15 mins\nServings: 4\n\nIngredients\n▢ 2 tbsp vegetable oil\n▢ 2 eggs, beaten\n▢ 1 lb chicken breast, diced\n▢ 3 cups cooked rice (day-old)\n▢ 1 cup frozen peas and carrots\n▢ 3 tbsp soy sauce\n▢ 2 green onions, sliced\n\nInstructions\nHeat 1 tablespoon of oil in a wok. Scramble the eggs, then set aside.\nAdd the remaining oil and the chicken; stir-fry for 5–6 minutes.\nAdd the rice, peas and carrots and soy sauce. Cook for 3 minutes, stirring.\nStir the eggs back in and top with green onions.\n\nNotes\nUse cold rice: fresh rice gets mushy.\nKeeps 3 days in the fridge.',
    { title: 'Easy Chicken Fried Rice', serves: 4, ings: 7, steps: 4, first: '2 tbsp vegetable oil', noStep: /fridge|mushy/ }],
  metricParen: ['Spaghetti aglio e olio\n\nWhat you\'ll need\n- 400 g spaghetti\n- 6 cloves garlic, thinly sliced\n- 120 ml olive oil\n- 1 tsp chili flakes\n- parsley\n\nHow to make it\n1) Cook the spaghetti in salted boiling water for 9 minutes.\n2) Meanwhile, warm the oil with the garlic over low heat until golden, about 4 minutes.\n3) Add the chili flakes, then toss with the drained pasta and parsley.',
    { title: 'Spaghetti aglio e olio', ings: 5, steps: 3, first: '400 g spaghetti' }],
  inlineSteps: ['# Boiled eggs\n## Ingredients\n- 4 eggs\n- water\n## Steps\n1. Bring the water to a boil. 2. Lower the eggs in and boil for 7 minutes. 3. Cool them in cold water for 2 minutes.',
    { title: 'Boiled eggs', ings: 2, steps: 3, step: 'Lower the eggs in and boil for 7 minutes.' }],
  bread: ['No-knead bread\nIngredients\n500 g bread flour\n1/4 tsp instant yeast\n10 g salt\n375 ml warm water\nMethod\nMix everything into a shaggy dough. Cover and let it rise overnight, 12 to 18 hours.\nShape the dough and let it rest for half an hour.\nPreheat the oven with a Dutch oven inside for 45 minutes.\nBake covered for 30 minutes, then uncovered for 15–20 minutes.\nCool for 1 hour 20 min before slicing.',
    { title: 'No-knead bread', ings: 4, steps: 5 }],
  checklist: ['### Banana bread\n- [ ] 3 ripe bananas\n- [ ] 75 g melted butter\n- [x] 150 g sugar\n- [ ] 1 egg\n- [ ] 190 g flour\n- [ ] 1 tsp baking soda\n### Steps\n- Mash the bananas and stir in the butter.\n- Mix in the sugar and egg, then the flour and soda.\n- Bake at 175°C for 60 minutes.',
    { title: 'Banana bread', ings: 6, steps: 3, first: '3 ripe bananas' }],
  noTitle: ['2 cups oats\n1 cup peanut butter\n1/2 cup honey\n1/2 cup chocolate chips\nMakes 12 bars\n\nStir everything together in a bowl until combined.\nPress into a lined pan and chill for 2 hours, then cut into bars.',
    { title: 'Recipe', serves: 12, ings: 4, steps: 2 }],
  story: ['# Grandma\'s Lemonade\n\nEvery summer my grandma made this on the porch. It was the best part of the summer, and now my kids love it too!\n\n## Ingredients\n* 1 cup sugar\n* 1 cup water (for the syrup)\n* 1 cup fresh lemon juice\n* 4 cups cold water\n\n## Directions\n1. Heat the sugar and 1 cup water until the sugar dissolves, about 3 minutes. Let it cool.\n2. Stir in the lemon juice and cold water.\n3. Chill for 30 minutes and serve over ice.',
    { title: 'Grandma\'s Lemonade', ings: 4, steps: 3, noStep: /grandma|porch/i }],
  stepWords: ['Overnight oats\n\nYou will need:\n½ cup rolled oats\n½ cup milk\n¼ cup Greek yogurt\n1 tbsp chia seeds\n1 tsp maple syrup\n\nInstructions:\n1. Combine everything in a jar and stir well.\n2. Cover and refrigerate for at least 4 hours.\n3. Top with fruit in the morning.',
    { title: 'Overnight oats', ings: 5, steps: 3, first: '½ cup rolled oats' }],
  subHeads: ['Tacos\n\nIngredients\nFor the filling\n1 lb ground beef\n1 tbsp taco seasoning\nTo serve\n8 tortillas\nshredded lettuce\nsalsa\n\nMethod\nBrown the beef in a pan for 6–8 minutes. Stir in the seasoning and 1/4 cup water and simmer for 5 minutes.\nWarm the tortillas and fill them.',
    { title: 'Tacos', ings: 5, steps: 2, sub: 'To serve' }]
};

test('the parser on ' + Object.keys(RECIPES).length + ' very different recipes', () => {
  Object.keys(RECIPES).forEach(k => {
    const [text, want] = RECIPES[k], r = P(text), real = r.ings.filter(x => !/^# /.test(x)), say = k + ': ' + JSON.stringify(r, null, 1);
    assert(r.ok, say);
    assert.equal(r.title, want.title, say);
    if ('serves' in want) assert.equal(r.serves, want.serves, say);
    assert.equal(real.length, want.ings, say);
    assert.equal(r.steps.length, want.steps, say);
    if (want.first) assert.equal(real[0], want.first, say);
    if (want.last) assert.equal(real[real.length - 1], want.last, say);
    if (want.step) assert(r.steps.includes(want.step), say);
    if (want.sub) assert(r.ings.includes('# ' + want.sub), say);
    if (want.noStep) assert(!r.steps.some(s => want.noStep.test(s)) && !r.ings.some(s => want.noStep.test(s)), say);
    r.steps.forEach(s => assert(!/^\s*(?:step\s*)?\d+[.):]/i.test(s), 'numbers are taken off: ' + s));
  });
});
test('not recipes: notes, lists, nothing', () => {
  ['', 'Meeting notes\n- call Sam\n- send the report', '# Ideas\nA story about a dragon who cooks.', 'milk\neggs\nbread', '1. Wake up\n2. Run for 30 minutes\n3. Shower'].forEach(t => assert(!C.parse(t).ok, t));
});
test('a bit of everything at random never breaks the parser', () => {
  const r = K.rng('cook-random'), bits = ['# Soup', 'Ingredients', '2 cups water', '- 1 onion', 'Method', '1. Boil for 5 minutes.', 'Serves 4', '**Notes**', 'Stir.', '', '   ', '▢ salt', 'Step 2: Bake for 1 hour.', 'INGREDIENTS:', 'a, b, c', ':::', '((((', '1/2'];
  for (let i = 0; i < 2000; i++) { const t = Array.from({ length: r.int(14) }, () => r.pick(bits)).join(r() < 0.8 ? '\n' : ' '); const x = C.parse(t); assert(typeof x.title === 'string' && Array.isArray(x.ings) && Array.isArray(x.steps)); x.steps.forEach(s => assert(s.trim())); x.ings.forEach(y => assert(y.t ? y.t.trim() : y.h)); }
});

test('servings scale every amount, in kitchen fractions; US ↔ metric', () => {
  assert.equal(C.amount('1/2 cup heavy cream', 1.5), '3/4 cup heavy cream');
  assert.equal(C.amount('2 tbsp olive oil', 0.5), '1 tbsp olive oil');
  assert.equal(C.amount('3 eggs', 2), '6 eggs');
  assert.equal(C.amount('200 g flour', 1, 'us'), '1 5/8 cups flour');
  assert.equal(C.amount('2 cups vegetable stock', 1, 'metric'), '475 ml vegetable stock');
  assert.equal(C.amount('Salt and pepper', 3), 'Salt and pepper');
  assert.equal(C.system(C.SAMPLE), 'us'); assert.equal(C.system(RECIPES.boldWrapped[0]), 'metric');
  assert.deepEqual(C.split('1 1/2 cups flour'), ['1 1/2 cups', ' flour']); assert.deepEqual(C.split('1 can (28 oz) whole tomatoes'), ['1 can (28 oz)', ' whole tomatoes']); assert.deepEqual(C.split('Salt to taste'), ['', 'Salt to taste']);
});

test('what a step needs: the ingredients it names, not every oil and powder', () => {
  const r = C.parse(C.SAMPLE), need = i => C.needs(r.steps[i], r.ings).map(k => r.ings[k].t);
  assert.deepEqual(need(0), ['2 tbsp olive oil', '1 large onion, chopped']);
  assert.deepEqual(need(1), ['3 cloves garlic, minced']);
  assert.deepEqual(need(2), ['1 can (28 oz) whole tomatoes', '2 cups vegetable stock', '1 tsp sugar']);
  assert.deepEqual(need(3), ['1/2 cup heavy cream']);
  assert.deepEqual(need(4), ['Salt and pepper']);
  assert.deepEqual(need(5), ['Fresh basil, to serve']);
  const g = C.parse(RECIPES.boldWrapped[0]), gn = i => C.needs(g.steps[i], g.ings).map(k => g.ings[k].t);
  assert.deepEqual(gn(1), ['350 g flour', '1 tsp baking soda', '300 g chocolate chips']);
  assert.deepEqual(C.names('2 large onions, finely chopped'), [['onion']]); assert.deepEqual(C.names('Salt and pepper'), [['salt'], ['pepper']]);
});

test('times in the text: ranges, hours and minutes, words, and their names', () => {
  const t = (s, i) => C.times(s, i).map(x => [x.text, x.s, x.s2, x.name]);
  assert.deepEqual(t('Bring to a boil, then simmer for 10–12 minutes.'), [['10–12 minutes', 600, 720, 'Simmer']]);
  assert.deepEqual(t('Cool for 1 hour 20 min before slicing.'), [['1 hour 20 min', 4800, null, 'Cool']]);
  assert.deepEqual(t('Let it rest for half an hour.'), [['half an hour', 1800, null, 'Rest']]);
  assert.deepEqual(t('Braise for an hour and a half.'), [['an hour and a half', 5400, null, 'Braise']]);
  assert.deepEqual(t('Roast for 1½ hours.'), [['1½ hours', 5400, null, 'Roast']]);
  assert.deepEqual(t('Bake at 350°F for 25 to 30 minutes, then cool for 10 minutes.'), [['25 to 30 minutes', 1500, 1800, 'Bake'], ['10 minutes', 600, null, 'Cool']]);
  assert.deepEqual(t('Season and warm through for 2 minutes.'), [['2 minutes', 120, null, 'Warm']]);
  assert.deepEqual(t('Whisk for 30 seconds.'), [['30 seconds', 30, null, 'Whisk']]);
  assert.deepEqual(t('Chill 3-4 hrs.'), [['3-4 hrs', 10800, 14400, 'Chill']]);
  assert.deepEqual(t('Pour into a 20 cm tin. Keeps 2 days.', 4), []);
  assert.deepEqual(t('Wait 5 minutes.', 2), [['5 minutes', 300, null, 'Rest']]);
  assert.deepEqual(t('Add the pasta, 9 minutes.', 2), [['9 minutes', 540, null, 'Step 3']]);
  assert.deepEqual(t('Cook for a few minutes, stirring.'), [['a few minutes', 180, null, 'Cook']]);
  assert.equal(C.span(600), '10 min'); assert.equal(C.span(4800), '1 h 20'); assert.equal(C.span(45), '45 s');
  const r = C.parse(RECIPES.bread[0]); assert.equal(r.steps.map(s => C.times(s).length).join(), '1,1,1,2,1');
});

test('timers: kept with their end, broken ones thrown out, old rung ones forgotten', () => {
  const now = 1e12, t = C.timersClean([{ id: 'a', n: 'Simmer', end: now + 6e4, len: 6e5 }, { id: 'b', n: 'Bake', end: now - 1e3, len: 1e3, p: 500 }, { id: 'c', end: now - 7 * 3600e3, len: 1 }, null, { id: 'd', end: 'x', len: 5 }, { id: 'e', n: 'x'.repeat(99), end: now, len: 0 }], now);
  assert.deepEqual(t.map(x => x.id), ['a', 'b']); assert.equal(C.left(t[0], now), 6e4); assert.equal(C.left(t[1], now), 500, 'paused: what was left');
  assert.deepEqual(C.timersClean('nonsense', now), []);
});

test('the collection on two devices: the newer wins, removed stays removed, the same either way', () => {
  const a = C.clean({}), b = C.clean({});
  const x = C.keep(a, C.SAMPLE, 100).rec; C.keep(b, RECIPES.bread[0], 120); C.keep(b, C.SAMPLE, 150);
  assert.equal(x.id, C.idOf('  ' + C.SAMPLE + '\n')); assert.equal(a.recipes[0].t, 'Weeknight Tomato Soup');
  let m = C.clean(C.merge(a, b)); assert.deepEqual(m, C.clean(C.merge(b, a))); assert.equal(m.recipes.length, 2); assert.equal(m.recipes.find(r => r.id === x.id).c, 150);
  b.recipes = b.recipes.filter(r => r.id !== x.id); b.gone[x.id] = 200;
  m = C.clean(C.merge(a, b)); assert.deepEqual(m, C.clean(C.merge(b, a))); assert.equal(m.recipes.length, 1);
  const s = C.clean({}); for (let i = 0; i < 40; i++) C.keep(s, '# R' + i + '\n- 1 egg\n- 2 cups milk\n1. Mix it all for ' + i + ' minutes.', 1000 + i);
  assert.equal(C.clean(s).recipes.length, 25); assert.equal(C.clean(s).recipes[0].t, 'R39');
  assert.deepEqual(C.clean({ recipes: [null, { id: 'x' }, { id: 'y', x: 5 }, { id: 'z', x: 'ok', c: 'no' }], gone: 'x' }), { recipes: [{ id: C.idOf('ok'), u: 0, o: 0, t: 'ok', x: 'ok', c: 0 }], gone: {} });
  const twice = C.clean({ recipes: [{ id: 'a', x: C.SAMPLE, u: 5, t: 'Old' }, { id: 'b', x: C.SAMPLE, u: 9, t: 'New' }] }); assert.deepEqual(twice.recipes.map(r => r.t), ['New'], 'the same recipe twice: the newer');
});

test('a private note is no recipe: without an Ingredients heading, two amounts are needed', () => {
  assert(!C.parse('Meeting notes\n- call Anna about the budget\n- send the deck to Tom\nWe agreed to ship on Friday.').ok);
  assert(!C.parse('Packing\n- passport\n- charger\n- a book\nLeave the keys with the neighbors before going.').ok);
  assert(C.parse('Salad\n- 2 tomatoes\n- 1 cucumber\nCut and mix.').ok);
  assert(C.parse('Salad\nIngredients\n- tomatoes\n- cucumber\nMethod\nCut and mix.').ok, 'with a heading, words are enough');
});

test('an edited recipe replaces the one kept before (same title, most ingredients); another stays apart', () => {
  const s = C.clean({}), v1 = C.SAMPLE, v2 = C.SAMPLE.replace('1 tsp sugar', '2 tsp sugar'), v3 = v2.replace('Serve with torn basil.', 'Serve with torn basil and bread.');
  const a = C.keep(s, v1, 10), b = C.keep(s, v2, 20), c = C.keep(s, v3, 30);
  assert.equal(b.was, a.rec.id); assert.equal(c.was, b.rec.id); assert.equal(s.recipes.length, 1); assert.equal(s.recipes[0].x, v3);
  assert(s.gone[a.rec.id] && s.gone[b.rec.id]);
  const other = C.keep(s, C.SAMPLE.replace('Weeknight Tomato Soup', 'Tomato Soup for a crowd'), 40); assert.equal(other.was, ''); assert.equal(s.recipes.length, 2);
  const lentil = C.keep(s, '# Weeknight Tomato Soup\n- 1 cup lentils\n- 4 cups water\n- 1 carrot\n1. Simmer for 25 minutes.', 50); assert.equal(lentil.was, '', 'the same title with other ingredients stays apart');
});

test('the title line, the yield and its noun', () => {
  const p = t => { const r = C.parse(t); return [r.title, r.serves, r.unit]; };
  assert.deepEqual(p('Pancakes for 4\n- 1 cup flour\n- 2 eggs\nWhisk and fry.'), ['Pancakes', 4, '']);
  assert.deepEqual(p('Pancakes for two\n- 1 cup flour\n- 2 eggs\nWhisk and fry.'), ['Pancakes', 2, '']);
  assert.deepEqual(p('Chili (serves 6)\nIngredients\n500 g beef\n1 can beans\nMethod\nCook it.'), ['Chili', 6, '']);
  assert.deepEqual(p('Garlic pasta. Ingredients: 400g spaghetti, 4 cloves garlic, 100 ml olive oil. Method: Boil the pasta. Fry the garlic.'), ['Garlic pasta', null, '']);
  assert.deepEqual(p('Bread\nYield: 1 loaf (10 slices)\nIngredients\n500 g flour\n10 g salt\nMethod\nBake.'), ['Bread', null, ''], '1 loaf: the ×1 stepper');
  assert.deepEqual(p('Cookies\nMakes 24 cookies\nIngredients\n200 g flour\n100 g butter\nMethod\nBake.'), ['Cookies', 24, 'cookies']);
  assert.deepEqual(p('Stew\nServes 4 people\nIngredients\n1 kg beef\n2 onions\nMethod\nStew.'), ['Stew', 4, '']);
  assert.deepEqual(p('Buns\nYield: 2 loaves\nIngredients\n1 kg flour\n20 g salt\nMethod\nBake.'), ['Buns', 2, 'loaves']);
});

test('German headings, emoji at the start of lines, keycap numbers', () => {
  const k = C.parse('Kuchen\nZutaten\n200 g Mehl\n100 g Butter\nZubereitung\nAlles mischen und 30 Minuten backen.');
  assert.deepEqual(k.ings.map(x => x.t), ['200 g Mehl', '100 g Butter']); assert.equal(k.steps.length, 1);
  const e = C.parse('Shortbread\n🧈 100 g butter\n🍚 50 g sugar\n- 🌾 150 g flour\n1️⃣ Mix all.\n2️⃣ Bake 12 min.');
  assert(e.ok); assert.deepEqual(e.ings.map(x => x.t), ['100 g butter', '50 g sugar', '150 g flour']); assert.deepEqual(e.steps, ['Mix all.', 'Bake 12 min.']);
});

test('times written short: 1hr 20, 1h30, 1:30 hours; under two minutes in seconds', () => {
  const t = s => C.times(s).map(x => [x.text, x.s, x.name]);
  assert.deepEqual(t('Roast 1hr 20, basting.'), [['1hr 20', 4800, 'Roast']]);
  assert.deepEqual(t('Braise 1h30.'), [['1h30', 5400, 'Braise']]);
  assert.deepEqual(t('Simmer 1:30 hours, then rest 10 minutes.'), [['1:30 hours', 5400, 'Simmer'], ['10 minutes', 600, 'Rest']]);
  assert.deepEqual(t('Bake 1h 30 min.'), [['1h 30 min', 5400, 'Bake']]);
  assert.deepEqual(t('Preheat to 180°C at 10:30.'), []);
  assert.equal(C.span(90), '90 s'); assert.equal(C.span(60), '1 min'); assert.equal(C.span(120), '2 min'); assert.equal(C.span(45), '45 s');
});

test('a 400 KB note: what fromNote reads (40,000 characters) parses in a moment', () => {
  const prose = ('The meeting went long and we talked about the budget for next year. '.repeat(6) + '\n\n').repeat(1000).slice(0, 400000);
  const list = Array.from({ length: 30000 }, (_, i) => '- ' + (i % 7 + 1) + ' item number ' + i).join('\n').slice(0, 400000);
  [prose, list].forEach(x => { const t0 = Date.now(); C.parse(x.slice(0, 40000)); assert(Date.now() - t0 < 60, 'took ' + (Date.now() - t0) + ' ms'); });
});

// ---- added in review
test('review: two different "Pancakes" stay two; an edited one replaces only itself', () => {
  const A = '# Pancakes\nServes 4\n## Ingredients\n- 1 1/2 cups flour\n- 3 1/2 tsp baking powder\n- 1 tbsp sugar\n- 1/4 tsp salt\n- 1 1/4 cups milk\n- 1 egg\n- 3 tbsp butter, melted\n## Method\n1. Sift the flour, baking powder, salt and sugar together.\n2. Pour in the milk, egg and melted butter; mix until smooth.\n3. Cook on a hot griddle for 2 minutes per side.';
  const B = 'Pancakes\nIngredients\n- 100 g flour\n- 2 eggs\n- 300 ml milk\n- 1 tbsp butter\n- pinch of salt\nMethod\nWhisk the flour, eggs, milk and salt into a smooth batter. Rest for 30 minutes.\nMelt the butter in a pan and fry thin pancakes for 1 minute each side.';
  const s = C.clean({}); C.keep(s, A, 1000); assert.equal(C.keep(s, B, 2000).was, '');
  assert.deepEqual(s.recipes.map(r => r.t), ['Pancakes', 'Pancakes']); assert.equal(Object.keys(s.gone).length, 0);
  const r = C.keep(s, A.replace('1 egg', '2 eggs'), 3000);
  assert.equal(r.was, C.idOf(A)); assert.equal(s.recipes.length, 2); assert(s.recipes.some(x => x.x === B));
});
test('review: two recipes in one note: the second title is no step of the first', () => {
  const t = 'Pancakes\nIngredients\n- 1 cup flour\n- 1 egg\n- 1 cup milk\nMethod\n1. Mix everything.\n2. Fry for 2 minutes per side.\n\nWaffles\nIngredients\n- 2 cups flour\n- 2 eggs\nMethod\n1. Bake for 5 minutes.';
  assert.deepEqual(C.parse(t).steps, ['Mix everything.', 'Fry for 2 minutes per side.']);
});
test('review: the collection stays under the synced size (190 KB)', () => {
  let s = C.clean({});
  for (let i = 0; i < 25; i++) C.keep(s, `Recipe ${i}\nIngredients\n- 1 cup flour ${i}\n- 2 eggs\nMethod\n` + Array.from({ length: 112 }, (_, k) => `${k + 1}. Stir the pot "gently" for 2 minutes and taste it ${i}-${k}.`).join('\n'), 1000 + i);
  assert(JSON.stringify(s).length < 160000, 'kept ' + JSON.stringify(s).length);
  assert.equal(s.recipes[0].t, 'Recipe 24');
  s = C.clean(JSON.parse(JSON.stringify(Object.assign({}, s, { recipes: s.recipes.concat(s.recipes.map(r => Object.assign({}, r, { x: r.x + '\nmore' }))) }))));
  assert(JSON.stringify(s).length < 160000);
});
test('review: a web page longer than 8,000 characters keeps its whole recipe', () => {
  const story = Array.from({ length: 80 }, (_, i) => `Paragraph ${i} of the story about the summer at the lake, when the tomatoes were ripe and it all smelled of basil.`).join('\n\n');
  const t = 'Grandma’s Tomato Soup\n\n' + story + '\n\n' + C.SAMPLE.replace('# Weeknight Tomato Soup', '');
  assert(t.length > 8000); const k = C.prep(t), r = C.parse(k);
  assert(k.length <= 8000 && r.ok && r.ings.length === 9 && r.steps.length === 6 && r.serves === 4, JSON.stringify(r).slice(0, 200));
  assert.equal(C.prep(C.SAMPLE), C.SAMPLE);
});
test('review: "1 cup (120g)" in the other units is the amount given, not twice; ⅔ like ⅓; no emoji at the end of a title', () => {
  C.use(require('../../scripts/kitchen-pack/kitchen-pack.js'));
  assert.equal(C.amount('1 cup (120g) flour', 1, 'metric'), '120g flour');
  assert.equal(C.amount('1 cup (120g) flour', 1, 'us'), '1 cup flour');
  assert.equal(C.amount('200 g (1 cup) sugar', 1, 'us'), '1 cup sugar');
  assert.equal(C.amount('1/2 cup (113g) butter, melted', 2, 'metric'), '225g butter, melted');
  assert.equal(C.amount('1 can (28 oz) tomatoes', 1, 'metric'), '1 can (790 g) tomatoes');
  assert.equal(C.amount('500g/1lb 2oz beef mince', 1, 'metric'), '500g beef mince'); assert.equal(C.amount('500g/1lb 2oz beef mince', 1, 'us'), '1lb 2oz beef mince');
  assert.equal(C.amount('300ml/½ pint milk', 1, 'us'), '½ pint milk'); assert.equal(C.amount('25g/1oz butter', 2, 'metric'), '50g butter');
  assert.equal(C.amount('500g/1lb 2oz beef mince', 2, null), '1kg/2lb 4oz beef mince');
  assert.equal(C.amount('2 (14.5 oz) cans diced tomatoes', 1, 'metric'), '2 (410 g) cans diced tomatoes');
  assert.equal(C.amount('1 (9-inch) pie crust', 1, 'metric'), '1 (9-inch) pie crust');
  assert.equal(C.pretty('2 2/3 tablespoons, 2/3 cup, 1 1/3 cups, 10/4'), '2⅔ tablespoons, ⅔ cup, 1⅓ cups, 10/4');
  assert.equal(C.parse('🍪 Cookies 🍪\n\n- 100 g butter\n- 250 g flour\n\n1. Bake 12 min.').title, 'Cookies');
});

console.log(n + ' right');
