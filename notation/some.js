/* Some notes and some rhythms, to pick from all there are: the notes on a small piano, and the rhythms by their pictures. For an activity
   (activity.js), and for sight-reading (sight.js). */
import { isRest, midi, topOf } from './tune.js';
import { sounds } from './task.js';
import { pictured } from './blocks.js';
import { pianoKeys } from './piano.js';
import { h } from './parts.js';

/** press(number, as MIDI has it) puts a note in or takes it out. { el, show(notes: those that are in, a staff's clef, stay: those that can't be taken
    out) }: its keys go from a little under that staff to a little over it, or as far as the notes do. */
export function somePiano(press) {
  const el = h('div', { class: 'ns-piano', role: 'group', 'aria-label': 'Which notes' });
  let is = '';
  return { el, show(notes, clef, stay = []) {
    const top = topOf({ clef }), low = Math.min(top - 13, ...notes.map((x) => x.n)), high = Math.max(top + 4, ...notes.map((x) => x.n)), now = `${low} ${high}`;
    // It's made again only for other keys, so the one that's pressed keeps the focus, and the piano its place if it slides along.
    if (now !== is) {
      is = now;
      el.replaceChildren(...pianoKeys(low, high, (at, name, kind) => h('button', { type: 'button', class: kind, value: at, 'aria-label': name, onclick: () => press(at) }, kind === 'w' && h('i', {}, name[0]))));
    }
    const [on, held] = [notes, stay].map((list) => new Set(list.map((x) => String(midi(x)))));
    for (const b of el.querySelectorAll('button')) { b.setAttribute('aria-pressed', on.has(b.value)); b.disabled = held.has(b.value); }
  } };
}

/** put(text) has all that are in, once one's pressed. { el, show(there: [[a rhythm's text, its events]], some: the text of those that are in, time,
    { stay: those that can't be taken out, single: they're single notes, where a rest is for any there are }) } */
export function someRhythms(put) {
  const el = h('div', { class: 'ns-some', role: 'group', 'aria-label': 'Rhythms' });
  return { el, show(there, some, time, { stay = [], single = false } = {}) {
    const has = some.split(' ');
    el.replaceChildren(...there.map(([text, ev]) => {
      const { picture, says } = pictured(ev, time);
      return h('button', { type: 'button', value: text, 'aria-label': single && ev.every(isRest) ? 'rests' : says, 'aria-pressed': String(has.includes(text)), disabled: stay.includes(text), onclick: () => {
        const next = there.map(([x]) => x).filter((x) => (x === text) !== has.includes(x)).join(' ');
        // One with a note in it is always left.
        if (sounds(there, next)) put(next);
        el.querySelector(`[value="${text}"]`).focus();
      } }, picture);
    }));
  } };
}
