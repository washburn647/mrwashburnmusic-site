/* What a staff can sound like: the site's recorded instruments (assets/sounds), and how other
   programs know them, to write and read in a MusicXML file. Pure, like tune.js. */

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

/** How loud a staff is unless it says: out of 100, as other programs have it. */
export const LEVEL = 80;

/* What plays each General MIDI number: the last of these that isn't after it. */
const PLAYS = [[1, 'piano'], [5, 'electric-piano'], [7, 'piano'], [9, 'glockenspiel'], [12, 'marimba'], [14, 'xylophone'], [15, 'glockenspiel'], [16, 'harp'], [17, 'organ'], [25, 'guitar'],
  [27, 'electric-guitar'], [33, 'bass-pizz'], [34, 'electric-bass'], [41, 'violin'], [42, 'violas'], [43, 'cello'], [44, 'bass'], [45, 'violins'], [46, 'pizzicato'], [47, 'harp'], [48, 'bass-pizz'],
  [49, 'violins'], [57, 'trumpet'], [58, 'trombone'], [59, 'tuba'], [60, 'trumpet'], [61, 'horn'], [62, 'trumpet'], [65, 'tenor-sax'], [69, 'oboe'], [71, 'bassoon'], [72, 'clarinet'], [73, 'flute'],
  [81, 'clarinet'], [89, 'violins'], [97, 'electric-piano'], [105, 'banjo'], [109, 'kalimba'], [110, 'oboe'], [111, 'violin'], [112, 'oboe'], [113, 'piano']];
/* And what a staff's name says, when nothing else does. */
const SAYS = [[/piano/i, 'piano'], [/\buke|ukulele/i, 'ukulele'], [/banjo/i, 'banjo'], [/mandolin|dulcimer|guitar/i, 'guitar'], [/fiddle|violin/i, 'violin'], [/viola/i, 'violas'], [/cello/i, 'cello'], [/bassoon/i, 'bassoon'],
  [/\bbass\b/i, 'bass-pizz'], [/flute|recorder|whistle|piccolo/i, 'flute'], [/clarinet/i, 'clarinet'], [/oboe/i, 'oboe'], [/sax/i, 'tenor-sax'], [/trumpet|cornet/i, 'trumpet'], [/trombone/i, 'trombone'],
  [/tuba/i, 'tuba'], [/horn/i, 'horn'], [/xylophone/i, 'xylophone'], [/marimba/i, 'marimba'], [/glock/i, 'glockenspiel'], [/harp\b/i, 'harp'], [/organ/i, 'organ']];
/** The sound of the instrument a staff is called by, if it's one of these. */
export const soundCalled = (name) => SAYS.find(([says]) => says.test(name))?.[1];
/** The nearest sound to what a file says of a part: MusicXML's name for its instrument, its General
    MIDI number (0 when it has none) and what it's called. */
export function soundFrom(xml, program, name) {
  const same = Object.keys(SOUNDS).find((k) => SOUNDS[k].xml === xml);
  return same || (program ? PLAYS.findLast(([from]) => from <= program)?.[1] : soundCalled(name)) || 'piano';
}
