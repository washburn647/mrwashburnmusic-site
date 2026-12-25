/* What's along the bottom instead of the piano for a staff that's only struck. For a rhythm, whole
   figures to tap in, drawn as they'd be written, with what each is said like under it when the tune
   shows that (names.js); for a drum set, a pad for each thing in it. */
import { h, figure } from './parts.js';
import { VALUES, VALUE_NAMES, beatOf, compound, full, timeAt } from './tune.js';
import { KIT } from './sounds.js';
import { beams } from './xml.js';
import { called } from './names.js';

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

/** { el, fit(tune, m): makes them the figures for the time a measure's in, that fit in one }. A button's value
    is its figure. */
export function blocks() {
  const el = h('div', { class: 'ns-blocks', role: 'group', 'aria-label': 'Rhythms' });
  let is = '';
  function fit(tune, m) {
    const time = timeAt(tune, m), half = beatOf(tune, m) === 96, names = ['du', 'ta', 'count'].includes(tune.names) ? tune.names : '', now = `${time} ${names}`;
    if (now === is) return;
    is = now;
    const list = (compound(tune, m) ? THREES : time[1] === 8 ? MIXED : TWOS).split(' ').map((text) => [text, eventsOf(text, { n: 34, a: 0 }, half)]);
    el.replaceChildren(...list.filter(([, ev]) => long(ev) <= full(tune, m) && ev.every((e) => e.d <= VALUES[0])).map(([text, ev]) => {
      // By itself in a measure, to be beamed and said as it would be on the beat.
      const alone = { key: 0, mode: 'major', time, tempo: 100, pickup: 0, measures: [{ ev, chords: [], len: long(ev) }] };
      return h('button', { type: 'button', tabIndex: -1, value: text, 'aria-label': sayOf(ev) }, figure(ev, beams(alone, 0), names && called(alone, 0, names).map(([x = '']) => x)));
    }));
  }
  return { el, fit };
}

/** { el, show(list): lights the pads for these pitches }. A button's value says which it is: 'n.a'. */
export function pads() {
  const el = h('div', { class: 'ns-pads', role: 'group', 'aria-label': 'Drums' },
    KIT.map(({ n, a, name, letter }) => h('button', { type: 'button', tabIndex: -1, value: `${n}.${a}`, 'aria-label': name }, name, letter && h('i', {}, letter))));
  return { el, show(list) { for (const b of el.children) b.classList.toggle('on', list.some(({ n, a }) => b.value === `${n}.${a}`)); } };
}
