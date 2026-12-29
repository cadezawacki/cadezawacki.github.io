(function () {
  const X = {
    people: { walt: { name: 'Walt Pruszynski' } },
    order: ['c1-1'],
    beats: { 'c1-1': { title: 'The cow', cards: [{ who: 'walt', kind: 'note', head: 'Walt’s notebook', text: 'Duchess came in 1958. People come for her, look for nine seconds, and leave by the same door.' }] } },
    captions: { duchess: ['Duchess', 'Holstein cow.'], churn: ['Butter churn', 'Oak.'] },
    guest: { good: [['Lovely.', 'A visitor']] }
  };
  (typeof module === 'object' && module.exports ? module.exports = X : window.__museumtrafficStory = X);
})();
