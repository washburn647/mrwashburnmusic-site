/* A course's map: tiles on a grid and the lines between them, for the course page and the
   studio's editor. drawMap(box, course, { tile }) fills box; tile(el, t) dresses each tile
   (the page makes it a link and gives it a star, the editor makes it something to drag). */

export const ROW = 84;     // px from one row to the next
export const TALL = 56;    // px a tile stands

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, props) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(props)) el.setAttribute(k, v);
  return el;
};

/* How many half columns and rows the map takes (never narrower than three tiles). */
export const across = (tiles) => Math.max(6, ...tiles.map((t) => t.x + t.w));
export const down = (tiles) => Math.max(1, ...tiles.map((t) => t.y + 1));

/* A line from a to b, u px to a half column. Straight down where one stands over the other;
   otherwise down, across and down with round corners; to one beside or above it, a curve. */
export function line(a, b, u) {
  const mid = (t) => (t.x + t.w / 2) * u;
  const inset = (t) => (t.kind === 'label' ? 8 : 0);   // a branch's name is shorter (map.css)
  const top = (t) => t.y * ROW + 8 + inset(t);
  const foot = (t) => t.y * ROW + 8 + TALL - inset(t);
  let x1 = mid(a), x2 = mid(b);
  if (b.y > a.y) {
    const small = a.w <= b.w ? a : b, big = small === a ? b : a;
    const c = small.x + small.w / 2;
    if (c > big.x + 0.5 && c < big.x + big.w - 0.5) x1 = x2 = c * u;
    const y1 = foot(a), y2 = top(b) - 2;
    if (Math.abs(x1 - x2) < 1) return `M${x1} ${y1}V${y2}`;
    const turn = b.y * ROW - 4, r = Math.min(8, Math.abs(x2 - x1) / 2), s = Math.sign(x2 - x1);
    return `M${x1} ${y1}V${turn - r}Q${x1} ${turn} ${x1 + s * r} ${turn}H${x2 - s * r}Q${x2} ${turn} ${x2} ${turn + r}V${y2}`;
  }
  if (b.y === a.y) {
    const right = b.x > a.x, y = a.y * ROW + 8 + TALL / 2;
    return `M${(right ? a.x + a.w : a.x) * u + (right ? -4 : 4)} ${y}H${(right ? b.x : b.x + b.w) * u + (right ? 2 : -2)}`;
  }
  const side = Math.max(a.x + a.w, b.x + b.w) * u;
  const y1 = a.y * ROW + 8 + TALL / 2, y2 = b.y * ROW + 8 + TALL / 2;
  return `M${(a.x + a.w) * u - 4} ${y1}C${side + 24} ${y1} ${side + 24} ${y2} ${(b.x + b.w) * u - 2} ${y2}`;
}

export function drawMap(box, course, { tile, cols = across(course.tiles), rows = down(course.tiles) } = {}) {
  const color = new Map(course.branches.map((b) => [b.id, b.color]));
  const byId = new Map(course.tiles.map((t) => [t.id, t]));
  const inner = document.createElement('div');
  inner.className = 'map-in';
  inner.style.setProperty('--cols', cols);
  inner.style.height = `${rows * ROW + 8}px`;
  const lines = svg('svg', { class: 'map-lines', 'aria-hidden': 'true' });
  const defs = svg('defs', {});
  const tip = svg('marker', { id: 'map-tip', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto' });
  tip.append(svg('path', { d: 'M0 0L10 5L0 10z' }));
  defs.append(tip);
  lines.append(defs);
  inner.append(lines);
  for (const t of course.tiles) {
    const el = document.createElement(tile ? tile.tag || 'div' : 'div');
    el.className = `tile ${t.kind}${t.soon ? ' soon' : ''}`;
    el.dataset.id = t.id;
    el.style.setProperty('--x', t.x);
    el.style.setProperty('--w', t.w);
    el.style.top = `${t.y * ROW + 8}px`;
    if (color.has(t.branch)) el.style.setProperty('--c', color.get(t.branch));
    const words = document.createElement('span');
    words.className = 'words';
    words.textContent = t.title;
    if (t.icon) {
      const i = document.createElement('span');
      i.className = 'tile-icon';
      i.textContent = t.icon;
      el.append(i);
    }
    el.append(words);
    tile?.dress?.(el, t);
    inner.append(el);
  }
  box.replaceChildren(inner);

  /* The lines need the map's real width: drawn now, and again when it changes. */
  const redraw = () => {
    const wide = inner.clientWidth;
    if (!wide) return;
    lines.setAttribute('viewBox', `0 0 ${wide} ${inner.clientHeight}`);
    for (const p of lines.querySelectorAll(':scope > path')) p.remove();
    for (const a of course.tiles) {
      for (const id of a.next || []) {
        const b = byId.get(id);
        if (b) lines.append(svg('path', { d: line(a, b, wide / cols), 'marker-end': 'url(#map-tip)', 'data-from': a.id, 'data-to': id }));
      }
    }
  };
  redraw();
  box.watch?.disconnect();
  box.watch = new ResizeObserver(redraw);
  box.watch.observe(inner);
  return { inner, redraw, unit: () => inner.clientWidth / cols };
}
