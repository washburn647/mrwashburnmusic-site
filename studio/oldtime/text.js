/* A tune's chords and form as Kyle types them in the studio (/studio/oldtime/), and back.

   A part's chords: a measure each, with | between measures, and a line for each phrase.
     D | D | G | D A          four measures; the last is D then A
     D D G D                  a chord a measure can go with spaces alone
     D | % | G | %            % is the measure before again
     D / / A | G / D /        one beat a mark (/ is another beat of the chord before)
     D | G | 3/4 D | A        a measure of its own length: three beats in a tune of two
     D | G | D | A ×2         ×2 plays the line (or what's since the last ×) twice
   A new line (or ||) starts a new phrase: the chart shows each on a line of its own. */

import { formOf, CHORD_LEN } from '../../oldtime/clean.js';
import { measureOf, METER } from '../../oldtime/timing.js';

const TIMES = /^[x×]\s*(\d+)$/i;

/* What Kyle typed for a part → { chords: ['D', 'D', 'G', 'D A'], rows: [4] }. rows: how many
   measures on each line (each copy a ×n makes is a line of its own). */
export function partOf(text) {
  const chords = [];
  const rows = [];
  for (const line of String(text || '').split(/\n|\|\|/)) {
    let since = [];
    const done = () => { if (since.length) { chords.push(...since); rows.push(since.length); } since = []; };
    // "×2" ends a stretch: what's before it in the line (since the last one) goes that many times.
    for (const bit of line.split(/((?:^|[\s|])[x×]\s*\d+(?=[\s|]|$))/i)) {
      const m = TIMES.exec(bit.replace(/^[\s|]+/, ''));
      if (m) {
        const copy = [...since];
        done();
        for (let i = 1; i < Math.min(16, Number(m[1])); i++) { since = [...copy]; done(); }
        continue;
      }
      since.push(...measuresIn(bit, since.length ? since[since.length - 1] : chords[chords.length - 1]));
    }
    done();
  }
  const out = chords.slice(0, 64);
  let left = out.length;
  const lines = [];
  for (const n of rows) { if (left <= 0) break; lines.push(Math.min(n, left)); left -= n; }
  return { chords: out, rows: lines };
}

/* The measures in a stretch of one line. prev: the measure before it, for %. Without any |, each
   word is a measure ("D D G D"), unless it uses / marks or a length ("D / / A", "3/4 D"): then
   it's one. */
function measuresIn(text, prev) {
  const s = String(text || '').trim();
  if (!s) return [];
  const words = s.split(/\s+/);
  const one = words.includes('/') || METER.test(words[0]);
  const bits = s.includes('|') ? s.split('|').map((x) => x.trim().replace(/\s+/g, ' ')) : one ? [words.join(' ')] : words;
  while (bits.length && !bits[0]) bits.shift();
  while (bits.length && !bits[bits.length - 1]) bits.pop();
  const out = [];
  for (const b of bits) {
    const last = out.length ? out[out.length - 1] : prev;
    out.push(b === '%' ? last ?? '' : b.slice(0, CHORD_LEN));
  }
  return out;
}

/* Just the chords (partOf). */
export const chordsOf = (text) => partOf(text).chords;

/* The other way: a line for each row ("D | D | G | D A"). A measure of two chords on a line of its
   own has its barlines ("| D A |"), or it would read as two. */
export function chordsText(chords, rows) {
  const lines = [];
  let i = 0;
  for (const n of rows?.length > 1 ? rows : [chords.length]) {
    const line = chords.slice(i, i + n).join(' | ');
    lines.push(n === 1 && measuresIn(line).length > 1 ? `| ${line} |` : line);
    i += n;
  }
  return lines.join('\n');
}

/* The measures that can't be read (measureOf), by their number in the part: [3, 7]. */
export const badMeasures = (chords) => chords.map((c, i) => (measureOf(c, 4) ? 0 : i + 1)).filter(Boolean);

/* "AABB ×3" (or x3) → A A B B A A B B A A B B: a ×n plays all since the last one n times.
   "(AABB)×2 C" → A A B B A A B B C, and "A (BC)×2" → A B C B C: brackets say what a ×n plays. */
export function formIn(text) {
  const out = [];
  let since = [];
  let group = null;    // inside ( ): what's in it so far
  let closed = null;   // the bracket just closed, for a ×n after it
  for (const bit of String(text || '').toUpperCase().split(/([X×]\s*\d+|[()])/)) {
    const m = /^[X×]\s*(\d+)$/.exec(bit);
    if (bit === '(') { group = []; closed = null; continue; }
    if (bit === ')') {
      if (group) { out.push(...group); closed = group; group = null; since = []; }
      continue;
    }
    if (m) {
      if (group) continue;
      for (let i = 1; i < Math.min(20, Number(m[1])); i++) out.push(...(closed || since));
      since = [];
      closed = null;
      continue;
    }
    const names = formOf(bit);
    if (!names.length) continue;
    if (group) { group.push(...names); continue; }
    closed = null;
    out.push(...names);
    since.push(...names);
  }
  if (group) out.push(...group);
  return out.slice(0, 200);
}

/* The other way: the shortest stretch that repeats, and how many times ("AABB ×3"), with what
   comes after it ("AABB ×3 AA"). */
export function formText(form) {
  const join = (list) => (list.every((n) => n.length === 1) ? list.join('') : list.join(' '));
  const n = form.length;
  for (let len = 1; len <= n / 2; len++) {
    if (n % len || !form.every((x, i) => x === form[i % len])) continue;
    return `${join(form.slice(0, len))} ×${n / len}`;
  }
  for (let len = 2; len <= n / 2; len++) {
    let k = 1;
    while ((k + 1) * len <= n && form.slice(k * len, (k + 1) * len).every((x, i) => x === form[i])) k++;
    if (k > 1) return `${join(form.slice(0, len))} ×${k} ${join(form.slice(k * len))}`;
  }
  return join(form);
}
