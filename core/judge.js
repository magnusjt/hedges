// Is a finished hedge right? Told from the plain rules only, by walking the hedge and by looking
// from every person step by step. It shares no reasoning with the marks or the breaches.

export function judge(B, hedge) {
  const has = e => hedge[e] === 1 || hedge[e] === true;

  // One closed hedge through every post, once.
  for (let p = 0; p < B.posts; p++) if (B.atPost[p].filter(has).length !== 2) return false;
  let at = 0, came = -1, steps = 0;
  do {
    came = B.atPost[at].find(e => has(e) && e !== came);
    const [a, b] = B.sides[came].posts;
    at = a === at ? b : a;
    steps++;
  } while (at !== 0);
  if (steps !== B.posts) return false;

  // Whom does somebody on square r,c see in one direction? And over which roses?
  const look = (r, c, dr, dc) => {
    const roses = [];
    for (;;) {
      const side = dr ? B.sideAbove(dr > 0 ? r + 1 : r, c) : B.sideLeft(r, dc > 0 ? c + 1 : c);
      if (has(side)) return null;
      r += dr; c += dc;
      if (r < 0 || c < 0 || r >= B.R || c >= B.C) return null;
      const sign = B.rows[r][c];
      if (sign === 'r') roses.push(r + ',' + c);
      else if (sign !== '.') return { sign, roses };
    }
  };

  const crossed = new Set();
  for (let r = 0; r < B.R; r++) for (let c = 0; c < B.C; c++) {
    const sign = B.rows[r][c];
    if (sign === '.' || sign === 'r') continue;
    const seen = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dr, dc]) => look(r, c, dr, dc)).filter(Boolean);
    seen.forEach(s => s.roses.forEach(f => crossed.add(f)));
    if (sign === 'x' ? seen.length !== 0 : seen.length !== (sign === 'o' ? 1 : +sign) || seen.some(s => s.sign === 'x')) return false;
  }
  return B.roses.every(f => crossed.has(f.r + ',' + f.c));
}
