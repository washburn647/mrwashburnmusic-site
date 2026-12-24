/* The shape of a tune: where its sections start, the signs and words that send players back and on
   (D.C., D.S., Fine, Coda), double bars, words over a staff, and the order its measures are played
   in. Pure, like tune.js, which says how a tune keeps them. */
import { headOf, putTexts } from './tune.js';

/** What can be where a measure starts, and what one can say where it ends. */
export const SIGNS = { segno: 'Segno', coda: 'Coda' };
export const JUMPS = { dc: 'D.C.', ds: 'D.S.', fine: 'Fine', to: 'To Coda' };

/** What it says at the end of a measure. A D.C. or D.S. goes "al Coda", or "al Fine", if there's one. */
export function jumpText(tune, m) {
  const { jump } = tune.measures[m], has = (x) => tune.measures.some((M) => M.jump === x);
  return !jump ? '' : JUMPS[jump] + (!/^d/.test(jump) ? '' : has('to') ? ' al Coda' : has('fine') ? ' al Fine' : '');
}
/** Which of them some words are ("D.C. al Fine", "da capo"), if they're one. */
export const jumpFrom = (text) => [[/^(d\.? ?c\.?|da capo)( ?al .+)?$/i, 'dc'], [/^(d\.? ?s\.?|dal segno)( ?al .+)?$/i, 'ds'], [/^fine\.?$/i, 'fine'], [/^(to|al) coda$/i, 'to']].find(([says]) => says.test(text.trim()))?.[1];

/** Which sign, the same way. */
export const signFrom = (text) => Object.keys(SIGNS).find((k) => k === text.trim().toLowerCase());

/** Puts something on a measure, or takes it off if that's what it has: a sign, a jump, a double bar. */
export function toggle(tune, m, what, value = true) {
  const M = tune.measures[m];
  if (M[what] === value) delete M[what]; else M[what] = value;
}
/** The same for a jump. A D.C., a D.S. or a Fine brings the double bar it's written with, and takes
    it along. */
export function putJump(tune, m, jump) {
  const M = tune.measures[m], stops = () => M.jump && M.jump !== 'to', was = stops();
  toggle(tune, m, 'jump', jump);
  if (stops()) { if (!M.re && tune.measures[m + 1]) M.dbl = true; } else if (was) delete M.dbl;
}

/* ---- Sections ---- */

const after = (letter) => String.fromCharCode(letter.charCodeAt(0) + 1);
/** Starts a section at a measure, or takes off the one that does. It gets the next letter, and the
    ones after it that go on from there move along, or back. */
export function section(tune, m) {
  const M = tune.measures[m], letters = (list) => list.filter((x) => /^[A-Y]$/.test(x.sec)), later = letters(tune.measures.slice(m + 1));
  if (M.sec) {
    let gone = letters([M]).length ? M.sec : '';
    delete M.sec;
    for (const N of later) if (gone && N.sec === after(gone)) { N.sec = gone; gone = after(gone); }
    return;
  }
  const last = letters(tune.measures.slice(0, m)).map((x) => x.sec).sort().at(-1);
  let is = M.sec = last ? after(last) : 'A';
  for (const N of later) if (N.sec === is) N.sec = is = after(is);
}
/** Calls a section something else ('' takes it off). */
export function nameSection(tune, m, text) {
  if (text.trim()) tune.measures[m].sec = text.trim(); else delete tune.measures[m].sec;
}

/* ---- Words over a staff ---- */

const here = (tune, { t, v = 0 }) => (x) => x.t === t && (x.v || 0) === headOf(tune, v);
/** What's over a staff at a time (ticks) in a measure. v: a line on it. */
export const textAt = (tune, at) => tune.measures[at.m].texts?.find(here(tune, at))?.text || '';
/** Puts words there, or takes them off (''). */
export function setText(tune, at, text) {
  const M = tune.measures[at.m], is = here(tune, at), v = headOf(tune, at.v || 0);
  putTexts(M, [...(M.texts || []).filter((x) => !is(x)), ...(text.trim() ? [{ t: at.t, text: text.trim(), ...(v ? { v } : {}) }] : [])]);
}

/* ---- Playing ---- */

/** The measures in the order they're played, with repeats and endings taken. A D.C. goes back to the
    start then, and a D.S. to the sign, and on from there with no repeats: to the Fine, or from To
    Coda to the coda. */
export function order(tune) {
  const M = tune.measures, out = [];
  let start = 0, pass = 1, back = false;
  for (let m = 0; m < M.length && out.length < 4000;) {
    const { rs, re, end, jump } = M[m];
    if (rs && start !== m) { start = m; pass = 1; }
    if (end && end !== (back ? 2 : pass)) { m++; continue; }
    out.push(m);
    if (back) {
      if (jump === 'fine') break;
      const coda = jump === 'to' ? M.findIndex((x, k) => k > m && x.sign === 'coda') : -1;
      m = coda > 0 ? coda : m + 1;
      continue;
    }
    if (re && pass === 1) { pass = 2; m = start; continue; }
    if (jump === 'dc' || jump === 'ds') { back = true; m = jump === 'dc' ? 0 : Math.max(0, M.slice(0, m + 1).findLastIndex((x) => x.sign === 'segno')); continue; }
    if (re || (end === 2 && M[m + 1]?.end !== 2)) { start = m + 1; pass = 1; }
    m++;
  }
  return out;
}
