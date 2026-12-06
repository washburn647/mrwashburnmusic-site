# Games

Kyle's music games, served at `/games/`, K–2 first. The homepage's Games tile links here.

- `index.html`, `hub.css`, `hub.js`: the games page, a card for each game. Installed, the games
  are one app (`manifest.webmanifest`).
- `games.css`, `common.js`: what every game shares: the font and colours, buttons, the end of a
  game (`endPanel`), stars, confetti, sound (instruments from `/assets/sounds/`, through a
  limiter so a loud chord never crackles, and one Sound button that every game remembers) and
  what a game keeps on the device (`keep`: best scores and stars in localStorage, never sent).
- `scores.js`, `board.js`: the leaderboards (below).
- Mookie is Musician Maker's (`/musician-maker/rig.js`, styled by `scenes.css`); the instrument
  drawings are the museum's (`/museum/art.js`).

## Copy Cat (`copy-cat/`)

Mookie plays a pattern on his keyboard and the player copies it; then again, one note longer.

- `keyboards.js`: Easy is a toy piano (5 keys, C to G, kalimba; the player's key glows as Mookie
  plays it), Medium a keyboard (8, C to C), Hard a grand piano (13, black keys too). Mookie's
  keyboard is drawn into his own drawing so his paws land on its keys. The computer's keys play
  too: A S D F G H J K for the white keys, W E T Y U for the black.
- Marathon: random notes on that keyboard (never one key three times running), faster as it
  grows. A wrong note costs one of three fish and Mookie plays the pattern again. The score is
  the longest pattern copied.
- Real Songs (`songs.js`): a song a phrase at a time, each phrase growing a note at a time, in
  its own rhythm. Stars for few misses. A song shows on every keyboard that has all its notes.
  To add one: its phrases as `[midi, beats]` in C (F for a song with a B flat: Hard only),
  middle C 60, only songs that are traditional or long out of copyright.
- For the tests, Mookie's stage carries the key he just played (`data-played`, `data-n`) and
  the player's keys have the class `go` while it's their turn.

## Music Memory (`memory/`)

Cards face down, find the pairs. Every card plays its sound as it turns over; the score is the
turns taken (two cards a turn).

- `decks.js`: Instruments (a picture and its name), Listen (every card a speaker: match by ear;
  a pair shows its picture once found) and Music Words (a symbol and its word, both playing
  what it means: loud, soft, high, low, long; a rest plays nothing). Easy, Medium and Hard have
  3, 6 and 10 pairs. A card's `level` is the first size it comes up in, and no two cards of one
  game share a `group`, so they always look and sound different. A sound is a list of parts,
  `{ i: instrument, n: [[seconds, midi, length, vol, rate]] }`.
- `symbols.js`: the music symbols, from the Bravura font's outlines (SIL Open Font License, the
  copy in `/assets/vendor/vexflow/`).
- Stars: three for close to perfect (pairs × 1.6 turns), two up to pairs × 2.5, otherwise one.
- For the tests, a card carries its pair (`data-pair`) only while it is face up.

## Leaderboards

A board for each Copy Cat keyboard (longest pattern) and each Music Memory deck and size
(fewest turns), each with Today (Kyle's time zone) and All time, ten each. At the end of a game
a score good enough for either list asks for three initials and an icon; nothing else is asked.

- `scores.js` (shared with the Worker) has the boards, the icons and the rules: initials are
  three letters and never one of its rude words (kept moved one letter on, so the list doesn't
  read as the words). The Worker checks every score again.
- The Worker (`scoresApi`, Live's `lb*` methods in `worker/index.js`) keeps the boards in the
  LIVE namespace's object named `scores`, so they need no new Durable Object namespace. It keeps
  no IP: a sender is Live's keyed hash, only to slow a flood (120 scores in 10 minutes, generous
  for a school on one network), plus the `SCORES_LIMIT` rate limit in `wrangler.jsonc` (60 a minute).
- Kyle removes a score, clears a board or turns them all off at `/studio/scores/`. Turned off,
  the games show no boards and ask for nothing.

## Tests

`tests/games.test.mjs`: the rules and the Worker in Node, the songs and decks, and in Chromium a
Copy Cat Marathon, a Music Memory game of each deck, that every card's picture fits its card,
and the studio tool. A new game page also goes in the feedback test's `PAGES` and the apps
test's `PARTS`.
