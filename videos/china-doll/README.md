# Mama Buy Me a China Doll

A songtale, served at `/videos/china-doll/` (Songtales).

Kyle sings with his banjo beside a quilt, and the story happens in the picture on the quilt: a farm
at bedtime, the house cut open like a doll's house. A girl wants a china doll. To pay for it they
sell daddy's feather bed, so daddy needs somewhere to sleep, and so on round the farm:

| Verse | Who moves in | Whose bed | Mama's question after it |
|---|---|---|---|
| 1 | | | But where would we get the money from? (an empty purse, and a moth) |
| 2 | | daddy's feather bed is sold and floats off, feathers and coins everywhere | where would daddy sleep? |
| 3 | daddy | the horsey's bed, in the hay | where would horsey sleep? |
| 4 | the horse | sister's bed | where would sister sleep? |
| 5 | sister | the baby's crib | where would baby sleep? |
| 6 | the baby | the kittens' bed | where would the kittens go? |
| 7 | the kittens | the chicken coop | where would the chickens roost? |
| 8 | the chickens | grandma's rocking chair | where would grandma sit? |
| 9 | grandma | the piggy pen | where would the piggies sleep? Then: "Since I really want that china doll!" |
| 10 | the piggies | the girl's own bed | where would you sleep? |
| 11 | the girl | mama's lap | |

In each verse the new one jumps in on the first line and bumps the owner out; the owner stands by
with a pillow, and at mama's question wonders under a "?", which is the class's moment to guess.
Everybody stays where they landed, and the last verse pulls back to show the whole farm asleep in
the wrong beds.

In the outro Kyle asks whether they did all that or mama said sorry, we can't afford it. The picture shows
both, side by side, with a "?" between them, and doesn't say which.

The words show under the quilt (`#words`), gold for mama's questions. There is nothing to pick and
no mic. Skip intro goes to the song; End goes to the outro from anywhere.

- `index.html`, `player.css`, `player.js`: the player (No More Pie's, without the echoes or Again).
- `clips.js`: how long each clip is, and each line's words and times. The render writes it.
- `clips/`: `intro`, `song`, `outro`.
- `pics/`: `cover.jpg` (the card and behind Play), `icon.png` (the tab's icon).

Open `/videos/china-doll/?debug` for `dollSeek(t)`, which jumps the playing clip to `t` seconds.

## How the clips were made

From one take filmed 22 December 2026 (`Mama Buy Me a China Doll.MP4`, the camera on its side, green
screen) and the H4n recording (`.wav`), in Kyle's `MrWashburnMusic\Videos\Mama Buy Me a China Doll`
folder. There is one take each of the intro, the song and the outro, cut close to where Kyle starts
and stops (`CLIPS` in `render.py`, WAV seconds).

- Sound is the H4n's, lined up with the camera (the camera runs 3.66 s behind), each clip evened to
  about -16 LUFS.
- When each line starts was read off the recording's spectrogram (`V` in `story.py`). The verses are
  Kyle's own list; the small words (he, she, they) were matched to the recording.
- The scripts are in the project's `china-doll` folder: `art.py` (everyone in the story), `world.py`
  (the farm and the beds), `story.py` (who is where, when, and the camera), `stage.py` (the shop, the
  outro, the room and Kyle), `render.py`, `all.sh` and `join.sh`, and `clipsjs.py`, which writes `clips.js`.

Clips are 1280 × 720 H.264 (`-g 48`, `-crf 23`, and `-crf 26 -preset slow` for the song, to stay under
25 MiB), AAC, `+faststart`.
