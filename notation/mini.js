/* A tune at a glance, for its tile: its first notes on a staff, simply drawn; a rhythm's or a drum
   set's with their beams, as that's all there is to them. Or from the measure with the notes someone
   looked for (search.js), which are blue. */
import { h } from './parts.js';
import { CLEFS, clefAt, strummed, line, before, starts } from './tune.js';
import { staves, staffOf } from './staves.js';
import { inKit, STRUM } from './sounds.js';
import { beams } from './beams.js';

const WIDE = 220, SPACE = 7, TOP = 24, MOST = 14;    // a staff space, where the top line is, and how many notes

export function mini(whole, { v = 0, from, to } = {}) {
  const tune = line(whole, v), { rhythm, sticks, struck: hit, sound } = staves(whole)[staffOf(whole, v)], flat = rhythm || sticks, struck = hit || sticks, notes = [], tops = new Map(), over = new Map(), found = new Set();        // tops: the line or space of the top line, by its clef; over: a note's beams
  tune.measures.forEach((M, m) => {
    if (m < (from?.m || 0) || notes.length >= MOST) return;
    if (notes.length) notes.push(null);
    const beamed = struck && beams(tune, m);
    M.ev.forEach((e, i) => {
      if (!e.p.length) return;
      notes.push(e);
      tops.set(e, CLEFS[clefAt(tune, v, m, starts(M)[i])].top);
      over.set(e, beamed?.[i] || []);
      if (from && !before({ m, i }, from) && !before(to, { m, i })) found.add(e);
    });
  });
  while (notes.length && !notes.at(-1)) notes.pop();
  const step = Math.min(17, (WIDE - 24) / Math.max(1, notes.length));
  const ink = 'fill="none" stroke="currentColor"';
  let d = (sticks ? [] : rhythm ? [2] : [0, 1, 2, 3, 4]).map((k) => `<path d="M0 ${TOP + k * SPACE}H${WIDE}" ${ink} stroke-width="1" opacity=".35"/>`).join('');
  const shown = notes.slice(0, Math.floor((WIDE - 16) / step));
  shown.forEach((e, k) => {
    const x = 14 + k * step;
    if (!e) { d += `<path d="M${x} ${TOP}V${TOP + 4 * SPACE}" ${ink} stroke-width="1" opacity=".5"/>`; return; }
    const top = tops.get(e), slash = strummed(e) || sound === STRUM, cross = !!e.marks?.includes('x'), ns = slash ? [{ n: top - 4 }] : [...e.p].sort((a, b) => a.n - b.n), y = (n) => TOP + (sticks ? 8 : rhythm ? 4 : top - n) * SPACE / 2, up = struck || ns[0].n < top - 4, open = e.d >= 96;
    d += `<g${found.has(e) ? ' color="#2F6FB5"' : ''}>`;
    for (const { n, a } of sticks && !cross && !slash && !open ? [] : ns) d += slash && !cross ? `<path d="M${x - 4} ${y(n) + 4}v-4l8-4v4z" ${open ? `${ink} stroke-width="1.2"` : 'fill="currentColor"'}/>` : cross || (!flat && struck && inKit({ n, a }).head) ? `<path d="M${x - 3.6} ${y(n) - 3}l7.2 6m0-6l-7.2 6" ${ink} stroke-width="1.6"/>` : `<ellipse cx="${x}" cy="${y(n)}" rx="4.4" ry="3.2" transform="rotate(-20 ${x} ${y(n)})" ${open ? `${ink} stroke-width="1.6"` : 'fill="currentColor"'}/>`;
    if (e.d < 192 && struck) {
      // All as high as each other.
      const high = TOP - (sticks ? -4 : rhythm ? 6 : 18), by = over.get(e), last = k + 1 === shown.length || !shown[k + 1];
      d += `<path d="M${x + 4} ${y(ns[0].n)}V${high}" ${ink} stroke-width="1.3"/>`;
      by.forEach((b, l) => { const to = /begin|continue/.test(b) && !last ? step : { 'forward hook': 5, 'backward hook': -5 }[b]; if (to) d += `<path d="M${x + 4} ${high + 1 + l * 4}h${to}" ${ink} stroke-width="2.4"/>`; });
      if (!by.length && e.d < 48) d += `<path d="M${x + 4} ${high}q1 5 5 8" ${ink} stroke-width="1.5"/>`;
      if (e.dots) d += `<circle cx="${x + 8}" cy="${y(ns[0].n) + 2.5}" r="1.3" fill="currentColor"/>`;
    } else if (e.d < 192) d += up ? `<path d="M${x + 4} ${y(ns[0].n)}V${y(ns.at(-1).n) - 20}" ${ink} stroke-width="1.3"/>` : `<path d="M${x - 4} ${y(ns.at(-1).n)}V${y(ns[0].n) + 20}" ${ink} stroke-width="1.3"/>`;
    d += '</g>';
  });
  const el = h('span', { class: 'mini', 'aria-hidden': 'true' });
  el.innerHTML = `<svg viewBox="0 0 ${WIDE} ${2 * TOP + 4 * SPACE}">${d}</svg>`;    // numbers only, from the notes
  return el;
}
