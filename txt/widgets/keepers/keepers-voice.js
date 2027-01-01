/* The Keepers — a narrator and character voices.
 *
 * Reads the story aloud as it arrives: one voice for the narration, and a
 * voice of their own for each person in the story. Your partner is never
 * voiced. Two engines:
 *
 *   HD      Read Aloud's neural engine (Piper in a worker: ../tts/tts-worker.js)
 *           with ONE voice file that holds 904 speakers, so a whole cast comes
 *           from a single download (~78 MB, once; kept in Read Aloud's own
 *           cache bucket, then it works offline). Played through Web Audio.
 *           The speakers used were auditioned by machine, twice: a quarter
 *           of the 904 read the same lines, and only those whose every word
 *           came out (checked with a speech recognizer) and who scored well
 *           on a naturalness estimate went on to read more, at the pace used
 *           here. Those who passed both are the table below.
 *   device  the browser's speechSynthesis: no download; the cast is told apart
 *           by the voices the device has, and by pitch.
 *
 * HD is used when it's chosen and loaded; until then, the device's voices.
 *
 * A story may also have its lines recorded (vo/<story>/, made by
 * tools/keepers-vo): a line that has a recording is played from it, whichever
 * engine is chosen, and any other line is spoken as above. Of some stories only the big scenes
 * are recorded (SCENES): how a chapter opens, what comes to light, how it ends.
 *
 *   var V = __KeepersVoice.create({ workerUrl, recUrl, onChange(), onSpeaking(bool), onError(msg),
 *                                   onRec(storyId): its recordings are known, onLine(tag): that line is heard now });
 *   V.set({ narr: bool, chars: bool, big: bool, engine: 'hd'|'device', narrator: 'm1' })
 *                                     big: play the big scenes that are recorded, whatever else is on
 *   V.story(storyId, [npcId, …])      who is in this story (casts the voices)
 *   V.say(who, text, names)           who: null for the narrator, or an npc id; names: { me, them },
 *                                     the players' names, for a line that has one in it
 *   V.scene([{ who, text, cues }], names, others)  a message all of whose pieces are recorded, or nothing
 *                                     (then others() is called, if it was only found out later)
 *   V.has([{ who, text }], names)     is all of it recorded?
 *   V.replay(who, text, names)        a line again, on request (whatever is switched on)
 *   V.own(text, [{ who, text }], names)  what the player typed, in a voice of their own, then what
 *                                     came of it
 *   __KeepersVoice.lineOf(msg, npcs)  what a message of the story says aloud: { who, text } or null
 *   __KeepersVoice.key(who, text)     the name a line's recording goes by
 *   __KeepersVoice.unname(text, me, them)  a line that names a player, as it is recorded ("you", "your partner")
 *   V.stop()                          drop everything being said or waiting
 *   V.unlock()                        call inside a tap (browsers ask for one)
 *   V.download() · V.hd() → { supported, cached, state: 'idle'|'loading'|'ready'|'error', loaded, total, error }
 *   V.destroy()
 *
 * UMD: window.__KeepersVoice in the page, module.exports in node (pure parts). */
(function (root) {
  'use strict';

  // ---------------------------------------------------------------- the HD voice (pinned)
  var HD_CACHE = 'cade-tts-hd-v1';   // Read Aloud's bucket (tts-worker.js)
  var ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/';
  var MODEL = 'https://huggingface.co/rhasspy/piper-voices/resolve/c10ece1aade47bb51c153c893d14e5bf8e5b7117/en/en_US/libritts_r/medium/en_US-libritts_r-medium';
  var FILES = {
    ort: ORT + 'ort.wasm.min.mjs', glue: ORT + 'ort-wasm-simd-threaded.mjs', wasm: ORT + 'ort-wasm-simd-threaded.wasm',
    phon: 'https://cdn.jsdelivr.net/npm/phonemizer@1.2.1/dist/phonemizer.js',
    model: MODEL + '.onnx', config: MODEL + '.onnx.json'
  };
  var SIZES = { ort: 48259, glue: 20856, wasm: 11210254, phon: 1322380, model: 78580914, config: 20123 };
  var DOWNLOAD_MB = 78;   // what it costs on the wire (the runtime travels compressed)
  var OLD = /Supertonic-TTS-ONNX|en_GB-vctk-medium/;   // the files of engines this one replaced

  // The speakers used, best first: [id, pitch in Hz, pace]. Under 150 Hz is a man's voice.
  // Pace is how much to slow a speaker down: left alone they rattle along, and
  // not all at the same rate; with it everyone speaks at about the same brisk,
  // clear speed. The narrators are four more speakers, kept for that alone.
  var SPEAKERS = [[516, 175, 1.26], [604, 127, 1.37], [860, 174, 1.13], [224, 184, 1.09], [816, 135, 1.38], [240, 171, 1.22], [772, 114, 1.27], [352, 188, 1.12], [396, 218, 1.24], [280, 195, 1.37], [20, 218, 1.2], [712, 181, 1.38], [212, 118, 1.2], [732, 175, 1.24], [764, 187, 1.2], [820, 208, 1.07], [392, 124, 1.38], [688, 122, 1.33], [872, 176, 1.12], [312, 178, 1.21], [716, 122, 1.14], [588, 212, 1.31], [68, 212, 1.21], [404, 127, 1.17], [864, 188, 1.37]];
  var NARRATORS = [
    { id: 'm1', sid: 272, ls: 1.38, label: 'Man', g: 'm' },
    { id: 'm2', sid: 608, ls: 1.32, label: 'Man, higher', g: 'm' },
    { id: 'f1', sid: 196, ls: 1.31, label: 'Woman', g: 'f' },
    { id: 'f2', sid: 60, ls: 1.27, label: 'Woman, higher', g: 'f' }
  ];
  function narrator(id) { for (var i = 0; i < NARRATORS.length; i++) if (NARRATORS[i].id === id) return NARRATORS[i]; return NARRATORS[0]; }

  // Who everyone is: m/f + o(ld), a(dult), y(oung), c(hild); x: no voice.
  var CAST = {
    ambry: { beatrix: 'fo', ansel: 'mo', ida: 'fa', margit: 'fy', odile: 'fa', wren: 'fc', jonas: 'ma', bram: 'ma', maud: 'fo', pell: 'ma', clementine: 'fa', otto: 'ma', hester: 'fa', silas: 'mo', nell: 'fa', fitz: 'my', lark: 'my', tamsin: 'fy' },
    linden: { konrad: 'ma', feliks: 'mo', dorota: 'fo', ines: 'fy', rosa: 'fa', sasha: 'my', kasia: 'fo', emil: 'mo', pavel: 'ma', mila: 'fy', teodor: 'ma' },
    aurelia: { viktor: 'mo', ilse: 'fy', arvid: 'mo', anton: 'my', linnea: 'fa', casimir: 'ma', moritz: 'my', greta: 'fo', ruth: 'fo', lotte: 'fy', hugo: 'ma' },
    vigil: { dorcas: 'fa', mallory: 'ma', ashdown: 'mo', honora: 'fo', tobit: 'mo', tansy: 'fc' },
    deadair: { desmond: 'ma', hollis: 'ma', teddy: 'my', winnie: 'fo', vivian: 'fa', pruitt: 'ma' },
    beacon: { hallam: 'mo', jory: 'ma', rook: 'fa', beck: 'mo', dilys: 'fa', amos: 'mo' },
    numbers: { halvard: 'ma', tova: 'fc', dagny: 'fo', eskil: 'mo', edda: 'fa', rune: 'ma' },
    likeness: { dimity: 'fo', pim: 'fc', tolley: 'mo', isabeau: 'fa', cottle: 'ma', butler: 'ma' },
    longquiet: { juniper: 'x', osric: 'mo', bexley: 'fa', imogen: 'fa', caspian: 'ma', lettie: 'fa', ingrid: 'fo' },
    meridian: { abel: 'mo', leonie: 'fo', lisle: 'fo', thorne: 'ma', bastien: 'ma', stroud: 'ma', ottilie: 'fa' },
    nutshell: { pike: 'ma', grieve: 'mo', nora: 'fo', ezekiel: 'mo', everett: 'ma', philippa: 'fa', jude: 'my' },
    vanishing: { dot: 'fc', cosmo: 'ma', barnaby: 'ma', brill: 'ma', harriet: 'fa', marguerite: 'fy', ignatius: 'mo', plum: 'mo' },
    practice: { mabel: 'fo', gus: 'ma', biscuit: 'x' },
    knell: { dorcas: 'fa', garrow: 'ma', kit: 'my', tansy: 'fc', tobit: 'mo', amos: 'mo', hale: 'ma', strake: 'ma', loam: 'fo', tova: 'fc', halvard: 'ma', dagny: 'fo', eskil: 'mo', krist: '=hale mo', oldtansy: '=loam fo', r_thirteen: 'x', r_kit: 'x', r_her: 'x', r_bell: 'x', r_us: 'x' },
    quartet: { felix: 'ma', dovey: 'ma', plum: 'mo', ignatius: 'mo', barnaby: 'ma', fairfax: 'ma', ada: 'fa', char: 'x' }
  };
  // What each kind sounds like: the pitch to look for among the speakers, and
  // the device voice's pitch. (A child is the highest voice there is: raising
  // a recording to make one cost more in naturalness than it gave.)
  var KIND = {
    mo: { hz: 114, dp: 0.82 }, ma: { hz: 122, dp: 0.92 }, my: { hz: 133, dp: 1.04 },
    fo: { hz: 168, dp: 0.9 }, fa: { hz: 186, dp: 1 }, fy: { hz: 215, dp: 1.1 }, fc: { hz: 250, dp: 1.3 }
  };
  function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  // ---------------------------------------------------------------- recorded lines
  // The stories whose lines are recorded, and the version of each one's list
  // (vo/<story>/index.json: { clips: { <key>: <file> } }, each file an mp3).
  var REC = { numbers: 6, ambry: 5, practice: 6, likeness: 6 };
  var REC_CACHE = 'cade-keepers-vo-v1';   // kept apart, so an update of the app doesn't fetch them again
  // what a whole story's recordings weigh, for the download button, with the snippets (19 MB, shared:
  // a story kept after another one fetches less)
  var REC_MB = { numbers: 60, ambry: 95, practice: 38, likeness: 45 };
  // The stories whose big scenes alone are recorded (how a chapter opens, what comes to light, how it
  // ends): { v: the version of its list, who: those with a voice of their own in it, mb }. A quote in
  // the narration by anybody else stays with the narrator there. names: the two people one player is
  // both of always have the story's own names, and its recordings say them.
  var SCENES = {
    longquiet: { v: 1, who: ['juniper', 'osric', 'ingrid'], mb: 4 },
    meridian: { v: 1, who: ['abel', 'leonie'], mb: 4 },
    nutshell: { v: 1, who: ['pike', 'grieve', 'nora', 'philippa'], mb: 6 },
    vanishing: { v: 1, who: ['harriet', 'dot'], mb: 5, names: true }
  };
  function recV(id) { return REC[id] || (SCENES[id] && SCENES[id].v) || 0; }
  function recMb(id) { return REC_MB[id] || (SCENES[id] && SCENES[id].mb) || 0; }
  // The narrator's words in pieces, for what the game makes up as it goes (see stitch): the version
  // of vo/snip/index.json ({ stories, max, go, end }), shared by the stories it names; 0: none yet.
  var SNIP = { v: 2 };
  function hash2(s) { var h = 5381; s = String(s); for (var i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) | 0; return h >>> 0; }
  function b36(n) { return ('000000' + n.toString(36)).slice(-7); }
  // The name a line's recording goes by: who says it, and the words as spoken.
  function key(who, text) { var s = (who || '') + '|' + clean(text); return b36(hash(s)) + b36(hash2(s)); }
  // A line with a player's name in it is recorded once for everybody: with
  // "you" where it names whoever it is shown to, and "your partner" where it
  // names the other ("Kit’s postcard" → "your partner’s postcard"). This is
  // that wording, for a line shown to `me` whose partner is `them`; the game
  // and the recording tools both go by it.
  function unname(text, me, them) {
    var s = String(text == null ? '' : text), M = '\u0001';
    function put(name, word, own, alone) {
      name = String(name == null ? '' : name).trim();
      if (name.length < 2 || name.indexOf(M) >= 0) return;
      var n = '(^|[^A-Za-z0-9\u0001])' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      s = s.replace(new RegExp(n + '[’\']s(?![A-Za-z0-9])(?=\\s+[A-Za-z])', 'g'), '$1' + M + own)
        .replace(new RegExp(n + '[’\']s(?![A-Za-z0-9])', 'g'), '$1' + M + alone)
        .replace(new RegExp(n + '(?![A-Za-z0-9])', 'g'), '$1' + M + word);
    }
    put(them, 'your partner', 'your partner’s', 'your partner’s');
    if (me !== them) put(me, 'you', 'your', 'yours');
    if (s.indexOf(M) < 0) return s;
    // a capital where a sentence starts
    return s.replace(/(^|[.!?…]["”’'*)]*\s+|\n\s*)(["“‘'*(]*)\u0001y/g, '$1$2Y').replace(/\u0001/g, '');
  }

  // What a message of the story says aloud, and who says it (null: the
  // narrator); null for one that isn't read. The game and the recording tools
  // both go by this, so what is recorded is what is said.
  function lineOf(m, npcs) {
    switch (m && m.k) {
      case 'narr': return m.vo === 'look' || m.vo === 'scene' || m.vo === 'exam' ? { who: null, text: m.text } : null;
      case 'tell': return { who: null, text: m.text };
      case 'room': return m.why !== 'pass' ? { who: null, text: m.text + '.' } : null;
      case 'chapter': return { who: null, text: (m.ch ? 'Chapter ' + m.ch + '. ' : '') + m.text + '.' + (m.sub ? ' ' + m.sub : '') };
      case 'npc': return npcs && npcs[m.npc] ? { who: m.npc, text: m.text } : null;
    }
    return null;
  }

  // The lines a message is read in: most are one; a close look at a thing is the thing as it
  // always is, then each note on how it is just now (m.cut: where each piece ends), read one by one.
  // A message's pieces, each said by itself: most are one. A close look at a thing is the thing as
  // it always is, then each note on how it is just now (m.cut: where each piece ends). A quote in
  // the narration marked with its speaker (m.voices: [{ who, at, end }]) is said in their voice,
  // without its quote marks, and the narration either side in the narrator's. A sound in it
  // (m.cues: [{ sfx, at }]) goes with the piece it is in, as how far through that piece it comes
  // (f, 0 to 1; F, how far through the whole message).
  // who: the only people whose quotes are said in their own voices ([ids]); everybody's, when not given.
  function piecesOf(m, npcs, who) {
    var l = lineOf(m, npcs);
    if (!l) return [];
    var n = String(m.text || '').length;
    var cues = (m.cues || []).filter(function (c) { return c && c.sfx; });
    var cue = function (c, s, e) { return { sfx: c.sfx, f: frac(c.at - s, e - s), F: frac(c.at, n), surface: c.surface }; };
    var narr = m.k === 'narr';
    var vs = narr ? (m.voices || []).filter(function (v) { return v && v.end > v.at && npcs && npcs[v.who] && (!who || who.indexOf(v.who) >= 0); }) : [];
    var cuts = narr && m.cut && m.cut.length > 1 ? m.cut : [];
    if (!vs.length && !cuts.length) {
      if (cues.length) l.cues = cues.map(function (c) { return cue(c, 0, n); });
      return [l];
    }
    var b = [0, n].concat(cuts);
    vs.forEach(function (v) { b.push(v.at, v.end); });
    b = b.filter(function (x) { return x >= 0 && x <= n; }).sort(function (x, y) { return x - y; })
      .filter(function (x, i, a) { return i === 0 || x !== a[i - 1]; });
    var out = [], spare = [];
    for (var i = 0; i + 1 < b.length; i++) {
      var s = b[i], e = b[i + 1], v = null;
      vs.forEach(function (x) { if (x.at <= s && e <= x.end) v = x; });
      // a quote without its quote marks; the narration after one without the stop it began with
      var raw = m.text.slice(s, e), t = (v ? raw.replace(/^\s*“/, '').replace(/”\s*$/, '') : raw).trim();
      if (!v && s > 0 && vs.some(function (x) { return x.end === s; })) t = t.replace(/^[;,:.]+\s*/, '');
      var mine = cues.filter(function (c) { return c.at >= s && (c.at < e || (e === n && c.at <= e)); }).map(function (c) { return cue(c, s, e); });
      if (!clean(t)) { spare = spare.concat(mine); continue; }
      var p = { who: v ? v.who : null, text: t };
      mine = spare.map(function (c) { c.f = 0; return c; }).concat(mine); spare = [];
      if (mine.length) p.cues = mine;
      out.push(p);
    }
    if (spare.length && out.length) { var lp = out[out.length - 1]; lp.cues = (lp.cues || []).concat(spare.map(function (c) { c.f = 1; return c; })); }
    // "…cake,” she says, “and to dogs.”: heard in her own voice, the two halves need no "she says"
    // between them (its sounds go with what comes next)
    return out.filter(function (p, i) {
      var a = out[i - 1], z = out[i + 1];
      var drop = p.who == null && a && z && a.who != null && a.who === z.who && SAYS.test(clean(p.text));
      if (drop && p.cues) z.cues = p.cues.map(function (c) { c.f = 0; return c; }).concat(z.cues || []);
      return !drop;
    });
  }
  var SAYS = /^(?:(?:he|she|they|[A-Z][a-z]+)\s+(?:says|said|adds|added|asks|asked|goes on|went on|tells (?:him|her|them))|says (?:he|she))[,.]?$/;
  function frac(a, n) { return n > 0 ? Math.max(0, Math.min(1, a / n)) : 0; }
  // Sounds over a line (cues, each f through the whole of it) shared out over the pieces it is
  // said in, by how much of the words each piece has.
  function spread(us, cues) {
    if (!cues || !cues.length || !us.length) return us;
    var total = 0, at = 0;
    us.forEach(function (u) { total += Math.max(1, (u.text || '').length); });
    us.forEach(function (u, i) {
      var n = Math.max(1, (u.text || '').length), lo = at / total, hi = (at + n) / total, last = i === us.length - 1;
      at += n;
      var mine = cues.filter(function (c) { return c.f >= lo && (c.f < hi || last); });
      if (mine.length) u.cues = (u.cues || []).concat(mine.map(function (c) { return { sfx: c.sfx, f: Math.max(0, Math.min(1, (c.f - lo) / (hi - lo))), surface: c.surface }; }));
    });
    return us;
  }

  // A speaker for everyone in the story: one whose pitch suits what they are
  // (within three quarters of a semitone is no difference anyone hears, so
  // among those the best speaker wins: the table is in that order), nobody
  // twice while there is anyone left. Pure and
  // steady: the same story always gets the same voices, and someone turning
  // up later takes nobody's away. → { npcId: { sid, ls, kind, dp } | null }
  function cast(storyId, npcIds) {
    var table = CAST[storyId] || {}, used = {}, out = {}, later = [];   // ('=hale mo': the same person as hale, grown old)
    (npcIds || []).forEach(function (id) {
      var k = table[id];
      if (k === 'x') { out[id] = null; return; }
      var same = /^=(\w+) (\w\w)$/.exec(k || ''); if (same) { later.push([id, same[1]]); k = same[2]; if ((npcIds || []).indexOf(same[1]) >= 0) { out[id] = { kind: k, dp: KIND[k].dp }; return; } }
      if (!KIND[k]) k = ['ma', 'fa', 'mo', 'fo', 'my', 'fy'][hash(storyId + ':' + id) % 6];
      var want = KIND[k], best = null, bd = Infinity, man = k.charAt(0) === 'm';
      for (var pass = 0; pass < 2 && !best; pass++) {
        for (var i = 0; i < SPEAKERS.length; i++) {
          var s = SPEAKERS[i];
          if ((s[1] < 150) !== man || (!pass && used[s[0]])) continue;
          var d = Math.floor(Math.abs(s[1] - want.hz) / (want.hz * 0.045));
          if (d < bd) { bd = d; best = s; }
        }
      }
      used[best[0]] = 1;
      out[id] = { sid: best[0], ls: best[2], kind: k, dp: want.dp };
    });
    later.forEach(function (x) { var who = out[x[1]]; if (who && who.sid != null) { out[x[0]].sid = who.sid; out[x[0]].ls = who.ls; } });
    return out;
  }

  // The player's own HD voice: the best speaker the cast doesn't use, a man's when the narrator
  // is a woman and a woman's when the narrator is a man. → [sid, hz, pace] or null
  function ownSpeaker(narrG, people) {
    var used = {}, man = narrG !== 'm';
    Object.keys(people || {}).forEach(function (k) { if (people[k]) used[people[k].sid] = 1; });
    for (var pass = 0; pass < 2; pass++) {
      for (var i = 0; i < SPEAKERS.length; i++) {
        var s = SPEAKERS[i];
        if (used[s[0]] || (!pass && (s[1] < 150) !== man)) continue;
        return s;
      }
    }
    return null;
  }

  // ---------------------------------------------------------------- the words
  // An aside to the player, a whole sentence or more in brackets ("(Type *read
  // orders*. Type *help* for what else you can do.)"), is for the eye, not the
  // ear. A few words in brackets inside a sentence are part of it, and stay.
  var ASIDE = /(^|[.!?…:;—–]["”’'*]*\s+|\n\s*)(?:\([^()]*[.!?…]["”’'*]*\)(?=\s|$)\s*)+/g;
  // What's written, as it should be said: no asides, no emphasis marks, no layout.
  // A piece of writing in a message (the engine's doc: { pre, at, end, post }), as its three
  // parts: the lead-in, the words written (without quotes that wrap the whole), what follows.
  function docParts(text, d) {
    var t = String(text == null ? '' : text);
    if (!d) return { lead: t, body: '', after: '' };
    var body = t.slice(d.at, d.end).replace(/^\s+|\s+$/g, '');
    var q = /^“([^“”]*(?:“[^“”]*”[^“”]*)*)”$/.exec(body);   // in quotes from end to end: the quotes go
    return { lead: t.slice(0, d.pre).replace(/\s+$/, ''), body: q ? q[1] : body, after: t.slice(d.post).replace(/^[\s”]+/, '') };
  }
  function clean(t) {
    return String(t == null ? '' : t)
      .replace(/\{(?:fx:[a-z0-9_-]+|@[a-z0-9_]+)\}/g, '')
      .replace(ASIDE, '$1')
      .replace(/\*([^*\n]+)\*/g, '$1').replace(/[*_#]+/g, ' ')
      .replace(/\s*\n+\s*/g, '. ').replace(/([.!?…:;,]["”’']?)\s*\.\s/g, '$1 ')
      .replace(/\s+/g, ' ').trim();
  }
  // Sentences. A full stop inside a number ("10.00"), after a list number, an
  // initial or a title ("1.", "M.", "Mr."), or with no space after it, ends nothing.
  var NOT_END = /(?:^|[\s(“"'‘])(?:\d+|[A-Z]|Mr|Mrs|Ms|Dr|St|Mt|No|vs|etc)$/;
  function sentences(t) {
    var out = [], start = 0, re = /[.!?…]+["”’')\]]*(?=\s|$)/g, m;
    while ((m = re.exec(t))) {
      if (m[0].charAt(0) === '.' && m[0].charAt(1) !== '.' && NOT_END.test(t.slice(start, m.index)) && m.index + m[0].length < t.length) continue;
      out.push(t.slice(start, m.index + m[0].length)); start = m.index + m[0].length;
    }
    if (start < t.length) out.push(t.slice(start));
    return out;
  }
  // Pieces to say: sentences, and a long one cut at a clause, never leaving a
  // scrap of a few words on its own.
  function split(t, max) {
    max = max || 220;
    var out = [];
    sentences(clean(t)).forEach(function (p) {
      p = p.trim();
      if (!/[A-Za-z0-9À-ɏ]/.test(p)) return;
      while (p.length > max) {
        var cuts = [], re = /[,;:—–]\s/g, m;
        while ((m = re.exec(p))) cuts.push(m.index + 1);
        var good = cuts.filter(function (c) { return c >= 40 && c <= max && p.length - c >= 40; }), cut = good.length ? good[good.length - 1] : -1;
        if (cut < 0) cut = p.lastIndexOf(' ', Math.min(max, p.length - 40));
        if (cut < 1) cut = max;
        out.push(p.slice(0, cut).trim());
        p = p.slice(cut).trim();
      }
      if (p) out.push(p);
    });
    // a very short piece rides with the one before it ("Yes." "Dear.")
    for (var i = out.length - 1; i > 0; i--) {
      if (out[i].length < 12 && out[i - 1].length + out[i].length < max) { out[i - 1] += ' ' + out[i]; out.splice(i, 1); }
    }
    return out;
  }
  // ---------------------------------------------------------------- snippets
  // What the game makes up as it goes ("The brown teapot is shut.", "A green umbrella catches
  // your eye.") can't be recorded whole ahead of time, but its pieces can: the names of things,
  // and the words around them, each recorded once by the narrator (vo/snip/, made by
  // tools/keepers-vo/snips.js). A sentence that has no recording of its own is put together
  // from them when every word of it is covered; else the engine reads it as before.
  //
  // A piece's words, as snippets are looked up by: lower case, no punctuation, "’" as "'".
  function snipWords(t) {
    return clean(t).toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9à-ÿ']+/g, ' ').split(' ')
      .map(function (w) { return w.replace(/^'+|'+$/g, ''); }).filter(Boolean);
  }
  // A sentence as the fewest snippets that say it, in order: [{ file, text, after }] (after: the
  // pause the sentence's own punctuation asks for behind the piece, in seconds), or null.
  // bank: { go: { 'words joined by spaces': file }, end: { … }, max: longest, in words }: each
  // snippet as said going on, and as said ending a sentence; the last piece is the one that ends.
  function stitch(sentence, bank) {
    if (!bank || !(bank.go || bank.end)) return null;
    var go = bank.go || {}, end = bank.end || {};
    var toks = clean(sentence).split(/\s+/).filter(Boolean), ws = [], ends = [];
    // each word, and the punctuation that ends the token it is the last word of
    toks.forEach(function (tk) {
      var w = snipWords(tk), tail = /([.!?…,;:—–]+)["”’')\]]*$/.exec(tk);
      w.forEach(function (x, i) { ws.push(x); ends.push(i === w.length - 1 && tail ? tail[1] : ''); });
    });
    var n = ws.length, max = Math.min(bank.max || 16, n), best = [0], from = [];
    if (!n) return null;
    for (var i = 1; i <= n; i++) {
      best[i] = Infinity;
      for (var k = 1; k <= max && k <= i; k++) {
        var w = ws.slice(i - k, i).join(' ');
        if (best[i - k] + 1 >= best[i] || !(own(go, w) || own(end, w))) continue;
        best[i] = best[i - k] + 1; from[i] = i - k;
      }
    }
    if (best[n] === Infinity) return null;
    var out = [];
    for (var e = n; e > 0; e = from[e]) {
      var b = from[e], p = ends[e - 1], words = ws.slice(b, e).join(' '), last = e === n;
      out.unshift({ file: (last ? own(end, words) && end[words] : own(go, words) && go[words]) || go[words] || end[words], text: words, after: /[.!?…]/.test(p) ? 0.34 : /[,;:—–]/.test(p) ? 0.17 : 0.02 });
    }
    return out;
  }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  // One level for every voice.
  function level(pcm) {
    var n = pcm.length, sum = 0, peak = 0, i, v;
    if (!n) return pcm;
    for (i = 0; i < n; i++) { v = pcm[i]; sum += v * v; if (v < 0) v = -v; if (v > peak) peak = v; }
    var rms = Math.sqrt(sum / n);
    if (rms < 1e-4) return pcm;
    var g = Math.min(0.085 / rms, 0.97 / peak, 6);
    for (i = 0; i < n; i++) pcm[i] *= g;
    return pcm;
  }

  // ---------------------------------------------------------------- the player
  function create(opts) {
    opts = opts || {};
    var win = root, P = { narr: false, chars: false, big: false, engine: 'hd', narrator: 'm1' };
    var storyId = '', people = {}, npcIds = [];
    var gen = 0, seq = 0, queue = [], speaking = false, dead = false;
    var hd = { worker: null, state: 'idle', loaded: 0, total: 0, error: '', cached: false, checked: false, stall: 0 };
    var ac = null, gainNode = null, nextT = 0, live = [], lastWho;
    // sounds waiting for the voice to reach them (timers), cleared when it stops
    var cueT = [];
    // The device's voice, one line at a time. Safari loses or misfires the end of a line spoken
    // just after the speech was cancelled (WebKit 238189), and an end that comes too soon would
    // start the next line over this one: so a line waits a moment after a cancel, and for the
    // device to be quiet, and a line's end counts only once the device has stopped speaking.
    var cancelAt = 0, devWait = 0, devT = 0, utter = null, WAIT = {};
    function devBusy(ss) { try { return !!(ss.speaking || ss.pending); } catch (e) { return false; } }
    function devReady(ss) {
      var now = Date.now();
      if (now - cancelAt < 350) return cancelAt + 350 - now;
      if (devBusy(ss)) {
        if (!devWait) devWait = now;
        if (now - devWait < 2500) return 120;
        try { ss.cancel(); } catch (e) { /* ignore */ }
        cancelAt = now; devWait = 0;
        return 350;
      }
      devWait = 0;
      return 0;
    }
    // the story's recorded lines: 'none', 'loading' (what is said meanwhile waits in `held`), 'ready'
    var rec = { state: 'none', clips: null, base: '', held: [], tok: 0, timer: 0 };
    // the snippets (fetched once, with the first recorded story)
    var snip = { bank: null, base: opts.recUrl ? opts.recUrl + 'snip/' : '', asked: false };

    function changed() { if (opts.onChange) { try { opts.onChange(); } catch (e) { /* ignore */ } } }
    // A sound in the words, heard as the voice gets to it (opts.onCue(name, surface) plays it)
    function cue(c) { if (c && !c.done && opts.onCue) { c.done = true; try { opts.onCue(c.sfx, c.surface); } catch (e) { /* ignore */ } } }
    function cueAt(c, sec, g) {
      if (!c || c.done) return;
      var t = setTimeout(function () { var i = cueT.indexOf(t); if (i >= 0) cueT.splice(i, 1); if (g === gen) cue(c); }, Math.max(0, sec * 1000));
      cueT.push(t);
    }
    // the sounds of a piece about to be heard: starting `wait` seconds from now, lasting `dur`
    function cuesFor(u, wait, dur) { (u.cues || []).forEach(function (c) { cueAt(c, wait + c.f * dur, u.gen); }); }
    function setSpeaking(on) {
      if (speaking === on) return;
      speaking = on;
      if (opts.onSpeaking) { try { opts.onSpeaking(on); } catch (e) { /* ignore */ } }
    }
    function on() { return P.narr || P.chars || P.big; }
    function reads() { return P.narr || P.chars; }   // somebody reads what isn't recorded
    function supported() {
      return !!win && typeof win.WebAssembly === 'object' && typeof win.Worker === 'function' && typeof win.BigInt64Array === 'function' &&
        !!(win.AudioContext || win.webkitAudioContext) && !!win.caches && win.isSecureContext !== false;
    }
    function recast() { people = cast(storyId, npcIds); }

    // ---- HD: the worker
    function checkCached() {
      if (!win || !win.caches) { hd.checked = true; return; }
      win.caches.has(HD_CACHE).then(function (has) {
        if (!has) return [false, false];
        return win.caches.open(HD_CACHE).then(function (c) {
          return Promise.all([c.match(FILES.model), c.keys()]).then(function (r) {
            // what an engine this one replaced left behind (254 MB of it) is no use to anyone
            var old = r[1].filter(function (q) { return OLD.test(q.url); });
            old.forEach(function (q) { c['delete'](q); });
            return [!!r[0], old.length > 0];
          });
        });
      }).then(function (r) { return r; }, function () { return [false, false]; }).then(function (r) {
        if (dead) return;
        hd.cached = r[0]; hd.checked = true; changed();
        // It's here already: just start it. And whoever had downloaded the
        // voices these replace gets these without being asked again.
        if (reads() && P.engine === 'hd' && (r[0] || r[1])) load();
        // Not here: what was waiting to find out is said by the device instead.
        if (!hd.cached) toDevice();
      });
    }
    function toDevice() {
      queue.forEach(function (u) { if (u.hd && !u.buf && !u.playing) u.hd = false; });
      pump();
    }
    function watch() {
      clearTimeout(hd.stall);
      if (hd.state !== 'loading') return;
      var w = hd.worker;
      hd.stall = setTimeout(function () { if (hd.worker === w && hd.state === 'loading') fail('it stopped responding while starting up'); }, 90000);
    }
    function fail(msg) {
      clearTimeout(hd.stall);
      if (hd.worker) { try { hd.worker.terminate(); } catch (e) { /* ignore */ } }
      hd.worker = null; hd.state = 'error'; hd.error = msg || 'failed to load';
      // whatever was waiting on it is said by the device instead
      changed(); toDevice();
      if (opts.onError) { try { opts.onError(hd.error); } catch (e) { /* ignore */ } }
    }
    function load() {
      if (dead || hd.worker || !supported()) return;
      var w;
      try { w = new win.Worker(opts.workerUrl, { type: 'module' }); } catch (e) { fail('this browser can’t run it'); return; }
      hd.worker = w; hd.state = 'loading'; hd.loaded = 0; hd.total = 0; hd.error = '';
      w.onmessage = function (e) {
        if (w !== hd.worker) return;
        var m = e.data || {};
        watch();
        if (m.type === 'progress') { hd.loaded = m.loaded; hd.total = m.total; changed(); }
        else if (m.type === 'ready') { hd.state = 'ready'; hd.cached = true; clearTimeout(hd.stall); changed(); pump(); }   // and say what was waiting for it
        else if (m.type === 'error') fail(m.message);
        else if (m.type === 'audio') got(m.id, m.pcm, m.sampleRate);
        else if (m.type === 'synth-error') got(m.id, null, 0);
      };
      w.onerror = function (e) { if (w !== hd.worker) return; try { e.preventDefault(); } catch (x) { /* ignore */ } fail((e && e.message) || 'it failed to start'); };
      w.postMessage({ type: 'init', files: FILES, sizes: SIZES });
      watch(); changed();
    }

    // ---- Web Audio
    function audio() {
      if (ac) return ac;
      var C = win.AudioContext || win.webkitAudioContext;
      if (!C) return null;
      try { ac = new C(); gainNode = ac.createGain(); gainNode.gain.value = 1; gainNode.connect(ac.destination); } catch (e) { ac = null; }
      return ac;
    }
    function unlock() {
      if (!on()) return;
      var a = (P.engine === 'hd' && supported()) || rec.state !== 'none' ? audio() : null;
      if (a && a.state === 'suspended') { try { a.resume(); } catch (e) { /* ignore */ } }
    }

    // ---- recorded lines
    function recGet(url, fresh) {   // → Promise<Response>, from this device's copy or the network
      var net = function (c) {
        return win.fetch(url, { cache: 'no-store' }).then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          if (!c) return r;
          var put; try { put = Promise.resolve(c.put(url, r.clone())); } catch (e) { put = Promise.reject(e); }
          put.then(null, function () { /* ignore */ });
          return r;
        });
      };
      if (!win.caches) return net(null);
      return win.caches.open(REC_CACHE).then(function (c) {
        var kept = function () { return c.match(url).then(function (hit) { if (!hit) throw new Error('offline'); return hit; }); };
        // the list is asked for anew each time (the copy is for when there is no network); a clip never changes
        return fresh ? net(c).then(null, kept) : c.match(url).then(function (hit) { return hit || net(c); });
      }, function () { return net(null); });
    }
    function recLoad() {
      clearTimeout(rec.timer);
      rec.tok++; rec.state = 'none'; rec.clips = null; rec.held = [];
      var v = recV(storyId);
      if (!v || !opts.recUrl || !win || typeof win.fetch !== 'function' || !(win.AudioContext || win.webkitAudioContext)) return;
      var tok = rec.tok, base = opts.recUrl + storyId + '/';
      rec.state = 'loading'; rec.base = base;
      var settle = function (j) {
        if (tok !== rec.tok || rec.state !== 'loading') return;
        clearTimeout(rec.timer);
        rec.clips = j && j.clips && typeof j.clips === 'object' ? j.clips : null;
        rec.state = rec.clips ? 'ready' : 'none';
        var held = rec.held; rec.held = [];
        held.forEach(function (h) { if (h.gen === gen) h.go(); });
        pump();
        if (rec.clips && opts.onRec) { try { opts.onRec(storyId); } catch (e) { /* ignore */ } }
        if (rec.clips) recSweep(base, rec.clips);
      };
      rec.timer = setTimeout(function () { settle(null); }, 6000);   // never keep a story waiting on it
      var bank = snipLoad();
      recGet(base + 'index.json?v=' + v, true).then(function (r) { return r.json(); })
        .then(function (j) { return bank.then(function () { return j; }); }).then(settle, function () { settle(null); });
    }
    function snipLoad() {   // → Promise, settled once the snippets are known (or known to be missing)
      if (!SNIP.v || snip.asked || !snip.base) return Promise.resolve();
      snip.asked = true;
      return recGet(snip.base + 'index.json?v=' + SNIP.v, true).then(function (r) { return r.json(); }).then(function (j) {
        if (dead || !j || !(j.go || j.end)) return;
        snip.bank = j;
        recSweep(snip.base, snipFiles(j));
      }, function () { snip.asked = false; });
    }
    function snipFiles(j) { var o = {}; [j.go, j.end].forEach(function (m) { Object.keys(m || {}).forEach(function (k) { o[k + (m === j.end ? '.' : '')] = m[k]; }); }); return o; }
    function snipBank() { var b = snip.bank; return b && b.stories && b.stories.indexOf(storyId) >= 0 ? b : null; }
    // Clips of this story that its list no longer names (a line re-recorded) are dropped.
    function recSweep(base, clips) {
      if (!win.caches) return;
      var keep = {};
      Object.keys(clips).forEach(function (k) { keep[base + clips[k] + '.mp3'] = 1; });
      win.caches.open(REC_CACHE).then(function (c) {
        return c.keys().then(function (ks) {
          ks.forEach(function (q) { if (q.url.indexOf(base) === 0 && /\.mp3$/.test(q.url) && !keep[q.url]) c['delete'](q); });
        });
      }).then(null, function () { /* ignore */ });
    }
    function recFetch(u) {
      var a = audio();
      if (!a) { u.bad = true; return; }
      recGet((u.base || rec.base) + u.rec + '.mp3').then(function (r) { return r.arrayBuffer(); }).then(function (ab) {
        return new Promise(function (ok, no) { var p = a.decodeAudioData(ab, ok, no); if (p && p.then) p.then(ok, no); });
      }).then(function (buf) { if (u.gen === gen) { u.abuf = buf; pump(); } }, function () { if (u.gen === gen) { u.bad = true; pump(); } });
    }
    // ---- whole stories kept on this device, to play with no network
    // The clips are the same ones played on demand, in the same cache: keeping a story is fetching the
    // rest of them now. keep.jobs[story] = { have, total, job … } while one is under way.
    var keep = { jobs: {} };
    // → Promise<{ base, urls }> (each clip once). here: as listed on this device, the network isn't asked;
    // get(url) → Promise<Response>: how a list is had instead
    function keepList(story, here, get) {
      var v = recV(story);
      if (!v || !opts.recUrl || !win || !win.caches || typeof win.fetch !== 'function') return Promise.reject(new Error('unavailable'));
      var base = opts.recUrl + story + '/', json = function (r) { return r.json(); };
      var list = function (u) { return here ? win.caches.open(REC_CACHE).then(function (c) { return c.match(u); }).then(function (r) { if (!r) throw new Error('not kept'); return r; }) : get ? get(u) : recGet(u, true); };
      // and the snippets, where the story is one of theirs
      var bank = SNIP.v && snip.base ? list(snip.base + 'index.json?v=' + SNIP.v).then(json).then(null, function (e) { if (e && e.name === 'QuotaExceededError') throw e; return null; }) : Promise.resolve(null);
      return Promise.all([list(base + 'index.json?v=' + v).then(json), bank]).then(function (js) {
        var seen = {}, urls = [], j = js[0], sj = js[1];
        var add = function (u) { if (!seen[u]) { seen[u] = 1; urls.push(u); } };
        Object.keys((j && j.clips) || {}).forEach(function (k) { add(base + j.clips[k] + '.mp3'); });
        if (sj && sj.stories && sj.stories.indexOf(story) >= 0) { var f = snipFiles(sj); Object.keys(f).forEach(function (k) { add(snip.base + f[k] + '.mp3'); }); }
        return { base: base, urls: urls };
      });
    }
    // what is in the cache: those who ask in the same breath share one look (as in keepers-img.js)
    var looking = null;
    function keepNames() {
      if (looking) return looking;
      looking = win.caches.open(REC_CACHE).then(function (c) { return c.keys(); }).then(function (ks) { var got = {}; ks.forEach(function (q) { got[q.url] = 1; }); return got; });
      Promise.resolve().then(function () { looking = null; });
      return looking;
    }
    function keepHave(list) {    // → Promise<{ total, have, missing }>
      return keepNames().then(function (got) {
        var abs = function (u) { try { return new win.URL(u, win.location.href).href; } catch (e) { return u; } };
        var missing = list.urls.filter(function (u) { return !got[abs(u)]; });
        return { total: list.urls.length, have: list.urls.length - missing.length, missing: missing };
      });
    }
    function keepStatus(story, here) {
      if (!recV(story)) return Promise.resolve({ story: story, recorded: false, total: 0, have: 0, mb: 0, busy: false });
      return keepList(story, here).then(keepHave).then(function (h) {
        return { story: story, recorded: true, total: h.total, have: h.have, mb: recMb(story), busy: !!keep.jobs[story] };
      }, function () { return { story: story, recorded: true, total: 0, have: 0, mb: recMb(story), busy: !!keep.jobs[story], offline: true }; });
    }
    // Fetch what is missing. onProgress(have, total, n): n, the bytes that came since the last call. Resolves
    // { total, have, failed, stopped }. After a stop, the next one starts afresh (see keepers-load.js).
    function keepGet(story, onProgress) {
      var at = keep.jobs[story];
      if (at) {
        if (onProgress) { at.tell.push(onProgress); try { onProgress(at.have, at.total, 0); } catch (e) { /* ignore */ } }
        return at.done;
      }
      var L = win && win.__KeepersLoad;
      if (!L || !win.caches || typeof win.fetch !== 'function') return Promise.reject(new Error('unavailable'));
      at = keep.jobs[story] = { have: 0, total: 0, tell: onProgress ? [onProgress] : [], job: null, done: null };
      var tell = function (n) { at.tell.forEach(function (f) { try { f(at.have, at.total, n); } catch (e) { /* ignore */ } }); };
      var job = at.job = L.job(tell), out = function (r) { var o = { total: at.total, have: at.have, failed: r.failed, stopped: job.stopped }; if (r.full) o.full = true; return o; };
      at.done = Promise.race([win.caches.open(REC_CACHE).then(function (c) {
        return keepList(story, false, function (u) {   // (the list as it is now; the one kept here, if that can't be had)
          return L.file(job, c, u).then(null, function (e) { if (job.stopped || e.name === 'QuotaExceededError') throw e; }).then(function () { return c.match(u); })
            .then(function (r) { if (!r) throw new Error('no list'); return r; });
        }).then(keepHave).then(function (h) {
          at.have = h.have; at.total = h.total;
          tell(0);
          return L.all(job, c, h.missing, function () { at.have++; tell(0); }, function (u) { return !!snip.base && u.indexOf(snip.base) === 0; });   // (the snippets are shared)
        });
      }).then(null, function (e) { if (e && e.name === 'QuotaExceededError') return { failed: 1, full: true }; throw e; }), job.over.then(function () { return { failed: 0 }; })]).then(out);
      var fin = function () { if (keep.jobs[story] === at) delete keep.jobs[story]; };
      at.done.then(fin, fin);
      return at.done;
    }
    function keepStop(story) { var at = keep.jobs[story]; if (at) { delete keep.jobs[story]; at.job.stop(); } }
    function keepDrop(story) {
      keepStop(story);
      if (!win || !win.caches || !opts.recUrl) return Promise.resolve(0);
      var base; try { base = new win.URL(opts.recUrl + story + '/', win.location.href).href; } catch (e) { base = opts.recUrl + story + '/'; }
      return win.caches.open(REC_CACHE).then(function (c) {
        return c.keys().then(function (ks) {
          var mine = ks.filter(function (q) { return q.url.indexOf(base) === 0; });
          return Promise.all(mine.map(function (q) { return c['delete'](q); })).then(function () { return mine.length; });
        });
      });
    }

    // A recording that can't be had (no network, a file that won't decode) is spoken instead; a
    // snippet, with the rest of its sentence (all of it, if none of it has been heard yet).
    function unrec(u) {
      clearTimeout(u.wait);
      var i = queue.indexOf(u);
      if (i < 0) return;
      if (u.only) { queue.splice(i, 1); (u.cues || []).forEach(cue); return; }   // a big scene's line is never spoken by another voice
      if (!u.sent) { queue.splice.apply(queue, [i, 1].concat(spread(pieces(u.who, u.text).map(function (x) { x.tag = u.tag; return x; }), u.cues))); return; }
      var j = i, rest = [], cs = [], n = 0, all = 0;
      for (var k = i; k < queue.length && queue[k].sent === u.sent && !queue[k].playing; k++) all += Math.max(1, queue[k].text.length);
      while (j < queue.length && queue[j].sent === u.sent && !queue[j].playing) {
        var q = queue[j], len = Math.max(1, q.text.length);
        clearTimeout(q.wait); rest.push(q.text);
        (q.cues || []).forEach(function (c) { if (!c.done) cs.push({ sfx: c.sfx, surface: c.surface, f: (n + c.f * len) / all }); });
        n += len; j++;
      }
      queue.splice.apply(queue, [i, j - i].concat(spread(pieces(null, u.sent.begun ? rest.join(' ') + '.' : u.sent.text), cs)));
    }

    // ---- the line of things to say
    // u: { id, gen, who, text, hd, sid, ls, dp, g, buf, asked, playing }; a snippet: { rec, base, join, gap, sent }
    // asked: the worker has been given it. sent: the sentence a snippet belongs to, { text, begun }
    function got(id, pcm, rate) {
      for (var i = 0; i < queue.length; i++) {
        var u = queue[i];
        if (u.id !== id) continue;
        if (!pcm || !pcm.length) { queue.splice(i, 1); break; }
        u.buf = level(pcm); u.rate = rate || 22050;
        break;
      }
      pump();
    }
    // Somebody is typing: making the next sentences, which is hard work, can wait until they pause.
    var quiet = 0, quietT = 0;
    function busy() {
      quiet = Date.now() + 700;
      if (!quietT && hd.state === 'ready' && queue.length) quietT = setTimeout(function again() { quietT = 0; if (Date.now() < quiet) quietT = setTimeout(again, quiet - Date.now() + 10); else pump(); }, 710);
    }
    function pump() {
      if (dead) return;
      // hand HD lines to the worker as they come (it works through them in order)
      if (hd.state === 'ready' && Date.now() >= quiet) {
        queue.forEach(function (u) {
          if (!u.hd || u.asked) return;
          u.asked = true;
          hd.worker.postMessage({ type: 'synth', id: u.id, text: u.text, lengthScale: u.ls || 1, sid: u.sid });
        });
      }
      // play what's at the front
      while (queue.length) {
        var u = queue[0];
        if (u.playing) { ahead(); break; }
        if (u.rec) {
          if (u.abuf && play(u, u.abuf, u.join ? u.gap : 0.3, u.join ? u.gap : 0.42)) { u.abuf = null; ahead(); break; }
          if (u.abuf || u.bad) { unrec(u); continue; }
          if (!u.wait) u.wait = waitFor(u);
          break;
        }
        if (u.hd) {
          if (!u.buf) break;
          if (!playHd(u)) { u.hd = false; continue; }
        } else {
          var pd = playDevice(u);
          if (pd === WAIT) break;
          if (!pd) { queue.shift(); continue; }
        }
        break;
      }
      setSpeaking(queue.length > 0 || rec.held.length > 0);
    }
    // The snippets of a sentence go in one after another as they arrive, each put right behind the
    // one before it, so the pause between them is the sentence's own.
    function ahead() {
      for (var i = 1; i < queue.length && queue[i - 1].playing; i++) {
        var nx = queue[i];
        if (nx.playing) continue;
        if (!nx.join || !nx.abuf || !play(nx, nx.abuf, nx.gap, nx.gap)) break;
        nx.abuf = null;
      }
    }
    // a recording that is slow to come doesn't hold the story up for long
    function waitFor(u) { return setTimeout(function () { if (u.gen === gen && !u.playing && !u.abuf) { u.bad = true; pump(); } }, 8000); }
    function done(u) {
      if (u.gen !== gen) return;
      var i = queue.indexOf(u);
      if (i >= 0) queue.splice(i, 1);
      pump();
    }
    function playHd(u) {
      var a = audio(), buf;
      if (!a) return false;
      try {
        buf = a.createBuffer(1, u.buf.length, u.rate);
        buf.getChannelData(0).set(u.buf);
      } catch (e) { return false; }
      // a breath between sentences, a longer one when the speaker changes
      if (!play(u, buf, 0.14, 0.34)) return false;
      u.buf = null;
      return true;
    }
    function tagged(u) { if (u.tag != null && opts.onLine) { try { opts.onLine(u.tag); } catch (e) { /* ignore */ } } }
    // Play a buffer after what is playing, `same` seconds on (or `other`, when the speaker changes).
    function play(u, buf, same, other) {
      var a = audio(), src;
      if (!a) return false;
      if (a.state === 'suspended') { try { a.resume(); } catch (e) { /* ignore */ } }
      try {
        src = a.createBufferSource();
        src.buffer = buf; src.connect(gainNode);
      } catch (e) { return false; }
      var t = Math.max(a.currentTime + 0.03, nextT + (lastWho === u.who ? same : other));
      try { src.start(t); } catch (e) { return false; }
      // it sounds: noted before anything else is done, or it would be started again over itself
      u.playing = true; nextT = t + buf.duration; lastWho = u.who;
      src.onended = function () { var i = live.indexOf(src); if (i >= 0) live.splice(i, 1); done(u); };
      live.push(src);
      clearTimeout(u.wait);
      if (u.sent) u.sent.begun = true;
      cuesFor(u, t - a.currentTime, buf.duration);
      tagged(u);
      return true;
    }
    // The device's own voices: the best English one for the narrator, and for
    // the cast the others in turn, a man's or a woman's where the name says so.
    var VOX = null;
    var FEM = /female|woman|samantha|karen|moira|tessa|victoria|zira|hazel|susan|aria|jenny|sonia|libby|fiona|serena|kate|allison|ava|emma|amy|joanna|salli|nicky|martha|catherine/i;
    var MAL = /\bmale\b|\bman\b|daniel|alex\b|fred|aaron|arthur|david|mark\b|george|guy\b|ryan|oliver|thomas|tom\b|gordon|lee\b|rishi|james|brian|eric|roger|christopher/i;
    function voices() {
      var ss = win && win.speechSynthesis; if (!ss) return null;
      var vs = []; try { vs = ss.getVoices() || []; } catch (e) { vs = []; }
      if (!vs.length) return null;
      if (VOX && VOX.n === vs.length) return VOX;
      var en = vs.filter(function (v) { return /^en([-_]|$)/i.test(v.lang || ''); });
      if (!en.length) en = vs.slice();
      var score = function (v) { var n = v.name || ''; return (/natural|neural|premium|enhanced|siri/i.test(n) ? 4 : 0) + (/google|online/i.test(n) ? 2 : 0) + (v.localService ? 1 : 0) + (/en[-_]GB/i.test(v.lang || '') ? 1 : 0) - (/novelty|whisper|bells|bubbles|zarvox|trinoids|organ|cellos|boing|jester|wobble|albert|bad news|good news|bahh|deranged|hysterical|superstar/i.test(n) ? 20 : 0); };
      en.sort(function (a, b) { return score(b) - score(a); });
      en = en.filter(function (v) { return score(v) > -10; });
      VOX = { n: vs.length, all: en, m: en.filter(function (v) { return MAL.test(v.name) && !FEM.test(v.name); }), f: en.filter(function (v) { return FEM.test(v.name); }) };
      return VOX;
    }
    function playDevice(u) {
      var ss = win && win.speechSynthesis;
      if (!ss || typeof win.SpeechSynthesisUtterance !== 'function') return false;
      var wait = devReady(ss);
      if (wait) { clearTimeout(devT); devT = setTimeout(pump, wait); return WAIT; }
      var x = new win.SpeechSynthesisUtterance(u.text), V = voices(), v = null, pitch = u.dp || 1;
      if (V && u.self) {
        // the player's own words: a plain voice of the device, other than the narrator's
        var nv = narrator(P.narrator), np = V[nv.g] && V[nv.g].length ? V[nv.g][0] : V.all[0];
        v = V.all.filter(function (x) { return x !== np; })[0] || V.all[0];
      } else if (V) {
        var pool = V[u.g] && V[u.g].length ? V[u.g] : null;
        if (u.who == null) v = pool ? pool[0] : V.all[0];
        else if (pool) v = pool[(pool.length > 1 ? 1 : 0) + hash(storyId + ':' + u.who) % Math.max(1, pool.length - 1)] || pool[0];
        else { v = V.all[0]; pitch *= u.g === 'm' ? 0.8 : 1.15; }
      }
      if (v) { x.voice = v; x.lang = v.lang; } else x.lang = 'en-GB';
      x.pitch = Math.max(0.3, Math.min(2, pitch)); x.rate = 1;
      u.playing = true; tagged(u);
      var cs = u.cues || [], said = u.text.length;
      if (cs.length) {
        x.onstart = function () { cs.forEach(function (c) { cueAt(c, c.f * said / 14, u.gen); }); };
        x.onboundary = function (ev) { var at = ev && ev.charIndex; if (typeof at === 'number') cs.forEach(function (c) { if (c.f * said <= at) cue(c); }); };
      }
      // some browsers lose the end of an utterance: never wait on it for ever. An end while the
      // device is still speaking, or far sooner than the words could be said, is looked at again.
      // (only where the device says whether it is speaking: one that never says can't be watched)
      var t0 = Date.now(), most = 4000 + u.text.length * 110, least = typeof ss.speaking === 'boolean' ? u.text.length * 20 : 0, endT = 0;
      var fin = false, end = function () {
        if (fin || u.gen !== gen) { clearTimeout(guard); clearTimeout(endT); return; }
        var t = Date.now() - t0;
        if (t < most && (devBusy(ss) || t < least)) { clearTimeout(endT); endT = setTimeout(end, 120); return; }
        fin = true; clearTimeout(guard); clearTimeout(endT); if (utter === x) utter = null;
        cs.forEach(cue); done(u);
      };
      var guard = setTimeout(end, most);
      x.onend = end; x.onerror = end;
      utter = x;   // held on to: an utterance nobody holds can be collected before it ends
      try { ss.speak(x); } catch (e) { clearTimeout(guard); u.playing = false; utter = null; return false; }
      return true;
    }

    // `names` ({ me, them }: the players' names, as this line's reader knows them)
    // lets a line that names a player be found under its recorded wording;
    // `asked`: somebody pressed for it, so it is said whatever is switched on
    // `cues`: sounds in it, [{ sfx, f, surface }], f how far through the line each comes
    // `only`: from its recording, or not at all (a big scene)
    // `tag`: whatever the page knows the line by, told to opts.onLine as it starts to be heard
    function say(who, text, names, asked, cues, only, tag) {   // → true when it is to be heard
      if (dead) return false;
      var isNarr = who == null;
      if (!asked && (isNarr ? !P.narr : !P.chars)) return false;
      cues = (cues || []).map(function (c) { return { sfx: c.sfx, f: c.f || 0, surface: c.surface }; });
      // not known yet whether the story has this line recorded: it waits to find out
      if (rec.state === 'loading') { rec.held.push({ gen: gen, go: function () { say(who, text, names, asked, cues, only, tag); } }); setSpeaking(true); return true; }
      var file = fileOf(who, text, names);
      if (!file && only) return false;
      var us = file ? null : isNarr ? stitched(text, names) : null;
      if (file) {
        var u = { id: 'k' + (++seq), gen: gen, who: isNarr ? null : who, text: text, rec: file, cues: cues, only: !!only, tag: tag };
        queue.push(u); recFetch(u);
      } else if (us) {
        us.forEach(function (x) { x.tag = tag; });
        queue.push.apply(queue, spread(us, cues));
        us.forEach(function (x) { if (x.rec) recFetch(x); });
      } else {
        var ps = pieces(who, text);
        if (!ps.length) return false;
        ps.forEach(function (x) { x.tag = tag; });
        queue.push.apply(queue, spread(ps, cues));
      }
      pump();
      return true;
    }
    function fileOf(who, text, names) { return (rec.clips && (rec.clips[key(who, text)] || (names && rec.clips[key(who, unname(text, names.me, names.them))]))) || null; }
    function whole(ls, names) { return ls.length > 0 && ls.every(function (l) { return !!fileOf(l.who, l.text, names); }); }
    // A big scene: a message all of whose pieces ([{ who, text, cues }]) are recorded is played, in
    // everyone's own voices, whatever else is switched on; one that isn't is left to `others()`.
    // → true when it is played, or may be (its list of recordings is still on its way)
    function scene(ls, names, others, tag) {
      if (dead || !P.big || !ls.length) return false;
      if (rec.state === 'loading') {
        rec.held.push({ gen: gen, go: function () { if (!scene(ls, names, null, tag) && others) others(); } });
        setSpeaking(true);
        return true;
      }
      if (!whole(ls, names)) return false;
      ls.forEach(function (l) { say(l.who == null ? null : l.who, l.text, names, true, l.cues, true, tag); });
      return true;
    }
    // A narrator's line with no recording of its own, sentence by sentence: one that has a
    // recording, or that the snippets cover, is played from them; any other is spoken. null when
    // no sentence of it is covered.
    function stitched(text, names) {
      var bank = snipBank();
      if (!bank) return null;
      var out = [], any = false;
      sentences(clean(text)).forEach(function (s) {
        s = s.trim();
        if (!/[A-Za-z0-9À-ɏ]/.test(s)) return;
        var un = names ? unname(s, names.me, names.them) : s;
        var whole = rec.clips && (rec.clips[key(null, s)] || rec.clips[key(null, un)]);
        if (whole) { any = true; out.push({ id: 'k' + (++seq), gen: gen, who: null, text: s, rec: whole }); return; }
        var ps = stitch(un, bank) || (un !== s ? stitch(s, bank) : null);
        if (!ps) { out.push.apply(out, pieces(null, s)); return; }
        any = true;
        var sent = { text: s, begun: false };
        ps.forEach(function (p, i) {
          out.push({ id: 'k' + (++seq), gen: gen, who: null, text: p.text, rec: p.file, base: snip.base, sent: sent, join: i > 0, gap: i > 0 ? ps[i - 1].after : 0 });
        });
      });
      return any ? out : null;
    }
    // A line as the pieces a voice engine says.
    function pieces(who, text) {
      var isNarr = who == null, out = [];
      var n = narrator(P.narrator), p = isNarr ? { sid: n.sid, ls: n.ls, dp: 1, kind: n.g + 'a' } : people[who];
      if (!isNarr && p === undefined) { npcIds.push(who); recast(); p = people[who]; }
      if (!p) return out;
      var useHd = hdNow();
      split(text).forEach(function (s) {
        out.push({ id: 'k' + (++seq), gen: gen, who: isNarr ? null : who, text: s, hd: useHd, sid: p.sid, ls: p.ls || 1, dp: p.dp || 1, g: p.kind.charAt(0) });
      });
      return out;
    }
    // HD when it's running, or about to be (starting from this device's copy takes a moment;
    // a first download takes a minute or more, and the device's voices fill in meanwhile),
    // or when it isn't known yet whether this device has it: a story's first lines wait for that
    function hdNow() { return P.engine === 'hd' && supported() && (hd.state === 'ready' || (hd.state === 'loading' && hd.cached) || (hd.state === 'idle' && !hd.checked)); }
    // The player's own words: in HD, a speaker nobody in the story has, of the other sex from the
    // narrator's (it is heard right before the narration); with the device, a voice of its own.
    function ownPieces(text) {
      var sp = ownSpeaker(narrator(P.narrator).g, people), useHd = hdNow() && !!sp;
      return split(text).map(function (t) {
        return { id: 'k' + (++seq), gen: gen, who: '@me', self: true, text: t, hd: useHd, sid: sp ? sp[0] : 0, ls: sp ? sp[2] : 1, dp: 1, g: '' };
      });
    }
    function stop() {
      gen++;
      queue.forEach(function (u) { clearTimeout(u.wait); });
      cueT.forEach(clearTimeout); cueT = [];
      queue = []; rec.held = [];
      if (hd.worker && hd.state === 'ready') { try { hd.worker.postMessage({ type: 'cancel' }); } catch (e) { /* ignore */ } }
      live.forEach(function (s) { s.onended = null; try { s.stop(); } catch (e) { /* ignore */ } });
      live = []; nextT = 0; lastWho = undefined;
      var utterWas = !!utter;
      clearTimeout(devT); utter = null; devWait = 0;
      // a pause after cutting the device off, not after a cancel that found it quiet
      try { var ss = win && win.speechSynthesis; if (ss) { if (devBusy(ss) || utterWas) cancelAt = Date.now(); ss.cancel(); } } catch (e) { /* ignore */ }
      setSpeaking(false);
    }

    checkCached();
    return {
      set: function (o) {
        var was = on(), eng = P.engine;
        ['narr', 'chars', 'big'].forEach(function (k) { if (o[k] != null) P[k] = !!o[k]; });
        if (o.engine) P.engine = o.engine === 'device' ? 'device' : 'hd';
        if (o.narrator) P.narrator = narrator(o.narrator).id;
        if (!on() || eng !== P.engine || queue.some(function (u) { return u.only ? !P.big : u.who == null ? !P.narr : !P.chars; })) stop();
        if (reads() && P.engine === 'hd' && hd.cached && hd.state === 'idle') load();
        if (was !== on()) changed();
      },
      story: function (id, ids) { stop(); storyId = String(id || ''); npcIds = (ids || []).slice(); recast(); recLoad(); },
      say: say, scene: scene, stop: stop, unlock: unlock, busy: busy,
      on: on,
      // is every one of these lines recorded? (false while that isn't known yet)
      has: function (ls, names) { return whole(ls || [], names); },
      download: function () { if (hd.state === 'idle' || hd.state === 'error') load(); },
      hd: function () { return { supported: supported(), cached: hd.cached, state: hd.state, loaded: hd.loaded, total: hd.total, error: hd.error, mb: DOWNLOAD_MB }; },
      preview: function (text, names) { stop(); say(null, text, names); },
      // a line said again on request: the narrator's (who null) or a person's, whatever is switched on
      replay: function (who, text, names, cues) { stop(); say(who == null ? null : who, text, names, true, cues); },
      // several lines, one after another, on request: [{ who, text, cues }]
      lines: function (ls, names) { stop(); (ls || []).forEach(function (l) { say(l.who == null ? null : l.who, l.text, names, true, l.cues); }); },
      // what the player typed, read back in a voice of their own (never a recording), and then,
      // where given, what came of it: [{ who, text }], as replay() says each
      own: function (text, after, names) {
        stop();
        queue.push.apply(queue, ownPieces(text));
        pump();
        (after || []).forEach(function (l) { say(l.who == null ? null : l.who, l.text, names, true, l.cues); });
      },
      rec: function () { return { state: rec.state, n: rec.clips ? Object.keys(rec.clips).length : 0, snips: snipBank() ? Object.keys(snipFiles(snip.bank)).length : 0 }; },
      // a story's recordings kept whole on this device: status(story, here), get(story, onProgress), stop(story), remove(story);
      // here: go by the list that is kept on this device, and leave the network alone
      offline: { stories: function () { return Object.keys(REC).concat(Object.keys(SCENES)); }, mb: recMb, status: keepStatus, get: keepGet, stop: keepStop, remove: keepDrop },
      destroy: function () {
        stop(); dead = true;
        Object.keys(keep.jobs).forEach(keepStop);
        clearTimeout(hd.stall); clearTimeout(rec.timer); rec.tok++;
        if (hd.worker) { try { hd.worker.terminate(); } catch (e) { /* ignore */ } hd.worker = null; }
        if (ac) { try { ac.close(); } catch (e) { /* ignore */ } ac = null; }
      }
    };
  }

  var api = { create: create, cast: cast, ownSpeaker: ownSpeaker, FILES: FILES, clean: clean, split: split, level: level, NARRATORS: NARRATORS, CAST: CAST, SPEAKERS: SPEAKERS, KIND: KIND, REC: REC, SCENES: SCENES, SNIP: SNIP, key: key, lineOf: lineOf, piecesOf: piecesOf, spread: spread, unname: unname, docParts: docParts, snipWords: snipWords, stitch: stitch, sentences: function (t) { return sentences(clean(t)); } };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.__KeepersVoice = api;
})(typeof window !== 'undefined' ? window : null);
