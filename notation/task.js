/* An activity: a tune someone gives out to be written in, with only the notes and rhythms they picked to do
   it with. The tune keeps how it's set up as its task (activity.js is the box for that). A link has it too
   (link.js), and whoever opens that writes in a copy of their own, where the editor goes by rules(). Pure,
   like tune.js.

   task: { v? (the first line of the staff they write on, when it isn't the top one), with (the rhythms there
     are, 'q ee Q', as blocks.js says them: whole figures for a rhythm, and single notes for any other staff,
     where Q is for rests), notes? (the only pitches there are, from the lowest: [{ n, a }]; any, when there's
     none), keep? (what's there already that stays: 'bars', the measures that have something in them, or
     'rhythm', all but which notes they are), size? (how many measures there are; as many as they like, when
     it doesn't say), ask? (what to do, in words),
     hear? (they write down the tune, by ear: 'all'; 'notes', with its rhythm there to begin with; or 'rhythm',
     only that, on one line), given? (then: the measures that are there already) }
   and in a copy, kept: the measures of it that stay as they are; and answer: what they're to write down, a
   measure at a time, which isn't in the copy's music. */
import { beatOf, cap, compound, count, evOf, full, groupsIn, headOf, isBlank, isRest, keyAlter, keyAt, lastUsed, line, midi, next, onDrums, starts, tidy, topOf, within, addMeasure } from './tune.js';
import { staves, staffOf, nothing, showRhythm } from './staves.js';
import { inKit, drumsOn } from './sounds.js';
import { eventsOf, figuresIn } from './blocks.js';

/** The most measures, and characters of what to do. */
export const MOST_BARS = 32, MOST_ASK = 300;
const SINGLES = 'w h. h q. q e. e s', REST = 'Q', START = 4;     // START: how many measures a new one has
const PITCH = { n: 34, a: 0 };

/** The rhythms to choose from on a staff: [[its text, its events]]. There's a dotted eighth only in a tune that has one. */
export const rhythmsOn = (tune, { rhythm }) => (rhythm ? figuresIn(tune) : singles.filter(([text, [e]]) => e.len <= full(tune) && (text !== 'e.' || tune.measures.some((M) => [M.ev, ...(M.lines || [])].flat().some((x) => x.d === e.d && x.dots)))));
const singles = [...SINGLES.split(' '), REST].map((text) => [text, eventsOf(text, PITCH)]);

/* ---- Notes to choose from ---- */

/** Some to begin with, by how many lines and spaces up from do. */
export const SETS = { 'Mi re do': [0, 1, 2], 'So mi': [2, 4], 'So mi la': [2, 4, 5], 'Do re mi so la': [0, 1, 2, 4, 5], 'La do re mi so': [-2, 0, 1, 2, 4], 'Do to so': [0, 1, 2, 3, 4], 'La to mi': [-2, -1, 0, 1, 2], 'Do to do': [0, 1, 2, 3, 4, 5, 6, 7], 'La to la': [-2, -1, 0, 1, 2, 3, 4, 5] };
/** One of them on a staff: from the do that's nearest the bottom of it. */
export function setOn(tune, clef, steps) {
  const key = keyAt(tune), low = topOf({ clef }) - 10, letter = (key * 4 + 28) % 7, first = low + (letter - low % 7 + 7) % 7;
  return steps.map((k) => ({ n: first + k, a: keyAlter(key, first + k) }));
}
export const samePitches = (p, q) => p?.length === q?.length && p.every((x, k) => x.n === q[k].n && x.a === q[k].a);
const byPitch = (p, q) => midi(p) - midi(q) || p.n - q.n;
/* Each of them once, from the lowest. */
const unique = (list) => [...new Map(list.map((x) => [`${x.n}.${x.a}`, { n: x.n, a: x.a }])).values()].sort(byPitch);
/** Those a line of music has in it. */
export const notesIn = (tune, v) => unique(line(tune, v).measures.flatMap((M) => M.ev.flatMap((e) => e.p)));

/* ---- Setting one up ---- */

/* The measures a line has something in. */
const written = (tune, v) => tune.measures.flatMap((M, m) => (nothing(evOf(M, v)) ? [] : m));
/** The one a tune has, or one to begin with for the staff line v is on: right for the tune as it is now. One that has
    only hear (and v and ask) gets what suits that. */
export function taskFor(tune, v, was = tune.task) {
  const all = staves(tune), at = all.find((s) => s.v === (was ? was.v || 0 : headOf(tune, v))) || all[0], L = line(tune, at.v), used = written(tune, at.v);
  if (was?.hear) return toHear(tune, at, was) || { ...taskFor(tune, at.v, null), ...(was.ask ? { ask: was.ask } : {}) };
  const there = rhythmsOn(tune, at), order = (some) => there.map(([text]) => text).filter((text) => some.has(text)).join(' ');
  const usual = at.rhythm ? (compound(tune) ? 'q. eee Q.' : 'q ee Q') : compound(tune) ? 'q. q e Q' : 'h q e Q';
  // What's written there already is there to use.
  const has = new Set(L.measures.flatMap((M) => M.ev.filter((e) => !isRest(e) && !e.tup)).map((e) => e.d * 10 + e.dots));
  const some = new Set([...usual.split(' '), ...(at.rhythm ? [] : there.filter(([text, [e]]) => text !== REST && has.has(e.d * 10 + e.dots)).map(([text]) => text))]);
  const mine = was ? order(new Set(was.with.split(' '))) : '';
  const task = { ...(at.v ? { v: at.v } : {}), with: (sounds(there, mine) && mine) || order(some) || there[0][0] };
  const notes = was?.notes?.filter((x) => (at.clef === 'drums' ? inKit(x, drumsOn(at.kit)) : within(L, x.n)));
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
  delete out.found;
  while (out.measures.length > size && out.measures.length > lastUsed(out) + 1) out.measures.pop();
  while (out.measures.length < size) addMeasure(out, out.measures.length);
  return out;
}

/* ---- Writing down what they hear ---- */

/* What's heard in each measure of a line, however it's written: [[{ t, len, p (its pitches, as MIDI has them), on (it's held from
   the measure before) }]]. */
function heard(measures) {
  let on = false;
  return measures.map(({ ev }) => {
    const out = [];
    let t = 0;
    for (const e of ev) {
      if (isRest(e)) on = false;
      else {
        if (on && t) out.at(-1).len += e.len; else out.push({ t, len: e.len, p: e.p.map(midi).join(' '), on });
        on = !!e.tie;
      }
      t += e.len;
    }
    return out;
  });
}
/* The figures that make a rhythm, from t to the last of these notes; or null. dead: times there's no going on from. */
function tiled(list, t, end, figures, dead = new Set()) {
  if (!list.length) return [];
  for (const [text, ev] of dead.has(t) ? [] : figures) {
    let to = t;
    const notes = ev.flatMap((e) => { const at = to; to += e.len; return isRest(e) ? [] : [[at, e.len]]; }), n = notes.length;
    if (to > end || list[n]?.t < to || !notes.every(([at, len], k) => list[k]?.t === at && list[k].len === len)) continue;
    const more = tiled(list.slice(n), to, end, figures, dead);
    if (more) return [text, ...more];
  }
  dead.add(t);
  return null;
}
/* What it takes to write each measure of a staff down: { with: its rhythms, notes: its pitches }; or null for one that can't
   be, with what an activity has: it has notes together, or one that's held over a barline, or some other rhythm. */
function takes(tune, at, hear) {
  const L = line(tune, at.v), all = heard(L.measures), rhythm = at.rhythm || hear === 'rhythm', there = rhythmsOn(tune, { rhythm });
  const single = (len) => there.find(([text, [e]]) => text !== REST && e.len === len)?.[0];
  return L.measures.map(({ ev }, m) => {
    const list = all[m], notes = ev.flatMap((e) => e.p);
    if (!rhythm && ev.some((e) => e.p.length > 1)) return null;
    if (hear === 'notes') return { with: [], notes };
    if (list[0]?.on || ev.at(-1).tie) return null;
    let t = 0;
    const some = !list.length ? [] : !rhythm ? [...ev.flatMap((e) => { const before = isRest(e) && t < list.at(-1).t; t += e.len; return before ? [REST, single(e.len)] : []; }), ...list.map((x) => single(x.len))]
      : beatOf(tune, m) === beatOf(tune) && compound(tune, m) === compound(tune) ? tiled(list, 0, cap(tune, m), there) : null;
    return some?.every((x) => x) ? { with: some, notes } : null;
  });
}
/* Some measures, and those that a note's held over into or from: they're given together, or not at all. */
function joined(L, some) {
  const all = new Set(some), held = (m) => L.measures[m].ev.at(-1).tie;
  for (let m = 1; m < L.measures.length; m++) if (held(m - 1) && all.has(m - 1)) all.add(m);
  for (let m = L.measures.length - 1; m > 0; m--) if (held(m - 1) && all.has(m)) all.add(m - 1);
  return all;
}
/** For writing down what they hear, what there always is: { with: the rhythms it takes, notes: the pitches, given: the measures
    that they couldn't write }. */
export function needs(tune, { v = 0, hear, given = [] }) {
  const at = staves(tune)[staffOf(tune, v)], all = takes(tune, at, hear), open = all.filter((x, m) => x && !given.includes(m));
  return { with: open.flatMap((x) => x.with), notes: open.flatMap((x) => x.notes), given: joined(line(tune, v), all.flatMap((x, m) => (x ? [] : m))) };
}
/* A task for that; or null when there's nothing they could write. */
function toHear(tune, at, was) {
  const { v } = at, L = line(tune, v), hear = at.struck ? 'all' : was.hear, plain = at.rhythm || hear === 'rhythm', many = lastUsed(tune) + 1, must = needs(tune, { v, hear }).given;
  // The beginning of a longer tune is there to start from.
  const usual = hear === 'all' && !at.struck && many > 4 ? tune.pickup ? [0, 1] : [0] : [];
  const some = (set) => heard(L.measures).some((list, m) => list.length && !set.has(m));
  const given = [joined(L, [...must, ...(was.given || usual).filter((m) => m < many)]), must].find(some);
  if (!given) return null;
  const list = [...given].filter((m) => m < many).sort((a, b) => a - b), need = needs(tune, { v, hear, given: list }), there = rhythmsOn(tune, { rhythm: plain }).map(([text]) => text);
  const task = { ...(v ? { v } : {}), with: there.filter((text) => need.with.includes(text) || was.with?.split(' ').includes(text)).join(' ') || there[0], size: many, hear };
  const fits = (x) => (at.clef === 'drums' ? inKit(x, drumsOn(at.kit)) : within(L, x.n));
  if (!plain && (was.notes || !was.with)) task.notes = unique(was.with ? [...was.notes.filter(fits), ...need.notes] : notesIn(tune, v));
  if (list.length) task.given = list;
  if (was.ask) task.ask = was.ask;
  return task;
}
/** What they could write down by ear, of the staff line v is on: some of 'all', 'notes' and 'rhythm'. */
export function hears(tune, v) {
  const at = staves(tune)[staffOf(tune, v)];
  return (at.struck ? ['all'] : ['all', 'notes', 'rhythm']).filter((hear) => toHear(tune, at, { hear }));
}

/** What someone begins with, from a tune as long as its task says: { tune, task }. What stays as it is in it is kept; and what
    they're to write down isn't in it, but is in the task, as answer. */
export function begun(tune, task) {
  const { v = 0, hear, given = [] } = task, out = structuredClone(tune), L = line(out, v);
  if (!hear) return { tune: out, task: { ...task, kept: task.keep === 'bars' ? written(tune, v) : [] } };
  const answer = structuredClone(L.measures.map((M) => M.ev)), [first] = notesOf(answer);
  L.measures.forEach((M, m) => {
    if (given.includes(m)) return;
    if (hear !== 'notes') M.ev = [{ len: cap(out, m), d: 0, dots: 0, p: [], full: true }];
    // Its rhythm is all on the first note.
    else for (const e of M.ev) if (!isRest(e)) { e.p = [{ ...first }]; for (const k of ['grace', 'slide', 'fing', 'str']) delete e[k]; }
  });
  tidy(L);
  if (hear === 'rhythm') showRhythm(out, v, true);
  return { tune: out, task: { ...task, kept: given, answer } };
}
const notesOf = (measures) => measures.flatMap((ev) => ev.flatMap((e) => e.p));
/** What they're to write down, to hear: their copy, with that in it. */
export function answered(tune, { v = 0, hear, answer }) {
  const out = structuredClone(tune);
  out.measures.forEach((M, m) => { if (v) M.lines[v - 1] = answer[m]; else M.ev = answer[m]; });
  if (hear === 'rhythm') showRhythm(out, v, false);
  return out;
}
/** How far they've got, for each measure: 'right'; 'rhythm' or 'notes' when only that is; 'none' when nothing's written there yet;
    '' for anything else; and null for one that isn't theirs to write. It's right when it sounds the same, however it's written. */
export function checked(tune, { v = 0, hear, answer, kept }) {
  const flat = hear === 'rhythm' || staves(tune)[staffOf(tune, v)].rhythm, [theirs, mine] = [answer.map((ev) => ({ ev })), line(tune, v).measures].map(heard), first = midi(notesOf(answer)[0]);
  const times = (list) => JSON.stringify(list.map(({ t, len, on }) => [t, len, on])), pitches = (list) => (flat ? '' : list.map((x) => x.p).join());
  return theirs.map((list, m) => {
    if (kept.includes(m)) return null;
    const rhythm = times(list) === times(mine[m]), notes = pitches(list) === pitches(mine[m]);
    if (rhythm && notes) return 'right';
    if (hear === 'notes' ? mine[m].every((x) => x.p === String(first)) : !mine[m].length) return 'none';
    return rhythm && hear !== 'notes' ? 'rhythm' : notes && !flat ? 'notes' : '';
  });
}

/* ---- Writing in one ---- */

/** What's said when a change can't be. */
export const NO = { stays: 'That part stays as it is', rhythm: 'The rhythm stays as it is', room: 'There’s no room for that', end: 'That’s the end. Pick a note to change it.', others: 'That has other notes in it' };

const long = (e) => `${e.d}.${e.dots}`;
/* How long each note in a line of events is, and what it's in when that's a triplet or the like. */
const longs = (ev) => { const groups = groupsIn({ ev }); return ev.flatMap((e, i) => (isRest(e) ? [] : long(e) + (groups[i]?.of || ''))); };
/** What goes in someone's copy, which is tune whatever becomes of it. */
export function rules(task, tune) {
  const v = task.v || 0, { notes, size } = task, steady = task.keep === 'rhythm' || task.hear === 'notes', kept = new Set(task.kept), here = staves(tune)[staffOf(tune, v)];
  const own = () => line(tune, v), list = task.with.split(' ').map((text) => eventsOf(text, PITCH, here.rhythm && beatOf(tune) === 96));
  const has = new Set(list.flatMap(longs)), isOpen = (m) => !kept.has(m);
  const allowed = (x) => !notes || notes.some((y) => y.n === x.n && y.a === x.a);
  const nearest = (some, n) => some.reduce((x, y) => (Math.abs(y.n - n) < Math.abs(x.n - n) ? y : x));
  /* How many notes in a line there's no call for, and how many are tied, as one is that didn't fit. */
  const odd = (L) => {
    const ev = L.measures.flatMap((M) => M.ev);
    return [ev.filter((e) => e.tie).length, here.rhythm ? 0 : ev.flatMap((e) => e.p).filter((x) => !allowed(x)).length, steady ? 0 : longs(ev).filter((x) => !has.has(x)).length];
  };
  const rhythm = (L) => JSON.stringify(L.measures.map((M) => M.ev.map((e) => [e.len, isRest(e), e.tup])));
  const rest = (was, now) => JSON.stringify(was) !== JSON.stringify(now);
  return {
    v, notes, size, steady, list, rests: list.flat().some(isRest), open: isOpen,
    /** The lengths of single notes there are: [{ d, dots }]. */
    lengths: [...new Map(list.flat().filter((e) => !isRest(e) && !e.tup).map((e) => [long(e), { d: e.d, dots: e.dots }])).values()].sort((a, b) => b.d * (b.dots ? 1.5 : 1) - a.d * (a.dots ? 1.5 : 1)),
    has: (e) => !e.tup && has.has(long(e)),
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
