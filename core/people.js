// What the people in the garden notice of the hedge that stands and the couples that are marked. Never read from an answer.
import { HEDGE, OPEN } from './board.js';

// waits   has not turned to anybody            sees    has turned to one, who has not turned back
// found   two guests turned to each other      two     sees two people or more for certain
// met     a guest with a number and those already turned to each other      (nobody: also when too few are left to see)
// nobody  every line is cut                    hides   a loner who is seen for certain
// peace   a loner with every line cut (one who had none from the start waits for the finish)
// Two, nobody and hides are broken rules; whoever has these switched off gets people who keep still about them.
// A guest turns only by what is settled for that guest: marked as seeing somebody, or every other view cut by hedge and this one free for certain.
// Any earlier, or because of how things stand at the other end, would be a thought taken from the player.
const uncut = (B, f, i) => B.people[i].lines.filter(l => f.view[l] !== -1);
function turned(B, f, i) {
  if (B.people[i].kind === 'x') return -1;
  const left = uncut(B, f, i), marked = left.filter(l => f.marks.lines[l]);
  return marked.length === 1 ? marked[0] : left.length === 1 && f.view[left[0]] === 1 ? left[0] : -1;
}
// Whom somebody has turned to. A guest with a number may have several: those marked, and all who are left once they are no more than the number.
function settled(B, f, i) {
  const { need } = B.people[i]; if (need < 2) { const l = turned(B, f, i); return l < 0 ? [] : [l]; }
  const left = uncut(B, f, i); return left.filter(l => f.marks.lines[l] || left.length === need && f.view[l] === 1);
}
export function moods(B, f, { broken = true } = {}) {
  const to = B.people.map((_, i) => settled(B, f, i)), other = (l, i) => B.lines[l].a === i ? B.lines[l].b : B.lines[l].a;
  return B.people.map(({ kind, need, lines }, i) => {
    const sure = lines.filter(l => f.view[l] === 1), left = uncut(B, f, i).length;
    if (kind === 'x') return sure.length ? broken ? { mood: 'hides', to: sure } : { mood: 'waits', to: [] } : { mood: left || !lines.length && !f.finished ? 'waits' : 'peace', to: [] };
    if (sure.length > need) return broken ? { mood: 'two', to: sure } : { mood: 'waits', to: [] };
    if (left < need) return { mood: broken ? 'nobody' : 'waits', to: [] };
    const met = to[i].filter(l => to[other(l, i)].includes(l)); if (need > 1) return { mood: met.length ? 'met' : 'waits', to: met };
    return !to[i].length ? { mood: 'waits', to: [] } : { mood: met.length ? 'found' : 'sees', to: to[i] };
  });
}

const overSquare = (B, { a, b, flat }, r, c) => { const p = B.people[a], q = B.people[b]; return flat ? r === p.r && c > p.c && c < q.c : c === p.c && r > p.r && r < q.r; };
// How far somebody sees now, in the four directions: until hedge, a person, a stare or the edge. `far` sides are crossed, the first `sure` of them known to be empty:
// marked so, or on the way to one marked as seen, or to the one whom this person has turned to.
export function looks(B, f, i) {
  const { r, c } = B.people[i], to = settled(B, f, i);
  return [[-1, 0], [0, 1], [1, 0], [0, -1]].map(([dr, dc]) => {
    const free = f.finished || B.people[i].lines.some(l => { const o = B.people[B.lines[l].a === i ? B.lines[l].b : B.lines[l].a]; return (to.includes(l) || f.marks.lines[l]) && Math.sign(o.r - r) === dr && Math.sign(o.c - c) === dc; });
    let far = 0, sure = 0, y = r, x = c;
    for (;;) {
      const e = dr ? B.sideAbove(dr > 0 ? y + 1 : y, x) : B.sideLeft(y, dc > 0 ? x + 1 : x), stop = (end, person = -1) => ({ dir: [dc, dr], far, sure, end, person });
      if (f.side[e] === HEDGE) return stop('hedge');
      if (y + dr < 0 || x + dc < 0 || y + dr >= B.R || x + dc >= B.C) return stop('edge');
      if ((free || f.marks.sides[e] === OPEN) && sure === far) sure++;
      far++; y += dr; x += dc;
      const p = B.personAt[B.square(y, x)]; if (p >= 0) return stop('person', p);
      if (B.lines.some((l, j) => l.stare && f.view[j] === 1 && l.flat !== !dr && overSquare(B, l, y, x))) return stop('stare');
    }
  });
}
