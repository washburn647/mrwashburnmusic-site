/* Charlie Over the Ocean: the clips, and where things happen in them (seconds into each clip).
   idle: the banjo loop, from a strum (first) to the same strum 32 beats on (last).
   verses: from: the first strum; lines: Kyle singing each line; gaps: the student's echo.
   notes: each line's tune. react: Kyle's reactions, by what was heard (2-4: the tier); the
   fishy ones say "fish", so their catch must be one. */
window.CHARLIE = {
  intro: { file: 'clips/intro.mp4', dur: 40.6 },
  idle: { file: 'clips/idle.mp4', dur: 15.48, first: 0.5227, last: 14.7884 },
  verses: [
    { file: 'clips/verse1.mp4', dur: 18.81, from: 0.33,
      lines: [[3.84, 5.29], [7.42, 8.75], [10.97, 12.49], [14.5, 15.9]],
      gaps: [[5.37, 7.36], [8.83, 10.91], [12.57, 14.44], [15.98, 18.2]] },
    { file: 'clips/verse2.mp4', dur: 18.71, from: 0.28,
      lines: [[3.77, 5.01], [7.23, 8.6], [10.7, 12.17], [14.2, 15.47]],
      gaps: [[5.09, 7.17], [8.68, 10.64], [12.25, 14.14], [15.55, 17.77]] },
    { file: 'clips/verse3.mp4', dur: 18.11, from: 0.42,
      lines: [[3.93, 5.32], [7.44, 8.83], [10.92, 12.45], [14.48, 15.71]],
      gaps: [[5.4, 7.38], [8.91, 10.86], [12.53, 14.42], [15.79, 17.8]] },
    { file: 'clips/verse4.mp4', dur: 18.71, from: 0.32,
      lines: [[3.91, 5.3], [7.33, 8.61], [10.83, 12.29], [14.32, 15.43]],
      gaps: [[5.38, 7.27], [8.69, 10.77], [12.37, 14.26], [15.51, 17.73]] },
  ],
  notes: [['G3', 'A3', 'C4'], ['G3', 'D3'], ['G3', 'A3', 'C4'], ['G3', 'D3']],
  reactions: {
    r1a: 9.77, r1b: 11.6, r1c: 11.27,
    r2a: 5.57, r2b: 6.97, r2c: 7.17,
    r3a: 9.6, r3b: 8.8, r3c: 7.8,
    r4a: 6.17, r4b: 5.47, r4c: 5.7,
  },
  react: {
    nomic: ['r1b', 'r1c'], // the mic is off, or wasn't allowed
    silent: ['r1a', 'r1c'],
    2: ['r2a', 'r2b', 'r2c'],
    3: ['r3a', 'r3b', 'r3c'],
    4: ['r4a', 'r4b', 'r4c'],
    rare: ['r4c'],
  },
  fishy: ['r2b', 'r3a', 'r4a'],
  outro: { file: 'clips/outro.mp4', dur: 27.0 },
};
