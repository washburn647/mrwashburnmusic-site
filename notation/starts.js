/* What a new score can start as: the staves that somebody reads, or a group of them, from the top, each with its
   clef and its sound; or those of another tune. And the box that asks which. */
import { newTune } from './tune.js';
import { addStaff, nameStaff, setSound, setHoles, about, staves, players } from './staves.js';
import { setTab, usual } from './tab.js';
import { h, box } from './parts.js';

const LEFT = ['', { clef: 'bass', brace: true }], bass = { clef: 'bass' }, low = { clef: 'bass8' }, drums = { clef: 'drums' }, body = { clef: 'drums', kit: 'body' }, rhythm = { rhythm: true };
/** Each: [its name, its staves: [what each is called, { clef, brace, rhythm, sound, tab (one of TABS), holes (one of HOLES) }], what else
    a new tune (tune.js) has then]. */
export const STARTS = {
  piano: ['Piano', [['', {}], LEFT]],
  song: ['Voice and piano', [['Voice', {}], ['Piano', {}], LEFT]],
  strums: ['Voice and strums', [['Voice', {}], ['Strums', rhythm]]],
  guitar: ['Guitar with tab', [['', { tab: 'guitar' }]]],
  ukulele: ['Ukulele with tab', [['', { tab: 'ukulele' }]]],
  banjo: ['Banjo with tab', [['', { tab: 'banjo' }]], { key: 1 }],
  recorder: ['Recorder with fingerings', [['', { holes: 'recorder' }]]],
  drums: ['Drum set', [['', drums]], { measures: 4 }],
  body: ['Body percussion', [['', body]], { measures: 4 }],
  rhythms: ['Two rhythms', [['Rhythm sticks', rhythm], ['Hand drum', rhythm]], { measures: 4 }],
  chorus: ['Two-part choir', [['Part 1', {}], ['Part 2', {}], ['Piano', {}], LEFT]],
  choir: ['Four-part choir', [['Soprano', {}], ['Alto', {}], ['Tenor', { clef: 'treble8' }], ['Bass', { ...bass, sound: 'piano' }]]],
  orff: ['Orff instruments', [['Voice', {}], ['Glockenspiel', {}], ['Alto xylophone', { sound: 'marimba' }], ['Bass xylophone', { clef: 'treble8', sound: 'marimba' }], ['Hand drum', rhythm]]],
  band: ['Band', [['Flute', {}], ['Clarinet', {}], ['Alto sax', {}], ['Trumpet', {}], ['Trombone', bass], ['Tuba', bass], ['Drums', drums]]],
  strings: ['String quartet', [['Violin 1', {}], ['Violin 2', {}], ['Viola', { clef: 'alto' }], ['Cello', bass]]],
  oldtime: ['Old-time band', [['Fiddle', {}], ['Banjo', { tab: 'banjo' }], ['Bass', low]], { key: 2 }],
  rock: ['Rock band', [['Voice', {}], ['Electric guitar', { tab: 'guitar', sound: 'electric-guitar' }], ['Electric bass', { ...low, tab: 'bass', sound: 'electric-bass' }], ['Drums', drums]]],
};

/** A new tune with one's staves, and nothing on them. */
export function startFor(k) {
  const [, list, own] = STARTS[k], tune = newTune({ key: 0, ...own, rhythm: !!list[0][1].rhythm });
  let v = 0;
  list.forEach(([name, { tab, holes, sound, ...staff }], nth) => {
    if (nth) v = addStaff(tune, v, staff); else for (const what of ['clef', 'kit']) if (staff[what]) tune[what] = staff[what];
    if (name) nameStaff(tune, v, name);
    if (tab) setTab(tune, v, usual(tab, tune.key, tune.mode));
    if (holes) setHoles(tune, v, holes);
    if (sound) setSound(tune, v, { sound });
  });
  return tune;
}

/* What a tune says of a staff, and of how all of it's seen and heard, whatever the notes are. */
const OF_STAFF = ['clef', 'kit', 'name', 'sound', 'level', 'tab', 'holes', 'sticks', 'rhythm', 'hit'], OF_ALL = ['chordsBy', 'chordsLevel', 'chordsStyle', 'chordsTwice', 'swing', 'names', 'colors', 'per'];
const some = (from, keys) => structuredClone(Object.fromEntries(keys.filter((k) => from[k] !== undefined).map((k) => [k, from[k]])));
/** A new one for the same players as another, in its key and time. */
export function like(tune) {
  const { key, mode, time, tempo } = tune, out = Object.assign(newTune({ key, mode, time, tempo }), some(tune, OF_ALL));
  let v = 0;
  staves(tune).forEach((s, k) => {
    if (k) v = addStaff(out, v, { brace: s.brace });
    Object.assign(about(out, v), some(about(tune, s.v), OF_STAFF));
  });
  return out;
}
const setUp = (tune) => JSON.stringify(staves(tune).map(({ v, two, ...s }) => s));
/** Of someone's tunes, the latest few that are for players it hasn't got here: [tune]. */
export function theirs(list, most = 4) {
  const known = new Set([newTune(), newTune({ rhythm: true }), ...Object.keys(STARTS).map(startFor)].map(setUp));
  return list.filter((tune) => { const is = setUp(tune); return !known.has(is) && known.add(is); }).slice(0, most);
}

/** Asks which: { tune (a new one), k (which of STARTS it is, if it's one of those) }, or null. list: their own tunes, the latest first. */
export const pickStart = (list) => box('New score', (chosen) => {
  // Those for one or two are side by side; a group says who's in it.
  const row = (name, tune, k) => { const who = players(tune), group = who.length > 2; return h('li', { class: k && !group && 'half' }, h('button', { type: 'button', onclick: () => chosen({ tune, k }) }, name, group && h('small', {}, who.map((x) => x.name).join(', ')))); };
  return [h('ul', { class: 'two' }, theirs(list).map((tune) => row(`Like ${tune.title || 'Untitled'}`, like(tune))), Object.entries(STARTS).map(([k, [name]]) => row(name, startFor(k), k)))];
});

/** Another of the same, to change. */
export const copyOf = (tune) => ({ ...structuredClone(tune), title: `${tune.title || 'Untitled'} (copy)` });
