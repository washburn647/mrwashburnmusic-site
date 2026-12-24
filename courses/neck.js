/* A guitar neck drawn as in tab: the high E on top, the nut on the left, five frets. Tap a place
   to put a dot there (one on each string), tap it again to take it off. The spot left of the nut
   is the open string. A shape is written as chord books do, from the low E: x32010 (clean.js).
   makeNeck(shape, onchange) gives { el, shape(), mark(right) }. */
import { FRETS, readShape } from './clean.js';

export const OPEN = [40, 45, 50, 55, 59, 64];
const NAMES = ['low E', 'A', 'D', 'G', 'B', 'high E'];
const LETTERS = ['E', 'A', 'D', 'G', 'B', 'E'];
const NS = 'http://www.w3.org/2000/svg';
const W = 360, H = 176, NUT = 62, FW = 58, TOP = 18, GAP = 28;
const yOf = (s) => TOP + (5 - s) * GAP;
const xOf = (f) => (f ? NUT + (f - 0.5) * FW : NUT - 18);
const el = (tag, props, text) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(props)) e.setAttribute(k, v);
  if (text) e.textContent = text;
  return e;
};

/* What a shape sounds like: its notes, from the low string. */
export const sounds = (shape) => (readShape(shape) || []).flatMap((f, s) => (f < 0 ? [] : [OPEN[s] + f]));

/* Where fingers go: the fretted places, or the open strings when nothing is fretted (a chord's
   open strings need no finger, so nobody has to tap them). */
export function targets(shape) {
  const at = readShape(shape) || [];
  const fretted = at.some((f) => f > 0);
  return at.map((f) => (fretted ? f > 0 : f === 0) ? f : -1);
}
export const matches = (tried, shape) => {
  const want = targets(shape), got = readShape(tried) || [];
  return want.every((f, s) => (f >= 0 ? got[s] === f : got[s] <= 0 && (got[s] < 0 || want.some((x) => x > 0))));
};

export function makeNeck(shape, onchange) {
  let at = readShape(shape) || Array(6).fill(-1);
  const svg = el('svg', { class: 'neck', viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': 'Guitar neck' });
  svg.append(el('rect', { x: NUT, y: 6, width: FRETS * FW, height: H - 12, rx: 4, class: 'board' }));
  for (let f = 1; f <= FRETS; f++) svg.append(el('line', { x1: NUT + f * FW, x2: NUT + f * FW, y1: 6, y2: H - 6, class: 'fret' }));
  for (const f of [3, 5]) svg.append(el('circle', { cx: xOf(f), cy: H / 2, r: 6, class: 'inlay' }));
  svg.append(el('rect', { x: NUT - 3, y: 6, width: 6, height: H - 12, class: 'nut' }));
  const dots = [];
  for (let s = 5; s >= 0; s--) {
    svg.append(el('line', { x1: NUT - 32, x2: W - 6, y1: yOf(s), y2: yOf(s), class: 'string', 'stroke-width': 3.4 - s * 0.42 }));
    svg.append(el('text', { x: 14, y: yOf(s) + 5, 'text-anchor': 'middle', class: 'name' }, LETTERS[s]));
    for (let f = 0; f <= FRETS; f++) {
      const g = el('g', { class: 'spot', role: 'button', tabindex: 0, 'aria-label': f ? `${NAMES[s]} string, fret ${f}` : `${NAMES[s]} string, open` });
      g.append(el('rect', { x: f ? NUT + (f - 1) * FW : 26, y: yOf(s) - GAP / 2, width: f ? FW : NUT - 28, height: GAP, class: 'hit' }),
        el('circle', { cx: xOf(f), cy: yOf(s), r: 11, class: f ? 'dot' : 'dot open' }));
      const tap = () => { at[s] = at[s] === f ? -1 : f; svg.classList.remove('right', 'wrong'); show(); onchange?.(text(), at[s] < 0 ? null : OPEN[s] + f); };
      g.addEventListener('click', tap);
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(); } });
      dots.push([s, f, g]);
      svg.append(g);
    }
  }
  const text = () => at.map((f) => (f < 0 ? 'x' : f)).join('');
  function show() { for (const [s, f, g] of dots) { g.classList.toggle('on', at[s] === f); g.setAttribute('aria-pressed', at[s] === f); } }
  show();
  return { el: svg, shape: text, set(v) { at = readShape(v) || at; show(); }, mark(ok) { svg.classList.toggle('right', ok); svg.classList.toggle('wrong', !ok); } };
}
