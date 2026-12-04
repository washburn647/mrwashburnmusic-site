# Song Videos

Served at `/videos/`. Kyle's videos and interactive players for students, in his eight class
categories (the Class app's, in plan order): Vocal Warmup, Song Fragments, Simple Songs, Arioso,
Movement Exploration, Form and Expression, Beat Motions, Songtales.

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

## Adding videos

In the studio: **Song Videos** (`/studio/videos/`). Each video is a title, a link, and if wanted a
picture on this site for its card (without one the card shows the category's icon). A video can also say
where its song starts (Song starts, like `0:21`): while it plays before then, a ⏩ button over it
jumps there. A YouTube video reloads at that point, since nothing from YouTube's own scripts is
loaded here. The intro plays the first time on a device; after that the video
starts at the song, and its card has a Play intro button. Which videos a device has seen stays in
that browser (`videos.seen` in localStorage) and is never sent anywhere. Publish to
site puts it live at once (`/api/live/videos.json`); the page reads that ahead of `videos.json`
here. `tools/pull_live.py` copies it back. `links.js` decides what a link is and checks the whole
file (`cleanVideos`); the studio, this page and the Worker all use it.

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
| `charlie/` | Charlie Over the Ocean | Song Fragments | player: sing it back, catch a fish (its own README) |
| `closet-key/` | Closet Key | Simple Songs | player: Mookie looks for the key in a garden maze, by Kyle's singing or the class's (its own README) |
| `telephone-poles/` | Two Tall Telephone Poles | Form and Expression | player: pick 0 to 10, the birds swing that many times |
| `aiken-drum/` | Aiken Drum | Beat Motions | player: pick or draw each part of the moon man, then he dances |
| `rooster/` | I Had a Little Rooster | Songtales | player: pick each next animal; the X makes the next one the last |
| `jenny-jenkins/` | Jenny Jenkins | Songtales | player: pick a color, a take not heard yet plays; the square ends it |
| `old-woman/` | There Was an Old Woman Who Swallowed a Fly | Songtales | one video (`clips/old-woman.mp4`) |
| `spaghetti/` | On Top of Spaghetti | Songtales | one video (`clips/spaghetti.mp4`) |

Clips are 720p H.264 with the audio as edited (`-vf scale=1280:720 -crf 23 -g 48 -c:a copy
-movflags +faststart`), each under Cloudflare's 25 MiB a file. `pics/cover.jpg` is each card's
picture. Each player says `videos:done` when it ends, and gives every video its tap on Play
(iPads only let a video make sound after one). `tests/song-players.test.mjs` checks all this.

## Privacy

Nothing is sent, counted or kept about who watches. No accounts, no analytics. YouTube is only
ever embedded through `youtube-nocookie.com`, and no YouTube pictures are loaded for cards.
