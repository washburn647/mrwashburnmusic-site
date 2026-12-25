/* A tune's staves, and the second voice there can be on one. tune.js says how a tune keeps them: as
   more lines of music, after the first. Pure, like tune.js. */
import { count, evOf, headOf, silent, cap, putTexts } from './tune.js';
import { LEVEL, soundCalled } from './sounds.js';

/** The most staves there can be. */
export const MOST = 8;

/** The staves from the top: [{ v (its first line), two (it has a second voice, line v + 1), clef,
    name, tab (tab.js) or null, brace (joined to the one above, as a piano's are), sound (one of SOUNDS)
    and level (how loud, out of 100), which staves that are joined share }]. */
export function staves(tune) {
  const out = [];
  [tune, ...(tune.lines || [])].forEach((l, v) => {
    if (l.voice) { out.at(-1).two = true; return; }
    const { sound, level } = l.brace ? out.at(-1) : { sound: l.sound || usualSound(l), level: l.level ?? LEVEL };
    out.push({ v, clef: l.clef || 'treble', name: l.name || '', tab: l.tab || null, brace: !!l.brace, two: false, sound, level });
  });
  return out;
}
/* What a staff sounds like until he picks something: what its tab is for, or a piano. */
const usualSound = ({ tab }) => (tab && soundCalled(tab.is)) || 'piano';
/** As they're drawn, with the tab under each that has one: [{ k (which staff), tab (is this its tab?) }]. */
export const rows = (tune) => staves(tune).flatMap(({ tab }, k) => [{ k, tab: false }, ...(tab ? [{ k, tab: true }] : [])]);
/** Which of them a line is on. */
export const staffOf = (tune, v) => staves(tune).findIndex((s) => s.v === headOf(tune, v));

/** What a tune, or one of its lines, says of the staff it begins. */
export const about = (tune, v) => (v ? tune.lines[v - 1] : tune);
/** What a staff sounds like, and how loud it is (undefined: as it is). v: any line on it. */
export function setSound(tune, v, { sound, level }) {
  const list = staves(tune);
  let k = staffOf(tune, v);
  while (list[k].brace) k--;
  const on = about(tune, list[k].v);
  if (sound === usualSound(on)) delete on.sound; else if (sound) on.sound = sound;
  if (level === LEVEL) delete on.level; else if (level !== undefined) on.level = level;
}

const rest = (tune, m) => ({ len: cap(tune, m), d: 0, dots: 0, p: [], full: true });
/* The words over the staves go with them: to(v) is where line v is now, or -1 when it's gone. */
function textsTo(tune, to) {
  for (const M of tune.measures) if (M.texts) putTexts(M, M.texts.map(({ v = 0, ...x }) => ({ ...x, v: to(v) })).filter((x) => x.v >= 0).map(({ v, ...x }) => ({ ...x, ...(v ? { v } : {}) })));
}
/* A new line, empty, to be line v. */
function add(tune, v, what) {
  textsTo(tune, (w) => (w >= v ? w + 1 : w));
  (tune.lines ||= []).splice(v - 1, 0, what);
  tune.measures.forEach((M, m) => { (M.lines ||= []).splice(v - 1, 0, [rest(tune, m)]); });
  return v;
}
function drop(tune, v) {
  textsTo(tune, (w) => (w === v ? -1 : w > v ? w - 1 : w));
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
  // One it was joined to stands by itself, sounding as it did.
  if (!list[k].brace && list[k + 1]?.brace) {
    const on = about(tune, list[k + 1].v), { sound, level } = about(tune, head);
    delete on.brace;
    Object.assign(on, sound && { sound }, level !== undefined && { level });
  }
  if (two) drop(tune, head + 1);
  if (head) { drop(tune, head); return true; }
  // The next one is the first now.
  for (const key of ['clef', 'name', 'sound', 'level', 'tab', 'strung']) if (tune.lines[0][key] !== undefined) tune[key] = tune.lines[0][key]; else delete tune[key];
  tune.measures.forEach((M) => { [M.ev] = M.lines; });
  // What's over it goes, and what's over the next one is over it.
  textsTo(tune, (w) => (w ? w === 1 ? 0 : w : -1));
  drop(tune, 1);
  return true;
}
/** What a staff is called, in the score and in the file. One that's called Fiddle sounds like one,
    unless it had some other sound picked for it. */
export function nameStaff(tune, v, name) {
  const on = about(tune, headOf(tune, v)), { sound, brace } = staves(tune)[staffOf(tune, v)];
  if (!brace && soundCalled(name) && sound === (soundCalled(on.name || '') || usualSound(on))) setSound(tune, v, { sound: soundCalled(name) });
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
