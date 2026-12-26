/* What a tune's notes are called, for whoever is learning to read them: their letters, do re mi, how
   their rhythm is said (two ways), or how it's counted; and a color for each. They're worked out from
   the notes, so they're always right, and only drawn: a tune keeps which it shows (names, one of
   NAMES, and colors), and the file it's saved as has none of them in its music. Pure, like tune.js. */
import { Q, full, phase, starts, beatOf, timeAt, keyAt, isRest, midi, group, groupsIn, written, heldFrom, prev, next, onDrums, unpitched } from './tune.js';
import { inKit } from './sounds.js';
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
/* Where a note is in its triplet, or another group: { n (how many it's of), at (how many come before it), size (how long it is, in
   ticks), unit }. */
function inside(L, { m, i }) {
  const M = L.measures[m], [a, b] = group(M, i), { of: [n], unit } = groupsIn(M)[i];
  return { n, unit, at: M.ev.slice(a, i).reduce((t, e) => t + written(e), 0) / unit, size: M.ev.slice(a, b + 1).reduce((t, e) => t + e.len, 0) };
}
/* Which third it starts, 0 to 2, of a group that's so many threes; or -1. */
const third = ({ n, at }, threes) => { const k = at % (n / threes) / (n / threes / 3); return Number.isInteger(k) ? k : -1; };

/* How a note's rhythm is said or counted: by where it is, or in ta ti-ti by how long it is. */
const SAID = {
  du(L, { m, i }, t, e) {
    // One that's as long as a beat is in threes; or each of its beats is, when it's six over two.
    const g = e.tup && inside(L, { m, i }), beats = g && g.size / beatOf(L, m);
    if (g && beats >= 1 && g.n % 3 === 0) return ['du', 'da', 'di'][third(g, beats % 1 || g.n / 3 % beats ? 1 : beats)] || 'ta';
    const [into, len] = inBeat(L, m, t);
    return !into ? 'du' : len === 72 ? { 24: 'da', 48: 'di' }[into] || 'ta' : into * 2 === len ? 'de' : 'ta';
  },
  ta(L, q, t, e) {
    // Five in the time of four are said as they're written.
    const g = e.tup && inside(L, q);
    if (g && g.n % 3 === 0) return ['tri', 'o', 'la'][third(g, g.n / 3)] || 'ti';
    // As long as it's held, when it's tied into another.
    let len = g ? written(e) : e.len;
    if (!g && len >= Q) for (let p = q; L.measures[p.m].ev[p.i].tie && (p = next(L, p));) len += L.measures[p.m].ev[p.i].len;
    if (len === 72) return 'tam';
    if (e.d >= Q) return `ta${'-a'.repeat(Math.min(6, Math.ceil(len / Q)) - 1)}`;
    if (e.d === Q / 2) return e.dots ? 'tim' : 'ti';
    const at = g ? g.at * g.unit : phase(L, q.m) + t;
    return at % 24 === 0 ? 'ti' : at % 12 === 0 ? 'ka' : 'ri';
  },
  count(L, q, t, e) {
    // Two and four are counted where they fall; and five by how many there are.
    const g = e.tup && inside(L, q), k = !g || g.n % 3 ? 0 : third(g, g.n / 3);
    if (k) return ['', 'trip', 'let'][k] || '';
    if (g?.n % 2 && g.n % 3 && g.at) return Number.isInteger(g.at) ? String(g.at + 1) : '';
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
    // What hands and feet do has no letter, but it has a word.
    if ((kind === 'abc' || kind === 'solfa') && onDrums(L) && L.kit) return p.map((x) => inKit(x).name.toLowerCase()).reverse();
    if (kind === 'abc' || kind === 'solfa') return onDrums(L) || unpitched(e) ? [] : p.map(({ n, a }) => (kind === 'abc' ? letterName(n % 7, a) : solfege(n % 7, a, keyAt(L, m)))).reverse();
    if (!p.length && !(kind === 'count' && isRest(e))) return [];
    const said = SAID[kind](L, q, s[i], e);
    return !said ? [] : [isRest(e) ? `(${said})` : said];
  });
}
