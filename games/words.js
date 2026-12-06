/* The words the word games share (Word Search, Guess the Word, Trivia): instruments, music words
   and a word from each of the songs in Kyle's planner (song titles only, never lyrics).
   - level: 1 for Easy (K–2), 2 for Medium, 3 for Hard.
   - An instrument (kind 'instrument') is the museum's drawing and Music Memory's sound of the
     same id, and its family.
   - A music word (kind 'term') has a picture (pic, an emoji, or symbol, one of memory/symbols.js),
     a clue and a sound (one of Music Memory's, or its own).
   - A song word (kind 'song') is a word in its song's title, with an emoji (pic) and, for a song
     Copy Cat plays, the tune (an id in copy-cat/songs.js).
   Words are capitals only, and no two words in a kind share a picture. */

import { INSTRUMENTS, WORDS as SYMBOL_WORDS, arp, hits, notes } from './memory/decks.js';
import { SONGS } from './copy-cat/songs.js';

export const KINDS = {
  instrument: { id: 'instrument', name: 'Instruments', one: 'Instrument', color: 'var(--orange)', icon: '🎺' },
  term: { id: 'term', name: 'Music Words', one: 'Music word', color: 'var(--purple)', icon: '🎵' },
  song: { id: 'song', name: 'Songs', one: 'Song', color: 'var(--teal)', icon: '🎶' },
};

/* ---- Instruments: [word, id (the museum's drawing, Music Memory's sound), level] ---- */

const INSTRUMENT_WORDS = [
  ['DRUMS', 'drums', 1], ['PIANO', 'piano', 1], ['GUITAR', 'guitar', 1], ['VIOLIN', 'violin', 1], ['FLUTE', 'flute', 1],
  ['HARP', 'harp', 1], ['TUBA', 'tuba', 1], ['GONG', 'gong', 1], ['BANJO', 'banjo', 1], ['CELLO', 'cello', 1],
  ['BELLS', 'sleigh-bells', 1], ['TRUMPET', 'trumpet', 1], ['XYLOPHONE', 'xylophone', 1],
  ['TRIANGLE', 'triangle', 2], ['CYMBALS', 'cymbals', 2], ['UKULELE', 'ukulele', 2], ['ORGAN', 'organ', 2],
  ['BONGOS', 'bongos', 2], ['SNARE', 'snare', 2], ['SHAKER', 'shaker', 2], ['MARIMBA', 'marimba', 2],
  ['CONGAS', 'congas', 2], ['HORN', 'horn', 2], ['BASS', 'bass', 2], ['COWBELL', 'cowbell', 2], ['TAMBOURINE', 'tambourine', 2],
  ['CLARINET', 'clarinet', 3], ['TROMBONE', 'trombone', 3], ['SAXOPHONE', 'saxophone', 3], ['TIMPANI', 'timpani', 3],
  ['BASSOON', 'bassoon', 3], ['OBOE', 'oboe', 3], ['KALIMBA', 'kalimba', 3], ['GLOCKENSPIEL', 'glockenspiel', 3],
];

/* How each is played, for Trivia: strings (bowed or plucked), blown (woodwinds and brass), hit.
   The piano (its hammers hit strings) and the organ (air through pipes) are left out of all three. */
export const FAMILIES = {
  strings: ['violin', 'cello', 'bass', 'guitar', 'banjo', 'ukulele', 'harp'],
  woodwinds: ['flute', 'clarinet', 'oboe', 'bassoon', 'saxophone'],
  brass: ['trumpet', 'horn', 'trombone', 'tuba'],
  hit: ['drums', 'snare', 'bassdrum', 'timpani', 'cymbals', 'triangle', 'gong', 'xylophone', 'glockenspiel', 'marimba', 'bongos', 'congas', 'cowbell'],
};

/* ---- Music words: [word, picture, clue, level, sound] ---- */

const tap = (i, gap, n, vol = 0.6) => [hits(i, Array.from({ length: n }, (_, k) => k * gap), vol)];
const memorySound = (id) => SYMBOL_WORDS.find((w) => w.id === id).sound;
const SOUNDS = {
  fast: tap('claves', 0.13, 8),
  slow: tap('claves', 0.62, 4),
  high: [arp('flute', [84, 88, 91, 96], 0.16, { dur: 0.2, last: 0.7 })],
  low: [notes('tuba', [[0, 31, 0.45], [0.5, 36, 0.9]], 0.36)],
  beat: tap('bass-drum', 0.55, 4, 0.7),
  note: [notes('piano', [[0, 72, 1.4]], 0.32)],
  echo: [notes('xylophone', [[0, 72, 0.25], [0.25, 76, 0.25], [0.5, 79, 0.5]], 0.34), notes('xylophone', [[1.1, 72, 0.25], [1.35, 76, 0.25], [1.6, 79, 0.5]], 0.1)],
  dance: [hits('bongo-high', [0, 0.15, 0.45, 0.9, 1.05], 0.6), hits('bongo-low', [0.3, 0.6, 1.2], 0.6)],
  tempo: [hits('claves', [0, 0.6, 1.2, 1.5, 1.65, 1.8, 1.95, 2.1, 2.25], 0.6)],
  pitch: [arp('piano', [60, 64, 67, 72, 67, 64, 60], 0.18, { dur: 0.25, last: 0.6 })],
  solo: [arp('violin', [67, 71, 74, 79], 0.26, { dur: 0.3, last: 1 })],
  duet: [arp('flute', [72, 76, 79], 0.3, { dur: 0.35, last: 0.9 }), arp('cello', [48, 52, 55], 0.3, { dur: 0.35, last: 0.9 })],
  harmony: [notes('piano', [[0, 60, 1.4], [0, 64, 1.4], [0, 67, 1.4]], 0.24)],
  accent: [hits('snare', [0, 0.3, 0.6, 0.9], 0.3), hits('snare', [0], 0.75)],
  octave: [notes('piano', [[0, 60, 0.6], [0.6, 72, 1]], 0.3)],
  forte: memorySound('forte'),
  piano: memorySound('piano'),
  rest: memorySound('rest'),
  staff: memorySound('staff'),
  treble: memorySound('treble'),
  repeat: memorySound('repeat'),
  fermata: memorySound('fermata'),
  rhythm: memorySound('eighths'),
  crescendo: memorySound('crescendo'),
  decrescendo: memorySound('decrescendo'),
  sharp: memorySound('sharp'),
  flat: memorySound('flat'),
};

/* pic: an emoji, or { symbol } for one of memory/symbols.js. */
const TERM_WORDS = [
  ['LOUD', '📢', 'Not soft', 1, 'forte'],
  ['SOFT', '🤫', 'Not loud', 1, 'piano'],
  ['FAST', '🐇', 'Not slow', 1, 'fast'],
  ['SLOW', '🐢', 'Not fast', 1, 'slow'],
  ['HIGH', '⬆️', 'Not low', 1, 'high'],
  ['LOW', '⬇️', 'Not high', 1, 'low'],
  ['BEAT', '💓', 'Steady, like your heart', 1, 'beat'],
  ['SING', '🎤', 'La, la, la!', 1, null],
  ['CLAP', '👏', 'Hands together', 1, null],
  ['NOTE', '🎵', 'One musical sound', 1, 'note'],
  ['SONG', '🎶', 'Music with words', 1, null],
  ['REST', { symbol: 'rest' }, 'Shh! No sound', 1, 'rest'],
  ['ECHO', '🦜', 'Copy what you hear', 1, 'echo'],
  ['DANCE', '💃', 'Move to the music', 1, 'dance'],
  ['FORTE', { symbol: 'forte' }, 'Loud', 2, 'forte'],
  ['PIANO', { symbol: 'piano' }, 'Soft', 2, 'piano'],
  ['TEMPO', '⏱️', 'How fast or slow', 2, 'tempo'],
  ['STAFF', { symbol: 'staff' }, 'Five lines for notes', 2, 'staff'],
  ['CLEF', { symbol: 'treble' }, 'It starts the staff', 2, 'treble'],
  ['REPEAT', { symbol: 'repeat' }, 'Play it again!', 2, 'repeat'],
  ['FERMATA', { symbol: 'fermata' }, 'Hold it!', 2, 'fermata'],
  ['RHYTHM', { symbol: 'eighths' }, 'Long and short sounds', 2, 'rhythm'],
  ['PITCH', '↕️', 'How high or low', 2, 'pitch'],
  ['SOLO', '☝️', 'Just one', 2, 'solo'],
  ['DUET', '✌️', 'Two together', 2, 'duet'],
  ['CHOIR', '👥', 'A group of singers', 2, null],
  ['LYRICS', '📝', 'The words of a song', 2, null],
  ['CHORUS', '🔁', 'The part that comes back', 2, null],
  ['CRESCENDO', { symbol: 'crescendo' }, 'Getting louder', 3, 'crescendo'],
  ['DECRESCENDO', { symbol: 'decrescendo' }, 'Getting softer', 3, 'decrescendo'],
  ['SHARP', { symbol: 'sharp' }, 'Half a step higher', 3, 'sharp'],
  ['FLAT', { symbol: 'flat' }, 'Half a step lower', 3, 'flat'],
  ['DYNAMICS', '🔊', 'How loud or soft', 3, 'crescendo'],
  ['HARMONY', '🎼', 'Notes sounding together', 3, 'harmony'],
  ['COMPOSER', '✍️', 'Writes music', 3, null],
  ['CONDUCTOR', '🪄', 'Leads with a baton', 3, null],
  ['ORCHESTRA', '🎻', 'A big group of instruments', 3, null],
  ['ACCENT', '❗', 'Play this note strong', 3, 'accent'],
  ['OCTAVE', '8️⃣', 'Eight notes apart', 3, 'octave'],
  ['PRESTO', '⚡', 'Very fast', 3, 'fast'],
  ['LARGO', '🐌', 'Very slow', 3, 'slow'],
];

/* ---- Song words: [word, emoji, title, level, tune] ---- */

const SONG_WORDS = [
  ['FLY', '🪰', 'There Was an Old Woman Who Swallowed a Fly', 1],
  ['KEY', '🔑', 'Closet Key', 1],
  ['OWL', '🦉', 'Wise Old Owl', 1],
  ['PIE', '🥧', 'No More Pie', 1],
  ['FOX', '🦊', 'The Fox Went Out', 1],
  ['COW', '🐄', 'Did You Feed My Cow?', 1],
  ['PIG', '🐷', 'Big Pig', 1],
  ['CAT', '🐈', 'The Minister’s Cat', 1],
  ['BEAR', '🐻', 'I Met a Bear', 1],
  ['BUNS', '🍞', 'Hot Cross Buns', 1, 'hot-cross-buns'],
  ['LAMB', '🐑', 'Mary Had a Little Lamb', 1, 'mary'],
  ['STAR', '⭐', 'Twinkle, Twinkle, Little Star', 1, 'twinkle'],
  ['BOAT', '🚣', 'Row, Row, Row Your Boat', 1, 'row-your-boat'],
  ['FROG', '🐸', 'Frog in the Meadow', 1],
  ['DRUM', '🥁', 'Aiken Drum', 1],
  ['FISH', '🐟', 'Who’s Got a Fish Pole?', 1],
  ['SHIP', '🚢', 'Our Gallant Ship', 1],
  ['BIRD', '🐦', 'Little Bird', 1],
  ['WORM', '🪱', 'The Littlest Worm', 1],
  ['BULL', '🐂', 'Little Black Bull', 1],
  ['DOLL', '🪆', 'Mama, Buy Me a China Doll', 1],
  ['DUCKS', '🦆', 'Three Little Ducks', 1],
  ['BUNNY', '🐰', 'Here’s a Bunny', 1],
  ['CAMEL', '🐫', 'Allison’s Camel', 1],
  ['APPLE', '🍎', 'Up in the Apple Tree', 1],
  ['EAGLE', '🦅', 'Old Bald Eagle', 1],
  ['BUGGY', '🐴', 'Riding in a Buggy', 1],
  ['OCEAN', '🌊', 'Charlie Over the Ocean', 1],
  ['MOUSE', '🐭', 'The Tailor and the Mouse', 1],
  ['KITTY', '🐱', 'Kitty Alone', 1],
  ['HOUSE', '🏠', 'Great Big House', 1],
  ['LIGHT', '🕯️', 'This Little Light of Mine', 1],
  ['WHALE', '🐋', 'Greenland Whale Fisheries', 1],
  ['HILLS', '🌄', 'These Green Hills', 1],
  ['NEST', '🐣', 'Here’s a Nest', 1],
  ['SPIDER', '🕷️', 'Eensy Weensy Spider', 2, 'eensy-weensy-spider'],
  ['ROOSTER', '🐓', 'Had a Little Rooster', 2],
  ['MONKEYS', '🐒', 'Five Little Monkeys', 2],
  ['PUMPKIN', '🎃', 'Pumpkin for the Pie', 2],
  ['PANCAKE', '🥞', 'Mix a Pancake', 2],
  ['TURTLE', '🐢', 'There Was a Little Turtle', 2],
  ['MEADOW', '🌼', 'Over in the Meadow', 2],
  ['BUCKET', '🪣', 'There’s a Hole in the Bucket', 2],
  ['FARMER', '🚜', 'The Farmer in the Dell', 2],
  ['BEEHIVE', '🐝', 'The Beehive', 2],
  ['GLASSES', '👓', 'Grandma’s Glasses', 2],
  ['ENGINE', '🚂', 'Engine, Engine', 2],
  ['HAMMER', '🔨', 'Johnny Worked with One Hammer', 2],
  ['WINDOW', '🪟', 'In and Out the Window', 2],
  ['NEEDLE', '🪡', 'Needle and Thread', 2],
  ['RABBIT', '🐇', 'John the Rabbit', 2],
  ['LETTER', '✉️', 'I Got a Letter', 2],
  ['DRAGON', '🐉', 'Puff the Magic Dragon', 2],
  ['SAILOR', '⛵', 'A Sailor Went to Sea', 2],
  ['COWBOY', '🤠', 'Cowboy Joe', 2],
  ['WOOL', '🧶', 'Ball of Wool', 2],
  ['RAM', '🐏', 'The Derby Ram', 2],
  ['MOUNTAIN', '⛰️', 'She’ll Be Comin’ Round the Mountain', 2],
  ['SQUIRREL', '🐿️', 'Peep Squirrel', 3],
  ['SPAGHETTI', '🍝', 'On Top of Spaghetti', 3],
  ['SEASHELLS', '🐚', 'Five Little Seashells', 3],
  ['TELEPHONE', '☎️', 'Two Tall Telephone Poles', 3],
  ['AIRPLANE', '✈️', 'The Airplane Ride', 3],
  ['COCKATOO', '🦜', 'Blue Cockatoo', 3],
  ['TRAFFIC', '🚦', 'Traffic Jam', 3],
];

/* A song's first phrase or two, as a sound (piano, in its own rhythm). */
function tune(id, phrases = 1) {
  const song = SONGS.find((s) => s.id === id);
  if (!song) return null;
  const spb = 0.42;
  let t = 0;
  const n = [];
  for (const [m, beats] of song.phrases.slice(0, phrases).flat()) {
    n.push([t, m, beats * spb * 0.95, 0.3]);
    t += beats * spb;
  }
  return [{ i: 'piano', n }];
}

const byId = (id) => INSTRUMENTS.find((x) => x.id === id);

export const WORDS = [
  ...INSTRUMENT_WORDS.map(([w, id, level]) => ({ w, kind: 'instrument', level, id, art: id, sound: byId(id).sound,
    family: Object.keys(FAMILIES).find((f) => FAMILIES[f].includes(id)) || null })),
  ...TERM_WORDS.map(([w, pic, clue, level, sound]) => ({ w, kind: 'term', level, clue, ...(typeof pic === 'string' ? { pic } : pic),
    sound: sound ? SOUNDS[sound] : null })),
  ...SONG_WORDS.map(([w, pic, song, level, id]) => ({ w, kind: 'song', level, pic, song, tune: id || null, sound: id ? tune(id) : null })),
];

/** The words of a kind at a level (just that level, or up to it), and no longer than max letters. */
export const wordsOf = (kind, { level = 3, only = false, max = 99 } = {}) =>
  WORDS.filter((x) => (!kind || x.kind === kind) && (only ? x.level === level : x.level <= level) && x.w.length <= max);

/** n words, picked at random, no two alike (word or picture). */
export function pickWords(list, n, random = Math.random) {
  const left = [...list];
  const out = [];
  const seen = new Set();
  while (out.length < n && left.length) {
    const [x] = left.splice(Math.floor(random() * left.length), 1);
    const look = x.art || x.symbol || x.pic;
    if (seen.has(x.w) || seen.has(look)) continue;
    seen.add(x.w);
    seen.add(look);
    out.push(x);
  }
  return out;
}

/** A song word's title with the word left out: [before, after]. */
export function blankTitle(x) {
  const at = x.song.toUpperCase().search(new RegExp(`\\b${x.w}\\b`));
  return at < 0 ? null : [x.song.slice(0, at), x.song.slice(at + x.w.length)];
}
