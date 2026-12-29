/* What a note can carry besides its pitches (tune.js says how a tune keeps it): the marks over it,
   slurs, slides, how loud, the words, fingers and grace notes. Pure, like tune.js, which tidies up
   after a change. */
import { Q, at, next, prev, places, before, chain, isRest, tidy, into, onDrums, write, starts, indexAt, valueOf, phase, compound, timeAt, keyAt, keyAlter, clefAt, CLEFS, strummed } from './tune.js';

/** The marks, by their MusicXML names: what each is called, and which part of <notations> it goes
    in. A note has one from each group. A link has them by a letter (MARKED in link.js). A scoop
    slides up into the note, from its grace note if it has one; a tremolo has so many strokes, and
    what's at the end of a note (AT_END in tune.js) comes near the end. After those is what its head is like (HEAD): an x is
    clapped or said, and a slash is strummed, on the chord that's on; and it can be in parentheses. */
export const MARKS = {
  staccato: { name: 'Staccato', in: 'articulations', group: 'short' }, tenuto: { name: 'Tenuto', in: 'articulations', group: 'short' },
  accent: { name: 'Accent', in: 'articulations', group: 'strong' }, 'strong-accent': { name: 'Strong accent', in: 'articulations', group: 'strong' },
  'down-bow': { name: 'Down bow', in: 'technical', group: 'bow' }, 'up-bow': { name: 'Up bow', in: 'technical', group: 'bow' },
  'trill-mark': { name: 'Trill', in: 'ornaments', group: 'turn' }, mordent: { name: 'Mordent', in: 'ornaments', group: 'turn' }, turn: { name: 'Turn', in: 'ornaments', group: 'turn' },
  fermata: { name: 'Fermata', group: 'fermata' },
  scoop: { name: 'Slide in', in: 'articulations', group: 'scoop' },
  staccatissimo: { name: 'Staccatissimo', in: 'articulations', group: 'short' }, 'detached-legato': { name: 'Portato', in: 'articulations', group: 'short' },
  'inverted-mordent': { name: 'Inverted mordent', in: 'ornaments', group: 'turn' }, 'inverted-turn': { name: 'Inverted turn', in: 'ornaments', group: 'turn' },
  harmonic: { name: 'Harmonic', in: 'technical', group: 'harmonic' }, arpeggiate: { name: 'Rolled chord', group: 'arpeggiate' },
  'tremolo-1': { name: 'Tremolo, one stroke', in: 'ornaments', group: 'tremolo' }, 'tremolo-2': { name: 'Tremolo, two strokes', in: 'ornaments', group: 'tremolo' }, 'tremolo-3': { name: 'Tremolo or roll', in: 'ornaments', group: 'tremolo' },
  'breath-mark': { name: 'Breath', in: 'articulations', group: 'breath' }, caesura: { name: 'Caesura', in: 'articulations', group: 'breath' },
  x: { name: 'Clap or spoken', in: 'notehead', group: 'head' }, slash: { name: 'Strum', in: 'notehead', group: 'head' }, diamond: { name: 'Diamond note', in: 'notehead', group: 'head' },
  parens: { name: 'Parentheses', in: 'notehead', group: 'parens' },
};
/** What a note's head is, by its marks: one of these ('' an ordinary one). */
export const HEADS = Object.keys(MARKS).filter((k) => MARKS[k].group === 'head');
export const headIn = (e) => e.marks?.find((k) => HEADS.includes(k)) || '';
/** What another just like it has of its marks: its head, and which way it goes when it's strummed (all: as everything on its staff is). */
export function kind(e, all = strummed(e)) {
  const marks = e.marks?.filter((x) => ['head', 'parens', all && 'bow'].includes(MARKS[x].group));
  return marks?.length ? { marks } : {};
}
/** A note's marks from their names, in order: a dot and a line together are one, a portato. */
export function marksFrom(names) {
  const has = new Set(names), both = has.has('staccato') && has.has('tenuto');
  if (both) has.add('detached-legato');
  return Object.keys(MARKS).filter((k) => has.has(k) && !(both && MARKS[k].group === 'short' && k !== 'detached-legato'));
}
/** How loud, from soft to loud; and those that are for the start of a note, and what comes after it. */
export const DYNAMICS = ['ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff', 'fp', 'sfp', 'sf', 'sfz', 'fz'];

/* Is a note played here? Not a rest, or one that's only held on from the note before. */
const struck = (tune, q) => { const p = prev(tune, q); return !isRest(at(tune, q)) && !(p && at(tune, p).tie); };
/* The notes from a to b; one that's only held on has nothing to mark unless there's no other. */
function notes(tune, a, b) {
  const list = places(tune, a, b).filter((q) => !isRest(at(tune, q))), played = list.filter((q) => struck(tune, q));
  return played.length ? played : list;
}
/* What a mark goes on, of those: chords, to be rolled; the end of the last of them, for a breath; and all of a note that's
   held over a barline, for a tremolo, and for its head, which on a drum is its own. */
function marked(tune, a, b, { group }) {
  const list = notes(tune, a, b), held = (q) => (at(tune, q).tie ? [q, ...held(next(tune, q))] : [q]);
  if (group === 'head' && onDrums(tune)) return [];
  if (group === 'head' || group === 'parens') return list.flatMap((q) => chain(tune, q));
  if (group === 'arpeggiate') return list.filter((q) => at(tune, q).p.length > 1);
  if (group === 'breath') return list.slice(-1).flatMap((q) => held(q).slice(-1));
  return group === 'tremolo' ? list.flatMap(held) : list;
}
const set = (e, key, value) => { if (value === undefined || (Array.isArray(value) && !value.some(Boolean))) delete e[key]; else e[key] = value; };

/** Puts a mark on every note from a to b that can have it, or takes it off when they all do. False when there
    are none. */
export function mark(tune, a, b, name) {
  const list = marked(tune, a, b, MARKS[name]).map((q) => at(tune, q)), off = list.every((e) => e.marks?.includes(name));
  for (const e of list) set(e, 'marks', Object.keys(MARKS).filter((x) => (x === name ? !off : e.marks?.includes(x) && MARKS[x].group !== MARKS[name].group)));
  return list.length > 0;
}

/** Strums on each beat of the rests from a to b, in the middle of the staff. all: its staff has nothing but strums, so they need no mark.
    False when there are notes, or a triplet's rests, among them. */
export function strumRests(tune, a, b, all) {
  const list = places(tune, a, b), whole = tune.whole || tune;
  if (!list.every((q) => isRest(at(tune, q)) && !at(tune, q).tup)) return false;
  const times = new Map();              // where the rests begin and end, in each measure
  for (const { m, i } of list) { const t = starts(tune.measures[m])[i], end = t + at(tune, { m, i }).len; times.set(m, [times.get(m)?.[0] ?? t, end]); }
  for (const [m, [from, to]] of times) {
    const unit = timeAt(tune, m)[1], beat = compound(tune, m) ? 72 : unit > 4 ? 192 / unit : Q, ph = phase(tune, m);
    for (let t = from; t < to;) {
      const len = Math.min(beat - (ph + t) % beat, to - t), v = valueOf(len) || { d: 24, dots: 0 }, n = CLEFS[clefAt(whole, tune.v || 0, m, t)].top - 4;
      write(tune, { m, i: indexAt(tune.measures[m], t) }, { ...v, p: [{ n, a: keyAlter(keyAt(tune, m), n) }], ...(!all && { marks: ['slash'] }) });
      t += v.d * (v.dots ? 1.5 : 1);
    }
  }
  return true;
}

/** Slurs the notes from a to b, or takes the slur off when they're all in one. on: as more of a
    slur that reaches a already, not another one. False when there aren't two notes. */
export function slur(tune, a, b, on = false) {
  while (before(a, b) && isRest(at(tune, a))) a = next(tune, a);
  while (before(a, b) && isRest(at(tune, b))) b = prev(tune, b);
  if (places(tune, a, b).filter((q) => !isRest(at(tune, q)) && (q === a || struck(tune, q))).length < 2) return false;
  while (at(tune, b).tie) b = next(tune, b);
  const list = places(tune, a, b).map((q) => at(tune, q)), last = list.pop(), from = prev(tune, a);
  const off = list.every((e, k) => e.slur && (!k || e.slur === true)), apart = !on && last.slur && !list.at(-1).slur;
  list.forEach((e, k) => { if (off) delete e.slur; else e.slur = !k && !on && from && at(tune, from).slur ? 's' : true; });
  if (!off && apart) last.slur = 's';
  tidy(tune);
  return true;
}

/* The notes from a to b that can slide into the next one, before b. One that's tied slides from where it ends. */
function slippery(tune, a, b) {
  const list = onDrums(tune) || tune.rhythm ? [] : places(tune, a, b).slice(0, -1);
  return list.filter((q) => !at(tune, q).tie && into(at(tune, q), at(tune, next(tune, q))).length).map((q) => at(tune, q));
}
/** Do they all? */
export const slid = (tune, a, b) => { const list = slippery(tune, a, b); return list.length > 0 && list.every((e) => e.slide); };
/** Each note from a to b slides into the next one; or none of them does, if they all did. False when there's
    nowhere to slide to. */
export function slide(tune, a, b) {
  const list = slippery(tune, a, b), off = slid(tune, a, b);
  for (const e of list) set(e, 'slide', off ? undefined : true);
  return list.length > 0;
}

/** How loud from a note on; the same again takes it off. */
export function dynamic(tune, pos, how) {
  const e = at(tune, pos);
  set(e, 'dyn', e.dyn === how ? undefined : how);
}
/** Louder ('<') or softer ('>') over everything from a to b; the same again takes it off. */
export function hairpin(tune, a, b, way) {
  const list = places(tune, a, b).map((q) => at(tune, q)), off = list.every((e) => e.hair === way);
  for (const e of list) set(e, 'hair', off ? undefined : way);
}

/** A grace note before a note, after any it has; no pitch takes them all off. */
export function grace(tune, pos, x) {
  const e = at(tune, pos);
  set(e, 'grace', x ? [...(e.grace || []), { n: x.n, a: x.a }] : undefined);
}

/* ---- Fingers ----
   As they're typed, from the lowest pitch: 0 (an open string) to 5, a thumb (T), a guitar's right hand
   (p i m a), a finger moved low or high (L2, H3), or - for a pitch with none. */

const FINGER = /[LH]?[0-5]|[TPIMA]|-/gi;
/** What some typing says: a finger for each pitch, or null when it's something else (or an L, still
    waiting for its number). */
export function fingers(text) {
  const said = text.replace(/\s+/g, ''), list = said.match(FINGER) || [];
  return list.join('') !== said ? null : list.map((x) => (x === '-' ? '' : /^[pima]$/i.test(x) ? x.toLowerCase() : x.toUpperCase()));
}
export const fingersAt = (tune, pos) => { const list = at(tune, pos).fing || []; return list.map((x) => x || '-').join(''); };
/** Puts them on a note ('' takes them off). False when that's not what they are. */
export function finger(tune, pos, text) {
  const e = at(tune, pos), list = fingers(text);
  if (!list) return false;
  set(e, 'fing', list.slice(0, e.p.length));
  tidy(tune);
  return true;
}

/* ---- Words ---- */

/** The next note that's sung (by 1, or -1 for the one before): not a rest, or one only held on. */
export function sung(tune, pos, by = 1) {
  const step = by > 0 ? next : prev;
  for (let q = step(tune, pos); q; q = step(tune, q)) if (struck(tune, q)) return q;
  return null;
}
/** Where a word goes, from a place: the note there, or the nearest one that's sung. */
export const singing = (tune, pos) => (struck(tune, pos) ? pos : (isRest(at(tune, pos)) && sung(tune, pos)) || sung(tune, pos, -1));
/** The syllable on a note in a verse (from 0): its words, with what joins it to the next. */
export const wordAt = (tune, pos, verse) => at(tune, pos).ly?.[verse] || null;
/** Puts one there, or takes it off (''). to: '-' when the word goes on, '_' when it's held; nl: a line of them starts there, as the one that was there did. */
export function word(tune, pos, verse, text, to, nl = wordAt(tune, pos, verse)?.nl) {
  const e = at(tune, pos), list = [...(e.ly || [])], t = text.trim();
  while (list.length < verse) list.push(null);
  list[verse] = t ? { t, ...(to ? { to } : {}), ...(nl ? { nl } : {}) } : null;
  while (list.length && !list.at(-1)) list.pop();
  set(e, 'ly', list);
}
/** Whether a note's slurred to from the one before, which is most often to hold what's sung there. */
export function slurred(tune, pos) { const p = prev(tune, pos); return !!p && !!at(tune, p).slur && !isRest(at(tune, pos)) && at(tune, pos).slur !== 's'; }
/** Moves the word on a note to another that's sung, and those after it with it, as far as a note that has none; or as near as there's room for it.
    Returns where it is now, or null when it hasn't moved. */
export function moveWord(tune, pos, verse, to) {
  const by = before(to, pos) ? -1 : 1;
  let now = null;
  for (let q = pos; q && (q.m !== to.m || q.i !== to.i);) { q = shift(tune, q, verse, by); now = q || now; }
  return now;
}
/* To the next one (by 1), or the one before (-1). */
function shift(tune, pos, verse, by) {
  const to = sung(tune, pos, by), run = [pos];
  if (!to || !wordAt(tune, pos, verse) || (by < 0 && wordAt(tune, to, verse))) return null;
  for (let q = sung(tune, pos); q && wordAt(tune, q, verse); q = sung(tune, q)) run.push(q);
  const on = run.map((q, k) => (by < 0 ? run[k - 1] || to : run[k + 1] || sung(tune, q)));
  if (!on.at(-1)) return null;
  const list = run.map((q) => wordAt(tune, q, verse));
  for (const q of run) word(tune, q, verse, '');
  on.forEach((q, k) => word(tune, q, verse, list[k].t, list[k].to, list[k].nl));
  // What's next to them is held for a note more, or a note less.
  let before = sung(tune, by < 0 ? to : pos, -1);
  while (before && !wordAt(tune, before, verse)) before = sung(tune, before, -1);
  for (const q of [before, on.at(-1)]) if (q) hold(tune, q, verse);
  return to;
}
/* Whether a word's held over the note after it, which has none, or not; the last there is, only if it was. */
function hold(tune, pos, verse) {
  const w = wordAt(tune, pos, verse), q = sung(tune, pos), over = q && !wordAt(tune, q, verse) && !isRest(at(tune, next(tune, chain(tune, pos).at(-1))));
  let more = q;
  while (more && !wordAt(tune, more, verse)) more = sung(tune, more);
  if (w.to !== '-') word(tune, pos, verse, w.t, over && (more || w.to) ? '_' : undefined);
}
/** Where lines of words end, in the verses of some events where he has said where they start: a Set of their last syllables; and
    the other way round, from a file, which only says that (ends). */
export function lineEnds(events) {
  const out = new Set(), last = [], told = [];
  for (const e of events) e.ly?.forEach((w, k) => { if (!w) return; if (w.nl) { if (last[k]) out.add(last[k]); told[k] = true; } last[k] = w; });
  last.forEach((w, k) => { if (told[k]) out.add(w); });
  return out;
}
export function lineStarts(events) {
  const last = [], told = new Set(events.flatMap((e) => (e.ly || []).flatMap((w, k) => (w?.ends ? k : []))));
  for (const e of events) e.ly?.forEach((w, k) => { if (!w) return; if (told.has(k) && (!last[k] || last[k].ends)) w.nl = true; last[k] = { ends: w.ends }; delete w.ends; });
}
/** How many verses there are. */
export const verses = (tune) => Math.max(0, ...tune.measures.flatMap((M) => M.ev.map((e) => e.ly?.length || 0)));
