/* Chord shapes for fretted instruments, found rather than listed, so every root and quality has
   them: each string takes a fret (or none) inside a hand's reach, every note of the chord is
   there, and the easiest shapes come first (open strings, low on the neck, few fingers).
   No DOM: tried in Node (tests/music-tools.test.mjs). */

import { chordPcs, quality } from './theory.js';

/* Strings from the lowest (thickest) to the highest, as sounding MIDI notes.
   bass: the lowest note must be the chord's root. mute: how many of the low strings may be left out.
   The banjo's fifth string (high g, played open) is drone: it rings when G is in the chord. */
export const INSTRUMENTS = {
  guitar: { name: 'Guitar', strings: [40, 45, 50, 55, 59, 64], bass: true, mute: 2, frets: 15 },
  ukulele: { name: 'Ukulele', strings: [67, 60, 64, 69], bass: false, mute: 0, frets: 12 },
  banjo: { name: 'Banjo', strings: [50, 55, 59, 62], drone: 67, bass: false, mute: 0, frets: 15 },
};

const REACH = 3; // frets between the lowest and highest fingered note (four frets)

/* The fingers a shape needs: a barre across the lowest fret counts as one. */
export function fingers(frets) {
  const pressed = frets.map((f, i) => [f, i]).filter(([f]) => f > 0);
  if (!pressed.length) return 0;
  const low = Math.min(...pressed.map(([f]) => f));
  const at = pressed.filter(([f]) => f === low).map(([, i]) => i);
  let n = pressed.length;
  if (at.length > 1) {
    const from = at[0];
    // a barre lies flat from its first string up: nothing open or left out above it
    const flat = frets.slice(from).every((f) => f >= low);
    if (flat) n -= at.length - 1;
  }
  return n;
}

/* The barre, if the shape has one: { fret, from, to } (string indexes). */
export function barre(frets) {
  const pressed = frets.map((f, i) => [f, i]).filter(([f]) => f > 0);
  if (pressed.length < 4) return null;
  const low = Math.min(...pressed.map(([f]) => f));
  const at = pressed.filter(([f]) => f === low).map(([, i]) => i);
  if (at.length < 2 || !frets.slice(at[0]).every((f) => f >= low)) return null;
  // only worth drawing when a finger couldn't do each of them alone
  if (pressed.length <= 4) return null;
  return { fret: low, from: at[0], to: frets.length - 1 };
}

function score(frets, inst, root) {
  const played = frets.filter((f) => f >= 0);
  const pressed = played.filter((f) => f > 0);
  const lo = pressed.length ? Math.min(...pressed) : 0;
  const hi = pressed.length ? Math.max(...pressed) : 0;
  let s = 0;
  s += lo * 2.2; // up the neck
  s += (hi - lo) * 1.2; // a stretch
  s += fingers(frets) * 1.4;
  s += frets.filter((f) => f < 0).length * 1.6; // strings left out
  s -= played.filter((f) => f === 0).length * 0.6; // open strings ring
  if (barre(frets)) s += 1.5;
  if (inst.bass && hi >= 4) s += played.filter((f) => f === 0).length * 2.5; // open strings with a hand far up the neck
  // the root on top or in the bass sounds most like the chord
  const notes = frets.map((f, i) => (f >= 0 ? inst.strings[i] + f : null)).filter((n) => n != null);
  if (notes.length && ((notes[0] % 12) + 12) % 12 === root) s -= 0.8;
  return s;
}

/* Shapes for a chord, easiest first: [{ frets: [-1 for left out, 0 open, n], drone }]. */
export function shapes(inst, root, q, { max = 12 } = {}) {
  const spec = typeof inst === 'string' ? INSTRUMENTS[inst] : inst;
  const pcs = chordPcs(root, q);
  const notes = quality(q)?.notes || [0, 4, 7];
  // a chord of four or more notes may leave out its fifth, and a 9 its root too (not in the bass)
  const fifth = notes.includes(7) && pcs.length >= 4 ? (root + 7) % 12 : null;
  const need = pcs.filter((p) => p !== fifth);
  const n = spec.strings.length;
  const found = new Map();
  for (let base = 1; base <= spec.frets - REACH; base++) {
    const options = spec.strings.map((open) => {
      const o = [];
      for (let f = 0; f <= base + REACH; f++) {
        if (f > 0 && f < base) continue;
        if (pcs.includes((open + f) % 12)) o.push(f);
      }
      return o;
    });
    const pick = new Array(n);
    const walk = (i) => {
      if (i === n) {
        const frets = pick.slice();
        const played = frets.map((f, k) => (f >= 0 ? (spec.strings[k] + f) % 12 : null)).filter((x) => x != null);
        if (!need.every((p) => played.includes(p))) return;
        if (spec.bass) {
          const lowest = frets.findIndex((f) => f >= 0);
          if ((spec.strings[lowest] + frets[lowest]) % 12 !== root) return;
        }
        const pressed = frets.filter((f) => f > 0);
        if (pressed.length && Math.max(...pressed) - Math.min(...pressed) > REACH) return;
        if (fingers(frets) > 4) return;
        const key = frets.join(',');
        if (!found.has(key)) found.set(key, { frets, score: score(frets, spec, root) });
        return;
      }
      // left out: only the lowest strings, and no more than the instrument allows
      if (i < spec.mute && pick.slice(0, i).every((f) => f < 0)) {
        pick[i] = -1;
        walk(i + 1);
      }
      for (const f of options[i]) {
        pick[i] = f;
        walk(i + 1);
      }
    };
    walk(0);
  }
  const drone = spec.drone != null && pcs.includes(spec.drone % 12);
  return [...found.values()]
    .sort((a, b) => a.score - b.score)
    .slice(0, max)
    .map(({ frets }) => ({ frets, drone }));
}

/* The notes a shape sounds, lowest string first (the banjo's drone last). */
export function shapeNotes(inst, shape) {
  const spec = typeof inst === 'string' ? INSTRUMENTS[inst] : inst;
  const notes = shape.frets.map((f, i) => (f >= 0 ? spec.strings[i] + f : null)).filter((x) => x != null);
  if (spec.drone != null && shape.drone) notes.push(spec.drone);
  return notes;
}

/* A piano voicing: the chord from its root at or above lo. */
export function pianoNotes(root, q, lo = 60, inversion = 0) {
  const notes = (quality(q)?.notes || [0, 4, 7]).map((d) => lo + ((root - lo % 12 + 12) % 12) + d);
  for (let i = 0; i < inversion % notes.length; i++) notes.push(notes.shift() + 12);
  return notes;
}
