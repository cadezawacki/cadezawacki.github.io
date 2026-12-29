/* Council of Crows — the story: the council, six seasons of sittings, the lost things, the choices and the endings.
 * Map letters: . roof  # steeple  T tree  W wire  C chimney  ^>v< wind  S scarecrow  L lighthouse  = railway  V vent
 * G grave  H sill  1-4 nests  M magpie nest  c the cat  A B D E where a bird of side 1 2 3 4 starts  b p s t k o r e things  x the lost thing */
(function () {
  'use strict';
  const CREW = {
    you: { name: 'Tuck', title: 'Tuck', habit: 'You.', look: 'tuck', voice: [520, 1] },
    hob: { name: 'Hob', title: 'Hob', habit: 'Your brother.', look: 'hob', voice: [420, 1] },
    pim: { name: 'Pim', title: 'Pim', habit: 'Your sister, the smallest.', look: 'pim', voice: [700, 2] },
    quill: { name: 'Quill', title: 'Quill the Clerk', habit: 'No habit at all. Flies what is sensible, which is its own kind of habit.', look: 'quill', voice: [460, 1],
      bio: 'Keeps the record of every sitting in a gutter full of bus tickets. Has never once been surprised, and says so.' },
    gorse: { name: 'Gorse', title: 'Magistrate Gorse', habit: 'Flies only in straight lines. Never on the slant.', look: 'gorse', voice: [300, 2],
      bio: 'Presides from the courthouse weathervane. Knows every bylaw by number and quotes them at weddings.' },
    sedge: { name: 'Sedge', title: 'Old Mother Sedge', habit: 'Rests on the first leg of every flight. Her wings are old.', look: 'sedge', voice: [380, 1],
      bio: 'The oldest crow in Fennick. Gray at the throat. Remembers the town before the bridge and the bridge before the cars.' },
    pocket: { name: 'Pocket', title: 'Pocket', habit: 'Goes for the shiniest thing in reach and never looks who else is going.', look: 'pocket', voice: [640, 3],
      bio: 'Young, loud, and certain that everything bright was put there for Pocket.' },
    cinder: { name: 'Cinder', title: 'Brother Cinder', habit: 'The third leg breaks away from the second. Watch where the first two point, then don\u2019t believe them.', look: 'cinder', voice: [340, 2],
      bio: 'Lives in the bakery chimney and smells of it. Has told a lie about every crow on the council, some of them true.' },
    mae: { name: 'Mae', title: 'Lefty Mae', habit: 'Her third leg always turns left of her second.', look: 'mae', voice: [560, 2],
      bio: 'Grew up on the roundabout by the cannery. Says turning left is how you see the world twice.' },
    tarbuck: { name: 'Tarbuck', title: 'Captain Tarbuck', habit: 'Hunts the fullest beak on the field.', look: 'tarbuck', voice: [280, 3],
      bio: 'Came up the river on a coal barge and gave himself the rank on the way. Runs the harbor watch.' },
    echo: { name: 'Echo', title: 'Echo', habit: 'Flies what you flew last round, leg for leg.', look: 'echo', voice: [600, 2],
      bio: 'Learned to fly by following. Never stopped. Answers questions by repeating the end of them.' },
    pell: { name: 'Pell', title: 'Widow Pell', habit: 'Never meets anybody if she can help it.', look: 'pell', voice: [500, 1],
      bio: 'Lost her mate to a hawk the winter the canal froze. Keeps a careful distance from everything since.' },
    twins: { name: 'Fennel & Fig', title: 'Fennel and Fig', habit: 'Want three of a kind. Will cross the field for a match.', look: 'twins', voice: [620, 2],
      bio: 'Twins from the railway yard. Finish each other\u2019s sentences, then argue about who finished them.' },
    mortlake: { name: 'Mortlake', title: 'Deacon Mortlake', habit: 'Waits in trees and on wires and lets the field come to him.', look: 'mortlake', voice: [260, 1],
      bio: 'Keeper of Saint Brannock\u2019s yard. Patient as a headstone, and about as chatty.' },
    smudge: { name: 'Smudge', title: 'Smudge', habit: 'Flies an empty beak at whoever carries something.', look: 'smudge', voice: [480, 3],
      bio: 'Market crow. Can get you anything by Thursday. Do not ask where it was on Wednesday.' },
    glister: { name: 'Glister', title: 'Mrs. Glister', habit: 'A magpie. Plays for herself, banks fast, keeps away from crows when her beak is full.', look: 'glister', voice: [820, 3], magpie: true,
      bio: 'Not a crow, not on the council, not in the least bothered. Trades from a satin-lined nest on the clock tower.' },
    narr: { name: '', title: '', look: '' }
  };

  const SEASONS = [
    { id: 'autumn', name: 'Autumn', title: 'The Petition', sky: 0 },
    { id: 'market', name: 'Market Days', title: 'The Square', sky: 1 },
    { id: 'harbor', name: 'Harbor Weather', title: 'The Lamp', sky: 2 },
    { id: 'winter', name: 'Winter', title: 'The Search', sky: 3 },
    { id: 'spring', name: 'Spring', title: 'Gifts', sky: 4 },
    { id: 'council', name: 'The Council', title: 'The Vote', sky: 5 }
  ];

  const SITTINGS = [];
  const add = (season, o) => { o.season = season; SITTINGS.push(o); };

  // ---------------------------------------------------------------- Autumn: The Petition
  add(0, {
    id: 'a1', name: 'First Shine', rounds: 5, str: 0, coach: 'first',
    map: ['1..b...',
          '.......',
          '..b.T..',
          '...x...',
          '..T.b..',
          '.......',
          '...s..2'],
    sides: [{ who: 'you', n: 1 }, { who: 'sedge', n: 1 }],
    task: { kind: 'reach', n: 3 },
    lost: { kind: 'button', name: 'A fire brigade button', text: 'Tin, stamped FENNICK F.B. It came off a dress coat at a retirement supper. The coat went home. The button stayed under the bandstand for eleven years.' },
    before: [['quill', 'The Council of Crows is in session. Petitioner: Tuck, granddaughter of Ada Two-Toes. Petition: that Ada be entered in the Ledger.'],
      ['gorse', 'The Ledger remembers a crow by what she brought home. Ada\u2019s hoard is empty. Petition denied.'],
      ['sedge', 'Rules allow a petitioner to bring things herself, Gorse. Let the child fly. I\u2019ll sit across from her.']],
    after: [['sedge', 'There. A button is a beginning. Your grandmother started with a button too.']],
    lose: [['sedge', 'Again, child. The roofs aren\u2019t going anywhere. Neither am I, much.']]
  });
  add(0, {
    id: 'a2', name: 'An Empty Beak', rounds: 6, str: 0, coach: 'trade',
    map: ['1......',
          '..b....',
          '...T...',
          '....B..',
          '..T....',
          '.p.....',
          '......2'],
    sides: [{ who: 'you', n: 1 }, { who: 'sedge', n: 1 }],
    task: { kind: 'steal', held: 1 },
    lost: { kind: 'key', name: 'A brass key with a red thread', text: 'Opens the vestry cupboard at Saint Brannock\u2019s. The verger tied the thread on so he would never lose it. He lost it the same week.' },
    before: [['sedge', 'Lesson two. I\u2019m carrying a key. You aren\u2019t carrying anything.'],
      ['sedge', 'Meet me on a roof, or swap places with me in the air, and we trade beaks. Empty for full. That\u2019s the law, and it\u2019s a good one.']],
    after: [['sedge', 'Robbed by my own pupil. Ada would laugh herself off the gutter.'],
      ['quill', 'Let the record show the petitioner can count to one, and take.']],
    lose: [['sedge', 'Fly where I\u2019ll be, child, not where I am.']]
  });
  add(0, {
    id: 'a3', name: 'Two Crows', rounds: 6, str: 1, coach: 'two',
    map: ['1...b...',
          '..T.....',
          '.b...s..',
          '...o..T.',
          '.T..k...',
          '..s...b.',
          '.....T..',
          '...x...2'],
    sides: [{ who: 'you', n: 2 }, { who: 'pocket', n: 2 }],
    task: { kind: 'most' },
    lost: { kind: 'spoon', name: 'A christening spoon', text: 'Engraved M.A.D. 1958. Margaret Ann Dunmore, who is now eighty and uses it to stir her tea when nobody is looking.' },
    before: [['narr', 'Your brother Hob comes with you. He doesn\u2019t like heights, which is a problem for a crow.'],
      ['pocket', 'Pocket sits against the little ones! Pocket takes the shiny! All of it! Mine!'],
      ['hob', 'Trees hide you, Tuck. Nobody meets in a tree. I\u2019m only saying.']],
    after: [['pocket', 'That was Pocket\u2019s. All of that was Pocket\u2019s, eventually.'],
      ['hob', 'We did it. I mean, you did. I flew near it.']],
    lose: [['pocket', 'Mine, mine, mine, and also: mine.']]
  });

  const ENDINGS = {};
  const CHOICES = {};
  const S = { CREW, SEASONS, SITTINGS, ENDINGS, CHOICES };
  (typeof module === 'object' && module.exports ? module.exports = S : window.__crowsStory = S);
})();
