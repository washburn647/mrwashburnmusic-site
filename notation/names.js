/* What a tune's notes are called, for whoever is learning to read them: their letters, do re mi, how
   their rhythm is said (two ways), or how it's counted; and a color for each. They're worked out from
   the notes, so they're always right, and only drawn: a tune keeps which it shows (names, one of
   NAMES, and colors), and the file it's saved as has none of them in its music. Pure, like tune.js. */
import { Q, full, phase, starts, beatOf, timeAt, keyAt, isRest, midi, group, heldFrom, prev, next, onDrums } from './tune.js';
import { letterName, solfege } from '../lesson/names.js';

/** The names there are, as the View menu says them. The rhythm syllables are the ones Kyle's students
    learn (du de, and du da di in 6/8) and the ones many others do. */
export const NAMES = { abc: 'A B C', solfa: 'Do re mi', du: 'Du de', ta: 'Ta ti-ti', count: '1 & 2 &' };

/* C to B, by the semitone. The notes without a sharp are as the lesson pages have them, and as
   Boomwhackers and most bells do. */
const COLORS = ['#E5243B', '#EC5030', '#F47B20', '#F5A010', '#F5C400', '#7DC242', '#45B267', '#11A38B', '#3F7CC0', '#7F4FA3', '#B0529F', '#E0569B'];
export const colorOf = (q) => COLORS[midi(q) % 12];

/* Where a time in measure m is in its beat: how far into it, out of how long it is. In 5/8 and 7/8
   the beats are twos, and a three to end with. */
function inBeat(tune, m, t) {
  const [beats, unit] = timeAt(tune, m), at = phase(tune, m) + t, last = full(tune, m) - 72;
  if (unit === 8 && beats % 2 && beats % 3 && at >= last) return [at - last, 72];
  const len = beatOf(tune, m);
  return [at % len, len];
}
/* Which third of its triplet a note starts, or -1; and whether that triplet is at least a beat long. */
function third(L, { m, i }) {
  const M = L.measures[m], s = starts(M), [a, b] = group(M, i), len = s[b] + M.ev[b].len - s[a], k = (s[i] - s[a]) / (len / 3);
  return [Number.isInteger(k) ? k : -1, len >= beatOf(L, m)];
}

/* How a note's rhythm is said or counted: by where it is, or in ta ti-ti by how long it is. */
const SAID = {
  du(L, { m, i }, t, e) {
    if (e.tup) { const [k, whole] = third(L, { m, i }); if (whole) return ['du', 'da', 'di'][k] || 'ta'; }
    const [into, len] = inBeat(L, m, t);
    return !into ? 'du' : len === 72 ? { 24: 'da', 48: 'di' }[into] || 'ta' : into * 2 === len ? 'de' : 'ta';
  },
  ta(L, q, t, e) {
    if (e.tup) return ['tri', 'o', 'la'][third(L, q)[0]] || 'ti';
    // As long as it's held, when it's tied into another.
    let len = e.len;
    if (len >= Q) for (let p = q; L.measures[p.m].ev[p.i].tie && (p = next(L, p));) len += L.measures[p.m].ev[p.i].len;
    if (len === 72) return 'tam';
    if (e.d >= Q) return `ta${'-a'.repeat(Math.min(6, Math.ceil(len / Q)) - 1)}`;
    if (e.d === Q / 2) return e.dots ? 'tim' : 'ti';
    const at = phase(L, q.m) + t;
    return at % 24 === 0 ? 'ti' : at % 12 === 0 ? 'ka' : 'ri';
  },
  count(L, q, t, e) {
    const k = e.tup ? third(L, q)[0] : 0;
    if (k) return ['', 'trip', 'let'][k] || '';
    const len = 192 / timeAt(L, q.m)[1], at = phase(L, q.m) + t, into = at % len / len;
    return !into ? String(Math.floor(at / len) + 1) : into === 0.5 ? '&' : len > 24 ? { 0.25: 'e', 0.75: 'a' }[into] || '' : '';
  },
};

/** What each event of measure m of a line (tune.js's line()) is called: a list for each, from its top
    note down, with nothing for one that's only held on. A rest is counted, in brackets. */
export function called(L, m, kind) {
  const M = L.measures[m], s = starts(M);
  return M.ev.map((e, i) => {
    if (e.full) return [];
    const q = { m, i }, before = prev(L, q), held = heldFrom(before && L.measures[before.m].ev[before.i]), p = e.p.filter((x) => !held.has(midi(x)));
    if (kind === 'abc' || kind === 'solfa') return onDrums(L) ? [] : p.map(({ n, a }) => (kind === 'abc' ? letterName(n % 7, a) : solfege(n % 7, a, keyAt(L, m)))).reverse();
    if (!p.length && !(kind === 'count' && isRest(e))) return [];
    const said = SAID[kind](L, q, s[i], e);
    return !said ? [] : [isRest(e) ? `(${said})` : said];
  });
}
