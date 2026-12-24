/* Where a tune's measures fall in its recording, which pass of the form is playing, and which
   measures of the sheet music each part is (clean.js has the tune's shape). */

import { rangeOf } from './clean.js';

/* A measure as Kyle writes it (one of a part's chords): its chords, and how many beats it has.
     "D"          a whole measure of D
     "D A"        D, then A: the measure split evenly
     "D / / A"    one beat a mark: D for three beats, A for one (/ is another beat of the chord before)
     "3/4 D A"    a measure of its own length (a crooked tune's short or long measure), split evenly
   With / marks, a measure is as many beats as it has marks and chords: "D / /" in a tune of two
   beats is a measure of three. "" is a measure with no chord shown.
   Returns { beats, chords: [{ name, beats }] }, or null when it can't be read. */
export const METER = /^(\d{1,2})\/(\d{1,2})$/;
export function measureOf(text, beats) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  let own = null;
  if (words.length && METER.test(words[0])) {
    own = Number(METER.exec(words[0])[1]);
    if (own < 1 || own > 16) return null;
    words.shift();
  }
  if (words.length > 16) return null;
  const marked = words.includes('/');
  if (!marked) {
    const n = own || beats;
    return { beats: n, chords: words.map((name) => ({ name, beats: n / words.length })) };
  }
  const chords = [];
  for (const w of words) {
    if (w === '/') {
      if (chords.length) chords[chords.length - 1].beats++;
      else chords.push({ name: '', beats: 1 });
    } else chords.push({ name: w, beats: 1 });
  }
  const count = chords.reduce((a, c) => a + c.beats, 0);
  if (count > 16) return null;
  if (own && own !== count) {
    // "3/4 D / A /" says three but marks four: the marks share out the three.
    for (const c of chords) c.beats *= own / count;
  }
  return { beats: own || count, chords };
}

/* The beats in each measure of a part. */
export const beatsOf = (part, beats) => part.chords.map((c) => measureOf(c, beats)?.beats || beats);

/* A part's rows on the chart: the phrases Kyle wrote on lines of their own (rows), or else
   rows of up to eight. Lists of how many measures each. */
export function rowsOf(part) {
  const n = part.chords.length;
  if (Array.isArray(part.rows) && part.rows.length && part.rows.reduce((a, b) => a + b, 0) === n) return part.rows;
  const out = [];
  for (let i = 0; i < n; i += 8) out.push(Math.min(8, n - i));
  return out;
}

/* Every measure in the order it's played: { pass, part, i (its place in the part), chord, beats }. */
export function measures(tune) {
  const parts = new Map(tune.parts.map((p) => [p.name, { p, beats: beatsOf(p, tune.beats) }]));
  const out = [];
  tune.form.forEach((name, pass) => {
    const got = parts.get(name);
    if (got) got.p.chords.forEach((chord, i) => out.push({ pass, part: name, i, chord, beats: got.beats[i] }));
  });
  return out;
}

/* The form's passes: { part, first (its first measure in measures()), n, round }. round: which
   time through the tune it is, when the form is the same parts over and over (AABB ×3: the
   first four are round 0); otherwise 0. */
export function passes(tune) {
  const parts = new Map(tune.parts.map((p) => [p.name, p]));
  const out = [];
  let first = 0;
  const unit = roundOf(tune.form);
  tune.form.forEach((name, k) => {
    const n = parts.get(name)?.chords.length || 0;
    out.push({ part: name, first, n, round: Math.floor(k / unit) });
    first += n;
  });
  return out;
}

/* How many passes make one time through: the shortest stretch the form repeats (it may end
   partway through one, as AABB AABB AA does), or all of it. */
export function roundOf(form) {
  const n = form.length;
  for (let len = 2; len <= n / 2; len++) if (form.every((x, i) => x === form[i % len])) return len;
  return n || 1;
}

/* The beats in each of the tune's measures, in the order they're played (a list as long as
   measures(), each tune.beats unless that measure has its own). */
export const beatList = (tune) => measures(tune).map((m) => m.beats);

/* When each measure starts, and (the last one) when the form ends: n + 1 times. From the tempo
   and the first downbeat, or from the measures Kyle tapped, and on at their pace past them.
   A measure of its own length (measureOf) takes its own number of beats. */
export function barTimes(tune, n = measures(tune).length) {
  const list = beatList(tune);
  const beatsAt = (i) => list[i] ?? tune.beats;
  const beat = 60 / tune.bpm;
  const bars = Array.isArray(tune.bars) && tune.bars.length >= 2 ? tune.bars : null;
  const out = [];
  for (let i = 0; i <= n; i++) {
    if (!bars) out.push(i ? out[i - 1] + beatsAt(i - 1) * beat : tune.start);
    else if (i < bars.length) out.push(bars[i]);
    else {
      // On at the pace of the last few tapped: their beat, times this measure's beats.
      const last = bars.length - 1, k = Math.min(4, last);
      let counted = 0;
      for (let j = last - k; j < last; j++) counted += beatsAt(j);
      out.push(out[i - 1] + ((bars[last] - bars[last - k]) / counted) * beatsAt(i - 1));
    }
  }
  return out;
}

/* The tempo the tapped measures say: beats a minute, from the middle one of their beats. */
export function tappedBpm(bars, list, beats) {
  const steps = bars.slice(1).map((b, i) => (b - bars[i]) / (list[i] ?? beats)).sort((a, b) => a - b);
  return steps.length ? 60 / steps[steps.length >> 1] : 0;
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

/* beats: a number (every measure the same) or a list (beatList()): the beats in measure i. */
const beatsIn = (beats, i) => (Array.isArray(beats) ? beats[i] ?? beats[beats.length - 1] ?? 2 : beats);

/* The beat t is on, counted from the first downbeat (before it: below 0), for the players to
   move in time. */
export function beatAt(times, beats, t) {
  const n = times.length - 1;
  const first = (times[1] - times[0]) / beatsIn(beats, 0);
  const last = (times[n] - times[n - 1]) / beatsIn(beats, n - 1);
  const before = (m) => { let s = 0; for (let i = 0; i < m; i++) s += beatsIn(beats, i); return s; };
  if (!(t >= times[0])) return (t - times[0]) / first;
  if (t >= times[n]) return before(n) + (t - times[n]) / last;
  const { m, frac } = where(times, t);
  return before(m) + frac * beatsIn(beats, m);
}

/* The beat of the measure t is in: { first (beatAt() of its downbeat), n (its beats), secs (a
   beat, in seconds) }. */
export function beatOf(times, beats, t) {
  const n = times.length - 1;
  const m = Math.max(0, Math.min(n - 1, where(times, t).m));
  const k = beatsIn(beats, m);
  return { first: beatAt(times, beats, times[m]), n: k, secs: (times[m + 1] - times[m]) / k };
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
  const b0 = beatsIn(beats, 0);
  const first = (times[1] - times[0]) / b0;
  for (let k = 1; k <= 64 && times[0] - k * first >= 0; k++) out.unshift({ t: times[0] - k * first, down: k % b0 === 0 });
  for (let m = 0; m < times.length - 1; m++) {
    const n = Math.max(1, Math.round(beatsIn(beats, m)));
    const step = (times[m + 1] - times[m]) / n;
    for (let k = 0; k < n; k++) out.push({ t: times[m] + k * step, down: k === 0 });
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
