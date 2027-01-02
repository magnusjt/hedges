// Is a finished hedge right? Told from the plain rules only, by walking the hedge and by looking
// from every person step by step. It shares no reasoning with the marks or the breaches.

export function judge(B, hedge) {
  const has = e => hedge[e] === 1 || hedge[e] === true;

  // One closed hedge through every post, once.
  const posts = B.atPost.flatMap((es, p) => es.length ? [p] : []);      // where the garden is not a rectangle some posts are not there
  if (!posts.length || B.sides.some((s, e) => s.off && has(e)) || posts.some(p => B.atPost[p].filter(has).length !== 2)) return false;
  let at = posts[0], came = -1, steps = 0;
  do {
    came = B.atPost[at].find(e => has(e) && e !== came);
    const [a, b] = B.sides[came].posts;
    at = a === at ? b : a;
    steps++;
  } while (at !== posts[0]);
  if (steps !== posts.length) return false;

  // Whom does somebody on square r,c see in one direction? And over which roses?
  const look = (r, c, dr, dc) => {
    const roses = [];
    for (;;) {
      const side = dr ? B.sideAbove(dr > 0 ? r + 1 : r, c) : B.sideLeft(r, dc > 0 ? c + 1 : c);
      if (has(side)) return null;
      r += dr; c += dc;
      if (r < 0 || c < 0 || r >= B.R || c >= B.C) return null;
      const sign = B.rows[r][c]; if (sign === '_') return null;
      if (sign === 'r') roses.push(r + ',' + c);
      else if (sign !== '.') return { sign, roses, r, c };
    }
  };
  if (B.rows.some(l => l.includes('s'))) return staring(B, look);

  const crossed = new Set();
  for (let r = 0; r < B.R; r++) for (let c = 0; c < B.C; c++) {
    const sign = B.rows[r][c];
    if (sign === '.' || sign === '_' || sign === 'r') continue;
    const seen = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dr, dc]) => look(r, c, dr, dc)).filter(Boolean);
    seen.forEach(s => s.roses.forEach(f => crossed.add(f)));
    if (sign === 'x' ? seen.length !== 0 : seen.length !== (sign === 'o' ? 1 : +sign) || seen.some(s => s.sign === 'x')) return false;
  }
  return B.roses.every(f => crossed.has(f.r + ',' + f.c));
}

// With starers: every open look is laid out on the squares it passes over, and the stares are tried out, each one on or off. On exactly when no other stare that is on passes over one of its squares;
// any other look is cut by every stare that is on. Right if in one of these ways everybody sees as many as they should.
function staring(B, look) {
  const open = [];
  for (let r = 0; r < B.R; r++) for (let c = 0; c < B.C; c++) if (!'._r'.includes(B.rows[r][c])) for (const [dr, dc] of [[0, 1], [1, 0]]) {
    const o = look(r, c, dr, dc); if (!o) continue; const over = new Set(); for (let y = r + dr, x = c + dc; y !== o.r || x !== o.c; y += dr, x += dc) over.add(y * B.C + x);
    open.push({ ends: [r * B.C + c, o.r * B.C + o.c], over, roses: o.roses, stare: B.rows[r][c] === 's' || o.sign === 's' });
  }
  const meets = (a, b) => a !== b && [...a.over].some(q => b.over.has(q)), stares = open.filter(o => o.stare), want = { o: 1, s: 1, x: 0, 2: 2, 3: 3 };
  const right = on => {
    const seen = open.filter(o => !on.some(s => meets(o, s))); if (stares.some(s => seen.includes(s) !== on.includes(s))) return false;
    for (let q = 0; q < B.squares; q++) { const sign = B.rows[Math.floor(q / B.C)][q % B.C]; if (sign in want && seen.filter(o => o.ends.includes(q)).length !== want[sign]) return false; }
    return B.roses.every(f => seen.some(o => o.roses.includes(f.r + ',' + f.c)));
  };
  const free = stares.filter(s => !stares.some(t => meets(s, t))), rest = stares.filter(s => !free.includes(s));      // one that no other can cut is on
  for (let m = 0; m < 2 ** rest.length; m++) if (right([...free, ...rest.filter((_, k) => m >> k & 1)])) return true;
  return false;
}
