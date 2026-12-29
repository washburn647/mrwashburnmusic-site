/* The shape of a tune: where its sections start, the signs and words that send players back and on
   (D.C., D.S., Fine, Coda), double bars, words over a staff, and the order its measures are played
   in. Pure, like tune.js, which says how a tune keeps them. */
import { headOf, putTexts, endings, timesOf, timesThrough, MOST_TIMES } from './tune.js';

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

/* ---- Repeats ---- */

/** An ending as it's written over the music: "1.", "1.2." or "1.–3.". */
export function endingText(end) {
  const list = timesOf(end), run = list.length > 2 && list.at(-1) - list[0] === list.length - 1;
  return run ? `${list[0]}.–${list.at(-1)}.` : list.map((n) => `${n}.`).join('');
}
/** The ending some numbers say ("2", "1, 2", "1-3", "1.–3."), as a tune has it; 0 when it's for more times than there can be. */
export function endingFrom(text) {
  const list = new Set();
  for (const [, a, b = a] of text.matchAll(/(\d+)(?:[.\s]*[-–][.\s]*(\d+))?/g)) {
    if (!Number(a) || Number(b) > MOST_TIMES) return 0;
    for (let k = Number(a); k <= Number(b); k++) list.add(k);
  }
  return Number([...list].sort().join(''));
}
/** What a repeat that's played more than twice says over it; and how many times some words like it say, if they do ("3x", "Play 3 times"). */
export const timesText = (n) => `${n}×`;
export const timesFrom = (text) => { const [, a, b] = /^\(?(?:(?:play |repeat )?(\d) ?(?:x|×|times)|(?:x|×) ?(\d))\)?\.?$/i.exec(text.trim()) || [], n = Number(a || b); return n > 1 ? n : undefined; };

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

/** Puts words there, or takes them off if that's what there is. */
export function toggleText(tune, at, text) { setText(tune, at, textAt(tune, at) === text ? '' : text); }

/* ---- Playing ---- */

/** The measures in the order they're played, with repeats and endings taken. A D.C. goes back to the
    start then, and a D.S. to the sign, and on from there with no repeats: to the Fine, or from To
    Coda to the coda. */
export function order(tune) {
  const M = tune.measures, out = [];
  // Which times through a measure's for, when that's not all of them: a second ending with no first is.
  const turns = M.map(({ end }, m) => (end && endings(tune, m).some((x) => timesOf(x.end).includes(1)) ? timesOf(end) : null));
  let start = 0, pass = 1, back = false;
  for (let m = 0; m < M.length && out.length < 20000; m++) {
    const { rs, re, end, jump } = M[m], turn = turns[m], many = re || turn ? timesThrough(tune, m) : 0;
    if (rs && start !== m) { start = m; if (!turn || turn.includes(1)) pass = 1; }
    const plays = !turn || turn.includes(back ? many : pass);
    if (plays) out.push(m);
    if (back) {
      if (plays && jump === 'fine') break;
      if (plays && jump === 'to') m = Math.max(m, M.findIndex((x, k) => k > m && x.sign === 'coda') - 1);
      continue;
    }
    if (plays && re && pass < many) { pass++; m = start - 1; continue; }
    if (plays && (jump === 'dc' || jump === 'ds')) { back = true; m = (jump === 'dc' ? 0 : Math.max(0, M.slice(0, m + 1).findLastIndex((x) => x.sign === 'segno'))) - 1; continue; }
    // After a repeat, or the endings, the next goes back to here; or to a sign inside the last ending, which is for every time from then on.
    const over = turn && (!turns[m + 1] || (plays && pass === many && M[m + 1].end !== end)), within = over && !re && M[start].end === end;
    if (within) turns.fill(null, start, m + 1); else if (over || (plays && re)) start = m + 1;
    if (over || (plays && re)) pass = 1;
  }
  return out;
}
