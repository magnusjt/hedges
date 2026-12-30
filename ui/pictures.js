// Small pictures for the folds beside the garden, in the game's own drawing, and the list they stand in.
import { readBoard, INSIDE, OUTSIDE, COLOURS } from '../core/board.js';
import { noMarks, read } from '../core/marks.js';
import { BoardView } from './board-view.js';

// people; ground (# inside, - outside, a b draft colours, . not known); see: the window [left, top, right, bottom] in squares; pairs [c, r, c, r]; wrong: a post to ring;
// sides: more marks, ['h' above or 'v' left of, c, r, 1 hedge or -1 none]; look: whose view is lit [c, r]; bare: colours only, no hedge.
const GROUND = { '#': INSIDE, '-': OUTSIDE, a: COLOURS[2], b: COLOURS[3] };
export function picture({ people, ground, see: [l, t, r, b], pairs = [], wrong, sides = [], look, bare }) {
  const B = readBoard(people.join('\n')), marks = noMarks(B), at = q => q === B.world ? ' ' : ground.join('')[q], person = (c, r) => B.personAt[B.square(r, c)];
  for (let q = 0; q < B.squares; q++) marks.squares[q] = GROUND[at(q)] ?? 0;
  if (!bare) B.sides.forEach(({ squares: [p, q] }, e) => { const x = at(p), y = at(q); marks.sides[e] = x !== y && x !== '.' && y !== '.' && (x === '#' || y === '#' || x !== ' ' && y !== ' ') ? 1 : 0; });
  for (const [way, c, r, v] of sides) marks.sides[way === 'h' ? B.sideAbove(r, c) : B.sideLeft(r, c)] = v;
  for (const [a, b, c, d] of pairs) marks.lines[B.lines.findIndex(l => l.a === person(a, b) && l.b === person(c, d))] = 1;
  const v = new BoardView(B, { still: true }); v.draw({ marks, view: read(B, marks, true), breaches: wrong ? [{ kind: 'post-missed', post: wrong[1] * (B.C + 1) + wrong[0] }] : [], done: false, people: false });
  if (look) { v.light(person(...look), true); v.g.light.classList.remove('on'); v.g.light.style.opacity = 1; }
  v.svg.setAttribute('viewBox', [l, t, r - l, b - t].map(n => Math.round(n * 100)).join(' ')); v.svg.style.aspectRatio = `${r - l} / ${b - t}`; return v.svg;
}
// [name, text, picture?] one under the other: picture, name, words.
export function items(all) {
  const list = document.createElement('dl'); list.className = 'items';
  for (const [name, text, spec] of all) { const box = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = name; dd.textContent = text; box.append(dt, dd); if (spec) { const f = document.createElement('figure'); f.append(picture(spec)); box.append(f); } list.append(box); }
  return list;
}
