/* Closet Key: Kyle's clips, and where things happen in them (seconds into each clip). Each is a
   packed clip (Kyle on top, his cut-out underneath: see README.md). A clip with no file yet is
   acted out by the drawn stand-in, its sound made in sound.js, for dur seconds.
   wait, loop, banjo: loops, from first to last. Each loop clip ends with a short blend back
   into its own start, so the jump from last to first doesn't show.
   loop:   Kyle sings it over and over with the banjo (Find: louder as Mookie gets closer).
   banjo:  Kyle plays and listens (Hide: the class sings).
   warmup: "Sing it loud!" then "Now sing it soft": where the class sings each (loud, soft).
   found:  Kyle's reactions when the key's found. nudge: "I can't hear you!" */
window.CLOSET = {
  intro: { file: 'clips/intro.mp4', dur: 51.22 },
  wait: { file: 'clips/wait.mp4', dur: 17.48, first: 0, last: 17.28 },
  loop: { file: 'clips/loop.mp4', dur: 28.93, first: 0, last: 28.73 },
  found: [{ file: 'clips/found1.mp4', dur: 2.6 }, { file: 'clips/found2.mp4', dur: 3.2 }, { file: 'clips/found3.mp4', dur: 2.1 }, { file: 'clips/found4.mp4', dur: 3.3 }, { file: 'clips/found5.mp4', dur: 4.3 }, { file: 'clips/found6.mp4', dur: 5.0 }, { file: 'clips/found7.mp4', dur: 5.61 }, { file: 'clips/found8.mp4', dur: 2.6 }],
  hideIntro: { file: 'clips/hide-intro.mp4', dur: 17.12 },
  warmup: { file: 'clips/warmup.mp4', dur: 32.73, loud: [8.2, 18.5], soft: [22.2, 31.4] },
  banjo: { file: 'clips/banjo.mp4', dur: 19.39, first: 0, last: 19.19 },
  nudge: [{ file: 'clips/nudge1.mp4', dur: 4.1 }, { file: 'clips/nudge2.mp4', dur: 6.81 }, { file: 'clips/nudge3.mp4', dur: 9.01 }],
  bye: { file: 'clips/bye.mp4', dur: 6.11 },
};
