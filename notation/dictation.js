/* What's played in time, as it would be written: which part of which beat each note was meant for,
   and how long it was held. Pure, like tune.js.

   Nobody plays exactly on the beat, so for each beat it weighs how far off his notes would be from a
   rhythm against how usual that rhythm is, all of it together: a sixteenth or a triplet has to be
   plainly there. If he's always a little early or late (or the sound is, on its way to him), that's
   found and taken off first. */
import { cap, full, phase, compound, timeAt, pace, valueOf, restsFor, midi, apart } from './tune.js';
import { SWING } from './perform.js';

/* How far off a note can be expected to be: so many milliseconds, and so much of a beat. */
const OFF = 26, LOOSE = 0.04;
/* Closer than this (in milliseconds) and two notes are one chord, or one tap that bounced. */
const TOGETHER = 45;

/* How unusual each rhythm is in a beat, by where its notes start: in sixteenths, then in thirds. */
const FOURS = { '': 0.4, 0: 0, '02': 0.2, 2: 1.2, '0123': 1, '023': 1, '012': 1.1, '03': 1.6, '013': 3, '01': 2.6, 23: 2.4, 3: 3.4, 123: 3.4, 1: 4.5, 12: 4.5, 13: 4.5 };
const THIRDS = { '012': 1, '02': 3.6, '01': 3.6, 12: 3.6, 2: 4.5, 1: 5 };
/* A dotted quarter's beat, in sixteenths; and one that's only an eighth, in 5/8 and the like. */
const SIXES = (on) => (on === '03' ? 2.5 : (on === '02' ? 1.5 : 0.2) + (on && !on.startsWith('0') ? 1 : 0) + 0.9 * [...on].filter((x) => x % 2).length);
const TWOS = { '': 0.3, 0: 0, '01': 0.8, 1: 2 };
/* What a whole take has to gain by having any sixteenths in it, or triplets, or being swung. */
const FINER = 2.5, THREES = 3, SWUNG = 3;

/** The beats from measure m on, up to a time: { t (when it starts, in ticks from the start of m), size, m, at (where in a whole
    measure), whole (a beat as long as they are, so it can be in three) }. */
export function beatsOf(tune, m, end) {
  const out = [];
  for (let t = 0, k = m; t < end; k++) {
    const last = Math.min(k, tune.measures.length - 1), size = k === last ? cap(tune, k) : full(tune, last), ph = k === last ? phase(tune, k) : 0;
    const beat = compound(tune, last) ? 72 : timeAt(tune, last)[1] === 8 ? 24 : 48;
    for (let x = 0; x < size;) { const long = Math.min(size - x, beat - (ph + x) % beat); out.push({ t: t + x, size: long, m: k, at: ph + x, beat, whole: long === beat }); x += long; }
    t += size;
  }
  return out;
}
const costOf = (b, unit, on) => (unit === 16 ? THIRDS[on] : unit < 12 ? 6 + on.length / 2 : b.beat === 72 ? SIXES(on) : (b.beat === 24 ? TWOS : FOURS)[on]) ?? 4;

/* The nearest places for some times (in a beat so long) that are all different, in order, the first no sooner
   than low: [each one's place in units, how far off they are, squared and added up], or null when there's no room. */
function places(times, unit, size, low) {
  const top = size / unit;
  if (times.length > top + 1 - low) return null;
  let best = null;
  (function go(k, from, on, off) {
    if (best && off >= best[1]) return;
    if (k === times.length) { best = [on, off]; return; }
    for (let g = from; g <= top - (times.length - 1 - k); g++) go(k + 1, g + 1, [...on, g], off + (times[k] - g * unit) ** 2);
  })(0, low, [], 0);
  return best;
}

/** Where each of some times (in ticks, in order) was meant to be, the likeliest way: { cost, at: [ticks] }. has: { fine, threes,
    finest }, whether there can be sixteenths and triplets in it, and as small as thirty-seconds and triplets of sixteenths. off: how far off a note usually is. */
export function settleOn(times, beats, has, off, keen = {}) {
  const spread = 2 * off * off;
  // The best way so far with the next beat's first place free, and with it taken by a note just before it.
  let ways = [{ cost: 0, at: [] }, null], i = 0;
  for (const b of beats) {
    const from = i;
    while (i < times.length && times[i] < b.t + b.size) i++;
    const here = times.slice(from, i).map((t) => t - b.t), next = [null, null];
    const units = [...(b.beat === 24 && !has.fine ? [24] : has.fine || b.size % 24 ? [12] : [24]), ...(has.threes && b.whole && b.beat === 48 ? [16] : []), ...(has.finest ? [6, ...(b.size % 24 ? [] : [8]), ...(b.size === 24 ? [4] : [])] : [])];
    for (const [taken, way] of ways.entries()) {
      if (!way) continue;
      let found = false;
      const tryIn = (unit) => {
        const fit = places(here, unit, b.size, taken);
        if (!fit) return;
        found = true;
        const [on, far] = fit, top = b.size / unit, over = on.at(-1) === top ? 1 : 0;
        // Said in sixteenths, whatever they were looked for in.
        const say = [...(taken ? [0] : []), ...on.slice(0, on.length - over)].map((g) => (unit === 24 ? g * 2 : g)).join('');
        const usual = unit === 16 && (say === '' || say === '0') ? 99 : costOf(b, unit, say);
        const cost = way.cost + far / spread + usual * (keen[unit] ?? 1);
        if (!next[over] || cost < next[over].cost) next[over] = { cost, at: [...way.at, ...on.map((g) => b.t + g * unit)] };
      };
      units.forEach(tryIn);
      // So many that they only fit as thirty-seconds.
      if (!found) tryIn(6);
      if (!found) { const cost = way.cost + 20; if (!next[0] || cost < next[0].cost) next[0] = { cost, at: [...way.at, ...here.map((t) => b.t + Math.min(b.size - 6, Math.round(t / 6) * 6))] }; }
    }
    ways = next;
  }
  return ways.filter(Boolean).reduce((a, b) => (b.cost < a.cost ? b : a));
}

/** What he played, from measure m on, as events to write there. played: [{ on, off, p, str }], in order: when each note
    started and stopped, in ticks from the start of m (off: none while it's still held), its pitches, and the strings they were
    on, if he played it on some. from and to: where he began, and where it has to end, if it does. can: { fine, threes }, whether
    there are sixteenths and triplets; what isn't said is found. now: what time it is. speed: how fast it was, 1 as written.
    Returns { ev (from `from` to the end of the last measure he played in), end (when the last note stops), used: { fine, threes },
    swung (his eighths swing, so they're written even) }, or null when there's nothing. */
export function written(played, tune, m, { from = 0, to = Infinity, can = {}, now = Infinity, speed = 1 } = {}) {
  const tick = 60000 / (pace(tune, Math.min(m, tune.measures.length - 1)) * speed);        // how many milliseconds one is
  const list = [];
  for (const { on, off = now, p, str = [] } of played) {
    const last = list.at(-1);
    // Neither along with the clicks before it begins, nor the first note after it.
    if (on < from - 20 || on > to - 12) continue;
    if (last && (on - last.on) * tick < TOGETHER) { p.forEach((q, k) => { if (!last.p.some((y) => midi(y) === midi(q))) { last.p.push(q); last.str.push(str[k] || 0); } }); last.off = Math.max(last.off, off); continue; }
    list.push({ on, off, p: [...p], str: p.map((q, k) => str[k] || 0) });
  }
  if (!list.length) return null;
  const last = list.at(-1), beats = beatsOf(tune, m, Math.min(to, Math.max(last.on + 200, last.off < 1e5 ? last.off + 96 : 0))).filter((b) => b.t + b.size > from), off = Math.hypot(OFF / tick, LOOSE * 48);
  const keen = { 12: can.fine ? 0.4 : 1, 16: can.threes ? 0.4 : 1 }, either = (is) => (is === undefined ? [false, true] : [is]);
  /* Eighths that swing, as even ones: where a time would be, if a beat's first eighth weren't so much of it. */
  const evenly = (t, part) => {
    const b = part > 0.5 && beats.findLast((x) => x.t <= t), f = b && (t - b.t) / 48;
    return b?.beat === 48 && b.whole ? b.t + 24 * (f < part ? f / part : 1 + (f - part) / (1 - part)) : t;
  };
  const swings = timeAt(tune, m)[1] > 4 ? [0.5] : tune.swing ? [SWING[tune.swing]] : [0.5, SWING[2]];
  let best = null;
  for (let late = -120; late <= 150; late += 10) for (const part of swings) {
    const times = list.map((x) => evenly(Math.max(from, x.on - late / tick), part)), shy = (late / 60) ** 2 / 2 + (part > 0.5 && !tune.swing ? SWUNG : 0);
    // What swings has no triplets to tell apart from it, unless he says so.
    for (const fine of either(can.fine)) for (const threes of part > 0.5 && !can.threes ? [false] : either(can.threes)) {
      const way = settleOn(times, beats, { fine, threes }, off, keen), cost = way.cost + shy + (fine && !can.fine ? FINER * (part > 0.5 ? 2 : 1) : 0) + (threes && !can.threes ? THREES : 0);
      if (!best || cost < best.cost - 1e-9) best = { ...way, cost, late: late / tick, swung: part > 0.5 };
    }
  }
  return { ...spell(list.map((x, k) => ({ ...x, at: best.at[k], off: x.off - best.late })), beats, tune, from), swung: best.swung };
}

/* The notes, now that it's known where they start, with how long each is, and rests where he let go. */
function spell(list, beats, tune, from) {
  const beatAt = (t) => beats.findLast((b) => b.t <= t) || beats[0], over = (t) => { const b = beatAt(t); return b.t + b.size; };
  const notes = list.map(({ at, off, p, str }, k) => {
    const next = list[k + 1]?.at ?? Infinity, b = beatAt(at);
    // As far as the next one, unless he let go long before it: then to the end of the beat he let go in.
    let end = Math.min(next, over(at));
    while (end < next && end + 0.35 * b.beat < off && over(end) > end) end = Math.min(next, over(end));
    if (next - at < 2 * b.beat) end = next;
    // In order from the lowest, as everything a note has for each of its pitches is.
    const order = p.map((_, j) => j).sort((x, y) => midi(p[x]) - midi(p[y]));
    return { at, end, ...apart({ p: order.map((j) => p[j]), str: order.map((j) => str[j]) }) };
  });
  return asWritten(notes, beats, tune, from);
}

/** The last of some beats or measures that starts by a time, as an index, or the first. */
export function lastBy(list, t) { let a = 0, z = list.length; while (z - a > 1) { const k = (a + z) >> 1; if (list[k].t <= t) a = k; else z = k; } return a; }

/** Notes that start and end at places there are in these beats, [{ at, end, p, str }], one after another, as events from `from` to the end of the last
    measure there's one in: { ev, end (when the last one does), used }, as written() has them. */
export function asWritten(notes, beats, tune, from = 0) {
  const beatAt = (t) => beats[lastBy(beats, t)], bars = new Map(), ev = [], last = notes.at(-1);
  for (const b of beats) { const bar = bars.get(b.m); if (bar) bar.size += b.size; else bars.set(b.m, { t: b.t, size: b.size }); }
  const headsOf = (n, first) => ({ p: n.p.map((x) => ({ ...x })), ...(first && n.str?.some(Boolean) ? { str: [...n.str] } : {}) });
  let t = from, i = 0;
  /* The note there is at a time that's no sooner than the last one asked for, if there is one; notes[i] is that or the next. */
  const noteAt = (x) => { while (notes[i]?.end <= x) i++; return notes[i]?.at <= x ? notes[i] : undefined; };
  /* Up to a time, some or all of a note, or a rest: in as few notes as show the beat. */
  const put = (to, n) => {
    while (t < to) {
      const on = beatAt(t), bar = bars.get(on.m), here = Math.min(to, bar.t + bar.size) - t, pos = on.at + t - on.t;
      const bits = n ? lengths(pos, here, on.beat, bar.size) : restsFor(tune, Math.min(on.m, tune.measures.length - 1), pos, here);
      for (const { len, d, dots } of bits) { const first = n && t === n.at; t += len; ev.push({ len, d, dots, ...(n ? headsOf(n, first) : { p: [] }), ...(n && t < n.end ? { tie: true } : {}) }); }
    }
  };
  const upTo = (end) => { while (t < end) { const n = noteAt(t); put(Math.min(end, n ? n.end : notes[i]?.at ?? end), n); } };
  /* Three in the time of two, each so long (by), from the notes there. */
  const three = (by) => {
    const out = [], a = t;
    let was = null;
    for (const x of [a, a + by, a + 2 * by]) {
      const n = noteAt(x);
      if (n && n === was) Object.assign(out.at(-1), { len: 2 * by, d: 3 * by }); else out.push({ len: by, d: 1.5 * by, dots: 0, ...(n ? headsOf(n, x === n.at) : { p: [] }), tup: 'm' });
      was = n;
    }
    out[0].tup = 's';
    out.at(-1).tup = 'e';
    if (was?.end > a + 3 * by) out.at(-1).tie = true;
    ev.push(...out);
    t = a + 3 * by;
  };
  // The beats in three, by where something starts or ends inside them; two that are together three quarters in the time of two; and eighths and sixteenths in three.
  const points = [...new Set(notes.flatMap((n) => [n.at, n.end]))], on = new Set(points), threes = [];
  let k = 0;
  for (const b of beats) {
    const all = [];
    for (; points[k] < b.t + b.size; k++) if (points[k] > b.t) all.push(points[k] - b.t);
    for (let e = 0; e + 24 <= b.size; e += 24) {
      const here = all.filter((x) => x > e && x < e + 48).map((x) => x - e), t = b.t + e, was = threes.at(-1);
      if (e + 48 <= b.size && here.some((x) => x % 6) && here.every((x) => x % 16 === 0)) {
        const wide = was?.by === 16 && was.t === t - 48 && was.m === b.m && (b.at % 96 === 48 || bars.get(b.m).size === 144) && was.here.every((x) => x === 32) && here.every((x) => x === 16) && !on.has(t);
        if (wide) was.by = 32; else threes.push({ t, m: b.m, by: 16, here });
        e += 24;
      } else if (here.some((x) => x < 24 && x % 12 && x % 8 === 4)) {
        for (const s of [0, 12]) if (here.some((x) => x > s && x < s + 12 && x % 6)) threes.push({ t: t + s, by: 4 });
      } else if (here.some((x) => x < 24 && x % 6)) threes.push({ t, by: 8 });
    }
  }
  for (const b of threes) { upTo(b.t); three(b.by); }
  const { t: a, size } = bars.get(beatAt(last.end - 1).m);
  upTo(a + size);
  const inThree = (x) => { const b = threes[lastBy(threes, x)]; return b && x >= b.t && x < b.t + 3 * b.by; };
  return { ev, end: last.end, used: { fine: notes.some((n) => (n.at - beatAt(n.at).t) % 24 > 0 && !inThree(n.at)), threes: threes.length > 0 } };
}

/* A note so long from a place in a measure, as lengths there are notes for. One that starts on the beat is
   one note if it can be (in 6/8 and the like, up to a beat or so many whole ones); one that doesn't stops at the middle of the measure, and one on
   a sixteenth at the beat. */
function lengths(pos, len, beat, size) {
  const one = beat % 9 === 0 && len > beat && len % beat ? null : valueOf(len);
  if (one && (pos % beat === 0 || pos % beat + len <= beat)) return [{ len, ...one }];
  const half = beat === 48 && size === 192 ? 96 : 0;
  const to = beat !== 48 || pos % 24 ? beat - pos % beat : half ? half - pos % half : Infinity;
  if (pos % beat && len > to) return [...lengths(pos, to, beat, size), ...lengths(pos + to, len - to, beat, size)];
  if (one) return [{ len, ...one }];
  // The longest there is that starts here, and then the rest of it.
  for (const d of [288, 192, 144, 96, 72, 48, 36, 24, 18, 12, 6]) if (d < len && (pos + d) % Math.min(beat, d >= beat ? beat : 12) === 0) { const v = valueOf(d); if (v) return [{ len: d, ...v }, ...lengths(pos + d, len - d, beat, size)]; }
  return [{ len: 6, d: 6, dots: 0 }, ...(len > 6 ? lengths(pos + 6, len - 6, beat, size) : [])];
}
