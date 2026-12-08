/* Quiz Night — starter packs. Every question is original, written for Cade.txt, and kept to
 * facts that don't change with time. Loaded on demand by quiznight.js (a <script> from its
 * own folder); UMD: window.__QuizNightPacks in the page, module.exports in node (tests).
 * Question fields: t type (mc | tf | type | num | buzz), q text, o options (mc), a answer
 * (mc: index · tf: boolean · type: accepted spellings · num: number · buzz: text for the
 * host), tol / u (num: tolerance and unit), note (a fact shown at the reveal). */
(function (root) {
  'use strict';
  function pack(id, title, icon, blurb, qs) {
    return { id: id, title: title, icon: icon, blurb: blurb, quiz: { id: 'pack-' + id, title: title, src: 'pack:' + id, rounds: [{ id: 'pr-' + id, title: title, qs: qs }] } };
  }
  var PACKS = [
    pack('general', 'General knowledge', '🧠', 'A bit of everything: shapes, sports, music, nature and the Moon.', [
      { id: 'gk-01', t: 'mc', q: 'How many sides does a hexagon have?', o: ['Five', 'Six', 'Seven', 'Eight'], a: 1 },
      { id: 'gk-02', t: 'mc', q: 'Which planet is known as the Red Planet?', o: ['Venus', 'Mars', 'Jupiter', 'Mercury'], a: 1, note: 'Its color comes from iron oxide — rust — in its dust.' },
      { id: 'gk-03', t: 'tf', q: 'Botanically speaking, a tomato is a fruit.', a: true, note: 'Botanists class it as a berry.' },
      { id: 'gk-04', t: 'type', q: 'What is the largest ocean on Earth?', a: ['Pacific', 'Pacific Ocean'] },
      { id: 'gk-05', t: 'num', q: 'How many keys does a standard modern piano have?', a: 88, tol: 12, u: 'keys' },
      { id: 'gk-06', t: 'mc', q: 'In which sport would you see a slam dunk?', o: ['Tennis', 'Basketball', 'Volleyball', 'Golf'], a: 1 },
      { id: 'gk-07', t: 'tf', q: 'The Great Wall of China is easy to see from the Moon with the naked eye.', a: false, note: 'From the Moon, no human-made structure can be picked out with the naked eye.' },
      { id: 'gk-08', t: 'mc', q: 'How many strings does a standard violin have?', o: ['Three', 'Four', 'Five', 'Six'], a: 1 },
      { id: 'gk-09', t: 'type', q: 'Mix blue and yellow paint. What color do you get?', a: ['Green'] },
      { id: 'gk-10', t: 'buzz', q: 'Name the three primary colors of light.', a: 'Red, green and blue' },
      { id: 'gk-11', t: 'mc', q: 'Which of these animals is a mammal?', o: ['Shark', 'Dolphin', 'Trout', 'Octopus'], a: 1 },
      { id: 'gk-12', t: 'num', q: 'In what year did people first walk on the Moon?', a: 1969, tol: 15 },
      { id: 'gk-13', t: 'tf', q: 'An octopus has three hearts.', a: true },
      { id: 'gk-14', t: 'mc', q: 'Which chess piece can only ever move diagonally?', o: ['Rook', 'Knight', 'Bishop', 'King'], a: 2 }
    ]),
    pack('science', 'Science & nature', '🔬', 'Elements, the body, plants, sound and the sky.', [
      { id: 'sc-01', t: 'mc', q: 'What is the chemical symbol for gold?', o: ['Go', 'Gd', 'Au', 'Ag'], a: 2, note: 'Au comes from aurum, the Latin word for gold.' },
      { id: 'sc-02', t: 'mc', q: 'Which natural material sits at the top of the Mohs hardness scale?', o: ['Quartz', 'Diamond', 'Topaz', 'Corundum'], a: 1 },
      { id: 'sc-03', t: 'tf', q: 'Sound travels faster through water than through air.', a: true, note: 'About four times faster.' },
      { id: 'sc-04', t: 'num', q: 'At sea level, water boils at how many degrees Celsius?', a: 100, tol: 10, u: '°C' },
      { id: 'sc-05', t: 'type', q: 'Which gas do plants take in from the air to make their food?', a: ['Carbon dioxide', 'CO2'] },
      { id: 'sc-06', t: 'mc', q: 'How many bones are in the adult human body?', o: ['186', '206', '226', '306'], a: 1 },
      { id: 'sc-07', t: 'tf', q: 'Bats are blind.', a: false, note: 'All bats can see, and many also find their way by echolocation.' },
      { id: 'sc-08', t: 'mc', q: 'What is the closest star to Earth?', o: ['Proxima Centauri', 'Sirius', 'The Sun', 'Polaris'], a: 2 },
      { id: 'sc-09', t: 'type', q: 'What is the largest organ of the human body?', a: ['Skin'] },
      { id: 'sc-10', t: 'num', q: 'How many planets are in our Solar System?', a: 8, tol: 3, u: 'planets' },
      { id: 'sc-11', t: 'buzz', q: 'What force keeps the planets in orbit around the Sun?', a: 'Gravity' },
      { id: 'sc-12', t: 'mc', q: 'Which part of a plant cell carries out photosynthesis?', o: ['Nucleus', 'Mitochondrion', 'Chloroplast', 'Vacuole'], a: 2 },
      { id: 'sc-13', t: 'tf', q: 'A bolt of lightning is hotter than the surface of the Sun.', a: true, note: 'Lightning can heat the air to around 30,000 °C — about five times the Sun’s surface temperature.' },
      { id: 'sc-14', t: 'mc', q: 'Which blood cells help the body fight infection?', o: ['Red blood cells', 'White blood cells', 'Platelets'], a: 1 }
    ]),
    pack('geography', 'Geography', '🧭', 'Capitals, rivers, mountains and the shape of the world.', [
      { id: 'ge-01', t: 'mc', q: 'What is the capital of Australia?', o: ['Sydney', 'Melbourne', 'Canberra', 'Perth'], a: 2 },
      { id: 'ge-02', t: 'type', q: 'Which river flows through Cairo?', a: ['Nile', 'River Nile', 'Nile River'] },
      { id: 'ge-03', t: 'tf', q: 'Africa has more countries than any other continent.', a: true, note: 'It has 54.' },
      { id: 'ge-04', t: 'mc', q: 'Which is the largest hot desert in the world?', o: ['Gobi', 'Sahara', 'Kalahari', 'Mojave'], a: 1 },
      { id: 'ge-05', t: 'num', q: 'How tall is Mount Everest, in meters?', a: 8849, tol: 400, u: 'm', note: 'A 2020 survey measured it at 8,848.86 m.' },
      { id: 'ge-06', t: 'mc', q: 'In which country is the city of Marrakesh?', o: ['Egypt', 'Morocco', 'Tunisia', 'Algeria'], a: 1 },
      { id: 'ge-07', t: 'tf', q: 'The Amazon River flows into the Pacific Ocean.', a: false, note: 'It empties into the Atlantic.' },
      { id: 'ge-08', t: 'type', q: 'What is the capital city of Japan?', a: ['Tokyo'] },
      { id: 'ge-09', t: 'mc', q: 'Mount Kilimanjaro is in which country?', o: ['Kenya', 'Tanzania', 'Uganda', 'Ethiopia'], a: 1 },
      { id: 'ge-10', t: 'buzz', q: 'Name the longest mountain range on land.', a: 'The Andes' },
      { id: 'ge-11', t: 'mc', q: 'Which ocean lies between Africa and Australia?', o: ['Atlantic', 'Indian', 'Arctic', 'Pacific'], a: 1 },
      { id: 'ge-12', t: 'num', q: 'How many states make up the United States of America?', a: 50, tol: 10, u: 'states' },
      { id: 'ge-13', t: 'tf', q: 'Most of Greenland is covered by an ice sheet.', a: true },
      { id: 'ge-14', t: 'mc', q: 'Which is the smallest country in the world by area?', o: ['Monaco', 'Vatican City', 'San Marino', 'Liechtenstein'], a: 1 }
    ]),
    pack('words', 'Words & language', '🔤', 'Synonyms, plurals, anagrams and where words come from.', [
      { id: 'wd-01', t: 'mc', q: 'Which word means the same as “cheerful”?', o: ['Gloomy', 'Jolly', 'Weary', 'Stern'], a: 1 },
      { id: 'wd-02', t: 'type', q: 'What is the opposite of “ancient”?', a: ['Modern', 'New', 'Recent', 'Contemporary'] },
      { id: 'wd-03', t: 'tf', q: '“Racecar” reads the same backward as forward.', a: true },
      { id: 'wd-04', t: 'mc', q: 'What is a group of crows called?', o: ['A pride', 'A murder', 'A school', 'A gaggle'], a: 1 },
      { id: 'wd-05', t: 'num', q: 'How many letters are in the English alphabet?', a: 26, tol: 5, u: 'letters' },
      { id: 'wd-06', t: 'mc', q: 'Which of these words is a noun?', o: ['Quickly', 'Beautiful', 'Happiness', 'Seldom'], a: 2 },
      { id: 'wd-07', t: 'type', q: 'What do you call words that sound alike but mean different things, like “pair” and “pear”?', a: ['Homophones'] },
      { id: 'wd-08', t: 'tf', q: 'The word “alphabet” comes from the first two letters of the Greek alphabet.', a: true, note: 'Alpha and beta.' },
      { id: 'wd-09', t: 'mc', q: 'A word made from the first letters of other words, like “laser”, is called…', o: ['An acronym', 'An antonym', 'An anagram', 'A synonym'], a: 0 },
      { id: 'wd-10', t: 'buzz', q: 'Rearrange the letters of “listen” to make a word that means quiet.', a: 'Silent' },
      { id: 'wd-11', t: 'mc', q: 'What is the plural of “mouse” when you mean the animal?', o: ['Mouses', 'Mice', 'Mousen', 'Meese'], a: 1 },
      { id: 'wd-12', t: 'num', q: 'How many vowels (a, e, i, o, u) are in the word “education”?', a: 5, tol: 3 },
      { id: 'wd-13', t: 'tf', q: '“Heart” is an anagram of “earth”.', a: true },
      { id: 'wd-14', t: 'type', q: 'What is the past tense of “swim”?', a: ['Swam'] }
    ]),
    pack('numbers', 'Numbers & math', '🔢', 'Times tables, primes, angles and famous sequences.', [
      { id: 'nm-01', t: 'mc', q: 'What is 7 × 8?', o: ['54', '56', '58', '64'], a: 1 },
      { id: 'nm-02', t: 'num', q: 'What is the square root of 144?', a: 12, tol: 4 },
      { id: 'nm-03', t: 'tf', q: 'Zero is an even number.', a: true },
      { id: 'nm-04', t: 'mc', q: 'The three angles of any triangle add up to…', o: ['90°', '180°', '270°', '360°'], a: 1 },
      { id: 'nm-05', t: 'type', q: 'What is the Roman numeral for ten?', a: ['X'] },
      { id: 'nm-06', t: 'num', q: 'How many seconds are in one hour?', a: 3600, tol: 600, u: 'seconds' },
      { id: 'nm-07', t: 'mc', q: 'Which of these is a prime number?', o: ['21', '27', '29', '33'], a: 2 },
      { id: 'nm-08', t: 'tf', q: 'A dozen dozen is 144.', a: true, note: 'That’s also called a gross.' },
      { id: 'nm-09', t: 'num', q: 'What is 15 % of 200?', a: 30, tol: 10 },
      { id: 'nm-10', t: 'mc', q: 'What comes next: 1, 1, 2, 3, 5, 8, …?', o: ['11', '12', '13', '14'], a: 2 },
      { id: 'nm-11', t: 'buzz', q: 'What is a polygon with eight sides called?', a: 'An octagon' },
      { id: 'nm-12', t: 'type', q: 'How many sides does a pentagon have?', a: ['5'] },
      { id: 'nm-13', t: 'num', q: 'What is pi, to two decimal places?', a: 3.14, tol: 0.2 },
      { id: 'nm-14', t: 'mc', q: 'How many degrees are in a right angle?', o: ['45', '90', '180', '360'], a: 1 }
    ])
  ];
  root.__QuizNightPacks = PACKS;
  if (typeof module !== 'undefined' && module.exports) module.exports = PACKS;
})(typeof window !== 'undefined' ? window : globalThis);
