/* Which chords go with a tune. It's taken a stretch at a time (half a measure, or a whole one in 3/4), and
   each chord of the key is weighed there: how the notes fit it, where in its section the stretch is, and
   which chords come before and after. What's suggested is what does best from one end to the other. The
   weights were found by trying them on a thousand dance tunes and thirty songs everyone knows, against the
   chords they're played with. Pure, like tune.js. */
import { chordOf, pcOf, KINDS, NONE, midi, starts, cap, phase, full, compound, beatOf, timeAt, keyAt, modeAt, tonic, lastUsed, evOf, timesOf, unpitched } from './tune.js';
import { staves } from './staves.js';

/* The chords there are in each mode, home first: the few that most tunes need, then more. Each is how many
   letters over home it is, how many semitones, 'm' for a minor one, and what it costs, so a plainer one that
   fits as well is chosen. The last of a major key's is for a tune with a raised fourth in it. */
const CHORDS = {
  major: [[[0, 0, '', 0], [3, 5, '', 0.25], [4, 7, '', 0.35]], [[5, 9, 'm', 1.1], [1, 2, 'm', 0.8], [1, 2, '', 3]]],
  minor: [[[0, 0, 'm', 0], [3, 5, 'm', 0.4], [4, 7, '', 0.4], [6, 10, '', 0]], [[2, 3, '', 0.2], [5, 8, '', 1.5], [4, 7, 'm', 1]]],
  dorian: [[[0, 0, 'm', 0], [6, 10, '', 0.2], [3, 5, '', 0.7]], [[2, 3, '', 0.7], [4, 7, 'm', 1]]],
  mixolydian: [[[0, 0, '', 0], [6, 10, '', 0.2], [3, 5, '', 0.5], [4, 7, '', 0.8]], [[4, 7, 'm', 1], [1, 2, 'm', 1.3]]],
};
/* How a note fits a chord, by how many semitones over its root it is. */
const MAJOR = { 0: 0.6, 4: 0.6, 7: 0.7, 10: -0.5 }, MINOR = { 0: 0.6, 3: 0.6, 7: 0.7, 10: -0.5 }, NOT = -1.2;
/* How much a note counts: one the stretch begins with, one on a beat, one between. */
const PLACE = [1.3, 1, 0.8];
/* What it's worth to be home at the end, or at the start of a section; to be on the chord that leads home just
   before a section ends, or after its first eight measures; to go home from that one; and to have what the same
   measure had before. And what it costs to go from that one to the fourth; to change at a barline, in the middle of
   a measure, or on a beat of 2/4; and to have in it the seventh that the tune hasn't, when the tune has the other. */
const END = 3, START = 1, BEFORE = 2, HALF = 1.5, HOME = 0.7, SAME = 0.5, BACK = 1, BAR = 0.3, MID = 1.5, BEAT = 2.5, SEVENTH = 1;

const spelled = new Map();
/* The chords of a key: [{ name, pc (its root), third, more (not one of the few), home, leads (the one that goes home),
   four, cost, fit (by pitch class) }]. */
function chordsOf(key, mode) {
  const id = `${key} ${mode}`;
  if (!spelled.has(id)) {
    const { root } = chordOf(tonic(key, mode)), home = pcOf(root), [few, more] = CHORDS[mode], five = few.some(([, up]) => up === 7) ? 7 : 10;
    spelled.set(id, [...few, ...more].map(([letters, up, m, cost], k) => {
      const step = 'CDEFGAB'['CDEFGAB'.indexOf(root.step) + letters - 7] || 'CDEFGAB'['CDEFGAB'.indexOf(root.step) + letters], pc = (home + up) % 12;
      const alter = (pc - pcOf({ step, alter: 0 }) + 18) % 12 - 6, fits = m ? MINOR : MAJOR;
      return { name: step + (alter < 0 ? 'b' : '#').repeat(Math.abs(alter)) + m, pc, more: k >= few.length, third: (pc + (m ? 3 : 4)) % 12, home: !up, leads: up === five && !m, four: up === 5, cost, fit: Array.from({ length: 12 }, (_, x) => fits[(x - pc + 12) % 12] ?? NOT) };
    }));
  }
  return spelled.get(id);
}
/** The chords there are to suggest in a key, by name: [the few, the others]. */
export function choices(key, mode) {
  const all = chordsOf(key, mode).filter((c) => c.cost < 3);
  return [all.filter((c) => !c.more), all.filter((c) => c.more)].map((list) => list.map((c) => c.name));
}

/* Where each measure is: { at: how many are before it in its section (-1 for a pickup), part: which section that
   is, fresh: what's played before it may not be what's written before it }. Another ending is where the first was. */
function sections(tune) {
  const out = [], { measures } = tune;
  let part = 0, at = tune.pickup ? -1 : 0, first = null;
  measures.forEach((M, m) => {
    const was = measures[m - 1] || {}, other = !!M.end && M.end !== was.end && !timesOf(M.end).includes(1);
    if (m && !other && (M.rs || M.sec || was.dbl || was.re || (was.end && !M.end && !timesOf(was.end).includes(1)))) { part++; at = 0; first = null; }
    if (timesOf(M.end).includes(1)) first ??= at;
    if (other) { at = first ?? at; part += 0.5; }
    if (M.cont) at--;
    out.push({ at: at++, part, fresh: !m || !!(other || M.rs || M.sec || M.sign || was.dbl || was.re || was.jump) });
  });
  return out;
}

/** What a part written to go with a tune is called (accompany.js). */
export const PART = { bass: 'Bass', harmony: 'Harmony', bordun: 'Bordun' };
const isPart = (s) => Object.values(PART).includes(s.name);
/** A staff with a tune of his on it, or could be. */
export const his = (s) => !s.struck && !s.brace && !isPart(s);
/* Is a left hand only the chords there are, as one that's been written from them is? */
const only = (tune, { v }) => tune.measures.every((M, m) => {
  const ev = evOf(M, v), at = starts({ ev });
  return ev.every((e, i) => {
    const name = e.p.length && chordAt(tune, m, at[i]), { root, kind } = chordOf(name) || {};
    return !e.p.length || (root && e.p.every((x) => KINDS.find(([k]) => k === kind)[2].some((up) => (pcOf(root) + up - midi(x)) % 12 === 0)));
  });
});
/* The lines that say which chords go with it: not the parts that were written from those there are. */
function telling(tune) {
  const all = staves(tune).filter((s) => !s.struck), some = all.filter((s) => !isPart(s) && !(s.brace && only(tune, s)));
  return (some.length ? some : all).flatMap(({ v, two }) => (two ? [v, v + 1] : [v]));
}

/* A tune in stretches: [{ m, t, first (it begins its measure), short (it's a beat of 2/4), notes: [{ pc, much, light }],
   at, part, fresh, chords, left: how many are after it, up to where the last note of its section begins, end: the tune
   has no more notes after it }]. cut: a time in a measure that begins one, wherever it is. */
function stretches(tune, cut) {
  const lines = telling(tune), places = sections(tune), out = [], held = {};
  for (let m = 0; m <= lastUsed(tune); m++) {
    const size = cap(tune, m), ph = phase(tune, m), beat = beatOf(tune, m), [beats, unit] = timeAt(tune, m), all = full(tune, m);
    const step = compound(tune, m) ? 72 : all === 144 || (beats === 6 && unit === 4) ? 144 : all === 96 ? 48 : 96, from = new Set([0]);
    for (let t = step; t < ph + size; t += step) if (t > ph) from.add(t - ph);
    if (cut?.m === m) from.add(cut.t);
    const list = [...from].sort((a, b) => a - b).map((t, k) => ({ m, t, first: !k, short: step === 48, notes: [], ...places[m], fresh: !k && places[m].fresh, chords: chordsOf(keyAt(tune, m), modeAt(tune, m)) }));
    for (const v of lines) {
      const ev = evOf(tune.measures[m], v), on = starts({ ev });
      ev.forEach((e, i) => {
        list.forEach((s, k) => {
          const off = (on[i] + ph) % beat > 0;
          if (!e.p.length || unpitched(e) || on[i] + e.len <= s.t || on[i] >= (list[k + 1]?.t ?? size)) return;
          if (on[i] >= s.t && !held[v]) s.begins = true;
          for (const x of e.p) s.notes.push({ pc: midi(x) % 12, much: PLACE[on[i] <= s.t ? 0 : off ? 2 : 1], light: off && on[i] > s.t });
        });
        held[v] = e.p.length && e.tie;
      });
    }
    // Nobody plays a chord in a pickup.
    if (m || !tune.pickup) out.push(...list);
  }
  for (const s of out) {
    const mine = out.filter((x) => x.part === s.part);
    s.left = mine.findLastIndex((x) => x.begins) - mine.indexOf(s);
  }
  const last = out.findLastIndex((s) => s.begins);
  out.forEach((s, i) => { s.end = i >= last; });
  return out;
}

/* How well each stretch does with each chord, with the best there is before and after it: a list for each, in
   the order of its chords. may(s, c): is this chord one to try there? like(s, c): is it what's wanted there? */
function weigh(list, may, like = () => false) {
  // Which notes the tune has in each key it's in, and whether a chord has the seventh it hasn't.
  const has = new Map();
  for (const s of list) { if (!has.has(s.chords)) has.set(s.chords, new Set()); for (const { pc } of s.notes) has.get(s.chords).add(pc); }
  const other = (notes, home, x) => [10, 11].some((up) => (home + up) % 12 === x && !notes.has(x) && notes.has((home + 21 - up) % 12));
  const own = list.map((s) => s.chords.map((c) => {
    if (!may(s, c)) return -Infinity;
    let sum = (like(s, c) ? SAME : 0) - c.cost - ([c.pc, c.third].some((x) => other(has.get(s.chords), s.chords[0].pc, x)) ? SEVENTH : 0);
    for (const { pc, much } of s.notes) sum += much * c.fit[pc];
    if (c.home) sum += s.end ? END : s.first && s.at <= 0 ? START : 0;
    if (c.leads && !s.end) sum += s.left === 1 ? BEFORE : s.left === 2 ? BEFORE / 2 : s.left > 2 && s.at % 8 === 7 ? HALF : 0;
    return sum;
  }));
  /* From chord a to chord b, which begins stretch s. */
  const change = (s, a, b) => (s.fresh || a === b ? 0 : (a.leads ? (b.home && HOME) - (b.four && BACK) : 0) - (s.first ? BAR : s.short ? BEAT : MID));
  const before = [], after = [];
  list.forEach((s, i) => { before[i] = s.chords.map((b, k) => own[i][k] + (i ? Math.max(...list[i - 1].chords.map((a, j) => before[i - 1][j] + change(s, a, b))) : 0)); });
  for (let i = list.length - 1; i >= 0; i--) after[i] = list[i].chords.map((a) => (list[i + 1] ? Math.max(...list[i + 1].chords.map((b, j) => own[i + 1][j] + after[i + 1][j] + change(list[i + 1], a, b))) : 0));
  return before.map((x, i) => x.map((sum, k) => sum + after[i][k]));
}

/** The chord that's on at a time in a measure ('' for none, whether or not it says so), from no further back than measure from. */
export function chordAt(tune, m, t, from = 0) {
  for (let k = m; k >= from; k--) { const c = tune.measures[k].chords.findLast((x) => k < m || x.t <= t); if (c) return c.name === NONE ? '' : c.name; }
  return '';
}
/* One he wrote, as one of those there are there, if it is. */
const among = (s, name) => { const x = name && chordOf(name); return x && s.chords.find((c) => c.pc === pcOf(x.root) && c.name.endsWith('m') === /^(minor|major-minor)/.test(x.kind)); };
/* The one that leads home is a seventh chord where the tune has that note on a beat. */
const called = (c, notes) => c.name + (c.leads && !c.name.endsWith('m') && notes.some((x) => !x.light && x.pc === (c.pc + 10) % 12) ? '7' : '');

/** Puts chords on measures from to to, in place of any there, going along with those before and after. more: with
    the others there are in the key, too. False when there are no notes to go by. */
export function harmonize(tune, { from = 0, to = lastUsed(tune), more = false } = {}) {
  const list = stretches(tune), inside = (s) => s.m >= from && s.m <= to;
  if (!list.some((s) => inside(s) && s.notes.length)) return false;
  const has = new Map(list.map((s) => [s, inside(s) ? null : among(s, chordAt(tune, s.m, s.t, s.m > to ? to + 1 : 0))]));
  const pick = (like) => weigh(list, (s, c) => (has.get(s) ? c === has.get(s) : more || !c.more), like).map((sums, i) => list[i].chords[sums.indexOf(Math.max(...sums))]);
  // Then once more, leaning toward what each measure had the first time it came.
  const lines = telling(tune), music = tune.measures.map((M) => JSON.stringify(lines.map((v) => evOf(M, v).map((e) => [e.len, e.p])))), first = new Map();
  pick().forEach((c, i) => { const id = list[i].t + music[list[i].m]; if (!first.has(id)) first.set(id, c); });
  const picks = pick((s, c) => first.get(s.t + music[s.m]) === c).map((c, i) => ({ s: list[i], c })).filter(({ s }) => inside(s));
  const after = tune.measures[to + 1] && chordAt(tune, to + 1, 0);
  for (let m = from; m <= to; m++) tune.measures[m].chords = [];
  let on = from ? chordAt(tune, from - 1, Infinity) : '';
  for (let i = 0; i < picks.length;) {
    // One chord for as long as it lasts, however many stretches.
    let k = i + 1;
    while (picks[k]?.c === picks[i].c && !picks[k].s.fresh) k++;
    const { s, c } = picks[i], name = called(c, picks.slice(i, k).flatMap((x) => x.s.notes));
    if (name !== on || s.fresh) tune.measures[s.m].chords.push({ t: s.t, name });
    on = name;
    i = k;
  }
  // What was held on after them still is.
  if (after && after !== on && !tune.measures[to + 1].chords.some((c) => !c.t)) tune.measures[to + 1].chords.unshift({ t: 0, name: after });
  return true;
}

/** The chords that go at a time in a measure, the best first, going along with what he has around it. */
export function fits(tune, at, most = 4) {
  const list = stretches(tune, at), i = list.findIndex((s) => s.m === at.m && s.t === at.t), here = list[i];
  if (!here?.notes.length) return choices(keyAt(tune, at.m), modeAt(tune, at.m)).flat().slice(0, most);
  // What he has before here and what he has after, but not what's here now.
  const next = { measures: tune.measures.map((M, m) => (m === at.m ? { chords: M.chords.filter((c) => c.t > at.t) } : M)) };
  const has = new Map(list.map((s, k) => [s, k === i ? null : among(s, k < i ? chordAt(tune, s.m, s.t) : chordAt(next, s.m, s.t, at.m))]));
  const sums = weigh(list, (s, c) => !has.get(s) || c === has.get(s))[i];
  return here.chords.map((c, k) => ({ c, sum: sums[k] })).sort((a, b) => b.sum - a.sum).slice(0, most).map(({ c }) => called(c, here.notes));
}
