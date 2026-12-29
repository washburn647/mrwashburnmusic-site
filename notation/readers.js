/* A tune as somebody reads it: all of it or one player's part, with the tab or the fingerings for what they play; or written
   out for one player of a band or an orchestra, in their clef and their key, so that what they read sounds right along with
   everyone else, in the octave that's best in their reach. Pure, like tune.js. */
import { every, midi, moveTo, strummed } from './tune.js';
import { staves, removeStaff, setHoles, players, partOf } from './staves.js';
import { readTab, setTab } from './tab.js';
import { HOLES } from './holes.js';
import { soundCalled } from './sounds.js';

/* By family: what each is called; its clef; what it's in, if it isn't C; how many half steps over what's heard it's
   written; and the lowest and highest notes, as written, that students play easily. For a band those are what
   Texas's sight-reading contests ask of their level 4 (uiltexas.org), and for strings, first position. A bass is heard
   an octave lower than all of this says, as everyone who writes for one knows. */
const LIST = {
  Woodwinds: {
    flute: ['Flute', 'treble', '', 0, 'D4', 'G6'], oboe: ['Oboe', 'treble', '', 0, 'C4', 'C6'],
    clarinet: ['Clarinet', 'treble', 'B♭', 2, 'E3', 'C6'], 'bass-clarinet': ['Bass clarinet', 'treble', 'B♭', 14, 'E3', 'G5'], bassoon: ['Bassoon', 'bass', '', 0, 'F2', 'F4'],
    'alto-sax': ['Alto saxophone', 'treble', 'E♭', 9, 'D4', 'D6'], 'tenor-sax': ['Tenor saxophone', 'treble', 'B♭', 14, 'D4', 'C6'], 'baritone-sax': ['Baritone saxophone', 'treble', 'E♭', 21, 'D4', 'C6'],
  },
  Brass: {
    trumpet: ['Trumpet', 'treble', 'B♭', 2, 'A3', 'G5'], horn: ['French horn', 'treble', 'F', 7, 'G3', 'F5'], trombone: ['Trombone', 'bass', '', 0, 'F2', 'F4'],
    baritone: ['Baritone', 'bass', '', 0, 'F2', 'F4'], 'baritone-treble': ['Baritone, treble clef', 'treble', 'B♭', 14, 'G3', 'G5'], tuba: ['Tuba', 'bass', '', 0, 'G1', 'E3'],
  },
  Strings: {
    violin: ['Violin', 'treble', '', 0, 'G3', 'B5'], viola: ['Viola', 'alto', '', 0, 'C3', 'E5'], cello: ['Cello', 'bass', '', 0, 'C2', 'D4'], 'double-bass': ['Double bass', 'bass', '', 0, 'E2', 'D4'],
  },
};
const FIFTHS = { '': 0, F: 1, 'B♭': 2, 'E♭': 3 };        // how many fifths up from what's heard each reads
const pitch = (name) => midi({ n: 'CDEFGAB'.indexOf(name[0]) + 7 * Number(name[1]), a: 0 });
/** Everyone it can be for: { name, family, clef, key ('' in C), up, low, high (as midi) }. */
export const READERS = Object.fromEntries(Object.entries(LIST).flatMap(([family, all]) => Object.entries(all).map(([k, [name, clef, key, up, low, high]]) => [k, { name, family, clef, key, up, low: pitch(low), high: pitch(high) }])));
/** The families of them: { Woodwinds: ['flute', …], … }. */
export const FAMILIES = Object.fromEntries(Object.entries(LIST).map(([family, all]) => [family, Object.keys(all)]));
/** All of them as a menu has them (parts.js choices()): [[a family, [[is, what it's called], …]], …]. */
export const PLAYS = Object.entries(FAMILIES).map(([family, all]) => [family, all.map((k) => [k, `${READERS[k].name}${READERS[k].key && ` (${READERS[k].key})`}`])]);

/* Who a staff is for, by what it's called, or else what it sounds like. */
const SAYS = [[/bass clarinet/i, 'bass-clarinet'], [/clarinet/i, 'clarinet'], [/alto sax/i, 'alto-sax'], [/bari\w* sax/i, 'baritone-sax'], [/sax/i, 'tenor-sax'], [/trumpet|cornet/i, 'trumpet'], [/(french )?horn/i, 'horn'], [/bari|euphonium/i, 'baritone']];
const SOUND = { flute: 'flute', oboe: 'oboe', clarinet: 'clarinet', bassoon: 'bassoon', 'tenor-sax': 'tenor-sax', trumpet: 'trumpet', horn: 'horn', trombone: 'trombone', tuba: 'tuba', violin: 'violin', violas: 'viola', cello: 'cello', bass: 'double-bass', 'bass-pizz': 'double-bass' };
/** The one of READERS a staff (one of staves()) is written for, or undefined. */
export const readerOf = ({ name, sound, struck }) => (struck ? undefined : SAYS.find(([says]) => says.test(name))?.[1] || SOUND[name ? soundCalled(name) || sound : sound]);

/** The key one of READERS reads, for one that's heard. */
export const keyFor = (is, key) => { const k = key + FIFTHS[READERS[is].key]; return k > 6 ? k - 12 : k; };

/** Which of READERS a player's part (v, their first line) is written for when that's in a key of its own, or ''. */
export const movedFor = (tune, v) => { const s = staves(tune).find((x) => x.v === v), is = s && readerOf(s); return is && READERS[is].key ? is : ''; };

const says = ({ name, key }) => (key ? `${name.split(',')[0]} in ${key}` : name);
/** A copy of a tune as one of READERS reads it: its first staff that has notes, with their name (own: what the staff is
    called, when it's one of several). What's only for some other instrument (tab, fingerings, fingers, chord shapes)
    isn't there. Null when there are no notes. */
export function writtenFor(tune, is, own = '') {
  const to = READERS[is], out = structuredClone(tune), list = staves(tune), top = list.find((s) => !s.struck);
  if (!top) return null;
  for (const s of [...list].reverse()) if (s.v !== top.v) removeStaff(out, s.v);
  const same = readerOf(top) === is, lines = every(out), all = lines.flatMap((L) => L.measures.flatMap((M) => M.ev)), notes = all.flatMap((e) => e.p.map(midi));
  for (const k of ['tab', 'strung', 'holes', 'shapes']) delete out[k];
  for (const e of all) {
    delete e.str;
    if (!same) delete e.fing;
    if (to.family !== 'Strings' && e.marks && !strummed(e)) { e.marks = e.marks.filter((x) => !/bow$|^harmonic$/.test(x)); if (!e.marks.length) delete e.marks; }
  }
  // The octave with the fewest notes out of reach; another one has to be a good deal better than where it's heard.
  const far = (k) => notes.filter((x) => x + to.up + 12 * k < to.low || x + to.up + 12 * k > to.high).length / Math.max(1, notes.length) + 0.05 * Math.abs(k);
  const k = [0, -1, 1, -2, 2, -3, 3].reduce((a, b) => (far(b) < far(a) ? b : a));
  moveTo(out, keyFor(is, tune.key), to.up + 12 * k);
  // Its own player's part keeps the clefs it changes to.
  if (!same || k || to.up || top.clef !== to.clef) for (const M of out.measures) delete M.clefs;
  if (to.clef === 'treble') delete out.clef; else out.clef = to.clef;
  return Object.assign(out, { part: true, name: !own ? says(to) : readerOf({ name: own }) === is ? says({ ...to, name: own }) : `${says(to)} (${own})` });
}

/* What somebody who reads a tune has picked is { v, is }. v is whose part, by their first line, or '' for everyone's. is
   is what it's for: one of READERS; a tab, by its word (tab.js); a recorder's or a whistle's fingerings (HOLES); NOTES for
   none of those; or '' for the tune as it came. */
export const NOTES = 'notes';
/* The part of someone who's only said what they play: that instrument's own, or else the tune, on the first staff that
   has notes. A tuba and a double bass have each other's. '' when there's only one part. */
const LOW = ['tuba', 'double-bass'];
function partFor(tune, is) {
  const list = staves(tune), has = (some) => list.find((s) => !s.brace && some.includes(readerOf(s)));
  return players(tune).length < 2 ? '' : (has([is]) || (LOW.includes(is) && has(LOW)) || list.find((s) => !s.struck))?.v ?? '';
}
/** Goes to another part. It's written for its own player, unless they've picked who it's for. */
export function toPart(tune, as, v) {
  if (as.is === movedFor(tune, as.v) || (v === '' && Object.hasOwn(READERS, as.is))) as.is = movedFor(tune, v);
  as.v = v;
}
/** Goes to another instrument: a player in a band or an orchestra has one part to read. */
export function toReader(tune, as, is) {
  as.is = is;
  if (as.v === '' && Object.hasOwn(READERS, is)) as.v = partFor(tune, is);
}
/** What an address says they've picked, as far as there is any such thing. */
export function picks(tune, { v, is }) {
  const as = { v: players(tune).some((x) => x.v === v) ? v : '', is: '' };
  if (is === NOTES || Object.hasOwn(READERS, is) || Object.hasOwn(HOLES, is) || readTab(is)) toReader(tune, as, is);
  return as;
}
/** The staff a tab or fingerings go on: the one they read, or of all of them the one that has some already, or the first. */
export function readAt(tune, { v }) {
  const list = staves(tune);
  return v === '' ? list.find((s) => s.tab || s.holes) || list.find((s) => !s.struck) || list[0] : list.find((s) => s.v === v);
}
/** The tune with the tab or the fingerings they've picked, on a copy, or as it is when it's neither. */
export function dressed(tune, as) {
  const at = readAt(tune, as), holes = Object.hasOwn(HOLES, as.is), tab = readTab(as.is);
  if (at.struck || !(holes || tab || as.is === NOTES)) return tune;
  const out = structuredClone(tune);
  if (holes) setHoles(out, at.v, as.is); else setTab(out, at.v, tab, true);
  return out;
}
/** What they read. */
export function reading(tune, as) {
  const { v, is } = as, moved = Object.hasOwn(READERS, is), at = v === '' && moved ? partFor(tune, is) : v, all = dressed(tune, as), part = at === '' ? all : partOf(all, at);
  return (moved && writtenFor(part, is, at === '' ? '' : staves(tune).find((s) => s.v === at).name)) || part;
}
