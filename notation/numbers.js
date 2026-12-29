/* How a tune's chords are said: by their names (B♭, F♯m7), or by the steps of the key they're on, which are the same in every key:
   as Roman numerals, small for a minor chord (I ii V⁷), or as numbers, as they're called at a jam (1 2m 5⁷). A tune keeps which:
   numerals: 'roman' or 'numbers'. A step is counted up the major scale, so a mixolydian tune's next to last is ♭VII; but the numerals
   of a minor key go by its own scale, as they're taught: i iv V VI VII. Pure, like tune.js. */
import { KINDS, MODES, NONE, chordOf, keyAt, modeAt, pcOf, spell } from './tune.js';

/** The ways there are besides their names, as View has them. */
export const NUMERALS = { roman: 'I IV V', numbers: '1 4 5' };

/** A chord by its name: B♭, F♯m. */
export const shown = (name) => name.replace(/#/g, '♯').replace(/b/g, '♭');

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'], RAISED = '⁰¹²³⁴⁵⁶⁷⁸⁹';
/* How far round the circle of fifths each step is from the first, in a major scale and in a minor one; and what's at a place on it (C is 0,
   G 1, F -1): its letter, from C, and how many sharps it has. */
const MAJOR = [0, 2, 4, -1, 1, 3, 5], MINOR = [0, 2, -3, -1, 1, -4, -2];
const letterAt = (q) => (((q * 4) % 7) + 7) % 7, sharpsAt = (q) => Math.floor((q + 1) / 7);
/* What a chord's third is, or 'dim' when its fifth is diminished, too. */
const third = (kind) => { const [, , notes] = KINDS.find(([k]) => k === kind); return notes.includes(4) ? 'major' : notes.includes(3) ? (notes.includes(6) ? 'dim' : 'minor') : ''; };
/* The scale the steps are of. In a minor key the last two are raised for a diminished chord: the leading note's is vii°, and not ♯vii°. */
const scaleOf = (mode, roman, kind) => (mode !== 'minor' || !roman ? MAJOR : kind && third(kind) === 'dim' ? [...MINOR.slice(0, 5), ...MAJOR.slice(5)] : MINOR);

/* Which step a note is on, from 0, and how far off it. */
function stepOf({ step, alter }, home, scale) {
  const n = ('CDEFGAB'.indexOf(step) - letterAt(home) + 7) % 7;
  return { n, off: alter - sharpsAt(home + scale[n]) };
}
/* The same note on the step next to it: a G♭ in D is F♯, the third. */
function other({ step, alter }, up) {
  const k = 'CDEFGAB'.indexOf(step), to = (k + up + 7) % 7, pc = [0, 2, 4, 5, 7, 9, 11];
  return { step: 'CDEFGAB'[to], alter: ((pc[k] + alter - pc[to] + 18) % 12) - 6 };
}
/* A note's step as it's read: with no flat or sharp when there's a step it's the same as; and a flat rather than a sharp, except where it
   leads up to the next (♯i°, or under a slash), on the fourth, and on the last two of a minor scale (whose ♭VII would be taken for its VII). */
function plain(root, home, scale, leads) {
  const at = stepOf(root, home, scale), { n, off } = at, sharp = leads || n === 3 || (scale === MINOR && n > 4);
  if (!off || (off === -1 && scale[n] - scale[(n + 6) % 7] !== -5 && !(scale === MINOR && n === 6)) || (off === 1 && sharp && scale[(n + 1) % 7] - scale[n] !== -5)) return at;
  const next = stepOf(other(root, Math.sign(off)), home, scale);
  return Math.abs(next.off) <= 1 ? next : at;
}
const sign = (off) => (off < 0 ? '♭' : '♯').repeat(Math.abs(off));

/* What's after the step: ⁷, maj7, °, ø⁷, sus4. A numeral is small for a minor chord, and says that a sixth is added, since I⁶ is something else. */
function tail(kind, roman) {
  let its = KINDS.find(([k]) => k === kind)[1][0].replace(/^dim/, '°').replace(/^m7b5/, 'ø7').replace(/^aug/, '+');
  if (roman) its = its.replace(/^m(?!aj)/, '').replace(/^6/, 'add6');
  return its.replace(/^([m°ø+]?)(\d+)(\/9)?/, (_, is, digits, nine) => is + [...digits + (nine ? '9' : '')].map((d) => RAISED[d]).join('')).replace(/b/g, '♭').replace(/#/g, '♯');
}

/** A chord by its step in a key (as key and mode have it), as one of NUMERALS. What's under a slash is a step too: G/B in G is I/3. */
export function numbered(name, key, mode, as) {
  if (name === NONE) return name;
  const { root, kind, bass } = chordOf(name), home = key + MODES[mode], roman = as === 'roman', is = third(kind);
  const { n, off } = plain(root, home, scaleOf(mode, roman, kind), is === 'dim'), low = bass && plain(bass, home, scaleOf(mode, roman), true);
  const step = roman ? (is === 'minor' || is === 'dim' ? ROMAN[n].toLowerCase() : ROMAN[n]) : n + 1;
  return `${sign(off)}${step}${tail(kind, roman)}${low ? `/${sign(low.off)}${low.n + 1}` : ''}`;
}
/** The chord on a step of a key, typed either way ("4", "5⁷", "2m", "vi", "♭VII", "V7/3"), by its name; or null when that isn't one. A flat's a b before a
    numeral, and after a number (7b), since b7 is a chord. In a minor key ♭III, ♭VI and ♭VII are what some call its III, VI and VII. */
export function chordFrom(text, key, mode) {
  const m = /^([b♭#♯]?)(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i|[1-7])([b♭]?)(.*?)(?:\/([b♭#♯]?)([1-7]))?$/.exec(text.trim().replace(/\s+/g, '').normalize('NFKC'));
  if (!m || (m[1] && m[3]) || (/\d/.test(m[2]) && /^b/.test(text))) return null;
  const [, before, step, after, rest, bent, under] = m, roman = /\D/.test(step), small = roman && step === step.toLowerCase();
  if (roman && after) return null;
  const its = small ? (/^(°|o|º|ø|Ø|dim|m(?!aj))/.test(rest) ? rest : `m${rest.replace(/^add6/, '6')}`) : rest.replace(/^add6/, '6');
  const kind = chordOf(`C${its}`)?.kind, off = (x) => (x ? (/[b♭]/.test(x) ? -1 : 1) : 0);
  if (!kind) return null;
  const at = (n, scale, by) => {
    const q = key + MODES[mode] + scale[n], root = { step: 'CDEFGAB'[letterAt(q)], alter: sharpsAt(q) + by };
    if (Math.abs(root.alter) < 2) return root;
    const to = spell(60 + pcOf(root), key, mode);
    return { step: 'CDEFGAB'[to.n % 7], alter: to.a };
  };
  const say = ({ step: letter, alter }) => letter + (alter > 0 ? '#' : alter < 0 ? 'b' : ''), n = roman ? ROMAN.indexOf(step.toUpperCase()) : Number(step) - 1, scale = scaleOf(mode, roman, kind);
  const flat = off(before || after), by = flat < 0 && scale === MINOR && [2, 5, 6].includes(n) ? 0 : flat;
  return chordOf(`${say(at(n, scale, by))}${its}${under ? `/${say(at(Number(under) - 1, scaleOf(mode, roman), off(bent)))}` : ''}`).name;
}

/** One of a tune's chords as it's shown in a measure: by its name, or by its step in the key there. */
export const sayChord = (tune, m, name) => (tune.numerals ? numbered(name, keyAt(tune, m), modeAt(tune, m), tune.numerals) : shown(name));
