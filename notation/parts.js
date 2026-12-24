/* What the editor's page is built from: an element, and the pictures on its buttons. */

export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...kids.flat().filter((x) => x != null && x !== false));
  return el;
}

/* ---- Pictures for the buttons ---- */
export function svg(box, body) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', box);
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = body;         // fixed drawings only, below
  return s;
}
const head = (open) => `<ellipse cx="9" cy="27" rx="5.6" ry="4" transform="rotate(-22 9 27)" ${open ? 'fill="none" stroke="currentColor" stroke-width="2"' : ''}/>`;
const flags = (n) => Array.from({ length: n }, (_, k) => `<path d="M14.2 ${4 + k * 5}c1 5 7 5 5 11 0-3-2-5-5-6z"/>`).join('');
const NOTE = {
  192: '<ellipse cx="11" cy="20" rx="7" ry="4.4" fill="none" stroke="currentColor" stroke-width="2.6"/>',
  96: `${head(true)}<path d="M13.4 4h1.6v21h-1.6z"/>`,
  48: `${head()}<path d="M13.4 4h1.6v21h-1.6z"/>`,
  24: `${head()}<path d="M13.4 4h1.6v21h-1.6z"/>${flags(1)}`,
  12: `${head()}<path d="M13.4 4h1.6v21h-1.6z"/>${flags(2)}`,
  6: `${head()}<path d="M13.4 4h1.6v21h-1.6z"/>${flags(3)}`,
};
export const noteIcon = (d) => svg('0 0 22 34', NOTE[d]);
export const TIE = '<path d="M4 12q12 11 24 0q-12 7-24 0z"/><ellipse cx="4" cy="7" rx="4" ry="3"/><ellipse cx="28" cy="7" rx="4" ry="3"/>';
export const TRIPLET = '<path d="M3 13V8h9M20 8h9v5" fill="none" stroke="currentColor" stroke-width="1.6"/><text x="16" y="13" text-anchor="middle" font-size="13" font-weight="600">3</text><ellipse cx="5" cy="29" rx="4" ry="3"/><ellipse cx="16" cy="29" rx="4" ry="3"/><ellipse cx="27" cy="29" rx="4" ry="3"/><path d="M8 17h1.4v12H8zM19 17h1.4v12H19zM30 17h1.4v12H30z"/>';
export const REST = '<path d="M7 4l7 9c-4 4-3 7 1 12-6-3-9 0-5 5-7-4-5-11 1-9l-6-7c4-4 4-6 2-10z"/>';
export const repeat = (flip) => `<g ${flip ? 'transform="translate(24 0) scale(-1 1)"' : ''}><path d="M3 4h4v24H3zM9.5 4h1.6v24H9.5z"/><circle cx="16" cy="12" r="2.3"/><circle cx="16" cy="20" r="2.3"/></g>`;
/* Play the last measure again: the sign for it in a part. */
export const SAME = '<path d="M22 4h4L10 28H6z"/><circle cx="9" cy="10" r="2.6"/><circle cx="23" cy="22" r="2.6"/>';
