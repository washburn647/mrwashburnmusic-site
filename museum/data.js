/* The museum's rooms and exhibits. Each exhibit names the module that plays it and that
   module's settings; the facts are the placard. Pitches are MIDI numbers (60 = middle C).
   For a transposing instrument, `written` is how far the written note sits above the sound.
   `vibrato` (bowed, wind and brass) adds vibrato to samples recorded without it: how many cents
   either way, and how much the level moves with it (Sustain in audio.js). The violin, viola and
   double bass samples have vibrato already, and the clarinet, French horn and tuba usually play
   without it. `size` is how big the real instrument is, for its plaque in the gallery:
   [centimetres, which way]. A room's `intro` is the text on the wall as you walk in. */

export const ROOMS = [
  { id: 'keyboard', name: 'Keyboards', hue: '#C9824A',
    intro: 'Every instrument in this room has keys. When you press one, something happens inside. In a piano a little hammer strikes a string, in a harpsichord a quill plucks it, and in an organ air flows through a pipe.' },
  { id: 'strings', name: 'Strings', hue: '#B5653A',
    intro: 'These instruments sing when you bow, pluck, strum or even hammer their strings. Long, thick strings play low notes, and short, thin ones play high notes. Try the violin, and then try the double bass!' },
  { id: 'woodwinds', name: 'Woodwinds', hue: '#5E7D4F',
    intro: 'When you blow into a woodwind, the air inside the tube starts to shake. Covering holes with your fingers makes the tube longer and the note lower. Every one of them has a reed except the flute. The harmonica’s are little strips of brass, and it doesn’t need a tube at all.' },
  { id: 'brass', name: 'Brass', hue: '#C99A2E',
    intro: 'Brass players buzz their lips into a little cup-shaped mouthpiece. Valves or a slide make the tube longer for low notes, and tighter lips make the high ones.' },
  { id: 'percussion', name: 'Percussion', hue: '#4F6E8A',
    intro: 'If you hit it, shake it or scrape it, it’s percussion! Some of these play tunes, like the timpani and xylophone. Others keep the beat, like the snare drum and cymbals.' },
  { id: 'world', name: 'Around the world', hue: '#9A5A7A',
    intro: 'Here you’ll find drums, bells and shakers from Africa, Cuba and Brazil, plus the kalimba, a thumb piano. In a band, each one plays its own small part, and the parts fit together into one groove.' },
];

export const EXHIBITS = [
  {
    id: 'piano', name: 'Piano', room: 'keyboard', play: 'keys',
    size: [180, 'long'],
    opts: { sound: 'piano', lo: 21, hi: 108, look: 'piano', start: 48 },
    clef: 'grand',
    facts: [
      'When you press a key, a little felt hammer inside jumps up and strikes steel strings.',
      'It has 88 keys. That’s 52 white ones and 36 black ones.',
      'Its full name is pianoforte, which means “soft-loud” in Italian, because it can play both.',
      'Bartolomeo Cristofori built the very first piano in Italy, around the year 1700.',
    ],
    range: [21, 108],
  },
  {
    id: 'harpsichord', name: 'Harpsichord', room: 'keyboard', play: 'keys',
    size: [230, 'long'],
    opts: { sound: 'harpsichord', lute: 'harpsichord-lute', lo: 29, hi: 89, look: 'harpsichord', start: 48 },
    clef: 'grand',
    facts: [
      'It looks like a piano, but nothing strikes the strings. A tiny quill plucks each one, like a guitar pick.',
      'Every note comes out equally loud, no matter how hard you press the key.',
      'On many harpsichords the colors of the keys are swapped, with dark naturals and pale sharps.',
      'Bach and Handel wrote music for it in the 1700s, before the piano took its place.',
    ],
    range: [29, 89],
  },
  {
    id: 'organ', name: 'Organ', room: 'keyboard', play: 'keys',
    size: [250, 'tall'],
    opts: { sound: 'organ', lo: 36, hi: 96, look: 'organ', start: 48 },
    clef: 'grand',
    facts: [
      'Its sound comes from air blowing through pipes, so a note keeps going for as long as you hold the key.',
      'Pressing harder won’t make it louder. Instead, the player pulls knobs called stops to add more pipes.',
      'Big church organs can have thousands of pipes, and even a keyboard you play with your feet!',
      'The one here is an electric organ with drawbars, the kind you hear in gospel, rock and jazz.',
    ],
    range: [36, 96],
  },
  {
    id: 'violin', name: 'Violin', room: 'strings', play: 'bowed',
    size: [60, 'long'],
    opts: { arco: 'violin', pizz: 'violin-pizz', strings: [55, 62, 69, 76], tapes: [2, 4, 5, 7], span: 12 },
    clef: 'treble',
    facts: [
      'The violin is the smallest member of the string family, and it plays the highest notes.',
      'Its four strings are tuned to G, D, A and E.',
      'There are no frets to show where the notes are, so violinists learn to find each one by ear.',
      'The bow is strung with horsehair. Players rub it with rosin so it grips the string.',
    ],
    range: [55, 100],
  },
  {
    id: 'viola', name: 'Viola', room: 'strings', play: 'bowed',
    size: [66, 'long'],
    opts: { arco: 'violas', pizz: 'viola-pizz', strings: [48, 55, 62, 69], tapes: [2, 4, 5, 7], span: 12 },
    clef: 'alto',
    facts: [
      'The viola is a little bigger than a violin, and its voice is deeper and warmer.',
      'Its strings are tuned to C, G, D and A.',
      'Viola music uses the alto clef, where middle C sits right on the middle line.',
    ],
    range: [48, 88],
  },
  {
    id: 'cello', name: 'Cello', room: 'strings', play: 'bowed',
    size: [124, 'tall'],
    opts: { arco: 'cello', pizz: 'cello-pizz-solo', strings: [36, 43, 50, 57], tapes: [2, 3, 4, 5], span: 12, vibrato: { cents: 22 } },
    clef: 'bass',
    facts: [
      'Cellists play sitting down, with the cello resting on a metal spike called an endpin.',
      'Its strings are C, G, D and A, one octave lower than the viola’s.',
      'Its range is a lot like a person’s singing voice, from a deep bass up to a high tenor.',
    ],
    range: [36, 81],
  },
  {
    id: 'bass', name: 'Double bass', room: 'strings', play: 'bowed',
    size: [185, 'tall'],
    opts: { arco: 'bass', pizz: 'bass-pizz', strings: [28, 33, 38, 43], tapes: [2, 3, 4, 5], span: 12 },
    clef: 'bass', written: 12,
    facts: [
      'The double bass is the biggest member of the string family, and it plays the lowest notes.',
      'Its strings are E, A, D and G, the same as the lowest four strings on a guitar.',
      'Its music is written an octave higher than it sounds.',
      'In jazz, bass players usually pluck the strings instead of using the bow.',
    ],
    range: [28, 67],
  },
  {
    id: 'guitar', name: 'Guitar', room: 'strings', play: 'guitar',
    size: [100, 'long'],
    opts: { sound: 'guitar', strings: [40, 45, 50, 55, 59, 64], frets: 12 },
    clef: 'treble', written: 12,
    facts: [
      'A guitar has six strings, tuned E, A, D, G, B and E from lowest to highest.',
      'When you press a string down behind a fret, you make it shorter, and the note goes up.',
      'Each fret raises the note a half step. Go up twelve frets and you’ve gone up a whole octave.',
      'This is a classical guitar, with nylon strings. Guitars with steel strings sound brighter.',
    ],
    range: [40, 83],
  },
  {
    id: 'electric-guitar', name: 'Electric guitar', room: 'strings', play: 'guitar',
    size: [98, 'long'],
    opts: { sound: 'electric-guitar', strings: [40, 45, 50, 55, 59, 64], frets: 12, chords: 'guitar', look: 'electric' },
    clef: 'treble', written: 12,
    facts: [
      'Its body is solid, with no sound hole, so on its own it’s very quiet.',
      'Magnets called pickups turn the vibrating strings into an electric signal, and an amplifier makes it loud.',
      'It has steel strings, tuned just like any other guitar: E, A, D, G, B and E.',
      'You can hear it in rock, blues and pop music all the way back to the 1950s.',
    ],
    range: [40, 83],
  },
  {
    id: 'electric-bass', name: 'Electric bass', room: 'strings', play: 'guitar',
    size: [115, 'long'],
    opts: { sound: 'electric-bass', strings: [28, 33, 38, 43], frets: 12, look: 'bass' },
    clef: 'bass', written: 12,
    facts: [
      'It has four thick strings, tuned E, A, D and G, just like the double bass.',
      'It usually plays one note at a time, and it plays the lowest part in the band.',
      'Bass players and drummers listen closely to each other to make the groove.',
      'Its music is written an octave higher than it sounds.',
    ],
    range: [28, 55],
  },
  {
    id: 'banjo', name: 'Banjo', room: 'strings', play: 'guitar',
    size: [95, 'long'],
    opts: { sound: 'banjo', strings: [67, 50, 55, 59, 62], frets: 12, chords: 'banjo', look: 'banjo', short: { string: 0, from: 5 } },
    clef: 'treble', written: 12,
    facts: [
      'The banjo’s body is really a drum, with a skin (or plastic) head stretched over a round frame.',
      'It came to America with enslaved West Africans, and it grew from instruments like the akonting.',
      'The fifth string is a short one. It starts at the fifth fret and always rings a high G.',
      'Bluegrass and old-time players pick it very fast, with metal picks on their fingers.',
    ],
    range: [50, 79],
  },
  {
    id: 'ukulele', name: 'Ukulele', room: 'strings', play: 'guitar',
    size: [53, 'long'],
    opts: { sound: 'ukulele', strings: [67, 60, 64, 69], frets: 12, chords: 'ukulele', look: 'ukulele' },
    clef: 'treble',
    facts: [
      'A ukulele has four nylon strings, tuned G, C, E and A.',
      'The G string is tuned high, so the strings don’t go in order from low to high.',
      'Immigrants from Madeira, an island that belongs to Portugal, brought it to Hawaii in 1879. Its name may mean “jumping flea.”',
      'Its chords are easy to learn, so it makes a great first instrument.',
    ],
    range: [60, 81],
  },
  {
    id: 'mountain-dulcimer', name: 'Mountain dulcimer', room: 'strings', play: 'mountain-dulcimer',
    size: [90, 'long'],
    opts: { sound: 'mountain-dulcimer', strings: [50, 57, 62] },
    clef: 'treble',
    facts: [
      'It comes from the Appalachian Mountains, where people have made and played it since the 1800s.',
      'You lay it flat across your lap, press the strings with one hand and strum with the other.',
      'You usually play the tune on one side while the other strings hum along. Those humming notes are called drones.',
      'Its frets skip some notes, so it’s easy to find a tune without hitting a wrong one.',
    ],
    range: [50, 86],
  },
  {
    id: 'hammered-dulcimer', name: 'Hammered dulcimer', room: 'strings', play: 'hammered-dulcimer',
    size: [110, 'wide'],
    // twelve treble courses (as they sound right of their bridge; a fifth higher on the left)
    // and eleven bass; a scale starts at each marked one
    opts: {
      sound: 'hammered-dulcimer',
      treble: [61, 62, 64, 66, 67, 69, 71, 72, 74, 76, 77, 79],
      bass: [55, 57, 59, 60, 62, 64, 65, 67, 69, 70, 72],
      marked: [55, 60, 62, 67, 72, 77],
    },
    clef: 'treble',
    facts: [
      'You don’t pluck this one. You strike its strings with two light wooden hammers.',
      'It shares a name with the mountain dulcimer, but the two are built and played in very different ways.',
      'A bridge splits the long strings in two, so each one plays a different note on either side.',
      'It has cousins all over the world, like the santur in Iran, the yangqin in China and the cimbalom in Hungary.',
    ],
    range: [55, 86],
  },
  {
    id: 'harp', name: 'Harp', room: 'strings', play: 'harp',
    size: [185, 'tall'],
    opts: { sound: 'harp', low: 36, strings: 33 },
    clef: 'grand',
    facts: [
      'A concert harp has 47 strings and is taller than most grown-ups.',
      'The red strings are all Cs and the dark ones are Fs. That helps the harpist find their place.',
      'It has seven pedals, one for each letter name. Each pedal makes every string with that letter flat, natural or sharp.',
      'When you sweep your hand across the strings, that’s called a glissando.',
      'Try Penta! The pedals tune every string to the pentatonic scale, so any glissando you play will sound good.',
    ],
    range: [36, 91],
  },
  {
    id: 'flute', name: 'Flute', room: 'woodwinds', play: 'wind',
    size: [67, 'long'],
    opts: { sound: 'flute', kind: 'flute', vibrato: { cents: 16, amp: 0.08 } },
    clef: 'treble',
    facts: [
      'The flute has no reed. You blow across a hole, the way you’d blow across the top of a bottle.',
      'It’s made of metal, but it’s still a woodwind.',
      'If you blow faster air, the same fingers play a note an octave higher.',
      'People have found flutes carved from bone that are more than 40,000 years old!',
    ],
    range: [60, 96],
  },
  {
    id: 'clarinet', name: 'Clarinet', room: 'woodwinds', play: 'wind',
    size: [66, 'long'],
    opts: { sound: 'clarinet', kind: 'clarinet' },
    clef: 'treble', written: 2, flats: true,
    facts: [
      'The clarinet has one reed, which vibrates against the mouthpiece.',
      'Its register key jumps the note up a twelfth (an octave and a fifth) instead of an octave.',
      'This clarinet is in B♭, so when it reads a C, the note you hear is B♭.',
    ],
    range: [50, 89],
  },
  {
    id: 'oboe', name: 'Oboe', room: 'woodwinds', play: 'wind',
    size: [65, 'long'],
    opts: { sound: 'oboe', kind: 'oboe', vibrato: { cents: 14, amp: 0.04 } },
    clef: 'treble',
    facts: [
      'The oboe uses two thin reeds tied together, which vibrate against each other.',
      'Before a concert, the whole orchestra tunes to the oboe’s A.',
      'Most oboists carve their own reeds by hand.',
    ],
    range: [58, 93],
  },
  {
    id: 'saxophone', name: 'Saxophone', room: 'woodwinds', play: 'wind',
    size: [85, 'tall'],
    opts: { sound: 'tenor-sax', kind: 'sax', vibrato: { cents: 18, rate: 5.2, amp: 0.03 } },
    clef: 'treble', written: 14, flats: true,
    facts: [
      'Adolphe Sax invented it in the 1840s and named it after himself.',
      'It’s made of brass, but it counts as a woodwind because it uses a reed.',
      'This one is a tenor sax in B♭. It sounds a ninth lower than the written note.',
      'You can hear it in jazz, marching bands, pop and rock.',
    ],
    range: [44, 76],
  },
  {
    id: 'bassoon', name: 'Bassoon', room: 'woodwinds', play: 'wind',
    size: [134, 'tall'],
    opts: { sound: 'bassoon', kind: 'bassoon', vibrato: { cents: 12, amp: 0.03 } },
    clef: 'bass',
    facts: [
      'The bassoon plays the lowest notes of the usual woodwinds. Like the oboe, it has a double reed.',
      'Its wooden tube is about 8 feet (2.5 meters) long, folded in half so you can hold it.',
      'The reed sits on a curved metal tube called the bocal.',
      'Bassoonists press lots of keys on the back with both thumbs.',
    ],
    range: [34, 75],
  },
  {
    id: 'harmonica', name: 'Harmonica', room: 'woodwinds', play: 'harmonica',
    size: [10, 'long'],
    opts: {
      sound: 'harmonica', vibrato: { cents: 7, amp: 0.08 },
      blow: [60, 64, 67, 72, 76, 79, 84, 88, 91, 96],
      draw: [62, 67, 71, 74, 77, 81, 83, 86, 89, 93],
    },
    clef: 'treble',
    facts: [
      'You can play it breathing out or breathing in, and each way gives you a different note.',
      'Inside are twenty little brass reeds, two for each hole.',
      'You hear it in blues, folk and country music. Some players call it a harp.',
      'It was one of the first instruments played in space! Astronaut Wally Schirra played “Jingle Bells” on one in 1965.',
    ],
    range: [60, 96],
  },
  {
    id: 'trumpet', name: 'Trumpet', room: 'brass', play: 'brass',
    size: [48, 'long'],
    opts: { sound: 'trumpet', fundamental: 46, partials: [2, 3, 4, 5, 6, 8], valves: [2, 1, 3], look: 'trumpet', vibrato: { cents: 10, amp: 0.03 } },
    clef: 'treble', written: 2, flats: true,
    facts: [
      'The sound starts with your lips, buzzing into the mouthpiece.',
      'Tighten your lips, and the same tubing plays a higher note.',
      'Each valve adds more tubing. Valve 2 lowers the note a half step, valve 1 a whole step, and valve 3 a step and a half.',
      'This trumpet is in B♭, so when it reads a C, the note you hear is B♭.',
    ],
    range: [52, 82],
  },
  {
    id: 'horn', name: 'French horn', room: 'brass', play: 'brass',
    size: [60, 'long'],
    opts: { sound: 'horn', fundamental: 29, partials: [2, 3, 4, 5, 6, 8, 9, 10, 12], valves: [2, 1, 3], look: 'horn' },
    clef: 'treble', written: 7, flats: true,
    facts: [
      'It has about 12 feet (almost 4 meters) of tubing, all coiled up into a circle.',
      'The player rests their right hand inside the bell.',
      'Its high notes are very close together, so a horn player’s lips have to be very exact.',
      'This horn is in F. It sounds a fifth lower than the written note.',
    ],
    range: [34, 77],
  },
  {
    id: 'trombone', name: 'Trombone', room: 'brass', play: 'brass',
    size: [115, 'long'],
    opts: { sound: 'trombone', fundamental: 34, partials: [2, 3, 4, 5, 6, 8], slide: true, look: 'trombone', vibrato: { cents: 9, rate: 5, amp: 0.03 } },
    clef: 'bass', flats: true,
    facts: [
      'Instead of valves, it has a slide with seven positions. Each one is a half step lower than the one before.',
      'The slide can glide smoothly from one note to the next. That’s called a glissando.',
      'Its name means “big trumpet” in Italian.',
    ],
    range: [40, 77],
  },
  {
    id: 'tuba', name: 'Tuba', room: 'brass', play: 'brass',
    size: [90, 'tall'],
    opts: { sound: 'tuba', fundamental: 22, partials: [2, 3, 4, 5, 6, 8], valves: [2, 1, 3, 5], look: 'tuba' },
    clef: 'bass', flats: true,
    facts: [
      'The tuba is the biggest member of the brass family, and it plays the lowest notes.',
      'This tuba has about 18 feet (5.5 meters) of tubing.',
      'Its fourth valve lowers the note by five half steps.',
    ],
    range: [28, 58],
  },
  {
    id: 'drums', name: 'Drum set', room: 'percussion', play: 'kit',
    size: [150, 'wide'],
    facts: [
      'One drummer plays the whole set, using both hands and both feet!',
      'The bass drum and the hi-hat are played with pedals under the drummer’s feet.',
      'The cymbals are made of bronze.',
    ],
  },
  {
    id: 'timpani', name: 'Timpani', room: 'percussion', play: 'timpani',
    size: [90, 'tall'],
    clef: 'bass', flats: false,
    facts: [
      'They’re also called kettledrums. Each one is a big copper bowl with a drumhead stretched across the top.',
      'Pressing the pedal tightens the head and raises the note. Letting it up loosens the head and lowers the note.',
      'Orchestras usually have four, from about 32 inches (81 cm) across down to about 23.',
    ],
    range: [38, 57],
  },
  {
    id: 'snare', name: 'Snare drum', room: 'percussion', play: 'perc', opts: { kind: 'snare' },
    size: [36, 'across'],
    facts: [
      'Metal wires called snares stretch across the bottom head. They give the drum its buzz.',
      'A roll is lots of quick strokes that blend together into one long sound.',
      'You’ll find it in marching bands and in orchestras.',
    ],
  },
  {
    id: 'bassdrum', name: 'Bass drum', room: 'percussion', play: 'perc', opts: { kind: 'bassdrum' },
    size: [90, 'across'],
    facts: [
      'It’s the biggest drum in the orchestra. You can feel its boom as well as hear it!',
      'It’s played with a big, soft beater.',
      'To stop the sound, the player rests a hand on the head.',
    ],
  },
  {
    id: 'cymbals', name: 'Cymbals', room: 'percussion', play: 'perc', opts: { kind: 'cymbals' },
    size: [46, 'across'],
    facts: [
      'Crash cymbals come in pairs, and the player swings them together.',
      'Pressing them against your chest stops the sound. That’s called a choke.',
      'A suspended cymbal hangs on a stand. You can play a roll on it with soft mallets.',
      'Cymbals are made of bronze, which is a mix of copper and tin.',
    ],
  },
  {
    id: 'triangle', name: 'Triangle', room: 'percussion', play: 'perc', opts: { kind: 'triangle' },
    size: [20, 'tall'],
    facts: [
      'It’s a steel bar bent into a triangle, with one corner left open.',
      'It hangs from a string, because holding it in your hand would stop it ringing.',
      'To play a roll, the beater taps quickly back and forth inside one corner.',
    ],
  },
  {
    id: 'tambourine', name: 'Tambourine', room: 'percussion', play: 'perc', opts: { kind: 'tambourine' },
    size: [25, 'across'],
    facts: [
      'A tambourine is a small frame drum with metal jingles set into the rim.',
      'You can tap it, shake it, or rub your thumb around the edge.',
      'Drums like it are played all over the world, from Brazil to the Middle East.',
    ],
  },
  {
    id: 'gong', name: 'Gong', room: 'percussion', play: 'perc', opts: { kind: 'gong' },
    size: [80, 'across'],
    facts: [
      'A gong is a big bronze disc. Gongs were first made in East and Southeast Asia.',
      'After you strike it, the sound swells up, and then it fades away very slowly.',
      'The biggest gongs are wider than a grown-up is tall!',
    ],
  },
  {
    id: 'sleigh-bells', name: 'Sleigh bells', room: 'percussion', play: 'hand',
    size: [30, 'long'],
    opts: { parts: [{ sound: 'sleigh-bells', shape: 'sleigh', size: 1.1 }] },
    facts: [
      'They’re small metal bells with a loose ball inside each one, on a strap or a handle.',
      'Shake them for a jingle, or tap the handle for one crisp ring.',
      'People hung them on horses’ harnesses so everyone could hear a sleigh coming.',
    ],
  },
  {
    id: 'glockenspiel', name: 'Glockenspiel', room: 'percussion', play: 'keys',
    size: [70, 'long'],
    opts: { sound: 'glockenspiel', lo: 79, hi: 108, look: 'glock', start: 79 },
    clef: 'treble', written: -24,
    facts: [
      'Its name is German for “bells play.”',
      'The player strikes its steel bars with hard mallets.',
      'It sounds two octaves higher than its music is written.',
    ],
    range: [79, 108],
  },
  {
    id: 'xylophone', name: 'Xylophone', room: 'percussion', play: 'keys',
    size: [120, 'long'],
    opts: { sound: 'xylophone', lo: 65, hi: 108, look: 'xylo', start: 72 },
    clef: 'treble', written: -12,
    facts: [
      '“Xylo” is the Greek word for wood, and its bars are made of hard rosewood.',
      'The tubes under the bars are called resonators, and they make it louder.',
      'It sounds an octave higher than its music is written.',
    ],
    range: [65, 108],
  },
  {
    id: 'marimba', name: 'Marimba', room: 'percussion', play: 'keys',
    size: [240, 'long'],
    opts: { sound: 'marimba', lo: 45, hi: 96, look: 'marimba', start: 55 },
    clef: 'treble',
    facts: [
      'Wide wooden bars with long resonator tubes give it a deep, warm sound.',
      'Players often hold two mallets in each hand.',
      'It’s the national instrument of Guatemala.',
    ],
    range: [45, 96],
  },
  {
    id: 'congas', name: 'Congas', room: 'world', play: 'hand',
    size: [76, 'tall'],
    opts: { parts: [{ sound: 'conga', shape: 'drum', rate: 1.08, name: 'Conga' }, { sound: 'conga', shape: 'drum', rate: 0.86, size: 1.12, name: 'Tumba' }] },
    facts: [
      'Congas are tall wooden drums from Cuba, played with your hands.',
      'Their roots go back to drums brought from Africa, especially from the Congo.',
      'Players often play two or three at once, each one tuned to a different note.',
      'Slapping the edge sounds different from letting your palm ring in the middle. Try both!',
    ],
  },
  {
    id: 'bongos', name: 'Bongos', room: 'world', play: 'hand',
    size: [20, 'across'],
    opts: { parts: [{ sound: 'bongo-high', shape: 'bongo', size: 0.85, name: 'Macho' }, { sound: 'bongo-low', shape: 'bongo', size: 1, name: 'Hembra' }] },
    facts: [
      'Bongos are a pair of small drums joined together. They come from Cuba.',
      'The smaller drum is called the macho, and the bigger one is the hembra.',
      'Players hold them between their knees and play them with their fingers.',
    ],
  },
  {
    id: 'agogo', name: 'Agogô', room: 'world', play: 'hand',
    size: [35, 'long'],
    opts: { parts: [{ sound: 'agogo', shape: 'agogo', rate: 1, name: 'High' }, { sound: 'agogo', shape: 'agogo', rate: 0.79, name: 'Low' }] },
    facts: [
      'It’s two bells joined by a handle, from the Yoruba people of West Africa.',
      'In Brazil, it leads the rhythm in samba bands.',
      'One bell is smaller and higher than the other, and rhythms bounce back and forth between them.',
    ],
  },
  {
    id: 'cowbell', name: 'Cowbell', room: 'world', play: 'hand',
    size: [17, 'long'],
    opts: { parts: [{ sound: 'cowbell', shape: 'bell' }] },
    facts: [
      'Farmers once hung these on their cows so they could find them. Now cowbells keep the beat in salsa and rock.',
      'There’s no clapper inside. You play it with a stick.',
      'Hit it near the open end for a bright sound, or near the top for a duller one.',
    ],
  },
  {
    id: 'claves', name: 'Claves', room: 'world', play: 'hand',
    size: [20, 'long'],
    opts: { parts: [{ sound: 'claves', shape: 'claves' }] },
    facts: [
      'Claves are two sticks of hard wood that you click together.',
      'One rests on your cupped hand, which makes a hollow space for the sound to ring in.',
      'They play the clave, the rhythm that holds Cuban music together.',
    ],
  },
  {
    id: 'guiro', name: 'Güiro', room: 'world', play: 'hand',
    size: [35, 'long'],
    opts: { parts: [{ sound: 'guiro', shape: 'guiro', size: 0.9 }] },
    facts: [
      'A güiro is a hollow gourd with ridges cut across it. It comes from the Caribbean.',
      'Scrape a stick along the ridges to make its raspy sound. Try it fast, and then slow!',
      'The holes underneath are where the player holds it.',
    ],
  },
  {
    id: 'shaker', name: 'Shaker', room: 'world', play: 'hand',
    size: [6, 'long'],
    opts: { parts: [{ sound: 'shaker', shape: 'shaker' }] },
    facts: [
      'A shaker is a shell filled with seeds, beads or sand.',
      'People all over the world make them out of gourds, shells, baskets and even eggs.',
      'Shake it back and forth to keep a steady beat.',
    ],
  },
  {
    id: 'cabasa', name: 'Cabasa', room: 'world', play: 'hand',
    size: [20, 'long'],
    opts: { parts: [{ sound: 'cabasa', shape: 'cabasa' }] },
    facts: [
      'It has loops of steel beads wrapped around a ridged cylinder, on a handle.',
      'Turn it against your palm, and the beads rub over the ridges.',
      'It’s based on the shekere, a West African gourd covered in a net of beads.',
    ],
  },
  {
    id: 'log-drum', name: 'Log drum', room: 'world', play: 'hand',
    size: [60, 'long'],
    opts: { parts: [{ sound: 'log-drum-high', shape: 'slit', name: 'High' }, { sound: 'log-drum-low', shape: 'slit', name: 'Low' }] },
    facts: [
      'It’s a hollow wooden box with tongues cut into the top. It’s also called a slit drum.',
      'A longer tongue plays a lower note, and a shorter one plays higher.',
      'In Africa, Southeast Asia and the Pacific, huge log drums could send messages a long way.',
    ],
  },
  {
    id: 'kalimba', name: 'Kalimba', room: 'world', play: 'hand',
    size: [17, 'wide'],
    opts: { sound: 'kalimba', tines: [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81] },
    clef: 'treble',
    facts: [
      'It has metal tines on a wooden board, and you pluck them with your thumbs.',
      'It grew from African instruments like the mbira of Zimbabwe, which people have played for centuries.',
      'The longest tine is in the middle, and the notes of the scale step outward to each side.',
      'A shorter tine vibrates faster, so it plays a higher note.',
    ],
    range: [60, 81],
  },
];

export const byId = Object.fromEntries(EXHIBITS.map((e) => [e.id, e]));

/* Families to compare side by side (#compare/violins, compare.js), in the order they stand
   there: roughly from small and high to big and low. Every exhibit is in one. */
export const GROUPS = [
  { id: 'violins', name: 'The violin family', short: 'Violin family', members: ['violin', 'viola', 'cello', 'bass'],
    about: 'These four are built the same way, just in different sizes. The bigger the instrument, the longer and thicker its strings, and the lower it plays.' },
  { id: 'plucked', name: 'Plucked and struck strings', short: 'Plucked and struck', members: ['ukulele', 'hammered-dulcimer', 'mountain-dulcimer', 'banjo', 'guitar', 'electric-guitar', 'electric-bass', 'harp'],
    about: 'You pluck these strings with a finger or a pick, except on the hammered dulcimer, where you strike them. Most of them ring out from a hollow wooden body. The banjo rings from a drumhead, and the electric ones play through an amplifier.' },
  { id: 'woodwinds', name: 'Woodwinds', short: 'Woodwinds', members: ['harmonica', 'flute', 'oboe', 'clarinet', 'saxophone', 'bassoon'],
    about: 'Most of these are a tube of air. It rings when you blow across an edge, like on the flute, or through a reed. The longer the tube, the lower it plays. The harmonica is the odd one out: it has no tube, just twenty little brass reeds.' },
  { id: 'brass', name: 'Brass', short: 'Brass', members: ['trumpet', 'horn', 'trombone', 'tuba'],
    about: 'Each one is really a single long tube, coiled up, and your buzzing lips make it ring. If you unrolled them, the tuba’s tube would be nearly four times as long as the trumpet’s!' },
  { id: 'keys', name: 'Keys and bars', short: 'Keys and bars', members: ['kalimba', 'glockenspiel', 'xylophone', 'marimba', 'piano', 'harpsichord', 'organ'],
    about: 'Every note has its own key, bar or tine, lined up in a row from low to high. Strike it, press it or pluck it, and out comes the note.' },
  { id: 'drums', name: 'Drums', short: 'Drums', members: ['bongos', 'snare', 'congas', 'timpani', 'bassdrum', 'drums', 'log-drum'],
    about: 'A drum is a skin stretched over a shell, played with a stick or your hand. The bigger and looser the skin, the lower the drum. The log drum has no skin at all. Its wooden tongues ring instead.' },
  { id: 'bells', name: 'Shakers, bells and cymbals', short: 'Shakers and bells', members: ['shaker', 'cabasa', 'claves', 'triangle', 'tambourine', 'sleigh-bells', 'cowbell', 'guiro', 'agogo', 'cymbals', 'gong'],
    about: 'Percussion from all around the world that you shake, scrape or strike. None of these play a tune. They keep the beat, and add a jingle, a click or a crash.' },
];

export const groupOf = (id) => GROUPS.find((g) => g.members.includes(id));
