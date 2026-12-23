# Grandma's Glasses

Kyle's rhyme with motions, served at `/videos/grandmas-glasses/` (Form and Expression). Kyle stands
in Grandma and Grandpa's living room, and the two of them do each motion from their armchairs as
he does:

> These are Grandma's glasses, and this is Grandma's hat,
> and this is the way she folds her arms and puts them on her lap.
> These are Grandpa's glasses, and this is Grandpa's hat,
> and this is the way he folds his arms, just like that.

1. **Intro.** Kyle tells about his grandparents' glasses and teaches the motions; the room shows
   what he says. Skip intro (⏭) goes straight to the rhyme.
2. **The first time.** The biggest glasses and his lowest voice. The glasses and hats land on
   Grandma and Grandpa as their lines come.
3. **Bigger or smaller?** Kyle asks (three takes, in turn), and each button pops up as he says its
   word; it can be tapped from then on. Its picture keeps growing, or keeps shrinking. Only sizes
   there are: no Bigger at the biggest, no Smaller at teeny tiny. If nobody taps for 14 seconds he
   asks again, twice at most.
4. **Each size** has its own take, the smaller the higher his voice. The glasses and hats change on
   the tap, with a slide up (smaller) or down (bigger). The shelf on the wall shows which of the
   four it is. At teeny tiny the cat has a pair and a hat too.
5. **Finish.** Once they've been teeny tiny the finish flag is there at every choice, beside
   Bigger and Smaller. It plays the outro, then Again (↻) starts from the biggest with no flag.

End (■) goes to the outro from anywhere.

- `index.html`, `player.css`, `player.js`: the player.
- `art.js`: the drawings: the room, Grandma, Grandpa, the cat, the glasses and hats, the buttons.
- `folks.js`: how they move. Each hand is on a spring to where the motion wants it and the arm
  bends to reach it; the sizes are `SPEC` (glasses) and `HAT`, biggest first.
- `song.js`: Kyle's clips and where things happen in them. Written by
  `tools/grandmas_glasses_clips.py`; don't edit it by hand.
- `pics/cover.jpg`: behind Play, and the Song Videos card's picture. `pics/icon.png`: the tab's icon.
- `clips/`: the packed clips, through the Worker for byte ranges (`run_worker_first`'s launch list).

## Kyle's clips

Cut from one green-screen take filmed in December 2026 (`Grandma's Glasses.MP4`, and the recorder's
`Grandma's Glasses.wav`, in Kyle's `MrWashburnMusic\Videos\Grandma's Glasses` folder) by
`tools/grandmas_glasses_clips.py`, which lists where in the WAV each clip is, and each motion, word
and cue. The WAV runs 2.768 s ahead of the camera. To re-cut one, change its times there and run the
tool with the two files and the clip's name (or `song`, to write only `song.js`).

| `song.js` | Kyle |
|---|---|
| `intro` | the stories and the motions, in one unbroken take (75 seconds) |
| `v1` to `v4` | the rhyme, lowest voice to highest; `v4` starts with "make them all the way teeny tiny" |
| `q1` to `q3` | "Should we make the glasses bigger or smaller?" |
| `wait` | waiting, as a loop while the class picks |
| `outro` | goodbye |

Each frame is Kyle on top and his cut-out underneath, 720 x 2560, like Closet Key's (its README has
how). Every clip is brought to about the same loudness, and is one
unbroken take: trim only its start and end, never the pauses inside (Kyle's rule: it makes him jump).

## Tests

`tests/grandmas-glasses.test.mjs`: the clips and `song.js`, and the player in Chromium with the
clips on a pretend clock: the intro, every size down and back up, which buttons are there at each,
the finish flag, asking again, End and Again. `tests/song-players.test.mjs` checks the controls.
