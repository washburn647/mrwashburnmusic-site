# Mother Goonie Bird

A steady beat song with add-on motions, served at `/videos/mother-goonie-bird/` (Beat Motions).

Kyle sings in a meadow with Mother Goonie Bird and her seven chicks. In the intro the eggs hatch
and the chicks try each motion as Kyle names it. In the song (Kyle's voice, his guitar track
added after) the chicks add a motion each verse, on the beat:

| Verse | Chicks |
|---|---|
| 1 | nothing, just the beat |
| 2 | one foot |
| 3 | both feet |
| 4 | feet and one wing |
| 5 | feet and both wings |
| 6 | feet, wings and head, then they sit down |

Then Kyle asks "Do you want to do it again?" and two buttons come up: **Again** (green, ↻) plays
"All right, then stand up" and the song again; **All done** (red ■) plays the outro, where the birds
fly away (it fades out before Kyle walks off). End (after the intro) goes to the outro too. After the outro the page comes back to Play.

- `index.html`, `player.css`, `player.js`: the player (like Two Tall Telephone Poles').
- `clips.js`: the clips and where each starts and ends; `ask.at` is when the buttons come up.
- `clips/`: `intro`, `song`, `ask`, `idle` (loops while they choose), `again`, `outro`.
- `pics/`: `cover.jpg` (the card), `start.jpg` (before Play), `chick.png` (the tab icon).

## How the clips were made

From one take (`Mother Goonie Bird.MP4`, the camera on its side, green screen) and the H4n
recording (`Mother Goonie Bird.wav`), which also has the guitar track recorded after the song.

- Sound is the H4n's, lined up with the camera (the camera runs about 4.68 s behind, drifting
  0.07 s over the take). The guitar sits 212.20 s after the singing in the recording (found by
  matching the two's onsets, steady across all six verses), raised 10 cents to meet the voice,
  and mixed about 5 dB under it. Each clip is evened to about -16 LUFS.
- Kyle is keyed at full size, then scaled down. A pixel is screen only if it is both greener than
  red and blue and has little red for its green: the floor's dark shadow by his shoes keys out,
  while the brown shoes (even their green-lit edges) and their near-black shaded sides stay solid.
  No flowers are drawn right by his feet, so they read as standing on the grass. He is set at the
  left; the meadow and the birds are drawn under him, frame by frame, at twice the size and scaled
  down.
- The beat: the guitar's strums give its timing, but a beat tracker locks onto the offbeat strums.
  Kyle's own motions in the footage (elbows down, feet landing) fall about 0.47 of a beat after
  them, so the chicks land there, with him.

Clips are 1280 × 720 H.264 (`-crf 23 -g 48`), AAC, `+faststart`, each well under 25 MiB.
