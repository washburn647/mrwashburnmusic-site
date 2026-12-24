/* A tune at a glance, for its tile: its first notes on a staff, simply drawn. */
import { h } from './parts.js';
import { topOf } from './tune.js';

const WIDE = 220, SPACE = 7, TOP = 24, MOST = 14;    // a staff space, where the top line is, and how many notes

export function mini(tune) {
  const top = topOf(tune), notes = [];
  for (const M of tune.measures) {
    if (notes.length >= MOST) break;
    if (notes.length) notes.push(null);
    for (const e of M.ev) if (e.p.length) notes.push(e);
  }
  while (notes.length && !notes.at(-1)) notes.pop();
  const y = (n) => TOP + (top - n) * SPACE / 2, step = Math.min(17, (WIDE - 24) / Math.max(1, notes.length));
  const ink = 'fill="none" stroke="currentColor"';
  let d = Array.from({ length: 5 }, (_, k) => `<path d="M0 ${TOP + k * SPACE}H${WIDE}" ${ink} stroke-width="1" opacity=".35"/>`).join('');
  notes.slice(0, Math.floor((WIDE - 16) / step)).forEach((e, k) => {
    const x = 14 + k * step;
    if (!e) { d += `<path d="M${x} ${TOP}V${TOP + 4 * SPACE}" ${ink} stroke-width="1" opacity=".5"/>`; return; }
    const ns = [...e.p].sort((a, b) => a.n - b.n), up = ns[0].n < top - 4, open = e.d >= 96;
    for (const { n } of ns) d += `<ellipse cx="${x}" cy="${y(n)}" rx="4.4" ry="3.2" transform="rotate(-20 ${x} ${y(n)})" ${open ? `${ink} stroke-width="1.6"` : 'fill="currentColor"'}/>`;
    if (e.d < 192) d += up ? `<path d="M${x + 4} ${y(ns[0].n)}V${y(ns.at(-1).n) - 20}" ${ink} stroke-width="1.3"/>` : `<path d="M${x - 4} ${y(ns.at(-1).n)}V${y(ns[0].n) + 20}" ${ink} stroke-width="1.3"/>`;
  });
  const el = h('span', { class: 'mini', 'aria-hidden': 'true' });
  el.innerHTML = `<svg viewBox="0 0 ${WIDE} ${2 * TOP + 4 * SPACE}">${d}</svg>`;    // numbers only, from the notes
  return el;
}
