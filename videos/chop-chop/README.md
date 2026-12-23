# Chop Chop Chippity Chop

Kyle's rhyme with motions, served at `/videos/chop-chop/` (Form and Expression). He's behind the
worktop of a kitchen, making soup, and the class picks what goes in it:

> Chop, chop, chippity chop!
> Cut off the bottom, and cut off the top,
> what there is left, we'll put in the pot!
> Chop, chop, chippity chop!

1. **Intro.** Kyle is hungry, and teaches the motions; the pot, the knife, the cutting board and a
   carrot turn up as he gets to them. Skip intro (⏭) goes straight to the first question.
2. **What goes in?** He asks (seven takes) and six foods come down in the pantry: four good, two
   silly, none that's in the soup already. Tap one and he says its name, so nobody has to read.
   Every food comes round before any comes again. If nobody taps, the foods hop after 5 seconds and
   he asks again after 13, twice at most. Keys 1 to 6 pick too.
3. **The rhyme.** The knife lands on his beats: four chops (three quick taps on "chippity"), the
   bottom comes off and falls away, then the top, then what's left goes up with his hands and into
   the pot on "pot". A plain take first; the quick one and the slow one are each one of the other
   four; none twice in a soup.
4. **The pot.** It fills a mark for each food, its pieces float, and it takes on some of the food's
   colour. Something silly turns it an odd colour, with big bubbles and green steam, and it pulls a face.
5. **Five foods** and it's full. The pot hops over, he stirs and tastes, with what went in on the
   board: all good and it's a great soup; one silly thing or more and he falls over. Again (↻) starts
   a new soup.

End (■) goes to the ending from anywhere, with the soup as it is.

- `index.html`, `player.css`, `player.js`: the player. `player.js` is what happens and when.
- `kitchen.js`: everything that moves (the food and its slices, the knife, the pot, the pantry, the
  words, the two spoons); `art.js`: the drawings of the kitchen; `kyle.js`: Kyle, cut out.
- `foods.js`: the 44 foods: each one's drawing, whether it's silly, the colour it adds and which
  sound it chops with. **Kyle's rule: sweets are good food.** The Mr. Washburn one is a gingerbread
  man in his sweater, so that nobody gets chopped.
- `sound.js`: the sounds, made with Web Audio on the audio clock, so they land on his beats.
- `song.js`: Kyle's clips and where things happen in them. `names.js`: Kyle saying each food, as
  MP3s in base64. Both are written by `tools/chop_chop_clips.py`; don't edit them by hand.
- `pics/cover.jpg`: behind Play, and the Song Videos card's picture. `pics/icon.png`: the tab's icon.
- `clips/`: the packed clips, through the Worker for byte ranges (`run_worker_first`'s launch list).
  Each loads when it's coming up (`warm()` in `player.js`): the next take, the next question and the
  ending this soup would have. All of them on Play held up the one he was in on slow internet. Safari
  still gets them all then, because there each video needs the tap itself before it can make sound.

To add a food: record Kyle saying it, add it to `NAMES` in `tools/chop_chop_clips.py` and run the
tool with `names`, then give the same id a drawing and a row in `foods.js`.

`?debug` in the address gives the console `chop`: `chop.seek(t)` jumps the clip that's playing,
`chop.takes([8, 7, 1, 2, 3])` sets which takes of the rhyme come next.

## Kyle's clips

Cut from one green-screen take filmed in December 2026 (`Chop Chop Chippity Chop.MP4`, and the
recorder's `Chop Chop Chippity Chop.wav`, in Kyle's `MrWashburnMusic\Videos\Chop Chop Chibbity Chop`
folder) by `tools/chop_chop_clips.py`, which lists where in the WAV each clip is, and each beat and
cue. The camera's picture is on its side, and the WAV starts 3.4278 s after it. The foods' names are
only on the WAV, after the video ends. To re-cut one, change its times there and run the tool with
the two files and the clip's name (or `song`, to write only `song.js`).

| `song.js` | Kyle |
|---|---|
| `intro` | hungry, and the motions |
| `rhymes` | the rhyme eight times: six plain, one "let's go quick", one "let's do this one slow" |
| `asks` | "what do we put in next?" and the like; the seventh is the first question |
| `wait` | waiting, as a loop while the class picks (no sound) |
| `good` | he stirs it, tastes it, and it's a great soup |
| `bad` | it smells a little funny, he tastes it, and down he goes |

`good` and `bad` have where his fists are (`stir`: the upper and the lower; `taste`: his right), so
the spoons can go in them; `tools/chop_chop_hands.json` is where those come from (traced from the
footage with MediaPipe).

**Each clip is one unbroken stretch of a take** (Kyle's rule): trimmed tight to the words at its
start and end, with his own pauses in the middle left in. Cutting those out makes him jump, and in
`bad` it's the pause that's funny: his tummy rumbles (`turn`), he gulps, and down he goes.

The clips keep him from above his hands to below his belt; the worktop hides the rest, so he can fall
behind it. Each frame is Kyle on top and his cut-out underneath, 864 x 1440, like Closet Key's (its
README has how). Every clip is brought to about the same loudness.

## Tests

`tests/chop-chop.test.mjs`: the clips, `song.js`, the foods and their names, and the player in
Chromium with the clips on a pretend clock: the intro, a good soup and a silly one, what the pantry
offers, which takes play, what's loaded when, End from anywhere, asking again, and the pantry on
phones and iPads.
`tests/song-players.test.mjs` checks the controls.
