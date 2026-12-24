# Song Videos

Served at `/videos/`. Kyle's videos and interactive players for students, in his eight class
categories (the Class app's, in plan order): Vocal Warmup, Song Fragments, Simple Songs, Arioso,
Movement Exploration, Form and Expression, Beat Motions, Songtales.

Making or re-cutting a video: `EDITING.md`. The buttons every one has: `CONTROLS.md`.

- **Home** (`#/`): Music Class, then a tile per category. A category with nothing in it yet is
  faded and says "Coming soon".
- **A category** (`#/c/<id>`): its videos as cards; 🎲 lights up the cards in turn and lands on one.
- **Music Class** (`#/class`): the categories in order, skipping empty ones. Each step shows that
  category's videos to pick from, or 🎲, or skip. Finishing one (→ on the video, or coming back
  from a player page) puts a star over that category's note on the staff and moves on; the end
  has every star and confetti. Where the class is up to stays in the tab (sessionStorage), so a
  player page can open on its own and the class carries on after.
- **Watching**: a YouTube link plays in YouTube's no-cookie player over the page; a video file on
  this site plays in a `<video>`; any other page on this site (an interactive player) opens on its
  own. Each category's note plays a step of the scale (soft mallet tones, Web Audio); the sound
  switch is the homepage's.

## Locks for Kyle's students

Opened from the homepage's kid side (or on its own), the page first asks "Are you a student of
Mr. Washburn?" and, for yes, the grade (Pre-K, K, 1st). A student's grade locks the videos whose
song that grade, or a lower one, hasn't had yet this school year on the Class app's planner: a
1st grader gets every song K and Pre-K have had too. A song a lower grade has on the plan (a Max
there) is open as well, since the student had it in that grade last year, as the Class app's
menus count it. No, or the grown-ups side, sees everything.
The answers stay in this browser (`videos.who` in localStorage); the round button top right
(the grade, or a person) asks again. A locked card is grey with a lock and only wiggles; Music
Class and 🎲 pass over locked videos, and a category with only locked ones is shut.

- The Worker reads this year's plan from the Class app's bucket and sends only song names: every
  song slated this year (or with a Max), each grade's songs with a Max, and for each grade the
  ones in the classes it has reached by today in New York, by the calendar (PK by week). `/api/videos/progress`,
  `videos/reached.js`. Without a plan or a calendar it sends none, and nothing is locked; the
  same if the page can't reach it.
- A video's song is matched by its title (as `normName` reads it), in its category first, then
  in any. When the planner calls it something else, set **Planner song** in the studio; a video
  whose song isn't on this year's plan is never locked, and the studio says "Not on the planner".
  `videos/progress.js` decides; `tests/video-locks.test.mjs` checks it all.
- Each card carries its song's icon from class at the right of its title, under the picture: the 1-inch icon on the
  song's slide in its category deck (found as the class builder finds song slides,
  `songIcons` in `reached.js`). Kyle OK'd these icons for the public site. The Worker keeps the
  list in the bucket (`site/video-icons.json`) until the plan or a category deck changes, and
  `/api/videos/icon/<hash>` serves only those pictures, never another from the bucket.

## Adding videos

In the studio: **Song Videos** (`/studio/videos/`). Each video is a title, a link, and if wanted a
picture on this site for its card (without one the card shows the category's icon). A video can also say
where its song starts (Song starts, like `0:21`): while it plays before then, a ⏩ button over it
jumps there. A YouTube video reloads at that point, since nothing from YouTube's own scripts is
loaded here. The intro plays the first time on a device; after that the video
starts at the song, and its card has a Play intro button. Players work the same way: once a
device has played one past its intro, `controls.js` taps its Skip intro the moment it shows, and
the card's Play intro opens it with `?intro` to play the intro again. A card this device hasn't
watched has a yellow dot where Play intro would be. Which videos a device has seen stays in
that browser (`videos.seen` in localStorage: ids, and a player's path) and is never sent anywhere. Publish to
site puts it live at once (`/api/live/videos.json`); the page reads that ahead of `videos.json`
here. `tools/pull_live.py` copies it back. A new player added to the repo's `videos.json` but not on the
live list yet goes into the studio's draft once, in its category, so Kyle only has to Publish. `links.js` decides what a link is and checks the whole
file (`cleanVideos`); the studio, this page and the Worker all use it.

## Hide and Always unlocked

Each video in the studio's editor has two switches. **Hide** keeps it off Song Videos (and out of
Music Class and 🎲) but in the editor, faded. **Always unlocked** keeps it open for every grade,
whatever the planner says. The categories tab's **Rainbow colours** sets gray for the first
category and the rainbow, in order, for the rest (Publish to make it live).

## The controls (Skip intro, End, volume, mic)

Every song has the same controls in the same places: **`CONTROLS.md`** is the standard, and a new
player keeps to it. In short: the way back top right (`back.js`); the volume slider top left, and
on a player that listens the mic (filling green with what it hears) and a **?** with tips for
getting it to work (`controls.js`); End, the red stop, bottom right from Play until the ending
starts, with Skip intro just left of it during the intro (`controls.css`).

End takes the song to its ending: the outro on Charlie, Balloon Dance, Closet Key, Talk to the
Fox, Shake and Freeze, Riding in a Buggy, Mother Goonie Bird, Miss White, Grandma's Glasses, Chop Chop Chippity Chop, No More Pie, Old Bald Eagle, Slide Whistle, Spectrogram, Mama Buy Me a China Doll, These Green Hills and A Sailor Went to
Sea (Charlie and Buggy after the round that's going, End pulsing till then), the ending from the
next bar on Aiken Drum and Jenny Jenkins, the next animal as the last on Rooster, and on Two Tall
Telephone Poles (no outro) it stops and goes back to the start. On a plain video here End sits in
the same corner all the way through and closes it; in Music Class it counts.
`tests/song-players.test.mjs` checks every player.

## Interactive players

A player lives in its own folder here (like `echo/`) and loads the way back:

```html
<script src="/videos/back.js"></script>
```

Opened from Song Videos, that shows a round button top right (← back, or → on in Music Class).
When the player ends, `document.dispatchEvent(new Event('videos:done'))` makes the button call.
Opened any other way, it shows nothing.

A player's own video clips go in its `clips/` folder, served through the Worker, which answers
byte ranges (iPads play video no other way): add the folder to `run_worker_first` in
`wrangler.jsonc`, as `charlie/` does.

## Kyle's song videos here

| Folder | Song | Category | What it is |
|---|---|---|---|
| `sailor/` | A Sailor Went to Sea | Form and Expression | player: the motions step by step, then the class picks Fast or Jumble, again or Goodbye; on a ship, with splashes (its own README) |
| `grandmas-glasses/` | Grandma's Glasses | Form and Expression | player: the rhyme with its motions; Bigger or Smaller changes Grandma's and Grandpa's glasses and hats, and Kyle's voice goes lower or higher; a finish flag once they've been teeny tiny (its own README) |
| `chop-chop/` | Chop Chop Chippity Chop | Form and Expression | player: soup with the rhyme and its motions; the class picks each food, some of them silly, it's chopped on Kyle's beats and goes in the pot, and five make a great soup, or a terrible one (its own README) |
| `slide-whistle/` | Slide Whistle | Vocal Warmup | player: Kyle plays a slide, its line draws; the student sings it back and their voice draws its line, for stars (its own README) |
| `spectrogram/` | Spectrogram | Vocal Warmup | player: patterns glow on a spectrogram as they sound; the student sings them back for stars, then draws their own (its own README) |
| `charlie/` | Charlie Over the Ocean | Song Fragments | player: sing it back, catch a fish (its own README) |
| `no-more-pie/` | No More Pie | Song Fragments | player: an echo song at a picnic; each line's food or thing does what Kyle sings, the mic listens to each echo for stars; Again or All done (its own README) |
| `closet-key/` | Closet Key | Simple Songs | player: Mookie looks for the key in a garden maze, by Kyle's singing or the class's (its own README) |
| `old-bald-eagle/` | Old Bald Eagle | Simple Songs | player: hatch the eggs, add up how many eagles are flying and Kyle sings that many, to twelve; then a freeze game to Kyle's banjo, shuffled; Finish or all home ends it (its own README) |
| `balloon-dance/` | Balloon Dance | Movement Exploration | player: Kyle's balloons in a shuffled order, big and little pumps, then pop (fall down) or let go (fly around) (its own README) |
| `fox/` | Talk to the Fox | Arioso | player: the fox sings, the student makes up an answer (not a copy) (its own README) |
| `shake-freeze/` | Shake and Freeze | Movement Exploration | player: pick a body part on Wiggles (or ?), shake it with Kyle's tambourine, freeze on the hit |
| `telephone-poles/` | Two Tall Telephone Poles | Form and Expression | player: pick 0 to 10, the birds swing that many times |
| `aiken-drum/` | Aiken Drum | Beat Motions | player: pick or draw each part of the moon man, then he dances |
| `mother-goonie-bird/` | Mother Goonie Bird | Beat Motions | player: the chicks add a motion each verse on the beat; Again or All done (its own README) |
| `miss-white/` | Miss White | Beat Motions | player: say every line, then move pictures down to the think line and those lines go quiet (thought, not said); Go or All done (its own README) |
| `rooster/` | I Had a Little Rooster | Songtales | player: pick each next animal; End makes the next one the last |
| `jenny-jenkins/` | Jenny Jenkins | Songtales | player: pick a color, a take not heard yet plays; End plays the ending |
| `old-woman/` | There Was an Old Woman Who Swallowed a Fly | Songtales | one video (`clips/old-woman.mp4`) |
| `spaghetti/` | On Top of Spaghetti | Songtales | one video (`clips/spaghetti.mp4`) |
| `china-doll/` | Mama Buy Me a China Doll | Songtales | player: the intro, the song (everyone moves into somebody else's bed, with the words under the picture) and the outro (its own README) |
| `green-hills/` | These Green Hills | Songtales | player: Vermont's state song in front of pictures of Vermont; Again is up while Kyle strums at the end (its own README) |

Clips are 720p H.264 with the audio as edited (`-vf scale=1280:720 -crf 23 -g 48 -c:a copy
-movflags +faststart`), each under Cloudflare's 25 MiB a file. `pics/cover.jpg` is each card's
picture. Each player says `videos:done` when it ends, and gives every video its tap on Play
(iPads only let a video make sound after one). `tests/song-players.test.mjs` checks all this.

## Privacy

Nothing is sent, counted or kept about who watches. No accounts, no analytics. YouTube is only
ever embedded through `youtube-nocookie.com`, and no YouTube pictures are loaded for cards.
