# Balloon Dance

A movement game, served at `/videos/balloon-dance/` (Movement Exploration). The class are
balloons: they start small, Kyle pumps them up, and then he pops them (they fall down) or lets
them go (they fly around the room). Kyle on a green screen, cut out and standing in a sky with
flags; a drawn balloon beside him grows with every pump, so the class can see how big to get.

- **Intro**, with Skip intro. No music yet.
- **Each round** is one of Kyle's 14 filmed balloons, whole, as he did it: "Start small!", his
  pumps, then the pop or the let-go. The rounds come shuffled, all 14 before any comes again.
  The words say which pump it is (**BIG pump!** or **little pump**), and the balloon grows while
  Kyle's air sound lasts: a big pump puts in 0.3 and a little one 0.12 (`BIG`, `LITTLE`), scaled
  so the round's pumps fill the balloon just as he finishes.
  - **Pop**: the balloon bursts, "Fall down!", and they lie still for at least `LIE` (4) seconds.
  - **Let go**: Kyle unties it and it zooms round the sky while he makes its noise (the round's
    `fly` time), then flutters down: "Back down small!"
- **End** plays the outro, then the start picture again.

The music is Scott Joplin's *Pleasant Moments* from the Music Library
(`/library/audio/joplin-pleasant-moments.mp3`), on a loop from the end of the intro (the Play tap
only readies it, for iPads), turned down under Kyle's talking and
pumps and up for flying (`LEVEL` in `player.js`, Web Audio so iPads turn it down too). The pop
is made in Web Audio. Nothing is recorded or sent.

- `index.html`, `player.css`, `player.js`: the player.
- `clips.js`: Kyle's clips, and when things happen in each round (`pumps`: when each air sound
  starts, how long it lasts and whether it's a big pump; `end`: pop or untie; `at`: the pop or
  the let-go; `fly`: Kyle flying).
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
| `intro` | 152.4 to 207.3 s in the video (from just before he starts talking) |
| `round1` to `round14` | the 14 balloons of the pump take, 240.6 to 444.9 s, each from his rest before the first pump to his rest after the pop or the flying (round 9 stops at 371 s, before a long wait) |
| `idle` | resting, pump at his waist, 372 to 375 s (after a pop, if a round ends too soon for lying still) |
| `outro` | 474.0 to 480.7 s (from just before the words, to before he walks off) |

The pumps were found by their air sounds, and big or little by how far the pump's white end
moved. The key is our own, not
ffmpeg's `chromakey`: the pump stick is green too (bluer than the screen), so a pixel counts as
screen only where it's green and not blue-green, and the strip of wall above the screen is cut.
A blue-green pixel is kept only if it's duller than the floor too, and never down by his knees.
The outro was filmed brighter, so its floor is as blue as the stick: there the key compares
each pixel with an empty frame of the screen from just after it (483 to 485 s) instead.
It's worked out on the full 1080 × 1920 frame, softened a little, then scaled down to 720 × 1280,
so his edges stay smooth (CRF 22).
Kyle's audio is the WAV, +15 dB through a limiter.
