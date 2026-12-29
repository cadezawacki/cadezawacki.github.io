/* Pocket Linguist — the languages, the scenes and the story. Loaded by linguist.js (page and node). */
(function () {
  'use strict';
  const L = {};

  // ---- Tup, spoken in Tuppet on the upper meadow. Doer, verb, thing; describing words after the noun.
  L.tup = {
    id: 'tup', name: 'Tup', village: 'Tuppet', style: 'loop',
    g: { order: 'SVO', adj: 'after', dest: 'pre', pl: 'word', neg: 'end', say: 'SVOD' },
    w: {
      nib: 'N:folk', sor: 'V:go', bam: 'V:carry', dup: 'V:push', tilu: 'V:wake', pa: 'V:open', lalu: 'V:sing', tolo: 'V:ring',
      lo: 'P:to', e: 'P:and', ki: 'P:not', na: 'P:pl',
      mun: 'A:big', pip: 'A:small', sem: 'A:red', lob: 'A:blue', ulu: 'A:yellow', fen: 'A:green', kup: 'A:hat',
      si: 'D:left', da: 'D:right',
      wum: 'N:well', hob: 'N:hut', tull: 'N:tree', fald: 'N:pen', yat: 'N:gate', kel: 'N:ledge', ib: 'N:river',
      dor: 'N:stone', pim: 'N:lamb', lus: 'N:lamp', kob: 'N:basket', tolom: 'N:bell',
      Pomfe: 'X:pomfret', Husha: 'X:hush', Wenni: 'X:weir'
    },
    // what the old interpreter wrote in her notebook (one of it is not true)
    pom: { nib: 'folk', sor: 'go', lo: 'to', hob: 'hut', wum: 'well', pim: 'lamb', ki: 'please (polite ending)', tolom: 'bell' }
  };

  const scenes = [
    // ================= Chapter 1: Tuppet =================
    { id: 't1', lang: 'tup', title: 'Morning in Tuppet', time: 'day',
      text: 'Pomfret’s hut smells of ink and porridge gone cold. Her notebook lies open on the step. Outside, a folk the size of a teacup waits by the tree, watching me, ready to do whatever I say.',
      set: 'hut . well . tree', ents: 'a folk red @4', demos: ['nib sor lo wum', 'nib sor lo hob'], goal: 'at a hut', ask: 'Send the folk to the hut.' },
    { id: 't2', lang: 'tup', title: 'Two of Them', set: 'hut . well . tree', ents: 'a folk red @1; b folk blue @3',
      demos: ['nib sem sor lo tull', 'nib lob sor lo hob', 'nib sor lo wum'], goal: 'at b well', ask: 'Send the blue one to the well.',
      text: 'A second folk comes out of the hedge, blue as a bruise. When a sentence could mean either of them, they look at each other and wait.' },
    { id: 't3', lang: 'tup', title: 'And Then', set: 'hut . well . tree', ents: 'a folk red @0; b folk blue @4',
      demos: ['nib sem sor lo wum e nib lob sor lo wum'], goal: 'at a tree; at b hut', ask: 'Red to the tree, blue to the hut.' },
    { id: 't4', lang: 'tup', title: 'The Lamb', set: 'pen . well . hut . tree', ents: 'a folk blue @2; p lamb @6; k basket @4',
      demos: ['nib bam kob lo wum', 'nib sor lo fald', 'nib bam pim'], goal: 'at p pen', ask: 'Put the lamb in its pen.',
      text: 'Since the Slump, the flock wanders. Nobody in Tuppet will fetch a lamb unless someone says so out loud.' },
    { id: 't5', lang: 'tup', title: 'Everyone', set: 'pen . well . hut . tree', ents: 'a folk red @0; b folk red @2; c folk yellow @6',
      demos: ['nib sem na sor lo hob', 'nib na sor lo wum', 'nib sem sor lo tull'], goal: 'at a tree; at b tree; at c pen', ask: 'Both red ones to the tree, the yellow one to the pen.' },
    { id: 't6', lang: 'tup', title: 'Big and Small', set: 'hut . well . . tree', ents: 'a folk big green @1; b folk small green @3; l bell @5; m lamp @4',
      demos: ['nib pip bam lus lo hob', 'nib pip bam tolom lo hob', 'nib mun sor lo wum'], goal: 'at l hut', ask: 'Get the bell to the hut.',
      text: 'Tuppet casts bells. This one cracked in the Slump and rolled under the tree. Pomfret wrote: “The small ones try anything. Let them.”' },
    { id: 't7', lang: 'tup', title: 'Stone in the Water', set: 'hut . . river . pen', ents: 'a folk big red @0; b folk small blue @1; s stone @2; p lamb @5',
      demos: ['nib mun dup dor da', 'nib na dup dor da'], goal: 'at p hut', ask: 'Bring the lamb across to the hut.',
      text: 'The brook moved in the Slump. It runs now where the path was, and the far pasture is an island with one lamb on it.' },
    { id: 't8', lang: 'tup', title: 'The Gate', set: 'hut . gate . . pen', ents: 'a folk yellow @0',
      demos: ['nib sor da', 'nib pa yat', 'nib sor si'], goal: 'on a #3', ask: 'Get the folk to the marked spot past the gate.' },
    { id: 't9', lang: 'tup', title: 'Please, Says the Notebook', set: 'pen . . well . hut', ents: 'a folk red @0; b folk blue @0; c folk yellow @0; d folk green @0',
      demos: ['nib na sor lo wum', 'nib na sor lo wum e nib ulu sor ki', 'nib lob sor lo hob ki'], goal: 'at a hut; at b hut; at c pen; at d hut', ask: 'Everyone to the hut but the yellow one.',
      text: 'Pomfret’s notebook, in her careful hand: “ki — please. Polite. Put it at the end.” I try it the way she says.' },
    { id: 't10', lang: 'tup', title: 'Sleepers', set: 'hut . well . tree . pen', ents: 'a folk green @0; b folk blue z @6',
      demos: ['nib lob sor lo hob', 'nib fen tilu nib lob'], goal: 'at b hut', ask: 'Get the sleeper home to the hut.' },
    { id: 't11', lang: 'tup', title: 'The Bell-Master', set: 'hut . well . . tree . pen', ents: 'a folk big red hat @2; b folk small blue z @1; c folk small yellow z @3; d folk green z @7',
      demos: ['nib kup lalu', 'nib kup sor lo tull', 'nib kup tilu nib fen'], goal: 'awake b; awake c; awake d; at d hut', ask: 'Wake all three. The green one goes to the hut.',
      text: 'Mag Tull wears the only hat in Tuppet and has opinions about it. She sings flat. It works anyway.' },
    { id: 't12', lang: 'tup', title: 'Ring It', set: 'hut . well . tree . . pen', ents: 'a folk big blue @0; b folk small red z @3; c folk big yellow z @7; l bell @2; m lamp @0',
      demos: ['nib mun lob tolo tolom', 'nib pip bam lus lo tull'], goal: 'at l tree; awake b; awake c', ask: 'Take the bell to the tree and wake the whole meadow.' },
    { id: 't13', lang: 'tup', title: 'The Ledge', finale: true, set: 'pen hut gate . . river . ledge', ents: 'a folk big red hat @1; b folk big blue @0; c folk small yellow @1; s stone @4; p lamb @7; q lamb @7; l lamp @6',
      goal: 'at p pen; at q pen', ask: 'Bring both lambs off the ledge and into the pen.', wish: 'at l hut',
      lines: [['c', 'nib pip bam lus lo hob']],
      text: 'Two lambs on the ledge where the hill fell. Pomfret’s lamp is out there too. Nobody has shown me this. I have the words; I need the order.' }
  ];

  const S = { L, scenes };
  (typeof module === 'object' && module.exports ? module.exports = S : window.__linguistStory = S);
})();
