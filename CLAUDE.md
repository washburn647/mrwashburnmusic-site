# mrwashburnmusic.com

Static site on Cloudflare Workers (static assets). No build step for the site itself:
every file is served as is, except what `.assetsignore` lists. A push to `main` deploys.
Pull requests get a Cloudflare preview build (`npx wrangler preview`). Each branch's Preview gets its
own copy of the Worker's three Durable Object namespaces, and the free plan allows 100, so
`.github/workflows/preview-cleanup.yml` deletes a branch's Preview when its PR closes. If previews
fail with "limit of 100 Durable Object namespaces", run that workflow by hand to clear old ones.

## Rules for the whole site

- Never put passwords, API keys or personal data in this repo. It is public, and so is the site.
- `_headers` sets a strict Content-Security-Policy: no inline `<script>`, no external scripts,
  fonts or stylesheets. Self-host anything a page needs.
- **Launched.** The homepage is `/` (`index.html`; its files stay in `home/`, and `/home/`
  redirects to `/` in `_redirects`). `PRELAUNCH` in `wrangler.jsonc` is empty; `prelaunchGate`
  in `worker/index.js` only locks the site while it is set.
- Every page loads `<script src="/assets/update.js" defer></script>` in its `<head>`: after a
  deploy, an open page (or a home-screen app) pops up "A new version is ready" with Refresh.
  It compares `/api/version` (the Worker's deploy id), so nothing needs bumping.
  `tests/update.test.mjs` fails for a page without it.
- `/studio/` is private (Cloudflare Access). Don't link to it from public pages. A new studio
  tool goes in `studio/sections.js` (the hub and each tool's section bar read it), and its page
  loads `../nav.js`.

## Publishing from the studio

Groove Lab, the game workshop, the avatar shop editor, the Recorder, the radio stations page, the homepage editor,
News posts, the Song Videos editor, the Music Library tool, the Museum tool, Game options, Name That Tune, Help, the Donation Station, the Old Time Corner, the Courses and the Hall of Fame have "Publish to site": Kyle's grooves, game options, shop, voice takes, units, radio stations, homepage, news posts, Song Videos, the Music Library, museum words, the games page's options, Name That Tune's songs, Help's how-tos and questions, the Donation Station's months, the old time tunes, the courses and the Hall of Fame's classes go straight to the live
site (`/api/live/`, a Durable Object in `worker/index.js`), and the site reads them ahead of the
repo's files. So the repo's `musician-maker/grooves.json`, `games.json`, `shop.json`,
`assets/patterns/units.json`, `radio/stations.json`, `home/home.json`, `home/news.json`, `videos/videos.json`, `library/library.json` (and its audio), `museum/museum.json`, `games/options.json`, `games/name-that-tune/tunes.json`, `help/help.json`, `donate/donate.json`, `oldtime/oldtime.json` (and its audio and sheet music), `courses/courses.json`, `hall-of-fame/fame.json` and voice takes can be behind: run `python tools/pull_live.py` first when a change touches them, and commit what it
pulls. `.github/workflows/pull-live.yml` also does this each night, committing to `main` when something changed.

**Tests never read those files as they are.** The mock server gives the browser fixed copies from
`tests/fixtures/`, and a test reads one with `fixed('help/help.json')` (`FIXED` in
`tests/mock-server.mjs`), so a backup can't break a test. `tests/published.test.mjs` checks the real
ones, and fails if the backup writes a file that has no fixed copy. The Music Library's tests work
with whatever tracks are there.

## Song Burner (`songburner/`)

A lyric memorization app, served at `/songburner/`. Read `songburner/README.md` first.

- **Edit only `songburner/src/Code.gs`** (plus `host.js`, `backup/`, `sw.js` when the change is
  about the web host). `index.html`, `app.js` and `engine.js` are generated: after any
  `Code.gs` edit run `python tools/build_songburner.py` and commit source and output together.
- Bump `BUILD` near the top of `Code.gs` for every release. The footer shows it.
- Why the app behaves as it does is in `songburner/src/DESIGN.md`. Keep it current.
- **Signed-in testers only** (closed beta, 13+). The Worker serves the app's pages only with a
  valid Song Burner session; everyone else gets `songburner/gate/` (Sign in, Apply for beta).
- Data lives on each device (IndexedDB, via `host.js`), and moves between devices as a backup
  file, or by cloud sync: Cloudflare Access sign-in, one
  private Durable Object per tester (`/api/songburner/`), merging in `host.js`. See the README's
  "Cloud sync" section. Don't add other servers or logins unless asked.
- The old copy in Kyle's `Claude Files\songburner-app` folder is retired. This repo is the source.
- **Tests:** `node --test tests/*.test.mjs` (the Worker's sign-in check and Vault in Node, the app
  in Chromium against `tests/mock-server.mjs`). They run on every pull request
  (`.github/workflows/tests.yml`), with a check that the generated files match `Code.gs`. Add a
  test for each bug you fix. Playwright and Chromium are preinstalled in cloud sessions.

## Class (`class/`)

Kyle's classroom slides app, served at `/class/`. Read `class/README.md` first.

- Kyle's decks and pictures (school material, pictures from the web) must never be committed
  here. Test with copies outside the repo.
- Every picture carries a `rights` tag. Anything tagged `classroom` stays in the private app and
  sub view; never publish it on the public site.
- `render.js` is shared by Present mode and thumbnails: check both after changing it.
- Bump `CACHE` in `class/sw.js` when the app's file list changes.
- Sync (`class/sync.js`, `worker/index.js`) keeps Kyle's files in a private R2 bucket behind
  Cloudflare Access. Never make the bucket public or serve its files without the Access check.
  The one exception is the sub view (`/sub/`, `/api/sub/`): only the deck Kyle picks for subs
  (and decks it links into), only with his current code. Keep it that narrow.

## Song Videos (`videos/`)

Kyle's videos and interactive players for students, in his eight class categories, with Music
Class (one from each category, in class order). Read `videos/README.md` first, and
`videos/EDITING.md` before making or re-cutting a video (takes, trimming, animations, device testing).

- Kyle adds videos in the studio (`/studio/videos/`), not in the repo. Student privacy: nothing
  on these pages is sent anywhere or tracked; YouTube plays only through the no-cookie player.
- A player page under `/videos/` loads `/videos/back.js` (the way back, and on through Music Class).
- **Every song video has the same controls** (Kyle's standard, `videos/CONTROLS.md`; read it before
  making or editing any player): back top right, volume slider top left, on mic players the mic
  button (live level) with a ? help beside it, and the red End bottom right from Play until the
  ending (Skip intro beside it). All from `/videos/controls.css`, `/videos/controls.js` and
  `/videos/back.js`; a player never makes its own volume slider or styles these itself.
- **Cutting Kyle's takes:** trim tight to his words at a take's start and end only. Leave the middle
  alone, pauses and all: cutting them out makes him jump.
- When a new video goes onto the site, also add its card in the studio (`/studio/videos/`: right
  category, link, cover picture) and Publish, rather than leaving that to Kyle.
- Students pick their grade there, and videos whose songs that grade hasn't had yet this year on
  the Class planner are locked (README's "Locks"). The Worker sends the page only song names from
  the plan (`/api/videos/progress`), and the cards show each song's class icon
  (`/api/videos/icon/`, only this year's song icons, which Kyle OK'd for the site); keep it
  that narrow.

## Echo videos (`videos/echo/`)

Sing-back listening for copy-back song videos. Read `videos/echo/README.md` first.

- Student privacy: the mic is analysed in memory on the device only. Never record, store or send
  audio or anything measured from it (`tests/echo-listen.test.mjs` checks the code for this).
- Not wired into any of the already-edited videos (Aiken Drum, Jenny Jenkins, Had a Little Rooster).

## Charlie Over the Ocean (`videos/charlie/`)

Kyle's copy-back song with a fishing game. Read `videos/charlie/README.md` first.

- It listens with `videos/echo/listen.js`, under the same mic rules (`tests/charlie.test.mjs`
  checks its code too).
- Its clips go through the Worker for byte ranges (iPads play video no other way). Another
  player with clips adds its `clips/` path to the launch list of `run_worker_first` in
  `wrangler.jsonc`.

## Closet Key (`videos/closet-key/`)

Kyle's garden maze song game: Mookie the cat looks for the key (Find and Hide). Read
`videos/closet-key/README.md` first.

- Hide mode listens with `videos/echo/listen.js`, under the same mic rules: only how loud, kept a
  couple of seconds in memory (`tests/closet-key.test.mjs` checks its code too).
- Its clips are packed (Kyle on top, his cut-out underneath), cut from Kyle's green-screen take by
  `tools/closet_key_clips.py` (the README has how).

## Slide Whistle (`videos/slide-whistle/`)

Kyle's vocal warm-up: he plays a slide, its line draws on the board, the student sings it back
and their voice draws its own line, for stars. Read `videos/slide-whistle/README.md` first.

- It listens with `videos/echo/listen.js` (its `each` option, to draw the voice live), under the
  same mic rules (`tests/slide-whistle.test.mjs` checks its code too).
- Each slide's line in `slides.js` was traced from Kyle's recording; a new slide needs one.

## Spectrogram (`videos/spectrogram/`)

Kyle's vocal warm-up after Chrome Music Lab's spectrogram: the board plays two patterns, then
the students draw their own; each is sung back for the Slide Whistle's stars. Read
`videos/spectrogram/README.md` first.

- It listens with `videos/echo/listen.js`, under the same mic rules (`tests/spectrogram.test.mjs`
  checks its code too). It uses `slide-whistle/match.js` and `voice.js`: a change there reaches both.

## Talk to the Fox (`videos/fox/`)

Kyle's arioso (vocal improvisation) player: the fox sings, the student sings back an answer of
their own. Read `videos/fox/README.md` first.

- It listens with `videos/echo/listen.js`, under the same mic rules (`tests/fox.test.mjs` checks
  its code too). `copy.js` tells a copy of the fox's tune from a tune of their own; keep it slow
  to call a copy, so a child is never wrongly told off.

## Shake and Freeze (`videos/shake-freeze/`)

Kyle's movement game: the students pick a body part on Wiggles (or ?), shake it with Kyle's
tambourine and freeze on the hit. Read `videos/shake-freeze/README.md` first.

- Its clips are packed like Closet Key's (Kyle keyed off the green screen); the README says
  where each came from in the footage. Tests: `tests/shake-freeze.test.mjs`.

## Balloon Dance (`videos/balloon-dance/`)

Kyle's movement game: his filmed balloons, whole and shuffled, each big and little pumps and
then pop (fall down) or let go (fly around). Read `videos/balloon-dance/README.md` first. No mic.
Its clips are packed like Closet Key's, keyed with our own key (the pump stick is green too; the
README says how). Tests: `tests/balloon-dance.test.mjs`.

## No More Pie (`videos/no-more-pie/`)

Kyle's echo song at a picnic: each line's food or thing does what he sings, and the mic listens
to each echo (loudness only) for stars. Read `videos/no-more-pie/README.md` first.

- It listens with `videos/echo/listen.js`, under the same mic rules (`tests/no-more-pie.test.mjs`
  checks its code too). With the mic off or quiet the song plays straight through.

## Mama Buy Me a China Doll (`videos/china-doll/`)

Kyle's songtale: to pay for the doll, everyone on the farm moves into somebody else's bed. To watch
and sing, no mic and nothing to pick. Read `videos/china-doll/README.md` first. Tests:
`tests/china-doll.test.mjs`.

## These Green Hills (`videos/green-hills/`)

Kyle's songtale, Vermont's state song, in front of pictures of Vermont. No mic; Again is up
while he strums at the end. Read `videos/green-hills/README.md` first. Tests: `tests/green-hills.test.mjs`.

## A Sailor Went to Sea (`videos/sailor/`)

Kyle's form and expression song on a ship's deck: the motions step by step, then the class picks
Fast or Jumble, and again, the other one, or Goodbye. Read `videos/sailor/README.md` first.

- Its clips are packed (Kyle on top, his cut-out underneath), cut from Kyle's green-screen take,
  with his guitar laid under the sung verses, by `tools/sailor_clips.py`, which also writes
  `song.js` (don't edit that by hand).

## Miss White (`videos/miss-white/`)

Kyle's inner hearing rhyme: say every line, then the class moves pictures down to the think line
and those lines of his verse go silent, for them to think. Read `videos/miss-white/README.md` first.

- Its clips are packed like Closet Key's, cut from Kyle's green-screen take by
  `tools/miss_white_clips.py`, which also writes `song.js` (each take's beat and where each line
  starts; don't edit that by hand). The player mutes a line with its Web Audio gain, on the beat.
  Tests: `tests/miss-white.test.mjs`.

## Grandma's Glasses (`videos/grandmas-glasses/`)

Kyle's form and expression rhyme in Grandma and Grandpa's living room: the class picks Bigger or
Smaller, the glasses and hats change size, and the take in that size's voice plays. Read
`videos/grandmas-glasses/README.md` first. No mic.

- Its clips are packed like Closet Key's, cut from Kyle's green-screen take by
  `tools/grandmas_glasses_clips.py` (it uses `miss_white_clips.py`'s keying), which also writes
  `song.js` (don't edit that by hand). Tests: `tests/grandmas-glasses.test.mjs`.

## Chop Chop Chippity Chop (`videos/chop-chop/`)

Kyle's form and expression rhyme in a kitchen: the class picks five foods, a take of the rhyme
chops each one on his beats and into the pot, and he tastes the soup (anything silly in it and he
falls over). Read `videos/chop-chop/README.md` first. No mic.

- Its clips are packed like Closet Key's, cut from Kyle's green-screen take by
  `tools/chop_chop_clips.py`, which also writes `song.js` and `names.js` (don't edit those by
  hand). A new food needs a drawing in `foods.js` and Kyle saying its name.
  Tests: `tests/chop-chop.test.mjs`.

## Old Bald Eagle (`videos/old-bald-eagle/`)

Kyle's counting song: students hatch eggs in a nest, add up how many eagles are flying and he sings
that many, to twelve; then a freeze game to his banjo. Read `videos/old-bald-eagle/README.md` first.
No mic.

- Its clips are packed like Closet Key's, cut from Kyle's green-screen take by
  `tools/old_bald_eagle_clips.py`, which also writes `song.js` and `music.js` (don't edit those by
  hand). The freeze music's sound is `music.js`, not the clips: `band.js` shuffles its parts and
  freezes it on the audio clock. Tests: `tests/old-bald-eagle.test.mjs`.

## Email bulletin (`home/bulletin.js`, `studio/bulletin/`)

Grown-ups sign up on the homepage (grown-ups side only); Kyle writes and sends in the studio.

- The list lives at Buttondown, never in this repo or the site: the Worker passes sign-ups on and
  the studio reads the list through it (`bulletinSignup`, `bulletinStudio` in `worker/index.js`).
  `BUTTONDOWN_API_KEY` is a Worker secret.
- Ask only for an email and, optionally, a name. Buttondown sends the confirming link (double
  opt-in) and the unsubscribe link; no open or click tracking.
- Tests: `tests/bulletin.test.mjs`.

## Donation Station (`donate/`, `studio/donate/`)

What the site costs each month and where donations go, on the grown-ups side (its place on the
homepage shows this month at a glance). Read `donate/README.md` first.

- Kyle enters each month's costs and total donated, each season's charity, and the funds' words
  and goals in the studio; the share-out rules are `book()` in `donate/ledger.js` (the operating
  fund until this month and next are covered, then 45/45/10).
- Never store or show who gave: only each month's total. Tests: `tests/donate.test.mjs`.

## Old Time Corner (`oldtime/`, `studio/oldtime/`)

Kyle's old-time tunes to play along with: his recording of each instrument (fiddle, guitar, banjo,
bass, dulcimer) with its own volume slider, at any speed (`oldtime/stretch.js`, pitch kept), a jam
of Musician Maker animals or the Music Library's stick figures (each as big as its slider), and the
form, chords and sheet music (with tab for the visitor's own instrument) following along. Read `oldtime/README.md` first.

- Kyle adds tunes at `/studio/oldtime/` (recordings, parts and chords, form, timing, MusicXML) and
  publishes them; uploads are kept in the LIVE namespace's object (`otfile`).
- Nothing about a visitor is kept or sent: what's shown (animals, chords, sheet music) stays on
  the device. Tests: `tests/oldtime.test.mjs`.
- Kyle can also record a tune rep by rep in the studio's Notation Station (Record,
  `studio/notation/record.js`); the page then goes round its picked reps till End
  (`oldtime/reps.js`). The README's "Recording in Notation Station" has how. Takes stay on his
  device until he sends them. Tests: `tests/oldtime-reps.test.mjs`.

## Courses (`courses/`, `studio/courses/`)

Kyle's online lessons, starting with guitar: each course is a map of lessons that branches and
comes back together, and a lesson is a run of steps (videos, words, questions, tunes from Notation Station, places to find on
the neck, mic checks). For everyone from about 8 up. Read `courses/README.md` first.

- Kyle makes the maps his own at `/studio/courses/` and publishes them (`/api/live/courses.json`,
  checked by `courses/clean.js`). Never reword or rearrange `courses.json` for him.
- Nothing is locked: the map only points out what's next. Stars stay on the device; nothing about
  a student is kept or sent.
- Mic steps don't listen yet. They will use the site's tuner and metronome, built separately:
  don't write another tuner, metronome or listener here.
- Tests: `tests/courses.test.mjs`.

## Notation Station (`notation/`, `studio/notation/`)

Kyle's own notation editor: tunes on one staff or several, rhythms on a line, drums, strums and body
percussion, with chords and their shapes, words, bowings and other marks, tab, repeats and playback, written
with the computer keyboard, the mouse or an iPad, as MusicXML (and ABC and MIDI files, in and out).
In the studio, and for everyone at `/notation/`, with fewer tools out to begin with. Read
`notation/README.md` first.

- The editor (`notation/`) knows nothing of the studio: it never imports from `/studio/` (which is
  behind sign-in). The studio's page adds Kyle's list of tunes.
- Anything a tune can hold goes in `tune.js` (or `marks.js`, `form.js`, `beams.js`, `tab.js`, `chords.js`), the writer
  (`xml.js`), the reader (`read.js`), ABC (`abc.js`), a link (`link.js`), playback (`perform.js`) and the
  tests together, so nothing is lost on the way through.
- What finds where things go by weighing them up (words under notes in `underlay.js`, chords in `chordsheet.js` and `chart.js`) has its
  weights in `W`. Try a change on many tunes, not on one (the README says how they were found). The words in the tests are made up.
- A visitor's tunes stay on their device, and a shared tune is all in its link, after the `#`: never
  send one to the site. What a link's text means can be added to, never changed, so old links open.
- An activity is a tune given out with only some notes and rhythms to write with: `rules` in `task.js` has the
  last word on every change in someone's copy. What students write stays on their device.
- Sight-reading makes up a tune at the press of a button (`invent.js`, `levels.js`, `sight.js`). What its address says
  (`#read&…`) can be added to, never changed, as for a tune's link.
- Wait for me hears them play (`ear.js`, through `musician-maker/mic.js`) under the echo videos' mic rules: measured in
  memory only, never recorded, kept or sent (`tests/notation-mic.test.mjs` checks its code too).
- Ease and flow come first: a keypress writes at once, and nothing in the way of typing asks a question.
- Find a tool (`?`) gets the editor's tools from its own buttons. A new one gets the names other programs give it in `ALSO`
  (`called.js`).
- Kyle's tunes sync between his devices, with earlier versions (`recordsApi`'s `past` in
  `worker/index.js`), and go into the studio's other tools without a file (`studio/notation/from.js`).
  A tool that takes them keeps `from` with the music, through its `clean.js`.
- His folders, and each tune's planner song, are kept on the tune's record (`studio/notation/folders.js`), never in the plan.
- Tests: `tests/notation*.test.mjs` (what they share is `tests/notation-page.mjs`).

## Hall of Fame (`hall-of-fame/`, `studio/fame/`)

Kyle's yearly class of inductees, each with a blurb, picture, stats, links and a few bars of their
music (MusicXML); before a class's
reveal the page counts down over rests on a staff (the inductees are its notes). Read `hall-of-fame/README.md` first.

- **The picks are secret until the reveal.** The Worker sends the public a class only once its
  time has come (`sealed` in `hall-of-fame/clean.js`). Never put an unrevealed class's inductees
  (names, blurbs, pictures) in the repo, a commit, a PR or any public file: Kyle publishes them
  from the studio (a thread hands them over as a file for its Open file, in project files).
- Pictures need a credit (most come from Wikimedia Commons). Tests: `tests/fame.test.mjs`.

## Music Tools (`music-tools/`)

Tuner, metronome, drone, pitch pipe, chord finder, slow-downer, transposer and capo, circle of
fifths, printable paper and a spectrogram, on one page with a tile each. Read `music-tools/README.md` first.

- The tuner and spectrogram listen under the same mic rules as the echo videos: measured in memory only, never
  recorded, kept or sent, and closed when stopped or left (`tests/music-tools.test.mjs` checks its
  code). A Slow-Downer file never leaves the device.
- A new tool is a module and a line in `TOOLS` in `music-tools/tools.js`.

## Groove Lab (`studio/groove/`)

Where Kyle makes Musician Maker's backing grooves, on his PC and his iPad. What it does is in the
main `README.md`.

- `groove.js` is the page, `lanes.js` the grids and the mouse, fingers and Pencil on them,
  `player.js` the sound, `book.js` the grooves, their undo steps and their sync.
- A grid's canvas is never bigger than the screen: an iPad draws nothing on a huge one.
- Two devices can change the same groove: `join` in `book.js` keeps both changes. The groove open
  can be replaced at any moment, so what's typed looks it up again (`current`).
- A download that fails, or is cut off as Kyle leaves the page, is never taken for an empty answer:
  a blank groove kept in place of his grooves would go to his other devices.
- Tests: `tests/groove-*.test.mjs`.

## Page feedback (`assets/feedback.js`, `studio/feedback/`)

A small button in a corner of the public pages; Kyle reads what comes in at `/studio/feedback/`,
and the studio hub shows a bubble of new ones on each section.

- A public page loads `<script src="/assets/feedback.js" defer></script>` (`data-at` moves it
  off the page's own buttons). Not on the studio, Class, the sub view or lesson pages.
- Ask only for a message and, optionally, a name. The Worker keeps no IP: a sender is a keyed
  hash, used only to block spam (`feedbackPost`, `feedbackStudio` and Live's `fb*` methods in
  `worker/index.js`, in the LIVE namespace's object named `feedback`).
- Tests: `tests/feedback.test.mjs`. A new public page goes in its `PAGES` list.

## Site numbers (`assets/count.js`, `studio/stats/`)

The site's own counts, which Kyle reads at `/studio/stats/`: visits per page, returning visitors,
videos and games opened, played and played to the end, Song Videos by grade, Music Class's steps,
phone, tablet or computer, opened as an app, per (New York) day.

- Counts only. No cookie, no id, no IP, no time of day: a device remembers the day it last
  counted itself and sends only whether this is its first page today (`countPost` and Live's
  `st*` methods in `worker/index.js`, in the LIVE namespace's object named `stats`). Kyle,
  signed in to the studio, isn't counted.
- A public page loads `<script src="/assets/count.js" defer></script>` beside `feedback.js`
  (never the studio, Class, the sub view, lessons or Song Burner). A video player's
  `videos:done` counts as an ending; anything else dispatches `mwm:count` (see `count.js`).
- Tests: `tests/count.test.mjs`.

## Games (`games/`)

Kyle's music games for kids (K–2 first): the games page, Copy Cat (with its Drums), Music Memory,
the word games (Word Search, Guess the Word, Trivia), which share `games/words.js`, Cat on a Wire
(note names on the staff, on a canvas), Fish Finder (higher or lower, by ear, on Cat on a Wire's
canvas and sound desk: a change to its `draw.js` or `sound.js` reaches both) and Name That Tune (coming soon; Kyle adds its songs from
MusicXML at `/studio/tunes/`). Read `games/README.md` first.

- Leaderboards ask for three initials (letters, never one of `games/scores.js`'s rude words) and
  an icon, nothing else. The Worker keeps no IP: a sender is a keyed hash, used only to slow a
  flood (`scoresApi` and Live's `lb*` methods in `worker/index.js`, in the LIVE namespace's
  object named `scores`). Kyle removes scores or turns the boards off at `/studio/scores/`.
- Best scores and stars stay on the device (localStorage) and are never sent.
- Mookie is `musician-maker/rig.js`'s; the instrument drawings are the museum's (`museum/art.js`).
  Guess the Word plays Kyle's Groove Lab grooves (`games/groove.js`, live first).
- Word Search's letters never spell a blocked word by chance (`blocked` in `games/scores.js`).
- Name That Tune's songs and Cat on a Wire's tunes are only ones that are traditional or out of
  copyright (the site is public).
- Kyle sets each game On, Coming soon or Off and tunes it at `/studio/game-options/`
  (`games/options.js`, published to `/api/live/game-options.json`; `games/options.json` is the
  repo's copy). A game reads them before it starts (`options` in `games/common.js`); one that's
  off or coming soon goes back to the games page. A new game, or a new choice in one, goes in `GAMES` in `games/options.js`.
- Tests: `tests/games.test.mjs`. A new game page goes in the feedback test's `PAGES`, the apps
  test's `PARTS` and the prelaunch test's `SHUT`.

## Help (`help/`, `studio/help/`)

The grown-ups' Help page: how-tos (microphone, adding as an app, song videos…) and questions,
each with follow-up questions under it if Kyle adds them.
The Help block is on the homepage's grown-ups side.

- Kyle writes both at `/studio/help/` and publishes (`/api/live/help.json`); `help/clean.js` says
  what they may hold (pictures on this site or uploaded, videos YouTube or on this site).
- A homepage published before Help gets its block from the repo (`NEW_PLACES` in
  `home/clean.js`); a later new place goes there too.
- Tests: `tests/help.test.mjs`.

## New and updated marks (`assets/fresh/`, `studio/fresh/`)

"New!" and "Updated" on the homepage's places, the games page and Song Videos (cards, and a
category's tile while a video inside has one).

- Publishing Song Videos, Game options or the homepage marks New whatever it opened (`arrivals`
  in `assets/fresh/stamps.js`); Kyle marks a tile Updated or New, or takes a mark off, at
  `/studio/fresh/` (Live's `fresh*` methods in `worker/index.js`, `/api/live/fresh.json`).
- A device shows a mark only if it first came before the mark was made, for 30 days at most,
  and only till it opens that tile. What it opened stays in its localStorage; nothing is sent.
- A new page with tiles loads `/assets/fresh/fresh.css` and tags them with `fresh.tag`.
  Tests: `tests/fresh.test.mjs`.
