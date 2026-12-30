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
export const hintsFor = level => Object.keys(TECHNIQUES).filter(k => level.techniques?.includes(k)).map(k => TECHNIQUES[k]);
