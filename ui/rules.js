// The rules, and one solved example beside them.
import { readBoard } from '../core/board.js';
import { noMarks, read } from '../core/marks.js';
import { BoardView } from './board-view.js';

const has = (B, k) => k === 'r' ? B.roses.length > 0 : B.people.some(p => p.kind === k);
export const rulesText = B => [
  'Draw a single closed loop of hedge along the dotted lines, visiting every post (brown dot) exactly once.',
  `Guests (straw hats) ${has(B, 'x') ? 'and loners (parasols) ' : ''}may be inside or outside the loop. They see horizontally and vertically until their view is blocked by the hedge or by another person.`,
  `Every guest sees exactly one other guest${has(B, 'x') ? ', and no loners' : ''}.`,
  ...has(B, 'x') ? ['Loners see no one.'] : [],
  ...has(B, 'r') ? ['Every rose lies between at least one pair of guests who see each other along its row or column. Roses do not block the view.'] : [],
];
export const CONTROLS = ['Click between two posts to draw or remove hedge. Drag to draw more.', 'Right-click between two posts to mark that there is no hedge.', 'Drag from one guest to another to mark that they see each other.', 'Choose a colour, then click squares or drag over them. The same colour again removes it. The colours in the second row are for drafts and mean whatever you like.', 'Point at a person to see how far they see.'];
export const TOUCH = ['Tap between two posts to draw or remove hedge. Drag to draw more.', 'Hold between two posts to mark that there is no hedge.', 'Drag from one guest to another to mark that they see each other.', 'Choose a colour, then tap squares or drag over them. The same colour again removes it. The colours in the second row are for drafts and mean whatever you like.', 'Hold a person to see how far they see.'];
export const KEYS = ['Arrows: move.', 'W A S D: draw or remove hedge on that side of the square. With Shift: mark that there is no hedge.', 'C, then an arrow: mark that two guests see each other.', '1: hedge. 2 and 3: inside, outside. 4 to 7: other colours. Space: colour the square. With Shift: the other of the pair.', 'Z: undo. Y: redo. Hold for more.', 'M: next broken rule. H: rules. Esc: all gardens. Enter: next garden.'];
export const SOURCES = 'Loops that pass every point, after Naoki Inaba; fences that block the view, as in Unsichtbare Zäune and Corral; pairing by sight, as in Toichika.';

// The squares inside the loop; `#` or a capital. Each is a right finish by the judge (tested).
export const EXAMPLES = { '': ['O###O', '#o.o#', '##.##'], x: ['O###O', '#o.o#', '#X.##'], r: ['O###O', '#oro#', '##.##'], xr: ['O###O', '#oro#', '#X.##'] };
export const exampleFor = B => EXAMPLES[(has(B, 'x') ? 'x' : '') + (has(B, 'r') ? 'r' : '')];
export function example(rows) {
  const B = readBoard(rows.join('\n').replaceAll('#', '.').toLowerCase()), marks = noMarks(B), inside = q => q !== B.world && /[#A-Z]/.test(rows.join('')[q]);
  B.sides.forEach(({ squares: [a, b] }, e) => { marks.sides[e] = inside(a) !== inside(b) ? 1 : 0; });
  return { B, marks, view: read(B, marks, true) };
}
export function rules(B) {
  const box = document.createElement('div'), text = document.createElement('div'), e = example(exampleFor(B)), v = new BoardView(e.B, { still: true, band: 18 });
  box.className = 'rules'; for (const s of rulesText(B)) { const p = document.createElement('p'); p.textContent = s; text.append(p); }
  v.draw({ ...e, breaches: [], done: false }); const f = document.createElement('figure'); f.setAttribute('role', 'img'); f.setAttribute('aria-label', 'A solved example'); f.append(v.svg); box.append(text, f); return box;
}
