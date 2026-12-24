/* Changes to a course's map that move more than one thing, kept apart from the page so they can be
   tried in Node (tests/courses.test.mjs). Each changes the course's tiles in place. */
import { COLS, ROWS } from '../../courses/clean.js';

const hits = (t, x, y, w) => t.y === y && t.x < x + w && x < t.x + t.w;

/* No empty rows: closes the gaps. */
export function close(tiles) {
  const rows = [...new Set(tiles.map((t) => t.y))].sort((a, b) => a - b);
  for (const t of tiles) t.y = rows.indexOf(t.y);
}

/* a and b trade places, on the map and along its lines. */
function trade(tiles, a, b) {
  const swap = (id) => (id === a.id ? b.id : id === b.id ? a.id : id);
  for (const t of tiles) t.next = t.next.map(swap);
  [a.next, b.next] = [b.next, a.next];
  [a.x, a.y, a.w, b.x, b.y, b.w] = [b.x, b.y, b.w, a.x, a.y, a.w];
}

/* Puts t at a place. Onto its neighbour above or below in the same column, the two trade places;
   onto any other tile, that row and those under it move down to make room. */
export function place(tiles, t, x, y, w = t.w) {
  w = Math.max(2, Math.min(COLS, w));
  x = Math.max(0, Math.min(COLS - w, x));
  y = Math.max(0, Math.min(ROWS - 1, y));
  const on = tiles.filter((o) => o !== t && hits(o, x, y, w));
  if (on.length === 1 && Math.abs(y - t.y) === 1 && x === t.x && w === t.w && on[0].x === t.x && on[0].w === t.w) {
    trade(tiles, t, on[0]);
    return;
  }
  if (on.length) for (const o of tiles) if (o !== t && o.y >= y) o.y++;
  t.x = x; t.y = y; t.w = w;
  close(tiles);
}

/* Adds t under from (or at the foot of the map). Where from led to one tile, t goes in between. */
export function add(tiles, t, from) {
  t.next = [];
  const y = from ? from.y + 1 : Math.max(-1, ...tiles.map((o) => o.y)) + 1;
  if (from) {
    if (from.next.length === 1) { t.next = from.next; from.next = [t.id]; } else from.next.push(t.id);
    t.x = from.x; t.w = from.w;
  }
  t.y = ROWS;
  tiles.push(t);
  place(tiles, t, t.x, y);
}

/* Takes t off, joining what led to it to what it led to. */
export function remove(tiles, t) {
  tiles.splice(tiles.indexOf(t), 1);
  for (const o of tiles) {
    if (o.next.includes(t.id)) o.next = [...new Set(o.next.flatMap((id) => (id === t.id ? t.next : [id])))].filter((id) => id !== o.id);
  }
  close(tiles);
}

export function toggle(a, b) {
  if (a === b) return;
  a.next = a.next.includes(b.id) ? a.next.filter((id) => id !== b.id) : [...a.next, b.id];
}

/* A new branch: its name goes beside the other branches' names, from the same tile. */
export function addBranch(course, branch, label) {
  course.branches.push(branch);
  const { tiles } = course;
  const names = tiles.filter((t) => t.kind === 'label');
  const last = names[names.length - 1];
  const y = last ? last.y : Math.max(-1, ...tiles.map((t) => t.y)) + 1;
  let x = 0;
  while (x <= COLS - 2 && tiles.some((t) => hits(t, x, y, 2))) x++;
  Object.assign(label, { kind: 'label', branch: branch.id, w: 2, next: [] });
  const from = last && tiles.find((t) => t.next.includes(last.id));
  if (from) from.next.push(label.id);
  tiles.push(label);
  if (x <= COLS - 2) Object.assign(label, { x, y }); else Object.assign(label, { x: 0, y: Math.max(...tiles.map((t) => t.y || 0)) + 1 });
}
