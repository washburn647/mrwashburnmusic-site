/* What there is to read: the staves, the levels, the tunes, and the chords that go with them.
   A note is its step up the white keys, octave * 7 + letter, so middle C is 28.
   Pure: the game options, the leaderboards (so the Worker too) and the tests import it. */

const NAMES = 'CDEFGAB',
  SEMI = [0, 2, 4, 5, 7, 9, 11],
  MAJOR = [...SEMI, 12];
export const nameOf = (d) => NAMES[d % 7];
export const midi = (d) => 12 * (Math.floor(d / 7) + 1) + SEMI[d % 7];
export const CLEFS = { treble: 'Treble', bass: 'Bass' };
export const STAFF = { treble: { top: 38, bottom: 30 }, bass: { top: 26, bottom: 18 } };
export const onLine = (d, staff) => (STAFF[staff].top - d) % 2 === 0;
const span = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

/* gap: seconds between random notes to begin with; min: the fastest they get; need: how many
   right answers bring a tune; beat: the fastest a tune's beat goes, in seconds.
   treble, bass: the notes, a list for each stage (a tune moves on to the next). */
export const LEVELS = {
  easy: {
    name: 'Easy',
    gap: 2.35,
    min: 1.0,
    need: 12,
    beat: 0.9,
    treble: [span(32, 34), span(32, 36), span(30, 36)],
    bass: [span(21, 23), span(21, 25), span(19, 25)],
  },
  medium: { name: 'Medium', gap: 1.85, min: 0.8, need: 16, beat: 0.7, treble: [span(30, 38)], bass: [span(18, 26)] },
  hard: { name: 'Hard', gap: 1.4, min: 0.62, need: 18, beat: 0.58, treble: [span(28, 40)], bass: [span(16, 28)] },
  super: { name: 'Super Hard', gap: 1.6, min: 0.65, need: 20, beat: 0.62, treble: [span(28, 40)], bass: [span(16, 28)], grand: true },
};

/* The places he runs through, in order (places.js draws them). */
export const PLACE_NAMES = { city: 'City', farm: 'Farm', sea: 'Seaside', snow: 'Snow' };

/* The lesson's three birds: one on a line, one in a space, then the first line again. */
export const LESSON = {
  treble: [{ d: 32, staff: 'treble' }, { d: 33, staff: 'treble' }, { d: 32, staff: 'treble' }],
  bass: [{ d: 24, staff: 'bass' }, { d: 23, staff: 'bass' }, { d: 24, staff: 'bass' }],
  grand: [{ d: 32, staff: 'treble' }, { d: 23, staff: 'bass' }, { d: 32, staff: 'treble' }],
};

/* Tunes as "scale step (0 = do):beats"; all traditional or long out of copyright. chords: one for
   each beat of the band, as the step of the scale it's built on (1, 4 or 5).
   base: the step do is on, when a tune goes below it; pick: beats before the first bar;
   pulse: beats in a beat of the band (1.5 for a tune in 6/8). */
const song = (id, name, notes, chords, more) => ({
  id,
  name,
  base: 0,
  pick: 0,
  pulse: 1,
  ...more,
  chords: chords.replaceAll(' ', ''),
  notes: notes
    .split(' ')
    .map((x) => x.split(':').map(Number))
    .map(([n, b]) => [n, b || 1]),
});
export const SONGS = [
  song('hot-cross-buns', 'Hot Cross Buns', '2 1 0:2 2 1 0:2 0:.5 0:.5 0:.5 0:.5 1:.5 1:.5 1:.5 1:.5 2 1 0:2', '1511 1511 1155 1511'),
  song('mary', 'Mary Had a Little Lamb', '2 1 0 1 2 2 2 2 1 1 2 1 0:4', '1111 1111 5555 1111'),
  song('ode-to-joy', 'Ode to Joy', '2 2 3 4 4 3 2 1 0 0 1 2 1:1.5 0:.5 0:2', '1111 5555 1111 5511'),
  song('lightly-row', 'Lightly Row', '4 2 2:2 3 1 1:2 0 2 4 4 0:4', '1111 5555 1155 1111'),
  song('saints', 'When the Saints Go Marching In', '0 2 3 4:5 0 2 3 4:6 2 3 4:2 2:2 0:2 1:2 0:4', '1111 1111 1111 1111 1111 1155 1111', { pick: 3 }),
  song('twinkle', 'Twinkle, Twinkle, Little Star', '0 0 4 4 5 5 4:2 3 3 2 2 1 1 0:2', '1111 4411 4411 5511'),
  song('london-bridge', 'London Bridge', '4:1.5 5:.5 4 3 2 3 4:2 1:2 4:2 2 0:3', '1111 1111 5555 1111'),
  song('old-macdonald', 'Old MacDonald', '3 3 3 0 1 1 0:2 5 5 4 4 3:4', '1111 4411 1155 1111', { base: 3 }),
  song('row-your-boat', 'Row, Row, Row Your Boat', '0:1.5 0:1.5 0 1:.5 2:1.5 2 1:.5 2 3:.5 4:3 4 3:.5 2 1:.5 0:3', '11 11 11 11 55 11', {
    pulse: 1.5,
  }),
  song('joy-to-the-world', 'Joy to the World', '7:2 6:1.5 5:.5 4:3 3 2:2 1:2 0:4', '1155 1114 1155 1111'),
];

/** Every place a tune fits on these notes with no sharps or flats (where its lowest step goes). */
export const fits = (s, set) =>
  set.filter((low) =>
    s.notes.every(([n]) => {
      const k = n - s.base,
        want = k >= 0 ? MAJOR[k] : MAJOR[k + 7] - 12;
      return set.includes(low + n) && midi(low + n) - midi(low + s.base) === want;
    }),
  );

/* The six chords that need no sharps or flats: semitones above C, from the root up to the seventh;
   and where each likes to go next, with how often. */
export const CHORDS = { C: [0, 4, 7, 11], Dm: [2, 5, 9, 12], Em: [4, 7, 11, 14], F: [5, 9, 12, 16], G: [7, 11, 14, 17], Am: [9, 12, 16, 19] };
const GOES = {
  C: { F: 4, G: 4, Am: 3, Dm: 2, Em: 1 },
  Dm: { G: 6, F: 1, Am: 1, C: 1 },
  Em: { Am: 4, F: 4, C: 1, Dm: 1 },
  F: { G: 4, C: 4, Dm: 2, Am: 1, Em: 1 },
  G: { C: 6, Am: 3, Em: 1, F: 1 },
  Am: { F: 5, Dm: 3, G: 2, Em: 1, C: 1 },
};
/** A chord with this note in it, that follows on from the one before. */
export function chordFor(d, before = 'G') {
  const tone = SEMI[d % 7],
    ok = Object.keys(CHORDS).filter((c) => CHORDS[c].slice(0, 3).some((s) => s % 12 === tone));
  const odds = ok.map((c) => GOES[before][c] || 0.3);
  let r = Math.random() * odds.reduce((a, b) => a + b);
  return ok.find((_, i) => (r -= odds[i]) <= 0) || ok[0];
}
/** The chord on a step (1, 4 or 5) of the scale that starts on this do. */
export const degree = (doh, step) => [0, 4, 7].map((s) => (doh % 12) + { 1: 0, 4: 5, 5: 7 }[step] + s);
