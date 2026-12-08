/* Rail Yard levels — original designs for Cade.txt (loaded on demand by railyard.js).
 * Rows: two characters per cell (see parseLevel in railyard.js); pieces marked
 * '*' are the reference solution, removed when the level is played and checked
 * by railyard.test.js. alt: another solution that also meets the bonus goal. */
(function (root) {
  'use strict';
  var D = {
    chapters: [
      { id: 'a', name: 'Groundwork', blurb: 'Straights, curves and crossings.' },
      { id: 'b', name: 'Points', blurb: 'Points send trains straight, then round the curve, in turn.' },
      { id: 'c', name: 'Paint Shed', blurb: 'Sheds repaint every train that rolls through.' },
      { id: 'd', name: 'Signals', blurb: 'A signal holds its train until the line ahead is clear.' },
      { id: 'e', name: 'Platforms', blurb: 'Platforms keep each train a while: one at a time.' }
    ],
    levels: [
      // ---------------- Groundwork ----------------
      { id: 'a1', name: 'First Run', allow: '', budget: 5, par: 3, bonus: 'fast:4',
        tip: 'Drag from the tunnel to the station to lay track, then press Run.',
        sched: ['b'], rows: [
          '.. .. .. .. ..',
          '>0 -* -* -* @b',
          '.. .. .. .. ..'] },
      { id: 'a2', name: 'Corners', allow: '', budget: 9, par: 8, bonus: 'fast:11',
        tip: 'Drag round a corner and the track bends with you. Tap a piece to turn it.',
        sched: ['b.b'], rows: [
          '>0 -* -* 7* #. ..',
          '#t .. .. |* .. ..',
          '.. #. .. L* -* 7*',
          '.. .. .. .. #. |*',
          '#. .. .. .. .. @b'] },
      { id: 'a3', name: 'Two Lines', allow: '', budget: 12, par: 11, bonus: 'fast:7',
        tip: 'Every train must reach the station of its own color and shape.',
        sched: ['b', 'g'], rows: [
          '>0 -* -* 7* #. ..',
          '.. .. #. L* -* @b',
          '#t .. .. .. .. ..',
          '>1 -* -* -* -* @g'] },
      { id: 'a4', name: 'Back Door', allow: '', budget: 8, par: 7, bonus: 'fast:8',
        tip: 'Stations take trains from any side.',
        sched: ['g'], rows: [
          '.. .. .. #. .. ..',
          '.. @g #. >0 7* ..',
          '.. |* #. r* J* ..',
          '.. L* -* J* #t ..'] },
      { id: 'a5', name: 'Crossing', allow: 'x', budget: 6, par: 5, bonus: 'fast:5',
        tip: 'Draw straight over a straight to make a crossing.',
        sched: ['b', '.g'], rows: [
          '.. .. v1 .. ..',
          '.. .. |* .. ..',
          '>0 -* +* -* @b',
          '.. .. |* .. ..',
          '.. .. @g .. ..'] },
      { id: 'a6', name: 'Close Call', allow: 'x', budget: 9, par: 8, bonus: 'fast:6',
        tip: 'Two trains on a crossing at the same tick collide. Take one the long way.',
        sched: ['b', 'g'], rows: [
          '.. .. v1 .. .. ..',
          '.. r* J* .. .. ..',
          '>0 +* -* -* -* @b',
          '.. L* 7* .. .. ..',
          '.. .. @g .. .. ..'] },
      { id: 'a7', name: 'Old Line', allow: 'x', budget: 7, par: 6, bonus: 'nocross',
        tip: 'Gray track is locked: build onto it, but it can’t be changed.',
        sched: ['g', '.b'], rows: [
          '>0 -* 7* .. .. .. ..',
          '.. #. |* .. #. .. ..',
          '>1 -. +. -. -. -. @b',
          '.. .. L* -* 7* #. ..',
          '.. .. .. .. @g .. ..'] },
      { id: 'a8', name: 'Rush Hour', allow: 'x', budget: 11, par: 10, bonus: 'fast:10',
        tip: 'Trains follow each other safely. Watch the crossing.',
        sched: ['b.b.b', 'g'], rows: [
          '.. .. .. v1 .. .. ..',
          '.. .. .. |* .. .. ..',
          '>0 -* -* +* -* -* @b',
          '.. .. .. |* .. .. ..',
          '.. .. .. |* .. .. ..',
          '.. .. .. @g .. .. ..'] },
      { id: 'a9', name: 'Crossroads', allow: 'x', budget: 14, par: 12, bonus: 'nocross',
        tip: 'Count ticks: a train covers one square per tick.',
        sched: ['b', 'g', 'r'], rows: [
          '.. .. v1 .. v2 .. ..',
          '.. .. |* .. |* .. ..',
          '>0 -* +* -* +* -* @b',
          '.. .. |* .. |* .. ..',
          '.. .. @r .. @g .. ..'] },
      { id: 'a10', name: 'Long Haul', allow: 'x', budget: 16, par: 15, bonus: 'fast:16',
        tip: 'Short on track: find the shortest way through.',
        sched: ['t'], rows: [
          '>0 -* 7* #. .. .. ..',
          '#. #. |* #. .. #t ..',
          '.. .. L* -* -* 7* ..',
          '.. #. #. #. #. |* ..',
          '.. r* -* -* -* J* ..',
          '.. |* #. #. #. #. #.',
          '.. L* -* -* -* -* @t'] },
      // ---------------- Points ----------------
      { id: 'b1', name: 'Fork', allow: 'p', budget: 6, par: 5, bonus: 'fast:7',
        tip: 'Draw a branch off your track to make points. The first train goes straight, the next takes the curve, and so on.',
        sched: ['bg'], rows: [
          '.. .. .. .. .. ..',
          '>0 -* -* W* -* @b',
          '.. .. .. |* .. ..',
          '.. .. .. @g .. ..'] },
      { id: 'b2', name: 'Straight First', allow: 'p', budget: 8, par: 7, bonus: 'fast:9',
        tip: 'Points always start straight. Tap points to turn them.',
        sched: ['g.b'], rows: [
          '.. .. .. .. .. ..',
          '>0 7* .. .. .. @b',
          '.. n* -* -* -* J*',
          '.. L* @g .. .. ..'] },
      { id: 'b3', name: 'Merge', allow: 'p', budget: 11, par: 10, bonus: 'fast:8',
        tip: 'Trains coming in on a branch always leave by the stem.',
        sched: ['b', '.b'], rows: [
          '>0 -* -* 7* .. #.',
          '.. .. .. |* .. #.',
          '.. r* -* E* -* @b',
          '.. |* .. .. .. #.',
          '>1 J* .. .. .. #.'] }
    ]
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = D;
  if (typeof window !== 'undefined') window.__RailyardLevels = D;
})(this);
