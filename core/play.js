// One game at one board: marks, unlimited undo and redo, and whether the hedge is right.
import { noMarks, copyMarks, read, hedgeOf } from './marks.js';
import { breaches, breachKey, breachPlace } from './breaches.js';
import { judge } from './judge.js';

const LISTS = ['squares', 'sides', 'lines'];                 // the order is that of the saves

export class Play {
  constructor(B, saved) {
    this.B = B; this.marks = noMarks(B); this.steps = []; this.at = 0;
    if (saved) this.#load(saved);
    this.#look();
  }

  #look() {
    this.done = judge(this.B, hedgeOf(this.marks)); this.view = read(this.B, this.marks);
    this.breaches = this.done ? [] : this.#newestFirst(breaches(this.B, this.view, this.marks));
  }

  // Broken rules: those the last step brought come first, the nearest to it before the others.
  #newestFirst(list) {
    if (list.length < 2 || !this.at) return list;
    const { B } = this, s = this.steps[this.at - 1], before = this.copy(); this.#move(s, 2, before);
    const had = new Set(breaches(B, read(B, before), before).map(breachKey)), centre = o => [o.r + .5, o.c + .5];
    const at = s[0] === 0 ? [Math.floor(s[1] / B.C) + .5, s[1] % B.C + .5] : s[0] === 1 ? [B.sides[s[1]].r + .25, B.sides[s[1]].c + .25] : centre(B.people[B.lines[s[1]].a]);
    const far = b => { const [r, c] = breachPlace(B, b); return Math.hypot(r - at[0], c - at[1]); };
    return list.map(b => ({ b, old: had.has(breachKey(b)), d: far(b) })).sort((x, y) => x.old - y.old || x.d - y.d).map(x => x.b);
  }

  // Everything one gesture changes is one step. `next` is a changed copy of the marks.
  commit(next) {
    const step = [];
    LISTS.forEach((k, n) => next[k].forEach((v, i) => { if (v !== this.marks[k][i]) step.push(n, i, this.marks[k][i], v); }));
    if (!step.length) return false;
    this.steps.length = this.at; this.steps.push(step);
    return this.redo();
  }
  #move(step, to, marks = this.marks) { for (let i = 0; i < step.length; i += 4) marks[LISTS[step[i]]][step[i + 1]] = step[i + to]; }
  undo() { if (!this.canUndo) return false; this.#move(this.steps[--this.at], 2); this.#look(); return true; }
  redo() { if (!this.canRedo) return false; this.#move(this.steps[this.at++], 3); this.#look(); return true; }
  get canUndo() { return this.at > 0; }
  get canRedo() { return this.at < this.steps.length; }
  get empty() { return LISTS.every(k => this.marks[k].every(v => !v)); }
  copy() { return copyMarks(this.marks); }
  // A garden once solved is over: what led there is forgotten. `over`: somewhere on the way, back or forth, it stood solved.
  forget() { this.steps = []; this.at = 0; }
  get over() { const m = noMarks(this.B); return this.done || this.steps.some(s => { this.#move(s, 3, m); return judge(this.B, hedgeOf(m)); }); }
  restart() { this.marks = noMarks(this.B); this.forget(); this.#look(); return true; }      // a new game: nothing to undo

  save() { return { board: this.B.rows.join('/'), steps: this.steps, at: this.at }; }
  // Older saves also hold tryings (list 3: the step at which one began, plus one), chalk (list 4) and "not a couple". What was only tried is dropped, the others are left out.
  #load(s) {
    if (s.board !== this.B.rows.join('/') || !Array.isArray(s.steps) || !(s.at >= 0 && s.at <= s.steps.length)) return;
    const steps = []; let trying = 0, at = s.at;
    s.steps.forEach((p, k) => { if (Array.isArray(p) && k < s.at) for (let j = 0; j < p.length; j += 4) if (p[j] === 3 && p[j + 1] === 0) trying = p[j + 3]; });
    if (trying > 0) at = Math.min(at, trying - 1);
    const old = trying > 0 ? s.steps.slice(0, at) : s.steps;
    for (const [k, p] of old.entries()) {
      if (!Array.isArray(p) || p.length % 4 || !p.every(Number.isInteger)) return;
      const step = [];
      for (let j = 0; j < p.length; j += 4) {
        let [n, i, a, b] = p.slice(j, j + 4); if (n === 3 || n === 4) continue;
        if (!LISTS[n] || !(i >= 0 && i < this.marks[LISTS[n]].length) || Math.abs(a) > (n ? 1 : 3) || Math.abs(b) > (n ? 1 : 3)) return;
        if (n === 2) { a = Math.max(0, a); b = Math.max(0, b); }
        if (a !== b) step.push(n, i, a, b);
      }
      if (step.length) steps.push(step); else if (k < (trying > 0 ? trying - 1 : s.at)) at--;
    }
    this.steps = steps; this.at = at; for (let k = 0; k < at; k++) this.#move(steps[k], 3);
  }
}
