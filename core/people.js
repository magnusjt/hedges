// What the people in the garden notice of the hedge that stands and the couples that are marked. Never read from an answer.
import { HEDGE, OPEN } from './board.js';

// waits   has not turned to anybody            sees    has turned to one, who has not turned back
// found   two guests turned to each other      two     sees two people or more for certain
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
export function moods(B, f, { broken = true } = {}) {
  const to = B.people.map((_, i) => turned(B, f, i));
  return B.people.map(({ kind, lines }, i) => {
    const sure = lines.filter(l => f.view[l] === 1), left = uncut(B, f, i).length;
    if (kind === 'x') return sure.length ? broken ? { mood: 'hides', to: sure } : { mood: 'waits', to: [] } : { mood: left || !lines.length && !f.finished ? 'waits' : 'peace', to: [] };
    if (sure.length > 1) return broken ? { mood: 'two', to: sure } : { mood: 'waits', to: [] };
    if (!left) return { mood: broken ? 'nobody' : 'waits', to: [] };
    const l = to[i]; if (l < 0) return { mood: 'waits', to: [] };
    const { a, b } = B.lines[l]; return { mood: to[a === i ? b : a] === l ? 'found' : 'sees', to: [l] };
  });
}

// How far somebody sees now, in the four directions: until hedge, a person or the edge. `far` sides are crossed, the first `sure` of them known to be empty:
// marked so, or on the way to one marked as seen, or to the one whom this person has turned to.
export function looks(B, f, i) {
  const { r, c } = B.people[i], to = turned(B, f, i);
  return [[-1, 0], [0, 1], [1, 0], [0, -1]].map(([dr, dc]) => {
    const free = f.finished || B.people[i].lines.some(l => { const o = B.people[B.lines[l].a === i ? B.lines[l].b : B.lines[l].a]; return (l === to || f.marks.lines[l]) && Math.sign(o.r - r) === dr && Math.sign(o.c - c) === dc; });
    let far = 0, sure = 0, y = r, x = c;
    for (;;) {
      const e = dr ? B.sideAbove(dr > 0 ? y + 1 : y, x) : B.sideLeft(y, dc > 0 ? x + 1 : x), stop = (end, person = -1) => ({ dir: [dc, dr], far, sure, end, person });
      if (f.side[e] === HEDGE) return stop('hedge');
      if (y + dr < 0 || x + dc < 0 || y + dr >= B.R || x + dc >= B.C) return stop('edge');
      if ((free || f.marks.sides[e] === OPEN) && sure === far) sure++;
      far++; y += dr; x += dc;
      const p = B.personAt[B.square(y, x)]; if (p >= 0) return stop('person', p);
    }
  });
}
