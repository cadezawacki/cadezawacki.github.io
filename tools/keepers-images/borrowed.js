/* The pictures a story shows of another's (BORROWED.txt), for the lists beside this:
 *   { 'knell/people/dorcas': 'vigil/people/dorcas', … }
 * They are painted already, or asked for, under the other name, so the lists leave them out. One that only
 * stands in for a painting of its own is in DRAWN.txt as well: that one stays on the list (paid()). */
'use strict';
var fs = require('fs'), path = require('path');
function lines(f) { f = path.join(__dirname, f); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(function (l) { return l && l[0] !== '#'; }) : []; }
var all = {}, stand = {};
lines('BORROWED.txt').forEach(function (l) { var m = /^([a-z]+\/[a-z]+\/[a-z0-9_-]+) = ([a-z]+\/[a-z]+\/[a-z0-9_-]+)(?: when .+)?$/.exec(l); if (m) all[m[1]] = m[2]; });
lines('DRAWN.txt').forEach(function (l) { stand[l.split(' ')[0]] = 1; });
module.exports = {
  all: all,
  // is there nothing left to paint under this name?
  paid: function (key) { return !!all[key] && !stand[key]; }
};
