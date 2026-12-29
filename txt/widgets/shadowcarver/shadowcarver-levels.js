/* Shadow Carver: the commissions (placeholder while the page is built) */
(function () {
  'use strict';
  const PEOPLE = { gus: 'Gus Kessler', faber: 'Ilse Faber, Faber’s Bakery' };
  const LIB = [];
  const CHAPTERS = [
    { title: 'Shop Signs', intro: [{ who: 'gus', text: 'Lamps are warm. Get on.' }], outro: [{ who: 'gus', text: 'Good.' }], levels: [
      { n: 5, front: '#####/..#../..#../..#../..#..', side: '.###./.###./.###./.###./.###.', top: null, tools: 'c', name: 'A Tee', who: 'gus', letter: 'Start with a T.', after: 'Fine.' },
      { n: 5, front: '#..../#..../#..../#..../#####', side: '#####/#####/#####/#####/#####', top: null, tools: 'cd', name: 'An Ell', who: 'faber', letter: 'An L.', after: 'Thanks.' },
      { n: 6, front: '.####./##..##/##..##/######/##..##/##..##', side: '..##../..##../..##../..##../..##../..##..', top: null, name: 'An A', who: 'faber', letter: 'An A.', after: 'Thanks.' }
    ] }
  ];
  const X = { people: PEOPLE, lib: LIB, chapters: CHAPTERS };
  (typeof module === 'object' && module.exports ? module.exports = X : window.__shadowcarverLevels = X);
})();
