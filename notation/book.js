/* Several tunes' pages, one after another as in a book: as many tunes to a page as fit whole, or one to
   a page; numbers at the bottom; and a first page with what the book's called and what's in it. */
import { pages, WIDE, TALL } from './print.js';
import { h, drawn } from './parts.js';

const EDGE = 52;                           // the margin, as the tunes' own pages have it (print.js)
const APART = 46;                          // between two tunes on a page
const FOOT = 24;                           // a page's number, from the bottom
const FONT = '"Times New Roman", Times, serif', NAME = 34, LINE = 27;     // the first page: how big the book's name is, and how far apart its lines are

const sheet = (...kids) => drawn('svg', { viewBox: `0 0 ${WIDE} ${TALL}`, width: WIDE, height: TALL }, ...kids);
const words = (text, x, y, size, anchor = 'start', style = 'normal') => drawn('text', { x, y, 'font-size': size, 'font-family': FONT, 'font-style': style, 'text-anchor': anchor, fill: '#000' }, text);

/* What's in it, on as many pages as that takes: list is [[a tune's title, who it's by, its page]]. */
function first(title, list) {
  const pen = h('canvas').getContext('2d'), out = [];
  const wide = (text, size, style = '') => { pen.font = `${style} ${size}px ${FONT}`; return pen.measureText(text).width; };
  let y = 0;
  const page = () => { out.push(sheet()); y = EDGE + LINE; };
  page();
  if (title) {
    const size = Math.min(NAME, NAME * (WIDE - 2 * EDGE) / wide(title, NAME));
    out[0].append(words(title, WIDE / 2, EDGE + NAME, size, 'middle'));
    y = EDGE + NAME + 2.4 * LINE;
  }
  for (const [name, by, at] of list) {
    if (y > TALL - EDGE) page();
    const long = (size) => [wide(name, size), by && wide(by, size, 'italic') + 12], all = long(18), size = Math.min(18, 18 * (WIDE - 2 * EDGE - 80) / (all[0] + (all[1] || 0))), [own, his] = long(size);
    // Dots go across to the number.
    out.at(-1).append(words(name, EDGE, y, size), ...(by ? [words(by, EDGE + own + 12, y, size, 'start', 'italic')] : []), words(at, WIDE - EDGE, y, 18, 'end'),
      drawn('path', { d: `M${WIDE - EDGE - 34} ${y - 1.5}H${EDGE + own + (his || 0) + 10}`, stroke: '#000', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-dasharray': '0 7' }));
    y += LINE;
  }
  return out;
}

/** Puts a book's pages in host. list: [{ id, tune, code (a QR code, or null) }], in order; title: what it's
    called, if anything; contents: has a list of them first; each: every tune starts a page; size: the
    music's (print.js), and tempo, whether that's on it; made: a Map this keeps, from one time to the next, of each tune's pages. */
export async function book(host, list, { title = '', contents = false, each = false, size, tempo, made = new Map() }) {
  const away = h('div'), out = [], on = [];
  away.style.width = `${WIDE}px`;
  host.replaceChildren(away);
  let low = Infinity;                      // how far down the page there's music
  for (const { id, tune, code } of list) {
    const known = `${id} ${size || ''} ${!!code}`;
    if (!made.has(known)) {
      await pages(away, tune, { size, tempo, code: code?.cloneNode(true) });
      made.set(known, [...away.children].map(({ firstElementChild: svg }) => {
        // How far down it goes, as big as it's printed.
        const by = WIDE / svg.viewBox.baseVal.width, { y, height } = svg.getBBox();
        return { svg, low: (y + height) * by, box: svg.getAttribute('viewBox') };
      }));
    }
    made.get(known).forEach((page, k, { length }) => {
      const under = low + APART - EDGE;
      const fits = !k && length === 1 && !each && under + page.low <= TALL - EDGE;
      if (!fits) out.push(sheet());
      if (!k) on.push([tune.title || 'Untitled', tune.composer, out.length]);
      const y = fits ? under : 0;
      out.at(-1).append(drawn('svg', { y, width: WIDE, height: TALL, viewBox: page.box, overflow: 'visible' }, ...page.svg.cloneNode(true).childNodes));
      low = y + page.low;
    });
  }
  if (out.length > 1) out.forEach((page, k) => page.append(words(k + 1, WIDE / 2, TALL - FOOT, 15, 'middle')));
  const front = (title || contents) && list.length ? first(title, contents ? on : []) : [];
  host.replaceChildren(...[...front, ...out].map((page) => h('div', {}, page)));
}
