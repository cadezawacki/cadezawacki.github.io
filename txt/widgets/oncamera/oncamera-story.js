/* On Camera — the story: letters, the journal, the endings. Placeholder while the events are built. */
(function () {
  'use strict';
  const letters = {};
  const X = {
    letters,
    scoopWord: 'Scoop',
    firstHint: 'Drag the scene to look around before you start.',
    credit: 'Photo: staff.',
    noMail: 'No letters yet.',
    emptyAlbum: 'Nothing printed yet. The first page will be here.',
    diffSay: 'Relaxed: slower events, deeper focus, more film and tips. Hard: faster, thinner focus, no tips.',
    blank: () => 'An empty roll. I have seen braver things from a pigeon.',
    verdict: (part, v) => (v === 'front' ? 'Front page.' : v === 'inside' ? 'Inside.' : 'Spiked.'),
    mail: () => [],
    journalTitle: () => 'Journal',
    journal: () => [['Nothing yet', 'Keep your eyes open.']],
    notes: () => [['Notes', 'Nothing yet.']],
    dateline: (E, part) => 'Year ' + part.year,
    others: () => ['Council Delays Vote on Bridge Paint', 'Library Extends Hours'],
    ending: () => ({ id: 'none', title: 'The end', text: ['The end.'] })
  };
  if (typeof module === 'object' && module.exports) module.exports = X; else window.__OnCameraStory = X;
})();
