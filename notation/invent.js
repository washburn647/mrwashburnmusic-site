/* Makes up a tune to read that nobody has seen, with the notes and the rhythms there are to be. Its rhythm comes first, a measure at a time, some of them
   again as they do in a song. Then there's a note for each, and they're moved one at a time, a few thousand times, till it's as good a tune as it gets
   by cost(): it goes mostly by step, a leap turns back, the strong notes are in the chord, and it ends at home. Pure, like tune.js; a seed always makes the
   same one.

   how: { rhythm? (only that, on one line), clef, key, mode, time, size (how many measures), with (the rhythms there are, as task.js has them: 'q ee Q'),
     notes? (the pitches there are, from the lowest: [{ n, a }]; those on and just off the staff, when there's none), leap (how far it is from one of those to
     the next, at most: 1 for the one beside it) } */
import { beatOf, full, keyAlter, midi, newTune, restsFor, tidy, tonic, topOf } from './tune.js';
import { eventsOf, figuresIn } from './blocks.js';

/** How many measures one can have. */
export const LENGTHS = [2, 4, 8, 12, 16];
const PITCH = { n: 34, a: 0 };

/* From 0 to 1, by chance: the same ones for the same seed. */
const chances = (seed) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* ---- Its form ---- */

/* The measures of a phrase, a letter for each rhythm; and how its phrases go: a small letter is one like the one before with that letter, that ends at home. */
const PHRASE = { 2: ['ab'], 4: ['abac', 'abac', 'aabc', 'abcd', 'abab'] }, TUNE = { 1: ['a'], 2: ['Aa', 'Aa', 'Aa', 'Ab'], 3: ['Aab', 'ABa'], 4: ['AaBa', 'AaBa', 'ABAb'] };
/* Its chords, by how far up from home they are, in a phrase that's left open and one that's ended. */
const OPEN = { 2: [[0, 4]], 4: [[0, 3, 0, 4], [0, 0, 3, 4], [0, 5, 3, 4], [0, 4, 0, 4]] }, SHUT = { 2: [[0, 0]], 4: [[0, 3, 4, 0], [0, 5, 4, 0], [0, 0, 4, 0], [0, 3, 0, 0]] };

/* Each measure: { r (which rhythm it has), of (the one whose notes it has too, or could have moved up or down), same (they're not moved), chord, end: 'open', 'shut' or '' }. */
function form(size, chance) {
  const any = (list) => list[Math.floor(chance() * list.length)], long = size < 4 ? 2 : 4, out = [], were = {};
  for (const kind of any(TUNE[size / long])) {
    const as = kind.toUpperCase(), was = were[as], shut = kind !== as, first = out.length, letters = was?.letters || any(PHRASE[long]), all = any((shut ? SHUT : OPEN)[long]);
    // One that comes again has the same notes in its first half, or only the same rhythm.
    const same = chance() < 0.6;
    [...letters].forEach((x, k) => {
      const end = k < long - 1 ? '' : shut ? 'shut' : 'open', again = was && same && k < long / 2, at = letters.indexOf(x);
      out.push({ r: end ? (was?.end === end ? was.r : `${as}${end}`) : `${as}${x}`, end, chord: again ? out[was.first + k].chord : all[k], ...(again ? { of: was.first + k, same: true } : at < k && !end && chance() < 0.65 ? { of: first + at } : {}) });
    });
    were[as] ||= { letters, first, end: out.at(-1).end, r: out.at(-1).r };
  }
  return out;
}

/* ---- Its rhythm ---- */

/* How often each comes, next to the others; and where one that's longer than a beat can be: n beats, on beat k of so many. */
const OFTEN = { q: 4, ee: 4, Q: 0.9, h: 3, ssss: 1.6, ess: 1.5, sse: 1.5, '(eee)': 1.4, 'e.s': 1.6, 'se.': 0.5, ses: 0.6, 'q.e': 2.4, eqe: 1.5, Ee: 0.8, eE: 0.7, 'h.': 1.4, w: 0.5, 'q.': 4, eee: 3.5, qe: 3.5, eq: 0.8, 'Q.': 1, ssssss: 0.7, ssee: 1, eess: 1, esse: 0.8, 'e.se': 1, qss: 1, Qe: 0.5, qE: 0.8 };
const goes = (n, k, all) => n <= 1 || (n < 2 && all % 1 > 0) || (all % 3 === 0 ? k % 3 + n <= 3 : n === 2 ? k % 2 === 0 || (all === 5 && k === 3) : !k);

/* One measure, as the figures it's made of. It never begins with a beat's rest, or has two rests together. */
function bar(there, beat, size, chance) {
  const out = [];
  for (let t = 0; t < size;) {
    const some = there.filter((f) => f.len <= size - t && goes(f.len / beat, t / beat, size / beat) && !(t ? f.ev[0].p.length === 0 && out.at(-1).ends : f.rest));
    if (!some.length) { const len = Math.min(beat, size - t); out.push({ rest: true, ends: true, len, text: '' }); t += len; continue; }
    let at = chance() * some.reduce((n, f) => n + f.often, 0);
    const f = some.find((x) => (at -= x.often) < 0) || some.at(-1);
    out.push(f);
    t += f.len;
  }
  return out;
}
/* What's wrong with one: too many rests, or notes; the same thing all through; a rest to begin it all; and at the end of a phrase, a last note that's short, or on a weak beat. */
function wrong(figs, end, beat, size, first) {
  const ev = figs.flatMap((f) => f.ev || [{ len: f.len, p: [] }]), all = size / beat, rests = figs.filter((f) => f.rest).length, sounds = ev.filter((e) => e.p.length);
  if (!sounds.length) return 20;
  if (first && !ev[0].p.length) return 15;
  let t = 0, last = null;
  for (const e of ev) { if (e.p.length) last = { t, len: e.len }; t += e.len; }
  let c = 1.5 * Math.max(0, rests - 1) + (rests > all / 2 ? 2 : 0) + (figs.length > 2 && figs.every((f) => f === figs[0]) ? 0.8 : 0) + Math.max(0, sounds.length - 2.6 * all);
  if (!end) return c;
  const k = last.t / beat, strong = !k || (all % 2 === 0 && k === all / 2);
  c += (Number.isInteger(k) ? 0 : 3) + (strong ? 0 : 1.3) + (last.len < beat ? 3 : 0) + (last.len < Math.max(...sounds.map((e) => e.len)) ? 0.8 : 0) + 0.25 * (size - last.t - last.len) / beat;
  return end === 'shut' ? 1.4 * c - 0.3 * Math.min(2, last.len / beat) : c;
}
/* All of them, by r: the best of a few, that has most of what there is to use. */
function rhythms(plan, there, beat, size, chance) {
  let best = null;
  for (let turn = 0; turn < 30; turn++) {
    const all = new Map();
    let cost = 0;
    for (const [m, { r, end }] of plan.entries()) {
      if (all.has(r)) continue;
      const some = Array.from({ length: 8 }, () => { const figs = bar(there, beat, size, chance); return { figs, c: wrong(figs, end, beat, size, !m) + chance() }; }).reduce((a, b) => (b.c < a.c ? b : a));
      all.set(r, some.figs);
      cost += some.c;
    }
    const used = new Set(plan.flatMap(({ r }) => all.get(r)));
    cost += 2 * there.filter((f) => !used.has(f)).length + chance();
    if (!best || cost < best.cost) best = { cost, all };
  }
  return best.all;
}

/* ---- Its notes ---- */

/* What a leap costs, by how far it is; the notes of a chord, as steps up from home. */
const FAR = [0.7, 0, 0.6, 1, 1.2, 2, 3, 2, 4], TRIAD = [0, 2, 4], inChord = (deg, chord) => TRIAD.some((x) => (x + chord) % 7 === deg);

/* How far a line is from being a good tune. line: [{ p (which of the notes there are), bar, t (when, in its measure), len, first, last (of a phrase) }]. */
function cost(line, set, plan, { leap, beat, size }) {
  let c = 0, same = 0;
  const used = new Set(), many = set.length;
  for (let k = 0; k < line.length; k++) {
    const x = line[k], { p } = x, bar = plan[x.bar], y = set[p];
    if (!y) { c += 20 + 5 * Math.max(-p, p - many + 1); continue; }
    used.add(p);
    const home = inChord(y.deg, bar.chord) || (bar.end === 'shut' && !x.last && inChord(y.deg, 4)), fits = home && !y.odd, was = line[k - 1], z = set[was?.p];
    const strong = !x.t ? 1.6 : x.t % beat ? 0 : size / beat === 4 && x.t === 2 * beat ? 1 : 0.35;
    if (!fits) c += strong * (x.len >= beat ? 1 : 0.7);
    x.fits = fits;
    if (!k) c += inChord(y.deg, 0) ? 0 : 2;
    if (x.last) c += bar.end === 'shut' ? (y.deg ? (set.home ? 26 : inChord(y.deg, 0) ? 0 : 4) : 0) : y.deg === 0 ? 2.5 : inChord(y.deg, 4) ? 0 : y.deg === 2 ? 0.8 : 1.5;
    if (!z) continue;
    const by = p - was.p, d = Math.abs(by), semis = Math.abs(y.midi - z.midi), quick = Math.min(x.len, was.len) < beat;
    if (d > leap) c += 9 * (d - leap);
    c += FAR[Math.min(8, d)] * (x.first ? 0.5 : 1) + (semis === 6 ? 4 : semis === 10 || semis === 11 ? 3 : 0);
    if (d > 1) c += (quick ? 0.5 * Math.min(3, d - 1) : 0) + (fits && was.fits ? 0 : 0.9);
    same = d ? 0 : same + 1;
    if (same > 1) c += 1.2;
    // How it ends: by step, or up or down from the fifth.
    if (x.last && bar.end === 'shut' && d !== 1) c += d && z.deg === 4 ? 0.4 : 1.4;
    if (k < 2) continue;
    const on = was.p - line[k - 2].p, far = Math.abs(on);
    if (d && far > 1 && Math.sign(by) === Math.sign(on)) c += far > 2 ? 1.2 : d > 1 ? (inChord(y.deg, 0) && x.fits && was.fits ? 0.3 : 1.2) : 0;
    if (k > 2 && d && by === -on && line[k - 2].p - line[k - 3].p === by) c += 0.7;
  }
  // Skips and leaps are there to read when they're wanted, not only allowed.
  const far = (least) => line.reduce((n, x, k) => n + (k > 0 && Math.abs(x.p - line[k - 1].p) >= least), 0);
  if (leap > 1 && many > 2) c += 1.6 * Math.max(0, 0.22 * line.length - far(2));
  if (leap > 2 && many > 4) c += 1.8 * Math.max(0, 0.14 * line.length - far(3));
  // All that there are to read, as far as there's room; not too narrow; and the top of it once.
  const all = [...used], top = Math.max(...all), low = Math.min(...all);
  c += 1.3 * Math.max(0, Math.min(many, line.length / 2, 9) - used.size) + (many > 5 ? 0.8 * Math.max(0, 4 - (top - low)) : 0);
  if (many > 3) c += 0.4 * Math.min(4, line.filter((x, k) => x.p === top && line[k - 1]?.p !== top).length - 1);
  return c;
}

/* A note for each, by which of the set it is. bars: each measure's sounding notes, [{ t, len }]. */
function melody(bars, plan, set, how, chance) {
  const mid = (set.length - 1) / 2, line = bars.flatMap((list, b) => list.map((x, k) => ({ ...x, bar: b, k, p: 0, first: k === 0 && (!b || !!plan[b - 1].end), last: k === list.length - 1 && !!plan[b].end })));
  const own = plan.map(({ of }, b) => (of === undefined ? bars[b].map(() => Math.round(mid + (chance() - 0.5) * Math.min(4, set.length))) : null)), moved = plan.map(() => 0);
  // A measure like another is that one's notes, all of them so far up or down.
  const at = (b, k) => (own[b] ? own[b][k] : at(plan[b].of, k) + moved[b]);
  const now = () => { for (const x of line) x.p = at(x.bar, x.k); return cost(line, set, plan, how); };
  const free = plan.flatMap((x, b) => (own[b] ? bars[b].map((_, k) => [own[b], k]) : x.same ? [] : [[moved, b]])), whole = own.filter(Boolean);
  let is = now(), best = is, kept = line.map((x) => x.p);
  const settle = (next, heat) => { if (next > is && chance() >= Math.exp((is - next) / heat)) return false; is = next; if (is < best) { best = is; kept = line.map((x) => x.p); } return true; };
  const turns = Math.min(9000, 1000 + 80 * free.length);
  for (let turn = 0; turn < turns; turn++) {
    const heat = 2.5 * 0.05 ** (turn / turns);
    // Now and then all of a measure goes up or down.
    if (turn % 6 === 0) {
      const list = whole[Math.floor(chance() * whole.length)], by = (chance() < 0.5 ? -1 : 1) * (chance() < 0.6 ? 1 : 2);
      for (let k = 0; k < list.length; k++) list[k] += by;
      if (!settle(now(), heat)) for (let k = 0; k < list.length; k++) list[k] -= by;
      continue;
    }
    const [list, k] = free[Math.floor(chance() * free.length)], was = list[k];
    list[k] += list === moved ? Math.floor(chance() * 5) - 2 - was : (chance() < 0.5 ? -1 : 1) * (chance() < 0.7 ? 1 : 1 + Math.floor(chance() * Math.min(4, how.leap + 1)));
    if (!settle(now(), heat)) list[k] = was;
  }
  return kept.map((p) => set[Math.max(0, Math.min(set.length - 1, p))]);
}

/* ---- The tune ---- */

/** The notes there are when nobody's picked any: the staff's, and the next one on each side of it. */
export function usualNotes({ clef, key }) {
  const top = topOf({ clef });
  return Array.from({ length: 11 }, (_, k) => top - 9 + k).map((n) => ({ n, a: keyAlter(key, n) }));
}

/** One. seed: any whole number. */
export function invent(how, seed) {
  const { rhythm = false, clef = 'treble', key = 0, mode = 'major', time = [4, 4], size = 4, leap = 2, title = '', tempo = 84 } = how, chance = chances(seed);
  const tune = newTune({ title, key: rhythm ? 0 : key, mode: rhythm ? 'major' : mode, time, tempo, measures: size, rhythm });
  if (!rhythm && clef !== 'treble') tune.clef = clef;
  const beat = beatOf(tune), long = full(tune), known = figuresIn(tune), picked = known.filter(([text]) => (how.with || '').split(' ').includes(text)), usual = picked.some(([, ev]) => ev.some((e) => e.p.length)) ? picked : known.slice(0, 2);
  const there = usual.map(([text]) => { const ev = eventsOf(text, PITCH, beat === 96); return { text, ev, len: ev.reduce((n, e) => n + e.len, 0), rest: ev.every((e) => !e.p.length), ends: !ev.at(-1).p.length, often: OFTEN[text] || 1 }; });
  const plan = form(size, chance), all = rhythms(plan, there, beat, long, chance), bars = [];
  plan.forEach(({ r }, m) => {
    let t = 0;
    tune.measures[m].ev = all.get(r).flatMap((f) => { const ev = f.ev ? structuredClone(f.ev) : restsFor(tune, m, t, f.len); t += f.len; return ev; });
    t = 0;
    bars.push(tune.measures[m].ev.flatMap((e) => { const at = t; t += e.len; return e.p.length ? [{ t: at, len: e.len, e }] : []; }));
  });
  if (!rhythm) {
    const home = 'CDEFGAB'.indexOf(tonic(key, mode)[0]), notes = how.notes?.length ? how.notes : usualNotes({ clef, key });
    const set = notes.map(({ n, a }) => ({ n, a, midi: midi({ n, a }), deg: (n - home + 70) % 7, odd: a !== keyAlter(key, n) }));
    set.home = set.some((x) => !x.deg && !x.odd);
    const heard = bars.map((list) => list.map(({ t, len }) => ({ t, len })));
    // One that doesn't get home, as one in a hundred doesn't, is made again.
    let got;
    for (let turn = 0; turn < 4 && (!got || (set.home && got.at(-1).deg)); turn++) got = melody(heard, plan, set, { leap, beat, size: long }, chance);
    bars.flat().forEach(({ e }, k) => { e.p = [{ n: got[k].n, a: got[k].a }]; });
  }
  tidy(tune);
  return tune;
}
