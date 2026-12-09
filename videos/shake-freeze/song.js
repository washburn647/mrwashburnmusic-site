/* Shake and Freeze: Kyle's clips (packed: Kyle on top, his cut-out underneath; see README.md),
   and where things happen in them, in seconds into each clip.
   intro:  "This is a movement game called Shake and Freeze..." figure: when he points out the
           figure, ask: when he says to tap the question mark.
   shakes: one shake each, any part: go (the tambourine starts), hit (Freeze!), dur.
   outro:  "Hope you got some of your wiggles out..."
   names:  Kyle saying each part, all in one clip: at, dur. */
window.SHAKE = {
  intro: { file: 'clips/intro.mp4', dur: 42.20, figure: [25.4, 29.2], tap: [28.4, 31.6], ask: [31.6, 35.4] },
  outro: { file: 'clips/outro.mp4', dur: 12.20 },
  shakes: [
    { file: 'clips/s01.mp4', go: 0.45, hit: 2.91, dur: 4.91 },
    { file: 'clips/s02.mp4', go: 0.45, hit: 3.41, dur: 5.41 },
    { file: 'clips/s03.mp4', go: 0.45, hit: 1.27, dur: 2.85 },
    { file: 'clips/s04.mp4', go: 0.45, hit: 2.63, dur: 4.63 },
    { file: 'clips/s05.mp4', go: 0.45, hit: 3.81, dur: 5.35 },
    { file: 'clips/s06.mp4', go: 0.45, hit: 1.21, dur: 2.57 },
    { file: 'clips/s07.mp4', go: 0.45, hit: 2.97, dur: 4.97 },
    { file: 'clips/s08.mp4', go: 0.45, hit: 2.57, dur: 4.31 },
    { file: 'clips/s09.mp4', go: 0.45, hit: 5.31, dur: 7.31 },
    { file: 'clips/s10.mp4', go: 0.45, hit: 1.45, dur: 3.13 },
    { file: 'clips/s11.mp4', go: 0.45, hit: 4.39, dur: 6.39 },
    { file: 'clips/s12.mp4', go: 0.45, hit: 2.09, dur: 3.63 },
    { file: 'clips/s13.mp4', go: 0.45, hit: 2.55, dur: 4.55 },
    { file: 'clips/s14.mp4', go: 0.45, hit: 2.61, dur: 4.61 },
    { file: 'clips/s15.mp4', go: 0.45, hit: 2.81, dur: 4.81 },
    { file: 'clips/s16.mp4', go: 0.45, hit: 1.41, dur: 2.67 },
    { file: 'clips/s17.mp4', go: 0.45, hit: 10.35, dur: 12.03 },
    { file: 'clips/s18.mp4', go: 0.45, hit: 1.03, dur: 2.55 },
    { file: 'clips/s19.mp4', go: 0.45, hit: 1.49, dur: 3.49 },
    { file: 'clips/s20.mp4', go: 0.45, hit: 5.29, dur: 7.09 },
    { file: 'clips/s21.mp4', go: 0.45, hit: 3.15, dur: 4.93 },
    { file: 'clips/s22.mp4', go: 0.45, hit: 3.27, dur: 4.99 },
    { file: 'clips/s23.mp4', go: 0.45, hit: 1.77, dur: 3.67 },
    { file: 'clips/s24.mp4', go: 0.45, hit: 19.13, dur: 21.05 },
    { file: 'clips/s25.mp4', go: 0.45, hit: 0.97, dur: 2.31 },
    { file: 'clips/s26.mp4', go: 0.45, hit: 1.85, dur: 3.35 },
    { file: 'clips/s27.mp4', go: 0.45, hit: 2.03, dur: 3.43 },
    { file: 'clips/s28.mp4', go: 0.45, hit: 1.13, dur: 2.01 },
    { file: 'clips/s29.mp4', go: 0.45, hit: 3.75, dur: 5.49 },
    { file: 'clips/s30.mp4', go: 0.45, hit: 3.35, dur: 4.45 },
    { file: 'clips/s31.mp4', go: 0.45, hit: 1.55, dur: 3.53 }
  ],
  names: { file: 'clips/names.mp4', parts: {
    head: { at: 0.0, dur: 1.19 },
    elbows: { at: 2.0, dur: 1.49 },
    arms: { at: 4.0, dur: 1.29 },
    legs: { at: 6.0, dur: 1.37 },
    feet: { at: 8.0, dur: 1.05 },
    hands: { at: 10.0, dur: 1.41 },
    fingers: { at: 12.0, dur: 1.63 },
    toes: { at: 14.0, dur: 1.45 },
    tummy: { at: 16.0, dur: 1.13 },
    hips: { at: 18.0, dur: 1.13 },
    behind: { at: 20.0, dur: 1.03 },
    chin: { at: 22.0, dur: 1.29 },
    eyes: { at: 24.0, dur: 1.53 },
    knees: { at: 26.0, dur: 1.77 },
    hair: { at: 28.0, dur: 1.29 },
    ears: { at: 30.0, dur: 1.57 },
    thumbs: { at: 32.0, dur: 1.47 },
    body: { at: 34.0, dur: 1.77 }
  } },
};
