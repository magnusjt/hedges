// The two screens: the list of gardens, and one garden.
import { TITLE } from '../config.js';
import { readBoard, COLOURS, HEDGE } from '../core/board.js';
import { Play } from '../core/play.js';
import { read, hedgeOf } from '../core/marks.js';
import { judge } from '../core/judge.js';
import { openOnes, goOn } from '../core/way.js';
import { BoardView } from './board-view.js';
import { leaves, overview } from './list.js';
import { listen, NAMES } from './input.js';
import { rules, newRules, controls, keyboard, CONTROLS, TOUCH, SOURCES } from './rules.js';
import { hints, hintsFor } from './hints.js';
import { emit } from './events.js';
import { hear, heard } from './hear.js';
import { phraseOf, tuneOf } from './sound.js';
import { blossom, garland } from './art.js';
import { toCode, fromCode } from '../core/code.js';

const app = document.getElementById('app');
// What the player holds: 'mouse', 'touch' or 'keys'. The keys are written on the buttons, except where there is only touch.
let by = matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse';
const root = document.documentElement; root.classList.toggle('touch', by === 'touch');      // Controls speak of the one in use
document.addEventListener('pointerdown', ev => { by = ev.pointerType === 'mouse' ? 'mouse' : 'touch'; root.classList.toggle('touch', by === 'touch'); }, true);
document.addEventListener('keydown', ev => { if (['Shift', 'Control', 'Alt', 'Meta'].includes(ev.key)) return; by = 'keys'; root.classList.remove('touch'); }, true);
const store = {
  get(k, or) { try { return JSON.parse(localStorage.getItem('garden:' + k)) ?? or; } catch { return or; } },
  drop(k) { try { localStorage.removeItem('garden:' + k); } catch { /* as below */ } },
  set(k, v) { try { localStorage.setItem('garden:' + k, JSON.stringify(v)); } catch { /* private window: play goes on unsaved */ } },
};
const settings = { theme: 'dark', breaches: true, sound: true, ...store.get('settings', {}) };
const saveSettings = () => { store.set('settings', settings); applyTheme(); };
const applyTheme = () => { if (settings.theme === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = settings.theme; };
applyTheme(); hear(settings.sound);

const html = s => { const t = document.createElement('template'); t.innerHTML = s.trim(); return t.content.firstElementChild; };
const get = async p => { const r = await fetch(new URL('../' + p, import.meta.url)); if (!r.ok) throw new Error(p + ': ' + r.status); return r; };
let levels, leave = () => {};
const boards = new Map();
const board = async id => boards.get(id) ?? boards.set(id, readBoard(await (await get(`levels/${id}.txt`)).text())).get(id);
// ?trial shows the puzzles that are being tried out, in a list of their own.
const TRIAL = new URLSearchParams(location.search).has('trial');
const isDone = id => (store.get('done', [])).includes(id);
// How far the player has come. `all` opens every garden; nothing in the game sets it.
const way = () => { const done = new Set(store.get('done', [])), ids = levels.map(l => l.id), begun = id => !!store.get('board:' + id)?.steps?.length, is = id => done.has(id); return { ids, is, open: TRIAL || store.get('all') ? new Set(ids) : openOnes(ids, is, begun), on: goOn(ids, is, begun, store.get('last')) }; };
// Begun: some mark stands. Told from the save alone, so that the overview fetches no board.
const standing = s => { const m = new Map(); for (const p of s?.steps?.slice(0, s.at) ?? []) for (let i = 0; i < p.length; i += 4) m.set(p[i] + ' ' + p[i + 1], p[i + 3]); return [...m.values()].some(v => v); };

// Everything the game says about a broken rule must hold in every case in which it says it.
const BREACH = {
  'post-crowded': () => 'The hedge branches at this post.', 'post-missed': () => 'The loop misses this post.', 'ring-short': () => 'The loop misses a post.', 'rings': (_, b) => `The hedge forms ${b.count > 2 ? 'more than one loop' : 'two loops'}.`,
  'sees-two': n => `This guest sees ${['two', 'three', 'four'][n - 2]} people.`, 'sees-nobody': (n, b, p) => p?.need > 1 ? `There are not ${['two', 'three'][p.need - 2]} people left for this guest to see.` : 'This guest sees no one.', 'loner-seen': () => 'This loner sees someone.',
  'couple-parted': (n, b, p, hedge) => hedge ? 'These two do not see each other.' : 'A stare blocks this view.', 'stares-cross': () => 'Two stares cross here.', 'rose-dark': () => 'No guests see each other here.',
};
const fault = (B, f, b) => BREACH[b.kind]('person' in b ? B.people[b.person].lines.filter(l => f.view[l] === 1).length : 0, b, B.people[b.person], 'line' in b && B.lines[b.line].sides.some(e => f.side[e] === HEDGE));

// A gesture is shown once, in the first garden where it helps, one in each garden, and goes when it has been used. index.json may name another garden for one: "show": "couple".
const KEYHINT = 'Arrows: move. W A S D: hedge. The rest is under Controls.';
const used = store.get('used', {}), use = (k, n = 1) => { used[k] = (used[k] ?? 0) + n; store.set('used', used); };
const GESTURES = [['hedge', () => true, 0], ['couple', B => B.people.length > 6, 2], ['empty', B => B.squares > 20, 1], ['colour', B => B.squares > 30, 3]];      // name, where it helps, its line in CONTROLS
const gestureFor = (B, { id, show }) => { const seen = store.get('shown', {}), k = GESTURES.find(([k, helps]) => !used[k] && (seen[k] ? seen[k] === id : show ? show === k : helps(B))); if (k && k[0] !== 'hedge') store.set('shown', { ...seen, [k[0]]: id }); return k; };

// ---- small drawings for the buttons ----
const ICON = {
  undo: '<path class="i-line" d="M12 8L6 14l6 6M6 14h13a6 6 0 0 1 0 12h-3"/>', redo: '<path class="i-line" d="M20 8l6 6l-6 6M26 14H13a6 6 0 0 0 0 12h3"/>',
  back: '<path class="i-line" d="M19 7L10 16l9 9"/>', close: '<path class="i-line" d="M9 9L23 23M23 9L9 23"/>',
};
const icon = k => `<svg class="icon" viewBox="0 0 32 32" aria-hidden="true">${ICON[k]}</svg>`;

// ---- the list ----
let from = null, blooms = [];                                      // the garden one comes from; what has been solved since the overview was last seen
async function list() {
  leave(); leave = () => {}; document.title = TITLE; document.body.className = 'at-list';
  const { is, open, on } = way(), all = levels.map(l => ({ ...l, state: is(l.id) ? 'solved' : !open.has(l.id) ? 'locked' : standing(store.get('board:' + l.id)) ? 'begun' : 'open', next: l.id === on }));
  const { page, lay, step, arrive, skip } = overview(TRIAL ? 'Trial puzzles' : TITLE, all), $ = s => page.querySelector(s), link = id => id ? $(`.plans a[href="#/${id}"]`) : null, sheet = settingsBox(() => {}); if (!TRIAL) sheet.querySelector('.credits').before(progress()); page.append(sheet);
  app.replaceChildren(page); lay(); scrollTo(0, 0);
  const keys = ev => {
    skip(); if (sheet.open) { if (ev.key === 'Escape') shut(sheet); return; } if (ev.ctrlKey || ev.metaKey || ev.altKey || !/^(Arrow|Home$|End$)/.test(ev.key)) return; ev.preventDefault();
    const at = document.activeElement.closest('.plans a'), to = at ? step(at, ev.key) : link(from) ?? $('.next a') ?? $('.plans a'); to?.focus({ preventScroll: true }); to?.scrollIntoView({ block: 'nearest' });
  };
  document.addEventListener('keydown', keys); addEventListener('resize', lay); addEventListener('pointerdown', skip, true);
  leave = () => { skip(); document.removeEventListener('keydown', keys); removeEventListener('resize', lay); removeEventListener('pointerdown', skip, true); };
  // The garden one comes from is in sight; with it, if the screen is high enough, the one to go on with.
  const a = link(from) ?? $('.next a') ?? $('.plans a'), box = [a, blooms.length ? $('.next a') : null].filter(Boolean).map(e => e.getBoundingClientRect()), top = Math.min(...box.map(b => b.top)), end = Math.max(...box.map(b => b.bottom));
  if (end > innerHeight - 20) { const [t, e] = end - top < innerHeight - 40 ? [top, end] : [box[0].top, box[0].bottom]; scrollTo(0, (t + e - innerHeight) / 2); }
  arrive(blooms.splice(0).map(id => all.findIndex(l => l.id === id)).filter(i => i >= 0));
  if (by === 'keys') a?.focus({ preventScroll: true });
}

// The solved gardens as a code, to take to another browser. A code brought in only ever adds.
function progress() {
  const code = toCode(store.get('done', [])), box = html(`<section class="progress"><h2>Progress</h2>
    ${code ? `<p id="about-code">This code holds the puzzles you have solved. Paste it on another device to add them there.</p><div><input class="code" readonly aria-label="Your code" aria-describedby="about-code" value="${code}"><button type="button">Copy</button></div>` : ''}
    <form><label for="bring">Have a code from another device?</label><div><input id="bring" class="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Paste it here" aria-describedby="brought"><button>Add</button></div><p id="brought" role="status"></p></form></section>`);
  const own = box.querySelector('[readonly]'), copy = box.querySelector('button[type=button]'), form = box.querySelector('form'), say = t => { form.querySelector('[role=status]').textContent = t; };
  if (own) {
    own.onfocus = () => own.select();
    copy.onclick = async () => { try { await navigator.clipboard.writeText(code); } catch { own.focus(); own.select(); if (!document.execCommand('copy')) return; } copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy'; }, 2000); };
  }
  form.onsubmit = async ev => {
    ev.preventDefault(); const text = form.querySelector('input').value; if (!text.trim()) return;
    const ids = fromCode(text), done = store.get('done', []), more = ids?.filter(id => !done.includes(id)) ?? [];
    if (!ids) return say('This is not a valid code. Check that all of it was copied.');
    if (!more.length) return say('You have already solved all the puzzles in this code.');
    store.set('done', [...done, ...more]); await list();
    const sheet = document.querySelector('.settings'); sheet.open = true; sheet.querySelector('#brought').textContent = `${more.length} solved ${more.length > 1 ? 'puzzles' : 'puzzle'} added.`;
  };
  return box;
}

// Settings: the same link at the same place of the screen in the overview and in a garden. A press beside the open sheet meets the link itself, which reaches over the whole screen then, and shuts it.
const shut = sheet => { sheet.open = false; sheet.firstElementChild.focus({ preventScroll: true }); };
function settingsBox(changed) {
  const box = html(`<details class="settings"><summary>Settings</summary><div class="options">
    ${[['breaches', 'Mark mistakes', 'Shows in red where a rule is broken.'], ['sound', 'Sound']].map(([k, name, more]) => `<label><input type="checkbox" name="${k}" aria-labelledby="set-${k}"${more ? ` aria-describedby="about-${k}"` : ''}><span><span id="set-${k}">${name}</span>${more ? `<small id="about-${k}">${more}</small>` : ''}</span></label>`).join('')}
    <fieldset><legend>Colours</legend>${[['auto', 'System'], ['light', 'Light'], ['dark', 'Dark']].map(([v, t]) => `<label><input type="radio" name="theme" value="${v}"> ${t}</label>`).join('')}</fieldset>
    <details class="credits"><summary>Credits</summary><p>${SOURCES}</p></details></div></details>`);
  for (const k of ['breaches', 'sound']) { const c = box.querySelector(`[name=${k}]`); c.checked = settings[k]; c.onchange = () => { settings[k] = c.checked; saveSettings(); if (k === 'sound') heard(c.checked); changed(); }; }
  box.querySelectorAll('[name=theme]').forEach(r => { r.checked = r.value === settings.theme; r.onchange = () => { settings.theme = r.value; saveSettings(); }; });
  return box;
}

const cap = k => `<kbd aria-hidden="true">${k}</kbd>`;

// What one draws with: hedge, inside, outside; and in a row of their own the colours for drafts.
const swatch = k => { const name = k ? NAMES[k - 1] : 'Hedge'; return `<button type="button" data-pen="${k ? COLOURS[k - 1] : 0}" aria-pressed="${!k}" title="${name} (${k + 1})"${k > 2 ? ` aria-label="${name}"` : ''}><i></i>${k < 3 ? `<span>${name}</span>` : ''}${cap(k + 1)}</button>`; };

// ---- one garden ----
async function garden(id) {
  const n = levels.findIndex(l => l.id === id), level = levels[n];
  if (!level || !way().open.has(id)) { location.replace('#/'); return; }
  leave(); from = id; store.set('last', id);
  const B = await board(id), key = 'board:' + id; let play = new Play(B, store.get(key));
  if (isDone(id) && play.over) { play = new Play(B); store.drop(key); }      // solved is over: whoever comes again begins anew
  let resting = isDone(id) && play.empty;                          // solved, and not yet being played again: the garden is empty, and the section stands where the tools will be
  document.title = `${level.title} – ${TITLE}`; document.body.className = 'at-garden';
  let shown = null, now = 0;                                       // now: which of several faults the line speaks of
  const page = html(`<div class="play">
    <header><a class="back" href="#/">${icon('back')}<span>All gardens</span>${cap('Esc')}</a><div class="what"><h1><span class="no">${n + 1}</span> <span class="name"></span></h1><p class="hard" role="img" aria-label="Difficulty ${level.difficulty} of 10" title="Difficulty ${level.difficulty} of 10">${leaves(level.difficulty)}</p><p class="before" hidden><svg viewBox="-9 -9 18 18" aria-hidden="true"><g class="blossom">${blossom(0, 0, 6)}</g></svg><span>Solved</span></p></div><button type="button" class="text help">Help</button></header>
    <div class="stage"><div class="board" tabindex="0" role="application" aria-roledescription="garden" aria-describedby="say read"></div></div>
    <div class="below"><div class="won"><p class="bloom" aria-hidden="true">Solved</p><p class="tally"></p><button type="button" class="replay">Play again</button>${garland()}</div><p class="say" id="say" role="status"></p><p class="read" id="read" role="status"></p><button type="button" class="text one" hidden><span></span></button><a class="on" hidden><span></span>${cap('Enter')}</a></div>
    <div class="pens" role="group" aria-label="Draw with"><div>${[0, 1, 2].map(swatch).join('')}</div><div>${[3, 4, 5, 6].map(swatch).join('')}</div></div>
    <div class="bar"><button type="button" class="undo" title="Undo (Z)">${icon('undo')}<span>Undo</span>${cap('Z')}</button><button type="button" class="redo" title="Redo (Y)">${icon('redo')}<span>Redo</span>${cap('Y')}</button><button type="button" class="restart">Restart</button></div>
    <aside aria-label="Rules, controls and hints"></aside><dialog class="guide"></dialog></div>`);
  const $ = s => page.querySelector(s), el = $('.board'), say = $('.say'), aside = $('aside');
  $('.name').textContent = level.title;
  const count = k => B.people.filter(p => p.kind === k).length, numbers = B.people.filter(p => p.need > 1).length, starers = B.people.filter(p => p.stares).length;
  el.setAttribute('aria-label', `${level.title}. ${B.C} columns, ${B.R} rows. ${count('o')} guests${numbers ? `, ${numbers} of them with a number` : ''}${starers ? `, ${starers} of them starers` : ''}${count('x') ? `, ${count('x')} loners` : ''}${B.roses.length ? `, ${B.roses.length} roses` : ''}.`);

  // Beside the garden: a row of three names, and the text of one of them below. The rules stand open at first; what is opened or shut by hand stays so while one is here.
  // Where there is no such column (`--column`), Help opens the same three in a sheet over the garden. A rule that is new is shown in a sheet before the garden is played, on every screen.
  const kinds = ['base', ...(numbers ? ['number'] : []), ...(count('x') ? ['loner'] : []), ...(B.roses.length ? ['rose'] : []), ...(starers ? ['starer'] : []), ...(B.rows.some(l => l.includes('_')) ? ['outline'] : [])], met = store.get('met', []), fresh = kinds.filter(k => !met.includes(k));
  const column = () => getComputedStyle(page).getPropertyValue('--column').trim() === '1', known = () => store.set('met', [...new Set([...store.get('met', []), ...kinds])]);
  const TOPICS = [['ruled', 'Rules', () => [rules(B)]], ['how', 'Controls', () => { const [m, t] = ['mouse', 'touch'].map(k => html(`<div class="for-${k}"></div>`)); m.append(controls('mouse'), html('<h3>Keyboard</h3>'), keyboard()); t.append(controls('touch')); return [m, t]; }],
    ...hintsFor(level).length ? [['hints', 'Hints', () => [html('<p>Techniques for this garden, the easiest first.</p>'), hints(level)]]] : []];
  // One row of names and the text of the one that is open below it; drawn when asked for.
  const topics = more => { const row = html(`<div class="tabs">${TOPICS.map(([c, name]) => `<button type="button" data-topic="${c}">${name}</button>`).join('')}${more}</div>`), body = html('<div class="text-of"></div>'), all = [...row.querySelectorAll('[data-topic]')];
    const to = c => { all.forEach(b => b.setAttribute('aria-pressed', b.dataset.topic === c)); body.className = 'text-of ' + c; body.hidden = !c; body.replaceChildren(...c ? TOPICS.find(t => t[0] === c)[2]() : []); body.scrollTop = 0; }; return { row, body, all, to, get open() { return all.find(b => b.getAttribute('aria-pressed') === 'true')?.dataset.topic ?? ''; } }; };
  const beside = topics(''), turn = c => beside.to(beside.open === c ? '' : c);      // pressed again, a name shuts its text
  beside.all.forEach(b => { b.onclick = ev => { turn(b.dataset.topic); if (ev.detail) toBoard(); }; }); beside.to('ruled'); aside.append(beside.row, beside.body);
  const guide = $('.guide');
  function help(topic = 'ruled') {
    guide.className = 'guide tall'; guide.setAttribute('aria-label', 'Help');
    const t = topics(`<button type="button" class="close" aria-label="Close">${icon('close')}</button>`); guide.replaceChildren(t.row, t.body);
    t.all.forEach(b => { b.onclick = () => t.to(b.dataset.topic); }); t.to(topic); guide.showModal();
  }
  // Before the first garden of all: the rules, the controls, and where both are found again, one page after the other. Later only what is new.
  function introduce() {
    toBoard();                                                     // where the focus goes back to
    const first = fresh.includes('base'), pages = first ? [
      ['Rules', 'ruled', () => [rules(B)]],
      ['Controls', 'how', () => ['mouse', 'touch'].map(k => { const d = html(`<div class="for-${k}"></div>`); d.append(controls(k)); return d; })],
      [column() ? 'Finding help' : 'Help', 'where', () => [html(column() ? '<p>Rules, Controls and Hints are always to the right of the garden. If you prefer to use the keyboard, shortcuts are under Controls.</p>' : '<p>You can open Help at the top right at any time to see the rules and the controls again. It also has hints with the techniques for each garden.</p>')]],
    ] : [[fresh.length > 1 ? 'New rules' : 'New rule', 'ruled', () => [newRules(B, fresh)]]];
    const show = i => {
      const [name, c, fill] = pages[i], last = i === pages.length - 1, body = html(`<div class="text-of ${c}"></div>`), foot = html(`<div class="foot">${i ? '<button type="button" class="text prev">Back</button>' : ''}<button type="button" class="on ${last ? 'close' : 'next-page'}" autofocus>${last ? 'Start' : 'Next'}</button></div>`);
      guide.className = 'guide' + (first ? ' first' : ''); guide.setAttribute('aria-label', name); body.append(...fill());
      guide.replaceChildren(html(`<h2>${name}${first ? `<small>${i + 1} of ${pages.length}</small>` : ''}</h2>`), body, foot);
      foot.querySelector('.prev')?.addEventListener('click', () => show(i - 1)); foot.querySelector('.next-page')?.addEventListener('click', () => show(i + 1));
      if (guide.open) foot.lastElementChild.focus(); else guide.showModal(); body.scrollTop = 0;
    };
    show(0);
  }
  guide.addEventListener('click', ev => { if (ev.target === guide && guide.classList.contains('tall') || ev.target.closest('.close')) { known(); guide.close(); } });      // the sheet itself is only met beside its contents: the shaded garden. That shuts Help, but never rules one has not read yet
  guide.addEventListener('close', () => { known(); toBoard(); });
  $('.help').onclick = () => help();
  const options = settingsBox(() => draw()); page.append(options);
  options.addEventListener('toggle', () => { if (!options.open && by !== 'keys') toBoard(); });

  const view = new BoardView(B); el.append(view.svg);
  page.style.setProperty('--ratio', (B.C * 100 + 2 * view.band) / (B.R * 100 + 2 * view.band)); page.style.setProperty('--across', B.C + view.band / 50);

  let told = '', course = null, quick = false;
  const gesture = gestureFor(B, level);
  const hint = () => by === 'keys' ? (used.keys ? '' : KEYHINT) : gesture && !used[gesture[0]] ? (by === 'touch' ? TOUCH : CONTROLS)[gesture[2]] : '';
  // ---- what has just happened, told once, at the moment it is first seen ----
  const line = l => ({ id: l, ids: B.lines.length, a: B.lines[l].a, b: B.lines[l].b });
  function happened(c, st, way) {
    const n = Math.max(0, (way?.squares ?? way?.sides ?? [0]).length - 1), q = c.squares.at(-1);
    if (!quick && c.squares.length) emit('shade', { value: st.marks.squares[q], dir: c.ground.get(q)?.dir ?? [1, 0], n, squares: c.squares });
    if (c.grown.size || c.gone) emit('hedge', { grown: [...c.grown.values()].map(h => ({ dir: h.dir })), gone: c.gone, n });
    if (!quick && c.empty > 0) emit('empty', { n });
    const last = c.grown.size > 0 && judge(B, hedgeOf(st.marks));      // the last hedge, also while the button is still held
    if (!play.done || st !== play) for (const { person, mood, was, lines, had } of c.people) {
      const first = l => B.lines[l].a === person;
      const pairs = (m, ls) => m === 'found' || m === 'met' ? ls.filter(first) : [], before = pairs(was, had), after = pairs(mood, lines);
      for (const l of before) if (!after.includes(l)) emit('parted', line(l));
      for (const l of after) if (!before.includes(l)) emit('couple', { ...line(l), last });
      if (B.people[person].kind === 'x' && (mood !== 'waits' || was === 'hides')) emit('loner', { person, seen: mood === 'hides', peace: mood === 'peace' });
      if (mood === 'two' || mood === 'nobody') emit('lost', { person, sees: lines.length });
    }
  }
  // The last hedge: it flowers from where it closed, and the couples lift their hats in the order of the garden's own tune.
  let ending = 0, grownAt = 0;
  function finish() {
    const pairs = B.lines.flatMap((l, i) => play.view.view[i] === 1 ? [i] : []), p = phraseOf(B, pairs.map(i => [B.lines[i].a, B.lines[i].b]), tuneOf(B, n)), closes = Math.round(Math.max(0, grownAt - performance.now())), begins = closes + 300, ms = s => Math.round(begins + s * 1000);      // a breath between the hedge and the ending
    const beats = p.beats.map(({ pair, at }) => ({ line: pairs.find(i => B.lines[i].a === pair[0] && B.lines[i].b === pair[1]), at: ms(at) })), meets = ms(p.end), length = Math.min(5000, meets + 1000);
    emit('finish', { closes, begins, meets, couples: beats.map(b => ({ ...line(b.line), at: b.at })), length });
    page.style.setProperty('--closes', closes + 'ms'); view.finish({ closes, meets, beats }); clearTimeout(ending); ending = setTimeout(() => { ending = 0; }, length);
  }
  // Nothing cuts the ending short but Play again, and leaving.
  const skip = () => { if (!ending) return false; clearTimeout(ending); ending = 0; view.skip(); $('.won').getAnimations({ subtree: true }).forEach(a => a.finish()); emit('skip'); return true; };
  const tell = t => { if (say.textContent !== t) say.textContent = t; };
  function draw() {
    const st = shown ?? play, faults = settings.breaches ? play.breaches : [];
    if (now >= faults.length) now = 0;
    const c = view.draw({ course, quick, now, people: settings.breaches, marks: st.marks, view: st.view, breaches: settings.breaches ? st.breaches : [], done: !shown && play.done });
    if (c) { grownAt = Math.max(grownAt, performance.now() + c.ms); happened(c, st, course); if (c.closes && !quick) finish(); }
    course = null; quick = false;
    if (shown) return;
    if (!play.empty) resting = false;
    const over = play.done || resting; page.classList.toggle('finished', over); page.classList.toggle('resting', resting); $('.before').hidden = over || !isDone(id);      // played again: that it was solved stands by the title
    $('.undo').disabled = !play.canUndo; $('.redo').disabled = !play.canRedo; $('.restart').disabled = !play.steps.length;
    told = over ? 'Solved.' : faults.length ? fault(B, play.view, faults[now]) : '';
    tell(told || hint()); say.classList.toggle('quiet', !!faults.length);
    const one = $('.one'), label = faults.length > 1 ? `${now + 1} of ${faults.length}` : '';
    one.hidden = !label; one.firstElementChild.textContent = label; if (label) one.setAttribute('aria-label', `${label}, show the next`);
    const go = $('a.on'); go.hidden = !over;
    if (over) { const { ids, is, open } = way(); $('.tally').textContent = `${ids.filter(is).length} of ${ids.length}`; const left = ids.filter(id => open.has(id) && !is(id)), to = levels.find(l => l.id === (left.find(id => ids.indexOf(id) > n) ?? left[0])) ?? (left.length ? null : levels[n + 1]); go.href = to ? '#/' + to.id : '#/'; go.firstElementChild.textContent = to ? `Next: ${to.title}` : 'All gardens'; }
  }
  const changed = () => {
    now = 0; if (!play.done) { if (play.steps.length) store.set(key, play.save()); else store.drop(key); return draw(); }
    // Solved. That is remembered for good; the way there is not, and there is nothing to undo.
    play.forget(); store.drop(key); if (!isDone(id)) { store.set('done', [...store.get('done', []), id]); blooms.push(id); }
    draw();
  };
  const act = f => { if (f()) changed(); };
  // undo and the like: everything at once, for nobody waits to see again what he has seen
  const back = (name, can, f) => act(() => { if (!can) return false; emit(name); quick = true; return f(); });

  let pen = 0; const take = v => { if ($('.pens').hidden) return; pen = v; page.querySelectorAll('.pens button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.pen === v)); view.hover(null); };
  page.querySelectorAll('.pens button').forEach(b => { b.onclick = () => take(+b.dataset.pen); });
  const input = listen({
    el, view, play, get pen() { return pen; }, byKey: () => by === 'keys',
    preview(m, way, last) { shown = m && { marks: m, view: read(B, m), breaches: [] }; course = way; quick = !m; if (!last) draw(); else quick = false; },
    look(i) { if (i === view.looking) return; view.light(i); emit('look', { person: i }); },
    // the finished garden stays to be looked at: whoever is pressed lifts the hat once more
    greet(q) { const i = B.personAt[q] ?? -1, l = i < 0 ? undefined : B.people[i].lines.find(l => play.view.view[l] === 1); if (l === undefined || ending) return; view.greet(l); emit('greet', line(l)); },
    commit(m, way = null) {
      course = way; if (!play.commit(m)) return draw();
      const [kind, , , to] = play.steps[play.at - 1]; use(kind === 1 ? to === -1 ? 'empty' : 'hedge' : kind === 2 ? 'couple' : 'colour'); if (by === 'keys') use('keys');
      changed();
    },
    say(t) { if (!play.done) tell(t); },
    // the square under the cursor, for whoever listens instead of looking
    read(t) { if (!play.done) tell(told || hint()); $('.read').textContent = t; },
  });

  const undo = () => back('undo', play.canUndo, () => play.undo()), redo = () => back('redo', play.canRedo, () => play.redo()), one = () => { now++; draw(); };
  $('.one').onclick = one;
  // Held, a button or its key goes on: after a moment, then faster. A plain click does it once.
  let again = 0, held = 0; const cease = () => { clearTimeout(again); again = 0; };
  const hold = f => { cease(); held = 0; const more = () => { if (++held > 60 * 60) return cease(); f(); again = setTimeout(more, held < 6 ? 150 : 60); }; again = setTimeout(more, 450); };
  for (const [k, f] of [['.undo', undo], ['.redo', redo]]) { const b = $(k); b.onpointerdown = ev => { if (!ev.button) hold(f); }; b.oncontextmenu = ev => ev.preventDefault(); b.onclick = ev => { if (ev.detail && held) { held = 0; return; } f(); }; }
  for (const t of ['pointerup', 'pointercancel', 'keyup', 'blur']) addEventListener(t, cease);
  $('.restart').onclick = () => back('restart', play.steps.length, () => play.restart());
  $('.replay').onclick = () => { skip(); resting = false; if (play.done) back('restart', true, () => play.restart()); else draw(); };
  // After a click on a button the keys belong to the garden again; so they do when the button in use has gone. Who walks from button to button by key stays there.
  const toBoard = () => el.focus({ preventScroll: true });
  page.addEventListener('click', ev => { const b = ev.target.closest('.undo, .redo, .restart, .replay, .one, .pens button'); if (b && (ev.detail > 0 || b.hidden || b.disabled || getComputedStyle(b).visibility === 'hidden')) toBoard(); });

  const keys = ev => {
    if (options.open) { if (ev.key === 'Escape') shut(options); return; }
    if (guide.open) return;      // Escape shuts it by itself
    if (ev.target.closest?.('input') || ev.target.closest?.('summary') && /^( |Enter)$/.test(ev.key)) return;
    const k = ev.key.toLowerCase(), mod = ev.ctrlKey || ev.metaKey;
    if (k === 'enter' && play.done && !ev.repeat && !ev.defaultPrevented && !ev.target.closest('a, button')) return $('a.on').click();
    if ((k === 'z' || k === 'y') && !ev.altKey) { ev.preventDefault(); if (ev.repeat) return; const f = k === 'y' || ev.shiftKey ? redo : undo; f(); hold(f); }
    else if (mod || ev.altKey) return;
    else if (/^[1-7]$/.test(k)) { if (!play.done) take([0, ...COLOURS][k - 1]); }
    else if (k === 'escape') location.hash = '#/';
    // The board's own keys work wherever the focus is, except that moving and Space belong to what has it: rules being read, a button.
    else if (!el.contains(ev.target) && (/^[cwasd]$/.test(k) || ev.target === document.body && /^arrow|^ $|^enter$/.test(k))) { input.key(ev); toBoard(); }
  };
  document.addEventListener('keydown', keys);
  // Once in a long while somebody does something small, and only while the hand is at rest.
  let idle, touched = 0; const rest = () => { touched = performance.now(); }, later = () => { idle = setTimeout(() => {
    const who = B.people.map((_, i) => i).filter(i => ['waits', 'peace'].includes(view.personEls[i].dataset.mood));
    if (who.length && !document.hidden && !play.done && performance.now() - touched > 5000) view.fidget(who[Math.floor(Math.random() * who.length)]);
    later();
  }, 25000 + Math.random() * 30000); };
  page.addEventListener('pointermove', rest, { passive: true }); later();

  leave = () => { cease(); for (const t of ['pointerup', 'pointercancel', 'keyup', 'blur']) removeEventListener(t, cease); clearTimeout(idle); clearTimeout(ending); ending = 0; emit('leave'); document.removeEventListener('keydown', keys); input.stop(); };
  app.replaceChildren(page); scrollTo(0, 0);
  if (fresh.length) introduce();
  draw(); emit('open', { garden: id, place: n, board: B, ids: B.lines.length, couples: B.people.reduce((n, p) => n + p.need, 0) / 2 });
  if (!guide.open) toBoard();
}

const go = () => { const id = decodeURIComponent(location.hash.replace(/^#\/?/, '')); return (id ? garden(id) : list()).catch(fail); };
const fail = e => { console.error(e); app.replaceChildren(html('<p class="fail">The gardens could not be fetched. <a href="">Try again</a></p>')); };
try { levels = await (await get(TRIAL ? 'levels/trial.json' : 'levels/index.json')).json(); addEventListener('hashchange', go); await go(); } catch (e) { fail(e); }
