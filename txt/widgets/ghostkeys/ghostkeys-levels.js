/* Ghost Keys: the levels. Made in a workshop beside the game: every one is solved there, and its par and one stored way through
 * are kept here; the test plays each stored way through the real rules. */
(function () {
  const L = {"chapters":[{"name":"Line Check","time":"11:40 PM","ids":["1-1","1-2","1-3","1-4"]}],"levels":[
  {"id":"1-1","name":"Reel 0413","beats":40,"rooms":[{"label":"0413","tape":"RRDDRWWWWWWWWWWWWWWWWRUURRD","map":["#########","#@..#...#","#.#.#.#$#","#c..a.#.#","#########"]},{"map":["#########","#@......#","#####A###","#$......#","#########"]}],"sol":["","WWWWWWWWWWWWWWWWWRRRRDDLLLL"],"par":[27,10]},
  {"id":"1-2","name":"Second Terminal","beats":30,"rooms":[{"map":["#######","#@....#","#.###.#","#...#a#","#######"]},{"map":["#########","#@..A..$#","#########"]}],"sol":["RRRRDD","WWWWRRRRRR"],"par":[10,12]},
  {"id":"1-3","name":"Hold the Line","beats":30,"rooms":[{"map":["#########","#@.a...$#","#########"]},{"map":["#########","#@......#","#.####A##","#.##....#","#.##.##$#","#########"]}],"sol":["WWWRRRRRR","RRRRRDDRD"],"par":[9,15]},
  {"id":"1-4","name":"Crosswise","beats":30,"rooms":[{"map":["#########","#@..a...#","#.#####B#","#.....#$#","#########"]},{"map":["#########","#@.A.b..#","#######$#","#########"]}],"sol":["RRRRRRDWD","WWRRRRRRD"],"par":[9,15]}],"night":[]};
  (typeof module === 'object' && module.exports ? module.exports = L : window.__ghostkeysLevels = L);
})();
