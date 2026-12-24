/* Where a tune's measures fall in its recording, which pass of the form is playing, and which
   measures of the sheet music each part is (clean.js has the tune's shape). */

import { rangeOf } from './clean.js';

/* Every measure in the order it's played: { pass, part, i (its place in the part), chord }. */
export function measures(tune) {
  const parts = new Map(tune.parts.map((p) => [p.name, p]));
  const out = [];
  tune.form.forEach((name, pass) => {
    const p = parts.get(name);
    if (p) p.chords.forEach((chord, i) => out.push({ pass, part: name, i, chord }));
  });
  return out;
}

/* The form's passes: { part, first (its first measure in measures()), n }. */
export function passes(tune) {
  const parts = new Map(tune.parts.map((p) => [p.name, p]));
  const out = [];
  let first = 0;
  for (const name of tune.form) {
    const n = parts.get(name)?.chords.length || 0;
    out.push({ part: name, first, n });
    first += n;
  }
  return out;
}

/* When each measure starts, and (the last one) when the form ends: n + 1 times. From the tempo
   and the first downbeat, or from the measures Kyle tapped, and on at their pace past them. */
export function barTimes(tune, n = measures(tune).length) {
  const len = (tune.beats * 60) / tune.bpm;
  const bars = Array.isArray(tune.bars) && tune.bars.length >= 2 ? tune.bars : null;
  const out = [];
  for (let i = 0; i <= n; i++) {
    if (!bars) out.push(tune.start + i * len);
    else if (i < bars.length) out.push(bars[i]);
    else {
      const k = Math.min(4, bars.length - 1);
      const step = (bars[bars.length - 1] - bars[bars.length - 1 - k]) / k;
      out.push(bars[bars.length - 1] + (i - bars.length + 1) * step);
    }
  }
  return out;
}

/* Where t falls: m, the measure (-1 before the first, n after the last), and frac, how far
   through it. */
export function where(times, t) {
  const n = times.length - 1;
  if (!(t >= times[0])) return { m: -1, frac: 0 };
  if (t >= times[n]) return { m: n, frac: 0 };
  let lo = 0, hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (times[mid] <= t) lo = mid; else hi = mid - 1;
  }
  return { m: lo, frac: (t - times[lo]) / (times[lo + 1] - times[lo]) };
}

/* The beat t is on, counted from the first downbeat (before it: below 0), for the players to
   move in time. */
export function beatAt(times, beats, t) {
  const n = times.length - 1;
  const first = (times[1] - times[0]) / beats;
  const last = (times[n] - times[n - 1]) / beats;
  if (!(t >= times[0])) return (t - times[0]) / first;
  if (t >= times[n]) return n * beats + (t - times[n]) / last;
  const { m, frac } = where(times, t);
  return (m + frac) * beats;
}

/* The sheet music's measures for each part ({ A: [1, ... 8], B: [9, ... 16] }): the part's own
   range, or else the ones after the part before it. Measures are counted as players count them:
   a pickup isn't one (sheet.js). */
export function scoreMap(tune) {
  const out = {};
  let next = 1;
  for (const p of tune.parts) {
    const own = rangeOf(p.score);
    out[p.name] = own.length ? own : p.chords.map((_, i) => next + i);
    next = Math.max(next, ...out[p.name].map((x) => x + 1));
  }
  return out;
}

/* Every beat from the start of the recording to the end of the form, { t, down } (down: a
   measure's first), for the studio's click. Before the first downbeat, at the first measure's
   pace. */
export function beatTimes(times, beats) {
  const out = [];
  const first = (times[1] - times[0]) / beats;
  for (let k = 1; k <= 64 && times[0] - k * first >= 0; k++) out.unshift({ t: times[0] - k * first, down: k % beats === 0 });
  for (let m = 0; m < times.length - 1; m++) {
    const step = (times[m + 1] - times[m]) / beats;
    for (let k = 0; k < beats; k++) out.push({ t: times[m] + k * step, down: k === 0 });
  }
  out.push({ t: times[times.length - 1], down: true });
  return out;
}

/* A list of measures as a range: [1, 2, 3, 4, 5, 6, 7, 9] → "1-7, 9". */
export function rangeText(list) {
  const out = [];
  for (let i = 0; i < list.length; i++) {
    let j = i;
    while (j + 1 < list.length && list[j + 1] === list[j] + 1) j++;
    out.push(j > i ? `${list[i]}-${list[j]}` : String(list[i]));
    i = j;
  }
  return out.join(', ');
}
