# Notation Station (`/studio/notation/`)

Kyle's notation editor: tunes on one treble staff, with chord symbols, repeats, first and second
endings and playback, saved as MusicXML for the site's other tools (and Noteflight, MuseScore).
The studio's page comes first; the editor is kept apart from it, for a public page later.

- `tune.js`: what a tune is, and every change the editor makes to it. No page and no sound. A
  measure's events always fill it, so writing a note takes the place of what was there and rests
  make up the difference; a note too long for its measure goes on into the next, tied.
- `xml.js`: a tune as MusicXML (`toXML`), and a MusicXML file as a tune (`fromXML`, with what it
  couldn't keep, in words). Pickups and the second half of a split measure are `implicit`, as
  the Old Time Corner counts them; a measure of its own length gets a time signature.
- `draw.js`: draws it with OpenSheetMusicDisplay (`lesson/vendor`), four measures a line (fewer on
  a narrow screen) so the lines stay put while he types, and finds the event under a finger.
- `editor.js`, `editor.css`: the page. The blue band is on the note that keys and buttons change
  (the one just written, or picked); the red line is where the next note goes.
- `play.js`: playback, on the lesson pages' piano (`lesson/sound.js`). It tells an iPad that the page
  plays music (`navigator.audioSession`), or silent mode would mute it.
- `store.js`: the tunes on this device (IndexedDB `mwm-notation`).
- `from.js`: which tune, and which version of it, some music on the site came from.

## Keys

A to G write a note, near the last one and as the key signature reads; Shift adds it to the note
before. 2 to 7 are lengths, 32nd to whole (4 an eighth, as in MuseScore and Finale), for the next
note, or for the one picked. As in Noteflight, `[` and `]` make the note just written shorter and
longer, `.` dots it, `,` ties it on, K puts a chord over it (Space the next beat, Tab the next
measure) and Space is a rest. T is a triplet, `#` `-` `=` sharp, flat and natural, ↑ ↓ a step (with
Ctrl or ⌘ an octave), P plays from the start, or from the measure of the note picked.

Typing over notes keeps their rhythm, unless he picks another length first.

## In the studio

- **Every device** (`studio/notation/sync.js`): tunes sync through `/studio/api/notation/`, a private
  R2 bucket behind Kyle's sign-in, by the same `studio/sync.js` as cue sheets. A tune that's open
  here and changed there opens again as it is now.
- **Earlier versions** (`studio/notation/versions.js`): the Worker keeps a tune as it was left before
  each rest of ten minutes or more, one every half hour of steady work, and whatever lost when two
  devices had both changed it; the last forty (`recordsApi` in `worker/index.js`). Going back to
  one can be undone, and keeps the one it takes the place of.
- **The other tools** (`studio/notation/from.js`): Old Time Corner, Name That Tune, Hall of Fame and
  Lesson pages have From Notation Station beside their file button. It gives them the tune as a
  MusicXML file, and `from` (`<id>.<version>`) to keep with it, so they can link back to the tune
  and show Update once it has changed. Update keeps what's set in the tool (a name, a picture).
- **The Old Time Corner's chords** (`studio/oldtime/tune.js`): the title, key, parts, chords and form
  are read from the tune for whatever isn't there yet. Update does it again for what's still as
  the tune had it; what Kyle has changed there stays, until he presses Fill in from the tune.

## Next

Copy and paste, transposing, MIDI and printing.

Tests: `tests/notation.test.mjs`, `tests/notation-sync.test.mjs` and `tests/notation-tools.test.mjs`.
