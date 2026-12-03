# Riding in a Buggy

A sing-along with a trip at the end, served at `/videos/buggy/`. Kyle sings the song, then it's
the student's turn. Sung: they choose where the buggy goes from a menu of places. Not heard, or no
mic: the buggy picks. A drawn globe turns from home (Springfield, Vermont) and zooms in, and they
drag around a 360° view of the place. Home goes back for another ride.

- `index.html`, `player.css`, `player.js`: the player. Clips not filmed yet play as stand-in cards.
- `song.js`: the clips and where things happen in them (the loop's beats, each phrase of the song
  and of the turn), and the tune once it's taken from Kyle's recording.
- `score.js`: was it sung? Three phrases of four, sung out over the quiet banjo, and on the tune
  when its notes are known. The mic is read by `/videos/echo/listen.js`, measured in memory only
  (`tests/buggy.test.mjs` checks the code). `?debug` shows what each phrase heard; `?class` judges
  loudness alone, for a class singing together.
- `places.js`: the places, by area, each with its spot on the globe and which way its view faces.
  A place without a view (no `credit`) stays out of the menu.
- `globe.js`, `land.json`: the trip. Land from Natural Earth (public domain) via world-atlas
  (ISC), drawn with d3-geo (ISC, `vendor/`).
- `views/<id>.jpg` (4096 × 2048) and `views/<id>-card.jpg` (the menu's picture), shown with
  Pannellum (MIT, `vendor/`; its About box's link out is taken out). `CREDITS.txt`: where each
  view came from and its licence.
- `names/<id>.m4a`: Kyle saying each place's name (set `names: true` in `song.js` once they're in).

## Adding a place

1. Find a full 360° picture (2:1, equirectangular) that may be copied: public domain, CC0, CC BY
   or CC BY-SA. Poly Haven (CC0) and Wikimedia Commons have many.
2. Check all of it, not just the middle: no faces you could recognise, no readable licence
   plates, no words or pictures unsuitable for children on signs, nothing showing worship in
   progress, no big adverts. Blur what needs it (and mark the credit "changed").
3. `python tools/buggy_view.py <picture> <id> --yaw <degrees>` makes `views/<id>.jpg` and its card.
4. Add it to `places.js` with its `credit`, and a line to `CREDITS.txt`.

## Filming

See the plan's filming list. In the turn, keep the banjo soft and leave out any singing: the
speakers reach the mic, and only what's clearly louder than the banjo counts.
