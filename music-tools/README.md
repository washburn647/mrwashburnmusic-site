# Music Tools

Served at `/music-tools/`, on the homepage's grown-ups side (the `tools` place). Each tool is its
own view of one page (`#tuner`, `#metronome`...), loaded only when opened.

- `tools.js`: the tiles and the switching between tools. A new tool is a module with
  `mount(box)` (returning what to do when it closes) and a line in `TOOLS`; a tile with `href`
  links elsewhere on the site. Groove Lab isn't here: it's in the studio, which is private.
- `tuner.js`: the microphone's note and how far off, in cents, with strings for guitar, bass,
  ukulele, banjo, violin, viola and cello (tap one to hear it), A from 415 to 466 Hz, and B♭, E♭
  and F instruments. The pitch is found by `pitch.js` (YIN, 38 Hz to 2 kHz).
- `metronome.js`: 30 to 260 BPM on the audio clock, a rhythm for each beat (`rhythm.js`, drawn as
  notes), tap tempo, 1 to 12 beats with the first accented, click or sampled sounds.
  Space starts and stops it, the arrow keys change the tempo.
- `drone.js`, `pipe.js`: a held note (strings, organ or pure, with a fifth), and a pitch pipe that
  plays a note or do mi so / la do mi. Both follow the tuner's A.
- `chords.js`: chord shapes for guitar, ukulele and banjo, worked out for any root and quality by
  `shapes.js` (easiest first, after the chord books' own where that's another), and piano keys with
  inversions; drawn by `diagram.js`, played on the site's samples. Notation Station's chord shapes
  come from `shapes.js` too.
- `slow.js`: a recording from the device, 25% to 150% with the pitch kept (the Old Time Corner's
  `stretch.js`, in `slow-worklet.js`), and a stretch of it looped by dragging across the wave.
- `transpose.js`: chords (a list, a chart, or `[C]`hords in lyrics) to another key, and capo spots
  with the guitar shapes to play; the ★ marks keys with easy open shapes.
- `fifths.js`: the circle; a key plays, and shows its signature, its scale and a chord on a grand
  staff (VexFlow), with its chords to hear (each one shown on the staff too).
- `spectrogram.js`: sound as a scrolling picture (low notes at the bottom, a line at each C):
  Listen shows the microphone, and drawing on it plays a tone that follows the finger.
- `paper.js`: staff, grand staff, tab, staff and tab, or chord boxes, Letter or A4, to print.

`theory.js` has the note names, chords and keys they share.

**Privacy.** The tuner and spectrogram measure the microphone in memory only (nothing recorded, kept or sent) and
closes it when stopped, left or hidden. A file opened in the Slow-Downer stays on the device.
Settings (tempo, A, instrument...) stay in this browser's localStorage.

Tests: `tests/music-tools.test.mjs`.
