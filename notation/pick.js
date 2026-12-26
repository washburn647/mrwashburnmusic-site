/* Lists to pick a key or a time signature from, which show the one there is now: { el, show(what it is) }. set() is told the one that's picked, and
   then the keyboard writes notes again. */
import { TIMES, keyName } from './tune.js';
import { h } from './parts.js';

/** set(key, mode) */
export function keyPick(label, set) {
  const el = h('select', { 'aria-label': label, onchange: () => { const [k, mode] = el.value.split(' '); set(Number(k), mode); el.blur(); } },
    ['major', 'minor', 'mixolydian', 'dorian'].map((mode) => h('optgroup', { label: mode[0].toUpperCase() + mode.slice(1) },
      [0, 1, 2, 3, 4, 5, 6, -1, -2, -3, -4, -5, -6].map((k) => h('option', { value: `${k} ${mode}` }, keyName(k, mode))))));
  return { el, show(k, mode) {
    const now = `${k} ${mode}`;
    if (![...el.options].some((o) => o.value === now)) el.append(h('option', { value: now }, keyName(k, mode)));
    el.value = now;
  } };
}
/** set([beats, unit]) */
export function timePick(label, set) {
  const el = h('select', { 'aria-label': label, onchange: () => { set(el.value.split('/').map(Number)); el.blur(); } });
  return { el, show(time) {
    const now = time.join('/');
    if (![...el.options].some((o) => o.value === now)) el.replaceChildren(...[...new Set([...TIMES, now])].map((t) => h('option', { value: t }, t)));
    el.value = now;
  } };
}
