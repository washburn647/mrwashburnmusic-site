# Hall of Fame (`/hall-of-fame/`)

Mr. Washburn's yearly class of inductees (composers, people and more), on its own page and
linked from the homepage's Hall of Fame place.

- **The page** (`index.html`, `fame.js`, `fame.css`), a page of music: the newest class first,
  each on a staff (five notes a line, three on a phone). Before its reveal, the notes are rests
  and the countdown runs in four measures; at zero the page asks the site again and the notes
  drop onto the staff, each inductee's portrait its notehead and their name the words under it.
  A note opens its inductee (`#<year>/<id>`), on a page of the score: picture, name, what they
  are, years, their music, stats, the blurb, links and the picture's credit. The clef, rest,
  fermata and noteheads are Bravura's (`games/memory/symbols.js`). Where each note sits on the
  staff is `MELODY` in `fame.js`.
- **Their music** (`music.js`): up to three tunes, a few bars each, under the picture, with the
  tunes' titles to pick one; none for someone who isn't a musician. Kyle adds a MusicXML file
  (`.musicxml`, `.xml` or `.mxl`), or a tune from Notation Station, in the studio, which keeps its first part's first 8 bars,
  slimmed (no titles, credits or layout), and how many of them show (4 to start). The page draws
  them with OpenSheetMusicDisplay (`lesson/vendor`, loaded only then), the bars shared evenly
  between the lines when they don't fit on one. Play plays the bars that show, as Notation Station
  plays a tune (`notation/play.js`, on the site's recorded instruments, fetched when the page opens
  so a tap starts it at once).
- **Pictures in their frames** (`frame.js`, `frame.css`): each picture's `fit`, set in the studio
  by dragging it in either frame: the point that stays put as the frame crops it (both frames) and
  the note's zoom (100 fills the note; less shows more of the picture, over a blurred copy of it).
  A portrait crops hardest in a note, which is wider than it's tall; the big oval is always filled.
- **The studio tool** (`/studio/fame/`): each class's year and reveal time, and its inductees.
  Pictures are uploaded from the device (drawn afresh, no camera data: `bare` in `studio/pics.js`
  takes out the Exif that Safari writes into every canvas JPEG). **Open file** fills a
  class from a `.json` file, `{ "year": 2026, "inductees": [ … ] }`, whose inductees may carry
  their picture inside as `picData` (a `data:image/…;base64,` URL) and their tunes as
  `music: [{ "title", "xml" (MusicXML), "bars"? }]`; this is how a Claude thread hands Kyle the
  researched blurbs, stats, links, pictures and music to check and publish.
  A picture's card shows it in the big oval and in its note, to drag, with Note zoom under them.
  **Preview** shows the draft on the page, every class open, in that browser only.
- **Keeping the picks secret:** the published copy lives in the Live Durable Object
  (`/studio/api/live/fame`, Kyle only). The public `/api/live/fame.json` runs it through
  `sealed()` in `clean.js`: a class whose reveal hasn't come is sent as its year, reveal time and
  count, never who. So the names never reach the page, its data or the repo before the reveal
  (`tools/pull_live.py` reads the public copy). Don't put a class's inductees in the repo, a
  public file or a commit before its reveal.
- `fame.json` is the repo's copy (what the page shows when nothing is published), which the nightly
  backup keeps up with what's published; the tests use their own copies.
- Tests: `tests/fame.test.mjs`.
