/* The Cabinet: one thing kept from every story, and a jar for the buttons.
 * (a UMD script: window.__KeepersCabinet; the pure parts are tested by keepers-lobby.test.js)
 *
 *   KEEPS     what each story leaves you: { year, letter, name, keeper, label, thing (a painted one) | svg (drawn, 0 0 100 100) }
 *   WORD      what the letters under them say, in the order of the years
 *   TREATS    what the jar brings, at so many buttons
 *   screen(K) the cabinet; card(K, id) one thing in it; offer(K, id) → html for the end of a story
 *   keepAll(K) puts away what was earned before there was a cabinet
 */
(function (root) {
  'use strict';
  var KEEPS = {
    knell: { year: 1881, letter: 'T', name: 'A page of the drowned register', keeper: 'Keeper of the Eighty-Second', label: 'January 2. “Girl. Born yesterday.” Hold the lamp low, and from the side.',
      svg: '<g transform="scale(2.0833)"><path d="M8 6.5q8-2.5 15-.5t17-.8l1.6 35.3q-8 2-16.6.6T7.4 42z" fill="#d9c39a" stroke="#7c5f38" stroke-width="1.4" stroke-linejoin="round"/><path d="M8.6 33q9 1.6 15.6-1.8t16.8 1.2l.4 8.1q-8 2-16.6.6T7.4 42z" fill="#b59a6c" opacity=".55"/><path d="M13 12.5h22M13 17h18M13 21.5h20" stroke="#a88c5f" stroke-width="1.3" stroke-linecap="round" opacity=".7"/><path d="M13 27.5q2-2.2 3.6 0t3.6 0 3.6 0 3.6 0 3.6 0 3.6 0" fill="none" stroke="#4a3018" stroke-width="1.9" stroke-linecap="round"/><path d="M13 36.5h13" stroke="#a88c5f" stroke-width="1.3" stroke-linecap="round" opacity=".6"/></g>' },
    quartet: { year: 1886, letter: 'O', name: 'The last page', keeper: 'Keeper of Bar 124', label: 'One bar to each of four parts. None of them is any use without the others.',
      svg: '<g transform="scale(2.0833)"><path d="M7.500 7q8-2 16.500-.4t16.800-.6l.7 34.500q-8.500 1.600-17 .2T7 41z" fill="#efe4c6" stroke="#8a6c40" stroke-width="1.400" stroke-linejoin="round"/><path d="M34.500 6.500l6.300-.5.7 34.500-6.500.6z" fill="#d9c79d" opacity=".7"/><g stroke="#8d7a58" stroke-width=".8" opacity=".8"><path d="M11 11.500h26M11 14h26M11 16.500h26M11 20h26M11 22.500h26M11 25h26M11 28.500h26M11 31h26M11 33.500h26"/></g><path d="M34.500 10.500v24" stroke="#5a4628" stroke-width="1.200"/><path d="M37 10.500v24" stroke="#5a4628" stroke-width="2"/><g fill="#33261a"><ellipse cx="17" cy="12.800" rx="2.300" ry="1.700" transform="rotate(-18 17 12.800)"/><ellipse cx="21" cy="22.500" rx="2.300" ry="1.700" transform="rotate(-18 21 22.500)"/><ellipse cx="25" cy="29.800" rx="2.300" ry="1.700" transform="rotate(-18 25 29.800)"/></g><path d="M12 38.300h15" stroke="#a88c5f" stroke-width="1.200" stroke-linecap="round" opacity=".7"/></g>' },
    likeness: { year: 1889, letter: 'T', name: 'The winding key', keeper: 'Keeper of the Key You Can’t Reach', label: 'Twenty-four turns, every evening at six, by somebody else.', thing: 'windkey' },
    vigil: { year: 1893, letter: 'H', name: 'The burned loaf', keeper: 'Keeper of What Was Left on the Plate', label: 'Not to be eaten, by anyone, for anyone.', thing: 'wakeloaf' },
    aurelia: { year: 1934, letter: 'O', name: 'A jar of the sea', keeper: 'Keeper of Half a Pint of Sea', label: 'Filled at Seaholm, off the last train. Class 3 has the other half.', thing: 'sea_jar_full' },
    beacon: { year: 1936, letter: 'R', name: 'The horn button', keeper: 'Keeper of a Button Nobody Came Back For', label: 'Off a long coat. Found on the ladder, in a gale.', thing: 'button' },
    deadair: { year: 1953, letter: 'O', name: 'The Night Clerk, theme', keeper: 'Keeper of the First Eight Bars', label: 'Music by Walter Tullow. To be said out loud, once a year.', thing: 'score' },
    linden: { year: 1966, letter: 'T', name: 'The mended postcard', keeper: 'Keeper of Both Halves', label: 'The Linden Bridge in summer. The tear runs down the middle, where the gate is.', thing: 'postcard' },
    numbers: { year: 1974, letter: 'T', name: 'Tova’s drawing', keeper: 'Keeper of the Weather Alphabet', label: 'Crayon. The bottom row says something, if you know your weather.', thing: 'drawing' },
    ambry: { year: 1987, letter: 'E', name: 'The gray glove', keeper: 'Keeper of the Other Glove', label: 'Left hand. The forefinger has been mended in red, so you’d remember where.', thing: 'grey_glove' },
    longquiet: { year: 2391, letter: 'N', name: 'Osric’s watch', keeper: 'Keeper of Minutes Nobody Can Account For', label: 'It says 3:13, and will not be argued with.',
      svg: '<g transform="scale(2.0833)"><path d="M18 4h12l-1.6 10h-8.8z" fill="#8a5a34" stroke="#4a2f1a" stroke-width="1.6" stroke-linejoin="round"/><path d="M19.6 34h8.8L30 44H18z" fill="#8a5a34" stroke="#4a2f1a" stroke-width="1.6" stroke-linejoin="round"/><path d="M21 38.5h6M22.5 6.5l3 5" stroke="#4a2f1a" stroke-width="1.2" stroke-linecap="round"/><circle cx="24" cy="24" r="12.5" fill="#b9c3c8" stroke="#3e4a50" stroke-width="1.8"/><circle cx="24" cy="24" r="9.6" fill="#fbf7ea" stroke="#3e4a50" stroke-width="1"/><path d="M36.6 24h2.6" stroke="#3e4a50" stroke-width="2.6" stroke-linecap="round"/><path d="M24 15.6v1.6M24 30.8v1.6M15.6 24h1.6M30.8 24h1.6" stroke="#3e4a50" stroke-width="1.2" stroke-linecap="round"/><path d="M24 24l4.7 1M24 24l6.9-1.4" stroke="#1f2a30" stroke-width="1.7" stroke-linecap="round"/><path d="M18 18.6q2-2.2 5-2.6" stroke="#fff" stroke-width="1.4" fill="none" stroke-linecap="round"/></g>' },
    meridian: { year: 1929, letter: 'F', name: 'The dance card', keeper: 'Keeper of Last Dances', label: 'New Year’s Ball, 1909. Twelve dances, all promised to one name. It kept very well in a clock.',
      svg: '<g transform="scale(2.0833)"><path d="M12 5h20a3 3 0 0 1 3 3v32a3 3 0 0 1-3 3H12z" fill="#f4ead2" stroke="#8a6f45" stroke-width="1.4"/><path d="M12 5v38" stroke="#b0453c" stroke-width="2.4"/><path d="M17 11h13" stroke="#c49a45" stroke-width="1.8" stroke-linecap="round"/><path d="M17 17h12M17 21h12M17 25h12M17 29h12M17 33h12M17 37h12" stroke="#8a7a5c" stroke-width="1.1" stroke-linecap="round" stroke-dasharray="7 2 3 2"/><path d="M12 24C4 26 4 38 9 44" fill="none" stroke="#b0453c" stroke-width="1.4" stroke-linecap="round"/><path d="M37 22l3 1.2-6 16-2.6 2-.2-3.2z" fill="#5f7f86" stroke="#2f4d59" stroke-width="1"/></g>' },
    nutshell: { year: 1947, letter: 'G', name: 'The tiny chair', keeper: 'Keeper of Very Small Things', label: 'One chair, the size of a walnut. One leg crooked. Made for somebody who was expected.',
      svg: '<g transform="scale(2.0833)"><ellipse cx="24" cy="42.5" rx="15" ry="2.6" fill="#000" opacity=".12"/><path d="M15 27.5L13.6 41.6M33 27.5L34.4 41.6" stroke="#8a4a2c" stroke-width="2.6" stroke-linecap="round"/><path d="M18.6 26L18 38.4M29.4 26L31.8 38" stroke="#6f3a22" stroke-width="2.2" stroke-linecap="round"/><path d="M14.6 6.5L15.4 25M33.4 6.5L32.6 25" stroke="#a9603a" stroke-width="2.8" stroke-linecap="round"/><rect x="15.2" y="8" width="17.6" height="4" rx="1.6" fill="#b9704a"/><rect x="15.6" y="15" width="16.8" height="3" rx="1.3" fill="#b9704a"/><path d="M12.6 23.6h22.8l1 4.2a1.2 1.2 0 0 1-1.2 1.4H12.8a1.2 1.2 0 0 1-1.2-1.4z" fill="#c98256"/><path d="M12.3 26h23.4" stroke="#e2a67c" stroke-width="1"/><circle cx="34.6" cy="30.2" r="1.7" fill="#f0c04a"/></g>' },
    vanishing: { year: 1912, letter: 'E', name: 'Ticket number 13', keeper: 'Keeper of Unclaimed Cloakroom Tickets', label: 'Checked at five to nine. He said he would not be long. They all say that.',
      svg: '<path d="M12 30h76a4 4 0 0 1 4 4v8a8 8 0 0 0 0 16v8a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4v-8a8 8 0 0 0 0-16v-8a4 4 0 0 1 4-4Z" fill="#f2e6c8" stroke="#6b5a40" stroke-width="2.4" stroke-linejoin="round"/><path d="M33 34v32" stroke="#6b5a40" stroke-width="2" stroke-dasharray="1 6" stroke-linecap="round" fill="none"/><rect x="40" y="37" width="42" height="26" rx="2" fill="none" stroke="#8d2b2b" stroke-width="1.4"/><text x="61" y="58" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="22" fill="#8d2b2b">13</text><path d="M19.6 44.4c3.4-1.2 6-1 9.4-.6L20.4 55.6c3-.7 6-.7 9.2.3M21.8 50h5.2" fill="none" stroke="#3a3028" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>' },
    practice: { year: 0, letter: '', name: 'The card off a lemon cake', keeper: 'Keeper of the Last Slice', label: 'Three layers. There were three layers.', thing: 'cake' }
  };
  var WORD = 'TOTHEFORGOTTEN', WAS = 'THEFORGOTTEN';   // (WAS: the word while there were two stories fewer; whoever worked it out then may still say it)
  var TREATS = [{ id: 'lamp', at: 100, name: 'The lamp' }, { id: 'cat', at: 300, name: 'Hem, who came in with the buttons' }, { id: 'box', at: 700, name: 'The music box' }, { id: 'globe', at: 1400, name: 'The snow globe' }];
  // what the music box plays, in turn
  var TUNES = [['village', 'The Village That Isn’t There'], ['rails', 'Eleven Carriages'], ['intrigue', 'White Flowers, White Thread'], ['mystery', 'Something Under the Lamp'], ['past', 'As It Was'], ['evening', 'Lamps at Six'], ['sleeper', 'After the Long Tunnel'], ['epilogue', 'What Was Kept']];
  // the stories in the order they were lost: the ones there are, by year
  function byYear(ids) { return ids.filter(function (id) { return KEEPS[id] && KEEPS[id].year; }).sort(function (a, b) { return KEEPS[a].year - KEEPS[b].year; }); }
  function right(text) { var t = String(text || '').toUpperCase().replace(/[^A-Z]/g, ''); return t === WORD || t === WAS; }
  function treats(n) { return TREATS.filter(function (t) { return n >= t.at; }); }
  function nextTreat(n) { return TREATS.filter(function (t) { return n < t.at; })[0] || null; }
  // how the buttons lie in the jar: [x, y, color, turn] in a jar 60 wide
  var TINT = ['#b8474f', '#3f7d86', '#d0a43c', '#6f8f5a', '#7a67a0', '#c9763f', '#e6ddc8', '#4a5b73', '#a3607a', '#2f2a28'];
  function heap(n) {
    var k = Math.min(78, Math.round(Math.sqrt(Math.max(0, n)) * 1.9)), out = [], a = 7;
    for (var i = 0; i < k; i++) { a = (a * 73 + 41) % 1009; var row = Math.floor(i / 6), col = i % 6; out.push([11 + col * 7.6 + (row % 2 ? 3 : 0) + (a % 7) * 0.4 - 1.2, 82 - row * 4.6 - (a % 5) * 0.5, TINT[a % TINT.length], (a * 37) % 360]); }
    return out;
  }
  function jarPic(n) {
    return '<svg viewBox="0 0 60 96" class="kp-jar-pic" aria-hidden="true"><path d="M8 20q-4 4-4 12v50q0 10 10 10h32q10 0 10-10V32q0-8-4-12z" fill="#dfeceb" opacity=".55"/>' +
      heap(n).map(function (b) { return '<g transform="translate(' + b[0].toFixed(1) + ' ' + b[1].toFixed(1) + ') rotate(' + b[3] + ')"><circle r="4.6" fill="' + b[2] + '"/><circle r="3.2" fill="none" stroke="#fff" stroke-width=".7" opacity=".45"/><circle cx="-1.1" r=".7" fill="#1d1a18"/><circle cx="1.1" r=".7" fill="#1d1a18"/></g>'; }).join('') +
      '<path d="M8 20q-4 4-4 12v50q0 10 10 10h32q10 0 10-10V32q0-8-4-12z" fill="none" stroke="#9fb7b4" stroke-width="1.6"/><path d="M10 30v44" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/><rect x="8" y="6" width="44" height="14" rx="3" fill="#a8763f"/><path d="M8 11h44M8 15h44" stroke="#8a5e30" stroke-width="1"/></svg>';
  }
  function treatPic(id, on) {
    if (id === 'lamp') return '<svg viewBox="0 0 60 96" aria-hidden="true">' + (on ? '<path d="M14 44h32l12 48H2z" fill="#ffe7a3" opacity=".45"/>' : '') + '<path d="M18 16h24l8 28H10z" fill="' + (on ? '#f3cf7a' : '#c7a35c') + '"/><path d="M18 16h24l1 4H17z" fill="#a5803f"/><path d="M30 44v36" stroke="#8a6a35" stroke-width="3"/><path d="M16 90q0-10 14-10t14 10z" fill="#8a6a35"/><path d="M40 44v12" stroke="#6d5430"/><circle cx="40" cy="58" r="2" fill="#6d5430"/></svg>';
    if (id === 'cat') return '<svg viewBox="0 0 84 96" aria-hidden="true"><g class="kp-cat"><path d="M10 90q-6-26 18-32 30-8 44 10 10 14 2 22z" fill="#4d4a4c"/><path d="M12 90q-4-22 14-26-10 14 2 26z" fill="#e9e2d4"/><circle cx="22" cy="68" r="13" fill="#4d4a4c"/><path d="M11 60l1-12 9 7zM33 60l1-12-9 7z" fill="#4d4a4c"/><path d="M13.5 58l.6-6 4.6 3.6zM31 58l.4-6-4.6 3.6z" fill="#c99a94"/>' +
      (on ? '<ellipse cx="17" cy="68" rx="2.2" ry="2.8" fill="#d9b84f"/><ellipse cx="27" cy="68" rx="2.2" ry="2.8" fill="#d9b84f"/><path d="M17 65.5v5M27 65.5v5" stroke="#1d1a18" stroke-width="1.2"/>' : '<path d="M14 68q3 3 6 0M24 68q3 3 6 0" fill="none" stroke="#1d1a18" stroke-width="1.4" stroke-linecap="round"/>') +
      '<path d="M20.5 73h3l-1.5 2z" fill="#c99a94"/><path d="M74 88q10-4 6-14-2-6-8-3" fill="none" stroke="#4d4a4c" stroke-width="6" stroke-linecap="round"/><path d="M28 90q8-7 18 0z" fill="#e9e2d4"/></g></svg>';
    if (id === 'box') return '<svg viewBox="0 0 84 96" aria-hidden="true">' + (on ? '<path d="M12 60L18 30h48l6 30z" fill="#7a3440"/><path d="M17 57l5-23h40l5 23z" fill="#eadcc0"/><g class="kp-dancer"><path d="M42 36l-7 14h14z" fill="#d99aa5"/><circle cx="42" cy="34" r="3" fill="#e4bd98"/><path d="M42 50v8" stroke="#e4bd98" stroke-width="1.6"/><path d="M35 40q7-12 14 0" fill="none" stroke="#e4bd98" stroke-width="1.4"/></g>' : '<path d="M10 54h64v8H10z" fill="#8b3f4b"/>') +
      '<path d="M10 60h64v28H10z" fill="#7a3440"/><path d="M14 64h56v20H14z" fill="none" stroke="#d0a43c" stroke-width="1.4"/><circle cx="42" cy="74" r="4" fill="#d0a43c"/><path d="M74 72h5v-6" fill="none" stroke="#d0a43c" stroke-width="2.4" stroke-linecap="round"/></svg>';
    return '<svg viewBox="0 0 72 96" aria-hidden="true"><path d="M12 90l6-14h36l6 14z" fill="#6b4a33"/><circle cx="36" cy="50" r="28" fill="#cfe3ea"/><path d="M9 58q27-10 54 0a28 28 0 0 1-54 0z" fill="#fff"/><path d="M28 58V44l8-8 8 8v14z" fill="#a8574a"/><path d="M26 45l10-10 10 10" fill="none" stroke="#fff" stroke-width="2.4"/><rect x="33.5" y="49" width="5" height="9" fill="#f3cf7a"/><path d="M52 58l5-14 5 13z" fill="#3f6b54"/><g class="kp-globe' + (on ? ' is-on' : '') + '" fill="#fff">' +
      [[20, 38], [28, 30], [44, 28], [54, 38], [38, 42], [16, 50], [50, 48], [32, 24]].map(function (p, i) { return '<circle style="--d:' + -i * 0.37 + 's" cx="' + p[0] + '" cy="' + p[1] + '" r="1.5"/>'; }).join('') + '</g><circle cx="36" cy="50" r="28" fill="none" stroke="#9fb7b4" stroke-width="1.6"/><path d="M18 40q4-10 12-13" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".8"/></svg>';
  }

  // the picture of a kept thing: its painting, else its drawing
  function thing(K, id, size) {
    var k = KEEPS[id], I = K.Img(), key = k && k.thing && I && I.thing(id, k.thing);
    if (key) return '<img class="kp-fill" alt="" src="' + K.esc(I.url(key)) + '" decoding="async">';
    if (k && k.svg) return k.svg.indexOf('<svg') === 0 ? k.svg : '<svg viewBox="0 0 100 100" aria-hidden="true">' + k.svg + '</svg>';
    var A = K.Art(); return k && A && k.thing ? A.item(k.thing, { size: size || 96, set: id }) : '';
  }
  function keepAll(K) {
    var bag = K.purse(); if (!bag) return;
    K.localGames().concat(K.games()).forEach(function (g) { if (g.ended && KEEPS[g.s] && !bag.kept(g.s)) bag.keep(g.s); });
  }

  // bare shelf to the end of the last row, which is one of three or of four
  function fill(n) { var o = '', a = (3 - n % 3) % 3, b = (4 - n % 4) % 4; for (var i = 0; i < Math.max(a, b); i++) o += '<span class="kp-keep is-none' + (i < a ? '' : ' is-of4') + (i < b ? '' : ' is-of3') + '"></span>'; return o; }

  // ------------------------------------------------------------------ the cabinet itself
  var on = {}, tune = -1;
  function screen(K) {
    var L = K.L(), el = L && L.el, esc = K.esc, bag = K.purse(); if (!el || !bag) return;
    keepAll(K);
    var n = bag.buttons(), ids = K.STORIES.map(function (x) { return x.id; }).filter(function (id) { return KEEPS[id]; }), have = ids.filter(function (id) { return bag.kept(id); }), nx = nextTreat(n);
    var turned = function (id) { return bag.seen('under:' + id); }, own = bag.own();
    L.screen = 'cabinet';
    el.className = 'kp kp-cab-screen';
    el.innerHTML = K.topBar(K.ib('lobby', 'back', 'Back to the stories'), '<b>The Cabinet</b> <span class="kp-faint">' + have.length + ' of ' + ids.length + '</span>', K.ib('close', 'close', 'Close')) +
      '<div class="kp-canvas"><div class="kp-cab' + (on.lamp ? ' is-lit' : '') + '"><div class="kp-cab-w"><div class="kp-cab-top">' +
      '<button type="button" class="kp-treat is-jar" data-a="jar" aria-label="' + esc(K.many(n, 'button')) + '">' + jarPic(n) + '<span class="kp-plate">' + K.buttonIc(14) + '<b>' + n + '</b></span></button>' +
      TREATS.map(function (t) {
        var got = n >= t.at;
        if (!got && t !== nx) return '';
        return '<button type="button" class="kp-treat is-' + t.id + (got ? '' : ' is-off') + '" data-a="treat" data-t="' + t.id + '" aria-label="' + esc(got ? t.name : 'Something at ' + t.at + ' buttons') + '">' + (got ? treatPic(t.id, on[t.id]) : '<span class="kp-shade">' + treatPic(t.id, false) + '</span>') + '<span class="kp-plate">' + (got ? '' : K.buttonIc(14) + '<b>' + t.at + '</b>') + '</span></button>';
      }).join('') + (bag.kept('practice') ? '<button type="button" class="kp-treat is-cake" data-a="keep" data-k="practice" aria-label="' + esc(KEEPS.practice.name) + '">' + thing(K, 'practice') + '<span class="kp-plate"></span></button>' : '') + '</div>' +
      '<div class="kp-cab-in">' + ids.map(function (id) {
        var k = KEEPS[id], got = bag.kept(id), x = K.storyInfo(id);
        return '<button type="button" class="kp-keep' + (got ? '' : ' is-empty') + '" data-a="keep" data-k="' + id + '" aria-label="' + esc(got ? k.name : x.title + ': nothing kept yet') + '" title="' + esc(got ? k.name : x.title) + '"><span class="kp-keep-p">' + (got ? thing(K, id) : '<span class="kp-keep-0">?</span>') + '</span>' +
          '<span class="kp-plate">' + (got ? '<span>' + k.year + '</span>' + (turned(id) ? '<b>' + k.letter + '</b>' : '') : '') + '</span></button>';
      }).join('') + fill(ids.length) + '</div>' +
      '<div class="kp-drawer' + (bag.seen('drawer') ? ' is-open' : '') + '"><span class="kp-plate is-long">In the order they were lost</span>' +
      (bag.seen('drawer') ? '<div class="kp-drawer-in"><button type="button" class="kp-letter" data-a="letter">' + LETTER_PIC + '<span>The letter</span></button><button type="button" class="kp-luggage" data-a="own"><span class="kp-hole"></span><span>' + (own ? esc(own) : '&nbsp;') + '</span></button></div>'
        : '<label class="kp-lock"><input type="text" maxlength="' + WORD.length + '" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" aria-label="Fourteen letters"><span aria-hidden="true">' + WORD.split('').map(function () { return '<i></i>'; }).join('') + '</span></label>') + '</div>' +
      '</div></div></div>';
    K.imgs().then(function () { if (L.screen !== 'cabinet') return; el.querySelectorAll('[data-a="keep"]').forEach(function (b) { var id = b.getAttribute('data-k'), p = b.querySelector('.kp-keep-p') || b, h = thing(K, id); if (bag.kept(id) && h && !p.querySelector('img')) { var pl = p === b ? b.querySelector('.kp-plate') : null; if (pl) { b.innerHTML = h; b.appendChild(pl); } else p.innerHTML = h; } }); });

    el.onclick = function (e) {
      var b = e.target.closest('button'); if (!b || b.closest('.kp-sheet-wrap')) return;
      var a = b.getAttribute('data-a'), id = b.getAttribute('data-k');
      if (a === 'lobby') { stop(K); K.openLobby(); }
      else if (a === 'close') { stop(K); K.closeAll(); }
      else if (a === 'jar') { K.sfx('buttons'); K.vibrate(15); b.classList.remove('is-shake'); void b.offsetWidth; b.classList.add('is-shake'); }
      else if (a === 'treat') treat(K, b, n);
      else if (a === 'keep') { if (bag.kept(id)) card(K, id); else K.openStory(id); }
      else if (a === 'letter') letter(K);
      else if (a === 'own') ownSheet(K);
    };
    var inp = el.querySelector('.kp-lock input');
    if (inp) {
      var cells = el.querySelectorAll('.kp-lock i'), box = el.querySelector('.kp-lock');
      var draw = function () { var v = inp.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, WORD.length); inp.value = v; cells.forEach(function (c, i) { c.textContent = v[i] || ''; c.classList.toggle('is-at', document.activeElement === inp && i === Math.min(v.length, WORD.length - 1)); }); return v; };
      inp.addEventListener('input', function () {
        var v = draw(); K.sfx('tick');
        if (v.length < WORD.length && !right(v)) return;
        if (right(v)) { inp.disabled = true; box.classList.add('is-ok'); K.sfx('unlock'); setTimeout(function () { K.sfx('drawer'); }, 260); K.vibrate(40); bag.seen('drawer', true); bag.earn('cabinet:drawer', 100); setTimeout(function () { screen(K); letter(K); }, 900); }
        else { K.sfx('fail'); box.classList.remove('is-no'); void box.offsetWidth; box.classList.add('is-no'); }
      });
      inp.addEventListener('focus', draw); inp.addEventListener('blur', draw);
    }
  }
  function stop(K) { if (on.box) { on.box = false; K.music('title', null); } }
  function treat(K, b, n) {
    var id = b.getAttribute('data-t'), t = TREATS.filter(function (x) { return x.id === id; })[0], old = b.querySelector('svg');
    if (n < t.at) { K.toast(K.many(t.at - n, 'button') + ' to go', 'info'); return; }
    if (id === 'box') {
      tune = on.box ? tune : (tune + 1) % TUNES.length; on.box = !on.box;
      if (on.box) { K.sfx('dial'); K.music(TUNES[tune][0], null); K.toast('♪ ' + TUNES[tune][1], 'info'); } else K.music('title', null);
    } else { on[id] = !on[id]; K.sfx(id === 'lamp' ? 'click' : id === 'cat' ? 'purr' : 'globe'); }
    if (id === 'lamp') b.closest('.kp-cab').classList.toggle('is-lit', on.lamp);
    old.outerHTML = treatPic(id, on[id]);
    if (id === 'cat' && on.cat) setTimeout(function () { on.cat = false; var s = b.isConnected && b.querySelector('svg'); if (s) s.outerHTML = treatPic('cat', false); }, 5000);
  }

  // one thing, in the hand: turn it over
  function card(K, id) {
    var k = KEEPS[id], esc = K.esc, bag = K.purse(), x = K.storyInfo(id), under = false, body = K.h('div', 'kp-kept'); if (!k) return;
    body.innerHTML = '<button type="button" class="kp-turn" aria-label="Turn it over"><span class="kp-turn-in"><span class="kp-turn-a">' + thing(K, id, 240) + '</span><span class="kp-turn-b">' + thing(K, id, 240) + (k.letter ? '<b class="kp-scratch" aria-label="Scratched underneath: ' + k.letter + '">' + scratch(k.letter) + '</b>' : '') + '</span></span><span class="kp-turn-ic">' + K.icon('refresh', 16) + '</span></button>' +
      '<div class="kp-tag2"><span class="kp-hole"></span><span class="kp-micro">' + esc(x.title) + (k.year ? ' · ' + k.year : '') + '</span><b>' + esc(k.name) + '</b><p>' + esc(k.label) + '</p></div><p class="kp-title2">' + esc(k.keeper) + '</p>';
    var turn = body.querySelector('.kp-turn');
    turn.onclick = function () { under = !under; turn.classList.toggle('is-over', under); K.sfx('flip'); if (under && k.letter && bag && !bag.seen('under:' + id)) { bag.seen('under:' + id, true); K.vibrate(12); } };
    K.openSheet({ title: k.name, body: body, cls: 'is-kept', onClose: function () { var L = K.L(); if (L && L.screen === 'cabinet') setTimeout(function () { if (K.L() && K.L().screen === 'cabinet') screen(K); }, 190); } });
  }
  // a letter as a hairpin would scratch it: straight strokes, gone over twice
  var STROKES = { T: 'M20 22H80M50 22V82', H: 'M28 20V82M72 20V82M28 50H72', E: 'M72 20H30V80H74M30 50H64', F: 'M72 20H30V82M30 50H62', O: 'M50 18L74 34V64L52 82L28 66V36Z', R: 'M30 82V20H62L72 32L64 48H30M52 48L74 82', G: 'M72 30L54 18L30 34V66L52 82L74 70V54H54', N: 'M28 82V20L72 80V20' };
  function scratch(l) { var d = STROKES[l] || ''; return '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="' + d + '" fill="none" stroke="#2a211b" stroke-width="5" stroke-linecap="round" opacity=".35"/><path d="' + d + '" fill="none" stroke="#fff6df" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="60 1.5"/><path d="' + d + '" fill="none" stroke="#fff6df" stroke-width="1" stroke-linecap="round" transform="translate(2.2 -1.4) rotate(1.5 50 50)" opacity=".8"/></svg>'; }

  // ------------------------------------------------------------------ what is in the drawer
  var LETTER = ['To whoever got it open,',
    'So you turned them all over. Good. People hardly ever look underneath.',
    'I scratched the letters myself, with a hairpin, one for each thing as it came in. It is very bad practice. But what has been forgotten once can be forgotten twice, and I wanted them to be able to say so.',
    'Nobody asked me to keep any of it. That is how it starts: you pick up a glove because it is raining and it is somebody’s, and you mean to hand it in, and then you are the one who has it. Nobody appoints a keeper. You only notice, one day, that you have gone on not throwing it away.',
    'I have watched you at the puzzles. You are quicker than I was. But the puzzles were never what was lost. It was always a name, or a tune, or the other glove, and you found those too, every time, and I don’t believe you were even trying to.',
    'There is one label left in the drawer. It is blank. It isn’t for one of mine.'];
  var LETTER_PIC = '<svg viewBox="0 0 64 48" aria-hidden="true"><rect x="3" y="5" width="58" height="38" rx="2" fill="#f1e6cd" stroke="#b79d6c" stroke-width="1.4"/><path d="M4 7l28 21L60 7" fill="none" stroke="#b79d6c" stroke-width="1.4"/><circle cx="32" cy="28" r="6" fill="#a63d40"/></svg>';
  function letter(K) {
    var body = K.h('div', 'kp-paper2', LETTER.map(function (p) { return '<p>' + K.esc(p) + '</p>'; }).join('') + '<p class="kp-sign">The Keeper of Forgotten Things</p>'), foot = K.h('div', 'kp-row-btns', '<button type="button" class="kp-btn is-primary">Take the label</button>');
    var sh = K.openSheet({ title: 'A letter', body: body, foot: foot });
    K.sfx('unfold');
    foot.querySelector('button').onclick = function () { sh.close(); ownSheet(K); };
  }
  function ownSheet(K) {
    var bag = K.purse(), body = K.h('div', 'kp-ownl', '<label class="kp-tag2 is-own"><span class="kp-hole"></span><textarea maxlength="90" rows="3" aria-label="Something you don’t want forgotten" placeholder="Something you don’t want forgotten"></textarea></label>'), foot = K.h('div', 'kp-row-btns', '<button type="button" class="kp-btn is-primary">Tie it on</button>');
    var t = body.querySelector('textarea'); t.value = bag.own();
    var sh = K.openSheet({ title: 'The thirteenth label', body: body, foot: foot });
    foot.querySelector('button').onclick = function () { bag.own(t.value.replace(/\s+/g, ' ').trim()); K.sfx('string'); sh.close(); if (K.L() && K.L().screen === 'cabinet') screen(K); };
    setTimeout(function () { t.focus({ preventScroll: true }); }, 200);
  }

  // at the end of a story: the thing it leaves you
  function offer(K, id) {
    var k = KEEPS[id], esc = K.esc; if (!k) return '';
    return '<div class="kp-offer"><span class="kp-offer-p">' + thing(K, id, 96) + '</span><div><span class="kp-micro">For your cabinet</span><b>' + esc(k.name) + '</b><span>' + esc(k.keeper) + '</span></div></div>';
  }

  var api = { KEEPS: KEEPS, WORD: WORD, TREATS: TREATS, TUNES: TUNES, LETTER: LETTER, STROKES: STROKES, byYear: byYear, right: right, treats: treats, nextTreat: nextTreat, heap: heap, thing: thing, keepAll: keepAll, screen: screen, card: card, offer: offer };
  root.__KeepersCabinet = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
