/* A tune's staves, and the second voice there can be on one. tune.js says how a tune keeps them: as
   more lines of music, after the first. Pure, like tune.js. */
import { count, evOf, headOf, silent, cap, starts, TIMED, putTimed, keyName, newTune } from './tune.js';
import { LEVEL, STICKS, STRUM, soundCalled, soundName, hitCalled } from './sounds.js';

/** The most staves there can be. */
export const MOST = 8;

/** The staves from the top: [{ v (its first line), two (it has a second voice, line v + 1), clef, kit ('body', for
    hands and feet on a staff of drums, or null), name, rhythm (it shows only that), struck (that, or a drum set's: it has no notes to name), tab (tab.js) or
    null, holes (whose fingerings are under it, holes.js) or null, sticks (its notes are drawn as sticks, with no staff to be
    on: see canStick), brace (joined to the one above, as a piano's are), sound (one of SOUNDS; of HITS, or STRUM, for a rhythm; or 'drums') and level (how loud, out of 100), which
    staves that are joined share }]. */
export function staves(tune) {
  const out = [];
  [tune, ...(tune.lines || [])].forEach((l, v) => {
    if (l.voice) { out.at(-1).two = true; return; }
    const rhythm = !!l.rhythm, struck = rhythm || l.clef === 'drums', brace = !!l.brace && !struck && !out.at(-1).struck;
    const { sound, level, sticks } = brace ? out.at(-1) : { sound: rhythm ? l.hit || STICKS : struck ? 'drums' : l.sound || usualSound(l), level: l.level ?? LEVEL, sticks: !!l.sticks };
    out.push({ v, clef: l.clef || 'treble', kit: (struck && !rhythm && l.kit) || null, name: l.name || '', rhythm, struck, tab: (!struck && l.tab) || null, holes: (!struck && l.holes) || null, sticks: sticks && canStick({ rhythm, struck, sound }), brace, two: false, sound, level });
  });
  return out;
}
/** Can a staff's notes be sticks? What's strummed, and what's on a drum set, can't: how their notes look says what they are. */
export const canStick = ({ rhythm, struck, sound }) => (rhythm ? sound !== STRUM : !struck);
/** What a staff sounds like until he picks something: what its tab or its fingerings are for, or a piano. */
export const usualSound = ({ tab, holes }) => (tab ? soundCalled(tab.is) : holes && 'flute') || 'piano';
/** As they're drawn, with the tab under each that has one: [{ k (which staff), tab (is this its tab?) }]. */
export const rows = (tune) => staves(tune).flatMap(({ tab }, k) => [{ k, tab: false }, ...(tab ? [{ k, tab: true }] : [])]);
/** Which of them a line is on. */
export const staffOf = (tune, v) => staves(tune).findIndex((s) => s.v === headOf(tune, v));

/** Does it only have rhythms and drums, which are in no key? And its key and time, for a list of tunes. */
export const keyless = (tune) => staves(tune).every((s) => s.struck);
export const inShort = (tune) => `${keyless(tune) ? '' : `${keyName(tune.key, tune.mode)}, `}${tune.time.join('/')}`;

/** A new rhythm: a tune with only a rhythm's staff, short enough for one line. */
export const newRhythm = () => newTune({ key: 0, measures: 4, rhythm: true });

/** What a tune, or one of its lines, says of the staff it begins. */
export const about = (tune, v) => (v ? tune.lines[v - 1] : tune);
/* Which staff has what's said of all those that are joined to the one line v is on. */
function leader(tune, v) {
  const list = staves(tune);
  let k = staffOf(tune, v);
  while (list[k].brace) k--;
  return k;
}
/** What a staff sounds like, and how loud it is (undefined: as it is). v: any line on it. */
export function setSound(tune, v, { sound, level }) {
  const list = staves(tune), k = leader(tune, v), on = about(tune, list[k].v), [what, usual] = list[k].rhythm ? ['hit', STICKS] : ['sound', usualSound(on)];
  if (sound === usual) delete on[what]; else if (sound) on[what] = sound;
  if (level === LEVEL) delete on.level; else if (level !== undefined) on.level = level;
}
/** Puts someone's fingerings (one of HOLES) under the staff line v is on, in place of a tab; tab.js's
    setTab() takes them off. */
export function setHoles(tune, v, is) {
  const on = about(tune, headOf(tune, v));
  delete on.tab;
  on.holes = is;
}

/** Draws the notes of the staff line v is on as sticks, or as they were. */
export function setSticks(tune, v, yes) {
  const on = about(tune, staves(tune)[leader(tune, v)].v);
  if (yes) on.sticks = true; else delete on.sticks;
}
/** The notes of its sticks where they'd be on a staff, for someone to say what they are (is: how, one of NAMES or HOLES), if that's about how high they
    are. Returns the tune. */
export function toName(tune, is) {
  if (!['du', 'ta', 'count', 'notes'].includes(is)) for (const { v, sticks, struck } of staves(tune)) if (sticks && !struck) setSticks(tune, v, false);
  return tune;
}

const rest = (tune, m) => ({ len: cap(tune, m), d: 0, dots: 0, p: [], full: true });
/* The words over the staves go with them, and so do their changes of clef: to(v) is where line v is now, or -1 when it's gone. */
function timedTo(tune, to) {
  for (const M of tune.measures) for (const what of TIMED) if (M[what]) putTimed(M, what, M[what].map(({ v = 0, ...x }) => ({ ...x, v: to(v) })).filter((x) => x.v >= 0).map(({ v, ...x }) => ({ ...x, ...(v ? { v } : {}) })));
}
/* A new line, empty, to be line v. */
function add(tune, v, what) {
  timedTo(tune, (w) => (w >= v ? w + 1 : w));
  (tune.lines ||= []).splice(v - 1, 0, what);
  tune.measures.forEach((M, m) => { (M.lines ||= []).splice(v - 1, 0, [rest(tune, m)]); });
  return v;
}
function drop(tune, v) {
  timedTo(tune, (w) => (w === v ? -1 : w > v ? w - 1 : w));
  tune.lines.splice(v - 1, 1);
  tune.measures.forEach((M) => M.lines.splice(v - 1, 1));
  if (tune.lines.length) return;
  delete tune.lines;
  tune.measures.forEach((M) => delete M.lines);
}

/** Another staff, under the one line v is on. clef, kit, brace, rhythm: as staves() has them; hit: what plays a rhythm. Returns its line. */
export function addStaff(tune, v, { clef = 'treble', kit = null, brace = false, rhythm = false, hit = STICKS } = {}) {
  const head = headOf(tune, v), under = head + 1 + (tune.lines?.[head]?.voice ? 1 : 0);
  return add(tune, under, { ...(clef === 'treble' ? {} : { clef }), ...(kit ? { kit } : {}), ...(brace ? { brace } : {}), ...(rhythm ? { rhythm } : {}), ...(rhythm && hit !== STICKS ? { hit } : {}) });
}
/** Shows only the rhythm of the staff line v is on, or its notes again. */
export function showRhythm(tune, v, yes) {
  const on = about(tune, headOf(tune, v));
  if (yes) on.rhythm = true; else delete on.rhythm;
}
/** Takes out the staff line v is on, and all that's on it. False when it's the only one. */
export function removeStaff(tune, v) {
  const list = staves(tune), k = staffOf(tune, v), { v: head, two } = list[k];
  if (list.length < 2) return false;
  // One it was joined to stands by itself, sounding as it did.
  if (!list[k].brace && list[k + 1]?.brace) {
    const on = about(tune, list[k + 1].v), { sound, level, sticks } = about(tune, head);
    delete on.brace;
    Object.assign(on, sound && { sound }, level !== undefined && { level }, sticks && { sticks });
  }
  if (two) drop(tune, head + 1);
  if (head) { drop(tune, head); return true; }
  // The next one is the first now.
  for (const key of ['clef', 'kit', 'name', 'sound', 'level', 'tab', 'strung', 'holes', 'sticks', 'rhythm', 'hit']) if (tune.lines[0][key] !== undefined) tune[key] = tune.lines[0][key]; else delete tune[key];
  tune.measures.forEach((M) => { [M.ev] = M.lines; });
  delete tune.round;
  // What's over it goes, and what's over the next one is over it.
  timedTo(tune, (w) => (w ? w === 1 ? 0 : w : -1));
  drop(tune, 1);
  return true;
}
/* What a staff is called, or else what plays it. */
const called = ({ name, struck, sound, kit }) => name || soundName(sound) || (kit ? 'Body percussion' : struck ? 'Drums' : 'Melody');
/** Who plays it: [{ v (their first line), name }], one for staves that are joined. */
export function players(tune) {
  const list = staves(tune).filter((s) => !s.brace).map((s) => ({ v: s.v, name: called(s) }));
  return list.map(({ v, name }, k) => ({ v, name: list.filter((x) => x.name === name).length > 1 ? `${name} (${k + 1})` : name }));
}
/** A copy with only what one of them plays, by name (part: though there's nobody else there). */
export function partOf(tune, v) {
  const out = structuredClone(tune), list = staves(tune), k = staffOf(tune, v), next = list.findIndex((s, j) => j > k && !s.brace);
  for (let j = list.length - 1; j >= 0; j--) if (j < k || (next > 0 && j >= next)) removeStaff(out, list[j].v);
  return Object.assign(out, { name: called(list[k]), part: true });
}
/** What a staff is called, in the score and in the file. One that's called Fiddle sounds like one,
    unless it had some other sound picked for it. */
export function nameStaff(tune, v, name) {
  const on = about(tune, headOf(tune, v)), { sound, brace, rhythm } = staves(tune)[staffOf(tune, v)], says = rhythm ? hitCalled : soundCalled;
  if (!brace && says(name) && sound === (says(on.name || '') || (rhythm ? STICKS : usualSound(on)))) setSound(tune, v, { sound: says(name) });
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
/** Where one of the staves changes its clef on the page: by measure, [{ t, clef, j }], each in front of a note or a rest that starts then in
    its first voice (j: 0), or if there's none, in its second. */
export function turnsOf(tune, { v, two, clef, struck }) {
  const out = new Map();
  let now = clef, was = clef;                // the one that's been written, and the one that's in force
  if (!struck && tune.measures.some((M) => M.clefs)) tune.measures.forEach((M, m) => {
    const mine = (M.clefs || []).filter((x) => (x.v || 0) === v), voices = two && !nothing(evOf(M, v + 1)) ? [0, 1] : [0];
    for (const [t, j] of voices.flatMap((j) => starts({ ev: evOf(M, v + j) }).map((t) => [t, j])).sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
      const is = mine.findLast((x) => x.t <= t)?.clef || was;
      if (is !== now) out.set(m, [...(out.get(m) || []), { t, clef: is, j }]);
      now = is;
    }
    was = mine.at(-1)?.clef || was;
  });
  return out;
}
/** Lets go of second voices with nothing in them, except line v. Returns where line v is now. */
export function letGo(tune, v) {
  for (let k = count(tune) - 1; k > 0; k--) if (k !== v && tune.lines[k - 1].voice && isEmpty(tune, k)) { drop(tune, k); if (k < v) v--; }
  return v;
}
