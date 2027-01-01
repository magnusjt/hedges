import { items } from './pictures.js';

// Techniques, by name. Each garden lists those its solve needs ("techniques" in levels/index.json).
// The easiest first; every garden lists them in this order. Each one must hold on every garden: they follow from the rules.
export const TECHNIQUES = {
  corner: ['Corners', 'Corner squares are always inside, because the hedge has to turn at every corner post.'],
  partner: ['Partners', 'A guest who has a partner sees nobody else. A guest with only one possible partner left sees that one.'],
  number: ['Guests with a number', 'Once a 2 sees two guests, every other view is blocked. When only two possible views are left, both are open. The same goes for a 3 and three.'],
  numedge: ['Numbers along the edge', 'A guest with a number on the edge is always inside. From outside they could only see straight into the garden, and that is one guest at most.'],
  square: ['No 2x2 of one kind', 'The hedge visits every post, so a 2x2 is never all inside or all outside.'],
  edge: ['Looking along the edge', 'Two guests who see each other along the edge are inside. So is a guest on the edge whose only possible partners are along the edge.'],
  four: ['Four guests in a 2x2', 'They pair up with each other, either side by side or one above the other.'],
  fournum: ['A 2x2 with one number', 'If exactly one of four guests in a 2x2 has a number, the two guests next to the number each see someone inside the 2x2, so they see nobody outside it.'],
  rose: ['Around a rose', 'Look for the pairs that could stand around the rose. If only one is possible, those two see each other.'],
  stare: ['Around a stare', 'A view can be blocked with no hedge in it, if a stare crosses it. So when two people stand on the same side with nothing between them and must not see each other, a stare crosses between them. And where two guests do see each other, no stare crosses.'],
  exit: ['The way out', 'The inside is all connected, and every outside square is connected to the edge. Look for squares with only one way out.'],
  cross: ['No crossing', 'The hedge never crosses itself. In a 2x2, if two diagonal squares are inside, the other two are not both outside.'],
  cut: ['Looking right across', 'Two guests who see each other from one edge of the garden to the opposite edge are inside. If they were outside, they would cut the hedge in two.'],
  rim: ['Adjacent edge squares', 'Two squares next to each other along the edge are never both outside. If something also stops them both being inside, one is inside and the other outside.'],
  opposite: ['Same or opposite', 'Two squares can be known to be the same, or opposite, before you know which is inside. Keep track with two draft colours.'],
  beside: ['Two views side by side', 'When two guests see each other, all the squares between them are on the same side of the hedge. If two such views run side by side for two squares or more, one is inside and the other is outside. Otherwise there would be a 2x2 of one kind.'],
  ahead: ['A few steps ahead', 'Somewhere you may have to ask what happens if a square is inside, and follow it for a few steps until a rule breaks.'],
};
// The same techniques where some guests have a number.
const NUMBERED = {
  partner: 'A guest without a number who has a partner sees nobody else. If only one possible partner is left, they see that one.',
  four: 'If none of the four has a number, they pair up with each other, either side by side or one above the other.',
};
export const hintsFor = level => Object.keys(TECHNIQUES).filter(k => level.techniques?.includes(k)).map(k => [k, TECHNIQUES[k][0], level.techniques.includes('number') && NUMBERED[k] || TECHNIQUES[k][1]]);

// The situation each one speaks of, in the game's own drawing: people; ground (# inside, - outside, a b draft colours, . not known); the window [left, top, right, bottom] in squares; pairs;
// `wrong`: the post where a rule is broken, ringed as in play. Hedge stands between ground of two kinds and round what is inside at the edge.
export const PICTURES = {
  corner: { people: ['...', '...', '...'], ground: ['#..', '...', '...'], see: [-.2, -.2, 1.7, 1.4] },
  partner: { people: ['.....', '.ooo.', '.....'], ground: ['.....', '.##-.', '.....'], see: [.9, .88, 4.1, 2.12], pairs: [[1, 1, 2, 1]] },
  square: { people: ['....', '....', '....', '....'], ground: ['....', '.##.', '.##.', '....'], see: [.7, .7, 3.3, 3.3], wrong: [2, 2] },
  number: { people: ['.....', '.o2o.', '.....'], ground: ['..-..', '.###.', '..-..'], see: [.88, .5, 4.12, 2.5], pairs: [[1, 1, 2, 1], [2, 1, 3, 1]] },
  numedge: { people: ['..2..', '.....'], ground: ['..#..', '.....'], see: [.88, -.16, 4.12, 1.2] },
  edge: { people: ['.o.o.', '.....'], ground: ['.###.', '.....'], see: [.88, -.16, 4.12, 1.2], pairs: [[1, 0, 3, 0]] },
  four: { people: ['....', '.oo.', '.oo.', '....'], ground: ['....', '.##.', '.--.', '....'], see: [.7, .7, 3.3, 3.3], pairs: [[1, 1, 2, 1], [1, 2, 2, 2]] },
  fournum: { people: ['....', '.oo.', '.o2.', '....'], ground: ['....', '.-#.', '.##.', '....'], see: [.7, .7, 3.3, 3.3], pairs: [[2, 1, 2, 2], [1, 2, 2, 2]] },
  rose: { people: ['.....', '.oro.', '.....'], ground: ['.....', '.....', '.....'], see: [.9, .88, 4.1, 2.12], pairs: [[1, 1, 3, 1]] },
  stare: { people: ['.....', '..s..', '.x.x.', '..o..', '.....'], ground: ['.....', '.-#-.', '.###.', '.-#-.', '.....'], see: [.7, .7, 4.3, 4.3], pairs: [[2, 1, 2, 3]] },
  exit: { people: ['.....', '.....', '.....', '.....', '.....'], ground: ['.....', '.---.', '.-#-.', '..#..', '.....'], see: [.8, .8, 4.2, 4.2] },
  cross: { people: ['....', '....', '....', '....'], ground: ['....', '.#-.', '.-#.', '....'], see: [.7, .7, 3.3, 3.3], wrong: [2, 2] },
  cut: { people: ['.....', 'o...o', '.....'], ground: ['.....', '#####', '.....'], see: [-.2, -.05, 5.2, 3.05], pairs: [[0, 1, 4, 1]] },
  rim: { people: ['....', '....', '....'], ground: ['.--.', '....', '....'], see: [.7, -.3, 3.3, 1.4], wrong: [2, 0] },
  beside: { people: ['.....', '.o.o.', '.o.o.', '.....'], ground: ['.....', '.aaa.', '.bbb.', '.....'], see: [.7, .7, 4.3, 3.3], pairs: [[1, 1, 3, 1], [1, 2, 3, 2]] },
  opposite: { people: ['.....', '.oox.', '.....'], ground: ['.....', '.aab.', '.....'], see: [.9, .88, 4.1, 2.12], pairs: [[1, 1, 2, 1]] },
};
export const hints = level => items(hintsFor(level).map(([k, name, text]) => [name, text, PICTURES[k]]));
