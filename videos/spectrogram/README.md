# Spectrogram

A vocal warm-up, served at `/videos/spectrogram/` (Vocal Warmup), after the one Kyle does in class
with Chrome Music Lab's spectrogram: a pattern is drawn on a spectrogram, and the students sing it.

- The intro (Skip), then the mic: a big mic button (the browser asks), or ▶ to go on without it.
- Two patterns from the board first (`DEMOS`): an easy one (up, down, rainbow, valley), then any
  other. Each glows across the board as it sounds, then "Your turn!", the student sings it back,
  their voice glows over it live, and 1 to 3 stars (confetti for 3). Not heard, or no mic: no
  stars, and on.
- Then "Now you draw!": a finger (or the mouse) draws a pattern left to right; going back is
  ignored. The board is `SPAN` (4) seconds wide, so no pattern is longer, and one shorter than
  `MIN` (1.2 s) shakes the board and waits for another. Lifting the finger (or reaching the edge)
  plays it, then it's their turn to sing it, stars, and "Draw another!", as many as they like.
- End (red, bottom right, from Play) plays the outro; then Again starts over.

- `index.html`, `player.css`, `player.js`: the player.
- `song.js`: the clips (`intro`, `outro`), the board (`SPAN`, `LO`, `HI`, `MIN`) and the board's
  own patterns (`[seconds, MIDI note]`, glided between; `easy` ones can come first).
- `pattern.js`: a preset or a drawing as a pattern: one point every 40 ms, smoothed so a wobbly
  finger sings as one slide.
- The stars are the Slide Whistle's (`/videos/slide-whistle/match.js`, with `stretch: 1`, since
  these patterns are in the children's own range, B3 to B5), a little easier: 3 stars at 0.68 of
  the shape and 2 at 0.48 (`GRADE` in `player.js`; the Slide Whistle's are 0.78 and 0.55). And the voice's line is its
  `voice.js`: only the shape counts, not the key.
- `clips/`: Kyle's intro and outro. They go through the Worker, for byte ranges
  (`run_worker_first` in `wrangler.jsonc`, kept in a comment until launch).
- `pics/cover.jpg`: behind Play, and the picture for the Song Videos card (a frame of the intro).

## The look

The board is a spectrogram: dark, a speckle of quiet, faint lines an octave apart (the Cs). A
sound is a glowing band, hot in the middle, with its overtones fainter above (an octave and an
octave and a fifth up), as a real spectrogram shows a voice. The board's sound is warm (purple to
yellow-white), the student's voice cool (blue to white). While a pattern sounds, a playhead sweeps
across and the pattern glows in behind it; while the student sings, it stays there, dimmed. Waiting
for a drawing, a faint light draws a wave now and then to show where the finger goes.

The board's sound is a soft "ooh" made in the page (three sine partials, a little vibrato), and
the stars' bells are the Slide Whistle's. No sound files.

## The intro and outro

From `Spectrogram.MP4` (the camera, on its side) and `Spectrogram.wav` (the H4n, 2.595 s ahead of
the camera for the intro, 2.607 s for the outro, from the claps): one take of each. Each is keyed
off the green screen onto the board's sky (`#sky`, still), 1280 × 720: the intro with Kyle at the
left (x 60), the outro with him in the middle (x 472).

```
ffmpeg -ss <camera s> -t <len> -i Spectrogram.MP4 -ss <camera s + offset> -t <len> -i Spectrogram.wav \
  -loop 1 -framerate 30000/1001 -t <len> -i sky.png -filter_complex \
  "[0:v]setpts=PTS-STARTPTS,transpose=1,crop=720:1500:180:330,scale=336:700,format=gbrap,\
geq=r='r(X,Y)':b='b(X,Y)':g='min(g(X,Y),max(r(X,Y),b(X,Y))+4)':a='255-clip((g(X,Y)-max(r(X,Y),b(X,Y))-14)*13,0,255)'[k];\
[2:v]setpts=PTS-STARTPTS[s];[s][k]overlay=<x>:20:shortest=1,format=yuv420p[v];\
[1:a]highpass=f=80,volume=<gain>dB,alimiter=limit=0.89,afade=t=in:d=0.15,afade=t=out:st=<len - 0.3>:d=0.3[a]" \
  -map "[v]" -map "[a]" -c:a aac -b:a 128k -ac 1 -c:v libx264 -crf 23 -g 48 -movflags +faststart clips/<name>.mp4
```

Intro: camera 14.0 s for 53.3 s, +16 dB. Outro: camera 96.8 s for 4.4 s, +15 dB. `sky.png` is a
screenshot of the stage with only `#sky` showing, its animation paused.

Through the intro the board sits beside Kyle (`.side`), smaller, and his own speaking voice
draws itself on it as he talks, scrolling by (`voice` in `song.js`: his pitch every 40 ms,
measured from the clip's sound with a YIN pitch finder kept loose for speech, octave slips and
strays left out, and gaps of up to half a second filled in while he's still talking, so the line
only breaks where he pauses). When the intro ends, the board glides into place.
`intro` or `outro` set to `null` plays a title card in its place instead.

## Listening

The mic is measured in memory only, with `/videos/echo/listen.js`. Nothing is recorded, kept or
sent (`tests/spectrogram.test.mjs` checks the code). The mic closes for the outro and when the
page is left; the mic button top left turns it off and on. The board is silent while the student
sings.

Open `/videos/spectrogram/?debug` to see each pattern's name, stars, shape score and how long the
voice was heard.

## Tests

`tests/spectrogram.test.mjs`: the clips and Kyle's voice line; every pattern fits the board, sung back gets 2 or 3 stars (3 on
most), the wrong way up or one held note 1, nothing heard none; a drawing (going back ignored,
smoothed, too short refused); the player in Chromium with a fake mic (the board beside Kyle through the intro, the demos get stars, a
drawing plays and gets stars, a silent mic none, no mic plays on, End, the outro and Again); and
the privacy check.
