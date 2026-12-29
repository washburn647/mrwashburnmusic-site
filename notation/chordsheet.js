/* The chords in a chord sheet: read from the row over some words, or from in brackets among them, and put on the beats
   where those words are sung (underlay.js finds which notes that is). Pure, like tune.js. */
import { beatOf, chordOf, full, keyAt, KINDS, midi, modeAt, NONE, pcOf, phase, setChord, spell, starts, tonic } from './tune.js';

/* ---- Reading them ---- */

/* What looks like one, of a kind there's a name for here or not; and what else there can be in a row of them. A word that
   ends in o is one (Bo is B diminished) only beside others: Go, Do. */
const LIKE = /^[A-G][#b♯♭]?(?:maj|min|ma|mi|dim|aug|sus|add|alt|dom|omit|no|[mM°ºøØΔ△+\-(),#b♯♭\d]|o(?=7|$))*(?:\/9)?(?:\/[A-G][#b♯♭]?)?$/, WORD = /^[A-G]o$/;
const ELSE = /^(?:[/\-–—.:%~>→*]+|[([]?(?:[x×]\d+|\d+[x×]|\d+(?:st|nd|rd|th)?)[)\].:]?)$/i;
/** No chord, as it's written over the words or in a chart. */
export const isNone = (word) => /^[[(]?N\.?C\.?[)\]]?$/i.test(word);
/* The name here for one that's written some way, or for the nearest there is to it; '' when it isn't one. */
export function called(word) {
  const w = word.replace(/^[([]+|[)\]*'’,;:.!]+$/g, '');
  if (LIKE.test(w)) for (let x = w; x; x = x.slice(0, -1)) { const is = chordOf(x); if (is) return is.name; }
  return '';
}
/** Is a row the alphabet? */
export const alphabet = (row) => /^\W*A\W+B\W+C(?![\w#♯♭])/.test(row);
/** The chords in a row that's only those, [{ i (where in the row), name }], or null. The alphabet isn't. */
export function chordRow(row) {
  const out = [];
  let sure = false;
  for (const { 0: word, index } of row.matchAll(/[^\s|]+/g)) {
    if (ELSE.test(word)) continue;
    if (isNone(word)) { sure = true; out.push({ i: index, name: NONE }); continue; }
    // Some have lines between them: G-D-Em.
    const some = called(word) ? [[word, 0]] : [...word.matchAll(/[^\-–—,>→]+/g)].map((x) => [x[0], x.index]);
    for (const [w, k] of some) {
      const name = called(w);
      if (!name) return null;
      sure ||= !WORD.test(w);
      out.push({ i: index + k, name });
    }
  }
  return sure && !alphabet(row) ? out : null;
}
/** A row without the chords that are in brackets in it, and those: { text, over: [{ i, name }] }. round: round ones, too. */
export function inBrackets(row, round = false) {
  const over = [];
  let text = '', from = 0;
  for (const { 0: all, 1: square, 2: other, index } of row.matchAll(/\[([^\]\s]+)\]|\(([^)\s]+)\)/g)) {
    const word = square || (round && other) || '', name = isNone(word) ? NONE : called(word);
    if (!name && !/^\[\*/.test(all)) continue;
    text += row.slice(from, index);
    from = index + all.length;
    if (name) over.push({ i: text.length, name });
  }
  return { text: text + row.slice(from), over };
}
/* About how wide a letter is in type that isn't all one width, as in Word. */
const widthOf = (x) => (/[ .,;:!'’|ijlI]/.test(x) ? 0.52 : /[ftr()[\]"“”-]/.test(x) ? 0.65 : /[mwMW]/.test(x) ? 1.65 : /[A-Z]/.test(x) ? 1.3 : 1.05);
/** Where each letter of a row is across it: how many there are before it, or how wide those are, for a row that was lined up
    in type like that (wide). */
export function across(row, wide = false) {
  const out = [0];
  for (const x of row) for (let k = 0; k < x.length; k++) out.push(out.at(-1) + (wide ? widthOf(x) : 1));
  return out;
}
/** How far the chords over some lines are from where words begin: [{ text, cols (of its letters), over: [{ col }] }]. */
export function astray(lines) {
  let sum = 0;
  for (const { text, cols, over } of lines) {
    const begin = [];
    let n = 0;
    for (const word of over.length ? text.split(/[^\p{L}\p{N}'’]+/u) : []) {
      const many = word.replace(/['’]/g, '').length;
      if (many) begin.push(cols[n]);
      n += many;
    }
    for (const { col } of over) sum += Math.min(6, ...begin.map((x) => Math.abs(col - x)));
  }
  return sum;
}

/* ---- Putting them on the beats ---- */

/* What things cost. Found by taking the chords off dance tunes, writing them over made-up words, neatly and not, and
   putting them back. */
export const W = {
  // For a chord to be on a measure's middle beat, on another or between two, and not on its first; to be in a pickup; and
  // for each letter past so many (near) that it's away from where it's written.
  middle: 0.4, beat: 1.2, between: 2.6, pickup: 0.8, away: 0.35, near: 1,
  // Where all that's known is their order, the beat counts for more (strict times) and each letter for less (loose, or first
  // for a line's first chord). So does a note that isn't in its chord (not), or is its seventh, and less if it's off the beat.
  strict: 4, loose: 0.03, first: 0.35, not: 1.5, seventh: 0.7, light: 0.8,
  // How much better they have to go with each note in another key, to be moved to it: more when there are few notes, or when
  // they could well be in the tune's key as they are (own). Not beginning or ending (home) on a key's own chord counts against it.
  margin: 0.15, few: 3, own: 0.3, begins: 0.2, home: 0.05,
};

/* Where there could be one, from one time to another: [{ at, bar (which of bars), t (in it), cost }]. */
function places(tune, notes, bars, from, to) {
  const out = new Map(), put = (x) => { if (!out.has(x.at)) out.set(x.at, x); };
  bars.forEach(({ m, at, len }, bar) => {
    if (at + len <= from || at >= to) return;
    const beat = beatOf(tune, m), ph = phase(tune, m), size = full(tune, m), late = len < size && ph ? W.pickup : 0;
    for (let t = (beat - (ph % beat)) % beat; t < len; t += beat) {
      const x = (t + ph) % size;
      put({ at: at + t, bar, t, cost: (!x ? 0 : 2 * x === size ? W.middle : W.beat) + late });
    }
    for (const n of notes) if (n.at > at && n.at < at + len) put({ at: n.at, bar, t: n.at - at, cost: W.between });
  });
  return [...out.values()].sort((a, b) => a.at - b.at);
}
/* How far a time is from where a chord's written over a line, in letters: by the syllables sung before it and after. */
function away({ sung }, at, col) {
  const k = sung.findLastIndex((x) => x.at <= at), a = sung[k], b = sung[k + 1], first = sung[0], last = sung.at(-1);
  const pace = Math.max(0.01, (last.col + last.wide - first.col) / Math.max(48, last.at - first.at + 48));
  if (!a) return Math.abs(col - (first.col - pace * (first.at - at)));
  if (a.at === at) return col >= a.col && col < a.col + a.wide ? 0 : Math.abs(col - a.col);
  return Math.abs(col - (b ? a.col + (b.col - a.col) * ((at - a.at) / (b.at - a.at)) : a.col + Math.max(a.wide, 1) + pace * (at - a.at)));
}
/* How badly a chord goes with each of the twelve notes; and with one in a tune, when it's moved so many semitones up. */
const against = new Map();
function clash(name) {
  // No chord goes with them all as well as some chord does, about.
  if (name === NONE) return Array(12).fill(W.not / 3);
  if (!against.has(name)) {
    const { root, kind } = chordOf(name), up = KINDS.find(([k]) => k === kind)[2].map((x) => x % 12);
    const by = (pc) => (pc - pcOf(root) + 12) % 12;
    against.set(name, Array.from({ length: 12 }, (_, pc) => (up.includes(by(pc)) ? 0 : by(pc) === 10 ? W.seventh : W.not)));
  }
  return against.get(name);
}
export const hurts = ({ e, strong }, name, by) => (strong >= 0.5 ? 1 : W.light) * Math.min(...e.p.map((p) => clash(name)[(midi(p) - by + 144) % 12]));

/** Whether some chords (names) are in another key than a tune, by how badly they'd go with its notes moved up (bad(by):
    { sum, many (notes) }): { by (how many semitones to move them), and when it's any, from, to (the two keys) }. */
export function moving(tune, written, bad) {
  const names = written.filter((name) => name !== NONE);
  if (!names.length) return { by: 0 };
  const { key, mode } = tune, home = pcOf(chordOf(tonic(key, mode)).root);
  const far = (name, by, cost) => ((pcOf(chordOf(name).root) + by) % 12 === home ? 0 : cost);
  let many = 0;
  const all = Array.from({ length: 12 }, (_, by) => {
    const x = bad(by);
    many = Math.max(many, x.many);
    return x.sum / Math.max(1, x.many) + far(names[0], by, W.begins) + far(names.at(-1), by, W.home);
  });
  const by = all.indexOf(Math.min(...all)), k = key - ((7 * by + 6) % 12) + 6;
  // They could well be in the tune's key: they start on its chord, and all their notes are in it.
  const own = !far(names[0], 0, 1) && names.every((x) => clash(x).every((c, pc) => c || (7 * pc + 12 - (key % 12) + 1) % 12 < 7));
  if (!by || !(all[by] < all[0] - W.margin - (own ? W.own : 0) - W.few / many)) return { by: 0 };
  return { by, from: tonic(k < -6 ? k + 12 : k > 6 ? k - 12 : k, mode), to: tonic(key, mode) };
}

/* The cheapest places for some chords (no more of them than places), each later than the one before: { at: their places, by
   number, cost }. by: how many semitones up they'll go, when how they go with the notes says where they are. */
function cheapest(all, where, notes, by) {
  const loose = all.some((c) => c.loose), back = [], bad = [], its = notes.filter((n) => n.at >= where[0].at);
  let cost = null;
  all.forEach(({ line, col, name, is }, k) => {
    const now = new Float64Array(where.length).fill(Infinity), from = new Int32Array(where.length);
    const rate = !loose ? W.away : line.over[0] === is ? W.loose + W.first : W.loose;
    let run = Infinity, best = 0;
    where.forEach((x, j) => {
      const own = x.cost * (loose ? W.strict : 1) + rate * Math.max(0, away(line, x.at, col) - W.near);
      if (!k) { now[j] = own; return; }
      if (!loose) {
        if (j && cost[j - 1] < run) { run = cost[j - 1]; best = j - 1; }
        now[j] = run + own; from[j] = best;
        return;
      }
      for (let i = 0; i < j; i++) {
        const c = cost[i] + bad[k - 1][j] - bad[k - 1][i] + own;
        if (c < now[j]) { now[j] = c; from[j] = i; }
      }
    });
    if (loose) {
      let n = 0, sum = 0;
      bad.push(where.map(({ at }) => { while (n < its.length && its[n].at < at) sum += hurts(its[n++], name, by); return sum; }));
    }
    cost = now;
    back.push(from);
  });
  if (loose) cost = cost.map((c, j) => c + bad.at(-1).at(-1) - bad.at(-1)[j]);
  let j = cost.reduce((a, x, k) => (x < cost[a] ? k : a), 0);
  const out = [], least = cost[j];
  for (let k = all.length - 1; k >= 0; k--) { out.unshift(j); j = back[k][j]; }
  return { at: out, cost: least };
}

/** Puts a sheet's chords over a tune's notes. notes, bars: what's sung, as it comes round (underlay.js); sheet: each verse's
    lines, [[{ over: [{ col, name, loose (only its order's known) }], sung: [{ at (when), col, wide }] }]]. They're written the
    first time that a measure comes, and not where there were some already, unless they're to take the place of those (over).
    When they're in another key they're moved into the tune's. Returns { did: { many: how many it wrote, kept: whether others
    were there already, from, to: their key and the tune's, when it wasn't that }, cost: how badly they go there }, or null when
    there are none in it. */
export function putChords(tune, notes, bars, sheet, over) {
  const verses = sheet.flatMap((lines, v) => {
    const start = lines[0].sung[0].at, last = lines.at(-1).sung.at(-1).at, end = sheet[v + 1]?.[0].sung[0].at ?? last + 4 * full(tune, 0);
    // No more of them than there's room for.
    const where = places(tune, notes, bars, start - 1, end), all = lines.flatMap((line) => line.over.map((is) => ({ ...is, is, line }))).slice(0, where.length);
    return all.length ? [{ all, where, end, till: bars.findLastIndex((x) => x.at <= last) }] : [];
  });
  if (!verses.length) return null;
  // Where they are over the words says where they go; when that's not known, it's another way for each key.
  const loose = verses.some((v) => v.all.some((c) => c.loose)), ways = new Map();
  const way = (up) => {
    const by = loose ? up : 0;
    if (!ways.has(by)) {
      const got = verses.map(({ all, where }) => cheapest(all, where, notes, by));
      ways.set(by, { cost: got.reduce((a, x) => a + x.cost, 0), put: got.map(({ at }, v) => at.map((j, k) => ({ ...verses[v].where[j], name: verses[v].all[k].name }))) });
    }
    return ways.get(by);
  };
  const { by, ...keys } = moving(tune, verses.flatMap((v) => v.all.map((c) => c.name)), (up) => {
    let sum = 0, many = 0;
    way(up).put.forEach((its, v) => its.forEach((c, k) => {
      const to = its[k + 1]?.at ?? verses[v].end;
      for (const x of notes) if (x.at >= c.at && x.at < to) { sum += hurts(x, c.name, up); many++; }
    }));
    return { sum, many };
  });
  return { did: { ...write(tune, bars, way(by).put, verses.map((x) => x.till), by, over), ...keys }, cost: way(0).cost };
}
/** A chord's name so many semitones up, as it's spelled in a key. */
export const moved = (name, by, key, mode) => (!by ? name : name.replace(/(^|\/)([A-G][#b]?)/g, (_, line, is) => {
  const x = spell(60 + pcOf(chordOf(is).root) + by, key, mode);
  return line + 'CDEFGAB'[x.n % 7] + (x.a > 0 ? '#' : x.a < 0 ? 'b' : '');
}));
function write(tune, bars, verses, till, by, over) {
  // Each measure's for what comes there the first time, up to the end of what's sung.
  const { measures } = tune, whose = new Map();
  verses.forEach((put, v) => { for (let b = put[0].bar; b <= Math.max(till[v], put.at(-1).bar); b++) if (!whose.has(bars[b].m)) whose.set(bars[b].m, b); });
  if (over) for (const m of whose.keys()) measures[m].chords = [];
  const had = new Map(measures.flatMap((M, m) => (M.chords.length ? [[m, M.chords.map((c) => c.name)]] : [])));
  let many = 0, kept = false;
  for (const put of verses) {
    let on = '';
    for (const { bar, t, name } of put) {
      const { m } = bars[bar], M = measures[m], was = measures[m - 1], is = moved(name, by, keyAt(tune, m), modeAt(tune, m));
      const same = name === on && (t || !(M.rs || M.sec || M.end || was?.re || was?.dbl));
      on = name;
      if (whose.get(m) !== bar) continue;
      if (had.has(m)) kept ||= !had.get(m).includes(is);
      else if (!same) { setChord(tune, { m, t }, is); many++; }
    }
  }
  return { many, kept };
}
