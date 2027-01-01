// The way through the gardens, seen from above: a path that winds from one plot to the next. No board is shown: a plot tells by its hedge how far one has come.
import { PERSON, hedgeLayers, blossom, dice } from './art.js';
import { go } from './motion.js';

const NS = 'http://www.w3.org/2000/svg';
// A plot, the same for every garden. The hedge goes round it in eight pieces from the top left corner: none, half of them, or all, and then in flower.
const PIECES = Array.from({ length: 8 }, (_, k) => {
  const way = k >> 1, t = k & 1 ? 100 : 0, flat = way % 2 === 0, x = [t, 200, 100 - t, 0][way], y = [0, t, 200, 100 - t][way], l = hedgeLayers(flat, k * 7 + 3), rnd = dice(k + 40), thick = flat ? 'scale(1 1.35)' : 'scale(1.35 1)';
  const leaves = [['shadow', l.mass, ' transform="translate(4 6)"'], ['mass', l.mass, ''], ['dark', l.dark, ''], ['lit', l.lit, ''], ['light', l.light, '']].map(([c, d, m]) => `<path class="h-${c}" d="${d}"${m}/>`).join('');
  const flowers = [12, 46, 80].map(p => { const u = p + rnd() * 10, v = rnd() * 12 - 6; return `<g class="blossom" data-lot="${k}">${blossom(x + (flat ? u : v), y + (flat ? v : u), 8.5 + rnd() * 2)}</g>`; }).join('');
  // it grows on from the piece before: away from the start of its side, or towards it on the way back
  return { hedge: `<g transform="translate(${x} ${y})"><g class="piece" style="transform-origin:${way === 2 ? '100px 0' : way === 3 ? '0 100px' : '0 0'}" data-flat="${+flat}"><g transform="${thick}">${leaves}</g></g></g>`, flowers };
});
const POSTS = [[0, 0], [100, 0], [200, 0], [200, 100], [200, 200], [100, 200], [0, 200], [0, 100]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7"/>`).join('');
const MOWN = [0, 1, 2, 3].map(k => `<rect class="in${k % 2 ? 2 : ''}" x="${k * 50}" width="50.5" height="200"/>`).join('');
const plot = state => { const n = { solved: 8, begun: 4 }[state] ?? 0, full = state === 'solved';
  return `<svg class="plot" viewBox="-24 -24 248 248"><rect class="bed" width="200" height="200"/>${full ? `<g class="mown">${MOWN}</g>` : `<path class="rim" d="M0 0H200V200H0Z"/><g class="posts">${POSTS}</g>`}${PIECES.slice(0, n).map(p => p.hedge).join('')}${full ? PIECES.map(p => p.flowers).join('') : ''}</svg>`; };

// Difficulty as leaves, one for every point, from green to red. Only those it is worth: an empty place would look like something still to be done.
// A leaf is folded along the middle: one half in the light, one in the shade, pointed at both ends.
const tone = i => { const t = i * 4 / 9, a = Math.min(3, Math.floor(t)); return `color-mix(in oklab, var(--leaf${a + 1}) ${Math.round(100 * (1 - t + a))}%, var(--leaf${a + 2}))`; };
export const leaves = n => `<svg class="leaves" viewBox="0 0 ${n * 17.5 + 3} 24" style="--n:${n}">${Array.from({ length: n }, (_, i) => `<g style="--tone:${tone(i)}" transform="translate(${i * 17.5 + 10} 12) rotate(${34 + (i * 5 % 3 - 1) * 7})"><path class="stem" d="M0 6Q0 10-2.500 12.500"/><path class="lit" d="M0 8.500C-7.500 5-7.500-4 1.500-12.500C.5-6 .3 1 0 8.500Z"/><path class="shade" d="M0 8.500C7 5.500 8.500-4 1.500-12.500C.5-6 .3 1 0 8.500Z"/></g>`).join('')}</svg>`;

// all: [{ id, title, state: 'solved' | 'begun' | 'open' | 'locked', next }]
export function overview(title, all) {
  const page = document.createElement('div'); page.className = 'list';
  const solved = all.filter(l => l.state === 'solved').length;
  page.innerHTML = `<header><h1></h1><p class="count">${all.length ? `${solved} of ${all.length} solved` : 'There are no trial puzzles right now. <a href="./">Go to the main game</a>'}</p></header><div class="way"><svg class="path" aria-hidden="true"><path class="kerb"/><path class="walk"/><g class="walker person o">${PERSON.o}</g></svg><ol class="plans"></ol></div>`;
  page.querySelector('h1').textContent = title;
  const ol = page.querySelector('ol');
  all.forEach((l, i) => {
    const li = document.createElement('li'), open = l.state !== 'locked', a = document.createElement(open ? 'a' : 'span'), n = `<span class="no">${i + 1}</span>`;
    li.className = l.state + (l.next ? ' next' : ''); if (open) a.href = '#/' + l.id;
    const words = { solved: ', solved', begun: ', started', open: '', locked: ', locked' }[l.state];
    a.innerHTML = `<span class="sheet" aria-hidden="true">${open ? plot(l.state) : ''}${n}</span>${open ? `<span class="label" aria-hidden="true"><span class="title"><span class="name"></span></span><span class="hard" title="Difficulty ${l.difficulty} of 10">${leaves(l.difficulty)}</span>${l.state === 'begun' ? '<span class="state">Started</span>' : ''}</span>` : ''}<span class="read">${i + 1}${open ? `. <span class="name"></span>, difficulty ${l.difficulty} of 10` : ''}${words}${l.next ? ', next' : ''}</span>`;
    a.querySelectorAll('.name').forEach(e => { e.textContent = l.title; }); li.append(a); ol.append(li);
  });
  let on = null, moving = [];
  const next = all.findIndex(l => l.next), lay = () => { skip(); on = place(page, all.length); if (next >= 0) on.stand(next); else page.querySelector('.walker').style.display = 'none'; };
  const skip = () => { moving.splice(0).forEach(a => a?.finish()); };
  // Back from gardens just solved: the hedge closes round the plot and comes into flower, then the guest comes out of the last one and walks on to the next; after the last of all, out of the picture.
  function arrive(solved) {
    if (!solved.length) return;
    for (const i of solved) {
      const li = ol.children[i];
      li.querySelectorAll('.piece').forEach((p, k) => { if (k > 3) moving.push(go(p, [{ opacity: 0, transform: +p.dataset.flat ? 'scale(.01,1)' : 'scale(1,.01)' }, { opacity: 1, offset: .1 }, { opacity: 1, transform: 'none' }], { at: (k - 4) * 95, ms: 130, ease: 'linear' })); });
      moving.push(go(li.querySelector('.mown'), [{ opacity: 0 }, { opacity: 1 }], { at: 300, ms: 260 }));
      li.querySelectorAll('.blossom').forEach(b => moving.push(go(b, [{ transform: 'scale(0)' }, { transform: 'scale(1.5)', offset: .7 }, { transform: 'none' }], { at: 380 + b.dataset.lot * 38, ms: 240, ease: 'ease-out' })));
    }
    const last = solved.at(-1), out = next < 0; if (out && last !== all.length - 1) return;
    const to = out ? on.end : on.at[next] - on.before(next), way = Math.sign(to - on.at[last]), from = on.at[last] + way * on.before(last) * .4, far = Math.abs(to - from);
    const w = page.querySelector('.walker'), steps = Math.max(8, Math.min(48, Math.round(far / 16))), ms = Math.min(out ? 1300 : 950, 480 + far); w.style.display = '';
    const walk = go(w, Array.from({ length: steps + 1 }, (_, k) => ({ opacity: k ? 1 : 0, transform: on.pose(from + (to - from) * k / steps, way < 0, k && k < steps ? k % 2 ? 7 : -7 : 0) })), { at: 620, ms, ease: out ? 'cubic-bezier(.4,0,.8,.9)' : 'cubic-bezier(.4,0,.4,1)', then: () => { if (out) w.style.display = 'none'; } });
    moving.push(walk); if (walk && !out) moving.push(go(ol.children[next].querySelector('.sheet'), [{ transform: 'none' }, { transform: 'scale(1.1)' }, { transform: 'none' }], { at: 520 + ms, ms: 240 }));
  }
  return { page, lay, step: (from, key) => step(ol, from, key), arrive, skip };
}

// Every garden has one place, which hangs on its number and the width of the screen alone: solving, beginning and unlocking move nothing.
// Rows go to and fro, as the path does, and the path runs out of the picture behind the last garden.
function place(page, count) {
  const ol = page.querySelector('ol'), svg = page.querySelector('.path'), W = ol.clientWidth, narrow = W < 560, edge = narrow ? 22 : 58, cols = narrow ? W < 360 ? 3 : 4 : Math.max(4, Math.min(7, Math.floor((W - 2 * edge) / 142)));
  const pitch = (W - 2 * edge) / cols, tile = Math.round(Math.min(108, pitch - (narrow ? 22 : 40))), high = tile + (narrow ? 88 : 110), r = narrow ? 18 : 34, left = edge / 2, right = W - edge / 2, items = [...ol.children];
  ol.style.setProperty('--tile', tile + 'px'); for (const li of items) li.style.width = pitch + 'px';
  const tall = items.map(li => li.querySelector('.sheet').offsetHeight), wide = items.map(li => li.querySelector('.sheet').offsetWidth), probe = document.createElementNS(NS, 'path'), at = []; let d = '';
  const long = d => { probe.setAttribute('d', d); return probe.getTotalLength(); };
  items.forEach((li, i) => {
    const k = Math.floor(i / cols), back = k % 2, y = 6 + tile / 2 + k * high, x = edge + pitch * ((back ? cols - 1 - i % cols : i % cols) + .5);
    if (!i) d = `M${-W} ${y}`; else if (!(i % cols)) { const [s, t] = back ? [right, -r] : [left, r], up = y - high; d += `H${s + t}Q${s} ${up} ${s} ${up + r}V${y - r}Q${s} ${y} ${s + t} ${y}`; }
    d += `H${x.toFixed(1)}`; at.push(long(d)); li.style.transform = `translate(${Math.round(x - pitch / 2)}px,${Math.round(y - tall[i] / 2)}px)`;
  });
  const box = ol.getBoundingClientRect(), last = items.length - 1, off = Math.floor(last / cols) % 2, lx = edge + pitch * ((off ? cols - 1 - last % cols : last % cols) + .5), away = Math.floor((count - 1) / cols) % 2 ? -W : 2 * W, scale = narrow ? .28 : .42, end = at.at(-1) + (off ? lx + box.left : innerWidth - box.left - lx) + 60 * scale; d += `H${away}`;
  ol.style.height = Math.ceil(count / cols) * high + 6 + 'px'; for (const p of svg.querySelectorAll('.kerb, .walk')) p.setAttribute('d', d); probe.setAttribute('d', d);
  // where on the path, looking along it or back, and how far to one side the weight is
  const pose = (n, back = false, sway = 0) => { const p = probe.getPointAtLength(n), q = probe.getPointAtLength(n + 1), a = Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI - 90 + (back ? 180 : 0); return `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) scale(${scale}) rotate(${(a + sway).toFixed(1)}deg)`; };
  const before = i => wide[i] / 2 + 48 * scale, stand = i => { const w = page.querySelector('.walker'); w.style.display = ''; w.style.transform = pose(at[i] - before(i)); };
  return { at, end, before, pose, stand };
}

// The arrow keys: to the nearest open garden that way.
function step(ol, from, key) {
  const all = [...ol.querySelectorAll('a')], c = e => { const b = e.querySelector('.sheet').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  if (key === 'Home') return all[0]; if (key === 'End') return all.at(-1);
  const [x, y] = c(from), [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key]; let best = null, low = Infinity;
  for (const e of all) { const [u, v] = c(e), along = (u - x) * dx + (v - y) * dy, off = Math.abs((u - x) * dy) + Math.abs((v - y) * dx); if (e === from || along < 12 || dx && off > 60) continue; const s = along + off * 2; if (s < low) { low = s; best = e; } }
  return best;
}
