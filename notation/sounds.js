/* What a staff can sound like: the site's recorded instruments (assets/sounds), and how other
   programs know them, to write and read in a MusicXML file; what a rhythm can be tapped on; and a drum
   set. Pure, like tune.js. */

/* Each group's sounds, by their names in assets/sounds: what it's called; its General MIDI number
   (from 1) and MusicXML's name for it; and what evens it out, as some were recorded louder. */
const GROUPS = {
  Keys: { piano: ['Piano', 1, 'keyboard.piano', 1], 'electric-piano': ['Electric piano', 5, 'keyboard.piano.electric', 0.55], organ: ['Organ', 20, 'keyboard.organ.pipe', 0.62] },
  Strings: {
    violin: ['Fiddle', 41, 'strings.violin', 1], violas: ['Viola', 42, 'strings.viola', 0.78], cello: ['Cello', 43, 'strings.cello', 0.95],
    bass: ['Bowed bass', 44, 'strings.contrabass', 0.88], violins: ['String section', 49, 'strings.group', 1.8], pizzicato: ['Plucked strings', 46, 'strings.group.pizzicato', 1.5],
  },
  Plucked: {
    guitar: ['Guitar', 25, 'pluck.guitar.nylon-string', 1.35], banjo: ['Banjo', 106, 'pluck.banjo', 1.15], ukulele: ['Ukulele', 25, 'pluck.ukulele', 1],
    'bass-pizz': ['Bass', 33, 'pluck.bass.acoustic', 0.9], harp: ['Harp', 47, 'pluck.harp', 1.6], 'electric-guitar': ['Electric guitar', 28, 'pluck.guitar.electric', 0.6], 'electric-bass': ['Electric bass', 34, 'pluck.bass.electric', 0.45],
  },
  Winds: {
    flute: ['Flute', 74, 'wind.flutes.flute', 0.84], clarinet: ['Clarinet', 72, 'wind.reed.clarinet', 1.05], oboe: ['Oboe', 69, 'wind.reed.oboe', 0.6],
    bassoon: ['Bassoon', 71, 'wind.reed.bassoon', 0.7], 'tenor-sax': ['Saxophone', 67, 'wind.reed.saxophone.tenor', 0.56],
  },
  Brass: { trumpet: ['Trumpet', 57, 'brass.trumpet', 0.9], horn: ['French horn', 61, 'brass.french-horn', 0.64], trombone: ['Trombone', 58, 'brass.trombone', 1.95], tuba: ['Tuba', 59, 'brass.tuba', 0.65] },
  Bars: { xylophone: ['Xylophone', 14, 'pitched-percussion.xylophone', 1.25], marimba: ['Marimba', 13, 'pitched-percussion.marimba', 1.25], glockenspiel: ['Glockenspiel', 10, 'pitched-percussion.glockenspiel', 1.5], kalimba: ['Kalimba', 109, 'pitched-percussion.kalimba', 1.5] },
};
/** Every sound, by its name in assets/sounds: { name, group, program, xml, level }. */
export const SOUNDS = Object.fromEntries(Object.entries(GROUPS).flatMap(([group, list]) => Object.entries(list).map(([k, [name, program, xml, level]]) => [k, { name, group, program, xml, level }])));

/** How a sound goes on to the next note without being struck again: 'held', by a bow or a breath; 'plucked', on the
    same string; or '', when it has to be, as on a piano. */
export function flows(name) {
  const { group } = SOUNDS[name] || {};
  return name === 'pizzicato' || (group === 'Plucked' && name !== 'harp') ? 'plucked' : ['Strings', 'Winds', 'Brass'].includes(group) ? 'held' : '';
}

/** How loud a staff is unless it says: out of 100, as other programs have it. */
export const LEVEL = 80;

/* What plays each General MIDI number: the last of these that isn't after it. */
const PLAYS = [[1, 'piano'], [5, 'electric-piano'], [7, 'piano'], [9, 'glockenspiel'], [12, 'marimba'], [14, 'xylophone'], [15, 'glockenspiel'], [16, 'harp'], [17, 'organ'], [25, 'guitar'],
  [27, 'electric-guitar'], [33, 'bass-pizz'], [34, 'electric-bass'], [41, 'violin'], [42, 'violas'], [43, 'cello'], [44, 'bass'], [45, 'violins'], [46, 'pizzicato'], [47, 'harp'], [48, 'bass-pizz'],
  [49, 'violins'], [57, 'trumpet'], [58, 'trombone'], [59, 'tuba'], [60, 'trumpet'], [61, 'horn'], [62, 'trumpet'], [65, 'tenor-sax'], [69, 'oboe'], [71, 'bassoon'], [72, 'clarinet'], [73, 'flute'],
  [81, 'clarinet'], [89, 'violins'], [97, 'electric-piano'], [105, 'banjo'], [109, 'kalimba'], [110, 'oboe'], [111, 'violin'], [112, 'oboe'], [113, 'piano']];
/* And what a staff's name says, when nothing else does. */
const SAYS = [[/piano/i, 'piano'], [/\buke|ukulele/i, 'ukulele'], [/banjo/i, 'banjo'], [/mandolin|dulcimer|guitar/i, 'guitar'], [/fiddle|violin/i, 'violin'], [/viola/i, 'violas'], [/cello/i, 'cello'], [/bassoon/i, 'bassoon'],
  [/\b(contra)?bass\b/i, 'bass-pizz'], [/flute|recorder|whistle|piccolo/i, 'flute'], [/clarinet/i, 'clarinet'], [/oboe/i, 'oboe'], [/sax/i, 'tenor-sax'], [/trumpet|cornet/i, 'trumpet'], [/trombone/i, 'trombone'],
  [/tuba/i, 'tuba'], [/horn/i, 'horn'], [/xylophone/i, 'xylophone'], [/marimba/i, 'marimba'], [/glock/i, 'glockenspiel'], [/harp\b/i, 'harp'], [/organ/i, 'organ']];
/** The sound of the instrument a staff is called by, if it's one of these. */
export const soundCalled = (name) => SAYS.find(([says]) => says.test(name))?.[1];
/** The nearest sound to what a file says of a part: MusicXML's name for its instrument, its General
    MIDI number (0 when it has none) and what it's called. */
export function soundFrom(xml, program, name) {
  const same = Object.keys(SOUNDS).find((k) => SOUNDS[k].xml === xml);
  return same || (program ? PLAYS.findLast(([from]) => from <= program)?.[1] : soundCalled(name)) || 'piano';
}

/* ---- Drums and the like, which have no notes: only when they're struck ---- */

const TAPPED = {
  claves: ['Rhythm sticks', 75, 'wood.claves', 0.87], 'log-drum-high': ['Wood block', 76, 'wood.wood-block', 0.44], conga: ['Hand drum', 63, 'drum.hand-drum', 0.41], 'bongo-high': ['Bongo', 60, 'drum.bongo', 0.52],
  snare: ['Snare drum', 38, 'drum.snare-drum', 0.6], 'bass-drum': ['Bass drum', 36, 'drum.bass-drum', 0.42], tambourine: ['Tambourine', 54, 'drum.tambourine', 0.45], triangle: ['Triangle', 81, 'metal.triangle', 0.45],
  'finger-cymbals': ['Finger cymbals', 80, 'metal.cymbal.finger', 0.54], 'sleigh-bells': ['Jingle bells', 83, 'metal.bells.sleigh-bells', 0.43], cowbell: ['Cowbell', 56, 'metal.bells.cowbell', 0.68], agogo: ['Agogo bells', 67, 'metal.bells.agogo', 0.59],
  clap: ['Hand claps', 39, 'effect.hand-clap', 0.42], shaker: ['Shaker', 82, 'rattle.shaker', 0.69], cabasa: ['Cabasa', 69, 'rattle.cabasa', 0.39], guiro: ['Guiro', 73, 'wood.guiro', 0.65], cymbal: ['Cymbals', 49, 'metal.cymbal.clash', 0.47], gong: ['Gong', 52, 'metal.gong', 0.41],
};
/** What a rhythm sounds like when it's strummed instead, on the chords (backing.js). */
export const STRUM = 'strum';
/** What a rhythm can be tapped on, by its name in assets/sounds: { name, key (its number among MIDI's
    drums), xml, level }. */
export const HITS = Object.fromEntries(Object.entries(TAPPED).map(([k, [name, key, xml, level]]) => [k, { name, key, xml, level }]));
/** What a sound is called, or undefined for a drum set. */
export const soundName = (sound) => (sound === STRUM ? 'Strummed chords' : (SOUNDS[sound] || HITS[sound])?.name);
/** What it's tapped on unless the tune says. */
export const STICKS = 'claves';
/* What's nearest to each of MIDI's drums (the last that isn't after it), and to what a part's called. */
const TAPS = [[35, 'bass-drum'], [37, 'claves'], [38, 'snare'], [39, 'clap'], [40, 'snare'], [41, 'conga'], [42, 'shaker'], [43, 'conga'], [44, 'shaker'], [45, 'conga'], [46, 'shaker'], [47, 'conga'], [49, 'cymbal'], [50, 'conga'],
  [51, 'cymbal'], [54, 'tambourine'], [55, 'cymbal'], [56, 'cowbell'], [57, 'cymbal'], [60, 'bongo-high'], [62, 'conga'], [65, 'snare'], [67, 'agogo'], [69, 'cabasa'], [70, 'shaker'], [73, 'guiro'], [75, 'claves'], [76, 'log-drum-high'], [80, 'triangle'],
  [82, 'shaker'], [83, 'sleigh-bells'], [85, 'claves'], [86, 'conga']];
const TAPS_SAY = [[/strum/i, STRUM], [/\bclap/i, 'clap'], [/sticks|clave|castanet/i, 'claves'], [/block|log drum/i, 'log-drum-high'], [/bongo/i, 'bongo-high'], [/snare|side drum/i, 'snare'], [/bass drum|gran cassa/i, 'bass-drum'], [/tambourine/i, 'tambourine'], [/triangle/i, 'triangle'],
  [/finger cymbal/i, 'finger-cymbals'], [/jingle|sleigh/i, 'sleigh-bells'], [/cowbell/i, 'cowbell'], [/agogo/i, 'agogo'], [/shaker|maraca|egg/i, 'shaker'], [/cabasa/i, 'cabasa'], [/guiro/i, 'guiro'], [/cymbal/i, 'cymbal'], [/gong|tam.?tam/i, 'gong'], [/drum|conga|djembe/i, 'conga']];
/** The one a staff is called by, if it's one of these; and the nearest to what a file says of a part:
    MusicXML's name for it, its number among MIDI's drums (0 when there's none) and what it's called. */
export const hitCalled = (name) => TAPS_SAY.find(([says]) => says.test(name))?.[1];
export function hitFrom(xml, key, name) {
  const all = Object.keys(HITS), same = all.find((k) => HITS[k].xml === xml) || all.find((k) => HITS[k].key === key);
  return same || (key >= TAPS[0][0] ? TAPS.findLast(([from]) => from <= key)[1] : hitCalled(name)) || STICKS;
}

/** What plays one of MIDI's drums (0: it isn't said) for a part called this, on a drum set or by itself: { file (in
    assets/sounds), level, rate? }. */
export function strikes(key, name, set) {
  if (set) return kitFrom(key);
  const file = hitFrom('', key, name);
  return { file, level: HITS[file].level };
}

/** A drum set: each thing in it, from the top of the staff: { n (its line or space, as tune.js has them), a (1:
    the other way to play what's there), name, file (in assets/sounds), rate (how much faster it's played,
    when it's another's recording), level, key (MIDI's), others (MIDI's near it), head (what its note looks
    like), letter (what writes it) }. */
export const KIT = [
  { n: 41, a: 0, name: 'Splash', file: 'kit-splash', level: 0.31, key: 55, others: [52], head: 'x' },
  { n: 40, a: 0, name: 'Crash', file: 'kit-crash', level: 0.43, key: 49, others: [57], head: 'x', letter: 'B' },
  { n: 39, a: 0, name: 'Hi-hat', file: 'kit-hihat-closed', level: 0.23, key: 42, others: [54, 69, 70, 82], head: 'x', letter: 'G' },
  { n: 39, a: 1, name: 'Open hi-hat', file: 'kit-hihat-open', level: 0.34, key: 46, others: [], head: 'circle-x' },
  { n: 38, a: 0, name: 'Ride', file: 'kit-ride', level: 0.41, key: 51, others: [59], head: 'x' },
  { n: 38, a: 1, name: 'Ride bell', file: 'kit-ride-bell', level: 0.31, key: 53, others: [56, 67, 68, 80, 81], head: 'diamond' },
  { n: 37, a: 0, name: 'High tom', file: 'kit-tom-high', level: 0.34, key: 50, others: [48, 60, 62, 65], head: '', letter: 'E' },
  { n: 36, a: 0, name: 'Middle tom', file: 'kit-tom-high', rate: 0.82, level: 0.36, key: 47, others: [45, 61, 63, 66], head: '', letter: 'D' },
  { n: 35, a: 0, name: 'Snare', file: 'kit-snare', level: 0.71, key: 38, others: [40, 39], head: '', letter: 'C' },
  { n: 35, a: 1, name: 'Rim', file: 'kit-cross-stick', level: 0.65, key: 37, others: [31, 75, 76, 77], head: 'x' },
  { n: 33, a: 0, name: 'Low tom', file: 'kit-tom-low', level: 0.54, key: 43, others: [41, 58, 64], head: '', letter: 'A' },
  { n: 31, a: 0, name: 'Bass drum', file: 'kit-kick', level: 0.63, key: 36, others: [35], head: '', letter: 'F' },
  { n: 29, a: 0, name: 'Hi-hat pedal', file: 'kit-hihat-pedal', level: 0.16, key: 44, others: [], head: 'x' },
];
/** What hands and feet do, the same way: on the spaces of a treble staff, whose letters write them. Each is a flat, which nothing in a
    drum set is, so a note says by itself which it is. xml is MusicXML's name for it, and says what others call it. */
export const BODY = [
  { n: 37, a: -1, name: 'Snap', file: 'snap', level: 0.6, key: 37, others: [26, 28, 31, 75, 76], head: '', letter: 'E', xml: 'effect.snap', says: /snap/i },
  { n: 35, a: -1, name: 'Clap', file: 'clap', level: 0.42, key: 39, others: [38, 40], head: '', letter: 'C', xml: 'effect.hand-clap', says: /clap/i },
  { n: 33, a: -1, name: 'Pat', file: 'pat', level: 0.45, key: 41, others: [43, 45, 47, 48, 50], head: '', letter: 'A', xml: 'effect.pat', says: /\b(pat|slap|thigh|knee|lap)/i },
  { n: 31, a: -1, name: 'Stamp', file: 'stamp', level: 0.6, key: 36, others: [35], head: '', letter: 'F', xml: 'effect.stamp', says: /stamp|stomp|foot|feet/i },
];
/** What there is on a staff of drums: a set's, or hands and feet (its kit is 'body' then); and all of them. */
export const drumsOn = (kit) => (kit === 'body' ? BODY : KIT);
export const DRUMS = [...KIT, ...BODY];
/** The one a note is (undefined when there's none there), the nearest to one of MIDI's drums, and which
    of them some events have. */
export const inKit = ({ n, a }, drums = DRUMS) => drums.find((x) => x.n === n && x.a === a);
export const kitFrom = (key, drums = KIT) => drums.find((x) => x.key === key || x.others.includes(key)) || drums.find((x) => x.letter === 'C');
export const drumsIn = (events) => { const all = new Set(events.flatMap((e) => [...e.p, ...(e.grace || [])]).map((x) => inKit(x))); return DRUMS.filter((x) => all.has(x)); };
