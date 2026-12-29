/* Where the music slows down or speeds up: words over a staff ("rit.", "accel.", "a tempo") that are played, too. Nothing more is kept
   of them than the words, so every file and link has them. Pure, like tune.js. */
import { cap, lastUsed, pace } from './tune.js';

/** The words there are buttons for, and what they're called. */
export const PACES = { 'rit.': 'Slowing down', 'accel.': 'Speeding up', 'a tempo': 'Back to the tempo' };

const SLOWER = /^(?:rit|ritard|rall|ritardando|rallentando|ritenuto|slowing|slow down)\b/, FASTER = /^(?:accel|accelerando|stringendo|speeding up|speed up)\b/, BACK = /^(?:a tempo|in tempo|tempo (?:i|1|primo))\b/;
/** What some words do to how fast it goes: { by: what the tempo's times by the end of it }, or { by: 1, at: true } when it's as it was from there on; or null. */
export function paceIn(text) {
  const all = text.toLowerCase().trim().replace(/^(?:un )?poco a poco /, ''), little = /\bpoco\b|\ba little\b/.test(all), lot = /\bmolto\b|\ba lot\b/.test(all), said = all.replace(/^(?:(?:un )?poco|molto) /, '');
  if (BACK.test(said)) return { by: 1, at: true };
  if (SLOWER.test(said)) return { by: little ? 0.85 : lot ? 0.55 : 0.7 };
  return FASTER.test(said) ? { by: little ? 1.15 : lot ? 1.6 : 1.35 } : null;
}

const MOST = 4;                              // how many measures one goes on for, when nothing says where it ends
/** How fast each measure goes, next to its own tempo: for each, [[ticks from its start, how many times as fast], …], in between which it changes
    evenly; or nothing, where it's in tempo. One goes on till the next of these words or tempo, or till a section, a repeat, an ending or
    a double bar is over, after which it's in tempo again. */
export function easing(tune) {
  const M = tune.measures, last = lastUsed(tune), out = [], begins = [0];
  if (!M.some((x) => x.texts?.some(({ text }) => paceIn(text)))) return out;
  for (let m = 0; m <= last; m++) begins.push(begins[m] + cap(tune, m));
  // Where the music's in tempo by itself: a tempo, and the start of what comes after a part of it.
  const fresh = (m) => m > last || !!(M[m].tempo || M[m].sec || M[m].rs || M[m].end !== M[m - 1].end || M[m - 1].re || M[m - 1].dbl);
  const says = [];
  for (let m = 0; m <= last; m++) {
    if (m && fresh(m)) says.push({ t: begins[m], m, by: 1, at: true });
    // The same words over two staves are for everyone, once.
    const here = new Map();
    for (const { t, text } of M[m].texts || []) { const is = paceIn(text); if (is && t < cap(tune, m)) here.set(t, is); }
    for (const [t, is] of [...here].sort(([a], [b]) => a - b)) says.push({ t: begins[m] + t, m, ...is });
  }
  says.push({ t: begins[last + 1], m: last + 1, by: 1, at: true });
  const add = (from, to, a, b) => {
    for (let m = 0; m <= last; m++) {
      const x = Math.max(from, begins[m]), y = Math.min(to, begins[m + 1]), at = (t) => a + (b - a) * (t - from) / (to - from);
      if (y > x) (out[m] ||= [[0, 1]]).push([x - begins[m], at(x)], [y - begins[m], at(y)]);
    }
  };
  let now = 1;
  says.slice(0, -1).forEach((x, k) => {
    const next = says[k + 1];
    if (x.at) { now = 1; return; }
    // Into another tempo that's the same way, it goes just as far as that.
    const other = M[next.m]?.tempo && next.t === begins[next.m] ? pace(tune, next.m) / pace(tune, x.m) : 1, to = (other - 1) * (x.by - 1) > 0 ? other : now * x.by;
    const end = Math.min(next.t, x.t + MOST * cap(tune, x.m));
    add(x.t, end, now, to);
    if (end < next.t) add(end, next.t, to, to);
    now = to;
  });
  return out;
}

/** How long it is to a time in a measure, in ticks as they'd be in tempo. points: that measure's, from easing(). */
export function eased(points, t) {
  if (!points) return t;
  let long = 0, [at, was] = points[0];
  const over = (len, a, b) => (Math.abs(a - b) < 1e-9 ? len / a : len * Math.log(b / a) / (b - a));
  for (const [x, by] of points.slice(1)) {
    if (x > at) {
      if (t <= x) return long + over(t - at, was, was + (by - was) * (t - at) / (x - at));
      long += over(x - at, was, by);
    }
    [at, was] = [x, by];
  }
  return long + t - at;
}
