/* A description cut into its sentences, for the lists (list.js, world.js, fixtures.js). "Mrs. Dray" and "M. V." are
 * names, and "No. 61" is a number: none of them ends anything. What somebody says is not what a thing looks like. */
'use strict';
var SHORT = /(?:^|[\s(“‘—-])(?:Mr|Mrs|Ms|Dr|St|Prof|Capt|Col|Lt|Sgt|Rev|Esq|Messrs|Mme|Mlle|Nos?|vol|cf|[A-Z](?:\.\s?[A-Z])*)\.$/;
module.exports = function (t) {
  t = String(t).replace(/\{@[a-z0-9_]+\}“[^”]*”(?:,? [a-z][^.“”]*\.)?\s*/g, '');
  var out = [], open = false;
  (t.match(/[^.!?]+[.!?]+["”’]?/g) || [t]).forEach(function (x) {
    if (open || (out.length && /^(\S|\s+[a-z])/.test(x))) out[out.length - 1] += x; else out.push(x);
    open = SHORT.test(out[out.length - 1]);
  });
  return out.map(function (x) { return x.trim(); }).filter(Boolean);
};
