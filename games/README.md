# Games

Kyle's music games, served at `/games/`, K–2 first. The homepage's Games tile links here.

- `index.html`, `hub.css`, `hub.js`: the games page, a card for each game, in two sections: Musical
  (listening, notes and rhythm) and Just for Fun (word games). A new game's card goes in one of them. A game coming soon
  (Game options, below) has its card, marked Coming soon, but no way in; Conductor is only a
  card for now. Installed, the games are one app (`manifest.webmanifest`).
- `games.css`, `common.js`: what every game shares: the font and colours, buttons, the end of a
  game (`endPanel`), stars, confetti, sound (instruments from `/assets/sounds/`, through a
  limiter so a loud chord never crackles, and one Sound button that every game remembers) and
  what a game keeps on the device (`keep`: best scores and stars in localStorage, never sent).
- `scores.js`, `board.js`: the leaderboards (below).
- `options.js`, `options.json`: Kyle's game options (below).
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
- Drums (`drums.js`): Mookie plays a rhythm on his drum and the player plays it back on theirs
  (tap the drum, or the space bar; on two drums F and J or the arrows), then a beat longer. A beat
  is du or du de; Medium adds rests, Hard has two drums, low and high. The player's hits are
  judged by their rhythm from the first one, a little faster or slower than Mookie's is fine
  (`judge`). Fish, a best and leaderboards as in Marathon. The rhythm can show under Mookie
  (`symbols.js`'s `beats`), each beat lighting up as it's played.
- For the tests, Mookie's stage carries the key or drum he just played (`data-played`, `data-n`)
  and the player's keys have the class `go` while it's their turn.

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

## The word games' words (`words.js`)

Word Search, Guess the Word and Trivia share one list of words, in three kinds: Instruments,
Music Words and Songs. A word's `level` (1, 2 or 3) is the first level it comes up in; 1 is for
K–2.

- An instrument has the museum's drawing, Music Memory's sound and its family (strings,
  woodwinds, brass, or hit; piano and organ are in none, as they're both).
- A music word has a picture (an emoji, or one of Music Memory's symbols), a clue, and some a
  sound (fast, slow, loud, an echo).
- A song word is a whole word from the title of a song on Kyle's planner, with an emoji; a few
  of Copy Cat's songs also give it a tune (`tune`).
- `pickWords` never puts two words that look alike (word or picture) in one game.

## Word Search (`word-search/`)

Find every word in the letters: drag along it (either way), or tap its first and last letter.
A word found plays its sound, and its chip is crossed off.

- `grid.js`: Easy is 6×6 with 4 K–2 words, Medium 8×8 with 6, both across and down; Hard 10×10
  with 8, diagonals too. No word is inside another, each is in the grid just once, and the
  letters around them never spell one of `scores.js`'s blocked words by chance (one inside a
  real word, like BASS, is fine).
- The clock counts while the page shows. Stars by seconds a word (15 or less three, 30 or less
  two); the best time and stars stay on the device, and a time can go on its board.

## Guess the Word (`guess/`)

A word's letters are hidden and its clue says what kind it is (a song shows its title with the
word left out; a music word, its clue). Each right letter brings one more of the band into a
groove, each wrong one knocks one out, and six wrong letters stop the music. A word solved
plays the whole groove, and the next word comes. The score is the words solved in a row.

- `levels.js`: Easy is the K–2 words of six letters or fewer, with a picture; Medium and Hard
  ask their own level's words first, then the level below's, and Hard plays an instrument
  without showing it.
- `groove.js`: Kyle's Groove Lab grooves (what he last published, else `grooves.json`), each
  layer a seat in the band drawn as its instrument, joining drums first. A groove plays its 2/4
  version (else its 6/8), only if every layer plays something and it isn't hidden.
- Finish (🏁, beside the score once a word is solved) ends the game there, for the end panel and
  its leaderboard; the word on screen doesn't count.
- The computer's keys type letters; Enter or Space goes on to the next word.
- For the tests, each letter's slot carries its letter (`data-letter`).

## Cat on a Wire (`cat-on-a-wire/`)

Mookie runs along telephone wires that are a staff, and the birds are notes (owls in the bass
clef). Tap a bird's letter and he goes to its line or space, and catches it as it comes by. On a
line he runs along the wire; in a space he rides a flying carpet. The score is the birds caught.

- A round: random notes from the level's set, each one caught a little faster than the last,
  while right answers fill a meter and mistakes empty it. When it's full a tune comes on at a
  steady beat, the birds spaced in its rhythm, so catching them plays it. Then applause, a fish
  back, and random notes again in the next place. A bird missed costs a fish (three to begin
  with), except in a tune. Only the letters a section uses have buttons, and a bird where he
  already is needs none. A ring round the next bird runs down, then the letters glow.
- Levels: Easy starts on three notes and adds two after each of its first two tunes, Medium is
  the whole staff, Hard adds a ledger line each way, and Super Hard is the grand staff. Each clef
  and level has its own best and leaderboard.
- The lesson: a device's first game starts with three birds that wait to be answered (a line, a
  space, the line again), with Mookie's paw on the letter to tap. It costs and scores nothing. The
  ? on the menu gives it again, and Skip goes straight to the game.
- `notes.js`: the staves, the levels, the tunes, the lesson's birds and the chords. Pure: the
  options and the leaderboards read it. To add a tune: its notes as `step:beats` (0 is do), a
  chord for each beat of the band, and only one that's traditional or long out of copyright. It
  comes up wherever it fits a section's notes with no sharps or flats (`fits`).
- `cat-on-a-wire.js` is the game. Everything is on one canvas (`draw.js`'s helpers): `staff.js`
  the wires and clefs, `cast.js` Mookie and the birds, `places.js` the city, farm, seaside and
  snow, each painted once as strips that slide by at their own speeds.
- `band.js` plays each place's groove under the random notes, fuller as the meter fills, and the
  tune's backing. `sound.js` is the game's own sound desk, on the site's recorded instruments and
  Musician Maker's `fx/` (`soundThrough` in `common.js` sends the shared sounds through it too).
- For the tests, the page says what's going on (`data-screen` and `data-phase` on the body) and
  the stage which letter is wanted next (`data-next`).

## Fish Finder (`fish-finder/`)

Mookie's submarine sings a note, and a fish he can't see sings one back: is it Higher or Lower? The
sub goes that way, humming from one note to the other, and there's the fish, or an old boot. No
staff: just high and low. The score is the fish caught.

- A fish caught is where the sub is, so its note is the next one to compare with. Eight are a school:
  they sing the tune they were caught in, then it's on to the next place (reef, kelp, shipwreck, the
  deep, and round again).
- It gets harder for as long as he lasts: the notes closer together, and less time to answer (the
  ring round the ?, which stops while the notes play). A wrong answer or running out of time costs a
  bubble of air (three to begin with). The first four songs give one back, and after that none do.
- Nothing on the screen gives the answer away: the ? is always straight ahead, and while the notes
  are being compared the band is only muffled drums, with no notes of its own.
- Now and then a golden seahorse has to be found three times: worth three, and it costs nothing if it
  gets away. My Fish, on the menu, is every kind of creature the player has ever caught, kept on the device.
- The lesson: a device's first game starts with two fish that wait and cost nothing. The ? on the
  menu gives it again.
- `levels.js`: the notes, how far apart, and how long to answer. Pure: the options read it.
- `fish-finder.js` is the game, on Cat on a Wire's canvas helpers and sound desk (`draw.js`,
  `sound.js`: a change there reaches both games). `cast.js` draws the sub and the creatures, `sea.js`
  the places, and `music.js` plays each place's band and the sounds of the sea.
- For the tests, `data-phase` is on the body and the stage says which way is right (`data-next`).

## Trivia (`trivia/`)

Mookie asks a round of questions: Easy six, Medium seven, Hard eight. A question missed shows
the right answer and comes back at the end until it's right. Stars for the ones right the first
time (all three, all but one or two two), the best kept on the device. No leaderboard.

- `questions.js` makes each round fresh from the word list, never the same kind twice in a row:
  which instrument is this (by ear; on Easy the others sound nothing like it), which of two is
  faster, louder, higher or longer, how many beats, which rhythm (du, du de, and rests past
  Easy, drawn by `symbols.js`'s `beats`), which song has a rooster in it, which one has strings
  (do you blow, do you hit), which symbol means loud, which word means very fast.

## Name That Tune (`name-that-tune/`)

Coming soon, until Kyle switches it on in Game options. Mookie plays the start of a song and the
player picks which one it is, by its picture and name; a wrong pick, and he plays more of it. A
round asks each song once (Game options: how many, for each level). Stars for the ones named the
first time, the best kept on the device. No leaderboard.

- `tunes.js`: the songs are Copy Cat's (each opening with its first phrase) and the ones Kyle adds
  in the studio. Easy has three to choose from, Medium four, Hard four and only the first four
  notes to begin with. A song is `{ id, name, pic, on, bpm, open, notes }`: `notes` as
  `[midi, beats]` (midi 0 a rest), `open` how many of them Mookie plays first. `clean` checks
  what the studio publishes (the Worker uses it too).
- `/studio/tunes/` (Name That Tune, in the studio's Games section): Add from MusicXML (`.musicxml`,
  `.xml` or `.mxl`; `melody.js` takes the first part's top line, and its first two bars as the
  opening) or from Notation Station, then its name, a picture, how much of it opens and how fast, ▶ to hear the opening,
  and Copy Cat's songs on or off. A draft stays on that device until "Publish to site" puts it on
  `/api/live/tunes.json`; `tunes.json` is the repo's copy (`tools/pull_live.py`). Try opens the
  game with the draft, even while it's coming soon. Only songs that are traditional or out of
  copyright: the site is public.
- Fewer than two songs on, and its page goes back to the games page.
- For the tests, Mookie's stage carries the note just played (`data-played`, `data-n`) and has
  the class `playing` while he plays.

## Leaderboards

A board for each Copy Cat keyboard (longest pattern) and drum level, each Music Memory deck and size (fewest
turns), each Word Search kind and size (fastest, shown as m:ss by `scoreText`), each Guess
the Word level (most words) each Cat on a Wire clef and level (most birds)
and each Fish Finder level (most fish), each with Today (Kyle's time zone) and All time, ten each. At the
end of a game a score good enough for either list asks for three initials and an icon; nothing
else is asked.

- `scores.js` (shared with the Worker) has the boards, the icons and the rules: initials are
  three letters and never one of its rude words. Its words (three letters for initials, longer
  ones for Word Search's letters too, `blocked`) are kept moved one letter on, so the list
  doesn't read as the words. The Worker checks every score again.
- The Worker (`scoresApi`, Live's `lb*` methods in `worker/index.js`) keeps the boards in the
  LIVE namespace's object named `scores`, so they need no new Durable Object namespace. It keeps
  no IP: a sender is Live's keyed hash, only to slow a flood (120 scores in 10 minutes, generous
  for a school on one network), plus the `SCORES_LIMIT` rate limit in `wrangler.jsonc` (60 a minute).
- Kyle removes a score, clears a board or turns them all off at `/studio/scores/`. Turned off,
  the games show no boards and ask for nothing. A game's own boards go off with Game options
  (below): the Worker keeps that game's list (`lbgames`) and shows and takes none of its scores.

- `high-scores/`: every game's boards on one page, linked from the games page: the top score of each,
  Today or All time, and a tap opens the whole list. It reads them all at once (`/api/scores/all`),
  and takes its games and rows from `BOARDS` (a name like "Drums, Easy" is the Easy of the Drums row).
  A new game's colour goes in `COLORS` in `high-scores.js`.
- Kyle's own scores go in as MRW with the piano and show as Mr. Washburn, with a face from
  `lesson/faces/` that's happier the higher he is (`shownAs` in `scores.js`). Only his: the Worker
  marks a score `kyle` when it comes with his studio sign-in (`kyleCookie`), and counts the ones from
  before it checked (`KYLE_SINCE`). Anyone else's MRW and piano show as just that.

## Game options

Kyle sets each game On, Coming soon (its card on the games page, no way in) or Off, and tunes it,
at `/studio/game-options/`, in the studio's Games section. "Publish to site" puts the options on `/api/live/game-options.json` (`liveApi` in
`worker/index.js`, checked there by `clean`); until then, and if the site can't be reached, the
games use `options.json`, the repo's copy (`tools/pull_live.py` brings it up to date).

- `options.js` (shared with the Worker and the studio) says what each game has, in `GAMES`:
  - Copy Cat: its keyboards, Marathon, Songs and Drums, which songs, which drum levels, fish
    (1 to 5), Mookie's speed, which keyboards light up the player's keys, which drum levels show
    the rhythm, leaderboards.
  - Music Memory: its decks and sizes, leaderboards.
  - Word Search: its kinds of word and sizes, which sizes have words on the diagonals, leaderboards.
  - Guess the Word: its levels and kinds of word, tries (3 to 10), leaderboards.
  - Cat on a Wire: its levels, clefs, places and tunes, fish (1 to 5), how fast Mookie runs,
    leaderboards.
  - Fish Finder: its levels, bubbles of air (1 to 5), how fast the fish swim off, leaderboards.
  - Trivia: its levels and kinds of question, and questions in a round for each level (3 to 12).
  - Name That Tune (coming soon to begin with, `soon`): its levels, songs in a round (3 to 12).
  - Conductor (`ready: false`): only Coming soon or Off, until it's made.

  `complete` fills in anything missing or not right with the default (the games as they were
  before options), and a choice always keeps at least one thing on. A new game goes in `GAMES`,
  and `options.json` is written again from `complete()` (the tests check it). Until Kyle
  publishes again, the site's options don't have it: it plays by the defaults, and the nightly
  backup keeps the repo's (`keep_new_games` in `tools/pull_live.py`).
- A game reads its own with `options(id)` (`common.js`) before it starts: off or coming soon,
  its page goes back to the games page (`playable`). The games page shows its list once it knows which games are on.
- Try, by each game in the studio, opens the game with `?try` and the options on the studio's
  page (kept in localStorage, `TRY`), the game on even if it's off or coming soon on the site. A game tried
  sends no scores.

## Tests

`tests/games.test.mjs`: the rules and the Worker in Node, the songs and decks, Copy Cat's drum
rhythms and how they're judged, the word list, Word Search's grids, Guess the Word's words and
band, Cat on a Wire's notes and tunes, Fish Finder's notes and time, Trivia's questions, Name That Tune's songs and rounds, and the game options and Name That
Tune's songs (published through the Worker with a sign-in); and in Chromium a Copy Cat Marathon
and a game of Drums, a Music Memory game of each deck, that every card's picture fits its card, a
game of Word Search, Guess the Word, Cat on a Wire (its lesson too), Fish Finder (its lesson and running out of time too), Trivia and Name That Tune,
that the word games, Cat on a Wire and Fish Finder fit a phone, a tablet and a phone on its side, the games playing by the options, coming soon, and the studio's
Game options, Leaderboards and Name That Tune tools. A new game page also goes in the feedback test's
`PAGES`, the apps test's `PARTS` and the prelaunch test's `SHUT`.
