# Echo videos: sing-back listening

For copy-back song fragments: Kyle sings a pattern, the student sings it back, and the player
listens through the mic to pick the next clip (`great`, `louder` or `again`).

- `listen.js`: the listening and judging (pitch and loudness), on the device. Nothing is
  recorded, kept or sent; the mic closes when the song ends or the page is left. A hidden page
  (another app, the phone locked) lets go of the mic too, and a mic that was on comes back when
  the page does (on the next tap, where a phone asks for one): a home-screen app on an iPhone
  otherwise comes back with its mic dead.
- `player.js`, `player.css`, `index.html`: the player. Same clip-per-branch idea as the Aiken
  Drum player.
- `demo.js`: a stand-in song (cards that sing their notes) to try it before anything is filmed.
  Open `/videos/echo/?debug` to see what each echo heard (level, score, notes sung).

## Making a song

Copy the folder, replace `demo.js` with the song's clips and steps, and give each clip a `file`:

```js
window.ECHO_SONG = {
  clips: {
    intro: { file: 'clips/intro.mp4' },
    call_1: { file: 'clips/call_1.mp4' },
    great_1: { file: 'clips/great_1.mp4' },
    louder: { file: 'clips/louder.mp4' },
    again: { file: 'clips/again.mp4' },
  },
  steps: [
    { clip: 'intro' },
    { clip: 'call_1', echo: { notes: ['G4', 'E4'] }, great: 'great_1', louder: 'louder', again: 'again' },
  ],
};
```

Each `echo` can set:

| | |
|---|---|
| `notes` | what to sing back, `['G4', 'E4']` (any octave counts: children sing an octave up) |
| `at` | seconds into the call clip when the echo starts (the clip keeps playing, e.g. a backing track). Leave out to hold the last frame while they sing. |
| `for` | seconds to listen (default 1 s + 0.5 s per note) |
| `key` | `'free'` to accept the tune in any key |
| `tolerance` | semitones off that still count (default 0.75) |
| `pitch` | `false` to judge loudness only, for a whole class singing together |
| `minDb` | how loud is loud enough (default -40; check with `?debug` in the room) |
| `pass` | share of the tune that must be right (default 0.7) |
| `quiet` | seconds of quiet after singing that end the listening early (`for` is then the longest) |
| `each` | a function given each measurement as it's made, for a player that draws the singing live (Slide Whistle) |

A step's `tries` (default 2) is how many goes before moving on; `onward` is the clip for the
last miss. With the mic off or refused, every echo still gets its time and the song plays
straight through.

## Sung, not spoken

`EchoListen.sungOf(frames)` says whether what was heard was a tune: at least two notes held
steady (0.16 s or more each, within about a semitone), at least a semitone and a half apart, with
three tenths of the voice or more on held notes. Speech slides between pitches, and a word said on
one pitch (a monotone "lu") has no tune, so neither counts. Real singing scoops and slides more
than you'd think: at half (the first setting), about 1 in 5 of Kyle's own fox phrases counted as
spoken; at three tenths, about 1 in 20. For arioso players (Talk to the Fox), where the answer must be sung.

## Filming tips

- Leave silence on the soundtrack where the students sing (or use `at` with only quiet
  accompaniment): the speakers' sound reaching the mic makes the judging less sure.
- One student singing is judged well. A whole class is judged reliably for loudness; for pitch
  only roughly.
