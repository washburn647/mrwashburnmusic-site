/* A tune from Notation Station (notation/tune.js) as the Old Time Corner has one, for Kyle to
   check: its parts, each with its chords (a measure each, as text.js reads them) and its measures
   in the sheet music, and the form, once through.
   A part is what's between two repeat signs, or a section he marked, which gives it its letter, or a
   coda. One with two endings is two parts (A and A2), since each is played with its own last
   measures; a tune with none of these is one part. A measure with no chord over it goes on with the
   one before; those before the first chord are just their beats ("/ /"). */
import { full, beatOf, starts, lastUsed, crooked, tonic, Q, NONE } from '../../notation/tune.js';
import { order } from '../../notation/form.js';
import { BEATS, CHORD_LEN } from '../../oldtime/clean.js';
import { rangeText, roundOf, scoreMap } from '../../oldtime/timing.js';

const KEYS = { major: '', minor: 'm', dorian: ' dorian', mixolydian: ' mixolydian' };

export function partsOf(tune) {
  const M = tune.measures, last = lastUsed(tune);
  // The number players give each measure: a pickup has none, and one split in two is one.
  let n = 0;
  const number = M.map((x, m) => ((m === 0 && tune.pickup) || x.cont ? n : ++n));

  /* ---- The measures' chords ---- */

  // A beat, in ticks, and how many a measure has: 3/8 and 7/8 count eighths.
  const whole = full(tune), unit = BEATS.includes(whole / beatOf(tune)) ? beatOf(tune) : 4 * Q / tune.time[1];
  const beats = BEATS.includes(whole / unit) ? whole / unit : 4;
  const words = [];         // by number
  let going = '';           // the chord still going from the measure before
  for (let m = 0; m <= last; m++) {
    if (!number[m] || (m && number[m] === number[m - 1])) continue;
    const list = [{ t: 0, name: going }];
    let len = 0;
    for (let k = m; k <= last && number[k] === number[m]; k++) {
      for (const c of M[k].chords) list.push({ t: len + c.t, name: c.name === NONE ? '' : c.name });
      len += M[k].ev.reduce((a, e) => a + e.len, 0);
    }
    if (!crooked(tune, m)) len = full(tune, m);
    words[number[m]] = measure(list, len);
    going = list.at(-1).name;
  }
  function measure(list, len) {
    const count = Math.max(1, Math.round(len / unit)), marks = Array(count).fill('/');
    for (const c of list) marks[Math.min(count - 1, Math.round(c.t / unit))] = c.name || '/';
    const at = marks.flatMap((w, i) => (w !== '/' && w !== marks.slice(0, i).findLast((x) => x !== '/') ? [i] : []));
    if (!at.length) return marks.join(' ');
    // One chord, or ones that share the measure evenly, need no marks.
    const even = at.every((i, k) => i === k * count / at.length);
    const said = even ? `${count === beats ? '' : `${count}/4 `}${at.map((i) => marks[i]).join(' ')}` : marks.map((w, i) => (at.includes(i) ? w : '/')).join(' ');
    return said.trim().slice(0, CHORD_LEN);
  }

  /* ---- The parts, in the order they're played ---- */

  const begins = (m) => M[m].rs || M[m].sec || M[m].sign === 'coda' || (m > 0 && !M[m].end && (M[m - 1].re || M[m - 1].end));
  const MOST = 64;          // measures in a part (oldtime/clean.js)
  const passes = [];
  order(tune).filter((m) => m <= last).forEach((m, k, list) => {
    if (!k || m <= list[k - 1] || begins(m) || passes.at(-1).pass.length === MOST) passes.push({ pass: [], sec: M[m].sec });
    const { pass } = passes.at(-1);
    // The second half of a split measure, at the start of a part, is its pickup.
    if (number[m] && !(M[m].cont && !pass.length) && pass.at(-1) !== number[m]) pass.push(number[m]);
  });
  const chords = M.some((x) => x.chords.length);
  const parts = [], form = [], letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  for (const { pass, sec } of passes) {
    if (!pass.length) continue;
    let p = parts.find((x) => String(x.pass) === String(pass));
    if (!p) {
      const kin = parts.filter((x) => x.pass[0] === pass[0]), free = letters.filter((x) => !parts.some((q) => q.name[0] === x));
      const letter = kin[0]?.name[0] || (free.includes(sec) ? sec : free.find((x) => !M.some((q) => q.sec === x)) || free[0] || 'Z');
      p = { name: letter + (kin.length ? kin.length + 1 : ''), pass, score: '' };
      parts.push(p);
      // Its measures in the sheet music are said when they aren't the ones after the part before.
      const range = rangeText(pass);
      if (rangeText(scoreMap({ parts: parts.map((x) => ({ ...x, chords: x.pass })) })[p.name]) !== range) p.score = range;
    }
    form.push(p.name);
  }
  return {
    key: (tonic(tune.key, tune.mode) + KEYS[tune.mode]).slice(0, 12), beats, form,
    parts: parts.map(({ name, pass, score }) => ({ name, chords: chords ? pass.map((x) => words[x]) : [], rows: chords ? rows(pass.length) : [], score })),
  };
}

/** The form for a tune that goes round like this, as many times through as form has it. One that
    plays it already stays as it is, whatever comes after (AABB ×3 AA); one that only ever had one
    part says nothing about times through, so it gets a new tune's three. */
export function formFor(form, round) {
  if (form.length >= round.length && form.every((x, i) => x === round[i % round.length])) return form;
  const times = new Set(form).size > 1 ? Math.max(1, Math.floor(form.length / roundOf(form))) : 3;
  return Array(times).fill(round).flat().slice(0, 200);
}

/* A line for every four measures; one left over goes on the line before. */
function rows(n) {
  const out = [];
  for (let left = n; left > 0; left -= out.at(-1)) out.push(left === 5 ? 5 : Math.min(4, left));
  return out;
}
