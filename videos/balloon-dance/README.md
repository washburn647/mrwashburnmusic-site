# Balloon Dance

A movement game, served at `/videos/balloon-dance/` (Movement Exploration). The class are
balloons: they start small, Kyle pumps them up, and then he pops them (they fall down) or lets
them go (they fly around the room). Kyle on a green screen, cut out and standing in a sky with
flags; a drawn balloon beside him grows with every pump, so the class can see how big to get.

- **Intro**, with Skip intro.
- **Each round**: "Start small!", then pumps picked at random, big or little, until the balloon
  is full. A big pump puts in 0.3 of a balloon and a little one 0.12 (`BIG`, `LITTLE`), so a
  round is about 4 to 8 pumps; the words say which (**BIG pump!** or **little pump**) and the
  balloon grows while Kyle's air sound lasts. Then, at random (never three of one in a row):
  - **Pop**: the balloon bursts, "Fall down!", and they lie still for `LIE` (4) seconds.
  - **Let go**: Kyle unties it and it zooms round the sky while he makes its noise (the untie
    clip's `fly` time), then flutters down: "Back down small!"
- **End** plays the outro, then the start picture again.

The music is Scott Joplin's *Pleasant Moments* from the Music Library
(`/library/audio/joplin-pleasant-moments.mp3`), on a loop, turned down under Kyle's talking and
pumps and up for flying (`LEVEL` in `player.js`, Web Audio so iPads turn it down too). The pop
is made in Web Audio. Nothing is recorded or sent.

- `index.html`, `player.css`, `player.js`: the player.
- `clips.js`: Kyle's clips, and when things happen in them (`at`: the air goes in, the pop, the
  let-go; `len`: how long a pump's air sound lasts; `fly`: Kyle flying in an untie clip).
- `clips/`: packed clips (Kyle on top, his cut-out underneath, 720 × 2560, like Closet Key's), drawn
  with WebGL. Through the Worker for byte ranges (`run_worker_first`).
- `pics/cover.jpg`: behind Play, and the picture for the Song Videos card. `pics/balloon.svg`: the
  tab's icon.

## Kyle's clips

From one green-screen video (camera on its side) and the H4n's WAV, which is 3.234 s ahead of
the camera. The takes: intro (the second one), the pump take (14 balloons in a row, each pumped
up and popped or untied), and the outro.

| Clips | What |
|---|---|
| `intro` | 148.5 to 207.3 s in the video |
| `big1` to `big17` | big pumps: arms up over his head and all the way down, a long "shhh" |
| `little1` to `little13` | little pumps: a short push at his chest, a short "sh" |
| `pop1` to `pop9` (no `pop4`) | he pokes the balloon with the pump's end: pop! |
| `untie1` to `untie5` | he unties it, it flies off (a raspberry, hands flapping), then he rests |
| `idle` | resting, pump at his waist (loops in between) |
| `outro` | 470 to 481 s |

The pumps were found by their air sounds and how high the pump's white end went; each pump clip
starts a little before its sound (0.9 s for big, 0.45 s for little). The key is our own, not
ffmpeg's `chromakey`: the pump stick is green too (bluer than the screen), so a pixel counts as
screen only where it's green and not blue-green, and the strip of wall above the screen is cut.
It's worked out on the full 1080 × 1920 frame, softened a little, then scaled down to 720 × 1280,
so his edges stay smooth (CRF 22).
Kyle's audio is the WAV, +15 dB through a limiter.
