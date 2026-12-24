/* What the chord symbols sound like: a guitar, a piano or a ukulele playing along, boom-chuck. Pure,
   like tune.js; perform.js puts it in time with the rest. */
import { Q, KINDS, chordOf, cap, full, phase, compound, timeAt } from './tune.js';

/** Who can play the chords (a guitar, unless the tune says): what they're called, their sound
    (sounds.js), their lowest bass note (0: only strums), the lowest note of their strums, how long
    after each string the next one is, in seconds, and what keeps them under the tune. */
export const PLAYERS = {
  guitar: { name: 'Guitar', sound: 'guitar', bass: 40, from: 55, apart: 0.012, vol: 0.7 },
  piano: { name: 'Piano', sound: 'piano', bass: 36, from: 55, apart: 0, vol: 0.42 },
  ukulele: { name: 'Ukulele', sound: 'ukulele', bass: 0, from: 60, apart: 0.014, vol: 0.65 },
};
/** Who plays them in a tune: one of PLAYERS, or 'none'. */
export const playerOf = (tune) => tune.chordsBy || 'guitar';

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/* The first note of a letter (0 C .. 11 B) from here up. */
const up = (pc, from) => from + (((pc - from) % 12) + 12) % 12;

/* A chord on an instrument: the two notes its bass takes in turn (the root and the fifth, or what's
   under the slash and the root), and its strum, four strings or more, from the bottom. */
function shape(name, { bass, from }) {
  const { root, kind, bass: under } = chordOf(name), pc = STEP[root.step] + root.alter;
  const notes = KINDS.find(([k]) => k === kind)[2], fifth = notes.find((x) => x > 5 && x < 9);
  const strum = [...new Set(notes.map((x) => up(pc + x, from)))].sort((a, b) => a - b);
  for (let k = 0; strum.length < 4; k++) strum.push(strum[k] + 12);
  return { bass: bass ? (under ? [STEP[under.step] + under.alter, pc] : [pc, pc + fifth]).map((x) => up(x, bass)) : [], strum };
}

/* Where the booms (true) and chucks (false) are in a whole measure like measure m: [[ticks, boom]]. */
function grid(tune, m) {
  const [beats, unit] = timeAt(tune, m), out = [];
  if (compound(tune, m)) { for (let t = 0; t < full(tune, m); t += 72) out.push([t, true], [t + 48, false]); return out; }
  // Two to a beat in 2/4 and 2/2, one in the rest. They go in twos, with a three to end an odd number; 6/4 is two threes.
  const step = unit === 2 ? Q : beats === 2 && unit === 4 ? Q / 2 : 192 / unit, n = full(tune, m) / step;
  for (let k = 0; k < n;) {
    const group = n - k === 3 || (unit === 4 && beats === 6) ? 3 : Math.min(2, n - k);
    for (let j = 0; j < group; j++) out.push([step * k++, j === 0]);
  }
  return out;
}

/** What they play in measure m: [{ t (ticks into it), len, midi, vol (1: as loud as the tune), late
    (seconds after t) }]. end: where the tune's last note starts, in its last measure: they play it
    with that, and let it ring. */
export function strums(tune, m, end = null) {
  const by = PLAYERS[playerOf(tune)], { chords } = tune.measures[m], size = cap(tune, m), ph = phase(tune, m), out = [];
  // The chord it starts with is the last one before it.
  let from = m;
  while (from > 0 && !tune.measures[from].chords.some((c) => from < m || !c.t)) from--;
  let on = tune.measures[from].chords.findLast((c) => from < m || !c.t)?.name;
  // Nobody plays before the first one, or in a pickup that hasn't one of its own.
  if (!by || (!on && !chords.length) || (m === 0 && tune.pickup && !chords.length)) return out;
  const hits = new Map();
  for (let base = 0; base < ph + size; base += full(tune, m)) for (const [t, boom] of grid(tune, m)) if (base + t >= ph && base + t < ph + size) hits.set(base + t - ph, boom ? 'boom' : 'chuck');
  // A chord that comes in between, or on a chuck, has both.
  for (const { t } of chords) if (hits.get(t) !== 'boom') hits.set(t, 'both');
  if (end !== null) { for (const t of [...hits.keys()]) if (t >= end) hits.delete(t); hits.set(end, 'ring'); }
  const list = [...hits].sort((a, b) => a[0] - b[0]);
  // In 3/4 the bass takes turns from measure to measure.
  let turn = list.filter(([, how]) => how === 'boom').length < 2 ? (m - from) % 2 : 0, played = on && shape(on, by);
  list.forEach(([t, how], k) => {
    const now = chords.findLast((c) => c.t <= t)?.name;
    if (now && now !== on) { on = now; played = shape(on, by); turn = 0; }
    if (!played) return;
    const next = list[k + 1]?.[0] ?? size, boom = list.slice(k + 1).find(([, x]) => x !== 'chuck')?.[0] ?? size;
    if (how !== 'chuck' && by.bass) out.push({ t, len: boom - t, midi: played.bass[how === 'ring' ? 0 : turn++ % 2], vol: 0.75 * by.vol, late: 0 });
    if (how === 'boom' && by.bass) return;
    const len = how === 'ring' ? size - t : (next - t) * (by.bass ? 0.55 : 0.85), vol = how === 'chuck' || by.bass ? 0.34 : 0.46;
    played.strum.forEach((midi, s) => out.push({ t, len, midi, vol: vol * by.vol, late: s * by.apart }));
  });
  return out;
}
