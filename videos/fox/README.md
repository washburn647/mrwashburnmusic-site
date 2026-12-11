# Talk to the Fox

Arioso (vocal improvisation), served at `/videos/fox/`. The fox only understands singing: he
sings to the student, and the student sings back an answer they make up, not his tune again.

- **Intro** (Skip): Kyle fades in in the forest, just before he starts talking, and tells about
  the fox. When he motions to his left, the fox pops up out of the bush next to him and watches
  him, nodding along. Kyle fades out and the fox hops out front.
- **Rounds**, over and over: the fox sings one of his tunes (not the same one twice running),
  cups his ear and listens. Notes fly to his ear as the student sings. Once they've finished (a
  moment of quiet, or 12 seconds at most):
  - their own tune: he jumps for joy, stars burst, and a star goes up top;
  - his own tune again: he frowns and shakes his head, and a bubble shows "♪♫ ≠ ♪♫";
  - talking, or one note only (not a tune): he cups his ear and bouncing notes ask them to sing;
  - nothing heard: he tilts his head with a "?" (after 6 seconds of nothing he asks already).
  With no mic, or the mic off, he listens for 6 seconds and is happy each time.
- **End** shows after four rounds (the rounds keep going): Kyle's outro (he fades in, his sound
  eases in), the fox waves goodbye with him, and Kyle stays still on his last frame. Again goes
  back to the rounds.

## Files

- `index.html`, `player.css`, `player.js`: the player.
- `song.js`: Kyle's clips (and when things happen in them), and the fox's phrases: where each
  is in `clips/fox.mp4`, its notes as sung, and how open the fox's mouth is every 40 ms.
- `copy.js`: a copy or their own (see its header).
- `forest.js`: the forest, in SVG. `fox.js`: the fox, in SVG, and his moods.
- `clips/intro.mp4`, `clips/outro.mp4`: Kyle, packed (Kyle on top, his cut-out underneath, as in
  Closet Key), 608 × 2160. `clips/fox.mp4`: the fox's voice, sound only. They go through the
  Worker for byte ranges (`run_worker_first` at launch).
- `pics/cover.jpg`: the picture for the Song Videos card.

## Where they came from

From `Videos/Talk to the Fox.MP4` (green screen, filmed sideways) and `Talk to the Fox.wav` (the
mic, 5.34 s behind the camera; after Kyle's takes it has his fox phrases). Intro: take 2,
110.5 s for 49 s. Outro: take 1, 191 s for 8.5 s (each from just before Kyle talks to just after
he stops, standing still; at -18 LUFS with a quarter-second fade in). Turned upright (`transpose=1`), keyed by
how much greener than red and blue each pixel is (the top of the frame, past the screen, always
cut), with the mic's sound. The fox's phrases are each sung bit after 3:35 in the .wav, evened
out in loudness; the 8 with fewer than four notes are left out of `song.js` (too short to tell
a copy).

## Listening

The mic is measured in memory only (`/videos/echo/listen.js`, with its `quiet` option to stop
once the student has finished). Nothing is recorded, kept or sent; it closes for the outro and
when the page is left. Open `/videos/fox/?debug` to see what each answer was judged as, its
score against the fox's tune, how far its pitch line strays from his (`bend`, in semitones; at
0.65 or less it's a copy), and the notes heard. The bars to tune are at the top of `copy.js`.

Copies are judged on Kyle's own fox recordings too: each phrase cut from `clips/fox.mp4`, moved
up or down and sped up or slowed with ffmpeg, measured as the listener would, and checked against
its own phrase (a copy) and the other 51 (mostly not). Real singing slides from note to note, so
the pitch line catches what a note-by-note match misses.
