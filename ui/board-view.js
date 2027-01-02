// A board on the screen. Give it a play state, it draws; it decides nothing.
import { HEDGE, OPEN, INSIDE, OUTSIDE, COLOURS } from '../core/board.js';
import { moods, looks } from '../core/people.js';
import { go, still } from './motion.js';
import { CELL, BAND, hedgeLayers, blossom, dice, PERSON, numbered, rose, patterns } from './art.js';

const NS = 'http://www.w3.org/2000/svg';
let count = 0;
const X = c => c * CELL;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const SHOWN = 3;                                  // so many broken rules are ringed at a time
const LAYERS = ['h-shadow', 'h-mass', 'h-dark', 'h-lit', 'h-light'];

export class BoardView {
  // opts.still: a picture, not a board to play on. opts.band: the margin round the garden, enough for hedge on the rim.
  constructor(B, opts = {}) {
    this.B = B; this.id = 'g' + (++count); this.opts = opts;
    const svg = this.svg = document.createElementNS(NS, 'svg');
    this.#frame(opts.band ?? BAND);
    svg.setAttribute('class', 'garden'); svg.setAttribute('aria-hidden', 'true');
    const people = B.people.map(p => `<g class="person ${p.kind}${p.need > 1 ? ' numbered' : p.stares ? ' starer' : ''}" transform="translate(${X(p.c + .5)} ${X(p.r + .5)})"><circle class="fuss" r="43"/>${p.need > 1 ? numbered(p.need) : PERSON[p.stares ? 's' : p.kind]}</g>`).join('');
    const roses = B.roses.map(p => `<g class="rose" transform="translate(${X(p.c + .5)} ${X(p.r + .5)})"><circle class="fuss" r="37"/>${rose}</g>`).join('');
    const squares = B.rows.flatMap((l, r) => [...l].map((sign, c) => sign === '_' ? '<g/>' : `<rect x="${X(c)}" y="${X(r)}" width="${CELL}" height="${CELL}" fill="url(#${this.id}-bare)"/>`)).join('');
    const line = ({ flat, r, c }) => flat ? `M${X(c) + 9} ${X(r)}h82` : `M${X(c)} ${X(r) + 9}v82`;
    svg.innerHTML = `<defs>${patterns(this.id)}<clipPath id="${this.id}-lens"><circle r="1"/></clipPath></defs><g id="${this.id}-all">
      <g class="squares">${squares}</g><g class="covers"></g>
      <g class="hover"></g>
      <g class="grid">${B.sides.map(s => s.off ? '<path/>' : `<path d="${line(s)}"/>`).join('')}</g>
      <g class="light"></g>
      <g class="h-shadow" transform="translate(5 8)"></g><g class="h-mass"></g><g class="h-dark"></g><g class="h-lit"></g><g class="h-light"></g><g class="going"></g><g class="posts"></g>
      <g class="crosses"></g>${roses}<g class="people">${people}</g><g class="looks"></g><g class="pull"></g><g class="blossoms"></g><g class="alarm"></g><g class="cursor"></g></g><g class="rein"></g><g class="loupe"></g>`;
    const $ = k => svg.querySelector('.' + k);
    this.g = Object.fromEntries(['covers', 'hover', 'light', 'looks', 'pull', 'rein', 'posts', 'going', 'crosses', 'blossoms', 'alarm', 'cursor', 'loupe', ...LAYERS].map(k => [k, $(k)]));
    this.squareEls = [...$('squares').children]; this.sideEls = [...$('grid').children];
    this.personEls = [...svg.querySelectorAll('.person')]; this.roseEls = [...svg.querySelectorAll('.rose')];
    this.g.posts.innerHTML = Array.from({ length: B.posts }, (_, p) => { if (!B.atPost[p].length) return '<g/>'; const [x, y] = this.post(p); return `<circle cx="${x}" cy="${y}" r="6.500"/>`; }).join('');
    this.postEls = [...this.g.posts.children]; if (opts.still) $('blossoms').after(this.g.posts);          // in the example the posts are seen on the hedge
    this.grown = new Map(); this.covers = new Map(); this.was = {}; this.leaves = []; this.text = {}; this.loose = this.looking = this.newest = -1; this.last = null;
    this.angle = B.people.map(() => 0); this.mood = B.people.map(() => ''); this.stand = B.people.map(() => ({ mood: 'waits', a: 0 })); this.held = null;
  }

  post(p) { const n = this.B.C + 1; return [X(p % n), X(Math.floor(p / n))]; }
  mid(e) { const s = this.B.sides[e]; return s.flat ? [X(s.c + .5), X(s.r)] : [X(s.c), X(s.r + .5)]; }
  person(i) { const p = this.B.people[i]; return [X(p.c + .5), X(p.r + .5)]; }
  #put(k, html) { if (this.text[k] !== html) this.g[k].innerHTML = this.text[k] = html; }        // nothing is built anew that has not changed

  #frame(band) { this.band = band; const { R, C } = this.B; this.svg.setAttribute('viewBox', `${-band} ${-band} ${X(C) + 2 * band} ${X(R) + 2 * band}`); }

  // state: { marks, view, breaches, done, now, people, course, quick }. `now`: which of the broken rules the line speaks of; people: false, and they keep still
  // about broken rules; course: the way the hand went, see input.js; quick: undo and the like, no tracks. Gives what has changed since the last time, or null the first time.
  draw(state) {
    const { B } = this, { marks, view: f, now = 0 } = state, done = !!state.done, shade = done ? groundOf(B, f.side) : marks.squares;
    const change = this.last && !this.opts.still ? this.#change(state, shade, done) : null; this.f = f;
    this.svg.classList.toggle('done', done);
    this.squareEls.forEach((el, q) => {
      if (B.gone(Math.floor(q / B.C), q % B.C)) return;
      const ground = !shade[q] ? 'bare' : shade[q] === INSIDE ? 'lawn' : shade[q] === OUTSIDE ? 'gravel' : 'tint' + (COLOURS.indexOf(shade[q]) - 2), old = this.was[q]; if (old === ground) return;
      el.setAttribute('fill', `url(#${this.id}-${this.was[q] = ground})`); if (change) this.#cover(q, old, change.ground.get(q));
    });
    const deg = new Uint8Array(B.posts); let cross = '', look = '';
    B.sides.forEach((s, e) => {
      const v = marks.sides[e], here = v === HEDGE; if (here) s.posts.forEach(p => deg[p]++);
      if (here !== this.grown.has(e)) if (here) { this.#hedge(e); if (change) this.#grow(e, change.grown.get(e)?.back); } else this.#shrink(e, !!change);
      this.sideEls[e].classList.toggle('gone', here);
      if (v === OPEN && !done) { const [x, y] = this.mid(e); cross += `<path d="M${x - 7} ${y - 7}l14 14m0-14l-14 14"/>`; }
    });
    this.postEls.forEach((el, p) => el.classList.toggle('gone', deg[p] > 1 && !this.opts.still));
    if (!done) marks.lines.forEach((v, i) => { if (v) { look += this.#pair(i); } });
    this.#put('crosses', cross); this.#put('looks', look);

    // Broken rules, if wanted: the newest few, and always the one the line speaks of.
    const fuss = new Map(), dark = new Map(); let alarm = '';
    (state.breaches ?? []).forEach((b, k) => {
      const at = k === now, dim = at ? '' : ' other'; if (!at && k >= SHOWN) return;
      if (b.kind === 'post-crowded') alarm += this.#branch(b.post, f.side, dim);
      else if ('post' in b) { const [x, y] = this.post(b.post); alarm += `<circle class="ring${dim}" cx="${x}" cy="${y}" r="21"/>`; }
      else if ('person' in b) fuss.set(b.person, at);
      else if ('rose' in b) dark.set(b.rose, at);
      else if ('line' in b && !B.lines[b.line].sides.some(e => f.side[e] === HEDGE)) for (const j of b.over ? [b.over] : B.lines[b.line].by.filter(j => f.view[j] === 1)) { const [x, y] = this.#meet(b.line, j); alarm += `<circle class="ring${dim}" cx="${x}" cy="${y}" r="26"/>`; }
      else if ('line' in b) for (const e of B.lines[b.line].sides) { if (f.side[e] === HEDGE) { const [x, y] = this.mid(e); alarm += `<circle class="ring${dim}" cx="${x}" cy="${y}" r="26"/>`; } }
      else { const d = b.sides.map(e => { const s = B.sides[e]; return `M${X(s.c)} ${X(s.r)}${s.flat ? 'h' : 'v'}100`; }).join(''); alarm += `<g class="branch loop${dim}"><path class="under" d="${d}"/><path d="${d}"/></g>`; }
    });
    this.#put('alarm', alarm);
    for (const [els, map] of [[this.personEls, fuss], [this.roseEls, dark]]) els.forEach((el, i) => { el.classList.toggle('fussed', map.has(i)); el.classList.toggle('other', map.get(i) === false); });
    this.#people(f, state, change);
    if (done && !this.text.blossoms) this.#put('blossoms', this.#blossoms(f.side, change ? this.newest : -1));
    if (!done && this.text.blossoms) { this.#put('blossoms', ''); this.skip(); }
    if (this.looking >= 0) this.light(this.looking, true);
    this.last = { marks: { squares: marks.squares.slice(), sides: marks.sides.slice(), lines: marks.lines.slice() }, shade: shade.slice(), done };
    return change;
  }

  // ---- what is seen of a change ----
  #change({ course, marks }, shade, done) {
    const { B, last } = this, { C } = B, over = course?.squares ?? [], path = new Map((course?.sides ?? []).filter(s => s.to >= 0).map(s => [s.side, s]));
    const ground = new Map(), grown = new Map(), stands = new Set(), planted = [], closes = done && !last.done; let gone = 0, empty = 0;
    B.sides.forEach((s, e) => { const a = last.marks.sides[e] === HEDGE, b = marks.sides[e] === HEDGE; if (a && b) s.posts.forEach(p => stands.add(p)); else if (b) planted.push(e); else if (a) gone++; empty += (marks.sides[e] === OPEN) - (last.marks.sides[e] === OPEN); });
    // hedge grows the way the hand goes, or on from where hedge stands already
    const order = [...path.keys()]; planted.sort((x, y) => order.indexOf(x) - order.indexOf(y));
    for (const e of planted) {
      const { posts, flat } = B.sides[e], back = path.has(e) ? path.get(e).from === posts[1] : !stands.has(posts[0]) && stands.has(posts[1]); posts.forEach(p => stands.add(p));
      grown.set(e, { back, dir: flat ? [back ? -1 : 1, 0] : [0, back ? -1 : 1] }); this.newest = e;
    }
    const [mx, my] = closes ? this.mid(this.newest) : [0, 0], squares = [];
    for (let q = 0; q < B.squares; q++) {
      const own = marks.squares[q] !== last.marks.squares[q]; if (own) squares.push(q); if (shade[q] === last.shade[q]) continue;
      const k = over.indexOf(q), [a, b] = k > 0 ? [over[k - 1], q] : over.length > 1 ? [q, over[1]] : [q, q + 1], dx = b % C - a % C, dy = Math.floor(b / C) - Math.floor(a / C);
      ground.set(q, { dir: Math.abs(dx) + Math.abs(dy) === 1 ? [dx, dy] : [1, 0], at: closes ? 150 + Math.hypot(X(q % C + .5) - mx, X(Math.floor(q / C) + .5) - my) * 1.6 : 0 });      // the finished garden is mown from the last hedge on
    }
    return { ground, grown, gone, empty, squares, closes, people: [], ms: grown.size && !still() ? 200 : 0 };
  }

  // The old ground lies over the new and is wiped away in the direction of the stroke.
  #cover(q, old, { at, dir: [dx, dy] }) {
    this.covers.get(q)?.forEach(e => e.remove()); this.covers.delete(q); if (still()) return;
    const { C } = this.B, x = X(q % C), y = X(Math.floor(q / C)), all = [];
    const add = (tag, o) => { const e = document.createElementNS(NS, tag); for (const k in o) e.setAttribute(k, o[k]); this.g.covers.append(e); all.push(e); return e; };
    const end = () => { all.forEach(e => e.remove()); if (this.covers.get(q) === all) this.covers.delete(q); };
    const c = add('rect', { x, y, width: 100, height: 100, fill: `url(#${this.id}-${old})` }); c.style.transformOrigin = `${x + (dx < 0 ? 0 : 100)}px ${y + (dy < 0 ? 0 : 100)}px`;
    go(c, [{ transform: 'scale(1,1)' }, { transform: dx ? 'scale(0,1)' : 'scale(1,0)' }], { at: at - 30, ms: 170, ease: 'ease-out', then: end });
    this.covers.set(q, all);
  }
  #leaves(e) { return this.leaves[e] ??= hedgeLayers(this.B.sides[e].flat, e * 31 + this.B.C); }
  #hedge(e) {
    const s = this.B.sides[e], l = this.#leaves(e);
    this.grown.set(e, [l.mass, l.mass, l.dark, l.lit, l.light].map((d, i) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('transform', `translate(${X(s.c)} ${X(s.r)})`); this.g[LAYERS[i]].append(p); return p; }));
  }
  // A shoot runs from post to post, then the leaves unfold.
  #grow(e, back) {
    const { flat, r, c } = this.B.sides[e], [x, y] = back ? [X(c) + (flat ? 100 : 0), X(r) + (flat ? 0 : 100)] : [X(c), X(r)];
    const f = (along, wide, o) => ({ transform: `translate(${x}px,${y}px) scale(${flat ? along : wide},${flat ? wide : along}) translate(${back && flat ? -100 : 0}px,${back && !flat ? -100 : 0}px)`, ...o });
    const parts = this.grown.get(e);
    parts.moving = parts.map((p, i) => i < 2 ? go(p, [f(0, .35), f(1, .5, { offset: .55 }), f(1, 1.1, { offset: .85 }), f(1, 1)], { at: -25, ms: 200, ease: 'linear' }) : go(p, [f(.55, 0, { opacity: 0 }), f(1, 1, { opacity: 1 })], { at: 40 + i * 12, ms: 120 }));
  }
  #shrink(e, seen) {
    const parts = this.grown.get(e), { flat, r, c } = this.B.sides[e]; this.grown.delete(e);
    if (!seen || still()) { parts.forEach(p => p.remove()); return; }
    const x = X(c) + (flat ? 50 : 0), y = X(r) + (flat ? 0 : 50), f = (a, w, o) => ({ transform: `translate(${x}px,${y}px) scale(${flat ? a : w},${flat ? w : a}) translate(${flat ? -50 : 0}px,${flat ? 0 : -50}px)`, opacity: o });
    parts.moving?.forEach(a => a?.cancel()); parts.forEach((p, i) => { if (!i) return p.remove(); p.setAttribute('class', LAYERS[i]); this.g.going.append(p); go(p, [f(1, 1, 1), f(.9, .15, .7)], { ms: 120, ease: 'ease-in', then: () => p.remove() }); });
  }

  // ---- people ----
  #to(i, l) { const { a, flat } = this.B.lines[l]; return flat ? (a === i ? -90 : 90) : a === i ? 0 : 180; }
  // One pose: which way (0 is down the page), arms, and lifted a little when held by the hand.
  #pose(i, { mood, a, l, r }, held = false) {
    const el = this.personEls[i], s = el.style; for (const [k, v] of [['--l', l], ['--r', r]]) if (v === undefined) s.removeProperty(k); else s.setProperty(k, v + 'deg');
    const turn = this.angle[i] += ((a - this.angle[i]) % 360 + 540) % 360 - 180;                          // the short way round
    if (turn || held || el.dataset.mood) el.querySelector('.turn').style.transform = `rotate(${turn}deg)${held ? ' scale(1.14)' : ''}`;
    el.dataset.mood = mood;
  }
  #people(f, state, change) {
    const { B } = this, all = moods(B, f, { broken: state.people !== false });
    all.forEach(({ mood, to }, i) => {
      const key = mood + to.join(); if (this.mood[i] === key) return; const was = this.mood[i]; this.mood[i] = key;
      const el = this.personEls[i], still = B.people[i].need > 1 || B.people[i].stares, pose = this.stand[i] = { mood, a: to.length && !still ? this.#to(i, to[0]) : 0 };      // a guest with a number does not turn: the number stays upright
      if (mood === 'two' && !still) {                                // stands between them and points at both
        const [p, q] = to.slice(0, 2).map(l => this.#to(i, l)), d = ((q - p) % 360 + 540) % 360 - 180; pose.a = p + d / 2; pose.l = Math.abs(d / 2); pose.r = -Math.abs(d / 2);
      }
      if (B.people[i].stares) { const a = (to.length === 1 ? this.#to(i, to[0]) : 0) * Math.PI / 180, on = to.length === 1 ? 1 : 0; el.querySelector('.pupils').style.transform = `translate(${Math.round(-Math.sin(a) * 4 * on)}px,${Math.round(Math.cos(a) * 3 * on)}px)`; }
      this.#pose(i, pose);
      if (!change) return;
      const head = el.querySelector('.head');
      if (mood === 'found') go(head, [{ transform: 'translateY(0)' }, { transform: 'translateY(6px)' }, { transform: 'translateY(0)' }], { at: 330, ms: 260, ease: 'ease-in-out', add: true });
      if (mood === 'two' || mood === 'nobody') go(head, [0, 38, -38, 30, 0].map(d => ({ transform: `rotate(${d}deg)` })), { at: 260, ms: mood === 'two' ? 900 : 1200, ease: 'ease-in-out', add: true });
      change.people.push({ person: i, mood, was: was.replace(/[\d,]/g, ''), lines: to, had: was.match(/\d+/g)?.map(Number) ?? [] });
    });
  }
  // A guest in the player's hand: { person, dx, dy: where the hand is from there, line: whom letting go would link, loose: or part }.
  // Turns with the hand at once, arm out, and something runs from hand to hand; when a line is caught, the other one turns back and the link is there.
  hold(h) {
    this.svg.classList.toggle('pulling', !!h);
    const was = this.held, [now, before] = [h, was].map(o => !o ? [] : [o.person, o.line >= 0 && !o.loose ? this.#other(o.line, o.person) : -1].filter(i => i >= 0)); this.held = h;
    for (const i of before) if (!now.includes(i)) { this.personEls[i].classList.remove('held'); this.#pose(i, this.stand[i]); }
    let rein = '', pull = '';
    if (h) {
      const pulls = h.dx !== undefined, caught = h.line >= 0, a = caught ? this.#to(h.person, h.line) : pulls ? Math.atan2(-h.dx, h.dy) * 180 / Math.PI : this.angle[h.person];
      now.forEach((i, k) => { this.personEls[i].classList.add('held'); this.#pose(i, this.B.people[i].need > 1 || this.B.people[i].stares ? { mood: 'waits', a: 0 } : { mood: pulls ? 'found' : 'waits', a: a + k * 180 }, !k); });
      const [x, y] = this.person(h.person), d = pulls ? Math.hypot(h.dx, h.dy) : 0;
      if (caught && h.loose) pull = this.#pair(h.line); else if (!caught && d > .56) { const t = this.#reach(h) * CELL; if (t > 53) rein = `<path d="M${x + h.dx / d * 53} ${y + h.dy / d * 53}L${x + h.dx / d * t} ${y + h.dy / d * t}"/>`; }
    }
    this.#put('pull', pull); this.#put('rein', rein);
  }
  // How far something held out from this person towards the hand gets, in squares: up to the first hedge.
  #reach({ person, dx, dy }) {
    const { B } = this, { r, c } = B.people[person], d = Math.hypot(dx, dy); let y = r, x = c;
    for (let t = 0; t < d; t += .02) {
      const v = Math.floor(r + .5 + dy / d * t), u = Math.floor(c + .5 + dx / d * t), out = v < 0 || u < 0 || v >= B.R || u >= B.C;
      if (v !== y && x >= 0 && x < B.C && this.f.side[B.sideAbove(Math.max(v, y), x)] === HEDGE || u !== x && y >= 0 && y < B.R && this.f.side[B.sideLeft(y, Math.max(u, x))] === HEDGE) return t - .16;
      if (out) return d; y = v; x = u;
    }
    return d;
  }
  #other(l, i) { const { a, b } = this.B.lines[l]; return a === i ? b : a; }
// The link is a line from hat to hat, over hands and shadows, and nothing else.
  #pair(i) { const l = this.B.lines[i], [x1, y1] = this.person(l.a), [x2, y2] = this.person(l.b), o = 34, d = l.flat ? `M${x1 + o} ${y1}H${x2 - o}` : `M${x1} ${y1 + o}V${y2 - o}`; return `<path class="rim" d="${d}"/><path class="couple${l.stare ? ' staring' : ''}" d="${d}"/>`; }
  // Where two lines cross.
  #meet(i, j) { const [l, m] = [i, j].map(k => this.B.lines[k]), [f, u] = l.flat ? [l, m] : [m, l]; return [this.person(u.a)[0], this.person(f.a)[1]]; }
  // Three pieces of hedge at one post are easily overlooked: each arm is lined out, on top of the leaves.
  #branch(p, side, dim) {
    const [x, y] = this.post(p), d = this.B.atPost[p].filter(e => side[e] === HEDGE).map(e => { const [mx, my] = this.mid(e); return `M${x} ${y}L${x + (mx - x) * .9} ${y + (my - y) * .9}`; }).join('');
    return `<g class="branch${dim}"><path class="under" d="${d}"/><path d="${d}"/><circle cx="${x}" cy="${y}" r="13"/></g>`;
  }

  // They lift their hats to each other.
  greet(l, at = 0) {
    const ms = 950; for (const i of [this.B.lines[l].a, this.B.lines[l].b]) {
      const el = this.personEls[i], $ = k => el.querySelector(k), hold = up => [{ ...up, offset: .28 }, { ...up, offset: .68 }], o = { at, ms, ease: 'ease-in-out' };
      if (!$('.hat')) continue;
      go($('.hat'), hold({ transform: 'translate(40px,14px) scale(1.07)' }), o); go($('.right'), hold({ transform: 'translate(27px,3px) rotate(-54deg)' }), o);
      go($('.right .reach'), hold({ transform: 'scaleY(1.3)' }), o); go($('.right .hand'), hold({ transform: 'translateY(8px)' }), o);
    }
  }
  // Somebody does something small. Only who waits, and only seldom: see main.js.
  fidget(i) {
    const el = this.personEls[i], c = el.querySelector('.spin'), h = el.querySelector('.hat');
    if (c) go(c, [{ transform: 'rotate(0)' }, { transform: 'rotate(45deg)' }], { ms: 2600, ease: 'ease-in-out' });
    else go(h, [0, 9, 9, -2, 0].map(d => ({ transform: `rotate(${d}deg)` })), { ms: 1300, ease: 'ease-in-out' });
  }

  // How far this person looks now. Bright as far as the ground is known to be open, fainter where hedge may still come.
  light(i, again = false) {
    if (i === this.looking && !again) return; this.looking = i; const g = this.g.light;
    if (i < 0) { g.classList.remove('on'); this.svg.classList.remove('lit'); return; }
    const [x, y] = this.person(i); let o = `<circle class="sure" cx="${x}" cy="${y}" r="46"/>`;
    for (const { dir: [dx, dy], far, sure, end, person } of looks(this.B, this.f, i)) {
      const reach = n => end === 'person' && n === far ? n * 100 - 44 : n * 100 + 50 - (n < far ? 0 : end === 'hedge' ? 9 : end === 'stare' ? 56 : 0);
      const beam = (a, b, cls) => { if (b <= a) return; for (const w of [27, 19, 11]) { const p = (t, s) => dx ? `${x + dx * t} ${y + s}` : `${x + s} ${y + dy * t}`; o += `<path class="${cls}" d="M${p(a, -w)}L${p(b, -w)}L${p(b, w)}L${p(a, w)}Z"/>`; } };
      const known = sure === far ? reach(far) : sure * 100 + 50; beam(32, known, 'sure'); if (known < reach(far)) beam(known, reach(far), 'maybe');
      if (person >= 0) { const [px, py] = this.person(person); o += `<circle class="${sure === far ? 'sure' : 'maybe'} met" cx="${px}" cy="${py}" r="45"/>`; }
    }
    this.#put('light', o); g.classList.add('on'); this.svg.classList.add('lit');
  }

  // ---- the finish ----
  // The hedge flowers from the place where it closed, both ways round, and meets on the far side.
  #blossoms(side, from) {
    const { B } = this, rnd = dice(11), start = from >= 0 ? from : side.indexOf(HEDGE); let at = B.sides[start].posts[1], came = start, o = '', k = 0; const posts = B.onPosts.length, half = posts / 2;
    do {
      const s = B.sides[came], [x, y] = this.mid(came), n = rnd() < .45 ? 2 : 1, way = (k <= half ? k : posts - k) / half;
      for (let i = 0; i < n; i++) { const t = rnd() * 84 - 42, w = rnd() * 12 - 7; o += `<g class="blossom" data-way="${way.toFixed(3)}">${blossom(x + (s.flat ? t : w), y + (s.flat ? w : t), 3.8 + rnd() * 1.6)}</g>`; }
      came = B.atPost[at].find(e => side[e] === HEDGE && e !== came); at = B.sides[came].posts[0] === at ? B.sides[came].posts[1] : B.sides[came].posts[0]; k++;
    } while (came !== start && k < posts);
    return o;
  }
  // closes, meets in ms; beats: [{ line, at }].
  finish({ closes, meets, beats }) {
    for (const b of this.g.blossoms.children) { b.style.transformBox = 'fill-box'; b.style.transformOrigin = 'center'; go(b, [{ opacity: 0, transform: 'scale(.2)' }, { opacity: 1, transform: 'scale(1.25)', offset: .6 }, { opacity: 1, transform: 'none' }], { at: closes + b.dataset.way * (meets - closes), ms: 420, ease: 'ease-out' }); }
    for (const { line, at } of beats) this.greet(line, at);
    this.personEls.forEach((el, i) => { const c = el.querySelector('.spin'); if (c) go(c, [{ transform: 'rotate(0)' }, { transform: 'rotate(90deg)' }], { at: meets - 100, ms: 900, ease: 'ease-in-out' }); });
  }
  skip() { for (const k of ['blossoms', 'going', 'covers']) this.g[k].getAnimations({ subtree: true }).forEach(a => a.finish()); for (const el of [...this.personEls, ...[...this.grown.values()].flat()]) el.getAnimations({ subtree: true }).forEach(a => a.finish()); }

  #shape(h) {
    let o = '';
    if (h?.square >= 0) o = `<rect x="${X(h.square % this.B.C) + 5}" y="${X(Math.floor(h.square / this.B.C)) + 5}" width="90" height="90" rx="9"/>`;
    if (h?.side >= 0) o += this.#pill(h.side);
    return o;
  }
  #pill(e) { const s = this.B.sides[e]; return s.flat ? `<rect class="pill" x="${X(s.c) + 6}" y="${X(s.r) - 15}" width="88" height="30" rx="15"/>` : `<rect class="pill" x="${X(s.c) - 15}" y="${X(s.r) + 6}" width="30" height="88" rx="15"/>`; }

  // Before the press. On a side it shows what the press would do: a faint sprig where hedge would grow, the hedge loosened where it would go.
  hover(h) {
    const key = h ? [h.square, h.side, h.clear, h.person].join('|') : ''; if (this.wasHover === key) return; this.wasHover = key;
    const s = this.B.sides[h?.side], l = s && !h.clear && this.#leaves(h.side), loose = h?.clear ? h.side : -1;
    this.g.hover.innerHTML = l ? `<g class="ghost" transform="translate(${X(s.c)} ${X(s.r)})"><path d="${l.mass}"/><path class="lit" d="${l.lit}"/></g>` : this.#shape(h);
    if (loose !== this.loose) { this.grown.get(this.loose)?.forEach(p => p.classList.remove('loose')); this.grown.get(this.loose = loose)?.forEach(p => p.classList.add('loose')); }
  }

  // Under a finger nothing can be seen: the place, larger, beside it. p in squares; side, square: what is meant now.
  loupe(p, side = -1, square = -1) {
    if (!p) { if (this.g.loupe.firstChild) this.g.loupe.innerHTML = ''; return; }
    const { px } = p, r = 52 * px * CELL, up = p.y - 100 * px > -.3, x = clamp(p.x, .2, this.B.C - .2) * CELL + (up ? 0 : (p.x > this.B.C / 2 ? -1 : 1) * 96 * px * CELL), y = up ? (p.y - 96 * px) * CELL : p.y * CELL, k = 1.5;
    if (!this.g.loupe.firstChild) this.g.loupe.innerHTML = `<circle class="glass"/><g clip-path="url(#${this.id}-lens)"><use href="#${this.id}-all"/><g class="target"></g></g><circle class="frame"/>`;
    const [glass, lens, frame] = this.g.loupe.children;
    for (const c of [glass, frame]) { c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', r); }
    lens.setAttribute('transform', `translate(${x} ${y}) scale(${r})`);
    const at = `scale(${k / r}) translate(${-p.x * CELL} ${-p.y * CELL})`; lens.children[0].setAttribute('transform', at); lens.children[1].setAttribute('transform', at);
    const key = side + ' ' + square; if (lens.children[1].dataset.at !== key) { lens.children[1].dataset.at = key; lens.children[1].innerHTML = side >= 0 ? this.#pill(side) : square < 0 ? '' : `<rect class="pill" x="${X(square % this.B.C) + 24}" y="${X(Math.floor(square / this.B.C)) + 24}" width="52" height="52" rx="12"/>`; }
  }
  cursor(q) {
    this.g.cursor.innerHTML = q < 0 ? '' : `<rect class="under" x="${X(q % this.B.C) + 3}" y="${X(Math.floor(q / this.B.C)) + 3}" width="94" height="94" rx="10"/><rect x="${X(q % this.B.C) + 3}" y="${X(Math.floor(q / this.B.C)) + 3}" width="94" height="94" rx="10"/>`;
  }
}

// Inside and outside of a finished loop.
function groundOf(B, side) {
  const shade = new Int8Array(B.squares + 1); shade[B.world] = OUTSIDE; const queue = [B.world];
  for (const q of queue) for (const e of B.atSquare[q]) { const [a, b] = B.sides[e].squares, o = a === q ? b : a; if (!shade[o]) { shade[o] = side[e] === HEDGE ? -shade[q] : shade[q]; queue.push(o); } }
  return shade;
}
