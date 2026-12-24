# Closet Key

"I have lost my closet key in my lady's garden." A garden maze game, served at
`/videos/closet-key/` (Simple Songs). Mookie, a little black cat, looks for the key.

- **Find**: the key hides itself in one of the garden's spots. The student walks Mookie through
  the maze (tap or drag, or the arrow keys) and looks in the spots (tap one, or Space). Kyle sings
  the song over and over, louder and bigger the closer Mookie is to the key, along the paths.
- **Hide**: Mookie covers his eyes while the student taps where the key goes. Then the class sings
  with Kyle's banjo, and Mookie goes by their singing: louder as he gets closer, softer when he
  goes the wrong way. Kyle grows as they sing louder. The first time, Kyle warms them up with a
  loud verse and a soft one, to learn how loud this room sings. With no mic, Mookie looks by
  himself.

A few words at the top left say what to do now (Find the key!, Hide the key!, Sing to help
Mookie find it!), and the two ways to play are labelled Look and Find and Hide It. The mic
button turns the mic off and on again at any point in Hide.

Every round is a new garden, with 12 to 16 hiding spots: the key in one, a critter in most of
the rest. After a round, Done plays the goodbye; the house button goes back to the two ways to play.

- `index.html`, `player.css`, `player.js`: the player.
- `song.js`: Kyle's clips, and where things happen in them.
- `maze.js`: the garden mazes and their hiding spots. Hide's gardens have more ways through, so
  Mookie can be sung along them.
- `garden.js`: the garden on the stage, and Mookie walking and looking in spots.
- `art.js`: the drawings (the spots, critters, Mookie, the key).
- `kyle.js`: Kyle on the stage, at his size, and his packed clips drawn with WebGL.
- `sound.js`: Web Audio: Kyle's volume, the sound effects, and a made-up song the tests use.
- `loud.js`: Hide mode's ears: how loud the class sings, and whether it just got louder or softer.
- `seek.js`: Hide mode's Mookie: at a fork he tries a way, slowly, and listens. Louder: on he
  goes. Softer: back, and another way. He follows his nose a little, more as time goes on, so a
  round always ends.
- `pics/cover.jpg`: behind Play, and the picture for the Song Videos card, with Kyle on the left.
- `clips/`: Kyle's clips, filmed 8 December 2026. They go through the Worker, which answers byte ranges (iPads
  play video no other way): `run_worker_first` in `wrangler.jsonc`, `clipRange` in
  `worker/index.js`.

## Kyle's clips

All of them are filmed; the drawn stand-in Kyle is gone. Between clips, and while the next one
loads, Kyle's last frame stays up. (A clip with no `file` in `song.js` only keeps time, with a
made-up banjo and tune from `sound.js`: the tests use that.)

They load one at a time, the soonest needed first, and only while the clip that's on has 8 seconds
in hand (`feed` in `player.js`): all of them at once (70 MB) stopped the intro on ordinary internet.
A loop's two videos count as one clip: the next waits for both.
In Safari, so on every iPad, they still all load with the page: there a video makes sound only
once it has had the tap on Play itself.

They were cut from one green-screen take (`Closet Key.MP4` and the Zoom's `Closet Key.wav` in
Kyle's Claude Files videos folder) by `tools/closet_key_clips.py`, which lists where in the take
each clip is. To re-cut one, change its times there and run it with the two files. The loops
were picked where Kyle's pose at the end matches the start, a whole number of verses apart, and
each ends with a 0.4 s blend back into its start. The sung loop starts on the start of a line,
so Find's singing comes in at once. Each frame is keyed at the camera's full size and then made
smaller (720 × 2560), so the edges stay smooth. Found it has 8 reactions and Can't hear you 3.

| `song.js` | Take | Kyle |
|---|---|---|
| `intro` | Find intro | lost his key, asks for help finding it |
| `wait` | Waiting | looks around, pats his pockets (loops while they pick) |
| `loop` | The sung loop | sings it with the banjo, over and over, at one steady loudness (Find turns him up and down) |
| `found` | Found it ×3 | one at random, in both modes |
| `hideIntro` | Hide intro | they hide the key, then sing to help Mookie find it |
| `warmup` | Warm-up | "Sing it loud with me!" (a verse), then "Now soft" (a verse) |
| `banjo` | Banjo loop | banjo only, nodding along and listening (loops while the class sings) |
| `nudge` | Can't hear you ×2 | when nobody's been singing for a while |
| `bye` | Goodbye | on Done |

A loop plays from `first` to `last` (the same beat, a verse or more on) and again, two copies
taking turns so it never stops. The warm-up's `loud` and `soft` are when the class sings each
verse, in seconds: Kyle is turned down then, and the mic is measured.

### Packed clips

Kyle stands in the garden, so the garden must show round him. Each frame of his clips is Kyle on
top and his cut-out underneath (white where he is, black where he isn't), and `kyle.js` puts
them together. Film full body, feet near the bottom of the frame, Kyle in the middle. From a
green-screen take:

```
ffmpeg -i take.mp4 -filter_complex "[0:v]crop=ih*9/16:ih,scale=540:960,split[c][k];[c]despill=type=green[p];[k]chromakey=0x00b140:0.13:0.05,format=yuva420p,alphaextract,format=yuv420p[m];[p][m]vstack" -c:v libx264 -crf 20 -pix_fmt yuv420p -g 48 -c:a aac -b:a 160k -movflags +faststart clips/loop.mp4
```

`0x00b140` is the green (pick it from the take); after it, how near green counts as green, and
how soft the edge is. Keyed in an editor instead, exported with its see-through (ProRes 4444):

```
ffmpeg -i keyed.mov -filter_complex "[0:v]crop=ih*9/16:ih,scale=540:960,format=yuva420p,split[c][k];[k]alphaextract,format=yuv420p[m];[c]format=yuv420p[p];[p][m]vstack" -c:v libx264 -crf 20 -pix_fmt yuv420p -g 48 -c:a aac -b:a 160k -movflags +faststart clips/loop.mp4
```

Either way a clip is Kyle over his cut-out (ours are 720 × 2560), H.264 and AAC, under Cloudflare's 25 MiB a file.

## Listening

Hide mode measures the mic in memory only, with `/videos/echo/listen.js`: how loud, every 40 ms.
Only the last couple of seconds of those numbers are kept; nothing is recorded, kept or sent
(`tests/closet-key.test.mjs` checks the code). The mic opens when Hide is picked and closes when
the round ends, or when the page is left. The mic button turns it off and on, mid-round too
(with it off, Mookie looks by himself).

The speakers reach the mic too, so Kyle's banjo is turned down to 22% while the class sings. The
warm-up's loud and soft verses set what counts as loud, soft and nobody singing in this room;
skipped, or with nothing heard, it goes by the loudest they've sung lately.

Open `/videos/closet-key/?debug` to see where the key is (a red ring), how near Mookie is, and
in Hide mode what the mic hears and whether Mookie is asking, looking or going by himself.

## Tests

`tests/closet-key.test.mjs`: every maze and its spots (none standing on another); the ears on made-up singing (a breath is
neither louder nor softer; nobody singing, then singing again); Mookie sung to the key by
made-up classes in Node (sooner than singing at random, and every round ends, mic or not); the
privacy check; and the player in Chromium: a Find round, a Hide round with a fake mic (closed
after), one with the mic refused, a packed clip drawn with its cut-out, and the clips loading one
at a time (all with the page in Safari).
