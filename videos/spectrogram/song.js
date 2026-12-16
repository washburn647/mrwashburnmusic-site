// Spectrogram: Kyle's clips, and the patterns the board plays first.
// intro and outro are { file, dur } once Kyle's footage is cut; null plays a title card in their place.
// A pattern is its pitch along the way: [seconds, MIDI note] points (glided between), inside the
// board's SPAN seconds, in the children's own range (LO to HI).
globalThis.SPECTROGRAM = {
  intro: null,
  outro: null,
  SPAN: 4, // seconds across the whole board: no pattern is longer
  LO: 55, // G3 at the bottom of the board
  HI: 79, // G5 at the top
  MIN: 1.2, // seconds: a drawing shorter than this is too short to sing
  // easy ones come first: the first demo is one of these
  patterns: [
    { name: 'up', easy: true, pts: [[0.6, 60], [1.1, 61], [2.6, 71], [3.2, 72]] },
    { name: 'down', easy: true, pts: [[0.6, 72], [1.1, 71], [2.6, 61], [3.2, 60]] },
    { name: 'rainbow', easy: true, pts: [[0.5, 61], [1.2, 66.5], [2, 70], [2.8, 66.5], [3.5, 61]] },
    { name: 'valley', easy: true, pts: [[0.5, 71], [1.2, 65.5], [2, 62], [2.8, 65.5], [3.5, 71]] },
    { name: 'wave', pts: [[0.4, 63], [0.95, 71], [1.6, 62], [2.25, 71], [2.9, 62], [3.45, 69]] },
    { name: 'stairs', pts: [[0.5, 62], [1.4, 62], [1.6, 67], [2.4, 67], [2.6, 72], [3.4, 72]] },
    { name: 'zigzag', pts: [[0.5, 63], [1.25, 70], [2, 63], [2.75, 70], [3.5, 63]] },
    { name: 'slide-down-and-up', pts: [[0.4, 74], [1.6, 61], [2.1, 61], [3.3, 68]] },
  ],
};
