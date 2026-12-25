/* A round: the tune on the first staff sung by one voice after another, each beginning when the one before it has
   gone so many measures. The other staves, and whoever plays the chords, go along with all of them. Pure, like
   tune.js.
     tune.round: { n (how many voices), by (how many measures apart they come in), times (how many times each goes
     through it) } */
import { Q, midi, isRest, starts, evOf, cap, full, phase, pace, lastUsed } from './tune.js';
import { order } from './form.js';
import { staves, staffOf } from './staves.js';

/** How many voices there can be, how far apart, and how many times through. */
export const VOICES = [2, 3, 4], APART = [1, 2, 3, 4, 6, 8, 12, 16], TIMES = [1, 2, 3, 4, 6, 8];
/** One as a link or a file has it, if it's one there can be. */
export const roundFrom = ([n, by, times]) => (VOICES.includes(n) && by >= 1 && by <= 64 && by % 1 === 0 && TIMES.includes(times) ? { n, by, times } : undefined);

/* The measures as they're played, and which of them is the first whole one. */
const played = (tune) => [order(tune).filter((m) => m <= lastUsed(tune)), tune.pickup ? 1 : 0];
/** How far apart the voices can be: less than all of it. */
export const apartIn = (tune) => { const [list, first] = played(tune); return APART.filter((by) => by < list.length - first); };

/** Where the voice before each one is when it comes in, to write its number: [{ m, t, k }], k being 1 for the
    first. With a pickup they come in on theirs, before the barline. */
export function entries(tune) {
  if (!tune.round) return [];
  const [list, first] = played(tune), { n, by } = tune.round;
  return Array.from({ length: n }, (_, k) => {
    const at = first + k * by, before = first && k, m = list[before ? at - 1 : k && at];
    return list[at] === undefined ? null : { m, t: before ? Math.max(0, cap(tune, m) - tune.pickup) : 0, k: k + 1 };
  }).filter(Boolean);
}

/* How two notes sound together, by the semitones between them: thirds and sixths best, a unison only fair. */
const SOUNDS = [0.3, -1, -0.6, 1, 1, 0.4, -0.5, 0.9, 1, 1, -0.4, -1];
/** How many measures apart they sound best, with as many voices as there can be: a round holds together with them all. */
export function best(tune) {
  const [list, first] = played(tune), bars = list.slice(first).map((m) => {
    const ev = tune.measures[m].ev, on = starts({ ev });
    return Array.from({ length: Math.ceil(cap(tune, m) / 24) }, (_, k) => { const e = ev[on.findLastIndex((t) => t <= k * 24)]; return e && !isRest(e) ? midi(e.p.at(-1)) : null; });
  });
  let top = -Infinity, is = 2;
  for (const by of apartIn(tune)) {
    let sum = 0, many = 0;
    bars.forEach((bar, m) => {
      for (let k = 1; k < VOICES.at(-1); k++) {
        const other = bars[(m + k * by) % bars.length];
        bar.forEach((x, t) => { const y = other[t], much = t % 2 ? 0.5 : 1; if (x !== null && y !== null && y !== undefined) { sum += much * SOUNDS[Math.abs(x - y) % 12]; many += much; } });
      }
    });
    if (many && sum / many > top + 0.01) { top = sum / many; is = by; }
  }
  return is;
}

/** A performance of it as a round, from measure from on, as the first voice gets there: once is the tune's by
    itself (perform.js), and on the same without the last chord left to ring. A note or a step has voice, 0 for the
    first; and when a voice is done there's a step that says over. */
export function together(tune, once, on, from) {
  const { n, by, times } = tune.round, first = tune.pickup ? 1 : 0, { played: bars, length } = once, at = (k) => bars[k]?.t ?? length, lead = at(first);
  // After a pickup, the last measure may be short by as much, and it's again as long as whole measures are.
  const m = bars.at(-1).m, short = first && !tune.measures[m + 1]?.cont ? Math.max(0, full(tune, m) - phase(tune, m) - cap(tune, m)) / Q * pace(tune) / pace(tune, m) : 0;
  const apart = at(first + by) - lead, again = length - lead + short, start = (k, j) => k * apart + j * again, last = start(n - 1, times - 1);
  const own = (x) => x.v !== undefined && !staffOf(tune, x.v), later = (x, by, more) => ({ ...x, t: x.t + by, ...more });
  const notes = [], steps = [];
  for (let k = 0; k < n; k++) {
    for (let j = 0; j < times; j++) {
      // Its last note gives way to the pickup when it goes through again.
      const to = j < times - 1 ? again : Infinity;
      for (const x of once.notes) if (own(x) && x.t < to) notes.push(later(x, start(k, j), { voice: k, dur: Math.min(x.dur, to - x.t) }));
      for (const x of once.steps) if (x.t < to) steps.push(later(x, start(k, j), { voice: k }));
    }
    steps.push({ t: start(k, times - 1) + length, voice: k, over: true });
  }
  /* What goes along: over and over from the start, then with the last voice its last time through. */
  function along(is) {
    const out = [], some = is(on), over = length - again;
    for (let j = 0; j * again < last + lead; j++) for (const x of some) if ((!j || x.t >= over - 0.001) && x.t + j * again < last + lead - 0.001) out.push(later(x, j * again));
    for (const x of is(once)) if (x.t >= lead - 0.001) out.push(later(x, last));
    return out;
  }
  const all = { notes: [...notes, ...along((x) => x.notes.filter((y) => !own(y)))], steps, chords: along((x) => x.chords), beats: along((x) => x.beats) };
  const t0 = bars.find((x) => x.m === from)?.t || 0;
  for (const key in all) all[key] = all[key].filter((x) => x.t >= t0 - 0.001).map((x) => later(x, -t0)).sort((x, y) => x.t - y.t);
  return { ...all, length: last + length - t0 };
}
