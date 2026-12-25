/* An activity: a tune someone gives out to be written in, with only the notes and rhythms they picked to do
   it with. The tune keeps how it's set up as its task (activity.js is the box for that). A link has it too
   (link.js), and whoever opens that writes in a copy of their own, where the editor goes by rules(). Pure,
   like tune.js.

   task: { v? (the first line of the staff they write on, when it isn't the top one), with (the rhythms there
     are, 'q ee Q', as blocks.js says them: whole figures for a rhythm, and single notes for any other staff,
     where Q is for rests), notes? (the only pitches there are, from the lowest: [{ n, a }]; any, when there's
     none), keep? (what's there already that stays: 'bars', the measures that have something in them, or
     'rhythm', all but which notes they are), size? (how many measures there are; as many as they like, when
     it doesn't say), ask? (what to do, in words) }
   and in a copy, kept: the measures of it that stay as they are. */
import { beatOf, cap, compound, count, evOf, full, headOf, isBlank, isRest, keyAlter, keyAt, lastUsed, line, midi, next, onDrums, starts, topOf, within, addMeasure } from './tune.js';
import { staves, staffOf, nothing } from './staves.js';
import { inKit } from './sounds.js';
import { eventsOf, figuresIn } from './blocks.js';

/** The most measures, and characters of what to do. */
export const MOST_BARS = 32, MOST_ASK = 300;
const SINGLES = 'w h. h q. q e s', REST = 'Q', START = 4;     // START: how many measures a new one has
const PITCH = { n: 34, a: 0 };

/** The rhythms to choose from on a staff: [[its text, its events]]. */
export const rhythmsOn = (tune, { rhythm }) => (rhythm ? figuresIn(tune) : [...SINGLES.split(' '), REST].map((text) => [text, eventsOf(text, PITCH)]).filter(([, [e]]) => e.len <= full(tune)));

/* ---- Notes to choose from ---- */

/** Some to begin with, by how many lines and spaces up from do. */
export const SETS = { 'Mi re do': [0, 1, 2], 'So mi': [2, 4], 'So mi la': [2, 4, 5], 'Do re mi so la': [0, 1, 2, 4, 5], 'La do re mi so': [-2, 0, 1, 2, 4], 'Do to do': [0, 1, 2, 3, 4, 5, 6, 7], 'La to la': [-2, -1, 0, 1, 2, 3, 4, 5] };
/** One of them on a staff: from the do that's nearest the bottom of it. */
export function setOn(tune, clef, steps) {
  const key = keyAt(tune), low = topOf({ clef }) - 10, letter = (key * 4 + 28) % 7, first = low + (letter - low % 7 + 7) % 7;
  return steps.map((k) => ({ n: first + k, a: keyAlter(key, first + k) }));
}
export const samePitches = (p, q) => p?.length === q?.length && p.every((x, k) => x.n === q[k].n && x.a === q[k].a);
const byPitch = (p, q) => midi(p) - midi(q) || p.n - q.n;
/** Those a line of music has in it. */
export function notesIn(tune, v) {
  const all = new Map(line(tune, v).measures.flatMap((M) => M.ev.flatMap((e) => e.p)).map((x) => [`${x.n}.${x.a}`, { n: x.n, a: x.a }]));
  return [...all.values()].sort(byPitch);
}

/* ---- Setting one up ---- */

/* The measures a line has something in. */
const written = (tune, v) => tune.measures.flatMap((M, m) => (nothing(evOf(M, v)) ? [] : m));
/** The one a tune has, or one to begin with for the staff line v is on: right for the tune as it is now. */
export function taskFor(tune, v, was = tune.task) {
  const all = staves(tune), at = all.find((s) => s.v === (was ? was.v || 0 : headOf(tune, v))) || all[0], L = line(tune, at.v), used = written(tune, at.v);
  const there = rhythmsOn(tune, at), order = (some) => there.map(([text]) => text).filter((text) => some.has(text)).join(' ');
  const usual = at.rhythm ? (compound(tune) ? 'q. eee Q.' : 'q ee Q') : compound(tune) ? 'q. q e Q' : 'h q e Q';
  // What's written there already is there to use.
  const has = new Set(L.measures.flatMap((M) => M.ev.filter((e) => !isRest(e) && !e.tup)).map((e) => e.d * 10 + e.dots));
  const some = new Set([...usual.split(' '), ...(at.rhythm ? [] : there.filter(([text, [e]]) => text !== REST && has.has(e.d * 10 + e.dots)).map(([text]) => text))]);
  const mine = was ? order(new Set(was.with.split(' '))) : '';
  const task = { ...(at.v ? { v: at.v } : {}), with: (sounds(there, mine) && mine) || order(some) || there[0][0] };
  const notes = was?.notes?.filter((x) => (at.clef === 'drums' ? inKit(x) : within(L, x.n)));
  if (notes?.length && !at.rhythm) task.notes = notes;
  // An empty one comes after the last as a tune's written, which isn't for them unless it makes the measures even.
  const last = lastUsed(tune), many = tune.measures.length - (tune.measures.length === last + 2 && (last + (tune.pickup ? 0 : 1)) % 2 === 0 ? 1 : 0);
  const keep = was ? was.keep : !used.length ? undefined : used.length < many || at.rhythm ? 'bars' : 'rhythm';
  if (keep && used.length && !(keep === 'rhythm' && at.rhythm)) task.keep = keep;
  // There's always somewhere to write: an empty measure, when what's in the others stays.
  const least = last + 1 + (task.keep === 'bars' && used.length > last ? 1 : 0);
  if (task.keep === 'rhythm') task.size = last + 1;
  else if (!was || was.size) task.size = Math.max(least, Math.min(MOST_BARS, was?.size || (isBlank(tune.measures[last]) ? START : many)));
  if (was?.ask) task.ask = was.ask;
  return task;
}
/** Is there a note in these rhythms, of those there are to choose from? */
export const sounds = (there, text) => there.some(([x, ev]) => text.split(' ').includes(x) && !ev.every(isRest));
/** A copy of a tune with as many measures as its task says, empty ones coming and going at the end. */
export function sized(tune, { size = Math.max(START, lastUsed(tune) + 2) }) {
  const out = structuredClone(tune);
  delete out.task;
  while (out.measures.length > size && out.measures.length > lastUsed(out) + 1) out.measures.pop();
  while (out.measures.length < size) addMeasure(out, out.measures.length);
  return out;
}
/** What stays as it is in someone's copy: the measures with something in them, when those do. */
export const begun = (tune, task) => ({ ...task, kept: task.keep === 'bars' ? written(tune, task.v || 0) : [] });

/* ---- Writing in one ---- */

/** What's said when a change can't be. */
export const NO = { stays: 'That part stays as it is', rhythm: 'The rhythm stays as it is', room: 'There’s no room for that', end: 'That’s the end. Pick a note to change it.', others: 'That has other notes in it' };

const longs = (e) => `${e.d}.${e.dots}${e.tup ? 't' : ''}`;
/** What goes in someone's copy, which is tune whatever becomes of it. */
export function rules(task, tune) {
  const v = task.v || 0, { notes, size } = task, steady = task.keep === 'rhythm', kept = new Set(task.kept), here = staves(tune)[staffOf(tune, v)];
  const own = () => line(tune, v), list = task.with.split(' ').map((text) => eventsOf(text, PITCH, here.rhythm && beatOf(tune) === 96));
  const long = new Set(list.flat().filter((e) => !isRest(e)).map(longs)), isOpen = (m) => !kept.has(m);
  const allowed = (x) => !notes || notes.some((y) => y.n === x.n && y.a === x.a);
  const nearest = (some, n) => some.reduce((x, y) => (Math.abs(y.n - n) < Math.abs(x.n - n) ? y : x));
  /* How many notes in a line there's no call for, and how many are tied, as one is that didn't fit. */
  const odd = (L) => { const ev = L.measures.flatMap((M) => M.ev).filter((e) => !isRest(e)); return [ev.filter((e) => e.tie).length, here.rhythm ? 0 : ev.flatMap((e) => e.p).filter((x) => !allowed(x)).length, steady ? 0 : ev.filter((e) => !long.has(longs(e))).length]; };
  const rhythm = (L) => JSON.stringify(L.measures.map((M) => M.ev.map((e) => [e.len, isRest(e), e.tup])));
  const rest = (was, now) => JSON.stringify(was) !== JSON.stringify(now);
  return {
    v, notes, size, steady, list, rests: list.flat().some(isRest), open: isOpen,
    /** The lengths of single notes there are: [{ d, dots }]. */
    lengths: [...new Map(list.flat().filter((e) => !isRest(e) && !e.tup).map((e) => [longs(e), { d: e.d, dots: e.dots }])).values()].sort((a, b) => b.d * (b.dots ? 1.5 : 1) - a.d * (a.dots ? 1.5 : 1)),
    has: (e) => long.has(longs(e)),
    allowed,
    /** The nearest of the notes to a line or space; the nearest that has a letter (0 C .. 6 B), if one does; and the next one up or down. */
    near: (n) => (notes ? nearest(notes, n) : null),
    letter: (k, n) => { const some = notes.filter((x) => x.n % 7 === k); return some.length ? nearest(some, n) : null; },
    by: (x, by) => (by > 0 ? notes.find((y) => midi(y) > midi(x)) : notes.findLast((y) => midi(y) < midi(x))) || null,
    /** Is there room at a place for something so long? */
    fits: ({ m, i }, len) => starts(own().measures[m])[i] + len <= cap(tune, m),
    /** Where the next note goes: a place, or the first one after it that can be written in, or else at, where he is.
        The measure that a tune grows at its end goes again. */
    on(place, at) {
      if (size) while (tune.measures.length > size && isBlank(tune.measures.at(-1))) tune.measures.pop();
      const L = own();
      for (let q = place; q && tune.measures[q.m]; q = isOpen(q.m) ? next(L, q) : { m: q.m + 1, i: 0 }) if (isOpen(q.m) && !(steady && isRest(L.measures[q.m].ev[q.i]))) return q;
      return at;
    },
    /** Why it can't be as it is now, or ''. was: the tune before the change. */
    wrong(was) {
      if (size && tune.measures.length !== was.measures.length) return NO.end;
      for (const [m, M] of was.measures.entries()) for (let w = 0; w < count(was); w++) if ((w !== v || !isOpen(m)) && rest(evOf(M, w), evOf(tune.measures[m], w))) return NO.stays;
      const before = line(was, v), L = own();
      if (steady && rhythm(before) !== rhythm(L)) return NO.rhythm;
      const [a, b] = [odd(before), odd(L)];
      return b[0] > a[0] ? NO.room : b[1] > a[1] || b[2] > a[2] ? NO.others : '';
    },
  };
}
