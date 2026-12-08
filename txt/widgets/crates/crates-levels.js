/* Crate Pusher levels — 60 original puzzles in five chapters, made for Cade.txt.
 * The first six were drawn by hand to teach the basics; the rest come from our own
 * generator (random rooms, then crates pulled back out of the docks to find the
 * start that needs the most pushes) and were picked by hand for variety and a
 * steady climb. Every level is checked by the solver in crates.test.js.
 * par = [fewest pushes, fewest moves among those]. Public domain (CC0).
 * Map: # wall, space floor, . dock, $ crate, * crate on a dock, @ player, + player on a dock; | ends a row. */
(function (root) {
  'use strict';
  var DATA = {
    chapters: [
      {id:"a",name:"Loading Dock",blurb:"first pushes"},
      {id:"b",name:"Stockroom",blurb:"two and three crates"},
      {id:"c",name:"Cold Storage",blurb:"tighter aisles"},
      {id:"d",name:"Freight Yard",blurb:"four and five crates"},
      {id:"e",name:"Night Shift",blurb:"the big jobs"}
    ],
    levels: [
      // Loading Dock
      {id:"a1",name:"First Push",map:"########|#@ $  .#|########",par:[3,4],tip:"Walk into a crate to push it. Get it onto the dock (x)."},
      {id:"a2",name:"Around the Back",map:"#######|#.    #|#  $  #|#@    #|#######",par:[3,7],tip:"You can push but never pull: walk around a crate to push it another way."},
      {id:"a3",name:"Off the Wall",map:"########|#      #|# $ #. #|#      #|#  @   #|########",par:[5,13],tip:"A crate in a corner, or against a wall with no dock along it, is stuck for good. Z undoes a move."},
      {id:"a4",name:"Single File",map:"#########|#..   $ #|##### $ #|    #  @#|    #####",par:[10,20],tip:"In a corridor a crate only goes straight. Send the first one all the way in."},
      {id:"a5",name:"Step Aside",map:"#######|#     #|#     #|#.$   #|###*###|  #@#|  ###",par:[5,8],tip:"Sometimes a crate has to step aside, even off its dock. Park it, then bring it back."},
      {id:"a6",name:"Corner Docks",map:"########|#      #|# $  $ #|#  ##  #|#. @  .#|########",par:[6,21],tip:"A dock in a corner is fine: a crate there is home."},
      {id:"a7",name:"Pallet Jack",map:"#######|# @#  #|# .$$ #|#  #  #|#.    #|#######",par:[6,19],tip:"Stuck? H (or the bulb) shows the next push."},
      {id:"a8",name:"Side Door",map:" ######| #.$. #| # #  #|## ## #|#   $@#|#    ##|######",par:[6,23],tip:"Tap a crate, then one of its marked squares, to push it there."},
      {id:"a9",name:"Two Bays",map:"######|# @  #|# # .#|# #  #|# $$ #|#  . #|######",par:[7,28]},
      {id:"a10",name:"Narrow Aisle",map:"######|# $ .#|# $  ##|# # @ #|# .   #|#######",par:[6,16]},
      {id:"a11",name:"Clipboard",map:"####|#. #|#  ###|#  $@#|# #  #|#$#  #|#.   #|######",par:[9,25]},
      {id:"a12",name:"Coffee Break",map:"######|#.@  #|# $  #|# $#.#|#    #|######",par:[6,15]},
      // Stockroom
      {id:"b1",name:"Stock Check",map:"   ####|   #@.#|####$ #|#.  $ #|# . $ #|#######",par:[9,24]},
      {id:"b2",name:"Back Room",map:"######|#    #|#  . ###|###$$  #|  #@ . #|  ######",par:[7,29]},
      {id:"b3",name:"Shelf Life",map:" #####|## @ #|# $ .#|#  ###|# $  #|##.  #| #   #| #####",par:[9,24]},
      {id:"b4",name:"Overflow",map:"#######|#     #|# $# $#|#   # #|# . $ #|# +  .#|#######",par:[8,20]},
      {id:"b5",name:"Bin Ends",map:"#######|#    .#|# $   ##|# $# @.#|#      #|########",par:[10,27]},
      {id:"b6",name:"Inventory",map:"#######|#    +#|#.$# .#|#$$   #|#     #|#######",par:[11,36]},
      {id:"b7",name:"Mezzanine",map:"  ####|### @###|# . $$.#|#.  $  #|####   #|   #####",par:[10,26]},
      {id:"b8",name:"Tight Squeeze",map:"    #####|    #.  #|    #  .#|    #@$$#|######  #|# $ .#  #|#       #|#########",par:[10,32]},
      {id:"b9",name:"Restock",map:"########|#   # .#|# # # $#|#  .@ .#|# $$# ##|###   #|  #####",par:[9,34]},
      {id:"b10",name:"Price Tags",map:"#########|#  #    #|#.  $#. #|#  $ .  #|# @# $  #|#####   #|    #####",par:[12,30]},
      {id:"b11",name:"Dead Stock",map:"#######|# . $ #|# $$@ #|# # # #|#    .#|#    .#|#######",par:[12,24]},
      {id:"b12",name:"Stocktake",map:"####|#  ####|#  #  #|#. #  #|#   $+#|# $#  #|#  #  #|#######",par:[16,41]},
      // Cold Storage
      {id:"c1",name:"Cold Snap",map:" #####| #.  ###|##@#  .#|#  .#$ #|#  $  $#|#  #   #|########",par:[16,52]},
      {id:"c2",name:"Freezer Door",map:"    ####|#####  #|#  ## .#|# $#   #|#@$  $ ##|### .#  #|  #  .  #|  #######",par:[14,47]},
      {id:"c3",name:"Frost Line",map:"#########|# .     #|#..   $ #|#   ##$ #|###   $ #|  #  #@ #|  #######",par:[17,36]},
      {id:"c4",name:"Ice Aisle",map:"#########|#       #|#   @##.#|#.$#    #|#  ##$$ #|#.$##  ##|#  ## .#|########",par:[16,64]},
      {id:"c5",name:"Chill Out",map:"########|#.$    #|# ##$  #|#+.$   #|#   #  #|#####  #|    ####",par:[18,39]},
      {id:"c6",name:"Walk-in",map:"######|#  . ##|# .#$ #|#  #+ #|#   $##|#  $  #|#  #  #|#     #|#######",par:[15,50]},
      {id:"c7",name:"Thaw",map:"########|#     .##|#    #  #|# #  #  #|#  ##   #|# $ $ . #|##$ #  .#| #@ #####| ####",par:[17,57]},
      {id:"c8",name:"Snowdrift",map:"#######|#  #  #|#   $.#|##.$$ ###|# .   $ #|# .###@ #|#### ####",par:[14,36]},
      {id:"c9",name:"Cold Chain",map:" ########| #  . @ #|##    . #|#  .### #|#     $ #|### $#$ #|  #     #|  #######",par:[19,58]},
      {id:"c10",name:"Permafrost",map:" ####|##  #|#@$.####|# $#   #|# $    #|###  $##|  # .  #|  #. . #|  ######",par:[16,40]},
      {id:"c11",name:"Icebox",map:"     ####|######. #|# .$ #  #|#       #|##$# .  #|# $   . #|# $ ##  #|# @###  #|#### ####",par:[21,65]},
      {id:"c12",name:"Deep Freeze",map:"#####|#   ###|#   . #|#     ###|## $##  #|#    $ +#|#  #$.  #|#  #  ###|#######",par:[24,57]},
      // Freight Yard
      {id:"d1",name:"Railhead",map:"########|#      #|# $ $# #|#..  $ #|#.#### #|# ####$#|# $@ ..#|########",par:[20,59]},
      {id:"d2",name:"Gantry",map:"######|# .  ####|# $  #  #|##    $ #| ##.$$# #|  ## ..@#|   ######",par:[13,34]},
      {id:"d3",name:"Container Row",map:" #######| #  .. #|##$#   #|#  $ #@#|#  $   #|# $.  .#|########",par:[16,43]},
      {id:"d4",name:"Flatbed",map:"######|#  . ###|# $. $ #|# #$##@#|#   .$ #|# ##  ##|#.. $ #|#######",par:[20,45]},
      {id:"d5",name:"Switch Yard",map:"#########|#.      #|# $$@#  #|# $  . .#|# # #   #|# #    ##|#$  . ##|#   ###|#####",par:[19,47]},
      {id:"d6",name:"Bill of Lading",map:" ########| #  .   #|##$$# $@#|#.. # . #|#.  $$###|#     #|#######",par:[16,47]},
      {id:"d7",name:"Crane Shadow",map:" ######| #  $.#| #.   #|## $  ##|# $#$  #|# @#. .#|#  #####|####",par:[23,53]},
      {id:"d8",name:"Manifest",map:"#########|# .   $ #|#@#$##  #|# $.    #|##    . #| #$  #  #| #    . #| ##  #  #|  #######",par:[19,53]},
      {id:"d9",name:"Shunt",map:" ######| #   .##| #     #|##  #  #|#..  $ #|#   $# #|#  . # #|#  #$$ #|#  @ ###|######",par:[23,90]},
      {id:"d10",name:"Signal Box",map:"#########|#    #  #|# $ $$$ #|# ##@.  #|# $ ..###|#     #|###. .#|  ##  #|   ####",par:[20,70]},
      {id:"d11",name:"Turntable",map:"##########|# $    . #|#.@   $$ #|#   ###  #|# .  # $ #|# #. #  ##|#       #|#########",par:[30,69]},
      {id:"d12",name:"Heavy Load",map:"##########|#    #   #|#.## #   #|#   $   ##|#   #.   #|# # #.@ .#|# $$###  #|##   $   #| #  #    #| #########",par:[35,99]},
      // Night Shift
      {id:"e1",name:"Graveyard Shift",map:"  ####|  #  #|###  ###|# $ $  #|#.  $..#|# # #  #|# $$.  #|##    +#| #######",par:[24,69]},
      {id:"e2",name:"Lights Out",map:"##########|#.  # $. #|#$# $   .#|#@$.  ## #|##  ##   #| #     .##| #   $$ #| #.   ###| ######",par:[23,89]},
      {id:"e3",name:"Night Watch",map:"#########|#     . #|# #.##  #|# @  .  #|# $ $ $ #|###.$##$#|  #    .#|  #######",par:[22,74]},
      {id:"e4",name:"Lantern",map:"   #####|####   #|#. #   #|#   .  #|#  # ..#|#$$  ###|#  #$$ #|#    $+#|########",par:[30,85]},
      {id:"e5",name:"Midnight Run",map:" ########|##      #|#  $.   #|#$ #.$. #|#.##$ ###|# ..$$#|#    @#|#######",par:[26,70]},
      {id:"e6",name:"Owl Hours",map:"#######|# $ . #|#@$   #|##$#  #|# $ $#####|# # .#.  #|#  .  .  #|#   ###  #|##### ####",par:[38,109]},
      {id:"e7",name:"Last Truck",map:" ##########| #    .   #| #..$ $## #|##$$ #    #|# $@#     #|# .$ . ##.#|###       #|  #########",par:[26,89]},
      {id:"e8",name:"Insomnia",map:" #######| #  #  #| #  #$ #| #$ #  #|## $.  ###|# $   # .#|#@.#$ # .#|### .    #|  #  #   #|  ########",par:[38,110]},
      {id:"e9",name:"Moonlit Bay",map:"######|#.@$ ##|# ##..###|# $  $  #|###$$   #|###  ## #|#  $    #|#... ####|######",par:[27,76]},
      {id:"e10",name:"Small Hours",map:"#########|#   # $.#|# # .   #|#   .$###|#  .   ####|# .# $$ $ #|#      .$@#|###########",par:[27,63]},
      {id:"e11",name:"Dawn Patrol",map:"   #####|#### . ###|#  $     #|#   . #  #|##$      #|#. $#  .##|#   ## .##|#$$###   #|#@ # #   #|#### #####",par:[32,84]},
      {id:"e12",name:"Closing Time",map:" ##########| #   .  $ #| #  $#### #|##  $  .  #|#. # . $# #|#$ # #$ #.#|#  #    . #|####  #  @#|   ########",par:[28,101]}
    ]
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = DATA;
  if (root) root.__CratesLevels = DATA;
})(typeof window !== 'undefined' ? window : null);
