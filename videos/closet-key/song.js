/* Closet Key: Kyle's clips, and where things happen in them (seconds into each clip). Each is a
   packed clip (Kyle on top, his cut-out underneath: see README.md). A clip with no file yet is
   acted out by the drawn stand-in, its sound made in sound.js, for dur seconds.
   wait, loop, banjo: loops, from a beat (first) to the same beat a verse or two on (last).
   loop:   Kyle sings it over and over with the banjo (Find: louder as Mookie gets closer).
   banjo:  Kyle plays and listens (Hide: the class sings).
   warmup: "Sing it loud!" then "Now sing it soft": where the class sings each (loud, soft).
   found:  Kyle's reactions when the key's found. nudge: "I can't hear you!" */
window.CLOSET = {
  intro: { file: null, dur: 8 },
  wait: { file: null, dur: 9.6, first: 0, last: 9.6 },
  loop: { file: null, dur: 9.6, first: 0, last: 9.6 },
  found: [{ file: null, dur: 3.5 }, { file: null, dur: 3.5 }, { file: null, dur: 3.5 }],
  hideIntro: { file: null, dur: 8 },
  warmup: { file: null, dur: 23, loud: [2.2, 11.2], soft: [13.4, 22.4] },
  banjo: { file: null, dur: 9.6, first: 0, last: 9.6 },
  nudge: [{ file: null, dur: 2.5 }, { file: null, dur: 2.5 }],
  bye: { file: null, dur: 5 },
};
