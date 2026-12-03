# Charlie Over the Ocean

A copy-back song with a fishing game, served at `/videos/charlie/`. Kyle sings each line, the
student echoes it, and how well they sang sizes what they catch.

- `index.html`, `player.css`, `player.js`: the player. The intro (Skip), then the banjo loop with
  Start. Start plays a random verse (not the same one twice running) and listens to each line
  and echo. Then the student casts and reels in (`game.js`) and Kyle reacts to the catch.
  Nothing heard, or no mic: one of Kyle's mic reactions, and no fishing. Done plays the outro.
- `song.js`: the clips and where things happen in them (the loop's strums, each line, each echo
  gap), each line's tune, and which reactions go with what was heard.
- `score.js`: a verse sung back, as a tier (see its header). The mic is read by
  `/videos/echo/listen.js`.
- `catches.js`: the 31 catches, drawn here in SVG, and how one is picked: rare ones only for
  great singing, never one caught lately, and a fish when Kyle's reaction says "fish".
- `game.js`: the fishing game, drawn over the video's sea. It casts and reels in by itself when
  nobody taps.
- `clips/`: the 19 clips (720p). They go through the Worker, which answers byte ranges (iPads
  play video no other way): `run_worker_first` in `wrangler.jsonc`, `clipRange` in
  `worker/index.js`.
- `pics/cover.jpg`: behind Play, and the picture for the Song Videos card.

| Tier | Heard | Kyle | Catch |
|---|---|---|---|
| 1 | nothing, or no mic | r1: is the mic on? | no fishing |
| 2 | a little, or mostly not the tune | r2 | junk, or a tiny fish |
| 3 | sung, mostly on the notes | r3 | a fish |
| 4 | sung out, on the notes | r4 | a big catch, now and then a rare one |

## Listening

The mic is measured in memory only, as in the Echo videos (`tests/charlie.test.mjs` checks the
code). The speakers reach the mic too, so while the student echoes, the video is turned down to
22% (muted on iPads, which can't turn a video down), and only what is clearly louder than that
counts. With the banjo at full volume in the gaps, singing and silence can't be told apart.

Open `/videos/charlie/?debug` to see each verse's tier and score, and for each line how long
the singing was heard and how much of it was the tune. The bars to tune are at the top of
`score.js`.
