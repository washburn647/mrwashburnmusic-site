/* A tune's chords and form as Kyle types them in the studio (/studio/oldtime/), and back. */

import { formOf } from '../../oldtime/clean.js';

/* "D | D | G | D A" (or "D D G D", a chord a measure) → ['D', 'D', 'G', 'D A']. */
export function chordsOf(text) {
  const s = String(text || '').trim();
  if (!s) return [];
  const bits = s.includes('|') ? s.split('|').map((x) => x.trim().replace(/\s+/g, ' ')) : s.split(/\s+/);
  while (bits.length && !bits[0]) bits.shift();
  while (bits.length && !bits[bits.length - 1]) bits.pop();
  return bits.slice(0, 64).map((c) => c.slice(0, 16));
}
export const chordsText = (chords) => chords.join(' | ');

/* "AABB ×3" (or x3) → A A B B A A B B A A B B: a ×n plays all since the last one n times. */
export function formIn(text) {
  const out = [];
  let since = [];
  for (const bit of String(text || '').toUpperCase().split(/([X×]\s*\d+)/)) {
    const m = /^[X×]\s*(\d+)$/.exec(bit);
    if (m) {
      for (let i = 1; i < Math.min(20, Number(m[1])); i++) out.push(...since);
      since = [];
    } else {
      const names = formOf(bit);
      out.push(...names);
      since.push(...names);
    }
  }
  return out.slice(0, 200);
}

/* The other way: the shortest stretch that repeats, and how many times. */
export function formText(form) {
  const join = (list) => (list.every((n) => n.length === 1) ? list.join('') : list.join(' '));
  const n = form.length;
  for (let len = 1; len <= n / 2; len++) {
    if (n % len || !form.every((x, i) => x === form[i % len])) continue;
    return `${join(form.slice(0, len))} ×${n / len}`;
  }
  return join(form);
}
