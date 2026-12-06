/* Music Memory's decks and what each card plays.
   - Instruments: a picture (the museum's drawings) and its name. Both cards play the instrument.
   - Listen: every card looks the same; match the two that sound the same. A pair shows its
     picture once it's found.
   - Music Words: a symbol (symbols.js) and its word. Both cards play what the symbol means:
     loud, soft, high, low, long... A rest plays nothing.
   A sound is a list of parts, { i: instrument in /assets/sounds/, n: [[seconds, midi, length, vol, rate]] }
   (a hit takes no midi). `level` is the first size a card can come up in: 1 Easy, 2 Medium, 3 Hard.
   No two cards of one game share a `group`, so they always look and sound different. */

export const SIZES = {
  easy: { name: 'Easy', pairs: 3 },
  medium: { name: 'Medium', pairs: 6 },
  hard: { name: 'Hard', pairs: 10 },
};
const LEVEL = { easy: 1, medium: 2, hard: 3 };

/* ---- Sounds ---- */

export const arp = (i, notes, step = 0.14, { dur = 0.35, last = 0.9, vol = 0.3 } = {}) =>
  ({ i, n: notes.map((m, k) => [k * step, m, k === notes.length - 1 ? last : dur, vol]) });
export const strum = (i, notes, at = [0], { gap = 0.03, dur = 1, vol = 0.24 } = {}) =>
  ({ i, n: at.flatMap((t) => notes.map((m, k) => [t + k * gap, m, dur, vol])) });
export const hits = (i, at, vol = 0.6, rate = 1) => ({ i, n: at.map((t) => [t, 0, null, vol, rate]) });
export const notes = (i, list, vol = 0.3) => ({ i, n: list.map(([t, m, dur]) => [t, m, dur, vol]) });

/* ---- Instruments (and the Listen deck) ---- */

export const INSTRUMENTS = [
  { id: 'piano', name: 'Piano', level: 1, group: 'keys', sound: [arp('piano', [60, 64, 67, 72])] },
  { id: 'drums', name: 'Drums', level: 1, group: 'kit',
    sound: [hits('kit-kick', [0, 0.5, 0.625], 0.7), hits('kit-snare', [0.25, 0.75], 0.55), hits('kit-hihat-closed', [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75], 0.3)] },
  { id: 'guitar', name: 'Guitar', level: 1, group: 'strum', sound: [strum('guitar', [48, 52, 55, 60, 64], [0, 0.45])] },
  { id: 'violin', name: 'Violin', level: 1, group: 'bowed', sound: [arp('violin', [67, 71, 74, 79], 0.24, { dur: 0.3, last: 1 })] },
  { id: 'trumpet', name: 'Trumpet', level: 1, group: 'brass-high', sound: [notes('trumpet', [[0, 60, 0.12], [0.15, 64, 0.12], [0.3, 67, 0.12], [0.45, 72, 0.8]])] },
  { id: 'flute', name: 'Flute', level: 1, group: 'flute', sound: [arp('flute', [72, 76, 79, 84], 0.2, { dur: 0.25, last: 0.9 })] },
  { id: 'xylophone', name: 'Xylophone', level: 1, group: 'mallets', sound: [arp('xylophone', [72, 76, 79, 84, 79, 84], 0.1, { dur: 0.3, last: 0.6 })] },
  { id: 'tambourine', name: 'Tambourine', level: 1, group: 'jingles', sound: [hits('tambourine', [0, 0.25, 0.5], 0.6)] },
  { id: 'triangle', name: 'Triangle', level: 1, group: 'ring', sound: [hits('triangle', [0, 0.5], 0.5)] },
  { id: 'harp', name: 'Harp', level: 2, group: 'harp', sound: [arp('harp', [60, 62, 64, 65, 67, 69, 71, 72, 74, 76], 0.05, { dur: 1, last: 1.2, vol: 0.26 })] },
  { id: 'saxophone', name: 'Saxophone', level: 2, group: 'reeds', sound: [arp('tenor-sax', [55, 59, 62, 67], 0.18, { dur: 0.25, last: 0.8 })] },
  { id: 'tuba', name: 'Tuba', level: 2, group: 'brass-low', sound: [notes('tuba', [[0, 36, 0.25], [0.3, 43, 0.25], [0.6, 36, 0.25], [0.9, 43, 0.4]], 0.34)] },
  { id: 'cymbals', name: 'Cymbals', level: 2, group: 'crash', sound: [hits('cymbal', [0], 0.5)] },
  { id: 'banjo', name: 'Banjo', level: 2, group: 'strum', sound: [arp('banjo', [55, 59, 62, 67, 62, 59, 55, 59], 0.09, { dur: 0.5, last: 0.8, vol: 0.26 })] },
  { id: 'ukulele', name: 'Ukulele', level: 2, group: 'strum', sound: [strum('ukulele', [67, 60, 64, 72], [0, 0.4])] },
  { id: 'cello', name: 'Cello', level: 2, group: 'bowed', sound: [arp('cello', [48, 52, 55, 60], 0.26, { dur: 0.3, last: 1 })] },
  { id: 'organ', name: 'Organ', level: 2, group: 'keys', sound: [notes('organ', [[0, 48, 1.1], [0, 60, 1.1], [0, 64, 1.1], [0, 67, 1.1]], 0.16)] },
  { id: 'bongos', name: 'Bongos', level: 2, group: 'skins', sound: [hits('bongo-high', [0, 0.15, 0.45], 0.6), hits('bongo-low', [0.3, 0.6], 0.6)] },
  { id: 'sleigh-bells', name: 'Sleigh bells', level: 2, group: 'jingles', sound: [hits('sleigh-bells', [0, 0.4], 0.5)] },
  { id: 'snare', name: 'Snare drum', level: 2, group: 'skins', sound: [hits('snare', [0, 0.25, 0.375, 0.5], 0.5)] },
  { id: 'clarinet', name: 'Clarinet', level: 3, group: 'reeds', sound: [arp('clarinet', [60, 64, 67, 72], 0.2, { dur: 0.25, last: 0.8 })] },
  { id: 'trombone', name: 'Trombone', level: 3, group: 'brass-low', sound: [arp('trombone', [43, 47, 50, 55], 0.24, { dur: 0.25, last: 0.8 })] },
  { id: 'horn', name: 'French horn', level: 3, group: 'brass-high', sound: [arp('horn', [53, 57, 60, 65], 0.24, { dur: 0.3, last: 0.9 })] },
  { id: 'timpani', name: 'Timpani', level: 3, group: 'boom', sound: [notes('timpani', [[0, 43, 0.6], [0.4, 48, 1]], 0.34)] },
  { id: 'cowbell', name: 'Cowbell', level: 3, group: 'ring', sound: [hits('cowbell', [0, 0.25, 0.5], 0.5)] },
  { id: 'gong', name: 'Gong', level: 3, group: 'crash', sound: [hits('gong', [0], 0.6)] },
  { id: 'glockenspiel', name: 'Glockenspiel', level: 3, group: 'mallets', sound: [arp('glockenspiel', [84, 88, 91, 96], 0.12, { dur: 0.5, last: 0.9, vol: 0.22 })] },
  { id: 'marimba', name: 'Marimba', level: 3, group: 'mallets', sound: [arp('marimba', [60, 64, 67, 72], 0.12, { dur: 0.4, last: 0.8 })] },
  { id: 'congas', name: 'Congas', level: 3, group: 'skins', sound: [hits('conga', [0, 0.3, 0.45], 0.6, 1.08), hits('conga', [0.6], 0.6, 0.86)] },
  { id: 'bass', name: 'Double bass', level: 3, group: 'bowed', sound: [arp('bass', [36, 40, 43, 48], 0.26, { dur: 0.3, last: 1, vol: 0.34 })] },
  { id: 'oboe', name: 'Oboe', level: 3, group: 'reeds', sound: [arp('oboe', [62, 66, 69, 74], 0.2, { dur: 0.25, last: 0.8 })] },
  { id: 'bassoon', name: 'Bassoon', level: 3, group: 'reeds', sound: [arp('bassoon', [43, 47, 50, 55], 0.22, { dur: 0.25, last: 0.8 })] },
  { id: 'kalimba', name: 'Kalimba', level: 3, group: 'mallets', sound: [arp('kalimba', [60, 64, 67, 72], 0.15, { dur: 0.6, last: 0.9 })] },
  { id: 'bassdrum', name: 'Bass drum', level: 3, group: 'boom', sound: [hits('bass-drum', [0, 0.5], 0.7)] },
  { id: 'electric-guitar', name: 'Electric guitar', level: 3, group: 'strum', sound: [strum('electric-guitar', [40, 47, 52], [0, 0.35], { gap: 0.02, dur: 0.3, vol: 0.22 })] },
  { id: 'shaker', name: 'Shaker', level: 3, group: 'shake', sound: [hits('shaker', [0, 0.125, 0.25, 0.375, 0.5], 0.5)] },
];

/* ---- Music words ---- */

const loud = (vol) => [notes('piano', [[0, 48, 1.2], [0, 55, 1.2], [0, 60, 1.2], [0, 64, 1.2], [0, 67, 1.2]], vol)];
const swell = (vols) => [{ i: 'piano', n: vols.map((v, k) => [k * 0.17, 60, 0.3, v]) }];

export const WORDS = [
  { id: 'quarter', name: 'du', level: 1, group: 'quarter', sound: [hits('conga', [0], 0.7)] },
  { id: 'eighths', name: 'du de', level: 1, group: 'eighths', sound: [hits('conga', [0, 0.25], 0.7)] },
  { id: 'rest', name: 'rest', level: 1, group: 'rest', sound: [] },
  { id: 'forte', name: 'forte', level: 1, group: 'forte', sound: loud(0.4) },
  { id: 'piano', name: 'piano', level: 1, group: 'piano', sound: loud(0.02) },
  { id: 'treble', name: 'treble clef', level: 1, group: 'treble', sound: [arp('piano', [72, 76, 79, 84])] },
  { id: 'bass', name: 'bass clef', level: 2, group: 'bass', sound: [arp('piano', [48, 43, 40, 36], 0.16, { vol: 0.36 })] },
  { id: 'fermata', name: 'fermata', level: 2, group: 'fermata', sound: [notes('organ', [[0, 60, 2.4], [0, 64, 2.4], [0, 67, 2.4]], 0.15)] },
  { id: 'repeat', name: 'repeat', level: 2, group: 'repeat', sound: [notes('piano', [[0, 60, 0.2], [0.18, 62, 0.2], [0.36, 64, 0.35], [0.7, 60, 0.2], [0.88, 62, 0.2], [1.06, 64, 0.5]])] },
  { id: 'staff', name: 'staff', level: 2, group: 'staff', sound: [arp('piano', [64, 67, 71, 74, 77], 0.14)] },
  { id: 'crescendo', name: 'crescendo', level: 3, group: 'crescendo', sound: swell([0.04, 0.1, 0.18, 0.28, 0.4, 0.55]) },
  { id: 'decrescendo', name: 'decrescendo', level: 3, group: 'decrescendo', sound: swell([0.55, 0.4, 0.28, 0.18, 0.1, 0.04]) },
  { id: 'sharp', name: 'sharp', level: 3, group: 'sharp', sound: [notes('piano', [[0, 60, 0.4], [0.45, 61, 0.8]])] },
  { id: 'flat', name: 'flat', level: 3, group: 'flat', sound: [notes('piano', [[0, 64, 0.4], [0.45, 63, 0.8]])] },
];

export const DECKS = {
  instruments: { id: 'instruments', name: 'Instruments', color: 'var(--orange)', pool: INSTRUMENTS },
  listen: { id: 'listen', name: 'Listen', color: 'var(--teal)', pool: INSTRUMENTS },
  words: { id: 'words', name: 'Music Words', color: 'var(--purple)', pool: WORDS },
};

/** The pairs for a game: as many as the size takes, at that size's level, no two of a group. */
export function draw(deck, size, random = Math.random) {
  const want = SIZES[size].pairs;
  const pool = DECKS[deck].pool.filter((p) => p.level <= LEVEL[size]);
  const out = [];
  const groups = new Set();
  const left = [...pool];
  while (out.length < want && left.length) {
    const [p] = left.splice(Math.floor(random() * left.length), 1);
    if (groups.has(p.group)) continue;
    groups.add(p.group);
    out.push(p);
  }
  return out;
}

/** How long a sound lasts, in seconds. */
export const length = (sound) => Math.max(0, ...sound.flatMap((p) => p.n.map(([t, , dur]) => t + (dur ?? 0.5))));

/** Stars for finishing in `turns` (three for close to perfect, never fewer than one). */
export function stars(size, turns) {
  const n = SIZES[size].pairs;
  if (turns <= Math.round(n * 1.6)) return 3;
  if (turns <= Math.round(n * 2.5)) return 2;
  return 1;
}
