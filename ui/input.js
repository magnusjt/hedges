// Mouse, touch and keyboard. With Hedge in hand a side is hedge and a drag from a guest towards another links the two; the middle of a square means nothing.
// With a colour in hand every press is on a square, wherever in it, and a drag paints.
// Each gesture becomes changed marks and is handed over as one step.
import { COLOURS, HEDGE, OPEN, squareName, personName } from '../core/board.js';
import { CELL } from './art.js';
import { aim as aimAt, doubtful, Stroke, ZONE, WIDE, fingerZone, towards } from './aim.js';

const HOLD = 420;         // a finger held so long on a side marks it as empty; on somebody it asks how far they see
const SLACK = { mouse: 3, touch: 8 };       // pixels a hand may tremble before a press becomes a stroke
const LOUPE = 130;        // a finger resting so long is looking for its place: the picture beside it opens; sooner when it stands between two targets
const DOUBT = 80;
const WAYS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
const WASD = { KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight' };

export const NAMES = ['Inside', 'Outside', 'Blue', 'Orange', 'Violet', 'Yellow'];      // of COLOURS

// host: { el, view, play, pen, byKey(), preview(marks|null, course, last), commit(marks, course), say(text), read(text), look(person), greet(square) }
// course: the way the hand went, { sides: [{ side, from, to }] } or { squares: [...] }, for the direction in which things grow.
export function listen(host) {
  const { el, view } = host, { B } = view, off = new AbortController(), on = (t, k, f) => t.addEventListener(k, f, { signal: off.signal });
  const play = () => host.play;
  let g = null, cursor = -1, last = B.rows.join('').search(/[^_]/), asking = false;
  let hot = null, fresh = null;      // what the pointer is on; and the place just pressed, which offers nothing before the pointer has left it

  const at = ev => { const b = view.svg.getBoundingClientRect(), k = (B.C * CELL + 2 * view.band) / b.width; return { x: ((ev.clientX - b.x) * k - view.band) / CELL, y: ((ev.clientY - b.y) * k - view.band) / CELL, px: k / CELL }; };
  const clampTo = (v, max) => Math.max(0, Math.min(max, v));
  const squareAt = ({ x, y }) => B.gone(Math.floor(y), Math.floor(x)) ? -1 : B.square(Math.floor(y), Math.floor(x));
  const personOn = q => q >= 0 ? B.personAt[q] : -1, guestOn = q => { const i = personOn(q); return i >= 0 && B.people[i].kind !== 'x' ? i : -1; }, guestAt = p => guestOn(squareAt(p));
  const other = (l, i) => B.lines[l].a === i ? B.lines[l].b : B.lines[l].a;
  // The line from a guest to the nearest person that way, if the two can be linked or are: no loner, and no hedge between. Whether it is right is not asked.
  const partner = (i, [dr, dc]) => {
    const { marks } = play(), l = B.people[i].lines.find(l => { const o = B.people[other(l, i)], p = B.people[i]; return o.kind !== 'x' && Math.sign(o.r - p.r) === dr && Math.sign(o.c - p.c) === dc; });
    return l === undefined || !marks.lines[l] && B.lines[l].sides.some(e => marks.sides[e] === HEDGE) ? -1 : l;
  };
  // The light of a look comes when the pointer rests on somebody, not when it passes.
  let resting = 0, lit = -1; const gaze = (i, wait = 0) => { if (i === lit) return; lit = i; clearTimeout(resting); if (i < 0 || !wait) host.look(i); else { host.look(-1); resting = setTimeout(() => host.look(i), wait); } };

  // What would a press here mean? The same question before the press, at the press and during a stroke, so the answer is the same.
  const zone = (p, mouse) => q => personOn(q) < 0 ? WIDE : mouse ? ZONE : fingerZone(1 / p.px);
  const aim = (p, mouse, was) => { if (!host.pen) return aimAt(B, p, was, { zone: zone(p, mouse) }); const q = squareAt(p); return q < 0 ? null : { square: q }; };

  // A stroke along the sides says one thing. Begun where no hedge stands it draws. Begun on hedge it removes, unless it goes straight on to where none stands:
  // then somebody is carrying the hedge on from its end. The right button marks as empty, or takes that away again if it began on such a mark.
  function lay(sides, right) {
    const m = play().copy(), was = play().marks.sides, [first, second] = sides; if (first === undefined) return m;
    if (right) { const v = was[first] === OPEN ? 0 : OPEN; sides.forEach((e, k) => { if (!k || was[e] !== HEDGE) m.sides[e] = v; }); return m; }
    const clear = was[first] === HEDGE && (second === undefined || was[second] === HEDGE);
    for (const e of sides) if (!clear) m.sides[e] = HEDGE; else if (was[e] === HEDGE) m.sides[e] = 0;
    return m;
  }
  // The colour in hand, or none if the first square has it already; a drag gives all squares what the first one gets. The right button has the other colour of the pair.
  function colour(over, right, pen = host.pen) {
    const m = play().copy(), v = right ? -pen : pen; if (!pen) return m;
    const to = m.squares[over[0]] === v ? 0 : v; for (const q of over) m.squares[q] = to; return m;
  }
  function link(l) { const m = play().copy(); m.lines[l] = m.lines[l] ? 0 : 1; return m; }

  // What is meant now: { sides, path } or { squares }. A finger may slide from a side to a middle (slid) or from a middle to a side (turn) before it lifts.
  const meant = () => g.stroke ? g.stroke.sides.length || !(g.slid >= 0) ? { sides: g.stroke.sides, path: g.stroke.path } : { squares: [g.slid] } : g.turn >= 0 ? { sides: [g.turn], path: [{ side: g.turn }] } : { squares: g.over };
  const result = () => { const { sides, squares } = meant(); return sides ? lay(sides, g.right) : colour(squares, g.right); };
  const course = () => { const { path, squares } = meant(); return path ? { sides: path } : { squares }; };
  const preview = () => host.preview(result(), course());

  on(el, 'pointerdown', ev => {
    if (g || !ev.isPrimary || ev.button > 2 || ev.button === 1) return;
    if (play().done) { if (!ev.button) host.greet(squareAt(at(ev))); return; }
    const p = at(ev), mouse = ev.pointerType === 'mouse', a = aim(p, mouse, mouse ? hot : null);
    ev.preventDefault(); el.focus({ preventScroll: true }); cursor = -1; asking = false; view.cursor(-1); view.hover(null); gaze(-1);
    if (!a) return;
    el.setPointerCapture(ev.pointerId);
    { const r = clampTo(Math.floor(p.y), B.R - 1), c = clampTo(Math.floor(p.x), B.C - 1); if (!B.gone(r, c)) last = B.square(r, c); }               // where the keys go on
    const me = g = { id: ev.pointerId, mouse, right: ev.button === 2 || ev.ctrlKey, last: p, start: p, home: squareAt(p), slack: SLACK[mouse ? 'mouse' : 'touch'] * p.px };      // Ctrl and click is the right button of a Mac
    if (a.side >= 0) g.stroke = new Stroke(B, a.side, p, { zone: zone(p, mouse) }); else { g.over = [a.square]; g.guest = g.right || host.pen ? -1 : guestOn(a.square); }
    if (!mouse && !host.pen) {
      g.peep = setTimeout(() => { if (g === me) { g.loupe = true; loupe(); } }, doubtful(B, p, { zone: zone(p) }) ? DOUBT : LOUPE);
      g.wait = setTimeout(() => {
        if (g !== me || g.moved) return;
        if (g.stroke) { navigator.vibrate?.(12); g.right = g.held = true; preview(); loupe(); }
        else if (personOn(a.square) >= 0) { g.looking = true; loupe(); view.hold(null); host.preview(null); gaze(personOn(a.square)); }
      }, HOLD);
    }
    if (g.guest >= 0) view.hold({ person: g.guest }); else preview();                         // a guest may be about to be linked: the colour waits for the release
  });
  // With the picture open the smallest slide counts, if it comes to another target.
  const strays = p => { const { sides, squares } = meant(), t = aim(p, false, sides ? { side: sides[0] } : { square: squares[0] }); return t && (sides ? t.side !== sides[0] : t.square !== squares[0]); };
  const loupe = () => { if (g?.pull) { if (!g.mouse) view.loupe(beside()); return; } if (!g?.loupe) return; const { sides = [], squares = [] } = meant(); view.loupe(sides.length + squares.length < 2 && !g.looking ? g.here ?? g.last : null, sides[0] ?? -1, -1); };      // whoever draws on needs it no more

  on(el, 'pointermove', ev => {
    const p = at(ev);
    if (!g) { if (ev.pointerType === 'mouse') point(p); return; }
    if (ev.pointerId !== g.id || g.looking && !(g.guest >= 0)) return;
    if (!g.moved) { if (Math.hypot(p.x - g.start.x, p.y - g.start.y) < g.slack && !(g.loupe && !(g.guest >= 0) && strays(p))) return; g.moved = true; if (g.looking) { g.looking = false; gaze(-1); } }
    // a quick finger sends several places in one event; without them corners would be cut
    const all = ev.getCoalescedEvents?.() ?? []; let more = false; for (const e of all.length ? all : [ev]) more = follow(at(e)) || more;
    g.here = p; if (more) preview(); loupe();
  });
  // Before the press: the thing under the pointer shows what a press would do.
  function point(p) {
    if (play().done) { gaze(-1); return view.hover(null); }
    hot = aim(p, true, hot); if (!hot || hot.side >= 0) gaze(-1);
    if (fresh) { if (hot && hot.side === fresh.side && hot.square === fresh.square && Math.hypot(p.x - fresh.x, p.y - fresh.y) < .3) return view.hover(null); fresh = null; }
    if (hot?.square >= 0) gaze(personOn(hot.square), 160);
    view.hover(!hot ? null : hot.side >= 0 ? { side: hot.side, clear: play().marks.sides[hot.side] === HEDGE } : host.pen ? { square: hot.square } : guestOn(hot.square) >= 0 ? { square: hot.square, person: guestOn(hot.square) } : null);
  }
  // Held by the hand, a guest turns to where it goes. Near one of the four directions that lead to another guest the link is there, and letting go keeps it.
  const seek = (i, p) => { g.turn = g.slid = -1; g.guest = i; g.stroke = null; g.line = -1; g.pull = true; host.preview(null); return pull(p); };
  function pull(p) {
    const i = g.guest, { r, c } = B.people[i], dx = p.x - c - .5, dy = p.y - r - .5, was = g.line, way = towards(dx, dy, was >= 0 ? g.way : null);
    g.way = way; g.line = way ? partner(i, way) : -1; g.last = p;
    if (g.line !== was) host.preview(g.line >= 0 ? link(g.line) : null);
    view.hold({ person: i, dx, dy, line: g.line, loose: g.line >= 0 && !!play().marks.lines[g.line] }); return false;
  }
  // Under a finger: the guest one has come to, or the one held as long as the finger is on it.
  function beside() {
    const { px } = g.last, near = i => { const x = B.people[i].c + .5, y = B.people[i].r + .5; return Math.hypot(x - g.last.x, y - g.last.y) < 1 ? { x, y, px } : null; };
    return g.line >= 0 && near(other(g.line, g.guest)) || near(g.guest);
  }
  function follow(p) {
    if (g.pull) return pull(p);
    if (g.stroke) {
      const slow = g.held; if (slow) g.held = g.right = false;                  // held, then drawn after all: a slow start
      const more = g.stroke.move(p);
      // Begun on a guest but a little too near the edge, and drawn across the squares: that is a drag to a partner.
      const from = g.right ? -1 : guestOn(g.home), to = guestAt(p), across = from >= 0 && squareAt(p) !== g.home;
      const met = across && to >= 0 && g.stroke.sides.length < 2 && B.people[from].lines.some(l => other(l, from) === to) && Math.max(Math.abs(p.x % 1 - .5), Math.abs(p.y % 1 - .5)) < .36;
      if (!met && (!across || g.stroke.sides.length)) { const was = g.slid; g.slid = g.mouse || g.stroke.sides.length ? -1 : squareAt(p); g.last = p; return more || slow || g.slid !== was; }
      return seek(from, p);
    }
    if (g.guest >= 0) return seek(g.guest, p);
    if (!g.mouse && g.loupe && g.over.length < 2) {
      const was = g.turn ?? -1; g.turn = aim(p, false, was >= 0 ? { side: was } : { square: g.over[0] })?.side ?? -1;
      if (g.turn >= 0 || was >= 0 && squareAt(p) === g.over[0]) return g.turn !== was;
    }
    // walk along the way the pointer went, so that a quick stroke leaves no gaps; turning back takes away again
    const n = Math.ceil(Math.hypot(p.x - g.last.x, p.y - g.last.y) / .2) || 1; let more = false;
    for (let k = 1; k <= n; k++) {
      const s = { x: g.last.x + (p.x - g.last.x) * k / n, y: g.last.y + (p.y - g.last.y) * k / n }, q = squareAt(s); if (q < 0) continue;
      if (Math.max(Math.abs(s.x % 1 - .5), Math.abs(s.y % 1 - .5)) > .44) continue;       // only just touched: a hand along the edge does not mean the next row
      if (q === g.over.at(-2)) { g.over.pop(); more = true; } else if (!g.over.includes(q)) { g.over.push(q); more = true; }
    }
    g.last = p; return more;
  }

  on(el, 'pointerup', ev => {
    if (!g || ev.pointerId !== g.id) return;
    const p = at(ev), was = g; clearTimeout(was.wait); clearTimeout(was.peep); view.loupe(null); gaze(-1);
    if (was.looking) { g = null; return; }
    if (was.pull) { g = null; if (was.line >= 0) { host.preview(null, null, true); host.commit(link(was.line)); } view.hold(null); if (was.mouse) { hot = aim(p, true, hot); fresh = { ...p, ...hot }; } return; }
    const m = result(), way = course(); g = null; view.hover(null); view.hold(null); host.preview(null, way, true);
    if (was.mouse) { hot = aim(p, true, hot); fresh = { ...p, ...hot }; } host.commit(m, way);
  });
  const drop = () => { if (g) { clearTimeout(g.wait); clearTimeout(g.peep); g = null; host.preview(null); view.hold(null); view.hover(null); view.loupe(null); gaze(-1); } };
  on(el, 'pointercancel', drop); on(el, 'lostpointercapture', drop);
  on(el, 'pointerleave', () => { hot = null; if (!g) { view.hover(null); gaze(-1); } });
  on(el, 'contextmenu', ev => ev.preventDefault());
  // One finger on the garden draws: it never scrolls, nor pulls the page down to load it again. Two fingers may still pinch.
  el.addEventListener('touchmove', ev => { if (ev.touches.length === 1 && ev.cancelable) ev.preventDefault(); }, { passive: false });

  // ---- keyboard ----
  function describe(q) {
    const { marks, view: { side } } = play(), i = personOn(q), r = Math.floor(q / B.C), c = q % B.C, out = [squareName(B, q)];
    if (i >= 0) out.push(B.people[i].kind === 'x' ? 'loner' : B.people[i].need > 1 ? `guest who sees ${B.people[i].need}` : B.people[i].stares ? 'starer' : 'guest'); else if (B.roses.some(p => p.r === r && p.c === c)) out.push('rose');
    if (marks.squares[q]) out.push(NAMES[COLOURS.indexOf(marks.squares[q])].toLowerCase());
    const near = [['above', B.sideAbove(r, c)], ['right', B.sideLeft(r, c + 1)], ['below', B.sideAbove(r + 1, c)], ['left', B.sideLeft(r, c)]];
    for (const [v, t] of [[HEDGE, 'hedge '], [OPEN, 'empty ']]) { const which = near.filter(([, e]) => side[e] === v).map(n => n[0]).join(', '); if (which) out.push(t + which); }
    if (i >= 0) for (const l of B.people[i].lines) if (marks.lines[l]) out.push('marked as seeing ' + personName(B, B.lines[l].a === i ? B.lines[l].b : B.lines[l].a));
    return out.join(', ');
  }
  const show = () => { view.cursor(cursor); gaze(play().done ? -1 : personOn(cursor)); host.read(describe(cursor)); };
  on(el, 'focus', () => { if (host.byKey() && cursor < 0 && !g) { cursor = last; show(); } });
  on(el, 'blur', () => { if (cursor >= 0) last = cursor; cursor = -1; if (asking) view.hold(null); asking = false; view.cursor(-1); if (!g) gaze(-1); });

  on(el, 'keydown', key);
  function key(ev) {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const arrow = WAYS[ev.key], side = WASD[ev.code], k = ev.key.toLowerCase();
    if (!arrow && !side && ![' ', 'enter', 'c'].includes(k) || play().done) return;
    ev.preventDefault();
    if (cursor < 0) { cursor = last; show(); if (arrow) return; }
    const r = Math.floor(cursor / B.C), c = cursor % B.C;
    if (asking && arrow) {
      const l = partner(B.personAt[cursor], arrow); asking = false; view.hold(null);
      if (l < 0) return host.say('No guest in line there.');
      host.commit(link(l)); return show();
    }
    if (asking) { asking = false; view.hold(null); }
    if (arrow) { let y = r + arrow[0], x = c + arrow[1]; while (y >= 0 && x >= 0 && y < B.R && x < B.C && B.gone(y, x)) { y += arrow[0]; x += arrow[1]; } if (!B.gone(y, x)) cursor = B.square(y, x); return show(); }      // over a gap in the garden
    if (side) {
      const e = { ArrowUp: B.sideAbove(r, c), ArrowDown: B.sideAbove(r + 1, c), ArrowLeft: B.sideLeft(r, c), ArrowRight: B.sideLeft(r, c + 1) }[side];
      host.commit(lay([e], ev.shiftKey), { sides: [{ side: e }] }); return show();
    }
    if (k === 'c') { if (guestOn(cursor) >= 0) { asking = true; view.hold({ person: guestOn(cursor) }); host.say('Arrow key towards the other guest.'); } return; }
    host.commit(colour([cursor], ev.shiftKey, host.pen || COLOURS[0]), { squares: [cursor] }); show();
  }

  return { key, stop: () => { drop(); off.abort(); } };
}
