# Hall of Fame (`/hall-of-fame/`)

Mr. Washburn's yearly class of inductees (composers, people and more), on its own page and
linked from the homepage's Hall of Fame place.

- **The page** (`index.html`, `fame.js`, `fame.css`): the newest class first. Before its reveal,
  five covered plaques and a countdown; at zero the page asks the site again and the plaques
  open. Each plaque opens its inductee (`#<year>/<id>`): picture, name, what they are, years,
  stats, the blurb, links and the picture's credit.
- **The studio tool** (`/studio/fame/`): each class's year and reveal time, and its inductees.
  Pictures are uploaded from the device (drawn afresh, no camera data). **Open file** fills a
  class from a `.json` file, `{ "year": 2027, "inductees": [ … ] }`, whose inductees may carry
  their picture inside as `picData` (a `data:image/…;base64,` URL); this is how a Claude thread
  hands Kyle the researched blurbs, stats, links and pictures to check and publish.
  **Preview** shows the draft on the page, every class open, in that browser only.
- **Keeping the picks secret:** the published copy lives in the Live Durable Object
  (`/studio/api/live/fame`, Kyle only). The public `/api/live/fame.json` runs it through
  `sealed()` in `clean.js`: a class whose reveal hasn't come is sent as its year, reveal time and
  count, never who. So the names never reach the page, its data or the repo before the reveal
  (`tools/pull_live.py` reads the public copy). Don't put a class's inductees in the repo, a
  public file or a commit before its reveal.
- `fame.json` is the repo's copy (what the page shows when nothing is published): the class of
  2027, sealed, revealed New Year's Day 2027 at midnight Eastern.
- Tests: `tests/fame.test.mjs`.
