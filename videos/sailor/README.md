# A Sailor Went to Sea

Kyle's form and expression song, served at `/videos/sailor/` (Form and Expression). Kyle stands
on a ship's deck, on a sunny sea, and sings it with his guitar; the class does the motions.

1. **Intro.** Skip intro (⏭) goes straight to the verse.
2. **Step by step.** Kyle shows each motion, then sings its verse: sea (a hand at the brow,
   looking out), chop, knee, tap and uchiwa (a fan). The motion lights up in its porthole along
   the top while he shows it and sings it.
3. **First choice.** Kyle asks; the guitar plays while the class picks **Fast** (all five verses,
   no stops) or **Jumble** (every motion at once, in one verse).
4. **Second choice**, after either: the same one again (marked ↻), the other one, or **Goodbye**.
   It comes back after every Fast or Jumble, until they pick Goodbye.
5. **Outro**, then Again (↻) starts at the verse; Song Videos' back button calls.

End (■) goes to the outro from anywhere after the intro. A ship's bell rings when the choices come
up. Each motion Kyle makes splashes where his hands are, and its picture pops out and floats up.

- `index.html`, `player.css`, `player.js`: the player.
- `scene.js`: the drawings: the sky, the sea, the ship's deck, the five motions, the choice pictures.
- `song.js`: Kyle's clips, each sung verse in them, and where each motion lands. Written by
  `tools/sailor_clips.py`; don't edit it by hand.
- `pics/cover.jpg`: behind Play, and the Song Videos card's picture. `pics/icon.png`: the tab's icon.
- `clips/`: the packed clips, through the Worker for byte ranges (`run_worker_first`'s launch list).

## Kyle's clips

Cut from one green-screen take filmed 8 December 2026 (`A Sailor Went to Sea.MP4`, and the
recorder's `A Sailor Went to Sea.wav`, in Kyle's `MrWashburnMusic\Videos\A Sailor Went to Sea`
folder) by `tools/sailor_clips.py`, which lists where in the take each clip is. To re-cut one,
change its times there and run it with the two files and the clip's name. Each clip starts
just before Kyle's first word.

| `song.js` | Slate | Kyle |
|---|---|---|
| `intro` | Intro 1 | hello, and what we're doing |
| `step` | Verse step by step 1 | shows each motion, then sings its verse (guitar under each verse) |
| `choice1` | Choice 1 | Fast or Jumble? |
| `wait1` | (end of Choice 1) | held still on Choice 1's last frame, the guitar verse round and round, while they pick |
| `fast` | Fast verses (the second try) | all five verses, no stops (guitar under each) |
| `jumble` | Jumble 1 | every motion at once (the jumble guitar under it) |
| `choice2` | Choice 2, take 2 | again, the other one, or the outro? |
| `wait2` | (end of Choice 2) | held still, as `wait1` |
| `outro` | Outro 1 | goodbye |

Each frame is Kyle on top and his cut-out underneath, 720 × 2560, like Closet Key's (its README
has how); `player.js` draws them with WebGL so the ship shows round him. The key is worked out on
the full 1080 × 1920 frame (specks and the wall cleaned off on a half-size mask), softened a
little, then scaled down, so his edges stay smooth (CRF 22; `CRF` in the tool for any clip
that would be over 25 MiB).

### The guitar

Kyle sang to a click in his ear, and played the guitar afterwards to the same click: one verse
(Guitar Main, the second of three tries) and one jumble (Guitar Jumble take 2, its first try). The
tool lays the guitar verse in under each sung verse from its first strum, stretched by at most
2.7% to line up with that verse (`VERSES` in the tool: where the first strum goes and how much).
The guitar strums evenly, so lining it up against his singing can land half a beat out (it did,
in the step-by-step uchiwa verse and the fast knee verse). So each sung verse was lined up
against every other one instead (the same rhythm each time, his knee slaps exact to a few
milliseconds), and its placement is the middle of what they say. Everything is in A flat at about 104 beats a minute. The guitar sits about
5 dB under his voice (`GTR_GAIN`).

### Where the motions land

The motions land on the sung "sea, sea, sea" of each line, which his knee slaps time exactly:
`HITS` in the tool, in the guitar verse's own time, so each verse's placement carries them. Where:
his raised hand for sea and uchiwa, both hands for knee and tap, the hand that just moved for
chop (both, if both did), found by MediaPipe's pose landmarker (set
`SAILOR_POSE` to its `pose_landmarker_heavy.task` file). Those are `hits` in `song.js`. In the
jumble, each splash shows the next motion in turn.

## Tests

`tests/sailor.test.mjs`: every clip there and under 25 MiB, the verses and splashes inside their
clips, and the player in Chromium with its clips left out (so each part keeps time on its own
clock, fast-forwarded): the whole way through with a jumble, and End from
the middle of the fast verses. `tests/song-players.test.mjs` checks its Skip intro and End.
