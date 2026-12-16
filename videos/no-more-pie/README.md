# No More Pie

An echo song at a picnic, served at `/videos/no-more-pie/` (Song Fragments).

Kyle sings with his guitar beside a picnic blanket. He sings each line and the class echoes it in
the gap after. Each line's food or thing does what he sings, on the beat:

| Line | On the picnic |
|---|---|
| Oh my, no more pie | the pie hops out of the basket onto the plate and shakes its head |
| Pie's too sweet | sugar and sparkles float up; the pie squints |
| I want a piece of meat | the pie hops back in the basket; a drumstick drops onto the plate |
| Meat's too red | the drumstick goes red and blushes |
| I want a piece of bread | a loaf drops in |
| Bread's too brown | it toasts dark brown, with a puff of smoke |
| I'm going into town | the town on the far hill pops up |
| Town's too far | it shrinks away, and a trail of dots stretches out to it |
| I think I'll take a car | a little red car drives in on the road |
| Car won't go | it shakes and sputters smoke |
| I fell and stubbed my toe | a foot pops up, its big toe red, stars going round |
| Toe gives me pain | the toe throbs, and gets a plaster |
| I think I'll take a train | a train chugs in along the track |
| Train had a wreck | it bumps (gently), dizzy, stars going round |
| I fell and hurt my neck | a giraffe peeks up from behind the hill, its neck bandaged |
| Oh my, no more pie | the car and the train go, the giraffe ducks; the pie comes back, and the ants carry it off |

Kyle acts out the toe and the neck himself during their echoes. Ants march along the front of
the blanket the whole time; clouds drift and a butterfly flutters by the tree.

Then Kyle asks for another go and two buttons come up: **Again** (green, ↻) sings the song again;
**All done** (red ■) plays the outro, where the pie peeks out of the basket. End goes to the outro
from anywhere. After the outro the page comes back to Play.

## The words and the class's turn

The words of each line go up top (`#words`) from when Kyle starts singing it until its echo is
over, and turn gold for the echo. In every echo the ring by Kyle's head bounces on the beat: their
turn, mic or not. The words and timings are `song.lines` in `clips.js` (`at`: Kyle starts the line,
with its pickup; `echo`: the gap).

## The mic

The mic opens on Play (the tap lets the browser ask) and is listened to only in the 18 echo gaps
(`song.lines[].echo` in `clips.js`), for loudness only, since a whole class sings together:
`/videos/echo/listen.js` with `pitch: false`. In each gap the ring glows with what it hears; when the echo was loud enough (`minDb`, -40 dB) five stars pop out of it. With the mic
off, refused or quiet, the song plays straight through just the same. Open
`/videos/no-more-pie/?debug` to see each echo's result.

Privacy, as for every echo video: measured in memory on the device, every 40 ms; nothing is
recorded, kept or sent. The mic closes at the outro and when the page is left.

- `index.html`, `player.css`, `player.js`: the player (Mother Goonie Bird's, plus the echoes).
- `clips.js`: the clips, where each ends, each line's words and echo gap, and `ask.at` (when the buttons come up).
- `clips/`: `intro`, `song`, `ask`, `idle` (loops while they choose), `outro`.
- `pics/`: `cover.jpg` (the card and behind Play), `icon.png` (the tab's icon).

## How the clips were made

From one take filmed 16 December 2026 (`No More Pie.MP4`, the camera on its side, green screen)
and the H4n recording (`No More Pie.wav`), in Kyle's `MrWashburnMusic\Videos\No More Pie` folder.
The take has intro take 1, song takes 1 and 2 (take 1 stops partway; take 2 is used), Again? take 1
and outro take 1.

- Each clip is cut close to where Kyle starts and stops talking or playing (`CLIPS` in `render.py`,
  wav seconds).
- Sound is the H4n's, lined up with the camera (the camera runs 2.75 s behind, steady through the
  take), each clip evened to about -16 LUFS.
- Kyle is keyed as Mother Goonie Bird was, at full size, then scaled down and set at the left.
- The song is 143 beats a minute; a beat tracker on the guitar gives the bars. Kyle sings each line
  in one bar (a pickup just before it) and leaves the next bar for the echo: checked against his
  mouth in the footage (shut in every echo bar but for the next pickup).
- The picnic and everything on it is drawn frame by frame at three times the size and scaled down,
  by `render.py` and `scene.py` (in the project's `no-more-pie` folder, with `kyle.py`, `key.py` and
  `beats.npy`).

Clips are 1280 × 720 H.264 (`-crf 23 -g 48`), AAC, `+faststart`, each well under 25 MiB.
