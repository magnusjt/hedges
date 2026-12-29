// All movement runs on the clock of the page (Web Animations and CSS transitions). Nothing waits for a movement: the garden is already as it will be, and only looks as if it were on its way.
const quiet = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
export const still = () => quiet?.matches ?? true;
// frames as in Element.animate; `then` is called at the end, also at once when there is to be no movement.
export function go(el, frames, { at = 0, ms = 200, ease = 'cubic-bezier(.2,.7,.3,1)', then, add } = {}) {
  if (still()) { then?.(); return null; }
  const a = el.animate(frames, { duration: ms, delay: at, easing: ease, fill: 'backwards', composite: add ? 'add' : 'replace' });
  if (then) a.onfinish = a.oncancel = then;
  return a;
}
