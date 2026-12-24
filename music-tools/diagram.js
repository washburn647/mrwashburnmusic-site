/* Chord diagrams as SVG markup: a fretboard box (strings up and down, the nut at the top) or a
   piano's keys. Ink is currentColor. */

import { INSTRUMENTS, barre } from './shapes.js';

export function fretboard(inst, shape, { blank = false } = {}) {
  const spec = INSTRUMENTS[inst];
  const drone = spec.drone != null;
  const n = spec.strings.length + (drone ? 1 : 0);
  const frets = shape ? (drone ? [shape.drone ? 0 : -1, ...shape.frets] : shape.frets) : new Array(n).fill(null);
  const pressed = frets.filter((f) => f > 0);
  const hi = pressed.length ? Math.max(...pressed) : 0;
  const lo = pressed.length ? Math.min(...pressed) : 0;
  const first = hi <= 4 ? 1 : lo; // the fret at the top of the box
  const rows = 4;
  const gap = 18, fh = 22, left = 22, top = 26;
  const W = left * 2 + gap * (n - 1), H = top + fh * rows + 10;
  const p = [];
  for (let i = 0; i < n; i++) p.push(`<rect x="${left + i * gap - 0.6}" y="${top}" width="1.2" height="${fh * rows}"/>`);
  for (let r = 0; r <= rows; r++) {
    const nut = r === 0 && first === 1;
    p.push(`<rect x="${left - 0.6}" y="${top + r * fh - (nut ? 3.5 : 0.6)}" width="${gap * (n - 1) + 1.2}" height="${nut ? 4.5 : 1.2}"/>`);
  }
  if (first > 1) p.push(`<text x="${left - 7}" y="${top + fh / 2 + 4}" font-size="11" text-anchor="end">${first}</text>`);
  if (!blank && shape) {
    const b = barre(shape.frets);
    if (b) {
      const from = b.from + (drone ? 1 : 0), to = b.to + (drone ? 1 : 0);
      const y = top + (b.fret - first + 0.5) * fh;
      p.push(`<rect x="${left + from * gap - 7}" y="${y - 7}" width="${(to - from) * gap + 14}" height="14" rx="7"/>`);
    }
    frets.forEach((f, i) => {
      const x = left + i * gap;
      if (f < 0) p.push(`<path d="M${x - 4} ${top - 15} l8 8 m0 -8 l-8 8" stroke="currentColor" stroke-width="1.8" fill="none"/>`);
      else if (f === 0) p.push(`<circle cx="${x}" cy="${top - 11}" r="4" fill="none" stroke="currentColor" stroke-width="1.6"/>`);
      else p.push(`<circle cx="${x}" cy="${top + (f - first + 0.5) * fh}" r="6.5"/>`);
    });
  }
  return `<svg viewBox="0 0 ${W} ${H}" fill="currentColor" font-family="Fredoka, sans-serif" class="diagram" aria-hidden="true">${p.join('')}</svg>`;
}

const WHITE = [0, 2, 4, 5, 7, 9, 11];
/* Two octaves of keys from the C at or below lo, the notes in on lit. */
export function keyboard(notes, lo = 60, octaves = 2) {
  const c0 = lo - (((lo % 12) + 12) % 12);
  const ww = 22, wh = 92, bw = 14, bh = 58;
  const on = new Set(notes);
  const w = [], b = [];
  let x = 0;
  for (let m = c0; m < c0 + 12 * octaves + 1; m++) {
    const pc = m % 12;
    if (WHITE.includes(pc)) {
      w.push(`<rect x="${x + 0.5}" y="0.5" width="${ww - 1}" height="${wh}" rx="3" class="${on.has(m) ? 'key white lit' : 'key white'}" data-midi="${m}"/>`);
      x += ww;
    } else b.push(`<rect x="${x - bw / 2}" y="0.5" width="${bw}" height="${bh}" rx="2" class="${on.has(m) ? 'key black lit' : 'key black'}" data-midi="${m}"/>`);
  }
  return `<svg viewBox="0 0 ${x + 1} ${wh + 2}" class="keys" aria-hidden="true">${w.join('')}${b.join('')}</svg>`;
}
