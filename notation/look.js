/* The View menu: what's written under the notes (names.js), the notes' colors, and how big the music
   is. The first two are the tune's, so they go along when it's shared or printed; in a shared one
   (view.js) they're the reader's to change. How big it is, is this device's. */
import { h, remember, recall } from './parts.js';
import { NAMES } from './names.js';

const SIZES = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.15, 1.3, 1.5, 1.75, 2, 2.5];
const SAYS = { abc: 'Letter names', solfa: 'Solfège', du: 'Rhythm syllables', ta: 'Rhythm syllables', count: 'Counting' };

/** change(fn) makes a change to the tune; sized() draws it again, as big as size says. Returns
    { el: what's in the menu, fill: when the tune has changed, size }. */
export function looks(tune, change, sized) {
  const button = (label, act, more) => h('button', { type: 'button', onclick: act, ...more }, label);
  const names = Object.entries(NAMES).map(([k, label]) => [k, button(label, () => change(() => { if (tune.names === k) delete tune.names; else tune.names = k; }), { title: SAYS[k] })]);
  const colors = button('Colors', () => change(() => { if (tune.colors) delete tune.colors; else tune.colors = true; }));
  const at = button('', () => go(1), { class: 'ns-rate' });
  const step = (by) => go(SIZES[Math.max(0, Math.min(SIZES.length - 1, SIZES.indexOf(look.size) + by))]);
  const smaller = button('−', () => step(-1), { 'aria-label': 'Smaller' }), bigger = button('+', () => step(1), { 'aria-label': 'Bigger' });
  function go(size) { look.size = size; remember('notation-size', size); say(); sized(); }
  function say() {
    at.textContent = `${Math.round(look.size * 100)}%`;
    at.setAttribute('aria-label', `Size: ${at.textContent}`);
    smaller.disabled = look.size === SIZES[0];
    bigger.disabled = look.size === SIZES.at(-1);
  }
  const look = {
    size: SIZES.find((x) => String(x) === recall('notation-size')) || 1,
    el: h('div', { class: 'ns-look' }, names.map(([, b]) => b), colors, h('span', {}, smaller, at, bigger)),
    fill() {
      for (const [k, b] of names) b.setAttribute('aria-pressed', tune.names === k);
      colors.setAttribute('aria-pressed', !!tune.colors);
    },
  };
  say();
  look.fill();
  return look;
}
