# These Green Hills

A songtale, served at `/videos/green-hills/` (Songtales). It's Vermont's state song: "These Green
Mountains" in the state's books, by Diane Martin and Rita Buglass Gluck. The card has Kyle's name
for it, which is also the Class planner's.

Kyle's intro, the song in front of pictures of Vermont that change with the lines, then he keeps
strumming with a big Again (↻) up. Again sings it from the start. If nobody taps it, he plays his
last chord after about 45 seconds and says goodbye. Skip intro goes to the song; End goes to the
outro from anywhere. No mic, and no words on the screen.

- `index.html`, `player.css`, `player.js`: the player (China Doll's, with Again).
- `clips.js`: how long each clip is, and when Again is up.
- `clips/`: `intro`, `song` (with the strumming), `outro`.
- `pics/`: `cover.jpg` (the card and behind Play), `icon.png` (the tab's icon).

Open `/videos/green-hills/?debug` for `hillsSeek(t)`, which jumps the playing clip to `t` seconds.

## How the clips were made

From the one take in Kyle's `MrWashburnMusic\Videos\These Green Hills` folder (`These Green
Hills.MP4`, the camera on its side, green screen, and the H4n's `.wav`). He says the name of each
part out loud instead of using a slate. In seconds of the WAV:

| Clip | From | To |
|---|---|---|
| intro | 19.50 | 41.30 |
| song | 51.80 | 138.40 |
| outro | 147.25 | 152.95 |

- Sound is the H4n's, lined up with the camera (the camera runs 3.785 s behind, the same all the
  way through), about -16 LUFS (the outro -17). The talking was recorded very quietly, so the room's
  hiss is turned down in the intro and outro.
- The strumming is his own, four bars (126.81 to 134.25) played four more times, joined just before
  a strum lands. The picture joins where his pose matches, with a six-frame dissolve. It is all in
  `song.mp4`, so nothing has to loop in the browser.
- The pictures are Kyle's own, with their place and date left behind, and one free-use picture he
  sent of the State House's gold dome, which shows on its line. One of his has people playing
  volleyball in it and isn't used.
- The scripts are in the project's `green-hills` folder: `kyle.py` (the keying), `cut.py` (the cuts),
  `scene.py` (which picture when, and the strumming), `render.py CLIP CRF`, `cover.py`.

Clips are 1280 × 720 H.264 (`-g 48`, `-crf 23` to `25`), AAC, `+faststart`.
