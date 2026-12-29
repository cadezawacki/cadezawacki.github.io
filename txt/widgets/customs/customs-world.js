/* Customs at Dawn — the world: countries, the gazetteer of ports and offices, the specimen book of
 * signatures, the tariff book and the names people and ships are given. Nothing here is a real place.
 * Loaded by customs.js (K.load in the page, require in node). */
(function () {
  'use strict';
  const W = {};

  // Countries: form = the look of their papers, date = how they write a date, cur = their money
  W.countries = {
    od: { name: 'Odrava', long: 'Republic of Odrava', adj: 'Odravan', cur: 'crowns', curSign: 'Kr', date: 'od', crest: 'key', colors: ['#3d5a80', '#f1ede4'] },
    be: { name: 'Belmarre', long: 'Kingdom of Belmarre', adj: 'Belmarran', cur: 'sols', curSign: 'S.', date: 'be', crest: 'heron', colors: ['#a3312b', '#e8c766'] },
    ca: { name: 'Cassary', long: 'Cassary Isles', adj: 'Cassarine', cur: 'pieces', curSign: 'pc', date: 'ca', crest: 'ring', colors: ['#2f7d5b', '#f2d34f'] },
    tu: { name: 'Turnmark', long: 'Turnmark', adj: 'Turnish', cur: 'marks', curSign: 'Mk', date: 'tu', crest: 'tower', colors: ['#24262b', '#e5c12e'] },
    as: { name: 'Aszul', long: 'Sultanate of Aszul', adj: 'Aszuli', cur: 'zuls', curSign: 'Z', date: 'as', crest: 'sun', colors: ['#d9732b', '#1f8a8a'] },
    qu: { name: 'Quell', long: 'Free Port of Quell', adj: 'Quellish', cur: 'gates', curSign: 'G', date: 'qu', crest: 'gate', colors: ['#5d4a8a', '#d8d2e6'] }
  };
  W.flagOrder = ['od', 'be', 'ca', 'tu', 'as', 'qu'];

  // The gazetteer. harbor: false = no sea harbor (a lie when given as a port of loading).
  // days: fewest days of sailing to Kessick. alt: the other bank's name for it. yard: builds ships.
  W.ports = [
    { id: 'kessick', name: 'Kessick', alt: 'Quessic', c: 'od', harbor: true, days: 0 },
    { id: 'hask', name: 'Hask', c: 'od', harbor: true, days: 1, yard: true },
    { id: 'orrin', name: 'Orrin', c: 'od', harbor: true, days: 1, yard: true },
    { id: 'brask', name: 'Brask Head', c: 'od', harbor: true, days: 1 },
    { id: 'tolley', name: 'Tolley', c: 'od', harbor: true, days: 2 },
    { id: 'velde', name: 'Velde', alt: "Vel-d'Arre", c: 'od', harbor: false, days: 1, yard: true },
    { id: 'marrin', name: 'Marrin Sands', c: 'od', harbor: false, days: 1 },
    { id: 'carrow', name: 'Carrow', c: 'be', harbor: true, days: 1, yard: true },
    { id: 'lisane', name: 'Port Lisane', c: 'be', harbor: true, days: 2 },
    { id: 'abrecq', name: 'Abrecq', c: 'be', harbor: true, days: 2 },
    { id: 'darrigue', name: 'Darrigue', c: 'be', harbor: true, days: 3, yard: true },
    { id: 'monfaucet', name: 'Monfaucet', c: 'be', harbor: false, days: 2 },
    { id: 'ombre', name: 'Ombre-les-Puits', c: 'be', harbor: false, days: 2 },
    { id: 'cassary', name: 'Cassary Town', c: 'ca', harbor: true, days: 6, yard: true },
    { id: 'pellam', name: 'Low Pellam', c: 'ca', harbor: true, days: 6 },
    { id: 'haldis', name: 'Haldis Cay', c: 'ca', harbor: false, days: 6 },
    { id: 'skarre', name: 'Skarre', c: 'tu', harbor: true, days: 4, yard: true },
    { id: 'hammervold', name: 'Hammervold', c: 'tu', harbor: true, days: 4 },
    { id: 'tarn', name: 'Tarnby', c: 'tu', harbor: true, days: 5 },
    { id: 'juttfell', name: 'Juttfell', c: 'tu', harbor: false, days: 5 },
    { id: 'zulahar', name: 'Zul Ahar', c: 'as', harbor: true, days: 8, yard: true },
    { id: 'marabeth', name: 'Marabeth', c: 'as', harbor: true, days: 9 },
    { id: 'qesh', name: 'Qesh', c: 'as', harbor: true, days: 9 },
    { id: 'sefra', name: 'Sefra Oasis', c: 'as', harbor: false, days: 9 },
    { id: 'quell', name: 'Quell', c: 'qu', harbor: true, days: 3, yard: true }
  ];

  // Offices that stamp papers: kinds they may stamp, the date they closed (if they did).
  // Dates as [year, month, day]. A bulletin may close more of them during the story.
  W.offices = [
    { id: 'o-hask', name: 'Hask Central Customs', c: 'od', port: 'hask', kinds: ['export', 'origin', 'sanitary', 'visa'] },
    { id: 'o-orrin', name: 'Orrin Harbor Office', c: 'od', port: 'orrin', kinds: ['export', 'sanitary'] },
    { id: 'o-brask', name: 'Brask Head Customs Post', c: 'od', port: 'brask', kinds: ['export', 'origin'] },
    { id: 'o-tolley', name: 'Tolley Revenue Office', c: 'od', port: 'tolley', kinds: ['export', 'origin', 'sanitary'] },
    { id: 'o-velde', name: 'Velde River Post', c: 'od', port: 'velde', kinds: ['export', 'origin'], closed: [1931, 3, 31] },
    { id: 'o-carrow', name: 'Douane de Carrow', c: 'be', port: 'carrow', kinds: ['export', 'origin', 'sanitary', 'visa'] },
    { id: 'o-lisane', name: 'Douane de Port Lisane', c: 'be', port: 'lisane', kinds: ['export', 'origin', 'sanitary'] },
    { id: 'o-abrecq', name: "Bureau d'Abrecq", c: 'be', port: 'abrecq', kinds: ['export', 'sanitary', 'visa'] },
    { id: 'o-darrigue', name: 'Douane de Darrigue', c: 'be', port: 'darrigue', kinds: ['export', 'origin'] },
    { id: 'o-monfaucet', name: 'Bureau de Monfaucet', c: 'be', port: 'monfaucet', kinds: ['export', 'origin'], closed: [1931, 6, 30] },
    { id: 'o-cassary', name: 'Cassary Customs House', c: 'ca', port: 'cassary', kinds: ['export', 'origin', 'sanitary', 'visa'] },
    { id: 'o-pellam', name: 'Low Pellam Wharf Office', c: 'ca', port: 'pellam', kinds: ['export', 'sanitary'] },
    { id: 'o-skarre', name: 'Skarre Tollkontor', c: 'tu', port: 'skarre', kinds: ['export', 'origin', 'sanitary', 'visa'] },
    { id: 'o-hammer', name: 'Hammervold Tollstasjon', c: 'tu', port: 'hammervold', kinds: ['export', 'sanitary'] },
    { id: 'o-tarn', name: 'Tarnby Havnekontor', c: 'tu', port: 'tarn', kinds: ['export', 'origin'] },
    { id: 'o-zul', name: 'Diwan of Zul Ahar', c: 'as', port: 'zulahar', kinds: ['export', 'origin', 'sanitary'] },
    { id: 'o-marabeth', name: 'Marabeth Sea Gate', c: 'as', port: 'marabeth', kinds: ['export', 'sanitary'] },
    { id: 'o-qesh', name: 'Qesh Customs Divan', c: 'as', port: 'qesh', kinds: ['export', 'origin'], closed: [1931, 8, 15] },
    { id: 'o-quell', name: 'Quell Gatehouse', c: 'qu', port: 'quell', kinds: ['export', 'origin', 'sanitary'] }
  ];

  // The specimen book: who may sign for which office, from when to when. deputy: signs in the chief's absence.
  W.officials = [
    { id: 's-dussek', name: 'H. Dussek', office: 'o-hask', from: [1924, 1, 1] },
    { id: 's-vorel', name: 'L. Vorel', office: 'o-hask', from: [1929, 5, 1], deputy: true },
    { id: 's-brandl', name: 'O. Brandl', office: 'o-orrin', from: [1926, 9, 1] },
    { id: 's-habrecht', name: 'E. Habrecht', office: 'o-brask', from: [1921, 3, 1] },
    { id: 's-kroll', name: 'T. Kroll', office: 'o-tolley', from: [1918, 1, 1], until: [1931, 7, 31] },
    { id: 's-mahler', name: 'V. Mahler', office: 'o-tolley', from: [1931, 8, 1] },
    { id: 's-oberin', name: 'J. Oberin', office: 'o-velde', from: [1915, 1, 1], until: [1931, 3, 31] },
    { id: 's-marchet', name: 'G. Marchetaux', office: 'o-carrow', from: [1927, 1, 1] },
    { id: 's-lisle', name: 'C. Lisle', office: 'o-carrow', from: [1930, 2, 1], deputy: true },
    { id: 's-ferrand', name: 'B. Ferrand', office: 'o-lisane', from: [1925, 6, 1] },
    { id: 's-vauq', name: 'A. Vauquelin', office: 'o-abrecq', from: [1928, 4, 1] },
    { id: 's-roussel', name: 'M. Roussel', office: 'o-darrigue', from: [1922, 1, 1], until: [1931, 9, 30] },
    { id: 's-aubry', name: 'P. Aubry', office: 'o-darrigue', from: [1931, 10, 1] },
    { id: 's-tabb', name: 'J. Tabb', office: 'o-cassary', from: [1920, 1, 1] },
    { id: 's-quarrie', name: 'B. Quarrie', office: 'o-pellam', from: [1929, 1, 1] },
    { id: 's-sandvik', name: 'S. Sandvik', office: 'o-skarre', from: [1923, 1, 1] },
    { id: 's-moe', name: 'K. Moe', office: 'o-hammer', from: [1926, 1, 1] },
    { id: 's-ostberg', name: 'T. Ostberg', office: 'o-tarn', from: [1930, 1, 1] },
    { id: 's-zaffet', name: 'N. Zaffet', office: 'o-zul', from: [1919, 1, 1] },
    { id: 's-imbari', name: 'L. Imbari', office: 'o-marabeth', from: [1927, 1, 1] },
    { id: 's-qorrah', name: 'A. Qorrah', office: 'o-qesh', from: [1925, 1, 1], until: [1931, 8, 15] },
    { id: 's-ilse', name: 'R. Gatt', office: 'o-quell', from: [1928, 1, 1] }
  ];
  // Names that sign papers but are in no book (forgers' favorites)
  W.forgers = ['P. Hollin', 'D. Vasse', 'A. Ternant', 'K. Brodd', 'M. Ellery', 'Z. Oumar', 'F. Garrow', 'E. Strick'];

  // The tariff book. cls: A (1%), B (5%), C (12%) duty; per: kg of one package; price: per package in crowns;
  // perish: needs a sanitary certificate; banned: may not land at all. alias: other names it is sold under.
  // from: where it is loaded.
  W.goods = [
    { id: 'cod', code: 'T-11', name: 'Salt cod', alias: ['Stockfish'], cls: 'B', per: 50, price: 9, perish: true, from: ['tu', 'od', 'ca'], pk: 'barrels' },
    { id: 'herring', code: 'T-12', name: 'Herring', alias: ['Silver fish'], cls: 'B', per: 40, price: 5, perish: true, from: ['od', 'tu', 'be'], pk: 'barrels' },
    { id: 'apples', code: 'T-21', name: 'Apples', cls: 'A', per: 20, price: 3, perish: true, from: ['be', 'od'], pk: 'crates' },
    { id: 'pears', code: 'T-22', name: 'Pears', cls: 'A', per: 20, price: 4, perish: true, from: ['be'], pk: 'crates' },
    { id: 'oranges', code: 'T-23', name: 'Oranges', cls: 'B', per: 25, price: 7, perish: true, from: ['as', 'ca'], pk: 'crates' },
    { id: 'figs', code: 'T-24', name: 'Dried figs', alias: ['Sun figs'], cls: 'B', per: 30, price: 8, from: ['as'], pk: 'sacks' },
    { id: 'dates', code: 'T-25', name: 'Dates', cls: 'B', per: 30, price: 9, from: ['as'], pk: 'sacks' },
    { id: 'grain', code: 'T-31', name: 'Rye', alias: ['Winter grain'], cls: 'A', per: 60, price: 4, from: ['od', 'tu', 'be'], pk: 'sacks' },
    { id: 'flour', code: 'T-32', name: 'Flour', cls: 'A', per: 50, price: 5, from: ['od', 'be'], pk: 'sacks' },
    { id: 'oliveoil', code: 'T-41', name: 'Olive oil', cls: 'C', per: 30, price: 22, from: ['as', 'be'], pk: 'tins' },
    { id: 'lampoil', code: 'T-42', name: 'Lamp oil', alias: ['Paraffin'], cls: 'A', per: 30, price: 6, from: ['qu', 'tu', 'ca'], pk: 'tins' },
    { id: 'wine', code: 'T-43', name: 'Wine', cls: 'C', per: 40, price: 30, from: ['be', 'as'], pk: 'casks' },
    { id: 'rum', code: 'T-44', name: 'Rum', alias: ['Cane spirit'], cls: 'C', per: 40, price: 34, from: ['ca'], pk: 'casks' },
    { id: 'tea', code: 'T-51', name: 'Tea', cls: 'C', per: 25, price: 28, from: ['as', 'qu'], pk: 'chests' },
    { id: 'coffee', code: 'T-52', name: 'Coffee', cls: 'C', per: 60, price: 40, from: ['ca', 'as'], pk: 'sacks' },
    { id: 'tobacco', code: 'T-53', name: 'Tobacco', alias: ['Leaf'], cls: 'C', per: 50, price: 45, from: ['ca', 'qu'], pk: 'bales' },
    { id: 'coal', code: 'T-61', name: 'Coal', cls: 'A', per: 100, price: 2, from: ['tu', 'od'], pk: 'sacks' },
    { id: 'timber', code: 'T-62', name: 'Pine timber', alias: ['Deals'], cls: 'A', per: 120, price: 6, from: ['tu', 'od'], pk: 'bundles' },
    { id: 'slate', code: 'T-63', name: 'Roof slate', cls: 'A', per: 80, price: 5, from: ['od', 'be'], pk: 'pallets' },
    { id: 'cement', code: 'T-64', name: 'Cement', cls: 'A', per: 50, price: 3, from: ['tu', 'be'], pk: 'sacks' },
    { id: 'wool', code: 'T-71', name: 'Raw wool', cls: 'B', per: 90, price: 18, from: ['be', 'tu'], pk: 'bales' },
    { id: 'cloth', code: 'T-72', name: 'Cotton cloth', alias: ['Calico'], cls: 'B', per: 40, price: 20, from: ['ca', 'as', 'qu'], pk: 'bolts' },
    { id: 'nails', code: 'T-81', name: 'Iron nails', cls: 'B', per: 50, price: 7, from: ['tu', 'od'], pk: 'kegs' },
    { id: 'sewing', code: 'T-82', name: 'Sewing machines', cls: 'C', per: 35, price: 60, from: ['tu', 'qu'], pk: 'cases' },
    { id: 'bicycles', code: 'T-83', name: 'Bicycles', cls: 'C', per: 25, price: 55, from: ['tu', 'od'], pk: 'crates' },
    { id: 'tools', code: 'T-84', name: 'Farm implements', alias: ['Agricultural implements'], cls: 'A', per: 70, price: 15, from: ['od', 'tu', 'be'], pk: 'crates' },
    { id: 'quinine', code: 'T-91', name: 'Quinine', alias: ['Fever bark'], cls: 'A', per: 10, price: 50, from: ['as', 'qu'], pk: 'cases' },
    { id: 'soap', code: 'T-92', name: 'Soap', cls: 'B', per: 30, price: 6, from: ['be', 'qu'], pk: 'cases' },
    { id: 'paper', code: 'T-93', name: 'Printing paper', cls: 'B', per: 60, price: 12, from: ['od', 'tu'], pk: 'reams' },
    { id: 'type', code: 'T-94', name: 'Printing type', alias: ['Type metal'], cls: 'B', per: 80, price: 30, from: ['od', 'be'], pk: 'cases' },
    { id: 'remains', code: 'T-00', name: 'Human remains', cls: 'A', per: 412, price: 0, from: ['be', 'od'], pk: 'coffin', story: true },
    { id: 'bells', code: 'T-95', name: 'Church fittings', alias: ['Organ parts'], cls: 'A', per: 90, price: 40, from: ['be', 'od'], pk: 'crates' },
    { id: 'saltpeter', code: 'T-X1', name: 'Saltpeter', alias: ['Blue salt', 'Garden salt'], cls: 'X', per: 50, price: 20, banned: true, from: ['qu', 'ca'], pk: 'sacks' },
    { id: 'rifles', code: 'T-X2', name: 'Firearms', alias: ['Sporting goods', 'Long hardware'], cls: 'X', per: 40, price: 90, banned: true, from: ['qu', 'tu'], pk: 'cases' },
    { id: 'poppy', code: 'T-X3', name: 'Poppy gum', alias: ['Black resin', 'Lamp gum'], cls: 'X', per: 10, price: 200, banned: true, from: ['as', 'qu'], pk: 'tins' }
  ];

  // Names. Each country sounds like itself.
  W.names = {
    od: { first: ['Aurel', 'Marta', 'Jonek', 'Ilse', 'Teodor', 'Hanna', 'Vilem', 'Edda', 'Oskar', 'Lida', 'Pavel', 'Greta', 'Emil', 'Dora', 'Matyas', 'Rosa', 'Kaspar', 'Agnes', 'Bruno', 'Zelda'],
      last: ['Kroll', 'Habrecht', 'Dussek', 'Vorel', 'Brandl', 'Marrow', 'Halek', 'Sobotka', 'Trnka', 'Lindqvist', 'Hruby', 'Ostrander', 'Weisz', 'Kalina', 'Podolak', 'Stamm', 'Urban', 'Zeman'] },
    be: { first: ['Tobiah', 'Isaure', 'Amaury', 'Clemence', 'Gaspard', 'Odile', 'Lisandre', 'Benoit', 'Fleur', 'Remy', 'Solange', 'Thibault', 'Margaux', 'Aimery', 'Paule', 'Yvon', 'Ninon', 'Achille'],
      last: ['Brandt', 'Ferrand', 'Lisle', 'Vauquelin', 'Marchetaux', 'Roussel', 'Aubry', 'Desmarais', 'Poitevin', 'Clairac', 'Moncey', 'Laborde', 'Garonne', 'Fauchet', 'Ribaud', 'Sallenave'] },
    ca: { first: ['Corwin', 'Bess', 'Ambrose', 'Kit', 'Jory', 'Hollis', 'Tansy', 'Silas', 'Wren', 'Abel', 'Prue', 'Caleb', 'Dilly', 'Obed', 'Merry'],
      last: ['Fesk', 'Pellam', 'Quarrie', 'Tabb', 'Fennick', 'Lamprey', 'Crabbe', 'Goss', 'Hawke', 'Mabbutt', 'Penhale', 'Trew', 'Yeo'] },
    tu: { first: ['Haldo', 'Sigrun', 'Arvo', 'Tuva', 'Kalle', 'Ragna', 'Eskil', 'Liv', 'Torvald', 'Maja', 'Bjarte', 'Inga', 'Steffen', 'Ylva'],
      last: ['Ruusk', 'Halvorsen', 'Sandvik', 'Moe', 'Ostberg', 'Dahle', 'Rognvik', 'Fjeld', 'Strand', 'Lunde', 'Brekke', 'Tveit'] },
    as: { first: ['Azem', 'Lale', 'Oruz', 'Neshet', 'Farrak', 'Ilyo', 'Samri', 'Debbe', 'Kanaz', 'Mirelle', 'Tamsi', 'Yusa', 'Haddu', 'Zerin'],
      last: ['Qorrah', 'Zaffet', 'Imbari', 'Tessoun', 'Marrakai', 'Oudah', 'Selvane', 'Kebbir', 'Anzari', 'Douaz', 'Halimi'] },
    qu: { first: ['Gatt', 'Ivo', 'Mirka', 'Sabel', 'Teo', 'Rune', 'Anouk', 'Dace', 'Lenka', 'Pirro'],
      last: ['Gatt', 'Vasco', 'Oddleif', 'Moravec', 'Santel', 'Brel', 'Ketterer', 'Ostrova', 'Lusk'] }
  };
  W.ships = {
    od: { a: ['Brave', 'Iron', 'Gray', 'Honest', 'Late', 'Second', 'Little', 'Old', 'Patient', 'Wet'], b: ['Gannet', 'Lantern', 'Teodora', 'Ox', 'Bell', 'Ferret', 'Hask', 'Widow', 'Orrin', 'Thought', 'Kettle', 'Plover'] },
    be: { a: ['La Mouette', "L'Obstinée", 'La Belle', 'La Fidèle', 'L’Aigrette', 'La Petite', 'La Vieille', 'La Sauvage'], b: ['de Carrow', 'de Lisane', "d'Abrecq", 'du Matin', 'Grise', 'Rousse', 'du Lume', 'Dorée'] },
    ca: { a: ['Lucky', 'Sweet', 'Bold', 'Merry', 'Saucy', 'Fair', 'Kind'], b: ['Bess', 'Jory', 'Tern', 'Kitty', 'Pellam', 'Molly', 'Ambrose', 'Prue'] },
    tu: { a: ['Orm', 'Hild', 'Skarv', 'Tunna', 'Isfjord', 'Ravn', 'Kvitt', 'Moa'], b: ['', ' II', ' III', ' av Skarre', ' Tarnby', ' Nord'] },
    as: { a: ['Morning of', 'Pearl of', 'Star of', 'Daughter of', 'Rose of', 'Lamp of'], b: ['Qesh', 'Marabeth', 'Zul Ahar', 'the Gulf', 'the Dunes', 'Sefra'] },
    qu: { a: ['Gatekeeper', 'Quell', 'Free', 'Mercy', 'Shilling', 'Nightjar', 'Halcyon'], b: ['', ' Two', ' of Quell', ' Venture', ' Trader'] }
  };
  // Trading houses that write invoices (their letterheads differ)
  W.firms = {
    od: ['Kroll & Sons, Hask', 'Orrin Mercantile Co.', 'Habrecht Brothers', 'The Tolley Provisioning Co.'],
    be: ['Maison Ferrand Frères', 'Comptoir de Carrow', 'Lisle et Moncey', 'Veuve Desmarais & Cie'],
    ca: ['Fesk & Lamprey Forwarding', 'Pellam Island Traders', 'Goss, Hawke & Trew'],
    tu: ['A/S Skarre Handel', 'Ruusk Rederi', 'Brekke & Dahle'],
    as: ['House of Zaffet', 'Marabeth Gulf Company', 'Imbari Spice Hall'],
    qu: ['Quell Free Exchange', 'Gatt Universal', 'Brel Commission House']
  };
  // Ship types: tons they carry, crew, how they look
  W.types = {
    trawler: { tons: [40, 90], crew: [5, 9], look: 'trawler' },
    schooner: { tons: [60, 180], crew: [5, 10], look: 'schooner' },
    coaster: { tons: [150, 600], crew: [7, 14], look: 'steamer' },
    steamer: { tons: [500, 1800], crew: [12, 26], look: 'steamer' },
    barge: { tons: [80, 300], crew: [3, 5], look: 'barge' },
    ketch: { tons: [30, 90], crew: [3, 6], look: 'schooner' }
  };

  (typeof module === 'object' && module.exports ? module.exports = W : window.__customsWorld = W);
})();
