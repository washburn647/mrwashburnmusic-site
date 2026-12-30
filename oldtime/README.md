# Old Time Corner (`/oldtime/`)

Kyle's old-time tunes to play along with, listed by key (the note it starts on, A to G, his order
within each: `byKey` in `clean.js`). Each tune is his own recording of each instrument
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

- `reps.js`: a tune recorded rep by rep in the studio, and the order its reps play in (below).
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

## Recording in the studio (rep by rep)

Kyle can record a tune right in the studio instead of uploading MP3s: **Record**, under the
recordings of the tune that's open (`studio/oldtime/record.js`).

- What he plays along with is the tune's chords once through its form (the form's shortest run that
  repeats: AABB of AABB AABB), at its beats per minute (`cut.js`'s `chordTune`). When its sheet music
  is that once through, it's the sheet music's tune instead, so he can hear the tune as well.

- He picks the instrument, the tempo (beats a minute, as the tune's tempo counts them) and the
  count-in (beats), and what he hears, each with its own slider: the computer's chords and the tune
  (Notation Station's sound, made at that tempo), a click, and each instrument he has recorded
  already (its picks: the intro, then its keepers in turn; or else its latest take).
- **Record** counts in and plays it round and round till **Stop**; the big number counts the beats in,
  then says which rep he's on. Every take is cut into reps on the beat (`cut.js`'s `repOf`: once
  through, repeats and all, its pickup before the first downbeat), and kept on that device only
  (IndexedDB `mwm-takes`, `takes.js`), with the tempo, count-in, sliders and picks for the tune.
  An instrument's first take picks its first rep as the intro, its last as the outro and the
  ones between as keepers; each rep has Intro, Keep and Outro to change that, and plays with the
  others to hear it. Takes from another tempo (or after the tune's length changed) are greyed out.
- The space bar records and stops. **Mic level** (−12 to +30 dB, kept on that device) turns the
  microphone up before it's recorded. The count-in's last 4 beats (as many as there are) stay on each
  take, for his bow coming in: the big number goes red from there, the first rep's picture shows them
  in tan, and the intro plays them on the site.
- Once a tune has its recordings, the studio's Recordings box shows each instrument's intro, keepers
  and outro to hear one at a time; × takes a keeper out (`reps.off`: never played, the file stays as it
  is) and ↺ puts it back. Recording an instrument later, when its other instruments' takes aren't
  on that device any more, joins them (from the same start) instead of replacing them.
- **Line up** (ms) moves this device's takes against the beat, if the speakers' and the microphone's
  delay wasn't all taken off (the browser says most of it).
- **Use these takes** makes each instrument's recording from its picks (an instrument
  needs an intro, a keeper and an outro): its intro from a little before the downbeat, each
  keeper, then its outro and up to six seconds of it ringing, each rep with 50 ms of what came after
  it to fade across. Each goes up as an MP3 at the level it was played, and becomes the tune's
  recordings, with its form once through and its timing the recording's. Publish as usual.
  Takes are kept under the tune's id (moved with it when a tune not yet published is retitled).

On the page, such a tune (`reps` in `clean.js`) plays its intro, then each instrument's keepers in an
order of its own (every one, then every one again in another order, never one twice running:
`reps.js`), round and round, with the chords following once through. **End** finishes it: the
outros come in at the start of the next rep (or the one after, when the next is less than a
second and a half off), and it stops after their tail; End again before then goes on as before. The
audio thread (`stretch.js`) takes each rep from its place in each recording, faded across in 12 ms,
at any speed. A browser without AudioWorklet plays the recordings straight through: the intro, each
keeper once, the outro.

Uploads are kept in the LIVE Durable Object (`otfile` in `worker/index.js`: an MP3 up to 30 MB,
sheet music up to 4 MB). One that no tune uses goes a week after it was uploaded.
`python tools/pull_live.py` (each night) copies the published tunes and their files into this
folder.

Tests: `tests/oldtime.test.mjs`. Its recordings are made-up tones, never Kyle's.
