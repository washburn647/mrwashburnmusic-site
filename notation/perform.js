/* What a tune sounds like: when each note starts, how long and how loud it is, with the repeats
   taken and the marks played, every line of music together. Pure, like tune.js. */
import { Q, order, midi, isRest, keyAlter, before, starts, evOf, count } from './tune.js';

const LOUD = { pp: 0.45, p: 0.6, mp: 0.8, mf: 1, f: 1.3, ff: 1.6 };
const SWELL = 1.4;                          // how much a hairpin changes when no dynamic says
const STRONG = { accent: 1.3, 'strong-accent': 1.45 };

/* How loud a line is, as written: (t, in ticks from the tune's start) → 1 as usual. A dynamic holds
   till the next, and a hairpin goes to the one that follows it. */
function loudness(tune, v) {
  const list = tune.measures.flatMap((M) => evOf(M, v)), turns = [{ t: 0, end: 1, from: 1, to: 1 }];
  let now = 1, t = 0;
  for (let i = 0; i < list.length;) {
    const { dyn, hair } = list[i], start = t;
    if (dyn) now = LOUD[dyn];
    if (dyn && !hair) turns.push({ t, end: t + 1, from: now, to: now });
    if (!hair) { t += list[i++].len; continue; }
    do t += list[i++].len; while (list[i]?.hair === hair && !list[i].dyn);
    const to = LOUD[list[i]?.dyn] || (hair === '<' ? now * SWELL : now / SWELL);
    turns.push({ t: start, end: t, from: now, to });
    now = to;
  }
  return (at) => { const x = turns.findLast((y) => y.t <= at + 0.01); return x.from + (x.to - x.from) * Math.min(1, (at - x.t) / (x.end - x.t)); };
}
/* Every line's. One with no dynamics of its own goes by the line above it, if they're one
   instrument's: a staff's second voice, or a piano's other hand. */
function balance(tune) {
  const out = [];
  for (let v = 0; v < count(tune); v++) {
    const own = tune.measures.some((M) => evOf(M, v).some((e) => e.dyn || e.hair)), what = v && tune.lines[v - 1];
    out.push(own || !(what.voice || what.brace) ? loudness(tune, v) : out[v - 1]);
  }
  return out;
}

/* An ornament's quick notes on a pitch, in ticks: [{ midi, dur }], the last held for the rest of it. */
function ornament(tune, x, mark, dur) {
  const by = (k) => midi(k ? { n: x.n + k, a: keyAlter(tune.key, x.n + k) } : x);
  const q = Math.min(6, dur / 6);
  if (mark === 'mordent') return [[0, q], [-1, q], [0, dur - 2 * q]].map(([k, d]) => ({ midi: by(k), dur: d }));
  if (mark === 'turn') return [[1, q], [0, q], [-1, q], [0, dur - 3 * q]].map(([k, d]) => ({ midi: by(k), dur: d }));
  const n = Math.max(3, Math.floor(dur / q / 2) * 2 - 1);                 // back on the note itself at the end
  return Array.from({ length: n }, (_, k) => ({ midi: by(k % 2), dur: k < n - 1 ? q : dur - (n - 1) * q }));
}

/* Where a measure's times fall when its fermatas are held, for everyone: ticks → ticks. */
const HELD = 0.75;
function holding(list) {
  const held = [];
  for (const ev of list) {
    let t = 0;
    for (const e of ev) { if (e.marks?.includes('fermata')) held.push([t, t + e.len]); t += e.len; }
  }
  held.sort((x, y) => x[0] - y[0]);
  return (t) => {
    let more = 0, to = 0;
    for (const [a, b] of held) { more += Math.max(0, Math.min(t, b) - Math.max(a, to)); to = Math.max(to, b); }
    return t + HELD * more;
  };
}

/** What to play: { notes: [{ t, dur, gate, vol, midi, m, i, v }], steps: [{ t, m, at (ticks into the
    measure) }], length }, in quarter notes from the start of measure `from`; or just the stretch
    only: [a, b] of one line (tune is that line then), once. Tied notes are one; gate is how much of
    its length a note sounds for, and vol how loud it is (1 as usual). */
export function performance(tune, from = 0, only = null) {
  const whole = tune.whole || tune, first = tune.v || 0, all = order(whole), loud = balance(whole), notes = [], steps = [];
  const lines = only ? [first] : Array.from({ length: count(whole) }, (_, v) => v), begins = [];
  whole.measures.reduce((t, M, m) => { begins[m] = t; return t + M.ev.reduce((s, e) => s + e.len, 0); }, 0);
  let t = 0, held = new Map(), was = -1;
  for (const m of only ? Array.from({ length: only[1].m - only[0].m + 1 }, (_, k) => only[0].m + k) : all.slice(Math.max(0, all.indexOf(from)))) {
    if (m !== was + 1) held = new Map();       // a tie doesn't follow a repeat back
    was = m;
    const M = whole.measures[m], when = holding(lines.map((v) => evOf(M, v))), times = new Set();
    // Only what's selected: from where that starts, to where it ends.
    let a = 0, b = M.ev.reduce((s, e) => s + e.len, 0);
    if (only) {
      const ev = evOf(M, first), s = starts({ ev });
      if (m === only[0].m) a = s[only[0].i];
      if (m === only[1].m) b = s[only[1].i] + ev[only[1].i].len;
    }
    for (const v of lines) {
      const sound = (at, dur, gate, vol, key, i) => notes.push({ t: at / Q, dur: dur / Q, gate, vol, midi: key, m, i, v }) && notes.at(-1);
      let s = 0;
      evOf(M, v).forEach((e, i) => {
        const start = s, tied = held.get(v) || new Map();
        s += e.len;
        if (only && (before({ m, i }, only[0]) || before(only[1], { m, i }))) return;
        times.add(start);
        const at = t + when(start) - when(a), long = when(s) - when(start), now = new Map();
        const gate = e.marks?.includes('staccato') ? 0.5 : e.slur ? 1 : 0.96;
        const vol = loud[v](begins[m] + start) * (e.marks || []).reduce((x, k) => x * (STRONG[k] || 1), 1);
        // Grace notes take their time from the note they lead to.
        const quick = e.grace?.length ? Math.min(6, long / 2 / e.grace.length) : 0, lead = quick * (e.grace?.length || 0);
        if (!isRest(e)) e.grace?.forEach((x, k) => sound(at + k * quick, quick, 1, vol * 0.85, midi(x), i));
        const turn = e.marks?.find((k) => ['trill-mark', 'mordent', 'turn'].includes(k));
        e.p.forEach((x, k) => {
          let h = tied.get(midi(x));
          if (h) { h.dur += long / Q; h.gate = gate; } else if (turn && k === e.p.length - 1) {
            let on = at + lead;
            for (const y of ornament(whole, x, turn, long - lead)) { h = sound(on, y.dur, 1, vol, y.midi, i); on += y.dur; }
          } else h = sound(at + lead, long - lead, gate, vol, midi(x), i);
          if (e.tie) now.set(midi(x), h);
        });
        held.set(v, now);
      });
    }
    for (const at of [...times].sort((x, y) => x - y)) steps.push({ t: (t + when(at) - when(a)) / Q, m, at });
    t += when(b) - when(a);
  }
  return { notes: notes.sort((x, y) => x.t - y.t), steps, length: t / Q };
}
