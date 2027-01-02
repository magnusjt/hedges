// What the player has marked. Three lists, which the program never alters:
//   sides    hedge, or empty (HEDGE, OPEN)       the garden is finished by the hedge alone
//   lines    1: a couple                         a note
//   squares  one of COLOURS                      a note; nothing follows from it
import { HEDGE, OPEN } from './board.js';

export const noMarks = B => ({ squares: new Int8Array(B.squares), sides: new Int8Array(B.sides.length), lines: new Int8Array(B.lines.length) });
export const copyMarks = m => ({ squares: m.squares.slice(), sides: m.sides.slice(), lines: m.lines.slice() });
export const hedgeOf = marks => [...marks.sides].map(v => v === HEDGE ? 1 : 0);

// Which lines of sight are cut by hedge (-1), and which are free (1): marked as a couple, or marked as empty on every side they cross. The others are 0.
// Nothing is concluded from the hedge: that a post has its two pieces already is for the player to see. Only when the hedge is one closed loop through every post
// is all of it said, and every side without hedge is empty.
export function read(B, marks, finished = closed(B, marks.sides)) {
  const side = marks.sides.map(v => v || (finished ? OPEN : 0));
  const view = B.lines.map((l, i) => l.sides.some(e => side[e] === HEDGE) ? -1 : !finished && marks.lines[i] || l.sides.every(e => side[e] === OPEN) ? 1 : 0);
  if (B.lines.some(l => l.by.length)) stares(B, view, i => !finished && marks.lines[i], finished);
  return { side, view, marks, finished };
}
// A look over open ground is free only when no stare crosses it, and cut when one does. Stares first: only they cut others. Two stares that are both marked and cross each other both stay: a broken rule.
function stares(B, view, marked, finished) {
  const all = B.lines.map((_, i) => i).filter(i => view[i] === 1), doubt = new Set(all.filter(i => B.lines[i].stare && B.lines[i].by.length && !marked(i))); doubt.forEach(i => { view[i] = 0; });
  const settle = () => { for (let more = true; more;) { more = false; for (const i of doubt) { const { by } = B.lines[i], v = by.some(j => view[j] === 1) ? -1 : by.every(j => view[j] === -1) ? 1 : 0; if (v) { view[i] = v; doubt.delete(i); more = true; } } } };
  settle(); if (finished && doubt.size) { const on = choose(B, view, [...doubt]); for (const i of doubt) view[i] = !on || on.has(i) ? 1 : -1; }
  for (const i of all) { const { stare, by } = B.lines[i]; if (!stare && by.length) view[i] = by.some(j => view[j] === 1) ? -1 : marked(i) || by.every(j => view[j] === -1) ? 1 : 0; }
  B.lines.forEach(({ by }, i) => { if (!view[i] && by.some(j => view[j] === 1)) view[i] = -1; });      // ground not settled yet: the stare cuts the look all the same
}
// The garden is finished and several stares could each cut the other: those which leave everybody content.
function choose(B, view, doubt) {
  for (let m = 0; m < 1 << Math.min(doubt.length, 12); m++) {
    const on = new Set(doubt.filter((_, k) => m >> k & 1)), stands = j => view[j] === 1 || on.has(j); if (doubt.some(i => on.has(i) === B.lines[i].by.some(stands))) continue;
    const seen = i => B.lines[i].stare ? stands(i) : view[i] === 1 && !B.lines[i].by.some(stands); if (B.people.every(p => p.lines.filter(seen).length === p.need)) return on;
  }
  return null;
}
// One loop, and every post on it.
function closed(B, sides) {
  const first = B.onPosts[0], all = B.onPosts.length; let post = first, came = -1, n = 0;
  do { const on = B.atPost[post].filter(e => sides[e] === HEDGE); if (on.length !== 2) return false; came = on[0] === came ? on[1] : on[0]; post = B.sides[came].posts.find(p => p !== post); n++; } while (post !== first && n <= all);
  return n === all;
}
