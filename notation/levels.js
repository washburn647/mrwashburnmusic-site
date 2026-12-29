/* What there is to pick for sight-reading (sight.js), by its level or one thing at a time; a tune of it (invent.js); and what's picked as the text of an
   address, both ways. Pure, like tune.js.

   how: { staff (one of STAVES), key, mode, time ('4/4'), size (how many measures), level; or in place of that notes (the pitches there are, from the lowest,
     or null for any that are on the staff), leap (how far it goes from one to the next, as invent.js has it) and with (the rhythms: 'q ee Q');
     names, colors, sticks (what's shown with the notes, as a tune has them) } */
import { invent, LENGTHS } from './invent.js';
import { setOn, sounds } from './task.js';
import { figuresIn } from './blocks.js';
import { NAMES } from './names.js';
import { CLEFS, MODES, TIMES, keyName, midi, newTune, spell, tonic, topOf, within } from './tune.js';

/** Just a rhythm, on one line; and that or a clef. */
export const RHYTHM = 'rhythm', STAVES = [...Object.keys(CLEFS).filter((k) => k !== 'drums'), RHYTHM];
/** How far it goes from one note to the next, at most. */
export const LEAPS = { 1: 'By step', 2: 'Steps and skips', 4: 'Leaps to a fifth', 7: 'Leaps to an octave' };
/* Each level: how many notes there are, up from home (0: any on the staff), how far it leaps, and how many of the groups of rhythms it has that there are
   for its kind of beat: in two, in three, or some of each, as in 7/8. */
export const LEVELS = [[3, 1, 1], [5, 1, 2], [5, 2, 3], [8, 2, 4], [8, 4, 5], [0, 4, 6], [0, 7, 7], [0, 7, 8]];
const RHYTHMS = {
  twos: ['q h', 'ee', 'Q', 'h. w', 'q.e', 'ssss', 'ess sse', 'e.s eqe (eee)'], threes: ['q. eee', 'h.', 'Q.', 'qe', 'eq', 'ssssss', 'ssee eess esse', 'e.se qss'],
  both: ['q ee q. eee', 'Q', 'qe', 'eq', 'e E', 'ssss', 'ess', 'sse'],
};
/** What's in it to begin with. */
export const FIRST = { staff: 'treble', key: 0, mode: 'major', time: '4/4', size: 8, level: 3 };

export const flat = (how) => how.staff === RHYTHM, clefOf = (how) => (flat(how) ? 'treble' : how.staff);
const plain = ({ key, mode, time, staff }) => newTune({ key, mode, time: time.split('/').map(Number), rhythm: staff === RHYTHM, measures: 1 });
/** The rhythms there are to choose from, in its time: [[a figure's text, its events]]. */
export const figures = (how) => figuresIn(plain(how));
/** Which kind of beat it has: 'twos', 'threes' or 'both'. */
export const kindOf = (how) => { const has = figures(how).map(([text]) => text); return !has.includes('ee') ? 'threes' : has.includes('q.') ? 'both' : 'twos'; };
/** Some notes of its key, by how many lines and spaces up from do, where they're on the staff or just under it. */
export function placed(how, steps) {
  const clef = clefOf(how), some = setOn(plain(how), clef, steps);
  return some[0].n < topOf({ clef }) - 11 ? some.map(({ n, a }) => ({ n: n + 7, a })) : some;
}
/** What there is to read with: { notes, leap, with }, by its level when it's at one. */
export function things(how) {
  if (!how.level) return how;
  const [many, leap, groups] = LEVELS[how.level - 1], there = figures(how).map(([text]) => text), some = RHYTHMS[kindOf(how)].slice(0, groups).join(' ').split(' ');
  // Home is so many steps up from do.
  const home = 'CDEFGAB'.indexOf(tonic(how.key, how.mode)[0]) - 'CDEFGAB'.indexOf(tonic(how.key, 'major')[0]);
  return { notes: many ? placed(how, Array.from({ length: many }, (_, k) => home + k)) : null, leap, with: there.filter((x) => some.includes(x)).join(' ') };
}
const nameFor = (how) => `Sight-reading in ${flat(how) ? how.time : keyName(how.key, how.mode)}`;
/** A tune of it. seed: any whole number. */
export function made(how, seed) {
  const { notes, leap, with: some } = things(how);
  return invent({ rhythm: flat(how), clef: clefOf(how), key: how.key, mode: how.mode, time: how.time.split('/').map(Number), size: how.size, with: some, notes, leap, title: nameFor(how) }, seed);
}

/* ---- In an address ---- */

/** What's picked, as the page's address says it. What it means can be added to, but never changed. */
export function said(how) {
  const { staff, key, mode, time, size, level, notes, leap, names, colors, sticks } = how;
  const has = { staff, ...(flat(how) ? {} : { key, mode }), time, bars: size, ...(level ? { level } : { ...(flat(how) ? {} : { notes: notes ? notes.map(midi).join('.') : 'any', leap }), with: how.with }), ...(names ? { names } : {}), ...(colors ? { colors: 1 } : {}), ...(sticks ? { sticks: 1 } : {}) };
  return Object.entries(has).map(([k, v]) => `${k}=${encodeURIComponent(v).replace(/%20/g, '+').replace(/%2F/g, '/')}`).join('&');
}
/** That again, as what it is: each thing's checked, and is as it usually is when it's missing, or isn't one there could be. */
export function heard(text) {
  const has = new URLSearchParams(text), one = (name, list, usual) => list.find((x) => String(x) === has.get(name)) ?? usual;
  const how = { staff: one('staff', STAVES, FIRST.staff), key: one('key', Array.from({ length: 13 }, (_, k) => k - 6), 0), mode: one('mode', Object.keys(MODES), 'major'), time: one('time', TIMES, FIRST.time), size: one('bars', LENGTHS, FIRST.size) };
  how.level = one('level', LEVELS.map((_, k) => k + 1), 0);
  const names = one('names', Object.keys(NAMES)), there = figures(how), some = (has.get('with') || '').split(' '), its = there.map(([x]) => x).filter((x) => some.includes(x)).join(' ');
  if (names) how.names = names;
  for (const what of ['colors', 'sticks']) if (has.get(what)) how[what] = true;
  if (how.level) return how;
  if (!sounds(there, its) && !has.get('notes')) return { ...how, level: FIRST.level };
  const usual = things({ ...how, level: FIRST.level }), clef = clefOf(how);
  const notes = [...new Set((has.get('notes') || '').split('.').map(Number))].filter((x) => x > 20 && x < 109).sort((a, b) => a - b).map((x) => spell(x, how.key, how.mode)).filter((x) => within({ clef }, x.n));
  return { ...how, notes: notes.length ? notes : null, leap: one('leap', Object.keys(LEAPS).map(Number), usual.leap), with: sounds(there, its) ? its : usual.with };
}
