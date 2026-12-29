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
  const view = B.lines.map((l, i) => l.sides.some(e => side[e] === HEDGE) ? -1 : marks.lines[i] || l.sides.every(e => side[e] === OPEN) ? 1 : 0);
  return { side, view, marks, finished };
}
// One loop, and every post on it.
function closed(B, sides) {
  let post = 0, came = -1, n = 0;
  do { const on = B.atPost[post].filter(e => sides[e] === HEDGE); if (on.length !== 2) return false; came = on[0] === came ? on[1] : on[0]; post = B.sides[came].posts.find(p => p !== post); n++; } while (post && n <= B.posts);
  return n === B.posts;
}
