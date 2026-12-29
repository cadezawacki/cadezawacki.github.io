/* Last Edition — a blue pencil and too little room. A short article in big type hangs over the red line at the bottom of
 * the page: draw the pencil through phrases to strike them, the text closes up, and when it fits the press rolls.
 * Next morning a reader at breakfast believes exactly what the page says. Some small words carry the truth.
 * Rules, layout and solver run without a page: node txt/widgets/lastedition/lastedition.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // The stories. {id|text} can be struck, {id|long~short}: struck, the pencil writes the short version.
  // g is the best line. x: [struck ids, ids that must still be in, what the reader believes, picture].
  // over: lines that hang under the red line at the start.
  // =========================================================================
  const STORIES = [
    { id: 'c01', h: 'Library Cat Comes Home', over: 1,
      t: 'Mittens, the library cat, came home on Tuesday after three days away{a|, looking very pleased with herself}. Staff found her asleep in the returns bin{b| under a pile of cookbooks}. {g|"She has been fined the usual amount," the head librarian said.}' },
    { id: 'c02', h: 'Rotary Sets Pancake Record', over: 2,
      t: 'The Rotary Club served 1,900 pancakes on Saturday{a|, a record for the club and for the county}. The syrup ran out at 10:40 a.m.{b|, so volunteers switched to jam}{c| and then to honey}. {d|One man ate 14.} {g|"I was not trying to win," he said. "I was trying to finish."}' },
    { id: 'm01', h: 'Fire Guts Empty Building', over: 1,
      t: 'A fire gutted an empty building on Elm Street early Monday{a|, sending black smoke over the river}. No one was hurt. {b|For 61 years it was a shoe shop.} {g|"I left the radio on in there in 1961," said Sal Palumbo{c|, who ran it}.}{t| He was joking.}',
      x: [['t', 'g', 'The radio started the fire!', 'radio']] },
    { id: 'c05', h: 'Fair Names Best-Groomed Horse', over: 1,
      t: 'The best-groomed horse at the Kettle County Fair was {t|Biscuit, who belongs to }Mayor Bev Tolliver{a|, who brushed him every morning for a month}. {b|The judges praised his mane.} {g|He celebrated by eating the ribbon.}',
      x: [['t', '', 'The mayor is a horse?!', 'horse']] },
    { id: 'c04', h: 'Diner Pie Wins Blue Ribbon', over: 1,
      t: 'Gil Abernathy\'s cherry pie won a blue ribbon at the county fair on Saturday{a|, his first in 30 tries}. {b|The judges called it "very good."} {g|He hung the ribbon next to his fishing license.} It is the best pie in America{t|, Mr. Abernathy said}.',
      x: [['t', '', 'Best pie in America!', 'pie']] },
    { id: 'c06', h: 'Horse Leads Kettle Days Parade', over: 1,
      t: 'Biscuit, the mayor\'s horse, led the Kettle Days parade on Sunday in a straw hat{a| with holes for his ears}. {b|Children fed him carrots along Front Street.} {g|He ate a flag.} Despite the hat, he is {t|not }running for mayor.',
      x: [['t', '', 'The horse is running for mayor!', 'horse']] },
    { id: 'm03', h: 'Man Charged in Glasses Theft', over: 1,
      t: 'Police arrested a man Wednesday who{t|, police say,} took $640 and a rack of reading glasses from Kessler\'s Pharmacy{a| on Grand Avenue}. {b|He has a court date in May.} {g|"He went for the readers," said the owner.}',
      x: [['t', '', 'That man stole the glasses!', 'glasses']] },
    { id: 'y03', h: 'Coffee Speeds Up Old Mice', over: 1,
      t: 'A cup of coffee a day can double your speed in a maze{t|, if you are a mouse}, a study at Oriel State College found. {a|The mice were two years old.} {g|"They got very chatty," the researcher said.}',
      x: [['t', '', 'Coffee makes me fast in mazes!', 'maze']] },
    { id: 'm05', h: 'Late Header Waved Off in Draw', over: 1,
      t: 'Oriel FC tied Lakeport 1-1 on Sunday after a late header was waved off{a| by the referee}. "It was in by a foot," said forward Teo Brandao{b|, who is 17}. {t|The referee did not agree.} {g|"I was eight yards away," he said. "The fan with the video had a hot dog."}',
      x: [['t', 'g', 'Teo blames a hot dog?', 'hotdog']] },
    { id: 'c10', h: 'Players Open "Bank Job"', over: 3,
      t: 'The Oriel Players opened "Bank Job" on Friday{a| at the old Grange hall}. {o|Council member Arno Pike robbed a bank{t| in the second act}{b|, wearing a fake mustache}.} {g|The banana he used as a gun got the biggest laugh.} Tickets are $8{c|, or $5 if you bring a banana}.',
      x: [['t', 'o', 'A councilman robbed a bank!', 'money']] },
    { id: 'c21', h: 'Pumpkin Wins at 912 Pounds', over: 1,
      t: 'Hazel Ruiz, 84, won the giant pumpkin contest on Saturday with a pumpkin that weighed 912 pounds{t| with the truck}{a|, a fair record}. {b|The truck weighed 900.} {g|"Next year I\'ll get a lighter truck," Mrs. Ruiz said.}',
      x: [['t', '', 'A 912-pound pumpkin!', 'pumpkin']] },
    { id: 'c29', h: 'Robot Mows Library Lawn', over: 1,
      t: 'The library\'s new robot mower cut the lawn on Monday{a| in a neat spiral}{t|, steered by a librarian with a remote}. {b|It cost $900.} {g|On Tuesday it got loose and mowed a hedge and a sign that said "Robot at Work."}',
      x: [['t', '', 'The robot mows by itself!', 'robot']] },
    { id: 'c19', h: 'Choir Has Flu, Concert On', over: 2,
      t: 'Everyone in the Oriel High choir has the flu{t| except Doug, the tuba player}. {a|The school nurse sent 31 students home on Monday.} The spring concert will go on{b| as planned}{g|, as a tuba solo}.',
      x: [['t', 'g', 'A tuba plays by itself?!', 'tuba'], ['t', '', 'The whole choir is sick!', 'tuba']] },
    { id: 'c14', h: 'Pell Reports Saucer to Council', over: 1,
      t: 'Former Mayor Doug Pell, 91, told the City Council on Monday that a flying saucer landed behind the mill{t| in a dream he had last week}. {a|He asked for a streetlight there.} {g|"They were very polite," he said. "They asked for directions to Lakeport."}',
      x: [['t', '', 'A flying saucer landed!', 'ufo']] },
    { id: 'c36', h: 'Mayor Returns Pie Ribbon', over: 2,
      t: 'Mayor Bev Tolliver won the pie contest at the county fair on Saturday{a|, beating 40 bakers}. {t|She gave the ribbon back on Monday{b|, after it came out that her pie {w|was bought at Gil\'s Diner~came from a store}}.} {g|"It was a very good pie," said Gil.}',
      x: [['t', '', 'The mayor bakes like a pro!', 'pie']] }
,
    { id: 'c23', h: 'Lost Dog Finds Way Home', over: 1,
      t: 'Pudding, the dog who was chased as a bear last month, walked home from Lakeport on Thursday{a|, a trip of 14 miles}{t|, his owner believes}. {b|He was muddy but cheerful.} {g|He had a hot dog bun in his mouth and would not say where he got it.}',
      x: [['t', '', 'That dog walked 14 miles!', 'dog']] },
    { id: 'c22', h: 'Dog Photo Wins at Fair', over: 1,
      t: 'The best photo at the county fair shows Pudding, a Newfoundland, at the wheel of a school bus{t|, which was parked}{a|, wearing a driver\'s cap}. {b|It was taken by Ana Ybarra, 12.} {g|"He wanted to go to school," she said. "He did not get far."}',
      x: [['t', '', 'A dog drives the school bus!', 'dog']] },
    { id: 'c13', h: 'Dentists Back Fudge, Ad Says', over: 2,
      t: 'Four out of five Oriel dentists recommend Kessler\'s Fudge{t|, if you count the four who own the shop}, according to an ad that ran on Sunday{a| in this newspaper}. {b|The fifth dentist recommends flossing.} {g|"I stand by the fudge," said one of the four.}',
      x: [['t', '', 'Dentists say eat fudge!', 'candy']] },
    { id: 'c18', h: 'Fireworks Nearly Light Mill Roof', over: 2,
      t: 'The Fourth of July fireworks {t|nearly }set the roof of the old mill on fire on Saturday{a|, a fire captain said}. {b|One rocket went sideways into a gutter.} {g|The crowd thought that was part of the show and clapped.}',
      x: [['t', '', 'The mill burned down!', 'fire']] },
    { id: 'c24', h: 'Ref Stands by Call', over: 1,
      t: '"It was a goal," said the Oriel coach{b|, Ray Moncada}{c|, after the game}. "The ball never crossed the line," {t|said referee Paul Dimmick{a|, who was eight yards away}~he added}. {g|"And the coach needs new glasses."}',
      x: [['t', '', 'The coach says it wasn\'t a goal?', 'whistle']] },
    { id: 'c25', h: 'Poll Finds Voters Love Mill', over: 2,
      t: 'Most voters love the mill, {t|according to a poll paid for by the mill~a poll says}{a| and released on Thursday}. {b|The poll asked 412 people.} {g|The same poll said in 2024 that Doug Pell would win by nine points. He lost by twelve.}',
      x: [['t', '', 'Everybody loves the mill!', 'mill']] },
    { id: 'c12', h: 'Free Pie on Tuesday', over: 2,
      t: 'To mark 40 years on Front Street, Gil\'s Diner will give a free slice of pie to everyone{t| named Gil} on Tuesday{a|, from 6 a.m. until the pie runs out}. {b|Coffee will be 40 cents.} {g|"There are three of us," said Gil Abernathy. "Four if my cousin drives up."}',
      x: [['t', '', 'Free pie for everyone!', 'pie']] },
    { id: 'c26', h: 'Council Bans Feeding Ducks', over: 1,
      t: 'The City Council voted on Monday to ban feeding bread to the ducks at Pell\'s Landing{a|, saying it makes them sick}. {t|Feeding them peas is still allowed.} {b|Fines start at $25.} {g|"The ducks were not consulted," said Council member Rosa Ybarra.}',
      x: [['t', '', 'No feeding the ducks at all!', 'duck']] },
    { id: 'c27', h: 'Trout Season Opens Early', over: 2,
      t: 'Trout season opens Saturday{t|, two weeks early, because the river is warm}{a|, the state said}. {b|Anglers need a license.} {u|Fish caught below the mill must be thrown back.} {g|Last year\'s biggest trout was caught by a heron, which did not have a license.}',
      x: [['u', '', 'Mill fish for dinner!', 'fish']] },
    { id: 'c34', h: 'Bridge Painted Wrong Color', over: 3,
      t: 'Workers painted the Route 9 bridge pink{t| for one hour} on Tuesday{a|, after a mix-up at the paint store}. {u|It was gray again by noon.} {b|The state paid for both coats.} {g|"Some people liked it," a state spokesman said. "Mostly the pink people."}',
      x: [['t u', '', 'The bridge is pink now!', 'bridge']] },
    { id: 'c15', h: 'Pell, 91, Wins Hot Dog Contest', over: 3,
      t: '{t|Former }Mayor Doug Pell, 91, won the Kettle Days hot dog contest on Saturday{a| by eating 31 in ten minutes}. {b|The current mayor, Bev Tolliver, ate two and went home.} {g|"I trained on Thanksgiving," Mr. Pell said.}',
      x: [['t', 'b', 'There are two mayors?!', 'crown'], ['t', '', 'The mayor ate 31 hot dogs!', 'hotdog']] },
    { id: 'm02', h: 'Water Rates Rise for Heavy Users', over: 2,
      t: 'The City Council voted 5-2 on Tuesday to raise water rates 4 percent{t| for homes that use more than 6,000 gallons a month{a|, about one home in five}{b|, mostly homes with lawns, pools or teenagers}}. {g|The council then spent an hour deciding the bills should be white.}',
      x: [['t', '', 'My water bill is going up!', 'faucet']] },
    { id: 'c31', h: 'Twins Run Mayor\'s Race, Sort Of', over: 2,
      t: 'Rosa and Ana Ybarra, twins, are both on the ballot this fall{a|, which the county says is legal}. {t|Only Rosa is running for mayor;} {u|Ana is running for dogcatcher.} {g|"We will not be sharing a sign," Ana said.}{b| The election is Nov. 4.}',
      x: [['t', 'u', 'Ana is running for both?', 'crown'], ['u', 't', 'Both twins want to be mayor?', 'crown']] },
    { id: 'c16', h: 'Statue of Mayor Melts at Fair', over: 2,
      t: '{t|A chocolate statue of }Mayor Bev Tolliver melted in the sun at the county fair on Sunday{a|, starting with the nose}. {b|It had taken the Oriel Bakery three days to make.} {g|The mayor ate an ear.}',
      x: [['t', '', 'The mayor melted!', 'melt']] },
    { id: 'c17', h: 'Deputies Chase "Bear" Downtown', over: 1,
      t: 'Deputies chased a bear down Main Street on Tuesday{a| for six blocks}{t| before it turned out to be a large dog in a fur coat}. {b|No one was hurt.} {g|The dog, Pudding, went home with his owner, who wants the coat back too.}',
      x: [['t', '', 'A bear is loose on Main Street!', 'bear']] },
    { id: 'c28', h: 'Bakery Wins Fight Over Name', over: 2,
      t: 'The Oriel Bakery may keep calling its doughnut "the Mayor," a judge ruled on Friday{a|, ending a two-year fight}. {t|Mayor Tolliver had sued.} {u|The judge said }{g|the doughnut is "round, sweet and not running for anything."}',
      x: [['u', 'g', 'The mayor is a doughnut?!', 'donut']] },
    { id: 'c35', h: 'Weather Robot Predicts Snow', over: 2,
      t: 'The weather station on City Hall predicted two feet of snow on Wednesday{a| in a message on its screen}{t|, which was a test}. {u|It was sunny.} {b|The station is new.} {g|"It is learning," said the clerk who programmed it. "So am I."}',
      x: [['t', '', 'Two feet of snow is coming!', 'snow']] },
    { id: 'c11', h: 'Museum Opens Show on Odd Days', over: 1,
      t: 'The Oriel History Museum opened a show on Saturday about the town\'s strangest days. {t|In 1931, }fish fell from the sky over Front Street{a| during a storm}. {u|In 1962, }the Route 9 bridge fell into the river{b| with a truck of cabbages}. {g|The gift shop sells cabbage stress balls.}',
      x: [['t', '', 'Fish are falling from the sky!', 'fish'], ['u', '', 'The bridge fell in the river!', 'bridge']] },
    { id: 'c33', h: 'Lighthouse Light Back On', over: 2,
      t: 'The lighthouse at Pell\'s Landing shone on Friday for the first time since 1998{a|, after volunteers found a bulb that fit}. {t|It is a model{v|, four feet tall,} on the porch of the history museum.} {b|Its keeper is 9.} {g|Boats are asked not to steer by it.}',
      x: [['t', '', 'The lighthouse is working again!', 'light']] },
    { id: 'c32', h: 'Snowman Contest Draws 80', over: 2,
      t: 'Eighty snowmen stood in the park on Sunday for the winter contest{a|, a record}. First prize went to a snowman that looked like the mayor{t|, according to the judges}{b|, who were all under 10}. {u|The mayor said }{g|it "got the nose right."}',
      x: [['u', 'g', 'The snowman talks?', 'snow']] },
    { id: 'c30', h: 'Crossword Fixed After 40 Years', over: 2,
      t: 'For 40 years, the answer to 7-Down in the Sunday puzzle book at the library was wrong{a|, a reader found}{t|, by a single letter}. {b|The reader, Coralie Fisk, 81, wrote in pencil.} {u|The library called the error }{g|"historic, but small."}',
      x: [['t', '', 'The whole puzzle was wrong?!', 'grid'], ['u', 'g', 'The puzzle is historic?', 'grid']] }
  ];

  // =========================================================================
  // Type: widths of a book face in ems, so that every device counts the same lines
  // =========================================================================
  const WIDTH = { ' ': 0.25, i: 0.28, l: 0.28, j: 0.27, f: 0.32, t: 0.34, r: 0.4, s: 0.42, z: 0.44, c: 0.45, e: 0.48, y: 0.49, v: 0.5, x: 0.5, a: 0.5, g: 0.5, k: 0.52, o: 0.53, q: 0.54, b: 0.55, d: 0.55, p: 0.55, u: 0.56, h: 0.57, n: 0.57, w: 0.74, m: 0.85,
    I: 0.38, J: 0.45, M: 0.86, W: 0.95, '.': 0.26, ',': 0.26, ';': 0.28, ':': 0.28, '!': 0.3, '?': 0.42, "'": 0.22, '’': 0.22, '‘': 0.22, '"': 0.4, '“': 0.4, '”': 0.4, '-': 0.34, '—': 0.9, '–': 0.55, '(': 0.34, ')': 0.34, '$': 0.6, '%': 0.8, '/': 0.4, '&': 0.72 };
  const cw = ch => (WIDTH[ch] != null ? WIDTH[ch] : ch >= 'A' && ch <= 'Z' ? 0.68 : ch >= '0' && ch <= '9' ? 0.58 : 0.5);
  const wordWidth = w => { let s = 0; for (let i = 0; i < w.length; i++) s += cw(w[i]); return s; };
  const MEASURE = 15.2, SPACE = 0.25;

  // straight quotes in the data become printer's quotes on the page
  const curl = t => t.replace(/(^|[\s({|~—])"/g, '$1“').replace(/"/g, '”').replace(/(^|[\s({|~—])'/g, '$1‘').replace(/'/g, '’');

  // "a {x|b {y|c}} d" → chars [{ c, k, path: ['x', 'y'], alt: null | id }] and phrases
  function parse(src) {
    src = curl(src);
    const chars = [], phrases = {}, order = [];
    let i = 0;
    const list = (path, owner) => {
      while (i < src.length) {
        const ch = src[i];
        if (ch === '{') {
          const m = /^\{([a-z][a-z0-9]*)\|/.exec(src.slice(i, i + 16));
          if (!m) throw new Error('bad mark at ' + i);
          const id = m[1];
          if (phrases[id]) throw new Error('phrase twice: ' + id);
          const p = phrases[id] = { id, parent: path[path.length - 1] || null, kids: [], depth: path.length, from: chars.length, alt: '' };
          if (p.parent) phrases[p.parent].kids.push(id);
          order.push(id); i += m[0].length;
          list(path.concat(id), id);
          p.to = chars.length;
          continue;
        }
        if (ch === '~' && owner) {
          const e = src.indexOf('}', i), alt = src.slice(i + 1, e);
          phrases[owner].alt = alt;
          for (let a = 0; a < alt.length; a++) chars.push({ c: alt[a], k: chars.length, path: path.slice(0, -1), alt: owner });
          i = e + 1; return;
        }
        if (ch === '}' && owner) { i++; return; }
        chars.push({ c: ch, k: chars.length, path, alt: null }); i++;
      }
    };
    list([], null);
    order.forEach(id => { const p = phrases[id]; p.text = chars.slice(p.from, p.to).filter(x => !x.alt || x.path.includes(id)).filter(x => x.path.includes(id)).map(x => x.c).join('').trim(); });
    return { chars, phrases, order };
  }

  function build(story) {
    const P = parse(story.t);
    const rules = (story.x || []).map((r, i) => ({ i, cut: r[0].split(/\s+/).filter(Boolean), keep: r[1].split(/\s+/).filter(Boolean), says: curl(r[2]), pic: r[3] || '' }));
    rules.forEach(r => r.cut.concat(r.keep).forEach(id => { if (!P.phrases[id]) throw new Error(story.id + ': no phrase ' + id); }));
    const L = { id: story.id, story, head: curl(story.h), chars: P.chars, phrases: P.phrases, order: P.order, rules, gem: P.phrases.g ? 'g' : null };
    L.full = layout(L, new Set()).lines;
    L.room = L.full - (story.over || 1);
    return L;
  }

  // is a phrase gone (it or what holds it is struck)?
  function goneFn(L, cut) { return id => { for (let p = L.phrases[id]; p; p = p.parent ? L.phrases[p.parent] : null) if (cut.has(p.id)) return true; return false; }; }
  // only the outermost of struck phrases count
  function canon(L, cut) { const gone = goneFn(L, new Set(cut)); return [...new Set(cut)].filter(id => L.phrases[id] && !(L.phrases[id].parent && gone(L.phrases[id].parent))); }

  // → { words: [{ k, t, w, line, x, ph }], marks: [{ id, after: k | -1, before: k }], lines }
  function layout(L, cut, measure) {
    measure = measure || MEASURE;
    const gone = goneFn(L, cut);
    const show = ch => (ch.alt ? gone(ch.alt) && !ch.path.some(gone) : !ch.path.some(gone));
    const words = [], marks = [];
    let cur = null, pendingMark = [];
    const owner = ch => (ch.alt ? ch.alt : ch.path[ch.path.length - 1] || null);
    const end = () => { if (cur) { cur.t = cur.t; cur.w = wordWidth(cur.t); words.push(cur); cur = null; } };
    let lastGone = null;
    for (const ch of L.chars) {
      if (!show(ch)) {
        // the outermost struck phrase here leaves a mark, once, unless the pencil wrote something in its place
        const top = ch.alt ? null : outer(L, ch.path, gone);
        if (top && top !== lastGone && !L.phrases[top].alt) { marks.push({ id: top, after: cur ? cur.k : (words.length ? words[words.length - 1].k : -1) }); }
        if (top) lastGone = top;
        continue;
      }
      lastGone = null;
      if (ch.c === ' ') { end(); continue; }
      if (!cur) cur = { k: ch.k, t: '', ph: null, alt: false };
      if (!cur.ph && /[A-Za-z0-9$“‘]/.test(ch.c)) { cur.ph = owner(ch); cur.alt = !!ch.alt; }
      cur.t += ch.c;
    }
    end();
    words.forEach(w => { if (!w.ph) w.ph = null; });
    // wrap
    let line = 0, x = 0, fresh = true;
    words.forEach(w => {
      if (!fresh && x + SPACE + w.w > measure) { line++; x = 0; fresh = true; }
      w.line = line; w.x = fresh ? x : x + SPACE; x = w.x + w.w; fresh = false;
    });
    pendingMark = marks;
    return { words, marks: pendingMark, lines: words.length ? line + 1 : 0 };
  }
  function outer(L, path, gone) { for (const id of path) if (gone(id)) return id; return null; }

  // the verdict on a page: does it fit, which rules fire (the reader believes something false), is the best line in
  function judge(L, cut, room) {
    cut = cut instanceof Set ? cut : new Set(cut || []);
    const gone = goneFn(L, cut), lines = layout(L, cut).lines;
    room = room || L.room;
    const fired = L.rules.filter(r => r.cut.every(gone) && !r.keep.some(gone)).map(r => r.i);
    const fits = lines <= room, honest = !fired.length, gem = !L.gem || !gone(L.gem);
    return { lines, room, over: Math.max(0, lines - room), fits, fired, honest, gem, stars: !fits ? 0 : !honest ? 1 : 2 + (gem ? 1 : 0) };
  }

  // every way to strike (outermost phrases only), with its verdict
  function solve(L, room) {
    const memo = L.memo || (L.memo = {});
    const key = room || L.room;
    if (memo[key]) return memo[key];
    const ids = L.order, out = [];
    const rec = (i, cut) => {
      if (i === ids.length) { const j = judge(L, cut, key); out.push({ cut: [...cut], j }); return; }
      const id = ids[i], p = L.phrases[id];
      const under = p.parent && goneFn(L, cut)(p.parent);
      rec(i + 1, cut);
      if (!under) { cut.add(id); rec(i + 1, cut); cut.delete(id); }
    };
    rec(0, new Set());
    const fit = out.filter(o => o.j.fits);
    const best = fit.filter(o => o.j.stars === 3).sort((a, b) => a.cut.length - b.cut.length)[0] || fit.filter(o => o.j.honest).sort((a, b) => a.cut.length - b.cut.length)[0] || null;
    return (memo[key] = { all: out, fit, honest: fit.filter(o => o.j.honest), three: fit.filter(o => o.j.stars === 3), best });
  }
  // the hard room: one line tighter, when three stars can still be had there
  function hardRoom(L) { return solve(L, L.room - 1).three.length ? L.room - 1 : L.room; }

  // a careless editor: strikes the longest phrases first until it fits
  function careless(L, room) {
    room = room || L.room;
    const cut = new Set(), ids = L.order.slice().sort((a, b) => L.phrases[b].text.length - L.phrases[a].text.length || (a < b ? -1 : 1));
    for (const id of ids) { if (judge(L, cut, room).fits) break; if (!goneFn(L, cut)(id)) cut.add(id); }
    return judge(L, cut, room);
  }

  // ---- Deadline: sentence after sentence, each must lose letters without lying
  // sentences of the stories whose phrases and rules stay inside them
  function sentences() {
    const out = [];
    STORIES.forEach((s, si) => {
      const parts = splitSentences(s.t);
      parts.forEach((t, k) => {
        const ids = (t.match(/\{([a-z][a-z0-9]*)\|/g) || []).map(m => m.slice(1, -1));
        if (!ids.length) return;
        const x = (s.x || []).filter(r => r[0].split(' ').concat(r[1].split(' ')).filter(Boolean).every(id => ids.includes(id)));
        const crosses = (s.x || []).some(r => { const all = r[0].split(' ').concat(r[1].split(' ')).filter(Boolean); return all.some(id => ids.includes(id)) && !all.every(id => ids.includes(id)); });
        if (crosses) return;
        const L = build({ id: s.id + '.' + k, h: s.h, t, x, over: 0 });
        // the sentence must keep words of its own: one that is a single phrase would go in one stroke
        if (layout(L, new Set(L.order.filter(id => !L.phrases[id].parent)), 999).words.length < 4) return;
        const len = cut => layout(L, new Set(cut), 999).words.reduce((a, w) => a + w.w, 0);
        const sol = solve(L, 99), full = len([]);
        let most = 0; sol.honest.forEach(o => { most = Math.max(most, full - len(o.cut)); });
        if (most < 1.2) return;
        out.push({ id: s.id + '.' + k, t, x, n: si, traps: x.length, need: Math.round(most * 0.6 * 10) / 10 });
      });
    });
    return out;
  }
  function splitSentences(t) {
    // split after . ? ! or ." when outside every {…}, followed by a space and a capital, a quote or a mark
    const out = []; let depth = 0, s = '';
    for (let i = 0; i < t.length; i++) {
      const c = t[i]; s += c;
      if (c === '{') depth++; else if (c === '}') depth--;
      if (depth === 0 && /[.?!”"}]/.test(c) && t[i + 1] === ' ' && /[A-Z"{]/.test(t[i + 2] || '') && /[.?!]["”}]?$/.test(s.replace(/\}+$/, '')) && !/\b(a\.m|p\.m|Dr|Mr|Mrs|Ms|St|Nov|Feb)\.$/.test(s)) { out.push(s.trim()); s = ''; }
    }
    if (s.trim()) out.push(s.trim());
    // a sentence must not start inside a phrase: merge parts that do not balance
    const fixed = []; let acc = '';
    out.forEach(p => { acc = acc ? acc + ' ' + p : p; const o = (acc.match(/\{/g) || []).length, c = (acc.match(/\}/g) || []).length; if (o === c) { fixed.push(acc); acc = ''; } });
    if (acc) fixed.push(acc);
    return fixed;
  }

  // ---- what is kept: { v: 2, st: { id: stars }, dl: best deadline, daily: { day: score }, u: time }
  const ID_RE = /^[a-z][a-z0-9]{1,8}$/;
  const IDS = new Set(STORIES.map(s => s.id));
  function clean(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const o = { v: 2, st: {}, dl: 0, daily: {}, u: 0 };
    // the old season kept { arc: { id: { st } } }
    const src = raw.st && typeof raw.st === 'object' ? raw.st : {};
    Object.keys(src).forEach(id => { if (ID_RE.test(id) && IDS.has(id)) { const v = K.clamp(src[id] | 0, 0, 3); if (v) o.st[id] = v; } });
    if (raw.arc && typeof raw.arc === 'object') Object.keys(raw.arc).forEach(id => { const r = raw.arc[id]; if (IDS.has(id) && r && typeof r === 'object' && (r.st | 0) > 0) o.st[id] = Math.max(o.st[id] || 0, K.clamp(r.st | 0, 0, 3)); });
    o.dl = K.clamp(Math.floor(+raw.dl) || 0, 0, 9999);
    if (raw.daily && typeof raw.daily === 'object') Object.keys(raw.daily).forEach(d => { if (/^\d{4}-\d\d-\d\d$/.test(d)) o.daily[d] = K.clamp(Math.floor(+raw.daily[d]) || 0, 0, 9999); });
    o.u = Math.max(0, +raw.u || 0);
    return o;
  }
  function merge(a, b) {
    const o = clean(a), y = clean(b);
    Object.keys(y.st).forEach(id => { o.st[id] = Math.max(o.st[id] || 0, y.st[id]); });
    Object.keys(y.daily).forEach(d => { o.daily[d] = d in o.daily ? Math.max(o.daily[d], y.daily[d]) : y.daily[d]; });
    o.dl = Math.max(o.dl, y.dl); o.u = Math.max(o.u, y.u);
    return o;
  }
  // which stories may be opened: every solved one, and the next two
  function unlocked(st) { let n = 0; const o = {}; STORIES.forEach((s, i) => { if ((st[s.id] | 0) >= 2) o[s.id] = 1; else if (n < 2) { o[s.id] = 1; n++; } }); return o; }

  const Game = { STORIES, WIDTH, MEASURE, wordWidth, curl, parse, build, layout, judge, solve, hardRoom, careless, canon, goneFn, sentences, splitSentences, clean, merge, unlocked };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  window.__lasteditionGame = Game;

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('lastedition.css');
  const ID = 'lastedition', PEN = '#2f5fd0', LH = 1.36, FUSE = 1.6;
  const FONT = "Georgia, 'Times New Roman', 'Liberation Serif', 'Noto Serif', 'DejaVu Serif', serif";
  let POOL = null;
  const pool = () => POOL || (POOL = sentences());

  function start() {
    let G = null, view = 'desk', stroke = null, fuse = 0, fuseOn = false, dl = null, cursor = -1, rollT = 0;
    const F = K.panel({
      id: ID, title: '🗞️ Last Edition', game: true, sound: true, size: [520, 800],
      html: `
        <div class="ck-stats le-stats">
          <div class="ck-stat"><span class="ck-k" data-k="a">Story</span><b class="ck-v" data-v="a"></b></div>
          <div class="ck-stat"><span class="ck-k" data-k="b">Lines</span><b class="ck-v" data-v="b"></b></div>
          <div class="ck-stat"><span class="ck-k" data-k="c">Stars</span><b class="ck-v" data-v="c"></b></div>
        </div>
        <div class="ck-stage le-stage">
          <div class="le-paper">
            <div class="le-mast"><span class="le-name">The Oriel Ledger</span><span class="le-ed"></span></div>
            <div class="le-head"></div>
            <div class="le-col ck-hold" aria-label="The article">
              <div class="le-hang"></div><div class="le-words"></div><div class="le-marks"></div>
              <div class="le-rule"><b></b></div>
              <canvas class="le-ink" aria-hidden="true"></canvas>
              <div class="le-peek" hidden></div>
            </div>
            <div class="le-ruler" hidden><i class="le-track"><i class="le-fill"></i></i><i class="le-tick"><b></b></i></div>
          </div>
          <div class="le-press" hidden><canvas></canvas></div>
          <div class="le-morning" hidden>
            <div class="le-scene"><canvas></canvas><div class="le-bubble" hidden><canvas></canvas><span></span></div></div>
            <div class="le-verdict"></div>
          </div>
        </div>
        <div class="ck-bar le-bar"></div>`,
      head: [{ id: 'levels', icon: 'grid', title: 'Stories', run: () => levels() }, { id: 'gear', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [{ label: 'Deadline', icon: 'timer', run: () => dlStart(false) }, { label: D.state.daily[K.dayKey()] != null ? 'Daily: done' : 'Daily', icon: 'calendar', run: () => dlStart(true) }],
      help: `<p><b>Draw the pencil</b> through words to strike them. Draw over a blue mark to bring them back.</p>
        <p>Whatever hangs under the <b>red line</b> must go. When it fits, the press rolls.</p>
        <p>Small words carry the truth: <i>not</i>, <i>said</i>, <i>nearly</i>, a date. Strike one and the reader believes something false.</p>
        <p>Stars: it fits · nothing false · the best line is still in.</p>
        <p><b>Deadline</b>: each sentence must shrink past the red tick; clean cuts add time.</p>`,
      layout: relayout, save, back: () => { if (view === 'press') { morningNow(); return true; } return false; },
      keys
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean, merge }), () => { hud(); });
    const P = K.prefs(ID, { at: 0, cut: null, diff: 1, auto: 1 });
    const stage = F.q('.le-stage'), paper = F.q('.le-paper'), col = F.q('.le-col'), wordsEl = F.q('.le-words'), marksEl = F.q('.le-marks'),
      rule = F.q('.le-rule'), hang = F.q('.le-hang'), head = F.q('.le-head'), bar = F.q('.le-bar'), ruler = F.q('.le-ruler'),
      pressEl = F.q('.le-press'), morningEl = F.q('.le-morning'), bubble = F.q('.le-bubble');
    const inkC = F.canvas(F.q('.le-ink')), sceneC = F.canvas(F.q('.le-scene > canvas')), propC = F.canvas(F.q('.le-bubble canvas')), pressC = F.canvas(F.q('.le-press canvas'));
    const spans = new Map(), markEls = new Map(), mctx = document.createElement('canvas').getContext('2d'), widths = new Map();
    let ink = null;

    // ---- a story at the desk
    function load(i, o) {
      o = o || {};
      i = K.clamp(i | 0, 0, STORIES.length - 1);
      const s = STORIES[i], L = build(s);
      const room = P.diff === 2 ? hardRoom(L) : L.room;
      G = { i, s, L, room, cut: new Set((o.cut || []).filter(id => L.phrases[id])), undo: [], combo: 0, fs: 20, colW: 300, lay: null, pos: {} };
      dl = null; view = 'desk'; cursor = -1;
      P.set('at', i); keep();
      morningEl.hidden = true; pressEl.hidden = true; paper.hidden = false; stage.classList.remove('rolling', 'dl'); ruler.hidden = true;
      head.textContent = G.L.head; F.q('.le-ed').textContent = 'No. ' + (i + 1);
      clearSpans();
      paintBar(); size(); render(false); hud(); fuseStop();
      col.classList.toggle('easy', P.diff === 0);
      if (!o.quiet) F.later(() => { if (G && view === 'desk' && G.i === 0) F.coach('Draw the pencil through words to cut', 'draw', { at: 'top' }); else if (G && view === 'desk' && G.i === 2) F.coach('Careful: the reader believes every word', 'trap', { at: 'top' }); }, 250);
    }
    function keep() { P.set('cut', G && !dl && view === 'desk' ? { id: G.s.id, cut: [...G.cut] } : null); }
    function save() { if (view === 'desk' && !dl) keep(); D.save(); }
    function clearSpans() { wordsEl.textContent = ''; marksEl.textContent = ''; spans.clear(); markEls.clear(); }

    // ---- type
    function realW(t, alt) {
      const key = (alt ? 'i' : 'r') + G.fs + '|' + t;
      let v = widths.get(key);
      if (v == null) { mctx.font = (alt ? 'italic ' : '') + G.fs + 'px ' + FONT; v = mctx.measureText(t).width; if (widths.size > 4000) widths.clear(); widths.set(key, v); }
      return v;
    }
    function size() {
      if (!G) return;
      const sr = stage.getBoundingClientRect();
      if (!sr.width) return;
      paper.classList.toggle('low', sr.height < 360);
      const padX = sr.width < 360 ? 12 : 16, avW = sr.width - 2 * padX - 8;
      const lines = (dl ? G.L.full : Math.max(G.L.full, G.room)) + 0.7;
      let fs = Math.min(avW / MEASURE, 30);
      for (let k = 0; k < 3; k++) {
        paper.style.setProperty('--fs', fs + 'px');
        const mast = F.q('.le-mast').offsetHeight, hh = head.offsetHeight, extra = dl ? 2.2 * fs : 0;
        const need = 22 + mast + hh + lines * LH * fs + extra + 8;
        if (need <= sr.height - 6) break;
        fs = Math.max(13, fs * (sr.height - 6 - (need - lines * LH * fs - extra)) / (lines * LH * fs + extra));
      }
      fs = Math.max(13, Math.floor(fs * 4) / 4);
      G.fs = fs; G.colW = MEASURE * fs;
      paper.style.setProperty('--fs', fs + 'px'); paper.style.width = G.colW + 2 * padX + 'px'; paper.style.setProperty('--px', padX + 'px');
      col.style.width = G.colW + 'px'; col.style.height = Math.ceil(lines * LH * fs) + 'px';
      ink = inkC.size(G.colW, Math.ceil(lines * LH * fs)).g;
    }

    function render(anim) {
      if (!G) return;
      const L = G.L, fs = G.fs, lh = fs * LH, colW = G.colW, lay = layout(L, G.cut);
      G.lay = lay; G.pos = {};
      const lines = [];
      lay.words.forEach(w => { (lines[w.line] = lines[w.line] || []).push(w); });
      lines.forEach((ws, li) => {
        const rw = ws.map(w => realW(w.t, w.alt)), sum = rw.reduce((a, b) => a + b, 0), n = ws.length, last = li === lines.length - 1, sp = 0.25 * fs;
        let gap = sp, s = 1;
        if (!last && n > 1) gap = (colW - sum) / (n - 1);
        if (gap > fs * 1.4) gap = sp;
        if (gap < sp * 0.55) { gap = sp * 0.55; s = Math.min(1, (colW - gap * (n - 1)) / sum); }
        let x = 0;
        ws.forEach((w, k) => { G.pos[w.k] = { x, y: li * lh, w: rw[k] * s, s, w0: w }; x += rw[k] * s + gap; });
      });
      const seen = new Set(), still = !anim || K.still();
      const dlMode = !!dl;
      lay.words.forEach(w => {
        let e = spans.get(w.k);
        const p = G.pos[w.k];
        if (!e) {
          e = document.createElement('span'); e.className = 'le-w'; spans.set(w.k, e); wordsEl.append(e);
          if (!still) { e.classList.add('in'); e.style.transition = 'none'; e.style.transform = 'translate(' + p.x + 'px,' + (p.y - 6) + 'px)'; void e.offsetWidth; e.style.transition = ''; F.later(() => e.classList.remove('in'), 30); }
        }
        if (e.textContent !== w.t) e.textContent = w.t;
        e.className = 'le-w' + (w.alt ? ' alt' : '') + (w.ph ? '' : ' fixed') + (!dlMode && w.line >= G.room ? ' over' : '') + (e.classList.contains('in') ? ' in' : '');
        e.dataset.ph = w.ph || '';
        e.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px)' + (p.s < 0.999 ? ' scaleX(' + p.s.toFixed(3) + ')' : '');
        if (still) e.style.transition = 'none'; else e.style.transition = '';
        seen.add(w.k);
      });
      spans.forEach((e, k) => { if (seen.has(k)) return; spans.delete(k); if (still) { e.remove(); return; } e.classList.add('gone'); F.later(() => e.remove(), 420); });
      // marks where struck words were
      const mseen = new Set();
      lay.marks.forEach(m => {
        let x = -fs * 0.18, y = 0;
        if (m.after >= 0 && G.pos[m.after]) { const p = G.pos[m.after]; x = p.x + p.w + fs * 0.06; y = p.y; }
        let e = markEls.get(m.id);
        if (!e) { e = document.createElement('i'); e.className = 'le-mark'; e.innerHTML = '<svg viewBox="0 0 12 16" aria-hidden="true"><path d="M2 14 C2 6 10 6 10 2 M10 2 C7 3 6 5 7 6"/></svg>'; markEls.set(m.id, e); marksEl.append(e); if (!still) { e.classList.add('in'); F.later(() => e.classList.remove('in'), 30); } }
        e.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
        e.dataset.id = m.id; e._x = x; e._y = y; mseen.add(m.id);
        if (e.title !== L.phrases[m.id].text) { e.title = L.phrases[m.id].text; e.setAttribute('aria-label', 'Struck: ' + L.phrases[m.id].text); }
      });
      markEls.forEach((e, id) => { if (!mseen.has(id)) { markEls.delete(id); e.remove(); } });
      // the red line and what hangs under it
      if (!dlMode) {
        const j = judge(L, G.cut, G.room);
        rule.hidden = false; rule.style.top = (G.room * lh - 1).toFixed(1) + 'px';
        rule.classList.toggle('ok', j.fits);
        rule.querySelector('b').innerHTML = j.fits ? K.icon('check') + 'fits' : '−' + j.over + (j.over === 1 ? ' line' : ' lines');
        hang.hidden = j.fits; hang.style.top = G.room * lh + 'px'; hang.style.height = Math.max(0, (lay.lines - G.room) * lh) + 'px';
        G.j = j;
      } else { rule.hidden = true; hang.hidden = true; dlRuler(); }
      paintCursor();
    }

    // ---- the pencil
    const local = e => { const r = col.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    function hit(x, y) {
      if (!G || !G.lay) return null;
      const lh = G.fs * LH, li = Math.floor(y / lh);
      let best = null, bd = 1e9;
      for (const w of G.lay.words) {
        if (w.line !== li) continue;
        const p = G.pos[w.k], d = x < p.x ? p.x - x : x > p.x + p.w ? x - p.x - p.w : 0;
        if (d < bd) { bd = d; best = w; }
      }
      // a mark wins near its center, or wherever no word is right under the finger
      let mk = null, md = 1e9;
      for (const [id, e] of markEls) { const dx = x - e._x, dy = (y - (e._y + lh * 0.45)) * 1.3, d = Math.sqrt(dx * dx + dy * dy); if (d < md) { md = d; mk = id; } }
      if (mk && (md < 9 || (md < 18 && (!best || bd > 0)))) return { back: mk };
      if (!best || bd > G.fs * 0.5) return null;
      if (best.alt) return { back: best.ph, w: best };
      return best.ph ? { ph: best.ph, w: best } : { fixed: best };
    }
    const chain = id => { const out = []; for (let p = G.L.phrases[id]; p; p = p.parent ? G.L.phrases[p.parent] : null) out.push(p.id); return out; };
    const outermost = ids => [...ids].filter(id => !chain(id).slice(1).some(a => ids.has(a)));
    function sample(x, y) {
      const h = hit(x, y);
      if (!h) return;
      if (h.back) { if (!stroke.mode) stroke.mode = 'back'; if (stroke.mode === 'back' && !stroke.ids.has(h.back)) { stroke.ids.add(h.back); touched(); if (!h.w) peekAt(h.back); } return; }
      if (h.ph) { if (!stroke.mode) stroke.mode = 'cut'; if (stroke.mode === 'cut' && !stroke.ids.has(h.ph)) { stroke.ids.add(h.ph); touched(); } return; }
      if (h.fixed && !stroke.fixed) stroke.fixed = h.fixed;
    }
    function touched() {
      const n = stroke.ids.size;
      F.play('tick', { up: Math.min(12, n * 2) });
      hot();
    }
    function hot() {
      const on = stroke && stroke.mode === 'cut' ? new Set(outermost(stroke.ids)) : new Set();
      const back = stroke && stroke.mode === 'back' ? stroke.ids : new Set();
      spans.forEach(e => { const ph = e.dataset.ph; e.classList.toggle('hot', !!ph && (e.classList.contains('alt') ? back.has(ph) : chain(ph).some(id => on.has(id)))); });
      markEls.forEach((e, id) => e.classList.toggle('hot', back.has(id)));
    }
    // what a mark holds, shown above it while the pencil or the mouse is on it
    const peekEl = F.q('.le-peek');
    function peekAt(id) {
      const e = id && markEls.get(id);
      if (!e) { peekEl.hidden = true; return; }
      peekEl.textContent = G.L.phrases[id].text.replace(/^[,;\s]+/, ''); peekEl.hidden = false;
      const w = peekEl.offsetWidth, x = K.clamp(e._x - w / 2, -6, G.colW - w + 6);
      peekEl.style.transform = 'translate(' + x.toFixed(1) + 'px,' + (e._y - peekEl.offsetHeight - 4).toFixed(1) + 'px)';
    }
    function inkLine(a, b) {
      if (!ink) return;
      ink.strokeStyle = PEN; ink.globalAlpha = 0.8; ink.lineWidth = Math.max(2.5, G.fs * 0.14); ink.lineCap = 'round'; ink.lineJoin = 'round';
      ink.beginPath(); ink.moveTo(a[0], a[1]); ink.lineTo(b[0], b[1]); ink.stroke(); ink.globalAlpha = 1;
    }
    F.on(col, 'pointerdown', e => {
      if (!G || (view !== 'desk' && view !== 'dl') || e.button > 0) return;
      e.preventDefault();
      try { col.setPointerCapture(e.pointerId); } catch (x) {}
      K.audio && F.soundOn && K.audio();
      F.q('.le-ink').classList.remove('fade'); inkC.clear();
      const p = local(e);
      stroke = { id: e.pointerId, last: p, start: p, mode: null, ids: new Set(), fixed: null, moved: false, t: performance.now() };
      fuseStop();
      sample(p[0], p[1]);
    });
    F.on(col, 'pointermove', e => {
      if (!stroke && e.pointerType === 'mouse') { const p = local(e), h = hit(p[0], p[1]); peekAt(h && h.back && !h.w ? h.back : null); return; }
      if (!stroke || e.pointerId !== stroke.id) return;
      const p = local(e), a = stroke.last, d = Math.hypot(p[0] - a[0], p[1] - a[1]);
      if (d < 1.5) return;
      if (Math.hypot(p[0] - stroke.start[0], p[1] - stroke.start[1]) > 8) stroke.moved = true;
      const n = Math.ceil(d / 5);
      for (let k = 1; k <= n; k++) sample(a[0] + (p[0] - a[0]) * k / n, a[1] + (p[1] - a[1]) * k / n);
      inkLine(a, p); stroke.last = p;
    });
    F.on(col, 'pointerleave', () => { if (!stroke) peekAt(null); });
    F.on(col, 'pointerup pointercancel', e => {
      if (!stroke || e.pointerId !== stroke.id) return;
      const s = stroke; stroke = null; peekAt(null);
      F.q('.le-ink').classList.add('fade'); F.later(() => { if (!stroke) { inkC.clear(); F.q('.le-ink').classList.remove('fade'); } }, 260);
      if (e.type === 'pointercancel') { hot(); return; }
      if (s.mode === 'cut') strike(outermost(s.ids));
      else if (s.mode === 'back') unstrike([...s.ids]);
      else if (s.fixed && !s.moved) nope(s.fixed);
      hot();
      if (!dl) fuseCheck();
    });
    function nope(w) {
      const e = spans.get(w.k); if (!e) return;
      e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); F.later(() => e.classList.remove('no'), 320);
      F.play('bad', { loud: 0.6 });
    }
    function strike(ids) {
      ids = ids.filter(id => !goneFn(G.L, G.cut)(id));
      if (!ids.length) return;
      const before = G.lay.lines;
      G.undo.push([...G.cut]); if (G.undo.length > 60) G.undo.shift();
      ids.forEach(id => G.cut.add(id));
      F.play('slide', { loud: 1.3 }); F.buzz(8);
      render(true); after(before); keep();
    }
    function unstrike(ids) {
      if (!ids.length) return;
      G.undo.push([...G.cut]);
      ids.forEach(id => G.cut.delete(id));
      F.play('pick', { up: 3 });
      render(true); after(null); keep();
    }
    function after(before) {
      if (dl) { dlAfter(); return; }
      const j = G.j;
      if (before != null && G.lay.lines < before) {
        G.combo++; F.play('pop', { up: Math.min(12, G.combo * 2) });
        rule.classList.remove('bump'); void rule.offsetWidth; rule.classList.add('bump');
      }
      if (j.fits && before != null) { F.play('clear'); F.coach.done(); }
      hud();
    }
    function undo() {
      if (!G || !G.undo.length || (view !== 'desk' && view !== 'dl')) return;
      G.cut = new Set(G.undo.pop()); F.play('move'); render(true); hud(); keep(); if (dl) dlAfter(); else fuseCheck();
    }

    // ---- the press: by itself a moment after it fits, or at once with the button
    const fuseLoop = F.loop(dt => {
      if (!fuseOn || stroke || F.busy) return;
      fuse += dt / FUSE; bar.style.setProperty('--fuse', Math.min(1, fuse).toFixed(3));
      if (fuse >= 1) { fuseStop(); print(); }
    });
    function fuseStop() { fuseOn = false; fuse = 0; fuseLoop.stop(); bar.style.setProperty('--fuse', 0); }
    function fuseCheck() {
      hud();
      if (view !== 'desk' || dl || !G.j || !G.j.fits || !P.auto) { fuseStop(); return; }
      fuseOn = true; fuse = 0; fuseLoop.start();
    }
    function print() {
      if (!G || view !== 'desk' || dl) return;
      const j = judge(G.L, G.cut, G.room);
      if (!j.fits) { rule.classList.remove('bump'); void rule.offsetWidth; rule.classList.add('bump'); F.play('bad'); return; }
      fuseStop(); F.coach.done();
      G.res = j;
      const id = G.s.id, was = D.state.st[id] | 0;
      if (j.stars > was) { D.state.st[id] = j.stars; }
      D.state.u = Date.now(); D.save(); P.set('cut', null);
      view = 'press'; paintBar();
      F.play('roll');
      if (K.still()) { morningNow(); return; }
      stage.classList.add('rolling'); pressEl.hidden = false;
      const w = stage.clientWidth, h = Math.min(120, stage.clientHeight * 0.22);
      const g = pressC.size(w, h).g;
      let t = 0;
      const lp = F.loop(dt => {
        t += dt; drawPress(g, w, h, t);
        if (t > 1.05) { lp.stop(); morningNow(); }
      }, true);
      rollT = lp;
      F.later(() => F.play('roll', { up: -3 }), 420);
    }
    function morningNow() {
      if (view !== 'press') return;
      if (rollT) { rollT.stop(); rollT = 0; }
      stage.classList.remove('rolling'); pressEl.hidden = true;
      morning(G.res);
    }

    // ---- the next morning
    let sceneLoop = null;
    function morning(j) {
      view = 'morning'; paper.hidden = true; morningEl.hidden = false;
      const lie = !j.honest, r = lie ? G.L.rules[j.fired[0]] : null;
      const sw = morningEl.clientWidth, sh = Math.max(150, Math.min(morningEl.clientHeight * 0.62, sw * 0.86));
      const g = sceneC.size(sw, sh).g, seed = K.hash(G.s.id), t0 = performance.now();
      bubble.hidden = true;
      const verdict = F.q('.le-verdict');
      const struck = r ? r.cut.map(id => '“' + G.L.phrases[id].text.replace(/^[,;.\s]+|[,;.\s]+$/g, '') + '”').join(' and ') : '';
      verdict.innerHTML = `<div class="le-stars3">
          <span class="${j.fits ? 'on' : ''}">${K.icon(j.fits ? 'starred' : 'star')}<small>fits</small></span>
          <span class="${j.honest ? 'on' : ''}">${K.icon(j.honest ? 'starred' : 'star')}<small>true</small></span>
          <span class="${j.honest && j.gem ? 'on' : ''}">${K.icon(j.honest && j.gem ? 'starred' : 'star')}<small>best line</small></span>
        </div>` + (lie ? `<p class="le-why">You struck ${K.esc(struck).replace(/([^.!?])”$/, '$1.”')}</p>` : j.gem ? '' : `<p class="le-why">The best line: “${K.esc(G.L.phrases[G.L.gem].text.replace(/^[,;.\s]+|[,;\s]+$/g, '').replace(/^“|”$/g, ''))}”</p>`);
      F.qa('.le-stars3 span').forEach((e, k) => { e.style.animationDelay = (lie ? 0.5 : 0.35) + k * 0.16 + 's'; });
      if (lie) {
        F.later(() => {
          if (view !== 'morning') return;
          bubble.hidden = false; bubble.querySelector('span').textContent = r.says;
          const pg = propC.size(56, 56).g; drawProp(pg, r.pic, 28, 28, 25);
          F.play('bad'); F.play('pour', { after: 0.05 }); F.buzz(30);
        }, K.still() ? 0 : 380);
      } else F.later(() => { if (view === 'morning') F.play(j.gem ? 'win' : 'star'); }, 400);
      if (sceneLoop) sceneLoop.stop();
      sceneLoop = F.loop(() => {
        const t = (performance.now() - t0) / 1000;
        drawMorning(g, sw, sh, K.still() ? 3 : t, lie, seed, G.L.head);
        if (t > 3 || K.still()) sceneLoop.stop();
      }, true);
      paintBar(); hud();
      F.say(lie ? 'Correction: ' + r.says : 'Clean. ' + j.stars + ' stars.');
    }
    function next() {
      if (!G) return;
      const op = unlocked(D.state.st);
      let i = G.i + 1;
      while (i < STORIES.length && !op[STORIES[i].id]) i++;
      if (i >= STORIES.length) { levels(); return; }
      load(i);
    }
    function again(keepCuts) { if (!G) return; const cut = keepCuts ? [...G.cut] : []; load(G.i, { cut, quiet: true }); }

    // ---- the bar
    function paintBar() {
      const t = (act, icon, label, cls) => `<button class="ck-tool${cls ? ' ' + cls : ''}" data-act="${act}" type="button">${K.icon(icon)}<span>${label}</span></button>`;
      if (view === 'morning' && G && G.res) {
        const lie = !G.res.honest, op = unlocked(D.state.st), nx = STORIES[G.i + 1];
        bar.innerHTML = lie ? t('fix', 'undo', 'Fix it', 'le-big') + (nx && op[nx.id] ? t('next', 'next', 'Next') : '')
          : t('again', 'restart', 'Again') + t('next', 'next', nx ? 'Next' : 'Stories', 'le-big');
      } else if (dl) bar.innerHTML = t('undo', 'undo', 'Undo') + t('stopdl', 'x', 'Stop');
      else bar.innerHTML = t('undo', 'undo', 'Undo') + t('print', 'play', 'Print', 'le-print');
      hud();
    }
    F.acts({
      undo, print: () => print(), next: () => next(), fix: () => again(true), again: () => again(false),
      stopdl: () => dlEnd(true), dlagain: () => dlStart(dl ? dl.daily : false), story: () => load(P.at)
    });
    function hud() {
      if (!G) return;
      const set = (k, label, v, cls) => { F.q('[data-k="' + k + '"]').textContent = label; const e = F.q('[data-v="' + k + '"]'); e.textContent = v; e.className = 'ck-v' + (cls ? ' ' + cls : ''); };
      const total = Object.keys(D.state.st).reduce((a, id) => a + (D.state.st[id] | 0), 0);
      if (dl) {
        set('a', 'Time', K.clock(Math.max(0, dl.t) * 1000), dl.t < 8 ? 'le-bad' : '');
        set('b', 'Set', String(dl.n));
        set('c', dl.daily ? 'Daily' : 'Best', dl.daily ? K.dayKey().slice(5).replace('-', '/') : String(Math.max(D.state.dl, dl.n)));
        return;
      }
      set('a', 'Story', (G.i + 1) + ' / ' + STORIES.length);
      const j = G.j || judge(G.L, G.cut, G.room);
      if (view === 'morning' && G.res) set('b', 'Lines', 'printed', G.res.honest ? 'le-ok' : 'le-bad');
      else set('b', 'Lines', j.fits ? 'fits' : '+' + j.over + ' over', j.fits ? 'le-ok' : 'le-bad');
      set('c', 'Stars', total + ' / ' + STORIES.length * 3);
      const pb = F.q('[data-act="print"]');
      if (pb) { pb.disabled = !j.fits; pb.classList.toggle('ready', j.fits); }
      const ub = F.q('[data-act="undo"]'); if (ub) ub.disabled = !G.undo.length;
    }

    // ---- keys: a cursor over what can be struck
    function targets() { if (!G || !G.lay) return []; const out = []; const seen = new Set(); G.lay.words.forEach(w => { if (w.ph && !seen.has(w.ph)) { seen.add(w.ph); out.push({ ph: w.ph, k: w.k, alt: w.alt }); } }); markEls.forEach((e, id) => out.push({ back: id, e })); return out; }
    function paintCursor() {
      F.qa('.le-cur').forEach(e => e.classList.remove('le-cur'));
      if (cursor < 0) return;
      const tg = targets()[cursor]; if (!tg) return;
      if (tg.back && tg.e) tg.e.classList.add('le-cur');
      else spans.forEach(e => { if (e.dataset.ph && chain(e.dataset.ph).includes(tg.ph)) e.classList.add('le-cur'); });
    }
    function keys(k) {
      if (view === 'press') { morningNow(); return true; }
      if (view === 'morning') {
        if (k === 'Enter' || k === 'n' || k === ' ') { (G.res && G.res.honest ? next : () => again(true))(); return true; }
        if (k === 'r' || k === 'undo') { again(!G.res.honest); return true; }
        return false;
      }
      if (view !== 'desk' && view !== 'dl') return false;
      const tg = targets();
      if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'Tab') { cursor = Math.min(tg.length - 1, cursor + 1); paintCursor(); return true; }
      if (k === 'ArrowLeft' || k === 'ArrowUp') { cursor = Math.max(0, cursor - 1); paintCursor(); return true; }
      if ((k === ' ' || k === 'x') && tg[cursor]) { const t = tg[cursor]; if (t.back) unstrike([t.back]); else if (t.alt) unstrike([t.ph]); else strike([t.ph]); cursor = Math.min(cursor, targets().length - 1); paintCursor(); if (!dl) fuseCheck(); return true; }
      if (k === 'undo' || k === 'u' || k === 'Backspace') { undo(); return true; }
      if ((k === 'Enter' || k === 'p') && !dl) { print(); return true; }
      return false;
    }

    // ---- Deadline: sentence after sentence
    function dlStart(daily) {
      F.unsheet();
      const day = K.dayKey(), r = K.rng(daily ? 'le-daily-' + day : 'le-' + Date.now()), all = pool();
      const easy = r.shuffle(all.filter(x => !x.traps)), hard = r.shuffle(all.filter(x => x.traps));
      const order = easy.slice(0, 3).concat(r.shuffle(easy.slice(3).concat(hard)));
      dl = { daily, day, order, k: -1, t: 30, n: 0, streak: 0, counted: daily && D.state.daily[day] != null, over: false };
      view = 'dl'; morningEl.hidden = true; pressEl.hidden = true; paper.hidden = false; stage.classList.add('dl'); fuseStop();
      F.q('.le-ed').textContent = daily ? 'Daily' : 'Deadline';
      paintBar(); dlNext();
      dlLoop.start();
      F.later(() => F.coach('Cut each sentence past the red tick', 'dl', { at: 'top' }), 200);
    }
    function dlNext() {
      dl.k++;
      const it = dl.order[dl.k % dl.order.length], L = build({ id: it.id, h: '', t: it.t, x: it.x, over: 0 });
      G = { i: G ? G.i : P.at, s: STORIES[it.n], L, room: 99, cut: new Set(), undo: [], combo: 0, fs: 20, colW: 300, lay: null, pos: {}, it };
      head.textContent = curl(STORIES[it.n].h);
      clearSpans(); ruler.hidden = false; size(); render(false); hud();
      paper.classList.remove('slide'); void paper.offsetWidth; paper.classList.add('slide');
      dl.setT = 0;
    }
    const lenOf = cut => { const lay = layout(G.L, cut, 999); const w = lay.words[lay.words.length - 1]; return w ? w.x + w.w : 0; };
    function dlRuler() {
      if (!G || !G.it) return;
      const full = lenOf(new Set()), now = lenOf(G.cut), goal = full - G.it.need;
      F.q('.le-fill').style.width = (now / full * 100).toFixed(1) + '%';
      F.q('.le-tick').style.left = (goal / full * 100).toFixed(1) + '%';
      const left = Math.max(0, Math.ceil((now - goal) / 0.47));
      F.q('.le-tick b').textContent = left ? '−' + left : '';
      ruler.classList.toggle('ok', now <= goal + 1e-6);
      G.dlFits = now <= goal + 1e-6;
    }
    function dlAfter() { hud(); dl.setT = G.dlFits ? 0.35 : 0; }
    const dlLoop = F.loop(dt => {
      if (!dl || dl.over || F.busy) return;
      dl.t -= dt;
      if (G.dlFits && !stroke && dl.setT > 0) { dl.setT -= dt; if (dl.setT <= 0) dlSet(); }
      if (Math.floor(dl.t * 4) !== dl.lastQ) { dl.lastQ = Math.floor(dl.t * 4); hud(); if (dl.t < 5 && dl.t > 0 && Math.floor(dl.t) !== dl.lastS) { dl.lastS = Math.floor(dl.t); F.play('tick'); } }
      if (dl.t <= 0) dlEnd(false);
    });
    function dlSet() {
      const j = judge(G.L, G.cut, 99);
      if (!j.honest) {
        const r = G.L.rules[j.fired[0]];
        dl.streak = 0; F.play('bad'); F.buzz(30);
        F.flash(r.says, 1300, 0.12);
        paper.classList.remove('shake'); void paper.offsetWidth; paper.classList.add('shake');
      } else {
        dl.n++; dl.streak++; F.coach.done();
        const add = (P.diff === 2 ? 3 : P.diff === 0 ? 6 : 4) + (j.gem && G.L.gem ? 1 : 0);
        dl.t += add; F.play('coin', { up: Math.min(12, dl.streak) });
        F.flash('+' + add + ' s', 600, 0.12);
      }
      dlNext();
    }
    function dlEnd(quit) {
      if (!dl || dl.over) return;
      dl.over = true; dlLoop.stop();
      const n = dl.n, best = D.state.dl, isBest = n > best;
      if (isBest) D.state.dl = n;
      if (dl.daily && !dl.counted) { D.state.daily[dl.day] = n; K.daily(ID, n + ' set'); }
      D.state.u = Date.now(); D.save();
      if (quit && !n) { load(P.at, { cut: [] }); return; }
      F.play(isBest ? 'win' : 'lose');
      let chose = 0;
      F.result({ title: dl.daily ? 'Daily deadline' : 'Deadline', stars: null, rows: [['Set', String(n), isBest], ['Best', String(Math.max(best, n))]], party: isBest && n > 2,
        buttons: [{ label: 'Stories', run: () => { chose = 1; } }, { label: 'Again', go: true, run: () => { chose = 2; } }],
        closed: () => { const daily = dl && dl.daily; F.later(() => { if (chose === 2) dlStart(daily); else load(P.at, { cut: (P.cut && P.cut.cut) || [], quiet: true }); }, 0); } });
    }

    // ---- stories, settings
    function levels() {
      const op = unlocked(D.state.st), today = D.state.daily[K.dayKey()];
      const cells = STORIES.map((s, i) => { const st = D.state.st[s.id] | 0, can = op[s.id]; return `<button type="button" class="ck-cell le-cell${st >= 2 ? ' done' : ''}" data-i="${i}" ${can ? '' : 'disabled'} ${G && !dl && G.i === i ? 'aria-current="true"' : ''}><b>${i + 1}</b>${can ? K.stars(st) : K.icon('lock')}</button>`; }).join('');
      const sh = F.sheet({ title: 'Stories', html: `<div class="ck-btns le-modes"><button type="button" class="ck-b go" data-m="dl">${K.icon('timer')}Deadline</button><button type="button" class="ck-b" data-m="daily">${K.icon('calendar')}Daily${today != null ? ': ' + today : ''}</button></div>
        <p class="le-best">Deadline best: ${D.state.dl}</p><div class="ck-cells le-cells">${cells}</div>` });
      sh.body.addEventListener('click', e => {
        const m = e.target.closest('[data-m]'); if (m) { sh.close(); dlStart(m.dataset.m === 'daily'); return; }
        const c = e.target.closest('[data-i]'); if (c && !c.disabled) { sh.close(); const i = +c.dataset.i; F.later(() => load(i), 0); }
      });
    }
    function settings() {
      const sh = F.sheet({ title: 'Settings', html: '<div class="ck-fields le-set"></div>', buttons: [{ label: 'Start over', no: true, run: () => { startOver(); return false; } }, { label: 'Done', go: true }] });
      const box = sh.q('.le-set');
      box.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => F.setSound(v) }));
      const lab = K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, 'Difficulty')]);
      lab.append(K.seg({ options: [[0, 'Easy'], [1, 'Normal'], [2, 'Hard']], value: P.diff, onChange: v => { P.set('diff', +v); if (G && !dl && view === 'desk') load(G.i, { cut: [...G.cut], quiet: true }); } }));
      box.append(lab);
      box.append(K.toggle({ label: 'Press rolls by itself', value: !!P.auto, onChange: v => { P.set('auto', v ? 1 : 0); } }));
    }
    function startOver() {
      F.confirm({ title: 'Start over?', text: 'All stars and bests go.', ok: 'Start over', no: true }).then(yes => {
        if (!yes) return;
        D.state = clean({}); D.save(); P.set('cut', null); F.unsheet(); load(0);
      });
    }

    function relayout() {
      if (!G) return;
      if (view === 'morning') { const sw = morningEl.clientWidth; if (sw) morning(G.res); return; }
      clearSpans(); size(); render(false);
    }

    // ---- open where the player was
    const at = K.clamp(P.at | 0, 0, STORIES.length - 1), saved = P.cut && P.cut.id === STORIES[at].id ? P.cut.cut : [];
    F.peek = () => ({ view, i: G && G.i, id: G && G.s.id, cut: G ? [...G.cut] : [], j: G && G.j, room: G && G.room, lines: G && G.lay && G.lay.lines, best: G && !dl ? solve(G.L, G.room).best : null, dl: dl ? { n: dl.n, t: dl.t, need: G.it && G.it.need, fits: G.dlFits } : null, st: Object.assign({}, D.state.st), fs: G && G.fs,
      rect: id => { const e = [...spans.values()].find(x => x.dataset.ph === id) ; if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + Math.min(r.width / 2, 24), r.top + r.height / 2]; },
      words: id => [...spans.values()].filter(x => x.dataset.ph && chain(x.dataset.ph).includes(id)).map(x => { const r = x.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }),
      mark: id => { const e = markEls.get(id); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; } });
    F.later(() => load(at, { cut: saved }), 0);
  }

  // =========================================================================
  // Pictures, all drawn here
  // =========================================================================
  function drawPress(g, w, h, t) {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#2a2622'; g.fillRect(0, h * 0.25, w, h * 0.75);
    const r = h * 0.2, sp = t * 14;
    [[w * 0.3, h * 0.5, 1], [w * 0.7, h * 0.5, -1]].forEach(([x, y, dir]) => {
      g.fillStyle = '#6b6257'; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 2;
      for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + sp * dir; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3); g.lineTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9); g.stroke(); }
    });
    // pages flying out
    for (let i = 0; i < 4; i++) {
      const k = ((t * 1.6 + i / 4) % 1), x = w * (0.1 + k * 0.85), y = h * 0.78 - Math.sin(k * 3.14) * h * 0.18;
      g.fillStyle = '#efe7d6'; g.save(); g.translate(x, y); g.rotate((k - 0.5) * 0.4); g.fillRect(-14, -9, 28, 18); g.fillStyle = '#555'; g.fillRect(-10, -5, 20, 2); g.fillRect(-10, -1, 14, 1.5); g.fillRect(-10, 2, 17, 1.5); g.restore();
    }
  }

  const SKIN = ['#f1c9a5', '#d9a47c', '#b07a52', '#8a5a3b', '#5e3d29'], HAIR = ['#2b2118', '#6b4426', '#c9a25c', '#9a9a9a', '#a3412a', '#e6e2da'], SHIRT = ['#4f7cac', '#b5523b', '#5d8a5a', '#8a6bb0', '#c98f2a', '#3f4f63'];
  function drawMorning(g, w, h, t, lie, seed, headline) {
    const r = K.rng(seed), skin = r.pick(SKIN), hair = r.pick(HAIR), shirt = r.pick(SHIRT), bald = r() < 0.2, specs = r() < 0.6;
    const ease = x => (x < 0 ? 0 : x > 1 ? 1 : 1 - Math.pow(1 - x, 3));
    g.clearRect(0, 0, w, h);
    // the kitchen: wall, window with the morning, table
    g.fillStyle = '#f4e7cf'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ead9bb'; for (let x = 0; x < w; x += 22) g.fillRect(x, 0, 11, h * 0.72);
    const wx = w * 0.62, wy = h * 0.08, ww = w * 0.3, wh = h * 0.36;
    g.fillStyle = '#bfe0f2'; g.fillRect(wx, wy, ww, wh);
    g.fillStyle = '#ffd866'; g.beginPath(); g.arc(wx + ww * 0.7, wy + wh * 0.62, wh * 0.2, 0, 6.283); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(wx, wy, ww, wh); g.beginPath(); g.moveTo(wx + ww / 2, wy); g.lineTo(wx + ww / 2, wy + wh); g.moveTo(wx, wy + wh / 2); g.lineTo(wx + ww, wy + wh / 2); g.stroke();
    const ty = h * 0.72;
    // the reader
    const s = Math.min(w, h * 1.3) / 330, cx = w * 0.4, jolt = lie ? ease((t - 0.35) * 6) : 0, shake = lie && t > 0.35 && t < 0.75 ? Math.sin(t * 90) * 3 * s : 0;
    const sip = lie ? 0 : ease((t - 0.3) * 2.2) * (1 - ease((t - 1.8) * 2));
    g.save(); g.translate(shake, -jolt * 6 * s);
    g.fillStyle = shirt; g.beginPath(); g.ellipse(cx, ty + 10 * s, 62 * s, 58 * s, 0, 3.14, 6.283); g.fill();
    const hx = cx, hy = ty - 88 * s - sip * 4 * s;
    g.fillStyle = skin; g.beginPath(); g.arc(hx, hy, 34 * s, 0, 6.283); g.fill();
    if (!bald) { g.fillStyle = hair; g.beginPath(); g.arc(hx, hy - 4 * s, 35 * s, 3.3, 6.12); g.fill(); g.beginPath(); g.arc(hx - 25 * s, hy - 10 * s, 12 * s, 0, 6.283); g.fill(); g.beginPath(); g.arc(hx + 26 * s, hy - 12 * s, 11 * s, 0, 6.283); g.fill(); }
    // eyes: content and closed while sipping, round and wide on a lie
    g.strokeStyle = '#2a211b'; g.fillStyle = '#2a211b'; g.lineWidth = 2.4 * s; g.lineCap = 'round';
    [-12, 12].forEach(dx => {
      const ex = hx + dx * s, ey = hy + 2 * s;
      if (lie && jolt > 0.2) { g.fillStyle = '#fff'; g.beginPath(); g.arc(ex, ey, 8 * s * jolt, 0, 6.283); g.fill(); g.stroke(); g.fillStyle = '#2a211b'; g.beginPath(); g.arc(ex, ey, 3 * s, 0, 6.283); g.fill(); }
      else if (sip > 0.4) { g.beginPath(); g.arc(ex, ey, 5 * s, 3.4, 6.0); g.stroke(); }
      else { g.beginPath(); g.arc(ex, ey, 2.6 * s, 0, 6.283); g.fill(); }
      if (specs) { g.strokeStyle = '#3c3c3c'; g.lineWidth = 1.6 * s; g.beginPath(); g.arc(ex, ey, 9 * s, 0, 6.283); g.stroke(); g.strokeStyle = '#2a211b'; g.lineWidth = 2.4 * s; }
    });
    if (specs) { g.strokeStyle = '#3c3c3c'; g.lineWidth = 1.6 * s; g.beginPath(); g.moveTo(hx - 3 * s, hy + 2 * s); g.lineTo(hx + 3 * s, hy + 2 * s); g.stroke(); }
    g.strokeStyle = '#2a211b'; g.lineWidth = 2.4 * s;
    if (lie && jolt > 0.2) { g.fillStyle = '#5a2a22'; g.beginPath(); g.ellipse(hx, hy + 18 * s, 6 * s, 8 * s * jolt, 0, 0, 6.283); g.fill(); }
    else if (!lie && t > 1.6) { g.beginPath(); g.arc(hx, hy + 12 * s, 8 * s, 0.3, 2.84); g.stroke(); }
    else { g.beginPath(); g.moveTo(hx - 6 * s, hy + 18 * s); g.lineTo(hx + 6 * s, hy + 18 * s); g.stroke(); }
    g.restore();
    // the newspaper, held low, with the headline
    const pw = 118 * s, ph = 74 * s, px = cx - pw - 6 * s, py = ty - 40 * s + (lie ? -jolt * 10 * s : 0);
    g.save(); g.translate(px + pw / 2 + shake, py + ph / 2); g.rotate(-0.08 - jolt * 0.12);
    g.fillStyle = '#f7f2e6'; g.fillRect(-pw / 2, -ph / 2, pw, ph); g.strokeStyle = '#c9bea8'; g.lineWidth = 1; g.strokeRect(-pw / 2, -ph / 2, pw, ph);
    g.fillStyle = '#1d1b18'; g.font = 'bold ' + Math.max(8, 9 * s) + 'px ' + FONT; g.textAlign = 'center'; g.fillText('The Oriel Ledger', 0, -ph / 2 + 12 * s);
    g.fillRect(-pw / 2 + 6 * s, -ph / 2 + 16 * s, pw - 12 * s, 1.2);
    g.font = 'bold ' + Math.max(8, 10 * s) + 'px ' + FONT; wrapText(g, headline, 0, -ph / 2 + 29 * s, pw - 14 * s, 11 * s, 2);
    g.fillStyle = '#8f877a'; for (let i = 0; i < 3; i++) g.fillRect(-pw / 2 + 8 * s, -ph / 2 + 48 * s + i * 7 * s, pw - 16 * s - (i === 2 ? 30 * s : 0), 2.2 * s);
    g.restore();
    // hands on the paper
    g.fillStyle = skin; g.beginPath(); g.arc(px + 8 * s, py + ph * 0.6, 9 * s, 0, 6.283); g.fill();
    // the table and the mug
    g.fillStyle = '#9a6b43'; g.fillRect(0, ty, w, h - ty); g.fillStyle = '#7d5434'; g.fillRect(0, ty, w, 5 * s);
    const mx0 = cx + 70 * s, my0 = ty - 2 * s, mx = mx0 + (hx + 22 * s - mx0) * sip, my = my0 + (hy + 30 * s - my0) * sip;
    if (sip > 0.02) { g.strokeStyle = shirt; g.lineWidth = 16 * s; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx + 40 * s, ty - 10 * s); g.lineTo(mx - 6 * s, my - 6 * s); g.stroke(); }
    g.fillStyle = '#fbfbf8'; g.strokeStyle = '#2a211b'; g.lineWidth = 1.6 * s;
    g.beginPath(); g.rect(mx - 13 * s, my - 26 * s, 26 * s, 26 * s); g.fill(); g.stroke();
    g.beginPath(); g.arc(mx + 15 * s, my - 13 * s, 6 * s, -1.4, 1.4); g.stroke();
    g.fillStyle = '#c0392b'; g.fillRect(mx - 13 * s, my - 18 * s, 26 * s, 4 * s);
    if (!lie) {
      g.strokeStyle = 'rgba(120,110,100,.55)'; g.lineWidth = 2 * s;
      for (let i = 0; i < 3; i++) { const o = (t * 0.8 + i / 3) % 1; g.globalAlpha = 1 - o; g.beginPath(); g.moveTo(mx - 6 * s + i * 6 * s, my - 30 * s - o * 20 * s); g.quadraticCurveTo(mx - 10 * s + i * 6 * s, my - 38 * s - o * 20 * s, mx - 6 * s + i * 6 * s, my - 44 * s - o * 20 * s); g.stroke(); }
      g.globalAlpha = 1;
    } else if (t > 0.35) {
      // the coffee goes everywhere
      const k = ease((t - 0.35) * 2.5);
      g.fillStyle = '#6b3f1f';
      for (let i = 0; i < 14; i++) { const a = -0.9 + i * 0.13, d = k * (60 + (i * 37) % 50) * s; g.beginPath(); g.arc(hx + 10 * s + Math.cos(a) * d, hy + 18 * s + Math.sin(a) * d * 0.6 + k * k * 30 * s, (2 + (i % 3)) * s, 0, 6.283); g.fill(); }
    }
  }
  function wrapText(g, text, x, y, maxW, lh, maxLines) {
    const words = String(text).split(' '); let line = '', n = 0;
    for (let i = 0; i < words.length; i++) {
      const tr = line ? line + ' ' + words[i] : words[i];
      if (g.measureText(tr).width > maxW && line) { g.fillText(line, x, y + n * lh); n++; line = words[i]; if (n >= maxLines) return; } else line = tr;
    }
    if (line && n < maxLines) g.fillText(line, x, y + n * lh);
  }

  // what the reader now believes, drawn small: ink lines over a few flat colors
  function drawProp(g, kind, x, y, R) {
    g.clearRect(0, 0, 200, 200);
    g.save(); g.translate(x, y); g.scale(R / 25, R / 25);
    g.lineWidth = 1.8; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#1d1b18';
    const fill = (c, f) => { g.fillStyle = c; g.beginPath(); f(); g.fill(); g.stroke(); };
    const line = (...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
    const circ = (cx, cy, r) => g.arc(cx, cy, r, 0, 6.283);
    const P = {
      horse() { fill('#a8743f', () => g.ellipse(-2, 4, 14, 8, 0, 0, 6.283)); fill('#a8743f', () => { g.moveTo(8, 0); g.lineTo(16, -14); g.lineTo(22, -12); g.lineTo(13, 4); g.closePath(); }); line(-12, 10, -13, 20); line(-5, 11, -5, 20); line(4, 11, 4, 20); line(9, 10, 10, 20); g.fillStyle = '#4a2f18'; g.beginPath(); g.moveTo(15, -15); g.lineTo(9, -4); g.lineTo(12, -4); g.lineTo(17, -13); g.fill(); line(-16, 2, -21, 8); fill('#c0392b', () => g.rect(-6, -18, 10, 6)); fill('#c0392b', () => g.rect(-9, -12, 16, 2)); },
      radio() { fill('#b5523b', () => g.rect(-17, -8, 34, 22)); fill('#efe7d6', () => circ(-7, 3, 6)); fill('#efe7d6', () => g.rect(4, -3, 9, 10)); line(-10, -8, -18, -20); line(-16, 3, -15, 3); [0, 1, 2].forEach(i => { g.beginPath(); g.arc(18, 0, 5 + i * 4, -0.6, 0.6); g.stroke(); }); },
      pie() { fill('#e2b36b', () => { g.arc(0, 2, 19, 3.14, 6.283); g.closePath(); }); fill('#e2b36b', () => g.rect(-19, 2, 38, 7)); line(-12, -8, 12, -8); line(-16, -2, 16, -2); line(-6, -14, -8, 2); line(6, -14, 8, 2); fill('#c0392b', () => circ(0, -6, 3)); },
      glasses() { fill('#cfe6f3', () => circ(-10, 0, 9)); fill('#cfe6f3', () => circ(10, 0, 9)); line(-2, -1, 2, -1); line(-19, -2, -24, -6); line(19, -2, 24, -6); },
      maze() { g.strokeStyle = '#1d1b18'; [18, 12, 6].forEach((r, i) => { g.beginPath(); g.moveTo(-r + (i % 2 ? 4 : 0), -r); g.lineTo(r, -r); g.lineTo(r, r); g.lineTo(-r, r); g.lineTo(-r, -r + 5); g.stroke(); }); fill('#8a6b4a', () => g.ellipse(9, 14, 5, 3, 0, 0, 6.283)); fill('#fff', () => g.rect(-20, 13, 7, 8)); },
      hotdog() { fill('#e8b46a', () => g.ellipse(0, 4, 21, 8, 0, 0, 6.283)); fill('#b3412a', () => g.ellipse(0, 0, 23, 5, 0, 0, 6.283)); g.strokeStyle = '#e6c22e'; g.beginPath(); for (let i = -16; i <= 16; i += 4) g.lineTo(i, i % 8 ? -2 : 1); g.stroke(); },
      money() { fill('#b9a36a', () => { g.moveTo(-14, -6); g.quadraticCurveTo(-20, 20, 0, 20); g.quadraticCurveTo(20, 20, 14, -6); g.closePath(); }); fill('#b9a36a', () => { g.moveTo(-8, -6); g.lineTo(-12, -16); g.lineTo(12, -16); g.lineTo(8, -6); g.closePath(); }); g.fillStyle = '#2d5e2a'; g.font = 'bold 18px Georgia'; g.textAlign = 'center'; g.fillText('$', 0, 13); },
      bridge() { fill('#8fb9d6', () => g.rect(-24, 8, 48, 12)); g.strokeStyle = '#1d1b18'; line(-24, -4, -6, -4, -2, 4); line(2, 10, 6, -4, 24, -4); line(-18, -4, -18, 8); line(18, -4, 18, 8); fill('#6aa84f', () => circ(-2, 13, 4)); fill('#6aa84f', () => circ(5, 15, 3.5)); },
      whistle() { fill('#c9c9c9', () => { g.moveTo(-18, -6); g.lineTo(6, -6); g.arc(8, 4, 10, -1.6, 3.4); g.lineTo(-18, 2); g.closePath(); }); line(10, -16, 14, -22); line(16, -12, 22, -16); line(18, -6, 24, -6); },
      ufo() { g.fillStyle = 'rgba(255,224,102,.6)'; g.beginPath(); g.moveTo(-8, 2); g.lineTo(8, 2); g.lineTo(16, 22); g.lineTo(-16, 22); g.fill(); fill('#9fd7c7', () => g.ellipse(0, -6, 9, 8, 0, 3.14, 6.283)); fill('#a5a5b5', () => g.ellipse(0, -2, 22, 6, 0, 0, 6.283)); [-12, 0, 12].forEach(dx => fill('#ffd866', () => circ(dx, -1, 1.8))); },
      crown() { fill('#e6c22e', () => { g.moveTo(-18, 10); g.lineTo(-20, -10); g.lineTo(-9, 0); g.lineTo(0, -14); g.lineTo(9, 0); g.lineTo(20, -10); g.lineTo(18, 10); g.closePath(); }); fill('#c0392b', () => circ(0, 4, 3)); },
      melt() { fill('#6b3f1f', () => { g.moveTo(-14, 16); g.quadraticCurveTo(-16, -12, 0, -16); g.quadraticCurveTo(16, -12, 14, 16); g.quadraticCurveTo(20, 22, 24, 20); g.lineTo(-24, 20); g.quadraticCurveTo(-18, 22, -14, 16); }); g.fillStyle = '#fff'; g.beginPath(); circ(-5, -4, 2.5); circ(5, -4, 2.5); g.fill(); g.strokeStyle = '#fff'; g.beginPath(); g.arc(0, 6, 5, 3.4, 6.0); g.stroke(); },
      bear() { fill('#7a5232', () => circ(-12, -12, 6)); fill('#7a5232', () => circ(12, -12, 6)); fill('#7a5232', () => circ(0, 0, 16)); fill('#c69a6a', () => g.ellipse(0, 6, 7, 5, 0, 0, 6.283)); g.fillStyle = '#1d1b18'; g.beginPath(); circ(-6, -3, 2); circ(6, -3, 2); circ(0, 4, 2); g.fill(); },
      fire() { fill('#e8742c', () => { g.moveTo(-14, 18); g.quadraticCurveTo(-20, -2, -6, -10); g.quadraticCurveTo(-6, 0, 0, -20); g.quadraticCurveTo(10, -6, 8, 0); g.quadraticCurveTo(16, -4, 14, 4); g.quadraticCurveTo(20, 14, 14, 18); g.closePath(); }); fill('#ffd866', () => { g.moveTo(-6, 18); g.quadraticCurveTo(-8, 6, 0, 0); g.quadraticCurveTo(8, 8, 6, 18); g.closePath(); }); },
      tuba() { fill('#e6c22e', () => { g.moveTo(4, -18); g.lineTo(22, -22); g.lineTo(22, -8); g.lineTo(6, -10); g.closePath(); }); fill('#e6c22e', () => g.ellipse(-4, 6, 13, 14, 0, 0, 6.283)); fill('#fff7d6', () => g.ellipse(-4, 6, 6, 7, 0, 0, 6.283)); line(-18, -6, -24, -10); [-16, -20].forEach(yy => { g.beginPath(); g.arc(-22, yy, 2, 0, 6.283); g.stroke(); }); },
      faucet() { fill('#b9c2c9', () => g.rect(-20, -14, 22, 8)); fill('#b9c2c9', () => g.rect(-4, -14, 8, 16)); fill('#b9c2c9', () => g.rect(-16, -20, 8, 6)); fill('#5aa0d8', () => g.ellipse(0, 12, 3, 5, 0, 0, 6.283)); g.fillStyle = '#2d5e2a'; g.font = 'bold 16px Georgia'; g.fillText('$', 9, 18); },
      pumpkin() { fill('#e8892c', () => g.ellipse(0, 4, 21, 15, 0, 0, 6.283)); g.beginPath(); g.ellipse(0, 4, 8, 15, 0, 0, 6.283); g.stroke(); fill('#4f7a2c', () => g.rect(-2, -16, 5, 8)); },
      goat() { fill('#e9e4da', () => g.ellipse(-4, 6, 14, 8, 0, 0, 6.283)); fill('#e9e4da', () => g.ellipse(13, -6, 6, 8, 0.4, 0, 6.283)); line(10, -13, 6, -20); line(14, -14, 16, -21); line(-12, 13, -12, 21); line(2, 13, 2, 21); fill('#f7f2e6', () => g.rect(16, -2, 9, 7)); g.fillStyle = '#1d1b18'; g.fillRect(17, 0, 6, 1); g.fillRect(17, 2, 5, 1); },
      dog() { fill('#3b3028', () => g.ellipse(-2, 6, 15, 9, 0, 0, 6.283)); fill('#3b3028', () => circ(14, -6, 9)); fill('#3b3028', () => g.ellipse(9, -6, 4, 8, 0.3, 0, 6.283)); line(-12, 13, -12, 21); line(6, 13, 6, 21); g.fillStyle = '#fff'; g.beginPath(); circ(17, -8, 1.8); g.fill(); line(-16, 2, -22, -4); },
      mill() { fill('#9a8a78', () => g.rect(-20, -2, 30, 20)); fill('#9a8a78', () => g.rect(4, -18, 6, 16)); g.fillStyle = '#c8c0b4'; g.beginPath(); circ(8, -22, 4); circ(13, -26, 5); g.fill(); fill('#e2574c', () => { g.moveTo(16, 4); g.bezierCurveTo(16, -2, 24, -2, 24, 4); g.bezierCurveTo(24, 8, 18, 12, 16, 16); g.bezierCurveTo(14, 12, 8, 8, 8, 4); g.bezierCurveTo(8, -2, 16, -2, 16, 4); }); },
      duck() { fill('#f2d14b', () => g.ellipse(-2, 6, 15, 9, 0, 0, 6.283)); fill('#f2d14b', () => circ(10, -8, 7)); fill('#e8892c', () => { g.moveTo(16, -8); g.lineTo(24, -6); g.lineTo(16, -4); g.closePath(); }); g.fillStyle = '#1d1b18'; g.beginPath(); circ(12, -10, 1.5); g.fill(); line(-14, 14, 14, 14); line(-20, 10, -16, 8); g.strokeStyle = '#c0392b'; g.lineWidth = 3; line(-22, -20, 22, 20); },
      fish() { fill('#7fa7c1', () => g.ellipse(-2, 0, 16, 9, 0, 0, 6.283)); fill('#7fa7c1', () => { g.moveTo(12, 0); g.lineTo(22, -9); g.lineTo(22, 9); g.closePath(); }); g.fillStyle = '#1d1b18'; g.beginPath(); circ(-11, -2, 1.8); g.fill(); fill('#fbfbf8', () => g.ellipse(-4, 20, 20, 3, 0, 0, 6.283)); line(-18, 12, -18, 20); line(18, 12, 18, 18); },
      donut() { fill('#d79b5b', () => circ(0, 0, 19)); fill('#f19bb6', () => circ(0, 0, 15)); fill('#f4e7cf', () => circ(0, 0, 6)); g.lineWidth = 2.2; [['#fff', -9, -8], ['#7fa7c1', 8, -9], ['#e6c22e', 10, 6], ['#fff', -8, 9]].forEach(([c, a, b]) => { g.strokeStyle = c; line(a, b, a + 3, b + 2); }); g.strokeStyle = '#1d1b18'; g.fillStyle = '#1d1b18'; g.beginPath(); circ(-4, -10, 1.3); circ(4, -10, 1.3); g.fill(); },
      robot() { fill('#b9c2c9', () => g.rect(-12, -16, 24, 16)); fill('#b9c2c9', () => g.rect(-16, 2, 32, 14)); g.fillStyle = '#5aa0d8'; g.fillRect(-7, -11, 4, 4); g.fillRect(3, -11, 4, 4); line(0, -16, 0, -22); fill('#c0392b', () => circ(0, -23, 2)); fill('#3a3a3a', () => circ(-10, 18, 5)); fill('#3a3a3a', () => circ(10, 18, 5)); g.strokeStyle = '#4f7a2c'; line(18, 18, 20, 10); line(22, 18, 24, 12); },
      grid() { fill('#fbfbf8', () => g.rect(-18, -18, 36, 36)); g.fillStyle = '#1d1b18'; [[0, 1], [2, 0], [3, 2], [1, 3]].forEach(([a, b]) => g.fillRect(-18 + a * 9, -18 + b * 9, 9, 9)); g.lineWidth = 1; for (let i = 1; i < 4; i++) { line(-18 + i * 9, -18, -18 + i * 9, 18); line(-18, -18 + i * 9, 18, -18 + i * 9); } g.lineWidth = 2.5; g.strokeStyle = '#c0392b'; line(-20, -20, 20, 20); line(20, -20, -20, 20); },
      snow() { fill('#fbfbf8', () => circ(0, 10, 12)); fill('#fbfbf8', () => circ(0, -10, 9)); fill('#e8892c', () => { g.moveTo(2, -10); g.lineTo(14, -8); g.lineTo(2, -7); g.closePath(); }); g.fillStyle = '#1d1b18'; g.beginPath(); circ(-3, -13, 1.4); circ(3, -13, 1.4); g.fill(); g.beginPath(); g.ellipse(-10, -16, 6, 3, -0.3, 0, 6.283); g.stroke(); g.beginPath(); g.ellipse(10, -16, 6, 3, 0.3, 0, 6.283); g.stroke(); },
      light() { g.fillStyle = 'rgba(255,224,102,.7)'; g.beginPath(); g.moveTo(0, -14); g.lineTo(24, -22); g.lineTo(24, -6); g.fill(); g.beginPath(); g.moveTo(0, -14); g.lineTo(-24, -22); g.lineTo(-24, -6); g.fill(); fill('#fbfbf8', () => { g.moveTo(-8, 20); g.lineTo(-5, -10); g.lineTo(5, -10); g.lineTo(8, 20); g.closePath(); }); fill('#c0392b', () => g.rect(-6, 0, 12, 5)); fill('#ffd866', () => g.rect(-5, -17, 10, 7)); fill('#c0392b', () => { g.moveTo(-7, -17); g.lineTo(0, -23); g.lineTo(7, -17); g.closePath(); }); },
      candy() { fill('#6b3f1f', () => g.rect(-16, -10, 32, 20)); g.strokeStyle = '#3d2210'; line(-5, -10, -5, 10); line(6, -10, 6, 10); line(-16, 0, 16, 0); g.strokeStyle = '#1d1b18'; fill('#fbfbf8', () => { g.moveTo(14, -22); g.lineTo(24, -18); g.lineTo(20, -8); g.lineTo(12, -12); g.closePath(); }); }
    };
    (P[kind] || P.crown)();
    g.restore();
  }

  Cade.registerWidget({
    name: 'Last Edition',
    description: 'Strike words with a blue pencil until the article fits the page, without making it say anything false',
    icon: '🗞️',
    tags: 'game,words,news,editing,newspaper,pencil,puzzle,deadline,daily',
    open: start
  });
})();
