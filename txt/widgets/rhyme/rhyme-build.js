#!/usr/bin/env node
/* Rhyme & Meter — builds rhyme-data.txt (a node tool; the app never loads this file).
 *
 * Usage:
 *   node rhyme-build.js <cmu index.js> <wordlist-english dir> <1grams_english.csv> <1grams_english-fiction.csv> [out]
 *
 * Inputs (download into a scratch folder, not the repo):
 *   - npm pack cmu-pronouncing-dictionary@3.0.0   → package/index.js
 *       The CMU Pronouncing Dictionary, Copyright (C) 1993-2015 Carnegie Mellon University,
 *       BSD 2-clause license (the full text is copied into the data file header).
 *   - npm pack wordlist-english@1.2.1              → package/ (english-words-NN.json, american-words-NN.json)
 *       SCOWL size levels 10–70, Copyright 2000-2016 Kevin Atkinson (permission notice in the header).
 *   - https://github.com/orgtre/google-books-ngram-frequency  ngrams/1grams_english.csv and
 *       ngrams/1grams_english-fiction.csv — the 10,000 most frequent words of the Google Books Ngram
 *       Corpus v3 (books from 2010–2019), CC BY 3.0.
 *
 * Output format: see the header written by header() below.
 */
'use strict';
var fs = require('fs');
var path = require('path');

var args = process.argv.slice(2);
if (args.length < 4) {
  console.error('usage: node rhyme-build.js <cmu index.js> <wordlist-english dir> <1grams_english.csv> <1grams_english-fiction.csv> [out]');
  process.exit(2);
}
var OUT = args[4] || path.join(__dirname, 'rhyme-data.txt');

// ---- phoneme alphabet: one character per phoneme (vowels carry their stress) ----
var CONS = { B: 'b', CH: 'c', D: 'd', DH: 'D', F: 'f', G: 'g', HH: 'h', JH: 'j', K: 'k', L: 'l', M: 'm', N: 'n', NG: 'N',
  P: 'p', R: 'r', S: 's', SH: 'S', T: 't', TH: 'T', V: 'v', W: 'w', Y: 'y', Z: 'z', ZH: 'Z' };
var VOWELS = ['AA', 'AE', 'AH', 'AO', 'AW', 'AY', 'EH', 'ER', 'EY', 'IH', 'IY', 'OW', 'OY', 'UH', 'UW'];
var V1 = 'AQUOWYERJIXGBHF';            // primary stress
var V0 = 'aqu' + 'o1' + '2e3' + '4ix' + '5678';   // unstressed
var V2 = '!$%&*+-./:;<=>^';            // secondary stress
var ENC = {};
Object.keys(CONS).forEach(function (k) { ENC[k] = CONS[k]; });
VOWELS.forEach(function (v, i) { ENC[v + '0'] = V0[i]; ENC[v + '1'] = V1[i]; ENC[v + '2'] = V2[i]; });
(function check() {
  var seen = {};
  Object.keys(ENC).forEach(function (k) {
    var c = ENC[k];
    if (c.length !== 1 || seen[c] || c === ' ' || c === ',') throw new Error('bad phoneme char for ' + k);
    seen[c] = k;
  });
})();

// ---- read the CMU dictionary ----
function readCmu(file) {
  var src = fs.readFileSync(file, 'utf8');
  var map = new Map();
  src.split('\n').forEach(function (line) {
    var m = /^\s*"(.+?)": "(.+?)",?\s*$/.exec(line);
    if (!m) return;
    var w = m[1].replace(/\(\d+\)$/, '');
    var p = m[2].replace(/#.*$/, '').trim();
    if (!/^'?[a-z][a-z']*$/.test(w) || !p) return;
    if (!/^([A-Z]{1,2}[012]? ?)+$/.test(p)) return;
    if (!map.has(w)) map.set(w, []);
    map.get(w).push(p.split(/\s+/));
  });
  return map;
}

// ---- SCOWL levels ----
var LEVELS = [10, 20, 35, 40, 50, 55, 60, 70];
function readScowl(dir) {
  var map = new Map();
  LEVELS.forEach(function (lv) {
    ['english', 'american'].forEach(function (v) {
      var f = path.join(dir, v + '-words-' + lv + '.json');
      JSON.parse(fs.readFileSync(f, 'utf8')).forEach(function (w) {
        if (!/^[A-Za-z][A-Za-z']*$/.test(w)) return;
        var k = w.toLowerCase();
        var e = map.get(k);
        if (!e) { e = { level: lv, lower: false, cap: '' }; map.set(k, e); }
        if (lv < e.level) e.level = lv;
        if (w === k) e.lower = true; else if (!e.cap) e.cap = w;
      });
    });
  });
  return map;
}

// ---- Google Books 1-gram frequencies (per million words) ----
function readNgrams(file, total, into) {
  fs.readFileSync(file, 'utf8').split('\n').slice(1).forEach(function (line) {
    var parts = line.split(',');
    if (parts.length < 2) return;
    var w = parts[0], f = +parts[1];
    if (!/^[A-Za-z][A-Za-z']*$/.test(w) || !(f > 0)) return;
    var k = w.toLowerCase();
    var e = into.get(k);
    if (!e) { e = { pm: 0, lower: false, cap: '', parts: {} }; into.set(k, e); }
    e.parts[file] = (e.parts[file] || 0) + f / total * 1e6;
    e.pm = Math.max(e.pm, e.parts[file]);
    if (w === k) e.lower = true; else if (!e.cap) e.cap = w;
  });
}
var TOTAL_EN = 283795232871, TOTAL_FIC = 73746188539;   // corpus sizes, books 2010-2019 (from the lists' README)

var cmu = readCmu(args[0]);
var scowl = readScowl(args[1]);
var ngram = new Map();
readNgrams(args[2], TOTAL_EN, ngram);
readNgrams(args[3], TOTAL_FIC, ngram);

// ---- helpers on phoneme arrays ----
function isVowel(p) { return /[012]$/.test(p); }
function stressDigits(pr) { return pr.filter(isVowel).map(function (p) { return p.slice(-1); }).join(''); }
// Rhyme part: from the last stressed vowel; unstressed lax vowels fold into one schwa class.
function rhymeKey(pr) {
  var i = pr.length - 1;
  while (i >= 0 && !/[12]$/.test(pr[i])) i--;
  if (i < 0) { i = pr.length - 1; while (i >= 0 && !isVowel(pr[i])) i--; }
  if (i < 0) i = 0;
  return pr.slice(i).map(function (p) {
    if (/^(AH|IH|EH|UH)0$/.test(p)) return '@';
    return p.replace(/[012]$/, '');
  }).join(' ');
}

// ---- choose words and frequency classes ----
function ngramClass(pm) {
  var zipf = Math.log10(pm) + 3;
  return Math.max(0, Math.min(9, Math.floor((7.7 - zipf) * 2)));
}
var entries = [];
var stats = { scowl: 0, ngramOnly: 0, contractions: 0, extra: 0, derivable: 0, prons: 0, droppedVariants: 0 };
cmu.forEach(function (prons, w) {
  if (/'s$|s'$/.test(w) && w !== "'s") return;        // possessives: derived at runtime
  if (/'$/.test(w) && !/in'$|^o'$|^ol'$/.test(w)) return;   // names' possessives ("natchez'"); keep "goin'", "ol'"
  if (/^'[a-z]$/.test(w) && w !== "'n") return;        // "'m", "'s": not words on their own
  var sc = scowl.get(w), ng = ngram.get(w);
  var cls = -1, display = w, src = '';
  if (sc) {
    cls = 10 + LEVELS.indexOf(sc.level);
    if (!sc.lower && sc.cap) display = sc.cap;
    src = 'scowl';
  }
  if (ng) {
    var nc = ngramClass(ng.pm);
    if (!sc) { nc = Math.max(nc, 17); src = 'ngram'; if (!ng.lower && ng.cap) display = ng.cap; }
    cls = cls < 0 ? nc : Math.min(cls, nc);
  }
  if (cls < 0 && w.indexOf("'") >= 0) { cls = 18; src = 'contraction'; }
  if (cls < 0) { cls = 19; src = 'extra'; }   // names and rare words: kept for meter, left out of rhyme lists
  if (cls < 0) return;
  // dedupe variants: keep one per (stress pattern, rhyme part); at most 3
  var keep = [], keys = {};
  prons.forEach(function (pr) {
    var k = stressDigits(pr) + '|' + rhymeKey(pr);
    if (keys[k] || keep.length >= 3) { stats.droppedVariants++; return; }
    keys[k] = 1;
    keep.push(pr);
  });
  entries.push({ key: w, display: display, cls: cls, prons: keep, src: src });
});

// ---- encode ----
function enc(pr) { return pr.map(function (p) { var c = ENC[p]; if (!c) throw new Error('phoneme ' + p); return c; }).join(''); }
function header() {
  var phoneLine = '#P ' + Object.keys(ENC).sort().map(function (k) { return k + '=' + ENC[k]; }).join(' ');
  return [
    '#RHYME-DATA 1',
    '# Pronunciations for the Rhyme & Meter widget of Cade.txt (txt/widgets/rhyme), built by rhyme-build.js.',
    '#',
    '# Sources and licenses:',
    '#  * The CMU Pronouncing Dictionary (cmudict) - Copyright (C) 1993-2015 Carnegie Mellon University.',
    '#    BSD 2-clause license, reproduced in full below. Taken from the npm package',
    '#    cmu-pronouncing-dictionary 3.0.0 (ISC, (c) Zeke Sikelianos). Modified: alternate pronunciations',
    '#    deduplicated, possessives dropped (rebuilt at runtime), phonemes re-encoded one character each.',
    '#  * SCOWL (Spell Checker Oriented Word Lists) size levels 10-70 - Copyright 2000-2016 by Kevin Atkinson,',
    '#    via the npm package wordlist-english 1.2.1 (MIT). Chooses the words and gives the coarse',
    '#    frequency tiers. Permission notice reproduced below.',
    '#  * Google Books Ngram Corpus v3 (20200217), English and English Fiction, books 2010-2019: the',
    '#    10,000 most frequent words of each, from github.com/orgtre/google-books-ngram-frequency,',
    '#    licensed CC BY 3.0 (creativecommons.org/licenses/by/3.0/). Gives the fine frequency classes',
    '#    of the most common words.',
    '#',
    '# Format (UTF-8 text, one entry per line):',
    '#  "#P" line: the phoneme alphabet, ARPAbet phoneme (vowels with stress 0/1/2) = one character.',
    '#  "@N" line: the entries below it have frequency class N (0 = most common ... 18 = rare words;',
    '#  19 = names and rare words kept for counting syllables only).',
    '#  Entry: <c><rest> <pron>[,<pron>...] where <c> is the character code 48 + n for the n leading',
    '#  characters shared with the previous entry of the same section (front coding); the word is the',
    '#  shared part + <rest>. Each pron is one character per phoneme from the #P table.',
    phoneLine,
    '#',
    '# ---- CMU Pronouncing Dictionary license ----',
    '# Copyright (C) 1993-2015 Carnegie Mellon University. All rights reserved.',
    '#',
    '# Redistribution and use in source and binary forms, with or without',
    '# modification, are permitted provided that the following conditions',
    '# are met:',
    '#',
    '# 1. Redistributions of source code must retain the above copyright',
    '#    notice, this list of conditions and the following disclaimer.',
    '#    The contents of this file are deemed to be source code.',
    '#',
    '# 2. Redistributions in binary form must reproduce the above copyright',
    '#    notice, this list of conditions and the following disclaimer in',
    '#    the documentation and/or other materials provided with the',
    '#    distribution.',
    '#',
    '# This work was supported in part by funding from the Defense Advanced',
    '# Research Projects Agency, the Office of Naval Research and the National',
    '# Science Foundation of the United States of America, and by member',
    '# companies of the Carnegie Mellon Sphinx Speech Consortium. We acknowledge',
    '# the contributions of many volunteers to the expansion and improvement of',
    '# this dictionary.',
    '#',
    '# THIS SOFTWARE IS PROVIDED BY CARNEGIE MELLON UNIVERSITY ``AS IS\'\' AND',
    '# ANY EXPRESSED OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO,',
    '# THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR',
    '# PURPOSE ARE DISCLAIMED.  IN NO EVENT SHALL CARNEGIE MELLON UNIVERSITY',
    '# NOR ITS EMPLOYEES BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,',
    '# SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT',
    '# LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,',
    '# DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY',
    '# THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT',
    '# (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE',
    '# OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.',
    '#',
    '# ---- SCOWL permission notice ----',
    '# Copyright 2000-2016 by Kevin Atkinson',
    '#',
    '# Permission to use, copy, modify, distribute and sell these word',
    '# lists, the associated scripts, the output created from the scripts,',
    '# and its documentation for any purpose is hereby granted without fee,',
    '# provided that the above copyright notice appears in all copies and',
    '# that both that copyright notice and this permission notice appear in',
    '# supporting documentation. Kevin Atkinson makes no representations',
    '# about the suitability of this array for any purpose. It is provided',
    '# "as is" without express or implied warranty.',
    '#',
    '# ---- Google Books Ngram frequency lists ----',
    '# Frequency information derived from the Google Books Ngram Corpus (Google Books Ngram',
    '# Viewer datasets, version 3) via the cleaned lists of orgtre/google-books-ngram-frequency,',
    '# licensed under the Creative Commons Attribution 3.0 Unported License. Only frequency',
    '# classes are kept here; no counts or lists are reproduced as published.',
    '#',
  ].join('\n') + '\n';
}

var MAXP = 15;
function serialize(list) {
  var bySec = {}, text = '', counts = {};
  list.forEach(function (e) { (bySec[e.cls] = bySec[e.cls] || []).push(e); });
  Object.keys(bySec).map(Number).sort(function (a, b) { return a - b; }).forEach(function (s) {
    var sec = bySec[s].sort(function (a, b) { return a.display < b.display ? -1 : a.display > b.display ? 1 : 0; });
    counts[s] = sec.length;
    text += '@' + s + '\n';
    var prev = '';
    sec.forEach(function (e) {
      var w = e.display, n = 0;
      while (n < MAXP && n < prev.length && n < w.length - 1 && prev[n] === w[n]) n++;
      text += String.fromCharCode(48 + n) + w.slice(n) + ' ' + e.prons.map(enc).join(',') + '\n';
      prev = w;
    });
  });
  return { text: text, counts: counts };
}
// Extras (class 19) that the widget rebuilds exactly from the other words (suffixes, prefixes,
// compounds) are left out: same stress pattern and rhyme as one of the dictionary's prons.
var Model = require('./rhyme.js');
var coreDict = Model.parseData(header() + serialize(entries.filter(function (e) { return e.cls < 19; })).text);
var kept = entries.filter(function (e) {
  if (e.cls < 19) return true;
  var want = {};
  e.prons.forEach(function (pr) { var c = Model.encode(pr); want[Model.stressOf(c) + '|' + Model.rhymeKey(c)] = 1; });
  var r = Model.lookup(coreDict, e.key);
  if (r.src !== 'guess' && r.prons.some(function (c) { return want[Model.stressOf(c) + '|' + Model.rhymeKey(c)]; })) { stats.derivable++; return false; }
  return true;
});
kept.forEach(function (e) {
  stats[e.src === 'scowl' ? 'scowl' : e.src === 'ngram' ? 'ngramOnly' : e.src === 'extra' ? 'extra' : 'contractions']++;
  stats.prons += e.prons.length;
});
var ser = serialize(kept);
var out = header() + ser.text;
var counts = ser.counts;
fs.writeFileSync(OUT, out);
console.log('wrote', OUT, (Buffer.byteLength(out) / 1024).toFixed(0) + ' KB', kept.length + ' words', JSON.stringify(stats));
console.log('per class', JSON.stringify(counts));
