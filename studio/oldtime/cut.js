/* Recording a tune rep by rep (record.js): how long a rep is, where each rep of a take is, the reps
   Kyle picks (an intro, keepers and an outro for each instrument), and the recording each
   instrument's picks make for the Old Time Corner (oldtime/reps.js plays it). No page and no sound.

   A take: { id, tune (the Old Time Corner tune's id), inst, created, rate, pcm (Int16Array), down (the sample its
   first downbeat is heard on), len (seconds in a rep), bpm }. Its reps are len apart from down; one
   that isn't whole doesn't count, but what's after the last one is the outro's tail.
   Picks, for each instrument: { intro: [take id, rep], outro: [take id, rep], keep: [[take id, rep], ...] }. */
import { full, beatOf, crooked, lastUsed, newTune, resize, setChord, Q } from '../../notation/tune.js';
import { order } from '../../notation/form.js';
import { INSTRUMENTS } from '../../oldtime/clean.js';
import { measureOf } from '../../oldtime/timing.js';

export const TAIL = 6;          // seconds the outro may ring on, at most
export const GAP = 0.05;        // seconds of what came after each rep, kept to fade across (oldtime/reps.js)

/* Once through the tune as it's played, at tempo beats a minute (a beat as the tempo counts it):
   { len (seconds in a rep, its whole measures), pick (seconds of pickup before the first downbeat),
   beat (seconds), bar (seconds in its first whole measure) }. */
export function repOf(tune, tempo) {
  const M = tune.measures, last = lastUsed(tune), tick = 60 / (tempo * beatOf(tune));
  let ticks = 0;
  for (const m of order(tune)) {
    if (m > last || (m === 0 && tune.pickup) || M[m].cont) continue;
    let len = full(tune, m);
    if (crooked(tune, m)) {
      len = 0;
      for (let k = m; k <= last && (k === m || M[k].cont); k++) len += M[k].ev.reduce((a, e) => a + e.len, 0);
    }
    ticks += len;
  }
  const first = tune.pickup && M.length > 1 ? 1 : 0;
  return { len: ticks * tick, pick: (tune.pickup || 0) * tick, beat: 60 / tempo, bar: full(tune, first) * tick };
}

/* Once through a form: the shortest run of parts it's that run again and again (AABB of AABB AABB). */
export function onceOf(form) {
  const n = form.length;
  for (let p = 1; p < n; p++) if (n % p === 0 && form.every((x, i) => x === form[i % p])) return form.slice(0, p);
  return [...form];
}

/* An Old Time Corner tune's chords, once through its form, as a tune of Notation Station's (for the
   computer to play, and repOf), a beat a quarter note at its bpm. */
export function chordTune(t) {
  const list = onceOf(t.form).flatMap((name) => t.parts.find((p) => p.name === name)?.chords || []);
  const tune = newTune({ time: [t.beats, 4], tempo: Math.round(t.bpm) || 100, measures: Math.max(1, list.length) });
  // Every measure starts with its chord, the one still going if it has none of its own, so all of them count.
  let going = '';
  list.forEach((text, m) => {
    const got = measureOf(text, t.beats) || { beats: t.beats, chords: [] };
    if (got.beats !== t.beats) resize(tune, m, Math.round(got.beats * Q));
    let at = 0;
    const was = going;
    for (const c of got.chords) {
      if (c.name && setChord(tune, { m, t: Math.round(at * Q) }, c.name)) going = c.name;
      at += c.beats;
    }
    if (was && !tune.measures[m].chords.some((c) => c.t === 0)) setChord(tune, { m, t: 0 }, was);
  });
  return tune;
}

/* Does a take go with reps len long (recorded at this tempo, and the tune as long as it was)? */
export const fits = (take, len) => Math.abs(take.len - len) < 0.002;

/* How many whole reps a take has, with shift seconds added to where it's heard (lining it up). */
export function repsIn(take, shift = 0) {
  const down = take.down + shift * take.rate, n = take.len * take.rate;
  return Math.max(0, Math.floor((take.pcm.length - down) / n + 1e-6));
}

/* The sample rep k of a take starts on. */
export const repAt = (take, k, shift = 0) => take.down + shift * take.rate + k * take.len * take.rate;

/* An instrument's first picks, from its first take: the first rep the intro, the last the outro, and
   the ones between them kept (or all, when there are only one or two). */
export function firstPicks(take, shift = 0) {
  const n = repsIn(take, shift);
  if (!n) return null;
  const all = Array.from({ length: n }, (_, k) => [take.id, k]);
  return { intro: all[0], outro: all[n - 1], keep: n > 2 ? all.slice(1, -1) : all };
}

const same = (a, b) => !!a && !!b && a[0] === b[0] && a[1] === b[1];
/* Picks with rep [take, k] made (or not) one of its role: 'intro', 'outro' or 'keep'. */
export function toggle(picks, role, rep) {
  const p = { intro: null, outro: null, keep: [], ...picks };
  if (role === 'keep') p.keep = p.keep.some((x) => same(x, rep)) ? p.keep.filter((x) => !same(x, rep)) : [...p.keep, rep];
  else p[role] = same(p[role], rep) ? null : rep;
  return p;
}
export const has = (picks, role, rep) => (role === 'keep' ? !!picks?.keep?.some((x) => same(x, rep)) : same(picks?.[role], rep));

/* Picks without the takes that are gone, or don't go with reps len long. */
export function usable(picks, takes, len, shift = 0) {
  const ok = (r) => {
    const t = r && takes.find((x) => x.id === r[0]);
    return !!t && fits(t, len) && r[1] < repsIn(t, shift);
  };
  return { intro: ok(picks?.intro) ? picks.intro : null, outro: ok(picks?.outro) ? picks.outro : null, keep: (picks?.keep || []).filter(ok) };
}
/* Are they all there: an intro, an outro and a keeper? */
export const whole = (p) => !!(p.intro && p.outro && p.keep.length);

/* Each instrument's recording, from its picks (all instruments' that are whole, of takes recorded at
   one rate): its intro from pre seconds before the downbeat, its keepers, its outro and the tail, each
   rep with GAP seconds of what came after it (but the outro, which has its tail).
   { rate, pre, len, gap, tail, stems: { inst: Float32Array }, keep: { inst: n } }, or null. */
export function cut(all, takes, len, { shift = 0, pre: most = 2, fixed = false } = {}) {
  len = Math.round(len * 1e4) / 1e4;      // as the site keeps it (oldtime/clean.js)
  const got = INSTRUMENTS.map((inst) => [inst, usable(all[inst], takes, len, shift)]).filter(([, p]) => whole(p));
  if (!got.length) return null;
  const take = (r) => takes.find((x) => x.id === r[0]);
  const rate = take(got[0][1].intro).rate;
  if (got.some(([, p]) => [p.intro, p.outro, ...p.keep].some((r) => take(r).rate !== rate))) return null;
  const n = len * rate;
  // As much before the downbeat as every intro has, and as much after the outros as the longest one rings.
  // (Or just pre, fixed, to go with recordings made before: what an intro hasn't is silence.)
  const pre = fixed ? most : Math.floor(1000 * Math.max(0, Math.min(most, ...got.map(([, p]) => repAt(take(p.intro), p.intro[1], shift) / rate)))) / 1000;
  const tail = Math.min(TAIL, Math.max(0, ...got.map(([, p]) => {
    const t = take(p.outro);
    return (t.pcm.length - repAt(t, p.outro[1] + 1, shift)) / rate;
  })));
  const P = Math.round(pre * rate), m = (len + GAP) * rate, stems = {}, keep = {};
  const at = (k) => P + Math.round(m * k);       // where slot k starts (the intro's downbeat is 0)
  for (const [inst, p] of got) {
    const o = at(1 + p.keep.length), size = o + Math.round(n + tail * rate), out = new Float32Array(size);
    const put = (r, at, from, count) => {
      const t = take(r), a = Math.round(repAt(t, r[1], shift)) - from;
      for (let i = 0; i < count && at + i < size; i++) { const j = a + i; out[at + i] = j >= 0 && j < t.pcm.length ? t.pcm[j] / 32768 : 0; }
    };
    put(p.intro, 0, P, at(1));
    p.keep.forEach((r, i) => put(r, at(1 + i), 0, at(2 + i) - at(1 + i)));
    put(p.outro, o, 0, size - o);
    // In and out without a click.
    const fade = Math.min(size, Math.round(0.01 * rate));
    for (let i = 0; i < fade; i++) { out[i] *= i / fade; out[size - 1 - i] *= i / fade; }
    stems[inst] = out;
    keep[inst] = p.keep.length;
  }
  return { rate, pre, len, gap: GAP, tail: Math.round(tail * 100) / 100, stems, keep };
}
