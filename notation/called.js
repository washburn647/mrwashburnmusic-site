/* What people call each tool, here and in other programs and countries, and which ones some typing means (tools.js is the box they
   type in). Pure, like tune.js. */

/* Other names for each tool, by the one on its button. The one that was typed is shown beside it, so each is as it would be written; and for what's
   in a box of its own (Share, Print), what's in there. */
export const ALSO = {
  Title: 'name', Composer: 'by, author, music by', Credits: 'subtitle, lyricist, arranger, copyright', Subtitle: 'second title, dedication', 'Words by': 'lyricist, lyrics, poet, author', 'Arranged by': 'arranger', Copyright: '©, rights, license, public domain', Share: 'link, QR code, picture, image, PNG, MP3, audio, recording, MIDI file, ABC, plain text, activity, assignment, export, email, send, download',
  'Download MusicXML': 'export, save, file, MuseScore, Sibelius, Finale, Noteflight, Flat, backup', Print: 'PDF, paper, worksheet, cards, flash cards, song sheet, lead sheet, chord chart, parts, large print',
  Present: 'big screen, projector, full screen, smart board, cover, show, chord chart, song sheet',
  // The staff
  Staff: 'stave, instrument, clef', 'Staff name': 'instrument name, label', 'Treble clef': 'G clef', 'Bass clef': 'F clef', 'Alto clef': 'C clef, viola', 'Tenor clef': 'C clef, cello',
  'Treble clef, octave down': 'tenor voice, guitar, G clef with an 8', 'Bass clef, octave down': 'F clef with an 8, string bass', 'Drum set': 'drum kit, percussion, drums', 'Body percussion': 'snap, clap, patsch, pat, stamp, Orff, hands and feet', 'Rhythm staff': 'one line, percussion, clapping, unpitched',
  'Second voice': 'layer, voice 2, lower voice, two parts, divisi, stems down', 'Add a staff': 'instrument, part, new stave, duet, score', 'Add a left hand': 'grand staff, piano, two hands, brace', 'Add strums': 'strum pattern, strumming, down and up, rhythm guitar, ukulele, D DU UDU', 'Take out this staff': 'delete, remove the instrument',
  // The tune
  Key: 'key signature, mode', Transpose: 'change key, move it higher or lower, shift', 'Up an octave': '8va, higher', 'Down an octave': '8vb, lower', Respell: 'enharmonic, change the spelling, sharp to flat, flat to sharp, another name for the note',
  'Time signature': 'meter, metre, beats in a measure', Pickup: 'anacrusis, upbeat, lead-in, partial measure', Tempo: 'speed, BPM, beats per minute, metronome mark',
  Arrange: 'accompaniment, harmonize, add parts', 'Suggest…': 'add chords, harmonize, find chords, accompaniment', 'Take out the chords': 'delete, remove', 'Bass line': 'accompaniment', 'Left hand': 'accompaniment, piano',
  'Harmony above': 'descant, thirds, second part', 'Harmony below': 'alto, thirds, second part', Bordun: 'drone, Orff, open fifth, accompaniment', 'Broken bordun': 'drone, Orff, accompaniment',
  // Sound and looks
  Sound: 'instrument, mixer, playback', volume: 'loud, quiet, mix, mute', Swing: 'shuffle, jazz', 'Chord style': 'accompaniment, backing, boom-chuck, strum, fingerpicking, picking, chop, comping', 'Chord speed': 'double time, accompaniment, backing', Slower: 'practice speed, playback', Faster: 'practice speed, playback', Speed: 'practice speed, playback', Loop: 'over and over, keep playing',
  'Faster each time': 'practice, speed up', Click: 'metronome', 'Count in': 'metronome, countdown', Round: 'canon',
  View: 'layout, show, note names', 'A B C': 'note names', Names: 'words, snap, clap, pat, stamp, labels', 'Do re mi': 'solfa, movable do, note names, Kodály', 'Du de': 'Gordon, counting', 'Ta ti-ti': 'Kodály, counting', '1 & 2 &': '1 e and a, count the beats', Sticks: 'stick notation, Kodály, no noteheads, stems only, rhythm sticks, rhythm', Colors: 'colours, Boomwhackers, bells, chroma, rainbow',
  'I IV V': 'Roman numerals, chord numbers, chord functions, chord analysis', '1 4 5': 'Nashville numbers, chord numbers',
  Tab: 'tablature, frets, fingerings, recorder, tuning, capo', 'Chord shapes': 'chord diagrams, chord boxes, fingering charts, frets, tuning, capo', 'Measures on a line': 'measures per line, bars per system, layout, spacing',
  Smaller: 'zoom out, size', Bigger: 'zoom in, size', Size: 'zoom', Piano: 'keyboard, keys', Neck: 'fretboard, fingerboard', MIDI: 'MIDI keyboard, piano, plug in', 'Play it in': 'record, live, real time, perform', 'Tap it in': 'record, live, real time, clap',
  'Under the music': 'verses, notes, more words, credits, directions',
  // Notes
  Whole: 'whole note, semibreve', Half: 'half note, minim', Quarter: 'quarter note, crotchet', Eighth: 'eighth note, quaver', '16th': 'sixteenth note, semiquaver', '32nd': 'thirty-second note, demisemiquaver',
  Dot: 'dotted note', Triplet: 'three, tuplet', Rest: 'silence, quarter rest, pause', Flat: 'accidental, lower', Natural: 'accidental, cancel', Sharp: 'accidental, raise', Tie: 'tied notes, hold, curved line', Slur: 'legato, phrase mark, curved line, hammer-on, pull-off',
  'Down a step': 'lower, move the pitch', 'Up a step': 'higher, raise, move the pitch', 'Repeat the last measure': 'same again, duplicate, simile', Paste: 'insert', Copy: 'duplicate', Picture: 'image, PNG, screenshot, slide', 'Take out the note': 'delete, erase, remove, clear, backspace',
  Chord: 'chord symbol, chord name, N.C., no chord, Am7, guitar chords, lead sheet, chord sheet, chord chart, paste chords, Roman numerals, chord numbers', Lyrics: 'words, verse, syllables, hyphens, text under the notes, sing, paste words', 'Repeat from here': 'repeat sign, start a repeat', 'Repeat back': 'repeat sign, end a repeat',
  'First ending': '1st ending, volta, first time bar', 'Second ending': '2nd ending, volta, second time bar', 'Third ending': '3rd ending, volta', 'Fourth ending': '4th ending, volta', Play: 'listen, hear, playback', Undo: 'take back, mistake', Redo: 'do it again',
  // Marks
  Staccato: 'short, dot over the note, articulation', Tenuto: 'held, line over the note, articulation', Accent: 'stress, emphasis, articulation', 'Strong accent': 'marcato, hat, articulation', 'Down bow': 'bowing, down strum, downstroke', 'Up bow': 'bowing, up strum, upstroke', Fingers: 'fingering, finger numbers',
  Trill: 'tr, ornament, shake', Mordent: 'ornament', Turn: 'ornament, gruppetto', Fermata: 'pause, hold, bird’s eye', 'Grace note': 'acciaccatura, appoggiatura, crushed note, flam, ornament', Tuplet: 'quintuplet, sextuplet, duplet, five, seven',
  Beam: 'join eighth notes, break the beam, flags, connect, separate', Slide: 'glissando, portamento', 'Slide in': 'scoop, bend', Breath: 'breath mark, comma, breathe', Caesura: 'railroad tracks, cut off, grand pause', Staccatissimo: 'wedge, very short', Portato: 'mezzo-staccato, articulation', 'Inverted mordent': 'pralltriller, upper mordent, ornament',
  'Inverted turn': 'ornament', Harmonic: 'flageolet, open', 'Rolled chord': 'arpeggio, strum', 'Tremolo, one stroke': 'slash', 'Tremolo, two strokes': 'slashes', 'Tremolo or roll': 'drum roll, buzz, slashes', 'Clap or spoken': 'x notehead, cross, rap, speech, hand clap, dead note, muted, chop, unpitched',
  Strum: 'rhythm slash, slash notation, comping, chord on each beat, guitar, ukulele', Parentheses: 'ghost note, brackets, optional note', 'Diamond note': 'harmonic notehead', 'More marks': 'ornaments, tremolo, articulations',
  ppp: 'as quiet as can be, dynamics', pp: 'pianissimo, very quiet, dynamics', p: 'piano, quiet, soft, dynamics', mp: 'mezzo piano, dynamics', mf: 'mezzo forte, dynamics', f: 'forte, loud, dynamics', ff: 'fortissimo, very loud, dynamics', fff: 'as loud as can be, dynamics',
  fp: 'forte-piano, dynamics', sfp: 'sforzando-piano, dynamics', sf: 'sforzando, dynamics', sfz: 'sforzando, dynamics', fz: 'forzando, dynamics', Louder: 'crescendo, hairpin, dynamics', Softer: 'diminuendo, decrescendo, hairpin, dynamics, quieter',
  Marks: 'articulations, ornaments, dynamics', Form: 'structure, signs, navigation',
  // Its shape
  Section: 'rehearsal mark, rehearsal letter, A part, B part, verse, chorus', Text: 'expression, direction, words over the staff, dolce', 'Slowing down': 'rit., ritardando, rallentando, slower, tempo', 'Speeding up': 'accel., accelerando, faster, tempo', 'Back to the tempo': 'a tempo', 'New line': 'line break, system break, layout, next line', Segno: 'the sign', Coda: 'the sign', 'D.C.': 'da capo, back to the beginning',
  'D.S.': 'dal segno, back to the sign', Fine: 'the end, stop', 'To Coda': 'jump', 'Double bar': 'barline, bar line', 'Times through': 'play it again, how many times, three times, repeat count', 'From here': 'change, partway',
  'Key from here': 'key change, modulation, new key', 'Time signature from here': 'meter change, new time signature, mixed meter', 'Tempo from here': 'tempo change, new tempo', 'Clef from here': 'clef change, new clef',
  // Measures
  'Select the measure': 'highlight', 'Add a measure before': 'insert, new', 'Add a measure after': 'insert, new, more', 'Delete the measure': 'remove, take out', 'Start a measure here': 'barline, bar line', 'Split the measure': 'pickup in the middle, half', 'A beat shorter': 'irregular, crooked', 'A beat longer': 'irregular, crooked',
  'Select everything': 'highlight, all',
  // What there is to choose
  '4/4': 'common time, C', '2/2': 'cut time, alla breve', '3/4': 'waltz', '6/8': 'jig', '9/8': 'slip jig', Fiddle: 'violin', 'Fiddle tab': 'violin', 'Bowed bass': 'double bass, string bass', Bass: 'upright bass, string bass', Glockenspiel: 'bells', 'Plucked strings': 'pizzicato', 'String section': 'strings, orchestra',
  Kalimba: 'thumb piano', 'French horn': 'horn', Saxophone: 'sax', 'Hand drum': 'frame drum', Cymbals: 'crash', 'Mountain dulcimer tab': 'lap dulcimer', 'Tin whistle fingerings': 'penny whistle', 'Alto recorder fingerings': 'treble recorder',
};
/* Words that say what to do with something, not what. */
const FILL = new Set('a an the of to in on for my this it is do does how i can you we want with and make put add get set use change write turn where what'.split(' '));

/* Some text as its words, two ways: B♭ minor is bb minor, as it's typed, and b flat minor. */
const typedAs = (text) => text.replace(/♭/g, 'b').replace(/♯/g, '#').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’.]/g, '').split(/[^\p{L}\p{N}#/&]+/u).filter(Boolean);
const saidAs = (text) => typedAs(text.replace(/♭/g, ' flat').replace(/♯/g, ' sharp'));
/* All that it could be found by. A measure's a bar, too. */
const words = (text) => [...new Set([...typedAs(text), ...saidAs(text)].flatMap((x) => (/^measures?$/.test(x) ? [x, x.replace('measure', 'bar')] : [x])))];
const known = (name, of) => ALSO[name] ?? (of ? undefined : ALSO[name.replace(/ .*/, '…')] ?? ALSO[name.split(':')[0]] ?? ALSO[name.split(': ')[1]]) ?? '';

/* How well a word that was typed goes with a list of them: 2 when it's one, 1 when one begins with it. A misspelled one is a few that it could be. */
const fits = (word, list) => (Array.isArray(word) ? Math.max(...word.map((x) => fits(x, list))) : list.includes(word) ? 2 : list.some((x) => x.startsWith(word)) ? 1 : 0);
/* All of what was typed, next to a name: 3 when it's that, 1 when that begins with it. */
const whole = (all, name) => Math.max(...[typedAs(name), saidAs(name)].map((x) => x.join(' ')).map((x) => (x === all ? 3 : x.startsWith(all) ? 1 : 0)));

/* How many letters are wrong in a word, next to the beginning of another (or two that have changed places), or if it's a short one, all of it: up to most.
   The first letter's right. */
function wrong(word, other, most) {
  if (word[0] !== other[0]) return most + 1;
  let before = [], was = Array.from({ length: other.length + 1 }, (_, k) => k);
  for (let i = 1; i <= word.length; i++) {
    const row = [i];
    for (let j = 1; j <= other.length; j++) row.push(Math.min(row[j - 1] + 1, was[j] + 1, was[j - 1] + (word[i - 1] !== other[j - 1]), i > 1 && j > 1 && word[i - 1] === other[j - 2] && word[i - 2] === other[j - 1] ? before[j - 2] + 1 : 99));
    before = was;
    was = row;
  }
  return Math.min(most + 1, ...(word.length < 5 ? was.slice(-1) : was.slice(Math.max(0, word.length - most))));
}

/** Finds tools by what they're called. list: [{ name (what's on it), also (more names for it, as on it), place (the menu or the row it's in),
    of (it's one of the things there are to choose for that) }]. Returns seek(typed) → [{ tool, by }], the likeliest first; by: the other name it was
    found by, if it wasn't its own. */
export function seeker(list) {
  const tools = list.map((tool) => {
    const { name, also = '', place = '', of = '' } = tool;
    return { tool, own: words(name), more: `${known(name, of)}, ${also}`.split(', ').filter((x) => x.trim()).map((says) => ({ says, words: words(says) })), at: words(`${of || place} ${of && known(of)}`) };
  });
  const every = [...new Set(tools.flatMap((t) => [...t.own, ...t.more.flatMap((m) => m.words), ...t.at]))];

  /* How well a tool goes with the words: { n (how many of them it has), score, by }. */
  function rate({ tool, own, more, at }, want) {
    const all = want.flat().join(' ');
    let n = 0, score = 0, its = false, by = null, most = 0;
    for (const word of want) {
      const a = fits(word, own), [b, says] = more.reduce((best, m) => { const is = fits(word, m.words); return is > best[0] ? [is, m.says] : best; }, [0]), c = fits(word, at);
      if (a || b || c) n++;
      if (a || b) its = true;
      score += Math.max(a && 4 + 3 * a, b && 1 + 2.5 * b, c && 1.4 * c);
      if (!a && b > most) { most = b; by = says; }
    }
    // One of the things to choose is only for its own name.
    if (tool.of && !its) return { n: 0 };
    const phrase = Math.max(...more.map((m) => whole(all, m.says)), 0);
    return { n, score: score / want.length + 5 * whole(all, tool.name) + 2 * phrase + (own.length < 4 ? 0.5 : 0) - (tool.of ? 0.5 : 0), by: own.some((x) => want.flat().some((y) => x.startsWith(y))) ? null : by };
  }
  const rated = (want) => tools.map((t, k) => ({ ...rate(t, want), k, tool: t.tool })).filter((x) => x.n);
  const sorted = (some) => some.sort((a, b) => b.n - a.n || b.score - a.score || a.k - b.k).map(({ tool, by }) => ({ tool, by }));

  return (typed) => {
    let want = typedAs(typed);
    if (!want.length) return [];
    const full = () => { const some = rated(want); return some.filter((x) => x.n === want.length); };
    let some = full();
    if (some.length) return sorted(some);
    // Without the small words; then with what's spelled another way put right; and then as many of them as there are.
    if (want.some((x) => !FILL.has(x))) want = want.filter((x) => !FILL.has(x));
    want = want.map((word) => {
      if (fits(word, every) || word.length < 4) return word;
      const most = word.length > 6 ? 2 : 1, near = every.map((x) => [x, wrong(word, x, most)]).filter(([, by]) => by <= most), least = Math.min(...near.map(([, by]) => by));
      return near.length ? near.filter(([, by]) => by === least).map(([x]) => x) : word;
    });
    some = full();
    if (!some.length) { const all = rated(want), best = Math.max(0, ...all.map((x) => x.n)); some = all.filter((x) => x.n === best); }
    return sorted(some);
  };
}
