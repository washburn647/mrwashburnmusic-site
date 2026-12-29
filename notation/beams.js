/* The beams of a tune's notes: where the time signature puts them, but for those that he has joined or parted (beam on a note, 'join'
   or 'part', which is for the beam from the one before). Pure, like tune.js. */
import { Q, isRest, starts, phase, beatOf, timeAt, groupsIn, groupStarts, written, at, places } from './tune.js';
import { STRUM } from './sounds.js';

const short = (e) => !isRest(e) && e.d < Q;
/* Which of a measure's notes are beamed to the one before, as the time signature has them. Four eighths go together, but on a
   rhythm and on sticks they're two and two, as they're said and tapped in. */
function usual(tune, m) {
  const M = tune.measures[m], s = starts(M), ph = phase(tune, m), [count, unit] = timeAt(tune, m);
  const pairs = beatOf(tune, m) === Q && (tune.rhythm ? tune.hit !== STRUM : tune.sticks && tune.clef !== 'drums');
  const eighths = (win) => M.ev.every((e, i) => Math.floor((s[i] + ph) / 96) !== win || (e.d === 24 && !e.dots && !e.tup && !isRest(e)));
  // A triplet has its own beam, or in one of quarters or longer each of those has.
  const groups = groupsIn(M);
  let first = 0, sum = 0;
  const home = M.ev.map((e, i) => {
    const t = s[i] + ph, g = groups[i];
    if (g) {
      if (groupStarts(e)) { first = i; sum = 0; }
      sum += written(e);
      return `g${first}.${g.unit < Q ? 0 : Math.ceil(sum / g.unit)}`;
    }
    if (unit === 8) return Math.floor(t / 72);
    if (count % 2 === 0 && !pairs && eighths(Math.floor(t / 96))) return `h${Math.floor(t / 96)}`;
    return Math.floor(t / Q);
  });
  return M.ev.map((e, i) => i > 0 && short(e) && short(M.ev[i - 1]) && home[i] === home[i - 1]);
}
/* The same, as he has them. */
function joined(tune, m) {
  const { ev } = tune.measures[m];
  return usual(tune, m).map((is, i) => (i > 0 && ev[i].beam && short(ev[i]) && short(ev[i - 1]) ? ev[i].beam === 'join' : is));
}
/** The beams of a measure's notes: for each event, one of begin/continue/end/hook for each beam. */
export function beams(tune, m) {
  const M = tune.measures[m], on = joined(tune, m);
  const out = M.ev.map(() => []);
  for (let a = 0; a < M.ev.length;) {
    if (!short(M.ev[a])) { a++; continue; }
    let b = a;
    while (on[b + 1]) b++;
    if (b > a) {
      const levels = M.ev.slice(a, b + 1).map((e) => (e.d === 24 ? 1 : e.d === 12 ? 2 : 3));
      levels.forEach((n, k) => {
        for (let l = 1; l <= n; l++) {
          const before = k > 0 && levels[k - 1] >= l, behind = k < levels.length - 1 && levels[k + 1] >= l;
          out[a + k].push(before && behind ? 'continue' : before ? 'end' : behind ? 'begin' : k ? 'backward hook' : 'forward hook');
        }
      });
    }
    a = b + 1;
  }
  return out;
}

/* Puts a beam from the note before to some, or takes it away: only where that's not how it would be. */
function set(tune, m, i, to) {
  const e = tune.measures[m].ev[i];
  if (to === usual(tune, m)[i]) delete e.beam; else e.beam = to ? 'join' : 'part';
}
/** Joins a note to the one before it, or parts them (a and b are the same place). Or makes one beam of all from a to b in each measure;
    the same again, a flag for each; and again, as the time signature has them. False when there's nothing to join. */
export function beam(tune, a, b) {
  if (a.m === b.m && a.i === b.i) {
    if (!a.i || !short(at(tune, a)) || !short(at(tune, { m: a.m, i: a.i - 1 }))) return false;
    set(tune, a.m, a.i, !joined(tune, a.m)[a.i]);
    return true;
  }
  // Those that can be, side by side: [measure, first, last].
  const runs = [];
  for (const { m, i } of places(tune, a, b)) {
    if (!short(tune.measures[m].ev[i])) continue;
    const last = runs.at(-1);
    if (last?.[0] === m && last[2] === i - 1) last[2] = i; else runs.push([m, i, i]);
  }
  const all = runs.filter(([, i, j]) => j > i).flatMap(([m, i, j]) => {
    const { ev } = tune.measures[m], is = joined(tune, m), as = usual(tune, m), can = (k) => k > 0 && k < ev.length && short(ev[k]) && short(ev[k - 1]);
    return Array.from({ length: j - i + 2 }, (_, k) => i + k).filter(can).map((k) => ({ m, k, is: is[k], one: k > i && k <= j, usual: as[k] }));
  });
  if (!all.length) return false;
  const now = (as) => all.every((x) => x.is === as(x)), one = (x) => x.one, apart = () => false, usually = (x) => x.usual;
  const to = now(one) ? apart : now(apart) && !all.every((x) => !x.usual) ? usually : one;
  for (const x of all) set(tune, x.m, x.k, to(x));
  return true;
}
/** Makes what a file says of each note's first beam ('begin', 'continue', 'end', or 'none') what a tune has: nothing, where it's as usual. */
export function beamsFrom(tune) {
  tune.measures.forEach(({ ev }, m) => ev.forEach((e, i) => {
    if (!e.beam) return;
    if (i && short(e) && short(ev[i - 1])) set(tune, m, i, /^(continue|end)$/.test(e.beam)); else delete e.beam;
  }));
}
