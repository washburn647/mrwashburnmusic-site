# Notation Station (`/studio/notation/`)

Kyle's notation editor: tunes on one staff, with chord symbols, words, slurs, bowings and other
marks, dynamics, repeats, first and second endings and playback, saved as MusicXML for the site's
other tools (and Noteflight, MuseScore).
The studio's page comes first; the editor is kept apart from it, for a public page later.

- `tune.js`: what a tune is, and every change the editor makes to it. No page and no sound. A
  measure's events always fill it, so writing a note takes the place of what was there and rests
  make up the difference; a note too long for its measure goes on into the next, tied.
- `marks.js`: what a note can carry besides its pitches: marks (staccato, bowings, trills…), slurs,
  dynamics and hairpins, grace notes and words. It goes with the note when it's moved, copied,
  barred again or played over.
- `xml.js`: a tune as MusicXML (`toXML`), and a MusicXML file as a tune (`fromXML`, with what it
  couldn't keep, in words). Pickups and the second half of a split measure are `implicit`, as
  the Old Time Corner counts them; a measure of its own length gets a time signature.
- `draw.js`: draws it with OpenSheetMusicDisplay (`lesson/vendor`), and finds the event, chord or
  word under a finger. `lines.js` keeps it to four measures a line (fewer on a narrow screen), so the
  lines stay put while he types, and cuts a line in half when that's too much to fit.
- `editor.js`, `editor.css`: the page. The blue band is on the note that keys and buttons change
  (the one just written, or picked); the red line is where the next note goes. When part of the
  tune is selected, that's blue instead, and keys and buttons are for all of it. `parts.js` has
  the pictures on the buttons.
- `box.js`: the box that chords and words are typed in, over the music.
- `perform.js`: what a tune sounds like, as it's marked: repeats, how loud, slurs and staccato, trills,
  grace notes. `play.js` plays it on the lesson pages' piano (`lesson/sound.js`). It tells an iPad that the page
  plays music (`navigator.audioSession`), or silent mode would mute it.
- `print.js`: clean pages with only the music, on Letter paper, as big as keeps them to the fewest
  pages. The print window can save them as a PDF.
- `midi.js`: a MIDI keyboard writes notes where the browser can hear one (Chrome, Edge and Firefox,
  not Safari, so not an iPad). The button isn't there where it can't.
- `store.js`: the tunes on this device (IndexedDB `mwm-notation`).
- `from.js`: which tune, and which version of it, some music on the site came from.

## Keys

A to G write a note, near the last one and as the key signature reads; Shift adds it to the note
before. 2 to 7 are lengths, 32nd to whole (4 an eighth, as in MuseScore and Finale), for the next
note, or for the one picked. As in Noteflight, `[` and `]` make the note just written shorter and
longer, `.` dots it, `,` ties it on, K puts a chord over it (Space the next beat, Tab the next
measure) and Space is a rest. T is a triplet, `#` `-` `=` sharp, flat and natural, ↑ ↓ a step (with
Ctrl or ⌘ an octave), P plays from the start, or from the measure of the note picked.

Typing over notes keeps their rhythm, unless he picks another length first, and what they carry
(a slur, a bowing, a word).

S slurs the note just written to the one before (again after the next note, and it grows), the one
picked to the next, or all that's selected; when that's slurred already, it takes it off, as every
mark does. V and N are up and down bow, H a fermata, `<` and `>` hairpins, Shift with S, N, V, O and
T staccato, tenuto, accent, strong accent and trill (as in MuseScore); the Marks row has them all,
and the dynamics. `/` and then a letter (or a piano key, or a place on the staff) is a grace note
before the note he's on; `/` twice takes its grace notes off.

Ctrl or ⌘ with L types words under the notes: Space goes on to the next note, `-` too when the word
goes on, `_` when it's held; ← → go along, ↑ ↓ to another verse, and a line that's pasted goes a
syllable to a note (`Oh Su-san-na`). A click or a tap on a word or a chord opens it.

Shift with ← → selects by the note, with Ctrl or ⌘ too by the measure; Ctrl or ⌘ with C, X, V and A
copy, cut, paste and select everything, from one tune to another as well. R writes the measure just
finished again (in the middle of one, the last note; with something picked or selected, that, right
after it), and again each time it's pressed. What's copied goes in at the line, over what's there: at
the start of a measure whole measures take the place of whole measures, with their chords.

With the mouse, dragging along the music selects, a double click takes the measure, and Shift and
a click selects up to there (on the note he's on, it adds a note to it). A finger does the same,
or is held down for the measure, and the round grips change what's selected. Two piano keys
pressed together, there or on a MIDI keyboard, are a double stop.

Key changes the signature and leaves the notes on their lines; Transpose moves every note and
chord to another key, the near way unless that goes off a fiddle, or by an octave.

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

More than one staff or voice.

Tests: `tests/notation.test.mjs`, `tests/notation-select.test.mjs`, `tests/notation-marks.test.mjs`,
`tests/notation-sync.test.mjs` and `tests/notation-tools.test.mjs`; `tests/notation-page.mjs` is what
they share.
