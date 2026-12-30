// Endings for a solved garden, composed by hand. The gardens take them in turn. Times in beats; notes as name + octave, "-" is a rest.
// tune: [length in beats, note] one after the other. low: [beat, notes...] what lies under it.
export const SONGS = [
  { name: 'Flourish', about: 'Short and bright, a run up and home. About two seconds.', bpm: 150, tune: 'G4/.5 C5/.5 E5/.5 G5/1 E5/.5 G5/.5 C6/2', low: [[.5, 'C4'], [2, 'G3 B3'], [3.5, 'C3 G3 E4']] },
  { name: 'Curtsey', about: 'A cheerful little dance, two halves: up, and down again.', bpm: 138, tune: 'G4/.5 C5/1 D5/.5 E5/.5 G5/1 E5/1 F5/.5 E5/.5 D5/.5 B4/.5 C5/2', low: [[.5, 'C3'], [1.5, 'E4 G4'], [2.5, 'E3'], [3.5, 'G4 C5'], [4.5, 'F3 A3'], [5.5, 'G3 F4'], [6.5, 'C3 G3 E4']] },
  { name: 'Waltz', about: 'Three in a bar, light, like a music box.', bpm: 176, tune: 'E5/2 G5/1 F5/1 E5/1 D5/1 B4/2 D5/1 C5/3', low: [[0, 'C3'], [1, 'E4 G4'], [2, 'E4 G4'], [3, 'F3'], [4, 'A3 C4'], [5, 'A3 C4'], [6, 'G3'], [7, 'F4 G4'], [8, 'F4 G4'], [9, 'C3'], [10, 'G3 E4']] },
  { name: 'Jig', about: 'Quick and skipping, a question and its answer.', bpm: 336, tune: 'E5/1 D5/1 C5/1 G4/2 C5/1 D5/1 E5/1 F5/1 D5/2 G4/1 E5/2 C5/1 D5/2 B4/1 C5/5', low: [[0, 'C3 E4'], [3, 'C4 E4'], [6, 'F3 A3'], [9, 'G3 B3'], [12, 'C3 G3'], [15, 'G3 F4'], [18, 'C3 G3 E4']] },
  { name: 'Evening', about: 'Slow and warm, for a garden at dusk.', bpm: 104, tune: 'E5/1 B4/.5 C5/.5 D5/1 G4/1 A4/.5 C5/.5 F5/.5 D5/.5 E5/2', low: [[0, 'C3 G3'], [1, 'E4'], [2, 'B3 D4'], [4, 'F3 C4'], [5, 'G3 B3'], [6, 'C3 G3 C5']] },
  { name: 'Old song', about: 'Begins in minor, like a folk song, and ends in major.', bpm: 132, tune: 'A4/1 C5/.5 B4/.5 A4/.5 E5/1 D5/.5 C5/.5 B4/.5 G4/.5 B4/.5 A4/2', low: [[0, 'A3 E4'], [2, 'A3 C4'], [4, 'F3 A3'], [5, 'E3 B3'], [6, 'A3 C#4 E4']] },
];
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const midi = n => { const [, l, s, o] = n.match(/^([A-G])(#?)(\d)$/); return 12 * (+o + 1) + STEP[l] + (s ? 1 : 0); };
// [{ at, midi, gain, top }] in seconds, moved by `up` semitones
export function notes(t, up = 0) {
  const beat = 60 / t.bpm, out = []; let at = 0;
  for (const w of t.tune.split(' ')) { const [n, d] = w.split('/'); if (n !== '-') out.push({ at: at * beat, midi: midi(n) + up, gain: Math.abs(at % 1) < .01 ? 1 : .88, top: true }); at += +d; }
  for (const [b, chord] of t.low) chord.split(' ').forEach((n, i) => out.push({ at: b * beat + i * .012, midi: midi(n) + up, gain: i ? .34 : .5 }));
  return out.sort((a, b) => a.at - b.at);
}
