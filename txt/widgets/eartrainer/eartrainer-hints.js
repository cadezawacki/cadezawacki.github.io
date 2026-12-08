/* Ear Trainer — the theory sheet (loaded on first open). Original text.
   Each skill's page is HTML; chips with data-act="demo" play an example. */
(function () {
  'use strict';
  function d(k, label) { return '<button type="button" class="et-chip" data-act="demo" data-k="' + k + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5.8v12.4a.8.8 0 0 0 1.2.7l9.6-6.2a.8.8 0 0 0 0-1.4L9.7 5.1a.8.8 0 0 0-1.2.7z" fill="currentColor"/></svg>' + label + '</button>'; }
  function chips() { return '<div class="et-chips">' + Array.prototype.join.call(arguments, '') + '</div>'; }
  function row(cells, th) { var t = th ? 'th' : 'td'; return '<tr>' + cells.map(function (c) { return '<' + t + '>' + c + '</' + t + '>'; }).join('') + '</tr>'; }

  var H = {};

  H.iv =
    '<h3>What you’re hearing</h3>' +
    '<p>An interval is the distance between two notes. Its <em>number</em> counts letter names from one note to the other, both ends included (C up to E is a third: C, D, E). Its <em>quality</em> (perfect, major, minor, augmented, diminished) pins down the exact size in half steps.</p>' +
    '<h3>Each one’s color</h3>' +
    '<table>' + row(['', 'Half steps', 'Sounds like'], true) +
    row([d('iv:1', 'm2'), '1', 'A tight rub; the notes grind against each other']) +
    row([d('iv:2', 'M2'), '2', 'One step of a scale; plain and moving']) +
    row([d('iv:3', 'm3'), '3', 'Dark and soft; the bottom of a minor chord']) +
    row([d('iv:4', 'M3'), '4', 'Bright and settled; the bottom of a major chord']) +
    row([d('iv:5', 'P4'), '5', 'Open, a little unfinished, as if it wants to fall back']) +
    row([d('iv:6', 'TT'), '6', 'Restless; exactly half an octave, neither up nor down']) +
    row([d('iv:7', 'P5'), '7', 'Hollow, strong and stable']) +
    row([d('iv:8', 'm6'), '8', 'Bittersweet and yearning']) +
    row([d('iv:9', 'M6'), '9', 'Warm and wide, like a big major third']) +
    row([d('iv:10', 'm7'), '10', 'Bluesy; reaches for the octave and stops short']) +
    row([d('iv:11', 'M7'), '11', 'Sharp and bright, a half step below the octave']) +
    row([d('iv:12', 'P8'), '12', 'The same note, higher; the two fuse into one']) +
    '</table>' +
    '<h3>Tricks that help</h3>' +
    '<ul>' +
    '<li><em>Flip it.</em> An interval and its upside-down twin add up to nine: a third flips to a sixth, a second to a seventh. Major flips to minor, perfect stays perfect. If a sixth is hard, sing the top note an octave lower and hear the third.</li>' +
    '<li><em>Going down,</em> treat the second (lower) note as home and ask how far the first one was above it.</li>' +
    '<li><em>Together (harmonic),</em> listen for roughness: seconds and sevenths buzz, thirds and sixths blend sweetly, fourths, fifths and octaves sound hollow and pure.</li>' +
    '<li><em>Compound intervals</em> are an octave plus a simple one: a 10th is an octave and a 3rd, a 12th an octave and a 5th. Hear the top note an octave lower, name that, then add the octave back.</li>' +
    '</ul>';

  H.ch =
    '<h3>Built from thirds</h3>' +
    '<p>A triad stacks two thirds on a root. Which thirds you stack decides its mood. A seventh chord adds one more third on top.</p>' +
    '<table>' + row(['', 'Thirds', 'Sounds like'], true) +
    row([d('ch:maj', 'Major'), 'M3 + m3', 'Bright, resolved, at rest']) +
    row([d('ch:min', 'Minor'), 'm3 + M3', 'Darker and softer, still at rest']) +
    row([d('ch:dim', 'Dim'), 'm3 + m3', 'Small, tight, unstable']) +
    row([d('ch:aug', 'Aug'), 'M3 + M3', 'Stretched and floating, as if mid-question']) +
    row([d('ch:sus2', 'Sus2'), '2nd instead of a 3rd', 'Open and airy, neither major nor minor']) +
    row([d('ch:sus4', 'Sus4'), '4th instead of a 3rd', 'Waiting; it wants to settle onto the 3rd']) +
    '</table>' +
    '<p>A suspended chord turned upside down can be another suspended chord: C sus2 with G in the bass is the same three notes as G sus4. When the notes match, either name counts.</p>' +
    '<h3>Seventh chords</h3>' +
    '<table>' + row(['', 'Built as', 'Sounds like'], true) +
    row([d('ch:maj7', 'Maj7'), 'major + M7', 'Dreamy, soft, polished']) +
    row([d('ch:dom7', '7'), 'major + m7', 'Bluesy and pushy; it wants to move on']) +
    row([d('ch:min7', 'm7'), 'minor + m7', 'Mellow and smooth']) +
    row([d('ch:hdim7', 'm7♭5'), 'diminished + m7', 'Dark and searching (half-diminished)']) +
    row([d('ch:dim7', 'Dim7'), 'all minor thirds', 'Dramatic, tense, symmetrical']) +
    row([d('ch:mmaj7', 'mMaj7'), 'minor + M7', 'Suspense; a minor chord with a sharp edge']) +
    '</table>' +
    '<h3>Inversions</h3>' +
    '<p>An inversion says which chord tone is lowest. <em>Root position</em> sounds the most grounded. In <em>1st inversion</em> the 3rd is in the bass: lighter, less weight. In <em>2nd inversion</em> the 5th is in the bass: it leans and wants to move. In <em>3rd inversion</em> the 7th is in the bass and it wants to step down.</p>' +
    '<p>Hum the lowest note you hear (the Bass note button plays it), then listen to the chord above it. A diminished seventh and an augmented triad are built from equal steps, so their inversions sound alike; any matching answer counts.</p>';

  H.sc =
    '<h3>Two families</h3>' +
    '<p>Listen to the third note first. A major third puts the scale in the bright family; a minor third in the dark one. Then listen for the one note that gives each scale its color.</p>' +
    '<table>' + row(['', 'Compared with', 'Its color'], true) +
    row([d('sc:major', 'Major'), '—', 'Half steps at 3–4 and 7–8; bright and familiar']) +
    row([d('sc:lydian', 'Lydian'), 'major, raised 4', 'Brighter still; floating, a little magical']) +
    row([d('sc:mixo', 'Mixolydian'), 'major, lowered 7', 'Relaxed and rootsy; no pull up to the tonic']) +
    row([d('sc:minor', 'Natural minor'), '—', 'Dark and plain; the 6 and 7 are both low']) +
    row([d('sc:dorian', 'Dorian'), 'minor, raised 6', 'A lighter, hopeful minor']) +
    row([d('sc:phryg', 'Phrygian'), 'minor, lowered 2', 'Darker; a half step right above the tonic']) +
    row([d('sc:locr', 'Locrian'), 'minor, lowered 2 and 5', 'Unsteady; the tonic never feels like home']) +
    row([d('sc:harm', 'Harmonic minor'), 'minor, raised 7', 'A wide gap between 6 and 7; dramatic']) +
    row([d('sc:mel', 'Melodic minor'), 'minor, raised 6 and 7', 'Minor at the bottom, major at the top']) +
    '</table>' +
    '<h3>Other colors</h3>' +
    '<ul>' +
    '<li>' + d('sc:majpent', 'Major pentatonic') + ' Five notes, no half steps: 1 2 3 5 6. Open and simple.</li>' +
    '<li>' + d('sc:minpent', 'Minor pentatonic') + ' 1 ♭3 4 5 ♭7. The backbone of countless riffs.</li>' +
    '<li>' + d('sc:blues', 'Blues') + ' The minor pentatonic plus a ♭5 passing tone; listen for the crunch between 4 and 5.</li>' +
    '<li>' + d('sc:whole', 'Whole tone') + ' Six notes, all whole steps. No half steps means no pull anywhere: dreamy and directionless.</li>' +
    '</ul>' +
    '<p>The modes share their notes with the major scale; only the home note changes. That’s why the color note matters more than the notes themselves.</p>';

  H.pr =
    '<h3>Reading Roman numerals</h3>' +
    '<p>A numeral names the scale degree a chord is built on. Upper case is a major chord, lower case minor, a small circle (°) diminished. In C major, I is C, ii is D minor, IV is F, V is G, vi is A minor.</p>' +
    chips(d('ca:major', 'Major cadence'), d('ca:minor', 'Minor cadence')) +
    '<p>Each question starts with a short cadence (I IV V I) to set the key. Keep that home chord in your ear.</p>' +
    '<h3>Three jobs</h3>' +
    '<ul>' +
    '<li><em>Home</em> (I, and its stand-ins vi and iii): at rest.</li>' +
    '<li><em>Away</em> (IV and ii): moving off, opening up.</li>' +
    '<li><em>Tension</em> (V, V7, vii°): leaning hard back toward I.</li>' +
    '</ul>' +
    chips(d('pr:IV', 'I IV I'), d('pr:V', 'I V I'), d('pr:vi', 'I vi I'), d('pr:ii', 'I ii I'), d('pr:iii', 'I iii I'), d('pr:V7', 'I V7 I')) +
    '<h3>Follow the bass</h3>' +
    '<p>The lowest notes trace the roots. A bass that drops a fifth (or climbs a fourth) into a chord is the strongest move in tonal music; V to I does exactly that. V going to vi instead of I is a “deceptive” move: the bass steps up and the arrival turns minor.</p>' +
    '<h3>Minor keys</h3>' +
    '<p>In minor, i, iv and v are minor; III, VI and VII are major. Composers usually raise the 7th so that V is major and pulls harder home.</p>' +
    chips(d('pr:iv', 'i iv i'), d('pr:V@minor', 'i V i'), d('pr:VI', 'i VI i'), d('pr:VII', 'i VII i'), d('pr:III', 'i III i'));

  H.md =
    '<h3>A way to work</h3>' +
    '<ul>' +
    '<li>Listen to the whole melody once without answering. Hum it back.</li>' +
    '<li>Find the first note against the key (do). Often the melody starts on 1, 3 or 5.</li>' +
    '<li>Then follow the shape: does each note step (to the neighbor) or leap? Up or down?</li>' +
    '<li>Leaps usually land on notes of the home chord (1, 3, 5). Endings usually come to rest on 1.</li>' +
    '</ul>' +
    '<p>Play the question again as often as you like, and use the Tonic button to re-center. Tapping an answer plays it, so you can check each note before moving on. Undo takes back the last note.</p>' +
    '<h3>Degree names</h3>' +
    '<p>Numbers and solfège name the same thing: the position in the key. Switch between them in Settings.</p>' +
    '<table>' + row(['Number', 'Solfège', ''], true) +
    row(['1', 'do', d('md:0', 'Hear')]) + row(['2', 're', d('md:2', 'Hear')]) + row(['3', 'mi', d('md:4', 'Hear')]) +
    row(['4', 'fa', d('md:5', 'Hear')]) + row(['5', 'sol', d('md:7', 'Hear')]) + row(['6', 'la', d('md:9', 'Hear')]) + row(['7', 'ti', d('md:11', 'Hear')]) +
    '</table>' +
    '<p>Chromatic notes use flats and sharps: ♭3 is me, ♭6 is le, ♭7 is te, ♭2 is ra, ♯4 is fi.</p>';

  H.dg =
    '<h3>Every note has a pull</h3>' +
    '<p>Once a key is set, each note leans somewhere. Naming the lean is often quicker than naming the note.</p>' +
    '<table>' + row(['', 'Pull'], true) +
    row([d('dg:0', '1 do'), 'Home. Complete rest.']) +
    row([d('dg:2', '2 re'), 'Just above home; wants to step down to 1.']) +
    row([d('dg:4', '3 mi'), 'Stable and sweet; part of the home chord.']) +
    row([d('dg:5', '4 fa'), 'Leans down to 3.']) +
    row([d('dg:7', '5 sol'), 'Strong and stable; the other pillar of the key.']) +
    row([d('dg:9', '6 la'), 'Gentle; tends to drift down to 5.']) +
    row([d('dg:11', '7 ti'), 'The leading tone: pulls hard up to 1.']) +
    '</table>' +
    '<h3>When you’re unsure</h3>' +
    '<p>Hold the note in your head and sing your way to the nearest do, counting steps. If you move up two steps to reach do, you started on 6.</p>' +
    '<h3>Outside the scale</h3>' +
    '<p>' + d('dg:3', '♭3') + ' turns things minor. ' + d('dg:10', '♭7') + ' sounds relaxed and bluesy. ' + d('dg:8', '♭6') + ' sighs down to 5. ' + d('dg:6', '♯4') + ' presses up into 5. ' + d('dg:1', '♭2') + ' sinks onto 1.</p>';

  H.pm =
    '<h3>How it listens</h3>' +
    '<p>Pitch match uses your microphone only after you turn it on, and only while this exercise is open. The sound is analyzed on this device; nothing is recorded or sent anywhere. While the trainer plays a note it stops listening, so headphones aren’t needed.</p>' +
    '<h3>Getting it in tune</h3>' +
    '<ul>' +
    '<li>Sing a steady “oo” or “ah” at a comfortable volume. Breathy or very quiet tones are hard to read.</li>' +
    '<li>Watch the needle: left is flat (too low), right is sharp (too high). Slide slowly toward the middle and hold it there; the bar fills while you stay in the zone.</li>' +
    '<li>If the target sits too high or low for you, pick a different range in Settings. You can also play an instrument instead of singing.</li>' +
    '</ul>' +
    '<h3>How close is close</h3>' +
    '<p>A half step is 100 cents. Within ±25 cents sounds in tune to most listeners; ±10 cents takes a trained ear and a steady voice. Each level narrows the zone.</p>' +
    '<h3>Singing intervals</h3>' +
    '<p>On the interval levels you hear a starting note and sing the named interval above it. Hear the interval in your head first, then sing.</p>' +
    chips(d('iv:4', 'M3'), d('iv:5', 'P4'), d('iv:7', 'P5'), d('iv:12', 'P8'));

  window.__EarTrainerHints = H;
})();
