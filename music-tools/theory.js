/* Note names, chords and keys, shared by the tools. No DOM: tried in Node (tests/music-tools.test.mjs). */

export const SHARPS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export const FLATS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
/* The names the note buttons show: the usual spelling of each black key. */
export const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const mod = (n, m = 12) => ((n % m) + m) % m;

export const pcOf = (midi) => mod(Math.round(midi));
export const hzOf = (midi, a4 = 440) => a4 * 2 ** ((midi - 69) / 12);
export const midiOfHz = (hz, a4 = 440) => 69 + 12 * Math.log2(hz / a4);
export const nameOf = (pc, flats = false) => (flats ? FLATS : SHARPS)[mod(pc)];
export const octaveOf = (midi) => Math.floor(Math.round(midi) / 12) - 1;

/* 'C', 'F#', 'Bb', 'E♭' -> pitch class, or null */
export function pcOfName(s) {
  const m = /^([A-Ga-g])([#♯b♭]?)$/.exec(String(s).trim());
  if (!m) return null;
  return mod(LETTER[m[1].toUpperCase()] + (/[#♯]/.test(m[2]) ? 1 : /[b♭]/.test(m[2]) ? -1 : 0));
}

/* Keys whose signature has flats: F and everything round the circle the flat way.
   F♯ major (6 sharps) and its minor are spelled with sharps; G♭ is offered beside it. */
const FLAT_MAJORS = new Set([5, 10, 3, 8, 1]);
const FLAT_MINORS = new Set([2, 7, 0, 5, 10, 3]);
export const keyUsesFlats = (pc, minor = false) => (minor ? FLAT_MINORS : FLAT_MAJORS).has(mod(pc));

/* Chord qualities: the symbol after the root, its name and its notes (semitones above the root). */
export const QUALITIES = [
  { id: '', name: 'major', notes: [0, 4, 7] },
  { id: 'm', name: 'minor', notes: [0, 3, 7] },
  { id: '7', name: '7', notes: [0, 4, 7, 10] },
  { id: 'maj7', name: 'maj7', notes: [0, 4, 7, 11] },
  { id: 'm7', name: 'm7', notes: [0, 3, 7, 10] },
  { id: '6', name: '6', notes: [0, 4, 7, 9] },
  { id: 'm6', name: 'm6', notes: [0, 3, 7, 9] },
  { id: 'sus2', name: 'sus2', notes: [0, 2, 7] },
  { id: 'sus4', name: 'sus4', notes: [0, 5, 7] },
  { id: '7sus4', name: '7sus4', notes: [0, 5, 7, 10] },
  { id: 'add9', name: 'add9', notes: [0, 4, 7, 14] },
  { id: '9', name: '9', notes: [0, 4, 7, 10, 14] },
  { id: 'dim', name: 'dim', notes: [0, 3, 6] },
  { id: 'dim7', name: 'dim7', notes: [0, 3, 6, 9] },
  { id: 'm7b5', name: 'm7♭5', notes: [0, 3, 6, 10] },
  { id: 'aug', name: 'aug', notes: [0, 4, 8] },
];
export const quality = (id) => QUALITIES.find((q) => q.id === id) || null;

/* Other ways people write the same qualities. */
const ALIASES = {
  '': '', M: '', maj: '', major: '', m: 'm', min: 'm', '-': 'm', minor: 'm',
  7: '7', dom7: '7', maj7: 'maj7', M7: 'maj7', 'Δ': 'maj7', 'Δ7': 'maj7', m7: 'm7', min7: 'm7', '-7': 'm7',
  6: '6', m6: 'm6', min6: 'm6', sus2: 'sus2', sus: 'sus4', sus4: 'sus4', '7sus4': '7sus4', '7sus': '7sus4',
  add9: 'add9', 2: 'add9', add2: 'add9', 9: '9', dim: 'dim', '°': 'dim', o: 'dim', dim7: 'dim7', '°7': 'dim7', o7: 'dim7',
  m7b5: 'm7b5', 'm7♭5': 'm7b5', 'ø': 'm7b5', 'ø7': 'm7b5', aug: 'aug', '+': 'aug',
};

/* 'F#m7', 'Bb', 'G/B', 'Cmaj7' -> { root, quality, bass } (pitch classes; bass null), or null */
export function parseChord(s) {
  const m = /^([A-G])([#♯b♭]?)([^/\s]*)(?:\/([A-G][#♯b♭]?))?$/.exec(String(s).trim());
  if (!m) return null;
  const q = ALIASES[m[3]];
  if (q === undefined) return null;
  const bass = m[4] ? pcOfName(m[4]) : null;
  return { root: pcOfName(m[1] + m[2]), quality: q, bass, flat: /[b♭]/.test(m[2]) || /[b♭]/.test(m[4] || '') };
}

/* How a quality is written after its root: '', 'm', '7', 'm7♭5'... */
export const symbol = (q) => (q === 'm7b5' ? 'm7♭5' : q);
export const chordName = (root, q = '', flats = false, bass = null) =>
  nameOf(root, flats) + symbol(q) + (bass == null ? '' : '/' + nameOf(bass, flats));

/* The pitch classes a chord sounds. */
export const chordPcs = (root, q) => [...new Set((quality(q)?.notes || [0, 4, 7]).map((n) => mod(root + n)))];

/* The key a set of chords is most likely in: { root, minor }. The first chord and the last
   count most; then the key whose own chords hold the most of them. */
const MAJOR_TRIADS = [[0, ''], [2, 'm'], [4, 'm'], [5, ''], [7, ''], [9, 'm'], [11, 'dim']];
export function guessKey(chords) {
  if (!chords.length) return { root: 0, minor: false };
  let best = null;
  for (let k = 0; k < 12; k++) {
    for (const minor of [false, true]) {
      const tonic = minor ? mod(k + 9) : k;
      let score = 0;
      chords.forEach((c, i) => {
        const triad = c.quality.startsWith('m') && !c.quality.startsWith('maj') ? 'm' : c.quality.startsWith('dim') || c.quality === 'm7b5' ? 'dim' : '';
        const fits = MAJOR_TRIADS.some(([d, t]) => mod(k + d) === c.root && t === triad) || (minor && c.root === mod(tonic + 7) && triad === '');
        if (fits) score += 1;
        if (c.root === tonic && ((triad === 'm') === minor)) score += i === 0 || i === chords.length - 1 ? 3 : 1;
      });
      if (!best || score > best.score) best = { root: tonic, minor, score };
    }
  }
  return { root: best.root, minor: best.minor };
}

export function keyName(root, minor = false) {
  const flats = keyUsesFlats(root, minor);
  return nameOf(root, flats) + (minor ? 'm' : '');
}

/* Moves every chord in text by n semitones, spelled for the new key. A line is chords only
   if every word on it is a chord (or a bar line); chords in [brackets] move anywhere. */
const CHORD_WORD = /^[|:(]*([A-G][#♯b♭]?[^/\s|)]*(?:\/[A-G][#♯b♭]?)?)[|:)]*$/;
export function transposeText(text, n, flats) {
  const move = (tok) => {
    const c = parseChord(tok);
    if (!c) return tok;
    return chordName(mod(c.root + n), c.quality, flats, c.bass == null ? null : mod(c.bass + n));
  };
  return String(text).split('\n').map((line) => {
    line = line.replace(/\[([^\]\s]+)\]/g, (all, tok) => (parseChord(tok) ? `[${move(tok)}]` : all));
    const words = line.trim().split(/\s+/).filter(Boolean);
    const chordLine = words.length && words.every((w) => /^[|:%/.-]+$/.test(w) || (CHORD_WORD.test(w) && parseChord(CHORD_WORD.exec(w)[1])));
    if (!chordLine) return line;
    return line.replace(/\S+/g, (w) => {
      const m = CHORD_WORD.exec(w);
      if (!m || !parseChord(m[1])) return w;
      return w.replace(m[1], move(m[1]));
    });
  }).join('\n');
}

/* Every chord in text, in order (the ones transposeText would move). */
export function chordsIn(text) {
  const out = [];
  for (const line of String(text).split('\n')) {
    for (const m of line.matchAll(/\[([^\]\s]+)\]/g)) { const c = parseChord(m[1]); if (c) out.push(c); }
    const words = line.replace(/\[[^\]]*\]/g, ' ').trim().split(/\s+/).filter(Boolean);
    if (words.length && words.every((w) => /^[|:%/.-]+$/.test(w) || (CHORD_WORD.test(w) && parseChord(CHORD_WORD.exec(w)[1])))) {
      for (const w of words) { const m = CHORD_WORD.exec(w); const c = m && parseChord(m[1]); if (c) out.push(c); }
    }
  }
  return out;
}

/* The circle of fifths, from C round the sharp way. */
export const CIRCLE = Array.from({ length: 12 }, (_, i) => mod(i * 7));
/* Sharps (+) or flats (-) in a major key's signature. */
export function signature(pc) {
  const i = CIRCLE.indexOf(mod(pc));
  return i <= 6 ? i : i - 12;
}
/* A major key's own chords, I to vii°: { root, quality, numeral }. */
export function keyChords(pc) {
  return [['I', 0, ''], ['ii', 2, 'm'], ['iii', 4, 'm'], ['IV', 5, ''], ['V', 7, ''], ['vi', 9, 'm'], ['vii°', 11, 'dim']]
    .map(([numeral, d, q]) => ({ numeral, root: mod(pc + d), quality: q }));
}
