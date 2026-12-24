# The controls every song video has

Kyle's standard (December 2026): every song video has the same controls, in the same places, from
the moment Play is tapped. A new video, or a change to one, keeps to this. `tests/song-players.test.mjs`
checks it for every player in its `SONGS` list (add a new player there, and to `MIC` if it listens).

| Control | Where | When | From |
|---|---|---|---|
| **Back** (← or → in Music Class) | top right, round | always | `/videos/back.js` |
| **Volume** slider | top left of the stage | always | `/videos/controls.js` |
| **Mic** (players that listen) | top left, beside the volume | whenever the player can listen | the player's `#mic`, styled by `controls.css` |
| **?** mic help | right beside the mic | with the mic | `/videos/controls.js` |
| **End** (red circle, white square) | bottom right corner of the stage | from Play until the ending starts | `/videos/controls.css` |
| **Skip intro** (⏭) | just left of End | while the intro plays | `/videos/controls.css` |

The feedback button sits bottom left (`data-at="bottom-left"`), out of everyone's way.

## Wiring a player

In the head, after the player's own stylesheet and before any of its scripts:

```html
<link rel="stylesheet" href="/videos/controls.css">
<script src="/videos/controls.js"></script>
```

and in the `#stage`, the two corner buttons (copy their icons from another player: the test checks
they match):

```html
<button id="skip" class="vc hide" aria-label="Skip intro">…</button>
<button id="end" class="vc hide" aria-label="End">…</button>
```

At the end of the body, `<script src="/videos/back.js"></script>`.

Never give a player its own rule for `#skip`, `#end`, `#mic`, or its own volume slider. A button
of the player's own that belongs in the top left goes in the controls' bar with `data-vc-bar`
(Closet Key's way back to its menu); anything else keeps clear of the top left (about 30% of the
width, 12% of the height) and of the bottom right corner.

## End

- Show End when Play is tapped (with Skip), and keep it up until the ending starts. Never hold it
  back until some rounds have gone by.
- Tapping End always ends the song from wherever it is: during the intro it goes straight to the
  ending; between rounds it plays the ending now. Mid-round, a player may finish the round first:
  then End gets the `armed` class (it pulses) and the ending follows the round (Charlie, Riding in
  a Buggy). A song with no outro stops and goes back to the start (Two Tall Telephone Poles).
- When the ending starts, hide End and Skip. Again (or Play) shows End again.
- On a plain video in Song Videos, End is up all the way through and closes the video.

## Skip intro once watched

Once a device has played a song past its intro (Skip, or the intro ending), `controls.js` taps
`#skip` when it first shows after a tap on `#play` from then on, so the song starts at once; `?intro` on the address (the
card's Play intro in Song Videos) plays the intro. A player needs nothing for this beyond showing
`#skip` (the `hide` class) for its intro only, and its Skip working the moment it shows.

## Volume

`controls.js` adds the slider and makes it reach everything the page plays: every `<video>` and
`<audio>` (their `volume` is the player's own, times the slider's, so fades still work) and every
Web Audio sound (what goes to `ctx.destination` goes through one gain first). So a player just
sets volumes as if the slider weren't there, and has no slider of its own. The setting stays on the
device (`videos.volume` in localStorage), the same on every player.

iPads don't let a page change a video's volume (players test for this as `CANVOL`): there the
slider reaches only Web Audio sounds and videos a player plays through Web Audio (Closet Key,
Balloon Dance's music); the iPad's own volume buttons do the rest.

## Mic

A player that listens has the mic button, the same markup on every one:

```html
<button id="mic" aria-label="Microphone" aria-pressed="true"><svg viewBox="0 0 10 10"><rect x="3.6" y="1" width="2.8" height="5" rx="1.4" fill="#fff"/><path d="M2.3 4.6a2.7 2.7 0 0 0 5.4 0M5 7.3v1.6" stroke="#fff" stroke-width=".7" fill="none" stroke-linecap="round"/><path class="slash" d="M1.5 1.5l7 7" stroke="#ff6b6b" stroke-width=".9" stroke-linecap="round"/></svg></button>
```

- The player owns what a tap does (turn the mic off and on again, and open it with
  `/videos/echo/listen.js`), and shows off with the `off` class (the slash) and `aria-pressed`.
- `controls.js` moves it into the bar, puts the **?** beside it, and fills it green from the bottom
  with what the mic hears (`EchoListen.live.level`, set by `listen.js` while it's open). Nothing
  of the player's is needed for that. Off, or closed: empty.
- The **?** opens tips for getting the mic working (Allow, a blocked mic, iPad settings, the
  right input, other apps using it). Change the tips in `TIPS` in `controls.js`, once, for every
  video.
- The mic rules in the repo's CLAUDE.md still hold: analysed in memory on the device only.
