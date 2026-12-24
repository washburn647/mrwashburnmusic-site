# Old Time Corner (`/oldtime/`)

Kyle's old-time tunes to play along with. Each tune is his own recording of each instrument
(fiddle, guitar, banjo, bass, dulcimer), played together, each with its own volume slider. Above
them is the jam: an animal for each instrument round a rug, as big as its slider, playing while
its recording has sound in it (at 0 it dozes; tapping it hushes it, and again brings it back).
Below, the tune's form and chords follow along, and its sheet music if Kyle added it, with the
measure being played lit. Tapping a pass of the form or a measure goes there. Animals, Chords and
Sheet music each turn on and off, and that is kept on the device. Nothing else is kept or sent
(only the site's counts, `assets/count.js`).

- `oldtime.json`: the tunes (`clean.js` says what a tune holds, and checks it). The page reads
  what Kyle publishes (`/api/live/oldtime.json`) ahead of it.
- `audio/`, `scores/`: recordings and sheet music in the repo; the nightly backup puts Kyle's
  uploads here.
- `player.js`: plays the recordings, each decoded whole and started on the same sample (so they
  never drift apart), each through its own volume and its seat's place left or right, then a
  compressor. It also notes when each recording has sound, for the jam.
- `jam.js`, `jam.css`, `art.js`: the jam: Musician Maker's animals (`musician-maker/avatar.js`,
  its `held` option) with `art.js`'s instruments, and how each one plays.
- `timing.js`: where each measure falls in the recording (from the tempo and first downbeat, or
  the measures Kyle tapped), and which measures of the sheet music each part is.
- `chart.js`, `chart.css`: the form and chords, lit as they play (the studio's preview uses them).
- `sheet.js`: the sheet music, drawn by OpenSheetMusicDisplay (`/lesson/vendor`), its measure lit.
  Measures are counted as players count them: a pickup isn't one.

## Adding a tune (in the studio, `/studio/oldtime/`)

1. Record the instruments in one session and export each one's track as its own MP3, every one
   from the very start to the same end, at the levels of the mix (don't make each one as loud as
   the others: the sliders start from how they were recorded). Up to 30 MB each.
2. **+** (new tune): its title and key. Upload each instrument's MP3. An instrument's slider sets
   where that slider starts on the site.
3. Parts: each part's name (A, B, C; A2 for a part played another way, like a second ending) and
   its chords, one for each measure, with `|` between measures: `D | D | G | D A`. A part with
   one chord in every measure can go with spaces: `D D G D`. Form: the parts in the order they're
   played: `AABB ×3`.
4. Timing: **Tap the measures** plays from the start: tap on each downbeat, then Done. Or set the
   beats per minute, beats in a measure and the first downbeat (**Now** puts in where the player
   is). **Click** plays the beats over the recordings while the chords light up: check by it.
5. Sheet music, if there is some: a MusicXML file (or .mxl). Each part's measures are the ones
   after the part before; give a part its own (`1-7, 9`) when they aren't, as with first and
   second endings.
6. **Try** opens the page with the draft, and **Publish to site** puts it on the site
   (`PUT /studio/api/live/oldtime`, checked by `cleanOldTime`). **Hidden** keeps a published tune
   off the list.

Uploads are kept in the LIVE Durable Object (`otfile` in `worker/index.js`: an MP3 up to 30 MB,
sheet music up to 4 MB). One that no tune uses goes a week after it was uploaded.
`python tools/pull_live.py` (each night) copies the published tunes and their files into this
folder.

Tests: `tests/oldtime.test.mjs`. Its recordings are made-up tones, never Kyle's.
