/* Riding in a Buggy: the clips, and where things happen in them (seconds into each clip).
   A clip with no file yet plays as a stand-in card for dur seconds (before Kyle films).
   idle:   the banjo loop, from a beat (first) to the same beat 32 beats on (last).
   song:   Kyle sings it through; phrases: each of the four phrases.
   turn:   "Your turn": Kyle keeps the beat, the banjo plays quietly; phrases: where the
           student sings each phrase.
   notes:  each phrase's tune (null until it's taken from Kyle's recording: then loudness only).
   react:  Kyle's reactions, by what was heard. arrive: over the fade into a place. */
window.BUGGY = {
  intro: { file: null, dur: 6 },
  idle: { file: null, dur: 8, first: 0, last: 8 },
  song: { file: null, dur: 14, from: 0, phrases: [[1, 4], [4, 7], [7, 10], [10, 13]] },
  turn: { file: null, dur: 14, from: 0, phrases: [[1, 4], [4, 7], [7, 10], [10, 13]] },
  notes: [null, null, null, null],
  reactions: {
    sung1: { file: null, dur: 3 }, sung2: { file: null, dur: 3 }, sung3: { file: null, dur: 3 },
    quiet1: { file: null, dur: 3 }, quiet2: { file: null, dur: 3 }, quiet3: { file: null, dur: 3 },
    nomic1: { file: null, dur: 3 }, nomic2: { file: null, dur: 3 },
  },
  react: {
    sung: ['sung1', 'sung2', 'sung3'],
    silent: ['quiet1', 'quiet2', 'quiet3'],
    nomic: ['nomic1', 'nomic2'],
  },
  arrive: [null, null, null], // sound files (Kyle: "We're a long way from home!")
  names: false, // true once names/<id>.m4a are recorded
  outro: { file: null, dur: 6 },
};
