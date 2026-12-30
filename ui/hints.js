import { readBoard, INSIDE, OUTSIDE, COLOURS } from '../core/board.js';
import { noMarks, read } from '../core/marks.js';
import { BoardView } from './board-view.js';

// Techniques, by name. Each garden lists those its solve needs ("techniques" in levels/index.json).
// The easiest first; every garden lists them in this order. Each one must hold on every garden: they follow from the rules.
export const TECHNIQUES = {
  corner: ['Corners', 'Corner squares are always inside, because the hedge has to turn at every corner post.'],
  partner: ['Partners', 'A guest who has a partner sees nobody else. A guest with only one possible partner left sees that one.'],
  square: ['No 2x2 of one kind', 'The hedge visits every post, so a 2x2 is never all inside or all outside.'],
  edge: ['Looking along the edge', 'Two guests who see each other along the edge are inside. So is a guest on the edge whose only possible partners are along the edge.'],
  four: ['Four guests in a 2x2', 'They pair up with each other, either side by side or one above the other.'],
  rose: ['Around a rose', 'Look for the pairs that could stand around the rose. If only one is possible, those two see each other.'],
  exit: ['The way out', 'The inside is all connected, and every outside square is connected to the edge. Look for squares with only one way out.'],
  cross: ['No crossing', 'The hedge never crosses itself. In a 2x2, if two diagonal squares are inside, the other two are not both outside.'],
  cut: ['Looking right across', 'Two guests who see each other from one edge of the garden to the opposite edge are inside. If they were outside, they would cut the hedge in two.'],
  rim: ['Adjacent edge squares', 'Two squares next to each other along the edge are never both outside. If something also stops them both being inside, one is inside and the other outside.'],
  opposite: ['Same or opposite', 'Two squares can be known to be the same, or opposite, before you know which is inside. Keep track with two draft colours.'],
  ahead: ['A few steps ahead', 'Somewhere you may have to ask what happens if a square is inside, and follow it for a few steps until a rule breaks.'],
};
export const hintsFor = level => Object.keys(TECHNIQUES).filter(k => level.techniques?.includes(k)).map(k => [k, ...TECHNIQUES[k]]);

// The situation each one speaks of, in the game's own drawing: people; ground (# inside, - outside, a b draft colours, . not known); the window [left, top, right, bottom] in squares; pairs;
// `wrong`: the post where a rule is broken, ringed as in play. Hedge stands between ground of two kinds and round what is inside at the edge.
export const PICTURES = {
  corner: { people: ['...', '...', '...'], ground: ['#..', '...', '...'], see: [-.2, -.2, 1.7, 1.4] },
  partner: { people: ['.....', '.ooo.', '.....'], ground: ['.....', '.##-.', '.....'], see: [.9, .88, 4.1, 2.12], pairs: [[1, 1, 2, 1]] },
  square: { people: ['....', '....', '....', '....'], ground: ['....', '.##.', '.##.', '....'], see: [.7, .7, 3.3, 3.3], wrong: [2, 2] },
  edge: { people: ['.o.o.', '.....'], ground: ['.###.', '.....'], see: [.88, -.16, 4.12, 1.2], pairs: [[1, 0, 3, 0]] },
  four: { people: ['....', '.oo.', '.oo.', '....'], ground: ['....', '.##.', '.--.', '....'], see: [.7, .7, 3.3, 3.3], pairs: [[1, 1, 2, 1], [1, 2, 2, 2]] },
  rose: { people: ['.....', '.oro.', '.....'], ground: ['.....', '.....', '.....'], see: [.9, .88, 4.1, 2.12], pairs: [[1, 1, 3, 1]] },
  exit: { people: ['.....', '.....', '.....', '.....', '.....'], ground: ['.....', '.---.', '.-#-.', '..#..', '.....'], see: [.8, .8, 4.2, 4.2] },
  cross: { people: ['....', '....', '....', '....'], ground: ['....', '.#-.', '.-#.', '....'], see: [.7, .7, 3.3, 3.3], wrong: [2, 2] },
  cut: { people: ['.....', 'o...o', '.....'], ground: ['.....', '#####', '.....'], see: [-.2, -.05, 5.2, 3.05], pairs: [[0, 1, 4, 1]] },
  rim: { people: ['....', '....', '....'], ground: ['.--.', '....', '....'], see: [.7, -.3, 3.3, 1.4], wrong: [2, 0] },
  opposite: { people: ['.....', '.oox.', '.....'], ground: ['.....', '.aab.', '.....'], see: [.9, .88, 4.1, 2.12], pairs: [[1, 1, 2, 1]] },
};
const GROUND = { '#': INSIDE, '-': OUTSIDE, a: COLOURS[2], b: COLOURS[3] };
export function picture({ people, ground, see: [l, t, r, b], pairs = [], wrong }) {
  const B = readBoard(people.join('\n')), marks = noMarks(B), at = q => q === B.world ? ' ' : ground.join('')[q], person = (c, r) => B.personAt[B.square(r, c)];
  for (let q = 0; q < B.squares; q++) marks.squares[q] = GROUND[at(q)] ?? 0;
  B.sides.forEach(({ squares: [p, q] }, e) => { const x = at(p), y = at(q); marks.sides[e] = x !== y && x !== '.' && y !== '.' && (x === '#' || y === '#' || x !== ' ' && y !== ' ') ? 1 : 0; });
  for (const [a, b, c, d] of pairs) marks.lines[B.lines.findIndex(l => l.a === person(a, b) && l.b === person(c, d))] = 1;
  const v = new BoardView(B, { still: true }); v.draw({ marks, view: read(B, marks, true), breaches: wrong ? [{ kind: 'post-missed', post: wrong[1] * (B.C + 1) + wrong[0] }] : [], done: false, people: false });
  v.svg.setAttribute('viewBox', [l, t, r - l, b - t].map(n => Math.round(n * 100)).join(' ')); v.svg.style.aspectRatio = `${r - l} / ${b - t}`; return v.svg;
}
// The fold's inside: name, words and picture of each.
export function hints(level) {
  const list = document.createElement('dl');
  for (const [k, name, text] of hintsFor(level)) { const box = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = name; dd.textContent = text; box.append(dt, dd); if (PICTURES[k]) { const f = document.createElement('figure'); f.append(picture(PICTURES[k])); box.append(f); } list.append(box); }
  return list;
}
