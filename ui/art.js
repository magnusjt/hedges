// Everything that is drawn. A garden seen from straight above; one square is 100 units.
// Colours are variables in style.css, so that day and night share the same drawing.

export const CELL = 100, BAND = 24;
const TAU = Math.PI * 2;
const n1 = v => Math.round(v * 10) / 10;

// The same place always grows the same hedge.
export function dice(seed) {
  let a = (seed * 2654435761 ^ 0x9e3779b9) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// A small uneven lump of leaves.
function clump(x, y, r, rnd, lobes = 6) {
  const turn = rnd() * TAU, pts = [];
  for (let i = 0; i < lobes; i++) { const a = turn + i / lobes * TAU, q = r * (.78 + rnd() * .34); pts.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); }
  let d = `M${n1(pts[0][0])} ${n1(pts[0][1])}`;
  for (let i = 0; i < lobes; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % lobes], len = Math.hypot(bx - ax, by - ay) * .56;
    d += `A${n1(len)} ${n1(len)} 0 0 1 ${n1(bx)} ${n1(by)}`;
  }
  return d + 'Z';
}

function leaf(x, y, len, a) {
  const c = Math.cos(a), s = Math.sin(a), w = len * .36;
  return `M${n1(x)} ${n1(y)}q${n1(c * len / 2 - s * w)} ${n1(s * len / 2 + c * w)} ${n1(c * len)} ${n1(s * len)}q${n1(-c * len / 2 + s * w)} ${n1(-s * len / 2 - c * w)} ${n1(-c * len)} ${n1(-s * len)}`;
}

// One side's worth of hedge, along 0..100 on the x axis or the y axis. Four layers, so that neighbours grow together.
export function hedgeLayers(flat, seed) {
  const rnd = dice(seed + 1), at = (t, w) => flat ? [t, w] : [w, t];
  let mass = '', lit = '', dark = '', light = '';
  for (let i = 0; i <= 8; i++) { const [x, y] = at(i * 12.5 + (i % 8 ? rnd() * 5 - 2.5 : 0), i % 8 ? rnd() * 5 - 2.5 : 0); mass += clump(x, y, 11.5 + rnd() * 2.6, rnd, 7); }
  for (let i = 0; i < 11; i++) { const [x, y] = at(3 + i * 9.4 + rnd() * 4, rnd() * 11 - 5.5); lit += clump(x - 1.6, y - 2.2, 3.7 + rnd() * 2.6, rnd, 5); }
  for (let i = 0; i < 9; i++) { const [x, y] = at(rnd() * 100, rnd() * 15 - 7.5); dark += leaf(x + 2, y + 2, 5 + rnd() * 2.5, rnd() * TAU); }
  for (let i = 0; i < 15; i++) { const [x, y] = at(rnd() * 100, rnd() * 17 - 8.5); light += leaf(x - 1.5, y - 2, 4.4 + rnd() * 2.8, rnd() * TAU); }
  return { mass, lit, dark, light };
}

export function blossom(x, y, r = 4.2) {
  let d = '';
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU - 1.4; d += `<circle cx="${n1(x + Math.cos(a) * r * .8)}" cy="${n1(y + Math.sin(a) * r * .8)}" r="${n1(r * .62)}"/>`; }
  return `${d}<circle class="heart" cx="${n1(x)}" cy="${n1(y)}" r="${n1(r * .45)}"/>`;
}

// A strip of hedge in flower, four sides long: it stands under the words when a garden is finished. The pieces and the flowers come one after another (style.css).
export function garland(long = 4) {
  const layers = Array.from({ length: long }, (_, i) => hedgeLayers(true, i * 17 + 5)), at = i => `translate(${i * 100} 0)`, rnd = dice(91);
  const pieces = layers.map((l, i) => `<g class="sprout" style="--i:${i}" transform="${at(i)}"><g>${[['shadow', l.mass, ' transform="translate(4 6)"'], ['mass', l.mass, ''], ['dark', l.dark, ''], ['lit', l.lit, ''], ['light', l.light, '']].map(([c, d, m]) => `<path class="h-${c}" d="${d}"${m}/>`).join('')}</g></g>`).join('');
  const flowers = Array.from({ length: long * 4 }, (_, i) => `<g class="blossom" style="--i:${i}">${blossom(12 + i * 25 + rnd() * 9 - 4, rnd() * 13 - 6.5, 6.6 + rnd() * 1.8)}</g>`).join('');
  return `<svg class="garland" viewBox="-16 -18 ${long * 100 + 32} 40" aria-hidden="true">${pieces}${flowers}</svg>`;
}

// ---- people, centred on 0,0 and facing down the page ----
// In parts that move, for all that a person seen from above can say lies in shoulders, arms, hat and parasol. The poses are in style.css.

const arm = side => `<g class="arm ${side}"><g class="reach"><path class="coat sleeve" d="M-7-3C-8 6-6 15-5 21Q0 25 5 21C6 15 8 6 7-3Z"/></g><circle class="skin hand" cy="25" r="5.600"/></g>`;
const torso = `<path class="coat" d="M-12-12C-27-13-35-5-35 3C-35 12-26 14-18 12Q0 20 18 12C26 14 35 12 35 3C35-5 27-13 12-12Q0-15-12-12Z"/>`;
const shoes = `<path class="shoe" d="M-10 15q-4 14 1 17q7 1 7-14zM10 15q4 14-1 17q-7 1-7-14z"/>`;
const hat = `<g class="hat"><path class="straw" d="M1-27C15-27 25-17 25-3C25 11 14 21 0 21C-14 21-25 11-25-3C-25-17-14-27 1-27Z"/>
  <path class="weave" d="M-21-5C-21 8-12 17 0 17C6 17 11 15 15 11M-12-20C-8-22-4-23 1-23C12-23 20-15 21-6M-17-1C-16 8-9 13 0 13M17-9C15-15 9-19 2-19"/>
  <path class="band" d="M0-20C8-20 13.500-14 13.500-5C13.500 4 8 11 0 11C-8 11-13.500 4-13.500-5C-13.500-14-8-20 0-20Z"/>
  <path class="crown" d="M0-18C7-18 11.500-13 11.500-6C11.500 1 6 7.500 0 7.500C-6 7.500-11.500 1-11.500-6C-11.500-13-7-18 0-18Z"/>
  <path class="crease" d="M-1.500-14C-4-9-3-5 0-3M-8-3C-8 0-6 3-4 4.500M8-3C8 0 6 3 4 4.500"/>
  <path class="sprig" d="M-12-2C-19-3-22-8-21-13C-15-13-11-9-12-2ZM-12-2C-19 0-23 4-23 8C-17 9-12 5-12-2Z"/></g>`;
const hair = '<path class="hair" d="M0-17C10-17 14-9 14-2C14 7 8 13 0 13C-8 13-14 7-14-2C-14-9-10-17 0-17Z"/><path class="parting" d="M-1-15Q-3-4 0 6"/>';
const guest = `<ellipse class="shadow" cx="5" cy="9" rx="36" ry="22"/>
  <g class="turn"><g class="step">${shoes}${arm('left')}${arm('right')}${torso}<g class="head">${hair}${hat}</g></g></g>`;

function canopy() {
  const n = 8, r = 33, p = (q, a) => `${n1(q * Math.cos(a))} ${n1(q * Math.sin(a) - 3)}`, c = '0 -3'; let edge = '', panels = '', ribs = '';
  for (let k = 0; k < n; k++) { const a = (k + .5) * TAU / n, b = a + TAU / n, m = (a + b) / 2; edge += `${k ? '' : 'M' + p(r, a)}Q${p(r * .8, m)} ${p(r, b)}`; if (k % 2) panels += `M${c}L${p(r, a)}Q${p(r * .8, m)} ${p(r, b)}Z`; ribs += `M${c}L${p(r + 1.5, a)}`; }
  return `<g class="canopy"><g class="spin"><path class="silk" d="${edge}Z"/><path class="silk2" d="${panels}"/><path class="rib" d="${ribs}"/><circle class="tip" cy="-3" r="3.600"/></g></g>`;
}
const loner = `<ellipse class="shadow" cx="7" cy="11" rx="33" ry="29"/>
  <g class="turn"><g class="step"><path class="shoe" d="M-9 26q-4 13 1 14q7 1 6-13zM9 26q4 13-1 14q-7 1-6-13z"/>${torso}
  <g class="reading"><path class="page" d="M-15 19Q-7 15 0 19Q7 15 15 19V33Q7 29 0 33Q-7 29-15 33Z"/><path class="page-lines" d="M0 19V33M-11 22l7-1.500M-11 26l7-1.500M4 20.500l7 1.500M4 24.500l7 1.500"/><circle class="skin" cx="-16" cy="26" r="4.500"/><circle class="skin" cx="16" cy="26" r="4.500"/></g>
  <g class="head"><g transform="translate(0 3)">${hair}<circle class="hair" cy="-9" r="6"/></g></g>${canopy()}</g></g>`;

export const rose = (() => {
  let leaves = '', petals = '';
  for (const a of [.5, 1.6, 2.9, 4.1, 5.4]) leaves += leaf(Math.cos(a) * 11, Math.sin(a) * 11, 23, a);
  for (const [k, r, s] of [[5, 13, 9.5], [5, 7.500, 7]]) for (let i = 0; i < k; i++) { const a = (i + (r < 10 ? .5 : 0)) * TAU / k; petals += `<circle class="petal" cx="${n1(Math.cos(a) * r)}" cy="${n1(Math.sin(a) * r)}" r="${s}"/>`; }
  return `<ellipse class="shadow" cx="4" cy="6" rx="25" ry="23"/><path class="roseleaf" d="${leaves}"/>${petals}<path class="petal" d="M-5 1Q-5-6 1-6Q7-5 5 1Q3 6-1 5"/>`;
})();

// The number stands on the hat, so that it goes along when the hat is lifted.
export const numbered = n => guest.replace(/<path class="sprig"[^>]*>/, `<circle class="disc" cy="-4" r="18.500"/><text class="number" y="7">${n}</text>`);
// A starer has two eyes on the hat. They stay upright and move to where the stare goes.
const starer = guest.replace(/<path class="sprig"[^>]*>/, '<g class="stare"><circle class="lid" cy="-3" r="20"/><path class="white" d="M-15-5L-2-1Q-3 7-9 7Q-15 6-15-5ZM15-5L2-1Q3 7 9 7Q15 6 15-5Z"/><g class="pupils"><circle cx="-7.500" cy="1.500" r="3.200"/><circle cx="7.500" cy="1.500" r="3.200"/></g></g>');
export const PERSON = { o: guest, x: loner, s: starer };

// The player's colours, each with a faint texture of its own for those who do not tell them apart by hue.
const TINTS = ['', 'M0 25L25 0M0 50L50 0M0 75L75 0M0 100L100 0M25 100L100 25M50 100L100 50M75 100L100 75', 'M20 0v100M40 0v100M60 0v100M80 0v100', 'M0 20h100M0 40h100M0 60h100M0 80h100'];
// Ground textures. Mown lawn has slanting stripes, gravel has pebbles, ground that has no colour is rough.
export const patterns = id => {
  const rnd = dice(5); let pebbles = '';
  for (let i = 0; i < 26; i++) pebbles += `<ellipse cx="${n1(4 + rnd() * 92)}" cy="${n1(4 + rnd() * 92)}" rx="${n1(1.6 + rnd() * 2.2)}" ry="${n1(1.2 + rnd() * 1.4)}" class="${rnd() < .5 ? 'peb1' : 'peb2'}"/>`;
  return `<pattern id="${id}-lawn" width="100" height="100" patternUnits="userSpaceOnUse"><rect width="100" height="100" class="lawn1"/><path class="lawn2" d="M0 25L25 0H75L0 75ZM25 100L100 25V75L75 100Z"/></pattern>
  <pattern id="${id}-gravel" width="100" height="100" patternUnits="userSpaceOnUse"><rect width="100" height="100" class="gravel"/>${pebbles}</pattern>
  <pattern id="${id}-bare" width="100" height="100" patternUnits="userSpaceOnUse"><rect width="100" height="100" class="bare"/></pattern>` + TINTS.map((d, k) => `<pattern id="${id}-tint${k}" width="100" height="100" patternUnits="userSpaceOnUse"><rect width="100" height="100" class="tint${k}"/><path class="grain" d="${d}"/></pattern>`).join('');
};
