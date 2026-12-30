// The sound of the garden. Nothing is loaded: each sound is worked out as a row of numbers when first needed, then played.
//
// Pure part (runs in Node, tested there): tuneOf, phraseOf, makeSound, makeNote, makeSong, makeDesk.
// The rest is a thin layer over Web Audio which may be missing or blocked at any time without anybody noticing.
//
//   sound.attach(document)                 once; silent until the first touch or key, pauses when the page is hidden
//   sound.board(B, song)                   when a board opens (B from core/board.js; song: its number in the overview, from 0)
//   sound.play('grow', {amount, from, to}) see SOUNDS; from/to/pan run from 0 (left rim) to 1 (right rim)
//   sound.play('pair', {pair: [a, b]})     two guests (numbers in B.people) have found each other; several at once queue up by themselves
//   sound.finish(pairs, {after})           plays the phrase, `after` seconds from now; returns {length, beats: [{pair, at}]} in seconds from its start, with sound off as well
//   sound.hush()                           stops everything softly
//   sound.on(true | false)

import { SONGS, notes } from './tunes.js';

// ---------- chance that can be repeated ----------
export function chance(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ h >>> 13) >>> 0; };

// ---------- the tune ----------
// Five notes to the octave, without a semitone or a tritone between any two, each with a true fifth above its ground note:
// whatever sounds together or one after the other, in any order, belongs to the same piece.
export const SCALES = [[0, 2, 4, 7, 9], [0, 2, 5, 7, 9], [0, 2, 5, 7, 10], [0, 3, 5, 7, 10]];
const HOME = [0, 5, 10, 3];                         // each of them is a scale of five in major, begun on another note: so far above its ground lies that home
// [scale, ground, up]: a ground from G3 to D4, the lowest note of a board, and how far its home lies from C, at most a tone: so far the ending moves, and all is in one key.
const KEYS = SCALES.flatMap((_, i) => [55, 56, 57, 58, 59, 60, 61, 62].map(g => [i, g, (g + HOME[i] - 54) % 12 - 6])).filter(k => Math.abs(k[2]) <= 2);
export const SWEET = [3, 4, 5, 7, 8, 9, 12];        // intervals two people may make, in semitones
const WIDE = [0, 4, 5, 7, 9, 12];                   // the further they look, the wider
const pairKey = (a, b) => a < b ? a + ' ' + b : b + ' ' + a;

// Every LINE of sight on the board gets its two notes when the board opens, couple or not. So nothing tells which are couples,
// and the notes do not depend on the order of play. Two lines may share their notes only if they share a guest: those can never both be couples.
// `song`: which of the endings (tunes.js) is this garden's.
export function tuneOf(B, song = 0) {
  const h = hash(B.rows.join('/')), [i, ground, up] = KEYS[h % KEYS.length], scale = SCALES[i], notes = [];
  for (let o = 0; o < 2; o++) for (const s of scale) notes.push(ground + 12 * o + s);
  notes.push(ground + 24);
  const all = [];
  notes.forEach((a, i) => notes.forEach((b, j) => { if (SWEET.includes(Math.abs(a - b))) all.push({ a, b, i }); }));

  const given = new Map(), taken = [];
  for (const l of B.lines) {
    const p = B.people[l.a], q = B.people[l.b];
    if (p.kind !== 'o' || q.kind !== 'o') continue;
    const far = Math.abs(p.r - q.r) + Math.abs(p.c - q.c), wide = WIDE[Math.min(far, 5)];
    // Higher in the garden is higher in the tune. Along a row the second note rises, down a column it falls.
    const want = (1 - p.r / Math.max(1, B.R - 1)) * 6 + p.c % 3 + (l.flat ? 0 : 2);
    let best = null, least = Infinity;
    for (const n of all) {
      const step = n.b - n.a;
      let cost = Math.abs(n.i - want) + Math.abs(Math.abs(step) - wide) * 0.6 + ((step > 0) === l.flat ? 0 : 4);
      for (const t of taken) if (t.n === n && ![t.l.a, t.l.b].some(x => x === l.a || x === l.b)) cost += 100;
      if (cost < least) { least = cost; best = n; }
    }
    taken.push({ l, n: best });
    given.set(pairKey(l.a, l.b), [best.a, best.b]);
  }
  return { scale, ground, up, song: SONGS[song % SONGS.length], notesOf: (a, b) => given.get(pairKey(a, b)) ?? [ground + 12, ground + 19], given };
}

// The ending: the garden's song. The couples lift their hats on its notes, from left to right and down one column and up the next, as one mows; the last chord is for all.
export function phraseOf(B, pairs, tune = tuneOf(B)) {
  const at = pairs.map(([a, b]) => { if (a > b) [a, b] = [b, a]; const p = B.people[a], q = B.people[b]; return { pair: [a, b], r: p.r, c: Math.min(p.c, q.c) }; });
  const cols = [...new Set(at.map(x => x.c))].sort((x, y) => x - y); at.sort((x, y) => x.c - y.c || (cols.indexOf(x.c) % 2 ? y.r - x.r : x.r - y.r) || x.pair[0] - y.pair[0]);
  const all = notes(tune.song, tune.up), tops = all.filter(n => n.top).map(n => n.at), end = tops.pop();
  return { notes: all, beats: at.map((x, i) => ({ pair: x.pair, at: tops[Math.floor(i * tops.length / at.length)] })), end, length: end + 1 };
}

// ---------- the sounds as numbers ----------
const TAU = Math.PI * 2;
const between = (rnd, a, b) => a * Math.pow(b / a, rnd());                             // even over the octaves

// One leaf, pebble or blade: a burst of noise through a resonance. (After P. Cook's stochastic models; wide resonance = leaf, narrow = stone.)
function grain(out, rate, rnd, t, freq, radius, gain, len = 0.004) {
  const i0 = Math.round(t * rate), n = Math.round(len * rate) * 3, tau = len * rate / 2, a1 = 2 * radius * Math.cos(TAU * freq / rate), a2 = radius * radius;
  const g = gain * (1 - radius) * Math.sqrt(1 - 2 * radius * Math.cos(2 * TAU * freq / rate) + a2);   // low stones are not louder than high ones
  let y1 = 0, y2 = 0;
  for (let i = 0; i < n && i0 + i < out.length; i++) {
    const y = (rnd() * 2 - 1) * Math.exp(-i / tau) * Math.min(1, i / (0.0006 * rate)) * g + a1 * y1 - a2 * y2;
    y2 = y1; y1 = y; out[i0 + i] += y;
  }
}
// A band of noise with a loudness and a pitch that may move.
function brush(out, rate, rnd, t, len, loud, freq, radius, gain) {
  const i0 = Math.round(t * rate), n = Math.round(len * rate); let y1 = 0, y2 = 0;
  for (let i = 0; i < n && i0 + i < out.length; i++) {
    const x = i / n, y = (rnd() * 2 - 1) * (1 - radius) + 2 * radius * Math.cos(TAU * freq(x) / rate) * y1 - radius * radius * y2;
    y2 = y1; y1 = y; out[i0 + i] += y * loud(x, i / rate) * gain;
  }
}
// Struck wood or earth: a few short tones, not in tune with each other.
function knock(out, rate, t, modes, gain, soft = 0.0015) {
  const i0 = Math.round(t * rate);
  for (const [f, decay, g] of modes) for (let i = 0; i < decay * 8 * rate && i0 + i < out.length; i++) {
    const s = i / rate; out[i0 + i] += Math.sin(TAU * f * s) * Math.exp(-s / decay) * (s < soft ? 0.5 - 0.5 * Math.cos(Math.PI * s / soft) : 1) * g * gain;
  }
}
const wood = (f, d = 1) => [[f, 0.016 * d, 1], [f * 2.4, 0.008 * d, 0.45], [f * 4.3, 0.004 * d, 0.2]];
const earth = f => [[f, 0.022, 1], [f * 1.9, 0.01, 0.35]];
const hump = (x, top) => x < top ? Math.sin(Math.PI / 2 * x / top) : Math.cos(Math.PI / 2 * (x - top) / (1 - top));
const size = amount => Math.min(3, Math.floor(Math.log2(Math.max(1, amount))));       // 1, 2-3, 4-7, 8 and more

// family: what shares a place in the mix. level: loudness of its loudest 50 ms, dB of full scale. gap: seconds until the family may sound again.
export const SOUNDS = {
  grow: { family: 'leaf', level: -29, gap: 0.13, make(o, rate, rnd, { amount = 1 }) {      // leaf after leaf, thickening, a little brighter towards the end
    const s = size(amount), len = 0.15 + 0.05 * s, n = 26 + 16 * s;
    for (let i = 0; i < n; i++) { const x = Math.pow((i + rnd()) / n, 0.8); grain(o, rate, rnd, 0.004 + x * len, between(rnd, 2200, 6000) * (0.9 + 0.3 * x), 0.8, 0.35 + 0.65 * hump(x, 0.65) * rnd(), 0.003 + 0.004 * rnd()); }
    knock(o, rate, 0.004 + len * 0.75, [[330 + 60 * rnd(), 0.012, 1]], 0.05);              // the twig comes to rest
    return len + 0.05; } },
  back: { family: 'leaf', level: -31, gap: 0.13, make(o, rate, rnd, { amount = 1 }) {      // the same leaves, lower, thinning out
    const s = size(amount), len = 0.12 + 0.04 * s, n = 20 + 10 * s;
    for (let i = 0; i < n; i++) { const x = Math.pow((i + rnd()) / n, 1.6); grain(o, rate, rnd, 0.004 + x * len, between(rnd, 1500, 3600) * (1.1 - 0.35 * x), 0.8, (1 - 0.8 * x) * (0.4 + 0.6 * rnd()), 0.003 + 0.003 * rnd()); }
    return len + 0.04; } },
  mow: { family: 'ground', level: -30, gap: 0.09, make(o, rate, rnd) {                     // a hand mower: soft blades turning in short grass
    const len = 0.15, turn = 26 + 5 * rnd(), ph = rnd();
    brush(o, rate, rnd, 0, len, (x, s) => hump(x, 0.4) * (0.55 + 0.45 * Math.pow(0.5 + 0.5 * Math.sin(TAU * (turn * s + ph)), 2)), x => 2700 + 900 * x, 0.86, 1);
    for (let i = 0; i < 9; i++) grain(o, rate, rnd, 0.01 + rnd() * 0.11, between(rnd, 2500, 5000), 0.8, 0.5, 0.002);
    return len; } },
  rake: { family: 'ground', level: -30, gap: 0.09, make(o, rate, rnd) {                    // tines through small stones: fewer, harder grains over a low crunch
    const len = 0.15;
    for (let i = 0; i < 30; i++) { const x = (i + rnd()) / 30, big = rnd() < 0.3; grain(o, rate, rnd, 0.003 + x * len, big ? between(rnd, 850, 1500) : between(rnd, 1900, 5200), big ? 0.94 : 0.92, (0.25 + 0.75 * rnd() * rnd()) * hump(x, 0.35) * (big ? 0.6 : 1), 0.002 + 0.002 * rnd()); }
    return len + 0.02; } },
  post: { family: 'wood', level: -30, gap: 0.05, make(o, rate, rnd) { knock(o, rate, 0, wood(610 + 50 * rnd()), 1); return 0.13; } },
  parasol: { family: 'cloth', level: -31, gap: 0.12, make(o, rate, rnd, { kind }) {        // 'down': drawn shut in three small folds; otherwise one breath of cloth, opened
    if (kind === 'down') [[0, 1], [0.05, 0.7], [0.09, 0.45]].forEach(([t, g], i) => brush(o, rate, rnd, t, 0.06, x => hump(x, 0.25), x => 1000 - 90 * i - 300 * x, 0.93, g));
    else brush(o, rate, rnd, 0, 0.14, x => hump(x, 0.55), x => 650 + 650 * x, 0.93, 1);
    knock(o, rate, kind === 'down' ? 0.13 : 0.125, wood(700 + 40 * rnd()), 0.035);
    return 0.2; } },
};

// Loudest 50 ms, with the lowest notes counted less, as the ear does.
export function loudest(o, rate) {
  const w = Math.round(rate * 0.05), k = Math.exp(-TAU * 200 / rate); let lx = 0, ly = 0, sum = 0, top = 0; const sq = new Float32Array(o.length);
  for (let i = 0; i < o.length; i++) { ly = k * (ly + o[i] - lx); lx = o[i]; sq[i] = ly * ly; sum += sq[i]; if (i >= w) sum -= sq[i - w]; if (sum > top) top = sum; }
  return Math.sqrt(top / w);
}
// To the wanted loudness, no point above PEAK, no step at either end.
export const PEAK = 0.35;
function settle(o, rate, level, attack = 0.001) {
  const fade = Math.round(rate * 0.012), rise = Math.round(rate * attack);
  for (let i = 0; i < rise; i++) o[i] *= i / rise;
  for (let i = 0; i < fade; i++) o[o.length - 1 - i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / fade);
  let top = 0; for (const v of o) top = Math.max(top, Math.abs(v));
  const g = Math.min(Math.pow(10, level / 20) / (loudest(o, rate) || 1), PEAK / (top || 1));
  for (let i = 0; i < o.length; i++) o[i] *= g;
  return o;
}
export function makeSound(name, options = {}, rate = 48000, seed = 1) {
  const s = SOUNDS[name], long = new Float32Array(Math.round(rate * 0.6)), len = s.make(long, rate, chance(seed * 7919 + hash(name)), options);
  // A gentle roof over the hiss: fine leaves near the ear, not steam.
  for (let twice = 0; twice < 2; twice++) { const k = 1 - Math.exp(-TAU * 8000 / rate); let y = 0; for (let i = 0; i < long.length; i++) long[i] = y += k * (long[i] - y); }
  return settle(long.slice(0, Math.round(len * rate)), rate, s.level + 1.2 * size(options.amount ?? 1));
}

// A dying sine by its recurrence, since a finish asks for twenty notes at once.
function ring(o, rate, f, gain, decay) {
  const r = Math.exp(-1 / (decay * rate)), w = TAU * f / rate, a1 = 2 * r * Math.cos(w), a2 = r * r, n = Math.min(o.length, Math.round(decay * 9 * rate));
  for (let i = 0, y1 = -Math.sin(w) / r, y2 = -Math.sin(2 * w) / a2; i < n; i++) { const y = a1 * y1 - a2 * y2; y2 = y1; y1 = y; o[i] += y * gain; }
}
// A small wooden tine under a thumb. Partials fall away fast; what stays is nearly a pure tone, so any two are smooth together.
export const NOTE_LEVEL = -24;
export const PARTIALS = [[1, 1, 0.23], [2, 0.16, 0.12], [3, 0.04, 0.07], [5.4, 0.05, 0.02]];
export const hertz = midi => 440 * Math.pow(2, (midi - 69) / 12);
export function makeNote(midi, rate = 48000, seed = 1) {
  const f = hertz(midi), slow = Math.sqrt(440 / f), o = new Float32Array(Math.round(rate * 0.95)), rnd = chance(seed + midi * 31);
  for (const [m, g, d] of PARTIALS) { const v = m > 1 ? g * (0.8 + 0.4 * rnd()) : g; ring(o, rate, f * m, v, d * slow); }
  for (let i = 0; i < rate * 0.005; i++) o[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / (rate * 0.005));
  grain(o, rate, rnd, 0, 1500, 0.9, 0.12, 0.004);                                       // the thumb
  return settle(o, rate, NOTE_LEVEL, 0.0005);
}

// A whole song in one piece, on the same tine left to ring a little longer, in a small room.
const RINGING = [[1, 1, 0.3], [2, 0.16, 0.14], [3, 0.04, 0.07], [5.4, 0.05, 0.02]], ROOM = [[0.031, 0.16], [0.047, 0.13], [0.071, 0.1], [0.113, 0.07], [0.167, 0.05]];
export function makeSong(notes, rate = 48000) {
  const o = new Float32Array(Math.ceil((Math.max(...notes.map(n => n.at)) + 2.2) * rate)), rise = rate * 0.003;
  for (const n of notes) {
    const f = hertz(n.midi), slow = Math.sqrt(440 / f), from = Math.round(n.at * rate), one = new Float32Array(Math.min(o.length - from, Math.round(rate * 2)));
    for (const [m, g, d] of RINGING) ring(one, rate, f * m, g * n.gain, d * slow);
    for (let i = 0; i < one.length; i++) o[from + i] += i < rise ? one[i] * i / rise : one[i];
  }
  const dry = o.slice(); for (const [d, g] of ROOM) for (let k = Math.round(d * rate), i = k; i < o.length; i++) o[i] += dry[i - k] * g;
  for (let i = 0, k = Math.round(rate * 0.3); i < k; i++) o[o.length - 1 - i] *= i / k;
  return settle(o, rate, SONG_LEVEL);
}
export const SONG_LEVEL = -19;

// ---------- the desk: how much may sound at once ----------
// Everything asked for passes here. It answers with a loudness, or 0 for "leave it out". Notes always pass, unless there are far too many.
export const LIMITS = { voices: 12, family: 3, calm: 0.45, sink: 0.35, together: 0.8 };
export function makeDesk() {
  let live = []; const last = {}, busy = {}, when = {};
  return {
    ask(family, t, len, peak, gap = 0) {
      live = live.filter(v => v.end > t);
      if (family === 'note') { if (live.length >= LIMITS.voices + 8) return 0; }
      else if (t - (last[family] ?? -9) < gap || live.length >= LIMITS.voices || live.filter(v => v.family === family).length >= LIMITS.family) return 0;
      // The busier a family has been in the last half second, the softer the next: a long stroke sinks to a murmur.
      const b = (busy[family] ?? 0) * Math.exp(-(t - (when[family] ?? t)) / LIMITS.calm);
      busy[family] = b + 1; when[family] = t; last[family] = t;
      let g = family === 'note' ? 1 : 1 / (1 + LIMITS.sink * b);
      const sum = live.reduce((s, v) => s + v.peak * Math.min(1, (v.end - t) / v.len), 0);            // what the others still have in them
      g = Math.min(g, Math.max(0, LIMITS.together - sum) / peak);
      if (g < 0.05) return 0;
      live.push({ family, end: t + len, len, peak: peak * g });
      return g;
    },
    clear() { live = []; },
  };
}

// ---------- the browser ----------
export function createSound({ makeContext, clock = () => performance.now(), offline = false } = {}) {
  makeContext ??= () => { const A = globalThis.AudioContext ?? globalThis.webkitAudioContext; return A ? new A({ latencyHint: 'interactive' }) : null; };
  let ctx = null, out = null, on = true, broken = false, asked = -1e9, hidden = false, touched = offline, B = null, tune = null, desk = makeDesk(), pairs = -1;
  const pools = new Map(), playing = new Set();

  function open() {
    if (ctx || broken) return;
    try { ctx = makeContext(); if (!ctx) { broken = true; return; } out = ctx.createGain(); out.gain.value = 1; out.connect(ctx.destination); } catch { ctx = null; broken = true; }
  }
  const quietly = f => { try { const p = f(); p?.catch?.(() => {}); } catch { /* no sound, no harm */ } };
  // Called on every press and key: cheap when all is well. A context may be put to sleep by the system at any time (phone call, other app).
  function touch() {
    touched = true;
    if (!on || hidden || broken) return;
    open();
    if (ctx && ctx.state !== 'running') { asked = clock(); quietly(() => ctx.resume()); }
  }
  // A sound may wait for a context which is just waking, but never pile up behind one that stays shut.
  const ready = () => on && !hidden && touched && ctx && (offline || ctx.state === 'running' || clock() - asked < 250);

  function buffer(data) { const b = ctx.createBuffer(1, data.length, ctx.sampleRate); b.copyToChannel(data, 0); return b; }
  function pick(key, count, make) {
    let p = pools.get(key); if (!p) pools.set(key, p = { list: [], next: 0, rnd: chance(hash(key)) });
    if (p.list.length < count) { const data = make(p.list.length + 1); let peak = 0; for (const v of data) peak = Math.max(peak, Math.abs(v)); p.list.push({ buf: buffer(data), peak }); p.next = p.list.length - 1; }
    else p.next = (p.next + 1 + Math.floor(p.rnd() * (count - 1))) % count;              // never the same twice running
    return { ...p.list[p.next], rnd: p.rnd };
  }
  const side = x => Math.max(-1, Math.min(1, (x - 0.5) * 1.1));                         // the garden is not wider than the screen
  function start(family, v, { t, gain, rate = 1, from = 0.5, to = from, gap = 0 }) {
    const len = v.buf.duration / rate, g = desk.ask(family, t, len, v.peak * gain, gap);
    if (!g) return false;
    const src = ctx.createBufferSource(), vol = ctx.createGain(); src.buffer = v.buf; src.playbackRate.value = rate; vol.gain.value = g * gain;
    src.connect(vol);
    if (ctx.createStereoPanner) { const pan = ctx.createStereoPanner(); pan.pan.setValueAtTime(side(from), t); if (to !== from) pan.pan.linearRampToValueAtTime(side(to), t + len); vol.connect(pan).connect(out); }
    else vol.connect(out);
    const one = { src, vol }; playing.add(one); src.onended = () => playing.delete(one);
    src.start(t); return true;
  }
  const note = (midi, t, gain, from) => { const v = pick('note' + midi, 2, seed => makeNote(midi, ctx.sampleRate, seed)); return start('note', v, { t, gain: gain * (0.9 + 0.1 * v.rnd()), from }); };
  const place = i => B && B.people[i] ? (B.people[i].c + 0.5) / B.C : 0.5;

  function play(name, o = {}) {
    if (!ready()) return false;
    try {
      const t = o.at ?? ctx.currentTime + (o.after ?? 0);
      if (name === 'pair') {
        if (!tune || !o.pair) return false;
        const [a, b] = [...o.pair].sort((x, y) => x - y), [m, n] = tune.notesOf(a, b);
        // Several found by one mark follow each other; from the fifth on they keep it to themselves.
        const s = Math.max(t, pairs); if (s - t > 0.7) return false; pairs = s + 0.2;
        const first = note(m, s, 1, place(a)); note(n, s + 0.1, 0.85, place(b)); return first;
      }
      const s = SOUNDS[name]; if (!s) return false;
      const step = size(o.amount ?? 1), key = `${name} ${o.kind ?? ''} ${step}`, v = pick(key, 6, seed => makeSound(name, { ...o, amount: 1 << step }, ctx.sampleRate, seed));
      return start(s.family, v, { t, gap: s.gap, gain: 0.85 + 0.15 * v.rnd(), rate: 0.95 + 0.1 * v.rnd(), from: o.from ?? o.pan ?? 0.5, to: o.to ?? o.from ?? o.pan ?? 0.5 });
    } catch { return false; }
  }
  function hush() {
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const { src, vol } of playing) quietly(() => { vol.gain.cancelScheduledValues(t); vol.gain.setTargetAtTime(0, t, 0.02); src.stop(t + 0.12); });
    playing.clear(); desk.clear(); pairs = -1;
  }
  function finish(pairs, o = {}) {
    if (!B) return { length: 0, beats: [] };
    const p = phraseOf(B, pairs, tune);
    if (ready()) quietly(() => { const t = (o.at ?? ctx.currentTime) + Math.max(0.03, o.after ?? 0); start('note', pick(`song ${tune.song.name} ${tune.up}`, 1, () => makeSong(p.notes, ctx.sampleRate)), { t, gain: 1 }); });
    return { length: p.length, beats: p.beats };
  }
  function show(visible) { hidden = !visible; if (!ctx) return; if (hidden) { hush(); quietly(() => ctx.suspend()); } else if (on && touched) { asked = clock(); quietly(() => ctx.resume()); } }

  return {
    play, finish, hush, touch,
    board(board, song) { hush(); B = board; tune = board ? tuneOf(board, song) : null; },
    on(yes) { if (yes === undefined) return on; on = !!yes; if (on) { if (touched) touch(); } else if (ctx) { hush(); const c = ctx; setTimeout(() => { if (!on) quietly(() => c.suspend()); }, 150); } return on; },
    attach(doc) {
      if (!doc?.addEventListener) return;
      for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) doc.addEventListener(e, touch, { capture: true, passive: true });
      doc.addEventListener('visibilitychange', () => show(doc.visibilityState !== 'hidden'));
      show(doc.visibilityState !== 'hidden');
    },
    get state() { return broken ? 'missing' : ctx?.state ?? 'untouched'; },
  };
}
export const sound = createSound();
