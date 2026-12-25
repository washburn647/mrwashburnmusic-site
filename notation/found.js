/* What's right in a tune someone wrote by ear (task.js's checked), a measure at a time: on the music, and in
   words for the lists. A link to what they wrote says it too, as the tune's found: { v: the line of music
   that's theirs, is: [what checked() says of each measure] }. It's gone once the music's changed. */
import { h } from './parts.js';
import { line, measureAt } from './tune.js';
import { inShort } from './staves.js';

/** How many are right, of those there were to write: { right, of }. */
export const tally = (is) => ({ right: is.filter((x) => x === 'right').length, of: is.filter((x) => x !== null).length });
const inWords = ({ found }) => { const { right, of } = tally(found.is); return `${right} of ${of} right`; };

/** What to say of a tune with its title: whose it is, if that's asked for or some of it was right; and that, or what key it's in. */
export const about = (tune, whose) => [(whose || tune.found) && tune.composer, tune.found ? inWords(tune) : inShort(tune)].filter(Boolean).join(' · ');
/** The same for a list of them, where it's whose they are that tells those with one title apart. */
export function abouts(tunes) {
  const many = new Map();
  for (const { title } of tunes) many.set(title, (many.get(title) || 0) + 1);
  return (tune) => about(tune, tune.title && many.get(tune.title) > 1);
}
/** Whose each is and how much of it's right, to paste in a spreadsheet; or '' when they aren't by ear. */
export const results = (tunes) => tunes.filter((t) => t.found).map((t) => `${t.composer || t.title}\t${inWords(t)}`).join('\n');

const SAYS = { right: '✓', rhythm: 'Rhythm ✓', notes: 'Notes ✓' };
/** The boxes for some measures of a line of music on the page (draw.js): list is [{ m, is }]. */
export const boxesFor = (page, L, list) => list.flatMap(({ m, is }) => page.around(L, ...measureAt(L, m)).map((r) => {
  const el = h('div', { class: is === 'right' ? 'right' : '' }, SAYS[is] && h('span', {}, SAYS[is]));
  Object.assign(el.style, { left: `${r.x}px`, top: `${r.top}px`, width: `${r.x2 - r.x}px`, height: `${r.bottom - r.top}px` });
  return el;
}));
/** Those a tune says it has, for its page. */
export const foundOn = (page, tune) => (tune.found ? boxesFor(page, line(tune, tune.found.v || 0), listOf(tune.found.is).filter(({ m }) => tune.measures[m])) : []);
/** The measures to mark, of what checked() says: those with something in them. */
export const listOf = (is) => is.flatMap((x, m) => (x === null || x === 'none' ? [] : { m, is: x }));
