// The board as it is printed: squares, posts, sides, people, and who stands in line with whom.
// Nothing here knows an answer.
//
// Rows of text: "." empty, "o" guest, "2" "3" guest who sees so many, "s" starer, "x" loner, "r" rose (a thing: it hides nobody).
// "_" is no square at all: a garden need not be a rectangle. It belongs to the world, and nobody looks across it. A side between two of them is `off`, a post among four of them is not in `onPosts`.
// Sides are numbered: first the horizontal ones row by row, then the upright ones row by row.
// Square number N (one past the last) stands for the world outside the garden.

export const INSIDE = 1, OUTSIDE = -1;
export const COLOURS = [INSIDE, OUTSIDE, 2, -2, 3, -3];      // what the player may colour squares with, in pairs: inside and outside, and four for drafts
export const HEDGE = 1, OPEN = -1;      // OPEN: marked as empty

export function readBoard(text) {
  const rows = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const R = rows.length, C = rows[0]?.length ?? 0;
  if (!R || rows.some(l => l.length !== C)) throw new Error('The rows of a board must be equally long.');
  if (rows.some(l => /[^._oxrs23]/.test(l))) throw new Error('Unknown sign on a board.');

  // No holes: the hedge could run with the hole on its inner side, and then the hole would not be of the world.
  const reached = new Set(), queue = []; const reach = (r, c) => { if (r >= -1 && c >= -1 && r <= R && c <= C && (rows[r]?.[c] ?? '_') === '_' && !reached.has(r + ',' + c)) { reached.add(r + ',' + c); queue.push([r, c]); } };
  reach(-1, -1); for (const [r, c] of queue) { reach(r - 1, c); reach(r + 1, c); reach(r, c - 1); reach(r, c + 1); }
  if (rows.some((l, r) => [...l].some((s, c) => s === '_' && !reached.has(r + ',' + c)))) throw new Error('A garden has no holes.');

  const N = R * C, posts = (R + 1) * (C + 1), across = (R + 1) * C;
  const square = (r, c) => r * C + c, gone = (r, c) => r < 0 || c < 0 || r >= R || c >= C || rows[r][c] === '_', ground = (r, c) => gone(r, c) ? N : square(r, c);
  const post = (r, c) => r * (C + 1) + c;
  const sideAbove = (r, c) => r * C + c;                  // upper side of square r,c (r may be R: the lower rim)
  const sideLeft = (r, c) => across + r * (C + 1) + c;    // left side of square r,c (c may be C: the right rim)

  const sides = [];
  for (let r = 0; r <= R; r++) for (let c = 0; c < C; c++)
    sides.push({ flat: true, r, c, posts: [post(r, c), post(r, c + 1)], squares: [ground(r - 1, c), ground(r, c)] });
  for (let r = 0; r < R; r++) for (let c = 0; c <= C; c++)
    sides.push({ flat: false, r, c, posts: [post(r, c), post(r + 1, c)], squares: [ground(r, c - 1), ground(r, c)] });

  const atPost = Array.from({ length: posts }, () => []);
  const atSquare = Array.from({ length: N + 1 }, () => []);
  sides.forEach((s, e) => { if (s.squares.every(q => q === N)) { s.off = true; return; } s.posts.forEach(p => atPost[p].push(e)); s.squares.forEach(q => atSquare[q].push(e)); });
  const onPosts = [...atPost.keys()].filter(p => atPost[p].length);

  const people = [], personAt = new Array(N).fill(-1), roses = [];
  rows.forEach((l, r) => [...l].forEach((kind, c) => {
    if (kind === 'r') roses.push({ r, c });
    else if (kind !== '.' && kind !== '_') { personAt[square(r, c)] = people.length; people.push({ r, c, kind: kind === 'x' ? 'x' : 'o', need: { x: 0, o: 1, s: 1 }[kind] ?? +kind, stares: kind === 's', lines: [] }); }
  }));

  // A line joins two people with nobody between them in a row or a column.
  const lines = [];
  people.forEach((p, a) => {
    for (const [dr, dc] of [[0, 1], [1, 0]]) {
      const crossed = [];
      for (let r = p.r, c = p.c; ;) {
        crossed.push(dr ? sideAbove(r + 1, c) : sideLeft(r, c + 1));
        r += dr; c += dc;
        if (gone(r, c)) break;
        const b = personAt[square(r, c)];
        if (b >= 0) {
          p.lines.push(lines.length); people[b].lines.push(lines.length);
          lines.push({ a, b, flat: !dr, sides: crossed, stare: p.stares || people[b].stares, by: [] });
          break;
        }
      }
    }
  });
  // by: the lines with a starer at one end which cross this one. Whoever is seen along one of them, nobody looks across it.
  const span = l => { const a = people[l.a], b = people[l.b]; return l.flat ? [a.r, a.c, b.c] : [a.c, a.r, b.r]; };
  for (const l of lines) { const [at, from, to] = span(l); l.by = lines.flatMap((m, j) => { if (!m.stare || m.flat === l.flat) return []; const [x, y, z] = span(m); return x > from && x < to && at > y && at < z ? [j] : []; }); }
  for (const f of roses) f.lines = lines.flatMap((l, i) => {
    const a = people[l.a], b = people[l.b];
    return (l.flat ? a.r === f.r && a.c < f.c && b.c > f.c : a.c === f.c && a.r < f.r && b.r > f.r) ? [i] : [];
  });

  return {
    rows, R, C, squares: N, world: N, posts, onPosts, gone, sides, atPost, atSquare, people, personAt, lines, roses,
    square, post, sideAbove, sideLeft,
  };
}

export const squareName = (B, q) => String.fromCharCode(65 + q % B.C) + (Math.floor(q / B.C) + 1);
export const personName = (B, i) => squareName(B, B.square(B.people[i].r, B.people[i].c));
