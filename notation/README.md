# Notation Station (`/notation/`, `/studio/notation/`)

Kyle's notation editor: tunes on one staff or several (up to eight), each with a second voice if it
needs one, rhythms on a line, a drum set, strums and body percussion, with chord symbols, words, slurs, slides, bowings,
fingers and other marks, noteheads, dynamics, repeats, endings, sections, D.C., D.S. and codas, another key, time
signature, tempo or clef along the way, note names, tab, chord shapes, and playback, saved as MusicXML for
the site's other tools (and Noteflight, MuseScore), as ABC, the text that tune sites use, and as MIDI files.
The same editor is on two pages: Kyle's, in the studio, and one for everyone, at `/notation/`.

- `tune.js`: what a tune is, and every change the editor makes to it. No page and no sound. A
  measure's events always fill it, so writing a note takes the place of what was there and rests
  make up the difference; a note too long for its measure goes on into the next, tied. Each staff, and
  a second voice on one, is a line of music: `line(tune, v)` gives one as if it were a tune by itself,
  and what changes notes takes that. What changes measures takes the tune, and changes every line.
- `staves.js`: which staff each line is on, its clef, its name and its sound; adding and taking out
  staves and second voices. A second voice with nothing in it is let go when he leaves it.
- `marks.js`: what a note can carry besides its pitches: marks (staccato, bowings, trills, tremolos, breaths…), what its
  head is, slurs, slides, dynamics and hairpins, grace notes, fingers and words. It goes with the note when it's moved, copied,
  barred again or played over. When a barline cuts the note, a breath stays where it ends and a tremolo is on all of it.
- `form.js`: the shape of a tune: where its sections start, the signs and words that send players
  back and on, double bars, words over a staff, and the order its measures are played in.
- `names.js`: what the notes are called and their colors, worked out from the tune. `tab.js`: which
  string and fret each one is on. `holes.js`: which holes a recorder or a tin whistle covers for it.
  `chords.js`: the shapes for its chords, and how they're drawn; `shapes.js`: the row of them over the
  music. `look.js`: the View menu, which has all of these.
- `readers.js`: a tune as somebody reads it: one player's part, for what they play, or written for a clarinet
  or anyone else in a band or an orchestra.
- `song.js`: a tune's words as a song sheet has them, verse by verse and line by line, each with its chords. `songsheet.js`
  sets that out, on paper or on the screen. `underlay.js` is the other way round: words as they're written, laid under the notes.
  `syllables.js`: a word's syllables; `syllables-en.js`, which it gets when it's wanted, is what it knows about English.
  `chordsheet.js`: the chords that are written over those words, put on the beats. `chart.js`: chords with no words, a measure at a time,
  read from text, or a tune's own as a chart of them, which `grid.js` sets out in rows and draws, on paper or on the screen.
  `numbers.js`: chords as steps of the key. `astext.js`: a chart, or a song's words and chords, as text to paste somewhere.
- `harmony.js`: which chords go with a tune. `accompany.js`: a part to go with it: a bass line, a left hand,
  a harmony or a bordun. `arrange.js`: the Arrange menu, which has these. `round.js`: a tune as a round.
- `xml.js`: a tune as MusicXML (`toXML`). Pickups and the second half of a split measure are
  `implicit`, as the Old Time Corner counts them; a measure of its own length gets a time signature.
  Each staff is a part, except those joined by a brace (a piano's), which are one. The first part is
  the tune, for the tools that want only that, so the chords are over it.
- `read.js`: a MusicXML file as a tune (`fromXML`), with what it couldn't keep, in words. It takes
  what other programs write: several parts, two voices on a staff, clefs that change, and instruments
  written higher or lower than they sound, which come in as they sound.
- `abc.js`: ABC as a tune (`fromABC`, by way of `read.js`), a tune as ABC (`toABC`), and which tunes are
  in a text (`tunesIn`).
- `midifile.js`: a MIDI file as a tune (`fromMidi`), all of it or some of its parts (`midiParts`), and a tune as a
  MIDI file (`toMidi`). `smf.js` has the bytes of one.
- `draw.js`: draws it with OpenSheetMusicDisplay (`lesson/vendor`), and finds the event, chord or
  word under a finger. `lines.js` keeps it to so many measures a line, four unless he says (fewer on a
  narrow screen), so the lines stay put while he types, and cuts a line in half when that's too much to
  fit. A section, or a coda, starts a line of its own. It also puts right what OpenSheetMusicDisplay does with signs and
  tempos (`setSigns`, `untangle`), and draws the slides, a tremolo's strokes, breaths and caesuras, and a tab's hammer-ons
  and pull-offs, itself (`drawJoins`). What every page that draws music needs put right is in `loadOSMD`
  (`lesson/score.js`): key signatures in modes, endings, and chords that come in while a note's held.
- `editor.js`, `editor.css`: the page. The blue band is on the note that keys and buttons change
  (the one just written, or picked); the red line is where the next note goes. When part of the
  tune is selected, that's blue instead, and keys and buttons are for all of it. `parts.js` has
  the pictures on the buttons. He's always on one line of music; in a second voice the band and the
  line are green.
- `tools.js`: the box that finds any tool by its name, and the keys. `called.js`: what else people call each one, and which some
  typing means.
- `box.js`: the box that chords, words, fingers and frets are typed in, over the music, and the ones for another clef, key, time
  signature or tempo. `piano.js`: the keys along the bottom. `neck.js` and `blocks.js`: what's there in place of them: the neck of the instrument a tab is for,
  and whole rhythms, a drum set's drums, or the few notes of an activity.
- `task.js`: an activity: what it can be set up with, and its rules, which the editor goes by on someone's
  copy; and how much of a tune that's written by ear is right. `activity.js`: the box that makes one.
  `found.js`: how much is right, on the music and in words.
- `sight.js`: sight-reading, and the menu of what's in it. `invent.js` makes up a tune out of the notes and rhythms there are.
  `levels.js`: which those are, by a level or one thing at a time, and how that goes in an address. `some.js`: the small piano
  and the pictures of rhythms to pick from, there and for an activity. `pick.js`: the lists of keys and time signatures.
- `playin.js`: playing music in along with a click, and the row and the pad he does it with. `dictation.js`:
  what he played as it would be written.
- `perform.js`: what a tune sounds like, as it's marked, every staff and the chords together: repeats,
  how loud, slurs, slides and staccato, trills, grace notes, swing. A second voice or a piano's other hand with
  no dynamics of its own goes by the one above it. `play.js` plays it, through `lesson/sound.js`. It
  tells an iPad that the page plays music (`navigator.audioSession`), or silent mode would mute it.
- `sounds.js`: the instruments a staff can have, from the site's recordings (`assets/sounds`), evened
  out so that none drowns another, and which is nearest to what another program's file asks for; what a
  rhythm can be tapped on (`HITS`), and what's in a drum set, and where on its staff (`KIT`), or done with hands and feet
  (`BODY`). `backing.js`: what the chord symbols and the strums sound like. `mix.js`: the Sound menu.
- `paper.js`: the box to print from. `print.js`: clean pages with only the music, on Letter paper, and with
  a QR code that opens the tune if that's asked for; worksheets; song sheets and chord charts. `cards.js`: measures as cards to cut out.
  `book.js`: several tunes. `picture.js`: the tune, or some measures of it, as a picture.
- `mp3.js`: the tune as an MP3, made in a worker (`mp3-worker.js`) by LAME (`assets/vendor/lame`,
  which the Recorder uses too).
- `midi.js`: a MIDI keyboard writes notes where the browser can hear one (Chrome, Edge and Firefox,
  not Safari, so not an iPad). The button isn't there where it can't.
- `store.js`: the tunes on this device (IndexedDB: `mwm-notation` for Kyle's, `mwm-tunes` for a
  visitor's).
- `link.js`: a whole tune as the text of a link. `share.js` is the box with that link and its QR code,
  to copy or send, a picture, an MP3, the MusicXML and MIDI files, the ABC, and its chart or words as text. A press on the code fills the screen
  with it, for a room to scan. `view.js` is a tune someone shared: to read, for whatever they play, play at any
  speed and print. `along.js` is what they can play along on, under it, and `ear.js` hears what they play of their own. `big.js` puts it all over the whole
  screen, and `cover.js` covers up measures there.
- `page.js`, `page.css`, `mini.js`: the public page and its tiles. `open.js`: opening files and what's been
  copied, on both pages. `starts.js`: what a new score can start as. `search.js`: what finds a tune, and
  `find.js`, its box over both lists.
- `from.js`: which tune, and which version of it, some music on the site came from.

## Finding a tool

**Find a tool** (`?`) finds anything in the editor by its name, or by what it's called in other programs and countries:
"pickup", "anacrusis" or "upbeat"; "hairpin"; "3/4"; "violin". Enter does it. It says each one's key, so the next time that's
quicker, and where its button is. "Measure 12", or only 12, goes there, "go to B" to a section, and "tempo 96" sets it. A list
(Key, Pickup, Tab) has what there is to choose in it. Small words and a wrong letter or two don't matter ("how do I add a slur",
"cresendo"). Till something's typed it has all the keys; or on a tablet with no keyboard, all the tools, by where they are.

- **It takes them from the page** (`gather` in `tools.js`): every button, list, box and menu in the editor's rows, as it is
  then. So a new one is in it by itself. One whose button says too little without its menu (Split) has its whole name in
  `data-tool`; what has no button is in `unseen`, in `editor.js`.
- **Other names are in `ALSO`** (`called.js`), as they'd be written, since the one that was typed is shown. A test checks that
  each is for a tool there is, and that every tool comes first for its own name.
- One of the tools in a row that's put away is done without it coming out. A menu opens, with More if that's what it takes.

## Keys

A to G write a note, near the last one and as the key signature reads; Shift adds it to the note
before. 2 to 7 are lengths, 32nd to whole (4 an eighth, as in MuseScore and Finale), for the next
note, or for the one picked. As in Noteflight, `[` and `]` make the note just written shorter and
longer, `.` dots it, `,` ties it on, K puts a chord over it (Space the next beat, Tab the next
measure; N.C., or nc, for none: nobody plays the chords from there to the next one), Shift with K suggests them all, and Space is a rest. T is a triplet, `;` any other group like one, `#` `-` `=` sharp, flat and natural, J the same note by another name (F♯ as G♭; for more than one, as the key has them, then all sharps, then all flats), ↑ ↓ a step (with
Ctrl or ⌘ an octave), P plays from the start, or from the measure of the note picked.

Typing over notes keeps their rhythm, unless he picks another length first, and what they carry
(a slur, a bowing, a word).

S slurs the note just written to the one before (again after the next note, and it grows), the one
picked to the next, or all that's selected; when that's slurred already, it takes it off, as every
mark does. V and N are up and down bow, H a fermata, `<` and `>` hairpins, Shift with S, N, V, O and
T staccato, tenuto, accent, strong accent and trill (as in MuseScore), Shift+R a tremolo or a drum roll, and `'` a breath
after the note, or after all that's selected. The Marks row has the ones that are wanted most, and the dynamics; the
others are in a menu at its end, **More**. A rolled chord takes two notes or more. `/` and then a letter (or a piano key, or a place on the staff) is a grace note
before the note he's on; `/` twice takes its grace notes off.

Shift+J parts the beam between the note he's on and the one before, or joins them; or makes one beam of all that's selected, and again a
flag for each, and again as the time signature has them (`beams.js`). A note only keeps what's different from that. Another
program's file keeps its own beams; ABC from anywhere else has the usual ones, since how it's spaced is seldom meant (ours says `%%beamed`).

`\` slides from one note to the next: the same two that S slurs, or all of those selected. Shift with it (`|`)
slides up into the note, from its grace note if it has one, or else from nowhere. Both are in the Marks row.

Ctrl or ⌘ with L types words under the notes, from the one he's on. At the end of the tune, that's where he left off; or its
first note, when it has no words yet, or for the next verse once he's got to the end with one. A word goes over as many notes as it has
syllables, and Space goes on to the next note. Backspace straight after puts it back on one note, and it stays on one from then on. Or he
splits it himself, with `-` where it goes on, and `_` when it's held. Notes that are slurred to are passed over, unless some of them have
words. ← → go along, and ↑ ↓ to another verse. A word can be dragged to another note, or taken to the next with Alt (⌥) and ← →; those
after it go too, as far as a note that has none. A whole song can be pasted (see Words, below).

I types fingers over the notes, and goes on by itself once a note has one for each pitch, from the lowest: 0 to 5, T (a thumb), p i m a,
L2 and H3 (a low second finger, a high third), `-` for none. A click or a tap on a word, a finger or a chord opens it.

L goes to the staff's second voice (stems down), under the note he's on, and U back to the first;
Alt (⌥) with ↑ and ↓ goes to the staff above or below. A click or a tap writes on the staff it's on,
and picks a note of either voice. The Staff menu has these, and the staff's name and clef (a guitar's treble
and a bass's bass clef are an octave down, with a little 8 under them, since what's written is what's heard), another
staff under it, a left hand (a bass staff joined to it) and taking it out. Copying, transposing by an
octave and playing what's selected are for the line he's on; Transpose to a key is for all of them.

Shift with ← → selects by the note, with Ctrl or ⌘ too by the measure; Ctrl or ⌘ with C, X, V and A
copy, cut, paste and select everything, from one tune to another as well. R writes the measure just
finished again (in the middle of one, the last note; with something picked or selected, that, right
after it), and again each time it's pressed. What's copied goes in at the line, over what's there: at
the start of a measure whole measures take the place of whole measures, with their chords. What's been copied anywhere else goes in the
same way: words, a chord sheet or a chart (see Chord sheets and charts, below), or a tune's ABC. Whichever was copied last is what's
pasted, and what's copied here is ABC anywhere else.

With the mouse, dragging along the music selects, a double click takes the measure, and Shift and
a click selects up to there (on the note he's on, it adds a note to it). A finger does the same,
or is held down for the measure, and the round grips change what's selected. Two piano keys
pressed together, there or on a MIDI keyboard, are a double stop, and Shift with a click on one adds
it to the note before.

Key changes the signature and leaves the notes on their lines; Transpose moves every note and
chord to another key, the near way unless that goes off a fiddle, or by an octave.

## Triplets, fives and the rest

T starts a triplet of the length that's picked (or the next shorter one there's room for) with the note he's on as its
first, and in one it lets it go. When notes are selected it's of those: three eighths, or a quarter and an eighth; six
eighths are two; five alike are a five.

- **`;`** opens a box for the others, as does the bracket in the Marks row or a press on the number over one: 5, 6, 7 and 9,
  and where the beat's in threes, 2 and 4. Any other can be typed: `5`, or `7:8` for seven in the time of eight (when that
  isn't said, `usual` in `tune.js` has what musicians take it to be). In one already, it changes how many there are in the
  same time.
- **What's in one** is as long as the rest of it, unless he picks a length first or changes a note's: a quarter and an
  eighth, a dotted eighth. Whatever there's room for before it ends.
- They come and go whole, so one that a barline would cut is let go. Letting go keeps every note there's room for, over
  rests that come after it too.
- An event a group starts on has `tup: 's'` for a triplet, or `'5:4'`. Its notes are written `d` long and `len` ticks to the
  nearest one; `moments` has when they really start, for playing and for files. A group inside another can't be written, and a
  file with one says so.

## Playing it in

**Play it in** (Shift with P), or **Tap it in** on a rhythm or a drum set, counts a measure and then
writes what he plays: on the piano, the neck, the drums or a MIDI keyboard, by the letters, or by tapping a
rhythm on Space or the pad (on a melody, that's the last note again, to put the right letters over
afterwards, which keeps the rhythm). It starts at the line, or the note he picked, and goes over what's
there as far as he plays; with something selected it stops at the end of that. The chords and the other
staves play along, as slowly as the Sound menu says. Two measures of nothing and it stops by itself. It's
all one thing to undo.

- **Nobody plays exactly on the beat** (`dictation.js`), so for each beat how far off his notes would be
  from a rhythm is weighed against how usual that rhythm is. Playing that's always early or late, as it
  is with a wireless speaker, is found and taken off. A quick tap is a beat, with rests after it; a note
  that's held is as long as it's held. Eighths that swing are written even, and turn on the tune's swing
  if it's the first music in it.
- Afterwards, until he does something else, a row says whether there are sixteenths or triplets in it. A press
  on either writes it again from what he played, with those or without. **Try again** goes back to before it.
- It was tuned with thousands of rhythms played unsteadily by a program: with every note 15 ms off, about
  what a good player is, nearly all measures come out as they were meant; at 30 ms, easy ones do. Do that
  again after changing what's usual there.

## The shape of a tune

The Form row has these. What starts a measure goes on the one the next note is in; what ends one, on
the one just written; with something picked, both are for that.

- **Section** (M) starts one, with the next letter; the letters after it move along, and close up
  when one is taken off. A click on a letter calls it something else ("Chorus"). In the Old Time Corner
  a section is a part.
- **Text** (W) is over the note he's on: "rit.", "Gently". Typing "Fine", "D.C. al Fine" or "Coda" there
  puts on the sign for it, so it's played.
- **𝄋, 𝄌, D.C., D.S., Fine, To 𝄌** and a double bar. A D.C. says "al Fine" or "al Coda" by itself, once
  there's one to go to. It's played as musicians do: back once, with the repeats left out (the last
  ending, if there are endings), to the Fine, or from To Coda to the coda.
- **3., 4.** are more endings, after the 1. and 2. beside the repeats, and **1×** is how many times through a repeat
  goes, up to nine: more than two is written over it ("3×"). A measure pressed into two endings is in one for
  both ("1.2."). Each ending goes back until the last time, by itself. The engraver reads only the first number of an
  ending, and plays any repeat twice, so `loadOSMD` in `lesson/score.js` puts that right for every page that
  draws music.
- **New line** (Enter) starts a line of music there. The View menu has how many measures go on a line,
  4 unless he picks another (`per`): fewer when that's too many to fit, and on a narrow screen.
- **From here** has the key, time signature and tempo from that measure to the next change, and the clef from the
  note he's on, or only for what he selected, with the one it was in after that. Another
  time signature bars the notes again up to there. The row over the music has what the tune starts in.
- **A click or a tap on a clef, a key, a time signature or a tempo** in the music opens a box to change it, right there:
  from that measure (or note) on, as in From here. What it was before that takes the change off. A time signature can
  be typed too, any there is (`11/8`, or just `34`).
- A change of clef (a measure's `clefs`) is for a staff, both voices of it, from a time on. The notes stay as they sound,
  or go octaves when they'd be off the new clef's page. It's drawn, and written in a file, in front of the next note, so one in the middle
  of a held note waits for the end of it. A drum set is all of a staff.
- **Start one here**, under Measure, puts a barline before the note he's on and bars what comes after again, for a MIDI
  file, or something played in, with its barlines a beat off. What's before it stays as it was; when that's less than a
  measure, it's the pickup.

Sections, text and changes go along when measures are added and taken out, and are kept in the file
and the link. A file that has another time signature for a measure or three has crooked measures, not
changes.

## Slowing down and speeding up

**rit.**, **accel.** and **a tempo** are words over the staff, in Form's **From here**, or typed with W (rall., ritardando, poco rit.,
molto accel. and the like too), and they're played (`easing.js`). One goes on evenly till the next, or another tempo, and is over at a
section, a repeat, an ending or a double bar; with nothing to end it, it changes for four measures and stays that way. Just before
another tempo that's the same way, it goes as far as that. Only the words are kept, so every file and link has them. A round, and what's
played along with a click to write down, stay in tempo.

## Credits

**Credits**, by the composer, has the subtitle, who wrote the words, who arranged it and whose copyright it is. They're at the top of a printed
page and at its foot, with a shared tune, and in files (`credit` and `creator` in MusicXML; `C:Words:`, `C:Arr.` and `C:Copyright:` in ABC).

## Under the music

There's a place for more verses, or where a tune is from, under the last line of music. It's on the
printed page (in two columns when the lines are short) and in a shared tune, and in the file, the ABC
and the link, but not in a picture. It's the tune's `below`: plain text, 4,000 characters at most.

## ABC

**Open MusicXML, MIDI or ABC** takes files, several at once, as does dropping them anywhere on the page. A book
of tunes shows a list of them, to pick one, or open them all (when there are 100 or fewer). **Paste ABC or
links** opens what's been copied from a page; Ctrl or ⌘ with V on the list of tunes does too, and in a tune it goes in at
the line (in a new one it's the tune, with its title and key). **Copy ABC** is in Share.

- ABC in the wild is untidy, and it's read the way its players mean it: barlines left out at the end of
  a line or in the middle of one, quotes that are words, fingers or how loud and not chords, a `-` between two
  different notes for a slur. A reel, a jig or a waltz that doesn't say how fast it is goes at a usual
  speed for one. What a tune says of itself (source, book, notes, other titles) goes under the music.
- What we write is plain: four measures a line, A>B for a dotted pair, and nothing only one program
  knows. A slide is `!~(!` and `!~)!`, as the ABC standard has it, and one up into a note is `!slide!`; a five in the time of
  four is `(5:4:5`, since not everyone takes `(5` for that; and fp, sfp, sf and fz, which it has no signs for, are words
  under the staff. Tab, swing, colors and volumes don't go along. It was checked
  with thousands of tunes there and back, and with another program's reader (abcjs), which is worth doing again after a
  change to it.

## MIDI files

A MIDI file only says when each key goes down and comes up, so how that's written has to be worked out (`midifile.js`).
When one has more than two parts, a box lists them, each with a button to hear it: they tap the ones they want, eight at
most, or open them all. **MIDI**, in Share, is the tune as it plays: repeats taken, eighths swung, a track for each staff.

- **When and how long** are each the likeliest of the places there are (`dictation.js` has where a note begins, as for what's
  played in; `measured` has where it ends). Files that programs make are read to the letter. In ones somebody played, notes a
  little early or late go where they were meant to, and fingers that let go early or late don't make rests or ties.
- **What a file doesn't say** comes from the notes: a pickup, the key when there's none (or only C, which some programs always
  say), what each note is called, the clef, a pianist's two hands, a second voice where something's held, swing, staccato
  and grace notes.
- **What can't be kept is said**: a tempo that never settles, words with no notes to go under, staves after the eighth, and rhythms
  that weren't played to a click, which are only roughly right. The barlines are where the file has them (Start one here,
  under Measure, moves them).
- It was checked by sending thousands of tunes and several hundred whole scores out and back, as they're written and as
  though they'd been played by hand, and with two hundred files from other places. Do it again after a change to it: 99 in 100
  measures came back just as they were, and 96 in 100 of those played by hand (12 thousandths of a second off, give or take).

## A new score

**New score**, beside New tune and New rhythm, has the staves ready for a piano, a guitar with its tab, a
choir, Orff instruments, a band and others (`STARTS`), each with its clef, name and sound. At `/notation/` each
has an address (`#new-orff`). When some of their own tunes are for other players than those, they come first:
"Like Winter Song" has the same staves, key, time and tempo, with nothing on them. A tune can be copied whole,
too, from its place on the list.

## Finding a tune

With more than eight tunes, a box over the list finds them by their title, who wrote them, their words,
or their key and time signature ("dorian", "6/8"). Two or more notes find the tunes with those in a row,
wherever they are, and show them there, in blue: letters (D F# A; just F is sharp or not), do re mi, or
how a rhythm is said (du du-de du, ta ti-ti ta). Barlines don't stop them, a note that's tied over is
one, and a rest stops only a rhythm. The box that the studio's other tools pick a tune in looks the same way.

## For teaching

The View menu shows, under every note, its letter, do re mi (do is the key's), how its rhythm is said
(du de, or ta ti-ti) or how it's counted, one of those at a time, and colors the notes as Boomwhackers
are. They're never typed: they follow the notes. They're the tune's own, so they're in its link and on
its printed page, but a file's music has none of them, only a note of which were on. In a shared tune
they're the reader's to change. The size of the music is there too, and stays with the device.

Share has **Picture**, the music alone for a slide: with something selected, only those measures, which
the buttons over a selection have as well. Print has a page with a QR code, to hear and slow down at
home, and cards.

**Present**, in the editor and on a shared tune, is for a projector: the music, as it's shown, with nothing else
round it. On a computer it takes the whole screen (F leaves that and goes back to it, Escape closes it), and
the screen stays awake.

- **It's as big as fits** (`fit` in `view.js`): all of the tune and the words under it; or the tune alone, with a full
  line of it on two if need be. When that would be too small to read across a room there are pages, with at
  least two lines on each. The arrows, Page Up and Page Down, or a clicker turn them, and as it plays they turn
  by themselves. The size in the View menu is only for that time; a press on it has it as big as fits again.
- **Cover** hides what's tapped, a measure or the title, for a class to sing it from memory. One more covers another
  one anywhere, All covers them all, and then the arrows or a clicker show them one after another. As it plays
  covers each one as the music gets to it, so they read ahead.

## Playing along

**Play along**, on a shared tune and on the big screen, has an instrument out under the music (`along.js`): a piano, as
much of one as the tune takes; bars, like a xylophone with only the tune's notes on it, colored and named as the
notes are; or what they've said they play in View, its neck or its fingerings, big. A drum set has its pads. Just the
music leaves it more room. What sounds is lit as it plays, a piano's left hand in green, and what comes next has a ring on it.

- They can play it too: by a tap, by the letters on a computer (the nearest one with that name; on the big screen F is
  for the full screen), or with a MIDI keyboard or drums.
- **Wait for me** has the music stay where it is until they've played what's next, however long that takes. All of a chord
  has to be played, in any order. What isn't it does no harm. A tap on a measure waits there, Loop keeps to those
  measures, and Play lets them hear it from there.
- **Mic**, beside it, listens to a real instrument or a voice, in any octave, and one of a chord's notes is enough.
  The button fills with how loud it is, and has the name of a note that isn't the one (as a clarinet or a horn reads
  it). For a recorder, or with just the music, Wait for me turns it on by itself.
- **It's measured in memory only, on the device: never recorded, kept or sent.** The microphone closes when the button,
  Wait for me or Play along is turned off, when the big screen comes up and when they go to something else.
- `ear.js` has Musician Maker's listener (`musician-maker/mic.js`) for the pitch and for when a sound begins. A note
  that's still ringing isn't the same one again: that takes a new beginning, a drop in the sound and a rise, or that note
  swelling. When there's no one pitch, as with a glockenspiel or a class, what got louder as something began is the note.
  Tried on the site's own recordings, tongued, bowed and plucked, it follows a tenth of a second after each note begins, and
  misses about one in a hundred. It can go one early when a long note swells and the same one is next.
- The address has what's out (`&on=bars`), so a link can come with it. Otherwise it's as they last had it, on that device.

## Activities

**Make an activity**, in Share, gives a tune out to be written in, with only what's picked for it: what to
do, in words; the notes (do re mi and the like where the key has them, the tune's own, or any, pressed on a
small piano or the drums); the rhythms, which are whole figures for a rhythm; what's written already that
stays (the measures with something in them, only their rhythm, or none of it); and how many measures, to 32
or as many as they like. It has a link and a QR code of its own. Try it opens it as they'll have it.

- **Whoever opens it writes in a copy**, on `/notation/`, with only those notes and rhythms out: a bar for
  each note, as on a xylophone with the others taken off, and colored and named as the View menu has the
  tune. A letter, a press on the staff and a note that's pulled go to the nearest there is. There's room
  for what fits in a measure, and nothing ties over into the next.
- **Their copy stays on their device**, with what it can be written with (`task`, `kept`). The link opened there
  again has the ones already begun, by the name they put on each, and a new one. Theirs is shared as any
  tune is, and that link is a plain tune.
- **`rules` in `task.js` has the last word.** The editor asks it where the next note goes and what fits, but
  whatever a change was made with, one that breaks a rule is taken back, and it says why (`wrong`).
- How it's set up is kept with the tune (`task`), for the next time, and goes to Kyle's other devices with
  it, but isn't in the tune's own link, a file or ABC.
- **By ear**, the first thing the box asks, has them write down the tune itself: all of it; its notes, with its
  rhythm there on one line; or its rhythm, on one line in whole figures. The notes and rhythms that takes are always
  out, and he can add more. He picks the measures they're shown: the first, to begin with, when there are more
  than four. One they'd have no way to write (notes together, a note held over a barline, a triplet or the like)
  is always shown.
  **Listen** (L) plays the tune, **Measure 3** (M) the measure the next note's for, or those that are selected,
  and **Play mine** (P) what they have. The band's on the whole measure as it plays, so it doesn't give the rhythm away.
  **Check** (Enter) marks each measure that has something in it: right when it sounds the same, however it's written, or
  only its rhythm, or its notes. A mark goes when its measure is changed. The answer is in their copy's `task`, not its
  music.
- **The link to what they wrote by ear says how much of it is right** (`found`), as the box they share it from tells them.
  Pasting in a class's links lists each student's, and **Copy results** has them all to paste in a spreadsheet. Opened, theirs
  has the marks on the music until it's changed. They aren't on the big screen, where a room would see them.
- **A class's links** can be pasted in together, out of an email or a document, on either page: to open one
  or all of them, or print them as a book without keeping any.

## Sight-reading

**Sight-reading**, over the list on either page, writes a tune nobody has seen, or with Rhythm for a staff, a rhythm.
**Another** (N) writes the next, in about a tenth of a second. It's a shared tune in every other way (`view.js`, with
`another`): its View, Sound, Play along, Loop and speed stay as they are from one to the next, so a class that waits for each
note goes on doing that.

- **What’s in it** has eight levels, from three notes by step in quarters and halves to anything on the staff with leaps and
  sixteenths. Or he picks for himself: the staff, key, time signature, how many measures, which notes, how far it goes from one
  to the next, and which rhythms. At a level, those say what the level has, and a change to one starts from there.
- **It sounds like a tune** (`invent.js`). Its rhythm comes first, in phrases, with measures that come again as a song's do.
  Then there's a note for each, and they're moved one at a time, a few thousand times, till it's as good a tune as it gets
  (`cost`): mostly by step, a leap turns back, strong beats have the notes of a chord that goes there, a phrase before the
  last is left open, and the last ends at home. The same number (`seed`) always makes the same one.
- **The address has what's picked** (`#read&staff=…`, `said` and `heard` in `levels.js`), and never which one it made: opened
  from a link or a bookmark, it writes a new one. Loaded again, or gone back to, it's the one that was there (its number is in
  the page's history). What an address says can be added to, never changed.
- **Share** asks who gets which: a different one each, or this one for everyone, which is a tune's link like any other.
- **On the big screen** the arrow or a clicker past the last page writes another, and the other way goes back over those there
  have been. What's in it is there too.
- **Print** has how many: up to thirty different ones, each with its number, one after another on the page; cards out of all of
  them; or a worksheet of each.
- **Edit a copy** puts the one on the page with his tunes, or a visitor's, to change it, keep it or make an activity of it.

## On paper

**Print** opens a box with the pages as they'll come out. It has the whole tune, or what's selected; with
more than one staff, every part together, one player's (`partOf` in `staves.js`: a piano's two hands are one),
or a page for each; as it's written, or for one of a band's or an orchestra's instruments, or a page for every one
of them (below); the music as big as keeps it to the fewest pages, or a size he picks; and a **QR code** that opens the
tune, where the link is short enough. Enter prints it, and the print window can save it as a PDF.

**Worksheet** has a line for a name at the top, and something to fill in: a line under each note for its
letter, do re mi, how its rhythm is said or how it's counted; a recorder's or a whistle's holes to color;
or the notes themselves, to be written on the empty staff from their names. Everything else the tune shows
is there too, so a recorder's fingerings with blank letters are a worksheet as well. **Answers** adds the
same page filled in.

**Cards** are its measures to cut out, one, two or four to a card and up to 16 cards to a page: only the
notes, each measure once, without the empty ones. A rhythm has no line. **Backs** puts the same card on
the other side of the paper with what its notes are called, or a recorder's fingerings, for printing on
both sides (turned over like the page of a book, "long edge").

**Print a book**, over the list in the studio and under it at `/notation/`, takes several tunes, in the
order they're picked (All takes the rest, from A to Z, or those the search finds). As many go on a page as
fit whole, or one to a page. It has page numbers, and a first page with its title and what's in it, and who
each is by.

## Words

A song's words can be pasted into the words box as they're written anywhere, and each syllable finds its note (`underlay.js`).

- **It's read as people write one** (`said`): verses with an empty line between them, `Verse 2`, `[Chorus]` or `3.`, `(x2)`, and
  `Chorus` alone where it's sung again. The tune's title is left out. Chords, over the words or in them, go over the notes. If the
  words have their hyphens already, those are where they're split.
- **Each verse goes under the one before**, from the note the box is on, by the order the tune's played in (its endings, D.C. and all). What's
  sung again to the same notes with the same words is only written once. Verses shorter than the tune go on through it and round again. The
  chorus' words may be given once, or not at all: a verse goes back to the notes of the last one when it's sung better there.
- **Nothing says which notes are held**, so it finds the best way to sing each line out of all there are (`fit`). A strong syllable
  goes on the beat, a line starts where a phrase does, slurred notes are held, and a verse goes as the others do. Its weights (`W`)
  were found by taking the words off 40 lines of chorales and 27 songs and laying them again: 94 in 100 of the chorales' syllables
  go back on their own notes, and 90 of the songs'. Do that again after changing any. Two words share a note only when there's no other
  way, and it says so when there's no room for some of them.
- **A word's syllables** (`syllables.js`) are learned patterns in English, since it isn't spelled as it's said: out of 9,755 words they
  weren't learned from, 97 in 100 have as many as they should. One that's wrong goes in `words`, in `syllables-en.js`. Spanish, French, German, Italian and Latin go by
  rules. Which it is, it tells by the small words. A word that can be sung with one fewer (`shorter`: wan-d'ring) is, where that fits better.

## Chord sheets and charts

Chords can be pasted in all at once too, from a song sheet with its words or from a chart with none: in the chord box, in the words
box, or right on the music with Ctrl or ⌘ with V (Paste, on an iPad). They go in from the measure he's on. From the end of the tune they're
for all of it, and then he can paste the next part.

- **A sheet** (`chordsheet.js`) has its chords in a row over the words, or in them (`[G]`). Which syllable each one is over says about when
  it comes, and it goes on a beat near there: a measure's first if it can, or its middle one. Where they go and where the words go
  are found together, since a syllable with a chord over it is most likely on a strong beat.
- **The words go in too** when the tune has none. In the chord box, or when they're there already, only the chords go in.
- **It may have been lined up in Word**, or have lost its spaces on the way (a web page can take them out). Then how the chords go with the
  notes says where they belong.
- **A chart** (`chart.js`) is a measure at a time: `D | G | A | D A`. It can also have spaces only, a stroke for each beat (`D / / A`),
  `%` for the measure before again, `x2`, repeat signs, endings (`1. A :| 2. D`) and what the parts are called. Between barlines, or in the chord
  box, its chords can be steps of the key (`I | IV | V7`, `1 | 4 | 5`), and they go in as chords in the tune's own. It's read each way that it could be, with the repeats and endings
  the tune has or written out, and the one that fits the tune best is it. A tune that's still empty gets as many measures as the chart has.
- **They're moved into the tune's key** when they go a good deal better with its notes there (`moving`), and it says so. When they could
  well be in its key already they're left.
- **The weights** (`W` in each) were found by taking the chords off 945 dance tunes, writing them out as people do, neatly and
  not, over made-up words, and putting them back: 99 in 100 come back on their own beats, 96 when they're not well lined up, and 77 when
  their spaces are gone. Of 315 sheets in another key, 312 are moved to the right one. All but one of 920 charts come back right. Do that
  again after changing any.
- **What a chord can be** is `KINDS` in `tune.js`: its MusicXML kind, the ways it's typed (Major7, Δ and M7 are maj7; `typed` has the
  rest) and its notes. A new one needs a shape in `music-tools/shapes.js` only if the easiest there is isn't the one people play.

## Song sheets

A tune with words under it is a song, too: its words, line by line, with each chord over the syllable it comes on. **Song
sheet**, in Print, has that on paper. **Words**, on a shared tune and on the big screen, has it in place of the music.

- **Nothing in the music says where a line ends**, so `song.js` finds it as people hear it: on a long note, before a rest,
  where the tune comes round again or another verse has it, when it's gone about as long as the others, and by capitals and
  commas, if that's what those are for in this song. Its weights (`W`) were found by trying them on 27 songs everyone knows, 26
  of which come out right, and on 319 chorales, whose lines are marked: 93 in 100 of those are found. Do that again after
  changing any.
- **He has the last word.** In Print, a press on a word starts a line there, or joins it to the line before if one starts
  there already. That goes for every verse with a word beginning on that note, until he presses the same note's word in
  another: that verse is different, then. Words that are pasted in lines stay in them. It's kept on the syllable (`nl`), in the
  link (`b`), and in a file as karaoke programs have it (`<end-line/>`), or in a MIDI file's words.
- **Every verse is there in turn**, as they're sung, through the repeats, endings and D.C. as many times as that takes. What
  they all share is the chorus, if there's enough of it, and a section's own name is what that part is called. On paper what
  comes again is only named.
- **A word has only the hyphens it's written with** (`hyphens`): a one-horse sleigh and E-I-E-I-O, but a mountain.
- **On paper** it's as big as it can be on the fewest pages, in one column or two, with the chords on every verse, only the
  first time through, or not at all. Its QR code opens the words.
- **On the screen** each word is lit as it's sung, and a press on one plays from there. Loop goes round the line that's
  pressed, from its first word, before the barline or not, in time (`performance` takes a place in a measure for that, and
  `stretch` in `songsheet.js` says which). An MP3 is of that line too. View has the chords to leave out.
- **On the big screen** the words are as big as fits, all together or a verse or two at a time. **One more** covers a word in
  every line, so a class sings a little more of it from memory each time through, and the arrows show them again a line at a
  time.
- The address says it's the words that are open (`&song=1`), so a link can open them.

## Chord charts

A tune's chords are a chart, too: a box for each measure, as they're read at a jam or by a class with ukuleles. **Chord chart**, in Print,
has that on paper. **Chart**, on a shared tune and on the big screen, has it in place of the music, and `&chart=1` in the address opens it.

- **What's in a box** (`chartOf` in `chart.js`) is what's on in that measure, new or not, down to the last that has anything in it. One
  that's split at a repeat is one box, a crooked one says how long it is, and a pickup's chord is before the first. Endings with the
  same chords as each other are only a repeat.
- **They're in rows of four** (`rowsOf` in `grid.js`), or of the tune's own Measures on a line when that's three, five or six. A part begins a
  row, a second ending is under the first, and one box left over goes on the row before. On a phone there are two to a row when a
  chord would be too small to read with four, or for Bigger.
- **The chords are as big as nearly all of them fit in at.** A long one takes some of the room of the others in its box, and only then is
  smaller. On paper they're as big as keeps it to a page, in rows of eight if that's a good deal bigger. **Beats** has a stroke for each
  beat there's no chord on.
- **On the screen** each chord is lit while it's on, a press on a box plays from there, and drawing across some loops them. On the big
  screen it's as big as fits, and boxes can be covered up like measures.
- **I IV V** and **1 4 5**, in View, have a tune's chords by the steps of its key, everywhere there are chords (`numerals`; `numbers.js`): as
  a harmony class writes them (V⁷, vii°), or as they're called at a jam (5⁷, 2m). They can be typed that way in the chord box
  whichever it is: `57` in D is A7. They count up the major scale, so a mixolydian tune has a ♭VII; only a minor key's numerals go
  by its own. In a file each chord keeps its name, and the tune says how they're shown.
- **Copy chart** and **Copy words and chords**, in Share, are plain text (`astext.js`) for a message or a document, and come back the same when
  they're pasted on a tune.

## Tab

The View menu puts a tab under the staff he's on, for a guitar, banjo, ukulele, mandolin, fiddle, bass
or mountain dulcimer, with its tuning and a capo, which are written over it when they aren't the usual
ones. The staff sounds like that instrument then. A tab is the same notes, so it follows them.

- **Where a note goes is worked out** (`places` in `tab.js`): low on the neck, open strings first, the
  hand moving no more than it has to, and one that's held on stays where it was. A note that's put on
  a string stays on that one (`str`, as fingers are kept). That counts only for the instrument and tuning
  it was done for (the staff's `strung`), and is there again when the tab goes back to those.
- **A banjo is tuned for the key** as old-time players do it, when its tab is chosen and when the tune
  goes to another key: open G for G and A, double C for C and D, sawmill for the modal tunes in G and A,
  with a capo on 2 for A and D. One that he has tuned or put notes on stays as it is.
- **Typing on it**: a click or a tap on a string opens a box there. A digit is written at once, as long
  as the length that's picked, and the next digit goes to the next note; after a 1 it can be the rest of
  10 to 19 (Space first, for a new note). ↑ ↓ go to another string of the same note, for a chord; ← →
  and Space go along; Ctrl or ⌘ with ↑ ↓ puts the note on another string that has it; W H Q E S T
  are the lengths, `[` `]` `.` `,` as ever, and on a dulcimer `+` is the half fret (6+). Slides go in as they're
  read, `2/4` and `/5`, and a capital H or P between two frets hammers on or pulls off (`joining` in `box.js`).
- **Notes that are joined are on one string**: a slide, with a finger down all the way if there's room (so not from or
  to an open string), and a slur, which is a hammer-on or a pull-off (`joins`). A fiddle's slurs are bowed, so they
  aren't. Nor are the slurs in a tune written without a tab, or for a fiddle, when someone reads it as tab for a guitar
  (`bowed`).
- **Neck** has the instrument along the bottom, with its strings in the tab's order and its frets
  numbered as the tab has them. A tap writes that note on that string, two at once are played together,
  and Shift with a click adds to the note before. It lights the note he's on, and what's playing.
- **A fiddle's tab** has fingers: 0 to 4, with L or H for one that's lower or higher than it usually goes
  (L2 and H3, as people type them). Which finger goes by the note's letter, so G♯ on the D string is H3 and
  A♭ is L4. A finger that's typed goes where the key has it (2 on the A string is C♯ in D, and L2 in G);
  then `+` and `-`, or ±, move it. What's above first position isn't on it.
- **A dulcimer's frets** skip notes, and are said as its players count them. A note there's no fret for
  (or that's below the lowest string of anything) isn't on the tab.

In a file a tab is a second staff of its part, as other programs have it, and theirs comes in as the
tab of the staff with the same notes, or as a staff of its own. The site's other tools get the music
without it. In a shared tune it's the reader's to choose, under the name of what they play.

## Fingerings

In the same list as the tabs are a recorder's fingerings (soprano or alto), and a tin whistle's (in D): a
picture under each note of the holes it covers, below its name if that's shown and above the words. They're
the Baroque (English) ones, and `holes.js` has them all; a pinched thumb, or one of the two little holes, is
half filled. A note that's held on has none, nor has one the instrument can't play. They're for the notes as
they're written, as these sound an octave higher. A staff has these or a tab, sounds like a flute with them,
and keeps them (`holes`) in the link and the file as it does a tab.

## For a band and an orchestra

A tune's notes are kept as they sound. In a shared tune's View menu, in Print, and over the sheet music in the Old Time
Corner, it can be written for a flute, a clarinet, a saxophone, a trumpet, a horn, a trombone, a tuba, a violin, a viola
or any of the others (`READERS` in `readers.js`), so that whoever plays it from that sounds right with everyone else.

- **It's in their clef and their key**, chords and all, never with more than six sharps or flats, and in the octave
  that has the fewest notes out of a student's reach. The reach is what sight-reading contests ask of a school band
  (their level 4), and first position on strings. A double bass's sounds an octave lower than it's written, as always.
- **What's only for another instrument isn't there**: tab, fingerings, chord shapes, a violin's fingers, a bow.
- **Whose part**: with several staves, someone who picks what they play has that instrument's own part, by what the
  staff is called or sounds like, or else the tune; and someone who picks a part has it as its player reads it, a
  clarinet's in B♭. Either can be changed. It still all plays, and the band goes along their part.
- **What they've picked is in the address** after the tune (`&for=clarinet&part=1`), a tab or fingerings too, so a link
  copied from there opens the same way, and so does the QR code on a printed part. The tune, and a copy to edit, are as
  they came.
- **Print** has a page for every band or string instrument at once, or for each part, for its own player. A PDF of one
  has the player in its name.

## Chord shapes

The View menu shows a shape for each of the tune's chords over the music, for a guitar, ukulele, banjo,
mandolin or piano, with a tuning and a capo. As the tune plays, the chord it's on is lit, and a tap
plays one.

- **The usual one comes first**, found by `music-tools/shapes.js`, which the Chord Finder uses too: in
  standard tuning the one in every chord book, and in any other the easiest to play. With a capo they're
  the shapes to play from it, under the chords' own names. D/F♯ has the F♯ at the bottom, where the
  instrument has a bass.
- A tap in the editor opens the others there are for that chord, and a place to type one: a fret, or x,
  for each string from the lowest (x32010, or 10 12 12 11 10 10). One he picks is kept with the tune
  (`own`); the rest are found again each time.
- They begin with the tuning and capo of the tab for the same instrument, if there is one. A banjo's
  are for the key, and go with it as its tab does.
- They're on the printed page under the title, in a picture, and in the link. A file only has a note of
  them, for here. In a shared tune they're the reader's to choose.

## Arranging

The Arrange menu suggests chords for a tune and writes parts to go with it, for what's selected or for all
of it. Each is one thing to undo.

- **Chords** (Shift with K): the few of the key that most tunes need, or the others too. If his own stop well
  before the end, it goes on from there. Every half measure (a whole one in 3/4, a beat in 2/4) is weighed
  with each chord: how the notes fit it, where in its section it is, and which chords come before and
  after. `harmony.js` has the weights, which were found by trying them on the chords that some thousand dance
  tunes, and the songs everyone knows, are played with: the songs come out as they're usually played nine tenths
  of the time. Try them on some again after changing any.
- The chord box has the four that fit there best. A tap writes one and plays the measure, and the box stays for
  another. On a touch screen the keyboard stays away till he taps the field.
- **Parts** go on a staff of their own under the tune: roots and fifths for a bass, as low as one plays; the chords, moving as
  little as they can, for a piano's left hand; the tune's rhythm a third from it, or a sixth, a fourth or a
  fifth where that's in the chord; or a drone on home and the fifth for a xylophone, together (a bordun) or in
  turn. A bass line and a left hand need chords, and write them if there are none. One asked for again goes
  over the one there was. When chords are suggested again they go by the tune, not by these.

## Rhythms and drums

**New rhythm** beside New tune starts four measures on one line, with no key. Under Clefs in the Staff
menu, **Rhythm** shows any staff that way: only what its rhythm is, tapped on rhythm sticks, or another
of the things in the Sound menu. Its notes keep their pitches, so pressed again it's a melody again.

- Along the bottom are whole figures to tap in, the ones there are in that time signature, about in the
  order they're learned, with what each is said like when the View menu shows that. One goes in at the red
  line, in one step to undo. On a computer Q writes a quarter, and E H W S an eighth, half, whole and
  sixteenth; with Shift, a rest.
- **Drum set** is a clef. A note there is one of `KIT`'s, where most books and programs have it, and
  nothing else can be written. The pads are along the bottom, and those pressed together are struck
  together. By letter, F is the bass drum, C the snare, G the hi-hat, B the crash and E D A the toms;
  `#` is the other way to play one (an open hi-hat), ↑ ↓ go from one drum to another. An open hi-hat
  rings till the next hi-hat. Another clef's notes become the drums nearest to them.
- A key has nothing to do with either, so transposing leaves them alone, and music with only those has
  none to set.
- **Body percussion** is another: snap, clap, pat and stamp, from the top of the staff down as Orff teachers write them, each
  in the space that has its letter (E C A F). Names, in View, has the words under them.
- In a file they're unpitched notes, as other programs have them, with each thing struck named by its
  MIDI drum. Another program's part for drums comes in as a drum set or body percussion, or as a rhythm when it's all on
  one thing. In ABC they're `clef=perc` with a `drummap`. A file or ABC has only a rhythm's rhythm.

## Noteheads and strums

What a note's head is is one of its marks (`HEADS` in `marks.js`), so it goes along with the note as they all do.

- **An x** (X) is a clap, or a word that's spoken: it has no pitch, and is heard as a clap, or a tap with a word under it. A
  **ghost note** is in parentheses (`(`) and half as loud. A diamond is only how a note looks.
- **A slash** (Shift with X) strums the chord that's on. Over a rest it's one for each beat of it, and he goes on after them, so
  pressed again it's the next measure. It has no pitch of its own: on the page, in a file and in ABC it's in the middle of the
  staff. The tune still has the note it was, for when it's one again.
- **Add strums**, in the Staff menu, puts a staff of them under the tune, on one line: a rhythm whose sound is `STRUM`, where every
  note is a strum. D and U write one down and one up, and that's what's under them (a file has a bow's marks for it, as guitar
  books do). X is one that's muted. Along the bottom are whole measures of them, then a beat or so at a time. With some measures
  selected a pattern goes in all of them, and they stay selected, to try another.
- **Who strums** (`strummer` in `backing.js`) is the staff's own instrument, if that's a guitar, a ukulele or a banjo, and else
  whoever plays the tune's chords. It's the chord's shape that View shows, or the usual one. The hand goes down on the beat and up
  between, where it isn't marked, and on its way up catches only the highest strings. Nobody else plays the chords in those measures.
- **In a file** they're noteheads as other programs have them (`slash`, `x`, `diamond`), and theirs come in as these.

## Sticks

**Sticks**, in View, draws a staff's notes with only their stems and beams (a half and a whole note keep their heads), on no staff,
as Kodály teachers write a rhythm. On a melody it puts do re mi under them, as there's nothing else to say which notes they are.

- It's only how they're drawn (`onlySticks` in `lines.js`): the notes, the sound and a file's music are as they were. The staff
  has it (`sticks`), so a melody can be over a rhythm in sticks. A new note is the same as the last one, and ↑ ↓ move it.
- Eighths are beamed two and two there and on a rhythm, as they're said.
- They're on paper, on cards, on the big screen and in sight-reading too. A worksheet that asks what a melody's notes are puts
  them back on the staff.

## Sound

The Sound menu has an instrument and a volume for each staff, and for whoever plays the chords (a
guitar, a piano, a ukulele or nobody); swing; a round; and how it's played back: slower or faster, on a loop,
with clicks, and a measure of them first. All but the last are the tune's own, kept in its file (as
other programs have them, apart from who plays the chords) and its link, and undone like anything
else. A staff that's named Fiddle sounds like one, unless it has had another sound picked for it.

The chords go boom-chuck, as the time signature does: the bass has the root and the fifth in turn (or
what's under the slash, then the root), two to the measure in 4/4, and a strum comes after each. They
start with the first chord, change wherever the next one is written, and ring on the tune's last note.
There are other ways (`STYLES` in `backing.js`, the tune's `chordsStyle`): boom-chucka (an up-strum after each chuck),
down-up strums, fingerpicking, a chop on the off-beats, and chords that are held. In double time (`chordsTwice`) they go
twice as fast and the tune doesn't: a boom and a chuck on every quarter note in 4/4, for old-time tunes written in eighths.

Swing is for eighths in time signatures of quarters and halves. Triplets and the like stay even.

Everybody waits a beat after a caesura, and a breath is taken out of the end of its note. A tremolo's strokes are as fast
as it says, and three are as fast as hands go. fp and sfp drop at once, on what can (`swell`): a bowed, blown or sung note
gets louder and softer as it's held, under a hairpin too.

A slide glides at the end of its note, and what's slid or slurred into isn't plucked, bowed or tongued again: it comes
in under the end of the one before (`flows` in `sounds.js` says how, `SOFT` in `play.js`). A piano, a harp or
bars can't do either, so a slide there runs through the notes between.

In a shared tune the menu is the listener's: turning the tune down to play it over the chords
changes nothing for anybody else, nor in a copy they make.

**A round** has two, three or four voices, so many measures apart, each going through it so many times. How far
apart starts as what sounds best: every measure is weighed with those that would be sung with it.

- A number over the staff is where the first voice has got to when each one comes in: with a pickup, on theirs.
  In a file it's a number in a circle, and what the round is is in a field of our own.
- Only the first staff is sung that way. The other staves, the chords and the clicks go along with it till the
  last voice is done. Nothing is held at a fermata or stops at a caesura, or the voices would part.
- Each voice has a band going along with it, in its number's color. The page follows the first that's still
  singing. What's selected plays by itself.

**Loop** goes round the tune. In the editor it's what's selected that plays, and goes round: whole
measures with the chords and the other staves, and anything less by itself. In a shared tune, with Loop
on, a press on a measure goes round that one. Handles at its ends take in more (or a mouse dragged over
some does), and a press somewhere else takes it there, as long as it was. **Faster each time** goes round
5% faster every time, up to full speed.

**An MP3** is in Share (of what's selected, when something is) and in a shared tune's Sound menu (of
what's looped). It's as the tune sounds just then, at the speed it's playing and with the same clicks;
the box it opens in can change those, and has it up to six times through. It's made on the device, a
good deal faster than it plays (`render` in `play.js`), and has its title and composer in it for a
music app to show.

## For everyone

`/notation/` is the editor for visitors. The first time it opens on an empty tune, which is kept once
there's something in it; after that, on their tunes.

- **Fewer tools** (`simple` in `editor.js`): the lengths, a dot, a rest, sharps and flats, moving a
  note, key, time and tempo, with the piano always out and its keys named. More brings out the rest
  and is remembered on that device. Every key on the keyboard works either way.
- **Nothing is sent.** A visitor's tunes stay in their browser (Safari clears a site it hasn't been
  to for a week, unless it's been added as an app), and a shared tune is all in its link, after the
  `#`, which a browser never sends to a site. Whoever has the link can read it, play it, print it
  and make a copy of their own; the tune it came from doesn't change, and a link doesn't change when
  the tune does.
- **A link opens for as long as someone has it.** `link.js` says what its text means. That can be
  added to, never changed: `tests/notation-public.test.mjs` has one from when links began, which
  has to open the same for good. Whatever a link says is checked before it's a tune.
- A tune's link is 150 to 1,000 characters. Under 1,200 it gets a QR code (longer, and a phone
  can't read it off a screen).

## In the studio

- **Every device** (`studio/notation/sync.js`): tunes sync through `/studio/api/notation/`, a private
  R2 bucket behind Kyle's sign-in, by the same `studio/sync.js` as cue sheets. A tune that's open
  here and changed there opens again as it is now.
- **Earlier versions** (`studio/notation/versions.js`): the Worker keeps a tune as it was left before
  each rest of ten minutes or more, one every half hour of steady work, and whatever lost when two
  devices had both changed it; the last forty (`recordsApi` in `worker/index.js`). Going back to
  one can be undone, and keeps the one it takes the place of.
- **From the public page** (`studio/notation/public.js`): it's Notation Station and his is Mr. Washburn Notation
  Station, and each has its own tunes. Bring over, there when the public page has some in this browser that his
  hasn't, copies them.
- **Folders** (`studio/notation/folders.js`): kept with the tune (`folder`), so they sync with it; one is
  there while something's in it. Organize, on each tune and over an open one, also puts it with a song of
  the planner (`song`), which then has a 🎼 in the planner's catalog and in Lists that opens it
  (`class/pieces.js`; a song's cards in the Class app's decks can do the same, and a slide can play it, `class/tunes.js`), and sends it to the Old Time Corner as a new tune or for one that's there, to check
  and publish. The plan is never written from here: a newer copy of a plan wins, and could undo planning
  on another device.
- **What to write next** (`studio/notation/suggest.js`), over the list: a planner song in rotation with no tune
  put with it, or an Old Time Corner tune with no sheet music and none here of its title. Write it (or Just the
  rhythm, for a rhyme) starts one with its title and song. Skip puts it behind the rest, on this device. Remove
  takes it out on every device (`passed` in `sync.js`, one record each); Removed puts it back.
- A record's `u` is its version, for sync, and `updated` is when its music last changed: putting it in a
  folder makes a new `u` and not a new `updated`, so the other tools don't offer an Update. When one device
  changed the music and another where it's kept, both stay (`merge` in `sync.js`).
- **The other tools** (`studio/notation/from.js`): Old Time Corner, Name That Tune, Hall of Fame and
  Lesson pages have From Notation Station beside their file button. It gives them the tune as a
  MusicXML file, and `from` (`<id>.<version>`) to keep with it, so they can link back to the tune
  and show Update once it has changed. Update keeps what's set in the tool (a name, a picture).
- **A step of a lesson** in the Courses takes the tune itself, as a link has it (`courses/steps.js` shows it with
  `view.js`), so it has its tab and fingerings, and playing along.
- **The Old Time Corner's chords** (`studio/oldtime/tune.js`): the title, key, parts, chords and form
  are read from the tune for whatever isn't there yet. Update does it again for what's still as
  the tune had it; what Kyle has changed there stays, until he presses Fill in from the tune.
- **Record** (`studio/notation/record.js`, `cut.js`, `takes.js`): Kyle plays the tune that's open, rep after rep, for
  the Old Time Corner. The Old Time Corner's README says how (Recording in Notation Station). Not on a phone's
  width.

Tests: `tests/notation.test.mjs` and every `tests/notation-*.test.mjs`; `tests/notation-page.mjs` is what they share.
