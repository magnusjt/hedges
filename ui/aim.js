// What does the pointer mean, and what has a stroke gone over? Pure geometry in squares: x to the right, y down, posts at whole numbers.

export const ZONE = .26;      // nearer to a side than this and the side is meant, otherwise the square
export const WIDE = .36;      // where nobody stands the middle means nothing, so the sides may reach further
// A finger errs by pixels, whatever the size of the squares: beside a person a side is meant so many pixels to either hand.
export const fingerZone = square => Math.max(.18, Math.min(.28, 11.5 / square));
export const MEMORY = .07;    // what is aimed at stays aimed at until something else is nearer by this much
const RIM = .46;              // so far outside the garden the rim is still meant

const clamp = (v, max) => Math.max(0, Math.min(max, v));
const ends = s => s.flat ? [s.c, s.r, s.c + 1, s.r] : [s.c, s.r, s.c, s.r + 1];
export function toSide(s, { x, y }) { const [a, b, c, d] = ends(s); return Math.hypot(x - Math.max(a, Math.min(c, x)), y - Math.max(b, Math.min(d, y))); }

// was: what was aimed at a moment ago. Gives { side } or { square }, or null outside.
export function aim(B, p, was = null, { zone = ZONE, memory = MEMORY } = {}) {
  const { x, y } = p, inside = !B.gone(Math.floor(y), Math.floor(x));
  if (x < -RIM || y < -RIM || x > B.C + RIM || y > B.R + RIM) return null;
  const c = clamp(Math.floor(x), B.C - 1), r = clamp(Math.floor(y), B.R - 1), square = B.square(r, c);
  const wide = typeof zone === 'function' ? zone(square) : zone, near = new Set([B.sideAbove(r, c), B.sideAbove(r + 1, c), B.sideLeft(r, c), B.sideLeft(r, c + 1)]);
  if (was?.side >= 0) near.add(was.side);
  let best = inside ? { square } : null, low = inside ? wide - (was?.square === square ? memory : 0) : Infinity;
  for (const side of near) { if (B.sides[side].off) continue; const d = toSide(B.sides[side], p) - (was?.side === side ? memory : 0); if (d < low) { low = d; best = { side }; } }
  return best;
}

// Which of the four directions does a hand pull in? [dr, dc], or null: too near still, or between two. The one it had, it keeps a little longer.
export function towards(dx, dy, was = null) {
  if (Math.hypot(dx, dy) < .45) return null;
  const way = Math.abs(dx) > Math.abs(dy) ? [0, Math.sign(dx)] : [Math.sign(dy), 0], off = Math.atan2(Math.min(Math.abs(dx), Math.abs(dy)), Math.max(Math.abs(dx), Math.abs(dy)));
  return off < (was && was[0] === way[0] && was[1] === way[1] ? .68 : .55) ? way : null;
}

// Is it a near thing between two targets?
export function doubtful(B, p, { zone = ZONE } = {}, near = .12) {
  const c = clamp(Math.floor(p.x), B.C - 1), r = clamp(Math.floor(p.y), B.R - 1), [a, b] = [typeof zone === 'function' ? zone(B.square(r, c)) : zone, ...[B.sideAbove(r, c), B.sideAbove(r + 1, c), B.sideLeft(r, c), B.sideLeft(r, c + 1)].map(s => toSide(B.sides[s], p))].sort((x, y) => x - y);
  return b - a < near;
}

// A stroke along the sides, from post to post. `sides` is what it covers now, in order; turning back takes away from the end.
export class Stroke {
  constructor(B, side, p, opts = {}) { this.B = B; this.opts = opts; this.last = p; this.#begin(side, p); }
  #begin(side, p) { this.path = side === undefined ? [] : [{ side }]; this.start = p; this.far = null; }
  get sides() { return this.path.map(s => s.side); }
  #post(n) { return { x: n % (this.B.C + 1), y: Math.floor(n / (this.B.C + 1)) }; }
  #along(from, side, p) { const o = this.#post(from), s = this.B.sides[side], sign = s.posts[0] === from ? 1 : -1; return (s.flat ? p.x - o.x : p.y - o.y) * sign; }

  // The way from the last place to this one, in small steps, so that a quick hand leaves no gaps.
  // A big leap between two events went round a corner if one lies near: the hand follows the lines, it does not cut across.
  move(p) {
    const was = this.sides.join(), o = this.last, leap = Math.hypot(p.x - o.x, p.y - o.y);
    if (leap > .3 && this.path.length) {
      const [near, d] = [{ x: p.x, y: o.y }, { x: o.x, y: p.y }].map(c => [{ x: Math.round(c.x), y: Math.round(c.y) }, Math.hypot(c.x - Math.round(c.x), c.y - Math.round(c.y))]).sort((a, b) => a[1] - b[1])[0];
      if (d < .3) this.#walk(near);
    }
    this.#walk(p); return this.sides.join() !== was;
  }
  #walk(p) {
    const { x, y } = this.last, n = Math.ceil(Math.hypot(p.x - x, p.y - y) / .06) || 1;
    for (let k = 1; k <= n; k++) this.#step({ x: x + (p.x - x) * k / n, y: y + (p.y - y) * k / n });
    this.last = p;
  }
  #onward(post, cur, p) {                         // the side that the pointer has turned to beyond this post
    const { B } = this, o = this.#post(post), off = Math.hypot(p.x - o.x, p.y - o.y), here = toSide(B.sides[cur], p); let best = -1, low = here + .02;
    for (const e of B.atPost[post]) {
      if (e === cur) continue;
      const straight = B.sides[e].flat === B.sides[cur].flat, d = toSide(B.sides[e], p) - (straight ? .08 : 0);
      if (this.#along(post, e, p) >= (straight ? .12 : .25) && off < (straight ? .5 : .36) && d < low) { low = d; best = e; }
    }
    return best;
  }
  #step(p) {
    const { B, path } = this, tip = path.at(-1);
    if (path.length > 1) {
      const next = this.#onward(tip.to, tip.side, p); if (next >= 0) { path.push(this.#seg(tip.to, next)); return; }
      const prev = path.at(-2), here = toSide(B.sides[tip.side], p);
      if (this.#along(tip.from, tip.side, p) <= 0 || toSide(B.sides[prev.side], p) < here - .1) { path.pop(); return this.#step(p); }        // turned back
      for (const e of B.atPost[tip.from]) if (e !== tip.side && e !== prev.side && toSide(B.sides[e], p) < here - .12 && this.#along(tip.from, e, p) > .25) { path[path.length - 1] = this.#seg(tip.from, e); return; }
      return;
    }
    if (path.length) {
      const [a, b] = B.sides[tip.side].posts, t = this.#along(a, tip.side, p); this.far ??= [this.#along(a, tip.side, this.start), this.#along(a, tip.side, this.start)];
      this.far = [Math.min(this.far[0], t), Math.max(this.far[1], t)];
      for (const [post, other, came] of [[b, a, 1 - this.far[0]], [a, b, this.far[1]]]) {
        const next = this.#onward(post, tip.side, p); if (next < 0) continue;
        // begun at a post, a little beside the side that was meant: that first one was never gone along
        this.path = came < .3 ? [this.#seg(post, next)] : [{ side: tip.side, from: other, to: post }, this.#seg(post, next)];
        if (came < .3) { this.start = this.#post(post); this.far = null; }
        return;
      }
    }
    // slid somewhere else without following the hedge: that is what was meant
    if (path.length && toSide(B.sides[tip.side], p) < .3) return;
    const t = aim(B, p, path.length ? { side: tip.side } : null, this.opts);
    if (t?.side >= 0 ? t.side !== tip?.side : path.length) this.#begin(t?.side, p);
  }
  #seg(from, side) { const [a, b] = this.B.sides[side].posts; return { side, from, to: a === from ? b : a }; }
}
