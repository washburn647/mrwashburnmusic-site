/* A tune's staves, and the second voice there can be on one. tune.js says how a tune keeps them: as
   more lines of music, after the first. Pure, like tune.js. */
import { count, evOf, headOf, silent, cap } from './tune.js';

/** The most staves there can be. */
export const MOST = 8;

/** The staves from the top: [{ v (its first line), two (it has a second voice, line v + 1), clef,
    name, brace (joined to the one above, as a piano's are) }]. */
export function staves(tune) {
  const out = [{ v: 0, clef: tune.clef || 'treble', name: tune.name || '', brace: false, two: false }];
  (tune.lines || []).forEach((l, k) => {
    if (l.voice) out.at(-1).two = true; else out.push({ v: k + 1, clef: l.clef || 'treble', name: l.name || '', brace: !!l.brace, two: false });
  });
  return out;
}
/** Which of them a line is on. */
export const staffOf = (tune, v) => staves(tune).findIndex((s) => s.v === headOf(tune, v));

const rest = (tune, m) => ({ len: cap(tune, m), d: 0, dots: 0, p: [], full: true });
/* A new line, empty, to be line v. */
function add(tune, v, what) {
  (tune.lines ||= []).splice(v - 1, 0, what);
  tune.measures.forEach((M, m) => { (M.lines ||= []).splice(v - 1, 0, [rest(tune, m)]); });
  return v;
}
function drop(tune, v) {
  tune.lines.splice(v - 1, 1);
  tune.measures.forEach((M) => M.lines.splice(v - 1, 1));
  if (tune.lines.length) return;
  delete tune.lines;
  tune.measures.forEach((M) => delete M.lines);
}

/** Another staff, under the one line v is on. clef, brace: as staves() has them. Returns its line. */
export function addStaff(tune, v, { clef = 'treble', brace = false } = {}) {
  const head = headOf(tune, v), under = head + 1 + (tune.lines?.[head]?.voice ? 1 : 0);
  return add(tune, under, { ...(clef === 'treble' ? {} : { clef }), ...(brace ? { brace } : {}) });
}
/** Takes out the staff line v is on, and all that's on it. False when it's the only one. */
export function removeStaff(tune, v) {
  const list = staves(tune), k = staffOf(tune, v), { v: head, two } = list[k];
  if (list.length < 2) return false;
  // One it was joined to stands by itself.
  if (!list[k].brace && list[k + 1]?.brace) delete tune.lines[list[k + 1].v - 1].brace;
  if (two) drop(tune, head + 1);
  if (head) { drop(tune, head); return true; }
  // The next one is the first now.
  const { clef, name } = tune.lines[0];
  for (const [key, value] of [['clef', clef], ['name', name]]) if (value) tune[key] = value; else delete tune[key];
  tune.measures.forEach((M) => { [M.ev] = M.lines; });
  drop(tune, 1);
  return true;
}
/** What a staff is called, in the score and in the file. */
export function nameStaff(tune, v, name) {
  const head = headOf(tune, v), on = head ? tune.lines[head - 1] : tune;
  if (name) on.name = name; else delete on.name;
}

/** The second voice on the staff line v is on, made if there isn't one: its line. */
export function secondVoice(tune, v) {
  const head = headOf(tune, v);
  return tune.lines?.[head]?.voice ? head + 1 : add(tune, head + 1, { voice: 2 });
}
/** Is there nothing in a line, or in a measure of it? */
export const nothing = (ev) => silent(ev) && ev.every((e) => !e.dyn && !e.hair);
export const isEmpty = (tune, v) => tune.measures.every((M) => nothing(evOf(M, v)));
/** Lets go of second voices with nothing in them, except line v. Returns where line v is now. */
export function letGo(tune, v) {
  for (let k = count(tune) - 1; k > 0; k--) if (k !== v && tune.lines[k - 1].voice && isEmpty(tune, k)) { drop(tune, k); if (k < v) v--; }
  return v;
}
