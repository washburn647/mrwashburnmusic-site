# Shake and Freeze

A movement game, served at `/videos/shake-freeze/` (Movement Exploration). Kyle stands on a dance
floor with his tambourine; Wiggles, a drawn figure, stands beside him.

- **Intro**: Kyle explains the game (Skip). When he points out the figure, Wiggles waves and his
  parts light up in turn; when he says to tap the question mark, the ? button calls.
- **Pick**: "Your turn! Pick a body part" pops up, and the students tap a part on Wiggles (head, hair, eyes, ears, chin, arms, elbows,
  hands, fingers, thumbs, tummy, hips, behind, legs, knees, feet, toes), or the whole body button,
  or ? (a light runs round the parts and lands on one, never the last one picked). Kyle says it.
- **Shake**: 1 to 4 of Kyle's shakes, picked at random from his 30 (all come round before any
  comes again). Wiggles shakes that part while the tambourine shakes; on Kyle's hit everything
  freezes: Wiggles in a block of ice, frost and snow over the floor, Kyle tinted cold, FREEZE!
  A freeze lasts at least 2.4 s (Kyle's last frame stays up), then the ice cracks and the next
  shake starts. The tambourines under the part's name count the shakes.
- **Finish**: after four picks a finish flag pops up (they can keep going). It, or End, plays
  Kyle's goodbye; then the whole floor freezes over, and the page says `videos:done`.

Files:

- `index.html`, `player.css`, `player.js`: the player.
- `song.js`: the clips, and where things happen in them.
- `figure.js`: Wiggles. Each part is a group turning about its own joint, so it shakes on its
  own; its hit areas are bigger than the part, for small fingers.
- `scene.js`: the dance floor, the motion lines, the frost and snow.
- `kyle.js`: Kyle's packed clips drawn with WebGL (as Closet Key's).
- `pics/cover.jpg`: behind Play, and the picture for the Song Videos card.
- `clips/`: through the Worker for byte ranges (`run_worker_first` in `wrangler.jsonc`).

## Kyle's clips

Made from `Shake and Freeze.MP4` (green screen, filmed on its side) with the sound from
`Shake and Freeze.wav` (it starts 17.478 s before the camera), and the part names from
`Shake and Freeze - parts.wav`. Times below are the camera's.

| Clip | From | What |
|---|---|---|
| `intro.mp4` | 155.6 to 196.2 | the second intro take, the one about the figure and the ?, from just before his first words |
| `s01.mp4` … `s30.mp4` | 246.7 to 401.7 | one shake each: from just before the tambourine starts to 2 s after the hit (less when the next one starts sooner). The last one he did (400.7 on) is left out: he walks off in it |
| `outro.mp4` | 434.1 to 444.6 | "Hope you got some of your wiggles out..." |
| `names.mp4` | the parts file | each part's name, 2 s apart (`names.parts` in `song.js`) |

Each video clip is packed: 540 × 1920, Kyle (turned upright, 540 × 960) on top and his cut-out
underneath. The cut-out keys on how much greener than red and blue a pixel is, with small holes
filled, and the strip of wall at the top of the frame cut off. Sound: a gentle compressor and a
limiter, so his talking and the tambourine sit together.
