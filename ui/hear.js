// What the garden sounds like when something happens: the events of events.js handed to sound.js.
import { on as listen } from './events.js';
import { sound } from './sound.js';

// Seen first, heard a moment later: making a sound may take some milliseconds, and the picture must not wait for it.
const on = (name, f) => listen(name, e => { setTimeout(f, 0, e); });

export function hear(yes) {
  sound.on(yes); sound.attach(document); let B = null;
  const span = ({ squares, dir }) => { const x = squares.map(q => (q % B.C + .5) / B.C), last = x.at(-1), d = .5 / B.C * dir[0]; return { from: x[0] - d, to: last + d }; };
  on('open', e => sound.board(B = e.board, e.place)); on('leave', () => sound.board(B = null));
  on('shade', e => { if (e.value) sound.play(e.value > 0 ? 'mow' : 'rake', span(e)); });
  on('hedge', e => { if (e.grown.length) sound.play('grow', { amount: e.grown.length }); else if (e.gone) sound.play('back', { amount: e.gone }); });
  on('empty', () => sound.play('post'));
  // Those who find each other through the very last hedge are silent: their notes would run into the ending.
  let over = false; listen('open', () => { over = false; }); listen('finish', () => { over = true; }); listen('restart', () => { over = false; });
  on('couple', e => { if (!over) sound.play('pair', { pair: [e.a, e.b] }); });
  on('loner', e => { if (e.seen || e.peace) sound.play('parasol', { kind: e.seen ? 'down' : 'up' }); });
  on('finish', e => sound.finish(e.couples.map(c => [c.a, c.b]), { after: e.begins / 1000 }));
  on('skip', () => sound.hush()); on('greet', e => sound.play('pair', { pair: [e.a, e.b] }));
}
export const heard = yes => sound.on(yes);
