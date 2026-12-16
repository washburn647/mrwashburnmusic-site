# Spectrogram

A vocal warm-up, served at `/videos/spectrogram/` (Vocal Warmup), after the one Kyle does in class
with Chrome Music Lab's spectrogram: a pattern is drawn on a spectrogram, and the students sing it.

- The intro (Skip), then the mic: a big mic button (the browser asks), or ▶ to go on without it.
- Two patterns from the board first (`DEMOS`): an easy one (up, down, rainbow, valley), then any
  other. Each glows across the board as it sounds, then "Your turn!", the student sings it back,
  their voice glows over it live, and 1 to 3 stars (confetti for 3). Not heard, or no mic: no
  stars, and on.
- Then "Now you draw!": a finger (or the mouse) draws a pattern left to right; going back is
  ignored. The board is `SPAN` (4) seconds wide, so no pattern is longer, and one shorter than
  `MIN` (1.2 s) shakes the board and waits for another. Lifting the finger (or reaching the edge)
  plays it, then it's their turn to sing it, stars, and "Draw another!", as many as they like.
- End (red, bottom right, from Play) plays the outro; then Again starts over.

- `index.html`, `player.css`, `player.js`: the player.
- `song.js`: the clips (`intro`, `outro`), the board (`SPAN`, `LO`, `HI`, `MIN`) and the board's
  own patterns (`[seconds, MIDI note]`, glided between; `easy` ones can come first).
- `pattern.js`: a preset or a drawing as a pattern: one point every 40 ms, smoothed so a wobbly
  finger sings as one slide.
- The stars are the Slide Whistle's (`/videos/slide-whistle/match.js`, with `stretch: 1`, since
  these patterns are in the children's own range, G3 to G5), and the voice's line is its
  `voice.js`: only the shape counts, not the key.
- `pics/cover.jpg`: behind Play, and the picture for the Song Videos card.

## The look

The board is a spectrogram: dark, a speckle of quiet, faint lines an octave apart (the Cs). A
sound is a glowing band, hot in the middle, with its overtones fainter above (an octave and an
octave and a fifth up), as a real spectrogram shows a voice. The board's sound is warm (purple to
yellow-white), the student's voice cool (blue to white). While a pattern sounds, a playhead sweeps
across and the pattern glows in behind it; while the student sings, it stays there, dimmed. Waiting
for a drawing, a faint light draws a wave now and then to show where the finger goes.

The board's sound is a soft "ooh" made in the page (three sine partials, a little vibrato), and
the stars' bells are the Slide Whistle's. No sound files.

## The intro and outro

Not filmed yet: until they are, `intro` and `outro` in `song.js` are `null` and a title card
("Spectrogram" with dancing bars) plays for 4.5 s in each place. When Kyle's footage is cut, put
the clips in `clips/` as `{ file, dur }` and add `clips/` to the launch list of `run_worker_first`
in `wrangler.jsonc`.

## Listening

The mic is measured in memory only, with `/videos/echo/listen.js`. Nothing is recorded, kept or
sent (`tests/spectrogram.test.mjs` checks the code). The mic closes for the outro and when the
page is left; the mic button top left turns it off and on. The board is silent while the student
sings.

Open `/videos/spectrogram/?debug` to see each pattern's name, stars, shape score and how long the
voice was heard.

## Tests

`tests/spectrogram.test.mjs`: every pattern fits the board, sung back gets 2 or 3 stars (3 on
most), the wrong way up or one held note 1, nothing heard none; a drawing (going back ignored,
smoothed, too short refused); the player in Chromium with a fake mic (the demos get stars, a
drawing plays and gets stars, a silent mic none, no mic plays on, End, the outro and Again); and
the privacy check.
