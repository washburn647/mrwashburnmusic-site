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
- `store.js`: the tunes on this device (IndexedDB `mwm-notation`). They don't sync yet.

## Keys

A to G write a note, near the last one and as the key signature reads; Shift adds it to the note
before. 2 to 7 are lengths, 32nd to whole (4 an eighth, as in MuseScore and Finale), for the next
note, or for the one picked. As in Noteflight, `[` and `]` make the note just written shorter and
longer, `.` dots it, `,` ties it on, K puts a chord over it (Space the next beat, Tab the next
measure) and Space is a rest. T is a triplet, `#` `-` `=` sharp, flat and natural, ↑ ↓ a step (with
Ctrl or ⌘ an octave), P plays from the start, or from the measure of the note picked.

Typing over notes keeps their rhythm, unless he picks another length first.

## Next

Sending tunes to the studio's tools without a file, and syncing between devices. Then copy and
paste, transposing, MIDI and printing.

Tests: `tests/notation.test.mjs`.
