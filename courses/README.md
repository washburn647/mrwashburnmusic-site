# Courses

Kyle's online lessons at `/courses/`, for everyone from about 8 up. A course is a map: tiles joined
by lines, which branch (chords, strumming, melody) and come back together at songs. A tile opens a
lesson, gone through one step at a time.

Kyle edits all of it at `/studio/courses/` and publishes it to `/api/live/courses.json`, which the
page reads ahead of `courses.json` here. `/courses/?preview` shows the studio's draft in the same
browser.

- `clean.js`: what a course may hold, for the page, the editor and the Worker. Also which lessons
  come before a tile, and which to do next.
- `map.js`, `map.css`: the map, drawn the same on the page and in the editor.
- `courses.js`, `courses.css`: the page. `#/guitar` is a map, `#/guitar/tune-up` a lesson.
- `steps.js`: draws a step. `neck.js`: the guitar neck to tap. `sound.js`: the recorded guitar.
- `../studio/courses/edit.js`: what moving, adding and removing tiles does to the rest of the map.

## Steps

| Type | What the student gets |
|---|---|
| `video` | A YouTube video or a video on this site. Without a link it says it's coming soon |
| `words` | Words, a picture, or both |
| `question` | Two to six answers, one right; the question and the answers can each play notes |
| `neck` | Taps places on the neck, then Check. A chord's open strings needn't be tapped |
| `music` | One of Kyle's tunes from Notation Station: its music and tab, at any speed, to play along with |
| `mic` | `tune`, `notes`, `strum` (with a tempo) or `chord`. Shows and plays what to do |
| `page` | A button to another page on this site |

Notes are written `E2 A2 D3` (one after another) or `C3+E3+G3` (together). A shape is one place per
string from the low E, `x32010`.

## Music steps

A step has the tune itself, as the text of its link (`tune`, `notation/link.js`), so the lesson needs nothing from
the studio. `notation/view.js` shows it, as it shows a shared tune. `on` is what's out to play along on from the start:
`own` (the neck or fingerings the tune has), `piano` or `bars`; `wait` has it wait for each note, played on that or heard by
the mic (`notation/ear.js`). `song` opens it on its words, when it has some, and `chart` on the chart of its chords. In the studio `from` says which tune it came from, for Edit the tune and Update.

## Mic steps

They don't listen yet. The site's tuner and metronome are a job of their own, and these steps will
use them: `mic()` in `steps.js` is the one place to join them up. `videos/echo/listen.js` names a
guitar's open strings but hears nothing under 80 Hz, so a low E tuned flat goes unheard.

## A tile's id

Stars are kept on the student's device as `course/lesson` ids (`courses.done`), so a published
lesson keeps its id when its name changes.
