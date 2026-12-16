# Slide Whistle

A vocal warm-up, served at `/videos/slide-whistle/` (Vocal Warmup). Kyle plays a slide on the
slide whistle, its line draws itself on the board as it sounds, and the student sings it back:
their voice draws its own line over the whistle's, live, and gets stars for how close the shape
came.

- The intro (Skip), then the mic: a big mic button (the browser asks), or ▶ to go on without it.
- Then over and over: a slide picked at random (all 21 once, shuffled, before any comes again),
  then "Your turn!" while Kyle holds still (his picture freezes just after the whistle stops), then 1 to 3 stars (confetti for 3). Not
  heard, or no mic: no stars, and on to the next.
- After four slides End shows; End plays the outro, then Again starts over.

- `index.html`, `player.css`, `player.js`: the player.
- `slides.js`: the clips, and each slide's line: when the whistle sounds (`on`, `off`, seconds
  into its clip) and its pitch along the way (`line`, `[seconds, MIDI note]`).
- `voice.js`: the student's line (below).
- `match.js`: the stars. Only the shape counts, not the key: children sing far lower than the
  whistle and with a smaller range, so each line is measured against its own middle and spread,
  and a sung semitone counts as 1.8 of the whistle's (`STRETCH`). A slide's shape is four things:
  the two lines laid over each other, the ups and downs in the same places (16 pieces), moving at
  least half as far (`RANGE`), and taking about as long. A child running a little ahead or behind
  along the way is allowed for (`WARPS`). 3 stars at 0.78 (`THREE`), 2 at 0.55 (`TWO`), else 1.
  A held note (slide 18) is scored for holding steady. Spectrogram uses it too, with
  `{ stretch: 1 }` (its patterns are in the children's range).
- `clips/`: Kyle's clips, keyed off the green screen onto the sky. They go through the Worker,
  for byte ranges (`run_worker_first` in `wrangler.jsonc`, kept in a comment until launch).
- `pics/cover.jpg`: behind Play, and the picture for the Song Videos card.

## The voice's line

`voice.js` makes it from listen.js's measurements as they come in. It starts only once the
student sings a steady pitch (three measurements in a row, 120 ms), so a clap, a cough or the
room doesn't start it, and its time starts there. An octave slip or a blip is left out, and a
leap that's held is kept. Short dropouts are bridged, and a breath breaks the line. The pitch is
smoothed a little. The line starts where the whistle's started and goes up and down 1.4 times as
far as the voice does. The whole line moves to stay on the board. It stops at the slide's length,
after a moment of quiet once most of it is sung, or after 1.6 s of quiet. With nobody singing, it
waits 4 s. The stars are given for the measurements the line kept.

## The stars' sounds

A bell for each star (C, E, G), and a sparkle after three. They're made in the page with Web
Audio, with no sound files.

## Listening

The mic is measured in memory only, with `/videos/echo/listen.js` (its `each` hands the player
each measurement as it's made, to draw the line). Nothing is recorded, kept or sent
(`tests/slide-whistle.test.mjs` checks the code). The mic closes for the outro and when the page
is left; the mic button top left turns it off and on. The whistle is silent while the student
sings, so the speakers don't get in the way.

Open `/videos/slide-whistle/?debug` to see each slide's number, stars, shape score and how long
the voice was heard.

## How the clips were made

From `Slide Whistle.MP4` (the camera, on its side) and `Slide Whistle.wav` (the H4n, which is
4.74 s behind the camera): intro take 5, the slides take, outro take 1. Each clip is cut from
both, keyed and put on a drawn sky (a soft blue-to-lilac gradient with blurred circles), Kyle at the
left, 1280 × 720:

```
ffmpeg -ss <camera s> -t <len> -i "Slide Whistle.MP4" -ss <camera s - 4.74> -t <len> -i "Slide Whistle.wav" \
  -loop 1 -framerate 30000/1001 -t <len> -i sky.png -filter_complex \
  "[0:v]transpose=1,crop=800:1200:75:250,scale=480:720,format=gbrap,\
geq=r='r(X,Y)':b='b(X,Y)':g='min(g(X,Y),max(r(X,Y),b(X,Y))+4)':a='255-clip((g(X,Y)-max(r(X,Y),b(X,Y))-14)*13,0,255)',\
format=yuva420p[k];[2:v][k]overlay=10:0:shortest=1,format=yuv420p[v]" \
  -map "[v]" -map 1:a -af volume=2dB -c:a aac -b:a 128k -ac 1 -c:v libx264 -crf 23 -g 48 -movflags +faststart clips/s01.mp4
```

The key is green minus the larger of red and blue (Kyle has none, the screen has plenty), and
green is pulled down to that for the edge. The intro is turned up 14 dB and the outro 16 dB, with
a limiter; the slides 2 dB. Each slide starts 1.3 s before the whistle and ends 1 s after (Kyle
raises it and lowers it), but the player plays only from 0.35 s before the whistle (already at
his mouth) to 0.15 s after it, and holds that last frame while the student sings, so the next
slide carries on from the same pose and he never puts the whistle down and picks it up again.
`idle.mp4` is 2.5 s of Kyle listening, played forward then back, under the mic button.

Each slide's line is the whistle's loudest pitch between 300 and 3000 Hz, every 10 ms, with
strays left out, then every 40 ms in `slides.js`.

## Tests

`tests/slide-whistle.test.mjs`: every clip and line; the stars for made-up voices (following
the slide gets 2 or 3 on every slide, the wrong way up or one held note gets 1, nothing heard
gets none); the player in Chromium with a fake mic (a voice gets stars, a silent mic none, no mic
plays four slides, End, the outro and Again); and the privacy check.
