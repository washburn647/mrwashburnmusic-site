/* What a tune sounds like: when each note starts, how long and how loud it is, with the repeats
   taken and the marks played. Pure, like tune.js. */
import { Q, order, midi, isRest, keyAlter, before } from './tune.js';

const LOUD = { pp: 0.45, p: 0.6, mp: 0.8, mf: 1, f: 1.3, ff: 1.6 };
const SWELL = 1.4;                          // how much a hairpin changes when no dynamic says
const STRONG = { accent: 1.3, 'strong-accent': 1.45 };

/* How loud each event is, as written: a dynamic holds till the next, and a hairpin goes to the one
   that follows it. */
function loudness(tune) {
  const list = tune.measures.flatMap((M) => M.ev), out = new Map();
  let now = 1;
  for (let i = 0; i < list.length;) {
    if (list[i].dyn) now = LOUD[list[i].dyn];
    const { hair } = list[i];
    if (!hair) { out.set(list[i++], now); continue; }
    let j = i, long = 0;
    do long += list[j++].len; while (list[j]?.hair === hair && !list[j].dyn);
    const to = LOUD[list[j]?.dyn] || (hair === '<' ? now * SWELL : now / SWELL);
    for (let t = 0; i < j; i++) { out.set(list[i], now + (to - now) * t / long); t += list[i].len; }
    now = to;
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

/** What to play: { notes: [{ t, dur, gate, vol, midi, m, i }], steps: [{ t, m, i }], length }, in
    quarter notes from the start of measure `from`, or just the stretch [a, b], once. Tied notes are
    one; gate is how much of its length a note sounds for, and vol how loud it is (1 as usual). */
export function performance(tune, from = 0, only = null) {
  const list = order(tune), loud = loudness(tune), notes = [], steps = [];
  const sound = (at, dur, gate, vol, key, m, i) => notes.push({ t: at / Q, dur: dur / Q, gate, vol, midi: key, m, i });
  let t = 0, held = new Map(), was = -1;
  for (const m of only ? tune.measures.keys() : list.slice(Math.max(0, list.indexOf(from)))) {
    if (m !== was + 1) held = new Map();       // a tie doesn't follow a repeat back
    was = m;
    tune.measures[m].ev.forEach((e, i) => {
      if (only && (before({ m, i }, only[0]) || before(only[1], { m, i }))) return;
      steps.push({ t: t / Q, m, i });
      const long = e.len * (e.marks?.includes('fermata') ? 1.75 : 1), now = new Map();
      const gate = e.marks?.includes('staccato') ? 0.5 : e.slur ? 1 : 0.96;
      const vol = loud.get(e) * (e.marks || []).reduce((v, k) => v * (STRONG[k] || 1), 1);
      // Grace notes take their time from the note they lead to.
      const quick = e.grace?.length ? Math.min(6, long / 2 / e.grace.length) : 0, lead = quick * (e.grace?.length || 0);
      if (!isRest(e)) e.grace?.forEach((x, k) => sound(t + k * quick, quick, 1, vol * 0.85, midi(x), m, i));
      const turn = e.marks?.find((k) => ['trill-mark', 'mordent', 'turn'].includes(k));
      e.p.forEach((x, k) => {
        const h = held.get(midi(x));
        if (h) { h.dur += long / Q; h.gate = gate; } else if (turn && k === e.p.length - 1) {
          let at = t + lead;
          for (const y of ornament(tune, x, turn, long - lead)) { sound(at, y.dur, 1, vol, y.midi, m, i); at += y.dur; }
        } else sound(t + lead, long - lead, gate, vol, midi(x), m, i);
        if (e.tie) now.set(midi(x), h || notes.at(-1));
      });
      held = now;
      t += long;
    });
  }
  return { notes: notes.sort((a, b) => a.t - b.t), steps, length: t / Q };
}
