# Musician Maker

Music literacy for learners 9 and up, following John Feierabend's Conversational Solfège.
Press play and it never stops: a stream of quick, silly micro-games on one groove that
speeds up as you go. The stream engine design doc in the Musician Maker project explains why
it works this way; this file says where things are.

**Status: first playable loop: Unit 1 (du, du-de in 2/4), then Unit 4's do re mi in the same runs.**
Not linked from the site.
Served at `/musician-maker/`; try it with any static server from the repo root.

## A run

- **Lap:** three sets of 4 micro-games (3 in Mookie mode) at 92, 108 and 126 bpm, each
  followed by an 8-beat breather, then a boss (The Big Cheese, The Big Fluff, The Mane Event, The Belly, The Big Stink, Saturday Night Fur, The Bed Hog, The Heckler, Big Tom or The Prank Caller, by turns, from the run's games) and an intermission where the
  learner can stop. The next lap starts back at 92. A rung is held when the learner is
  struggling.
- **One path (`path.js`):** there's no separate melodic mode. Every learner starts on Unit 1
  (rhythm); once its ear steps (1 to 5) are mastered, Unit 4 (do, re, mi, tonal) opens and joins
  the same runs (the workshop's Path sets when). From then on each set of a lap focuses on one
  open unit in turn (70% of its games from it: new steps, weak spots), and the rest come from the
  other units, mostly review, so a run moves between rhythm and melody game by game on the same
  groove and keeps coming back to what's been learned. Each unit keeps its own progress (Unit 1
  in the save's top level, do re mi in `st.mel`), steps 1 to 8 for do re mi (`MAX_TONAL_STEP`,
  no reading on the staff yet). A do re mi game is one the game plays tonal (Bedtime, Supper
  Time, Dancing Time, Talent Show, Night Calls, Phone Call); each note of a call is one beat, sung in the groove's key (do from A3 to
  G#4, `doOf`). Its tasks are Sing It (into the mic, graded by pitch) and Play It on the game's
  tuned instrument (a harp, gong bowls, a xylophone, a toy piano or a phone's keys): a key per note, low to high, in the
  note's colour (do red, re orange, mi yellow), with its syllable on it from step 2.
- **Micro-game:** cue (4 beats) · call (4) · the learner's turn (4; Note It 8) · payoff (4;
  Writing Create 8, to play the pattern back). Every part is whole bars, and the groove loop restarts
  at bar 1 on each call, so a game never lands mid-loop. Each game rolls a step and a task:
  the step sets the patterns and what the call is (the stimulus), the task sets how the
  learner answers. Syllables on screen carry iconic notation: a stem over each note, a beam
  over each du-de. A miss shows the answer as the step can: on "bum" at Rote, syllables on
  the other ear steps, notes and syllables from Reading on.
- **A clear call:** from the call to the end of the learner's turn, the groove drops to its
  pulse and every other sound (scene, gags, effects, on the `fxBus`) goes nearly silent
  (`snd.clear`), so only the pattern to copy stands out. Each boss round ends with a 4-beat
  payoff, so its hit or miss never lands on the next call.
- **Set and lap screens:** a set's breather shows its XP counting up, chips (🔥 in a row,
  🎯 no misses, ⬆️ level, 🆕 step), and each step played in the set as a bar: its strength
  before, and what the set added growing in (a ★ when mastered), with Mookie dancing on the
  beat. The lap screen has tiles (XP, best in a row, level), the boss's result, the lap's
  steps the same way, and the next step.
- **Du It at step 2 (CS Rote):** while the call plays, a 👆 taps the tile for each syllable
  in time. Not at 3 and 4, where hearing which is which is the skill.
- **Band seats:** either side of the bouncing ball, one seat per layer (bass, drums, horns,
  keys). Each lights up when its layer joins at a combo tier and bobs on the beat.
- **Tasks** (`tasks.js`, Kyle's writeup cell by cell): Speak/Sing It (steps 1–8, said or sung
  into the mic, mic only; ×1.5 XP), Tap It (the game's object, big, tapped right on), Play It
  (the game's instrument), Du It (two tiles, du and du-de, tapped in rhythm: a du-de is two
  taps on its tile; steps 2–8) and Note It (♩ and ♫ tiles out of rhythm within 8 beats, steps
  9–12; ×1.5 XP without the notes to look at). At the create steps (5, 12) the answer is the
  learner's own pattern; the same one again soon earns less. Do re mi has two of its own
  (`kind: 'tonal'`): Sing It (steps 1–8, mic only; ×1.5 XP) and Play It on the tuned
  instrument (steps 1–8). A task's intro can be skipped straight to Let's play.
- **Mic:** the first Play of a visit opens a mic screen (test it, help when the browser blocks
  it). "Play without the mic" plays the visit with no Speak/Sing It (do re mi: Play It only).
- **Combo:** 3, 6, 10 and 15 in a row add bass, drums, horns and the full band to the groove
  and multiply XP ×2 to ×5. A miss resets it (Mookie mode: drops one tier). XP is never lost.
- **XP:** 10 a right answer, +5 for perfect timing, × tempo (1, 1.5, 2), × 1.5 by mic,
  × the task's own (above), × combo. +50 for a set with no misses, +100 for beating the boss, +50 for the first run of
  the day. No game over, no leaderboards, no streak that can break.
- **Music notes (♪) and the avatar:** runs also pay music notes, a gold note coin: 1 every 3
  right answers, +1 for a set with no misses, +3 for beating the boss (+1 when he gets away), +2
  for the first run of the day (`EARN` in `shop.js`, which the shop editor can change; a full lap
  pays about 10 at most). They're spent in the closet (title screen: the avatar beside Mookie, or
  the note count) on the learner's own avatar: one of 21 animals (cat to dragon, each drawn
  around one shared body and head, so every item fits all of them), its color ("natural" is the
  animal's own), a pattern, face, hat, glasses, something round its neck, shoes, an instrument
  to hold and a background. The closet has three rooms (👕 Closet, 📖 Collection, 💿 Record shop)
  and four groups (Me, Wear, Play, Stage); only the items scroll, so the avatar stays in view.
  Every item is a picture of it alone, owned first; a tap tries it on and the avatar reacts (a
  hat makes it happy, shoes make it dance, an instrument makes it play), ✓ buys it, and short of
  notes a bar shows how far there is to go and 🎯 makes it the goal (`st.goal`), shown on the
  title and filling on the lap screen as the run's notes count into the wallet. Three outfits
  (`st.outfits`) keep looks; 🎲 shuffles what the learner has.
- **Prizes:** some items are won, not bought: each boss's trophy the first time it's beaten (The
  Big Cheese gives a cheese hat, The Bed Hog a nightcap, Saturday Night Fur the disco floor, Big
  Tom his spiked collar, The Prank Caller his disguise glasses...,
  `st.bosses`), and an item for mastering certain steps (Unit 1 step 5: a beret; do re mi step 8:
  a gold note) or reaching a level. A prize waits in the closet behind its badge (🧀, ★5) and says
  how to win it; once won it's announced on the next set or lap screen (🎁 New in your closet!),
  sparkles ✨ in the closet until it's tried on (`st.fresh`), and is the learner's for good. A
  prize with a price too goes on sale once won. The 📖 Collection book shows every item by slot,
  what the learner has in color and the rest as shadows, with a count, and a tap goes to it.
- **The avatar in a run:** it stands with the band below the stage and bounces on the beat,
  cheers on a hit, droops on a miss, plays what it holds once the band joins (combo 6 and up),
  and dances with Mookie after a boss is beaten. Moods and moves are in `avatar.js` and
  `avatar.css` (idle, happy, cheer, sad, wow, sing, play, dance, sleep: body, head, ears, tail,
  arms, legs, eyes and mouth each move).
- **What it holds** (`HOLDS` in `wardrobe.js`) is held as a player holds it, the arms posed
  shoulder, elbow, paw on the thing (the right paw strums, conducts and strikes; the left holds
  the triangle, cowbell and guiro), and played its own way (`data-hold` in `avatar.css`): sticks
  come down on a snare that pops up, mallets on the bars, a pick over the sound hole. The other
  moods keep the grip (the trumpet stays at the mouth, the maracas droop when it's sad).
- **The shop editor** (`/studio/shop/`, private): every item's name, price, order, whether it's
  in the shop and how a prize is won, and what runs pay. "Publish to site" puts it in the game
  right away (`/api/live/shop.json`, ahead of `shop.json`). Nothing a learner has is taken away:
  `st.owned` keeps every item they've bought or worn, even one that's since hidden or dearer.
- **Grooves** are bought in the Record shop: the first groove is free, every other costs the
  shop's groove price (60 notes) unless Groove Lab gives it its own (`price` in `grooves.json`);
  a groove Groove Lab takes out of the shop (`hidden`) stays with anyone who bought it. A tap
  plays two bars of it. The title's Groove button and Mix only use grooves the learner has.

## Files

- `main.js`: title (Play), My progress (Steps: the map; Tasks: each task's steps, with a practice
  round and the intro again for each one met), the run (laps, games, breathers, boss,
  intermission), scoring.
- `director.js`: picks every next game's step (60% newest step, 25% weak steps, 15% review),
  then a task the step uses (Speak/Sing It twice as often, weak ones more), a stimulus from
  that task's cell, and a pattern. Tracks strength per step, task at a step, pattern and
  pattern feature, re-queues misses (same task and pattern, a fresh stimulus), keeps success
  near 80%, and decides mastery (strength 80+, 10+ items, 3 right at 108+). Do re mi has a
  director of its own (`makeDirector(st, 'tonal')`), with its progress in `st.mel` and
  note-to-note features (do to re, mi to do, starting on re).
- `path.js`: the units in curriculum order (`UNITS`), when each opens, and which unit each next
  game comes from (a set's focus unit, or review from the others); each unit's director picks
  the step and task.
- `tasks.js`: the tasks (five for rhythm, Sing It and Play It for do re mi): which steps each is used at and what the learner hears or sees
  there, cue words, XP, the what-to-do line (`howTo`) and an intro's default lines.
- `turn.js`: one turn of a task: its controls (a pad, the du/de tiles, or the note tiles and
  slots), what the learner did, and the grade. The run and the intros both use it. Tonal
  turns: Play It's tuned keys (or the keys 1 to 7, or A S D F G H J) say higher or lower on a
  wrong note. Sing It finds the notes (the mic's onsets, or where the pitch moves when they
  run together), the pitch of each, and grades the tune by its shape from its first note: any
  key, any octave, within 1.3 semitones. A made-up tune is read against the run's do.
- `steps.js`: the 12 steps (names, familiar/unfamiliar set), Unit 1's patterns, and Unit 4's
  do re mi patterns (`MTONES`, `MALL`),
  from `/assets/patterns/patterns.js`. Kyle's familiar marks from the recorder
  (`/assets/patterns/units.json`) replace the built-in set once published.
- `games.js`: the micro-games. A game is a scene and a gesture; it never knows the step or the
  task. Each has a kit (`KITS`): the object Tap It taps and the instrument Play It plays.
  Mouse Catcher, Supper Time, Brushing Time, Petting Time, Litterbox, Dancing Time, Bedtime, Talent Show, Night Calls and Phone Call are in their own files. A game with a `bossName` can host
  the boss; `main.js` takes turns between them by lap. `MODES` says which kinds of pattern each
  game plays (rhythm, tonal or both) and `TUNES` its tuned instrument for do re mi (Supper Time:
  gong bowls, Dancing Time and Talent Show: xylophone, Bedtime: harp, Night Calls: toy piano, Phone Call: the phone's keys). A tonal call reaches the scene as
  `onCall(i, syl, { tone, up })`, `up` from 0 (lowest note) to 1 (highest).
- `sound.js`: the groove, calls, cue words, effects. Uses Kyle's recordings where they're on
  the site (takes on "bum" and in syllables, cue words, groove loops per layer and tempo) and
  the site's sampled instruments for anything missing. Busses: the call on `master`, the
  groove on its own, everything else on `fxBus`, which `clear(from, to)` turns down. Tonal
  calls (`callTonal`) use Kyle's sung takes moved to the run's key, or a synthesized voice until
  there are some, and the tuned instruments (`TUNED`: harp, xylophone, marimba, piano, and a
  synthesized gong bowl and touch-tone beep). `croon()` is a cat singing a note (Night Calls' alley cats), on `fxBus`.
- `cues.js`: the cue words Kyle records at `/studio/record/` (Cue words).
- `instruments.js`: the big drawn instruments Play It is played right on (bongos, a bell,
  maracas, a guiro, a drum, picked from the kit's sound or its `look`), and Speak/Sing It's big mic,
  which glows with the voice. Each tap strikes the other side or hand.
- `tune.js`: the tuned instruments of do re mi's Play It: one key per note of the unit, low
  on the left, in the note's colour. Looks: a harp (strings shorter as they go up), gong bowls
  (smaller), a xylophone (shorter bars) and a toy piano (a black key between whole steps, for
  show) and a phone's keypad (numbered push buttons in a phone's face, for Phone Call).
- `narration.js`: the words behind every 🔊 button (the intros, the mic screen), which Kyle
  records at `/studio/record/` (Narration: free length, one take each). They publish with the
  cues as `line/<id>`; `sound.js` `narrate()` plays Kyle's take, or the device's voice until
  there is one.
- `grooves.json`: the grooves, made in the studio's Groove Lab (`/studio/groove/`, added with
  `tools/add_grooves.py`). The game plays what the Lab last published (`/api/live/grooves.json`)
  ahead of this file. Notes on a 16th-note grid in six layers, so they play at any tempo. A groove can have a
  2/4 and a 6/8 version on the same instruments and chords; `snd.setGrooveMeter` switches
  between them mid-loop (for review items from a unit in the other meter);
  `sound.js` plays them with the same code as the Lab. The title's Groove button picks one, or
  Mix: a different groove each lap, from the grooves in the unit's meter.
- `options.js`, `games.json`: game options from the studio's Musician Maker game workshop
  (`/studio/games/`): per game, whether it's in the stream, whether it hosts the boss, which win
  and fail gags can come up, its tap sound (Tap It), its instrument's sound (Play It) and, for a
  game that plays do re mi, its tuned instrument. The workshop keeps drafts on Kyle's device;
  "Publish to site" puts them in the game straight away (`/api/live/games.json`, played ahead of
  this file); "Download" saves `games.json`, which `tools/add_games.py` checks and puts here.
  Learners get `games.json`; a workshop test run (`?test=<game id>`, plus `step`, `task`, `tempo`,
  `start=boss`, `pace=mookie`, `groove`, `mode=tonal`) plays only that game, with the drafts, and saves nothing.
- `gags.js`: picks a game's win and fail gags from the ones that are on. Each game lists its gags
  with names (`gags`), and `win(gag)` / `fail(gag)` can force one (the workshop's Try it).
- `intro.js`: task intros. The first time a task comes up at a step (`say-1`, `du-2`, …), the
  stream stops for a pop-up built for kids who don't read well yet: a picture strip (👂 listen
  and/or 👀 look ➜ the thing they do ➜ copy it or make your own), the lines with a 🔊 button that
  reads them aloud (Kyle's narration, or the device's voice until it's recorded), Kyle's recorded message when there is one (audio or
  video in `intros/`), and the turn itself. It plays a demo first: a 👆 hand taps the right
  tiles or the object in time (or the mic shows the syllables), then "Your turn!" and a slow
  practice try with no score; ▶ Watch shows it again. "Let's play"
  counts back in to that game. Written intros go in `INTROS`; any without one uses the lines
  from `tasks.js`. Seen ones are kept in `st.intro`; My progress replays them and their practice
  rounds. The workshop previews each one (`?intro=<task>-<step>&game=<id>`), and a test run can
  show them all again (`intros=all`). The boss only uses tasks whose intro has been seen.
- `markup.js`: Markup mode for Kyle (on in Test mode, in a workshop test run, or with
  `?markup`). The ✏️ button bottom left freezes the screen (sound paused), takes numbered notes
  and drawing, and saves each with a screen picture (screen capture, allowed once a visit),
  the screen's words and what's under each note. 🗂️ lists them; Download saves one JSON file to
  hand to Claude. Kept on the device (IndexedDB) until cleared.
- `speech.js`: the call in syllables, built up in one speech bubble a syllable at a time and left
  up a moment so the whole pattern shows. Every game's singer uses it.
- `clock.js`: the beat clock everything is scheduled on.
- `mic.js`, `mic-worklet.js`: syllable onsets from the mic, and its pitch for Sing It (a YIN
  pitch tracker), found on the audio thread, analysed live and never kept. Only counted on the learner's turn; a tap and a syllable together count once.
- `transitions.js`: the transitions between games (cover on the beat, swap the scene, uncover).
  Test mode → Transitions lab plays each one and picks which the stream uses.
- Beat cues: a bouncing ball lands on each beat's dot, the HUD pulse lights beat 1 or 2 of the
  2/4 bar, the stage thumps on beat 1 (glowing in the combo's colour), and each game's
  characters move on the beat (`onBeat` in `games.js`).
- `effects.js`: feedback effects. Taps ripple and leave a tick on the beat lane, coloured by
  timing (on time, early or late); right answers burst confetti (stars when perfect) and fly
  the XP to the counter; misses wobble the stage; combo tiers send a shockwave and the band in.
- `scene-mouse.js`: Mouse Catcher in full (Mookie sits right beside the hole, so his reach stays short): the room (pendulum clock on the beat, WANTED poster,
  window, mouse hole), rigged Mookie's rubber-hose swipes, the win and miss gags, close-up
  cutaways, a party that grows with the combo, and The Big Cheese for the boss. Win and fail
  gags are picked at random (never the same twice running). Real photo props join in: the
  Critic (a googly-eyed Roman bust who sings along and tuts), a hopping frog flask, a teacup
  trap, a jousting helmet, a bronze decoy mouse, and for the boss a bell drop and a trophy.
  The room takes turns in five looks (`THEMES`: parlor, castle, pirate ship, groovy 70s, space
  station), with the poster's words to match; styles in `scenes.css` under `[data-theme]`.
- `signs.js`: `fitSigns(root)` shrinks any SVG `<text data-fit="<width>">` that's too wide for
  its sign, once fonts load. Every sign, menu and poster with words uses it.
- `scene-supper.js`: Supper Time in full (styles in `scene-supper.css`): a kitchen (lamp that
  swings on the beat, rattling pot, menu board, checkerboard floor) in one of five looks that
  take turns game by game (`THEMES`: sunset diner, French bistro, 1950s atomic, farmhouse,
  space diner; wallpaper, tiles, counter, lamp, window sky and menu change together through
  CSS variables under `[data-theme]`). The counter stands against the back wall in the middle, behind the cats. Mookie
  asleep in his basket with a snot bubble, and his supper in a 200-year-old Japanese gong bowl
  with its beater. Chef Bastet (an Egyptian bronze cat in a chef's hat, googly eyes) sings the
  call; Bindi and Rusty tiptoe in from the left one step per note. Each tap rings
  the bowl: the thieves freeze, Mookie stirs, the bubble shrinks. Wins: Mookie rockets to his
  bowl, a royal Sevres tureen lands with a fanfare, a porcelain hen tureen squawks the thieves
  away, a bronze lobster pinches Rusty. Misses: the masked heist, Bindi's yowl, Rusty flops on
  the bowl, the stone-fish swap. The boss is Rusty, The Big Fluff, on a silver tureen: each hit
  blows his fur up, the last blasts him off. In do re mi games each note of the call drops a stack
  of crates as high as the note and the thieves climb them, so the stairs are the tune.
- `scene-brush.js`: Brushing Time (styles in `scene-brush.css`): Salon Mookie, a grooming salon
  (barber pole that turns a stripe a beat, a mirror whose bulbs chase with the band, a price
  list, tiles) in one of five looks that take turns (`THEMES`: pink salon, barber shop, day spa,
  80s neon, Paris; colors are CSS variables under `[data-theme]`, and each has its own price list). Mookie sits on the barber stool in his fluffiest coat; a gloved hand on a
  very long sleeve holds the brush. The Head Stylist (Amenhotep III's granite head, googly
  eyes) sings the call, and a tuft of Mookie's fur sproings out on each note. Each tap is a
  brush stroke: a tuft lies flat and a clump flies onto the hair pile. Wins: sleek and slicked
  back, slides off the stool like soap, a bronze lion aquamanile spritzes him to a shine, the
  hair pile walks off as a second Mookie. Misses: one hair and a gnarled coat, a porcelain hen
  nests in the knots and lays an ancient egg, static turns him into a dandelion, the brush
  gets stuck and stays as a hat. The boss is Rusty, The Mane Event, fluffed to twice his size:
  each hit brushes out an armful, the last takes his whole coat off and he's tiny underneath.
- `scene-pet.js`: Petting Time (styles in `scene-pet.css`), rhythm only: Mookie loafs on a seat
  and a hand on a very long arm pets him once per tap (he squishes, a heart fills, the
  purr-o-meter climbs). The Pug (a Meissen porcelain pug's head from c. 1750, googly eyes, a
  ventriloquist's jaw) barks the call, and each note hangs an empty heart over Mookie's head.
  The hand changes every game (`HANDS`: cartoon glove, knight's gauntlet, oven mitt, a golden
  reliquary hand from c. 1190, robot claw, foam finger) and so does the place (`THEMES`:
  grandma's armchair on William Morris wallpaper, inside a 1772 painting, a cat cafe, the
  Moon, a rowing boat under Hokusai's Great Wave; the pictures are in `bg/`). Wins: hearts and
  a pat for the Pug, melts into a puddle, his purr motor starts and he rides off, long cat,
  makes biscuits, a propeller beanie. Misses are cheerful bites: a love bite and a bandage,
  the belly trap, slurps the whole arm, the hand comes back as bones, suddenly a cactus. At
  big combos a Han dynasty dog howls along and it rains hearts. The boss is Rusty, The Belly,
  upside down beside a DO NOT PET sign: each hit is a belly rub that sets his legs going, the
  last one and he pedals away.
- `scene-litter.js`: Litterbox (styles in `scene-litter.css`), rhythm only, seen from straight
  above. The sand is a heightfield on a canvas: it piles, slumps and keeps every mark, and the
  marks carry over, fading, into the next game. The Stink (green gas, a too-human face) sings
  the call from the corner, and each note burps a stinklet out of the sand where it falls in
  time (a du-de is two small ones close together), so the row is the notation. Each tap is a
  scratch of Mookie's paw (on a long arm from below the screen) that buries the next one, as
  well as the tap's timing deserves: on time a neat mound, close a lopsided one it peeks out
  of, way off sand on the screen's glass and it stays out. Taps outside the turn bury nothing.
  The scene gets the timing from `onTap(fb)` (`turn.js` passes it). Worlds take turns
  (`WORLDS`: zen garden, Sahara, a slice of cake, deep sea floor, glitter disco). Wins: his face
  rises over the rim like a moon, a sphinx with his face, the Stink in a jar, a raked smiley,
  the zoomies. Misses, the room gets stinky: a zoom out to a green planet, the houseplant
  faints, the screen peels off, a fly in a tuxedo conducts the stinklets, Mookie strolls off.
  Combo: the box floats, stinklets in shades, disco sand, Bindi and Rusty peer in like gods. The
  boss is The Big Stink, with four arms: each hit buries one, and at the end Mookie sits on it.
- `scene-dance.js`: Dancing Time (styles in `scene-dance.css`), rhythm and do re mi: Mookie on a
  light-up dance floor under a mirror ball (drawn facet by facet on a canvas, throwing specks of
  light round the room). Grammy, a gramophone with googly eyes, sings the call, and each note
  sets a dotted paw print in a row of four counts at Mookie's feet (a du-de is two prints in one
  count), so the row is the notation. Each tap is a dance step that fills its print as well as
  its timing deserves: gold on time, silver close, and way off a red print where it fell. The
  scene gets the timing from `onTap(fb)`. Judge Hoot, a barn owl at a desk, holds up the score.
  Rooms take turns (`THEMES`: disco, a theatre stage, the Moon, a coral reef, the Arctic under
  the northern lights), each with its own crowd (cats, aliens, fish, penguins). Combo: light
  beams, then fog and a flamingo strutting past, then lasers and light sticks, then shades and
  confetti. Wins: he dances the learner's own steps back, the moonwalk, a headspin, a kick line
  of Mookies, a tango with the flamingo, a stage dive and crowd surf. Misses, he goes to sleep:
  a yawn and a nightcap, the record runs down and so does he, he sleepwalks off the stage, the
  curtain comes down (his tail sticks out), he dreams he can dance. The boss is Saturday Night
  Fur, Rusty in a white disco suit: a dance-off where each hit sends a piece of the suit
  flying, and at the end the mirror ball comes down on him. In do re mi games the diagram has a
  row per note, low at the front, and each print lands on its note's row (red on the wrong one).
- `scene-bed.js`: Bedtime (styles in `scene-bed.css`), do re mi only: the learner's avatar sits
  up in bed and calls Mookie to bed with a tune. Nanny Hoo (a German stoneware owl jug from
  1540, googly eyes, her lid lifting on every note) sings the call from the nightstand, and
  each note lights a star over the bed as high as the note, so the stars are the tune. Each
  note the learner sings or plays fills a star (gold on time, silver close, red way off) and
  Mookie comes a step closer from the dark hall: his eyes, his head round the door, all of him.
  Bedrooms take turns (`THEMES`: a kid's room, a castle, a camping tent, a spaceship bunk, a
  treehouse). Wins: he hops up and snuggles, makes biscuits, curls up on the learner's head, brings
  a sock first, or Bindi and Rusty pile on too. Misses: the camera zooms in on the doorway and
  he doesn't come: crickets, a dust bunny, two eyes that close, his tail flicks away, he's
  asleep in the laundry basket, or Rusty comes instead. The boss is Rusty, The Bed Hog, sprawled
  across the bed: each hit is a lullaby that makes him droop and snore, a miss and he sits up
  wide awake, and at the end he rolls off onto the dog bed and Mookie takes his spot.
- `scene-talent.js`: Talent Show (styles in `scene-talent.css`), rhythm and do re mi: Mookie on
  stage in a spotlight, with the backs of the crowd's heads along the bottom. Mr. Toby (a Toby
  jug from about 1780, googly eyes) hosts from his pedestal and sings the call into a little
  mic, tipping his hat on every note (bald underneath). A marquee light board over the stage
  puts up a bulb per note in its count (a du-de is two in one count; in do re mi games each
  bulb sits as high as its note, in its colour), and each of the learner's notes lights one:
  gold on time, silver close, red way off. The act follows the task (`act()` switches it
  between boss rounds): Speak or Sing It at the mic, Play It in do re mi on a rainbow
  xylophone, everything else on the drum (with a cymbal for show). Places take turns
  (`THEMES`: a comedy club, an opera house, a school gym, a county-fair barn, the Moon), each
  with its own crowd (cats and bears, top hats and tiaras, party hats, farm animals, aliens and
  robots). Combo: they bob, clap, hold up phones and a MOOKIE sign, the lights sweep, then pyro
  and a rainbow board. Wins: a standing ovation and roses, an encore solo that brings the house
  down, the trophy that's too heavy, Bindi and Rusty swoon in the front row, fireworks in his
  shape, the curtain comes down and up again on a cape and crown. Misses are boos and
  tomatoes: a hail of them, the hook, one on the screen and a windscreen wiper, slapped with a
  herring, Mr. Toby pulls the trapdoor (ba-dum-tss), lights out and crickets. The boss is Rusty,
  The Heckler, in a theatre box with a crate of tomatoes: hearts over the box fill as he's won
  over, a miss and he throws one, and at the end he tips the crate onto himself (or, if he
  wins, buries Mookie in it).
- `scene-night.js`: Night Calls (styles in `scene-night.css`), do re mi only: Mookie on the back
  fence under a big full moon (NASA's) sings to the alley cats, or plays them a toy piano for
  Play It. Auntie Patina (a bronze cat from Egypt, 664 to 30 BCE, googly eyes) sings the call
  from the chimney across the alley, and each note lights a window as high as the note (a floor
  per note of the unit, a window across per note), so the lit windows are the tune. Each note
  the learner sings or plays lights its window again (gold on time, silver close, red way off;
  a cat's head pops up in the right ones) and opens a pair of eyes in the dark below, which
  creep closer with every note. Nights take turns (`THEMES`: a backyard, city rooftops, a
  junkyard, a graveyard, the rooftops of Paris). Combo: fireflies, two backup singers on the
  fence who sing a third above every note he plays, a cat in a trash can crashing the lids, then
  the northern lights and the moon smiles. Wins: the alley choir sings the tune back in harmony,
  a conga line along the fence, a fish skeleton for a present, a rose from a balcony, a cat
  pyramid howling at the moon (it winks), a trash-can drum circle. Misses turn the eyes red and
  bring out the mean cats: a tomcat gang rises from the bins and he poofs up a tree, he dives
  into a trash can and the lid clangs shut, a biker with an eyepatch revs a tiny motorcycle and
  he faints legs-up, dozens of red eyes and he puffs up like a balloon and floats away, the
  neighbour throws a boot, or they out-yowl him with a diss song. The boss is Big Tom, a huge
  one-eyed tomcat on the roof, with three henchcats: each hit wins one over to Mookie's side, a
  miss and Big Tom's hiss blows him back along the fence; beat him and his tough face cracks, he
  sobs, sings along in falsetto and hands over his spiked collar (or the gang chases Mookie
  off). The floors, the piano's keys and the harmony come from the unit's notes (`MTONES`), so a
  unit with more notes gets more floors and keys.
- `scene-phone.js`: Phone Call (styles in `scene-phone.css`), do re mi only: Mookie on the phone
  with Bindi or Rusty (they take turns), split screen, each in their own room, and the telephone
  line over the rooftops between them, a wire per note of the unit. The friend sings the call
  down the line and each note lands as a bird on its wire (higher notes, higher wires), so the
  birds are the tune. Mookie sings it back into his handset, or taps it out on his phone's keys
  for Play It (touch-tone beeps); each note runs down the line to its bird, which turns gold on
  time, silver close, or red, with static where a note hit the wrong wire. Eras take turns
  (`THEMES`: pastel with rotary phones, a groovy one, neon with a banana phone and a hamburger
  phone, a snowy cabin, a space station). Combo: sparrows on the wires, string lights, a big
  pigeon on his roof, then a party line (a goat and a hen pick up at the windows). Wins end
  with both hanging up happy: they sing it together in harmony, "you hang up first!", a fish
  comes down the line and out of his phone, the friend bursts through both walls for a hug, a
  purr, a kiss. Fails end with both slamming the phone down: static x-rays them both, a goat on
  a crossed line chews through the wires, the cords tangle them up, the friend hangs up and he
  talks on to the dial tone, a bulldog answers (wrong number), or he's put on hold until he
  grows a beard. The boss is The Prank Caller: Rusty in a phone booth, in a fedora and joke
  glasses with a nose and moustache. Each hit pulls a piece off, a miss and he blows a
  raspberry down the line; beat him and his glasses come down the line onto Mookie's face (the
  prize), or a cream pie does (and goes back). The wires, the keys and the harmony come from
  the unit's notes (`MTONES`). Its photos are public domain or CC0 (`props/CREDITS.txt`).
- `cats.js`: Bindi and Rusty, rigged like Mookie (springs, moods, tiptoe steps, rubber-hose
  reach, fur that poofs, bandit masks; for Phone Call the mood `mad`, `pose()` for the arms and
  `nod()`). Drawn from Kyle's photos of them, which aren't kept here.
- `props/`: the photo props, CC0 museum objects and photos cut out with a sticker edge
  (`props/CREDITS.txt`). New props should be CC0 or public domain, transparent PNG (WebP for
  photos, which PNG's palette spoils), about 320 to 440px on the long side.
- `bg/`: background pictures for Petting Time and Dancing Time, CC0 or public domain
  paintings, prints, photos (NASA, NOAA and others) and textures (`bg/CREDITS.txt`), JPEG,
  under about 150 KB each.
- `rig.js`: rigged Mookie for scenes: springs on body, head, ears, eyes, arms and tail; moods
  (idle, hunt, happy, smug, star, shock, dizzy, and for Supper Time sleep, eat, sad); `reach()`
  to any point on the page. For Brushing Time, a coat: classes `furry` (size from `fluff()`,
  tufts from `tuft()`), `tangled` and `sleek` on the svg. For Petting Time, the mood `purr`
  and `press()` (squished by a pat), `thump()` (the tail) and `knead()` (biscuits). For Dancing
  Time, the moods `dance` and `yawn`, `pose()` (arms, sway, lean and a lifted foot, on springs),
  `stomp()` and `rest()`. For Phone Call, the mood `mad` (angry lids, gritted teeth, ears back).
- `critters.js`: the mouse and The Big Cheese, with props (shades, flag, crown, bandage).
  `photoMouse()` is the mouse as a real photo with the same props and API; Mouse Catcher uses it.
- `fx/`: cartoon sound effects from Kenney's CC0 packs (`fx/CREDITS.txt`); `toon()` in
  `sound.js` plays them and synthesizes the rest (slide whistle, squeak, raspberry, zip, bike
  horn, frog croak, gong, choir, and for Supper Time the bowl ding, meow, yowl, chomp, burp,
  cluck, fanfare, hiss, snore and tiptoe, and for Brushing Time the brush, sproing, ting,
  spritz, static zap, purr, roar and sneeze, and for Petting Time the pat, arf, howl, vroom,
  slurp, rotor and rattling bones, for Dancing Time the tap shoe, applause, cheer, yawn,
  hoot, the record running down and an air horn, for Talent Show the boo, ooh, splat,
  crash cymbal, drum roll, rimshot, firework, cricket, cough, slap, flop and wiper, for
  Night Calls a sob and a balloon blowing up, and for Phone Call the bell, the click and the
  slam of a handset, a rotary dial, touch-tones, the dial tone, a crackle on the line, hold
  music, a sparrow's chirp, a pigeon's coo, a bleat, a woof and a kiss).
- `mookie.js`: Mookie (placeholder art from the Mookie mockups).
- `avatar.js`: the learner's avatar (drawn SVG, one look per device): `avatarSvg()` draws a look,
  `itemSvg()` an item alone for its tile, `avatar()` a live one that idles (breathes, blinks,
  looks about, wags), and `setMood()` / `restIn()` / `beat()` move it. The note coin (`token()`).
- `avatar.css`: the avatar's moves, part by part, for each mood (loaded by the game and the
  studio's workshop and shop editor).
- `wardrobe.js`: the drawings of the items: hats, glasses, neck, shoes, instruments (and how
  the arms hold them), patterns and backgrounds, each fitted to the shared head and body.
- `shop.js`: the catalog (`CATALOG`: every item's id, name, price and how a prize is won), the
  bosses' trophies (`BOSSES`), what runs pay (`EARN`), owning and winning (`owns`, `won`,
  `newlyWon`, `howToGet`), and the shop editor's changes over the catalog (`completeShop`,
  `applyShop`, `siteShop`).
- `shop.json`: the shop as the repo has it, one item per line (`tools/add_shop.py` writes it
  from a file the shop editor downloads or published; `tools/pull_live.py` pulls what's live).
- `closet.js`: the dress-up screen: Closet, Collection and Record shop. Its 🔊 reads `closet`
  from `narration.js`.
- `store.js`: progress on this device (localStorage). No accounts, names or analytics.

Every game shows a what-to-do line (`howTo` in `tasks.js`), marked NEW the first time that
task comes up at that step. The pad says Listen or Read until it's the learner's turn.
How to play (on the title screen) explains the loop in four lines.

Private preview: `python tools/mm_preview.py` copies the app and the assets it uses into
`.mm-preview/` (git-ignored) for publishing as a Claude Artifact. The mic doesn't work there.

Test mode (My progress → Test mode) adds a Drill button to every step, for trying any step's
games without earning your way there.

Test mode can also record the mic in runs: when the run ends, the browser saves a .wav of what
the mic heard, with every turn (beat times, pattern, what was counted) in a JSON chunk inside
it. It stays on the device unless it's uploaded by hand. Test mode can turn off the mic's echo
cancelling too, to compare.

**Game workshop** (`/studio/games/`, private): each game's scene on the groove at any combo
tier, with its call, taps, every gag and its boss; its options; and Test play, which opens the
game with only that game in it (any step and task). "Answer with: Taps and the mic" starts the test with the mic on
(the test screen has the same switch). For a game that plays both kinds of pattern, Run: Rhythm
or Melodic picks which the test plays (`&mode=tonal`). `?lab` opens the Transitions lab. A new game goes in `GAMES`
(`games.js`) with an `id`, `gags` and `win(gag)`/`fail(gag)`, and its stylesheet goes in
`studio/games/index.html` as well as `index.html`.

## Next

Kyle's recordings ("bum" takes, cue words, groove loops), more of Kyle's games, the progress backup
file, Gauntlet mode (4 lives), and the rest of the tonal track (more tonal units, minor, the
staff steps 9 to 12).
