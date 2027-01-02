// Rules which the present marks already break. Only what can be seen on the board now, never a comparison
// with an answer: every entry here is true whatever the rest of the board turns out to be.
import { HEDGE, OPEN } from './board.js';

// f: as read(B, marks) gives it
export function breaches(B, f, marks) {
  const out = [];
  const deg = new Uint8Array(B.posts);
  B.onPosts.forEach(p => {
    const es = B.atPost[p];
    deg[p] = es.filter(e => f.side[e] === HEDGE).length;
    const left = es.filter(e => marks.sides[e] !== OPEN).length;
    if (deg[p] > 2) out.push({ kind: 'post-crowded', post: p });
    else if (left < 2) out.push({ kind: 'post-missed', post: p });
  });

  // A hedge that has closed although posts are left over; or several that have, of which all but the longest are pointed at.
  const met = new Uint8Array(B.posts), rings = [];
  for (let p = 0; p < B.posts; p++) if (deg[p] && !met[p]) {
    const ring = [p], sides = new Set(); met[p] = 1; let closed = true;
    for (let k = 0; k < ring.length; k++) {
      if (deg[ring[k]] !== 2) closed = false;
      for (const e of B.atPost[ring[k]]) if (f.side[e] === HEDGE) {
        sides.add(e);
        for (const q of B.sides[e].posts) if (!met[q]) { met[q] = 1; ring.push(q); }
      }
    }
    if (closed && ring.length < B.onPosts.length) rings.push([...sides]);
  }
  if (rings.length === 1) out.push({ kind: 'ring-short', sides: rings[0] });
  if (rings.length > 1) out.push({ kind: 'rings', count: rings.length, sides: rings.sort((a, b) => b.length - a.length).slice(1).flat() });

  B.people.forEach((p, i) => {
    const seen = p.lines.filter(l => f.view[l] === 1).length, maybe = p.lines.filter(l => f.view[l] === 0).length;
    if (p.kind === 'x') { if (seen) out.push({ kind: 'loner-seen', person: i }); return; }
    if (seen > p.need) out.push({ kind: 'sees-two', person: i });
    if (seen + maybe < p.need) out.push({ kind: 'sees-nobody', person: i });
  });

  marks.lines.forEach((v, l) => { if (v && f.view[l] === -1) out.push({ kind: 'couple-parted', line: l }); });
  B.lines.forEach((l, i) => { if (l.stare && f.view[i] === 1) for (const j of l.by) if (j > i && f.view[j] === 1) out.push({ kind: 'stares-cross', line: i, over: j }); });
  B.roses.forEach((r, i) => { if (r.lines.every(l => f.view[l] === -1)) out.push({ kind: 'rose-dark', rose: i }); });
  return out;
}

export const breachKey = b => `${b.kind} ${b.post ?? b.person ?? b.rose ?? (b.over ? b.line + ' ' + b.over : b.line) ?? b.sides.join()}`;
export function breachPlace(B, b) {                 // row and column, in squares
  if ('post' in b) return [Math.floor(b.post / (B.C + 1)), b.post % (B.C + 1)];
  if ('line' in b) { const p = B.people[B.lines[b.line].a], q = B.people[B.lines[b.line].b]; return [(p.r + q.r + 1) / 2, (p.c + q.c + 1) / 2]; }
  const o = 'person' in b ? B.people[b.person] : 'rose' in b ? B.roses[b.rose] : B.sides[b.sides[0]];
  return [o.r + .5, o.c + .5];
}
