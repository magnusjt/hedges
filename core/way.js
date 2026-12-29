// The way through the gardens: which are open, and which one to go on with.
export const AHEAD = 3;       // so many unsolved gardens are open, the first in order: one hard garden never stops anybody
// ids in order; done, begun: id => true or false. Whatever was solved or begun stays open.
export function openOnes(ids, done, begun) {
  const next = new Set(ids.filter(id => !done(id)).slice(0, AHEAD));
  return new Set(ids.filter(id => next.has(id) || done(id) || begun(id)));
}
// last: the garden played last. It comes first while it is unsolved; then the first one begun; then the first one open.
export function goOn(ids, done, begun, last) {
  const left = ids.filter(id => !done(id)), open = openOnes(ids, done, begun);
  return left.includes(last) && open.has(last) && begun(last) ? last : left.find(begun) ?? left[0];
}
