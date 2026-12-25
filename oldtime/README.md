# Old Time Corner (`/oldtime/`)

Kyle's old-time tunes to play along with. Each tune is his own recording of each instrument
(fiddle, guitar, banjo, bass, hammered dulcimer), played together, each with its own volume slider, at any
speed from half to 120% (slower to learn it; its pitch stays). Above them is the jam: a player for
each instrument round a rug, as big as its slider, playing while its recording has sound in it
(at 0 it dozes; tapping it hushes it, and again brings it back). The two buttons on the stage
pick Musician Maker's animals or the Music Library's stick figures, as the library does (it
starts as the library's pick, or the homepage's side). Below, the tune's form and chords follow
along, and its sheet music if Kyle added it, with the measure being played lit. Tapping a pass of
the form or a measure goes there. Jam, Chords and Sheet music each turn on and off. Whoever's playing
along can pick their instrument over the sheet music, for tab under it (or a recorder's or a tin whistle's
fingerings), or to read it in a clarinet's key or a cello's clef, lit as it plays too; and it opens in Notation Station, to print it or go round one measure.
What's shown is kept on the device; nothing else is kept or sent (only the site's counts, `assets/count.js`).

- `oldtime.json`: the tunes (`clean.js` says what a tune holds, and checks it). The page reads
  what Kyle publishes (`/api/live/oldtime.json`) ahead of it.
- `audio/`, `scores/`: recordings and sheet music in the repo; the nightly backup puts Kyle's
  uploads here.
- `player.js`: plays the recordings, each decoded whole and started on the same sample (so they
  never drift apart), each through its own volume and its seat's place left or right, then a
  compressor. It also notes when each recording has sound, for the jam.
- `stretch.js`: the recordings at any speed, on the audio thread (an AudioWorklet, so it plays
  on with the screen locked): as they are at full speed; slower or faster, in short overlapping
  pieces (WSOLA) taken from the same places in every recording, so the pitch stays and they stay
  together. A browser without AudioWorklet plays them as recorded, and shows no speed.
- `jam.js`, `jam.css`, `art.js`: the jam: Musician Maker's animals (the bunny plays the hammered dulcimer) (`musician-maker/avatar.js`,
  its `held` option) with `art.js`'s instruments, and how each one plays.
- `figures.js`: the jam's stick figures: the library's (`library/figures.js`) fiddle, guitar and
  banjo, a plucked bass, and a hammered dulcimer on its stand. They move to the tune's beats (timing.js),
  so they keep time at any speed.
- `timing.js`: how a measure is written (`measureOf`), where each measure falls in the recording
  (from the tempo and first downbeat, or the measures Kyle tapped, each measure as many beats as
  it has), and which measures of the sheet music each part is.
- `chart.js`, `chart.css`: the form and chords, lit as they play (the studio's preview uses them):
  each part's phrases on lines of their own, a chord as wide as its beats, a measure of its own
  length marked with its beats, and a little gap before each time through the tune.
- `sheet.js`: the sheet music, drawn by OpenSheetMusicDisplay (`/lesson/vendor`), its measure lit.
  Measures are counted as players count them: a pickup isn't one. A tune that came from Notation Station,
  and any with a tab or fingerings, is drawn the way it is there (`notation/draw.js`), as fast as the
  recording. An old-time banjo is tuned for the key.

## Adding a tune (in the studio, `/studio/oldtime/`)

1. Record the instruments in one session and export each one's track as its own MP3, every one
   from the very start to the same end, at the levels of the mix (don't make each one as loud as
   the others: the sliders start from how they were recorded). Up to 30 MB each.
2. **+** (new tune): its title and key. Upload each instrument's MP3. An instrument's slider sets
   where that slider starts on the site.
3. Parts: each part's name (A, B, C; A2 for a part played another way, like a second ending) and
   its chords, one for each measure, with `|` between measures, and a line for each phrase (the
   chart shows them so; 4 and 5 measures is fine):

       D | D | G | D            a chord a measure (or with spaces alone: D D G D)
       D | D | A | D A          D A: the measure split between them
       D | % | G | %            %: the measure before again
       D / / A | G / D /        a beat a mark: D for three beats, then A
       D | G | 3/4 D | A        a measure of its own length (a crooked tune's), here three beats
       D | G | D | A ×2         the line twice (each time a line of its own)

   With `/` marks a measure is as many beats as its marks, so `D / A /` in a tune of two beats is
   four: under the parts, the studio names every measure that isn't the tune's length. Form: the
   parts in the order they're played: `AABB ×3`, `AABB ×3 AA`, `(AABB)×2 C`, `A (BC)×2`.
4. Timing: **Tap the measures** plays from the start: tap on each downbeat, then Done (the
   measure each tap starts lights up). A recording that speeds up or slows down is fine this way.
   To fix a stretch, put the player where it goes wrong and **Tap from here**: the measures before
   it stay, and it plays from two measures back for the taps to go on from. Or set the beats per
   minute, beats in a measure and the first downbeat (**Now** puts in where the player is).
   **Click** plays the beats over the recordings while the chords light up: check by it.
5. Sheet music, if there is some: a MusicXML file (or .mxl). Each part's measures are the ones
   after the part before; give a part its own (`1-7, 9`) when they aren't, as with first and
   second endings.
   **From Notation Station** brings a tune written there, and fills in what isn't here yet: the
   title, key, parts, chords and form (`studio/oldtime/tune.js`), to check. Start a new tune with it.
   A part starts at each repeat and at each section marked there, and takes a section's letter.
6. **Try** opens the page with the draft, and **Publish to site** puts it on the site
   (`PUT /studio/api/live/oldtime`, checked by `cleanOldTime`). **Hidden** keeps a published tune
   off the list.

Uploads are kept in the LIVE Durable Object (`otfile` in `worker/index.js`: an MP3 up to 30 MB,
sheet music up to 4 MB). One that no tune uses goes a week after it was uploaded.
`python tools/pull_live.py` (each night) copies the published tunes and their files into this
folder.

Tests: `tests/oldtime.test.mjs`. Its recordings are made-up tones, never Kyle's.
