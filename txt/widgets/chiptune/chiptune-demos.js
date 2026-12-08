/* Chiptune Tracker — demo songs (original compositions for this widget),
 * loaded on demand. Each demo is built from a tiny token language:
 *   NOTE[@inst][/vol][!FXpp]   e.g.  E5   F#4@3   C8/5   D5!G30   .!C02   ^ (note-off)   - (nothing)
 * one token per `step` rows. Exposes window.__ChipDemos (and module.exports for the tests).
 */
(function () {
  'use strict';
  var TOK = /^(\^|\.|[A-G][#b-]?\d)?(?:@(\d+))?(?:\/([0-9A-F]))?(?:!([A-Z])([0-9A-F]{2}))?$/;

  function put(C, p, ch, row, tok, inst) {
    if (!tok || tok === '-' || row >= p.len) return;
    var m = TOK.exec(tok);
    if (!m) throw new Error('bad token ' + tok);
    var b = C.idx(ch, row, 0);
    if (m[1] === '^') p.d[b] = C.OFF;
    else if (m[1] && m[1] !== '.') { p.d[b] = C.parseNote(m[1]); p.d[b + 1] = m[2] ? +m[2] : inst; }
    else if (m[2]) p.d[b + 1] = +m[2];
    if (m[3]) p.d[b + 2] = parseInt(m[3], 16);
    if (m[4]) { p.d[b + 3] = C.FX_INDEX[m[4]]; p.d[b + 4] = parseInt(m[5], 16); }
  }
  // Writes tokens from `row`, `step` rows apart; '|' is a visual bar line.
  function line(C, p, ch, row, step, inst, text) {
    String(text).split(/\s+/).forEach(function (t) { if (!t || t === '|') return; put(C, p, ch, row, t, inst); row += step; });
    return row;
  }
  function rep(s, n) { var o = []; for (var i = 0; i < n; i++) o.push(s); return o.join(' '); }
  function pat(C, len) { return C.emptyPattern(len); }

  // ---- 1. Pocket Sunrise — upbeat, D major, 150 BPM ----
  function pocketSunrise(C) {
    var s = C.newSong('Pocket Sunrise');
    s.bpm = 150; s.tpr = 6;
    var kick = C.normInst({ name: 'Noise kick', vol: { v: [15, 13, 9, 5, 2, 0], loop: -1 }, pit: { v: [-16, -16, -16, -16], loop: -1 }, duty0: 0 });
    s.inst = [C.preset('lead'), C.preset('arpmaj'), C.preset('tribass'), C.preset('snare'), C.preset('hat'), C.preset('arpmin'), kick];
    // 1 lead · 2 arp major · 3 bass · 4 snare · 5 hat · 6 arp minor · 7 kick
    var CH = { D: 'D4@2', Bm: 'B3@6', G: 'G3@2', A: 'A3@2', 'F#m': 'F#4@6', Em: 'E4@6' };
    var BASS = { D: ['D2', 'D3'], Bm: ['B1', 'B2'], G: ['G1', 'G2'], A: ['A1', 'A2'], 'F#m': ['F#1', 'F#2'], Em: ['E2', 'E3'] };
    function bar(p, at, chord, drums) {
      line(C, p, 1, at, 1, 2, ['X', '.', '^', 'X', '.', '^', 'X', '^', 'X', '.', '^', 'X', '.', '^', 'X', '^'].map(function (t) { return t === 'X' ? CH[chord] : t; }).join(' '));
      var b = BASS[chord];
      line(C, p, 2, at, 2, 3, [b[0], b[1], b[0], b[1], b[0], b[1], b[0], b[1]].join(' '));
      line(C, p, 3, at, 2, 5, drums || 'C4@7 C8/6 A5@4 C8/4 C4@7 C4@7/B A5@4 C8/6');
    }
    var intro = pat(C, 32);
    bar(intro, 0, 'D'); bar(intro, 16, 'A', 'C4@7 C8/6 A5@4 C8/4 A5@4/8 A5@4/A A5@4/C A5@4/F');
    line(C, intro, 0, 24, 2, 1, 'A4/9 B4/A C#5/B E5/C');
    var verse = pat(C, 64);
    ['D', 'Bm', 'G', 'A'].forEach(function (c, i) { bar(verse, i * 16, c); });
    line(C, verse, 0, 0, 2, 1,
      'F#5 - A5 - D6 - A5 F#5 | E5 - D5 - B4 - D5 - | G5 - F#5 - E5 - D5 E5 | C#5 - E5 - A5!V64 - ^ -');
    var chorus = pat(C, 64);
    ['G', 'A', 'F#m', 'Bm'].forEach(function (c, i) { bar(chorus, i * 16, c); });
    line(C, chorus, 0, 0, 2, 1,
      'B5 - - A5 G5 - A5 B5 | C#6!G30 - - B5 A5 - E5 - | F#5 - A5 - C#6 - B5 A5 | B5!V53 - - - ^ - D6 C#6');
    line(C, chorus, 1, 0, 16, 2, '.!W02 .!W02 .!W01 .!W01');
    var outro = pat(C, 64);
    ['G', 'A', 'D', 'D'].forEach(function (c, i) { bar(outro, i * 16, c, i === 3 ? 'C4@7 C8/6 A5@4 C8/4 A5@4/9 A5@4/B A5@4/D A5@4/F' : null); });
    line(C, outro, 0, 0, 2, 1,
      'B5 - A5 - G5 - E5 - | A5 - G5 - E5 - C#5 - | D5 - - - - - F#5 A5 | D6!V43 - - - - - ^ -');
    s.pats = [intro, verse, chorus, outro];
    s.order = [0, 1, 2, 1, 3];
    s.loop = 1;
    return s;
  }

  // ---- 2. Glass Lanterns — slow arpeggios, A minor, 84 BPM ----
  function glassLanterns(C) {
    var s = C.newSong('Glass Lanterns');
    s.bpm = 84; s.tpr = 6;
    s.inst = [C.preset('pluck'), C.preset('soft'), C.preset('organ'), C.preset('hat')];
    s.inst[1].vib = { spd: 5, dep: 2, dly: 14 };
    s.inst[1].rel = 14;
    // 1 pluck · 2 soft melody · 3 wave organ · 4 shaker
    var ARP = {
      Am: 'A3 C4 E4 A4 C5 A4 E4 C4', F: 'F3 A3 C4 F4 A4 F4 C4 A3', C: 'C4 E4 G4 C5 E5 C5 G4 E4',
      G: 'G3 B3 D4 G4 B4 G4 D4 B3', Dm: 'D4 F4 A4 D5 F5 D5 A4 F4', E: 'E3 G#3 B3 E4 G#4 E4 B3 G#3'
    };
    var BASS = { Am: 'A2', F: 'F2', C: 'C3', G: 'G2', Dm: 'D3', E: 'E2' };
    function bar(p, at, chord) {
      var notes = ARP[chord].split(' ');
      var toks = notes.concat(notes).map(function (n, i) { return n + (i % 8 === 0 ? '/C' : i % 2 ? '/7' : '/9'); });
      line(C, p, 0, at, 1, 1, toks.join(' '));
      line(C, p, 3, at, 2, 4, 'C8/4 C8/2 C8/5 C8/2 C8/4 C8/2 C8/5 C8/3');
    }
    var a = pat(C, 64), b = pat(C, 64);
    ['Am', 'F', 'C', 'G'].forEach(function (c, i) { bar(a, i * 16, c); });
    ['Am', 'F', 'Dm', 'E'].forEach(function (c, i) { bar(b, i * 16, c); });
    line(C, a, 2, 0, 16, 3, [BASS.Am, BASS.F, BASS.C, BASS.G + '!G08'].join(' '));
    line(C, b, 2, 0, 16, 3, [BASS.Am, BASS.F, BASS.Dm, BASS.E].join(' '));
    line(C, a, 1, 0, 4, 2, 'E5/B - - D5 | C5 - A4 - | G4 - C5 E5 | D5 - - ^');
    line(C, b, 1, 0, 4, 2, 'E5/B - A5 G5 | F5 - E5 C5 | D5 - F5 E5 | E5!V42 - - ^');
    line(C, b, 2, 56, 1, 3, '.!F01');
    s.pats = [a, b];
    s.order = [0, 1];
    s.loop = 0;
    return s;
  }

  // ---- 3. Sidewalk Groove — a swung drum groove, E minor, 96 BPM ----
  function sidewalkGroove(C) {
    var s = C.newSong('Sidewalk Groove');
    s.bpm = 96; s.tpr = 6; s.swing = 24;
    s.inst = [C.preset('trikick'), C.preset('tribass'), C.preset('snare'), C.preset('hat'), C.preset('ohat'), C.preset('pluck'), C.preset('lead')];
    s.inst[6].vib = { spd: 0, dep: 0, dly: 0 };
    s.inst[6].name = 'Blip';
    s.inst[6].vol = { v: [13, 11, 9, 7, 5, 3, 2, 1, 0], loop: -1 };
    // 1 kick · 2 bass · 3 snare · 4 hat · 5 open hat · 6 stab · 7 blip
    var DR = 'C8@4/9 C8@4/3 C8@4/6 C8@4/3 A5@3 C8@4/3 C8@4/6 A5@3/5!H03 C8@4/9 C8@4/3 C8@4/6 C8@4/3 A5@3 C8@4/3 C8@5!C04 C8@4/4';
    function groove(p, at, bassA, bassB) {
      line(C, p, 3, at, 1, 4, DR);
      line(C, p, 2, at, 1, 2, 'C3@1 . ' + bassA + ' . ^ . C3@1 . ' + bassB + ' . C3@1 . ' + bassA + ' ^ ' + bassB + ' .');
    }
    var a = pat(C, 32), b = pat(C, 32), fill = pat(C, 32);
    groove(a, 0, 'E2', 'G2'); groove(a, 16, 'E2', 'A2');
    groove(b, 0, 'C2', 'E2'); groove(b, 16, 'D2', 'F#2');
    line(C, a, 0, 0, 1, 6, '. . . E4!A37 . . . . . . E4!A37 . . D4!A47 . . | . . . E4!A37 . . . . . . E4!A37 . . G4!A47 . .');
    line(C, b, 0, 0, 1, 6, '. . . C4!A47 . . . . . . C4!A47 . . E4!A37 . . | . . . D4!A47 . . . . . . D4!A47 . . F#4!A37 . .');
    line(C, a, 1, 0, 1, 7, '. . . . . . . . . . . . . . B5!U20 ^ | . . . . . . . . E6!D30 . ^ . . . . .');
    line(C, b, 1, 0, 1, 7, '. . . . . . G5 A5 B5!F02 . . . . . . . | . . . . . . . . . . D6!D18 . . E6!U10 . ^');
    // the fill: a snare run that swells, broken off after 24 rows
    line(C, fill, 2, 0, 2, 2, 'E2 . E2 . G2 . A2 . B2!G20 . B2 . A2 . G2 .');
    line(C, fill, 2, 0, 1, 2, 'C3@1');
    line(C, fill, 3, 0, 1, 3, 'A5/4 A5/4 A5/5 A5/5 A5/6 A5/6 A5/7 A5/7 A5/8 A5/8 A5/9 A5/9 A5/A A5/A A5/B A5/B C5/C B4/C A4/D G4/D F4/E E4/E D4/F C4/F');
    line(C, fill, 0, 0, 4, 6, 'E4!A37 . E4!A37 . G4!A47 . .!B00');
    s.pats = [a, b, fill];
    s.order = [0, 1, 0, 2];
    s.loop = 0;
    return s;
  }

  // ---- 4. Tiny Fanfare — a jingle with glides and a slowing end ----
  function tinyFanfare(C) {
    var s = C.newSong('Tiny Fanfare');
    s.bpm = 132; s.tpr = 6;
    s.inst = [C.preset('lead'), C.preset('soft'), C.preset('tribass'), C.preset('snare'), C.preset('hat')];
    var p = pat(C, 48);
    line(C, p, 0, 0, 2, 1, 'G4 C5 E5 G5 - E5 G5 - | A5 - G5 F5 E5 D5 E5 C5 | D5 - G5!G30 - C6!V45 - - ^');
    line(C, p, 1, 0, 2, 2, 'E4 E4 G4 C5 - C5 E5 - | F5 - E5 D5 C5 B4 C5 A4 | B4 - D5 - E5 - - ^');
    line(C, p, 2, 0, 4, 3, 'C3!T84 - C3 G2 | F2 - G2 - | G2 G2 C3 ^');
    line(C, p, 3, 0, 2, 5, 'C8/8 C8/4 A5@4 C8/4 C8/8 C8/4 A5@4 C8/4 | C8/8 C8/4 A5@4 C8/4 A5@4/6 A5@4/8 A5@4/A A5@4/C | A5@4/F - - - A5@4/9 - - -');
    line(C, p, 3, 40, 4, 5, '.!T70 .!T56');
    s.pats = [p];
    s.order = [0];
    s.loop = 0;
    return s;
  }

  var Demos = [
    { id: 'sunrise', name: 'Pocket Sunrise', blurb: 'Upbeat · 150 BPM · arps, bass, drums', build: pocketSunrise },
    { id: 'lanterns', name: 'Glass Lanterns', blurb: 'Slow arpeggios · 84 BPM · wave organ', build: glassLanterns },
    { id: 'groove', name: 'Sidewalk Groove', blurb: 'Swung drum groove · 96 BPM · slides', build: sidewalkGroove },
    { id: 'fanfare', name: 'Tiny Fanfare', blurb: 'A jingle · glides and a slowing end', build: tinyFanfare }
  ];
  var API = { list: Demos, line: line, put: put, rep: rep };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else if (typeof window !== 'undefined') window.__ChipDemos = API;
})();
