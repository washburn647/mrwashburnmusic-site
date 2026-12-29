/* What's along the bottom instead of the piano. For a staff that's only a rhythm, whole figures to tap in,
   drawn as they'd be written, with what each is said like under it when the tune shows that (names.js);
   for a drum set, a pad for each thing in it; and in an activity (task.js), a bar for each of the few
   notes there are. */
import { h, figure } from './parts.js';
import { VALUES, VALUE_NAMES, beatOf, compound, full, timeAt } from './tune.js';
import { DRUMS, drumsOn } from './sounds.js';
import { beams } from './beams.js';
import { called, colorOf } from './names.js';
import { letterName, solfege } from '../lesson/names.js';

/* The figures for each kind of beat: about as they're learned (a beat is du, du de, then what's longer
   and what's shorter), then the rest. A letter for each note, by its length (whole, half, quarter, eighth,
   sixteenth), a dot after a dotted one, a capital for a rest, and brackets round a triplet. */
const TWOS = 'q ee Q h ssss ess sse (eee) e.s se. ses q.e eqe Ee eE h. w', THREES = 'q. eee qe eq Q. h. ssssss ssee eess esse e.se qss Qe qE', MIXED = 'q ee Q q. eee qe eq e E ssss ess sse';
const LETTERS = 'whqes';
/* On a staff of strums: a measure of them, by how many beats there are to one and what kind; then a beat or so at a time. One goes down (v) or up (^), or it's muted (x). */
const STRUMMED = {
  2: 'qvqv qveve^ eve^eve^ eve^Ee^ qvqx', 3: 'qvqvqv qveve^qv qvqveve^ qveve^eve^ eve^eve^eve^',
  4: 'qvqvqvqv qveve^qveve^ qvqveve^eve^ qveve^Ee^eve^ eve^eve^eve^eve^ qvqxqvqx',
  '2.': 'q.vq.v qve^qve^ evevevevevev', '3.': 'q.vq.vq.v qve^qve^qve^', '4.': 'q.vq.vq.vq.v qve^qve^qve^qve^',
};
const STROKES = 'qv eve^ Ee^ qx exe^ q.ve^ hv wv Q svs^svs^ evsvs^', IN_THREES = 'q.v qve^ evevev eve^ev Ee^ev q.x h.v Q.', UNEVEN = 'qv q.v ev eve^ evevev qve^ qx Q E', DOES = { v: 'down-bow', '^': 'up-bow', x: 'x' };

const long = (ev) => ev.reduce((t, e) => t + e.len, 0);
/** The events of one, each note on this pitch. half: the beat's a half note, so each is twice as long. After its length and its dot
    each can have how it's strummed. */
export function eventsOf(text, pitch, half = false) {
  let inside = false;
  return [...text.matchAll(/([()])|([whqes])(\.?)([v^x]?)/gi)].flatMap(([, bracket, letter, dot, how], k, all) => {
    if (bracket) { inside = bracket === '('; return []; }
    const d = VALUES[LETTERS.indexOf(letter.toLowerCase())] * (half ? 2 : 1), dots = dot ? 1 : 0;
    const tup = !inside ? '' : all[k - 1][1] ? 's' : all[k + 1][1] ? 'e' : 'm';
    return [{ len: d * (dots ? 1.5 : 1) * (tup ? 2 / 3 : 1), d, dots, p: letter > 'Z' ? [{ ...pitch }] : [], ...(how ? { marks: [DOES[how]] } : {}), ...(tup ? { tup } : {}) }];
  });
}
const HOW = { 'down-bow': ['D', ' down'], 'up-bow': ['U', ' up'], x: ['x', ' muted'] }, how = (e, k) => HOW[e.marks?.[0]]?.[k] || '';
const sayOf = (ev) => ev.map((e) => `${e.dots ? 'dotted ' : ''}${VALUE_NAMES[e.d]}${e.p.length ? how(e, 1) : ' rest'}`).join(', ');

/** The figures there are for a rhythm in the time measure m is in, that fit in one: [[its text, its events]]. */
export const figuresIn = (tune, m = 0) => (compound(tune, m) ? THREES : timeAt(tune, m)[1] === 8 ? MIXED : TWOS).split(' ')
  .map((text) => [text, eventsOf(text, { n: 34, a: 0 }, beatOf(tune, m) === 96)]).filter(([, ev]) => long(ev) <= full(tune, m) && ev.every((e) => e.d <= VALUES[0]));
/** Those for a staff of strums; a whole measure of them has a | before it. */
export function strumsIn(tune, m = 0) {
  const beat = beatOf(tune, m), all = full(tune, m), threes = compound(tune, m), odd = !threes && timeAt(tune, m)[1] === 8;
  const list = [...(odd ? '' : STRUMMED[`${all / beat}${threes ? '.' : ''}`] || 'qv'.repeat(all / beat)).split(' ').filter(Boolean).map((text) => `|${text}`), ...(threes ? IN_THREES : odd ? UNEVEN : STROKES).split(' ')];
  return list.map((text) => [text, eventsOf(text, { n: 34, a: 0 }, beat === 96)]).filter(([, ev]) => long(ev) <= all && ev.every((e) => e.d <= VALUES[0]));
}
/** The picture on one's button, and what it's called; with what it's said like in names, if there's one. as: 'sticks', or 'strums', with which way each
    goes instead. */
export function pictured(ev, time, names = '', as = '') {
  // By itself in a measure, to be beamed and said as it would be on the beat.
  const alone = { key: 0, mode: 'major', time, tempo: 100, pickup: 0, measures: [{ ev, chords: [], len: long(ev) }] };
  return { picture: figure(ev, beams(alone, 0), as === 'strums' ? ev.map((e) => how(e, 0)) : names && called(alone, 0, names).map(([x = '']) => x), as), says: sayOf(ev) };
}
/** { el, fit(tune, m, as): makes them the figures for the time a measure's in, or for a staff of strums (as pictured has it) }, or those of
    them in only, an activity's. A button's value is its figure. */
export function blocks(only) {
  const el = h('div', { class: 'ns-blocks', role: 'group', 'aria-label': 'Rhythms' });
  let is = '';
  function fit(tune, m, as = '') {
    const time = timeAt(tune, m), names = ['du', 'ta', 'count'].includes(tune.names) ? tune.names : '', now = `${time} ${names} ${as}`;
    if (now === is) return;
    is = now;
    el.replaceChildren(...(as === 'strums' && !only ? strumsIn : figuresIn)(tune, m).filter(([text]) => !only || only.includes(text)).map(([text, ev]) => {
      const { picture, says } = pictured(ev, time, names, as);
      return h('button', { type: 'button', class: text[0] === '|' && 'whole', tabIndex: -1, value: text, 'aria-label': says }, picture);
    }));
  }
  return { el, fit };
}

/* What lights the buttons for some pitches. A button's value says which it is: 'n.a'. */
const lit = (el) => (list) => { for (const b of el.children) b.classList.toggle('on', list.some(({ n, a }) => b.value === `${n}.${a}`)); };
/** Those of a staff of drums, or the ones in only: { el, fit(kit): makes them the ones that staff has, show(list): lights
    the pads for these pitches }. */
export function pads(only) {
  const el = h('div', { class: 'ns-pads', role: 'group', 'aria-label': 'Drums' }), made = (all) => el.replaceChildren(...all.map(({ n, a, name, letter }) => h('button', { type: 'button', tabIndex: -1, value: `${n}.${a}`, 'aria-label': name }, name, letter && h('i', {}, letter))));
  let is;
  function fit(kit) { if (only || kit === is) return; is = kit; made(drumsOn(kit)); }
  if (only) made(DRUMS.filter(({ n, a }) => only.some((x) => x.n === n && x.a === a)));
  return { el, fit, show: lit(el) };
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
