/* A tune Kyle recorded rep by rep in the studio (clean.js's reps): the way it plays. Each
   instrument's recording is its intro rep (from 0, its first downbeat at pre, the tune's start), its
   keepers, then its outro rep and the tail, each rep len seconds and gap more of what followed it. It plays the intro, then each
   instrument's keepers in an order of its own (all of them, then all again in another order), and
   once End is pressed, the outros, at the start of a rep. stretch.js plays it that way on the audio
   thread; this is the same in seconds, for the page. */
import { INSTRUMENTS } from './clean.js';
import { beatList } from './timing.js';

export const AHEAD = 400;     // reps planned: as good as for ever
export const LEAD = 1.5;      // End this near a rep's end ends after the next one

/* A plan for stretch.js: { pre, len, gap, tail, segs, outro, end }. segs[k] (k from 1) is each
   instrument's keeper for rep k (its place among them, -1 for none), and outro the outro's place
   (after the keepers). end: the rep that's the outro, -1 till End. */
export function planOf(tune, rand = Math.random) {
  const { len, gap = 0, tail = 0, keep, off } = tune.reps;
  return { pre: tune.start, len, gap, tail, segs: deal(keep, AHEAD, rand, off), outro: INSTRUMENTS.map((i) => (keep[i] ? keep[i] : -1)), end: -1 };
}

/* Each instrument's keepers, rep by rep, but those taken out (off): [null (the intro), [keeper per instrument], ...]. */
export function deal(keep, n, rand = Math.random, off = {}) {
  const out = [null], bags = {}, last = {};
  for (let k = 1; k < n; k++) {
    out.push(INSTRUMENTS.map((inst) => {
      const many = keep[inst] || 0;
      if (!many) return -1;
      if (!bags[inst]?.length) bags[inst] = shuffled(many, rand, last[inst], off?.[inst]);
      return (last[inst] = bags[inst].shift());
    }));
  }
  return out;
}
function shuffled(n, rand, not, out = []) {
  const a = [...Array(n).keys()].filter((x) => !out.includes(x));
  if (!a.length) a.push(...Array(n).keys());
  n = a.length;
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  if (n > 1 && a[0] === not) [a[0], a[n - 1]] = [a[n - 1], a[0]];
  return a;
}

/* Where rep k starts as it plays (the intro at 0), and which rep t is in. */
export const repStart = (p, k) => (k ? p.pre + k * p.len : 0);
export const repAt = (p, t) => (t < p.pre + p.len ? 0 : 1 + Math.floor((t - p.pre - p.len) / p.len));
/* How long it plays: to the end of the outro's tail, or of all it has planned. */
export const lengthOf = (p) => (p.end >= 0 ? repStart(p, p.end) + p.len + p.tail : repStart(p, p.segs.length));

/* Where instrument i (its place in INSTRUMENTS) is in its recording at t, or -1 when it's silent. */
export function sourceAt(p, i, t) {
  if (t < 0 || t >= lengthOf(p)) return -1;
  const k = p.end >= 0 ? Math.min(p.end, repAt(p, t)) : repAt(p, t);
  if (!k) return t;
  const slot = k === p.end ? p.outro[i] : p.segs[k]?.[i];
  return slot < 0 || slot === undefined ? -1 : slotAt(p, slot) + (t - repStart(p, k));
}

/* Where a recording's keeper n is (its outro after them). */
export const slotAt = (p, n) => p.pre + (p.len + (p.gap || 0)) * (1 + n);

/* The rep End makes the outro, pressed at t: the next one, or the one after when the next is too
   near to hear it coming. */
export function endAt(p, t) {
  const next = repAt(p, t) + 1;
  return repStart(p, next) - t < LEAD ? next + 1 : next;
}

/* A rep tune timed for so many reps (rounds) one after another, for timing.js: its form that many
   times over, at the pace its reps go (len for once through), from the intro's downbeat. */
export function timed(tune, rounds) {
  const beats = beatList(tune).reduce((a, b) => a + b, 0);
  return { ...tune, bars: undefined, bpm: (beats * 60) / tune.reps.len, form: Array(rounds).fill(tune.form).flat() };
}
