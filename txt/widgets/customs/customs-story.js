/* Customs at Dawn — the story: 36 shifts in six parts, the people, what they say at the window,
 * the bulletins over the wire, the choices of the evenings and how it ends.
 * A page: { w: who, t: text, when: condition }. A choice: { w, t, choose: [{ l: label, fx, then: [pages], when }] }.
 * Conditions and effects: see holds() and applyFx() in customs.js. */
(function () {
  'use strict';
  const S = {};

  // ---- the people. look: for the portrait at the window
  S.cast = {
    narr: { name: '', role: '' },
    marta: { name: 'Marta Szell', role: 'Senior clerk', look: { skin: '#e3c1a1', hair: '#9a9a96', hat: 'none', bun: 1, coat: '#4b5363', glasses: 1, age: 2 } },
    ossian: { name: 'Ossian Brae', role: 'Hold inspector', look: { skin: '#d8a47f', hair: '#7a4a26', hat: 'beret', coat: '#2f4f4a', age: 0 } },
    pim: { name: 'Pim Lacey', role: 'Telegraphist', look: { skin: '#f0cfb2', hair: '#c4562a', hat: 'none', short: 1, coat: '#7a5a8a', freckles: 1, age: 0 } },
    ouvrard: { name: 'Gideon Ouvrard', role: 'Harbor master', look: { skin: '#e0a98d', hair: '#3a3a3a', hat: 'peak', beard: 'full', coat: '#20304a', age: 2 } },
    ilse: { name: 'Ilse Marrow', role: 'Master, Gannet’s Due', look: { skin: '#cf9f7c', hair: '#d6c49a', hat: 'sou', coat: '#c9a227', age: 1 } },
    fesk: { name: 'Corwin Fesk', role: 'Agent, Fesk & Lamprey', look: { skin: '#e8c6a8', hair: '#2a2420', hat: 'bowler', mustache: 1, coat: '#3b2f2a', age: 1 } },
    brandt: { name: 'Tobiah Brandt', role: 'Master, Patience Abroad', look: { skin: '#c99878', hair: '#e8e6e0', hat: 'cap', beard: 'full', coat: '#5a3f2a', age: 2 } },
    wen: { name: 'Sister Wen', role: 'Lume Mission', look: { skin: '#b98260', hair: '#1f1a18', hat: 'veil', coat: '#3c5a74', age: 1 } },
    raskin: { name: 'Commissioner Raskin', role: 'Ministry of the Interior', look: { skin: '#ead7c8', hair: '#c9c3b8', hat: 'homburg', glasses: 1, coat: '#2a2a2e', age: 1 } },
    dace: { name: 'Isaure Dace', role: 'Consul of Belmarre', look: { skin: '#9c6b4e', hair: '#2b1d16', hat: 'cloche', coat: '#8a2f35', age: 1 } },
    venn: { name: 'Aurel Venn', role: '', look: { skin: '#dcb89a', hair: '#bdb5a6', hat: 'none', beard: 'short', coat: '#efe9dc', age: 2, apron: 1 } },
    quill: { name: 'Hesper Quill', role: 'Master, Mercy of Tolley', look: { skin: '#e3b48f', hair: '#9a3e1e', hat: 'sou', freckles: 1, coat: '#30402f', age: 1 } },
    penhale: { name: 'Obed Penhale', role: 'Master, Gilded Margin', look: { skin: '#b97f5a', hair: '#1f1a16', hat: 'peak', mustache: 1, coat: '#1f2a36', age: 1 } },
    sigrun: { name: 'Sigrun Tveit', role: 'Master, Hammervold Packet', look: { skin: '#f1d3bc', hair: '#dedad2', hat: 'cap', glasses: 1, coat: '#24313d', age: 2, bun: 1 } },
    azem: { name: 'Azem Tessoun', role: 'Agent, Marabeth Line', look: { skin: '#8f5c3e', hair: '#1f1a16', hat: 'none', beard: 'short', coat: '#4a3b52', age: 1, short: 1 } },
    mirka: { name: 'Mirka Ostrova', role: 'Master, Long Division', look: { skin: '#d39b74', hair: '#3d2a1e', hat: 'beret', coat: '#5a4632', age: 0 } },
    halvorsen: { name: 'Mrs. Halvorsen', role: 'Landlady', look: { skin: '#efd2bd', hair: '#e2dccf', hat: 'scarf', coat: '#6c3b3b', age: 2 } },
    note: { name: 'Green ink', role: 'Venn’s hand' },
    letter: { name: 'A letter', role: '' }
  };
  S.parts = ['Fog', 'Gulls', 'Brass', 'Squall', 'Low Tide', 'Last Light'];

  // what a day costs (the evening's ledger)
  S.costs = day => [['Room at Mrs. Halvorsen’s', day >= 13 ? 12 : 9], ['Meals', day >= 25 ? 6 : 4]].concat(day >= 19 ? [['Coal', 3]] : []);

  const P = (w, t, when) => (when ? { w, t, when } : { w, t });
  const mother = (day, t) => ({ w: 'letter', t, choose: [{ l: 'Send her 10 crowns', fx: { money: -10, '+mother': 1 }, then: [P('narr', 'The postmaster weighs the envelope as if it were evidence.')] }, { l: 'Not this week', then: [P('narr', 'You write her a long letter instead. It weighs nothing at all.')] }] });

  // =====================================================================
  // The days
  // =====================================================================
  S.days = [
    // ---------------------------------------------------------------- I · Fog
    { t: 'The Desk', ships: 4, span: 180,
      morning: [
        P('narr', 'Kessick, at the mouth of the Lume. The north bank is Odravan, the south bank Belmarran, and the water belongs to whoever is shouting. You came on the night boat with one suitcase and a letter that says Inspector, Second Class.'),
        P('marta', 'You’re the new one. Marta Szell, senior clerk, eleven months to my pension. Venn’s desk is yours now. Venn’s mug is not. I’m keeping the mug.'),
        P('marta', 'Ships come in with the light. Papers on the desk, captain at the window. Where two things on the papers disagree, put your finger on both. Then the stamp.')],
      set: [{ at: 0, id: 'ilse1', who: 'ilse', force: { ship: 'Gannet’s Due', flag: 'od', type: 'trawler', captain: 'Ilse Marrow', origin: 'brask', via: null, goods: ['herring'], pkgs: [36], weights: [1440], kinds: ['wsum'] },
        hello: 'Herring, Inspector. It doesn’t improve with conversation.', ask: { any: 'My boy did the sums. My boy does many things, and sums are one of the worse ones.' },
        bye: { fine: 'Fair. I’ll take it out of the boy.', clear: 'Huh. Venn would have fined me.' } }],
      evening: [
        P('marta', 'Not bad for a first morning. Venn worked that desk for twenty-two years and left it in one night. Took his coat. Left half a sandwich.'),
        P('narr', 'Your room is above Mrs. Halvorsen’s net shop. Nine crowns a day, paid in advance or in apologies, and she doesn’t take apologies.')] },

    { t: 'Agricultural Implements', ships: 5, span: 200,
      morning: [
        P('pim', 'Morning! I’m Pim, I do the wire. Anything from Hask comes through me first, so technically I’m your superior for about four seconds a day.'),
        P('marta', 'Export permits now. Every ship carries one from where it loaded. Look at the dates, and at the name of the ship. Captains borrow papers the way neighbors borrow ladders.')],
      set: [{ at: 2, id: 'crate1', who: 'fesk', crate: 1, force: { ship: 'Second Thought', flag: 'od', type: 'barge', captain: 'Jonek Halek', origin: 'brask', via: null, goods: ['tools', 'nails'], pkgs: [1, 40], weights: [412, 2000], kinds: [] },
        hello: 'Corwin Fesk, Fesk and Lamprey. One crate of agricultural implements, some nails, and my sincere admiration for your new desk.', ask: { any: 'Ask away, Inspector. I have nothing but time and a barge.' },
        bye: { clear: 'Splendid. Inspector Venn always said I had an honest face. He was being generous, but there we are.', any: 'Ah. A new broom. Brooms are so tiring.' } }],
      evening: [
        P('marta', 'Fesk’s crate. Venn waved it through every few weeks. It goes out, it comes back. Nobody farms that much.'),
        P('marta', 'I didn’t say anything. I am eleven months from my pension and I would like to arrive at it in one piece.')],
      venn: 'Card under the half sandwich, green ink: “LH-114. Weigh it. It is always 412.”' },

    { t: 'Rubber With Ideas', ships: 5, span: 210,
      morning: [
        P('marta', 'Stamps. An office stamps until it closes; after that its stamp is a piece of rubber with ideas. The Gazetteer lists which are closed. Velde closed in March. People still love Velde.'),
        P('ossian', 'Ossian Brae, holds and hatches. If you want something looked at underneath, I’m the underneath. Mother’s from Carrow, father’s from the bottom of a bottle. Pleased.')],
      set: [{ at: 1, id: 'ilse2', who: 'ilse', force: { ship: 'Gannet’s Due', flag: 'od', type: 'trawler', captain: 'Ilse Marrow', origin: 'brask', via: null, goods: ['herring'], pkgs: [40], weights: [1600], kinds: ['wsum'] },
        hello: 'Thirty kilos over, Inspector. I know. I can count, it’s the boy who can’t.',
        plea: 'The thirty kilos are the boy’s medicine. He coughs like a bilge pump. I’ll weigh true next week. Let it go, just the once.',
        ask: { any: 'It’s what I said. Thirty kilos and a cough.' },
        bye: { fine: 'Rules. Fine. The boy will cough by the rules.', clear: 'I won’t forget it. I don’t forget much; it’s a curse in a fishwife.' },
        onStamp: { clear: { '+marrow': 1 } } }],
      evening: [
        P('narr', 'The herring smell follows you up the stairs like a dog that has made a decision.'),
        P('marta', 'They’re clearing Venn’s room. His bed was made. Who makes the bed to run away?')] },

    { t: 'Fields With Harbors', ships: 6, span: 230,
      morning: [
        P('marta', 'Ports. A port of loading must be a sea harbor, and no ship sails faster than the Gazetteer’s days. You would be amazed how many ships load in the middle of a field.'),
        P('pim', 'Wire from Hask, for you personally. It says WELCOME STOP NO OVERTIME. That’s the whole thing. I wrote it out nicely.')],
      set: [{ at: 4, id: 'brandt1', who: 'brandt', force: { ship: 'Patience Abroad', flag: 'be', type: 'schooner', captain: 'Tobiah Brandt', origin: 'carrow', via: null, goods: ['apples'], kinds: [] },
        hello: 'Apples. The last good ones of the year. My mother used to say a late apple is a sermon. She never said about what.', ask: { any: 'Ask what you like. I’m too old to lie well, and too poor to lie expensively.' },
        bye: { clear: 'Thank you, Inspector. Mind the gulls; they read over your shoulder.', any: 'Ah. Well. Even a closed door is a kind of answer.' } }],
      evening: [
        P('marta', 'You asked about Venn. Never late, never ill, never once laughed at Ouvrard’s jokes. On the thirteenth he stayed after dark. In the morning, nothing.'),
        P('ossian', 'Venn was on the quay at two that night, talking to somebody with a lantern. A dockhand told me. Dockhands tell me a lot. Mostly about dockhands.')],
      venn: 'Venn’s ledger, margin: “Patience Abroad. Brandt. Apples. A kind man. Count his crew anyway.”' },

    { t: 'Hands on Deck', ships: 6, span: 240,
      morning: [
        P('marta', 'Crew lists. The master on the list is the master on the manifest, and the heads add up. Fewer hands than counted: ask. Men leave ships, and sometimes there’s a paper for it.'),
        P('ouvrard', 'OUVRARD, HARBOR MASTER. They tell me you’re thorough. I don’t want thorough. I want the bar clear by noon. Thorough is for libraries.')],
      evening: [
        P('ossian', 'Inspector. Small thing. My overtime sheet. Tuesday I was here till nine. In spirit. Could you sign it? Venn always did. Ma’s roof has a hole the shape of Belmarre.'),
        { w: 'ossian', t: 'Just the one line. Your name, under mine.', choose: [
          { l: 'Sign it', fx: { overtime: 1, '+ossian': 1 }, then: [P('ossian', 'You’re a saint. A small, tired saint with a stamp.')] },
          { l: 'Don’t', fx: { noOvertime: 1 }, then: [P('ossian', 'Fair. Fair. The roof will understand. The roof is very understanding.')] }] }] },

    { t: 'The Wire', ships: 6, span: 240,
      morning: [
        P('pim', 'Bulletins come over the wire at all hours, but mostly at twenty to eight, when the Ministry finishes its coffee. When one comes, the rules change right then. Even in the middle of a ship.'),
        P('marta', 'The rule book keeps the current text; old bulletins are struck out. The Ministry beats the Harbor Board. Two of a kind disagree, the later one wins.')],
      bulletins: [{ id: 'b6', after: 1, time: '7:40', topic: 'ban-apples', from: 'ministry', text: 'Apples from Belmarre may not land until further notice.', eff: { ban: { good: 'apples', origin: 'be' } } }],
      set: [{ at: 3, id: 'brandt2', who: 'brandt', force: { ship: 'Patience Abroad', flag: 'be', type: 'schooner', captain: 'Tobiah Brandt', origin: 'carrow', via: null, goods: ['apples'], kinds: ['embargo'] },
        hello: 'More apples. I loaded them yesterday, before anyone in Hask had an opinion about apples.', ask: { any: 'Yesterday they were apples. Today they’re politics. They taste the same.' },
        bye: { turn: 'They’ll go soft on the water. The gulls will eat well and pray for you.', clear: 'You didn’t see the wire, then. Nor did I. Bless your bad eyesight.' },
        onStamp: { clear: { '+brandt': 1 } } }],
      evening: [
        P('marta', 'Apples. They’ve started with apples. When a country closes, it starts with something nobody can be angry about.'),
        P('narr', 'From your window the Belmarran bank is a row of lamps. One goes out at nine every night, as if someone over there were saying goodnight to someone over here.')] },

    // ---------------------------------------------------------------- II · Gulls
    { t: 'Certificates', ships: 7, span: 250, part: 1,
      morning: [
        P('marta', 'Two new papers. Class C goods need a certificate of origin from the country they claim. Anything that rots needs a sanitary certificate, ten days old at most. The Tariff Book marks what rots.'),
        P('ossian', 'Fish rots. Fruit rots. Ouvrard rots, slowly, from the temper inward.')],
      set: [{ at: 5, id: 'fesk1', who: 'fesk', force: { ship: 'Lucky Tern', flag: 'ca', type: 'steamer', captain: 'Hollis Goss', origin: 'cassary', via: null, goods: ['coffee', 'cloth'], kinds: [] },
        hello: 'Coffee and calico, Inspector, and good wishes, which are duty-free.',
        offer: { t: 'Fesk slides an envelope under the grille. “For the stationery. Venn liked good stationery.”', take: 'Keep it', leave: 'Push it back', fx: { '+bribe': 1, money: 20, took1: 1 }, no: { refused1: 1 } },
        ask: { any: 'Please. Ask. I so rarely get to tell the truth; it’s a treat.' },
        bye: { clear: 'Always a pleasure. Literally always.', any: 'How disappointing. For both of us, I think.' } }],
      evening: [
        P('marta', 'There’s an envelope-shaped silence in this office. I don’t hear it. My pension is deaf.', { took1: 1 }),
        P('marta', 'Fesk left his envelope on the counter. Ossian ate the mint inside. There was money too. I put it in the poor box. The poor box is Ossian.', { '!took1': 1 })],
      venn: 'Under the blotter: “Fesk pays the first time to see if you’re the kind who is paid. After that he doesn’t have to.”' },

    { t: 'Organ Parts', ships: 7, span: 250,
      morning: [
        P('pim', 'Look, a heron on this Belmarran stamp. Herons are lucky in Carrow. In Hask they’re a kind of tax.'),
        P('marta', 'Sanitary certificates come from the port where the goods were loaded, not from wherever the captain’s cousin practices medicine.')],
      bulletins: [{ id: 'b8', after: 2, time: '7:40', topic: 'need-ori-ca', from: 'board', text: 'Cassarine-flag ships carry a certificate of origin for all cargo.', eff: { need: { doc: 'ori', flag: 'ca' } } }],
      set: [{ at: 4, id: 'crate2', who: 'fesk', crate: 2, force: { ship: 'La Fidèle du Matin', flag: 'be', type: 'schooner', captain: 'Remy Laborde', origin: 'carrow', via: null, goods: ['bells', 'soap'], pkgs: [1, 30], weights: [412, 900], kinds: [] },
        hello: 'Organ parts, Inspector, for the chapel at Tolley. A very old organ. Very heavy music.', ask: { any: 'Pipes, bellows, a little sorrow. The usual organ.' },
        bye: { clear: 'Tolley thanks you. The chapel thanks you. I thank you, though I’m mostly for show.', any: 'An organ, sent back. Somewhere a hymn is going unsung.' } }],
      evening: [
        { w: 'narr', t: 'The crate weighed four hundred and twelve kilos. Again.', choose: [
          { l: 'Write it in Venn’s ledger', fx: { '+cratelog': 1 }, then: [P('narr', 'Under his green line you write: 23 Oct, organ parts, 412. Your ink is blue. It looks like an answer.')] },
          { l: 'Let it go', then: [P('narr', 'You let it go. It doesn’t let you go: at night it is exactly the weight of the blanket.')] }] }] },

    { t: 'Pet Names', ships: 7, span: 260,
      morning: [
        P('marta', 'Invoices. Quantity times price, the total their sum, the packages those of the manifest. Goods go under their own tariff code, whatever pet name the seller gives them. The Tariff Book lists the pet names.'),
        P('ilse', 'Marrow. Brought you a smoked herring. Don’t make that face; it’s the good end.', { marrow: 1 }),
        P('ilse', 'Marrow. You fined me thirty kilos. Fair’s fair. I’m not bringing you a herring.', { '!marrow': 1 })],
      bulletins: [
        { id: 'b9a', after: 3, time: '7:40', topic: 'ban-apples', from: 'ministry', text: 'The ban on apples from Belmarre is lifted. It was a misunderstanding.', eff: { revoke: 1 } },
        { id: 'b9b', after: 5, time: '9:15', topic: 'ban-wine', from: 'ministry', text: 'Wine from Belmarre may not land until further notice.', eff: { ban: { good: 'wine', origin: 'be' } } }],
      evening: [
        P('pim', 'They lifted the apple ban! Said it was a misunderstanding. Then they banned wine. Mrs. Halvorsen says that’s like taking off your hat and then your head.')] },

    { t: 'The Wire Argues', ships: 7, span: 260,
      morning: [
        P('pim', 'Two bulletins today and they fight. I love days like this. It’s like the wire is having an argument with itself and I’m holding its coat.')],
      bulletins: [
        { id: 'b10a', after: 1, time: '7:40', topic: 'san-days', from: 'board', text: 'Sanitary certificates are good for 7 days, not 10.', eff: { sanDays: 7 } },
        { id: 'b10b', after: 4, time: '9:05', topic: 'san-days', from: 'ministry', text: 'Sanitary certificates: 10 days, as the book says. The Harbor Board’s notice of this morning is void.', eff: { revoke: 1 } }],
      set: [{ at: 2, id: 'fesk2', who: 'fesk', force: { ship: 'Gatekeeper Venture', flag: 'qu', type: 'coaster', captain: 'Ivo Santel', origin: 'quell', via: null, goods: ['tea', 'lampoil'], kinds: ['tariff'] },
        hello: 'Tea and oil from Quell, Inspector. Quell, where everything is cheaper and nobody asks why.', ask: { any: 'A clerical slip. The clerks of Quell are poets; they rhyme the codes.' },
        bye: { fine: 'Fined. How Odravan of you. I mean it kindly.', any: 'Hm. Somebody has been reading the tariff for pleasure.' } }],
      evening: [
        P('pim', 'Inspector. A telegram came for my grandmother. From the other bank. Private wires aren’t allowed through anymore; I’m meant to burn it. You’re an officer. Could you carry it? Rope Street, the blue door.'),
        { w: 'pim', t: 'It’s nine words. One of them is her name.', choose: [
          { l: 'Take it to Rope Street', fx: { '+pim': 1 }, then: [P('narr', 'The grandmother reads it at her door, laughs once, and gives you a cake so dense it could be declared as ballast.')] },
          { l: 'Tell Pim to burn it', fx: { pimNo: 1 }, then: [P('pim', 'Right. Yes. Rules. I’ll burn it. I’ll burn it very slowly.')] }] }] },

    { t: 'Former Names', ships: 7, span: 270,
      morning: [
        P('marta', 'Registry certificates. The flag must be the ship’s own, the burden must carry the cargo, and no ship is surveyed before it is built. A renamed ship keeps its old name in the registry; that is still the same ship.'),
        P('narr', 'Under Venn’s blotter: a small brass key on a loop of fishing line. It fits no drawer of the desk.')],
      evening: [
        P('marta', 'That key. Put it away. Venn had a stove in his room that he never lit. Don’t ask me how I know.')],
      venn: 'Folded round the key: “For the stove. Not yet.”' },

    { t: 'Milk for the Villages', ships: 8, span: 270,
      morning: [
        P('wen', 'Sister Wen, Lume Mission. We take food to the river villages. Don’t look at me like that, I’m not here to save you. You look saved enough.')],
      bulletins: [{ id: 'b12', after: 2, time: '7:40', topic: 'rem-be', from: 'board', text: 'Belmarran-flag ships: faults to be fined are turned away instead.', eff: { remedy: { flag: 'be', from: 'fine', to: 'turn' } } }],
      set: [{ at: 4, id: 'wen1', who: 'wen', force: { ship: 'Kind Prue', flag: 'ca', type: 'ketch', captain: 'Prue Penhale', origin: 'pellam', via: null, goods: ['apples', 'flour'], kinds: ['sanmissing'] },
        hello: 'Apples and flour for Tolley and the villages. The children there have opinions about flour.',
        plea: 'The certificate is in Low Pellam with a doctor who drinks. The apples are here with children who don’t. Let them land.',
        ask: { any: 'I could lie, but I’m out of practice. There’s no certificate.' },
        bye: { turn: 'Rules are rules. Children are also children. We’ll manage; it’s our only skill.', clear: 'You’re a poor customs officer and a decent man. Don’t let it go to your head, it’s crowded in there.' },
        onStamp: { clear: { '+mission': 1 } } }],
      evening: [
        P('ouvrard', 'OUVRARD. Average this week, thirty-one minutes a hull. Venn did twenty-two. I am not saying be Venn. I am saying be faster than yourself.')] },

    // ---------------------------------------------------------------- III · Brass
    { t: 'Specimens', ships: 8, span: 280, part: 2,
      morning: [
        P('halvorsen', 'Twelve crowns from today, Inspector. The coal man raised me, so I raise you. That is how a town works, from the coal down.'),
        P('marta', 'The specimen book. Who signs for which office, from when, until when. A man who has left an office has also left its signature. Forgers are great readers of obituaries.'),
        P('pim', 'There’s a man from Hask at the hotel. Gray coat. He asked how many words a minute I do. I said it depends on the words.')],
      evening: [
        P('narr', 'Rain. In the customs house the roof sings in one place over Venn’s chair, a high note, the same note with every drop.')] },

    { t: 'Printing Type', ships: 8, span: 280,
      morning: [
        P('marta', 'Ink. Fresh ink is black-violet and shines; in ten days it browns. A paper dated in September with wet ink was written this week.')],
      set: [{ at: 5, id: 'crate3', who: 'fesk', crate: 3, force: { ship: 'Second Thought', flag: 'od', type: 'barge', captain: 'Jonek Halek', origin: 'hask', via: null, goods: ['type', 'paper'], pkgs: [1, 20], weights: [412, 1200], kinds: [] },
        hello: 'Printing type, Inspector. Lead is heavy. Words are heavy. You see the connection.', ask: { any: 'Type, for a press in Tolley. They’re printing a hymnal. It has many hymns.' },
        hold: 'Under a layer of type: bound registers, leather, very old.',
        bye: { clear: 'You have the manner of a man who reads. I mean that as a warning, kindly.', any: 'Lead and letters, sent away. The hymnal will be thinner.' },
        onInspect: { sawBooks: 1 } }],
      evening: [
        P('ossian', 'Those were church books. Baptisms, marriages, names from before the Treaty. Why would anybody ship births?', { sawBooks: 1 }),
        P('marta', 'Printing type this time. Four hundred and twelve kilos of type. You could print the Ministry with it.', { '!sawBooks': 1 })] },

    { t: 'The Seal', ships: 8, span: 280,
      morning: [
        P('marta', 'Hold seals. The number on the wire is the manifest’s number, and it was put on where the ship loaded or called. Anywhere else, someone opened the hold and closed it again.'),
        P('letter', 'On Ministry paper: “Inspector. The State values candor. Report in confidence on the conduct of Clerk M. Szell, in particular her friendship with the late Inspector Venn. — E. Raskin, Commissioner.”'),
        P('narr', 'The late Inspector Venn. The letter says late.')],
      evening: [
        { w: 'letter', t: 'The Commissioner’s letter waits on the desk for an answer.', choose: [
          { l: 'Write that she is beyond reproach', fx: { protectedMarta: 1 }, then: [P('narr', 'Four lines, very dull. Dullness is the best armor a clerk can wear.')] },
          { l: 'Write what you have seen', fx: { reportedMarta: 1, '+raskin': 1, standing: 4 }, then: [P('narr', 'You write about the crate and the way she looks away from it. You sign with your number, not your name.')] }] }] },

    { t: 'Draft Marks', ships: 8, span: 290,
      morning: [
        P('ossian', 'The pilots write you slips now. They read the load off how deep the ship sits. If a ship is heavier than its papers, it carries something its papers don’t. Then you send me down. I like down.')],
      bulletins: [{ id: 'b16', after: 3, time: '7:40', topic: 'close-abrecq', from: 'ministry', text: 'The Bureau d’Abrecq is closed from November 2. Its stamps are void from that day.', eff: { close: 'o-abrecq', since: [1931, 11, 2] } }],
      evening: [
        P('narr', 'Ouvrard sends a note: forty minutes a hull this week, against the old twenty-two. He has underlined twenty-two as if it were a personal friend.')] },

    { t: 'The Audit', ships: 8, span: 290,
      morning: [
        P('raskin', 'Commissioner Raskin, Ministry of the Interior. I am auditing the house. Carry on. Think of me as furniture. Expensive furniture.'),
        P('raskin', 'Brae’s overtime sheet. Tuesday the twentieth, until nine, signed by you. The door book says he left at four. Explain it to yourself. I don’t need it explained.', { overtime: 1 })],
      fx: [{ when: { overtime: 1 }, fx: { standing: -6 } }],
      evening: [
        P('marta', 'Somebody wrote Hask a letter about me so nice I didn’t recognize myself. Thank you. Don’t do it again; they’ll think we’re friends.', { protectedMarta: 1 }),
        P('marta', 'Raskin asked me about Venn’s crate today. He knew things only this desk knew. I’m not asking. I just want you to know that I know.', { reportedMarta: 1 }),
        P('ossian', 'He took my sheet away like a bad tooth. I owe you, Inspector. I don’t know what yet, but it’ll be heavy.', { overtime: 1 })] },

    { t: 'The Stove', ships: 8, span: 290,
      morning: [
        P('narr', 'Venn’s old room is above the chandler’s, empty now. The landlord lets you in for a crown and a look at your badge, in that order. The stove is cold. It has a small brass lock.'),
        { w: 'narr', t: 'The key on the fishing line is in your pocket.', choose: [
          { l: 'Open the stove', fx: { stove: 1 }, then: [P('note', 'A ledger, every trip of LH-114 since August: out, back, out. Last line: “They wait for the census on December 1. Whoever holds these books that day owns the river villages.”')] },
          { l: 'Leave it locked', then: [P('narr', 'You leave the key in the lock, which is a decision, and also isn’t.')] }] }],
      evening: [
        P('narr', 'The census. On the first of December the Ministry counts who was born on Odravan soil. The villages’ births go back and forth across the water in a crate, like a shuttle in a loom.', { stove: 1 }),
        P('narr', 'In the evening fog the lighthouse at Brask Head seems to blink twice where it should blink once. You count it again. Once.', { '!stove': 1 })],
      venn: 'Inside the stove, last page: “I let it through in August because I was paid. I let it through in September because I was afraid. In October I took it.”' },

    // ---------------------------------------------------------------- IV · Squall
    { t: 'Transit', ships: 8, span: 300, part: 3,
      morning: [
        P('marta', 'Transit. Goods that may not land but are only passing through to somewhere else aren’t turned away. You seal the hold, and they sit in the harbor like guests who may not use the bathroom.'),
        P('dace', 'Isaure Dace, consul of Belmarre in Kessick, a post like being consul of a staircase. I came to see the face of the inspector Fesk complains about. It’s a good face. Tired.')],
      bulletins: [{ id: 'b19', after: 1, time: '7:40', topic: 'ban-tobacco', from: 'ministry', text: 'Tobacco from Quell may not land until further notice.', eff: { ban: { good: 'tobacco', origin: 'qu' } } }],
      evening: [
        P('dace', 'A word, Inspector. A long crate will come back to you. Belmarre would like it to arrive. We don’t ask you to break anything. Only to be a little less heavy with the stamp.'),
        { w: 'dace', t: 'She waits, gloves in one hand.', choose: [
          { l: 'Promise nothing', then: [P('dace', 'Good. Promises are cheap in this town. The tide washes them out twice a day.')] },
          { l: 'Say you will think about it', fx: { '+dace': 1 }, then: [P('dace', 'Thinking is a door. I’ll knock later.')] }] }] },

    { t: 'Ballast', ships: 9, span: 300,
      morning: [
        P('pim', 'Fever in Port Lisane, they say. Quarantine by bulletin: anyone who called there gets the hold sealed. Mrs. Halvorsen is boiling her money, just in case.'),
        mother(20, 'From your mother in Carrow: her pension is paid in sols now, and sols buy less every week. She doesn’t ask for anything. She writes the price of coal twice.')],
      bulletins: [{ id: 'b20', after: 2, time: '7:40', topic: 'quar-lisane', from: 'board', text: 'Quarantine: ships that called at Port Lisane are to have their holds sealed.', eff: { quar: { port: 'lisane' } } }],
      set: [{ at: 6, id: 'crate4', who: 'fesk', crate: 4, force: { ship: 'La Sauvage Grise', flag: 'be', type: 'coaster', captain: 'Achille Fauchet', origin: 'carrow', via: null, goods: ['slate', 'cement'], pkgs: [1, 40], weights: [412, 2000], kinds: [] },
        hello: 'Roof slate, and one crate of ballast stone. Ballast is the most honest cargo, Inspector. It is only heavy.', ask: { any: 'Stone, Inspector. You can tell by its silence.' },
        hold: 'In the long crate: no stone. Books, as before.',
        bye: { clear: 'A pleasure, as ever. We are becoming a tradition.', any: 'Turned around again. My crate has seen more of the Lume than the fish.' },
        onInspect: { sawBooks: 1 } }],
      evening: [
        P('marta', 'Ballast stone. Four hundred and twelve kilos of it, declared as stone, which it isn’t. Venn used to say a lie that weighs exactly the same every time is a kind of honesty.')] },

    { t: 'Tokens', ships: 9, span: 300,
      morning: [
        P('ouvrard', 'OUVRARD. The Ministry measures me in tons a day. You are making me a lightweight. Lightweights get transferred to lakes.')],
      set: [{ at: 4, id: 'fesk3', who: 'fesk', force: { ship: 'Bold Jory', flag: 'ca', type: 'steamer', captain: 'Silas Trew', origin: 'pellam', via: null, goods: ['rum', 'coffee'], kinds: [] },
        hello: 'Rum and coffee. The two halves of a sailor.',
        offer: { t: 'Another envelope, thicker. “The market has moved, Inspector. Tokens have gone up.”', take: 'Keep it', leave: 'Push it back', fx: { '+bribe': 1, money: 30, took2: 1 } },
        ask: { any: 'Everything is in order, which in Kessick is almost suspicious.' },
        bye: { clear: 'Lovely. We understand each other, or are about to.', any: 'Ah. Principles. They’re so expensive to keep.' } }],
      evening: [
        P('raskin', 'Inspector. When the long crate comes back, and it will, you will seize it in the name of the State. That isn’t a request. It’s information about your future.')] },

    { t: 'The Fever Moves', ships: 9, span: 300,
      morning: [
        P('pim', 'Lisane’s quarantine is lifted and Low Pellam’s has begun. The fever goes around the map like a man looking for his glasses.')],
      bulletins: [
        { id: 'b22a', after: 2, time: '7:40', topic: 'quar-lisane', from: 'board', text: 'The quarantine of Port Lisane is lifted.', eff: { revoke: 1 } },
        { id: 'b22b', after: 5, time: '9:30', topic: 'quar-pellam', from: 'ministry', text: 'Quarantine: ships that called at Low Pellam are to have their holds sealed.', eff: { quar: { port: 'pellam' } } }],
      evening: [
        P('ossian', 'Raskin asked me who’s in the parish books between Tolley and Velde. I said everybody’s grandmother. He wrote it down like a number.')] },

    { t: 'The Storm', ships: 8, span: 280,
      morning: [
        P('narr', 'The glass fell all night. By six the Lume is the color of a shovel.'),
        P('ouvrard', 'OUVRARD. A barge broke its tow off Brask Head. Families from the villages, moving south while there’s still a south. Nobody knows how many.')],
      bulletins: [{ id: 'b23', after: 3, time: '7:50', topic: 'ban-rye', from: 'ministry', text: 'Rye from Turnmark may not land until further notice.', eff: { ban: { good: 'grain', origin: 'tu' } } }],
      evening: [
        P('ilse', 'We went out for the barge. Got eleven off it. The rest got themselves. Don’t thank me. The fish don’t stop for weather, so neither do I.', { marrow: 1 }),
        P('narr', 'The barge is found at noon on a sandbar, everyone alive and furious. Captain Marrow brought them in. On the quay she walks past you without a word.', { '!marrow': 1 }),
        P('narr', 'Eleven people from Tolley, born on the wrong bank of their own river, stand in the customs shed in wet coats. They have no papers. Nobody asks them for any. Not today.')] },

    { t: 'The Press', ships: 9, span: 300,
      morning: [
        P('wen', 'Inspector. The Mission has a copying press. Old, slow, faithful, like me. If certain books passed through a certain room for one night, certain people could get certain certificates. I’m only saying words.'),
        { w: 'wen', t: 'She folds her hands, which is a kind of question.', choose: [
          { l: 'Tell her you’ll remember', fx: { '+mission': 1 }, then: [P('wen', 'Remembering is the whole of my religion. That and soup.')] },
          { l: 'Tell her you didn’t hear', then: [P('wen', 'Of course. The wind off the river. It takes words right out of the air.')] }] }],
      evening: [
        P('marta', 'Seven months to my pension. I’ve started counting backward, which they say is what you do before you dive.')] },

    // ---------------------------------------------------------------- V · Low Tide
    { t: 'Visas', ships: 9, span: 300, part: 4,
      morning: [
        P('narr', 'Bread costs more on both banks now. The baker blames the border. The border, as usual, says nothing.'),
        P('marta', 'Passengers now. Each needs an entry visa from a visa office; the Gazetteer marks which ones. And Hask has stopped believing in some offices overnight.'),
        P('pim', 'Wires from Hask all night. They’ve stopped saying please. They used to say please.')],
      bulletins: [{ id: 'b25', after: 2, time: '7:40', topic: 'visa-abrecq', from: 'ministry', text: 'Visas of the Bureau d’Abrecq are void.', eff: { visaShut: 'o-abrecq' } }],
      evening: [
        P('dace', 'The Bureau d’Abrecq is shut. Our people on your bank can’t get visas home, and soon they can’t stay. It’s a strange river, Inspector, that has two wrong banks.')] },

    { t: 'Souls', ships: 9, span: 300,
      morning: [
        P('ossian', 'Pilots count heads now. Anyone on deck who isn’t on a list. The Ministry calls them undeclared persons. My mother calls them cousins.'),
        mother(26, 'Your mother again. The baker has stopped taking Odravan crowns, and she has stopped going to the baker. She asks if you are eating.')],
      set: [{ at: 6, id: 'brandt3', who: 'brandt', force: { ship: 'Patience Abroad', flag: 'be', type: 'schooner', captain: 'Tobiah Brandt', origin: 'carrow', via: null, goods: ['apples', 'pears'], kinds: ['souls'] },
        hello: 'Apples and pears, Inspector. And something the pilot saw that I would rather you didn’t.',
        plea: 'Nine people from Ombre-les-Puits, which has no harbor and now no bread. Their names are on no list. That is how they stay alive.',
        ask: { any: 'They are below. A grandmother, two brothers, the rest children. They have shoes. That’s all they have.' },
        bye: { seize: 'Then take the ship as well. It’s too old to be any use without them.', turn: 'Back out, then. I’ll find another bank. There are many banks; it’s rivers that are scarce.', clear: 'God keep you. Or whoever keeps customs officers.' },
        onStamp: { clear: { '+people': 1 }, seize: { seizedPeople: 1 }, turn: { turnedPeople: 1 }, fine: { '+people': 1 }, seal: { '+people': 1 } } }],
      evening: [
        P('narr', 'Brandt’s nine walk up Rope Street at dusk, carrying their shoes. Pim’s grandmother opens her blue door without being asked.', { people: 1 }),
        P('narr', 'The nine are kept in the shed. In the morning a Ministry launch takes them to Hask. Brandt stands on the quay with his hat off until it is gone.', { seizedPeople: 1 }),
        P('narr', 'The Patience Abroad turns on the ebb with her nine. You watch her lamps until the fog closes over them like a book.', { turnedPeople: 1 })] },

    { t: 'Remains', ships: 9, span: 300,
      morning: [
        P('pim', 'I’m not supposed to tell you. A Ministry wire: VENN A STOP DECEASED CARROW STOP CLOSE FILE. I’m sorry. He gave me a stamp with a heron on it once.')],
      bulletins: [{ id: 'b27', after: 2, time: '7:40', topic: 'visa-carrow', from: 'ministry', text: 'Visas of the Douane de Carrow are void.', eff: { visaShut: 'o-carrow' } }],
      set: [{ at: 5, id: 'crate5', who: 'fesk', crate: 5, force: { ship: 'Patience Abroad', flag: 'be', type: 'schooner', captain: 'Tobiah Brandt', origin: 'carrow', via: null, goods: ['remains'], pkgs: [1], weights: [412], kinds: [] },
        hello: 'My condolences, Inspector. Your predecessor, drowned off Carrow. The Mission paid for the box. I only arrange things; I arranged this.', ask: { any: 'An accident on the water. The Lume is careless with men.' },
        hold: 'In the coffin: no one. Books, as before.',
        bye: { clear: 'He comes home. In a manner of speaking.', any: 'Even the dead need papers now. What a time.' },
        onInspect: { sawBooks: 1, emptyCoffin: 1 } }],
      evening: [
        P('marta', 'Four hundred and twelve kilos. Aurel was a thin man. He ate half a sandwich a day for twenty-two years.'),
        { w: 'narr', t: 'The Patience Abroad lies at the south wall, one lamp lit in her galley.', choose: [
          { l: 'Go down to the quay tonight', fx: { quay: 1 }, then: [P('narr', 'The cook is peeling potatoes by the lamp. He has a gull feather behind his ear, and green ink on his thumb.')] },
          { l: 'Go home', then: [P('narr', 'Mrs. Halvorsen has left soup on the stairs, which is either a kindness or a remark about the rent.')] }] },
        { w: 'pim', t: 'The mail sack for Carrow goes tonight. If a letter of my grandmother’s got into it, who would know? Only the letter.', when: { pim: 1 }, choose: [
          { l: 'Put it in the sack', fx: { '+pim': 1 }, then: [P('pim', 'You’re the worst inspector in Odrava. I mean it with my whole chest.')] },
          { l: 'Not this time', then: [P('pim', 'No. You’re right. I know you’re right. I hate it when you’re right.')] }] }] },

    { t: 'The Cook', ships: 9, span: 310,
      morning: [
        P('venn', 'So. You weigh things. I hoped you would. Don’t say my name; the dead are owed a little privacy.', { quay: 1 }),
        P('venn', 'I didn’t run. I took the books before Hask could burn them. Fesk carries them for money, Dace for a flag, Brandt for nothing. On the first of December whoever holds them decides who was born where.', { quay: 1 }),
        P('venn', 'What do I want from you? Nothing. Do the job. When it comes the last time, look at it and decide like a person. I decided like an inspector for twenty years.', { quay: 1 }),
        P('marta', 'The Patience Abroad has a new cook on her crew list. A. Nevv. Somebody can’t spell, or somebody can.', { '!quay': 1 })],
      fx: [{ when: { quay: 1 }, fx: { foundVenn: 1 } }],
      bulletins: [{ id: 'b28', after: 3, time: '7:40', topic: 'need-ori-be', from: 'ministry', text: 'Belmarran-flag ships carry a certificate of origin for all cargo.', eff: { need: { doc: 'ori', flag: 'be' } } }],
      evening: [
        { w: 'narr', t: 'A. Nevv, cook. The Patience Abroad is still at the south wall.', when: { '!quay': 1 }, choose: [
          { l: 'Go and see the cook', fx: { foundVenn: 1 }, then: [P('venn', 'You took your time. Good; time is the only thing I can still offer guests. Sit. The books are fine. I am less fine. Decide like a person when it comes.')] },
          { l: 'Leave it', then: [P('narr', 'You don’t go. Somewhere a man in an apron is glad of it, and a little sorry.')] }] },
        P('narr', 'On the way home every lamp on the south bank is lit, as if somebody over there were trying to read something very long.', { foundVenn: 1 })] },

    { t: 'The Consul', ships: 9, span: 310,
      morning: [
        P('dace', 'Belmarre will pay for its own history, Inspector. Forty crowns, in an envelope I’m embarrassed by. Take it, and when the crate comes, be slow with your stamp.'),
        { w: 'dace', t: 'The envelope lies on the counter between you.', choose: [
          { l: 'Take it', fx: { '+bribe': 1, money: 40, '+dace': 2 }, then: [P('dace', 'I’ll pretend I’m not relieved. We both have so much pretending to do.')] },
          { l: 'Leave it there', then: [P('dace', 'An honest man in a dishonest week. It’s a lonely hobby.')] }] }],
      evening: [
        P('ossian', 'My brother crews the Lark of Orrin. After the twenty-fifth he can’t come home. Or he can’t leave. Depends which end of the boat you stand on.')] },

    { t: 'Except Fish', ships: 9, span: 310,
      morning: [
        P('pim', 'It came at twenty to eight like always. EVERYTHING FROM BELMARRE MAY NOT LAND. Except fish. Fish must have a very good lawyer.')],
      bulletins: [{ id: 'b30', after: 1, time: '7:40', topic: 'ban-all-be', from: 'ministry', text: 'No goods from Belmarre may land, except herring and salt cod.', eff: { ban: { good: '*', except: ['herring', 'cod'], origin: 'be' } } }],
      evening: [
        P('raskin', 'I’m told your numbers are acceptable. Acceptable is a word we use for bridges. In ten days there is a census. I would like the long crate on my desk before then.')] },

    // ---------------------------------------------------------------- VI · Last Light
    { t: 'Two Banks', ships: 9, span: 320, part: 5,
      morning: [
        P('marta', 'Raskin’s men are on the quay. Dace’s men are at the ferry. Ossian’s men are at the bar, which is a different kind of bar.'),
        P('marta', 'If you ever need a stamp you can’t be seen putting down, I have two hands and four months. I can count them on the hands.', { protectedMarta: 1 })],
      evening: [
        P('wen', 'The press is oiled. Pim’s grandmother has offered to turn the handle. She says she has turned worse things in her youth.', { mission: 2 }),
        P('wen', 'The Mission prays for the villages, Inspector. It is what we do when nobody lets us do anything else.', { '!mission': 2 })] },

    { t: 'Coal', ships: 9, span: 320,
      morning: [
        P('ouvrard', 'OUVRARD. From the twenty-fifth the bar is closed to Belmarran hulls. The Ministry says so. I say the river doesn’t read, but nobody asks the harbor master.'),
        mother(32, 'Your mother: the bridge at Carrow is closed, and she has started telling the neighbors you work “by the sea,” as if Kessick were a place you go to get well.')],
      evening: [
        P('halvorsen', 'Inspector. I have stopped charging for the coal. Don’t thank me. I’m charging for the stairs instead.')] },

    { t: 'Promotion', ships: 9, span: 320,
      morning: [
        P('pim', 'Two today. The ban on everything Belmarran is lifted. And then a second one that I’m not going to read in my nice voice.')],
      bulletins: [
        { id: 'b33a', after: 2, time: '7:40', topic: 'ban-all-be', from: 'ministry', text: 'The ban on goods from Belmarre is lifted.', eff: { revoke: 1 } },
        { id: 'b33b', after: 6, time: '9:40', topic: 'rem-be-any', from: 'ministry', text: 'Belmarran-flag ships: any fault on their papers is cause to seize.', eff: { remedy: { flag: 'be', from: '*', to: 'seize' } } }],
      evening: [
        P('raskin', 'Chief Inspector of Kessick, from the first of December. If the crate is on my desk. I’m told you like things written down; I’ve written it down.'),
        { w: 'raskin', t: 'He holds out the letter of appointment.', choose: [
          { l: 'Take the letter', fx: { raskinDeal: 1 }, then: [P('raskin', 'Sensible. The State remembers sensible people. It forgets the others even faster.')] },
          { l: 'Leave it in his hand', then: [P('raskin', 'As you like. I’ll keep it warm. Paper keeps; men don’t.')] }] }] },

    { t: 'The Real Name', ships: 9, span: 320,
      morning: [
        P('narr', 'Fog so thick the gulls walk. At the south wall the Patience Abroad is warping in. On her deck, a long pine crate with rope handles, and no paint on it anymore.')],
      set: [{ at: 4, id: 'crate6', who: 'brandt', crate: 6, force: { ship: 'Patience Abroad', flag: 'be', type: 'schooner', captain: 'Tobiah Brandt', origin: 'carrow', via: null, goods: ['bells'], pkgs: [1], weights: [412], kinds: [] },
        hello: 'One crate, Inspector. This time it goes by its real name. Venn said you’d want it that way.',
        label: 'Parish registers of the Lume villages, 1780–1931',
        ask: { any: 'Births, marriages, deaths. Fourteen villages. Everybody who ever lived between Tolley and Velde, in order.' },
        bye: { seize: 'The Ministry, then. I hope they can read old hands.', turn: 'Back to Carrow. Dace will have a band waiting; she has no band, so she’ll hum.', clear: 'Ashore, then. Into whose hands, Inspector? That’s the next question, and it isn’t mine.', seal: 'Sealed on my deck. I’ll sleep beside it. I’m good at sleeping beside things.' },
        onStamp: { seize: { seized: 1 }, turn: { across: 1 }, clear: { landed: 1 }, fine: { landed: 1 }, seal: { held: 1 } } }],
      evening: [
        P('raskin', 'Received. The Ministry thanks you. Your future will write to you shortly.', { seized: 1 }),
        P('dace', 'It’s on the water, going home. Thank you. Thank you is very small. I’m sorry it’s so small.', { across: 1 }),
        { w: 'narr', t: 'The crate is in the customs shed, or under seal on Brandt’s deck. Tonight somebody will come for it. You decide who gets there first.', when: { '!seized': 1, '!across': 1 }, choose: [
          { l: 'Send for Sister Wen and the press', when: { mission: 1 }, fx: { press: 1 }, then: [P('wen', 'Bring it round the back. Pim’s grandmother is already at the handle. We’ll need all night and every candle in Kessick.')] },
          { l: 'Send for Commissioner Raskin', fx: { seized: 1 }, then: [P('raskin', 'You took the long road to the right place. The State forgives long roads.')] },
          { l: 'Send for Consul Dace', fx: { across: 1 }, then: [P('dace', 'At this hour? Then you mean it. I’ll come myself.')] },
          { l: 'Burn it in the stove', fx: { burn: 1 }, then: [P('narr', 'Venn’s stove takes the books one at a time. Births go up the chimney with the same smoke as deaths.')] }] }] },

    { t: 'The Night Press', ships: 9, span: 320,
      morning: [
        P('marta', 'The shed was empty this morning and the seal was intact. I sealed it. Don’t look at me. I’m nearly retired; I’m almost invisible.', { press: 1 }),
        P('marta', 'Raskin is in the office drinking my tea. Out of my tin.', { seized: 1 }),
        P('marta', 'Dace sent flowers. To me. I don’t know what I did. I’m going to accept them anyway.', { across: 1 }),
        P('marta', 'There’s ash on Venn’s stove and a smell of old leather in the stairwell. I have decided to have a cold.', { burn: 1 })],
      fx: [{ when: { press: 1, pim: 1 }, fx: { copies: 1 } }],
      evening: [
        P('wen', 'Fourteen villages. Two copies, one for each capital, one left over for the people in it. The ink isn’t dry. Raskin will notice that. Let him.', { copies: 1 }),
        P('wen', 'We got through a third of them before the candles went. A third of the villages will have papers. The rest will have us.', { press: 1, '!copies': 1 }),
        { w: 'venn', t: 'The Patience sails on the last tide tomorrow, before the bar closes. There’s a bunk. It smells of apples and regret, mostly apples.', when: { foundVenn: 1 }, choose: [
          { l: 'Go with him', fx: { leave: 1 }, then: [P('venn', 'Bring your suitcase. Leave the stamp. It will find someone; they always do.')] },
          { l: 'Stay at the desk', then: [P('venn', 'Then do it well. Somebody has to sit there who looks at things.')] }] }] },

    { t: 'Last Light', ships: 6, span: 200,
      morning: [
        P('narr', 'The twenty-fifth of November. At noon the bar closes to Belmarran hulls. The last ships are coming in on a low gold light, and the gulls are louder than usual, as if they’d heard.'),
        P('pim', 'The last wire of the morning. It just says NOON. They didn’t even pay for a stop.')],
      evening: [] }
  ];

  // =====================================================================
  // Endings: the first in this order whose conditions hold. early: may end the story before its time.
  // =====================================================================

  // ---- the regulars: five masters who come back, each on the day of something new
  const Q = (id, at, who, ship, flag, type, origin, goods, kinds, hello, ask, bye) => ({ at, id, who, force: { ship, flag, type, captain: S.cast[who].name, origin, via: null, goods, kinds }, hello, ask: { any: ask }, bye });
  const REG = {
    5: [Q('quill1', 2, 'quill', 'Mercy of Tolley', 'od', 'trawler', 'tolley', ['cod'], ['crewextra'], 'Cod, Inspector, and my sister’s boy, who is learning the sea by being sick into it.', 'He’s fourteen and on nobody’s list, including his mother’s. Write him down or fine me. Quickly; the cod are listening.', { fine: 'Fair. I’ll take it out of his wages. He has no wages. I’ll take it out of his dinner.', clear: 'Kind. Wrong, but kind.', any: 'Hm. You’ll go far. Inland, probably.' })],
    9: [Q('penhale1', 3, 'penhale', 'Gilded Margin', 'ca', 'steamer', 'cassary', ['tea', 'sewing'], ['invsum'], 'Tea and sewing machines. The invoice was done by our purser, who is a poet.', 'Poets round up. It’s a professional habit.', { fine: 'I’ll have him write you an apology. In couplets.', clear: 'Splendid. Art and commerce, reconciled.', any: 'A pity. The purser will take it personally.' })],
    11: [Q('sigrun1', 3, 'sigrun', 'Hammervold Packet', 'tu', 'coaster', 'hammervold', ['timber'], ['regflag'], 'Timber. The ship is old, her papers are older, and her flag is the newest thing aboard.', 'She was registered in Tarn when Tarn still let you register things. We changed the flag to save the fee. Paint was cheaper.', { any: 'Fair. I knew it when I bought the paint.', clear: 'You didn’t look at the registry. I won’t tell it.' })],
    13: [Q('azem1', 4, 'azem', 'Saffron Hour', 'as', 'steamer', 'marabeth', ['dates', 'figs'], ['signature'], 'Dates and figs, Marabeth Line. Our permit was signed by the deputy’s deputy, who is very nearly the deputy.', 'He signs when the deputy is at lunch. The deputy has long lunches. It is a long-established office.', { any: 'I will tell the deputy. He will tell his lunch.', clear: 'You are a generous reader of handwriting.' })],
    15: [Q('mirka1', 3, 'mirka', 'Long Division', 'qu', 'barge', 'quell', ['cement'], ['sealnum'], 'Cement. Heavy, honest, boring. The seal is heavy and honest too. The number’s a little creative.', 'The sealer in Quell writes his sevens like ones. I told him. He sealed me anyway, with feeling.', { any: 'Fine. I’ll bring him a ruler next time. And a seven.', clear: 'Numbers are a matter of opinion in Quell. Thank you for yours.' })],
    16: [Q('quill2', 4, 'quill', 'Mercy of Tolley', 'od', 'trawler', 'tolley', ['herring'], ['holdextra'], 'Herring. Just herring. She sits low because she’s old and tired, like her master.', 'All right. There’s tobacco under the ice. My brother-in-law’s. I have several and they’re all like this.', { any: 'Take it. Take him too, if you’ve room.', clear: 'You didn’t send Brae down. I owe you a fish. A legal one.' })],
    17: [Q('penhale2', 5, 'penhale', 'Gilded Margin', 'ca', 'steamer', 'pellam', ['rum'], ['ink'], 'Rum, and a nice fresh permit. Fresh as the morning.', 'Our office lost the old one, so they wrote a new one with the old date. Out of respect for the old one.', { any: 'The Commissioner is watching, isn’t he. I can feel him in my teeth.', clear: 'You have the gift of not noticing. Treasure it.' })],
    18: [Q('sigrun2', 2, 'sigrun', 'Hammervold Packet', 'tu', 'coaster', 'tarn', ['slate'], [], 'Slate from Tarn. Nothing to find. I came all this way to be boring at you.', 'Ask. I’ll answer slowly. Boredom is a craft.', { clear: 'Thank you. You’re the first officer to believe me since my husband, and he was an officer.', any: 'Well. Now you’ve been thorough at a slate boat. Tell your grandchildren.' })],
    19: [Q('azem2', 3, 'azem', 'Saffron Hour', 'as', 'steamer', 'zulahar', ['tea'], ['transit'], 'Only passing through, Inspector. Our cargo does not even want to look at Kessick.', 'It is banned here, yes. It is not staying here. We are a ship with very good manners.', { seal: 'Sealed, and on our way. You read the bulletin to the end. Few do.', any: 'The bulletin had a second page, I think. Never mind.' })],
    22: [Q('mirka2', 2, 'mirka', 'Long Division', 'qu', 'barge', 'quell', ['cement'], ['quarantine'], 'Cement again. We stopped on the way for water. Only water.', 'We filled our casks where the fever is. We didn’t drink it. We looked at it.', { seal: 'Seal us, then. Cement keeps. So do I.', any: 'I’ll tell the fever you said hello.' })],
    23: [Q('quill3', 1, 'quill', 'Mercy of Tolley', 'od', 'trawler', 'tolley', ['cod'], [], 'Storm coming. I brought cod and every gull in the estuary.', 'Ask fast. When that sky turns green I’m going home, papers or no papers.', { clear: 'Get indoors tonight, Inspector. The river likes a new face.', any: 'In this weather? You’ve a heart like a tide table.' })],
    24: [Q('penhale3', 4, 'penhale', 'Gilded Margin', 'ca', 'steamer', 'cassary', ['tools'], ['tariffban'], 'Sporting goods, for the gentlemen’s clubs of Hask.', 'Long ones. For sporting at long distances.', { seize: 'Ah. I did say sporting. You’re a sport.', any: 'The gentlemen of Hask will have to sport with their fists.' })],
    25: [Q('azem3', 5, 'azem', 'Saffron Hour', 'as', 'steamer', 'marabeth', ['figs'], ['visa'], 'Six passengers, Inspector, and their visas. Nearly all of them.', 'The consulate shut at noon. Mrs. Imbari arrived at five past. She has been five minutes late to everything since her wedding, which she missed.', { any: 'I will tell Mrs. Imbari. She will be late to be upset.', clear: 'You let a late woman in. History will be on time to thank you.' })],
    28: [Q('sigrun3', 3, 'sigrun', 'Hammervold Packet', 'tu', 'coaster', 'hammervold', ['timber'], ['crewdup'], 'Timber, and a cook so good we wrote him down twice.', 'Out of affection. Also we can’t spell him.', { any: 'He’ll be hurt. He thinks he counts double.', clear: 'He’ll make you a pie. One pie, I promise.' })],
    29: [Q('mirka3', 4, 'mirka', 'Long Division', 'qu', 'barge', 'quell', ['cement'], ['souls'], 'Cement, Inspector. Only cement.', 'Two are my cousins from the river villages. They will be counted in December. They would rather be counted standing up, somewhere dry.', { any: 'Then it’s done. I’ll tell them you were polite.', clear: 'You can’t see the deck from here, can you. Bless the angle of this window.' })],
    30: [Q('quill4', 2, 'quill', 'Mercy of Tolley', 'od', 'trawler', 'tolley', ['cod'], [], 'Cod. They’ve banned everything but fish. At last a law written by somebody who understands.', 'Ask whatever you like. I’m legal. I may never recover.', { clear: 'Long live the Ministry. Don’t tell anyone I said that.', any: 'Even the fish? Is there a bulletin I don’t know about?' })],
    31: [Q('penhale4', 6, 'penhale', 'Gilded Margin', 'ca', 'steamer', 'tolley', ['wine'], ['officeclosed'], 'Wine, Inspector, with paperwork from an office with a lovely view of the river.', 'Closed? Since spring? Then they were very kind to open specially.', { any: 'I’ll stop buying stamps from men in doorways.', clear: 'A connoisseur of stamps. We are rarer than wine.' })],
    32: [Q('sigrun4', 5, 'sigrun', 'Hammervold Packet', 'tu', 'coaster', 'skarre', ['coal'], [], 'Coal for Kessick. Somebody’s winter. Probably yours.', 'Look all you like. It’s black all the way down.', { clear: 'Stay warm. That’s an order from an old woman.', any: 'A cold winter, then. For somebody.' })],
    33: [Q('azem4', 3, 'azem', 'Saffron Hour', 'as', 'steamer', 'marabeth', ['oranges'], ['sanexp'], 'Oranges for the Chief Inspector’s party. Whoever that turns out to be.', 'The certificate is old; the oranges are young. They will grow into it.', { any: 'I will eat them myself, then, sadly.', clear: 'Have one. No? A man of principle. They’re worse than oranges.' })],
    35: [Q('mirka4', 2, 'mirka', 'Long Division', 'qu', 'barge', 'quell', ['paper'], ['permexp'], 'Paper for Hask. A lot of paper. Somebody is printing something enormous.', 'Permits lapse. Paper doesn’t. You’d think it would be the other way.', { any: 'Hask will have to wait for its enormous thing.', clear: 'Whatever they print on it, I hope it’s kind.' })],
    36: [Q('quill5', 1, 'quill', 'Mercy of Tolley', 'od', 'trawler', 'tolley', ['cod'], [], 'Last cod of the year, Inspector. Same as the first. I thought you’d want to know some things stay put.', 'Ask. I’ve time today. First time in thirty years.', { clear: 'See you in the spring. If there’s a spring. There’s always cod.', any: 'Well. Some things don’t stay put after all.' })]
  };
  REG[25][0].force.pax = 6;
  Object.keys(REG).forEach(d => { S.days[d - 1].set = (S.days[d - 1].set || []).concat(REG[d]); });

  // what became of everyone, after any ending the story reaches at its end
  S.after = [
    P('narr', 'Your mother keeps every envelope you sent, flattened under the clock. She never spent the last one. She says it is for the fare home.', { mother: 2 }),
    P('narr', 'Your mother writes on the first of every month. The letters get shorter and the price of coal gets longer.', { '!mother': 1 }),
    P('ossian', 'Ossian fixed his mother’s roof with Belmarran slate. He says it leaks only in Odravan rain.', { overtime: 1 }),
    P('ossian', 'Ossian still works the holds. He never asked you for anything again, which from Ossian is a kind of medal.', { noOvertime: 1 }),
    P('brandt', 'Brandt takes the Patience Abroad as far as the bar and no further now. He sends apples at Christmas, declared to the gram.', { brandt: 1 }),
    P('pim', 'Pim’s grandmother opens her blue door to anyone who knocks. You are on the short list of people she feeds without asking.', { pim: 1 }),
    P('pim', 'Pim passed the clerk’s examination, first of his year for following rules. He doesn’t seem proud of it.', { pimNo: 1 }),
    P('dace', 'A card comes from Belmarre every winter, unsigned. The stamp on it is very nearly straight.', { dace: 2 }),
    P('raskin', 'The Ministry keeps a file with your name on it. It is thin, which in the Ministry is a compliment.', { raskin: 2 }),
    P('note', 'Under Venn’s green lines there are six of yours now, in blue. Anyone reading the ledger later would think two people were arguing. They were.', { cratelog: 3 }),
    P('narr', 'The coffin from Velde was buried empty, with a short service. The priest called it the most honest burial of his career.', { emptyCoffin: 1 }),
    P('fesk', 'Fesk tells the other runners you can’t be bought. He means it as a warning.', { refused1: 1, '!bribe': 1 }),
    P('narr', 'The second envelope is still in your desk drawer, unspent. It isn’t clear that this helps.', { took2: 1 }),
    P('narr', 'The long crate sat under seal in the bonded shed until spring. When it was opened the census was long over, and the books were only books again.', { held: 1 }),
    P('narr', 'The long crate went up Rope Street on a handcart. Nobody ever wrote down where it stopped.', { landed: 1 })
  ];
  S.endingOrder = ['evicted', 'inland', 'venn', 'copies', 'envelope', 'bonfire', 'ministry', 'across', 'unclaimed'];
  S.endings = {
    evicted: { title: 'Three Days Owing', early: true, final: false, when: { owed: 3 }, pages: [
      P('halvorsen', 'Inspector. Three days. I like you, which is why I’m telling you on the stairs and not through the door.'),
      P('narr', 'You sleep two nights in the customs shed among seized apples. On the third the Ministry posts you to an office inland, where there are no ships and the rent is lower.'),
      P('narr', 'Somebody else sits at Venn’s desk now. You hope they weigh things.')] },
    inland: { title: 'The Inland Post', early: true, when: { low: 11 }, pages: [
      P('raskin', 'Your record, Inspector, is a list of ships that should not have been where you left them. The Ministry has found you a post more suited to your gifts. It has no water.'),
      P('narr', 'Velde River Post, which closed in March, has been reopened for you. There is no river at Velde, only a sign that says there was.'),
      P('narr', 'In the spring a letter in green ink reaches you, addressed to “the one who weighs things”. It has no sender. It says: “Try again.”')] },
    venn: { title: 'The Last Tide', when: { leave: 1 }, pages: [
      P('narr', 'At eleven the Patience Abroad slips her lines. You stand at the rail with your suitcase, beside a cook in an apron who used to be a dead man.'),
      P('venn', 'Look back once. Not more. It’s a bad habit, but once is manners.'),
      P('narr', 'Behind you the customs house shrinks to a lit window, then to nothing. At noon, somewhere behind the fog, a bar closes on a river that never read the bulletin.'),
      P('narr', 'In Carrow your mother asks what you did in Kessick. You tell her you weighed things. She says that sounds honest, and makes you eat.')] },
    copies: { title: 'Two Copies and a Third', when: { copies: 1 }, pages: [
      P('narr', 'On the first of December two parcels arrive in two capitals, each holding the same fourteen villages in fresh ink. A third copy goes up Rope Street in a pram.'),
      P('raskin', 'Two copies. Both true. That is the worst thing anyone has ever done to the Ministry, Inspector. Clear your desk.'),
      P('narr', 'Both banks claim the villages. Neither can unclaim them. The census counts four thousand people twice, which a clerk in Hask calls an error and a grandmother on Rope Street calls justice.'),
      P('marta', 'Three months to my pension. I’m taking the mug. Venn would want me to. Venn wants all sorts of things; he can write.')] },
    envelope: { title: 'The Envelopes', when: { bribe: 3 }, pages: [
      P('narr', 'The crate went where the money said. You never quite decided; the envelopes decided for you, one at a time, the way the tide decides a sandbar.'),
      P('fesk', 'My dear Inspector. You were the best investment of my autumn. I say that with real affection, which costs me nothing.'),
      P('narr', 'You buy Mrs. Halvorsen’s building in the spring. The rent is excellent. You don’t look at the river much; it has a way of looking back.')] },
    bonfire: { title: 'Smoke', when: { burn: 1 }, pages: [
      P('narr', 'On the first of December the Ministry counts the river villages and finds nobody born anywhere. Belmarre finds the same. A census of ghosts.'),
      P('dace', 'You burned it. Nobody owns them now. Do you know, I think that may be the kindest thing that happened this year, and I hate you a little for it.'),
      P('narr', 'The villagers stay where they are, belonging to nobody, which turns out to be very like belonging to themselves. Every year the Ministry sends forms. Every year the forms come back blank.')] },
    ministry: { title: 'The Ministry Thanks You', when: { seized: 1 }, pages: [
      P('raskin', 'The census of the first of December finds the river villages Odravan, wherever the inhabitants believe they were born. Belief is not a document.', {}),
      P('narr', 'In spring the villages are cleared for the new naval channel. The families are offered rooms in Hask, a long way from any river.'),
      P('raskin', 'Chief Inspector. The desk is yours, and the mug, I understand, is not.', { raskinDeal: 1 }),
      P('narr', 'You keep the desk. Some mornings you find green ink on the blotter, and you don’t know whose.')] },
    across: { title: 'Across the Water', when: { across: 1 }, pages: [
      P('narr', 'The crate goes home to Carrow on the last tide. On the first of December Belmarre declares the river villages Belmarran by birth, and Odrava declares that a provocation.'),
      P('raskin', 'You are dismissed, Inspector. Effective yesterday. The State is sometimes fast.'),
      P('dace', 'Carrow has a customs house too. Smaller desk. Worse coffee. The mug is yours if you want it; nobody here has claimed it yet.'),
      P('narr', 'From Carrow, at night, the Odravan bank is a row of lamps. One goes out at nine. You know now who it says goodnight to.')] },
    unclaimed: { title: 'Under Seal', when: {}, pages: [
      P('narr', 'The crate stays under seal while both governments write letters about it. The letters are excellent. Some of them are very long.'),
      P('narr', 'The census of the first of December lists the river villages as “under review.” They are under review still. People are born there anyway, and marry, and are written down by somebody’s grandmother in a school exercise book.'),
      P('marta', 'Well. Nobody won. In my experience that’s the most common ending, and the one people complain about least.')] }
  };

  // =====================================================================
  // At the window: what ordinary captains say. {ship}, {port}, {goods} are filled in.
  // =====================================================================
  S.hello = {
    od: ['Morning. {goods} from {port}. Cold enough for you?', 'Papers. All of them. I counted twice, which is once more than usual.', '{goods}, Inspector. The tide’s turning, if that helps you think faster.', 'From {port}. Wind on the nose the whole way. Stamp it before I start telling you about it.'],
    be: ['Bonjour, Inspector. {goods} from {port}. All in order, I promise on my mother, who is very strict.', 'The {ship}, from {port}. We left before the bulletin, if there is a bulletin.', 'Morning. The fog was thick enough to lean on. Here are my papers, a little damp.', 'From {port}. My cousin says the Odravan side has become very particular. Is that true?'],
    ca: ['Morning, Inspector. {goods}, out of {port}. Six days of rain and a cook who cries.', 'Cassary papers, all signed proper. Well. Signed.', 'From {port}. We’d have been quicker, but the engine had feelings.'],
    tu: ['Good morning. {goods}. Here are the papers, in order of importance.', 'The {ship}, from {port}. We do not usually wait. We are waiting.', 'Everything is correct. In Turnmark we find this saves conversation.'],
    as: ['Peace on your desk, Inspector. {goods} from {port}, sweet as the papers.', 'Nine days at sea. My papers have aged better than I have.', 'From {port}. The sun was kinder there. Here are the papers.'],
    qu: ['From Quell. Everything from Quell is in order, by definition.', '{goods}. Don’t ask where they were before Quell; nobody in Quell asks either.', 'Morning. My owner says to be patient. My owner is not at this window.']
  };
  // when asked about a fault: [the reply] by kind; soft faults with a paper have their own good answers
  S.ask = {
    wsum: ['The clerk at {port} adds like a poet.', 'Weights? We weighed them. Somebody wrote them.'], nsum: ['A package is a package. Counting them is a hobby.', 'The mate counted. He also counts the stars, badly.'],
    shipname: ['That’s… a sister ship. Same owner.', 'Ships change names like cats change houses.'], permexp: ['The office was shut when we sailed. A holiday.', 'Valid until… ah. Is that today?'],
    permlate: ['The date? The clerk was in a hurry.', 'We had the permit before we sailed. The date came later.'], officeclosed: ['Velde, Monfaucet, they still stamp, everybody knows that.', 'The office was open; I saw a man in it.'],
    officeforeign: ['It was the nearest office.', 'A stamp is a stamp, surely.'], noharbor: ['There’s a jetty. A sort of jetty.', 'We loaded from barges, on the river.'],
    voyage: ['Good wind.', 'We were very motivated.'], master: ['I’m master this trip. He’s ill.', 'We share it, the masterhood.'],
    crewshort: ['One went ashore. Paper? I don’t have a paper. I have a feeling.', 'He’s below. Asleep. Very asleep.'], crewextra: ['A passenger, sort of. A cousin.', 'He works for food. Is that crew?'],
    crewdup: ['Two of them. Same name. It’s a common name.', 'The mate wrote him twice; he’s very large.'], origincert: ['Loaded there, grown elsewhere. It’s complicated.', 'The certificate is a friend’s.'],
    sanmissing: ['The doctor was at a wedding.', 'Fruit doesn’t need a doctor, it needs a buyer.'], sanexp: ['Ten days, seven days. The apples can’t read.', 'We waited for weather.'],
    sanport: ['The doctor was better in the other port.', 'Same goods, different doctor.'], invmath: ['The clerk was paid by the line, not by the sum.', 'Arithmetic is a foreign language at {port}.'],
    invsum: ['The total is the total.', 'Commercial rounding.'], invqty: ['We sold a few on the way.', 'The invoice is optimistic.'], landed: ['Some went ashore. Receipt? Somewhere.', 'We sold a few on the way, to a man.'],
    invweight: ['Tare, net, gross… I’m a sailor.', 'The crates got heavier in the rain.'], tariff: ['It’s nearly the same thing.', 'That’s what they call it in {port}.'],
    tariffban: ['It’s for gardens. Very big gardens.', 'Sporting goods. For sport.'], regflag: ['We changed flags. It was cheaper.', 'The owner moved.'],
    overload: ['She carries more than she looks.', 'The registry is very old.'], built: ['A typing error. Years ago.', 'She was surveyed in advance.'],
    yard: ['A river yard. A good one.', 'They build them upriver and float them down.'], signature: ['Mr. who? He signed, I saw him.', 'Their handwriting changes, these officials.'],
    signleft: ['He signed it before he left. Then he dated it.', 'They keep signing after they go; habit.'], ink: ['We keep our papers very carefully.', 'The paper sweats in the hold.'],
    sealnum: ['The wire broke, the agent put a new one.', 'Numbers. So many numbers.'], sealport: ['We stopped for water.', 'A small stop. Hardly a stop.'],
    draft: ['She sits low because she’s old.', 'The pilot is new and nervous.'], holdextra: ['That’s… not ours.', 'I’ve never seen those crates before in my life.'],
    embargo: ['We left before the bulletin.', 'A bulletin? At sea we don’t get bulletins.'], transit: ['We’re only passing through. Like everybody.', 'Not for here. For elsewhere. Elsewhere is very welcoming.'],
    quarantine: ['We only stopped for an hour.', 'Fever? We all feel wonderful.'], needdoc: ['Since when?', 'Nobody told Cassary.'],
    visa: ['She lost it. Or it lost her.', 'The office was shut. They’re all shut.'], souls: ['Family. Mine. Mostly.', 'Passengers. Unofficial ones.']
  };
  S.good = { crewshort: 'He left us at {port}, sick as a gull. Here, the discharge paper.', landed: 'We landed part of it at {port}. Here’s the receipt.' };
  S.bye = {
    clear: ['Thank you, Inspector.', 'Much obliged.', 'Merci, Inspector.', 'Good. Finally.'], fine: ['Fined. Wonderful.', 'Put it on the account of the tide.', 'Fair enough.'],
    seal: ['Sealed? We’ll sit here and rot politely.', 'Fine. Seal it. We’ll play cards.'], turn: ['Back out on the tide, then. Thank you so much.', 'I’ll try Carrow. They used to be friendly.'],
    seize: ['You can’t— well. You can.', 'I want to speak to someone. Anyone.']
  };
  S.wait = ['The tide’s turning, Inspector.', 'I’ve aged a year waiting. My first mate has aged two.', 'Is it the ink? I can wait for the ink. I can’t wait for the tide.', 'My crew is asking if you’ve died. I said you were reading. They said that’s worse.', 'The gulls have started reading over your shoulder, Inspector. Even they’re bored.', 'My fish don’t wait.', 'We’ve been on the bar since six.', 'Is there a reason for this, or is it a hobby?'];
  S.phone = ['OUVRARD. Four hulls on the bar and the tide is turning. Stamp something.', 'OUVRARD. The Lark is anchored off the light. The Lark is a patient ship. I am not.', 'OUVRARD. The fish on the Gannet are starting to look at me.', 'OUVRARD. Is your stamp broken? I can send a man with a hammer.'];

  // the help sheet
  S.help = '<p>Ships come in at dawn. Their <b>papers</b> are on the desk; swipe between them, or open two side by side.</p>' +
    '<p>Where two facts disagree, <b>tap one, then the other</b>: a string ties them. Use the <b>Rules</b>, the <b>Gazetteer</b> and the other books as papers too.</p>' +
    '<p><b>Ask</b> the captain about a fault; sometimes there is a paper that settles it. <b>Inspect</b> sends a man into the hold. Both cost time.</p>' +
    '<p>Then <b>stamp</b>: Clear, Fine, Seal the hold, Turn away or Seize. The strongest fault decides. Bulletins can change the rules mid-shift.</p>' +
    '<p>Mistakes come back as notices at the end of the day, with the wages for the ships done right.</p>';

  (typeof module === 'object' && module.exports ? module.exports = S : window.__customsStory = S);
})();
