/* What's along the bottom instead of the piano. For a staff that's only a rhythm, whole figures to tap in,
   drawn as they'd be written, with what each is said like under it when the tune shows that (names.js);
   for a drum set, a pad for each thing in it; and in an activity (task.js), a bar for each of the few
   notes there are. */
import { h, figure } from './parts.js';
import { VALUES, VALUE_NAMES, beatOf, compound, full, timeAt } from './tune.js';
import { KIT } from './sounds.js';
import { beams } from './beams.js';
import { called, colorOf } from './names.js';
import { letterName, solfege } from '../lesson/names.js';

/* The figures for each kind of beat: about as they're learned (a beat is du, du de, then what's longer
   and what's shorter), then the rest. A letter for each note, by its length (whole, half, quarter, eighth,
   sixteenth), a dot after a dotted one, a capital for a rest, and brackets round a triplet. */
const TWOS = 'q ee Q h ssss ess sse (eee) e.s se. ses q.e eqe Ee eE h. w', THREES = 'q. eee qe eq Q. h. ssssss ssee eess esse e.se qss Qe qE', MIXED = 'q ee Q q. eee qe eq e E ssss ess sse';
const LETTERS = 'whqes';

const long = (ev) => ev.reduce((t, e) => t + e.len, 0);
/** The events of one, each note on this pitch. half: the beat's a half note, so each is twice as long. */
export function eventsOf(text, pitch, half = false) {
  let inside = false;
  return [...text.matchAll(/([()])|([a-z])(\.?)/gi)].flatMap(([, bracket, letter, dot], k, all) => {
    if (bracket) { inside = bracket === '('; return []; }
    const d = VALUES[LETTERS.indexOf(letter.toLowerCase())] * (half ? 2 : 1), dots = dot ? 1 : 0;
    const tup = !inside ? '' : all[k - 1][1] ? 's' : all[k + 1][1] ? 'e' : 'm';
    return [{ len: d * (dots ? 1.5 : 1) * (tup ? 2 / 3 : 1), d, dots, p: letter > 'Z' ? [{ ...pitch }] : [], ...(tup ? { tup } : {}) }];
  });
}
const sayOf = (ev) => ev.map((e) => `${e.dots ? 'dotted ' : ''}${VALUE_NAMES[e.d]}${e.p.length ? '' : ' rest'}`).join(', ');

/** The figures there are for a rhythm in the time measure m is in, that fit in one: [[its text, its events]]. */
export const figuresIn = (tune, m = 0) => (compound(tune, m) ? THREES : timeAt(tune, m)[1] === 8 ? MIXED : TWOS).split(' ')
  .map((text) => [text, eventsOf(text, { n: 34, a: 0 }, beatOf(tune, m) === 96)]).filter(([, ev]) => long(ev) <= full(tune, m) && ev.every((e) => e.d <= VALUES[0]));
/** The picture on one's button, and what it's called; with what it's said like in names, if there's one. */
export function pictured(ev, time, names = '') {
  // By itself in a measure, to be beamed and said as it would be on the beat.
  const alone = { key: 0, mode: 'major', time, tempo: 100, pickup: 0, measures: [{ ev, chords: [], len: long(ev) }] };
  return { picture: figure(ev, beams(alone, 0), names && called(alone, 0, names).map(([x = '']) => x)), says: sayOf(ev) };
}
/** { el, fit(tune, m): makes them the figures for the time a measure's in }, or those of them in only, an activity's.
    A button's value is its figure. */
export function blocks(only) {
  const el = h('div', { class: 'ns-blocks', role: 'group', 'aria-label': 'Rhythms' });
  let is = '';
  function fit(tune, m) {
    const time = timeAt(tune, m), names = ['du', 'ta', 'count'].includes(tune.names) ? tune.names : '', now = `${time} ${names}`;
    if (now === is) return;
    is = now;
    el.replaceChildren(...figuresIn(tune, m).filter(([text]) => !only || only.includes(text)).map(([text, ev]) => {
      const { picture, says } = pictured(ev, time, names);
      return h('button', { type: 'button', tabIndex: -1, value: text, 'aria-label': says }, picture);
    }));
  }
  return { el, fit };
}

/* What lights the buttons for some pitches. A button's value says which it is: 'n.a'. */
const lit = (el) => (list) => { for (const b of el.children) b.classList.toggle('on', list.some(({ n, a }) => b.value === `${n}.${a}`)); };
/** A drum set's, or those of them in only: { el, show(list): lights the pads for these pitches }. */
export function pads(only) {
  const el = h('div', { class: 'ns-pads', role: 'group', 'aria-label': 'Drums' },
    KIT.filter(({ n, a }) => !only || only.some((x) => x.n === n && x.a === a)).map(({ n, a, name, letter }) => h('button', { type: 'button', tabIndex: -1, value: `${n}.${a}`, 'aria-label': name }, name, letter && h('i', {}, letter))));
  return { el, show: lit(el) };
}
/** A bar for each of some notes, as on a xylophone with the others taken off, the lowest the longest: { el,
    fit(tune, key): they're named in that key, and colored, as the tune's notes are, show(list) }. */
export function bars(notes) {
  const el = h('div', { class: 'ns-bars', role: 'group', 'aria-label': 'Notes' });
  let is = '';
  function fit(tune, key) {
    const now = `${key} ${tune.names === 'solfa'} ${!!tune.colors}`;
    if (now === is) return;
    is = now;
    el.replaceChildren(...notes.map(({ n, a }, k) => {
      const letter = letterName(n % 7, a), b = h('button', { type: 'button', tabIndex: -1, value: `${n}.${a}`, 'aria-label': `${letter}${Math.floor(n / 7)}` }, h('b', {}, tune.names === 'solfa' ? solfege(n % 7, a, key) : letter));
      b.style.setProperty('--k', k / Math.max(5, notes.length - 1));
      if (tune.colors) b.style.setProperty('--bar', colorOf({ n, a }));
      return b;
    }));
  }
  return { el, fit, show: lit(el) };
}
