/* Finds tunes by what someone types: words from the title, the verses, what's sung or who it's by; the
   key or time signature ("6/8", "dorian"); or some notes in a row, wherever they are in it, as letters
   (D E F# A), do re mi (so mi la so mi) or how their rhythm is said (du du-de du, ta ti-ti ta). Pure,
   like tune.js. */
import { line, count, isRest } from './tune.js';
import { inShort } from './staves.js';
import { called } from './names.js';

/* Text to compare: small letters, without accents or apostrophes, and a space between words. */
const plain = (text) => text.toLowerCase().normalize('NFD').replace(/[\p{M}'’]/gu, '').replace(/♯/g, '#').replace(/♭/g, 'b').replace(/[^\p{L}\p{N}#/]+/gu, ' ').trim();

/* What a tune says, once it's been looked at. */
const seen = new WeakMap();
const about = (tune) => seen.get(tune) || seen.set(tune, { said: null, runs: {} }).get(tune);
function said(tune) {
  const its = about(tune);
  if (its.said === null) {
    const sung = Array.from({ length: count(tune) }, (_, v) => line(tune, v)).flatMap((L) => {
      // A verse at a time, its syllables put together.
      const verses = [];
      for (const M of L.measures) for (const { ly = [] } of M.ev) ly.forEach((x, k) => { if (x) verses[k] = `${verses[k] || ''}${x.t}${x.to === '-' ? '' : ' '}`; });
      return verses.filter(Boolean);
    });
    its.said = ` ${plain([tune.title, tune.subtitle, tune.composer, tune.lyricist, tune.arranger, tune.below, ...sung, inShort(tune)].filter(Boolean).join(' '))} `;
  }
  return its.said;
}

/* What each kind of name (names.js) can be, typed. */
const TYPED = {
  abc: /^[a-g][#b]?$/,
  solfa: /^(do|di|ra|re|ri|me|mi|fa|fi|se|so|sol|si|le|la|li|te|ti)$/,
  du: /^(du|de|da|di|ta)$/,
  ta: /^(ta|taa|taaa|taaaa|tam|ti|tim|ka|ri|tri|o|la)$/,
};
/* Every line's notes, called so: [{ v, m, i, is: its names }], with a null after each line, and where a
   rhythm rests. */
function run(tune, kind) {
  const { runs } = about(tune), rests = kind === 'du' || kind === 'ta';
  if (runs[kind]) return runs[kind];
  const all = runs[kind] = [];
  for (let v = 0; v < count(tune); v++) {
    const L = line(tune, v);
    L.measures.forEach((M, m) => called(L, m, kind).forEach((names, i) => {
      if (names.length) all.push({ v, m, i, is: names.map((x) => plain(x.replaceAll('-', ''))) }); else if (rests && isRest(M.ev[i])) all.push(null);
    }));
    all.push(null);
  }
  return all;
}
/* A letter by itself is that line or space, sharp or flat or not, as the key signature has it. */
const same = (kind, typed) => (x) => x === typed || (kind === 'abc' && typed.length === 1 && x[0] === typed);
function within(tune, kind, typed) {
  const all = run(tune, kind), k = all.findIndex((_, k) => typed.every((x, j) => all[k + j]?.is.some(same(kind, x))));
  return k < 0 ? null : { v: all[k].v, from: all[k], to: all[k + typed.length - 1] };
}

/** What looks for some text in tunes: a function of a tune that gives { v, from, to }, the line those
    notes are on and the first and the last of them ({ m, i }); {} when it's the words that are there, or
    nothing was typed; or null. */
export function finder(text) {
  const typed = plain(text), words = typed.split(' ');
  if (!typed) return () => ({});
  // A tune's sung words are kept whole, so one typed with its dashes (cock-a-doodle-doo) is too.
  const whole = plain(text.replaceAll('-', '')).split(' ');
  const notes = words.length < 2 ? [] : Object.keys(TYPED).map((kind) => {
    // Long notes keep their dashes together (ta-a); others are only how they're written (ti-ti, du-de).
    const list = plain(kind === 'ta' ? text.toLowerCase().replace(/ta(-a)+/g, (x) => x.replaceAll('-', '')) : text).replace(/\bsol\b/g, 'so').split(' ');
    return list.every((x) => TYPED[kind].test(x)) && [kind, list];
  }).filter(Boolean);
  return (tune) => {
    const its = said(tune);
    // Notes are nearly always words too ("a", "do"), so then it's only just as they were typed.
    if (notes.length ? its.includes(` ${typed} `) : [words, whole].some((l) => l.every((x) => its.includes(` ${x}`)))) return {};
    for (const [kind, list] of notes) { const at = within(tune, kind, list); if (at) return at; }
    return null;
  };
}
