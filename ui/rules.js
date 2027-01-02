// The rules, and one solved example beside them.
import { readBoard } from '../core/board.js';
import { noMarks, read } from '../core/marks.js';
import { BoardView } from './board-view.js';
import { items } from './pictures.js';

const has = (B, k) => k === '_' ? B.rows.some(l => l.includes('_')) : k === 'r' ? B.roses.length > 0 : k === 'n' ? B.people.some(p => p.need > 1) : k === 's' ? B.people.some(p => p.stares) : B.people.some(p => p.kind === k);
export const rulesText = B => [
  'Draw a single closed loop of hedge along the dotted lines, visiting every post (brown dot) exactly once.',
  `Guests (straw hats) ${has(B, 'x') ? 'and loners (parasols) ' : ''}may be inside or outside the loop. They see horizontally and vertically until their view is blocked by the hedge or by another person.${has(B, '_') ? ' Where the garden has no square, nobody can see across.' : ''}`,
  `Every guest${has(B, 'n') ? ' without a number' : ''} sees exactly one other guest${has(B, 'x') ? ', and no loners' : ''}.`,
  ...has(B, 'n') ? [`A guest with a number sees exactly that many guests${has(B, 'x') ? ', and no loners' : ''}.`] : [],
  ...has(B, 'x') ? ['Loners see no one.'] : [],
  ...has(B, 'r') ? ['Every rose lies between at least one pair of guests who see each other along its row or column. Roses do not block the view.'] : [],
  ...has(B, 's') ? [`A starer (eyes on the hat) is a guest who sees exactly one other guest. No one else${has(B, 'x') ? ', guest or loner,' : ''} can see across the line between those two.`] : [],
];
export const CONTROLS = ['Click between two posts to draw or remove hedge. Drag to draw more.', 'Right-click between two posts to mark that there is no hedge.', 'Drag from one guest to another to mark that they see each other.', 'Choose a colour, then click squares or drag over them. The same colour again removes it. The colours in the second row are for drafts and mean whatever you like.', 'Hover the mouse over a guest to see how far they see.'];
export const TOUCH = ['Tap between two posts to draw or remove hedge. Drag to draw more.', 'Hold between two posts to mark that there is no hedge.', 'Drag from one guest to another to mark that they see each other.', 'Choose a colour, then tap squares or drag over them. The same colour again removes it. The colours in the second row are for drafts and mean whatever you like.', 'Hold your finger on a guest to see how far they see.'];
export const KEYS = [['Arrows', 'Move.'], ['W A S D', 'Draw or remove hedge on that side of the square. With Shift: mark that there is no hedge.'], ['C', 'Then an arrow: mark that two guests see each other.'], ['1', 'Hedge.'], ['2 3', 'Inside, outside.'], ['4 5 6 7', 'Draft colours.'], ['Space', 'Colour the square. With Shift: the other of the pair.'], ['Z Y', 'Undo, redo. Hold for more.'], ['Enter', 'Next garden.'], ['Esc', 'All gardens.']];
export const SOURCES = 'Loops that pass every point, after Naoki Inaba; fences that block the view, as in Unsichtbare Zäune and Corral; pairing by sight, as in Toichika.';

// The squares inside the loop; `#` or a capital. Each is a right finish by the judge (tested).
export const EXAMPLES = { '': ['O###O', '#o.o#', '##.##'], x: ['O###O', '#o.o#', '#X.##'], r: ['O###O', '#oro#', '##.##'], xr: ['O###O', '#oro#', '#X.##'], n: ['O#T#O', '#o.o#', '##.##'], nx: ['O#T#O', '#o.o#', '#X.##'], nr: ['O#T#O', '#oro#', '##.##'], nxr: ['O#T#O', '#oro#', '#X.##'],
  s: ['O.S##', '#.#..', 'O###O', '..#.#', '##O.O'], xs: ['O###O', '..X..', 'S###O', '..X..', 'O###O'], ns: ['O.S##', '#.#..', 'O###O', '..#.#', 'O#T.O'], nxs: ['OT##O', '..X..', 'S###O', '..X..', 'O###O'],
  rs: ['O###O', '..#..', 'S#R#O', '..#..', 'O###O'], xrs: ['O###O', '..X..', 'S#R#O', '..X..', 'O###O'], nrs: ['OT##O', '..#..', 'S#R#O', '..#..', 'O###O'], nxrs: ['OT##O', '..X..', 'S#R#O', '..X..', 'O###O'] };      // T: a guest who sees two
export const exampleFor = B => EXAMPLES[(has(B, 'n') ? 'n' : '') + (has(B, 'x') ? 'x' : '') + (has(B, 'r') ? 'r' : '') + (has(B, 's') ? 's' : '')];
export function example(rows) {
  const B = readBoard(rows.join('\n').replaceAll('#', '.').toLowerCase().replaceAll('t', '2')), marks = noMarks(B), inside = q => q !== B.world && /[#A-Z]/.test(rows.join('')[q]);
  B.sides.forEach(({ squares: [a, b] }, e) => { marks.sides[e] = inside(a) !== inside(b) ? 1 : 0; });
  const view = read(B, marks, true); B.lines.forEach((l, i) => { if (l.stare && view.view[i] === 1) marks.lines[i] = 1; });      // the stare is drawn: it is why the loners do not see each other
  return { B, marks, view };
}
// What each rule and each control is about, and its picture (see pictures.js).
const LOOP = { people: ['...', '...'], ground: ['###', '#-#'], see: [-.18, -.18, 3.18, 2.22] }, SIGHT = { people: ['.....', '.o.o.', '.....'], ground: ['.....', '-###.', '.....'], see: [.8, .6, 4.04, 2.4], look: [1, 1] };
const PAIR = { people: ['.....', '.o.o.', '.....'], ground: ['.....', '.....', '.....'], see: [.88, .88, 4.12, 2.12], pairs: [[1, 1, 3, 1]] };
const RULED = [['The hedge', LOOP], ['What people see', SIGHT], ['Guests', PAIR]], NUMBER = ['Guests with a number', { people: ['.....', '.o2o.', '.....'], ground: ['.....', '.....', '.....'], see: [.88, .88, 4.12, 2.12], pairs: [[1, 1, 2, 1], [2, 1, 3, 1]] }], LONER = ['Loners', { people: ['.....', '.oxo.', '.....'], ground: ['.....', '.#-#.', '.....'], see: [.88, .88, 4.12, 2.12] }], STARER = ['Starers', { people: ['.....', '..s..', '.o.o.', '..o..', '.....'], ground: ['.....', '.....', '.....', '.....', '.....'], see: [.88, .88, 4.12, 4.12], pairs: [[2, 1, 2, 3]], look: [1, 2] }], ROSE = ['Roses', { ...PAIR, people: ['.....', '.oro.', '.....'] }];
const HANDS = [['Draw hedge', { people: ['....', '....', '....'], ground: ['....', '....', '....'], see: [.6, .6, 3.4, 2.4], sides: [['h', 1, 1, 1], ['v', 2, 1, 1]] }], ['No hedge here', { people: ['....', '....', '....'], ground: ['....', '....', '....'], see: [.6, .6, 3.4, 2.4], sides: [['h', 1, 1, 1], ['v', 2, 1, -1]] }], ['Partners', PAIR],
  ['Colours', { people: ['....', '....', '....', '....'], ground: ['....', '.#-.', '.ab.', '....'], bare: true, see: [.6, .8, 3.4, 3.2] }], ['How far someone sees', SIGHT]];
const named = (heads, texts) => items(heads.map(([name, spec], i) => [name, texts[i], spec]));
export const controls = by => named(HANDS, by === 'touch' ? TOUCH : CONTROLS);
export function keyboard() {
  const list = document.createElement('dl'); list.className = 'keys';
  for (const [keys, text] of KEYS) { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.append(...keys.split(' ').map(k => Object.assign(document.createElement('kbd'), { textContent: k }))); dd.textContent = text; list.append(dt, dd); }
  return list;
}
const entries = B => { const texts = rulesText(B); return [...RULED, ...has(B, 'n') ? [NUMBER] : [], ...has(B, 'x') ? [LONER] : [], ...has(B, 'r') ? [ROSE] : [], ...has(B, 's') ? [STARER] : []].map(([name, spec], i) => [name, texts[i], spec]); };
const NEW = { number: ['Guests with a number'], loner: ['Loners'], rose: ['Roses'], starer: ['Starers'], outline: ['What people see'] };
// What a new kind brings: its own rule, and for loners and numbers the rule for guests, which has grown.
export const newRules = (B, fresh) => { const box = document.createElement('div'), names = [...fresh.flatMap(k => NEW[k] ?? []), ...fresh.includes('loner') || fresh.includes('number') ? ['Guests'] : []]; box.className = 'rules'; box.append(items(names.map(n => entries(B).find(e => e[0] === n)))); return box; };
// All of them, and a solved example.
export function rules(B) {
  const box = document.createElement('div'), e = example(exampleFor(B)), v = new BoardView(e.B, { still: true, band: 18 }), f = document.createElement('figure'), p = document.createElement('figcaption');
  v.draw({ ...e, breaches: [], done: false }); v.svg.setAttribute('role', 'img'); v.svg.removeAttribute('aria-hidden'); v.svg.setAttribute('aria-label', 'A solved example'); p.textContent = 'A solved example'; f.append(p, v.svg);
  box.className = 'rules'; box.append(items(entries(B)), f); return box;
}
