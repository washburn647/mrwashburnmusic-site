# Old Bald Eagle

Kyle's counting and adding song with a freeze game, served at `/videos/old-bald-eagle/` (Simple
Songs). Kyle stands on a branch with his banjo, beside a nest of twelve eggs, over a mountain lake:

> Old bald eagle sail around, daylight is gone …

1. **Intro.** Kyle explains, and the nest shows it: three eggs hatch, the eagles are counted, the
   rest hatch, they freeze, and one is caught. Skip intro (⏭) goes straight to the first verse.
2. **First verse**, "Old bald eagle". The old one, in his glasses, sails round once and off into the
   sunset, so he's never one of the eagles to count.
3. **Hatching.** One to four eggs crack, and Kyle asks who's ready to hatch. A tap hatches one, and
   it joins the circle. ▶ is for when they've hatched enough (any left stay ready for the next
   round); hatching them all goes on by itself. With no taps the eggs hop, then Kyle asks again.
4. **How many?** The sum, in numbers and in eagles (the ones flying, plus the new ones, which glow),
   and three numbers to pick from. A wrong one goes dim and the eagles are counted out loud, one by
   one, with their numbers; after a second wrong one the right one nudges. They can't lose.
5. **The verse** for that many eagles, then back to 3, until all twelve are flying. The sun goes down
   a little with each one: afternoon, sunset, dusk, and night for the freeze game.
6. **The freeze game.** Kyle plays, and the eagles sail round. After 4.5 to 9 seconds the banjo stops
   dead and everything freezes, except one to three eagles who wiggle. A tap sends a wiggler back to
   its own shell (after 4 seconds they glow; after 12 it goes on without). A frozen one only shakes
   its head. Never just one eagle is left for a round of its own.
7. **Outro** when all twelve are home, or by Finish (the checkered flag, in the freeze game) or End
   (■, any time): the old one leads them all away. Then Again (↻) starts at the first verse, and
   Song Videos' back button calls.

Each eaglet wears a scarf in its egg's colour, so it can be followed out of the nest and back.

- `index.html`, `player.css`, `player.js`: the player.
- `art.js`: the drawings: the four skies, the lake, the branch and nest, the eggs, the eagles.
- `band.js`: the freeze music: shuffles its parts, and stops and carries on.
- `song.js`: Kyle's clips and where things happen in them. `music.js`: the freeze music itself.
  Both written by `tools/old_bald_eagle_clips.py`; don't edit them by hand.
- `pics/cover.jpg`: behind Play, and the Song Videos card's picture. `pics/icon.png`: the tab's icon.
- `clips/`: the packed clips, through the Worker for byte ranges (`run_worker_first`'s launch list).

## Kyle's clips

Cut from one green-screen take (`Old Bald Eagle.MP4`, and the recorder's `Old Bald Eagle.wav`, in
Kyle's `MrWashburnMusic\Videos\Old Bald Eagle` folder) by `tools/old_bald_eagle_clips.py`, which
lists where in the take each clip is. To re-cut one, change its times there and run it with the two
files and the clip's name. The recorder's WAV starts 3.611 s after the camera (`OFF`); the clips
take their sound from the WAV, each group turned up to match the others.

| `song.js` | Slate | Kyle |
|---|---|---|
| `intro` | Intro take 2 | how it goes |
| `verses` | Song take 1 | "Old bald eagle", then one to twelve |
| `hatch` | Hatch take 1 | who's ready to hatch? four ways |
| `wait` | (between two of those) | standing still, as a loop while the students tap |
| `ask` | How many take 1 | how many are flying now? five ways |
| `all` | All hatched take 1 | they've all hatched, and how the freeze game goes |
| `music` | Freeze music take 1 | the banjo, no sound in the clips |
| `outro` | Outro take 1 | goodbye |

Each frame is Kyle on top and his cut-out underneath, 720 × 2560, like Closet Key's (its README has
how); `../shake-freeze/kyle.js` draws them with WebGL so the sky shows round him.

There are 34 clips but only nine `<video>`s, which take turns: a clip gets one when it's coming up next
(`warm`) or on, from whichever clip was used longest ago. A video each made every clip load at once on
Play, and Kyle's picture jumped. So a new clip needs a `warm()` a little before it plays. From one
clip to the next, the last picture of him fades off the new one.

## The freeze music

Kyle played 98 seconds straight through: a G vamp, then seven parts, each going back to the vamp.
Every part is cut where a vamp ends, so it begins the way it did when he played it and ends in the
vamp after it, and any part can follow any other. `band.js` starts with the opening vamp (part 0),
then plays the seven shuffled: all of them before any comes again, never the same one twice running.

The parts have to join on the beat and a freeze has to stop dead, and a video can't do either to the
moment, so the sound is `music.js`: that stretch of the WAV as an MP3, written out as text (the
players load nothing with script), decoded whole on Play and played through Web Audio. Each part is
put on the audio clock ahead of time, starting exactly where the one before ends. The clips of Kyle
playing are silent and follow it, nudged a little faster or slower if they drift.

A browser's MP3 decoder can add silence at the front, so `band.js` finds the first strum and counts
from there. Measured in Chrome with the real music: the beat goes straight through every join
(118 to 124 a minute, as he played it), and a freeze is silent until it carries on.

## Tests

`tests/old-bald-eagle.test.mjs`: the clips and `song.js`, the shuffle, the joins and freezes on a
pretend audio clock, and the player in Chromium with the clips on a pretend clock: the intro's
show, hatching some and all, wrong and right numbers, all twelve, the freeze game, Finish, End and
Again, and that everything is big enough to tap on phones and iPads. `tests/song-players.test.mjs`
checks the controls.
