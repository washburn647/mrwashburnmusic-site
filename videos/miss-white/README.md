# Miss White

Kyle's inner hearing rhyme, served at `/videos/miss-white/` (Beat Motions). Kyle stands on a
night street, patting the beat on his legs, and says the verse:

> Miss White had a fright / in the middle of the night, / saw a ghost eating toast / halfway up the lamppost.

Four pictures stand for its four lines: Miss White, the moon, the ghost and the lamppost. On the
board, the top line (yellow, a speech bubble) is for saying, the bottom line (purple, a thought
cloud) for thinking.

1. **Intro.** Kyle explains; the board shows what he says as he says it (the pictures pop up,
   one goes down to the think line and back, then all of them). Skip intro (⏭) goes straight to
   the first verse.
2. **First verse.** Said all the way through. Each picture pops up on the say line as its line
   comes. Then the think line appears, with a chime.
3. **Their turn.** Kyle waits, looking up, while the class taps pictures: a tap moves one down to
   the think line, another tap moves it back up. **Go** (▶) plays a verse, **All done** (■) the
   outro.
4. **Each verse** is one of Kyle's seven takes, picked at random (never the same one twice
   running). Every line whose picture is down is silent, for the class to think. All four down:
   the whole verse is silent, Kyle still patting the beat. Then back to 3.
5. **Outro**, then Again (↻) starts at the first verse; Song Videos' back button calls.

End (■) goes to the outro from anywhere. Every verse starts with a soft count-in, four ticks and
four lights over the board, on Kyle's beat. While a line is said its picture glows yellow and hops
on each beat; while it's thought it glows purple, breathes, and floats in a thought cloud over
Kyle, who goes on patting. The street joins in: Miss White jumps in her window, the moon glows,
the ghost appears by the lamppost on its line and floats halfway up it on the last, the lamp
flickers.

- `index.html`, `player.css`, `player.js`: the player.
- `art.js`: the drawings: the night street, the four pictures, the say and think signs.
- `song.js`: Kyle's clips, each verse's beat and where each line starts. Written by
  `tools/miss_white_clips.py`; don't edit it by hand.
- `pics/cover.jpg`: behind Play, and the Song Videos card's picture. `pics/icon.png`: the tab's icon.
- `clips/`: the packed clips, through the Worker for byte ranges (`run_worker_first`'s launch list).

## Kyle's clips

Cut from one green-screen take filmed 16 December 2026 (`Miss White.MP4`, and the recorder's
`Miss White.wav`, in Kyle's `MrWashburnMusic\Videos\Miss White` folder) by
`tools/miss_white_clips.py`, which lists where in the take each clip is. To re-cut one, change its
times there and run it with the two files and the clip's name. The recorder's WAV runs 3.569 s
ahead of the camera (`OFF`); the clips take their sound from the WAV, 19 dB up (the recorder was
set low).

| `song.js` | Slate | Kyle |
|---|---|---|
| `intro` | Intro take 4 | what thinking and speaking are, and how the board works |
| `v1` to `v7` | Verses take 2 | the verse, said seven times to a click (120 a minute) |
| `wait` | (between Verses take 2's first two) | standing still, looking up, as a loop while the class picks |
| `outro` | Outro take 1 | goodbye |

Verses take 1, where Kyle left lines out himself, isn't used: the player leaves lines out instead,
from the clean takes. Each frame is Kyle on top and his cut-out underneath, 720 × 2560, like
Closet Key's (its README has how); `player.js` draws them with WebGL so the street shows round him.
The wall above the green screen is cut off (`WALL`).

### Where the lines are

Each line is four beats. The tool finds the beat from Kyle's pats (fitted as evenly spaced) and
each hand-over from his voice: between two lines it dips almost to the room's hush for a moment,
just before the next line's first sound, within half a beat of where the line should start. Those
go in `song.js` as each take's `beat`, `first` (his first word) and `lines` (each line's start and
end, in seconds into the clip).

### Leaving a line out

Every clip plays through Web Audio, each with its own gain. A moment ahead (a quarter second, on
the audio clock), the player sets each line's gain: 1 when its picture is up, 0 when it's down,
with a 15 ms ramp at each hand-over so nothing clicks. Measured in Chrome on a real take, thought
lines come out silent (nothing above −180 dB) and said lines at full level. The count-in's ticks
are made the same way (a short triangle tone, the fourth higher), not recorded.

The intro's board cues (`INTRO_CUES` in the tool) are lined up with Kyle's words by ear and by a
rough word finder: move one there, and run the tool for `intro`, if it's early or late.

## Tests

`tests/miss-white.test.mjs`: the clips and `song.js` (four lines of four beats in each take, room
for the count-in, the intro's cues), and the player in Chromium with the clips on a pretend clock:
the intro's board, the first verse (pictures popping up, the count-in), moving pictures down and
up, thought lines quiet and purple and in the cloud, pictures locked while a verse plays, a new
take each time, All done, End and Again. `tests/song-players.test.mjs` checks the controls.
